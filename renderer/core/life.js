// His own life: a real-clock routine (bed / office / home / late reading / keeping you company at night),
// small sets drawn around him, how he reacts when you come back, little things he does on his own, the things you
// make for him, dates, birthdays and festivals. Behaviours here are registered in behaviors.js; brain.js asks
// lifeOptions() / lifeForced() when picking what to do next. Hidden values live in inner.js.
import { once, settle, walk, goFloor, nearCursor } from './kit.js';
import { rand, chance, clamp, now, pick } from './util.js';
import { LINES } from './lines.js';
import { HER_GIFTS, HER_GIFT_BY_ID } from '../shared/romance.js';
import { comeToYou, floatDown, offerItem } from './boyfriend.js';

export const PLACE_NAME = { office: '办公室', home: '他家' };

// ------------------------------------------------------------------ lines
Object.assign(LINES, {
  office_glance: ['嗯？', '……看我做什么。做你的事。', '这份方案还行。……不是说你。', '再等我十分钟。', '你那边进度怎么样了。', '……喝水了吗。'],
  tired_short: ['嗯。', '……知道了。', '等会儿。', '……头疼。', '……没事。'],
  doze_desk: ['……没睡。', '……我只是闭一下眼睛。'],
  seek_you: ['手上的事忙完了。……你呢？', '今天难得清闲。陪我待一会儿。', '……在忙？不忙的话，过来。'],
  bed_morning: ['……再五分钟。', '……几点了。', '别吵。……你也再睡会儿。', '……早。', '……今天的会是几点来着。'],
  home_in: ['……在家里就别那么拘谨了。', '回家了。……今天不想再看文件了。', '过来坐。', '……这里只有我们两个。'],
  home_soft: ['……在你面前，不用装。', '今天有点累。……让我靠一会儿。', '家里有你在，挺好的。', '小时候我也怕黑。……别笑。'],
  soft_talk: ['……今天开会的时候，想到你了。', '你上次说喜欢的那家店，我去看过了。', '其实我小时候很想养一只猫。', '……你在的时候，时间过得很快。'],
  late_read: ['这本书还不错。……你要听我念一段吗。', '十点了。……今天就到这儿吧。', '嗯？我在看书。你继续。', '最后一封邮件。马上好。'],
  night_company: ['还不睡？笨蛋。', '……我陪你。别太晚。', '困了就去睡。我又不会跑。', '……几点了还不睡。'],
  night_monologue: ['睡不着。……没什么，就是突然想到你。'],
  window_low: ['……', '……没事。', '……让我静一会儿。', '……城市的夜景，看久了也就那样。'],
  wipe_low: ['……', '……这个杯子已经很干净了。我知道。'],
  drink_alone: ['……', '……三天了。', '……也没什么。', '晚饭？……不饿。'],
  drink_seen: ['……你来了。', '……没喝多少。', '……不是在等你。'],
  retract_after: ['没什么，忙你的。'],
  lean_curious: ['在做什么？', '……这是什么。', '让我看看。', '……你在看什么，这么认真。'],
  nuzzle: ['……让我待一会儿。', '……别动。', '就这样。'],
  daze: ['刚才发什么呆呢。', '……回魂了？', '想什么呢，那么入神。'],
  back_quick: ['回来了。', '……嗯。回来了。'],
  back_notes: ['看到我的留言了？', '……留言不用回。'],
  back_found: ['……回来了。', '……你终于来了。'],
  back_long: ['……最近还好吗。'],
  back_lonely: ['……没关系，你忙。'],
  phone_work: ['嗯，下午的会推到明天。……没什么。', '嗯。文件放我桌上。……就这样。'],
  phone_hangup: ['……先挂了。', '……我这边有事。挂了。'],
  date_go: ['走吧。位子订好了。', '……今晚的时间，是你的。', '穿暖和一点。走了。'],
  date_end: ['……下次还想去哪，提前告诉我。', '今天……挺好的。'],
  his_bday_prep: ['……那天我会早点下班。', '没什么特别的。……你要来的话，我就做饭。', '……生日而已。不用准备什么。'],
  bday_back: ['……'],
  bday_cake: ['……看什么，过来切。'],
  bday_after: ['……今年的愿望，已经实现了。', '……谢谢你记得。'],
  his_bday_gift: ['……这是今年最好的礼物。'],
  her_bday_prep: ['……那天晚上空出来。', '……下周有什么安排吗。没什么，随便问问。', '别问。到时候就知道了。'],
  her_bday: ['生日快乐。……许愿吧。', '……又长大一岁了。生日快乐。'],
  fest_0214: ['……情人节。我订了位子。别迟到。'],
  fest_0314: ['……回礼。别说我不记得。'],
  fest_0520: ['……五二零？这种日子。……嗯，我也是。'],
  fest_1224: ['平安夜。……苹果，给你。'],
  fest_1225: ['圣诞快乐。……下雪的话，一起出去走走。'],
  fest_0101: ['新年快乐。……今年也请多指教。'],
  milestone: ['……今天是我们在一起的第{days}天。……我没有特意记。'],
  unlock_home: ['……钥匙给你。以后直接来。'],
});
for (const x of HER_GIFTS) { LINES['her_' + x.id + '_a'] = x.say[0]; LINES['her_' + x.id + '_b'] = x.say[1]; }

