// "Cookie Mono" — a tiny self-made bitmap font (5x7 caps, x-height 5, 2-row descenders), UI-owned.
// Drawn into canvases at integer device-pixel scales so it stays razor crisp at any DPR.
//
//   measure(text)                 -> width in font px (single line)
//   wrap(text, maxW)              -> array of lines (maxW in font px)
//   drawText(ctx, text, x, y, px, color)          top-left in device px
//   textCanvas(text, {size, color, shadow, maxW, align, lineGap}) -> <canvas> sized in CSS px
//   textMask(text, size, maxW)    -> { url, w, h } (CSS px) cached PNG mask (use with background:currentColor)
//   ptext(text, {size, cls, maxW, align}) -> <span class="mui-t"> whose colour follows CSS `color`

import { t as tr } from '../shared/i18n.js';
export const CAP = 7;          // cap height
export const LINE = 11;        // line advance (7 + 2 descender + 2 gap)

const G = {
  'A': '.###./#...#/#...#/#####/#...#/#...#/#...#',
  'B': '####./#...#/#...#/####./#...#/#...#/####.',
  'C': '.###./#...#/#..../#..../#..../#...#/.###.',
  'D': '####./#...#/#...#/#...#/#...#/#...#/####.',
  'E': '#####/#..../#..../####./#..../#..../#####',
  'F': '#####/#..../#..../####./#..../#..../#....',
  'G': '.###./#...#/#..../#.###/#...#/#...#/.####',
  'H': '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  'I': '###/.#./.#./.#./.#./.#./###',
  'J': '..###/...#./...#./...#./#..#./#..#./.##..',
  'K': '#...#/#..#./#.#../##.../#.#../#..#./#...#',
  'L': '#..../#..../#..../#..../#..../#..../#####',
  'M': '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#',
  'N': '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
  'O': '.###./#...#/#...#/#...#/#...#/#...#/.###.',
  'P': '####./#...#/#...#/####./#..../#..../#....',
  'Q': '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#',
  'R': '####./#...#/#...#/####./#.#../#..#./#...#',
  'S': '.####/#..../#..../.###./....#/....#/####.',
  'T': '#####/..#../..#../..#../..#../..#../..#..',
  'U': '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
  'V': '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  'W': '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#',
  'X': '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  'Y': '#...#/#...#/.#.#./..#../..#../..#../..#..',
  'Z': '#####/....#/...#./..#../.#.../#..../#####',
  'a': '...../...../.###./....#/.####/#...#/.####',
  'b': '#..../#..../####./#...#/#...#/#...#/####.',
  'c': '..../..../.###/#.../#.../#.../.###',
  'd': '....#/....#/.####/#...#/#...#/#...#/.####',
  'e': '...../...../.###./#...#/#####/#..../.###.',
  'f': '..##/.#../.#../###./.#../.#../.#..',
  'g': '...../...../.####/#...#/#...#/#...#/.####/....#/.###.',
  'h': '#..../#..../####./#...#/#...#/#...#/#...#',
  'i': '#/./#/#/#/#/#',
  'j': '..#/.../..#/..#/..#/..#/..#/#.#/.#.',
  'k': '#.../#.../#..#/#.#./##../#.#./#..#',
  'l': '#./#./#./#./#./#./.#',
  'm': '...../...../##.#./#.#.#/#.#.#/#.#.#/#.#.#',
  'n': '..../..../###./#..#/#..#/#..#/#..#',
  'o': '...../...../.###./#...#/#...#/#...#/.###.',
  'p': '..../..../###./#..#/#..#/#..#/###./#.../#...',
  'q': '..../..../.###/#..#/#..#/#..#/.###/...#/...#',
  'r': '..../..../#.##/##../#.../#.../#...',
  's': '..../..../.###/#.../.##./...#/###.',
  't': '.#../.#../###./.#../.#../.#../..##',
  'u': '..../..../#..#/#..#/#..#/#..#/.###',
  'v': '...../...../#...#/#...#/#...#/.#.#./..#..',
  'w': '...../...../#...#/#...#/#.#.#/#.#.#/.#.#.',
  'x': '...../...../#...#/.#.#./..#../.#.#./#...#',
  'y': '..../..../#..#/#..#/#..#/#..#/.###/...#/###.',
  'z': '..../..../####/...#/..#./.#../####',
  '0': '.###./#...#/#..##/#.#.#/##..#/#...#/.###.',
  '1': '.#./##./.#./.#./.#./.#./###',
  '2': '.###./#...#/....#/...#./..#../.#.../#####',
  '3': '####./....#/....#/.###./....#/....#/####.',
  '4': '...#./..##./.#.#./#..#./#####/...#./...#.',
  '5': '#####/#..../####./....#/....#/#...#/.###.',
  '6': '.###./#..../#..../####./#...#/#...#/.###.',
  '7': '#####/....#/...#./..#../.#.../.#.../.#...',
  '8': '.###./#...#/#...#/.###./#...#/#...#/.###.',
  '9': '.###./#...#/#...#/.####/....#/....#/.###.',
  '.': '././././././#',
  ',': '../../../../../.#/.#/#.',
  '!': '#/#/#/#/#/./#',
  '?': '.###./#...#/....#/...#./..#../...../..#..',
  ':': './#/#/./#/#/.',
  ';': '../.#/.#/../.#/.#/#.',
  '-': '.../.../.../###/.../.../...',
  '+': '.../.../.#./###/.#./.../...',
  '=': '..../..../####/..../####/..../....',
  '_': '..../..../..../..../..../..../####',
  '~': '..../..../.#.#/#.#./..../..../....',
  "'": '#/#/./././././',
  '"': '#.#/#.#/.../.../.../.../...',
  '(': '.#/#./#./#./#./#./.#',
  ')': '#./.#/.#/.#/.#/.#/#.',
  '[': '##/#./#./#./#./#./##',
  ']': '##/.#/.#/.#/.#/.#/##',
  '/': '....#/....#/...#./..#../.#.../#..../#....',
  '\\': '#..../#..../.#.../..#../...#./....#/....#',
  '%': '##..#/##..#/...#./..#../.#.../#..##/#..##',
  '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.',
  '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#',
  '*': '.../.../#.#/.#./#.#/.../...',
  '<': '...#/..#./.#../#.../.#../..#./...#',
  '>': '#.../.#../..#./...#/..#./.#../#...',
  '@': '.###./#...#/#.###/#.#.#/#.###/#..../.###.',
  '$': '..#../.####/#.#../.###./..#.#/####./..#..',
  '^': '..#../.#.#./#...#/...../...../...../.....',
  '|': '#/#/#/#/#/#/#',
  '·': './././#/./././.',
  '•': '../../##/##/../../..',
  '…': '...../...../...../...../...../...../#.#.#',
  '—': '....../....../....../######/....../....../......',
  '–': '..../..../..../####/..../..../....',
  '×': '...../#...#/.#.#./..#../.#.#./#...#/.....',
  '♥': '...../##.##/#####/#####/.###./..#../.....',
  '★': '..#../..#../#####/.###./.#.#./#...#/.....',
  '♪': '..##./..#.#/..#../..#../.##../###../.#...',
  '▶': '#.../##../###./####/###./##../#...',
  '◀': '...#/..##/.###/####/.###/..##/...#',
  '▲': '...../..#../.###./#####/...../...../.....',
  '▼': '...../#####/.###./..#../...../...../.....',
  '°': '.#./#.#/.#./.../.../.../...',
  '✓': '...../....#/...##/#.##./###../.#.../.....',
};
// aliases
const ALIAS = { '’': "'", '‘': "'", '“': '"', '”': '"', '❤': '♥', '♡': '♥', '☆': '★', '♫': '♪', '…': '…', '✔': '✓' };

