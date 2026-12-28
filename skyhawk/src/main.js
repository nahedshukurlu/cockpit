import './style.css';
import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { loadAircraft, navLights } from './aircraft/aircraft.js';
import { buildYokes } from './aircraft/yoke.js';
import { buildPanel } from './cockpit/panel.js';
import { displays } from './cockpit/radios.js';
import { gauges } from './cockpit/instruments.js';
import { EYE } from './cockpit/layout.js';
import { applyCabinLight, bake, loadVolume, uniforms as cabinU } from './scene/cabinlight.js';
import { Pipeline } from './scene/post.js';
import { D, FT, KT } from './sim/aircraft-data.js';
import { Physics } from './sim/physics.js';
import { Systems, autostart } from './sim/systems.js';
import { Pilot } from './sim/pilot.js';
import { Controls } from './sim/controls.js';
import { Sound } from './sim/sound.js';
import { LAYER, SUN, U } from './world/common.js';
import { buildTerrain, heightAt, isWater } from './world/terrain.js';
import { buildAirports, lightU, onStrip, runways } from './world/airport.js';
import { buildBuildings, buildTrees, roofAt } from './world/objects.js';
import { buildSky } from './world/sky.js';

const $ = id => document.getElementById(id), B = import.meta.env.BASE_URL, q = new URLSearchParams(location.search), cl = (v, a, b) => Math.min(b, Math.max(a, v));
const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(58, 1, .03, 60), pipe = new Pipeline(renderer, scene, camera), craft = new T.Group(), world = new T.Group(); scene.add(craft, world);
const sun = new T.DirectionalLight('#fff0da', 4.6); sun.castShadow = true; sun.shadow.autoUpdate = false; sun.shadow.bias = -.00012; sun.layers.enable(LAYER); sun.target.layers.enable(LAYER); scene.add(sun, sun.target); pipe.sun = sun;
const spot = new T.SpotLight('#fff0d8', 0, 420, .24, .7, 1.6); spot.layers.set(LAYER); spot.position.set(-2.92, .45, -.2); spot.target.position.set(-1.4, -2.4, -42); craft.add(spot, spot.target);

const Q = { low: { pr: 1, samples: 2, ao: false, sh: 2048 }, medium: { pr: 1.25, samples: 4, ao: true, sh: 4096 }, high: { pr: 2, samples: 4, ao: true, sh: 8192 } };
const VIEWS = {
  pilot: { key: '0', pos: EYE, look: [-.17, .02, -.365], fov: 64, in: 1 }, panel: { key: '1', pos: [-.215, .16, .13], look: [-.2, .02, -.365], fov: 52, in: 1 }, radio: { key: '2', pos: [.02, .1, .06], look: [.075, 0, -.365], fov: 42, in: 1 },
  lower: { key: '3', pos: [-.08, .06, .16], look: [-.03, -.27, -.33], fov: 58, in: 1 }, left: { key: '4', pos: EYE, look: [-1.2, .1, -.25], fov: 66, in: 1 }, right: { key: '5', pos: EYE, look: [1, .05, -.1], fov: 66, in: 1 }, cabin: { key: '6', pos: [0, .28, -.2], look: [0, -.3, 1.1], fov: 68, in: 1 },
  ext: { key: 'c', pos: [2.4, 1.9, 13.5], look: [0, .1, 0], fov: 48 }, ext2: { key: 'v', pos: [-6.4, .5, -7.2], look: [0, -.2, .6], fov: 42 }
};
const phys = new Physics(heightAt), sys = new Systems(phys), pilot = new Pilot(phys, sys), sound = new Sound();
let view, yaw = 0, pitch = 0, zoom = 1, orbit = new T.Spherical(), camHdg = 0, night = false, controls, W = {}, paused = true, flying = false, auto = null, ready = false, dim = .7, acc = 0, eff = 0, scored = false;
const sway = new T.Vector3(), lastQ = new T.Quaternion(), v = new T.Vector3(), cg = new T.Vector3(...D.cg), wind = { base: 7, g: new T.Vector3(), t: 0 };

