const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const packagePath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
const [major, minor, patch] = pkg.version.split('.');
const display = `${major}.${minor}.${patch.padStart(3, '0')}`;
const artifactPrefix = pkg.productName.replace(/\s+/g, '-');
const htmlPath = path.join(root, 'public', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8')
    .replace(/<title>[^<]+ [\d.]+<\/title>/, `<title>${pkg.productName} ${display}</title>`)
    .replace(/Editor Ver [\d.]+/, `Editor Ver ${display}`)
    .replace(/VI MONITOR \$\{mon.id\}(?: — [\d.]+)?<\/title>/, `VI MONITOR \$\{mon.id\} — ${display}</title>`);
fs.writeFileSync(htmlPath, html);
pkg.build.win.artifactName = `${artifactPrefix}-${display}-\${arch}-Portable.\${ext}`;
pkg.build.nsis.artifactName = `${artifactPrefix}-${display}-\${arch}-Setup.exe`;
fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + '\n');
console.log(`Display version: ${display} (package ${pkg.version})`);
