const directorRoomStyles = `
.playback-controller { position:fixed; right:24px; top:24px; width:340px; max-width:calc(100vw - 32px); max-height:calc(100vh - 32px); overflow:auto; z-index:102; box-sizing:border-box; background:#14171c; color:#edf1f5; border:1px solid #38414b; border-radius:14px; padding:14px; font-size:13px; cursor:default; box-shadow:0 12px 40px #0008; }
.room-header { display:flex; justify-content:space-between; align-items:center; gap:12px; cursor:move; touch-action:none; }
.room-title { font-size:14px; font-weight:700; }
.room-note { color:#a4afba; font-size:11px; margin-top:5px; }
.playback-controller button { box-sizing:border-box; height:36px; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; color:#e8edf2; background:#252c34; border:1px solid #424d59; border-radius:7px; padding:0 10px; font:13px/1 "Malgun Gothic",sans-serif; cursor:pointer; }
.playback-controller button:disabled { opacity:.35; cursor:default; }
.playback-controller button:focus-visible { outline:2px solid #00e5ff; }
.playback-main { display:flex; align-items:center; justify-content:center; gap:12px; padding:16px 0 12px; }
.playback-main button, #room-collapse { width:38px; height:38px; padding:0; font-size:17px; line-height:1; }
#playbackSpeed { color:#00e5ff; font-size:20px; font-variant-numeric:tabular-nums; }
#playbackStatus { width:64px; flex:0 0 64px; text-align:center; }
.room-summary { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:12px; color:#c7d1dc; margin:4px 0 12px; }
.room-times { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.room-time { padding:10px; border-radius:8px; background:#101419; }
.room-time span { display:block; font-size:11px; color:#9eacba; margin-bottom:6px; }
.room-time strong { font-size:21px; font-variant-numeric:tabular-nums; }
.room-actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
.room-actions button { flex:1; white-space:nowrap; }
.room-hint { margin-top:12px; color:#8b99a8; font-size:11px; text-align:right; }
.room-details[hidden] { display:none; }
.room-transitioning .room-details { overflow:hidden; }
.playback-controller button { transition:background-color 140ms ease,border-color 140ms ease; }
.playback-controller button:hover:not(:disabled) { background:#303b46; border-color:#64788b; }
.playback-controller { display:flex; flex-direction:column; overflow:hidden; }
.room-header, .playback-controller > .room-note, .playback-main, .room-summary { flex-shrink:0; }
.room-details { min-height:0; overflow:auto; }
.control-icon { display:block; position:relative; width:18px; height:18px; flex:0 0 18px; }
.control-icon::before, .control-icon::after { content:''; position:absolute; background:currentColor; }
.icon-play::before { width:12px; height:14px; left:3px; top:2px; clip-path:polygon(0 0,100% 50%,0 100%); }
.icon-pause::before, .icon-pause::after { width:3px; height:14px; top:2px; border-radius:1px; }
.icon-pause::before { left:4px; } .icon-pause::after { right:4px; }
.icon-minus::before, .icon-plus::before { width:14px; height:2px; top:8px; left:2px; border-radius:1px; }
.icon-plus::after { width:2px; height:14px; top:2px; left:8px; border-radius:1px; }
.room-preview { font-size:11px; line-height:17px; color:#f1c98e; max-height:86px; overflow:auto; margin-top:8px; }
.room-preview[hidden] { display:none; }
.room-summary { display:grid; grid-template-columns:1fr; min-height:36px; }
.room-time strong, .room-summary b { font-family:Consolas,monospace; font-variant-numeric:tabular-nums; white-space:nowrap; }
.room-time strong { display:block; font-size:20px; line-height:26px; }
.room-actions { display:grid; grid-template-columns:1fr 1fr; }
.room-actions[hidden] { display:none; }
.room-actions button { width:100%; min-width:0; font-size:12px; }
.room-actions #room-reset { grid-column:1 / -1; }
.room-note { line-height:17px; }
#room-demo-note { min-height:34px; }
.room-history { margin-top:12px; border-top:1px solid #35404b; padding-top:8px; font-size:11px; color:#9eacba; }
.room-history-row { display:flex; justify-content:space-between; gap:8px; padding:4px 0; font-variant-numeric:tabular-nums; }
.playback-controller { width:600px; }
.room-summary { display:flex; align-items:baseline; flex-wrap:wrap; gap:8px; margin:0; min-height:48px; }
.room-summary b { font-size:40px; line-height:48px; font-weight:700; }
.room-summary > span { white-space:nowrap; }
.room-reading { color:#aebac7; }
.room-state { display:flex; align-items:center; gap:8px; flex-shrink:0; min-height:22px; margin-bottom:12px; font-size:12px; color:#aebac7; }
.room-state::before { content:''; width:7px; height:7px; border-radius:50%; background:#6b7987; }
.room-recording .room-state::before { background:#ff5969; box-shadow:0 0 0 4px #ff596922; }
.room-recording .room-state { color:#ffc5cc; }
.script-timeline { position:fixed; top:24px; bottom:24px; right:6px; width:12px; z-index:103; pointer-events:none; }
.timeline-track { position:absolute; top:22px; bottom:22px; left:4px; width:4px; background:#ffffff20; border-radius:4px; }
.timeline-fill { position:absolute; inset:0 0 auto; height:0; background:#00e5ff70; border-radius:4px; }
.timeline-thumb { position:absolute; left:-3px; top:0; width:10px; height:20px; border-radius:5px; background:#00e5ff; box-shadow:0 0 8px #00e5ff40; }
.timeline-label { position:absolute; right:0; font:9px/12px Consolas,monospace; color:#8998a6; }
.timeline-label:last-child { bottom:0; }
.script-stamps { position:fixed; inset:0; z-index:101; pointer-events:none; }
.script-stamp { position:absolute; min-width:28px; padding:4px 6px; border:1px solid #00e5ff80; border-radius:5px; background:#102b32; color:#8ff5ff; font:700 12px/16px Consolas,monospace; transform:translateY(-50%); }
.script-stamp.is-replacement { background:#401c23; color:#ff9aa6; border-color:#ff5969; }
.script-stamp.is-excluded { background:#20252b; color:#8894a0; border-color:#56616b; }
.script-stamp.is-edit { background:#36291a; color:#f1c98e; border-color:#bd8c43; }
.timeline-markers { position:absolute; inset:0; }
.timeline-marker { position:absolute; left:-4px; width:12px; height:3px; background:#ff5969; transform:translateY(-50%); }
.timeline-marker.is-excluded { background:#65727e; }
.timeline-marker.is-edit { background:#e6b568; }
`;

