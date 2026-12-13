"""Draw the Adventure cast (enemies and townspeople) as original pixel-art masters.

No image service and no reference images are used. Every figure is a jointed
puppet: skeleton angles per pose, muscle-shaped limbs and clothing shapes on the
bones. Each part is shaded as a volume (a height field grown from its outline,
lit from the upper front) and banded into a six-tone ramp built the way the
roster sprites are coloured: warm near-black outline, shadows shifted towards
red, highlights towards yellow, high saturation. The output follows
docs/ENEMY_ART_SPEC.md:

    references/<fighter>/<costume>/{motion,normal,special}.png  1536x1024, 4x3 cells
    references/<fighter>/<costume>/selection-chest.png           1400x1100 bust
    references/<fighter>/<costume>/drawn.json                   standing height for the packer

tools/pack_fighters.py then crops, reduces and indexes them like every other
costume. Run:  python tools/draw_story_cast.py [costume ...]
"""
from __future__ import annotations

import colorsys
import json
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / "references"
CELL = (384, 341)
SHEET = (1536, 1024)
PAD = 10
LIGHT = (0.6, -0.8)  # unit vector from a surface towards the light: up and forward
RNG = random.Random(1946)
GRAIN = Image.frombytes("L", (256, 256), bytes(RNG.randrange(0, 15) for _ in range(256 * 256)))


# ---------------------------------------------------------------- colours

def rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def towards(h, target, amount):
    """Move hue h (0..1) towards target along the short way by `amount` (0..1 of a turn)."""
    d = (target - h + .5) % 1 - .5
    step = max(-abs(amount), min(abs(amount), d))
    return (h + step) % 1


def ramp(base):
    """Six tones: outline, deep shadow, shadow, base, light, highlight."""
    r, g, b = (c / 255 for c in rgb(base))
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    warm = min(1, s * 2.2)  # greys and whites barely shift hue

    def tone(kv, ks, add_s, hue_to, hue_amt):
        hh = towards(h, hue_to, hue_amt * warm) if hue_amt else h
        ss = max(0, min(1, s * ks + add_s * warm))
        vv = max(0, min(.99, v * kv))
        return tuple(round(c * 255) for c in colorsys.hsv_to_rgb(hh, ss, vv))

    return [tone(.16, 1.1, .28, .97, .06),
            tone(.46, 1.1, .08, .97, .045),
            tone(.70, 1.06, .04, .97, .025),
            tone(1.0, 1.0, 0, 0, 0),
            tone(1.14, .9, 0, .13, .02),
            tone(1.3, .72, 0, .14, .035)]


class Mat:
    def __init__(self, base, line=None):
        self.ramp = ramp(base)
        if line:
            self.ramp[0] = rgb(line)

    @property
    def line(self):
        return self.ramp[0]

    @property
    def base(self):
        return self.ramp[3]

    @property
    def shadow(self):
        return self.ramp[2]

    @property
    def light(self):
        return self.ramp[4]

    def dim(self, k):
        m = Mat.__new__(Mat)
        m.ramp = [tuple(round(c * (k + (1 - k) * .25)) for c in col) for col in self.ramp]
        m.ramp[0] = self.ramp[0]
        return m


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


# ---------------------------------------------------------------- geometry

def ang(a, length=1.0):
    """Direction for an angle in degrees: 0 down, 90 forward (right), 180 up, -90 back."""
    r = math.radians(a)
    return (math.sin(r) * length, math.cos(r) * length)


def add(p, *vs):
    x, y = p
    for v in vs:
        x += v[0]
        y += v[1]
    return (x, y)


def scale(v, k):
    return (v[0] * k, v[1] * k)


def lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def hull(points):
    pts = sorted(set((round(x, 2), round(y, 2)) for x, y in points))
    if len(pts) < 3:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


class Frame:
    """A local frame: x forward, y up, from an origin, rotated by `tilt` degrees forward."""

    def __init__(self, origin, tilt, unit):
        self.o = origin
        self.up = ang(180 - tilt)
        self.fw = ang(90 - tilt)
        self.u = unit

    def __call__(self, x, y):
        return add(self.o, scale(self.fw, x * self.u), scale(self.up, y * self.u))

    def poly(self, pts):
        return [self(x, y) for x, y in pts]


def box(c, rx, ry):
    return (round(c[0] - rx), round(c[1] - ry), round(c[0] + rx), round(c[1] + ry))


def shifted(m, dx, dy):
    out = Image.new("L", m.size, 0)
    out.paste(m, (round(dx), round(dy)))
    return out


def capsule(d, a, b, ra, rb):
    d.ellipse(box(a, ra, ra), fill=255)
    d.ellipse(box(b, rb, rb), fill=255)
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy) or 1
    px, py = -dy / n, dx / n
    d.polygon([(round(a[0] + px * ra), round(a[1] + py * ra)), (round(b[0] + px * rb), round(b[1] + py * rb)),
               (round(b[0] - px * rb), round(b[1] - py * rb)), (round(a[0] - px * ra), round(a[1] - py * ra))], fill=255)


