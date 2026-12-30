/* Ground of Sabiha Gokcen: heights from tools/make-ltfj-ground.mjs (AIP levels on the airfield, terrain tiles around it) and the satellite picture. */
import * as T from 'three';
import { add, breathe, getBin, outside, tile, U, wtex } from '../world/common.js';
import { useHeight } from '../world/terrain.js';
import { GRID, O } from '../world/build.js';
import { beyond, buildAround, coastTexture, GLSL } from './around.js';
const N = 513, CELL = 20, HALF = 5120, C = 32; let H;
const h = (i, j) => H[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))] / 100 - 100;
const inside = (x, z) => { let u = Math.min(N - 1.001, Math.max(0, (x + HALF) / CELL)), v = Math.min(N - 1.001, Math.max(0, (z + HALF) / CELL)); const i = Math.floor(u), j = Math.floor(v); u -= i; v -= j; const b = h(i + 1, j), c = h(i, j + 1); if (u + v <= 1) { const a = h(i, j); return a + u * (b - a) + v * (c - a); } const d = h(i + 1, j + 1); return d + (1 - u) * (c - d) + (1 - v) * (b - d); };
export const height = (x, z) => Math.abs(x) > HALF || Math.abs(z) > HALF ? beyond(x, z, HALF, inside) : inside(x, z);
export async function loadHeights() { H = new Uint16Array(await getBin('world/ltfj_h.bin')); useHeight(height); Object.assign(GRID, { cell: CELL, half: HALF }); Object.assign(O, { x: 0, z: 0 });
  const g = new Uint16Array(256 * 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) g[j * 256 + i] = T.DataUtils.toHalfFloat(height((i + .5) * 40 - HALF, (j + .5) * 40 - HALF)); const t = new T.DataTexture(g, 256, 256, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.gdT.value = t; U.gdB.value.set(-HALF, -HALF, 2 * HALF, 1); }
export async function buildRelief(root) {
  const [sat, dirt, grass] = await Promise.all([wtex('world/ltfj_sat.webp'), tile('textures/dirt_d.webp', true), tile('textures/grass_d.webp', true)]);
  const mat = outside(new T.MeshStandardMaterial({ roughness: 1 }), 'ltfjland', { uniforms: { sN: { value: sat }, dT: { value: dirt }, gT: { value: grass }, cT: { value: coastTexture() } }, frag: 'uniform sampler2D sN,dT,gT;' + GLSL, color: `
    vec2 w = vWp.xz+org.xz; float D = length(vWp-cameraPosition), e = max(abs(w.x),abs(w.y)); vec3 c = texture2D(sN, clamp(w/10240.+.5,.002,.998)).rgb; float out0 = smoothstep(4600.,5100.,e); vec3 far0 = around(w,D); sea *= out0; float lum = dot(c,vec3(.3,.59,.11)), green = smoothstep(-.012,.03,c.g-max(c.r,c.b)*.96);
    c = mix(vec3(lum), c, .85)*vec3(.74,.77,.64); float n = vnoise(w*.11)*.5+vnoise(w*.031)*.3+vnoise(w*.9)*.2; c = mix(c, far0, out0); c *= mix(1., .8+.4*n, exp(-D/4200.)*(1.-sea));
    vec2 u1 = w/3.7, u2 = mat2(.8,.6,-.6,.8)*w/17.; vec3 d1 = mix(texture2D(dT,u1).rgb/max(textureLod(dT,u1,9.).rgb,.02), texture2D(gT,u1).rgb/max(textureLod(gT,u1,9.).rgb,.02), .35+.65*green), d2 = texture2D(gT,u2).rgb/max(textureLod(gT,u2,9.).rgb,.02);
    if(sea<.5) c *= mix(vec3(1.), clamp(d1,.3,2.), .7*exp(-D/240.))*mix(vec3(1.), clamp(d2,.45,1.7), .55*exp(-D/1500.)); diffuseColor.rgb = c;`, rough: 'roughnessFactor = mix(1.,.24,sea);' });
  const S = C + 1, ix = []; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const a = j * S + i; ix.push(a, a + S, a + 1, a + 1, a + S, a + S + 1); } const index = new T.BufferAttribute(new Uint16Array(ix), 1);
  for (let cj = 0; cj < 16; cj++, cj % 4 || await breathe()) for (let ci = 0; ci < 16; ci++) { const pos = new Float32Array(S * S * 3), nor = new Float32Array(S * S * 3); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const I = ci * C + i, J = cj * C + j, k = (j * S + i) * 3, dx = (h(I + 1, J) - h(I - 1, J)) / 40, dz = (h(I, J + 1) - h(I, J - 1)) / 40, l = Math.hypot(dx, 1, dz); pos.set([I * CELL - HALF, h(I, J), J * CELL - HALF], k); nor.set([-dx / l, 1 / l, -dz / l], k); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(index); g.computeBoundingSphere(); add(root, g, mat).receiveShadow = true; }
  await breathe(); buildAround(root, mat, HALF, inside);
}
