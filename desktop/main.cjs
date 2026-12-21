const { app, BrowserWindow, ipcMain, screen, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { orderDisplays, promptWindowOptions } = require('./display-layout.cjs');
const { createProjectStore } = require('./project-store.cjs');
const { edition } = require('./edition.cjs');

const ui = require('../public/ui-language.js');
const { t } = ui;
let editor;
let updates;
let updateTimer;
let session = 0;
const prompts = new Map();
const smokeOutput = process.argv.find(arg => arg.startsWith('--smoke-test='))?.slice('--smoke-test='.length);
// Keep the profile used by earlier releases so Chromium can reopen saved Takes and panel layouts.
const userDataPath = smokeOutput ? path.join(path.dirname(smokeOutput), 'smoke-profile')
    : path.join(app.getPath('appData'), edition.profile);
fs.mkdirSync(userDataPath, { recursive: true });
app.setPath('userData', userDataPath);
app.setPath('sessionData', userDataPath);
if (process.platform === 'win32') app.setAppUserModelId(edition.appId);
const projectStore = createProjectStore({ dialog, t, parent: () => editor });
const mobile = require('./mobile-output.cjs').createMobileOutput({
    getLanguage: () => ui.language,
    addresses: smokeOutput ? () => [{name:'Local test',address:'127.0.0.1'}] : undefined,
    notify: state => {
        if (editor && !editor.isDestroyed()) editor.webContents.send('mobile:status', state);
    }
});

function closeSession(sessionId) {
    for (const [win, id] of [...prompts]) {
        if (id !== sessionId) continue;
        prompts.delete(win);
        if (!win.isDestroyed()) win.close();
    }
}

function trustedSender(event) {
    return (editor && !editor.isDestroyed() && event.sender === editor.webContents)
        || [...prompts.keys()].some(win => !win.isDestroyed() && event.sender === win.webContents);
}

function getOrderedDisplays() {
    const current = screen.getDisplayMatching(editor.getBounds());
    return orderDisplays(screen.getAllDisplays(), current.id);
}

function createEditor() {
    editor = new BrowserWindow({
        width: 1440, height: 960, minWidth: 900, minHeight: 600,
        show: !smokeOutput,
        icon: path.join(__dirname, '..', 'public', edition.name + '.png'),
        backgroundColor: '#09090b',
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            additionalArguments: ['--feelm-locale=' + ui.resolve(null, app.getPreferredSystemLanguages())],
            backgroundThrottling: false,
            nodeIntegration: false, contextIsolation: true, sandbox: true
        }
    });
    editor.removeMenu();
    editor.webContents.on('will-prevent-unload', event => {
        const choice = dialog.showMessageBoxSync(editor, {
            type: 'question', title: t('저장하지 않은 변경사항'),
            message: t('저장하지 않은 변경사항이 있습니다. 저장하지 않고 종료할까요?'),
            buttons: [t('계속 편집'), t('저장하지 않고 종료')], defaultId: 0, cancelId: 0
        });
        if (choice === 1) event.preventDefault();
    });
    editor.webContents.on('will-navigate', event => event.preventDefault());
    editor.webContents.on('did-start-navigation', details => {
        if (details.isMainFrame && !details.isSameDocument) mobile.stop();
    });
    editor.webContents.on('render-process-gone', () => mobile.stop());
    editor.webContents.setWindowOpenHandler(({ url, frameName, features }) => {
        if (url !== 'about:blank' || !/^VI_MONITOR_[123]$/.test(frameName)) return { action: 'deny' };
        const values = Object.fromEntries(features.split(',').map(value => value.split('=')));
        const displays = getOrderedDisplays();
        const target = displays.find(display => display.bounds.x === Number(values.left)
            && display.bounds.y === Number(values.top)) || displays[0];
        return { action: 'allow', overrideBrowserWindowOptions: promptWindowOptions(target) };
    });
    editor.webContents.on('did-create-window', (win, details) => {
        // window.open may inherit renderer preferences; apply this on the actual output too.
        win.webContents.backgroundThrottling = false;
        const id = session;
        const target = screen.getDisplayMatching(win.getBounds());
        win.promptId = Number(details.frameName.split('_').pop());
        win.promptDisplay = target;
        prompts.set(win, id);
        win.removeMenu();
        win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
        win.webContents.on('will-navigate', event => event.preventDefault());
        win.webContents.on('before-input-event', (event, input) => {
            if (input.type === 'keyDown' && input.key === 'Escape') {
                event.preventDefault();
                closeSession(id);
            }
        });
        win.on('closed', () => {
            if (win.promptId === 1 && id === session) mobile.publish('clear');
            prompts.delete(win);
            closeSession(id);
        });
    });
    editor.on('closed', () => {
        mobile.stop();
        for (const id of new Set(prompts.values())) closeSession(id);
        editor = null;
    });
    const loaded = editor.loadFile(path.join(__dirname, '..', 'public', 'index.html'));
    if (!smokeOutput) loaded.then(() => {
        if (updates) return;
        const installed = app.isPackaged && process.platform === 'win32'
            && fs.existsSync(path.join(process.resourcesPath, edition.marker));
        updates = require('./updates.cjs').createUpdates({
            enabled: installed,
            beta: edition.beta,
            updater: installed ? require('electron-updater').autoUpdater : null,
            notify: state => { if (editor && !editor.isDestroyed()) editor.webContents.send('teleprompter:update-state', state); },
            canInstall: async () => {
                if (!editor || editor.isDestroyed() || prompts.size) return false;
                return await editor.webContents.executeJavaScript('!window.projectFiles.isDirty()');
            }
        });
        if (installed) {
            setTimeout(() => updates.check(), 10000).unref();
            updateTimer = setInterval(() => updates.check(), 4 * 60 * 60 * 1000); updateTimer.unref();
        }
    });
    if (smokeOutput) loaded.then(() => require('./smoke-test.cjs').run({
        app, editor, prompts, screen, dialog, mobile, output: smokeOutput
    }));
}

