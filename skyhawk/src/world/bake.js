/* Two maps made once for the airport: a sun shadow map for everything that stands still, and the pools of light under lamps at night. */
import * as T from 'three';
import { SUN, U } from './common.js';
export const CAST = 3, BOX = { x: 3450, z: 1450, h: 1000, n: 4096 };   // region, metres, and size of the shadow map
let pools = []; export const usePools = a => { const o = pools; pools = a; return o; };   // every airport has its own lamps
export const pool = (x, z, r, k = 1, c = [1, .84, .62]) => pools.push([x, z, r, k, c]);
export function bakeLights() {
  const n = 2048, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), s = n / (2 * BOX.h); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter';
  for (const [x, z, r, k, col] of pools) { const X = (x - BOX.x + BOX.h) * s, Z = (z - BOX.z + BOX.h) * s, R = r * s, q = g.createRadialGradient(X, Z, 0, X, Z, R), rgb = a => `rgb(${col.map(v => Math.round(v * a * 255)).join()})`; for (const t of [0, .15, .3, .45, .6, .75, .9, 1]) q.addColorStop(t, rgb(k * .5 * (1 / (1 + (t * 2.6) ** 2) - 1 / 7.76) * 1.148)); g.fillStyle = q; g.fillRect(X - R, Z - R, 2 * R, 2 * R); }
  const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.NoColorSpace; U.lmT.value = t; U.lmB.value.set(BOX.x - BOX.h, BOX.z - BOX.h, 2 * BOX.h, 2 * BOX.h);
}
/* Rough brightness of the lamps at a point, for lighting the player's aircraft. */
export const poolAt = (x, z) => { let s = 0; for (const [a, b, r, k] of pools) { const t = Math.hypot(x - a, z - b) / r; if (t < 1) s += k * (1 / (1 + (t * 2.6) ** 2) - 1 / 7.76); } return s; };
export function bakeShadows(renderer, world) {
  const n = BOX.n, rt = new T.WebGLRenderTarget(n, n, { format: T.RedFormat, depthTexture: new T.DepthTexture(n, n, T.UnsignedIntType) }), cam = new T.OrthographicCamera(-BOX.h * 1.02, BOX.h * 1.02, BOX.h * 1.02, -BOX.h * 1.02, 100, 5000), s = new T.Scene(), parent = world.parent, p = world.position.clone();
  rt.depthTexture.minFilter = rt.depthTexture.magFilter = T.NearestFilter; world.position.set(0, 0, 0); s.add(world); s.overrideMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide }); cam.layers.set(CAST); cam.position.set(BOX.x, 0, BOX.z).addScaledVector(SUN, 2500); cam.lookAt(BOX.x, 0, BOX.z); s.updateMatrixWorld(); cam.updateMatrixWorld();
  const db = renderer.state.buffers.depth, rev = db.getReversed(); db.setReversed(false); U.shOn.value = 0; U.shT.value = null; const a = renderer.autoClear; renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam); renderer.setRenderTarget(null); db.setReversed(rev); renderer.autoClear = a; parent.add(world); world.position.copy(p);
  U.shM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5 - .00022, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); U.shT.value = rt.depthTexture; U.shOn.value = 1;
}