const NOTES = ['忙完了吗？', '今天的项目很无聊。', '晚饭记得吃。', '……没什么事。就是问问你在干嘛。', '下雨了。带伞没有。', '会开完了。你呢。'];
const RETRACT = ['今天……', '你晚上有空吗', '我刚才想到……', '下班之后'];

// ------------------------------------------------------------------ helpers
const say = (g, key, o = {}) => g.speech.say(key, o);
const hour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
const mmdd = (d = new Date()) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function daysUntil(md) {
  if (!/^\d\d-\d\d$/.test(md || '')) return -1;
  const n = new Date(), [m, d] = md.split('-').map(Number);
  const today = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  let t = new Date(n.getFullYear(), m - 1, d);
  if (t < today) t = new Date(n.getFullYear() + 1, m - 1, d);
  return Math.round((t - today) / 86400000);
}

// where he spends this part of the day (or where you asked him to be)
export function placeFor(g) {
  const I = g.inner, m = I.sceneMode, k = g.schedule.current.kind;
  if (m && m !== 'auto' && I.unlocked(m)) return m;
  if (k === 'work' || k === 'meal' && hour() < 14) return 'office';
  return I.unlocked('home') ? 'home' : 'office';
}

// stand somewhere the set fits, then put it up around him
function* placeScene(g, kind) {
  const p = g.pet, W = g.world.W;
  yield* settle(g);
  const half = 32 * p.scale;
  const x = clamp(p.x, half, W - half);
  if ((p.platform && p.platform.kind !== 'floor') || Math.abs(x - p.x) > 2) yield* goFloor(g, x, 'walk');
  p.stopMoving?.();
  if (kind !== 'bed' && g.settings.scenes !== false) g.fx.setScene(kind); // (his bed comes with the lying-down pose)
}
const endScene = g => g.fx.endScene();

// ------------------------------------------------------------------ the day
function* officeWork(g, a = {}) {
  const p = g.pet, I = g.inner;
  yield* placeScene(g, 'office');
  try {
    p.setProp('doc'); p.play('idle'); p.setEmotion('focused');
    if (a.forced) say(g, 'office_glance', { force: true });
    const end = now() + rand(40, 70) * 1000;
    while (now() < end) {
      yield rand(5, 9);
      if (I.tired && chance(0.35)) {
        p.setProp(null); p.play('temples'); g.sound('yawn', { volume: 0.25, pitch: -4 });
        say(g, 'tired_short', { ambient: true });
        yield rand(3, 4.5);
        if (chance(0.3)) { p.play('doze'); yield rand(6, 10); if (nearCursor(g, 240)) say(g, 'doze_desk', { force: true }); }
        p.setProp('doc'); p.play('idle'); p.setEmotion('focused');
      } else if (nearCursor(g, 300) && chance(0.35)) {
        p.faceToward(g.world.cursor.x); p.clearEmotion();
        say(g, I.soft && chance(0.4) ? 'soft_talk' : 'office_glance', { ambient: true });
        yield 2.5; p.setEmotion('focused');
      } else if (chance(0.2)) {
        p.setProp('phone'); p.play('phone'); yield rand(3, 5); p.setProp('doc'); p.play('idle');
      } else p.face(-p.facing);
    }
  } finally { p.setProp(null); endScene(g); }
}

