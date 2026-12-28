/* Small reusable cockpit hardware: screws, knobs, breakers, toggles, rockers, labels. */
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, M, boxUV } from '../materials.js';

export const FONT = 'Arimo', NARROW = '"Roboto Condensed"';
export function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent?.add(m); return m; }
export const group = (name, x = 0, y = 0, z = 0, parent) => { const g = new T.Group(); g.name = name; g.position.set(x, y, z); parent?.add(g); return g; };
export const box = (w, h, d, r = .001, s = 3) => boxUV(new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
/* Lathe profile given as [radius, height towards the pilot] pairs. */
export const turn = (pts, seg = 40) => new T.LatheGeometry([...pts].reverse().map(p => new T.Vector2(Math.max(p[0], 1e-6), p[1])), seg).rotateX(Math.PI / 2);

/* Knurled or fluted knob: a lathe whose rim is modulated. */
export function knob(r, h, { flutes = 0, depth = .06, mat = M.satin, cap, line, taper = .94, skirt } = {}) {
  const g = new T.Group(), seg = flutes ? flutes * 4 : 40, b = Math.min(.0012, r * .18);
  const pr = [[0, h], [r * taper - b, h], [r * taper - b * .3, h - b * .3], [r * taper, h - b], [r, b], [r, 0]]; if (skirt) pr.push([skirt, 0], [skirt, -.0016]);
  const geo = turn(pr, seg);
  if (flutes) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, y); if (q > r * .8 && q < r * 1.02 && z > b * .5) { const k = 1 - depth * (.5 - .5 * Math.cos(Math.atan2(y, x) * flutes)); p.setXY(i, x * k, y * k); } } geo.computeVertexNormals(); }
  mesh(geo, mat, 0, 0, 0, g);
  if (cap) mesh(turn([[0, .0004], [r * .72, .0004], [r * .76, 0]], 32), cap, 0, 0, h, g);
  if (line) mesh(box(r * .12, r * .7, .0005, .0001, 1), M.white, 0, r * taper * .55, h + .0001, g);
  return g;
}

/* All panel screws are collected and drawn with two instanced meshes. */
const screws = []; export const screw = (x, y, z, r = .0033) => screws.push([x, y, z, r]);
export function flushScrews(parent) {
  const head = turn([[0, .62], [.35, .6], [.75, .42], [1, .1], [1, 0]], 18), slot = mergeGeometries([new T.BoxGeometry(1.05, .2, .1), new T.BoxGeometry(.2, 1.05, .1)]);
  const a = new T.InstancedMesh(head, M.screw, screws.length), b = new T.InstancedMesh(slot, M.hole, screws.length), o = new T.Object3D();
  screws.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.z = (i * 2.399) % 6.28; o.scale.setScalar(r); o.updateMatrix(); a.setMatrixAt(i, o.matrix); o.position.z += r * .58; o.updateMatrix(); b.setMatrixAt(i, o.matrix); });
  a.castShadow = a.receiveShadow = true; b.receiveShadow = true; parent.add(a, b);
}

