/* Avionics rack. Function labels follow the equipment supplements; no maker names or logos. */
import { T, M, mesh, group, box, knob, turn, canvasTex, screw, FONT } from './parts.js';
import { RADIOS as R, K, X, Y, FACE } from './layout.js';
import { segText } from './instruments.js';

export const displays = [];
const mm = .001;
/* One unit: black face with printed legends, recessed display window, keys and knobs. Coordinates in mm from the unit's top left. */
function unit(name, [p0, p1], draw, parent) {
  const w = (R.x1 - R.x0) * K, h = (p1 - p0) * K, g = group('radio_' + name, X((R.x0 + R.x1) / 2), Y((p0 + p1) / 2), FACE + .001, parent), W = w / mm, H = h / mm;
  mesh(box(w - .0006, h - .0006, .012, .0012), M.black, 0, 0, -.004, g);
  const c = document.createElement('canvas'), s = 12; c.width = W * s; c.height = H * s; const k = c.getContext('2d'); k.scale(s, s);
  const at = (x, y, z = 0) => [(x - W / 2) * mm, (H / 2 - y) * mm, .002 + z];
  const api = {
    W, H, g,
    text: (t, x, y, sz = 1.5, o = {}) => { k.font = `700 ${sz / .72}px ${FONT}`; k.fillStyle = o.color || '#dedcd4'; k.textAlign = o.align || 'center'; k.textBaseline = 'middle'; k.fillText(t, x, y); },
    frame: (x, y, a, b, l = .25) => { k.strokeStyle = '#c9c7bf'; k.lineWidth = l; k.strokeRect(x, y, a, b); },
    line: (x0, y0, x1, y1) => { k.strokeStyle = '#c9c7bf'; k.lineWidth = .22; k.beginPath(); k.moveTo(x0, y0); k.lineTo(x1, y1); k.stroke(); },
    key: (x, y, a = 6, b = 3.2, label, o = {}) => {
      mesh(box(a * mm, b * mm, .0034, .0006), o.mat || M.button, ...at(x, y, .001), g);
      if (label) { const q = document.createElement('canvas'); q.width = a * 24; q.height = b * 24; const z = q.getContext('2d'); z.font = `700 ${Math.min(b * .5, 1.9) * 33}px ${FONT}`; z.fillStyle = o.ink || '#17181a'; z.textAlign = 'center'; z.textBaseline = 'middle'; const l = label.split('\n'); l.forEach((t, i) => z.fillText(t, a * 12, b * 12 + (i - (l.length - 1) / 2) * 28, a * 22)); const m = mesh(new T.PlaneGeometry(a * mm, b * mm), new T.MeshStandardMaterial({ map: canvasTex(q), transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }), ...at(x, y, .00275), g); m.castShadow = false; }
    },
    dial: (x, y, r = 5, o = {}) => { const a = knob(r * mm, .008, { flutes: 24, depth: .07, ...o }); a.position.set(...at(x, y)); g.add(a); if (o.inner) { const b = knob(r * .58 * mm, .0065, { flutes: 16, depth: .09, line: o.line }); b.position.set(...at(x, y, .008)); g.add(b); } },
    lamp: (x, y, on, col = '#54d15a') => { const m = new T.MeshStandardMaterial({ color: on ? col : '#1a1f1a', emissive: col, emissiveIntensity: on ? 1.6 : 0 }); mesh(turn([[0, .0012], [.0007, .001], [.001, 0]], 14), m, ...at(x, y), g); },
    window: (x, y, a, b, paint, { bg = '#120605', glow = 1.5, px = 14 } = {}) => {
      const q = document.createElement('canvas'); q.width = a * px; q.height = b * px; const z = q.getContext('2d'); z.scale(px, px); z.fillStyle = bg; z.fillRect(0, 0, a, b); paint(z, a, b); const t = canvasTex(q);
      const m = new T.MeshPhysicalMaterial({ map: t, color: '#777', roughness: .16, emissive: '#fff', emissiveMap: t, emissiveIntensity: glow, clearcoat: .6, clearcoatRoughness: .08 }); m.userData.glow = glow; displays.push(m);
      const f = mesh(new T.PlaneGeometry(a * mm, b * mm), m, ...at(x + a / 2, y + b / 2, .0004), g); f.castShadow = false;
      const s2 = new T.Shape(); const e = .7 * mm, hx = a * mm / 2, hy = b * mm / 2; s2.moveTo(-hx - e, -hy - e); s2.lineTo(hx + e, -hy - e); s2.lineTo(hx + e, hy + e); s2.lineTo(-hx - e, hy + e); const o2 = new T.Path(); o2.moveTo(-hx, -hy); o2.lineTo(-hx, hy); o2.lineTo(hx, hy); o2.lineTo(hx, -hy); s2.holes.push(o2);
      mesh(new T.ExtrudeGeometry(s2, { depth: .0009, bevelEnabled: true, bevelSize: .0002, bevelThickness: .0003, bevelSegments: 2 }), M.satin, ...at(x + a / 2, y + b / 2, .0002), g);
    }
  };
  draw(api); const t = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: canvasTex(c), transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false })); t.position.z = .00215; t.receiveShadow = true; g.add(t);
  return g;
}
const RED = '#ff3a12', seg = (z, s, x, y, h, col = RED) => { z.fillStyle = col; segText(z, s, x, y, h * .5, h, h * .13); };

