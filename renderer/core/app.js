// Bootstrap + game loop. Wires host (Electron main) <-> world/pet/brain <-> animator <-> UI <-> SFX.
import { Bus, now, clamp, rand } from './util.js';
import { DEFAULT_SETTINGS, SIZE_SCALE } from './settings.js';
import { World } from './world.js';
import { Pet } from './pet.js';
import { Needs } from './needs.js';
import { Bond } from './bond.js';
import { Schedule } from './schedule.js';
import { Pomodoro } from './pomodoro.js';
import { Progress } from './progress.js';
import { Speech } from './speech.js';
import { FX } from './fx.js';
import { Brain } from './brain.js';
import { Interaction } from './interaction.js';
import { SaveSystem } from './save.js';
import { makeDispatch } from './commands.js';
import { UI } from '../ui/ui.js';
import { sfx } from '../audio/sfx.js';
import { drawItem } from '../anim/items.js';
import { GACHA_COST } from '../shared/catalog.js';
import { makeRomance } from './boyfriend.js';
import { Inner } from './inner.js';
import { lifeTick, lifeWire } from './life.js';
import { CHARACTERS, makeChars, applyCharacter } from './characters.js';
import { lang, langChosen, setLang } from '../shared/i18n.js';
export const DEFAULT_NAME = CHARACTERS.cookie.name;

const host = window.host;
const DEBUG = /debug/.test(location.search);
if (host.isShim) document.body.classList.add('browser');

// ------------------------------------------------------------------ game object
const g = window.cookie = {
  host, bus: new Bus(), settings: { ...DEFAULT_SETTINGS }, name: DEFAULT_NAME, sfx, romance: makeRomance(),
  binState: { count: 0, bytes: 0, available: true, busy: false },
  away: false, started: now(), character: 'cookie', chars: makeChars(),
};
g.sound = (name, opts = {}) => {
  try {
    if (g.pomodoro?.phase === 'focus' && !g.pomodoro.paused && g.settings.quietFocus) opts = { ...opts, volume: (opts.volume ?? 1) * 0.45 };
    sfx.play(name, opts);
  } catch {}
};
g.world = new World(g);
g.pet = new Pet(g);
g.needs = new Needs(g);
g.bond = new Bond(g);
g.schedule = new Schedule(g);
g.pomodoro = new Pomodoro(g);
g.progress = new Progress(g);
g.inner = new Inner(g);
g.speech = new Speech(g);
g.fx = new FX(g);
g.brain = new Brain(g);
g.save = new SaveSystem(g);
g.dispatch = makeDispatch(g);
g.ui = new UI({ root: document.getElementById('ui'), dispatch: g.dispatch, sfx, drawItem });
g.interaction = new Interaction(g);
lifeWire(g);

// ------------------------------------------------------------------ canvas
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
let dpr = 1;
function resize() {
  dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  ctx.imageSmoothingEnabled = false;
  g.pet.setDpr(dpr);
}
addEventListener('resize', resize);

// ------------------------------------------------------------------ settings
const trayState = () => host.setTrayState?.({
  asleep: g.pet.asleep, muted: g.settings.muted, focus: g.pomodoro.phase === 'focus',
  size: g.settings.size, autoLaunch: g.settings.startWithWindows, lang,
});
g.applySettings = (key) => {
  const s = g.settings, all = !key;
  if (all || key === 'size') g.pet.setScale(SIZE_SCALE[s.size] || 3);
  if (all || key === 'volume') sfx.setVolume?.(s.volume);
  if (all || key === 'muted') sfx.setMuted?.(s.muted);
  // on every launch too: keeps the Windows login item in step with his saved setting (and the current folder path)
  if (all || key === 'startWithWindows') host.setAutoLaunch?.(!!s.startWithWindows);
  if ((all || key === 'hideInFullscreen') && !s.hideInFullscreen) host.setHidden?.('fullscreen', false);
  if (all || key === 'reduceMotion') g.pet.anim.setOptions?.({ reduceMotion: !!s.reduceMotion, fx: s.reduceMotion ? 0.4 : 1 });
  if (key === 'perchOnWindows' && !s.perchOnWindows) g.brain.interruptAmbient();
  // a new language: save, then reload so every panel, menu and line is drawn again in it
  if (key === 'language' && s.language && setLang(s.language)) { g.save.now().finally(() => location.reload()); return; }
  trayState();
};

