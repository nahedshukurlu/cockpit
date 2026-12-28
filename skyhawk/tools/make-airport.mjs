/* OpenStreetMap extracts (docs/gyd-saw/data, ODbL) -> public/world/ubbb.json. Run: node tools/make-airport.mjs */
import fs from 'node:fs';
const LAT = 40.4755, LON = 50.012, R = 6378137, r = Math.PI / 180, K = Math.cos(LAT * r), D = 'docs/gyd-saw/data/';
const xz = (la, lo) => [(lo - LON) * r * R * K, -(Math.asinh(Math.tan(la * r)) - Math.asinh(Math.tan(LAT * r))) * R * K], f1 = v => Math.round(v * 10) / 10, P = g => g.map(p => xz(p.lat, p.lon).map(f1));
const air = JSON.parse(fs.readFileSync(D + 'osm-ubbb.json')).elements, ground = JSON.parse(fs.readFileSync(D + 'osm-ubbb-ground.json')).elements;
const BOX = [2300, 500, 5350, 2700], inBox = p => p.some(([x, z]) => x > BOX[0] && x < BOX[2] && z > BOX[1] && z < BOX[3]), open = p => { const a = p[0], b = p[p.length - 1]; return a[0] === b[0] && a[1] === b[1] ? p.slice(0, -1) : p; };
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2), mid = p => p.reduce((s, a) => [s[0] + a[0] / p.length, s[1] + a[1] / p.length], [0, 0]);
/* Runways: thresholds are the coordinates given in the mission brief (they match the paint in satellite images); pavement ends from the same check.
   Threshold elevations: OurAirports (metres), not the official AIP. a = first number's end. */
const rw = (ref, a, b, w, ea, eb, pre, post, dispB) => { const A = xz(...a), B = xz(...b); return { ref, a: A.map(f1), b: B.map(f1), w, ea, eb, padA: pre, padB: post, dispB }; };
const runways = [rw('16/34', [40.4910, 50.0305], [40.4560, 50.0415], 60, -4, -7, 88, 88, 0), rw('17/35', [40.4853, 50.0628], [40.4577, 50.0632], 45, 3, -4, 60, 60, 135)];
const by = id => { const e = air.find(e => e.id === id); return open(P(e.geometry)); }, rel = air.find(e => e.id === 19352764).members.map(m => open(P(m.geometry)));
const W = { main: 25 }; // OSM has no widths for most taxiways; drawn 23 m, aprons cover the rest
const taxi = air.filter(e => e.tags.aeroway === 'taxiway').map(e => ({ ref: e.tags.ref || '', w: +e.tags.width || 23, p: P(e.geometry) }));
const apron = air.filter(e => e.tags.aeroway === 'apron' && e.geometry).map(e => ({ ref: e.tags.ref || '', p: open(P(e.geometry)) }));
const stands = air.filter(e => e.tags.aeroway === 'parking_position' && e.geometry).map(e => ({ ref: e.tags.ref || '', p: P(e.geometry) }));
const bridges = air.filter(e => e.tags.aeroway === 'jet_bridge').map(e => P(e.geometry));
const special = { t1: 372129341, tower: 424764011, towerBase: 424764010, hotel: 637637371, vip: 442772646, vipHall: 442772860, busRoof: 637637403, gateRoof: 333134079, domeW: 637641246, domeE: 637641247, canopy: 1414997919 }, piers = [637637410, 637637411, 637637412, 637637413, 637637415, 637637416], used = new Set([...Object.values(special), ...piers, 19352764]);
const buildings = air.filter(e => (e.tags.building || ['hangar', 'terminal'].includes(e.tags.aeroway)) && e.type === 'way' && !used.has(e.id)).map(e => { const t = e.tags, l = +t['building:levels'] || 0, h = t.aeroway === 'hangar' || t.building === 'hangar', cargo = t.building === 'transportation', p = open(P(e.geometry)); return { k: h ? 'hangar' : cargo ? 'cargo' : t.building === 'mosque' ? 'minaret' : t.building === 'roof' || t.building === 'carport' ? 'roof' : 'plain', h: h ? Math.min(24, Math.max(9, Math.sqrt(area(p)) * .24)) : cargo ? 13 : l ? l * 3.5 + .8 : area(p) > 400 ? 8 : 4, id: e.id, p }; }).filter(b => area(b.p) > 12);
for (const b of buildings) b.h = f1(b.h);
const tag = (k, v) => ground.filter(e => e.type === 'way' && e.geometry && [].concat(v).includes(e.tags?.[k])).map(e => ({ t: e.tags, p: P(e.geometry) })).filter(e => inBox(e.p));
const RW = { motorway: 11, motorway_link: 7, secondary: 9, secondary_link: 7, tertiary: 7.5, service: 6, living_street: 6, residential: 6, unclassified: 6.5 };
const roads = Object.keys(RW).flatMap(k => tag('highway', k)).map(e => ({ w: e.t.service === 'parking_aisle' ? 5.5 : e.t.lanes ? Math.max(5.5, e.t.lanes * 3.6) : RW[e.t.highway], ...(e.t.oneway === 'yes' && { one: 1 }), ...(e.t.bridge && { bridge: 1 }), ...(['motorway', 'secondary'].includes(e.t.highway) && { main: 1 }), p: e.p }));
const parking = tag('amenity', 'parking').map(e => open(e.p)), grass = [...tag('landuse', 'grass'), ...tag('leisure', ['garden', 'park'])].map(e => open(e.p)).filter(p => p.length > 2), wood = [...tag('landuse', ['forest', 'orchard']), ...tag('natural', 'wood')].map(e => open(e.p)).filter(p => p.length > 2), rows = tag('natural', 'tree_row').map(e => e.p), trees = ground.filter(e => e.type === 'node' && e.tags?.natural === 'tree').map(e => xz(e.lat, e.lon).map(f1)), tanks = ground.filter(e => e.tags?.man_made === 'storage_tank').map(e => { const p = e.geometry ? P(e.geometry) : [xz(e.lat, e.lon)], c = mid(p); return [...c.map(f1), f1(Math.max(4, Math.hypot(p[0][0] - c[0], p[0][1] - c[1])))]; }), pool = tag('leisure', 'swimming_pool').map(e => open(e.p));
const mast = ground.find(e => e.tags?.man_made === 'tower'); // lattice communication mast near the hotel
const out = { src: 'OpenStreetMap contributors, ODbL', runways, taxi, apron, stands, bridges, ...Object.fromEntries(Object.entries(special).map(([k, id]) => [k, by(id)])), piers: piers.map(by), t2: rel, buildings, roads, parking, grass, wood, rows, trees, tanks, pool, mast: xz(mast.lat, mast.lon).map(f1) };
fs.writeFileSync('public/world/ubbb.json', JSON.stringify(out));
for (const q of runways) console.log(q.ref, 'threshold to threshold', Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]).toFixed(0), 'm, true heading', ((Math.atan2(q.b[0] - q.a[0], -(q.b[1] - q.a[1])) / r + 360) % 360).toFixed(1));
for (const [k, v] of Object.entries(out)) if (Array.isArray(v)) console.log(k, v.length);
console.log((fs.statSync('public/world/ubbb.json').size / 1024).toFixed(0), 'KB; tower centre', mid(out.tower).map(f1), 'T1 area', area(out.t1).toFixed(0));
