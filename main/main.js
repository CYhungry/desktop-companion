'use strict';
// Cookie — Electron main process.
// One transparent, frameless, always-on-top overlay covering the primary display. Click-through except where the
// renderer says the cursor is over the pet/UI. Also: cursor polling, desktop sensing (windows, recycle bin),
// save file, tray, global hotkey, fullscreen detection, idle detection.
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, powerMonitor, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const { DesktopSense } = require('./desktop');
const store = require('./store');
const { makeTrayIcon } = require('./tray-icon');

const argv = process.argv.slice(1);
const DEV = argv.includes('--dev');
const SELFTEST = argv.includes('--selftest');
const argVal = k => { const a = argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const CAPTURE = argVal('capture');
const CAPTURE_AFTER = Number(argVal('capture-after')) || 6000;
const LOG_FILE = argVal('log');

function log(...a) {
  const line = `[${new Date().toISOString().slice(11, 23)}] ${a.join(' ')}`;
  console.log(line);
  if (LOG_FILE) { try { fs.appendFileSync(LOG_FILE, line + '\n'); } catch {} }
}

const gotLock = SELFTEST || app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  run();
}

function run() {
  app.setAppUserModelId('com.cookie.companion');
  app.commandLine.appendSwitch('disable-renderer-backgrounding');

  let win = null, tray = null, desktop = null, binDesk = null; // binDesk: separate helper so slow bin ops never stall window tracking
  let interactive = false;
  const hiddenBy = new Set();
  let fullscreen = false;
  let winPollMs = 0, winTimer = null;
  let flushing = false, flushedOk = false;
  let trayState = { asleep: false, muted: false, focus: false, hidden: false, size: 'XS', autoLaunch: false };

  const primary = () => screen.getPrimaryDisplay();
  // Height - 1 so Windows doesn't treat the overlay as a fullscreen app (keeps the taskbar & notifications normal).
  const overlayBounds = () => { const b = primary().bounds; return { x: b.x, y: b.y, width: b.width, height: b.height - 1 }; };
  const displayInfo = () => {
    const d = primary(), ob = overlayBounds();
    return {
      bounds: { x: 0, y: 0, width: ob.width, height: ob.height },
      workArea: { x: d.workArea.x - ob.x, y: d.workArea.y - ob.y, width: d.workArea.width, height: d.workArea.height },
      scaleFactor: d.scaleFactor,
    };
  };
  const send = (ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };
  const command = (cmd, payload = {}) => send('command', { cmd, payload });

  // ---------------------------------------------------------------- overlay window
  function createWindow() {
    win = new BrowserWindow({
      ...overlayBounds(),
      transparent: true, backgroundColor: '#00000000', frame: false, resizable: false, movable: false,
      minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false,
      thickFrame: false, roundedCorners: false, alwaysOnTop: true, show: false, focusable: true, title: 'Cookie',
      webPreferences: {
        preload: path.join(__dirname, '..', 'preload.js'),
        contextIsolation: true, nodeIntegration: false, sandbox: true,
        backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required', spellcheck: false,
      },
    });
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setIgnoreMouseEvents(true, { forward: true });
    win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'), { query: DEV ? { dev: '1' } : {} });
    win.once('ready-to-show', () => { win.setBounds(overlayBounds()); applyVisibility(); });
    win.webContents.on('console-message', e => {
      const where = e.sourceId ? `(${String(e.sourceId).split('/').pop()}:${e.lineNumber})` : '';
      if (DEV || LOG_FILE || e.level === 'error') log(`[renderer:${e.level}]`, e.message, where);
    });
    win.webContents.on('render-process-gone', (_e, d) => { log('[renderer gone]', d.reason); setTimeout(() => win && !win.isDestroyed() && win.reload(), 1000); });
    if (DEV) win.webContents.openDevTools({ mode: 'detach' });
    win.on('closed', () => { win = null; });
  }

  function applyVisibility() {
    if (!win || win.isDestroyed()) return;
    if (hiddenBy.size) { if (win.isVisible()) win.hide(); }
    else if (!win.isVisible()) { win.showInactive(); win.setAlwaysOnTop(true, 'screen-saver'); }
    trayState.hidden = hiddenBy.has('user');
    rebuildTray();
  }

  // ---------------------------------------------------------------- cursor
  let lastCur = { x: NaN, y: NaN }, sameTicks = 0;
  setInterval(() => {
    if (!win || win.isDestroyed()) return;
    const p = screen.getCursorScreenPoint();
    const b = win.getBounds();
    const x = p.x - b.x, y = p.y - b.y;
    if (x !== lastCur.x || y !== lastCur.y || ++sameTicks >= 15) {
      sameTicks = 0; lastCur = { x, y };
      win.webContents.send('cursor', { x, y });
    }
  }, 16);

  // ---------------------------------------------------------------- desktop sensing
  const toLocal = r => {
    let d = { x: r.x, y: r.y, width: r.w, height: r.h };
    try { if (process.platform === 'win32') d = screen.screenToDipRect(null, d); } catch {}
    const ob = overlayBounds();
    return { x: d.x - ob.x, y: d.y - ob.y, w: d.width, h: d.height };
  };

  let lastWindows = [];
  async function pollWindows() {
    winTimer = null;
    try {
      if (desktop && desktop.ready) {
        const res = await desktop.windows();
        lastWindows = (res.list || []).map(w => ({ id: w.id, title: w.title, cls: w.cls, max: w.max, fg: w.fg, ...toLocal(w) }));
        send('windows', lastWindows);
        // fullscreen app in front?
        let fs = false;
        const f = res.fg;
        if (f && !f.self && f.cls !== 'Progman' && f.cls !== 'WorkerW' && f.cls !== 'Shell_TrayWnd') {
          const r = toLocal(f), ob = overlayBounds();
          fs = r.x <= 1 && r.y <= 1 && r.x + r.w >= ob.width - 1 && r.y + r.h >= ob.height;
        }
        if (fs !== fullscreen) { fullscreen = fs; send('fullscreen', fs); }
      }
    } catch (e) { if (DEV) log('[windows]', e.message); }
    const interval = winPollMs || 700;
    winTimer = setTimeout(pollWindows, interval);
  }

  // ---------------------------------------------------------------- IPC
  ipcMain.handle('display:get', () => displayInfo());
  ipcMain.on('set-interactive', (_e, on) => {
    if (!win || on === interactive) return;
    interactive = on;
    win.setIgnoreMouseEvents(!on, { forward: true });
  });
  // clicking Cookie / his menus takes keyboard focus (Esc, arrows, Enter in the UI)
  ipcMain.on('focus', () => { if (win && !win.isFocused()) win.focus(); });
  ipcMain.on('window-poll', (_e, ms) => {
    winPollMs = Math.max(0, Math.min(5000, Number(ms) || 0));
    if (winPollMs && winTimer) { clearTimeout(winTimer); winTimer = setTimeout(pollWindows, Math.min(winPollMs, 100)); }
  });
  ipcMain.handle('windows:get', () => lastWindows);
  ipcMain.handle('bin:info', async () => {
    try { await binDesk.whenReady(20000); return await binDesk.binInfo(); }
    catch (e) { return { available: false, count: 0, bytes: 0, error: e.message }; }
  });
  ipcMain.handle('bin:empty', async () => {
    try { await binDesk.whenReady(20000); return await binDesk.binEmpty(); }
    catch (e) { return { ok: false, error: e.message }; }
  });
  ipcMain.handle('bin:locate', async () => {
    try {
      await desktop.whenReady(20000);
      const r = await desktop.binLocate();
      if (!r || !r.found) return { found: false };
      const l = toLocal(r);
      const ob = overlayBounds();
      const onScreen = l.x + l.w > 0 && l.y + l.h > 0 && l.x < ob.width && l.y < ob.height;
      return { found: onScreen, name: r.name, ...l };
    } catch (e) { return { found: false, error: e.message }; }
  });
  ipcMain.handle('store:load', () => store.load());
  ipcMain.handle('store:save', (_e, obj) => { try { return store.save(obj); } catch (e) { log('[store]', e.message); return false; } });
  ipcMain.handle('idle:get', () => powerMonitor.getSystemIdleTime());
  ipcMain.handle('autolaunch:set', (_e, on) => {
    try {
      app.setLoginItemSettings({ openAtLogin: !!on, path: process.execPath, args: app.isPackaged ? [] : [app.getAppPath()] });
      trayState.autoLaunch = !!on; rebuildTray();
      return true;
    } catch (e) { return false; }
  });
  ipcMain.on('set-hidden', (_e, { reason, on }) => { if (on) hiddenBy.add(reason || 'user'); else hiddenBy.delete(reason || 'user'); applyVisibility(); });
  ipcMain.on('tray-state', (_e, st) => { trayState = { ...trayState, ...st }; rebuildTray(); });
  ipcMain.on('flushed', () => { flushedOk = true; });
  ipcMain.on('quit', () => app.quit());
  ipcMain.on('log', (_e, msg) => log('[pet]', msg));

  // ---------------------------------------------------------------- idle detection
  setInterval(() => send('idle', powerMonitor.getSystemIdleTime()), 2000);

  // ---------------------------------------------------------------- tray
  function rebuildTray() {
    if (!tray) return;
    const s = trayState;
    const L = (zh, en) => (s.lang === 'en' ? en : zh); // the renderer tells us the language in tray-state
    const foods = [['cookie', '曲奇', 'Cookies'], ['beef_stew', '炖牛肉', 'Beef stew'], ['onigiri', '饭团', 'Rice ball'], ['apple', '苹果', 'Apple'],
      ['milk', '热牛奶', 'Hot milk'], ['candy', '糖果', 'Candy'], ['noodles', '泡面（会被没收）', 'Instant noodles (confiscated)']];
    const love = [['gift', '惊喜礼物', 'Surprise gift'], ['hug', '抱抱', 'Hug'], ['praise', '夸夸我', 'Praise me'], ['cook', '做饭', 'Cook'], ['sky', '看天空', 'Watch the sky']];
    const sizes = { XXS: ['超迷你', 'Tiny'], XS: ['迷你', 'Mini'], S: ['小', 'Small'], M: ['中', 'Medium'], L: ['大', 'Large'] };
    tray.setToolTip(L('Cookie 在这里', 'Cookie is here'));
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: s.hidden ? L('显示他', 'Show him') : L('隐藏他', 'Hide him'), click: () => { if (s.hidden) hiddenBy.delete('user'); else hiddenBy.add('user'); applyVisibility(); command(s.hidden ? 'show' : 'hide'); } },
      { label: L('过来！', 'Come here!'), click: () => command('summon') },
      { label: L('聊天', 'Chat'), click: () => command('ui.open', { panel: 'talk' }) },
      { label: L('亲密互动', 'Sweet moments'), submenu: love.map(([what, zh, en]) => ({ label: L(zh, en), click: () => command('romance', { what }) })) },
      { type: 'separator' },
      { label: L('投喂', 'Share a snack'), submenu: foods.map(([id, zh, en]) => ({ label: L(zh, en), click: () => command('feed', { food: id }) })) },
      { label: s.asleep ? L('叫醒他', 'Wake him') : L('去睡觉', 'Go to bed'), click: () => command(s.asleep ? 'wake' : 'sleep') },
      s.focus
        ? { label: L('结束专注', 'End focus'), click: () => command('pomodoro.stop') }
        : { label: L('一起专注 25 分钟', 'Focus together for 25 min'), click: () => command('pomodoro.start', { focusMin: 25, breakMin: 5, longBreakMin: 15, rounds: 4 }) },
      { label: L('清空回收站…', 'Empty Recycle Bin…'), click: () => command('bin.clean') },
      { type: 'separator' },
      { label: L('状态', 'Status'), click: () => command('ui.open', { panel: 'status' }) },
      { label: L('设置', 'Settings'), click: () => command('ui.open', { panel: 'settings' }) },
      { label: L('大小', 'Size'), submenu: Object.keys(sizes).map(z => ({ label: L(...sizes[z]), type: 'radio', checked: s.size === z, click: () => command('settings.set', { key: 'size', value: z }) })) },
      { label: '语言 · Language', submenu: [['zh', '简体中文'], ['en', 'English']].map(([id, label]) => ({ label, type: 'radio', checked: (s.lang || 'zh') === id, click: () => command('settings.set', { key: 'language', value: id }) })) },
      { label: L('声音', 'Sound'), type: 'checkbox', checked: !s.muted, click: () => command('settings.set', { key: 'muted', value: !s.muted }) },
      { label: L('开机自启', 'Start with Windows'), type: 'checkbox', checked: !!s.autoLaunch, click: () => command('settings.set', { key: 'startWithWindows', value: !s.autoLaunch }) },
      { type: 'separator' },
      { label: L('退出', 'Quit'), click: () => app.quit() },
    ]));
  }

  // ---------------------------------------------------------------- lifecycle
  app.whenReady().then(async () => {
    desktop = new DesktopSense(process.pid, log);
    desktop.start();
    binDesk = new DesktopSense(process.pid, (...a) => log('[bin]', ...a));
    binDesk.start();
    createWindow();

    tray = new Tray(makeTrayIcon(2));
    // clicking the tray icon or the hotkey brings him back if he was hidden, otherwise calls him over
    const showOrSummon = () => {
      if (hiddenBy.has('user')) { hiddenBy.delete('user'); applyVisibility(); command('show'); }
      else command('summon');
    };
    tray.on('click', showOrSummon);
    rebuildTray();
    try { trayState.autoLaunch = app.getLoginItemSettings().openAtLogin; rebuildTray(); } catch {}

    try { globalShortcut.register('CommandOrControl+Alt+M', showOrSummon); } catch {}

    const onDisplay = () => { if (win) { win.setBounds(overlayBounds()); send('display', displayInfo()); } };
    screen.on('display-metrics-changed', onDisplay);
    screen.on('display-added', onDisplay);
    screen.on('display-removed', onDisplay);

    // keep on top (other topmost windows / taskbar can jump above us)
    setInterval(() => { if (win && win.isVisible()) { win.setAlwaysOnTop(true, 'screen-saver'); win.moveTop(); } }, 4000);

    powerMonitor.on('resume', () => send('idle', 0));
    powerMonitor.on('unlock-screen', () => send('idle', 0));

    await desktop.whenReady(20000);
    pollWindows();

    if (CAPTURE) {
      setTimeout(async () => {
        try {
          const img = await win.webContents.capturePage();
          fs.writeFileSync(CAPTURE, img.toPNG());
          log('[capture] saved', CAPTURE);
        } catch (e) { log('[capture] failed', e.message); }
      }, CAPTURE_AFTER);
    }

    if (SELFTEST) {
      const out = {};
      out.helper = desktop.info;
      try { const w = await desktop.windows(); out.windows = { count: w.list.length, sample: w.list.slice(0, 4).map(x => ({ title: x.title.slice(0, 40), cls: x.cls, ...toLocal(x), max: x.max })), fg: w.fg }; } catch (e) { out.windows = e.message; }
      try { await binDesk.whenReady(20000); out.bin = await binDesk.binInfo(); } catch (e) { out.bin = e.message; }
      try { const r = await desktop.binLocate(); out.binLocate = r; out.binLocal = r && r.found ? toLocal(r) : null; } catch (e) { out.binLocate = e.message; }
      out.display = displayInfo();
      log('[selftest]', JSON.stringify(out, null, 1));
      setTimeout(() => app.quit(), CAPTURE ? CAPTURE_AFTER + 1500 : 4000);
    }
  });

  app.on('second-instance', () => command('summon'));

  app.on('before-quit', e => {
    if (flushing || !win || win.isDestroyed()) return;
    e.preventDefault();
    flushing = true; flushedOk = false;
    send('flush');
    const started = Date.now();
    const wait = setInterval(() => {
      if (flushedOk || Date.now() - started > 1500) { clearInterval(wait); app.quit(); }
    }, 50);
  });

  app.on('will-quit', () => {
    try { globalShortcut.unregisterAll(); } catch {}
    if (desktop) desktop.stop();
    if (binDesk) binDesk.stop();
  });

  app.on('window-all-closed', () => app.quit());
}
