"""pet-px strips (52x93, master palette) -> one atlas + meta for the web game.
Adds generated actions: run (front-facing scamper, leaning right) and sit (rack side-saddle)."""
import json, os, sys
from PIL import Image
SRC = sys.argv[1]; OUT = sys.argv[2]
W, H = 52, 93
LEGTOP, HEM = 78, 77          # first leg row; last skirt row
LEGL, LEGR = (15, 26), (26, 37)
def strip(name):
    im = Image.open(os.path.join(SRC, name + '.png'))
    return [im.crop((i * W, 0, (i + 1) * W, H)) for i in range(im.width // W)], im.getpalette()
def despeckle(f):
    p = f.load(); out = f.copy(); q = out.load()
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            c = p[x, y]
            if not c: continue
            nb = [p[x - 1, y], p[x + 1, y], p[x, y - 1], p[x, y + 1]]
            if c in nb: continue
            best = max(set(nb), key=nb.count)
            if best and nb.count(best) >= 3: q[x, y] = best
    return out
def blank(pal):
    im = Image.new('P', (W, H), 0); im.putpalette(pal); return im
def run_frames(base, pal):
    """8 frames: bob + alternate leg lifts + 1 px forward lean of the head"""
    bob = [0, 1, 2, 1, 0, 1, 2, 1]
    liftL = [0, 2, 4, 2, 0, 0, 0, 0]
    liftR = [0, 0, 0, 0, 0, 2, 4, 2]
    out = []
    bp = base.load()
    for k in range(8):
        f = blank(pal); p = f.load()
        for y in range(H):
            for x in range(W):
                c = bp[x, y]
                if not c: continue
                if y < LEGTOP:                       # body: up by bob, head leans 1 px forward
                    nx = x + (1 if y < 60 else 0); ny = y - bob[k]
                else:
                    lift = liftL[k] if LEGL[0] <= x < LEGL[1] else liftR[k] if LEGR[0] <= x < LEGR[1] else 0
                    ny = y - bob[k] - lift; nx = x
                if 0 <= nx < W and 0 <= ny < H and not p[nx, ny]: p[nx, ny] = c
        # fill the gap left between skirt and planted leg: stretch leg tops
        for x in range(W):
            for y in range(LEGTOP - 6, H - 1):
                if not p[x, y] and p[x, y - 1] and bp[x, min(H - 1, y + bob[k])] and y < H - 2 and bp[x, LEGTOP + 2]:
                    if any(p[x, yy] for yy in range(y + 1, min(H, y + 6))): p[x, y] = p[x, y - 1]
        out.append(f)
    return out
def sit_frames(frames, pal):
    """legs folded under the skirt on the rack: keep body, raise shins to hang just below the hem, swing"""
    out = []
    for i, base in enumerate(frames):
        f = blank(pal); p = f.load(); bp = base.load()
        for y in range(LEGTOP):
            for x in range(W):
                if bp[x, y]: p[x, y] = bp[x, y]
        swing = [(0, 0), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0)][(i // 2) % 6]
        for y in range(LEGTOP + 5, H):
            for x in range(W):
                c = bp[x, y]
                if not c: continue
                dx = swing[0] if x < LEGL[1] else swing[1]
                ny = y - 5; nx = x + dx
                if not p[nx, ny]: p[nx, ny] = c
        out.append(f)
    return out
ACTS = [('idle', 100), ('talk', 100), ('wave', 100), ('hop', 100), ('land', 100), ('curious', 100), ('bow', 100),
        ('mood-happy', 100), ('mood-shy', 100), ('mood-sad', 100), ('mood-surprised', 100), ('mood-angry', 100), ('mood-sleepy', 100)]
rows = []
pal = None
for name, ms in ACTS:
    fr, pal = strip(name)
    rows.append((name.replace('mood-', ''), [despeckle(f) for f in fr], ms))
idle = rows[0][1]
rows.append(('run', run_frames(idle[0], pal), 70))
rows.append(('sit', sit_frames(idle, pal), 100))
cols = max(len(f) for _, f, _ in rows)
atlas = Image.new('P', (cols * W, len(rows) * H), 0); atlas.putpalette(pal)
meta = {'w': W, 'h': H, 'foot': [26, 92], 'acts': {}}
for r, (name, fr, ms) in enumerate(rows):
    for i, f in enumerate(fr): atlas.paste(f, (i * W, r * H))
    meta['acts'][name] = [r, len(fr), ms]
atlas.save(os.path.join(OUT, 'xi-atlas.png'), transparency=0, optimize=True)
json.dump(meta, open(os.path.join(OUT, 'xi-atlas.json'), 'w'))
# preview of generated rows x4
pv = Image.new('RGBA', (8 * W, 2 * H), (40, 44, 60, 255))
for k in range(8):
    pv.alpha_composite(rows[-2][1][k].convert('RGBA'), (k * W, 0))
    pv.alpha_composite(rows[-1][1][k * 2].convert('RGBA'), (k * W, H))
pv.resize((pv.width * 4, pv.height * 4), Image.NEAREST).save(os.path.join(OUT, 'gen-preview.png'))
print(os.path.getsize(os.path.join(OUT, 'xi-atlas.png')), meta['acts'])
