/* 172S analogue instrument panel, glareshield, lower switch panel and pedestal. Original geometry, laid out from Figure 7-2. */
import { T, M, mesh, group, box, turn, knob, screw, flushScrews, Print, breaker, toggle, rocker, canvasTex, boxUV, coil, NARROW, FONT } from './parts.js';
import { GAUGES, RADIOS, YOKES, YOKE_Y, LOWER, K, X, Y, FACE, REG } from './layout.js';
import { buildInstruments, gauges } from './instruments.js';
import { buildRadios } from './radios.js';

const L = X(125), Rr = X(1062), topY = Y(457), botY = Y(762);
/* Panel outline from lower left, over the arched top, to lower right. */
export function archPoints(n = 26) {
  const pts = [[L, Y(570)]], c = (x0, y0, x1, y1, x2, y2, x3, y3) => { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]); } };
  c(L, Y(570), L + .004, Y(500), X(190), Y(464), X(380), topY); c(X(380), topY, X(500), Y(456), X(690), Y(456), X(815), topY); c(X(815), topY, X(1000), Y(464), Rr - .004, Y(500), Rr, Y(570)); return pts;
}
const slab = (shape, d, mat, z, parent, bevel = .0006) => mesh(boxUV(new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 48 })), mat, 0, 0, z, parent);
const hole = (s, x, y, r) => { const p = new T.Path(); p.absarc(x, y, r, 0, 7, true); s.holes.push(p); };
const rr = (x0, y0, x1, y1, r) => { const s = new T.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
const px = (x0, y0, x1, y1, r = .003) => rr(X(x0), Y(y1), X(x1), Y(y0), r);

function mainPanel(P) {
  const s = new T.Shape(); s.moveTo(L, botY); archPoints().forEach(p => s.lineTo(...p)); s.lineTo(Rr, botY); s.closePath();
  for (const [, x, y, r] of GAUGES) hole(s, X(x), Y(y), r * K * .998);
  const q = new T.Path(), x0 = X(RADIOS.x0 - 1), x1 = X(RADIOS.x1 + 1), a = Y(471), b = Y(760); q.moveTo(x0, b); q.lineTo(x0, a); q.lineTo(x1, a); q.lineTo(x1, b); q.closePath(); s.holes.push(q);
  slab(s, .0022, M.panel, FACE - .0028, P);
  const bk = new T.Shape(); bk.moveTo(L, botY); archPoints().forEach(p => bk.lineTo(...p)); bk.lineTo(Rr, botY); mesh(new T.ShapeGeometry(bk), M.hole, 0, 0, FACE - .03, P);
  // raised overlay plate that carries the six flight instruments
  const o = px(252, 463, 501, 657, .003); for (const [, x, y, r] of GAUGES.slice(0, 6)) hole(o, X(x), Y(y), r * K * 1.005); slab(o, .0009, M.panel, FACE - .0004, P, .0004);
  // seams between removable panel sections
  for (const [ax, ay, bx, by] of [[501, 462, 501, 760], [598, 466, 598, 760], [748, 466, 748, 760], [375, 657, 375, 760]]) mesh(new T.PlaneGeometry(.0007, (by - ay) * K), M.hole, X(ax), Y((ay + by) / 2), FACE + .00015, P);
  for (const [x, y] of [[143, 560], [122, 637], [130, 741], [246, 475], [375, 464], [495, 463], [587, 463], [256, 568], [256, 651], [333, 651], [418, 651], [495, 651], [495, 568], [587, 570], [587, 657], [380, 755], [366, 755], [485, 755], [586, 755], [249, 755], [757, 463], [855, 466], [955, 480], [1052, 569], [1061, 657], [1053, 741], [757, 568], [757, 681], [757, 697], [757, 755], [803, 755], [815, 755], [895, 755], [977, 755], [613, 750], [730, 750]]) screw(X(x), Y(y), FACE + (x > 252 && x < 500 && y > 463 && y < 657 ? .0009 : .0002), .0036);
}
function yokeCollars(P) { for (const x of YOKES) { const g = group('yoke_collar', X(x), Y(YOKE_Y), FACE, P); mesh(turn([[.0125, .012], [.016, .012], [.021, .008], [.0225, .002], [.0225, 0]], 48), M.black, 0, 0, 0, g); for (const a of [45, 135, 225, 315]) screw(X(x) + Math.cos(a / 57.3) * .0205 * 1.35, Y(YOKE_Y) + Math.sin(a / 57.3) * .0205 * 1.35, FACE + .0002, .003); } }

function topStrip(P, pr) {
  mesh(box(48 * K, 10 * K, .002, .0008), M.black, X(324), Y(476), FACE + .0012, P);
  // annunciator
  const g = group('annunciator', X(436), Y(477), FACE, P); mesh(box(70 * K, 21 * K, .005, .0014), M.black, 0, 0, .001, g); for (const s of [-1, 1]) screw(X(436 + s * 32.5), Y(477), FACE + .0035, .0018);
  const c = document.createElement('canvas'); c.width = 900; c.height = 270; const k = c.getContext('2d'), t = canvasTex(c); let was = '';
  gauges.ann = { set(o) { const id = JSON.stringify(o); if (id === was) return; was = id; k.globalAlpha = 1; k.fillStyle = '#0a0808'; k.fillRect(0, 0, 900, 270); k.font = `700 62px ${NARROW}`; k.textBaseline = 'middle'; const w = (t, x, y, col, on) => { k.fillStyle = col; k.globalAlpha = on ? 1 : .13; k.fillText(t, x, y); }; w('L', 40, 78, '#ffab1a', o.fuelL); w('LOW FUEL', 84, 78, '#ffab1a', o.fuelL || o.fuelR); w('R', 306, 78, '#ffab1a', o.fuelR); w('OIL PRESS', 40, 190, '#ff2a12', o.oil); w('L', 380, 190, '#ffab1a', o.vacL); w('VAC', 424, 190, '#ffab1a', o.vacL || o.vacR); w('R', 536, 190, '#ffab1a', o.vacR); w('VOLTS', 660, 190, '#ff2a12', o.volts); t.needsUpdate = true; } }; gauges.ann.set({});
  mesh(new T.PlaneGeometry(60 * K, 17 * K), new T.MeshPhysicalMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: 1.4, roughness: .15, clearcoat: .5 }), 0, 0, .0037, g).castShadow = false;
  toggle('ANN_TST_BRT_DIM', false, X(484), Y(479), FACE, P); pr.text('TST', X(484), Y(467), 1.6).text('BRT', X(494), Y(479), 1.4).text('DIM', X(484), Y(490), 1.5);
  // NAV/GPS source annunciator switch (needs the GPS option)
  const n = group('nav_gps', X(543), Y(474), FACE, P); mesh(box(30 * K, 14 * K, .004, .001), M.black, 0, 0, .001, n); pr2(n, ['NAV', 'GPS'], [27, 11], ['#4fd05a', '#777']);
}
function pr2(g, words, [w, h], cols) { const c = document.createElement('canvas'); c.width = w * 14; c.height = h * 14; const k = c.getContext('2d'); k.fillStyle = '#0b0b0c'; k.fillRect(0, 0, 999, 999); k.font = `700 80px ${NARROW}`; k.textAlign = 'center'; k.textBaseline = 'middle'; words.forEach((t, i) => { k.fillStyle = cols[i]; k.fillText(t, c.width * (i + .5) / words.length, c.height / 2, c.width / words.length - 8); }); const t = canvasTex(c); mesh(new T.PlaneGeometry(w * K, h * K), new T.MeshPhysicalMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .7, roughness: .2 }), 0, 0, .0031, g); }

