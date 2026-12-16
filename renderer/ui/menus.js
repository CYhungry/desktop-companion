// Action ring (left-click), sub-pickers (food / play / tricks / focus) and the right-click context menu.
import { h, T, I, btn, clamp, vw, vh, placeNear, itemCanvas, fmtTime, fmtBytes, plural, rovingFocus } from './util.js';
import { setPtext } from './font.js';
import { HER_GIFTS } from '../shared/romance.js';

export const PLAY_MODES = [
  { id: 'chase', icon: 'cursor', label: '追逐', sub: '他追着你的鼠标跑。“幼稚。”……但他还是追了。' },
  { id: 'dance', icon: 'note', label: '跳舞', sub: '只此一次。跟着他的步子。' },
];
// 亲密互动 (item: drawn with the pixel item art instead of an icon)
export const LOVE = [
  { id: 'gift', item: 'gift_box', label: '惊喜礼物', sub: '他出门一趟，带回来一个小惊喜。点他或把鼠标停在盒子上就收下了。' },
  { id: 'hug', icon: 'heart', label: '抱抱', sub: '“……只抱一下。”' },
  { id: 'hand', icon: 'cursor', label: '牵手', sub: '把鼠标放在他旁边。' },
  { id: 'praise', icon: 'star', label: '夸夸我', sub: '他嘴上不饶人，但会认真夸你。' },
  { id: 'cook', item: 'onigiri', label: '做饭', sub: '他下厨，做好端给你。' },
  { id: 'sky', item: 'star_card', label: '看天空', sub: '傍晚看晚霞，晚上看星空。' },
];
export const TRICKS = LOVE;
const TASTE = { love: 3, like: 2, ok: 1, hate: 0 };
// how jumpy he is right now (state.bond) -> gentle hints in tooltips
export function bondMood(s) {
  const b = s.bond || {}, st = b.stance || 'friendly';
  const scared = st === 'scared' || (b.fear ?? 0) >= 70;
  const wary = !scared && (st === 'wary' || (b.fear ?? 0) >= 45);
  return { scared, wary, jumpy: scared || wary, label: b.label || '' };
}
const STAT_LBL = { hunger: '饱腹', fun: '心情', energy: '精力', affection: '喜欢' };

// ------------------------------------------------------------------------------------------------ ring
export class ActionRing {
  constructor(app) {
    this.app = app;
    this.el = h('div', { class: 'mui-ring', role: 'menu', 'aria-label': '互动' });
    app.layers.menus.append(this.el);
    this.isOpen = false; this.btns = []; this.fi = -1;
    this.kind = 'menu';
  }

  items(s) {
    const asleep = s.pet.asleep, ph = s.pomodoro.phase, bin = s.bin, coins = s.progress.coins, cost = s.gacha.cost;
    const focusSub = ph === 'idle' ? '番茄钟，他在旁边陪你'
      : `${ph === 'focus' ? '专注中' : '休息中'} · ${fmtTime(s.pomodoro.remainingMs)}${s.pomodoro.paused ? '（已暂停）' : ''}`;
    void coins; void cost;
    return [
      { id: 'talk', icon: 'bubble', label: '聊天', sub: '跟他说说话。他会认真听。', tint: 'pink' },
      { id: 'love', icon: 'heart', label: '亲密互动', sub: '礼物 · 抱抱 · 牵手 · 做饭 · 看天空', tint: 'pink' },
      { id: 'forhim', icon: 'cookie', label: '为他做', sub: '咖啡 · 便当 · 围巾 · 约会', tint: 'sun' },
      { id: 'scene', icon: 'door', label: '去哪里', sub: '办公室 · 他家', tint: 'grape' },
      { id: 'feed', icon: 'feed', label: '投喂', sub: '给他吃点东西。泡面会被没收。', tint: 'sun' },
      { id: 'play', icon: 'play', label: '陪我玩', sub: '追逐 · 跳舞 · 摸头 · 过来', tint: 'sky' },
      { id: 'gifts', icon: 'star', label: '他记得', sub: '他送你的礼物，和他记住的你', tint: 'sun' },
      { id: 'sleep', icon: asleep ? 'wake' : 'sleep', label: asleep ? '叫醒他' : '睡觉', sub: asleep ? '他可能会有点起床气……' : '哄他去睡', tint: 'grape' },
      { id: 'focus', icon: 'focus', label: ph === 'idle' ? '一起专注' : '专注中', sub: focusSub, tint: 'coral', badge: ph !== 'idle' ? '•' : null },
      { id: 'clean', icon: 'clean', label: '倒垃圾', sub: !bin.available ? '找不到回收站' : bin.count ? `${bin.count} 个文件 · ${fmtBytes(bin.bytes)}` : '已经是空的了', tint: 'sky', badge: bin.count ? (bin.count > 99 ? '99+' : bin.count) : null, disabled: !bin.available || bin.busy },
      { id: 'status', icon: 'device', label: '状态', sub: '心情 · 日程 · 衣柜', tint: 'mint' },
      { id: 'settings', icon: 'gear', label: '设置', sub: '声音、大小、名字', tint: 'shell' },
    ];
  }

