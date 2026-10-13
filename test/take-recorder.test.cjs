const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createTakeRecorder,textFingerprint} = require('../public/take-recorder.js');

test('reverse-to-forward opens a new T and deducts the reread without overwriting the old stamps',()=>{
    let now=0;const r=createTakeRecorder({now:()=>now});const text='0123456789'.repeat(4);
    const point=offset=>r.observe({offset,hash:textFingerprint(text)});
    r.start({text});point(0);r.setPlayback({playing:true,speed:1});
    now=1000;point(10);r.setPlayback({playing:true,speed:-1});
    const first=JSON.parse(JSON.stringify(r.snapshot().markers[0]));
    now=1500;point(5);r.setPlayback({playing:true,speed:1});
    assert.deepEqual(r.snapshot().markers.map(m=>m.id),['T1','T2']);
    assert.equal(r.snapshot().okMs,500);
    assert.equal(r.snapshot().durationMs,1500);
    assert.deepEqual(r.snapshot().markers[0].start,first.start);
    assert.deepEqual(r.snapshot().markers[0].stop,first.stop);
    now=1800;point(8);r.setPlayback({playing:false,speed:1});
    assert.equal(r.snapshot().markers[1].stop.offset,8);
    assert.equal(r.snapshot().markers[1].stops.length,1);
    assert.equal(r.snapshot().okMs,800);
});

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

test('ten lines: edit unread line 6, restart line 4, retain lines 1-3 and replace lines 4-5', () => {
    let now=0;
    let text=Array.from({length:10},(_,i)=>'줄'+String(i+1).padStart(2,'0')+'본문\n').join('');
    const r=createTakeRecorder({now:()=>now});
    const at=line=>r.observe({offset:text.indexOf('줄'+String(line).padStart(2,'0')),hash:textFingerprint(text)});
    r.start({text});at(1);r.setPlayback({playing:true,speed:1});
    for(let line=2;line<=5;line++){now=(line-1)*1000;at(line);}
    now=5000;r.setPlayback({playing:false,speed:1});
    assert.equal(r.snapshot().markers[0].id,'T1');
    const stopOffset=r.snapshot().markers[0].stop.offset;
    text=text.replace('줄06본문','줄06수정내용');r.setScript(text,text);
    text=text.replace('줄06수정내용','줄06수정내용추가');r.setScript(text,text);
    assert.equal(r.snapshot().markers.filter(m=>m.kind==='edit').length,1);
    assert.equal(r.snapshot().markers[0].stop.offset,stopOffset);
    assert.equal(r.snapshot().number,1);
    assert.equal(r.snapshot().okMs,5000);
    at(4);r.setPlayback({playing:true,speed:1});
    assert.equal(r.snapshot().okMs,3000);
    assert.equal(r.snapshot().readingMs,5000);
    assert.equal(r.snapshot().markers.find(m=>m.id==='T1').accepted,false);
    assert.equal(r.snapshot().markers.find(m=>m.id==='T2').start.offset,text.indexOf('줄04'));
    assert.equal(r.snapshot().markers.find(m=>m.id==='T2').replacement,true);
    now=8000;at(7);r.setPlayback({playing:false,speed:1});
    assert.equal(r.snapshot().okMs,6000);
    assert.equal(r.snapshot().readingMs,8000);
    r.undoReread();
    assert.equal(r.snapshot().okMs,5000);
    assert.equal(r.snapshot().markers.find(m=>m.id==='T1').accepted,true);
    assert.equal(r.snapshot().markers.find(m=>m.id==='T2').accepted,false);
    assert.equal(r.exportData().takes[0].events.some(e=>e.editId==='E1'),true);
});

test('inserting text before recorded lines moves stamps without matching repeated wording', () => {
    let now=0,text='same\nsame\nsame\nsame\nsame\n';
    const r=createTakeRecorder({now:()=>now});
    const at=offset=>r.observe({offset,hash:textFingerprint(text)});
    r.start({text});at(0);r.setPlayback({playing:true,speed:1});
    now=1000;at(5);now=2000;at(10);now=3000;at(15);
    r.setPlayback({playing:false,speed:1});
    text='added\n'+text;r.setScript(text,text);
    assert.equal(r.snapshot().markers[0].stop.offset,21);
    at(11);r.setPlayback({playing:true,speed:1});
    assert.equal(r.snapshot().okMs,1000);
});

test('same position and forward moves into unread content never deduct automatically', () => {
    let now=0;const text='abcdefghij';
    const r=createTakeRecorder({now:()=>now});
    const at=offset=>r.observe({offset,hash:textFingerprint(text)});
    r.start({text});at(0);r.setPlayback({playing:true,speed:1});
    now=1000;at(4);r.setPlayback({playing:false,speed:1});
    at(4);r.setPlayback({playing:true,speed:1});
    assert.equal(r.snapshot().okMs,1000);
    now=2000;r.setPlayback({playing:false,speed:1});
    at(8);r.setPlayback({playing:true,speed:1});
    assert.equal(r.snapshot().okMs,2000);
    assert.equal(r.snapshot().markers.filter(m=>m.replacement).length,0);
});

