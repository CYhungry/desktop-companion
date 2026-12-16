// All of Cookie's behaviours, as coroutines (see kit.js). Registry at the bottom.
import { FOOD_BY_ID } from '../shared/catalog.js';
import { once, waitEvent, awaitP, settle, walk, jump, hop, fly, getDown, goFloor, goTo, nearCursor, cursorDist } from './kit.js';
import { rand, chance, clamp, now, pick, weighted, fmtBytes } from './util.js';
import { giveGift, skyTogether, cook, hugYou, praiseYou, holdHand, careReminder, checkWatch } from './boyfriend.js';
import { LIFE_BEHAVIORS } from './life.js';

const isNight = g => g.schedule.isNight;

// ======================================================================= ambient
function* idleQuirk(g) {
  const p = g.pet;
  p.play('idle');
  yield rand(1.5, 4);
  const e = g.needs.v.energy, mood = g.needs.mood, near = nearCursor(g, 260);
  const q = weighted([
    ['scratch_head', 1], ['stretch', e < 60 ? 2 : 0.8], ['yawn', e < 45 ? 3 : 0.3], ['hum', 1.5],
    ['watch', 2.2], ['glance', near ? 1.6 : 0.3], ['sneeze', 0.15], ['wave', near && mood > 50 ? 0.8 : 0], ['look', 2],
  ]);
  switch (q) {
    case 'hum': p.play('hum'); p.emote('notes'); yield rand(2.5, 4); break;
    case 'look': p.face(-p.facing); yield rand(1, 2); p.face(-p.facing); break;
    case 'watch': yield* checkWatch(g); break;
    case 'glance': // looks at you, looks away, a little blush
      p.faceToward(g.world.cursor.x); p.setEmotion('love', 1.5); yield 1.2;
      p.face(-p.facing); p.emote('blush'); yield 1; p.clearEmotion(); break;
    case 'wave':
      p.faceToward(g.world.cursor.x);
      yield* once(g, q);
      g.speech.say('wave', { ambient: true });
      break;
    case 'yawn': yield* once(g, 'yawn'); g.sound('yawn', { volume: 0.5 }); if (e < 30) g.speech.say('sleepy', { ambient: true }); break;
    case 'sneeze': yield* once(g, 'sneeze'); g.sound('sneeze', { volume: 0.6 }); break;
    default: yield* once(g, q);
  }
  g.needs.add({ fun: 1 }); // he amuses himself a little
  p.play('idle');
  yield rand(0.8, 2.5);
}

function* wander(g) {
  const p = g.pet, W = g.world.W, pl = p.platform;
  let tx;
  if (pl && pl.kind !== 'floor') tx = rand(pl.x1 + 10, pl.x2 - 10);
  else {
    const span = Math.min(W * 0.45, 170 * p.scale);
    tx = clamp(p.x + rand(-span, span), 60, W - 60);
    if (Math.abs(tx - p.x) < 60) tx = clamp(p.x + (tx < p.x ? -1 : 1) * 140, 60, W - 60);
  }
  const e = g.needs.v.energy, mood = g.needs.mood, wind = g.schedule.current.kind === 'wind';
  const mode = weighted([['walk', 6], ['run', e > 55 && !wind ? 1.6 : 0], ['sneak', 0.8], ['strut', mood > 78 ? 1.5 : 0], ['sulk_walk', mood < 30 ? 3 : 0]]);
  if (chance(0.25)) g.speech.say('idle', { ambient: true });
  const ok = yield* walk(g, tx, mode);
  if (ok && mode === 'run' && chance(0.07)) {
    yield* once(g, 'trip', {}, 2.5); g.sound('hit', { volume: 0.4 }); g.speech.say('faceplant', { ambient: true });
  }
  p.play('idle');
  yield rand(0.5, 2);
}

function* sitAround(g) {
  const p = g.pet;
  yield* once(g, 'sit_down', {}, 1);
  p.play('sit');
  const end = now() + rand(6, 14) * 1000;
  while (now() < end) {
    yield rand(1.5, 3.5);
    if (g.needs.v.energy < 30 && chance(0.4)) { p.play('doze'); p.setEmotion('sleepy'); yield rand(4, 8); p.play('sit'); p.clearEmotion(); }
    else if (chance(0.25)) { p.play('hum'); p.emote('note'); yield 2; p.play('sit'); }
  }
  yield* once(g, 'stand_up', {}, 1);
}

function* chatter(g) {
  const p = g.pet, n = g.needs.v;
  p.faceToward(g.world.cursor.x);
  const key = n.fun < 30 ? 'bored' : n.hunger < 35 ? 'hungry' : n.energy < 30 ? 'sleepy'
    : g.bond.stance === 'adoring' && chance(0.4) ? 'adore' : 'idle';
  g.speech.say(key, { ambient: true });
  yield* once(g, pick(['wave', 'nod', 'nod', 'shrug']), {}, 2);
  p.play('idle');
  yield rand(1.5, 3);
}

function* perch(g) {
  const p = g.pet;
  const target = g.world.randomPerch(p.platform?.id);
  if (!target) return;
  p.setEmotion('excited', 2);
  const ok = yield* fly(g, target.x, target.p.y, target.p);
  if (!ok || !p.grounded || p.platform?.kind !== 'window') return;
  g.speech.say('perch', { ambient: true });
  yield* once(g, 'sit_down', {}, 1);
  p.play('sit');
  g.needs.add({ fun: 4 }); // great view up here
  const end = now() + rand(10, 25) * 1000;
  while (now() < end && p.grounded && p.platform?.kind === 'window') {
    yield rand(2, 5);
    if (!p.grounded) break;
    if (chance(0.25) && nearCursor(g, 400)) { yield* once(g, 'wave'); p.play('sit'); }
    else if (chance(0.25)) { p.play('hum'); p.emote('notes'); yield 2; p.play('sit'); }
  }
  if (!p.grounded) return; // fell (window moved / closed)
  yield* once(g, 'stand_up', {}, 1);
  if (chance(0.4) && p.platform?.kind === 'window') yield* walk(g, rand(p.platform.x1 + 10, p.platform.x2 - 10), 'strut');
  if (p.platform?.kind === 'window' && chance(0.6)) yield* getDown(g, rand(100, g.world.W - 100));
}

