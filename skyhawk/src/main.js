import './style.css';
import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { Airliner, GROUND, MAIN } from './aircraft/a320/index.js';
import { Cockpit, VIEWS as INSIDE } from './cockpit/index.js';
import { bake, loadVolume, uniforms as cabinU } from './scene/cabinlight.js';
import { Pipeline } from './scene/post.js';
import { magnetic, setVar, VAR } from './cockpit/displays.js';
import { D, FT, KT } from './sim/aircraft-data.js';
import { Physics } from './sim/physics.js';
import { FLAP, Systems, autostart } from './sim/systems.js';
import { guide, Pushback } from './sim/pushback.js';
import { boxOf, clearance, route } from './sim/clearance.js';
import { PushLine } from './world/pushline.js';
import { Pilot } from './sim/pilot.js';
import { Sound } from './sim/sound.js';
import { Autopilot } from './sim/autopilot.js';
import { Mission } from './nav/route.js';
import { Panel } from './nav/panel.js';
import { turn } from './nav/geo.js';
import { buildHigh } from './world/high.js';
import { Rings } from './world/rings.js';
import { DEPTH, LAYER, SUN, U } from './world/common.js';
import { buildTerrain, heightAt, isWater } from './world/terrain.js';
import { buildAirports, lightU, onStrip, runways } from './world/airport.js';
import { buildBuildings, buildTrees, roofAt, roofsNear } from './world/objects.js';
import { buildBaku } from './world/ubbb.js';
import { bakeShadows, poolAt } from './world/bake.js';
import { CREDIT, streamImagery } from './world/imagery.js';
import { buildSky } from './world/sky.js';

const $ = id => document.getElementById(id), B = import.meta.env.BASE_URL, q = new URLSearchParams(location.search), cl = (v, a, b) => Math.min(b, Math.max(a, v));
const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: false, ...DEPTH, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(58, 1, .03, 60), pipe = new Pipeline(renderer, scene, camera), craft = new T.Group(), world = new T.Group(); scene.add(craft, world);
const sun = new T.DirectionalLight('#fff0da', 4.6); sun.castShadow = true; sun.shadow.autoUpdate = false; sun.shadow.bias = -.00012; sun.layers.enable(LAYER); sun.target.layers.enable(LAYER); scene.add(sun, sun.target); pipe.sun = sun;
const flood = new T.HemisphereLight('#ffe2b8', '#6b5f50', 0); scene.add(flood);   // apron floodlights on the player's aircraft at night
const spot = new T.SpotLight('#fff0d8', 0, 420, .3, .9, 1.6); spot.layers.set(LAYER); spot.position.set(0, .9, -12.5); spot.target.position.set(0, -1.4, -75); craft.add(spot, spot.target);

const Q = { low: { pr: 1, samples: 2, ao: false, sh: 2048 }, medium: { pr: 1.25, samples: 4, ao: true, sh: 4096 }, high: { pr: 2, samples: 4, ao: true, sh: 8192 } };
const VIEWS = {
  ...INSIDE,
  ext: { key: 'c', pos: [25, 5.5, -33], look: [0, 0, 0], fov: 46 }, ext2: { key: 'v', pos: [-24, 9, 36], look: [0, 0, 0], fov: 46 },
  side: { key: '7', pos: [-50, 1.5, 0], look: [0, 0, 0], fov: 46 }, front: { key: '8', pos: [0, .6, -46], look: [0, 0, 0], fov: 46 }, rear: { key: '9', pos: [0, 4, 46], look: [0, 0, 0], fov: 46 },
  top: { pos: [0, 118, 0], look: [0, 0, 0], fov: 46, top: 1 },   // straight down with the nose up, for the pushback
  // fixed points at Baku airport, world metres
  aerial: { key: 'o', at: [2692, 150, 1604], to: [3324, -8, 1233], fov: 29 }, terminal: { key: 'h', at: [3345, 1.7, 1262], to: [3420, 14, 1168], fov: 60 }, apron: { key: 'm', at: [3170, 1.7, 1130], to: [3330, 12, 1050], fov: 55 }
};
const phys = new Physics(heightAt), sys = new Systems(phys), pilot = new Pilot(phys, sys), sound = new Sound(), ap = new Autopilot(phys, sys, pilot, { say: t => { say(t, 4); sound.hit(620, .3, .4); } }), mission = new Mission(phys, sys, ap); pilot.ap = ap; sys.now = () => mission.on ? mission.now() : new Date(); let panel, rings, warp = 1;
/* What is around the aircraft on the ground. x,z = point between the main wheels. */
const pave = (x, z) => W.baku.paved(x, z) || runways.some(r => onStrip(r, x, z)), near = { x: 1e9, z: 0, list: [] };
function check(x, z, hdg) {
  if (Math.hypot(x - near.x, z - near.z) > 8) Object.assign(near, { x, z, list: [...roofsNear(x, z, 60), ...W.baku.near].filter(o => { const [a, b, c, d] = o.box || (o.box = boxOf(o.p)); return x > a - 45 && x < c + 45 && z > b - 45 && z < d + 45; }) });
  const s = Math.sin(hdg / 57.29578), c = Math.cos(hdg / 57.29578), at = (u, r) => [x - s * u + c * r, z + c * u + s * r]; return { ...clearance(x, z, hdg, near.list), paved: pave(...at(0, -4)) && pave(...at(0, 4)) && pave(...at(-12.6, 0)), runway: [-17, 0, 20].some(u => runways.some(r => onStrip(r, ...at(u, 0), 30))) };
}
/* No way forward: a wheel off the pavement, or the pavement or an obstacle ends right ahead. */
function stuck(x, z, hdg) { const s = Math.sin(hdg / 57.29578), c = Math.cos(hdg / 57.29578); return !check(x, z, hdg).paved || [22, 30, 38].some(f => !pave(x + s * f, z - c * f)) || check(x + s * 15, z - c * 15, hdg).d < 1.5; }
const push = new Pushback(phys, sys, { check, stuck, say: t => say(t, 4) }); let doneAt = null, line, cam = null, told = '';
let view, yaw = 0, pitch = 0, zoom = 1, orbit = new T.Spherical(), camHdg = 0, night = false, controls, W = {}, paused = true, flying = false, auto = null, ready = false, acc = 0, eff = 0, scored = false;
let jet; const deck = new T.Group(); craft.add(deck);   // deck: the flight deck, in the airliner's own frame
const dbg = { gust: 1, warp: 1 }, R = { a: new T.Vector3(), qa: new T.Quaternion(), pos: new T.Vector3(), q: new T.Quaternion() };   // dbg: switches for tests; R: the drawn pose, between the last two physics steps
const sway = new T.Vector3(), lastQ = new T.Quaternion(), v = new T.Vector3(), cg = new T.Vector3(...D.cg), wind = { base: 7, g: new T.Vector3(), t: 0 };