function* homeTime(g, a = {}) {
  const p = g.pet, I = g.inner;
  yield* placeScene(g, a.place === 'office' ? 'office' : 'home');
  try {
    const key = a.lines || (I.soft ? 'home_soft' : 'home_in');
    say(g, key, a.forced ? { force: true } : { ambient: true });
    p.setProp('book');
    yield* once(g, 'sit_down', {}, 1);
    p.play('sit_read'); p.setEmotion('happy', 2);
    const end = now() + rand(35, 60) * 1000;
    while (now() < end) {
      yield rand(5, 9);
      if (nearCursor(g, 260) && chance(0.3)) { say(g, I.soft ? 'soft_talk' : key, { ambient: true }); }
    }
    yield* once(g, 'stand_up', {}, 1);
  } finally { p.setProp(null); endScene(g); }
}

// whichever place fits now (or the one you picked)
function* placeTime(g, a = {}) {
  const place = a.place || placeFor(g), k = g.schedule.current.kind;
  if (place === 'home') return yield* homeTime(g, { ...a, place, lines: k === 'late' ? 'late_read' : null });
  if (k === 'late') return yield* homeTime(g, { ...a, place: 'office', lines: 'late_read' });
  return yield* officeWork(g, a);
}

function* bedMorning(g) {
  const p = g.pet;
  yield* placeScene(g, 'bed');
  try {
    yield* once(g, 'lie_down', {}, 1.5);
    p.play('lie_awake'); p.setEmotion('sleepy');
    const end = now() + rand(30, 55) * 1000;
    while (now() < end) {
      yield rand(6, 12);
      if (chance(0.5)) say(g, 'bed_morning', { ambient: true });
      if (chance(0.3)) g.sound('yawn', { volume: 0.25 });
    }
    yield* once(g, 'wake_up', {}, 2.5);
    yield* once(g, 'stand_up', {}, 1.2);
  } finally { p.setProp(null); endScene(g); }
}

function* nightCompany(g) {
  const p = g.pet;
  yield* comeToYou(g, 80);
  try {
    yield* once(g, 'sit_down', {}, 1);
    p.play('sit'); p.setEmotion('neutral');
    if (chance(0.6)) say(g, 'night_company', { force: true });
    const end = now() + rand(30, 50) * 1000;
    while (now() < end) {
      yield rand(6, 12);
      if (chance(0.25)) say(g, 'night_company', { ambient: true });
      else if (chance(0.3)) g.sound('yawn', { volume: 0.2 });
    }
    yield* once(g, 'stand_up', {}, 1);
  } finally { p.setProp(null); }
}

