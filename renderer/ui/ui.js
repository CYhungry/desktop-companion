// Cookie UI — orchestrator. Public API per CONTRACTS.md §3 (see renderer/ui/README.md for extras).
//
//   new UI({ root, dispatch, sfx, catalog, drawItem })
//   update(state, dt) · onPetClick(info) · onPetContext(info) · onEvent(name, data)
//   say(text, opts) · toast(text, opts) · confirm(opts) · isOverUI(x, y) · busy
//
// Layers (bottom -> top): bubbles · hud · scrim · panels · menus · dialogs · fx · toasts · tip
import { injectStyles } from './styles.js';
import * as CATALOG from '../shared/catalog.js';
import { h, T, I, clamp, vw, vh, itemCanvas, UIMODE } from './util.js';
import { ICONS, NEED_ICON, scheduleIcon, iconEl } from './icons.js';
import { setPtext } from './font.js';
import { ActionRing, Picker, ContextMenu } from './menus.js';
import { Bubbles } from './bubbles.js';
import { Dialogs, Toasts, Fx } from './dialogs.js';
import { Pomodoro } from './pomodoro.js';
import { Device } from './device.js';
import { Gacha } from './gacha.js';
import { Talk, GiftCard } from './talk.js';

const DEF = {
  name: 'Cookie', now: Date.now(),
  pet: { x: 200, y: 400, facing: 1, visible: true, activity: 'idle', activityLabel: '在你身边待着', emotion: 'neutral', mood: 70, asleep: false, staying: false, bounds: { x: 155, y: 280, w: 90, h: 120 }, anchors: { head: { x: 200, y: 316 }, top: { x: 200, y: 274 } } },
  needs: { hunger: 80, energy: 80, fun: 80, affection: 100 },
  romance: { received: [], hugs: 0, offering: false },
  schedule: { current: null, next: null, blocks: [] },
  pomodoro: { phase: 'idle', paused: false, remainingMs: 0, totalMs: 1, round: 1, rounds: 4, label: '', completedToday: 0, focusMinToday: 0, defaults: { focusMin: 25, breakMin: 5, longBreakMin: 15, rounds: 4 } },
  bin: { count: 0, bytes: 0, available: true, busy: false },
  progress: { level: 1, xp: 0, xpNext: 100, coins: 0, streakDays: 0, daysTogether: 1, pomodorosTotal: 0, fedTotal: 0 },
  wardrobe: { owned: [], equipped: { hat: null, face: null, back: null, top: 'suit', bottom: 'slacks' } },
  gacha: { cost: 3, last: null },
  settings: { volume: 0.6, muted: false, size: 'XS', quietFocus: true, perchOnWindows: true, wanderRange: 'screen', startWithWindows: false, hideInFullscreen: true, speechFrequency: 'normal', reduceMotion: false },
  ui: { menuAllowed: true },
  bond: { love: 100, fear: 0, stance: 'adoring', label: '满格偏爱' },
  inner: { hints: [], home: false, sceneMode: 'auto', fromHer: [], dates: 0 },
};
function withDefaults(s) {
  const o = { ...DEF, ...s };
  for (const k of ['pet', 'needs', 'schedule', 'pomodoro', 'bin', 'progress', 'wardrobe', 'gacha', 'settings', 'ui', 'bond', 'romance', 'inner']) o[k] = s?.[k] ? { ...DEF[k], ...s[k] } : DEF[k];
  if (!o.pet.bounds) o.pet.bounds = DEF.pet.bounds;
  if (!o.pet.anchors) o.pet.anchors = { top: { x: o.pet.bounds.x + o.pet.bounds.w / 2, y: o.pet.bounds.y - 4 }, head: { x: o.pet.bounds.x + o.pet.bounds.w / 2, y: o.pet.bounds.y + o.pet.bounds.h * 0.3 } };
  if (!o.wardrobe.equipped) o.wardrobe.equipped = DEF.wardrobe.equipped;
  return o;
}

const NEED_MSG = { hunger: '饿了（他不会说，但你看得出来）', energy: '有点累了', fun: '想你陪他一会儿', affection: '想你了' };

