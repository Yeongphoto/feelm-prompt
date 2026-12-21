const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const packagePath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
const {edition} = require('../desktop/edition.cjs');
const {display, beta, productName, name, appId, prefix} = edition;
pkg.name = name;
pkg.productName = productName;
pkg.build.appId = appId;
pkg.build.directories.output = 'release/' + display;
pkg.build.win.icon = 'public/' + name + '.png';
pkg.build.nsis.include = beta ? 'desktop/installer-beta.nsh' : 'desktop/installer.nsh';
pkg.build.nsis.allowToChangeInstallationDirectory = !beta;
const github = pkg.build.publish.find(p => p.provider === 'github');
github.releaseType = beta ? 'prerelease' : 'release';
github.channel = edition.channel;
const lockPath = path.join(root, 'package-lock.json');
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
if (lock.name !== name || lock.packages[''].name !== name || lock.version !== pkg.version || lock.packages[''].version !== pkg.version) {
    lock.name = lock.packages[''].name = name;
    lock.version = lock.packages[''].version = pkg.version;
    fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
}
const htmlPath = path.join(root, 'public', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8')
    .replace(/<title>FEELM PROMPT[^<]*<\/title>/, `<title>${productName} ${display}</title>`)
    .replace(/Editor Ver [^<]+<\/span>/, `Editor Ver ${display}</span>`)
    .replace(/VI MONITOR \$\{mon.id\}[^<]*<\/title>/, `VI MONITOR \${mon.id} — ${display}</title>`)
    .replace(/href="feelm-prompt(-beta)?\.svg"/, `href="${name}.svg"`)
    .replace(/data-edition="(beta|stable)"/, `data-edition="${beta ? 'beta' : 'stable'}"`)
    .replace(/class="update-eyebrow">FEELM PROMPT( BETA)?</g, `class="update-eyebrow">${productName}<`);
fs.writeFileSync(htmlPath, html);
pkg.build.win.artifactName = `${prefix}-\${arch}-Portable.\${ext}`;
pkg.build.nsis.artifactName = `${prefix}-\${arch}-Setup.exe`;
fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + '\n');
console.log(`Display version: ${display} (package ${pkg.version})`);
