/* A320 systems, simplified: electrics, APU, fuel pumps, engine start and spool, flaps, gear, spoilers, autobrake and FCU state. No rendering here, so it also runs in tests. */
import { FT, D, lapse, thrustFrac, tsfc } from './aircraft-data.js';
const ap = (a, b, dt, t) => a + (b - a) * (1 - Math.exp(-dt / t)), go = (a, b, r) => a + Math.max(-r, Math.min(r, b - a)), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const TLA = { REV: -20, REVIDLE: -6, IDLE: 0, CL: 25, FLX: 35, TOGA: 45 }, DETENTS = [-20, -6, 0, 25, 35, 45];
export const detent = a => a < -13 ? 'REV MAX' : a < -1 ? 'REV IDLE' : a < 1 ? 'IDLE' : Math.abs(a - 25) < 1.5 ? 'CL' : Math.abs(a - 35) < 1.5 ? 'FLX/MCT' : a > 43.5 ? 'TOGA' : 'MANUAL';
export const FLAP = { name: ['0', '1', '2', '3', 'FULL'], flap: [0, 10, 15, 20, 35], slat: [0, 18, 22, 22, 27] };
const N1 = [[-20, 70], [-6, 22], [0, 19.4], [25, 84], [35, 88], [45, 92.5]], n1For = a => { for (let i = 1; i < N1.length; i++) if (a <= N1[i][0]) { const [p, q] = N1[i - 1], [r, s] = N1[i]; return q + (s - q) * (a - p) / (r - p); } return 92.5; };
/* The lever angle that belongs to a fan speed, for the thrust gauge on the screen. */
export const angleFor = n1 => { for (let i = 3; i < N1.length; i++) if (n1 <= N1[i][1]) { const [p, q] = N1[i - 1], [r, s] = N1[i]; return Math.max(0, p + (r - p) * (n1 - q) / (s - q)); } return 45; };
const engine = () => ({ n1: 0, n2: 0, egt: 15, ff: 0, oilP: 0, running: false, start: false, rev: 0 });

