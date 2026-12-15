function createMaterialFrame(host,baseUrl) {
    let iframe=null,url='',kind='',pending=null,page=1,ready=false,sentPage=0;
    function sendPage(){if(ready&&sentPage!==page){sentPage=page;iframe.contentWindow.postMessage({channel:'invide-material',type:'page',page},'*');}}
    const receive=event=>{
        if(!iframe||event.source!==iframe.contentWindow||event.data?.channel!=='invide-material')return;
        if(event.data.type==='error'&&pending){clearTimeout(pending.timer);pending.reject(Error(event.data.message));pending=null;}
        if(event.data.type==='ready'){ready=true;sentPage=event.data.page||0;sendPage();if(pending){clearTimeout(pending.timer);pending.resolve(event.data.count);pending=null;}}
    };
    function updateLanguage() {
        if (!iframe) return;
        iframe.title=t('강의 자료 보기');
        iframe.contentWindow?.postMessage({channel:'invide-material', type:'language', language:PromptUI.language},'*');
    }
    addEventListener('ui-language', updateLanguage);
    addEventListener('message',receive);
    function reset(){ready=false;sentPage=0;if(pending){clearTimeout(pending.timer);pending.reject(Error('자료 열기가 취소되었습니다.'));pending=null;}iframe?.remove();iframe=null;url='';}
    return {
        async show(state){
            page=state.page||1;
            if(url===state.url&&kind===state.kind&&iframe){sendPage();return;}
            reset();url=state.url;kind=state.kind;
            iframe=document.createElement('iframe');iframe.title=t('강의 자료 보기');iframe.onload=updateLanguage;iframe.tabIndex=-1;
            iframe.setAttribute('sandbox','allow-scripts allow-same-origin');
            iframe.style.cssText='display:block;border:0;width:100%;height:100%;pointer-events:none;background:#000';
            const source=new URL('material-viewer.html',baseUrl);source.searchParams.set('language',PromptUI.language);source.searchParams.set('source',url);source.searchParams.set('kind',kind);source.searchParams.set('page',String(state.page||1));
            const ready=new Promise((resolve,reject)=>{pending={resolve,reject,timer:setTimeout(()=>{if(pending){pending=null;reject(Error('자료 표시 시간이 초과되었습니다.'));}},60000)};});
            iframe.src=source.href;host.append(iframe);return ready;
        },
        destroy(){reset();removeEventListener('ui-language',updateLanguage);removeEventListener('message',receive);}
    };
}
