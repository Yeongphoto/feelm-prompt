// These two functions are also embedded in each output window. Keep them self-contained.
function applyPromptStyle(element, {size, lh, align, margin}) {
    element.style.fontSize = size + 'px';
    element.style.lineHeight = lh;
    // Put the middle of the first line on the guide even at scrollTop 0.
    // Keep total height unchanged for projects saved with 540px of top padding.
    const halfLine = size * lh / 2;
    element.style.padding = (540 - halfLine) + 'px 0 ' + (1080 + halfLine) + 'px';
    element.style.textAlign = align;
    element.style.width = (100 - 2 * margin) + '%';
    element.style.left = margin + '%';
    return halfLine;
}

function promptCaretRect(root, caret) {
    if (!caret) return null;
    let node = root;
    for (const index of caret.path) {
        node = node.childNodes[index];
        if (!node) return null;
    }
    const range = document.createRange();
    const text = node.nodeType === Node.TEXT_NODE;
    const length = text ? node.length : node.childNodes.length;
    const offset = Math.min(caret.offset, length);
    range.setStart(node, text && length ? Math.min(offset, length - 1) : offset);
    range.collapse(true);
    if (text && length) range.setEnd(node, Math.min(offset + 1, length));
    let rect = range.getClientRects()[0];
    if (!rect?.height && !text) {
        const adjacent = node.childNodes[offset] || node.childNodes[offset - 1];
        if (adjacent) {
            range.selectNode(adjacent);
            rect = range.getClientRects()[0];
        }
    }
    return rect?.height ? rect : null;
}

const editorLayout = (() => {
    const input = document.getElementById('scriptInput');
    const frame = document.querySelector('.editor-frame');
    const scroll = document.querySelector('.editor-scroll-wrapper');
    const expand = document.getElementById('editor-expand');
    const zoom = document.getElementById('editor-zoom');
    let halfLine = 0;
    // Scale only the viewport. Changing the window or hiding controls must never
    // reflow a script, move the caret, or send a new layout to a mobile viewer.
    const observer = new ResizeObserver(([entry]) => {
        const {width, height} = entry.contentRect;
        const scale = Math.min((width - 32) / 1920, (height - 20) / 1080);
        if (scale <= 0) return;
        frame.style.setProperty('--editor-scale', scale);
        zoom.textContent = Math.round(scale * 100) + '%';
    });
    observer.observe(document.querySelector('.editor-viewport'));
    expand.addEventListener('click', () => {
        const expanded = document.getElementById('editor-container').classList.toggle('expanded');
        expand.setAttribute('aria-pressed', String(expanded));
        updateLabel();
    });
    function updateLabel() {
        expand.title = t(expand.getAttribute('aria-pressed') === 'true' ? '편집 영역 복원' : '편집 영역 확대');
        expand.setAttribute('aria-label', expand.title);
    }
    addEventListener('ui-language', updateLabel);

    function centeredScroll(rect) {
        if (!rect?.height) return null;
        const bounds = frame.getBoundingClientRect();
        if (!bounds.height) return null;
        const delta = (rect.top + rect.bottom - bounds.top - bounds.bottom) / 2;
        return Math.max(0, scroll.scrollTop + delta * 1080 / bounds.height);
    }
    function startPosition(caret) {
        // Measure once in the editor. Popup dimensions can still be zero on their first frame.
        const top = centeredScroll(promptCaretRect(input, caret)) ?? scroll.scrollTop;
        return top < 1 ? 0 : -top;
    }
    // .prt editorRatio counts from the previous first-line origin. Keep zero at the start.
    function savedRatio(pos) {
        return pos < 0 ? (halfLine - pos) / scroll.scrollHeight : 0;
    }
    function restyle(style, caret, followingOutput) {
        if (followingOutput) {
            halfLine = applyPromptStyle(input, style);
            return;
        }
        const bounds = frame.getBoundingClientRect();
        const before = promptCaretRect(input, caret);
        const visible = before && before.bottom >= bounds.top && before.top <= bounds.bottom;
        // When the user has scrolled away from the caret, keep the reading line
        // in view without moving the selection or changing the START anchor.
        let reading;
        if (!visible && scroll.scrollTop > 0) {
            const range = document.caretRangeFromPoint?.(
                (bounds.left + bounds.right) / 2, (bounds.top + bounds.bottom) / 2);
            if (range && input.contains(range.startContainer)) reading = range;
        }
        halfLine = applyPromptStyle(input, style);
        if (visible || reading) {
            const target = visible ? promptCaretRect(input, caret) : reading.getClientRects()[0];
            scroll.scrollTop = centeredScroll(target) ?? scroll.scrollTop;
        }
    }
    function restore(caret, ratio) {
        scroll.scrollTop = centeredScroll(promptCaretRect(input, caret))
            ?? Math.max(0, scroll.scrollHeight * ratio - halfLine);
    }
    function follow(position) {
        if (Number.isFinite(position)) scroll.scrollTop = -position;
    }
    return { restyle, restore, follow, startPosition, savedRatio };
})();