def muscle(a, b, ra, rb, profile):
    """Polygon of a limb from a to b. `profile` lists (t, back, front) width factors;
    the back is the side to the left of the bone direction."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy) or 1
    d = (dx / n, dy / n)
    side = (-d[1], d[0])
    left, right = [], []
    for t, back, front in profile:
        r = ra + (rb - ra) * t
        c = lerp(a, b, t)
        left.append(add(c, scale(side, r * back)))
        right.append(add(c, scale(side, -r * front)))
    return left + right[::-1]


UPPER = [(0, 1.0, 1.0), (.15, 1.08, 1.05), (.45, .96, 1.08), (.75, .86, .9), (1, .8, .82)]
FORE = [(0, .95, .95), (.22, 1.06, 1.02), (.55, .9, .86), (1, .7, .72)]
THIGH = [(0, 1.0, 1.0), (.28, 1.04, 1.08), (.62, .92, .96), (1, .78, .8)]
SHIN = [(0, .92, .9), (.28, 1.14, .86), (.62, .92, .76), (1, .62, .62)]


# ---------------------------------------------------------------- painting

class Painter:
    def __init__(self, size, unit):
        self.size = size
        self.img = Image.new("RGBA", size)
        self.s = unit / 36.0
        self.lw = max(3, round(3.0 * self.s))

    def mask(self):
        return Image.new("L", self.size, 0)

    def volume(self, part, soft=1.0):
        """Ramp index image (1..5) for a part shaded as a rounded volume."""
        w, h = part.size
        f = min(1.0, 150 / max(w, h))
        small = part.resize((max(1, round(w * f)), max(1, round(h * f))), Image.Resampling.BILINEAR)
        small = small.point(lambda v: 255 if v >= 128 else 0)
        layers, e = [], small
        while e.getbbox() and len(layers) < 80:
            layers.append(e)
            e = e.filter(ImageFilter.MinFilter(3))
        n = max(1, len(layers))
        step = max(1, 255 // n)
        acc = Image.new("L", small.size, 0)
        for layer in layers:
            acc = ImageChops.add(acc, layer.point(lambda v, s=step: s if v else 0))
        top = max(1, acc.getextrema()[1])
        prof = [round(255 * math.sqrt(max(0.0, 1 - (1 - min(1.0, i / top)) ** 2))) for i in range(256)]
        height = acc.point(prof).filter(ImageFilter.GaussianBlur(.9)).resize((w, h), Image.Resampling.BILINEAR)
        radius = n / f
        d = max(1.5, radius * .32)
        ahead = shifted(height, -LIGHT[0] * d, -LIGHT[1] * d)
        behind = shifted(height, LIGHT[0] * d, LIGHT[1] * d)
        slope = ImageChops.subtract(behind, ahead, scale=1.6 / soft, offset=128)
        tone = ImageChops.add(slope.point(lambda v: round(v * .78)), height.point(lambda v: v // 8))
        grain = GRAIN.resize((max(1, w), max(1, h))) if w > 256 or h > 256 else GRAIN.crop((0, 0, w, h))
        tone = ImageChops.add(tone, grain)
        lut = [1 if v < 62 else 2 if v < 94 else 3 if v < 142 else 4 if v < 170 else 5 for v in range(256)]
        return tone.point(lut)

    def fill(self, m, mat, line=True, flat=False, outline=None, soft=1.0):
        bounds = m.getbbox()
        if not bounds:
            return
        w = (outline if outline is not None else self.lw) if line else 0
        g = w + 3
        x0, y0 = max(0, bounds[0] - g), max(0, bounds[1] - g)
        x1, y1 = min(self.size[0], bounds[2] + g), min(self.size[1], bounds[3] + g)
        part = m.crop((x0, y0, x1, y1))
        area = self.img.crop((x0, y0, x1, y1))
        if w:
            grown = part
            for _ in range(w):
                grown = grown.filter(ImageFilter.MaxFilter(3))
            area.paste(mat.line, (0, 0), grown)
        if flat:
            area.paste(mat.base, (0, 0), part)
        else:
            index = self.volume(part, soft)
            pal = index.convert("P")
            flat_pal = []
            for c in mat.ramp:
                flat_pal += list(c)
            pal.putpalette(flat_pal + [0] * (768 - len(flat_pal)))
            area.paste(pal.convert("RGB"), (0, 0), part)
        self.img.paste(area, (x0, y0))

    def shape(self, draw_fn, mat, **kw):
        m = self.mask()
        draw_fn(ImageDraw.Draw(m))
        self.fill(m, mat, **kw)
        return m

    def poly(self, pts, mat, **kw):
        return self.shape(lambda d: d.polygon([tuple(map(round, p)) for p in pts], fill=255), mat, **kw)

    def capsule(self, a, b, ra, rb, mat, **kw):
        return self.shape(lambda d: capsule(d, a, b, ra, rb), mat, **kw)

    def limb(self, a, b, ra, rb, profile, mat, **kw):
        def draw(d):
            d.polygon([tuple(map(round, p)) for p in muscle(a, b, ra, rb, profile)], fill=255)
            d.ellipse(box(a, ra, ra), fill=255)
            d.ellipse(box(b, rb * profile[-1][1], rb * profile[-1][1]), fill=255)
        return self.shape(draw, mat, **kw)

    def ellipse(self, c, rx, ry, mat, **kw):
        return self.shape(lambda d: d.ellipse(box(c, rx, ry), fill=255), mat, **kw)

    def line(self, pts, color, width):
        ImageDraw.Draw(self.img).line([tuple(map(round, p)) for p in pts], fill=rgb(color) if isinstance(color, str) else color,
                                      width=max(1, round(width)), joint="curve")

    def dot(self, c, r, color):
        ImageDraw.Draw(self.img).ellipse(box(c, r, r), fill=rgb(color) if isinstance(color, str) else color)

    def clip(self, region, draw_fn, color):
        m = self.mask()
        draw_fn(ImageDraw.Draw(m))
        self.img.paste(rgb(color) if isinstance(color, str) else color, (0, 0), ImageChops.multiply(m, region))


# ---------------------------------------------------------------- skeleton

class Build:
    """Body proportions in units (u). `width` widens the torso, `limb` thickens limbs."""

    def __init__(self, width=1.0, limb=1.0, height=1.0, head=1.26, belly=0.0, chest=1.0):
        self.width, self.limb, self.belly, self.chest = width, limb, belly, chest
        self.torso = 2.45 * height
        self.neck = .30
        self.head = head
        self.upper = 1.36 * height
        self.fore = 1.18 * height
        self.thigh = 1.74 * height
        self.shin = 1.66 * height
        self.foot = .86


GUARD = {"na": (40, 150, "f"), "fa": (70, 128, "f")}
STANCE = {"nl": (-38, -16, 106), "fl": (44, -14, 90)}


class Pose:
    FIELDS = ("t", "h", "face", "na", "fa", "nl", "fl", "prop")

    def __init__(self, **kw):
        self.t = kw.get("t", 6)
        self.h = kw.get("h", -4)
        self.face = kw.get("face", "")
        self.na = kw.get("na", GUARD["na"])
        self.fa = kw.get("fa", GUARD["fa"])
        self.nl = kw.get("nl", STANCE["nl"])
        self.fl = kw.get("fl", STANCE["fl"])
        self.prop = kw.get("prop", {})


def P(base=None, **kw):
    merged = {k: getattr(base, k) for k in Pose.FIELDS} if base else {}
    merged.update(kw)
    return Pose(**merged)


class Body:
    """Joint positions for one pose."""

    def __init__(self, pose, build, u, origin):
        self.pose, self.b, self.u = pose, build, u
        b = build
        self.pelvis = origin
        self.torso = Frame(origin, pose.t, u)
        tl = b.torso
        self.neck_base = self.torso(0, tl)
        sh_y = tl - .30
        self.sh_n = self.torso(.20 * b.width, sh_y)
        self.sh_f = self.torso(-.46 * b.width, sh_y + .06)
        self.hip_n = self.torso(.10, .14)
        self.hip_f = self.torso(-.22, .18)
        tilt = pose.t + pose.h
        self.head_o = add(self.neck_base, scale(ang(180 - (pose.t + pose.h * .4)), b.neck * u))
        self.head = Frame(self.head_o, tilt, u * b.head)
        self.arm_n = self.arm(self.sh_n, pose.na)
        self.arm_f = self.arm(self.sh_f, pose.fa)
        self.leg_n = self.leg(self.hip_n, pose.nl)
        self.leg_f = self.leg(self.hip_f, pose.fl)

    def arm(self, sh, spec):
        s, e, hand = spec
        elbow = add(sh, ang(s, self.b.upper * self.u))
        wrist = add(elbow, ang(e, self.b.fore * self.u))
        return {"sh": sh, "el": elbow, "wr": wrist, "s": s, "e": e, "hand": hand}

    def leg(self, hip, spec):
        th, sn, ft = spec
        knee = add(hip, ang(th, self.b.thigh * self.u))
        ankle = add(knee, ang(sn, self.b.shin * self.u))
        toe = add(ankle, ang(ft, self.b.foot * self.u))
        heel = add(ankle, ang(ft + 180, .22 * self.u), ang(sn, .12 * self.u))
        return {"hip": hip, "kn": knee, "an": ankle, "toe": toe, "heel": heel, "th": th, "sn": sn, "ft": ft}


# ---------------------------------------------------------------- generic parts

def draw_leg(p, body, leg, mats, depth):
    u, k = body.u, body.b.limb
    p.limb(leg["hip"], leg["kn"], .58 * u * k, .38 * u * k, THIGH, mats["thigh"].dim(depth))
    p.limb(leg["kn"], leg["an"], .38 * u * k, .24 * u * k, SHIN, mats["shin"].dim(depth))
    draw_foot(p, body, leg, mats["foot"].dim(depth))


def draw_foot(p, body, leg, mat):
    u = body.u
    a, toe, heel = leg["an"], leg["toe"], leg["heel"]
    sole = ang(leg["ft"] + 90, .19 * u)
    pts = [add(heel, scale(sole, -.6)), add(a, scale(sole, -1.1)), add(lerp(a, toe, .6), scale(sole, -.7)),
           add(toe, scale(sole, -.15)), add(toe, scale(sole, .9)), add(heel, scale(sole, 1.0))]
    p.poly(pts, mat)


def draw_arm(p, body, arm, mats, depth):
    u, k = body.u, body.b.limb
    p.limb(arm["sh"], arm["el"], .46 * u * k, .31 * u * k, UPPER, mats["upper"].dim(depth))
    p.limb(arm["el"], arm["wr"], .36 * u * k, .23 * u * k, FORE, mats["fore"].dim(depth))
    draw_hand(p, body, arm, mats["hand"].dim(depth))


def draw_hand(p, body, arm, mat):
    u, k = body.u, body.b.limb
    kind = arm["hand"]
    w, e = arm["wr"], arm["e"]
    if kind in ("f", "phone", "spear", "bowgrip", "pt", "draw"):
        c = add(w, ang(e, .24 * u))
        d = ang(e, 1)
        side = (-d[1], d[0])
        q = [add(c, scale(d, -.24 * u), scale(side, .24 * u * k)), add(c, scale(d, .26 * u), scale(side, .27 * u * k)),
             add(c, scale(d, .32 * u), scale(side, -.18 * u * k)), add(c, scale(d, -.20 * u), scale(side, -.26 * u * k))]
        region = p.poly(q, mat)
        p.clip(region, lambda dr: dr.line([tuple(map(round, add(c, scale(d, .14 * u), scale(side, .25 * u)))),
                                           tuple(map(round, add(c, scale(d, .2 * u), scale(side, -.2 * u))))],
                                          fill=255, width=max(2, round(1.6 * p.s))), mat.ramp[1])
        if kind == "pt":
            p.capsule(c, add(c, ang(e, .55 * u)), .08 * u, .065 * u, mat)
    elif kind == "v":  # palm strike: fingers turned up, heel of the palm forward
        c = add(w, ang(e, .16 * u))
        p.capsule(c, add(c, ang(e + 90, .56 * u)), .24 * u * k, .17 * u * k, mat)
    elif kind == "c":  # claw
        c = add(w, ang(e, .24 * u))
        p.ellipse(c, .28 * u * k, .24 * u * k, mat)
        for off in (-35, 0, 35):
            p.capsule(c, add(c, ang(e + off, .46 * u)), .09 * u, .06 * u, mat)
    else:  # open hand, fingers along the forearm
        c = add(w, ang(e, .14 * u))
        p.capsule(c, add(c, ang(e, .52 * u)), .24 * u * k, .15 * u * k, mat)
        p.capsule(c, add(c, ang(e + 55, .30 * u)), .09 * u, .07 * u, mat)


TORSO = [(.30, .02), (.27, .34), (.34, .60), (.36, .74), (.30, .90), (.17, 1.0), (-.20, 1.0), (-.38, .90),
         (-.40, .66), (-.31, .36), (-.37, .10), (-.18, -.08), (.12, -.08)]


def torso_poly(body, pts=TORSO, grow=1.0):
    b, f = body.b, body.torso
    out = []
    for x, y in pts:
        bulge = b.belly * max(0.0, 1 - abs(y - .3) / .35) if x > 0 else 0
        chest = (b.chest - 1) * max(0.0, 1 - abs(y - .7) / .2) if x > 0 else 0
        out.append(f((x + bulge * .5 + chest * .3) * b.width * grow * 1.92, y * b.torso))
    return out


HEAD = [(-.36, .30), (-.43, .52), (-.37, .78), (-.18, .96), (.06, 1.0), (.27, .94), (.39, .80), (.42, .64),
        (.41, .57), (.50, .47), (.43, .41), (.42, .33), (.44, .27), (.39, .18), (.36, .08), (.25, .01),
        (.05, .08), (-.14, .18), (-.30, .22)]


def draw_head(p, body, skin, look):
    h = body.head
    u = body.u
    p.capsule(body.neck_base, h(-.04, .18), .36 * u * body.b.limb, .30 * u, skin)
    if look.get("back_hair"):
        look["back_hair"](p, body)
    p.poly(h.poly(HEAD), skin, soft=1.3)
    p.ellipse(h(-.08, .50), .07 * u, .11 * u, skin, outline=2)
    face(p, body, look)


def face(p, body, look):
    h = body.head
    s = p.s
    mood = body.pose.face
    dark = look.get("brow", "#1d1012")
    if look.get("shades"):
        p.poly(h.poly([(.12, .63), (.46, .63), (.45, .52), (.33, .50), (.15, .55)]), Mat("#25233a"), outline=2)
        p.line([h(.20, .60), h(.30, .56)], "#c9c9ff", 2 * s)
    elif look.get("eyes") == "glow":
        p.line([h(.22, .58), h(.35, .58)], "#d9c8ff", 4.4 * s)
    else:
        if mood in ("hurt", "calm"):
            p.line([h(.21, .57), h(.36, .56)], dark, 3 * s)
        else:
            p.line([h(.22, .58), h(.35, .58)], "#f4ecdc", 4.4 * s)
            p.line([h(.28, .59), h(.35, .58)], dark, 4.4 * s)
    if not look.get("shades"):
        brow = [(.16, .71), (.43, .64)] if look.get("angry", True) or mood == "shout" else [(.16, .67), (.43, .67)]
        p.line([h(*brow[0]), h(*brow[1])], dark, 3.8 * s)
    if look.get("moustache"):
        look["moustache"](p, body)
    if mood in ("grin", "shout"):
        p.poly(h.poly([(.30, .31), (.46, .30), (.42, .19), (.33, .21)]), Mat("#6a1c22", line="#2a0a0c"), outline=2, flat=True)
        p.line([h(.32, .29), h(.44, .29)], "#f4ecdc", 2.2 * s)
    elif mood == "hurt":
        p.line([h(.33, .26), h(.43, .24)], "#4a1a18", 3.2 * s)
    else:
        p.line([h(.33, .27), h(.43, .28)], "#4a1a18", 2.8 * s)


def hair_short(color):
    def draw(p, body):
        h = body.head
        p.poly(h.poly([(-.40, .36), (-.46, .62), (-.36, .88), (-.12, 1.06), (.16, 1.07), (.36, .92), (.40, .80),
                       (.20, .82), (.08, .76), (-.04, .70), (-.12, .44), (-.28, .30)]), Mat(color))
    return draw


# ---------------------------------------------------------------- props

def phone(p, body, arm):
    u = body.u
    c = add(arm["wr"], ang(arm["e"], .24 * u))
    d = ang(arm["e"] + 70, 1)
    n = (-d[1], d[0])
    a, b = add(c, scale(d, -.10 * u)), add(c, scale(d, .55 * u))
    pts = [add(a, scale(n, .16 * u)), add(b, scale(n, .16 * u)), add(b, scale(n, -.16 * u)), add(a, scale(n, -.16 * u))]
    p.poly(pts, Mat("#2a2838"), flat=True)
    inner = [lerp(pts[0], pts[2], .14), lerp(pts[1], pts[3], .14), lerp(pts[2], pts[0], .14), lerp(pts[3], pts[1], .14)]
    p.poly(inner, Mat("#8ff4ff"), line=False, flat=True)


def spear(p, body, arm, angle=None, on_back=False):
    u = body.u
    wood, steel = Mat("#8a5a30"), Mat("#c3c8d4")
    if on_back:
        t = body.torso
        a, b = t(-.75, -.35), t(.10, body.b.torso + 1.6)
        d = (b[0] - a[0], b[1] - a[1])
    else:
        d = ang(angle if angle is not None else arm["e"], 1)
        c = add(arm["wr"], ang(arm["e"], .2 * u))
        a, b = add(c, scale(d, -2.0 * u)), add(c, scale(d, 2.3 * u))
    n = math.hypot(*d)
    d = (d[0] / n, d[1] / n)
    p.capsule(a, b, .09 * u, .09 * u, wood)
    side = (-d[1], d[0])
    tip = add(b, scale(d, .9 * u))
    p.poly([add(b, scale(side, .2 * u)), tip, add(b, scale(side, -.2 * u)), add(b, scale(d, -.18 * u))], steel)
    p.capsule(add(b, scale(d, -.28 * u)), add(b, scale(d, -.05 * u)), .13 * u, .13 * u, Mat("#8a2a24"))


def bow(p, body, arm, string_to=None, on_back=False):
    u = body.u
    wood = Mat("#a8783a")
    if on_back:
        t = body.torso
        c, up = t(-.55, body.b.torso * .6), ang(180 - body.pose.t + 28, 1)
    else:
        c = add(arm["wr"], ang(arm["e"], .2 * u))
        up = ang(arm["e"] - 90, 1)
    span = 1.55 * u
    top, bot = add(c, scale(up, span)), add(c, scale(up, -span))
    side = ang(arm["e"] if not on_back else 90 - body.pose.t, 1)
    pts = [lerp(bot, top, i / 12) for i in range(13)]
    curve = [add(q, scale(side, .55 * u * math.sin(math.pi * i / 12))) for i, q in enumerate(pts)]
    m = p.mask()
    ImageDraw.Draw(m).line([tuple(map(round, q)) for q in curve], fill=255, width=round(.17 * u), joint="curve")
    p.fill(m, wood)
    p.line([top, string_to or c, bot], "#efe6c8", max(2, 2.2 * p.s))


def quiver(p, body):
    u, t = body.u, body.torso
    a, b = t(-.55, .15), t(-.15, body.b.torso + .45)
    p.capsule(a, b, .24 * u, .26 * u, Mat("#b89650"))
    for k in (-.12, .05, .2):
        tip = add(b, ang(180 - body.pose.t + 25, .45 * u), (k * u, 0))
        p.poly([add(b, (k * u - .06 * u, 0)), add(tip, (0, -.05 * u)), add(b, (k * u + .1 * u, .05 * u))], Mat("#e6dcc0"), outline=2)


def long_prop(body, arm, angle, back, front, on_back=False):
    """End points of a long two-handed prop: along `angle` through the hand, or slung across the back."""
    u = body.u
    if on_back:
        t = body.torso
        a, b = t(-.80, -.30), t(.12, body.b.torso + 1.5)
        d = (b[0] - a[0], b[1] - a[1])
        n = math.hypot(*d)
        return a, b, (d[0] / n, d[1] / n)
    d = ang(angle if angle is not None else arm["e"], 1)
    c = add(arm["wr"], ang(arm["e"], .2 * u))
    return add(c, scale(d, -back * u)), add(c, scale(d, front * u)), d


def bamboo_spear(p, body, arm, angle=None, on_back=False):
    """Bambu runcing: a green-gold bamboo pole with growth rings and a slanted cut point."""
    u = body.u
    a, b, d = long_prop(body, arm, angle, 2.0, 2.3, on_back)
    cane = Mat("#a8a24a")
    p.capsule(a, b, .11 * u, .10 * u, cane)
    for k in (.18, .42, .66):
        q = lerp(a, b, k)
        side = (-d[1], d[0])
        p.line([add(q, scale(side, .11 * u)), add(q, scale(side, -.11 * u))], cane.ramp[1], 2.2 * p.s)
    side = (-d[1], d[0])
    tip = add(b, scale(d, .9 * u))
    p.poly([add(b, scale(side, .11 * u)), tip, add(b, scale(side, -.11 * u))], Mat("#d8cc7a"))


def rifle(p, body, arm, angle=None, on_back=False):
    """A plain bolt-action rifle: wooden stock, dark barrel, no markings."""
    u = body.u
    a, b, d = long_prop(body, arm, angle, 1.5, 2.2, on_back)
    side = (-d[1], d[0])
    wood, steel = Mat("#6a4224"), Mat("#3a3c46")
    p.capsule(lerp(a, b, .45), b, .06 * u, .06 * u, steel)
    stock = [add(a, scale(side, .22 * u)), add(lerp(a, b, .55), scale(side, .10 * u)), add(lerp(a, b, .55), scale(side, -.09 * u)),
             add(a, scale(side, -.16 * u)), add(a, scale(d, -.10 * u))]
    p.poly(stock, wood)
    p.capsule(lerp(a, b, .40), lerp(a, b, .46), .07 * u, .05 * u, steel)


def sabre(p, body, arm, angle=None, on_back=False):
    """An officer's curved sabre with a brass hand guard; worn in its scabbard at the hip when not drawn."""
    u = body.u
    if on_back:
        t = body.torso
        a, b = t(-.10, .25), t(-.95, -1.05)
        p.capsule(a, b, .09 * u, .07 * u, Mat("#3a2a22"))
        p.ellipse(a, .14 * u, .12 * u, Mat("#c89a3a"))
        return
    d = ang(angle if angle is not None else arm["e"], 1)
    c = add(arm["wr"], ang(arm["e"], .2 * u))
    side = (-d[1], d[0])
    pts = [add(c, scale(d, .25 * u * i), scale(side, .02 * u * i * i)) for i in range(12)]
    m = p.mask()
    ImageDraw.Draw(m).line([tuple(map(round, q)) for q in pts], fill=255, width=round(.16 * u), joint="curve")
    p.fill(m, Mat("#c8ccd8"))
    p.capsule(c, add(c, scale(d, -.36 * u)), .08 * u, .08 * u, Mat("#3a2a22"))
    p.ellipse(add(c, scale(d, .05 * u)), .18 * u, .12 * u, Mat("#c89a3a"))


def pistol(p, body, arm):
    u = body.u
    c = add(arm["wr"], ang(arm["e"], .26 * u))
    d = ang(arm["e"], 1)
    side = (-d[1], d[0])
    steel = Mat("#34343c")
    p.poly([add(c, scale(side, .10 * u)), add(c, scale(d, .62 * u), scale(side, .10 * u)), add(c, scale(d, .62 * u), scale(side, -.06 * u)),
            add(c, scale(side, -.06 * u))], steel)
    p.poly([add(c, scale(side, -.04 * u)), add(c, scale(d, .16 * u), scale(side, -.04 * u)), add(c, scale(d, .10 * u), scale(side, -.34 * u)),
            add(c, scale(d, -.04 * u), scale(side, -.30 * u))], Mat("#5a3a24"))


