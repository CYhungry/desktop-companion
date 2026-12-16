// Pet: physics body (walk / fly / fall / yeet with splats, bonks, bounces, skids) + animator wrapper.
import { Animator } from '../anim/animator.js';
import { clamp, approach, sign, now } from './util.js';

export const G = 2400;
const MODE_SPEED = { walk: 24, run: 62, sneak: 11, strut: 20, sulk_walk: 12, carry: 14, flee: 78 };
export const MODE_ANIM = { walk: 'walk', run: 'run', sneak: 'sneak', strut: 'strut', sulk_walk: 'sulk_walk', carry: 'carry', flee: 'flee' };
const AIR_KEEP = new Set(['fall', 'tumble', 'hit', 'cry', 'dizzy', 'flee', 'tantrum', 'cower']);
const FALLBACK = { tumble: 'fall', splat: 'hit', wall_slide: 'dizzy', faceplant: 'trip', cower: 'sulk', flee: 'run', snuggle: 'petted' };

export class Pet {
  constructor(g) {
    this.g = g;
    this.scale = 3;
    this.anim = new Animator({ scale: this.scale, dpr: window.devicePixelRatio || 1 });
    this.x = 300; this.y = 0; this.vx = 0; this.vy = 0; this.facing = 1;
    this.grounded = false; this.platform = null; this.flying = false; this.dragged = false;
    this.moveTarget = null; this.flyTarget = null;
    this.thrown = false; this.wall = null; this.skidding = false; this.bounces = 0; this.spin = 0; this.airT = 0;
    this.asleep = false; this.sleepKind = null; this.sleepStarted = 0;
    this.staying = false; this.visible = true; this.allowEdge = false;
    this.emotionOverride = null; this.emotionUntil = 0; this.lookTarget = null;
  }

  get w() { return 30 * this.scale; }
  get h() { return 40 * this.scale; }
  get halfW() { return 15 * this.scale; }
  get action() { return this.anim.action; }
  get settled() { return this.grounded && !this.skidding && !this.wall && !this.dragged && !this.flying && Math.abs(this.vx) < 15; }

  setScale(s) { this.scale = s; this.anim.setScale(s); this.g.world?.recompute(); }
  setDpr(d) { this.anim.setDpr(d); }
  // Animator actions missing in this build fall back to the closest existing one (never shows idle mid-yeet).
  play(a, o) {
    const known = this.anim.constructor.ACTIONS;
    if (known && !known.includes(a) && FALLBACK[a]) a = FALLBACK[a];
    this.anim.play(a, o);
  }
  emote(k, o) { this.anim.emote(k, o); }
  setProp(p) { this.anim.setProp(p); }
  impulse(k, s) { this.anim.impulse(k, s); }
  face(d) { if (d) this.facing = d < 0 ? -1 : 1; }
  faceToward(x) { if (Math.abs(x - this.x) > 4) this.face(x - this.x); }

  setEmotion(e, secs, intensity = 1) { this.emotionOverride = e; this.emotionUntil = secs ? now() + secs * 1000 : Infinity; this.emotionIntensity = intensity; }
  clearEmotion() { this.emotionOverride = null; this.emotionIntensity = 1; }
  currentEmotion(base) {
    if (this.emotionOverride && now() < this.emotionUntil) return this.emotionOverride;
    this.emotionOverride = null;
    return base;
  }

  minX() { return this.allowEdge ? 4 : this.halfW * 0.9; }
  maxX() { return this.g.world.W - this.minX(); }
  clampXToPlatform(x) {
    const p = this.platform;
    if (p && p.kind !== 'floor') return clamp(x, p.x1 + 4, p.x2 - 4);
    return clamp(x, this.minX(), this.maxX());
  }
  speedFor(mode) { return (MODE_SPEED[mode] || 24) * this.scale; }

  // ---------------------------------------------------------------- movement API (used by behaviours)
  walkTo(x, mode = 'walk', speedMul = 1) { this.skidding = false; this.moveTarget = { x: this.clampXToPlatform(x), mode, speedMul, done: false }; }
  stopMoving() { this.moveTarget = null; }
  flyTo(x, y, land = null, speedMul = 1) {
    this.flying = true; this.grounded = false; this.platform = null; this.moveTarget = null; this.wall = null; this.skidding = false;
    this.flyTarget = { x: clamp(x, this.halfW, this.g.world.W - this.halfW), y: Math.max(this.h + 2, y), land, done: false, speedMul };
  }
  hover() { this.flying = true; this.grounded = false; this.platform = null; this.flyTarget = { x: this.x, y: this.y, land: null, done: true }; }
  launch(vx, vy, { thrown = false, spin = 0 } = {}) {
    this.grounded = false; this.platform = null; this.flying = false; this.flyTarget = null; this.moveTarget = null;
    this.wall = null; this.skidding = false; this.vx = vx; this.vy = vy;
    this.thrown = thrown; this.bounces = 0; this.spin = spin; this.airT = 0;
    this.anim.setSpin?.(spin);
  }
  fall() {
    this.grounded = false; this.platform = null; this.flying = false; this.flyTarget = null; this.wall = null;
    if (this.vy < 0) this.vy = 0;
  }

