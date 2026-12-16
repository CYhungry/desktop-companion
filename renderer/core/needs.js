// Needs (hunger, energy, fun, affection), moodlets and mood. Time-based on wall clock so it keeps running while hidden.
import { clamp } from './util.js';

const RATES = { // change per hour
  awake:  { hunger: -7, energy: -7, fun: -8, affection: -3 },
  asleep: { hunger: -3,  energy: 24, fun: 0,   affection: -0.5 },
};
const HEAVY = new Set(['run', 'fly', 'dance', 'cartwheel', 'tantrum', 'float', 'flee', 'tumble']);
const LOW = 25;

export class Needs {
  constructor(g) {
    this.g = g;
    this.v = { hunger: 82, energy: 85, fun: 70, affection: 100 };
    this.moodlets = [];
    this.lastT = Date.now();
    this.lowNotified = {};
  }

  update() {
    const t = Date.now();
    let dt = (t - this.lastT) / 1000;
    this.lastT = t;
    if (dt <= 0) return;
    dt = Math.min(dt, 3600);
    const pet = this.g.pet;
    const r = pet.asleep ? RATES.asleep : RATES.awake;
    const h = dt / 3600;
    const heavy = !pet.asleep && HEAVY.has(pet.action);
    const focus = this.g.pomodoro?.phase === 'focus';
    this.v.hunger += r.hunger * h * (heavy ? 1.6 : 1);
    this.v.energy += r.energy * h * (heavy ? 3 : 1);
    this.v.fun += r.fun * h * (focus ? 0.6 : 1);
    this.v.affection += r.affection * h * (focus ? 0.3 : 1);
    for (const k in this.v) this.v[k] = clamp(this.v[k], 0, 100);
    this.v.affection = 100; // his feelings for you never run low
    this.moodlets = this.moodlets.filter(m => m.until > t);
    for (const k in this.v) {
      if (this.v[k] < LOW && !this.lowNotified[k]) { this.lowNotified[k] = true; this.g.bus.emit('needs.low', { need: k }); }
      else if (this.v[k] > LOW + 15) this.lowNotified[k] = false;
    }
  }

  add(d) { for (const k in d) if (k in this.v) this.v[k] = clamp(this.v[k] + d[k], 0, 100); }

  moodlet(id, value, minutes) {
    this.moodlets = this.moodlets.filter(m => m.id !== id);
    this.moodlets.push({ id, value, until: Date.now() + minutes * 60000 });
  }
  has(id) { return this.moodlets.some(m => m.id === id && m.until > Date.now()); }

  get mood() {
    const v = this.v;
    let m = 0.27 * v.hunger + 0.2 * v.energy + 0.28 * v.fun + 0.25 * v.affection;
    for (const x of this.moodlets) m += x.value;
    const b = this.g.bond;
    if (b) m += (b.love - 50) * 0.12 - Math.max(0, b.fear - 30) * 0.2;
    return clamp(Math.round(m), 0, 100);
  }

  baseEmotion() {
    const pet = this.g.pet, v = this.v, b = this.g.bond;
    if (pet.asleep) return 'asleep';
    if (v.energy < 16) return 'sleepy';
    if (v.hunger < 16) return 'hungry';
    const m = this.mood;
    // 高冷 by default: the soft face only right after a sweet moment, a faint smile only when he's in a really good mood
    if (this.has('sweet')) return 'love';
    if (m >= 92) return 'happy';
    void b;
    return 'neutral'; // calm and steady by default — never sad or scared of you
  }

  serialize() { return { v: { ...this.v }, moodlets: this.moodlets }; }
  load(s) {
    if (!s) return;
    if (s.v) for (const k in this.v) if (typeof s.v[k] === 'number') this.v[k] = clamp(s.v[k], 0, 100);
    if (Array.isArray(s.moodlets)) this.moodlets = s.moodlets.filter(m => m.until > Date.now());
    this.v.affection = 100;
  }

  // App was closed for a while: be gentle (he took care of himself a bit, and slept).
  catchUp(ms) {
    const hours = Math.min(12, ms / 3600000);
    if (hours <= 0) return;
    const r = RATES.awake;
    this.v.hunger += r.hunger * hours * 0.6;
    this.v.fun += r.fun * hours * 0.5;
    this.v.affection += r.affection * hours * 0.5;
    if (hours > 5) this.v.energy = Math.max(this.v.energy, 85);
    // a long absence (overnight) = he slept and raided the fridge: start the day okay, not miserable
    const floor = hours >= 6 ? { hunger: 40, energy: 35, fun: 45, affection: 45 } : { hunger: 25, energy: 35, fun: 25, affection: 30 };
    for (const k in this.v) this.v[k] = clamp(Math.max(floor[k], this.v[k]), 0, 100);
  }
}