// excited bouncing around the cursor
function* playCursor(g, a = {}) {
  const p = g.pet, c = g.world.cursor;
  p.setEmotion('excited');
  g.speech.say('chase', a.forced ? { force: true } : { ambient: true });
  const end = now() + (a.forced ? rand(14, 20) : rand(8, 14)) * 1000;
  let lastNear = now();
  while (now() < end) {
    if (!p.grounded) { yield () => p.grounded; continue; }
    const d = cursorDist(g);
    if (d < 450) lastNear = now();
    if (now() - lastNear > (a.forced ? 5000 : 3000)) break;
    const dx = c.x - p.x;
    if (Math.abs(dx) > 45) {
      p.walkTo(c.x - Math.sign(dx) * 20, 'run'); p.play('run');
      yield 0.25;
      continue;
    }
    p.stopMoving(); p.faceToward(c.x);
    const above = p.y - c.y;
    if (above > p.h * 0.7 && above < p.h * 4) {
      const height = clamp(above - p.h * 0.6, 30, 260);
      g.sound('boing', { volume: 0.45 });
      yield* jump(g, clamp(dx * 3, -220, 220), -Math.sqrt(2 * 2400 * height));
      if (cursorDist(g) < p.h * 0.75) { g.speech.say('chase_caught', { ambient: true }); p.emote('hearts'); g.needs.add({ fun: 3 }); g.bond.gentlePlay(0.6); }
    } else {
      yield* hop(g, rand(22, 45));
      p.emote(chance(0.5) ? 'sparkle' : 'note');
    }
    g.needs.add({ fun: 1.2 });
  }
  p.stopMoving();
  if (p.grounded) yield* once(g, chance(0.5) ? 'nod' : 'wave');
}

function* doodle(g) {
  const p = g.pet, W = g.world.W;
  const room = 30 * p.scale + 40;
  if ((p.facing > 0 && p.x + room > W - 10) || (p.facing < 0 && p.x - room < 10)) p.face(-p.facing);
  p.setProp('crayon'); g.sound('pop', { volume: 0.4 });
  p.play('doodle'); p.setEmotion('focused');
  const d = g.fx.startDoodle(p);
  try {
    yield () => d.done;
    p.setProp(null);
    yield 0.3;
    p.setEmotion('proud', 3);
    yield* once(g, 'cheer');
    g.speech.say('doodle', { force: true });
    g.needs.add({ fun: 12 });
    yield 1.5;
  } finally { p.setProp(null); d.done = true; }
}

function* peek(g) {
  const p = g.pet, W = g.world.W;
  const side = p.x < W / 2 ? -1 : 1;
  yield* goFloor(g, side < 0 ? p.halfW + 4 : W - p.halfW - 4, 'sneak');
  p.allowEdge = true;
  try {
    yield* walk(g, side < 0 ? 6 : W - 6, 'sneak', 0.8);
    p.face(-side);
    p.play('peek');
    g.speech.say('peek', { ambient: true });
    const end = now() + rand(10, 18) * 1000;
    let found = false;
    while (now() < end) { yield 0.1; if (nearCursor(g, 170)) { found = true; break; } }
    const inX = side < 0 ? p.halfW + 30 : W - p.halfW - 30;
    if (found) {
      yield* walk(g, inX, 'walk');
      p.allowEdge = false;
      p.faceToward(g.world.cursor.x);
      p.setEmotion('love', 2); p.emote('blush');
      g.speech.say('peek_found', { force: true });
      g.needs.add({ fun: 10 });
      yield* once(g, 'nod');
    } else {
      g.speech.say('peek_bored', { ambient: true });
      yield* walk(g, inX, 'walk');
    }
  } finally { p.allowEdge = false; }
}

function* dance(g, a = {}) {
  const p = g.pet;
  p.play('dance'); p.setEmotion('happy');
  g.speech.say('dance', a.forced ? { force: true } : { ambient: true });
  const end = now() + (a.forced ? rand(5, 7) : rand(3.5, 6)) * 1000;
  let i = 0;
  while (now() < end) { yield 0.8; p.emote('note'); if (i++ % 2 === 0) g.sound('happy', { volume: 0.18, pitch: rand(-2, 4) }); }
  g.needs.add({ fun: 8 });
  yield* once(g, 'cheer');
}

function* sulk(g, a = {}) {
  const p = g.pet, c = g.world.cursor;
  const away = p.x < c.x ? -1 : 1;
  yield* walk(g, p.x + away * rand(60, 140), 'sulk_walk');
  p.face(away);
  yield* once(g, 'sit_down', {}, 1);
  p.play('sulk'); p.setEmotion('sulky');
  g.speech.say('sulk', a.forced ? { force: true } : { ambient: true });
  yield a.short ? rand(4, 7) : rand(8, 15);
  yield* once(g, 'stand_up', {}, 1);
}

// adoring: follows the cursor around and snuggles it
function* followCursor(g) {
  const p = g.pet, c = g.world.cursor;
  p.setEmotion('love');
  g.speech.say(chance(0.5) ? 'follow' : 'adore', { ambient: true });
  const end = now() + rand(10, 20) * 1000;
  let still = now();
  while (now() < end) {
    // up the screen: fly right to the pointer and float beside it
    if (c.y < g.world.floorY - p.h * 1.1) {
      if (!p.flying && !p.grounded) { yield () => p.grounded; continue; }
      const tx = clamp(c.x + (c.x > p.x ? -34 : 34), 40, g.world.W - 40), ty = c.y + p.h * 0.5;
      if (Math.hypot(tx - p.x, ty - p.y) > 30) {
        if (!p.flying) yield* fly(g, tx, ty, null, 1.6);
        else { p.flyTo(tx, ty, null, 1.6); if (p.action !== 'fly') p.play('fly'); }
        still = now(); yield 0.25; continue;
      }
      p.faceToward(c.x);
      if (c.speed < 40 && now() - still > 900) {
        p.play('snuggle'); p.emote('hearts'); g.sound('heart', { volume: 0.35 });
        g.needs.add({ affection: 2 }); g.bond.gentlePlay(0.3);
        yield rand(1.8, 2.6); still = now(); continue;
      }
      if (c.speed >= 40) still = now();
      if (p.action !== 'float') p.play('float');
      yield 0.2; continue;
    }
    if (p.flying) { yield* fly(g, clamp(c.x + (c.x > p.x ? -40 : 40), 40, g.world.W - 40), g.world.floorY, g.world.floor); continue; }
    if (!p.grounded) { yield () => p.grounded; continue; }
    const dx = c.x - p.x, dist = Math.abs(dx);
    if (dist > 70) {
      const mode = dist > 320 ? 'run' : 'walk';
      p.walkTo(c.x - Math.sign(dx) * 40, mode); p.play(mode);
      still = now();
      yield 0.3;
      continue;
    }
    p.stopMoving(); p.faceToward(c.x);
    const headY = p.y - p.h * 0.75;
    if (Math.abs(c.y - headY) < p.h * 0.7 && c.speed < 40) {
      if (now() - still > 900) {
        p.play('snuggle'); p.emote('hearts'); g.sound('heart', { volume: 0.35 });
        g.needs.add({ affection: 2 }); g.bond.gentlePlay(0.3);
        if (chance(0.3)) g.speech.say('adore', { ambient: true });
        yield rand(1.8, 2.6);
        still = now();
        continue;
      }
    } else still = now();
    p.play('idle');
    yield 0.2;
  }
  if (p.flying) yield* fly(g, p.x, g.world.floorY, g.world.floor, 1.2);
}

