// Pomodoro: setup sheet, the floating focus HUD above Cookie, and the round-end / break prompt cards.
import { h, T, I, btn, clamp, vw, vh, fmtTime, placeNear, plural, sz, UIMODE } from './util.js';
import { textCanvas, setPtext, devPx } from './font.js';

const PRESETS = [
  { id: 'classic', label: '经典', focusMin: 25, breakMin: 5, longBreakMin: 15, rounds: 4 },
  { id: 'deep', label: '深度', focusMin: 50, breakMin: 10, longBreakMin: 20, rounds: 3 },
  { id: 'sprint', label: '冲刺', focusMin: 15, breakMin: 3, longBreakMin: 10, rounds: 4 },
];
const LIMITS = { focusMin: [5, 120, 5], breakMin: [1, 30, 1], longBreakMin: [5, 45, 5], rounds: [1, 8, 1] };
const PH_COL = { focus: '#FF6B5A', break: '#3E9AD0', longBreak: '#8E7CC3' };
const PH_NAME = { focus: '专注', break: '休息', longBreak: '长休息' };

export class Pomodoro {
  constructor(app) {
    this.app = app;
    this.isOpen = false; this.kind = 'panel';
    this.cfg = null; this.label = '';
    this.hud = null; this.hudRect = null; this.card = null;
    this.prev = null;
  }

