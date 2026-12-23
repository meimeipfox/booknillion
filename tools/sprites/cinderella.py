"""Cinderella: the artist's Alice, dressed for the ball. Her blonde hair is pinned up in a bun (where Alice's bow was), and
the dress and apron become one pale-blue ball gown with a white ruffled petticoat along the hem; two glass slippers.
(The fairy tale's Cinderella; not any film's drawing of her: no choker, headband or long gloves.)
When she falls one slipper comes off and tumbles beside her; sitting at the bottom she has one bare foot, and the
slipper lies next to her. Standing and walking, she has both on.

Run:  python3 tools/sprites/cinderella.py [preview.png]
Reads assets/alice-<pose>.png (the classic sprites) and writes assets/alice-cinderella-<pose>.png plus the slipper,
assets/alice-cinderella-slipper.png. Every pose keeps Alice's size and shape, so she stands and walks exactly like her.
"""
import os, sys
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from anne import Img, hx, is_skin, is_blue, is_white, is_dark, is_red, is_hair, find_eyes, ROOT, POSES

GLASS = {'out': hx('#4f9fc4'), 'mid': hx('#a9def2'), 'light': hx('#d8f3fb'), 'shine': hx('#ffffff')}
HAIR = {'out': hx('#ce922a'), 'mid': hx('#e4ac3a'), 'base': hx('#f8d060'), 'light': hx('#ffee9c')}
SKIN, SKIN_SHADE = hx('#ffece2'), hx('#e4b8a8')
PETTI = (hx('#ffffff'), hx('#dfeaf6'))       # the petticoat ruffle: white, and its shadow


def gown(L):
    """a light level (0-255) -> the gown's pale blue at that light"""
    t = max(0.0, min(1.0, (L - 40) / 200))
    a, b = (84, 150, 210), (206, 234, 252)
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)


lum = lambda p: 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]


def bow_pixels(s):
    """Alice's black bow (and its grey middle): the dark pixels with hair round them, near the top, grown through
    the dark pixels touching them"""
    out = set()
    for (x, y), p in s.px.items():
        if y < s.h * 0.45 and is_dark(p):
            nb = [s.get(x + dx, y + dy) for dx in (-2, -1, 0, 1, 2) for dy in (-2, -1, 0, 1, 2)]
            if sum(is_hair(q) for q in nb) >= 3: out.add((x, y))
    grow = True
    while grow:
        grow = False
        for (x, y), p in s.px.items():
            if (x, y) in out or y >= s.h * 0.45 or not p[3] or is_hair(p) or is_skin(p) or is_blue(p): continue
            if is_dark(p) or (max(p[:3]) < 140 and abs(p[0] - p[2]) < 40):
                if any((x + dx, y + dy) in out for dx in (-1, 0, 1) for dy in (-1, 0, 1)): out.add((x, y)); grow = True
    return out


def bun(s, box):
    """a round bun of hair over the bow's box (x0, y0, x1, y1): outlined, shaded, with a shine"""
    x0, y0, x1, y1 = box
    cx, cy, rx, ry = (x0 + x1) / 2 + 0.5, y0 + 2.6, 3.4, 3.0
    pts = {(x, y) for y in range(y0 - 2, y1 + 4) for x in range(x0 - 3, x1 + 4)
           if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1.05 and y >= 0}
    for (x, y) in pts:
        edge = any((x + dx, y + dy) not in pts for dx, dy in ((1, 0), (-1, 0), (0, -1))) or y == 0
        c = HAIR['out'] if edge else HAIR['light'] if (x < cx - 0.5 and y < cy - 0.5) else HAIR['mid'] if x > cx + 0.5 else HAIR['base']
        s.set(x, y, c)


def pin_up(s, cut, trim):
    """take the long hair away: below row cut it goes (outside her it's cleared, inside it becomes what's to its left),
    and from trim's row down, the hair out past trim's column goes too, so what's left hugs her head"""
    ty, tx = trim
    for y in range(ty, cut):
        for x in range(tx + 1, s.w):
            if is_hair(s.get(x, y)): s.set(x, y, (0, 0, 0, 0))
        if is_hair(s.get(tx, y)): s.set(tx, y, HAIR['out'])
    for y in range(cut, s.h):
        row = [s.get(x, y) for x in range(s.w)]
        for x in range(s.w):
            if not is_hair(row[x]): continue
            left = next((row[k] for k in range(x - 1, -1, -1) if row[k][3] and not is_hair(row[k])), None)
            right = any(row[k][3] and not is_hair(row[k]) for k in range(x + 1, s.w))
            below = next((s.get(x, y + k) for k in range(1, 7) if s.get(x, y + k)[3] and not is_hair(s.get(x, y + k))), None)
            s.set(x, y, (below or left) if (left and right) else (0, 0, 0, 0))   # hair over her shoulders: the dress under it
            row[x] = s.get(x, y)


