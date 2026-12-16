// Cookie chiptune SFX — UI-owned. Everything is synthesized with Web Audio (pulse/triangle/sine/noise),
// Game-Boy / capsule-toy flavoured, short and soft. No audio files. API: CONTRACTS.md §4.
//
//   sfx.unlock()                  resume the AudioContext (call on first user gesture)
//   sfx.play(name, {volume, pitch, pan})
//   sfx.babble(text, {mood, volume}) -> seconds the babble lasts
//   sfx.setVolume(v) / sfx.setMuted(b) / sfx.muted / sfx.volume
//   sfx.names                     every known sound name (extra, used by the lab soundboard)
//   sfx.has(name)                 extra

let ctx = null, master = null, bus0 = null;
let volume = 0.6, muted = false;
let whiteBuf = null, metalBuf = null;
const waveCache = {};
const lastPlayed = Object.create(null);
let activeVoices = 0;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- notes
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function hz(n) {
  if (typeof n === 'number') return n;
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
  if (!m) return 440;
  const midi = (+m[3] + 1) * 12 + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (midi - 69) / 12);
}
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------- engine
function gainFor() { return muted ? 0 : Math.pow(clamp(volume, 0, 1), 1.5) * 0.7; }

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = gainFor();
    // soften the top end (chiptune without the ear-piercing), then a gentle limiter
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7200; lp.Q.value = 0.4;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 45;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.15;
    master.connect(lp); lp.connect(hp); hp.connect(comp); comp.connect(ctx.destination);
    bus0 = master;
    // noise buffers
    const len = ctx.sampleRate;
    whiteBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const w = whiteBuf.getChannelData(0);
    for (let i = 0; i < len; i++) w[i] = Math.random() * 2 - 1;
    // 7-bit LFSR "metallic" noise like old handhelds
    const mlen = 4096;
    metalBuf = ctx.createBuffer(1, mlen, ctx.sampleRate);
    const md = metalBuf.getChannelData(0);
    let reg = 0x7f, hold = 0, val = 1;
    for (let i = 0; i < mlen; i++) {
      if (hold-- <= 0) { const bit = (reg ^ (reg >> 1)) & 1; reg = (reg >> 1) | (bit << 6); val = (reg & 1) ? 1 : -1; hold = 3; }
      md[i] = val * 0.8;
    }
  } catch (e) { ctx = null; }
  return ctx;
}

function pulseWave(duty) {
  const key = 'p' + duty;
  if (waveCache[key]) return waveCache[key];
  const n = 48, real = new Float32Array(n), imag = new Float32Array(n);
  for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return (waveCache[key] = ctx.createPeriodicWave(real, imag));
}
function setType(o, type) {
  if (type === 'pulse25') o.setPeriodicWave(pulseWave(0.25));
  else if (type === 'pulse12') o.setPeriodicWave(pulseWave(0.125));
  else if (type === 'square') o.setPeriodicWave(pulseWave(0.5));
  else o.type = type; // triangle | sine | sawtooth
}

// One oscillator voice.
// o: { type, f, f2, slide, path:[[dt,f],..], dur, a, s, r, vol, vib:[rate, semis], vibDelay, lp, pm }
function tone(bus, t, o) {
  const pm = o.pm || 1;
  const os = ctx.createOscillator();
  setType(os, o.type || 'pulse25');
  const f = hz(o.f) * pm;
  const dur = o.dur ?? 0.1, a = o.a ?? 0.004, r = o.r ?? 0.05, vol = o.vol ?? 0.15, sus = o.s ?? 0.6;
  os.frequency.setValueAtTime(f, t);
  if (o.f2 != null) {
    const f2 = Math.max(20, hz(o.f2) * pm), te = t + (o.slide ?? dur);
    if (o.lin) os.frequency.linearRampToValueAtTime(f2, te); else os.frequency.exponentialRampToValueAtTime(f2, te);
  }
  if (o.path) for (const [dt, pf] of o.path) os.frequency.exponentialRampToValueAtTime(Math.max(20, hz(pf) * pm), t + dt);
  if (o.vib) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.type = 'sine'; l.frequency.value = o.vib[0];
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(f * (Math.pow(2, o.vib[1] / 12) - 1), t + (o.vibDelay || 0) + 0.02);
    l.connect(lg); lg.connect(os.frequency);
    l.start(t); l.stop(t + dur + r + 0.05);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + a);
  if (sus < 1) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * sus), t + Math.max(a + 0.001, dur));
  else g.gain.setValueAtTime(vol, t + Math.max(a + 0.001, dur));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + r);
  let node = os;
  if (o.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; os.connect(fl); node = fl; }
  node.connect(g); g.connect(bus);
  os.start(t); os.stop(t + dur + r + 0.03);
  return t + dur + r;
}

