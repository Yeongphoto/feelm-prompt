const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = require('../public/ui-language.js');
const notes = require('../public/update-notes.json');

test('saved preference wins, regional locales resolve in order, unsupported locales use English', () => {
    assert.equal(ui.resolve('es', ['ko']), 'es');
    assert.equal(ui.resolve('invalid', ['de', 'ja-JP', 'ko']), 'ja');
    assert.equal(ui.resolve(null, ['ko-KR']), 'ko');
    assert.equal(ui.resolve(null, ['zh-Hans-CN']), 'zh-CN');
    assert.equal(ui.resolve(null, ['es_MX']), 'es');
    assert.equal(ui.resolve(null, ['fr', 'de']), 'en');
    assert.equal(ui.resolve(null), 'en');
});

test('unique UI messages have all five translations with matching placeholders', () => {
    assert.deepEqual(ui.languages, ['ko', 'en', 'ja', 'zh-CN', 'es']);
    const keys = new Set();
    const slots = value => (value.match(/\{\d+\}/g) || []).sort();
    for (const row of ui.rows) {
        assert.equal(row.length, ui.languages.length, row[0]);
        assert.ok(!keys.has(row[0]), row[0]);
        keys.add(row[0]);
        for (const [i, text] of row.entries()) {
            assert.ok(text.trim(), row[0]);
            assert.deepEqual(slots(text), slots(row[0]), row[0]);
            if (i) assert.doesNotMatch(text, /[가-힣]/);
        }
    }
    for (const message of [notes.summary, ...notes.changes]) assert.ok(keys.has(message), message);
    ui.select('es');
    assert.equal(ui.t('모니터 {0} 자료 {1}', 3, 'ON'), 'Diapositivas en 3 · ON');
    ui.select('ko');
    assert.equal(ui.t('모니터 {0} 자료 {1}', 3, 'ON'), '모니터 3 자료 ON');
});

test('static UI, accessible attributes, alerts, Take notices and desktop errors have catalog keys', () => {
    const keys = new Set(ui.rows.map(row => row[0]));
    // Historical reason fields are data in project files, not user interface messages.
    const stored = new Set(['출력 종료', '편집기 종료', '복구: 마지막 저장 시점에서 중단', '테이크 종료',
        '재생 상태 변경', '세션 초기화', '대본 변경', '재독 교체', '교체 취소 후 제외']);
    const missing = [];
    for (const dir of ['public', 'desktop/mobile', 'desktop']) {
        const root = path.join(__dirname, '..', dir);
        for (const file of fs.readdirSync(root)) {
            if (!/\.(html|m?js|cjs)$/.test(file) || /smoke|fixtures|ui-language/.test(file)) continue;
            const source = fs.readFileSync(path.join(root, file), 'utf8');
            function check(text) {
                const key = text.trim().replaceAll('\\n', '\n');
                if (/[가-힣]/.test(key) && key !== '한국어' && !keys.has(key) && !stored.has(key)) missing.push([file, key]);
            }
            for (const match of source.matchAll(/(['"])([^'"\n<>]*[가-힣][^'"\n<>]*)\1/g)) check(match[2]);
            for (const match of source.matchAll(/>([^<>]*[가-힣][^<>]*)</g)) {
                if (!/[{};='"]/.test(match[1])) check(match[1]);
            }
        }
    }
    assert.deepEqual(missing, []);
});
