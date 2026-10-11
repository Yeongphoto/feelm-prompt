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
    function render(state) {
        if (state.currentNotes) localNotes = state.currentNotes;
        const version = display(state.version), newer = version && version !== current;
        const labels = { idle:'업데이트 자동 확인', disabled:'이번 버전 안내', checking:'업데이트 확인 중…', current:'최신 버전',
            downloading:`업데이트 ${Math.round(state.percent || 0)}%`, ready:`${version} 업데이트 준비됨`, error:'업데이트 확인 실패' };
        label.textContent = labels[state.phase] || '';
        document.getElementById('update-title').textContent = newer ? '새 업데이트가 있습니다' : '이번 업데이트';
        dialog.querySelector('[data-current]').textContent = `사용 중 ${current}`;
        dialog.querySelector('[data-arrow]').hidden = !newer;
        dialog.querySelector('[data-new]').hidden = !newer;
        dialog.querySelector('[data-new]').textContent = newer ? `새 버전 ${version}` : '';
        const notes = document.getElementById('update-notes');
        document.getElementById('update-summary').textContent = newer
            ? '달라진 내용을 확인하고, 편한 시점에 업데이트하세요.' : localNotes?.summary || '이번 버전의 변경 내용을 확인하세요.';
        const signature = JSON.stringify([newer, localNotes, state.releaseNotes]);
        if (signature !== notesSignature) {
            notesSignature = signature; notes.replaceChildren();
            if (!newer && localNotes) {
                const list = document.createElement('ul'); notes.append(list);
                localNotes.changes.forEach(item => appendText(item, 'li', list));
            } else {
                const text = releaseText(state.releaseNotes);
                if (text) text.split(/\n+/).filter(Boolean).forEach(line => appendText(line.replace(/^\s*#{1,6}\s*|^\s*[-*]\s+/g, '').replace(/\*\*([^*]+)\*\*/g, '$1')));
                else appendText('상세 변경 내용이 아직 등록되지 않았습니다.');
            }
        }
        const downloading = state.phase === 'downloading', ready = state.phase === 'ready';
        dialog.querySelector('.update-progress').hidden = !downloading && !ready;
        const percent = Math.max(0, Math.min(100, Math.round(state.percent || 0)));
        document.getElementById('update-progress').value = percent;
        dialog.querySelector('[data-percent]').textContent = `${percent}%`;
        dialog.querySelector('[data-progress-label]').textContent = ready ? '다운로드 완료' : '업데이트 다운로드 중';
        document.getElementById('update-message').textContent = state.message || (ready
            ? '프로젝트를 저장하고 출력창을 닫은 뒤 적용하세요. 재시작하면 업데이트가 완료됩니다.'
            : downloading ? '다운로드 중에도 안내 창을 닫고 작업을 계속할 수 있습니다.'
            : state.phase === 'disabled' ? '자동 업데이트는 Setup으로 설치한 앱에서 사용할 수 있습니다.' : '작업 중 앱이 자동으로 재시작되지는 않습니다.');
        apply.hidden = !ready; check.hidden = ready;
        check.disabled = ['disabled','checking','downloading'].includes(state.phase);
        check.textContent = state.phase === 'checking' ? '확인 중…' : state.phase === 'downloading' ? '다운로드 중…' : '새 버전 확인';
        if (ready && announced !== version && document.hasFocus() && !childWindows.some(win => !win.closed)) { announced = version; open(); }
    }
    desktop.onUpdate(render);
    desktop.updateState().then(render);
    details.addEventListener('click', open);
    dialog.querySelectorAll('[data-dismiss]').forEach(button => button.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('keydown', event => event.stopPropagation());
    check.addEventListener('click', async () => { check.blur(); render(await desktop.checkUpdate()); });
    apply.addEventListener('click', () => { apply.blur(); desktop.installUpdate(); });
})();