  open(info) {
    const app = this.app, s = app.state;
    this.close(true);
    this.isOpen = true;
    app.pushModal(this);
    const b = s.pet.bounds;
    this.center = { x: b.x + b.w / 2, y: b.y + b.h * 0.5 };
    this.petAt = { x: s.pet.x, y: s.pet.y };
    const items = this.items(s);
    const L = this.layout(items.length, b);
    this.el.innerHTML = '';
    this.btns = items.map((it, i) => {
      const p = L.pts[i];
      const bt = btn(I(it.icon, 2), { cls: `mui-ring-btn t-${it.tint}`, label: it.label, tip: it.label, tipSub: it.sub });
      bt.setAttribute('role', 'menuitem');
      bt.style.left = p.x + 'px'; bt.style.top = p.y + 'px';
      bt.style.setProperty('--fx', -p.x + 'px'); bt.style.setProperty('--fy', -p.y + 'px');
      bt.style.animationDelay = i * 16 + 'ms';
      bt.classList.add('mui-ring-in');
      if (it.disabled) bt.classList.add('is-disabled');
      if (it.badge != null) bt.append(h('span', { class: 'mui-badge' + (it.badgeCls ? ' ' + it.badgeCls : '') }, T(String(it.badge), 1.5)));
      bt.addEventListener('click', e => { e.stopPropagation(); this.activate(i); });
      bt.addEventListener('mouseenter', () => { this.focus(i, false); });
      bt._item = it;
      this.el.append(bt);
      return bt;
    });
    this.pos = { x: L.cx, y: L.cy };
    this.el.style.transform = `translate(${L.cx}px, ${L.cy}px)`;
    app.snd('ui.open');
    this.fi = -1;
    if (info?.keyboard) this.focus(4);
  }

