function setupSlidesOutput(id) {
    const box=document.createElement('section');
    box.id='slide-output'; box.hidden=true;
    box.style.cssText=id===1
        ?'position:fixed;right:24px;bottom:24px;width:360px;max-width:80vw;background:#171c23;border:1px solid #465466;border-radius:12px;overflow:hidden;z-index:90;color:#e7edf5;box-shadow:0 8px 30px #0008'
        :'position:fixed;inset:0;background:#000;z-index:80;pointer-events:none';
    const image=document.createElement('img');image.alt='강의 자료';
    image.style.cssText=id===1?'display:block;width:100%;height:203px;object-fit:contain;background:#000':'width:100%;height:100%;object-fit:contain';
    box.append(image);
    let previous,next,label;
    if(id===1) {
        const handle=document.createElement('div');handle.textContent='⠿ 강의 자료';
        handle.style.cssText='padding:10px 14px;cursor:move;touch-action:none;font:13px sans-serif';box.prepend(handle);
        let drag;
        handle.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();const r=box.getBoundingClientRect();drag={x:e.clientX,y:e.clientY,left:r.left,top:r.top};handle.setPointerCapture(e.pointerId);};
        handle.onpointermove=e=>{if(!drag)return;box.style.left=Math.max(0,Math.min(innerWidth-box.offsetWidth,drag.left+e.clientX-drag.x))+'px';box.style.top=Math.max(0,Math.min(innerHeight-box.offsetHeight,drag.top+e.clientY-drag.y))+'px';box.style.right='auto';box.style.bottom='auto';};
        handle.onpointerup=handle.onpointercancel=()=>{drag=null;};
        addEventListener('resize',()=>{box.style.left='';box.style.top='';box.style.right='24px';box.style.bottom='24px';});
        const controls=document.createElement('div');controls.style.cssText='display:flex;align-items:center;justify-content:space-between;padding:10px;gap:12px';
        const button=(text,delta)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.style.cssText='background:#28333f;color:#fff;border:1px solid #526274;border-radius:7px;padding:8px 14px;cursor:pointer;font:14px sans-serif';b.onclick=()=>{b.blur();window.opener.postMessage({cmd:'slideTurn',delta},'*');};return b;};
        previous=button('‹ 이전',-1);next=button('다음 ›',1);label=document.createElement('span');label.style.cssText='font:13px sans-serif;font-variant-numeric:tabular-nums';
        controls.append(previous,label,next);box.append(controls);
        box.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target.closest('button'))e.preventDefault();});
        box.addEventListener('click',e=>e.stopPropagation());
        box.addEventListener('wheel',e=>e.stopPropagation());
        box.addEventListener('dragstart',e=>e.preventDefault());
    }
    document.body.append(box);
    addEventListener('message',e=>{
        if(e.source!==window.opener||e.data?.cmd!=='slideState')return;
        const s=e.data.val;box.hidden=!s.url||(id!==1&&s.target!==id);
        if(box.hidden)return;
        if(image.getAttribute('src')!==s.url)image.src=s.url;
        if(id===1){label.textContent=s.page+' / '+s.count+(s.busy?' · 준비 중':'');previous.disabled=s.busy||s.page<=1;next.disabled=s.busy||s.page>=s.count;box.title=s.name;}
    });
    window.opener.postMessage({cmd:'slideStateRequest'},'*');
}

