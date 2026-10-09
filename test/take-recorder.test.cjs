const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createTakeRecorder,textFingerprint} = require('../public/take-recorder.js');

test('recording continues through pauses, zero speed and reverse; forward intervals accumulate', () => {
    let now = 0;
    const recorder = createTakeRecorder({now:() => now});
    recorder.start({html:'<b>Script</b>'});
    now = 1000;
    assert.equal(recorder.snapshot().durationMs, 1000);
    assert.equal(recorder.snapshot().readingMs, 0);
    recorder.setPlayback({playing:true, speed:2});
    now = 3000;
    recorder.mark('syncCaret', {caret:{path:[0], offset:1}});
    now = 4000;
    recorder.setPlayback({playing:false, speed:0});
    now = 5000;
    recorder.setPlayback({playing:true, speed:-1});
    now = 7000;
    recorder.setPlayback({playing:true, speed:0.5});
    now = 8500;
    recorder.end();
    assert.equal(recorder.snapshot().durationMs, 8500);
    assert.equal(recorder.snapshot().readingMs, 4500);
    now = 10000;
    assert.equal(recorder.snapshot().durationMs, 8500);
    const take = recorder.exportData().takes[0];
    assert.equal(take.scriptHtml, '<b>Script</b>');
    assert.deepEqual(take.segments.map(s => [s.inMs,s.outMs]), [[1000,3000],[3000,4000],[7000,8500]]);
    assert.equal(take.events.filter(e => e.type === 'syncCaret').length, 1);
    recorder.end();
    recorder.start();
    assert.equal(recorder.snapshot().number, 2);
    assert.equal(recorder.snapshot().readingMs, 0);
});

test('checkpoint recovery preserves measured totals and marks the interrupted take', () => {
    let now = 0;
    let records;
    const recorder = createTakeRecorder({now:() => now, save:data => {records = JSON.parse(JSON.stringify(data));}});
    recorder.setPlayback({playing:true, speed:2});
    recorder.start();
    now = 1250;
    recorder.persist();
    const recovered = createTakeRecorder({now:() => 999999, load:() => records});
    assert.equal(recovered.snapshot().recording, false);
    assert.equal(recovered.snapshot().durationMs, 1250);
    assert.equal(recovered.snapshot().readingMs, 1250);
    assert.equal(recovered.exportData().takes[0].status, 'interrupted');
});

test('failed local storage is reported while export and clocks continue', () => {
    let now = 0;
    const recorder = createTakeRecorder({now:() => now, save:() => {throw new Error('quota');}});
    recorder.start();
    now = 500;
    recorder.persist();
    assert.ok(recorder.snapshot().storageError);
    assert.equal(recorder.exportData().takes[0].durationMs, 500);
});

test('reread confirmation reduces OK duration, preserves elapsed time and supports undo', () => {
    let now = 0;
    const recorder = createTakeRecorder({now:() => now});
    const text = 'a'.repeat(100);
    const point = offset => recorder.observe({offset,hash:textFingerprint(text)});
    recorder.start({text}); point(0);
    recorder.setPlayback({playing:true,speed:1});
    now=20000; point(20);
    now=30000; point(30);
    recorder.setPlayback({playing:false,speed:1});
    recorder.mark('dragPosition'); point(20);
    assert.equal(recorder.snapshot().okMs,30000);
    assert.equal(recorder.prepareReread().pending.removedMs,10000);
    recorder.cancelReread(); assert.equal(recorder.snapshot().okMs,30000);
    recorder.prepareReread(); recorder.confirmReread();
    assert.equal(recorder.snapshot().okMs,20000);
    recorder.setPlayback({playing:true,speed:1});
    now=45000; point(35);
    recorder.setPlayback({playing:false,speed:1});
    assert.equal(recorder.snapshot().okMs,35000);
    assert.equal(recorder.snapshot().readingMs,45000);
    recorder.undoReread();
    assert.equal(recorder.snapshot().okMs,30000);
    assert.equal(recorder.exportData().takes[0].okMs,30000);
    assert.equal(recorder.snapshot().durationMs,45000);
});

test('interpolated cuts retain boundary samples and mismatched revisions cannot deduct', () => {
    let now=0;
    const r=createTakeRecorder({now:()=>now});
    const text='0123456789'.repeat(10);
    const observe=offset=>r.observe({offset,hash:textFingerprint(text)});
    r.start({text}); observe(0); r.setPlayback({playing:true,speed:1});
    now=10000; observe(10); r.setPlayback({playing:false,speed:1}); observe(5);
    assert.equal(r.prepareReread().pending.atMs,5000);
    r.confirmReread(); assert.equal(r.snapshot().okMs,5000);
    assert.equal(r.prepareReread().pending.atMs,5000);
    r.setScript('new','new'); observe(5);
    assert.equal(r.prepareReread().pending,null);
    assert.equal(r.snapshot().okMs,5000);
});

test('session reset archives the current take, restarts numbering and persists the empty session', () => {
    let now=0;
    let saved;
    const r=createTakeRecorder({now:()=>now,save:data=>{saved=JSON.parse(JSON.stringify(data));}});
    r.start({html:'old',text:'old'});
    r.setPlayback({playing:true,speed:1});
    now=2000;
    r.setScript('edited','edited');
    assert.equal(r.snapshot().sessionId,1);
    assert.equal(r.snapshot().number,1);
    assert.equal(r.snapshot().recording,true);
    now=3500;
    const reset=r.resetSession();
    assert.equal(reset.sessionId,2);
    assert.equal(reset.number,0);
    assert.equal(reset.durationMs,0);
    assert.equal(reset.readingMs,0);
    assert.equal(reset.okMs,0);
    assert.equal(reset.recording,false);
    const archive=r.exportData().takes[0];
    assert.equal(archive.reason,'세션 초기화');
    assert.equal(archive.durationMs,3500);
    assert.equal(archive.readingMs,3500);
    assert.equal(archive.scriptVersions.length,2);
    const restored=createTakeRecorder({now:()=>now,load:()=>saved});
    assert.equal(restored.snapshot().sessionId,2);
    assert.equal(restored.snapshot().number,0);
    assert.equal(restored.snapshot().durationMs,0);
    restored.start({text:'new'});
    assert.equal(restored.snapshot().number,1);
    assert.equal(restored.snapshot().readingMs,0);
    assert.equal(restored.exportData().takes.length,2);
    restored.end();restored.start();
    assert.equal(restored.snapshot().number,2);
});

test('legacy saved arrays retain their take numbers and migrate without deleting records', () => {
    const r=createTakeRecorder({load:()=>[{number:7,status:'ended',durationMs:1000,readingMs:0,segments:[],events:[]}]});
    assert.equal(r.snapshot().number,7);
    r.start();assert.equal(r.snapshot().number,8);
    r.resetSession();r.start();
    assert.equal(r.snapshot().number,1);
    assert.equal(r.exportData().takes.length,3);
    assert.deepEqual(r.exportData().takes.map(t=>t.sessionId),[1,1,2]);
});
