// 聊天: a little conversation with him. He says something, you pick a reply, he answers (and reacts on screen).
// Gift card: the note that comes with a gift he gives you.
import { h, T, I, btn, vw, placeNear, itemCanvas } from './util.js';
import { setPtext } from './font.js';
import { t } from '../shared/i18n.js';
import { pickTalk } from '../shared/romance.js';

const W = 300;

export class Talk {
  constructor(app) { this.app = app; this.isOpen = false; this.kind = 'panel'; this.recent = []; }

  open(talk) {
    const app = this.app, s = app.state;
    if (this.isOpen) this.close(true);
    this.isOpen = true; app.pushModal(this);
    app.dispatch('talk.open');
    this.he = T(' ', { size: 2, maxW: W - 28 });
    this.you = h('div', { class: 'you' });
    this.choices = h('div', { class: 'choices' });
    const x = btn(I('close', 1.5), { cls: 'icon tiny', label: '关闭', onClick: () => { app.snd('ui.close'); this.close(); } });
    this.el = h('div', { class: 'mui-box mui-talk mui-hit mui-pop', role: 'dialog', 'aria-label': '聊天' },
      h('div', { class: 'mui-title', style: 'width:100%' }, I('heart', 2), T(s.name, 2), h('span', { class: 'mui-x' }, x)),
      h('div', { class: 'he' }, this.he),
      this.you,
      this.choices);
    app.layers.panels.append(this.el);
    this._place();
    app.snd('ui.open');
    this.show(talk || this._pick());
  }

  _pick() {
    const t = pickTalk(this.recent);
    this.recent.push(t.id); if (this.recent.length > 6) this.recent.shift();
    return t;
  }

  _place() {
    const s = this.app.state, b = s.pet.bounds;
    const w = this.el.offsetWidth, ht = Math.max(this.el.offsetHeight, 220);
    const p = placeNear(b, w, ht, b.x + b.w / 2 > vw() / 2 ? ['left', 'right', 'top'] : ['right', 'left', 'top'], 24, 10, true);
    this.el.style.left = p.x + 'px'; this.el.style.top = p.y + 'px';
  }

  // his line, typed out
  _type(text, done) {
    clearInterval(this._ti);
    const chars = [...t(text)]; // translate the whole line before typing it out
    let i = 0;
    const step = () => {
      i = Math.min(chars.length, i + 1);
      setPtext(this.he, chars.slice(0, i).join('') || ' ', { size: 2, maxW: W - 28 });
      if (i % 3 === 1) this.app.snd('ui.hover', { volume: 0.25, pitch: -4 });
      if (i >= chars.length) { clearInterval(this._ti); this._ti = null; done?.(); }
    };
    if (this.app.reduceMotion) { i = chars.length - 1; step(); return; }
    this._ti = setInterval(step, 45);
    step();
  }

  show(node) {
    this.node = node;
    this.choices.replaceChildren();
    this._type(node.he, () => {
      if (!this.isOpen) return;
      node.choices.forEach((c, i) => {
        const b = btn([T(c.t, { size: 2, maxW: W - 50 })], { cls: i === 0 ? 'pinkish' : '', label: c.t, onClick: () => this.choose(c) });
        this.choices.append(b);
      });
      this.app.markHit();
    });
  }