  // choose an arc that keeps every button on-screen
  layout(n, b) {
    const W = vw(), m = 30, btnGap = 54;
    const c = this.center;
    // standing on the taskbar / screen floor: keep every button above his feet
    const feet = this.app.state.pet.y;
    const H = feet > vh() - 170 ? Math.min(vh(), feet + m - 8) : vh();
    const R0 = Math.max(b.w, b.h) * 0.5 + 30;
    const deg = Math.PI / 180;
    const cands = [
      { c: 0, span: 360 }, { c: 0, span: 220 },
      c.x < W / 2 ? { c: 90, span: 210 } : { c: 270, span: 210 },
      c.x < W / 2 ? { c: 270, span: 210 } : { c: 90, span: 210 },
      { c: 180, span: 220 },
    ];
    let best = null;
    for (const cd of cands) {
      const full = cd.span >= 360;
      const step = (full ? 360 / n : cd.span / (n - 1)) * deg;
      const R = Math.max(R0, btnGap / (2 * Math.sin(step / 2)));
      const start = full ? -90 * deg - step * 2 : (cd.c - cd.span / 2) * deg;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = start + step * i;
        pts.push({ x: Math.round(Math.sin(a) * R), y: Math.round(-Math.cos(a) * R) });
      }
      let over = 0;
      for (const p of pts) {
        const ax = c.x + p.x, ay = c.y + p.y;
        over += Math.max(0, m - ax) + Math.max(0, ax - (W - m)) + Math.max(0, m - ay) + Math.max(0, ay - (H - m));
      }
      const cand = { pts, over, R, cx: c.x, cy: c.y };
      if (over === 0) { best = cand; break; }
      if (!best || over < best.over) best = cand;
    }
    if (best.over > 0) {
      // shift the whole ring back inside
      const xs = best.pts.map(p => best.cx + p.x), ys = best.pts.map(p => best.cy + p.y);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      if (minX < m) best.cx += m - minX; else if (maxX > W - m) best.cx -= maxX - (W - m);
      if (minY < m) best.cy += m - minY; else if (maxY > H - m) best.cy -= maxY - (H - m);
    }
    this.shift = { x: best.cx - c.x, y: best.cy - c.y };
    return best;
  }

  focus(i, kb = true) {
    this.btns.forEach((b, j) => b.classList.toggle('is-focus', j === i && kb));
    if (i !== this.fi) this.app.snd('ui.hover');
    this.fi = i;
    const b = this.btns[i];
    if (b) { if (kb) b.focus({ preventScroll: true }); this.app.tip.showFor(b); }
  }

  activate(i) {
    const b = this.btns[i]; if (!b) return;
    const it = b._item;
    if (it.disabled) { this.app.snd('ui.error'); b.classList.remove('mui-shake'); void b.offsetWidth; b.classList.add('mui-shake'); return; }
    this.app.snd('ui.click');
    this.app.act(it.id, null, { from: 'ring', rect: b.getBoundingClientRect() });
  }

  onKey(e) {
    const k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowDown' || (k === 'Tab' && !e.shiftKey)) { this.focus(rovingFocus(this.btns, this.fi < 0 ? -1 : this.fi, 1)); return true; }
    if (k === 'ArrowLeft' || k === 'ArrowUp' || (k === 'Tab' && e.shiftKey)) { this.focus(rovingFocus(this.btns, this.fi < 0 ? 0 : this.fi, -1)); return true; }
    if ((k === 'Enter' || k === ' ') && this.fi >= 0) { this.activate(this.fi); return true; }
    if (/^[1-9]$/.test(k)) { const i = +k - 1; if (this.btns[i]) { this.focus(i); this.activate(i); } return true; }
    return false;
  }

  update(s) {
    if (!this.isOpen) return;
    // follow the pet if he shuffles a bit while the ring is open
    const x = s.pet.bounds.x + s.pet.bounds.w / 2 + this.shift.x, y = s.pet.bounds.y + s.pet.bounds.h * 0.5 + this.shift.y;
    if (Math.abs(x - this.pos.x) > 0.5 || Math.abs(y - this.pos.y) > 0.5) {
      this.pos = { x, y };
      this.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
  }

  close(silent) {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.app.popModal(this);
    this.app.tip.hide();
    const old = this.btns; this.btns = [];
    if (silent || this.app.reduceMotion) { this.el.innerHTML = ''; return; }
    old.forEach(b => { b.classList.remove('mui-ring-in'); b.style.animationDelay = '0ms'; b.classList.add('mui-ring-out'); });
    setTimeout(() => { if (!this.isOpen) this.el.innerHTML = ''; }, 150);
  }
}

// ------------------------------------------------------------------------------------------------ picker
export class Picker {
  constructor(app) {
    this.app = app; this.isOpen = false; this.kind = 'menu';
    this.el = null; this.cards = []; this.fi = -1;
  }