// ------------------------------------------------------------------ moods
function* windowGaze(g) {
  const p = g.pet;
  yield* placeScene(g, 'window');
  try {
    p.play('gaze'); p.setEmotion('neutral');
    say(g, 'window_low', { ambient: true });
    yield rand(25, 40);
  } finally { endScene(g); p.play('idle'); }
}
function* wipeGlass(g) {
  const p = g.pet;
  yield* settle(g);
  try {
    p.setProp('wine_glass'); p.play('wipe');
    say(g, 'wipe_low', { ambient: true });
    yield rand(18, 28);
  } finally { p.setProp(null); endScene(g); }
}
// 心累: three days of (almost) no time together -> late, no dinner, a glass of red wine alone
function* drinkAlone(g) {
  const p = g.pet, I = g.inner;
  g.brain.mark('drinkAlone');
  yield* placeScene(g, I.unlocked('home') ? 'home' : 'office');
  try {
    p.setProp('wine_glass');
    yield* once(g, 'sit_down', {}, 1);
    p.play('sit'); p.setEmotion('neutral');
    say(g, 'drink_alone', { ambient: true });
    let seen = false;
    const end = now() + rand(35, 50) * 1000;
    while (now() < end) {
      yield 1;
      if (!seen && nearCursor(g, 200) && g.world.cursorActive) { seen = true; p.faceToward(g.world.cursor.x); say(g, 'drink_seen', { force: true }); I.add({ mood: 3 }); }
    }
    yield* once(g, 'stand_up', {}, 1);
  } finally { p.setProp(null); endScene(g); }
}
function* tiredTemples(g) {
  const p = g.pet;
  p.play('temples'); g.sound('yawn', { volume: 0.25, pitch: -4 });
  say(g, 'tired_short', { ambient: true });
  yield rand(3.5, 5);
  if (chance(0.35)) { yield* once(g, 'sit_down', {}, 1); p.play('doze'); yield rand(10, 18); yield* once(g, 'stand_up', {}, 1); }
}
function* seekYou(g) {
  const p = g.pet;
  yield* comeToYou(g, 50, { reach: true });
  p.setEmotion('happy', 3);
  say(g, 'seek_you', { force: true });
  yield 3;
  yield* floatDown(g);
}
function* softTalk(g) {
  const p = g.pet;
  if (!nearCursor(g, 120)) yield* comeToYou(g, 60, { reach: true });
  p.faceToward(g.world.cursor.x); p.setEmotion('happy', 3);
  say(g, 'soft_talk', { force: true });
  yield 3;
  yield* floatDown(g);
}

// ------------------------------------------------------------------ on his own
function* retractMsg(g) {
  const p = g.pet;
  g.brain.mark('retractMsg');
  g.ui.onEvent?.('life.note', { text: pick(RETRACT), from: g.name });
  yield 3;
  g.ui.onEvent?.('life.note', { text: '撤回了一条消息', from: g.name, retract: true });
  p.faceToward(g.world.cursor.x);
  say(g, 'retract_after', { force: true });
  yield 2;
}
function* nightMonologue(g) {
  const p = g.pet;
  g.brain.mark('nightMonologue');
  p.faceToward(g.world.cursor.x); p.setEmotion('neutral');
  yield 1;
  say(g, 'night_monologue', { force: true });
  yield 3.5;
}
function* curiousLean(g) {
  const p = g.pet;
  yield* comeToYou(g, 34, { reach: true });
  p.play('lean');
  say(g, 'lean_curious', { force: true });
  yield rand(3, 5);
  p.play(p.flying ? 'float' : 'idle');
  yield* floatDown(g);
}
function* nuzzle(g) {
  const p = g.pet;
  yield* comeToYou(g, 22, { reach: true });
  p.play('snuggle'); p.setEmotion('love', 2);
  say(g, 'nuzzle', { ambient: true });
  const end = now() + rand(5, 8) * 1000;
  while (now() < end) {
    yield 0.4;
    const c = g.world.cursor;
    // drifts after your cursor (up and down too) and touches it now and then
    const tx = clamp(c.x + (c.x > p.x ? -22 : 22), 40, g.world.W - 40);
    if (p.flying) { if (Math.hypot(tx - p.x, c.y + p.h * 0.5 - p.y) > 30) p.flyTo(tx, c.y + p.h * 0.5, null, 1.6); p.faceToward(c.x); }
    else if (Math.abs(c.y - (p.y - p.h * 0.5)) > p.h * 1.3) { yield* comeToYou(g, 22, { reach: true }); p.play('snuggle'); }
    else if (Math.abs(c.x - p.x) > 70) { yield* walk(g, tx, 'walk'); p.play('snuggle'); }
  }
  yield* floatDown(g);
}
function* prepHint(g, a = {}) {
  g.brain.mark('prepHint');
  g.pet.faceToward(g.world.cursor.x);
  say(g, a.key, { force: true });
  yield 3;
}

