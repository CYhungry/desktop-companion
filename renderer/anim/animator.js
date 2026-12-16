// Cookie's procedural pixel-art animator (CONTRACTS.md §2).
//
// Pipeline per frame:  update(dt) → action pose fn + emotion layer + look/blink + springs → Pose
//                      draw()     → compose Pose into a 1x art-pixel Raster (sticker outlines, z-order)
//                                   → putImageData → one integer-scaled drawImage (+ particles)
// See renderer/anim/README.md for the rig, the extra methods and the tuning knobs.
import { PAL } from '../shared/palette.js';
import { Raster, xform, capsule, hexToU32, makeCanvas, setOf } from './pixel.js';
import * as SP from './sprites.js';
import { FX } from './fx.js';
import { ITEM_SPR, HELD, WORN, PROPELLER, bittenSprite } from './items.js';

// ------------------------------------------------------------------------------------ constants
const TAU = Math.PI * 2;
const BW = 128, BH = 128, OX = 64, OY = 96; // compose buffer & feet origin inside it

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const E = {
  inOut: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  out: t => 1 - (1 - t) * (1 - t),
  in: t => t * t,
  outBack: t => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: t => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
};
const sin = Math.sin, cos = Math.cos, PI = Math.PI;
const sq = (x, d = 0.5) => (((x % 1) + 1) % 1 < d ? 1 : 0); // square wave 0/1
const rnd = (a, b) => a + Math.random() * (b - a);

const C = (hex) => hexToU32(hex);
const COL = {
  // sleeves = suit jacket, cuffs = white shirt, legs = trousers
  H: C(SP.SUIT.H), h: C(SP.SUIT.h), L: C(SP.SUIT.L), D: C(SP.SUIT.D),
  K: C(PAL.skin), k: C(PAL.skinShade), q: C('#D9896A'),
  Y: C('#FFFFFF'), y: C('#D8DEEC'), shadow: 'rgba(43,35,64,0.22)',
  N: C(SP.PANTS.N), n: C(SP.PANTS.n), m: C(SP.PANTS.m),
  strap: C('#5A3396'),
};
// face features may draw on skin, blush and the fringe (hair) pixels
const FACE_CLIP = new Set([...setOf('KkqBbwW'), C(SP.HAIR.R), C(SP.HAIR.r)]);

// one-shot durations (seconds at speed 1)
const ONE_SHOT = {
  jump: 0.32, land: 0.24, wave: 1.3, yawn: 1.5, stretch: 1.4, roar: 1.3, bleh: 1.1, sneeze: 1.2,
  poked: 0.7, hit: 0.85, cheer: 1.3, throw: 0.9, wake_up: 1.6, lie_down: 0.7, sit_down: 0.4,
  stand_up: 0.4, scratch_head: 1.3, shrug: 1.0, nod: 0.8, gulp: 0.7, spit: 1.1, cartwheel: 0.9,
  trip: 1.4, finger_guns: 1.1, hug: 1.5, pickup: 0.65, splat: 0.6, faceplant: 1.8,
};
// loop cycle lengths (used for loop:false and for periodic sub-motions)
const CYCLE = {
  idle: 4, idle_bored: 5, walk: 1, run: 0.6, sneak: 1.4, strut: 1.2, sulk_walk: 1.6, fly: 1, fall: 1, sit: 4,
  sit_read: 6, sleep: 4, doze: 4, eat: 1, cry: 4.4, sulk: 4, dance: 2, petted: 2, dragged: 1, carry: 1.2,
  beg: 2, peek: 4, hum: 2.4, doodle: 2, tantrum: 1, dizzy: 2, float: 1,
  tumble: 1, wall_slide: 2, cower: 3, flee: 0.5, snuggle: 2,
};
const LOCO = { walk: 1, run: 1, sneak: 1, strut: 1, sulk_walk: 1, carry: 1, flee: 1 };
const STRIDE = { walk: 12, run: 20, sneak: 8, strut: 12, sulk_walk: 7, carry: 9, flee: 22 }; // art px per 2 steps
const CADENCE = { walk: 1.7, run: 3.0, sneak: 1.1, strut: 1.4, sulk_walk: 0.9, carry: 1.3, flee: 3.8 }; // default cycles/s
const AIR_OK = new Set(['idle', 'idle_bored', 'walk', 'run', 'sneak', 'strut', 'sulk_walk', 'carry', 'flee', 'jump', 'fall', 'land', 'cheer', 'wave']);
const ARMS_FREE = new Set(['idle', 'idle_bored', 'sit', 'float']);

// --------------------------------------------------------------------------------- emotions
// face: eyes/mouth/brows; body: target vector (lerped); hi: alt face for intensity >= .6; fx: [emote, period]
const EMO = {
  // a composed grown-up: small expressions, a soft smile when happy, a blush only when he's flustered
  // (steady and gentle: no heart eyes, no stream of hearts; warmth shows as a soft smile and a faint blush)
  neutral:   { eyes: 'cool', mouth: 'flat' },
  happy:     { eyes: 'cool', mouth: 'small', hi: { eyes: 'open', mouth: 'small' } },
  excited:   { eyes: 'sparkle', mouth: 'small', body: { bounce: 0.1 } },
  love:      { eyes: 'open', mouth: 'small', blush: 1, body: { sway: 0.08 }, hi: { eyes: 'open', mouth: 'small', blush: 1 } },
  smug:      { eyes: 'smug', mouth: 'smirk', body: { chin: 1, hips: 0.5 } },
  cheeky:    { eyes: 'open', eyesR: 'happy', mouth: 'smirk', body: { sway: 0.2 } },
  sad:       { eyes: 'sad', mouth: 'frown', brows: 'sad', body: { droop: 0.6 } },
  crying:    { eyes: 'squeeze', mouth: 'wah', brows: 'sad', tears: 1, body: { droop: 0.5, shake: 0.25, fists: 1 }, fx: ['tears', 0.35] },
  angry:     { eyes: 'narrow', mouth: 'flat', brows: 'angry', body: { cross: 1, lean: 0.4 } },
  sulky:     { eyes: 'half', mouth: 'pout', brows: 'flat', puff: 1, body: { droop: 0.5, cross: 1 } },
  sleepy:    { eyes: 'half', mouth: 'small', body: { droop: 1, sway: 0.25 } },
  asleep:    { eyes: 'sleep', mouth: 'sleep', body: { droop: 1.4 }, fx: ['zzz', 2.2] },
  focused:   { eyes: 'narrow', mouth: 'focus', brows: 'flat', body: { lean: 0.5 } },
  surprised: { eyes: 'wide', mouth: 'o', brows: 'up', body: { armsUp: 0.6, chin: 0.6 } },
  scared:    { eyes: 'wide', mouth: 'wavy', brows: 'worried', body: { shake: 1, cower: 1 }, fx: ['sweat', 1.4] },
  disgusted: { eyes: 'squeeze', mouth: 'yuck', brows: 'angry', body: { lean: -1 } },
  bored:     { eyes: 'half', mouth: 'flat', body: { droop: 0.6 } },
  dizzy:     { eyes: 'spiral', mouth: 'wavy', body: { wobble: 1 }, fx: ['stars', 1.7] },
  proud:     { eyes: 'smug', mouth: 'smirk', body: { chin: 0.6 } },
  hungry:    { eyes: 'look_up', mouth: 'drool', body: { droop: 0.3, tummy: 1 } },
};
const BODY_KEYS = ['bounce', 'sway', 'droop', 'chin', 'lean', 'shake', 'armsUp', 'fists', 'cross', 'cower', 'wobble', 'hips', 'tummy'];

// --------------------------------------------------------------------------------- pose
function newPose() {
  return {
    x: 0, y: 0, rot: 0, pvx: 0, pvy: -18, sx: 1, sy: 1, scx: 0, scy: 0, hsq: 0.5, rotSteps: 0,
    hipY: 0, torsoX: 0, torsoY: 0, torsoRot: 0, back: false,
    headX: 0, headY: 0, headRot: 0, faceX: 0, faceY: 0, lookX: 0, lookY: 0,
    armF: { a: 0.22, len: 3.6, hand: 'open', ha: 0, z: 1, show: 1 },
    armB: { a: -0.22, len: 3.6, hand: 'open', ha: 0, z: -1, show: 1 },
    legF: { hx: 3.5, dx: 0, dy: 0, ax: null, ay: null, sa: 0, sdx: 0, sdy: 0, show: 1 },
    legB: { hx: -2.5, dx: 0, dy: 0, ax: null, ay: null, sa: 0, sdx: 0, sdy: 0, show: 1 },
    tail: { a: 0, x: -6, y: -2, show: 1, front: 0 },
    eyes: null, eyesR: null, mouth: null, brows: null, blush: null, tears: null, puff: null,
    mouthDX: 0, mouthDY: 0, sweat: 0,
    prop: 'auto', propX: 0, propY: 0, propA: 0, propHide: 0, bites: 0,
    lie: 0, bed: 0, tuck: 0, shadow: 1, page: -1, sitting: 0,
    wingA: null, capeA: null,
  };
}
const NUM_SKIP = new Set(['hand', 'eyes', 'eyesR', 'mouth', 'brows', 'prop']);
function blendInto(out, a, b, k) {
  for (const key in b) {
    const vb = b[key], va = a ? a[key] : undefined;
    if (vb && typeof vb === 'object') { out[key] = out[key] || {}; blendInto(out[key], va, vb, k); continue; }
    if (typeof vb === 'number' && typeof va === 'number' && !NUM_SKIP.has(key)) {
      let d = vb - va;
      if (key === 'rot') { d = ((d + PI) % TAU + TAU) % TAU - PI; }
      out[key] = va + d * k;
    } else out[key] = vb;
  }
  return out;
}

// --------------------------------------------------------------------------------- helpers for poses
function walkCycle(P, ph, o) {
  const s = sin(ph * TAU), c = cos(ph * TAU);
  const st = o.stride ?? 2.6, lift = o.lift ?? 1.8;
  P.legF.dx = s * st; P.legF.dy = -Math.max(0, c) * lift;
  P.legB.dx = -s * st; P.legB.dy = -Math.max(0, -c) * lift;
  P.legF.hx += o.bow ?? 0.4; P.legB.hx -= o.bow ?? 0.4;
  const bob = Math.abs(c);
  P.y += -Math.round(bob * (o.bob ?? 1));
  P.armF.a = (o.armBase ?? 0.2) - s * (o.armAmp ?? 0.45);
  P.armB.a = -(o.armBase ?? 0.2) + s * (o.armAmp ?? 0.45);
  P.tail.a = -s * (o.tail ?? 0.3);
  P.headX += Math.round(s * (o.sway ?? 0.6));
}
const BED_H = 8; // mattress height (art px)
function sitBase(P) {
  P.sitting = 1;
  P.hipY = 5;
  P.legF.ax = 9; P.legF.ay = -2.2; P.legF.sa = -PI / 2; P.legF.sdx = 0; P.legF.sdy = 1;
  P.legB.ax = 4.5; P.legB.ay = -3.2; P.legB.sa = -PI / 2; P.legB.sdx = 0; P.legB.sdy = 1;
  P.armF.a = 0.5; P.armB.a = -0.4;
  P.tail.a = 0.5; P.tail.y = -1;
}
function lieBase(P) {
  // stretched out flat on the bed, legs straight in line with his body, head on the pillow
  P.lie = 1; P.bed = 1; P.rot = PI / 2; P.pvx = 0; P.pvy = -9;
  P.x = -4; P.y = 2 - BED_H;
  P.headX = -8; P.headY = 1;
  P.armF.a = 0.1; P.armB.a = -0.1; P.armB.z = -1;
  P.shadow = 2;
}
// sitting up on the mattress (getting in / out of bed)
function bedSit(P) { sitBase(P); P.bed = 1; P.y = -BED_H; }
function blendPoses(P, A, B, k) { // A,B: functions that write into a pose
  const pa = newPose(), pb = newPose();
  A(pa); B(pb);
  const out = blendInto({}, pa, pb, k);
  Object.assign(P, out);
}

// --------------------------------------------------------------------------------- actions
// Each: pose(P, t, A) writes into P (t = action time in s, A = animator); tick(A, t0, t1) fires events/fx.
const ACT = {};
const cross = (t0, t1, m) => t0 < m && t1 >= m;
const crossPeriodic = (t0, t1, period, off = 0) => Math.floor((t1 - off) / period) > Math.floor((t0 - off) / period) && t1 >= off;

