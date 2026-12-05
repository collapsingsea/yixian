"""Pet-v2 painted frames (192x296) -> pixel frames at the 64x96 master's density and palette.
Usage:  python pixelize_pet.py PETDIR MASTER64 OUTDIR"""
import json, sys, os
from PIL import Image
pet, master, out = sys.argv[1:4]
os.makedirs(out, exist_ok=True)
m = json.load(open(os.path.join(pet, 'manifest.json'), encoding='utf8'))
W, H, C = m['width'], m['height'], m['columns']
mp = Image.open(master)
PAL = [tuple(mp.getpalette()[3*i:3*i+3]) for i in range(32)][1:]   # index 0 = transparent
cache = {}
def frame(act, fi):
    for p in m['actions'][act]['parts']:
        if p['first'] <= fi < p['first'] + p['count']:
            if p['file'] not in cache: cache[p['file']] = Image.open(os.path.join(pet, p['file'])).convert('RGBA')
            j = fi - p['first']
            return cache[p['file']].crop(((j % C) * W, (j // C) * H, (j % C + 1) * W, (j // C + 1) * H))
# global scale from idle frame 0: character 90 px tall like the master
bb = frame('idle', 0).getbbox(); S = 90 / (bb[3] - bb[1])
SW, SH = round(W * S), round(H * S)
def lin(c): return [((v / 255) ** 2.2) for v in c]
PL = [lin(c) for c in PAL]
memo = {}
def near(c):
    if c in memo: return memo[c]
    l = lin(c); best = min(range(len(PL)), key=lambda i: (l[0]-PL[i][0])**2*0.3 + (l[1]-PL[i][1])**2*0.59 + (l[2]-PL[i][2])**2*0.11)
    memo[c] = best + 1; return best + 1
def pix(im):
    sm = im.resize((SW, SH), Image.BOX)
    o = Image.new('P', (SW, SH)); o.putpalette(mp.getpalette())
    s, d = sm.load(), o.load()
    for y in range(SH):
        for x in range(SW):
            r, g, b, a = s[x, y]
            d[x, y] = near((r >> 2 << 2, g >> 2 << 2, b >> 2 << 2)) if a > 120 else 0
    return o
ACTS = sys.argv[4].split(',') if len(sys.argv) > 4 else ['idle','talk','wave','hop','land','curious','bow','dance','mood-happy','mood-shy','mood-sad','mood-surprised','mood-angry','mood-sleepy','nap','stretch','scarf','skirt']
STEP = 2
frames = {}
for a in ACTS:
    if a not in m['actions']: continue
    n = m['actions'][a]['frames']
    frames[a] = [pix(frame(a, i)) for i in range(0, n, STEP)]
# common crop: union bbox of all frames, padded
x0 = y0 = 1e9; x1 = y1 = 0
for fl in frames.values():
    for f in fl:
        b = f.convert('RGBA').getbbox() if False else f.point(lambda v: 255 if v else 0).getbbox()
        if b: x0, y0, x1, y1 = min(x0, b[0]), min(y0, b[1]), max(x1, b[2]), max(y1, b[3])
x0 -= 1; y0 -= 1; x1 += 1; y1 += 1
FW, FH = x1 - x0, y1 - y0
meta = dict(frame=[FW, FH], foot=[round(SW / 2) - x0, (bb[3] * S) - y0], ms=50 * STEP, acts={})
for a, fl in frames.items():
    sh = Image.new('P', (FW * len(fl), FH)); sh.putpalette(mp.getpalette())
    for i, f in enumerate(fl): sh.paste(f.crop((x0, y0, x1, y1)), (i * FW, 0))
    sh.info['transparency'] = 0
    sh.save(os.path.join(out, a + '.png'), transparency=0, optimize=True)
    meta['acts'][a] = len(fl)
json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
# preview: every 4th frame of each act, x3
rows = []
for a, fl in frames.items():
    pick = fl[::max(1, len(fl) // 8)][:8]
    r = Image.new('RGBA', (FW * 8, FH), (40, 44, 60, 255))
    for i, f in enumerate(pick): r.alpha_composite(f.crop((x0, y0, x1, y1)).convert('RGBA'), (i * FW, 0))
    rows.append(r)
pv = Image.new('RGBA', (FW * 8, FH * len(rows)))
for i, r in enumerate(rows): pv.paste(r, (0, i * FH))
pv.resize((pv.width * 3, pv.height * 3), Image.NEAREST).convert('RGB').save(os.path.join(out, 'preview.png'))
print(meta['frame'], meta['foot'], meta['acts'], 'scale', S)
