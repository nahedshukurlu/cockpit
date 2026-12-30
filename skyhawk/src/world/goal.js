/* The place where the mission ends: a green box on the ground, a stop bar where the nose wheel comes to rest and a light beam that is seen from far away. They glow by themselves and give no light. */
import * as T from 'three';
import { LAYER } from './common.js';
import { heightAt } from './terrain.js';
export class Goal {
  constructor(world) {
    const g = this.g = new T.Group(); g.visible = false; world.add(g); const mat = (o, col = [.05, .85, .3]) => new T.MeshBasicMaterial({ color: new T.Color(...col), transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -40 }), flat = (w, l, x, z, m) => { const q = new T.Mesh(new T.PlaneGeometry(w, l).rotateX(-Math.PI / 2), m); q.position.set(x, .12, z); g.add(q); };
    const line = mat(.95); this.fill = mat(.2); flat(36, 42, 0, 17, this.fill); for (const x of [-18, 18]) flat(.8, 42, x, 17, line); for (const z of [-4, 38]) flat(36.8, .8, 0, z, line);
    const geo = new T.CylinderGeometry(3, 3, 90, 24, 1, true).translate(0, 45, 0), a = geo.attributes.position, c = new Float32Array(a.count * 4); for (let i = 0; i < a.count; i++) c.set([.05, .85, .3, a.getY(i) > 40 ? 0 : .55], i * 4); geo.setAttribute('color', new T.BufferAttribute(c, 4)); this.beam = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); this.beam.position.z = -14; g.add(this.beam); g.traverse(o => { o.layers.set(LAYER); o.renderOrder = 32; o.frustumCulled = false; });
  }
  /* p: { x, z, dx, dz } the end of the stand line with its direction, or null */
  set(p) { this.g.visible = !!p; if (!p) return; this.g.position.set(p.x, heightAt(p.x, p.z), p.z); this.g.rotation.y = Math.atan2(-p.dx, -p.dz); }
  update(t) { if (this.g.visible) { const k = .5 + .5 * Math.sin(t * 3); this.fill.opacity = .06 + .1 * k; } }
}
