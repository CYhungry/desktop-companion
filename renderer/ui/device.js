// The status device: an original pocket-console style gadget (cream shell with two lavender star clips
// on top, like the ones in his hair; green LCD, candy tab-keys). Pages: 状态 / 日程 / 礼物 / 衣柜 / 设置.
import { h, T, I, btn, clamp, vw, vh, placeNear, fmtTime, itemCanvas, hm } from './util.js';
import { GIFTS, HER_GIFTS } from '../shared/romance.js';
import { faceFor, NEED_ICON, scheduleIcon } from './icons.js';
import { devPx } from './font.js';

const TABS = [
  { id: 'stats', icon: 'heart', label: '状态', key: '#FF8FA3' },
  { id: 'day', icon: 'clock', label: '日程', key: '#FFC94A' },
  { id: 'gifts', icon: 'star', label: '礼物', key: '#FFB3CF' },
  { id: 'closet', icon: 'wardrobe', label: '衣柜', key: '#6FD3A8' },
  { id: 'setup', icon: 'gear', label: '设置', key: '#7FD8FF' },
];
const NEED_COL = { hunger: '#E06B1F', energy: '#E39B21', fun: '#3E9AD0', affection: '#E0607A' };
const NEED_LBL = { hunger: '饱腹', energy: '精力', fun: '心情', affection: '喜欢你' };
const RAR_COL = { common: '#9A90AE', rare: '#3E9AD0', super: '#E39B21' };
const SLOT_LBL = { top: '上衣', bottom: '裤子', hat: '头饰', face: '脸部', back: '背后' };
const BLOCK_COL = { feed: '#FF9A3C', cookie: '#B07A55', play: '#7FD8FF', book: '#8E7CC3', focus: '#FF6B5A', sleep: '#5E4F94', wake: '#FFC94A', note: '#A8F0CF', clock: '#A9D2A2' };
const SPEECH = [['off', '安静'], ['low', '少'], ['normal', '适中'], ['high', '多']];
const STANCE_FACE = { adoring: 'face_love', friendly: 'face_happy', shy: 'face_cheeky', wary: 'face_sad', scared: 'face_surprised' };
const STANCE_LBL = { adoring: '满格偏爱' };
const STANCE_TIP = { adoring: n => `${n} 最偏爱你。不需要理由，也不会变。` };

// two lavender star clips on top of the device (like the ones in his hair)
const STAR = ['....o....', '...oxo...', '...oxo...', 'oooxXxooo', '.oxXXXxo.', '..oxXxo..', '.oxXoXxo.', '.oxo.oxo.', '.oo...oo.'];
function drawSpikes() {
  const px = devPx(3), dpr = window.devicePixelRatio || 1, gap = 22, SW = 9, H = STAR.length;
  const cv = h('canvas', { class: 'spikes' });
  cv.width = (gap + SW) * px; cv.height = H * px;
  cv.style.width = cv.width / dpr + 'px'; cv.style.height = cv.height / dpr + 'px';
  const c = cv.getContext('2d');
  const COL = { o: '#2B2340', x: '#AE9CF2', X: '#F4F0FF' };
  for (const ox of [0, gap]) STAR.forEach((row, y) => [...row].forEach((ch, x) => { if (COL[ch]) { c.fillStyle = COL[ch]; c.fillRect((ox + x) * px, y * px, px, px); } }));
  return cv;
}

export class Device {
  constructor(app) {
    this.app = app; this.isOpen = false; this.kind = 'panel';
    this.tab = 'stats'; this.el = null; this.sig = ''; this.userPos = null;
  }

