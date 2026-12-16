// His boyfriend moments: gifts, the sky, cooking, hugs, little reminders.
// Each is a behaviour coroutine (see kit.js) registered in behaviors.js.
import { once, settle, walk, goFloor, goTo, fly, nearCursor } from './kit.js';
import { rand, chance, clamp, now, pick } from './util.js';
import { pickGift, GIFT_BY_ID } from '../shared/romance.js';

// ---------------------------------------------------------------- shared state (saved in save.js)
export function makeRomance() {
  return { offer: null, received: [], hugs: 0, talks: [], lastGiftDay: '' };
}

// go right up to your cursor and face it. Up the screen: onto the window top it is resting on, or
// (o.reach) fly up and float beside it. Afterwards call floatDown() so he glides back instead of dropping.
export function* comeToYou(g, gap = 44, o = {}) {
  const p = g.pet, c = g.world.cursor, w = g.world;
  yield* settle(g);
  if (!c.known && !(c.x > 0)) return;
  const tx = clamp(c.x + (c.x > p.x ? -gap : gap), 60, w.W - 60);
  if (c.y < w.floorY - p.h * 1.1) {
    const top = w.platforms.find(q => tx >= q.x1 + 10 && tx <= q.x2 - 10 && q.y >= c.y - 10 && q.y <= c.y + p.h * 1.2);
    if (top) { yield* goTo(g, tx, top, 'run'); p.faceToward(c.x); return; }
    if (o.reach && g.bond.stance !== 'wary' && g.bond.stance !== 'scared') {
      yield* fly(g, tx, c.y + p.h * 0.5, null, 1.6);
      p.faceToward(c.x);
      return;
    }
  }
  if (Math.abs(tx - p.x) > 20) yield* goFloor(g, tx, Math.abs(tx - p.x) > 300 ? 'run' : 'walk');
  p.faceToward(c.x);
}
// floating in the air (after comeToYou reach): glide back down to the floor
export function* floatDown(g) {
  const p = g.pet;
  if (p.flying) yield* fly(g, p.x, g.world.floorY, g.world.floor, 1.2);
}

// hold something out until you take it (click him, pet him, or rest the cursor on it)
export function* offerItem(g, id, secs = 14) {
  const p = g.pet;
  p.setProp('food:' + id);
  p.play('idle');
  const o = g.romance.offer = { id, taken: false, since: now() };
  let hover = 0;
  const end = now() + secs * 1000;
  try {
    while (now() < end && !o.taken) {
      yield 0.1;
      if (!p.grounded) { yield () => p.grounded; p.setProp('food:' + id); }
      p.faceToward(g.world.cursor.x);
      const a = p.anim.getAnchor('hand');
      const c = g.world.cursor;
      if (a && Math.hypot(c.x - a.x, c.y - a.y) < 26 * p.scale / 2 + 18 && c.speed < 120) hover += 0.1; else hover = Math.max(0, hover - 0.05);
      if (hover > 0.7) o.taken = true;
    }
  } finally { g.romance.offer = null; }
  return o.taken;
}

const sweet = (g, secs = 6) => { g.needs.moodlet('sweet', 8, secs / 60 + 0.5); };

// ---------------------------------------------------------------- gifts
export function* giveGift(g, a = {}) {
  const p = g.pet;
  g.brain.mark('giveGift');
  if (p.asleep) return;
  const gift = a.id ? GIFT_BY_ID[a.id] : pickGift(g.romance.received);
  if (!gift) return;
  // he "goes out" for a moment and comes back with something behind his back
  p.setEmotion('cheeky');
  const W = g.world.W, side = p.x < W / 2 ? -1 : 1;
  p.allowEdge = true;
  try {
    yield* goFloor(g, side < 0 ? 10 : W - 10, 'walk');
    yield 0.8;
  } finally { p.allowEdge = false; }
  p.setProp('food:gift_box'); g.sound('pop', { volume: 0.5 });
  yield* comeToYou(g);
  p.setEmotion('love');
  g.speech.say('gift_offer', { force: true });
  const took = yield* offerItem(g, 'gift_box', 18);
  p.setProp(null);
  g.romance.received.push(gift.id);
  g.romance.lastGiftDay = new Date().toDateString();
  const note = pick(gift.note);
  g.ui.onEvent?.('romance.gift', { id: gift.id, item: gift.item, name: gift.name, note, from: g.name, took });
  if (took) {
    g.fx.confetti(p.x, p.y - p.h, 24); g.fx.hearts(p.x, p.y - p.h, 8); g.sound('levelup', { volume: 0.5 });
    p.emote('blush'); sweet(g, 10);
    yield 1.2;
    g.speech.say('gift_open', { force: true, vars: { gift: gift.name } });
    yield* once(g, 'hug'); p.emote('hearts');
  } else {
    g.speech.say('offer_ignored', { force: true });
  }
  g.progress.addXp(3);
  g.save.soon();
}