ACT.idle = {
  pose(P, t, A) {
    const q = A._quirk;
    if (!q) return;
    const k = seg(q.t, 0, 0.25) * (1 - seg(q.t, q.dur - 0.3, q.dur));
    switch (q.kind) {
      case 'rock': { const r = sin(q.t * 7); P.y += r > 0.3 ? -1 : 0; P.legF.sa = r > 0.3 ? -0.25 : 0; P.legB.sa = P.legF.sa; P.headY += r < -0.3 ? 1 : 0; break; }
      case 'look': P.lookX = q.t < q.dur / 2 ? -1 : 1; P.faceX += Math.round((q.t < q.dur / 2 ? -1 : 1) * k); break;
      case 'bandaid': P.armF.a = lerp(P.armF.a, 2.75 + sin(q.t * 22) * 0.12, k); P.armF.len = 3.2; P.armF.hand = 'fist'; P.armF.z = 1; P.lookX = 1; P.lookY = 1; P.mouth = 'pout'; break;
      case 'balance': {
        P.legB.dy = -3 * k; P.legB.dx = -1 * k; P.armF.a = lerp(P.armF.a, 1.5 + sin(q.t * 9) * 0.3, k); P.armB.a = lerp(P.armB.a, -1.5 + sin(q.t * 9) * 0.3, k);
        P.headX += Math.round(sin(q.t * 5) * 1.4 * k); P.torsoX += Math.round(sin(q.t * 5) * 0.8 * k); P.mouth = 'focus'; P.eyes = 'narrow'; break;
      }
      case 'tail': P.tail.a = sin(q.t * 16) * 0.5 * k; P.faceX += -Math.round(2 * k); P.lookX = -1; P.lookY = 1; P.mouth = 'cat'; break;
      case 'roarlet': if (q.t > 0.4 && q.t < 1.1) { P.mouth = 'roar'; P.armF.a = 2.0; P.armB.a = 2.0; P.armF.hand = P.armB.hand = 'claw'; P.headX += 1; } break;
      default: break;
    }
  },
};
ACT.idle_bored = {
  pose(P, t) {
    P.headY += 1; P.faceY += 0; P.armF.a = 0.08; P.armB.a = -0.08;
    const k = t % 5;
    P.legF.dx = sin(t * 2.2) * 1.2; P.legF.dy = -Math.max(0, sin(t * 2.2)) * 1;
    P.lookX = k < 2 ? -1 : k < 3.5 ? 1 : 0;
    if (k > 3.6 && k < 4.4) { P.mouth = 'o'; P.headY += k < 3.9 ? -1 : 1; }
    P.eyes = P.eyes || 'half'; if (!P.mouth) P.mouth = 'flat';
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 5, 3.9)) A._emote('puff', { count: 1, x: A._anch.mouth.x * A.facing + A.facing * 4, y: A._anch.mouth.y }); },
};
for (const name of Object.keys(LOCO)) {
  ACT[name] = {
    loco: true,
    pose(P, t, A) {
      const ph = A._walkPh;
      const run = name === 'run', sneak = name === 'sneak', strut = name === 'strut', sulk = name === 'sulk_walk', carry = name === 'carry';
      const moving = Math.abs(A.motion.vx) > 8 ? 1 : 0;
      if (name === 'flee') {
        walkCycle(P, ph, { stride: 3.6, lift: 2.8, bob: 1, armBase: 0, armAmp: 0, tail: 0.6, sway: 0.3 });
        P.armF.a = 2.75 + sin(t * 23) * 0.5; P.armB.a = 2.6 + sin(t * 23 + 2) * 0.5; P.armF.hand = P.armB.hand = 'wave';
        P.headX += 2; P.torsoX += 1; P.y += sq(ph * 2 + 0.25) ? -1 : 0;
        P.eyes = 'wide'; P.mouth = sq(t * 5) ? 'wah2' : 'wavy'; P.brows = 'worried'; P.sweat = 1; P.lookX = -1;
      } else if (run) {
        walkCycle(P, ph, { stride: 3.4, lift: 2.6, bob: 1, armBase: 0.6, armAmp: 1.1, tail: 0.5, sway: 0.2 });
        P.armF.hand = P.armB.hand = 'fist';
        P.headX += 2; P.torsoX += 1; P.y += sq(ph * 2 + 0.25) ? -1 : 0;
        if (A._tongue) P.mouth = 'tongue';
      } else if (sneak) {
        walkCycle(P, ph, { stride: 2.2, lift: 2.6, bob: 0, armBase: 0, armAmp: 0, tail: 0.15, sway: 0 });
        P.armF.a = 2.15 + sin(ph * TAU) * 0.12; P.armB.a = 1.85 - sin(ph * TAU) * 0.12;
        P.armF.len = 3.2; P.armB.len = 3.2; P.armF.hand = P.armB.hand = 'claw'; P.armB.z = 0;
        P.headY += 1; P.torsoY += 1; P.hipY += 0; P.headX += 1;
        P.legF.sa = P.legB.sa = -0.3;
        P.y += P.legF.dy < -1 || P.legB.dy < -1 ? -1 : 0;
        P.lookX = Math.sin(t * 2.3) > 0 ? 1 : -1; P.mouth = P.mouth || 'smirk';
      } else if (strut) {
        walkCycle(P, ph, { stride: 2.8, lift: 2.4, bob: 1, armBase: 0.15, armAmp: 1.0, tail: 0.6, sway: 1 });
        P.headY -= 0; P.faceY -= 1; P.torsoX -= 0;
        P.eyes = P.eyes || 'happy'; P.mouth = P.mouth || 'smirk';
      } else if (sulk) {
        walkCycle(P, ph, { stride: 1.6, lift: 0.6, bob: 0, armBase: 0.05, armAmp: 0.12, tail: 0.1, sway: 0.3 });
        P.headY += 2; P.faceY += 1; P.lookY = 1;
        const kick = (Math.floor(t / 1.6) % 3 === 2) ? Math.max(0, sin((t % 1.6) / 1.6 * PI)) : 0;
        if (kick > 0.2) { P.legF.dx = 3.5 * kick; P.legF.dy = -1.5 * kick; }
        P.eyes = P.eyes || 'half'; P.mouth = P.mouth || 'pout';
      } else if (carry) {
        walkCycle(P, ph, { stride: 2.0, lift: 1.2, bob: 1, armBase: 0, armAmp: 0, tail: 0.25, sway: 0.4 });
        P.armF.a = 2.9; P.armF.len = 3.4; P.armF.hand = 'fist'; P.armB.a = 3.2; P.armB.hand = 'fist';
        P.headX += 1; P.headY += 1; P.torsoX += 0;
        P.mouth = P.mouth || 'teeth'; P.eyes = P.eyes || 'narrow'; P.sweat = 1;
      } else {
        walkCycle(P, ph, { stride: 2.6, lift: 2.0, bob: 1, armBase: 0.2, armAmp: 0.55, tail: 0.35, sway: 0.7 });
        P.headX += moving;
      }
    },
  };
}
ACT.fly = {
  pose(P, t, A) {
    const f = A._flapHz, ph = A._flapPh;
    const s = sin(ph * TAU);
    P.rot = 0.2; P.pvy = -18;
    P.armF.a = PI / 2 + 0.1 + s * 0.9; P.armB.a = -(PI / 2 + 0.1 + s * 0.9) + 0.0;
    P.armB.a = PI / 2 + 0.25 + sin(ph * TAU - 0.5) * 0.9; P.armB.z = -1;
    P.armF.hand = P.armB.hand = 'wave';
    const k = sin(t * TAU * 2.6);
    P.legF.dx = -1 + k * 1.5; P.legF.dy = 0.8 - Math.max(0, k) * 2;
    P.legB.dx = -1.5 - k * 1.5; P.legB.dy = 0.8 - Math.max(0, -k) * 2;
    P.legF.sa = P.legB.sa = 0.4;
    P.y += s > 0.3 ? -1 : 0;
    P.tail.a = -0.4 + sin(t * 9) * 0.25;
    P.puff = 1; P.mouth = P.mouth || 'puff';
    if (A._panic > 0) { P.eyes = 'wide'; P.mouth = 'wavy'; P.puff = 0; P.sweat = 1; P.y += Math.round(A._panic * 2); }
    else if (A.emotion === 'neutral') { P.eyes = P.eyes || 'narrow'; P.brows = P.brows || 'flat'; }
    P.shadow = 0;
  },
  tick(A, t0, t1, dt) {
    if (A._windT <= 0) { A._windT = 0.13; A._emote('wind', { count: 1 }); }
  },
};
ACT.float = {
  pose(P, t, A) {
    const ph = A._flapPh, s = sin(ph * TAU);
    P.armF.a = PI / 2 + 0.25 + s * 0.75; P.armB.a = PI / 2 + 0.45 + sin(ph * TAU - 0.4) * 0.75;
    P.armF.hand = P.armB.hand = 'wave';
    const k = sin(t * TAU * 0.9);
    P.legF.dx = k * 0.8; P.legF.dy = 1; P.legB.dx = -k * 0.8; P.legB.dy = 1;
    P.legF.sa = P.legB.sa = 0.25;
    P.y += s > 0.2 ? -1 : 0;
    P.tail.a = sin(t * 3) * 0.3 - 0.2;
    P.puff = 1; P.mouth = P.mouth || 'puff';
    P.shadow = 0;
  },
};
ACT.fall = {
  pose(P, t) {
    P.armF.a = 2.6 + sin(t * 26) * 0.4; P.armB.a = 2.4 + sin(t * 26 + 1.5) * 0.4;
    P.armF.hand = P.armB.hand = 'wave';
    const k = sin(t * 20);
    P.legF.dx = k * 1.2; P.legF.dy = 0.5 - Math.max(0, k) * 1.5; P.legB.dx = -k * 1.2; P.legB.dy = 0.5 - Math.max(0, -k) * 1.5;
    P.eyes = P.eyes || 'wide'; P.mouth = P.mouth || 'wah2'; P.brows = 'up';
    P.tail.a = sin(t * 14) * 0.4; P.shadow = 0;
  },
};
ACT.sit = {
  pose(P, t, A) {
    sitBase(P);
    if (A._dangle) { P.legF.ax = 4; P.legF.ay = 1.5 + sin(t * 2.4) * 1; P.legB.ax = -1.5; P.legB.ay = 1.5 - sin(t * 2.4) * 1; P.legF.sa = P.legB.sa = 0.2; }
    else { P.legF.ay += Math.round(Math.max(0, sin(t * 1.7)) * 1); }
  },
};
ACT.sit_read = {
  pose(P, t, A) {
    sitBase(P);
    P.armF.a = 1.15; P.armF.len = 3.4; P.armB.a = 1.25; P.armB.len = 3.4; P.armF.z = 2; P.armB.z = 2;
    P.armF.hand = P.armB.hand = 'fist';
    P.faceY += 1; P.lookY = 1;
    const scan = (t % 3) / 3; P.lookX = scan < 0.4 ? -1 : scan < 0.8 ? 0 : 1;
    P.eyes = P.eyes || 'open'; P.mouth = P.mouth || 'small';
    P.prop = 'read';
    // page turn
    const pt = A._pageT;
    if (pt >= 0 && pt < 0.4) { P.page = pt / 0.4; P.armF.a += sin(pt / 0.4 * PI) * 0.4; }
    // nodding off
    const n = A._nod;
    if (n) {
      if (n.t < n.dur) {
        const k = n.t / n.dur;
        P.headY += Math.round(k * 2); P.eyes = k < 0.35 ? 'half' : 'closed'; P.mouth = 'o';
        P.armF.a -= k * 0.4; P.armB.a -= k * 0.4;
      } else { P.eyes = 'wide'; P.mouth = 'o'; P.headY -= 1; }
    }
  },
  tick(A, t0, t1, dt) {
    if (A._pageT >= 0) A._pageT += dt; if (A._pageT > 0.6) A._pageT = -1;
    if (crossPeriodic(t0, t1, 6.5, 5)) { A._pageT = 0; A._emit('page'); }
    const sleepy = A.emotion === 'sleepy' || A.emotion === 'bored';
    if (!A._nod && Math.random() < dt / (sleepy ? 8 : 22) && t1 > 3) A._nod = { t: 0, dur: rnd(2, 3.5) };
    if (A._nod) {
      A._nod.t += dt;
      if (cross(A._nod.t - dt, A._nod.t, A._nod.dur)) { A.impulse('jump', 0.5); A._emote('exclaim'); }
      if (A._nod.t > A._nod.dur + 0.5) A._nod = null;
    }
  },
  enter(A) { A._pageT = -1; A._nod = null; },
};
ACT.sleep = {
  pose(P, t, A) {
    lieBase(P);
    P.tuck = 1; // under the blanket (it breathes in _compose)
    P.eyes = 'sleep'; P.mouth = 'small'; P.blush = 1;
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 2.3, 0.6)) A._emote('zzz'); },
};
ACT.doze = {
  pose(P, t, A) {
    sitBase(P);
    const br = sin(t * TAU / 3.4);
    P.headY += 2 + (br > 0.3 ? 1 : 0); P.faceY += 1;
    P.headX += Math.round(sin(t * 0.5) * 1.2);
    P.armF.a = 0.3; P.armB.a = -0.2;
    P.eyes = 'sleep'; P.mouth = 'sleep';
    if (A.prop === 'blanket') P.prop = 'shawl';
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 2.6, 0.8)) A._emote('zzz'); },
};
ACT.eat = {
  pose(P, t, A) {
    sitBase(P);
    const bt = (t % 1.0) / 1.0; // bite cycle
    const up = bt < 0.32 ? E.inOut(bt / 0.32) : bt < 0.45 ? 1 : 1 - E.inOut(seg(bt, 0.45, 0.75));
    P.armF.a = lerp(1.2, 2.3, up); P.armB.a = lerp(1.25, 2.35, up); P.armF.z = 2; P.armB.z = 0;
    P.armF.len = P.armB.len = 3.2;
    P.armF.hand = P.armB.hand = 'fist';
    P.prop = 'both'; P.propY = 1; P.bites = Math.min(3, A._bites);
    const chew = bt > 0.32 && bt < 0.45 ? 'chomp' : (sq(t * 6) ? 'munch' : 'puff');
    P.mouth = bt > 0.3 && bt < 0.4 ? 'open' : chew;
    P.puff = bt > 0.45 ? 1 : 0;
    P.headX += Math.round(sin(t * 5.5) * 0.9 * (bt > 0.5 ? 1 : 0));
    const happy = ['happy', 'excited', 'love', 'neutral', 'proud'].includes(A.emotion);
    if (happy && bt > 0.5) P.eyes = 'happy';
    P.tail.a = sin(t * 8) * 0.4 + 0.4;
  },
  tick(A, t0, t1) {
    if (crossPeriodic(t0, t1, 1.0, 0.36)) { A._bites++; A._emit('bite'); A._emote('crumbs', { count: 4 }); }
  },
  enter(A) { A._bites = 0; },
};
ACT.cry = {
  pose(P, t, A) {
    const c = t % 4.4;
    if (c < 3.1) {
      P.faceY -= 1; P.headY -= 1;
      P.mouth = sq(t * 3.5) ? 'wah' : 'wah2'; P.eyes = 'squeeze'; P.brows = 'sad'; P.tears = 1;
      P.armF.hand = P.armB.hand = 'fist';
      P.armF.a = 0.35 + sin(t * 14) * 0.35; P.armB.a = -0.35 - sin(t * 14 + 1) * 0.35;
      const st = sin(t * TAU * 1.4);
      P.legF.dy = -Math.max(0, st) * 2.2; P.legB.dy = -Math.max(0, -st) * 2.2;
      P.headX += Math.round(sin(t * 9) * 0.7);
      P.blush = 2;
    } else {
      const k = c - 3.1;
      P.eyes = 'teary'; P.mouth = k < 0.6 ? 'pout' : 'frown'; P.brows = 'sad'; P.blush = 2; P.tears = 0;
      if ((k > 0.15 && k < 0.3) || (k > 0.6 && k < 0.75)) { P.y -= 1; P.eyes = 'squeeze'; }
      if (k > 0.8) { P.armF.a = 2.15; P.armF.len = 3.4; P.armF.hand = 'fist'; P.armF.z = 1; P.faceX -= 0; P.eyes = 'squeeze'; }
    }
  },
  tick(A, t0, t1, dt) {
    const c = t1 % 4.4;
    if (c < 3.1 && A._tearT <= 0) { A._tearT = 0.11; A._emote('tears', { count: 1, power: 1.2 }); }
    const st0 = Math.floor(t0 * 1.4 + 0.25), st1 = Math.floor(t1 * 1.4 + 0.25);
    if (c < 3.1 && st1 !== st0) A._emit('footstep', { foot: st1 % 2 ? 'L' : 'R' });
  },
};
ACT.sulk = {
  pose(P, t, A) {
    sitBase(P);
    P.back = true;
    P.armF.show = 0; P.armB.show = 0; P.legF.show = 0; P.legB.show = 0;
    P.tail.front = 1; P.tail.a = -1.3 + sin(t * 1.3) * 0.25; P.tail.x = 1; P.tail.y = -1;
    const c = t % 4;
    if (c > 2.8 && c < 3.4) P.headY += 1; // sniff/heave
    P.headX += c > 1 && c < 2.2 ? -1 : 0;
    P.prop = 'none';
  },
};
// standing with his back to you (looking out of a window, hiding a birthday cake)
ACT.gaze = {
  pose(P, t) {
    P.back = true;
    P.armF.show = 0; P.armB.show = 0; P.prop = 'none';
    const br = sin(t * TAU / 4.2);
    P.headY += br > 0.6 ? 1 : 0;
    P.headX += (t % 9) > 6.5 ? 1 : 0;
  },
};
// tired: rubbing his temples, eyes shut
ACT.temples = {
  pose(P, t) {
    P.armF.a = 2.85 + sin(t * 6) * 0.08; P.armF.len = 3.5; P.armF.hand = 'fist'; P.armF.z = 1;
    P.armB.a = -2.85 - sin(t * 6) * 0.08; P.armB.len = 3.5; P.armB.hand = 'fist'; P.armB.z = 1;
    P.eyes = 'closed'; P.brows = 'worried'; P.mouth = 'flat'; P.headY += 1;
  },
};
// on the phone (prop in the front hand, at his ear)
ACT.phone = {
  pose(P, t) {
    P.armF.a = 2.7; P.armF.len = 3.0; P.armF.hand = 'fist'; P.armF.z = 2;
    P.lookX = -1; P.eyes = 'half';
    P.mouth = sq(t * 2.2, 0.35) ? 'small' : 'flat';
    P.headX += (t % 5) > 3.5 ? -1 : 0;
  },
};
// wiping a glass, over and over (quiet, low mood)
ACT.wipe = {
  pose(P, t) {
    P.armF.a = 1.25 + sin(t * 7) * 0.18; P.armF.len = 3.4; P.armF.hand = 'fist'; P.armF.z = 2;
    P.armB.a = 1.15; P.armB.len = 3.4; P.armB.hand = 'fist'; P.armB.z = 2;
    P.eyes = 'half'; P.mouth = 'flat'; P.lookY = 1; P.faceY += 1;
  },
};
// lying in bed, awake but not ready to get up
ACT.lie_awake = {
  pose(P, t, A) {
    lieBase(P);
    P.tuck = 1;
    P.eyes = (t % 6) > 5.6 ? 'closed' : 'half'; P.mouth = 'small';
  },
};
// leaning toward something curious (your cursor)
ACT.lean = {
  pose(P, t) {
    P.torsoRot = 0.18; P.headX += 2; P.headRot = 0.12; P.lookY = -1; P.lookX = 1;
    P.eyes = 'open'; P.mouth = 'small';
    P.armF.a = 0.6; P.armB.a = -0.15;
    P.headY += sq(t * 0.8, 0.15) ? 1 : 0;
  },
};
ACT.dance = {
  pose(P, t, A) {
    const beat = t / 0.5, b = beat % 1, side = Math.floor(beat) % 2 ? 1 : -1;
    const hop = Math.max(0, sin(b * PI));
    P.x += Math.round(side * E.inOut(Math.min(1, b * 1.6)) * 2 - side);
    if (side > 0) { P.legF.dy = -hop * 3; P.legF.dx = 1; } else { P.legB.dy = -hop * 3; P.legB.dx = -1; }
    P.armF.hand = P.armB.hand = 'claw'; P.armF.len = P.armB.len = 3.1;
    P.armF.a = 1.9 + (side > 0 ? 0.35 : -0.15) * hop; P.armB.a = 1.75 + (side < 0 ? 0.35 : -0.15) * hop; P.armB.z = 0;
    P.headY += b < 0.15 ? 1 : 0; P.headX += side;
    P.tail.a = -side * 0.6;
    if (A.emotion === 'neutral' || A.emotion === 'happy') { P.eyes = P.eyes || 'happy'; P.mouth = P.mouth || 'grin'; }
  },
  tick(A, t0, t1) {
    if (crossPeriodic(t0, t1, 0.5)) { A._emit('footstep', { foot: Math.floor(t1 / 0.5) % 2 ? 'L' : 'R' }); A.impulse('land', 0.35); }
    if (crossPeriodic(t0, t1, 1.0, 0.25)) A._emote('note');
  },
};
ACT.petted = {
  pose(P, t, A) {
    const dir = A._lookDir;
    P.headX += Math.round(dir * 1.5) ; P.torsoX += Math.round(dir * 0.6);
    P.headY += 1; P.y += 0; P.sy = 0.95;
    P.eyes = 'happy'; P.mouth = 'cat'; P.blush = 2;
    P.armF.a = 0.5 + sin(t * 3) * 0.1; P.armB.a = -0.5;
    P.tail.a = sin(t * 12) * 0.55;
    P.headX += Math.round(sin(t * 2.2) * 0.7);
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 1.3, 0.4)) A._emote('heart'); },
};
ACT.dragged = {
  pose(P, t, A) {
    // real pendulum hanging from the hood (A._pend integrated in update from setMotion)
    P.pvx = 0; P.pvy = -38;
    P.rot = A._pend.a * A.facing;
    const speed = Math.hypot(A.motion.vx, A.motion.vy);
    const kf = 9 + Math.min(18, speed / 60), k = sin(A._kickPh);
    const trail = clamp(-A.motion.vx * A.facing / 500, -1, 1); // legs trail behind the motion
    P.armF.a = 2.5 + sin(t * kf) * 0.45; P.armB.a = 2.3 + sin(t * kf + 2) * 0.45; P.armF.hand = P.armB.hand = 'wave';
    const amp = 1.2 + Math.min(1.5, speed / 400);
    P.legF.dx = k * amp + trail * 1.5; P.legF.dy = 0.8 - Math.max(0, k) * 2.4; P.legB.dx = -k * amp + trail * 1.5; P.legB.dy = 0.8 - Math.max(0, -k) * 2.4;
    P.legF.sa = P.legB.sa = 0.35;
    P.torsoY += 1; P.hipY += 1;
    P.tail.a = sin(t * 11) * 0.5 + trail * 0.6;
    if (speed > 650) { P.eyes = 'wide'; P.mouth = 'wah2'; P.brows = 'worried'; P.sweat = 1; P.blush = 2; }
    else if (speed > 250) { P.eyes = 'wide'; P.mouth = 'o'; P.brows = 'up'; }
    else if (['neutral', 'happy', 'excited', 'surprised'].includes(A.emotion)) { P.eyes = 'sparkle'; P.mouth = 'grin'; }
    P.shadow = 0;
  },
};
ACT.beg = {
  pose(P, t) {
    P.armF.a = 2.7; P.armB.a = 2.75; P.armF.len = P.armB.len = 3.0; P.armB.z = 0; P.armF.z = 1;
    P.armF.hand = P.armB.hand = 'fist';
    P.headX += Math.round(sin(t * 2.6) * 1); P.faceY -= 0; P.lookY = -1;
    P.y += sq(t * 1.3, 0.25) ? -1 : 0; P.legF.sa = P.legB.sa = sq(t * 1.3, 0.25) ? -0.3 : 0;
    P.eyes = 'puppy'; P.mouth = P.mouth || 'pout'; P.blush = 2; P.brows = 'sad';
    P.tail.a = sin(t * 7) * 0.4;
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 2.5, 1)) A._emote('sparkle', { count: 2 }); },
};
ACT.peek = {
  pose(P, t) {
    const lean = 0.5 + 0.5 * sin(t * 1.4);
    const ducked = (t % 6) > 4.6;
    const k = ducked ? 0 : lean;
    P.headX += Math.round(2 + k * 3); P.torsoX += Math.round(k * 2); P.headY += 1; P.hipY += 1;
    P.armF.a = 2.3; P.armB.a = 2.1; P.armF.hand = P.armB.hand = 'claw'; P.armF.len = P.armB.len = 3.2; P.armB.z = 0;
    P.legF.dx = 1; P.legB.dx = -1;
    P.lookX = 1; P.eyes = P.eyes || (ducked ? 'closed' : 'open'); P.mouth = P.mouth || 'smirk';
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 6, 4.7)) A._emote('question'); },
};
ACT.hum = {
  pose(P, t) {
    const s = sin(t * TAU / 2.4 * 2);
    P.headX += Math.round(s * 1.2); P.x += Math.round(s * 0.6);
    P.eyes = P.eyes || 'happy'; P.mouth = P.mouth || (sq(t * 1.6) ? 'tiny_o' : 'small');
    P.armF.a = 0.35 + s * 0.15; P.armB.a = -0.35 + s * 0.15;
    P.tail.a = s * 0.45; P.legF.sa = s > 0.5 ? -0.25 : 0; P.legB.sa = s < -0.5 ? -0.25 : 0;
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 1.4, 0.3)) A._emote('note'); },
};
ACT.doodle = {
  pose(P, t) {
    P.armF.a = 1.55 + sin(t * 13) * 0.22; P.armF.len = 3.8 + cos(t * 13) * 0.6; P.armF.hand = 'fist';
    P.armB.a = 0.5;
    P.headX += 1; P.lookX = 1; P.lookY = 0;
    P.eyes = P.eyes || 'narrow'; P.mouth = P.mouth || 'focus'; P.brows = P.brows || 'flat';
    P.prop = 'hand';
    P.tail.a = sin(t * 4) * 0.3;
  },
};
ACT.tantrum = {
  pose(P, t) {
    const st = sin(t * TAU * 2.2);
    P.legF.dy = -Math.max(0, st) * 3; P.legB.dy = -Math.max(0, -st) * 3;
    P.armF.a = sq(t * 4.4) ? 2.7 : 0.6; P.armB.a = sq(t * 4.4 + 0.5) ? 2.6 : 0.5; P.armF.hand = P.armB.hand = 'fist';
    P.headX += Math.round(sin(t * 22) * 1);
    P.eyes = P.eyes || 'squeeze'; P.mouth = sq(t * 3) ? 'wah' : 'teeth'; P.brows = 'angry'; P.blush = 2;
    P.tail.a = sin(t * 18) * 0.6;
  },
  tick(A, t0, t1) {
    const s0 = Math.floor(t0 * 4.4), s1 = Math.floor(t1 * 4.4);
    if (s1 !== s0) { A._emit('footstep', { foot: s1 % 2 ? 'L' : 'R' }); if (s1 % 2) A._emote('dust', { count: 2 }); }
    if (crossPeriodic(t0, t1, 0.9, 0.2)) A._emote('steam');
    if (crossPeriodic(t0, t1, 2.0, 1)) A._emote('anger');
  },
};
ACT.dizzy = {
  pose(P, t) {
    const w = sin(t * 2.6);
    P.rot = Math.abs(w) > 0.75 ? Math.sign(w) * 0.2 : 0; P.pvy = 0;
    P.headX += Math.round(sin(t * 3.4) * 1.5); P.x += Math.round(w * 1.2);
    P.armF.a = 0.7 + sin(t * 4) * 0.4; P.armB.a = -0.7 + sin(t * 4.6) * 0.4;
    P.legF.dx = Math.round(sin(t * 2.6) * 1);
    P.eyes = 'spiral'; P.mouth = 'wavy';
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 1.7)) A._emote('stars', { life: 1.7 }); },
};

