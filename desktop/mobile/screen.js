(() => {
    const get = id => document.getElementById(id);
    const stage = get('stage'), lines = get('lines'), output = get('output'), tools = get('tools');
    const key = location.hash.slice(1) || history.state?.key;
    if (location.hash) history.replaceState({ key }, '', '/');

    let socket, retry, nextProbe, probeAt, lastResponse, lastSample, bestDelay;
    let clockOffset = 0, motion, layout, state, frame, hideTools;
    const clock = () => performance.now() + clockOffset;
    const root = document.documentElement;
    const requestFull = root.requestFullscreen || root.webkitRequestFullscreen;
    const supportsFull = requestFull && (document.fullscreenEnabled || document.webkitFullscreenEnabled);
    function showTools() {
        clearTimeout(hideTools);
        tools.hidden = !supportsFull;
        if (!output.hidden) hideTools = setTimeout(() => { tools.hidden = true; }, 2500);
    }
    function fullscreenLabel() {
        get('fullscreen').textContent = document.fullscreenElement || document.webkitFullscreenElement ? '나가기' : '전체 화면';
    }
    document.addEventListener('fullscreenchange', fullscreenLabel);
    document.addEventListener('webkitfullscreenchange', fullscreenLabel);
    get('fullscreen').onclick = async () => {
        try {
            if (document.fullscreenElement || document.webkitFullscreenElement) {
                await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
            } else await requestFull.call(root);
        } catch { get('fullscreen').textContent = '전체 화면을 사용할 수 없습니다'; }
        showTools();
    };
    output.onclick = () => { if (tools.hidden) showTools(); else tools.hidden = true; };

    function standby(title, hint) {
        cancelAnimationFrame(frame);
        state = motion = layout = null;
        lines.replaceChildren();
        output.hidden = true;
        get('standby').hidden = false;
        get('status').textContent = title;
        get('hint').textContent = hint;
        showTools();
    }
    const waitForStart = () => standby('모바일 화면 연결됨', 'PC에서 START를 누르면 대본이 나타납니다.' +
        (supportsFull ? ' 대본을 탭하면 전체 화면 버튼이 표시됩니다.' : ' 가로로 돌리면 대본이 더 크게 보입니다.'));
    function fit() {
        const scale = Math.min(innerWidth / 1920, innerHeight / 1080);
        const mirror = 'scale(' + (state?.mirrorX ? -1 : 1) + ',' + (state?.flipY ? -1 : 1) + ')';
        stage.style.transform = 'translate(-50%, -50%) scale(' + scale + ') ' + mirror;
        get('info').style.transform = mirror;
    }
    addEventListener('resize', fit);
    function renderLayout(value) {
        const fragment = document.createDocumentFragment();
        const spans = [];
        for (const run of value.runs) {
            const el = document.createElement(run.src ? 'img' : 'span');
            el.style.left = run.x + 'px';
            if (run.src) {
                if (!/^data:image\/(png|jpeg|gif|webp|bmp|avif);base64,/i.test(run.src)) continue;
                el.src = run.src;
                el.alt = '';
                el.style.top = run.y + 'px';
                el.style.width = run.width + 'px';
                el.style.height = run.height + 'px';
            } else {
                el.textContent = run.text;
                const style = value.styles[run.style];
                el.style.top = (run.y - style.size / 2) + 'px';
                el.style.fontSize = style.size + 'px';
                el.style.fontWeight = style.weight;
                el.style.fontStyle = style.italic;
                el.style.color = style.color;
                el.style.backgroundColor = style.background;
                el.style.textDecorationLine = style.decoration;
                spans.push({ el, width: run.width });
            }
            fragment.append(el);
        }
        layout = { height: value.height };
        lines.replaceChildren(fragment);
        // Measure once after insertion. Different system fonts must not rewrap the director's lines.
        if (output.hidden) {
            output.hidden = false;
            tools.hidden = true;
            clearTimeout(hideTools);
        }
        const widths = spans.map(item => item.el.offsetWidth);
        spans.forEach(({ el, width }, i) => {
            if (widths[i]) el.style.transform = 'scaleX(' + width / widths[i] + ')';
        });
        fit();
        draw();
    }
    let lastProgress = -Infinity;
    function draw() {
        cancelAnimationFrame(frame);
        if (!layout || !state || !motion) return;
        if (!get('standby').hidden) get('standby').hidden = true;
        const pos = motion.position();
        lines.style.transform = 'translate3d(0,' + pos + 'px,0)';
        if (state.info && (!state.motion.playing || performance.now() - lastProgress >= 50)) {
            lastProgress = performance.now();
            const fraction = Math.min(1, Math.max(0, (540 - pos) / Math.max(1, layout.height)));
            get('progress').style.height = fraction * 100 + '%';
        }
        if (state.motion.playing) frame = requestAnimationFrame(draw);
    }
    function receiveState(value) {
        if (!motion) motion = createPlaybackClock(clock);
        if (!motion.update(value.motion)) return;
        const changed = state?.mirrorX !== value.mirrorX || state?.flipY !== value.flipY;
        state = value;
        output.dataset.playing = String(state.motion.playing);
        if (changed) fit();
        get('info').hidden = !value.info;
        const seconds = Math.floor(value.durationMs / 1000);
        const text = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
                .map(n => String(n).padStart(2, '0')).join(':');
        const label = value.takeEnabled ? '기록' : '경과';
        if (get('time-label').textContent !== label) get('time-label').textContent = label;
        if (get('time-digits').textContent !== text) get('time-digits').textContent = text;
        draw();
    }

    function probe() {
        if (socket?.readyState !== WebSocket.OPEN) return;
        probeAt = performance.now();
        socket.send('clock');
    }
    function reconnect() {
        clearTimeout(retry);
        clearInterval(nextProbe);
        if (socket) { socket.onopen = socket.onclose = socket.onmessage = null; socket.close(); }
        standby('다시 연결 중…', 'PC와 같은 네트워크인지 확인하세요. 연결되면 현재 위치로 돌아갑니다.');
        retry = setTimeout(connect, 1200);
    }
    function connect() {
        if (!/^[a-zA-Z0-9_-]{32}$/.test(key || '')) {
            standby('연결할 QR 코드가 필요합니다', 'PC에서 모바일 화면을 열고 QR 코드를 스캔하세요.');
            return;
        }
        socket = new WebSocket('ws://' + location.host + '/screen');
        socket.onopen = event => event.target.send(key);
        lastResponse = performance.now();
        bestDelay = Infinity;
        probeAt = undefined;
        nextProbe = setInterval(() => {
            if (performance.now() - lastResponse > 6500) reconnect();
            else if (probeAt === null) probe();
        }, 2000);
        socket.onmessage = event => {
            const { type, value, now } = JSON.parse(event.data);
            if (type === 'ready') {
                lastResponse = performance.now();
                clockOffset = now - lastResponse;
                waitForStart();
                probe();
            } else if (type === 'clock') {
                lastResponse = performance.now();
                const delay = lastResponse - probeAt;
                // Compare monotonic clocks at the round-trip midpoint, ignoring short Wi-Fi stalls.
                if (delay <= bestDelay || lastResponse - lastSample > 15000) {
                    bestDelay = delay;
                    lastSample = lastResponse;
                    clockOffset = now - (probeAt + lastResponse) / 2;
                }
                probeAt = null;
            } else if (type === 'clear') waitForStart();
            else if (type === 'layout') renderLayout(value);
            else if (type === 'state') receiveState(value);
        };
        socket.onclose = event => {
            if (event.code !== 4001) return reconnect();
            clearInterval(nextProbe);
            standby('연결 종료', '다시 연결하려면 PC에서 새 QR 코드를 스캔하세요.');
        };
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        if (performance.now() - lastResponse > 6500 && socket?.readyState === WebSocket.OPEN) reconnect();
        else { fit(); draw(); }
    });
    connect();
})();
