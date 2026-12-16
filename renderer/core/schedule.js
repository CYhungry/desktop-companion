// His day, synced to the real clock. kinds:
//   bed (6-9: awake in bed, sleepy) · work (office) · meal · evening (home)
//   late (22-23: reading / overtime, relaxed) · night (23-5: keeps you company if you're here, sleeps if you're not) · sleep
export const DEFAULT_BLOCKS = [
  { id: 'bed',      label: '赖床',         icon: 'sun',    from: '06:00', to: '09:00', kind: 'bed' },
  { id: 'work_am',  label: '办公室',       icon: 'book',   from: '09:00', to: '12:00', kind: 'work' },
  { id: 'lunch',    label: '午餐',         icon: 'food',   from: '12:00', to: '13:00', kind: 'meal', meal: 'lunch' },
  { id: 'work_pm',  label: '办公室',       icon: 'book',   from: '13:00', to: '17:00', kind: 'work' },
  { id: 'evening',  label: '下班回家',  icon: 'food',   from: '17:00', to: '19:00', kind: 'evening' },
  { id: 'dinner',   label: '晚餐',         icon: 'food',   from: '19:00', to: '20:00', kind: 'meal', meal: 'dinner' },
  { id: 'evening2', label: '陪你的时间',   icon: 'play',   from: '20:00', to: '22:00', kind: 'evening' },
  { id: 'late',     label: '看书 / 加班',  icon: 'book',   from: '22:00', to: '23:00', kind: 'late' },
  { id: 'night',    label: '深夜陪你',     icon: 'moon',   from: '23:00', to: '05:00', kind: 'night' },
  { id: 'sleep',    label: '睡觉',         icon: 'moon',   from: '05:00', to: '06:00', kind: 'sleep' },
];

const mins = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

export class Schedule {
  constructor(g, blocks = DEFAULT_BLOCKS) {
    this.g = g; this.blocks = blocks;
    this.current = this.blockAt(new Date());
    this.next = this.nextAfter(this.current);
    this.lastId = null;
  }
  blockAt(d) {
    const m = d.getHours() * 60 + d.getMinutes();
    for (const b of this.blocks) {
      const a = mins(b.from), z = mins(b.to);
      if (a < z ? (m >= a && m < z) : (m >= a || m < z)) return b;
    }
    return this.blocks[0];
  }
  nextAfter(b) { const i = this.blocks.indexOf(b); return this.blocks[(i + 1) % this.blocks.length]; }
  get isNight() { return this.current.kind === 'sleep' || this.current.kind === 'night'; }
  // time to actually sleep: the small hours, or late at night once you've gone (idle 5+ min)
  get bedtime() { return this.current.kind === 'sleep' || (this.current.kind === 'night' && !!this.g.away); }
  update() {
    const b = this.blockAt(new Date());
    if (b.id !== this.lastId) {
      const first = this.lastId === null;
      this.lastId = b.id; this.current = b; this.next = this.nextAfter(b);
      if (!first) this.g.bus.emit('schedule.block', { block: b });
    }
  }
  snapshot() {
    const c = this.current, n = this.next;
    return {
      current: { id: c.id, label: c.label, icon: c.icon, from: c.from, to: c.to, kind: c.kind },
      next: { id: n.id, label: n.label, icon: n.icon, at: n.from, kind: n.kind },
      blocks: this.blocks,
    };
  }
}