def skirt(p, body, mat, length=.95, flare=.25):
    """A wrapped kain or sarong from the waist down `length` of the way to the ankles."""
    t = body.torso
    pts = [t(.36, .34), t(-.44, .34), t(.40, -.05), t(-.46, -.05)]
    for leg in (body.leg_n, body.leg_f):
        knee_t = min(1.0, length * 2)
        end = lerp(leg["hip"], leg["kn"], knee_t) if length <= .5 else lerp(leg["kn"], leg["an"], (length - .5) * 2)
        pts += [add(end, (-flare * body.u, 0)), add(end, (flare * body.u, 0))]
    return p.poly(hull(pts), mat)


# ---------------------------------------------------------------- characters

class Character:
    id = ""
    folder = ""  # costume folder; defaults to the id
    fighter = ""
    name = ""
    build = Build()
    unit = 32.0
    standing = 96

    def __init__(self):
        self.m = {k: Mat(v) for k, v in self.materials().items()}
        self.folder = self.folder or self.id

    def materials(self):
        return {}

    def look(self):
        return {}

    def limbs(self):
        m = self.m
        return {"upper": m["sleeve"], "fore": m["fore"], "hand": m["skin"], "thigh": m["legs"], "shin": m["shin"], "foot": m["foot"]}

    def render(self, pose, size, unit):
        p = Painter(size, unit)
        body = Body(pose, self.build, unit, (size[0] / 2, size[1] * .55))
        self.paint(p, body)
        return p.img

    def paint(self, p, body):
        lim = self.limbs()
        self.behind(p, body)
        draw_arm(p, body, body.arm_f, lim, .78)
        self.far_arm_extra(p, body, .78)
        self.far_prop(p, body)
        draw_leg(p, body, body.leg_f, lim, .80)
        self.back(p, body)
        draw_leg(p, body, body.leg_n, lim, 1.0)
        self.waist(p, body)
        self.chest(p, body)
        draw_head(p, body, self.m["skin"], self.look())
        self.headwear(p, body)
        draw_arm(p, body, body.arm_n, lim, 1.0)
        self.near_arm_extra(p, body, 1.0)
        self.near_prop(p, body)

    # hooks
    def behind(self, p, body): pass
    def back(self, p, body): pass
    def waist(self, p, body): pass
    def chest(self, p, body): p.poly(torso_poly(body), self.m["shirt"])
    def headwear(self, p, body): pass
    def far_prop(self, p, body): pass
    def near_prop(self, p, body): pass
    def far_arm_extra(self, p, body, depth): pass
    def near_arm_extra(self, p, body, depth): pass

    # npc poses replace the fighting stance
    relaxed = False


class AdminJudol(Character):
    id, fighter, name = "admin-judol", "zeus", "Admin Judol"
    build = Build(width=.92, limb=.92)
    standing = 94

    def materials(self):
        return {"skin": "#d79a68", "shirt": "#9a46d6", "sleeve": "#9a46d6", "fore": "#9a46d6",
                "legs": "#3a3550", "shin": "#3a3550", "foot": "#eeeae4", "cap": "#2a2838", "hood": "#8338c0"}

    def look(self):
        return {"shades": True, "back_hair": hair_short("#22161a"), "angry": False}

    def back(self, p, body):
        t, tl = body.torso, body.b.torso
        p.poly([t(-.45, tl - .05), t(-.10, tl + .32), t(.15, tl + .05), t(-.05, tl - .35), t(-.42, tl - .40)], self.m["hood"])

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        region = p.poly(torso_poly(body, grow=1.06), self.m["shirt"])
        s = p.s
        p.line([t(.32, .38 * tl), t(-.05, .36 * tl), t(-.08, .08 * tl)], self.m["shirt"].ramp[1], 3 * s)
        p.line([t(.20, tl - .02), t(.22, tl - .75)], "#f2ecff", 3 * s)
        p.line([t(.06, tl - .02), t(.08, tl - .62)], "#f2ecff", 3 * s)
        for x, y in ((-.22, .55), (.05, .70), (-.25, .25), (.20, .55)):
            p.clip(region, lambda d, c=t(x, y * tl): d.ellipse(box(c, 4.5 * s, 4.5 * s), fill=255), "#f6c844")
        for x, y in ((-.05, .50), (-.30, .78)):
            c = t(x, y * tl)
            p.clip(region, lambda d, c=c: (d.ellipse(box(c, 3.5 * s, 3.5 * s), fill=255),
                                           d.ellipse(box(add(c, (6 * s, 1 * s)), 3.5 * s, 3.5 * s), fill=255)), "#e8344c")
        p.line([t(.12, tl), t(.30, tl * .55), t(.26, tl * .40)], "#f2d64b", 2.4 * s)
        p.poly(torso_poly(body, [(.34, -.02), (.30, .10), (-.36, .12), (-.40, -.02)], 1.06), self.m["hood"])

    def headwear(self, p, body):
        h = body.head
        cap = self.m["cap"]
        p.poly(h.poly([(-.42, .66), (-.36, .92), (-.10, 1.10), (.20, 1.10), (.40, .92), (.42, .78), (.06, .74)]), cap)
        p.poly(h.poly([(-.30, .74), (-.78, .70), (-.80, .62), (-.36, .62)]), cap)
        p.line([h(.10, 1.08), h(.12, .76)], "#4ef0a0", 2.6 * p.s)

    def near_prop(self, p, body):
        if body.arm_n["hand"] == "phone":
            phone(p, body, body.arm_n)

    def far_prop(self, p, body):
        if body.arm_f["hand"] == "phone":
            phone(p, body, body.arm_f)


class SenapatiKalamerta(Character):
    id, fighter, name = "senapati-kalamerta", "prabu", "Senapati Kalamerta"
    build = Build(width=1.28, limb=1.18, chest=1.15)
    standing = 104

    def materials(self):
        return {"skin": "#bf7444", "shirt": "#8c2a1e", "sleeve": "#8c2a1e", "fore": "#bf7444",
                "legs": "#33283e", "shin": "#5a3a28", "foot": "#bf7444", "armor": "#a87a32",
                "iket": "#2c3a7a", "belt": "#2c3a7a", "kain": "#8c2a1e", "hair": "#1c1216", "bracer": "#5a3420"}

    def look(self):
        def back_hair(p, body):
            h = body.head
            p.poly(h.poly([(-.30, .80), (-.70, .40), (-.82, -.55), (-.55, -.70), (-.40, -.10), (-.20, .40)]), self.m["hair"])

        def moustache(p, body):
            h = body.head
            p.poly(h.poly([(.30, .40), (.47, .41), (.45, .33), (.36, .24), (.28, .20), (.30, .32)]), self.m["hair"], outline=2)
            p.poly(h.poly([(.18, .20), (.36, .14), (.34, .02), (.22, .02)]), self.m["hair"], outline=2)
        return {"back_hair": back_hair, "moustache": moustache, "brow": "#120a0c"}

    def behind(self, p, body):
        h = body.head
        p.poly(h.poly([(-.40, .66), (-.85, .55), (-.95, .38), (-.42, .48)]), self.m["iket"])

    def waist(self, p, body):
        t = body.torso
        kn, kf = body.leg_n["kn"], body.leg_f["kn"]
        front = [t(.34, .25), t(-.40, .25), lerp(body.hip_n, kn, .45), lerp(body.hip_f, kf, .45)]
        p.poly(hull(front + [t(.36, -.15), t(-.42, -.15)]), self.m["kain"])
        mid = lerp(kn, kf, .5)
        p.poly([t(.20, .30), t(.40, .26), add(lerp(t(.3, 0), mid, .75), (.18 * body.u, 0)),
                add(lerp(t(.3, 0), mid, .75), (-.12 * body.u, 0))], Mat("#b8913c"))

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        p.poly(torso_poly(body), self.m["shirt"])
        armor = self.m["armor"]
        plate = p.poly(torso_poly(body, [(.36, .42), (.38, .74), (.30, .90), (.15, .98), (-.20, .98), (-.40, .88), (-.42, .45)]), armor)
        s = p.s
        for row in range(7):
            y = (.48 + row * .075) * tl
            for col in range(-4, 4):
                c = t(col * .12 + (.06 if row % 2 else 0), y)
                p.clip(plate, lambda d, c=c: d.arc(box(c, 5 * s, 4 * s), 20, 160, fill=255, width=max(2, round(2 * s))), armor.ramp[1])
        p.poly(torso_poly(body, [(.36, .20), (.36, .38), (-.40, .40), (-.40, .18)]), self.m["belt"])
        p.line([t(-.40, .30), t(.36, .29)], "#e0b85c", 1.8 * s)
        p.capsule(t(.05, .30), t(.42, .05), .09 * body.u, .07 * body.u, Mat("#5a3420"))
        p.ellipse(t(.30, .46), .12 * body.u, .10 * body.u, Mat("#d6aa52"))

    def headwear(self, p, body):
        h = body.head
        iket = self.m["iket"]
        p.poly(h.poly([(-.44, .60), (-.40, .90), (-.16, 1.08), (.12, 1.10), (.36, .96), (.43, .74), (.40, .70),
                       (.10, .74), (-.20, .66)]), iket)
        p.poly(h.poly([(.12, 1.02), (.28, 1.38), (.40, 1.0)]), iket)
        p.line([h(-.38, .74), h(.38, .80)], "#e0b85c", 2.6 * p.s)

    def arm_gear(self, p, body, arm, depth):
        u = body.u * body.b.limb
        p.capsule(lerp(arm["el"], arm["wr"], .45), lerp(arm["el"], arm["wr"], .84), .29 * u, .23 * u, self.m["bracer"].dim(depth))
        sh, el = arm["sh"], arm["el"]
        m = self.m["armor"].dim(depth)
        region = p.ellipse(lerp(sh, el, .18), .42 * body.u, .34 * body.u, m)
        s = p.s
        for i in range(3):
            q = lerp(sh, el, .05 + i * .14)
            p.clip(region, lambda d, q=q: d.arc(box(q, 16 * s, 10 * s), 10, 170, fill=255, width=max(2, round(2 * s))), m.ramp[1])

    def far_arm_extra(self, p, body, depth):
        self.arm_gear(p, body, body.arm_f, depth)

    def near_arm_extra(self, p, body, depth):
        self.arm_gear(p, body, body.arm_n, depth)


class PrajuritKala(Character):
    id, fighter, name = "prajurit-kala", "prabu", "Prajurit Kala"
    build = Build(width=.98, limb=.96)
    standing = 97

    def materials(self):
        skin = "#b0703f"
        return {"skin": skin, "shirt": skin, "sleeve": skin, "fore": skin, "legs": "#3e4258", "shin": skin, "foot": skin,
                "vest": "#704424", "cloth": "#56708e", "sarong": "#4a5a7a"}

    def look(self):
        return {"back_hair": hair_short("#1c1214")}

    def behind(self, p, body):
        spear(p, body, None, on_back=True)
        h = body.head
        cloth = self.m["cloth"]
        for dy, k in ((0, 1.0), (.14, .8)):
            p.poly(h.poly([(-.40, .76 - dy), (-.95, .50 - dy), (-1.35, .10 - dy), (-1.25, .02 - dy), (-.85, .32 - dy), (-.40, .60 - dy)]), cloth.dim(k))

    def waist(self, p, body):
        t = body.torso
        kn, kf = body.leg_n["kn"], body.leg_f["kn"]
        pts = [t(.34, .30), t(-.40, .30), lerp(body.hip_n, kn, .55), lerp(body.hip_f, kf, .55), t(.36, -.1), t(-.42, -.1)]
        region = p.poly(hull(pts), self.m["sarong"])
        s = p.s
        for k in (.15, .32):
            a, b = lerp(t(.4, .2), lerp(body.hip_n, kn, .55), k * 2), lerp(t(-.45, .2), lerp(body.hip_f, kf, .55), k * 2)
            p.clip(region, lambda d, a=a, b=b: d.line([tuple(map(round, a)), tuple(map(round, b))], fill=255, width=round(3 * s)), "#a8b8d0")

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        bare = p.poly(torso_poly(body), self.m["skin"])
        s = p.s
        p.clip(bare, lambda d: d.line([tuple(map(round, t(.05, tl * .66))), tuple(map(round, t(.34, tl * .62)))], fill=255, width=round(2 * s)), self.m["skin"].ramp[1])
        p.clip(bare, lambda d: d.line([tuple(map(round, t(.16, tl * .52))), tuple(map(round, t(.18, tl * .2)))], fill=255, width=round(2 * s)), self.m["skin"].ramp[2])
        p.poly(torso_poly(body, [(-.40, .66), (-.38, .90), (-.20, 1.0), (.10, 1.0), (.05, .70), (.18, .40), (.20, .10),
                                 (-.37, .10), (-.31, .36)]), self.m["vest"])
        p.poly(torso_poly(body, [(.32, .14), (.34, .26), (-.40, .26), (-.40, .12)]), self.m["cloth"])

    def headwear(self, p, body):
        h = body.head
        p.poly(h.poly([(-.44, .58), (-.40, .86), (-.14, 1.04), (.12, 1.06), (.36, .92), (.42, .72), (.10, .76), (-.20, .62)]), self.m["cloth"])
        p.ellipse(h(-.42, .66), .14 * body.u, .12 * body.u, self.m["cloth"])

    def near_prop(self, p, body):
        if body.arm_n["hand"] == "spear":
            spear(p, body, body.arm_n, angle=body.pose.prop.get("spear", 90))


