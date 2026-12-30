/* Sabiha Gokcen on its own page: the flat map of stage 1 to check positions, and the built airport in the fixed views that every stage repeats. Data: tools/make-ltfj.mjs */
import * as T from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { DEPTH, LAYER } from '../world/common.js';
import { ll, xz } from './frame.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), B = import.meta.env.BASE_URL, R = Math.PI / 180;
const COL = { both: '#4fe3c1', aip: '#ffd84a', osm: '#ff8a5c', rwy: '#ffffff', bld: '#8fb7ff', hold: '#ff4d4d', apron: '#c9a6ff', works: '#b98a5a' };
const SRC = { both: 'AIP və OSM', aip: 'yalnız AIP xəritəsi', osm: 'yalnız OSM, AIP-də yoxdur' };
const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, stencil: true, ...DEPTH, powerPreference: 'high-performance' }); renderer.info.autoReset = false;
const scene = new T.Scene(), world = new T.Group(), ortho = new T.OrthographicCamera(-1, 1, 1, -1, 1, 9000), HAZE = new T.Color('#a9bdcf'); scene.background = HAZE; scene.add(world); ortho.layers.enable(LAYER); ortho.up.set(0, 0, -1);
const groups = {}, NAMES = { sat: 'Peyk şəkli', rwy: 'Zolaqlar', taxi: 'Taksi yolları', apron: 'Apronlar', stand: 'Dayanacaqlar', bld: 'Binalar və körpülər', hold: 'Gözləmə nöqtələri', works: 'Tikilən yollar (OSM)', text: 'Yazılar' };
let D, view = 'map', rw = '06R', dist = 2000, night = false, W = null, map = { x: 300, z: 150, h: 3900 }, labels = [], pit = null, dirty = 1;
for (const k of Object.keys(NAMES)) world.add(groups[k] = Object.assign(new T.Group(), { name: k }));

/* Everything lies on one plane, so drawing order decides what is on top and nothing can flicker. */
const basic = (o, order) => ({ m: new T.MeshBasicMaterial({ depthTest: false, depthWrite: false, side: T.DoubleSide, ...o }), order });
function put(g, geo, { m, order }) { const o = new T.Mesh(geo, m); o.renderOrder = order; o.layers.set(LAYER); o.frustumCulled = false; groups[g].add(o); return o; }
function lines(g, list, color, width, order, closed) { const p = []; for (const l of list) for (let i = 0; i < l.length - (closed ? 0 : 1); i++) { const a = l[i], b = l[(i + 1) % l.length]; p.push(a[0], 0, a[1], b[0], 0, b[1]); } if (!p.length) return; const o = new LineSegments2(new LineSegmentsGeometry().setPositions(p), new LineMaterial({ color, linewidth: width, depthTest: false, depthWrite: false, fog: false })); o.renderOrder = order; o.layers.set(LAYER); o.frustumCulled = false; groups[g].add(o); }
const poly = list => { const p = [], ix = []; for (const l of list) { const n = p.length / 3; for (const [x, z] of l) p.push(x, 0, z); for (const f of T.ShapeUtils.triangulateShape(l.map(a => new T.Vector2(...a)), [])) ix.push(...f.map(i => i + n)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
/* Strips of real width; the stencil paints each pixel once, so crossings do not get darker. */
const ribbon = list => { const p = [], tri = (...a) => { for (const [x, z] of a) p.push(x, 0, z); }; for (const { p: l, w } of list) for (let i = 0; i < l.length; i++) { const [x, z] = l[i], h = w / 2; for (let k = 0; k < 12; k++) tri([x, z], [x + h * Math.cos(k * 30 * R), z + h * Math.sin(k * 30 * R)], [x + h * Math.cos((k + 1) * 30 * R), z + h * Math.sin((k + 1) * 30 * R)]); if (!i) continue; const [a, b] = l[i - 1], L = Math.hypot(x - a, z - b) || 1, u = -(z - b) / L * h, v = (x - a) / L * h; tri([a + u, b + v], [a - u, b - v], [x + u, z + v]); tri([x + u, z + v], [a - u, b - v], [x - u, z - v]); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return g; };
const mid = l => { const L = l.slice(1).map((p, i) => Math.hypot(p[0] - l[i][0], p[1] - l[i][1])), h = L.reduce((a, b) => a + b, 0) / 2; let s = 0; for (let i = 0; i < L.length; i++) { if (s + L[i] >= h) { const t = (h - s) / (L[i] || 1); return [0, 1].map(k => l[i][k] + (l[i + 1][k] - l[i][k]) * t); } s += L[i]; } return l[0]; }, avg = l => [0, 1].map(k => l.reduce((s, p) => s + p[k], 0) / l.length), len = l => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);
const seg = (l, x, z, closed) => { let m = 1e9; for (let i = closed ? 0 : 1; i < l.length; i++) { const [a, b] = l[(i || l.length) - 1], u = l[i][0] - a, v = l[i][1] - b, t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); m = Math.min(m, Math.hypot(x - a - u * t, z - b - v * t)); } return m; };
const inside = (l, x, z) => { let k = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [c, d] = l[j]; if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) k = !k; } return k; };
const end = n => { const r = D.runways.find(r => r.ref.includes(n)), i = r.ref.split('/').indexOf(n), a = i ? r.b : r.a, b = i ? r.a : r.b, L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; return { a, dx, dz, hdg: (Math.atan2(dx, -dz) / R + 360) % 360, papi: r.papi[i], w: r.w, i, ele: i ? r.eb : r.ea, rdh: r.ref === '06L/24R' ? [17.4, 17.1][i] : 16.8 }; };