function requireEditor(event) {
    if (!editor || editor.isDestroyed() || event.sender !== editor.webContents) throw new Error('Invalid sender');
}
ipcMain.on('teleprompter:language', (event, language) => {
    if (event.sender !== editor?.webContents || event.senderFrame !== editor.webContents.mainFrame) return;
    if (!ui.languages.includes(language)) return;
    ui.select(language);
    mobile.publish('language', language);
});
ipcMain.handle('mobile:addresses', event => { requireEditor(event); return mobile.addresses(); });
ipcMain.handle('mobile:start', (event, address) => { requireEditor(event); return mobile.start(address); });
ipcMain.handle('mobile:stop', event => { requireEditor(event); mobile.stop(); });
ipcMain.on('mobile:publish', (event, type, value) => {
    if (event.sender !== editor?.webContents || event.senderFrame !== editor.webContents.mainFrame) return;
    if (type !== 'clear' && ![...prompts.keys()].some(win => win.promptId === 1 && !win.isDestroyed())) return;
    mobile.publish(type, value);
});
ipcMain.handle('teleprompter:update-state', event => {
    requireEditor(event);
    return { ...(updates?.snapshot() || { phase: 'disabled' }), currentNotes: require('../public/update-notes.json') };
});
ipcMain.handle('teleprompter:update-check', event => { requireEditor(event); return updates?.check() || { phase: 'disabled' }; });
ipcMain.handle('teleprompter:update-install', event => { requireEditor(event); return updates?.install() || false; });
ipcMain.handle('teleprompter:project-save', async (event, request) => {
    requireEditor(event);
    try { return await projectStore.save(request); }
    catch (error) { return { error: error.message }; }
});
ipcMain.handle('teleprompter:project-open', async event => {
    requireEditor(event);
    try { return await projectStore.open(); }
    catch (error) { return { error: error.message }; }
});
ipcMain.handle('teleprompter:project-accept-open', (event, token) => {
    requireEditor(event);
    projectStore.acceptOpen(token);
});
ipcMain.handle('teleprompter:project-new', event => {
    requireEditor(event);
    projectStore.reset();
});
ipcMain.handle('teleprompter:project-confirm-replace', async (event, action) => {
    requireEditor(event);
    const creating = action === 'new';
    const result = await dialog.showMessageBox(editor, {
        type: 'question', title: creating ? t('새 프로젝트') : t('프로젝트 불러오기'),
        message: creating ? t('저장하지 않은 변경사항이 있습니다. 저장하지 않고 새 프로젝트를 만들까요?') : t('저장하지 않은 변경사항이 있습니다. 저장하지 않고 선택한 프로젝트를 불러올까요?'),
        buttons: [t('취소'), creating ? t('새 프로젝트') : t('불러오기')], defaultId: 0, cancelId: 0
    });
    return result.response === 1;
});

ipcMain.handle('teleprompter:get-displays', event => {
    if (!editor || editor.isDestroyed() || event.sender !== editor.webContents) throw new Error('Invalid sender');
    session += 1;
    return getOrderedDisplays().map(display => ({
        availLeft: display.bounds.x, availTop: display.bounds.y,
        availWidth: display.bounds.width, availHeight: display.bounds.height
    }));
});

ipcMain.handle('teleprompter:fullscreen-all', event => {
    if (!trustedSender(event)) throw new Error('Invalid sender');
    for (const win of prompts.keys()) {
        if (!win.isDestroyed()) {
            win.setBounds(win.promptDisplay.bounds);
            win.setAlwaysOnTop(true, 'screen-saver');
        }
    }
});

ipcMain.handle('teleprompter:prompt-ready', (event, id) => {
    if (!editor || editor.isDestroyed() || event.sender !== editor.webContents || ![1, 2, 3].includes(id)) {
        throw new Error('Invalid sender');
    }
    const win = [...prompts.keys()].find(item => item.promptId === id && prompts.get(item) === session);
    if (!win || win.isDestroyed()) return;
    // A frameless, non-resizable window covers the complete display bounds.
    // Windows fullscreen on a thick frame adds invisible sizing insets.
    win.setBounds(win.promptDisplay.bounds);
    win.setAlwaysOnTop(true, 'screen-saver');
    win.promptReady = true;
    if (!smokeOutput) win.show();
});

app.whenReady().then(createEditor);
app.on('window-all-closed', () => app.quit());