  landOn(p, impact = 0) {
    this.grounded = true; this.flying = false; this.flyTarget = null; this.platform = p; this.y = p.y;
    this.vy = 0; this.wall = null;
    const wasThrown = this.thrown;
    if (wasThrown && Math.abs(this.vx) > 220) this.skidding = true; else this.vx *= 0.15;
    this.spin = 0; this.anim.setSpin?.(0);
    if (impact > 250) this.anim.impulse(impact > 1100 ? 'impact' : 'land', clamp(impact / 900, 0.3, 3));
    if (!this.skidding) this.thrown = false;
    const a = this.action;
    if (a === 'fall' || a === 'jump' || a === 'tumble') this.play('land');
    this.g.bus.emit('pet.land', { impact, platform: p, thrown: wasThrown, skidding: this.skidding });
  }

  emitImpact(kind, speed, side) { this.g.bus.emit('pet.impact', { kind, speed, side, x: this.x, y: this.y }); }

  // The window under us moved / changed: ride along or fall.
  reattach() {
    const w = this.g.world, p = this.platform;
    if (!p) return;
    if (p.kind === 'floor') { this.platform = w.floor; if (this.grounded) this.y = w.floor.y; return; }
    if (p.temp) return;
    const win = w.windowById.get(p.win);
    if (!win) { this.fall(); this.g.bus.emit('pet.platformLost', {}); return; }
    const dx = win.x - p.wx, dy = win.y - p.wy;
    const nx = this.x + dx;
    const np = w.platformForWindow(p.win, nx);
    if (!np) { this.x = nx; this.fall(); this.g.bus.emit('pet.platformLost', {}); return; }
    this.x = nx; this.y = np.y; this.platform = np;
    if (Math.abs(dx) + Math.abs(dy) > 30) this.g.bus.emit('pet.platformJolt', { dx, dy });
  }

  // ---------------------------------------------------------------- simulation
  update(dt) {
    if (this.dragged) { this.syncAnim(); return; }
    if (this.wall) this.updateWall(dt);
    else if (this.flying) this.updateFly(dt);
    else if (!this.grounded) this.updateAir(dt);
    else this.updateGround(dt);
    // safety: never below the floor / off-screen
    const w = this.g.world;
    if (this.y > w.floorY + 2 && !this.dragged) { this.y = w.floorY; if (!this.grounded) this.landOn(w.floor, 0); }
    if (!this.allowEdge) this.x = clamp(this.x, this.halfW * 0.5, w.W - this.halfW * 0.5);
    this.syncAnim();
  }

  updateFly(dt) {
    const ft = this.flyTarget;
    if (!ft) { this.vx *= 0.9; this.vy *= 0.9; return; }
    if (ft.land && ft.land.kind === 'window') {
      const np = this.g.world.platforms.find(q => q.win === ft.land.win && ft.x >= q.x1 - 60 && ft.x <= q.x2 + 60);
      if (np) { ft.land = np; ft.y = np.y; ft.x = clamp(ft.x, np.x1 + 12, np.x2 - 12); }
      else { ft.land = null; ft.lost = true; }
    }
    const dx = ft.x - this.x, dy = ft.y - this.y, d = Math.hypot(dx, dy);
    const maxS = 95 * this.scale * (ft.speedMul || 1);
    const desired = Math.min(maxS, d * 2.6);
    const tvx = d > 0.5 ? (dx / d) * desired : 0, tvy = d > 0.5 ? (dy / d) * desired : 0;
    const k = Math.min(1, dt * 5);
    this.vx += (tvx - this.vx) * k; this.vy += (tvy - this.vy) * k;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (Math.abs(this.vx) > 14) this.face(this.vx);
    if (d < 4 && !ft.done) {
      ft.done = true;
      if (ft.land) this.landOn(ft.land, 0);
      else { this.vx = 0; this.vy = 0; }
    }
    if (this.y - this.h < 0) this.y = this.h;
  }