const man = T.DefaultLoadingManager; man.onProgress = (u, a, b) => { $('bar').style.width = a / b * 100 + '%'; };
async function start() {
  await Promise.all([document.fonts.load('700 20px Arimo'), document.fonts.load('700 20px "Roboto Condensed"'), loadVolume()]);
  const quality = q.get('q') || localStorage.getItem('skyhawk-quality') || 'medium'; $('quality').value = quality; $('loadtext').textContent = 'Abşeron yüklənir…';
  const envP = new HDRLoader().loadAsync(`${B}hdri/sky_env.hdr`), skyP = buildSky(scene); W.terrain = await buildTerrain(world); W.air = await buildAirports(world); $('loadtext').textContent = 'Bakı hava limanı qurulur…'; W.baku = await buildBaku(world); await buildBuildings(world, W.baku.extra, W.baku.box); W.trees = await buildTrees(world, W.baku.trees, W.baku.skip); await skyP;
  const env = await envP; env.mapping = T.EquirectangularReflectionMapping; scene.environment = new T.PMREMGenerator(renderer).fromEquirectangular(env).texture; env.dispose(); bakeShadows(renderer, world); $('loadtext').textContent = 'Təyyarə yüklənir…';
  line = new PushLine(world); jet = W.jet = new Airliner(renderer.capabilities.maxTextureSize); { const a = -.0108; jet.root.rotation.x = a; jet.root.position.set(0, -1.33 - GROUND - MAIN.z * -Math.sin(a), .53 - MAIN.z - GROUND * Math.sin(a)); }   // wheels on the interim ground contact points
  craft.add(jet.root); deck.position.copy(jet.root.position); deck.rotation.copy(jet.root.rotation); await new Promise(r => setTimeout(r)); controls = new Cockpit(deck, sys, phys, sound); controls.D.say = say; controls.D.autopilot = autopilot; W.high = buildHigh(world, W.terrain.far, quality === 'low' ? 7 : 15); rings = new Rings(world); panel = new Panel($('mission'));
  window.__s = { ap, mission, panel, rings, runways, get warp() { return warp; }, set warp(x) { warp = x; }, dbg, frame, sway, R, get shake() { return shake; }, set shake(x) { shake = x; }, get acc() { return acc; }, get view() { return view; }, U, VIEWS, scene, craft, sun, camera, pipe, renderer, T, set, light, phys, sys, pilot, push, check, controls, world, begin, simulate, help, bake: () => bake(deck), pause: x => { paused = x; }, heightAt, roofAt, W };
  setQuality(quality); ui(); begin(+(q.get('field') || 0), q.get('start') || 'ready'); set(q.get('v') || 'pilot'); light(q.get('l') || 'day'); renderer.setAnimationLoop(frame); ready = true; $('load').classList.add('done'); if (q.has('noui')) { paused = q.has('paused'); flying = true; } else $('menu').hidden = false; document.body.dataset.ready = 1; streamImagery(renderer, 3400, 900).then(r => { W.imagery = r; if (r === 'ok') $('credit').textContent = CREDIT + $('credit').textContent; if (r === 'failed') say('Peyk şəkli axını alınmadı. Saxlanmış Sentinel-2 şəkli göstərilir, uçuşa davam edə bilərsiniz', 9); });
}
function light(n) { night = n === 'night'; $('light').value = n; U.night.value = night ? 1 : 0; sun.intensity = night ? .22 : 4.6; sun.color.set(night ? '#9db4e0' : '#fff0da'); scene.environmentIntensity = night ? .012 : 1; U.hazeCol.value.set(0).setRGB(...(night ? [.0016, .0024, .0052] : [.44, .52, .65])); U.hazeSun.value.setRGB(...(night ? [0, 0, 0] : [.7, .62, .48])); pipe.outMat.uniforms.wb.value.set(...(night ? [1, 1, 1] : [1.02, 1, .97])); pipe.bloom.strength = night ? .2 : .07; pipe.bloom.threshold = night ? .7 : 2.2; W.air.street.visible = W.baku.lamps.visible = night; }
function begin(field, mode) {
  const gate = field === 2, r = gate ? { ...runways[1], hdg: W.baku.stand.hdg } : runways[field], air = mode === 'air' && !gate; { const n = new Systems(phys), sw = sys.sw; const { dim } = sw, fcu = sys.fcu; Object.assign(sw, n.sw, { dim }); Object.assign(fcu, n.fcu, { hdg: Math.round(magnetic(r.hdg)) }); Object.assign(sys, n, { sw, fcu, la: undefined, air: 0, gnd: false }); } phys.ctl.trim = 0; phys.ctl.pitch = phys.ctl.roll = phys.ctl.yaw = phys.ctl.brakeL = phys.ctl.brakeR = 0; phys.touch = null; phys.touchArmed = false; phys.scrape = false; push.reset(gate); doneAt = cam = null; line.route(null); line.ahead(null);
  const s = air ? -5500 : r.width > 40 ? 90 : 48, G = W.baku.stand, x = gate ? G.x - G.dx * 16.6 : r.ax + r.dx * s, z = gate ? G.z - G.dz * 16.6 : r.az + r.dz * s;
  if (air) { const hT = heightAt(r.ax, r.az); phys.ctl.flap = 35; phys.ctl.gear = 1; phys.place(x, z, r.hdg, 0, 137 * KT); phys.pos.y = hT + (5500 + (r.width > 40 ? 400 : 150)) * Math.tan(3 / 57.3); phys.touchArmed = true; sys.hot(); sys.sw.flaps = 4; sys.flap = 35; sys.slat = 27; sys.sw.arm = 1; sys.sw.thr = [25, 25]; sys.fob = 4000; for (const e of sys.e) e.n1 = 55; }
  else { phys.place(x, z, r.hdg); if (mode === 'ready') { sys.hot(); sys.sw.park = 1; sys.sw.flaps = gate ? 0 : 1; sys.flap = sys.slat = 0; } if (gate) Object.assign(sys.sw, { park: 1, landL: 0, landR: 0, strobe: 0, nose: 0 }); }
  setVar(7); sys.step(1e-6); pilot.reset(); ap.reset(); warp = 1; rings.clear(); if (air) { sys.fcu.athr = 1; sys.fcu.spd = 137; ap.n1 = 55; mission.stop(); } else if ($('navon').checked) { const u = gate ? runways[0] : r; mission.start(u); mission.name = u.idA; rings.set(mission.route, 3600, 34000, 2800); mission.onRunway = onStrip(u, phys.pos.x, phys.pos.z); mission.update(0); } else mission.stop(); panel.show(mission.on); document.body.classList.toggle('mission', mission.on); auto = null; scored = false; acc = 0; R.a.copy(phys.pos); R.qa.copy(phys.q); sway.set(0, 0, 0); camHdg = r.hdg; wind.base = +$('wind').value; gust(1); if (view) set(view.n);
}
function gust(dt) { const k = wind.base * KT * dbg.gust, a = 340 / 57.3, t = eff * .7, n = (wind.base > 10 ? .28 : .12) / (dbg.warp * warp), agl = Math.max(0, phys.pos.y - heightAt(phys.pos.x, phys.pos.z)), f = .55 + .45 * Math.min(1, agl / 150); const g = Math.sin(t * 1.3) * .5 + Math.sin(t * 3.1 + 1) * .3 + Math.sin(t * 7.7 + 2) * .2, h = Math.sin(t * 1.9 + 4) * .5 + Math.sin(t * 4.3) * .3 + Math.sin(t * 9.1) * .2, u = Math.sin(t * 2.3 + 2) * .5 + Math.sin(t * 5.7 + 3) * .5, m = Math.min(1, agl / 30); phys.wind.set(-Math.sin(a) * k * f * (1 + g * n) + h * k * n * .6 * m, u * k * n * .45 * m, Math.cos(a) * k * f * (1 + g * n) + h * k * n * .3 * m); }

