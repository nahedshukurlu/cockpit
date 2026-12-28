/* Small lofting toolkit for the airliner. Design frame: x right, y up (0 = fuselage centre line), z aft (0 = nose tip), metres. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* Monotone cubic through [t, value] points: never overshoots, so a profile stays smooth and free of bumps. */
export function curve(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return t => {
    if (t <= pts[0][0]) return pts[0][1]; if (t >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (t > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], u = (t - pts[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * pts[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * pts[i + 1][1] + (u3 - u2) * h * m[i + 1];
  };
}

/* Skin through rings of [x, y, z] points. closed: the last point of a ring repeats the first. uv(i, j, point) -> [u, v]. */
export function loft(rings, { closed = false, uv } = {}) {
  const R = rings.length, N = rings[0].length, pos = [], uvs = [], idx = [];
  rings.forEach((r, i) => r.forEach((p, j) => { pos.push(...p); uvs.push(...(uv ? uv(i, j, p) : [j / (N - 1), i / (R - 1)])); }));
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j, b = a + 1, c = a + N, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (closed) { const n = g.attributes.normal; for (let i = 0; i < R; i++) { const a = i * N, b = a + N - 1, v = new T.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
  return g;
}

/* Flat lid over a ring. */
export function cap(ring, uv) {
  const c = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length, s[2] + p[2] / ring.length], [0, 0, 0]);
  return loft([ring.map(() => c), ring], { uv });
}

export function flip(g) {
  const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  const n = g.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] = -n[i]; return g;
}
/* Turn faces outward, judged from a point inside the part. */
export function outward(g, inside) {
  if (!inside) { g.computeBoundingBox(); inside = g.boundingBox.getCenter(new T.Vector3()).toArray(); }
  const p = g.attributes.position, n = g.attributes.normal; let s = 0;
  for (let i = 0; i < p.count; i++) s += (p.getX(i) - inside[0]) * n.getX(i) + (p.getY(i) - inside[1]) * n.getY(i) + (p.getZ(i) - inside[2]) * n.getZ(i);
  return s < 0 ? flip(g) : g;
}
export const merge = list => mergeGeometries(list.map(g => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; }));

/* The left half of the aircraft is the right half reflected. */
export function mirror(g) {
  const o = g.clone(), p = o.attributes.position, n = o.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  const ix = o.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  return o;
}

/* Surface of revolution about a line parallel to z. profile: [z, r] points. squash flattens the underside. */
export function revolve(profile, seg = 64, { cx = 0, cy = 0, cz = 0, squash = 1 } = {}) {
  return loft(profile.map(([z, r]) => Array.from({ length: seg + 1 }, (_, j) => { const a = j / seg * Math.PI * 2, y = Math.sin(a) * r; return [cx + Math.cos(a) * r, cy + (y < 0 ? y * squash : y), cz + z]; })), { closed: true });
}
/* Outward faces for a profile that runs front to back along the outside. */
export const shell = (profile, seg, o = {}) => { const g = revolve(profile, seg, o); const n = g.attributes.normal, p = g.attributes.position; let s = 0; for (let i = 0; i < p.count; i++) s += (p.getX(i) - (o.cx || 0)) * n.getX(i) + (p.getY(i) - (o.cy || 0)) * n.getY(i); return s < 0 ? flip(g) : g; };

export function rod(a, b, r, r2 = r, seg = 18) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), g = new T.CylinderGeometry(r2, r, d.length(), seg);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); const m = A.add(B).multiplyScalar(.5); return g.translate(m.x, m.y, m.z);
}
export const block = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);

export function part(geo, mat, parent, name) { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; if (name) m.name = name; parent.add(m); return m; }

/* A part that turns about the line p0 -> p1. On the right side a positive angle lowers the trailing edge; mirrored parts follow the same sign. */
export function hinged(meshes, p0, p1, parent, left = false) {
  const s = left ? -1 : 1, P = new T.Vector3(p0[0] * s, p0[1], p0[2]), axis = new T.Vector3((p1[0] - p0[0]) * s, p1[1] - p0[1], p1[2] - p0[2]).normalize().multiplyScalar(s), g = new T.Group();
  g.position.copy(P); meshes.forEach(m => { m.position.sub(P); g.add(m); }); parent.add(g);
  return { group: g, set(angle, dx = 0, dy = 0, dz = 0) { g.quaternion.setFromAxisAngle(axis, angle * Math.PI / 180); g.position.set(P.x + dx, P.y + dy, P.z + dz); } };
}
