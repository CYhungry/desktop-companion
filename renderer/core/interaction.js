// Cursor <-> pet: click-through toggling, click/boop, right-click, grab & YEET, petting (stroke his head),
// brushes (cursor sweeping across him = a light stroke, never a hit), and fear when the cursor invades his personal space.
import { clamp, segRect, inRect, shrink, now } from './util.js';

const HIT_SPEED = 2400;     // only used by onHit (kept for throws etc.; the cursor no longer smacks him)
const BRUSH_SPEED = 500;    // css px/s sweeping across him = a brush of your hand

export class Interaction {
  constructor(g) {
    this.g = g;
    this.interactive = false;
    this.down = null; this.dragging = false;
    this.lastPt = null; this.lastHitAt = 0; this.hitTimes = [];
    this.petting = false; this.petAccum = 0; this.petLastDir = 0; this.petReversals = 0; this.petLastActive = 0; this.petRewardT = 0;
    this.clickTimes = [];
    this.overPet = false;
    addEventListener('mousedown', e => this.onDown(e), true);
    addEventListener('mouseup', e => this.onUp(e), true);
    addEventListener('mousemove', e => this.onMove(e), true);
    addEventListener('contextmenu', e => this.onContext(e), true);
    addEventListener('blur', () => { if (this.dragging) this.endDrag(); this.down = null; });
  }

  petRect(pad = 0) {
    const b = this.g.pet.anim.getBounds();
    return { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
  }
  petHit(x, y, pad = 3) { const p = this.g.pet; return p.visible && inRect(this.petRect(pad), x, y); }

  update(dt) {
    const g = this.g, c = g.world.cursor, p = g.pet;
    let overUI = false;
    try { overUI = !!g.ui.isOverUI(c.x, c.y); } catch {}
    this.overPet = this.petHit(c.x, c.y) && !overUI;
    const want = this.dragging || !!this.down || this.overPet || overUI || !!g.ui.capturesAll;
    if (want !== this.interactive) { this.interactive = want; g.host.setInteractive(want); }

    if (this.down && !this.dragging && Math.hypot(c.x - this.down.x, c.y - this.down.y) > 7) this.startDrag();
    if (this.dragging) { this.updateDrag(dt); this.lastPt = { x: c.x, y: c.y, t: now() }; return; }

    // brushes: segment between cursor samples sweeping across his body
    const cur = { x: c.x, y: c.y, t: now() };
    const prev = this.lastPt;
    this.lastPt = cur;
    if (prev && p.visible && !g.ui.busy && (cur.x !== prev.x || cur.y !== prev.y)) {
      const len = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      const speed = len / Math.max(0.001, (cur.t - prev.t) / 1000);
      if (speed > BRUSH_SPEED && len > 12) {
        const core = shrink(this.petRect(0), 0.16);
        if (!inRect(core, prev.x, prev.y) && segRect(prev, cur, core)) {
          // your cursor brushing across him is a light stroke, never a hit (no smacks, no startle)
          g.brain.onBrush(Math.sign(cur.x - prev.x) || 1);
        }
      }
    }

    this.updatePetting(dt, c);

    // fear: cursor inside his personal space
    const ps = g.bond.personalSpace;
    if (ps > 0 && p.visible && !g.ui.busy) {
      const d = Math.hypot(c.x - p.x, c.y - (p.y - p.h * 0.5));
      if (d < ps && g.world.cursorActive && !this.petting) g.brain.onCursorIntrude(c.speed);
    }
  }

  onHit(speed, dir) {
    const t = now();
    if (t - this.lastHitAt < 350) return;
    this.lastHitAt = t;
    this.hitTimes = this.hitTimes.filter(x => t - x < 20000);
    this.hitTimes.push(t);
    this.g.brain.onHit({ strength: clamp(speed / HIT_SPEED, 1, 2.5), dir, streak: this.hitTimes.length });
  }

  updatePetting(dt, c) {
    const g = this.g, p = g.pet, t = now();
    const b = this.petRect(0);
    const head = { x: b.x - 8, y: b.y - 14, w: b.w + 16, h: b.h * 0.6 + 14 };
    const inHead = p.visible && !g.ui.busy && !this.dragging && !p.flying && p.grounded && inRect(head, c.x, c.y);
    const sp = c.speed;
    if (inHead && sp > 40 && sp < 1300) {
      const dir = Math.sign(c.vx);
      if (dir && this.petLastDir && dir !== this.petLastDir) this.petReversals++;
      if (dir) this.petLastDir = dir;
      this.petAccum += dt; this.petLastActive = t;
    } else if (!inHead || t - this.petLastActive > 700) {
      this.petAccum = Math.max(0, this.petAccum - dt * 2);
      if (this.petAccum === 0) this.petReversals = 0;
    }
    const active = inHead && this.petAccum > 0.45 && this.petReversals >= 2 && t - this.petLastActive < 700;
    if (active && !this.petting) { this.petting = true; g.brain.onPetting(true); }
    else if (this.petting && (!inHead || t - this.petLastActive > 900)) { this.petting = false; g.brain.onPetting(false); }
    if (this.petting && !p.asleep) {
      g.needs.add({ affection: dt * 1.3, fun: dt * 0.4 });
      g.bond.pettedFor(dt);
      g.progress.petSeconds += dt;
      this.petRewardT += dt;
      if (this.petRewardT > 20) { this.petRewardT = 0; g.progress.addXp(1); g.progress.markActive(); }
    }
  }

  // ---------------------------------------------------------------- mouse buttons
  onDown(e) {
    const g = this.g;
    g.sfx.unlock?.();
    const overUI = g.ui.isOverUI(e.clientX, e.clientY), onPet = this.petHit(e.clientX, e.clientY);
    if (overUI || onPet) g.host.focus?.(); // keyboard (Esc / arrows / Enter) for the menus
    if (e.button !== 0) return;
    if (overUI || !onPet) return;
    this.down = { x: e.clientX, y: e.clientY, t: now() };
    e.preventDefault();
  }
  onMove(e) {
    if (this.down && !this.dragging && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 7) this.startDrag();
  }
  onUp(e) {
    if (e.button !== 0) return;
    if (this.dragging) this.endDrag();
    else if (this.down) {
      const d = Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y);
      if (d < 7 && now() - this.down.t < 700) this.onClick(e);
    }
    this.down = null;
  }
  onContext(e) {
    const g = this.g;
    if (g.ui.isOverUI(e.clientX, e.clientY)) return;
    e.preventDefault();
    if (this.petHit(e.clientX, e.clientY)) g.ui.onPetContext?.({ x: e.clientX, y: e.clientY, button: 2 });
  }
  onClick(e) {
    const g = this.g, t = now();
    this.clickTimes = this.clickTimes.filter(x => t - x < 2500);
    this.clickTimes.push(t);
    g.brain.onPoke({ count: this.clickTimes.length });
    if (this.clickTimes.length < 4) g.ui.onPetClick?.({ x: e.clientX, y: e.clientY, button: 0 });
  }