// ------------------------------------------------------------------ coming back
export function* welcomeBack(g, a = {}) {
  const p = g.pet, I = g.inner, c = g.world.cursor, ms = a.ms || 0;
  yield* settle(g);
  g.bond.greeted?.(); g.progress.markActive();
  if (I.lonely) {
    yield 0.8; p.faceToward(c.x); p.setEmotion('neutral');
    say(g, 'back_lonely', { force: true });
    I.add({ comp: 4 });
    yield 3; return;
  }
  if (ms < 3600e3) { // busy with something, glances up
    const work = g.schedule.current.kind === 'work';
    if (work) yield* placeScene(g, 'office');
    try {
      p.setProp('doc'); p.play('idle'); p.setEmotion('focused');
      yield rand(1.5, 2.5);
      p.faceToward(c.x); p.clearEmotion();
      say(g, 'back_quick', { force: true });
      yield 2;
    } finally { p.setProp(null); if (work) endScene(g); }
    return;
  }
  if (ms < 6 * 3600e3) { // he left you a message
    g.ui.onEvent?.('life.note', { text: pick(NOTES), from: g.name, left: true });
    yield 1.5;
    p.faceToward(c.x);
    say(g, 'back_notes', { force: true });
    yield* once(g, 'nod');
    return;
  }
  if (ms < 24 * 3600e3) { // caught in the middle of something
    const what = pick(['read', 'phone']);
    if (what === 'phone') {
      p.setProp('phone'); p.play('phone');
      say(g, 'phone_work', { force: true });
      yield 4.5;
      p.faceToward(c.x); say(g, 'phone_hangup', { force: true }); yield 1.5;
      p.setProp(null);
    } else if (what === 'read') {
      p.setProp('book'); yield* once(g, 'sit_down', {}, 1); p.play('sit_read');
      yield 4; p.setProp(null); yield* once(g, 'stand_up', {}, 1);
    }
    p.faceToward(c.x);
    say(g, 'back_found', { force: true });
    yield 1;
    return;
  }
  // more than a day: very short, pretending not to care
  p.face(c.x > p.x ? -1 : 1); p.setEmotion('neutral');
  yield 1.5;
  say(g, 'back_long', { force: true });
  yield 2.5;
  p.faceToward(c.x);
  yield 1;
}

// ------------------------------------------------------------------ what you make / give him
function* receiveFromHer(g, a = {}) {
  const gift = HER_GIFT_BY_ID[a.id];
  if (!gift) return;
  const p = g.pet, I = g.inner, c = g.world.cursor;
  yield* settle(g);
  p.stopMoving(); p.faceToward(c.x > 0 ? c.x : g.world.W / 2);
  const hand = p.anim.getAnchor('hand') || { x: p.x, y: p.y - p.h * 0.5 };
  const from = c.known && c.x > 0 ? { x: c.x, y: c.y } : { x: p.x + p.facing * 160, y: p.y - p.h * 1.6 };
  g.fx.throwItem(gift.item, from, hand, 0.55, () => g.sound('pop', { volume: 0.5 }));
  yield 0.6;
  const bday = daysUntil(g.settings.hisBirthday) === 0;
  try {
    if (gift.massage) {
      yield* once(g, 'sit_down', {}, 1);
      p.play('doze'); p.setEmotion('sleepy');
      say(g, 'her_massage_a', { force: true });
      yield 3.5;
      say(g, 'her_massage_b', { force: true });
      yield 2.5;
      yield* once(g, 'stand_up', {}, 1);
    } else {
      p.setProp('food:' + gift.item); p.play('idle');
      p.setEmotion('surprised', 1.6);
      say(g, 'her_' + gift.id + '_a', { force: true });
      yield 2.2;
      if (gift.eat) {
        yield* once(g, 'sit_down', {}, 1);
        p.play('eat'); yield 2.8;
        p.setProp(null);
        yield* once(g, 'gulp', {}, 1.2);
        yield* once(g, 'stand_up', {}, 1);
      } else if (gift.sip) { yield 1.5; p.setProp(null); }
      else { yield 0.8; p.setProp(null); }
      p.setEmotion('happy', 4);
      say(g, bday ? 'his_bday_gift' : 'her_' + gift.id + '_b', { force: true });
      yield* once(g, 'nod');
    }
  } finally { p.setProp(null); }
  I.add(gift.eff || {});
  I.touch('gift', 2);
  I.fromHer.push(gift.id);
  if (gift.hunger) g.needs.add({ hunger: gift.hunger });
  g.needs.add({ fun: 4 });
  g.progress.addXp(2); g.progress.markActive();
  g.save.soon();
  yield 1;
}

