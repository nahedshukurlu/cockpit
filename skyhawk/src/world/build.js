/* Small geometry kit for the airport: draping on the terrain triangles, polygon offsets, coloured solids. */
import * as T from 'three';
import { heightAt } from './terrain.js';
export const O = { x: 3400, z: 1200 };       // local origin of airport meshes, keeps vertex numbers small
export const GRID = { cell: 40, half: 20480 };   // must match the drawn terrain triangles
export const sArea = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
export const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
export const tris = (p, holes = []) => { const all = [p, ...holes].flat(); return T.ShapeUtils.triangulateShape(p.map(q => new T.Vector2(...q)), holes.map(h => h.map(q => new T.Vector2(...q)))).map(t => t.map(i => all[i])); };
const cut = (p, a, b, c) => { const o = []; for (let i = 0; i < p.length; i++) { const s = p[i], e = p[(i + 1) % p.length], ds = a * s[0] + b * s[1] - c, de = a * e[0] + b * e[1] - c; if (ds <= 0) o.push(s); if (ds < 0 !== de < 0 && ds !== de) { const t = ds / (ds - de); if (t > 0 && t < 1) o.push([s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t]); } } return o; };
/* Paint on the ground: every convex piece is cut along the terrain triangles, so it follows the drawn surface exactly. */
export class Paint {
  constructor(extra) { this.pos = []; this.uv = []; this.ex = []; this.extra = extra; }
  convex(p, uv = (x, z) => [x, z], e = 0) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const CELL = GRID.cell, HALF = GRID.half, I = v => Math.floor((v + HALF) / CELL);
    for (let i = I(x0); i <= I(x1 - 1e-6); i++) for (let j = I(z0); j <= I(z1 - 1e-6); j++) { const X = i * CELL - HALF, Z = j * CELL - HALF; let q = p; if (x0 < X) q = cut(q, -1, 0, -X); if (x1 > X + CELL) q = cut(q, 1, 0, X + CELL); if (z0 < Z) q = cut(q, 0, -1, -Z); if (z1 > Z + CELL) q = cut(q, 0, 1, Z + CELL); if (q.length < 3) continue;
      for (const s of [1, -1]) { const h = cut(q, s, s, s * (X + Z + CELL)); if (h.length < 3) continue; const v = h.map(([x, z]) => [x, heightAt(x, z), z]), up = sArea(h) < 0; for (let k = 1; k < v.length - 1; k++) for (const a of up ? [v[0], v[k], v[k + 1]] : [v[0], v[k + 1], v[k]]) { this.pos.push(a[0] - O.x, a[1], a[2] - O.z); this.uv.push(...uv(a[0], a[2])); this.ex.push(e); } } }
  }
  poly(p, uv, e, holes) { for (const t of tris(p, holes)) this.convex(t, uv, e); }
  quad(x, z, dx, dz, w, l, u0 = 0, v0 = 0, u1 = 1, v1 = 1, e = 0) { const nx = -dz, nz = dx, P = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, b]) => [x + nx * a * w / 2 + dx * b * l, z + nz * a * w / 2 + dz * b * l]); this.convex(P, (X, Z) => { const a = (X - x) * nx + (Z - z) * nz, b = (X - x) * dx + (Z - z) * dz; return [u0 + (u1 - u0) * (a / w + .5), v0 + (v1 - v0) * b / l]; }, e); }   // starts at x,z and runs along dx,dz
  line(p, w, e = 0, s = 0) { // strip with mitred joints; uv = metres across, metres along
    const n = p.length, off = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1, d1 = i ? [u[0] / lu, u[1] / lu] : [v[0] / lv, v[1] / lv], d2 = i < n - 1 ? [v[0] / lv, v[1] / lv] : d1; let t = [d1[0] + d2[0], d1[1] + d2[1]], l = Math.hypot(...t); if (l < .2) { t = d1; l = 1; } t = [t[0] / l, t[1] / l]; const c = Math.max(.6, t[0] * d1[0] + t[1] * d1[1]); return [-t[1] * w / 2 / c, t[0] * w / 2 / c]; });
    for (let i = 0; i < n - 1; i++) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) continue; const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, s0 = s; const A = off[i], B = off[i + 1]; this.convex([[a[0] - A[0], a[1] - A[1]], [a[0] + A[0], a[1] + A[1]], [b[0] + B[0], b[1] + B[1]], [b[0] - B[0], b[1] - B[1]]], (x, z) => [-(x - a[0]) * dz + (z - a[1]) * dx, s0 + (x - a[0]) * dx + (z - a[1]) * dz], e); s += L; }
  }
  geo() { const g = new T.BufferGeometry(), n = this.pos.length, nor = new Float32Array(n); for (let i = 1; i < n; i += 3) nor[i] = 1; g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); if (this.extra) g.setAttribute('aE', new T.Float32BufferAttribute(this.ex, 1)); g.computeBoundingSphere(); return g; }
}
/* Offset of a polygon: d > 0 grows it. */
export const ccw = p => sArea(p) < 0 ? [...p].reverse() : p;
export const clean = (p, m = .3) => p.filter((q, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(q[0] - b[0], q[1] - b[1]) > m; });
export function grow(p, d) { const n = p.length; return p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], l1 = Math.hypot(q[0] - a[0], q[1] - a[1]), l2 = Math.hypot(b[0] - q[0], b[1] - q[1]), n1 = [(q[1] - a[1]) / l1, -(q[0] - a[0]) / l1], n2 = [(b[1] - q[1]) / l2, -(b[0] - q[0]) / l2], k = Math.max(.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [q[0] + (n1[0] + n2[0]) * d / k, q[1] + (n1[1] + n2[1]) * d / k]; }); }
/* Solid builder: triangles with normal, metre uv and colour. */
const col = new T.Color();
export class Solid {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; }
  tri(a, b, c, ua = [0, 0], ub = ua, uc = ua, color = '#fff', n) { if (!n) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = [n.map(q => q / l)]; n[1] = n[2] = n[0]; } col.set(color); [a, b, c].forEach((p, i) => { this.pos.push(p[0], p[1], p[2]); this.nor.push(...n[i]); this.uv.push(...[ua, ub, uc][i]); this.col.push(col.r, col.g, col.b); }); }
  quad(a, b, c, d, color, uv = [[0, 0], [1, 0], [1, 1], [0, 1]], n) { this.tri(a, b, c, uv[0], uv[1], uv[2], color, n && [n[0], n[1], n[2]]); this.tri(a, c, d, uv[0], uv[2], uv[3], color, n && [n[0], n[2], n[3]]); }
  geo3(g, color, m) { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv?.array; col.set(color); for (let i = 0; i < p.length / 3; i++) { this.pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); this.nor.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); this.uv.push(u ? u[i * 2] : 0, u ? u[i * 2 + 1] : 0); this.col.push(col.r, col.g, col.b); } return this; }
  box(w, h, d, x, y, z, color, yaw = 0) { return this.geo3(new T.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z), color); }
  cyl(r0, r1, h, x, y, z, color, seg = 12) { return this.geo3(new T.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z), color); }
  /* wall rings: list of [outline, y]; outlines have equal length and run counter-clockwise in x,z (area > 0) */
  loft(rings, color, { smooth = false, open = false } = {}) { const n = rings[0][0].length, s = [0]; for (let i = 0; i < n; i++) { const a = rings[0][0][i], b = rings[0][0][(i + 1) % n]; s.push(s[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } let v = rings[0][1]; const V = rings.map(([p, y], k) => { if (k) { const [q, y0] = rings[k - 1]; v += Math.max(.01, Math.hypot(y - y0, p[0][0] - q[0][0], p[0][1] - q[0][1])); } return v; });
    const P = (k, i) => { const [p, y] = rings[k]; return [p[i % n][0], y, p[i % n][1]]; }; const N = smooth && rings.map((_, k) => Array.from({ length: n }, (_, i) => { const a = P(k, (i + n - 1) % n), b = P(k, i + 1), c = P(Math.max(0, k - 1), i), d = P(Math.min(rings.length - 1, k + 1), i), u = b.map((q, j) => q - a[j]), w = d.map((q, j) => q - c[j]), m = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], l = Math.hypot(...m) || 1; return m.map(q => q / l); }));
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n - (open ? 1 : 0); i++) { const j = (i + 1) % n; this.quad(P(k, i), P(k + 1, i), P(k + 1, j), P(k, j), color, [[s[i], V[k]], [s[i], V[k + 1]], [s[i + 1], V[k + 1]], [s[i + 1], V[k]]], N && [N[k][i], N[k + 1][i], N[k + 1][j], N[k][j]]); } return this; }
  cap(p, y, color, holes = []) { for (const t of tris(p, holes)) { const q = sArea(t) < 0 ? t : [t[0], t[2], t[1]]; this.tri(...q.map(([x, z]) => [x, y, z]), ...q, color); } return this; }
  geo(o = O) { const g = new T.BufferGeometry(), F = T.Float32BufferAttribute; for (let i = 0; i < this.pos.length; i += 3) { this.pos[i] -= o.x; this.pos[i + 2] -= o.z; } g.setAttribute('position', new F(this.pos, 3)); g.setAttribute('normal', new F(this.nor, 3)); g.setAttribute('uv', new F(this.uv, 2)); g.setAttribute('color', new F(this.col, 3)); g.computeBoundingSphere(); return g; }
}
