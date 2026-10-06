const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('teleprompterDesktop', {
    getDisplays: () => ipcRenderer.invoke('teleprompter:get-displays'),
    readyPrompt: id => ipcRenderer.invoke('teleprompter:prompt-ready', id),
    fullscreenAll: () => ipcRenderer.invoke('teleprompter:fullscreen-all')
});