// ---------------------------------------------------------------------------- one-shots
ACT.jump = {
  pose(P, t) {
    if (t < 0.15) {
      const k = E.out(t / 0.15);
      P.sy = 1 - 0.2 * k; P.armF.a = 0.2 - 1.0 * k; P.armB.a = -0.2 - 1.0 * k; P.headY += Math.round(k);
      P.eyes = P.eyes || 'narrow';
    } else {
      const k = seg(t, 0.15, 0.32);
      P.sy = 1.14 - 0.1 * k; P.armF.a = 2.6; P.armB.a = 2.4; P.armF.hand = P.armB.hand = 'wave';
      P.legF.dy = -1 * k; P.legB.dy = -2 * k; P.y -= 1; P.shadow = 0;
    }
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.15)) { A._emit('launch'); A._emote('dust', { count: 3 }); } },
};
ACT.land = {
  pose(P, t) {
    const k = t / 0.24;
    P.sy = k < 0.35 ? 0.8 + 0.1 * (k / 0.35) : 0.9 + 0.1 * E.outBack(seg(k, 0.35, 1));
    P.armF.a = 1.2 - k; P.armB.a = -1.2 + k; P.armF.hand = P.armB.hand = 'wave';
    P.legF.dx = 1 - k; P.legB.dx = -1 + k;
    P.eyes = P.eyes || (k < 0.5 ? 'squeeze' : null);
  },
  enter(A) { A._emit('land'); A._emote('dust', { count: 4 }); },
};
ACT.wave = {
  pose(P, t) {
    const k = seg(t, 0, 0.2) * (1 - seg(t, 1.1, 1.3));
    P.armF.a = lerp(0.2, 2.65 + sin(t * 13) * 0.45, k); P.armF.hand = 'wave'; P.armF.z = 1;
    P.eyes = P.eyes || 'happy'; P.mouth = P.mouth || 'grin';
    P.headX += Math.round(k); P.tail.a = sin(t * 10) * 0.4;
  },
};
ACT.yawn = {
  pose(P, t) {
    const a = seg(t, 0.1, 0.45), b = 1 - seg(t, 1.05, 1.4);
    const k = Math.min(a, b);
    P.faceY -= Math.round(k); P.headY -= Math.round(k);
    P.armF.a = lerp(0.2, 2.9, E.inOut(k)); P.armB.a = lerp(-0.2, 3.0, E.inOut(k)); P.armF.hand = P.armB.hand = 'fist';
    P.sy = 1 + 0.05 * k;
    P.mouth = k > 0.3 ? 'yawn' : t < 0.5 ? 'o' : 'munch'; P.eyes = k > 0.3 ? 'squeeze' : 'half';
    P.tears = k > 0.7 && t > 0.8 ? 1 : 0;
  },
};
ACT.stretch = {
  pose(P, t) {
    const k = Math.min(seg(t, 0, 0.45), 1 - seg(t, 1.0, 1.4));
    const e = E.inOut(k);
    P.armF.a = lerp(0.2, PI - 0.15, e); P.armB.a = lerp(-0.2, PI + 0.15, e); P.armF.len = P.armB.len = 3.6 + e * 0.6;
    P.armF.hand = P.armB.hand = 'wave';
    P.sy = 1 + 0.07 * e; P.y -= Math.round(e); P.legF.sa = P.legB.sa = -0.35 * e;
    P.eyes = e > 0.4 ? 'squeeze' : null; P.mouth = e > 0.4 ? 'o' : null;
    P.headX += Math.round(sin(t * 8) * e * 0.6);
  },
};
ACT.roar = {
  pose(P, t) {
    if (t < 0.4) {
      const k = E.out(t / 0.4);
      P.sy = 1 - 0.1 * k; P.headX -= Math.round(k); P.armF.a = -0.6 * k; P.armB.a = -0.8 * k; P.eyes = 'narrow'; P.mouth = 'small';
    } else if (t < 1.05) {
      const k = E.outBack(seg(t, 0.4, 0.55));
      P.sy = 0.9 + 0.12 * k; P.headX += Math.round(2 * k); P.torsoX += 1;
      P.armF.a = 2.0 + sin(t * 30) * 0.1; P.armB.a = 1.8; P.armF.hand = P.armB.hand = 'claw'; P.armB.z = 0;
      P.mouth = 'roar'; P.eyes = 'angry'; P.brows = 'angry';
      P.x += Math.round(sin(t * 60) * 0.6);
      P.tail.a = sin(t * 30) * 0.3 + 0.3;
    } else { P.eyes = 'happy'; P.mouth = 'grin'; }
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.45)) { A._emote('yell'); A.impulse('shake', 0.5); } if (cross(t0, t1, 0.7)) A._emote('yell'); },
};
ACT.bleh = {
  pose(P, t) {
    const k = Math.min(seg(t, 0, 0.15), 1 - seg(t, 0.95, 1.1));
    P.mouth = k > 0.5 ? 'tongue' : null; P.eyes = k > 0.5 ? 'open' : null; P.eyesR = k > 0.5 ? 'happy' : null;
    P.armF.a = lerp(0.2, 2.95, k); P.armB.a = lerp(-0.2, 3.1, k); P.armF.len = P.armB.len = 3.9;
    P.armF.hand = P.armB.hand = 'wave'; P.armF.ha = sin(t * 24) * 0.4;
    P.headX += Math.round(sin(t * 9) * k); P.y -= sq(t * 4) && k > 0.5 ? 1 : 0;
  },
};
ACT.sneeze = {
  pose(P, t) {
    if (t < 0.6) {
      const k = E.in(t / 0.6);
      P.headY -= Math.round(k * 1.5); P.faceY -= Math.round(k); P.headX -= Math.round(k);
      P.eyes = k < 0.5 ? 'half' : 'squeeze'; P.mouth = k < 0.5 ? 'tiny_o' : 'o';
      P.armF.a = 0.2 - k * 0.6; P.armB.a = -0.2 - k * 0.6;
    } else if (t < 0.85) {
      P.headX += 2; P.headY += 1; P.eyes = 'squeeze'; P.mouth = 'open'; P.armF.a = 0.8; P.armB.a = 0.6; P.sy = 0.92;
    } else {
      P.eyes = 'half'; P.mouth = 'small'; P.armF.a = 2.2; P.armF.len = 3.3; P.armF.hand = 'fist';
    }
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.6)) { A._emote('puff', { count: 4 }); A._emote('spit'); A.impulse('squish', 0.6); } },
};
ACT.poked = {
  pose(P, t) {
    if (t < 0.16) { P.sy = 0.86; P.x -= 1; P.eyes = 'squeeze'; P.mouth = 'wavy'; P.armF.a = 1.2; P.armB.a = 1.0; P.armF.hand = P.armB.hand = 'fist'; }
    else {
      const k = 1 - seg(t, 0.16, 0.7);
      P.eyes = 'happy'; P.mouth = 'grin'; P.x += Math.round(sin(t * 50) * k);
      P.armF.a = 2.4; P.armF.len = 3.2; P.armF.hand = 'fist'; P.armF.z = 1; P.blush = 2;
    }
  },
};
ACT.hit = {
  pose(P, t) {
    const k = t < 0.15 ? E.out(t / 0.15) : 1 - E.inOut(seg(t, 0.45, 0.85));
    P.rot = -0.4 * k; P.pvx = -3; P.pvy = 0; P.x -= Math.round(2 * k);
    P.armF.a = 1.6 * k; P.armB.a = 1.9 * k; P.armF.hand = P.armB.hand = 'wave';
    P.legF.dx = 2 * k; P.legF.dy = -1.5 * k;
    P.eyes = t < 0.6 ? 'x' : 'squeeze'; P.mouth = 'wavy'; P.brows = 'worried';
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.12)) { A._emote('stars', { count: 3, life: 0.9 }); A.impulse('shake', 0.6); } },
};
ACT.cheer = {
  pose(P, t) {
    const hop = t > 0.2 && t < 0.6 ? sin(seg(t, 0.2, 0.6) * PI) : 0;
    P.y -= Math.round(hop * 4); P.sy = t < 0.2 ? 0.9 : 1 + hop * 0.06;
    P.armF.a = PI - 0.35 + sin(t * 16) * 0.2; P.armB.a = PI + 0.35 + sin(t * 16 + 1) * 0.2; P.armF.hand = P.armB.hand = 'fist';
    P.legF.dy = -hop * 2; P.legB.dy = -hop * 1;
    P.eyes = 'happy'; P.mouth = 'grin'; P.tail.a = sin(t * 14) * 0.5; P.shadow = hop > 0.3 ? 0 : 1;
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.25)) A._emote('sparkle', { count: 3 }); if (cross(t0, t1, 0.58)) A._emit('land'); },
};
ACT.throw = {
  pose(P, t, A) {
    let a;
    if (t < 0.4) { const k = E.out(t / 0.4); a = lerp(0.2, -2.5, k); P.headX -= Math.round(k); P.torsoX -= Math.round(k); P.sy = 1 - 0.06 * k; P.eyes = 'squeeze'; P.mouth = 'teeth'; }
    else if (t < 0.5) { const k = E.in(seg(t, 0.4, 0.5)); a = lerp(-2.5, 1.9, k); P.headX += Math.round(2 * k); P.torsoX += Math.round(k); P.eyes = 'narrow'; P.mouth = 'open'; }
    else { const k = E.out(seg(t, 0.5, 0.9)); a = lerp(1.9, 0.3, k); P.headX += Math.round(2 * (1 - k)); P.eyes = 'happy'; P.mouth = 'grin'; }
    P.armF.a = a; P.armF.hand = 'fist'; P.armF.z = t < 0.42 ? -1 : 1; P.armF.len = 3.8;
    P.armB.a = t < 0.45 ? 0.6 : -0.4;
    P.legF.dx = t > 0.42 ? 1.5 : -0.5; P.legB.dx = t > 0.42 ? -1 : 0.5;
    P.prop = 'hand'; P.propHide = t >= 0.47 ? 1 : 0;
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.47)) A._emit('release'); },
};
ACT.wake_up = {
  pose(P, t, A) {
    if (t < 0.3) { lieBase(P); P.tuck = 1; P.eyes = 'wide'; P.mouth = 'o'; P.brows = 'up'; P.y -= t < 0.1 ? 1 : 0; }
    else if (t < 0.75) {
      const k = E.inOut(seg(t, 0.3, 0.75));
      blendPoses(P, lieBase, bedSit, k);
      P.eyes = 'half'; P.mouth = 'small';
    } else if (t < 1.2) {
      bedSit(P);
      P.armF.a = 2.5 + sin(t * 24) * 0.15; P.armF.len = 3.3; P.armF.hand = 'fist'; P.armF.z = 1;
      P.eyes = 'closed'; P.mouth = 'yawn';
    } else {
      const k = E.outBack(seg(t, 1.2, 1.6));
      blendPoses(P, bedSit, () => {}, k);
      P.eyes = 'half'; P.mouth = 'small';
    }
  },
  enter(A) { A._emote('exclaim'); },
};
ACT.lie_down = {
  pose(P, t) {
    const k = E.inOut(seg(t, 0.05, 0.7));
    if (k < 0.5) blendPoses(P, () => {}, bedSit, k * 2);
    else blendPoses(P, bedSit, lieBase, (k - 0.5) * 2);
    if (k > 0.9) P.tuck = 1; // pulls the blanket up
    P.eyes = k > 0.8 ? 'half' : null;
  },
};
ACT.sit_down = {
  pose(P, t) { const k = E.outBack(seg(t, 0, 0.4)); blendPoses(P, () => {}, sitBase, k); },
  tick(A, t0, t1) { if (cross(t0, t1, 0.3)) A.impulse('land', 0.4); },
};
ACT.stand_up = {
  pose(P, t) { const k = E.outBack(seg(t, 0, 0.4)); blendPoses(P, sitBase, () => {}, k); },
};
ACT.scratch_head = {
  pose(P, t) {
    const k = Math.min(seg(t, 0, 0.2), 1 - seg(t, 1.1, 1.3));
    P.armF.a = lerp(0.2, 3.0 + sin(t * 26) * 0.12, k); P.armF.len = 3.9; P.armF.hand = 'claw'; P.armF.z = 1;
    P.eyes = k > 0.5 ? 'look_up' : null; P.mouth = k > 0.5 ? 'pout' : null; P.lookY = -1; P.lookX = 1;
    P.headX -= Math.round(k);
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.25)) A._emote('question'); },
};
ACT.shrug = {
  pose(P, t) {
    const k = E.inOut(Math.min(seg(t, 0, 0.25), 1 - seg(t, 0.75, 1.0)));
    P.headY += Math.round(k); P.armF.a = lerp(0.2, 1.4, k); P.armB.a = lerp(-0.2, -1.4, k); P.armF.len = P.armB.len = 3.4;
    P.armF.hand = P.armB.hand = 'open'; P.armF.ha = PI * k; P.armB.ha = -PI * k;
    P.eyes = k > 0.5 ? 'smug' : null; P.mouth = k > 0.5 ? 'smirk' : null;
  },
};
ACT.nod = {
  pose(P, t) {
    const n = (t > 0.1 && t < 0.28) || (t > 0.45 && t < 0.63) ? 1 : 0;
    P.headY += n; P.faceY += n; P.eyes = 'happy'; P.mouth = 'smile';
  },
};
ACT.gulp = {
  pose(P, t) {
    if (t < 0.25) { P.puff = 1; P.mouth = 'puff'; P.eyes = 'narrow'; }
    else if (t < 0.45) { P.headY += 1; P.eyes = 'wide'; P.mouth = 'flat'; P.sy = 0.96; }
    else { P.eyes = 'happy'; P.mouth = 'smile'; }
  },
};
ACT.spit = {
  pose(P, t) {
    if (t < 0.35) { P.eyes = 'squeeze'; P.mouth = 'yuck'; P.puff = 1; P.headX -= 1; P.sy = 0.96; }
    else if (t < 0.55) { P.headX += 2; P.eyes = 'squeeze'; P.mouth = 'open'; P.armF.a = 0.7; }
    else { const k = 1 - seg(t, 0.55, 1.1); P.eyes = 'squeeze'; P.mouth = 'tongue'; P.x += Math.round(sin(t * 46) * k); P.brows = 'angry'; }
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.36)) { A._emote('spit'); A.impulse('squish', 0.4); } },
};
ACT.cartwheel = {
  pose(P, t) {
    const k = E.inOut(seg(t, 0.05, 0.85));
    P.rot = k * TAU; P.pvx = 0; P.pvy = -18;
    P.y -= Math.round(sin(k * PI) * 4);
    P.armF.a = PI - 0.5; P.armB.a = PI + 0.5; P.armF.hand = P.armB.hand = 'open';
    P.legF.dx = 2 * sin(k * PI); P.legB.dx = -2 * sin(k * PI); P.legF.dy = -1; P.legB.dy = -1;
    P.eyes = t > 0.85 ? 'happy' : 'squeeze'; P.mouth = 'grin'; P.shadow = 0;
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.85)) { A._emit('land'); A._emote('dust', { count: 3 }); A._emote('sparkle', { count: 2 }); } },
};
ACT.trip = {
  pose(P, t, A) {
    if (t < 0.25) { const k = t / 0.25; P.headX += Math.round(2 * k); P.armF.a = 1.5 * k; P.armB.a = 1.2 * k; P.legB.dx = -2 * k; P.legB.dy = -1.5 * k; P.eyes = 'wide'; P.mouth = 'o'; }
    else if (t < 0.45) {
      const k = E.in(seg(t, 0.25, 0.45));
      P.rot = k * PI / 2; P.pvx = 6; P.pvy = 0; P.armF.a = 2.3; P.armB.a = 2.0; P.eyes = 'wide'; P.mouth = 'o';
    } else if (t < 1.0) {
      P.rot = PI / 2; P.pvx = 6; P.pvy = 0; P.y += 0; P.armF.a = 2.6; P.armB.a = 2.4; P.armF.hand = P.armB.hand = 'wave';
      P.legF.dy = -2 + sin(t * 20) * 1; P.legB.dy = -1;
      P.eyes = 'squeeze'; P.mouth = t > 0.7 ? 'wah2' : 'wavy';
    } else {
      const k = E.out(seg(t, 1.0, 1.4));
      P.rot = (1 - k) * PI / 2; P.pvx = 6; P.pvy = 0; P.eyes = 'teary'; P.mouth = 'pout';
    }
    if (P.rot) P.shadow = 2;
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.45)) { A._emit('land'); A._emote('dust', { count: 5 }); A.impulse('shake', 0.4); } },
};
ACT.finger_guns = {
  pose(P, t) {
    const k = E.outBack(seg(t, 0, 0.2)) * (1 - seg(t, 0.95, 1.1));
    const rec = (t > 0.45 && t < 0.55) || (t > 0.7 && t < 0.8) ? 0.35 : 0;
    P.armF.a = lerp(0.2, 1.55 + rec, k); P.armB.a = lerp(-0.2, 1.4 + rec, k); P.armB.z = 0;
    P.armF.hand = P.armB.hand = k > 0.5 ? 'point' : 'open';
    P.eyes = 'open'; P.eyesR = 'happy'; P.mouth = 'smirk'; P.headX += Math.round(k);
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.46)) A._emote('shine', { x: (A._anch.hand.x + 4) * A.facing, y: A._anch.hand.y - 1 }); },
};
ACT.hug = {
  pose(P, t) {
    let k;
    if (t < 0.4) { k = E.out(t / 0.4); P.armF.a = lerp(0.2, 2.2, k); P.armB.a = lerp(-0.2, -2.2, k); P.armF.hand = P.armB.hand = 'wave'; P.eyes = 'happy'; P.mouth = 'grin'; }
    else if (t < 1.25) {
      k = E.outBack(seg(t, 0.4, 0.6));
      P.armF.a = lerp(2.2, 1.0, k); P.armB.a = lerp(-2.2, 1.25, k); P.armB.z = 2; P.armF.z = 2; P.armF.len = P.armB.len = 3.8;
      P.armF.hand = P.armB.hand = 'fist'; P.eyes = 'happy'; P.mouth = 'cat'; P.blush = 2;
      P.headX += Math.round(sin(t * 7) * 1); P.sy = 0.97;
    } else { k = E.inOut(seg(t, 1.25, 1.5)); P.armF.a = lerp(1.0, 0.2, k); P.armB.a = lerp(1.25, -0.2, k); P.eyes = 'happy'; P.mouth = 'smile'; }
    P.tail.a = sin(t * 12) * 0.5;
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.6)) A._emote('hearts', { count: 3 }); },
};
ACT.pickup = {
  pose(P, t) {
    const k = t < 0.3 ? E.inOut(t / 0.3) : 1 - E.inOut(seg(t, 0.35, 0.65));
    P.sy = 1 - 0.13 * k; P.headY += Math.round(2 * k); P.headX += Math.round(2 * k); P.torsoX += Math.round(k);
    P.armF.a = lerp(0.2, 0.75, k); P.armF.len = 3.6 + k * 1.2; P.armF.hand = t > 0.3 ? 'fist' : 'open';
    P.legF.dx = 1.5 * k; P.legB.dx = -1 * k;
    P.lookY = 1; P.lookX = 1;
  },
  tick(A, t0, t1) { if (cross(t0, t1, 0.3)) A._emit('grab'); },
};

