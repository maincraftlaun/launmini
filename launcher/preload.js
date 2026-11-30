const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hbz', {
  getState: () => ipcRenderer.invoke('get-state'),
  saveConfig: (config) => ipcRenderer.invoke('save-config', config),
  setActiveBuild: (id) => ipcRenderer.invoke('set-active-build', id),
  install: () => ipcRenderer.invoke('install'),
  repair: () => ipcRenderer.invoke('repair'),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  applyUpdate: () => ipcRenderer.invoke('apply-update'),
  launch: () => ipcRenderer.invoke('launch'),
  startServer: () => ipcRenderer.invoke('start-server'),
  stopServer: (id) => ipcRenderer.invoke('stop-server', id),
  getServerProps: () => ipcRenderer.invoke('get-server-props'),
  saveServerProps: (text) => ipcRenderer.invoke('save-server-props', text),
  getServerConsole: (buildId) => ipcRenderer.invoke('get-server-console', buildId),
  serverCommand: (command, buildId) => ipcRenderer.invoke('server-command', { command, buildId }),
  openServerProps: () => ipcRenderer.invoke('open-server-props'),
  openFolder: (target) => ipcRenderer.invoke('open-folder', target),
  getLogs: () => ipcRenderer.invoke('get-logs'),
  exportDiagnostics: () => ipcRenderer.invoke('export-diagnostics'),
  verifyFiles: () => ipcRenderer.invoke('verify-files'),
  minimize: () => ipcRenderer.send('window-minimize'),
  toggleMaximize: () => ipcRenderer.send('window-toggle-maximize'),
  close: () => ipcRenderer.send('window-close'),
  on: (channel, callback) => {
    const allowed = ['log', 'log-batch', 'progress', 'running', 'server-ready', 'server-exit', 'client-exit', 'server-console', 'server-console-clear', 'build-changed', 'update-status'];
    if (!allowed.includes(channel)) return;
    ipcRenderer.on(channel, (_, payload) => callback(payload));
  }
});
