// Small DOM + layout helpers shared by the UI components.
import { ptext } from './font.js';
import { t } from '../shared/i18n.js';
import { iconEl } from './icons.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const vw = () => window.innerWidth;
export const vh = () => window.innerHeight;
const dpr = () => window.devicePixelRatio || 1;

// h('div', {class, style, on:{click}, data:{..}, attrs}, ...children)
export function h(tag, props, ...kids) {
  if (props && typeof props['aria-label'] === 'string') props['aria-label'] = t(props['aria-label']);
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') typeof v === 'string' ? (el.style.cssText = v) : Object.assign(el.style, v);
      else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
      else if (k === 'data') for (const [dk, dv] of Object.entries(v)) el.dataset[dk] = dv;
      else if (k === 'text') el.textContent = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

// Compact UI for his 迷你 / 超迷你 sizes: headings drop one step (2 -> 1.5); body text stays at 1.5 (smaller is unreadable in Chinese).
export const UIMODE = { mini: false };
export const sz = n => (UIMODE.mini ? (n >= 2 ? n - 0.5 : n) : n);

export const T = (text, o) => ptext(text, typeof o === 'number' ? { size: o } : o);
export const I = (name, size = 2, cls) => iconEl(name, size, cls);

export function btn(content, o = {}) {
  const b = h('button', { class: 'mui-btn' + (o.cls ? ' ' + o.cls : ''), type: 'button', 'aria-label': o.label, title: null });
  if (typeof content === 'string') b.append(T(content, o.size ?? 2));
  else if (Array.isArray(content)) b.append(...content);
  else if (content) b.append(content);
  if (o.onClick) b.addEventListener('click', o.onClick);
  if (o.tip) b.dataset.tip = o.tip;
  if (o.tipSub) b.dataset.tipSub = o.tipSub;
  return b;
}

export function fmtTime(ms) {
  const s = Math.max(0, Math.ceil((ms || 0) / 1000));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export function fmtBytes(b) {
  b = +b || 0;
  if (b < 1024) return b + ' B';
  const u = ['KB', 'MB', 'GB', 'TB']; let i = -1;
  do { b /= 1024; i++; } while (b >= 1024 && i < u.length - 1);
  return (b >= 100 ? Math.round(b) : b.toFixed(1)) + ' ' + u[i];
}
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export function hm(str) { const [a, b] = String(str || '0:0').split(':').map(Number); return (a || 0) * 60 + (b || 0); }

// Position a w×h box next to anchor rect `r`, trying sides in order; clamps to the viewport.
// mainOnly: a side only needs room along its own axis (the box is then slid to fit) — good for tall panels
export function placeNear(r, w, hgt, sides = ['top', 'right', 'left', 'bottom'], gap = 14, m = 10, mainOnly = false) {
  const W = vw(), H = vh();
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  const cand = {
    top: { x: cx - w / 2, y: r.y - gap - hgt },
    bottom: { x: cx - w / 2, y: r.y + r.h + gap },
    right: { x: r.x + r.w + gap, y: cy - hgt / 2 },
    left: { x: r.x - gap - w, y: cy - hgt / 2 },
  };
  const fits = p => p.x >= m && p.y >= m && p.x + w <= W - m && p.y + hgt <= H - m;
  const fitsMain = (s, p) => (s === 'top' ? p.y >= m : s === 'bottom' ? p.y + hgt <= H - m : s === 'left' ? p.x >= m : p.x + w <= W - m);
  let side = (!mainOnly && sides.find(s => fits(cand[s]))) || sides.find(s => fitsMain(s, cand[s])) || sides[0];
  const p = cand[side];
  return { x: Math.round(clamp(p.x, m, Math.max(m, W - m - w))), y: Math.round(clamp(p.y, m, Math.max(m, H - m - hgt))), side };
}

// Crisp item canvas (food / accessory / capsule) using anim's drawItem (centre-anchored, device px).
export function itemCanvas(drawItem, id, artW, artH, scale = 3, opts = {}) {
  const px = Math.max(1, Math.round(scale * dpr()));
  const cv = document.createElement('canvas');
  cv.width = artW * px; cv.height = artH * px;
  cv.style.width = cv.width / dpr() + 'px'; cv.style.height = cv.height / dpr() + 'px';
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  try { drawItem?.(c, id, Math.round(cv.width / 2), Math.round(cv.height / 2), px, opts); }
  catch (e) { c.fillStyle = '#C9B6FF'; c.fillRect(px * 2, px * 2, cv.width - px * 4, cv.height - px * 4); }
  if (opts.silhouette) {
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = opts.silhouette; c.fillRect(0, 0, cv.width, cv.height);
  }
  return cv;
}

// Make keyboard arrow-navigation over a list of focusable elements.
export function rovingFocus(items, idx, delta) {
  if (!items.length) return -1;
  const n = items.length;
  let i = ((idx + delta) % n + n) % n, guard = 0;
  while ((items[i].disabled || items[i].classList.contains('is-disabled')) && guard++ < n) i = ((i + delta) % n + n) % n;
  return i;
}
