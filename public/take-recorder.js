function createTakeRecorder(options = {}) {
    const clock = options.now || (() => performance.now());
    const wall = options.wall || (() => new Date().toISOString());
    const save = options.save || (() => {});
    const loaded = options.load ? options.load() : [];
    let takes = Array.isArray(loaded) ? loaded : loaded?.takes;
    if (!Array.isArray(takes)) takes = [];
    takes = takes.filter(t => t && Number.isFinite(t.number) && Array.isArray(t.segments) && Array.isArray(t.events));
    for (const take of takes) if (!Number.isInteger(take.sessionId) || take.sessionId < 1) take.sessionId = 1;
    // Older local records predate T/E markers and position samples; keep their measured times.
    const plainText = options.plainText || (html => html.replace(/<[^>]*>/g, ''));
    takes.forEach((take, index) => {
        take.id ||= 'legacy-' + take.sessionId + '-' + take.number + '-' + index;
        take.scriptHtml ||= '';
        take.durationMs ||= 0; take.readingMs ||= 0;
        if (!Array.isArray(take.markers)) take.markers = [];
        if (!Array.isArray(take.scriptVersions) || !take.scriptVersions.length) {
            const text = plainText(take.scriptHtml);
            take.scriptVersions = [{id:1,html:take.scriptHtml,text,hash:textFingerprint(text),legacy:true}];
        }
        take.segments.forEach(segment => {
            if (!Array.isArray(segment.samples)) segment.samples = [];
            if (!Number.isInteger(segment.revision)) segment.revision = 1;
        });
    });
    let sessionId = Number.isInteger(loaded?.currentSession) && loaded.currentSession > 0 ? loaded.currentSession : Math.max(1,...takes.map(t=>t.sessionId));
    let sessions = Array.isArray(loaded?.sessions) ? loaded.sessions.filter(s=>s && Number.isInteger(s.id) && s.id>0) : [];
    for (const id of new Set(takes.map(t=>t.sessionId))) {
        if (!sessions.some(s=>s.id===id)) sessions.push({id,startedAt:takes.find(t=>t.sessionId===id).startedAt || wall(),endedAt:id===sessionId?null:wall(),legacy:true});
    }
    if (!sessions.some(s=>s.id===sessionId)) sessions.push({id:sessionId,startedAt:wall(),endedAt:null});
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
    let position = null;
    let lastPosition = null;
    let pending = null;
    let undo = null;
    let notice = '';
    let passId = null;
    let editId = null;
    const lastSavedTake = takes.filter(t=>t.sessionId===sessionId).at(-1);
    let savedTake = options.resumeSavedTake && lastSavedTake?.status==='interrupted' && lastSavedTake.reason==='복구: 마지막 저장 시점에서 중단' ? lastSavedTake : null;
    const elapsed = () => active ? Math.max(0, clock() - started) : 0;
    function closeSegment(reason) {
        if (!segment || !active) return;
        segment.outMs = elapsed();
        segment.reason = reason;
        if (position) segment.samples.push({...position, atMs:segment.outMs});
        active.readingMs += Math.max(0, segment.outMs - segment.inMs);
        active.segments.push(segment);
        segment = null;
    }
    function openSegment(anchor) {
        if (active && playback.playing && playback.speed > 0 && !segment) {
            segment = {inMs:elapsed(), outMs:null, speed:playback.speed, anchor:anchor || null,
                accepted:true, revision:active.scriptVersions.at(-1).id, samples:[]};
            if (position) segment.samples.push({...position, atMs:segment.inMs});
        }
    }
    function snapshot() {
        const last = active || takes.filter(t=>t.sessionId===sessionId).at(-1);
        const durationMs = active ? elapsed() : (last?.durationMs || 0);
        const readingMs = (last?.readingMs || 0) + (active && segment ? Math.max(0, durationMs - segment.inMs) : 0);
        return {
            recording:!!active, resumable:!!savedTake, sessionId, number:last?.number || 0, durationMs, readingMs, storageError,
            okMs:(last?.segments || []).filter(s => s.accepted !== false).reduce((sum,s) => sum + Math.max(0,s.outMs-s.inMs),0) + (segment ? Math.max(0,durationMs-segment.inMs) : 0),
            pending, canUndo:!!(active && undo), notice, positionKnown:!!position,
            markers:last?.markers || [],
            scriptHash:last?.scriptVersions?.at(-1)?.hash,
            lastDeductionMs:(last?.events || []).findLast(e=>e.type==='reread-confirm' || e.type==='reread-undo')?.removedMs || 0,
            history:takes.filter(t => t !== active).slice(-3).reverse().map(t => ({sessionId:t.sessionId,number:t.number, durationMs:t.durationMs, readingMs:t.readingMs, okMs:t.segments.filter(s=>s.accepted!==false).reduce((sum,s)=>sum+Math.max(0,s.outMs-s.inMs),0), status:t.status})),
            hasRecords:takes.length > 0
        };
    }
    function exportData() {
        const state = snapshot();
        const records = takes.map(t => t !== active ? t : ({...t, durationMs:state.durationMs, readingMs:state.readingMs,
            segments:segment ? [...t.segments, {...segment, outMs:state.durationMs, reason:'export-checkpoint'}] : [...t.segments]}));
        records.forEach(t => { t.okMs = t.segments.filter(s => s.accepted !== false).reduce((sum,s) => sum+Math.max(0,s.outMs-s.inMs),0); });
        return {formatVersion:4, kind:'teleprompter-elapsed-time', exportedAt:wall(), currentSession:sessionId, sessions, takes:records};
    }
    function persist(force = false) {
        if (!force && !takes.length && sessions.length === 1) return;
        try { save(exportData()); storageError = ''; }
        catch (_) { storageError = '자동 저장 실패 · JSON으로 기록을 내보내세요.'; }
    }
    function start({html = '', text = '', anchor = null} = {}) {
        if (active) return snapshot();
        savedTake = null;
        started = clock();
        active = {id:wall() + '-' + (takes.length + 1), sessionId, number:Math.max(0, ...takes.filter(t=>t.sessionId===sessionId).map(t => t.number)) + 1,
            startedAt:wall(), endedAt:null, status:'recording', durationMs:0, readingMs:0,
            scriptHtml:html, scriptVersions:[{id:1,html,text,hash:textFingerprint(text)}], markers:[], segments:[], events:[{type:'start', atMs:0}], reason:null};
        position = null; pending = null; undo = null; notice = '';
        lastPosition = null;
        passId = null;
        editId = null;
        takes.push(active);
        openSegment(anchor);
        persist();
        return snapshot();
    }
    function resumeSavedTake() {
        if (!savedTake || active) return false;
        active = savedTake; savedTake = null;
        started = clock() - active.durationMs;
        active.status = 'recording'; active.endedAt = null; active.reason = null;
        passId = active.markers.filter(m=>m.kind==='take').at(-1)?.id || null;
        // The saved checkpoint closes the reading interval. Resume with fresh position samples.
        position = null; lastPosition = null; pending = null; undo = null; editId = null;
        active.events.push({type:'project-resume',atMs:elapsed()});
        notice = '프로젝트 기록 이어가기 · 파일을 닫아 둔 시간은 누적하지 않습니다.';
        persist(); return true;
    }
    function stampStart() {
        if (!active || !position) return false;
        let pass = active.markers.find(m=>m.id===passId);
        if (!pass) {
            pass = {id:'T'+(active.markers.filter(m=>m.kind==='take').length+1),kind:'take',accepted:true};
            active.markers.push(pass); passId = pass.id;
        }
        if (pass.start) return false;
        if (!pass.starts) pass.starts = pass.start ? [{...pass.start}] : [];
        const point = {...position,atMs:elapsed()};
        if (!pass.start) pass.start = {...point};
        pass.starts.push(point);
        active.events.push({type:'stamp-start',atMs:elapsed(),id:pass.id,replacement:!!pass.replacement,position:{...position}});
        return true;
    }
    function stampStop() {
        const point = position || lastPosition;
        if (!active || !point) return;
        let pass = active.markers.find(m=>m.id===passId);
        if (!pass) {
            pass = {id:'T'+(active.markers.filter(m=>m.kind==='take').length+1),kind:'take',accepted:true};
            active.markers.push(pass); passId = pass.id;
        }
        if (!pass.stops) pass.stops = pass.stop ? [{...pass.stop}] : [];
        pass.stop = {...point,atMs:elapsed(),estimated:!position};
        pass.stops.push({...pass.stop});
        active.events.push({type:'stamp-stop',atMs:elapsed(),id:pass.id,position:{...point}});
    }
    function end(reason = '테이크 종료') {
        if (!active) return snapshot();
        if (playback.playing && playback.speed>0) stampStop();
        closeSegment(reason);
        active.durationMs = elapsed();
        active.endedAt = wall();
        active.status = 'ended';
        active.reason = reason;
        active.events.push({type:'end', atMs:active.durationMs, reason});
        active = null;
        pending = null; undo = null;
        persist();
        return snapshot();
    }
    function setPlayback(next) {
        if (playback.playing === next.playing && playback.speed === next.speed) return;
        const stopping = playback.playing && playback.speed > 0 && (!next.playing || next.speed <= 0);
        const resuming = (!playback.playing || playback.speed <= 0) && next.playing && next.speed > 0;
        if (stopping || resuming) editId = null;
        closeSegment('재생 상태 변경');
        if (active && stopping) stampStop();
        if (active && resuming) {
            // Reverse-to-forward is a new reading pass too. Close the prior direction
            // before applying the same reread rules used by a paused restart.
            playback = {...playback,playing:false};
            const previousPass = active.markers.find(m=>m.id===passId);
            const previous = previousPass?.stop || previousPass?.start;
            const backward = !!(previous && position && previous.revision === position.revision && position.offset < previous.offset);
            let replacement = false;
            if (backward) {
                prepareReread();
                replacement = !!(pending && pending.removedMs > 0);
                if (replacement) confirmReread();
            }
            if (previousPass) {
                const pass = {id:'T'+(active.markers.filter(m=>m.kind==='take').length+1),kind:'take',accepted:true,replacement};
                active.markers.push(pass); passId = pass.id;
                notice = replacement ? pass.id+' 자동 교체 · 기존 낭독 구간을 OK컷에서 제외했습니다.' : backward ? pass.id+' 시작 · 이 위치의 이전 시간 기록이 없어 감산하지 않았습니다.' : pass.id+' 새 구간 시작';
            }
        }
        if (active && resuming && !position) notice = '현재 중앙의 텍스트 위치를 확인할 수 없어 자동 감산하지 않았습니다.';
        playback = {...next};
        if (playback.playing && playback.speed>0) stampStart();
        if (playback.playing) pending = null;
        if (active) active.events.push({type:'playback', atMs:elapsed(), ...playback});
        openSegment();
        persist();
    }
    function resetSession() {
        savedTake = null;
        end('세션 초기화');
        sessions.find(s=>s.id===sessionId).endedAt = wall();
        sessionId = Math.max(sessionId,...sessions.map(s=>s.id),...takes.map(t=>t.sessionId)) + 1;
        sessions.push({id:sessionId,startedAt:wall(),endedAt:null});
        playback = {...playback,playing:false};
        position = null; pending = null; undo = null;
        lastPosition = null;
        notice = '세션 초기화 완료 · 이전 기록 보관 · Space로 새 기록을 시작하세요.';
        passId = null; editId = null;
        persist(); return snapshot();
    }
    function mark(type, value) {
        if (!active) return;
        const wheel = type === 'wheelScroll';
        // A wheel gesture can send several moves before the next position sample.
        if (wheel && !position && !segment?.samples.length && active.events.at(-1)?.type === type) return;
        closeSegment(type);
        position = null; pending = null;
        lastPosition = null;
        active.events.push({type, atMs:elapsed(), value});
        openSegment(value?.caret || null);
        if (!wheel) persist();
    }
    function setScript(html, text) {
        if (!active || active.scriptVersions.at(-1).text === text) return;
        closeSegment('대본 변경');
        const before = active.scriptVersions.at(-1);
        const change = scriptChange(before.text,text);
        const revision = active.scriptVersions.length+1;
        function migrate(anchor) {
            if (!anchor || anchor.revision !== before.id) return;
            const mapped = mapScriptOffset(anchor.offset,change);
            anchor.offset = mapped.offset; anchor.revision = revision;
            if (mapped.changed) anchor.edited = true;
        }
        active.segments.forEach(s=>(s.samples||[]).forEach(p=>{
            if ((p.currentRevision || p.revision) !== before.id) return;
            const mapped = mapScriptOffset(p.currentOffset ?? p.offset,change);
            p.currentOffset = mapped.offset; p.currentRevision = revision;
            if (mapped.changed) p.unmapped = true;
        }));
        active.markers.forEach(m=>{migrate(m.start);migrate(m.stop);migrate(m.anchor);(m.starts||[]).forEach(migrate);(m.stops||[]).forEach(migrate);});
        active.scriptVersions.push({id:revision,html,text,hash:textFingerprint(text),change});
        let edit = active.markers.find(m=>m.id===editId);
        if (edit) {
            edit.anchor.offset = Math.min(edit.anchor.offset,change.start);
            edit.latestRevision = revision; edit.lastAtMs = elapsed();
        } else {
            edit = {id:'E'+(active.markers.filter(m=>m.kind==='edit').length+1),kind:'edit',anchor:{offset:change.start,revision,atMs:elapsed()},change,sourceRevision:before.id};
            active.markers.push(edit); editId = edit.id;
        }
        position = null; pending = null; undo = null;
        lastPosition = null;
        active.events.push({type:'script-change', atMs:elapsed(), revision,editId:edit.id,change});
        notice = edit.id+' 수정 기록 · 기존 구간과 스탬프 위치를 연결했습니다.';
        openSegment(); persist();
    }
    function observe(point) {
        if (!active) return;
        const version = active.scriptVersions.at(-1);
        if (!point || point.hash !== version.hash || !Number.isFinite(point.offset) || point.offset < 0 || point.offset > version.text.length) {
            position = null; pending = null; return;
        }
        if (pending && (point.offset !== pending.offset || version.id !== pending.revision)) pending = null;
        position = {offset:point.offset, lineOffset:Number.isFinite(point.lineOffset)?point.lineOffset:0, context:version.text.slice(Math.max(0,point.offset-12),point.offset+40), revision:version.id};
        lastPosition = position;
        if (playback.playing && playback.speed>0 && stampStart()) persist();
        if (segment) segment.samples.push({...position, atMs:elapsed()});
    }
    function prepareReread() {
        pending = null;
        if (!active || !position || playback.playing) { notice = '정지 후 중앙의 텍스트 위치를 확인하세요.'; return snapshot(); }
        for (let index=active.segments.length-1; index>=0; index--) {
            const s = active.segments[index];
            if (s.accepted === false) continue;
            const samples = (s.samples || []).filter(p=>!p.unmapped && (p.currentRevision || p.revision)===position.revision).map(p=>({...p,offset:p.currentOffset ?? p.offset}));
            let cut = null;
            let estimated = false;
            for (let i=0;i<samples.length;i++) {
                const a = samples[i];
                if (a.offset === position.offset) { cut = a.atMs; break; }
                const b = samples[i+1];
                if (b && b.offset > a.offset && position.offset > a.offset && position.offset < b.offset) {
                    cut = a.atMs + (b.atMs-a.atMs) * (position.offset-a.offset)/(b.offset-a.offset);
                    estimated = true; break;
                }
            }
            if (cut === null) continue;
            const removedMs = Math.max(0,s.outMs-cut) + active.segments.slice(index+1).filter(t => t.accepted !== false).reduce((sum,t) => sum+t.outMs-t.inMs,0);
            pending = {index, atMs:cut, offset:position.offset, revision:position.revision, context:position.context, removedMs, estimated};
            notice = '제외할 구간을 확인한 뒤 재독 확정을 누르세요.';
            return snapshot();
        }
        notice = '이 위치와 같은 대본 버전의 낭독 기록을 찾지 못했습니다. 기록한 구간으로 이동하세요.';
        return snapshot();
    }
    function confirmReread() {
        if (!active || !pending || playback.playing) return snapshot();
        const cut = pending;
        const before = JSON.parse(JSON.stringify(active.segments));
        const source = active.segments[cut.index];
        const boundary = {offset:cut.offset,revision:cut.revision,context:cut.context,atMs:cut.atMs};
        const kept = {...source, outMs:cut.atMs, samples:[...source.samples.filter(p => p.atMs < cut.atMs),boundary]};
        const excluded = {...source, inMs:cut.atMs, accepted:false, reason:'재독 교체', samples:[boundary,...source.samples.filter(p => p.atMs > cut.atMs)]};
        active.segments = [...active.segments.slice(0,cut.index), kept, excluded,
            ...active.segments.slice(cut.index+1).map(s => ({...s,accepted:false}))];
        undo = {before, afterCount:active.segments.length,markers:JSON.parse(JSON.stringify(active.markers)),passId};
        active.markers.filter(m=>m.kind==='take' && (m.stop || m.start)?.offset >= cut.offset).forEach(m=>{m.accepted=false;});
        active.events.push({type:'reread-confirm', atMs:elapsed(), ...cut});
        pending = null; notice = '교체 확정 · 재생을 누르면 이 위치부터 새 구간을 기록합니다.';
        persist(); return snapshot();
    }
    function cancelReread() { pending = null; notice = '재독 준비를 취소했습니다. 기존 기록을 유지합니다.'; return snapshot(); }
    function undoReread() {
        if (!active || !undo || playback.playing) return snapshot();
        const additional = active.segments.slice(undo.afterCount).map(s => ({...s, accepted:false, reason:'교체 취소 후 제외'}));
        active.segments = [...undo.before, ...additional];
        const originalIds = new Set(undo.markers.map(m=>m.id));
        active.markers = [...undo.markers,...active.markers.filter(m=>!originalIds.has(m.id)).map(m=>({...m,accepted:false}))];
        passId = undo.passId;
        active.events.push({type:'reread-undo', atMs:elapsed()});
        undo = null; pending = null; notice = '마지막 교체를 취소했습니다. 이후 재독 구간은 제외 기록으로 남깁니다.';
        persist(); return snapshot();
    }
    persist();
    return {start, end, setPlayback, mark, snapshot, persist, exportData, setScript, observe, prepareReread, confirmReread, cancelReread, undoReread, resetSession, resumeSavedTake, isRecording:()=>active!==null};
}
function scriptChange(before, after) {
    let start=0;
    while(start<before.length && start<after.length && before[start]===after[start]) start++;
    let oldEnd=before.length,newEnd=after.length;
    while(oldEnd>start && newEnd>start && before[oldEnd-1]===after[newEnd-1]) {oldEnd--;newEnd--;}
    return {start,oldEnd,newEnd};
}
function mapScriptOffset(offset, change) {
    if(offset<=change.start) return {offset,changed:false};
    if(offset>=change.oldEnd) return {offset:offset+change.newEnd-change.oldEnd,changed:false};
    return {offset:change.start,changed:true};
}
function textFingerprint(text) {
    let hash = 2166136261;
    for (let i=0;i<text.length;i++) hash = Math.imul(hash ^ text.charCodeAt(i),16777619);
    return (hash >>> 0).toString(16);
}
if (typeof module !== 'undefined') module.exports = {createTakeRecorder,textFingerprint};