// ---------------------------------------------------------------- the sky (stars / sunset)
export function* skyTogether(g, a = {}) {
  const p = g.pet;
  g.brain.mark('skyTogether');
  const h = new Date().getHours();
  const kind = a.kind || (h >= 17 && h < 20 ? 'sunset' : 'stars');
  yield* settle(g);
  g.fx.sky(kind, 26);
  yield* once(g, 'sit_down', {}, 1);
  p.play('sit'); p.setEmotion('happy');
  g.speech.say(kind === 'stars' ? 'stargaze' : 'sunset', { force: !!a.forced, ambient: !a.forced });
  const end = now() + 22000;
  while (now() < end && g.fx.skyFx) {
    yield rand(3, 5);
    if (nearCursor(g, 200) && chance(0.5)) { p.emote('heart'); g.fx.hearts(p.x, p.y - p.h, 2); }
    else if (chance(0.3)) p.emote('sparkle');
  }
  g.fx.skyEnd();
  yield* once(g, 'stand_up', {}, 1);
}

// ---------------------------------------------------------------- he cooks for you
const DISHES = [
  { id: 'onigiri', name: '饭团' },
  { id: 'noodles', name: '热汤面' },
  { id: 'bento', name: '便当' },
  { id: 'cookie', name: '刚烤好的曲奇' },
];
export function* cook(g) {
  const p = g.pet;
  g.brain.mark('cook');
  yield* settle(g);
  const dish = pick(DISHES);
  g.speech.say('cook', { force: true });
  p.setEmotion('focused');
  for (let i = 0; i < 3; i++) {
    p.play('hum'); p.emote(i === 2 ? 'sparkle' : 'notes');
    g.sound('pop', { volume: 0.25, pitch: rand(-2, 4) });
    g.fx.puff(p.x + p.facing * p.w * 0.4, p.y - p.h * 0.5, 4, '#FFFFFF');
    yield 1.4;
  }
  p.setProp('food:' + dish.id);
  yield* comeToYou(g);
  g.speech.say('dish_offer', { force: true, vars: { dish: dish.name } });
  const took = yield* offerItem(g, dish.id, 14);
  p.setProp(null);
  if (took) {
    g.fx.hearts(p.x, p.y - p.h, 5); p.setEmotion('proud', 3); sweet(g);
    g.ui.onEvent?.('romance.received', { kind: 'dish', name: dish.name, icon: dish.id });
    g.speech.say('eat_love', { force: true });
  } else g.speech.say('offer_ignored', { force: true });
}

// ---------------------------------------------------------------- hugs, praise, holding hands
export function* hugYou(g) {
  const p = g.pet;
  yield* comeToYou(g, 30);
  p.setEmotion('love');
  g.speech.say('hug', { force: true });
  yield* once(g, 'hug');
  p.play('snuggle'); p.emote('blush'); g.sound('heart', { volume: 0.5 });
  g.fx.hearts(p.x, p.y - p.h, 7);
  g.romance.hugs++; sweet(g);
  yield 2.2;
}
export function* praiseYou(g) {
  const p = g.pet;
  p.faceToward(g.world.cursor.x);
  p.setEmotion('happy');
  yield* once(g, 'nod');
  g.speech.say(chance(0.25) ? 'praise_tease' : 'praise', { force: true });
  p.emote('sparkle'); g.fx.hearts(p.x, p.y - p.h, 3);
  yield 2;
}
export function* holdHand(g) {
  const p = g.pet;
  yield* comeToYou(g, 26);
  p.setEmotion('love');
  g.speech.say('hold_hand', { force: true });
  p.play('snuggle'); p.emote('blush');
  const end = now() + 6000;
  while (now() < end) { yield 1; if (chance(0.5)) g.fx.hearts(p.x, p.y - p.h * 0.8, 1); }
  sweet(g);
}

// ---------------------------------------------------------------- little reminders (he notices)
export function* careReminder(g) {
  const p = g.pet;
  g.brain.mark('careReminder');
  const h = new Date().getHours();
  const late = h >= 23 || h < 4;
  const worked = g.pomodoro?.completedToday ?? 0;
  const key = late ? 'late_night' : worked >= 3 && chance(0.5) ? 'overwork' : 'drink_water';
  p.faceToward(g.world.cursor.x);
  p.setEmotion(late ? 'angry' : 'neutral', 3);
  yield* once(g, late ? 'scratch_head' : 'nod');
  g.speech.say(key, { force: true });
  yield 1.5;
}

// idle quirk: a glance at the pocket watch
export function* checkWatch(g) {
  const p = g.pet;
  p.setProp('watch'); p.setEmotion('focused', 2);
  yield rand(1.4, 2.2);
  p.setProp(null);
  if (chance(0.25)) g.speech.say('idle', { ambient: true });
}