const directorRoomMarkup = `
<section id="control-room" class="playback-controller" aria-label="감독 컨트롤룸">
    <div class="room-header" id="room-handle">
        <div class="room-summary" aria-label="기록 및 채택 낭독 시간"><span>기록 <b id="room-summary-time">00:00:00</b></span><span class="room-reading" title="채택한 낭독 시간 · 재독 구간 교체 시 감산">(낭독 <b id="room-summary-ok">00:00:00</b>)</span></div>
        <button id="room-collapse" type="button" aria-expanded="true" aria-controls="room-details" aria-label="컨트롤룸 접기"><span class="control-icon icon-minus" aria-hidden="true"></span></button>
    </div>
    <div class="playback-main">
        <button id="playbackToggle" type="button" data-command="toggle" aria-label="재생" title="Space"><span class="control-icon icon-play" aria-hidden="true"></span></button>
        <button type="button" data-command="speedDown" aria-label="속도 낮추기" title="← 속도 낮추기"><span class="control-icon icon-minus" aria-hidden="true"></span></button>
        <span id="playbackStatus" role="status" aria-live="polite"><strong id="playbackSpeed">2.0</strong></span>
        <button type="button" data-command="speedUp" aria-label="속도 높이기" title="→ 속도 높이기"><span class="control-icon icon-plus" aria-hidden="true"></span></button>
    </div>
    <div class="room-state"><span id="room-take-status" role="status">TAKE 00 · 대기</span></div>
    <div class="room-details" id="room-details">
        <div class="room-note">OK컷 예상 <b id="room-ok-estimate">00:00:00</b> · 역재생은 낭독에서 제외</div>
        <div class="room-note">원본 누적 <b id="room-original-time">00:00:00</b> · 최근 감산 <b id="room-deduction">−00:00:00.000</b></div>
        <div class="room-actions">
            <button id="room-start" type="button">기록 시작</button>
            <button id="room-end" type="button" disabled>기록 종료</button>
            <button id="room-export" type="button" disabled>기록 내보내기</button>
            <button id="room-undo" type="button" disabled>구간 교체 되돌리기</button>
            <button id="room-reset" type="button" title="이전 기록 보관 · 시간과 테이크 초기화 · 대본과 위치 유지">세션 초기화</button>
        </div>
        <div id="room-demo-note" class="room-note" role="status">Space로 재생과 기록을 시작하세요.</div>
        <div class="room-history" id="room-history">종료된 테이크 없음</div>
        <div class="room-hint">Space 재생 · ←→ 속도 · ↑↓ 줄 이동 · ESC 닫기</div>
    </div>
</section>
<aside id="script-timeline" class="script-timeline" role="progressbar" aria-label="대본 현재 위치" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
    <span class="timeline-label">0%</span>
    <div class="timeline-track"><div class="timeline-fill"></div><div class="timeline-thumb"></div><div class="timeline-markers"></div></div>
    <span class="timeline-label">100%</span>
</aside><div id="script-stamps" class="script-stamps" aria-label="낭독 및 수정 스탬프"></div>`;

