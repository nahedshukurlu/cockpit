/* Loads the FlightGear-derived shell (GPL-2.0) and gives it PBR materials. */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { T, M, tex, boxUV } from '../materials.js';
import { buildSeats } from './seats.js';
import { mesh } from '../cockpit/parts.js';

const std = o => new T.MeshStandardMaterial(o), phy = o => new T.MeshPhysicalMaterial(o);
/* Remove the 172P upper deck in front of the panel; ours replaces it. */
function dropDeck(o) { const g = o.geometry.toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, keep = []; for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 + o.position.x, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 + o.position.y, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 + o.position.z; if (!(z < -.34 && y > -.05 && y < .3 && Math.abs(n.getY(i)) > .6 && Math.abs(x) < .47)) keep.push(i, i + 1, i + 2); } g.setIndex(keep); o.geometry = g; }
export const glassMats = [], navLights = [];
export async function loadAircraft(root, manager) {
  const L = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder), get = n => L.loadAsync(`${import.meta.env.BASE_URL}models/${n}.glb`).then(g => g.scene);
  const [ext, cabin, pedals] = await Promise.all(['exterior', 'cabin', 'pedals'].map(get));
  const paint = (n, nr) => phy({ map: tex(n, { srgb: true }), normalMap: tex(n + '_n'), normalScale: new T.Vector2(nr, nr), roughness: .42, clearcoat: 1, clearcoatRoughness: .06, side: T.DoubleSide, alphaTest: n === 'fuselage' ? .5 : 0 });
  const fus = paint('fuselage', 1), wing = paint('wing', 1), tail = paint('tail', 1);
  const fusMetal = std({ map: fus.map, normalMap: fus.normalMap, metalness: .75, roughness: .38, side: T.DoubleSide }), rubber = std({ map: fus.map, normalMap: fus.normalMap, roughness: .82, side: T.DoubleSide }), propM = phy({ map: fus.map, color: '#fff', roughness: .4, clearcoat: .3, side: T.DoubleSide });
  const clear = phy({ color: '#0a0f0d', transparent: true, opacity: .08, roughness: .03, ior: 1.5, side: T.DoubleSide, depthWrite: false }); clear.blending = T.CustomBlending; clear.blendSrc = T.OneFactor; clear.blendDst = T.OneMinusSrcAlphaFactor; glassMats.push(clear);
  const lamp = phy({ map: fus.map, roughness: .1, clearcoat: 1, side: T.DoubleSide });
  ext.traverse(o => {
    if (!o.isMesh) return; const m = o.material.name, n = o.name; o.castShadow = o.receiveShadow = true;
    if (m === 'glass' || n === 'landinglightcover') { o.material = clear; o.castShadow = false; o.renderOrder = 8; return; }
    o.material = { fuselage: fus, wing, tail, interior: std({ map: tex('interior', { srgb: true }), roughness: .7, side: T.DoubleSide }), panel_parts: M.black, panel: M.black, 'glass-alpha': clear }[m] || fus;
    if (/Exhaust|Link|Axle|Cable|charniere|handle|OilCap|cable|TieDown|Brake$/i.test(n)) o.material = fusMetal; if (/Wheel$/.test(n)) o.material = rubber; if (n === 'Propeller') { o.material = propM; o.rotation.z = 1.05; } if (n === 'carpethole') o.material = M.black; if (n === 'Spinner') o.material = phy({ color: '#eef0f1', roughness: .3, clearcoat: 1, clearcoatRoughness: .05 }); if (/NavLight|Beacon|lightlanding|lighttaxi/.test(n)) { o.material = lamp.clone(); o.material.name = n; o.material.emissive.set({ LeftNavLight: '#ff1a10', RightNavLight: '#12ff5a', RearNavLight: '#fff', Beacon: '#ff1408', lightlanding: '#fff1d8' }[n] || '#000'); o.material.emissiveIntensity = 0; navLights.push(o.material); }
  });
  const inside = std({ map: tex('interior', { srgb: true }), roughness: .86, side: T.DoubleSide, alphaTest: .5 });
  const leather = phy({ normalMap: tex('leather_white_n', { repeat: 3 }), roughnessMap: tex('leather_white_r', { repeat: 3 }), color: '#b9b2a6', roughness: .9, side: T.DoubleSide, normalScale: new T.Vector2(.8, .8) });
  const carpet = std({ map: tex('dirty_carpet_d', { srgb: true, repeat: 2.2 }), normalMap: tex('dirty_carpet_n', { repeat: 2.2 }), roughness: 1, color: '#9a9fa4', side: T.DoubleSide });
  const parts = std({ map: tex('panel_parts', { srgb: true }), roughness: .5, side: T.DoubleSide });
  cabin.traverse(o => { if (!o.isMesh) return; const n = o.name; o.castShadow = o.receiveShadow = true; o.material = o.material.name === 'panel_parts' ? parts : inside; if (/seat/.test(n)) o.visible = false; if (n === 'carpet') { o.geometry = boxUV(o.geometry); o.material = carpet; } if (n === 'chassis') dropDeck(o); if (/^(AirVent|LeftBag)/.test(n)) o.visible = false; });
  const trim = leather.clone(); trim.color.set('#55585c'); buildSeats(root, leather, trim);
  pedals.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.geometry = boxUV(o.geometry); o.material = M.black; } });
  mesh(new T.BoxGeometry(.94, .01, .42), M.hole, 0, -.722, -.55, root);
  root.add(ext, cabin); return { ext, cabin, pedals, clear, fus };
}