const man = T.DefaultLoadingManager; man.onProgress = (u, a, b) => { $('bar').style.width = a / b * 100 + '%'; };
async function start() {
  await Promise.all([document.fonts.load('700 20px Arimo'), document.fonts.load('700 20px "Roboto Condensed"'), loadVolume()]);
  const quality = q.get('q') || localStorage.getItem('skyhawk-quality') || 'medium'; $('quality').value = quality; $('loadtext').textContent = 'Abşeron yüklənir…';
  const envP = new HDRLoader().loadAsync(`${B}hdri/sky_env.hdr`), skyP = buildSky(scene); W.terrain = await buildTerrain(world); W.air = await buildAirports(world); await buildBuildings(world); W.trees = await buildTrees(world); await skyP;
  const env = await envP; env.mapping = T.EquirectangularReflectionMapping; scene.environment = new T.PMREMGenerator(renderer).fromEquirectangular(env).texture; env.dispose(); $('loadtext').textContent = 'Təyyarə yüklənir…';
  const a = await loadAircraft(craft, man), panel = buildPanel(craft), yokes = buildYokes(craft), ped = [a.pedals, a.pedals.clone()]; ped.forEach((p, i) => { p.position.set(i ? .24 : -.24, -.61, -.56); craft.add(p); });
  for (const r of [a.cabin, panel, ...yokes, a.pedals]) r.traverse(o => o.isMesh && applyCabinLight(o.material)); craft.children.filter(c => c !== a.ext && c.traverse).forEach(r => r.traverse(o => o.isMesh && applyCabinLight(o.material)));
  controls = new Controls(craft, sys, phys, a, yokes, ped, sound); controls.onDim = dimmer; W.disc = propDisc(a.ext); lamps();
  window.__s = { scene, craft, sun, camera, pipe, renderer, T, a, panel, gauges, set, light, phys, sys, pilot, controls, world, runways, begin, bake: () => bake(craft), pause: x => { paused = x; }, heightAt, roofAt, W };
  setQuality(quality); ui(); begin(+(q.get('field') || 0), q.get('start') || 'ready'); set(q.get('v') || 'pilot'); light(q.get('l') || 'day'); renderer.setAnimationLoop(frame); ready = true; $('load').classList.add('done'); if (q.has('noui')) { paused = q.has('paused'); flying = true; } else $('menu').hidden = false; document.body.dataset.ready = 1;
}
/* Blurred propeller: a disc that is densest where the blades are widest. */
function propDisc(ext) { const c = document.createElement('canvas'); c.width = c.height = 512; const k = c.getContext('2d'), im = k.createImageData(512, 512); for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const r = Math.hypot(x - 256, y - 256) / 256, i = (y * 512 + x) * 4, tip = r > .93 && r < .985, a = r > .985 ? 0 : r < .12 ? .5 : .2 * (1 - r * .62); im.data.set(tip ? [120, 118, 112, 9] : [30, 31, 33, a * 255], i); } k.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.CircleGeometry(.965, 72), new T.MeshStandardMaterial({ map: t, transparent: true, side: T.DoubleSide, depthWrite: false, roughness: .6 })); const p = ext.getObjectByName('Propeller'); m.position.copy(p.position); m.renderOrder = 7; ext.add(m); return m; }
const nightLamps = [];
function lamps() { for (const x of [-.36, -.2, -.03, .2]) { const l = new T.PointLight('#ffb46a', 0, .7, 2); l.position.set(x, .165, -.312); craft.add(l); nightLamps.push(l); } const p = new T.PointLight('#ffb46a', 0, .6, 2); p.position.set(.02, -.262, -.2); craft.add(p); nightLamps.push(p); }
function light(n) { night = n === 'night'; $('light').value = n; U.night.value = night ? 1 : 0; sun.intensity = night ? .22 : 4.6; sun.color.set(night ? '#9db4e0' : '#fff0da'); scene.environmentIntensity = night ? .012 : 1; U.hazeCol.value.set(0).setRGB(...(night ? [.0016, .0024, .0052] : [.44, .52, .65])); U.hazeSun.value.setRGB(...(night ? [0, 0, 0] : [.7, .62, .48])); pipe.outMat.uniforms.wb.value.set(...(night ? [1, 1, 1] : [1.02, 1, .97])); pipe.bloom.strength = night ? .2 : .07; pipe.bloom.threshold = night ? .7 : 2.2; W.air.street.visible = night; dimmer(dim); }
function dimmer(x) { dim = controls.dim = x; const p = craft.getObjectByName('panel172S').userData.strip; const on = sys.volts > 14; nightLamps.forEach((l, i) => l.intensity = night && on ? x * (i < 4 ? .05 : .022) : 0); displays.forEach(m => m.emissiveIntensity = sys.avn ? m.userData.glow * (night ? .12 + .5 * x : 1) : 0); if (p) p.emissiveIntensity = night && on ? x * .22 : 0; dimmer.k = on + '|' + sys.avn; }
function begin(field, mode) {
  const r = runways[field === 2 ? 2 : field], air = mode === 'air'; { const n = new Systems(phys), sw = sys.sw; Object.assign(sw, n.sw); Object.assign(sys, n, { sw, la: undefined }); } phys.fuel = [20, 20]; phys.ctl.pitch = phys.ctl.roll = phys.ctl.yaw = phys.ctl.brakeL = phys.ctl.brakeR = 0; phys.eng.rpm = 0; phys.touch = null; phys.touchArmed = false; phys.scrape = false;
  const s = air ? -5500 : r.width > 40 ? 90 : 48, x = r.ax + r.dx * s, z = r.az + r.dz * s; sys.flap = 0; phys.ctl.flap = 0;
  if (air) { const hT = heightAt(r.ax, r.az); phys.ctl.flap = sys.flap = 10; phys.place(x, z, r.hdg, 0, 78 * KT); phys.pos.y = hT + (5500 + (r.width > 40 ? 400 : 150)) * Math.tan(3 / 57.3); phys.touchArmed = true; sys.hot(); sys.sw.flaps = 1; sys.sw.throttle = .42; phys.eng.rpm = 2000; }
  else { phys.place(x, z, r.hdg); if (mode === 'ready') sys.hot(); }
  pilot.reset(); auto = null; scored = false; acc = 0; camHdg = r.hdg; wind.base = +$('wind').value; gust(1); if (view) set(view.n);
}
function gust(dt) { const k = wind.base * KT, a = 340 / 57.3, t = eff * .7, n = wind.base > 10 ? .28 : .12, agl = Math.max(0, phys.pos.y - heightAt(phys.pos.x, phys.pos.z)), f = .55 + .45 * Math.min(1, agl / 150); const g = Math.sin(t * 1.3) * .5 + Math.sin(t * 3.1 + 1) * .3 + Math.sin(t * 7.7 + 2) * .2, h = Math.sin(t * 1.9 + 4) * .5 + Math.sin(t * 4.3) * .3 + Math.sin(t * 9.1) * .2, u = Math.sin(t * 2.3 + 2) * .5 + Math.sin(t * 5.7 + 3) * .5, m = Math.min(1, agl / 30); phys.wind.set(-Math.sin(a) * k * f * (1 + g * n) + h * k * n * .6 * m, u * k * n * .45 * m, Math.cos(a) * k * f * (1 + g * n) + h * k * n * .3 * m); }