function* dateHer(g) {
  const p = g.pet, I = g.inner;
  yield* comeToYou(g, 40);
  p.faceToward(g.world.cursor.x); p.setEmotion('happy', 3);
  say(g, 'date_go', { force: true });
  yield 2;
  const h = new Date().getHours();
  g.fx.sky(h >= 17 && h < 20 ? 'sunset' : 'stars', 24);
  yield* once(g, 'sit_down', {}, 1);
  p.play('sit'); p.setEmotion('happy');
  const end = now() + 20000;
  while (now() < end && g.fx.skyFx) { yield rand(3, 5); if (chance(0.25)) p.emote('sparkle'); }
  g.fx.skyEnd();
  yield* once(g, 'stand_up', {}, 1);
  say(g, 'date_end', { force: true });
  I.add({ mood: 10, work: -5 }); I.touch('date', 2); I.dates++;
  g.needs.moodlet('sweet', 8, 3);
  g.save.soon();
  yield 2;
}

// ------------------------------------------------------------------ birthdays, festivals, milestones
function* bdayCake(g) {
  const p = g.pet;
  yield* comeToYou(g, 60);
  try {
    p.play('gaze'); say(g, 'bday_back', { force: true });
    yield 2.8;
    p.setProp('food:bday_cake'); p.play('idle'); p.faceToward(g.world.cursor.x); p.setEmotion('neutral');
    say(g, 'bday_cake', { force: true });
    const took = yield* offerItem(g, 'bday_cake', 25);
    p.setProp(null);
    if (took) { g.fx.confetti(p.x, p.y - p.h, 18); g.sound('levelup', { volume: 0.4 }); p.setEmotion('happy', 5); say(g, 'bday_after', { force: true }); g.inner.add({ mood: 15 }); yield 2; }
  } finally { p.setProp(null); }
}
function* herBday(g) {
  const p = g.pet;
  yield* comeToYou(g, 44);
  p.setProp('food:bday_cake'); p.play('idle'); p.faceToward(g.world.cursor.x); p.setEmotion('happy', 4);
  say(g, 'her_bday', { force: true });
  const took = yield* offerItem(g, 'bday_cake', 25);
  p.setProp(null);
  if (took) { g.fx.confetti(p.x, p.y - p.h, 30); g.sound('levelup', { volume: 0.5 }); g.ui.onEvent?.('romance.received', { kind: 'cake', name: '生日蛋糕', icon: 'bday_cake' }); yield* once(g, 'hug'); }
}
const FEST_ITEM = { '0214': 'chocolate', '0314': 'candy', '0520': 'rose', '1224': 'apple', '1225': 'scarf' };
function* festival(g, a = {}) {
  const p = g.pet, item = FEST_ITEM[a.key];
  yield* comeToYou(g, 44);
  p.faceToward(g.world.cursor.x);
  if (item) p.setProp('food:' + item);
  say(g, 'fest_' + a.key, { force: true });
  if (item) {
    const took = yield* offerItem(g, item, 16);
    p.setProp(null);
    if (took) g.ui.onEvent?.('romance.received', { kind: 'festival', name: { chocolate: '巧克力', candy: '回礼的糖', rose: '一支玫瑰', apple: '平安果', scarf: '围巾' }[item], icon: item });
  } else yield 3;
}
function* milestone(g, a = {}) {
  const p = g.pet;
  yield* comeToYou(g, 50);
  p.faceToward(g.world.cursor.x); p.setEmotion('happy', 4);
  say(g, 'milestone', { force: true, vars: { days: a.days } });
  yield 3.5;
}
function* unlockPlace(g, a = {}) {
  const p = g.pet;
  yield* comeToYou(g, 50);
  p.faceToward(g.world.cursor.x); p.setEmotion('happy', 3);
  say(g, 'unlock_' + a.place, { force: true, vars: { place: PLACE_NAME[a.place] } });
  yield 3.5;
}

