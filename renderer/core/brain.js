// Brain: runs one behaviour task at a time, picks the next one by utility (needs, schedule, bond, cursor),
// and routes reactions (hits, petting, pokes, drags, fear) with a priority model.
import { Task, settle, cursorDist } from './kit.js';
import { BEHAVIORS, wakeRoutine } from './behaviors.js';
import { weighted, now } from './util.js';
import { lifeOptions, lifeForced } from './life.js';

export class Brain {
  constructor(g) {
    this.g = g;
    this.task = null; this.pending = null;
    this.history = []; this.lastRun = {};
    this.cryUntil = 0; this.nightGraceUntil = 0; this.napUntil = 0;
  }

  mark(name) { this.lastRun[name] = now(); }
  uptime() { return (now() - (this.bornAt ??= now())) / 1000; }
  cool(name, secs) { return now() - (this.lastRun[name] ?? -1e12) < secs * 1000; }
  get current() { return this.task && !this.task.done ? this.task : null; }

  start(name, args = {}, priOverride) {
    const def = BEHAVIORS[name];
    if (!def) { console.warn('[brain] unknown behaviour', name); return; }
    if (this.task && !this.task.done) this.task.cancel();
    const g = this.g, p = g.pet;
    p.clearEmotion(); p.lookTarget = null; p.allowEdge = false;
    if (!p.dragged) p.stopMoving();
    const body = def.fn(g, args);
    const gen = (function* () {
      if (def.wakes && p.asleep) yield* wakeRoutine(g, g.schedule.isNight ? 'grumpy' : 'nap');
      if (!def.airOK) yield* settle(g);
      yield* body;
    })();
    this.task = new Task(name, gen, priOverride ?? def.pri, def);
    this.mark(name);
    this.history.unshift(name);
    if (this.history.length > 8) this.history.length = 8;
  }

  canInterrupt(name, pri) {
    const cur = this.current;
    if (!cur) return true;
    if (cur.name === 'draggedReact') return name === 'draggedReact';
    if (pri >= cur.pri) return true;
    if (cur.name === 'hitReact' && pri >= 3) return true; // a sweet gesture stops the tears
    return false;
  }

  request(name, args = {}, pri) {
    const def = BEHAVIORS[name];
    if (!def) return;
    const p = pri ?? def.pri;
    if (this.canInterrupt(name, p)) this.start(name, args, p);
    else this.pending = { name, args, pri: p };
  }

  // end ambient/needs/focus tasks so pick() re-evaluates now (e.g. focus started, bedtime)
  interruptAmbient() {
    const cur = this.current;
    if (cur && cur.pri < 2 && !['sleeping', 'goSleep', 'pettedReact', 'eatGround'].includes(cur.name)) cur.cancel();
  }

  update(dt) {
    const g = this.g;
    const cur = this.current;
    if (g.ui.busy && cur && cur.pri === 0 && cur.name !== 'attend') this.start('attend');
    if (!this.current) {
      if (this.pending) { const p = this.pending; this.pending = null; this.start(p.name, p.args, p.pri); }
      else { const [name, args] = this.pick(); this.start(name, args); }
    }
    this.task.step(dt);
  }

