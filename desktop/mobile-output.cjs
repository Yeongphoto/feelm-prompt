const http = require('node:http');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const QRCode = require('qrcode');
const viewerPort = 41875;

function isPrivate(address) {
    return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address);
}

function lanAddresses(interfaces = os.networkInterfaces()) {
    const addresses = [];
    for (const [name, entries] of Object.entries(interfaces)) {
        for (const { family, address, internal } of entries || []) {
            if (!internal && family === 'IPv4' && isPrivate(address)) addresses.push({ name, address });
        }
    }
    // Prefer physical Wi-Fi and Ethernet to virtual adapters. The editor can override this.
    const score = item => /virtual|vethernet|vmware|vpn|wsl|docker/i.test(item.name) ? 2
        : /wi-fi|wireless|무선/i.test(item.name) ? 0 : 1;
    return addresses.sort((a, b) => score(a) - score(b));
}

// Only the viewer and its local dependencies are public. Never serve a directory or a project.
function viewerAssets() {
    const assets = new Map();
    for (const [route, file, type] of [
        ['/', 'mobile/screen.html', 'text/html'],
        ['/screen.webmanifest', 'mobile/screen.webmanifest', 'application/manifest+json'],
        ['/screen.css', 'mobile/screen.css', 'text/css'],
        ['/ui-language.js', '../public/ui-language.js', 'text/javascript'],
        ['/screen.js', 'mobile/screen.js', 'text/javascript'],
        ['/display.js', 'mobile/display.js', 'text/javascript'],
        ['/scan.js', 'mobile/scan.js', 'text/javascript'],
        ['/playback-clock.js', '../public/playback-clock.js', 'text/javascript'],
        ['/feelm-prompt.png', '../public/feelm-prompt.png', 'image/png'],
        ['/feelm-prompt.svg', '../public/feelm-prompt.svg', 'image/svg+xml']
    ]) assets.set(route, { bytes: fs.readFileSync(path.join(__dirname, file)), type });
    assets.set('/jsQR.js', { bytes: fs.readFileSync(require.resolve('jsqr')), type: 'text/javascript' });
    assets.set('/jsQR.LICENSE', { bytes: fs.readFileSync(require.resolve('jsqr/LICENSE')), type: 'text/plain' });
    return assets;
}

// Keep the home-screen icon usable across sessions. The QR secret still rotates every time.
function listen(server, address, port) {
    return new Promise((resolve, reject) => {
        function failed(error) {
            server.off('listening', ready);
            reject(error);
        }
        function ready() {
            server.off('error', failed);
            resolve();
        }
        server.once('error', failed);
        server.once('listening', ready);
        server.listen(port, address);
    });
}