function leftSub(P, pr) {
  pr.text('MANEUVERING SPEED\n105 KIAS', X(219), Y(494), 1.3);
  pr.text('WARNING', X(168), Y(527), 1.9).text('ASSURE THAT ALL\nCONTAMINANTS, INCLUDING\nWATER, ARE REMOVED FROM\nFUEL AND FUEL SYSTEM\nBEFORE FLIGHT. SEE PILOT\'S\nOPERATING HANDBOOK.', X(166), Y(552), 1.15);
  pr.text('WARNING', X(300), Y(663), 2.1).text('ASSURE THAT SEAT IS LOCKED IN POSITION\nPRIOR TO TAXI, TAKEOFF AND LANDING. FAILURE\nTO PROPERLY LATCH SEAT AND HEED ALL SAFETY\nINSTRUCTIONS CAN RESULT IN BODILY INJURY OR DEATH.', X(300), Y(675), 1.12);
  pr.text('WINTERIZATION KIT MUST BE REMOVED WHEN\nOUTSIDE AIR TEMPERATURE IS ABOVE 20°F.', X(300), Y(693), 1.12);
  pr.text('WARNING: PITOT HEATER MUST BE ON WHEN OPERATING\nBELOW 40°F IN INSTRUMENT METEOROLOGICAL CONDITIONS.', X(236), Y(703.5), 1.1);
  mesh(box(204 * K, 37 * K, .0032, .0012), M.black, X(243), Y(727), FACE + .0009, P); for (const [x, y] of [[148, 715], [338, 715], [148, 739], [338, 739], [243, 714]]) screw(X(x), Y(y), FACE + .0025, .0023);
  ['AVN\nFAN', 'AUTO\nPILOT', 'GPS', 'NAV\nCOM 1', 'NAV\nCOM 2', 'ADF', 'XPNDR'].forEach((t, i) => { const x = X(162 + i * 25.5); breaker(i > 2 && i < 5 ? 10 : 5, x, Y(731), FACE + .0025, P, .0056); });
}
function rightSide(P, pr) {
  pr.text('SMOKING PROHIBITED', X(806), Y(474), 2.6);
  mesh(box(128 * K, 96 * K, .0012, .0006), M.black, X(860), Y(538), FACE + .0006, P); const pl = new Print(X(797), Y(585), X(923), Y(491), 9); pl.line([[X(799), Y(493)], [X(921), Y(493)], [X(921), Y(583)], [X(799), Y(583)], [X(799), Y(493)]], .45);
  pl.text('The markings and placards installed in this airplane contain\noperating limitations which must be complied with when operating\nthis airplane in the Normal Category. Other operating limitations\nwhich must be complied with when operating this airplane in this\ncategory or in the Utility Category are contained in the Pilot\'s\nOperating Handbook and FAA Approved Airplane Flight Manual.\n\nNormal Category   No acrobatic maneuvers, including spins,\n                  approved.\nUtility Category  No acrobatic maneuvers approved, except those\n                  listed in the Pilot\'s Operating Handbook.\nSpin Recovery     Opposite rudder, forward elevator,\n                  neutralize controls.', X(803), Y(530), 1.5, { align: 'left', weight: 400, squeeze: .88 }).text('Flight into known icing conditions prohibited.', X(860), Y(569), 1.5).text('DAY-NIGHT-VFR-IFR', X(860), Y(578), 1.7); pl.mesh(FACE + .0014, P);
  const e = group('ELT', X(977), Y(527), FACE, P); mesh(box(20 * K, 26 * K, .004, .001), M.black, 0, 0, .001, e); rocker('ELT_switch', false, .0095, .014, M.satin, 0, 0, .003, e); pr.text('ON', X(961), Y(520), 1.5).text('AUTO', X(959), Y(534), 1.4).text('ELT', X(977), Y(508), 1.7);
  const h = group('hour_meter', X(977), Y(565), FACE, P); mesh(box(34 * K, 20 * K, .006, .002), M.bezel, 0, 0, .001, h); const c = document.createElement('canvas'); c.width = 300; c.height = 150; const k = c.getContext('2d'); k.fillStyle = '#0c0c0d'; k.fillRect(0, 0, 300, 150); k.fillStyle = '#d9d6cc'; k.font = `700 26px ${FONT}`; k.textAlign = 'center'; k.fillText('HOURS', 150, 34); [...'01284'].concat('6').forEach((d, i) => { k.fillStyle = i === 5 ? '#e4e1d6' : '#1c1d1f'; k.fillRect(28 + i * 41, 56, 38, 58); k.fillStyle = i === 5 ? '#111' : '#eee'; k.font = `700 44px ${FONT}`; k.fillText(d, 47 + i * 41, 101); }); mesh(new T.PlaneGeometry(27 * K, 13 * K), new T.MeshPhysicalMaterial({ map: canvasTex(c), roughness: .25, clearcoat: .7 }), 0, 0, .0041, h); for (const s of [-1, 1]) screw(X(977 + s * 22), Y(565), FACE + .0002, .0026);
}

