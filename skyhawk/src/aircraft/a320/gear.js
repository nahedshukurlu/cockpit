/* Landing gear: twin nose wheels and two twin-wheel main legs. Wheelbase 12.64 m, track 7.59 m. */
import * as T from 'three';
import { revolve, rod, block, merge, loft } from './geometry.js';
import { GROUND, skin } from './fuselage.js';
export const NOSE = { x: 0, z: 5.07, r: .381, w: .22, half: .25, pivot: [0, -1.55, 5.07] }, MAIN = { x: 3.795, z: 17.71, r: .584, w: .43, half: .465, pivot: [3.795, -1.45, 17.71] };

const spin = g => g.rotateY(Math.PI / 2);        // revolve() works along z, wheels turn about x
function wheel({ r, w, half }) {
  const h = w / 2, tyre = [], hub = [], bolt = [];
  for (const s of [-1, 1]) {
    tyre.push(spin(revolve([[-h * .72, r * .56], [-h * .95, r * .68], [-h, r * .82], [-h * .82, r * .94], [-h * .5, r * .992], [0, r], [h * .5, r * .992], [h * .82, r * .94], [h, r * .82], [h * .95, r * .68], [h * .72, r * .56]], 48)).translate(s * half, 0, 0));
    for (const e of [-1, 1]) { hub.push(spin(revolve([[e * h * .72, r * .57], [e * h * .5, r * .5], [e * h * .3, r * .3], [e * h * .62, r * .18], [e * h * .62, 0]], 32)).translate(s * half, 0, 0)); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; bolt.push(rod([s * half + e * h * .3, Math.cos(a) * r * .4, Math.sin(a) * r * .4], [s * half + e * h * .46, Math.cos(a) * r * .4, Math.sin(a) * r * .4], r * .055, r * .055, 8)); } }
  }
  return { tyre: merge(tyre), hub: merge(hub), bolt: merge(bolt) };
}
const link = (x, y0, y1, z) => merge([rod([x, y0, z], [x, (y0 + y1) / 2, z + .24], .035), rod([x, (y0 + y1) / 2, z + .24], [x, y1, z], .035)]);

/* Positions are relative to each leg's pivot; axle is the wheel centre. */
export function buildGear() {
  const nA = GROUND + NOSE.r - NOSE.pivot[1], mA = GROUND + MAIN.r - MAIN.pivot[1];
  const nose = { wheel: wheel(NOSE), axle: nA, paint: merge([rod([0, .1, 0], [0, nA + .75, 0], .095), rod([0, nA + 1.05, .03], [0, -.05, 1.0], .045), rod([-.16, nA + 1.02, 0], [.16, nA + 1.02, 0], .06), block(.3, .1, .12, 0, nA + 1.16, -.1), rod([0, -.1, -.12], [0, nA + .9, -.12], .022)]), metal: merge([rod([0, nA + .76, 0], [0, nA, 0], .062), rod([-NOSE.half, nA, 0], [NOSE.half, nA, 0], .05)]), link: link(0, nA + .8, nA + .06, .05), lamps: [[-.17, nA + 1.2, -.18], [.17, nA + 1.2, -.18]] };
  const main = { wheel: wheel(MAIN), axle: mA, paint: merge([rod([0, .15, 0], [0, mA + .62, 0], .15, .14), rod([0, mA + .95, 0], [-1.25, -.1, 0], .07), rod([0, -.15, 0], [0, -.05, .75], .07), rod([0, -.15, 0], [0, -.05, -.6], .07), block(.2, .16, .26, 0, mA + 1.15, 0)]), metal: merge([rod([0, mA + .64, 0], [0, mA, 0], .095), rod([-MAIN.half - .02, mA, 0], [MAIN.half + .02, mA, 0], .08)]), link: link(0, mA + .72, mA + .1, .12), hose: merge([rod([.1, 0, .12], [.1, mA + .3, .12], .016), rod([-.1, 0, .12], [-.1, mA + .3, .12], .016)]), door: merge([block(.035, 1.12, .82, .24, -.62, 0), block(.03, .5, .6, .23, -1.4, 0), rod([0, -.5, 0], [.23, -.5, 0], .03), rod([0, -1.1, 0], [.23, -1.1, 0], .03)]) };
  return { nose, main };
}
/* Dark opening of the nose bay and its doors. */
export function noseBay() {
  const strip = (z0, z1, d0, d1, off) => loft(Array.from({ length: 13 }, (_, i) => Array.from({ length: 7 }, (_, j) => skin(z0 + (z1 - z0) * i / 12, d0 + (d1 - d0) * j / 6, off))));
  return { hole: strip(3.4, 5.95, 258, 282, .006), doors: [[258, 270, 258], [270, 282, 282]].map(([a, b, h]) => ({ geo: strip(3.4, 4.85, a, b, .012), hinge: [skin(3.4, h, .01), skin(4.85, h, .01)] })) };
}
export const tyreTurn = v => v / MAIN.r;
