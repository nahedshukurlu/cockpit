/* 172SP style control wheel: U-shaped bar, two horns with metal caps, tall padded hub. No maker emblem. */
import { T, M, mesh, group, turn, boxUV, coil } from '../cockpit/parts.js';
import { X, Y, YOKES, YOKE_Y, FACE } from '../cockpit/layout.js';

/* Sweep an ellipse with changing size along a path. */
function sweep(path, size, seg = 90, rad = 22) {
  const c = new T.CatmullRomCurve3(path.map(p => new T.Vector3(...p)), false, 'centripetal'), pos = [], idx = [], z = new T.Vector3(0, 0, 1);
  const at = t => { const f = t * (size.length - 1), i = Math.min(size.length - 2, f | 0), u = f - i, s = u * u * (3 - 2 * u); return [size[i][0] + (size[i + 1][0] - size[i][0]) * s, size[i][1] + (size[i + 1][1] - size[i][1]) * s]; };
  for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPoint(t), d = c.getTangent(t), n = new T.Vector3().crossVectors(z, d).normalize(), b = new T.Vector3().crossVectors(d, n), [a, e] = at(t); for (let j = 0; j <= rad; j++) { const q = j / rad * Math.PI * 2, co = Math.cos(q), si = Math.sin(q), k = 2 / 2.5, x = Math.sign(co) * Math.abs(co) ** k * a, y = Math.sign(si) * Math.abs(si) ** k * e; pos.push(p.x + n.x * x + b.x * y, p.y + n.y * x + b.y * y, p.z + n.z * x + b.z * y); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= seg; i++) { const a = i * (rad + 1), b = a + rad, v = new T.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, ...v); n.setXYZ(b, ...v); }
  return boxUV(g);
}
export function buildYokes(parent) {
  const pad = new T.MeshPhysicalMaterial({ color: '#141516', normalMap: M.lower.normalMap.clone(), normalScale: new T.Vector2(.55, .55), roughness: .58 }); pad.normalMap.repeat.set(16, 16);
  return YOKES.map((x, i) => {
    const g = group(i ? 'YOKE_RIGHT' : 'YOKE_LEFT', X(x), Y(YOKE_Y), 0, parent), w = group('wheel', 0, 0, -.215, g); w.rotation.x = -.1;
    const sh = mesh(new T.CylinderGeometry(.0115, .0115, .19, 32).rotateX(Math.PI / 2), M.steel, 0, 0, -.3, g); sh.name = 'shaft';
    for (const s of [-1, 1]) {
      const p = [[0, -.052, 0], [.045, -.052, 0], [.088, -.049, .001], [.118, -.041, .003], [.1345, -.022, .005], [.1335, .01, .008], [.1265, .042, .011], [.117, .072, .015], [.1115, .087, .018]].map(q => [q[0] * s, q[1], q[2]]);
      mesh(sweep(p, [[.0165, .0135], [.0145, .0122], [.0105, .0102], [.0112, .011], [.0122, .0122], [.0112, .0128], [.0112, .013], [.0135, .0155], [.016, .017]]), M.yoke, 0, 0, 0, w);
      // finger rest on the inner side of the horn
      const f = mesh(new T.SphereGeometry(.0115, 28, 20), M.yoke, s * .1015, .057, .006, w); f.scale.set(1.25, .95, .95); f.rotation.z = s * .5;
      // metal cap
      const c = group('cap', s * .1085, .0925, .0205, w); c.rotation.set(-.62, 0, -s * -.2); const r = (a, b, q) => { const k = new T.Shape(); k.moveTo(-a + q, -b); k.lineTo(a - q, -b); k.quadraticCurveTo(a, -b, a, -b + q); k.lineTo(a, b - q); k.quadraticCurveTo(a, b, a - q, b); k.lineTo(-a + q, b); k.quadraticCurveTo(-a, b, -a, b - q); k.lineTo(-a, -b + q); k.quadraticCurveTo(-a, -b, -a + q, -b); return k; };
      mesh(new T.ExtrudeGeometry(r(.0165, .0195, .005), { depth: .016, bevelEnabled: true, bevelSize: .002, bevelThickness: .003, bevelSegments: 5 }), M.yoke, 0, 0, -.0185, c); mesh(new T.ExtrudeGeometry(r(.0145, .0175, .004), { depth: .0012, bevelEnabled: true, bevelSize: .0008, bevelThickness: .0008, bevelSegments: 4 }), M.cap, 0, 0, .001, c);
      if (s < 0 && !i) mesh(turn([[0, .0062], [.003, .006], [.0034, .005], [.0034, .002], [.0048, .0018], [.0052, 0]], 28), M.red, 0, .006, .0028, c).name = 'PTT';
    }
    const h = new T.Shape(); h.moveTo(-.034, -.063); h.quadraticCurveTo(0, -.069, .034, -.063); h.quadraticCurveTo(.052, -.06, .046, -.044); h.quadraticCurveTo(.034, -.034, .031, -.008); h.lineTo(.0265, .049); h.quadraticCurveTo(.026, .055, .02, .0555); h.lineTo(-.02, .0555); h.quadraticCurveTo(-.026, .055, -.0265, .049); h.lineTo(-.031, -.008); h.quadraticCurveTo(-.034, -.034, -.046, -.044); h.quadraticCurveTo(-.052, -.06, -.034, -.063);
    const ps = new T.Shape(); ps.moveTo(-.027, -.053); ps.quadraticCurveTo(0, -.058, .027, -.053); ps.quadraticCurveTo(.034, -.051, .0335, -.044); ps.quadraticCurveTo(.029, -.02, .0275, -.004); ps.lineTo(.0235, .044); ps.quadraticCurveTo(.023, .0495, .018, .05); ps.lineTo(-.018, .05); ps.quadraticCurveTo(-.023, .0495, -.0235, .044); ps.lineTo(-.0275, -.004); ps.quadraticCurveTo(-.029, -.02, -.0335, -.044); ps.quadraticCurveTo(-.034, -.051, -.027, -.053);
    mesh(boxUV(new T.ExtrudeGeometry(h, { depth: .022, bevelEnabled: true, bevelSize: .003, bevelThickness: .006, bevelSegments: 6, curveSegments: 16 })), M.yoke, 0, 0, -.016, w); mesh(boxUV(new T.ExtrudeGeometry(ps, { depth: .004, bevelEnabled: true, bevelSize: .003, bevelThickness: .0045, bevelSegments: 6, curveSegments: 16 })), pad, 0, -.0005, .0125, w);
    coil([[.004, -.06, -.222], [.012, -.1, -.245], [.02, -.115, -.29], [.018, -.075, -.35]], .0062, .0016, 26, g); return g;
  });
}
