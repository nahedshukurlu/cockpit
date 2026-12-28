/* Paint of the fictional airline "Simurq Hava Yolları". Everything is drawn here; no real airline mark is used. */
import * as T from 'three';
import { LEN, degAt } from './fuselage.js';
export const TEAL = '#0c4a58', AMBER = '#f0902c', AQUA = '#2a93a0', WHITE = '#f3f5f5', REG = '4K-SIM';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c, srgb = true) => { const t = new T.CanvasTexture(c); t.anisotropy = 16; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };

/* Emblem: a rising bird made of three feathers. Unit square, y down. */
export function emblem(g, colors) {
  const f = (c, p) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); g.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); g.bezierCurveTo(p[8], p[9], p[10], p[11], p[0], p[1]); g.fill(); };
  f(colors[0], [.04, .9, .2, .45, .55, .2, .98, .04, .82, .42, .5, .72]); f(colors[1], [.16, .98, .4, .72, .66, .58, .96, .44, .8, .74, .52, .92]); f(colors[2], [.36, 1.02, .55, .9, .74, .84, .94, .78, .8, .96, .6, 1.04]);
}
export function fuselagePaint(max, windowZ) {
  const W = Math.min(8192, max), H = W / 4, [c, g] = canvas(W, H), X = z => z / LEN * W, Y = d => H * (1 - (((d % 360) + 360) % 360) / 360), PX = W / LEN, PD = H / 360, DEG = 57.3 / 2.03;
  g.fillStyle = WHITE; g.fillRect(0, 0, W, H); const sides = [1, -1], A = (d, s) => s > 0 ? d : 180 - d;
  // belly
  g.fillStyle = '#c3c8cb'; for (let y = 0; y < H; y++) { const d = (1 - (y + .5) / H) * 360, e = Math.abs(d - 270); if (e < 44) g.fillRect(X(3.2 + 7 * (e / 44) ** 2), y, W, 1); }
  // rear sweep: three curved bands that run up into the fin
  const band = (col, off) => { g.fillStyle = col; for (let y = 0; y < H; y++) { const d = (1 - (y + .5) / H) * 360, e = Math.asin(Math.sin(d / 57.29578)) * 57.29578, u = (90 - e) / 180; g.fillRect(X(27.1 + off + 5.2 * u ** 1.5), y, W, 1); } };
  band(AMBER, -.75); band(AQUA, -.4); band(TEAL, 0);
  // text and drawings in metres: x to the reader's right, y down, readable on both sides
  const on = (s, z, d, fn) => { g.save(); g.setTransform(s > 0 ? -PX : PX, 0, 0, (s > 0 ? 1 : -1) * PD * DEG, X(z), Y(A(d, s))); fn(s); g.restore(); };
  const text = (t, size, font, col, spacing = 0) => { g.fillStyle = col; g.font = `${font} 100px "Roboto Condensed"`; g.textBaseline = 'middle'; g.textAlign = 'center'; if ('letterSpacing' in g) g.letterSpacing = spacing + 'px'; g.save(); g.scale(size / 72, size / 72); g.fillText(t, 0, 0); g.restore(); if ('letterSpacing' in g) g.letterSpacing = '0px'; };
  for (const s of sides) {
    on(s, 11.0, 41, () => text('SİMURQ', 1.05, 700, TEAL, 9)); on(s, 15.75, 37, () => text('HAVA YOLLARI', .34, 700, AQUA, 6)); on(s, 7.5, 41, () => { g.scale(1.25, 1.25); g.translate(-.5, -.55); emblem(g, [AMBER, AQUA, TEAL]); });
    on(s, 26.2, -6, () => text(REG, .42, 700, TEAL, 4));
    // doors: outline, window, sill plate; then the overwing exits
    const door = (z, w, y0, y1, win) => { g.lineWidth = .028; g.strokeStyle = '#7d868a'; const d0 = degAt(z, y0), d1 = degAt(z, y1), h = (d1 - d0) / DEG; on(s, z, (d0 + d1) / 2, () => { g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, .12); g.stroke(); if (win) { g.fillStyle = '#20282c'; g.beginPath(); g.ellipse(0, -h * .2, .085, .12, 0, 0, 7); g.fill(); g.fillStyle = '#8b9499'; g.fillRect(-w * .32, h * .06, w * .28, .045); } }); };
    door(5.0, .84, -.53, 1.3, 1); door(29.75, .84, -.42, 1.36, 1); door(15.42, .54, -.18, .86); door(16.49, .54, -.18, .86);
    if (s > 0) { door(8.35, 1.83, -1.66, -.72); door(23.9, 1.83, -1.6, -.7); }
  }
  // skin joints: circumferential every few frames, lap joints along the length
  g.strokeStyle = 'rgba(70,84,90,.20)'; g.lineWidth = Math.max(1, .008 * PX); for (const z of [1.55, 4.1, 6.05, 9.2, 12.4, 15.0, 18.1, 20.8, 23.4, 26.0, 28.7, 31.4, 34.1, 35.9]) { g.beginPath(); g.moveTo(X(z), 0); g.lineTo(X(z), H); g.stroke(); } for (const d of [24, 62, 90, 118, 156, 205, 240, 300, 335]) { g.beginPath(); g.moveTo(X(4.1), Y(d)); g.lineTo(X(34.1), Y(d)); g.stroke(); }
  // faint streaks behind the belly drains
  const s0 = g.createLinearGradient(X(17), 0, X(27), 0); s0.addColorStop(0, 'rgba(60,55,48,0)'); s0.addColorStop(.3, 'rgba(60,55,48,.16)'); s0.addColorStop(1, 'rgba(60,55,48,0)'); g.fillStyle = s0; g.fillRect(X(17), Y(290), X(10), Y(250) - Y(290));
  return texture(c);
}
export function finPaint() {
  const [c, g] = canvas(2048, 2048), P = (z, y) => [(z - 28.5) / 9 * 2048, (1 - (y - 1) / 7) * 2048]; g.fillStyle = TEAL; g.fillRect(0, 0, 2048, 2048);
  const sweep = (col, a, b) => { g.fillStyle = col; g.beginPath(); g.moveTo(...P(28, 1.2 + a)); g.quadraticCurveTo(...P(33.4, 2.0 + a), ...P(37.6, 6.2 + a)); g.lineTo(...P(37.6, 6.2 + b)); g.quadraticCurveTo(...P(33.4, 2.0 + b), ...P(28, 1.2 + b)); g.fill(); }; sweep(AQUA, .1, .55); sweep(AMBER, .62, .82);
  g.save(); const [x, y] = P(33.35, 7.05); g.translate(x, y); g.scale(2.55 / 9 * 2048, 2.55 / 7 * 2048); emblem(g, [AMBER, '#ffffff', AQUA]); g.restore();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; for (const q of [3.1, 4.7, 6.3]) { g.beginPath(); g.moveTo(...P(28, q)); g.lineTo(...P(38, q)); g.stroke(); }
  return texture(c);
}
/* Wing skin: panel joints, fuel access panels, walkway limits. u = |x| / 18 m, v = (z - 12) / 12 m. */
export function wingPaint() {
  const [c, g] = canvas(4096, 2048), P = (x, z) => [x / 18 * 4096, (1 - (z - 12) / 12) * 2048], le = x => 12.4 + .52 * x, te = x => x < 6.4 ? 19.5 + .02 * x : 19.628 + (x - 6.4) * .298, at = (x, f) => P(x, le(x) + f * (te(x) - le(x)));
  g.fillStyle = '#bfc5c9'; g.fillRect(0, 0, 4096, 2048); const line = (pts, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); };
  g.fillStyle = '#b3babf'; g.beginPath(); for (let x = 0; x <= 16.9; x += .65) g.lineTo(...at(x, .15)); for (let x = 16.9; x >= 0; x -= .65) g.lineTo(...at(x, .57)); g.fill();
  for (let x = 2.4; x < 16.6; x += 1.32) line([at(x, .14), at(x, .575)], 'rgba(60,70,76,.28)', 2); for (const f of [.145, .36, .575]) line([0, 3, 6.4, 10, 16.8].map(x => at(x, f)), 'rgba(60,70,76,.4)', 2.5);
  for (let x = 3; x < 16; x += .66) { const [a, b] = at(x, .27); g.strokeStyle = 'rgba(60,70,76,.25)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(a, b, 36, 14, 0, 0, 7); g.stroke(); }
  line([at(2.0, .5), at(3.0, .5), at(3.0, .98)], '#3a4144', 7);
  return texture(c);
}
