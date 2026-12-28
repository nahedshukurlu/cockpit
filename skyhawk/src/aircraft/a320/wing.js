/* Wing (34.1 m basic span, 35.8 m with sharklets), tailplane and fin, with every moving surface as its own part. */
import { curve, loft, cap, outward, merge } from './geometry.js';
import { top } from './fuselage.js';
const RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t;

/* Airfoil: NACA thickness form with a closed trailing edge and a little aft camber. s: +1 upper, -1 lower. */
const foil = (f, t, s, camber = .014) => s * 5 * t * (.2969 * Math.sqrt(f) - .126 * f - .3516 * f * f + .2843 * f ** 3 - .1036 * f ** 4) + camber * 4 * f * (1 - f) * (.6 + .8 * f);

/* A lifting surface is a function (span position, chord fraction, side) -> point. */
export const KINK = 6.4, TIP = 16.9;
const le = x => 12.4 + .52 * x, te = x => x < KINK ? 19.5 + .02 * x : 19.628 + (x - KINK) * .298;
const wy = x => -1.42 + .089 * x + .0013 * x * x, wt = curve([[0, .152], [KINK, .12], [TIP, .108]]), tw = curve([[0, 3.4], [KINK, 1.2], [TIP, -.8]]);
export const chord = x => te(x) - le(x);
export const wingAt = (x, f, s, off = 0) => { const c = chord(x), a = tw(x) * RAD, dz = (f - .25) * c, dy = foil(f, wt(x), s) * c + s * off; return [x, wy(x) + dy * Math.cos(a) - dz * Math.sin(a), le(x) + .25 * c + dz * Math.cos(a) + dy * Math.sin(a)]; };
const planUV = (i, j, p) => [Math.abs(p[0]) / 18, (p[2] - 12) / 12];

const HT = { r: .35, t: 6.225 }, hle = x => 31.45 + .66 * x, hc = x => lerp(4.0, 1.32, x / HT.t);
const tailAt = (x, f, s, off = 0) => [x, .78 + .105 * x + foil(f, .1, s, 0) * hc(x) + s * off, hle(x) + f * hc(x)];
const FIN = { y0: 1.55, y1: 7.91 }, fc = y => lerp(6.05, 1.95, (y - FIN.y0) / (FIN.y1 - FIN.y0)), fle = y => 29.15 + .87 * (y - FIN.y0);
const finAt = (y, f, s, off = 0) => [foil(f, .1, s, 0) * fc(y) + s * off, y, fle(y) + f * fc(y)];
const finUV = (i, j, p) => [(p[2] - 28.5) / 9, (p[1] - 1) / 7];

const span = (a, b, step = .8) => { const n = Math.max(1, Math.ceil((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
const fr = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return a + (b - a) * (a === 0 ? t * t : t); });

/* Closed piece of a surface between two span stations and two chord fractions. nose: rounds the hidden front of a flap or aileron. */
function piece(S, x0, x1, f0, f1, { uv = planUV, n = 22, nose = 0 } = {}) {
  const X = span(x0, x1), F = fr(f0, f1, n), skinRing = x => [...F.slice().reverse().map(f => S(x, f, 1)), ...(f0 === 0 ? F.slice(1) : F).map(f => S(x, f, -1))];
  const out = [];
  if (f0 === 0) out.push(loft(X.map(skinRing), { uv }));
  else {
    out.push(loft(X.map(x => F.map(f => S(x, f, 1))), { uv }), loft(X.map(x => F.map(f => S(x, f, -1))), { uv }));
    out.push(loft(X.map(x => { const a = S(x, f0, 1), b = S(x, f0, -1), d = S(x, f0 - .01, 1)[2] - a[2]; return Array.from({ length: 9 }, (_, i) => { const t = i / 8, k = Math.sin(t * Math.PI) * nose; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) + (nose ? k * Math.sign(d) : 0)]; }); }), { uv }));
  }
  if (f1 < 1) out.push(loft(X.map(x => [S(x, f1, 1), S(x, f1, -1)]), { uv }));
  for (const x of [x0, x1]) out.push(cap([...skinRing(x), skinRing(x)[0]], uv));
  // each strip is turned outward from the middle of the piece at that span
  const xm = (x0 + x1) / 2, fm = (f0 + f1) / 2, a = S(xm, fm, 1), b = S(xm, fm, -1), mid = [0, 1, 2].map(k => (a[k] + b[k]) / 2);
  return merge(out.map(g => sided(g, S, fm, mid)));
}
/* Orientation test that also works on long swept parts: compare with the local centre line. */
function sided(g, S, fm, mid) {
  const p = g.attributes.position, n = g.attributes.normal, vertical = S === finAt; let s = 0;
  for (let i = 0; i < p.count; i++) { const x = vertical ? p.getY(i) : p.getX(i), a = S(x, fm, 1), b = S(x, fm, -1), c = [0, 1, 2].map(k => (a[k] + b[k]) / 2), ax = vertical ? 1 : 0; const d = [p.getX(i) - c[0], p.getY(i) - c[1], p.getZ(i) - c[2]]; d[ax] = (x - mid[ax]) * 1; const flat = Math.abs(ax ? n.getY(i) : n.getX(i)) > .9; s += flat ? d[ax] * (ax ? n.getY(i) : n.getX(i)) : d[0] * n.getX(i) * (ax ? 1 : 0) + d[1] * n.getY(i) * (ax ? 0 : 1) + d[2] * n.getZ(i); }
  if (s < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } const a = n.array; for (let i = 0; i < a.length; i++) a[i] = -a[i]; }
  return g;
}
/* Thin plate lying on the upper skin (spoilers). */
function plate(x0, x1, f0, f1) {
  const X = span(x0, x1), F = fr(f0, f1, 6), up = loft(X.map(x => F.map(f => wingAt(x, f, 1, .012))), { uv: planUV }), dn = loft(X.map(x => F.map(f => wingAt(x, f, 1, -.03))), { uv: planUV });
  const edge = loft(X.map(x => [wingAt(x, f1, 1, .012), wingAt(x, f1, 1, -.03)]), { uv: planUV }); const lift = (g, s) => { const n = g.attributes.normal; let t = 0; for (let i = 0; i < n.count; i++) t += n.getY(i); if (t * s < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } n.array.forEach((v, i) => { n.array[i] = -v; }); } return g; };
  return merge([lift(up, 1), lift(dn, -1), edge]);
}

