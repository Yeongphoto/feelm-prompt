function setupSlidesOutput(id,baseUrl) {
    const box=document.createElement('section');
    box.id='slide-output'; box.hidden=true;
    box.style.cssText=id===1
        ?'position:fixed;right:24px;bottom:24px;width:360px;max-width:80vw;background:#171c23;border:1px solid #465466;border-radius:12px;overflow:hidden;z-index:90;color:#e7edf5;box-shadow:0 8px 30px #0008'
        :'position:fixed;inset:0;background:#000;z-index:80;pointer-events:none';
    const image=document.createElement('img');image.alt='강의 자료';
    image.style.cssText=id===1?'display:block;width:100%;height:203px;object-fit:contain;background:#000':'width:100%;height:100%;object-fit:contain';
    box.append(image);
    const nativeHost=document.createElement('div');nativeHost.hidden=true;
    nativeHost.style.cssText=id===1?'width:100%;height:203px':'width:100%;height:100%';
    box.append(nativeHost);let nativeFrame=null,displayedUrl='';
    let previous,next,label,toggle;
    if(id===1) {
        const header=document.createElement('div');
        header.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;padding-right:10px';
        const handle=document.createElement('div');handle.textContent='⠿ 강의 자료';
        handle.style.cssText='flex:1;padding:10px 14px;cursor:move;touch-action:none;font:13px sans-serif';
        toggle=document.createElement('button');toggle.type='button';toggle.id='slide-output-toggle';toggle.hidden=true;
        toggle.style.cssText='flex:none;padding:4px 8px;border:1px solid #526274;border-radius:6px;color:#e7edf5;background:#28333f;font:12px "Malgun Gothic",sans-serif;cursor:pointer';
        toggle.onclick=()=>{toggle.blur();window.opener.postMessage({cmd:'slideToggleOutput'},'*');};
        header.append(handle,toggle);box.prepend(header);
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
        const s=e.data.val;
        box.hidden=!s.url||(id!==1&&s.target!==id);
        const covered=id!==1&&!box.hidden&&s.outputEnabled;
        if(id!==1)box.style.visibility=covered?'':'hidden';
        if(window.promptMaterialCovered!==covered){window.promptMaterialCovered=covered;window.dispatchEvent(new Event('materialvisibility'));}
        if(box.hidden||(!covered&&id!==1)){
            if(box.hidden||displayedUrl!==s.url){
                nativeFrame?.destroy();nativeFrame=null;
                image.removeAttribute('src');displayedUrl='';
            }
            return;
        }
        displayedUrl=s.url;
        const native=s.kind==='pptx'||s.kind==='hwpx';image.hidden=native;image.style.display=native?'none':'block';nativeHost.hidden=!native;
        if(native)image.removeAttribute('src');
        if(native){nativeFrame ||= createMaterialFrame(nativeHost,baseUrl);nativeFrame.show(s).catch(error=>{nativeHost.title=error.message;});}
        else {nativeFrame?.destroy();nativeFrame=null;if(image.getAttribute('src')!==s.url)image.src=s.url;}
        if(id===1){
            label.textContent=s.page+' / '+s.count+(s.busy?' · 준비 중':'');
            previous.disabled=s.busy||s.page<=1;next.disabled=s.busy||s.page>=s.count;box.title=s.name;
            toggle.hidden=!s.targetOpen;
            toggle.textContent='모니터 '+s.target+' 자료 '+(s.outputEnabled?'ON':'OFF');
            toggle.setAttribute('aria-label','모니터 '+s.target+' 자료 출력');
            toggle.setAttribute('aria-pressed',String(s.outputEnabled));
            toggle.style.background=s.outputEnabled?'#124452':'#28333f';
            toggle.title=s.outputEnabled?'대본 보기':'자료 보기';
        }
    });
    window.opener.postMessage({cmd:'slideStateRequest'},'*');
}

