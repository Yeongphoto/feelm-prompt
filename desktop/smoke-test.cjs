const assert = require('node:assert/strict');
const fs = require('node:fs');

async function waitFor(predicate) {
    for (let attempt = 0; attempt < 100; attempt++) {
        if (await predicate()) return;
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Native window check timed out');
}

async function run({ app, editor, prompts, screen, dialog, mobile, output }) {
    const report = { ok: false, displays: screen.getAllDisplays().length };
    try {
        const {edition} = require('./edition.cjs');
        assert.equal(app.getName(), edition.productName);
        assert.equal(app.getPath('userData'), app.getPath('sessionData'));
        assert.equal(await editor.webContents.executeJavaScript('document.documentElement.dataset.edition'), edition.beta ? 'beta' : 'stable');
        const language = require('./language-smoke.cjs');
        await language.editorCheck(editor,output,report);
        assert.match(await editor.webContents.executeJavaScript('document.title'), /^FEELM PROMPT /);
        const count = Math.min(3, report.displays);
        assert.equal(await editor.webContents.executeJavaScript("!takeRecordingEnabled && !document.getElementById('take-enabled').checked && document.getElementById('take-mode-label').textContent==='OFF'"),true);
        await require('./editor-smoke.cjs').checkStart(editor, prompts, waitFor, report);
        const initialMotion = await editor.webContents.executeJavaScript(`(async () => {
            setTakeRecordingEnabled(true);
            localStorage.removeItem('invide.control-room.layout.v1');
            localStorage.removeItem('invide.control-room.layout.v2');
            const input = document.getElementById('scriptInput');
            input.innerHTML = '<div>' + '한글 문장을 같은 위치에 맞춥니다. Matching lines in both windows. '.repeat(35) + '</div><div><b id="caret-target" style="font:bold 12px Georgia;color:rgb(255, 0, 0)">Cursor target</b><br>Next line</div>';
            input.focus();
            const target = document.getElementById('caret-target').firstChild;
            window.getSelection().setBaseAndExtent(target, 4, target, 4);
            updateEditorRatio();
            document.getElementById('m2Y').checked = true;
            document.getElementById('m2X').checked = true;
            document.getElementById('useMon2').checked = ${count === 3};
            document.getElementById('useMon3').checked = ${count >= 2};
            document.getElementById('m3Y').checked = true;
            document.getElementById('m3X').checked = true;
            await startPrompter();
            return { pos:playbackClock.position(),
                tops:childWindows.map(win => parseFloat(win.document.getElementById('tele').style.top)) };
        })()`);
        assert.ok(initialMotion.pos < -1080);
        assert.equal(initialMotion.tops.length, count);
        assert.ok(initialMotion.tops.every(top => Math.abs(top - initialMotion.pos) < 0.1), JSON.stringify(initialMotion));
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
        const caretDistance = win => win.webContents.executeJavaScript(`(() => {
            const range = document.createRange();
            const node = document.getElementById('caret-target').firstChild;
            range.setStart(node, 4); range.setEnd(node, 5);
            const rect = range.getBoundingClientRect();
            return Math.abs((rect.top + rect.bottom) / 2 - innerHeight / 2);
        })()`);
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(caretDistance))).every(distance => distance < 1));
        for (const win of prompts.keys()) {
            const position = await win.webContents.executeJavaScript('({pos,anchor:motion.snapshot().pos})');
            assert.equal(position.pos, initialMotion.pos);
            assert.equal(position.anchor, initialMotion.pos);
        }
        report.sharedStartBeforeFirstFrame = true;
        await language.outputs(editor,prompts,waitFor,report);
        report.initialCaretCentered = true;
        assert.equal(await editor.webContents.executeJavaScript("getComputedStyle(document.getElementById('caret-target')).fontSize"), '80px');
        assert.match(await editor.webContents.executeJavaScript("getComputedStyle(document.getElementById('caret-target')).fontFamily"), /Malgun Gothic/);
        assert.equal(await editor.webContents.executeJavaScript("getComputedStyle(document.getElementById('caret-target')).fontWeight"), '700');
        assert.equal(await editor.webContents.executeJavaScript("getComputedStyle(document.getElementById('caret-target')).color"), 'rgb(255, 0, 0)');
        await editor.webContents.executeJavaScript("document.getElementById('globalSize').value = 100; updateEditorStyle()");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript("getComputedStyle(document.getElementById('caret-target')).fontSize === '100px' && getComputedStyle(document.getElementById('caret-target')).fontFamily.includes('Malgun Gothic')")))).every(Boolean));
        assert.equal(await editor.webContents.executeJavaScript("getComputedStyle(document.getElementById('caret-target')).fontSize"), '100px');
        await require('./editor-smoke.cjs')({editor, director:[...prompts.keys()][0], waitFor, report});
        await editor.webContents.executeJavaScript("document.getElementById('globalSize').value = 80; updateEditorStyle()");
        report.sharedEditorFont = true;

        assert.deepEqual([...prompts.keys()].map(win => win.promptId), count === 3 ? [1, 2, 3] : count === 2 ? [1, 3] : [1]);
        report.outputIds = [...prompts.keys()].map(win => win.promptId);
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
        assert.equal(first.promptDisplay.id, screen.getDisplayMatching(editor.getBounds()).id);
        report.directorOnEditorDisplay = true;
        await waitFor(async () => await first.webContents.executeJavaScript("Math.abs(document.getElementById('control-room').getBoundingClientRect().right - innerWidth + 24) < 1"));
        let beforePanel = await first.webContents.executeJavaScript("JSON.stringify({pos, width:stage.offsetWidth, height:stage.offsetHeight, content:el.offsetHeight})");
        const compactPreview = await first.webContents.capturePage();
        fs.writeFileSync(output.replace(/\.json$/, '-compact.png'),compactPreview.toPNG());
        if (await first.webContents.executeJavaScript("document.getElementById('room-details').hidden")) {
            await first.webContents.executeJavaScript("document.getElementById('room-collapse').click()");
            await waitFor(async () => await first.webContents.executeJavaScript("!document.getElementById('control-room').classList.contains('room-transitioning')"));
        }
        assert.equal(await first.webContents.executeJavaScript("(() => {const ids=['room-handle','room-summary-time','playbackToggle','room-current-t','room-collapse'];const centers=ids.map(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.top+r.height/2;});return Math.max(...centers)-Math.min(...centers)<3;})()"),true);
        const mainRow = await first.webContents.executeJavaScript("JSON.stringify(document.querySelector('.playback-main').getBoundingClientRect().toJSON())");
        await first.webContents.executeJavaScript("document.getElementById('room-collapse').click()");
        assert.equal(await first.webContents.executeJavaScript("JSON.stringify(document.querySelector('.playback-main').getBoundingClientRect().toJSON())"),mainRow);
        await waitFor(async () => await first.webContents.executeJavaScript("document.getElementById('room-details').hidden"));
        // Real Chromium keyboard events must control playback even if a panel button is focused.
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async()=>await editor.webContents.executeJavaScript('playbackState.playing && takeRecorder.snapshot().recording'));
        await waitFor(async()=>await first.webContents.executeJavaScript("!document.getElementById('room-end').disabled && document.getElementById('room-compact-state').textContent==='기록 중'"));
        await language.choose(editor,'en');
        await waitFor(() => first.webContents.executeJavaScript("playing && document.getElementById('room-compact-state').textContent==='Logging'"));
        await language.choose(editor,'ko');
        await waitFor(() => first.webContents.executeJavaScript("playing && document.getElementById('room-compact-state').textContent==='기록 중'"));
        await first.webContents.executeJavaScript("document.getElementById('room-end').click()");
        await waitFor(async()=>await editor.webContents.executeJavaScript('!playbackState.playing && !takeRecorder.snapshot().recording'));
        await waitFor(async()=>await first.webContents.executeJavaScript("!playing && document.getElementById('room-compact-state').textContent==='종료'"));
        report.playButtonStartsRecordAndFinishStopsPlayback=true;
        await first.webContents.executeJavaScript("document.getElementById('room-collapse').focus()");
        first.webContents.debugger.attach('1.3');
        try {
            for (const type of ['keyDown','keyUp']) await first.webContents.debugger.sendCommand('Input.dispatchKeyEvent',{type,key:' ',code:'Space',windowsVirtualKeyCode:32});
            await waitFor(async () => await first.webContents.executeJavaScript('playing'));
            assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording'),true);
            const autoNumber = await editor.webContents.executeJavaScript('takeRecorder.snapshot().number');
            assert.equal(await first.webContents.executeJavaScript("document.getElementById('room-collapse').getAttribute('aria-expanded')"),'false');
            for (const type of ['keyDown','keyUp']) await first.webContents.debugger.sendCommand('Input.dispatchKeyEvent',{type,key:' ',code:'Space',windowsVirtualKeyCode:32});
            await waitFor(async () => await first.webContents.executeJavaScript('!playing'));
            assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().number'),autoNumber);
        } finally {first.webContents.debugger.detach();}
        report.spaceAfterPanelButton = true;
        await first.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}))");
        await waitFor(async()=>await first.webContents.executeJavaScript('playing'));
        await editor.webContents.executeJavaScript(`window.originalPlaybackRequest=requestPlaybackCommand;
            requestPlaybackCommand=(...args)=>setTimeout(()=>originalPlaybackRequest(...args),300);void 0;`);
        const stoppedAt=await first.webContents.executeJavaScript(`(() => {
            window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}));
            return {playing,pos};
        })()`);
        assert.equal(stoppedAt.playing,false,'Space must freeze locally before parent acknowledges');
        await waitFor(async()=>await editor.webContents.executeJavaScript('!playbackState.playing'));
        await waitFor(async()=>await Promise.all([...prompts.keys()].map(win=>win.webContents.executeJavaScript('!playing'))).then(values=>values.every(Boolean)));
        for(const win of prompts.keys()) assert.ok(Math.abs(await win.webContents.executeJavaScript('pos')-stoppedAt.pos)<0.1,'Delayed stop must retain key-time position on every output');
        await editor.webContents.executeJavaScript('requestPlaybackCommand=originalPlaybackRequest;void 0');
        const cacheCheck=await first.webContents.executeJavaScript(`(() => {
            const before=scriptTextIndex();captureTakePosition();
            const reused=scriptTextIndex()===before;
            const extra=document.createTextNode('cache check');el.append(extra);
            const changed=scriptTextIndex()!==before;extra.remove();scriptTextIndex();
            return reused&&changed;
        })()`);
        assert.equal(cacheCheck,true);
        report.delayedSpaceStopAndTextCache=true;
        await require('./slides-smoke.cjs').run({editor,first,prompts,waitFor,report,output});
        report.firstSpaceStartsRecording = true;
        assert.equal(editor.webContents.backgroundThrottling,false);
        for (const win of prompts.keys()) assert.equal(win.webContents.backgroundThrottling,false);
        if (count>1) {
            const actor=[...prompts.keys()].at(-1);
            editor.showInactive(); first.showInactive(); actor.show(); actor.focus();
            await waitFor(()=>actor.isFocused());
            await first.webContents.executeJavaScript("window.focusTakeUpdates=0;window.addEventListener('message',event=>{if(event.data?.cmd==='takeState')window.focusTakeUpdates++;});");
            const beforeFocus=await editor.webContents.executeJavaScript('takeRecorder.snapshot().readingMs');
            actor.webContents.debugger.attach('1.3');
            try {
                for(const type of ['keyDown','keyUp']) await actor.webContents.debugger.sendCommand('Input.dispatchKeyEvent',{type,key:' ',code:'Space',windowsVirtualKeyCode:32});
                await waitFor(async()=>await editor.webContents.executeJavaScript('playbackState.playing'));
                await new Promise(resolve=>setTimeout(resolve,1200));
                assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording'),true);
                assert.ok(await editor.webContents.executeJavaScript('takeRecorder.snapshot().readingMs')>=beforeFocus+1000);
                assert.ok(await first.webContents.executeJavaScript('window.focusTakeUpdates')>=3,'director time updates stopped with actor focused');
                for(const type of ['keyDown','keyUp']) await actor.webContents.debugger.sendCommand('Input.dispatchKeyEvent',{type,key:' ',code:'Space',windowsVirtualKeyCode:32});
                await waitFor(async()=>await editor.webContents.executeJavaScript('!playbackState.playing'));
                await waitFor(async()=>await first.webContents.executeJavaScript("!!document.querySelector('.script-stamp[data-stamp-id=T1]')"));
                assert.equal(actor.isFocused(),true);
            } finally {actor.webContents.debugger.detach();editor.hide();}
            report.recordingAndStampsWithExternalFocus=true;
        }
        const initialReading = await editor.webContents.executeJavaScript('takeRecorder.snapshot().readingMs');
        await first.webContents.executeJavaScript("document.getElementById('room-collapse').click(); document.getElementById('room-start').click()");
        assert.equal(await first.webContents.executeJavaScript("document.activeElement.id === 'room-collapse'"),false);
        await waitFor(async () => await first.webContents.executeJavaScript("!document.getElementById('control-room').classList.contains('room-transitioning')"));
        assert.equal(await first.webContents.executeJavaScript("JSON.stringify(document.querySelector('.playback-main').getBoundingClientRect().toJSON())"),mainRow);
        assert.equal(await first.webContents.executeJavaScript("[...document.querySelectorAll('.control-icon')].every(icon=>{const a=icon.getBoundingClientRect(),b=icon.parentElement.getBoundingClientRect();return Math.abs(a.left+a.width/2-b.left-b.width/2)<0.1 && Math.abs(a.top+a.height/2-b.top-b.height/2)<0.1})"),true);
        await waitFor(async () => await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording'));
        await waitFor(async () => await editor.webContents.executeJavaScript('takeRecorder.snapshot().durationMs >= 1000'));
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().readingMs'), initialReading);
        assert.equal(await first.webContents.executeJavaScript("getComputedStyle(document.getElementById('room-summary-time')).fontSize"),'40px');
        assert.equal(await first.webContents.executeJavaScript("document.getElementById('room-summary-time').getBoundingClientRect().top < document.querySelector('.playback-main').getBoundingClientRect().top"),true);
        assert.equal(await first.webContents.executeJavaScript("document.querySelector('.room-summary').textContent.includes('(낭독')"),true);
        const timelineEnds = await first.webContents.executeJavaScript("(async()=>{const saved=pos;const tick=()=>new Promise(resolve=>{const until=performance.now()+160;function frame(){if(performance.now()>=until)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);});pos=540;el.style.top=pos+'px';await tick();const start=document.getElementById('script-timeline').getAttribute('aria-valuenow');pos=540-el.offsetHeight;el.style.top=pos+'px';await tick();const end=document.getElementById('script-timeline').getAttribute('aria-valuenow');pos=saved;el.style.top=pos+'px';await tick();return [start,end];})()");
        assert.deepEqual(timelineEnds,['0','100']);
        for (const win of [...prompts.keys()].slice(1)) assert.equal(await win.webContents.executeJavaScript("!!document.getElementById('script-timeline')&&!!document.getElementById('output-time')"),true);
        report.largeTopTimesAndTimeline = true;
        const controlSizes = await first.webContents.executeJavaScript("JSON.stringify([...document.querySelectorAll('.playback-main button, #room-collapse, #playbackStatus')].map(el => {const r=el.getBoundingClientRect(); return [r.width,r.height,getComputedStyle(el).fontSize]}))");
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async () => await first.webContents.executeJavaScript('playing'));
        await waitFor(async () => await editor.webContents.executeJavaScript('takeRecorder.snapshot().readingMs >= '+(initialReading+300)));
        assert.equal(await first.webContents.executeJavaScript("(() => {const i=document.querySelector('#playbackToggle .icon-pause');if(!i)return false;const a=getComputedStyle(i,'::before'),b=getComputedStyle(i,'::after');return a.width==='3px'&&b.width==='3px'&&a.height==='14px'&&b.height==='14px'&&a.top==='2px'&&b.top==='2px'&&a.left==='4px'&&b.right==='4px';})()"),true);
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async () => await first.webContents.executeJavaScript('!playing'));
        const pausedReading = await editor.webContents.executeJavaScript('takeRecorder.snapshot().readingMs');
        const pausedAt = await editor.webContents.executeJavaScript('takeRecorder.snapshot().durationMs');
        await waitFor(async () => await editor.webContents.executeJavaScript('takeRecorder.snapshot().durationMs >= ' + (pausedAt + 350)));
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().readingMs'), pausedReading);
        assert.equal(await first.webContents.executeJavaScript("JSON.stringify([...document.querySelectorAll('.playback-main button, #room-collapse, #playbackStatus')].map(el => {const r=el.getBoundingClientRect(); return [r.width,r.height,getComputedStyle(el).fontSize]}))"), controlSizes);
        await first.webContents.executeJavaScript("alignCaret({path:[0,0],offset:1500});captureTakePosition();document.getElementById('playbackToggle').click()");
        await waitFor(async () => await first.webContents.executeJavaScript('playing'));
        await new Promise(resolve=>setTimeout(resolve,220));
        await first.webContents.executeJavaScript("alignCaret({path:[0,0],offset:1600});captureTakePosition()");
        await new Promise(resolve=>setTimeout(resolve,220));
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async () => await first.webContents.executeJavaScript('!playing'));
        await waitFor(async () => await first.webContents.executeJavaScript("!!document.querySelector('.script-stamp[data-stamp-id=T1]')"));
        await editor.webContents.executeJavaScript("(() => {const input=document.getElementById('scriptInput');input.innerHTML+='<div>Edit note</div>';currentCaret={path:[0,0],offset:1500};broadcastCommand('syncCaret',{caret:currentCaret,html:input.innerHTML});})()");
        await waitFor(async () => await first.webContents.executeJavaScript("!!document.querySelector('.script-stamp[data-stamp-id=E1]')"));
        const beforeAutomaticCut = await editor.webContents.executeJavaScript('takeRecorder.snapshot().okMs');
        const previousStamp = await editor.webContents.executeJavaScript("takeRecorder.snapshot().markers.filter(m=>m.kind==='take').at(-1).id");
        const gapPoint = await first.webContents.executeJavaScript("(() => {const savedPos=pos,savedHeight=el.style.lineHeight;el.style.lineHeight='2';alignCaret({path:[0,0],offset:1500});pos-=parseFloat(getComputedStyle(el).lineHeight)/2;el.style.top=pos+'px';const point=captureTakePosition();el.style.lineHeight=savedHeight;pos=savedPos;el.style.top=pos+'px';motion.seek(pos,false);syncToMain(true);captureTakePosition();return point;})()");
        assert.ok(gapPoint && Number.isFinite(gapPoint.offset),'missing position in line spacing');
        await first.webContents.executeJavaScript("alignCaret({path:[0,0],offset:1500});new Promise(resolve=>setTimeout(resolve,100))");
        const stampAlignment = await first.webContents.executeJavaScript("(() => {const savedPos=pos;pos+=17;el.style.top=pos+'px';const point=captureTakePosition();const y=markerY(point);const center=stage.getBoundingClientRect().top+540*stage.getBoundingClientRect().width/1920;pos=savedPos;el.style.top=pos+'px';captureTakePosition();return Math.abs(y-center);})()");
        assert.ok(stampAlignment<1,'stamp must align with the reading guide between lines: ' + stampAlignment);
        await first.webContents.executeJavaScript("alignCaret({path:[0,0],offset:1500});captureTakePosition();document.getElementById('playbackToggle').click()");
        await waitFor(async () => await editor.webContents.executeJavaScript('takeRecorder.snapshot().canUndo'));
        const replacementStamp = await editor.webContents.executeJavaScript("takeRecorder.snapshot().markers.filter(m=>m.kind==='take'&&m.replacement&&m.accepted!==false).at(-1).id");
        await waitFor(async () => await first.webContents.executeJavaScript(`!!document.querySelector('.script-stamp.is-excluded[data-stamp-id=${previousStamp}]') && !!document.querySelector('.timeline-marker[data-stamp-id=${replacementStamp}]:not(.is-excluded)')`));
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async()=>await first.webContents.executeJavaScript('!playing'));
        await waitFor(async()=>await first.webContents.executeJavaScript(`(() => {const start=document.querySelector('.script-stamp[data-stamp-id=${replacementStamp}][data-edge=start]');const end=document.querySelector('.script-stamp[data-stamp-id=${replacementStamp}][data-edge=end]');const old=document.querySelector('.script-stamp.is-excluded[data-stamp-id=${previousStamp}]');return !!start&&!!end&&start.textContent.endsWith('시작')&&end.textContent.endsWith('끝')&&getComputedStyle(start).color==='rgb(255, 125, 141)'&&getComputedStyle(end).color===getComputedStyle(start).color&&getComputedStyle(old).color===getComputedStyle(start).color;})()`));
        assert.equal(await first.webContents.executeJavaScript(`getComputedStyle(document.querySelector('.script-stamp[data-stamp-id=${previousStamp}][data-edge=end]')).color==='rgb(126, 137, 147)'`),true);
        assert.equal(await first.webContents.executeJavaScript("(() => {const saved=directorMarkers,point=captureTakePosition();renderDirectorMarkers([{id:'T91',kind:'take',start:{...point,atMs:1},stop:{...point,atMs:2}},{id:'T92',kind:'take',start:{...point,atMs:3},stop:{...point,atMs:4}}]);positionDirectorMarkers();const visible=[...document.querySelectorAll('.script-stamp')].filter(b=>!b.hidden);const latest=visible[0];const ok=visible.length===1&&latest.dataset.stampId==='T92'&&latest.title.includes('T91 시작')&&latest.title.includes('T92 끝')&&getComputedStyle(latest).pointerEvents==='auto'&&[...document.querySelectorAll('.script-stamp')].every(b=>parseFloat(b.style.left)===Math.max(8,stage.getBoundingClientRect().left+8));latest.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,isPrimary:true,button:0}));const grabbed=!!drag;renderDirectorMarkers(saved);positionDirectorMarkers();return ok&&!grabbed;})()"),true);
        report.persistentStartEndAndSingleColumnHover=true;
        assert.equal(await first.webContents.executeJavaScript(`!!document.querySelector('#room-take-rows > li[data-take-id=${replacementStamp}] .room-take-time') && document.querySelector('#room-history')===null`),true);
        assert.equal(await first.webContents.executeJavaScript("document.querySelector('.room-take-list')===document.getElementById('room-details').lastElementChild"),true);
        const rowBeforeTab=await first.webContents.executeJavaScript("JSON.stringify(document.querySelector('.playback-main').getBoundingClientRect().toJSON())");
        await first.webContents.executeJavaScript("document.getElementById('room-log-tab').click()");
        assert.equal(await first.webContents.executeJavaScript("document.getElementById('room-takes-panel').hidden&&!document.getElementById('room-log-panel').hidden&&document.activeElement.id!=='room-log-tab'"),true);
        assert.equal(await first.webContents.executeJavaScript("JSON.stringify(document.querySelector('.playback-main').getBoundingClientRect().toJSON())"),rowBeforeTab);
        await first.webContents.executeJavaScript("document.getElementById('room-takes-tab').click()");
        assert.equal(await first.webContents.executeJavaScript("(() => {const stamps=[...document.querySelectorAll('.script-stamp')];const keys=stamps.map(b=>b.dataset.stampId+':'+b.dataset.edge);return new Set(keys).size===keys.length;})()"),true);
        assert.equal(await first.webContents.executeJavaScript(`(() => {const a=getComputedStyle(document.querySelector('.script-stamp[data-stamp-id=${replacementStamp}][data-edge=start]'));const b=getComputedStyle(document.querySelector('.script-stamp[data-stamp-id=${replacementStamp}][data-edge=end]'));return a.borderLeftWidth==='2px'&&b.borderLeftWidth===a.borderLeftWidth&&a.borderRightWidth==='0px'&&b.borderRightWidth===a.borderRightWidth&&a.borderRadius===b.borderRadius&&a.height===b.height;})()`),true);
        assert.ok(await editor.webContents.executeJavaScript('takeRecorder.snapshot().okMs < '+beforeAutomaticCut));
        assert.equal(await first.webContents.executeJavaScript("document.getElementById('room-summary-ok').textContent === document.getElementById('room-ok-estimate').textContent"),true);
        assert.equal(await first.webContents.executeJavaScript("document.getElementById('room-deduction').textContent !== '−00:00:00.000'"),true);
        report.lineSpacingAndVisibleDeduction = true;
        const stampsPreview = await first.webContents.capturePage();
        fs.writeFileSync(output.replace(/\.json$/, '-stamps.png'),stampsPreview.toPNG());
        await first.webContents.executeJavaScript("document.getElementById('room-undo').click()");
        await waitFor(async () => await editor.webContents.executeJavaScript('!takeRecorder.snapshot().canUndo'));
        report.automaticRereadStampsEditAndUndo = true;
        report.drawnIconsCenteredAndStableRow = true;
        await first.webContents.executeJavaScript("document.getElementById('room-end').click()");
        await waitFor(async () => await editor.webContents.executeJavaScript('!takeRecorder.snapshot().recording'));
        assert.equal(await editor.webContents.executeJavaScript("takeRecorder.exportData().takes.at(-1).status"), 'ended');
        const exportPath = require('node:path').join(require('node:path').dirname(output), 'take-export-test.json');
        const downloadDone = new Promise(resolve => {
            editor.webContents.session.once('will-download', (_event, item) => {
                item.setSavePath(exportPath);
                item.once('done', (_event, state) => resolve(state));
            });
        });
        await first.webContents.executeJavaScript("document.getElementById('room-export').click()");
        assert.equal(await downloadDone, 'completed');
        const exported = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
        assert.equal(exported.formatVersion, 4);
        assert.equal(exported.takes.at(-1).status, 'ended');
        assert.ok(exported.takes.at(-1).readingMs > 0);
        report.takeJsonExport = true;
        report.takeTimingAndFixedControlSizes = true;
        await first.webContents.executeJavaScript("document.getElementById('room-start').click()");
        await waitFor(async () => await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording'));
        const resetSessionId = await editor.webContents.executeJavaScript('takeRecorder.snapshot().sessionId');
        const resetRecords = await editor.webContents.executeJavaScript('takeRecorder.exportData().takes.length');
        const resetContent = await first.webContents.executeJavaScript('JSON.stringify({pos,html:el.innerHTML})');
        await first.webContents.executeJavaScript("document.getElementById('room-reset').click()");
        await waitFor(async () => await editor.webContents.executeJavaScript('takeRecorder.snapshot().sessionId === '+(resetSessionId+1)));
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().durationMs'),0);
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().readingMs'),0);
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().okMs'),0);
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().number'),0);
        await waitFor(async()=>await first.webContents.executeJavaScript("document.getElementById('room-current-t').textContent==='T0'&&document.getElementById('room-take-status').textContent.includes('TAKE 00')&&document.querySelectorAll('#room-take-rows .room-take-row').length===0"));
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.exportData().takes.length'),resetRecords);
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.exportData().takes.at(-1).reason'),'세션 초기화');
        assert.equal(await first.webContents.executeJavaScript('JSON.stringify({pos,html:el.innerHTML})'),resetContent);
        await first.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}))");
        await waitFor(async () => await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording'));
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().number'),1);
        await waitFor(async()=>await first.webContents.executeJavaScript("document.getElementById('room-current-t').textContent==='T1'&&document.querySelectorAll('#room-take-rows .room-take-row').length===1"));
        await first.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}));document.getElementById('room-end').click()");
        await waitFor(async () => await first.webContents.executeJavaScript('!playing'));
        await waitFor(async () => await editor.webContents.executeJavaScript('!takeRecorder.snapshot().recording'));
        assert.equal(await first.webContents.executeJavaScript("document.getElementById('control-room').textContent.includes('촬영')"),false);
        report.sessionResetPreservesRecordsAndPosition = true;
        beforePanel = await first.webContents.executeJavaScript("JSON.stringify({pos, width:stage.offsetWidth, height:stage.offsetHeight, content:el.offsetHeight})");
        const handle = await first.webContents.executeJavaScript("(() => { const r=document.getElementById('room-handle').getBoundingClientRect(); return {x:r.left + 10,y:r.top + 12}; })()");
        const panelDx = handle.x > 240 ? -180 : 180;
        first.webContents.debugger.attach('1.3');
        try {
            await first.webContents.debugger.sendCommand('Input.dispatchMouseEvent', {type:'mousePressed', x:handle.x, y:handle.y, button:'left', buttons:1, clickCount:1});
            await first.webContents.debugger.sendCommand('Input.dispatchMouseEvent', {type:'mouseMoved', x:handle.x+panelDx, y:handle.y+100, button:'left', buttons:1});
            await first.webContents.debugger.sendCommand('Input.dispatchMouseEvent', {type:'mouseReleased', x:handle.x+panelDx, y:handle.y+100, button:'left', buttons:0, clickCount:1});
        } finally { first.webContents.debugger.detach(); }
        const moved = await first.webContents.executeJavaScript("document.getElementById('room-handle').getBoundingClientRect().left");
        assert.ok(Math.abs(moved - (handle.x - 10 + panelDx)) < 1, JSON.stringify({moved,handle,panelDx}));
        assert.equal(await first.webContents.executeJavaScript("JSON.stringify({pos, width:stage.offsetWidth, height:stage.offsetHeight, content:el.offsetHeight})"), beforePanel);
        const originalBounds = first.getBounds();
        first.setBounds({...originalBounds, width:1024, height:768});
        await waitFor(async () => await first.webContents.executeJavaScript("(() => {const r=document.getElementById('control-room').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;})()"));
        assert.equal(await first.webContents.executeJavaScript("JSON.stringify({pos, width:stage.offsetWidth, height:stage.offsetHeight, content:el.offsetHeight})"), beforePanel);
        first.setBounds(originalBounds);
        await waitFor(async () => await first.webContents.executeJavaScript('innerWidth === ' + originalBounds.width));
        await first.webContents.executeJavaScript("document.getElementById('room-collapse').click()");
        await waitFor(async () => await first.webContents.executeJavaScript("document.getElementById('room-details').hidden"));
        const bottomHandle = await first.webContents.executeJavaScript("(() => {const r=document.getElementById('room-handle').getBoundingClientRect();return {x:r.left+10,y:r.top+12};})()");
        const bottomY = originalBounds.height-215;
        first.webContents.debugger.attach('1.3');
        try {
            for (const [type,y,buttons] of [['mousePressed',bottomHandle.y,1],['mouseMoved',bottomY,1],['mouseReleased',bottomY,0]]) {
                await first.webContents.debugger.sendCommand('Input.dispatchMouseEvent',{type,x:bottomHandle.x,y,button:'left',buttons,clickCount:1});
            }
        } finally {first.webContents.debugger.detach();}
        const bottomRow = await first.webContents.executeJavaScript("JSON.stringify(document.querySelector('.playback-main').getBoundingClientRect().toJSON())");
        await first.webContents.executeJavaScript("document.getElementById('room-collapse').click()");
        assert.equal(await first.webContents.executeJavaScript("JSON.stringify(document.querySelector('.playback-main').getBoundingClientRect().toJSON())"),bottomRow);
        await waitFor(async () => await first.webContents.executeJavaScript("!document.getElementById('control-room').classList.contains('room-transitioning')"));
        assert.equal(await first.webContents.executeJavaScript("document.getElementById('room-details').scrollHeight > document.getElementById('room-details').clientHeight"),true);
        // Return the panel to the earlier position for the preview and remaining drag checks.
        first.webContents.debugger.attach('1.3');
        try {
            for (const [type,y,buttons] of [['mousePressed',bottomY,1],['mouseMoved',bottomHandle.y,1],['mouseReleased',bottomHandle.y,0]]) {
                await first.webContents.debugger.sendCommand('Input.dispatchMouseEvent',{type,x:bottomHandle.x,y,button:'left',buttons,clickCount:1});
            }
        } finally {first.webContents.debugger.detach();}
        report.expandNearBottomKeepsRow = true;
        const preview = await first.webContents.capturePage();
        fs.writeFileSync(output.replace(/\.json$/, '-control-room.png'), preview.toPNG());
        report.directorRoom = true;
        report.panelDragCollapseAndResize = true;

        await first.webContents.executeJavaScript("document.querySelector('[data-command=speedUp]').click()");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win =>
            win.webContents.executeJavaScript('speed === 2.5')))).every(Boolean));
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win =>
            win.webContents.executeJavaScript('playing')))).every(Boolean));
        for (const win of prompts.keys()) {
            assert.equal(await win.webContents.executeJavaScript('speed'), 2.5);
            assert.equal(await win.webContents.executeJavaScript("!!document.getElementById('control-room')"), win.promptId === 1);
        }
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win =>
            win.webContents.executeJavaScript('!playing')))).every(Boolean));
        report.playbackControls = true;
        await editor.webContents.executeJavaScript(`(() => {
            const input = document.getElementById('scriptInput');
            input.focus();
            const target = input.firstChild.firstChild;
            window.getSelection().setBaseAndExtent(target, 500, target, 500);
            updateEditorRatio();
        })()`);
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win =>
            win.webContents.executeJavaScript(`(() => {
                const range = document.createRange();
                const node = document.getElementById('tele').firstChild.firstChild;
                range.setStart(node, 500); range.setEnd(node, 501);
                const rect = range.getBoundingClientRect();
                return Math.abs((rect.top + rect.bottom) / 2 - innerHeight / 2) < 1;
            })()`)))).every(Boolean));
        report.caretCenteredAfterMove = true;
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async () => await first.webContents.executeJavaScript('playing'));
        await editor.webContents.executeJavaScript(`(() => {
            const target = document.getElementById('caret-target').firstChild;
            window.getSelection().setBaseAndExtent(target, 4, target, 4);
            updateEditorRatio();
        })()`);
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(caretDistance))).every(distance => distance < 30));
        assert.equal(await first.webContents.executeJavaScript('playing'), true);
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript('!playing')))).every(Boolean));
        report.caretSeekWhilePlaying = true;

        const before = await first.webContents.executeJavaScript('pos');
        await first.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowUp'}))");
        await waitFor(async () => (await first.webContents.executeJavaScript('pos')) > before);
        const afterUp = await first.webContents.executeJavaScript('pos');
        await first.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowDown'}))");
        await waitFor(async () => (await first.webContents.executeJavaScript('pos')) < afterUp);
        report.reversedArrows = true;
        async function dragOutput(win, distance) {
            win.webContents.debugger.attach('1.3');
            try {
                await win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', {type:'mousePressed', x:400, y:700, button:'left', buttons:1, clickCount:1});
                const origin = await win.webContents.executeJavaScript('pos');
                for (let step=1;step<=8;step++) {
                    await win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', {type:'mouseMoved', x:400, y:700 + distance*step/8, button:'left', buttons:1});
                    await new Promise(resolve=>setTimeout(resolve,20));
                    const scale = await win.webContents.executeJavaScript('stage.getBoundingClientRect().width/1920');
                    // The last output is mirrored vertically in this fixture.
                    const expected = origin+distance*step/8/scale*(win===first?1:-1);
                    assert.ok(Math.abs(await win.webContents.executeJavaScript('pos')-expected)<1,'drag position jumped after an echoed update');
                }
                await win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', {type:'mouseReleased', x:400, y:700 + distance, button:'left', buttons:0, clickCount:1});
            } finally { win.webContents.debugger.detach(); }
        }
        const dragBefore = await first.webContents.executeJavaScript('pos');
        await dragOutput(first, 80);
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript('pos')))).every(value => Math.abs(value - dragBefore - 80) < 1));
        assert.equal(await first.webContents.executeJavaScript("getComputedStyle(document.body).userSelect"), 'none');
        assert.equal(await first.webContents.executeJavaScript('window.getSelection().toString()'), '');
        if (count > 1) {
            const mirrored = [...prompts.keys()].at(-1);
            const beforeMirror = await mirrored.webContents.executeJavaScript('pos');
            await dragOutput(mirrored, 80);
            await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript('pos')))).every(value => Math.abs(value - beforeMirror + 80) < 1));
        }
        report.dragSync = true;
        await first.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async () => await first.webContents.executeJavaScript('playing'));
        first.webContents.debugger.attach('1.3');
        try {
            await first.webContents.debugger.sendCommand('Input.dispatchMouseEvent', {type:'mousePressed', x:400, y:700, button:'left', buttons:1, clickCount:1});
            await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript('!playing')))).every(Boolean));
            await first.webContents.debugger.sendCommand('Input.dispatchMouseEvent', {type:'mouseMoved', x:400, y:760, button:'left', buttons:1});
            await first.webContents.debugger.sendCommand('Input.dispatchMouseEvent', {type:'mouseReleased', x:400, y:760, button:'left', buttons:0, clickCount:1});
        } finally { first.webContents.debugger.detach(); }
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript('playing')))).every(Boolean));
        report.dragResume = true;
        const step = await first.webContents.executeJavaScript(`(async()=>{
            const before=motion.position(),at=performance.timeOrigin+performance.now();
            await new Promise(resolve=>setTimeout(resolve,200));
            return {distance:motion.position()-before,elapsed:performance.timeOrigin+performance.now()-at};
        })()`);
        assert.ok(Math.abs(step.distance+step.elapsed*75/1000)<0.1,'Speed 2.5 must move 75 canvas pixels per elapsed second');
        await first.webContents.executeJavaScript(`(()=>{
            const until=performance.now()+400;
            while(performance.now()<until) {}
        })()`);
        const sharedTime = await first.webContents.executeJavaScript('performance.timeOrigin+performance.now()');
        const recovered = await Promise.all([...prompts.keys()].map(win=>win.webContents.executeJavaScript('motion.position('+sharedTime+')')));
        assert.ok(recovered.every(value=>Math.abs(value-recovered[0])<0.1),'A renderer stall must not accumulate output position drift');
        await editor.webContents.executeJavaScript("broadcastCommand('setPlaying',false)");
        await waitFor(async()=>(await Promise.all([...prompts.keys()].map(win=>win.webContents.executeJavaScript('!playing')))).every(Boolean));
        const pausedPositions=await Promise.all([...prompts.keys()].map(win=>win.webContents.executeJavaScript('pos')));
        assert.ok(pausedPositions.every(value=>Math.abs(value-pausedPositions[0])<0.1),'Pause must settle all outputs at the same position after a stall');
        await editor.webContents.executeJavaScript("broadcastCommand('setPlaying',true)");
        await waitFor(async()=>(await Promise.all([...prompts.keys()].map(win=>win.webContents.executeJavaScript('playing')))).every(Boolean));
        report.elapsedTimeStallRecovery = true;
        await editor.webContents.executeJavaScript("for(let i=0;i<5;i++) broadcastCommand('speedDown')");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript('speed === 0 && !playing')))).every(Boolean));
        await first.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', {code:'Space', key:' '}))");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript('speed === 0.5 && playing')))).every(Boolean));
        await editor.webContents.executeJavaScript("broadcastCommand('speedDown'); broadcastCommand('speedDown')");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript('speed === -0.5 && playing')))).every(Boolean));
        const reverseBefore = await first.webContents.executeJavaScript('pos');
        await waitFor(async () => await first.webContents.executeJavaScript('pos') > reverseBefore);
        await editor.webContents.executeJavaScript("for(let i=0;i<20;i++) broadcastCommand('speedDown')");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript('speed === -1 && playing')))).every(Boolean));
        await editor.webContents.executeJavaScript("for(let i=0;i<20;i++) broadcastCommand('speedUp')");
        await waitFor(async () => (await Promise.all([...prompts.keys()].map(win => win.webContents.executeJavaScript('speed === 5 && playing')))).every(Boolean));
        report.speedScaleAndLimits = true;
        report.zeroPauseAndSpaceResume = true;
        report.reversePlayback = true;



        await first.webContents.executeJavaScript("document.getElementById('room-start').click()");
        await waitFor(async () => await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording'));
        const closeDirector=[...prompts.keys()].find(win=>win.promptId===1);
        for(const outputWindow of prompts.keys()) {
            assert.equal(await outputWindow.webContents.executeJavaScript("!!document.getElementById('prompt-close')"),outputWindow.promptId===1);
        }
        await closeDirector.webContents.executeJavaScript("document.getElementById('prompt-close').click()");
        await waitFor(() => prompts.size === 0);
        assert.equal(editor.isDestroyed(), false);
        await waitFor(async () => await editor.webContents.executeJavaScript('!takeRecorder.snapshot().recording'));
        assert.equal(await editor.webContents.executeJavaScript("takeRecorder.exportData().takes.at(-1).reason"), '출력 종료');
        report.closeTogether = true;
        report.directorXClosesAllWhileRecording = true;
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
        await waitFor(async()=>await editor.webContents.executeJavaScript("!document.getElementById('take-enabled').disabled"));
        await editor.webContents.executeJavaScript('startPrompter()');
        await waitFor(()=>prompts.size===count && [...prompts.keys()].every(win=>win.promptReady));
        let editDirector=[...prompts.keys()].find(win=>win.promptId===1);
        editDirector.show();
        await editDirector.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}))");
        await waitFor(async()=>await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording && takeRecorder.snapshot().durationMs>500'));
        await editDirector.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async()=>await editor.webContents.executeJavaScript('!playbackState.playing'));
        const editBefore=await editor.webContents.executeJavaScript('takeRecorder.snapshot()');
        await editor.webContents.executeJavaScript("document.getElementById('scriptInput').insertAdjacentHTML('beforeend','<div>수정 후 이어 읽기 검증</div>');document.getElementById('scriptInput').dispatchEvent(new Event('input',{bubbles:true}))");
        await editDirector.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}))");
        await waitFor(async()=>await editor.webContents.executeJavaScript('playbackState.playing'));
        const editAfter=await editor.webContents.executeJavaScript('takeRecorder.snapshot()');
        assert.equal(editAfter.number,editBefore.number);
        assert.ok(editAfter.durationMs>=editBefore.durationMs,'Editing and replaying must preserve elapsed time in the same output run');
        await editor.webContents.executeJavaScript('closePrompters()');
        await waitFor(()=>prompts.size===0);
        await editor.webContents.executeJavaScript('startPrompter()');
        await waitFor(()=>prompts.size===count && [...prompts.keys()].every(win=>win.promptReady));
        editDirector=[...prompts.keys()].find(win=>win.promptId===1);editDirector.show();
        await editDirector.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}))");
        await waitFor(async()=>await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording'));
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().number'),editBefore.number+1,'Closing outputs and START begins a new TAKE');
        await editor.webContents.executeJavaScript('closePrompters()');
        await waitFor(()=>prompts.size===0);
        await waitFor(async()=>await editor.webContents.executeJavaScript("!document.getElementById('take-enabled').disabled"));
        report.takeOnEditingPreservesElapsedUntilOutputClose=true;
        await editor.webContents.executeJavaScript('startPrompter()');
        await waitFor(()=>prompts.size===count && [...prompts.keys()].every(win=>win.promptReady));
        const queueDirector=[...prompts.keys()].find(win=>win.promptId===1);queueDirector.show();
        const coveredSample=await queueDirector.webContents.executeJavaScript(`(async() => {
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            const room=document.getElementById('control-room');
            room.style.left='8px';room.style.top='450px';
            alignCaret({path:[0,0],offset:50});
            const point=captureTakePosition();
            const result={point,pointerEvents:room.style.pointerEvents,hit:document.elementFromPoint(600,540)?.outerHTML.slice(0,150),pos};
            room.style.top='8px';
            return result;
        })()`);
        assert.ok(coveredSample.point,'Panel-covered sample: '+JSON.stringify(coveredSample));
        assert.equal(coveredSample.pointerEvents,'');
        await editor.webContents.executeJavaScript("playbackState.speed=0.5;broadcastCommand('setPlaying',false)");
        await editor.webContents.executeJavaScript("for(let i=0;i<202;i++) requestPlaybackCommand(i%2?'spaceToggle':'toggle')");
        await waitFor(async()=>await editor.webContents.executeJavaScript('!playbackSample && playbackRequests.length===0'));
        assert.equal(await editor.webContents.executeJavaScript('playbackState.playing'),false);
        assert.equal(await editor.webContents.executeJavaScript('takeRecorder.snapshot().recording'),true);
        const rapidMarkers=await editor.webContents.executeJavaScript('takeRecorder.snapshot().markers.filter(m=>m.kind==="take")');
        assert.equal(rapidMarkers.length,101);
        assert.ok(rapidMarkers.every(m=>m.start && m.stop),'Missing rapid endpoints: '+JSON.stringify(rapidMarkers.filter(m=>!m.start||!m.stop).slice(0,3)));
        // Cancel a deliberately outstanding sample; its late acknowledgement cannot restart playback.
        const canceledId=await editor.webContents.executeJavaScript("requestPlaybackCommand('toggle');playbackSample.id");
        await queueDirector.webContents.executeJavaScript("window.opener.postMessage({cmd:'takeEnd'},'*')");
        await waitFor(async()=>await editor.webContents.executeJavaScript('!takeRecorder.snapshot().recording'));
        await queueDirector.webContents.executeJavaScript("window.opener.postMessage({cmd:'sampledPlayback',val:{requestId:"+canceledId+"}},'*')");
        await editor.webContents.executeJavaScript('new Promise(resolve=>setTimeout(resolve,100))');
        assert.equal(await editor.webContents.executeJavaScript('playbackState.playing || takeRecorder.snapshot().recording'),false);
        await waitFor(async()=>await queueDirector.webContents.executeJavaScript("document.getElementById('room-compact-state').textContent==='종료'"));
        fs.writeFileSync(output.replace(/\.json$/, '-take-reviewed.png'),(await queueDirector.webContents.capturePage()).toPNG());
        await editor.webContents.executeJavaScript('closePrompters()');
        await waitFor(()=>prompts.size===0);
        await waitFor(async()=>await editor.webContents.executeJavaScript("!document.getElementById('take-enabled').disabled"));
        report.rapidMixedPlaybackCommandsAndLateReplyAfterFinish=true;
        await editor.webContents.executeJavaScript(`(() => {
            window.offRecordBefore=JSON.stringify(takeRecorder.exportData().takes);
            window.offCalls=0;
            window.originalRecorderMethods={};
            for(const key of ['start','resumeSavedTake','observe','mark','setScript','setPlayback','persist','snapshot','end']) {
                originalRecorderMethods[key]=takeRecorder[key];
                takeRecorder[key]=(...args)=>{offCalls++;return originalRecorderMethods[key](...args);};
            }
            setTakeRecordingEnabled(false);startPrompter();
        })()`);
        await waitFor(()=>prompts.size===count && [...prompts.keys()].every(win=>win.promptReady));
        const offDirector=[...prompts.keys()].find(win=>win.promptId===1);
        for(const outputWindow of prompts.keys()) outputWindow.show();
        assert.equal(await editor.webContents.executeJavaScript("document.getElementById('take-enabled').disabled && !setTakeRecordingEnabled(true) && !takeRecordingEnabled"),true);
        await offDirector.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}))");
        await waitFor(async()=>await offDirector.webContents.executeJavaScript('playing'));
        await waitFor(async()=>await editor.webContents.executeJavaScript('elapsedTimer.snapshot().durationMs>1100'));
        await offDirector.webContents.executeJavaScript("document.getElementById('playbackToggle').click()");
        await waitFor(async()=>await offDirector.webContents.executeJavaScript('!playing'));
        const offPaused=await editor.webContents.executeJavaScript('elapsedTimer.snapshot().durationMs');
        await waitFor(async()=>await editor.webContents.executeJavaScript('elapsedTimer.snapshot().durationMs>'+ (offPaused+500)));
        await waitFor(async()=>await offDirector.webContents.executeJavaScript("document.getElementById('room-summary-time').textContent!=='00:00:00'"));
        assert.equal(await offDirector.webContents.executeJavaScript(`(()=>{
            return document.getElementById('room-time-label').textContent==='경과'
                && getComputedStyle(document.querySelector('.room-reading')).display==='none'
                && getComputedStyle(document.getElementById('room-details')).display==='none'
                && getComputedStyle(document.getElementById('room-collapse')).display==='none'
                && !document.querySelector('.script-stamp') && !document.querySelector('.timeline-marker');
        })()`),true);
        assert.equal(await editor.webContents.executeJavaScript('offCalls'),0,'OFF must bypass recorder methods, not only hide their output');
        fs.writeFileSync(output.replace(/\.json$/, '-take-off.png'),(await offDirector.webContents.capturePage()).toPNG());
        await editor.webContents.executeJavaScript("window.offProject=projectFiles.buildProject();closePrompters()");
        await waitFor(()=>prompts.size===0);
        await waitFor(async()=>await editor.webContents.executeJavaScript("!document.getElementById('take-enabled').disabled"));
        assert.equal(await editor.webContents.executeJavaScript("!document.getElementById('take-enabled').disabled && offProject.settings.takeEnabled===false && JSON.stringify(takeRecorder.exportData().takes)===offRecordBefore"),true);
        await editor.webContents.executeJavaScript(`(() => {
            Object.assign(takeRecorder,originalRecorderMethods);
            setTakeRecordingEnabled(true);projectFiles.applyProject(offProject);
        })()`);
        assert.equal(await editor.webContents.executeJavaScript('takeRecordingEnabled'),false);
        await editor.webContents.executeJavaScript('delete offProject.settings.takeEnabled;projectFiles.applyProject(offProject)');
        assert.equal(await editor.webContents.executeJavaScript('takeRecordingEnabled'),false);
        await editor.webContents.executeJavaScript('setTakeRecordingEnabled(true)');
        report.takeOffTimerPreservesRecordsAndProjectChoice = true;
        await require('./project-smoke.cjs').runProjectSmoke({editor,dialog,output,report});
        await require('./update-smoke.cjs').run({editor,output,report});
        await require('./mobile-smoke.cjs').run({editor,prompts,mobile,output,report});
        await language.choose(editor,'es');
        await editor.webContents.session.flushStorageData();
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