class PemanahKala(Character):
    id, fighter, name = "pemanah-kala", "zeus", "Pemanah Kala"
    build = Build(width=.94, limb=.92)
    standing = 97

    def materials(self):
        return {"skin": "#a66a42", "shirt": "#6e5a30", "sleeve": "#6e5a30", "fore": "#5e3e22", "legs": "#4e4834",
                "shin": "#c2b08a", "foot": "#c2b08a", "hood": "#4a6e32", "leaf": "#93782c"}

    def look(self):
        return {}

    def behind(self, p, body):
        quiver(p, body)
        if body.arm_n["hand"] != "bowgrip":
            bow(p, body, None, on_back=True)

    def waist(self, p, body):
        t = body.torso
        kn, kf = body.leg_n["kn"], body.leg_f["kn"]
        pts = [t(.33, .30), t(-.38, .30), lerp(body.hip_n, kn, .42), lerp(body.hip_f, kf, .42), t(.34, -.1), t(-.40, -.1)]
        p.poly(hull(pts), self.m["shirt"])

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        p.poly(torso_poly(body), self.m["shirt"])
        p.poly(torso_poly(body, [(.33, .16), (.33, .26), (-.39, .28), (-.39, .16)]), Mat("#3e2a18"))
        pts = [t(.42 - i * .11, tl - .05) for i in range(9)]
        jag = [t(-.50, tl - .45), t(-.46, tl - .90), t(-.34, tl - .68), t(-.20, tl - .98), t(-.08, tl - .66),
               t(.06, tl - .95), t(.18, tl - .62), t(.30, tl - .85), t(.40, tl - .55)]
        p.poly(pts + jag, self.m["leaf"])

    def headwear(self, p, body):
        h = body.head
        hood = self.m["hood"]
        p.poly(h.poly([(.22, .40), (.30, .74), (.40, .92), (.30, 1.12), (.0, 1.22), (-.36, 1.08), (-.58, .70), (-.62, .20),
                       (-.40, -.25), (-.05, -.30), (.10, .05), (.12, .30)]), hood)
        p.line([h(.30, .96), h(.20, .62), h(.18, .30)], hood.ramp[1], 3 * p.s)

    def near_prop(self, p, body):
        if body.arm_n["hand"] == "bowgrip":
            bow(p, body, body.arm_n, string_to=getattr(body, "draw_hand", None))

    def paint(self, p, body):
        if body.arm_f["hand"] == "draw":
            body.draw_hand = add(body.arm_f["wr"], ang(body.arm_f["e"], .2 * body.u))
        super().paint(p, body)


# ---------------------------------------------------------------- townspeople

class Townsperson(Character):
    relaxed = True
    fighter = "prabu"


class IbuPedagang(Townsperson):
    id, name = "ibu-pedagang", "Ibu pedagang"
    build = Build(width=1.02, limb=.9, height=.94, belly=.12)
    standing = 88

    def materials(self):
        return {"skin": "#c98a5c", "shirt": "#d8c49a", "sleeve": "#d8c49a", "fore": "#d8c49a", "legs": "#6a3e28",
                "shin": "#6a3e28", "foot": "#5a3a2a", "hijab": "#8a2c3a", "kain": "#7a4a2a", "apron": "#3f6a6a"}

    def look(self):
        return {"angry": False}

    def back(self, p, body):
        h = body.head
        p.poly(h.poly([(-.30, .10), (-.62, .20), (-.70, -.55), (-.20, -.70), (.10, -.30)]), self.m["hijab"])

    def waist(self, p, body):
        region = skirt(p, body, self.m["kain"], length=.97, flare=.30)
        s = p.s
        t = body.torso
        for i in range(-4, 6):
            a = t(-.5 + i * .12, .2)
            p.clip(region, lambda d, a=a: d.line([tuple(map(round, a)), tuple(map(round, add(a, (0, 140 * s))))], fill=255,
                                                 width=round(2 * s)), self.m["kain"].ramp[1])
        for i in range(-3, 5):
            a = t(-.5 + i * .12, .0)
            p.clip(region, lambda d, a=a: d.ellipse(box(add(a, (3 * s, 40 * s)), 3 * s, 3 * s), fill=255), "#d9a75a")

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        region = p.poly(torso_poly(body, grow=1.04), self.m["shirt"])
        s = p.s
        for x, y in ((-.2, .4), (.1, .55), (-.3, .75), (.15, .3), (-.05, .2)):
            p.clip(region, lambda d, c=t(x, y * tl): d.ellipse(box(c, 4 * s, 4 * s), fill=255), "#c0505a")
        p.poly(torso_poly(body, [(.38, .02), (.36, .44), (.08, .48), (.02, .02)], 1.02), self.m["apron"])
        p.line([t(.36, .20 * tl), t(.06, .20 * tl)], "#f0e6d0", 2 * s)

    def headwear(self, p, body):
        h = body.head
        p.poly(h.poly([(.24, .40), (.32, .72), (.42, .88), (.30, 1.10), (.0, 1.16), (-.36, 1.02), (-.52, .70), (-.54, .26),
                       (-.40, -.12), (-.05, -.18), (.18, .08), (.18, .28)]), self.m["hijab"])
        t = body.torso
        p.poly([body.head(.18, .10), body.head(-.40, -.10), t(-.48, body.b.torso - .55), t(.40, body.b.torso - .65), t(.36, body.b.torso - .2)],
               self.m["hijab"])


class Pemuda(Townsperson):
    id, name = "pemuda", "Pemuda"
    build = Build(width=.86, limb=.84, height=1.0)
    standing = 95

    def materials(self):
        return {"skin": "#c58658", "shirt": "#4f8a8a", "sleeve": "#b23a32", "fore": "#c58658", "legs": "#5a5a68",
                "shin": "#c58658", "foot": "#2c2c34", "flannel": "#b23a32"}

    def look(self):
        return {"back_hair": hair_short("#1e1416"), "angry": False}

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        p.poly(torso_poly(body), self.m["shirt"])
        s = p.s
        for side in ((-.42, -.08), (.12, .36)):
            reg = p.poly(torso_poly(body, [(side[0], .0), (side[1], .0), (side[1] * .9, 1.0), (side[0], 1.0)]), self.m["flannel"])
            for k in range(6):
                y = tl * (.1 + k * .16)
                p.clip(reg, lambda d, y=y: d.line([tuple(map(round, t(-.6, y))), tuple(map(round, t(.6, y)))], fill=255, width=round(2 * s)), "#3a1818")
            for k in range(5):
                x = -.4 + k * .16
                p.clip(reg, lambda d, x=x: d.line([tuple(map(round, t(x, 0))), tuple(map(round, t(x, tl)))], fill=255, width=round(2 * s)), "#3a1818")

    def waist(self, p, body):
        t = body.torso
        kn, kf = body.leg_n["kn"], body.leg_f["kn"]
        p.poly(hull([t(.32, .30), t(-.40, .30), lerp(body.hip_n, kn, .8), lerp(body.hip_f, kf, .8), t(.34, -.1), t(-.42, -.1)]),
               self.m["legs"])

    def limbs(self):
        lim = super().limbs()
        lim["thigh"] = self.m["legs"]
        return lim


class Punggawa(Townsperson):
    id, name = "punggawa", "Punggawa"
    build = Build(width=1.0, limb=.95)
    standing = 96

    def materials(self):
        return {"skin": "#b87a4a", "shirt": "#24432e", "sleeve": "#24432e", "fore": "#24432e", "legs": "#2a2430",
                "shin": "#2a2430", "foot": "#b87a4a", "iket": "#7a2a22", "kain": "#8a6a3a"}

    def look(self):
        def moustache(p, body):
            h = body.head
            p.poly(h.poly([(.32, .38), (.46, .39), (.44, .33), (.32, .31)]), Mat("#1c1214"), outline=2)
        return {"back_hair": hair_short("#1c1214"), "moustache": moustache, "angry": False}

    def waist(self, p, body):
        region = skirt(p, body, self.m["kain"], length=.62, flare=.22)
        t = body.torso
        s = p.s
        for i in range(8):
            c = t(-.45 + i * .12, -.2)
            p.clip(region, lambda d, c=c: d.rectangle(box(c, 5 * s, 5 * s), fill=255), "#3e2a18")

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        p.poly(torso_poly(body), self.m["shirt"])
        s = p.s
        p.line([t(.30, tl - .05), t(.28, .30 * tl)], "#d6b25a", 2 * s)
        for k in range(4):
            p.dot(t(.29, tl - .25 - k * .35), 2.2 * s, "#e8c66a")
        p.poly(torso_poly(body, [(.34, .26), (.34, .36), (-.40, .36), (-.40, .24)]), Mat("#d6b25a"))

    def headwear(self, p, body):
        h = body.head
        iket = self.m["iket"]
        p.poly(h.poly([(-.44, .60), (-.40, .90), (-.16, 1.06), (.12, 1.08), (.36, .94), (.43, .74), (.40, .70), (.10, .74), (-.20, .66)]), iket)
        p.poly(h.poly([(-.42, .82), (-.70, .96), (-.62, .70)]), iket)


class JuruTani(Townsperson):
    id, name = "juru-tani", "Juru tani"
    build = Build(width=.9, limb=.86, height=.95)
    standing = 90

    def materials(self):
        return {"skin": "#9e6238", "shirt": "#26222a", "sleeve": "#26222a", "fore": "#9e6238", "legs": "#26222a",
                "shin": "#9e6238", "foot": "#9e6238", "caping": "#c8a45c", "sash": "#6a7a3a"}

    def look(self):
        def moustache(p, body):
            h = body.head
            p.poly(h.poly([(.30, .38), (.46, .38), (.44, .32), (.30, .30)]), Mat("#cfcac0"), outline=2)
        return {"back_hair": hair_short("#a8a49c"), "moustache": moustache, "angry": False, "brow": "#8a867e"}

    def chest(self, p, body):
        p.poly(torso_poly(body), self.m["shirt"])
        p.poly(torso_poly(body, [(.33, .16), (.34, .27), (-.40, .29), (-.40, .16)]), self.m["sash"])

    def waist(self, p, body):
        t = body.torso
        kn, kf = body.leg_n["kn"], body.leg_f["kn"]
        p.poly(hull([t(.32, .30), t(-.40, .30), lerp(body.hip_n, kn, .95), lerp(body.hip_f, kf, .95), t(.34, -.1), t(-.42, -.1)]), self.m["legs"])

    def headwear(self, p, body):
        h = body.head
        caping = self.m["caping"]
        region = p.poly(h.poly([(-1.05, .78), (.0, 1.42), (1.0, .80), (.92, .72), (-.98, .70)]), caping)
        s = p.s
        for k in range(1, 5):
            p.clip(region, lambda d, k=k: d.line([tuple(map(round, h(0, 1.42))), tuple(map(round, h(-1.0 + k * .4, .72)))],
                                                 fill=255, width=round(1.6 * s)), caping.ramp[2])


class Warga(Townsperson):
    """Market visitors for the Prolog crowd."""


class WargaBapak(Warga):
    id, name = "warga-bapak", "Warga"
    build = Build(width=1.04, limb=.94, belly=.18)
    standing = 95

    def materials(self):
        return {"skin": "#c48252", "shirt": "#3a5a8a", "sleeve": "#3a5a8a", "fore": "#3a5a8a", "legs": "#4a4038",
                "shin": "#4a4038", "foot": "#2a2420", "peci": "#1c1a22"}

    def look(self):
        return {"back_hair": hair_short("#1c1416"), "angry": False}

    def waist(self, p, body):
        skirt(p, body, Mat("#5a3a4a"), length=.9, flare=.24)

    def headwear(self, p, body):
        h = body.head
        p.poly(h.poly([(-.40, .78), (-.38, 1.10), (.30, 1.14), (.38, .84)]), self.m["peci"])


class WargaIbu(Warga):
    id, name = "warga-ibu", "Warga"
    build = Build(width=.96, limb=.88, height=.94)
    standing = 89

    def materials(self):
        return {"skin": "#d09868", "shirt": "#c4506e", "sleeve": "#c4506e", "fore": "#c4506e", "legs": "#3a3448",
                "shin": "#3a3448", "foot": "#3a3448", "hijab": "#2f6a5a"}

    def look(self):
        return {"angry": False}

    def back(self, p, body):
        h = body.head
        p.poly(h.poly([(-.30, .10), (-.62, .20), (-.70, -.55), (-.20, -.70), (.10, -.30)]), self.m["hijab"])

    def waist(self, p, body):
        skirt(p, body, Mat("#3a3448"), length=.97, flare=.26)

    headwear = IbuPedagang.headwear


class WargaRemaja(Warga):
    id, name = "warga-remaja", "Warga"
    build = Build(width=.88, limb=.86)
    standing = 94

    def materials(self):
        return {"skin": "#b8784a", "shirt": "#d8a43a", "sleeve": "#d8a43a", "fore": "#b8784a", "legs": "#2c3a5a",
                "shin": "#2c3a5a", "foot": "#d8d4cc"}

    def look(self):
        def back_hair(p, body):
            h = body.head
            p.poly(h.poly([(-.42, .30), (-.50, .66), (-.38, .96), (-.10, 1.14), (.22, 1.12), (.42, .90), (.20, .80),
                           (-.06, .74), (-.14, .44), (-.30, .28)]), Mat("#241618"))
        return {"back_hair": back_hair, "angry": False}


# ---------------------------------------------------------------- Babak II (1946)

class NyiSekar(Character):
    """Babak II hero: a fictional laskar woman with a bambu runcing and a small kujang."""
    id, fighter, name = "nyi-sekar", "sekar", "Nyi Sekar"
    folder = "default"
    build = Build(width=.86, limb=.84, height=.97, head=1.22)
    standing = 93

    def materials(self):
        return {"skin": "#c88a58", "shirt": "#eadcc0", "sleeve": "#eadcc0", "fore": "#eadcc0", "legs": "#3c3a4c",
                "shin": "#3c3a4c", "foot": "#6a4430", "iket": "#b8342c", "sash": "#b8342c", "kain": "#7a4a2a",
                "hair": "#1a1012"}

    def look(self):
        def back_hair(p, body):
            h = body.head
            p.poly(h.poly([(-.40, .36), (-.48, .66), (-.36, .92), (-.10, 1.06), (.18, 1.06), (.38, .90), (.40, .78),
                           (.14, .80), (-.06, .70), (-.16, .44), (-.30, .30)]), self.m["hair"])
            p.ellipse(h(-.52, .62), .26 * body.u, .22 * body.u, self.m["hair"])  # sanggul
        return {"back_hair": back_hair, "angry": False, "brow": "#1a1012"}

    def behind(self, p, body):
        if body.arm_n["hand"] != "spear":
            bamboo_spear(p, body, None, on_back=True)
        h = body.head
        p.poly(h.poly([(-.40, .76), (-.92, .60), (-1.10, .40), (-.95, .34), (-.42, .62)]), self.m["iket"])

    def waist(self, p, body):
        skirt(p, body, self.m["kain"], length=.55, flare=.30)
        t = body.torso
        p.capsule(t(.10, .30), t(.36, .02), .07 * body.u, .05 * body.u, Mat("#5a3a24"))  # kujang in its sheath
        p.ellipse(t(.08, .32), .10 * body.u, .08 * body.u, Mat("#c8ccd8"))

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        region = p.poly(torso_poly(body), self.m["shirt"])
        s = p.s
        p.clip(region, lambda d: d.line([tuple(map(round, t(.30, tl * .96))), tuple(map(round, t(.02, tl * .58)))], fill=255,
                                        width=round(2.4 * s)), self.m["shirt"].ramp[1])
        for k in range(3):
            c = t(.10 + k * .02, tl * (.48 - k * .12))
            p.clip(region, lambda d, c=c: d.ellipse(box(c, 2.4 * s, 2.4 * s), fill=255), "#c89a3a")
        p.poly(torso_poly(body, [(.34, .78), (.30, .92), (-.40, .30), (-.40, .14), (-.22, .14)]), self.m["sash"])
        p.poly(torso_poly(body, [(.34, .16), (.34, .28), (-.40, .28), (-.40, .16)]), Mat("#4a3020"))

    def headwear(self, p, body):
        h = body.head
        p.poly(h.poly([(-.44, .66), (-.42, .82), (.38, .86), (.42, .72), (.10, .70)]), self.m["iket"])

    def near_prop(self, p, body):
        if body.arm_n["hand"] == "spear":
            bamboo_spear(p, body, body.arm_n, angle=body.pose.prop.get("spear", 110))