function setupDirectorRoom() {
    const room = document.getElementById('control-room');
    if (!room) return;
    const handle = document.getElementById('room-handle');
    const collapse = document.getElementById('room-collapse');
    const details = document.getElementById('room-details');
    let transition = null;
    let fade = null;
    room.addEventListener('pointerdown', event => {
        if (event.button === 0 && event.target.closest('button')) event.preventDefault();
    });
    room.addEventListener('click', event => event.target.closest('button')?.blur());
    const storageKey = 'invide.control-room.layout.v1';
    let userPosition = false;
    let layout = { x:Math.max(16, innerWidth - 624), y:24, collapsed:false };
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) { userPosition = true; layout = {x:saved.x, y:saved.y, collapsed:saved.collapsed === true}; }
    } catch (_) { /* Layout persistence is optional. */ }
    function fitRoom() {
        room.classList.toggle('room-collapsed', layout.collapsed);
        if (!transition) details.hidden = layout.collapsed;
        details.inert = layout.collapsed;
        if (!userPosition) layout.x = innerWidth - room.offsetWidth - 24;
        layout.x = Math.max(8, Math.min(layout.x, innerWidth - room.offsetWidth - 8));
        const summary = room.querySelector('.room-state');
        const anchorHeight = summary.offsetTop + summary.offsetHeight + 14;
        layout.y = Math.max(8, Math.min(layout.y, innerHeight - anchorHeight - 8));
        room.style.maxHeight = Math.max(anchorHeight, innerHeight - layout.y - 8) + 'px';
        room.style.left = layout.x + 'px';
        room.style.top = layout.y + 'px';
        room.style.right = 'auto';
        collapse.querySelector('.control-icon').className = 'control-icon ' + (layout.collapsed ? 'icon-plus' : 'icon-minus');
        collapse.setAttribute('aria-expanded', String(!layout.collapsed));
        collapse.setAttribute('aria-label', layout.collapsed ? '컨트롤룸 펼치기' : '컨트롤룸 접기');
    }
    function saveLayout() {
        try { localStorage.setItem(storageKey, JSON.stringify(layout)); } catch (_) {}
    }
    collapse.addEventListener('click', () => {
        const from = room.getBoundingClientRect().height;
        const fromOpacity = details.hidden ? 0 : Number(getComputedStyle(details).opacity);
        transition?.cancel(); fade?.cancel();
        transition = null;
        room.style.height = '';
        layout.collapsed = !layout.collapsed;
        fitRoom(); saveLayout();
        const to = room.getBoundingClientRect().height;
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
            room.classList.remove('room-transitioning');
            return;
        }
        details.hidden = false;
        room.style.height = to + 'px';
        room.classList.add('room-transitioning');
        transition = room.animate([{height:from+'px'},{height:to+'px'}],{duration:240,easing:'cubic-bezier(.22,1,.36,1)'});
        fade = details.animate([{opacity:fromOpacity},{opacity:layout.collapsed?0:1}],{duration:180,easing:'ease-out',fill:'both'});
        transition.onfinish = () => {
            fade?.cancel();
            transition = null; fade = null;
            room.style.height = '';
            room.classList.remove('room-transitioning');
            fitRoom();
        };
    });
    let moving = null;
    handle.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.target.closest('button')) return;
        event.preventDefault();
        event.stopPropagation();
        userPosition = true;
        moving = {id:event.pointerId, x:event.clientX, y:event.clientY, left:layout.x, top:layout.y};
        handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', event => {
        if (!moving || moving.id !== event.pointerId) return;
        event.preventDefault();
        layout.x = moving.left + event.clientX - moving.x;
        layout.y = moving.top + event.clientY - moving.y;
        fitRoom();
    });
    function finishMove() { if (moving) { moving = null; saveLayout(); } }
    handle.addEventListener('pointerup', finishMove);
    handle.addEventListener('pointercancel', finishMove);
    handle.addEventListener('lostpointercapture', finishMove);
    addEventListener('resize', fitRoom);
    addEventListener('blur', finishMove);
    fitRoom();

    const send = cmd => { if (window.opener) window.opener.postMessage({cmd}, '*'); };
    const format = ms => {
        const seconds = Math.floor(Math.max(0, ms) / 1000);
        return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    };
    function renderTake(state) {
        document.getElementById('room-take-status').textContent = '세션 ' + String(state.sessionId).padStart(2,'0') + ' · TAKE ' + String(state.number).padStart(2, '0') + (state.recording ? ' · 기록 중' : state.number ? ' · 종료' : ' · 대기');
        const recording = format(state.durationMs);
        const reading = format(state.readingMs);
        room.classList.toggle('room-recording',state.recording);
        document.getElementById('room-summary-time').textContent = recording;
        document.getElementById('room-summary-ok').textContent = format(state.okMs);
        document.getElementById('room-original-time').textContent = reading;
        const deducted = Math.round(state.lastDeductionMs || 0);
        document.getElementById('room-deduction').textContent = '−'+format(deducted)+'.'+String(deducted%1000).padStart(3,'0');
        document.getElementById('room-ok-estimate').textContent = format(state.okMs);
        renderDirectorMarkers(state.markers || [],state.scriptHash);
        document.getElementById('room-undo').disabled = !state.canUndo;
        document.getElementById('room-start').disabled = state.recording;
        document.getElementById('room-end').disabled = !state.recording;
        document.getElementById('room-export').disabled = !state.hasRecords;
        document.getElementById('room-demo-note').textContent = state.storageError || state.notice || (state.recording ? '프롬프트를 멈춰도 기록 경과는 계속 누적됩니다.' : '로컬 자동 저장 · JSON으로 백업할 수 있습니다.');
        const history = document.getElementById('room-history');
        history.replaceChildren();
        if (!state.history.length) history.textContent = '종료된 테이크 없음';
        state.history.forEach(take => {
            const row = document.createElement('div'); row.className = 'room-history-row';
            const label = document.createElement('span');
            label.textContent = '세션 ' + String(take.sessionId).padStart(2,'0') + ' · TAKE ' + String(take.number).padStart(2, '0') + (take.status === 'interrupted' ? ' · 중단' : '');
            const time = document.createElement('span'); time.textContent = '기록 ' + format(take.durationMs) + ' · 낭독 ' + format(take.okMs);
            row.append(label, time); history.append(row);
        });
        fitRoom();
    }
    document.getElementById('room-start').addEventListener('click', () => send('takeStart'));
    document.getElementById('room-end').addEventListener('click', () => send('takeEnd'));
    document.getElementById('room-reset').addEventListener('click', () => send('takeReset'));
    document.getElementById('room-export').addEventListener('click', () => send('takeExport'));
    document.getElementById('room-undo').addEventListener('click', () => send('takeUndo'));
    addEventListener('message', event => {
        if (event.source === window.opener && event.data?.cmd === 'takeState') renderTake(event.data.val);
    });
    send('takeStateRequest');
}
