/* The flight between Baku and Sabiha Gokcen, both ways: points, planned heights and speeds, and what the player should do next. No rendering, so it also runs in tests.
   All directions given to the player are true directions; distances are along the great circle and then along the remaining legs. */
import { FT, KT, casOf, interp, isa, tasOf } from '../sim/aircraft-data.js';
import { Score } from './score.js';
import { bearing, distance, mapOf, offset, toLL, toXZ, trueOf, wrap } from './geo.js';
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), TAN3 = Math.tan(3 * Math.PI / 180);
/* Runway 06R at Sabiha Gokcen, from the AIP (docs/gyd-saw/data/aip-ltfj.json) */
export const SAW = { name: 'Sabiha Gökçen (SAW)', short: 'Sabiha Gökçen', code: 'SAW', city: 'İstanbul', to: 'İstanbula', from: 'İstanbuldan', zone: 3, side: 1, id: '06R', a: [40.8848472, 29.3025917], b: [40.8987611, 29.3403833], elev: 82.2 };
SAW.course = bearing(SAW.a, SAW.b);
/* Runway 34 in Baku, from the game's own map (public/world/ubbb.json). side: where the base leg lies, 1 right, -1 left of the final. */
export const GYD = { name: 'Heydər Əliyev (GYD)', short: 'Heydər Əliyev', code: 'GYD', city: 'Bakı', to: 'Bakıya', from: 'Bakıdan', zone: 4, side: -1, id: '34', a: toLL(2498, 2170.4), b: toLL(1566.6, -1725.7), elev: -7 };
GYD.course = bearing(GYD.a, GYD.b);
export const CRUISE = 38000, STEPS_UP = [3000, 10000, 24000, CRUISE], STEPS_DOWN = [24000, 10000, 4300], FINAL = 28000;
export const STAGES = ['Qalxma', 'Yüksəlmə', 'Uçuş', 'Enişə hazırlıq', 'Eniş'];
/* Height gained by distance flown, from the climb in test/performance.mjs: metres along the route -> metres */
const CX = [0, 1600, 6000, 24000, 84000, 216000], CY = [0, 0, 380, 3048, 7315, CRUISE * FT];
const FLOW = [4880, 2192, 508, 1500];                                              // kg per hour
const AFTER = 40000, SLOPE = .049;                                                  // level part before the final, slope of the main descent
export const speedAt = ft => ft < 1500 ? 170 : ft < 3000 ? 210 : ft < 10000 ? 250 : Math.min(290, casOf(.78 * isa(ft * FT).a, ft * FT) / KT);
export class Route {
  constructor(runway, to = SAW, from = GYD) {   // runway: { ax, az, hdg, dx, dz } in map metres, or null for the usual runway of the airport
    this.to = to; this.from = from; const ll = d => runway ? toLL(runway.ax + runway.dx * d, runway.az + runway.dz * d) : offset(from.a, from.course, d), start = ll(90), c = to.course, w = c + 90 * to.side, final = offset(to.a, c + 180, FINAL), base = offset(offset(to.a, c + 180, FINAL + 2000), w, 10000), entry = to.side > 0 ? offset(offset(to.a, c, 12000), w, 10000) : offset(base, w, 25000), out = ll(13500);
    const legs = [[out, 'Düz qalxış']], brg = bearing(out, entry), far = distance(out, entry); for (const [d, n] of [[24000, 'Marşruta çıxış'], [90000, '24 000 fut'], [222000, 'Kruiz başlanğıcı'], [far / 2, 'Yolun yarısı']]) legs.push([offset(out, brg, d), n]);
    const down = this.tod = AFTER + (CRUISE * FT - 4300 * FT) / SLOPE; legs.push([offset(out, brg, far + distance(entry, base) + distance(base, final) + FINAL - down), 'Enmənin başlanğıcı'], [entry, 'Yaxınlaşma girişi'], [base, 'Dönmə nöqtəsi'], [final, 'Son düz xətt'], [to.a, `Zolaq ${to.id}`]);
    this.start = start; this.points = legs.map(([ll, name]) => ({ ll, name, xz: toXZ(ll) })); let s = 0, last = start; const q = this.points; q.forEach((p, i) => { const n = q[i + 1]; if (!n) return p.cut = 0; const a = Math.abs(wrap(bearing(p.ll, n.ll) - bearing(p.ll, i ? q[i - 1].ll : start) - 180)) * Math.PI / 180, v = i < 2 ? 125 : p === q[q.length - 4] ? 180 : 130; p.cut = v * v / (9.81 * .42) * (2 * Math.tan(Math.min(a, 1.9) / 2) - a); });   // a turn is flown inside the corner, so the way is a little shorter
    let cut = 0; for (const p of this.points) { p.leg = distance(last, p.ll) - cut; cut = p.cut; p.from = last; s += p.leg; p.s = s; last = p.ll; } this.length = s; for (const p of this.points) p.alt = Math.round(this.planAlt(s - p.s) / FT / 100) * 100;
    // time to go by distance to go, from the planned heights and speeds
    this.T = [0]; for (let r = 0; r < s; r += 2000) { const q = r + 1000, h = this.planAlt(q), v = this.planTas(q, h); this.T.push(this.T[this.T.length - 1] + 2000 / v); }
  }
  /* Planned height (metres above sea) and true airspeed (m/s) with r metres to go. */
  planAlt(r) { const up = interp(this.length - r, CX, CY) + Math.max(0, this.from.elev), dn = r < FINAL ? Math.min(4300 * FT, this.to.elev + 15 + r * TAN3) : 4300 * FT + Math.max(0, r - AFTER) * SLOPE; return Math.max(0, Math.min(up, dn, CRUISE * FT)); }
  planTas(r, h = this.planAlt(r)) { const done = this.length - r; if (done < 1600) return 38; if (r < 14000) return tasOf(140 * KT, h); if (r < 45000) return tasOf(210 * KT, h); return tasOf(speedAt(h / FT) * KT, h); }
  /* Fuel in kg from r metres to go until the end, by the flow in the climb, the cruise, the descent and the approach (test/performance.mjs, test/navigation.mjs). */
  burn(r) { const top = this.length - CX[CX.length - 1], t = q => this.time(q), a = Math.min(r, 45000), b = Math.min(r, this.tod), c = Math.min(r, top); return (t(a) * FLOW[3] + (t(b) - t(a)) * FLOW[2] + (t(c) - t(b)) * FLOW[1] + (t(r) - t(c)) * FLOW[0]) / 3600; }
  time(r) { const i = cl(r / 2000, 0, this.T.length - 1.001), k = Math.floor(i); return this.T[k] + (this.T[k + 1] - this.T[k]) * (i - k); }
}
export const DEPART = Date.UTC(2026, 4, 12, 6, 30), DEPART_NIGHT = Date.UTC(2026, 4, 12, 18, 30);   // 10:30 in Baku, a moment that suits the sun in the sky picture; 22:30 for the night flight
export class Mission {
  constructor(phys, sys, ap) { Object.assign(this, { p: phys, s: sys, ap, on: false, score: new Score(phys) }); }
  start(runway, night = false, { to = SAW, from = GYD, t0 = 0 } = {}) { this.route = new Route(runway, to, from); this.to = to; this.from = from; this.back = to === GYD; Object.assign(this, { on: true, i: 0, stage: 0, clock: 0, eta: null, shown: null, up: 0, down: 0, warp: 1, ended: false, airborne: false, ok: false, vok: false, altok: false }); this.land = null; this.declined = false; this.count = 0; this.t0 = t0 || (night ? DEPART_NIGHT : DEPART) + (this.back ? 3 * 36e5 : 0); this.fob0 = this.s.fob; this.score.start(); this.plan = this.route.time(this.route.length); this.sched = this.t0 + (this.plan + 120) * 1000; const f = this.s.fcu; f.nav = f.mSpd = f.mAlt = 1; f.alt = STEPS_UP[0]; f.spd = 170; this.look(); }
  stop() { this.on = false; this.ap.k.taxi = false; this.land = null; this.count = 0; this.s.fcu.nav = this.s.fcu.mSpd = this.s.fcu.mAlt = 0; this.ap.track = this.ap.path = null; }
  /* After the aircraft has been moved: forget the smoothing and find the next point again. */
  jump(i = this.i) { this.i = i; this.eta = this.shown = null; this.look(); }
  /* Skipping the cruise: what is missing, or null when it is allowed. */
  whyNot() {
    const p = this.p, s = this.s; if (!this.on) return 'Uçuşu keçmək yalnız tapşırıqda olur'; if (this.land || this.stage > 3 || this.left < 60000) return 'Yaxınlaşma başlayıb, uçuşu keçmək olmur'; if (!this.airborne || p.onGround) return 'Əvvəlcə qalxın, sonra uçuşu keçmək olar'; if (s.sw.gear) return 'Əvvəlcə təkəri yığ (G)'; if (s.gear > .01) return 'Təkər hələ yığılır, bir az gözlə'; if (s.sw.flaps) return 'Əvvəlcə flapı yığ (R)'; if (s.flap > .5) return 'Flap hələ yığılır, bir az gözlə';
    if (this.altFt < 3000) return 'Əvvəlcə 3 000 futdan yuxarı qalx'; if (this.stage < 2 && p.vel.y < .5 && this.altFt < CRUISE - 500 || Math.abs(p.bank) > 30 || p.kias < this.ap.k.vmin) return 'Əvvəlcə sabit yüksəl: burnu qaldır, qanadları düzəlt'; return null;
  }
  /* Clock and fuel at the start of the landing preparation. */
  after(land, seconds) { return { clock: this.clock + Math.max(0, this.route.time(this.left) - this.route.time(land)) + this.route.time(land) - seconds, fob: Math.max(1500, this.s.fob - this.route.burn(this.left) + this.route.burn(land)), left: land }; }
  now() { return new Date(this.t0 + this.clock * 1000); }
  /* Position, distances and directions for this moment. */
  look() {
    const p = this.p, r = this.route, q = r.points, ll = this.ll = toLL(p.pos.x, p.pos.z), gs = Math.hypot(p.vel.x, p.vel.z); let n = q[this.i], d = distance(ll, n.ll);
    for (; this.airborne && this.i < q.length - 1; n = q[++this.i], d = distance(ll, n.ll)) {   // next point: reached with room for the turn, or passed abeam
      const b = bearing(n.ll, q[this.i + 1].ll), rad = gs * gs / (9.81 * Math.tan(.42)), lead = Math.min(9000, rad * Math.tan(Math.min(60, Math.abs(wrap(b - bearing(ll, n.ll))) / 2) * Math.PI / 180)) + 300, along = d * Math.cos(wrap(bearing(ll, n.ll) - endCourse(n)) * Math.PI / 180); if (d > lead && !(along < 0 && d < 60000)) break;
    }
    this.next = n; this.dNext = d; this.real = d + (r.length - n.s) - n.cut * (this.i < q.length - 1 ? 1 : 0); if (this.shown === null) this.shown = this.real; this.left = this.shown; this.heading = trueOf(p.heading, p.pos.x, p.pos.z); this.want = d > 30 ? bearing(ll, n.ll) : this.heading; this.toSaw = bearing(ll, this.to.a); this.dSaw = distance(ll, this.to.a); this.err = wrap(this.want - this.heading); this.gs = gs; this.altFt = p.pos.y / FT;
  }
  update(dt) {
    if (this.on && dt) this.score.step(dt, !this.ap.on);
    if (!this.on) return; if (this.land) return this.land.update(dt); this.clock += dt; this.ap.k.taxi = this.p.onGround && !this.airborne && !this.onRunway; const p = this.p, s = this.s, f = s.fcu; if (!p.onGround && p.pos.y - (p.gh ?? 0) > 15) this.airborne = true; const v0 = this.gs * dt; this.look(); this.shown += this.airborne ? (this.real - this.shown) * (1 - Math.exp(-dt / 12)) - v0 * Math.cos(this.err / 57.29578) : this.real - this.shown; this.left = this.shown; const alt = this.altFt, agl = (p.pos.y - (p.gh ?? 0) - 1.1) / FT, left = this.left;
    // large 3-2-1 before the nose is raised
    if (p.onGround && !this.airborne && p.kias > 80 && s.sw.thr[0] > 30 && dt) { const a = (p.kias - (this.k0 ?? p.kias)) / dt; this.ka = (this.ka || 0) + (a - (this.ka || 0)) * Math.min(1, dt * 2); const t = this.ka > .5 ? (140 - p.kias) / this.ka : 9; this.count = t > 0 && t <= 3 ? Math.ceil(t) : 0; } else this.count = 0; this.k0 = p.kias;
    // stages only move forward
    if (this.stage === 0 && this.airborne && s.gear < .01 && agl > 400) this.stage = 1; if (this.stage === 1 && alt > CRUISE - 300) this.stage = 2; if (this.stage > 0 && this.stage < 3 && left < this.route.tod + 1500) this.stage = 3; if (this.stage === 3 && this.i >= this.route.points.length - 1) this.stage = 4; if (this.stage === 4 && left < 600) this.ended = true;
    if (this.stage < 3) while (this.up < STEPS_UP.length - 1 && alt > STEPS_UP[this.up] - 250) this.up++; else while (this.down < STEPS_DOWN.length - 1 && alt < STEPS_DOWN[this.down] + 250) this.down++;
    const glide = (this.to.elev + 15 + left * TAN3) / FT; this.target = this.stage < 3 ? STEPS_UP[this.up] : this.stage === 4 ? Math.min(STEPS_DOWN[2], glide) : STEPS_DOWN[this.down];
    const plan = this.route.planAlt(left) / FT; this.speed = this.stage >= 3 && left < 14000 ? 140 : this.stage >= 3 && left < 55000 ? 210 : Math.min(speedAt(alt), this.stage < 3 && s.flap > 1 ? 190 : 999);
    // commands, with a margin so that they do not flicker
    this.ok = Math.abs(this.err) < (this.ok ? 5 : 3); this.turn = this.airborne ? this.ok ? 'İstiqamət düzgündür' : `${this.err < 0 ? 'Sola' : 'Sağa'} dön: ${Math.round(Math.abs(this.err))}°` : Math.abs(this.err) < 5 ? 'İstiqamət düzgündür' : 'Zolağa çıxanda istiqamət veriləcək';
    const dh = this.target - alt; this.altok = Math.abs(dh) < (this.altok ? 300 : 150); this.climb = this.altok ? 'Hündürlüyü saxla' : dh > 0 ? 'Qalx' : 'En'; const ds = p.kias - this.speed; this.vok = Math.abs(ds) < (this.vok ? 14 : 8);
    // targets for the autopilot
    if (f.mSpd) f.spd = Math.round(this.speed); if (f.mAlt) f.alt = this.stage < 3 ? CRUISE : this.stage === 4 ? Math.round(this.target / 10) * 10 : STEPS_DOWN[2]; if (this.stage < 3 && f.mAlt && alt < STEPS_UP[0] - 250 && !this.ap.on) f.alt = STEPS_UP[0];
    this.ap.track = this.airborne ? mapOf(this.want, p.pos.x, p.pos.z) : null; this.ap.path = f.mAlt && this.stage === 3 ? { y: Math.max(plan * FT, 4300 * FT), slope: left > AFTER ? SLOPE : 0 } : f.mAlt && this.stage === 4 ? { y: glide * FT, slope: TAN3 } : null;
    // time to go: the near part at the present speed, the rest as planned; the display counts down and is corrected slowly
    const near = Math.min(left, 40000), v = this.route.planTas(left), raw = this.route.time(left - near) + (this.route.time(left) - this.route.time(left - near)) * (this.airborne ? cl(v / Math.max(this.gs, 1), .6, 1.6) : 1); this.raw = raw;
    if (this.eta === null) this.eta = raw; else { if (this.airborne) this.eta -= dt; this.eta += (raw - this.eta) * (1 - Math.exp(-dt / 25)); } this.eta = Math.max(0, this.eta); this.arrive = this.t0 + (this.clock + this.eta) * 1000; const late = (this.arrive - this.sched) / 60000; this.late = late > 5 ? 'gec' : late < -5 ? 'tez' : 'vaxtında';
  }
  /* The one thing to do now: { text, key }. Read from the real state of the aircraft. */
  task() {
    if (this.land) return this.land.task();
    const p = this.p, s = this.s, w = s.sw, agl = (p.pos.y - (p.gh ?? 0) - 1.1) / FT, T = (text, key = '', warn = false) => ({ text, key, warn }), thr = (w.thr[0] + w.thr[1]) / 2;
    if (!s.running) return this.airborne ? T('Mühərriklər işləmir!', 'I', true) : T('Mühərrikləri işə sal', 'I');
    if (p.onGround) {
      if (this.airborne) return p.vel.length() > 3 ? T('Eniş oldu: qazı 0-a endir, əyləc bas', 'B') : T('Təyyarə dayandı', ''); if (this.gate) return T('Dayanacaqdan çıx: soldakı təlimatı izlə', 'Y'); if (!this.onRunway) return T(`Zolaq ${this.name || '34'} başlanğıcına çıx`, 'Q E'); if (w.park) return T('Dayanacaq əyləcini burax', 'N'); if (Math.abs(this.err) > 8 && p.kias < 60) return T('Burnu zolaq boyunca düzəlt', 'Q E'); if (!w.flaps) return T('Flapı 1-ə qoy', 'F'); if (thr < 34) return T('Tam qaz ver, basıb saxla', 'Shift'); if (p.kias < 138) return T('Zolağın ortasında saxla, 140 düyünü gözlə', 'Q E'); return T('Burnu qaldır, basıb saxla', 'S');
    }
    if (p.alpha > (p.aStall || .22) - .05) return T('Burnu endir, sürət azdır', 'W', true); if (p.kias > 345) return T('Çox sürətlisən: burnu qaldır, qazı azalt', 'S', true); if (p.vel.y < -4 && agl < 1200 && this.stage < 4) return T('Yerə yaxınsan, burnu qaldır', 'S', true);
    if (w.gear && this.stage < 3) return agl < 50 ? T('Burnu 10–15° yuxarıda saxla', 'S') : p.kias > 219 ? T('Təkər açıqdır: 220 düyündən aşağı yavaşla', 'S') : T('Təkəri yığ', 'G'); if (s.trans && this.stage < 3) return T('Təkər yığılır, burnu yuxarıda saxla', 'S');
    if (this.stage < 3) { if (agl < 1000) return T('Yüksəlməyə davam et', 'S'); if (thr > 26 || thr < 24) return T('Qazı CL pilləsinə qoy: avtomat qaz', thr > 26 ? 'Ctrl' : 'Shift'); }
    if (this.ap.on && this.stage < 3 && w.flaps) return p.kias > 183 ? T('Flapı yığ', 'R') : T('Avtopilot sürəti artırır, flapı yığmağı gözlə', ''); if (!this.ap.on) return !this.ok ? T(this.turn, this.err < 0 ? 'A' : 'D') : p.kias < this.ap.k.vmin ? T('Sürəti artır, burnu endir', 'W') : T('Avtopilotu qoş', 'T'); const far = this.left > this.route.tod + 30000;
    if (this.skip && !this.declined && !this.whyNot()) return T('Uçuşu keç və enişə hazırlaş', 'K'); if (this.stage === 1) return this.warp < 16 && agl > 3000 ? T('Avtopilot qalxır. Vaxtı sürətləndir', '.') : T(`Avtopilot ${STEPS_UP[this.up].toLocaleString('ru')} futa qalxır`, ''); if (this.stage === 2) return this.warp < 16 && far ? T('Kruiz uçuşu. Vaxtı sürətləndir', '.') : T(far ? 'Kruiz uçuşu: avtopilot marşrutu saxlayır' : 'Enməyə az qalıb', '');
    return this.stage === 3 ? T(`Avtopilot ${STEPS_DOWN[this.down].toLocaleString('ru')} futa enir`, '') : T('Zolağa yaxınlaşma', '');
  }
}
function endCourse(n) { return n.end ??= (bearing(n.ll, n.from) + 180) % 360; }
/* mm:ss, or h:mm:ss */
export const span = t => { t = Math.max(0, Math.round(t)); const h = t / 3600 | 0, m = (t / 60 | 0) % 60, s = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${String(m).padStart(2, '0')}:${s}`; };
export const hhmm = (ms, zone = 3) => new Date(ms + zone * 36e5).toISOString().slice(11, 16);
