const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('teleprompterDesktop', {
    getDisplays: () => ipcRenderer.invoke('teleprompter:get-displays'),
    readyPrompt: id => ipcRenderer.invoke('teleprompter:prompt-ready', id),
    fullscreenAll: () => ipcRenderer.invoke('teleprompter:fullscreen-all'),
    saveProject: request => ipcRenderer.invoke('teleprompter:project-save', request),
    openProject: () => ipcRenderer.invoke('teleprompter:project-open'),
    acceptProjectOpen: token => ipcRenderer.invoke('teleprompter:project-accept-open', token),
    confirmProjectReplace: action => ipcRenderer.invoke('teleprompter:project-confirm-replace', action),
    newProject: () => ipcRenderer.invoke('teleprompter:project-new')
});