const SPACE_W = 3;
const glyphs = {};
for (const [ch, src] of Object.entries(G)) {
  const rows = src.split('/');
  const w = Math.max(...rows.map(r => r.length));
  glyphs[ch] = { w, rows: rows.map(r => r.padEnd(w, '.')) };
}
// accented latin fallbacks -> base letter
function glyphFor(ch) {
  if (glyphs[ch]) return glyphs[ch];
  if (ALIAS[ch] && glyphs[ALIAS[ch]]) return glyphs[ALIAS[ch]];
  const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (base !== ch && glyphs[base]) return glyphs[base];
  return null;
}

const chars = s => Array.from(String(s ?? ''));

// ---------------------------------------------------------------- CJK (Chinese) glyphs
// The bitmap font only covers Latin. Chinese characters and full-width punctuation are rasterised from a system
// font at the exact device-pixel size, then thresholded so they stay crisp like the rest of the pixel UI.
// A CJK glyph is CJK_W font px wide and sits from row -CJK_UP to row 8 (cap top = row 0).
export const CJK_W = 10;
const CJK_UP = 2;
const CJK_RE = /[⺀-⿿　-〿぀-ヿ㐀-䶿一-鿿豈-﫿︰-﹏＀-￯]/;
export const isCJK = ch => CJK_RE.test(ch);
export const hasCJK = s => CJK_RE.test(String(s ?? ''));
const NO_START = /^[，。、！？：；）」』】》〉…—～·,.!?:;)\]~]$/; // never start a line with these
const CJK_FONT = '"Microsoft YaHei UI","Microsoft YaHei","PingFang SC","Noto Sans CJK SC","Source Han Sans SC","SimHei",sans-serif';
const cjkCache = new Map();
function cjkMask(ch, px) {
  const key = ch + '|' + px;
  let cv = cjkCache.get(key);
  if (cv) return cv;
  const w = CJK_W * px, hh = (CJK_UP + 9) * px;
  cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
  const c = cv.getContext('2d');
  const fs = Math.round(CJK_W * px * 0.98);
  c.font = `${px <= 3 ? 'bold ' : ''}${fs}px ${CJK_FONT}`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000';
  c.fillText(ch, w / 2, hh / 2 + px * 0.5);
  // threshold -> hard pixel edges
  const id = c.getImageData(0, 0, w, hh), d = id.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 110 ? 255 : 0;
  c.putImageData(id, 0, 0);
  if (cjkCache.size > 3000) cjkCache.delete(cjkCache.keys().next().value);
  cjkCache.set(key, cv);
  return cv;
}
const tintCache = new Map();
function cjkTinted(ch, px, color) {
  const key = ch + '|' + px + '|' + color;
  let cv = tintCache.get(key);
  if (cv) return cv;
  const m = cjkMask(ch, px);
  cv = document.createElement('canvas'); cv.width = m.width; cv.height = m.height;
  const c = cv.getContext('2d');
  c.fillStyle = color; c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'destination-in'; c.drawImage(m, 0, 0);
  if (tintCache.size > 3000) tintCache.delete(tintCache.keys().next().value);
  tintCache.set(key, cv);
  return cv;
}
// extra space a block needs above its first line / between lines when it contains CJK
export const cjkPad = text => (hasCJK(text) ? CJK_UP : 0);

