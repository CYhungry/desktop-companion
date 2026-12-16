// Capsule machine: coins -> crank -> capsule drops -> shakes -> pops open -> rarity reveal.
// Everything on the stage is drawn on one pixel canvas (64x69 art px at 4x).
import { h, T, I, btn, clamp, vw, vh, placeNear, itemCanvas } from './util.js';
import { setPtext, devPx, drawText, measure } from './font.js';

const AW = 64, AH = 69, S = 4;            // art size, css scale
const CAP = {
  common: { top: '#FF6B5A', topD: '#D94A3D', name: '普通', glow: '#FFE1DA', col: '#9A90AE', id: 'capsule_red' },
  rare: { top: '#7FD8FF', topD: '#3E9AD0', name: '稀有！', glow: '#DDF4FF', col: '#3E9AD0', id: 'capsule_blue' },
  super: { top: '#FFC94A', topD: '#E39B21', name: '超稀有！！', glow: '#FFF0C2', col: '#E39B21', id: 'capsule_gold' },
};
const DOME_CAPS = [[-12, 6, 'c'], [-3, 9, 's'], [7, 7, 'y'], [13, 1, 'c'], [-9, -3, 'm'], [2, -1, 'p'], [-15, -6, 's'], [9, -8, 'g'], [-4, -10, 'y']];
const DC = { c: '#FF6B5A', s: '#7FD8FF', y: '#FFC94A', m: '#6FD3A8', p: '#FF8FA3', g: '#8E7CC3' };
const INK = '#2B2340';

export class Gacha {
  constructor(app) {
    this.app = app; this.isOpen = false; this.kind = 'panel';
    this.phase = 'idle'; this.t = 0; this.result = null; this.crank = 0;
  }

  open() {
    const app = this.app, s = app.state;
    if (this.isOpen) return;
    this.isOpen = true; app.pushModal(this);
    this.phase = 'idle'; this.t = 0; this.result = null; this.pending = false;
    this.cv = h('canvas', { class: 'mui-tc' });
    this.px = devPx(S);
    const dpr = window.devicePixelRatio || 1;
    this.cv.width = AW * this.px; this.cv.height = AH * this.px;
    this.cv.style.width = this.cv.width / dpr + 'px'; this.cv.style.height = this.cv.height / dpr + 'px';
    this.reveal = h('div', { class: 'reveal' });
    this.stage = h('div', { class: 'stage', style: `width:${this.cv.width / dpr}px;height:${this.cv.height / dpr}px` }, this.cv, this.reveal);
    this.coinsEl = T('0', 2);
    this.wallet = h('div', { class: 'wallet', 'data-tip': '金币', 'data-tip-sub': '每完成一轮专注 +1' }, I('coin', 1.5), this.coinsEl);
    this.crankBtn = btn([I('gacha', 1.5), T('扭一个！', 2)], { cls: 'sun big', label: '扭蛋' });
    this.crankBtn.addEventListener('click', () => this.pull());
    this.costEl = T(' ', 1.5);
    this.note = h('div', { class: 'note' }, this.costEl);
    const x = btn(I('close', 1.5), { cls: 'icon tiny', label: '关闭', onClick: () => { app.snd('ui.close'); this.close(); } });
    const wardrobe = btn(I('wardrobe', 1.5), { cls: 'icon tiny', label: '衣柜', tip: '衣柜', onClick: () => { app.snd('ui.click'); this.close(true); app.act('wardrobe'); } });
    this.el = h('div', { class: 'mui-box mui-gacha mui-hit mui-pop', role: 'dialog', 'aria-label': '扭蛋机' },
      h('div', { class: 'mui-title', style: 'width:100%' }, I('gacha', 2), T('扭蛋机', 2), h('span', { class: 'mui-x', style: 'display:flex;gap:4px' }, wardrobe, x)),
      this.stage,
      h('div', { class: 'bar' }, this.wallet, this.crankBtn),
      this.note,
      h('div', { class: 'odds' }, ...['common', 'rare', 'super'].map(r => h('span', { style: `color:${CAP[r].col}` }, T(`${app.catalog.RARITY?.[r]?.label ?? r} ${app.catalog.RARITY?.[r]?.weight ?? ''}%`, 1.5)))));
    app.layers.panels.append(this.el);
    const w = this.el.offsetWidth, ht = this.el.offsetHeight;
    const b = s.pet.bounds;
    const p = placeNear(b, w, ht, b.x + b.w / 2 > vw() / 2 ? ['left', 'right', 'top', 'bottom'] : ['right', 'left', 'top', 'bottom'], 24, 10, true);
    this.el.style.left = p.x + 'px'; this.el.style.top = p.y + 'px';
    this.syncBar(s, true);
    this.draw();
    app.snd('ui.open');
    setTimeout(() => this.crankBtn?.focus({ preventScroll: true }), 30);
  }

