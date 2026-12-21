const assert = require('node:assert/strict');

module.exports = async function checkEditor({editor, director, waitFor, report}) {
    const edit = code => editor.webContents.executeJavaScript(code);
    const output = code => director.webContents.executeJavaScript(code);
    const settle = () => edit('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    const measure = `(() => {
        const frame = document.querySelector('.editor-frame, #stage');
        const text = document.querySelector('.prompt-text');
        const box = frame.getBoundingClientRect(), origin = text.getBoundingClientRect();
        const scale = box.width / 1920;
        const range = document.createRange();
        range.selectNodeContents(text.firstChild.firstChild);
        const lines = Array.from(range.getClientRects(), r =>
            [(r.left-box.left)/scale, (r.top-origin.top)/scale, r.width/scale]);
        const target = document.getElementById('caret-target').firstChild;
        range.setStart(target, 4); range.setEnd(target, 5);
        const caret = range.getBoundingClientRect();
        return {width:frame.offsetWidth, height:frame.offsetHeight, scale, lines,
            center:(caret.top+caret.bottom-box.top-box.bottom)/2/scale,
            fits:box.left>=0 && box.top>=0 && box.right<=innerWidth && box.bottom<=innerHeight};
    })()`;
    function compare(a, b) {
        assert.ok(a.fits && a.width === 1920 && a.height === 1080 && a.scale > 0);
        assert.ok(Math.abs(a.center) < 1.1 && Math.abs(b.center) < 1.1, JSON.stringify([a.center,b.center]));
        assert.ok(a.lines.length > 10);
        assert.equal(a.lines.length, b.lines.length);
        a.lines.forEach((line,i) => line.forEach((value,j) =>
            assert.ok(Math.abs(value-b.lines[i][j]) < 0.15, 'Line ' + i + ' differs in logical coordinates')));
    }
    await edit(`document.getElementById('globalHeight').value = 1.5;
        document.getElementById('globalMargin').value = 13; setAlign('center')`);
    await waitFor(() => output("el.style.left === '13%' && getComputedStyle(el).lineHeight === '150px'"));
    await settle();
    const expected = await output(measure);
    const original = await edit(measure);
    compare(original, expected);
    await edit("document.getElementById('editor-expand').click()");
    await settle();
    const expanded = await edit(measure);
    compare(expanded, expected);
    assert.ok(expanded.scale >= original.scale);
    await edit(`document.getElementById('editor-expand').click();
        document.getElementById('globalHeight').value = 1.2;
        document.getElementById('globalMargin').value = 10; setAlign('left')`);
    await waitFor(() => output("el.style.left === '10%'"));
    await settle();
    compare(await edit(measure), await output(measure));
    report.editorAndDirectorLineGeometry = true;

    await output(`window.caretMessages = [];
        window.observeCaret = e => { if (e.data?.cmd === 'syncCaret') caretMessages.push(typeof e.data.val.html); };
        addEventListener('message', observeCaret)`);
    await edit(`(() => {
        const node = document.getElementById('caret-target').firstChild;
        window.getSelection().collapse(node, 5); updateEditorRatio(); updateEditorRatio();
        node.appendData('!');
        document.getElementById('scriptInput').dispatchEvent(new InputEvent('input',{inputType:'insertText', bubbles:true}));
        node.deleteData(node.length-1,1);
        window.getSelection().collapse(node, 4); updateEditorRatio(true);
    })()`);
    await waitFor(() => output('caretMessages.length >= 3'));
    await settle();
    assert.deepEqual(await output("removeEventListener('message', observeCaret); caretMessages"), ['undefined','string','string']);
    assert.equal(await output("document.getElementById('caret-target').textContent"), 'Cursor target');
    report.editorCaretOnlyMessages = true;
};

module.exports.checkStart = async function checkStart(editor, prompts, waitFor, report) {
    const edit = code => editor.webContents.executeJavaScript(code);
    const original = await edit('projectFiles.buildProject()');
    for (const [size, lh, scroll] of [[80, 1.2, 0], [112, 1.4, 0], [80, 1.2, 317]]) {
        const initial = await edit(`(async () => {
            const input = document.getElementById('scriptInput');
            const viewport = document.querySelector('.editor-scroll-wrapper');
            const project = projectFiles.buildProject();
            project.script.html = '<div>시작 위치 확인</div>'.repeat(20);
            project.settings.size = ${size};
            project.settings.lineHeight = ${lh};
            project.settings.monitors.forEach(m => m.enabled = m.id === 1);
            project.view = {caret:${scroll ? 'null' : '{path:[0,0],offset:1}'}, editorRatio:0};
            projectFiles.applyProject(project);
            viewport.scrollTop = ${scroll};
            const bounds = document.querySelector('.editor-frame').getBoundingClientRect();
            const line = input.firstChild.getBoundingClientRect();
            const offset = (line.top + line.bottom - bounds.top - bounds.bottom) * 540 / bounds.height;
            const before = viewport.scrollTop;
            await startPrompter();
            return {before, offset, top:parseFloat(childWindows[0].document.getElementById('tele').style.top)};
        })()`);
        assert.ok(Math.abs(initial.offset + scroll) < 1, JSON.stringify(initial));
        assert.ok(Math.abs(initial.top + initial.before) < 0.1);
        await waitFor(() => prompts.size === 1 && [...prompts.keys()][0].promptReady);
        const output = code => [...prompts.keys()][0].webContents.executeJavaScript(code);
        const stable = await output(`(async () => {
            const originalWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
            try {
                Object.defineProperty(window,'innerWidth',{configurable:true,value:0});
                fitStage();
                if (!stage.getBoundingClientRect().width) throw Error('Output scale collapsed at startup');
            } finally {
                Object.defineProperty(window,'innerWidth',originalWidth);
                fitStage();
            }
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const box = stage.getBoundingClientRect();
            const line = el.firstChild.getBoundingClientRect();
            return {pos, offset:(line.top + line.bottom - box.top - box.bottom) * 540 / box.height};
        })()`);
        assert.ok(Math.abs(stable.offset + scroll) < 1, JSON.stringify(stable));
        assert.ok(Math.abs(stable.pos - initial.top) < 0.1);
        assert.equal(await edit("document.querySelector('.editor-scroll-wrapper').scrollTop"), initial.before);
        await output("document.getElementById('playbackToggle').click()");
        await waitFor(() => output('playing'));
        assert.equal(await output('motion.snapshot().pos'), stable.pos);
        await edit('closePrompters()');
        await waitFor(() => prompts.size === 0);
    }
    await edit(`projectFiles.applyProject(${JSON.stringify(original)})`);
    report.firstLineAndScrolledStartStable = true;
};
