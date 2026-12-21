function createUpdates({ updater, enabled, beta = false, findBeta, notify = () => {}, canInstall = async () => true }) {
    let state = { phase: enabled ? 'idle' : 'disabled', version: '', percent: 0 };
    let checking = false;
    function publish(patch) { state = { ...state, ...patch }; notify(state); return { ...state }; }
    const prepareBeta = enabled && beta && require('./beta-updates.cjs').configureBeta(updater, findBeta);
    if (enabled) {
        updater.autoDownload = true;
        updater.autoInstallOnAppQuit = false;
        updater.allowPrerelease = beta;
        updater.allowDowngrade = false;
        updater.on('checking-for-update', () => publish({ phase: 'checking', message: '' }));
        updater.on('update-available', info => publish({ phase: 'downloading', version: info.version, percent: 0,
            releaseNotes: info.releaseNotes, releaseDate: info.releaseDate }));
        updater.on('download-progress', progress => publish({ phase: 'downloading', percent: Math.round(progress.percent) }));
        updater.on('update-not-available', () => publish({ phase: 'current', message: '' }));
        updater.on('update-downloaded', info => publish({ phase: 'ready', version: info.version, percent: 100, message: '',
            releaseNotes: info.releaseNotes || state.releaseNotes, releaseDate: info.releaseDate || state.releaseDate }));
        updater.on('error', () => publish({ phase: 'error', message: '업데이트를 확인하지 못했습니다. 잠시 후 다시 확인하세요.' }));
    }
    async function check() {
        if (!enabled || checking || ['downloading', 'ready'].includes(state.phase)) return { ...state };
        checking = true;
        try {
            if (prepareBeta) {
                publish({ phase: 'checking', message: '' });
                if (!await prepareBeta()) return publish({ phase: 'current', message: '' });
            }
            const result = await updater.checkForUpdates();
            // Download failures are reported through the updater's error event.
            result?.downloadPromise?.catch(() => {});
        }
        catch { publish({ phase: 'error', message: '업데이트를 확인하지 못했습니다. 잠시 후 다시 확인하세요.' }); }
        finally { checking = false; }
        return { ...state };
    }
    async function install() {
        if (!enabled || state.phase !== 'ready') return false;
        if (!await canInstall()) {
            publish({ message: '출력창을 닫고 프로젝트를 저장한 뒤 업데이트하세요.' }); return false;
        }
        updater.quitAndInstall(false, true); return true;
    }
    return { check, install, snapshot: () => ({ ...state }) };
}
module.exports = { createUpdates };
