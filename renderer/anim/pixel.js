// Tiny pixel-art raster engine used by the animator and items.
// Everything is composed at ART resolution (1 art px = 1 buffer px) into a Uint32 buffer,
// then blitted once, scaled by an integer factor with smoothing off. That keeps every pixel on
// one uniform grid regardless of rotation / squash, and makes outlines always exactly 1 art px.
//
//  sprite(rows, opts)        -> hand-authored pixel-string sprite (chars map to palette colours)
//  xform(spr, ang, sx, sy, flip) -> cached transformed "stamp" (nearest-neighbour, snapped angle)
//  Raster#stamp(st, x, y, o) -> sticker-style draw: 1px outline ring + fill, with selective inner lines
//  capsule(...)              -> procedural limb stamp (sleeves, legs)

import { PAL } from '../shared/palette.js';

export const OUTLINE_HEX = PAL.outline;

// ---------------------------------------------------------------------------------------------
// Palette chars shared by character + FX sprites. Item sprites add their own chars on top.
export const BASE_PAL = {
  o: PAL.outline,   // outline / eye dark
  O: '#3D3160',     // soft outline (mouth inner edges etc.)
  p: '#6A58A0',     // eye iris reflection
  E: PAL.eyeShine,  // white
  H: PAL.hood, h: PAL.hoodShade, L: PAL.hoodLight, D: '#2A8A66', // hood (D = deep line)
  S: PAL.spike, s: PAL.spikeShade, Z: '#FFC27A',                 // spikes (Z = spike light)
  W: PAL.belly, w: '#EAD5A8',                                    // belly / felt teeth
  K: PAL.skin, k: PAL.skinShade, q: '#D9896A',                   // skin (q = skin line)
  B: PAL.blush, b: '#FFB3C0',                                    // blush
  R: PAL.hair, r: '#56352A',                                     // fringe
  N: PAL.shorts, n: '#252D5E', m: '#4D5CA6',                     // shorts
  C: PAL.shoe, c: '#D9483B', Y: '#FFFFFF', y: '#D8DEEC',         // shoes / socks / soles
  A: PAL.bandaid, a: '#E7C98A',                                  // band-aid
  T: PAL.tear, t: '#D4F4FF', u: '#3FA9D9',                       // tears / water
  M: '#8E2F4C', G: '#FF7B93',                                    // mouth inside, tongue
  X: '#FFD84A', x: '#E8A317', V: '#FFF6B0',                      // gold / star
  F: '#FF5E7E', f: '#C93A5E',                                    // heart red
  I: '#C9C2DA', i: '#9E95B8', J: '#F4F1FA',                      // greys (dust, steam)
  P: '#B98CFF', Q: '#7FD8FF', U: '#7CE08A', e: '#FF9A3C',        // confetti extras
  g: '#5DBB63', d: '#3D8C4A',                                    // greens (yuck)
};

const _u32Cache = new Map();
export function hexToU32(hex, alpha = 255) {
  const k = hex + '|' + alpha;
  let v = _u32Cache.get(k);
  if (v !== undefined) return v;
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  v = ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0;
  _u32Cache.set(k, v);
  return v;
}
export const OUTLINE = hexToU32(OUTLINE_HEX);

// ---------------------------------------------------------------------------------------------
let _sid = 0;
/**
 * rows: array of equal-ish strings ('.' or ' ' = transparent)
 * opts: { pal: {char: hex}, pivot: [x,y], line: char|hex|null (inner-line colour), ring: bool,
 *         inner: bool (draw inner lines over other parts), name }
 */
export function sprite(rows, opts = {}) {
  const pal = opts.pal ? { ...BASE_PAL, ...opts.pal } : BASE_PAL;
  const h = rows.length;
  const w = Math.max(...rows.map(r => r.length));
  const data = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (!ch || ch === '.' || ch === ' ') continue;
      const hex = pal[ch];
      if (!hex) { if (typeof console !== 'undefined') console.warn('[anim] unknown pixel char', ch, opts.name); continue; }
      data[y * w + x] = hexToU32(hex);
    }
  }
  const lineC = opts.line == null ? null : (opts.line.length === 1 ? hexToU32(pal[opts.line]) : hexToU32(opts.line));
  return {
    id: ++_sid, name: opts.name || ('s' + _sid), w, h, data,
    pvx: opts.pivot ? opts.pivot[0] : Math.floor(w / 2),
    pvy: opts.pivot ? opts.pivot[1] : h,
    line: lineC,
    ring: opts.ring !== false,
    inner: opts.inner !== false,
    _cache: new Map(),
  };
}