  openFood() {
    const { FOODS } = this.app.catalog;
    const items = FOODS.map(f => ({
      id: f.id, label: f.name, sub: f.desc, food: f,
      cls: f.favourite ? 'fav' : f.taste === 'hate' ? 'hate' : '',
      node: () => {
        const wrap = h('div', { class: 'lcd-col', style: 'align-items:center;gap:3px' });
        wrap.append(itemCanvas(this.app.drawItem, f.id, 16, 14, 2.5));
        const hearts = h('div', { class: 'heart-row' });
        const n = TASTE[f.taste] ?? 1;
        if (n === 0) hearts.append(h('span', { style: 'color:#3FAF85' }, T('×', 1.5)));
        for (let i = 0; i < n; i++) hearts.append(h('span', { style: 'color:#FF6B5A' }, T('♥', 1.5)));
        wrap.append(hearts);
        return wrap;
      },
    }));
    this.open({ title: '投喂', icon: 'feed', items, cols: 4, onPick: it => this.app.act('feed', it.id) });
  }
  openPlay() {
    const pat = { id: 'pat', icon: 'heart', label: '摸摸头', sub: '“我又不是小狗。”……但他没躲。' };
    const call = { id: 'call', icon: 'face_happy', label: '过来！', sub: '叫他走到你的鼠标旁边' };
    this.open({ title: '陪我玩', icon: 'play', items: PLAY_MODES.concat([pat, call]), cols: 4,
      onPick: it => it.id === 'pat' || it.id === 'call' ? this.app.act(it.id) : this.app.act('play', it.id) });
  }
  openLove() {
    const items = LOVE.map(it => it.item ? { ...it, node: () => itemCanvas(this.app.drawItem, it.item, 16, 14, 2.5) } : it);
    this.open({ title: '亲密互动', icon: 'heart', items, cols: 5, onPick: it => this.app.act('love', it.id) });
  }
  openTricks() { this.openLove(); }
  // things you make / give him (and a date)
  openForHim() {
    const items = HER_GIFTS.map(x => ({ id: x.id, item: x.item, label: x.verb === '帮他' ? x.name : x.verb + '·' + x.name, sub: x.sub }))
      .concat([{ id: 'date', item: 'ticket', label: '约会', sub: '把今晚的时间留给他。' }])
      .map(it => ({ ...it, node: () => itemCanvas(this.app.drawItem, it.item, 16, 14, 2.5) }));
    this.open({ title: '为他做', icon: 'heart', items, cols: 4, onPick: it => it.id === 'date' ? this.app.act('date') : this.app.act('give', it.id) });
  }
  // where he is: he decides by the time of day, or you pick (unlocked as you get closer)
  openScene() {
    const st = this.app.state.inner || {}, mode = st.sceneMode || 'auto';
    const lock = '……再熟悉一点，他才会带你去。';
    const mk = (id, item, label, sub, ok = true) => ({ id, item, label: (ok ? label : '？？？') + (mode === id ? '（现在）' : ''), sub: ok ? sub : lock, disabled: !ok, cls: ok ? '' : 'locked',
      node: () => itemCanvas(this.app.drawItem, item, 16, 14, 2.5, ok ? {} : { silhouette: 'rgba(47,74,58,.35)' }) });
    const items = [
      mk('auto', 'watch', '他决定', '跟着时间：白天在办公室，晚上回家。'),
      mk('office', 'doc', '办公室', '他工作的地方。文件、电脑、一摞书。'),
      mk('home', 'pillow', '他家', '最真实的他。', !!st.home),
    ];
    this.open({ title: '去哪里', icon: 'door', items, cols: 3, onPick: it => this.app.act('scene', it.id) });
  }
  openFocusControls() {
    const p = this.app.state.pomodoro;
    const items = [
      p.paused ? { id: 'resume', icon: 'resume', label: '继续', sub: '回来了？好，开始。' } : { id: 'pause', icon: 'pause', label: '暂停', sub: '先停一下计时' },
      { id: 'skip', icon: 'skip', label: p.phase === 'focus' ? '直接休息' : '跳过休息', sub: '进入下一阶段' },
      { id: 'stop', icon: 'stop', label: '结束', sub: '结束这次番茄钟' },
    ];
    this.open({ title: p.phase === 'focus' ? '专注中……' : '休息时间', icon: 'focus', items, cols: 3, onPick: it => this.app.act('focus.' + it.id) });
  }

  open({ title, icon, items, cols = 4, onPick }) {
    const app = this.app;
    this.close(true);
    this.isOpen = true; app.pushModal(this);
    this.onPick = onPick; this.items = items;
    const grid = h('div', { class: 'mui-grid', style: `grid-template-columns: repeat(${cols}, 64px)` });
    this.cards = items.map((it, i) => {
      const content = it.node ? it.node() : I(it.icon, 3);
      const c = btn(content, { cls: 'mui-card ' + (it.cls || ''), label: it.label });
      c.addEventListener('click', e => { e.stopPropagation(); this.pick(i); });
      c.addEventListener('mouseenter', () => this.focus(i, false));
      c.addEventListener('focus', () => this.focus(i, false));
      grid.append(c);
      return c;
    });
    this.cols = cols;
    const back = btn(I('back', 2), { cls: 'icon tiny', label: '返回', onClick: e => { e.stopPropagation(); this.back(); } });
    const x = btn(I('close', 1.5), { cls: 'icon tiny', label: '关闭', onClick: e => { e.stopPropagation(); app.closeAll(); } });
    this.nameEl = T(' ', 2); this.subEl = T(' ', 1.5); this.statEl = h('div', { class: 'lcd-row', style: 'gap:6px;flex-wrap:wrap;min-height:12px' });
    const foot = h('div', { class: 'lcd-col', style: 'gap:5px;margin-top:12px;min-height:44px' }, this.nameEl, h('div', { style: 'color:#7A7090' }, this.subEl), this.statEl);
    this.el = h('div', { class: 'mui-box mui-panel mui-picker mui-hit mui-pop', role: 'menu', 'aria-label': title },
      h('div', { class: 'mui-title' }, back, I(icon, 2), T(title, 2), h('span', { class: 'mui-x' }, x)),
      grid, foot);
    app.layers.menus.append(this.el);
    // place above the pet (or wherever fits)
    const w = this.el.offsetWidth, ht = this.el.offsetHeight;
    const b = app.state.pet.bounds;
    const p = placeNear(b, w, ht, ['top', 'right', 'left', 'bottom'], 16);
    this.el.style.left = p.x + 'px'; this.el.style.top = p.y + 'px';
    this.el.style.setProperty('--ox', clamp(b.x + b.w / 2 - p.x, 0, w) + 'px');
    this.el.style.setProperty('--oy', p.side === 'top' ? '100%' : p.side === 'bottom' ? '0%' : '50%');
    this.focus(0, false);
    app.snd('ui.open');
  }

