const params=new URLSearchParams(location.search),kind=params.get('kind'),source=params.get('source');
const host=document.getElementById('page'),message=document.getElementById('message');
let viewer=null,documentModel=null,count=0,requested=Number(params.get('page'))||1,rendered=0,drawing=false,closed=false;
const notify=(type,extra={})=>parent.postMessage({channel:'invide-material',type,...extra},'*');
const { t } = PromptUI;
let problem;
function renderMessage(){
    document.documentElement.lang=PromptUI.language;
    message.textContent=problem ? t('표시 실패')+' · '+t(problem) : t('자료 준비 중…');
}
PromptUI.select(params.get('language'));
renderMessage();
addEventListener('ui-language',renderMessage);
addEventListener('message',event=>{
    if(event.source===parent&&event.data?.channel==='invide-material'&&event.data.type==='language') PromptUI.select(event.data.language);
});
function fail(error){problem=error?.message||String(error);message.hidden=false;renderMessage();notify('error',{message:problem});}
async function draw(){
    if(drawing||!count||closed||rendered===requested)return;drawing=true;
    try{
        let page;
        do{
            page=Math.max(1,Math.min(count,requested));
            if(viewer)await viewer.renderSlide(page-1);
            else {
                const parsed=new DOMParser().parseFromString(documentModel.renderPageSvg(page-1),'image/svg+xml');
                if(parsed.querySelector('parsererror'))throw Error('문서 페이지를 그리지 못했습니다.');
                parsed.querySelectorAll('script,foreignObject,iframe,audio,video').forEach(node=>node.remove());
                for(const node of parsed.querySelectorAll('*'))for(const attribute of [...node.attributes]){
                    if(/^on/i.test(attribute.name)||(/(?:href|src)$/i.test(attribute.name)&&!attribute.value.startsWith('#')&&!attribute.value.startsWith('data:image/')))node.removeAttribute(attribute.name);
                }
                const svg=parsed.documentElement;
                if(!svg.getAttribute('viewBox'))svg.setAttribute('viewBox','0 0 '+parseFloat(svg.getAttribute('width'))+' '+parseFloat(svg.getAttribute('height')));
                svg.setAttribute('width','100%');svg.setAttribute('height','100%');svg.style.background='white';host.replaceChildren(document.importNode(svg,true));
            }
            host.querySelectorAll('audio,video,iframe').forEach(node=>node.remove());
            rendered=page;host.dataset.page=String(page);message.hidden=true;notify('page',{page});
        }while(page!==requested&&!closed);
    }catch(e){fail(e);}finally{drawing=false;}
}
addEventListener('message',event=>{if(event.source!==parent||event.data?.channel!=='invide-material'||event.data.type!=='page')return;requested=Math.max(1,Math.min(count||1,Number(event.data.page)||1));draw();});
document.addEventListener('click',event=>event.preventDefault(),true);
addEventListener('pagehide',()=>{closed=true;viewer?.destroy();documentModel?.free();});
try{
    if(!source?.startsWith('blob:')||!['pptx','hwpx'].includes(kind))throw Error('지원하지 않는 자료입니다.');
    const bytes=await (await fetch(source)).arrayBuffer();
    if(bytes.byteLength>50*1024*1024)throw Error('50MB 이하 자료를 선택하세요.');
    if(kind==='pptx'){
        const {PptxViewer,RECOMMENDED_ZIP_LIMITS}=await import('./vendor/materials/pptx.mjs');
        viewer=await PptxViewer.open(bytes,host,{renderMode:'slide',fitMode:'contain',zipLimits:RECOMMENDED_ZIP_LIMITS,lazySlides:true,lazyMedia:true,externalMedia:'block',pdfjs:false});
        count=viewer.slideCount;
        // PptxViewer.open already renders slide 1.
        host.querySelectorAll('audio,video,iframe').forEach(node=>node.remove());
        rendered=1;host.dataset.page='1';message.hidden=true;
    }else{
        const {default:init,HwpDocument}=await import('./vendor/materials/rhwp.js');
        const context=document.createElement('canvas').getContext('2d');
        globalThis.measureTextWidth=(font,text)=>{context.font=font;return context.measureText(text).width;};
        await init({module_or_path:await (await fetch(new URL('vendor/materials/rhwp_bg.wasm',location.href))).arrayBuffer()});
        documentModel=new HwpDocument(new Uint8Array(bytes));count=documentModel.pageCount();
    }
    if(!count)throw Error('표시할 페이지가 없습니다.');
    requested=Math.max(1,Math.min(count,requested));await draw();if(rendered)notify('ready',{count,page:rendered});
}catch(e){fail(e);}
