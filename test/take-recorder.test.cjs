const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createTakeRecorder} = require('../public/take-recorder.js');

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