// wary / scared: keeps an eye on you
function* watchful(g) {
  const p = g.pet, scared = g.bond.stance === 'scared';
  p.play('idle'); p.setEmotion('scared', 0, scared ? 1 : 0.5);
  const end = now() + rand(4, 8) * 1000;
  while (now() < end) {
    yield rand(1, 2.5);
    if (chance(0.3)) p.emote(scared ? 'shiver' : 'sweat');
    if (scared && chance(0.25)) { p.play('cower'); yield rand(1.5, 3); p.play('idle'); }
  }
}

function* attend(g) {
  const p = g.pet;
  p.stopMoving();
  if (p.grounded) p.play('idle');
  yield () => !g.ui.busy;
}

function* stayIdle(g) {
  const p = g.pet;
  if (p.action !== 'sit') yield* once(g, 'sit_down', {}, 1);
  p.play('sit');
  const end = now() + rand(15, 30) * 1000;
  yield () => !p.staying || now() > end;
  if (!p.staying) yield* once(g, 'stand_up', {}, 1);
}

// ======================================================================= fear
function* cower(g, secs) {
  const p = g.pet;
  p.play('cower'); p.setEmotion('scared'); p.emote('shiver');
  g.sound('shiver', { volume: 0.35 });
  g.speech.say('scared_cower', { ambient: true });
  const end = now() + (secs || rand(2.5, 4.5)) * 1000;
  yield () => now() > end && !nearCursor(g, Math.max(120, g.bond.personalSpace * 0.8));
  p.play('idle');
}

function* flee(g) {
  const p = g.pet, c = g.world.cursor, W = g.world.W;
  g.brain.mark('flee');
  p.setEmotion('scared'); g.sound('gasp'); p.emote('exclaim');
  g.speech.say('scared_flee', { ambient: true });
  const dir = c.x < p.x ? 1 : -1;
  const pl = p.platform;
  const cornered = pl && pl.kind !== 'floor'
    ? (dir > 0 ? pl.x2 - p.x < 60 : p.x - pl.x1 < 60)
    : (dir > 0 && p.x > W - 140) || (dir < 0 && p.x < 140);
  if (cornered) {
    const perch = g.world.randomPerch(p.platform?.id);
    if (perch && g.settings.perchOnWindows && Math.abs(perch.x - c.x) > 220 && g.needs.v.energy > 15) {
      yield* fly(g, perch.x, perch.p.y, perch.p, 1.3);
    } else { yield* cower(g); return; }
  } else {
    p.emote('sweat');
    yield* walk(g, p.x + dir * rand(220, 380), 'flee');
  }
  p.faceToward(c.x);
  p.play('cower'); p.emote('shiver');
  yield rand(1.2, 2.5);
  p.play('idle');
}

// ======================================================================= needs
function* beg(g, a = {}) {
  const p = g.pet, c = g.world.cursor;
  g.brain.mark('beg');
  if (g.bond.stance === 'scared') { p.play('idle'); p.emote('question'); g.speech.say('hungry', { ambient: true }); yield 3; return; }
  // walks over at meal time, otherwise only now and then (no trailing the cursor all afternoon); never while told to stay
  if (!a.inPlace && !p.staying && (a.meal || !g.brain.cool('begWalk', 900))) { g.brain.mark('begWalk'); yield* walk(g, c.x, 'walk'); }
  p.faceToward(c.x);
  g.sound('growl');
  p.play('beg'); p.setEmotion('hungry');
  if (a.meal) g.speech.say('meal_time', { force: true, vars: { meal: a.meal } });
  else g.speech.say('hungry', { force: true });
  p.emote('question');
  yield rand(4, 6);
}

function* goSleep(g, a = {}) {
  const p = g.pet;
  if (p.asleep) { yield* sleeping(g); return; }
  if (a.forced) g.brain.napUntil = Date.now() + 45 * 60000;
  if (!a.nap && !a.forced && p.platform && p.platform.kind !== 'floor') yield* getDown(g, p.x);
  yield* settle(g);
  { // leave room for the bed on both sides
    const half = 30 * p.scale, q = p.platform, lo = Math.max(0, q?.x1 ?? 0) + half, hi = Math.min(g.world.W, q?.x2 ?? g.world.W) - half;
    const x = lo < hi ? clamp(p.x, lo, hi) : p.x;
    if (Math.abs(x - p.x) > 2) { yield* walk(g, x, 'walk'); yield* settle(g); }
  }
  p.setEmotion('sleepy');
  yield* once(g, 'yawn', {}, 2); g.sound('yawn', { volume: 0.6 });
  g.speech.say(a.nap || a.forced ? 'nap' : 'bedtime', a.forced ? { force: true } : { ambient: true });
  yield* once(g, 'lie_down', {}, 1.5);
  p.asleep = true;
  p.sleepKind = (a.nap || a.forced) && !isNight(g) ? 'nap' : 'night';
  p.sleepStarted = Date.now();
  yield* sleeping(g);
}