class SerdaduKompeni(Character):
    """Babak II grunt: a fictional colonial-army rifleman. Plain field uniform, no insignia."""
    id, fighter, name = "serdadu-kompeni", "zeus", "Serdadu Kompeni"
    build = Build(width=1.0, limb=.96)
    standing = 99

    def materials(self):
        return {"skin": "#dcae88", "shirt": "#6e6c4a", "sleeve": "#6e6c4a", "fore": "#6e6c4a", "legs": "#625f42",
                "shin": "#3a3026", "foot": "#2a221c", "helmet": "#4e5238", "web": "#9a8a5a"}

    def look(self):
        return {"back_hair": hair_short("#6a4a2a"), "brow": "#4a3020"}

    def behind(self, p, body):
        if body.arm_n["hand"] != "spear":
            rifle(p, body, None, on_back=True)

    def waist(self, p, body):
        t = body.torso
        kn, kf = body.leg_n["kn"], body.leg_f["kn"]
        p.poly(hull([t(.34, .30), t(-.40, .30), lerp(body.hip_n, kn, .30), lerp(body.hip_f, kf, .30), t(.36, -.1), t(-.42, -.1)]),
               self.m["legs"])

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        region = p.poly(torso_poly(body, grow=1.04), self.m["shirt"])
        s = p.s
        p.clip(region, lambda d: d.line([tuple(map(round, t(.30, tl * .98))), tuple(map(round, t(.20, tl * .10)))], fill=255,
                                        width=round(2 * s)), self.m["shirt"].ramp[1])
        for y in (.62, .32):  # chest pockets
            p.clip(region, lambda d, y=y: d.rectangle(box(t(.10, tl * y), 6 * s, 5 * s), fill=255), self.m["shirt"].ramp[2])
        web = self.m["web"]
        p.poly(torso_poly(body, [(.36, .14), (.36, .26), (-.42, .26), (-.42, .14)], 1.04), web)
        p.poly(torso_poly(body, [(.30, .92), (.20, .98), (-.30, .26), (-.20, .20)], 1.04), web)
        for x in (.20, .0):
            p.ellipse(t(x, .30), .10 * body.u, .08 * body.u, Mat("#7a6a40"))

    def headwear(self, p, body):
        h = body.head
        helmet = self.m["helmet"]
        p.poly(h.poly([(-.62, .70), (-.44, .98), (-.10, 1.14), (.24, 1.12), (.48, .94), (.62, .72), (.40, .76), (-.40, .70)]), helmet)
        p.line([h(-.64, .70), h(.64, .74)], helmet.ramp[1], 2.4 * p.s)

    def near_prop(self, p, body):
        if body.arm_n["hand"] == "spear":
            rifle(p, body, body.arm_n, angle=body.pose.prop.get("spear", 90))


class KaptenVos(Character):
    """Babak II boss: a fictional colonial officer with sabre and pistol. No real rank badges."""
    id, fighter, name = "kapten-vos", "prabu", "Kapten Vos"
    build = Build(width=1.12, limb=1.04, chest=1.08, belly=.10)
    standing = 103

    def materials(self):
        return {"skin": "#e2b694", "shirt": "#d6caa4", "sleeve": "#d6caa4", "fore": "#d6caa4", "legs": "#4a4434",
                "shin": "#1e1a18", "foot": "#1e1a18", "cap": "#3a3a30", "belt": "#2e2420", "hair": "#8a6a44"}

    def look(self):
        def moustache(p, body):
            h = body.head
            p.poly(h.poly([(.20, .34), (.50, .36), (.48, .28), (.36, .26), (.24, .28)]), self.m["hair"], outline=2)
        return {"back_hair": hair_short("#8a6a44"), "moustache": moustache, "brow": "#5a4028"}

    def behind(self, p, body):
        if body.arm_n["hand"] != "spear":
            sabre(p, body, None, on_back=True)

    def waist(self, p, body):
        t = body.torso
        kn, kf = body.leg_n["kn"], body.leg_f["kn"]
        p.poly(hull([t(.34, .30), t(-.40, .30), lerp(body.hip_n, kn, .35), lerp(body.hip_f, kf, .35), t(.36, -.1), t(-.42, -.1)]),
               self.m["legs"])
        p.poly([t(-.30, .20), t(-.62, .10), t(-.66, -.30), t(-.34, -.22)], Mat("#2e2420"))  # holster

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        region = p.poly(torso_poly(body, grow=1.03), self.m["shirt"])
        s = p.s
        for k in range(5):
            c = t(.24, tl * (.86 - k * .16))
            p.clip(region, lambda d, c=c: d.ellipse(box(c, 2.6 * s, 2.6 * s), fill=255), "#c89a3a")
        p.clip(region, lambda d: d.line([tuple(map(round, t(.26, tl))), tuple(map(round, t(.26, tl * .1)))], fill=255,
                                        width=round(2 * s)), self.m["shirt"].ramp[1])
        p.poly(torso_poly(body, [(.36, .16), (.36, .30), (-.42, .30), (-.42, .16)], 1.03), self.m["belt"])
        p.ellipse(t(.20, .23), .10 * body.u, .08 * body.u, Mat("#c89a3a"))
        p.poly(torso_poly(body, [(.36, .98), (.16, 1.0), (-.40, .30), (-.40, .22), (-.20, .22)], 1.03), self.m["belt"])

    def headwear(self, p, body):
        h = body.head
        cap = self.m["cap"]
        p.poly(h.poly([(-.46, .74), (-.52, 1.10), (-.10, 1.22), (.40, 1.12), (.46, .86), (.10, .80)]), cap)
        p.poly(h.poly([(.10, .80), (.62, .74), (.60, .68), (.10, .70)]), Mat("#1e1a18"))
        p.line([h(-.46, .80), h(.46, .86)], "#c89a3a", 2.2 * p.s)

    def near_prop(self, p, body):
        hand = body.arm_n["hand"]
        if hand == "spear":
            sabre(p, body, body.arm_n, angle=body.pose.prop.get("spear", 100))
        elif hand == "pt":
            pistol(p, body, body.arm_n)


class JangSeuneu(Townsperson):
    """Babak II ally (NPC): a reckless young saboteur with a coil of fuse."""
    id, name = "jang-seuneu", "Jang Seuneu"
    build = Build(width=.92, limb=.90)
    standing = 95

    def materials(self):
        return {"skin": "#b87a4a", "shirt": "#e6dcc6", "sleeve": "#e6dcc6", "fore": "#b87a4a", "legs": "#7a6a46",
                "shin": "#b87a4a", "foot": "#b87a4a", "iket": "#c03a2c", "rope": "#9a7442"}

    def look(self):
        return {"back_hair": hair_short("#1a1214"), "angry": False}

    def waist(self, p, body):
        t = body.torso
        kn, kf = body.leg_n["kn"], body.leg_f["kn"]
        p.poly(hull([t(.34, .30), t(-.40, .30), lerp(body.hip_n, kn, .62), lerp(body.hip_f, kf, .62), t(.36, -.1), t(-.42, -.1)]),
               self.m["legs"])

    def chest(self, p, body):
        t, tl = body.torso, body.b.torso
        p.poly(torso_poly(body), self.m["shirt"])
        rope = self.m["rope"]
        for k in (0, .10, .20):
            p.line([t(.30, tl * (.95 - k)), t(-.36, tl * (.22 - k))], rope.ramp[2 if k else 4], 3.2 * p.s)

    def headwear(self, p, body):
        h = body.head
        p.poly(h.poly([(-.44, .64), (-.42, .80), (.38, .84), (.42, .70), (.10, .68)]), self.m["iket"])
        p.poly(h.poly([(-.42, .70), (-.80, .58), (-.72, .46), (-.42, .62)]), self.m["iket"])


class Pejuang(Townsperson):
    """Babak II militia men who doubt the women's laskar (NPC)."""
    id, name = "pejuang", "Pejuang"
    build = Build(width=1.02, limb=.98)
    standing = 97

    def materials(self):
        return {"skin": "#b47446", "shirt": "#8a7a52", "sleeve": "#8a7a52", "fore": "#8a7a52", "legs": "#4a4434",
                "shin": "#4a4434", "foot": "#2a2420", "peci": "#1c1a22"}

    def look(self):
        return {"back_hair": hair_short("#1a1214"), "angry": True}

    def behind(self, p, body):
        bamboo_spear(p, body, None, on_back=True)

    def headwear(self, p, body):
        h = body.head
        p.poly(h.poly([(-.40, .78), (-.38, 1.10), (.30, 1.14), (.38, .84)]), self.m["peci"])


# ---------------------------------------------------------------- poses

IDLE = P(t=14, h=-8)
MOTION = [
    IDLE,
    P(t=8, na=(20, 146, "f"), fa=(52, 132, "f"), nl=(42, -6, 96), fl=(-4, -6, 92)),
    P(t=12, nl=(-40, -26, 110), fl=(44, 0, 90)),
    P(t=34, h=-22, na=(62, 118, "f"), fa=(82, 110, "f"), nl=(-58, -44, 118), fl=(70, 6, 90)),
    P(t=22, h=-12, na=(42, 150, "f"), fa=(64, 140, "f"), nl=(58, -38, 100), fl=(86, -12, 90)),
    P(t=12, na=(32, 160, "f"), fa=(62, 150, "f"), nl=(98, -28, 118), fl=(112, -12, 110)),
    P(t=-6, h=4, na=(38, 172, "f"), fa=(58, 176, "f")),
    P(t=-22, h=-26, face="hurt", na=(18, 64, "o"), fa=(40, 104, "o"), nl=(-8, -4, 92), fl=(28, 12, 90)),
    P(t=-58, h=-14, face="hurt", na=(62, 124, "o"), fa=(92, 142, "o"), nl=(62, 22, 82), fl=(40, 2, 92)),
    P(t=-90, h=-4, face="hurt", na=(80, 92, "o"), fa=(100, 96, "o"), nl=(90, 92, 172), fl=(84, 88, 176)),
    P(t=12, h=-6, na=(36, 64, "o"), fa=(42, 122, "f"), nl=(2, -88, 182), fl=(82, 2, 90)),
    None,  # victory: per character
]

# Townspeople stand and walk calmly instead of holding a guard.
CALM = P(t=3, h=0, na=(8, 4, "o"), fa=(-8, -4, "o"), nl=(-5, -3, 96), fl=(7, 3, 90))
CALM_MOTION = {
    0: CALM,
    1: P(CALM, na=(-14, -6, "o"), fa=(16, 10, "o"), nl=(22, -12, 98), fl=(-14, -8, 92)),
    2: P(CALM, na=(18, 12, "o"), fa=(-18, -10, "o"), nl=(-20, -10, 100), fl=(20, 4, 90)),
    11: P(CALM, h=-6, face="grin", na=(150, 170, "o"), fa=(-8, -4, "o")),
}

NORMAL = [
    P(t=5, fa=(40, 104, "f")),
    P(t=14, h=-6, fa=(88, 90, "f")),
    P(t=-6, na=(-26, 62, "f"), nl=(-26, -15, 102), fl=(21, 9, 90)),
    P(t=22, h=-10, na=(86, 88, "f"), fa=(30, 142, "f"), nl=(-38, -32, 112), fl=(36, 10, 90)),
    P(t=-6, nl=(100, -14, 100), fl=(-6, -3, 92)),
    P(t=-26, h=12, nl=(118, 112, 205), fl=(-12, -6, 92), na=(22, 140, "f"), fa=(48, 128, "f")),
    P(t=30, h=-18, na=(40, 150, "f"), fa=(62, 140, "f"), nl=(62, -32, 100), fl=(82, -10, 90)),
    P(t=26, h=-14, na=(-30, -8, "o"), fa=(62, 124, "f"), nl=(64, 68, 150), fl=(82, -30, 96)),
    P(t=6, nl=(102, -22, 112), fl=(80, -42, 124)),
    P(t=-16, h=8, na=(22, 140, "f"), fa=(-30, 40, "f"), nl=(92, 92, 190), fl=(62, -48, 122)),
    P(t=20, h=-8, na=(82, 86, "o"), fa=(76, 80, "o"), nl=(-30, -20, 104), fl=(30, 8, 90)),
    P(t=36, h=-14, na=(104, 30, "f"), fa=(114, 40, "f"), nl=(-34, -22, 104), fl=(42, 10, 90)),
]

LUNGE = {"nl": (-52, -44, 116), "fl": (58, -4, 90)}
CROUCH = {"nl": (58, -38, 100), "fl": (86, -12, 90)}
WIDE = {"nl": (-42, -26, 106), "fl": (46, 4, 90)}
KNEEL = {"nl": (2, -88, 182), "fl": (82, 2, 90)}

