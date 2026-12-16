// His inner life: three hidden values (0..100) that are never shown as numbers, only hinted at through
// what he does. Plus familiarity (only grows) which unlocks places: his home at 50.
//   work  工作值  starts 80  >80 tired (temples, short replies, dozes) · <30 free, comes looking for you
//   mood  心情值  starts 60  <30 quiet (window, wiping a glass) · >70 softer, personal topics
//   comp  陪伴值  starts 50  how often you're here · <20 "……没关系，你忙。" · >70 stays close to your cursor
// Every 24h with no interaction: work +2, mood -1, comp -3.
import { clamp, dayKey } from './util.js';

const DAY = 86400000;
export const UNLOCK = { home: 50 };

export class Inner {
  constructor(g) {
    this.g = g;
    this.work = 80; this.mood = 60; this.comp = 50; this.fam = 20;
    this.log = {};               // dayKey -> number of interactions that day (last ~10 days)
    this.lastTouch = Date.now(); // last time you interacted with him
    this.famDay = ''; this.famToday = 0;
    this.lastOpen = 0;           // last time the app was started (companionship from showing up)
    this.presentT = 0;           // seconds you've been around (not idle) since the last companionship tick
    this.workT = 0;
    this.sceneMode = 'auto';     // auto | office | home
    this.fromHer = [];           // ids of the things you made / gave him
    this.dates = 0;
    this.flags = {};             // one-off memories (birthday done this year, festivals ...)
    this.awayMs = 0;             // how long you were gone before this session (set on load)
    this.decayed = 0;            // full days of no-interaction decay already applied
  }

  add(d = {}) {
    for (const k of ['work', 'mood', 'comp']) if (d[k]) this[k] = clamp(this[k] + d[k], 0, 100);
    if (d.fam) this.addFam(d.fam);
  }
  // familiarity grows slowly: at most 5 a day, so places unlock over days, not minutes
  addFam(n) {
    const today = dayKey();
    if (this.famDay !== today) { this.famDay = today; this.famToday = 0; }
    const room = Math.max(0, 5 - this.famToday);
    const add = Math.min(room, n);
    if (add <= 0) return;
    const before = this.fam;
    this.fam = Math.min(100, this.fam + add); this.famToday += add;
    for (const [place, at] of Object.entries(UNLOCK)) if (before < at && this.fam >= at) this.g.bus.emit('inner.unlock', { place });
  }
  // any interaction from you: counted per day (for 心累), companionship +, familiarity +
  touch(kind = 'any', amt = 1) {
    const k = dayKey();
    this.log[k] = (this.log[k] || 0) + amt;
    const keys = Object.keys(this.log).sort();
    while (keys.length > 10) delete this.log[keys.shift()];
    this.lastTouch = Date.now(); this.decayed = 0;
    this.add({ comp: 0.6 * amt });
    if (kind !== 'pet') this.addFam(kind === 'gift' || kind === 'date' ? 2 : 0.5);
  }
  unlocked(place) { return place === 'office' || this.fam >= (UNLOCK[place] ?? 0); }

  // levels the behaviours look at
  get tired() { return this.work > 80; }
  get free() { return this.work < 30; }
  get low() { return this.mood < 30; }
  get soft() { return this.mood > 70; }
  get lonely() { return this.comp < 20; }
  get close() { return this.comp > 70; }
  // 心累: three days in a row with (almost) no time together
  get weary() {
    // only once there's at least 3 days of history (a fresh save isn't "three lonely days")
    const keys = Object.keys(this.log).sort();
    if (!keys.length || Date.now() - new Date(keys[0] + 'T00:00:00') < 3 * DAY) return false;
    let little = 0;
    for (let i = 1; i <= 3; i++) { const d = new Date(Date.now() - i * DAY); if ((this.log[dayKey(d)] || 0) < 3) little++; }
    return little >= 3 && this.work >= 60;
  }

  // per frame (cheap): his work wears on him during office hours; your presence keeps him company
  update(dt) {
    const g = this.g, h = new Date().getHours();
    if (!g.away) {
      this.presentT += dt;
      if (this.presentT > 15 * 60) { this.presentT = 0; this.add({ comp: 1 }); }
    }
    this.workT += dt;
    if (this.workT > 30 * 60) {
      this.workT = 0; this.decay();
      if (h >= 9 && h < 17 && !g.pet.asleep) this.add({ work: 1.5 });
      else if (h >= 17 || h < 6) this.add({ work: -1 });
    }
  }

  // each full day without any interaction: work +2, mood -1, comp -3 (applied once per day, also while open)
  decay() {
    const days = Math.floor((Date.now() - this.lastTouch) / DAY);
    if (days > this.decayed) {
      const n = days - this.decayed; this.decayed = days;
      this.add({ work: 2 * n, mood: -1 * n, comp: -3 * n });
    }
  }
  catchUp(ms) { this.awayMs = ms; this.decay(); }
  opened() {
    if (Date.now() - this.lastOpen > 2 * 3600000) this.add({ comp: 3 });
    this.lastOpen = Date.now();
  }

  // gentle hints for the status page (never numbers)
  hints() {
    const out = [];
    out.push(this.work > 80 ? '最近工作很多。揉眉心的次数变多了。' : this.work < 30 ? '手上的事忙完了。好像在等你。' : '工作还算顺利。');
    out.push(this.mood < 30 ? '话很少。一个人站在窗边。' : this.mood > 70 ? '心情很好。语气都软了。' : '心情平稳。');
    out.push(this.comp < 20 ? '……他说没关系，你忙。' : this.comp > 70 ? '总想待在你旁边。' : '你常来，他知道。');
    return out;
  }
  snapshot() {
    return { hints: this.hints(), home: this.unlocked('home'), sceneMode: this.sceneMode,
      fromHer: this.fromHer.slice(-60), dates: this.dates, weary: this.weary };
  }
  serialize() {
    const { work, mood, comp, fam, log, lastTouch, famDay, famToday, lastOpen, sceneMode, fromHer, dates, flags, decayed } = this;
    return { work, mood, comp, fam, log, lastTouch, famDay, famToday, lastOpen, sceneMode, fromHer: fromHer.slice(-200), dates, flags, decayed };
  }
  load(s, daysTogether = 1) {
    if (!s) { this.fam = Math.min(35, 20 + daysTogether * 2); return; }
    for (const k of ['work', 'mood', 'comp', 'fam', 'lastTouch', 'famDay', 'famToday', 'lastOpen', 'sceneMode', 'dates', 'decayed']) if (s[k] != null) this[k] = s[k];
    if (s.log) this.log = s.log;
    if (Array.isArray(s.fromHer)) this.fromHer = s.fromHer;
    if (s.flags) this.flags = s.flags;
  }
}