  syncBar(s, force) {
    const coins = s.progress.coins, cost = s.gacha.cost ?? this.app.catalog.GACHA_COST ?? 3;
    const busy = this.phase !== 'idle' && this.phase !== 'shown';
    const key = `${coins}|${cost}|${busy}|${this.phase}`;
    if (!force && key === this.barKey) return;
    this.barKey = key;
    setPtext(this.coinsEl, String(coins), { size: 2 });
    const can = coins >= cost && !busy;
    this.crankBtn.disabled = !can;
    this.crankBtn.classList.toggle('is-disabled', !can);
    const { ACCESSORIES } = this.app.catalog;
    const owned = new Set(s.wardrobe?.owned || []);
    const left = ACCESSORIES.filter(a => !owned.has(a.id)).length;
    setPtext(this.costEl, busy ? '祝你好运……！' : coins >= cost ? `${cost} 金币一次 · 还有 ${left} 件没找到` : `还差 ${cost - coins} 金币 —— 去完成专注吧！`, { size: 1.5, maxW: 270 });
  }

  pull() {
    const app = this.app, s = app.state;
    const cost = s.gacha.cost ?? 3;
    if (s.progress.coins < cost) { app.snd('ui.error'); this.wallet.classList.remove('mui-shake'); void this.wallet.offsetWidth; this.wallet.classList.add('mui-shake'); return; }
    if (this.phase !== 'idle' && this.phase !== 'shown') return;
    this.reveal.replaceChildren();
    this.result = null; this.pending = true; this.pullAt = performance.now();
    this.lastSeen = s.gacha.last;
    this.coinsAtPull = s.progress.coins;
    this.phase = 'crank'; this.t = 0;
    app.dispatch('gacha.pull');
    app.snd('coin', { volume: 0.7 });
    this.syncBar(s, true);
  }

  onResult(r) {
    if (!r || !this.pending) return;
    this.pending = false;
    this.result = { id: r.id, rarity: r.rarity || 'common', duplicate: !!r.duplicate, refund: r.refund || 0 };
  }

  onEvent(name, data) {
    if (name === 'gacha.result') this.onResult(data || this.app.state.gacha.last);
  }

