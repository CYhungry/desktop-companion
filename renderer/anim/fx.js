// Pixel particles & emotes. Sprites are rendered once at art resolution (with outline ring) and
// blitted at the current integer pixel scale, positions snapped to the art-pixel grid.
import { sprite, spriteCanvas, spriteFromData, hexToU32 } from './pixel.js';

const S = (rows, o = {}) => sprite(rows, o);

export const FX_SPR = {
  heart:    S(['FF.FF', 'FbFFF', 'FFFFf', '.FFf.', '..f..'], { pal: { b: '#FFC2CF' }, line: 'f' }),
  heart_s:  S(['F.F', 'FFf', '.f.'], { line: 'f' }),
  z_big:    S(['EEEE', '..EI', '.EI.', 'EEEE'], { line: 'i' }),
  z_small:  S(['EEE', '.EI', 'EEE'], { line: 'i' }),
  sweat:    S(['.t.', 'tTT', 'TTu', '.u.'], {}),
  tear:     S(['t', 'T', 'u'], {}),
  tear_big: S(['.t', 'tT', 'Tu'], {}),
  anger:    S(['F.F.F', '.F.F.', 'F...F', '.F.F.', 'F.F.F'], { pal: { F: '#FF4B5C' }, ring: true }),
  anger2:   S(['.FF.FF.', 'F.....F', 'F.....F', '.......', 'F.....F', 'F.....F', '.FF.FF.'], { pal: { F: '#FF4B5C' } }),
  sparkle:  S(['..V..', '..X..', 'VXEXV', '..X..', '..V..'], { line: 'x' }),
  sparkle_s:S(['.V.', 'VEV', '.V.'], { line: 'x' }),
  question: S(['.EEE.', 'EE.EE', '...EE', '..EE.', '..E..', '.....', '..E..'], { line: 'i' }),
  exclaim:  S(['EE', 'EE', 'EE', 'EE', '..', 'EE'], { pal: { E: '#FFE15A' }, line: 'x' }),
  note:     S(['..EE', '..EP', '..E.', 'EEE.', 'EEE.'], { pal: { E: '#B98CFF', P: '#8E6AD8' } }),
  note2:    S(['.EEEE', '.E..E', '.E..E', 'EEEEE', 'EE.EE'], { pal: { E: '#7FD8FF' } }),
  dust:     S(['.JJ.', 'JJJI', 'JJII', '.II.'], { line: 'i' }),
  dust_s:   S(['JJ', 'JI'], { line: 'i' }),
  steam:    S(['.JJJ.', 'JJJJI', 'JJJII', '.JII.'], { line: 'i' }),
  puff:     S(['..JJ..', '.JJJJ.', 'JJJJJI', 'JJJJII', '.JIII.'], { line: 'i' }),
  star:     S(['..X..', '.XVX.', 'XXXXx', '.XXx.', '.X.x.'], { line: 'x' }),
  star_s:   S(['.X.', 'XVX', '.x.'], { line: 'x' }),
  shine:    S(['..E..', '..E..', 'EEEEE', '..E..', '..E..'], { line: 'Q', ring: false }),
  shine2:   S(['.E.', 'EEE', '.E.'], { ring: false }),
  wind:     S(['EEEEEE'], { ring: false }),
  wind2:    S(['EEEE'], { ring: false }),
  drop:     S(['T', 'u'], { ring: false }),
  pop:      S(['t...t', '.....', '.....', '.....', 't...t'], { ring: false }),
  pop2:     S(['.t.t.', 't...t', '.....', 't...t', '.t.t.'], { ring: false }),
  yell:     S(['E', 'E', 'E'], { ring: false }),
  doodle:   S(['C'], { ring: false }),
  bird:     S(['X...X', '.XXX.', '..x..'], { pal: { X: '#FFE15A', x: '#FF9A3C' }, line: 'x' }),
  bird2:    S(['.....', 'XXXXX', '..x..'], { pal: { X: '#FFE15A', x: '#FF9A3C' }, line: 'x' }),
  shiver:   S(['E.', '.E', 'E.', '.E'], { ring: false, pal: { E: '#FFFFFF' } }),
};
const CONFETTI_COLS = ['#FF6B5A', '#FFD84A', '#7FD8FF', '#B98CFF', '#7CE08A', '#FF8FA3'];
const CRUMB_COLS = ['#C68A4B', '#8A5A3C', '#F2C47A', '#E8B068'];
const _dots = new Map();
function dot(hex, w = 1, h = 1) {
  const k = hex + w + h;
  let s = _dots.get(k);
  if (!s) {
    const d = new Uint32Array(w * h).fill(hexToU32(hex));
    s = spriteFromData(w, h, d, { ring: false, pivot: [0, 0] });
    _dots.set(k, s);
  }
  return s;
}

