/* Airfield lights of Sabiha Gokcen after AIP AD 2.14-2.16: approach, threshold, end, edge, centre line, touchdown zone, stopway, PAPI, taxiways, stop bars, guard lights. One-way lamps are dark from behind. */
import * as T from 'three';
import { HAZE, LAYER } from '../world/common.js';
import { lightU } from '../world/airport.js';
import { Solid } from '../world/build.js';
import { xz } from './frame.js';
import { near } from './ground.js';
import { height } from './relief.js';
const W = [1, .93, .78], G = [.08, 1, .32], RD = [1, .06, .03], Y = [1, .7, .06], B = [.06, .2, 1];
/* aD: direction the lamp shines to (x, z), kind (-1 both ways, 0 steady, 1 running flash, 2 and 3 a pair that alternates), phase */
const VS = `attribute vec4 aC, aD; varying vec3 vC; varying float vA; varying vec3 vWp; uniform float ph, night, time; void main(){ vWp=(modelMatrix*vec4(position,1.)).xyz; vec4 q=viewMatrix*vec4(vWp,1.); gl_Position=projectionMatrix*q; float d=max(length(q.xyz),1.), s=aC.w*ph/d; vec2 v=normalize(cameraPosition.xz-vWp.xz); float k = dot(aD.xy,aD.xy)<.1 ? 1. : aD.z<-.5 ? smoothstep(.75,.97,abs(dot(v,aD.xy))) : smoothstep(.02,.3,dot(v,aD.xy)); if(aD.z>.5&&aD.z<1.5) k *= step(fract(time*2.-aD.w),.07)*2.; else if(aD.z>1.5) k *= smoothstep(-.2,.4,sin(time*5.+(aD.z>2.5?3.14159:0.)));
  vC=aC.rgb; gl_PointSize=k<.01?0.:clamp(s*mix(.9,2.4,night),mix(1.2,1.7,night)*ph/900.,42.); vA=k*mix(.6,1.,night)*pow(min(1.,mix(1800.,4000.,night)/d),mix(1.,1.4,night)); 
#ifdef USE_REVERSED_DEPTH_BUFFER
  gl_Position.z*=1.01;
#else
  gl_Position.z-=.00002*gl_Position.w;
#endif
 }`;