function* sleeping(g) {
  const p = g.pet;
  p.asleep = true;
  if (!p.sleepStarted) p.sleepStarted = Date.now();
  p.setProp('pillow'); p.play('sleep');
  let nextZ = 0, nextSnore = now() + 2500, nextTalk = now() + rand(90, 240) * 1000;
  while (p.asleep) {
    yield 0.25;
    if (p.action !== 'sleep' && p.grounded) p.play('sleep');
    if (now() > nextZ) { p.emote('zzz'); nextZ = now() + 2300; }
    if (now() > nextSnore) { g.sound('snore', { volume: 0.22 }); nextSnore = now() + rand(5, 8) * 1000; }
    if (now() > nextTalk) { g.speech.say('sleep_talk', { ambient: true }); nextTalk = now() + rand(150, 400) * 1000; }
    const e = g.needs.v.energy, slept = Date.now() - p.sleepStarted, night = g.schedule.isNight;
    if (p.sleepKind === 'nap' && g.schedule.bedtime) p.sleepKind = 'night'; // evening nap rolls into bedtime
    if (p.sleepKind === 'nap') {
      const napDone = e >= 95 || (Date.now() > (g.brain.napUntil || 0) && slept > 25 * 60000 && e >= 70) || (!g.brain.napUntil && e >= 85 && slept > 5 * 60000);
      if (napDone) { yield* wakeRoutine(g, 'nap'); return; }
    } else if (!night && (e >= 60 || slept > 10 * 3600000)) { yield* wakeRoutine(g, 'morning'); return; }
    if (g.pomodoro.phase === 'focus' && !g.pomodoro.paused) { yield* wakeRoutine(g, 'nap'); return; } // up to study with you, not rude
  }
}

export function* wakeRoutine(g, kind = 'nap') {
  const p = g.pet;
  p.asleep = false; p.setProp(null); p.sleepStarted = 0;
  g.sound('bubble_pop', { volume: 0.6 });
  yield* once(g, 'wake_up', {}, 2.5);
  g.sound('wake', { volume: 0.6 });
  if (kind === 'grumpy') {
    p.setEmotion('cheeky', 6);
    g.speech.say('woken_grumpy', { force: true });
    g.needs.moodlet('woken', -10, 20); g.bond.wokenRudely();
    g.brain.nightGraceUntil = Date.now() + 30 * 60000;
  } else if (kind === 'food') {
    p.setEmotion('excited', 2); p.emote('exclaim');
  } else {
    yield* once(g, 'stretch', {}, 2.5);
    g.speech.say(kind === 'morning' ? 'wake_morning' : 'wake_nap', kind === 'morning' ? { force: true } : { ambient: true });
  }
  yield* once(g, 'stand_up', {}, 1.2);
}

function* wakeUp(g) {
  const p = g.pet;
  g.brain.napUntil = 0;
  if (!p.asleep) { g.speech.say('poke', { force: true }); return; }
  yield* wakeRoutine(g, isNight(g) ? 'grumpy' : 'nap');
}

// ======================================================================= food
function* eat(g, a = {}) {
  const p = g.pet, food = FOOD_BY_ID[a.food || a.item?.id];
  if (!food) return;
  if (p.asleep) yield* wakeRoutine(g, 'food');
  yield* settle(g);
  const W = g.world.W;
  const full = g.needs.v.hunger >= 93;
  let item = a.item && !a.item.gone ? a.item : null;
  if (!item) {
    if (full && !food.treat) { p.faceToward(g.world.cursor.x); g.speech.say('full', { force: true }); yield* once(g, 'shrug'); return; }
    let dropX = clamp(p.x + p.facing * rand(80, 130), 40, W - 40);
    if (Math.abs(dropX - p.x) < 50) dropX = clamp(p.x - p.facing * 100, 40, W - 40);
    item = g.fx.dropFood(food.id, dropX, Math.max(30, p.y - p.h - 160));
    g.sound('pop');
  }
  p.lookTarget = item;
  p.setEmotion(food.taste === 'hate' ? 'disgusted' : 'excited');
  if (food.taste !== 'hate') p.emote('exclaim');
  const offBite = g.pet.anim.on.bind(g.pet.anim);
  const onBite = () => { g.sound('eat', { volume: 0.55, pitch: rand(-1, 2) }); if (chance(0.4)) p.emote('crumbs'); };
  try {
    yield () => item.landed || item.gone;
    if (item.gone) return;
    let mode = food.taste === 'hate' ? 'walk' : 'run';
    if (g.bond.stance === 'scared') {
      const far = () => Math.hypot(g.world.cursor.x - item.x, g.world.cursor.y - item.y) > 220;
      if (!far()) g.speech.say('scared_sneak_food', { force: true });
      const end = now() + 12000;
      yield () => far() || now() > end;
      mode = 'sneak';
    }
    const side = Math.sign(p.x - item.x) || -p.facing;
    yield* goTo(g, item.x + side * p.w * 0.38, item.platform, mode);
    if (item.gone) return;
    p.faceToward(item.x);
    let grabbed = false;
    p.play('pickup', { onEnd: () => { grabbed = true; } });
    yield* waitEvent(g, 'grab', 1);
    g.fx.removeItem(item);
    p.lookTarget = null;
    p.setProp('food:' + food.id);
    yield () => grabbed || p.action !== 'pickup';

    if (food.taste === 'hate') { // junk food: confiscated, and he'll cook you something proper instead
      p.setEmotion('angry'); g.speech.say('eat_hate_see', { force: true });
      yield 1.4;
      p.face(-p.facing);
      p.play('throw');
      yield* waitEvent(g, 'release', 1.2);
      p.setProp(null); g.sound('throw');
      const hand = p.anim.getAnchor('hand');
      const tx = clamp(p.x + p.facing * rand(300, 500), 20, W - 20);
      g.fx.throwItem(food.id, hand, { x: tx, y: g.world.floorY - 10 }, 0.8, () => { g.fx.puff(tx, g.world.floorY, 6, '#C9B6FF'); g.sound('pop', { volume: 0.5 }); });
      yield 0.6;
      g.speech.say('eat_hate_refuse', { force: true }); p.setEmotion('smug', 3);
      yield* once(g, 'nod');
      return;
    }
    yield* once(g, 'sit_down', {}, 1);
    g.pet.anim.on('bite', onBite);
    p.play('eat');
    yield food.hunger > 30 ? 3.2 : 2.4;
    g.pet.anim.off('bite', onBite);
    p.setProp(null);
    yield* once(g, 'gulp', {}, 1.2); g.sound('gulp');
    g.needs.add({ hunger: food.hunger, fun: food.fun, energy: food.energy, affection: food.affection });
    g.bond.fed(food);
    g.progress.fedTotal++; g.progress.addXp(2); g.progress.markActive();
    g.bus.emit('fed', { food: food.id });
    if (food.taste === 'love') {
      g.needs.moodlet('yum', 12, 20);
      p.setEmotion('love', 3); p.emote('hearts'); g.sound('yum');
      g.speech.say('eat_love', { force: true });
      yield* once(g, 'stand_up', {}, 1); yield* once(g, 'cheer');
    } else if (food.taste === 'like') {
      p.setEmotion('happy', 2); g.sound('yum', { volume: 0.6 }); g.speech.say('eat_like', { force: true });
      yield* once(g, 'stand_up', {}, 1); yield* once(g, 'nod');
    } else if (food.taste === 'ok') {
      g.speech.say('eat_ok', { force: true });
      yield* once(g, 'stand_up', {}, 1); yield* once(g, 'shrug');
    } else {
      g.needs.moodlet('brave', 5, 30); g.needs.add({ affection: 6 });
      p.setEmotion('proud', 3); g.speech.say('eat_hate_brave', { force: true });
      yield* once(g, 'stand_up', {}, 1);
    }
    if (full) { g.speech.say('overfull', { force: true }); p.emote('sweat'); yield 1.2; }
    if (food.sugar) yield* sugarRush(g);
  } finally {
    g.pet.anim.off('bite', onBite);
    p.setProp(null); p.lookTarget = null;
    void offBite;
  }
}

