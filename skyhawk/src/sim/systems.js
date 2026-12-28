/* Electrical, fuel, ignition, vacuum and indication model. No rendering here, so it also runs in tests. */
import { FT, GAL_KG, D } from './aircraft-data.js';
const ap = (a, b, dt, t) => a + (b - a) * (1 - Math.exp(-dt / t));
export class Systems {
  constructor(phys) {
    this.p = phys; this.sw = { bat: 0, alt: 0, avn1: 0, avn2: 0, mag: 0, pump: 0, bcn: 0, land: 0, taxi: 0, nav: 0, strobe: 0, pitot: 0, throttle: 0, mixture: 0, flaps: 0, trim: 0, fuel: 0, park: 1, shutoff: 0, altStatic: 0 };
    this.volts = 0; this.amps = 0; this.charge = 1; this.prime = 0; this.oilT = 60; this.oilP = 0; this.suction = 0; this.gyro = 0; this.tcGyro = 0; this.vsi = 0; this.asi = 0; this.egt = 0; this.ff = 0; this.flap = 0; this.tc = 0; this.horn = false; this.fuelFeed = true; this.hobbs = 0; this.ann = {};
  }
  hot() { Object.assign(this.sw, { bat: 1, alt: 1, avn1: 1, avn2: 1, mag: 3, bcn: 1, nav: 1, strobe: 1, land: 1, mixture: 1, fuel: 0, park: 0 }); this.volts = 28; this.oilT = 170; this.oilP = 60; this.suction = 5; this.gyro = this.tcGyro = 1; this.p.eng.rpm = 750; this.prime = 1; this.fuelFeed = true; }
  step(dt) {
    const s = this.sw, p = this.p, e = p.eng, c = p.ctl;
    // fuel: BOTH, LEFT, RIGHT
    const tanks = s.fuel === 0 ? [0, 1] : s.fuel === 1 ? [0] : [1], live = tanks.filter(i => p.fuel[i] > .05), pump = s.pump && this.volts > 18, ok = live.length > 0 && !s.shutoff;
    if (pump && s.mixture > .3 && ok) this.prime = Math.min(1, this.prime + dt * .5); else if (!e.running) this.prime = Math.max(0, this.prime - dt / 90); if (e.running) this.prime = 1; this.fuelFeed = ok && (this.prime > .3 || this.oilT > 130); if (e.gph && live.length) for (const i of live) p.fuel[i] = Math.max(0, p.fuel[i] - e.gph / 3600 * dt / live.length);
    e.throttle = s.throttle; e.mixture = s.mixture; e.spark = s.mag === 0 ? 0 : s.mag < 3 ? 1 : 2; e.fuel = this.fuelFeed; e.starter = s.mag === 4 && this.volts > 17 && !p.crashed;
    // electrical
    const load = s.bat ? 4 + s.avn1 * 6 + s.avn2 * 5 + s.pump * 5 + s.bcn * 3 + s.land * 8 + s.taxi * 6 + s.nav * 5 + s.strobe * 3 + s.pitot * 10 + (e.starter ? 180 : 0) : 0, gen = s.alt && s.bat && e.rpm > 900 ? 1 : s.alt && s.bat && e.rpm > 550 ? .75 : 0; const bv = 24.6 * (.86 + .14 * this.charge) - (gen ? 0 : load * .022);
    this.volts = ap(this.volts, s.bat && this.charge > .02 ? (gen === 1 ? 28 : gen ? 25.6 : bv) : 0, dt, .12); this.amps = ap(this.amps, !s.bat ? 0 : gen === 1 ? 4 + 30 * (1 - this.charge) : gen ? Math.min(3, 26 - load) : -load, dt, .3); this.charge = Math.max(0, Math.min(1, this.charge + this.amps * dt / 3600 / 25)); const on = this.volts > 16;
    // flaps: electric motor, about 3 seconds for each 10 degrees
    const want = s.flaps * 10, d = want - this.flap; this.flapMoving = on && Math.abs(d) > .05; if (this.flapMoving) this.flap += Math.sign(d) * Math.min(Math.abs(d), 3.4 * dt); c.flap = this.flap; c.trim = s.trim; c.park = !!s.park;
    // engine condition, vacuum and gyros
    this.oilT = ap(this.oilT, e.running ? 165 + 25 * e.throttle : 60, dt, e.running ? 200 : 900); this.oilP = ap(this.oilP, e.rpm < 60 ? 0 : Math.min(82, 22 + e.rpm * .032 + (170 - this.oilT) * .08), dt, 1.6); this.suction = ap(this.suction, Math.min(5.1, e.rpm / 250), dt, 1); this.gyro = ap(this.gyro, Math.min(1, this.suction / 4.2), dt, this.suction > 3 ? 14 : 80); this.tcGyro = ap(this.tcGyro, on ? 1 : 0, dt, 4);
    this.egt = ap(this.egt, e.running ? 40 + 34 * e.throttle + 26 * (1 - Math.min(1, Math.abs(e.mixture - .8) * 2.4)) : 0, dt, 5); this.ff = ap(this.ff, e.gph || 0, dt, .6); if (e.running) this.hobbs += dt / 3600;
    // pitot and static instruments
    const ias = Math.max(0, (p.kias || 0) + (s.altStatic ? 3 : 0)); this.asi = ap(this.asi, ias, dt, .15); const alt = p.pos.y / FT; if (this.la === undefined || Math.abs(alt - this.la) > 300) this.la = alt; this.vsi = ap(this.vsi, (alt - this.la) / dt * 60, dt, 2.2); this.la = alt; this.alt = alt + (s.altStatic ? 30 : 0);
    this.tc = ap(this.tc, (-p.w.y * 57.3 * 6.7 - p.w.z * 57.3 * .35) * this.tcGyro, dt, .35); const stallA = D.aStall - .085 - this.flap * .0007; this.horn = !p.onGround && p.kias > 25 && p.alpha > stallA || (p.onGround && p.kias > 38 && p.alpha > stallA);
    this.on = on; this.avn = on && s.avn1; const low = i => p.fuel[i] < 5; this.ann = on ? { fuelL: low(0), fuelR: low(1), oil: this.oilP < 20, vacL: this.suction < 3, vacR: this.suction < 3, volts: this.volts < 24.5 } : {};
  }
}
/* Runs the handbook starting order by itself, one switch at a time. */
export function autostart(sys) {
  const s = sys.sw, q = [[.4, () => { s.fuel = 0; s.shutoff = 0; s.park = 1; }, 'Yanacaq seçicisi: BOTH'], [.7, () => s.bat = 1, 'MASTER BAT'], [.4, () => s.alt = 1, 'MASTER ALT'], [.6, () => s.bcn = 1, 'BCN işığı'], [.6, () => s.throttle = .08, 'Qaz: təxminən 0,6 sm açıq'], [.6, () => s.mixture = 1, 'Qarışıq: zəngin'], [.5, () => s.pump = 1, 'FUEL PUMP: yanacaq doldurulur'], [2.2, () => s.pump = 0, 'FUEL PUMP: söndürüldü'], [.5, () => s.mag = 1, 'Açar: R'], [.2, () => s.mag = 2, 'Açar: L'], [.2, () => s.mag = 3, 'Açar: BOTH'], [.4, () => s.mag = 4, 'START: mühərrik fırlanır']];
  let t = 0, i = 0, wait = 0; return { text: '', step(dt) { t += dt; if (i < q.length) { if (t > q[i][0]) { q[i][1](); this.text = q[i][2]; i++; t = 0; } return false; } if (sys.p.eng.rpm > 520 || (wait += dt) > 9) { s.mag = 3; if (i === q.length) { this.text = sys.p.eng.rpm > 520 ? 'Mühərrik işləyir' : 'Mühərrik işə düşmədi'; i++; t = 0; } if (t > 1.2 && i === q.length + 1) { s.avn1 = s.avn2 = s.nav = s.strobe = 1; s.park = 0; this.text = 'Avionika açıldı, əl əyləci buraxıldı'; return true; } } return false; } };
}