(() => {
    const section=document.createElement('section');section.id='slide-materials';
    section.style.cssText='display:flex;align-items:center;gap:10px;padding:10px 16px;border-top:1px solid #333;flex-wrap:wrap;font-size:12px';
    section.innerHTML='<strong>강의 자료</strong><button type="button" class="tool-btn" id="slide-load">PDF 불러오기</button><input id="slide-file" type="file" accept=".pdf,application/pdf" hidden><img id="slide-preview" alt="자료 미리보기" hidden style="width:96px;height:54px;object-fit:contain;background:#000"><label>자료 출력 <select id="slide-target"><option value="0">미리보기만</option><option value="2">MONITOR 2</option><option value="3">MONITOR 3</option></select></label><button type="button" class="tool-btn" id="slide-clear">자료 닫기</button><span id="slide-status" role="status">PDF 지원 · 자료는 .prt에 저장되지 않습니다.</span>';
    document.querySelector('.action-area').before(section);
    const byId=id=>document.getElementById(id),status=byId('slide-status'),preview=byId('slide-preview');
    const idleHint='PDF · PPTX · HWPX 직접 보기 · .prt 저장 제외';
    byId('slide-load').textContent='자료 불러오기';
    byId('slide-file').accept='.pdf,.pptx,.hwpx';
    status.textContent=idleHint;
    let pdf=null,loading=null,page=0,count=0,url='',name='',busy=false,generation=0,kind='pdf',nativeFrame=null,nativeHost=null;
    let outputEnabled=true;
    let libPromise;
    const base=new URL('vendor/pdfjs/',document.baseURI);
    function library(){return libPromise ||= import(new URL('pdf.mjs',base).href).then(lib=>{lib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.mjs',base).href;return lib;}).catch(e=>{libPromise=null;throw e;});}
    function state(){
        const target=Number(byId('slide-target').value);
        const targetOpen=target!==0&&childWindows.some(win=>!win.closed&&win.name==='VI_MONITOR_'+target);
        return {page,count,url,name,busy,kind,target,targetOpen,outputEnabled};
    }
    function publish(){const s=state();childWindows.filter(w=>!w.closed).forEach(w=>w.postMessage({cmd:'slideState',val:s},'*'));preview.hidden=!url||kind!=='pdf';if(url&&kind==='pdf')preview.src=url;byId('slide-load').disabled=busy;}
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
        const token=++generation;busy=true;publish();let candidate,task,candidateFrame,candidateHost,candidateUrl;
        const nextKind=file.name.split('.').at(-1).toLowerCase();
        status.textContent='자료를 읽고 있습니다…';
        try {
            if(file.size>50*1024*1024)throw Error('50MB 이하 자료를 선택하세요.');
            if(!['pdf','pptx','hwpx'].includes(nextKind))throw Error('PDF, PPTX, HWPX 파일을 선택하세요. 구형 PPT/HWP는 지원하지 않습니다.');
            if(nextKind!=='pdf'){
                candidateUrl=URL.createObjectURL(file);
                candidateHost=document.createElement('div');candidateHost.style.cssText='width:96px;height:54px;position:fixed;left:-10000px;top:0;overflow:hidden';
                section.append(candidateHost);candidateFrame=createMaterialFrame(candidateHost,document.baseURI);
                const total=await candidateFrame.show({url:candidateUrl,kind:nextKind,page:1});
                if(token!==generation){candidateFrame.destroy();candidateHost.remove();URL.revokeObjectURL(candidateUrl);return false;}
                await pdf?.loadingTask.destroy();pdf=null;nativeFrame?.destroy();nativeHost?.remove();
                nativeFrame=candidateFrame;nativeHost=candidateHost;nativeHost.style.cssText='width:96px;height:54px;overflow:hidden';
                kind=nextKind;page=1;count=total;name=file.name;busy=false;replaceUrl(candidateUrl);
                status.textContent=name+' · '+count+'페이지 · 직접 보기 (일부 서식은 원본과 다를 수 있음)';return true;
            }
            const bytes=new Uint8Array(await file.arrayBuffer());
            const lib=await library();if(token!==generation)return false;
            loading=lib.getDocument({data:bytes,cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,wasmUrl:new URL('wasm/',base).href,isEvalSupported:false});
            task=loading;
            task.onPassword=()=>{task.destroy().catch(()=>{});};
            candidate=await loading.promise;const next=await render(candidate,1);
            if(token!==generation){URL.revokeObjectURL(next);await candidate.loadingTask.destroy();return false;}
            const old=pdf;pdf=candidate;nativeFrame?.destroy();nativeFrame=null;nativeHost?.remove();nativeHost=null;kind='pdf';page=1;count=pdf.numPages;name=file.name;busy=false;replaceUrl(next);await old?.loadingTask.destroy();
            status.textContent=name+' · '+count+'페이지 · 모니터1에서 넘길 수 있습니다. (.prt 저장 제외)';return true;
        }catch(e){candidateFrame?.destroy();candidateHost?.remove();if(candidateUrl)URL.revokeObjectURL(candidateUrl);await task?.destroy().catch(()=>{});if(token===generation){status.textContent='자료 불러오기 실패 · '+e.message;}return false;}
        finally{if(token===generation){busy=false;loading=null;publish();}}
    }
    async function turn(delta){
        if(busy||!url||![-1,1].includes(delta))return false;
        const number=Math.max(1,Math.min(count,page+delta));if(number===page)return false;
        if(kind!=='pdf'){page=number;await nativeFrame.show(state());publish();return true;}
        const token=generation;busy=true;publish();
        try{const next=await render(pdf,number);if(token!==generation){URL.revokeObjectURL(next);return false;}page=number;busy=false;replaceUrl(next);return true;}
        catch(e){if(token===generation)status.textContent='페이지 표시 실패: '+e.message;return false;}
        finally{if(token===generation){busy=false;publish();}}
    }
    function clear(){generation++;loading?.destroy().catch(()=>{});loading=null;pdf?.loadingTask.destroy().catch(()=>{});pdf=null;nativeFrame?.destroy();nativeFrame=null;nativeHost?.remove();nativeHost=null;kind='pdf';busy=false;page=count=0;name='';outputEnabled=true;replaceUrl('');preview.removeAttribute('src');status.textContent=idleHint;}
    byId('slide-load').onclick=()=>byId('slide-file').click();
    byId('slide-file').onchange=async e=>{await load(e.target.files[0]);e.target.value='';};
    byId('slide-clear').onclick=clear;
    byId('slide-target').onchange=()=>{const target=Number(byId('slide-target').value);outputEnabled=true;if(target){byId('useMon'+target).checked=true;if(childWindows.length&&!childWindows.some(w=>!w.closed&&w.name==='VI_MONITOR_'+target))status.textContent='선택한 모니터는 출력창을 닫고 START를 다시 눌러 활성화하세요.';}publish();};
    addEventListener('message',event=>{
        if(!childWindows.includes(event.source))return;
        const command=event.data?.cmd;
        if(command==='slideStateRequest')publish();
        if(event.source.name!=='VI_MONITOR_1')return;
        if(command==='slideTurn')turn(event.data.delta);
        if(command==='slideToggleOutput'&&url&&state().targetOpen){
            outputEnabled=!outputEnabled;
            publish();
        }
    });
    window.slideMaterials={load,turn,clear,state,publish};
})();
