/* Heydar Aliyev International Airport (UBBB). Order matters: stands first, then paint, solids, and finally the baked shadow and light maps. */
import * as T from 'three';
import { getJSON, tile } from './common.js';
import { heightAt } from './terrain.js';
import { inside, O } from './build.js';
import { buildGround, pointsLocal } from './ubbb-ground.js';
import { buildTerminals } from './ubbb-buildings.js';
import { buildTraffic, buildTug, PLAYER, poses } from './ubbb-traffic.js';
import { bakeLights } from './bake.js';
export async function buildBaku(root) {
  const [A, asphalt, concrete] = await Promise.all([getJSON('world/ubbb.json'), tile('textures/asphalt_d.webp', true), tile('textures/concrete_d.webp', true)]), group = new T.Group(); group.position.set(O.x, 0, O.z); group.updateMatrix(); group.matrixAutoUpdate = false; root.add(group);
  poses(A); const G = buildGround(root, A, asphalt, concrete, group), B = buildTerminals(group, A), N = buildTraffic(group, A, G); bakeLights();
  const lamps = pointsLocal(group, [...A.lampPoints, ...A.floods, [...A.towerTop, [1, .05, .03], 2.2], [...A.mastTop, [1, .05, .03], 1.8]]); lamps.visible = false;
  let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647, trees = [...A.trees]; for (const p of A.wood) { const xs = p.map(q => q[0]), zs = p.map(q => q[1]); for (let x = Math.min(...xs); x < Math.max(...xs); x += 7) for (let z = Math.min(...zs); z < Math.max(...zs); z += 7) { const X = x + R() * 5, Z = z + R() * 5; if (R() < .8 && inside(p, X, Z)) trees.push([X, Z]); } } for (const p of A.rows) for (let i = 0; i < p.length - 1; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); for (let d = 0; d < l; d += 6) trees.push([p[i][0] + (p[i + 1][0] - p[i][0]) * d / l, p[i][1] + (p[i + 1][1] - p[i][1]) * d / l]); }
  const box = [2450, 520, 5300, 2650], hard = [...A.apron.map(a => a.p), ...A.parking, A.t1, A.t2[0]], skip = (x, z) => x > box[0] && x < box[2] && z > box[1] && z < box[3], ok = trees.filter(([x, z]) => !hard.some(p => inside(p, x, z)) && !A.roads.some(r => r.p.some((q, i) => { const b = r.p[i + 1]; if (!b) return false; const u = b[0] - q[0], v = b[1] - q[1], t = Math.min(1, Math.max(0, ((x - q[0]) * u + (z - q[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - q[0] - u * t, z - q[1] - v * t) < r.w / 2 + 1.5; })));
  const st = A.stands.find(s => s.ref === PLAYER).pose; const near = (t, x, z, w) => t.p.some((q, i) => { const b = t.p[i + 1]; if (!b) return false; const u = b[0] - q[0], v = b[1] - q[1], k = Math.min(1, Math.max(0, ((x - q[0]) * u + (z - q[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - q[0] - u * k, z - q[1] - v * k) < w; });
  const paved = (x, z) => G.onApron(x, z) || A.taxi.some(t => near(t, x, z, t.w / 2)), atStand = (x, z, hdg) => A.stands.some(s => s.pose && Math.hypot(s.pose.x - s.pose.dx * 16.6 - x, s.pose.z - s.pose.dz * 16.6 - z) < 7 && s.pose.dx * Math.sin(hdg / 57.29578) - s.pose.dz * Math.cos(hdg / 57.29578) > .93);
  return { paved, atStand, near: N.near, setBridge: N.setBridge, tug: buildTug(group), A, extra: B.extra, box, trees: ok, skip, lamps, stand: { ...st, hdg: (Math.atan2(st.dx, -st.dz) * 180 / Math.PI + 360) % 360 }, info: { ...N, trees: ok.length, holds: A.holds.length } };
}