function* sugarRush(g) {
  const p = g.pet, W = g.world.W;
  p.setEmotion('excited'); g.speech.say('sugar_rush', { force: true }); p.emote('stars');
  for (let i = 0; i < 4; i++) {
    const tx = i % 2 === 0 ? rand(W * 0.6, W - 60) : rand(60, W * 0.4);
    yield* walk(g, tx, 'run', 1.5);
    if (chance(0.4)) yield* hop(g, 40);
  }
  p.play('dizzy'); p.emote('stars'); g.sound('dizzy', { volume: 0.5 });
  yield 1.5;
  g.speech.say('sugar_crash', { force: true });
  g.needs.moodlet('crash', -6, 20); g.needs.add({ energy: -12 });
}

// ======================================================================= commands
function* comeHere(g, a = {}) {
  const p = g.pet, c = g.world.cursor;
  if (p.asleep) yield* wakeRoutine(g, isNight(g) ? 'grumpy' : 'nap');
  const st = g.bond.stance;
  const openMenu = function* () {
    if (!a.openMenu) return;
    g.ui.onPetClick?.({ x: p.x, y: p.y - p.h / 2, button: 0, summoned: true });
    yield 0.3;
    const end = now() + 30000;
    yield () => !g.ui.busy || now() > end;
  };
  if (p.flying && !p.flyTarget?.land) { p.fall(); }
  yield* settle(g);
  if (st === 'scared') {
    p.faceToward(c.x); g.speech.say('scared_call', { force: true });
    yield* cower(g, 2.5);
    yield* openMenu();
    return;
  }
  g.speech.say('come', { force: true });
  const high = c.y < g.world.floorY - p.h * 2.2;
  if (high && st !== 'wary') {
    yield* fly(g, c.x + (c.x > p.x ? -1 : 1) * p.w * 0.6, c.y + p.h * 0.55, null);
    p.play('float'); p.faceToward(c.x);
    yield* once(g, 'wave');
    p.play('float');
    if (a.openMenu) yield* openMenu(); else yield rand(1.5, 2.5);
    p.fall();
    yield () => p.grounded;
  } else {
    const gap = st === 'wary' ? 140 : 34;
    const tx = c.x + (c.x > p.x ? -gap : gap);
    yield* goFloor(g, tx, st === 'wary' ? 'sneak' : 'run');
    p.faceToward(c.x);
    yield* once(g, 'wave');
    yield* openMenu();
    if (st === 'adoring') { yield* once(g, 'hug'); p.emote('hearts'); }
  }
}

function* trick(g, a = {}) {
  const p = g.pet, name = a.name || 'roar';
  if (name === 'dance') { yield* dance(g, { forced: true }); return; }
  if (g.bond.stance === 'scared') { yield* cower(g, 2); return; }
  p.faceToward(g.world.cursor.x);
  const SND = { roar: 'roar', bleh: 'bleh', finger_guns: 'giggle', cartwheel: 'boing', wave: 'happy', sneeze: 'sneeze' };
  yield* once(g, name, {}, 3);
  g.sound(SND[name] || 'happy');
  g.speech.say(name, { force: true });
  g.needs.add({ fun: 4 }); g.progress.addXp(1); g.bond.gentlePlay(0.3);
  if (chance(0.5)) p.emote('sparkle');
}

function* patHead(g) {
  const p = g.pet;
  if (p.asleep) { p.emote('heart'); g.needs.add({ affection: 3 }); return; }
  p.play('petted'); p.setEmotion('love'); p.emote('hearts'); g.sound('pet');
  g.needs.add({ affection: 6, fun: 2 }); g.bond.pettedFor(3);
  g.speech.say('petted', { force: true });
  yield 2.2;
}