  choose(c) {
    const app = this.app;
    app.snd('ui.select');
    this.you.replaceChildren(h('span', { class: 'lbl' }, T('你：', 1.5)), T(c.t, { size: 1.5, maxW: W - 60 }));
    this.choices.replaceChildren();
    app.dispatch('talk.react', { id: this.talkId(), mood: c.mood, fx: c.fx });
    if (c.fx === 'hearts' || c.fx === 'blush') { const r = this.el.getBoundingClientRect(); app.fx.hearts(r.left + 30, r.top + 20, c.fx === 'hearts' ? 4 : 2); }
    this._type(c.he, () => {
      if (!this.isOpen) return;
      if (c.next) {
        this.choices.append(btn([T('……嗯？', 2)], { cls: 'pinkish', onClick: () => { app.snd('ui.click'); this.you.replaceChildren(); this.show(c.next); } }));
      } else {
        this.choices.append(
          btn([I('bubble', 1.5), T('再聊一会儿', 2)], { onClick: () => { app.snd('ui.click'); this.you.replaceChildren(); this.show(this._pick()); } }),
          btn([I('heart', 1.5), T('好啦', 2)], { cls: 'pinkish', onClick: () => { app.snd('ui.close'); this.close(); } }));
      }
      // a fx that makes him do something (hug, gift, stars...) closes the chat so you can watch
      if (['hug', 'gift', 'stars'].includes(c.fx)) setTimeout(() => this.isOpen && this.close(), 1400);
      app.markHit();
    });
  }
  talkId() { return this.recent[this.recent.length - 1]; }

  update() {}
  close(silent) {
    if (!this.isOpen) return;
    clearInterval(this._ti); this._ti = null;
    this.isOpen = false; this.app.popModal(this);
    const el = this.el; this.el = null;
    if (!el) return;
    if (silent || this.app.reduceMotion) el.remove();
    else { el.classList.remove('mui-pop'); el.classList.add('mui-out'); setTimeout(() => el.remove(), 150); }
  }
}

// ------------------------------------------------------------------------------------------------ gift card
export class GiftCard {
  constructor(app) { this.app = app; this.isOpen = false; this.kind = 'panel'; }

  open(g) {
    const app = this.app, s = app.state;
    if (this.isOpen) this.close(true);
    this.isOpen = true; app.pushModal(this);
    const art = itemCanvas(app.drawItem, g.item, 16, 14, 5);
    const x = btn(I('close', 1.5), { cls: 'icon tiny', label: '关闭', onClick: () => { app.snd('ui.close'); this.close(); } });
    this.el = h('div', { class: 'mui-box mui-gift mui-hit mui-pop', role: 'dialog', 'aria-label': '礼物' },
      h('div', { class: 'mui-title', style: 'width:100%' }, I('heart', 2), T(g.took ? '他送你的礼物' : '他留给你的礼物', 2), h('span', { class: 'mui-x' }, x)),
      h('div', { class: 'art' }, art),
      h('div', { class: 'name' }, T(g.name, 2)),
      h('div', { class: 'note' }, T(g.note, { size: 2, maxW: 236 }), h('div', { class: 'sig' }, T('—— ' + (g.from || s.name), 1.5))),
      h('div', { class: 'btns' },
        btn([I('heart', 1.5), T('收下啦', 2)], { cls: 'pinkish', onClick: () => { app.snd('ui.select'); this.close(); } }),
        btn([I('star', 1.5), T('礼物收藏', 1.5)], { cls: 'tiny', onClick: () => { app.snd('ui.click'); this.close(true); app.device.open('gifts'); } })));
    app.layers.panels.append(this.el);
    const b = s.pet.bounds, w = this.el.offsetWidth, ht = this.el.offsetHeight;
    const p = placeNear(b, w, ht, b.x + b.w / 2 > vw() / 2 ? ['left', 'right', 'top'] : ['right', 'left', 'top'], 24, 10, true);
    this.el.style.left = p.x + 'px'; this.el.style.top = p.y + 'px';
    app.snd('gacha.rare');
    const r = art.getBoundingClientRect();
    app.fx.sparkles(r.left + r.width / 2, r.top + r.height / 2, 10, 60);
    app.fx.hearts(r.left + r.width / 2, r.top, 4);
  }
  update() {}
  close(silent) {
    if (!this.isOpen) return;
    this.isOpen = false; this.app.popModal(this);
    const el = this.el; this.el = null;
    if (!el) return;
    if (silent || this.app.reduceMotion) el.remove();
    else { el.classList.remove('mui-pop'); el.classList.add('mui-out'); setTimeout(() => el.remove(), 150); }
  }
}
