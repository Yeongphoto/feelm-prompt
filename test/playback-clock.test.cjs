const test=require('node:test'),assert=require('node:assert/strict');
const {createPlaybackClock}=require('../public/playback-clock.js');
const {createElapsedTimer}=require('../public/playback-clock.js');
test('delayed Space stop uses key time and resume excludes paused delivery delay',()=>{
 let now=1000; const master=createPlaybackClock(()=>now),output=createPlaybackClock(()=>now);
 master.seek(540);output.update(master.transition(true,2));
 now=1500;const keyAt=now,expected=output.position();
 now=2300;output.update(master.transition(false,2,keyAt));
 assert.equal(output.position(),expected);assert.equal(master.position(),510);
 now=5300;output.update(master.transition(true,2,keyAt));
 assert.equal(output.position(),510);
 now=5400;assert.equal(output.position(),504);
 master.transition(false,2,1000);assert.equal(master.position(),510);
});
test('elapsed-only timer starts once, continues through pauses, freezes on close and resets',()=>{
 let now=100;const timer=createElapsedTimer(()=>now);
 assert.equal(timer.snapshot().durationMs,0);timer.start();now=1100;timer.start();
 assert.equal(timer.snapshot().durationMs,1000);now=2100;
 assert.equal(timer.snapshot().durationMs,2000);timer.stop();now=9100;
 assert.equal(timer.snapshot().durationMs,2000);timer.reset();
 assert.deepEqual(timer.snapshot(),{durationMs:0,recording:false});
});
test('outputs share elapsed-time position after dropped frames and delayed state delivery',()=>{
 let time=1000; const master=createPlaybackClock(()=>time),a=createPlaybackClock(()=>time),b=createPlaybackClock(()=>time);
 master.seek(540);const state=master.transition(true,2);a.update(state);
 time+=350;b.update(state);assert.equal(a.position(),519);assert.equal(a.position(),b.position());
 time+=500;assert.equal(a.position(),b.position());const paused=master.transition(false,2);a.update(paused);
 time+=300;b.update(paused);assert.equal(a.position(),b.position());assert.equal(b.position(),489);
 assert.equal(b.update({...state,serial:0}),false);
});
test('rapid toggles, speed zero and reverse preserve the common anchor',()=>{
 let time=0;const clock=createPlaybackClock(()=>time);clock.seek(100);
 for(let i=0;i<240;i++){clock.transition(i%2===0,2);time+=10;}
 const stopped=clock.transition(false,2);assert.equal(Math.round(stopped.pos),28);
 clock.transition(true,-1);time+=1000;assert.equal(Math.round(clock.position()),58);
 clock.transition(true,0);time+=1000;assert.equal(Math.round(clock.position()),58);
});