function* cleanBin(g) {
  const p = g.pet, host = g.host, W = g.world.W;
  if (p.asleep) yield* wakeRoutine(g, 'nap');
  g.binState.busy = true;
  let tempPlat = null, can = null;
  try {
    const info = yield* awaitP(host.bin.info(), 90);
    if (info) Object.assign(g.binState, { count: info.count, bytes: info.bytes, available: info.available !== false });
    if (!info || info.available === false) { g.ui.toast('打不开回收站', { kind: 'warn', icon: 'clean' }); return; }
    if (!info.count) { p.faceToward(g.world.cursor.x); yield* once(g, 'shrug'); g.speech.say('bin_empty_already', { force: true }); return; }
    p.stopMoving(); p.play('idle'); p.faceToward(g.world.cursor.x);
    const ok = yield* awaitP(g.ui.confirm({
      title: '清空回收站？',
      text: `${info.count.toLocaleString()} 个文件 · ${fmtBytes(info.bytes)}\n会永久删除，找不回来的。……确定？`,
      ok: '交给我', cancel: '留着', icon: 'clean', danger: true,
      count: info.count, bytes: info.bytes,
    }));
    if (!ok) { g.speech.say('bin_keep', { force: true }); return; }
    g.speech.say('bin_go', { force: true });
    const loc = yield* awaitP(host.bin.locate().catch(() => null), 20);
    let target;
    if (loc && loc.found) {
      target = { x: loc.x + loc.w / 2, y: loc.y + loc.h * 0.4, rect: { x: loc.x, y: loc.y, w: loc.w, h: loc.h } };
      const side = loc.x + loc.w + p.w + 40 < W ? 1 : -1;
      const standX = side > 0 ? loc.x + loc.w + p.w * 0.55 + 16 : loc.x - p.w * 0.55 - 16;
      const ledgeY = Math.round(loc.y + loc.h);
      if (ledgeY > g.world.floorY - 40) yield* goFloor(g, standX, 'walk');
      else {
        tempPlat = g.world.addTemp({ id: 'binLedge', x1: standX - 30, x2: standX + 30, y: Math.max(p.h + 4, ledgeY) });
        yield* fly(g, standX, tempPlat.y, tempPlat);
        yield* settle(g);
      }
      p.face(-side);
    } else {
      const cx = clamp(p.x + (p.x < W / 2 ? 230 : -230), 70, W - 70);
      can = g.fx.spawnCan(cx, g.world.floorY);
      g.sound('pop');
      yield 0.5;
      const standX = cx + (p.x < cx ? -1 : 1) * (p.w * 0.5 + 70);
      yield* goFloor(g, standX, 'walk');
      p.faceToward(cx);
      target = { x: cx, y: g.world.floorY - 10 * p.scale };
    }
    // pull out the bag
    p.play('pickup');
    yield* waitEvent(g, 'grab', 1);
    p.setProp('trashbag'); g.sound('pop', { volume: 0.5 });
    yield 0.35;
    if (info.bytes > 500 * 1024 * 1024 || info.count > 200) {
      g.speech.say('bin_heavy', { force: true }); p.emote('sweat'); p.play('carry');
      yield 1.3;
    }
    p.play('throw');
    yield* waitEvent(g, 'release', 1.5);
    p.setProp(null); g.sound('throw');
    const hand = p.anim.getAnchor('hand');
    let arrived = false;
    g.fx.throwItem('trashbag', hand, target, 0.75, () => { arrived = true; });
    yield () => arrived;
    g.fx.puff(target.x, target.y, 10); g.sound('trash');
    if (target.rect) g.fx.sparkleRect(target.rect);
    if (can) can.shake = 0.5;
    const res = yield* awaitP(host.bin.empty().catch(e => ({ ok: false, error: String(e) })), 60); // undefined = timed out
    if (res && res.ok) {
      Object.assign(g.binState, { count: 0, bytes: 0 });
      g.bus.emit('bin.done', { ok: true, count: info.count, bytes: info.bytes }); // UI shows the toast
      g.progress.addXp(4); g.progress.addCoins(1);
      g.speech.say('bin_done', { force: true });
      p.setEmotion('proud', 4);
      yield* once(g, 'cheer');
    } else {
      g.speech.say('bin_fail', { force: true });
      g.bus.emit('bin.done', { ok: false, error: res?.error || null });
      yield* once(g, 'shrug');
    }
    yield 0.8;
    if (tempPlat) yield* fly(g, clamp(p.x, 60, W - 60), g.world.floorY, g.world.floor);
  } finally {
    g.binState.busy = false;
    p.setProp(null);
    if (tempPlat) g.world.removeTemp(tempPlat);
    if (can) g.fx.despawnCan(can);
  }
}

// ======================================================================= focus (pomodoro)
function* focusRead(g) {
  const p = g.pet, W = g.world.W;
  if (p.asleep) yield* wakeRoutine(g, isNight(g) ? 'grumpy' : 'nap');
  yield* settle(g);
  if (p.x < 80 || p.x > W - 80) yield* walk(g, clamp(p.x, 100, W - 100));
  p.setEmotion('focused');
  yield* once(g, 'sit_down', {}, 1);
  const upside = chance(0.15);
  p.setProp(upside ? 'book_upside' : 'book');
  p.play('sit_read');
  let nextCheck = now() + rand(40, 90) * 1000;
  let upsideAt = upside ? now() + rand(25, 50) * 1000 : Infinity;
  try {
    while (g.pomodoro.phase === 'focus') {
      yield 0.5;
      if (!p.grounded) { yield* settle(g); p.play('sit_read'); }
      if (g.pomodoro.paused) {
        p.play('sit'); p.setEmotion('neutral');
        yield () => !g.pomodoro.paused || g.pomodoro.phase !== 'focus';
        p.play('sit_read'); p.setEmotion('focused');
        continue;
      }
      if (p.action !== 'sit_read' && p.action !== 'doze') p.play('sit_read');
      if (now() > upsideAt) {
        upsideAt = Infinity;
        p.setEmotion('surprised', 1.5);
        g.speech.say('focus_upside', { force: true });
        yield 1.4;
        p.setProp('book'); p.setEmotion('focused');
      }
      if (now() > nextCheck) {
        nextCheck = now() + rand(50, 120) * 1000;
        if (g.needs.v.energy < 45 && chance(0.6)) {
          p.play('doze'); p.setEmotion('asleep');
          yield rand(5, 12);
          if (g.pomodoro.phase !== 'focus') break;
          p.impulse('shake'); p.setEmotion('surprised', 1.2);
          p.play('sit_read');
          g.speech.say('focus_doze', { force: true });
          yield 1.2;
          p.setEmotion('focused');
        } else if (chance(0.4)) p.emote('sparkle');
      }
    }
  } finally { p.setProp(null); }
}

function* focusCelebrate(g, a = {}) {
  const p = g.pet;
  p.setProp(null);
  if (['sit_read', 'sit', 'doze'].includes(p.action)) yield* once(g, 'stand_up', {}, 1);
  p.setEmotion('proud');
  yield* once(g, 'cheer', {}, 2);
  g.fx.confetti(p.x, p.y - p.h, a.session ? 70 : 40);
  p.emote('confetti');
  g.speech.say(a.session ? 'session_done' : 'focus_done', { force: true });
  if (a.session) { yield* dance(g, { forced: true }); return; }
  yield 1.2;
  if (g.pomodoro.phase === 'break' || g.pomodoro.phase === 'longBreak') {
    yield* once(g, 'stretch', {}, 2.5);
    g.speech.say('break_start', { force: true });
  }
}

function* greet(g, a = {}) {
  const p = g.pet, c = g.world.cursor;
  if (g.bond.stance === 'scared') { p.faceToward(c.x); p.play('peek'); g.speech.say('welcome_back_scared', { force: true }); yield 2.5; return; }
  const h = new Date().getHours();
  const key = a.kind === 'return' ? 'welcome_back' : h < 11 ? 'hello_morning' : h < 18 ? 'hello_day' : h < 22 ? 'hello_evening' : 'hello_night';
  if (c.known && c.x > 0) yield* walk(g, c.x, 'run');
  p.faceToward(c.x);
  yield* once(g, 'wave'); g.sound('happy');
  p.emote('hearts');
  g.speech.say(key, { force: true });
  g.bond.greeted(); g.needs.add({ affection: 4 }); g.progress.markActive();
  if (g.bond.stance === 'adoring') yield* once(g, 'hug');
  yield 1;
}