// ------------------------------------------------------------------ animator events -> SFX
const A = g.pet.anim;
A.on('footstep', () => {
  if (!g.settings.footsteps || !g.pet.visible) return;
  const a = A.action, fast = a === 'run' || a === 'flee';
  g.sound(fast ? 'run_step' : 'step', { volume: a === 'sneak' ? 0.12 : fast ? 0.32 : 0.22, pitch: rand(-1, 1) });
});
A.on('launch', () => g.sound('jump', { volume: 0.6 }));
A.on('land', () => g.sound('land', { volume: 0.5 }));
A.on('bite', () => g.sound('eat', { pitch: rand(-1, 2) }));
A.on('flap', () => g.sound('flap', { volume: 0.3 }));
A.on('page', () => g.sound('page', { volume: 0.35 }));
A.on('release', () => g.sound('throw'));
A.on('grab', () => g.sound('pop', { volume: 0.5 }));

// ------------------------------------------------------------------ physics impacts -> comic FX
const bus = g.bus;
bus.on('pet.impact', e => {
  const p = g.pet, top = p.y - p.h;
  switch (e.kind) {
    case 'wall':
      g.fx.word('啪！', clamp(p.x + (e.side === 'left' ? 70 : -70), 60, g.world.W - 60), p.y - p.h * 0.7, '#FF6B5A');
      g.fx.wallBurst?.(e.side, p.y - p.h * 0.5);
      g.sound('splat'); g.sound('bonk', { volume: 0.5, pitch: -3 });
      p.impulse('impact', clamp(e.speed / 1200, 1, 3));
      break;
    case 'ceiling':
      g.fx.word('咚！', p.x, top + p.h + 24, '#FFD34E');
      g.fx.puff?.(p.x, top, 6);
      g.sound('bonk'); p.emote('stars');
      break;
    case 'bounce':
      g.fx.word('嘭！', p.x, top - 10, '#7FD8FF');
      g.fx.puff?.(p.x, p.y, 8);
      g.sound('boing');
      break;
    case 'wallBump':
      g.fx.puff?.(e.side === 'left' ? 8 : g.world.W - 8, p.y - p.h * 0.4, 4);
      g.sound('bonk', { volume: 0.35, pitch: 2 });
      break;
  }
});
bus.on('pet.land', e => {
  const p = g.pet;
  if (e.impact > 1150) { g.fx.word('咚！', p.x, p.y - p.h - 10, '#FF9A3C'); g.fx.puff?.(p.x, p.y, 12); g.sound('land'); g.sound('bonk', { volume: 0.4, pitch: -5 }); }
  else if (e.impact > 550) g.fx.puff?.(p.x, p.y, 5);
  if (e.skidding) g.sound('skid', { volume: 0.6 });
});
bus.on('pet.skidEnd', () => g.fx.puff?.(g.pet.x, g.pet.y, 4));
bus.on('pet.platformLost', () => { if (!g.pet.dragged) g.speech.say('perch_lost', { force: true }); });
bus.on('pet.platformJolt', () => {
  const p = g.pet; p.impulse('shake', 0.6);
  if (!p.asleep && !g.brain.cool('jolt', 8)) { g.brain.mark('jolt'); g.speech.say('perch_jolt', {}); }
});

// ------------------------------------------------------------------ game events -> UI / rewards / reactions
const fwd = name => bus.on(name, d => g.ui.onEvent?.(name, d));
['fed', 'bin.done', 'needs.low', 'schedule.block', 'levelup'].forEach(fwd);

bus.on('levelup', e => {
  g.speech.say('levelup', { force: true, vars: { level: e.level } });
  g.pet.emote('sparkle'); g.sound('levelup');
  trayState(); g.save.soon();
});
bus.on('coins', e => { if (e.delta > 0) { g.ui.onEvent?.('coins', { amount: e.delta }); g.sound('coin', { volume: 0.6 }); } });
bus.on('needs.low', e => { if (!g.pet.asleep) g.speech.say('low_' + e.need, {}); });
bus.on('bin.done', () => setTimeout(refreshBin, 1500));