  // ---------------------------------------------------------------- setup sheet
  open() {
    const app = this.app, s = app.state;
    if (s.pomodoro.phase !== 'idle') { app.picker.openFocusControls(); return; }
    this.close(true);
    this.isOpen = true; app.pushModal(this);
    this.cfg = { ...(this.cfg || s.pomodoro.defaults || PRESETS[0]) };
    const chips = h('div', { class: 'mui-chips' });
    this.chipEls = PRESETS.map(p => {
      const c = btn([T(String(p.focusMin), sz(2)), h('span', { style: 'opacity:.7' }, T(`${p.label}`, sz(1.5)))], { cls: 'mui-chip', label: p.label, tip: `${p.label}：专注 ${p.focusMin} 分钟`, tipSub: `休息 ${p.breakMin} 分钟 · ${p.rounds} 轮` });
      c.addEventListener('click', () => { Object.assign(this.cfg, p); app.snd('ui.select'); this.refresh(); });
      c._p = p; chips.append(c); return c;
    });
    const steps = h('div', { class: 'mui-steps' });
    this.vals = {};
    const row = (key, label, unit) => {
      const [lo, hi, st] = LIMITS[key];
      const val = h('div', { class: 'val' });
      const dec = btn(T('-', sz(2)), { cls: 'tiny icon', label: 'less ' + label });
      const inc = btn(T('+', sz(2)), { cls: 'tiny icon', label: 'more ' + label });
      const bump = (d, e) => {
        const stp = e?.shiftKey ? 1 : st;
        let v = this.cfg[key] + d * stp;
        if (stp > 1 && d > 0) v = Math.ceil((this.cfg[key] + 1) / stp) * stp; else if (stp > 1) v = Math.floor((this.cfg[key] - 1) / stp) * stp;
        this.cfg[key] = clamp(v, lo, hi); app.snd('ui.click', { pitch: d > 0 ? 2 : -2 }); this.refresh();
      };
      dec.addEventListener('click', e => bump(-1, e)); inc.addEventListener('click', e => bump(1, e));
      steps.append(h('div', {}, T(label, sz(1.5))), h('div', { class: 'mui-stepper' }, dec, val, inc));
      this.vals[key] = { val, unit };
    };
    row('focusMin', '专注', '分钟'); row('breakMin', '休息', '分钟'); row('longBreakMin', '长休息', '分钟'); row('rounds', '轮数', '');
    const input = h('input', { class: 'mui-input', maxlength: '40', placeholder: '今天要做什么？（可不填）', value: this.label, 'aria-label': '任务' });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.start(); } e.stopPropagation(); if (e.key === 'Escape') this.close(); });
    this.input = input;
    this.sumEl = T(' ', sz(1.5));
    const start = btn([I('resume', sz(1.5)), T('开始', sz(1.5))], { cls: 'mint', label: '开始专注', onClick: () => this.start() });
    const cancel = btn(T('取消', sz(1.5)), { cls: '', label: '取消', onClick: () => { app.snd('ui.back'); this.close(); } });
    const x = btn(I('close', sz(1.5)), { cls: 'icon tiny', label: '关闭', onClick: () => { app.snd('ui.close'); this.close(); } });
    this.el = h('div', { class: 'mui-box mui-panel mui-sheet mui-hit mui-pop', role: 'dialog', 'aria-label': '一起专注' },
      h('div', { class: 'mui-title' }, I('focus', sz(2)), T('一起专注', sz(2)), h('span', { class: 'mui-x' }, x)),
      chips, steps, input,
      h('div', { class: 'mui-hint' }, I('book', sz(1.5)), T(`${s.name} 会在旁边安静地看文件陪你。每完成一轮 +1 金币。`, { size: sz(1.5), maxW: 196 })),
      h('div', { style: 'color:#7A7090;margin:0 0 6px' }, this.sumEl),
      h('div', { class: 'lcd-row', style: 'justify-content:flex-end;gap:10px' }, cancel, start));
    app.layers.panels.append(this.el);
    const w = this.el.offsetWidth, ht = this.el.offsetHeight;
    const p = placeNear(s.pet.bounds, w, ht, ['top', 'left', 'right', 'bottom'], 18);
    this.el.style.left = p.x + 'px'; this.el.style.top = p.y + 'px';
    this.refresh();
    app.snd('ui.open');
    setTimeout(() => start.focus({ preventScroll: true }), 30);
  }

  refresh() {
    const c = this.cfg;
    for (const [k, v] of Object.entries(this.vals)) {
      const n = v.val.firstChild || v.val.appendChild(T('', sz(1.5)));
      setPtext(n, `${c[k]}${v.unit ? ' ' + v.unit : ''}`, { size: sz(1.5) });
    }
    this.chipEls.forEach(ch => ch.classList.toggle('is-on', ['focusMin', 'breakMin', 'longBreakMin', 'rounds'].every(k => ch._p[k] === c[k])));
    const total = c.focusMin * c.rounds + c.breakMin * (c.rounds - 1);
    const end = new Date(Date.now() + total * 60000);
    setPtext(this.sumEl, `约 ${Math.round(total / 6) / 10} 小时 · ${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')} 结束`, { size: sz(1.5) });
  }

  start() {
    const app = this.app;
    this.label = this.input?.value.trim() || '';
    const c = this.cfg;
    app.dispatch('pomodoro.start', { focusMin: c.focusMin, breakMin: c.breakMin, longBreakMin: c.longBreakMin, rounds: c.rounds, label: this.label || undefined });
    app.snd('ui.confirm');
    this.close(true);
  }

  onKey(e) { if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') { this.start(); return true; } return false; }

  close(silent) {
    if (!this.isOpen) return;
    this.isOpen = false; this.app.popModal(this);
    const el = this.el; this.el = null;
    if (!el) return;
    if (silent || this.app.reduceMotion) el.remove();
    else { el.classList.remove('mui-pop'); el.classList.add('mui-out'); setTimeout(() => el.remove(), 150); }
  }

  // ---------------------------------------------------------------- HUD
  buildHud() {
    const app = this.app;
    const ring = h('canvas', { class: 'mui-tc ring' });
    const time = h('canvas', { class: 'mui-tc time' });
    const dots = h('div', { class: 'dots' });
    const lbl = h('div', { class: 'lbl' }, T(' ', sz(1.5)));
    const pp = btn(I('pause', sz(1.5)), { label: '暂停', tip: '暂停' });
    const sk = btn(I('skip', sz(1.5)), { label: '跳过', tip: '跳到下一阶段' });
    const st = btn(I('stop', sz(1.5)), { label: '结束', tip: '结束番茄钟' });
    pp.addEventListener('click', e => { e.stopPropagation(); app.act(app.state.pomodoro.paused ? 'focus.resume' : 'focus.pause'); });
    sk.addEventListener('click', e => { e.stopPropagation(); app.act('focus.skip'); });
    st.addEventListener('click', e => { e.stopPropagation(); app.act('focus.stop'); });
    const pill = h('div', { class: 'pill' }, ring, h('div', { class: 'col' }, time, dots), lbl, h('div', { class: 'ctrls' }, pp, sk, st));
    const el = h('div', { class: 'mui-hud mui-hit', role: 'timer', 'aria-label': '专注计时' }, pill);
    el.addEventListener('mouseenter', () => { this.hover = true; app.markHit(); });
    el.addEventListener('mouseleave', () => { this.hover = false; app.markHit(); });
    app.layers.hud.append(el);
    this.hud = { el, pill, ring, time, dots, lbl, pp, k: {} };
    if (!app.reduceMotion) { el.classList.add('mui-pop'); setTimeout(() => el.classList.remove('mui-pop'), 400); }
  }

  drawRing(frac, col) {
    // mini: a 13-art-px ring (normal: 15), same pixel scale
    const mini = UIMODE.mini;
    const cv = this.hud.ring, N = mini ? 13 : 15, px = devPx(1.5), dpr = window.devicePixelRatio || 1;
    if (cv.width !== N * px) { cv.width = cv.height = N * px; cv.style.width = cv.style.height = N * px / dpr + 'px'; }
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    const cx = (N - 1) / 2, r = cx, band = mini ? 2.8 : 3.1, inner = mini ? 3.6 : 3.9;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x - cx, dy = y - cx, d = Math.sqrt(dx * dx + dy * dy);
      if (d > r + 0.45) continue;
      let a = Math.atan2(dx, -dy) / (Math.PI * 2); if (a < 0) a += 1;
      if (d > r - 0.6) c.fillStyle = '#2B2340';
      else if (d > r - band) c.fillStyle = a <= frac ? col : '#EDE3D2';
      else if (d > r - inner) c.fillStyle = '#2B2340';
      else c.fillStyle = '#FFF7E8';
      c.fillRect(x * px, y * px, px, px);
    }
    // centre pip
    const pip = mini ? 1 : 3;
    c.fillStyle = col; c.fillRect((cx - (pip - 1) / 2) * px, (cx - (pip - 1) / 2) * px, pip * px, pip * px);
  }

  hudLift() {
    if (!this.hud || !this.hudAbove) return 0;
    return this.hudH + 10 + (this.card ? this.card.el.offsetHeight + 26 : 0);
  }

  updateHud(s) {
    const p = s.pomodoro, app = this.app;
    const active = p.phase !== 'idle' && s.pet.visible;
    if (!active) {
      if (this.hud && !this.card) { this.hud.el.remove(); this.hud = null; this.hudRect = null; app.markHit(); }
      if (this.hud && this.card) this.placeHud(s);
      return;
    }
    if (!this.hud) this.buildHud();
    const H = this.hud, k = H.k;
    const total = p.totalMs || 1, frac = clamp(1 - p.remainingMs / total, 0, 1);
    const col = PH_COL[p.phase] || PH_COL.focus;
    const fq = Math.round(frac * 60);
    if (k.fq !== fq || k.col !== col) { k.fq = fq; k.col = col; this.drawRing(frac, col); }
    const ts = fmtTime(p.remainingMs);
    if (k.ts !== ts) { k.ts = ts; textCanvas(ts, { size: 2, color: '#2B2340', canvas: H.time }); H.time.classList.add('time'); }
    const dk = `${p.round}/${p.rounds}/${p.phase}`;
    if (k.dk !== dk) {
      k.dk = dk; H.dots.innerHTML = '';
      for (let i = 1; i <= p.rounds; i++) H.dots.append(h('i', { class: 'dot' + (i < p.round || (i === p.round && p.phase !== 'focus') ? ' done' : i === p.round ? ' cur' : '') }));
    }
    const lk = `${p.phase}|${p.label || ''}|${p.paused}`;
    if (k.lk !== lk) {
      k.lk = lk;
      H.el.className = `mui-hud mui-hit ph-${p.phase}${p.paused ? ' paused' : ''}`;
      setPtext(H.lbl.firstChild, p.paused ? '已暂停' : p.label || PH_NAME[p.phase], { size: sz(1.5) });
      H.pp.replaceChildren(I(p.paused ? 'resume' : 'pause', sz(1.5)));
      H.pp.dataset.tip = p.paused ? '继续' : '暂停';
      H.pp.setAttribute('aria-label', H.pp.dataset.tip);
      app.markHit();
    }
    this.placeHud(s);
  }

  placeHud(s) {
    const H = this.hud; if (!H) return;
    const w = H.el.offsetWidth, ht = H.el.offsetHeight;
    if (w !== this.hudW || ht !== this.hudH) { this.hudW = w; this.hudH = ht; this.app.markHit(); }
    const top = s.pet.anchors?.top || { x: s.pet.x, y: s.pet.bounds.y };
    let y = top.y - ht - 8, above = true;
    // an open card sits above the pill, so it needs headroom too
    const need = 10 + (this.card ? this.card.el.offsetHeight + 16 : 0);
    if (y < need) { y = s.pet.bounds.y + s.pet.bounds.h + 10; above = false; }
    const x = clamp(top.x - w / 2, 10, vw() - 10 - w);
    this.hudAbove = above;
    const rx = Math.round(x), ry = Math.round(clamp(y, 10, vh() - 10 - ht));
    if (rx !== H.x || ry !== H.y) {
      H.x = rx; H.y = ry;
      H.el.style.transform = `translate(${rx}px, ${ry}px)`;
      this.app.markHit();
    }
    if (this.card) {
      this.card.el.classList.toggle('below', !above);
      const cw = UIMODE.mini ? 180 : 196, cx = clamp(rx + w / 2 - cw / 2, 10, vw() - 10 - cw);
      this.card.el.style.left = Math.round(cx - rx + cw / 2) + 'px';
    }
  }

  hitRects() {
    const out = [];
    if (this.hud) out.push(this.hud.el.getBoundingClientRect());
    if (this.card) out.push(this.card.el.getBoundingClientRect());
    return out;
  }

  // ---------------------------------------------------------------- transitions & cards
  showCard({ icon, title, text, buttons = [], ttl = 14, celebrate }) {
    const app = this.app;
    this.hideCard(true);
    if (!this.hud) this.buildHud();
    const inner = h('div', { class: 'mui-box mui-hud-card-in mui-pop', role: 'status' },
      h('div', { class: 'lcd-row' }, I(icon, sz(1.5)), T(title, sz(1.5))),
      text ? h('div', { style: 'color:#7A7090' }, T(text, { size: sz(1.5), maxW: UIMODE.mini ? 164 : 176, align: 'center' })) : null,
      buttons.length ? h('div', { class: 'btns' }, buttons.map(b => btn(T(b.label, sz(1.5)), { label: b.label, cls: b.cls || '', onClick: e => { e.stopPropagation(); app.snd('ui.click'); this.hideCard(); b.fn?.(); } }))) : null);
    const el = h('div', { class: 'mui-hud-card mui-hit' + (this.hudAbove === false ? ' below' : '') }, inner);
    this.hud.el.append(el);
    this.card = { el, inner, ttl };
    app.markHit();
    if (celebrate) {
      const r = this.hud.el.getBoundingClientRect();
      setTimeout(() => celebrate(r), 120);
    }
  }
  hideCard(fast) {
    const c = this.card; if (!c) return;
    this.card = null; this.app.markHit();
    if (fast || this.app.reduceMotion) c.el.remove();
    else { c.inner.classList.remove('mui-pop'); c.inner.classList.add('mui-out'); setTimeout(() => c.el.remove(), 150); }
  }

  onPhase(prev, s) {
    const p = s.pomodoro, app = this.app;
    if (prev.phase === 'idle' && p.phase === 'focus') {
      app.snd('focus.start');
      this.hideCard(true);
      return;
    }
    if (prev.phase === 'focus' && (p.phase === 'break' || p.phase === 'longBreak')) {
      app.snd('focus.end');
      const long = p.phase === 'longBreak';
      this.showCard({
        icon: 'coin', title: `第 ${prev.round} 轮完成！`,
        text: `${long ? '长休息' : '休息'} ${Math.round((p.totalMs || 0) / 60000)} 分钟。站起来走走，喝口水。……他看着呢。`,
        buttons: [{ label: '跳过休息', fn: () => app.act('focus.skip') }, { label: '好', cls: 'mint' }],
        celebrate: r => { app.fx.coins(r.left + r.width / 2, r.top, 1); app.fx.sparkles(r.left + r.width / 2, r.top + 10, 8); setTimeout(() => app.snd('coin'), 500); },
      });
      return;
    }
    if ((prev.phase === 'break' || prev.phase === 'longBreak') && p.phase === 'focus') {
      app.snd('break.end');
      this.showCard({ icon: 'focus', title: '休息结束！', text: `第 ${p.round}/${p.rounds} 轮${p.label ? ' · ' + p.label : ''}。开始吧，我陪你。`, buttons: [{ label: '好', cls: 'mint' }], ttl: 8 });
      return;
    }
    if (p.phase === 'idle' && prev.phase !== 'idle') {
      const finished = this._doneFlag || (prev.round >= prev.rounds && prev.remainingMs < 2500) || (p.completedToday > prev.completedToday && !this._stopping);
      this._doneFlag = false;
      if (finished && !this._stopping) {
        app.snd('levelup');
        this.showCard({
          icon: 'star', title: '全部完成！', text: `${prev.rounds} 轮 · 今天专注了 ${p.focusMinToday} 分钟。……你很厉害。`,
          buttons: [{ label: '嘿嘿', cls: 'mint' }], ttl: 12,
          celebrate: r => { app.fx.confetti(r.left + r.width / 2, r.top); app.fx.coins(r.left + r.width / 2, r.top, 2); },
        });
      } else this.hideCard(true);
      this._stopping = false;
    }
  }

  onEvent(name, data) {
    if (name === 'pomodoro.done') this._doneFlag = true;
  }

  update(s, dt) {
    const p = s.pomodoro;
    if (this.prev && this.prev.phase !== p.phase) this.onPhase(this.prev, s);
    this.prev = { phase: p.phase, round: p.round, rounds: p.rounds, remainingMs: p.remainingMs, completedToday: p.completedToday };
    if (this.card && !this.hover) { this.card.ttl -= dt; if (this.card.ttl <= 0) this.hideCard(); }
    this.updateHud(s);
  }
}