  // --------------------------------------------------------------------- drawing
  draw() {
    const c = this.cv.getContext('2d'), px = this.px;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    const R = (x, y, w, hh, col) => { c.fillStyle = col; c.fillRect(Math.round(x) * px, Math.round(y) * px, Math.round(w) * px, Math.round(hh) * px); };
    const disc = (cx, cy, r, col, out = INK) => {
      for (let y = -r; y <= r; y++) {
        const w = Math.round(Math.sqrt(r * r - y * y));
        R(cx - w, cy + y, w * 2, 1, out);
        if (Math.abs(y) < r) R(cx - w + 1, cy + y, Math.max(0, w * 2 - 2), 1, col);
      }
    };
    const ph = this.phase, t = this.t;
    const shake = ph === 'crank' ? Math.round(Math.sin(t * 40) * 1) : 0;
    const mx = 32 + shake;
    // ground shadow
    R(10, 66, 44, 2, 'rgba(43,35,64,.18)');
    // body
    R(mx - 20, 34, 40, 31, INK);
    R(mx - 19, 35, 38, 29, '#FF6B5A');
    R(mx - 19, 35, 38, 2, '#FF9A8C');
    R(mx + 15, 37, 4, 27, '#D94A3D');
    // star sticker
    const star = ['..#..', '.###.', '#####', '.###.', '#.#.#'];
    star.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') R(mx - 16 + x, 38 + y, 1, 1, '#FFC94A'); }));
    // coin slot
    R(mx + 6, 38, 9, 7, INK); R(mx + 7, 39, 7, 5, '#3B3355'); R(mx + 9, 40, 3, 3, '#FFC94A');
    // crank knob: rotating handle
    const ang = this.crank;
    disc(mx, 50, 6, '#FFF7E8');
    const hx = Math.round(Math.cos(ang) * 5), hy = Math.round(Math.sin(ang) * 5);
    for (let i = -5; i <= 5; i++) R(mx + Math.round(Math.cos(ang) * i) - 1, 50 + Math.round(Math.sin(ang) * i) - 1, 2, 2, INK);
    disc(mx + hx, 50 + hy, 2, '#FFC94A');
    // chute
    R(mx - 17, 54, 12, 9, INK); R(mx - 16, 55, 10, 7, '#3B3355');
    // dome
    disc(mx, 20, 18, 'rgba(223,246,255,.92)');
    DOME_CAPS.forEach(([dx, dy, k], i) => {
      const jig = ph === 'crank' ? Math.round(Math.sin(t * 30 + i) * 1) : 0;
      disc(mx + dx, 22 + dy + jig, 3, DC[k]);
      R(mx + dx - 2, 22 + dy + jig, 5, 1, INK);
      R(mx + dx - 2, 23 + dy + jig, 4, 1, '#FFFFFF');
    });
    R(mx - 11, 8, 3, 1, '#FFFFFF'); R(mx - 13, 10, 2, 3, '#FFFFFF'); R(mx - 14, 14, 1, 3, '#FFFFFF');
    // lid
    R(mx - 7, 1, 14, 3, INK); R(mx - 6, 1, 12, 2, '#6FD3A8');
    // label plate
    R(mx - 9, 31, 18, 5, INK); R(mx - 8, 32, 16, 3, '#FFF4D6');
    // ---- falling / revealed capsule
    if (this.result && ph !== 'crank' && ph !== 'idle') {
      // dim the machine so the capsule / prize owns the stage
      const k = ph === 'drop' ? 0 : ph === 'move' ? Math.min(1, t / 0.4) : 1;
      if (k > 0) {
        c.fillStyle = `rgba(255,247,232,${(0.86 * k).toFixed(2)})`; c.fillRect(0, 0, this.cv.width, this.cv.height);
        // little spotlight floor
        R(16, 46, 32, 2, `rgba(43,35,64,${(0.12 * k).toFixed(2)})`);
      }
      this.drawCapsule(c, R, disc);
    }
  }