function set(n) { view = { ...VIEWS[n], n }; (view.in ? deck : scene).add(camera); deck.visible = !!view.in; jet.root.visible = !view.in; zoom = 1; craft.layers.enable(LAYER); if (view.in) { const d = v.set(...view.look).sub(new T.Vector3(...view.pos)).normalize(); yaw = Math.atan2(-d.x, -d.z); pitch = Math.asin(d.y); camera.near = .03; camera.far = 60; } else if (view.at) { const [x, y, z] = view.at, t = view.to; yaw = Math.atan2(x - t[0], z - t[2]); pitch = Math.atan2(t[1] - y, Math.hypot(t[0] - x, t[2] - z)); camera.near = .5; camera.far = 3000; } else { orbit.setFromVector3(v.set(...view.pos)); camera.near = .5; camera.far = 500; } sun.shadow.needsUpdate = true; const s = view.in ? 2.1 : 24, k = sun.shadow.camera; Object.assign(k, { left: -s, right: s, top: s, bottom: -s, near: 1, far: view.in ? 28 : 260 }); k.updateProjectionMatrix(); sun.shadow.bias = view.in ? -.00012 : -.00005; sun.shadow.normalBias = view.in ? .0022 : .035; sun.shadow.radius = view.in ? 2.2 : 2; }
function setQuality(n) { const p = Q[n], m = Math.min(p.sh, renderer.capabilities.maxTextureSize); pipe.samples = p.samples; pipe.ao = p.ao; sun.shadow.mapSize.set(m, m); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.needsUpdate = true; pipe.pr = p.pr; size(); }
function size() { const w = innerWidth, h = innerHeight, pr = Math.min(q.has('pr') ? +q.get('pr') : devicePixelRatio, pipe.pr); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); pipe.setSize(w, h, pr); camera.aspect = w / h; lightU.ph.value = h * pr; }
let mt; const say = (t, s = 3.5) => { $('msg').textContent = t; $('msg').classList.add('on'); clearTimeout(mt); mt = setTimeout(() => $('msg').classList.remove('on'), s * 1000); };
function menu(open, result) { paused = open; $('menu').hidden = !open; $('resume').hidden = !flying || !!phys.crashed; $('result').hidden = !result; if (result) $('result').textContent = result; if (open) { pilot.keys.clear(); $('go').textContent = flying ? 'Yenidən başla' : 'Uçuşa başla'; $('go').focus(); } else $('view').focus(); }
function ui() {
  $('go').onclick = () => { sound.start(); begin(+$('field').value, $('start').value); light($('light').value); flying = true; set('pilot'); menu(false); if (+$('field').value !== 2 && !(mission.on && $('start').value === 'ready')) say($('start').value === 'cold' ? 'I düyməsi hər şeyi avtomatik işə salır, və ya düymələri özünüz basın: BAT 1/2, APU, yanacaq nasosları, ENG MODE, ENG MASTER' : $('start').value === 'air' ? 'Zolaq qabaqdadır. A/THR sürəti 137 düyündə saxlayır. PAPI-də iki ağ və iki qırmızı işıq axtarın, 30 futda Ctrl ilə qazı IDLE-a çəkin' : 'N ilə əyləci buraxın, Shift ilə tam qaz verin, 140 düyündə S ilə burnu qaldırın', 8); };
  $('resume').onclick = () => { sound.start(); menu(false); }; $('quality').onchange = e => { localStorage.setItem('skyhawk-quality', e.target.value); setQuality(e.target.value); }; $('light').onchange = e => light(e.target.value); $('wind').onchange = e => wind.base = +e.target.value; $('assist').onchange = e => { pilot.assist = e.target.checked; pilot.reset(); }; $('guideon').checked = localStorage.getItem('skyhawk-guide') !== '0'; $('guideon').onchange = e => { localStorage.setItem('skyhawk-guide', e.target.checked ? '1' : '0'); help(); }; $('easy').checked = push.easy = localStorage.getItem('skyhawk-easy') === '1'; $('easy').onchange = e => { push.easy = e.target.checked; localStorage.setItem('skyhawk-easy', push.easy ? '1' : '0'); help(); }; $('hudon').onchange = e => $('hud').hidden = !e.target.checked; $('shake').checked = !!shake; $('shake').onchange = e => { shake = e.target.checked ? 1 : 0; localStorage.setItem('skyhawk-shake', String(shake)); }; $('snd').onchange = e => sound.on = e.target.checked; addEventListener('resize', size);
  const c = $('view'); let drag = null; const at = e => view.in ? controls.pick(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, camera) : null, tip = (it, e) => { $('tip').hidden = !it; c.style.cursor = it ? 'pointer' : ''; if (it) { $('tip').innerHTML = ''; $('tip').append(it.label); const b = document.createElement('b'); b.textContent = it.text(); $('tip').append(b); $('tip').style.left = Math.min(innerWidth - $('tip').offsetWidth - 8, e.clientX + 16) + 'px'; $('tip').style.top = Math.min(innerHeight - 40, e.clientY + 18) + 'px'; } };
  c.oncontextmenu = e => e.preventDefault(); c.onpointerdown = e => { sound.start(); c.setPointerCapture(e.pointerId); const it = at(e), alt = e.button === 2; drag = { it: it && (!alt || it.click) ? it : null }; if (drag.it) { drag.alt = alt; auto = null; drag.it.grab?.(); drag.it.click?.(alt); } tip(drag.it, e); }; c.onpointerup = c.onpointercancel = e => { drag?.it?.release?.(); drag = null; };
  c.onpointermove = e => { if (!drag) return tip(at(e), e); if (drag.it) { drag.it.move?.(-e.movementY * .006, e.movementX * .006, drag.alt); tip(drag.it, e); return; } const k = .0024 * camera.fov / 60; if (view.in || view.at) { yaw += e.movementX * k; pitch = cl(pitch + e.movementY * k, -1.45, 1.3); } else { orbit.theta -= e.movementX * .005; orbit.phi = cl(orbit.phi - e.movementY * .005, .15, 1.75); } };
  c.addEventListener('wheel', e => { e.preventDefault(); const it = at(e); if (it?.wheel) { if (it.drag || !it.lw || e.timeStamp - it.lw > 180) { it.wheel(-Math.sign(e.deltaY)); it.lw = e.timeStamp; } tip(it, e); } else zoom = cl(zoom * Math.exp(e.deltaY * .001), .25, view.in ? 1.35 : 4); }, { passive: false });
  addEventListener('keydown', e => { if (e.target.matches?.('select,input') || e.metaKey) return; if (e.code === 'KeyP' || e.code === 'Escape') { if (flying && !(phys.crashed && !paused)) menu(!paused); return; } if (paused) return; const k = e.key.toLowerCase(); if (/^(Arrow|Page|Space)/.test(e.code) || e.ctrlKey) e.preventDefault(); pilot.keys.add(e.code); if (e.repeat) return;
    if (e.code === 'KeyG' || e.code === 'KeyL') controls.byId.gear.click(); if (e.code === 'KeyT') autopilot(); if (e.code === 'Tab') { e.preventDefault(); panel.toggle(); panel.draw(mission, .1); } if (e.code === 'Period') faster(1); if (e.code === 'Comma') faster(-1); if (e.code === 'KeyK') { sys.sw.brk = sys.sw.brk ? 0 : 1; sys.sw.arm = 0; } if (e.code === 'KeyJ') { sys.sw.arm = sys.sw.arm ? 0 : 1; sys.sw.brk = 0; } if (e.code === 'KeyN') controls.byId.park.click(); if (e.code === 'KeyY') { const m = push.press(); if (m) say(m, 4.5); else sound.hit(180, .25, .35); } if (e.code === 'Enter') set(view.top ? 'pilot' : 'top'); if (e.code === 'KeyF') controls.flaps(1); if (e.code === 'KeyR') controls.flaps(-1); if (e.code === 'KeyU') { $('hud').hidden = !$('hud').hidden; $('hudon').checked = !$('hud').hidden; } if (e.code === 'KeyI' && !sys.running && !auto) auto = autostart(sys, push.active || push.bridge < 1); if (e.code === 'KeyB' && sys.sw.park) say('Dayanacaq əyləci çəkilib. Pedestaldakı PARK BRK dəstəyini çevirin və ya N basın'); const n = Object.keys(VIEWS).find(n => VIEWS[n].key === k || 'Digit' + VIEWS[n].key === e.code); if (n) set(n); });
  addEventListener('keyup', e => pilot.keys.delete(e.code)); addEventListener('blur', () => pilot.keys.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden && flying && !paused && !q.has('noui')) menu(true); }); addEventListener('beforeunload', e => { if (pilot.has('ControlLeft', 'ControlRight')) e.preventDefault(); });
}
function gamepad() { const m = controls.D.stick; if (m) return pilot.pad = { x: m.x, y: m.y, r: 0, b: 0 }; const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return pilot.pad = null; const d = x => Math.abs(x) < .08 ? 0 : (x - Math.sign(x) * .08) / .92, b = i => g.buttons[i]?.value || 0; pilot.pad = { x: d(g.axes[0] || 0), y: d(g.axes[1] || 0), r: d(g.axes[2] || 0), up: b(7), down: b(6), b: b(0) }; }
const WHY = { hard: 'Toxunma çox sərt oldu və şassi qırıldı.', terrain: 'Təyyarə yerə dəydi.', building: 'Təyyarə binaya dəydi.', water: 'Təyyarə suya düşdü.', overspeed: 'Yol verilən sürət (350 düyün) xeyli aşıldı və konstruksiya dağıldı.', belly: 'Təyyarə təkərsiz yerə dəydi. Enişdən əvvəl G ilə təkəri açın.' };
function autopilot(k) { const on = ap.on, m = ap.press(k); if (m) return say(m, 4.5); sound.hit(1500, .05, .35); if (k !== 'athr' && !on) say(mission.on ? 'Avtopilot qoşuldu: marşrutu, hündürlüyü və sürəti özü saxlayır' : 'Avtopilot qoşuldu', 4); }
/* Faster time, only while the autopilot flies high enough. The physics runs more steps; nothing is skipped. */
const calm = () => !mission.on || !mission.airborne ? 'Vaxt yalnız tapşırıq zamanı, havada sürətlənir' : !ap.on ? 'Vaxtı sürətləndirmək üçün əvvəlcə avtopilotu qoşun (T)' : phys.pos.y - (phys.gh ?? 0) < 900 ? 'Vaxtı sürətləndirmək üçün 3 000 futdan yuxarı qalxın' : mission.stage > 3 ? 'Yaxınlaşmada vaxt sürətlənmir' : null;
function faster(d) { const n = cl(d > 0 ? warp * 2 : warp / 2, 1, 16), m = d > 0 && calm(); if (m) return say(m, 4); if (n === warp) return say(d > 0 ? 'Ən yüksək sürət: 16×' : 'Normal sürət: 1×', 2); warp = n; say(`Vaxt sürəti: ${n}×`, 2); sound.hit(1100, .04, .3); }
let drawn = 9; const mp = new T.Vector3();
function project(x, y, z) { mp.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); const front = mp.z < -1, side = mp.x; mp.applyMatrix4(camera.projectionMatrix); return { x: mp.x, y: mp.y, front, side }; }
function guidance(dt) {
  if (warp > 1 && calm()) { say(ap.on ? 'Vaxt yenidən normal sürətlə gedir (1×)' : 'Avtopilot söndü: idarə sizdədir. Vaxt sürəti 1×', 4); warp = 1; } mission.warp = warp; if (!mission.on) return; if (rings.update(R.pos)) sound.hit(1900, .25, .35);
  if ((drawn += dt) > .12) { mission.gate = push.active || phys.onGround && !mission.airborne && W.baku.atStand(phys.pos.x, phys.pos.z, phys.heading); mission.onRunway = onStrip(runways[0], phys.pos.x, phys.pos.z) || onStrip(runways[1], phys.pos.x, phys.pos.z); setVar(7 - turn(phys.pos.x, phys.pos.z)); if (sys.fcu.nav && ap.track !== null) sys.fcu.hdg = Math.round(magnetic(ap.track)) % 360; if (paused) mission.look(); panel.draw(mission, drawn); drawn = 0; } panel.root.hidden = paused; panel.marks(mission, project, view.in);
  if (mission.stage === 4 && !scored) { scored = true; menu(true, `Marşrutun sonuna çatdınız: zolaq 06R-ə ${Math.round(mission.left / 1000)} km qalıb, istiqamət və hündürlük eniş üçün düzgündür.\nSabiha Gökçen səhnəsi və eniş növbəti (B) mərhələdə qoşulacaq.`); }
}
function simulate(dt) {
  const h = 1 / 240; acc = Math.min(acc + dt, .1 + h); while (acc >= h) { acc -= h; eff += h; gust(h); if (auto && auto.step(h)) auto = null; pilot.tug = push.active; ap.bug = sys.fcu.hdg + VAR; ap.step(h); pilot.step(h); sys.step(h); R.a.copy(phys.pos); R.qa.copy(phys.q); phys.towed = push.active; phys.step(h); push.step(h, pilot.has('KeyS', 'ArrowDown') - pilot.has('KeyW', 'ArrowUp') + (pilot.pad?.y || 0), pilot.has('KeyD', 'ArrowRight') - pilot.has('KeyA', 'ArrowLeft') + (pilot.pad?.x || 0)); sway.x += (cl(-phys.beta * .06, -.01, .01) * shake - sway.x) * h * 3; sway.y += (cl((1 - phys.g) * .012, -.018, .014) * shake - sway.y) * h * 4; if (phys.crashed) break; }
  mission.update(dt);
  if (auto?.text && auto.text !== simulate.t) say(simulate.t = auto.text, 2.5); if (!phys.crashed && phys.pos.y < 400) { const top = roofAt(phys.pos.x, phys.pos.z); if (top !== null && phys.pos.y - .9 < top) phys.crashed = 'building'; if (phys.onGround && isWater(phys.pos.x, phys.pos.z)) phys.crashed = 'water'; }
  if (phys.touch) { const t = phys.touch; phys.touch = null; if (!phys.crashed) { const on = runways.find(r => onStrip(r, t.x, t.z, 2)), f = Math.round(t.vs); sound.hit(500, .22, .5); say(`Toxunma: ${f} fut/dəq, ${Math.round(t.kias)} düyün. ${f < 120 ? 'Çox yumşaq' : f < 250 ? 'Yaxşı' : f < 450 ? 'Sərt' : 'Çox sərt'}${on ? '' : ', zolaqdan kənarda'}`, 7); } }
  if (phys.crashed && !scored) { scored = true; sound.hit(220, .9, .9); const w = WHY[phys.crashed]; setTimeout(() => scored && menu(true, w + ' Yenidən cəhd edin.'), 1400); }
}
/* Camera, ground lines and warnings that belong to the pushback. */
function pushView() {
  const on = push.phase === 'easy' || push.phase === 'tow' && push.ready;
  if (on && !cam) { cam = view.top ? 'pilot' : view.n; set('top'); line.route(route(push.mx, push.mz, push.h, W.baku.A.taxi, goal(), check)); }
  if (cam && !push.active && (push.done || push.power || phys.vel.length() > 2)) { if (view.top) set(cam); cam = null; line.route(null); }
  line.ahead(!view.in && (push.phase === 'tow' || push.phase === 'easy') ? push.ahead() : null, !!push.lim); line.a.visible = !!line.a.geometry.index && !!cam && !view.in;
  const n = push.near, text = n ? `DİQQƏT! ${n.text}, ${n.d.toFixed(n.d < 3 ? 1 : 0)} m` : ''; if ($('warn').textContent !== text) $('warn').textContent = text; $('warn').hidden = !n || paused;
  if (push.why !== told) { told = push.why; if (told) { say(told, 4); sound.hit(700, .18, .4); } }
}
const goal = () => { const p = phys.pos, r = runways.slice(0, 2).sort((a, b) => Math.hypot(a.ax - p.x, a.az - p.z) - Math.hypot(b.ax - p.x, b.az - p.z))[0]; return [r.ax, r.az]; };
let last = 0, fps = 0, slow = 0, floodTo = 0, shake = localStorage.getItem('skyhawk-shake') === '1' ? 1 : 0;
const headingOf = q => { v.set(0, 0, -1).applyQuaternion(q); return (Math.atan2(v.x, -v.z) * 57.29578 + 360) % 360; };
/* One sun, fixed in the world. Only the shadow area follows the aircraft, in whole shadow-map pixels, and it is redrawn in every frame in which the aircraft has turned. */
const LX = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), SUN).normalize(), LY = new T.Vector3().crossVectors(SUN, LX), st = new T.Vector3();
function sunShadow() {
  if (view.in) st.set(0, .55, 3).applyMatrix4(deck.matrixWorld); else st.set(0, 1.5, 0); const px = 2 * sun.shadow.camera.right / sun.shadow.mapSize.x, x = st.dot(LX), y = st.dot(LY); st.addScaledVector(LX, Math.round(x / px) * px - x).addScaledVector(LY, Math.round(y / px) * px - y);
  if (view.in && lastQ.angleTo(R.q) < 1e-5 && st.distanceToSquared(sun.target.position) < 1e-10) return; lastQ.copy(R.q); sun.target.position.copy(st); sun.position.copy(st).addScaledVector(SUN, view.in ? 14 : 55); sun.target.updateMatrixWorld(); sun.shadow.needsUpdate = true;
  if (!view.in) { const h = R.pos.y - heightAt(R.pos.x, R.pos.z); pipe.ground = 1 - cl((h - 60) / 60, 0, 1); }   // the shadow on the ground fades out with height instead of being cut off
}
function frame(t) {
  const dt = cl((t - last) / 1000, .001, .1); fps += (1000 / Math.max(1, t - last) - fps) * .05; last = t; window.__fps = fps; gamepad(); if (!paused) for (let w = dt * (dbg.warp || 1) * warp; w > 1e-6 && !paused; w -= .1) simulate(Math.min(w, .1)); U.time.value = eff; if (view.in) controls.update(dt, night); else if ((frame.k = (frame.k || 0) + dt) > .5) { frame.k = 0; } sound.update(phys, sys, view.in, paused);
  // the aircraft stays at the origin; the ground moves
  { const k = cl(acc * 240, 0, 1); R.pos.lerpVectors(R.a, phys.pos, k); R.q.slerpQuaternions(R.qa, phys.q, k); } craft.quaternion.copy(R.q); craft.position.copy(cg).applyQuaternion(R.q).negate(); world.position.copy(R.pos).negate(); U.org.value.copy(R.pos); craft.updateMatrixWorld(true); const hdg = headingOf(R.q); const sw = sys.sw, p = sys.on, on = k => p && sw[k];
  jet.update(paused ? 0 : dt, { flap: sys.flap / 35, slat: sys.slat / 27, gear: sys.gear, spoil: sys.spoil, rev: sys.rev, fan: sys.e[0].n1 * .9, roll: phys.onGround ? phys.vel.length() : 0 }, phys.ctl, { nav: on('nav'), strobe: p && (sw.strobe === 2 || sw.strobe === 1 && !phys.onGround), bcn: on('bcn'), land: p && (sw.landL === 2 || sw.landR === 2), cabin: p, taxi: p && sw.nose > 0 }, night, eff); const beam = p ? (sw.landL === 2 ? .5 : 0) + (sw.landR === 2 ? .5 : 0) + sw.nose * .2 : 0; spot.intensity = night ? 12000 * Math.min(1, beam) : 0;
  const f = view.fov; camera.fov += (cl(f * zoom, 10, 90) - camera.fov) * Math.min(1, dt * 14);
  if (view.in) { const r = shake && phys.onGround ? Math.min(1, phys.vel.length() / 40) * .0008 : 0, n = k => (Math.sin(eff * 41 + k * 3) + Math.sin(eff * 67 + k)) * r * .5; camera.position.set(view.pos[0] + sway.x + n(1) * .5, view.pos[1] + sway.y + n(2), view.pos[2]); camera.rotation.set(pitch, yaw, 0, 'YXZ'); }
  else if (view.at) { const [x, y, z] = view.at; camera.position.set(x, y + heightAt(x, z), z).sub(R.pos); camera.rotation.set(pitch, yaw, 0, 'YXZ'); }
  else if (view.top) { const a = hdg / 57.29578, k = 12; camera.position.set(-Math.sin(a) * k, view.pos[1], Math.cos(a) * k); camera.up.set(Math.sin(a), 0, -Math.cos(a)); camera.lookAt(-Math.sin(a) * k, 0, Math.cos(a) * k); camera.up.set(0, 1, 0); }
  else { let d = hdg - camHdg; d -= 360 * Math.round(d / 360); if (!paused) camHdg = (camHdg + d * (1 - Math.exp(-dt * 2))) % 360; const o = v.setFromSpherical({ radius: orbit.radius * zoom, phi: orbit.phi, theta: orbit.theta }).applyAxisAngle(new T.Vector3(0, 1, 0), -camHdg / 57.3), g = heightAt(R.pos.x + o.x, R.pos.z + o.z) + .4 - R.pos.y; if (o.y < g) o.y = g; camera.position.copy(o); camera.up.set(0, 1, 0); camera.lookAt(0, 2.2, 0); }
  sunShadow(); W.high.update(R.pos); pipe.far = R.pos.y > 900 ? 450000 : 170000;
  flood.intensity += (floodTo - flood.intensity) * (1 - Math.exp(-dt * 3)); if ((slow += dt) > .4) { slow = 0; W.terrain.update(phys.pos.x, phys.pos.z); W.trees.update(phys.pos.x, phys.pos.z); floodTo = night ? Math.min(1.6, poolAt(phys.pos.x, phys.pos.z) * 2.6) * Math.max(0, 1 - (phys.pos.y - heightAt(phys.pos.x, phys.pos.z)) / 40) * (view.in ? .12 : 1) : 0; if (!$('hud').hidden) hud(); help(); } W.baku.tug.set(push.tug()); W.baku.setBridge(push.bridge); pushView(); jet.nose.g.rotation.y = push.steer; W.air.update(phys.pos, phys.wind, night);
  scene.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); guidance(dt); cabinU.viewToAc.value.copy(deck.matrixWorld).invert().multiply(camera.matrixWorld); pipe.exposure = night ? 1.5 : view.in ? 1.55 : 1.05; renderer.info.reset(); pipe.render(view.in);
}
/* Step-by-step help, shown only when it is needed. */
function help() {
  if (push.done && !doneAt) doneAt = phys.pos.clone(); if (doneAt && doneAt.distanceTo(phys.pos) > 80) { push.done = false; doneAt = null; }
  const g = $('guideon').checked && !paused && !phys.crashed && guide({ push, sys, phys, atStand: W.baku.atStand(phys.pos.x, phys.pos.z, phys.heading), moved: !doneAt && phys.vel.length() > 3, fast: help.fast, taxi: phys.pos.y < 200 && !runways.some(r => onStrip(r, phys.pos.x, phys.pos.z, 15)) }), k = g ? JSON.stringify(g) : ''; help.fast = !!g && g.title.startsWith('Taksi'); if (k === help.k) return; help.k = k; const el = $('guide'); el.hidden = !g; if (!g) return;
  const mk = (t, s, c) => { const e = document.createElement(t); if (s) e.textContent = s; if (c) e.className = c; return e; }, ul = mk('ul'); for (const [key, text, ok] of g.steps) { const li = mk('li', '', ok ? 'ok' : ''), ks = mk('span'); for (const q of key.split(' ').filter(Boolean)) ks.append(mk('kbd', q)); li.append(ks, mk('span', text + (ok ? ' ✓' : ''))); ul.append(li); } el.replaceChildren(mk('b', g.title), ...(g.steps.length ? [ul] : []), ...(g.note ? [mk('p', g.note)] : []));
}
function hud() { const p = phys; $('hud').textContent = `Sürət      ${String(Math.round(p.kias)).padStart(4)} düyün\nHündürlük  ${String(Math.round(p.pos.y / FT)).padStart(4)} fut\nYerdən     ${String(Math.max(0, Math.round((p.pos.y - 1.1 - heightAt(p.pos.x, p.pos.z)) / FT))).padStart(4)} fut\nŞaquli     ${String(Math.round(sys.vsi / 10) * 10).padStart(4)} fut/dəq\nİstiqamət  ${String(Math.round((p.heading + 360 - VAR) % 360)).padStart(3, '0')}°\nN1         ${sys.e[0].n1.toFixed(0).padStart(4)} %\nFlaplar    ${FLAP.name[sys.sw.flaps].padStart(4)}`; }
start().catch(e => { console.error(e); $('loadtext').textContent = 'Yükləmə xətası: ' + e.message; });
