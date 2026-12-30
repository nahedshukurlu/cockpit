/* Great-circle geometry. The flight takes place on a flat map centred on Baku (azimuthal equidistant): distances and directions from the centre are exact, and near Baku it agrees with the terrain.
   Far from the centre map north and true north differ by a few degrees; turn() gives that angle. */
const R = 6378137, D = Math.PI / 180, LAT = 40.4755 * D, LON = 50.012 * D, SL = Math.sin(LAT), CL = Math.cos(LAT);   // same centre and scale as tools/make-world.py
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), w360 = a => (a % 360 + 360) % 360;
export const wrap = d => ((d + 180) % 360 + 360) % 360 - 180;
export const distance = (a, b) => { const f = a[0] * D, g = b[0] * D, u = Math.sin((g - f) / 2), v = Math.sin((b[1] - a[1]) * D / 2); return 2 * R * Math.asin(Math.min(1, Math.sqrt(u * u + Math.cos(f) * Math.cos(g) * v * v))); };
/* First direction of the great circle from a to b, degrees true. */
export const bearing = (a, b) => { const f = a[0] * D, g = b[0] * D, l = (b[1] - a[1]) * D; return w360(Math.atan2(Math.sin(l) * Math.cos(g), Math.cos(f) * Math.sin(g) - Math.sin(f) * Math.cos(g) * Math.cos(l)) / D); };
export const offset = (a, brg, dist) => { const f = a[0] * D, t = brg * D, d = dist / R, s = Math.sin(f) * Math.cos(d) + Math.cos(f) * Math.sin(d) * Math.cos(t); return [Math.asin(s) / D, a[1] + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(f), Math.cos(d) - Math.sin(f) * s) / D]; };
/* Around Sabiha Gokcen the game uses that airport's own local map (src/ltfj/frame.js): { ll(x, z), xz(lat, lon) }, north straight up. null: the Baku map. */
let F = null; export const useFrame = f => { F = f; };
export const toLL = (x, z) => { if (F) return F.ll(x, z); const r = Math.hypot(x, z); if (r < 1e-6) return [LAT / D, LON / D]; const c = r / R, s = Math.sin(c), k = Math.cos(c); return [Math.asin(cl(k * SL - z * s * CL / r, -1, 1)) / D, (LON + Math.atan2(x * s, r * CL * k + z * SL * s)) / D]; };
export const toXZ = ([lat, lon]) => { if (F) return F.xz(lat, lon); const f = lat * D, l = lon * D - LON, c = Math.acos(cl(SL * Math.sin(f) + CL * Math.cos(f) * Math.cos(l), -1, 1)), k = c < 1e-9 ? 1 : c / Math.sin(c); return [R * k * Math.cos(f) * Math.sin(l), -R * k * (CL * Math.sin(f) - SL * Math.cos(f) * Math.cos(l))]; };
/* Degrees to add to a map direction to get the true direction at x, z. */
export const turn = (x, z) => { if (F) return 0; const p = toLL(x, z), n = toXZ([p[0] + .01, p[1]]); return -Math.atan2(n[0] - x, -(n[1] - z)) / D; };
export const trueOf = (h, x, z) => w360(h + turn(x, z)), mapOf = (h, x, z) => w360(h - turn(x, z));
