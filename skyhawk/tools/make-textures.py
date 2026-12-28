"""Builds the game textures from the downloaded sources.
usage: python make-textures.py <FlightGear Models dir> <hdri dir> <poly haven texture dir> <public dir>
"""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

fg, hdr, ph, out = map(Path, sys.argv[1:5])
T, H = out / 'textures', out / 'hdri'


def lum_encode(x):            # HDR -> 8 bit; the sky shader inverts r = x / (1 + x)
    r = np.clip(x / (1 + x), 0, 1)
    s = np.where(r <= .0031308, r * 12.92, 1.055 * r ** (1 / 2.4) - .055)
    return (np.clip(s, 0, .996) * 255 + .5).astype(np.uint8)


def panorama():
    im = cv2.imread(str(hdr / 'derelict_airfield_01_8k.hdr'), cv2.IMREAD_UNCHANGED).astype(np.float32)
    h, w, _ = im.shape
    im = np.roll(im, w // 4, 1)          # put the open end of the runway at -Z, straight ahead of the aircraft
    l = cv2.GaussianBlur(im.mean(2)[::4, ::4], (0, 0), 6)
    y, x = np.unravel_index(l.argmax(), l.shape)
    print('sun u,v', x * 4 / w, y * 4 / h, 'peak', im.max(), 'median sky', np.median(im[: h // 3]))
    cv2.imwrite(str(H / 'airfield_8k.jpg'), lum_encode(im), [cv2.IMWRITE_JPEG_QUALITY, 90])
    s = cv2.resize(im, (4096, 2048), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(H / 'airfield_4k.jpg'), lum_encode(s), [cv2.IMWRITE_JPEG_QUALITY, 90])
    e = np.minimum(cv2.resize(im, (1024, 512), interpolation=cv2.INTER_AREA), 18)   # the sun itself is a separate light
    cv2.imwrite(str(H / 'airfield_env.hdr'), e)


def rgb(name):
    im = Image.open(fg / name).convert('RGBA')
    bg = Image.new('RGBA', im.size, (238, 239, 240, 255))
    return np.array(Image.alpha_composite(bg, im).convert('RGB'))


def wipe(a, boxes, thr=26):   # paint out registrations and maker logos
    for x0, y0, x1, y1 in boxes:
        r = a[y0:y1, x0:x1].copy()
        bg = cv2.medianBlur(r, 5).max((0, 1)).astype(int)
        m = (np.abs(r.astype(int) - bg).max(2) > thr).astype(np.uint8)
        m = cv2.dilate(m, np.ones((7, 7)))
        a[y0:y1, x0:x1] = cv2.inpaint(r, m, 5, cv2.INPAINT_TELEA)


def with_alpha(a, name):
    al = np.array(Image.open(fg / name).convert('RGBA'))[..., 3:]
    return Image.fromarray(np.concatenate([a, al], 2))


def exterior():
    f = rgb('fuselage.png')
    wipe(f, [(1310, 280, 1600, 385), (290, 1385, 570, 1485)])
    im = Image.fromarray(f)
    font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold Italic.ttf', 84)
    d = ImageDraw.Draw(im)
    for x, y in ((1322, 288), (300, 1392)):
        d.text((x, y), '4K-SIM', font=font, fill=(34, 48, 84))
    with_alpha(np.array(im), 'fuselage.png').save(T / 'fuselage.webp', quality=92, exact=True)
    w = rgb('wing.png')
    wipe(w, [(140, 130, 290, 520), (140, 1525, 290, 1910)])
    Image.fromarray(w).save(T / 'wing.webp', quality=92)
    t = rgb('tail.png') if False else np.array(Image.open(fg / 'tail.png').convert('RGB'))
    wipe(t, [(1110, 55, 1230, 160), (935, 262, 1110, 325), (190, 895, 300, 995), (290, 1095, 460, 1160)])
    Image.fromarray(t).save(T / 'tail.webp', quality=92)
    for n in ('fuselage', 'wing', 'tail'):
        Image.open(fg / f'{n}-normal.png').convert('RGB').resize((2048, 2048), Image.LANCZOS).save(T / f'{n}_n.webp', quality=95)


def interior():
    a = rgb('interior.png').astype(np.float32) / 255
    hsv = cv2.cvtColor(a, cv2.COLOR_RGB2HSV)
    red = ((hsv[..., 0] < 20) | (hsv[..., 0] > 330)) & (hsv[..., 1] > .45)
    m = cv2.GaussianBlur(red.astype(np.float32), (0, 0), 1.2)[..., None]
    lum = a.max(2, keepdims=True)
    slate = np.clip(lum * 1.2 + .12, 0, 1) * np.array([.62, .655, .70])     # 172SP lower door panels are grey-blue
    a = a * (1 - m) + slate * m
    grey = cv2.GaussianBlur(((hsv[..., 1] < .22) & (hsv[..., 2] > .45)).astype(np.float32), (0, 0), 1.0)[..., None]
    a = a * (1 - grey) + np.clip(a.mean(2, keepdims=True), 0, .97) * np.array([.80, .775, .725]) * grey     # headliner and trim: warm light grey
    with_alpha((np.clip(a, 0, 1) * 255).astype(np.uint8), 'interior.png').save(T / 'interior.webp', quality=92, exact=True)
    Image.fromarray(rgb('panel_parts.png')).save(T / 'panel_parts.webp', quality=92)


def tiles():
    for t, size in (('leather_white', 1024), ('dirty_carpet', 1024)):
        for m, s in (('diff', 'd'), ('nor_gl', 'n'), ('rough', 'r')):
            Image.open(ph / f'{t}_{m}.jpg').convert('RGB').resize((size, size), Image.LANCZOS).save(T / f'{t}_{s}.webp', quality=92)


jobs = dict(panorama=panorama, exterior=exterior, interior=interior, tiles=tiles)
for j in sys.argv[5:] or jobs:
    jobs[j]()
