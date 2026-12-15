(function () {
    const input = document.getElementById('scriptInput');
    const status = document.getElementById('image-status');
    const pending = new Set();
    let generation = 0;
    const raster = /^image\/(png|jpeg|gif|webp|bmp|avif)$/i;
    const embedded = /^data:image\/(png|jpeg|gif|webp|bmp|avif);base64,[a-z0-9+/=\s]+$/i;
    const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
    function safeSource(source) {
        return embedded.test(source) || /^(https?:\/\/|blob:)/i.test(source);
    }
    let lastMessage = '';
    function message(text) { lastMessage = text; status.textContent = t(text); }
    addEventListener('ui-language', () => message(lastMessage));
    async function toData(blob) {
        if (!raster.test(blob.type)) throw new Error('PNG·JPEG·GIF·WebP·BMP·AVIF 이미지 파일을 사용하세요.');
        if (blob.size > MAX_IMAGE_BYTES) throw new Error('이미지 한 장은 10MB 이하로 붙여넣어 주세요.');
        const data = await new Promise((resolve, reject) => {
            const reader = new FileReader(); reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('이미지 파일을 읽지 못했습니다.')); reader.readAsDataURL(blob);
        });
        const probe = new Image(); probe.src = data;
        await probe.decode().catch(() => { throw new Error('이미지 파일이 손상되었거나 지원되지 않습니다.'); });
        return data;
    }
    async function embed(root) {
        for (const img of root.querySelectorAll('img')) {
            const source = img.getAttribute('src') || '';
            if (embedded.test(source)) continue;
            if (!safeSource(source)) throw new Error('이미지 파일을 복사해 다시 붙여넣어 주세요.');
            try {
                const response = await fetch(source, { signal: AbortSignal.timeout(15000), credentials: 'omit' });
                if (!response.ok) throw new Error('이미지 다운로드 실패');
                const data = await toData(await response.blob());
                // An edit or new project may have removed/replaced this image during conversion.
                if (root.contains(img) && img.getAttribute('src') === source) img.src = data;
            } catch (cause) {
                throw new Error('외부 이미지를 포함하지 못했습니다. 이미지 파일을 복사해 다시 붙여넣어 주세요.', {cause});
            }
        }
    }
    async function prepare() {
        await Promise.all([...pending]);
        const before = input.innerHTML;
        await embed(input);
        if (input.innerHTML !== before) input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    async function embedHtml(html) {
        if (!/<img\b/i.test(html)) return html;
        const template = document.createElement('template'); template.innerHTML = html;
        await embed(template.content); return template.innerHTML;
    }
    function track(work) {
        const revision = generation;
        pending.add(work); message('이미지를 파일에 포함하는 중…');
        work.then(() => { if (revision === generation) message('이미지 포함 완료'); }, cause => { if (revision === generation) message(cause.message); })
            .finally(() => pending.delete(work));
    }
    input.addEventListener('paste', event => {
        const clipboard = event.clipboardData;
        if (!clipboard) return;
        const html = clipboard.getData('text/html');
        const files = [...clipboard.items].filter(item => item.kind === 'file' && item.type.startsWith('image/'))
            .map(item => item.getAsFile()).filter(Boolean);
        const selection = window.getSelection();
        const range = selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
        const revision = generation;
        function insert(html) {
            if (revision !== generation || !range || !input.contains(range.commonAncestorContainer)) return;
            input.focus(); selection.removeAllRanges(); selection.addRange(range);
            document.execCommand('insertHTML', false, html);
            input.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (html) {
            // Keep rich text and its image positions, removing executable markup before insertion.
            event.preventDefault();
            const template = document.createElement('template'); template.innerHTML = html;
            const images = [...template.content.querySelectorAll('img')];
            const urls = [];
            // Clipboard image bytes take precedence over a remote/local reference when pairing is unambiguous.
            if (files.length && images.length === files.length) images.forEach((img, index) => {
                const url = URL.createObjectURL(files[index]); urls.push(url); img.setAttribute('src', url);
            });
            const unsupported = images.some(img => !safeSource(img.getAttribute('src') || ''));
            template.innerHTML = window.projectFiles.sanitizeScript(template.innerHTML);
            if (template.content.querySelector('img')) track((async () => {
                try { await embed(template.content); }
                catch (cause) { insert(template.innerHTML); throw cause; }
                insert(template.innerHTML);
            })().finally(() => urls.forEach(url => URL.revokeObjectURL(url))));
            else insert(template.innerHTML);
            if (unsupported) message('붙여넣을 수 없는 이미지 주소입니다. 이미지 파일을 복사해 다시 붙여넣어 주세요.');
        } else if (files.length) {
            event.preventDefault();
            track((async () => {
                const sources = await Promise.all(files.map(toData));
                insert(sources.map(src => '<img src="' + src + '" alt="">').join(''));
            })());
        }
    });
    window.scriptImages = { safeSource, prepare, embedHtml, cancel() { generation++; pending.clear(); message(''); } };
})();
