/* Steadiness test. Runs in the page: const m = await import('/test/browser/steady.js'); await m.parked(); await m.motion('taxi','pilot').
   Frames are driven by hand with uneven frame times, as on a real screen, and measured one by one. */
const S = window.__s, { T } = S, D = 57.29578, wait = ms => new Promise(r => setTimeout(r, ms));
let clock = 0, seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
export const hold = () => { S.renderer.setAnimationLoop(null); clock = performance.now(); }, release = () => S.renderer.setAnimationLoop(S.frame);
export const step = (ms = 16.667) => { clock += ms; S.frame(clock); };
const uneven = () => { const r = rnd(); return r < .08 ? 33.3 : r < .3 ? 8.3 + rnd() * 5 : 15.2 + rnd() * 3; };
const gl = S.renderer.getContext(); let W, H;
const grab = () => { W = gl.drawingBufferWidth; H = gl.drawingBufferHeight; const b = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
const diff = (a, b, tol = 0) => { let n = 0, mx = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > tol) n++; if (d > mx) mx = d; } return [n / (a.length / 4), mx]; };
/* Aircraft at the stand or on the runway: share of pixels that change from frame to frame. */
export async function still(view = 'pilot', frames = 60, warm = 420) {
  S.set(view); for (let i = 0; i < warm; i++) step(uneven()); let p = grab(), n = 0, any = 0, mx = 0; for (let i = 0; i < frames; i++) { step(uneven()); const c = grab(), [a, m] = diff(p, c, 0), [b] = diff(p, c, 6); any = Math.max(any, a); n = Math.max(n, b); mx = Math.max(mx, m); p = c; if (i % 10 === 9) await wait(0); }
  return { any: +(any * 100).toFixed(3), over6: +(n * 1e6).toFixed(1), max: mx };
}
/* Turn parts off one at a time. */
export async function ablate(view = 'pilot') {
  const { pipe, sun, scene, dbg } = S, out = {}, run = async (name, on, off) => { on(); out[name] = await still(view, 30, 60); off(); }, st = pipe.bloom.strength, env = scene.environmentIntensity, g = pipe.grain, ao = pipe.ao;
  await run('hamısı açıq', () => {}, () => {});
  await run('kölgə yox', () => { sun.castShadow = false; }, () => { sun.castShadow = true; sun.shadow.needsUpdate = true; }); await run('AO yox', () => { pipe.ao = false; }, () => { pipe.ao = ao; }); await run('bloom yox', () => { pipe.bloom.strength = 0; }, () => { pipe.bloom.strength = st; });
  await run('əks yox', () => { scene.environmentIntensity = 0; }, () => { scene.environmentIntensity = env; }); await run('kamera titrəməsi yox', () => { S.shake = 0; }, () => { S.shake = 0; }); await run('külək yox', () => { dbg.gust = 0; }, () => { dbg.gust = 1; }); await run('dənəvərlik yox', () => { pipe.grain = 0; }, () => { pipe.grain = g; });
  await run('dənəvərlik və külək yox', () => { pipe.grain = 0; dbg.gust = 0; }, () => { pipe.grain = g; dbg.gust = 1; }); await run('dənəvərlik, külək və titrəmə yox', () => { pipe.grain = 0; dbg.gust = S.shake = 0; }, () => { pipe.grain = g; dbg.gust = S.shake = 1; });
  return out;
}
const K = (...k) => { S.pilot.keys.clear(); k.forEach(x => S.pilot.keys.add(x)); };
/* Flight phases, flown with the same key set a player uses. warp: simulated seconds per screen second. */
const PHASE = {
  parked: { init: () => { S.begin(2, 'ready'); S.sys.sw.park = 1; }, fly: () => K() },
  taxi: { init: () => { S.begin(0, 'ready'); S.sys.sw.park = 0; }, fly: () => { const v = S.phys.vel.length(), t = S.sys.time; S.sys.sw.thr = v < 8 ? [9, 9] : [0, 0]; K(...(v > 9 ? ['KeyB'] : []), ...(t % 14 < 3 ? ['KeyD'] : t % 14 > 7 && t % 14 < 10 ? ['KeyA'] : [])); } },
  takeoff: { init: () => { S.begin(0, 'ready'); S.sys.sw.park = 0; }, fly: () => { const p = S.phys; S.sys.sw.thr = [45, 45]; K(...(p.kias > 140 && p.pitch < 12 ? ['KeyS'] : [])); } },
  turn: { init: () => { S.begin(0, 'air'); S.phys.pos.y += 400; S.phys.vel.multiplyScalar(1.15); S.sys.sw.thr = [25, 25]; S.sys.fcu.spd = 170; }, fly: () => { const t = S.sys.time % 30, b = S.phys.bank; K(...(t < 13 && b < 25 ? ['KeyD'] : t >= 13 && t < 28 && b > -25 ? ['KeyA'] : [])); } },
  cruise: { warp: 16, init: () => { S.begin(0, 'air'); S.phys.pos.y += 1200; S.phys.vel.multiplyScalar(1.6); S.sys.sw.gear = S.sys.sw.flaps = 0; S.sys.fcu.alt = 5000; S.sys.fcu.spd = 230; S.ap.press(); for (let i = 0; i < 900; i++) S.simulate(1 / 60); }, fly: () => K() },
  landing: { init: () => { S.begin(0, 'air'); const r = S.runways[0], p = S.phys; p.pos.x += r.dx * 4200; p.pos.z += r.dz * 4200; p.pos.y = S.heightAt(r.ax, r.az) + (1300 + 300) * Math.tan(3 / 57.3); }, fly: () => {   // glide path 3 degrees, then a flare
      const p = S.phys, agl = p.pos.y - S.heightAt(p.pos.x, p.pos.z) - 1.3, want = agl > 7 ? -Math.max(1.5, p.vel.length() * .052) : -.35 - agl * .16, aim = Math.max(-5, Math.min(7, (agl > 7 ? 2.6 : 4) + (want - p.vel.y) * .7)), e = aim - p.pitch - p.w.x * 57 * .35;
      if (p.onGround) { S.sys.sw.thr = [0, 0]; return K('KeyB'); } S.sys.sw.thr = agl < 7 ? [0, 0] : [25, 25]; K(...(e > .7 ? ['KeyS'] : e < -.7 ? ['KeyW'] : []), ...(p.bank > 3 ? ['KeyA'] : p.bank < -3 ? ['KeyD'] : [])); } }
};
/* Second difference that allows for uneven frame times: how far a sample sits from the straight line through its neighbours. */
const accel = (a, b, c, h1, h2) => { const k = h1 / (h1 + h2); return a.clone().lerp(c, k).sub(b).multiplyScalar(2 / (h1 * h2)); };
/* Shake is acceleration that turns round from one frame to the next; smooth manoeuvres keep their direction. Result: size on a 16.7 ms frame. */
const shakeOf = (p, q) => p && p.dot(q) < 0 ? Math.min(p.length(), q.length()) * 139 : 0;
export async function motion(name, view, seconds = 60) {
  const ph = PHASE[name]; hold(); ph.init(); S.dbg.warp = ph.warp || 1; S.set(view); for (let i = 0; i < 40; i++) { ph.fly(); step(); }
  const e = [], q = [], h = [], c = S.camera, eye = new T.Vector3(), qq = new T.Quaternion(), sunD = new T.Vector3(), sun0 = S.sun.position.clone().sub(S.sun.target.position).normalize(); let max = { eye: 0, rot: 0, sun: 0, stale: 0, sway: 0, expo: 0, snap: 0 }, ex = S.pipe.exposure, shQ = S.craft.quaternion.clone(), lastBody = null; const list = [], body = [];
  const r0 = S.pipe.render; S.pipe.render = function (x) { if (S.sun.shadow.needsUpdate) shQ.copy(S.craft.quaternion); return r0.call(this, x); };
  const pxPerRad = innerHeight / (c.fov / D), N = Math.round(seconds * 60); let crashed = null;
  for (let i = 0; i < N; i++) {
    ph.fly(); const dt = uneven(); step(dt); c.updateMatrixWorld(); eye.setFromMatrixPosition(c.matrixWorld).add(S.U.org.value); qq.setFromRotationMatrix(new T.Matrix4().extractRotation(c.matrixWorld)); e.push(eye.clone()); q.push(new T.Vector3(0, 0, -1).applyQuaternion(qq)); body.push(S.U.org.value.clone()); h.push(dt); if (e.length > 3) { e.shift(); q.shift(); h.shift(); body.shift(); }
    if (e.length === 3 && i > 5) { const A = [e, q, body].map(m => accel(m[0], m[1], m[2], h[1], h[2])); list.push([shakeOf(lastBody?.[0], A[0]) * 1000, shakeOf(lastBody?.[1], A[1]) * pxPerRad, shakeOf(lastBody?.[2], A[2]) * 1000]); lastBody = A; }
    sunD.copy(S.sun.position).sub(S.sun.target.position).normalize(); max.sun = Math.max(max.sun, sunD.distanceTo(sun0) * D); max.stale = Math.max(max.stale, shQ.angleTo(S.craft.quaternion) * D); max.expo = Math.max(max.expo, Math.abs(S.pipe.exposure - ex)); ex = S.pipe.exposure; if (S.phys.crashed) { crashed = S.phys.crashed; break; } if (i % 60 === 59) await wait(0);
  }
  S.pipe.render = r0; K(); S.dbg.warp = 1; const p95 = k => list.map(a => a[k]).sort((a, b) => a - b), f = (a, x) => +a[Math.min(a.length - 1, Math.floor(a.length * x))].toFixed(3), a = p95(0), b = p95(1), o = p95(2);
  return { name, view, frames: list.length, eyeMm: [f(a, .5), f(a, .99), f(a, 1)], bodyMm: [f(o, .5), f(o, .99), f(o, 1)], rotPx: [f(b, .5), f(b, .99), f(b, 1)], sunDeg: +max.sun.toFixed(5), shadowStaleDeg: +max.stale.toFixed(4), expoStep: +max.expo.toFixed(4), crashed, end: [Math.round(S.phys.pos.y), Math.round(S.phys.kias)] };
}
/* Flickering surfaces: the aircraft creeps forward 4 mm per frame, so any pixel that jumps is two faces fighting or a detail thinner than a pixel. */
export async function surfaces(n = 12, only) {
  const out = {}, P = S.phys, keep = S.dbg.gust, spots = { 'yaxınlaşma 3 km': [-3000, 160], 'yaxınlaşma 1 km': [-1000, 55], 'zolaq başı': [90, 4], 'zolaq üstü 300 m': [1500, 300], 'uzaqdan 8 km': [-8000, 600] }; S.pause(true); S.set('pilot'); S.begin(0, 'ready'); const r = S.runways[0];
  for (const [k, [s, h]] of Object.entries(spots).filter((_, i) => only === undefined || i === only)) { let prev, mx = 0, bad = 0; const hot = []; for (let i = 0; i < n; i++) { const u = s + i * .004; P.pos.set(r.ax + r.dx * u, S.heightAt(r.ax, r.az) + h, r.az + r.dz * u); P.q.setFromAxisAngle(new T.Vector3(0, 1, 0), -r.hdg / D); if (h > 20) P.q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -.06)); S.R.a.copy(P.pos); S.R.qa.copy(P.q); if (!i) for (let j = 0; j < 40; j++) step(); step(); const c = grab(); if (prev) { const [, m] = diff(prev, c), [b] = diff(prev, c, 40); mx = Math.max(mx, m); bad = Math.max(bad, b); if (hot.length < 14) for (let k = 0; k < c.length && hot.length < 14; k += 4) if (Math.abs(c[k] - prev[k]) > 40) hot.push([(k / 4 % W) / W * 1568 | 0, 1568 * H / W - ((k / 4 / W | 0) / W * 1568) | 0]); } prev = c; } out[k] = [+(bad * 1e6).toFixed(1), mx, hot]; await wait(0); }
  S.pause(false); S.begin(2, 'ready'); return out;
}
/* Everything, 60 simulated seconds per phase and view. Results collect in window.__steady. */
export async function all(seconds = 60) {
  const o = window.__steady = { motion: [], done: false }; hold(); S.begin(2, 'ready'); S.sys.sw.park = 1; o.pilot = await still('pilot'); o.ext = await still('ext'); S.begin(2, 'cold'); o.coldPilot = await still('pilot'); o.coldExt = await still('ext'); S.begin(2, 'ready'); o.surf = await surfaces();
  for (const n of Object.keys(PHASE)) for (const v of ['pilot', 'ext']) o.motion.push(await motion(n, v, seconds)); o.motion.push(await motion('takeoff', 'aerial', 20)); S.begin(2, 'ready'); o.done = true; release();
}
/* Flies a phase without drawing it, to check the test pilot itself. */
export function dry(name, secs = 60) { const ph = PHASE[name], o = []; ph.init(); for (let i = 0; i < secs * 60; i++) { ph.fly(); S.simulate(1 / 60); const p = S.phys; if (i % 60 === 0 || p.crashed) o.push([i / 60 | 0, +(p.pos.y - S.heightAt(p.pos.x, p.pos.z)).toFixed(1), Math.round(p.kias), +p.vel.y.toFixed(1), +p.pitch.toFixed(1), p.onGround ? 1 : 0].join('/')); if (p.crashed) { o.push(p.crashed); break; } } return o; }
/* When does the parked picture stop changing after a restart? Share of changed pixels per half second. */
export async function settle(view = 'pilot', secs = 8) { S.begin(2, 'ready'); S.sys.sw.park = 1; S.set(view); const o = []; let p; for (let i = 0; i < secs * 60; i++) { step(); if (i % 30 > 27) { const c = grab(); if (i % 30 === 29) o.push(+(diff(p, c, 2)[0] * 100).toFixed(3)); p = c; } } return o; }
