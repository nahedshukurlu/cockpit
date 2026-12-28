/* Building blocks for the flight deck: printed boards with lit lettering, push-buttons, knobs, toggles, and batching of everything that never moves. */
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, M, boxUV, grainNormal } from '../materials.js';
export { T, M, boxUV };
const std = o => new T.MeshStandardMaterial(o);
export const C = { panel: '#5d6f7a', over: '#66757d', dark: '#22272a' };
export const MAT = {
  key: std({ color: '#2b3033', roughness: .55 }), keyFace: std({ color: '#15181a', roughness: .38 }), rim: std({ color: '#3f474b', roughness: .5 }), knob: std({ color: '#1f2325', roughness: .5 }), knobTop: std({ color: '#43494c', roughness: .45 }), grey: std({ color: '#8b979d', roughness: .55 }), body: std({ color: C.panel, roughness: .72 }), lining: std({ color: '#a9b0b1', roughness: .82 }), trim: std({ color: '#6d7a82', roughness: .78 }), black: std({ color: '#101213', roughness: .6 }), white: std({ color: '#e9ebe8', roughness: .45 }), yellow: std({ color: '#d8a51a', roughness: .5 }), red: std({ color: '#b01a12', roughness: .42 }), chrome: M.steel, soft: std({ color: '#191c1e', roughness: .93, normalMap: M.panel.normalMap })
};
export const roundBox = (w, h, d, r = .002, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
/* Lathe from [radius, height towards the viewer] pairs. */
export const turn = (pts, seg = 28) => new T.LatheGeometry([...pts].reverse().map(p => new T.Vector2(Math.max(p[0], 1e-6), p[1])), seg).rotateX(Math.PI / 2);

/* Shared build context. items: things the mouse can work; anims: per-frame setters; lit: legends with a live state. */
export class Deck {
  constructor(root, sys, phys, sound) { Object.assign(this, { root, sys, phys, sound, items: [], anims: [], lit: [], glow: [], batch: new Map() }); }
  /* Queue a part that never moves; parts with one material end up in one draw call. */
  still(geo, mat, parent = this.root, x = 0, y = 0, z = 0) { parent.updateWorldMatrix(true, false); this.root.updateWorldMatrix(true, false); const m = this.root.matrixWorld.clone().invert().multiply(parent.matrixWorld).multiply(new T.Matrix4().makeTranslation(x, y, z)); let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.applyMatrix4(m); if (!this.batch.has(mat)) this.batch.set(mat, []); this.batch.get(mat).push(g); }
  flush() { for (const [mat, list] of this.batch) { const m = new T.Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = true; this.root.add(m); } this.batch.clear(); }
  mesh(geo, mat, parent, x = 0, y = 0, z = 0) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }
  /* Register a control. size: reach of the mouse target in the node's frame, at: its centre. */
  item(id, node, size, o) { const it = { id, node, size, at: [0, 0, size[2] / 2], ...o }; this.items.push(it); return it; }
  ease(get, set, r = 18) { let x = get(); set(x); this.anims.push(dt => { const t = get(); if (Math.abs(t - x) > 1e-5) { x += (t - x) * Math.min(1, dt * r); set(x); } }); }
  click(f = 2100, d = .03, v = .28) { this.sound.hit(f, d, v); }
}

