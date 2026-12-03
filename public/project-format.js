(function (root) {
    const KIND = 'invide-teleprompter-project';
    const VERSION = 1;
    const MAX_BYTES = 50 * 1024 * 1024;
    function validate(project) {
        const fail = () => { throw new Error('올바른 FEELM PROMPT 프로젝트 파일이 아닙니다.'); };
        const object = value => value && typeof value === 'object' && !Array.isArray(value);
        const number = (value, min, max = Number.MAX_SAFE_INTEGER) => Number.isFinite(value) && value >= min && value <= max;
        const integer = (value, min = 0) => Number.isSafeInteger(value) && value >= min;
        if (!object(project) || project.kind !== KIND) fail();
        if (project.formatVersion !== VERSION) throw new Error('이 프로젝트 파일 버전은 지원하지 않습니다. 앱을 업데이트하세요.');
        if (!object(project.script) || typeof project.script.html !== 'string') fail();
        const s = project.settings;
        if (object(s) && s.takeEnabled !== undefined && typeof s.takeEnabled !== 'boolean') fail();
        if (!object(s) || !['left', 'center', 'right'].includes(s.align)
            || !number(s.size, 50, 200) || !number(s.lineHeight, 0.4, 2)
            || !number(s.margin, 0, 40) || !number(s.speed, -1, 5)
            || !Array.isArray(s.monitors) || s.monitors.length !== 3) fail();
        s.monitors.forEach((m, i) => {
            if (!object(m) || m.id !== i + 1 || ['enabled', 'mirrorX', 'flipY'].some(key => typeof m[key] !== 'boolean')) fail();
        });
        const view = project.view;
        if (!object(view) || !number(view.editorRatio, 0, 1)) fail();
        if (view.caret !== null && (!object(view.caret) || !Array.isArray(view.caret.path)
            || !view.caret.path.every(n => integer(n)) || !integer(view.caret.offset))) fail();
        const r = project.records;
        if (!object(r) || r.kind !== 'teleprompter-elapsed-time' || r.formatVersion !== 4
            || !integer(r.currentSession, 1) || !Array.isArray(r.sessions) || !Array.isArray(r.takes)) fail();
        const sessions = new Set();
        r.sessions.forEach(session => {
            if (!object(session) || !integer(session.id, 1) || sessions.has(session.id)) fail();
            sessions.add(session.id);
        });
        if (!sessions.has(r.currentSession)) fail();
        const ids = new Set();
        const point = p => {
            if (!object(p) || !number(p.offset, 0) || !integer(p.revision, 1)
                || (p.atMs !== undefined && !number(p.atMs, 0))
                || (p.lineOffset !== undefined && !number(p.lineOffset, -Number.MAX_SAFE_INTEGER))) fail();
        };
        let openCount = 0;
        r.takes.forEach((take, index) => {
            if (!object(take) || typeof take.id !== 'string' || ids.has(take.id)
                || !integer(take.number, 1) || !sessions.has(take.sessionId)
                || !['recording', 'ended', 'interrupted'].includes(take.status)
                || !number(take.durationMs, 0) || !number(take.readingMs, 0)
                || typeof take.scriptHtml !== 'string' || !Array.isArray(take.events)
                || !Array.isArray(take.segments) || !Array.isArray(take.markers)
                || !Array.isArray(take.scriptVersions) || !take.scriptVersions.length) fail();
            ids.add(take.id);
            if (take.status === 'recording' && (++openCount > 1 || index !== r.takes.length - 1 || take.sessionId !== r.currentSession)) fail();
            take.scriptVersions.forEach((v, i) => {
                if (!object(v) || v.id !== i + 1 || typeof v.html !== 'string' || typeof v.text !== 'string' || typeof v.hash !== 'string') fail();
            });
            take.events.forEach(e => { if (!object(e) || typeof e.type !== 'string' || !number(e.atMs, 0)) fail(); });
            take.segments.forEach(segment => {
                if (!object(segment) || !number(segment.inMs, 0) || !number(segment.outMs, segment.inMs)
                    || !Array.isArray(segment.samples) || !integer(segment.revision, 1)) fail();
                segment.samples.forEach(point);
            });
            const markerIds = new Set();
            take.markers.forEach(m => {
                if (!object(m) || !['take', 'edit'].includes(m.kind) || typeof m.id !== 'string' || markerIds.has(m.id)) fail();
                markerIds.add(m.id);
                ['start', 'stop', 'anchor'].forEach(key => { if (m[key] != null) point(m[key]); });
                ['starts', 'stops'].forEach(key => {
                    if (m[key] !== undefined) { if (!Array.isArray(m[key])) fail(); m[key].forEach(point); }
                });
                if (m.kind === 'edit' && !m.anchor) fail();
            });
        });
        return project;
    }
    function parse(text) {
        if (typeof text !== 'string' || text.length > MAX_BYTES) throw new Error('프로젝트 파일은 50MB 이하만 불러올 수 있습니다.');
        let project;
        try { project = JSON.parse(text.replace(/^\uFEFF/, '')); }
        catch (_) { throw new Error('파일 내용을 읽을 수 없습니다. FEELM PROMPT 프로젝트 파일을 선택하세요.'); }
        return validate(project);
    }
    function stringify(project) {
        validate(project);
        const text = JSON.stringify(project, null, 2);
        if (new TextEncoder().encode(text).length > MAX_BYTES) throw new Error('프로젝트가 50MB를 초과합니다. 기록을 별도로 내보낸 뒤 새 프로젝트로 저장하세요.');
        return text;
    }
    const api = { KIND, VERSION, MAX_BYTES, validate, parse, stringify };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.InvideProject = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
