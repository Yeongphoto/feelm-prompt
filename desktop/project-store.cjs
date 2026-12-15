const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const format = require('../public/project-format.js');

function createProjectStore({ dialog, parent, t = source => source, initialPath = null }) {
    let currentPath = initialPath;
    let pendingOpen = null;
    const saveFilters = [{ get name() { return t('FEELM PROMPT 프로젝트'); }, extensions: ['prt'] }];
    const openFilters = [{ get name() { return t('FEELM PROMPT 프로젝트'); }, extensions: ['prt', 'invide'] }];
    async function save({ contents, saveAs = false, suggestedName = t('제목 없음.prt') }) {
        if (Buffer.byteLength(contents, 'utf8') > format.MAX_BYTES) throw new Error('프로젝트 파일은 50MB 이하만 저장할 수 있습니다.');
        format.parse(contents);
        let target = currentPath;
        if (saveAs || !target) {
            const result = await dialog.showSaveDialog(parent(), {
                title: t(saveAs ? '프로젝트 다른 이름으로 저장' : '프로젝트 저장'), filters:saveFilters,
                defaultPath: (currentPath || path.basename(suggestedName)).replace(/\.invide$/i,'.prt'), properties: ['showOverwriteConfirmation']
            });
            if (result.canceled || !result.filePath) return { canceled: true };
            target = result.filePath;
            target = target.replace(/\.invide$/i,'.prt');
            if (!target.toLowerCase().endsWith('.prt')) target += '.prt';
        }
        const temporary = path.join(path.dirname(target), '.' + path.basename(target) + '.' + randomUUID() + '.tmp');
        try {
            const handle = await fs.open(temporary, 'wx');
            try { await handle.writeFile(contents, 'utf8'); await handle.sync(); }
            finally { await handle.close(); }
            await fs.rename(temporary, target);
        } finally { await fs.unlink(temporary).catch(() => {}); }
        currentPath = target;
        return { canceled: false, name: path.basename(target), path: target };
    }
    async function open() {
        const result = await dialog.showOpenDialog(parent(), {
            title: t('프로젝트 불러오기'), filters:openFilters, properties: ['openFile']
        });
        if (result.canceled || !result.filePaths?.length) return { canceled: true };
        const target = result.filePaths[0];
        if ((await fs.stat(target)).size > format.MAX_BYTES) throw new Error('프로젝트 파일은 50MB 이하만 불러올 수 있습니다.');
        const contents = await fs.readFile(target, 'utf8');
        format.parse(contents);
        const token = randomUUID();
        pendingOpen = { token, path: target };
        return { canceled: false, contents, token, name: path.basename(target) };
    }
    function acceptOpen(token) {
        if (!pendingOpen || token !== pendingOpen.token) throw new Error('불러오기 요청이 만료되었습니다.');
        currentPath = pendingOpen.path;
        pendingOpen = null;
    }
    function reset() { currentPath = null; pendingOpen = null; }
    return { save, open, acceptOpen, reset };
}
module.exports = { createProjectStore };