/** Sprite from a per-pixel colour function (used for generated shapes, e.g. bitten food). */
export function spriteFromData(w, h, data, opts = {}) {
  return {
    id: ++_sid, name: opts.name || ('d' + _sid), w, h, data,
    pvx: opts.pivot ? opts.pivot[0] : Math.floor(w / 2),
    pvy: opts.pivot ? opts.pivot[1] : h,
    line: opts.line ?? null, ring: opts.ring !== false, inner: opts.inner !== false, _cache: new Map(),
  };
}

export const ANG_STEPS = 32;
const TAU = Math.PI * 2;
export function snapAngle(a) {
  const s = Math.round(a / TAU * ANG_STEPS);
  return ((s % ANG_STEPS) + ANG_STEPS) % ANG_STEPS;
}

function ringOf(w, h, data) {
  // 4-neighbour dilation ring around the filled mask (gives soft, rounded corners)
  const out = [];
  const filled = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[y * w + x] !== 0;
  for (let y = -1; y <= h; y++) {
    for (let x = -1; x <= w; x++) {
      if (filled(x, y)) continue;
      if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) out.push(x, y);
    }
  }
  return Int16Array.from(out);
}

/**
 * Transformed stamp (cached on the sprite). Angle snapped to 1/32 turn, scales quantised to 0.05.
 * Returns { w, h, mx, my, data, ring } where (mx,my) is the offset of the stamp's top-left from the
 * world pivot position.
 */
export function xform(spr, ang = 0, sx = 1, sy = 1, flip = false) {
  const step = snapAngle(ang);
  const qx = Math.max(0.2, Math.round(sx * 20) / 20), qy = Math.max(0.2, Math.round(sy * 20) / 20);
  const key = step * 1e7 + Math.round(qx * 100) * 1e4 + Math.round(qy * 100) * 10 + (flip ? 1 : 0);
  let st = spr._cache.get(key);
  if (st) return st;
  const { w, h, data, pvx, pvy } = spr;
  if (step === 0 && qx === 1 && qy === 1) {
    const d = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = data[y * w + (flip ? w - 1 - x : x)];
    st = { w, h, mx: flip ? -(w - pvx) : -pvx, my: -pvy, data: d };
  } else {
    let c, s;
    if (step === 0) { c = 1; s = 0; } else if (step === 8) { c = 0; s = 1; }
    else if (step === 16) { c = -1; s = 0; } else if (step === 24) { c = 0; s = -1; }
    else { const th = step / ANG_STEPS * TAU; c = Math.cos(th); s = Math.sin(th); }
    // local (pivot-relative, scaled) corners
    const fx0 = flip ? -(w - pvx) : -pvx, fx1 = fx0 + w;
    const xs = [fx0 * qx, fx1 * qx], ys = [-pvy * qy, (h - pvy) * qy];
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const lx of xs) for (const ly of ys) {
      const X = lx * c - ly * s, Y = lx * s + ly * c;
      minX = Math.min(minX, X); maxX = Math.max(maxX, X); minY = Math.min(minY, Y); maxY = Math.max(maxY, Y);
    }
    const mx = Math.floor(minX + 1e-6), my = Math.floor(minY + 1e-6);
    const W = Math.ceil(maxX - 1e-6) - mx, H = Math.ceil(maxY - 1e-6) - my;
    const d = new Uint32Array(Math.max(1, W * H));
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const X = mx + i + 0.5, Y = my + j + 0.5;
        // inverse rotate
        let lx = X * c + Y * s, ly = -X * s + Y * c;
        lx /= qx; ly /= qy;
        let sxp = Math.floor(lx - fx0 + 1e-7), syp = Math.floor(ly + pvy + 1e-7);
        if (sxp < 0 || syp < 0 || sxp >= w || syp >= h) continue;
        if (flip) sxp = w - 1 - sxp;
        d[j * W + i] = data[syp * w + sxp];
      }
    }
    st = { w: W, h: H, mx, my, data: d };
  }
  st.ring = ringOf(st.w, st.h, st.data);
  spr._cache.set(key, st);
  return st;
}

/** Procedural capsule limb (segment A→B, radius r) coloured by colorFn(t, side) -> u32|0. World coords. */
export function capsule(ax, ay, bx, by, r, colorFn) {
  const minX = Math.floor(Math.min(ax, bx) - r - 1), maxX = Math.ceil(Math.max(ax, bx) + r + 1);
  const minY = Math.floor(Math.min(ay, by) - r - 1), maxY = Math.ceil(Math.max(ay, by) + r + 1);
  const W = maxX - minX, H = maxY - minY;
  const d = new Uint32Array(W * H);
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-6;
  const r2 = r * r;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const px = minX + i + 0.5, py = minY + j + 0.5;
    let t = ((px - ax) * dx + (py - ay) * dy) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = ax + dx * t, cy = ay + dy * t;
    const ex = px - cx, ey = py - cy;
    if (ex * ex + ey * ey <= r2) {
      const side = (dx * ey - dy * ex) / Math.sqrt(L2); // signed perpendicular distance
      d[j * W + i] = colorFn(t, side, px, py);
    }
  }
  const st = { w: W, h: H, mx: minX, my: minY, data: d };
  st.ring = ringOf(W, H, d);
  return st;
}

