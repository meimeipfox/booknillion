"""Anne (of Green Gables): the artist's Alice, re-dressed. Red hair in two braids with black ribbons, a grey dress
under the white apron (no card suits), brown shoes, a few freckles and a little dark hat that flies off in a fall.

Run:  python3 tools/sprites/anne.py [preview.png]
Reads assets/alice-<pose>.png (the classic sprites) and writes assets/alice-anne-<pose>.png plus the hat,
assets/alice-anne-hat.png. Every pose keeps Alice's size and shape, so she stands and walks exactly like her.
"""
import os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
POSES = ['stand', 'walk', 'walk1', 'walk2', 'walk3', 'walk4', 'twirl', 'sit']

def hx(s):
    s = s.lstrip('#'); return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), 255)

# Alice's hair colours -> Anne's red
HAIR = {'#ce922a': '#8e2a1a', '#e4ac3a': '#c9452a', '#f8d060': '#e8683c', '#ffee9c': '#f79a66'}
HAIR = {hx(k): hx(v) for k, v in HAIR.items()}
BR = {'out': hx('#6e1e12'), 'dark': hx('#a8361f'), 'base': hx('#c9452a'), 'light': hx('#e8683c'), 'shine': hx('#f79a66')}
SKIN = {hx('#ffece2'), hx('#e4b8a8'), hx('#f6d6c8')}
RIBBON = hx('#1e1c24')
FRECKLE = hx('#d9927a')
HAT = {'out': hx('#1a1418'), 'base': hx('#2e2328'), 'light': hx('#4a3a40'), 'band': hx('#6b4a3a')}
SHOE = {'dark': hx('#3a2216'), 'mid': hx('#5a3624'), 'light': hx('#7a4e34')}

is_hair = lambda p: p[3] and p[:3] + (255,) in HAIR
is_skin = lambda p: p[3] and p[:3] + (255,) in SKIN
is_blue = lambda p: p[3] and p[2] > p[0] + 40
is_white = lambda p: p[3] and min(p[:3]) > 190 and not is_skin(p)
is_dark = lambda p: p[3] and max(p[:3]) < 60
is_red = lambda p: p[3] and p[0] > 150 and p[1] < 80 and p[2] < 90


def grey(p):
    """the blue dress -> a soft slate grey, keeping its light and shade"""
    L = 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]
    t = max(0.0, min(1.0, (L - 55) / 110))
    a, b = (40, 42, 50), (150, 154, 164)
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)


