// Measure MONITOR 1, including wrapped text, in the unscaled coordinates of the common stage.
// Send data only: no editor markup, user scripts, remote URLs, file paths, slides or Take records.
function measureMobileScript(tele) {
    const doc = tele.ownerDocument;
    const stage = doc.getElementById('stage').getBoundingClientRect();
    const scale = stage.width / 1920;
    const top = tele.getBoundingClientRect().top;
    const runs = [], styles = [], parents = new Map();
    const range = doc.createRange();
    const walker = doc.createTreeWalker(tele, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const round = n => Math.round(n * 100) / 100;

    function indexFor(element) {
        if (parents.has(element)) return parents.get(element);
        const style = doc.defaultView.getComputedStyle(element);
        let background = style.backgroundColor, decoration = style.textDecorationLine;
        for (let p = element.parentElement; p && p !== tele && element !== tele; p = p.parentElement) {
            const ancestor = doc.defaultView.getComputedStyle(p);
            if (background === 'rgba(0, 0, 0, 0)') background = ancestor.backgroundColor;
            if (decoration === 'none') decoration = ancestor.textDecorationLine;
        }
        const index = styles.push({
            size: parseFloat(style.fontSize), weight: style.fontWeight, italic: style.fontStyle,
            color: style.color, background, decoration
        }) - 1;
        parents.set(element, index);
        return index;
    }

    function addRun(node, start, end, rect) {
        const text = node.data.slice(start, end).replace(/[ \t\n\r\f]+/g, ' ');
        if (!text.trim() || !rect.width || !rect.height) return;
        runs.push({ text, style: indexFor(node.parentElement),
            x: round((rect.left - stage.left) / scale), y: round(((rect.top + rect.bottom) / 2 - top) / scale),
            width: round(rect.width / scale) });
    }

    for (let node; (node = walker.nextNode());) {
        if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.tagName !== 'IMG' || !/^data:image\/(png|jpeg|gif|webp|bmp|avif);base64,/i.test(node.src)) continue;
            const rect = node.getBoundingClientRect();
            runs.push({ src: node.src, x: round((rect.left - stage.left) / scale), y: round((rect.top - top) / scale),
                width: round(rect.width / scale), height: round(rect.height / scale) });
            continue;
        }
        if (!node.data.trim()) continue;
        range.selectNodeContents(node);
        const boxes = Array.from(range.getClientRects()).filter(box => box.width > 0);
        if (boxes.length < 2) {
            if (boxes.length) addRun(node, 0, node.length, boxes[0]);
            continue;
        }
        // Search for the first character on each new line instead of measuring every glyph.
        let start = 0;
        for (let i = 1; i <= boxes.length && start < node.length; i++) {
            if (i < boxes.length && Math.abs(boxes[i].top - boxes[i - 1].top) < scale) continue;
            let end = node.length;
            if (i < boxes.length) {
                let lo = start + 1;
                const boundary = (boxes[i - 1].top + boxes[i].top) / 2;
                while (lo < end) {
                    const mid = (lo + end) >>> 1;
                    range.setStart(node, mid);
                    range.setEnd(node, mid + 1);
                    if (range.getBoundingClientRect().top < boundary) lo = mid + 1;
                    else end = mid;
                }
            }
            range.setStart(node, start);
            range.setEnd(node, end);
            addRun(node, start, end, range.getBoundingClientRect());
            start = end;
        }
    }
    return { height: tele.offsetHeight, runs, styles };
}
