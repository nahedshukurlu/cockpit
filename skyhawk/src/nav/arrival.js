/* The two airports as the game needs them: the landing runway, the taxi way to the stand, and the aircraft set up for the landing preparation. No rendering. */
import { FT, KT, tasOf } from '../sim/aircraft-data.js';
import { mapOf, toLL, toXZ, trueOf, wrap } from './geo.js';
import { Landing, SPEED, START, startFt } from './landing.js';
import { Taxi } from './taxi.js';
export const STAND = '813';   // my choice: free, near runway 06R, no size limit in the AIP
export function field(D) {
  const runways = D.runways.map((r, i) => { const [ax, az] = r.a, [bx, bz] = r.b, len = Math.hypot(bx - ax, bz - az), [idA, idB] = r.ref.split('/'); return { i, idA, idB, ax, az, bx, bz, len, width: r.w, dx: (bx - ax) / len, dz: (bz - az) / len, hdg: (Math.atan2(bx - ax, -(bz - az)) * 57.29578 + 360) % 360, elev: r.ea, dispA: 0 }; }), rw = runways.find(r => r.idA === '06R'), stands = D.stands.filter(s => s.src !== 'osm' && s.p.length > 1), stand = stands.find(s => s.ref === STAND);
  return { runways, rw, stand: STAND, ...ways(rw, [...D.taxi.map(t => t.p), ...D.lines], stand.p, .6), map: { aprons: D.aprons.map(a => a.p), taxi: D.taxi, halls: D.buildings.filter(b => /terminal/.test(b.k)).map(b => b.p) } };
}
/* Baku: runway 34, stand A02 at Terminal 1. runways: from src/world/airport.js or made from the same data; A: public/world/ubbb.json */
export function baku(A, runways, height) {
  const rw = { ...runways[0], elev: height(runways[0].ax, runways[0].az) }, s = A.stands.find(q => q.ref === 'A02'), p = s.pose ? [...s.p.slice(0, -1), [s.pose.x, s.pose.z]] : s.p;
  return { runways: runways.slice(0, 2), rw, stand: 'A02', height, wind: 340, ...ways(rw, A.taxi.map(t => t.p), p, 8), map: { aprons: A.apron.map(a => a.p), taxi: A.taxi, halls: [A.t1, ...A.t2] } };
}
/* near: how far from the centre line the drawn exits may start */
function ways(rw, lines, stand, near) {
  const g = new Taxi([...lines, stand]), st = (x, z) => [(x - rw.ax) * rw.dx + (z - rw.az) * rw.dz, -(x - rw.ax) * rw.dz + (z - rw.az) * rw.dx], end = stand.at(-1), ban = (x, z) => { const [s, t] = st(x, z); return Math.abs(t) < .4 && s > -20 && s < rw.len + 20; };
  /* From the runway: the next exit ahead that leads to the stand. From elsewhere: the nearest line. */
  const way = (x, z, hdg) => { const [s, t] = st(x, z), u = Math.sin(hdg / 57.29578), v = -Math.cos(hdg / 57.29578); let list = []; if (Math.abs(t) < 28 && s > 0 && s < rw.len) { list = g.n.map((p, i) => ({ i, q: st(...p) })).filter(o => Math.abs(o.q[1]) < near && o.q[0] > s + 60).map(o => ({ i: o.i, h: rw.hdg, c: o.q[0] - s })); } else list = g.n.map((p, i) => ({ i, d: Math.hypot(p[0] - x, p[1] - z), f: (p[0] - x) * u + (p[1] - z) * v })).filter(o => o.d < 160 && o.f > 10).sort((a, b) => a.d - b.d).slice(0, 12).map(o => ({ i: o.i, h: hdg, c: o.d * 2 })); const r = list.length && g.way(list, end, ban); return r ? [[x, z], ...r.p] : null; };
  const e = stand.at(-1), f = stand.at(-2), l = Math.hypot(e[0] - f[0], e[1] - f[1]); return { way, pose: end, park: { x: e[0], z: e[1], dx: (e[0] - f[0]) / l, dz: (e[1] - f[1]) / l } };
}
/* Changes the map under a flying aircraft (Istanbul to Baku) without changing its place on the earth, its true direction or its speed. change: function that switches the map. Returns the turn in degrees. */
export function rebase(p, m, change) {
  const ll = toLL(p.pos.x, p.pos.z), t = trueOf(p.heading, p.pos.x, p.pos.z); change(); const [x, z] = toXZ(ll), d = wrap(mapOf(t, x, z) - p.heading), q = p.q.clone().set(0, Math.sin(-d / 114.59156), 0, Math.cos(d / 114.59156)); p.pos.x = x; p.pos.z = z; p.vel.applyQuaternion(q); p.wind.applyQuaternion(q); p.q.premultiply(q); for (const n of m.route.points) n.xz = toXZ(n.ll); m.look(); return d;
}
/* o: { p, s, k, a, m }: the aircraft flies 120 s on the autopilot to the starting point, so nothing moves suddenly when the player gets it. Wind must be set before. */
export function arrive(o, F, st, height, wind = null) {
  const { p, s, k, a, m } = o, r = F.rw, Y0 = startFt(r), w = s.sw, v = tasOf(SPEED[0] * KT, Y0 * FT), T = 120, h = 1 / 240; s.hot(); Object.assign(w, { flaps: 0, gear: 0, brk: 0, arm: 1, abrk: 0, park: 0, trim: 0, thr: [25, 25] }); s.flap = s.slat = s.gear = s.spoil = 0; s.landed = s.gnd = false; s.air = 60; s.la = undefined; s.fob = st.fob; s.trans = false; Object.assign(p.ctl, { pitch: 0, roll: 0, yaw: 0, trim: 0, flap: 0, gear: 0, spoil: 0, brakeL: 0, brakeR: 0, park: false }); p.fuelKg = st.fob; if (wind) p.wind.copy(wind);
  const at = d => [r.ax - r.dx * d, r.az - r.dz * d]; p.place(...at(START), r.hdg, 0, v); p.pos.y = Y0 * FT; p.touch = null; p.touchArmed = true; p.scrape = false; for (const e of s.e) e.n1 = 48; k.reset(); a.reset(); Object.assign(s.fcu, { nav: 1, mSpd: 1, mAlt: 1, spd: SPEED[0], alt: Y0, fd: 1 }); p.gh = height(p.pos.x, p.pos.z); p.q.multiply(p.q.clone().set(Math.sin(.026), 0, 0, Math.cos(.026))); k.reset(); a.n1 = 48; a.press(); m.clock = st.clock; m.warp = 1; a.track = r.hdg; a.path = null;
  for (let i = 0; i < T / h; i++) { a.track = r.hdg; a.step(h); k.step(h); s.step(h); p.step(h); } const u = p.pos.x - r.ax, q = p.pos.z - r.az, d = -(u * r.dx + q * r.dz), t = -u * r.dz + q * r.dx; p.pos.x += r.dx * (d - START) + r.dz * t; p.pos.z += r.dz * (d - START) - r.dx * t; p.pos.y = Y0 * FT; p.gh = height(p.pos.x, p.pos.z); s.fob = p.fuelKg = st.fob; s.la = undefined; k.reset(); k.keys.clear(); return new Landing(m, r, { way: F.way, stand: F.stand });
}
