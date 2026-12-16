// Speech bubbles: pixel box + tail, typewriter text in the bitmap font, mood tint, priority queue.
import { layout, drawText, devPx, cssPx, LINE, measure } from './font.js';
import { h, clamp, vw, vh, sz, UIMODE } from './util.js';

const TINT = {
  neutral: '#FFF7E8', happy: '#FFF4D0', excited: '#FFF0C2', proud: '#FFF0C2', love: '#FFE6EC', cheeky: '#E2F8EC', smug: '#E2F8EC',
  sad: '#E2F3FF', crying: '#DDF0FF', angry: '#FFE1DA', sulky: '#EEE8F7', sleepy: '#ECE7F8', asleep: '#ECE7F8', bored: '#F1ECE4',
  focused: '#EAF6E2', surprised: '#FFFBEA', scared: '#EEF0FF', disgusted: '#EAF3DA', dizzy: '#F3E8FF', hungry: '#FFEBD6',
};
const INK = '#2B2340';
const MAXW = 190;          // css px of text
const CPS = 38;            // typewriter chars/second

function drawTail(cv, bg, up, thought) {
  const px = devPx(UIMODE.mini ? 1.5 : 2), dpr = window.devicePixelRatio || 1;
  const art = thought
    ? ['.......', '..kkk..', '.kbbbk.', '..kkk..', '.......', 'kk.....', 'kk.....']
    : ['kbbbbbk', '.kbbbk.', '..kbk..', '...k...'];
  const rows = up ? art.slice().reverse() : art;
  cv.width = 7 * px; cv.height = rows.length * px;
  cv.style.width = cv.width / dpr + 'px'; cv.style.height = cv.height / dpr + 'px';
  const c = cv.getContext('2d');
  c.clearRect(0, 0, cv.width, cv.height);
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? INK : bg;
    c.fillRect(x * px, y * px, px, px);
  }));
  return { w: cv.width / dpr, h: cv.height / dpr };
}

export class Bubbles {
  constructor(app) {
    this.app = app; this.layer = app.layers.bubbles;
    this.cur = null; this.queue = []; this.seq = 0;
  }

  say(text, opts = {}) {
    text = String(text ?? '').trim();
    if (!text) return 0;
    const b = {
      id: opts.id ?? ++this.seq, text, mood: opts.mood || 'neutral',
      priority: opts.priority ?? 1, duration: opts.duration, style: opts.style,
      big: opts.big ?? (text.length <= 14 && /[A-Z]{3}/.test(text) && text === text.toUpperCase()),
      silent: opts.silent,
    };
    if (this.cur && this.cur.id === b.id) { this._replace(b); return b.id; }
    const qi = this.queue.findIndex(q => q.id === b.id);
    if (qi >= 0) { this.queue[qi] = b; return b.id; }
    if (!this.cur) this._show(b);
    else if (b.priority >= this.cur.priority && (b.priority > this.cur.priority || this.cur.typed)) { this._dismiss(true); this._show(b); }
    else {
      this.queue.push(b);
      this.queue.sort((a, c) => c.priority - a.priority);
      if (this.queue.length > 3) this.queue.length = 3;
    }
    return b.id;
  }

  unsay(id) {
    if (this.cur && (id == null || this.cur.id === id)) this._dismiss(false);
    this.queue = id == null ? [] : this.queue.filter(q => q.id !== id);
  }
  clear() { this.queue = []; if (this.cur) this._dismiss(true); }

  _replace(b) { const el = this.cur.el; this.cur.el = null; el?.remove(); this._show(b, true); }

