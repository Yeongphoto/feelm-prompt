const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { createUpdates } = require('../desktop/updates.cjs');
test('automatic updates download stable versions and install only after project/output guard', async () => {
    const updater = new EventEmitter(); let allowed = false, installed = 0;
    updater.checkForUpdates = async () => { updater.emit('checking-for-update'); updater.emit('update-available', { version: '1.6.3' }); };
    updater.quitAndInstall = (silent, restart) => { assert.equal(silent, false); assert.equal(restart, true); installed++; };
    const updates = createUpdates({ updater, enabled: true, canInstall: async () => allowed });
    await updates.check(); assert.equal(updates.snapshot().phase, 'downloading');
    assert.equal(updater.autoDownload, true); assert.equal(updater.autoInstallOnAppQuit, false);
    assert.equal(updater.allowPrerelease, false); assert.equal(updater.allowDowngrade, false);
    updater.emit('download-progress', { percent: 43.6 }); assert.equal(updates.snapshot().percent, 44);
    assert.equal(await updates.install(), false);
    updater.emit('update-downloaded', { version: '1.6.3' });
    assert.equal(await updates.install(), false); assert.equal(installed, 0);
    allowed = true; assert.equal(await updates.install(), true); assert.equal(installed, 1);
});
test('offline errors are recoverable and portable/development builds never request updates', async () => {
    const disabled = createUpdates({ enabled: false, updater: null });
    assert.equal((await disabled.check()).phase, 'disabled'); assert.equal(await disabled.install(), false);
    const updater = new EventEmitter(); updater.checkForUpdates = async () => { throw new Error('offline'); };
    const updates = createUpdates({ updater, enabled: true });
    assert.equal((await updates.check()).phase, 'error');
    updater.checkForUpdates = async () => updater.emit('update-not-available');
    assert.equal((await updates.check()).phase, 'current');
});