function createMobileOutput({ addresses = lanAddresses, getLanguage = () => 'ko', notify = () => {} } = {}) {
    let active;
    function stop() {
        const room = active;
        if (!room) return;
        active = null;
        clearInterval(room.timer);
        for (const client of room.sockets.clients) {
            client.close(4001, 'Stopped');
            setTimeout(() => client.terminate(), 500).unref();
        }
        room.sockets.close();
        room.server.close();
        room.server.closeAllConnections();
        notify({ enabled: false, count: 0 });
    }

    function publish(type, value) {
        const room = active;
        if (!room || !room.viewers.size || !['layout', 'state', 'clear', 'language'].includes(type)) return;
        if (type === 'language' && value !== getLanguage()) return;
        if (type === 'clear') room.layout = room.state = null;
        const data = JSON.stringify({ type, value });
        if (type === 'layout' || type === 'state') room[type] = data;
        for (const ws of room.viewers) {
            if (ws.readyState !== WebSocket.OPEN) continue;
            // A slow client must not accumulate multiple copies of an image-heavy script.
            if (ws.bufferedAmount > 64 * 1024 * 1024) ws.terminate();
            else ws.send(data);
        }
    }

    async function start(address) {
        if (!addresses().some(item => item.address === address)) throw Error('사용 가능한 네트워크를 다시 선택하세요.');
        stop();
        const token = randomBytes(24).toString('base64url');
        const files = viewerAssets();
        const viewers = new Set();
        const sockets = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 128 });
        const allowPeer = req => req.headers.host === host && (
            isPrivate(req.socket.remoteAddress) || (address === '127.0.0.1' && req.socket.remoteAddress === address));
        let host;
        const server = http.createServer({ headersTimeout: 5000, requestTimeout: 5000 }, (req, res) => {
            const asset = files.get(req.url);
            if (!allowPeer(req) || req.method !== 'GET' || !asset) {
                res.writeHead(404).end();
                return;
            }
            let content = asset.bytes;
            if (req.url === '/') content = content.toString().replace('lang="ko"', 'lang="' + getLanguage() + '"');
            if (req.url === '/screen.webmanifest') content = JSON.stringify({ ...JSON.parse(content), lang: getLanguage() });
            res.writeHead(200, {
                'Content-Type': asset.type + '; charset=utf-8',
                'Cache-Control': 'no-store',
                'X-Content-Type-Options': 'nosniff',
                'Referrer-Policy': 'no-referrer',
                'Content-Security-Policy': "default-src 'none'; manifest-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src ws://" + host + "; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
            }).end(content);
        });
        const room = active = { server, sockets, viewers };
        const report = () => {
            if (active !== room) return;
            if (!viewers.size) room.layout = room.state = null;
            notify({ enabled: true, count: viewers.size });
        };
        server.maxConnections = 32;
        server.on('upgrade', (req, socket, head) => {
            if (active !== room || req.url !== '/screen' || !allowPeer(req)
                || req.headers.origin !== 'http://' + host || sockets.clients.size >= 12) {
                socket.destroy();
                return;
            }
            sockets.handleUpgrade(req, socket, head, ws => {
                ws.on('error', () => ws.terminate());
                ws.alive = true;
                ws.on('pong', () => { ws.alive = true; });
                const timeout = setTimeout(() => ws.terminate(), 5000);
                ws.on('close', () => {
                    clearTimeout(timeout);
                    if (viewers.delete(ws)) report();
                });
                let lastProbe = -Infinity;
                ws.on('message', (bytes, binary) => {
                    if (active !== room || binary) return ws.close(4001);
                    const message = bytes.toString();
                    if (!viewers.has(ws)) {
                        if (message !== token) return ws.close(4001, 'Invalid QR');
                        clearTimeout(timeout);
                        viewers.add(ws);
                        ws.send(JSON.stringify({ type: 'ready', language: getLanguage(), now: performance.timeOrigin + performance.now() }));
                        if (room.layout) ws.send(room.layout);
                        if (room.state) ws.send(room.state);
                        report();
                        return;
                    }
                    // Read-only channel. No client message is forwarded to Electron.
                    if (message !== 'clock' || performance.now() - lastProbe < 100) return ws.close(4002);
                    lastProbe = performance.now();
                    ws.send(JSON.stringify({ type: 'clock', now: performance.timeOrigin + lastProbe }));
                });
            });
        });
        try {
            try { await listen(server, address, viewerPort); }
            catch (error) {
                if (active !== room || !['EADDRINUSE', 'EACCES'].includes(error.code)) throw error;
                await listen(server, address, 0);
            }
            if (active !== room) {
                server.close();
                throw Error('연결을 취소했습니다.');
            }
            server.on('error', () => { if (active === room) stop(); });
            host = address + ':' + server.address().port;
            room.url = 'http://' + host + '/#' + token;
            const qr = await QRCode.toDataURL(room.url, { errorCorrectionLevel: 'M', margin: 4, scale: 8 });
            if (active !== room) throw Error('연결을 취소했습니다.');
            room.timer = setInterval(() => {
                for (const ws of sockets.clients) {
                    if (!ws.alive) ws.terminate();
                    else if (ws.readyState === WebSocket.OPEN) { ws.alive = false; ws.ping(); }
                }
            }, 5000);
            report();
            return { qr, address, count: viewers.size };
        } catch (error) {
            if (active === room) stop();
            throw error;
        }
    }
    return { addresses, start, stop, publish, get url() { return active?.url; } };
}

module.exports = { createMobileOutput, lanAddresses };
