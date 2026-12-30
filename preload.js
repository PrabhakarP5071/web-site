/**
 * MyDesk - Preload Script
 * Exposes safe APIs to the renderer via contextBridge.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('MyDesk', {
  // Get backend status
  getBackendStatus: () => ipcRenderer.invoke('backend-status'),
});