  updateAir(dt) {
    const w = this.g.world;
    this.airT += dt;
    this.vy = Math.min(this.vy + G * dt, 3200);
    this.vx *= Math.pow(this.thrown ? 0.82 : 0.6, dt);
    this.spin *= Math.pow(0.7, dt);
    if (this.thrown) this.anim.setSpin?.(this.spin);
    const prevY = this.y;
    this.x += this.vx * dt; this.y += this.vy * dt;

    // side walls: splat (hard) or bounce (soft)
    const lo = this.halfW * 0.85, hi = w.W - this.halfW * 0.85;
    if (this.x < lo || this.x > hi) {
      const side = this.x < lo ? 'left' : 'right';
      this.x = side === 'left' ? lo : hi;
      const sp = Math.abs(this.vx);
      if (this.thrown && sp > 900) {
        this.wall = { side, phase: 'splat', t: 0, speed: sp };
        this.vx = 0; this.vy = 0; this.spin = 0; this.anim.setSpin?.(0);
        this.emitImpact('wall', sp, side);
        return;
      }
      this.vx = -this.vx * 0.45;
      if (sp > 300) this.emitImpact('wallBump', sp, side);
    }
    // ceiling (top of the screen): BONK
    if (this.y - this.h < 0) {
      this.y = this.h;
      if (this.vy < 0) { const sp = -this.vy; this.vy = sp * 0.25; if (sp > 600) this.emitImpact('ceiling', sp); }
    }
    // landing / bouncing
    if (this.vy > 0) {
      const p = w.findLanding(this.x, prevY, this.y);
      if (p) {
        const sp = this.vy;
        if (this.thrown && sp > 1000 && this.bounces < 2) {
          this.y = p.y - 0.5; this.vy = -sp * 0.36; this.vx *= 0.75; this.bounces++;
          this.anim.impulse('bounce', clamp(sp / 900, 0.5, 3));
          this.emitImpact('bounce', sp);
        } else this.landOn(p, sp);
      }
    }
  }

  updateGround(dt) {
    const p = this.platform, mt = this.moveTarget;
    if (this.skidding) {
      this.vx = approach(this.vx, 0, 1000 * dt);
      this.x += this.vx * dt;
      if (Math.abs(this.vx) < 12) { this.skidding = false; this.vx = 0; this.thrown = false; this.g.bus.emit('pet.skidEnd', {}); }
    } else if (mt && !mt.done) {
      const dir = sign(mt.x - this.x);
      const sp = this.speedFor(mt.mode) * (mt.speedMul || 1);
      this.vx = approach(this.vx, dir * sp, sp * 8 * dt);
      const nx = this.x + this.vx * dt;
      if (dir === 0 || (dir > 0 && nx >= mt.x) || (dir < 0 && nx <= mt.x)) { this.x = mt.x; this.vx = 0; mt.done = true; }
      else this.x = nx;
      if (dir) this.face(dir);
    } else {
      this.vx = approach(this.vx, 0, 900 * dt);
      this.x += this.vx * dt;
    }
    if (p) {
      this.y = p.y;
      if (p.kind !== 'floor' && (this.x < p.x1 - 3 || this.x > p.x2 + 3)) { this.fall(); this.g.bus.emit('pet.walkedOff', { platform: p }); return; }
    }
    const lo = this.minX(), hi = this.maxX();
    if (this.x < lo || this.x > hi) {
      const sp = Math.abs(this.vx);
      this.x = clamp(this.x, lo, hi);
      if (this.skidding && sp > 300) { this.emitImpact('wallBump', sp, this.x <= lo ? 'left' : 'right'); this.vx = -this.vx * 0.3; }
      else if (!this.skidding) this.vx = 0;
    }
  }

  updateWall(dt) {
    const wl = this.wall;
    wl.t += dt;
    if (wl.phase === 'splat') {
      if (wl.t > 0.65) { wl.phase = 'slide'; wl.t = 0; this.g.bus.emit('pet.wallSlide', { side: wl.side }); }
      return;
    }
    const prevY = this.y;
    this.y += 85 * dt;
    const p = this.g.world.findLanding(this.x, prevY, this.y);
    if (p) { this.wall = null; this.thrown = false; this.landOn(p, 150); return; }
    if (wl.t > 2.4) {
      this.wall = null; this.thrown = false; this.grounded = false;
      this.vx = (wl.side === 'left' ? 1 : -1) * 70; this.vy = 0;
      this.g.bus.emit('pet.wallPeel', { side: wl.side });
    }
  }

  syncAnim() {
    if (!this.grounded && !this.flying && !this.dragged && !this.wall) {
      const a = this.action;
      if (this.thrown && Math.abs(this.spin) > 1.2) { if (a !== 'tumble') this.play('tumble'); }
      else if (this.vy > 140 && !AIR_KEEP.has(a)) this.play('fall');
    }
    this.anim.setMotion({ vx: this.vx, vy: this.vy, grounded: this.grounded && !this.flying });
    this.anim.setFacing(this.facing);
  }
}
