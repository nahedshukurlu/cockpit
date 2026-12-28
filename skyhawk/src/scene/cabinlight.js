/* Ambient light inside the cabin. A coarse 3D grid stores how much sky and ground each point can see
   through the windows (first order spherical harmonics). It is baked once by bake() below; see README. */
import * as T from 'three';
export const GRID = { min: [-.58, -.78, -.68], size: [1.16, 1.36, 2.88], n: [30, 34, 60] };
export const uniforms = { cabinVol: { value: null }, viewToAc: { value: new T.Matrix4() }, cabinMin: { value: new T.Vector3(...GRID.min) }, cabinSize: { value: new T.Vector3(...GRID.size) } };

export async function loadVolume() {
  const r = await fetch(`${import.meta.env.BASE_URL}textures/cabin_light.bin`).catch(() => null), n = GRID.n, len = n[0] * n[1] * n[2] * 4; let d = r?.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  if (d?.length !== len) { d = new Uint8Array(len); for (let i = 0; i < len; i++) d[i] = i % 4 === 3 ? 70 : 128; }
  const t = new T.Data3DTexture(d, ...n); t.format = T.RGBAFormat; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; uniforms.cabinVol.value = t;
}
export function applyCabinLight(mat) {
  if (mat.userData.cabin || !(mat.isMeshStandardMaterial)) return; mat.userData.cabin = true;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform highp sampler3D cabinVol; uniform mat4 viewToAc; uniform vec3 cabinMin, cabinSize;
      float cabinLight(vec4 v, vec3 n, float open){ return clamp((v.a + dot((v.rgb*2.-1.), n)*.9) / (.62 + .38*n.y + open), .0, 1.); }`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { vec3 cp = (viewToAc*vec4(-vViewPosition,1.)).xyz, cn = normalize(mat3(viewToAc)*geometryNormal), cr = normalize(mat3(viewToAc)*reflect(-geometryViewDir, geometryNormal));
        vec4 cv = texture(cabinVol, (cp + cn*.035 - cabinMin)/cabinSize);
        float kd = cabinLight(cv, cn, 0.), ks = cabinLight(cv, cr, 0.); ks = mix(smoothstep(.02,.5,ks), ks, material.roughness);
        irradiance = mix(vec3(dot(irradiance,vec3(.2126,.7152,.0722)))*vec3(1.03,1.,.95), irradiance, .35)*(kd*1.2+.05); radiance = mix(vec3(dot(radiance,vec3(.2126,.7152,.0722))), radiance, .3)*ks;
        #ifdef USE_CLEARCOAT
          clearcoatRadiance = mix(vec3(dot(clearcoatRadiance,vec3(.2126,.7152,.0722))), clearcoatRadiance, .3)*smoothstep(.02,.5,ks);
        #endif
      }`);
  };
  mat.customProgramCacheKey = () => 'cabin'; mat.needsUpdate = true;
}
/* Offline bake, run in the page with ?bake */
export async function bake(root) {
  const alpha = new Map(), al = m => { if (!m.alphaTest || !m.map?.image?.width) return null; if (!alpha.has(m.map)) { const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.drawImage(m.map.image, 0, 0, 1024, 1024); alpha.set(m.map, g.getImageData(0, 0, 1024, 1024).data); } return alpha.get(m.map); }, uvs = [], src = [], tri = new T.Triangle(), bc = new T.Vector3();
  const { MeshBVH } = await import('three-mesh-bvh'); root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), pos = [], v = new T.Vector3();
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.visible || o.material.transparent || o.name === 'Propeller') return; const p = o.geometry.attributes.position, ix = o.geometry.index, m = inv.clone().multiply(o.matrixWorld), c = ix ? ix.count : p.count, U = o.geometry.attributes.uv, A = al(o.material); for (let i = 0; i < c; i++) { const w = ix ? ix.getX(i) : i; uvs.push(U ? U.getX(w) : 0, U ? U.getY(w) : 0); if (i % 3 === 0) src.push(A); v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m); pos.push(v.x, v.y, v.z); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const b = new MeshBVH(g, { indirect: true }), N = 96, dirs = []; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push(new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  const { min, size, n } = GRID, out = new Float32Array(n[0] * n[1] * n[2] * 4), bad = new Uint8Array(n[0] * n[1] * n[2]), ray = new T.Ray(); let k = 0;
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++, k++) {
    ray.origin.set(min[0] + (x + .5) / n[0] * size[0], min[1] + (y + .5) / n[1] * size[1], min[2] + (z + .5) / n[2] * size[2]); let a = 0, X = 0, Y = 0, Z = 0, far = 0;
    for (const d of dirs) { ray.direction.copy(d); let h, o0 = ray.origin.clone(); for (let q = 0; q < 6; q++) { h = b.raycastFirst(ray, T.DoubleSide); const A = h && src[h.faceIndex]; if (!A) break; const f = h.faceIndex; tri.a.fromArray(pos, f * 9); tri.b.fromArray(pos, f * 9 + 3); tri.c.fromArray(pos, f * 9 + 6); if (!tri.getBarycoord(h.point, bc)) break; const u = bc.x * uvs[f * 6] + bc.y * uvs[f * 6 + 2] + bc.z * uvs[f * 6 + 4], w = bc.x * uvs[f * 6 + 1] + bc.y * uvs[f * 6 + 3] + bc.z * uvs[f * 6 + 5], X = Math.floor((u - Math.floor(u)) * 1023), Y = Math.floor((w - Math.floor(w)) * 1023); if (A[(Y * 1024 + X) * 4 + 3] > 127) break; ray.origin.copy(h.point).addScaledVector(d, .0005); h = null; } ray.origin.copy(o0); if (!h || h.distance > .3) far++; const L = h ? .2 : d.y > -.03 ? 1 : .32; a += L; X += d.x * L; Y += d.y * L; Z += d.z * L; }
    out.set([X / N, Y / N, Z / N, a / N], k * 4); bad[k] = far < N * .03 ? 1 : 0;
  }
  // points buried in solid parts take the value of their open neighbours
  const nb = [1, -1, n[0], -n[0], n[0] * n[1], -n[0] * n[1]]; for (let it = 0; it < 4; it++) { const b2 = bad.slice(); for (let i = 0; i < k; i++) if (bad[i]) { let c = 0, s = [0, 0, 0, 0]; for (const q of nb) if (i + q >= 0 && i + q < k && !bad[i + q]) { c++; for (let e = 0; e < 4; e++) s[e] += out[(i + q) * 4 + e]; } if (c) { b2[i] = 0; for (let e = 0; e < 4; e++) out[i * 4 + e] = s[e] / c; } } bad.set(b2); }
  const u8 = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u8[i] = Math.round(255 * Math.min(1, Math.max(0, i % 4 === 3 ? out[i] : out[i] * .5 + .5))); console.log('bad', bad.reduce((a, c) => a + c, 0), '/', k, 'tris', pos.length / 9); return u8;
}