bus.on('schedule.block', ({ block }) => {
  const p = g.pet, focus = g.pomodoro.phase === 'focus';
  if (block.kind === 'meal' && !p.asleep && !focus) g.brain.request('beg', { meal: block.meal }, 1);
  else if (block.kind === 'sleep' && !focus) { if (!p.asleep) g.speech.say('bedtime', { force: true }); g.brain.interruptAmbient(); }
  else if (block.kind === 'nap' && !focus) g.brain.interruptAmbient();
  // morning: sleeping() wakes him by itself once he's rested (with the proper good-morning routine)
});
// feeding him at meal time (first time per meal) earns a coin: following his routine pays off
bus.on('fed', () => {
  const b = g.schedule.current;
  if (b.kind !== 'meal') return;
  const key = new Date().toDateString() + '|' + b.id;
  if (g.mealRewarded === key) return;
  g.mealRewarded = key;
  g.progress.addCoins(1);
});

bus.on('pomodoro.phase', e => {
  g.ui.onEvent?.('pomodoro.phase', e);
  if (e.phase === 'focus') {
    if (e.fresh) { g.sound('focus.start'); g.speech.say('focus_start', { force: true }); }
    else { g.sound('break.end'); g.speech.say('break_end', { force: true }); }
    g.brain.interruptAmbient();
  } else if (e.phase === 'idle') {
    if (e.stopped && e.was === 'focus') g.speech.say('focus_stop', { force: true });
    g.brain.interruptAmbient();
  }
  trayState(); g.save.soon();
});
bus.on('pomodoro.pause', () => g.brain.interruptAmbient());
bus.on('pomodoro.done', e => {
  g.ui.onEvent?.('pomodoro.done', e);
  const pr = g.progress;
  pr.pomodorosTotal++; pr.addXp(10); pr.addCoins(2); pr.markActive();
  g.bond.focusTogether(); g.needs.add({ affection: 6 });
  g.sound('focus.end');
  g.brain.request('focusCelebrate', { session: false }, 2);
  g.save.soon();
});
bus.on('pomodoro.sessionDone', () => {
  g.progress.addXp(15);
  g.brain.request('focusCelebrate', { session: true }, 2);
});

// ------------------------------------------------------------------ host wiring
host.onCursor(p => g.world.onCursor(p));
host.onCommand(({ cmd, payload }) => g.dispatch(cmd, payload));
host.onDisplayChanged?.(d => { g.world.setDisplay(d); resize(); });
host.onFullscreen?.(on => { if (g.settings.hideInFullscreen) host.setHidden?.('fullscreen', on); });
if (host.onWindows) host.onWindows(list => g.world.setWindows(list));
else host.getWindows?.().then(list => g.world.setWindows(list)).catch(() => {});

// you were away (no input for 5+ min) -> he notices you're back
host.onIdle?.(secs => {
  if (secs >= 300) { if (!g.away) g.awaySince = Date.now() - secs * 1000; g.away = true; }
  else if (g.away && secs < 3) {
    g.away = false;
    const p = g.pet, ms = Date.now() - (g.awaySince || Date.now());
    if (!p.asleep && p.visible && g.pomodoro.phase !== 'focus') g.brain.request('welcomeBack', { ms }, 2);
  }
});

async function refreshBin() {
  try {
    const r = await host.bin.info();
    if (r && !g.binState.busy) Object.assign(g.binState, { count: r.count ?? 0, bytes: r.bytes ?? 0, available: r.available !== false });
  } catch { g.binState.available = false; }
}

// ------------------------------------------------------------------ per-frame
function updateFace() {
  const p = g.pet, c = g.world.cursor;
  const emo = p.currentEmotion(g.needs.baseEmotion());
  A.setEmotion(emo, p.emotionOverride ? (p.emotionIntensity ?? 1) : 1);
  let look = p.lookTarget || null;
  if (!look && !p.asleep && c.known) {
    const d = Math.hypot(c.x - p.x, c.y - (p.y - p.h * 0.6));
    const st = g.bond.stance;
    if (d < (st === 'scared' || st === 'wary' ? 900 : 520) && (g.world.cursorActive || d < 200)) look = { x: c.x, y: c.y };
  }
  A.lookAt(look);
}

