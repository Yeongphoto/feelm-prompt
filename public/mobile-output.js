(() => {
    const desktop = window.teleprompterDesktop;
    if (!desktop?.mobileStart) return;
    const get = id => document.getElementById('mobile-' + id);
    const open = get('open'), dialog = get('dialog'), net = get('net'), action = get('action');
    const code = get('code'), count = get('count'), status = get('status');
    let enabled = false, viewers = 0, busy = false, generation = 0;
    let tele = null, layoutTimer, durationMs = 0, lastSignature = '', pendingMotion;
    const observer = new MutationObserver(queueLayout);

    let failed = false;
    addEventListener('ui-language', render);
    function render() {
        open.classList.toggle('active', enabled);
        count.hidden = !enabled;
        count.textContent = viewers ? t('{0}대 연결', viewers) : t('연결 대기');
        get('done').hidden = !enabled;
        get('placeholder').hidden = enabled;
        code.hidden = !enabled;
        net.disabled = busy || enabled;
        action.disabled = busy;
        action.classList.toggle('stop', enabled);
        action.textContent = t(enabled ? '연결 끊기' : net.value ? 'QR 만들기' : '네트워크 새로고침');
        status.textContent = enabled ? viewers ? t('{0}대 연결됨', viewers) : t('QR 스캔 대기 중')
            : failed ? t('연결을 열지 못했습니다. 네트워크를 확인하고 다시 시도하세요.')
            : t(net.value ? '연결 꺼짐' : 'PC를 Wi-Fi 또는 공유기에 연결하세요.');
    }
    async function refresh() {
        const previous = net.value;
        net.replaceChildren();
        for (const item of await desktop.mobileAddresses()) {
            net.add(new Option(item.name + ' · ' + item.address, item.address));
        }
        if ([...net.options].some(option => option.value === previous)) net.value = previous;
        render();
    }
    function sendState() {
        if (!tele || !viewers) return;
        const value = {
            motion: playbackClock.snapshot(), durationMs, takeEnabled: takeRecordingEnabled,
            mirrorX: get('x').checked, flipY: get('y').checked, info: get('info').checked
        };
        const signature = JSON.stringify(value);
        if (signature === lastSignature) return;
        lastSignature = signature;
        desktop.mobilePublish('state', value);
    }
    function motionChanged() {
        if (!tele || pendingMotion) return;
        pendingMotion = requestAnimationFrame(() => { pendingMotion = null; sendState(); });
    }
    function queueLayout() {
        if (!tele || layoutTimer) return;
        layoutTimer = setTimeout(() => {
            layoutTimer = null;
            if (!tele?.isConnected || !tele.ownerDocument.defaultView || !viewers) return;
            desktop.mobilePublish('layout', measureMobileScript(tele));
            sendState();
        }, 40);
    }
    function syncOutput() {
        const director = viewers && childWindows.find(win => !win.closed && win.name === 'VI_MONITOR_1');
        const next = director ? director.document.getElementById('tele') : null;
        if (next === tele) return;
        observer.disconnect();
        clearTimeout(layoutTimer);
        cancelAnimationFrame(pendingMotion);
        pendingMotion = layoutTimer = null;
        lastSignature = '';
        if (tele) {
            tele.removeEventListener('load', queueLayout, true);
            if (viewers) desktop.mobilePublish('clear');
        }
        tele = next;
        if (!tele) return;
        durationMs = 0;
        observer.observe(tele, { childList:true, characterData:true, subtree:true });
        tele.addEventListener('load', queueLayout, true);
        queueLayout();
    }
    desktop.onMobileStatus(state => {
        enabled = state.enabled;
        viewers = state.count;
        if (!enabled) code.removeAttribute('src');
        syncOutput();
        render();
    });
    async function stop() {
        if (!enabled && !busy) return;
        generation++;
        await desktop.mobileStop();
    }
    open.hidden = false;
    open.onclick = async () => {
        failed = false;
        dialog.showModal();
        if (!enabled && !busy) await refresh();
    };
    get('close').onclick = get('done').onclick = () => dialog.close();
    dialog.onclose = () => open.blur();
    for (const id of ['x', 'y', 'info']) get(id).onchange = sendState;
    action.onclick = async () => {
        if (enabled) { await stop(); await refresh(); return; }
        if (!net.value) { await refresh(); return; }
        failed = false;
        busy = true;
        const id = ++generation;
        render();
        try {
            const result = await desktop.mobileStart(net.value);
            if (id === generation) code.src = result.qr;
        } catch {
            await refresh();
        } finally {
            busy = false;
            failed = !enabled && id === generation;
            render();
        }
    };
    window.mobileScreen = {
        syncOutput, motionChanged, playbackChanged: sendState, styleChanged: queueLayout, stop,
        time(ms) {
            if (!tele) return;
            durationMs = Math.floor((ms || 0) / 1000) * 1000;
            sendState();
        }
    };
})();
