// Speech manager: picks lines, avoids repeats, respects speech frequency and quiet focus.
import { LINES } from './lines.js';
import { t, lang } from '../shared/i18n.js';

const FREQ = { off: 0, low: 0.4, quiet: 0.35, less: 0.45, normal: 1, high: 1.8, chatty: 1.8 };

export class Speech {
  constructor(g) { this.g = g; this.recent = []; this.lastAmbient = 0; this.lastAny = 0; }

  line(key, vars = {}) {
    const pool = LINES[key];
    if (!pool || !pool.length) return null;
    let options = pool.filter(l => !this.recent.includes(l));
    if (!options.length) options = pool;
    const raw = options[Math.floor(Math.random() * options.length)];
    this.recent.push(raw); if (this.recent.length > 14) this.recent.shift();
    const g = this.g;
    const d = new Date();
    const en = lang === 'en';
    const time = en ? `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : `${d.getHours()}点${d.getMinutes() ? d.getMinutes() + '分' : ''}`;
    const v = { boss: '你', name: g.name, level: g.progress?.level, time, ...vars };
    const MEAL = en ? { breakfast: 'breakfast', lunch: 'lunch', snack: 'afternoon tea', dinner: 'dinner', supper: 'a late-night snack' }
      : { breakfast: '早餐', lunch: '午餐', snack: '下午茶', dinner: '晚餐', supper: '夜宵' };
    // translate the line as written (with its {placeholders}), then fill them in
    const out = t(raw).replace(/\{(\w+)\}/g, (_, k) => {
      const val = v[k] ?? '';
      return k === 'meal' ? (MEAL[val] || String(val)) : t(String(val));
    });
    return en ? out.replace(/^([^A-Za-z]*)([a-z])/, (_, a, b) => a + b.toUpperCase()) : out;
  }

  // opts: force (direct response), ambient (self-initiated chatter), vars, mood, duration
  say(key, opts = {}) {
    const g = this.g, t = performance.now();
    const f = FREQ[g.settings.speechFrequency] ?? 1;
    if (f === 0 && !opts.critical) return null;
    if (!g.pet.visible) return null;
    const focusQuiet = g.pomodoro.phase === 'focus' && !g.pomodoro.paused && g.settings.quietFocus;
    if (opts.ambient) {
      if (focusQuiet) return null;
      if (Math.random() > Math.min(1, 0.55 * f)) return null;
      if (t - this.lastAmbient < 14000 / f) return null;
      this.lastAmbient = t;
    } else if (!opts.force) {
      if (t - this.lastAny < 1200) return null;
      if (Math.random() > Math.min(1, 0.85 * f)) return null;
    }
    if (focusQuiet && !opts.force && !opts.quietOk) return null;
    const text = this.line(key, opts.vars);
    if (!text) return null;
    this.lastAny = t;
    const duration = opts.duration || Math.max(1800, 1000 + text.length * 55);
    try { return g.ui.say(text, { mood: opts.mood || g.pet.currentEmotion(g.needs.baseEmotion()), duration, priority: opts.force ? 2 : 1 }); }
    catch (e) { console.error(e); return null; }
  }
}
