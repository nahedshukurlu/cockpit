/* Land and sea outside the 10 km picture of Sabiha Gokcen. An illustration: the coast is a coarse outline (about 0.5-1 km), hills and towns come from noise. */
import * as T from 'three';
import { add } from '../world/common.js';
/* Sea of Marmara and the Gulf of Izmit, kilometres in the airport frame (x east, z south) */
const SEA = [[-160, -25], [-89, -19], [-62, -11], [-40, -6.3], [-31, -9], [-27.3, -13], [-25, -11.3], [-23, -7.7], [-19, -5.4], [-15, -2.4], [-10.4, 1.1], [-7.4, 2], [-6, 3], [-4.6, 5], [-3.7, 6.6], [-4.4, 9], [-2.4, 10.3], [-.4, 9.6], [2, 11.4], [4.3, 13.2], [10, 14.9], [18, 13.4], [26, 12.6], [55, 15], [54, 17.5], [41, 19.8], [25, 23], [19, 21], [17, 17.6], [15.5, 21], [-3, 26.5], [-16, 28], [-40, 42], [-28, 50], [-60, 58], [-113, 61], [-160, 50]], ISLES = [[-15.8, 4.9, 1.7], [-18, 2.4, 1.1], [-20.6, 2, .8], [-21.8, -1.2, .7]];
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), s = t => t * t * (3 - 2 * t), a = s(x - i), b = s(z - j); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
/* Metres to the coast, positive on land. */
export function coast(x, z) {
  x /= 1000; z /= 1000; let c = false, m = 1e9; for (let i = 0, j = SEA.length - 1; i < SEA.length; j = i++) { const [ax, az] = SEA[j], [bx, bz] = SEA[i], u = bx - ax, v = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * u + (z - az) * v) / (u * u + v * v))); m = Math.min(m, Math.hypot(x - ax - u * t, z - az - v * t)); if (bz > z !== az > z && x < (ax - bx) * (z - bz) / (az - bz) + bx) c = !c; }
  let d = c ? -m : m; for (const [a, b, r] of ISLES) d = Math.max(d, r - Math.hypot(x - a, z - b)); return d * 1000;
}
export const landAt = (x, z) => { const d = coast(x, z); return d <= 0 ? 0 : ss(0, 5000, d) * (35 + 190 * noise(x / 6500, z / 6500) * noise(x / 21000 + 7, z / 21000)) + 45 * ss(0, 700, d) * noise(x / 1900, z / 1900); };
/* Height outside the data: the edge of the data runs over into the drawn land within a few kilometres. */
export const beyond = (x, z, half, edge) => { const k = Math.max(Math.abs(x), Math.abs(z)) / half, f = ss(1, 1.8, k), w = coast(x, z); return edge(x / k, z / k) * (1 - f) * (w < 0 ? Math.max(0, 1 + w / 1500) : 1) + landAt(x, z) * f; };
const N = 512, SIZE = 200000;
export function coastTexture() { const d = new Uint16Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) d[j * N + i] = T.DataUtils.toHalfFloat(Math.max(-9, Math.min(9, coast(((i + .5) / N - .5) * SIZE, ((j + .5) / N - .5) * SIZE) / 1000))); const t = new T.DataTexture(d, N, N, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }
export const GLSL = `uniform sampler2D cT; float sea; vec3 around(vec2 w, float D){ float d = texture2D(cT, clamp(w/${SIZE}.+.5,.001,.999)).r*1000.+(vnoise(w/420.)-.5)*320.+(vnoise(w/90.)-.5)*70.; sea = 1.-smoothstep(-40.,40.,d);
  float g = vnoise(w/2600.)*.6+vnoise(w/700.)*.4, town = smoothstep(.72,.3,g+smoothstep(5000.,16000.,d)*.5), a = vnoise(w/62.), b = vnoise(w/23.+7.); vec3 green = mix(vec3(.052,.075,.032), vec3(.115,.112,.062), vnoise(w/330.))*(.75+.5*a), city = mix(vec3(.12,.112,.1), vec3(.27,.235,.2), smoothstep(.3,.8,a*.55+b*.45));
  vec3 c = mix(green, mix(mix(city, vec3(.165,.152,.135), smoothstep(6000.,26000.,D)), green, .25*smoothstep(.55,.7,vnoise(w/260.+3.))), town); return mix(c, vec3(.012,.034,.05), sea); }`;
/* Square rings from the edge of the data out to the haze. */
export function buildAround(root, mat, half, edge) {
  const M = 512, q = [], p = [], n = [], ix = [], R = 52; for (let i = 0; i < M; i++) { const s = i / M * 4, k = Math.floor(s), f = (s - k) * 2 - 1; q.push([[f, -1], [1, f], [-f, 1], [-1, -f]][k]); }
  for (let r = 0; r < R; r++) { const k = r ? 1.012 * 1.0655 ** r : 1; for (const [a, b] of q) { const x = a * half * k, z = b * half * k, h = (u, v) => Math.max(Math.abs(u), Math.abs(v)) <= half ? edge(u, v) : beyond(u, v, half, edge), e = 60 * k, y = h(x, z), dx = (h(x + e, z) - h(x - e, z)) / 2 / e, dz = (h(x, z + e) - h(x, z - e)) / 2 / e, l = Math.hypot(dx, 1, dz); p.push(x, y, z); n.push(-dx / l, 1 / l, -dz / l); } }
  for (let r = 0; r < R - 1; r++) for (let i = 0; i < M; i++) { const a = r * M + i, b = r * M + (i + 1) % M; ix.push(a, b, a + M, b, b + M, a + M); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); const m = add(root, g, mat); m.frustumCulled = false; return m;
}
