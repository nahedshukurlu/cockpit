/* Sabiha Gokcen inside the game. It has its own map, ground, roofs, lamps and baked shadows; enter() and leave() exchange them with those of Baku. */
import * as T from 'three';
import { breathe, getJSON, LAYER, shared, U } from '../world/common.js';
import { BOX, usePools } from '../world/bake.js';
import { GRID, O } from '../world/build.js';
import { useRoofs } from '../world/objects.js';
import { useHeight } from '../world/terrain.js';
import { useFrame } from '../nav/geo.js';
import { field } from '../nav/arrival.js';
import { buildLTFJ } from './airport.js';
import { coast } from './around.js';
import { ll, xz } from './frame.js';
import { height } from './relief.js';
const KEYS = ['shT', 'shM', 'shOn', 'lmT', 'lmB', 'gdT', 'gdB'], copy = v => v?.clone && !v.isTexture ? v.clone() : v, read = () => Object.fromEntries(KEYS.map(k => [k, copy(U[k].value)])), write = o => { for (const k of KEYS) U[k].value = copy(o[k]); };
export async function buildPlace(renderer, world, scene, camera) {
  const root = new T.Group(); root.visible = false; world.add(root); let other = { roofs: new Map(), lamps: [], h: null, grid: { ...GRID }, o: { ...O }, box: { ...BOX }, u: read() }, A;
  /* Exchanges all shared data of the two airports. The build is spread over many frames; main.js calls this around each of them, so the flight over Baku never meets the data of Istanbul. */
  const swap = () => { const n = other; other = { roofs: useRoofs(n.roofs), lamps: usePools(n.lamps), h: useHeight(n.h), grid: { ...GRID }, o: { ...O }, box: { ...BOX }, u: read() }; Object.assign(GRID, n.grid); Object.assign(O, n.o); Object.assign(BOX, n.box); write(n.u); };
  const data = await getJSON('world/ltfj.json'); swap(); shared.swap = swap; try { A = await buildLTFJ(renderer, root, data); } catch (e) { world.remove(root); throw e; } finally { shared.swap = null; swap(); }
  const place = { id: 'saw', root, ...field(data), A, vari: 6.1, wind: 64, height, credit: 'Sabiha Gökçen: © OpenStreetMap | Contains modified Copernicus Sentinel data 2026 | DHMİ AIP Türkiye | ',
    water: (x, z) => (Math.abs(x) > 5000 || Math.abs(z) > 5000) && coast(x, z) < 0, enter() { swap(); useFrame({ ll, xz }); root.visible = true; }, leave() { swap(); useFrame(null); root.visible = false; }, update: pos => A.update(pos) };
  // send every part to the graphics card now, a few in each frame, not all in the first frame of the approach
  root.visible = true; await renderer.compileAsync(root, camera, scene); root.visible = false; const seen = new Set(), tex = []; root.traverse(m => { for (const t of Object.values(m.material || {})) if (t?.isTexture && !seen.has(t)) { seen.add(t); tex.push(t); } }); for (const t of tex) { renderer.initTexture(t); await breathe(); }
  const rt = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType }), cam = new T.PerspectiveCamera(60, 1, 1, 1e6); cam.layers.set(LAYER); const parts = []; root.traverse(m => { if (m.isMesh || m.isPoints) parts.push([m, m.visible, m.frustumCulled]); }); parts.forEach(q => { q[0].visible = false; });
  for (let i = 0, t = performance.now(); i < parts.length; i++) { const [m, v, f] = parts[i]; m.visible = root.visible = true; m.frustumCulled = false; const others = scene.children.map(o => [o, o.visible]), w = world.children.map(o => [o, o.visible]); for (const [o] of others) o.visible = o === world || o.isLight; for (const [o] of w) o.visible = o === root; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); for (const [o, k] of others.concat(w)) o.visible = k; m.visible = false; m.frustumCulled = f; root.visible = false; if (performance.now() - t > 12) { await breathe(); t = performance.now(); } parts[i][1] = v; }
  parts.forEach(([m, v]) => { m.visible = v; }); rt.dispose(); return place;
}
