// Pomodoro engine (timestamp based, survives hidden windows and restarts).
import { dayKey } from './util.js';

const num = (v, d, lo = 0.1, hi = 180) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export class Pomodoro {
  constructor(g) {
    this.g = g;
    this.phase = 'idle'; this.paused = false;
    this.endsAt = 0; this.remainingMs = 0; this.totalMs = 0;
    this.round = 0; this.rounds = 4; this.label = '';
    this.cfg = { focusMin: 25, breakMin: 5, longBreakMin: 15, rounds: 4 };
    this.today = { date: dayKey(), completed: 0, focusMin: 0 };
  }
  get active() { return this.phase !== 'idle'; }

  start(o = {}) {
    this.cfg = {
      focusMin: num(o.focusMin, this.cfg.focusMin), breakMin: num(o.breakMin, this.cfg.breakMin),
      longBreakMin: num(o.longBreakMin, this.cfg.longBreakMin), rounds: Math.round(num(o.rounds, this.cfg.rounds, 1, 12)),
    };
    this.label = String(o.label || '').slice(0, 40);
    this.round = 1; this.rounds = this.cfg.rounds;
    this._enter('focus', true);
  }
  _enter(phase, fresh = false) {
    const min = phase === 'focus' ? this.cfg.focusMin : phase === 'break' ? this.cfg.breakMin : this.cfg.longBreakMin;
    this.phase = phase; this.paused = false;
    this.totalMs = Math.round(min * 60000);
    this.endsAt = Date.now() + this.totalMs; this.remainingMs = this.totalMs;
    this.g.bus.emit('pomodoro.phase', { phase, round: this.round, rounds: this.rounds, fresh });
  }
  pause() { if (!this.active || this.paused) return; this.paused = true; this.remainingMs = Math.max(0, this.endsAt - Date.now()); this.g.bus.emit('pomodoro.pause', { paused: true }); }
  resume() { if (!this.paused) return; this.paused = false; this.endsAt = Date.now() + this.remainingMs; this.g.bus.emit('pomodoro.pause', { paused: false }); }
  stop() {
    if (!this.active) return;
    const was = this.phase;
    this.phase = 'idle'; this.paused = false;
    this.g.bus.emit('pomodoro.phase', { phase: 'idle', stopped: true, was });
  }
  skip() { if (this.active) this._complete(true); }

  rollDay() { const k = dayKey(); if (this.today.date !== k) this.today = { date: k, completed: 0, focusMin: 0 }; }

  update() {
    this.rollDay();
    if (!this.active) return;
    if (!this.paused) {
      this.remainingMs = Math.max(0, this.endsAt - Date.now());
      if (this.remainingMs <= 0) this._complete(false);
    }
  }

  _complete(skipped) {
    if (this.phase === 'focus') {
      const elapsed = this.totalMs - (this.paused ? this.remainingMs : Math.max(0, this.endsAt - Date.now()));
      const counts = !skipped || elapsed >= this.totalMs * 0.8;
      if (counts) {
        const mins = Math.round(this.cfg.focusMin);
        this.today.completed++; this.today.focusMin += mins;
        this.g.bus.emit('pomodoro.done', { round: this.round, rounds: this.rounds, focusMin: mins, label: this.label });
      }
      this._enter(this.round >= this.rounds ? 'longBreak' : 'break');
    } else if (this.phase === 'break') {
      this.round++;
      this.g.bus.emit('pomodoro.breakDone', { round: this.round });
      this._enter('focus');
    } else {
      this.phase = 'idle'; this.paused = false;
      this.g.bus.emit('pomodoro.phase', { phase: 'idle', finished: true });
      this.g.bus.emit('pomodoro.sessionDone', { rounds: this.rounds });
    }
  }

  snapshot() {
    return {
      phase: this.phase, paused: this.paused, remainingMs: this.remainingMs, totalMs: this.totalMs,
      round: this.round, rounds: this.rounds, label: this.label,
      completedToday: this.today.completed, focusMinToday: this.today.focusMin,
      defaults: { ...this.cfg },
    };
  }
  serialize() {
    return { phase: this.phase, paused: this.paused, endsAt: this.endsAt, remainingMs: this.remainingMs, totalMs: this.totalMs,
      round: this.round, rounds: this.rounds, label: this.label, cfg: this.cfg, today: this.today };
  }
  load(s) {
    if (!s) return;
    if (s.cfg) this.cfg = { ...this.cfg, ...s.cfg };
    if (s.today) this.today = s.today;
    this.rollDay();
    if (s.phase && s.phase !== 'idle') {
      const stillRunning = s.paused || s.endsAt > Date.now();
      if (stillRunning) {
        Object.assign(this, { phase: s.phase, paused: !!s.paused, endsAt: s.endsAt, remainingMs: s.remainingMs, totalMs: s.totalMs, round: s.round, rounds: s.rounds, label: s.label || '' });
      }
    }
  }
}