// ---------------------------------------------------------------------------- yeet physics
const flail = (P, t, f = 20) => {
  P.armF.a = 2.4 + sin(t * f) * 0.8; P.armB.a = 2.1 + sin(t * f + 2.1) * 0.8; P.armF.hand = P.armB.hand = 'wave';
  const k = sin(t * f * 0.8);
  P.legF.dx = k * 2; P.legF.dy = -Math.max(0, k) * 2.5; P.legB.dx = -k * 2; P.legB.dy = -Math.max(0, -k) * 2.5;
  P.tail.a = sin(t * f * 0.6) * 0.6;
};
ACT.tumble = {
  pose(P, t, A) {
    P.rot = A._spinAng; P.rotSteps = 16; P.pvx = 0; P.pvy = -19;
    flail(P, t, 22);
    const fast = Math.abs(A._spin) > 6;
    P.eyes = fast ? 'spiral' : (sq(t * 3) ? 'squeeze' : 'wide');
    P.puff = 1; P.mouth = fast ? 'puff' : 'wavy'; P.brows = 'worried';
    P.shadow = 0;
  },
};
// local wall side: +1 = wall in front of him (after facing flip), -1 = behind
const splatSide = A => {
  const s = A._splatSide;
  if (s === 'floor' || s === 'ceiling') return s;
  return (s === 'left' ? -1 : 1) * A.facing;
};
function splatPose(P, A, k) { // k = flatness 0..1
  const side = splatSide(A);
  P.hsq = 1; P.shadow = 0;
  if (side === 'floor' || side === 'ceiling') {
    P.scy = side === 'floor' ? 0 : -38; P.sy = 1 - 0.55 * k; P.sx = 1 + 0.5 * k;
    P.armF.a = lerp(0.2, 1.9, k); P.armB.a = lerp(-0.2, -1.9, k);
    P.legF.dx = 3 * k; P.legB.dx = -3 * k;
  } else {
    P.scx = side * 11; P.scy = -19; P.sx = 1 - 0.55 * k; P.sy = 1 + 0.22 * k;
    P.armF.a = lerp(0.2, 2.6, k); P.armB.a = lerp(-0.2, -2.6, k);
    P.legF.dx = 1.5 * k; P.legB.dx = -1.5 * k;
  }
  P.armF.hand = P.armB.hand = 'wave'; P.armB.z = 1;
  P.eyes = 'x'; P.mouth = 'wavy'; P.brows = 'worried';
}
ACT.splat = {
  pose(P, t, A) {
    const k = t < 0.05 ? t / 0.05 : t < 0.45 ? 1 : 1 - 0.25 * E.out(seg(t, 0.45, 0.6));
    splatPose(P, A, k);
    if (t > 0.3) P.eyes = 'spiral';
  },
  enter(A) { A._splatSide = A._opts.side || 'right'; A.impulse('shake', 0.6); },
};
ACT.wall_slide = {
  pose(P, t, A) {
    if (A._splatSide === 'floor' || A._splatSide === 'ceiling') A._splatSide = A.facing > 0 ? 'right' : 'left';
    splatPose(P, A, 0.7);
    P.armF.a = 2.9 + sin(t * 2) * 0.1; P.armB.a = -2.9;
    P.legF.dx = sin(t * 3) * 1; P.legB.dx = -sin(t * 3) * 1; P.legF.dy = 1; P.legB.dy = 1;
    P.eyes = 'spiral'; P.mouth = sq(t * 0.8) ? 'wavy' : 'o';
    P.headY += Math.round(sin(t * 4)); P.tail.a = sin(t * 2) * 0.3;
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 2, 0.3)) A._emote('stars', { count: 3, life: 1.6 }); },
};
ACT.faceplant = {
  pose(P, t) {
    P.pvx = 0; P.pvy = -19; P.rotSteps = 16;
    if (t < 0.95) {
      P.rot = PI;
      const k = sin(t * 18);
      P.legF.dx = k * 2.2; P.legF.dy = -1 - Math.max(0, k); P.legB.dx = -k * 2.2; P.legB.dy = -1 - Math.max(0, -k);
      P.armF.a = 2.9; P.armB.a = 3.3; P.armF.hand = P.armB.hand = 'wave';
      P.x += Math.round(sin(t * 11) * 0.8); P.tail.a = sin(t * 14) * 0.7;
      P.sy = t < 0.12 ? 0.8 : 1; P.sx = t < 0.12 ? 1.2 : 1;
      P.eyes = 'squeeze'; P.mouth = 'wavy'; P.shadow = 2;
    } else if (t < 1.45) {
      const k = E.inOut(seg(t, 0.95, 1.45));
      P.rot = PI + k * PI; P.y -= Math.round(sin(k * PI) * 5);
      P.armF.a = 2.4; P.armB.a = 2.2; P.eyes = 'squeeze'; P.mouth = 'pout'; P.shadow = 0;
    } else {
      const k = 1 - seg(t, 1.45, 1.8);
      P.headX += Math.round(sin(t * 40) * 1.2 * k); P.eyes = 'teary'; P.mouth = 'pout'; P.blush = 2;
    }
  },
  tick(A, t0, t1) { if (cross(t0, t1, 1.45)) { A._emote('dust', { count: 4 }); } },
  enter(A) { A._emote('dust', { count: 5 }); A.impulse('shake', 0.5); },
};

