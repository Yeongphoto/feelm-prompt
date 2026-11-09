function createPlaybackClock(clock = () => performance.timeOrigin + performance.now()) {
    let anchor = { pos:0, at:clock(), playing:false, speed:2, serial:0 };
    const position = (at = clock()) => anchor.pos - (anchor.playing ? (at-anchor.at)*anchor.speed*30/1000 : 0);
    function update(next) {
        if (next.serial !== undefined && next.serial < anchor.serial) return false;
        anchor = { ...anchor, ...next }; return true;
    }
    function transition(playing, speed, requestedAt) {
        const now = clock();
        const at = !playing && Number.isFinite(requestedAt) ? Math.max(anchor.at, Math.min(now, requestedAt)) : now;
        anchor = {pos:position(at),at,playing,speed,serial:anchor.serial+1}; return {...anchor};
    }
    function seek(pos, increment = true) { anchor = {...anchor,pos,at:clock(),serial:anchor.serial+(increment?1:0)}; return {...anchor}; }
    return {position,update,transition,seek,snapshot:()=>({...anchor})};
}
function createElapsedTimer(clock = () => performance.now()) {
    let started = null, duration = 0;
    return {
        start() { if (started === null) started = clock() - duration; },
        stop() { if (started !== null) { duration = Math.max(0, clock()-started); started = null; } },
        reset() { started = null; duration = 0; },
        snapshot() { return {durationMs:started === null ? duration : Math.max(0,clock()-started),recording:started !== null}; }
    };
}
if (typeof module !== 'undefined') module.exports = {createPlaybackClock,createElapsedTimer};