const FS = HAZE + 'varying vec3 vC; varying float vA; varying vec3 vWp; void main(){ float r=length(gl_PointCoord-.5)*2.; float g=exp(-r*r*5.)-.0067; if(g<=0.||vA<.004) discard; gl_FragColor=vec4(vC*g*vA*mix(1.6,3.2,night),1.); }';
function cloud(root, list) { const g = new T.BufferGeometry(), F = T.Float32BufferAttribute; g.setAttribute('position', new F(list.flatMap(p => p[0]), 3)); g.setAttribute('aC', new F(list.flatMap(p => [...p[1], p[2]]), 4)); g.setAttribute('aD', new F(list.flatMap(p => p[3] || [0, 0, 0, 0]), 4)); g.computeBoundingSphere(); const m = new T.Points(g, new T.ShaderMaterial({ uniforms: lightU, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.layers.set(LAYER); m.renderOrder = 20; root.add(m); return m; }
const GP = { '06L': [405334.1, 291746.9], '24R': [405407.3, 291921.3], '06R': [405306.5, 291823.9], '24L': [405347.5, 292015.3] }, dms = v => Math.floor(v / 1e4) + Math.floor(v % 1e4 / 100) / 60 + v % 100 / 3600;
export const TALL = [];
export function buildLights(root, D, A) {
  const list = [], put = (x, z, c, k, y = .3, dir) => list.push([[x, height(x, z) + y, z], c, k, dir]), S = new Solid(), papis = [], out = { count: 0 };
  A.R.forEach((r, ri) => { const L = r.L, hw = r.w / 2, f = [r.dx, r.dz, 0, 0], b = [-r.dx, -r.dz, 0, 0], P = (s, t, c, k, dir, y = .12) => put(...r.at(s, t), c, k, y, dir);
    for (let s = 0; s <= L + 1; s += L / Math.round(L / 60)) for (const t of [-hw - 1.5, hw + 1.5]) { P(s, t, s > L - 600 ? Y : W, .6, b, .35); P(s, t, s < 600 ? Y : W, .6, f, .35); }   // yellow for the last 600 m of each landing direction
    for (let s = 15; s < L; s += 15) { const n = Math.round(s / 15), col = left => left < 300 ? RD : left < 900 && n % 2 ? RD : W; P(s, .5, col(L - s), .42, b); P(s, .5, col(s), .42, f); }
    for (let t = -hw; t <= hw + .1; t += 3) { P(-1.5, t, G, .7, b, .3); P(L + 1.5, t, G, .7, f, .3); } for (let t = -hw; t <= hw + .1; t += r.w / 10) { P(1.5, t, RD, .6, f); P(L - 1.5, t, RD, .6, b); }
    for (const e of [0, 1]) if (!(ri === 0 && e)) for (let s = 30; s <= 900; s += 30) for (const q of [-1, 1]) for (const o of [9, 10.5, 12]) P(e ? L - s : s, q * o, W, .42, e ? f : b);
    if (r.stopway) for (const e of [0, 1]) for (let s = 15; s <= 60; s += 15) for (const t of [-30, 30]) P(e ? L + s : -s, t, RD, .5, e ? b : f, .3);
    for (const e of [0, 1]) for (const t of [-hw - 11, hw + 11]) { const p = r.at(e ? L : 0, t); list.push([[p[0], height(...p) + .6, p[1]], [1, 1, 1], 1.5, [...(e ? f : b).slice(0, 2), 1, 0]]); }   // threshold identification lights
    // approach lights: a level plane from the threshold, carried by masts where the ground falls away
    for (const e of [0, 1]) { const len = r.als[e], simple = ri === 0 && e === 1, dir = e ? f : b, s0 = e ? L : 0, sg = e ? 1 : -1, y0 = height(...r.at(s0, 0)) + .4, lamp = (d, t, c, k, flash) => { const [x, z] = r.at(s0 + sg * d, t), g = height(x, z), y = Math.max(g + .35, y0 + Math.max(0, d - 300) * .004); list.push([[x, y, z], c, k, flash ? [dir[0], dir[1], 1, 1 - d / 900] : dir]); return [x, z, g, y]; }, mast = (d, t0, t1) => { const [x, z] = r.at(s0 + sg * d, 0), g = height(x, z), y = Math.max(g + .35, y0 + Math.max(0, d - 300) * .004), yaw = Math.atan2(-r.dz, r.dx) + Math.PI / 2; if (y - g < 1) return; S.box(t1 - t0, .12, .2, x, y - .12, z, '#c8702a', yaw); for (const t of t1 - t0 > 8 ? [t0 * .8, 0, t1 * .8] : [0]) { const [X, Z] = r.at(s0 + sg * d, t), G0 = height(X, Z); S.cyl(.16, .1, y - G0 - .1, X, G0, Z, '#c8702a', 6); } };
      for (let d = 30; d <= len; d += 30) { for (const t of [-1.6, -.8, 0, .8, 1.6]) lamp(d, t, W, .75); if (!simple && d <= 270) for (const q of [-1, 1]) for (const o of [9, 10.5, 12]) lamp(d, q * o, RD, .7); const bars = simple ? [300] : [150, 300]; if (bars.includes(d)) for (let t = 4.5; t <= 15.1; t += 1.5) for (const q of [-1, 1]) lamp(d, q * t, W, .75); if (!simple && d > 300) lamp(d, 0, [1, 1, 1], 1.7, true); mast(d, bars.includes(d) ? -15 : -2.4, bars.includes(d) ? 15 : 2.4); } }
    // PAPI beside the glide path antenna, four units on the left
    for (const e of [0, 1]) { const g = GP[e ? r.idB : r.idA], [s] = r.st(...xz(dms(g[0]), dms(g[1]))), dir = e ? 1 : -1, q = []; for (let k = 0; k < 4; k++) { const t = dir * (hw + 15 + 9 * k), [x, z] = r.at(s, t), y = height(x, z); S.box(1.1, .45, .8, x, y + .55, z, '#d8782a', Math.atan2(r.dx, r.dz)); for (const o of [-.4, .4]) S.box(.08, .4, .08, x + o * r.dz, y + .2, z - o * r.dx, '#999'); q.push([[x - r.dx * (e ? -.5 : .5), y + .6, z - r.dz * (e ? -.5 : .5)], r.papi[e] + .5 - k / 3]); } papis.push({ r, e, q }); } });
  // taxiways
  const dark = new Set(['D1', 'C5', 'K']), T0 = D.taxi.filter(t => t.w), clear = (x, z, me) => !A.onRunway(x, z, 3) && !A.onApron(x, z) && !T0.some(t => t !== me && near(t.p, x, z).d < t.w / 2 - 1); for (const t of T0) { let l1 = 6, l2 = 10; for (let i = 1; i < t.p.length; i++) { const [a, b] = t.p[i - 1], dx = t.p[i][0] - a, dz = t.p[i][1] - b, L = Math.hypot(dx, dz) || 1, step = L > 60 ? 45 : 20; for (; l1 < L; l1 += L > 60 ? 30 : 15) if (!dark.has(t.ref) && !A.onRunway(a + dx * l1 / L, b + dz * l1 / L)) put(a + dx * l1 / L, b + dz * l1 / L, G, .28, .08, [dx / L, dz / L, -1, 0]); l1 -= L; for (; l2 < L; l2 += step) for (const q of [-1, 1]) { const x = a + dx * l2 / L - dz / L * q * (t.w / 2 + 1.5), z = b + dz * l2 / L + dx / L * q * (t.w / 2 + 1.5); if (clear(x, z, t)) put(x, z, B, .4, .35); } l2 -= L; } }
  const bars = new Set('A A1 A2 A3 A10 A11 C C5 C6 C11 E G H J K K1 K2 L1 L2 M1 M2 U'.split(' ')), guard = new Set('A1 A2 A3 A4 A5 A6 A7 A8 A9 A10 A11 C5 C6 C11 E G H J K U'.split(' '));
  for (const h of A.holds) if (h.r) { const ux = -h.dz, uz = h.dx, back = [-h.dx, -h.dz, 0, 0]; if (bars.has(h.ref)) for (let o = -h.w / 2 + 1.5; o < h.w / 2; o += 3) put(h.x + ux * o, h.z + uz * o, RD, .5, .08, back); if (guard.has(h.ref) && !h.cat) for (const q of [-1, 1]) for (const [i, o] of [[2, -.22], [3, .22]]) put(h.x + ux * (q * (h.w / 2 + 4) + o), h.z + uz * (q * (h.w / 2 + 4) + o), Y, .9, .75, [-h.dx, -h.dz, i, 0]); }
  // antennas at their AIP positions; the shapes are the usual ones
  for (const [n, [la, lo]] of Object.entries(GP)) { const [x, z] = xz(dms(la), dms(lo)), y = height(x, z); S.box(3, 2.6, 2.4, x + 4, y + 1.3, z, '#e8e6df'); for (let i = 0; i < 6; i++) S.box(.7, 2.4, .7, x, y + 1.3 + i * 2.5, z, i % 2 ? '#f2f0ea' : '#c8361c'); for (const h of [4.5, 9, 13.5]) S.box(2.2, .5, .5, x, y + h, z, '#ddd'); list.push([[x, y + 15.8, z], RD, 1.2]); }
  for (const [la, lo, i] of [[405421.5, 291945.7, 0], [405328.7, 291722.5, 0], [405400, 292037.5, 1], [405301, 291757.2, 1]]) { const [x, z] = xz(dms(la), dms(lo)), y = height(x, z), r = A.R[i], yaw = Math.atan2(-r.dz, r.dx) + Math.PI / 2; for (let k = -10; k <= 10; k++) S.box(.35, 2.4, 1.6, x - r.dz * k * 2.2, y + 1.4, z + r.dx * k * 2.2, '#d9641e', yaw); }
  for (const [la, lo] of [[405426.7, 291958], [405405.7, 292037]]) { const [x, z] = xz(dms(la), dms(lo)), y = height(x, z); S.cyl(6, 6, 3, x, y, z, '#e6e4dd', 24); S.cyl(1.2, .2, 3, x, y + 3, z, '#f2f0ea', 12); }
  const m = cloud(root, list), pp = cloud(root, papis.flatMap(p => p.q.map(([q]) => [q, [1, 1, 1], 2.2]))); out.count = list.length;
  out.solid = S; out.add = l => { const c = cloud(root, l); return c; }; out.update = pos => { const c = pp.geometry.attributes.aC; let i = 0; for (const p of papis) for (const [q, ang] of p.q) { const d = Math.hypot(pos.x - q[0], pos.z - q[2]), a = Math.atan2(pos.y - q[1], d) * 57.29578, k = Math.max(0, Math.min(1, (a - ang) * 12 + .5)), on = ((pos.x - q[0]) * p.r.dx + (pos.z - q[2]) * p.r.dz) * (p.e ? 1 : -1) > 0 ? 1 : 0; c.setXYZW(i++, on, on * (.05 + .95 * k), on * (.03 + .85 * k), 2.2); } c.needsUpdate = true; }; out.papis = papis; return out;
}