async function start() {
  const [data, tex] = await Promise.all([fetch(B + 'world/ltfj.json').then(r => r.json()), new T.TextureLoader().loadAsync(B + 'world/ltfj_sat.webp'), document.fonts.load('700 13px Arimo')]); D = data;
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); const flat = (s, m) => { const g = new T.PlaneGeometry(s, s); g.rotateX(-Math.PI / 2); return put('sat', g, m); };
  flat(90000, basic({ color: '#6f6a5c' }, 0)); flat(10240, basic({ map: tex }, 1));
  lines('apron', D.aprons.map(a => a.p), COL.apron, 1.5, 4, true); put('apron', poly(D.aprons.map(a => a.p)), basic({ color: COL.apron, transparent: true, opacity: .1 }, 3));
  const st = { stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp }; put('taxi', ribbon(D.taxi.filter(t => t.w)), basic({ color: COL.both, transparent: true, opacity: .26, ...st }, 5)).userData.fill = 1;
  for (const s of ['both', 'osm']) lines('taxi', D.taxi.filter(t => t.src === s).map(t => t.p), COL[s], 1.4, 6);
  lines('works', D.works, COL.works, 2, 6);
  for (const r of D.runways) { const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), ux = (r.b[0] - r.a[0]) / L, uz = (r.b[1] - r.a[1]) / L, box = (s0, s1, h) => [[s0, -h], [s1, -h], [s1, h], [s0, h]].map(([s, o]) => [r.a[0] + ux * s - uz * o, r.a[1] + uz * s + ux * o]); r.box = box(0, L, r.w / 2); put('rwy', poly([r.box]), basic({ color: '#fff', transparent: true, opacity: .16 }, 7)); lines('rwy', [r.box], COL.rwy, 2.4, 8, true); lines('rwy', [[r.a, r.b]], COL.rwy, 1, 8); if (r.stopway) lines('rwy', [box(-r.stopway, 0, 30), box(L, L + r.stopway, 30)], COL.aip, 1.4, 8, true); }
  for (const s of ['both', 'aip', 'osm']) lines('stand', D.stands.filter(t => t.src === s).map(t => t.p), COL[s], 1.8, 9); lines('stand', D.lines, COL.osm, .9, 8);
  lines('bld', D.buildings.filter(b => b.k === 'plain').map(b => b.p), COL.bld, 1, 10, true); lines('bld', D.buildings.filter(b => b.k !== 'plain' && b.src === 'osm').map(b => b.p), COL.bld, 2.4, 11, true); lines('bld', D.buildings.filter(b => b.src === 'aip').map(b => b.p), COL.aip, 2.4, 11, true); lines('bld', D.bridges, COL.bld, 2, 11);
  { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(D.holds.flatMap(p => [p[0], 0, p[1]]), 3)); const o = new T.Points(g, new T.PointsMaterial({ color: COL.hold, size: 7, sizeAttenuation: false, depthTest: false, fog: false })); o.renderOrder = 12; o.layers.set(LAYER); o.frustumCulled = false; groups.hold.add(o); }
  makeLabels(); ui(); addEventListener('resize', size); size();
  $('credit').textContent = '© OpenStreetMap contributors (ODbL) | Contains modified Copernicus Sentinel data 2026 | Faktlar: DHMİ AIP Türkiyə';
  if (['06L', '24R', '06R', '24L'].includes(q.get('rw'))) rw = q.get('rw'); if (q.has('d')) dist = +q.get('d'); if (q.has('night')) { night = true; $('night').setAttribute('aria-pressed', true); } $('rw').value = rw; $('dist').value = dist; if (q.has('noui')) document.body.classList.add('bare'); for (const k of (q.get('off') || '').split(',')) if (groups[k]) toggle(k, false);
  await go(Object.keys(TABS).includes(q.get('v')) ? q.get('v') : 'map'); renderer.setAnimationLoop(frame); $('load').classList.add('done'); document.body.dataset.ready = 1; window.__m = { D, go, map, set: o => { Object.assign(map, o); dirty = 1; }, ll, xz, get pit() { return pit; }, get W() { return W; }, renderer };
  stream().then(s => { if (s) { $('credit').textContent = s + $('credit').textContent; dirty = 1; } });
}
function makeLabels() {
  const add = (g, t, p, c, pr, px = 12) => labels.push({ g, t, p, c, pr, px });
  for (const r of D.runways) { const [a, b] = r.ref.split('/'); add('rwy', a, r.a, '#fff', 0, 17); add('rwy', b, r.b, '#fff', 0, 17); }
  const done = new Set(); for (const t of [...D.taxi].sort((a, b) => len(b.p) - len(a.p))) if (t.ref && !done.has(t.ref)) { done.add(t.ref); add('taxi', t.ref, mid(t.p), COL[t.src], 2, 13); }
  const big = { terminal: 1, tower: 1, oldtower: 1, hangar: 1, cargo: 1 }; for (const b of D.buildings) if (big[b.k]) add('bld', b.k === 'tower' ? 'Yeni qüllə' : b.k === 'oldtower' ? 'Köhnə qüllə' : b.name || 'Anqar', avg(b.p), b.src === 'aip' ? COL.aip : '#c4d8ff', b.k === 'tower' ? .5 : 1, 12);
  for (const a of D.aprons) if (a.ref) add('apron', /^(\d|GA)/.test(a.ref) ? 'Apron ' + a.ref : a.ref, avg(a.p), '#dfc9ff', 1.5, 13);
  for (const s of D.stands) add('stand', s.ref, s.p.at(-1), COL[s.src], /[ABLR]$/.test(s.ref) ? 4 : 3, 11); labels.sort((a, b) => a.pr - b.pr);
}
const pv = new T.Vector3(), g2 = $('names').getContext('2d');
function drawNames(cam) {
  const w = innerWidth, h = innerHeight; g2.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); g2.clearRect(0, 0, w, h); if (!groups.text.visible || view !== 'map') return; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineJoin = 'round'; g2.strokeStyle = 'rgba(8,10,13,.85)'; const used = [];
  for (const l of labels) { if (!groups[l.g].visible) continue; pv.set(l.p[0], 0, l.p[1]).project(cam); if (pv.z > 1 || Math.abs(pv.x) > 1.05 || Math.abs(pv.y) > 1.05) continue; const x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * h; g2.font = `700 ${l.px}px Arimo`; const W = g2.measureText(l.t).width / 2 + 3, H = l.px / 2 + 2; if (used.some(u => Math.abs(u[0] - x) < u[2] + W && Math.abs(u[1] - y) < u[3] + H)) continue; used.push([x, y, W, H]); g2.lineWidth = 3.5; g2.strokeText(l.t, x, y); g2.fillStyle = l.c; g2.fillText(l.t, x, y); }
}
const TABS = { map: 'Xəritə', aerial: 'Havadan', approach: 'Yaxınlaşma', runway: 'Zolaq', apron: 'Apron', terminal: 'Terminal', kerb: 'Giriş tərəfi', old: 'Köhnə terminal', tower: 'Qüllə', hangars: 'Anqarlar' };
function toggle(k, on) { groups[k].visible = on; const c = document.querySelector(`[data-k=${k}]`); if (c) c.checked = on; dirty = 1; }
function ui() {
  for (const [k, t] of Object.entries(TABS)) { const b = document.createElement('button'); b.textContent = t; b.dataset.v = k; b.onclick = () => go(k); $('tabs').append(b); }
  for (const [k, t] of Object.entries(NAMES)) { const l = document.createElement('label'), c = document.createElement('input'); c.type = 'checkbox'; c.checked = true; c.dataset.k = k; c.onchange = () => toggle(k, c.checked); l.append(c, t); $('layers').append(l); }
  for (const [c, t] of [[COL.both, 'AIP və OSM üst-üstə düşür'], [COL.aip, 'AIP xəritəsindən ölçülüb (±7 m)'], [COL.osm, 'yalnız OSM, təsdiqlənməyib'], [COL.bld, 'bina (OSM)'], [COL.hold, 'gözləmə nöqtəsi (OSM)']]) { const d = document.createElement('div'), i = document.createElement('i'); i.style.background = c; d.append(i, t); $('legend').append(d); }
  for (const n of ['06L', '24R', '06R', '24L']) $('rw').add(new Option(n)); $('rw').onchange = e => { rw = e.target.value; go(view); }; $('night').onclick = () => { night = !night; $('night').setAttribute('aria-pressed', night); W && pit.light(night); go(view); }; $('dist').oninput = e => { dist = +e.target.value; go(view); };
  const c = $('view'); let drag = null; const at = e => { const k = map.h / innerHeight; return [map.x + (e.clientX - innerWidth / 2) * k, map.z + (e.clientY - innerHeight / 2) * k]; };
  c.addEventListener('wheel', e => { e.preventDefault(); if (view !== 'map') return; const [x, z] = at(e), h = Math.min(11000, Math.max(120, map.h * Math.exp(e.deltaY * .0015))), k = h / map.h; map.x = x + (map.x - x) * k; map.z = z + (map.z - z) * k; map.h = h; dirty = 1; }, { passive: false });
  c.onpointerdown = e => { if (view === 'map') { drag = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); } }; c.onpointerup = c.onpointercancel = () => { drag = null; };
  c.onpointermove = e => { if (view !== 'map') return; if (drag) { const k = map.h / innerHeight; map.x -= (e.clientX - drag[0]) * k; map.z -= (e.clientY - drag[1]) * k; drag = [e.clientX, e.clientY]; dirty = 1; } const [x, z] = at(e); $('pos').textContent = info(x, z); };
}
/* What is under the pointer and where it comes from. */
function info(x, z) {
  const [la, lo] = ll(x, z), o = [`${la.toFixed(6)}, ${lo.toFixed(6)}`], lim = Math.max(6, map.h / innerHeight * 7); const r = D.runways.find(r => inside(r.box, x, z)); if (r) o.push(`Zolaq ${r.ref}: ${r.length} × ${r.w} m (AIP)`);
  const s = D.stands.map(s => [seg(s.p, x, z), s]).sort((a, b) => a[0] - b[0])[0]; if (s[0] < lim) o.push(`Dayanacaq ${s[1].ref} (${SRC[s[1].src]})${s[1].no ? '\nA320 üçün deyil: ' + s[1].no : ''}`);
  else { const t = D.taxi.map(t => [seg(t.p, x, z), t]).sort((a, b) => a[0] - b[0])[0]; if (t[0] < Math.max(lim, t[1].w / 2)) o.push(t[1].ref ? `Taksi yolu ${t[1].ref}: ${t[1].w ? 'eni ' + t[1].w + ' m, AIP' : 'eni məlum deyil, OSM'}` : 'Adsız taksi xətti (OSM)'); }
  const b = D.buildings.find(b => inside(b.p, x, z)); if (b) o.push(`${b.name || 'Bina'} (${b.src === 'aip' ? 'AIP xəritəsi' : 'OSM'})`); return o.join('\n');
}
async function go(v) {
  view = v; for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.v === v); $('rwbox').hidden = v !== 'approach' && v !== 'runway'; $('dbox').hidden = v !== 'approach'; $('dout').textContent = (dist / 1000).toFixed(1) + ' km'; if (v !== 'map') $('pos').textContent = '';
  $('night').hidden = v === 'map'; $('side').hidden = v !== 'map' && v !== 'approach' && v !== 'runway'; for (const k of ['layers', 'legend']) $(k).hidden = v !== 'map'; if (v === 'map') return void (dirty = 1);
  if (!W) await (loading ||= build()); if (v === 'approach' && !pit.cockpit) { wait('Kokpit yüklənir…'); await pit.cockpitOn(); wait(); } if (view !== v) return;
  const H = W.height, look = (p, t, f) => pit.look([p[0], p[1] + H(p[0], p[2]), p[2]], [t[0], t[1] + H(t[0], t[2]), t[2]], f), at = (u, y, w) => [u * .89968 + w * .43656, y, -u * .43656 + w * .89968];
  if (v === 'aerial') look([-900, 2300, 4300], [560, 0, 250], 46); if (v === 'apron') look([240, 150, -560], [760, 0, -960], 58);
  if (v === 'runway') { const e = end(rw); look([e.a[0] - e.dx * 130, 28, e.a[1] - e.dz * 130], [e.a[0] + e.dx * 900, 0, e.a[1] + e.dz * 900], 50); }
  if (v === 'terminal') look(at(735, 3.5, -420), at(905, 17, -610), 50); if (v === 'kerb') look(at(1250, 40, -960), at(960, 8, -770), 48); if (v === 'old') look(at(190, 4, -400), at(330, 6, -560), 55); if (v === 'tower') look(at(150, 4, 330), at(-60, 44, 556), 48); if (v === 'hangars') look(at(-150, 45, 120), at(-560, 6, 400), 52);
  if (v === 'approach') pit.place(end(rw), dist);
}
let loading = null; const wait = t => { $('loadtext').textContent = t || ''; $('load').classList.toggle('done', !t); };
async function build() { wait('Hava limanı qurulur…'); const [{ Flightdeck }, { buildLTFJ }] = await Promise.all([import('./deck.js'), import('./airport.js')]), g = new T.Group(); pit = new Flightdeck(renderer, g); size(); await pit.load(); W = await buildLTFJ(renderer, g, D); pit.light(night); size(); wait(); }
function size() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); $('names').width = w * devicePixelRatio; $('names').height = h * devicePixelRatio; pit?.size(w, h, Math.min(pr, 1.25)); dirty = 1; }
let last = 0, fps = 60;
function frame(t) {
  fps += (1000 / Math.max(1, t - last) - fps) * .05; last = t; window.__fps = fps; renderer.info.reset();
  if (view !== 'map') { g2.clearRect(0, 0, innerWidth * 2, innerHeight * 2); if (!W || !pit.eye || view === 'approach' && !pit.cockpit) return; W.update(pit.eye); return pit.render(t / 1000); }
  if (!dirty && !q.has('fps')) return; dirty = 0; const h = map.h / 2, w = h * innerWidth / innerHeight; Object.assign(ortho, { left: -w, right: w, top: h, bottom: -h }); ortho.position.set(map.x, 5000, map.z); ortho.lookAt(map.x, 0, map.z); ortho.updateProjectionMatrix();
  scene.updateMatrixWorld(); ortho.updateMatrixWorld(); renderer.setRenderTarget(null); renderer.autoClear = true; renderer.render(scene, ortho); drawNames(ortho);
}
/* Sharp imagery, only with a key in .env.local (VITE_ESRI_KEY). It is streamed and never stored. Tiles sit on their exact corners. */
async function stream() {
  const key = import.meta.env.VITE_ESRI_KEY, url = import.meta.env.VITE_IMAGERY_URL || (key ? 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=' + encodeURIComponent(key) : ''); if (!url) return '';
  const Z = 17, n = 2 ** Z, tx = lo => (lo / 360 + .5) * n, ty = la => (.5 - Math.asinh(Math.tan(la * R)) / (2 * Math.PI)) * n, lon = x => (x / n - .5) * 360, lat = y => Math.atan(Math.sinh((.5 - y / n) * 2 * Math.PI)) / R, S = 8, [n0, w0] = ll(-2400, -2300), [s0, e0] = ll(3400, 2500), X0 = Math.floor(tx(w0)), X1 = Math.ceil(tx(e0)), Y0 = Math.floor(ty(n0)), Y1 = Math.ceil(ty(s0)); let ok = 0, bad = 0; const blocks = []; for (let y = Y0; y < Y1; y += S) for (let x = X0; x < X1; x += S) blocks.push([x, y]);
  for (const [bx, by] of blocks) { const c = document.createElement('canvas'); c.width = c.height = S * 256; const g = c.getContext('2d'); let got = 0; await Promise.all(Array.from({ length: S * S }, async (_, i) => { const x = bx + i % S, y = by + (i / S | 0); try { const r = await fetch(url.replace('{z}', Z).replace('{x}', x).replace('{y}', y), { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw 0; g.drawImage(await createImageBitmap(await r.blob()), (i % S) * 256, (i / S | 0) * 256); got++; } catch { bad++; } })); ok += got; if (!ok && bad > 60) break; if (got < S * S) continue;
    const a = xz(lat(by), lon(bx)), b = xz(lat(by + S), lon(bx + S)), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const p = new T.PlaneGeometry(b[0] - a[0], b[1] - a[1]); p.rotateX(-Math.PI / 2); p.translate((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); put('sat', p, basic({ map: t }, 2)); dirty = 1; }
  return ok ? import.meta.env.VITE_IMAGERY_URL ? 'Test şəkli | ' : 'Powered by Esri | Esri, Maxar, Earthstar Geographics, GIS User Community | ' : 'Esri şəkli alınmadı, Sentinel-2 göstərilir | ';
}
start().catch(e => { console.error(e); $('loadtext').textContent = 'Yükləmə xətası: ' + e.message; });
