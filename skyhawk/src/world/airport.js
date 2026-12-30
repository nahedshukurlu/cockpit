/* Runways with ICAO markings and rubber deposits drawn in the shader, taxiways, aprons, roads, airfield lights, PAPI and windsocks. */
import * as T from 'three';
import { add, decal, getJSON, HAZE, LAYER, outside, place, tile, U } from './common.js';
import { heightAt } from './terrain.js';
import { inside, O, Paint } from './build.js';

export const runways = [];
const ribbon = (pts, w, out, lift = .02, step = 40) => { // flat strip along a polyline; uv.x = metres across, uv.y = metres along
  const p = []; for (let i = 0; i < pts.length; i += 2) { const x = pts[i], z = pts[i + 1]; if (p.length) { const [a, b] = p[p.length - 1], n = Math.ceil(Math.hypot(x - a, z - b) / step); for (let k = 1; k <= n; k++) p.push([a + (x - a) * k / n, b + (z - b) * k / n]); } else p.push([x, z]); }
  let s = 0, v = out.pos.length / 3; p.forEach(([x, z], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2; if (i) s += Math.hypot(x - a[0], z - a[1]); for (const q of [-1, 1]) { const X = x + nx * q, Z = z + nz * q; out.pos.push(X, heightAt(X, Z) + lift, Z); out.uv.push(q * w / 2, s); } if (i) out.idx.push(v + i * 2 - 2, v + i * 2 - 1, v + i * 2, v + i * 2 - 1, v + i * 2 + 1, v + i * 2); });
};
const mk = () => ({ pos: [], uv: [], idx: [] }), geo = o => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(o.pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(o.idx); g.computeBoundingSphere(); return g; };
export const pave = `varying vec2 vM; uniform sampler2D aT; vec3 paving(vec2 w, float D){ vec3 a = texture2D(aT,w/4.3).rgb/max(textureLod(aT,w/4.3,9.).rgb,.02); return mix(vec3(1.), clamp(a,.72,1.5), .75*exp(-D/170.))*(.86+.28*vnoise(w*.06))*(.93+.14*vnoise(w*.7)); }
  float bx(float x,float a,float b){ float f = max(fwidth(x),1e-4); return clamp((x-a)/f+.5,0.,1.)*clamp((b-x)/f+.5,0.,1.); }`;