// ======================================================================= reactions
function* poked(g) {
  yield* once(g, 'poked', {}, 1.5);
  g.pet.play('idle');
  yield 0.3;
}

function* flinch(g, a = {}) {
  const p = g.pet;
  p.setEmotion('surprised', 1.5); p.emote('exclaim');
  g.speech.say('flinch', { ambient: true });
  if (p.grounded) yield* hop(g, 18, (a.dir || 0) * 60);
  yield 0.5;
}

// your cursor brushed across him: read as a light stroke. 高冷 but he doesn't mind.
function* brushed(g, a = {}) {
  const p = g.pet;
  p.stopMoving?.();
  p.face(-(a.dir || p.facing));
  p.play('petted'); p.setEmotion('neutral');
  g.sound('pet', { volume: 0.25, pitch: rand(-2, 2) });
  if (chance(0.35)) p.emote('blush');
  if (chance(0.4)) g.speech.say('brushed', { ambient: true });
  yield 1.2;
  p.play('idle');
  yield 0.3;
}

function* pettedReact(g) {
  const p = g.pet;
  const wasScared = g.bond.stance === 'scared';
  if (wasScared) { p.play('cower'); p.setEmotion('scared'); g.speech.say('petted_scared', { force: true }); yield 1.2; }
  p.play('petted'); p.setEmotion('love');
  if (!wasScared) g.speech.say('petted', { ambient: true });
  let nextHeart = 0;
  const t0 = now();
  while (g.interaction.petting) {
    yield 0.1;
    if (p.action !== 'petted') p.play('petted');
    if (now() > nextHeart) { p.emote(chance(0.6) ? 'heart' : 'blush'); g.sound('pet', { volume: 0.3, pitch: rand(-2, 3) }); nextHeart = now() + 800; }
  }
  const secs = (now() - t0) / 1000;
  if (wasScared && g.bond.stance !== 'scared' && secs > 3) g.speech.say('trust_regained', { force: true });
  if (g.brain.history[1] === 'sulk') g.speech.say('sulk_end', { force: true });
  p.setEmotion('happy', 3); p.play('idle');
  yield 0.8;
}

// You smack him: he doesn't cry. He sees it coming, catches your hand, and teases you.
export function* hitReact(g, a = {}) {
  const p = g.pet;
  p.asleep = false; p.setProp(null); p.stopMoving();
  const streak = a.streak || 1;
  if (!a.fromThrow) {
    const dir = a.dir || -p.facing;
    p.face(-dir);
    if (streak >= 2 && chance(0.6)) {
      // a quick sidestep
      g.sound('whoosh', { volume: 0.4 });
      g.fx.puff(p.x, p.y - p.h / 2, 8, '#C9B6FF');
      if (p.grounded && (!p.platform || p.platform.kind === 'floor')) p.x = clamp(p.x + dir * 70, 60, g.world.W - 60);
      p.setEmotion('smug', 3);
      g.speech.say('time_dodge', { force: true });
    } else {
      p.impulse('hit', Math.min(1, a.strength || 1) * 0.5);
      g.sound('boop');
      g.fx.word('啪', p.x, p.y - p.h - 6, '#FF9EC4');
      p.setEmotion('cheeky', 3);
      g.speech.say('hit_catch', { force: true });
    }
    yield 0.5;
  }
  yield* once(g, 'shrug', {}, 1.2);
  p.faceToward(g.world.cursor.x);
  if (chance(0.4)) { p.emote('blush'); yield 0.6; }
  yield 0.6;
}

// picked up, dangled, thrown. He stays composed: a sigh while carried, and if you really throw him, he
// catches himself mid-air and lands neatly beside you. Real physics in pet.js; this decides how he reacts.
function* draggedReact(g) {
  const p = g.pet;
  p.asleep = false; p.setProp(null);
  p.play('dragged');
  p.setEmotion('cheeky');
  g.speech.say('dragged', { force: true });
  yield () => !p.dragged;

  const impacts = [];
  const off1 = g.bus.on('pet.impact', e => impacts.push(e));
  const off2 = g.bus.on('pet.land', e => impacts.push({ kind: 'land', speed: e.impact }));
  const v = Math.hypot(p.vx, p.vy);
  try {
    if (v > 1500) {
      g.sound('whoosh', { volume: 0.6 });
      g.speech.say('yeet', { force: true });
      g.progress.yeetsTotal++;
      // a hard throw: he flips out of it and lands neatly
      yield 0.25;
      if (!p.dragged && !p.grounded) {
        g.sound('boing', { volume: 0.5 });
        const c = g.world.cursor;
        g.fx.puff(p.x, p.y - p.h / 2, 8, '#C9B6FF');
        p.vx = 0; p.vy = 0;
        p.x = clamp(c.known ? c.x + (c.x > g.world.W / 2 ? -50 : 50) : p.x, 60, g.world.W - 60);
        p.y = g.world.floorY; p.landOn(g.world.floor, 0);
        g.fx.puff(p.x, p.y - p.h / 2, 8, '#FFE58A');
        p.setEmotion('smug', 3);
        yield 0.5;
        g.speech.say('time_dodge', { force: true });
        yield* once(g, 'shrug');
        return;
      }
    } else if (v > 600) g.sound('whoosh', { volume: 0.6 });
    let wallHandled = false;
    while (true) {
      yield;
      if (p.dragged) return;
      if (p.wall && !wallHandled) {
        wallHandled = true;
        p.play('splat', { side: p.wall.side });
        yield () => !p.wall || p.wall.phase === 'slide' || p.dragged;
        if (p.dragged) return;
        if (p.wall) { p.play('wall_slide'); g.speech.say('splat', { force: true }); }
        yield () => !p.wall || p.dragged;
        continue;
      }
      if (p.settled) break;
    }
  } finally { off1(); off2(); }

  let violence = 0;
  for (const im of impacts) {
    if (im.kind === 'wall') violence += im.speed / 1400;
    else if (im.kind === 'ceiling') violence += im.speed / 1200;
    else if (im.kind === 'bounce') violence += im.speed / 1500;
    else if (im.kind === 'land') violence += Math.max(0, (im.speed - 600) / 1200);
    else if (im.kind === 'wallBump') violence += 0.2;
  }
  violence = Math.min(4, violence);
  g.bond.roughThrow(violence);
  const rough = g.bond.roughRecent;
  const hadCeil = impacts.some(i => i.kind === 'ceiling');
  if (violence >= 1.1) {
    p.play('dizzy'); p.setEmotion('dizzy'); g.sound('dizzy', { volume: 0.6 });
    g.speech.say(hadCeil ? 'bonk' : 'dropped_dizzy', { force: true });
    yield rand(1.5, 2.2);
    p.clearEmotion();
    if (rough >= 3) { g.speech.say('yeet_too_much', { force: true }); p.setEmotion('cheeky', 3); yield 1.5; }
    else if (chance(0.5)) { yield* once(g, 'shrug'); g.speech.say('dropped_fun', { force: true }); }
    return;
  }
  g.needs.add({ fun: 4 });
  yield* once(g, chance(0.5) ? 'nod' : 'shrug');
  g.speech.say('dropped_fun', { force: true });
}