// Every exported text function translates first (shared/i18n.js); the _ versions work on text as given.
export const measure = text => _measure(tr(String(text ?? '')));
function _measure(text) {
  let w = 0, first = true;
  for (const ch of chars(text)) {
    if (ch === ' ') { w += SPACE_W + (first ? 0 : 1); first = false; continue; }
    if (isCJK(ch)) { w += CJK_W + (first ? 0 : 1); first = false; continue; }
    const g = glyphFor(ch) || glyphs['?'];
    w += g.w + (first ? 0 : 1); first = false;
  }
  return w;
}

// tokens: Latin words (break at spaces) and single CJK characters (break anywhere), punctuation glued to the left
function tokens(para) {
  const out = [];
  let buf = '', sp = false;
  const flush = () => { if (buf) { out.push({ t: buf, sp }); buf = ''; sp = false; } };
  for (const ch of chars(para)) {
    if (ch === ' ') { flush(); sp = out.length > 0; continue; }
    if (isCJK(ch) || (NO_START.test(ch) && !buf && out.length && !sp)) {
      flush();
      if (NO_START.test(ch) && out.length) out[out.length - 1].t += ch;
      else out.push({ t: ch, sp });
      sp = false;
      continue;
    }
    buf += ch;
  }
  flush();
  return out;
}

export const wrap = (text, maxW) => _wrap(tr(String(text ?? '')), maxW);
function _wrap(text, maxW) {
  const out = [];
  for (const para of String(text ?? '').split('\n')) {
    if (!maxW) { out.push(para); continue; }
    let line = '';
    for (const tk of tokens(para)) {
      const cand = line ? line + (tk.sp ? ' ' : '') + tk.t : tk.t;
      if (_measure(cand) <= maxW) { line = cand; continue; }
      if (line) { out.push(line); line = ''; }
      if (_measure(tk.t) <= maxW) { line = tk.t; continue; }
      // a single very long word: hard-break it
      let chunk = '';
      for (const ch of chars(tk.t)) {
        if (_measure(chunk + ch) > maxW && chunk) { out.push(chunk); chunk = ''; }
        chunk += ch;
      }
      line = chunk;
    }
    out.push(line);
  }
  return out;
}

export const drawText = (ctx, text, x, y, px, color) => _drawText(ctx, tr(String(text ?? '')), x, y, px, color);
function _drawText(ctx, text, x, y, px, color) {
  if (color) ctx.fillStyle = color;
  const col = ctx.fillStyle;
  let cx = x, first = true;
  for (const ch of chars(text)) {
    if (!first) cx += px;
    first = false;
    if (ch === ' ') { cx += SPACE_W * px; continue; }
    if (isCJK(ch)) {
      ctx.drawImage(cjkTinted(ch, px, typeof col === 'string' ? col : '#2B2340'), cx, y - CJK_UP * px);
      cx += CJK_W * px;
      continue;
    }
    const g = glyphFor(ch) || glyphs['?'];
    for (let r = 0; r < g.rows.length; r++) {
      const row = g.rows[r];
      let run = -1;
      for (let c = 0; c <= row.length; c++) {
        const on = row[c] === '#';
        if (on && run < 0) run = c;
        if (!on && run >= 0) { ctx.fillRect(cx + run * px, y + r * px, (c - run) * px, px); run = -1; }
      }
    }
    cx += g.w * px;
  }
  return cx - x;
}

