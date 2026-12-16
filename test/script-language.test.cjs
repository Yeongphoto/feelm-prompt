const test = require('node:test');
const assert = require('node:assert/strict');
const scriptLanguage = require('../public/script-language.js');
const ui = require('../public/ui-language.js');

test('HTML export identifies the script regardless of the chosen interface language', () => {
    for (const lang of ui.languages) {
        ui.select(lang);
        assert.equal(scriptLanguage('오늘은 서울의 밤하늘을 살펴볼게요.'), 'ko');
        assert.equal(scriptLanguage('Look up at the night sky. Today we will explore our galaxy.'), 'en');
        assert.equal(scriptLanguage('今日は夜空に浮かぶ星を見てみましょう。'), 'ja');
        assert.equal(scriptLanguage('今晚我们一起看星星吧。'), 'zh-CN');
        assert.equal(scriptLanguage('¡Hola! Hoy vamos a contemplar las estrellas.'), 'es');
        assert.equal(scriptLanguage('Este es un ejemplo sin acentos.'), 'es');
    }
    ui.select('ko');
});

test('empty, ambiguous or unsupported scripts do not default to Korean', () => {
    for (const text of ['', '12:30:50', '🎵', 'FEELM PROMPT', 'Привет мир', 'Hello hola']) {
        assert.equal(scriptLanguage(text), '');
    }
});