// ======================================================================= registry
// pri: 0 ambient · 1 needs/minor reactions · 1.5 focus · 1.6 petted · 1.7 flee · 2 celebrations
//      3 user commands · 4 hit · 5 dragged.   airOK: may start mid-air (else we settle first).
//      wakes: wake him first if asleep.
export const BEHAVIORS = {
  idleQuirk:      { fn: idleQuirk, pri: 0, activity: 'idle', label: '在你身边待着' },
  wander:         { fn: wander, pri: 0, activity: 'wandering', label: '随便走走' },
  sitAround:      { fn: sitAround, pri: 0, activity: 'idle', label: '坐着发呆' },
  chatter:        { fn: chatter, pri: 0, activity: 'idle', label: '跟你说话' },
  perch:          { fn: perch, pri: 0, activity: 'perching', label: '坐在窗口上看你' },
  playCursor:     { fn: playCursor, pri: 0, activity: 'playing', label: '陪你玩' },
  doodle:         { fn: doodle, pri: 0, activity: 'doodling', label: '在屏幕上画画' },
  peek:           { fn: peek, pri: 0, activity: 'peeking', label: '偷偷看你' },
  dance:          { fn: dance, pri: 0, activity: 'dancing', label: '跳舞' },
  sulk:           { fn: sulk, pri: 0, activity: 'sulking', label: '闹别扭' },
  followCursor:   { fn: followCursor, pri: 0, activity: 'following', label: '跟着你' },
  watchful:       { fn: watchful, pri: 0, activity: 'wary', label: '看着你' },
  attend:         { fn: attend, pri: 0, activity: 'idle', label: '在听你说' },
  stayIdle:       { fn: stayIdle, pri: 0, activity: 'staying', label: '原地等你' },
  checkWatch:     { fn: checkWatch, pri: 0, activity: 'idle', label: '看了一眼怀表' },
  careReminder:   { fn: careReminder, pri: 0.5, activity: 'caring', label: '提醒你照顾自己' },
  giveGift:       { fn: giveGift, pri: 0.8, activity: 'gift', label: '给你准备礼物' },
  skyTogether:    { fn: skyTogether, pri: 0.8, activity: 'sky', label: '陪你看天空' },
  beg:            { fn: beg, pri: 1, activity: 'begging', label: '叫你吃饭' },
  goSleep:        { fn: goSleep, pri: 1, activity: 'sleeping', label: '准备睡觉' },
  sleeping:       { fn: sleeping, pri: 1, activity: 'sleeping', label: '睡觉中', airOK: true },
  eatGround:      { fn: (g, a) => eat(g, a), pri: 1, activity: 'eating', label: '吃东西' },
  poked:          { fn: poked, pri: 1, activity: 'idle', label: '被你戳了' },
  brushed:        { fn: brushed, pri: 1, activity: 'petted', label: '被你碰了一下' },
  flinch:         { fn: flinch, pri: 1, activity: 'idle', label: '吓了一跳', airOK: true },
  focusRead:      { fn: focusRead, pri: 1.5, activity: 'reading', label: '陪你专注' },
  pettedReact:    { fn: pettedReact, pri: 1.6, activity: 'petted', label: '被你摸头' },
  flee:           { fn: flee, pri: 1.7, activity: 'fleeing', label: '走开' },
  focusCelebrate: { fn: focusCelebrate, pri: 2, activity: 'celebrating', label: '夸你' },
  greet:          { fn: greet, pri: 2, activity: 'greeting', label: '迎接你', wakes: false },
  eat:            { fn: eat, pri: 3, activity: 'eating', label: '吃你给的东西' },
  comeHere:       { fn: comeHere, pri: 3, activity: 'coming', label: '走向你', airOK: true },
  trick:          { fn: trick, pri: 3, activity: 'playing', label: '陪你玩', wakes: true },
  playChase:      { fn: g => playCursor(g, { forced: true }), pri: 3, activity: 'playing', label: '陪你玩追逐', wakes: true },
  danceCmd:       { fn: g => dance(g, { forced: true }), pri: 3, activity: 'dancing', label: '跳舞', wakes: true },
  patHead:        { fn: patHead, pri: 3, activity: 'petted', label: '被你摸头', airOK: true },
  sleepCmd:       { fn: g => goSleep(g, { forced: true }), pri: 3, activity: 'sleeping', label: '去睡觉' },
  wakeUp:         { fn: wakeUp, pri: 3, activity: 'waking', label: '醒来', airOK: true },
  cleanBin:       { fn: cleanBin, pri: 3, activity: 'cleaning', label: '帮你倒垃圾' },
  giftCmd:        { fn: g => giveGift(g, { forced: true }), pri: 3, activity: 'gift', label: '给你准备礼物', wakes: true },
  skyCmd:         { fn: (g, a) => skyTogether(g, { ...a, forced: true }), pri: 3, activity: 'sky', label: '陪你看天空', wakes: true },
  cook:           { fn: cook, pri: 3, activity: 'cooking', label: '给你做饭', wakes: true },
  hugYou:         { fn: hugYou, pri: 3, activity: 'hug', label: '抱抱你', wakes: true },
  praiseYou:      { fn: praiseYou, pri: 3, activity: 'praise', label: '夸你', wakes: true },
  holdHand:       { fn: holdHand, pri: 3, activity: 'hand', label: '牵着你的手', wakes: true },
  hitReact:       { fn: hitReact, pri: 4, activity: 'teasing', label: '抓住了你的手', airOK: true },
  draggedReact:   { fn: draggedReact, pri: 5, activity: 'dragged', label: '被你拎着', airOK: true },
  ...LIFE_BEHAVIORS,
};