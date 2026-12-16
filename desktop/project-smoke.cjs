const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { BrowserWindow } = require('electron');

async function runProjectSmoke({ editor, dialog, output, report }) {
    const a = path.join(path.dirname(output), '프로젝트 저장 검증.prt');
    const b = path.join(path.dirname(output), '프로젝트 다른 이름 검증.prt');
    const bad = path.join(path.dirname(output), '프로젝트 오류 검증.prt');
    let nextSave = a, nextOpen = a, saveDialogCount = 0;
    const originals = { save: dialog.showSaveDialog, open: dialog.showOpenDialog, confirm: dialog.showMessageBox };
    dialog.showSaveDialog = async () => { saveDialogCount++; return nextSave ? { canceled: false, filePath: nextSave } : { canceled: true }; };
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [nextOpen] });
    dialog.showMessageBox = async () => ({ response: 1 });
    let web;
    try {
        const txtResult = await editor.webContents.executeJavaScript(`(async () => {
            const input=document.getElementById('scriptInput'), old=input.innerHTML;
            const originalConfirm=window.confirm; window.confirm=()=>true;
            try {
                const text='한글 대본 <script>실행 금지</script>\\r\\n둘째 줄\\r\\n\\r\\n끝';
                const target={files:[new File(['\\ufeff'+text],'대본.txt')],value:'선택됨'};
                const loaded=await loadTextScript({target});
                const blob=textScriptBlob(),bytes=new Uint8Array(await blob.arrayBuffer());
                const exported=await blob.text();
                window.confirm=()=>false;
                const before=input.innerHTML;
                const cancelled=await loadTextScript({target:{files:[new File(['교체'],'취소.txt')],value:'x'}});
                return {loaded,reset:target.value==='',safe:!input.querySelector('script'),
                    lines:input.children.length===4,bom:bytes[0]===239&&bytes[1]===187&&bytes[2]===191,
                    text:exported.includes('한글 대본 <script>실행 금지</script>\\r\\n둘째 줄'),
                    cancelled:!cancelled&&input.innerHTML===before};
            } finally {window.confirm=originalConfirm;input.innerHTML=old;}
        })()`);
        assert.ok(Object.values(txtResult).every(Boolean),JSON.stringify(txtResult));
        report.txtImportExportAndCancel=true;
        const layout=await editor.webContents.executeJavaScript(`(() => {
            const bar=document.querySelector('.project-bar'),toolbar=document.querySelector('.toolbar');
            const centers=[...toolbar.querySelectorAll('.tool-group')].map(el=>{const r=el.getBoundingClientRect();return r.top+r.height/2;});
            return {htmlInBar:!!bar.querySelector('.html-actions')&&!toolbar.querySelector('.html-actions'),
                separator:!!bar.querySelector('[aria-orientation="vertical"]'),
                icons:['project-save','project-save-as','project-open'].every(id=>!!document.getElementById(id).querySelector('svg')),
                sameRow:Math.max(...centers)-Math.min(...centers)<1,fits:toolbar.scrollWidth<=toolbar.clientWidth+1};
        })()`);
        assert.ok(Object.values(layout).every(Boolean),JSON.stringify(layout));
        const originalBounds=editor.getBounds();
        editor.setSize(900,600);
        await editor.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
        assert.equal(await editor.webContents.executeJavaScript(`(() => {
            const button = document.querySelector('.monitor-settings-grid + #mobile-open');
            const rect = button.getBoundingClientRect();
            const monitors = button.previousElementSibling.getBoundingClientRect();
            return document.querySelectorAll('#mobile-open').length === 1 && rect.height > 0 &&
                rect.top >= monitors.bottom && Math.abs(rect.width - monitors.width) < 1 &&
                rect.bottom <= document.getElementById('slide-materials').getBoundingClientRect().top &&
                rect.bottom <= document.querySelector('.sidebar-scroll').getBoundingClientRect().bottom;
        })()`), true);
        assert.equal(await editor.webContents.executeJavaScript(`(() => {
            const toolbar=document.querySelector('.toolbar');const rows=[...toolbar.querySelectorAll('.tool-group')].map(el=>el.getBoundingClientRect().top);
            const last=document.getElementById('globalMargin');toolbar.scrollLeft=toolbar.scrollWidth;
            return Math.max(...rows)-Math.min(...rows)<3 && last.getBoundingClientRect().right<=toolbar.getBoundingClientRect().right;
        })()`),true);
        editor.setBounds(originalBounds);
        await editor.webContents.executeJavaScript("document.querySelector('.toolbar').scrollLeft=0;new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
        report.fileIconsAndSingleRowToolbar=true;
        await editor.webContents.executeJavaScript(`(() => {
            childWindows=[];takeRecorder.end('프로젝트 저장 검증 준비');
            const el=document.getElementById('scriptInput'); el.innerHTML='<div><b>프로젝트 대본 한글</b><br><u>두 번째 줄</u></div>';
            currentCaret={path:[0,0,0],offset:3}; latestTakePoint=null;
            document.getElementById('globalSize').value=96; document.getElementById('globalHeight').value=1.5;
            document.getElementById('globalMargin').value=12; document.getElementById('useMon3').checked=true;
            document.getElementById('m3Y').checked=true; setAlign('center');
            playbackState.speed=1.5; playbackState.playing=true;
            takeRecorder.start({html:el.innerHTML,text:el.textContent});
            takeRecorder.observe({hash:textFingerprint(el.textContent),offset:3,lineOffset:0.2});
            takeRecorder.setPlayback(playbackState);
        })()`);
        await new Promise(resolve => setTimeout(resolve, 150));
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.saveProject()'), true,
            await editor.webContents.executeJavaScript('document.getElementById("project-status").textContent'));
        const saved = JSON.parse(fs.readFileSync(a, 'utf8'));
        assert.equal(saved.settings.align, 'center'); assert.equal(saved.settings.size, 96);
        assert.ok(saved.records.takes.at(-1).durationMs > 0);
        assert.equal(saved.records.takes.at(-1).status,'recording');
        assert.ok(saved.records.takes.at(-1).markers.at(-1).stop);
        await editor.webContents.executeJavaScript('projectFiles.saveProject()');
        assert.equal(saveDialogCount, 1, 'Save must reuse the selected native path');
        const original = fs.readFileSync(a, 'utf8');
        nextSave = b;
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.saveProject(true)'), true);
        assert.equal(fs.readFileSync(a, 'utf8'), original);
        nextSave = null;
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.saveProject(true)'), false);
        await editor.webContents.executeJavaScript("document.getElementById('globalSize').value=150;updateEditorStyle();document.getElementById('scriptInput').innerHTML='<div>변경됨</div>';projectFiles.refreshStatus()");
        const before = await editor.webContents.executeJavaScript('JSON.stringify(projectFiles.buildProject().script)');
        fs.writeFileSync(bad, '{not-json'); nextOpen = bad;
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.loadProject()'), false);
        assert.equal(await editor.webContents.executeJavaScript('JSON.stringify(projectFiles.buildProject().script)'), before);
        nextOpen = a;
        dialog.showMessageBox = async () => ({ response: 0 });
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.loadProject()'), false);
        assert.equal(await editor.webContents.executeJavaScript('JSON.stringify(projectFiles.buildProject().script)'), before);
        dialog.showMessageBox = async () => ({ response: 1 });
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.loadProject()'), true);
        const restored = await editor.webContents.executeJavaScript(`({html:document.getElementById('scriptInput').innerHTML,align:currentAlign,
            size:Number(document.getElementById('globalSize').value),editorSize:getComputedStyle(document.getElementById('scriptInput')).fontSize,
            speed:playbackState.speed,playing:playbackState.playing,recording:takeRecorder.snapshot().recording,
            duration:takeRecorder.snapshot().durationMs,markers:takeRecorder.snapshot().markers.length,
            mirror:document.getElementById('m3Y').checked,dirty:projectFiles.isDirty()})`);
        const latest = JSON.parse(original).records.takes.at(-1);
        assert.equal(restored.html, saved.script.html); assert.equal(restored.align, 'center');
        assert.equal(restored.size,96); assert.equal(restored.editorSize,'96px');
        assert.equal(restored.speed, 1.5); assert.equal(restored.playing, false); assert.equal(restored.recording, false);
        assert.equal(restored.duration, latest.durationMs); assert.equal(restored.markers, latest.markers.length);
        assert.equal(restored.mirror, true); assert.equal(restored.dirty, false);
        await editor.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
        editor.show(); await editor.webContents.capturePage().then(image => fs.writeFileSync(path.join(path.dirname(output), 'desktop-smoke-project.png'), image.toPNG()));
        const langCheck = require('./language-smoke.cjs');
        const snapshot = () => editor.webContents.executeJavaScript(`(() => {
            const p=projectFiles.buildProject();
            return {dirty:projectFiles.isDirty(), name:document.getElementById('project-name').textContent, view:p.view, script:p.script, settings:p.settings};
        })()`);
        const beforeSwitch = await snapshot();
        assert.equal(beforeSwitch.dirty,false);
        assert.equal(beforeSwitch.name,path.basename(a));
        assert.deepEqual(beforeSwitch.view,saved.view);
        await editor.webContents.executeJavaScript("languageMenu.focus()");
        for (const code of ['ja','en','ko']) {
            await langCheck.choose(editor,code);
            assert.deepEqual(await snapshot(),beforeSwitch);
        }
        await editor.webContents.executeJavaScript("languageMenu.blur()");
        report.loadedProjectLanguageSwitchPreservesCaretAndSavedState = true;
        report.projectNativeSaveOpen = true;

        // A renderer without preload exercises the exact web file-handle path and common file format.
        web = new BrowserWindow({ show: false, width: 1440, height: 960, webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false } });
        await web.loadFile(path.join(__dirname, '..', 'public', 'index.html'));
        await require('./language-smoke.cjs').editorCheck(web,output,report);
        const webEdit = code => web.webContents.executeJavaScript(code);
        assert.equal(await webEdit("document.getElementById('mobile-open').offsetHeight"), 0);
        report.mobileButtonBelowMonitorsInDesktopOnly = true;
        const settle = () => webEdit('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
        const panelBounds = `(() => {
            const box = selector => document.querySelector(selector).getBoundingClientRect();
            const view = box('.editor-viewport'), panel = box('.editor-sidebar'), frame = box('.editor-frame');
            const start = box('.open-btn'), take = box('.take-mode'), list = document.querySelector('.sidebar-scroll');
            const scrollEnd = box('.sidebar-scroll').bottom;
            return {
                width:Math.round(frame.width),
                adjacent:panel.width>0 && panel.left>=view.right && Math.abs(view.bottom-panel.bottom)<1,
                actions: start.bottom<=innerHeight && start.right<=innerWidth && start.width>0 && take.width>0 &&
                    take.top>=scrollEnd && take.bottom<=innerHeight,
                fits:list.scrollWidth<=list.clientWidth+1, overflow:list.scrollHeight-list.clientHeight
            };
        })()`;
        for (const [width,height,minimum] of [[1920,1080,1480],[1366,729,950],[900,560,570]]) {
            web.setContentSize(width, height);
            await settle();
            const bounds = await webEdit(panelBounds);
            assert.ok(bounds.adjacent && bounds.actions && bounds.fits && bounds.width>=minimum, JSON.stringify(bounds));
            if(width===900) {
                assert.ok(bounds.overflow>0);
                await webEdit("document.querySelector('.sidebar-scroll').scrollTop=1000");
                assert.deepEqual(await webEdit(panelBounds),bounds);
                await webEdit("document.querySelector('.sidebar-scroll').scrollTop=0");
            }
        }
        report.editorRightPanelAndPinnedStart = true;
        await webEdit(`(() => {
            const input = document.getElementById('scriptInput');
            input.innerHTML = Array.from({length:240}, (_,i) => '<div>테스트 ' + i + ' 번째 줄입니다.</div>').join('');
            input.focus();
            window.getSelection().collapse(input.firstChild.firstChild, 2);
            updateEditorRatio();
            document.querySelector('.editor-scroll-wrapper').scrollTop = 120 * 96 + 48;
        })()`);
        await settle();
        const checkLine = `(() => {
            const frame = document.querySelector('.editor-frame').getBoundingClientRect();
            const text = document.getElementById('scriptInput');
            const line = text.children[120].getBoundingClientRect();
            return { fits:frame.top>0 && frame.bottom<innerHeight && frame.left>=0 && frame.right<=innerWidth,
                height:frame.height, centered:Math.abs(line.top+line.bottom-frame.top-frame.bottom)<3,
                offset:currentCaret.offset, textHeight:text.offsetHeight };
        })()`;
        assert.equal((await webEdit(checkLine)).centered, true);
        await webEdit("document.getElementById('globalSize').value = 110; updateEditorStyle()");
        await settle();
        const compact = await webEdit(checkLine);
        assert.ok(compact.centered && compact.fits && compact.height > 150 && compact.offset === 2, JSON.stringify(compact));
        await webEdit("document.getElementById('editor-expand').click()");
        await settle();
        const expanded = await webEdit(checkLine);
        assert.ok(expanded.centered && expanded.fits && expanded.height > compact.height);
        const expandedPanel = await webEdit(panelBounds);
        assert.ok(!expandedPanel.adjacent && expandedPanel.actions);
        assert.equal(compact.textHeight, expanded.textHeight);
        await webEdit("document.getElementById('editor-expand').click()");
        web.setContentSize(1440, 920);
        await settle();
        const large = await webEdit(checkLine);
        assert.ok(large.centered && large.fits && large.textHeight === compact.textHeight);
        report.editorResizeAndScrolledLine = true;
        assert.equal(await web.webContents.executeJavaScript(`slideMaterials.load(new File([${JSON.stringify(require('./slides-smoke.cjs').fixture())}],'web.pdf'))`),true);
        assert.equal(await webEdit("!document.getElementById('slide-clear').hidden && document.getElementById('slide-preview').offsetHeight===54"), true);
        assert.equal(await web.webContents.executeJavaScript('slideMaterials.turn(1)'),true);
        await web.webContents.executeJavaScript('slideMaterials.clear()');
        report.pdfWithoutDesktopPreload=true;
        for(const kind of ['pptx','hwpx']){
            const bytes=require('./material-fixtures.cjs')[kind];
            assert.equal(await web.webContents.executeJavaScript(`slideMaterials.load(new File([Uint8Array.from(atob(${JSON.stringify(bytes)}),c=>c.charCodeAt(0))],'web.${kind}'))`),true);
            assert.equal(await web.webContents.executeJavaScript('slideMaterials.state().count'),2);
            await webEdit("window.editorPreview=document.querySelector('.slide-summary iframe'); document.getElementById('editor-expand').click()");
            await settle();
            await webEdit("document.getElementById('editor-expand').click()");
            await settle();
            assert.equal(await webEdit(`(() => {
                const preview = document.querySelector('.slide-summary iframe');
                return preview === window.editorPreview && preview.offsetWidth===96 && preview.offsetHeight===54 &&
                    document.getElementById('slide-preview').offsetHeight===0 &&
                    !document.getElementById('slide-clear').hidden && slideMaterials.state().page===1;
            })()`),true);
            await web.webContents.executeJavaScript('slideMaterials.turn(1)');
            await webEdit("document.getElementById('slide-clear').click();delete window.editorPreview");
            assert.equal(await webEdit("document.getElementById('slide-clear').hidden && !document.querySelector('.slide-summary iframe')"),true);
        }
        report.editorMaterialPreviewSurvivesExpansion=true;
        report.directMaterialsWithoutDesktopPreload=true;
        await web.webContents.executeJavaScript(`(() => {
            window.fileText=${JSON.stringify(original)};
            window.confirm=()=>true;
            window.webPickerCount=0;
            window.webHandle={name:'웹 호환 검증.prt',getFile:async()=>new File([window.fileText],'웹 호환 검증.prt'),
                createWritable:async()=>({write:async text=>window.fileText=text,close:async()=>{},abort:async()=>{}})};
            window.showOpenFilePicker=async()=>[window.webHandle];
            window.showSaveFilePicker=async()=>{window.webPickerCount++;return window.webHandle;};
        })()`);
        assert.equal(await web.webContents.executeJavaScript('projectFiles.loadProject()'), true);
        assert.equal(await web.webContents.executeJavaScript('document.getElementById("scriptInput").textContent'), '프로젝트 대본 한글두 번째 줄');
        assert.equal(await web.webContents.executeJavaScript('Number(document.getElementById("globalSize").value)'),96);
        assert.deepEqual(await web.webContents.executeJavaScript(`(() => {
            const el = document.getElementById('scriptInput'), css = getComputedStyle(el);
            return [css.fontSize, css.lineHeight, css.textAlign, el.style.left, el.style.width];
        })()`), ['96px', '144px', 'center', '12%', '76%']);
        assert.equal(await web.webContents.executeJavaScript('projectFiles.saveProject()'), true);
        assert.equal(await web.webContents.executeJavaScript('webPickerCount'), 0, 'Save must overwrite the opened web file');
        await webEdit("window.webHandle = {...webHandle, name:'Second copy.prt'};true");
        assert.equal(await web.webContents.executeJavaScript('projectFiles.saveProject(true)'), true);
        assert.equal(await web.webContents.executeJavaScript('webPickerCount'), 1);
        const filenameAndTooltip = () => webEdit("(() => {const label = document.querySelector('#project-name');return [label.textContent,label.title]})()");
        await langCheck.choose(web, 'es');
        assert.deepEqual(await filenameAndTooltip(), ['Second copy.prt','Second copy.prt']);
        await langCheck.choose(web, 'ko');
        const webContents = await web.webContents.executeJavaScript('fileText');
        fs.writeFileSync(b, webContents); nextOpen = b;
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.loadProject()'), true);
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.buildProject().script.html'), restored.html);
        const legacyPath=path.join(path.dirname(output),'이전 형식 호환 검증.invide');
        fs.writeFileSync(legacyPath,webContents);nextOpen=legacyPath;
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.loadProject()'),true);
        report.legacyInvideProjectOpen=true;
        await editor.webContents.executeJavaScript('startPrompter()');
        let director;
        for (let attempt=0;attempt<50;attempt++) {
            director=BrowserWindow.getAllWindows().find(win=>win.promptId===1 && win.promptReady);
            if(director) break;
            await new Promise(resolve=>setTimeout(resolve,100));
        }
        assert.ok(director,'Director output must open for the restored project');
        assert.equal(await director.webContents.executeJavaScript("getComputedStyle(document.getElementById('tele')).fontSize"),'96px');
        report.projectFontSizeRestoredInWebEditorAndOutput = true;
        const loadedNumber=await editor.webContents.executeJavaScript('takeRecorder.snapshot().number');
        const loadedDuration=await editor.webContents.executeJavaScript('takeRecorder.snapshot().durationMs');
        await director.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}))");
        for(let attempt=0;attempt<50;attempt++) {
            if(await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording')) break;
            await new Promise(resolve=>setTimeout(resolve,100));
        }
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording'),true);
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().number'),loadedNumber);
        assert.ok(await editor.webContents.executeJavaScript('takeRecorder.snapshot().durationMs')>=loadedDuration);
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().markers.filter(m=>m.kind==="take").at(-1).id'),'T2');
        await editor.webContents.executeJavaScript('closePrompters()');
        report.projectResumeFromSavedTime=true;
        assert.equal(await web.webContents.executeJavaScript(`(() => {
            const p=projectFiles.buildProject();p.script.html='<div onclick="window.injected=1"><b>안전 대본</b><script>window.injected=1</script><img src=x onerror="window.injected=1"></div>';
            projectFiles.applyProject(p);return !window.injected&&!document.getElementById('scriptInput').querySelector('script,img,[onclick]');
        })()`), true);
        const fallbackPath=path.join(path.dirname(output),'웹 다운로드 검증.prt');
        const downloaded=new Promise(resolve=>web.webContents.session.once('will-download',(_event,item)=>{
            item.setSavePath(fallbackPath);item.once('done',(_e,state)=>resolve(state));
        }));
        await web.webContents.executeJavaScript("window.showSaveFilePicker=undefined;window.showOpenFilePicker=undefined;window.prompt=()=> '웹 다운로드 검증.prt';true");
        assert.equal(await web.webContents.executeJavaScript('projectFiles.saveProject(true)'),true);
        assert.equal(await downloaded,'completed');
        await langCheck.choose(web, 'ja');
        assert.deepEqual(await filenameAndTooltip(), ['웹 다운로드 검증.prt','웹 다운로드 검증.prt']);
        await langCheck.choose(web, 'ko');
        report.webFilenameAndTooltipAfterSaveAsAndDownload=true;
        require('../public/project-format.js').parse(fs.readFileSync(fallbackPath,'utf8'));
        assert.equal(await web.webContents.executeJavaScript('projectFiles.isDirty()'),true,'Download completion cannot be confirmed by page code');
        assert.equal(await web.webContents.executeJavaScript("(()=>{const event=new Event('beforeunload',{cancelable:true});window.dispatchEvent(event);return event.defaultPrevented;})()"),true);
        report.projectWebDownloadFallback=true;
        report.projectUnsavedGuard=true;
        report.projectWebAppInterchange = true;
        report.projectInvalidFileKeepsDocument = true;
        report.projectSaveAsAndCancel = true;
        const beforeNew=await editor.webContents.executeJavaScript('JSON.stringify(projectFiles.buildProject())');
        dialog.showMessageBox=async()=>({response:0});
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.newProject()'),false);
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.buildProject().records.takes.length'),JSON.parse(beforeNew).records.takes.length);
        const previousFile=fs.readFileSync(legacyPath,'utf8');
        dialog.showMessageBox=async()=>({response:1});
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.newProject()'),true);
        const fresh=await editor.webContents.executeJavaScript(`({html:document.getElementById('scriptInput').innerHTML,
            state:takeRecorder.snapshot(),name:document.getElementById('project-name').textContent,dirty:projectFiles.isDirty(),
            records:JSON.parse(localStorage.getItem(takeStorageKey)).takes.length,speed:playbackState.speed})`);
        assert.equal(fresh.html,'');assert.equal(fresh.name,'제목 없음.prt');assert.equal(fresh.dirty,false);
        assert.equal(fresh.state.sessionId,1);assert.equal(fresh.state.number,0);assert.equal(fresh.state.durationMs,0);
        assert.equal(fresh.state.markers.length,0);assert.equal(fresh.records,0);assert.equal(fresh.speed,1.5);
        const dialogsBefore=saveDialogCount;nextSave=path.join(path.dirname(output),'새 프로젝트 검증.prt');
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.saveProject()'),true);
        assert.equal(saveDialogCount,dialogsBefore+1);assert.equal(fs.readFileSync(legacyPath,'utf8'),previousFile);
        await web.webContents.executeJavaScript('window.confirm=()=>false;true');
        assert.equal(await web.webContents.executeJavaScript('projectFiles.newProject()'),false);
        await web.webContents.executeJavaScript('window.confirm=()=>true;true');
        assert.equal(await web.webContents.executeJavaScript('projectFiles.newProject()'),true);
        assert.equal(await web.webContents.executeJavaScript('projectFiles.buildProject().records.takes.length'),0);
        await web.webContents.executeJavaScript('window.webPickerCount=0;window.showSaveFilePicker=async()=>{window.webPickerCount++;return window.webHandle;};true');
        assert.equal(await web.webContents.executeJavaScript('projectFiles.saveProject()'),true);
        assert.equal(await web.webContents.executeJavaScript('webPickerCount'),1);
        report.newProjectResetsDocumentRecordsAndDestination=true;
        // Exercise clipboard bytes, image references and offline round trips in the real renderer.
        const png=await web.webContents.executeJavaScript(`(() => {
            const canvas=document.createElement('canvas');canvas.width=120;canvas.height=60;
            const ctx=canvas.getContext('2d');ctx.fillStyle='#00cde0';ctx.fillRect(0,0,120,60);return canvas.toDataURL('image/png');
        })()`);
        await web.webContents.executeJavaScript(`(async () => {
            const input=document.getElementById('scriptInput');input.innerHTML='<div>이미지 대본</div>';input.focus();
            const range=document.createRange();range.selectNodeContents(input);range.collapse(false);
            const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
            const clipboard=new DataTransfer();clipboard.items.add(new File([await (await fetch(${JSON.stringify(png)})).blob()],'붙여넣기.png',{type:'image/png'}));
            input.dispatchEvent(new ClipboardEvent('paste',{clipboardData:clipboard,bubbles:true,cancelable:true}));
        })()`);
        // Save immediately, while the clipboard image conversion can still be pending.
        assert.equal(await web.webContents.executeJavaScript('projectFiles.saveProject()'),true);
        const imageProject=await web.webContents.executeJavaScript('fileText');
        assert.ok(JSON.parse(imageProject).script.html.includes(png));
        const imagePath=path.join(path.dirname(output),'이미지 프로젝트 검증.prt');
        fs.writeFileSync(imagePath,imageProject);nextOpen=imagePath;
        assert.equal(await editor.webContents.executeJavaScript('projectFiles.loadProject()'),true);
        assert.equal(await editor.webContents.executeJavaScript(`(async()=>{const img=document.querySelector('#scriptInput img');await img.decode();return img.naturalWidth===120&&img.naturalHeight===60;})()`),true);
        // External references are fetched once and written as image bytes, not retained as URLs.
        const server=require('node:http').createServer((req,res)=>{
            if(req.url==='/blocked'){res.writeHead(403);res.end();return;}
            res.writeHead(200,{'Content-Type':'image/png','Access-Control-Allow-Origin':'*'});
            res.end(Buffer.from(png.split(',')[1],'base64'));
        });
        await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
        try {
            const address='http://127.0.0.1:'+server.address().port;
            await web.webContents.executeJavaScript(`(() => {
                const input=document.getElementById('scriptInput');input.focus();
                const range=document.createRange();range.selectNodeContents(input);range.collapse(false);getSelection().removeAllRanges();getSelection().addRange(range);
                const clipboard=new DataTransfer();clipboard.setData('text/html','<p>외부 이미지<img src="${address}/image.png" width="120" onerror="window.injected=1"></p>');
                input.dispatchEvent(new ClipboardEvent('paste',{clipboardData:clipboard,bubbles:true,cancelable:true}));
            })()`);
            assert.equal(await web.webContents.executeJavaScript('projectFiles.saveProject()'),true);
            assert.equal(await web.webContents.executeJavaScript("[...document.querySelectorAll('#scriptInput img')].every(img=>img.src.startsWith('data:image/png;base64,')&&!img.hasAttribute('onerror'))"),true);
            const htmlPath=path.join(path.dirname(output),'이미지 HTML 검증.html');
            const htmlDownloaded=new Promise(resolve=>web.webContents.session.once('will-download',(_event,item)=>{
                item.setSavePath(htmlPath);item.once('done',(_e,state)=>resolve(state));
            }));
            await langCheck.choose(web, 'es');
            await web.webContents.executeJavaScript('saveScript()');assert.equal(await htmlDownloaded,'completed');
            await langCheck.choose(web, 'ko');
            const html=fs.readFileSync(htmlPath,'utf8');assert.ok(html.includes(png));assert.ok(!html.includes(address));
            assert.match(html, /<html lang="ko">/);
            report.htmlLanguageIndependentOfInterface=true;
            await editor.webContents.executeJavaScript(`(() => {
                const picker=document.getElementById('fileInput');const clipboard=new DataTransfer();
                clipboard.items.add(new File([${JSON.stringify(html)}],'이미지.html',{type:'text/html'}));picker.files=clipboard.files;loadScript({target:picker});
            })()`);
            for(let attempt=0;attempt<30;attempt++) {
                if(await editor.webContents.executeJavaScript("document.querySelectorAll('#scriptInput img').length===2")) break;
                await new Promise(resolve=>setTimeout(resolve,50));
            }
            assert.equal(await editor.webContents.executeJavaScript("(async()=>{const imgs=[...document.querySelectorAll('#scriptInput img')];await Promise.all(imgs.map(img=>img.decode()));return imgs.length===2&&imgs.every(img=>img.naturalWidth===120);})()"),true);
            await web.webContents.executeJavaScript(`document.getElementById('scriptInput').innerHTML='<img src="${address}/blocked">';true`);
            const beforeBlocked=await web.webContents.executeJavaScript('fileText');
            assert.equal(await web.webContents.executeJavaScript('projectFiles.saveProject()'),false);
            assert.equal(await web.webContents.executeJavaScript('fileText'),beforeBlocked);
            assert.ok((await web.webContents.executeJavaScript("document.getElementById('project-status').textContent")).includes('이미지'));
        } finally { await new Promise(resolve=>server.close(resolve)); }
        report.embeddedClipboardImagesPrtHtmlAndBlockedSave=true;
    } finally {
        dialog.showSaveDialog = originals.save; dialog.showOpenDialog = originals.open; dialog.showMessageBox = originals.confirm;
        if (web && !web.isDestroyed()) web.destroy();
    }
}
module.exports = { runProjectSmoke };