/* A flat panel section with painted lettering. Local frame: x right, y up, z out of the panel. */
export class Board {
  constructor(D, name, w, h, { ppm = 3000, color = C.panel, pos = [0, 0, 0], tilt = 0, parent = D.root, thick = .012, ts = 1 } = {}) {
    // ts: lettering is drawn a little larger than life so that it can be read on a monitor
    Object.assign(this, { D, w, h, ppm, ts }); const g = this.g = new T.Group(); g.name = name; g.position.set(...pos); g.rotation.x = tilt; parent.add(g);
    const mk = k => { const c = document.createElement('canvas'); c.width = Math.round(w * ppm * k); c.height = Math.round(h * ppm * k); const x = c.getContext('2d'); x.scale(ppm * k, ppm * k); x.translate(w / 2, h / 2); return [c, x]; };
    [this.c, this.k] = mk(1); [this.ec, this.e] = mk(.5); this.k.fillStyle = color; this.k.fillRect(-w / 2, -h / 2, w, h); this.e.fillStyle = '#000'; this.e.fillRect(-w / 2, -h / 2, w, h);
    for (let i = 0; i < w * h * 9000; i++) { this.k.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.022)' : 'rgba(0,0,0,.03)'; this.k.fillRect((Math.random() - .5) * w, (Math.random() - .5) * h, .001 + Math.random() * .004, .0006); }
    if (thick) D.still(boxUV(roundBox(w, h, thick, .002)), MAT.body, g, 0, 0, -thick / 2 - .0004);
  }
  both(fn) { for (const k of [this.k, this.e]) fn(k); return this; }
  /* mm: cap height. Text is drawn twice, once as paint and once as night lighting. */
  text(t, x, y, mm = 2.3, { color = '#eef1ee', align = 'center', lit = true, narrow = true, weight = 700 } = {}) {
    const px = mm * this.ts / 720; for (const k of lit ? [this.k, this.e] : [this.k]) { k.save(); k.translate(x, -y); k.scale(px / 1, px / 1); k.fillStyle = color; k.textAlign = align; k.textBaseline = 'middle'; k.font = `${weight} 1px "Roboto Condensed"`; k.scale(.01, .01); k.font = `${weight} 100px ${narrow ? '"Roboto Condensed"' : 'Arimo'}`; String(t).split('\n').forEach((l, i, a) => k.fillText(l, 0, (i - (a.length - 1) / 2) * 104 + 5)); k.restore(); } return this;
  }
  line(pts, mm = .45, color = '#dfe4e2', lit = true) { for (const k of lit ? [this.k, this.e] : [this.k]) { k.strokeStyle = color; k.lineWidth = mm / 1000; k.lineJoin = 'round'; k.beginPath(); pts.forEach(([x, y], i) => k[i ? 'lineTo' : 'moveTo'](x, -y)); k.stroke(); } return this; }
  rect(x, y, w, h, color, r = .002) { this.k.fillStyle = color; this.k.beginPath(); this.k.roundRect(x - w / 2, -y - h / 2, w, h, r); this.k.fill(); return this; }
  /* Outline of a panel section, with its fasteners. */
  area(x, y, w, h, title, size = 2.5) { const k = this.k; k.strokeStyle = 'rgba(16,22,26,.6)'; k.lineWidth = .0011; k.beginPath(); k.roundRect(x - w / 2, -y - h / 2, w, h, .003); k.stroke(); k.strokeStyle = 'rgba(255,255,255,.12)'; k.lineWidth = .0005; k.beginPath(); k.roundRect(x - w / 2 + .001, -y - h / 2 + .001, w - .002, h - .002, .003); k.stroke(); for (const sx of [-1, 1]) for (const sy of [-1, 1]) this.screw(x + sx * (w / 2 - .0055), y + sy * (h / 2 - .0055)); if (title) this.text(title, x, y + h / 2 - .0075, size); return this; }
  screw(x, y) { const k = this.k; k.fillStyle = '#2f373b'; k.beginPath(); k.arc(x, -y, .0026, 0, 7); k.fill(); k.fillStyle = '#7f898e'; k.beginPath(); k.arc(x, -y, .002, 0, 7); k.fill(); k.strokeStyle = '#20262a'; k.lineWidth = .0006; k.beginPath(); k.moveTo(x - .0014, -y - .0008); k.lineTo(x + .0014, -y + .0008); k.stroke(); }
  done() {
    const tx = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return t; }, m = this.mat = std({ map: tx(this.c), emissiveMap: tx(this.ec), emissive: '#ffe9c4', emissiveIntensity: 0, roughness: .7, normalMap: this.D.grain, normalScale: new T.Vector2(.25, .25) });
    const p = this.D.mesh(new T.PlaneGeometry(this.w, this.h), m, this.g); p.castShadow = false; this.D.glow.push(m); return this;
  }
}

