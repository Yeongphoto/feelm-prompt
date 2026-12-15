const directorRoomStyles = `
.room-record-dot { display:inline-block; width:6px; height:6px; border-radius:50%; background:#81909d; margin-right:5px; vertical-align:middle; }
.room-recording .room-record-dot { background:#ff6f82; box-shadow:0 0 0 3px #ff6f8215; }
.room-take-off .room-record-dot { display:none; }
.room-current.room-current-status { position:relative; }
.room-current-top { display:flex; align-items:center; gap:6px; }
.room-take-rows { scrollbar-width:thin; scrollbar-color:#586a79 transparent; }
#room-compact-state { position:absolute; top:calc(50% + 10px); color:#aab7c3; font:10px/12px "Malgun Gothic",sans-serif; }
.room-recording #room-compact-state { color:#ffb1bd; }
#room-time-label { cursor:help; }
.room-take-off .room-reading, .room-take-off .room-current, .room-take-off #room-collapse, .room-take-off .room-details { display:none !important; }
.room-take-off .room-summary { flex:1; }
.playback-controller.room-take-off { width:600px; }
.room-take-off .room-header { grid-template-columns:20px minmax(230px,1fr) 214px; }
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
.script-stamp { position:absolute; box-sizing:border-box; min-width:34px; height:22px; padding:0 7px; display:flex; align-items:center; justify-content:center; border:0; border-left:2px solid currentColor; border-radius:0 4px 4px 0; background:#102127e6; color:#7edce8; font:600 11px/1 Consolas,monospace; letter-spacing:.2px; transform:translateY(-50%); }
.script-stamp.is-replacement { background:#30191ee6; color:#ff7d8d; }
.script-stamp.is-excluded { background:#1c2024cc; color:#7e8993; }
.script-stamp.is-edit { background:#2c2419e6; color:#dcb477; }
.script-stamp.is-cutpoint, .script-stamp.is-cutpoint.is-excluded { background:#30191ee6; color:#ff7d8d; }
.script-stamp.is-cutpoint.is-past-end { background:#1c2024cc; color:#7e8993; }
.script-stamp { max-width:72px; white-space:nowrap; overflow:hidden; pointer-events:auto; cursor:help; }
.script-stamp[hidden] { display:none; }
.timeline-markers { position:absolute; inset:0; }
.timeline-marker { position:absolute; left:-4px; width:12px; height:3px; background:#ff5969; transform:translateY(-50%); }
.timeline-marker.is-excluded { background:#65727e; }
.timeline-marker.is-end.is-past-end { background:#65727e; }
.timeline-marker.is-edit { background:#e6b568; }
.playback-controller { width:1000px; padding:12px; }
.room-header { display:grid; grid-template-columns:20px minmax(400px,1fr) 214px 82px 38px; gap:12px; min-height:48px; cursor:default; overflow-x:auto; scrollbar-width:thin; }
.room-grip { width:20px; height:38px; display:flex; align-items:center; justify-content:center; cursor:grab; touch-action:none; color:#70808e; border-radius:5px; }
.room-grip:hover { color:#c5d3de; background:#ffffff08; }
.room-grip:active { cursor:grabbing; }
.room-grip::before { content:''; width:10px; height:18px; background:radial-gradient(circle,currentColor 1.5px,transparent 1.8px) 0 0/5px 6px; }
.room-summary { justify-content:center; gap:8px; flex-wrap:nowrap; }
.playback-main { padding:0; gap:8px; }
.room-current { display:flex; align-items:center; justify-content:center; gap:8px; min-width:0; height:38px; border-left:1px solid #38414b; color:#7edce8; font:600 16px/1 Consolas,monospace; font-variant-numeric:tabular-nums; white-space:nowrap; }
.room-current small { color:#dcb477; font-size:12px; }
.room-take-list { margin-top:14px; border:1px solid #35404b; border-radius:8px; overflow:hidden; }
.room-list-heading { display:flex; align-items:center; justify-content:space-between; padding:9px 12px; color:#c4cfd9; font-size:12px; }
.room-list-heading small { color:#8b99a8; font-size:11px; }
.room-take-columns, .room-take-row { display:grid; grid-template-columns:56px minmax(0,1fr) 70px; align-items:center; gap:12px; padding:8px 12px; }
.room-take-columns { border-top:1px solid #35404b; color:#7f8e9c; font-size:10px; }
.room-take-rows { list-style:none; padding:0; margin:0; max-height:180px; overflow:auto; }
.room-take-row { border-top:1px solid #ffffff08; font-size:12px; }
.room-take-row strong { color:#ff7d8d; font:600 13px/18px Consolas,monospace; }
.room-take-time { color:#c4cfd9; font:12px/18px Consolas,monospace; }
.room-take-row small { color:#93a2af; font-size:11px; text-align:right; }
.room-take-row.is-excluded strong { color:#7e8993; }
.room-list-empty { padding:12px; color:#8b99a8; font-size:11px; }
.room-list-tabs { display:flex; gap:4px; padding:6px; border-bottom:1px solid #35404b; }
.room-list-tabs button { height:30px; border:0; background:transparent; color:#93a2af; font-size:12px; }
.room-list-tabs button[aria-selected="true"] { background:#26323d; color:#edf1f5; }
.room-list-panel[hidden] { display:none; }
.room-log-row { display:grid; grid-template-columns:140px minmax(0,1fr) 70px; gap:12px; align-items:center; padding:9px 12px; border-top:1px solid #ffffff08; font-size:11px; color:#93a2af; }
.room-log-row strong { color:#bcc8d3; font-weight:500; }
.room-log-row small { text-align:right; }
.room-state { margin:12px 0 8px; }
.room-summary { container-type:inline-size; }
.room-summary b { font-size:clamp(24px, 7.3cqw, 40px); }
.room-actions button { white-space:normal; height:auto; min-height:36px; line-height:1.3; }
.room-take-columns, .room-take-row { grid-template-columns:70px minmax(0,1fr) 114px; }
.script-stamp { max-width:112px; }
`;

