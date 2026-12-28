/* CFM56-class turbofan nacelle with four pivoting thrust-reverser doors, drawn about its own axis (z = 0 at the inlet). */
import * as T from 'three';
import { curve, loft, shell, revolve, cap, merge, outward } from './geometry.js';
export const ENGINE = { x: 5.75, y: -2.06, z: 11.3 }, FAN_R = .868;
const outer = curve([[0, 1.0], [.06, 1.075], [.25, 1.14], [.7, 1.19], [1.3, 1.205], [2.1, 1.18], [2.8, 1.09], [3.4, .965]]), SQ = .965;
const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const z = a + (b - a) * i / n; return [z, outer(z)]; });
const onCowl = (z, a, off) => { const r = outer(z) + off, y = Math.sin(a) * r; return [Math.cos(a) * r, y < 0 ? y * SQ : y, z]; };
const patch = (z0, z1, a0, a1, off, n = 14) => loft(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => onCowl(z0 + (z1 - z0) * i / n, a0 + (a1 - a0) * j / n, off))));

export function buildEngine() {
  const o = { squash: SQ }, lip = [[.32, .872], [.16, .9], [.06, .945], [.012, .975], [0, 1], [.012, 1.03], [.04, 1.06], [.1, 1.1], [.2, outer(.2)]];
  const cowl = shell([...line(.2, 3.4, 36)], 72, o), inside = revolve([[.32, .872], [.75, .87], [1.3, .88]], 72, o), duct = revolve([[3.4, .962], [3.36, .945], [2.9, .97], [2.2, .99]], 72, o);
  const core = shell([[2.2, .74], [2.7, .74], [3.3, .68], [3.8, .56], [4.25, .455]], 56), coreIn = revolve([[4.25, .455], [4.22, .44], [3.7, .46]], 56), plug = shell([[3.6, .33], [4.1, .29], [4.5, .19], [4.8, .06], [4.86, 0]], 40);
  const back = r => Array.from({ length: 49 }, (_, j) => { const a = j / 48 * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
  const dark = merge([inside, duct, coreIn, cap(back(.99)).translate(0, 0, 2.2), cap(back(.88)).translate(0, 0, 1.3), cap(back(.46)).translate(0, 0, 3.7)]);
  // rotating part: 36 twisted wide-chord blades and a spinner with a spiral
  const blades = []; for (let k = 0; k < 36; k++) {
    const rows = []; for (let i = 0; i <= 8; i++) { const t = i / 8, r = .25 + (FAN_R - .27) * t, tw = (28 + 34 * t) * Math.PI / 180, c = .13 + .05 * t; rows.push([-1, -.5, 0, .5, 1].map(s => { const u = s * c / 2, bow = (1 - s * s) * .012; return [Math.sin(tw) * u + bow, r, Math.cos(tw) * u]; })); }
    blades.push(loft(rows).rotateZ(k / 36 * Math.PI * 2));
  }
  const spinner = shell([[-.36, 0], [-.33, .045], [-.24, .115], [-.1, .2], [.04, .262]], 40), sp = []; const sr = curve([[-.36, 0], [-.33, .045], [-.24, .115], [-.1, .2], [.04, .262]]);
  for (let i = 0; i <= 40; i++) { const t = i / 40, z = -.31 + .2 * t, a = t * 5.2, w = .16 + .25 * t; sp.push([0, 1, 2].map(j => { const b = a + w * j / 2, r = sr(z) + .004; return [Math.cos(b) * r, Math.sin(b) * r, z - .003]; })); }
  const vanes = []; for (let k = 0; k < 40; k++) vanes.push(new T.BoxGeometry(.012, .6, .14).rotateY(.35).translate(0, .57, 1.08).rotateZ(k / 40 * Math.PI * 2));
  // reverser doors: hinged near the rear edge, the front edge swings out
  const D = [45, 135, 225, 315].map(d => { const a = d * Math.PI / 180, h = 29 * Math.PI / 180, z0 = 2.02, z1 = 3.12, hz = 2.86, p = onCowl(hz, a, -.05); return { geo: merge([patch(z0, z1, a - h, a + h, .012), patch(z0, z1, a - h, a + h, -.07)]), hole: patch(z0 + .03, z1 - .05, a - h * .96, a + h * .96, .005), at: p, axis: [-Math.sin(a), Math.cos(a), 0] }; });
  const seam = z => { const g = revolve([[z, outer(z) + .003], [z + .014, outer(z + .014) + .003]], 72, o); return g; };
  return { cowl, lip: shell(lip, 72, o), dark, core: merge([core, plug]), blades: merge(blades), spinner, spiral: loft(sp), vanes: merge(vanes), doors: D, seams: merge([seam(.86), seam(1.92)]) };
}
/* Strut joining the nacelle to the wing, in aircraft coordinates. */
export function buildPylon(wingAt) {
  const x = ENGINE.x, low = z => { const a = wingAt(x, 0, 1)[2], b = wingAt(x, 1, 1)[2], f = (z - a) / (b - a); return f < .02 ? null : wingAt(x, Math.min(.98, f), 0)[1]; };
  const w = curve([[12.1, .02], [13, .15], [14.5, .22], [16.4, .2], [18.6, .03]]), t = curve([[12.1, -.9], [13.2, -.72], [14.6, -.62], [15.6, -.74]]), b = curve([[12.1, -.95], [14.4, -1.15], [15.4, -1.62], [16.2, -1.62], [18.6, -1.2]]), rings = [];
  for (let i = 0; i <= 30; i++) { const z = 12.1 + 6.5 * i / 30, W = w(z), l = low(z), H = z < 15.5 ? t(z) : l ?? t(z), B = Math.min(H - .04, b(z)), m = (H + B) / 2; rings.push(Array.from({ length: 25 }, (_, j) => { const a = j / 24 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = .45; return [x + W * Math.sign(c) * Math.abs(c) ** k, m + (H - m) * Math.sign(s) * Math.abs(s) ** k, z]; })); }
  return outward(loft(rings, { closed: true }), [x, -1.05, 15]);
}
