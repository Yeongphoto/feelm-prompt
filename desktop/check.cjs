const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const { edition } = require('./edition.cjs');
const output = path.join(root, 'release', edition.display, 'verification', 'desktop-smoke.json');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, JSON.stringify({ ok: false, pending: true }));
console.log('Native display check: test windows will briefly appear and close automatically.');
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const result = spawnSync(require('electron'), [root, '--smoke-test=' + output], {
    cwd: root, env, windowsHide: true, stdio: 'inherit', timeout: 150000
});
const report = JSON.parse(fs.readFileSync(output, 'utf8'));
console.log(JSON.stringify(report, null, 2));
if (result.error) console.error(result.error.message);
process.exit(report.ok && !result.error && result.status === 0 ? 0 : 1);
