/* Distance from the aircraft's outline to things on the apron, and the guide line from a stand to the taxiway. No rendering, so it also runs in tests.
   Poses are given for the point between the main wheels: x, z, heading in degrees. Along the aircraft u is positive aft, r is positive to the right. */
const R = Math.PI / 180;
const OUT = []; {
  const line = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .7); for (let i = 0; i <= n; i++) OUT.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
  OUT.push([-17.7, 0]); for (const s of [1, -1]) { line([-17.5, .8 * s], [-14.5, 2 * s]); line([-14.5, 2 * s], [11, 2 * s]); line([11, 2 * s], [19.9, .3 * s]); line([-5.5, 2 * s], [3.9, 17.9 * s]); line([3.9, 17.9 * s], [5.8, 17.9 * s]); line([5.8, 17.9 * s], [1.8, 6.4 * s]); line([14, 1 * s], [17.6, 6.2 * s]); line([17.6, 6.2 * s], [19.2, 6.2 * s]); line([-6.8, 4.7 * s], [-6.8, 6.8 * s]); }
}
const side = (u, r) => u > 12 ? 'Quyruq' : r > 3 ? 'Sağ qanad' : r < -3 ? 'Sol qanad' : u < -8 ? 'Burun' : 'Gövdə';
export const boxOf = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of p) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b, c, d]; };
/* A rectangle on the ground around x, z; front in the direction of yaw (three.js rotation about y), from f0 to f1 metres behind the origin. */
export const rect = (x, z, yaw, w, f0, f1) => { const s = Math.sin(yaw), c = Math.cos(yaw); return [[-w / 2, f0], [w / 2, f0], [w / 2, f1], [-w / 2, f1]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); };
const dist = (p, x, z) => { let c = false, m = Infinity; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, az] = p[j], [bx, bz] = p[i], u = bx - ax, v = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1))); m = Math.min(m, (x - ax - u * t) ** 2 + (z - az - v * t) ** 2); if ((bz > z) !== (az > z) && x < (ax - bx) * (z - bz) / (az - bz) + bx) c = !c; } return c ? 0 : Math.sqrt(m); };
/* obstacles: [{ p: [[x, z], ...], what, box }]. Returns the nearest one: { d, what, side }. */
export function clearance(x, z, hdg, obstacles) {
  const s = Math.sin(hdg * R), c = Math.cos(hdg * R); let o = { d: Infinity, what: '', side: '' };
  for (const b of obstacles) { const [x0, z0, x1, z1] = b.box || (b.box = boxOf(b.p)); if (Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) > 21 + Math.min(o.d, 12)) continue; for (const [u, r] of OUT) { const d = dist(b.p, x - s * u + c * r, z + c * u + s * r); if (d < o.d) o = { d, what: b.what, side: side(u, r) }; } }
  return o;
}
/* Straight back from the stand to the taxiway centre line, then a bend onto it. Prefers the way that leaves the nose pointing at goal [x, z]. Returns points or null. */
export function route(x, z, hdg, taxi, goal, check) {
  const bx = -Math.sin(hdg * R), bz = Math.cos(hdg * R); let hit = null;
  for (const t of taxi) for (let i = 0; i < t.p.length - 1; i++) { const [ax, az] = t.p[i], u = t.p[i + 1][0] - ax, v = t.p[i + 1][1] - az, l = Math.hypot(u, v), k = bx * v - bz * u; if (!l || Math.abs(k / l) < .5) continue; const s = ((ax - x) * v - (az - z) * u) / k, q = ((ax - x) * bz - (az - z) * bx) / k; if (q < 0 || q > 1 || s < 25 || s > 220 || hit && hit.s < s) continue; hit = { s, tx: u / l, tz: v / l }; }
  if (!hit) return null; const all = [];
  for (const e of [1, -1]) {
    const dx = hit.tx * e, dz = hit.tz * e, a = Math.acos(Math.max(-1, Math.min(1, bx * dx + bz * dz))), rad = Math.min(28, (hit.s - 2) / Math.tan(a / 2)); if (rad < 22) continue;
    const L = rad * Math.tan(a / 2), turn = Math.sign(bx * dz - bz * dx), pts = []; let px = x, pz = z, h = Math.atan2(bz, bx), d = Infinity; const go = (n, w) => { const m = Math.ceil(n / 1.5), q = n / m; for (let i = 0; i < m; i++) { h += w * q / 2; px += Math.cos(h) * q; pz += Math.sin(h) * q; h += w * q / 2; pts.push([px, pz]); if (i % 2 === 0) { const c = check(px, pz, (h / R + 90 + 180) % 360); d = Math.min(d, c.runway || !c.paved ? 0 : c.d); } } };
    pts.push([x, z]); go(hit.s - L, 0); go(a * rad, turn / rad); go(14, 0); all.push({ pts, d, aim: -(dx * (goal[0] - px) + dz * (goal[1] - pz)) });
  }
  const ok = all.filter(o => o.d >= 2.5); return ok.length ? ok.sort((a, b) => b.aim - a.aim)[0].pts : null;
}