export class Systems {
  constructor(phys) {
    this.p = phys;
    this.sw = {
      bat1: 0, bat2: 0, apuM: 0, apuS: 0, pump: [0, 0, 0, 0, 0, 0],               // pumps: L1 L2 C1 C2 R1 R2
      master: [0, 0], mode: 1, thr: [0, 0],                                        // mode: 0 CRANK, 1 NORM, 2 IGN/START; thrust lever angles
      flaps: 0, brk: 0, arm: 0, gear: 1, park: 1, abrk: 0, trim: 0,                // brk: speedbrake lever 0..1; abrk: 0 off, 1 LO, 2 MED, 3 MAX
      strobe: 1, bcn: 0, wing: 0, nav: 0, rwy: 0, landL: 0, landR: 0, nose: 0,       // strobe 0 OFF 1 AUTO 2 ON; land 0 RETRACT 1 OFF 2 ON; nose 0 OFF 1 TAXI 2 T.O
      belts: 0, smoke: 1, emer: 1, dim: .7
    };
    this.fcu = { spd: 160, hdg: 340, alt: 3000, vs: 0, ap1: 0, ap2: 0, athr: 0, loc: 0, appr: 0, exped: 0, fd: 1, range: 10 };
    this.e = [engine(), engine()]; this.apu = { n: 0, egt: 15, avail: false }; this.fob = 8500; this.n1Cmd = null; this.volts = 0; this.dc = this.ac = this.on = this.avn = false; this.vsi = 0; this.asi = 0; this.alt = 0; this.flap = 0; this.slat = 0; this.gear = 1; this.spoil = 0; this.rev = 0; this.horn = false; this.flapMoving = false; this.power = 0; this.time = 0; this.decel = false; this.landed = false;
  }
  /* Engines running, ready for take-off. */
  hot() {
    Object.assign(this.sw, { bat1: 1, bat2: 1, apuM: 0, apuS: 0, pump: [1, 1, 1, 1, 1, 1], master: [1, 1], mode: 1, bcn: 1, nav: 1, strobe: 1, landL: 2, landR: 2, nose: 2, rwy: 1, belts: 1, park: 0 });
    for (const e of this.e) Object.assign(e, { n1: 19.4, n2: 58.5, egt: 410, ff: 340, oilP: 45, running: true, start: false }); this.volts = 28; this.dc = this.ac = this.on = this.avn = true;
  }
  step(dt) {
    const s = this.sw, p = this.p, c = p.ctl, ground = p.onGround; this.time += dt;
    // electrics: batteries feed the essential screens; the APU or an engine generator feeds everything
    const gen = this.e.some(e => e.n2 > 55); this.ac = gen || this.apu.avail && !!s.apuM; this.dc = !!(s.bat1 || s.bat2) || this.ac; this.volts = ap(this.volts, this.ac ? 28 : this.dc ? 25.4 : 0, dt, .12); this.on = this.volts > 18; this.avn = this.on && this.ac;
    // APU: MASTER SW opens the flap, START spins it up in about 25 s (the real one needs about a minute)
    const A = this.apu; if (!s.apuM || !this.on) s.apuS = 0; const run = s.apuM && s.apuS; A.n = go(A.n, run ? 100 : 0, dt * (run ? 4 : 7)); A.avail = A.n > 95; A.egt = ap(A.egt, run ? A.n < 60 ? 620 : 390 : 15, dt, run ? 5 : 20);
    // engines
    const bleed = A.avail || this.e.some(e => e.running && e.n2 > 55); this.fuelL = s.pump[0] || s.pump[1] || s.pump[2]; this.fuelR = s.pump[4] || s.pump[5] || s.pump[3];
    this.e.forEach((e, i) => {
      const feed = this.fob > 1 && (e.running || (i ? this.fuelR : this.fuelL)); if (!s.master[i]) { e.running = e.start = false; } else if (!e.running && !e.start && s.mode === 2 && bleed && this.on) e.start = true;
      if (e.start && !e.running) { if (!bleed) e.start = false; e.n2 = go(e.n2, 24, dt * 3.2); if (e.n2 > 20 && feed) { e.running = true; e.light = 1; } } if (e.running && !feed) e.running = false;
      if (e.running) { const w = Math.max(0, this.n1Cmd !== null && s.thr[i] > 20 ? Math.min(n1For(s.thr[i]), this.n1Cmd) : n1For(s.thr[i])), idle = e.n2 > 57; if (e.start && idle && e.n1 > 19) e.start = false; const up = e.n1 < 19 ? 1.6 : Math.min(32, 14 + (e.n1 - 19) * .6); e.n1 = go(e.n1, idle || e.n1 > 19 ? w : 19.4, dt * (w > e.n1 || e.n1 < 19 ? up : 38));   // three times faster than a real engine, so that the player feels what the keys do
        e.n2 = go(e.n2, 58.5 + Math.max(0, e.n1 - 19.4) * .52, dt * (e.n2 < 58 ? 3.4 : 9)); }
      else { e.n1 = ap(e.n1, 0, dt, 7); if (!e.start) e.n2 = ap(e.n2, 0, dt, 8); }
      e.egt = ap(e.egt, e.running ? e.n2 < 50 ? 590 : 410 + (e.n1 - 19.4) * 4.4 : 15, dt, e.running ? 4 : 45); e.ff = ap(e.ff, e.running ? e.n2 < 50 ? 200 : Math.max(340 * Math.sqrt(lapse(p.pos.y, 0)), D.T0 * thrustFrac(e.n1) * lapse(p.pos.y, p.mach || 0) * tsfc(p.mach || 0) * 3600) : 0, dt, .7); e.oilP = ap(e.oilP, e.n2 * .78, dt, 1.2); this.fob = Math.max(0, this.fob - e.ff / 3600 * dt);
      e.rev = go(e.rev, e.running && ground && s.thr[i] < -3 ? 1 : 0, dt * .6);
    });
    this.rev = Math.max(this.e[0].rev, this.e[1].rev); this.running = this.e.some(e => e.running);
    const live = this.e.map((e, i) => e.running && e.n2 > 55 ? cl(s.thr[i] / 45) : 0); this.power = (live[0] + live[1]) / 2; const E = p.eng; E.throttle = this.power; this.e.forEach((e, i) => { E.n1[i] = e.running ? e.n1 : 0; E.rev[i] = e.rev; }); p.fuelKg = this.fob;
    // flaps, slats, gear, spoilers
    const f0 = this.flap; if (this.on) { this.slat = go(this.slat, FLAP.slat[s.flaps], dt * 2.6); this.flap = go(this.flap, FLAP.flap[s.flaps], dt * 2.2); } this.flapMoving = Math.abs(this.flap - f0) > 1e-6; c.flap = this.flap; c.trim = s.trim; c.park = !!s.park;
    if (ground && !s.gear) s.gear = 1; this.gear = go(this.gear, s.gear, dt / 9); this.trans = this.gear > .01 && this.gear < .99; c.gear = this.gear;
    if (!ground) { this.landed = false; this.air = (this.air || 0) + dt; } else { if (this.air > 4) this.landed = true; this.air = 0; } const idle = s.thr[0] < 1 && s.thr[1] < 1; if (s.arm && this.landed && idle) this.gnd = true; if (!idle || !this.landed) this.gnd = false; this.spoil = go(this.spoil, this.gnd ? 1 : s.brk * (ground ? 1 : .55), dt * 1.4); c.spoil = this.spoil;
    this.decel = s.abrk > 0 && this.landed && this.gnd && p.vel.length() > 3; if (c.brakeL > .5 && this.decel) s.abrk = 0;
    // air data
    const ias = Math.max(0, p.kias || 0), a = p.pos.y / FT; this.trend = ap(this.trend || 0, (ias - this.asi) / dt * 10, dt, .9); this.asi = ias; if (this.la === undefined || Math.abs(a - this.la) > 300) this.la = a; this.vsi = ap(this.vsi, (a - this.la) / dt * 60, dt, .9); this.la = this.alt = a; this.horn = !ground && p.kias > 40 && p.alpha > (p.aStall || .22) - .03;
  }
  /* The landing gear lever, for the G key and the cockpit lever. Returns the reason when it must not move. */
  moveGear(down = !this.sw.gear) {
    const p = this.p; if (p.onGround) return 'Təyyarə yerdədir, təkər yığılmır'; if (down && p.pos.y > 25000 * FT) return '25 000 futdan yuxarıda təkər açılmır'; if (down && p.kias > D.Vle) return `Əvvəlcə ${D.Vle} düyündən aşağı yavaşlayın, sonra təkəri açın`; if (!down && p.kias > D.Vlo) return `Əvvəlcə ${D.Vlo} düyündən aşağı yavaşlayın, sonra təkəri yığın`;
    this.sw.gear = down ? 1 : 0; return null;
  }
  get memo() { const s = this.sw, m = []; if (s.belts) m.push('SEAT BELTS'); if (s.smoke) m.push('NO SMOKING'); if (this.gnd || s.brk > .05) m.push('SPEED BRK'); if (s.arm) m.push('GND SPLRS ARMED'); if (s.park) m.push('PARK BRK'); if (s.mode === 2) m.push('IGNITION'); if (this.apu.avail) m.push('APU AVAIL'); if (s.abrk) m.push('AUTO BRK ' + ['', 'LO', 'MED', 'MAX'][s.abrk]); if (s.landL === 2 || s.landR === 2) m.push('LDG LT'); return m; }
}
/* Starts everything by itself in a shortened airline order. */
export function autostart(sys, keepBrake = false) {   // keepBrake: at the stand or on a tug the parking brake is left to the player
  const s = sys.sw, e = sys.e, q = [
    [() => { s.thr = [0, 0]; if (!keepBrake) s.park = 1; }, keepBrake ? 'Qaz 0 %' : 'Əl əyləci çəkilib, qaz 0 %', .8], [() => { s.bat1 = s.bat2 = 1; }, 'BAT 1 və BAT 2', 1.2], [() => { s.nav = 1; }, 'NAV & LOGO işıqları', .8], [() => { s.apuM = 1; }, 'APU MASTER SW', 2.5], [() => { s.apuS = 1; }, 'APU START: APU işə düşür', () => sys.apu.avail], [() => { s.pump = [1, 1, 1, 1, 1, 1]; }, 'Yanacaq nasosları', 1.2], [() => { s.belts = 1; s.bcn = 1; }, 'SEAT BELTS və BEACON', 1.2], [() => { s.mode = 2; }, 'ENG MODE: IGN/START', 1.2],
    [() => { s.master[1] = 1; }, 'ENG 2 MASTER: 2-ci mühərrik işə düşür', () => e[1].running && !e[1].start], [() => { s.master[0] = 1; }, 'ENG 1 MASTER: 1-ci mühərrik işə düşür', () => e[0].running && !e[0].start], [() => { s.mode = 1; }, 'ENG MODE: NORM', .8], [() => { s.apuM = 0; }, 'APU söndürüldü', .8], [() => { s.nose = 1; if (!keepBrake) s.park = 0; }, keepBrake ? 'Mühərriklər hazırdır' : 'Hazırdır: əl əyləci buraxıldı', 0]];
  let i = -1, t = 0; return { text: '', step(dt) { t += dt; const w = i < 0 ? 0 : q[i][2]; if (typeof w === 'function' ? w() : t >= w) { if (++i >= q.length) return true; q[i][0](); this.text = q[i][1]; t = 0; } return t > 90; } };
}
