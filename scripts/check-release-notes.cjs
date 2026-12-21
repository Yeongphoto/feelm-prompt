const notes = require('../public/update-notes.json');
const {display:version} = require('../desktop/edition.cjs').edition;
if (notes.version !== version || typeof notes.summary !== 'string' || !notes.summary.trim()
    || !Array.isArray(notes.changes) || !notes.changes.length || notes.changes.some(item => typeof item !== 'string' || !item.trim())) {
    throw new Error('Update public/update-notes.json with this version and user-facing changes before building.');
}
console.log('User-facing release notes: ' + version);
