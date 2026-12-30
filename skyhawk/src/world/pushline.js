/* Lines on the ground during pushback: yellow is the way to the taxiway, blue is where the main wheels go with the present steering (red when stopped by an obstacle). */
import * as T from 'three';
import { LAYER, UNIT } from './common.js';
import { heightAt } from './terrain.js';
export class PushLine {
  constructor(world) { this.world = world; this.a = this.mesh('#ffc21a', 30); this.b = this.mesh('#35b8ff', 31); }
  mesh(color, order) { const m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -80 * UNIT, side: T.DoubleSide, toneMapped: false })); m.layers.set(LAYER); m.renderOrder = order; m.visible = false; m.frustumCulled = false; this.world.add(m); return m; }
  put(m, pts, w, arrow) {
    m.visible = !!pts; if (!pts) return; const [ox, oz] = pts[0], pos = [], idx = [], v = (x, z) => pos.push(x - ox, heightAt(x, z) + .07, z - oz) / 3 - 1;
    pts.forEach(([x, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2; v(x + nx, z + nz); v(x - nx, z - nz); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    if (arrow) { const [x, z] = pts.at(-1), [a, b] = pts.at(-2), l = Math.hypot(x - a, z - b), dx = (x - a) / l, dz = (z - b) / l, i = v(x - dz * w * 2.5, z + dx * w * 2.5); v(x + dz * w * 2.5, z - dx * w * 2.5); v(x + dx * w * 5, z + dz * w * 5); idx.push(i, i + 1, i + 2); }
    m.geometry.dispose(); m.geometry = new T.BufferGeometry(); m.geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); m.geometry.setIndex(idx); m.position.set(ox, 0, oz);
  }
  /* own: the green line after the landing, wider and unlike the yellow paint on the ground */
  route(pts, own = false) { this.a.material.color.set(own ? '#22e06a' : '#ffc21a'); this.put(this.a, pts, own ? 1.7 : .9, true); }
  ahead(pts, bad) { this.b.material.color.set(bad ? '#ff3b30' : '#35b8ff'); this.put(this.b, pts, .45, true); }
}
