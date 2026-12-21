(function () {
    const format = window.InvideProject;
    const desktop = window.teleprompterDesktop;
    const input = document.getElementById('scriptInput');
    const nameLabel = document.getElementById('project-name');
    const statusLabel = document.getElementById('project-status');
    const buttons = ['project-save', 'project-save-as', 'project-open'].map(id => document.getElementById(id));
    const newButton = document.getElementById('project-new');
    let name = t('제목 없음.prt');
    let createdAt = new Date().toISOString();
    let fileHandle = null;
    let savedSignature = null;
    let downloadSignature = null;
    let hasFilename = false;
    let busy = false;
    let error = '';
    let statusTimer;

    function setFilename(filename, path = filename) {
        name = filename;
        nameLabel.textContent = filename;
        nameLabel.title = path;
    }

    function caretAtOffset(offset) {
        const walker = document.createTreeWalker(input, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
            if (offset <= node.length) {
                const path = [];
                for (let item = node; item !== input; item = item.parentNode) path.unshift([...item.parentNode.childNodes].indexOf(item));
                return { path, offset };
            }
            offset -= node.length;
        }
        return null;
    }
    function buildProject() {
        const records = JSON.parse(JSON.stringify(takeRecorder.exportData()));
        const caret = latestTakePoint && latestTakePoint.hash === textFingerprint(input.textContent)
            ? caretAtOffset(latestTakePoint.offset) : currentCaret;
        // Saving during playback records a stop at the checkpoint without stopping live playback.
        const active = records.takes.at(-1);
        if (active?.status === 'recording' && playbackState.playing && playbackState.speed > 0) {
            const pass = active.markers.filter(m => m.kind === 'take').at(-1);
            const sample = active.segments.at(-1)?.samples.at(-1);
            if (pass && sample && !pass.stop) {
                pass.stop = { ...sample, atMs: active.durationMs };
                pass.stops = [pass.stop];
            }
        }
        return {
            kind: format.KIND, formatVersion: format.VERSION,
            productVersion: document.querySelector('.ver').textContent.replace('Editor Ver ', ''),
            createdAt, savedAt: new Date().toISOString(),
            script: { html: input.innerHTML },
            settings: {
                takeEnabled: takeRecordingEnabled,
                align: currentAlign, size: Number(document.getElementById('globalSize').value),
                lineHeight: Number(document.getElementById('globalHeight').value),
                margin: Number(document.getElementById('globalMargin').value), speed: playbackState.speed,
                monitors: [1, 2, 3].map(id => ({ id, enabled: document.getElementById('useMon' + id).checked,
                    mirrorX: document.getElementById('m' + id + 'X').checked, flipY: document.getElementById('m' + id + 'Y').checked }))
            },
            view: { editorRatio: Math.max(0, Math.min(1, currentEditorRatio)), caret }, records
        };
    }
    function signature(project = buildProject()) {
        const { exportedAt, ...records } = project.records;
        return JSON.stringify([project.script, project.settings, project.view, records]);
    }
    // A fresh default document is not an unsaved edit until the user changes it.
    let initialSignature = signature();
    function isDirty() { return signature() !== (savedSignature ?? initialSignature); }
    // Coalesce typing, selection changes and slider drags. Save/close guards still
    // compare the live project synchronously, independently of this status label.
    function queueStatus() {
        clearTimeout(statusTimer);
        statusTimer = setTimeout(refreshStatus, 180);
    }
    function refreshStatus() {
        clearTimeout(statusTimer);
        if (busy || error) return;
        const currentSignature = signature();
        const dirty = currentSignature !== (savedSignature ?? initialSignature);
        statusLabel.dataset.state = dirty ? 'dirty' : 'saved';
        statusLabel.textContent = t(downloadSignature !== null && currentSignature === downloadSignature
            ? '다운로드 요청됨 · 파일 확인' : dirty ? '저장하지 않은 변경사항' : savedSignature === null ? '저장 전' : '저장됨');
        const product = document.documentElement.dataset.edition === 'beta' ? 'FEELM PROMPT BETA' : 'FEELM PROMPT';
        document.title = product + ' ' + document.querySelector('.ver').textContent.replace('Editor Ver ', '') + ' — ' + name + (dirty ? ' *' : '');
    }
    let busyLabel = '';
    addEventListener('ui-language', () => {
        if (!hasFilename) setFilename(t('제목 없음.prt'));
        if (busy || error) statusLabel.textContent = t(error || busyLabel);
        else refreshStatus();
    });
    function setBusy(value, label = '') {
        busy = value;
        buttons.forEach(button => button.disabled = value);
        newButton.disabled = value;
        if (value) { error = ''; statusLabel.dataset.state = 'busy'; busyLabel = label; statusLabel.textContent = t(label); }
        else refreshStatus();
    }
    function reportError(cause) {
        error = cause.message || '파일 작업을 완료하지 못했습니다.';
        statusLabel.dataset.state = 'error'; statusLabel.textContent = t(error);
    }
    function sanitizeScript(html) {
        const template = document.createElement('template');
        template.innerHTML = html;
        const allowed = new Set(['DIV', 'P', 'BR', 'SPAN', 'B', 'STRONG', 'U', 'I', 'EM', 'S', 'STRIKE', 'FONT', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'BLOCKQUOTE']);
        for (const element of [...template.content.querySelectorAll('*')]) {
            if (element.tagName === 'IMG') {
                const src = element.getAttribute('src') || '';
                if (!window.scriptImages.safeSource(src)) { element.remove(); continue; }
                const alt = element.getAttribute('alt') || '';
                const dimensions = ['width', 'height'].map(key => [key, element.getAttribute(key) || element.style[key]])
                    .filter(([key, value]) => /^\d+(\.\d+)?(px|%)?$/.test(value || ''));
                for (const attribute of [...element.attributes]) element.removeAttribute(attribute.name);
                element.setAttribute('src', src); element.setAttribute('alt', alt);
                dimensions.forEach(([key, value]) => element.style[key] = /^\d+(\.\d+)?$/.test(value) ? value + 'px' : value);
                continue;
            }
            if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'SVG', 'MATH', 'TEMPLATE'].includes(element.tagName)) { element.remove(); continue; }
            if (!allowed.has(element.tagName)) { element.replaceWith(...element.childNodes); continue; }
            const styles = ['color', 'background-color', 'font-weight', 'font-style', 'text-decoration', 'text-align']
                .map(key => [key, element.style.getPropertyValue(key)]).filter(([key, value]) => value && !/url\s*\(|expression\s*\(/i.test(value));
            if (element.tagName === 'FONT' && element.getAttribute('color') && !element.style.color) styles.push(['color', element.getAttribute('color')]);
            for (const attribute of [...element.attributes]) element.removeAttribute(attribute.name);
            styles.forEach(([key, value]) => element.style.setProperty(key, value));
        }
        return template.innerHTML;
    }
    function applyProject(project) {
        format.validate(project);
        window.scriptImages.cancel();
        const html = sanitizeScript(project.script.html);
        const records = JSON.parse(JSON.stringify(project.records));
        records.takes.forEach(take => {
            take.scriptHtml = sanitizeScript(take.scriptHtml);
            take.scriptVersions.forEach(version => version.html = sanitizeScript(version.html));
        });
        closePrompters();
        window.mobileScreen?.stop();
        const editing = document.activeElement === input;
        input.innerHTML = html;
        window.slideMaterials?.clear();
        normalizeScriptFonts();
        savedSelection = null; window.getSelection().removeAllRanges();
        currentCaret = project.view.caret;
        if (currentCaret) {
            let node = input;
            for (const index of currentCaret.path) node = node?.childNodes[index];
            if (!node || currentCaret.offset > (node.nodeType === Node.TEXT_NODE ? node.length : node.childNodes.length)) currentCaret = null;
            // Refocusing an empty selection would reset the project caret to the first
            // character and make an untouched project appear modified.
            else if (editing) window.getSelection().collapse(node, currentCaret.offset);
        }
        if (editing && !currentCaret) input.blur();
        currentEditorRatio = project.view.editorRatio;
        latestTakePoint = null;
        const settings = project.settings;
        setTakeRecordingEnabled(settings.takeEnabled === true);
        document.getElementById('globalSize').value = settings.size;
        document.getElementById('globalHeight').value = settings.lineHeight;
        document.getElementById('globalMargin').value = settings.margin;
        settings.monitors.forEach(monitor => {
            document.getElementById('useMon' + monitor.id).checked = monitor.enabled;
            document.getElementById('m' + monitor.id + 'X').checked = monitor.id === 1 ? false : monitor.mirrorX;
            document.getElementById('m' + monitor.id + 'Y').checked = monitor.id === 1 ? false : monitor.flipY;
        });
        playbackState.playing = false; playbackState.speed = settings.speed;
        takeRecorder = createTakeRecorder({ load: () => records, resumeSavedTake: true,
            save: data => { localStorage.setItem(takeStorageKey, JSON.stringify(data)); } });
        autoTakeArmed = true;
        setAlign(settings.align);
        editorLayout.restore(currentCaret, currentEditorRatio);
        createdAt = typeof project.createdAt === 'string' ? project.createdAt : new Date().toISOString();
        publishTakeState();
    }
    const savePickerTypes = [{ get description() { return t('FEELM PROMPT 프로젝트'); }, accept: { 'application/json': ['.prt'] } }];
    const openPickerTypes = [{ get description() { return t('FEELM PROMPT 프로젝트'); }, accept: { 'application/json': ['.prt','.invide'] } }];
    async function saveProject(saveAs = false) {
        if (busy) return false;
        setBusy(true, '저장 중…');
        try {
            let target = fileHandle;
            if (!desktop && saveAs) target = null;
            if (!desktop && window.showSaveFilePicker && isSecureContext && (saveAs || !target)) {
                target = await window.showSaveFilePicker({ suggestedName: name.replace(/\.invide$/i,'.prt'), types: savePickerTypes });
            }
            let downloadName = name;
            if (!desktop && !target && (saveAs || !hasFilename)) {
                const requested = window.prompt(t('프로젝트 파일 이름'), name.replace(/\.invide$/i,'.prt'));
                if (requested === null) return false;
                downloadName = requested.trim().replace(/[\\/:*?"<>|]/g, '_');
                if (!downloadName) throw new Error('프로젝트 파일 이름을 입력하세요.');
                downloadName = downloadName.replace(/\.invide$/i,'.prt');
                if (!downloadName.toLowerCase().endsWith('.prt')) downloadName += '.prt';
            }
            await window.scriptImages.prepare();
            // Keep stored script revisions embedded too, so later saves never rely on an expired blob URL.
            for (const take of takeRecorder.exportData().takes) {
                take.scriptHtml = await window.scriptImages.embedHtml(take.scriptHtml);
                for (const version of take.scriptVersions) version.html = await window.scriptImages.embedHtml(version.html);
            }
            const project = buildProject();
            const contents = format.stringify(project);
            const checkpoint = signature(project);
            if (desktop) {
                const result = await desktop.saveProject({ contents, saveAs, suggestedName: name });
                if (result.error) throw new Error(result.error);
                if (result.canceled) return false;
                setFilename(result.name, result.path);
            } else if (target) {
                const writable = await target.createWritable();
                try { await writable.write(contents); await writable.close(); }
                catch (cause) { await writable.abort().catch(() => {}); throw cause; }
                fileHandle = target;
                setFilename(target.name);
            } else {
                const blob = new Blob([contents], { type: 'application/json;charset=utf-8' });
                const url = URL.createObjectURL(blob); const link = document.createElement('a');
                link.href = url; link.download = downloadName; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
                fileHandle = null;
                setFilename(downloadName);
                hasFilename = true; downloadSignature = checkpoint;
                // A download request cannot confirm completion; keep the unsaved-change guard.
                return true;
            }
            savedSignature = checkpoint; downloadSignature = null; hasFilename = true;
            return true;
        } catch (cause) { if (cause.name !== 'AbortError') reportError(cause); return false; }
        finally { setBusy(false); buttons.forEach(button => button.blur()); }
    }
    async function chooseFallbackFile() {
        const picker = document.getElementById('project-input');
        return new Promise(resolve => {
            function cleanup() { picker.removeEventListener('change', change); picker.removeEventListener('cancel', cancel); picker.value = ''; }
            function change() { const file = picker.files[0]; cleanup(); resolve(file || null); }
            function cancel() { cleanup(); resolve(null); }
            picker.addEventListener('change', change); picker.addEventListener('cancel', cancel); picker.click();
        });
    }
    async function loadProject() {
        if (busy) return false;
        setBusy(true, '불러오는 중…');
        try {
            let selected;
            if (desktop) {
                selected = await desktop.openProject();
                if (selected.error) throw new Error(selected.error);
                if (selected.canceled) return false;
            } else {
                let handle = null, file;
                if (window.showOpenFilePicker && isSecureContext) {
                    [handle] = await window.showOpenFilePicker({ types: openPickerTypes, multiple: false });
                    file = await handle.getFile();
                } else file = await chooseFallbackFile();
                if (!file) return false;
                if (file.size > format.MAX_BYTES) throw new Error('프로젝트 파일은 50MB 이하만 불러올 수 있습니다.');
                selected = { contents: await file.text(), name: file.name, handle };
            }
            const project = format.parse(selected.contents);
            if (isDirty()) {
                const accepted = desktop ? await desktop.confirmProjectReplace()
                    : window.confirm(t('저장하지 않은 변경사항이 있습니다. 저장하지 않고 선택한 프로젝트를 불러올까요?'));
                if (!accepted) return false;
            }
            applyProject(project);
            if (desktop) await desktop.acceptProjectOpen(selected.token);
            else fileHandle = selected.handle;
            setFilename(selected.name);
            savedSignature = signature(); downloadSignature = null; hasFilename = true;
            return true;
        } catch (cause) { if (cause.name !== 'AbortError') reportError(cause); return false; }
        finally { setBusy(false); buttons.forEach(button => button.blur()); }
    }
    async function newProject() {
        if (busy) return false;
        setBusy(true, '새 프로젝트 준비 중…');
        try {
            if (isDirty()) {
                const accepted = desktop ? await desktop.confirmProjectReplace('new')
                    : window.confirm(t('저장하지 않은 변경사항이 있습니다. 저장하지 않고 새 프로젝트를 만들까요?'));
                if (!accepted) return false;
            }
            const project = buildProject();
            const now = new Date().toISOString();
            project.script = {html:''}; project.view = {editorRatio:0,caret:null};
            project.records = {kind:'teleprompter-elapsed-time',formatVersion:4,exportedAt:now,currentSession:1,
                sessions:[{id:1,startedAt:now,endedAt:null}],takes:[]};
            project.createdAt = now;
            if (desktop) await desktop.newProject();
            applyProject(project);
            takeRecorder.persist(true);
            fileHandle = null; savedSignature = null; downloadSignature = null; hasFilename = false;
            setFilename(t('제목 없음.prt'));
            initialSignature = signature();
            return true;
        } catch (cause) { reportError(cause); return false; }
        finally { setBusy(false); newButton.blur(); }
    }
    newButton.addEventListener('click', newProject);
    buttons[0].addEventListener('click', () => saveProject());
    buttons[1].addEventListener('click', () => saveProject(true));
    buttons[2].addEventListener('click', loadProject);
    document.addEventListener('keydown', event => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
        const key = event.key.toLowerCase();
        if (key !== 's' && key !== 'o') return;
        event.preventDefault(); event.stopImmediatePropagation();
        if (event.repeat) return;
        if (key === 'o') loadProject(); else saveProject(event.shiftKey);
    }, true);
    document.addEventListener('input', () => { error = ''; queueStatus(); });
    document.addEventListener('change', () => { error = ''; refreshStatus(); });
    addEventListener('beforeunload', event => {
        if (takeRecordingEnabled) takeRecorder.persist();
        if (isDirty()) { event.preventDefault(); event.returnValue = ''; }
        else if (takeRecordingEnabled) takeRecorder.end('편집기 종료');
    });
    window.projectFiles = { buildProject, applyProject, saveProject, loadProject, newProject, isDirty, refreshStatus, queueStatus, sanitizeScript };
    setFilename(name);
    refreshStatus();
})();