// Filtered noise burst. o: { dur, vol, a, s, r, ft:'lowpass'|'highpass'|'bandpass', ff, ff2, q, metal, rate }
function noise(bus, t, o) {
  const src = ctx.createBufferSource();
  src.buffer = o.metal ? metalBuf : whiteBuf; src.loop = true;
  src.playbackRate.value = o.rate || 1;
  const dur = o.dur ?? 0.08, a = o.a ?? 0.002, r = o.r ?? 0.03, vol = o.vol ?? 0.1, sus = o.s ?? 0.3;
  const fl = ctx.createBiquadFilter(); fl.type = o.ft || 'lowpass';
  fl.frequency.setValueAtTime(o.ff || 2000, t); fl.Q.value = o.q ?? 0.8;
  if (o.ff2) fl.frequency.exponentialRampToValueAtTime(o.ff2, t + (o.fslide ?? dur));
  if (o.ff3) fl.frequency.exponentialRampToValueAtTime(o.ff3, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * sus), t + Math.max(a + 0.001, dur));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + r);
  src.connect(fl); fl.connect(g); g.connect(bus);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + r + 0.03);
  return t + dur + r;
}

// play a list of notes one after another. notes: array of note names / Hz / null (rest)
function seq(bus, t, notes, o = {}) {
  const step = o.step ?? 0.08;
  let end = t;
  notes.forEach((n, i) => {
    if (n == null) return;
    const last = i === notes.length - 1;
    end = Math.max(end, tone(bus, t + i * step, { ...o, f: n, dur: last && o.lastDur ? o.lastDur : (o.len ?? step * 0.9), vib: last ? o.lastVib ?? o.vib : o.vib }));
  });
  return end;
}