test('twenty repeated rereads create T2 through T21 with exact deductions', () => {
    let now=0;const text='a'.repeat(100);
    const r=createTakeRecorder({now:()=>now});
    const at=offset=>r.observe({offset,hash:textFingerprint(text)});
    r.start({text});at(0);r.setPlayback({playing:true,speed:1});
    now=1000;at(10);now=2000;at(20);r.setPlayback({playing:false,speed:1});
    for(let run=2;run<=21;run++) {
        at(10);r.setPlayback({playing:true,speed:1});
        const pass=r.snapshot().markers.find(m=>m.id==='T'+run);
        assert.ok(pass,'missing T'+run);
        assert.equal(pass.replacement,true);
        assert.equal(r.snapshot().okMs,1000);
        assert.equal(r.snapshot().lastDeductionMs,1000);
        now+=1000;at(20);r.setPlayback({playing:false,speed:1});
        assert.equal(r.snapshot().okMs,2000);
    }
    assert.equal(r.snapshot().readingMs,22000);
    r.undoReread();assert.equal(r.snapshot().lastDeductionMs,0);
});

test('a backward restart with no matching old sample still gets a start stamp without false deduction', () => {
    let now=0;const text='a'.repeat(100);
    const r=createTakeRecorder({now:()=>now});
    const at=offset=>r.observe({offset,hash:textFingerprint(text)});
    r.start({text});at(40);r.setPlayback({playing:true,speed:1});
    now=1000;at(50);r.setPlayback({playing:false,speed:1});
    at(10);r.setPlayback({playing:true,speed:1});
    assert.equal(r.snapshot().markers.find(m=>m.id==='T2').replacement,false);
    assert.equal(r.snapshot().okMs,1000);
    assert.match(r.snapshot().notice,/이전 시간 기록이 없어/);
    now=2000;at(20);r.observe(null);r.setPlayback({playing:false,speed:1});
    assert.equal(r.snapshot().markers.find(m=>m.id==='T2').stop.offset,20);
    assert.equal(r.snapshot().markers.find(m=>m.id==='T2').stop.estimated,true);
});

test('each replay gets a unique T with exactly one start and end through export', () => {
    let now=0;const text='a'.repeat(100);const r=createTakeRecorder({now:()=>now});
    const at=offset=>r.observe({offset,lineOffset:7,hash:textFingerprint(text)});
    r.start({text});at(0);r.setPlayback({playing:true,speed:1});
    assert.equal(r.snapshot().markers[0].start.offset,0);
    now=1000;at(20);r.setPlayback({playing:false,speed:1});
    at(20);r.setPlayback({playing:true,speed:1});
    now=2000;at(30);r.setPlayback({playing:false,speed:1});
    let pass=r.snapshot().markers[0];
    assert.equal(pass.start.offset,0);assert.deepEqual(pass.stops.map(p=>p.offset),[20]);
    assert.deepEqual(pass.starts.map(p=>p.offset),[0]);
    at(30);r.setPlayback({playing:true,speed:1});now=3000;at(40);r.end();
    pass=r.exportData().takes[0].markers[0];
    assert.equal(pass.start.lineOffset,7);assert.deepEqual(pass.stops.map(p=>p.offset),[20]);
    const passes=r.exportData().takes[0].markers;
    assert.deepEqual(passes.map(p=>p.id),['T1','T2','T3']);
    assert.deepEqual(passes.map(p=>[p.start.offset,p.stop.offset]),[[0,20],[20,30],[30,40]]);
    assert.ok(passes.every(p=>p.starts.length===1&&p.stops.length===1));
    assert.equal(r.snapshot().lastDeductionMs,0);
    const restored=createTakeRecorder({load:()=>r.exportData()});
    assert.deepEqual(restored.snapshot().markers[0].stops,pass.stops);
    const edit=createTakeRecorder({now:()=>now});edit.start({text});edit.observe({offset:10,hash:textFingerprint(text)});edit.setPlayback({playing:true,speed:1});
    now+=100;edit.observe({offset:20,hash:textFingerprint(text)});edit.setPlayback({playing:false,speed:1});
    edit.setScript('x'+text,'x'+text);
    assert.equal(edit.snapshot().markers[0].start.offset,11);assert.equal(edit.snapshot().markers[0].stops[0].offset,21);
});

test('a first valid position during playback creates the missing start only once', () => {
    let now=0;const text='abcdef';const r=createTakeRecorder({now:()=>now});
    r.start({text});r.setPlayback({playing:true,speed:1});assert.equal(r.snapshot().markers.length,0);
    now=100;r.observe({offset:1,hash:textFingerprint(text)});
    now=200;r.observe({offset:3,hash:textFingerprint(text)});
    assert.equal(r.snapshot().markers[0].start.offset,1);
    r.setPlayback({playing:false,speed:1});r.end();
    assert.equal(r.exportData().takes[0].markers[0].stops.length,1);
});