// ---------------------------------------------------------------------------- bond (love / fear)
ACT.cower = {
  pose(P, t) {
    P.sy = 0.9; P.headY += 2; P.hipY += 1;
    P.legF.dx = 1; P.legB.dx = -1; P.legF.sa = P.legB.sa = -0.2;
    P.armF.a = 2.95; P.armB.a = 3.15; P.armF.len = P.armB.len = 3.4; P.armF.hand = P.armB.hand = 'claw'; P.armF.z = 1; P.armB.z = 1;
    P.x += Math.round(sin(t * 60) * 0.7);
    const peek = (t % 3) > 2;
    P.eyes = peek ? 'wide' : 'squeeze'; P.lookY = peek ? -1 : 0; P.lookX = peek ? 1 : 0;
    P.mouth = 'wavy'; P.brows = 'worried'; P.sweat = 1; P.tail.a = 0.9;
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 1.6, 0.4)) A._emote('sweat'); if (crossPeriodic(t0, t1, 3, 1.2)) A._emote('shiver'); },
};
ACT.snuggle = {
  pose(P, t, A) {
    const dir = A._lookDir >= -0.1 ? 1 : -1;
    P.headX += 3 * dir + Math.round(sin(t * 2.2) * 0.8); P.torsoX += dir;
    P.headY += sq(t * 1.5) ? 1 : 0;
    P.armF.a = 1.5; P.armB.a = 1.6; P.armF.len = P.armB.len = 3.4; P.armF.hand = P.armB.hand = 'fist'; P.armB.z = 0;
    P.legB.dy = -Math.max(0, sin(t * 3)) * 2; P.legB.dx = -1;
    P.eyes = 'happy'; P.mouth = 'small'; P.blush = 1;
    P.tail.a = sin(t * 12) * 0.55;
  },
  tick(A, t0, t1) { if (crossPeriodic(t0, t1, 6, 2.5)) A._emote('heart'); },
};

// =============================================================================================
export class Animator {
  constructor({ scale = 3, dpr = 1 } = {}) {
    this.scale = scale; this.dpr = dpr;
    this._action = 'idle'; this._t = 0; this._opts = {}; this._ended = false;
    this.emotion = 'neutral'; this.intensity = 1; this.facing = 1; this.look = null;
    this.motion = { vx: 0, vy: 0, grounded: true };
    this.prop = null; this._look = SP.LOOKS.cookie; this.setOutfit({});
    this._handlers = {};
    this._last = { x: 0, y: 0 };
    this._raster = new Raster(BW, BH);
    this._canvas = makeCanvas(BW, BH);
    this._cctx = this._canvas.getContext('2d');
    this._img = this._cctx.createImageData(BW, BH);
    this._img32 = new Uint32Array(this._img.data.buffer);
    this._fx = new FX();
    this._pose = newPose();
    this._from = null; this._blendT = 1; this._blendDur = 0.12;
    this._dirty = true;
    this._time = 0;
    // body-language vector (lerped toward emotion target)
    this._body = Object.fromEntries(BODY_KEYS.map(k => [k, 0]));
    // blink / look / saccade state
    this._blinkT = rnd(1, 3); this._blinkPhase = -1; this._blinkDouble = false;
    this._sacc = { x: 0, y: 0, t: 1 }; this._faceShift = 0; this._lookDir = 0; this._lookXY = [0, 0];
    this._emoTrans = 0;
    // springs
    this._sq = 0; this._sqV = 0;            // squash (sy = 1 + sq)
    this._jig = { x: 0, y: 0, vx: 0, vy: 0 }; // spike jiggle
    this._prevHead = null; this._prevHeadV = { x: 0, y: 0 };
    this._shakeT = 0; this._boopT = 0; this._kick = 0;
    // locomotion
    this._walkPh = 0; this._flapPh = 0; this._flapHz = 6; this._panic = 0; this._panicT = rnd(5, 9);
    this._tongue = false; this._tongueT = 3;
    this._windT = 0; this._tearT = 0; this._fxT = {};
    this._quirk = null; this._quirkT = rnd(4, 7);
    this._bites = 0; this._pageT = -1; this._nod = null; this._dangle = false;
    this._bubble = 0; this._bubbleForce = 0;
    this._spin = 0; this._spinAng = 0; this._pend = { a: 0, v: 0 }; this._kickPh = 0; this._prevVx = 0;
    this._splatSide = 'right'; this._blushT = 0;
    this._anch = this._defaultAnchors();
    this._opt = { shadow: true, fx: 1, reduceMotion: false, debug: false };
    this._frameMs = 0;
  }

  // ----------------------------------------------------------------------------- public API
  setScale(n) { this.scale = n; }
  setDpr(d) { this.dpr = d; }
  get action() { return this._action; }

  play(action, opts = {}) {
    if (!ACT[action]) action = 'idle';
    const isLoop = this._isLoop(action, opts);
    if (action === this._action && (this._isLoop(action, this._opts)) && isLoop) {
      if (opts.speed != null) this._opts.speed = opts.speed;
      if (opts.onEnd) this._opts.onEnd = opts.onEnd;
      if (opts.dangle != null) this._dangle = !!opts.dangle;
      return;
    }
    const prev = this._action;
    this._from = JSON.parse(JSON.stringify(this._pose));
    this._blendT = 0;
    this._blendDur = ONE_SHOT[action] && ONE_SHOT[action] < 0.45 ? 0.05 : 0.12;
    if (action === 'jump' || action === 'land' || action === 'hit' || action === 'poked') this._blendDur = 0.04;
    this._action = action; this._opts = { ...opts }; this._t = 0; this._ended = false;
    this._dangle = !!opts.dangle;
    // leaving sleep: pop the snot bubble (startled!)
    if ((prev === 'sleep' || prev === 'doze') && this._bubble > 0.5) {
      this._emote('pop'); this._bubble = 0; this._bubbleForce = 0;
    }
    if (prev !== action) this._quirk = null;
    ACT[action].enter?.(this);
  }

  setEmotion(emotion, intensity = 1) {
    if (!EMO[emotion]) emotion = 'neutral';
    if (emotion !== this.emotion) {
      this._emoTrans = 0.08; // transition blink frame
      if (emotion === 'surprised' || emotion === 'scared') this.impulse('jump', 0.4);
    }
    this.emotion = emotion; this.intensity = clamp(intensity, 0, 1.5);
  }
  setFacing(dir) { if (dir) this.facing = dir < 0 ? -1 : 1; }
  lookAt(pt) { this.look = pt && Number.isFinite(pt.x) && Number.isFinite(pt.y) ? { x: pt.x, y: pt.y } : null; }
  setMotion(m = {}) {
    const wasG = this.motion.grounded;
    const vyPrev = this.motion.vy;
    if (m.vx != null) this.motion.vx = m.vx;
    if (m.vy != null) this.motion.vy = m.vy;
    if (m.grounded != null) this.motion.grounded = !!m.grounded;
    if (!wasG && this.motion.grounded && vyPrev > 150) {
      this._sqV = Math.min(this._sqV, -clamp(vyPrev / 120, 1.5, 7));
    }
  }
  impulse(kind, strength = 1) {
    const s = clamp(strength, 0, 3);
    switch (kind) {
      case 'land': this._sqV = Math.min(this._sqV, -5.5 * s); this._jig.vy += 30 * s; break;
      case 'jump': this._sqV = Math.max(this._sqV, 4.5 * s); this._jig.vy -= 20 * s; break;
      case 'hit': this._shakeT = 0.35 * s; this._kick = 1; this._sqV -= 3 * s; this._boopT = 0.3; this._jig.vx -= 40 * s; break;
      case 'squish': this._sqV = Math.min(this._sqV, -8 * s); this._jig.vy += 25 * s; break;
      case 'shake': this._shakeT = Math.max(this._shakeT, 0.45 * s); break;
      case 'bounce': this._sqV = Math.max(this._sqV, 6 * s); break;
      case 'boop': this._sqV = Math.min(this._sqV, -3.5 * s); this._boopT = 0.28; this._jig.vy += 18 * s; this._blinkPhase = 0; break;
      case 'impact': this._sqV = Math.min(this._sqV, -(4 + 4 * s)); this._shakeT = Math.max(this._shakeT, 0.2 + 0.25 * s); this._boopT = 0.15 + 0.1 * s; this._jig.vy += 35 * s; this._jig.vx += (Math.random() - 0.5) * 40 * s; break;
      default: break;
    }
  }
  /** Which character to draw (SP.LOOKS id). */
  setCharacter(id) { this._look = SP.LOOKS[id] || SP.LOOKS.cookie; this._dirty = true; }
  setProp(prop) { this.prop = prop || null; }
  setOutfit(o = {}) {
    this.outfit = { hat: o.hat ?? null, face: o.face ?? null, back: o.back ?? null, top: o.top ?? 'suit', bottom: o.bottom ?? 'slacks' };
    const cl = SP.clothesFor(this.outfit.top, this.outfit.bottom);
    this._cloth = { ...cl, armC: cl.arm.map(C), legC: cl.leg.map(C) };
  }
  emote(kind, opts = {}) {
    if (kind === 'bubble') { this._bubbleForce = opts.duration ?? 6; return; }
    if (kind === 'blush') { this._blushT = opts.duration ?? 1.5; this._emote('sparkle', { count: 1 }); return; }
    this._emote(kind, opts);
  }
  /** Airborne spin speed for `tumble` (rad/s, sign = direction in facing space; 0 = upright). */
  setSpin(radPerSec = 0) {
    this._spin = Number.isFinite(radPerSec) ? radPerSec : 0;
    if (!this._spin) this._spinAng = 0;
  }

