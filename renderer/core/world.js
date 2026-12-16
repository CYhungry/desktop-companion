// World: display geometry, the floor (top of the taskbar), window-top platforms, temp ledges, cursor tracking.
import { now } from './util.js';

function subtract(segs, a, b) {
  const out = [];
  for (const [s, e] of segs) {
    if (b <= s || a >= e) { out.push([s, e]); continue; }
    if (a > s) out.push([s, a]);
    if (b < e) out.push([b, e]);
  }
  return out;
}

export class World {
  constructor(g) {
    this.g = g;
    this.W = innerWidth; this.H = innerHeight; this.workTop = 0;
    this.floorY = innerHeight - 48;
    this.floor = { id: 'floor', kind: 'floor', x1: 0, x2: this.W, y: this.floorY };
    this.windows = []; this.windowById = new Map();
    this.platforms = []; this.temps = [];
    this.cursor = { x: -9999, y: -9999, vx: 0, vy: 0, speed: 0, lastMove: 0, lastSample: 0, known: false };
    this.hist = [];
  }

  setDisplay(d) {
    this.W = d.bounds.width; this.H = d.bounds.height;
    const wa = d.workArea;
    this.workTop = wa.y;
    this.floorY = Math.min(this.H - 1, wa.y + wa.height);
    this.floor = { id: 'floor', kind: 'floor', x1: 0, x2: this.W, y: this.floorY };
    this.recompute();
    this.g.pet?.reattach();
  }

  onCursor(p) {
    const t = now(), c = this.cursor;
    if (c.known && (p.x !== c.x || p.y !== c.y)) c.lastMove = t;
    c.known = true; c.x = p.x; c.y = p.y; c.lastSample = t;
    this.hist.push({ x: p.x, y: p.y, t });
    while (this.hist.length > 10) this.hist.shift();
    const old = this.hist.find(h => t - h.t <= 90) || this.hist[0];
    const dt = Math.max(0.012, (t - old.t) / 1000);
    c.vx = (p.x - old.x) / dt; c.vy = (p.y - old.y) / dt; c.speed = Math.hypot(c.vx, c.vy);
  }

  update() {
    const c = this.cursor;
    if (now() - c.lastSample > 120) { c.vx = 0; c.vy = 0; c.speed = 0; }
  }

  get cursorActive() { return now() - this.cursor.lastMove < 4000; }

  setWindows(list) {
    this.windows = list || [];
    this.windowById = new Map(this.windows.map(w => [w.id, w]));
    this.recompute();
    this.g.pet?.reattach();
  }

  recompute() {
    const out = [];
    const g = this.g;
    if (g.settings?.perchOnWindows !== false) {
      const petH = g.pet ? g.pet.h : 120;
      const list = this.windows;
      for (let i = 0; i < list.length; i++) {
        const w = list[i];
        if (w.max || w.w < 180 || w.h < 100) continue;
        const y = Math.round(w.y);
        if (y < petH + 6 || y > this.floorY - 70) continue;
        let segs = [[Math.max(6, w.x + 10), Math.min(this.W - 6, w.x + w.w - 10)]];
        for (let j = 0; j < i; j++) {
          const o = list[j];
          if (o.y - 2 <= y && o.y + o.h >= y) segs = subtract(segs, o.x - 4, o.x + o.w + 4);
        }
        for (const [a, b] of segs) {
          if (b - a >= 90) out.push({ id: `w${w.id}_${Math.round(a)}`, kind: 'window', win: w.id, title: w.title, x1: a, x2: b, y, wx: w.x, wy: w.y });
        }
      }
    }
    this.platforms = out;
  }

  findLanding(x, y0, y1) {
    let best = null;
    const test = p => {
      if (x >= p.x1 && x <= p.x2 && p.y >= y0 - 0.5 && p.y <= y1 + 0.5 && (!best || p.y < best.y)) best = p;
    };
    for (const p of this.platforms) test(p);
    for (const p of this.temps) test(p);
    test(this.floor);
    return best;
  }

  platformForWindow(winId, x) {
    return this.platforms.find(q => q.win === winId && x >= q.x1 - 6 && x <= q.x2 + 6) || null;
  }

  randomPerch(excludeId) {
    const cands = this.platforms.filter(p => p.id !== excludeId && p.x2 - p.x1 >= 110);
    if (!cands.length) return null;
    const p = cands[Math.floor(Math.random() * cands.length)];
    const m = 30;
    return { p, x: p.x1 + m + Math.random() * Math.max(1, p.x2 - p.x1 - 2 * m) };
  }

  addTemp(p) { p.temp = true; p.kind = p.kind || 'temp'; this.temps.push(p); return p; }
  removeTemp(p) {
    this.temps = this.temps.filter(q => q !== p);
    if (this.g.pet?.platform === p) this.g.pet.fall();
  }
}
