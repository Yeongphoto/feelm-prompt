const { BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(name, predicate) {
    for (let i = 0; i < 120; i++) {
        if (await predicate()) return;
        await sleep(50);
    }
    throw Error('Mobile check timed out: ' + name);
}

async function run({ editor, prompts, mobile, output, report }) {
    const viewer = new BrowserWindow({
        width: 844, height: 390, frame: false, show: false, useContentSize: true,
        webPreferences: { backgroundThrottling: false, sandbox: true, nodeIntegration: false,
            disableHtmlFullscreenWindowResize: true, partition: 'mobile-smoke' }
    });
    const view = (source, userGesture = false) => viewer.webContents.executeJavaScript(source, userGesture);
    const edit = source => editor.webContents.executeJavaScript(source);
    const mobileSize = (width, height) => {
        viewer.setContentSize(width, height);
        viewer.webContents.enableDeviceEmulation({
            screenPosition: 'mobile', screenSize: { width, height }, viewSize: { width, height },
            viewPosition: { x:0, y:0 }, deviceScaleFactor: 3, scale: 1
        });
    };
    // Check the composited script, not just DOM positions. Exclude the clock and
    // track near the edges. The translucent reading guide alone cannot pass.
    const assertScriptPainted = async (name, checkTitle = true) => {
        await sleep(120);
        await until('script pixels ' + name, async () => {
            const image = await viewer.webContents.capturePage();
            const pixels = image.toBitmap({ scaleFactor: 1 });
            const { width, height } = image.getSize();
            let white = 0, cyan = 0;
            for (let y = Math.floor(height * .4); y < height * .6; y++) {
                for (let x = Math.floor(width * .1); x < width * .9; x++) {
                    const offset = 4 * (y * width + x);
                    const b = pixels[offset], g = pixels[offset + 1], r = pixels[offset + 2];
                    if (r > 160 && g > 160 && b > 160) white++;
                    if (r < 110 && g > 160 && b > 175) cyan++;
                }
            }
            if (white < 50 || (checkTitle && cyan < 12)) return false;
            fs.writeFileSync(output.replace(/\.json$/, '-mobile-' + name + '.png'), image.toPNG());
            return true;
        });
    };
    const save = async (win, name) => {
        // Hidden windows can still have the previous composited frame after a layout change.
        await sleep(120);
        fs.writeFileSync(output.replace(/\.json$/, '-mobile-' + name + '.png'),
            (await win.webContents.capturePage()).toPNG());
    };
    const waitOutput = () => until('script visible', () => view("!document.getElementById('output').hidden && document.getElementById('standby').hidden && document.querySelectorAll('#lines span').length>3"));
    const pos = () => view("parseFloat(getComputedStyle(document.getElementById('lines')).top)");
    const synced = async () => Math.abs(await pos() - await edit('playbackClock.position()')) < 4;
    try {
        await edit("document.getElementById('mobile-open').click()");
        await until('network', () => edit("document.getElementById('mobile-net').value==='127.0.0.1'"));
        await edit("document.getElementById('mobile-action').click()");
        await until('QR', () => edit("document.getElementById('mobile-code').naturalWidth>180"));
        await save(editor, 'qr');
        assert.ok(mobile.url.startsWith('http://127.0.0.1:'));
        // A separate launch from the app manifest has no access to the scanning tab's history.
        await viewer.loadURL(new URL(mobile.url).origin);
        await until('web app QR entry', () => view("!document.getElementById('pair').hidden"));
        await save(viewer, 'pair');
        const scanImage = async data => view(`(async () => {
            const bytes = Uint8Array.from(atob('${data.split(',')[1]}'), char => char.charCodeAt(0));
            const transfer = new DataTransfer();
            transfer.items.add(new File([bytes], 'test.png', {type:'image/png'}));
            const input = document.getElementById('photo');
            input.files = transfer.files;
            await input.onchange();
        })()`);
        await scanImage(await require('qrcode').toDataURL('https://example.org/#'+'a'.repeat(32)));
        assert.equal(await view("!history.state && document.getElementById('hint').textContent.includes('현재 PC')"),true);
        await scanImage(await edit("document.getElementById('mobile-code').src"));
        await until('web app QR accepted', () => view("document.getElementById('status').textContent.includes('연결됨') && !location.hash"));
        await view(`Object.defineProperty(navigator, 'standalone', {value:true}); createViewerDisplay().standby(true)`);
        assert.equal(await view("document.getElementById('tools').hidden"), true);
        await viewer.loadURL('about:blank');
        mobileSize(844,390);
        await viewer.loadURL(mobile.url);
        await until('pairing', () => edit("document.getElementById('mobile-count').textContent==='1대 연결'"));
        assert.equal(await edit(`(() => {
            const button = document.getElementById('mobile-open');
            const count = button.querySelector('#mobile-count');
            return button.classList.contains('active') && count.offsetWidth > 0 &&
                button.scrollWidth <= button.clientWidth && button.scrollHeight <= button.clientHeight;
        })()`), true);
        assert.equal(await view("typeof window.teleprompterDesktop"), 'undefined');
        await until('standby', () => view("document.getElementById('status').textContent.includes('연결됨')"));
        const { languages, choose } = require('./language-smoke.cjs');
        for (const code of languages) {
            await choose(editor, code);
            await until('standby language', () => view(`document.documentElement.lang==='${code}' && document.getElementById('status').textContent===t('모바일 화면 연결됨')`));
            if (code!=='ko') assert.equal(await view("/[가-힣]/.test(document.body.innerText+document.title)"),false);
        }
        await save(viewer, 'standby');
        const isFull = () => view("document.fullscreenElement === document.getElementById('viewer')");
        const leaveFull = async () => {
            await view("document.getElementById('fullscreen').click()", true);
            await until('leave full screen', async () => !await isFull());
        };
        await view("document.getElementById('standby').click()", true);
        await until('one-tap standby full screen', isFull);
        assert.equal(await view("document.getElementById('tools').hidden"), true);
        await edit(`(async () => {
            document.getElementById('mobile-done').click();
            for (const n of [1,2,3]) document.getElementById('useMon'+n).checked = n === 1;
            setTakeRecordingEnabled(false);
            playbackState.speed = 2;
            document.getElementById('globalSize').value = 80;
            document.getElementById('globalHeight').value = 1.4;
            document.getElementById('globalMargin').value = 10;
            setAlign('left');
            const input = document.getElementById('scriptInput');
            const row = '화면 크기가 달라도 같은 줄을 읽을 수 있습니다. ';
            input.innerHTML = '<div>' + row.repeat(4) + '</div><b style="color:rgb(30,230,255)">오늘의 이야기</b><div>' + row.repeat(5) + '</div>';
            input.focus();
            window.getSelection().setBaseAndExtent(input.querySelector('b').firstChild, 1, input.querySelector('b').firstChild, 1);
            updateEditorRatio();
            await startPrompter();
        })()`);
        await until('director', () => prompts.size === 1 && [...prompts.keys()][0].promptReady);
        const director = [...prompts.keys()][0].webContents;
        await waitOutput();
        await until('initial position', synced);
        const centerDistance = () => view(`(() => {
            const line = Array.from(document.querySelectorAll('#lines span')).find(el => el.textContent === '오늘의 이야기');
            if (!line || getComputedStyle(line).color!=='rgb(30, 230, 255)') return 1000;
            const box = line.getBoundingClientRect();
            return Math.abs((box.top + box.bottom) / 2 - innerHeight / 2);
        })()`);
        assert.ok(await centerDistance() < 1);
        assert.equal(await view("document.getElementById('lines').textContent.replace(/\\s/g,'')"),
            await director.executeJavaScript("el.textContent.replace(/\\s/g,'')"));
        assert.equal(await view("Array.from(document.querySelectorAll('#lines span')).every(n=>n.getBoundingClientRect().width<=innerWidth*.81)"), true);
        assert.equal(await view("document.getElementById('tools').hidden"), true);
        assert.equal(await isFull(), true);
        for (const code of languages) {
            await choose(editor,code);
            await until('clock language', () => view(`document.documentElement.lang==='${code}' && document.getElementById('time-label').textContent===t('경과')`));
            assert.ok(await centerDistance()<1);
        }
        report.mobileLanguagesWhilePairedAndReading = true;
        await assertScriptPainted('landscape');
        // Some transitions expose zero dimensions for one frame without a follow-up window resize.
        await view(`(async () => {
            const viewer = document.getElementById('viewer');
            const original = Object.getOwnPropertyDescriptor(window, 'innerHeight');
            try {
                Object.defineProperty(window, 'innerHeight', {configurable:true,value:0});
                Object.defineProperty(viewer, 'clientHeight', {configurable:true,value:0});
                window.dispatchEvent(new Event('resize'));
                await new Promise(resolve => requestAnimationFrame(resolve));
                if (!document.getElementById('stage').getBoundingClientRect().height) throw Error('Stage collapsed');
            } finally {
                Object.defineProperty(window, 'innerHeight', original);
                delete viewer.clientHeight;
            }
        })()`);
        await sleep(320);
        await assertScriptPainted('transient-resize');
        mobileSize(390, 844);
        await until('rotate', async () => await view('innerWidth===390') && await centerDistance() < 1);
        await assertScriptPainted('portrait');
        assert.equal(await view("document.getElementById('output').click(); !document.getElementById('tools').hidden"), true);
        await leaveFull();
        await view("document.getElementById('output').click()", true);
        await until('one-tap script full screen', isFull);
        assert.equal(await view("document.getElementById('tools').hidden"), true);
        await assertScriptPainted('reenter');
        await view("document.getElementById('output').click()");
        await leaveFull();
        report.mobileWebAppQrAndOneTapFullscreen = true;
        mobileSize(844, 390);
        await edit("document.getElementById('mobile-x').click();document.getElementById('mobile-y').click();document.getElementById('mobile-info').click()");
        await until('mirror and hide info', () => view("getComputedStyle(document.getElementById('stage')).transform.startsWith('matrix(-') && document.getElementById('info').hidden"));
        await view("document.getElementById('output').click()", true);
        await until('mirrored full screen', isFull);
        await sleep(150);
        await assertScriptPainted('mirrored');
        await edit("document.getElementById('mobile-x').click();document.getElementById('mobile-y').click();document.getElementById('mobile-info').click();requestPlaybackCommand('spaceToggle')");
        await until('timer', () => view("document.getElementById('time').textContent==='경과 00:00:01'"));
        await until('playing', synced);
        await assertScriptPainted('playing', false);
        report.mobileFullscreenScriptPixelsAfterResizeAndRotation = true;
        const old = await pos();
        await director.executeJavaScript("document.body.dispatchEvent(new WheelEvent('wheel',{deltaY:200,bubbles:true}))");
        await until('wheel without pause', async () => await pos() < old - 170 && await synced() && await edit('playbackState.playing'));
        await edit("requestPlaybackCommand('spaceToggle')");
        await until('pause', async () => !await edit('playbackState.playing')
            && await view("document.getElementById('output').dataset.playing==='false'") && await synced());
        const paused = await pos();
        await sleep(150);
        assert.equal(await pos(), paused);
        await edit("broadcastCommand('stepUp')");
        await until('line step', async () => await pos() < paused - 60 && await synced());
        await edit("document.getElementById('globalSize').value = 110; updateEditorStyle()");
        await until('layout refresh', () => view("document.querySelector('#lines span').style.fontSize==='110px'"));
        await edit(`(() => {
            const input = document.getElementById('scriptInput');
            input.querySelector('b').textContent = '대본 수정 확인';
            const img = document.createElement('img');
            img.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN0cAAAAASUVORK5CYII=';
            input.appendChild(img);
            broadcastCommand('syncCaret', { html:input.innerHTML, caret:{path:[1,0],offset:1} });
        })()`);
        await until('edited script and inline image', () => view("document.getElementById('lines').textContent.includes('대본 수정 확인') && document.querySelector('#lines img')?.naturalWidth === 1"));
        await edit("broadcastCommand('dragPosition', {pos:-490})");
        await until('drag position', async () => Math.abs((await pos()) + 490) < 1);
        await edit("playbackState.speed=-1;requestPlaybackCommand('spaceToggle')");
        await until('reverse playback', async () => await pos() > -480 && await synced());
        await edit("requestPlaybackCommand('spaceToggle');playbackState.speed=2");
        await edit("requestPlaybackCommand('spaceToggle')");
        // Drop one real browser socket. The viewer must rejoin without another scan.
        await view(`(() => {
            const send=WebSocket.prototype.send;
            WebSocket.prototype.send=function(value) {
                WebSocket.prototype.send=send;
                this.close();
            };
        })()`);
        await until('connection loss', () => edit("document.getElementById('mobile-count').textContent==='연결 대기'"));
        assert.equal(await edit('playbackState.playing'), true);
        await waitOutput();
        await until('rejoin while playing', synced);
        await edit('closePrompters()');
        await until('clear on close', () => view("document.getElementById('output').hidden && !document.getElementById('lines').childElementCount && document.getElementById('status').textContent.includes('연결됨')"));
        await until('director closed', () => prompts.size === 0);
        await edit('setTakeRecordingEnabled(true); startPrompter()');
        await waitOutput();
        await edit("requestPlaybackCommand('spaceToggle')");
        await until('Take time after restart', () => view("document.getElementById('time-label').textContent==='기록' && document.getElementById('time-digits').textContent!=='00:00:00'"));
        await edit('closePrompters()');
        await edit("projectFiles.applyProject(projectFiles.buildProject())");
        await until('close on project change', () => !mobile.url);
        await until('session revoked', () => view("document.getElementById('status').textContent==='연결 종료'"));
        report.mobileQrReadOnlyAlignmentMirrorPlaybackWheelReconnectAndStop = true;
    } finally {
        mobile.stop();
        viewer.destroy();
    }
}
module.exports = { run };
