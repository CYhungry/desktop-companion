// XP / level / coins / streak / wardrobe / gacha.
import { ACCESSORIES, ACCESSORY_BY_ID, RARITY, GACHA_COST, CLOTHES, DEFAULT_CLOTHES } from '../shared/catalog.js';
import { dayKey } from './util.js';

export class Progress {
  constructor(g) {
    this.g = g;
    this.xp = 0; this.level = 1; this.coins = 3;
    this.streakDays = 1; this.lastActiveDay = dayKey(); this.firstDay = dayKey();
    this.pomodorosTotal = 0; this.fedTotal = 0; this.yeetsTotal = 0; this.petSeconds = 0;
    this.owned = []; this.equipped = { hat: null, face: null, back: null, ...DEFAULT_CLOTHES };
    this.lastGacha = null; this.dupStreak = 0;
  }
  get xpNext() { return 40 + this.level * 25; }
  get daysTogether() {
    const a = new Date(this.firstDay + 'T00:00:00'), b = new Date(dayKey() + 'T00:00:00');
    return Math.max(1, Math.round((b - a) / 86400000) + 1);
  }

  addXp(n) {
    this.xp += n;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext; this.level++; this.coins += 2;
      this.g.bus.emit('levelup', { level: this.level });
    }
  }
  addCoins(n) { this.coins = Math.max(0, this.coins + n); this.g.bus.emit('coins', { coins: this.coins, delta: n }); }

  markActive() {
    const today = dayKey();
    if (today === this.lastActiveDay) return;
    const y = new Date(); y.setDate(y.getDate() - 1);
    this.streakDays = this.lastActiveDay === dayKey(y) ? this.streakDays + 1 : 1;
    this.lastActiveDay = today;
    this.addCoins(1);
  }

  pull() {
    if (this.coins < GACHA_COST) return null;
    this.coins -= GACHA_COST;
    const roll = Math.random() * 100;
    let acc = 0, rarity = 'common';
    for (const [r, def] of Object.entries(RARITY)) { acc += def.weight; if (roll < acc) { rarity = r; break; } }
    const pool = ACCESSORIES.filter(a => a.rarity === rarity);
    let item = pool[Math.floor(Math.random() * pool.length)];
    // pity: after 4 duplicates in a row, the next capsule is always something new (if anything is left)
    if (this.owned.includes(item.id) && this.dupStreak >= 4) {
      const fresh = ACCESSORIES.filter(a => !this.owned.includes(a.id));
      const sameRarity = fresh.filter(a => a.rarity === rarity);
      const from = sameRarity.length ? sameRarity : fresh;
      if (from.length) { item = from[Math.floor(Math.random() * from.length)]; rarity = item.rarity; }
    }
    const duplicate = this.owned.includes(item.id);
    this.dupStreak = duplicate ? (this.dupStreak || 0) + 1 : 0;
    const refund = duplicate ? RARITY[rarity].refund : 0;
    if (duplicate) this.coins += refund; else this.owned.push(item.id);
    this.lastGacha = { id: item.id, name: item.name, slot: item.slot, rarity, duplicate, refund, at: Date.now() };
    return this.lastGacha;
  }

  equip(slot, id) {
    if (slot === 'top' || slot === 'bottom') { // clothes are always available; "take off" = back to the default
      if (id && !CLOTHES.some(c => c.slot === slot && c.id === id)) return false;
      this.equipped[slot] = id || DEFAULT_CLOTHES[slot];
      return true;
    }
    if (!['hat', 'face', 'back'].includes(slot)) return false;
    if (id && (!this.owned.includes(id) || ACCESSORY_BY_ID[id]?.slot !== slot)) return false;
    this.equipped[slot] = id || null;
    return true;
  }

  snapshot() {
    return { level: this.level, xp: this.xp, xpNext: this.xpNext, coins: this.coins, streakDays: this.streakDays,
      daysTogether: this.daysTogether, pomodorosTotal: this.pomodorosTotal, fedTotal: this.fedTotal, yeetsTotal: this.yeetsTotal };
  }
  serialize() {
    return { xp: this.xp, level: this.level, coins: this.coins, streakDays: this.streakDays, lastActiveDay: this.lastActiveDay,
      firstDay: this.firstDay, pomodorosTotal: this.pomodorosTotal, fedTotal: this.fedTotal, yeetsTotal: this.yeetsTotal,
      petSeconds: this.petSeconds, owned: this.owned, equipped: this.equipped, dupStreak: this.dupStreak };
  }
  load(s) {
    if (!s) return;
    for (const k of ['xp', 'level', 'coins', 'streakDays', 'lastActiveDay', 'firstDay', 'pomodorosTotal', 'fedTotal', 'yeetsTotal', 'petSeconds', 'dupStreak']) if (s[k] != null) this[k] = s[k];
    if (Array.isArray(s.owned)) this.owned = s.owned.filter(id => ACCESSORY_BY_ID[id]);
    if (s.equipped) this.equipped = { hat: null, face: null, back: null, ...DEFAULT_CLOTHES, ...s.equipped };
  }
}
