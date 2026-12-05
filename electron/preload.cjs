// Runs in an isolated, sandboxed context. Exposes a minimal, typed bridge as window.desktop.
// No Node.js APIs reach the page; every call is validated again in the main process.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', Object.freeze({
  platform: process.platform,
  version: process.versions.electron,
  saveFile: (name, data, filters) => ipcRenderer.invoke('fg:saveFile', String(name), data instanceof Uint8Array ? data : new Uint8Array(0), filters),
  openFile: (filters) => ipcRenderer.invoke('fg:openFile', filters),
  openExternal: (url) => ipcRenderer.invoke('fg:openExternal', String(url)),
}));