/* Printed lettering for a whole panel section on one transparent sheet. */
export class Print {
  constructor(x0, y0, x1, y1, pxPerMm = 8) { this.x0 = x0; this.y1 = y1; this.s = pxPerMm * 1000; this.w = x1 - x0; this.h = y1 - y0; const c = this.c = document.createElement('canvas'); c.width = Math.round(this.w * this.s); c.height = Math.round(this.h * this.s); this.g = c.getContext('2d'); }
  text(t, x, y, mm = 2, { align = 'center', color = '#e9e8e2', font = FONT, weight = 700, lead = 1.18, squeeze = 1 } = {}) {
    const g = this.g, px = mm * (mm < 1.35 ? 1.42 : mm < 1.8 ? 1.36 : 1.18) / .72 / 1000 * this.s; g.font = `${weight} ${px}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    String(t).split('\n').forEach((l, i, a) => { g.save(); g.translate((x - this.x0) * this.s, (this.y1 - y) * this.s + (i - (a.length - 1) / 2) * px * lead * .78); g.scale(squeeze, 1); g.fillText(l, 0, 0); g.restore(); }); return this;
  }
  line(pts, mm = .3, color = '#e9e8e2') { const g = this.g; g.strokeStyle = color; g.lineWidth = mm / 1000 * this.s; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - this.x0) * this.s, (this.y1 - y) * this.s)); g.stroke(); return this; }
  arc(x, y, r, a0, a1, mm = .3) { const p = []; for (let i = 0; i <= 24; i++) { const q = (a0 + (a1 - a0) * i / 24) * Math.PI / 180; p.push([x + Math.sin(q) * r, y + Math.cos(q) * r]); } return this.line(p, mm); }
  rect(x, y, w, h, color) { this.g.fillStyle = color; this.g.fillRect((x - this.x0) * this.s, (this.y1 - y) * this.s, w * this.s, h * this.s); return this; }
  mesh(z, parent) {
    const t = canvasTex(this.c), m = new T.Mesh(new T.PlaneGeometry(this.w, this.h), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }));
    m.position.set(this.x0 + this.w / 2, this.y1 - this.h / 2, z); m.receiveShadow = true; m.userData.print = true; parent.add(m); return m;
  }
}
export function canvasTex(c) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return t; }

/* Push-to-reset circuit breaker with its amperage on the button. */
const ampTex = {};
export function breaker(amps, x, y, z, parent, r = .0052) {
  const g = group('breaker', x, y, z, parent);
  mesh(turn([[r * .62, .0012], [r * .7, .0026], [r * .95, .0026], [r, .002], [r, 0]], 32), M.steel, 0, 0, 0, g);
  if (!ampTex[amps]) { const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d'); k.fillStyle = '#dcdad2'; k.fillRect(0, 0, 64, 64); k.fillStyle = '#17181a'; k.font = `700 34px ${FONT}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(amps, 32, 34); ampTex[amps] = new T.MeshStandardMaterial({ map: canvasTex(c), roughness: .5 }); }
  mesh(turn([[r * .5, .0052], [r * .58, .0046], [r * .58, 0]], 28), M.white, 0, 0, 0, g); mesh(new T.CircleGeometry(r * .5, 24), ampTex[amps], 0, 0, .0053, g); return g;
}
/* Bat-handle toggle on a hex nut. */
export function toggle(name, on, x, y, z, parent) {
  const g = group(name, x, y, z, parent);
  mesh(new T.CylinderGeometry(.0062, .0062, .0018, 6).rotateX(Math.PI / 2), M.steel, 0, 0, .0009, g); mesh(turn([[.0025, .004], [.0042, .004], [.0046, .0034], [.0046, 0]], 28), M.steel, 0, 0, 0, g);
  const h = group(name + '_lever', 0, 0, .003, g); mesh(turn([[0, .0135], [.0019, .0131], [.0027, .0115], [.0025, .009], [.0014, 0]], 20), M.alu, 0, 0, 0, h); h.rotation.x = on ? -.42 : .42; return g;
}
/* One half of a split rocker. */
export function rocker(name, on, w, h, mat, x, y, z, parent) {
  const g = group(name, x, y, z, parent), s = new T.Shape(); s.moveTo(-h / 2, 0); s.lineTo(-h / 2, .0062); s.quadraticCurveTo(0, .0018, h / 2, .0062); s.lineTo(h / 2, 0);
  const geo = new T.ExtrudeGeometry(s, { depth: w - .0012, bevelEnabled: true, bevelSize: .0005, bevelThickness: .0005, bevelSegments: 2, curveSegments: 12 }); geo.translate(0, 0, -(w - .0012) / 2).rotateY(Math.PI / 2).rotateZ(Math.PI / 2);
  geo.rotateX(0); const m = mesh(orient(geo), mat, 0, 0, .0005, g); m.rotation.x = on ? .16 : -.16; return g;
}
/* Force an extruded profile into: x = width, y = height, z = towards the pilot. */
function orient(g) { g.computeBoundingBox(); const s = g.boundingBox.getSize(new T.Vector3()), order = [s.x, s.y, s.z]; const big = order.indexOf(Math.max(...order)); if (big === 0) g.rotateZ(Math.PI / 2); if (big === 2) g.rotateX(Math.PI / 2); g.computeBoundingBox(); const q = g.boundingBox.getSize(new T.Vector3()); if (q.z > q.x) g.rotateY(Math.PI / 2); g.computeBoundingBox(); g.translate(0, 0, -g.boundingBox.min.z); return g; }
/* Coiled cord along a spline. */
export function coil(pts, r, wire, turns, parent, mat = M.rubber) { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n = turns * 12, f = c.computeFrenetFrames(n, false), out = []; for (let i = 0; i <= n; i++) { const a = i / 12 * 6.2832, p = c.getPointAt(i / n), e = Math.min(1, i / 14, (n - i) / 14); out.push(p.addScaledVector(f.normals[i], Math.cos(a) * r * e).addScaledVector(f.binormals[i], Math.sin(a) * r * e)); } return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(out), n, wire, 6), mat, 0, 0, 0, parent); }

export { M, T, mergeGeometries, boxUV };
