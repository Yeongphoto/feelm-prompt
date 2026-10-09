const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('node:path');
const { orderDisplays, promptWindowOptions } = require('./display-layout.cjs');

let editor;
let session = 0;
const prompts = new Map();
const smokeOutput = process.argv.find(arg => arg.startsWith('--smoke-test='))?.slice('--smoke-test='.length);
if (smokeOutput) app.setPath('userData', path.join(path.dirname(smokeOutput), 'smoke-profile'));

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
        backgroundColor: '#09090b',
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            backgroundThrottling: false,
            nodeIntegration: false, contextIsolation: true, sandbox: true
        }
    });
    editor.removeMenu();
    editor.webContents.on('will-navigate', event => event.preventDefault());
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
            prompts.delete(win);
            closeSession(id);
        });
    });
    editor.on('closed', () => {
        for (const id of new Set(prompts.values())) closeSession(id);
        editor = null;
    });
    const loaded = editor.loadFile(path.join(__dirname, '..', 'public', 'index.html'));
    if (smokeOutput) loaded.then(() => require('./smoke-test.cjs').run({
        app, editor, prompts, screen, output: smokeOutput
    }));
}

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
