'use strict';
// Save file: <app folder>/save/cookie-save.json (atomic write + .bak).
//
// Kept next to the app (not %APPDATA%) so every copy of him, however it was started, reads the same save.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const dir = () => path.join(app.getAppPath(), 'save');
const file = () => path.join(dir(), 'cookie-save.json');

function readJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }

function load() {
  for (const f of [file(), file() + '.bak']) { const s = readJson(f); if (s) return s; }
  return null;
}

function save(obj) {
  const f = file();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj));
  try { if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak'); } catch {}
  fs.renameSync(tmp, f);
  return true;
}

module.exports = { load, save, file };
