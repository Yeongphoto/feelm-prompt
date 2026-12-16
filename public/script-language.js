// Infer the HTML document language locally. Do not use the editor's UI locale
// as a proxy for the script or send the author's text to a language service.
function scriptLanguage(text) {
    const middle = Math.floor(text.length / 2);
    const sample = (text.length <= 12288 ? text :
        [text.slice(0, 4096), text.slice(middle - 2048, middle + 2048), text.slice(-4096)].join(' ')
    ).normalize('NFC').toLowerCase();
    const count = pattern => sample.match(pattern)?.length || 0;
    const hangul = count(/\p{Script=Hangul}/gu);
    const kana = count(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu);
    const han = count(/\p{Script=Han}/gu);
    const latin = count(/\p{Script=Latin}/gu);
    const letters = count(/\p{L}/gu);
    if (!letters) return '';

    // Kana distinguishes Japanese text containing kanji from Chinese text.
    if (hangul > letters / 2) return 'ko';
    if (kana && kana + han > letters / 2) return 'ja';
    if (han > letters / 2) return 'zh-CN';
    if (latin <= letters / 2) return '';

    const words = sample.match(/\p{Script=Latin}+/gu) || [];
    let es = count(/[¿¡ñáéíóúü]/gu);
    let en = 0;
    for (const word of words) {
        if (/^(hola|mundo|bienvenidos?|gracias|español|guion|guión|hoy|vamos|el|la|los|las|un|una|que|de|del|por|para|con|y|en|es|está|este|esta|esto|como|se|mi|su|al|nos|muy|son)$/.test(word)) es++;
        if (/^(hello|world|welcome|thanks|english|script|today|the|and|or|an|of|for|this|that|these|is|are|was|it|you|we|i|he|she|they|our|to|my|in|on|with|your|from|what|how|will|can|read|text)$/.test(word)) en++;
    }
    return es === en ? '' : es > en ? 'es' : 'en';
}

if (typeof module === 'object' && module.exports) module.exports = scriptLanguage;
