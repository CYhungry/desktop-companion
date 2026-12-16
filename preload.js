// window.host bridge (see CONTRACTS.md and dev/shim.js for the browser twin).
const { contextBridge, ipcRenderer } = require('electron');

const on = ch => fn => {
  const h = (_e, d) => fn(d);
  ipcRenderer.on(ch, h);
  return () => ipcRenderer.removeListener(ch, h);
};

contextBridge.exposeInMainWorld('host', {
  isShim: false,
  platform: process.platform,
  getDisplay: () => ipcRenderer.invoke('display:get'),
  onDisplayChanged: on('display'),
  onCursor: on('cursor'),
  onWindows: on('windows'),
  onCommand: on('command'),
  onIdle: on('idle'),
  onFullscreen: on('fullscreen'),
  onFlush: on('flush'),
  setInteractive: b => ipcRenderer.send('set-interactive', !!b),
  focus: () => ipcRenderer.send('focus'),
  setWindowPollRate: ms => ipcRenderer.send('window-poll', ms || 0),
  getWindows: () => ipcRenderer.invoke('windows:get'),
  bin: {
    info: () => ipcRenderer.invoke('bin:info'),
    empty: () => ipcRenderer.invoke('bin:empty'),
    locate: () => ipcRenderer.invoke('bin:locate'),
  },
  store: {
    load: () => ipcRenderer.invoke('store:load'),
    save: obj => ipcRenderer.invoke('store:save', obj),
  },
  flushed: () => ipcRenderer.send('flushed'),
  getIdleSeconds: () => ipcRenderer.invoke('idle:get'),
  setAutoLaunch: b => ipcRenderer.invoke('autolaunch:set', !!b),
  setHidden: (reason, on) => ipcRenderer.send('set-hidden', { reason, on: !!on }),
  setTrayState: st => ipcRenderer.send('tray-state', st),
  quit: () => ipcRenderer.send('quit'),
  log: (...a) => ipcRenderer.send('log', a.map(x => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')),
});
