/* Leather seats with pleated centre panels, side bolsters, welted seams and head restraints. Original geometry. */
import { T, M, mesh, group, turn, box, boxUV } from '../cockpit/parts.js';

/* Superellipsoid cushion facing +z (pleated side), with bolsters and seams pressed in. */
function cushion(w, h, d, { n = 5, pleats = 6, panel = .66, bolster = .02, crown = .012, taper = 0 } = {}) {
  const g = new T.BoxGeometry(2, 2, 2, 72, 56, 14), p = g.attributes.position, v = new T.Vector3(), gr = (x, s) => Math.exp(-(x * x) / (s * s));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = (Math.abs(v.x) ** n + Math.abs(v.y) ** n + Math.abs(v.z) ** n) ** (-1 / n), X = v.x * k, Y = v.y * k, Z = v.z * k; let x = X * w / 2 * (1 - taper * (Y + 1) / 2), y = Y * h / 2, z = Z * d / 2;
    if (Z > .55) { const a = Math.abs(X), b = Math.abs(Y), inP = a < panel && b < .82, e = (1 - T.MathUtils.smoothstep(a, panel - .07, panel)) * (1 - T.MathUtils.smoothstep(b, .7, .82)), f = Math.min(1, (Z - .55) / .3); z += f * (bolster * T.MathUtils.smoothstep(a, panel - .04, panel + .16) * (1 - T.MathUtils.smoothstep(a, .9, 1)) + crown * (1 - Y * Y) * .6); if (inP && pleats) { const u = (X / panel + 1) / 2 * pleats, c = Math.abs(u - Math.round(u)); z -= e * f * .007 * gr(c, .1); z += e * f * .0035 * Math.sin(Math.PI * (u % 1)); } z -= f * .009 * Math.max(gr(a - panel, .03) * (1 - T.MathUtils.smoothstep(b, .8, .86)), gr(b - .82, .03) * (1 - T.MathUtils.smoothstep(a, panel - .02, panel + .04))); }
    p.setXYZ(i, x, y, z);
  }
  // weld the box edges so the normals are continuous
  const key = new Map(), nIdx = []; for (let i = 0; i < p.count; i++) { const q = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`; if (!key.has(q)) key.set(q, i); nIdx.push(key.get(q)); } g.setIndex(Array.from(g.index.array, i => nIdx[i])); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g.computeVertexNormals(); return boxUV(g);
}
export function buildSeats(parent, leather, trim) {
  const front = x => { const s = group(x < 0 ? 'SEAT_LEFT' : 'SEAT_RIGHT', x, 0, 0, parent), b = mesh(cushion(.43, .47, .13, { crown: .008 }), leather, 0, -.4, .17, s); b.rotation.x = -Math.PI / 2 + .1;
    const k = group('back', 0, -.36, .4, s); k.rotation.x = .2; mesh(cushion(.42, .52, .11, { taper: .1, bolster: .024 }), leather, 0, .22, 0, k).rotation.y = Math.PI; mesh(cushion(.385, .47, .05, { pleats: 0, bolster: 0, crown: .003, panel: .8, taper: .1 }), trim, 0, .2, .042, k);
    mesh(cushion(.255, .135, .085, { pleats: 0, bolster: 0, n: 4, panel: 2, crown: .006 }), leather, 0, .575, .004, k).rotation.y = Math.PI; for (const q of [-1, 1]) mesh(new T.CylinderGeometry(.0055, .0055, .13, 16), M.steel, q * .055, .48, .006, k);
    mesh(box(.4, .045, .42, .012), trim, 0, -.475, .17, s); for (const q of [-1, 1]) mesh(box(.022, .06, .15, .008), M.black, q * .222, -.4, .37, s); return s; };
  front(-.235); front(.235);
  const r = group('SEAT_REAR', 0, 0, 0, parent), b = mesh(cushion(.86, .44, .14, { pleats: 14, panel: .86 }), leather, 0, -.42, .86, r); b.rotation.x = -Math.PI / 2 + .1; mesh(box(.8, .14, .36, .012), trim, 0, -.54, .87, r);
  for (const x of [-.215, .215]) { const k = group('back', x, -.36, 1.1, r); k.rotation.x = .24; mesh(cushion(.42, .5, .11, { taper: .04 }), leather, 0, .2, 0, k).rotation.y = Math.PI; }
  for (const [x, z] of [[-.235, .4], [.235, .4]]) for (const q of [-1, 1]) belt(parent, [[x + q * .225, -.52, z - .04], [x + q * .215, -.38, z - .07], [x + q * .13, -.322, z - .13], [x + q * .02, -.318, z - .17]]);
}
/* Lap belt webbing. */
function belt(parent, pts) { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), pos = [], idx = [], n = 24; for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n); pos.push(p.x, p.y, p.z - .022, p.x, p.y, p.z + .022); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const e = pts[pts.length - 1]; mesh(boxUV(g), belt.m ||= new T.MeshStandardMaterial({ color: '#2a2b2d', roughness: .9, side: T.DoubleSide, normalMap: M.panel.normalMap }), 0, .004, 0, parent); if (pts[0][0] < e[0]) mesh(box(.062, .012, .05, .004), M.brushed, e[0] + .02, e[1] + .006, e[2], parent); }