  focus(i, kb = true) {
    if (i < 0 || !this.cards[i]) return;
    if (i !== this.fi) this.app.snd('ui.hover');
    this.fi = i;
    this.cards.forEach((c, j) => c.classList.toggle('is-focus', j === i && kb));
    if (kb) this.cards[i].focus({ preventScroll: true });
    const it = this.items[i];
    setPtext(this.nameEl, it.label, { size: 2 });
    setPtext(this.subEl, it.sub || ' ', { size: 1.5, maxW: this.el ? Math.max(200, this.el.offsetWidth - 30) : 260 });
    this.statEl.innerHTML = '';
    if (it.food) {
      for (const k of ['hunger', 'fun', 'energy', 'affection']) {
        const v = it.food[k]; if (!v) continue;
        this.statEl.append(h('span', { style: `color:${v > 0 ? '#3FAF85' : '#D94A3D'}` }, T(`${STAT_LBL[k]} ${v > 0 ? '+' : ''}${v}`, 1.5)));
      }
      if (it.food.favourite) this.statEl.append(h('span', { style: 'color:#E39B21' }, T('★ 他的最爱', 1.5)));
      if (it.food.taste === 'hate') this.statEl.append(h('span', { style: 'color:#D94A3D' }, T('会被他没收', 1.5)));
    }
  }

  pick(i) {
    const it = this.items[i]; if (!it || it.disabled) return;
    this.app.snd('ui.select');
    const fn = this.onPick;
    this.app.closeAll(true);
    fn?.(it);
  }

  back() { this.app.snd('ui.back'); this.close(true); this.app.ring.open({ keyboard: false }); }

  onKey(e) {
    const k = e.key, n = this.cards.length, c = this.cols;
    if (k === 'ArrowRight') { this.focus((this.fi + 1) % n); return true; }
    if (k === 'ArrowLeft') { this.focus((this.fi - 1 + n) % n); return true; }
    if (k === 'ArrowDown') { this.focus(Math.min(n - 1, this.fi + c)); return true; }
    if (k === 'ArrowUp') { this.focus(Math.max(0, this.fi - c)); return true; }
    if (k === 'Enter' || k === ' ') { this.pick(this.fi); return true; }
    if (k === 'Backspace') { this.back(); return true; }
    if (/^[1-9]$/.test(k) && this.cards[+k - 1]) { this.pick(+k - 1); return true; }
    return false;
  }
  escape() { this.back(); }

  close(silent) {
    if (!this.isOpen) return;
    this.isOpen = false; this.app.popModal(this);
    const el = this.el; this.el = null;
    if (!el) return;
    if (silent || this.app.reduceMotion) el.remove();
    else { el.classList.remove('mui-pop'); el.classList.add('mui-out'); setTimeout(() => el.remove(), 150); }
  }
}

// ------------------------------------------------------------------------------------------------ context menu
// layout rect of a row, unaffected by the pop-in transform still running on its menu
const rowRect = (menu, row) => ({ x: menu.offsetLeft + row.offsetLeft, y: menu.offsetTop + row.offsetTop, w: row.offsetWidth, h: row.offsetHeight });
export class ContextMenu {
  constructor(app) { this.app = app; this.isOpen = false; this.kind = 'menu'; this.levels = []; }

