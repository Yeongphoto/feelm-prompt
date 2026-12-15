(function () {
    const desktop = window.teleprompterDesktop;
    if (!desktop) return;
    const area = document.getElementById('app-updates'); area.hidden = false;
    const dialog = document.getElementById('update-dialog');
    const details = area.querySelector('[data-details]'), label = area.querySelector('span');
    const apply = dialog.querySelector('[data-apply]'), check = dialog.querySelector('[data-action]');
    const current = document.querySelector('.ver').textContent.replace('Editor Ver ', '');
    let localNotes = null, announced = '', notesSignature = '';
    const display = version => version?.split('.').map((part, index) => index === 2 ? part.padStart(3, '0') : part).join('.');
    function appendText(text, tag = 'p', parent = document.getElementById('update-notes')) {
        const node = document.createElement(tag); node.textContent = text; parent.append(node);
    }
    function releaseText(notes) {
        if (Array.isArray(notes)) return notes.map(item => releaseText(item.note || '')).join('\n\n');
        const doc = new DOMParser().parseFromString(String(notes || '').slice(0, 64000), 'text/html');
        doc.querySelectorAll('script,style,iframe,object,img,svg').forEach(node => node.remove());
        doc.querySelectorAll('li,p,h1,h2,h3,h4,br').forEach(node => node.append(doc.createTextNode('\n')));
        return (doc.body.textContent || '').trim();
    }
    function open() { if (!dialog.open) dialog.showModal(); }
    let latest;
    addEventListener('ui-language', () => { if (latest) render(latest, false); });
    function render(state, announce = true) {
        latest = state;
        if (state.currentNotes) localNotes = state.currentNotes;
        const version = display(state.version), newer = version && version !== current;
        const labels = { idle:t('업데이트 자동 확인'), disabled:t('이번 버전 안내'), checking:t('업데이트 확인 중…'), current:t('최신 버전'),
            downloading:t('업데이트 {0}%', Math.round(state.percent || 0)), ready:t('{0} 업데이트 준비됨', version), error:t('업데이트 확인 실패') };
        label.textContent = labels[state.phase] || '';
        document.getElementById('update-title').textContent = newer ? t('새 업데이트가 있습니다') : t('이번 업데이트');
        dialog.querySelector('[data-current]').textContent = t('사용 중 {0}', current);
        dialog.querySelector('[data-arrow]').hidden = !newer;
        dialog.querySelector('[data-new]').hidden = !newer;
        dialog.querySelector('[data-new]').textContent = newer ? t('새 버전 {0}', version) : '';
        const notes = document.getElementById('update-notes');
        document.getElementById('update-summary').textContent = newer
            ? t('달라진 내용을 확인하고, 편한 시점에 업데이트하세요.') : t(localNotes?.summary) || t('이번 버전의 변경 내용을 확인하세요.');
        const signature = JSON.stringify([PromptUI.language, newer, localNotes, state.releaseNotes]);
        if (signature !== notesSignature) {
            notesSignature = signature; notes.replaceChildren();
            if (!newer && localNotes) {
                const list = document.createElement('ul'); notes.append(list);
                localNotes.changes.forEach(item => appendText(t(item), 'li', list));
            } else {
                const text = releaseText(state.releaseNotes);
                if (text) text.split(/\n+/).filter(Boolean).forEach(line => appendText(line.replace(/^\s*#{1,6}\s*|^\s*[-*]\s+/g, '').replace(/\*\*([^*]+)\*\*/g, '$1')));
                else appendText(t('상세 변경 내용이 아직 등록되지 않았습니다.'));
            }
        }
        const downloading = state.phase === 'downloading', ready = state.phase === 'ready';
        dialog.querySelector('.update-progress').hidden = !downloading && !ready;
        const percent = Math.max(0, Math.min(100, Math.round(state.percent || 0)));
        document.getElementById('update-progress').value = percent;
        dialog.querySelector('[data-percent]').textContent = `${percent}%`;
        dialog.querySelector('[data-progress-label]').textContent = ready ? t('다운로드 완료') : t('업데이트 다운로드 중');
        document.getElementById('update-message').textContent = t(state.message) || (ready
            ? t('프로젝트를 저장하고 출력창을 닫은 뒤 적용하세요. 재시작하면 업데이트가 완료됩니다.')
            : downloading ? t('다운로드 중에도 안내 창을 닫고 작업을 계속할 수 있습니다.')
            : state.phase === 'disabled' ? t('자동 업데이트는 Setup으로 설치한 앱에서 사용할 수 있습니다.') : t('작업 중 앱이 자동으로 재시작되지는 않습니다.'));
        apply.hidden = !ready; check.hidden = ready;
        check.disabled = ['disabled','checking','downloading'].includes(state.phase);
        check.textContent = state.phase === 'checking' ? t('확인 중…') : state.phase === 'downloading' ? t('다운로드 중…') : t('새 버전 확인');
        if (announce && ready && announced !== version && document.hasFocus() && !childWindows.some(win => !win.closed)) { announced = version; open(); }
    }
    desktop.onUpdate(render);
    desktop.updateState().then(render);
    details.addEventListener('click', open);
    dialog.querySelectorAll('[data-dismiss]').forEach(button => button.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('keydown', event => event.stopPropagation());
    check.addEventListener('click', async () => { check.blur(); render(await desktop.checkUpdate()); });
    apply.addEventListener('click', () => { apply.blur(); desktop.installUpdate(); });
})();