function lowerPanel(P, pr) {
  const Z = FACE + .001, B = Y(LOWER.bottom);
  slab(px(125, 763, 470, 852, .002), .0024, M.lower, FACE - .0014, P); // left switch panel
  const c = px(470.8, 763, 1066, 852, .002); slab(c, .0024, M.lower, FACE - .0014, P);
  for (const [x, y] of [[160, 770], [196, 770], [375, 770], [462, 769], [160, 843], [196, 843], [375, 843], [462, 842], [738, 770], [1050, 768]]) screw(X(x), Y(y), Z + .0002, .0034);
  // ignition
  const ig = group('IGNITION', X(177), Y(803), Z, P); mesh(turn([[.0082, .004], [.0098, .0046], [.0112, .0036], [.0118, 0]], 48), M.steel, 0, 0, 0, ig); const cy = group('cylinder', 0, 0, 0, ig); mesh(turn([[0, .0048], [.0078, .0048], [.0082, .004], [.0082, 0]], 40), M.brushed, 0, 0, 0, cy); mesh(box(.0016, .0072, .0004, .0001, 1), M.hole, 0, 0, .0049, cy);
  const key = group('key', 0, 0, .0049, cy), ks = new T.Shape(); ks.absarc(0, .02, .0115, -1.2, 4.34); ks.lineTo(-.0035, .0075); ks.lineTo(.0035, .0075); hole(ks, 0, .026, .0024); const bow = mesh(new T.ExtrudeGeometry(ks, { depth: .0018, bevelEnabled: true, bevelSize: .0004, bevelThickness: .0004, bevelSegments: 2 }), M.brushed, 0, 0, 0, key); bow.rotation.set(Math.PI / 2, 0, 0); bow.rotation.order = 'YXZ'; bow.rotation.y = 0; bow.position.set(0, .0009, 0); key.rotation.z = Math.PI / 2; mesh(box(.0018, .0066, .01, .0004, 1), M.brushed, 0, 0, .004, key); cy.rotation.z = .95;
  pr.text('MAGNETOS', X(178), Y(781), 1.7); [['OFF', -55], ['R', -22], ['L', 0], ['BOTH', 24], ['START', 56]].forEach(([t, a]) => pr.text(t, X(177) + Math.sin(a / 57.3) * .0178, Y(803) + Math.cos(a / 57.3) * .0168, 1.35));
  // split MASTER and AVIONICS MASTER rockers
  for (const [n, x, mat, up, a, b] of [['MASTER', 222, M.red, 'MASTER', 'ALT', 'BAT'], ['AVIONICS', 375, M.white, 'AVIONICS\nMASTER', 'BUS 1', 'BUS 2']]) { mesh(box(22 * K, 36 * K, .003, .0008), M.black, X(x), Y(805), Z + .0004, P); rocker(n + '_L', true, .0098, .031, mat, X(x) - .0052, Y(805), Z + .001, P); rocker(n + '_R', true, .0098, .031, mat, X(x) + .0052, Y(805), Z + .001, P); pr.text(up, X(x), Y(up.includes('\n') ? 781 : 783), 1.45).text(a, X(x) - .0062, Y(829), 1.25).text(b, X(x) + .0062, Y(829), 1.25); }
  pr.text('ON', X(206), Y(792), 1.3).text('OFF', X(206), Y(818), 1.3).text('ON', X(391), Y(792), 1.3).text('OFF', X(391), Y(818), 1.3);
  ['FLAP', 'INST', 'AVN\nBUS 1', 'AVN\nBUS 2', 'TURN\nCOORD', 'INST\nLTS'].forEach((t, i) => { const x = X(243 + i * 18.7); breaker([10, 5, 15, 15, 5, 5][i], x, Y(786), Z, P); pr.text(t, x, Y(774.5), 1.15); });
  [['FUEL\nPUMP', 0], ['BCN', 0], ['LAND', 0], ['TAXI', 0], ['NAV', 0], ['STROBE', 0], ['PITOT\nHEAT', 0]].forEach(([t, on], i) => { const x = X(243 + i * 19); toggle('SW_' + t.replace('\n', '_'), !!on, x, Y(824), Z, P); pr.text(t, x, Y(812), 1.12).text('OFF', x, Y(837), 1.1); }); pr.text('LIGHTS', X(299), Y(803.5), 1.3); pr.line([[X(256), Y(807)], [X(256), Y(803.5)], [X(288), Y(803.5)]], .25).line([[X(310), Y(803.5)], [X(346), Y(803.5)], [X(346), Y(807)]], .25);
  ['ALT\nFLD', 'WARN'].forEach((t, i) => { breaker(5, X(396 + i * 19), Y(786), Z, P); pr.text(t, X(396 + i * 19), Y(774.5), 1.15); });
  // dimmers
  for (const [y, a, b] of [[797, 'RADIO LT', 'PANEL LT'], [840, 'GLARESHIELD LT', 'PEDESTAL LT']]) { const g = group('dimmer_' + a, X(539), Y(y), Z, P), k1 = knob(.0098, .007, { flutes: 30, depth: .05 }), k2 = knob(.0062, .0085, { flutes: 22, depth: .06, mat: M.alu }); k2.position.z = .007; g.add(k1, k2); pr.text(a, X(531), Y(y - 21), 1.55, { align: 'left' }).text(b, X(531), Y(y - 15.5), 1.55, { align: 'left' }); pr.arc(X(539), Y(y), .0145, -150, -40).text('BRT', X(521.5), Y(y + 2), 1.1); }
  // throttle: locking collar, steel shaft, black round knob
  const th = group('THROTTLE', X(591), Y(797), Z, P); mesh(new T.CylinderGeometry(.0135, .0135, .007, 6).rotateX(Math.PI / 2), M.brushed, 0, 0, .0035, th); { const k = knob(.0128, .011, { flutes: 40, depth: .035, mat: M.alu, taper: .97 }); k.position.z = .007; th.add(k); }
  const tr = group('throttle_rod', 0, 0, .018, th); mesh(new T.CylinderGeometry(.0042, .0042, .066, 24).rotateX(Math.PI / 2), M.steel, 0, 0, .02, tr); mesh(turn([[0, .029], [.011, .0285], [.0165, .026], [.0182, .021], [.018, .015], [.014, .009], [.0075, .005], [.006, 0]], 56), M.satin, 0, 0, .05, tr);
  pr.text('THROT\nPUSH\nOPEN', X(562), Y(797), 1.7);
  // mixture: red vernier knob with points round its edge and a lock button
  const mx = group('MIXTURE', X(646), Y(797), Z, P); mesh(new T.CylinderGeometry(.0125, .0125, .006, 6).rotateX(Math.PI / 2), M.brushed, 0, 0, .003, mx); mesh(turn([[.006, .014], [.0092, .0135], [.0095, .006]], 36), M.brushed, 0, 0, 0, mx);
  const mr = group('mixture_rod', 0, 0, .012, mx); mesh(new T.CylinderGeometry(.0044, .0044, .05, 24).rotateX(Math.PI / 2), M.steel, 0, 0, .02, mr); { const k = knob(.0185, .013, { flutes: 9, depth: .16, mat: M.red, taper: .98 }); k.position.z = .048; mr.add(k); mesh(turn([[.0118, .014], [.0112, .004], [.0085, 0]], 40), M.red, 0, 0, .036, mr); mesh(turn([[0, .008], [.0072, .0076], [.0082, .0062], [.0082, 0]], 36), M.brushed, 0, 0, .058, mr); }
  pr.text('MIX\nPULL\nLEAN', X(620), Y(797), 1.7);
  const as = group('ALT_STATIC', X(618), Y(840), Z, P); mesh(turn([[.0045, .003], [.0075, .003], [.0078, 0]], 32), M.brushed, 0, 0, 0, as); { const k = knob(.0078, .009, { mat: M.red, cap: M.brushed }); k.position.z = .006; as.add(k); } pr.text('ALT\nSTATIC AIR\nPULL ON', X(585), Y(841), 1.45);
  // flap lever with its gated slot
  const f = group('FLAPS', X(756), Y(807), Z, P); mesh(box(38 * K, 50 * K, .0024, .0008), M.black, 0, 0, .0006, f); const sl = new T.Shape(); [[-.0045, .021], [.0045, .021], [.0045, .009], [.0065, .009], [.0065, -.002], [.0045, -.002], [.0045, -.004], [.0065, -.004], [.0065, -.02], [-.0045, -.02]].forEach((p, i) => sl[i ? 'lineTo' : 'moveTo'](...p)); mesh(new T.ShapeGeometry(sl), M.hole, .002, 0, .0019, f);
  const lv = group('flap_lever', .002, .017, 0, f); mesh(box(.0045, .0035, .016, .001), M.steel, 0, 0, .008, lv); const pd = new T.Shape(); pd.moveTo(-.006, -.0035); pd.quadraticCurveTo(0, -.0062, .006, -.0035); pd.lineTo(.006, .0035); pd.quadraticCurveTo(0, .0062, -.006, .0035); mesh(new T.ExtrudeGeometry(pd, { depth: .017, bevelEnabled: true, bevelSize: .0012, bevelThickness: .0012, bevelSegments: 4 }), M.white, 0, 0, .013, lv).scale.x = 1.35;
  mesh(box(.0025, .003, .003, .0004, 1), M.white, -.0115, .017, .002, f); [['UP', .017], ['10°', .0052], ['20°', -.005], ['FULL', -.0165]].forEach(([t, y]) => pr.text(t, X(756) - .0168 + .001, Y(807) + y, 1.4)); pr.rect(X(756) - .0121, Y(807) + .0125, .0016, .0072, '#3f7fd6').rect(X(756) - .0121, Y(807) + .0045, .0016, .021, '#e8e6de'); pr.text('110', X(756) - .0083, Y(807) + .0088, 1).text('85', X(756) - .0083, Y(807) - .007, 1); pr.text('WING FLAPS', X(756), Y(776.5), 1.5);
  for (const [n, y, t] of [['CABIN_HT', 780, 'CABIN HT\nPULL\nON'], ['CABIN_AIR', 818, 'CABIN AIR\nPULL\nON']]) { const g = group(n, X(846), Y(y), Z, P); mesh(turn([[.0066, .005], [.0105, .005], [.0118, .0035], [.012, 0]], 40), M.brushed, 0, 0, 0, g); const k = knob(.0108, .014, { mat: M.satin, cap: M.brushed }); k.position.z = .006; g.add(k); mesh(turn([[0, .0028], [.0038, .0025], [.0044, 0]], 28), M.alu, 0, 0, .0204, g); pr.text(t, X(812), Y(y), 1.45, { align: 'left' }); }
  slab(px(871, 767, 1021, 837, .004), .0022, M.lower, FACE + .0009, P, .0008); mesh(turn([[0, .004], [.0068, .004], [.0078, .003], [.0078, 0]], 36), M.brushed, X(945), Y(780), FACE + .0036, P); mesh(box(.0022, .011, .001, .0002, 1), M.hole, X(945), Y(780), FACE + .0078, P);
  // padded rails under both halves, parking brake handle
  const rail = (x0, x1) => { const s = new T.Shape(); [[0, 0], [.03, -.006], [.036, -.013], [.034, -.022], [.024, -.025], [0, -.018]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); const g = new T.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: true, bevelSize: .002, bevelThickness: .004, bevelSegments: 4 }); g.rotateY(-Math.PI / 2); mesh(boxUV(g), M.black, x1, B + .001, FACE - .001, P); }; rail(X(130), X(462)); rail(X(705), X(1058));
  const pb = group('PARKING_BRAKE', X(299), B - .036, FACE - .005, P); mesh(box(.135, .014, .034, .005, 4), M.black, 0, 0, .012, pb);
}

