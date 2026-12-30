/* Six degree of freedom flight model with landing gear. Body frame matches the 3D model: x right, y up, z aft. World: x east, y up, z south. */
import { Vector3 as V3, Quaternion } from 'three';
import { D, KT, isa, casOf, interp, lapse, thrustFrac } from './aircraft-data.js';

const R = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, tab = (t, f) => interp(f, D.flap, t);
const v = new V3(), a = new V3(), F = new V3(), M = new V3(), t1 = new V3(), t2 = new V3(), n = new V3(), fw = new V3(), sd = new V3(), qd = new Quaternion(), qi = new Quaternion(), p0 = new V3(), q0 = new Quaternion();
export class Physics {
  constructor(ground) {
    this.ground = ground;                                   // (x, z) => height
    this.pos = new V3(); this.vel = new V3(); this.q = new Quaternion(); this.w = new V3(); this.wind = new V3();
    this.ctl = { pitch: 0, roll: 0, yaw: 0, trim: 0, flap: 0, gear: 1, spoil: 0, brakeL: 0, brakeR: 0, park: false };   // pilot inputs -1..1, flap in degrees (actual), gear and spoilers 0..1
    this.eng = { n1: [0, 0], rev: [0, 0], throttle: 0 };   // fan speeds in percent and reverser positions, set by the systems
    this.fuelKg = 8500; this.payload = D.pax * D.paxKg; this.crashed = null; this.onGround = false; this.alpha = 0; this.adot = 0; this.beta = 0; this.g = 1; this.touch = null; this.hit = null; this.mach = 0; this.base = { cm: 0, cl: 0, qS: 1 };
  }
  get mass() { return D.emptyKg + this.payload + this.fuelKg; }
  place(x, z, hdg, agl = null, speed = 0) {
    const h = this.ground(x, z); this.q.setFromAxisAngle(t1.set(0, 1, 0), -hdg * R); if (agl === null) this.q.multiply(qd.setFromAxisAngle(t1.set(1, 0, 0), .012));
    const cg = 1.327 + D.cg[1] + .006; this.pos.set(x, h + (agl ?? cg), z); this.vel.set(Math.sin(hdg * R) * speed, 0, -Math.cos(hdg * R) * speed); this.w.set(0, 0, 0); this.kcas = this.kias = casOf(speed, this.pos.y) / KT; this.ktas = speed / KT; this.mach = speed / isa(this.pos.y).a; this.stall = 0; this.thrust = 0; this.crashed = null; this.adot = 0; this.alpha = 0; this.onGround = agl === null; this.still = 0;
  }
  /* Newtons from engine i. The reversers turn about a quarter of the thrust round. */
  push(i, h) { const e = this.eng, r = e.rev[i]; return D.T0 * thrustFrac(e.n1[i]) * lapse(h, this.mach) * (1 - 1.3 * r); }
  /* Control positions that give the wanted roll and pitch acceleration (rad/s2) at the present speed. This is how fly-by-wire feels the same at 140 and 300 knots. */
  demand(roll, pitch) { const b = this.base, q = Math.max(b.qS, 60000); return { roll: clamp((roll * D.I[0] / (q * D.b) - b.cl) / (D.Clda * D.da), -1, 1), pitch: clamp((pitch * D.I[2] / (q * D.c) - b.cm) / (D.Cmde * D.de), -1, 1) }; }
  step(dt) {
    if (this.crashed) return; if (this.still > .5) { p0.copy(this.pos); q0.copy(this.q); } const c = this.ctl, m = this.mass, f = c.flap, atm = isa(this.pos.y), rho = atm.rho; qi.copy(this.q).conjugate(); this.gh = this.ground(this.pos.x, this.pos.z);
    a.copy(this.vel).sub(this.wind).applyQuaternion(qi); const u = -a.z, V = a.length(), al = Math.atan2(-a.y, Math.max(u, .5)), be = V > 1 ? Math.asin(clamp(a.x / V, -1, 1)) : 0, qS = .5 * rho * V * V * D.S; const Ma = this.mach = V / atm.a;
    const T1 = this.push(0, this.pos.y), T2 = this.push(1, this.pos.y); this.thrust = T1 + T2;
    const p = -this.w.z, q = this.w.x, r = -this.w.y, v2 = 2 * Math.max(V, 30), ph = p * D.b / v2, qh = q * D.c / v2, rh = r * D.b / v2;
    this.adot += (((al - this.alpha) / dt) * .1 - this.adot) * Math.min(1, dt * 20); const ad = clamp(this.adot, -1, 1) * D.c / v2; this.alpha = al; this.beta = be;
    const de = clamp(c.pitch, -1, 1) * D.de, da = c.roll * D.da, dr = c.yaw * D.dr, sp = c.spoil;
    // lift with a smooth break at the stall
    const as = this.aStall = tab(D.as, f), s = 1 / (1 + Math.exp(-D.stallK * (Math.abs(al) - as))), CLl = D.CL0 + D.CLa * al / Math.sqrt(1 - Math.min(.64 * Ma * Ma, .6)) + tab(D.dCLf, f), CLp = 1.7 * Math.sign(al) * Math.sin(al) ** 2 * Math.cos(al) + .55 * Math.sign(al) * Math.cos(al);
    this.stall = s; const hb = clamp((this.pos.y + 2.5 - this.gh) / D.b, .05, 3), ge = (16 * hb) ** 2 / (1 + (16 * hb) ** 2);        // ground effect on induced drag
    const CL = (CLl * (1 - s) + CLp * s) * (this.onGround ? 1 - .75 * sp : 1) - (this.onGround ? 0 : D.CLspoil * sp) + D.CLq * qh, wave = Ma > .72 ? 20 * (Ma - .72) ** 4 : 0;   // compressibility drag
    const CD = this.CD = D.CD0 + wave + tab(D.dCDf, f) + D.CDgear * c.gear + D.CDspoil * sp + D.k * CL * CL * ge + s * 1.1 * Math.sin(al) ** 2 + D.CDb * be * be; this.CL = CL;
    const L = qS * (CL - D.CLde * de * .2), Dg = qS * CD, ca = Math.cos(al), sa = Math.sin(al), CY = D.CYb * be - D.CYdr * dr;
    F.set(qS * CY, L * ca + Dg * sa, Dg * ca - L * sa - this.thrust);
    // moments: everything except the elevator and the ailerons is kept for demand()
    const B = this.base; B.qS = qS; B.cm = D.Cm0 + D.Cma * al + tab(D.dCmf, f) + D.Cmq * qh + D.Cmad * ad + D.Cmtrim * c.trim - .6 * s * Math.max(0, al) + (this.thrust * .9 - (this.onGround ? m * 9.80665 * this.g0 * .83 : 0)) / Math.max(qS * D.c, 1);
    B.cl = D.Clb * be + D.Clp * ph + D.Clr * rh + D.Cldr * dr + s * clamp(be * .8 + .003, -.03, .03);
    const Mp = qS * D.c * (D.Cm0 + D.Cma * al + tab(D.dCmf, f) + D.Cmq * qh + D.Cmad * ad + D.Cmtrim * c.trim - .6 * s * Math.max(0, al) + D.Cmde * de) + this.thrust * .9, Mr = qS * D.b * (B.cl + D.Clda * da * (1 - .6 * s));
    const My = qS * D.b * (D.Cnb * be + D.Cnp * ph + D.Cnr * rh + D.Cndr * dr) + (T1 - T2) * D.arm;
    M.set(Mp, -My, -Mr);
    this.g = F.y / (m * 9.80665); this.g0 = clamp(1 - this.g, 0, 1); F.applyQuaternion(this.q); F.y -= m * 9.80665;
    this.gearForces(dt, m); this.gForce = this.g;
    this.vel.addScaledVector(F, dt / m); this.pos.addScaledVector(this.vel, dt);
    const [Ir, Iy, Ip] = D.I, w = this.w; w.x += (M.x - (Ir - Iy) * w.y * w.z * -1 * -1) / Ip * dt; w.y += (M.y - (Ip - Ir) * w.z * w.x) / Iy * dt; w.z += (M.z - (Iy - Ip) * w.x * w.y) / Ir * dt; w.clampLength(0, 2);
    const ang = w.length() * dt; if (ang > 1e-9) this.q.multiply(qd.setFromAxisAngle(t1.copy(w).normalize(), ang)).normalize();
    // standing on its brakes: static friction holds the aircraft completely still, so gusts and rounding do not rock it
    const held = this.onGround && (c.park || c.brakeL > .5) && this.eng.throttle < .3 && !this.towed && this.vel.length() < .06 && w.length() < .012; if (this.still > .5 && held) { this.pos.copy(p0); this.q.copy(q0); this.vel.set(0, 0, 0); w.set(0, 0, 0); } this.still = held ? this.still + dt : 0;
    this.kcas = this.kias = casOf(V, this.pos.y) / KT; this.ktas = V / KT; if (this.kias > D.Vmo * 1.2) this.crashed = 'overspeed';
  }
  gearForces(dt, m) {
    const c = this.ctl; this.onGround = false; this.wheelLoad = 0;
    if (this.pos.y - this.gh > 12) { this.touchArmed = true; return; }
    fw.set(0, 0, -1).applyQuaternion(this.q); fw.y = 0; fw.normalize();
    if (c.gear > .98) for (const g of D.gear) {
      t1.set(g.p[0] - D.cg[0], g.p[1] - D.cg[1], g.p[2] - D.cg[2]).applyQuaternion(this.q); const x = this.pos.x + t1.x, z = this.pos.z + t1.z, h = this.ground(x, z), d = h - (this.pos.y + t1.y); if (d <= 0) continue;
      t2.copy(this.w).applyQuaternion(this.q).cross(t1).add(this.vel); const N = Math.max(0, Math.min(d, .6) * g.k + clamp(-t2.y, -3, 6) * g.c); this.wheelLoad += N; this.onGround = true;
      if (this.vel.y < -4.2) this.crashed = 'hard';
      if (this.touchArmed && g.brake) { this.touch = { vs: -this.vel.y / .00508, x, z, kias: this.kias, pitch: this.pitch }; this.touchArmed = false; if (this.vel.y < -4.2) this.crashed = 'hard'; }
      const sa = g.steer ? c.yaw * Math.min(.9, 12.64 * 1.6 / Math.max(1, this.vel.lengthSq())) : 0, cs = Math.cos(sa), sn = Math.sin(sa); n.set(fw.x * cs - fw.z * sn, 0, fw.z * cs + fw.x * sn); sd.set(-n.z, 0, n.x);
      const vl = t2.dot(n), vs = t2.dot(sd), hold = m * .33 / dt * .35, br = g.brake ? Math.max(c.park ? 1 : 0, g.p[0] < 0 ? c.brakeL : c.brakeR) : 0, sf = this.soft?.(x, z) ? 3 : 1;
      const lon = -clamp(vl * hold, -1, 1) * 0 - Math.sign(vl) * Math.min(Math.abs(vl) * hold, N * (.018 * sf + .36 * br)), lat = -Math.sign(vs) * Math.min(Math.abs(vs) * hold * .6, N * .75);
      v.copy(n).multiplyScalar(lon).addScaledVector(sd, lat); v.y = N; F.add(v); a.crossVectors(t1, v).applyQuaternion(qi); M.add(a);
    }
    const low = h => { t1.set(h[0], h[1] - D.cg[1], h[2] - D.cg[2]).applyQuaternion(this.q).add(this.pos); return this.ground(t1.x, t1.z) - t1.y; };
    const t = low(D.tail); if (t > 0 && c.gear > .98) { this.scrape = this.vel.length() > 1; M.x -= Math.min(t, .5) * 6e6 + Math.max(0, this.w.x) * 4e6; }
    for (const h of D.hard) if (low(h) > 0) this.crashed = c.gear > .98 ? 'terrain' : 'belly';
  }
  get pitch() { t1.set(0, 0, -1).applyQuaternion(this.q); return Math.asin(clamp(t1.y, -1, 1)) / R; }
  get heading() { t1.set(0, 0, -1).applyQuaternion(this.q); return (Math.atan2(t1.x, -t1.z) / R + 360) % 360; }
  get bank() { t1.set(1, 0, 0).applyQuaternion(this.q); t2.set(0, 1, 0).applyQuaternion(this.q); return Math.atan2(-t1.y, t2.y) / R; }
  get slip() { return clamp(-this.beta * 3.2, -1, 1); }
}