ZEUS_GENERIC = [
    P(t=-6, na=(-44, 22, "o"), fa=(52, 122, "o")),
    P(t=16, h=-6, na=(90, 90, "o"), fa=(12, 62, "f"), **LUNGE),
    P(t=30, h=-14, na=(64, 142, "o"), fa=(74, 150, "o"), **CROUCH),
    P(t=46, h=-26, na=(52, 12, "o"), fa=(62, 6, "o"), nl=(52, -48, 104), fl=(88, -10, 90)),
    P(t=24, h=-10, na=(24, 92, "f"), fa=(52, 140, "f"), **CROUCH),
    P(t=8, h=-16, na=(150, 172, "f"), fa=(40, 120, "f"), nl=(-10, -22, 132), fl=(64, -8, 108)),
    P(t=-10, h=-20, na=(142, 160, "o"), fa=(40, 118, "f")),
    P(t=12, h=8, na=(112, 62, "pt"), fa=(30, 110, "f")),
    P(t=8, na=(48, 122, "f"), fa=(56, 116, "f")),
    P(t=-6, h=-10, na=(150, 176, "o"), fa=(-148, -172, "o")),
    P(t=40, h=-20, na=(42, 62, "f"), fa=(48, 66, "f"), nl=(56, -48, 104), fl=(88, -14, 90)),
    P(t=18, h=-8, na=(100, 96, "o"), fa=(110, 106, "o"), **LUNGE),
]

SPECIALS = {
    "admin-judol": [
        P(t=-6, na=(-44, 22, "phone"), fa=(52, 122, "o")),
        P(t=16, h=-6, na=(90, 90, "phone"), fa=(12, 62, "f"), **LUNGE),
        P(t=30, h=-14, na=(64, 142, "o"), fa=(74, 150, "o"), **CROUCH),
        P(t=46, h=-26, na=(52, 12, "o"), fa=(62, 6, "o"), nl=(52, -48, 104), fl=(88, -10, 90)),
        P(t=24, h=-10, na=(24, 92, "f"), fa=(52, 140, "f"), **CROUCH),
        P(t=8, h=-16, na=(150, 172, "f"), fa=(40, 120, "phone"), nl=(-10, -22, 132), fl=(64, -8, 108)),
        P(t=-10, h=-20, na=(142, 160, "phone"), fa=(40, 118, "f")),
        P(t=12, h=8, na=(112, 62, "pt"), fa=(30, 110, "f")),
        P(t=12, h=2, face="grin", na=(48, 122, "o"), fa=(56, 116, "o")),
        P(t=-6, h=-10, face="grin", na=(150, 176, "o"), fa=(-148, -172, "o"), nl=(52, -8, 100), fl=(-4, 0, 92)),
        P(t=40, h=-20, na=(42, 62, "f"), fa=(48, 66, "f"), nl=(56, -48, 104), fl=(88, -14, 90)),
        P(t=18, h=-8, face="shout", na=(100, 96, "o"), fa=(110, 106, "o"), **LUNGE),
    ],
    "pemanah-kala": [
        P(t=-4, h=-2, na=(90, 90, "bowgrip"), fa=(84, -84, "draw"), **WIDE),
        P(t=0, h=-2, na=(90, 90, "bowgrip"), fa=(-58, -104, "o"), **WIDE),
        P(t=10, h=-6, na=(104, 152, "o"), fa=(40, 120, "f"), **KNEEL),
        P(t=36, h=-20, na=(62, 6, "o"), fa=(40, 110, "f"), **KNEEL),
        P(t=24, h=-10, na=(42, 102, "f"), fa=(52, 140, "f"), **CROUCH),
        P(t=4, h=-10, na=(142, 160, "v"), fa=(40, 120, "f"), nl=(112, 18, 100), fl=(-6, -16, 122)),
        P(t=-16, h=-26, na=(140, 140, "bowgrip"), fa=(128, -46, "draw"), **WIDE),
        P(t=-14, h=-24, na=(140, 140, "bowgrip"), fa=(96, -130, "o"), **WIDE),
        P(t=2, h=10, face="calm", na=(30, 92, "o"), fa=(36, 96, "o")),
        P(t=-10, h=-12, face="shout", na=(102, 112, "o"), fa=(-102, -112, "o")),
        P(t=40, h=-22, na=(-42, -22, "o"), fa=(-32, -12, "o"), nl=(56, -48, 104), fl=(88, -14, 90)),
        P(t=30, h=-12, face="shout", na=(96, 92, "c"), fa=(84, 80, "c"), **LUNGE),
    ],
    "prajurit-kala": [
        P(t=24, h=-12, na=(42, 150, "v"), fa=(52, 140, "o"), **WIDE),
        P(t=20, h=-8, na=(88, 90, "v"), fa=(22, 150, "f"), **LUNGE),
        P(t=0, na=(40, 72, "spear"), fa=(62, 82, "f"), prop={"spear": 92}),
        P(t=20, h=-6, face="shout", na=(88, 90, "spear"), fa=(72, 82, "f"), prop={"spear": 90}, **LUNGE),
        P(t=8, na=(46, 152, "f"), fa=(52, 160, "f")),
        P(t=16, h=-6, na=(86, 86, "f"), fa=(80, 96, "f"), **LUNGE),
        P(t=0, h=8, face="calm", na=(30, 142, "o"), fa=(36, 146, "o")),
        P(t=-6, h=-14, face="shout", na=(150, 162, "o"), fa=(166, 176, "o")),
        P(t=-4, na=(102, 152, "f"), nl=(102, 2, 92), fl=(-2, -2, 92)),
        P(t=40, h=-18, na=(70, 6, "v"), fa=(40, 140, "f"), nl=(42, -32, 96), fl=(76, 2, 90)),
        P(t=36, h=-18, na=(52, 122, "c"), fa=(62, 132, "c"), **CROUCH),
        P(t=26, h=-10, face="shout", na=(100, 112, "c"), fa=(70, 76, "c"), **LUNGE),
    ],
    "senapati-kalamerta": [
        P(t=34, h=-12, na=(22, 92, "f"), fa=(52, 140, "f"), **WIDE),
        P(t=30, h=-10, face="shout", na=(96, 90, "v"), fa=(40, 150, "f"), **LUNGE),
        P(t=0, na=(-32, 42, "v"), fa=(52, 120, "o"), **WIDE),
        P(t=16, h=-6, na=(90, 90, "v"), fa=(-30, -12, "o"), nl=(-50, -42, 116), fl=(54, 10, 90)),
        P(t=6, na=(60, 162, "f"), fa=(72, 150, "f")),
        P(t=16, h=-6, na=(88, 90, "f"), fa=(80, 86, "f"), **LUNGE),
        P(t=-6, h=-12, na=(12, 22, "f"), fa=(16, 26, "f")),
        P(t=-6, h=-14, face="shout", na=(160, 176, "f"), fa=(142, 160, "f")),
        P(t=-4, na=(132, 152, "f"), fa=(50, 100, "f"), nl=(112, 10, 92), fl=(-2, -2, 92)),
        P(t=36, h=-18, na=(62, 10, "f"), fa=(40, 130, "f"), nl=(44, -34, 98), fl=(78, 4, 90)),
        P(t=36, h=-18, na=(52, 122, "c"), fa=(62, 132, "c"), **CROUCH),
        P(t=26, h=-10, face="shout", na=(110, 106, "c"), fa=(60, 70, "c"), **LUNGE),
    ],
    "serdadu-kompeni": [
        P(t=-2, h=-2, na=(88, 92, "spear"), fa=(70, 96, "f"), prop={"spear": 92}, **WIDE),          # aim
        P(t=-8, h=-4, face="shout", na=(86, 94, "spear"), fa=(68, 98, "f"), prop={"spear": 96}, **WIDE),  # fire (recoil)
        P(t=10, h=-4, na=(40, 120, "spear"), fa=(60, 112, "f"), prop={"spear": 160}),
        P(t=30, h=-14, face="shout", na=(82, 60, "spear"), fa=(70, 70, "f"), prop={"spear": 40}, **LUNGE),  # butt strike
        P(t=24, h=-10, na=(42, 102, "f"), fa=(52, 140, "f"), **CROUCH),
        P(t=4, h=-14, face="shout", na=(150, 172, "f"), fa=(40, 120, "f"), nl=(-10, -22, 132), fl=(64, -8, 108)),
        P(t=-6, h=-18, na=(120, 140, "spear"), fa=(30, 110, "f"), prop={"spear": 150}),  # signal
        P(t=6, h=-8, face="shout", na=(140, 160, "o"), fa=(30, 110, "f")),
        P(t=2, h=6, face="calm", na=(30, 92, "o"), fa=(36, 96, "o")),
        P(t=-8, h=-12, face="shout", na=(150, 176, "o"), fa=(-148, -172, "o")),
        P(t=20, h=-10, na=(60, 100, "spear"), fa=(70, 100, "f"), prop={"spear": 92}, **WIDE),
        P(t=34, h=-18, face="shout", na=(90, 90, "spear"), fa=(84, 86, "f"), prop={"spear": 90}, nl=(-58, -44, 118), fl=(70, 6, 90)),
    ],
    "kapten-vos": [
        P(t=10, h=-4, na=(40, 70, "spear"), fa=(60, 120, "f"), prop={"spear": 120}, **WIDE),
        P(t=30, h=-14, face="shout", na=(90, 90, "spear"), fa=(-20, 10, "o"), prop={"spear": 92}, nl=(-58, -44, 118), fl=(70, 6, 90)),
        P(t=0, h=-4, na=(128, 148, "spear"), fa=(52, 120, "o"), prop={"spear": 140}, **WIDE),
        P(t=24, h=-10, face="shout", na=(60, 30, "spear"), fa=(-30, -10, "o"), prop={"spear": 40}, **LUNGE),
        P(t=12, h=-6, na=(50, 110, "spear"), fa=(60, 120, "f"), prop={"spear": 100}),
        P(t=22, h=-8, face="shout", na=(96, 86, "spear"), fa=(-24, -8, "o"), prop={"spear": 86}, **LUNGE),
        P(t=-4, h=-8, na=(12, 24, "f"), fa=(16, 28, "f")),
        P(t=-8, h=-16, face="shout", na=(128, 148, "spear"), fa=(30, 60, "o"), prop={"spear": 140}),
        P(t=-2, h=-2, na=(70, 80, "pt"), fa=(30, 96, "o"), **WIDE),     # pistol aim
        P(t=-6, h=-4, face="shout", na=(84, 96, "pt"), fa=(30, 96, "o"), **WIDE),
        P(t=-10, h=-18, na=(128, 148, "spear"), fa=(120, 140, "o"), prop={"spear": 138}, **WIDE),
        P(t=32, h=-14, face="shout", na=(94, 90, "spear"), fa=(-24, -6, "o"), prop={"spear": 90}, nl=(-58, -44, 118), fl=(70, 6, 90)),
    ],
    "nyi-sekar": [
        P(t=10, na=(40, 70, "spear"), fa=(60, 90, "f"), prop={"spear": 90}, **WIDE),
        P(t=34, h=-20, face="shout", na=(90, 90, "spear"), fa=(86, 86, "f"), prop={"spear": 90}, nl=(-58, -44, 118), fl=(70, 6, 90)),
        P(t=20, h=-8, na=(60, 130, "spear"), fa=(50, 140, "f"), prop={"spear": 128}, **CROUCH),
        P(t=-8, h=-16, face="shout", na=(130, 150, "spear"), fa=(120, 140, "f"), prop={"spear": 132}, nl=(-10, -22, 132), fl=(64, -8, 108)),
        P(t=16, na=(70, 96, "spear"), fa=(70, 100, "f"), prop={"spear": 94}, **LUNGE),
        P(t=24, h=-10, face="shout", na=(96, 90, "spear"), fa=(90, 86, "f"), prop={"spear": 86}, **LUNGE),
        P(t=0, h=6, face="calm", na=(30, 40, "spear"), fa=(36, 96, "o"), prop={"spear": 150}),
        P(t=-6, h=-14, face="shout", na=(130, 150, "spear"), fa=(30, 50, "o"), prop={"spear": 134}),
        P(t=-4, na=(60, 150, "spear"), fa=(70, 150, "f"), prop={"spear": 146}),
        P(t=22, h=-10, face="shout", na=(92, 90, "spear"), fa=(84, 86, "f"), prop={"spear": 90}, **LUNGE),
        P(t=-10, h=-20, na=(130, 150, "spear"), fa=(120, 140, "f"), prop={"spear": 134}, **WIDE),
        P(t=30, h=-14, face="shout", na=(96, 90, "spear"), fa=(90, 88, "f"), prop={"spear": 92}, nl=(-58, -44, 118), fl=(70, 6, 90)),
    ],
}

# Spear fighters thrust and sweep with the pole instead of punching and kicking.
NORMALS = {
    "nyi-sekar": [
        P(t=8, na=(60, 100, "spear"), fa=(70, 110, "f"), prop={"spear": 92}),
        P(t=16, h=-6, na=(86, 90, "spear"), fa=(76, 88, "f"), prop={"spear": 90}, **LUNGE),
        P(t=4, na=(30, 80, "spear"), fa=(60, 100, "f"), prop={"spear": 100}),
        P(t=20, h=-8, na=(92, 88, "spear"), fa=(84, 84, "f"), prop={"spear": 88}, nl=(-56, -44, 116), fl=(60, -2, 90)),
        P(t=-10, h=4, na=(130, 150, "spear"), fa=(120, 140, "f"), prop={"spear": 132}),
        P(t=24, h=-10, face="shout", na=(70, 40, "spear"), fa=(60, 30, "f"), prop={"spear": 52}, **LUNGE),
        P(t=20, h=-10, na=(60, 110, "spear"), fa=(60, 120, "f"), prop={"spear": 76}, **CROUCH),
        P(t=30, h=-14, na=(80, 64, "spear"), fa=(70, 62, "f"), prop={"spear": 64}, **CROUCH),
        P(t=6, na=(70, 130, "spear"), fa=(50, 120, "f"), prop={"spear": 120}, nl=(98, -28, 118), fl=(112, -12, 110)),
        P(t=10, h=-6, na=(80, 60, "spear"), fa=(70, 50, "f"), prop={"spear": 56}, nl=(100, -14, 100), fl=(-6, -3, 92)),
        P(t=14, h=-4, na=(80, 96, "f"), fa=(70, 90, "f")),
        P(t=26, h=-14, na=(-30, -8, "o"), fa=(62, 124, "f"), nl=(64, 68, 150), fl=(82, -30, 96)),
    ],
}

# Movement poses where the character keeps the pole in hand (index -> spear angle).
HOLD = {"nyi-sekar": {0: 118, 1: 118, 2: 118, 3: 100, 4: 112, 5: 128, 6: 146}}