function pedestal(P, pr) {
  const w = (699 - 475) * K, cx = X(587), top = Y(853) - .0002, g = group('PEDESTAL', 0, 0, 0, P);
  // side profile (z towards the pilot, y up): column, forward curve, fuel selector ledge
  const s = new T.Shape(); s.moveTo(-.2, top); s.lineTo(.004, top); s.lineTo(.026, top - .14); s.lineTo(.03, top - .285); s.quadraticCurveTo(.034, top - .318, .06, top - .328); s.lineTo(.2, top - .352); s.quadraticCurveTo(.212, top - .354, .212, top - .366); s.lineTo(.212, -.72); s.lineTo(-.2, -.72);
  const e = new T.ExtrudeGeometry(s, { depth: w - .008, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 5, curveSegments: 20 }); e.rotateY(-Math.PI / 2); mesh(boxUV(e), M.lower, cx + w / 2 - .004, 0, FACE, g);
  // the upper face leans: work in its own frame
  const f = group('upper', cx, top, FACE + .008, g), tilt = -Math.atan2(.022, .14); f.rotation.x = tilt; const q = new Print(-w / 2, -.3, w / 2, 0);
  // trim wheel in its slot
  const wx = X(517) - cx; mesh(box(.0215, .225, .002, .006), M.hole, wx, -.122, .0008, f); const tw = group('TRIM_WHEEL', wx, -.122, -.052, f); const rim = turn([[.09, -.0075], [.09, .0075], [.0995, .0075], [.102, .004], [.102, -.004], [.0995, -.0075], [.09, -.0075]], 96); rim.rotateY(Math.PI / 2); mesh(rim, M.satin, 0, 0, 0, tw); const nub = new T.CapsuleGeometry(.0058, .006, 6, 14).rotateZ(Math.PI / 2); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832; mesh(nub, M.satin, 0, Math.cos(a) * .101, Math.sin(a) * .101, tw); }
  mesh(box(.028, .18, .0018, .001), M.black, X(490) - cx, -.128, .001, f); mesh(box(.0055, .092, .001, .0005, 1), M.hole, X(494) - cx, -.14, .0021, f); mesh(box(.0075, .003, .0024, .0004, 1), M.white, X(494) - cx, -.142, .0026, f).name = 'trim_pointer';
  q.text('NOSE\nDOWN', X(489) - cx, -.052, 2).text('TAKE\nOFF', X(484) - cx, -.142, 1.6).text('NOSE\nUP', X(489) - cx, -.206, 2);
  // hand microphone on its clip, with the coiled cord
  const mk = group('MICROPHONE', X(642) - cx, -.103, .006, f), ms = new T.Shape(); ms.moveTo(-.017, .056); ms.quadraticCurveTo(0, .066, .017, .056); ms.lineTo(.0215, .03); ms.lineTo(.0135, -.052); ms.quadraticCurveTo(0, -.06, -.0135, -.052); ms.lineTo(-.0215, .03); mesh(boxUV(new T.ExtrudeGeometry(ms, { depth: .019, bevelEnabled: true, bevelSize: .0045, bevelThickness: .0055, bevelSegments: 6, curveSegments: 20 })), M.black, 0, 0, .002, mk); for (let i = 0; i < 9; i++) mesh(box(.024 - Math.abs(i - 4) * .0004, .0012, .0008, .0003, 1), M.hole, 0, .05 - i * .0034, .0268, mk); mesh(box(.0055, .034, .009, .002), M.steel, -.0225, .004, .013, mk); mesh(box(.05, .012, .003, .001), M.steel, 0, -.008, -.002, mk);
  q.text('MIC\nJACK', X(676) - cx, -.013, 2); { const j = group('mic_jack', X(690) - cx, -.034, 0, f); mesh(turn([[.0032, .003], [.0062, .003], [.0066, 0]], 28), M.steel, 0, 0, 0, j); mesh(turn([[0, .022], [.004, .021], [.0052, .012], [.0048, .003]], 24), M.rubber, 0, 0, 0, j); coil([[X(690) - cx, -.034, .022], [X(694) - cx, -.075, .05], [X(692) - cx, -.18, .052], [X(664) - cx, -.215, .046], [X(646) - cx, -.175, .024]], .0052, .0013, 46, f); }
  q.mesh(.0021, f);
  // cover plate, 12 V outlet, fuel shutoff
  const z2 = FACE + .0305; mesh(box(.12, .05, .003, .003), M.black, X(551), top - .378 * .665, z2, g); { const g2 = group('lower_face', 0, top - .232, FACE + .031, g); mesh(box(.094, .032, .006, .004), M.satin, X(551), 0, .002, g2); for (const a of [-1, 1]) screw(X(551) + a * .053, top - .232, FACE + .0325, .003); const k = group('FUEL_SHUTOFF', X(635), -.012, 0, g2); mesh(turn([[.006, .004], [.013, .003], [.0135, 0]], 36), M.brushed, 0, 0, 0, k); const n = knob(.0165, .017, { mat: M.red, cap: M.red }); n.position.z = .012; k.add(n); mesh(turn([[.0055, .012], [.0055, 0]], 20), M.steel, 0, 0, 0, k); }
  const p2 = new Print(X(600), top - .31, X(699), top - .2); p2.text('FUEL SHUTOFF\nPULL OFF', X(668), top - .275, 2); p2.mesh(FACE + .0352, g);
  // fuel selector plate on the ledge
  const fs = group('FUEL_SELECTOR', cx, top - .3342, FACE + .13, g); fs.rotation.x = -Math.PI / 2 + .17; mesh(box(w - .016, .13, .0022, .003), M.black, 0, 0, .0008, fs); const fp = new Print(-w / 2 + .008, -.065, w / 2 - .008, .065); const a3 = [['BOTH', 0, .048, '53.0 GAL', 'TAKEOFF LANDING\nALL FLIGHT ATTITUDES'], ['LEFT', -.074, .004, '26.5 GAL', 'LEVEL FLIGHT ONLY'], ['RIGHT', .074, .004, '26.5 GAL', 'LEVEL FLIGHT ONLY']]; for (const [t, x, y, g1, n] of a3) fp.text(t, x, y, 3.8).text(g1, x, y - .0075, 2.3).text(n, x, y - .0145, 1.5); fp.text('FUEL SELECTOR', 0, -.054, 2.6); fp.line([[0, .024], [0, .029]], .8).line([[-.047, -.004], [-.042, -.004]], .8).line([[.042, -.004], [.047, -.004]], .8); fp.mesh(.0021, fs); for (const [x, y] of [[-.09, .055], [.09, .055], [-.09, -.055], [.09, -.055]]) mesh(turn([[0, .0018], [.003, .0012], [.0034, 0]], 18), M.screw, x, y, .0019, fs);
  mesh(turn([[0, .008], [.013, .008], [.015, .005], [.016, 0]], 40), M.brushed, 0, -.004, .0018, fs); const hs = new T.Shape(); hs.moveTo(-.0075, -.02); hs.quadraticCurveTo(0, -.026, .0075, -.02); hs.lineTo(.0062, .026); hs.quadraticCurveTo(0, .034, -.0062, .026); mesh(new T.ExtrudeGeometry(hs, { depth: .013, bevelEnabled: true, bevelSize: .0025, bevelThickness: .003, bevelSegments: 5 }), M.red, 0, -.004, .012, fs).name = 'selector_handle';
}
/* Padded hood that follows the arched panel edge, and the deck running forward to the windshield. */
function glareshield(P) {
  const pts = archPoints(18).map(p => new T.Vector2(...p)); pts.unshift(new T.Vector2(L, Y(650)), new T.Vector2(L, Y(610))); pts.push(new T.Vector2(Rr, Y(610)), new T.Vector2(Rr, Y(650)));
  const nrm = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = b.clone().sub(a).normalize(); return new T.Vector2(-d.y, d.x); });
  // profile: [distance outside panel edge, z]; under side, rolled lip, upper side, deck
  const lip = .064, r = .0085, prof = [[.0005, FACE - .004], [.003, FACE + .02], [.005, FACE + lip - .012]]; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI; prof.push([.0125 + Math.sin(a) * r, FACE + lip + Math.cos(a) * r - .004]); } prof.push([.0235, FACE + lip - .03], [.027, FACE + .0], [.026, FACE - .05]);
  const n = pts.length, m = prof.length, pos = [], uv = [], idx = []; for (let i = 0; i < n; i++) { const edge = Math.min(1, Math.min(i, n - 1 - i) / 6), k = .35 + .65 * edge; for (let j = 0; j < m; j++) { const [o, z] = prof[j]; pos.push(pts[i].x + nrm[i].x * o, pts[i].y + nrm[i].y * o, FACE + (z - FACE) * (z > FACE ? k : 1)); uv.push(i * .02, j * .012); } } for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); M.pad = M.black.clone(); M.pad.side = T.DoubleSide; M.pad.color.set('#1b1c1e'); M.pad.roughness = .78; M.pad.normalMap = M.lower.normalMap; M.pad.normalScale = new T.Vector2(.9, .9); mesh(g, M.pad, 0, 0, 0, P);
  // deck: from the hood forward to the windshield base
  const D = [], U = [], I = [], rows = 10, z0 = FACE - .045, z1 = -.64; for (let j = 0; j <= rows; j++) { const t = j / rows; for (let i = 0; i < n; i++) { const x = (pts[i].x + nrm[i].x * .0262), y = pts[i].y + nrm[i].y * .0262; D.push(Math.sign(x) * Math.min(Math.abs(x), .485 - .05 * t), y - Math.max(0, y - .1) * .55 * t * t, z0 + (z1 - z0) * t); U.push(x, z0 + (z1 - z0) * t); } } for (let j = 0; j < rows; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const d = new T.BufferGeometry(); d.setAttribute('position', new T.Float32BufferAttribute(D, 3)); d.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); d.setIndex(I); d.computeVertexNormals(); mesh(d, M.pad, 0, 0, 0, P);
  // light strip under the hood
  const strip = new T.MeshStandardMaterial({ color: '#7d7d78', roughness: .5, emissive: '#ffd9a0', emissiveIntensity: 0 }); const c = new T.CatmullRomCurve3(pts.slice(9, n - 9).map((p, i) => new T.Vector3(p.x - nrm[i + 9].x * .0005, p.y - nrm[i + 9].y * .0005 + .002, FACE + .03))); const st = mesh(new T.TubeGeometry(c, 80, .003, 8), strip, 0, 0, 0, P); st.castShadow = false; P.userData.strip = strip;
}
/* Whisky compass on the glareshield. */
function compass(P) {
  const g = group('COMPASS', X(620), Y(455) + .058, FACE - .028, P), hs = new T.Shape(), win = new T.Path(); hs.moveTo(-.024, -.03); hs.lineTo(.024, -.03); hs.quadraticCurveTo(.029, -.03, .0295, -.025); hs.lineTo(.033, .02); hs.quadraticCurveTo(.033, .029, .024, .03); hs.lineTo(-.024, .03); hs.quadraticCurveTo(-.033, .029, -.033, .02); hs.lineTo(-.0295, -.025); hs.quadraticCurveTo(-.029, -.03, -.024, -.03); win.moveTo(-.0225, -.013); win.lineTo(-.024, .014); win.quadraticCurveTo(-.024, .0175, -.02, .0175); win.lineTo(.02, .0175); win.quadraticCurveTo(.024, .0175, .024, .014); win.lineTo(.0225, -.013); win.closePath(); hs.holes.push(win);
  mesh(boxUV(new T.ExtrudeGeometry(hs, { depth: .014, bevelEnabled: true, bevelSize: .0015, bevelThickness: .003, bevelSegments: 4 })), M.black, 0, 0, .008, g); mesh(box(.062, .058, .034, .01, 4), M.black, 0, 0, -.012, g); mesh(box(.046, .026, .001, .0004, 1), M.hole, 0, .002, .0056, g); mesh(box(.04, .02, .036, .005, 4), M.black, 0, -.037, -.006, g);
  const c = document.createElement('canvas'); c.width = 1536; c.height = 128; const k = c.getContext('2d'); k.fillStyle = '#0c0c0d'; k.fillRect(0, 0, 1536, 128); k.fillStyle = '#eeece4'; k.textAlign = 'center'; for (let a = 0; a < 360; a += 5) { const x = a / 360 * 1536; k.fillRect(x - 1.5, 128 - (a % 10 ? 26 : 42), 3, 42); if (a % 30 === 0) { k.font = `700 52px ${FONT}`; const t = { 0: 'N', 90: 'W', 180: 'S', 270: 'E' }[a] ?? (360 - a) / 10; k.fillText(t, x + (a ? 0 : 20), 62); } }
  const card = mesh(new T.CylinderGeometry(.0205, .0205, .017, 48, 1, true), new T.MeshStandardMaterial({ map: canvasTex(c), roughness: .7 }), 0, .001, .0012, g); card.name = 'compass_card';
  const gl = mesh(new T.PlaneGeometry(.048, .032), M.glass, 0, .002, .0232, g); gl.castShadow = false; gl.renderOrder = 5; mesh(new T.BoxGeometry(.0007, .03, .0005), M.orange, 0, .002, .0224, g);
  const p = new Print(-.019, -.006, .019, .006, 14); p.g.fillStyle = '#dcd9cf'; p.g.fillRect(0, 0, 9999, 9999); p.text('FOR  N  30  60  E  120  150', 0, .003, 1, { color: '#111' }).text('STEER  1  31  61  92  121  149', 0, 0, 1, { color: '#111' }).text('FOR  S  210  240  W  300  330', 0, -.003, 1, { color: '#111' }); const q = p.mesh(.0262, g); q.position.y = -.0215; q.receiveShadow = true;
}
/* Eyeball fresh air vents at both ends of the panel, and the black defroster style hoses beside the hood. */
function vents(P) { for (const s of [-1, 1]) { const g = group('AIR_VENT', s * .466, Y(738), FACE + .055, P); g.rotation.y = -s * .3; g.scale.setScalar(.84); mesh(turn([[.036, .002], [.041, .0], [.046, -.012], [.05, -.04], [.052, -.1]], 48), M.trimPaint, 0, 0, 0, g); mesh(turn([[.024, .012], [.027, .015], [.034, .01], [.036, 0]], 48), M.satin, 0, 0, 0, g); const b = group('ball', 0, 0, .002, g); b.rotation.set(.12, 0, 0); mesh(turn([[.0125, -.012], [.014, .012], [.018, .013], [.0235, .005], [.0245, -.004]], 44), M.satin, 0, 0, 0, b); mesh(new T.CircleGeometry(.0135, 28), M.hole, 0, 0, -.008, b); } }

