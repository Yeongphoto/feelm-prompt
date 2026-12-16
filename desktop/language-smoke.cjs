const fs = require('node:fs');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const languages = ['en', 'ja', 'zh-CN', 'es', 'ko'];
const save = ['Save', '保存', '保存', 'Guardar', '저장'];

async function choose(win, code) {
    await win.webContents.executeJavaScript(`(() => {
        const menu = document.getElementById('ui-language');
        menu.value = ${JSON.stringify(code)};
        menu.dispatchEvent(new Event('input',{bubbles:true}));
        menu.dispatchEvent(new Event('change',{bubbles:true}));
    })()`);
}

async function editorCheck(win, output, report) {
    const contents = win.webContents;
    const run = code => contents.executeJavaScript(code);
    const original = win.getBounds();
    const desktop = await run('!!window.teleprompterDesktop');
    const startup = await run('({lang:document.documentElement.lang,saved:localStorage.getItem(PromptUI.storageKey)})');
    if (startup.saved) assert.equal(startup.lang, startup.saved);
    if (desktop) report.startupLanguage = startup;
    const settle = () => run('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    const project = () => run(`(() => {
        const p = projectFiles.buildProject();
        return {script:p.script,settings:p.settings,view:p.view,dirty:projectFiles.isDirty()};
    })()`);
    const initial = await project();
    assert.equal(initial.dirty, false);
    await choose(win, 'es');
    assert.deepEqual(await project(), initial);
    const loaded = once(contents, 'did-finish-load');
    contents.reload();
    await loaded;
    assert.equal(await run("document.documentElement.lang+' '+document.getElementById('project-save').textContent"), 'es Guardar');
    assert.equal(await run("document.getElementById('scriptInput').textContent.includes('Cómo usar')"),true);
    await run(`(() => {
        const input = document.getElementById('scriptInput');
        input.innerHTML = '<div>저장</div><div title="대본">대본</div><b>Español 日本語 简体中文</b>';
        document.getElementById('m2X').checked = true;
        projectFiles.refreshStatus();
    })()`);
    const edited = await project();
    assert.equal(edited.dirty, true);
    for (const [width, height] of [[900,560],[1024,680],[1280,720],[1366,768],[1600,900]]) {
        win.setContentSize(width,height);
        await settle();
        for (const [i, code] of languages.entries()) {
            await choose(win, code);
            if (desktop && width===900) await settle();
            const info = await run(`(() => {
                const get = selector => document.querySelector(selector);
                const bounds = selector => get(selector).getBoundingClientRect();
                const issues = [...document.querySelectorAll('header, .toolbar, .project-bar, .editor-sidebar, .sidebar-scroll, .monitor-row, .shortcut-list div, .take-mode, .open-btn, #slide-load, #mobile-open')]
                    .filter(el => el.offsetWidth && el.scrollWidth > el.clientWidth + 1)
                    .map(el => [el.id || el.className, el.clientWidth, el.scrollWidth]);
                const clone = document.body.cloneNode(true);
                clone.querySelectorAll('script,style,#scriptInput,#ui-language option').forEach(el=>el.remove());
                const labels = [...clone.querySelectorAll('[title],[aria-label],[alt]')].map(el =>
                    [el.title,el.getAttribute('aria-label'),el.getAttribute('alt')].join(' ')).join(' ');
                return {
                    lang:document.documentElement.lang, save:get('#project-save').textContent,
                    fits:bounds('#marginVal').right <= bounds('.toolbar').right && bounds('#project-status').right <= bounds('.project-bar').right &&
                        bounds('.open-btn').bottom <= innerHeight && bounds('.editor-sidebar').left >= bounds('.editor-viewport').right &&
                        bounds('.take-mode').top >= bounds('.sidebar-scroll').bottom && bounds('#ui-language').right <= innerWidth,
                    issues, leftover:(labels + clone.textContent).match(/[가-힣]+/g)
                };
            })()`);
            assert.equal(info.lang,code);
            assert.equal(info.save,save[i]);
            assert.ok(info.fits, JSON.stringify([width,height,code,info]));
            assert.deepEqual(info.issues, [], JSON.stringify([width,height,code,info]));
            if (code === 'ja') assert.ok(await run("document.querySelector('.shortcut-list').textContent.includes('再生 / 一時停止')"));
            if (width === 900 || width === 1366) {
                assert.ok(await run(`(() => {
                    const toggle = document.querySelector('#editor-expand');
                    toggle.click();
                    const bar = document.querySelector('.project-bar');
                    const fits = bar.scrollWidth <= bar.clientWidth + 1 &&
                        document.querySelector('#project-status').getBoundingClientRect().right <= bar.getBoundingClientRect().right;
                    toggle.click();
                    return fits;
                })()`), 'Expanded file row: ' + width + ' ' + code);
            }
            if (code !== 'ko') assert.equal(info.leftover, null, JSON.stringify([code,info.leftover]));
            assert.deepEqual(await project(),edited);
            if (desktop && width===900) {
                assert.equal(await run(`(() => {
                    const modal = document.getElementById('mobile-dialog');
                    modal.showModal();
                    const fits = modal.scrollWidth <= modal.clientWidth + 1;
                    modal.close();
                    return fits;
                })()`),true,code+' mobile dialog width');
            }
            if (desktop && width===900) {
                fs.writeFileSync(output.replace(/\.json$/, '-ui-'+code+'.png'), (await contents.capturePage()).toPNG());
            }
        }
    }
    if (desktop) {
        await choose(win,'en');
        await run(`(() => {
            const input = document.getElementById('scriptInput');
            input.innerHTML = '<div><b style="color:#00e5ff">THE NIGHT SKY</b></div><div><br></div><div>Look up on a clear night.</div><div>That faint band of light overhead</div><div>is our galaxy, the <b style="color:#ffd580">Milky Way.</b></div><div><br></div><div>Every star you see is part of it.</div>';
            document.getElementById('m2X').checked = false;
            document.getElementById('useMon2').checked = true;
            document.getElementById('globalSize').value = 76;
            document.getElementById('globalHeight').value = 1.5;
            updateEditorStyle();
            document.querySelector('.editor-scroll-wrapper').scrollTop = 384;
            projectFiles.refreshStatus();
        })()`);
        await settle();
        fs.writeFileSync(output.replace(/\.json$/, '-editor-en.png'), (await contents.capturePage()).toPNG());
        await run("document.getElementById('globalSize').value=80;document.getElementById('globalHeight').value=1.2;updateEditorStyle();document.querySelector('.editor-scroll-wrapper').scrollTop=0");
        await choose(win,'ko');
    }
    await run("document.getElementById('m2X').checked=false; document.getElementById('useMon2').checked=false");
    await run(`(() => {
        document.getElementById('scriptInput').innerHTML = ${JSON.stringify(initial.script.html)};
        projectFiles.refreshStatus();
    })()`);
    win.setBounds(original);
    await settle();
    report[desktop ? 'desktopLanguageSwitchReloadAndSizes' : 'webLanguageSwitchReloadAndSizes'] = languages;
}

async function outputs(editor, prompts, waitFor, report) {
    const windows = [...prompts.keys()];
    const snapshot = () => Promise.all(windows.map(win => win.webContents.executeJavaScript(
        '({pos, speed, playing, html:el.innerHTML, flip:getComputedStyle(el.parentElement).transform})')));
    const before = await snapshot();
    for (const code of languages) {
        await choose(editor,code);
        for (const win of windows) {
            await waitFor(() => win.webContents.executeJavaScript(`document.documentElement.lang === '${code}'`));
            const labels = await win.webContents.executeJavaScript(`(() => {
                const clone=document.body.cloneNode(true);
                clone.querySelectorAll('script, #stage').forEach(el=>el.remove());
                const labels=[...clone.querySelectorAll('[aria-label], [title], [alt]')].map(el=>[el.title,el.getAttribute('aria-label'),el.getAttribute('alt')].join(' '));
                return (clone.textContent + labels.join(' ')).match(/[가-힣]+/g);
            })()`);
            if (code !== 'ko') assert.equal(labels,null,JSON.stringify([win.promptId,code,labels]));
        }
        assert.deepEqual(await snapshot(),before);
    }
    report.outputLanguagesAndUnchangedPosition = true;
}
module.exports = { editorCheck, outputs, choose, languages };
