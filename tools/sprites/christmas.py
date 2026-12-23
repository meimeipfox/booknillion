"""Christmas Special 2026: a grumpy green Christmas goblin, Alice-sized, drawn from shaded shapes.

Run:  python3 tools/sprites/christmas.py [preview.png]
Writes assets/alice-christmas-<pose>.png (stand, walk, walk1-4, twirl, sit) plus the two things that
fly off when he falls: assets/alice-christmas-hat.png and assets/alice-christmas-gift.png.
Sizes match the Chocolatier (stand 29x53, twirl 41x50, sit 40x36), so he stands exactly as tall as Alice.
"""
import math, sys, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')

def hx(s):
    s = s.lstrip('#'); return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), 255)

# ramps: [rim, shadow, base, light, shine]
RAMP = {
    'skin':  ['#2c4a14', '#4d7d1c', '#74a82a', '#9dc93e', '#c6e46c'],
    'fur':   ['#22400e', '#3e6a16', '#5f9322', '#83b432', '#a9d150'],   # head tufts, a little darker than skin
    'red':   ['#5c0f1e', '#981c30', '#c62b3c', '#e04a52', '#f27a76'],
    'white': ['#9aa2bc', '#c9cfe0', '#eef0f8', '#ffffff', '#ffffff'],
    'blue':  ['#16306e', '#2350a8', '#2f6fd0', '#4f92ea', '#86baf6'],
    'gold':  ['#7a5010', '#b8841c', '#e8b42a', '#f8d457', '#fff0a0'],
    'shoe':  ['#14301a', '#21492a', '#2f6638', '#428a4c', '#62ab68'],
    'belt':  ['#140c12', '#24161e', '#33222c', '#46303c', '#5a4050'],
}
COL = {k: [hx(c) for c in v] for k, v in RAMP.items()}
INK = hx('#1d2410'); EYE = hx('#f6dc3a'); EYE_D = hx('#c89a18'); PUPIL = hx('#7a1418')
MOUTH = hx('#2a1a14'); TOOTH = hx('#fffbe8'); CHEEK = hx('#8fb83a'); BELL = COL['gold']


