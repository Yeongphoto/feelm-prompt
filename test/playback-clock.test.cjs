const test=require('node:test'),assert=require('node:assert/strict');
const {createPlaybackClock}=require('../public/playback-clock.js');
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
