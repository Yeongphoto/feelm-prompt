(function () {
    const desktop = window.teleprompterDesktop;
    if (!desktop) return;
    const area = document.getElementById('app-updates'); area.hidden = false;
    const label = area.querySelector('span'), check = area.querySelector('[data-check]'), install = area.querySelector('[data-install]');
    function render(state) {
        const version = state.version?.split('.').map((part, index) => index === 2 ? part.padStart(3, '0') : part).join('.');
        const labels = { idle: '업데이트 자동 확인', disabled: '자동 업데이트: 설치형 앱 지원', checking: '업데이트 확인 중…',
            current: '최신 버전', downloading: `업데이트 ${state.percent || 0}%`, ready: `${version} 업데이트 준비됨`, error: '업데이트 확인 실패' };
        label.textContent = state.message || labels[state.phase] || '';
        check.disabled = ['disabled', 'checking', 'downloading', 'ready'].includes(state.phase);
        install.hidden = state.phase !== 'ready';
    }
    desktop.onUpdate(render);
    desktop.updateState().then(render);
    check.addEventListener('click', () => { check.blur(); desktop.checkUpdate().then(render); });
    install.addEventListener('click', () => { install.blur(); desktop.installUpdate(); });
})();