  on(ev, fn) { (this._handlers[ev] ||= new Set()).add(fn); }
  off(ev, fn) { this._handlers[ev]?.delete(fn); }

  // ----------------------------------------------------------------------------- extras (documented)
  /** Options: { shadow: bool, fx: 0..1 particle density, reduceMotion: bool, debug: bool } */
  setOptions(o = {}) { Object.assign(this._opt, o); this._fx.level = this._opt.fx; }
  /** Offset (CSS px) from the feet anchor to the hood grab point (for positioning while dragged). */
  getGrabOffset() { const c = this.scale; return { x: 0, y: -38 * c }; }
  /** All animator action names (labs / debug). */
  static get ACTIONS() { return Object.keys(ACT); }
  static get EMOTIONS() { return Object.keys(EMO); }
  static get ONE_SHOTS() { return Object.keys(ONE_SHOT); }
  /** ms spent in the last draw() (compose + blit) */
  get frameMs() { return this._frameMs; }
  /** True if the current one-shot has finished (holding its last frame). */
  get ended() { return this._ended; }

  // ----------------------------------------------------------------------------- internals
  _isLoop(action, opts) {
    if (opts && opts.loop != null) return !!opts.loop;
    return !(action in ONE_SHOT);
  }
  _emit(ev, data) {
    this._handlers[ev]?.forEach(fn => { try { fn(data); } catch (e) { console.error(e); } });
  }
  _cpa() { return Math.max(1, Math.round(this.scale * this.dpr)) / this.dpr; } // css px per art px
  _emote(kind, opts = {}) {
    if (this._opt.fx <= 0) return;
    // he's calm, not lovestruck: at most one small heart, and only now and then
    if (kind === 'heart' || kind === 'hearts') {
      const now = performance.now();
      if (now - (this._lastHeart || 0) < 7000) return;
      this._lastHeart = now; kind = 'heart'; opts = { ...opts, count: 1 };
    }
    const f = this.facing;
    const a = {};
    for (const k in this._anch) a[k] = { x: this._anch[k].x * f, y: this._anch[k].y };
    this._fx.emote(kind, a, f, opts, { x: this._last.x, y: this._last.y }, this._cpa());
  }
  _defaultAnchors() {
    return {
      head: { x: 0, y: -27 }, top: { x: 0, y: -44 }, hand: { x: 6, y: -11 }, handB: { x: -6, y: -11 },
      mouth: { x: 0, y: -20 }, feet: { x: 0, y: 0 }, eyeL: { x: -4, y: -24 }, eyeR: { x: 4, y: -24 },
      grab: { x: 0, y: -38 }, tail: { x: -12, y: -12 }, back: { x: -7, y: -14 }, prop: { x: 6, y: -11 },
    };
  }

  update(dt) {
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.1);
    const sp = this._opts.speed ?? 1;
    const adt = dt * sp;
    const t0 = this._t; this._t += adt; const t1 = this._t;
    this._time += dt;
    const name = this._action, def = ACT[name] || ACT.idle;

    // locomotion phase (synced to |vx|)
    if (LOCO[name]) {
      const vx = Math.abs(this.motion.vx);
      const strideCss = STRIDE[name] * this._cpa();
      let cad = vx > 8 ? vx / strideCss : CADENCE[name];
      cad = clamp(cad, CADENCE[name] * 0.5, CADENCE[name] * 2.4);
      const p0 = this._walkPh;
      this._walkPh += cad * adt;
      // contacts at phase .25 / .75
      const c0 = Math.floor(p0 * 2 + 0.5), c1 = Math.floor(this._walkPh * 2 + 0.5);
      if (c1 !== c0) {
        this._emit('footstep', { foot: c1 % 2 ? 'L' : 'R' });
        if ((name === 'run' || name === 'flee') && c1 % 2) this._emote('dust', { count: 2, dir: -this.facing });
        if (name === 'flee' && c1 % 3 === 0) this._emote('sweat');
      }
      if (name === 'run') { this._tongueT -= dt; if (this._tongueT < 0) { this._tongue = !this._tongue; this._tongueT = this._tongue ? rnd(0.8, 1.5) : rnd(2, 5); } }
    }
    // flapping
    if (name === 'fly' || name === 'float') {
      this._panicT -= dt;
      if (name === 'fly' && this._panicT < 0 && this._panic <= 0) { this._panic = 1.3; this._panicT = rnd(7, 13); }
      if (this._panic > 0) this._panic -= dt;
      this._flapHz = name === 'float' ? 3.6 : (this._panic > 0 ? 9 : 6);
      const f0 = this._flapPh;
      this._flapPh += this._flapHz * adt;
      if (Math.floor(this._flapPh + 0.75) !== Math.floor(f0 + 0.75)) this._emit('flap');
      this._windT -= dt;
      if (this._panic > 0 && Math.random() < dt * 2) this._emote('sweat');
    }
    if (this._tearT > 0) this._tearT -= dt;
    if (this._blushT > 0) this._blushT -= dt;
    // tumble spin (wrapped), returns upright when spin is 0
    if (this._spin) this._spinAng = (this._spinAng + this._spin * dt) % TAU;
    // dragged pendulum: hood = pivot, driven by the hold point's acceleration + air drag
    {
      const vx = this.motion.vx || 0;
      const ax = dt > 0 ? clamp((vx - this._prevVx) / dt, -8000, 8000) : 0;
      this._prevVx = vx;
      const p = this._pend;
      if (name === 'dragged') {
        const acc = -30 * sin(p.a) - 2.2 * p.v - ax * 0.011 * cos(p.a) - vx * 0.004;
        p.v += acc * dt; p.a = clamp(p.a + p.v * dt, -1.35, 1.35);
        this._kickPh += dt * (12 + Math.min(20, Math.hypot(vx, this.motion.vy || 0) / 50));
      } else { p.a *= Math.exp(-10 * dt); p.v = 0; }
    }

    // one-shot end
    const dur = ONE_SHOT[name];
    const loop = this._isLoop(name, this._opts);
    def.tick?.(this, dur && !loop ? Math.min(t0, dur) : t0, dur && !loop ? Math.min(t1, dur + 1e-6) : t1, adt);
    const endAt = dur ?? (!loop ? CYCLE[name] : null);
    if (endAt) {
      if (loop && dur && this._t >= dur) { this._t -= dur; }
      else if (!loop && !this._ended && this._t >= endAt) {
        this._ended = true;
        this._emit('actionEnd', { action: name });
        const cb = this._opts.onEnd; if (cb) { this._opts.onEnd = null; try { cb(); } catch (e) { console.error(e); } }
      }
    }

    // idle quirks
    if (name === 'idle' && this.motion.grounded) {
      if (this._quirk) { this._quirk.t += dt; if (this._quirk.t > this._quirk.dur) this._quirk = null; }
      else if ((this._quirkT -= dt) < 0) {
        const pool = ['rock', 'look', 'look', 'bandaid', 'balance', 'tail', 'roarlet'];
        const lowE = ['sleepy', 'sad', 'bored', 'sulky', 'asleep', 'crying'].includes(this.emotion);
        const kind = lowE ? 'look' : pool[(Math.random() * pool.length) | 0];
        this._quirk = { kind, t: 0, dur: { rock: 1.6, look: 1.8, bandaid: 1.8, balance: 2.4, tail: 1.6, roarlet: 1.4 }[kind] };
        this._quirkT = rnd(4, 8);
      }
    }

    // emotion body vector
    const em = EMO[this.emotion] || EMO.neutral, tgt = em.body || {}, I = Math.min(1, this.intensity);
    const kk = 1 - Math.exp(-6 * dt);
    for (const k of BODY_KEYS) this._body[k] += ((tgt[k] || 0) * I - this._body[k]) * kk;
    // emotion fx
    if (em.fx && !this._opt.reduceMotion) {
      const [kind, per] = em.fx;
      this._fxT[kind] = (this._fxT[kind] ?? per * 0.5) - dt * I;
      if (this._fxT[kind] < 0) { this._fxT[kind] = per; if (!(kind === 'tears' && name === 'cry')) this._emote(kind, kind === 'tears' ? { count: 1 } : {}); }
    }

    // blink
    if (this._blinkPhase >= 0) {
      this._blinkPhase += dt;
      if (this._blinkPhase > 0.11) {
        if (this._blinkDouble) { this._blinkDouble = false; this._blinkPhase = -0.09; }
        else this._blinkPhase = -1;
      }
    } else if (this._blinkPhase < -0.5) {
      this._blinkT -= dt;
      const slow = this.emotion === 'sleepy' ? 0.6 : 1;
      if (this._blinkT < 0) { this._blinkPhase = 0; this._blinkDouble = Math.random() < 0.22; this._blinkT = rnd(2, 5) * slow; this._emit('blink'); }
    } else { // gap between double blinks
      this._blinkPhase += dt; if (this._blinkPhase >= 0) this._blinkPhase = 0;
    }
    if (this._emoTrans > 0) this._emoTrans -= dt;
    if (this._boopT > 0) this._boopT -= dt;

    // look-at / saccades
    this._updateLook(dt);

    // springs: squash (underdamped → overshoot), spike jiggle
    this._sqV += (-170 * this._sq - 11 * this._sqV) * dt;
    this._sq += this._sqV * dt; this._sq = clamp(this._sq, -0.3, 0.25);
    if (this._shakeT > 0) this._shakeT -= dt;

    // pose
    const P = newPose();
    this._buildPose(P, def, this._t, dt);
    if (this._blendT < 1 && this._from) {
      this._blendT = Math.min(1, this._blendT + dt / this._blendDur);
      const k = E.inOut(this._blendT);
      this._pose = blendInto({}, this._from, P, k);
    } else this._pose = P;

    // secondary motion from head acceleration
    const hp = { x: this._pose.headX + this._pose.torsoX + this._pose.x, y: this._pose.headY + this._pose.y + this._pose.hipY };
    if (this._prevHead && dt > 0) {
      const v = { x: (hp.x - this._prevHead.x) / dt, y: (hp.y - this._prevHead.y) / dt };
      const ax = clamp((v.x - this._prevHeadV.x), -200, 200), ay = clamp((v.y - this._prevHeadV.y), -200, 200);
      this._jig.vx -= ax * 0.6 + this.motion.vx * 0; this._jig.vy -= ay * 0.6;
      this._prevHeadV = v;
    }
    this._prevHead = hp;
    const J = this._jig;
    J.vx += (-120 * J.x - 7 * J.vx) * dt; J.vy += (-120 * J.y - 7 * J.vy) * dt;
    J.x += J.vx * dt; J.y += J.vy * dt;
    J.x = clamp(J.x, -2.5, 2.5); J.y = clamp(J.y, -2.5, 2.5);

    // snot bubble
    const asleep = (name === 'sleep' || name === 'doze') && this._t > 1.2;
    if (this._bubbleForce > 0) this._bubbleForce -= dt;
    const wantBubble = this._bubbleForce > 0; // (no automatic snot bubble on this grown-up)
    this._bubble += ((wantBubble ? 1 : 0) - this._bubble) * (1 - Math.exp(-3 * dt));
    if (!wantBubble && this._bubble > 0.6 && !asleep) { this._emote('pop'); this._bubble = 0; }

