const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const pkg = require('../package.json');
const { owner, repo: repository } = pkg.build.publish.find(target => target.provider === 'github');
const repo = owner + '/' + repository;
const display = pkg.version.split('.').map((part, index) => index === 2 ? part.padStart(3, '0') : part).join('.');
const dir = path.resolve(__dirname, '..', 'release', display);
const installer = pkg.build.nsis.artifactName.replace('${arch}', 'x64');
const portable = pkg.build.win.artifactName.replace('${arch}', 'x64').replace('${ext}', 'zip');
const files = [installer, installer + '.blockmap', portable, 'latest.yml'].map(name => path.join(dir, name));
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
const sourceTag = 'v' + display;
const target = gh(['api', 'repos/' + repo + '/commits/' + sourceTag, '--jq', '.sha']).stdout.trim();
const head = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true });
if (head.error || head.status || !/^[a-f0-9]{40}$/.test(target) || head.stdout.trim() !== target) {
    throw new Error('Check out the source commit for ' + sourceTag + ' before uploading its release.');
}
const releaseRef = 'refs/tags/' + tag;
const matchingRefs = JSON.parse(gh(['api', 'repos/' + repo + '/git/matching-refs/tags/' + tag]).stdout);
if (matchingRefs.some(ref => ref.ref === releaseRef)) {
    const taggedCommit = gh(['api', 'repos/' + repo + '/commits/' + tag, '--jq', '.sha']).stdout.trim();
    if (taggedCommit !== target) throw new Error('Release tag does not point to ' + sourceTag);
}
const notes = path.join(dir, 'release-notes.md');
const title = pkg.productName + ' ' + display;
require('./check-release-notes.cjs');
const userNotes = require('../public/update-notes.json');
fs.writeFileSync(notes, '# ' + title + '\n\n' + userNotes.summary + '\n\n' + userNotes.changes.map(item => '- ' + item).join('\n')
    + '\n\n자동 업데이트는 Setup으로 설치한 앱에서 지원합니다. 포터블 ZIP은 수동 교체하세요.\n');
if (existing.status) gh(['release', 'create', tag, '--repo', repo, '--target', target, '--draft', '--title', title, '--notes-file', notes]);
else gh(['release', 'edit', tag, '--repo', repo, '--target', target, '--title', title, '--notes-file', notes]);
gh(['release', 'upload', tag, '--repo', repo, '--clobber', ...files]);
if (process.argv.includes('--publish')) gh(['release', 'edit', tag, '--repo', repo, '--draft=false', '--latest']);
console.log(gh(['release', 'view', tag, '--repo', repo, '--json', 'url', '--jq', '.url']).stdout.trim());
