/* Real relief and satellite colour of the Absheron peninsula, in chunks with three levels of detail, plus the Caspian. */
import * as T from 'three';
import { add, getBin, getJSON, outside, place, SEA, tile, wtex } from './common.js';

const HALF = 20480, N = 1025, CELL = 40, FN = 257, FCELL = 640, FHALF = HALF * 4, C = 64, NC = 16;
let H, F;
const h = (i, j) => H[j * N + i] / 20 - 100, f = (i, j) => F[Math.max(0, Math.min(FN - 1, j)) * FN + Math.max(0, Math.min(FN - 1, i))] / 20 - 100;
/* Height of the drawn surface, using the same triangles as the mesh. */
let other = null; export const useHeight = f => { const o = other; other = f; return o; };   // another airport can bring its own ground
export function heightAt(x, z) {
  if (other) return other(x, z);
  let u = (x + HALF) / CELL, v = (z + HALF) / CELL; const near = u >= 0 && v >= 0 && u < N - 1 && v < N - 1; if (!near) { u = (x + FHALF) / FCELL; v = (z + FHALF) / FCELL; } const g = near ? h : f, i = Math.floor(u), j = Math.floor(v); u -= i; v -= j;
  const b = g(i + 1, j), c = g(i, j + 1); let y; if (u + v <= 1) { const a = g(i, j); y = a + u * (b - a) + v * (c - a); } else { const d = g(i + 1, j + 1); y = d + (1 - u) * (c - d) + (1 - v) * (b - d); } return y < SEA ? SEA : y;
}
export const isWater = (x, z) => heightAt(x, z) <= SEA + .01;
/* Airfield grading: the 40 m height grid is smoothed around pavement and made exactly planar under each runway, so there are no bumps and decals lie on the drawn triangles. */
function grade(A) {
  const segs = [], ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, seg = (p, close) => { for (let i = 0; i < p.length - (close ? 0 : 1); i++) segs.push([...p[i], ...p[(i + 1) % p.length]]); };
  A.taxi.forEach(t => seg(t.p)); A.apron.forEach(a => seg(a.p, true)); seg(A.t1, true); seg(A.t2[0], true); A.runways.forEach(r => seg([r.a, r.b]));
  const dist = (x, z, [a, b, c, d]) => { const u = c - a, v = d - b, t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); return Math.hypot(x - a - u * t, z - b - v * t); };
  const X0 = 900, X1 = 5700, Z0 = -2600, Z1 = 3000, i0 = Math.round((X0 + HALF) / CELL), i1 = Math.round((X1 + HALF) / CELL), j0 = Math.round((Z0 + HALF) / CELL), j1 = Math.round((Z1 + HALF) / CELL), w = i1 - i0 + 1, R = 12, k = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / 40)), ks = k.reduce((a, b) => a + b), t = new Float32Array(w * (j1 - j0 + 1 + 2 * R));
  for (let j = j0 - R; j <= j1 + R; j++) for (let i = i0; i <= i1; i++) { let q = 0; for (let n = -R; n <= R; n++) q += H[j * N + i + n] * k[n + R]; t[(j - j0 + R) * w + i - i0] = q / ks; }
  const out = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF; let d = 1e9; for (const s of segs) if (Math.abs(s[0] - x) < 1500 || Math.abs(s[2] - x) < 1500) { const q = dist(x, z, s); if (q < d) d = q; } if (d > 420) continue;
    let q = 0; for (let n = 0; n <= 2 * R; n++) q += t[(j - j0 + n) * w + i - i0] * k[n]; let y = q / ks / 20 - 100; const o = h(i, j), g = 1 - ss(110, 420, d); y = o + (y - o) * g;
    let W = 0, E = 0; for (const r of A.runways) { const u = r.b[0] - r.a[0], v = r.b[1] - r.a[1], L = Math.hypot(u, v), s = ((x - r.a[0]) * u + (z - r.a[1]) * v) / L, off = Math.abs(((x - r.a[0]) * v - (z - r.a[1]) * u) / L), e = Math.max(off - r.w / 2 - 60, Math.max(-s, s - L) - 260), q2 = 1 - ss(0, 360, e); if (q2 > W) { W = q2; E = r.ea + (r.eb - r.ea) * Math.min(1.08, Math.max(-.08, s / L)); } }
    out.push(j * N + i, y + (E - y) * W); }
  for (let i = 0; i < out.length; i += 2) H[out[i]] = (out[i + 1] + 100) * 20;
}
const chunks = [];
export async function buildTerrain(root) {
  const [A, hb, fb, near, mid, far, dirt, grass] = await Promise.all([getJSON('world/ubbb.json'), getBin('world/height.bin'), getBin('world/height_far.bin'), wtex('world/sat_near.webp'), wtex('world/sat_mid.webp'), wtex('world/sat_far.webp'), tile('textures/dirt_d.webp', true), tile('textures/grass_d.webp', true)]); H = Float32Array.from(new Uint16Array(hb)); F = new Uint16Array(fb); grade(A);
  const uniforms = { sN: { value: near }, sM: { value: mid }, sF: { value: far }, dT: { value: dirt }, gT: { value: grass } };
  const sat = `uniform sampler2D sN,sM,sF,dT,gT,esT; uniform vec4 esB; float satRough;
    vec3 sat(vec2 w){ vec3 c = texture2D(sF, w/163840.+.5).rgb; float a = max(abs(w.x),abs(w.y)); c = mix(texture2D(sM, w/40960.+.5).rgb, c, smoothstep(18500.,20300.,a)); c = mix(texture2D(sN, w/16384.+.5).rgb, c, smoothstep(7400.,8150.,a)); vec2 e = (w-esB.xy)/esB.z, d = min(e,1.-e); float k = esB.w*smoothstep(0.,.06,min(d.x,d.y)); return k>0. ? mix(c, textureGrad(esT,e,dFdx(w)/esB.z,dFdy(w)/esB.z).rgb, k) : c; }`;
  const mat = outside(new T.MeshStandardMaterial({ roughness: 1 }), 'terrain', { uniforms, frag: sat, color: `
      vec2 w = vWp.xz+org.xz; float D = length(vWp-cameraPosition); vec3 c = sat(w); float lum = dot(c,vec3(.3,.59,.11)), green = smoothstep(-.01,.05,c.g-max(c.r,c.b)*.97);
      c = mix(vec3(lum)*vec3(1.08,1.,.88), c, .55)*vec3(.47,.455,.43);
      c = c/(1.+max(0.,dot(c,vec3(.33))-.2)*1.5);
      float n = vnoise(w*.11)*.5+vnoise(w*.031)*.3+vnoise(w*.9)*.2; c *= mix(1., .78+.44*n, exp(-D/5200.));
      vec2 u1 = w/3.7, u2 = mat2(.8,.6,-.6,.8)*w/17.; vec3 d1 = mix(texture2D(dT,u1).rgb/max(textureLod(dT,u1,9.).rgb,.02), texture2D(gT,u1).rgb/max(textureLod(gT,u1,9.).rgb,.02), green), d2 = texture2D(dT,u2).rgb/max(textureLod(dT,u2,9.).rgb,.02);
      c *= mix(vec3(1.), clamp(d1,.25,2.2), .75*exp(-D/260.))*mix(vec3(1.), clamp(d2,.4,1.8), .7*exp(-D/2200.));
      { float m = vnoise(w*.34)*.55+vnoise(w*1.3+9.)*.45, k = vnoise(w*.052+5.); c *= mix(1., .62+.76*mix(m,k,.35), exp(-D/1900.)*.85); }
      { float s1 = smoothstep(.60,.74,vnoise(w*.21)*.6+vnoise(w*.62+7.)*.4), s2 = smoothstep(.45,.75,vnoise(w*.013+3.)); c *= 1.-.42*s1*(.25+.75*s2)*exp(-D/2600.); }
      float wet = smoothstep(.015,.05,min(c.g,c.b)-c.r)*(1.-smoothstep(.09,.16,lum)); satRough = mix(1.,.12,wet); diffuseColor.rgb = c;`, rough: 'roughnessFactor = satRough;' });
  // index lists: step 1, 2, 4 with a skirt that hides the gaps between levels
  const S = C + 1, lods = [1, 2, 4].map(st => { const ix = []; for (let j = 0; j < C; j += st) for (let i = 0; i < C; i += st) { const a = j * S + i, b = a + st, c = a + st * S, d = c + st; ix.push(a, c, b, b, c, d); } const sk = S * S, e = [i => i, i => C * S + i, i => i * S, i => i * S + C]; e.forEach((g, k) => { for (let i = 0; i < C; i += st) { const a = g(i), b = g(i + st), c = sk + k * S + i, d = c + st; k === 0 || k === 3 ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); } }); return new T.BufferAttribute(new Uint16Array(ix), 1); });
  for (let cj = 0; cj < NC; cj++) for (let ci = 0; ci < NC; ci++) {
    const pos = new Float32Array((S * S + 4 * S) * 3), nor = new Float32Array(pos.length), cx = (ci + .5) * C * CELL - HALF, cz = (cj + .5) * C * CELL - HALF; let lo = 1e9;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const I = ci * C + i, J = cj * C + j, k = (j * S + i) * 3, y = h(I, J), dx = (h(Math.min(N - 1, I + 1), J) - h(Math.max(0, I - 1), J)) / 80, dz = (h(I, Math.min(N - 1, J + 1)) - h(I, Math.max(0, J - 1))) / 80, l = Math.hypot(dx, 1, dz); lo = Math.min(lo, y); pos.set([(i - C / 2) * CELL, y, (j - C / 2) * CELL], k); nor.set([-dx / l, 1 / l, -dz / l], k); }
    const e = [i => i, i => C * S + i, i => i * S, i => i * S + C]; e.forEach((g, k) => { for (let i = 0; i < S; i++) { const a = g(i) * 3, b = (S * S + k * S + i) * 3; for (let q = 0; q < 3; q++) { pos[b + q] = pos[a + q] - (q === 1 ? 45 : 0); nor[b + q] = nor[a + q]; } } });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setIndex(lods[0]); geo.computeBoundingSphere(); const m = place(add(root, geo, mat), cx, 0, cz); m.receiveShadow = true; chunks.push({ m, geo, x: cx, z: cz, l: 0 });
  }
  { const p = [], ix = [], n = []; for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const x = i * FCELL - FHALF, z = j * FCELL - FHALF, e = Math.max(Math.abs(x), Math.abs(z)); p.push(x, f(i, j) - (e <= HALF + 700 ? 20 : 0), z); const dx = (f(i + 1, j) - f(i - 1, j)) / 1280, dz = (f(i, j + 1) - f(i, j - 1)) / 1280, l = Math.hypot(dx, 1, dz); n.push(-dx / l, 1 / l, -dz / l); if (i < FN - 1 && j < FN - 1 && !(Math.abs(x + 320) < HALF - 320 && Math.abs(z + 320) < HALF - 320)) { const a = j * FN + i; ix.push(a, a + FN, a + 1, a + 1, a + FN, a + FN + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); add(root, g, mat); }
  const sea = outside(new T.MeshStandardMaterial({ roughness: .16 }), 'sea', { uniforms, frag: sat, color: 'vec2 w = vWp.xz+org.xz; float D = length(vWp-cameraPosition); diffuseColor.rgb = sat(w)*.42;', rough: 'roughnessFactor = mix(.14,.34,smoothstep(300.,9000.,D));', normal: `{ vec2 q = w*.12+time*vec2(.09,.16), r = w*.43-time*vec2(.22,.12), e = vec2(.35,0.); float fa = exp(-D/2600.); vec2 g = vec2(vnoise(q+e.xy)-vnoise(q-e.xy),vnoise(q+e.yx)-vnoise(q-e.yx))*.16+vec2(vnoise(r+e.xy)-vnoise(r-e.xy),vnoise(r+e.yx)-vnoise(r-e.yx))*.14*exp(-D/500.); normal = normalize((viewMatrix*vec4(normalize(vec3(-g.x*fa,1.,-g.y*fa)),0.)).xyz); }` });
  place(add(root, new T.PlaneGeometry(FHALF * 2.6, FHALF * 2.6, 40, 40).rotateX(-Math.PI / 2), sea), 0, SEA, 0);
  return { lods, far, update(x, z) { for (const c of chunks) { const d = Math.max(Math.abs(c.x - x), Math.abs(c.z - z)) - 1280, l = d < 3500 ? 0 : d < 8000 ? 1 : 2; if (l !== c.l) { c.l = l; c.geo.setIndex(lods[l]); } } } };
}
