const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { editionFor } = require('../desktop/edition.cjs');
const { createUpdates } = require('../desktop/updates.cjs');
const { selectBeta, findBeta, checkBetaManifest } = require('../desktop/beta-updates.cjs');

const installed = '1.6.25-beta.1';
const version = '1.6.25-beta.10';
const setup = 'FEELM-PROMPT-BETA-1.6.025-beta.10-x64-Setup.exe';
const manifest = { version, path: setup, sha512: 'digest', files: [{ url: setup, sha512: 'digest' }] };
function release(v, extra = {}) {
    return { tag_name: 'v' + v, draft: false, prerelease: true, body: 'Beta notes',
        assets: ['beta.yml', editionFor(v).prefix + '-x64-Setup.exe'].map(name => ({ name, state: 'uploaded' })), ...extra };
}

test('stable and beta installations use different identities, profiles, cache names and files', () => {
    const stable = editionFor('1.6.25'), beta = editionFor(version);
    assert.equal(stable.profile, 'invide-teleprompter-hosting');
    assert.equal(stable.appId, 'com.invide.teleprompter');
    assert.equal(stable.display, '1.6.025');
    assert.equal(beta.display, '1.6.025-beta.10');
    assert.equal(editionFor('1.6.1000-beta.2').display, '1.6.1000-beta.2');
    for (const key of ['name','productName','appId','profile','marker','prefix','channel','branch']) {
        assert.notEqual(stable[key], beta[key]);
        if (key !== 'prefix') assert.equal(beta[key], editionFor(installed)[key]);
    }
    for (const bad of ['1.6.025-beta.1','1.6.25-beta.0','1.6.25-rc.2','1.6.25-beta.01']) assert.throws(() => editionFor(bad));
});

test('only newer, fully uploaded, public beta releases qualify and counters are numeric', () => {
    const excluded = [
        release('1.6.26', { prerelease: false }), release('1.6.26'), release('1.6.26-beta.2', { draft: true }),
        release('1.6.26-beta.3', { prerelease: false }), release('1.6.26-beta.4', { assets: [] }),
        release('1.6.26-beta.5', { tag_name: 'v1.6.026-beta.5' }), release('1.6.26-beta.6', { tag_name: 'v1.6.26-rc.1' }),
        release(installed), release('1.6.24-beta.99')
    ];
    const pending = release('1.6.27-beta.1');
    pending.assets[1].state = 'new';
    assert.equal(selectBeta([...excluded, pending], installed), null);
    assert.deepEqual(selectBeta([...excluded, release(version), release('1.6.25-beta.2')], installed), { version, notes: 'Beta notes' });
});

test('release lookup follows pagination without following arbitrary download links', async () => {
    const calls = [];
    const result = await findBeta(installed, async url => {
        calls.push(url);
        const first = calls.length === 1;
        return { ok: true, headers: new Headers(first ? { link: '<https://example.org>; rel="next"' } : {}),
            json: async () => [release(first ? '1.6.25-beta.2' : version)] };
    });
    assert.equal(result.version, version);
    assert.equal(calls[1], 'https://api.github.com/repos/Yeongphoto/feelm-prompt/releases?per_page=100&page=2');
    await assert.rejects(findBeta(installed, async () => ({ ok: false, status: 403 })));
});

test('beta update feed stays pinned to the chosen tag and installation still requires approval', async () => {
    const updater = new EventEmitter();
    updater.currentVersion = { version: installed };
    updater.setFeedURL = options => { updater.feed = options; };
    let approval = false, installs = 0, checked = 0;
    updater.isUpdateSupported = () => { checked++; return true; };
    updater.checkForUpdates = async () => {
        const info = { ...manifest };
        assert.equal(await updater.isUpdateSupported(info), true);
        updater.emit('update-downloaded', info);
    };
    updater.quitAndInstall = () => installs++;
    const controller = createUpdates({ enabled: true, updater, beta: true,
        findBeta: async current => selectBeta([release(version)], current), canInstall: async () => approval });
    const state = await controller.check();
    assert.equal(state.phase, 'ready');
    assert.equal(checked, 1);
    assert.equal(state.releaseNotes, 'Beta notes');
    assert.equal(updater.feed.provider, 'generic');
    assert.equal(updater.feed.url, 'https://github.com/Yeongphoto/feelm-prompt/releases/download/v1.6.25-beta.10/');
    assert.equal(updater.channel, 'beta');
    assert.equal(updater.allowDowngrade, false);
    assert.equal(updater.autoInstallOnAppQuit, false);
    assert.equal(await controller.install(), false);
    approval = true;
    assert.equal(await controller.install(), true);
    assert.equal(installs, 1);
});

test('beta never falls back to a stable feed on missing releases, network errors or invalid metadata', async () => {
    const updater = new EventEmitter();
    updater.currentVersion = { version: installed };
    let calls = 0, candidate = null;
    updater.checkForUpdates = () => { calls++; };
    const controller = createUpdates({ enabled: true, updater, beta: true, findBeta: async () => {
        if (candidate === 'offline') throw new Error('offline');
        return candidate;
    }});
    assert.equal((await controller.check()).phase, 'current');
    for (candidate of ['offline', { version: '1.6.25' }, { version: installed }]) assert.equal((await controller.check()).phase, 'error');
    assert.equal(calls, 0);
    for (const bad of [{ version: '1.6.25' }, { path: 'stable.exe' }, { files: [] }, { packages: {} },
        { files: [{ url: 'https://example.org/setup.exe', sha512: 'digest' }] }, { sha512: 'invalid' }]) {
        assert.throws(() => checkBetaManifest({ ...manifest, ...bad }, version));
    }
    const portable = createUpdates({ enabled: false, beta: true, updater: null, findBeta: () => calls++ });
    assert.equal((await portable.check()).phase, 'disabled');
    assert.equal(calls, 0);
});