def redress(s, hair=None, top_bun=None, eyes=None):
    """hair: (cut, trim) to pin her hair up into a bun; None to leave it loose (and just take the bow out)"""
    eyes = set(eyes or find_eyes(s))
    orig = dict(s.px)
    # 1. card suits off the apron (as for Anne): red or black pixels with apron white beside them
    for _ in range(3):
        for (x, y), p in list(s.px.items()):
            if (is_red(p) or is_dark(p)) and not is_hair(p):
                nb = [s.get(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
                if sum(is_white(q) for q in nb) >= (2 if is_red(p) else 4): s.set(x, y, hx('#fcfcfe'))
    # 2. the bow: a bun in its place, or (hair loose) hair
    bow = bow_pixels(s)
    if bow:
        box = (min(x for x, _ in bow), min(y for _, y in bow), max(x for x, _ in bow), max(y for _, y in bow))
        for q in bow: s.set(*q, (0, 0, 0, 0))
        if hair: pin_up(s, *hair)
        if top_bun:   # the bun goes on top (top_bun: its middle); where the bow sat on her hair is hair again
            for (x, y) in sorted(bow, key=lambda q: -q[1]):
                if is_hair(s.get(x, y + 1)) and is_hair(s.get(x - 1, y)) or is_hair(s.get(x, y + 1)) and is_hair(s.get(x + 1, y)): s.set(x, y, HAIR['base'])
            round_bun(s, *top_bun)
        elif hair: bun(s, box)
        else: [s.set(*q, HAIR['base']) for q in bow]
    # 3. shoes: black and grey in the bottom part -> glass (kept to put back after the dress)
    shoes = []
    for (x, y), p in list(s.px.items()):
        if y > s.h * 0.6 and p[3] and not is_white(p) and not is_blue(p) and not is_skin(p) and not is_hair(p):
            m = max(p[:3])
            if m < 60: shoes.append((x, y, GLASS['out']))
            elif m < 130 and abs(p[0] - p[2]) < 30: shoes.append((x, y, GLASS['mid']))
    # 4. one gown: the blue dress keeps its shading in pale blue; the apron (white with dress near it on both sides)
    #    turns the gown's lightest blues, so the front is one sweep of blue. Her white legs, below the skirt, stay white.
    blue = {q for q, p in orig.items() if is_blue(p) and q not in eyes}
    hem, top = {}, min(y for _, y in blue) if blue else 0
    for (x, y) in blue: hem[x] = max(hem.get(x, -1), y)
    def apron(x, y):   # white between the top of the dress and the hem of its column (her legs are below the hem)
        return y > top and y <= max(hem.get(x + d, -1) for d in (-1, 0, 1))
    dress, apr = set(), set()
    for (x, y), p in list(s.px.items()):
        if (x, y) in blue: s.set(x, y, gown(lum(p))); dress.add((x, y))
        elif is_white(p) and apron(x, y): s.set(x, y, gown(116)); dress.add((x, y)); apr.add((x, y))   # no apron: one even blue, no folds
    for (x, y) in list(blue):   # the apron's dark border and the shadow it cast: the same even blue, so no apron shape shows
        if lum(orig[(x, y)]) < 100 and any((x + dx, y + dy) in apr for dx in (-1, 0, 1) for dy in (-1, 0, 1)): s.set(x, y, gown(116))
    for (x, y), p in list(s.px.items()):   # odd pixels left on the dress (olive at the sleeve ends): dress
        if y > top and y <= max(hem.get(x + d, -1) for d in (-1, 0, 1)) and p[3] and not (is_blue(p) or is_white(p) or is_skin(p) or is_hair(p) or is_dark(p)):
            if any((x + dx, y + dy) in dress for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): s.set(x, y, gown(lum(p))); dress.add((x, y))
    texture(s, dress)
    # 5. the petticoat: under each column of the gown, a white ruffle (two rows, the upper one scalloped)
    cols = {}
    for (x, y) in dress: cols[x] = max(cols.get(x, -1), y)
    for x, y in cols.items():
        if y < s.h * 0.4: continue                     # not under her arms
        s.set(x, y, PETTI[0])
        if x % 3: s.set(x, y - 1, PETTI[1] if x % 3 == 2 else PETTI[0])
    for x, y, c in shoes: s.set(x, y, c)
    for x, y, c in shoes:   # a glint on each slipper: its topmost light glass
        if c == GLASS['mid'] and s.get(x, y - 1)[:3] + (255,) not in (GLASS['mid'], GLASS['out']): s.set(x, y, GLASS['light'])


def texture(s, dress):
    """the gown's fabric: soft folds fanning out from the waist down the skirt, a darker edge where the skirt turns
    away and a sheen on the bodice (no sparkles: at this size they read as polka dots)"""
    import math
    tone = lambda p: 40 + 200 * max(0.0, min(1.0, (p[0] - 84) / 122))          # back from gown() to a light level
    rows = {}
    for (x, y) in dress: rows.setdefault(y, []).append(x)
    top = min(rows)
    span = lambda y: (min(rows[y]), max(rows[y])) if y in rows else (0, -1)
    body = [y for y in range(top + 3, top + 14) if y in rows]
    waist = min(body, key=lambda y: span(y)[1] - span(y)[0]) if body else top + 6
    cx = (span(waist)[0] + span(waist)[1]) / 2
    for (x, y) in dress:
        p = s.get(x, y)
        if not is_blue(p): continue
        L = tone(p)
        if y > waist:
            u = (x + 0.5 - cx) / (y - waist + 4)                                  # folds fan out down the skirt
            L += 26 * math.sin(u * 9.5) - 6
            if any(not s.get(x + dx, y)[3] or (x + dx, y) not in dress for dx in (-1, 1)): L -= 22   # the edge turns away
            elif x > cx + (span(y)[1] - cx) * 0.6: L -= 10                       # light from the left: the right side in shade
        elif x < cx: L += 12                                                     # a sheen down the left of the bodice
        s.set(x, y, gown(L))


def round_bun(s, bx, by, br=3.3):
    """a round bun of hair, its middle at (bx, by): outlined, with a shine up and left and a line of shade where it meets her head"""
    pts = {(x, y) for y in range(int(by - br) - 1, int(by + br) + 2) for x in range(int(bx - br) - 1, int(bx + br) + 2)
           if ((x + 0.5 - bx) / br) ** 2 + ((y + 0.5 - by) / (br - 0.3)) ** 2 <= 1}
    for (x, y) in pts:
        edge = any((x + dx, y + dy) not in pts for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))   # outlined all round: a ball of its own
        d = (x + 0.5 - (bx - 1.2)) ** 2 + (y + 0.5 - (by - 1.2)) ** 2
        s.set(x, y, HAIR['out'] if edge else HAIR['light'] if d < 2.2 else HAIR['mid'] if x > bx + 0.5 else HAIR['base'])


def grow(s, top=5, bottom=4):
    """room above her head for the bun: top rows added, and bottom rows so her hips stay at the game's pivot
    (55% down the sprite: (53 + 5 + 4) * 0.55 = 29.15 + 5)"""
    t = Img(Image.new('RGBA', (s.w, s.h + top + bottom)))
    for (x, y), c in s.px.items(): t.set(x, y + top, c)
    return t


TWIRL_EYES = [(16, 26), (16, 27), (19, 26), (19, 27)]   # in the falling pose her eyes sit by the hair: keep them blue


def updo_falling(s):
    """falling, Alice's hair streams up in a flame: take all of it away and draw a neat cap of hair round her face, with
    a fringe, and the bun on top (as Anne's falling pose, with a bun in place of the braids)"""
    orig = Img(Image.open(os.path.join(ROOT, 'assets', 'alice-twirl.png')))
    for (x, y), p in list(s.px.items()):
        if is_hair(p) or (y < 29 and p[3] and not is_skin(p) and (x, y) not in TWIRL_EYES): s.set(x, y, (0, 0, 0, 0))
    cx, cy, rx, ry = 18.5, 23.5, 5.6, 5.6
    cap = {(x, y) for y in range(15, 29) for x in range(10, 28)
           if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 and y <= 27}
    cap = {(x, y) for (x, y) in cap if not (is_skin(s.get(x, y)) and y > 22) and (x, y) not in TWIRL_EYES}
    bx, by, br = 18.5, 16.3, 3.3                      # the bun, sitting on the crown
    cap |= {(x, y) for y in range(11, 21) for x in range(13, 25) if ((x + 0.5 - bx) / br) ** 2 + ((y + 0.5 - by) / (br - 0.3)) ** 2 <= 1}
    for (x, y) in cap:
        edge = any((x + dx, y + dy) not in cap and not is_skin(s.get(x + dx, y + dy)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        inbun = ((x + 0.5 - bx) / br) ** 2 + ((y + 0.5 - by) / (br - 0.3)) ** 2 <= 1
        d = (x + 0.5 - (bx - 1.2 if inbun else cx - 2)) ** 2 + (y + 0.5 - (by - 1.2 if inbun else cy - 3)) ** 2
        c = HAIR['out'] if edge else HAIR['light'] if d < (2.2 if inbun else 5) else HAIR['mid'] if x > cx + 2 or y > cy + 1 else HAIR['base']
        s.set(x, y, c)
    for x in range(15, 23):                            # where the bun meets her head: a line of shade
        if (x, 19) in cap and s.get(x, 19) != HAIR['out']: s.set(x, 19, HAIR['mid'])
    for x in (17, 20): s.set(x, 23, HAIR['base'])      # a ragged fringe
    for (x, y) in ((17, 28), (18, 28), (19, 28), (20, 28), (18, 29), (19, 29)):   # her neck, where the hair hid it
        if not s.get(x, y)[3] or is_hair(s.get(x, y)): s.set(x, y, SKIN if y == 28 else SKIN_SHADE)
    for (x, y) in TWIRL_EYES: s.set(x, y, orig.get(x, y))


def updo(s, eyes):
    """standing, walking and sitting: the same up-do as falling. All of Alice's hair goes (inside her outline it becomes
    what's beside it; outside, it's cleared), then a neat cap of hair is drawn over the top of her head, cut above
    her ears, with the round bun on the crown. eyes: her eye pixels, found before the dress was recoloured"""
    ey = min(y for _, y in eyes); ex = (min(x for x, _ in eyes) + max(x for x, _ in eyes)) / 2
    pin_up(s, ey + 2, (0, s.w))                        # below eye level, the long hair goes
    for (x, y), p in list(s.px.items()):               # above it, all of it (and the bow) goes
        if y < ey + 2 and is_hair(p): s.set(x, y, (0, 0, 0, 0))
    cx, cy, rx, ry = ex + 1.0, ey - 0.8, 5.6, 4.6
    cap = {(x, y) for y in range(int(cy - ry) - 1, ey + 2) for x in range(int(cx - rx) - 1, int(cx + rx) + 2)
           if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 and y >= 0}
    cap = {(x, y) for (x, y) in cap if not (is_skin(s.get(x, y)) and y >= ey - 1) and (x, y) not in eyes}
    for (x, y) in cap:
        edge = any((x + dx, y + dy) not in cap and not is_skin(s.get(x + dx, y + dy)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        d = (x + 0.5 - (cx - 2)) ** 2 + (y + 0.5 - (cy - 2)) ** 2
        s.set(x, y, HAIR['out'] if edge else HAIR['light'] if d < 4 else HAIR['mid'] if x > cx + 2 or y > cy + 2 else HAIR['base'])
    for x in (int(ex) - 1, int(ex) + 2):               # a ragged fringe over her forehead
        if (x, ey - 2) in cap: s.set(x, ey - 2, HAIR['base'])
    round_bun(s, cx, cy - ry - 1.5, 3.4)


def sit_neck(s):
    """sitting, the long hair hung round her neck and over her shoulders; with it gone, clear what was left there
    (rows 12-16: the chin to the top of her shoulders, besides her raised hand) and give her a neck"""
    for y in range(12, 17):
        for x in range(19, s.w):
            if not is_skin(s.get(x, y)) and not is_hair(s.get(x, y)): s.set(x, y, (0, 0, 0, 0))
        for x in range(19, s.w):                       # the face is above row 15; below it only the neck stays
            if y >= 15 and is_skin(s.get(x, y)) and x not in (23, 24): s.set(x, y, (0, 0, 0, 0))
    for y in range(14, 17):
        s.set(23, y, SKIN); s.set(24, y, SKIN)
    for y in range(16, 21):                            # the end of her right sleeve: hair-shade skin there becomes sleeve
        for x in range(31, s.w):
            if is_skin(s.get(x, y)): s.set(x, y, s.get(x - 1, y) if is_blue(s.get(x - 1, y)) else (0, 0, 0, 0))
    for y in range(12, 15):                            # a lock's last pixel, left floating by her ear
        for x in range(28, s.w):
            if is_skin(s.get(x, y)): s.set(x, y, (0, 0, 0, 0))


def neckline(s, nc, tr=None):
    """a scoop neckline: her neck (columns nc and nc+1) down to the dress, then a U of bare skin across her collarbone
    (8, 6 and 4 pixels wide), with a shadow each side of the hollow of her throat; the puffed sleeves stay on her
    shoulders. tr: the dress's first full row (found when not given)"""
    if tr is None:
        tr = next(y for y in range(s.h) if sum(1 for x in range(s.w) if s.get(x, y)[3] and is_blue(s.get(x, y))) >= 8)
    for y in (tr - 2, tr - 1):
        s.set(nc, y, SKIN); s.set(nc + 1, y, SKIN)
    for i, (a, b) in enumerate(((nc - 3, nc + 4), (nc - 2, nc + 3), (nc - 1, nc + 2))):
        for x in range(a, b + 1): s.set(x, tr + i, SKIN)
    for x in (nc - 2, nc - 1, nc + 2, nc + 3): s.set(x, tr, SKIN_SHADE)    # the collarbone: a short line out from her throat each side


def bare_foot(s, box):
    """the shoe in box (x0, y0, x1, y1) comes off: the glass there becomes her foot, outlined in a darker skin"""
    x0, y0, x1, y1 = box
    glass = set(GLASS.values())
    foot = {(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if s.get(x, y)[:3] + (255,) in glass}
    for (x, y) in foot:
        edge = any(not s.get(x + dx, y + dy)[3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        s.set(x, y, SKIN_SHADE if edge else SKIN)


SLIPPER = [   # a glass slipper side on: toe to the left, a little heel at the back
    '......OO',
    '.....OSO',
    'OOO.OLLO',
    'OSLOLLLO',
    'OLLLLMLO',
    '.OOOOOOO',
    '......O.',
]


def slipper():
    c = {'O': GLASS['out'], 'L': GLASS['light'], 'M': GLASS['mid'], 'S': GLASS['shine']}
    s = Img(Image.new('RGBA', (len(SLIPPER[0]), len(SLIPPER))))
    for y, row in enumerate(SLIPPER):
        for x, ch in enumerate(row):
            if ch in c: s.set(x, y, c[ch])
    return s.image()


def main():
    out = {}
    for pose in POSES:
        s = Img(Image.open(os.path.join(ROOT, 'assets', 'alice-%s.png' % pose)))
        if pose == 'twirl':
            redress(s)
            updo_falling(s)
            neckline(s, 18, 30)
            bare_foot(s, (4, 63, 9, 66))                   # the kicked-out foot: its slipper flies off
        elif pose == 'sit':
            s = grow(s)
            eyes = [(21, 10), (21, 11), (24, 10), (24, 11)]   # her left eye has hair beside it, so it isn't found: given here
            redress(s, eyes=eyes)
            updo(s, eyes)
            sit_neck(s)
            neckline(s, 23, 17)
            bare_foot(s, (0, 34, 4, 37))                   # the foot stretched out to the left; the slipper lies by it
        else:
            s = grow(s)
            top = min(y for (x, y), p in s.px.items() if is_hair(p))   # the walk frames bob by a row
            eyes = find_eyes(s)
            redress(s)
            updo(s, eyes)
            neckline(s, 13)
        out[pose] = s.image()
    out['slipper'] = slipper()
    for k, im in out.items(): im.save(os.path.join(ROOT, 'assets', 'alice-cinderella-%s.png' % k))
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
