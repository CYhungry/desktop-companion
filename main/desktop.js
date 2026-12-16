'use strict';
// DesktopSense: talks to a long-running PowerShell helper (desktop-helper.ps1) over stdin/stdout JSON lines.
const { spawn } = require('child_process');
const path = require('path');

class DesktopSense {
  constructor(selfPid, log = console.log) {
    this.selfPid = selfPid;
    this.log = log;
    this.proc = null;
    this.buf = '';
    this.pending = new Map();
    this.seq = 0;
    this.ready = false;
    this.info = null;
    this.stopped = false;
    this.restarts = 0;
    this._readyWaiters = [];
  }

  start() {
    const script = path.join(__dirname, 'desktop-helper.ps1');
    this.ready = false;
    this.proc = spawn('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, String(this.selfPid)],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', d => {
      this.buf += d;
      let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).replace(/^﻿/, '').trim();
        this.buf = this.buf.slice(i + 1);
        if (line) this._onLine(line);
      }
    });
    this.proc.stderr.setEncoding('utf8');
    this.proc.stderr.on('data', d => this.log('[helper:err]', String(d).trim().slice(0, 400)));
    this.proc.on('exit', code => {
      this.log('[helper] exited', code);
      this.proc = null;
      this.ready = false;
      for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(new Error('helper exited')); }
      this.pending.clear();
      if (!this.stopped && this.restarts++ < 5) setTimeout(() => this.start(), 2500);
    });
  }

  whenReady(timeoutMs = 15000) {
    if (this.ready) return Promise.resolve(true);
    return new Promise(res => {
      const t = setTimeout(() => res(false), timeoutMs);
      this._readyWaiters.push(() => { clearTimeout(t); res(true); });
    });
  }

  _onLine(line) {
    let msg;
    try { msg = JSON.parse(line); } catch { this.log('[helper:raw]', line.slice(0, 200)); return; }
    if (msg.id === 0) {
      this.ready = true;
      this.info = msg.data;
      this.log('[helper] ready', JSON.stringify(msg.data));
      this._readyWaiters.splice(0).forEach(f => f());
      return;
    }
    const p = this.pending.get(msg.id);
    if (!p) return;
    this.pending.delete(msg.id);
    clearTimeout(p.timer);
    if (msg.ok) p.resolve(msg.data); else p.reject(new Error(msg.error || 'helper error'));
  }

  call(cmd, timeout = 4000) {
    if (!this.proc || !this.ready) return Promise.reject(new Error('helper not ready'));
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('timeout: ' + cmd)); }, timeout);
      this.pending.set(id, { resolve, reject, timer });
      this.proc.stdin.write(JSON.stringify({ id, cmd }) + '\n');
    });
  }

  windows() { return this.call('windows', 3000); }
  binInfo() { return this.call('binInfo', 60000); }      // big bins take several seconds to measure
  binEmpty() { return this.call('binEmpty', 900000); }   // emptying many GB can take minutes
  binLocate() { return this.call('binLocate', 15000); }

  stop() {
    this.stopped = true;
    try { this.proc && this.proc.stdin.end(); } catch {}
    try { this.proc && this.proc.kill(); } catch {}
  }
}

module.exports = { DesktopSense };
