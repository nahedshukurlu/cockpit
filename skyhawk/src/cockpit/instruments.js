/* Round instruments. Every gauge is a recessed face, separate needles, a bezel and a glass.
   gauges[name].set(value) moves the needles; stage 3 will drive these from the systems model. */
import { T, M, mesh, group, turn, knob, canvasTex, screw, FONT } from './parts.js';
import { GAUGES, K, X, Y, FACE } from './layout.js';

const W = '#eeece4', S = 1024, rad = d => d * Math.PI / 180;
export const gauges = {};
export const faceMats = [];
const interp = t => v => { if (v <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (v <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; return p + (q - p) * (v - a) / (b - a); } return t[t.length - 1][1]; };

/* Drawing helper: unit circle radius 1 = visible dial edge, angles clockwise from 12 o'clock. */
class Dial {
  constructor(bg = '#0d0d0e', size = S) { const c = this.c = document.createElement('canvas'); c.width = c.height = size; const g = this.g = c.getContext('2d'); g.scale(size / 2, size / 2); g.translate(1, 1); if (bg) { g.fillStyle = bg; g.fillRect(-1, -1, 2, 2); } g.textAlign = 'center'; g.textBaseline = 'middle'; }
  p(a, r, cx = 0, cy = 0) { return [cx + Math.sin(rad(a)) * r, cy - Math.cos(rad(a)) * r]; }
  tick(a, r0, r1, w = .012, col = W, cx = 0, cy = 0) { const g = this.g; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...this.p(a, r0, cx, cy)); g.lineTo(...this.p(a, r1, cx, cy)); g.stroke(); return this; }
  arc(a0, a1, r, w, col, cx = 0, cy = 0) { const g = this.g; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, r, rad(a0 - 90), rad(a1 - 90)); g.stroke(); return this; }
  text(t, x, y, h, { col = W, font = FONT, weight = 700, align = 'center', rot = 0, squeeze = 1 } = {}) { const g = this.g; g.save(); g.translate(x, y); g.rotate(rad(rot)); g.scale(squeeze * .01, .01); g.font = `${weight} ${h / .72 * 100}px ${font}`; g.fillStyle = col; g.textAlign = align; String(t).split('\n').forEach((l, i, a) => g.fillText(l, 0, (i - (a.length - 1) / 2) * h * 145)); g.restore(); return this; }
  at(t, a, r, h, o) { const [x, y] = this.p(a, r); return this.text(t, x, y, h, o); }
  poly(pts, col) { const g = this.g; g.fillStyle = col; g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.fill(); return this; }
  tex() { return canvasTex(this.c); }
}
function plate(d, r, z, parent, { transparent = false } = {}) {
  const map = d.tex(), m = new T.MeshStandardMaterial({ map, roughness: .78, transparent, alphaTest: transparent ? .5 : 0, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0 }); faceMats.push(m);
  const g = mesh(new T.CircleGeometry(r, 72), m, 0, 0, z, parent); g.castShadow = false; return g;
}
/* Flat needle with thickness; pts in dial units pointing up. */
function needle(pts, r, z, mat, parent, hub = .09) {
  const s = new T.Shape(pts.map(p => new T.Vector2(p[0] * r, p[1] * r))), n = group('needle', 0, 0, z, parent);
  mesh(new T.ExtrudeGeometry(s, { depth: .0004, bevelEnabled: true, bevelSize: .00012, bevelThickness: .00012, bevelSegments: 1 }), mat, 0, 0, 0, n);
  if (hub) mesh(turn([[0, .0012], [hub * r * .7, .0012], [hub * r, .0007], [hub * r, 0]], 24), M.needleDark, 0, 0, .0004, n); return n;
}
const taper = (len, w, tail = .2) => [[-w * .6, -tail], [w * .6, -tail], [w, 0], [w, len * .8], [0, len], [-w, len * .8], [-w, 0]];
const spin = (n, a) => { n.rotation.z = -rad(a); };