class Part:
    """A shape of one material; shaded on its own so overlapping parts keep a readable edge."""
    def __init__(self, mat, rim=True):
        self.mat, self.rim, self.px = mat, rim, set()

    def ellipse(self, cx, cy, rx, ry, rot=0.0):
        c, s = math.cos(rot), math.sin(rot)
        for y in range(int(cy - max(rx, ry)) - 2, int(cy + max(rx, ry)) + 3):
            for x in range(int(cx - max(rx, ry)) - 2, int(cx + max(rx, ry)) + 3):
                dx, dy = x + 0.5 - cx, y + 0.5 - cy
                u, v = dx * c + dy * s, -dx * s + dy * c
                if (u / rx) ** 2 + (v / ry) ** 2 <= 1.0: self.px.add((x, y))
        return self

    def poly(self, pts):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)) - 1, int(max(ys)) + 2):
            yc, xs = y + 0.5, []
            for i in range(len(pts)):
                (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % len(pts)]
                if (y0 <= yc < y1) or (y1 <= yc < y0): xs.append(x0 + (yc - y0) * (x1 - x0) / (y1 - y0))
            xs.sort()
            for a, b in zip(xs[::2], xs[1::2]):
                for x in range(int(math.floor(a + 0.5)), int(math.floor(b + 0.5))): self.px.add((x, y))
        return self

    def rect(self, x, y, w, h):
        for yy in range(y, y + h):
            for xx in range(x, x + w): self.px.add((xx, yy))
        return self

    def line(self, x0, y0, x1, y1, w0, w1=None):
        """a tapered capsule: a limb from (x0,y0) to (x1,y1), w0 wide at the start, w1 at the end"""
        w1 = w0 if w1 is None else w1
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) * 3))
        for i in range(n + 1):
            t = i / n; r = (w0 + (w1 - w0) * t) / 2
            cx, cy = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            for y in range(int(cy - r) - 1, int(cy + r) + 2):
                for x in range(int(cx - r) - 1, int(cx + r) + 2):
                    if (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r + 0.15: self.px.add((x, y))
        return self

    def path(self, pts, w0, w1=None):
        w1 = w0 if w1 is None else w1
        for i in range(len(pts) - 1):
            a, b = w0 + (w1 - w0) * i / (len(pts) - 1), w0 + (w1 - w0) * (i + 1) / (len(pts) - 1)
            self.line(*pts[i], *pts[i + 1], a, b)
        return self

    def cut(self, other):
        self.px -= other.px if isinstance(other, Part) else set(other); return self


class Sprite:
    def __init__(self, w, h):
        self.w, self.h, self.im = w, h, {}

    def add(self, part, light=(-1, -1)):
        P, R = part.px, COL[part.mat]
        inside = lambda x, y: (x, y) in P
        for (x, y) in P:
            if not (0 <= x < self.w and 0 <= y < self.h): continue
            edge_dr = not inside(x + 1, y) or not inside(x, y + 1)
            edge_ul = not inside(x - 1, y) or not inside(x, y - 1)
            if part.rim and edge_dr: c = R[0]
            elif part.rim and edge_ul: c = R[1] if not inside(x, y - 1) and inside(x, y + 1) and y > 0 and False else R[3]
            else:
                # how far to the lit (up-left) and shadowed (down-right) sides
                d_ul = next((k for k in range(1, 5) if not inside(x - k, y - k)), 5)
                d_dr = next((k for k in range(1, 5) if not inside(x + k, y + k)), 5)
                d_r = next((k for k in range(1, 5) if not inside(x + k, y)), 5)
                if d_dr <= 1 or d_r <= 1: c = R[1]
                elif d_ul <= 1: c = R[4]
                elif d_ul <= 2: c = R[3]
                else: c = R[2]
            self.im[(x, y)] = c
        return self

    def dot(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h: self.im[(x, y)] = c
        return self

    def dots(self, pts, c):
        for p in pts: self.dot(p[0], p[1], c)
        return self

    def flip(self):
        s = Sprite(self.w, self.h); s.im = {(self.w - 1 - x, y): c for (x, y), c in self.im.items()}; return s

    def image(self):
        img = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        for (x, y), c in self.im.items(): img.putpixel((x, y), c)
        return img


# ================================================================ body parts

def santa_hat(s, x, y, flop=1):
    """band's left edge at x, band's top row at y; the floppy tip falls to the left (flop=1) or right (-1)"""
    cone = Part('red')
    if flop == 1:
        cone.poly([(x + 1, y + 1), (x + 13, y + 1), (x + 11, y - 4), (x + 7, y - 7), (x + 2, y - 7), (x - 2, y - 4), (x - 3, y - 1), (x + 1, y - 2)])
        tip = (x - 3, y)
    else:
        cone.poly([(x + 1, y + 1), (x + 13, y + 1), (x + 17, y - 2), (x + 16, y - 5), (x + 12, y - 7), (x + 7, y - 7), (x + 3, y - 4)])
        tip = (x + 17, y)
    s.add(cone)
    band = Part('white').ellipse(x + 7, y + 1.7, 7.6, 1.9)
    s.add(band)
    s.add(Part('white').ellipse(tip[0] + 0.5, tip[1] + 0.8, 2.1, 2.1))
    return s


def head(s, cx, cy, mood='grin', hat=True, look=0, tufts=False, flop=1):
    """cx, cy: the middle of his face. mood: grin | wide (surprised, falling) | smug (sitting)"""
    # pointed goblin ears, poking out under the hat
    for side in (-1, 1):
        e = Part('skin')
        e.poly([(cx + side * 4.5, cy - 1.5), (cx + side * 10.5, cy - 4.5), (cx + side * 9, cy - 2.6), (cx + side * 5, cy + 2.5)])
        s.add(e)
        s.dot(int(cx + side * 7 - (1 if side > 0 else 0)), int(cy - 2), COL['skin'][1])
    f = Part('skin')
    f.ellipse(cx, cy, 5.6, 5.2)
    f.ellipse(cx, cy + 2, 6.4, 3.4)                     # wide grinning jaw
    s.add(f)
    if tufts:                                           # bald under the hat, but for three scruffy curls
        t = Part('fur', rim=False)
        t.path([(cx - 1.5, cy - 4.6), (cx - 2, cy - 7), (cx - 3.5, cy - 7.6)], 1.3, 1.0)
        t.path([(cx + 1, cy - 4.8), (cx + 1.8, cy - 7.4), (cx + 3.2, cy - 7.8)], 1.3, 1.0)
        s.add(t)
    ex = cx + look
    # heavy brows, scowling down toward the nose: that sly look
    if mood == 'wide':
        s.dots([(int(ex) - 4, int(cy) - 4), (int(ex) - 3, int(cy) - 5), (int(ex) - 2, int(cy) - 5)], COL['fur'][0])
        s.dots([(int(ex) + 1, int(cy) - 5), (int(ex) + 2, int(cy) - 5), (int(ex) + 3, int(cy) - 4)], COL['fur'][0])
    else:
        s.dots([(int(ex) - 4, int(cy) - 4), (int(ex) - 3, int(cy) - 4), (int(ex) - 2, int(cy) - 3), (int(ex) - 1, int(cy) - 3)], COL['fur'][0])
        s.dots([(int(ex) + 1, int(cy) - 3), (int(ex) + 2, int(cy) - 3), (int(ex) + 3, int(cy) - 4), (int(ex) + 4, int(cy) - 4)], COL['fur'][0])
    # eyes: yellow, half-lidded unless he's startled
    for ox in (-3, 2):
        x, y = int(ex) + ox, int(cy) - 2
        if mood == 'wide':
            s.dots([(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)], EYE); s.dot(x + (1 if ox < 0 else 0), y + 1, PUPIL)
        else:
            s.dots([(x, y + 1), (x + 1, y + 1)], EYE); s.dot(x + (1 if ox < 0 else 0), y + 1, PUPIL)
            s.dots([(x, y), (x + 1, y)], EYE_D)
    s.dot(int(ex), int(cy) + 1, COL['skin'][1])         # nose
    my = int(cy) + 3
    if mood == 'wide':                                  # a gasping little O, half delighted
        s.dots([(int(ex) - 1, my), (int(ex), my), (int(ex) - 1, my + 1), (int(ex), my + 1)], MOUTH)
        s.dot(int(ex) - 1, my, TOOTH)
    else:                                               # the long sneaky grin, curling up at both ends
        L, Rr = int(ex) - 4, int(ex) + 4
        s.dots([(L, my - 1), (Rr, my - 1)], MOUTH)
        s.dots([(x, my) for x in range(L + 1, Rr)], MOUTH)
        if mood == 'grin': s.dots([(x, my) for x in range(L + 2, Rr - 1, 2)], TOOTH)
        s.dots([(L - 1, my - 1), (Rr + 1, my - 1)], CHEEK)
    if hat: santa_hat(s, int(cx) - 7, int(cy) - 6, flop)
    return s


def coat(s, cx, top, hem, flare=0, belt=True):
    """the Santa coat: shoulders at row top, white fur hem at row hem"""
    c = Part('red')
    c.poly([(cx - 3.8, top), (cx + 3.8, top), (cx + 6 + flare, hem), (cx - 6 - flare, hem)])
    c.ellipse(cx + 0.4, top + (hem - top) * 0.62, 6.4 + flare * 0.5, (hem - top) * 0.42)   # his round belly
    s.add(c)
    s.add(Part('white').ellipse(cx, hem + 0.6, 6.8 + flare, 1.7))
    s.add(Part('white').rect(int(cx) - 1, top + 1, 2, hem - top - 1))          # the fur placket down his front
    if belt:
        by = top + int((hem - top) * 0.55)
        s.add(Part('belt').rect(int(cx - 5.2 - flare * 0.4), by, int(10.4 + flare * 0.8) + 1, 2))
        s.dots([(int(cx) - 1, by), (int(cx), by), (int(cx) + 1, by), (int(cx) - 1, by + 1), (int(cx) + 1, by + 1)], COL['gold'][3])
        s.dot(int(cx), by + 1, COL['belt'][1])
    s.add(Part('white').ellipse(cx, top + 0.6, 4.8, 1.7))                     # fur collar
    return s


def arm(s, sh, el, hand, cuff=True):
    """a red sleeve from shoulder to elbow to wrist, a white cuff and a green hand"""
    p = Part('red').path([sh, el, hand], 3.2, 2.6)
    s.add(p)
    hx_, hy = hand
    ex_, ey = el
    d = math.hypot(hx_ - ex_, hy - ey) or 1
    ux, uy = (hx_ - ex_) / d, (hy - ey) / d
    if cuff: s.add(Part('white').line(hx_ - ux * 0.6, hy - uy * 0.6, hx_ + ux * 0.4, hy + uy * 0.4, 3.4))
    s.add(Part('skin').ellipse(hx_ + ux * 1.6, hy + uy * 1.6, 1.6, 1.6))
    # one long goblin finger, curled
    s.dot(int(round(hx_ + ux * 3.1)), int(round(hy + uy * 3.1)), COL['skin'][1])
    return s


def leg(s, hip, knee, foot, toe=-1):
    """a skinny green leg ending in a curly-toed elf shoe; toe=-1 curls left, 1 curls right"""
    s.add(Part('skin').path([hip, knee, foot], 2.4, 2.0))
    fx, fy = foot
    sh = Part('shoe')
    sh.ellipse(fx + toe * 1.2, fy + 0.3, 2.9, 1.5)
    sh.path([(fx + toe * 3.5, fy + 0.3), (fx + toe * 5, fy - 0.8), (fx + toe * 5.2, fy - 2.2), (fx + toe * 4.2, fy - 2.6)], 1.6, 1.1)
    s.add(sh)
    s.dot(int(round(fx + toe * 4.0)), int(round(fy - 3.3)), BELL[3])       # jingle bell on the curl
    s.dot(int(round(fx + toe * 4.0)), int(round(fy - 3.3)) + 0, BELL[3])
    s.dots([(int(round(fx)) - 1, int(round(fy)) - 1), (int(round(fx)), int(round(fy)) - 1)], COL['white'][2])   # fur trim at the ankle
    return s


def gift(s, x, y, w=8, h=7, bow=True):
    """a blue present with a gold ribbon; (x, y) its top-left corner"""
    box = Part('blue').rect(x, y, w, h)
    s.add(box)
    mx = x + w // 2 - 1
    s.add(Part('gold', rim=False).rect(mx, y, 2, h))
    s.add(Part('gold', rim=False).rect(x, y + h // 2 - 1, w, 2))
    s.dot(mx, y + h // 2 - 1, COL['gold'][4])
    if bow:
        b = Part('gold')
        b.ellipse(mx - 1.2, y - 1.0, 1.9, 1.3, -0.4); b.ellipse(mx + 3.2, y - 1.0, 1.9, 1.3, 0.4)
        s.add(b)
        s.dots([(mx, y - 1), (mx + 1, y - 1)], COL['gold'][1])
    return s


# ================================================================ poses

def stand(walk=None):
    """walk: None (standing) or 1..4, the four walking frames"""
    s = Sprite(29, 53)
    bob = 0 if walk in (None, 1, 3) else -1
    # legs: [left foot x, right foot x, left lift, right lift]
    L = {None: (11, 17, 0, 0), 1: (9, 18, 0, 0), 2: (11, 16, 0, 2), 3: (13, 16, 0, 0), 4: (12, 17, 2, 0)}[walk]
    hipL, hipR = (12.2, 40 + bob), (15.8, 40 + bob)
    leg(s, hipL, (L[0] + 0.6, 45 - L[2] + bob * 0), (L[0] + 0.5, 50 - L[2]), -1)
    leg(s, hipR, (L[1] + 0.4, 45 - L[3]), (L[1] + 0.5, 50 - L[3]), 1)
    cx = 14
    swing = {None: 0, 1: 1.5, 2: 0, 3: -1.5, 4: 0}[walk]
    # far arm: hangs loose, swinging as he walks (behind the coat)
    # both arms come round to hold the present out in front of his belly
    arm(s, (cx - 3.6, 24 + bob), (cx - 6.4, 28 + bob), (cx - 4.2, 31.5 + bob))
    arm(s, (cx + 3.6, 24 + bob), (cx + 7.2, 27.5 + bob), (cx + 6.4, 31 + bob))
    coat(s, cx, 21 + bob, 39 + bob)
    head(s, cx, 15 + bob, 'grin', look=-1, flop=-1)   # looking the way Alice looks, hat tip trailing behind
    gx, gy = cx - 4, 28 + bob
    gift(s, gx, gy, 9, 8)
    # long green fingers curled over the sides of the box
    for hx_, hy_ in ((gx - 0.3, gy + 4.5), (gx + 9.3, gy + 4)):
        s.add(Part('skin').ellipse(hx_, hy_, 1.5, 1.7))
    s.dots([(gx, gy + 6), (gx + 8, gy + 5)], COL['skin'][1])
    return s


def twirl():
    """falling: arms flung out, one leg kicked up, hat and present flying off (drawn on their own)"""
    s = Sprite(41, 50)
    cx = 20
    leg(s, (18, 37), (14, 41), (10, 45), -1)          # one leg kicked out
    leg(s, (22, 37), (25, 42), (26, 47), 1)
    arm(s, (cx - 3.6, 23), (cx - 8.5, 20), (cx - 12, 15))    # reaching up after his hat
    coat(s, cx, 21, 37, flare=1.5)
    head(s, cx, 15, 'wide', hat=False, tufts=True, look=-1)
    arm(s, (cx + 3.6, 23), (cx + 9, 23), (cx + 13, 20))      # grabbing for the present
    return s


def sit():
    """sitting on the ground, legs out to the left like Alice, the present on his knees"""
    s = Sprite(40, 36)
    leg(s, (21, 30.5), (13, 28), (6, 31), -1)            # far knee bent up
    leg(s, (22, 33), (14, 33), (7, 33.5), -1)
    arm(s, (21.5, 18.5), (18, 22), (15.5, 25.5))       # far arm, round the box
    c = Part('red')
    c.poly([(21, 16), (27.5, 16), (31, 33.5), (19, 33.5)]); c.ellipse(25.5, 26.5, 6, 6.5)
    s.add(c)
    s.add(Part('white').rect(25, 17, 2, 16))
    s.add(Part('white').ellipse(25, 33.6, 7, 1.5))
    s.add(Part('belt').rect(19, 26, 13, 2)); s.dots([(25, 26), (26, 26), (27, 26), (25, 27), (27, 27)], COL['gold'][3])
    s.add(Part('white').ellipse(24.8, 16.5, 4.8, 1.7))
    head(s, 24.5, 10, 'grin', hat=False, tufts=True, look=-1)
    gift(s, 14, 24, 8, 7)
    arm(s, (28, 19), (29.5, 24), (24, 26.5))             # near arm hugging it close
    s.add(Part('skin').ellipse(22.2, 26.8, 1.5, 1.7))
    s.add(Part('skin').ellipse(14, 27.5, 1.4, 1.6))
    return s


def hat_alone():
    s = Sprite(20, 12)
    santa_hat(s, 4, 9 - 6 + 4)
    return s


def gift_alone():
    s = Sprite(10, 10)
    gift(s, 1, 2, 8, 7)
    return s


def present(opening=False):
    """the wrapped present that stands in for him in Cosmetics until it's opened (29x40, like a card's character)"""
    s = Sprite(29, 40)
    by, bh = 23, 16                                     # the box: rows 23..38
    box = Part('blue').rect(3, by, 23, bh)
    s.add(box)
    s.add(Part('gold', rim=False).rect(13, by, 3, bh))
    s.dots([(13, y) for y in range(by, by + bh)], COL['gold'][3]); s.dots([(15, y) for y in range(by, by + bh)], COL['gold'][1])
    # white snowflake dots on the paper
    for (x, y) in [(6, 27), (9, 33), (20, 26), (22, 34), (6, 36), (19, 31)]:
        s.dots([(x, y), (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], COL['blue'][4]); s.dot(x, y, COL['white'][3])
    if opening:                                         # light spilling out of the open box
        for (x, y) in [(9, 19), (14, 16), (19, 19), (6, 21), (22, 21), (14, 12), (11, 14), (17, 14)]:
            s.dot(x, y, COL['gold'][4])
        for (x, y) in [(14, 18), (10, 21), (18, 21)]:
            s.dots([(x, y), (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], COL['gold'][3]); s.dot(x, y, COL['white'][3])
        lx, ly, rot = 4, 9, -0.3                       # the lid, flying up and off to the left
    else:
        lx, ly, rot = 1, 19, 0.0
    lid = Part('blue')
    c, sn = math.cos(rot), math.sin(rot)
    def R(x, y):
        return (lx + 13.5 + (x - 13.5) * c - (y - 2.5) * sn, ly + 2.5 + (x - 13.5) * sn + (y - 2.5) * c)
    lid.poly([R(0, 0), R(27, 0), R(27, 5), R(0, 5)])
    s.add(lid)
    rb = Part('gold', rim=False); rb.poly([R(12, 0), R(15, 0), R(15, 5), R(12, 5)]); s.add(rb)
    # the big bow and its trailing ribbons
    bx, byy = R(13.5, -0.5)
    bow = Part('gold')
    bow.ellipse(bx - 4, byy - 3, 4.2, 2.8, -0.5 + rot); bow.ellipse(bx + 4, byy - 3, 4.2, 2.8, 0.5 + rot)
    bow.path([(bx - 1, byy), (bx - 4, byy + 3)], 1.6, 1.2); bow.path([(bx + 1, byy), (bx + 4, byy + 3)], 1.6, 1.2)
    s.add(bow)
    s.add(Part('gold').ellipse(bx, byy - 1.5, 1.9, 1.7))
    for dx in (-4, 4): s.dot(int(round(bx + dx)), int(round(byy - 3)), COL['gold'][0])   # the bow's loops
    if not opening:                                     # a little tag: To: you
        s.add(Part('white').rect(21, 30, 5, 4)); s.dots([(22, 31), (23, 31), (24, 31), (22, 32), (23, 32)], COL['red'][2])
        s.dot(20, 29, COL['red'][1])
    return s


def main():
    out = {
        'stand': stand(), 'walk': stand(), 'walk1': stand(1), 'walk2': stand(2), 'walk3': stand(3), 'walk4': stand(4),
        'twirl': twirl(), 'sit': sit(), 'hat': hat_alone(), 'gift': gift_alone(),
        'present': present(), 'present-open': present(True),
    }
    imgs = {}
    for k, s in out.items():
        im = s.image()
        bb = im.getbbox()
        if k in ('hat', 'gift'): im = im.crop(bb)     # props are trimmed tight: they're drawn centred
        if k.startswith('present'):                   # as tall as he is, standing on the same floor in the card
            tall = Image.new('RGBA', (29, 53), (0, 0, 0, 0)); tall.paste(im, (0, 53 - im.height)); im = tall
        imgs[k] = im
        im.save(os.path.join(ROOT, 'assets', 'alice-christmas-%s.png' % k))
    if len(sys.argv) > 1:
        S, pad = 8, 12
        names = list(imgs)
        W = sum(imgs[n].width * S + pad for n in names); H = max(imgs[n].height for n in names) * S
        sheet = Image.new('RGBA', (W, H), (214, 228, 214, 255)); x = 0
        for n in names:
            big = imgs[n].resize((imgs[n].width * S, imgs[n].height * S), Image.NEAREST)
            sheet.paste(big, (x, H - big.height), big); x += big.width + pad
        sheet.save(sys.argv[1])


if __name__ == '__main__':
    main()
