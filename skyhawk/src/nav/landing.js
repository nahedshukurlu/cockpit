/* The last 8 km (under two minutes) and the way to the stand: nine steps, live corrections and the rules for a safe landing. No rendering, so it also runs in tests.
   Distances are measured in the runway's own frame: d metres before the threshold, t metres right of the centre line. */
import { FT, KT } from '../sim/aircraft-data.js';
import { trueOf, wrap } from './geo.js';
import { even } from './taxi.js';
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), TAN3 = Math.tan(3 * Math.PI / 180), KEYS = ['', 'A', 'D'], km = m => m < 950 ? `${Math.max(0, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
export const startFt = rw => Math.round((START_FT + (rw.elev - 82.2) / FT) / 10) * 10;   // the same height above every runway
export const START = 7200, START_FT = 1460, VAPP = 137, SPEED = [190, 180, 160, 145, VAPP], GEAR = 6300, AP_OFF = 800, STEPS = 9, CALLS = [100, 50, 40, 30, 20, 10];
const GS = [[0, 69], [2500, 71], [3600, 73], [5600, 90], [7000, 96], [8300, 100]], gsAt = d => { for (let i = 1; i < GS.length; i++) if (d <= GS[i][0]) { const [a, b] = GS[i - 1], [c, e] = GS[i]; return b + (e - b) * (d - a) / (c - a); } return 100; };
/* Seconds from d metres before the threshold to the touchdown; head: headwind in m/s */
export const timeFrom = (d, head = 0) => { let t = 0; for (let q = -500; q < d; q += 250) t += Math.min(250, d - q) / Math.max(30, gsAt(Math.max(0, q + 125)) - head); return t; };
const smooth = q => q.map((p, i) => { const n = Math.min(3, i, q.length - 1 - i); let x = 0, z = 0; for (let k = -n; k <= n; k++) { x += q[i + k][0]; z += q[i + k][1]; } return [x / (2 * n + 1), z / (2 * n + 1)]; });   // rounds the corners of the drawn lines
export class Landing {
  /* rw: { ax, az, dx, dz, hdg, len, width, elev }; way: function (x, z, heading) giving the taxi way as points, or null; stand: its name */
  constructor(m, rw, { way = null, stand = '' } = {}) { Object.assign(this, { m, rw, way, stand, ft0: startFt(rw), step: 1, fail: null, bad: 0, checked: false, call: null, ci: 0, low: 1e9, onG: false, done: false, path: null, touch: null, vok: false }); m.land = this; m.stage = 3; const q = m.route.points; m.i = q.length - 1; m.next = q[m.i]; m.next.xz = [rw.ax, rw.az]; m.airborne = true; m.eta = null; m.ended = false; this.update(0); }
  get glide() { return this.rw.elev + 15 + Math.max(-290, this.d) * TAN3; }
  /* Position in the runway frame. */
  look() { const p = this.m.p, r = this.rw, u = p.pos.x - r.ax, v = p.pos.z - r.az; this.d = -(u * r.dx + v * r.dz); this.t = -u * r.dz + v * r.dx; this.agl = (p.pos.y - (p.gh ?? r.elev) - 1.1) / FT; this.dev = p.pos.y - this.glide; }
  update(dt) {
    const m = this.m, { p, s, ap } = m, f = s.fcu, w = s.sw, gs = m.gs = Math.hypot(p.vel.x, p.vel.z); this.look(); m.clock += dt; const { d, t, agl } = this, air = !p.onGround;
    m.altFt = p.pos.y / FT; m.heading = trueOf(p.heading, p.pos.x, p.pos.z); m.real = m.dSaw = Math.max(0, d); m.dNext = m.dSaw; m.left = Math.max(0, d);
    // the track that brings the aircraft onto the centre line
    const vt = cl(-t * .07, -.5 * Math.max(gs, 60), .5 * Math.max(gs, 60)), want = trueOf(this.rw.hdg, p.pos.x, p.pos.z) + Math.asin(cl(vt / Math.max(gs, 60), -.5, .5)) * 57.29578, drift = gs > 40 ? wrap(Math.atan2(p.vel.x, -p.vel.z) * 57.29578 - p.heading) : 0; m.want = (want + 360) % 360; m.toSaw = trueOf(this.rw.hdg, p.pos.x, p.pos.z); m.err = wrap(want - m.heading - drift);
    const near = agl < 1500 ? 12 : 60; m.ok = Math.abs(t) < near * (m.ok ? 1.4 : 1) && Math.abs(m.err) < 6; m.turn = m.ok ? 'Xətt düzgündür' : Math.abs(m.err) > 10 ? `${m.err < 0 ? 'Sola' : 'Sağa'} dön: ${Math.round(Math.abs(m.err))}°` : `Bir az ${(Math.abs(t) > near ? -t : m.err) < 0 ? 'sola' : 'sağa'}`;
    // height: level until the 3 degree path comes down to the aircraft
    this.on3 ||= this.dev > -12; const goal = this.on3 ? this.glide : this.ft0 * FT, dh = p.pos.y - goal, lim = cl(d * .006, 7, 45); m.target = Math.max(this.rw.elev, goal) / FT; m.altok = Math.abs(dh) < lim * (m.altok ? 1.3 : 1); m.climb = m.altok ? this.on3 ? 'Yol düzgündür, en' : 'Hündürlüyü saxla' : dh > 0 ? 'Çox yüksəksən, en' : 'Çox alçaqsan, qalx';
    m.speed = air ? SPEED[w.flaps] : 0; const ds = p.kias - m.speed; m.vok = Math.abs(ds) < (m.vok ? 14 : 9); if (f.mSpd && air) f.spd = m.speed; if (f.mAlt) f.alt = this.on3 ? Math.round(this.rw.elev / FT / 100) * 100 : this.ft0; ap.track = air ? this.rw.hdg + Math.asin(cl(vt / Math.max(gs, 60), -.5, .5)) * 57.29578 : null; ap.path = f.mAlt && this.on3 && air ? { y: goal, slope: TAN3, k: .1 } : null;
    // corrections for flying by hand: the bank and the sink rate that lead back
    const vs = this.on3 ? -gs * TAN3 - dh * .09 : -dh * .06; this.dvy = p.vel.y + p.w.x * gs * 1.1 - cl(vs, -8, 3);   // the present pitch rate shows where the sink rate is going
    if (air && !m.altok) { if (agl < 50) { m.altok = true; m.climb = 'Zolağa bax'; } else if (Math.abs(this.dvy) <= (this.su ? .5 : 1.2)) m.climb = `Bir az ${dh > 0 ? 'yüksəksən' : 'alçaqsan'}, düzəlir`; }   // the sink rate already leads back: the panel must not ask for more than the task line does
    this.bankTo = cl(m.err * 1.6, -18, 18);
    // time to the touchdown, smoothed like the rest of the flight
    if (air) { this.head = (this.head ?? -(p.wind.x * this.rw.dx + p.wind.z * this.rw.dz)) + (-(p.wind.x * this.rw.dx + p.wind.z * this.rw.dz) - (this.head ?? 0)) * Math.min(1, dt * .2); const raw = timeFrom(d, this.head) + cl(d, 0, 3000) * (1 / Math.max(gs, 50) - 1 / Math.max(30, gsAt(d) - this.head)); if (m.eta === null) m.eta = raw; else { m.eta -= dt; m.eta += (raw - m.eta) * (1 - Math.exp(-dt / 12)); } m.eta = Math.max(0, m.eta); } else m.eta = 0; m.arrive = this.touch ? this.touch.at : m.t0 + (m.clock + m.eta) * 1000; if (air) { const late = (m.arrive - m.sched) / 60000; m.late = late > 5 ? 'gec' : late < -5 ? 'tez' : 'vaxtında'; }
    if (!this.onG && d < GEAR + 500) m.stage = 4;
    if (air) this.flying(dt); else this.ground(dt);
  }
  flying(dt) {
    const { m, d, t, agl } = this, { p, s } = m, w = s.sw; this.call = null; if (this.onG) return;   // a bounce
    if (p.vel.y < 0) while (this.ci < CALLS.length && agl < CALLS[this.ci]) { this.call = CALLS[this.ci++]; }
    // below 500 ft the approach must be stable
    const narrow = agl < 200 ? 22 : 55; let why = null; if (agl < 500 && agl > 35) why = s.gear < .99 ? 'Təkər açıq deyil' : w.flaps < 3 ? 'Flap enişə hazır deyil' : p.kias > VAPP + 25 ? 'Sürət çox yüksəkdir' : p.kias < VAPP - 14 ? 'Sürət çox azdır' : Math.abs(t) > narrow ? `Zolağın xəttindən ${t > 0 ? 'sağdasınız' : 'soldasınız'}` : this.dev > 32 ? 'Çox yüksəksiniz' : this.dev < -24 ? 'Çox alçaqsınız' : p.vel.y < -8.2 ? 'Çox sürətlə enirsiniz' : Math.abs(p.bank) > 22 ? 'Qanadlar düz deyil' : null;
    this.bad = why ? this.bad + dt : 0; if (this.bad > 1.5) this.fail = why; if (agl > 25 && d < -1100) this.fail = 'Zolağın çoxu keçildi, toxunma olmadı';
  }
  ground(dt) {
    this.m.target = this.m.altFt; this.m.ap.k.taxi = !!this.path;   // gentle levers without reverse on the way to the stand
    const m = this.m, { p, s } = m, v = m.gs; if (!this.onG) { this.onG = true; this.touch = { d: this.d, t: this.t, at: m.t0 + m.clock * 1000 }; m.stage = 4; }
    m.ok = Math.abs(this.t) < 6; m.err = m.ok ? 0 : -this.t; m.turn = m.ok ? 'Zolağın ortası' : `Bir az ${this.t > 0 ? 'sola' : 'sağa'}`;
    this.call = null; const strip = Math.abs(this.t) < this.rw.width / 2 + 4 && this.d < 60 && this.d > -this.rw.len - 40; if (!strip && !this.path && v > 25) this.fail = 'Təyyarə zolaqdan çıxdı'; this.strip = strip;
    if (!this.path && v < 21 && this.way) { const q = this.way(p.pos.x, p.pos.z, p.heading); if (q) this.path = smooth(even(q, 5)); this.pi = 0; } if (!this.path) return;
    const q = this.path; let b = 1e9; for (let i = this.pi; i < Math.min(q.length, this.pi + 40); i++) { const e = Math.hypot(q[i][0] - p.pos.x, q[i][1] - p.pos.z); if (e < b) { b = e; this.near = i; } } this.pi = this.near; this.off = b;
    if (b > 45 && v < 12 && (this.again = (this.again || 0) + dt) > 2) { this.again = 0; const n = this.way(p.pos.x, p.pos.z, p.heading); if (n) { this.path = smooth(even(n, 5)); this.pi = 0; } }
    const aim = k => { const a = q[Math.min(q.length - 1, this.near + k)]; return Math.hypot(a[0] - p.pos.x, a[1] - p.pos.z) < 3 ? 0 : wrap(Math.atan2(a[0] - p.pos.x, -(a[1] - p.pos.z)) * 57.29578 - p.heading); }; this.rem = Math.hypot(q[this.near][0] - p.pos.x, q[this.near][1] - p.pos.z) + (q.length - 1 - this.near) * 5 - 16.6; m.left = Math.max(0, this.rem);
    this.steer = this.rem < 6 ? 0 : aim(4); this.lead = this.steer + p.w.y * 57.29578 * .9; const bend = Math.abs(wrap(aim(14) - aim(3))); this.vt = this.rem < 45 ? 3.5 : bend > 16 || Math.abs(this.steer) > 16 ? 6 : strip && this.rem > 1500 ? 14 : 10; m.err = this.steer; m.want = (m.heading + this.steer + 360) % 360; const e = Math.abs(this.steer); m.ok = e < (m.ok ? 9 : 6); m.turn = m.ok ? 'Yaşıl xətt üzrə düz' : `${this.steer < 0 ? 'Sola' : 'Sağa'} dön: ${Math.max(5, Math.round(e / 5) * 5)}°`;
  }
  task() {
    const { m, d, agl } = this, { p, s, ap } = m, w = s.sw, thr = (w.thr[0] + w.thr[1]) / 2, k = Math.round(p.kias), T = (step, text, key = '', sub = '', hl = '', warn = false) => { this.step = step; return { text, key, sub, hl, warn, step }; };
    if (this.done) return T(9, `Dayanacaq ${this.stand}: mühərriklər söndü. Uçuş bitdi`, '');
    if (p.onGround || this.onG) return this.roll(T, thr);
    if (!s.running) return T(this.step, 'Mühərriklər işləmir!', 'I', '', '', true); if (p.alpha > (p.aStall || .3) - .05) return T(this.step, 'Burnu endir, sürət azdır', 'W', '', '', true);
    const hand = !ap.on, fly = hand && agl > 48 && this.fix(T); if (hand && agl > AP_OFF + 150 && p.kias > ap.k.vmin - 10) return fly || T(this.step, 'Avtopilotu qoş', 'T', 'Avtopilot zolağa özü aparacaq', 'ap1');
    if ((!w.gear || s.gear < .99) && (w.gear || d > GEAR || p.kias > 245)) { if (w.flaps < 1) return p.kias < 226 ? T(1, 'Flapı 1-ə qoy', 'F', `Sürət ${k} düyün`, 'flaps') : T(1, 'Sürətin azalmasını gözlə', '', `${k} → ${SPEED[0]} düyün`); if (w.flaps < 2) return p.kias > 190 ? T(2, 'Sürət azalır, gözlə', '', `${k} → 180 düyün`) : T(2, 'Flapı 2-yə qoy', 'F', `Sürət ${k} düyün`, 'flaps'); }
    if (!w.gear) return d > GEAR || p.kias > 245 ? T(3, this.on3 ? 'Avtopilot 3° yolla enir' : 'Avtopilot hündürlüyü saxlayır', '', this.on3 ? `Təkəri açmağa ${km(d - GEAR)}` : `Enməyə ${km(Math.max(0, d - (this.ft0 * FT + 12 - 15 - this.rw.elev) / TAN3))}`) : T(4, 'Təkəri aç', 'G', 'Üç yaşıl işıq yanmalıdır', 'gear'); if (s.gear < .99) return T(4, 'Təkər açılır, gözlə', '', `${Math.round(s.gear * 100)} %, üç yaşıl işığı gözlə`, 'gear');
    if (w.flaps < 3) return T(5, 'Flapı 3-ə qoy', 'F', `Sürət ${k} düyün, təkər açıqdır ▼▼▼`, 'flaps'); if (w.flaps < 4) return p.kias > 172 ? T(5, 'Sürət azalır, gözlə', '', `${k} → 145 düyün`) : T(5, 'Flapı FULL-a qoy', 'F', `Sürət ${k} düyün`, 'flaps');
    if (ap.on) return agl > AP_OFF ? T(6, 'Zolağa bax, avtopilot aparır', '', `Avtopilotu söndürməyə ${km((agl - AP_OFF) * FT / TAN3)}`) : T(6, 'Avtopilotu söndür, idarəni al', 'T', `Sürət ${k} düyün, A/THR onu saxlayır`, 'ap1');
    if (agl > 48) return fly || T(6, 'Belə saxla, zolağın başına bax', '', `Toxunmağa ${km(d + 300)}`);
    if (this.flare ||= p.pitch > 4 || p.vel.y > -1.6 || agl < 20) { if (thr > 1) return T(7, 'Qazı 0-a endir', 'Ctrl', `Basıb saxla · ${Math.max(0, Math.round(agl))} fut`, 'thr'); } else return T(7, 'Burnu yumşaq qaldır', 'S', `${Math.max(0, Math.round(agl))} fut`); return p.vel.y < -.8 && p.pitch < 7.5 || p.pitch < 3.2 ? T(7, 'Burnu yumşaq qaldır', 'S', `${Math.max(0, Math.round(agl))} fut`) : T(7, 'Saxla, toxunmanı gözlə', '', `${Math.max(0, Math.round(agl))} fut`);
  }
  /* One correction at a time while the player steers; null when all is well. */
  fix(T) {
    const { m } = this, p = m.p, db = this.bankTo - p.bank, n = this.agl < AP_OFF + 150 ? 6 : 3, sub = `Toxunmağa ${km(this.d + 300)}`; const side = Math.abs(db) > (this.sb ? 2.5 : 6), up = Math.abs(this.dvy) > (this.su ? .5 : 1.2); this.sb = side; this.su = up; if (side && (Math.abs(db) > 9 || !up)) { const r = db > 0; return T(n, Math.abs(this.bankTo) < 3 ? 'Qanadları düzəlt' : `Bir az ${r ? 'sağa' : 'sola'}`, KEYS[r ? 2 : 1], sub); }
    if (up) return this.dvy > 0 ? T(n, this.dev > 8 ? 'Çox yüksəksən, en' : 'Burnu bir az endir', 'W', sub) : T(n, this.dev < -8 ? 'Çox alçaqsan, qalx' : 'Burnu bir az qaldır', 'S', sub); return null;
  }
  /* What is left until the mission ends, as a list: [text, keys, done]. null in the air. */
  get todo() {
    if (!this.onG) return null; const s = this.m.s, at = !!this.path && this.rem < 14, stop = at && this.m.gs < .5, park = stop && !!s.sw.park, left = this.path && !at ? `, ${km(this.rem)}` : '';
    return [['Zolaqda yavaşla: revers və əyləc', ['Ctrl', 'B'], !!this.path], [`Yaşıl xətlə dayanacaq ${this.stand}-ə get${left}`, ['Shift', 'Q', 'E'], at], ['Yaşıl xanada dayan', ['B'], stop], ['Dayanacaq əyləcini çək', ['N'], park], ['Mühərrikləri söndür: missiya bitir', ['I'], park && !s.running]];
  }
  /* Skipping the taxi: the place on the line some metres before the stand. */
  near70() { const q = this.path, n = q.length - 1, i = Math.max(1, n - 15), a = q[i], b = q[Math.min(n, i + 2)]; return { i, x: a[0], z: a[1], hdg: (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 57.29578 + 360) % 360, m: Math.max(0, this.rem - 60) }; }
  roll(T, thr) {
    const { m } = this, { p, s } = m, w = s.sw, v = m.gs, kt = Math.round(v / KT); if (w.park && v < .5) { if (this.path && this.rem < 14) return s.running ? T(9, 'Mühərrikləri söndür', 'I', 'Son addım: bundan sonra missiya bitir') : (this.done = true, T(9, 'Uçuş bitdi')); return T(9, 'Dayanacaq əyləcini burax', 'N'); }
    if (v > 36 && thr > -13) return T(8, 'Revers: Ctrl-u basıb saxla', 'Ctrl', `Mühərrik geri itələyir · ${kt} düyün`, 'thr'); if (v > 30) return T(8, 'Əyləci basıb saxla', 'B', `${kt} → 30 düyün`); if (thr < -1) return T(8, 'Reversi bağla', 'Shift', `${kt} düyün`, 'thr'); if (!this.path) return v > 16 ? T(8, 'Əyləci basıb saxla', 'B', `${kt} → 30 düyün`) : T(8, 'Zolaqda düz get', '', '');
    const a = this.steer, sub = this.rem < 60 ? `Dayanmağa ${Math.max(0, Math.round(this.rem))} m` : `Dayanacaq ${this.stand}: ${km(this.rem)}, yaşıl xətlə get`, stop = this.rem < 2 + v * .5 + v * v / 1.6; if (this.rem < 14 && v < .3 && this.rem < 7) return T(9, 'Dayanacaq əyləcini çək', 'N', 'Yerə çatdın, təyyarəni yerində saxla', 'park'); if (stop) return thr > 1 ? T(9, 'Qazı 0-a endir', 'Ctrl', sub, 'thr') : T(9, 'Yaşıl xanadasan: əyləc bas, dayan', 'B', sub); this.br = v > this.vt + (this.br ? .5 : this.vt < 7 ? 1.2 : 3); if (this.br) return thr > 1 ? T(9, 'Qazı 0-a endir', 'Ctrl', sub, 'thr') : T(9, 'Əyləc bas, yavaşla', 'B', sub); if (v > this.vt && thr > 1) return T(9, 'Qazı 0-a endir', 'Ctrl', sub, 'thr');
    this.push = v < this.vt * .55 || this.push && v < this.vt * .85; const lim = this.vt > 8 ? 11 : 8; if (this.push && thr < lim) return T(9, 'Az qaz ver', 'Shift', sub, 'thr'); this.tn = Math.sign(this.lead) === Math.sign(a) && Math.abs(this.lead) > (this.tn ? 2 : 6); if (this.tn) return T(9, `${a < 0 ? 'Sola' : 'Sağa'} dön: ${Math.max(5, Math.round(Math.abs(a) / 5) * 5)}°`, a < 0 ? 'Q' : 'E', sub); return T(9, 'Düz get', '', sub);
  }
}
