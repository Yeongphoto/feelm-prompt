const directorRoomStyles = `
.playback-controller { position:fixed; right:24px; top:24px; width:340px; max-width:calc(100vw - 32px); max-height:calc(100vh - 32px); overflow:auto; z-index:102; box-sizing:border-box; background:#14171c; color:#edf1f5; border:1px solid #38414b; border-radius:14px; padding:14px; font-size:13px; cursor:default; box-shadow:0 12px 40px #0008; }
.room-header { display:flex; justify-content:space-between; align-items:center; gap:12px; cursor:move; touch-action:none; }
.room-title { font-size:14px; font-weight:700; }
.room-note { color:#a4afba; font-size:11px; margin-top:5px; }
.playback-controller button { color:#e8edf2; background:#252c34; border:1px solid #424d59; border-radius:7px; padding:7px 10px; font-size:13px; cursor:pointer; }
.playback-controller button:disabled { opacity:.35; cursor:default; }
.playback-controller button:focus-visible { outline:2px solid #00e5ff; }
.playback-main { display:flex; align-items:center; justify-content:center; gap:12px; padding:16px 0 12px; }
.playback-main button { min-width:38px; font-size:17px; }
#playbackSpeed { color:#00e5ff; font-size:20px; font-variant-numeric:tabular-nums; }
#playbackStatus { min-width:46px; text-align:center; }
.room-summary { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:12px; color:#c7d1dc; margin:4px 0 12px; }
.room-times { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.room-time { padding:10px; border-radius:8px; background:#101419; }
.room-time span { display:block; font-size:11px; color:#9eacba; margin-bottom:6px; }
.room-time strong { font-size:21px; font-variant-numeric:tabular-nums; }
.room-actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
.room-actions button { flex:1; white-space:nowrap; }
.room-hint { margin-top:12px; color:#8b99a8; font-size:11px; text-align:right; }
.room-collapsed .room-details { display:none; }
.room-collapsed .playback-main { padding:10px 0 4px; }
.room-collapsed .room-summary { margin:8px 0 0; }
`;

const directorRoomMarkup = `
<section id="control-room" class="playback-controller" aria-label="감독 컨트롤룸">
    <div class="room-header" id="room-handle">
        <span class="room-title">MONITOR 1 · 컨트롤룸</span>
        <button id="room-collapse" type="button" aria-expanded="true" aria-controls="room-details" aria-label="컨트롤룸 접기">−</button>
    </div>
    <div class="room-note">미리보기 · 샘플 시간 · 기록 저장 안 됨</div>
    <div class="playback-main">
        <button id="playbackToggle" type="button" data-command="toggle" aria-label="재생" title="Space">▶</button>
        <button type="button" data-command="speedDown" aria-label="속도 낮추기" title="← 속도 낮추기">−</button>
        <span id="playbackStatus" role="status" aria-live="polite"><strong id="playbackSpeed">2.0</strong></span>
        <button type="button" data-command="speedUp" aria-label="속도 높이기" title="→ 속도 높이기">＋</button>
    </div>
    <div class="room-summary"><span id="room-take-status" role="status">TAKE 01 · 대기</span><span>촬영 <b id="room-summary-time">00:00:45</b> · OK <b id="room-summary-ok">00:00:35</b></span></div>
    <div class="room-details" id="room-details">
        <div class="room-times">
            <div class="room-time"><span>촬영 경과 · 샘플</span><strong id="room-record-time">00:00:45</strong></div>
            <div class="room-time"><span>OK컷 예상 · 샘플</span><strong id="room-ok-time">00:00:35</strong></div>
        </div>
        <div class="room-note">누적 낭독 <b>00:00:45</b> · 타이머는 작동하지 않습니다.</div>
        <div class="room-actions">
            <button id="room-start" type="button">테이크 시작</button>
            <button id="room-end" type="button" disabled>종료</button>
            <button id="room-reread" type="button" disabled>여기부터 다시 읽기</button>
        </div>
        <div id="room-demo-note" class="room-note" role="status">버튼 동선을 확인하는 더미입니다.</div>
        <div class="room-hint">Space 재생 · ←→ 속도 · ↑↓ 줄 이동 · ESC 닫기</div>
    </div>
</section>`;

function setupDirectorRoom() {
    const room = document.getElementById('control-room');
    if (!room) return;
    const handle = document.getElementById('room-handle');
    const collapse = document.getElementById('room-collapse');
    const storageKey = 'invide.control-room.layout.v1';
    let userPosition = false;
    let layout = { x:Math.max(16, innerWidth - 364), y:24, collapsed:false };
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) { userPosition = true; layout = {x:saved.x, y:saved.y, collapsed:saved.collapsed === true}; }
    } catch (_) { /* Layout persistence is optional. */ }
    function fitRoom() {
        room.classList.toggle('room-collapsed', layout.collapsed);
        document.getElementById('room-details').hidden = layout.collapsed;
        if (!userPosition) layout.x = innerWidth - room.offsetWidth - 24;
        layout.x = Math.max(8, Math.min(layout.x, innerWidth - room.offsetWidth - 8));
        layout.y = Math.max(8, Math.min(layout.y, innerHeight - room.offsetHeight - 8));
        room.style.left = layout.x + 'px';
        room.style.top = layout.y + 'px';
        room.style.right = 'auto';
        collapse.textContent = layout.collapsed ? '＋' : '−';
        collapse.setAttribute('aria-expanded', String(!layout.collapsed));
        collapse.setAttribute('aria-label', layout.collapsed ? '컨트롤룸 펼치기' : '컨트롤룸 접기');
    }
    function saveLayout() {
        try { localStorage.setItem(storageKey, JSON.stringify(layout)); } catch (_) {}
    }
    collapse.addEventListener('click', () => { layout.collapsed = !layout.collapsed; fitRoom(); saveLayout(); });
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
    let take = 0;
    let running = false;
    const status = document.getElementById('room-take-status');
    const note = document.getElementById('room-demo-note');
    const start = document.getElementById('room-start');
    const end = document.getElementById('room-end');
    const reread = document.getElementById('room-reread');
    start.addEventListener('click', () => {
        running = true;
        take += 1;
        status.textContent = 'TAKE ' + String(take).padStart(2, '0') + ' · 시작 미리보기';
        document.getElementById('room-ok-time').textContent = '00:00:35';
        document.getElementById('room-summary-ok').textContent = '00:00:35';
        note.textContent = '테이크 시작 더미 · 실제 시간 측정과 저장은 하지 않습니다.';
        start.disabled = true; end.disabled = false; reread.disabled = false;
    });
    reread.addEventListener('click', () => {
        if (!running) return;
        document.getElementById('room-ok-time').textContent = '00:00:20';
        document.getElementById('room-summary-ok').textContent = '00:00:20';
        note.textContent = '재독 더미 · OK컷 35초 → 20초 예시입니다. 대본 위치는 바뀌지 않습니다.';
    });
    end.addEventListener('click', () => {
        running = false;
        status.textContent = 'TAKE ' + String(take).padStart(2, '0') + ' · 종료 미리보기';
        note.textContent = '종료 더미 · 기록은 저장되지 않습니다.';
        start.disabled = false; end.disabled = true; reread.disabled = true;
    });
}
