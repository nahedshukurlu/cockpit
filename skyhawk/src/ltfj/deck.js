/* The game's own light, sky and render pipeline for the airport page: free outside cameras, and the real A320 flight deck standing still on the glide path. */
import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { Cockpit, VIEWS } from '../cockpit/index.js';
import { loadVolume, uniforms as cabinU } from '../scene/cabinlight.js';
import { Pipeline } from '../scene/post.js';
import { magnetic, setVar } from '../cockpit/displays.js';
import { GROUND, MAIN } from '../aircraft/a320/index.js';
import { D, KT } from '../sim/aircraft-data.js';
import { Physics } from '../sim/physics.js';
import { Systems } from '../sim/systems.js';
import { Sound } from '../sim/sound.js';
import { LAYER, SUN, U } from '../world/common.js';
import { lightU } from '../world/airport.js';
import { height } from './relief.js';
import { buildSky } from '../world/sky.js';
const PITCH = 2.5;   // degrees nose up; interim, the A320 flight model is not there yet
export class Flightdeck {
  constructor(renderer, world) { Object.assign(this, { r: renderer, world }); this.scene = new T.Scene(); this.scene.add(world); this.free = new T.PerspectiveCamera(50, 1, .5, 60); setVar(6.1);   // AIP: 6.1 degrees east
    this.camera = new T.PerspectiveCamera(VIEWS.pilot.fov, 1, .03, 60); this.pipe = new Pipeline(renderer, this.scene, this.camera); this.phys = new Physics(height); this.sys = new Systems(this.phys); }
  async load() {
    const s = this.scene, r = this.r; await Promise.all([document.fonts.load('700 20px Arimo'), document.fonts.load('700 20px "Roboto Condensed"'), buildSky(s)]);
    const env = await new HDRLoader().loadAsync(import.meta.env.BASE_URL + 'hdri/sky_env.hdr'); env.mapping = T.EquirectangularReflectionMapping; s.environment = new T.PMREMGenerator(r).fromEquirectangular(env).texture; env.dispose();
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; const sun = this.pipe.sun = new T.DirectionalLight('#fff0da', 4.6); sun.castShadow = true; sun.shadow.autoUpdate = false; sun.shadow.bias = -.00012; sun.shadow.normalBias = .0022; sun.shadow.radius = 2.2; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -2.1, right: 2.1, top: 2.1, bottom: -2.1, near: 1, far: 28 }); sun.layers.enable(LAYER); sun.position.copy(SUN).multiplyScalar(14); s.add(sun, sun.target);
    this.craft = new T.Group(); this.craft.visible = false; this.pipe.samples = 4; this.pipe.outMat.uniforms.wb.value.set(1.02, 1, .97); this.light(false); return this;
  }
  async cockpitOn() {
    if (this.cockpit) return; const s = this.scene; await loadVolume(); this.deck = new T.Group(); this.craft.add(this.deck); s.add(this.craft); this.craft.layers.enable(LAYER); const a = -.0108; this.deck.rotation.x = a; this.deck.position.set(0, -1.33 - GROUND + MAIN.z * Math.sin(a), .53 - MAIN.z - GROUND * Math.sin(a));
    await new Promise(q => setTimeout(q)); this.cockpit = new Cockpit(this.deck, this.sys, this.phys, new Sound()); this.deck.add(this.camera); this.camera.position.set(...VIEWS.pilot.pos); const d = new T.Vector3(...VIEWS.pilot.look).sub(this.camera.position).normalize(); this.camera.rotation.set(Math.asin(d.y), Math.atan2(-d.x, -d.z), 0, 'YXZ'); this.size(...this.wh);
  }
  /* same values as in the game */
  light(n) { this.night = n; U.night.value = n ? 1 : 0; const p = this.pipe; p.sun.intensity = n ? .22 : 4.6; p.sun.color.set(n ? '#9db4e0' : '#fff0da'); this.scene.environmentIntensity = n ? .012 : 1; U.hazeCol.value.setRGB(...(n ? [.0016, .0024, .0052] : [.44, .52, .65])); U.hazeSun.value.setRGB(...(n ? [0, 0, 0] : [.7, .62, .48])); p.outMat.uniforms.wb.value.set(...(n ? [1, 1, 1] : [1.02, 1, .97])); p.bloom.strength = n ? .2 : .07; p.bloom.threshold = n ? .7 : 2.2; }
  size(w, h, pr) { this.wh = [w, h, pr]; this.pipe.setSize(w, h, pr); lightU.ph.value = h * pr; for (const c of [this.camera, this.free]) { c.aspect = w / h; c.updateProjectionMatrix(); } }
  /* outside view: the world moves, the camera stays at the scene origin */
  look(p, t, fov) { this.inside = false; this.eye = new T.Vector3(...p); this.free.fov = fov; this.free.position.set(0, 0, 0); this.free.lookAt(t[0] - p[0], t[1] - p[1], t[2] - p[2]); this.world.position.copy(this.eye).negate(); U.org.value.copy(this.eye); this.pipe.camera = this.free; const sun = this.pipe.sun; sun.shadow.intensity = 0; sun.target.position.set(0, 0, 0); sun.position.copy(SUN).multiplyScalar(14); if (this.craft) this.craft.visible = false; }
  /* e: runway end, dist: metres to its threshold. The path crosses the threshold at the ILS reference height and has the angle of the PAPI. */
  place(e, dist) {
    this.inside = true; this.pipe.sun.shadow.intensity = 1;   // the cockpit shadow map must not fall on the apron in outside views
    this.pipe.camera = this.camera; this.craft.visible = true;
    const p = this.phys, s = this.sys, g = Math.tan(e.papi * Math.PI / 180), v = 137 * KT, h = 1 / 60, N = 300; s.hot(); Object.assign(s.sw, { flaps: 4, gear: 1, arm: 1, thr: [14, 14] }); s.flap = 35; s.slat = 27; s.gear = 1; for (const k of s.e) k.n1 = 55; Object.assign(s.fcu, { spd: 137, hdg: Math.round(magnetic(e.hdg)), alt: 3000 }); s.la = undefined;
    for (let i = N; i >= 0; i--) { const q = dist + v * h * i; const x = e.a[0] - e.dx * q, z = e.a[1] - e.dz * q; p.place(x, z, e.hdg, 15, v); p.pos.y = e.ele + e.rdh + q * g; p.vel.y = -v * g; p.kias = 137; p.gh = height(x, z); s.e.forEach(k => { k.n1 = 55; }); s.step(h); } p.q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), PITCH * Math.PI / 180));
    this.eye = p.pos; this.world.position.copy(p.pos).negate(); U.org.value.copy(p.pos); this.craft.quaternion.copy(p.q); this.craft.position.set(...D.cg).applyQuaternion(p.q).negate(); this.scene.updateMatrixWorld();
    const sun = this.pipe.sun; sun.target.position.set(0, .55, 3).applyMatrix4(this.deck.matrixWorld); sun.position.copy(sun.target.position).addScaledVector(SUN, 14); sun.shadow.needsUpdate = true;
  }
  render(t) { U.time.value = t; this.pipe.ao = this.inside || this.eye.y < 1200; this.pipe.exposure = this.night ? 1.5 : this.inside ? 1.55 : 1.05; U.hazeK.value = 1 / (this.eye.y > 1200 ? 32000 : 21000); if (!this.inside) { this.scene.updateMatrixWorld(); return this.pipe.render(false); } this.cockpit.update(1 / 60, this.night); this.scene.updateMatrixWorld(); cabinU.viewToAc.value.copy(this.deck.matrixWorld).invert().multiply(this.camera.matrixWorld); this.pipe.render(true); }
}
