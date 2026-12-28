"""AC3D (.ac) -> GLB converter for the FlightGear c172p parts we reuse.

usage: python convert-ac3d.py <FlightGear c172p dir> <out dir>

Writes one GLB with named nodes. Axes change from FlightGear model space
(x aft, y up, z left) to three.js (x right, y up, z aft), units stay metres.
Textures are not embedded: the material name is the texture name and the game
assigns its own PBR materials. Output is derived from GPL-2.0 work.
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np

# Parts that are effects, click helpers, 172P-only, or rebuilt by us for the 172S.
SKIP = {
    'BeaconOffX', 'PropellerCowlPlugs', 'Propeller.Fast', 'gloveboxdoor', 'gloveboxlock', 'panel_blocker',
    'Panel_0', 'Panel_1', 'sun_and_view_blocker', 'glas_back_interior_left_side', 'glas_back_interior_right_side',
    'glas_front_interior_left_side', 'glas_front_interior_right_side', 'glas_interior', 'glas_interior_back',
    'leftwindow_interior', 'rightwindow_interior', 'landinglight', 'taxilight', 'courtesyon-l', 'courtesyon-r',
    'Antenna_ADF', 'TieDownLeft', 'TieDownRight', 'TieDownTail', 'ELTAntenna',
}
KEEP_INTERIOR = {
    'AirVent_left', 'AirVent_right', 'baggagedoorinterior', 'CeilingSpeaker', 'DomeLightRed', 'DomeLightWhite',
    'DomeSliderWhite', 'DomeSwitchRed', 'DomeSwitchWhite', 'backseat_left', 'carpet', 'chassis', 'doorint_left',
    'doorint_right', 'doorintstrapleft', 'doorintstrapright', 'Firewall', 'pilotseat_left', 'pilotseat_right',
    'visorbaseleft', 'visorbaseright', 'visorleft', 'visorright', 'visorrodleft', 'visorrodright',
    'doorhandleint_left', 'doorhandleint_right', 'windlocket_left', 'windlocket_right', 'windowframeleftint',
    'windowframerightint', 'wing_1L', 'wing_1R',
}


def parse(path):
    lines = Path(path).read_text(errors='ignore').split('\n')
    i = 0
    while not lines[i].startswith('OBJECT'):
        i += 1
    out = []

    def obj(i, off, rot, group):
        name, tex, v, surfs, loc, crease = '', None, None, [], np.zeros(3), 61.0
        i += 1
        while True:
            line = lines[i]
            p = line.split()
            key = p[0] if p else ''
            if key == 'name':
                name = line[5:].strip().strip('"')
            elif key == 'texture':
                tex = line.split('"')[1]
            elif key == 'loc':
                loc = np.array([float(a) for a in p[1:4]])
            elif key == 'crease':
                crease = float(p[1])
            elif key == 'data':
                i += 1
            elif key == 'numvert':
                n = int(p[1])
                v = np.array([[float(a) for a in lines[i + 1 + j].split()[:3]] for j in range(n)])
                i += n
            elif key == 'SURF':
                flags = int(p[1], 16)
                n = int(lines[i + 2].split()[1])
                refs = [lines[i + 3 + j].split() for j in range(n)]
                if flags & 15 == 0 and n > 2:
                    surfs.append((bool(flags & 16), [(int(r[0]), float(r[1]), float(r[2])) for r in refs]))
                i += 2 + n
            elif key == 'kids':
                n = int(p[1])
                here = off + loc
                if v is not None and surfs:
                    out.append(dict(name=name, tex=tex, v=v + here, s=surfs, crease=crease, group=group))
                i += 1
                for _ in range(n):
                    while not lines[i].startswith('OBJECT'):
                        i += 1
                    i = obj(i, here, rot, name)
                return i
            i += 1

    obj(i, np.zeros(3), None, '')
    return out


def triangulate(pts):
    """Ear clipping, because many FlightGear faces are concave (window frames)."""
    n = len(pts)
    if n == 3:
        return [(0, 1, 2)]
    nx = np.roll(pts, -1, 0)
    normal = np.cross(pts, nx).sum(0)
    size = np.linalg.norm(normal)
    if size < 1e-14:
        return [(0, k, k + 1) for k in range(1, n - 1)]
    normal /= size
    u = np.cross(normal, [1, 0, 0] if abs(normal[0]) < .8 else [0, 1, 0])
    u /= np.linalg.norm(u)
    q = np.stack([pts @ u, pts @ np.cross(normal, u)], 1).tolist()

    def area(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    idx, out = list(range(n)), []
    while len(idx) > 3:
        best = None
        for k in range(len(idx)):
            i, j, m = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = q[i], q[j], q[m]
            ar = area(a, b, c)
            if ar <= 1e-13:
                if abs(ar) <= 1e-13:
                    best = (9, k, None)
                    break
                continue
            if any(area(a, b, q[t]) > 1e-12 and area(b, c, q[t]) > 1e-12 and area(c, a, q[t]) > 1e-12 for t in idx if t not in (i, j, m)):
                continue
            ls = [np.hypot(a[0] - b[0], a[1] - b[1]), np.hypot(c[0] - b[0], c[1] - b[1]), np.hypot(a[0] - c[0], a[1] - c[1])]
            quality = ar / max(ls) ** 2
            if best is None or quality > best[0]:
                best = (quality, k, (i, j, m))
        if best is None:
            break
        if best[2]:
            out.append(best[2])
        idx.pop(best[1])
    if len(idx) == 3:
        out.append(tuple(idx))
    return out


def build(o):
    """Triangulate and compute crease-aware smooth normals."""
    v = o['v'][:, [2, 1, 0]] * [-1, 1, 1]
    # weld by position so that seams stay smooth
    _, weld = np.unique(np.round(v, 5), axis=0, return_inverse=True)
    weld = weld.reshape(-1)
    tris, uvs, smooth = [], [], []
    for sm, refs in o['s']:
        for ear in triangulate(v[[r[0] for r in refs]]):
            t = [refs[k] for k in ear]
            tris.append([r[0] for r in t])
            uvs.append([[r[1], 1 - r[2]] for r in t])
            smooth.append(sm)
    tris, uvs = np.array(tris), np.array(uvs)
    p = v[tris]
    fn = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    area = np.linalg.norm(fn, axis=1)
    ok = area > 1e-12
    tris, uvs, p, fn, smooth = tris[ok], uvs[ok], p[ok], fn[ok], np.array(smooth)[ok]
    unit = fn / np.linalg.norm(fn, axis=1)[:, None]
    around = {}
    for f, t in enumerate(tris):
        for a in t:
            around.setdefault(weld[a], []).append(f)
    limit = np.cos(np.radians(min(max(o['crease'], 30), 65)))
    nrm = np.zeros_like(p)
    for f, t in enumerate(tris):
        for c, a in enumerate(t):
            if not smooth[f]:
                nrm[f, c] = unit[f]
                continue
            fs = [g for g in around[weld[a]] if unit[g] @ unit[f] > limit]
            n = fn[fs].sum(0)
            nrm[f, c] = n / (np.linalg.norm(n) or 1)
    flat = np.concatenate([p.reshape(-1, 3), nrm.reshape(-1, 3), uvs.reshape(-1, 2)], 1).astype(np.float32)
    uniq, idx = np.unique(np.round(flat, 6), axis=0, return_inverse=True)
    return uniq[:, :3], uniq[:, 3:6], uniq[:, 6:8], idx.reshape(-1).astype(np.uint32)


def write_glb(objs, path):
    blob, views, acc, meshes, nodes, mats = b'', [], [], [], [], []

    def push(a, kind, target):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target))
        comp = 5126 if a.dtype == np.float32 else 5125
        d = dict(bufferView=len(views) - 1, componentType=comp, count=len(a), type=kind)
        if kind == 'VEC3':
            d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        acc.append(d)
        blob += a.tobytes()
        return len(acc) - 1

    names = []
    for o in objs:
        pos, nor, uv, idx = build(o)
        c = (pos.min(0) + pos.max(0)) / 2
        m = (o['tex'] or 'glass').rsplit('.', 1)[0]
        if m not in names:
            names.append(m)
            mats.append(dict(name=m, doubleSided=True, pbrMetallicRoughness=dict(metallicFactor=0)))
        meshes.append(dict(name=o['name'], primitives=[dict(attributes=dict(
            POSITION=push((pos - c).astype(np.float32), 'VEC3', 34962), NORMAL=push(nor.astype(np.float32), 'VEC3', 34962),
            TEXCOORD_0=push(uv.astype(np.float32), 'VEC2', 34962)), indices=push(idx, 'SCALAR', 34963), material=names.index(m))]))
        nodes.append(dict(name=o['name'], mesh=len(meshes) - 1, translation=[float(a) for a in c]))
    g = dict(asset=dict(version='2.0', generator='convert-ac3d.py'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))],
             nodes=nodes, meshes=meshes, materials=mats, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    j = json.dumps(g).encode()
    j += b' ' * (-len(j) % 4)
    blob += b'\0' * (-len(blob) % 4)
    Path(path).write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack('<II', len(j), 0x4E4F534A) + j
                           + struct.pack('<II', len(blob), 0x004E4942) + blob)
    print(path, len(objs), 'parts', sum(a['count'] for a in acc if a['type'] == 'SCALAR') // 3, 'triangles')


if __name__ == '__main__':
    src, dst = Path(sys.argv[1]) / 'Models', Path(sys.argv[2])
    ext = [o for o in parse(src / 'c172-common.ac') if o['name'] not in SKIP and o['group'] != 'hotspots']
    inn = [o for o in parse(src / 'Interior/Panel/c172p-panel/c172p-interior.ac') if o['name'] in KEEP_INTERIOR]
    ped = [o for o in parse(src / 'Interior/Pedals/pedals.ac')]
    write_glb(ext, dst / 'exterior.glb')
    write_glb(inn, dst / 'cabin.glb')
    write_glb(ped, dst / 'pedals.glb')