export const vm = { vert: 'varying vec2 vM;', vertMain: 'vM = uv;' };
function runwayMaterial(r, aT) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const k = c.getContext('2d'); k.fillStyle = '#000'; k.fillRect(0, 0, 512, 256); k.fillStyle = '#fff'; k.font = '700 250px "Roboto Condensed"'; k.textAlign = 'center'; k.textBaseline = 'alphabetic'; k.fillText(r.idA, 128, 217, 215); k.fillText(r.idB, 384, 217, 215); const nT = new T.CanvasTexture(c); nT.anisotropy = 16;
  const F = v => (v || 0).toFixed(1), big = r.width > 40, n = r.width >= 60 ? 16 : r.width >= 45 ? 12 : 8;
  return outside(decal(5, { roughness: .92 }), 'runway' + r.i, { ...vm, uniforms: { aT: { value: aT }, nT: { value: nT }, dim: { value: new T.Vector2(r.width, r.len) } }, frag: pave + `uniform sampler2D nT; uniform vec2 dim; const float DA=${F(r.dispA)}, DB=${F(r.dispB)};`, color: `
    vec2 w = vWp.xz+org.xz; float D = length(vWp-cameraPosition), hw = dim.x*.5, x = vM.x, L = dim.y, y = vM.y, e = min(y-DA,L-DB-y), ax = abs(x), m = 0.; bool first = y < L*.5; float xx = first ? x : -x;
    vec3 c = vec3(.098,.099,.103)*paving(w,D); c *= 1.-.12*bx(fract(y/${big ? '7.5' : '60.'})*${big ? '7.5' : '60.'},0.,.05)*exp(-D/140.);
    float rub = (exp(-ax*ax/${big ? '46.' : '14.'})*.4+exp(-pow(ax-${big ? '4.6' : '1.8'},2.)/${big ? '5.' : '1.2'})*.45)*smoothstep(60.,${big ? '300' : '130'}.,e)*(1.-smoothstep(${big ? '520.,1050.' : '180.,330.'},e))*(.72+.5*vnoise(vec2(x*2.4,y*.02)));
    m = bx(ax,hw-1.4,hw-.5); ${`{ float s = (ax-${big ? '1.8' : '.9'})/${big ? '3.6' : '3.3'}; m = max(m, bx(fract(s)*3.6,0.,1.8)*step(0.,s)*step(s,${(n / 2).toFixed(1)})*bx(e,6.,36.)); }`}
    m = max(m, bx(ax,0.,${big ? '.45' : '.2'})*bx(fract((e-${big ? '66' : '58'}.)/50.)*50.,0.,30.)*step(${big ? '66' : '58'}.,e));
    m = max(m, bx(ax,${big ? '9.,19.' : '4.5,8.5'})*bx(e,${big ? '400.,460.' : '150.,180.'}));
    ${big ? 'm = max(m, bx(ax,9.,15.)*(bx(e,150.,172.5)+bx(e,300.,322.5)+bx(e,600.,622.5)+bx(e,750.,772.5)));' : ''}
    { vec2 q = vec2(xx/${big ? '10.8' : '8.'}+.5,(e-${big ? '46.' : '42.'})/${big ? '9.' : '7.'}); if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) m = max(m, texture2D(nT, vec2((q.x+(first?0.:1.))*.5, .12+q.y*.8)).r); }
    if(e<0.){ m = bx(ax,hw-1.4,hw-.5); m = max(m, bx(-e,0.,1.8)*step(ax,hw)); float q = mod(-e,45.); m = max(m, bx(ax,0.,.45)*bx(q,6.,30.)); m = max(m, bx(abs(ax-(q-3.)*.32),0.,.55)*bx(q,3.,13.)); }
    float wear = .62+.38*vnoise(w*1.7)*vnoise(w*.23+4.)*1.9; c = mix(c, vec3(.74,.74,.71)*paving(w,D), clamp(m,0.,1.)*clamp(wear,0.,.95)); c = mix(c, vec3(.028), clamp(rub,0.,.86)); diffuseColor.rgb = c;` });
}
const LV = `attribute vec4 aC; varying vec3 vC; varying float vA; varying vec3 vWp; uniform float ph, night; void main(){ vWp=(modelMatrix*vec4(position,1.)).xyz; vec4 q=viewMatrix*vec4(vWp,1.); gl_Position=projectionMatrix*q; float d=max(length(q.xyz),1.), s=aC.w*ph/d; vC=aC.rgb; gl_PointSize=clamp(s*mix(.9,2.4,night),mix(1.2,1.7,night)*ph/900.,42.); vA=mix(.55,1.,night)*min(1.,mix(1500.,14000.,night)/d); 
#ifdef USE_REVERSED_DEPTH_BUFFER
  gl_Position.z*=1.01;
#else
  gl_Position.z-=.00002*gl_Position.w;
#endif
 }`;
