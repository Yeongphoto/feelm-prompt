const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { WebSocket } = require('ws');
const { PNG } = require('pngjs');
const jsQR = require('jsqr');
const { createMobileOutput, lanAddresses } = require('../desktop/mobile-output.cjs');

test('the mobile screen offers only private IPv4 interfaces with Wi-Fi before virtual adapters', () => {
    const ip = (address, internal = false) => ({ address, family: 'IPv4', internal });
    assert.deepEqual(lanAddresses({
        vEthernet: [ip('172.18.0.1')], Ethernet: [ip('10.0.0.1'), ip('172.32.0.1'), ip('192.169.1.2')],
        'Wi-Fi': [ip('192.168.4.5'), ip('10.1.0.1', true)],
        'Loopback': [ip('127.0.0.1', true)], Public: [ip('8.8.8.8')]
    }).map(item => item.address), ['192.168.4.5', '10.0.0.1', '172.18.0.1']);
});

async function room(t) {
    const status = [];
    const service = createMobileOutput({
        addresses: () => [{ address: '127.0.0.1' }],
        notify: state => status.push(state)
    });
    t.after(() => service.stop());
    assert.equal(service.url, undefined);
    await assert.rejects(service.start('0.0.0.0'));
    const { qr } = await service.start('127.0.0.1');
    const url = new URL(service.url);
    const dial = (origin = url.origin) => new WebSocket('ws://' + url.host + '/screen', { origin });
    const join = async () => {
        const client = dial();
        await once(client, 'open');
        client.send(url.hash.slice(1));
        return client;
    };
    return { service, qr, url, dial, join, status };
}

test('QR decodes to the viewer, static files exclude project data, an invalid key or origin gets no script', async t => {
    const { service, qr, url, dial, status } = await room(t);
    const png = PNG.sync.read(Buffer.from(qr.split(',')[1], 'base64'));
    const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    assert.equal(result.data, url.href);
    assert.match(url.hash, /^#[a-zA-Z0-9_-]{32}$/);
    const page = await fetch(url);
    assert.equal(page.status, 200);
    assert.equal(page.headers.get('cache-control'), 'no-store');
    assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal((await page.text()).includes(url.hash.slice(1)), false);
    for (const route of ['/index.html', '/package.json', '/project.prt', '/screen?key=123']) {
        assert.equal((await fetch(url.origin + route)).status, 404);
    }
    await once(dial('https://example.com'), 'error');
    const bad = dial();
    await once(bad, 'open');
    bad.on('message', () => assert.fail('Unexpected data before authentication'));
    bad.send('wrong key');
    service.publish('layout', { runs: [{ text: 'secret' }] });
    assert.equal((await once(bad, 'close'))[0], 4001);
    assert.equal(status.at(-1).count, 0);
});

function collect(client) {
    const list = [];
    client.on('message', data => list.push(JSON.parse(data)));
    return async count => {
        for (let i = 0; i < 100 && list.length < count; i++) await new Promise(resolve => setTimeout(resolve, 10));
        assert.equal(list.length, count);
        return list.splice(0).map(item => item.type);
    };
}
test('home-screen launch uses a public, key-free manifest and serves local viewer resources', async t => {
    const { url } = await room(t);
    const page = await fetch(url.origin);
    assert.match(page.headers.get('content-security-policy'), /manifest-src 'self'/);
    const html = await page.text();
    assert.match(html, /rel="manifest" href="\/screen.webmanifest"/);
    assert.match(html, /name="apple-mobile-web-app-capable" content="yes"/);
    const response = await fetch(url.origin + '/screen.webmanifest');
    assert.match(response.headers.get('content-type'), /application\/manifest\+json/);
    const manifest = await response.json();
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, '/');
    assert.equal(manifest.scope, '/');
    assert.ok(!JSON.stringify(manifest).includes(url.hash.slice(1)));
    for (const route of [...manifest.icons.map(item => item.src), '/display.js', '/scan.js', '/jsQR.js', '/jsQR.LICENSE']) {
        const file = await fetch(url.origin + route);
        assert.equal(file.status, 200);
        assert.ok((await file.arrayBuffer()).byteLength > 0);
    }
});

test('home-screen address is reused with a new QR secret and falls back when another window occupies the port', async t => {
    const { service, url } = await room(t);
    const other = await room(t);
    assert.notEqual(other.url.port, url.port);
    service.stop();
    await service.start('127.0.0.1');
    const next = new URL(service.url);
    assert.equal(next.origin, url.origin);
    assert.notEqual(next.hash, url.hash);
    const old = new WebSocket('ws://' + next.host + '/screen', {origin:next.origin});
    await once(old, 'open');
    old.send(url.hash.slice(1));
    assert.equal((await once(old, 'close'))[0], 4001);
});

test('two viewers share the current layout and motion, accept clock probes only, and clear on stop', async t => {
    const { service, join, status } = await room(t);
    const first = await join();
    const read = collect(first);
    assert.deepEqual(await read(1), ['ready']);
    service.publish('layout', { runs: [{ text:'안녕하세요' }] });
    service.publish('state', { motion: { pos: -127 } });
    first.send('clock');
    assert.deepEqual(await read(3), ['layout', 'state', 'clock']);
    const second = await join();
    const readSecond = collect(second);
    assert.deepEqual(await readSecond(3), ['ready', 'layout', 'state']);
    assert.equal(status.at(-1).count, 2);
    first.send('spaceToggle');
    assert.equal((await once(first, 'close'))[0], 4002);
    service.publish('clear');
    assert.deepEqual(await readSecond(1), ['clear']);
    const third = await join();
    const readThird = collect(third);
    assert.deepEqual(await readThird(1), ['ready']);
    const closed = once(second, 'close');
    service.stop();
    assert.equal((await closed)[0], 4001);
    assert.deepEqual(status.at(-1), { enabled:false, count:0 });
    assert.equal(service.url, undefined);
});