  model(s) {
    const { FOODS } = this.app.catalog;
    const ph = s.pomodoro.phase;
    const focus = ph === 'idle'
      ? [{ id: 'focus', icon: 'focus', label: '开始专注…' }]
      : [
          s.pomodoro.paused ? { id: 'focus.resume', icon: 'resume', label: '继续专注' } : { id: 'focus.pause', icon: 'pause', label: '暂停专注' },
          { id: 'focus.skip', icon: 'skip', label: ph === 'focus' ? '直接休息' : '跳过休息' },
          { id: 'focus.stop', icon: 'stop', label: '结束专注' },
        ];
    return [
      { id: 'talk', icon: 'bubble', label: '聊天' },
      { id: 'love', icon: 'heart', label: '亲密互动', sub: LOVE.map(m => ({ id: 'love:' + m.id, food: m.item, icon: m.icon, label: m.label })) },
      { id: 'forhim', icon: 'cookie', label: '为他做', sub: HER_GIFTS.map(x => ({ id: 'give:' + x.id, food: x.item, label: x.name })).concat([{ id: 'date', food: 'ticket', label: '约会' }]) },
      { id: 'scene', icon: 'door', label: '去哪里', sub: [['auto', '他决定'], ['office', '办公室'], ['home', '他家']].map(([id, label]) => ({ id: 'scene:' + id, icon: 'door', label, disabled: id === 'home' && !s.inner?.home })) },
      { id: 'feed', icon: 'feed', label: '投喂', sub: FOODS.map(f => ({ id: 'feed:' + f.id, food: f.id, label: f.name, hint: f.favourite ? '★' : f.taste === 'hate' ? '×' : '' })) },
      { id: 'play', icon: 'play', label: '陪我玩', sub: PLAY_MODES.map(m => ({ id: 'play:' + m.id, icon: m.icon, label: m.label })) },
      { id: 'pat', icon: 'heart', label: '摸摸头' },
      { id: 'call', icon: 'cursor', label: '过来' },
      { id: 'stay', icon: 'pin', label: s.pet.staying ? '随便走走' : '在这里等我' },
      { id: 'sleep', icon: s.pet.asleep ? 'wake' : 'sleep', label: s.pet.asleep ? '叫醒他' : '去睡觉' },
      '-',
      ...focus,
      { id: 'clean', icon: 'clean', label: '清空回收站', hint: s.bin.count ? String(s.bin.count) : '', disabled: !s.bin.available || s.bin.busy },
      { id: 'gifts', icon: 'star', label: '他记得' },
      { id: 'gacha', icon: 'gacha', label: '扭蛋机', hint: `${s.progress.coins}币` },
      ...((s.characters || []).length > 1 ? [{ id: 'char', icon: 'face_happy', label: '换角色', sub: s.characters.map(c => ({ id: 'char:' + c.id, icon: 'face_happy', label: c.name, hint: c.id === s.character ? '★' : '' })) }] : []),
      { id: 'wardrobe', icon: 'wardrobe', label: '衣柜' },
      { id: 'status', icon: 'device', label: '状态' },
      { id: 'settings', icon: 'gear', label: '设置' },
      '-',
      { id: 'hide', icon: 'eye', label: `隐藏 ${s.name}` },
      { id: 'quit', icon: 'door', label: '退出', danger: true },
    ];
  }

  open(info) {
    const app = this.app;
    this.close(true);
    this.isOpen = true; app.pushModal(this);
    const x = info?.x ?? app.state.pet.x, y = info?.y ?? app.state.pet.bounds.y;
    this.levels = [];
    this.openLevel(this.model(app.state), { x, y, w: 0, h: 0 }, 0, true);
    app.snd('ui.open');
  }