  drawCapsule(c, R, disc) {
    const ph = this.phase, t = this.t, r = this.result;
    if (!r) return;
    const cap = CAP[r.rarity] || CAP.common;
    let x = 22, y = 58, open = 0, rot = 0;
    if (ph === 'drop') {
      const k = Math.min(1, t / 0.55);
      x = 21; y = 58 + Math.round(Math.abs(Math.sin(k * Math.PI * 2.5)) * -6 * (1 - k));
    } else if (ph === 'move') {
      const k = Math.min(1, t / 0.4), e = 1 - Math.pow(1 - k, 3);
      x = 21 + (32 - 21) * e; y = 58 + (30 - 58) * e;
    } else if (ph === 'shake' || ph === 'open' || ph === 'shown') {
      x = 32; y = 30;
    }
    let scale = ph === 'move' ? 1 + Math.min(1, t / 0.4) : ph === 'drop' ? 1 : 2;
    if (ph === 'shake') {
      const n = { common: 2, rare: 3, super: 4 }[r.rarity] || 2;
      const seg = (t / 0.42) % 1, i = Math.floor(t / 0.42);
      if (i < n) rot = Math.sin(seg * Math.PI * 4) * (seg < 0.5 ? 1 : 0) * (1 + i * 0.5);
    }
    if (ph === 'open') open = Math.min(1, t / 0.35);
    if (ph === 'shown') open = 1;
    // glow behind (rays) once open
    if (open > 0) {
      const rays = r.rarity === 'super' ? 12 : r.rarity === 'rare' ? 10 : 8;
      const spin = this.t * (r.rarity === 'super' ? 1.2 : 0.6);
      for (let i = 0; i < rays; i++) {
        const a = spin + (i / rays) * Math.PI * 2;
        for (let d = 8; d < 8 + 22 * open; d += 1.5) {
          const w = d > 20 ? 2 : 1;
          R(x + Math.cos(a) * d, y + Math.sin(a) * d, w, w, i % 2 ? cap.glow : cap.top);
        }
      }
      disc(Math.round(x), Math.round(y), Math.round(9 * open + 2), cap.glow, cap.glow);
    }
    const rad = Math.round(3 * scale);
    const ox = Math.round(x + rot), oy = Math.round(y);
    if (open < 1) {
      const lift = Math.round(open * 14);
      // bottom half
      for (let yy = 0; yy <= rad; yy++) {
        const w = Math.round(Math.sqrt(rad * rad - yy * yy));
        R(ox - w, oy + yy + Math.round(open * 6), w * 2, 1, INK);
        if (yy < rad) R(ox - w + 1, oy + yy + Math.round(open * 6), Math.max(0, w * 2 - 2), 1, '#FFFFFF');
      }
      // top half
      for (let yy = -rad; yy <= 0; yy++) {
        const w = Math.round(Math.sqrt(rad * rad - yy * yy));
        R(ox - w, oy + yy - lift, w * 2, 1, INK);
        if (yy > -rad && yy < 0) R(ox - w + 1, oy + yy - lift, Math.max(0, w * 2 - 2), 1, yy > -rad / 3 ? cap.topD : cap.top);
      }
      R(ox - rad, oy - lift, rad * 2, 1, INK);
      if (rad > 3) { R(ox - rad + 2, oy - rad + 2 - lift, 2, 1, '#FFFFFF'); }
    }
    if (open > 0.4) {
      // the item itself pops up
      const k = Math.min(1, (open - 0.4) / 0.6);
      const ipx = Math.round(this.px * (1 + k));
      const cx = Math.round(x) * this.px, cy = Math.round(y - 4 * k) * this.px;
      try { this.app.drawItem?.(c, r.id, cx, cy, ipx); } catch {}
    }
  }

  // --------------------------------------------------------------------- reveal card
  showReveal() {
    const app = this.app, r = this.result;
    const acc = app.catalog.ACCESSORIES.find(a => a.id === r.id);
    const cap = CAP[r.rarity] || CAP.common;
    const s = app.state;
    const tags = h('div', { class: 'lcd-row', style: 'gap:6px' },
      h('span', { class: 'tag', style: `background:${cap.col};color:#fff` }, T(cap.name, 2)),
      r.duplicate ? h('span', { class: 'tag dup' }, T(`重复 · +${r.refund}币`, 1.5)) : h('span', { class: 'tag new' }, T('新！', 2)));
    const name = h('div', { style: 'padding:4px 8px 5px;background:#FFF7E8;box-shadow:0 0 0 2px #2B2340' }, T(acc?.name || r.id, 2));
    const btns = h('div', { class: 'btns' });
    if (acc) {
      const worn = s.wardrobe?.equipped?.[acc.slot] === acc.id;
      if (!worn) btns.append(btn([I('wardrobe', 1.5), T('给他戴上', 1.5)], { cls: 'mint tiny', onClick: () => { app.snd('ui.select'); app.dispatch('equip', { slot: acc.slot, id: acc.id }); app.toast(`${s.name} 戴上了${acc.name}。……你喜欢就好。`, { icon: 'wardrobe', kind: 'good' }); this.close(); } }));
    }
    btns.append(btn([I('gacha', 1.5), T('再来', 1.5)], { cls: 'sun tiny', onClick: () => { app.snd('ui.click'); this.pull(); } }));
    this.reveal.replaceChildren(name, tags, btns);
    if (!app.reduceMotion) { name.classList.add('mui-pop'); tags.classList.add('mui-pop'); btns.classList.add('mui-pop'); }
    const rr = this.cv.getBoundingClientRect();
    const cx = rr.left + rr.width / 2, cy = rr.top + rr.height * 0.43;
    app.fx.sparkles(cx, cy, r.rarity === 'super' ? 16 : r.rarity === 'rare' ? 10 : 6, 70);
    if (r.rarity === 'super') app.fx.confetti(cx, cy - 20, 34);
    if (r.duplicate && r.refund) setTimeout(() => app.fx.coins(cx, cy, Math.min(4, r.refund), null), 300);
  }

