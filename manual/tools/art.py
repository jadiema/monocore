#!/usr/bin/env python3
"""Draws the pixel art of the manual's examples: sprite sheet, map, sound."""
import math, os, random, struct, wave
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EX = os.path.join(ROOT, 'examples')

# ---------------------------------------------------------------- sprite sheet (16 x 16 each)
PAL = {'.': None, 'k': (20, 20, 40), 'w': (255, 255, 255), 'g': (150, 160, 190), 'b': (60, 120, 255),
       'c': (90, 220, 255), 'r': (230, 50, 50), 'o': (255, 150, 40), 'y': (255, 230, 60), 'p': (240, 100, 200),
       'd': (90, 90, 110), 'G': (60, 200, 90), 'Y': (255, 250, 180)}
PICTURES = {
'ship': """
.......ww.......
......wccw......
......wccw......
.....wbccbw.....
.....wbbbbw.....
....wbbwwbbw....
...wbbbwwbbbw...
..wbbbbbbbbbbw..
.wbbrbbbbbbrbbw.
wbbrrbbbbbbrrbbw
wbbbbbggggbbbbbw
.wwwbbg..gbbwww.
....wwo..oww....
.....oy..yo.....
......y..y......
................""",
'ship_side': """
................
................
..ww............
..wbw...........
..wbbw..........
...wbbww........
.o.gbbbbwwww....
yooggbbbbbcccww.
.yogrrrrbbbcccbw
yooggbbbbbbbbww.
.o.gbbbbwwww....
...wbbww........
..wbbw..........
..wbw...........
..ww............
................""",
'star': """
.......kk.......
......kyyk......
......kyyk......
.....kyYYyk.....
kkkkkkyYYykkkkkk
kyyyyyyYYyyyyyyk
.kyyyyyYYyyyyyk.
..kyyyYYYYyyyk..
...kyyyYYyyyk...
...kyyyyyyyyk...
..kyyyyyyyyyyk..
..kyyyykkyyyyk..
.kyyykk..kkyyyk.
.kyykk....kkyyk.
kyykk......kkyyk
kkk..........kkk""",
'star2': """
.......ww.......
.......yy.......
......kyyk......
.....kyYYyk.....
.kkkkkyYYykkkkk.
.kyyyyyYYyyyyyk.
..kyyyyYYyyyyk..
...kyyYYYYyyk...
...kyyyYYyyyk...
...kyyyyyyyyk...
..kyyyyyyyyyyk..
..kyyyykkyyyyk..
.kyyykk..kkyyyk.
.kyykk....kkyyk.
.kkk........kkk.
................""",
'bomb': """
.........o......
........oyo.....
.........o.k....
..........k.....
.....kkkkkkk....
....kddddddk....
...kddddddddk...
..kddwdddddddk..
..kdwwdddddddk..
..kddwdddddddk..
..kddddddddddk..
..kddddddddddk..
...kddddddddk...
....kddddddk....
.....kkkkkkk....
................""",
'explosion': """
.....o....o.....
..o...o..o...o..
...o.oyoyyo.o...
....oyyYYyyo....
.o.oyYYwwYYyo.o.
..oyYwwwwwwYyo..
.oyyYwwwwwwYyyo.
ooyYwwwwwwwwYyoo
.oyYwwwwwwwwYyo.
..oyYwwwwwwYyo..
.o.oyYYwwYYyo.o.
....oyyYYyyo....
...o.oyyyyo.o...
..o...o..o...o..
.....o....o.....
................""",
'heart': """
................
..kkkk....kkkk..
.krrrrk..krrrrk.
krrwwrrkkrrrrrrk
krwwrrrrrrrrrrrk
krrrrrrrrrrrrrrk
krrrrrrrrrrrrrrk
.krrrrrrrrrrrrk.
..krrrrrrrrrrk..
...krrrrrrrrk...
....krrrrrrk....
.....krrrrk.....
......krrk......
.......kk.......
................
................""",
}
ORDER = ['ship', 'star', 'star2', 'bomb', 'explosion', 'heart']
SIDE = ['ship_side'] + ORDER[1:]      # sideways scrolling: the ship points to the right

