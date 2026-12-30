/* Sabiha Gokcen put together: ground, buildings, lights, then the baked shadow and lamp maps. */
import * as T from 'three';
import { add, breathe, getJSON, outside, U } from '../world/common.js';
import { bakeLights, bakeShadows, BOX, CAST } from '../world/bake.js';
import { buildRelief, height, loadHeights } from './relief.js';
import { buildGround } from './ground.js';
import { buildLights } from './lights.js';
import { buildTerminals } from './buildings.js';
export async function buildLTFJ(renderer, parent, data) {
  const root = new T.Group(); parent.add(root); const [D, L] = await Promise.all([data || getJSON('world/ltfj.json'), getJSON('world/ltfj_land.json'), loadHeights(), document.fonts.load('700 20px "Roboto Condensed"')]);
  await buildRelief(root); await breathe(); const G = await buildGround(root, D, L); L.lamps = G.lamps; await breathe(); const B = await buildTerminals(root, D, L); await breathe(); const A = buildLights(root, D, G); await breathe();
  add(root, A.solid.geo(), outside(new T.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: T.DoubleSide }), 'paint'), 7).layers.enable(CAST);
  const night = A.add([...B.lamps, ...B.beacons]), b = B.beacon, bcn = A.add([[b, [1, 1, 1], 5]]); night.visible = bcn.visible = false;
  Object.assign(BOX, { x: 60, z: -130, h: 1450, n: 6144 }); bakeLights(); await breathe(); bakeShadows(renderer, root);
  return { root, D, L, G, B, A, height, update(pos) { A.update(pos); const n = U.night.value > .5; night.visible = bcn.visible = n; if (n) { const t = U.time.value % 5 / 5, c = bcn.geometry.attributes.aC, f = t < .1 ? 1 : t > .5 && t < .6 ? 2 : 0; c.setXYZW(0, f === 1 ? 1 : 0, f ? 1 : 0, f === 1 ? 1 : f ? .3 : 0, 5); c.needsUpdate = true; } } };   // aerodrome beacon: white and green flashes (AIP), rate assumed
}