const dprNow = () => window.devicePixelRatio || 1;
export const devPx = size => Math.max(1, Math.round(size * dprNow()));
// Real CSS px per font px after rounding to whole device px (e.g. size 2 at 125% scaling = 3/1.25 = 2.4).
// Use this, not `size`, whenever a CSS width is converted to font px — otherwise text overflows at fractional DPR.
export const cssPx = size => devPx(size) / dprNow();

// Layout lines; returns { lines, w, h } in font px
// Layout lines; returns { lines, w, h, pad, step } in font px. pad = space above the first line's cap top
// (CJK glyphs rise above it), step = line advance. Draw line i at y = pad + i * step.
export function layout(text, maxW, lineGap = 0) {
  text = tr(String(text ?? ''));
  const lines = _wrap(text, maxW);
  const w = Math.max(1, ...lines.map(_measure));
  const pad = cjkPad(text);
  const step = LINE + lineGap + pad;
  const last = lines[lines.length - 1] || '';
  const lastHasDesc = lines.length && (/[gjpqy,;]/.test(last) || hasCJK(last));
  const h = pad + (lines.length - 1) * step + CAP + (lastHasDesc ? 2 : 0);
  return { lines, w, h, pad, step };
}

// Draw a laid-out block into a canvas; canvas is sized in device px with CSS size = device/dpr.
export function textCanvas(text, o = {}) {
  const size = o.size ?? 2, px = devPx(size), dpr = dprNow();
  const lg = o.lineGap ?? 0;
  const L = layout(text, o.maxW ? Math.max(1, Math.floor(o.maxW * dpr / px)) : 0, lg);
  const sh = o.shadow ? 1 : 0;
  const cv = o.canvas || document.createElement('canvas');
  cv.width = (L.w + sh) * px; cv.height = (L.h + sh + 2) * px;
  cv.style.width = cv.width / dpr + 'px'; cv.style.height = cv.height / dpr + 'px';
  const c = cv.getContext('2d');
  c.clearRect(0, 0, cv.width, cv.height);
  L.lines.forEach((ln, i) => {
    const lw = _measure(ln);
    const ox = o.align === 'center' ? Math.floor((L.w - lw) / 2) : o.align === 'right' ? L.w - lw : 0;
    const y = L.pad + i * L.step;
    if (sh) _drawText(c, ln, (ox + 1) * px, (y + 1) * px, px, o.shadow);
    _drawText(c, ln, ox * px, y * px, px, o.color || '#2B2340');
  });
  cv.className = (o.cls ? o.cls + ' ' : '') + 'mui-tc';
  return cv;
}

// Cached mask PNGs so DOM text can be coloured with CSS (`background: currentColor`).
const maskCache = new Map();
export function textMask(text, size = 2, maxW = 0, align = 'left') {
  const dpr = dprNow();
  const key = `${size}|${dpr}|${maxW}|${align}|${text}`;
  let m = maskCache.get(key);
  if (m) return m;
  const cv = textCanvas(text, { size, maxW, align, color: '#000' });
  m = { url: cv.toDataURL(), w: cv.width / dpr, h: cv.height / dpr };
  if (maskCache.size > 800) maskCache.delete(maskCache.keys().next().value);
  maskCache.set(key, m);
  return m;
}

export function ptext(text, o = {}) {
  const el = document.createElement('span');
  el.className = 'mui-t' + (o.cls ? ' ' + o.cls : '');
  setPtext(el, text, o);
  return el;
}
export function setPtext(el, text, o = {}) {
  text = tr(String(text ?? ''));
  const size = o.size ?? (+el.dataset.size || 2);
  const key = text + '|' + size + '|' + (o.maxW || '') + '|' + dprNow();
  if (el._k === key) return el;
  el._k = key;
  el.dataset.size = size;
  const m = textMask(text, size, o.maxW || 0, o.align);
  el.style.width = m.w + 'px'; el.style.height = m.h + 'px';
  el.style.webkitMaskImage = el.style.maskImage = `url(${m.url})`;
  el.setAttribute('aria-label', text);
  el.setAttribute('role', 'img');
  return el;
}