  pick() {
    const g = this.g, p = g.pet, n = g.needs.v, sched = g.schedule.current, b = g.bond;
    if (p.asleep) return ['sleeping', {}];
    if (g.ui.busy) return ['attend', {}];
    if (g.pomodoro.phase === 'focus' && !g.pomodoro.paused) return ['focusRead', {}];
    const food = g.fx.items.find(i => i.landed && !i.gone && !i.forHer);
    if (food && !this.cool('eatGround', 15)) return ['eatGround', { item: food }];
    const inSession = g.pomodoro.active;
    const nightOk = Date.now() > this.nightGraceUntil;
    if (!inSession && g.schedule.bedtime && nightOk && n.energy < 92) return ['goSleep', {}];
    if (!inSession && n.energy < 8) return ['goSleep', { nap: !g.schedule.isNight }];
    if (!inSession && n.energy < 22 && !this.cool('goSleep', 20 * 60)) return ['goSleep', { nap: true }];
    const forced = lifeForced(g, this);
    if (forced) return forced;
    if (n.hunger < 18 && !this.cool('beg', 480)) return ['beg', { inPlace: p.staying }];
    if (p.staying) return ['stayIdle', {}];

    const mood = g.needs.mood, e = n.energy, st = b.stance;
    // only play under a cursor that's hovering/slow (not one that's busy working) so he doesn't eat clicks
    const cursorActive = g.world.cursorActive, near = cursorDist(g) < 260 && g.world.cursor.speed < 250;
    const calm = sched.kind === 'late' || sched.kind === 'night' || sched.kind === 'sleep' || sched.kind === 'bed';
    const work = sched.kind === 'work', play = sched.kind === 'evening';
    const busyMul = work ? 0.35 : play ? 1.4 : 1; // he's a polite work buddy, a menace at play time
    const friendly = true;
    const R = g.romance, today = new Date().toDateString(), hr = new Date().getHours() + new Date().getMinutes() / 60;
    const sunset = hr >= 17.5 && hr < 19.5, night = hr >= 20.5 || hr < 3, late = hr >= 23 || hr < 4;
    const opts = [
      ['idleQuirk', 3],
      ['wander', (e > 20 ? 3.2 : 0.8) * (calm ? 0.6 : 1) * (work ? 0.7 : 1)],
      ['sitAround', (e < 50 || calm ? 1.8 : 0.6) * (work ? 1.5 : 1)],
      ['chatter', this.cool('chatter', 90) ? 0 : 0.7],
      ['perch', g.settings.perchOnWindows && g.world.platforms.length && e > 30 && !this.cool('perch', 100) ? 1.6 : 0],
      ['playCursor', cursorActive && near && n.fun < 80 && e > 30 && mood > 35 && friendly && !this.cool('playCursor', 45) ? 2.6 * busyMul : 0],
      ['doodle', n.fun < 85 && !this.cool('doodle', 7 * 60) ? 0.7 : 0],
      ['peek', !this.cool('peek', 5 * 60) ? (friendly ? 0.5 : 1.2) : 0],
      ['dance', mood > 65 && e > 35 && !calm && !this.cool('dance', 150) ? 0.9 * busyMul : 0],
      ['followCursor', cursorActive && !this.cool('followCursor', 60) ? 1.3 * (work ? 0.35 : 1) : 0],
      // boyfriend things
      ['giveGift', R.lastGiftDay !== today && !this.cool('giveGift', 40 * 60) && this.uptime() > 90 ? 1.2 : !this.cool('giveGift', 3 * 3600) ? 0.12 : 0],
      ['skyTogether', (sunset || night) && !this.cool('skyTogether', 40 * 60) ? 0.9 : 0],
      ['careReminder', !this.cool('careReminder', late ? 15 * 60 : 45 * 60) ? (late ? 1.6 : 0.35) : 0],
      ...lifeOptions(g, this),
    ];
    // a calm, busy man: less fooling around when work piles up or he's feeling low
    const I = g.inner;
    if (I && (I.tired || I.low)) for (const o of opts) if (['dance', 'playCursor', 'doodle', 'peek', 'wander'].includes(o[0])) o[1] *= 0.4;
    for (const o of opts) if (o[0] === this.history[0]) o[1] *= 0.35;
    const name = weighted(opts) || 'idleQuirk';
    return [name, opts.find(o => o[0] === name)?.[2] || {}];
  }

  // ---------------------------------------------------------------- reactions
  onHit(a) {
    const g = this.g, p = g.pet;
    g.bond.hit(a.strength);
    const cur = this.current;
    if (cur && cur.name === 'hitReact') { p.impulse('boop'); return; }
    if (cur && cur.name === 'draggedReact') return;
    this.start('hitReact', { strength: a.strength, dir: a.dir, streak: a.streak }, 4);
  }

