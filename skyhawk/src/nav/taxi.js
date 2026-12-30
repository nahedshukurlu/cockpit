/* The way from the runway to a stand along the taxiway centre lines. No rendering. */
const R = 180 / Math.PI, wrap = d => ((d + 540) % 360 + 360) % 360 - 180;
const near = (p, a, b) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1))); return [Math.hypot(p[0] - a[0] - u * t, p[1] - a[1] - v * t), t]; };
export class Taxi {
  /* lines: polylines [[x, z], ...]. Ends that lie on another line are joined to it. */
  constructor(lines) {
    this.n = []; this.e = []; const cell = new Map(), id = p => { const i = Math.round(p[0] / 4), j = Math.round(p[1] / 4); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const k of cell.get(`${i + a},${j + b}`) || []) if (Math.hypot(this.n[k][0] - p[0], this.n[k][1] - p[1]) < 2.5) return k; this.n.push(p); this.e.push([]); const c = `${i},${j}`, k = this.n.length - 1; cell.has(c) ? cell.get(c).push(k) : cell.set(c, [k]); return k; };
    const ends = lines.flatMap(p => [p[0], p.at(-1)]); for (const p of lines) for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .5) continue; const cut = ends.map(q => [q, ...near(q, a, b)]).filter(([, d, t]) => d < 3 && t * L > 2.5 && (1 - t) * L > 2.5).sort((x, y) => x[2] - y[2]).map(x => x[0]), c = [a, ...cut, b]; for (let k = 1; k < c.length; k++) { const u = id(c[k - 1]), v = id(c[k]); if (u === v) continue; const l = Math.hypot(this.n[u][0] - this.n[v][0], this.n[u][1] - this.n[v][1]); this.e[u].push([v, l]); this.e[v].push([u, l]); } }
  }
  /* Shortest way without sharp turns. start: node indexes with the direction to leave in; end: point. ban(x, z): places not to use. */
  way(starts, end, ban = () => false) {
    const goal = this.n.reduce((b, p, i) => { const d = Math.hypot(p[0] - end[0], p[1] - end[1]); return d < b[0] ? [d, i] : b; }, [1e9, -1]); if (goal[0] > 5) return null;
    const best = new Map(), open = starts.map(s => ({ i: s.i, h: s.h, c: s.c || 0, from: null })); while (open.length) {
      let m = 0; for (let k = 1; k < open.length; k++) if (open[k].c < open[m].c) m = k; const o = open.splice(m, 1)[0], key = o.i + ':' + Math.round(o.h / 20); if (best.has(key)) continue; best.set(key, o); if (o.i === goal[1]) { const p = []; for (let q = o; q; q = q.from) p.unshift(this.n[q.i]); return { p, length: o.c }; }
      for (const [j, l] of this.e[o.i]) { const a = this.n[o.i], b = this.n[j], h = Math.atan2(b[0] - a[0], -(b[1] - a[1])) * R, t = Math.abs(wrap(h - o.h)); if (t > (l < 6 ? 50 : 62) || o.from && ban(...b)) continue; open.push({ i: j, h, c: o.c + l + t * .4, from: o }); } } return null;
  }
}
/* Even points along a way, for the ground line and the turn commands. */
export const even = (p, step = 6) => { const o = [p[0]]; let need = step; for (let i = 1; i < p.length; i++) { let [x, z] = p[i - 1]; const [a, b] = p[i]; let l = Math.hypot(a - x, b - z); while (l >= need) { x += (a - x) * need / l; z += (b - z) * need / l; o.push([x, z]); l -= need; need = step; } need -= l; } o.push(p.at(-1)); return o; };
