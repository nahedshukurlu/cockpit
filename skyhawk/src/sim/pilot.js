/* Turns keys or a gamepad into control movements. With "assist" on the aircraft flies like fly-by-wire: keys change the attitude, releasing them holds it. The autopilot steers through the same path. */
import { D } from './aircraft-data.js';
const cl = (v, a = -1, b = 1) => v < a ? a : v > b ? b : v, R = Math.PI / 180;
export const TAXI = 12;   // highest lever angle while taxiing
export class Pilot {
  constructor(phys, sys) { this.p = phys; this.s = sys; this.keys = new Set(); this.assist = true; this.pad = null; this.tug = false; this.taxi = false; this.ap = null; this.reset(); }   // taxi: on the way to a stand or a runway the levers stay between idle and a little thrust; tug: W, S, A and D belong to the pushback; ap: the autopilot, see autopilot.js
  reset() { this.pt = this.p.pitch; this.bt = this.p.bank; this.i = 0; this.ef = this.pt; this.hold = null; this.air = !this.p.onGround; }
  has(...k) { return k.some(q => this.keys.has(q)) ? 1 : 0; }
  step(dt) {
    const p = this.p, s = this.s.sw, c = p.ctl, g = this.pad, live = g && Math.abs(g.x) + Math.abs(g.y) + Math.abs(g.r) > .02;
    const kp = cl(this.has('KeyS', 'ArrowDown') - this.has('KeyW', 'ArrowUp') + (live ? g.y : 0)), kr = cl(this.has('KeyD', 'ArrowRight') - this.has('KeyA', 'ArrowLeft') + (live ? g.x : 0)), ky = cl(this.has('KeyE') - this.has('KeyQ') + (live ? g.r : 0)), ease = (v, t, r) => v + cl(t - v, -r * dt, r * dt); let P, L, Y;
    this.levers(dt, this.has('ShiftLeft', 'ShiftRight', 'PageUp') - this.has('ControlLeft', 'ControlRight', 'PageDown', 'KeyZ') + (g ? (g.up || 0) - (g.down || 0) : 0)); s.trim = cl(s.trim + (this.has('BracketRight') - this.has('BracketLeft')) * dt * .1);
    const pitch = p.pitch, bank = p.bank, q = p.w.x, rr = -p.w.z, yaw = -p.w.y, V = Math.max(60, p.vel.length()), fly = !p.onGround, tan = Math.tan(cl(bank, -60, 60) * R), head = p.heading;
    if (this.ap && (kp || kr) && !this.tug) this.ap.off('Avtopilot söndü: idarə sizdədir'); const ap = this.ap?.on ? this.ap : null;
    if (!this.assist && !ap) { P = kp * .5; L = kr * .8; Y = ky; this.pt = this.ef = pitch; this.bt = bank; this.i = 0; }
    else if (fly) {
      if (!this.air) { this.pt = this.ef = Math.max(pitch, 0); this.bt = bank; this.air = true; }
      if (ap) { this.pt = ap.pitch; this.bt = ap.bank; } else {
        if (kp) this.pt = cl(this.pt + kp * 3.2 * dt, pitch - 3, pitch + 3); else if (this.kp) this.pt = pitch + q / R * .5; if (kr) this.bt = cl(this.bt + kr * 14 * dt, bank - 10, bank + 10); else { if (this.kr) this.bt = bank + rr / R * .5; if (Math.abs(this.bt) < 4) this.bt *= Math.exp(-dt * 1.2); }
      }
      this.kp = kp; this.kr = kr; this.pt = cl(this.pt, -15, 20); this.bt = cl(this.bt, -45, 45);
      // the nose goes no higher than the speed allows and comes back when the aircraft is fast enough again
      const top = p.pos.y - (p.gh ?? 0) < 4 && this.s.power > .5 ? 10 : this.s.power > .5 ? cl(12 + (p.kias - this.vmin - 10) * .35, 3, 20) : 20, goal = Math.min(this.pt, top); this.ef += cl(goal - this.ef, -4 * dt, 3.2 * dt); const e = this.ef - pitch; this.i = cl(this.i + e * .12 * dt, -1, 1);
      const turn = 9.80665 * tan * Math.sin(bank * R) / V; let qd = cl(e * .7 + this.i, -4, 4) * R * Math.cos(bank * R) + turn; const over = p.alpha - ((p.aStall || .22) - .045); if (over > 0) { qd = Math.min(qd, -over * 1.6); this.pt = Math.min(this.pt, pitch + 1); }
      const pd = cl((this.bt - bank) * .9, -13, 13) * R, o = p.demand((pd - rr) * 2.6, (qd - q) * 2.4); P = o.pitch; L = o.roll; Y = cl(ky * .6 + p.beta * 2.2 + (9.80665 * tan / V - yaw) * 1.4);
      const m = cl(c.pitch * D.Cmde * D.de / D.Cmtrim, -.05, .05) * dt; s.trim = cl(s.trim + m);
    } else {
      this.air = false; this.pt = pitch; this.ef = Math.max(pitch, 0); this.bt = 0; this.i = 0; L = kr * .4; P = kp * .15; if (p.kias > 80) P = p.demand(0, ((kp > 0 ? cl((10 - pitch) * 1.2, -1, 3 * kp) : cl((.6 - pitch) * .8, -3, 1)) * R - q) * 2.2).pitch;   // rotation at 3 degrees a second, stopped before the tail touches
      const k = cl(ky + (p.kias < 60 ? kr : 0)); if (k || p.vel.length() < 8) this.hold = null; else if (this.hold === null) this.hold = head + yaw / R * .8; const d = this.hold === null ? 0 : (this.hold - head + 540) % 360 - 180; Y = cl(k + d * .25 - yaw * (k ? .3 : 1.5)); if (s.trim) s.trim -= Math.sign(s.trim) * Math.min(Math.abs(s.trim), dt * .1);
    }
    if (this.tug) { P = L = 0; Y = ky; }
    c.pitch = cl(ease(c.pitch, P, 5)); c.roll = cl(ease(c.roll, L, 6)); c.yaw = cl(ease(c.yaw, Y, fly ? 3 : 1.6)); const b = Math.max(this.has('KeyB', 'Space'), g?.b || 0); c.brakeL = c.brakeR = ease(c.brakeL, b, 12);
  }
  /* Lowest speed for normal flying, 1.2 times the stall speed at the present weight and flaps. */
  get vmin() { const p = this.p, f = p.ctl.flap, w = Math.sqrt(p.mass / 64000); return w * (f < 5 ? 178 : f < 12 ? 146 : f < 18 ? 138 : f < 25 ? 131 : 122); }
  /* While taxiing the thrust goes down by itself near 20 knots. Shift and Ctrl move both thrust levers; they rest for a moment in every detent. Reverse is only reachable on the ground. */
  levers(dt, d) {
    const t = this.s.sw.thr, dir = Math.sign(d), slow = this.taxi && this.p.onGround, top = slow ? cl(TAXI - (this.p.vel.length() - 8) * 3, 3, TAXI) : 45; this.taxiTop = top; if (slow && Math.max(...t) > top) t[0] = t[1] = Math.max(top, Math.max(...t) - dt * 24); if (!dir) { this.rest = 0; return; } if (dir !== this.dir) { this.rest = 0; this.dir = dir; } if (this.rest > 0) { this.rest -= dt; return; }
    const lo = this.p.onGround && !slow ? -20 : 0, a = (t[0] + t[1]) / 2, b = cl(a + d * dt * (slow ? 24 : 48), lo, top); for (const k of [0, 25, 35]) if ((a - k) * (b - k) < 0 || b === k && a !== k) { t[0] = t[1] = k; this.rest = k ? .2 : .45; return; } t[0] = t[1] = b;
  }
}