/* Lit legends: one small texture per word and colour, shared by all buttons. */
const legends = new Map();
function legend(text, color, bar) {
  const key = text + color + bar; if (legends.has(key)) return legends.get(key);
  const c = document.createElement('canvas'); c.width = 192; c.height = 80; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (text === '▽') { g.lineWidth = 9; g.beginPath(); g.moveTo(60, 16); g.lineTo(132, 16); g.lineTo(96, 66); g.closePath(); g.stroke(); } else if (text === '≡') { for (const y of [18, 40, 62]) g.fillRect(56, y - 5, 80, 9); } else { let f = 60; do { g.font = `700 ${f--}px "Roboto Condensed"`; } while (g.measureText(text).width > 176); g.fillText(text, 96, 44); }
  if (bar) { g.lineWidth = 5; g.strokeRect(4, 4, 184, 72); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const m = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending }); legends.set(key, m); return m;
}
export const lampMats = () => legends.values();
export const COL = { amber: '#ffab1e', white: '#f4f6f4', green: '#2bf03c', blue: '#4fc6ff', red: '#ff3a22' };
/* Lamp legend whose visibility follows a function. */
export function lamp(b, x, y, w, h, text, color, on, z = .0004, bar = false) { const m = new T.Mesh(new T.PlaneGeometry(w, h), legend(text, COL[color] || color, bar)); m.position.set(x, y, z); m.renderOrder = 5; b.g.add(m); b.D.lit.push({ m, on }); m.visible = false; return m; }