function sharklet() {
  const r = .7, a0 = 6.5 * RAD, a1 = 79 * RAD, arc = r * (a1 - a0), straight = 1.86, P = arc + straight, rings = [], c0 = chord(TIP), base = wingAt(TIP, .25, 1), base2 = wingAt(TIP, .25, -1), y0 = (base[1] + base2[1]) / 2 - foil(.25, 0, 1) * c0, tcA = tw(TIP) * RAD;
  const c = curve([[0, c0], [arc, 1.2], [P * .8, .74], [P, .42]]), zl = curve([[0, 0], [arc, .52], [P, 2.02]]);
  for (let i = 0; i <= 26; i++) {
    const s = P * (i / 26), a = Math.min(a1, a0 + s / r), t = Math.max(0, s - arc), px = TIP + r * (Math.sin(a) - Math.sin(a0)) + t * Math.cos(a1), py = y0 + r * (Math.cos(a0) - Math.cos(a)) + t * Math.sin(a1), C = c(s), th = lerp(.108, .085, s / P), F = fr(0, 1, 18), k = Math.max(0, 1 - s / arc);
    const pt = (f, side) => { const h = foil(f, th, side) * C, dz = (f - .25) * C, tilt = dz * Math.sin(tcA) * k; return [px - Math.sin(a) * h, py + Math.cos(a) * h - tilt, le(TIP) + zl(s) + f * C]; };
    rings.push([...F.slice().reverse().map(f => pt(f, 1)), ...F.slice(1).map(f => pt(f, -1))]);
  }
  const uv = (i, j, p) => [i / 26, j / 36], g = loft(rings, { uv }), n = g.attributes.normal, mid = 19 + 37 * 3 + 12; if (n.getY(37 * 1 + 9) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } n.array.forEach((v, i) => { n.array[i] = -v; }); }
  return { skin: merge([g, cap([...rings[26], rings[26][0]], uv)]), tip: rings[26][18], root: wingAt(TIP, .02, 1) };
}