// ---------------------------------------------------------------- sound bank
// each: (bus, t, pm) => endTime
const S = {
  // --- movement
  step: (b, t, p) => { noise(b, t, { dur: 0.03, vol: 0.09, ff: 700, r: 0.02 }); return tone(b, t, { type: 'triangle', f: 150 * rand(0.9, 1.12), f2: 85, dur: 0.045, vol: 0.16, pm: p, s: 0.3 }); },
  run_step: (b, t, p) => { noise(b, t, { dur: 0.022, vol: 0.08, ff: 1200, r: 0.015 }); return tone(b, t, { type: 'triangle', f: 200 * rand(0.92, 1.1), f2: 110, dur: 0.035, vol: 0.14, pm: p, s: 0.3 }); },
  chime: (b, t, p) => { tone(b, t, { type: 'sine', f: 1568, f2: 1480, dur: 1.2, vol: 0.08, pm: p, s: 0.4, r: 1 }); return tone(b, t + 0.12, { type: 'sine', f: 1046, dur: 1.4, vol: 0.06, pm: p, s: 0.4, r: 1.2 }); },
  jump: (b, t, p) => tone(b, t, { type: 'pulse25', f: 290, f2: 760, dur: 0.13, vol: 0.09, pm: p, s: 0.5 }),
  land: (b, t, p) => { noise(b, t, { dur: 0.06, vol: 0.1, ff: 500 }); return tone(b, t, { type: 'triangle', f: 210, f2: 65, dur: 0.11, vol: 0.24, pm: p, s: 0.3 }); },
  boing: (b, t, p) => tone(b, t, { type: 'triangle', f: 170, path: [[0.06, 560], [0.13, 250], [0.2, 420], [0.3, 320]], dur: 0.32, vol: 0.18, pm: p, s: 0.5 }),
  flap: (b, t, p) => noise(b, t, { dur: 0.05, vol: 0.12, ft: 'bandpass', ff: 1100 * p, ff2: 1700 * p, q: 1.3, a: 0.012, r: 0.03 }),
  whoosh: (b, t, p) => noise(b, t, { dur: 0.34, vol: 0.13, ft: 'bandpass', ff: 380 * p, ff2: 2000 * p, fslide: 0.16, ff3: 700 * p, q: 1.6, a: 0.12, s: 0.5, r: 0.08 }),
  drag: (b, t, p) => tone(b, t, { type: 'triangle', f: 380, f2: 820, dur: 0.26, vol: 0.12, vib: [11, 0.35], pm: p, s: 0.7 }),
  drop: (b, t, p) => tone(b, t, { type: 'pulse25', f: 880, f2: 230, dur: 0.26, vol: 0.07, pm: p, s: 0.6 }),
  dizzy: (b, t, p) => { tone(b, t, { type: 'triangle', f: 520, dur: 0.75, vol: 0.11, vib: [6, 3], pm: p, s: 0.5, a: 0.03 }); return tone(b, t + 0.05, { type: 'sine', f: 1040, dur: 0.6, vol: 0.03, vib: [9, 2], pm: p, s: 0.3 }); },

  // --- yeet physics (soft cartoon)
  bonk: (b, t, p) => { noise(b, t, { dur: 0.03, vol: 0.08, ft: 'bandpass', ff: 1800, q: 2 }); tone(b, t, { type: 'square', f: 520, f2: 260, dur: 0.07, vol: 0.06, lp: 2200, pm: p, s: 0.4 }); return tone(b, t + 0.01, { type: 'sine', f: 1320, dur: 0.12, vol: 0.06, pm: p, s: 0.2, r: 0.08 }); },
  splat: (b, t, p) => { noise(b, t, { dur: 0.18, vol: 0.13, ft: 'lowpass', ff: 1400, ff2: 260, s: 0.4 }); return tone(b, t, { type: 'triangle', f: 230, f2: 60, dur: 0.16, vol: 0.2, pm: p, s: 0.3 }); },
  bounce: (b, t, p) => tone(b, t, { type: 'triangle', f: 140, path: [[0.07, 460], [0.16, 210], [0.24, 330], [0.34, 260]], dur: 0.36, vol: 0.17, vib: [14, 0.4], vibDelay: 0.08, pm: p, s: 0.5 }),
  skid: (b, t, p) => { noise(b, t, { dur: 0.3, vol: 0.06, ft: 'bandpass', ff: 2600, q: 3, a: 0.02, s: 0.6 }); return tone(b, t, { type: 'pulse12', f: 1500, f2: 1150, dur: 0.3, vol: 0.03, vib: [38, 0.6], pm: p, s: 0.5 }); },
  whistle: (b, t, p) => { tone(b, t, { type: 'sine', f: 1900, f2: 420, dur: 0.8, vol: 0.1, vib: [6, 0.35], pm: p, s: 0.6, a: 0.03, r: 0.08 }); return tone(b, t, { type: 'pulse12', f: 1900, f2: 420, dur: 0.78, vol: 0.015, vib: [6, 0.35], pm: p, s: 0.5 }); },
  yeet: (b, t, p) => { noise(b, t, { dur: 0.28, vol: 0.12, ft: 'bandpass', ff: 500, ff2: 2400, q: 1.4, a: 0.05, s: 0.5 }); return tone(b, t + 0.04, { type: 'pulse25', f: 720, f2: 1180, dur: 0.09, vol: 0.06, vib: [20, 0.4], pm: p, s: 0.6 }); },
  wobble: (b, t, p) => { tone(b, t, { type: 'triangle', f: 420, dur: 0.6, vol: 0.12, vib: [9, 2], pm: p, s: 0.5, a: 0.02 }); return tone(b, t + 0.03, { type: 'sine', f: 840, dur: 0.5, vol: 0.025, vib: [9, 2], pm: p, s: 0.4 }); },
  gasp: (b, t, p) => { noise(b, t, { dur: 0.1, vol: 0.07, ft: 'highpass', ff: 2200, ff2: 4200, a: 0.05, s: 0.8, r: 0.02 }); return tone(b, t + 0.06, { type: 'pulse25', f: 880, f2: 1320, dur: 0.06, vol: 0.055, pm: p, s: 0.5 }); },
  shiver: (b, t, p) => { let e = tone(b, t, { type: 'triangle', f: 330, dur: 0.5, vol: 0.09, vib: [24, 0.9], pm: p, s: 0.6, a: 0.03 }); for (let i = 0; i < 5; i++) e = Math.max(e, noise(b, t + i * 0.09, { dur: 0.012, vol: 0.04, ft: 'highpass', ff: 3200 })); return e; },

  // --- food
  eat: (b, t, p) => {
    for (const dt of [0, 0.1]) { noise(b, t + dt, { dur: 0.04, vol: 0.1, ff: 2600, ft: 'bandpass', q: 0.7 }); tone(b, t + dt, { type: 'pulse25', f: 240, f2: 170, dur: 0.045, vol: 0.06, pm: p * rand(0.95, 1.05), s: 0.4 }); }
    return t + 0.2;
  },
  gulp: (b, t, p) => { tone(b, t, { type: 'triangle', f: 520, f2: 180, dur: 0.12, vol: 0.18, pm: p, s: 0.4 }); return tone(b, t + 0.14, { type: 'sine', f: 300, f2: 640, dur: 0.05, vol: 0.13, pm: p, s: 0.4 }); },
  yum: (b, t, p) => seq(b, t, ['C6', 'E6', 'G6'], { type: 'pulse25', step: 0.07, len: 0.065, vol: 0.075, pm: p, s: 0.7, lastDur: 0.22, lastVib: [8, 0.3] }),
  yuck: (b, t, p) => { noise(b, t, { dur: 0.22, vol: 0.05, ft: 'bandpass', ff: 700, q: 1 }); return tone(b, t, { type: 'square', f: 330, f2: 140, dur: 0.38, vol: 0.06, vib: [18, 0.9], lp: 1700, pm: p, s: 0.6 }); },
  growl: (b, t, p) => { noise(b, t, { dur: 0.6, vol: 0.08, ff: 240, a: 0.2, s: 0.6, r: 0.15 }); return tone(b, t, { type: 'triangle', f: 72, dur: 0.7, vol: 0.24, vib: [9, 3], lp: 300, a: 0.12, pm: p, s: 0.5, r: 0.15 }); },

  // --- feelings
  cry: (b, t, p) => { tone(b, t, { type: 'triangle', f: 600, path: [[0.12, 720], [0.7, 470]], dur: 0.72, vol: 0.16, vib: [6, 0.7], vibDelay: 0.1, a: 0.04, pm: p, s: 0.6, r: 0.1 }); return tone(b, t, { type: 'pulse12', f: 1200, path: [[0.12, 1440], [0.7, 940]], dur: 0.7, vol: 0.025, vib: [6, 0.7], a: 0.05, pm: p, s: 0.5 }); },
  sniff: (b, t, p) => { noise(b, t, { dur: 0.06, vol: 0.08, ft: 'highpass', ff: 2600 * p, a: 0.03, r: 0.02 }); return noise(b, t + 0.13, { dur: 0.08, vol: 0.09, ft: 'highpass', ff: 2300 * p, a: 0.04, r: 0.02 }); },
  giggle: (b, t, p) => seq(b, t, ['E6', 'G6', 'E6', 'A6', 'G6'], { type: 'pulse25', step: 0.075, len: 0.05, vol: 0.065, vib: [22, 0.6], pm: p, s: 0.5 }),
  laugh: (b, t, p) => { let e = t; ['A5', 'G5', 'F5', 'E5', 'G5'].forEach((n, i) => { e = tone(b, t + i * 0.12, { type: 'pulse25', f: n, f2: hz(n) * 0.85, dur: 0.08, vol: 0.07, pm: p, s: 0.5 }); }); return e; },
  happy: (b, t, p) => { tone(b, t, { type: 'triangle', f: 'C4', dur: 0.3, vol: 0.12, pm: p, s: 0.4 }); return seq(b, t, ['C5', 'E5', 'G5', 'C6'], { type: 'pulse25', step: 0.065, len: 0.08, vol: 0.075, pm: p, s: 0.6, lastDur: 0.16 }); },
  pet: (b, t, p) => { tone(b, t, { type: 'triangle', f: 'E5', path: [[0.12, 'G5'], [0.26, 'F5']], dur: 0.28, vol: 0.13, vib: [5, 0.35], pm: p, s: 0.6, a: 0.03 }); return tone(b, t + 0.16, { type: 'sine', f: 'G6', dur: 0.12, vol: 0.035, pm: p, s: 0.3 }); },
  heart: (b, t, p) => { tone(b, t, { type: 'sine', f: 'A5', dur: 0.07, vol: 0.14, pm: p, s: 0.4 }); tone(b, t + 0.12, { type: 'sine', f: 'A5', dur: 0.1, vol: 0.18, pm: p, s: 0.4 }); return tone(b, t + 0.24, { type: 'pulse12', f: 'E7', dur: 0.14, vol: 0.03, pm: p, s: 0.3 }); },
  poke: (b, t, p) => tone(b, t, { type: 'pulse25', f: 920, f2: 600, dur: 0.06, vol: 0.075, pm: p, s: 0.5 }),
  boop: (b, t, p) => tone(b, t, { type: 'sine', f: 600, f2: 1050, dur: 0.075, vol: 0.2, pm: p, s: 0.5 }),
  hit: (b, t, p) => { noise(b, t, { dur: 0.08, vol: 0.17, ff: 1700 }); return tone(b, t, { type: 'square', f: 420, f2: 110, dur: 0.14, vol: 0.08, pm: p, s: 0.4 }); },
  ouch: (b, t, p) => tone(b, t, { type: 'pulse25', f: 780, f2: 500, dur: 0.22, vol: 0.08, vib: [14, 0.6], pm: p, s: 0.6 }),
  roar: (b, t, p) => { noise(b, t, { dur: 0.45, vol: 0.05, ft: 'bandpass', ff: 650, q: 0.8, a: 0.05, s: 0.6 }); return tone(b, t, { type: 'square', f: 200, path: [[0.12, 330], [0.5, 165]], dur: 0.5, vol: 0.065, vib: [28, 1.3], lp: 1500, pm: p, s: 0.6, a: 0.03, r: 0.08 }); },
  bleh: (b, t, p) => tone(b, t, { type: 'square', f: 340, f2: 250, dur: 0.45, vol: 0.06, vib: [30, 1.6], lp: 1900, pm: p, s: 0.6, a: 0.02 }),
  sneeze: (b, t, p) => {
    tone(b, t, { type: 'triangle', f: 400, f2: 560, dur: 0.18, vol: 0.11, pm: p, s: 0.7, a: 0.04 });
    tone(b, t + 0.27, { type: 'triangle', f: 440, f2: 660, dur: 0.2, vol: 0.13, pm: p, s: 0.7, a: 0.04 });
    tone(b, t + 0.56, { type: 'pulse25', f: 520, f2: 190, dur: 0.12, vol: 0.06, pm: p, s: 0.4 });
    return noise(b, t + 0.56, { dur: 0.22, vol: 0.18, ft: 'bandpass', ff: 3200, ff2: 1100, q: 0.9, s: 0.3 });
  },
  // --- sleep
  snore: (b, t, p) => { noise(b, t, { dur: 0.55, vol: 0.07, ff: 450, ff2: 900, a: 0.4, s: 0.9, r: 0.1 }); return tone(b, t + 0.65, { type: 'triangle', f: 82, dur: 0.45, vol: 0.13, vib: [24, 1], lp: 420, pm: p, s: 0.6, a: 0.05, r: 0.12 }); },
  yawn: (b, t, p) => tone(b, t, { type: 'triangle', f: 370, path: [[0.25, 560], [0.85, 290]], dur: 0.85, vol: 0.14, vib: [5, 0.4], vibDelay: 0.2, pm: p, s: 0.6, a: 0.08, r: 0.1 }),
  wake: (b, t, p) => { seq(b, t, ['G4', 'C5', 'E5', 'G5'], { type: 'triangle', step: 0.06, len: 0.07, vol: 0.14, pm: p, s: 0.6 }); return seq(b, t + 0.26, ['G6', 'C7'], { type: 'pulse12', step: 0.05, len: 0.06, vol: 0.035, pm: p, s: 0.5 }); },
  bubble_pop: (b, t, p) => { noise(b, t, { dur: 0.012, vol: 0.05, ft: 'highpass', ff: 3000 }); return tone(b, t, { type: 'sine', f: 900, f2: 2300, dur: 0.035, vol: 0.2, pm: p, s: 0.4 }); },

  // --- actions
  throw: (b, t, p) => { noise(b, t, { dur: 0.16, vol: 0.11, ft: 'bandpass', ff: 900, ff2: 2300, q: 1.2, a: 0.05 }); return tone(b, t + 0.04, { type: 'pulse25', f: 500, f2: 950, dur: 0.08, vol: 0.055, pm: p, s: 0.5 }); },
  trash: (b, t, p) => {
    noise(b, t, { dur: 0.24, vol: 0.09, ft: 'bandpass', ff: 1400, q: 0.7, s: 0.7 });
    tone(b, t + 0.22, { type: 'triangle', f: 170, f2: 70, dur: 0.15, vol: 0.26, pm: p, s: 0.3 });
    return noise(b, t + 0.24, { dur: 0.09, vol: 0.06, ft: 'highpass', ff: 3500, metal: true, rate: 0.7 });
  },
  sparkle: (b, t, p) => { seq(b, t + 0.12, ['G6', 'D7', 'G7', 'B6'], { type: 'sine', step: 0.045, len: 0.12, vol: 0.025, pm: p, s: 0.3 }); return seq(b, t, ['G6', 'D7', 'G7', 'B6'], { type: 'pulse12', step: 0.045, len: 0.1, vol: 0.045, pm: p, s: 0.3 }); },
  doodle: (b, t, p) => { let e = t; for (let i = 0; i < 4; i++) e = noise(b, t + i * 0.065, { dur: 0.04, vol: 0.055, ft: 'bandpass', ff: rand(1800, 3600) * p, q: 2.5 }); return e; },
  page: (b, t, p) => noise(b, t, { dur: 0.13, vol: 0.07, ft: 'bandpass', ff: 1800 * p, ff2: 3600 * p, q: 0.9, a: 0.04, s: 0.5 }),
  pop: (b, t, p) => tone(b, t, { type: 'pulse25', f: 500, f2: 1150, dur: 0.05, vol: 0.09, pm: p, s: 0.5 }),
  coin: (b, t, p) => { tone(b, t, { type: 'pulse25', f: 'B5', dur: 0.06, vol: 0.075, pm: p, s: 1, r: 0.01 }); return tone(b, t + 0.065, { type: 'pulse25', f: 'E6', dur: 0.3, vol: 0.075, pm: p, s: 0.15, r: 0.06 }); },
  levelup: (b, t, p) => {
    seq(b, t, ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'], { type: 'pulse25', step: 0.06, len: 0.065, vol: 0.07, pm: p, s: 0.6 });
    seq(b, t, ['C4', 'G4', 'C5'], { type: 'triangle', step: 0.18, len: 0.16, vol: 0.13, pm: p, s: 0.5 });
    tone(b, t + 0.4, { type: 'pulse25', f: 'C6', dur: 0.45, vol: 0.075, vib: [7, 0.25], vibDelay: 0.15, pm: p, s: 0.4, r: 0.1 });
    return seq(b, t + 0.42, ['E7', 'G7', 'C8', 'G7', 'E7'], { type: 'pulse12', step: 0.05, len: 0.05, vol: 0.025, pm: p, s: 0.4 });
  },
  notify: (b, t, p) => { tone(b, t, { type: 'triangle', f: 'G5', dur: 0.1, vol: 0.14, pm: p, s: 0.6 }); return tone(b, t + 0.1, { type: 'triangle', f: 'D6', dur: 0.3, vol: 0.14, pm: p, s: 0.25, r: 0.08 }); },

  // --- focus
  'focus.start': (b, t, p) => { seq(b, t, ['C5', 'E5', 'G5'], { type: 'triangle', step: 0.12, len: 0.3, vol: 0.11, a: 0.02, pm: p, s: 0.4 }); return tone(b, t + 0.36, { type: 'sine', f: 'C6', dur: 0.5, vol: 0.06, pm: p, s: 0.3, r: 0.12 }); },
  'focus.end': (b, t, p) => {
    seq(b, t, ['G5', 'C6', 'E6', 'G6'], { type: 'pulse25', step: 0.1, len: 0.09, vol: 0.07, pm: p, s: 0.6 });
    seq(b, t, ['C4', 'E4', 'G4', 'C5'], { type: 'triangle', step: 0.1, len: 0.1, vol: 0.12, pm: p, s: 0.5 });
    seq(b, t + 0.42, ['E6', 'G6', 'C7', 'E7', 'G7'], { type: 'pulse12', step: 0.04, len: 0.05, vol: 0.03, pm: p, s: 0.5 });
    tone(b, t + 0.45, { type: 'pulse25', f: 'C6', dur: 0.4, vol: 0.07, vib: [6, 0.2], vibDelay: 0.15, pm: p, s: 0.4 });
    tone(b, t + 0.85, { type: 'pulse25', f: 'B5', dur: 0.05, vol: 0.06, pm: p, s: 1, r: 0.01 });
    return tone(b, t + 0.91, { type: 'pulse25', f: 'E6', dur: 0.3, vol: 0.06, pm: p, s: 0.15, r: 0.06 });
  },
  'break.end': (b, t, p) => { let e = t; ['E6', 'C6', 'E6', 'C6'].forEach((n, i) => { e = tone(b, t + i * 0.2 + (i > 1 ? 0.15 : 0), { type: 'triangle', f: n, dur: 0.16, vol: 0.12, pm: p, s: 0.3, r: 0.06 }); }); return e; },
  tick: (b, t, p) => tone(b, t, { type: 'square', f: 1800, dur: 0.012, vol: 0.025, pm: p, s: 0.4, r: 0.01 }),
  alarm: (b, t, p) => { let e = t; for (let i = 0; i < 3; i++) { tone(b, t + i * 0.36, { type: 'triangle', f: 'A5', dur: 0.09, vol: 0.13, pm: p, s: 0.7 }); e = tone(b, t + i * 0.36 + 0.12, { type: 'triangle', f: 'E6', dur: 0.11, vol: 0.13, pm: p, s: 0.6 }); } return e; },

  // --- gacha
  'gacha.crank': (b, t, p) => { let e = t; for (let i = 0; i < 3; i++) { noise(b, t + i * 0.1, { dur: 0.02, vol: 0.07, ft: 'highpass', ff: 2800, metal: true }); e = tone(b, t + i * 0.1, { type: 'pulse25', f: 190 + i * 25, dur: 0.04, vol: 0.05, pm: p, s: 0.5 }); } return Math.max(e, tone(b, t + 0.3, { type: 'triangle', f: 120, dur: 0.06, vol: 0.18, pm: p, s: 0.4 })); },
  'gacha.drop': (b, t, p) => { tone(b, t, { type: 'triangle', f: 700, f2: 230, dur: 0.18, vol: 0.15, pm: p, s: 0.6 }); tone(b, t + 0.22, { type: 'triangle', f: 210, dur: 0.05, vol: 0.2, pm: p, s: 0.3 }); tone(b, t + 0.34, { type: 'triangle', f: 190, dur: 0.04, vol: 0.12, pm: p, s: 0.3 }); return tone(b, t + 0.42, { type: 'triangle', f: 175, dur: 0.03, vol: 0.07, pm: p, s: 0.3 }); },
  'gacha.open': (b, t, p) => { noise(b, t, { dur: 0.04, vol: 0.12, ft: 'highpass', ff: 2000 }); tone(b, t, { type: 'pulse25', f: 400, f2: 1250, dur: 0.11, vol: 0.075, pm: p, s: 0.5 }); return seq(b, t + 0.1, ['C7', 'E7', 'G7'], { type: 'pulse12', step: 0.04, len: 0.06, vol: 0.035, pm: p, s: 0.4 }); },
  'gacha.common': (b, t, p) => { seq(b, t, ['C4', 'G4'], { type: 'triangle', step: 0.16, len: 0.15, vol: 0.12, pm: p, s: 0.5 }); return seq(b, t, ['C6', 'E6', 'G6', 'C7'], { type: 'pulse25', step: 0.08, len: 0.08, vol: 0.07, pm: p, s: 0.6, lastDur: 0.22 }); },
  'gacha.rare': (b, t, p) => {
    seq(b, t, ['C4', 'E4', 'G4', 'C5'], { type: 'triangle', step: 0.12, len: 0.12, vol: 0.12, pm: p, s: 0.5 });
    seq(b, t, ['E5', 'G5', 'C6', 'E6', 'G6'], { type: 'pulse25', step: 0.075, len: 0.075, vol: 0.07, pm: p, s: 0.6 });
    tone(b, t + 0.4, { type: 'pulse25', f: 'C7', dur: 0.4, vol: 0.06, vib: [7, 0.25], vibDelay: 0.1, pm: p, s: 0.4 });
    return seq(b, t + 0.45, ['G7', 'E7', 'C7', 'G7', 'E7', 'C8'], { type: 'pulse12', step: 0.05, len: 0.05, vol: 0.025, pm: p, s: 0.4 });
  },
  'gacha.super': (b, t, p) => {
    seq(b, t, ['G5', 'G5', 'G5', 'C6'], { type: 'pulse25', step: 0.12, len: 0.08, vol: 0.075, pm: p, s: 0.7, lastDur: 0.36 });
    seq(b, t, ['C4', 'C4', 'C4', 'E4', 'G4', 'C5'], { type: 'triangle', step: 0.12, len: 0.1, vol: 0.13, pm: p, s: 0.6 });
    seq(b, t + 0.55, ['E6', 'G6', 'C7', 'E7', 'G7', 'C8'], { type: 'pulse25', step: 0.06, len: 0.06, vol: 0.06, pm: p, s: 0.6 });
    for (let k = 0; k < 4; k++) seq(b, t + 0.95 + k * 0.16, ['C7', 'E7', 'G7', 'C8'], { type: 'pulse12', step: 0.04, len: 0.04, vol: 0.025 - k * 0.004, pm: p, s: 0.4 });
    return tone(b, t + 0.95, { type: 'pulse25', f: 'C7', dur: 0.6, vol: 0.06, vib: [7, 0.3], vibDelay: 0.2, pm: p, s: 0.35, r: 0.15 });
  },

  // --- UI
  'ui.open': (b, t, p) => seq(b, t, ['E5', 'B5'], { type: 'pulse25', step: 0.045, len: 0.05, vol: 0.06, pm: p, s: 0.5 }),
  'ui.close': (b, t, p) => seq(b, t, ['B5', 'E5'], { type: 'pulse25', step: 0.045, len: 0.05, vol: 0.05, pm: p, s: 0.5 }),
  'ui.hover': (b, t, p) => tone(b, t, { type: 'sine', f: 1500, dur: 0.018, vol: 0.035, pm: p, s: 0.4, r: 0.01 }),
  'ui.click': (b, t, p) => tone(b, t, { type: 'pulse25', f: 820, f2: 620, dur: 0.035, vol: 0.065, pm: p, s: 0.5, r: 0.015 }),
  'ui.back': (b, t, p) => tone(b, t, { type: 'pulse25', f: 620, f2: 340, dur: 0.06, vol: 0.06, pm: p, s: 0.5 }),
  'ui.toggle': (b, t, p) => seq(b, t, ['A5', 'E6'], { type: 'pulse12', step: 0.04, len: 0.04, vol: 0.06, pm: p, s: 0.5 }),
  'ui.error': (b, t, p) => { tone(b, t, { type: 'square', f: 230, dur: 0.07, vol: 0.055, lp: 1500, pm: p, s: 0.7 }); return tone(b, t + 0.1, { type: 'square', f: 180, dur: 0.12, vol: 0.055, lp: 1500, pm: p, s: 0.5 }); },
  'ui.confirm': (b, t, p) => seq(b, t, ['C6', 'G6'], { type: 'triangle', step: 0.06, len: 0.1, vol: 0.12, pm: p, s: 0.5 }),
  'ui.select': (b, t, p) => tone(b, t, { type: 'pulse25', f: 1000, f2: 1320, dur: 0.045, vol: 0.06, pm: p, s: 0.5, r: 0.015 }),
};

// minimum gap before the same sound may play again (s). Jingles dedupe so core+UI can both trigger safely.
const GAP = { step: 0.05, run_step: 0.04, 'ui.hover': 0.05, tick: 0.2, flap: 0.05, eat: 0.08, page: 0.3 };
const JINGLES = ['levelup', 'focus.end', 'focus.start', 'break.end', 'alarm', 'gacha.common', 'gacha.rare', 'gacha.super', 'gacha.open', 'gacha.drop', 'notify', 'coin', 'happy', 'yum', 'cry', 'snore', 'sneeze', 'roar'];
for (const j of JINGLES) GAP[j] = 0.25;
// yeet physics: wall/floor bounces can fire many times a second — keep them from machine-gunning
Object.assign(GAP, { bonk: 0.07, bounce: 0.09, splat: 0.15, skid: 0.15, whistle: 0.5, yeet: 0.3, wobble: 0.3, gasp: 0.4, shiver: 0.45, dizzy: 0.4 });

// ---------------------------------------------------------------- babble ("voice")
const MOODS = {
  neutral:   { base: 76, step: 0.065, type: 'pulse25', vol: 0.05, spread: 1, slide: 1 },
  happy:     { base: 79, step: 0.058, type: 'pulse25', vol: 0.05, spread: 1.2, slide: 1.06 },
  excited:   { base: 81, step: 0.05, type: 'pulse25', vol: 0.055, spread: 1.4, slide: 1.1 },
  proud:     { base: 78, step: 0.062, type: 'pulse25', vol: 0.055, spread: 1.1, slide: 1.04 },
  love:      { base: 81, step: 0.07, type: 'triangle', vol: 0.09, spread: 0.9, slide: 1.03, vib: [9, 0.4] },
  cheeky:    { base: 78, step: 0.058, type: 'pulse12', vol: 0.055, spread: 1.3, slide: 1.12 },
  smug:      { base: 75, step: 0.07, type: 'pulse12', vol: 0.05, spread: 0.8, slide: 1.1 },
  sad:       { base: 69, step: 0.085, type: 'triangle', vol: 0.09, spread: 0.7, slide: 0.9, contour: -4 },
  crying:    { base: 72, step: 0.08, type: 'triangle', vol: 0.09, spread: 0.8, slide: 0.88, vib: [8, 0.8], contour: -3 },
  angry:     { base: 66, step: 0.052, type: 'square', vol: 0.045, spread: 0.8, slide: 0.96, lp: 1600 },
  sulky:     { base: 67, step: 0.08, type: 'triangle', vol: 0.08, spread: 0.6, slide: 0.94, contour: -2 },
  sleepy:    { base: 64, step: 0.11, type: 'triangle', vol: 0.08, spread: 0.6, slide: 0.9, contour: -3 },
  asleep:    { base: 62, step: 0.12, type: 'triangle', vol: 0.06, spread: 0.5, slide: 0.9, contour: -2 },
  bored:     { base: 66, step: 0.09, type: 'triangle', vol: 0.08, spread: 0.5, slide: 0.95 },
  focused:   { base: 74, step: 0.07, type: 'triangle', vol: 0.06, spread: 0.6, slide: 1 },
  surprised: { base: 84, step: 0.048, type: 'pulse25', vol: 0.05, spread: 1.3, slide: 1.15 },
  scared:    { base: 82, step: 0.045, type: 'pulse12', vol: 0.045, spread: 0.9, slide: 1, vib: [14, 0.6] },
  disgusted: { base: 68, step: 0.07, type: 'square', vol: 0.04, spread: 0.7, slide: 0.9, vib: [16, 0.7], lp: 1800 },
  dizzy:     { base: 74, step: 0.075, type: 'triangle', vol: 0.08, spread: 1, slide: 1, vib: [5, 2] },
  hungry:    { base: 71, step: 0.075, type: 'triangle', vol: 0.08, spread: 0.8, slide: 0.96, vib: [6, 0.5] },
};
const PENTA = [0, 2, 4, 7, 9, 12, 7, 4];

function babble(text, opts = {}) {
  if (muted || volume <= 0 || !text) return 0;
  const c = ensure(); if (!c) return 0;
  if (c.state !== 'running') { c.resume?.(); if (c.state !== 'running') return 0; }
  const M = MOODS[opts.mood] || MOODS.neutral;
  const bus = c.createGain(); bus.gain.value = clamp(opts.volume ?? 1, 0, 1); bus.connect(master);
  const shout = /[A-Z]{3,}/.test(text) && text === text.toUpperCase();
  const t0 = c.currentTime + 0.02;
  let t = t0, n = 0, letters = 0;
  const chars = [...String(text)];
  const total = Math.min(22, Math.ceil(chars.filter(ch => /\p{L}|\d/u.test(ch)).length / 2));
  for (let i = 0; i < chars.length && n < 22; i++) {
    const ch = chars[i];
    if (/\p{L}|\d/u.test(ch)) {
      letters++;
      if (letters % 2 === 1) {
        const code = ch.toLowerCase().codePointAt(0);
        const vowel = /[aeiouy]/i.test(ch);
        const prog = total > 1 ? n / (total - 1) : 0;
        const semis = PENTA[(code * 7 + n) % PENTA.length] * M.spread + (M.contour || 0) * prog + (vowel ? 2 : 0) + (shout ? 3 : 0);
        const f = midiHz(M.base + semis + (opts.pitch || 0));
        const rest = chars.slice(i + 1).join('');
        const lastOfSentence = !/\p{L}|\d/u.test(rest.slice(0, 3)) && /^[^\p{L}\d]*[?!]/u.test(rest);
        let f2 = f * M.slide;
        if (lastOfSentence && /^[^?]*\?/.test(rest)) f2 = f * 1.35;
        tone(bus, t, { type: M.type, f, f2, dur: M.step * 0.62, vol: M.vol * (shout ? 1.25 : 1), vib: M.vib, lp: M.lp, s: 0.6, r: 0.02, a: 0.006 });
        t += M.step; n++;
      }
    } else if (ch === ' ') t += M.step * 0.35;
    else if (/[.,!?~…;:]/.test(ch)) t += M.step * 1.3;
  }
  setTimeout(() => { try { bus.disconnect(); } catch {} }, (t - t0) * 1000 + 600);
  return t - t0;
}

// ---------------------------------------------------------------- public API
function playNow(name, opts) {
  const def = S[name];
  const c = ctx;
  const now = c.currentTime;
  const gap = GAP[name] ?? 0.025;
  if (now - (lastPlayed[name] ?? -9) < gap) return;
  lastPlayed[name] = now;
  if (activeVoices > 28) return;
  const bus = c.createGain();
  bus.gain.value = clamp(opts.volume ?? 1, 0, 1.5);
  if (opts.pan) {
    const pan = c.createStereoPanner(); pan.pan.value = clamp(opts.pan, -1, 1);
    bus.connect(pan); pan.connect(master);
  } else bus.connect(master);
  const pm = Math.pow(2, (opts.pitch || 0) / 12);
  let end;
  try { end = def(bus, now + 0.012, pm) || now + 1; } catch (e) { end = now + 0.5; }
  activeVoices++;
  setTimeout(() => { activeVoices--; try { bus.disconnect(); } catch {} }, (end - now) * 1000 + 400);
}

export const sfx = {
  unlock() {
    const c = ensure();
    if (c && c.state !== 'running') c.resume?.().catch(() => {});
  },
  play(name, opts = {}) {
    if (!S[name] || muted || volume <= 0) return;
    const c = ensure(); if (!c) return;
    if (c.state === 'running') return playNow(name, opts);
    // not unlocked yet: try, and play only if it comes back quickly (otherwise drop — never a late burst)
    const asked = performance.now();
    c.resume?.().then(() => { if (performance.now() - asked < 150) playNow(name, opts); }).catch(() => {});
  },
  babble,
  setVolume(v) {
    volume = clamp(+v || 0, 0, 1);
    if (master) master.gain.setTargetAtTime(gainFor(), ctx.currentTime, 0.02);
  },
  setMuted(b) {
    muted = !!b;
    if (master) master.gain.setTargetAtTime(gainFor(), ctx.currentTime, 0.02);
  },
  get muted() { return muted; },
  get volume() { return volume; },
  has(name) { return !!S[name]; },
  names: Object.keys(S),
  moods: Object.keys(MOODS),
};

export default sfx;