function set(n) { view = { ...VIEWS[n], n }; (view.in ? craft : scene).add(camera); zoom = 1; craft.layers.enable(LAYER); if (view.in) { const d = v.set(...view.look).sub(new T.Vector3(...view.pos)).normalize(); yaw = Math.atan2(-d.x, -d.z); pitch = Math.asin(d.y); camera.near = .03; camera.far = 60; } else { orbit.setFromVector3(v.set(...view.pos)); camera.near = .3; camera.far = 200; } sun.shadow.needsUpdate = true; const s = view.in ? 1.05 : 7.2, k = sun.shadow.camera; Object.assign(k, { left: -s, right: s, top: s, bottom: -s, near: 1, far: view.in ? 28 : 60 }); k.updateProjectionMatrix(); sun.shadow.normalBias = view.in ? .0012 : .012; sun.shadow.radius = view.in ? 2.2 : 2; }
function setQuality(n) { const p = Q[n], m = Math.min(p.sh, renderer.capabilities.maxTextureSize); pipe.samples = p.samples; pipe.ao = p.ao; sun.shadow.mapSize.set(m, m); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.needsUpdate = true; pipe.pr = p.pr; size(); }
function size() { const w = innerWidth, h = innerHeight, pr = Math.min(q.has('pr') ? +q.get('pr') : devicePixelRatio, pipe.pr); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); pipe.setSize(w, h, pr); camera.aspect = w / h; lightU.ph.value = h * pr; }
let mt; const say = (t, s = 3.5) => { $('msg').textContent = t; $('msg').classList.add('on'); clearTimeout(mt); mt = setTimeout(() => $('msg').classList.remove('on'), s * 1000); };
function menu(open, result) { paused = open; $('menu').hidden = !open; $('resume').hidden = !flying || !!phys.crashed; $('result').hidden = !result; if (result) $('result').textContent = result; if (open) { pilot.keys.clear(); $('go').textContent = flying ? 'Yenidən başla' : 'Uçuşa başla'; $('go').focus(); } else $('view').focus(); }
function ui() {
  $('go').onclick = () => { sound.start(); begin(+$('field').value, $('start').value); light($('light').value); flying = true; set('pilot'); menu(false); say($('start').value === 'cold' ? 'I düyməsi mühərriki avtomatik işə salır, və ya düymələri özünüz basın' : $('start').value === 'air' ? 'Zolaq qabaqdadır. Sürəti 65–70 düyün saxlayın, PAPI-də iki ağ və iki qırmızı işıq axtarın' : 'Shift ilə tam qaz verin, 55 düyündə S ilə burnu yüngülcə qaldırın', 8); };
  $('resume').onclick = () => { sound.start(); menu(false); }; $('quality').onchange = e => { localStorage.setItem('skyhawk-quality', e.target.value); setQuality(e.target.value); }; $('light').onchange = e => light(e.target.value); $('wind').onchange = e => wind.base = +e.target.value; $('assist').onchange = e => { pilot.assist = e.target.checked; pilot.reset(); }; $('hudon').onchange = e => $('hud').hidden = !e.target.checked; $('snd').onchange = e => sound.on = e.target.checked; addEventListener('resize', size);
  const c = $('view'); let drag = null; const at = e => view.in ? controls.pick(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, camera) : null, tip = (it, e) => { $('tip').hidden = !it; c.style.cursor = it ? 'pointer' : ''; if (it) { $('tip').innerHTML = ''; $('tip').append(it.label); const b = document.createElement('b'); b.textContent = it.text(); $('tip').append(b); $('tip').style.left = Math.min(innerWidth - $('tip').offsetWidth - 8, e.clientX + 16) + 'px'; $('tip').style.top = Math.min(innerHeight - 40, e.clientY + 18) + 'px'; } };
  c.oncontextmenu = e => e.preventDefault(); c.onpointerdown = e => { sound.start(); c.setPointerCapture(e.pointerId); const it = at(e), alt = e.button === 2; drag = { it: it && (!alt || it.click) ? it : null }; if (drag.it?.click) { auto = null; drag.it.click(alt); } tip(drag.it, e); }; c.onpointerup = c.onpointercancel = e => { drag?.it?.release?.(); drag = null; };
  c.onpointermove = e => { if (!drag) return tip(at(e), e); if (drag.it) { drag.it.move?.(-e.movementY * .006); tip(drag.it, e); return; } const k = .0024 * camera.fov / 60; if (view.in) { yaw += e.movementX * k; pitch = cl(pitch + e.movementY * k, -1.45, 1.3); } else { orbit.theta -= e.movementX * .005; orbit.phi = cl(orbit.phi - e.movementY * .005, .15, 2.4); } };
  c.addEventListener('wheel', e => { e.preventDefault(); const it = at(e); if (it?.wheel) { if (it.drag || !it.lw || e.timeStamp - it.lw > 180) { it.wheel(-Math.sign(e.deltaY)); it.lw = e.timeStamp; } tip(it, e); } else zoom = cl(zoom * Math.exp(e.deltaY * .001), .25, view.in ? 1.35 : 4); }, { passive: false });
  addEventListener('keydown', e => { if (e.target.matches?.('select,input') || e.metaKey) return; if (e.code === 'KeyP' || e.code === 'Escape') { if (flying && !(phys.crashed && !paused)) menu(!paused); return; } if (paused) return; const k = e.key.toLowerCase(); if (/^(Arrow|Page|Space)/.test(e.code) || e.ctrlKey) e.preventDefault(); pilot.keys.add(e.code); if (e.repeat) return;
    if (e.code === 'KeyF') controls.flaps(1); if (e.code === 'KeyR') controls.flaps(-1); if (e.code === 'KeyU') { $('hud').hidden = !$('hud').hidden; $('hudon').checked = !$('hud').hidden; } if (e.code === 'KeyI' && !phys.eng.running && !auto) auto = autostart(sys); if (e.code === 'KeyB' && sys.sw.park) say('Əl əyləci çəkilib. Panelin altındakı PARKING BRAKE tutacağını basın'); const n = Object.keys(VIEWS).find(n => VIEWS[n].key === k || 'Digit' + VIEWS[n].key === e.code); if (n) set(n); });
  addEventListener('keyup', e => pilot.keys.delete(e.code)); addEventListener('blur', () => pilot.keys.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden && flying && !paused && !q.has('noui')) menu(true); }); addEventListener('beforeunload', e => { if (pilot.has('ControlLeft', 'ControlRight')) e.preventDefault(); });
}
function gamepad() { const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return pilot.pad = null; const d = x => Math.abs(x) < .08 ? 0 : (x - Math.sign(x) * .08) / .92, b = i => g.buttons[i]?.value || 0; pilot.pad = { x: d(g.axes[0] || 0), y: d(g.axes[1] || 0), r: d(g.axes[2] || 0), up: b(7), down: b(6), b: b(0) }; }
const WHY = { hard: 'Toxunma çox sərt oldu və şassi qırıldı.', terrain: 'Təyyarə yerə dəydi.', building: 'Təyyarə binaya dəydi.', water: 'Təyyarə suya düşdü.', overspeed: 'Yol verilən sürət (163 düyün) xeyli aşıldı və konstruksiya dağıldı.' };
function simulate(dt) {
  acc = Math.min(acc + dt, .1); const h = 1 / 240; while (acc >= h) { acc -= h; eff += h; gust(h); if (auto && auto.step(h)) auto = null; pilot.step(h); sys.step(h); const g = phys.g; phys.step(h); sway.x += (cl(-phys.beta * .06, -.02, .02) - sway.x) * h * 5; sway.y += (cl((1 - phys.g) * .014, -.022, .016) - sway.y) * h * 7; if (phys.crashed) break; }
  if (auto?.text && auto.text !== simulate.t) say(simulate.t = auto.text, 2.5); if (!phys.crashed && phys.pos.y < 400) { const top = roofAt(phys.pos.x, phys.pos.z); if (top !== null && phys.pos.y - .9 < top) phys.crashed = 'building'; if (phys.onGround && isWater(phys.pos.x, phys.pos.z)) phys.crashed = 'water'; }
  if (phys.touch) { const t = phys.touch; phys.touch = null; if (!phys.crashed) { const on = runways.find(r => onStrip(r, t.x, t.z, 2)), f = Math.round(t.vs); sound.hit(500, .22, .5); say(`Toxunma: ${f} fut/dəq, ${Math.round(t.kias)} düyün. ${f < 120 ? 'Çox yumşaq' : f < 250 ? 'Yaxşı' : f < 450 ? 'Sərt' : 'Çox sərt'}${on ? '' : ', zolaqdan kənarda'}`, 7); } }
  if (phys.crashed && !scored) { scored = true; sound.hit(220, .9, .9); const w = WHY[phys.crashed]; setTimeout(() => scored && menu(true, w + ' Yenidən cəhd edin.'), 1400); }
}
let last = 0, fps = 0, slow = 0;
function frame(t) {
  const dt = cl((t - last) / 1000, .001, .1); fps += (1000 / Math.max(1, t - last) - fps) * .05; last = t; window.__fps = fps; gamepad(); if (!paused) simulate(dt); U.time.value = eff; controls.update(dt, eff); sound.update(phys, sys, view.in, paused); const b0 = (sys.volts > 14) + '|' + sys.avn; if (b0 !== dimmer.k) dimmer(dim);
  // the aircraft stays at the origin; the ground moves
  craft.quaternion.copy(phys.q); craft.position.copy(cg).applyQuaternion(phys.q).negate(); v.copy(phys.pos).addScaledVector(phys.vel, paused ? 0 : acc); world.position.copy(v).negate(); U.org.value.copy(v); const spinning = phys.eng.rpm > 260; W.disc.visible = spinning; if (controls.prop) controls.prop.visible = !spinning; const blink = eff % 1.2, sw = sys.sw, p = sys.on; navLights.forEach(m => { const n = m.name, k = n === 'Beacon' ? sw.bcn && blink < .22 : n === 'lightlanding' ? sw.land : n === 'lighttaxi' ? sw.taxi : sw.nav; m.emissiveIntensity = p && k ? (night ? 9 : 3) : 0; }); spot.intensity = p && (sw.land || sw.taxi) ? (night ? 12000 : 0) * (sw.land ? 1 : .4) : 0;
  const f = view.fov; camera.fov += (cl(f * zoom, 10, 90) - camera.fov) * Math.min(1, dt * 14);
  if (view.in) { const vib = phys.eng.rpm > 200 ? (phys.eng.rpm < 900 ? 1.5 : 1) * .00016 : 0, r = phys.onGround ? Math.min(1, phys.vel.length() / 25) * .0011 : 0, n = k => Math.sin(eff * 83 + k) * vib + (Math.sin(eff * 41 + k * 3) + Math.sin(eff * 67 + k)) * r * .5; camera.position.set(view.pos[0] + sway.x + n(1) * .5, view.pos[1] + sway.y + n(2), view.pos[2]); camera.rotation.set(pitch, yaw, 0, 'YXZ'); }
  else { let d = phys.heading - camHdg; d = ((d + 540) % 360) - 180; camHdg += d * Math.min(1, dt * 2); const o = v.setFromSpherical({ radius: orbit.radius * zoom, phi: orbit.phi, theta: orbit.theta }).applyAxisAngle(new T.Vector3(0, 1, 0), -camHdg / 57.3), g = heightAt(phys.pos.x + o.x, phys.pos.z + o.z) + .4 - phys.pos.y; if (o.y < g) o.y = g; camera.position.copy(o); camera.up.set(0, 1, 0); camera.lookAt(0, .2, 0); }
  if (lastQ.angleTo(phys.q) > .0012 || !view.in) { lastQ.copy(phys.q); sun.target.position.copy(view.in ? new T.Vector3(0, -.05, -.05).applyMatrix4(craft.matrixWorld) : new T.Vector3(0, -.4, 0)); sun.position.copy(sun.target.position).addScaledVector(SUN, 14); sun.target.updateMatrixWorld(); sun.shadow.needsUpdate = true; }
  if ((slow += dt) > .4) { slow = 0; W.terrain.update(phys.pos.x, phys.pos.z); W.trees.update(phys.pos.x, phys.pos.z); if (!$('hud').hidden) hud(); } W.air.update(phys.pos, phys.wind, night);
  scene.updateMatrixWorld(); cabinU.viewToAc.value.copy(craft.matrixWorld).invert().multiply(camera.matrixWorld); const ex = night ? 1.5 : view.in ? 1.55 : 1.05; pipe.exposure += (ex - pipe.exposure) * .12; renderer.info.reset(); pipe.render(view.in);
}
function hud() { const p = phys; $('hud').textContent = `Sürət      ${String(Math.round(p.kias)).padStart(4)} düyün\nHündürlük  ${String(Math.round(p.pos.y / FT)).padStart(4)} fut\nYerdən     ${String(Math.max(0, Math.round((p.pos.y - 1.1 - heightAt(p.pos.x, p.pos.z)) / FT))).padStart(4)} fut\nŞaquli     ${String(Math.round(sys.vsi / 10) * 10).padStart(4)} fut/dəq\nİstiqamət  ${String(Math.round((p.heading + 353) % 360)).padStart(3, '0')}°\nQaz        ${String(Math.round(sys.sw.throttle * 100)).padStart(4)} %\nFlaplar    ${String(Math.round(p.ctl.flap)).padStart(4)}°`; }
start().catch(e => { console.error(e); $('loadtext').textContent = 'Yükləmə xətası: ' + e.message; });