(() => {
    const section=document.createElement('section');section.id='slide-materials';
    section.style.cssText='display:flex;align-items:center;gap:10px;padding:10px 16px;border-top:1px solid #333;flex-wrap:wrap;font-size:12px';
    section.innerHTML='<strong>강의 자료</strong><button type="button" class="tool-btn" id="slide-load">PDF 불러오기</button><input id="slide-file" type="file" accept=".pdf,application/pdf" hidden><img id="slide-preview" alt="자료 미리보기" hidden style="width:96px;height:54px;object-fit:contain;background:#000"><label>자료 출력 <select id="slide-target"><option value="0">미리보기만</option><option value="2">MONITOR 2</option><option value="3">MONITOR 3</option></select></label><button type="button" class="tool-btn" id="slide-clear">자료 닫기</button><span id="slide-status" role="status">PDF 지원 · 자료는 .prt에 저장되지 않습니다.</span>';
    document.querySelector('.action-area').before(section);
    const byId=id=>document.getElementById(id),status=byId('slide-status'),preview=byId('slide-preview');
    let pdf=null,loading=null,page=0,count=0,url='',name='',busy=false,generation=0;
    let libPromise;
    const base=new URL('vendor/pdfjs/',document.baseURI);
    function library(){return libPromise ||= import(new URL('pdf.mjs',base).href).then(lib=>{lib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.mjs',base).href;return lib;}).catch(e=>{libPromise=null;throw e;});}
    function state(){return {page,count,url,name,busy,target:Number(byId('slide-target').value)};}
    function publish(){const s=state();childWindows.filter(w=>!w.closed).forEach(w=>w.postMessage({cmd:'slideState',val:s},'*'));preview.hidden=!url;if(url)preview.src=url;byId('slide-load').disabled=busy;}
    async function render(doc,number){
        const p=await doc.getPage(number),v=p.getViewport({scale:1});
        const viewport=p.getViewport({scale:Math.min(1920/v.width,1080/v.height)});
        const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        canvas.width=canvas.height=0;p.cleanup();if(!blob)throw Error('페이지 이미지를 만들 수 없습니다.');
        return URL.createObjectURL(blob);
    }
    function replaceUrl(next){const old=url;url=next;publish();if(old)setTimeout(()=>URL.revokeObjectURL(old),2000);}
    async function load(file){
        if(!file)return false;
        const token=++generation;busy=true;publish();status.textContent='PDF를 준비하고 있습니다…';let candidate,task;
        try {
            if(file.size>50*1024*1024)throw Error('50MB 이하 PDF를 선택하세요.');
            const lib=await library();if(token!==generation)return false;
            loading=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,wasmUrl:new URL('wasm/',base).href,isEvalSupported:false});
            task=loading;
            task.onPassword=()=>{task.destroy().catch(()=>{});};
            candidate=await loading.promise;const next=await render(candidate,1);
            if(token!==generation){URL.revokeObjectURL(next);await candidate.loadingTask.destroy();return false;}
            const old=pdf;pdf=candidate;page=1;count=pdf.numPages;name=file.name;busy=false;replaceUrl(next);await old?.loadingTask.destroy();
            status.textContent=name+' · '+count+'페이지 · 모니터1에서 넘길 수 있습니다. (.prt 저장 제외)';return true;
        }catch(e){await task?.destroy().catch(()=>{});if(token===generation){status.textContent='PDF 불러오기 실패 · 암호 없는 PDF인지 확인하세요. '+e.message;}return false;}
        finally{if(token===generation){busy=false;loading=null;publish();}}
    }
    async function turn(delta){
        if(busy||!pdf||![-1,1].includes(delta))return false;
        const number=Math.max(1,Math.min(count,page+delta));if(number===page)return false;
        const token=generation;busy=true;publish();
        try{const next=await render(pdf,number);if(token!==generation){URL.revokeObjectURL(next);return false;}page=number;busy=false;replaceUrl(next);return true;}
        catch(e){if(token===generation)status.textContent='페이지 표시 실패: '+e.message;return false;}
        finally{if(token===generation){busy=false;publish();}}
    }
    function clear(){generation++;loading?.destroy().catch(()=>{});loading=null;pdf?.loadingTask.destroy().catch(()=>{});pdf=null;busy=false;page=count=0;name='';replaceUrl('');preview.removeAttribute('src');status.textContent='PDF 지원 · 자료는 .prt에 저장되지 않습니다.';}
    byId('slide-load').onclick=()=>byId('slide-file').click();
    byId('slide-file').onchange=async e=>{await load(e.target.files[0]);e.target.value='';};
    byId('slide-clear').onclick=clear;
    byId('slide-target').onchange=()=>{const target=Number(byId('slide-target').value);if(target){byId('useMon'+target).checked=true;if(childWindows.length&&!childWindows.some(w=>!w.closed&&w.name==='VI_MONITOR_'+target))status.textContent='선택한 모니터는 출력창을 닫고 START를 다시 눌러 활성화하세요.';}publish();};
    addEventListener('message',e=>{if(!childWindows.includes(e.source))return;if(e.data?.cmd==='slideStateRequest')publish();if(e.data?.cmd==='slideTurn'&&e.source.name==='VI_MONITOR_1')turn(e.data.delta);});
    window.slideMaterials={load,turn,clear,state,publish};
})();
