// Confirm dialogs, toasts and little celebratory particles.
import { h, T, I, btn, clamp, vw, vh, fmtBytes, plural, placeNear } from './util.js';
import { iconURL } from './icons.js';
import { measure, cssPx } from './font.js';

// ------------------------------------------------------------------------------------------------ confirm
export class Dialogs {
  constructor(app) {
    this.app = app;
    this.scrim = h('div', { class: 'mui-scrim dim' });
    this.scrim.addEventListener('mousedown', e => { e.preventDefault(); this.cur?.finish(false); });
    app.layers.dialogs.append(this.scrim);
    this.cur = null; this.chain = Promise.resolve();
  }
  get isOpen() { return !!this.cur; }

  confirm(opts = {}) {
    const p = this.chain.then(() => this._open(opts));
    this.chain = p.catch(() => {});
    return p;
  }

  _open(o) {
    const app = this.app, s = app.state;
    return new Promise(resolve => {
      const isBin = o.bin || ['trash', 'clean', 'bin', 'trashcan'].includes(o.icon) || /recycle bin/i.test((o.title || '') + (o.text || ''));
      const danger = o.danger ?? isBin;
      const iconName = isBin ? 'clean' : o.icon && o.icon.length ? o.icon : danger ? 'warn' : 'info';
      const okB = btn(o.ok || (isBin ? '扔掉！' : '好'), { cls: (danger ? 'coral' : 'mint') + ' big' });
      const noB = btn(o.cancel || (isBin ? '留着' : '取消'), { cls: 'big' });
      // box is 340px but never wider than the screen; title uses size 3 if it fits on one line, else size 2 wrapped
      const boxW = Math.min(340, vw() - 20), inner = boxW - 32;
      const title = o.title || '确定吗？', titleW = inner - 54;
      const tSize = measure(title) * cssPx(3) <= titleW ? 3 : 2;
      const el = h('div', { class: 'mui-box mui-dialog mui-hit mui-pop' + (danger ? ' danger' : ''), role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title, style: `width:${boxW}px` },
        h('div', { class: 'hd' }, I(iconName, 3), T(title, { size: tSize, maxW: titleW })),
        o.text ? h('div', { class: 'body' }, T(o.text, { size: 2, maxW: inner })) : null);
      if (isBin || o.stats) {
        const stats = o.stats || [
          { label: '文件', value: s.bin.count ?? '?' },
          { label: '大小', value: fmtBytes(s.bin.bytes) },
        ];
        el.append(h('div', { class: 'stats' }, stats.map(st => h('div', { class: 'stat' }, h('span', { style: 'color:#7A7090' }, T(st.label, 1.5)), T(String(st.value), 3)))));
      }
      if (danger) el.append(h('div', { class: 'warn' }, I('warn', 2), T(o.warning || (isBin ? '会永久删除，无法恢复！' : '无法撤销。'), { size: 1.5, maxW: inner - 46 })));
      el.append(h('div', { class: 'btns' }, noB, okB));
      app.layers.dialogs.append(el);
      this.scrim.classList.add('on');
      // place over the pet if possible, otherwise centre
      const w = el.offsetWidth, ht = el.offsetHeight;
      let x = (vw() - w) / 2, y = (vh() - ht) / 2;
      if (s.pet.visible) { const pp = placeNear(s.pet.bounds, w, ht, ['top', 'left', 'right', 'bottom'], 20); x = pp.x; y = pp.y; }
      el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px';
      this._clamp(el);
      const finish = val => {
        if (!this.cur) return;
        this.cur = null;
        this.scrim.classList.remove('on');
        app.snd(val ? 'ui.confirm' : 'ui.back');
        el.classList.remove('mui-pop'); el.classList.add('mui-out');
        setTimeout(() => el.remove(), app.reduceMotion ? 0 : 150);
        app.tip.hide();
        resolve(val);
      };
      okB.addEventListener('click', e => { e.stopPropagation(); finish(true); });
      noB.addEventListener('click', e => { e.stopPropagation(); finish(false); });
      this.cur = { el, finish, btns: [noB, okB] };
      app.snd(danger ? 'notify' : 'ui.open');
      (danger ? noB : okB).focus({ preventScroll: true });
    });
  }