    this._fx.update(dt);
    this._fx.updateOrbits(dt);
    this._dirty = true;
  }

  _updateLook(dt) {
    const L = this.look;
    let lx = 0, ly = 0, shift = 0;
    if (L) {
      const cpa = this._cpa();
      const hx = this._last.x + this._anch.head.x * this.facing * cpa, hy = this._last.y + this._anch.head.y * cpa;
      const dx = (L.x - hx) * this.facing, dy = L.y - hy;
      const d = Math.hypot(dx, dy);
      if (d > 6 * cpa) {
        lx = Math.abs(dx) > 10 * cpa ? Math.sign(dx) : 0;
        ly = Math.abs(dy) > 12 * cpa ? Math.sign(dy) : 0;
        if (Math.abs(dy) > Math.abs(dx) * 2.5) lx = 0;
      }
      shift = dx < -30 * cpa ? -1 : dx > 40 * cpa ? 1 : 0;
      this._lookDir = clamp(dx / (40 * cpa), -1, 1);
    } else {
      this._lookDir = 0;
      this._sacc.t -= dt;
      if (this._sacc.t < 0) {
        this._sacc.t = rnd(0.8, 3.2);
        const r = Math.random();
        this._sacc.x = r < 0.5 ? 0 : r < 0.75 ? 1 : -1;
        this._sacc.y = Math.random() < 0.2 ? -1 : 0;
      }
      lx = this._sacc.x; ly = this._sacc.y;
    }
    this._lookXY = [lx, ly];
    // face shift (head turn) eases with hysteresis
    this._faceShift += (shift - this._faceShift) * (1 - Math.exp(-5 * dt));
  }

  _buildPose(P, def, t, dt) {
    const name = this._action;
    const B = this._body, rm = this._opt.reduceMotion;
    // base breathing
    const br = sin(this._time * TAU / 3.3);
    if (!LOCO[name] && name !== 'fly' && name !== 'cartwheel') P.headY += br > 0.45 ? 1 : 0;
    P.lookX = this._lookXY[0]; P.lookY = this._lookXY[1];
    P.faceX = Math.round(this._faceShift);

    // action
    def.pose(P, t, this);

    // airborne overlay for ground actions
    const M = this.motion;
    if (!M.grounded && AIR_OK.has(name) && !(name === 'jump' && t < 0.15)) {
      P.shadow = 0;
      if (M.vy < -40) { // rising: tuck
        P.armF.a = 2.5; P.armB.a = 2.3; P.armF.hand = P.armB.hand = 'wave';
        P.legF.dy = -2; P.legB.dy = -2.5; P.legF.dx = 1; P.legB.dx = -1; P.sy *= 1.06;
      } else if (M.vy > 60) { // falling: flail
        const k = sin(this._time * 24);
        P.armF.a = 2.6 + k * 0.35; P.armB.a = 2.4 - k * 0.35; P.armF.hand = P.armB.hand = 'wave';
        P.legF.dy = 0.6 - Math.max(0, k) * 1.4; P.legB.dy = 0.6 - Math.max(0, -k) * 1.4;
        if (M.vy > 300) { P.eyes = P.eyes || 'wide'; P.mouth = P.mouth || 'o'; }
      } else { P.armF.a = 1.8; P.armB.a = 1.6; P.legF.dy = -1; P.legB.dy = -1.5; }
    }

    // emotion body language
    const em = EMO[this.emotion] || EMO.neutral;
    const free = ARMS_FREE.has(name) && !this._quirk;
    if (!rm) {
      if (B.bounce > 0.05 && (name === 'idle' || name === 'sit')) {
        const b = Math.max(0, sin(this._time * TAU * (1 + B.bounce)));
        P.y -= Math.round(b * B.bounce * 1.6);
      }
      if (B.sway > 0.05) P.headX += Math.round(sin(this._time * 2.4) * B.sway * 1.3);
      if (B.shake > 0.05) P.x += Math.round(sin(this._time * 55) * B.shake * 0.8);
      if (B.wobble > 0.05 && name !== 'dizzy') { P.headX += Math.round(sin(this._time * 3.2) * B.wobble * 1.4); }
    }
    if (B.droop > 0.3 && !P.lie) { P.headY += Math.round(Math.min(2, B.droop * 1.2)); P.faceY += B.droop > 0.8 ? 1 : 0; }
    if (B.chin > 0.4) P.faceY -= 1;
    if (B.lean > 0.4) P.headX += 1; else if (B.lean < -0.4) P.headX -= 1;
    if (free) {
      if (B.fists > 0.4) { P.armF.hand = P.armB.hand = 'fist'; P.armF.a = 0.12; P.armB.a = -0.12; }
      if (B.armsUp > 0.4) { const w = sin(this._time * 12); P.armF.a = lerp(P.armF.a, 2.5 + w * 0.3, B.armsUp); P.armB.a = lerp(P.armB.a, 2.3 - w * 0.3, B.armsUp); P.armF.hand = P.armB.hand = 'fist'; }
      if (B.cross > 0.4) { P.armF.a = 1.5; P.armF.len = 3.0; P.armB.a = 1.65; P.armB.len = 3.0; P.armB.z = 0; P.armF.z = 1; P.armF.hand = P.armB.hand = 'fist'; }
      if (B.cower > 0.4) { P.armF.a = 2.5; P.armB.a = 2.35; P.armF.len = P.armB.len = 3.0; P.armF.hand = P.armB.hand = 'claw'; P.armB.z = 0; P.headY += 1; }
      if (B.hips > 0.4) { P.armF.a = 0.75; P.armB.a = -0.75; P.armF.len = P.armB.len = 3.0; P.armF.hand = P.armB.hand = 'fist'; }
      if (B.tummy > 0.4) { P.armF.a = 1.0; P.armF.len = 3.2; P.armF.hand = 'open'; P.armF.z = 1; }
    }

    // face from emotion (action overrides win)
    const I = this.intensity;
    const face = (I >= 0.6 && em.hi) ? { ...em, ...em.hi } : em;
    if (P.eyes == null) { P.eyes = face.eyes; if (P.eyesR == null && face.eyesR) P.eyesR = face.eyesR; }
    if (P.mouth == null) P.mouth = face.mouth;
    if (P.brows == null) P.brows = face.brows || null;
    if (P.blush == null) P.blush = face.blush ?? 0;
    if (P.tears == null) P.tears = face.tears ?? 0;
    if (P.puff == null) P.puff = face.puff ?? 0;
    // 高冷: he rarely smiles with his eyes. Curved "happy" eyes and big grins only in tender moments
    // (hugging you, being petted, snuggling, or when he's feeling sweet); otherwise a cool, level gaze.
    const tender = ['hug', 'snuggle', 'petted'].includes(this._action);
    if (!tender) {
      if (P.eyes === 'happy') P.eyes = 'cool';
      if (P.eyesR === 'happy' && P.eyes !== 'open') P.eyesR = null;
      if (P.mouth === 'grin') P.mouth = 'small';
    }
    if (this.emotion === 'scared' || this.emotion === 'angry') P.sweat = P.sweat || (this.emotion === 'scared' ? 1 : 0);

    if (this._blushT > 0) P.blush = 2;
    // boop flash / emotion transition / blink
    if (this._boopT > 0) { P.eyes = 'squeeze'; P.eyesR = null; }
    const canBlink = SP.OPEN_EYES.has(P.eyes);
    if (this._emoTrans > 0 && canBlink) { P.eyes = 'closed'; P.eyesR = null; }
    else if (this._blinkPhase >= 0 && canBlink) {
      const bp = this._blinkPhase;
      P.eyes = bp < 0.03 || bp > 0.08 ? 'half' : 'closed';
      if (P.eyesR && SP.OPEN_EYES.has(P.eyesR)) P.eyesR = P.eyes;
    }
    if (P.eyes === 'look_up' || P.eyes === 'dot' || P.eyes === 'spiral' || P.eyes === 'heart' || P.eyes === 'x') { P.lookX = 0; P.lookY = 0; }

    // springs → squash & stretch, shake
    const s = this._sq;
    P.sy *= 1 + s; P.sx *= 1 - s * 0.55;
    if (this._shakeT > 0) P.x += Math.round(sin(this._time * 70) * 1.2);

    // lean into motion for locomotion is in the action; facing-relative velocity for cape/wings
    const speed = Math.abs(M.vx);
    if (P.capeA == null) {
      const fly = name === 'fly' || name === 'fall' || name === 'dragged';
      const target = fly ? 1.25 : clamp(speed / 260, 0, 1) * 0.9 + (LOCO[name] ? 0.15 : 0);
      this._capeA = lerp(this._capeA ?? 0, target, 1 - Math.exp(-6 * dt));
      P.capeA = this._capeA + sin(this._time * (fly ? 18 : 7)) * (0.06 + this._capeA * 0.12);
    }
    if (P.wingA == null) {
      if (name === 'fly' || name === 'float') P.wingA = 0.55 + sin(this._flapPh * TAU) * 0.65;
      else P.wingA = 0.2 + sin(this._time * 2.2) * 0.07;
    }
  }

  // ----------------------------------------------------------------------------- compose
  _compose() {
    const P = this._pose, R = this._raster;
    R.clear();
    const sx = P.sx, sy = P.sy;
    if (P.rotSteps) { const st = TAU / P.rotSteps; P.rot = Math.round(P.rot / st) * st; }
    const rc = cos(P.rot), rs = sin(P.rot);
    const rx0 = Math.round(P.x), ry0 = Math.round(P.y);
    const W = (lx, ly) => {
      let x = P.scx + (lx - P.scx) * sx, y = P.scy + (ly - P.scy) * sy;
      if (P.rot) { const dx = x - P.pvx, dy = y - P.pvy; x = P.pvx + dx * rc - dy * rs; y = P.pvy + dx * rs + dy * rc; }
      return [x + rx0, y + ry0];
    };
    const tA = P.torsoRot, tc = cos(tA), ts = sin(tA);
    const tOx = P.torsoX, tOy = -9 + P.hipY + P.torsoY;
    const TL = (lx, ly) => [tOx + lx * tc - ly * ts, tOy + lx * ts + ly * tc]; // torso → root-local
    const T = (lx, ly) => { const p = TL(lx, ly); return W(p[0], p[1]); };
    const neck = TL(P.headX, -8 + P.headY);
    const hA = tA + P.headRot, hc = cos(hA), hs = sin(hA);
    const hsx = 1 + (sx - 1) * P.hsq, hsy = 1 + (sy - 1) * P.hsq;
    const Hd = (hx, hy) => {
      const lx = (hx - 13) * hsx / sx, ly = (hy - 20) * hsy / sy;
      return W(neck[0] + lx * hc - ly * hs, neck[1] + lx * hs + ly * hc);
    };
    const angBody = P.rot + tA, angHead = P.rot + hA;
    const put = (spr, p, ang = 0, ssx = 1, ssy = 1, flip = false, o) => {
      if (!spr) return;
      const st = xform(spr, ang, ssx, ssy, flip);
      R.stamp(st, OX + Math.round(p[0]), OY + Math.round(p[1]), {
        line: spr.line, ring: spr.ring, inner: spr.inner, ...(o || {}),
      });
    };
    const anch = this._anch;
    const outfit = this.outfit;
    const time = this._time;
    const CL = this._cloth, LK = this._look;
    const [aMain, aShade, aLine, aCuff, aCuffS] = CL.armC;
    const [lMain, lShade, lLight] = CL.legC;

    // ---------- limbs
    const drawArm = (arm, front) => {
      if (!arm.show) return;
      const sh = front ? [5.0, -7.6] : [-5.0, -7.6];
      const dx = sin(arm.a), dy = cos(arm.a);
      const wr = [sh[0] + dx * arm.len, sh[1] + dy * arm.len];
      const A = T(sh[0], sh[1]), Bp = T(wr[0], wr[1]);
      const shade = front ? aShade : aLine, main = front ? aMain : aShade;
      const st = capsule(OX + A[0], OY + A[1], OX + Bp[0], OY + Bp[1], 1.3, (t, side) => (t > 0.84 ? (side < -0.3 ? aCuffS : aCuff) : side < -0.35 ? shade : main));
      R.stamp(st, 0, 0, { line: aLine });
      const hand = SP.HANDS[arm.hand] || SP.HANDS.open;
      const hp = T(wr[0] + dx * 0.6, wr[1] + dy * 0.6);
      put(hand, hp, -arm.a + angBody + (arm.ha || 0), 1, 1, false, { line: COL.q });
      const key = front ? 'hand' : 'handB';
      const tip = T(wr[0] + dx * 2.4, wr[1] + dy * 2.4);
      anch[key] = { x: tip[0], y: tip[1] };
    };
    const drawLeg = (leg, front) => {
      if (!leg.show) return;
      const hip = [leg.hx, -7.2 + P.hipY];
      const ank = leg.ax != null ? [leg.ax, leg.ay] : [leg.hx + leg.dx, -3.7 + leg.dy + P.hipY * 0];
      const A = W(hip[0], hip[1]), Bp = W(ank[0], ank[1]);
      const skin = front ? lMain : lShade, skinS = lShade;
      // shoe first (leg overlaps its top)
      const shoe = front ? LK.shoe : LK.shoeB;
      const sp = W(ank[0] + leg.sdx, ank[1] + leg.sdy);
      R.stamp(xform(shoe, P.rot + leg.sa, 1, 1, false), OX + Math.floor(sp[0]), OY + Math.floor(sp[1]) + 1, { line: shoe.line });
      const st = capsule(OX + A[0], OY + A[1], OX + Bp[0], OY + Bp[1], 1.1, (t, side) => (side < -0.3 ? skinS : t < 0.3 && side > 0.4 && front ? lLight : skin));
      R.stamp(st, 0, 0, { inner: false });
    };

    // ---------- back layer: outfit back items, shoulder bag, pillow
    // the bed belongs to the lying pose, so it is always there and always lines up with him.
    // (hit: 0 = the bed itself lets clicks through to the desktop)
    const tucked = P.tuck > 0.5;
    if (P.bed > 0.5) {
      put(HELD.bed, [0, 0], 0, 1, 1, false, { hit: 0 });
      put(HELD.bed_pillow, [14, -BED_H], 0, 1, 1, false, { hit: 0 });
    }
    const back = tucked ? null : outfit.back;
    const front = !P.back;
    if (back === 'cape' && front) put(WORN.back.cape.spr, T(-1, -9), angBody + (P.capeA || 0) * 0.9);
    if (back === 'wings') {
      const wa = P.wingA ?? 0.2;
      put(WORN.back.wing.spr, T(-2, -7), angBody - wa * 0.6 + 0.15);
      put(WORN.back.wing.spr, T(2, -8), angBody + wa * 0.6 - 0.15, 1, 1, true);
    }
    if (back === 'backpack' && front) put(WORN.back.backpack.spr, T(-6, -1), angBody);
    const propMode = this._propMode(P);
    if (propMode === 'shoulder') put(ITEM_SPR.trashbag, T(-5, -9), angBody + 0.3, 1, 1, false, { hit: 2 });

    // ---------- tail (behind, front view)
    if (P.tail.show && !P.tail.front && !this._hideTail) put(SP.TAIL, T(P.tail.x, P.tail.y), angBody + P.tail.a, sx, sy);
    // back arm behind body
    const armLow = P.armF.z === 1 && Math.abs(P.armF.a) < 1.75; // a lowered arm goes behind the head, so the sleeve never covers his cheek
    if (!tucked) { // (under the blanket only his head shows)
    if (P.armB.z < 0) drawArm(P.armB, false);
    // legs
    drawLeg(P.legB, false);
    drawLeg(P.legF, true);
    // shorts
    put(CL.shorts, W(0, -11 + P.hipY), P.rot, sx, sy);
    // torso
    put(P.back ? CL.torsoBack : CL.torso, T(0, 0), angBody, sx, sy);
    if (back === 'backpack' && front) { // straps
      const a = T(-3, -9), b = T(-2, -3);
      for (let i = 0; i <= 5; i++) R.set(OX + Math.round(lerp(a[0], b[0], i / 5)), OY + Math.round(lerp(a[1], b[1], i / 5)), COL.strap);
      const c = T(4, -9), d = T(4, -4);
      for (let i = 0; i <= 4; i++) R.set(OX + Math.round(lerp(c[0], d[0], i / 4)), OY + Math.round(lerp(c[1], d[1], i / 4)), COL.strap);
    }
    if (back === 'backpack' && !front) put(WORN.back.backpack.spr, T(0, -3), angBody);
    if (back === 'cape' && !front) put(WORN.back.cape.spr, T(0, -9), angBody);
    if (P.tail.show && P.tail.front) put(SP.TAIL, T(P.tail.x, P.tail.y), angBody + P.tail.a, 1, 1, true);
    if (P.armB.z === 0) drawArm(P.armB, false);
    if (P.armF.z === 0 || armLow) drawArm(P.armF, true);
    if (propMode === 'shawl') put(HELD.shawl, T(0, -8), angBody, 1, 1, false, { hit: 2 });
    }

    // ---------- head: spikes behind, head, face
    const hideSpikes = outfit.hat && WORN.hat[outfit.hat]?.hideSpikes;
    const J = this._jig;
    const jx = (k) => Math.round(J.x * k), jy = (k) => Math.round(J.y * k);
    if (front) {
      if (!hideSpikes) {
        const a = Hd(13, 1), b = Hd(8, 2), c = Hd(4, 5);
        put(LK.spike, [a[0] + jx(0.5), a[1] + jy(1)], angHead, hsx, hsy);
        put(SP.SPIKE_MID, [b[0] + jx(0.8), b[1] + jy(0.8)], angHead, hsx, hsy);
        put(SP.SPIKE_BACK, [c[0] + jx(1), c[1] + jy(0.5)], angHead, hsx, hsy);
      }
    } else if (!hideSpikes) {
      const a = Hd(13, 1);
      put(LK.spike, [a[0] + jx(0.6), a[1] + jy(1)], angHead, hsx, hsy);
    }
    put(front ? LK.head : LK.headBack, Hd(13, 20), angHead, hsx, hsy);
    // (the old hood ridges on the back of the head are gone: he has plain hair now)

    const fX = P.faceX, fY = P.faceY;
    if (front) {
      const fput = (spr, hx, hy, flip = false, o) => {
        if (!spr) return;
        let x = hx;
        if (flip && spr.pvx === 0) x += spr.w; // flipped top-left pivot
        const st = xform(spr, angHead, 1, 1, flip);
        const p = Hd(x, hy);
        R.stamp(st, OX + Math.round(p[0]), OY + Math.round(p[1]), { ring: spr.ring, line: spr.line, clip: FACE_CLIP, ...(o || {}) });
      };
      // blush
      if (P.blush) {
        const bs = P.blush >= 2 ? SP.BLUSH_BIG : SP.BLUSH;
        const off = P.blush >= 2 ? -1 : 0;
        fput(bs, SP.FACE.blushL[0] + fX + off, SP.FACE.blushL[1] + fY + off * 0);
        fput(bs, SP.FACE.blushR[0] + fX - off * 0 + (P.blush >= 2 ? 0 : 0), SP.FACE.blushR[1] + fY, true);
      }
      // band-aid on his LEFT cheek (viewer's right): mirror pre-flip when facing left
      if (SP.BANDAID) {
        const bx = this.facing > 0 ? SP.FACE.bandaid[0] : 25 - (SP.FACE.bandaid[0] + SP.BANDAID.w - 1);
        fput(SP.BANDAID, bx + fX, SP.FACE.bandaid[1] + fY);
      }
      // eyes
      const lx = P.lookX, ly = P.lookY;
      const sw = k => LK.swap?.[k] || k;
      const eL = LK.eyes[sw(P.eyes)] || LK.eyes.open;
      const eR = LK.eyes[sw(P.eyesR || P.eyes)] || eL;
      const sidedR = SP.SIDED_EYES.has(sw(P.eyesR || P.eyes));
      fput(eL, SP.FACE.eyeL[0] + fX + lx, SP.FACE.eyeL[1] + fY + ly, false);
      fput(eR, SP.FACE.eyeR[0] + fX + lx, SP.FACE.eyeR[1] + fY + ly, sidedR);
      // brows
      if (P.brows && SP.BROWS[P.brows]) {
        fput(SP.BROWS[P.brows], SP.FACE.browL[0] + fX, SP.FACE.browL[1] + fY - (P.brows === 'up' ? 1 : 0), false);
        fput(SP.BROWS[P.brows], SP.FACE.browR[0] + fX, SP.FACE.browR[1] + fY - (P.brows === 'up' ? 1 : 0), true);
      }
      // tears streaming
      if (P.tears) {
        const ph = Math.floor(time * 10) % 2;
        fput(SP.TEAR_STREAM, SP.FACE.tearL[0] + fX, SP.FACE.tearL[1] + fY + ph - 1);
        fput(SP.TEAR_STREAM, SP.FACE.tearR[0] + fX + 2, SP.FACE.tearR[1] + fY + ph - 1);
      }
      // mouth
      const mo = SP.MOUTHS[sw(P.mouth)] || SP.MOUTHS.small;
      const mp = Hd(SP.FACE.mouth[0] + fX + P.mouthDX, SP.FACE.mouth[1] + fY + P.mouthDY);
      R.stamp(xform(mo, angHead), OX + Math.round(mp[0]), OY + Math.round(mp[1]), { ring: false, clip: FACE_CLIP });
      // face accessory
      const fi = outfit.face && WORN.face[outfit.face];
      if (!fi && LK.glasses && !tucked) fput(LK.glasses, LK.glassesAt[0] + fX, LK.glassesAt[1] + fY, false, { clip: null });
      if (fi) fput(fi.spr, fi.at[0] + fX, fi.at[1] + fY, false, { clip: null });
      // puffed cheeks bulge over the hood edge
      if (P.puff) {
        fput(SP.CHEEK_PUFF, SP.FACE.puffL[0] + fX, SP.FACE.puffL[1] + fY, false, { clip: null });
        fput(SP.CHEEK_PUFF, SP.FACE.puffR[0] + fX, SP.FACE.puffR[1] + fY, true, { clip: null });
      }
      // anchors
      const m = Hd(SP.FACE.mouth[0] + fX, SP.FACE.mouth[1] + fY + 1);
      anch.mouth = { x: m[0], y: m[1] };
      const el = Hd(SP.FACE.eyeL[0] + 2 + fX, SP.FACE.eyeL[1] + 2 + fY), er = Hd(SP.FACE.eyeR[0] + 2 + fX, SP.FACE.eyeR[1] + 2 + fY);
      anch.eyeL = { x: el[0], y: el[1] }; anch.eyeR = { x: er[0], y: er[1] };
    }
    if (P.sweat) put(SP.SWEAT_DROP, Hd(1, 9 + (Math.floor(time * 3) % 2)), angHead);

    // hat
    const hat = outfit.hat && WORN.hat[outfit.hat];
    if (hat) {
      const ha = SP.FACE.hatAnchor;
      const hp = Hd(ha[0] + hat.dx, ha[1] + hat.dy);
      put(hat.spr, hp, angHead);
      if (hat.propeller) {
        const fr = PROPELLER[Math.floor(time * (this._action === 'fly' || this._action === 'float' ? 30 : Math.abs(this.motion.vx) > 20 ? 16 : 5)) % PROPELLER.length];
        const pp = Hd(ha[0] + hat.dx, ha[1] + hat.dy - hat.spr.h);
        put(fr, pp, angHead);
      }
    }
    const hcen = Hd(13, 10); anch.head = { x: hcen[0], y: hcen[1] };
    const gp = Hd(13, 0); anch.grab = { x: gp[0], y: gp[1] };

    // ---------- arms in front, props
    if (tucked) {
      const up = sin(time * TAU / 3.6) > 0.2 ? 1 : 0; // slow breathing
      put(HELD.bed_blanket, [0, 0]);
      if (up) put(HELD.bed_blanket_top, [0, -1]);
      put(SP.HANDS.fist, [0, -15 - up], PI / 2, 1, 1, false, { line: COL.q });
      anch.hand = { x: 0, y: -14 }; anch.handB = { x: 0, y: -14 };
    }
    if (P.armB.z === 1 && !tucked) drawArm(P.armB, false);
    if (P.armF.z === 1 && !armLow && !tucked) drawArm(P.armF, true);
    this._drawProp(P, propMode, put, T, Hd, angBody, angHead);
    if (P.armB.z === 2) drawArm(P.armB, false);
    if (P.armF.z === 2) drawArm(P.armF, true);

    // tail anchor etc.
    const ta = T(P.tail.x - 6, P.tail.y - 2); anch.tail = { x: ta[0], y: ta[1] };
    const bk = T(-6, -6); anch.back = { x: bk[0], y: bk[1] };
    anch.feet = { x: 0, y: 0 };
    const topY = (R.hy0 <= R.hy1 ? R.hy0 : R.by0) - OY;
    anch.top = { x: anch.head.x, y: topY - 2 };
  }

  _propMode(P) {
    if (P.prop === 'none' || !this.prop || P.lie || P.bed > 0.5) return null;
    if (P.prop !== 'auto') return P.prop;
    const p = this.prop, a = this._action;
    if (p === 'trashbag') return a === 'carry' ? 'shoulder' : 'hand';
    if (p === 'blanket') return P.sitting ? 'shawl' : 'both';
    if (p === 'pillow') return 'both';
    if (p.startsWith('food:')) return 'both';
    if (p === 'book' || p === 'book_upside') return a === 'sit_read' ? 'read' : 'hand';
    return 'hand';
  }

  _drawProp(P, mode, put, T, Hd, angBody, angHead) {
    if (!mode || mode === 'shoulder' || mode === 'shawl' || P.propHide) return;
    const p = this.prop;
    const anch = this._anch;
    let spr = null, pos, ang = 0;
    if (mode === 'read') {
      spr = HELD.book_open;
      pos = T(2.5, -3.5);
      ang = angBody + (p === 'book_upside' ? PI : 0);
      put(spr, pos, ang, 1, 1, false, { hit: 2 });
      if (P.page >= 0 && P.page < 1) { // page flipping over the top edge, right → left
        const k = P.page;
        const pp = T(2.5 + lerp(5, -5, k), -9 - sin(k * PI) * 3);
        put(HELD.page, pp, angBody + lerp(-0.6, 0.6, k), 1, 1, false, { hit: 2 });
      }
      anch.prop = { x: pos[0], y: pos[1] };
      return;
    }
    if (p.startsWith('food:')) spr = bittenSprite(p.slice(5), P.bites) || ITEM_SPR[p.slice(5)];
    else if (p === 'crayon') spr = HELD.crayon;
    else if (p === 'book' || p === 'book_upside') spr = ITEM_SPR.book;
    else spr = ITEM_SPR[p];
    if (!spr) return;
    if (mode === 'both') {
      const a = anch.hand, b = anch.handB;
      pos = [(a.x + b.x) / 2 + P.propX, (a.y + b.y) / 2 + P.propY + spr.h / 2 - 1];
    } else {
      const h = anch.hand;
      if (p === 'crayon') { pos = [h.x, h.y]; ang = -P.armF.a + angBody + PI; }
      else pos = [h.x + P.propX, h.y + P.propY + Math.floor(spr.h / 2)];
      if (p === 'trashbag') pos = [h.x, h.y + spr.h - 3];
    }
    put(spr, pos, ang, 1, 1, false, { hit: 2 });
    if (p === 'crayon') { const tip = [pos[0] + sin(P.armF.a) * 6, pos[1] + cos(P.armF.a) * 6]; anch.prop = { x: tip[0], y: tip[1] }; anch.hand = anch.prop; }
    else anch.prop = { x: pos[0], y: pos[1] - spr.h / 2 };
  }

  // ----------------------------------------------------------------------------- draw / queries
  draw(ctx, x, y) {
    const t0 = performance.now();
    this._last = { x, y };
    if (this._dirty) { this._compose(); this._dirty = false; }
    const R = this._raster;
    const dpr = this.dpr, px = Math.max(1, Math.round(this.scale * dpr));
    const fx = Math.round(x * dpr), fy = Math.round(y * dpr);
    const f = this.facing;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    // ground shadow
    if (this._opt.shadow && this._pose.shadow && this.motion.grounded) {
      ctx.fillStyle = COL.shadow;
      const w = this._pose.bed > 0.5 ? 28 : this._pose.shadow === 2 ? 15 : 8;
      ctx.fillRect(fx - w * px, fy, w * 2 * px, px);
    }
    // particles behind
    this._fx.draw(ctx, fx, fy, px, dpr, 0);

    // body
    if (R.bx1 >= R.bx0) {
      const bx = R.bx0, by = R.by0, bw = R.bx1 - R.bx0 + 1, bh = R.by1 - R.by0 + 1;
      this._img32.set(R.buf);
      this._cctx.putImageData(this._img, 0, 0, bx, by, bw, bh);
      if (f > 0) {
        ctx.drawImage(this._canvas, bx, by, bw, bh, fx + (bx - OX) * px, fy + (by - OY) * px, bw * px, bh * px);
      } else {
        ctx.save();
        ctx.translate(fx, 0); ctx.scale(-1, 1);
        ctx.drawImage(this._canvas, bx, by, bw, bh, (bx - OX) * px, fy + (by - OY) * px, bw * px, bh * px);
        ctx.restore();
      }
    }
    // snot bubble
    if (this._bubble > 0.15) {
      const br = sin(this._time * TAU / 3.6);
      const r = (1 + this._bubble * (2.2 + br * 1.6));
      const m = this._anch.mouth;
      const lie = this._pose.lie;
      const bx = lie ? m.x - 1 - r : m.x + 4, by = lie ? m.y + 2 - r : m.y - 3 - r * 0.6;
      this._fx.list.push({ bubble: true, r, x: bx * f, y: by, t: 0, life: 1, layer: 1, _tmp: true });
    }
    // particles in front
    this._fx.draw(ctx, fx, fy, px, dpr, 1);
    if (this._fx.list.length) this._fx.list = this._fx.list.filter(p => !p._tmp);

    if (this._opt.debug) this._drawDebug(ctx, fx, fy, px);
    ctx.imageSmoothingEnabled = prevSmooth;
    this._frameMs = performance.now() - t0;
  }

  _drawDebug(ctx, fx, fy, px) {
    const b = this.getBounds(), d = this.dpr;
    ctx.strokeStyle = 'rgba(255,0,128,.8)'; ctx.lineWidth = 1;
    ctx.strokeRect(b.x * d + 0.5, b.y * d + 0.5, b.w * d, b.h * d);
    ctx.fillStyle = '#ff0080';
    for (const k of ['head', 'top', 'hand', 'mouth', 'feet', 'grab']) {
      const a = this.getAnchor(k); ctx.fillRect(a.x * d - 2, a.y * d - 2, 4, 4);
    }
  }

  getBounds() {
    const R = this._raster;
    const dpr = this.dpr, px = Math.max(1, Math.round(this.scale * dpr));
    const fx = Math.round(this._last.x * dpr), fy = Math.round(this._last.y * dpr);
    let x0 = R.hx0, x1 = R.hx1, y0 = R.hy0, y1 = R.hy1;
    if (x1 < x0) { x0 = OX - 13; x1 = OX + 13; y0 = OY - 40; y1 = OY - 1; }
    let left;
    if (this.facing > 0) left = fx + (x0 - OX) * px; else left = fx - (x1 - OX + 1) * px;
    const top = fy + (y0 - OY) * px;
    return { x: left / dpr, y: top / dpr, w: (x1 - x0 + 1) * px / dpr, h: (y1 - y0 + 1) * px / dpr };
  }

  getAnchor(name) {
    const a = this._anch[name] || this._anch.feet;
    const cpa = this._cpa();
    // art coords are pixel-edge based; centre of the pixel column for mirrored lookups
    return { x: this._last.x + a.x * this.facing * cpa, y: this._last.y + a.y * cpa };
  }

  hitTest(x, y) {
    const R = this._raster;
    const dpr = this.dpr, px = Math.max(1, Math.round(this.scale * dpr));
    const fx = Math.round(this._last.x * dpr), fy = Math.round(this._last.y * dpr);
    const X = x * dpr, Y = y * dpr;
    const col = this.facing > 0 ? Math.floor((X - fx) / px) + OX : Math.floor((fx - X) / px) + OX;
    const row = Math.floor((Y - fy) / px) + OY;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const c = col + i, r = row + j;
      if (c < 0 || r < 0 || c >= R.w || r >= R.h) continue;
      if (R.hit[r * R.w + c]) return true;
    }
    return false;
  }
}

export { ACT as ANIM_ACTIONS, EMO as ANIM_EMOTIONS, ONE_SHOT as ANIM_ONE_SHOTS };
