// Persistence: collect / apply the save, autosave, flush on quit.
import { DEFAULT_SETTINGS } from './settings.js';
import { stashCharacter, loadCharacters } from './characters.js';

const VERSION = 1;

export class SaveSystem {
  constructor(g) { this.g = g; this._t = null; this.lastSeen = null; }

  collect() {
    const g = this.g;
    return {
      v: VERSION, name: g.name, character: g.character, chars: stashCharacter(g), lastSeen: Date.now(),
      settings: g.settings,
      needs: g.needs.serialize(), bond: g.bond.serialize(),
      progress: g.progress.serialize(), pomodoro: g.pomodoro.serialize(),
      pet: { x: Math.round(g.pet.x), asleep: g.pet.asleep, sleepKind: g.pet.sleepKind, sleepStarted: g.pet.sleepStarted },
      inner: g.inner.serialize(),
      brain: { nightGraceUntil: g.brain.nightGraceUntil, napUntil: g.brain.napUntil },
      romance: { received: g.romance.received.slice(-200), hugs: g.romance.hugs, talks: g.romance.talks.slice(-10), lastGiftDay: g.romance.lastGiftDay },
    };
  }

  async load() {
    const g = this.g;
    let s = null;
    try { s = await g.host.store.load(); } catch (e) { console.error(e); }
    if (!s || s.v !== VERSION) return null;
    g.name = s.name && s.name !== 'Cookie' ? s.name : g.name; // the old default becomes his new default
    loadCharacters(g, s);
    if (s.romance) Object.assign(g.romance, s.romance, { offer: null });
    Object.assign(g.settings, DEFAULT_SETTINGS, s.settings || {});
    g.needs.load(s.needs); g.bond.load(s.bond);
    g.progress.load(s.progress); g.pomodoro.load(s.pomodoro);
    if (s.brain) { g.brain.nightGraceUntil = s.brain.nightGraceUntil || 0; g.brain.napUntil = s.brain.napUntil || 0; }
    this.lastSeen = s.lastSeen || null;
    const away = s.lastSeen ? Date.now() - s.lastSeen : 0;
    if (away > 60000) { g.needs.catchUp(away); g.bond.catchUp(away); }
    g.inner.load(s.inner, g.progress.daysTogether);
    g.inner.catchUp(away); g.inner.opened();
    return s;
  }

  async now() {
    try { await this.g.host.store.save(this.collect()); } catch (e) { console.error('[save]', e); }
  }
  soon() { clearTimeout(this._t); this._t = setTimeout(() => this.now(), 1500); }
  start() {
    setInterval(() => this.now(), 20000);
    this.g.host.onFlush?.(async () => { await this.now(); this.g.host.flushed?.(); });
    addEventListener('beforeunload', () => { try { this.g.host.store.save(this.collect()); } catch {} });
  }
}
