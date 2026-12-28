import * as T from 'three';

const loader = new T.TextureLoader();
export const tex = (name, { srgb = false, repeat, aniso = 8 } = {}) => {
  const t = loader.load(`${import.meta.env.BASE_URL}textures/${name}.webp`);
  t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  if (repeat) t.repeat.set(repeat, repeat);
  return t;
};

/* Tileable value noise used for paint grain, wear and smudges. */
function noiseField(n, cells, seed) {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const g = Array.from({ length: cells * cells }, r), f = new Float32Array(n * n), sm = t => t * t * (3 - 2 * t);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n * cells, y = j / n * cells, a = Math.floor(x), b = Math.floor(y), u = sm(x - a), v = sm(y - b), c = (p, q) => g[(q % cells) * cells + p % cells];
    f[j * n + i] = (c(a, b) * (1 - u) + c(a + 1, b) * u) * (1 - v) + (c(a, b + 1) * (1 - u) + c(a + 1, b + 1) * u) * v;
  }
  return f;
}
function dataTex(n, fn, srgb) {
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const c = fn(i); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t;
}
const N = 512;
const sum = (list) => { const o = new Float32Array(N * N); let w = 0; for (const [c, a, s] of list) { const f = noiseField(N, c, s); w += a; for (let i = 0; i < o.length; i++) o[i] += f[i] * a; } return o.map(v => v / w); };
function normalFrom(h, k) {
  return dataTex(N, i => { const x = i % N, y = i / N | 0, a = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], b = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x], l = Math.hypot(a * k, b * k, 1); return [128 - a * k / l * 127, 128 - b * k / l * 127, 128 + 127 / l]; });
}
const grain = sum([[256, 1, 11], [128, .8, 23], [64, .25, 5]]);          // powder coat
const blot = sum([[6, 1, 71], [13, .7, 31], [41, .3, 9]]);               // handling marks
const fine = sum([[200, 1, 3], [90, 1, 8]]);
export const grainNormal = normalFrom(grain, 2.2), plasticNormal = normalFrom(fine, 1.1);
export const wearRough = dataTex(N, i => { const v = 150 + 70 * (blot[i] - .5) + 40 * (grain[i] - .5); return [255, v, 0]; });
export const wearColor = dataTex(N, i => { const v = 243 - 26 * Math.max(0, blot[i] - .45) + 14 * (grain[i] - .5); return [v, v, v]; }, true);

/* Smudged, slightly dusty instrument glass. */
const smudge = document.createElement('canvas'); smudge.width = smudge.height = 512; {
  const g = smudge.getContext('2d'); g.fillStyle = 'rgb(255,14,0)'; g.fillRect(0, 0, 512, 512); let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) { const x = r() * 512, y = r() * 512, a = r() * 6; g.save(); g.translate(x, y); g.rotate(a); for (let k = 1; k < 11; k++) { g.strokeStyle = `rgba(255,${70 + r() * 40},0,.35)`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, k * 3, k * 4.4, 0, 0, 6.3); g.stroke(); } g.restore(); }
  for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(255,${120 + r() * 100},0,.5)`; g.fillRect(r() * 512, r() * 512, 1 + r() * 1.5, 1 + r() * 1.5); }
  for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(255,80,0,.4)'; g.lineWidth = .7; g.beginPath(); const x = r() * 512, y = r() * 512; g.moveTo(x, y); g.lineTo(x + (r() - .5) * 120, y + (r() - .5) * 120); g.stroke(); }
}
const smudgeTex = new T.CanvasTexture(smudge); smudgeTex.wrapS = smudgeTex.wrapT = T.RepeatWrapping;

const std = o => new T.MeshStandardMaterial(o), phy = o => new T.MeshPhysicalMaterial(o);
const rep = (t, r) => { const c = t.clone(); c.repeat.set(r, r); c.needsUpdate = true; return c; };
export const M = {
  // UVs on our own geometry are in metres (see boxUV), so repeats are per metre.
  panel: std({ color: '#75777a', map: rep(wearColor, 3), normalMap: rep(grainNormal, 13), normalScale: new T.Vector2(.3, .3), roughnessMap: rep(wearRough, 3), roughness: 1 }),
  lower: std({ color: '#2b2c2e', map: rep(wearColor, 4), normalMap: rep(grainNormal, 12), normalScale: new T.Vector2(.5, .5), roughnessMap: rep(wearRough, 4), roughness: 1.02 }),
  black: std({ color: '#141517', normalMap: rep(plasticNormal, 9), normalScale: new T.Vector2(.35, .35), roughness: .52 }),
  bezel: std({ color: '#101112', normalMap: rep(plasticNormal, 14), normalScale: new T.Vector2(.3, .3), roughness: .46 }),
  satin: phy({ color: '#0e0f10', roughness: .36, clearcoat: .35, clearcoatRoughness: .28 }),
  yoke: phy({ color: '#0d0e0f', roughness: .36, clearcoat: .5, clearcoatRoughness: .22 }),
  steel: std({ color: '#b9bcc0', metalness: 1, roughness: .34 }),
  alu: std({ color: '#d2d4d6', metalness: 1, roughness: .24 }),
  brushed: std({ color: '#c3c5c8', metalness: 1, roughness: .42 }),
  cap: std({ color: '#7c7e81', metalness: .9, roughness: .5, normalMap: rep(plasticNormal, 20), normalScale: new T.Vector2(.08, .08) }),
  screw: std({ color: '#6b6e72', metalness: .85, roughness: .42 }),
  trimPaint: std({ color: '#a39d91', roughness: .8, normalMap: rep(grainNormal, 10), normalScale: new T.Vector2(.25, .25) }),
  hole: std({ color: '#050505', roughness: .95 }),
  red: phy({ color: '#b3100f', roughness: .38, clearcoat: .4, clearcoatRoughness: .3 }),
  white: std({ color: '#e4e2da', roughness: .5 }),
  button: std({ color: '#d6d5cf', roughness: .46 }),
  rubber: std({ color: '#17181a', roughness: .85 }),
  needle: std({ color: '#f3f1ea', roughness: .55 }),
  needleDark: std({ color: '#0a0a0b', roughness: .6 }),
  orange: std({ color: '#e8571a', roughness: .5 }),
  glass: phy({ color: '#000000', transparent: true, opacity: .07, roughness: 1, roughnessMap: smudgeTex, specularIntensity: 1, ior: 1.5, depthWrite: false, envMapIntensity: 1 })
};
M.glass.blending = T.CustomBlending; M.glass.blendSrc = T.OneFactor; M.glass.blendDst = T.OneMinusSrcAlphaFactor;   // reflections stay full strength

/* Planar UVs in metres, chosen per face by its normal. */
export function boxUV(g) {
  g = g.index ? g.toNonIndexed() : g; g.computeBoundingBox(); const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let k = i; k < i + 3; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); uv[k * 2] = nx > ny && nx > nz ? z : x; uv[k * 2 + 1] = ny > nx && ny > nz ? z : y; }
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}
export { T };