  // ---------------------------------------------------------------- grab & yeet
  startDrag() {
    const g = this.g, p = g.pet;
    this.dragging = true;
    if (g.ui.closeMenu) g.ui.closeMenu(); else g.ui.closeAll?.(true);
    p.asleep = false;
    p.dragged = true; p.flying = false; p.grounded = false; p.platform = null; p.wall = null; p.skidding = false;
    p.stopMoving();
    p.vx = 0; p.vy = 0;
    g.brain.onDragStart();
    g.sound('drag');
  }
  updateDrag(dt) {
    const g = this.g, c = g.world.cursor, p = g.pet;
    // hold him by the hood: the cursor sits just under the top of his head
    const tx = c.x, ty = c.y + p.h * 0.9;
    const k = Math.min(1, dt * 22);
    const W = g.world.W;
    const nx = clamp(p.x + (tx - p.x) * k, p.halfW * 0.6, W - p.halfW * 0.6);
    const ny = clamp(p.y + (ty - p.y) * k, p.h * 0.6, g.world.floorY);
    const ivx = (nx - p.x) / Math.max(dt, 0.001), ivy = (ny - p.y) / Math.max(dt, 0.001);
    p.vx += (ivx - p.vx) * Math.min(1, dt * 12); p.vy += (ivy - p.vy) * Math.min(1, dt * 12);
    p.x = nx; p.y = ny;
    if (Math.abs(c.vx) > 40) p.face(-Math.sign(c.vx)); // dangles facing back, like being pulled along
  }
  endDrag() {
    const g = this.g, p = g.pet, c = g.world.cursor;
    this.dragging = false;
    p.dragged = false;
    const vx = clamp(c.vx, -4200, 4200) * 0.9, vy = clamp(c.vy, -4200, 2600) * 0.9;
    const speed = Math.hypot(vx, vy);
    const spin = speed > 1200 ? clamp(vx / 160, -18, 18) || (Math.random() < 0.5 ? -8 : 8) : 0;
    p.launch(vx, vy, { thrown: speed > 500, spin });
    g.sound('drop', { volume: 0.6 });
  }
}
