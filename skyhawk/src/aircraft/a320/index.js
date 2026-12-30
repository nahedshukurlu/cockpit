/* Airbus A320-class airliner. TEMPORARY MODEL: built in code from published dimensions, no real CAD or scan data. */
import * as T from 'three';
import { part, hinged, mirror, revolve } from './geometry.js';
import { buildFuselage, buildFairing, buildWindows, apuRing, GROUND, LEN, skin } from './fuselage.js';
import { buildWing, buildTail, wingAt } from './wing.js';
import { buildEngine, buildPylon, ENGINE, FAN_R } from './engine.js';
import { buildGear, noseBay, NOSE, MAIN, tyreTurn } from './gear.js';
import { fuselagePaint, finPaint, wingPaint, TEAL, WHITE } from './livery.js';

const D2 = T.DoubleSide, phy = o => new T.MeshPhysicalMaterial({ side: D2, ...o }), std = o => new T.MeshStandardMaterial({ side: D2, ...o }), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const gloss = { roughness: .34, clearcoat: .8, clearcoatRoughness: .09 };
/* Soft round glow for a lamp. */
const glowTex = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.12, 'rgba(255,255,255,.75)'); r.addColorStop(.4, 'rgba(255,255,255,.13)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); };

export class Airliner {
  constructor(maxTexture) {
    const root = this.root = new T.Group(); root.name = 'A320'; const win = buildWindows();
    const paint = phy({ map: fuselagePaint(maxTexture, win.z), ...gloss }), white = phy({ color: WHITE, ...gloss }), teal = phy({ color: TEAL, ...gloss }), wingM = phy({ map: wingPaint(), roughness: .42, clearcoat: .35, clearcoatRoughness: .2 }), finM = phy({ map: finPaint(), ...gloss }), grey = phy({ color: '#c3c8cb', ...gloss }), bright = std({ color: '#d5d8da', metalness: 1, roughness: .2 }), slatM = std({ color: '#c4c9cd', metalness: .75, roughness: .3 });
    const dark = std({ color: '#0d0f11', roughness: .85 }), hot = std({ color: '#6b655e', metalness: 1, roughness: .42 }), blade = std({ color: '#565c62', metalness: .9, roughness: .34 }), glass = phy({ color: '#0a1014', roughness: .04, clearcoat: 1, clearcoatRoughness: .02, specularIntensity: 1 }), frame = std({ color: '#3a4043', roughness: .5 }), pane = phy({ color: '#1c262c', roughness: .08, clearcoat: 1 }), tyre = std({ color: '#191a1b', roughness: .92 }), hub = std({ color: '#d4d7d8', metalness: .35, roughness: .45 }), leg = std({ color: '#dfe2e2', roughness: .42 }), chrome = std({ color: '#e3e6e8', metalness: 1, roughness: .12 }), line = std({ color: '#79838a', roughness: .6 });
    for (const m of [frame]) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -200 }); for (const m of [glass, pane]) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -400 });
    part(buildFuselage(), paint, root, 'fuselage'); part(buildFairing(), grey, root, 'fairing'); part(apuRing(), dark, root); part(win.frame, frame, root); part(win.glass, glass, root, 'cockpitGlass'); part(win.cabin, pane, root, 'cabinWindows'); this.pane = pane; pane.emissive.set('#ffd9a0'); pane.emissiveIntensity = 0;

    const wing = buildWing(), tail = buildTail(), eng = buildEngine(), pylon = buildPylon(wingAt); this.flaps = []; this.slats = []; this.spoilers = []; this.ailerons = []; this.elevators = []; this.fans = []; this.doors = []; this.legs = [];
    for (const left of [false, true]) {
      const g = x => left ? mirror(x) : x, add = (o, m) => hinged([part(g(o.geo), m, root)], o.hinge[0], o.hinge[1], root, left);
      part(g(wing.fixed), wingM, root, 'wing'); part(g(wing.sharklet.skin), teal, root, 'sharklet'); wing.tracks.forEach(t => part(g(t), grey, root)); part(g(pylon), white, root);
      wing.flaps.forEach(f => this.flaps.push(add(f, wingM))); wing.slats.forEach(f => this.slats.push(add(f, slatM))); wing.spoilers.forEach((f, i) => this.spoilers.push({ ...add(f, wingM), i, left })); this.ailerons.push(add(wing.aileron, wingM));
      part(g(tail.stab), grey, root, 'stabilizer'); this.elevators.push(add(tail.elevator, grey)); this.engine(eng, left, { teal, white, bright, dark, hot, blade, line });
    }
    part(tail.fin, finM, root, 'fin'); part(tail.dorsal, finM, root); this.rudder = hinged([part(tail.rudder.geo, finM, root)], ...tail.rudder.hinge, root);
    this.buildGear(buildGear(), { tyre, hub, leg, chrome, dark, white, grey }); this.lights(wing.sharklet); this.s = { flap: 0, slat: 0, gear: 1, rev: 0, spoil: 0, fan: 0 }; this.pose();
  }
  engine(e, left, m) {
    const g = new T.Group(); g.position.set(left ? -ENGINE.x : ENGINE.x, ENGINE.y, ENGINE.z); this.root.add(g); g.rotation.x = .02; g.name = left ? 'engine1' : 'engine2';
    part(e.cowl, m.teal, g); part(e.lip, m.bright, g); part(e.dark, m.dark, g); part(e.core, m.hot, g); part(e.vanes, m.blade, g); part(e.seams, m.line, g).castShadow = false;
    const fan = new T.Group(); fan.position.z = .78; g.add(fan); const blades = part(e.blades, m.blade, fan); part(e.spinner, m.dark, fan); const spiral = part(e.spiral, m.white, fan); spiral.castShadow = false;
    const blur = new T.Mesh(new T.RingGeometry(.26, FAN_R - .01, 64), new T.MeshStandardMaterial({ color: '#3a3f44', metalness: .8, roughness: .45, transparent: true, opacity: .0, side: D2 })); blur.position.z = .7; g.add(blur); this.fans.push({ fan, blades, blur, a: 0 });
    for (const d of e.doors) { const hole = part(d.hole, m.dark, g); hole.castShadow = false; const door = part(d.geo, m.teal, g), p = new T.Group(); p.position.set(...d.at); door.position.set(-d.at[0], -d.at[1], -d.at[2]); p.add(door); g.add(p); this.doors.push({ p, hole, axis: new T.Vector3(...d.axis) }); }
  }
  buildGear(G, m) {
    const make = (o, P, x) => { const g = new T.Group(); g.position.set(x, P.pivot[1], P.pivot[2]); this.root.add(g); part(o.paint, m.leg, g); part(o.metal, m.chrome, g); part(o.link, m.leg, g); if (o.hose) part(o.hose, m.dark, g); const w = new T.Group(); w.position.y = o.axle; part(o.wheel.tyre, m.tyre, w); part(o.wheel.hub, m.hub, w); part(o.wheel.bolt, m.chrome, w); g.add(w); return { g, w }; };
    this.nose = make(G.nose, NOSE, 0); this.noseLamps = G.nose.lamps;
    for (const s of [1, -1]) { const mir = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v?.isBufferGeometry ? mirror(v) : v])), l = make(s > 0 ? G.main : { ...mir(G.main), wheel: G.main.wheel }, MAIN, MAIN.x * s); part(s > 0 ? G.main.door : mirror(G.main.door), m.white, l.g); this.legs.push({ ...l, s }); }
    const bay = noseBay(); this.bay = part(bay.hole, m.dark, this.root); this.bay.castShadow = false; this.bayDoors = bay.doors.map((d, i) => ({ ...hinged([part(d.geo, m.white, this.root)], d.hinge[0], d.hinge[1], this.root), s: i ? 1 : -1 }));
  }
  lights(shark) {
    const map = glowTex(), lamp = (name, color, p, size, parent = this.root) => { const bulb = new T.Mesh(new T.SphereGeometry(.055, 14, 10), new T.MeshStandardMaterial({ color: '#cfd4d6', emissive: color, emissiveIntensity: 0, roughness: .2 })), s = new T.Sprite(new T.SpriteMaterial({ map, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false })); bulb.position.set(...p); s.position.set(...p); s.renderOrder = 9; parent.add(bulb, s); this.lamps.push({ name, bulb, s, size }); };
    this.lamps = []; const r = shark.root, up = skin(16.2, 90, .05), dn = [0, -2.5, 15.2];
    for (const s of [1, -1]) { lamp('nav', s > 0 ? '#1dff5c' : '#ff2414', [r[0] * s, r[1], r[2] - .03], 1.1); lamp('strobe', '#eaf2ff', [(r[0] + .1) * s, r[1] + .02, r[2] + .35], 3.4); lamp('land', '#fff2dc', [2.35 * s, wingAt(2.35, .02, -1)[1] - .02, wingAt(2.35, 0, 1)[2] - .05], 2.6); }
    lamp('nav', '#ffffff', [0, .93, LEN + .03], .9); lamp('strobe', '#eaf2ff', [0, .78, LEN + .02], 2.8); lamp('beacon', '#ff2010', up, 2.2); lamp('beacon', '#ff2010', dn, 2.2); for (const p of this.noseLamps) lamp('taxi', '#fff2dc', p, 1.6, this.nose.g);
  }
  /* Put every moving part where the current state says. Angles in degrees. */
  pose(c = { pitch: 0, roll: 0, yaw: 0 }) {
    const s = this.s, f = s.flap; this.flaps.forEach((h, i) => h.set(f * 35, 0, -.16 * f, mix(0, i % 2 ? .52 : .72, Math.min(1, f * 1.5)))); this.slats.forEach(h => h.set(-s.slat * 25, 0, -.1 * s.slat, -.24 * s.slat));
    const [R, L] = this.ailerons; R.set(-c.roll * 22 + f * 5); L.set(c.roll * 22 + f * 5); this.elevators.forEach(e => e.set(-c.pitch * (c.pitch > 0 ? 30 : 17))); this.rudder.set(c.yaw * 25);
    this.spoilers.forEach(p => { const up = (p.left ? -c.roll : c.roll) > .15 && p.i > 0 ? Math.abs(c.roll) * 25 : 0; p.set(-Math.max(up, s.spoil * 48)); });
    this.doors.forEach(d => { d.p.quaternion.setFromAxisAngle(d.axis, s.rev * -1.0); d.hole.visible = s.rev > .01; });
    const g = s.gear, k = Math.min(1, (1 - g) * 1); this.nose.g.rotation.x = k * 1.75; this.nose.g.visible = g > .02; this.legs.forEach(l => { l.g.rotation.z = -l.s * k * 1.5; l.g.visible = g > .02; }); const open = Math.min(1, g * 6); this.bay.visible = open > .02; this.bayDoors.forEach(d => d.set(d.s * open * 88));
  }
  /* want: { flap 0..1, slat 0..1, gear 0..1, spoil 0..1, rev 0..1, fan rad/s, roll m/s }, ctl: pilot inputs -1..1 */
  update(dt, want, ctl, lamps, night, eff) {
    const s = this.s, go = (k, rate) => { s[k] += cl(want[k] - s[k], -rate * dt, rate * dt); }; go('flap', .09); go('slat', .12); go('gear', .125); go('spoil', 1.1); go('rev', .7); this.pose(ctl);
    for (const f of this.fans) { f.a = (f.a + want.fan * dt) % (Math.PI * 2); f.fan.rotation.z = -f.a; const b = cl((want.fan - 12) / 40); f.blur.material.opacity = b * .72; f.blades.visible = b < .95; }
    const turn = tyreTurn(want.roll) * dt; for (const l of [this.nose, ...this.legs]) l.w.rotation.x -= turn;
    const t = eff % 1.1, on = { nav: lamps.nav, strobe: lamps.strobe && (t < .05 || t > .13 && t < .18), beacon: lamps.bcn && (eff % 1) < .14, land: lamps.land, taxi: lamps.taxi && s.gear > .9 };
    this.pane.emissiveIntensity = night && lamps.cabin ? .5 : 0;
    for (const l of this.lamps) { const k = on[l.name] ? 1 : 0; l.bulb.material.emissiveIntensity = k * (night ? 14 : 5); l.s.visible = !!k; l.s.scale.setScalar(l.size * (night ? 1 : .5)); l.s.material.opacity = night ? 1 : .7; }
  }
}
export { GROUND, LEN, MAIN, NOSE };
