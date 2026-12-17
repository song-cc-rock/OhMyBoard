const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('board', {
  sync: () => ipcRenderer.invoke('sync'),
  windowAction: action => ipcRenderer.send('window-action', action),
  openThread: id => ipcRenderer.invoke('open-thread', id)
})
