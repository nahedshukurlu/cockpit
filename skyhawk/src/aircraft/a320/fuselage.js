/* Fuselage of the A320: 37.57 m long, 3.95 m wide, 4.14 m high. */
import * as T from 'three';
import { curve, loft, outward, merge, cap } from './geometry.js';
export const LEN = 37.57, GROUND = -3.85;      // GROUND: height of the tyre contact below the fuselage centre line
const RAD = Math.PI / 180;

// The nose is blunt, so its first metre is described against sqrt(z)
const nose = pts => { const f = curve(pts.map(([z, v]) => [Math.sqrt(z), v])); return z => f(Math.sqrt(Math.max(0, z))); };
const topN = nose([[0, -.62], [.05, -.38], [.2, -.14], [.6, .15], [1.1, .34], [1.7, .52], [2.2, .88], [2.75, 1.27], [3.3, 1.53], [4.2, 1.81], [5.2, 1.98], [6.6, 2.07]]);
const botN = nose([[0, -.62], [.05, -.86], [.2, -1.09], [.6, -1.38], [1.2, -1.6], [2, -1.74], [3.2, -1.92], [4.6, -2.03], [6.2, -2.07]]);
const widN = nose([[0, 0], [.05, .28], [.2, .55], [.6, .9], [1.1, 1.15], [1.7, 1.36], [2.4, 1.51], [3.3, 1.71], [4.6, 1.88], [6.4, 1.975]]);
const topT = curve([[23, 2.07], [29, 2.05], [32, 1.93], [34.5, 1.68], [36.5, 1.36], [LEN, 1.13]]);
const botT = curve([[23, -2.07], [25, -2], [27, -1.74], [29, -1.3], [32, -.52], [34.5, .1], [36.5, .53], [LEN, .74]]);
const widT = curve([[23, 1.975], [26, 1.9], [28.5, 1.65], [31, 1.24], [33.5, .82], [35.5, .5], [37, .27], [LEN, .18]]);
const midN = curve([[0, -.62], [1, -.5], [2.5, -.27], [4.5, -.08], [6.4, 0]]), midT = curve([[23, 0], [27, .14], [31, .62], [34.5, .88], [LEN, .935]]);
const pick = (n, t, c) => z => z < 7 ? n(z) : z > 23 ? t(z) : c;
export const top = pick(topN, topT, 2.07), bottom = pick(botN, botT, -2.07), width = pick(widN, widT, 1.975), middle = pick(midN, midT, 0);

/* Point on the skin. deg: 0 right, 90 top, 180 left, 270 bottom. off: distance above the skin. */
export function skin(z, deg, off = 0) {
  const at = (z, a) => { const c = Math.cos(a), s = Math.sin(a), m = middle(z); return new T.Vector3(width(z) * c, m + s * (s > 0 ? top(z) - m : m - bottom(z)), z); };
  const a = deg * RAD, p = at(z, a); if (!off) return p.toArray();
  const n = at(z, a + .01).sub(at(z, a - .01)).cross(at(z + .02, a).sub(at(Math.max(.001, z - .02), a))); n.normalize(); if (n.x * Math.cos(a) + n.y * Math.sin(a) < 0) n.negate();
  return p.addScaledVector(n, off).toArray();
}
/* Skin angle at height y on the right side. */
export const degAt = (z, y) => { const m = middle(z), s = (y - m) / (y > m ? top(z) - m : m - bottom(z)); return Math.asin(Math.max(-1, Math.min(1, s))) / RAD; };

/* Curved sheet that follows the skin between four corners [z, deg]; round trims the corners. */
export function sheet(q, off, { n = 10, round = .16 } = {}) {
  const rows = []; for (let i = 0; i <= n; i++) {
    const v = i / n, e = Math.min(v, 1 - v), inset = e < round ? (round - Math.sqrt(Math.max(0, round * round - (round - e) ** 2))) : 0, row = [];
    for (let j = 0; j <= n; j++) { const u = inset + (1 - 2 * inset) * j / n, b = k => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v; rows[i] = row; row.push(skin(b(0), b(1), off)); }
  }
  return outward(loft(rows), [0, 0, q[0][0] + .6]);
}