// Core-side body transforms the animator doesn't do itself: tumble spin, wall flattening.
const ANIM_SPINS = typeof A.setSpin === 'function';
let rot = 0;
function drawPet(dt) {
  const p = g.pet;
  if (!p.visible) return;
  let sx = 1, sy = 1, ang = 0, ox = p.x, oy = p.y - p.h * 0.45;
  if (!ANIM_SPINS && p.thrown && !p.grounded && !p.wall && Math.abs(p.spin) > 1.2) {
    rot += p.spin * dt;
    ang = Math.round(rot / (Math.PI / 6)) * (Math.PI / 6); // snapped: chunky pixel spin
  } else rot = 0;
  if (p.wall && !A.constructor.ACTIONS?.includes('splat')) {
    const k = p.wall.phase === 'splat' ? 0.55 : 0.78;
    sx = k; sy = 1 + (1 - k) * 0.35; ox = p.wall.side === 'left' ? p.x - p.halfW * 0.9 : p.x + p.halfW * 0.9; oy = p.y;
  }
  if (ang || sx !== 1 || sy !== 1) {
    ctx.save();
    ctx.translate(Math.round(ox * dpr), Math.round(oy * dpr));
    if (ang) ctx.rotate(ang);
    ctx.scale(sx, sy);
    ctx.translate(-Math.round(ox * dpr), -Math.round(oy * dpr));
    A.draw(ctx, p.x, p.y);
    ctx.restore();
  } else A.draw(ctx, p.x, p.y);
}

function drawDebug() {
  ctx.save();
  ctx.lineWidth = 2 * dpr;
  for (const q of [g.world.floor, ...g.world.platforms]) {
    ctx.strokeStyle = q.kind === 'floor' ? '#0f0' : q.temp ? '#f0f' : '#ff0';
    ctx.beginPath(); ctx.moveTo(q.x1 * dpr, q.y * dpr); ctx.lineTo(q.x2 * dpr, q.y * dpr); ctx.stroke();
  }
  const b = A.getBounds();
  ctx.strokeStyle = '#0ff'; ctx.strokeRect(b.x * dpr, b.y * dpr, b.w * dpr, b.h * dpr);
  ctx.fillStyle = '#000a'; ctx.fillRect(8 * dpr, 8 * dpr, 360 * dpr, 64 * dpr);
  ctx.fillStyle = '#fff'; ctx.font = `${12 * dpr}px monospace`;
  const n = g.needs.v, cur = g.brain.current;
  ctx.fillText(`${cur?.name ?? '-'} | anim ${A.action} | ${g.bond.stance} L${g.bond.love | 0} F${g.bond.fear | 0}`, 16 * dpr, 26 * dpr);
  ctx.fillText(`H${n.hunger | 0} E${n.energy | 0} F${n.fun | 0} A${n.affection | 0} mood ${g.needs.mood | 0}`, 16 * dpr, 44 * dpr);
  ctx.fillText(`x${g.pet.x | 0} y${g.pet.y | 0} g${+g.pet.grounded} fly${+g.pet.flying} vx${g.pet.vx | 0} vy${g.pet.vy | 0}`, 16 * dpr, 62 * dpr);
  ctx.restore();
}

