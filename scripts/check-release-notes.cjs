const pkg = require('../package.json');
const notes = require('../public/update-notes.json');
const version = pkg.version.split('.').map((part, index) => index === 2 ? part.padStart(3, '0') : part).join('.');
if (notes.version !== version || typeof notes.summary !== 'string' || !notes.summary.trim()
    || !Array.isArray(notes.changes) || !notes.changes.length || notes.changes.some(item => typeof item !== 'string' || !item.trim())) {
    throw new Error('Update public/update-notes.json with this version and user-facing changes before building.');
}
console.log('User-facing release notes: ' + version);
