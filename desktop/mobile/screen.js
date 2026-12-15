const { t } = PromptUI;
PromptUI.select(document.documentElement.lang);
PromptUI.bind(document);
(() => {
    const get = id => document.getElementById(id);
    const viewer = get('viewer'), stage = get('stage'), lines = get('lines'), output = get('output');
    const display = createViewerDisplay();
    let key = location.hash.slice(1) || history.state?.key;
    if (location.hash) history.replaceState({ key }, '', '/');

    let socket, retry, nextProbe, probeAt, lastResponse, lastSample, bestDelay;
    let clockOffset = 0, motion, layout, state, frame;
    const clock = () => performance.now() + clockOffset;

    function standby(title, hint, ready = false) {
        cancelAnimationFrame(frame);
        state = motion = layout = null;
        lines.replaceChildren();
        output.hidden = true;
        get('standby').hidden = false;
        get('status').textContent = t(title);
        get('hint').textContent = t(hint);
        get('pair').hidden = true;
        display.standby(ready);
    }
    const waitForStart = () => standby('모바일 화면 연결됨', 'PC에서 START를 누르면 대본이 나타납니다.', true);
    function pair(title) {
        key = null;
        history.replaceState(null, '', '/');
        standby(title, 'PC에서 모바일 화면을 열고 QR 코드를 만들어 촬영하세요. 사진은 기기 안에서만 읽습니다.');
        get('pair').hidden = false;
    }
    enableViewerScan(token => {
        key = token;
        history.replaceState({ key }, '', '/');
        standby('PC에 연결 중…', '잠시만 기다려 주세요.');
        connect();
    });
    // Android can report transitional window sizes during immersive mode. Keep the last
    // valid scale, and measure the actual fullscreen element after its layout settles.
    function fit() {
        const width = viewer.clientWidth, height = viewer.clientHeight;
        if (!width || !height) return;
        const scale = Math.min(width / 1920, height / 1080);
        const x = state?.mirrorX ? -1 : 1, y = state?.flipY ? -1 : 1;
        stage.style.transform = 'scale(' + scale * x + ',' + scale * y + ')';
        get('info').style.transform = 'scale(' + x + ',' + y + ')';
    }
    let resizeFrame, settleTimer;
    function repaint() {
        fit();
        draw();
    }
    function viewportChanged() {
        cancelAnimationFrame(resizeFrame);
        clearTimeout(settleTimer);
        resizeFrame = requestAnimationFrame(repaint);
        settleTimer = setTimeout(repaint, 250);
    }
    if (window.ResizeObserver) new ResizeObserver(viewportChanged).observe(viewer);
    window.visualViewport?.addEventListener('resize', viewportChanged);
    for (const type of ['resize', 'orientationchange', 'pageshow']) addEventListener(type, viewportChanged);
    for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, viewportChanged);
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
        lines.style.height = value.height + 'px';
        lines.replaceChildren(fragment);
        // Measure once after insertion. Different system fonts must not rewrap the director's lines.
        if (output.hidden) {
            output.hidden = false;
            display.reading();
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
        // Keep the same 2D scroll model as the PC. Avoid promoting a zero-height
        // container with an entire script's worth of overflowing text to a GPU layer.
        lines.style.top = pos + 'px';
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
        const label = t(value.takeEnabled ? '기록' : '경과');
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
            pair('PC와 연결하기');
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
            const { type, value, now, language } = JSON.parse(event.data);
            if (type === 'language') {
                PromptUI.select(value);
                if (state) get('time-label').textContent = t(state.takeEnabled ? '기록' : '경과');
                else if (output.hidden) waitForStart();
            } else if (type === 'ready') {
                PromptUI.select(language);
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
            pair('연결 종료');
        };
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        if (performance.now() - lastResponse > 6500 && socket?.readyState === WebSocket.OPEN) reconnect();
        else viewportChanged();
    });
    connect();
})();
