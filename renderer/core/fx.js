// World FX drawn by core: dropped food, thrown trash bag, crayon doodles on the "glass", confetti, dust,
// comic impact words (own pixel font), bin sparkles, Cookie's own trash can.
import { t } from '../shared/i18n.js';
import { drawItem } from '../anim/items.js';
import { rand, pick, clamp } from './util.js';
import { G } from './pet.js';

// ---------------------------------------------------------------- tiny pixel font for impact words
const FONT = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'], B: ['###.', '#..#', '###.', '#..#', '###.'], C: ['.###', '#...', '#...', '#...', '.###'],
  D: ['###.', '#..#', '#..#', '#..#', '###.'], E: ['####', '#...', '###.', '#...', '####'], F: ['####', '#...', '###.', '#...', '#...'],
  G: ['.###', '#...', '#.##', '#..#', '.###'], H: ['#..#', '#..#', '####', '#..#', '#..#'], I: ['###', '.#.', '.#.', '.#.', '###'],
  K: ['#..#', '#.#.', '##..', '#.#.', '#..#'], L: ['#...', '#...', '#...', '#...', '####'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'], O: ['.##.', '#..#', '#..#', '#..#', '.##.'], P: ['###.', '#..#', '###.', '#...', '#...'],
  R: ['###.', '#..#', '###.', '#.#.', '#..#'], S: ['.###', '#...', '.##.', '...#', '###.'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#..#', '#..#', '#..#', '#..#', '.##.'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['####', '..#.', '.#..', '#...', '####'], '!': ['#', '#', '#', '.', '#'], '?': ['###', '..#', '.#.', '...', '.#.'],
  '-': ['...', '...', '###', '...', '...'], ' ': ['..', '..', '..', '..', '..'], '+': ['...', '.#.', '###', '.#.', '...'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#', '##', '.#', '.#', '.#'], 2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '###', '..#', '###'],
  4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
};
function textBitmap(text) {
  const cols = [];
  for (const ch of text.toUpperCase()) {
    const gl = FONT[ch] || FONT[' '];
    const w = gl[0].length;
    for (let x = 0; x < w; x++) cols.push(gl.map(r => r[x] === '#'));
    cols.push([false, false, false, false, false]);
  }
  cols.pop();
  return { w: cols.length, h: 5, at: (x, y) => cols[x]?.[y] };
}

// ---------------------------------------------------------------- crayon doodles
const DOODLES = {
  heart: ['.###...###.', '#...#.#...#', '#....#....#', '#.........#', '.#.......#.', '..#.....#..', '...#...#...', '....#.#....', '.....#.....'],
  sun: ['......#......', '..#...#...#..', '...#.....#...', '.....###.....', '....#...#....', '##.#.....#.##', '...#.....#...', '....#...#....', '.....###.....', '...#.....#...', '..#...#...#..', '......#......'],
  smiley: ['...#####...', '..#.....#..', '.#.......#.', '#..#...#..#', '#.........#', '#.#.....#.#', '#..#...#..#', '.#..###..#.', '..#.....#..', '...#####...'],
  star: ['.....#.....', '....#.#....', '....#.#....', '#####.#####', '.#.......#.', '..#.....#..', '..#..#..#..', '.#..#.#..#.', '.#.#...#.#.', '##.......##'],
  dino: ['.......####..', '......#....#.', '......#.#..#.', '......#....##', '#.....#...#..', '##....#..##..', '.#...#....#..', '.#####.....#.', '..#........#.', '...#.####.#..', '...#.#..#.#..', '...##...##...'],
  hi: ['#..#.###', '#..#..#.', '####..#.', '#..#..#.', '#..#.###'],
  flower: ['...##.##...', '..#..#..#..', '..#.....#..', '...#.#.#...', '..#..#..#..', '..#.....#..', '...##.##...', '.....#.....', '...#.#.....', '....##..#..', '.....#.##..', '.....#.....'],
};
const CRAYON = ['#FF6B5A', '#FFC94A', '#6FD3A8', '#7FD8FF', '#8E7CC3', '#FF8FA3', '#FF9A3C'];

function strokeOrder(rows) {
  const pts = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') pts.push({ x, y }); }));
  if (!pts.length) return pts;
  const out = [];
  let cur = pts.reduce((a, b) => (b.x < a.x || (b.x === a.x && b.y < a.y) ? b : a));
  const left = new Set(pts); left.delete(cur); out.push(cur);
  while (left.size) {
    let best = null, bd = Infinity;
    for (const p of left) { const d = (p.x - cur.x) ** 2 + (p.y - cur.y) ** 2; if (d < bd) { bd = d; best = p; } }
    left.delete(best); out.push(best); cur = best;
  }
  return out;
}

// scene sets (anim/items.js): h = art rows, front = drawn over him, lift = raised off the floor, flips = mirror with him
const SCENES = {
  office:  { id: 'set_office', h: 21, front: true },
  home:    { id: 'set_home', h: 15, dx: -4 },
  bed:     { id: 'set_bed', h: 13, flips: true },
  window:  { id: 'set_window', h: 21, lift: 6, zoom: 2 },
};

const WORD_COLORS = { BONK: '#FFC94A', SPLAT: '#FF8FA3', BOING: '#7FD8FF', THUD: '#FF9A3C', YEET: '#6FD3A8', POW: '#FFC94A', OOF: '#FF9A3C', SKRRT: '#8E7CC3', WHEE: '#6FD3A8' };

export class FX {
  constructor(g) {
    this.g = g;
    this.items = []; this.projectiles = []; this.doodles = []; this.parts = []; this.words = []; this.sparkles = []; this.cans = [];
  }

  // ---------------------------------------------------------------- spawners
  dropFood(id, x, y) {
    const it = { kind: 'food', id, x, y, vx: rand(-30, 30), vy: -120, rot: 0, landed: false, gone: false, platform: null, t: 0, bounced: false };
    this.items.push(it);
    return it;
  }
  removeItem(it) { it.gone = true; this.items = this.items.filter(i => i !== it); }

  throwItem(id, from, to, dur, onArrive) {
    const arc = Math.max(60, Math.abs(to.x - from.x) * 0.35 + 40);
    this.projectiles.push({ id, from: { ...from }, to: { ...to }, dur, t: 0, arc, onArrive, rot: 0, spin: rand(8, 14) * (to.x < from.x ? -1 : 1) });
  }

  startDoodle(pet, kind) {
    const k = kind || pick(Object.keys(DOODLES));
    const rows = DOODLES[k];
    const order = strokeOrder(rows);
    const w = rows[0].length, h = rows.length;
    const ps = pet.scale; // CSS px per doodle pixel
    const cx = pet.x + pet.facing * (pet.halfW + (w * ps) / 2 + 6);
    const cy = pet.y - pet.h * 0.62;
    const d = { kind: k, rows, order, w, h, ps, x: clamp(cx - (w * ps) / 2, 4, this.g.world.W - w * ps - 4), y: Math.max(4, cy - (h * ps) / 2),
      color: pick(CRAYON), progress: 0, drawn: 0, life: 0, maxLife: 55, alpha: 1, seed: Math.random() * 1000, done: false };
    this.doodles.push(d);
    if (this.doodles.length > 6) this.doodles.shift();
    return d;
  }

  confetti(x, y, n = 40) {
    if (this.g.settings.reduceMotion) n = Math.round(n / 3);
    for (let i = 0; i < n; i++) {
      this.parts.push({ kind: 'confetti', x, y, vx: rand(-260, 260), vy: rand(-620, -220), life: rand(1.6, 2.6), t: 0,
        color: pick(CRAYON), size: pick([1, 1, 2]), wob: rand(0, 6) });
    }
  }
  puff(x, y, n = 8, color = '#E9E2F3') {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
      this.parts.push({ kind: 'dust', x, y, vx: Math.cos(a) * rand(40, 130), vy: Math.sin(a) * rand(20, 70) - 30, life: rand(0.35, 0.6), t: 0, color, size: pick([1, 2, 2, 3]) });
    }
  }
  wallBurst(side, y) {
    const x = side === 'left' ? 2 : this.g.world.W - 2;
    for (let i = 0; i < 10; i++) {
      const a = (side === 'left' ? 0 : Math.PI) + rand(-1.2, 1.2);
      this.parts.push({ kind: 'dust', x, y: y + rand(-30, 30), vx: Math.cos(a) * rand(80, 220), vy: Math.sin(a) * rand(80, 220), life: rand(0.3, 0.55), t: 0, color: '#FFF4D6', size: pick([1, 2]) });
    }
    this.sparkles.push({ x, y, t: 0, life: 0.5, burst: true, side });
  }
  // floating little hearts (pink)
  hearts(x, y, n = 6) {
    // keep it understated: a couple of hearts at most, and not every few seconds
    const now = performance.now();
    if (now - (this._lastHearts || 0) < 6000) return;
    this._lastHearts = now; n = Math.min(n, n >= 6 ? 2 : 1);
    for (let i = 0; i < n; i++) this.parts.push({ kind: 'heart', x: x + rand(-20, 20), y: y + rand(-6, 6), vx: rand(-25, 25), vy: rand(-90, -45), life: rand(1.2, 2), t: -i * 0.08, color: pick(['#FF9EC4', '#FF6B9A', '#FFC2DA']), size: 1, wob: rand(0, 6) });
  }
  // a little set around him (office desk, sofa, bed, window). Anchored where he stands.
  setScene(kind, opts = {}) {
    const p = this.g.pet;
    this.scene = { kind, x: p.x + (opts.dx || 0), y: p.y, t: 0, out: 0, flip: opts.flip ?? p.facing > 0 };
    return this.scene;
  }
  endScene() { if (this.scene && !this.scene.out) this.scene.out = 0.0001; }
  get sceneKind() { return this.scene && !this.scene.out ? this.scene.kind : null; }
  // a sky behind everything: 'stars' (night) or 'sunset' (pink evening)
  sky(kind, secs = 25) {
    const W = this.g.world.W, H = this.g.world.H;
    const stars = kind === 'stars' ? Array.from({ length: 70 }, () => ({ x: rand(0, W), y: rand(0, H * 0.75), s: pick([1, 1, 1, 2]), ph: rand(0, 6) })) : null;
    this.skyFx = { kind, t: 0, life: secs, stars, shoot: null, nextShoot: rand(2, 5) };
  }
  skyEnd() { if (this.skyFx) this.skyFx.life = Math.min(this.skyFx.life, this.skyFx.t + 1.5); }
  word(text, x, y, color) {
    text = t(text);
    if (/[^\x00-\x7F]/.test(text)) { // Chinese words: rendered with the system font, chunky outline
      this.words.push({ cjk: text, x, y, t: 0, life: 1.1, color: color || '#FFC94A', rot: rand(-0.12, 0.12) });
      if (this.words.length > 5) this.words.shift();
      return;
    }
    const bm = textBitmap(text);
    const key = text.replace(/[^A-Z]/gi, '').toUpperCase();
    this.words.push({ bm, x, y, t: 0, life: 1.1, color: color || WORD_COLORS[key] || '#FFC94A', rot: rand(-0.12, 0.12) });
    if (this.words.length > 5) this.words.shift();
  }
  sparkleRect(r) {
    for (let i = 0; i < 6; i++) this.sparkles.push({ x: r.x + rand(0, r.w), y: r.y + rand(0, r.h), t: -i * 0.12, life: 0.8 });
  }
  spawnCan(x, floorY) {
    const c = { x, y: floorY - 300, vy: 0, floorY, landed: false, alpha: 1, leaving: false, shake: 0 };
    this.cans.push(c);
    return c;
  }
  despawnCan(c) { c.leaving = true; }

  // ---------------------------------------------------------------- update
  update(dt) {
    const w = this.g.world;
    if (this.skyFx) {
      const s = this.skyFx; s.t += dt;
      if (s.kind === 'stars') {
        s.nextShoot -= dt;
        if (s.nextShoot <= 0 && !s.shoot) { s.shoot = { x: rand(w.W * 0.2, w.W), y: rand(10, w.H * 0.3), t: 0 }; s.nextShoot = rand(4, 9); this.g.sound('sparkle', { volume: 0.25 }); }
        if (s.shoot) { s.shoot.t += dt; if (s.shoot.t > 0.9) s.shoot = null; }
      }
      if (s.t > s.life) this.skyFx = null;
    }
    if (this.scene) {
      const S = this.scene, p = this.g.pet;
      S.t += dt;
      if (!S.out && (p.dragged || !p.visible || Math.abs(p.x - S.x) > 70 || p.y < S.y - 40)) S.out = 0.0001;
      if (S.out) { S.out += dt; if (S.out > 0.6) this.scene = null; }
    }
    for (const it of this.items) {
      it.t += dt;
      if (it.landed) {
        if (it.platform && it.platform.kind === 'window') {
          const np = w.platformForWindow(it.platform.win, it.x);
          if (np) { it.x += np.wx - it.platform.wx; it.y = np.y; it.platform = np; }
          else { it.landed = false; it.platform = null; }
        }
        if (it.t > 90) this.removeItem(it);
        continue;
      }
      const prevY = it.y;
      it.vy += G * 0.8 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vx * dt * 0.05;
      if (it.vy > 0) {
        const p = w.findLanding(it.x, prevY, it.y);
        if (p) {
          if (!it.bounced && it.vy > 400) { it.bounced = true; it.y = p.y; it.vy = -it.vy * 0.35; it.vx *= 0.5; this.g.sound('pop', { volume: 0.35, pitch: 4 }); }
          else { it.y = p.y; it.landed = true; it.platform = p; it.rot = 0; this.g.bus.emit('fx.itemLanded', it); }
        }
      }
    }
    for (const pr of this.projectiles) {
      pr.t += dt;
      pr.rot += pr.spin * dt;
      if (pr.t >= pr.dur && !pr.done) { pr.done = true; try { pr.onArrive?.(); } catch (e) { console.error(e); } }
    }
    this.projectiles = this.projectiles.filter(p => !p.done);

    for (const d of this.doodles) {
      if (!d.done) {
        if (this.g.pet.action === 'doodle') {
          const before = d.drawn;
          d.progress = Math.min(1, d.progress + dt / 3.6);
          d.drawn = Math.floor(d.progress * d.order.length);
          if (d.drawn !== before && Math.floor(d.drawn / 6) !== Math.floor(before / 6)) this.g.sound('doodle', { volume: 0.35 });
          if (d.progress >= 1) d.done = true;
        }
      } else {
        d.life += dt;
        if (d.life > d.maxLife) d.alpha = Math.max(0, 1 - (d.life - d.maxLife) / 3);
      }
    }
    this.doodles = this.doodles.filter(d => d.alpha > 0);

    for (const p of this.parts) {
      p.t += dt;
      if (p.t < 0) continue;
      if (p.kind === 'heart') { p.x += (p.vx + Math.sin(p.t * 5 + p.wob) * 18) * dt; p.y += p.vy * dt; p.vy *= Math.pow(0.6, dt); }
      else if (p.kind === 'confetti') { p.vy += 900 * dt; p.vx *= Math.pow(0.4, dt); p.x += (p.vx + Math.sin(p.t * 8 + p.wob) * 40) * dt; p.y += p.vy * dt; }
      else { p.vx *= Math.pow(0.05, dt); p.vy *= Math.pow(0.05, dt); p.x += p.vx * dt; p.y += p.vy * dt; }
    }
    this.parts = this.parts.filter(p => p.t < p.life && p.y < w.H + 20);
    for (const wd of this.words) wd.t += dt;
    this.words = this.words.filter(wd => wd.t < wd.life);
    for (const s of this.sparkles) s.t += dt;
    this.sparkles = this.sparkles.filter(s => s.t < s.life);
    for (const c of this.cans) {
      if (!c.landed) { c.vy += G * dt; c.y += c.vy * dt; if (c.y >= c.floorY) { c.y = c.floorY; c.landed = true; this.puff(c.x, c.floorY, 8); this.g.sound('land', { volume: 0.5 }); } }
      if (c.shake > 0) c.shake = Math.max(0, c.shake - dt);
      if (c.leaving) c.alpha -= dt * 2;
    }
    this.cans = this.cans.filter(c => c.alpha > 0);
  }

  // ---------------------------------------------------------------- draw
  drawBehind(ctx, dpr) {
    const px = Math.max(1, Math.round(this.g.pet.scale * dpr));
    if (this.skyFx) this._drawSky(ctx, dpr);
    this._drawScene(ctx, dpr, false);
    // doodles
    for (const d of this.doodles) {
      const n = d.done ? d.order.length : d.drawn;
      const s = Math.max(1, Math.round(d.ps * dpr));
      ctx.globalAlpha = d.alpha * 0.92;
      for (let i = 0; i < n; i++) {
        const p = d.order[i];
        const j = Math.sin(d.seed + i * 12.9898) * 43758.5453; const r = j - Math.floor(j);
        if (r < 0.06) continue; // crayon gaps
        ctx.fillStyle = d.color;
        ctx.globalAlpha = d.alpha * (0.75 + r * 0.25);
        ctx.fillRect(Math.round((d.x + p.x * d.ps) * dpr), Math.round((d.y + p.y * d.ps) * dpr), s, s);
      }
      ctx.globalAlpha = 1;
    }
    // trash cans
    for (const c of this.cans) {
      const sh = c.shake > 0 ? Math.round(Math.sin(c.shake * 60) * 2) : 0;
      drawItem(ctx, 'trashcan', Math.round((c.x + sh) * dpr), Math.round((c.y - 8 * this.g.pet.scale) * dpr), px, { alpha: Math.max(0, c.alpha) });
    }
    // food on the ground / falling
    for (const it of this.items) {
      const bob = it.landed ? Math.round(Math.sin(it.t * 3) * 1) : 0;
      drawItem(ctx, it.id, Math.round(it.x * dpr), Math.round((it.y - 6 * this.g.pet.scale + bob) * dpr), px, { rotation: it.rot });
    }
  }

  _drawScene(ctx, dpr, front) {
    const S = this.scene;
    if (!S || this.g.settings.scenes === false) return;
    const L = SCENES[S.kind];
    if (!L || !!L.front !== front) return;
    const z = L.zoom || 1, sc = this.g.pet.scale, px = Math.max(1, Math.round(sc * dpr)) * z, u = px / dpr / z; // CSS px per art px (as drawn)
    const a = Math.min(1, S.t / 0.5) * (S.out ? Math.max(0, 1 - S.out / 0.6) : 1);
    const yc = S.y - (L.h * z / 2 + (L.lift || 0)) * u;
    drawItem(ctx, L.id, Math.round((S.x + (L.dx || 0) * u * (S.flip ? -1 : 1)) * dpr), Math.round(yc * dpr), px, { alpha: a, flip: L.flips ? S.flip : false });
  }

  drawFront(ctx, dpr) {
    this._drawScene(ctx, dpr, true);
    const px = Math.max(1, Math.round(this.g.pet.scale * dpr));
    for (const pr of this.projectiles) {
      const k = Math.min(1, pr.t / pr.dur);
      const x = pr.from.x + (pr.to.x - pr.from.x) * k;
      const y = pr.from.y + (pr.to.y - pr.from.y) * k - Math.sin(k * Math.PI) * pr.arc;
      drawItem(ctx, pr.id, Math.round(x * dpr), Math.round(y * dpr), px, { rotation: pr.rot });
    }
    const unit = Math.max(1, Math.round(dpr * 2));
    for (const p of this.parts) {
      if (p.t < 0) continue;
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = p.kind === 'confetti' || p.kind === 'heart' ? Math.min(1, a * 2) : a;
      ctx.fillStyle = p.color;
      const s = p.size * unit;
      const x = Math.round(p.x * dpr), y = Math.round(p.y * dpr);
      if (p.kind === 'heart') { // 5x4 pixel heart
        for (const [hx, hy] of HEART_PX) ctx.fillRect(x + hx * s, y + hy * s, s, s);
      } else ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
    for (const s of this.sparkles) {
      if (s.t < 0) continue;
      const a = 1 - s.t / s.life;
      const r = Math.round((s.burst ? 10 + s.t * 60 : 3 + Math.sin((s.t / s.life) * Math.PI) * 5) * dpr);
      ctx.globalAlpha = a; ctx.fillStyle = '#FFF7E8';
      const x = Math.round(s.x * dpr), y = Math.round(s.y * dpr), u = unit;
      ctx.fillRect(x - r, y - u / 2, r * 2, u); ctx.fillRect(x - u / 2, y - r, u, r * 2);
    }
    ctx.globalAlpha = 1;
    // comic words
    for (const wd of this.words) {
      const k = wd.t / wd.life;
      if (wd.cjk) {
        const pop = k < 0.12 ? 1 + (1 - k / 0.12) * 0.6 : 1;
        const size = Math.round(13 * this.g.pet.scale * dpr * 0.5 * pop + 8 * dpr);
        ctx.save();
        ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.translate(Math.round(wd.x * dpr), Math.round((wd.y - k * 30) * dpr)); ctx.rotate(wd.rot);
        ctx.font = `900 ${size}px "Microsoft YaHei UI","Microsoft YaHei",sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size * 0.22); ctx.strokeStyle = '#2B2340';
        ctx.strokeText(wd.cjk, 0, 0); ctx.fillStyle = wd.color; ctx.fillText(wd.cjk, 0, 0);
        ctx.restore();
        continue;
      }
      const pop = k < 0.12 ? 1 + (1 - k / 0.12) * 0.8 : 1;
      const cell = Math.max(2, Math.round(this.g.pet.scale * dpr * 1.1 * pop));
      const W = wd.bm.w * cell, H = wd.bm.h * cell;
      const ox = Math.round(wd.x * dpr - W / 2), oy = Math.round((wd.y - k * 30) * dpr - H / 2);
      ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      ctx.save(); ctx.translate(ox + W / 2, oy + H / 2); ctx.rotate(wd.rot); ctx.translate(-W / 2, -H / 2);
      // outline pass
      ctx.fillStyle = '#2B2340';
      for (let x = 0; x < wd.bm.w; x++) for (let y = 0; y < 5; y++) if (wd.bm.at(x, y)) ctx.fillRect(x * cell - cell / 2, y * cell - cell / 2, cell * 2, cell * 2);
      for (let x = 0; x < wd.bm.w; x++) for (let y = 0; y < 5; y++) if (wd.bm.at(x, y)) {
        ctx.fillStyle = y === 4 ? shade(wd.color) : wd.color;
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // a patch of sky around him: stars at night, a pink sunset in the evening. Soft edges so your desktop shows through.
  _drawSky(ctx, dpr) {
    const s = this.skyFx, p = this.g.pet, w = this.g.world;
    const a = Math.min(1, s.t / 1.5, (s.life - s.t) / 1.5);
    if (a <= 0) return;
    const cx = p.x * dpr, cy = (p.y - p.h * 0.9) * dpr, R = Math.max(220, p.h * 3.2) * dpr;
    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, R);
    if (s.kind === 'stars') { grad.addColorStop(0, 'rgba(30,26,70,0.85)'); grad.addColorStop(0.7, 'rgba(36,30,86,0.55)'); grad.addColorStop(1, 'rgba(36,30,86,0)'); }
    else { grad.addColorStop(0, 'rgba(255,190,140,0.8)'); grad.addColorStop(0.45, 'rgba(255,150,190,0.55)'); grad.addColorStop(1, 'rgba(160,110,210,0)'); }
    ctx.globalAlpha = a; ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    if (s.kind === 'stars') {
      const u = Math.max(1, Math.round(dpr * 2));
      for (const st of s.stars) {
        const x = st.x * dpr, y = st.y * dpr, d = Math.hypot(x - cx, y - cy) / R;
        if (d > 0.95) continue;
        const tw = 0.6 + 0.4 * Math.sin(s.t * 2.2 + st.ph);
        ctx.globalAlpha = a * Math.min(1, (1 - d) * 1.6) * tw;
        ctx.fillStyle = '#FFF3C0';
        const sz = st.s * u + u, X = Math.round(x), Y = Math.round(y);
        ctx.fillRect(X, Y, sz, sz);
        if (st.s > 1) { ctx.fillRect(X - sz, Y, sz * 3, sz); ctx.fillRect(X, Y - sz, sz, sz * 3); } // a little twinkle cross
      }
      if (s.shoot) {
        const k = s.shoot.t / 0.9, x = (s.shoot.x - k * 160) * dpr, y = (s.shoot.y + k * 70) * dpr;
        ctx.globalAlpha = a * (1 - k); ctx.strokeStyle = '#FFF7E0'; ctx.lineWidth = 2 * dpr;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40 * dpr, y - 17 * dpr); ctx.stroke();
      }
    } else {
      // the sun, low behind him
      ctx.globalAlpha = a * 0.9; ctx.fillStyle = '#FFD98A';
      ctx.beginPath(); ctx.arc(cx + R * 0.25, (p.y - p.h * 0.2) * dpr, R * 0.18, Math.PI, 0); ctx.fill();
    }
    ctx.restore();
    void w;
  }
}
const HEART_PX = [[0, 0], [1, 0], [3, 0], [4, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]];

function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const f = c => Math.max(0, Math.round(c * 0.78));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
