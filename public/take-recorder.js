function createTakeRecorder(options = {}) {
    const clock = options.now || (() => performance.now());
    const wall = options.wall || (() => new Date().toISOString());
    const save = options.save || (() => {});
    let takes = options.load ? options.load() : [];
    if (!Array.isArray(takes)) takes = [];
    takes = takes.filter(t => t && Number.isFinite(t.number) && Array.isArray(t.segments) && Array.isArray(t.events));
    for (const take of takes) {
        if (take.status === 'recording') {
            take.status = 'interrupted';
            take.reason = '복구: 마지막 저장 시점에서 중단';
        }
    }
    let active = null;
    let started = 0;
    let segment = null;
    let playback = { playing:false, speed:2 };
    let storageError = '';
    const elapsed = () => active ? Math.max(0, clock() - started) : 0;
    function closeSegment(reason) {
        if (!segment || !active) return;
        segment.outMs = elapsed();
        segment.reason = reason;
        active.readingMs += Math.max(0, segment.outMs - segment.inMs);
        active.segments.push(segment);
        segment = null;
    }
    function openSegment(anchor) {
        if (active && playback.playing && playback.speed > 0 && !segment) {
            segment = {inMs:elapsed(), outMs:null, speed:playback.speed, anchor:anchor || null};
        }
    }
    function snapshot() {
        const last = active || takes.at(-1);
        const durationMs = active ? elapsed() : (last?.durationMs || 0);
        const readingMs = (last?.readingMs || 0) + (active && segment ? Math.max(0, durationMs - segment.inMs) : 0);
        return {
            recording:!!active, number:last?.number || 0, durationMs, readingMs, storageError,
            history:takes.filter(t => t !== active).slice(-3).reverse().map(t => ({number:t.number, durationMs:t.durationMs, readingMs:t.readingMs, status:t.status})),
            hasRecords:takes.length > 0
        };
    }
    function exportData() {
        const state = snapshot();
        const records = takes.map(t => t !== active ? t : ({...t, durationMs:state.durationMs, readingMs:state.readingMs,
            segments:segment ? [...t.segments, {...segment, outMs:state.durationMs, reason:'export-checkpoint'}] : [...t.segments]}));
        return {formatVersion:1, kind:'teleprompter-elapsed-time', exportedAt:wall(), takes:records};
    }
    function persist() {
        if (!takes.length) return;
        try { save(exportData().takes); storageError = ''; }
        catch (_) { storageError = '자동 저장 실패 · JSON으로 기록을 내보내세요.'; }
    }
    function start({html = '', anchor = null} = {}) {
        if (active) return snapshot();
        started = clock();
        active = {id:wall() + '-' + (takes.length + 1), number:Math.max(0, ...takes.map(t => t.number)) + 1,
            startedAt:wall(), endedAt:null, status:'recording', durationMs:0, readingMs:0,
            scriptHtml:html, segments:[], events:[{type:'start', atMs:0}], reason:null};
        takes.push(active);
        openSegment(anchor);
        persist();
        return snapshot();
    }
    function end(reason = '테이크 종료') {
        if (!active) return snapshot();
        closeSegment(reason);
        active.durationMs = elapsed();
        active.endedAt = wall();
        active.status = 'ended';
        active.reason = reason;
        active.events.push({type:'end', atMs:active.durationMs, reason});
        active = null;
        persist();
        return snapshot();
    }
    function setPlayback(next) {
        if (playback.playing === next.playing && playback.speed === next.speed) return;
        closeSegment('재생 상태 변경');
        playback = {...next};
        if (active) active.events.push({type:'playback', atMs:elapsed(), ...playback});
        openSegment();
        persist();
    }
    function mark(type, value) {
        if (!active) return;
        closeSegment(type);
        active.events.push({type, atMs:elapsed(), value});
        openSegment(value?.caret || null);
        persist();
    }
    persist();
    return {start, end, setPlayback, mark, snapshot, persist, exportData};
}
if (typeof module !== 'undefined') module.exports = {createTakeRecorder};