class Img:
    def __init__(self, im):
        self.im = im.convert('RGBA'); self.w, self.h = self.im.size
        self.px = {(x, y): self.im.getpixel((x, y)) for y in range(self.h) for x in range(self.w)}

    def get(self, x, y):
        return self.px.get((x, y), (0, 0, 0, 0))

    def set(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h: self.px[(x, y)] = c

    def image(self):
        out = Image.new('RGBA', (self.w, self.h))
        for (x, y), c in self.px.items(): out.putpixel((x, y), c)
        return out


def find_eyes(s):
    """blue pixels with skin just above and below them: her eyes"""
    eyes = []
    for (x, y), p in s.px.items():
        if is_blue(p) and any(is_skin(s.get(x, y - k)) for k in (1, 2)) and any(is_skin(s.get(x, y + k)) for k in (1, 2)):
            eyes.append((x, y))
    return eyes


def braid(s, pts, ribbon=True, side=-1):
    """a plait along pts (one point per row): two pixels criss-crossed plus an outline on its outer side (side -1:
    the left braid, 1: the right), then a black ribbon and a little tuft"""
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        if i == n - 1: break
        a, b = (BR['light'], BR['dark']) if i % 2 == 0 else (BR['base'], BR['light'])
        s.set(x, y, a); s.set(x + 1, y, b)
        s.set(x - 1 if side < 0 else x + 2, y, BR['out'])
    x, y = pts[-1]
    if ribbon:
        s.set(x, y, RIBBON); s.set(x + 1, y, RIBBON); s.set(x - 1 if side < 0 else x + 2, y, RIBBON)
        y += 1
    # the loose tuft below the ribbon
    for dx, c in ((-1, BR['out']), (0, BR['light']), (1, BR['base']), (2, BR['out'])): s.set(x + dx, y, c)
    s.set(x, y + 1, BR['out']); s.set(x + 1, y + 1, BR['out'])


def hat(s, cx, top):
    """the little dark hat: a domed crown with a brown band, on a narrow brim; cx its middle column, top its top row"""
    for x in range(cx - 2, cx + 3): s.set(x, top, HAT['out'])
    for x in range(cx - 3, cx + 4): s.set(x, top + 1, HAT['base'])
    s.set(cx - 2, top + 1, HAT['light']); s.set(cx - 1, top + 1, HAT['light'])
    s.set(cx - 3, top + 1, HAT['out']); s.set(cx + 3, top + 1, HAT['out'])
    for x in range(cx - 3, cx + 4): s.set(x, top + 2, HAT['band'])
    for x in range(cx - 5, cx + 6): s.set(x, top + 3, HAT['out'] if x in (cx - 5, cx + 5) else HAT['base'])
    for x in range(cx - 4, cx + 5): s.set(x, top + 4, HAT['out'])


def redress(s, pose):
    eyes = find_eyes(s)
    eye_set = set(eyes)
    # 1. card suits off the apron: red or black pixels with apron white beside them
    # (a black suit pixel needs 4 white neighbours, so thin shoes against white tights are left alone; a few
    # passes eat the suits in from their edges)
    for _ in range(3):
        for (x, y), p in list(s.px.items()):
            if (is_red(p) or is_dark(p)) and not is_hair(p):
                nb = [s.get(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
                if sum(is_white(q) for q in nb) >= (2 if is_red(p) else 4): s.set(x, y, hx('#fcfcfe'))
    # 2. shoes: black and grey in the bottom third -> brown (the blue skirt hem is left for the next step)
    for (x, y), p in list(s.px.items()):
        if y > s.h * 0.66 and p[3] and not is_white(p) and not is_blue(p):
            m = max(p[:3])
            if m < 60: s.set(x, y, SHOE['dark'])
            elif m < 130 and abs(p[0] - p[2]) < 30: s.set(x, y, SHOE['mid'])
    # 3. the dress: blue to grey (not her eyes)
    for (x, y), p in list(s.px.items()):
        if is_blue(p) and (x, y) not in eye_set: s.set(x, y, grey(p))
    # 4. hair: yellow to red
    for (x, y), p in list(s.px.items()):
        if is_hair(p): s.set(x, y, HAIR[p[:3] + (255,)])
    # 5. freckles: one under each eye, one by the nose
    if eyes:
        ys = max(y for _, y in eyes)
        xs = sorted({x for x, _ in eyes})
        for x in (xs[0] - 1, xs[-1] + 1):
            if is_skin(s.get(x, ys + 2)): s.set(x, ys + 2, FRECKLE)
        mid = (xs[0] + xs[-1]) // 2
        if is_skin(s.get(mid, ys + 2)): s.set(mid, ys + 2, FRECKLE)


RED = set(HAIR.values()) | set(BR.values())
TWIRL_EYES = [(16, 26), (16, 27), (19, 26), (19, 27)]   # in the falling pose her eyes sit by the hair: keep them blue
is_red_hair = lambda p: p[3] and p[:3] + (255,) in RED


def rehair(s, cut, braids, bow_rows=None, bow_to='clear', trim=None):
    """cut away the long hair below row cut (outside the body it goes, inside it becomes what's beside it), take
    off Alice's bow (rows bow_rows), then plait the two braids (lists of points).
    trim (row, column): from that row down, the hair flowing out past that column goes too, so it hugs her head"""
    if trim:
        ty, tx = trim
        for y in range(ty, cut):
            for x in range(tx + 1, s.w):
                if is_red_hair(s.get(x, y)): s.set(x, y, (0, 0, 0, 0))
            if is_red_hair(s.get(tx, y)): s.set(tx, y, BR['out'])
    for y in range(cut, s.h):
        row = [s.get(x, y) for x in range(s.w)]
        for x in range(s.w):
            if not is_red_hair(row[x]): continue
            left = next((row[k] for k in range(x - 1, -1, -1) if row[k][3] and not is_red_hair(row[k])), None)
            right = any(row[k][3] and not is_red_hair(row[k]) for k in range(x + 1, s.w))
            s.set(x, y, left if (left and right) else (0, 0, 0, 0))
            row[x] = s.get(x, y)
    if bow_rows:
        y0, y1, x0, x1 = bow_rows
        for y in range(y0, y1):
            for x in range(x0, x1):
                p = s.get(x, y)
                if p[3] and not is_red_hair(p) and not is_skin(p):
                    s.set(x, y, (0, 0, 0, 0) if bow_to == 'clear' else BR['base'])
    for i, b in enumerate(braids): braid(s, b, side=-1 if i == 0 else 1)


CASE = {'out': hx('#3a2216'), 'base': hx('#8a5530'), 'light': hx('#b07440'), 'strap': hx('#5a3624'), 'metal': hx('#e0b860')}


def case(s, x, y, w=8, h=6):
    """her carpet-bag suitcase: (x, y) the top-left of the box, a handle on top"""
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            edge = xx in (x, x + w - 1) or yy in (y, y + h - 1)
            c = CASE['out'] if edge else CASE['light'] if yy == y + 1 else CASE['base']
            if not edge and xx in (x + 2, x + w - 3): c = CASE['strap']
            s.set(xx, yy, c)
    for xx in (x, x + w - 1):
        s.set(xx, y, CASE['metal']); s.set(xx, y + h - 1, CASE['metal'])
    s.set(x + w // 2 - 1, y + 2, CASE['metal'])            # the clasp
    hm = x + w // 2 - 1                                      # the handle
    s.set(hm - 1, y - 1, CASE['out']); s.set(hm + 2, y - 1, CASE['out'])
    s.set(hm, y - 2, CASE['out']); s.set(hm + 1, y - 2, CASE['out'])


def hand_case(s, below, minx):
    """hang the case from her right hand: the lowest skin pixel right of column minx, under row below"""
    hs = [(x, y) for (x, y), p in s.px.items() if is_skin(p) and x >= minx and y >= below]
    if not hs: return
    hy = max(y for _, y in hs); hxx = max(x for x, y in hs if y == hy)
    case(s, hxx - 3, hy + 2)
    s.set(hxx - 1, hy, s.get(hxx - 1, hy)); s.set(hxx, hy + 1, hx('#ffece2'))   # fingers round the handle


def line(x0, y0, x1, y1):
    n = abs(y1 - y0)
    return [(round(x0 + (x1 - x0) * i / n), y0 + (i if y1 > y0 else -i)) for i in range(n + 1)]


def main():
    out = {}
    for pose in POSES:
        s = Img(Image.open(os.path.join(ROOT, 'assets', 'alice-%s.png' % pose)))
        redress(s, pose)
        if pose in ('stand', 'walk', 'walk1', 'walk2', 'walk3', 'walk4'):
            top = min(y for (x, y), p in s.px.items() if is_red_hair(p))
            # hair from the top row: the walk frames bob by a row
            rehair(s, top + 11, [line(9, top + 9, 8, top + 16), line(19, top + 9, 20, top + 16)],
                   bow_rows=(top, top + 3, 16, 22), trim=(top + 6, 20))
            hat(s, 14, top - 1 if top > 0 else 0)
            hand_case(s, top + 15, 16)
        elif pose == 'sit':
            rehair(s, 12, [line(20, 9, 19, 16), line(30, 9, 31, 16)], bow_rows=(0, 3, 26, 33), trim=(7, 31))
            case(s, 33, 22)                         # beside her on the floor, her hand resting on it
        elif pose == 'twirl':
            # falling: Alice's hair streams up in a flame. Take all of it away and draw Anne's own: a neat cap round
            # her face with a fringe, and the two braids flung up and out from beside her ears
            orig = Img(Image.open(os.path.join(ROOT, 'assets', 'alice-twirl.png')))
            for (x, y), p in list(s.px.items()):          # all the hair (and the bow in it), down to her shoulders
                if is_red_hair(p) or (y < 29 and p[3] and not is_skin(p) and (x, y) not in TWIRL_EYES):
                    s.set(x, y, (0, 0, 0, 0))
            cx, cy, rx, ry = 18.5, 23.5, 5.6, 5.6
            cap = {(x, y) for y in range(15, 29) for x in range(10, 28)
                   if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 and y <= 27}
            cap = {(x, y) for (x, y) in cap if not (is_skin(s.get(x, y)) and y > 22) and (x, y) not in TWIRL_EYES}
            for (x, y) in cap:
                edge = any((x + dx, y + dy) not in cap and not is_skin(s.get(x + dx, y + dy)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                d = (x + 0.5 - (cx - 2)) ** 2 + (y + 0.5 - (cy - 3)) ** 2
                c = BR['out'] if edge else BR['light'] if d < 5 else BR['dark'] if x > cx + 2 or y > cy + 1 else BR['base']
                s.set(x, y, c)
            for x in (17, 20): s.set(x, 23, BR['base'])     # a ragged fringe
            for (x, y) in ((17, 28), (18, 28), (19, 28), (20, 28), (18, 29), (19, 29)):   # her neck, where the hair hid it
                if not s.get(x, y)[3] or is_red_hair(s.get(x, y)): s.set(x, y, hx('#ffece2') if y == 28 else hx('#e4b8a8'))
            for (x, y) in TWIRL_EYES: s.set(x, y, orig.get(x, y))
            b1 = [(round(13 - i * 0.9), 23 - i) for i in range(9)]
            b2 = [(round(23 + i * 0.9), 23 - i) for i in range(9)]
            for b in (b1, b2):                       # plaits pointing up: draw them tip-last so the ribbon sits at the top
                for i, (x, y) in enumerate(b[:-1]):
                    a, c = (BR['light'], BR['dark']) if i % 2 == 0 else (BR['base'], BR['light'])
                    s.set(x, y, a); s.set(x + 1, y, c); s.set(x - 1, y, BR['out']); s.set(x + 2, y, BR['out'])
                x, y = b[-1]
                for dx in (-1, 0, 1, 2): s.set(x + dx, y, RIBBON)
                for dx, c in ((-1, BR['out']), (0, BR['light']), (1, BR['base']), (2, BR['out'])): s.set(x + dx, y - 1, c)
                s.set(x, y - 2, BR['out']); s.set(x + 1, y - 2, BR['out'])
        out[pose] = s.image()
    # the hat and the case on their own, for when they fly off
    h = Img(Image.new('RGBA', (13, 7))); hat(h, 6, 1); out['hat'] = h.image().crop(h.image().getbbox())
    c = Img(Image.new('RGBA', (12, 10))); case(c, 2, 3); out['case'] = c.image().crop(c.image().getbbox())
    for k, im in out.items(): im.save(os.path.join(ROOT, 'assets', 'alice-anne-%s.png' % k))
    if len(sys.argv) > 1:
        S, pad = 8, 12
        names = list(out)
        W = sum(out[n].width * S + pad for n in names); H = max(out[n].height for n in names) * S
        sheet = Image.new('RGBA', (W, H), (214, 228, 214, 255)); x = 0
        for n in names:
            big = out[n].resize((out[n].width * S, out[n].height * S), Image.NEAREST)
            sheet.paste(big, (x, H - big.height), big); x += big.width + pad
        sheet.save(sys.argv[1])


if __name__ == '__main__':
    main()