  // keep the whole box on screen (also after a resize / display change while it's open)
  _clamp(el) {
    const m = 10, w = el.offsetWidth, ht = el.offsetHeight;
    const x = clamp(parseFloat(el.style.left) || 0, m, Math.max(m, vw() - m - w));
    const y = clamp(parseFloat(el.style.top) || 0, m, Math.max(m, vh() - m - ht - 9)); // 9 = drop shadow
    el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px';
  }
  update() { if (this.cur) this._clamp(this.cur.el); }

  onKey(e) {
    if (!this.cur) return false;
    if (e.key === 'Escape') { this.cur.finish(false); return true; }
    if (e.key === 'Tab' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const [a, b] = this.cur.btns;
      (document.activeElement === a ? b : a).focus({ preventScroll: true });
      return true;
    }
    if (e.key === 'Enter' || e.key === ' ') { const f = document.activeElement; if (this.cur.btns.includes(f)) f.click(); else this.cur.finish(true); return true; }
    return true; // swallow everything else while modal
  }
}

// ------------------------------------------------------------------------------------------------ toasts
const KIND_ICON = { info: 'info', good: 'check', warn: 'warn', bad: 'warn', level: 'star', coin: 'coin' };
export class Toasts {
  constructor(app) {
    this.app = app;
    this.el = h('div', { class: 'mui-toasts', 'aria-live': 'polite' });
    app.layers.toasts.append(this.el);
    this.items = []; this.seq = 0;
  }
  toast(text, o = {}) {
    const kind = o.kind || 'info';
    const icon = o.icon || KIND_ICON[kind] || 'info';
    const dur = o.duration ?? Math.min(6000, 2600 + String(text).length * 40);
    const iconNode = this.app.iconFor(icon, 2);
    const bar = h('i', { class: 'bar', style: 'width:100%' });
    const el = h('div', { class: `mui-box mui-toast k-${kind} mui-toast-in`, role: 'status' }, iconNode, T(String(text), { size: 2, maxW: 220 }), bar);
    this.el.append(el);
    const t = { id: ++this.seq, el, bar, left: dur / 1000, total: dur / 1000 };
    this.items.push(t);
    while (this.items.length > 4) this._kill(this.items[0]);
    if (o.sound !== false) this.app.snd(o.sound || (kind === 'warn' || kind === 'bad' ? 'notify' : kind === 'good' ? 'pop' : 'ui.open'));
    return t.id;
  }
  _kill(t) {
    this.items = this.items.filter(x => x !== t);
    t.el.classList.remove('mui-toast-in'); t.el.classList.add('mui-toast-out');
    setTimeout(() => t.el.remove(), this.app.reduceMotion ? 0 : 200);
  }
  update(s, dt) {
    for (const t of this.items.slice()) {
      t.left -= dt;
      const pct = Math.max(0, t.left / t.total);
      const w = Math.round(pct * 50) * 2;
      if (w !== t.w) { t.w = w; t.bar.style.width = w + '%'; }
      if (t.left <= 0) this._kill(t);
    }
  }
}

// ------------------------------------------------------------------------------------------------ fx
export class Fx {
  constructor(app) { this.app = app; this.parts = []; this.layer = app.layers.fx; }
  _add(node, p) {
    node.classList.add('mui-fx');
    this.layer.append(node);
    this.parts.push({ node, vx: 0, vy: 0, g: 0, life: 1, age: 0, rot: 0, vr: 0, s: 1, ...p });
    if (this.parts.length > 70) { const o = this.parts.shift(); o.node.remove(); }
  }
  _sprite(url, size) { return h('i', { style: `width:${size}px;height:${size}px;background:url(${url}) 0 0/${size}px ${size}px no-repeat;display:block` }); }