  // --------------------------------------------------------------------- loop
  update(s, dt) {
    if (!this.isOpen) return;
    // fallback when core reports via state instead of an event
    if (this.pending) {
      const last = s.gacha.last;
      if (last && last !== this.lastSeen && s.progress.coins !== this.coinsAtPull) this.onResult(last);
      else if (performance.now() - this.pullAt > 4000) {
        this.pending = false; this.phase = 'idle';
        this.app.toast('机器卡住了……再试一次？', { kind: 'warn', icon: 'gacha' });
        this.app.snd('ui.error');
      }
    }
    const app = this.app;
    const ph = this.phase;
    let animating = ph !== 'idle' && ph !== 'shown';
    this.t += dt;
    if (ph === 'crank') {
      this.crank += dt * 9;
      if (Math.floor((this.t - dt) / 0.34) !== Math.floor(this.t / 0.34) || this.t === dt) app.snd('gacha.crank');
      if (this.t > 1.0 && this.result) { this.phase = 'drop'; this.t = 0; app.snd('gacha.drop'); }
    } else if (ph === 'drop') {
      if (this.t > 0.7) { this.phase = 'move'; this.t = 0; app.snd('whoosh', { volume: 0.6 }); }
    } else if (ph === 'move') {
      if (this.t > 0.45) { this.phase = 'shake'; this.t = 0; }
    } else if (ph === 'shake') {
      const n = { common: 2, rare: 3, super: 4 }[this.result.rarity] || 2;
      const i = Math.floor(this.t / 0.42), pi = Math.floor((this.t - dt) / 0.42);
      if (i !== pi && i < n) app.snd('pop', { pitch: i * 2, volume: 0.6 });
      if (this.t === dt) app.snd('pop', { volume: 0.6 });
      if (this.t > n * 0.42 + 0.2) { this.phase = 'open'; this.t = 0; app.snd('gacha.open'); }
    } else if (ph === 'open') {
      if (this.t > 0.45) {
        this.phase = 'shown'; this.t = 0;
        app.snd('gacha.' + (this.result.rarity in CAP ? this.result.rarity : 'common'));
        if (this.result.duplicate && this.result.refund) setTimeout(() => app.snd('coin'), 900);
        this.showReveal();
      }
    }
    if (ph === 'shown') animating = true; // rays keep spinning
    if (animating || this._wasAnim) this.draw();
    this._wasAnim = animating;
    this.syncBar(s);
  }

  onKey(e) { if (e.key === 'Enter' || e.key === ' ') { if (document.activeElement?.tagName !== 'BUTTON') { this.pull(); return true; } } return false; }

  close(silent) {
    if (!this.isOpen) return;
    // a pull in flight finishes in core; we just stop animating it
    this.isOpen = false; this.app.popModal(this);
    this.app.tip.hide();
    const el = this.el; this.el = null; this.phase = 'idle'; this.pending = false;
    if (!el) return;
    if (silent || this.app.reduceMotion) el.remove();
    else { el.classList.remove('mui-pop'); el.classList.add('mui-out'); setTimeout(() => el.remove(), 150); }
  }
}