/* Square push-button. up / low: [text, colour, () => lit]. With act it can be pressed. */
export function pb(b, x, y, { w = .0165, h = w, up, low, act, id, label, state, name, nameMm = 1.9, guard } = {}) {
  const D = b.D; D.still(roundBox(w + .0032, h + .0032, .004, .0008, 1), MAT.rim, b.g, x, y, .0005); if (name) b.text(name, x, y + h / 2 + .0032 + nameMm * b.ts * .00074 * (1 + .75 * (String(name).split('\n').length - 1)), nameMm);
  if (guard) { D.still(roundBox(w + .005, .002, .009, .0006, 1), MAT[guard], b.g, x, y + h / 2 + .002, .004); D.still(roundBox(.0015, h + .004, .008, .0005, 1), MAT[guard], b.g, x - w / 2 - .002, y, .004); D.still(roundBox(.0015, h + .004, .008, .0005, 1), MAT[guard], b.g, x + w / 2 + .002, y, .004); }
  const node = new T.Group(); node.position.set(x, y, .0025); b.g.add(node); const cap = roundBox(w, h, .006, .0009, 2);
  if (act) { D.mesh(cap, MAT.keyFace, node, 0, 0, .001); let t = 0; D.anims.push(dt => { t = Math.max(0, t - dt * 6); node.position.z = .0025 - t * .002; }); D.item(id, node, [w + .003, h + .003, .012], { label, text: state || (() => ''), click: a => { t = 1; D.click(); act(a); } }); } else D.still(cap, MAT.keyFace, node, 0, 0, .001);
  const fake = { g: node, D }; if (up) lamp(fake, 0, low ? h * .22 : 0, w * .86, w * .36, up[0], up[1], up[2] || (() => false), .0043); if (low) lamp(fake, 0, -h * .22, w * .86, w * .36, low[0], low[1], low[2] || (() => false), .0043, low[3]); return node;
}
/* Small grey key without lamps (keyboards, radio and audio panels). */
export function key(b, x, y, w, h, text, mm = 1.7, mat = MAT.key) { b.D.still(roundBox(w, h, .005, .0007, 1), mat, b.g, x, y, .002); if (text) keyText(b, x, y, w, h, text, mm); }
/* Lettering on key tops goes on one shared sheet per board, just above the keys. */
function keyText(b, x, y, w, h, text, mm) { (b.keys ||= []).push([x, y, w, h, text, mm]); }
export function flushKeys(b) {
  if (!b.keys) return; const mk = () => { const c = document.createElement('canvas'); c.width = b.w * 3600; c.height = b.h * 3600; const k = c.getContext('2d'); k.scale(3600, 3600); k.translate(b.w / 2, b.h / 2); return [c, k]; }, [c, k] = mk();
  for (const [x, y, , , t, mm] of b.keys) { k.save(); k.translate(x, -y); const e = mm * Math.min(b.ts, 1.35); k.scale(e / 72000, e / 72000); k.font = '700 100px "Roboto Condensed"'; k.fillStyle = '#f0f2f0'; k.textAlign = 'center'; k.textBaseline = 'middle'; t.split('\n').forEach((l, i, a) => k.fillText(l, 0, (i - (a.length - 1) / 2) * 104 + 5)); k.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; const m = std({ map: t, transparent: true, emissiveMap: t, emissive: '#ffe9c4', emissiveIntensity: 0, roughness: .6, depthWrite: false }); b.D.glow.push(m); const p = new T.Mesh(new T.PlaneGeometry(b.w, b.h), m); p.position.z = .0048; p.renderOrder = 4; b.g.add(p);
}
const knobGeo = (r, h) => { const g = turn([[0, h], [r * .82, h], [r * .92, h - r * .1], [r, h * .5], [r * 1.02, .001], [r * 1.02, 0]], 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), q = Math.hypot(x, y); if (q > r * .88) { const k = 1 - .05 * (.5 + .5 * Math.cos(Math.atan2(y, x) * 20)); p.setX(i, x * k); p.setY(i, y * k); } } g.computeVertexNormals(); return g; };
/* Round knob; with o it is a control. pointer draws a white index line. */
export function knob(b, x, y, r, h, { pointer = true, angle, id, mat = MAT.knob, ...o } = {}) {
  const D = b.D, node = new T.Group(); node.position.set(x, y, 0); b.g.add(node); const put = id ? (g, m, ...p) => D.mesh(g, m, node, ...p) : (g, m, ...p) => D.still(g, m, node, ...p); if (!id && angle) node.rotation.z = angle();
  put(knobGeo(r, h), mat); if (pointer) put(new T.BoxGeometry(r * .14, r * .95, .0008), MAT.white, 0, r * .42, h + .0002); if (id) { if (angle) D.ease(angle, a => { node.rotation.z = a; }, 20); const at = new T.Group(); at.position.copy(node.position); b.g.add(at); D.item(id, at, [r * 2.4, r * 2.4, h * 1.3], o); } return node;
}
/* Rotary selector with a bar grip. */
export function selector(b, x, y, r, { angle, id, ...o }) {
  const D = b.D, node = new T.Group(); node.position.set(x, y, 0); b.g.add(node); const put = id ? (g, m, ...p) => D.mesh(g, m, node, ...p) : (g, m, ...p) => D.still(g, m, node, ...p); if (!id) node.rotation.z = angle();
  put(turn([[0, .004], [r * .95, .004], [r, .003], [r, 0]], 36), MAT.knob); put(roundBox(r * .55, r * 1.95, .013, r * .2, 3), MAT.knobTop, 0, 0, .009); put(new T.BoxGeometry(r * .1, r * .8, .0008), MAT.white, 0, r * .5, .0157); if (id) { D.ease(angle, a => { node.rotation.z = a; }, 16); const at = new T.Group(); at.position.copy(node.position); b.g.add(at); D.item(id, at, [r * 2.5, r * 2.5, .02], o); } return node;
}
/* Overhead toggle switch: get() returns -1 (down), 0 (middle) or 1 (up). */
export function toggle(b, x, y, { get = () => 1, id, ...o } = {}) {
  const D = b.D; D.still(turn([[.0035, .004], [.0062, .004], [.0066, .003], [.0066, 0]], 20), MAT.chrome, b.g, x, y, 0); const node = new T.Group(); node.position.set(x, y, .003); b.g.add(node); if (!id) node.rotation.x = -get() * .42;
  const g = turn([[0, .0185], [.0036, .018], [.0042, .016], [.0036, .012], [.002, 0]], 18); id ? D.mesh(g, MAT.white, node) : D.still(g, MAT.white, node); if (id) { D.ease(get, v => { node.rotation.x = -v * .42; }, 24); const at = new T.Group(); at.position.set(x, y, 0); b.g.add(at); D.item(id, at, [.016, .024, .024], o); }
}
