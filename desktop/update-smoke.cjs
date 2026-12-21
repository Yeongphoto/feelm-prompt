const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
async function run({ editor, output, report }) {
    const semver = require('semver');
    const {edition} = require('./edition.cjs');
    const futureVersion = semver.inc(require('../package.json').version, edition.beta ? 'prerelease' : 'patch');
    await editor.webContents.executeJavaScript("document.querySelector('#app-updates [data-details]').click();new Promise(resolve=>setTimeout(resolve,250))");
    assert.equal(await editor.webContents.executeJavaScript("document.getElementById('update-dialog').open"),true);
    const visibleNotes = await editor.webContents.executeJavaScript("Array.from(document.querySelectorAll('#update-notes li'), item => item.textContent)");
    assert.deepEqual(visibleNotes, require('../public/update-notes.json').changes);
    await editor.webContents.capturePage().then(image=>fs.writeFileSync(path.join(path.dirname(output),'desktop-smoke-update-current.png'),image.toPNG()));
    editor.webContents.send('teleprompter:update-state',{phase:'downloading',version:futureVersion,percent:67,
        releaseNotes:'<p>읽기 편의 개선</p><ul><li>대본을 더 편하게 읽을 수 있습니다.</li></ul><script>window.releaseInjected=1</script>'});
    await editor.webContents.executeJavaScript('new Promise(resolve=>setTimeout(resolve,50))');
    assert.equal(await editor.webContents.executeJavaScript("document.getElementById('update-progress').value===67&&!window.releaseInjected&&!document.querySelector('#update-notes script')&&document.getElementById('update-notes').textContent.includes('더 편하게')"),true);
    assert.ok((await editor.webContents.executeJavaScript("document.querySelector('[data-new]').textContent")).includes(require('../public/version.js')(futureVersion)));
    editor.webContents.send('teleprompter:update-state',{phase:'ready',version:futureVersion,percent:100,releaseNotes:'<p>대본을 더 편하게 읽을 수 있습니다.</p>'});
    await editor.webContents.executeJavaScript('new Promise(resolve=>setTimeout(resolve,50))');
    assert.equal(await editor.webContents.executeJavaScript("!document.querySelector('#update-dialog [data-apply]').hidden&&document.querySelector('#update-dialog [data-action]').hidden"),true);
    await editor.webContents.capturePage().then(image=>fs.writeFileSync(path.join(path.dirname(output),'desktop-smoke-update-ready.png'),image.toPNG()));
    await editor.webContents.executeJavaScript("document.querySelector('#update-dialog [data-dismiss]').click();document.querySelector('#app-updates [data-details]').click();true");
    assert.equal(await editor.webContents.executeJavaScript("document.getElementById('update-dialog').open"),true);
    await editor.webContents.executeJavaScript("document.getElementById('update-dialog').close();true");
    report.updateDialogPreviewProgressNotesAndReopen=true;
}
module.exports={run};
