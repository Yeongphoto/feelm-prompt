const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const format = require('../public/project-format.js');
const { createTakeRecorder, textFingerprint } = require('../public/take-recorder.js');
const { createProjectStore } = require('../desktop/project-store.cjs');

function fixture() {
    let now = 0;
    const recorder = createTakeRecorder({ now: () => now });
    const html = '<div><b>대본 한글</b><br>다음 줄</div>', text = '대본 한글다음 줄';
    recorder.start({ html, text });
    recorder.observe({ hash: textFingerprint(text), offset: 0, lineOffset: 0 });
    recorder.setPlayback({ playing: true, speed: 2 });
    now = 1000;
    recorder.observe({ hash: textFingerprint(text), offset: 5, lineOffset: 0.25 });
    recorder.setPlayback({ playing: false, speed: 2 });
    return {
        kind: format.KIND, formatVersion: 1, script: { html },
        settings: { align: 'left', size: 80, lineHeight: 1.2, margin: 10, speed: 2,
            monitors: [1, 2, 3].map(id => ({ id, enabled: id === 1, mirrorX: false, flipY: false })) },
        view: { editorRatio: 0, caret: { path: [0, 0, 0], offset: 2 } }, records: recorder.exportData()
    };
}

test('common project format round-trips script, settings, clocks, samples and T markers', () => {
    const source = fixture();
    assert.deepEqual(format.parse(format.stringify(source)), source);
    assert.equal(source.records.takes[0].markers[0].id, 'T1');
    assert.equal(source.records.takes[0].readingMs, 1000);
});
test('Take recording choice round-trips and legacy projects remain accepted',()=>{
    const source=fixture();
    assert.equal(format.parse(format.stringify(source)).settings.takeEnabled,undefined);
    for(const enabled of [true,false]) {
        source.settings.takeEnabled=enabled;
        assert.equal(format.parse(format.stringify(source)).settings.takeEnabled,enabled);
    }
    source.settings.takeEnabled='OFF';assert.throws(()=>format.stringify(source));
});
test('invalid, future and incomplete project files fail before restoration', () => {
    assert.throws(() => format.parse('<html>legacy script</html>'));
    for (const mutate of [p => p.formatVersion = 2, p => p.kind = 'other',
        p => p.records.takes[0].segments[0].samples = null, p => p.settings.speed = 999,
        p => p.records.takes[0].scriptVersions = [], p => p.records.sessions = []]) {
        const p = fixture(); mutate(p); assert.throws(() => format.stringify(p));
    }
});
test('records from before T/E stamps and samples remain savable without inventing positions', () => {
    const project=fixture();
    const old=project.records.takes[0];
    delete old.markers;delete old.scriptVersions;
    old.segments.forEach(segment=>{delete segment.samples;delete segment.revision;});
    old.status='ended';
    const recorder=createTakeRecorder({load:()=>project.records});
    project.records=recorder.exportData();
    format.parse(format.stringify(project));
    assert.equal(project.records.takes[0].durationMs,1000);
    assert.equal(project.records.takes[0].readingMs,1000);
    assert.deepEqual(project.records.takes[0].markers,[]);
    assert.deepEqual(project.records.takes[0].segments[0].samples,[]);
});
test('saved active take resumes at checkpoint, excludes offline time and creates the next T', () => {
    const project = format.parse(format.stringify(fixture()));
    let now = 900000;
    const recorder = createTakeRecorder({ load: () => project.records, now: () => now, resumeSavedTake: true });
    assert.equal(recorder.snapshot().recording, false);
    now += 30000;
    assert.equal(recorder.snapshot().durationMs, 1000);
    assert.equal(recorder.resumeSavedTake(), true);
    recorder.observe({ hash: textFingerprint('대본 한글다음 줄'), offset: 5, lineOffset: 0.25 });
    recorder.setPlayback({ playing: true, speed: 2 });
    now += 500;
    assert.equal(recorder.snapshot().durationMs, 1500);
    assert.equal(recorder.snapshot().readingMs, 1500);
    assert.deepEqual(recorder.snapshot().markers.map(m => m.id), ['T1', 'T2']);
    assert.equal(recorder.snapshot().number, 1);
    recorder.resetSession();
    assert.equal(recorder.resumeSavedTake(), false);
});
test('an ended take after a recovered take is not resumed', () => {
    const p = fixture();
    const old = p.records.takes[0]; old.status = 'interrupted'; old.reason = '복구: 마지막 저장 시점에서 중단';
    p.records.takes.push({ ...structuredClone(old), id: 'next', number: 2, status: 'ended' });
    const recorder = createTakeRecorder({ load: () => p.records, resumeSavedTake: true });
    assert.equal(recorder.resumeSavedTake(), false);
    assert.equal(recorder.snapshot().number, 2);
});
test('native save overwrites chosen file; Save As keeps original; canceled/invalid open preserves destination', async () => {
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'invide-project-'));
    const a = path.join(folder, '원본.prt'), b = path.join(folder, '다른 이름.prt'), invalid = path.join(folder, 'invalid.prt');
    let nextSave = a, nextOpen = a, saveDialogs = 0, saveOptions;
    const store = createProjectStore({ parent: () => null, dialog: {
        showSaveDialog: async (_parent, options) => { saveDialogs++; saveOptions=options; return nextSave ? { filePath: nextSave } : { canceled: true }; },
        showOpenDialog: async () => nextOpen ? { filePaths: [nextOpen] } : { canceled: true }
    } });
    try {
        const p = fixture(), contents = format.stringify(p);
        await store.save({ contents });
        p.script.html = '<div>수정 대본</div>';
        const changed = format.stringify(p);
        await store.save({ contents: changed });
        assert.equal(saveDialogs, 1); assert.equal(await fs.readFile(a, 'utf8'), changed);
        nextSave = b;
        await store.save({ contents, saveAs: true });
        assert.equal(await fs.readFile(a, 'utf8'), changed); assert.equal(await fs.readFile(b, 'utf8'), contents);
        nextSave = null;
        assert.equal((await store.save({ contents: changed, saveAs: true })).canceled, true);
        await store.save({ contents: changed });
        assert.equal(await fs.readFile(b, 'utf8'), changed);
        await fs.writeFile(invalid, '{bad'); nextOpen = invalid;
        await assert.rejects(store.open());
        await store.save({ contents }); assert.equal(await fs.readFile(b, 'utf8'), contents);
        nextOpen = a; const opened = await store.open();
        await store.save({ contents }); assert.equal(await fs.readFile(a, 'utf8'), changed);
        store.acceptOpen(opened.token); await store.save({ contents });
        assert.equal(await fs.readFile(a, 'utf8'), contents);
        const legacy=path.join(folder,'이전 형식.invide');
        await fs.writeFile(legacy,contents);nextOpen=legacy;
        store.acceptOpen((await store.open()).token);
        await store.save({contents:changed});
        assert.equal(await fs.readFile(legacy,'utf8'),changed);
        nextSave=b;await store.save({contents,saveAs:true});
        assert.ok(saveOptions.defaultPath.endsWith('.prt'));
        assert.deepEqual(saveOptions.filters[0].extensions,['prt']);
        store.reset();const previousDialogCount=saveDialogs;
        nextSave=null;assert.equal((await store.save({contents})).canceled,true);
        assert.equal(saveDialogs,previousDialogCount+1);
        assert.equal(await fs.readFile(legacy,'utf8'),changed);
        assert.equal((await fs.readdir(folder)).filter(name => name.endsWith('.tmp')).length, 0);
    } finally { await fs.rm(folder, { recursive: true, force: true }); }
});

test('native save and open dialogs follow UI changes without localizing a supplied filename', async () => {
    const ui = require('../public/ui-language.js');
    const calls = [];
    const capture = async (_, options) => {
        calls.push([options.title, options.filters[0].name, options.defaultPath]);
        return { canceled: true };
    };
    const store = createProjectStore({ t:ui.t, parent:()=>null, dialog:{showSaveDialog:capture, showOpenDialog:capture} });
    const contents = format.stringify(fixture());
    try {
        ui.select('en');
        await store.save({contents, suggestedName:'제목 없음.prt'});
        ui.select('ja');
        await store.open();
        ui.select('es');
        await store.save({contents, saveAs:true});
        assert.deepEqual(calls, [
            ['Save project','FEELM PROMPT project','제목 없음.prt'],
            ['プロジェクトを開く','FEELM PROMPT プロジェクト',undefined],
            ['Guardar proyecto como','Proyecto de FEELM PROMPT','Sin título.prt']
        ]);
    } finally { ui.select('ko'); }
});
