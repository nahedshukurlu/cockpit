/* Autopilot and autothrust. The autopilot gives a pitch and a bank to the pilot class; autothrust sets the fan speed while the levers stand in CL. Targets come from the FCU, which the route fills in while it is in managed mode. */
import { FT, KT } from './aircraft-data.js';
const cl = (v, a, b) => v < a ? a : v > b ? b : v, R = Math.PI / 180, wrap = d => ((d + 540) % 360 + 360) % 360 - 180;
export class Autopilot {
  constructor(phys, sys, pilot, { say = () => { }, trueHdg = h => h } = {}) { Object.assign(this, { p: phys, s: sys, k: pilot, say, trueHdg }); this.reset(); }
  reset() { const f = this.s.fcu; f.ap1 = f.ap2 = f.athr = 0; Object.assign(this, { on: false, pitch: 0, bank: 0, x: null, n1: 60, gi: 0, al: null, track: null, path: null, bug: null }); this.s.n1Cmd = null; this.s.vMode = ''; }
  /* track: wanted ground track in world degrees or null; path: { y, slope } of a planned descent or null; bug: world heading of the FCU heading */
  why() { const p = this.p; if (p.onGround) return 'Avtopilot yalnız havada qoşulur'; if (!this.s.running) return 'Avtopilot qoşulmur: mühərriklər işləmir'; if (p.pos.y - (p.gh ?? 0) < 120) return 'Avtopilot qoşulmur: əvvəlcə yerdən 400 fut yuxarı qalxın'; if (Math.abs(p.bank) > 40 || p.kias < this.k.vmin - 12) return 'Avtopilot qoşulmur: əvvəlcə sürəti artırın və qanadları düzəldin'; return null; }
  press(key = 'ap1') {
    const f = this.s.fcu; if (key === 'athr') { f.athr = f.athr ? 0 : 1; return null; } if (this.on) { this.off('Avtopilot söndürüldü'); return null; } const m = this.why(); if (m) return m;
    f[key] = 1; f.athr = 1; const t = this.s.sw.thr; t[0] = t[1] = 25; this.on = true; this.pitch = this.p.pitch; this.bank = this.p.bank; this.x = null; return null;
  }
  off(text) { if (!this.on) return; const f = this.s.fcu; f.ap1 = f.ap2 = 0; this.on = false; this.s.vMode = ''; this.k.pt = this.k.ef = this.p.pitch; this.k.bt = this.p.bank; if (text) this.say(text); }
  step(dt) {
    const p = this.p, s = this.s, f = s.fcu, t = s.sw.thr, V = Math.max(60, p.ktas * KT), vy = p.vel.y; if (p.onGround) { this.wasGround = true; if (this.on) this.off(); s.n1Cmd = null; s.vMode = ''; return; }
    if (this.wasGround && t[0] <= 25.5 && t[0] > 20) { f.athr = 1; this.wasGround = false; }        // after take-off autothrust starts when the levers come back to CL
    const err = f.alt * FT - p.pos.y, dv = p.kias - f.spd, cap = Math.max(60, Math.abs(vy) * 9); let mode = Math.abs(err) < cap ? 'ALT' : err > 0 ? 'CLB' : 'DES'; const path = this.path && err < 0 ? this.path : null;
    if (this.on) {
      const want = this.track !== null && f.nav ? this.track : this.bug ?? p.heading, tr = f.nav && this.track !== null ? Math.atan2(p.vel.x, -p.vel.z) / R : p.heading; this.bank += cl(cl(wrap(want - tr) * 1.3, -25, 25) - this.bank, -5 * dt, 5 * dt);
      let vs; if (path && mode === 'DES') vs = cl(-path.slope * Math.hypot(p.vel.x, p.vel.z) + (path.y - p.pos.y) * (path.k || .04), -20, 0);
      else if (mode === 'ALT') vs = cl(err * .07, -12, 12);
      else { if (this.x === null || this.mode !== mode) this.x = vy; this.dv += ((dv - this.ldv) / dt * .3 - this.dv) * Math.min(1, dt); this.dv = this.dv || 0; const lo = mode === 'CLB' ? 0 : -22, hi = mode === 'CLB' ? 22 : 0; this.x = cl(this.x + (dv * .035 + this.dv * .5) * dt, lo, hi); vs = cl(this.x + dv * .16 + this.dv, lo, hi); }   // climb and descent with fixed thrust: the pitch keeps the speed
      if (p.kias < this.k.vmin - 5) vs = Math.min(vs, 0);
      const gam = Math.asin(cl(vs / V, -.3, .3)) / R, now = Math.asin(cl(vy / V, -.4, .4)) / R; this.al = this.al === null ? p.pitch - now : this.al + (p.pitch - now - this.al) * Math.min(1, dt * .8); this.gi = cl(this.gi + (gam - now) * .02 * dt, -2, 2); this.pitch += cl(gam + this.al + this.gi - this.pitch, -1.6 * dt, 1.6 * dt);
    } else { this.al = null; this.x = null; this.gi = 0; } this.ldv = dv; this.mode = mode; s.vMode = this.on ? path && mode === 'DES' ? 'DES' : mode === 'ALT' && Math.abs(err) < 60 ? f.alt >= 37900 ? 'ALT CRZ' : 'ALT' : mode === 'ALT' ? 'ALT*' : mode : '';
    if (!f.athr || t[0] <= 20) { s.n1Cmd = null; return; }
    const hold = !this.on || mode === 'ALT' || path, acc = this.lk === undefined ? 0 : (p.kias - this.lk) / dt; this.lk = p.kias; this.acc = (this.acc || 0) + (acc - (this.acc || 0)) * Math.min(1, dt * 1.5); const goal = hold ? cl(this.n1 + (-dv * 1.1 - this.acc * 22) * dt * .9, 19.4, 84) : mode === 'CLB' && !(this.x >= 21.9 && dv > 5) ? 84 : mode === 'CLB' ? 70 : 19.4; this.n1 += cl(goal - this.n1, -9 * dt, 9 * dt); s.n1Cmd = this.n1;
  }
}
