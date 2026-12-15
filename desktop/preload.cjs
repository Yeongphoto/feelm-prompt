const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('teleprompterDesktop', {
    systemLanguage: process.argv.find(arg => arg.startsWith('--feelm-locale='))?.split('=')[1],
    setLanguage: language => ipcRenderer.send('teleprompter:language', language),
    mobileAddresses: () => ipcRenderer.invoke('mobile:addresses'),
    mobileStart: address => ipcRenderer.invoke('mobile:start', address),
    mobileStop: () => ipcRenderer.invoke('mobile:stop'),
    mobilePublish: (type, value) => ipcRenderer.send('mobile:publish', type, value),
    onMobileStatus: callback => { ipcRenderer.on('mobile:status', (_event, state) => callback(state)); },
    getDisplays: () => ipcRenderer.invoke('teleprompter:get-displays'),
    readyPrompt: id => ipcRenderer.invoke('teleprompter:prompt-ready', id),
    fullscreenAll: () => ipcRenderer.invoke('teleprompter:fullscreen-all'),
    saveProject: request => ipcRenderer.invoke('teleprompter:project-save', request),
    openProject: () => ipcRenderer.invoke('teleprompter:project-open'),
    acceptProjectOpen: token => ipcRenderer.invoke('teleprompter:project-accept-open', token),
    confirmProjectReplace: action => ipcRenderer.invoke('teleprompter:project-confirm-replace', action),
    newProject: () => ipcRenderer.invoke('teleprompter:project-new'),
    updateState: () => ipcRenderer.invoke('teleprompter:update-state'),
    checkUpdate: () => ipcRenderer.invoke('teleprompter:update-check'),
    installUpdate: () => ipcRenderer.invoke('teleprompter:update-install'),
    onUpdate: callback => {
        const listener = (_event, state) => callback(state);
        ipcRenderer.on('teleprompter:update-state', listener);
        return () => ipcRenderer.removeListener('teleprompter:update-state', listener);
    }
});