  // the cursor brushed across him: he takes it as a light stroke (a small soft reaction now and then)
  onBrush(dir) {
    const g = this.g, p = g.pet;
    if (!this.cool('petTouch', 60)) { this.mark('petTouch'); g.inner.touch('pet'); }
    if (p.asleep || p.dragged || this.cool('brushed', 8)) return;
    const cur = this.current;
    if (cur && cur.pri >= 1) { p.emote('blush'); this.mark('brushed'); return; }
    this.mark('brushed');
    this.request('brushed', { dir }, 1);
  }

  onFlinch(dir) {
    if (this.cool('flinch', 4)) return;
    const cur = this.current;
    if (cur && cur.pri > 0) return;
    if (this.g.pet.asleep) return;
    this.request('flinch', { dir }, 1);
  }

  onPetting(on) {
    const g = this.g, p = g.pet;
    if (!on) return;
    if (!this.cool('petTouch', 60)) { this.mark('petTouch'); g.inner.touch('pet'); }
    if (g.romance.offer) { g.romance.offer.taken = true; return; }
    if (p.asleep) { p.emote('heart'); return; }
    const cur = this.current;
    if (cur && (cur.name === 'hitReact' || cur.name === 'pettedReact' || cur.name === 'draggedReact')) return;
    if (!cur || cur.pri < 1.6 || cur.name === 'flee') this.start('pettedReact', {}, 1.6); // a gentle hand calms a fleeing dino
  }

  onPoke({ count }) {
    const g = this.g, p = g.pet;
    if (g.romance.offer) { g.romance.offer.taken = true; return; } // you took what he was holding out
    if (p.asleep) {
      if (count >= 2) this.request('wakeUp', {}, 3);
      else { p.impulse('boop'); g.speech.say('sleep_poke', { force: true }); }
      return;
    }
    if (g.pomodoro.phase === 'focus' && !g.pomodoro.paused) {
      p.impulse('boop'); g.sound('boop', { volume: 0.5 });
      g.speech.say('poke_focus', { force: true, quietOk: true });
      return;
    }
    if (count >= 7) { p.setEmotion('cheeky', 2.5); g.speech.say('poke_spam', { force: true }); return; } // no more "getting hit"
    if (count >= 4) {
      p.setEmotion('cheeky', 2.5); p.emote('sweat'); g.sound('poke');
      g.speech.say('poke_spam', { force: true });
      return;
    }
    g.sound('boop');
    const cur = this.current;
    if (!cur || cur.pri === 0) this.start('poked', {}, 1); else p.impulse('boop');
    if (Math.random() < 0.35) g.speech.say('poke', {});
  }

  onDragStart() { this.start('draggedReact', {}, 5); }

  // fear: the cursor came into his personal space
  onCursorIntrude(speed) {
    const g = this.g, p = g.pet, st = g.bond.stance;
    if (p.asleep || p.dragged || !p.grounded) return;
    const cur = this.current;
    if (cur && cur.pri >= 1.6) return;
    if (st === 'scared') { if (!this.cool('flee', 2.5)) this.start('flee', {}, 1.7); }
    else if (st === 'wary' && speed > 350 && !this.cool('flinch', 3)) this.request('flinch', { dir: Math.sign(p.x - g.world.cursor.x) }, 1);
  }

  get activity() {
    const g = this.g, cur = this.current, p = g.pet;
    if (p.asleep) return { id: p.sleepKind === 'nap' ? 'napping' : 'sleeping', label: p.sleepKind === 'nap' ? '午睡中' : '睡觉中' };
    if (p.dragged) return { id: 'dragged', label: '被你拎着' };
    if (!cur) return { id: 'idle', label: '在你身边待着' };
    const ph = g.pomodoro.phase;
    if (cur.pri === 0 && (ph === 'break' || ph === 'longBreak')) return { id: 'break', label: '陪你休息' };
    if (cur.pri === 0 && p.flying) return { id: 'flying', label: '飘在空中' };
    return { id: cur.meta.activity || 'idle', label: cur.meta.label || '在你身边待着' };
  }
}
