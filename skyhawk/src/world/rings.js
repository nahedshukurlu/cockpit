/* Rings that show the planned path in the climb and on the approach. They glow by themselves, give no light and cast no shadow. */
import * as T from 'three';
import { LAYER } from './common.js';
import { bearing, distance, offset, toXZ } from '../nav/geo.js';
export class Rings {
  constructor(root) { this.g = new T.Group(); root.add(this.g); this.geo = new T.TorusGeometry(110, 5, 10, 72); const m = c => new T.MeshBasicMaterial({ color: new T.Color(...c), transparent: true, opacity: .9, depthWrite: false }); this.next = m([.02, .62, .16]); this.rest = m([.03, .3, .8]); this.list = []; }
  /* from, to: distances flown along the route, metres */
  set(route, from, to, gap) {
    this.clear(); if (!route) return; for (let s = from; s <= to; s += gap) { let i = 0, a = 0; while (i < route.points.length - 1 && route.points[i].s < s) a = route.points[i++].s; const p = route.points[i], ll = offset(p.from, bearing(p.from, p.ll), Math.min(s - a, distance(p.from, p.ll))), [x, z] = toXZ(ll), [bx, bz] = toXZ(offset(ll, bearing(ll, p.ll), 50)); const m = new T.Mesh(this.geo, this.rest); m.layers.set(LAYER); m.position.set(x, route.planAlt(route.length - s), z); m.rotation.y = Math.atan2(bx - x, bz - z); this.g.add(m); this.list.push({ m, s, u: [bx - x, bz - z].map(v => v / 50) }); } }
  /* list: { x, y, z, ux, uz }: points on a straight path with its direction. */
  line(list, scale) { this.clear(); for (const o of list) { const m = new T.Mesh(this.geo, this.rest); m.layers.set(LAYER); m.position.set(o.x, o.y, o.z); m.rotation.y = Math.atan2(o.ux, o.uz); m.scale.setScalar(scale); this.g.add(m); this.list.push({ m, u: [o.ux, o.uz] }); } }
  clear() { for (const r of this.list) this.g.remove(r.m); this.list = []; }
  /* Returns true in the moment a ring is flown through. */
  update(p) { let hit = false; while (this.list.length) { const { m, u } = this.list[0], d = (p.x - m.position.x) * u[0] + (p.z - m.position.z) * u[1]; if (d < 0) break; if (Math.hypot(p.x - m.position.x, p.y - m.position.y, p.z - m.position.z) < 130 * m.scale.x) hit = true; this.g.remove(m); this.list.shift(); } this.list.forEach((r, i) => { r.m.material = i ? this.rest : this.next; r.m.visible = i < 6; }); return hit; }
}
