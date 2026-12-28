/* Six degree of freedom flight model with landing gear. Body frame matches the 3D model: x right, y up, z aft. World: x east, y up, z south. */
import { Vector3 as V3, Quaternion } from 'three';
import { D, KT, isa, kias, LB, GAL_KG } from './aircraft-data.js';

const R = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, tab = (t, f) => { const i = Math.min(2, Math.floor(f / 10)), u = f / 10 - i; return t[i] + (t[i + 1] - t[i]) * u; };
const v = new V3(), a = new V3(), F = new V3(), M = new V3(), t1 = new V3(), t2 = new V3(), n = new V3(), fw = new V3(), sd = new V3(), qd = new Quaternion(), qi = new Quaternion();
export class Physics {
  constructor(ground) {
    this.ground = ground;                                   // (x, z) => height
    this.pos = new V3(); this.vel = new V3(); this.q = new Quaternion(); this.w = new V3(); this.wind = new V3();
    this.ctl = { pitch: 0, roll: 0, yaw: 0, trim: 0, flap: 0, brakeL: 0, brakeR: 0, park: false };   // pilot inputs -1..1, flap in degrees (actual)
    this.eng = { rpm: 0, throttle: 0, mixture: 1, spark: 0, fuel: true, starter: false, running: false, power: 0 };
    this.fuel = [20, 20]; this.payload = 170 * LB; this.crashed = null; this.onGround = false; this.alpha = 0; this.adot = 0; this.beta = 0; this.g = 1; this.touch = null; this.hit = null;
  }
  get mass() { return D.emptyKg + this.payload + (this.fuel[0] + this.fuel[1]) * GAL_KG; }
  place(x, z, hdg, agl = null, speed = 0) {
    const h = this.ground(x, z); this.q.setFromAxisAngle(t1.set(0, 1, 0), -hdg * R); if (agl === null) this.q.multiply(qd.setFromAxisAngle(t1.set(1, 0, 0), .012));
    const cg = 1.327 + D.cg[1] + .006; this.pos.set(x, h + (agl ?? cg), z); this.vel.set(Math.sin(hdg * R) * speed, 0, -Math.cos(hdg * R) * speed); this.w.set(0, 0, 0); this.kcas = speed / KT; this.kias = kias(this.kcas, this.ctl.flap); this.ktas = this.kcas; this.stall = 0; this.thrust = 0; this.propTorque = 0; this.crashed = null; this.adot = 0; this.alpha = 0; this.onGround = agl === null;
  }
  engine(dt, V, rho) {
    const e = this.eng, rps = Math.max(e.rpm / 60, .01), J = V / (Math.max(rps, 3) * D.prop), sig = rho / 1.225;
    const phi = e.mixture * 1.22 / Math.pow(sig, .9), mix = phi < .5 ? 0 : clamp(1 - 1.35 * (phi - 1.08) ** 2, 0, 1);
    const fire = e.spark > 0 && e.fuel && mix > 0 && e.rpm > 220; e.running = fire && e.rpm > 420;
    const map = .105 + .895 * Math.pow(e.throttle, .85), idle = Math.max(0, (640 - e.rpm) * .00045);                        // manifold pressure fraction and idle governor (bypass air)
    let tq = fire ? D.torque * (map + idle) * (sig * 1.06 - .06) * mix * (e.spark > 1 ? 1 : .955) : 0; const fr = D.friction * (.55 + e.rpm / 2700 * .9) * Math.min(1, e.rpm / 40);
    e.power = Math.max(0, tq - fr) * e.rpm * .10472 / 745.7; tq -= fr; if (e.starter) tq += clamp(150 * (1 - e.rpm / 290), 0, 150);
    const cp = j => .059 + .0085 * j - .0405 * j * j, CP = J < 1.15 ? cp(J) : Math.max(-.045, cp(1.15) - .12 * (J - 1.15)), CT = Math.max(-.105, .098 + .022 * J - .122 * J * J), dyn = rho * rps * rps * D.prop ** 4;
    const pq = CP * rho * rps * rps * D.prop ** 5 / 6.28319; e.rpm = Math.max(0, e.rpm + (tq - pq) / D.je * dt * 9.5493); if (!fire && !e.starter && e.rpm < 180) e.rpm = Math.max(0, e.rpm - 160 * dt);
    this.thrust = e.rpm < 200 ? -.5 * rho * V * V * .16 : CT * dyn; this.propTorque = pq;
    const bhp = e.power; e.gph = fire ? Math.max(1.1, bhp * .0705 * clamp(phi / 1.08, .72, 1.25) + .7) : 0;                  // POH cruise: 64 % = 9.0 GPH leaned
  }
  step(dt) {
    if (this.crashed) return; const c = this.ctl, m = this.mass, f = c.flap, atm = isa(this.pos.y), rho = atm.rho; qi.copy(this.q).conjugate(); this.gh = this.ground(this.pos.x, this.pos.z);
    a.copy(this.vel).sub(this.wind).applyQuaternion(qi); const u = -a.z, V = a.length(), al = Math.atan2(-a.y, Math.max(u, .5)), be = V > 1 ? Math.asin(clamp(a.x / V, -1, 1)) : 0, qS = .5 * rho * V * V * D.S;
    this.engine(dt, Math.max(0, u), rho);
    const p = -this.w.z, q = this.w.x, r = -this.w.y, v2 = 2 * Math.max(V, 12), ph = p * D.b / v2, qh = q * D.c / v2, rh = r * D.b / v2;
    this.adot += (((al - this.alpha) / dt) * .1 - this.adot) * Math.min(1, dt * 20); const ad = clamp(this.adot, -2, 2) * D.c / v2; this.alpha = al; this.beta = be;
    const wash = qS + Math.max(0, this.thrust) * D.S / 2.92 * .55;                                                      // propeller slipstream over the tail
    const st = clamp(c.pitch + 0, -1, 1), de = (st > 0 ? st * D.de[0] : -st * D.de[1]) * R * .82 - c.trim * 9 * R, da = c.roll * D.da * R, dr = c.yaw * D.dr * R;
    // lift with a smooth break at the stall
    const as = D.aStall + tab(D.dAsf, f), s = 1 / (1 + Math.exp(-D.stallK * (Math.abs(al) - as))), CLl = D.CL0 + D.CLa * al + tab(D.dCLf, f), CLp = 1.7 * Math.sign(al) * Math.sin(al) ** 2 * Math.cos(al) + .35 * Math.sign(al) * Math.cos(al);
    this.stall = s; const hb = clamp((this.pos.y + .75 - this.gh) / D.b, .05, 3), ge = (16 * hb) ** 2 / (1 + (16 * hb) ** 2);                           // ground effect on induced drag
    const CL = CLl * (1 - s) + CLp * s + D.CLq * qh, CD = D.CD0 + tab(D.dCDf, f) + D.k * CL * CL * ge + s * 1.1 * Math.sin(al) ** 2 + D.CDb * be * be * 2;
    const L = qS * CL + wash * D.CLde * de * .6, Dg = qS * CD, ca = Math.cos(al), sa = Math.sin(al), CY = D.CYb * be;
    F.set(qS * CY + wash * D.CYdr * -dr * -1 * .8, L * ca + Dg * sa, Dg * ca - L * sa - this.thrust);
    const damp = 1 - .6 * s;
    const Mp = (qS * (D.Cm0 + D.Cma * al + tab(D.dCmf, f) + (D.Cmq * qh + D.Cmad * ad) - .55 * s * Math.max(0, al)) + wash * D.Cmde * de) * D.c;
    const drop = s * clamp(be * 1.4 + ph * 2 + .004, -.06, .06);
    const Mr = (qS * (D.Clb * be + D.Clp * ph * damp * (1 - .9 * s) + D.Clr * rh + D.Clda * da * damp + drop) + wash * D.Cldr * dr) * D.b + this.propTorque * -.55;
    const My = (qS * (D.Cnb * be + D.Cnp * ph + D.Cnr * rh + D.Cnda * da) - wash * D.Cndr * dr) * D.b - Math.max(0, this.thrust) * (.018 + .22 * Math.max(0, al)) * clamp(1 - V / 90, 0, 1);
    M.set(Mp, -My, -Mr);
    this.g = F.y / (m * 9.80665); F.applyQuaternion(this.q); F.y -= m * 9.80665;
    this.gearForces(dt, m); this.gForce = this.g;
    this.vel.addScaledVector(F, dt / m); this.pos.addScaledVector(this.vel, dt);
    const [Ir, Iy, Ip] = D.I, w = this.w; w.x += (M.x - (Ir - Iy) * w.y * w.z * -1 * -1) / Ip * dt; w.y += (M.y - (Ip - Ir) * w.z * w.x) / Iy * dt; w.z += (M.z - (Iy - Ip) * w.x * w.y) / Ir * dt; w.clampLength(0, 5);
    const ang = w.length() * dt; if (ang > 1e-9) this.q.multiply(qd.setFromAxisAngle(t1.copy(w).normalize(), ang)).normalize();
    const kc = Math.sqrt(2 * (.5 * rho * V * V) / 1.225) / KT; this.kcas = kc; this.kias = kias(kc, f); this.ktas = V / KT; if (this.kias > D.Vne * 1.22) this.crashed = 'overspeed';
  }
  gearForces(dt, m) {
    const c = this.ctl; this.onGround = false; this.wheelLoad = 0;
    if (this.pos.y - this.gh > 12) { this.touchArmed = true; return; }
    fw.set(0, 0, -1).applyQuaternion(this.q); fw.y = 0; fw.normalize();
    for (const g of D.gear) {
      t1.set(g.p[0] - D.cg[0], g.p[1] - D.cg[1], g.p[2] - D.cg[2]).applyQuaternion(this.q); const x = this.pos.x + t1.x, z = this.pos.z + t1.z, h = this.ground(x, z), d = h - (this.pos.y + t1.y); if (d <= 0) continue;
      t2.copy(this.w).applyQuaternion(this.q).cross(t1).add(this.vel); const N = Math.max(0, Math.min(d, .4) * g.k + clamp(-t2.y, -3, 6) * g.c); this.wheelLoad += N; this.onGround = true;
      if (this.vel.y < -4.2) this.crashed = 'hard';
      if (this.touchArmed && g.brake) { this.touch = { vs: -this.vel.y / .00508, x, z, kias: this.kias, pitch: this.pitch }; this.touchArmed = false; if (this.vel.y < -4.2) this.crashed = 'hard'; }
      const sa = g.steer ? c.yaw * (12 + 0) * R * clamp(1 - Math.abs(this.kias || 0) / 140, .25, 1) : 0, cs = Math.cos(sa), sn = Math.sin(sa); n.set(fw.x * cs - fw.z * sn, 0, fw.z * cs + fw.x * sn); sd.set(-n.z, 0, n.x);
      const vl = t2.dot(n), vs = t2.dot(sd), hold = m * .33 / dt * .35, br = g.brake ? Math.max(c.park ? 1 : 0, g.p[0] < 0 ? c.brakeL : c.brakeR) : 0, sf = this.soft?.(x, z) ? 3 : 1;
      const lon = -clamp(vl * hold, -1, 1) * 0 - Math.sign(vl) * Math.min(Math.abs(vl) * hold, N * (.018 * sf + .36 * br)), lat = -Math.sign(vs) * Math.min(Math.abs(vs) * hold * .6, N * .75);
      v.copy(n).multiplyScalar(lon).addScaledVector(sd, lat); v.y = N; F.add(v); a.crossVectors(t1, v).applyQuaternion(qi); M.add(a);
    }
    for (const h of D.hard) { t1.set(h[0], h[1] - D.cg[1], h[2] - D.cg[2]).applyQuaternion(this.q).add(this.pos); if (t1.y < this.ground(t1.x, t1.z)) { if (h[2] > 4 && h[1] < 0) { if (this.vel.length() > 1) this.scrape = true; this.w.x -= .02; } else { this.crashed = 'terrain'; } } }
  }
  get pitch() { t1.set(0, 0, -1).applyQuaternion(this.q); return Math.asin(clamp(t1.y, -1, 1)) / R; }
  get heading() { t1.set(0, 0, -1).applyQuaternion(this.q); return (Math.atan2(t1.x, -t1.z) / R + 360) % 360; }
  get bank() { t1.set(1, 0, 0).applyQuaternion(this.q); t2.set(0, 1, 0).applyQuaternion(this.q); return Math.atan2(-t1.y, t2.y) / R; }
  get slip() { return clamp(-this.beta * 3.2, -1, 1); }
}
