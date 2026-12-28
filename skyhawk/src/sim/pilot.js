/* Turns keys or a gamepad into control movements. With "assist" on, releasing the keys holds attitude, and the ball is kept centred. */
const cl = (v, a = -1, b = 1) => v < a ? a : v > b ? b : v;
export class Pilot {
  constructor(phys, sys) { this.p = phys; this.s = sys; this.keys = new Set(); this.assist = true; this.pad = null; this.reset(); }
  reset() { this.pt = this.p.pitch; this.bt = this.p.bank; this.i = 0; this.air = !this.p.onGround; this.ef = undefined; }
  has(...k) { return k.some(q => this.keys.has(q)) ? 1 : 0; }
  step(dt) {
    const p = this.p, s = this.s.sw, c = p.ctl, g = this.pad, kp = this.has('KeyS', 'ArrowDown') - this.has('KeyW', 'ArrowUp'), kr = this.has('KeyD', 'ArrowRight') - this.has('KeyA', 'ArrowLeft'), ky = this.has('KeyE') - this.has('KeyQ');
    const ease = (v, t, r) => v + cl(t - v, -r * dt, r * dt); let P, R, Y;
    this.levers(dt, this.has('ShiftLeft', 'ShiftRight', 'PageUp') - this.has('ControlLeft', 'ControlRight', 'PageDown', 'KeyZ') + (g ? (g.up || 0) - (g.down || 0) : 0)); s.trim = cl(s.trim + (this.has('KeyG') - this.has('KeyT')) * dt * .22);
    const useKeys = kp || kr || ky || !g || (Math.abs(g.x) + Math.abs(g.y) + Math.abs(g.r) < .02), pitch = p.pitch, bank = p.bank, q = p.w.x * 57.3, rr = -p.w.z * 57.3, air = !p.onGround;
    if (!this.assist || !useKeys) { P = useKeys ? kp * .75 : g.y; R = useKeys ? kr * .8 : g.x; Y = useKeys ? ky : g.r; this.pt = pitch; this.bt = bank; this.i = 0; this.air = false; }
    else if (air) {
      if (!this.air) { this.pt = Math.max(pitch, -6); this.bt = bank; this.i = cl(c.pitch, -.1, .22); this.air = true; }
      if (kp) this.pt = cl(this.pt + kp * 7 * dt, pitch - 5, pitch + 5); this.pt = cl(this.pt, -25, 22); if (kr) this.bt = cl(this.bt + kr * 34 * dt, bank - 22, bank + 22); else if (Math.abs(this.bt) < 5) this.bt *= Math.exp(-dt * 2); this.bt = cl(this.bt, -50, 50);
      if (this.kp && !kp) this.pt = pitch + q * .35; if (this.kr && !kr) this.bt = cl(bank + rr * .7, -50, 50); this.kp = kp; this.kr = kr;
      // at climb power the nose is kept low enough for a safe speed, then returns to the angle the player asked for
      const goal = this.s.power > .5 ? Math.min(this.pt, cl(9 + (p.kias - 68) * .7, 2, 22)) : this.pt; this.ef = this.ef === undefined || kp ? Math.min(goal, this.pt) : this.ef + cl(goal - this.ef, -9 * dt, 4 * dt); const e = this.ef - pitch; this.i = cl(this.i + e * .11 * dt, -.9, .9); const back = Math.max(0, 1 / Math.cos(bank / 57.3) - 1) * .5; P = cl(e * .062 + this.i - q * .018 + back); R = cl((this.bt - bank) * .034 - rr * .011); Y = cl(ky + p.beta * 3.5 + p.w.y * .5);
      if (!kp) { const m = cl(this.i, -.05, .05) * dt * .9; s.trim = cl(s.trim - m * -.55); this.i -= m; }
    } else { P = kp * .55 + (p.kias > 25 && !kp ? .06 : 0); R = kr * .5; Y = cl((ky || kr) * cl(1.2 - p.kias / 55, .28, 1) + p.w.y * 1.1 * Math.min(1, p.kias / 25)); this.pt = pitch; this.bt = 0; this.i = c.pitch; this.air = false; }
    const rate = this.assist && useKeys && air ? 7 : 3.2; c.pitch = cl(ease(c.pitch, P, rate)); c.roll = cl(ease(c.roll, R, rate)); c.yaw = cl(ease(c.yaw, Y, 3.5)); const b = Math.max(this.has('KeyB', 'Space'), g?.b || 0); c.brakeL = c.brakeR = ease(c.brakeL, b, 4);
  }
  /* Shift and Ctrl move both thrust levers; they rest for a moment in every detent. Reverse is only reachable on the ground. */
  levers(dt, d) {
    const t = this.s.sw.thr, dir = Math.sign(d); if (!dir) { this.rest = 0; return; } if (dir !== this.dir) { this.rest = 0; this.dir = dir; } if (this.rest > 0) { this.rest -= dt; return; }
    const lo = this.p.onGround ? -20 : 0, a = (t[0] + t[1]) / 2, b = cl(a + d * dt * 22, lo, 45); for (const k of [0, 25, 35]) if ((a - k) * (b - k) < 0 || b === k && a !== k) { t[0] = t[1] = k; this.rest = k ? .3 : .7; return; } t[0] = t[1] = b;
  }
}
