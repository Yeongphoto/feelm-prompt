const assert = require('node:assert/strict');
const fs = require('node:fs');

async function waitFor(predicate) {
    for (let attempt = 0; attempt < 100; attempt++) {
        if (await predicate()) return;
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Native window check timed out');
}

async function run({ app, editor, prompts, screen, output }) {
    const report = { ok: false, displays: screen.getAllDisplays().length };
    try {
        const count = Math.min(2, report.displays);
        await editor.webContents.executeJavaScript(`
            document.getElementById('useMon2').checked = ${count === 2};
            startPrompter();
        `);
        await waitFor(() => prompts.size === count);
        await waitFor(async () => {
            const ready = await Promise.all([...prompts.keys()].map(win =>
                win.webContents.executeJavaScript('!!document.getElementById("stage")')));
            return ready.every(Boolean);
        });
        await waitFor(() => prompts.size === count && [...prompts.keys()].every(win => win.promptReady));
        for (const win of prompts.keys()) win.show();
        await waitFor(() => [...prompts.keys()].every(win => {
            const bounds = win.getContentBounds();
            const target = screen.getDisplayMatching(bounds).bounds;
            return prompts.size === count && bounds.x === target.x && bounds.y === target.y
                && bounds.width === target.width && bounds.height === target.height;
        }));
        report.windows = await Promise.all([...prompts.keys()].map(async win => {
            assert.equal(win.isAlwaysOnTop(), true);
            assert.equal(win.isResizable(), false);
            assert.equal(win.isMovable(), false);
            assert.equal(win.isMaximizable(), false);
            const canvas = await win.webContents.executeJavaScript(`({
                width: document.getElementById('stage').offsetWidth,
                height: document.getElementById('stage').offsetHeight,
                buttonHidden: document.getElementById('fullscreen-button').hidden
            })`);
            assert.equal(canvas.width, 1920);
            assert.equal(canvas.height, 1080);
            assert.equal(canvas.buttonHidden, true);
            return { fullscreen: true, fixed: true, bounds: win.getContentBounds(), canvas };
        }));
        assert.equal(await editor.webContents.executeJavaScript("document.querySelector('.playback-controller') === null"), true);
        const first = [...prompts.keys()][0];
        await first.webContents.executeJavaScript("document.querySelector('[data-command=speedUp]').click()");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win =>
            win.webContents.executeJavaScript('speed === 2.5')))).every(Boolean));
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win =>
            win.webContents.executeJavaScript('playing')))).every(Boolean));
        for (const win of prompts.keys()) {
            assert.equal(await win.webContents.executeJavaScript("document.getElementById('playbackSpeed').textContent"), '2.5');
            assert.equal(await win.webContents.executeJavaScript("document.getElementById('playbackStatus').dataset.playing"), 'true');
        }
        await [...prompts.keys()].at(-1).webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win =>
            win.webContents.executeJavaScript('!playing')))).every(Boolean));
        report.playbackControls = true;
        const before = await first.webContents.executeJavaScript('pos');
        await first.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowUp'}))");
        await waitFor(async () => (await first.webContents.executeJavaScript('pos')) > before);
        const afterUp = await first.webContents.executeJavaScript('pos');
        await first.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowDown'}))");
        await waitFor(async () => (await first.webContents.executeJavaScript('pos')) < afterUp);
        report.reversedArrows = true;
        [...prompts.keys()][0].close();
        await waitFor(() => prompts.size === 0);
        assert.equal(editor.isDestroyed(), false);
        report.closeTogether = true;
        await editor.webContents.executeJavaScript('startPrompter()');
        await waitFor(() => prompts.size === count);
        const win = [...prompts.keys()][0];
        let prevented = false;
        win.webContents.emit('before-input-event', { preventDefault() { prevented = true; } },
            { type: 'keyDown', key: 'Escape' });
        await waitFor(() => prompts.size === 0);
        assert.equal(prevented, true);
        assert.equal(editor.isDestroyed(), false);
        report.escapeHandler = true;
        report.restart = true;
        report.ok = true;
    } catch (error) {
        report.error = error.stack;
        report.remainingBounds = [...prompts.keys()].map(win => ({
            promptId: win.promptId, fullscreen: win.isFullScreen(),
            actual: win.getBounds(), content: win.getContentBounds(), expected: screen.getDisplayMatching(win.getBounds()).bounds
        }));
        report.renderers = await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript(`({
            desktop: typeof window.opener.teleprompterDesktop,
            ready: typeof window.opener.teleprompterDesktop.readyPrompt,
            title: document.title
        })`)));
    }
    fs.writeFileSync(output, JSON.stringify(report, null, 2));
    app.exit(report.ok ? 0 : 1);
}

module.exports = { run };