function snapshot() {
  const p = g.pet, act = g.brain.activity, n = g.needs.v, pr = g.progress;
  return {
    name: g.name, now: Date.now(), character: g.character,
    characters: Object.keys(CHARACTERS).map(id => ({ id, name: id === g.character ? g.name : g.chars[id].name })),
    pet: {
      x: p.x, y: p.y, facing: p.facing, visible: p.visible,
      activity: act.id, activityLabel: act.label,
      emotion: A.emotion, mood: Math.round(g.needs.mood),
      asleep: p.asleep, staying: p.staying,
      bounds: A.getBounds(),
      anchors: { head: A.getAnchor('head'), top: A.getAnchor('top'), mouth: A.getAnchor('mouth') },
    },
    needs: { hunger: Math.round(n.hunger), energy: Math.round(n.energy), fun: Math.round(n.fun), affection: Math.round(n.affection) },
    bond: { love: Math.round(g.bond.love), fear: Math.round(g.bond.fear), stance: g.bond.stance, label: g.bond.label },
    schedule: g.schedule.snapshot(),
    pomodoro: g.pomodoro.snapshot(),
    bin: { ...g.binState },
    progress: pr.snapshot(),
    wardrobe: { owned: pr.owned, equipped: pr.equipped },
    inner: g.inner.snapshot(),
    romance: { received: g.romance.received.slice(), hugs: g.romance.hugs, offering: !!g.romance.offer },
    gacha: { cost: GACHA_COST, last: pr.lastGacha },
    settings: g.settings,
    ui: { menuAllowed: !p.dragged && !g.interaction.dragging && p.visible },
  };
}

let lastTray = '';
function tick(dt, render) {
  g.world.update();
  g.inner.update(dt); lifeTick(g);
  g.needs.update(); g.bond.update(); g.schedule.update(); g.pomodoro.update();
  g.interaction.update(dt);
  g.brain.update(dt);
  g.pet.update(dt);
  g.fx.update(dt);
  updateFace();
  A.update(dt);
  if (render) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    g.fx.drawBehind(ctx, dpr);
    drawPet(dt);
    g.fx.drawFront(ctx, dpr);
    if (DEBUG) drawDebug();
  }
  g.ui.update(snapshot(), dt);
  const ts = `${g.pet.asleep}|${g.pomodoro.phase}`;
  if (ts !== lastTray) { lastTray = ts; trayState(); }
}

let last = now(), lastRaf = now();
function frame() {
  const t = now();
  const dt = Math.min(0.05, (t - last) / 1000); last = t; lastRaf = t;
  try { tick(dt, true); } catch (e) { console.error('[core] frame error', e); }
  requestAnimationFrame(frame);
}
// rAF stops while the window is hidden: keep the simulation (timers, needs, pomodoro) alive anyway.
setInterval(() => {
  const t = now();
  if (t - lastRaf < 400) return;
  const dt = Math.min(0.25, (t - last) / 1000); last = t;
  try { tick(dt, false); } catch (e) { console.error('[core] bg tick error', e); }
}, 250);

// ------------------------------------------------------------------ boot
async function boot() {
  resize();
  try { g.world.setDisplay(await host.getDisplay()); } catch (e) { console.error('[core] display', e); }
  const saved = await g.save.load();
  // language: the save is the source of truth; the first launch asks
  if (g.settings.language) { if (setLang(g.settings.language)) { location.reload(); return; } }
  else if (langChosen) g.settings.language = lang;
  else g.ui.askLanguage?.(l => g.dispatch('settings.set', { key: 'language', value: l }));
  g.applySettings();
  applyCharacter(g);
  g.progress.markActive();

  const p = g.pet, w = g.world;
  const stillAsleep = saved?.pet?.asleep && g.schedule.isNight;
  p.x = clamp(saved?.pet?.x ?? w.W * 0.62, p.halfW, w.W - p.halfW);
  p.face(p.x > w.W / 2 ? -1 : 1);
  if (stillAsleep) {
    p.x = clamp(p.x, 30 * p.scale, w.W - 30 * p.scale); // room for his bed
    p.y = w.floorY; p.landOn(w.floor, 0);
    p.asleep = true; p.sleepKind = saved.pet.sleepKind || 'night'; p.sleepStarted = saved.pet.sleepStarted || Date.now();
    p.play('sleep');
  } else {
    // entrance: he drops in from the top of the screen
    p.y = p.h + 4; p.vy = 300; p.grounded = false;
    p.play('fall');
    const away = g.save.lastSeen ? Date.now() - g.save.lastSeen : 0;
    if (away > 10 * 60e3) g.brain.request('welcomeBack', { ms: away }, 2);
    else g.brain.request('greet', { kind: 'hello' }, 2);
  }
  g.save.start();
  refreshBin();
  setInterval(refreshBin, 5 * 60e3);
  last = now();
  requestAnimationFrame(frame);
  host.log?.('renderer ready');
}
boot();
