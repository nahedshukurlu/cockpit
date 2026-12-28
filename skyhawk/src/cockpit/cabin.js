/* The shell of the flight deck: lining with window openings, window frames, coaming, floor, rear wall, side consoles with sidesticks, seats, pedals. */
import { T, M, MAT, C, boxUV, roundBox, turn } from './kit.js';
import { loft } from '../aircraft/a320/geometry.js';
import { skin, top, middle, width, PANES, sheet } from '../aircraft/a320/fuselage.js';
const cl = (v, a = -1, b = 1) => Math.min(b, Math.max(a, v)), DM = .0262, mm = (d) => d * DM; // DM: metres per degree around the nose
const Z0 = 1.3, Z1 = 4.72, D0 = -26, D1 = 206, FLOOR = -.5;
/* Half width inside the lining at height y. */
export const inner = (z, y, gap = .07) => { const m = middle(z), s = cl((y - m) / (top(z) - m)); return Math.max(.02, width(z) * Math.sqrt(1 - (y > m ? s * s : 0)) - gap); };
/* Rounded outline of a pane, [z, deg]; grow pushes it outward in metres. */
function outline(q, grow = 0, r = .06) {
  const p = q.map(([z, d]) => [z, mm(d)]), c = [0, 1].map(k => p.reduce((a, b) => a + b[k] / 4, 0)), n = p.length, area = p.reduce((a, b, i) => { const e = p[(i + 1) % n]; return a + b[0] * e[1] - e[0] * b[1]; }, 0), s = Math.sign(area);
  const edge = p.map((a, i) => { const b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L * s, ny = -(b[0] - a[0]) / L * s; return [a[0] + nx * grow, a[1] + ny * grow, (b[0] - a[0]) / L, (b[1] - a[1]) / L]; });
  const v = edge.map((e, i) => { const f = edge[(i + n - 1) % n], det = f[2] * e[3] - f[3] * e[2], t = ((e[0] - f[0]) * e[3] - (e[1] - f[1]) * e[2]) / det; return [f[0] + f[2] * t, f[1] + f[3] * t]; }), out = [];
  v.forEach((a, i) => { const f = v[(i + n - 1) % n], b = v[(i + 1) % n], u = (p, q, d) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const k = Math.min(d, L * .45) / L; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, rr = r + grow * .5, s0 = u(a, f, rr), s1 = u(a, b, rr); for (let k = 0; k <= 8; k++) { const t = k / 8, w = [(1 - t) ** 2, 2 * t * (1 - t), t * t]; out.push([0, 1].map(j => w[0] * s0[j] + w[1] * a[j] + w[2] * s1[j])); } });
  const dense = []; out.forEach((a, i) => { const b = out[(i + 1) % out.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(L / .05)); for (let k = 0; k < m; k++) dense.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]); }); dense.push(dense[0]); return dense.map(([z, d]) => [z, d / DM]);
}
export function buildCabin(D) {
  for (const m of [MAT.body, MAT.soft, MAT.lining, MAT.trim, MAT.black]) m.side = T.DoubleSide;
  const root = D.root, both = PANES.flatMap(q => [q, q.map(([z, d]) => [z, 180 - d])]);
  // lining: one curved sheet; window openings are cut with an alpha mask and covered by the frames
  const c = document.createElement('canvas'); c.width = c.height = 2048; const g = c.getContext('2d'), U = z => (z - Z0) / (Z1 - Z0) * 2048, V = d => (d - D0) / (D1 - D0) * 2048; g.fillStyle = '#aab1b2'; g.fillRect(0, 0, 2048, 2048); g.fillStyle = '#7f8b92'; for (const [a, b] of [[D0, 21], [159, D1]]) g.fillRect(0, V(a), 2048, V(b) - V(a)); for (let i = 0; i < 26000; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.035)'; g.fillRect(Math.random() * 2048, Math.random() * 2048, 2, 2); }
  g.strokeStyle = 'rgba(30,38,42,.5)'; g.lineWidth = 3; for (const z of [3.62, 4.2]) { g.beginPath(); g.moveTo(U(z), 0); g.lineTo(U(z), 2048); g.stroke(); } for (const d of [21, 159]) { g.beginPath(); g.moveTo(0, V(d)); g.lineTo(2048, V(d)); g.stroke(); } g.fillStyle = '#6f7b82'; for (const q of both) { g.beginPath(); outline(q, .09).forEach(([z, d], i) => g[i ? 'lineTo' : 'moveTo'](U(z), V(d))); g.fill(); } g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const q of both) { g.beginPath(); outline(q, .03).forEach(([z, d], i) => g[i ? 'lineTo' : 'moveTo'](U(z), V(d))); g.fill(); }
  const tx = new T.CanvasTexture(c); tx.flipY = false; tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; const rings = []; for (let i = 0; i <= 60; i++) { const z = Z0 + (Z1 - Z0) * i / 60; rings.push(Array.from({ length: 97 }, (_, j) => skin(z, D0 + (D1 - D0) * j / 96, -.07))); }
  const lining = D.mesh(loft(rings, { uv: (i, j) => [i / 60, j / 96] }), new T.MeshStandardMaterial({ map: tx, alphaTest: .5, roughness: .85, side: T.DoubleSide }), root); lining.name = 'lining';
  { const z = Z0 + .25, m = middle(z), ring = Array.from({ length: 49 }, (_, i) => skin(z, i * 7.5, -.05)); D.still(loft([ring, ring.map(() => [0, m, z])]), new T.MeshStandardMaterial({ color: '#1d2326', roughness: .9, side: T.DoubleSide })); }   // closes the nose ahead of the panel
  const frameM = new T.MeshStandardMaterial({ color: '#77838a', roughness: .72, side: T.DoubleSide }), sealM = new T.MeshStandardMaterial({ color: '#16191b', roughness: .8, side: T.DoubleSide });
  for (const q of both) {
    const ring = (gr, off) => outline(q, gr).map(([z, d]) => skin(z, d, off)); D.still(loft([ring(-.012, -.012), ring(-.002, -.02), ring(0, -.034)]), sealM); D.still(loft([ring(0, -.034), ring(.004, -.075), ring(.012, -.092), ring(.03, -.096), ring(.044, -.088), ring(.05, -.068)]), frameM);
    const gl = new T.Mesh(sheet(q, -.012, { round: .1 }), M.glass); gl.renderOrder = 8; root.add(gl);
  }
  // coaming: a soft top surface that reaches the windshield, a rounded lip and the shade underneath
  const lipZ = x => 2.435 - .16 * Math.max(0, Math.abs(x) - .5) ** 1.3, prof = [[-.72, .40], [-.55, .455], [-.36, .52], [-.18, .57], [-.05, .593], [-.012, .592], [.008, .585], [.014, .575]], cols = 48, rows = prof.map(([dz, y]) => Array.from({ length: cols + 1 }, (_, i) => { const t = i / cols * 2 - 1, z0 = 2.435 + dz, w = Math.min(1.36, inner(z0, y, .075)), x = t * w; let z = lipZ(x) + dz; return [Math.sign(x) * Math.min(Math.abs(x), inner(z, y, .075)), y, z]; }));
  D.still(boxUV(loft(rows).toNonIndexed()), MAT.soft); const edge = rows[rows.length - 1], drop = (k, dz) => edge.map(([x, y, z]) => { const e = Math.abs(x) > .485; return [x, e ? y - .03 * k : y - .076 * k, z + dz]; }); D.still(loft([edge, drop(.5, .002), drop(1, 0), drop(1, -.3)]), MAT.soft);
  // structure behind and beside the instrument panel
  { const r = []; for (let j = 0; j <= 8; j++) { const y = -.01 + .54 * j / 8, z = 2.35 + (.25 - y) * .25; r.push(Array.from({ length: 21 }, (_, i) => { const w = inner(z, Math.max(y, .1), .05); return [(i / 10 - 1) * w, y, z]; })); } D.still(boxUV(loft(r).toNonIndexed()), MAT.body); }
  // footwell: closed at the front and sides
  { const r = []; for (let j = 0; j <= 6; j++) { const y = FLOOR + .56 * j / 6; r.push(Array.from({ length: 13 }, (_, i) => [(i / 6 - 1) * 1.3, y, 1.98])); } D.still(boxUV(loft(r).toNonIndexed()), MAT.black); D.still(boxUV(new T.BoxGeometry(2.6, .01, .5)), MAT.black, root, 0, .04, 2.2); }
  // floor and rear wall with the cockpit door
  D.still(boxUV(new T.BoxGeometry(3.6, .02, 3)), M.rubber, root, 0, FLOOR, 3.3); { const r = [], z = Z1 - .02; for (let j = 0; j <= 14; j++) { const y = FLOOR + (top(z) - .05 - FLOOR) * j / 14; r.push(Array.from({ length: 13 }, (_, i) => [(i / 6 - 1) * (inner(z, y, .04) + .01), y, z])); } D.still(boxUV(loft(r).toNonIndexed()), MAT.lining); } D.still(roundBox(.62, 1.9, .03, .01), MAT.trim, root, 0, FLOOR + .97, Z1 - .05); D.still(turn([[0, .05], [.02, .045], [.02, 0]]).rotateY(Math.PI), MAT.chrome, root, .24, .45, Z1 - .065);
  // side consoles
  for (const e of [-1, 1]) {
    const r = []; for (let i = 0; i <= 14; i++) { const z = 2.46 + 1.35 * i / 14, w = inner(z, .06, .04), y = .06 - .02 * i / 14, x0 = .84 + .05 * Math.max(0, 1 - i / 4); r.push([[e * x0, FLOOR, z], [e * x0, y - .02, z], [e * (x0 + .012), y, z], [e * w, y, z]]); } D.still(boxUV(loft(r).toNonIndexed()), MAT.trim); D.still(boxUV(roundBox(.5, .56, .02, .004)), MAT.trim, root, e * 1.1, -.225, 3.81);
    stick(D, e); D.still(turn([[.03, .012], [.034, .01], [.034, 0]], 32).rotateX(-Math.PI / 2), MAT.black, root, e * 1.02, .055, 2.62); if (e < 0) { D.still(turn([[0, .05], [.012, .05], [.014, .045], [.014, 0]], 24).rotateX(-Math.PI / 2), MAT.black, root, e * 1.02, .055, 2.62); D.still(roundBox(.085, .016, .022, .007), MAT.knobTop, root, e * 1.02, .11, 2.62); } // nose-wheel tiller
    D.still(roundBox(.2, .03, .24, .008), MAT.grey, root, e * 1.08, .06, 3.2); D.still(roundBox(.17, .004, .2, .002), MAT.lining, root, e * 1.08, .077, 3.2); // oxygen mask box
    seat(D, e * .53, 3.24, e); pedals(D, e * .53);
  }
  // centre post compass and dome light
  D.still(roundBox(.052, .05, .05, .008), MAT.black, root, 0, 1.105, 2.63); D.still(roundBox(.034, .022, .003, .002), MAT.white, root, 0, 1.105, 2.656); D.still(new T.BoxGeometry(.001, .022, .001), MAT.red, root, 0, 1.105, 2.658);
}
function stick(D, e) {
  const { phys } = D, base = new T.Group(); base.position.set(e * .945, .056, 2.82); base.rotation.z = e * .1; D.root.add(base); D.still(boxUV(roundBox(.13, .012, .17, .004)), MAT.key, base); const g = new T.Group(); g.rotation.order = 'ZXY'; base.add(g);
  const boot = turn([[.018, .052], [.022, .044], [.026, .036], [.03, .026], [.037, .016], [.043, .006], [.046, 0]], 32).rotateX(-Math.PI / 2); D.mesh(boot, MAT.soft, g, 0, .006, 0); const pr = [[.017, .05, 0], [.0175, .075, .002], [.0165, .1, .001], [.0175, .125, -.003], [.0205, .145, -.008], [.021, .162, -.013], [.0165, .175, -.016], [.004, .18, -.017]], rings = pr.map(([r, y, z]) => Array.from({ length: 25 }, (_, i) => { const a = i / 24 * 6.2832; return [Math.cos(a) * r * .86, y, z + Math.sin(a) * r * 1.22]; }));
  D.mesh(loft(rings, { closed: true }), Object.assign(MAT.knob, { side: T.DoubleSide }), g); D.mesh(new T.CylinderGeometry(.0062, .0062, .006, 20).rotateX(.35), MAT.red, g, e * -.006, .178, -.006); D.mesh(roundBox(.012, .022, .012, .004), MAT.black, g, 0, .15, -.037); // take-over button, radio trigger
  D.anims.push(() => { const c = phys.ctl; g.rotation.x = c.pitch * .28; g.rotation.z = -c.roll * .32; }); if (e > 0) return;
  const at = new T.Group(); at.position.set(0, .12, 0); base.add(at); D.item('stick', at, [.075, .15, .085], { drag: true, at: [0, 0, 0], label: 'SIDESTICK: sürüşdürün, buraxanda mərkəzə qayıdır', text: () => { const c = phys.ctl; return `${Math.round(c.pitch * 100)} / ${Math.round(c.roll * 100)}`; }, grab: () => { D.stick = { x: 0, y: 0 }; }, move: (d, h) => { if (D.stick) { D.stick.y = cl(D.stick.y - d * 1.2); D.stick.x = cl(D.stick.x + h * 1.2); } }, release: () => { D.stick = null; }, click: () => { } });
}
const cloth = new T.MeshStandardMaterial({ color: '#34495c', roughness: .95, normalMap: M.panel.normalMap, normalScale: new T.Vector2(.5, .5) }), shellM = new T.MeshStandardMaterial({ color: '#8f989c', roughness: .6 });
function seat(D, x, z, e) {
  const g = new T.Group(); g.position.set(x, FLOOR, z); D.root.add(g); const put = (geo, m, X, Y, Z, rx = 0) => { const n = new T.Group(); n.position.set(X, Y, Z); n.rotation.x = rx; g.add(n); D.still(boxUV(geo), m, n); };
  put(roundBox(.3, .26, .34, .02), shellM, 0, .15, .05); put(roundBox(.47, .12, .46, .045, 4), cloth, 0, .36, .02, .06); put(roundBox(.45, .62, .11, .045, 4), cloth, 0, .73, .29, .2); put(roundBox(.41, .58, .05, .02), shellM, 0, .74, .355, .2); put(roundBox(.25, .19, .085, .035, 4), cloth, 0, 1.13, .385, .16); for (const s of [-1, 1]) { put(roundBox(.045, .045, .3, .016), MAT.black, s * .265, .61, .13); put(roundBox(.022, .24, .05, .008), shellM, s * .262, .5, .27); }
  D.still(roundBox(.045, .5, .006, .002), MAT.black, g, -.1, .82, .2); D.still(roundBox(.045, .5, .006, .002), MAT.black, g, .1, .82, .2);
}
function pedals(D, x) { for (const s of [-1, 1]) { const n = new T.Group(); n.position.set(x + s * .1, -.27, 2.34); D.root.add(n); D.mesh(roundBox(.095, .15, .02, .008), MAT.black, n).rotation.x = -.35; D.mesh(roundBox(.02, .3, .02, .004), MAT.chrome, n, 0, .12, -.05); D.anims.push(() => { n.position.z = 2.34 - s * D.phys.ctl.yaw * .05; }); } }
