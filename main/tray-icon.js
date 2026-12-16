'use strict';
// Tray icon: a tiny pixel dino-hood face, built in code (no image files).
const { nativeImage } = require('electron');

const ART = [
  '................',
  '.....o.o.o......',
  '....kokokok.....',
  '...kmmmmmmmk....',
  '..kmmmmmmmmmk...',
  '..kmwmwmwmwmk...',
  '.kmmbbbbbbbmmk..',
  '.kmsssssssssmk..',
  '.kmskkssskksmk..',
  '.kmskkssskksmk..',
  '.kmpssssssspmk..',
  '.kmsssskssssmk..',
  '..kmsssssssmk...',
  '...kkkkkkkkk....',
  '................',
  '................',
];
const PAL = {
  k: [0x2B, 0x23, 0x40], o: [0xFF, 0x9A, 0x3C], m: [0x6F, 0xD3, 0xA8], w: [0xFF, 0xF4, 0xD6],
  b: [0x7A, 0x4E, 0x3A], s: [0xFF, 0xD9, 0xB8], p: [0xFF, 0x8F, 0xA3],
};

function makeTrayIcon(scale = 2) {
  const n = 16 * scale;
  const buf = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const ch = ART[Math.floor(y / scale)][Math.floor(x / scale)];
      const c = PAL[ch];
      const i = (y * n + x) * 4;
      if (!c) { buf[i + 3] = 0; continue; }
      buf[i] = c[2]; buf[i + 1] = c[1]; buf[i + 2] = c[0]; buf[i + 3] = 255; // BGRA
    }
  }
  return nativeImage.createFromBitmap(buf, { width: n, height: n });
}

module.exports = { makeTrayIcon };