const LF = HAZE.replace('uniform vec3 org', 'uniform vec3 org') + 'varying vec3 vC; varying float vA; varying vec3 vWp; void main(){ float r=length(gl_PointCoord-.5)*2.; float g=exp(-r*r*5.)-.0067; if(g<=0.) discard; gl_FragColor=vec4(vC*g*vA*mix(1.6,3.2,night),1.); }';
export const lightU = { ...U, ph: { value: 900 } };
export function points(root, list) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(p => [p[0], p[1], p[2]]), 3)); g.setAttribute('aC', new T.Float32BufferAttribute(list.flatMap(p => [...p[3], p[4]]), 4)); g.computeBoundingSphere(); const m = new T.Points(g, new T.ShaderMaterial({ uniforms: lightU, vertexShader: LV, fragmentShader: LF, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.layers.set(LAYER); m.renderOrder = 20; root.add(m); return m; }
const box = (P, x, y, z, w, h, d, c, yaw = 0) => { const m = add(P, new T.BoxGeometry(w, h, d).rotateY(yaw), c); place(m, x, y, z); return m; };

export async function buildAirports(root) {
  const [a, roads, asphalt, concrete] = await Promise.all([getJSON('world/airports.json'), getJSON('world/roads.json'), tile('textures/asphalt_d.webp', true), tile('textures/concrete_d.webp', true)]);
  const { runways: baku, taxi: btaxi, apron: bapron } = await getJSON('world/ubbb.json'); a.taxi = a.taxi.filter(t => t.p[0] < 0); a.apron = a.apron.filter(t => t.p[0] < 0); btaxi.forEach(t => a.taxi.push({ w: t.w, p: t.p.flat(), baku: 1 }));
  a.runways = a.runways.filter(r => r.icao !== 'UBBB'); baku.slice().reverse().forEach(r => { const u = r.a[0] - r.b[0], v = r.a[1] - r.b[1], l = Math.hypot(u, v), k = r.dispB / l; a.runways.unshift({ ref: r.ref, width: r.w, surface: 'asphalt', icao: 'UBBB', dispA: r.dispB, dispB: 0, pads: r.padA, a: [r.b[0] - u * k, r.b[1] - v * k], b: r.a }); });
  a.runways.forEach((r, i) => { const [ax, az] = r.a, [bx, bz] = r.b, len = Math.hypot(bx - ax, bz - az), hdg = (Math.atan2(bx - ax, -(bz - az)) * 180 / Math.PI + 360) % 360; const [lo, hi] = r.ref.split('/'); runways.push({ i, ...r, ax, az, bx, bz, len, hdg, idA: hi, idB: lo, grass: r.surface === 'grass', dx: (bx - ax) / len, dz: (bz - az) / len }); });
  const U1 = { aT: { value: asphalt } }, U2 = { aT: { value: concrete } };
  // roads, split in 4 km squares so that hidden ones are skipped
  const cells = new Map(); for (const r of roads) { if (r[1] > 2500 && r[1] < 5250 && r[2] > 650 && r[2] < 2550) continue; const k = Math.floor(r[1] / 4096) + ',' + Math.floor(r[2] / 4096); if (!cells.has(k)) cells.set(k, mk()); ribbon(r.slice(1), r[0], cells.get(k), .12); }
  const rm = outside(decal(2), 'road', { ...vm, uniforms: U1, frag: pave, color: 'vec2 w = vWp.xz+org.xz; float D = length(vWp-cameraPosition); vec3 c = vec3(.115,.113,.11)*paving(w,D); c = mix(c, vec3(.6), bx(abs(vM.x),0.,.09)*bx(fract(vM.y/12.)*12.,0.,4.)*.8); diffuseColor.rgb = c;' }), roadMeshes = [...cells.values()].map(o => add(root, geo(o), rm, 1));
  const ap = mk(); for (const p of a.apron) { const v = []; for (let i = 0; i < p.p.length; i += 2) v.push(new T.Vector2(p.p[i], p.p[i + 1])); const b = ap.pos.length / 3; T.ShapeUtils.triangulateShape(v, []).forEach(t => { const [A, B, C] = t.map(i => v[i]), s = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 0; ap.idx.push(b + t[0], b + t[s ? 2 : 1], b + t[s ? 1 : 2]); }); v.forEach(q => { ap.pos.push(q.x, heightAt(q.x, q.y) + .02, q.y); ap.uv.push(q.x, q.y); }); }
  const am = add(root, geo(ap), outside(decal(3, { side: T.DoubleSide }), 'apron', { ...vm, uniforms: U2, frag: pave, color: 'vec2 w = vWp.xz+org.xz; float D = length(vWp-cameraPosition); vec3 c = vec3(.25,.246,.235)*paving(w,D); vec2 j = abs(fract(w/6.)-.5)*6.; c *= 1.-.45*max(bx(j.x,2.965,3.1),bx(j.y,2.965,3.1))*exp(-D/240.); c *= 1.-.35*smoothstep(.62,.85,vnoise(w*.35)*vnoise(w*.09)*2.); diffuseColor.rgb = c;' }), 2); am.receiveShadow = true;
  const tx = mk(), tl = mk(); for (const t of a.taxi) { if (t.baku) continue; ribbon(t.p, t.w, tx, .02); ribbon(t.p, .5, tl, .025); }
  add(root, geo(tx), outside(decal(4), 'taxi', { ...vm, uniforms: U1, frag: pave, color: 'vec2 w = vWp.xz+org.xz; float D = length(vWp-cameraPosition); diffuseColor.rgb = vec3(.13,.13,.131)*paving(w,D);' }), 3).receiveShadow = true;
  add(root, geo(tl), outside(decal(5), 'taxiline', { ...vm, uniforms: U1, frag: pave, color: 'diffuseColor.rgb = mix(vec3(.09), vec3(.68,.46,.05)*(.75+.4*vnoise(vWp.xz+org.xz)), bx(abs(vM.x),0.,.1));' }), 4).receiveShadow = true;
  const L = [], papis = [], concreteM = outside(new T.MeshStandardMaterial({ color: '#b9b6ac', roughness: .9 }), 'plain'), orange = outside(new T.MeshStandardMaterial({ color: '#e0531a', roughness: .7, side: T.DoubleSide }), 'plain'), white = outside(new T.MeshStandardMaterial({ color: '#e8e6df', roughness: .7, side: T.DoubleSide }), 'plain'); const socks = [];
  for (const r of runways) {
    let m; if (r.icao === 'UBBB') { const P = new Paint(), g = new T.Group(); g.position.set(O.x, 0, O.z); g.updateMatrix(); root.add(g); P.line([[r.ax, r.az], [r.bx, r.bz]], r.width); m = add(g, P.geo(), runwayMaterial(r, asphalt), 9); m.receiveShadow = true; }
    else { const o = mk(); ribbon([0, 0, r.bx - r.ax, r.bz - r.az], r.width, o, 0); for (let i = 0; i < o.pos.length; i += 3) o.pos[i + 1] = heightAt(o.pos[i] + r.ax, o.pos[i + 2] + r.az) + .015; // local origin keeps the paint steady
    if (r.grass) continue; m = place(add(root, geo(o), runwayMaterial(r, asphalt), 5), r.ax, 0, r.az); m.receiveShadow = true; }
    const P = (s, t) => { const x = r.ax + r.dx * s - r.dz * t, z = r.az + r.dz * s + r.dx * t; return [x, heightAt(x, z), z]; }, put = (s, t, c, k = .55, y = .3) => { const p = P(s, t); L.push([p[0], p[1] + y, p[2], c, k]); }, W = [1, .93, .78], big = r.width > 40;
    for (let s = 0; s <= r.len; s += 60) for (const t of [-1, 1]) put(s, t * (r.width / 2 + 1.5), W);
    for (let t = -r.width / 2; t <= r.width / 2; t += r.width / 12) { put((r.dispA || 0) - 1.5, t, [.1, 1, .35], .7); put(r.len + 1.5, t, [.1, 1, .35], .7); put(2, t, [1, .08, .04], .5); put(r.len - 2, t, [1, .08, .04], .5); }
    if (big) for (const [s0, d] of [[r.dispA || 0, -1], [r.len, 1]]) for (let k = 1; k <= 14; k++) { for (const t of k === 10 ? [-12, -9, -6, -3, 0, 3, 6, 9, 12] : [-1.5, 0, 1.5]) put(s0 + d * k * 30, t, W, .8, .5); }
    for (const e of [0, 1]) { const s = (big ? 400 : 150) + (e ? 0 : r.dispA || 0), list = []; for (let k = 0; k < 4; k++) { const t = (e ? 1 : -1) * (r.width / 2 + (big ? 15 : 10) + k * (big ? 9 : 6)), p = P(e ? r.len - s : s, t); box(root, p[0], p[1] + .45, p[2], 1.1, .5, .8, concreteM, -r.hdg * Math.PI / 180); const q = [p[0] - r.dx * (e ? -.5 : .5), p[1] + .5, p[2] - r.dz * (e ? -.5 : .5), [1, 1, 1], 1.5]; list.push([q, 3.5 - k * .333]); } papis.push({ r, e, list }); }
    const s = P(big ? 330 : 120, (r.width / 2 + 45)); place(add(root, new T.CylinderGeometry(.06, .09, 7, 12), white), s[0], s[1] + 3.5, s[2]); const g = new T.Group(); g.position.set(s[0], s[1] + 6.8, s[2]); for (let i = 0; i < 5; i++) { const c = new T.Mesh(new T.CylinderGeometry(.5 - i * .055, .445 - i * .055, .75, 20, 1, true).rotateX(-Math.PI / 2), i % 2 ? white : orange); c.position.z = .45 + i * .75; c.layers.set(LAYER); g.add(c); } root.add(g); socks.push(g);
  }
  for (const t of a.taxi) if (t.p[0] > 0) for (let i = 0; i < t.p.length - 2; i += 2) { const dx = t.p[i + 2] - t.p[i], dz = t.p[i + 3] - t.p[i + 1], l = Math.hypot(dx, dz); for (let s = t.baku ? Math.min(20, l / 2) : 30; s < l; s += t.baku ? 45 : 60) for (const q of [-1, 1]) { const x = t.p[i] + dx * s / l - dz / l * q * (t.w / 2 + 1), z = t.p[i + 1] + dz * s / l + dx / l * q * (t.w / 2 + 1); if (!runways.some(r => onStrip(r, x, z, 4)) && !(t.baku && bapron.some(q => inside(q.p, x, z)))) L.push([x, heightAt(x, z) + .25, z, [.08, .22, 1], .4]); } }
  points(root, L); const pp = points(root, papis.flatMap(p => p.list.map(q => q[0]))); const street = []; for (const r of roads) if (r[0] >= 7.4) { let left = 0; for (let i = 1; i < r.length - 2; i += 2) { const dx = r[i + 2] - r[i], dz = r[i + 3] - r[i + 1], l = Math.hypot(dx, dz); for (; left < l; left += 55) { const x = r[i] + dx * left / l, z = r[i + 1] + dz * left / l; street.push([x, heightAt(x, z) + 9, z, [1, .62, .27], 1.1]); } left -= l; } } const st = points(root, street); st.visible = false;
  return { street: st, socks, roadMeshes, update(pos, wind, night) {
    const c = pp.geometry.attributes.aC; let i = 0; for (const p of papis) for (const [q, ang] of p.list) { const d = Math.hypot(pos.x - q[0], pos.z - q[2]), a = Math.atan2(pos.y - q[1], d) * 57.3, k = Math.max(0, Math.min(1, (a - ang) * 12 + .5)), front = ((pos.x - q[0]) * p.r.dx + (pos.z - q[2]) * p.r.dz) * (p.e ? 1 : -1) > 0 ? 1 : 0; c.setXYZW(i++, front, front * (.05 + .95 * k), front * (.03 + .85 * k), 2.2); } c.needsUpdate = true;
    const w = Math.hypot(wind.x, wind.z); for (const s of socks) { s.rotation.set(Math.max(.05, 1.35 - w * .19), Math.atan2(wind.x, wind.z), 0, 'YXZ'); } } };
}
export function onStrip(r, x, z, pad = 0) { const s = (x - r.ax) * r.dx + (z - r.az) * r.dz, t = -(x - r.ax) * r.dz + (z - r.az) * r.dx; return s > -pad && s < r.len + pad && Math.abs(t) < r.width / 2 + pad; }
