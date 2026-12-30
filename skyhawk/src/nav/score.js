/* Comfort during the flight and the result of the mission: stars and money. No rendering, so it also runs in tests. The money is game money, the limits are chosen for the game. */
const cl = (v, a, b) => Math.min(b, Math.max(a, v));
export const SOFT = 250, FIRM = 450, CALM = 80, PAY = { base: 12000, star: 1500, fuel: 1.5, again: 1000 };
export class Score {
  constructor(p) { this.p = p; this.start(); }
  start() { this.lost = { turn: 0, bump: 0, steep: 0, brake: 0 }; this.g = 1; this.air = 0; this.wait = 0; this.v = null; this.tries = 0; }
  get comfort() { return cl(100 - Object.values(this.lost).reduce((a, b) => a + b, 0), 0, 100); }
  /* Points are lost for each second outside what passengers hardly notice. hand: the player flies; what the autopilot does is not counted. */
  step(dt, hand = true) {
    const p = this.p, l = this.lost, over = (v, lim, k) => Math.max(0, v - lim) * k * dt; if (p.onGround) { this.air = 0; this.g = 1; const v = Math.hypot(p.vel.x, p.vel.z), a = this.v === null ? 0 : (this.v - v) / Math.max(dt, 1e-3); this.v = v; this.a = (this.a || 0) + (a - (this.a || 0)) * Math.min(1, dt * 2); l.brake += over(this.a, 4.2, 2); return; }
    this.v = null; this.a = 0; this.air += dt; this.g += (p.g - this.g) * Math.min(1, dt * 3); if (!hand) this.wait = 2; else if (this.wait > 0) this.wait -= dt; if (this.air < 3 || this.wait > 0) return; l.bump += over(Math.abs(this.g - 1), .25, 20); l.turn += over(Math.abs(p.bank), 30, .5); l.steep += over(p.pitch, 18, .5) + over(-p.pitch, 7, .8);
  }
  /* For "try again": what was lost in the failed approach does not count, the additional approach costs money. */
  save() { return { ...this.lost }; }
  load(s) { this.lost = { ...s }; this.air = 0; this.g = 1; this.v = null; this.tries++; }
}
/* m: the mission after the landing */
export function result(m) {
  const L = m.land, vs = Math.round(L.vs || 0), at = L.touch.at, min = Math.round((at - m.sched) / 60000), lost = { ...m.score.lost, land: Math.max(0, vs - 300) / 12 }, comfort = Math.round(cl(m.score.comfort - lost.land, 0, 100)), worst = Object.entries(lost).sort((a, b) => b[1] - a[1])[0], WHAT = { turn: 'kəskin dönmə', bump: 'silkələnmə', steep: 'çox dik burun', brake: 'sərt əyləc', land: 'sərt toxunma' };
  const n3 = v => Math.round(v).toLocaleString('ru').replace(/\s/g, ' '), goals = [['Sərnişinlər çatdırıldı', true], ['Vaxtında çatma', min <= 5], [`Rahatlıq ${CALM} % və yuxarı`, comfort >= CALM], [`Sərt olmayan toxunma, ${FIRM} fut/dəq-ə qədər`, vs <= FIRM], [`Yumşaq toxunma, ${SOFT} fut/dəq-ə qədər`, vs <= SOFT]], stars = goals.filter(g => g[1]).length;
  const burnt = Math.max(0, m.fob0 - m.s.fob), money = [['Uçuş haqqı', PAY.base], [`Ulduzlar: ${stars} × ${n3(PAY.star)}`, stars * PAY.star], [`Yanacaq: ${n3(burnt)} kq`, -Math.round(burnt * PAY.fuel)]]; if (m.score.tries) money.push([`Təkrar yaxınlaşma: ${m.score.tries}`, -m.score.tries * PAY.again]);
  return { to: m.to, pax: m.p.payload / 100, at, late: min > 5 ? `${min} dəq gec` : min < -5 ? `${-min} dəq tez` : 'vaxtında', onTime: min <= 5, comfort, worst: comfort < 95 ? WHAT[worst[0]] : null, vs, touch: vs <= 120 ? 'çox yumşaq' : vs <= SOFT ? 'yumşaq' : vs <= FIRM ? 'orta' : 'sərt', goals, stars, money, total: money.reduce((a, b) => a + b[1], 0) };
}
