function orderDisplays(displays, editorDisplayId) {
    const external = displays.filter(display => display.id !== editorDisplayId)
        .sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y);
    const editor = displays.find(display => display.id === editorDisplayId);
    return editor ? [editor, ...external] : external;
}

function promptWindowOptions(display) {
    return {
        ...display.bounds,
        frame: false,
        thickFrame: false,
        useContentSize: false,
        fullscreen: false,
        resizable: false,
        movable: false,
        maximizable: false,
        minimizable: false,
        alwaysOnTop: true,
        autoHideMenuBar: true,
        backgroundColor: '#000000',
        show: false,
        webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, backgroundThrottling: false }
    };
}

module.exports = { orderDisplays, promptWindowOptions };