export function buildFuselage() {
  const zs = []; for (let i = 0; i <= 44; i++) zs.push(7 * (i / 44) ** 2); for (let z = 8; z < 23; z += 1) zs.push(z); for (let i = 0; i <= 44; i++) zs.push(23 + (LEN - 23) * i / 44);
  const seg = 96, ring = z => Array.from({ length: seg + 1 }, (_, j) => skin(z, j / seg * 360)), uv = (i, j) => [zs[i] / LEN, j / seg];
  return outward(loft(zs.map(ring), { closed: true, uv }), [0, 0, 18]);
}
export const apuRing = () => { const r = Array.from({ length: 33 }, (_, j) => skin(LEN, j / 32 * 360)); return outward(cap(r.map(p => [p[0], p[1], p[2] + .002])), [0, .9, 36]); };

/* Wing-to-body fairing under the belly. */
export function buildFairing() {
  const w = curve([[10.6, 1.3], [12, 1.85], [13.6, 2.2], [18.8, 2.24], [20.6, 2.02], [22.2, 1.4]]), b = curve([[10.6, -2.03], [12, -2.24], [13.6, -2.42], [18.8, -2.44], [20.6, -2.26], [22.2, -2.03]]), t = curve([[10.6, -1.7], [12, -1.35], [13.6, -.95], [18.8, -.95], [20.6, -1.25], [22.2, -1.7]]);
  const rings = []; for (let i = 0; i <= 40; i++) { const z = 10.6 + 11.6 * i / 40, W = w(z), B = b(z), H = t(z), m = (H + B) / 2; rings.push(Array.from({ length: 49 }, (_, j) => { const a = j / 48 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = .62; return [W * Math.sign(c) * Math.abs(c) ** k, m + (H - m) * Math.sign(s) * Math.abs(s) ** k, z]; })); }
  return outward(loft(rings, { closed: true }), [0, -1.7, 16.4]);
}

const Y = (z, y) => [z, degAt(z, y)];
/* Right-hand flight-deck panes, corners as [z, deg]: front windshield, sliding window, rear side window. */
export const PANES = [
  [[1.78, 88.4], Y(2.2, .47), Y(3.02, 1.17), [2.68, 88.2]],
  [Y(2.29, .47), Y(3.2, .5), Y(3.45, 1.2), Y(3.1, 1.17)],
  [Y(3.29, .5), Y(4.02, .6), Y(3.92, 1.1), Y(3.54, 1.19)]
];
/* Flight-deck glazing: two windshields and two side windows each side, plus the 21-inch pitch cabin windows. */
export function buildWindows() {
  const glass = [], frame = [], panes = PANES;
  for (const p of panes) for (const s of [0, 1]) {
    const q = s ? p.map(([z, d]) => [z, 180 - d]) : p, c = [0, 1].map(k => q.reduce((a, b) => a + b[k] / 4, 0)), big = q.map(([z, d]) => { const L = Math.hypot(z - c[0], (d - c[1]) / 45) || 1; return [z + (z - c[0]) / L * .05, d + (d - c[1]) / L * .05]; });
    frame.push(sheet(big, .004, { round: .08 })); glass.push(sheet(q, .009, { round: .08 }));
  }
  const cabin = [], z = []; for (let k = 0; k < 43; k++) z.push(6.35 + k * .5334);
  for (const c of z) for (const s of [0, 1]) { const q = [[c - .115, 7.8], [c + .115, 7.8], [c + .115, 17.4], [c - .115, 17.4]].map(([a, d]) => [a, s ? 180 - d : d]); cabin.push(sheet(q, .004, { n: 10, round: .34 })); }
  return { glass: merge(glass), frame: merge(frame), cabin: merge(cabin), z };
}