def sheet(path, names):
    im = Image.new('RGBA', (16, 16 * len(names)), (0, 0, 0, 0))
    for i, n in enumerate(names):
        rows = PICTURES[n].strip('\n').split('\n')
        assert len(rows) == 16, n
        for y, row in enumerate(rows):
            assert len(row) == 16, (n, y)
            for x, ch in enumerate(row):
                c = PAL[ch]
                if c: im.putpixel((x, 16 * i + y), c + (255,))
    im.save(path)

def preview(path_in, path_out, scale=8):
    im = Image.open(path_in).convert('RGBA')
    bg = Image.new('RGBA', im.size, (40, 40, 60, 255))
    bg.alpha_composite(im)
    bg.resize((im.width * scale, im.height * scale), Image.NEAREST).save(path_out)

# ---------------------------------------------------------------- map: 1024 x 240 (64 tiles: it wraps around seamlessly)
def landscape(path):
    W, H = 1024, 240
    im = Image.new('RGB', (W, H))
    sky = [(10, 10, 40), (14, 16, 60), (20, 24, 84), (30, 36, 110), (44, 52, 136), (64, 70, 160)]
    random.seed(3)
    for y in range(H):
        for x in range(W):
            band = min(5, y // 32)
            im.putpixel((x, y), sky[band])
    # background stars, aligned on the tiles so that they repeat
    for t in range(40):
        tx, ty = random.randrange(W // 16), random.randrange(6)
        im.putpixel((tx * 16 + 7, ty * 16 + 5), (200, 200, 255))
    # mountains
    for x in range(W):
        h = 150 + int(18 * math.sin(x * 2 * math.pi * 5 / W) + 10 * math.sin(x * 2 * math.pi * 23 / W + 1))
        for y in range(h, 192):
            c = (70, 60, 110) if (x + y) % 7 else (90, 80, 130)
            im.putpixel((x, y), c)
    # ground: grass and earth in 16-pixel tiles
    for y in range(192, H):
        for x in range(W):
            if y < 200: c = (60, 200, 90) if (x // 4 + y) % 3 else (40, 160, 70)
            else: c = (120, 80, 40) if ((x % 16) // 8 + (y % 16) // 8) % 2 else (100, 66, 34)
            im.putpixel((x, y), c)
    im = im.quantize(colors=15, method=Image.MEDIANCUT, dither=Image.NONE)
    # indexed palette: index 0 is transparent, so shift by one
    pal = im.getpalette()[:45]
    out = Image.new('P', im.size)
    out.putpalette([0, 0, 0] + pal + [0] * (768 - 48))
    out.putdata([p + 1 for p in im.get_flattened_data()] if hasattr(im, 'get_flattened_data') else [p + 1 for p in im.getdata()])
    out.save(path)

# ---------------------------------------------------------------- parallax: three 1024 x 240 maps, transparent
# where the one behind must show. Every wave has a whole number of periods: the maps wrap around.
def wave_height(x, base, waves):
    return base + int(sum(a * math.sin(2 * math.pi * n * x / 1024 + ph) for n, a, ph in waves))

def parallax(folder):
    W, H = 1024, 240
    # sky: bands, stars, a moon
    sky = Image.new('RGBA', (W, H))
    bands = [(12, 12, 48), (20, 20, 72), (36, 28, 96), (64, 40, 120), (104, 56, 136), (160, 80, 136), (216, 120, 120)]
    for y in range(H):
        for x in range(W): sky.putpixel((x, y), bands[min(6, y // 24)] + (255,))
    random.seed(5)
    for _ in range(70):
        sky.putpixel((random.randrange(W), random.randrange(90)), (208, 208, 255, 255))
    for y in range(-18, 19):
        for x in range(-18, 19):
            if x * x + y * y <= 324:
                crater = (x + 6) ** 2 + (y + 5) ** 2 < 16 or (x - 7) ** 2 + (y - 6) ** 2 < 20
                sky.putpixel((232 + x, 48 + y), ((224, 208, 160) if crater else (255, 240, 200)) + (255,))
    sky.save(os.path.join(folder, 'sky.png'))
    # mountains: snow on the peaks
    far = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for x in range(W):
        top = wave_height(x, 128, [(4, 20, 0), (11, 14, 1), (29, 6, 2)])
        for y in range(top, H):
            if y < 116 and y < top + 9: c = (232, 232, 248)
            else: c = (80, 64, 128) if y < top + 26 else (64, 48, 104)
            far.putpixel((x, y), c + (255,))
    far.save(os.path.join(folder, 'mountains.png'))
    # hills: grass, earth, fir trees
    near = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ground = [wave_height(x, 200, [(3, 8, 0), (7, 5, 2)]) for x in range(W)]
    for x in range(W):
        for y in range(ground[x], H):
            if y < ground[x] + 3: c = (104, 216, 96)
            elif y < ground[x] + 9: c = (48, 152, 72)
            else: c = (112, 72, 40) if (x // 8 + y // 8) % 2 else (96, 60, 32)
            near.putpixel((x, y), c + (255,))
    for k in range(16):
        cx, size = k * 64 + random.randrange(12, 52), random.randrange(26, 44)
        foot = ground[cx] + 2
        for y in range(6):
            for x in range(-2, 2): near.putpixel((cx + x, foot - y), (72, 44, 28, 255))
        for y in range(size):
            half = (y % 12) // 2 + y // 5 + 1
            for x in range(-half, half):
                near.putpixel((cx + x, foot - 5 - size + y), ((24, 96, 64) if x < 0 else (16, 68, 52)) + (255,))
    near.save(os.path.join(folder, 'hills.png'))

def boom(path, rate=16000):
    random.seed(1)
    n = int(rate * 0.5)
    frames = bytearray()
    lp = 0.0
    for i in range(n):
        env = math.exp(-i / (rate * 0.12))
        lp += 0.25 * (random.uniform(-1, 1) - lp)
        v = int(max(-1, min(1, lp * 2.2 * env)) * 32000)
        frames += struct.pack('<h', v)
    w = wave.open(path, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(bytes(frames)); w.close()

# ---------------------------------------------------------------- bricks of chapter 15: ball and three bricks
# (16 x 16), paddle (32 x 32, drawn at the top of its picture)
def bricks(folder):
    im = Image.new('RGBA', (16, 64), (0, 0, 0, 0))
    for y in range(16):
        for x in range(16):
            if (2 * x - 15) ** 2 + (2 * y - 15) ** 2 < 150:
                light = (2 * x - 11) ** 2 + (2 * y - 11) ** 2 < 20
                im.putpixel((x, y), ((255, 255, 255) if light else (90, 220, 255)) + (255,))
    colours = [((255, 150, 130), (230, 60, 50), (140, 30, 40)), ((255, 250, 180), (250, 200, 50), (170, 110, 20)),
               ((170, 250, 170), (60, 190, 90), (20, 110, 60))]
    for k, (light, body, dark) in enumerate(colours):
        for y in range(1, 15):
            for x in range(1, 15):
                c = light if x == 1 or y == 1 else dark if x == 14 or y == 14 else body
                im.putpixel((x, 16 * (k + 1) + y), c + (255,))
    im.save(os.path.join(folder, 'blocks.png'))
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    for y in range(8):
        for x in range(32):
            if x in (0, 31) and y in (0, 7): continue
            c = (240, 100, 60) if x < 5 or x > 26 else (230, 235, 250) if y < 2 else (150, 160, 190) if y < 6 else (90, 90, 110)
            im.putpixel((x, y), c + (255,))
    im.save(os.path.join(folder, 'paddle.png'))

if __name__ == '__main__':
    os.makedirs(os.path.join(EX, '15_asm_bricks'), exist_ok=True)
    bricks(os.path.join(EX, '15_asm_bricks'))
    for d in ('04_sprites', '06_scroll', '07_stars', '08_parallax', '14_asm_sprite'):
        os.makedirs(os.path.join(EX, d), exist_ok=True)
        sheet(os.path.join(EX, d, 'sheet.png'), SIDE if d in ('06_scroll', '08_parallax') else ORDER)
    landscape(os.path.join(EX, '06_scroll', 'landscape.png'))
    landscape(os.path.join(EX, '07_stars', 'landscape.png'))
    parallax(os.path.join(EX, '08_parallax'))
    boom(os.path.join(EX, '07_stars', 'boom.wav'))
    os.makedirs(os.path.join(ROOT, 'images'), exist_ok=True)
    preview(os.path.join(EX, '04_sprites', 'sheet.png'), os.path.join(ROOT, 'images', 'sheet_x8.png'))
