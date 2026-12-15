const assert=require('node:assert/strict'),fs=require('node:fs');
function fixture(){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 640 360] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 640 360] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>',
 '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 for(const n of [1,2]){const s='BT /F1 48 Tf 70 180 Td (Lecture '+n+') Tj ET';objects.push('<< /Length '+s.length+' >>\nstream\n'+s+'\nendstream');}
 let data='%PDF-1.4\n',offsets=[0];objects.forEach((s,i)=>{offsets.push(data.length);data+=(i+1)+' 0 obj\n'+s+'\nendobj\n';});
 const xref=data.length;data+='xref\n0 8\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';return data;
}
async function run({editor,first,prompts,waitFor,report,output}){
 const data=JSON.stringify(fixture());
 assert.equal(await editor.webContents.executeJavaScript(`slideMaterials.load(new File([${data}],'lecture.pdf',{type:'application/pdf'}))`),true);
 await editor.webContents.executeJavaScript("document.getElementById('slide-target').value='3';document.getElementById('slide-target').dispatchEvent(new Event('change'));broadcastCommand('setPlaying',true)");
 await waitFor(async()=>await first.webContents.executeJavaScript("playing&&!document.getElementById('slide-output').hidden&&document.querySelector('#slide-output img').complete"));
 const actor=[...prompts.keys()].find(w=>w.promptId===3);
 const nextPage="#slide-output > div:last-child button:last-child";
 const toggleOutput=()=>first.webContents.executeJavaScript("document.getElementById('slide-output-toggle').click()");
 await waitFor(async()=>await actor.webContents.executeJavaScript("!document.getElementById('slide-output').hidden&&document.querySelector('#slide-output img').naturalWidth>0"));
 const before=await editor.webContents.executeJavaScript('({speed:playbackState.speed,number:takeRecorder.snapshot().number})');
 await waitFor(async()=>await actor.webContents.executeJavaScript("!!document.getElementById('output-time')&&window.promptMaterialCovered===true"));
 assert.equal(await actor.webContents.executeJavaScript("Number(getComputedStyle(document.getElementById('output-time')).zIndex)>Number(getComputedStyle(document.getElementById('slide-output')).zIndex)"),true);
 const hiddenTop=await actor.webContents.executeJavaScript("document.getElementById('tele').style.top");
 await actor.webContents.executeJavaScript('new Promise(resolve=>setTimeout(resolve,250))');
 assert.equal(await actor.webContents.executeJavaScript("document.getElementById('tele').style.top"),hiddenTop,'covered script should not repaint on every frame');
 const pos=await first.webContents.executeJavaScript('pos');
 await first.webContents.executeJavaScript(`(()=>{const b=document.querySelector(${JSON.stringify(nextPage)});b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,isPrimary:true,pointerId:90}));b.click();})()`);
 await waitFor(async()=>await editor.webContents.executeJavaScript('slideMaterials.state().page===2&&!slideMaterials.state().busy'));
 assert.equal(await first.webContents.executeJavaScript('playing&&drag===null'),true);
 assert.equal(await editor.webContents.executeJavaScript('playbackState.playing'),true);
 assert.deepEqual(await editor.webContents.executeJavaScript('({speed:playbackState.speed,number:takeRecorder.snapshot().number})'),before);
 assert.ok(await first.webContents.executeJavaScript('pos')<pos);
 await waitFor(async()=>await first.webContents.executeJavaScript("document.querySelector('#slide-output span').textContent==='2 / 2'"));
 await toggleOutput();
 await waitFor(async()=>await actor.webContents.executeJavaScript("!window.promptMaterialCovered&&getComputedStyle(document.getElementById('slide-output')).visibility==='hidden'&&playing"));
 assert.equal(await first.webContents.executeJavaScript("document.getElementById('slide-output-toggle').getAttribute('aria-pressed')"),'false');
 assert.equal(await editor.webContents.executeJavaScript('slideMaterials.state().page'),2);
 await toggleOutput();
 await waitFor(async()=>await actor.webContents.executeJavaScript("window.promptMaterialCovered&&playing"));
 assert.equal(await editor.webContents.executeJavaScript('slideMaterials.turn(1)'),false);
 assert.equal(await editor.webContents.executeJavaScript('slideMaterials.turn(-1)'),true);
 fs.writeFileSync(output.replace(/\.json$/,'-slides.png'),(await first.webContents.capturePage()).toPNG());
 const old=await editor.webContents.executeJavaScript('slideMaterials.state().url');
 assert.equal(await editor.webContents.executeJavaScript("slideMaterials.load(new File(['invalid'],'bad.pdf'))"),false);
 assert.equal(await editor.webContents.executeJavaScript('slideMaterials.state().url'),old);
 await editor.webContents.executeJavaScript("slideMaterials.clear();broadcastCommand('setPlaying',false)");
 await waitFor(async()=>await first.webContents.executeJavaScript("!playing&&document.getElementById('slide-output').hidden"));
 await waitFor(async()=>await actor.webContents.executeJavaScript("!window.promptMaterialCovered&&Math.abs(parseFloat(document.getElementById('tele').style.top)-pos)<0.1"));
 await waitFor(async()=>await actor.webContents.executeJavaScript("document.querySelector('#output-time b').textContent!=='00:00:00'"));
 assert.equal(await actor.webContents.executeJavaScript("!!document.getElementById('script-timeline')&&!document.getElementById('control-room')"),true);
 report.actorTimeTimelineAndCoveredRendering=true;
 report.pdfMousePagingWithoutPlaybackInterruption=true;
 for(const [kind,data] of Object.entries(require('./material-fixtures.cjs'))){
  const loaded=await editor.webContents.executeJavaScript(`slideMaterials.load(new File([Uint8Array.from(atob(${JSON.stringify(data)}),c=>c.charCodeAt(0))],'lecture.${kind}'))`);
  assert.equal(loaded,true,await editor.webContents.executeJavaScript("document.getElementById('slide-status').textContent"));
  assert.equal(await editor.webContents.executeJavaScript('slideMaterials.state().count'),2,kind+' page count');
  await editor.webContents.executeJavaScript("broadcastCommand('setPlaying',true)");
  await waitFor(async()=>await first.webContents.executeJavaScript("playing&&!!document.querySelector('#slide-output iframe')"));
  const start=await first.webContents.executeJavaScript('pos');
  await first.webContents.executeJavaScript(`document.querySelector(${JSON.stringify(nextPage)}).click()`);
  await waitFor(async()=>await editor.webContents.executeJavaScript('slideMaterials.state().page===2'));
  try {await waitFor(async()=>await first.webContents.executeJavaScript("(()=>{const doc=document.querySelector('#slide-output iframe')?.contentDocument;return doc?.getElementById('message')?.hidden&&doc?.getElementById('page').dataset.page==='2';})()"));}
  catch(error){report.nativeViewerDebug=await first.webContents.executeJavaScript("(()=>{const frame=document.querySelector('#slide-output iframe');return {src:frame?.src,text:frame?.contentDocument?.body?.textContent};})()");throw error;}
  assert.equal(await first.webContents.executeJavaScript('playing&&drag===null'),true);
  const layout=await first.webContents.executeJavaScript(`(()=>{const box=document.getElementById('slide-output'),img=box.querySelector('img'),frame=box.querySelector('iframe'),r=box.getBoundingClientRect(),f=frame.getBoundingClientRect();return {imageDisplay:getComputedStyle(img).display,imageHeight:img.getBoundingClientRect().height,frameHeight:f.height,boxHeight:r.height,inside:f.top>=r.top&&f.bottom<=r.bottom&&r.bottom<=innerHeight};})()`);
  assert.equal(layout.imageDisplay,'none',kind+' must hide PDF image');
  assert.equal(layout.imageHeight,0,kind+' must not reserve blank PDF space');
  assert.equal(layout.frameHeight,203);assert.ok(layout.boxHeight<320);assert.equal(layout.inside,true);
  await first.webContents.executeJavaScript(`(()=>{window.smokeRenders=0;window.smokeRenderListener=e=>{if(e.source===document.querySelector('#slide-output iframe')?.contentWindow&&e.data?.channel==='invide-material'&&e.data.type==='page')window.smokeRenders++;};addEventListener('message',window.smokeRenderListener);})()`);
  const {choose} = require('./language-smoke.cjs');
  await first.webContents.executeJavaScript("window.beforeLanguage=document.querySelector('#slide-output iframe');true");
  for(const code of ['es','ko']){
   await choose(editor,code);
   await waitFor(()=>first.webContents.executeJavaScript(`window.beforeLanguage.contentDocument.documentElement.lang==='${code}'`));
   assert.equal(await first.webContents.executeJavaScript("playing && window.beforeLanguage===document.querySelector('#slide-output iframe') && window.beforeLanguage.contentDocument.getElementById('page').dataset.page==='2'"),true);
  }
  await editor.webContents.executeJavaScript('slideMaterials.publish();slideMaterials.publish();slideMaterials.publish()');
  await first.webContents.executeJavaScript(`new Promise(resolve=>setTimeout(resolve,150))`);
  assert.equal(await first.webContents.executeJavaScript('window.smokeRenders'),0,kind+' duplicate state must not redraw');
  await first.webContents.executeJavaScript("removeEventListener('message',window.smokeRenderListener)");
  fs.writeFileSync(output.replace(/\.json$/,'-'+kind+'-director.png'),(await first.webContents.capturePage()).toPNG());
  assert.ok(await first.webContents.executeJavaScript('pos')<start);
  fs.writeFileSync(output.replace(/\.json$/,'-'+kind+'.png'),(await actor.webContents.capturePage()).toPNG());
  if (kind==='pptx') {
   await waitFor(async()=>await actor.webContents.executeJavaScript("document.querySelector('#slide-output iframe')?.contentDocument?.getElementById('page')?.dataset.page==='2'"));
   await actor.webContents.executeJavaScript("window.materialBeforeToggle=document.querySelector('#slide-output iframe'); true");
   await toggleOutput();
   await waitFor(async()=>await actor.webContents.executeJavaScript("!window.promptMaterialCovered&&playing"));
   assert.equal(await actor.webContents.executeJavaScript("document.querySelector('#slide-output iframe')===window.materialBeforeToggle"),true);
   assert.equal(await editor.webContents.executeJavaScript('slideMaterials.turn(-1)'),true);
   await waitFor(async()=>await first.webContents.executeJavaScript("document.querySelector('#slide-output iframe').contentDocument.getElementById('page').dataset.page==='1'"));
   assert.equal(await actor.webContents.executeJavaScript("window.materialBeforeToggle.contentDocument.getElementById('page').dataset.page"),'2');
   await toggleOutput();
   await waitFor(async()=>await actor.webContents.executeJavaScript("window.promptMaterialCovered&&playing&&document.querySelector('#slide-output iframe')===window.materialBeforeToggle&&window.materialBeforeToggle.contentDocument.getElementById('page').dataset.page==='1'"));
   await actor.webContents.executeJavaScript("delete window.materialBeforeToggle");
   report.materialSwitchKeepsPlaybackAndViewer=true;
  } else {
  assert.equal(await editor.webContents.executeJavaScript('slideMaterials.turn(-1)'),true);
  }
  const beforeUrl=await editor.webContents.executeJavaScript('slideMaterials.state().url');
  assert.equal(await editor.webContents.executeJavaScript(`slideMaterials.load(new File(['bad'],'bad.${kind}'))`),false);
  assert.equal(await editor.webContents.executeJavaScript('slideMaterials.state().url'),beforeUrl);
  await editor.webContents.executeJavaScript('slideMaterials.clear();broadcastCommand(\'setPlaying\',false)');
  report[kind+'DirectViewerWithoutPlaybackInterruption']=true;
  report[kind+'CompactLayoutAndNoDuplicateRendering']=true;
 }
 const readAnchor=()=>editor.webContents.executeJavaScript('playbackClock.snapshot()');
 const scroll=(win,y,target='tele')=>win.webContents.executeJavaScript(`!document.getElementById('${target}').dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:${y}}))`);
 for (const playing of [false,true]) {
  await editor.webContents.executeJavaScript('broadcastCommand("setPlaying",'+playing+')');
  await waitFor(async()=>await first.webContents.executeJavaScript('playing==='+playing));
  await waitFor(async()=>await actor.webContents.executeJavaScript('playing==='+playing));
  const oldAnchor=await readAnchor();
  const source=playing?actor:first;
  const delta=playing?120:-120;
  const canvasDelta=await source.webContents.executeJavaScript(`${delta}*1920/stage.getBoundingClientRect().width`);
  assert.equal(await scroll(source,delta),true);
  await waitFor(async()=>(await readAnchor()).serial>oldAnchor.serial);
  const anchor=await readAnchor();
  const previousPosition=oldAnchor.pos-(playing?(anchor.at-oldAnchor.at)*oldAnchor.speed*30/1000:0);
  assert.ok(Math.abs(anchor.pos-previousPosition+canvasDelta)<0.1,'wheel adjusts the shared position without resetting playback');
  assert.equal(anchor.playing,playing);
  assert.equal(anchor.speed,oldAnchor.speed);
  for (const win of [first,actor]) await waitFor(async()=>await win.webContents.executeJavaScript(`motion.snapshot().serial===${anchor.serial}&&playing===${playing}`));
  assert.equal(await scroll(first,120,'control-room'),false);
  assert.equal((await readAnchor()).serial,anchor.serial);
 }
 await editor.webContents.executeJavaScript('broadcastCommand("setPlaying",false)');
 report.wheelKeepsSharedPlaybackState=true;
}
module.exports={run,fixture};
