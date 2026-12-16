// Fake window.host so renderer pages run in a normal browser (labs, browser preview).
// In Electron, preload.js defines the real window.host and this file does nothing.
(function () {
  if (window.host) return;
  const L = { cursor: new Set(), command: new Set(), idle: new Set(), fullscreen: new Set(), windows: new Set(), flush: new Set() };
  const fakeBin = { count: 7, bytes: 12_345_678 };
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('cookie-save') || 'null'); } catch {}
  window.addEventListener('mousemove', e => L.cursor.forEach(fn => fn({ x: e.clientX, y: e.clientY, buttons: e.buttons })));
  const fakeWindows = () => ([
    { id: 1, title: 'Notes', x: Math.round(innerWidth * 0.12), y: Math.round(innerHeight * 0.38), w: 420, h: 300, fg: true },
    { id: 2, title: 'Browser', x: Math.round(innerWidth * 0.5), y: Math.round(innerHeight * 0.22), w: 520, h: 380 },
  ]);
  const display = () => ({
    bounds: { x: 0, y: 0, width: innerWidth, height: innerHeight },
    workArea: { x: 0, y: 0, width: innerWidth, height: innerHeight - 40 },
    scaleFactor: devicePixelRatio,
  });
  let hidden = new Set();
  window.host = {
    isShim: true,
    platform: 'browser',
    getDisplay: async () => display(),
    onCursor: fn => L.cursor.add(fn),
    onCommand: fn => L.command.add(fn),
    onIdle: fn => L.idle.add(fn),
    onFullscreen: fn => L.fullscreen.add(fn),
    onWindows: fn => { L.windows.add(fn); setTimeout(() => fn(fakeWindows()), 50); },
    onFlush: fn => L.flush.add(fn),
    onDisplayChanged: () => {},
    setInteractive: () => {},
    setWindowPollRate: () => {},
    getWindows: async () => fakeWindows(),
    bin: {
      info: async () => ({ ...fakeBin, available: true }),
      empty: async () => { await new Promise(r => setTimeout(r, 400)); fakeBin.count = 0; fakeBin.bytes = 0; return { ok: true }; },
      locate: async () => ({ x: 24, y: 24, w: 72, h: 80, name: 'Recycle Bin' }),
    },
    store: {
      load: async () => saved,
      save: async obj => { saved = obj; try { localStorage.setItem('cookie-save', JSON.stringify(obj)); } catch {} },
    },
    flushed: () => {},
    getIdleSeconds: async () => 0,
    setAutoLaunch: async () => {},
    setHidden: (reason, on) => { if (on) hidden.add(reason); else hidden.delete(reason); document.body.style.opacity = hidden.size ? '0.15' : ''; },
    setTrayState: () => {},
    quit: () => console.log('[shim] quit'),
    log: (...a) => console.log('[host]', ...a),
    // Dev helpers (browser only): simulate host events from the console.
    _emitCommand: (cmd, payload) => L.command.forEach(fn => fn({ cmd, payload })),
    _emitIdle: secs => L.idle.forEach(fn => fn(secs)),
    _emitWindows: list => L.windows.forEach(fn => fn(list || fakeWindows())),
    _emitFullscreen: on => L.fullscreen.forEach(fn => fn(on)),
  };
})();