  open(tab = this.tab) {
    const app = this.app;
    if (this.isOpen) { this.setTab(tab); return; }
    this.isOpen = true; app.pushModal(this);
    this.tab = tab;
    const s = app.state;
    this.led = h('i', { class: 'led' });
    const x = btn(I('close', 1.5), { cls: 'icon tiny', label: '关闭', onClick: () => { app.snd('ui.close'); this.close(); } });
    const topbar = h('div', { class: 'topbar' }, this.led, h('span', { style: 'color:#BFA88C' }, T('TIME · POCKET', 1.5)), x);
    this.hdIcon = h('span'); this.hdTitle = h('span'); this.hdRight = h('div', { class: 'r' });
    this.body = h('div', { class: 'mui-lcd-body' });
    const lcd = h('div', { class: 'mui-lcd' }, h('div', { class: 'mui-lcd-hd' }, this.hdIcon, this.hdTitle, this.hdRight), this.body);
    const bezel = h('div', { class: 'mui-bezel' }, lcd, h('div', { class: 'cap' }, T('· COLOR LCD ·', 1.5), h('span', { style: 'display:flex;gap:4px' }, h('i', { style: 'width:6px;height:6px;background:#FF6B5A' }), h('i', { style: 'width:6px;height:6px;background:#FFC94A' }), h('i', { style: 'width:6px;height:6px;background:#6FD3A8' }))));
    this.keys = TABS.map(t => {
      const k = h('button', { class: 'mui-key', type: 'button', 'aria-label': t.label }, h('span', { class: 'cap', style: `--c:${t.key}` }, I(t.icon, 1.5)), T(t.label, 1.5));
      k.addEventListener('click', () => { app.snd('ui.toggle'); this.setTab(t.id); });
      k._tab = t.id;
      return k;
    });
    const grille = h('div', { class: 'mui-grille', style: 'display:none' });
    this.el = h('div', { class: 'mui-dev mui-hit mui-pop', role: 'dialog', 'aria-label': `${s.name} 状态` },
      drawSpikes(), topbar, bezel, h('div', { class: 'keys' }, h('div', { class: 'tabkeys' }, this.keys), grille));
    app.layers.panels.append(this.el);
    // drag by the top bar
    topbar.addEventListener('mousedown', e => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const r = this.el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
      const mv = ev => { this.userPos = { x: clamp(ev.clientX - ox, 0, vw() - r.width), y: clamp(ev.clientY - oy, 0, vh() - 40) }; this.el.style.left = this.userPos.x + 'px'; this.el.style.top = this.userPos.y + 'px'; app.markHit(); };
      // while dragging, keep the overlay capturing even if the cursor outruns the device (isOverUI checks this)
      const up = () => { app._dragging = false; removeEventListener('mousemove', mv); removeEventListener('mouseup', up); removeEventListener('blur', up); };
      app._dragging = true;
      addEventListener('mousemove', mv); addEventListener('mouseup', up); addEventListener('blur', up);
    });
    this.render(true);
    this.place();
    app.snd('ui.open');
  }

  place() {
    const s = this.app.state;
    const w = this.el.offsetWidth, ht = this.el.offsetHeight;
    let p;
    if (this.userPos) p = { x: clamp(this.userPos.x, 0, vw() - w), y: clamp(this.userPos.y, 0, vh() - 40) };
    else {
      const b = s.pet.bounds;
      const sides = b.x + b.w / 2 > vw() / 2 ? ['left', 'right', 'top', 'bottom'] : ['right', 'left', 'top', 'bottom'];
      p = placeNear(b, w, ht, sides, 24, 10, true);
    }
    this.el.style.left = p.x + 'px'; this.el.style.top = p.y + 'px';
    this.el.style.setProperty('--ox', '50%'); this.el.style.setProperty('--oy', '100%');
  }

  setTab(tab) {
    if (!TABS.find(t => t.id === tab)) tab = 'stats';
    this.tab = tab;
    if (this.isOpen) { this.render(true); this.body.scrollTop = 0; }
  }

  // signature of the state each page depends on -> rerender only on change
  sigFor(s) {
    const p = s.pomodoro, g = s.progress;
    const base = `${s.name}|${s.pet.asleep}|${p.phase}`;
    switch (this.tab) {
      case 'stats': return base + JSON.stringify([s.bond ? [Math.round(s.bond.love / 5), Math.ceil(s.bond.fear / 10), s.bond.stance, s.bond.label] : 0, s.pet.emotion, s.pet.activityLabel, Math.round(s.pet.mood / 5), ...['hunger', 'energy', 'fun', 'affection'].map(k => Math.ceil(s.needs[k] / 10)), g, p.completedToday, p.focusMinToday, s.inner?.hints]);
      case 'day': return base + JSON.stringify([s.schedule.current?.id, s.schedule.next?.id, s.schedule.blocks?.length, Math.floor(s.now / 60000), p.completedToday, p.focusMinToday, p.phase !== 'idle' ? fmtTime(p.remainingMs) : '']);
      case 'closet': return base + JSON.stringify([s.wardrobe, g.coins]);
      case 'setup': return base + JSON.stringify(s.settings);
      case 'gifts': return base + JSON.stringify([s.romance, s.inner?.fromHer, s.inner?.dates]);
    }
    return base;
  }

  render(force) {
    const s = this.app.state;
    const sig = this.tab + this.sigFor(s);
    if (!force && sig === this.sig) return;
    this.sig = sig;
    const tab = TABS.find(t => t.id === this.tab);
    // header
    this.hdIcon.replaceChildren(I(tab.icon, 1.5));
    this.hdTitle.replaceChildren(T(tab.id === 'gifts' ? '他记得' : tab.label, 2));
    this.hdRight.replaceChildren(I('coin', 1.5), T(String(s.progress.coins), 2));
    this.keys.forEach(k => k.classList.toggle('is-on', k._tab === this.tab));
    this.led.className = 'led' + (s.pet.asleep ? ' sleep' : s.pomodoro.phase !== 'idle' ? ' focus' : '');
    // keep focus on the same control across rerenders
    const fk = document.activeElement?.dataset?.fk;
    const scroll = this.body.scrollTop;
    const page = this['page_' + this.tab](s);
    if (force) page.classList.add('mui-page-in');
    this.body.replaceChildren(page);
    this.body.scrollTop = force ? 0 : scroll;
    if (fk) this.body.querySelector(`[data-fk="${fk}"]`)?.focus({ preventScroll: true });
    this.app.markHit();
  }

  // ---------------------------------------------------------------- pages
  page_stats(s) {
    const g = s.progress, p = s.pomodoro;
    const page = h('div', { class: 'lcd-col', style: 'gap:2px' });
    page.append(h('div', { class: 'lcd-row', style: 'gap:10px;align-items:flex-start' },
      h('div', { class: 'lcd-face' }, I(s.pet.asleep ? 'face_sleepy' : faceFor(s.pet.emotion), 3)),
      h('div', { class: 'lcd-col', style: 'gap:6px;min-width:0' },
        T(s.name, 3),
        T(s.pet.asleep ? '睡着了… zzz' : s.pet.activityLabel || '在你身边待着', { size: 1.5, maxW: 160 }),
        h('div', { class: 'lcd-row', style: 'gap:6px' }, T('心情', 1.5), this.miniBar(s.pet.mood, '#2F4A3A')))));
    page.append(h('div', { class: 'lcd-row', style: 'margin-top:8px;gap:8px', 'data-tip': `Lv.${g.level}`, 'data-tip-sub': `还差 ${g.xpNext - g.xp} 经验升到 Lv.${g.level + 1}` },
      h('span', { class: 'lcd-badge' }, T(`LV ${g.level}`, 2)),
      h('div', { class: 'lcd-xp' }, h('i', { style: `width:calc(${clamp(g.xp / (g.xpNext || 1), 0, 1) * 100}% - 4px)` })),
      T(`${g.xp}/${g.xpNext}`, 1.5)));
    if (s.bond) page.append(...this.bondBlock(s.bond, s.name));
    // his hidden values, only as hints (never numbers)
    if (s.inner?.hints?.length) {
      page.append(h('div', { class: 'lcd-sec' }, T('他最近', 1.5)));
      for (const t of s.inner.hints) page.append(h('div', { class: 'lcd-row', style: 'margin:1px 0' }, T('· ' + t, { size: 1.5, maxW: 200 })));
    }
    page.append(h('div', { class: 'lcd-sec' }, T('他的状态', 1.5)));
    for (const k of ['hunger', 'energy', 'fun', 'affection']) {
      const v = clamp(Math.round(s.needs[k] ?? 0), 0, 100), on = Math.ceil(v / 10);
      const segs = h('div', { class: 'lcd-segs', style: `--c:${NEED_COL[k]}` }, Array.from({ length: 10 }, (_, i) => h('i', { class: 'lcd-seg' + (i < on ? ' on' : '') })));
      page.append(h('div', { class: 'lcd-meter' + (v < 25 ? ' low' : ''), 'data-tip': NEED_LBL[k], 'data-tip-sub': k === 'affection' ? '永远是满的' : v < 25 ? '有点低了' : v > 80 ? '很好' : '还行' },
        I(NEED_ICON[k], 1.5), segs, T(String(v), 1.5)));
    }
    page.append(h('div', { class: 'lcd-sec' }, T('今天', 1.5)));
    const tile = (icon, val, lbl, tip) => h('div', { class: 'lcd-tile', 'data-tip': tip }, I(icon, 1.5), T(String(val), 2), h('span', { style: 'opacity:.75' }, T(lbl, 1.5)));
    page.append(h('div', { class: 'lcd-tiles' },
      tile('focus', p.completedToday ?? 0, '番茄', '今天完成的番茄钟'),
      tile('clock', `${p.focusMinToday ?? 0}分`, '专注', '今天专注的分钟数'),
      tile('flame', `${g.streakDays ?? 0}天`, '连续', '连续专注的天数')));
    page.append(h('div', { class: 'lcd-sec' }, T('在一起', 1.5)));
    page.append(h('div', { class: 'lcd-tiles' },
      tile('heart', g.daysTogether ?? 0, '天', '在一起的天数'),
      tile('star', g.pomodorosTotal ?? 0, '番茄', '一起完成的番茄钟'),
      tile('feed', g.fedTotal ?? 0, '投喂', '你喂他吃的东西')));
    return page;
  }

  // BOND: stance face + label, Love as 10 pixel hearts, Jitters as a calm meter that only turns alarming when high
  bondBlock(b, name) {
    const love = clamp(Math.round(b.love ?? 50), 0, 100), fear = clamp(Math.round(b.fear ?? 0), 0, 100);
    const stance = b.stance || 'friendly';
    const label = b.label || STANCE_LBL[stance] || '满格偏爱';
    const hearts = h('div', { class: 'lcd-hearts' }, Array.from({ length: 10 }, (_, i) => {
      const v = love / 10 - i;
      return h('i', { class: v >= 1 ? 'on' : v >= 0.5 ? 'half' : '' });
    }));
    const jl = fear >= 60 ? 'high' : fear >= 35 ? 'mid' : 'low';
    const on = Math.ceil(fear / 10);
    const jsegs = h('div', { class: 'lcd-segs' }, Array.from({ length: 10 }, (_, i) => h('i', { class: 'lcd-seg' + (i < on ? ' on' : '') })));
    return [
      h('div', { class: 'lcd-sec' }, T('好感度', 1.5)),
      h('div', { class: 'lcd-bond', 'data-tip': label, 'data-tip-sub': STANCE_TIP[stance]?.(name) || '' },
        h('div', { class: 'lcd-face', style: 'width:36px;height:36px' }, I(STANCE_FACE[stance] || 'face_love', 2)),
        h('div', { class: 'stance' }, T(label, 2), hearts)),
    ];
    void jl; void jsegs;
  }

  miniBar(v, col) {
    const on = Math.round(clamp(v, 0, 100) / 12.5);
    return h('div', { class: 'lcd-segs', style: `width:76px;height:10px;--c:${col}` }, Array.from({ length: 8 }, (_, i) => h('i', { class: 'lcd-seg' + (i < on ? ' on' : '') })));
  }

  page_day(s) {
    const sc = s.schedule || {}, p = s.pomodoro;
    const page = h('div', { class: 'lcd-col', style: 'gap:4px' });
    const now = new Date(s.now || Date.now());
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const cur = sc.current, nx = sc.next;
    page.append(h('div', { class: 'lcd-now' },
      h('div', { class: 'lcd-row' }, h('span', { class: 'lcd-badge' }, T('现在', 1.5)), I(scheduleIcon(cur), 1.5), T(cur?.label || '自由时间', 2)),
      cur?.from ? h('span', { style: 'opacity:.75' }, T(`${cur.from} – ${cur.to}`, 1.5)) : null,
      nx ? h('div', { class: 'lcd-row' }, h('span', { class: 'lcd-badge', style: 'background:#6F9C72' }, T('接下来', 1.5)), I(scheduleIcon(nx), 1.5), T(nx.label, 1.5), h('span', { style: 'margin-left:auto;opacity:.75' }, T(nx.at || nx.from || '', 1.5))) : null));
    // 24h timeline
    const tl = h('div', { class: 'lcd-timeline', 'data-tip': '今天', 'data-tip-sub': `现在 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` }, h('div', { class: 'track' }));
    const W = 216;
    for (const b of sc.blocks || []) {
      let a = hm(b.from), z = hm(b.to);
      const segs = z > a ? [[a, z]] : [[a, 1440], [0, z]];
      for (const [x0, x1] of segs) {
        if (x1 <= x0) continue;
        tl.append(h('div', { class: 'blk', style: `left:${2 + (x0 / 1440) * (W - 4)}px;width:${Math.max(2, ((x1 - x0) / 1440) * (W - 4))}px;background:${BLOCK_COL[scheduleIcon(b)] || '#A9D2A2'}` }));
      }
    }
    tl.append(h('div', { class: 'now', style: `left:${(nowMin / 1440) * W}px` }));
    tl.append(h('div', { class: 'ticks' }, ['0', '6', '12', '18', '24'].map(t => T(t, 1.5))));
    page.append(h('div', { style: `width:${W}px;margin:2px auto 0` }, tl));
    page.append(h('div', { class: 'lcd-sec' }, T('他的一天', 1.5)));
    const list = h('div', { class: 'lcd-sched' });
    for (const b of sc.blocks || []) {
      const a = hm(b.from), z = hm(b.to);
      const isCur = cur && (b.id === cur.id && b.from === cur.from);
      const past = !isCur && z > a && z <= nowMin;
      list.append(h('div', { class: 'it' + (isCur ? ' cur' : past ? ' past' : '') }, T(b.from || '', 1.5), I(scheduleIcon(b), 1.5), T(b.label, 1.5)));
    }
    page.append(list);
    page.append(h('div', { class: 'lcd-sec' }, T('专注', 1.5)));
    if (p.phase !== 'idle') {
      page.append(h('div', { class: 'lcd-row' }, I('focus', 1.5), T(`${p.phase === 'focus' ? '专注中' : '休息'} · ${fmtTime(p.remainingMs)} · 第 ${p.round}/${p.rounds} 轮`, 1.5)));
    } else {
      page.append(h('div', { class: 'lcd-row', style: 'justify-content:space-between' },
        T(`${p.completedToday ?? 0} 个番茄 · ${p.focusMinToday ?? 0} 分钟`, 1.5),
        btn([I('focus', 1.5), T('专注', 1.5)], { cls: 'mint tiny', onClick: () => { this.app.snd('ui.click'); this.close(true); this.app.act('focus'); } })));
    }
    return page;
  }

  page_closet(s) {
    const app = this.app;
    const { ACCESSORIES, RARITY } = app.catalog;
    const owned = new Set(s.wardrobe?.owned || []);
    const eq = s.wardrobe?.equipped || {};
    const page = h('div', { class: 'lcd-col', style: 'gap:2px' });
    page.append(h('div', { class: 'lcd-row', style: 'justify-content:space-between' },
      T(`配饰 ${owned.size}/${ACCESSORIES.length}`, 1.5),
      btn([I('gacha', 1.5), T('扭蛋机', 1.5)], { cls: 'tiny', onClick: () => { app.snd('ui.click'); this.close(true); app.act('gacha'); } })));
    // clothes: always available, one top + one bottom worn at a time
    const CLOTHES = app.catalog.CLOTHES || [];
    for (const slot of ['top', 'bottom']) {
      const cur = eq[slot] || app.catalog.DEFAULT_CLOTHES?.[slot];
      page.append(h('div', { class: 'lcd-sec' }, T(SLOT_LBL[slot], 1.5), cur ? T('· ' + (CLOTHES.find(c => c.slot === slot && c.id === cur)?.name || cur), 1.5) : null));
      const grid = h('div', { class: 'lcd-closet' });
      for (const c of CLOTHES.filter(x => x.slot === slot)) {
        const on = cur === c.id;
        const cv = itemCanvas(app.drawItem, c.icon, 16, 14, 2, {});
        const it = h('button', { class: 'lcd-item' + (on ? ' on' : ''), type: 'button', 'data-fk': `${slot}-${c.id}`, 'aria-label': c.name,
          'data-tip': c.name, 'data-tip-sub': on ? `${c.desc} · 正在穿` : `${c.desc} · 点击换上` }, cv);
        it.addEventListener('click', () => { if (on) return app.snd('ui.click'); app.snd('ui.select'); app.dispatch('equip', { slot, id: c.id }); });
        grid.append(it);
      }
      page.append(grid);
    }
    for (const slot of ['hat', 'face', 'back']) {
      const cur = eq[slot];
      page.append(h('div', { class: 'lcd-sec' }, T(SLOT_LBL[slot], 1.5), cur ? T('· ' + (ACCESSORIES.find(a => a.id === cur)?.name || cur), 1.5) : null));
      const grid = h('div', { class: 'lcd-closet' });
      for (const a of ACCESSORIES.filter(x => x.slot === slot)) {
        const has = owned.has(a.id), on = cur === a.id;
        const cv = itemCanvas(app.drawItem, a.id, 16, 14, 2, has ? {} : { silhouette: 'rgba(47,74,58,.35)' });
        const it = h('button', { class: 'lcd-item' + (on ? ' on' : '') + (has ? '' : ' locked'), type: 'button', 'data-fk': 'acc-' + a.id,
          'aria-label': has ? a.name : '未解锁',
          'data-tip': has ? a.name : '???', 'data-tip-sub': has ? `${RARITY?.[a.rarity]?.label || a.rarity} · ${on ? '点击取下' : '点击穿戴'}` : `${RARITY?.[a.rarity]?.label || a.rarity} · 在扭蛋里找到它！` },
          cv, h('i', { class: 'rar', style: `background:${RAR_COL[a.rarity]}` }));
        if (has) it.addEventListener('click', () => { app.snd(on ? 'ui.back' : 'ui.select'); app.dispatch('equip', { slot, id: on ? null : a.id }); if (!on) app.fx.sparkles(app.state.pet.anchors?.head?.x ?? app.state.pet.x, app.state.pet.anchors?.head?.y ?? app.state.pet.bounds.y, 6, 30); });
        else it.addEventListener('click', () => app.snd('ui.error'));
        grid.append(it);
      }
      page.append(grid);
    }
    if (eq.hat || eq.face || eq.back) {
      page.append(h('div', { style: 'margin-top:10px;display:flex;justify-content:flex-end' },
        btn('全部取下', { cls: 'tiny', size: 1.5, onClick: () => { app.snd('ui.back'); for (const sl of ['hat', 'face', 'back']) if (eq[sl]) app.dispatch('equip', { slot: sl, id: null }); } })));
    }
    return page;
  }

  page_setup(s) {
    const app = this.app, st = s.settings || {};
    const set = (key, value) => { app.dispatch('settings.set', { key, value }); };
    const page = h('div', { class: 'lcd-col', style: 'gap:2px' });
    const row = (icon, label, ctrl, tip) => h('div', { class: 'lcd-set', 'data-tip': tip ? label : null, 'data-tip-sub': tip || null }, I(icon, 1.5), h('span', { class: 'grow' }, T(label, 1.5)), ctrl);
    const toggle = (key, fk) => {
      const b = h('button', { class: 'lcd-toggle' + (st[key] ? ' on' : ''), type: 'button', role: 'switch', 'aria-checked': String(!!st[key]), 'data-fk': fk || key, 'aria-label': key });
      b.addEventListener('click', () => { app.snd('ui.toggle', { pitch: st[key] ? -3 : 0 }); set(key, !st[key]); });
      return b;
    };
    const seg = (key, opts) => h('div', { class: 'lcd-seg3', role: 'radiogroup' }, opts.map(([v, l]) => {
      const b = h('button', { type: 'button', class: st[key] === v ? 'on' : '', role: 'radio', 'aria-checked': String(st[key] === v), 'data-fk': key + '-' + v }, T(l, 1.5));
      b.addEventListener('click', () => { app.snd('ui.select'); set(key, v); });
      return b;
    }));
    page.append(h('div', { class: 'lcd-sec', style: 'margin-top:2px' }, T('声音', 1.5)));
    const vol = Math.round((st.volume ?? 0.6) * 10);
    const volEl = h('div', { class: 'lcd-vol' + (st.muted ? ' muted' : ''), role: 'slider', tabindex: '0', 'aria-valuemin': '0', 'aria-valuemax': '10', 'aria-valuenow': String(vol), 'data-fk': 'vol', 'aria-label': '音量' },
      Array.from({ length: 10 }, (_, i) => h('i', { class: i < vol ? 'on' : '', style: `height:${6 + i * 1.2}px;align-self:flex-end` })));
    const setVol = v => { v = clamp(v, 0, 10); set('volume', v / 10); if (st.muted && v > 0) set('muted', false); app.sfx?.setVolume?.(v / 10); app.snd('ui.select', { pitch: v - 5 }); };
    volEl.addEventListener('click', e => { const r = volEl.getBoundingClientRect(); setVol(Math.ceil(((e.clientX - r.left) / r.width) * 10)); });
    volEl.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { setVol(vol + 1); e.preventDefault(); e.stopPropagation(); } if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { setVol(vol - 1); e.preventDefault(); e.stopPropagation(); } });
    const muteB = btn(I(st.muted ? 'mute' : 'sound', 1.5), { cls: 'icon tiny' + (st.muted ? '' : ' is-on'), label: st.muted ? '取消静音' : '静音', tip: st.muted ? '取消静音' : '静音' });
    muteB.dataset.fk = 'mute';
    muteB.addEventListener('click', () => { set('muted', !st.muted); app.sfx?.setMuted?.(!st.muted); if (st.muted) app.snd('ui.toggle'); });
    page.append(h('div', { class: 'lcd-set' }, muteB, volEl, T(st.muted ? '静音' : `${vol * 10}%`, 1.5)));
    page.append(row('bubble', '说话频率', null, '他多久说一次话'));
    page.append(h('div', { style: 'display:flex;justify-content:flex-end;margin:-4px 0 4px' }, seg('speechFrequency', SPEECH)));
    page.append(row('focus', '专注时安静', toggle('quietFocus'), '你专注的时候他不说话、不出声'));
    page.append(h('div', { class: 'lcd-sec' }, T('他', 1.5)));
    page.append(row('face_happy', '大小', seg('size', [['XXS', '超迷你'], ['XS', '迷你'], ['S', '小'], ['M', '中'], ['L', '大']])));
    page.append(row('cursor', '活动范围', seg('wanderRange', [['nearby', '附近'], ['screen', '全屏']]), '他走动的范围'));
    page.append(row('window', '坐在窗口上', toggle('perchOnWindows'), '会坐在窗口标题栏上看你'));
    page.append(row('star', '减少动画', toggle('reduceMotion'), '界面动画更安静'));
    page.append(row('door', '显示场景', toggle('scenes'), '办公桌、沙发、窗户这些小场景'));
    page.append(h('div', { class: 'lcd-sec' }, T('生日', 1.5)));
    page.append(this.dateRow('hisBirthday', '他的生日', st.hisBirthday, '他生日那天会有惊喜'));
    page.append(this.dateRow('yourBirthday', '你的生日', st.yourBirthday, '他会提前准备'));
    page.append(h('div', { class: 'lcd-sec' }, T('系统', 1.5)));
    page.append(row('bubble', '语言', seg('language', [['zh', '中文'], ['en', 'English']])));
    page.append(row('rocket', '开机自启', toggle('startWithWindows')));
    page.append(row('monitor', '全屏时隐藏', toggle('hideInFullscreen'), '玩游戏、看视频、放幻灯片时隐藏'));
    page.append(h('div', { class: 'lcd-sec' }, T('他的名字', 1.5)));
    const inp = h('input', { class: 'mui-input', maxlength: '16', value: s.name, 'aria-label': '名字', 'data-fk': 'name', spellcheck: 'false' });
    const save = () => {
      const v = inp.value.trim().slice(0, 16);
      if (!v) { inp.value = s.name; app.snd('ui.error'); return; }
      if (v !== s.name) { app.dispatch('rename', { name: v }); app.snd('ui.confirm'); app.toast(`……${v}。嗯，记住了。`, { icon: 'pencil', kind: 'good' }); }
    };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { save(); inp.blur(); } if (e.key === 'Escape') { inp.value = s.name; inp.blur(); } });
    inp.addEventListener('focus', () => { this.editing = true; });
    inp.addEventListener('blur', () => { this.editing = false; });
    page.append(h('div', { class: 'lcd-row' }, inp, btn(I('pencil', 1.5), { cls: 'icon tiny', label: '改名', tip: '改名', onClick: save })));
    page.append(h('div', { class: 'lcd-row', style: 'justify-content:space-between;margin-top:14px' },
      btn([I('eye', 1.5), T('隐藏', 1.5)], { cls: 'tiny', onClick: () => { app.snd('ui.click'); this.close(true); app.act('hide'); } }),
      btn([I('door', 1.5), T('退出', 1.5)], { cls: 'tiny coral', onClick: () => { app.snd('ui.click'); app.act('quit'); } })));
    return page;
  }

  // a birthday field: "MM-DD" (月-日). Empty = not set.
  dateRow(key, label, value, tip) {
    const app = this.app;
    const inp = h('input', { class: 'mui-input', maxlength: '5', value: value || '', placeholder: '月-日', 'aria-label': label, 'data-fk': key, spellcheck: 'false', style: 'width:70px' });
    const save = () => {
      const v = inp.value.trim().replace(/[月/.]/g, '-').replace(/日/g, '');
      if (!v) { if (value) { app.dispatch('settings.set', { key, value: '' }); app.snd('ui.back'); } return; }
      const m = /^(\d{1,2})-(\d{1,2})$/.exec(v);
      const mm = m && +m[1], dd = m && +m[2];
      if (!m || mm < 1 || mm > 12 || dd < 1 || dd > 31) { inp.value = value || ''; app.snd('ui.error'); app.toast('格式：月-日，比如 06-15', { icon: 'warn' }); return; }
      const out = `${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
      inp.value = out;
      if (out !== value) { app.dispatch('settings.set', { key, value: out }); app.snd('ui.confirm'); app.toast(key === 'yourBirthday' ? '……记住了。' : '……你记这个做什么。', { icon: 'pencil', kind: 'good' }); }
    };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); if (e.key === 'Escape') { inp.value = value || ''; inp.blur(); } });
    inp.addEventListener('focus', () => { this.editing = true; });
    inp.addEventListener('blur', () => { this.editing = false; save(); });
    return h('div', { class: 'lcd-set', 'data-tip': label, 'data-tip-sub': tip }, I('heart', 1.5), h('span', { class: 'grow' }, T(label, 1.5)), inp);
  }

  // 礼物 / 他记得: the gifts he gave you, and what he remembers about you
  page_gifts(s) {
    const app = this.app, R = s.romance || {};
    const got = {};
    for (const id of R.received || []) got[id] = (got[id] || 0) + 1;
    const page = h('div', { class: 'lcd-col', style: 'gap:2px' });
    const n = GIFTS.filter(x => got[x.id]).length;
    page.append(h('div', { class: 'lcd-row', style: 'justify-content:space-between' },
      T(`收到的礼物 ${n}/${GIFTS.length}`, 1.5),
      btn([I('heart', 1.5), T('想要礼物', 1.5)], { cls: 'tiny', onClick: () => { app.snd('ui.click'); this.close(true); app.act('gift'); } })));
    const grid = h('div', { class: 'gift-grid' });
    for (const x of GIFTS) {
      const has = !!got[x.id];
      const cv = itemCanvas(app.drawItem, x.item, 16, 14, 2, has ? {} : { silhouette: 'rgba(47,74,58,.35)' });
      grid.append(h('div', { class: 'cell' + (has ? '' : ' locked'), 'data-tip': has ? x.name : '???', 'data-tip-sub': has ? (got[x.id] > 1 ? `收到 ${got[x.id]} 次` : '他送你的') : '……他还在准备。' }, cv));
    }
    page.append(grid);
    const tile = (icon, val, lbl, tip) => h('div', { class: 'lcd-tile', 'data-tip': tip }, I(icon, 1.5), T(String(val), 2), h('span', { style: 'opacity:.75' }, T(lbl, 1.5)));
    page.append(h('div', { class: 'lcd-tiles', style: 'margin-top:8px' },
      tile('heart', R.hugs ?? 0, '抱抱', '他抱你的次数'),
      tile('star', s.inner?.dates ?? 0, '约会', '一起出去的次数')));
    // what YOU made / gave him
    const mine = {};
    for (const id of s.inner?.fromHer || []) mine[id] = (mine[id] || 0) + 1;
    page.append(h('div', { class: 'lcd-row', style: 'justify-content:space-between;margin-top:8px' },
      T(`你送他的 ${HER_GIFTS.filter(x => mine[x.id]).length}/${HER_GIFTS.length}`, 1.5),
      btn([I('heart', 1.5), T('为他做', 1.5)], { cls: 'tiny', onClick: () => { app.snd('ui.click'); this.close(true); app.act('forhim'); } })));
    const grid2 = h('div', { class: 'gift-grid' });
    for (const x of HER_GIFTS) {
      const has = !!mine[x.id];
      grid2.append(h('div', { class: 'cell' + (has ? '' : ' locked'), 'data-tip': has ? x.name : '???', 'data-tip-sub': has ? `他收下了 ${mine[x.id]} 次` : '还没送过。' }, itemCanvas(app.drawItem, x.item, 16, 14, 2, has ? {} : { silhouette: 'rgba(47,74,58,.35)' })));
    }
    page.append(grid2);
    return page;
  }

  onKey(e) {
    if (e.target?.tagName === 'INPUT') return false;
    if (e.key === 'ArrowRight' && !e.target?.closest?.('.lcd-vol')) { const i = TABS.findIndex(t => t.id === this.tab); this.app.snd('ui.toggle'); this.setTab(TABS[(i + 1) % TABS.length].id); return true; }
    if (e.key === 'ArrowLeft' && !e.target?.closest?.('.lcd-vol')) { const i = TABS.findIndex(t => t.id === this.tab); this.app.snd('ui.toggle'); this.setTab(TABS[(i + TABS.length - 1) % TABS.length].id); return true; }
    if (/^[1-5]$/.test(e.key)) { this.app.snd('ui.toggle'); this.setTab(TABS[+e.key - 1].id); return true; }
    return false;
  }

  update(s) {
    if (!this.isOpen || this.editing) return;
    this.render(false);
  }

  close(silent) {
    if (!this.isOpen) return;
    this.isOpen = false; this.app.popModal(this);
    this.app.tip.hide();
    const el = this.el; this.el = null; this.sig = '';
    if (!el) return;
    if (silent || this.app.reduceMotion) el.remove();
    else { el.classList.remove('mui-pop'); el.classList.add('mui-out'); setTimeout(() => el.remove(), 150); }
  }
}