// ---------------------------------------------------------------------------------------------
export class Raster {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.buf = new Uint32Array(w * h);
    this.hit = new Uint8Array(w * h);
    this.clear();
  }
  clear() {
    this.buf.fill(0); this.hit.fill(0);
    this.bx0 = this.w; this.by0 = this.h; this.bx1 = -1; this.by1 = -1; // drawn bbox
    this.hx0 = this.w; this.hy0 = this.h; this.hx1 = -1; this.hy1 = -1; // hit bbox
  }
  _touch(x, y, hit) {
    if (x < this.bx0) this.bx0 = x; if (x > this.bx1) this.bx1 = x;
    if (y < this.by0) this.by0 = y; if (y > this.by1) this.by1 = y;
    if (hit) {
      if (x < this.hx0) this.hx0 = x; if (x > this.hx1) this.hx1 = x;
      if (y < this.hy0) this.hy0 = y; if (y > this.hy1) this.hy1 = y;
    }
  }
  /**
   * Draw stamp with its pivot at integer buffer coords (X,Y).
   * o: { ring=true, inner=true, line (u32 inner line colour), outline (u32), hit=1, clip: Set<u32>|null,
   *      only: Set<u32> (replace only these colours), alpha: 0..1 (dither-free: skip pixels < .5) }
   */
  stamp(st, X, Y, o = {}) {
    const W = this.w, H = this.h, buf = this.buf, hitb = this.hit;
    const ox = X + st.mx, oy = Y + st.my;
    const hit = o.hit === undefined ? 1 : o.hit;
    const clip = o.clip || null;
    const tint = o.tint || null;
    if (o.ring !== false && st.ring) {
      const outline = o.outline ?? OUTLINE, line = o.line ?? null, inner = o.inner !== false;
      const r = st.ring;
      for (let k = 0; k < r.length; k += 2) {
        const x = ox + r[k], y = oy + r[k + 1];
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const idx = y * W + x, cur = buf[idx];
        if (cur === 0) {
          if (clip) continue;
          buf[idx] = outline; if (hit) hitb[idx] = hit; this._touch(x, y, hit);
        } else if (inner && line !== null && cur !== OUTLINE) {
          if (clip && !clip.has(cur)) continue;
          buf[idx] = line;
        }
      }
    }
    const d = st.data, sw = st.w, sh = st.h;
    for (let j = 0; j < sh; j++) {
      const y = oy + j; if (y < 0 || y >= H) continue;
      for (let i = 0; i < sw; i++) {
        const c = d[j * sw + i]; if (!c) continue;
        const x = ox + i; if (x < 0 || x >= W) continue;
        const idx = y * W + x;
        if (clip && !clip.has(buf[idx])) continue;
        buf[idx] = tint ? (tint.get(c) ?? c) : c;
        if (hit) hitb[idx] = hit;
        this._touch(x, y, hit);
      }
    }
  }
  /** Set a single pixel (used for tiny procedural details). */
  set(x, y, c, hit = 0) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const idx = y * this.w + x;
    this.buf[idx] = c; if (hit) this.hit[idx] = hit;
    this._touch(x, y, hit);
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.buf[y * this.w + x];
  }
}

/** Render a sprite (with outline ring) into a standalone canvas at 1 art px = 1 canvas px. */
export function spriteCanvas(spr, ang = 0, sx = 1, sy = 1, flip = false, ringColor = OUTLINE) {
  const st = xform(spr, ang, sx, sy, flip);
  const pad = spr.ring ? 1 : 0;
  const w = st.w + pad * 2, h = st.h + pad * 2;
  const r = new Raster(w, h);
  r.stamp(st, -st.mx + pad, -st.my + pad, { ring: spr.ring, outline: ringColor });
  const cv = makeCanvas(w, h);
  const cx = cv.getContext('2d');
  const img = cx.createImageData(w, h);
  new Uint32Array(img.data.buffer).set(r.buf);
  cx.putImageData(img, 0, 0);
  return { canvas: cv, w, h, cx: -st.mx + pad, cy: -st.my + pad };
}

export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') {
    try { return new OffscreenCanvas(Math.max(1, w), Math.max(1, h)); } catch {}
  }
  const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c;
}

/** Colour lookup helpers */
export function col(ch, pal = BASE_PAL) { return hexToU32(pal[ch] || ch); }
export function setOf(chars, pal = BASE_PAL) { return new Set([...chars].map(c => hexToU32(pal[c]))); }