  coins(x, y, n = 1, target = null) {
    if (this.app.reduceMotion) n = Math.min(n, 1);
    const url = iconURL('coin', 2);
    for (let i = 0; i < n; i++) {
      this._add(this._sprite(url, 24), { x: x - 12, y: y - 12, vx: (Math.random() - 0.5) * 160, vy: -260 - Math.random() * 120, g: 700, life: 1.1 + Math.random() * 0.3, spin: true, target });
    }
    this.text(x, y - 20, n > 1 ? `+${n}` : '+1', '#E39B21');
  }
  sparkles(x, y, n = 8, spread = 60) {
    if (this.app.reduceMotion) n = Math.min(n, 3);
    const url = iconURL('sparkle', 1.5);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * spread * 2;
      this._add(this._sprite(url, 18), { x: x - 9, y: y - 9, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 60, life: 0.6 + Math.random() * 0.5, shrink: true });
    }
  }
  confetti(x, y, n = 26) {
    if (this.app.reduceMotion) return;
    const cols = ['#6FD3A8', '#FF9A3C', '#FF6B5A', '#FFC94A', '#7FD8FF', '#8E7CC3', '#FF8FA3'];
    for (let i = 0; i < n; i++) {
      const sz = 4 + (i % 3) * 2;
      const node = h('i', { style: `width:${sz}px;height:${sz + 2}px;background:${cols[i % cols.length]};display:block;box-shadow:0 0 0 1px rgba(43,35,64,.4)` });
      this._add(node, { x, y, vx: (Math.random() - 0.5) * 420, vy: -320 - Math.random() * 260, g: 620, life: 1.4 + Math.random() * 0.6, vr: (Math.random() - 0.5) * 720, drag: 0.6 });
    }
  }
  hearts(x, y, n = 4) {
    const now = performance.now();
    if (now - (this._lastHearts || 0) < 6000) return; // understated: one little heart now and then
    this._lastHearts = now; n = 1;
    const url = iconURL('heart', 1.5);
    for (let i = 0; i < n; i++) this._add(this._sprite(url, 18), { x: x - 9 + (Math.random() - 0.5) * 30, y: y - 9, vx: (Math.random() - 0.5) * 40, vy: -70 - Math.random() * 50, g: -10, life: 1.1 + i * 0.1, wobble: true });
  }
  text(x, y, str, color = '#2B2340') {
    const node = h('div', { style: `color:${color};filter:drop-shadow(0 2px 0 rgba(43,35,64,.35))` }, T(str, 3));
    this._add(node, { x: x - 14, y, vy: -60, g: 0, life: 1.1, fade: true });
  }
  update(dt) {
    if (!this.parts.length) return;
    for (const p of this.parts.slice()) {
      p.age += dt;
      if (p.target && p.age > 0.45) {
        // home in on a target point (e.g. the wallet)
        const k = Math.min(1, (p.age - 0.45) * 3);
        p.x += (p.target.x - p.x) * k * 0.25; p.y += (p.target.y - p.y) * k * 0.25;
      } else {
        p.vy += p.g * dt;
        if (p.drag) p.vx *= 1 - p.drag * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      p.rot += p.vr * dt;
      const t = p.age / p.life;
      if (t >= 1) { p.node.remove(); this.parts.splice(this.parts.indexOf(p), 1); continue; }
      const sc = p.shrink ? 1 - t * 0.7 : p.spin ? 1 : 1;
      const sx = p.spin ? Math.max(0.15, Math.abs(Math.cos(p.age * 10))) : 1;
      const wob = p.wobble ? Math.sin(p.age * 8) * 6 : 0;
      p.node.style.transform = `translate(${Math.round(p.x + wob)}px, ${Math.round(p.y)}px) rotate(${Math.round(p.rot / 15) * 15}deg) scale(${(sc * sx).toFixed(2)}, ${sc.toFixed(2)})`;
      p.node.style.opacity = t > 0.7 ? ((1 - t) / 0.3).toFixed(2) : '1';
    }
  }
}