// ------------------------------------------------------------------ registry + picking
export const LIFE_BEHAVIORS = {
  placeTime:      { fn: placeTime, pri: 0.6, activity: 'working', label: '忙自己的事' },
  goPlace:        { fn: (g, a) => placeTime(g, { ...a, forced: true }), pri: 3, activity: 'scene', label: '带你去', wakes: true },
  bedMorning:     { fn: bedMorning, pri: 0.6, activity: 'bed', label: '赖床' },
  nightCompany:   { fn: nightCompany, pri: 0.6, activity: 'company', label: '安静地陪着你' },
  windowGaze:     { fn: windowGaze, pri: 0.6, activity: 'window', label: '站在窗边' },
  wipeGlass:      { fn: wipeGlass, pri: 0.6, activity: 'wiping', label: '擦杯子' },
  drinkAlone:     { fn: drinkAlone, pri: 0.7, activity: 'wine', label: '一个人喝酒' },
  tiredTemples:   { fn: tiredTemples, pri: 0.4, activity: 'tired', label: '揉眉心' },
  seekYou:        { fn: seekYou, pri: 0.7, activity: 'seeking', label: '来找你' },
  softTalk:       { fn: softTalk, pri: 0.6, activity: 'talking', label: '跟你说话' },
  retractMsg:     { fn: retractMsg, pri: 0.5, activity: 'idle', label: '在你身边待着' },
  nightMonologue: { fn: nightMonologue, pri: 0.6, activity: 'idle', label: '睡不着' },
  curiousLean:    { fn: curiousLean, pri: 0.5, activity: 'curious', label: '凑过来看你在做什么' },
  nuzzle:         { fn: nuzzle, pri: 0.6, activity: 'close', label: '靠在你旁边' },
  prepHint:       { fn: prepHint, pri: 0.6, activity: 'idle', label: '好像在准备什么' },
  welcomeBack:    { fn: welcomeBack, pri: 2, activity: 'greeting', label: '迎接你' },
  receiveFromHer: { fn: receiveFromHer, pri: 3, activity: 'receiving', label: '收下你的心意', wakes: true },
  dateHer:        { fn: dateHer, pri: 3, activity: 'date', label: '和你约会', wakes: true },
  bdayCake:       { fn: bdayCake, pri: 2.5, activity: 'birthday', label: '拿着蛋糕' },
  herBday:        { fn: herBday, pri: 2.5, activity: 'birthday', label: '给你过生日' },
  festival:       { fn: festival, pri: 2.5, activity: 'festival', label: '过节' },
  milestone:      { fn: milestone, pri: 2.5, activity: 'idle', label: '记得今天' },
  unlockPlace:    { fn: unlockPlace, pri: 2.5, activity: 'idle', label: '有话对你说' },
};

// one-off things that happen first (once per day / year), and the morning in bed
export function lifeForced(g, brain) {
  const I = g.inner, f = I.flags, y = new Date().getFullYear(), md = mmdd(), uptime = brain.uptime();
  if (uptime < 25 || g.away) return null;
  const once1 = (key, beh, args = {}) => { if (f[key]) return null; f[key] = Date.now(); g.save.soon(); return [beh, args]; };
  if (daysUntil(g.settings.hisBirthday) === 0) { const r = once1('bday-' + y, 'bdayCake'); if (r) return r; }
  if (daysUntil(g.settings.yourBirthday) === 0) { const r = once1('herbday-' + y, 'herBday'); if (r) return r; }
  const fk = { '02-14': '0214', '03-14': '0314', '05-20': '0520', '12-24': '1224', '12-25': '1225', '01-01': '0101' }[md];
  if (fk) { const r = once1(`fest-${fk}-${y}`, 'festival', { key: fk }); if (r) return r; }
  const days = g.progress.daysTogether;
  if ([7, 30, 52, 100, 200, 365, 520, 1000].includes(days)) { const r = once1('days-' + days, 'milestone', { days }); if (r) return r; }
  if (I.pendingUnlock) { const place = I.pendingUnlock; I.pendingUnlock = null; return ['unlockPlace', { place }]; }
  if (g.schedule.current.kind === 'bed' && !brain.cool('bedMorning', 75) && chance(0.75)) return ['bedMorning', {}];
  return null;
}

