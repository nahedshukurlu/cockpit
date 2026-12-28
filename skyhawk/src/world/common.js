/* Shared by all outside materials: aerial haze and world coordinates. The aircraft stays at the scene origin and the world moves, so nothing shakes far from the map centre. */
import * as T from 'three';
export const LAYER = 1, SEA = -28;
export const SUN = new T.Vector3(.828 * Math.cos(.834), Math.sin(.834), .56 * Math.cos(.834)).normalize();   // matches the sun in the sky image
export const U = { org: { value: new T.Vector3() }, sunDir: { value: SUN }, hazeCol: { value: new T.Color(.46, .53, .66) }, hazeSun: { value: new T.Color(.75, .68, .55) }, hazeK: { value: 1 / 21000 }, night: { value: 0 }, time: { value: 0 } };
export const HAZE = `
  uniform vec3 org, sunDir, hazeCol, hazeSun; uniform float hazeK, night, time;
  vec3 hazeColor(vec3 d){ float s = max(dot(d, sunDir), 0.); return hazeCol + hazeSun*(.18*pow(s,4.)+.3*pow(s,24.)); }
  vec3 addHaze(vec3 c, vec3 rel, vec3 cam){ float D = length(rel), y0 = max(cam.y+org.y+28.,0.)/1900., dy = rel.y/1900., f = exp(-y0)*(abs(dy)<.001 ? 1. : (1.-exp(-dy))/dy); return mix(hazeColor(rel/D), c, exp(-D*hazeK*f)); }
  float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;
export function outside(mat, key, { vert = '', vertMain = '', frag = '', color = '', rough = '', normal = '', emissive = '', uniforms = {} } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; ${vert}`).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        q = instanceMatrix*q;
      #endif
      vWp = (modelMatrix*q).xyz; } ${vertMain}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; ${HAZE} ${frag}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n ${color}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n ${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${normal}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n ${emissive}`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = addHaze(gl_FragColor.rgb, vWp-cameraPosition, cameraPosition);');
  };
  mat.customProgramCacheKey = () => key; return mat;
}
export const decal = (n, o = {}) => new T.MeshStandardMaterial({ roughness: .95, polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 6, depthWrite: false, ...o });
export const add = (parent, geo, mat, order = 0) => { const m = new T.Mesh(geo, mat); m.layers.set(LAYER); m.renderOrder = order; m.matrixAutoUpdate = false; parent.add(m); return m; };
export const place = (m, x, y, z) => { m.position.set(x, y, z); m.updateMatrix(); return m; };
const L = new T.TextureLoader();
export const wtex = async (url, srgb = true) => { const t = await L.loadAsync(import.meta.env.BASE_URL + url); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
export const tile = async (url, srgb) => { const t = await wtex(url, srgb); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
export const getJSON = u => fetch(import.meta.env.BASE_URL + u).then(r => r.json()), getBin = u => fetch(import.meta.env.BASE_URL + u).then(r => r.arrayBuffer());