const directorRoomMarkup = `
<section id="control-room" class="playback-controller" aria-label="감독 컨트롤룸">
    <div class="room-header">
        <div class="room-grip" id="room-handle" title="컨트롤룸 이동" aria-label="컨트롤룸 이동"></div>
        <div class="room-summary" aria-label="기록 및 채택 낭독 시간"><span><span id="room-time-label" title="기록 시작부터 종료까지의 경과 시간 · 일시정지 중에도 계속 흐릅니다."><i class="room-record-dot" aria-hidden="true"></i>기록</span> <b id="room-summary-time">00:00:00</b></span><span class="room-reading" title="채택한 낭독 시간 · 재독 구간 교체 시 감산">(낭독 <b id="room-summary-ok">00:00:00</b>)</span></div>
    <div class="playback-main">
        <button id="playbackToggle" type="button" data-command="toggle" aria-label="재생" title="Space"><span class="control-icon icon-play" aria-hidden="true"></span></button>
        <button type="button" data-command="speedDown" aria-label="속도 낮추기" title="← 속도 낮추기"><span class="control-icon icon-minus" aria-hidden="true"></span></button>
        <span id="playbackStatus" role="status" aria-live="polite"><strong id="playbackSpeed">2.0</strong></span>
        <button type="button" data-command="speedUp" aria-label="속도 높이기" title="→ 속도 높이기"><span class="control-icon icon-plus" aria-hidden="true"></span></button>
    </div>
        <div class="room-current room-current-status" aria-label="현재 스탬프 및 기록 상태" title="현재 낭독 구간과 최근 수정"><div class="room-current-top"><span id="room-current-t">T0</span><small id="room-current-e"></small></div><small id="room-compact-state" role="status">대기</small></div>
        <button id="room-collapse" type="button" aria-expanded="false" aria-controls="room-details" aria-label="컨트롤룸 펼치기"><span class="control-icon icon-plus" aria-hidden="true"></span></button>
    </div>
    <div class="room-details" id="room-details">
        <div class="room-state"><span id="room-take-status" role="status">TAKE 00 · 대기</span></div>
        <div class="room-note">OK컷 예상 <b id="room-ok-estimate">00:00:00</b> · 역재생은 낭독에서 제외</div>
        <div class="room-note">원본 누적 <b id="room-original-time">00:00:00</b> · 최근 감산 <b id="room-deduction">−00:00:00.000</b></div>
        <div class="room-actions">
            <button id="room-start" type="button">기록 시작</button>
            <button id="room-end" type="button" title="재생을 멈추고 현재 기록을 보관합니다. 다음 재생에서 새 기록을 시작합니다." disabled>기록 마침</button>
            <button id="room-export" type="button" disabled>기록 내보내기</button>
            <button id="room-undo" type="button" disabled>구간 교체 되돌리기</button>
            <button id="room-reset" type="button" title="이전 기록 보관 · 시간과 테이크 초기화 · 대본과 위치 유지">새 세션 · 이전 기록 보관</button>
        </div>
        <div id="room-demo-note" class="room-note" role="status">Space로 재생과 기록을 시작하세요.</div>
        <div class="room-hint">Space 재생 · ←→ 속도 · ↑↓ 줄 이동 · ESC 출력 닫기 / 현재 기록 종료</div>
        <section class="room-take-list" aria-label="기록 상세 목록">
            <div class="room-list-tabs" role="tablist" aria-label="목록 선택">
                <button id="room-takes-tab" type="button" role="tab" aria-selected="true" aria-controls="room-takes-panel">T 구간 목록</button>
                <button id="room-log-tab" type="button" role="tab" aria-selected="false" aria-controls="room-log-panel">기록 로그</button>
            </div>
            <div id="room-takes-panel" class="room-list-panel" role="tabpanel" aria-labelledby="room-takes-tab">
                <div class="room-list-heading"><span>현재 기록 구간</span><small id="room-take-count">0개</small></div>
                <div class="room-take-columns" aria-hidden="true"><span>구간</span><span>시작 → 끝 · 기록 경과</span><span>상태</span></div>
                <ol id="room-take-rows" class="room-take-rows"><li class="room-list-empty">재생을 시작하면 T1부터 기록됩니다.</li></ol>
            </div>
            <div id="room-log-panel" class="room-list-panel" role="tabpanel" aria-labelledby="room-log-tab" hidden>
                <div class="room-list-heading"><span>최근 보관 기록</span><small>최근 3개 · 전체 기록은 JSON 내보내기</small></div>
                <ul id="room-log-rows" class="room-take-rows"><li class="room-list-empty">보관 기록 없음</li></ul>
            </div>
        </section>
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
    room.classList.toggle('room-take-off',!takeEnabled);
    function timeLabels() {
        if (takeEnabled) return;
        room.querySelector('.room-summary').setAttribute('aria-label',t('경과 시간'));
        document.getElementById('room-time-label').textContent=t('경과');
        document.getElementById('room-time-label').title=t('첫 재생부터 출력 종료까지 · 일시정지 중에도 흐르며 다음 START에서 초기화됩니다.');
    }
    timeLabels();
    const handle = document.getElementById('room-handle');
    const collapse = document.getElementById('room-collapse');
    const details = document.getElementById('room-details');
    let transition = null;
    let fade = null;
    room.addEventListener('pointerdown', event => {
        if (event.button === 0 && event.target.closest('button')) event.preventDefault();
    });
    room.addEventListener('click', event => event.target.closest('button')?.blur());
    const storageKey = 'invide.control-room.layout.v2';
    let userPosition = false;
    let layout = { x:Math.max(16, innerWidth - 1024), y:24, collapsed:true };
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
        const summary = room.querySelector('.room-header');
        const anchorHeight = summary.offsetTop + summary.offsetHeight + 12;
        layout.y = Math.max(8, Math.min(layout.y, innerHeight - anchorHeight - 8));
        room.style.maxHeight = Math.max(anchorHeight, innerHeight - layout.y - 8) + 'px';
        room.style.left = layout.x + 'px';
        room.style.top = layout.y + 'px';
        room.style.right = 'auto';
        collapse.querySelector('.control-icon').className = 'control-icon ' + (layout.collapsed ? 'icon-plus' : 'icon-minus');
        collapse.setAttribute('aria-expanded', String(!layout.collapsed));
        collapse.setAttribute('aria-label', layout.collapsed ? t('컨트롤룸 펼치기') : t('컨트롤룸 접기'));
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

    function switchListTab(log) {
        document.getElementById('room-takes-tab').setAttribute('aria-selected',String(!log));
        document.getElementById('room-log-tab').setAttribute('aria-selected',String(log));
        document.getElementById('room-takes-panel').hidden=log;
        document.getElementById('room-log-panel').hidden=!log;
        fitRoom();
    }
    document.getElementById('room-takes-tab').addEventListener('click',()=>switchListTab(false));
    document.getElementById('room-log-tab').addEventListener('click',()=>switchListTab(true));
    const send = cmd => { if (window.opener) window.opener.postMessage({cmd}, '*'); };
    const format = ms => {
        const seconds = Math.floor(Math.max(0, ms) / 1000);
        return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    };
    const stampTime = point => point ? format(point.atMs)+'.'+String(Math.round(point.atMs)%1000).padStart(3,'0') : '—';
    let markerListKey = '';
    let logListKey = '';
    let roomLayoutKey = '';
    // The recorder retains its original strings for stored records and JSON exports.
    function noticeText(notice) {
        const match = /^([TE]\d+ )(.+)$/.exec(notice);
        return match ? match[1] + t(match[2]) : t(notice);
    }
    let lastState;
    function renderTake(state) {
        lastState = state;
        if (state.takeEnabled === false) {
            document.getElementById('room-summary-time').textContent = format(state.durationMs);
            return;
        }
        const currentT = (state.markers || []).filter(m=>m.kind==='take'&&m.accepted!==false).at(-1);
        const currentE = (state.markers || []).filter(m=>m.kind==='edit').at(-1);
        document.getElementById('room-current-t').textContent = currentT?.id || 'T0';
        const recordStatus = state.recording ? t('기록 중') : state.resumable ? t('이어가기') : state.number ? t('종료') : t('대기');
        document.getElementById('room-compact-state').textContent=recordStatus;
        room.querySelector('.room-current').title=t('세션')+' '+state.sessionId+' · TAKE '+state.number+' · '+recordStatus;
        document.getElementById('room-current-e').textContent = currentE?.id || '';
        const nextListKey = JSON.stringify([state.sessionId,state.number,state.recording,playing,state.markers]);
        if (nextListKey!==markerListKey) {
            markerListKey=nextListKey;
            const list=document.getElementById('room-take-rows');const scroll=list.scrollTop;
            list.replaceChildren();
            const passes=(state.markers||[]).filter(m=>m.kind==='take').slice().reverse();
            document.getElementById('room-take-count').textContent=t('{0}개', passes.length);
            if (!passes.length) {const empty=document.createElement('li');empty.className='room-list-empty';empty.textContent=t('재생을 시작하면 T1부터 기록됩니다.');list.append(empty);}
            passes.forEach(pass=>{
                const row=document.createElement('li');row.className='room-take-row'+(pass.accepted===false?' is-excluded':'');row.dataset.takeId=pass.id;
                const label=document.createElement('strong');label.textContent=pass.id;
                const times=document.createElement('span');times.className='room-take-time';times.textContent=stampTime(pass.start)+' → '+stampTime(pass.stop);
                const status=document.createElement('small');status.textContent=pass.accepted===false?t('교체됨'):!pass.start?t('시작 미확인'):pass.stop?.estimated?t('끝 위치 추정'):pass.stop?t('종료'):state.recording&&playing&&speed>0?t('낭독 중'):t('끝 미확인');
                row.append(label,times,status);list.append(row);
            });
            list.scrollTop=scroll;
        }
        document.getElementById('room-take-status').textContent = t('세션')+' ' + String(state.sessionId).padStart(2,'0') + ' · TAKE ' + String(state.number).padStart(2, '0') + ' · '+recordStatus;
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
        document.getElementById('room-start').textContent=state.resumable?t('저장한 기록 이어가기'):state.number?t('새 기록 시작'):t('기록 시작');
        document.getElementById('room-end').disabled = !state.recording;
        document.getElementById('room-export').disabled = !state.hasRecords;
        document.getElementById('room-demo-note').textContent = t(state.storageError) || (!state.recording
            ? state.resumable ? t('Space 또는 ▶를 누르면 저장한 시간부터 이어갑니다.') : state.number ? t('기록을 마쳤습니다. Space 또는 ▶로 새 기록을 시작합니다. 이전 기록은 보관됩니다.') : t('Space 또는 ▶로 재생과 기록을 함께 시작합니다.')
            : playing && speed>0 && !state.positionKnown ? t('중앙 가이드의 텍스트 위치를 확인할 수 없습니다. 시간은 기록되며 이 위치의 자동 감산은 보류됩니다.')
            : noticeText(state.notice) || t('일시정지 중에도 기록 시간은 계속 흐릅니다. 끝내려면 기록 마침을 누르세요.'));
        const nextLogKey=JSON.stringify(state.history);
        if(nextLogKey!==logListKey) {
            logListKey=nextLogKey;
            const logs=document.getElementById('room-log-rows');logs.replaceChildren();
            if(!state.history.length) {const empty=document.createElement('li');empty.className='room-list-empty';empty.textContent=t('보관 기록 없음');logs.append(empty);}
            state.history.forEach(take=>{
                const row=document.createElement('li');row.className='room-log-row';
                const label=document.createElement('strong');label.textContent=t('세션')+' '+take.sessionId+' · TAKE '+String(take.number).padStart(2,'0');
                const times=document.createElement('span');times.className='room-take-time';times.textContent=t('기록')+' '+format(take.durationMs)+' · '+t('낭독')+' '+format(take.okMs);
                const status=document.createElement('small');status.textContent=take.status==='interrupted'?t('중단'):t('종료');
                row.append(label,times,status);logs.append(row);
            });
        }
        const nextLayoutKey = markerListKey + logListKey + document.getElementById('room-demo-note').textContent;
        if (nextLayoutKey !== roomLayoutKey) {roomLayoutKey=nextLayoutKey;fitRoom();}
    }
    document.getElementById('room-start').addEventListener('click', () => send('takeStart'));
    document.getElementById('room-end').addEventListener('click', () => send('takeEnd'));
    document.getElementById('room-reset').addEventListener('click', () => send('takeReset'));
    document.getElementById('room-export').addEventListener('click', () => send('takeExport'));
    document.getElementById('room-undo').addEventListener('click', () => send('takeUndo'));
    addEventListener('message', event => {
        if (event.source === window.opener && event.data?.cmd === 'takeState') renderTake(event.data.val);
    });
    addEventListener('ui-language', () => {
        markerListKey = logListKey = '';
        timeLabels();
        if (lastState) renderTake(lastState);
        fitRoom();
    });
    send('takeStateRequest');
}