export function buildPanel(parent) {
  const P = group('panel172S', 0, 0, 0, parent), pr = new Print(X(123), Y(764), X(1064), Y(456), 7), lo = new Print(X(123), Y(853), X(1068), Y(762), 9);
  mainPanel(P); yokeCollars(P); topStrip(P, pr); leftSub(P, pr); rightSide(P, pr); lowerPanel(P, lo); pedestal(P); buildInstruments(P); buildRadios(P); glareshield(P); compass(P); vents(P);
  pr.mesh(FACE + .00025, P); lo.mesh(FACE + .0017, P); flushScrews(P);
  // lettering that sits on raised plates needs its own small sheets
  const reg = new Print(X(300), Y(481), X(348), Y(471)); reg.text(REG, X(324), Y(476), 3.4); reg.mesh(FACE + .0023, P);
  const av = new Print(X(141), Y(746), X(346), Y(708)); ['AVN\nFAN', 'AUTO\nPILOT', 'GPS', 'NAV\nCOM 1', 'NAV\nCOM 2', 'ADF', 'XPNDR'].forEach((t, i) => av.text(t, X(162 + i * 25.5), Y(717.5), 1.45)); av.text('AVIONICS', X(262), Y(742), 1.7); av.mesh(FACE + .0026, P);
  const fl = new Print(X(733), Y(850), X(778), Y(770)); [['UP', .017], ['10°', .0052], ['20°', -.005], ['FULL', -.0165]].forEach(([t, y]) => fl.text(t, X(756) - .0155, Y(807) + y, 1.4)); fl.rect(X(756) - .0112, Y(807) + .0125, .0016, .0072, '#3f7fd6').rect(X(756) - .0112, Y(807) + .0045, .0016, .021, '#e8e6de'); fl.text('AVOID SLIPS WITH\nFLAPS EXTENDED', X(756), Y(840), 1.4); fl.mesh(FACE + .0032, P);
  return P;
}