/* Right-hand parts; the builder mirrors them for the left. Each moving part carries its hinge line. */
export function buildWing() {
  const W = wingAt, H = (f, s, a, b, dy = 0) => [a, b].map(x => { const p = W(x, f, s); return [p[0], p[1] + dy, p[2]]; });
  const fixed = [piece(W, 0, 2.2, 0, 1), piece(W, 2.2, KINK, .015, .73), piece(W, KINK, 13.1, .015, .73), piece(W, 13.1, 16.45, .015, .755), piece(W, 16.45, TIP, 0, 1)];
  const flaps = [[2.24, KINK - .02], [KINK + .02, 13.06]].map(([a, b]) => ({ geo: piece(W, a, b, .735, 1, { nose: .1, n: 10 }), hinge: H(.76, -1, a, b, -.12) }));
  const slats = [[2.3, 5.05], [6.45, 8.9], [8.93, 11.4], [11.43, 13.9], [13.93, 16.42]].map(([a, b]) => ({ geo: slat(a, b), hinge: H(.12, -1, a, b, -.25) }));
  const spoilers = [[3.1, 6.1], [6.75, 8.25], [8.3, 9.8], [9.85, 11.35], [11.4, 12.9]].map(([a, b]) => ({ geo: plate(a, b, .58, .73), hinge: H(.58, 1, a, b) }));
  const aileron = { geo: piece(W, 13.14, 16.41, .76, 1, { nose: .06, n: 8 }), hinge: H(.77, 1, 13.14, 16.41, -.04) };
  return { fixed: merge(fixed), flaps, slats, spoilers, aileron, sharklet: sharklet(), tracks: [5.35, 9.0, 12.2].map(track) };
}
/* Slat: the nose of the airfoil, a few millimetres proud of the fixed leading edge it covers. */
function slat(a, b) {
  const X = span(a, b), up = fr(0, .135, 12), dn = fr(0, .05, 6), ring = x => [...up.slice().reverse().map(f => wingAt(x, f, 1, .008)), ...dn.slice(1).map(f => wingAt(x, f, -1, .008))].map(([x, y, z], i) => [x, y, z - .012]);
  const g = loft(X.map(ring), { uv: planUV }), back = loft(X.map(x => { const r = ring(x), p = r[0], q = r[r.length - 1], m = wingAt(x, .06, 1, -.1 * chord(x) * .35); return [p, m, q]; }), { uv: planUV }), n = g.attributes.normal, k = 4;
  if (n.getY(k) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } n.array.forEach((v, i) => { n.array[i] = -v; }); }
  return merge([g, back, ...[a, b].map(x => cap([...ring(x), ring(x)[0]], planUV))]);
}
/* Flap track fairing (the canoe under the wing). */
function track(x) {
  const c = chord(x), z0 = wingAt(x, .42, -1)[2], z1 = wingAt(x, 1, -1)[2] + .55, L = z1 - z0, w = curve([[0, .02], [.25, .15], [.6, .17], [.9, .08], [1, .01]]), h = curve([[0, .03], [.3, .3], [.6, .34], [.88, .17], [1, .02]]), rings = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, z = z0 + L * t, f = Math.min(.98, .42 + (z - z0) / c), y = wingAt(x, f, -1)[1] - (t > .75 ? (t - .75) * .25 : 0); rings.push(Array.from({ length: 21 }, (_, j) => { const a = j / 20 * Math.PI * 2, s = Math.sin(a); return [x + Math.cos(a) * w(t), y - .04 + (s > 0 ? s * .08 : s * h(t)), z]; })); }
  return outward(loft(rings, { closed: true }), [x, wingAt(x, .7, -1)[1] - .15, z0 + L / 2]);
}

export function buildTail() {
  const S = tailAt, hinge = (S, f, a, b) => [a, b].map(q => { const u = S(q, f, 1), l = S(q, f, -1); return [0, 1, 2].map(k => (u[k] + l[k]) / 2); });
  const stab = merge([piece(S, HT.r, 5.95, 0, .69, { n: 18 }), piece(S, 5.95, HT.t, 0, 1, { n: 18 })]), elevator = { geo: piece(S, .75, 5.93, .7, 1, { nose: .05, n: 8 }), hinge: hinge(S, .71, .75, 5.93) };
  const fin = merge([piece(finAt, FIN.y0, 7.62, 0, .69, { uv: finUV, n: 20 }), piece(finAt, 7.62, FIN.y1, 0, 1, { uv: finUV, n: 20 })]), rudder = { geo: piece(finAt, 1.98, 7.6, .7, 1, { uv: finUV, nose: .06, n: 8 }), hinge: hinge(finAt, .71, 1.98, 7.6) };
  // dorsal fillet in front of the fin
  const rings = []; for (let i = 0; i <= 18; i++) { const t = i / 18, z = 26.9 + 4.3 * t, h = 1.45 * t ** 2.3, w = .03 + .17 * t; rings.push(Array.from({ length: 13 }, (_, j) => { const a = j / 12 * Math.PI; return [Math.cos(a) * w * (1 + .8 * (1 - Math.sin(a))), top(z) - .06 + Math.sin(a) * (h + .05), z]; })); }
  const dorsal = outward(loft(rings, { uv: finUV }), [0, 1.8, 30]);
  return { stab, elevator, fin, rudder, dorsal };
}