// weighted options mixed into brain.pick()
export function lifeOptions(g, brain) {
  const I = g.inner, k = g.schedule.current.kind, h = hour(), cool = (n, s) => brain.cool(n, s);
  if (!I) return [];
  const here = !g.away, up = brain.uptime();
  const hisPrep = daysUntil(g.settings.hisBirthday), herPrep = daysUntil(g.settings.yourBirthday);
  return [
    ['placeTime', !cool('placeTime', 3 * 60) ? (k === 'work' ? (I.free ? 0.8 : 2.4) : k === 'evening' ? 1.6 : k === 'late' ? 2 : k === 'meal' ? 0.4 : 0) : 0],
    ['nightCompany', k === 'night' && here && !cool('nightCompany', 2.5 * 60) ? 2.6 : 0],
    ['nightMonologue', (k === 'night' || k === 'late') && here && !cool('nightMonologue', 60 * 60) ? 0.45 : 0],
    ['windowGaze', I.low && !cool('windowGaze', 8 * 60) ? 1.8 : 0],
    ['wipeGlass', I.low && !cool('wipeGlass', 10 * 60) ? 1.0 : 0],
    ['tiredTemples', I.tired && !cool('tiredTemples', 4 * 60) ? 1.4 : 0],
    ['seekYou', I.free && here && !cool('seekYou', 6 * 60) ? 1.6 : 0],
    ['softTalk', I.soft && here && !cool('softTalk', 8 * 60) ? 0.9 : 0],
    ['retractMsg', k === 'work' && here && up > 300 && !cool('retractMsg', 70 * 60) ? 0.3 : 0],
    ['curiousLean', g.world.cursorActive && !cool('curiousLean', 10 * 60) ? 0.55 : 0],
    ['nuzzle', I.close && here && !cool('nuzzle', 5 * 60) ? 1.3 : 0],
    ['drinkAlone', I.weary && (h >= 20 || h < 2) && !cool('drinkAlone', 40 * 60) ? 2.2 : 0],
    ['prepHint', ((hisPrep >= 1 && hisPrep <= 3) || (herPrep >= 1 && herPrep <= 3)) && !cool('prepHint', 45 * 60) ? 0.8 : 0],
  ].map(o => (o[0] === 'prepHint' && o[1] ? [o[0], o[1], { key: hisPrep >= 1 && hisPrep <= 3 ? 'his_bday_prep' : 'her_bday_prep' }] : o));
}

// ------------------------------------------------------------------ per-frame watchers (core/app.js)
const W8 = { stillSince: null, wasStill: false };
export function lifeTick(g) {
  const c = g.world.cursor, p = g.pet;
  if (!c.known) return;
  const still = (now() - c.lastMove) / 1000;
  if (g.away) { W8.wasStill = false; return; }
  if (still > 180) W8.wasStill = true;
  else if (W8.wasStill && still < 1) {
    W8.wasStill = false;
    const cur = g.brain.current;
    if (!p.asleep && p.visible && (!cur || cur.pri < 2) && !g.brain.cool('daze', 10 * 60)) {
      g.brain.mark('daze');
      if (!cur || cur.pri < 0.7) p.faceToward(c.x);
      g.speech.say('daze', { force: true });
    }
  }
}
export function lifeWire(g) {
  g.bus.on('inner.unlock', ({ place }) => {
    g.inner.pendingUnlock = place;
    g.ui.onEvent?.('inner.unlock', { place, name: PLACE_NAME[place] });
  });
  g.bus.on('fed', () => { g.inner.touch('feed'); });
}