export function buildRadios(parent) {
  unit('KMA', R.kma, u => {
    u.window(5, 5, 7, 22, (z, a, b) => { z.font = '700 5px ' + FONT; z.textAlign = 'center'; [['O', '#3a6fd0'], ['M', '#d9921c'], ['A', '#d8d8d0']].forEach(([l, c], i) => { z.fillStyle = c; z.globalAlpha = .3; z.fillRect(.6, .8 + i * 7.1, a - 1.2, 6); z.globalAlpha = 1; z.fillText(l, a / 2, 5.7 + i * 7.1); }); }, { glow: .12, bg: '#0b0b0c' });
    u.key(19, 9, 6, 4, 'HI/LO'); u.key(19, 21, 6, 4, 'TEST'); u.text('SENS', 19, 5.2, 1.3); u.dial(37, 17, 6.4, { inner: true, line: true }); u.text('VOL', 28.5, 26, 1.3); u.text('ICS  SPKR', 38, 27.5, 1.3);
    const top = ['COM 1', 'COM 2', 'COM 3', 'NAV 1', 'NAV 2'], bot = ['MKR', 'ADF', 'DME', 'AUX', 'SPR']; for (let i = 0; i < 5; i++) { u.key(56 + i * 12.6, 10.5, 10.6, 5.6, top[i], { mat: M.black, ink: '#e6e4dc' }); u.key(56 + i * 12.6, 21, 10.6, 5.6, bot[i], { mat: M.black, ink: '#e6e4dc' }); u.lamp(56 + i * 12.6, 6.4, i === 0 || i === 3); u.lamp(56 + i * 12.6, 16.4, i === 1); }
    u.dial(135, 16, 7.4, { line: true }); u.text('COM 1', 122, 13, 1.3); u.text('COM 1/2', 125, 7, 1.3); u.text('TEL', 146, 24, 1.3); u.text('COM 2', 146, 7, 1.3); u.frame(1.5, 1.5, u.W - 3, u.H - 3);
  }, parent);
  unit('GPS', R.gps, u => {
    u.window(23, 6, 101, 28, (z, a, b) => { const c = '#ff7a1a'; z.strokeStyle = c; z.lineWidth = .35; z.strokeRect(38, 1.5, a - 40, b - 7); z.fillStyle = c; z.font = '700 4.6px ' + FONT; ['>UBBB', 'DTK 354°', 'TK ---°', ' 0.0 NM', '  0 KT'].forEach((t, i) => z.fillText(t, 2, 5.4 + i * 4.6)); z.font = '700 3.2px ' + FONT; z.fillText('NAV 5', 2, b - 1.2); z.fillText('ENR-LEG', 38, b - 1.2); z.fillText('MSG', 84, b - 1.2); z.beginPath(); z.moveTo(68, b - 7); z.lineTo(66.5, 4); z.stroke(); z.beginPath(); z.arc(68, 16, 9, 0, 7); z.stroke(); z.beginPath(); z.moveTo(68, 13.4); z.lineTo(70, 18); z.lineTo(66, 18); z.fill(); }, { glow: 1.1, bg: '#160802' });
    u.dial(11, 12, 4.2, { line: true }); u.text('PWR', 11, 4.5, 1.3); u.dial(11, 34, 6.6, { inner: true }); u.dial(140, 34, 6.6, { inner: true }); u.text('CRSR', 11, 45, 1.3); u.text('PULL SCAN', 140, 45, 1.3); u.key(140, 9, 9, 5, 'CRSR'); u.key(140, 18, 9, 5, 'RNG');
    ['MSG', 'OBS', 'ALT', 'NRST', 'D', 'CLR', 'ENT'].forEach((t, i) => u.key(30 + i * 14.4, 42.4, 11, 5, t)); u.frame(1.5, 1.5, u.W - 3, u.H - 3);
  }, parent);
  const navcom = (name, box4, a, b, c, d) => unit(name, box4, u => {
    u.window(5, 5, u.W - 10, 17.5, (z, w) => { seg(z, a, 5, 3, 9); seg(z, b, 39, 3, 9); z.fillStyle = '#7a1c0c'; z.fillRect(72, 2, .5, 13); seg(z, c, 78, 3, 9); seg(z, d, 111, 3, 9); z.fillStyle = RED; z.font = '700 2.2px ' + FONT; if (name === 'NAV1') z.fillText('TX', 32, 15.6); });
    u.text('COMM', 16, 27, 1.5); u.text('STBY', 47, 27, 1.5); u.text('NAV', 91, 27, 1.5); u.text('STBY', 118, 27, 1.5); u.line(73.5, 25, 73.5, 45);
    u.dial(14, 37, 3.8, { line: true }); u.text('PULL', 5.6, 33, 1.2); u.text('TEST', 5.6, 36, 1.2); u.text('OFF', 7, 43, 1.3); u.key(33, 33, 8, 4, '◄►'); u.key(33, 43.4, 4.6, 2.8); u.text('CHAN', 40.5, 43.4, 1.3); u.dial(58, 37.5, 6.8, { inner: true }); u.text('PULL 25K', 58, 46.8, 1.1);
    u.dial(86, 37, 3.8, { line: true }); u.text('PULL', 78.4, 33, 1.2); u.text('IDENT', 78.6, 36, 1.2); u.key(105, 33, 8, 4, '◄►'); u.key(105, 43.4, 4.6, 2.8); u.text('MODE', 112.5, 43.4, 1.3); u.dial(133, 37.5, 6.8, { inner: true }); u.text('PULL OBS', 133, 46.8, 1.1); u.frame(1.5, 1.5, u.W - 3, u.H - 3);
  }, parent);
  navcom('NAV1', R.nav1, '118.10', '124.30', '113.70', '115.40'); navcom('NAV2', R.nav2, '121.50', '119.25', '110.30', '109.90');
  unit('ADF', R.adf, u => {
    u.window(5, 4.6, 108, 12, (z) => { seg(z, '370', 20, 2.2, 7.6); seg(z, '00:00', 76, 2.2, 7.6); z.fillStyle = RED; z.font = '700 2.4px ' + FONT; z.fillText('ADF', 6, 9.6); z.fillText('FLT', 101, 5); }); ['ADF', 'BFO', 'FRQ', 'FLT/ET', 'SET/RST'].forEach((t, i) => u.key(29 + i * 15, 22.6, 10.5, 4.6, t)); u.dial(137, 16, 6.6, { inner: true }); u.dial(121, 22, 3, { line: true }); u.text('STBY/TIMER', 121, 6, 1.2); u.text('OFF', 114, 27, 1.2); u.frame(1.5, 1.5, u.W - 3, u.H - 3);
  }, parent);
  unit('XPDR', R.xpdr, u => {
    u.window(24, 5, 88, 14, (z) => { seg(z, '012', 10, 3, 8); seg(z, '1200', 56, 3, 8); z.fillStyle = RED; z.font = '700 2.4px ' + FONT; z.fillText('FL', 5, 6); z.fillText('ALT', 32, 12); z.fillText('R', 48, 12); }); u.key(13, 12, 10, 5, 'IDT'); [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => u.key(13 + i * 12.6, 27, 9, 5, String(i))); u.key(121, 27, 9, 5, 'CLR'); u.key(134, 27, 9, 5, 'VFR'); u.dial(134, 13, 6, { line: true }); u.text('OFF', 122, 16, 1.2); u.text('SBY', 123, 9.5, 1.2); u.text('ON', 134, 4.4, 1.2); u.text('ALT', 144.5, 9.5, 1.2); u.text('TST', 122, 5.6, 1.2); u.frame(1.5, 1.5, u.W - 3, u.H - 3);
  }, parent);
  unit('KAP140', R.kap, u => {
    u.window(16, 5, 96, 16, (z, w) => { z.fillStyle = '#2a0b03'; z.fillRect(0, 0, w, 16); z.fillStyle = '#ff5a1a'; z.font = '700 4px ' + FONT; z.fillText('ROL', 5, 6.4); z.fillText('VS', 30, 6.4); seg(z, '1500', 62, 3.6, 8, '#ff5a1a'); z.font = '700 2.4px ' + FONT; z.fillText('FT', 87, 11.4); }, { glow: .9 });
    u.key(9, 28.5, 9, 5, 'AP'); ['HDG', 'NAV', 'APR', 'REV', 'ALT'].forEach((t, i) => u.key(30 + i * 15, 28.5, 11, 5, t)); u.key(121, 10, 9, 4.6, 'UP'); u.key(121, 19, 9, 4.6, 'DN'); u.key(112, 28.5, 10, 5, 'ARM'); u.key(125, 28.5, 10, 5, 'BARO'); u.dial(140, 14, 6.6, { inner: true }); u.lamp(8, 12, false, '#ff7a1a'); u.frame(1.5, 1.5, u.W - 3, u.H - 3);
  }, parent);
}
