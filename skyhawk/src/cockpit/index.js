/* Assembles the A320 flight deck and runs its live parts. Design frame as in aircraft/a320: x right, y up, z aft from the nose. */
import { T, Deck, lampMats } from './kit.js';
import { grainNormal } from '../materials.js';
import { buildPanel } from './panel.js';
import { buildPedestal } from './pedestal.js';
import { buildOverhead } from './overhead.js';
import { buildCabin } from './cabin.js';
import { screens } from './displays.js';
import { applyCabinLight } from '../scene/cabinlight.js';
export const EYE = [-.53, .88, 3.12];
export const VIEWS = {
  pilot: { key: '0', pos: EYE, look: [-.42, .62, 2.2], fov: 70, in: 1 }, panel: { key: '1', pos: [-.44, .5, 2.94], look: [-.44, .325, 2.38], fov: 52, in: 1 }, radio: { key: '2', pos: [0, .52, 2.98], look: [0, .335, 2.4], fov: 54, in: 1 },
  lower: { key: '3', pos: [-.06, .56, 3.34], look: [0, -.08, 2.95], fov: 66, in: 1 }, left: { key: '4', pos: EYE, look: [-1.5, .42, 2.72], fov: 72, in: 1 }, right: { key: '5', pos: EYE, look: [1.1, .62, 2.55], fov: 70, in: 1 }, cabin: { key: '6', pos: [0, .74, 3.42], look: [0, 1.3, 3.2], fov: 72, in: 1 }, wide: { key: 'x', pos: [0, .98, 4.35], look: [0, .5, 2.4], fov: 74, in: 1 }
};
const RAY = new T.Raycaster();
export class Cockpit {
  constructor(root, sys, phys, sound) {
    const D = this.D = new Deck(root, sys, phys, sound); this.root = root; this.sys = sys; D.grain = grainNormal.clone(); D.grain.repeat.set(6, 6); D.grain.needsUpdate = true;
    buildCabin(D); buildPanel(D); buildPedestal(D); buildOverhead(D); D.flush(); this.items = D.items; this.byId = Object.fromEntries(D.items.map(i => [i.id, i]));
    this.proxies = D.items.map(it => { const m = new T.Mesh(new T.BoxGeometry(...it.size), new T.MeshBasicMaterial()); m.position.set(...it.at); m.visible = false; m.userData.it = it; it.node.add(m); return m; });
    // lamps for night flying: a flood over the panel, one over the pedestal, one in the overhead
    this.flood = [[-.55, .47, 2.62, .8], [.55, .47, 2.62, .8], [0, .47, 2.66, .8], [0, .95, 3.05, 1.6]].map(([x, y, z, d], i) => { const l = new T.PointLight('#ffd7a3', 0, d, 2); l.position.set(x, y, z); l.userData.k = i < 3 ? .12 : .3; root.add(l); return l; });
    root.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) applyCabinLight(o.material); });
  }
  flaps(d) { this.D.flaps(d); }
  pick(x, y, cam) { RAY.layers.set(0); RAY.setFromCamera({ x, y }, cam); RAY.far = 2.2; this.root.updateWorldMatrix(true, true); this.proxies.forEach(p => { p.visible = true; }); const h = RAY.intersectObjects(this.proxies, false); this.proxies.forEach(p => { p.visible = false; }); return h.length ? h[0].object.userData.it : null; }
  update(dt, night) {
    const s = this.sys, D = this.D; for (const f of D.anims) f(dt); for (const l of D.lit) l.m.visible = !!l.on(); const dim = s.sw.dim, day = !night;
    let n = 0; for (const c of screens) { if (n < 3 && c.update(dt, s)) n++; c.mat.emissiveIntensity = c.power(s) ? c.glow * (day ? 1.15 : .2 + .5 * dim) : 0; } const [m, src] = D.repeat; m.emissiveIntensity = s.avn ? src.mat.emissiveIntensity : 0;
    const glow = s.on ? night ? .12 + .6 * dim : .06 : 0; for (const g of D.glow) g.emissiveIntensity = glow; for (const l of lampMats()) l.color.setScalar(night ? .55 : 2.4); for (const l of this.flood) l.intensity = night && s.on ? l.userData.k * dim : 0;
  }
}
