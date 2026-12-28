"""Builds the Absheron scenery from open data.
usage: python make-world.py <geo dir with tiles, aero.json, bld.json, road.json> <poly haven dir> <public dir>
World frame: metres, x east, z south, origin at LAT/LON; heights in metres above mean sea level (the Caspian is near -28 m).
"""
import json
import math
import sys
from pathlib import Path
import cv2
import numpy as np

G, PH, OUT = map(Path, sys.argv[1:4])
W, T = OUT / 'world', OUT / 'textures'
LAT, LON = 40.4755, 50.012
R = 6378137.0
K = math.cos(math.radians(LAT))
MX0, MY0 = math.radians(LON) * R, math.asinh(math.tan(math.radians(LAT))) * R
CIRC = 2 * math.pi * R


def xz(lat, lon):
    return ((math.radians(lon) * R - MX0) * K, -(math.asinh(math.tan(math.radians(lat))) * R - MY0) * K)


def sample(kind, z, half, n):
    """Resample map tiles onto a square grid of n x n points covering +-half metres."""
    c = np.linspace(-half, half, n)
    px = ((c / K + MX0) / CIRC + .5) * 2 ** z * 256 - .5
    py = (.5 - ((-c / K) + MY0) / CIRC) * 2 ** z * 256 - .5
    x0, y0 = int(px[0] // 256), int(py[0] // 256)
    x1, y1 = int(px[-1] // 256), int(py[-1] // 256)
    m = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256, 3), np.uint8)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            im = cv2.imread(str(G / 'tiles' / f'{kind}_{z}_{x}_{y}'))
            if im is not None:
                m[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = im
    mx, my = np.meshgrid((px - x0 * 256).astype(np.float32), (py - y0 * 256).astype(np.float32))
    if kind == 'd':
        f = m.astype(np.float32)
        m = f[..., 2] * 256 + f[..., 1] + f[..., 0] / 256 - 32768
    return cv2.remap(m, mx, my, cv2.INTER_LINEAR if kind == 'd' else cv2.INTER_CUBIC)


def simplify(p, eps):
    return cv2.approxPolyDP(np.array(p, np.float32).reshape(-1, 1, 2), eps, False).reshape(-1, 2)


els = json.load(open(G / 'aero.json'))['elements']
path = lambda e: [xz(p['lat'], p['lon']) for p in e['geometry']]
HALF, N = 20480, 1025
h = sample('d', 12, HALF, N)
far = sample('d', 9, HALF * 4, 257)
print('height range', h.min(), h.max(), 'corner sea', h[-40:, -40:].mean(), np.percentile(far, [1, 5, 50, 99]))
SEA = -28.0
h = cv2.GaussianBlur(h, (0, 0), 1.0)
far = cv2.GaussianBlur(far, (0, 0), .7)

# flatten each airfield to a gentle best-fit plane so that runways are smooth
g = np.linspace(-HALF, HALF, N)
GX, GZ = np.meshgrid(g, g)
fields = []
for e in els:
    if e['tags']['aeroway'] != 'aerodrome':
        continue
    poly = np.array(path(e), np.float32)
    mask = np.zeros((N, N), np.uint8)
    cell = 2 * HALF / (N - 1)
    cv2.fillPoly(mask, [np.round((poly + HALF) / cell).astype(np.int32)], 1)
    inside = cv2.dilate(mask, np.ones((5, 5), np.uint8)) > 0
    A = np.stack([GX[inside], GZ[inside], np.ones(inside.sum())], 1)
    co, *_ = np.linalg.lstsq(A, h[inside], rcond=None)
    plane = co[0] * GX + co[1] * GZ + co[2]
    d = cv2.distanceTransform((~inside).astype(np.uint8), cv2.DIST_L2, 5) * cell
    w = np.clip(1 - d / 500, 0, 1)
    w = w * w * (3 - 2 * w)
    h = h * (1 - w) + plane * w
    fields.append((e['tags']['icao'], co))
    print(e['tags']['icao'], 'slope %.4f %.4f' % (co[0], co[1]), 'rms', np.sqrt(np.mean((plane[inside] - h[inside]) ** 2)))

pack = lambda a: np.clip((a + 100) * 20, 0, 65535).astype('<u2')
h = np.where(h < SEA + .7, SEA - 6, h)
far = np.where(far < SEA + 1, SEA - 6, far)
(W / 'height.bin').write_bytes(pack(h).tobytes())
(W / 'height_far.bin').write_bytes(pack(far).tobytes())


def tone(a):                      # the mosaic is dark and hazy: lift it to a plausible daylight albedo
    f = a.astype(np.float32) / 255
    f = np.clip((f - .02) * 1.22, 0, 1) ** .92
    return (f * 255).astype(np.uint8)


for name, z, half, n, q in (('sat_near', 14, 8192, 4096, 86), ('sat_mid', 13, HALF, 4096, 84), ('sat_far', 10, HALF * 4, 2048, 84)):
    a = tone(sample('s', z, half, n))
    if name == 'sat_near':
        a = cv2.addWeighted(a, 1.5, cv2.GaussianBlur(a, (0, 0), 3), -.5, 0)
    cv2.imwrite(str(W / f'{name}.webp'), a, [cv2.IMWRITE_WEBP_QUALITY, q])

r1 = lambda p: [round(float(v), 1) for q in p for v in q]
air = dict(runways=[], taxi=[], apron=[], hold=[])
for e in els:
    t = e['tags']
    k = t['aeroway']
    if e['type'] != 'way':
        continue
    p = path(e)
    if k == 'runway':
        air['runways'].append(dict(ref=t['ref'], width=float(t.get('width', 25)), surface=t['surface'], length=float(t['length']), a=r1([p[0]]), b=r1([p[-1]]), icao='UBBB' if p[0][0] > 0 else 'UBTT'))
    elif k in ('taxiway', 'taxilane'):
        air['taxi'].append(dict(w=float(t.get('width', 0) or 0) or (23 if k == 'taxiway' and p[0][0] > 0 else 18 if p[0][0] > 0 else 12), p=r1(simplify(p, .4))))
    elif k in ('apron', 'helipad'):
        air['apron'].append(dict(s=t.get('surface', ''), p=r1(p[:-1])))
print({k: len(v) for k, v in air.items()}, air['runways'])
json.dump(air, open(W / 'airports.json', 'w'), separators=(',', ':'))

rng = np.random.default_rng(7)
B = []
seen = set()
names = {e['id']: e['tags']['aeroway'] for e in els if e['type'] == 'way' and e['tags']['aeroway'] in ('terminal', 'hangar')}
for e in json.load(open(G / 'bld.json'))['elements'] + [e for e in els if e['type'] == 'way' and e['tags']['aeroway'] in ('terminal', 'hangar')]:
    if e['id'] in seen or 'geometry' not in e:
        continue
    seen.add(e['id'])
    t = e['tags']
    p = simplify(path(e), .5)
    p = p[:-1] if np.hypot(*(p[0] - p[-1])) < .6 else p
    if len(p) < 3:
        continue
    area = abs(cv2.contourArea(p))
    if area < 40:
        continue
    lv = t.get('building:levels', '')
    try:
        ht = float(str(t.get('height', '')).replace('m', '')) if t.get('height') else float(lv) * 3.1 + 1.5 if lv else 0
    except ValueError:
        ht = 0
    kind = 0
    if e['id'] in names:
        kind, ht = 2, ht or (22 if names[e['id']] == 'terminal' else 14)
    if not ht:
        ht = 8 + rng.random() * 3 if area > 900 else 3.6 + rng.random() * 4
    if area > 1500 and ht < 16:
        kind = 2
    elif ht > 14:
        kind = 1
    if cv2.contourArea(p.astype(np.float32), True) < 0:
        p = p[::-1]
    B.append([kind, round(float(ht), 1)] + r1(p))
json.dump(B, open(W / 'buildings.json', 'w'), separators=(',', ':'))

Wd = dict(motorway=15, trunk=14, primary=12, secondary=9.5, tertiary=7.5, motorway_link=7, trunk_link=7)
roads, trees = [], []
for e in json.load(open(G / 'road.json'))['elements']:
    t = e['tags']
    if 'geometry' not in e:
        continue
    p = path(e)
    if 'highway' in t:
        if t.get('tunnel') == 'yes':
            continue
        w = Wd[t['highway']] * (.62 if t.get('oneway') == 'yes' and t['highway'] in ('motorway', 'trunk', 'primary') else 1)
        roads.append([round(w, 1)] + r1(simplify(p, .8)))
    elif t.get('natural') == 'tree_row':
        for a, b in zip(p, p[1:]):
            n = int(math.dist(a, b) // 9) + 1
            trees += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    elif t.get('natural') == 'wood' or 'landuse' in t:
        q = np.array(p, np.float32)
        area = abs(cv2.contourArea(q))
        lo, hi = q.min(0), q.max(0)
        want = min(int(area / 260), 1400)
        for _ in range(want * 4):
            if want <= 0:
                break
            c = lo + rng.random(2) * (hi - lo)
            if cv2.pointPolygonTest(q, (float(c[0]), float(c[1])), False) > 0:
                trees.append((float(c[0]), float(c[1])))
                want -= 1
json.dump(roads, open(W / 'roads.json', 'w'), separators=(',', ':'))
np.array(trees, '<f4').tofile(W / 'trees.bin')
print('buildings', len(B), 'roads', len(roads), 'trees', len(trees))

for t, o in (('asphalt_02', 'asphalt'), ('concrete_floor_worn_001', 'concrete'), ('dry_ground_01', 'dirt'), ('sparse_grass', 'grass')):
    for m, s in (('diff', 'd'), ('nor_gl', 'n')):
        if (PH / f'{t}_{m}.jpg').exists():
            cv2.imwrite(str(T / f'{o}_{s}.webp'), cv2.imread(str(PH / f'{t}_{m}.jpg')), [cv2.IMWRITE_WEBP_QUALITY, 88])

s = cv2.imread(str(PH / 'kloofendal_48d_partly_cloudy_puresky_4k.hdr'), cv2.IMREAD_UNCHANGED).astype(np.float32)
l = cv2.GaussianBlur(s.mean(2)[::4, ::4], (0, 0), 3)
y, x = np.unravel_index(l.argmax(), l.shape)
print('sky sun uv', x * 4 / s.shape[1], y * 4 / s.shape[0], 'horizon rgb', s[1000:1020].mean((0, 1))[::-1], 'zenith', s[:200].mean((0, 1))[::-1])
r = s / (1 + s)
e = np.where(r <= .0031308, r * 12.92, 1.055 * np.maximum(r, 1e-6) ** (1 / 2.4) - .055)
cv2.imwrite(str(OUT / 'hdri/sky_4k.jpg'), (np.clip(e, 0, .996) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
# environment light: the same sky over warm dry ground
v = np.minimum(cv2.resize(s, (512, 256), interpolation=cv2.INTER_AREA), 18)
v[130:] = np.array([.17, .23, .28]) * 1.0
v[126:130] = v[126:130] * .5 + np.array([.3, .33, .36]) * .5
cv2.imwrite(str(OUT / 'hdri/sky_env.hdr'), v.astype(np.float32))
