const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const pkg = require('../package.json');
const repo = 'Yeongphoto/invide-teleprompter-releases';
const display = pkg.version.split('.').map((part, index) => index === 2 ? part.padStart(3, '0') : part).join('.');
const dir = path.resolve(__dirname, '..', 'release', display);
const files = [`INVIDE-Teleprompter-${display}-x64-Setup.exe`, `INVIDE-Teleprompter-${display}-x64-Setup.exe.blockmap`,
    `INVIDE-Teleprompter-${display}-x64-Portable.zip`, 'latest.yml'].map(name => path.join(dir, name));
for (const file of files) if (!fs.existsSync(file)) throw new Error('Missing release asset: ' + file);
const metadata = require('js-yaml').load(fs.readFileSync(files[3], 'utf8'));
if (metadata.version !== pkg.version || metadata.path !== path.basename(files[0])) throw new Error('Release metadata does not match package');
const digest = crypto.createHash('sha512').update(fs.readFileSync(files[0])).digest('base64');
if (metadata.sha512 !== digest) throw new Error('Installer checksum does not match latest.yml');
const tag = 'v' + pkg.version;
function gh(args, allowFailure = false) {
    const result = spawnSync('gh', args, { encoding: 'utf8', windowsHide: true });
    if (result.error) throw result.error;
    if (result.status && !allowFailure) throw new Error(result.stderr.trim());
    return result;
}
const existing = gh(['release', 'view', tag, '--repo', repo, '--json', 'isDraft'], true);
if (!existing.status && !JSON.parse(existing.stdout).isDraft) throw new Error('Already published; use a new version.');
const notes = path.join(dir, 'release-notes.md');
const changelog = fs.readFileSync(path.resolve(__dirname, '..', 'CHANGELOG.md'), 'utf8');
const section = changelog.split('## ' + display + ' — ')[1]?.split('\n## ')[0];
if (!section) throw new Error('Missing changelog section');
fs.writeFileSync(notes, '# INVIDE Teleprompter ' + display + '\n\n' + section.split('\n').slice(1).join('\n').trim()
    + '\n\n자동 업데이트는 Setup으로 설치한 앱에서 지원합니다. 포터블 ZIP은 수동 교체하세요.\n');
if (existing.status) gh(['release', 'create', tag, '--repo', repo, '--target', 'main', '--draft', '--title', 'INVIDE Teleprompter ' + display, '--notes-file', notes]);
gh(['release', 'upload', tag, '--repo', repo, '--clobber', ...files]);
if (process.argv.includes('--publish')) gh(['release', 'edit', tag, '--repo', repo, '--draft=false', '--latest']);
console.log(gh(['release', 'view', tag, '--repo', repo, '--json', 'url', '--jq', '.url']).stdout.trim());