  openLevel(items, at, depth, isPoint) {
    // drop deeper levels
    while (this.levels.length > depth) this.levels.pop().el.remove();
    const el = h('div', { class: 'mui-box mui-menu mui-hit mui-menu-in', role: 'menu' });
    const rows = [];
    items.forEach(it => {
      if (it === '-') { el.append(h('div', { class: 'mui-msep' })); return; }
      const icon = it.food ? itemCanvas(this.app.drawItem, it.food, 14, 12, 1.5) : I(it.icon || 'star', 1.5);
      const row = h('div', { class: 'mui-mi' + (it.danger ? ' danger' : '') + (it.disabled ? ' is-disabled' : '') + (it.note ? ' note' : ''), role: it.note ? 'note' : 'menuitem', tabindex: '-1',
        'data-tip': it.tip || null, 'data-tip-sub': it.tipSub || null },
        h('span', { style: 'width:24px;display:flex;justify-content:center' }, icon), h('span', { class: 'grow' }, T(it.label, 1.5)),
        it.hint ? h('span', { class: 'hint' }, T(it.hint, 1.5)) : null,
        it.sub ? h('span', { class: 'arrow' }, T('▶', 1.5)) : null);
      row._item = it;
      row.addEventListener('mouseenter', () => this.focusRow(depth, rows.indexOf(row), false, true));
      row.addEventListener('click', e => { e.stopPropagation(); this.activate(depth, rows.indexOf(row)); });
      rows.push(row); el.append(row);
    });
    this.app.layers.menus.append(el);
    const w = el.offsetWidth, ht = el.offsetHeight, W = vw(), H = vh(), m = 8;
    let x, y, ox = '0', oy = '0';
    if (isPoint) {
      x = at.x + 4; y = at.y + 4;
      if (x + w > W - m) { x = at.x - w - 4; ox = '100%'; }
      if (y + ht > H - m) { y = at.y - ht - 4; oy = '100%'; }
    } else {
      x = at.x + at.w + 4; y = at.y - 6;
      if (x + w > W - m) { x = at.x - w - 4; ox = '100%'; }
      if (y + ht > H - m) y = H - m - ht;
    }
    x = clamp(x, m, W - m - w); y = clamp(y, m, H - m - ht);
    el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px';
    el.style.setProperty('--ox', ox); el.style.setProperty('--oy', oy);
    this.levels[depth] = { el, rows, fi: -1 };
    return this.levels[depth];
  }

  focusRow(depth, i, kb = true, hover = false) {
    const L = this.levels[depth]; if (!L || i < 0) return;
    if (L.fi !== i) this.app.snd('ui.hover');
    L.fi = i;
    L.rows.forEach((r, j) => r.classList.toggle('is-focus', j === i));
    this.cur = depth;
    const it = L.rows[i]._item;
    clearTimeout(this._subT);
    if (it.sub && !it.disabled) {
      const open = () => { this.openLevel(it.sub, rowRect(L.el, L.rows[i]), depth + 1, false); this.cur = depth; };
      if (hover) this._subT = setTimeout(open, 120); else if (!kb) open();
    } else if (hover) {
      this._subT = setTimeout(() => { while (this.levels.length > depth + 1) this.levels.pop().el.remove(); }, 160);
    }
  }

  activate(depth, i) {
    const L = this.levels[depth]; const row = L?.rows[i]; if (!row) return;
    const it = row._item;
    if (it.note) return;
    if (it.disabled) { this.app.snd('ui.error'); return; }
    if (it.sub) {
      const lv = this.openLevel(it.sub, rowRect(L.el, row), depth + 1, false);
      this.cur = depth + 1; this.focusRow(depth + 1, 0);
      return lv;
    }
    this.app.snd('ui.select');
    const [id, arg] = it.id.split(':');
    this.app.closeAll(true);
    this.app.act(id, arg ?? null, { from: 'menu' });
  }

  onKey(e) {
    const d = this.cur ?? 0, L = this.levels[d]; if (!L) return false;
    const k = e.key;
    if (k === 'ArrowDown') { this.focusRow(d, rovingFocus(L.rows, L.fi, 1)); return true; }
    if (k === 'ArrowUp') { this.focusRow(d, rovingFocus(L.rows, L.fi < 0 ? 0 : L.fi, -1)); return true; }
    if (k === 'ArrowRight') { const it = L.rows[L.fi]?._item; if (it?.sub) this.activate(d, L.fi); return true; }
    if (k === 'ArrowLeft') { if (d > 0) { this.levels.pop().el.remove(); this.cur = d - 1; this.app.snd('ui.back'); } return true; }
    if (k === 'Enter' || k === ' ') { if (L.fi >= 0) this.activate(d, L.fi); return true; }
    return false;
  }
  escape() {
    if (this.levels.length > 1) { this.levels.pop().el.remove(); this.cur = this.levels.length - 1; this.app.snd('ui.back'); }
    else this.app.closeAll();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false; this.app.popModal(this);
    clearTimeout(this._subT);
    this.levels.forEach(l => l.el.remove()); this.levels = [];
  }
}
