const { gt, valid } = require('semver');
const { editionFor } = require('./edition.cjs');
const repository = 'Yeongphoto/feelm-prompt';

function selectBeta(releases, installed) {
    let selected = null;
    for (const release of releases) {
        if (release.draft !== false || release.prerelease !== true || !Array.isArray(release.assets)) continue;
        const version = /^v(\d+\.\d+\.\d+-beta\.[1-9]\d*)$/.exec(release.tag_name)?.[1];
        if (!version || valid(version) !== version || !gt(version, selected?.version || installed)) continue;
        const names = new Set(release.assets.filter(asset => asset.state === 'uploaded').map(asset => asset.name));
        if (!names.has('beta.yml') || !names.has(editionFor(version).prefix + '-x64-Setup.exe')) continue;
        selected = { version, notes: typeof release.body === 'string' ? release.body : '' };
    }
    return selected;
}

async function findBeta(installed, request = fetch) {
    const signal = AbortSignal.timeout(15000);
    let selected = null;
    for (let page = 1; ; page++) {
        const response = await request('https://api.github.com/repos/' + repository + '/releases?per_page=100&page=' + page, {
            signal, headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'feelm-prompt-beta' }
        });
        if (!response.ok) throw new Error('Cannot list beta releases: ' + response.status);
        const releases = await response.json();
        if (!Array.isArray(releases)) throw new Error('Invalid release list');
        selected = selectBeta(releases, selected?.version || installed) || selected;
        if (!response.headers.get('link')?.includes('rel="next"')) return selected;
    }
}

function checkBetaManifest(info, version) {
    const expected = editionFor(version).prefix + '-x64-Setup.exe';
    if (info.version !== version || info.path !== expected || info.packages ||
        !Array.isArray(info.files) || info.files.length !== 1 || info.files[0].url !== expected ||
        !info.sha512 || info.files[0].sha512 !== info.sha512) {
        throw new Error('Unexpected beta update manifest');
    }
}

// The built-in GitHub provider can fall back to latest.yml. Pin the selected
// prerelease directory and validate its manifest before the automatic download.
function configureBeta(updater, lookup = findBeta) {
    updater.channel = 'beta';
    const supported = updater.isUpdateSupported;
    let selected;
    updater.isUpdateSupported = info => {
        checkBetaManifest(info, selected.version);
        if (!info.releaseNotes) info.releaseNotes = selected.notes;
        return supported ? supported(info) : true;
    };
    return async () => {
        const installed = updater.currentVersion.version;
        selected = await lookup(installed);
        if (!selected) return false;
        if (!editionFor(selected.version).beta || !gt(selected.version, installed)) throw new Error('Invalid beta version');
        updater.setFeedURL({
            provider: 'generic', channel: 'beta', useMultipleRangeRequest: false,
            url: 'https://github.com/' + repository + '/releases/download/v' + selected.version + '/'
        });
        return true;
    };
}

module.exports = { selectBeta, findBeta, checkBetaManifest, configureBeta };