// ------------------------------------------------------------------------------------------------ tooltip
class Tooltip {
  constructor(app) {
    this.app = app;
    this.el = h('div', { class: 'mui-tip', role: 'tooltip' });
    app.layers.tip.append(this.el);
    this.cur = null;
  }
  showFor(target) {
    const t = target?.dataset?.tip;
    if (!t) return this.hide();
    this.cur = target;
    const sub = target.dataset.tipSub;
    const key = t + '|' + (sub || '');
    if (this.key !== key) {
      this.key = key;
      this.el.replaceChildren(T(t, 2), sub ? h('span', { class: 'dim' }, T(sub, { size: 1.5, maxW: 240 })) : '');
    }
    const r = target.getBoundingClientRect();
    const w = this.el.offsetWidth, ht = this.el.offsetHeight;
    let y = r.top - ht - 12;
    if (y < 8) y = r.bottom + 12;
    const x = clamp(r.left + r.width / 2 - w / 2, 8, vw() - 8 - w);
    this.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(clamp(y, 8, vh() - ht - 8))}px)`;
    this.el.classList.add('on');
  }
  hide() { this.cur = null; this.el.classList.remove('on'); }
}

// ------------------------------------------------------------------------------------------------ UI
export class UI {
  constructor({ root, dispatch, sfx, catalog, drawItem } = {}) {
    injectStyles();
    this.root = root || document.getElementById('ui') || document.body.appendChild(document.createElement('div'));
    this.root.classList.add('mui-root');
    this.root.replaceChildren();
    this._dispatch = dispatch;
    this.sfx = sfx || null;
    this.catalog = { ...CATALOG, ...(catalog || {}) };
    this.drawItem = drawItem;
    this.state = withDefaults({});
    this._stack = [];
    this._hitDirty = true; this._rects = [];
    this._lastToast = {};
    const L = n => { const el = h('div', { class: 'mui-layer mui-l-' + n }); this.root.append(el); return el; };
    this.layers = {};
    this.layers.bubbles = L('bubbles');
    this.layers.hud = L('hud');
    this.scrim = h('div', { class: 'mui-scrim', 'aria-hidden': 'true' });
    this.root.append(this.scrim);
    for (const n of ['panels', 'menus', 'dialogs', 'fx', 'toasts', 'tip']) this.layers[n] = L(n);
    this.scrim.addEventListener('mousedown', e => { e.preventDefault(); this.closeAll(); });
    this.scrim.addEventListener('contextmenu', e => { e.preventDefault(); this.closeAll(); });

    this.tip = new Tooltip(this);
    this.bubbles = new Bubbles(this);
    this.ring = new ActionRing(this);
    this.picker = new Picker(this);
    this.menu = new ContextMenu(this);
    this.dialogs = new Dialogs(this);
    this.toasts = new Toasts(this);
    this.fx = new Fx(this);
    this.pomo = new Pomodoro(this);
    this.device = new Device(this);
    this.gacha = new Gacha(this);
    this.talk = new Talk(this);
    this.giftCard = new GiftCard(this);

    // tooltips by delegation, sfx unlock on first interaction, no native context menu over UI
    this.root.addEventListener('mouseover', e => {
      const t = e.target.closest?.('[data-tip]');
      if (t && t !== this.tip.cur && this.root.contains(t)) {
        clearTimeout(this._tipT);
        this._tipT = setTimeout(() => this.tip.showFor(t), this.tip.cur ? 0 : 140);
      }
    });
    this.root.addEventListener('mouseout', e => {
      const t = e.target.closest?.('[data-tip]');
      if (t && !t.contains(e.relatedTarget)) { clearTimeout(this._tipT); if (this.tip.cur === t) this.tip.hide(); }
    });
    this.root.addEventListener('pointerdown', () => this.sfx?.unlock?.(), true);
    this.root.addEventListener('contextmenu', e => { if (e.target !== this.scrim) e.preventDefault(); });
    this._onKey = this._onKey.bind(this);
    document.addEventListener('keydown', this._onKey, true);
    this._onResize = () => { this.closeAll(true); this.markHit(); };
    window.addEventListener('resize', this._onResize);
    // The overlay is click-through outside the pet/UI, so a click "outside" lands on another app and we only see blur.
    // Close transient menus then; persistent panels (device, focus sheet, gacha) and dialogs stay open.
    this._onBlur = () => { if (this.menuOpen) this.closeMenu(); };
    window.addEventListener('blur', this._onBlur);
  }

  // ---------------------------------------------------------------- plumbing
  dispatch(cmd, payload) { try { this._dispatch?.(cmd, payload); } catch (e) { console.error('[ui] dispatch failed', cmd, e); } }
  snd(name, opts) { try { this.sfx?.play?.(name, opts); } catch {} }
  get reduceMotion() { return !!this.state.settings.reduceMotion; }
  get menuOpen() { return this._stack.some(c => c.kind === 'menu'); }
  markHit() { this._hitDirty = true; }

  pushModal(c) {
    for (const o of this._stack.slice()) if (o !== c && o.kind === c.kind) o.close(true);
    if (c.kind === 'panel') for (const o of this._stack.slice()) if (o.kind === 'menu') o.close(true);
    if (!this._stack.includes(c)) this._stack.push(c);
    this._syncScrim();
  }
  popModal(c) { this._stack = this._stack.filter(x => x !== c); this._syncScrim(); }
  _syncScrim() {
    const on = this._stack.length > 0;
    this.scrim.classList.toggle('on', on);
    this.root.classList.toggle('mui-busy', on);
    this.markHit();
  }

  closeAll(silent) {
    const had = this._stack.length;
    for (const c of this._stack.slice().reverse()) c.close(true);
    this._stack = []; this._syncScrim();
    this.tip.hide();
    if (had && !silent) this.snd('ui.close');
  }

  iconFor(name, size = 2) {
    if (ICONS[name]) return iconEl(name, size);
    const id = String(name).replace(/^food:/, '');
    if (this.drawItem) return itemCanvas(this.drawItem, id, 14, 12, size);
    return iconEl('info', size);
  }

  _onKey(e) {
    if (this.dialogs.isOpen) { if (this.dialogs.onKey(e)) { e.preventDefault(); e.stopPropagation(); } return; }
    const top = this._stack[this._stack.length - 1];
    if (!top) return;
    const inInput = e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA';
    if (e.key === 'Escape') {
      if (top.escape) top.escape(); else { this.snd('ui.close'); top.close(); }
      e.preventDefault(); e.stopPropagation(); return;
    }
    if (inInput && e.key !== 'Enter') return;
    if (top.onKey?.(e)) { e.preventDefault(); e.stopPropagation(); }
  }

  // ---------------------------------------------------------------- actions (shared by ring, menu, HUD, device)
  act(id, arg = null, meta = {}) {
    const s = this.state, d = (c, p) => this.dispatch(c, p);
    const head = s.pet.anchors?.head || { x: s.pet.x, y: s.pet.bounds.y + 20 };
    switch (id) {
      case 'feed': if (!arg) return this.picker.openFood(); this.closeAll(true); d('feed', { food: arg }); return;
      case 'play': if (!arg) return this.picker.openPlay(); this.closeAll(true); d('play', { game: arg }); return;
      case 'trick': case 'tricks': if (!arg) return this.picker.openTricks(); this.closeAll(true); d('trick', { name: arg }); return;
      case 'pat': case 'pet': this.closeAll(true); d('pet'); this.fx.hearts(head.x, head.y - 10, 3); return;
      case 'call': this.closeAll(true); d('call'); return;
      case 'talk': this.closeAll(true); return this.talk.open();
      case 'love': if (!arg) return this.picker.openLove(); this.closeAll(true); d('romance', { what: arg }); return;
      case 'forhim': this.closeAll(true); return this.picker.openForHim();
      case 'give': if (!arg) return this.picker.openForHim(); this.closeAll(true); d('give', { id: arg }); return;
      case 'date': this.closeAll(true); d('date'); return;
      case 'scene':
        if (!arg) { this.closeAll(true); return this.picker.openScene(); }
        this.closeAll(true); d('scene', { place: arg, dish: meta?.dish || null });
        if (arg === 'auto') this.toast(`${s.name} 会按自己的时间安排。`, { icon: 'clock', sound: 'ui.toggle' });
        return;
      case 'gift': case 'hug': case 'cook': case 'sky': case 'praise': case 'hand':
        this.closeAll(true); d('romance', { what: id }); return;
      case 'gifts': this.closeAll(true); return this.device.open('gifts');
      case 'char':
        if (!arg) return;
        this.closeAll(true);
        if (arg !== s.character) { d('character', { id: arg }); this.toast(`${s.characters.find(c => c.id === arg)?.name || ''} 来了。`, { icon: 'face_happy', kind: 'good' }); }
        return;
      case 'stay': this.closeAll(true); d('stay', { on: !s.pet.staying }); this.toast(s.pet.staying ? `${s.name} 可以随便走走了。` : `${s.name} 会在这里等你。`, { icon: 'pin', sound: 'ui.toggle' }); return;
      case 'sleep': this.closeAll(true); d(s.pet.asleep ? 'wake' : 'sleep'); return;
      case 'wake': this.closeAll(true); d('wake'); return;
      case 'focus': this.closeAll(true); return this.pomo.open();
      case 'focus.pause': case 'focus.resume': case 'focus.skip':
        this.closeAll(true); d('pomodoro.' + id.slice(6)); this.snd('ui.click'); return;
      case 'focus.stop': {
        this.closeAll(true);
        const p = s.pomodoro;
        const elapsed = (p.totalMs || 0) - (p.remainingMs || 0);
        const go = () => { this.pomo._stopping = true; d('pomodoro.stop'); };
        if (p.phase === 'focus' && elapsed > 60000) {
          this.confirm({ title: '停止专注？', text: `这一轮不算数哦。${s.name} 会合上文件。`, ok: '停止', cancel: '继续', icon: 'focus', danger: false }).then(ok => ok && go());
        } else go();
        return;
      }
      case 'clean': {
        this.closeAll(true);
        if (!s.bin.available) return this.toast('找不到回收站。', { kind: 'warn', icon: 'clean' });
        if (s.bin.busy) return this.toast(`${s.name} 已经在处理了。`, { icon: 'clean' });
        if (!s.bin.count) return this.toast('回收站已经是空的了。', { kind: 'good', icon: 'clean' });
        d('bin.clean'); return;
      }
      case 'gacha': this.closeAll(true); return this.gacha.open();
      case 'wardrobe': this.closeAll(true); return this.device.open('closet');
      case 'status': this.closeAll(true); return this.device.open('stats');
      case 'settings': this.closeAll(true); return this.device.open('setup');
      case 'schedule': this.closeAll(true); return this.device.open('day');
      case 'hide': this.closeAll(true); d('hide'); return;
      case 'show': d('show'); return;
      case 'quit':
        this.closeAll(true);
        this.confirm({ title: '要走了吗？', text: `……${s.name} 会等你回来。`, ok: '拜拜', cancel: '再陪一会儿', icon: 'door', danger: false }).then(ok => ok && d('quit'));
        return;
    }
  }

  // ---------------------------------------------------------------- contract API
  update(state, dt = 1 / 60) {
    if (!state) return;
    if (dt > 5) dt /= 1000;          // tolerate ms
    dt = clamp(+dt || 0, 0, 0.1);
    const s = this.state = withDefaults(state);
    const st = s.settings;
    if (st.reduceMotion !== this._rm) { this._rm = st.reduceMotion; this.root.classList.toggle('mui-rm', !!st.reduceMotion); }
    // 迷你 / 超迷你: compact speech bubble + pomodoro (rebuild the focus HUD so it picks up the new sizes)
    const mini = st.size === 'XS' || st.size === 'XXS';
    if (mini !== UIMODE.mini) {
      UIMODE.mini = mini; this.root.classList.toggle('mui-mini', mini);
      if (this.pomo.hud && !this.pomo.card) { this.pomo.hud.el.remove(); this.pomo.hud = null; this.pomo.hudRect = null; }
      this.markHit();
    }
    if (this.sfx && (st.volume !== this._vol || st.muted !== this._mut)) {
      this._vol = st.volume; this._mut = st.muted;
      this.sfx.setVolume?.(st.volume); this.sfx.setMuted?.(st.muted);
    }
    if (!s.ui.menuAllowed && this.menuOpen) this.closeMenu();
    if (!s.pet.visible && this._stack.length) this.closeAll(true);
    if (this._stack.length) { this._hitDirty = true; this._clampPanels(); }   // ring follows the pet, panels animate/drag/grow
    this.bubbles.update(s, dt);
    this.ring.update(s);
    this.pomo.update(s, dt);
    this.device.update(s);
    this.gacha.update(s, dt);
    this.talk.update(s, dt);
    this.toasts.update(s, dt);
    this.dialogs.update();
    this.fx.update(dt);
  }

  onPetClick(info = {}) {
    this.sfx?.unlock?.();
    if (this.ring.isOpen) { this.ring.close(); this.snd('ui.close'); return; }
    if (this._stack.length) { this.closeAll(); return; }
    if (!this.state.ui.menuAllowed || this.dialogs.isOpen) return;
    this.ring.open(info);
  }

  onPetContext(info = {}) {
    this.sfx?.unlock?.();
    if (!this.state.ui.menuAllowed || this.dialogs.isOpen) return;
    this.closeAll(true);
    this.menu.open(info);
  }

  onEvent(name, data = {}) {
    const s = this.state;
    const quiet = s.settings.quietFocus && s.pomodoro.phase === 'focus';
    const head = s.pet.anchors?.head || { x: s.pet.x, y: s.pet.bounds.y };
    switch (name) {
      case 'pomodoro.done': case 'pomodoro.phase': this.pomo.onEvent(name, data); break;
      case 'gacha.result': this.gacha.onEvent(name, data); break;
      case 'levelup': {
        const lv = data?.level ?? s.progress.level;
        this.toast(`Lv.${lv}！你们又近了一点。`, { kind: 'level', icon: 'star', sound: 'levelup' });
        this.fx.sparkles(head.x, head.y, 12, 60);
        if (!quiet) this.fx.confetti(head.x, head.y - 20, 22);
        break;
      }
      case 'bin.done': {
        const n = data?.count, b = data?.bytes;
        if (data?.ok === false || data?.error) this.toast(`回收站清空失败${data?.error ? '：' + data.error : '。'}`, { kind: 'bad', icon: 'clean' });
        else this.toast(n != null ? `回收站清空了！${n} 个文件${b ? ' · ' + fmtB(b) : ''}` : '回收站清空了！', { kind: 'good', icon: 'clean', sound: 'sparkle' });
        break;
      }
      case 'fed': {
        const m = s.pet.anchors?.mouth || head;
        if (data?.taste === 'love' || data?.favourite) this.fx.hearts(m.x, m.y - 10, data?.favourite ? 4 : 2);
        break;
      }
      case 'needs.low': {
        if (quiet) break;
        const need = data?.need || data?.key;
        if (!need || Date.now() - (this._lastToast['need.' + need] || 0) < 10 * 60e3) break;
        this._lastToast['need.' + need] = Date.now();
        this.toast(`${s.name} ${NEED_MSG[need] || '有点不舒服'}。`, { kind: 'warn', icon: NEED_ICON[need] || 'warn' });
        break;
      }
      case 'schedule.block': {
        if (quiet) break;
        const b = data?.block || data || s.schedule.current;
        if (!b?.label) break;
        this.toast(b.label + (b.from ? ` · ${b.from}` : ''), { icon: scheduleIcon(b), sound: 'notify' });
        break;
      }
      case 'romance.gift': this.closeAll(true); this.giftCard.open(data); break;
      case 'romance.received': this.toast(`你收到了：${data?.name || ''}`, { kind: 'good', icon: 'heart', sound: 'heart' }); break;
      case 'life.note':
        if (data?.retract) this.toast(`${data.from || s.name} 撤回了一条消息`, { icon: 'bubble' });
        else this.toast(`${data?.from || s.name}${data?.left ? ' 留言' : ''}：${data?.text || ''}`, { icon: 'bubble', sound: 'notify' });
        break;
      case 'inner.unlock': this.toast(`解锁了新地方：${data?.name || ''}`, { kind: 'good', icon: 'door', sound: 'sparkle' }); break;
      case 'coins': {
        const r = s.pet.anchors?.top || head;
        this.fx.coins(r.x, r.y, clamp(data?.amount || 1, 1, 5));
        break;
      }
    }
  }

  say(text, opts = {}) { return this.bubbles.say(text, opts); }
  unsay(id) { this.bubbles.unsay(id); }

  toast(text, opts = {}) {
    if (opts.dedupe) {
      if (Date.now() - (this._lastToast[opts.dedupe] || 0) < (opts.dedupeMs || 60e3)) return 0;
      this._lastToast[opts.dedupe] = Date.now();
    }
    return this.toasts.toast(text, opts);
  }

  // first launch: pick a language (each button is written in its own language)
  askLanguage(done) {
    setTimeout(() => this.confirm({ title: 'Language · 语言', text: 'Choose a language · 选择语言', icon: 'bubble', ok: 'English', cancel: '简体中文' })
      .then(en => done(en ? 'en' : 'zh')), 1500);
  }

  confirm(opts = {}) {
    this.closeAll(true);
    return this.dialogs.confirm(opts);
  }

  // True only over real interactive UI (ring buttons, menus, panels, HUD), so the rest of the overlay stays
  // click-through. Rects are measured lazily at most once per update() while anything is open.
  isOverUI(x, y) {
    if (this.dialogs.isOpen || this._dragging) return true;
    if (this._hitDirty) { this._rects = this._measure(); this._hitDirty = false; }
    for (const r of this._rects) if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 10) return true;
    return false;
  }
  // Panels can grow after they were placed (content filled in, reveal card, page switch) -> keep them fully on screen.
  _clampPanels() {
    const m = 10, W = vw(), H = vh();
    for (const el of this.layers.panels.children) {
      if (!el.classList.contains('mui-hit') || el.classList.contains('mui-out') || !el.style.left) continue;
      const w = el.offsetWidth, ht = el.offsetHeight, x = parseFloat(el.style.left), y = parseFloat(el.style.top);
      const nx = Math.round(clamp(x, m, Math.max(m, W - m - w))), ny = Math.round(clamp(y, m, Math.max(m, H - m - ht)));
      if (nx !== x) el.style.left = nx + 'px';
      if (ny !== y) el.style.top = ny + 'px';
    }
  }
  _measure() {
    const out = this.pomo.hitRects().slice();
    if (!this._stack.length) return out;
    for (const layer of [this.layers.menus, this.layers.panels]) {
      for (const el of layer.querySelectorAll('.mui-hit, .mui-btn')) {
        if (el.classList.contains('mui-btn') && el.parentElement?.closest('.mui-hit')) continue; // covered by its panel
        if (el.closest('.mui-out')) continue;                                                     // closing, animating away
        const r = el.getBoundingClientRect();
        if (r.width && r.height) out.push(r);
      }
    }
    return out;
  }

  get busy() { return this._stack.length > 0 || this.dialogs.isOpen; }

  // Core: while a modal confirm is up, make the whole overlay capture the mouse (never for persistent panels).
  get capturesAll() { return this.dialogs.isOpen; }

  // Core: tray / Ctrl+Alt+M. name: 'status'|'focus'|'wardrobe'|'gacha'|'settings'|'feed' (+ 'schedule').
  openPanel(name) {
    this.sfx?.unlock?.();
    if (this.dialogs.isOpen) return;
    const id = { device: 'status', stats: 'status', closet: 'wardrobe', setup: 'settings', day: 'schedule', pomodoro: 'focus', food: 'feed' }[name] || name;
    if (!['status', 'focus', 'wardrobe', 'gacha', 'settings', 'feed', 'schedule', 'play', 'tricks', 'talk', 'love', 'gifts'].includes(id)) return;
    // pickers are 'menu's: start from a clean slate so the tray/hotkey always shows exactly what was asked for
    if (id === 'feed' || id === 'play' || id === 'tricks' || id === 'love') this.closeAll(true);
    this.act(id);
  }

  // Core: called when a drag of Cookie starts. Closes the ring / pickers / context menu only.
  closeMenu() {
    const menus = this._stack.filter(c => c.kind === 'menu');
    if (!menus.length) return;
    for (const c of menus.reverse()) c.close(true);
    this._stack = this._stack.filter(c => !menus.includes(c));
    this._syncScrim();
    this.tip.hide();
  }

  // ---------------------------------------------------------------- extras
  open(what, tab) {
    if (what === 'status' || what === 'device') return this.act(tab === 'setup' ? 'settings' : tab === 'closet' ? 'wardrobe' : tab === 'day' ? 'schedule' : 'status');
    return this.act(what);
  }
  clearBubbles() { this.bubbles.clear(); }
  destroy() {
    document.removeEventListener('keydown', this._onKey, true);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('blur', this._onBlur);
    this.root.replaceChildren();
    this.root.classList.remove('mui-root', 'mui-busy', 'mui-rm');
  }
}

function fmtB(b) { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (b >= 1024 && i < 3) { b /= 1024; i++; } return (i ? b.toFixed(1) : b) + ' ' + u[i]; }

export default UI;
