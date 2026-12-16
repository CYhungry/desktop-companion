// Coroutine kit for behaviours. A behaviour is a generator; it yields:
//   number      -> wait that many seconds
//   function    -> wait until it returns truthy
//   undefined   -> wait one frame
// Sub-routines are composed with yield*. Cancelling a task runs the generators' finally blocks.
import { clamp, now, chance, rand } from './util.js';
import { MODE_ANIM } from './pet.js';

export class Task {
  constructor(name, gen, pri, meta = {}) {
    this.name = name; this.gen = gen; this.pri = pri; this.meta = meta;
    this.wait = null; this.done = false; this.started = now();
  }
  step(dt) {
    let guard = 0;
    while (!this.done && guard++ < 40) {
      const w = this.wait;
      if (typeof w === 'number') { this.wait = w - dt; if (this.wait > 0) return; dt = 0; this.wait = null; }
      else if (typeof w === 'function') { let ok = false; try { ok = w(); } catch (e) { console.error(e); ok = true; } if (!ok) return; this.wait = null; }
      else if (w === 'frame') { this.wait = null; return; }
      let r;
      try { r = this.gen.next(); }
      catch (e) { console.error(`[behaviour ${this.name}]`, e); this.done = true; return; }
      if (r.done) { this.done = true; return; }
      this.wait = r.value === undefined || r.value === null ? 'frame' : r.value;
    }
  }
  cancel() {
    if (this.done) return;
    this.done = true;
    try { this.gen.return(); } catch (e) { console.error(`[cancel ${this.name}]`, e); }
  }
}

// play a one-shot action and wait for it to end (with a safety timeout)
export function* once(g, action, opts = {}, timeout = 4) {
  let done = false;
  g.pet.play(action, { ...opts, onEnd: () => { done = true; } });
  const end = now() + timeout * 1000;
  yield () => done || now() > end;
}

export function* waitEvent(g, ev, timeout = 2) {
  let hit = false;
  const fn = () => { hit = true; };
  g.pet.anim.on(ev, fn);
  const end = now() + timeout * 1000;
  try { yield () => hit || now() > end; } finally { g.pet.anim.off(ev, fn); }
  return hit;
}

export function* awaitP(promise, timeout = 0) {
  let done = false, val, err;
  Promise.resolve(promise).then(v => { done = true; val = v; }, e => { done = true; err = e; });
  const end = timeout ? now() + timeout * 1000 : Infinity;
  yield () => done || now() > end;
  if (err) throw err;
  return val;
}

export function* settle(g) {
  const p = g.pet;
  if (p.flying) { p.flying = false; p.fall(); }
  if (!p.grounded || p.wall || p.skidding) yield () => p.grounded && !p.wall && !p.skidding;
}

export function* walk(g, x, mode = 'walk', speedMul = 1) {
  const p = g.pet;
  if (!p.grounded) yield () => p.grounded;
  const tx = p.clampXToPlatform(x);
  if (Math.abs(tx - p.x) < 3) return true;
  p.walkTo(tx, mode, speedMul);
  p.play(MODE_ANIM[mode] || 'walk');
  yield () => !p.moveTarget || p.moveTarget.done || !p.grounded;
  const ok = !!(p.grounded && p.moveTarget && p.moveTarget.done);
  p.stopMoving();
  if (p.grounded) p.play('idle');
  return ok;
}

// jump with anticipation; physics takes over after the animator's 'launch'
export function* jump(g, vx, vy) {
  const p = g.pet;
  p.stopMoving();
  p.play('jump');
  yield* waitEvent(g, 'launch', 0.35);
  p.launch(vx, vy);
  yield () => p.grounded || p.flying;
  yield 0.08;
}
export function* hop(g, height = 30, vx = 0) { yield* jump(g, vx, -Math.sqrt(2 * 2400 * height)); }

export function* fly(g, x, y, land = null, speedMul = 1) {
  const p = g.pet;
  p.stopMoving();
  if (p.grounded) { p.play('jump'); yield* waitEvent(g, 'launch', 0.3); }
  g.host.setWindowPollRate?.(150);
  p.flyTo(x, y, land, speedMul);
  p.play('fly');
  g.sound('whoosh', { volume: 0.5 });
  try {
    yield () => !p.flying || (p.flyTarget && p.flyTarget.done);
  } finally { g.host.setWindowPollRate?.(0); }
  if (p.flying && !land && p.flyTarget?.done) { p.play('float'); return true; }
  if (!p.grounded) { p.fall(); yield () => p.grounded; }
  return p.grounded;
}

// get to the floor (jump off the window edge or fly down)
export function* getDown(g, towardX) {
  const p = g.pet, pl = p.platform;
  if (!pl || pl.kind === 'floor') return;
  const tx = towardX ?? p.x;
  if (chance(0.55) && pl.kind === 'window') {
    const leftEdge = tx < (pl.x1 + pl.x2) / 2;
    const edge = leftEdge ? pl.x1 + 2 : pl.x2 - 2;
    yield* walk(g, edge, 'walk');
    const dir = leftEdge ? -1 : 1;
    p.face(dir);
    yield* jump(g, dir * 170, -480);
    if (p.grounded) yield* once(g, 'land', {}, 0.6);
  } else {
    yield* fly(g, clamp(tx, 40, g.world.W - 40), g.world.floorY, g.world.floor);
  }
}

export function* goFloor(g, x, mode = 'walk', speedMul = 1) {
  const p = g.pet;
  yield* settle(g);
  if (p.platform && p.platform.kind !== 'floor') yield* getDown(g, x);
  yield* settle(g);
  return yield* walk(g, x, mode, speedMul);
}

// go to a point on a given platform
export function* goTo(g, x, platform, mode = 'walk') {
  const p = g.pet;
  yield* settle(g);
  if (!platform || platform.kind === 'floor') return yield* goFloor(g, x, mode);
  if (p.platform === platform || (p.platform?.win && p.platform.win === platform.win)) return yield* walk(g, x, mode);
  return yield* fly(g, x, platform.y, platform);
}

export const nearCursor = (g, r) => {
  const c = g.world.cursor, p = g.pet;
  return Math.hypot(c.x - p.x, c.y - (p.y - p.h * 0.5)) < r;
};
export const cursorDist = g => {
  const c = g.world.cursor, p = g.pet;
  return Math.hypot(c.x - p.x, c.y - (p.y - p.h * 0.5));
};
export { rand, chance, clamp, now };