// snot bubble of radius r: translucent circle w/ rim + shine
const _bub = new Map();
function bubbleSprite(r) {
  r = Math.max(1, Math.min(7, Math.round(r)));
  let s = _bub.get(r);
  if (s) return s;
  const n = r * 2 + 1, d = new Uint32Array(n * n);
  const rim = hexToU32('#7FD8FF', 255), fill = hexToU32('#C8F0FF', 150), sh = hexToU32('#FFFFFF', 255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x - r, dy = y - r, dd = Math.sqrt(dx * dx + dy * dy);
    if (dd <= r + 0.3) d[y * n + x] = dd > r - 0.8 ? rim : fill;
  }
  if (r >= 2) d[(r - Math.ceil(r / 2)) * n + (r - Math.ceil(r / 2))] = sh;
  s = spriteFromData(n, n, d, { ring: false, pivot: [r, r] });
  _bub.set(r, s);
  return s;
}

const _canv = new WeakMap();
function canvasOf(spr) {
  let c = _canv.get(spr);
  if (!c) { c = spriteCanvas(spr); _canv.set(spr, c); }
  return c;
}

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];

/** Particle: { spr, x, y, vx, vy, ay, life, t, world, layer, fade, blink, wob, wobF, grow } */
export class FX {
  constructor() { this.list = []; this.level = 1; }
  clear() { this.list.length = 0; }
  add(p) {
    if (this.list.length > 220) this.list.shift();
    p.t = 0; p.vx ??= 0; p.vy ??= 0; p.ay ??= 0; p.drag ??= 0; p.life ??= 1; p.layer ??= 1;
    this.list.push(p);
    return p;
  }
  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.t += dt;
      if (p.t >= p.life) { L.splice(i, 1); if (p.onDie) p.onDie(p); continue; }
      p.vy += p.ay * dt;
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.floor != null && p.y > p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; }
    }
  }
  /**
   * Draw one layer. local particles are in art px relative to the feet anchor (screen orientation),
   * world particles are in CSS px.
   */
  draw(ctx, fx, fy, px, dpr, layer) {
    for (const p of this.list) {
      if (p.layer !== layer) continue;
      const k = p.t / p.life;
      if (p.blink && k > 0.75 && ((p.t * 20) | 0) % 2) continue;
      let spr = p.spr;
      if (p.frames) spr = p.frames[Math.min(p.frames.length - 1, (k * p.frames.length) | 0)];
      if (p.bubble) spr = bubbleSprite(p.r);
      const c = canvasOf(spr);
      let ax, ay;
      const wob = p.wob ? Math.round(Math.sin(p.t * (p.wobF || 6) + (p.ph || 0)) * p.wob) : 0;
      if (p.world) {
        ax = Math.round(p.x * dpr / px) * px; ay = Math.round(p.y * dpr / px) * px;
      } else {
        ax = fx + Math.round(p.x + wob) * px; ay = fy + Math.round(p.y) * px;
      }
      ctx.globalAlpha = p.fade ? Math.max(0, Math.min(1, (1 - k) * 2.2)) : 1;
      ctx.drawImage(c.canvas, ax - c.cx * px, ay - c.cy * px, c.w * px, c.h * px);
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ emote presets
  // a: anchors in local art px (screen orientation): {head, top, mouth, hand, feet, eyeL, eyeR, side}
  // f: facing (-1|1).  feetCss: {x,y} feet anchor in CSS px (for world particles).  cpa = css px per art px
  emote(kind, a, f, o = {}, feetCss = { x: 0, y: 0 }, cpa = 3) {
    const n = Math.max(1, Math.round((o.count ?? 1) * this.level));
    const top = a.top, head = a.head;
    switch (kind) {
      case 'heart':
        this.add({ spr: FX_SPR.heart, x: head.x + f * 9, y: top.y + 2, vy: -9, life: 1.4, wob: 1, wobF: 5, blink: true });
        break;
      case 'hearts':
        for (let i = 0; i < (o.count ?? 3); i++) this.add({
          spr: i % 2 ? FX_SPR.heart_s : FX_SPR.heart, x: head.x + rnd(-12, 12), y: top.y + rnd(0, 6),
          vy: rnd(-16, -9), vx: rnd(-3, 3), life: rnd(1.1, 1.8), wob: 1, wobF: rnd(4, 7), ph: rnd(0, 6), blink: true,
        });
        break;
      case 'zzz': {
        const big = Math.random() < 0.5;
        this.add({ spr: big ? FX_SPR.z_big : FX_SPR.z_small, x: head.x + f * 10, y: top.y + 6, vx: f * 5, vy: -8, life: 2.2, wob: 1, wobF: 3, fade: true });
        break;
      }
      case 'sweat':
        this.add({ spr: FX_SPR.sweat, x: head.x - f * 12, y: top.y + 6, vy: 4, ay: 18, life: 1.0, blink: true });
        break;
      case 'anger':
        this.add({ spr: FX_SPR.anger, x: head.x + f * 10, y: top.y + 3, life: 1.0, frames: [FX_SPR.anger, FX_SPR.anger2, FX_SPR.anger, FX_SPR.anger2], blink: true });
        break;
      case 'tears':
        for (let i = 0; i < n * 2; i++) {
          const s = i % 2 ? 1 : -1;
          const e = s < 0 ? a.eyeL : a.eyeR;
          this.add({ spr: Math.random() < 0.3 ? FX_SPR.tear_big : FX_SPR.tear, x: e.x + s * 2, y: e.y + 3, vx: s * rnd(14, 26) * (o.power ?? 1), vy: rnd(-26, -14) * (o.power ?? 1), ay: 90, life: 0.9, floor: o.floor ?? 0 });
        }
        break;
      case 'sparkle':
        for (let i = 0; i < (o.count ?? 3); i++) this.add({
          spr: i % 2 ? FX_SPR.sparkle_s : FX_SPR.sparkle, x: head.x + rnd(-16, 16), y: head.y + rnd(-14, 10),
          life: rnd(0.5, 0.9), frames: [FX_SPR.sparkle_s, FX_SPR.sparkle, FX_SPR.sparkle_s],
        });
        break;
      case 'question':
        this.add({ spr: FX_SPR.question, x: head.x + f * 11, y: top.y + 1, vy: -4, life: 1.6, wob: 1, wobF: 4, blink: true });
        break;
      case 'exclaim':
        this.add({ spr: FX_SPR.exclaim, x: head.x + f * 10, y: top.y - 1, vy: -22, drag: 9, life: 1.0, blink: true });
        break;
      case 'note':
        this.add({ spr: pick([FX_SPR.note, FX_SPR.note2]), x: head.x + f * 11, y: top.y + 6, vx: f * 5, vy: -11, life: 1.6, wob: 2, wobF: 5, blink: true });
        break;
      case 'notes':
        for (let i = 0; i < (o.count ?? 3); i++) this.add({
          spr: i % 2 ? FX_SPR.note2 : FX_SPR.note, x: head.x + rnd(-14, 14), y: top.y + rnd(2, 8),
          vx: rnd(-6, 6), vy: rnd(-16, -9), life: rnd(1.2, 1.8), wob: 2, wobF: rnd(4, 6), ph: rnd(0, 6), blink: true,
        });
        break;
      case 'dust':
        for (let i = 0; i < (o.count ?? 3); i++) {
          const s = o.dir ?? (i % 2 ? 1 : -1);
          this.add({
            spr: Math.random() < 0.5 ? FX_SPR.dust : FX_SPR.dust_s, world: true,
            x: feetCss.x + s * rnd(2, 8) * cpa, y: feetCss.y - rnd(1, 3) * cpa,
            vx: s * rnd(12, 30) * cpa / 3, vy: -rnd(6, 16) * cpa / 3, drag: 3, life: rnd(0.4, 0.7), fade: true, layer: o.layer ?? 1,
          });
        }
        break;
      case 'steam':
        for (let i = 0; i < (o.count ?? 2); i++) {
          const s = i % 2 ? 1 : -1;
          this.add({ spr: FX_SPR.steam, x: head.x + s * 13, y: head.y - 6, vx: s * rnd(6, 12), vy: rnd(-16, -10), drag: 1.5, life: 0.9, fade: true });
        }
        break;
      case 'stars':
        for (let i = 0; i < (o.count ?? 3); i++) {
          const ph = i / (o.count ?? 3) * Math.PI * 2;
          this.add({ spr: i % 2 ? FX_SPR.star_s : FX_SPR.star, orbit: { cx: head.x, cy: top.y + 4, r: 13, ph, sp: 5 }, x: 0, y: 0, life: o.life ?? 1.6, blink: true });
        }
        break;
      case 'bonk': {
        const cnt = o.count ?? 5;
        for (let i = 0; i < cnt; i++) {
          const bird = i % 2 === 1;
          this.add({
            spr: bird ? FX_SPR.bird : (i % 4 === 0 ? FX_SPR.star : FX_SPR.star_s),
            frames: bird ? [FX_SPR.bird, FX_SPR.bird2, FX_SPR.bird, FX_SPR.bird2, FX_SPR.bird, FX_SPR.bird2, FX_SPR.bird, FX_SPR.bird2] : null,
            orbit: { cx: head.x, cy: top.y + 5, r: 15, ph: i / cnt * Math.PI * 2, sp: 4.5 }, x: 0, y: 0, life: o.life ?? 2.0, blink: true,
          });
        }
        break;
      }
      case 'shiver':
        for (const s of [-1, 1]) for (let i = 0; i < 2; i++) this.add({
          spr: FX_SPR.shiver, x: head.x + s * (17 + i * 3), y: head.y + 4 + i * 6, wob: 1, wobF: 45, ph: i, life: o.life ?? 0.9, blink: true,
        });
        break;
      case 'confetti':
        for (let i = 0; i < (o.count ?? 18); i++) this.add({
          spr: dot(pick(CONFETTI_COLS), Math.random() < 0.5 ? 2 : 1, 1), x: head.x + rnd(-4, 4), y: top.y + 2,
          vx: rnd(-40, 40), vy: rnd(-70, -35), ay: 70, drag: 1.4, life: rnd(1.0, 1.6), wob: 1, wobF: 12, ph: rnd(0, 6), blink: true,
        });
        break;
      case 'crumbs':
        for (let i = 0; i < (o.count ?? 5); i++) this.add({
          spr: dot(pick(CRUMB_COLS)), x: a.mouth.x + rnd(-3, 3), y: a.mouth.y + 1,
          vx: rnd(-22, 22), vy: rnd(-22, -6), ay: 110, life: rnd(0.5, 0.9), floor: -1,
        });
        break;
      case 'bubble':
        this.add({ bubble: true, r: 1, grow: true, x: a.mouth.x + f * 3, y: a.mouth.y - 2, life: o.life ?? 2.5, persist: true });
        break;
      case 'pop':
        this.add({ spr: FX_SPR.pop, frames: [FX_SPR.pop2, FX_SPR.pop], x: o.x ?? a.mouth.x + f * 4, y: o.y ?? a.mouth.y - 3, life: 0.25 });
        for (let i = 0; i < 4; i++) this.add({ spr: FX_SPR.drop, x: (o.x ?? a.mouth.x + f * 4), y: (o.y ?? a.mouth.y - 3), vx: rnd(-25, 25), vy: rnd(-30, -10), ay: 120, life: 0.4 });
        break;
      case 'wind':
        for (let i = 0; i < (o.count ?? 2); i++) this.add({
          spr: Math.random() < 0.5 ? FX_SPR.wind : FX_SPR.wind2, x: head.x - f * rnd(14, 20), y: head.y + rnd(-8, 22),
          vx: -f * rnd(40, 70), life: rnd(0.25, 0.4), layer: 0, fade: true,
        });
        break;
      case 'puff':
        for (let i = 0; i < (o.count ?? 3); i++) this.add({
          spr: i ? FX_SPR.dust : FX_SPR.puff, x: (o.x ?? a.mouth.x + f * 5) + rnd(-2, 2), y: (o.y ?? a.mouth.y) + rnd(-2, 2),
          vx: f * rnd(10, 26) + rnd(-6, 6), vy: rnd(-10, 2), drag: 3, life: rnd(0.4, 0.7), fade: true,
        });
        break;
      case 'shine':
        this.add({ spr: FX_SPR.shine, frames: [FX_SPR.shine2, FX_SPR.shine, FX_SPR.shine2], x: (o.x ?? head.x + f * 8), y: (o.y ?? top.y + 4), life: 0.45 });
        break;
      case 'spit':
        for (let i = 0; i < 6; i++) this.add({ spr: dot(pick(['#7CE08A', '#5DBB63', '#C8F0FF'])), x: a.mouth.x + f * 2, y: a.mouth.y, vx: f * rnd(30, 60), vy: rnd(-30, -5), ay: 120, life: 0.6, floor: -1 });
        break;
      case 'yell':
        for (let i = -1; i <= 1; i++) this.add({ spr: FX_SPR.yell, x: a.mouth.x + f * 7, y: a.mouth.y - 2 + i * 4, vx: f * 30, vy: i * 10, life: 0.3, fade: true });
        break;
      default: break;
    }
  }
  /** per-frame orbit update (stars) */
  updateOrbits(dt) {
    for (const p of this.list) if (p.orbit) {
      const o = p.orbit; o.ph += o.sp * dt;
      p.x = o.cx + Math.cos(o.ph) * o.r; p.y = o.cy + Math.sin(o.ph) * o.r * 0.35;
      p.layer = Math.sin(o.ph) < 0 ? 0 : 1;
    }
  }
}

export { bubbleSprite, canvasOf, dot };
