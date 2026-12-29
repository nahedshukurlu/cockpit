/* Moving backwards on the ground. A tug holds the nose wheel and moves the aircraft along an exact path; the flight model still carries the weight on the wheels.
   Phases: off -> prep (doors, jet bridge) -> connect -> tow -> leave -> off. In easy mode "easy" replaces all of them and there is no tug. */
const R = Math.PI / 180, cl = (v, a, b) => Math.min(b, Math.max(a, v)), sgn = v => Math.abs(v) > .2 ? Math.sign(v) : 0;
export const BASE = 12.64, AFT = .83, SPEED = 5 / 3.6, EASY = 3 / 3.6, STEER = 30 * R, BAR = 8.7;   // wheelbase, main wheels behind the reference point, m/s, m/s, rad, nose wheel to tug centre
export const MARGIN = 1.5, WARN = 8, CLEAR = 12;   // metres kept from obstacles, metres for the warning, seconds until the tug has driven clear
const FREE = { d: Infinity, what: '', side: '', paved: true, runway: false };
export class Pushback {
  /* check(x, z, hdg): { d, what, side, paved, runway } for the point between the main wheels; stuck(x, z, hdg): no way forward; say(text) */
  constructor(phys, sys, { check = () => FREE, stuck = () => false, say = () => { } } = {}) { Object.assign(this, { p: phys, s: sys, check, stuck, say }); this.easy = false; this.reset(); }
  reset(gate = false) { Object.assign(this, { phase: 'off', t: 0, v: 0, steer: 0, dist: 0, why: '', done: false, chk: 0, dir: 1, want: 0, lim: 0, near: null, prep: false, armed: false, was: false, doors: gate ? 0 : 1, bridge: gate ? 0 : 1 }); }
  get active() { return this.phase !== 'off'; }
  get power() { return this.s.sw.thr.some(t => Math.abs(t) > 1); }
  /* What must be true before the tug moves: [key, text, done] */
  get checklist() { const s = this.s; return [['', 'Qapılar bağlıdır', this.doors >= 1], ['', 'Telekörpü ayrılıb', this.bridge >= 1], ['6', 'Mayak işığı yanır (tavan paneli, BEACON)', !!(s.on && s.sw.bcn)], ['Y', 'Yedək maşını qoşulub', this.phase === 'tow'], ['N', 'Dayanacaq əyləci buraxılıb', !s.sw.park]]; }
  get ready() { return this.checklist.every(q => q[2]); }
  pose() { const p = this.p, a = p.heading * R; this.h = p.heading; this.mx = p.pos.x - Math.sin(a) * AFT; this.mz = p.pos.z + Math.cos(a) * AFT; }
  /* The button: call the tug or send it away. Returns a message for the player when it cannot be done. */
  press() {
    const p = this.p;
    if (this.phase === 'connect') return 'Maşın qoşulur, bir neçə saniyə gözləyin'; if (this.phase === 'leave') return 'Maşın artıq ayrılıb, uzaqlaşmasını gözləyin'; if (this.phase === 'easy') return 'Əvvəlcə dayanın';
    if (this.phase === 'prep') { this.phase = 'off'; return 'Yedək maşını ləğv edildi'; }
    if (this.phase === 'tow') { if (Math.abs(this.v) > .01) return 'Əvvəlcə dayanın: S və W düymələrini buraxın'; if (!this.s.sw.park) return 'Əvvəlcə N ilə dayanacaq əyləcini çəkin'; this.phase = 'leave'; this.t = 0; this.near = null; this.why = ''; return null; }
    if (!p.onGround || p.vel.length() > .5) return 'Yedək maşını yalnız təyyarə yerdə tam dayananda qoşulur';
    if (this.power) return 'Əvvəlcə qaz qollarını IDLE vəziyyətinə gətirin (Ctrl)';
    this.pose(); const c = this.check(this.mx, this.mz, this.h); if (c.runway) return 'Zolaqda və onun yanında geri itələmək olmaz'; if (!c.paved) return 'Yedək maşını yalnız apronda və taksi yolunda işləyir';
    const { doors, bridge } = this; this.reset(); Object.assign(this, { doors, bridge, phase: 'prep', prep: true }); return null;
  }
  /* Runs after the flight model step. drive: 1 back (S), -1 forward (W); tail: -1 tail to the left (A), 1 to the right (D) */
  step(dt, drive = 0, tail = 0) {
    const p = this.p, s = this.s.sw; if (p.crashed) { if (this.active) this.reset(); return; } let want = sgn(drive); this.t += dt;
    if (this.prep) { if (this.doors < 1) this.doors = Math.min(1, this.doors + dt / 3); else if (this.bridge < 1) this.bridge = Math.min(1, this.bridge + dt / 8); else this.prep = false; }
    if (this.phase === 'off') { if (this.bridge < 1 && p.vel.length() > .5) this.prep = true; this.tryEasy(want > 0); if (this.phase === 'off') return; }
    const go = n => { this.phase = n; this.t = 0; }, power = this.power, brake = s.park || p.ctl.brakeL > .3, easy = this.phase === 'easy';
    if (this.phase === 'prep' && !this.prep) go('connect'); if (this.phase === 'connect' && this.t > 6) go('tow'); if (this.phase === 'leave' && this.t > CLEAR) { this.reset(); this.done = true; return; }
    if (easy) want = Math.max(0, want); if (!easy && !(this.phase === 'tow' && this.ready)) want = 0;
    if (want !== this.want) { this.want = want; this.chk = 1; } if ((this.chk += dt) > .1) { this.chk = 0; this.look(Math.sign(this.v) || want); }
    const goal = want && !power && !brake && want !== this.lim ? want * (easy ? EASY : SPEED) : 0, hold = this.phase !== 'tow' && !easy, rate = hold || s.park ? 2.5 : brake ? 1.2 : power || this.lim ? .7 : .35;
    this.why = want && power ? 'Qaz verilib, hərəkət dayandı. Ctrl ilə qaz qollarını IDLE-a gətirin' : want && brake ? 'Əyləc basılıb, hərəkət dayandı' : this.lim ? this.stop : '';
    this.v += cl((hold ? 0 : goal) - this.v, -rate * dt, rate * dt); const back = Math.sign(this.v) || want; if (back) this.dir = back;
    if (easy && (!p.onGround || !goal && Math.abs(this.v) < .003)) { this.phase = 'off'; this.near = null; return; }
    if (goal || this.v) { const a = -cl(tail, -1, 1) * this.dir * STEER; this.steer += cl(a - this.steer, -.35 * dt, .35 * dt); }
    this.move(this, this.v * dt); this.dist += this.v * dt; const a = this.h * R, w = this.v / BASE * Math.tan(this.steer); p.pos.x = this.mx + Math.sin(a) * AFT; p.pos.z = this.mz - Math.cos(a) * AFT; p.vel.x = -Math.sin(a) * this.v; p.vel.z = Math.cos(a) * this.v; p.w.y = -w;
    const e = ((this.h - p.heading + 540) % 360 - 180) * R, c = Math.cos(e / 2), n = -Math.sin(e / 2), q = p.q; q.set(c * q.x + n * q.z, c * q.y + n * q.w, c * q.z - n * q.x, c * q.w - n * q.y).normalize();   // turn about the vertical, keep the tilt
  }
  /* Moves a pose { mx, mz, h } back by d metres; the aircraft turns about its main wheels. */
  move(o, d) { const w = d / BASE * Math.tan(this.steer), a = o.h * R + w / 2; o.h = (o.h + w / R + 360) % 360; o.mx -= Math.sin(a) * d; o.mz += Math.cos(a) * d; return o; }
  /* Looks a stopping distance ahead. A limit only holds in the direction that makes things worse, so there is always a way out. */
  look(d) {
    this.near = null; this.lim = 0; if (!d || this.phase !== 'tow' && this.phase !== 'easy') return; const far = this.v * this.v / 1.4 + .4, o = { mx: this.mx, mz: this.mz, h: this.h }, a = this.check(o.mx, o.mz, o.h); for (let i = 0; i < 4; i++) this.move(o, d * far / 4); const b = this.check(o.mx, o.mz, o.h);
    if (b.d < WARN && b.d < a.d - .02) this.near = { d: a.d, text: `${a.side || b.side}: ${a.what || b.what}` };
    if (b.d < MARGIN && b.d < a.d - .001) this.stop = `${b.side}: ${b.what} çox yaxındır, hərəkət dayandı`; else if (a.paved && !b.paved) this.stop = 'Beton qurtarır, hərəkət dayandı'; else if (b.runway && !a.runway) this.stop = 'Zolağa çatdınız, hərəkət dayandı'; else return; this.lim = d;
  }
  /* Easy mode: S must be pressed again after the aircraft has slowed down, so holding it through a landing never starts moving back. */
  tryEasy(back) {
    const p = this.p, s = this.s.sw, edge = back && !this.was; this.was = back; if (!this.easy) return; const a = p.heading * R, f = p.vel.x * Math.sin(a) - p.vel.z * Math.cos(a), slow = p.onGround && f < 5 / 3.6 && p.vel.length() < 5 / 3.6;
    if (!back) { this.armed = slow; return; } if (!p.onGround || this.power) return; if (!slow) { this.armed = false; if (edge && f < 10) this.say('Geri hərəkət üçün əvvəlcə dayanın (B)'); return; } if (!this.armed) return;
    if (s.park || p.ctl.brakeL > .3) { if (edge) this.say('Əvvəlcə N ilə dayanacaq əyləcini buraxın'); return; }
    if (this.bridge < 1) { if (!this.prep) this.say('Qapılar bağlanır və telekörpü ayrılır, S düyməsini saxlayın'); this.prep = true; return; }
    this.pose(); if (this.check(this.mx, this.mz, this.h).runway && !this.stuck(this.mx, this.mz, this.h)) { if (edge) this.say('Zolaqda geri getmək olmaz. Qabaqda yol açıqdır'); return; }
    Object.assign(this, { phase: 'easy', t: 0, v: Math.min(0, -f), steer: 0, dist: 0, dir: 1, want: 0, lim: 0, done: false });
  }
  /* The path of the main wheels with the present steering angle, for drawing. */
  ahead(n = 24) { const o = { mx: this.mx, mz: this.mz, h: this.h }, l = [[o.mx, o.mz]]; for (let i = 0; i < n; i++) { this.move(o, this.dir * 1.5); l.push([o.mx, o.mz]); } return l; }
  /* Where the tug stands: x, z and heading in degrees, or null. */
  tug() {
    if (!['connect', 'tow', 'leave'].includes(this.phase)) return null; const place = (steer, f, r) => { const a = this.h * R, b = a - steer, gx = this.mx + Math.sin(a) * BASE, gz = this.mz - Math.cos(a) * BASE; return { x: gx + Math.sin(b) * BAR + Math.sin(a) * f + Math.cos(a) * r, z: gz - Math.cos(b) * BAR - Math.cos(a) * f + Math.sin(a) * r, h: this.h + 180 - steer / R }; };
    const out = this.phase === 'leave', k = this.phase === 'connect' ? Math.min(1, this.t / 5) : out ? 1 - cl((this.t - 1) / (CLEAR - 1), 0, 1) : 1, u = 1 - k * k * (3 - 2 * k), q = place(this.steer, u * 9, u * (out ? 27 : 13)); q.h += -40 * Math.sin(Math.min(1, u * 1.6) * Math.PI / 2); return q;
  }
}
/* What the player should do now: { title, steps: [[key, text, done]], note } or null. */
export function guide(o) {
  const { push: b, sys, phys, atStand, moved } = o, s = sys.sw, brake = !!s.park, idle = !b.power, lever = idle ? [] : [['Ctrl', 'Qaz qollarını IDLE-a gətirin']], kmh = v => `${Math.abs(v * 3.6).toFixed(0)} km/saat`, cam = ['Enter', 'Yuxarıdan görünüş / kabin'];
  switch (b.phase) {
    case 'off': if (o.taxi && phys.onGround && phys.vel.length() * 3.6 > (o.fast ? 35 : 45)) return { title: 'Taksi üçün çox sürətlisiniz', steps: [['Ctrl', 'Qaz qollarını IDLE-a gətirin', idle], ['B', 'Əyləci basıb saxlayın']], note: 'Düz yolda 35 km/saata qədər, dönmədə 20 km/saata qədər gedin.' };
      if (b.done && !moved) return { title: 'Yol açıqdır, taksi edə bilərsiniz', steps: [...(sys.running ? [] : [['I', 'Mühərrikləri işə salın və N1 sabitləşənə qədər gözləyin']]), ['N', 'Dayanacaq əyləcini buraxın', !brake], ['Shift', 'Qısa toxunuşla az qaz verin, təyyarə tərpənən kimi Ctrl ilə IDLE-a qaytarın'], ['Q E', 'Yerdə sola və sağa dönün'], ['B', 'Əyləc (basıb saxlayın)']], note: `Sürət: ${Math.round(phys.vel.length() * 3.6)} km/saat. Taksidə 35-i keçməyin.` };
      if (atStand && !moved && phys.onGround) return { title: 'Dayanacaqdan çıxış: geri itələmə', steps: [...lever, ['Y', 'Yedək maşınını çağırın'], ...(b.easy ? [['N', 'Asan rejim: əyləci buraxın', !brake], ['S', 'Asan rejim: maşınsız geri gedin (basıb saxlayın)']] : [])], note: b.easy ? 'A / D quyruğu sola / sağa aparır.' : brake ? 'Qabaqda terminal var, qaz verməyin. A320 öz mühərriki ilə geri getmir.' : 'Əyləc buraxılıb: mühərriklər işləyirsə, təyyarə özü irəli sürünə bilər.' }; return null;
    case 'prep': case 'connect': return { title: 'Geri itələmədən əvvəl yoxlama', steps: [...lever, ...b.checklist], note: b.phase === 'prep' ? b.doors < 1 ? 'Qapılar bağlanır…' : 'Telekörpü ayrılır…' : 'Yedək maşını burun çarxına qoşulur…' };
    case 'tow': if (!b.ready && Math.abs(b.dist) < .5) return { title: 'Geri itələmədən əvvəl yoxlama', steps: [...lever, ...b.checklist], note: 'Hamısı ✓ olanda S ilə geri gedin.' };
      return { title: 'Geri itələmə', steps: [...lever, ['S', 'Geri (basıb saxlayın)'], ['W', 'İrəli çəkir'], ['A D', 'Quyruq sola / sağa'], ...(sys.running ? [] : [['I', 'Mühərrikləri işə salmaq olar']]), cam, ['N', 'Bitirmək üçün: dayanın və əyləci çəkin', brake], ['Y', 'Sonra maşını ayırın']], note: b.why || `${Math.abs(b.dist).toFixed(0)} m, ${kmh(b.v)}. Sarı xətt taksi yoluna aparır, mavi xətt indiki yolunuzdur.` };
    case 'easy': return { title: 'Asan rejim: geri hərəkət', steps: [['S', 'Geri (basıb saxlayın), buraxsanız dayanır'], ['A D', 'Quyruq sola / sağa'], cam], note: b.why || kmh(b.v) };
    case 'leave': return { title: 'Yedək maşını uzaqlaşır', steps: lever, note: 'Yol açılana qədər təyyarə yerində saxlanılır, gözləyin.' };
  } }
