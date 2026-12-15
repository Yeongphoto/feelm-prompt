function createViewerDisplay() {
    const get = id => document.getElementById(id);
    const root = get('viewer'), output = get('output');
    const tools = get('tools'), button = get('fullscreen'), hint = get('app-hint');
    const launchedAsApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
        || matchMedia('(display-mode: fullscreen)').matches;
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent)
        || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const appHelp = () => t(apple
        ? 'Safari에서 공유 → 홈 화면에 추가 → 웹 앱으로 열기를 선택하세요.'
        : '브라우저 메뉴에서 홈 화면에 추가를 확인하세요. 지원 여부는 기기와 브라우저에 따라 다릅니다.');
    const full = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const supported = () => (root.requestFullscreen && document.fullscreenEnabled !== false)
        || (root.webkitRequestFullscreen && document.webkitFullscreenEnabled !== false);
    let timer, pending = false, waiting = false;

    function hide() {
        clearTimeout(timer);
        tools.hidden = true;
    }
    function show(message = '') {
        hide();
        if (launchedAsApp) return;
        tools.hidden = false;
        button.hidden = !!message;
        button.querySelector('span').textContent = t(full() ? '전체 화면 종료' : '전체 화면으로 보기');
        hint.textContent = message;
        hint.hidden = !message;
        if (!output.hidden || full()) timer = setTimeout(hide, message ? 5000 : 2400);
    }
    function refresh() {
        hide();
        if (waiting && !launchedAsApp && !full()) show(supported() ? '' : appHelp());
    }
    function changed() {
        pending = false;
        refresh();
    }
    function denied() {
        pending = false;
        show(t('전체 화면을 열 수 없습니다.') + ' ' + appHelp());
    }
    async function toggle() {
        if (pending || launchedAsApp) return;
        pending = true;
        hide();
        try {
            if (full()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
            else if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
            else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
            else denied();
        } catch { denied(); }
        finally { pending = false; }
    }
    function tap() {
        if (launchedAsApp) return;
        if (full()) { if (tools.hidden) show(); else hide(); }
        else if (supported()) toggle();
        else show(appHelp());
    }
    document.addEventListener('fullscreenchange', changed);
    document.addEventListener('webkitfullscreenchange', changed);
    document.addEventListener('fullscreenerror', denied);
    document.addEventListener('webkitfullscreenerror', denied);
    addEventListener('ui-language', refresh);
    button.onclick = toggle;
    output.onclick = tap;
    get('standby').onclick = () => { if (waiting) tap(); };
    return {
        standby(ready) { waiting = ready; refresh(); },
        reading() { waiting = false; hide(); }
    };
}