const build = {
  asi(g, r) {
    const A = interp([[0, 0], [40, 38], [60, 78], [80, 122], [100, 160], [120, 197], [140, 234], [160, 268], [180, 298], [200, 325]]), d = new Dial();
    d.arc(A(40), A(85), .815, .045, W).arc(A(48), A(129), .885, .07, '#1f8a3c').arc(A(129), A(163), .885, .07, '#e0b21c').tick(A(163), .74, .94, .03, '#d3201c');
    for (let v = 40; v <= 200; v += 5) d.tick(A(v), v % 10 ? .84 : .77, .92, v % 20 ? .011 : .018);
    for (let v = 40; v <= 200; v += 20) d.at(v, A(v), .62, .115);
    d.text('AIRSPEED', 0, -.36, .062).text('KNOTS', 0, .3, .075); d.text('TAS', -.02, .47, .05);
    plate(d, r, 0, g); const n = needle(taper(.86, .035), r, .0022, M.needle, g); gauges.asi = { set: v => spin(n, A(v)) }; gauges.asi.set(0);
    knobAt(g, r, -1, -1);
  },
  ai(g, r) {
    // moving card: sky / ground with pitch ladder
    const card = new Dial('#3f86ad'); card.g.fillStyle = '#6b4a30'; card.g.fillRect(-1, 0, 2, 1); card.g.fillStyle = W; card.g.fillRect(-1, -.008, 2, .016);
    for (const p of [5, 10, 15, 20]) { const y = p * .018, w = p % 10 ? .09 : .2; for (const s of [-1, 1]) { card.g.fillRect(-w, s * y - .006, w * 2, .012); if (p % 10 === 0) for (const q of [-1, 1]) card.text(p, q * .27, s * y, .055); } }
    for (const a of [-60, -40, -20, 20, 40, 60]) { card.g.strokeStyle = 'rgba(238,236,228,.6)'; card.g.lineWidth = .009; card.g.beginPath(); card.g.moveTo(0, 0); card.g.lineTo(Math.sin(rad(a)) * 1.2, Math.cos(rad(a)) * 1.2); card.g.stroke(); }
    const horizon = group('horizon', 0, 0, -.004, g); plate(card, r * .98, 0, horizon);
    const ring = new Dial(null); ring.g.fillStyle = '#3f86ad'; ring.g.beginPath(); ring.g.arc(0, 0, 1, Math.PI, 0); ring.g.arc(0, 0, .74, 0, Math.PI, true); ring.g.fill(); ring.g.fillStyle = '#6b4a30'; ring.g.beginPath(); ring.g.arc(0, 0, 1, 0, Math.PI); ring.g.arc(0, 0, .74, Math.PI, 0, true); ring.g.fill();
    for (const a of [10, 20, 30, 60, 90]) for (const s of [-1, 1]) ring.tick(a * s, .78, a % 30 ? .87 : .96, a % 30 ? .014 : .024);
    ring.poly([[-.05, -.94], [.05, -.94], [0, -.79]], W); const rm = plate(ring, r, -.002, g, { transparent: true }); rm.castShadow = true;
    const ptr = needle([[-.045, .62], [.045, .62], [0, .735]], r, -.0014, M.orange, g, 0);
    const mask = new Dial(null); mask.poly([[-.16, .62], [.16, .62], [.42, 1], [-.42, 1]], '#101011'); mask.text('VACUUM', 0, .86, .06); plate(mask, r, -.0008, g, { transparent: true });
    const wing = new T.Shape(); [[-.5, .02], [-.16, .02], [-.09, -.06], [-.05, -.06], [-.12, .055], [-.5, .055]].forEach((p, i) => wing[i ? 'lineTo' : 'moveTo'](p[0] * r, p[1] * r));
    for (const s of [1, -1]) { const q = mesh(new T.ExtrudeGeometry(wing, { depth: .0006, bevelEnabled: false }), M.orange, 0, 0, .001, g); q.scale.x = s; q.material = M.orangeD; } mesh(new T.SphereGeometry(r * .028, 14, 10), M.orange, 0, 0, .001, g);
    const post = mesh(new T.BoxGeometry(r * .03, r * .62, .0006), M.needleDark, 0, -r * .33, .0006, g); post.castShadow = false;
    knobAt(g, r, 0, -1); gauges.ai = { set: (pitch, bank) => { horizon.rotation.z = rad(bank); rm.rotation.z = ptr.rotation.z = rad(bank); horizon.children[0].position.y = -pitch * .018 * r; } }; gauges.ai.set(0, 0);
  },
  alt(g, r) {
    const d = new Dial(); for (let i = 0; i < 50; i++) d.tick(i * 7.2, i % 5 ? .85 : .78, .94, i % 5 ? .01 : .02); for (let i = 0; i < 10; i++) d.at(i, i * 36, .64, .15);
    d.text('ALTITUDE', 0, -.33, .055).text('100\nFEET', .0, -.47, .036).text('CALIBRATED\nTO 20,000 FEET', -.36, -.02, .03);
    d.g.fillStyle = '#050505'; d.g.fillRect(.4, -.085, .34, .17); for (let i = -2; i <= 2; i++) { d.g.fillStyle = W; d.g.fillRect(.42, i * .035 - .003, .05, .006); } d.text('29.9', .6, 0, .06);
    d.poly([[-.12, .28], [.12, .28], [.12, .46], [-.12, .46]], '#e9e6dc'); for (let i = -3; i < 4; i++) d.poly([[-.12, .28 + i * .07], [.12, .38 + i * .07], [.12, .41 + i * .07], [-.12, .31 + i * .07]].map(([x, y]) => [x, Math.min(.46, Math.max(.28, y))]), '#111');
    plate(d, r, 0, g);
    const c = needle([[-.012, -.1], [.012, -.1], [.012, .72], [.06, .9], [-.06, .9], [-.012, .72]], r, .0011, M.needle, g, .05), b = needle([[-.03, -.2], [.03, -.2], [.045, 0], [.075, .36], [0, .5], [-.075, .36], [-.045, 0]], r, .0019, M.needle, g, .06), a = needle(taper(.86, .03, .25), r, .0027, M.needle, g);
    knobAt(g, r, -1, -1); gauges.alt = { set: f => { spin(a, f % 1000 * .36); spin(b, f % 10000 * .036); spin(c, f * .0036); } }; gauges.alt.set(120);
  },
  tc(g, r) {
    const d = new Dial(); d.text('D.C.\nELEC.', 0, -.6, .055).text('TURN COORDINATOR', 0, .3, .062, { squeeze: .92 }).text('L', -.62, .4, .1).text('R', .62, .4, .1).text('2 MIN.', 0, .69, .06).text('NO PITCH\nINFORMATION', 0, .85, .045);
    for (const s of [-1, 1]) { d.tick(90 * s, .8, .95, .035); d.tick(110 * s, .8, .95, .035); } plate(d, r, 0, g);
    const tube = mesh(new T.TorusGeometry(r * 1.5, r * .075, 14, 40, .62), new T.MeshPhysicalMaterial({ color: '#d9d5c4', roughness: .08, clearcoat: 1 }), 0, r * 1.98, .0006, g); tube.rotation.z = -Math.PI / 2 - .31; tube.scale.z = .5;
    for (const s of [-1, 1]) mesh(new T.BoxGeometry(r * .012, r * .17, .0004), M.needleDark, s * r * .1, r * .48 - r * .0, .0032, g).position.y = -r * -.0 + r * 1.98 - r * 1.497;
    const ball = mesh(new T.SphereGeometry(r * .07, 18, 14), M.needleDark, 0, r * .48, .0022, g);
    const pl = group('plane', 0, r * .02, .0024, g), sh = new T.Shape(); [[-.72, .035], [-.1, .055], [-.05, .11], [-.02, .12], [-.02, .26], [-.13, .28], [-.13, .31], [.13, .31], [.13, .28], [.02, .26], [.02, .12], [.05, .11], [.1, .055], [.72, .035], [.72, -.012], [.1, -.035], [0, -.1], [-.1, -.035], [-.72, -.012]].forEach((p, i) => sh[i ? 'lineTo' : 'moveTo'](p[0] * r, p[1] * r));
    mesh(new T.ExtrudeGeometry(sh, { depth: .0006, bevelEnabled: true, bevelSize: .0002, bevelThickness: .0002, bevelSegments: 1 }), M.needle, 0, 0, 0, pl);
    // the inclinometer sits in the lower half: flip the arc so it curves like a smile
    tube.position.y = r * .98; ball.position.y = -r * .52; tube.rotation.z = -Math.PI / 2 - .31;
    gauges.tc = { set: (t, b = 0) => { pl.rotation.z = -rad(t); ball.position.x = b * r * .4; } }; gauges.tc.set(0);
  },
  dg(g, r) {
    const c = new Dial('#0d0d0e'); for (let a = 0; a < 360; a += 5) c.tick(a, a % 10 ? .8 : .74, .87, a % 10 ? .011 : .017);
    for (let a = 0; a < 360; a += 30) c.at({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[a] ?? a / 10, a, .61, a % 90 ? .1 : .13, { rot: a });
    const card = group('card', 0, 0, 0, g); plate(c, r, 0, card); const bug = needle([[-.09, .86], [-.09, .98], [-.03, .98], [0, .91], [.03, .98], [.09, .98], [.09, .86]], r, .0006, M.orange, card, 0);
    const o = new Dial(null); for (let a = 0; a < 360; a += 45) if (a) o.tick(a, .92, 1, .022); o.poly([[-.05, -1], [.05, -1], [0, -.86]], '#e8571a'); plate(o, r, .0012, g, { transparent: true });
    const s = new T.Shape(); [[0, .5], [.035, .44], [.035, .16], [.33, .05], [.33, -.02], [.035, .0], [.03, -.26], [.13, -.33], [.13, -.38], [0, -.35], [-.13, -.38], [-.13, -.33], [-.03, -.26], [-.035, 0], [-.33, -.02], [-.33, .05], [-.035, .16], [-.035, .44]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0] * r, p[1] * r)); mesh(new T.ExtrudeGeometry(s, { depth: .0004, bevelEnabled: false }), M.orangeD, 0, 0, .002, g);
    knobAt(g, r, -1, -1); knobAt(g, r, 1, -1, M.orange); gauges.dg = { set: (h, b) => { card.rotation.z = rad(h); if (b != null) spin(bug, b); } }; gauges.dg.set(4, 30);
  },
  vsi(g, r) {
    const A = v => 270 + Math.sign(v) * interp([[0, 0], [500, 38], [1000, 84], [1500, 128], [2000, 172]])(Math.abs(v)), d = new Dial();
    for (let v = 0; v <= 2000; v += 100) for (const s of [-1, 1]) d.tick(A(v * s), v % 500 ? .82 : .74, .93, v % 500 ? .011 : .02);
    d.at('0', 270, .6, .14); for (const v of [5, 10, 15]) for (const s of [-1, 1]) d.at(v, A(v * 100 * s), .58, .12); d.at('20', 90, .6, .13);
    d.text('UP', -.4, -.17, .065).text('DN', -.4, .17, .065).text('VERTICAL\nSPEED', .17, -.2, .058).text('100 FEET\nPER MIN', .17, .2, .048); plate(d, r, 0, g);
    const n = needle(taper(.8, .034, .22), r, .0022, M.needle, g); gauges.vsi = { set: v => spin(n, A(v)) }; gauges.vsi.set(0);
  },
  tach(g, r) {
    const A = interp([[0, 230], [3500, 490]]), d = new Dial(); d.arc(A(2100), A(2500), .87, .06, '#1f8a3c').tick(A(2700), .74, .95, .032, '#d3201c');
    for (let v = 0; v <= 3500; v += 100) d.tick(A(v), v % 500 ? .82 : .74, .92, v % 500 ? .011 : .02); for (let v = 5; v <= 35; v += 5) d.at(v, A(v * 100), .58, .12);
    d.text('RPM', 0, -.25, .085).text('X100', 0, -.12, .05).text('HOURS', 0, .34, .045); d.g.fillStyle = '#050505'; d.g.fillRect(-.27, .42, .54, .14); [...'01284'].forEach((c, i) => { d.g.fillStyle = i === 4 ? '#e9e6dc' : '#17181a'; d.g.fillRect(-.255 + i * .103, .43, .095, .12); d.text(c, -.207 + i * .103, .492, .078, { col: i === 4 ? '#111' : W }); });
    plate(d, r, 0, g); const n = needle(taper(.86, .034), r, .0022, M.needle, g); gauges.tach = { set: v => spin(n, A(v)) }; gauges.tach.set(0);
  },
  cdi1: (g, r) => cdi(g, r, 'cdi1', true), cdi2: (g, r) => cdi(g, r, 'cdi2', false),
  adf(g, r) {
    const d = rose(); plate(d, r, 0, g); const m = M.yellow, n = needle([[-.02, -.7], [-.06, -.74], [0, -.62], [.06, -.74], [.02, -.7], [.02, .6], [.085, .6], [0, .84], [-.085, .6], [-.02, .6]], r, .0018, m, g, .05);
    knobAt(g, r, -1, -1); gauges.adf = { set: a => spin(n, a) }; gauges.adf.set(-12);
  },
  // Small two-in-one engine gauges: left and right scales with their own needles
  fuel: (g, r) => dual(g, r, 'fuel', { title: 'FUEL QTY', sub: 'GAL', L: { lab: 'L', t: [[0, 'E'], [5, '5'], [10, ''], [15, ''], [20, ''], [26, 'F']], max: 26, red: [0, .6], v: 18 }, R: { lab: 'R', t: [[0, 'E'], [5, '5'], [10, ''], [15, ''], [20, ''], [26, 'F']], max: 26, red: [0, .6], v: 17 } }),
  egt: (g, r) => dual(g, r, 'egt', { title: 'EGT', title2: 'FUEL\nFLOW', sub: '', L: { lab: 'EGT', t: [[0, ''], [25, ''], [50, ''], [75, ''], [100, '']], max: 100, v: 0 }, R: { lab: 'GPH', t: [[0, '0'], [5, '5'], [10, '10'], [15, '15'], [20, '']], max: 20, green: [0, 12], v: 0 } }),
  oil: (g, r) => dual(g, r, 'oil', { title: 'OIL', sub: '', L: { lab: '°F', t: [[75, '75'], [100, '100'], [150, '150'], [200, '200'], [245, '245']], min: 75, max: 245, green: [100, 245], redAt: [245], v: 75 }, R: { lab: 'PSI', t: [[0, '0'], [20, '20'], [60, '60'], [90, ''], [115, '115']], max: 115, green: [50, 90], redAt: [20, 115], v: 0 } }),
  vac: (g, r) => dual(g, r, 'vac', { title: 'VAC', title2: 'AMP', sub: '', L: { lab: 'IN.HG', t: [[3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7']], min: 3, max: 7, green: [4.5, 5.5], v: 3 }, R: { lab: 'AMP', t: [[-60, '-60'], [-30, ''], [0, '0'], [30, ''], [60, '+60']], min: -60, max: 60, v: -6 } }),
  clock(g, r) {
    const d = new Dial('#141416', 512); d.text('O.A.T./VOLTS', 0, -.77, .085).text('SELECT', -.36, .8, .075).text('CONTROL', .36, .8, .075); plate(d, r, 0, g);
    const c = document.createElement('canvas'); c.width = 320; c.height = 230; const k = c.getContext('2d'); k.fillStyle = '#8f9379'; k.fillRect(0, 0, 320, 230); k.fillStyle = '#20231c'; segText(k, '12:46', 24, 18, 40, 82, 9); segText(k, '24.1', 60, 126, 40, 82, 9); k.font = `700 26px ${FONT}`; k.fillText('LT', 278, 40); k.fillText('E', 284, 200);
    const m = new T.MeshPhysicalMaterial({ map: canvasTex(c), roughness: .4, clearcoat: .6 }); mesh(new T.PlaneGeometry(r * 1.28, r * .92), m, 0, r * .04, .0008, g); gauges.clock = { mat: m, set() { } };
    for (const s of [-1, 1]) mesh(turn([[0, .003], [r * .07, .003], [r * .085, .002], [r * .085, 0]], 20), M.satin, s * r * .36, -r * .62, 0, g);
  }
};
function rose() { const d = new Dial(); for (let a = 0; a < 360; a += 5) d.tick(a, a % 10 ? .85 : .8, .93, a % 10 ? .01 : .016); for (let a = 0; a < 360; a += 30) d.at({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[a] ?? a / 10, a, .68, .1, { rot: a }); return d; }
function cdi(g, r, name, gs) {
  const card = group('card', 0, 0, 0, g); plate(rose(), r, 0, card); const d = new Dial(null); d.g.fillStyle = '#0a0a0b'; d.g.beginPath(); d.g.arc(0, 0, .56, 0, 7); d.g.fill(); d.g.strokeStyle = W; d.g.lineWidth = .009; d.g.beginPath(); d.g.arc(0, 0, .07, 0, 7); d.g.stroke();
  for (let i = -5; i <= 5; i++) if (i) { d.g.fillStyle = W; d.g.beginPath(); d.g.arc(i * .085, 0, .014, 0, 7); d.g.fill(); if (gs) { d.g.beginPath(); d.g.arc(0, i * .085, .014, 0, 7); d.g.fill(); } }
  d.g.fillStyle = '#b3241d'; d.g.fillRect(.2, -.3, .17, .1); d.text('NAV', .285, -.25, .05); if (gs) { d.g.fillStyle = '#b3241d'; d.g.fillRect(-.37, .2, .15, .1); d.text('GS', -.295, .25, .05); } d.poly([[-.04, -.98], [.04, -.98], [0, -.88]], '#e8b51a'); plate(d, r, .0008, g, { transparent: true });
  const v = mesh(new T.BoxGeometry(r * .022, r * .96, .0005), M.needle, 0, 0, .0018, g), h = gs && mesh(new T.BoxGeometry(r * .96, r * .022, .0005), M.needle, 0, 0, .0023, g);
  knobAt(g, r, -1, -1); gauges[name] = { set: (obs, dev = 0, gd = 0) => { card.rotation.z = rad(obs); v.position.x = dev * r * .42; if (h) h.position.y = gd * r * .42; } }; gauges[name].set(gs ? 40 : 310, gs ? .1 : -.35, .25);
}
function dual(g, r, name, o) {
  const d = new Dial('#0d0d0e', 640), ns = [];
  for (const [side, q] of [[-1, o.L], [1, o.R]]) {
    const cx = side * .3, min = q.min ?? 0, A = v => side * (150 - 120 * (v - min) / (q.max - min)), R = .6;
    const arc = (a, b, col) => { const [x, y] = [A(a), A(b)].sort((m, n) => m - n); d.arc(x, y, R - .015, .06, col, cx * .4, 0); };
    if (q.green) arc(...q.green, '#1f8a3c'); if (q.red) arc(q.red[0] - .5, q.red[1], '#d3201c'); (q.redAt || []).forEach(v => d.tick(A(v), R - .1, R + .06, .035, '#d3201c', cx * .4, 0));
    for (const [v, l] of q.t) { d.tick(A(v), R - .06, R + .05, .02, W, cx * .4, 0); if (l) { const [x, y] = d.p(A(v), R + .19, cx * .4, 0); d.text(l, x, y, .1, { squeeze: .85 }); } }
    d.text(q.lab, side * .2, .32, .085, { squeeze: .85 }); ns.push([cx * .4 * r, A, q.v]);
  }
  if (o.title2) { d.text(o.title, -.2, -.48, .1).text(o.title2, .22, -.46, .09); } else d.text(o.title, 0, -.5, .11); if (o.sub) d.text(o.sub, 0, .6, .085); plate(d, r, 0, g);
  const hs = ns.map(([x, A, v]) => { const n = needle(taper(.56, .03, .1), r, .0016, M.needle, g, .07); n.position.x = x; spin(n, A(v)); return [n, A]; }); gauges[name] = { set: (a, b) => { spin(hs[0][0], hs[0][1](a)); spin(hs[1][0], hs[1][1](b)); } };
}
/* Seven segment digits, for LCD and gas discharge displays. */
export function segText(k, str, x, y, w, h, t) {
  const map = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd', '-': 'g', ' ': '' };
  k.save(); k.transform(1, 0, -.09, 1, 0, 0);
  for (const c of str) {
    if (c === '.') { k.fillRect(x - w * .22 + (y + h) * .09, y + h - t, t, t); continue; } if (c === ':') { k.fillRect(x + (y + h / 2) * .09, y + h * .28, t, t); k.fillRect(x + (y + h / 2) * .09, y + h * .66, t, t); x += w * .5; continue; }
    const X0 = x + (y + h / 2) * .09, b = (a, q, p, s) => k.fillRect(X0 + a, y + q, p, s), H = h / 2;
    for (const s of map[c] || '') ({ a: () => b(t * .6, 0, w - t * 1.2, t), d: () => b(t * .6, h - t, w - t * 1.2, t), g: () => b(t * .6, H - t / 2, w - t * 1.2, t), f: () => b(0, t * .6, t, H - t * .9), e: () => b(0, H + t * .3, t, H - t * .9), b: () => b(w - t, t * .6, t, H - t * .9), c: () => b(w - t, H + t * .3, t, H - t * .9) })[s]();
    x += w * 1.42;
  } k.restore();
}
/* Adjustment knob on the instrument's corner lug. */
function knobAt(g, r, sx, sy, mat = M.satin) { const a = sx ? .84 : 0, x = sx * r * a, y = sy * r * (sx ? .84 : 1.12), q = knob(r * .17, .0105, { flutes: 18, depth: .1, mat }); q.position.set(x * 1.06, y * 1.03, .0052); mesh(turn([[r * .24, .0012], [r * .27, 0]], 28), M.bezel, x * 1.06, y * 1.03, .005, g); g.add(q); }

export function buildInstruments(parent) {
  M.ring = new T.MeshStandardMaterial({ color: '#a9aaa6', roughness: .5, metalness: .2 }); M.orangeD = M.orange.clone(); M.orangeD.side = T.DoubleSide; M.yellow = new T.MeshStandardMaterial({ color: '#e9d21c', roughness: .5 });
  for (const [name, px, py, pr] of GAUGES) {
    const x = X(px), y = Y(py), R = pr * K, small = pr < 30, r = R * (small ? .86 : .885), g = group('gauge_' + name, x, y, FACE - .0065, parent);
    build[name](g, r);
    mesh(turn([[r * .985, .0002], [r * .985, .0045], [r * 1.02, .0072], [R * .985, .0079], [R, .0072], [R, .0]], 80), M.bezel, 0, 0, 0, g); if (/cdi|adf/.test(name)) mesh(turn([[r * 1.0, .0068], [r * 1.02, .0082], [r * 1.05, .0084], [r * 1.065, .0078], [r * 1.065, .006]], 80), M.ring, 0, 0, .0001, g);
    const gl = mesh(new T.CircleGeometry(r * 1.005, 64), M.glass, 0, 0, .0052, g); gl.castShadow = gl.receiveShadow = false; gl.renderOrder = 5; gl.userData.glass = true;
    const s = R * (small ? .84 : .83); for (const a of [-1, 1]) for (const b of [-1, 1]) if (!((['asi', 'alt', 'cdi1', 'cdi2', 'adf', 'dg'].includes(name) && a < 0 && b < 0) || (name === 'dg' && b < 0))) screw(x + a * s, y + b * s, FACE + .0002, small ? .0024 : .0029);
  }
}
