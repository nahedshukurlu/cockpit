/* Pushback by a tug. The tug holds the nose wheel and moves the aircraft along an exact path; the flight model still carries the weight on the wheels.
   Phases: off -> connect -> ready (waits for the parking brake to be released) -> push -> stop -> hold -> leave -> off. */
const R = Math.PI / 180, cl = (v, a, b) => Math.min(b, Math.max(a, v));
export const BASE = 12.64, AFT = .5, SPEED = 5 / 3.6, STEER = 30 * R, BAR = 8.7;   // wheelbase, main wheels behind the reference point, m/s, rad, nose wheel to tug centre
export class Pushback {
  /* blocked(x, z, hdg): text when the aircraft would touch something or leave the pavement, else null */
  constructor(phys, sys, blocked = () => null) { Object.assign(this, { p: phys, s: sys, blocked }); this.reset(); }
  reset() { this.phase = 'off'; this.t = 0; this.v = 0; this.steer = 0; this.dist = 0; this.why = ''; this.done = false; this.chk = 0; }
  get active() { return this.phase !== 'off'; }
  /* The button: call the tug, stop, or go on. Returns a message for the player when it cannot be done. */
  press() {
    const p = this.p;
    if (this.phase === 'push') { this.phase = 'stop'; this.why = ''; return null; }
    if (this.phase === 'hold' || this.phase === 'stop') { if (this.s.sw.park) return 'Əvvəlcə N ilə dayanacaq əyləcini buraxın'; const b = this.blocked(this.mx, this.mz, this.h, true); if (b) return b; this.phase = 'push'; this.why = ''; return null; }
    if (this.phase !== 'off') return null;
    if (!p.onGround || p.vel.length() > .5) return 'Yedək maşını yalnız təyyarə yerdə tam dayananda qoşulur';
    if (this.s.sw.thr.some(t => Math.abs(t) > 1)) return 'Əvvəlcə qaz qollarını IDLE vəziyyətinə gətirin (Ctrl)';
    this.h = p.heading; const a = this.h * R; this.mx = p.pos.x - Math.sin(a) * AFT; this.mz = p.pos.z + Math.cos(a) * AFT; const b = this.blocked(this.mx, this.mz, this.h, true); if (b) return b;
    this.reset(); this.phase = 'connect'; return null;
  }
  /* Runs after the flight model step. turn: -1 nose left .. 1 nose right */
  step(dt, turn = 0) {
    if (this.phase === 'off') return; const p = this.p, s = this.s.sw; this.t += dt; if (p.crashed) return this.reset();
    const go = n => { this.phase = n; this.t = 0; }, power = s.thr.some(t => Math.abs(t) > 1);
    if (this.phase === 'connect' && this.t > 6) go('ready');
    if (this.phase === 'ready' && !s.park && !power && this.t > .8) go('push');
    if (this.phase === 'push') {
      if (s.park || p.ctl.brakeL > .3) { this.why = 'Əyləc basıldı, maşın dayandı'; go('stop'); } else if (power) { this.why = 'Qaz verildi, maşın dayandı. Qaz qollarını IDLE-a gətirin'; go('stop'); }
      else if ((this.chk += dt) > .1) { this.chk = 0; const a = this.h * R, b = this.blocked(this.mx - Math.sin(a) * 2, this.mz + Math.cos(a) * 2, this.h); if (b) { this.why = b; go('stop'); } }
    }
    const moving = this.phase === 'push', rate = moving ? .35 : s.park ? 2.5 : 1; this.v += cl((moving ? SPEED : 0) - this.v, -rate * dt, rate * dt);
    if (this.phase === 'stop' && this.v < .001) { this.v = 0; go('hold'); } if (this.phase === 'hold' && s.park) go('leave'); if (this.phase === 'leave' && this.t > 7) { this.reset(); this.done = true; return; }
    if (this.phase === 'leave') return;
    this.steer += cl((moving ? turn * STEER : this.steer) - this.steer, -.35 * dt, .35 * dt); const w = this.v / BASE * Math.tan(this.steer), a0 = this.h * R + w * dt / 2; this.h = (this.h + w * dt / R + 360) % 360; this.mx -= Math.sin(a0) * this.v * dt; this.mz += Math.cos(a0) * this.v * dt; this.dist += this.v * dt;
    const a = this.h * R; p.pos.x = this.mx + Math.sin(a) * AFT; p.pos.z = this.mz - Math.cos(a) * AFT; p.vel.x = -Math.sin(a) * this.v; p.vel.z = Math.cos(a) * this.v; p.w.y = -w;
    const e = ((this.h - p.heading + 540) % 360 - 180) * R, c = Math.cos(e / 2), n = -Math.sin(e / 2), q = p.q; q.set(c * q.x + n * q.z, c * q.y + n * q.w, c * q.z - n * q.x, c * q.w - n * q.y).normalize();   // turn about the vertical, keep the tilt
  }
  /* Where the tug stands: x, z and heading in degrees, or null. */
  tug() {
    if (this.phase === 'off') return null; const place = (steer, f, r) => { const a = this.h * R, b = a - steer, gx = this.mx + Math.sin(a) * BASE, gz = this.mz - Math.cos(a) * BASE; return { x: gx + Math.sin(b) * BAR + Math.sin(a) * f + Math.cos(a) * r, z: gz - Math.cos(b) * BAR - Math.cos(a) * f + Math.sin(a) * r, h: this.h + 180 - steer / R }; };
    const k = this.phase === 'connect' ? Math.min(1, this.t / 5) : this.phase === 'leave' ? 1 - Math.min(1, Math.max(0, this.t - 1) / 6) : 1, u = 1 - k * k * (3 - 2 * k), q = place(this.steer, u * 9, u * 13); q.h += -40 * Math.sin(Math.min(1, u * 1.6) * Math.PI / 2); return q;
  }
}
/* What the player should do now: { title, steps: [[key, text, done]], note } or null. */
export function guide(o) { const { push: b, sys, phys, atStand, moved } = o, s = sys.sw, brake = !!s.park, idle = !s.thr.some(t => Math.abs(t) > 1);
  switch (b.phase) {
    case 'off': if (o.taxi && phys.onGround && phys.vel.length() * 3.6 > (o.fast ? 35 : 45)) return { title: 'Taksi üçün çox sürətlisiniz', steps: [['Ctrl', 'Qaz qollarını IDLE-a gətirin', idle], ['B', 'Əyləci basıb saxlayın']], note: 'Düz yolda 35 km/saata qədər, dönmədə 20 km/saata qədər gedin.' }; if (b.done && !moved) return { title: 'Yedək maşını ayrıldı, indi özünüz hərəkət edin', steps: [...(sys.running ? [] : [['I', 'Mühərrikləri işə salın və N1 sabitləşənə qədər gözləyin']]), ['N', 'Dayanacaq əyləcini buraxın', !brake], ['Shift', 'Qısa toxunuşla az qaz verin, təyyarə tərpənən kimi Ctrl ilə IDLE-a qaytarın'], ['Q E', 'Yerdə sola və sağa dönün'], ['B', 'Əyləc (basıb saxlayın)']], note: `Sürət: ${Math.round(phys.vel.length() * 3.6)} km/saat. Taksidə 35-i keçməyin.` };
      if (atStand && !moved && phys.onGround) return { title: 'Dayanacaqdan çıxış: geri itələmə', steps: [...(idle ? [] : [['Ctrl', 'Qaz qollarını IDLE-a gətirin']]), ['Y', 'Yedək maşınını çağırın'], ['N', 'Maşın qoşulandan sonra dayanacaq əyləcini buraxın']], note: brake ? 'Qabaqda terminal var, qaz verməyin.' : 'Əyləc buraxılıb: mühərriklər işləyirsə, təyyarə özü irəli sürünə bilər.' }; return null;
    case 'connect': return { title: 'Yedək maşını burun çarxına qoşulur', steps: [], note: 'Bir neçə saniyə gözləyin, qaza toxunmayın.' };
    case 'ready': return { title: 'Yedək maşını qoşuldu', steps: [...(idle ? [] : [['Ctrl', 'Qaz qollarını IDLE-a gətirin']]), ['N', 'Dayanacaq əyləcini buraxın, hərəkət özü başlayacaq', !brake]] };
    case 'push': return { title: 'Geri itələnir', steps: [['Q', 'Burnu sola döndərir (basıb saxlayın)'], ['E', 'Burnu sağa döndərir (basıb saxlayın)'], ['Y', 'Dayandırır'], ['N', 'Təcili dayandırır']], note: `${Math.round(b.dist)} m, ${(b.v * 3.6).toFixed(0)} km/saat. ` + (b.dist < 25 ? 'Hələlik düz gedin, dönmək üçün yer açılsın.' : b.dist < 60 ? 'Yer var, istədiyiniz tərəfə dönə bilərsiniz. V xarici görünüşdür.' : 'Burun getmək istədiyiniz yola baxırsa, Y ilə dayandırın.') };
    case 'stop': return { title: 'Dayanır', steps: [], note: b.why };
    case 'hold': return { title: 'Təyyarə dayandı', steps: [['N', 'Dayanacaq əyləcini çəkin, maşın ayrılsın'], ['Y', 'Geri itələməyə davam edin']], note: b.why };
    case 'leave': return { title: 'Yedək maşını uzaqlaşır', steps: [], note: 'Yol açılana qədər əyləci buraxmayın.' };
  } }