VICTORY = {
    "admin-judol": P(t=-10, h=-22, face="grin", na=(34, 112, "o"), fa=(150, 172, "phone")),
    "pemanah-kala": P(t=0, h=-4, na=(18, 28, "bowgrip"), fa=(164, -96, "o"), nl=(-6, -4, 94), fl=(10, 4, 90)),
    "prajurit-kala": P(t=-4, h=-14, face="shout", na=(168, 176, "f"), fa=(32, 122, "f")),
    "senapati-kalamerta": P(t=-6, h=-16, na=(-34, 40, "f"), fa=(-40, 44, "f"), nl=(-10, -6, 94), fl=(14, 6, 90)),
    "nyi-sekar": P(t=-4, h=-14, face="grin", na=(124, 146, "spear"), fa=(30, 122, "f"), prop={"spear": 134}),
    "serdadu-kompeni": P(t=-4, h=-10, face="grin", na=(30, 60, "spear"), fa=(30, 110, "o"), prop={"spear": 176},
                         nl=(-6, -4, 94), fl=(10, 4, 90)),
    "kapten-vos": P(t=-6, h=-16, face="grin", na=(110, 136, "spear"), fa=(-30, 30, "f"), prop={"spear": 136},
                    nl=(-10, -6, 94), fl=(14, 6, 90)),
}

CAST = [AdminJudol(), SenapatiKalamerta(), PrajuritKala(), PemanahKala(), IbuPedagang(), Pemuda(), Punggawa(),
        JuruTani(), WargaBapak(), WargaIbu(), WargaRemaja(), NyiSekar(), SerdaduKompeni(), KaptenVos(), JangSeuneu(), Pejuang()]
CHARACTERS = {c.id: c for c in CAST}


# ---------------------------------------------------------------- sheets