  _show(b, noAnim) {
    const app = this.app;
    const mini = UIMODE.mini;
    const size = b.big ? sz(2.5) : sz(1.5); // a little smaller and quieter than before; smaller still when he's mini
    const L = layout(b.text, Math.floor((mini ? 170 : MAXW) / cssPx(size)));
    b.L = L; b.size = size; b.n = 0; b.total = L.lines.reduce((n, ln) => n + [...ln].length, 0); b.typed = false;
    b.typeT = 0; b.age = 0;
    const px = devPx(size), dpr = window.devicePixelRatio || 1;
    const cv = h('canvas', { class: 'mui-tc' });
    cv.width = L.w * px; cv.height = (L.h + 2) * px;
    cv.style.width = cv.width / dpr + 'px'; cv.style.height = cv.height / dpr + 'px';
    b.cv = cv; b.px = px;
    const bg = TINT[b.mood] || TINT.neutral;
    const bx = h('div', { class: 'bx', style: `--bbg:${bg}` }, cv);
    const tail = h('canvas', { class: 'tail' });
    b.tail = tail; b.bg = bg;
    const bond = app.state.bond || {};
    const jitter = bond.stance === 'scared' || (bond.fear ?? 0) > 60;
    const el = h('div', { class: `mui-bubble m-${b.mood}` + (noAnim ? '' : ' in') + (jitter ? ' jitter' : ''), role: 'status', 'aria-live': 'polite', 'aria-label': b.text }, bx, tail);
    b.el = el; b.bx = bx;
    this.layer.append(el);
    b.bw = cv.width / dpr + (mini ? 12 : 16); b.bh = cv.height / dpr + (mini ? 7 : 10); // = .bx padding (styles.js)
    b.up = null; b.x = b.y = -9999;
    const rm = app.reduceMotion;
    if (rm || b.total <= 2) { b.n = b.total; b.typed = true; }
    this._draw(b);
    if (!b.silent) b.voice = app.sfx?.babble?.(b.text, { mood: b.mood }) || 0;
    const auto = clamp(1400 + b.total * 60, 2200, 7500);
    b.hold = (b.duration ?? auto) / 1000;
    this.cur = b;
    this._place(app.state, true);
  }

  _draw(b) {
    const c = b.cv.getContext('2d');
    c.clearRect(0, 0, b.cv.width, b.cv.height);
    let left = b.n;
    b.L.lines.forEach((ln, i) => {
      if (left <= 0) return;
      const chars = [...ln];
      const part = chars.slice(0, left).join('');
      left -= chars.length;
      drawText(c, part, 0, (b.L.pad + i * b.L.step) * b.px, b.px, INK);
    });
  }

  _dismiss(fast) {
    const b = this.cur; if (!b) return;
    this.cur = null;
    const el = b.el; if (!el) return;
    if (fast || this.app.reduceMotion) el.remove();
    else { el.classList.remove('in'); el.classList.add('out'); setTimeout(() => el.remove(), 260); }
  }

  // anchor above the head (lifted above the focus HUD if visible); flips below if no room
  _place(s, force) {
    const b = this.cur; if (!b || !b.el) return;
    const pet = s.pet;
    const hidden = !pet.visible || this.app.menuOpen;
    if (hidden !== b.hidden) { b.hidden = hidden; b.el.style.visibility = hidden ? 'hidden' : ''; }
    const lift = this.app.pomo.hudLift();
    const top = pet.anchors?.top || { x: pet.x, y: pet.bounds.y };
    const W = vw(), m = 10;
    let up = false;
    let y = top.y - lift - 12 - b.bh - 2;
    if (y < m) { up = true; y = pet.bounds.y + pet.bounds.h + 14 + 12; if (y + b.bh > vh() - m) { up = false; y = m; } }
    const x = clamp(top.x - b.bw / 2, m + 3, W - m - 3 - b.bw);
    if (up !== b.up) {
      b.up = up;
      const t = drawTail(b.tail, b.bg, up, b.style === 'thought');
      b.tw = t.w; b.th = t.h;
      b.tail.style.top = up ? -t.h + 'px' : b.bh + 'px';
    }
    const tx = clamp(top.x - x - b.tw / 2, 4, b.bw - b.tw - 4);
    const rx = Math.round(x), ry = Math.round(y);
    if (force || rx !== b.x || ry !== b.y) {
      b.x = rx; b.y = ry;
      b.el.style.transform = `translate(${rx}px, ${ry}px)`;
    }
    if (Math.round(tx) !== b.tx) {
      b.tx = Math.round(tx);
      b.tail.style.left = b.tx + 'px';
      b.el.style.setProperty('--tx', b.tx + b.tw / 2 + 'px');
    }
  }

  update(s, dt) {
    const b = this.cur;
    if (!b) { if (this.queue.length && (this._gap = (this._gap || 0) - dt) <= 0) this._show(this.queue.shift()); return; }
    b.age += dt;
    if (!b.typed) {
      b.typeT += dt;
      const n = Math.min(b.total, Math.floor(b.typeT * CPS));
      if (n !== b.n) { b.n = n; this._draw(b); }
      if (n >= b.total) { b.typed = true; b.age = 0; }
    } else if (b.age > b.hold) {
      this._dismiss(false);
      this._gap = 0.2;
      return;
    }
    this._place(s);
  }
}
