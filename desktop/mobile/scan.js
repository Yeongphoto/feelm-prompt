// A home-screen launch may not share the original tab's session. Decode a new QR locally.
// Only the fragment from this PC's own viewer URL may be used for the existing WebSocket.
function enableViewerScan(onKey) {
    const file = document.getElementById('photo'), scan = document.getElementById('scan');
    const hint = document.getElementById('hint');
    function decoder() {
        if (window.jsQR) return Promise.resolve(window.jsQR);
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = '/jsQR.js';
            script.onload = () => resolve(window.jsQR);
            script.onerror = reject;
            document.head.append(script);
        });
    }
    scan.onclick = () => file.click();
    file.onchange = async () => {
        const photo = file.files[0];
        if (!photo) return;
        file.value = '';
        scan.disabled = true;
        hint.textContent = t('QR 코드를 확인하고 있습니다…');
        const url = URL.createObjectURL(photo);
        try {
            const image = new Image();
            image.src = url;
            await image.decode();
            const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(image.naturalWidth * scale);
            canvas.height = Math.round(image.naturalHeight * scale);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
            const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decode = await decoder();
            const result = decode(pixels.data, pixels.width, pixels.height, { inversionAttempts:'dontInvert' });
            const link = new URL(result?.data);
            if (link.origin !== location.origin || link.pathname !== '/' || link.search
                || link.username || link.password || !/^#[A-Za-z0-9_-]{32}$/.test(link.hash)) {
                hint.textContent = t('현재 PC의 QR 코드를 촬영하세요. 주소가 바뀌었다면 새 QR을 브라우저에서 열어 홈 화면에 다시 추가하세요.');
                return;
            }
            onKey(link.hash.slice(1));
        } catch {
            hint.textContent = t('QR 코드를 읽지 못했습니다. PC 화면의 코드 전체가 선명하게 보이도록 다시 촬영하세요.');
        } finally {
            scan.disabled = false;
            URL.revokeObjectURL(url);
        }
    };
}
