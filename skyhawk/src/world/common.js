/* Shared by all outside materials: aerial haze and world coordinates. The aircraft stays at the scene origin and the world moves, so nothing shakes far from the map centre. */
import * as T from 'three';
export const LAYER = 1, SEA = -28;
export const SUN = new T.Vector3(.828 * Math.cos(.834), Math.sin(.834), .56 * Math.cos(.834)).normalize();   // matches the sun in the sky image
export const U = { org: { value: new T.Vector3() }, sunDir: { value: SUN }, hazeCol: { value: new T.Color(.46, .53, .66) }, hazeSun: { value: new T.Color(.75, .68, .55) }, hazeK: { value: 1 / 21000 }, night: { value: 0 }, time: { value: 0 },
  shT: { value: null }, shM: { value: new T.Matrix4() }, shOn: { value: 0 }, lmT: { value: null }, lmB: { value: new T.Vector4(0, 0, 1, 1) }, gdT: { value: null }, gdB: { value: new T.Vector4(0, 0, 1, 0) }, esT: { value: null }, esB: { value: new T.Vector4(0, 0, 1, 0) } };   // static airport shadows and night light pools, see bake.js
export const HAZE = `
  uniform vec3 org, sunDir, hazeCol, hazeSun; uniform float hazeK, night, time;
  vec3 hazeColor(vec3 d){ float s = max(dot(d, sunDir), 0.); return hazeCol + hazeSun*(.18*pow(s,4.)+.3*pow(s,24.)); }
  vec3 addHaze(vec3 c, vec3 rel, vec3 cam){ float D = length(rel), y0 = max(cam.y+org.y+28.,0.)/1900., dy = rel.y/1900., f = exp(-y0)*(abs(dy)<.001 ? 1. : (1.-exp(-dy))/dy); return mix(hazeColor(rel/D), c, exp(-D*hazeK*f)); }
  float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;
const STATIC = `
  uniform highp sampler2D shT; uniform mat4 shM; uniform float shOn; uniform sampler2D lmT, gdT; uniform vec4 lmB, gdB;
  float airShade(vec3 w){ if(shOn<.5) return 1.; vec3 q=(shM*vec4(w,1.)).xyz; if(min(min(q.x,q.y),min(1.-q.x,1.-q.y))<.002) return 1.; float N=float(textureSize(shT,0).x), s=0.; vec2 f=fract(q.xy*N-.5), b=(floor(q.xy*N-.5)+.5)/N;
    for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++){ vec2 k=vec2(float(i),float(j)); vec2 e=vec2(i==-1?1.-f.x:i==2?f.x:1., j==-1?1.-f.y:j==2?f.y:1.); s+=e.x*e.y*step(q.z,texture2D(shT,b+k/N).r); } return s/9.; }
  vec3 poolLight(vec3 w){ vec2 u=(w.xz-lmB.xy)/lmB.zw; if(night<.01||u.x<0.||u.y<0.||u.x>1.||u.y>1.) return vec3(0.); return texture2D(lmT,u).rgb*night*2.3*exp(-max(w.y-(gdB.w>.5 ? texture2D(gdT,(w.xz-gdB.xy)/gdB.z).r : -4.),0.)/16.); }`;
export function outside(mat, key, { vert = '', vertMain = '', frag = '', color = '', rough = '', normal = '', emissive = '', uniforms = {} } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; ${vert}`).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        q = instanceMatrix*q;
      #endif
      vWp = (modelMatrix*q).xyz; } ${vertMain}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; ${HAZE} ${STATIC} ${frag}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n ${color}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n ${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${normal}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n ${emissive}\n totalEmissiveRadiance += diffuseColor.rgb*poolLight(vWp+org);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float sh = airShade(vWp+org); reflectedLight.directDiffuse *= sh; reflectedLight.directSpecular *= sh; }')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = addHaze(gl_FragColor.rgb, vWp-cameraPosition, cameraPosition);');
  };
  mat.customProgramCacheKey = () => key; return mat;
}
/* The depth buffer is reversed: a float one then has nearly the same relative precision at every distance, so far surfaces do not flicker. Its offset unit is about 1e-7 of the distance, hence the scale. */
export const DEPTH = { reversedDepthBuffer: true }, UNIT = 100;
export const decal = (n, o = {}) => new T.MeshStandardMaterial({ roughness: .95, polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 6 * UNIT, depthWrite: false, ...o });
export const add = (parent, geo, mat, order = 0) => { const m = new T.Mesh(geo, mat); m.layers.set(LAYER); m.renderOrder = order; m.matrixAutoUpdate = false; parent.add(m); return m; };
export const place = (m, x, y, z) => { m.position.set(x, y, z); m.updateMatrix(); return m; };
const L = new T.TextureLoader();
export const wtex = async (url, srgb = true) => { const t = await L.loadAsync(import.meta.env.BASE_URL + url); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
export const tile = async (url, srgb) => { const t = await wtex(url, srgb); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
/* swap: set while a second airport is being built, see ltfj/place.js */
export const shared = { swap: null };
/* Lets the screen draw a frame between two heavy parts of a build. */
export const breathe = () => new Promise(r => { const c = new MessageChannel(); let done = 0; const go = () => { if (!done++) { c.port1.onmessage = r; c.port2.postMessage(0); } }; requestAnimationFrame(go); setTimeout(go, 60); });
export const getJSON = u => fetch(import.meta.env.BASE_URL + u).then(r => r.json()), getBin = u => fetch(import.meta.env.BASE_URL + u).then(r => r.arrayBuffer());