def render_cell(char, pose):
    work = (CELL[0] * 2, CELL[1] * 2)
    img = char.render(pose, work, char.unit)
    bounds = img.getchannel("A").point(lambda a: 255 if a >= 128 else 0).getbbox()
    sprite = img.crop(bounds)
    sprite.putalpha(sprite.getchannel("A").point(lambda v: 255 if v >= 128 else 0))
    if sprite.width > CELL[0] - 2 * PAD or sprite.height > CELL[1] - 2 * PAD:
        raise ValueError(f"{char.id}: pose {sprite.size} does not fit a cell")
    cell = Image.new("RGBA", CELL)
    cell.alpha_composite(sprite, ((CELL[0] - sprite.width) // 2, CELL[1] - PAD - sprite.height))
    return cell


def sheet(char, poses):
    out = Image.new("RGBA", SHEET)
    ends = [0, 341, 682, 1024]
    for i, pose in enumerate(poses):
        row, col = divmod(i, 4)
        out.alpha_composite(render_cell(char, pose), (col * CELL[0], ends[row]))
    return out


def poses_for(char):
    motion = list(MOTION)
    motion[11] = VICTORY.get(char.id, CALM_MOTION[11])
    if char.relaxed:
        for i, pose in CALM_MOTION.items():
            motion[i] = pose
    for i, angle in HOLD.get(char.id, {}).items():
        pose = motion[i]
        motion[i] = P(pose, na=(pose.na[0], pose.na[1], "spear"), prop={"spear": angle})
    specials = SPECIALS.get(char.id, ZEUS_GENERIC)
    return motion, NORMALS.get(char.id, NORMAL), specials


# ---------------------------------------------------------------- portraits

class Bust:
    """Chest-up portrait in three-quarter view facing right. Coordinates are in
    head heights from the centre of the head, y down."""

    SIZE = (1400, 1100)

    def __init__(self):
        self.p = Painter(self.SIZE, 90.0)
        self.c = (690, 445)
        self.H = 430

    def __call__(self, x, y):
        return (self.c[0] + x * self.H, self.c[1] + y * self.H)

    def pts(self, seq):
        return [self(x, y) for x, y in seq]

    def poly(self, seq, mat, **kw):
        return self.p.poly(self.pts(seq), mat, **kw)

    def ellipse(self, x, y, rx, ry, mat, **kw):
        return self.p.ellipse(self(x, y), rx * self.H, ry * self.H, mat, **kw)

    def line(self, seq, color, width):
        self.p.line(self.pts(seq), color, width * self.H)

    def clip(self, region, fn, color):
        self.p.clip(region, fn, color)


FACE = [(-.05, -.56), (.22, -.48), (.34, -.34), (.38, -.15), (.41, .02), (.37, .20), (.30, .34), (.18, .46),
        (.04, .49), (-.12, .44), (-.26, .32), (-.38, .12), (-.43, -.06), (-.45, -.28), (-.33, -.48)]
SHOULDERS = [(-.24, .40), (-.70, .66), (-1.22, .86), (-1.50, 1.20), (-1.58, 1.62), (1.40, 1.62), (1.30, 1.16),
             (1.02, .84), (.56, .64), (.18, .44)]


def bust_face(b, skin, style):
    hair = style.get("brow", "#1d1012")
    b.poly([(-.25, .22), (.20, .26), (.22, .66), (-.28, .66)], skin)
    if style.get("body"):
        style["body"](b)
    b.poly(FACE, skin, soft=1.4)
    b.ellipse(-.42, .0, .07, .12, skin)
    b.line([(-.43, -.05), (-.40, .06)], skin.ramp[1], .012)
    if style.get("under_head"):
        style["under_head"](b)
    eyes = style.get("eyes", "normal")
    angry = style.get("angry", True)
    near = [(-.19, -.035), (-.09, -.085), (.01, -.055), (-.08, -.010)]
    far = [(.17, -.045), (.235, -.085), (.30, -.055), (.24, -.015)]
    if eyes == "shades":
        lens = Mat("#22203a")
        b.poly([(-.24, -.10), (.04, -.11), (.03, .0), (-.20, .01)], lens)
        b.poly([(.13, -.11), (.34, -.12), (.33, -.02), (.15, -.01)], lens)
        b.line([(.04, -.08), (.13, -.08)], "#17161f", .02)
        b.line([(-.24, -.09), (-.42, -.07)], "#17161f", .02)
        b.line([(-.17, -.08), (-.10, -.05)], "#d8d8ff", .012)
        b.line([(.18, -.09), (.23, -.06)], "#d8d8ff", .012)
    elif eyes != "hidden":
        white = "#c9b8ff" if eyes == "glow" else "#efe8dc"
        for shape, k in ((near, 1.0), (far, .75)):
            b.poly(shape, Mat(white), outline=4, flat=True)
            if eyes != "glow":
                cx = (shape[0][0] + shape[2][0]) / 2 + .012
                b.ellipse(cx, -.048, .028 * k, .036, Mat("#4a2a18"), line=False, flat=True)
                b.ellipse(cx, -.048, .012 * k, .016, Mat("#0e0a0c"), line=False, flat=True)
                b.ellipse(cx + .012, -.062, .007, .007, Mat("#ffffff"), line=False, flat=True)
            b.line([shape[0], shape[1], shape[2]], "#1a0e10", .016)
    if eyes != "shades":
        if angry:
            b.poly([(-.23, -.16), (.03, -.125), (.04, -.095), (-.22, -.12)], Mat(hair), outline=3, flat=True)
            b.poly([(.15, -.10), (.33, -.15), (.33, -.12), (.16, -.075)], Mat(hair), outline=3, flat=True)
        else:
            b.poly([(-.23, -.15), (.03, -.15), (.03, -.12), (-.22, -.12)], Mat(hair), outline=3, flat=True)
            b.poly([(.15, -.13), (.33, -.16), (.33, -.13), (.16, -.10)], Mat(hair), outline=3, flat=True)
    nose = [(.11, -.03), (.23, .10), (.25, .15), (.19, .18), (.10, .17), (.07, .14)]
    b.poly(nose, skin, outline=4)
    b.ellipse(.135, .155, .018, .012, Mat("#4a2218"), line=False, flat=True)
    mouth = style.get("mouth", "grim")
    if mouth == "smirk":
        b.poly([(-.02, .27), (.20, .24), (.25, .19), (.21, .275), (-.01, .31)], Mat("#5a1a20"), outline=3, flat=True)
        b.line([(.0, .285), (.20, .255)], "#f1e9da", .012)
    elif mouth == "smile":
        b.line([(-.01, .28), (.10, .31), (.22, .26)], "#5a1e1c", .016)
    elif mouth == "shout":
        b.poly([(.0, .25), (.20, .24), (.19, .36), (.02, .37)], Mat("#5a1a20"), outline=3, flat=True)
    else:
        b.line([(-.01, .30), (.10, .285), (.21, .295)], "#4a1e1c", .016)
    if style.get("over_face"):
        style["over_face"](b)


def admin_bust(char):
    m = char.m

    def body(b):
        b.ellipse(-.10, .66, .66, .22, m["hood"])
        region = b.poly(SHOULDERS, m["shirt"])
        b.poly([(-.26, .56), (-.02, .80), (.24, .56), (.30, .66), (-.02, .92), (-.34, .66)], m["hood"])
        for x, y in ((-.62, 1.12), (.55, 1.20), (-.95, 1.40), (.95, 1.0), (.20, 1.45)):
            q = b(x, y)
            b.clip(region, lambda d, q=q: d.ellipse(box(q, 26, 26), fill=255), "#f6c844")
            b.clip(region, lambda d, q=q: d.ellipse(box(q, 13, 13), fill=255), "#c88a22")
        for x, y in ((-.30, 1.30), (.75, 1.46), (-1.15, 1.10)):
            q = b(x, y)
            b.clip(region, lambda d, q=q: (d.ellipse(box(q, 18, 18), fill=255), d.ellipse(box(add(q, (30, 4)), 18, 18), fill=255)), "#e8344c")
        b.line([(-.12, .84), (-.16, 1.25)], "#f2ecff", .02)
        b.line([(.10, .84), (.14, 1.22)], "#f2ecff", .02)
        b.line([(-.30, .62), (-.05, 1.40), (.30, .62)], "#f2d64b", .016)

    def under_head(b):
        b.poly([(-.45, -.30), (-.34, -.42), (-.20, -.30), (-.30, .02), (-.44, -.02)], Mat("#22161a"))

    def over_face(b):
        b.poly([(-.50, -.20), (-.48, -.42), (-.30, -.60), (-.02, -.68), (.26, -.58), (.40, -.36), (.38, -.26), (.05, -.30),
                (-.25, -.24)], m["cap"])
        b.poly([(-.44, -.36), (-.92, -.30), (-.96, -.20), (-.46, -.20)], m["cap"])
        b.line([(-.04, -.66), (.02, -.32)], "#4ef0a0", .018)
        b.poly([(.10, -.33), (.20, -.33), (.18, -.27), (.11, -.27)], Mat("#22161a"), outline=3)

    return {"body": body, "under_head": under_head, "over_face": over_face, "eyes": "shades", "mouth": "smirk", "angry": False}


def senapati_bust(char):
    m = char.m

    def body(b):
        b.poly([(-.30, -.20), (-.62, .30), (-.80, .95), (-.20, 1.0), (-.20, .40)], m["hair"])
        b.poly([(-.42, -.25), (-.95, -.05), (-1.10, .25), (-.50, -.05)], m["iket"])
        b.poly(SHOULDERS, m["shirt"])
        armor = m["armor"]
        for cx in (-1.02, .92):
            region = b.ellipse(cx, 1.02, .50, .34, armor)
            for row in range(4):
                for col in range(-4, 5):
                    q = b(cx + col * .12 + (.06 if row % 2 else 0), .78 + row * .11)
                    b.clip(region, lambda d, q=q: d.arc(box(q, 26, 18), 15, 165, fill=255, width=7), armor.ramp[1])
        plate = b.poly([(-.55, 1.0), (-.30, .74), (.30, .74), (.55, 1.0), (.50, 1.62), (-.55, 1.62)], armor)
        for row in range(8):
            for col in range(-6, 7):
                q = b(col * .09 + (.045 if row % 2 else 0), .82 + row * .1)
                b.clip(plate, lambda d, q=q: d.arc(box(q, 20, 14), 15, 165, fill=255, width=6), armor.ramp[1])
        b.poly([(-.32, .52), (.26, .54), (.32, .74), (-.36, .74)], Mat("#d6aa52"))

    def over_face(b):
        b.poly([(.05, .20), (.27, .19), (.33, .30), (.24, .27), (.14, .24), (.0, .27), (-.06, .32), (-.04, .22)], m["hair"], outline=4)
        b.poly([(-.02, .38), (.20, .37), (.17, .52), (.04, .54)], m["hair"], outline=4)
        b.poly([(-.47, -.12), (-.48, -.40), (-.30, -.60), (.02, -.66), (.28, -.55), (.40, -.30), (.39, -.20), (.10, -.26),
                (-.20, -.22)], m["iket"])
        b.poly([(.0, -.60), (.16, -.98), (.30, -.52)], m["iket"])
        b.line([(-.46, -.18), (.0, -.25), (.39, -.25)], "#e0b85c", .016)
        for x in (-.32, -.16, .02, .18):
            b.p.dot(b(x, -.42), 10, "#8a9ad6")

    return {"body": body, "over_face": over_face, "brow": "#120a0c"}


def prajurit_bust(char):
    m = char.m

    def body(b):
        b.p.capsule(b(-1.20, 1.70), b(-.52, -.52), 20, 20, Mat("#8a5a30"))
        b.poly([(-.60, -.50), (-.53, -.88), (-.43, -.52)], Mat("#c3c8d4"))
        b.poly([(-.40, -.20), (-.95, .10), (-1.30, .55), (-1.18, .62), (-.82, .25), (-.40, .0)], m["cloth"])
        b.poly(SHOULDERS, m["skin"])
        b.poly([(-1.22, .86), (-.70, .66), (-.30, .62), (-.10, 1.62), (-1.58, 1.62), (-1.50, 1.20)], m["vest"])
        b.poly([(1.02, .84), (.56, .64), (.36, .66), (.45, 1.62), (1.40, 1.62), (1.30, 1.16)], m["vest"])

    def over_face(b):
        b.poly([(-.47, -.10), (-.47, -.40), (-.30, -.58), (.02, -.64), (.28, -.54), (.39, -.30), (.38, -.22), (.10, -.27),
                (-.22, -.20)], m["cloth"])
        b.ellipse(-.48, -.14, .10, .09, m["cloth"])

    return {"body": body, "over_face": over_face, "eyes": "glow"}


def pemanah_bust(char):
    m = char.m

    def body(b):
        b.p.capsule(b(-1.15, 1.5), b(-.55, -.45), 46, 52, Mat("#b89650"))
        for k in (-.08, .04, .16):
            b.poly([(-.62 + k, -.42), (-.70 + k, -.78), (-.52 + k, -.46)], Mat("#e6dcc0"))
        b.poly(SHOULDERS, m["shirt"])
        b.poly([(.10, -.70), (.62, -.30), (.70, .40), (.95, .80), (-.95, .90), (-.80, .40), (-.70, -.30), (-.40, -.70)], m["hood"])
        jag = [(-1.58, 1.05), (-1.30, .80), (-.70, .58), (-.10, .58), (.60, .58), (1.10, .80), (1.42, 1.06), (1.18, 1.14),
               (1.02, 1.0), (.82, 1.20), (.60, 1.0), (.40, 1.22), (.18, 1.02), (-.05, 1.24), (-.28, 1.0), (-.50, 1.24),
               (-.72, 1.02), (-.95, 1.22), (-1.15, 1.02), (-1.35, 1.18)]
        b.poly(jag, m["leaf"])
        b.line([(-1.0, 1.62), (.60, .90)], "#3e2a18", .05)

    def under_head(b):
        b.poly([(-.43, -.22), (.30, -.24), (.36, -.10), (-.43, -.08)], Mat("#7d4c33"), line=False, flat=True)

    def over_face(b):
        b.poly([(-.12, .22), (.40, .14), (.44, .40), (.20, .54), (-.12, .50), (-.24, .34)], m["hood"].dim(.85))
        b.poly([(-.52, -.12), (-.50, -.48), (-.28, -.68), (.04, -.74), (.30, -.62), (.44, -.40), (.46, -.10), (.47, .30),
                (.32, .16), (.30, -.06), (.24, -.20), (.0, -.20), (-.30, -.16)], m["hood"])

    return {"body": body, "over_face": over_face, "under_head": under_head}


def hijab_bust(color_key, cloth_key, pattern=None, extra=None):
    def make(char):
        m = char.m

        def body(b):
            region = b.poly(SHOULDERS, m[cloth_key])
            if pattern:
                pattern(b, region)
            b.poly([(-.60, -.40), (-.82, .30), (-.95, .95), (-.30, 1.15), (.55, 1.0), (.70, .55), (.48, .10)], m[color_key])
            if extra:
                extra(b, m)

        def over_face(b):
            b.poly([(-.52, .10), (-.56, -.40), (-.32, -.66), (.02, -.72), (.30, -.62), (.42, -.40), (.36, -.30), (.30, -.36),
                    (.06, -.42), (-.22, -.36), (-.36, -.10), (-.34, .30), (-.10, .52), (.30, .48), (.52, .40), (.40, .62),
                    (-.20, .70), (-.48, .50)], m[color_key])

        return {"body": body, "over_face": over_face, "angry": False, "mouth": "smile"}
    return make


def raised_phone(b, m):
    """A phone held up beside the face, glowing: the townspeople cannot stop looking at theirs."""
    b.poly([(.52, 1.30), (.66, .70), (.86, .62), (.98, .74), (.86, 1.30)], m["sleeve"])
    b.poly([(.60, -.06), (.88, -.10), (.94, .50), (.66, .54)], Mat("#24222c"))
    b.poly([(.64, -.01), (.85, -.04), (.90, .44), (.69, .47)], Mat("#9ad8ff"))
    b.ellipse(.80, .56, .13, .11, m["skin"])
    b.ellipse(.66, .46, .07, .10, m["skin"])


def ibu_pattern(b, region):
    for x, y in ((-1.0, 1.0), (-.4, 1.3), (.3, 1.2), (.9, 1.0), (-.8, 1.5), (.6, 1.5)):
        q = b(x, y)
        b.clip(region, lambda d, q=q: d.ellipse(box(q, 24, 24), fill=255), "#c0505a")


def plain_bust(cloth_key, hair=None, head=None, mouth="grim", extra=None, angry=False, brow=None):
    def make(char):
        m = char.m

        def body(b):
            b.poly(SHOULDERS, m[cloth_key])
            if extra:
                extra(b, m)

        def over_face(b):
            if hair:
                b.poly(hair, Mat(char.hair_color))
            if head:
                head(b, m)

        style = {"body": body, "over_face": over_face, "angry": angry, "mouth": mouth}
        if brow:
            style["brow"] = brow
        return style
    return make


SHORT_HAIR = [(-.48, -.10), (-.50, -.40), (-.30, -.62), (.02, -.68), (.30, -.58), (.40, -.36), (.36, -.30), (.10, -.38),
              (-.16, -.32), (-.34, -.12)]


def flannel(b, m):
    for side in ((-1.6, -.25), (.25, 1.45)):
        region = b.poly([(side[0], .70), (side[1], .66), (side[1], 1.62), (side[0], 1.62)], m["flannel"])
        for k in range(6):
            y = .72 + k * .16
            b.clip(region, lambda d, y=y: d.line([tuple(map(round, b(-1.7, y))), tuple(map(round, b(1.5, y)))], fill=255, width=6), "#3a1818")
        for k in range(10):
            x = -1.6 + k * .32
            b.clip(region, lambda d, x=x: d.line([tuple(map(round, b(x, .6))), tuple(map(round, b(x, 1.7)))], fill=255, width=6), "#3a1818")


def takwa(b, m):
    b.line([(.02, .70), (.06, 1.62)], "#d6b25a", .012)
    for k in range(4):
        b.p.dot(b(.04, .80 + k * .2), 9, "#e8c66a")
    b.poly([(-.30, .52), (.26, .54), (.30, .70), (-.34, .70)], m["shirt"])


def iket_head(b, m):
    b.poly([(-.47, -.12), (-.48, -.40), (-.30, -.60), (.02, -.66), (.28, -.55), (.40, -.30), (.39, -.20), (.10, -.26),
            (-.20, -.22)], m["iket"])
    b.poly([(-.46, -.30), (-.80, -.40), (-.70, -.16)], m["iket"])


def caping_head(b, m):
    region = b.poly([(-1.10, -.40), (.0, -1.0), (1.05, -.38), (.95, -.28), (-1.02, -.30)], m["caping"])
    for k in range(1, 5):
        b.clip(region, lambda d, k=k: d.line([tuple(map(round, b(0, -1.0))), tuple(map(round, b(-1.0 + k * .4, -.30)))],
                                             fill=255, width=6), m["caping"].ramp[2])


def peci_head(b, m):
    b.poly([(-.46, -.30), (-.44, -.66), (.30, -.70), (.38, -.36)], m["peci"])


def farmer_whiskers(b, m):
    b.poly([(.05, .20), (.27, .19), (.30, .27), (.0, .27)], Mat("#cfcac0"), outline=3)


def sekar_bust(char):
    m = char.m

    def body(b):
        b.p.capsule(b(-1.25, 1.70), b(-.62, -.95), 22, 20, Mat("#a8a24a"))  # bambu runcing over the shoulder
        b.poly([(-.69, -.92), (-.60, -1.30), (-.52, -.95)], Mat("#d8cc7a"))
        b.ellipse(-.60, -.38, .30, .26, m["hair"])  # sanggul
        b.poly([(-.42, -.30), (-.98, -.20), (-1.12, .05), (-.90, .10), (-.44, -.10)], m["iket"])
        region = b.poly(SHOULDERS, m["shirt"])
        b.clip(region, lambda d: d.line([tuple(map(round, b(.20, .46))), tuple(map(round, b(-.02, 1.62)))], fill=255, width=8),
               m["shirt"].ramp[1])
        for k in range(3):
            q = b(.06 + k * .02, .95 + k * .2)
            b.clip(region, lambda d, q=q: d.ellipse(box(q, 12, 12), fill=255), "#c89a3a")
        b.poly([(1.02, .84), (1.30, 1.16), (1.36, 1.40), (-.80, 1.62), (-1.20, 1.62), (.62, .90)], m["sash"])

    def over_face(b):
        b.poly([(-.47, -.10), (-.50, -.40), (-.30, -.62), (.02, -.68), (.30, -.58), (.42, -.36), (.38, -.28), (.10, -.36),
                (-.16, -.30), (-.34, -.10)], m["hair"])
        b.poly([(-.50, -.32), (-.46, -.44), (.40, -.40), (.42, -.30)], m["iket"])

    return {"body": body, "over_face": over_face, "angry": False, "mouth": "grim", "brow": "#1a1012"}


def serdadu_bust(char):
    m = char.m

    def body(b):
        b.p.capsule(b(-1.20, 1.60), b(-.70, -.40), 16, 14, Mat("#3a3c46"))  # rifle slung behind
        region = b.poly(SHOULDERS, m["shirt"])
        for x in (-.70, .60):
            b.clip(region, lambda d, x=x: d.rectangle(box(b(x, 1.15), 70, 50), fill=255), m["shirt"].ramp[2])
        b.poly([(-1.50, 1.20), (-1.22, .86), (.50, 1.62), (.10, 1.62)], m["web"])
        b.poly([(-.30, .52), (.26, .54), (.32, .72), (-.36, .72)], m["shirt"])

    def over_face(b):
        b.poly([(-.62, -.22), (-.52, -.56), (-.20, -.76), (.16, -.78), (.46, -.60), (.60, -.30), (.62, -.20), (-.60, -.18)], m["helmet"])
        b.line([(-.66, -.20), (.66, -.18)], "#2e3022", .02)

    return {"body": body, "over_face": over_face, "angry": True, "mouth": "grim", "brow": "#4a3020"}


def vos_bust(char):
    m = char.m

    def body(b):
        region = b.poly(SHOULDERS, m["shirt"])
        for k in range(4):
            q = b(.10, .80 + k * .22)
            b.clip(region, lambda d, q=q: d.ellipse(box(q, 13, 13), fill=255), "#c89a3a")
        b.poly([(1.02, .84), (1.30, 1.16), (1.40, 1.62), (1.10, 1.62), (.62, .90)], m["belt"])
        for x in (-1.10, 1.06):  # plain shoulder boards, no rank marks
            b.poly([(x - .26, .92), (x + .24, .86), (x + .26, .98), (x - .24, 1.04)], Mat("#b8a878"))
        b.poly([(-.30, .52), (.26, .54), (.32, .72), (-.36, .72)], m["shirt"])

    def over_face(b):
        b.poly([(.0, .20), (.34, .18), (.44, .26), (.30, .28), (.14, .25), (.0, .28)], m["hair"], outline=4)
        b.poly([(-.52, -.26), (-.58, -.70), (-.10, -.86), (.42, -.72), (.48, -.36), (.10, -.30)], m["cap"])
        b.poly([(.10, -.36), (.66, -.36), (.62, -.28), (.10, -.28)], Mat("#1e1a18"))
        b.line([(-.52, -.32), (.48, -.38)], "#c89a3a", .02)

    return {"body": body, "over_face": over_face, "angry": True, "mouth": "smirk", "brow": "#5a4028"}


def rope_across(b, m):
    for k in (0, .12, .24):
        b.line([(.95 - k, .80), (-.90 - k, 1.62)], m["rope"].ramp[3 if k else 4], .03)


def jang_head(b, m):
    b.poly([(-.47, -.24), (-.48, -.40), (.40, -.40), (.42, -.28)], m["iket"])
    b.poly([(-.46, -.34), (-.84, -.48), (-.80, -.20)], m["iket"])


BUSTS = {
    "admin-judol": admin_bust, "senapati-kalamerta": senapati_bust, "prajurit-kala": prajurit_bust,
    "pemanah-kala": pemanah_bust,
    "ibu-pedagang": hijab_bust("hijab", "shirt", ibu_pattern),
    "warga-ibu": hijab_bust("hijab", "shirt", extra=raised_phone),
    "pemuda": plain_bust("shirt", SHORT_HAIR, extra=flannel, mouth="grim"),
    "punggawa": plain_bust("shirt", None, head=iket_head, extra=takwa, mouth="grim"),
    "juru-tani": plain_bust("shirt", SHORT_HAIR, head=lambda b, m: (farmer_whiskers(b, m), caping_head(b, m)), mouth="smile", brow="#8a867e"),
    "warga-bapak": plain_bust("shirt", SHORT_HAIR, head=peci_head, mouth="smile"),
    "warga-remaja": plain_bust("shirt", SHORT_HAIR, mouth="smile"),
    "nyi-sekar": sekar_bust, "serdadu-kompeni": serdadu_bust, "kapten-vos": vos_bust,
    "jang-seuneu": plain_bust("shirt", SHORT_HAIR, head=jang_head, extra=rope_across, mouth="smirk"),
    "pejuang": plain_bust("shirt", SHORT_HAIR, head=peci_head, mouth="grim", angry=True,
                          extra=lambda b, m: (b.p.capsule(b(-1.30, 1.62), b(-.70, -.80), 20, 18, Mat("#a8a24a")),
                                              b.poly([(-.77, -.78), (-.66, -1.15), (-.60, -.80)], Mat("#d8cc7a")))),
}
for _c, _h in (("pemuda", "#1e1416"), ("juru-tani", "#a8a49c"), ("warga-bapak", "#1c1416"), ("warga-remaja", "#241618"),
               ("punggawa", "#1c1214"), ("jang-seuneu", "#1a1214"), ("pejuang", "#1a1214")):
    CHARACTERS[_c].hair_color = _h


def portrait(char):
    b = Bust()
    bust_face(b, char.m["skin"], BUSTS[char.id](char))
    img = b.p.img
    img.putalpha(img.getchannel("A").point(lambda v: 255 if v >= 128 else 0))
    return img


def build(char_id):
    char = CHARACTERS[char_id]
    folder = REF / char.fighter if char.folder == "default" else REF / char.fighter / char.folder
    folder.mkdir(parents=True, exist_ok=True)
    motion, normal, special = poses_for(char)
    sheet(char, motion).save(folder / "motion.png", optimize=True)
    sheet(char, normal).save(folder / "normal.png", optimize=True)
    sheet(char, special).save(folder / "special.png", optimize=True)
    portrait(char).save(folder / "selection-chest.png", optimize=True)
    (folder / "drawn.json").write_text(json.dumps({"tool": "tools/draw_story_cast.py", "standing": char.standing}) + "\n",
                                       encoding="utf-8")
    print("drew", folder.relative_to(ROOT))


if __name__ == "__main__":
    for name in sys.argv[1:] or list(CHARACTERS):
        build(name)
