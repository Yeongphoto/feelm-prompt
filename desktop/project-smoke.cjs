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
        editor.setSize(900,960);
        await editor.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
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
        await editor.webContents.executeJavaScript("document.getElementById('scriptInput').innerHTML='<div>변경됨</div>';projectFiles.refreshStatus()");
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
            speed:playbackState.speed,playing:playbackState.playing,recording:takeRecorder.snapshot().recording,
            duration:takeRecorder.snapshot().durationMs,markers:takeRecorder.snapshot().markers.length,
            mirror:document.getElementById('m3Y').checked,dirty:projectFiles.isDirty()})`);
        const latest = JSON.parse(original).records.takes.at(-1);
        assert.equal(restored.html, saved.script.html); assert.equal(restored.align, 'center');
        assert.equal(restored.speed, 1.5); assert.equal(restored.playing, false); assert.equal(restored.recording, false);
        assert.equal(restored.duration, latest.durationMs); assert.equal(restored.markers, latest.markers.length);
        assert.equal(restored.mirror, true); assert.equal(restored.dirty, false);
        await editor.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
        editor.show(); await editor.webContents.capturePage().then(image => fs.writeFileSync(path.join(path.dirname(output), 'desktop-smoke-project.png'), image.toPNG()));
        report.projectNativeSaveOpen = true;

        // A renderer without preload exercises the exact web file-handle path and common file format.
        web = new BrowserWindow({ show: false, width: 1440, height: 960, webPreferences: { contextIsolation: true, sandbox: true } });
        await web.loadFile(path.join(__dirname, '..', 'public', 'index.html'));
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
        assert.equal(await web.webContents.executeJavaScript('projectFiles.saveProject()'), true);
        assert.equal(await web.webContents.executeJavaScript('webPickerCount'), 0, 'Save must overwrite the opened web file');
        assert.equal(await web.webContents.executeJavaScript('projectFiles.saveProject(true)'), true);
        assert.equal(await web.webContents.executeJavaScript('webPickerCount'), 1);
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
    } finally {
        dialog.showSaveDialog = originals.save; dialog.showOpenDialog = originals.open; dialog.showMessageBox = originals.confirm;
        if (web && !web.isDestroyed()) web.destroy();
    }
}
module.exports = { runProjectSmoke };
