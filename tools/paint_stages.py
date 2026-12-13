"""Paint the Adventure arenas in code (no external image tool).

Each stage is painted back to front at twice the arena size, reduced with a box filter, given film grain
and quantised to 112 colours like the Tatar Pasundan layers (tools/pack_stage.py), then split into the
same five parallax layers: sky, mountains, village, ground and foreground. The full painting is the sky
layer, so a layer that slides a few pixels never uncovers a hole; every nearer layer carries only what it
owns plus a short bleed of its own colours.

    python tools/paint_stages.py              # every stage
    python tools/paint_stages.py pasar-malam  # one stage

Masters go to references/stages/<id>/painting.png, layers to public/assets/stages/<id>/.
"""
from pathlib import Path
import math
import random
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from draw_story_cast import ramp, rgb  # noqa: E402  (the costumes' hue-shifted colour ramps)

ROOT = Path(__file__).resolve().parents[1]
W, H, FLOOR, SS = 640, 360, 268, 2
LAYERS = ("sky", "mountains", "village", "ground", "foreground")
BLEED = 5


# ---------------------------------------------------------------- colour helpers

def col(c, a=255):
    if isinstance(c, str):
        c = rgb(c)
    return tuple(int(v) for v in c[:3]) + (a,)


def mix(a, b, t):
    a, b = col(a), col(b)
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)


def shade(c, k):
    c = col(c)
    return tuple(max(0, min(255, round(v * k))) for v in c[:3]) + (255,)


# ---------------------------------------------------------------- noise

def smooth_noise(n, step, rng):
    """1-D value noise: random knots every `step` samples, cosine-interpolated."""
    knots = [rng.random() for _ in range(n // step + 3)]
    out = []
    for i in range(n):
        k, f = divmod(i / step, 1)
        k = int(k)
        f = (1 - math.cos(f * math.pi)) / 2
        out.append(knots[k] * (1 - f) + knots[k + 1] * f)
    return out


def fbm(n, rng, base=160, octaves=5):
    total = [0.0] * n
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        layer = smooth_noise(n, max(2, int(base / 2 ** o)), rng)
        total = [t + v * amp for t, v in zip(total, layer)]
        norm += amp
        amp *= .5
    return [t / norm for t in total]


def noise_image(size, cell, rng):
    small = Image.frombytes("L", (size[0] // cell + 2, size[1] // cell + 2),
                            bytes(rng.randrange(256) for _ in range((size[0] // cell + 2) * (size[1] // cell + 2))))
    return small.resize((size[0] + 2 * cell, size[1] + 2 * cell), Image.BICUBIC).crop((cell, cell, size[0] + cell, size[1] + cell))


# ---------------------------------------------------------------- canvas in arena pixels

class Canvas:
    """An RGBA canvas at SS times the arena size, addressed in arena pixels."""

    def __init__(self):
        self.im = Image.new("RGBA", (W * SS, H * SS))
        self.d = ImageDraw.Draw(self.im)

    @staticmethod
    def p(pts):
        return [(x * SS, y * SS) for x, y in pts]

    def poly(self, pts, c):
        self.d.polygon(self.p(pts), fill=col(c))

    def rect(self, x0, y0, x1, y1, c):
        self.d.rectangle([x0 * SS, y0 * SS, x1 * SS - 1, y1 * SS - 1], fill=col(c))

    def ell(self, cx, cy, rx, ry, c):
        self.d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=col(c))

    def line(self, pts, c, w=1.0):
        self.d.line(self.p(pts), fill=col(c), width=max(1, round(w * SS)))

    def dot(self, x, y, c, r=.5):
        self.ell(x, y, r, r, c)


def vgrad(stops):
    """Full-size vertical gradient; stops are (y in arena pixels, colour)."""
    im = Image.new("RGBA", (1, H * SS))
    for y in range(H * SS):
        yy = y / SS
        for (y0, c0), (y1, c1) in zip(stops, stops[1:]):
            if y0 <= yy <= y1:
                im.putpixel((0, y), mix(c0, c1, (yy - y0) / max(1e-6, y1 - y0)))
                break
        else:
            im.putpixel((0, y), col(stops[0][1] if yy < stops[0][0] else stops[-1][1]))
    return im.resize((W * SS, H * SS))


def glow(base, spots, blur):
    """Screen-blend soft light onto `base`; spots are (x, y, r, colour, strength)."""
    light = Image.new("RGB", base.size)
    d = ImageDraw.Draw(light)
    for x, y, r, c, k in spots:
        c = col(c)
        d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS], fill=tuple(round(v * k) for v in c[:3]))
    light = light.filter(ImageFilter.GaussianBlur(blur * SS))
    rgb_ = ImageChops.screen(base.convert("RGB"), light)
    out = rgb_.convert("RGBA")
    out.putalpha(base.getchannel("A"))
    return out


# ---------------------------------------------------------------- painterly marks

def dabs(cv, cx, cy, rx, ry, base, rng, count=None, size=(1.4, 3.2), light=(-.55, -.85), dark_base=True, top=5):
    """A leafy or cloudy mass: a shadow core then strokes lit by their position against the light."""
    tones = ramp(base) if isinstance(base, str) else base
    if dark_base:
        cv.ell(cx, cy, rx * .92, ry * .9, tones[2])
    count = count or int(rx * ry * .55) + 8
    marks = []
    for _ in range(count):
        a = rng.random() * math.tau
        r = math.sqrt(rng.random())
        dx, dy = math.cos(a) * r, math.sin(a) * r
        lit = dx * light[0] + dy * light[1]
        lit += rng.uniform(-.35, .35)
        marks.append((lit, cx + dx * rx, cy + dy * ry))
    marks.sort()
    for lit, x, y in marks:
        idx = min(top, 2 if lit < -.35 else 3 if lit < .15 else 4 if lit < .62 else 5)
        s = rng.uniform(*size)
        cv.ell(x, y, s, s * rng.uniform(.6, .95), tones[idx])


def cloud(cv, cx, cy, w, h, tones, rng, light=(-.4, -.9)):
    """Cumulus: shadowed underside, body, then lit crowns offset towards the light, frayed with strokes."""
    puffs = []
    n = max(4, int(w / 8))
    for i in range(n):
        t = i / (n - 1)
        r = h * (.45 + .55 * math.sin(t * math.pi) ** .7) * rng.uniform(.75, 1.15)
        puffs.append((cx - w / 2 + t * w + rng.uniform(-3, 3), cy - r * .35 + rng.uniform(-1.5, 1.5), r))
    for k in range(int(n * .6)):  # second row of crowns
        px, py, r = puffs[rng.randrange(1, n - 1)]
        puffs.append((px + rng.uniform(-6, 6), py - r * .45, r * rng.uniform(.55, .8)))
    lx, ly = light
    for px, py, r in puffs:
        cv.ell(px, py + r * .22, r * 1.05, r * .62, tones[2])
    for px, py, r in puffs:
        cv.ell(px, py, r, r * .6, tones[3])
    for px, py, r in puffs:
        cv.ell(px + lx * r * .28, py + ly * r * .2, r * .72, r * .42, tones[4])
    for px, py, r in puffs:
        if rng.random() < .6:
            cv.ell(px + lx * r * .45, py + ly * r * .32, r * .34, r * .2, tones[5])
    for _ in range(int(w * .6)):  # frayed edges
        px, py, r = rng.choice(puffs)
        a = rng.uniform(0, math.tau)
        cv.ell(px + math.cos(a) * r * .95, py + math.sin(a) * r * .55, 1, .7, tones[3 if math.sin(a) > 0 else 4])


def grass_tufts(cv, y0, y1, x0, x1, base, rng, n):
    tones = ramp(base)
    for _ in range(n):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        for k in range(rng.randrange(3, 6)):
            lean = rng.uniform(-3, 3)
            hgt = rng.uniform(3, 7)
            cv.line([(x + k * .7, y), (x + k * .7 + lean, y - hgt)], tones[rng.choice((2, 3, 4))], .6)


def ridge(rng, y_mid, amp, base=180, octaves=5, peak=None):
    """Heights of a hill line across the arena; `peak` = (x, height, half-width) adds a volcano cone."""
    n = fbm(W + 1, rng, base, octaves)
    ys = [y_mid - (v - .5) * 2 * amp for v in n]
    if peak:
        px, ph, pw = peak
        ys = [min(y, y_mid - ph * max(0, 1 - abs(x - px) / pw) ** 1.25 + (v - .5) * amp * .5)
              for x, (y, v) in enumerate(zip(ys, n))]
    return ys


def paint_ridge(cv, ys, top, bottom, rng, rim=None, rim_side=1, streaks=None):
    """Fill below a ridge line with a vertical wash; light the slopes that face the sun."""
    mask = Image.new("L", cv.im.size)
    ImageDraw.Draw(mask).polygon(Canvas.p([(x, ys[x]) for x in range(W + 1)] + [(W, H), (0, H)]), fill=255)
    cv.im.paste(vgrad([(min(ys), top), (max(ys) + 40, bottom)]), (0, 0), mask)
    if rim:
        for x in range(1, W - 1):
            slope = (ys[x + 1] - ys[x - 1]) * rim_side
            if slope > .15:
                k = min(1, slope / 1.2)
                cv.line([(x, ys[x] + .5), (x, ys[x] + 2 + 6 * k)], mix(top, rim, .35 + .5 * k), 1)
    if streaks:
        for _ in range(int(W * .7)):
            x = rng.uniform(0, W)
            y = ys[int(x)] + rng.uniform(3, 60)
            cv.line([(x, y), (x + rng.uniform(-2, 2), y + rng.uniform(4, 14))], streaks, .5)


def perspective_floor(cv, rng, top_y, tones, cols=26, rows=6, vp=(320, -320), stagger=True, jitter=.08,
                      seam=None, rim=None, mottle=(.5, .78)):
    """Stone slabs converging on a vanishing point, each with its own tone, a lit lip and dark seams."""
    seam = seam or tones[1]
    ys = [top_y + (H + 4 - top_y) * (i / rows) ** 1.35 for i in range(rows + 1)]
    spacing = W / cols * 1.1

    def x_at(x_floor, y):
        return vp[0] + (x_floor - vp[0]) * (y - vp[1]) / (top_y - vp[1])

    for r in range(rows):
        y0, y1 = ys[r], ys[r + 1]
        shift = spacing / 2 if stagger and r % 2 else 0
        x = -spacing * 3 + shift
        while x < W + spacing * 3:
            w = spacing * rng.uniform(.75, 1.3)
            a, b = x, x + w
            quad = [(x_at(a, y0), y0), (x_at(b, y0), y0), (x_at(b, y1), y1), (x_at(a, y1), y1)]
            t = rng.random()
            base = tones[3] if t < mottle[0] else tones[2] if t < mottle[1] else tones[4]
            base = shade(base, 1 + rng.uniform(-jitter, jitter))
            cv.poly(quad, base)
            cv.line([quad[0], quad[1]], rim or tones[4], .8)
            cv.line([quad[3], quad[2]], seam, 1.2)
            cv.line([quad[1], quad[2]], seam, 1.0)
            for _ in range(int((y1 - y0) * w / 60)):
                px = rng.uniform(quad[3][0], quad[2][0])
                py = rng.uniform(y0 + 1, y1 - 1)
                if x_at(a, py) < px < x_at(b, py):
                    cv.dot(px, py, shade(base, rng.choice((.86, 1.1))), rng.uniform(.4, 1.1))
            x = b


# ---------------------------------------------------------------- shared props

def bamboo_post(cv, x, y0, y1, w=2.2, base="#b48a4a"):
    t = ramp(base)
    cv.rect(x - w / 2, y0, x + w / 2, y1, t[3])
    cv.rect(x - w / 2, y0, x - w / 2 + w * .35, y1, t[4])
    cv.rect(x + w / 2 - w * .3, y0, x + w / 2, y1, t[2])
    y = y0 + 6
    while y < y1 - 2:
        cv.line([(x - w / 2, y), (x + w / 2, y)], t[1], .6)
        y += 9


def lantern(cv, x, y, body="#e0682e", lit="#ffe6a0"):
    t = ramp(body)
    cv.line([(x, y - 6), (x, y - 2)], "#2a1c18", .5)
    cv.ell(x, y + 1, 3, 3.6, t[3])
    cv.ell(x - .8, y, 1.4, 2.4, t[4])
    cv.ell(x, y + 1, 1.4, 1.8, lit)
    cv.rect(x - 2, y - 3, x + 2, y - 2, t[1])
    cv.rect(x - 2, y + 4, x + 2, y + 5, t[1])


def sunda_roof(cv, cx, y_ridge, half, drop, thatch, rng, eave=None, flare=4, ridge_rise=3, lit_right=True):
    """A julang-ngapak style gable seen from the front: steep upper roof with flared eaves."""
    t = ramp(thatch)
    eave = eave if eave is not None else y_ridge + drop
    upper = [(cx - half * .45, y_ridge + drop * .55), (cx, y_ridge - ridge_rise), (cx + half * .45, y_ridge + drop * .55)]
    left_wing = [(cx - half * .45, y_ridge + drop * .55), (cx - half, eave - flare), (cx - half - 2, eave), (cx - half * .3, eave),
                 (cx, y_ridge + drop * .35)]
    right_wing = [(cx + half * .45, y_ridge + drop * .55), (cx + half, eave - flare), (cx + half + 2, eave), (cx + half * .3, eave),
                  (cx, y_ridge + drop * .35)]
    lit, dim = (t[4], t[3]) if lit_right else (t[3], t[2])
    front = [(cx - half * .3, eave), (cx, y_ridge + drop * .3), (cx + half * .3, eave)]
    strokes = Canvas()
    mask = Image.new("L", cv.im.size)
    md = ImageDraw.Draw(mask)
    for shape, tone in ((left_wing, dim if lit_right else lit), (right_wing, lit if lit_right else dim), (front, t[2]),
                        (upper, t[3])):
        strokes.poly(shape, tone)
        md.polygon(Canvas.p(shape), fill=255)
    strokes.poly([(cx, y_ridge - ridge_rise), (cx + half * .45, y_ridge + drop * .55), (cx + half * .2, y_ridge + drop * .55)],
                 t[4] if lit_right else t[2])
    for i in range(int(half * 2 / 1.6)):  # thatch strokes, kept inside the roof
        x = cx - half - 2 + i * 1.6 + rng.uniform(-.4, .4)
        frac = abs(x - cx) / half
        y0 = y_ridge - ridge_rise + drop * .9 * frac + rng.uniform(-2, 4)
        strokes.line([(x, y0), (x + (x - cx) * .04, eave + 1)], t[rng.choice((1, 2, 2, 4, 5))], .45)
    for k in range(1, 4):  # bands where the ijuk is tied down
        yy = y_ridge + (eave - y_ridge) * k / 4
        strokes.line([(cx - half * 1.1, yy + k), (cx + half * 1.1, yy + k)], t[1], .5)
    cv.im.paste(strokes.im, (0, 0), mask)
    cv.line([(cx - half - 2, eave), (cx + half + 2, eave)], t[1], 1.2)
    cv.line([(cx - half * .45, y_ridge + drop * .55), (cx, y_ridge - ridge_rise), (cx + half * .45, y_ridge + drop * .55)], t[4], .7)
    # the crossed ridge horns
    cv.line([(cx - 4, y_ridge - ridge_rise - 4), (cx + 2, y_ridge - ridge_rise + 2)], t[1], .9)
    cv.line([(cx + 4, y_ridge - ridge_rise - 4), (cx - 2, y_ridge - ridge_rise + 2)], t[1], .9)


def bilik_wall(cv, x0, y0, x1, y1, base="#c79a5a", rng=None):
    """Woven bamboo wall: a diagonal checker of light and shadow strands."""
    t = ramp(base)
    cv.rect(x0, y0, x1, y1, t[3])
    y = y0
    row = 0
    while y < y1:
        x = x0 + (row % 2) * 2
        while x < x1:
            cv.line([(x, y), (min(x1, x + 2), min(y1, y + 2))], t[4], .5)
            cv.line([(x + 2, y), (min(x1, x + 3.6), min(y1, y + 1.6))], t[2], .5)
            x += 4
        y += 2
        row += 1


def tree(cv, x, y_base, height, crown, rng, trunk="#5a3e2a", leaf="#4f7a34"):
    t = ramp(trunk)
    cv.poly([(x - 2.5, y_base), (x - 1.4, y_base - height), (x + 1.4, y_base - height), (x + 2.5, y_base)], t[3])
    cv.line([(x - 1.6, y_base), (x - .8, y_base - height)], t[4], .6)
    for i in range(int(crown / 6) + 3):
        ox = rng.uniform(-crown, crown) * .8
        oy = rng.uniform(-crown * .6, crown * .35)
        r = crown * rng.uniform(.45, .7)
        dabs(cv, x + ox, y_base - height + oy, r, r * .8, leaf, rng, count=int(r * r * .9))


# ---------------------------------------------------------------- stage assembly

def wash(layer, rng):
    """Break up flat fills like a brush would: broad tonal drift plus fine dragged-stroke texture."""
    broad = noise_image(layer.size, 14 * SS, rng).point(lambda v: 128 + (v - 128) * 13 // 128)
    strokes = noise_image((layer.size[0] // 6, layer.size[1]), 1, rng).resize(layer.size, Image.BILINEAR)
    strokes = strokes.point(lambda v: 128 + (v - 128) * 16 // 128)
    tex = ImageChops.overlay(Image.merge("RGB", [broad] * 3), Image.merge("RGB", [strokes] * 3))
    out = ImageChops.overlay(layer.convert("RGB"), tex).convert("RGBA")
    out.putalpha(layer.getchannel("A"))
    return out


class Stage:
    def __init__(self, seed):
        self.rng = random.Random(seed)
        self.layers = {name: Canvas() for name in LAYERS}
        self.lights = {name: [] for name in LAYERS}
        self.blur = {name: 6 for name in LAYERS}
        self.haze = {name: [] for name in LAYERS}

    def mist(self, name, spots, colour, alpha, blur):
        """Soft translucent veil (fog, smoke, shadow) laid on the painting right after layer `name`."""
        self.haze[name].append((spots, colour, alpha, blur))

    def layer(self, name):
        return self.layers[name]

    def compose(self):
        """Paint order sky..foreground; each layer's glow lands on everything painted so far."""
        art = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 255))
        owner = Image.new("L", (W * SS, H * SS), 0)
        for i, name in enumerate(LAYERS):
            layer = wash(self.layers[name].im, self.rng)
            art.alpha_composite(layer)
            for spots, colour, alpha, blur in self.haze[name]:
                veil = Image.new("RGBA", art.size)
                vd = ImageDraw.Draw(veil)
                for x, y, rx, ry in spots:
                    vd.ellipse([(x - rx) * SS, (y - ry) * SS, (x + rx) * SS, (y + ry) * SS], fill=col(colour, alpha))
                art.alpha_composite(veil.filter(ImageFilter.GaussianBlur(blur * SS)))
            alpha = layer.getchannel("A").point(lambda a: 255 if a >= 128 else 0)
            owner.paste(i * 50, (0, 0), alpha)
            if self.lights[name]:
                art = glow(art, self.lights[name], self.blur[name])
        return art, owner


def finish(art, owner, rng, colours=112):
    small = art.convert("RGB").resize((W, H), Image.BOX)
    grain = noise_image((W, H), 1, rng).point(lambda v: 128 + (v - 128) // 26)
    small = ImageChops.add(small, Image.merge("RGB", [grain] * 3), 1, -128)
    small = small.quantize(colors=colours, dither=Image.Dither.NONE, method=Image.Quantize.MEDIANCUT).convert("RGBA")
    own = owner.resize((W, H), Image.NEAREST)
    return small, own


def split(small, own):
    """The full painting as the sky, then each nearer layer's own pixels plus a short bleed."""
    out = {"sky": small.copy()}
    for i, name in enumerate(LAYERS[1:], start=1):
        mask = own.point(lambda v, i=i: 255 if v == i * 50 else 0)
        layer = Image.new("RGBA", (W, H))
        layer.paste(small, (0, 0), mask)
        grown = layer
        for _ in range(BLEED):
            under = Image.new("RGBA", (W, H))
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                under.alpha_composite(ImageChops.offset(grown, dx, dy))
            under.alpha_composite(grown)
            grown = under
        # bleed only into pixels a nearer layer covers, never over what lies behind
        nearer = own.point(lambda v, i=i: 255 if v > i * 50 else 0)
        keep = ImageChops.lighter(mask, ImageChops.multiply(nearer, grown.getchannel("A")))
        if name == "foreground":
            keep = mask
        layer = Image.new("RGBA", (W, H))
        layer.paste(grown, (0, 0), keep)
        out[name] = layer
    return out


def save(stage_id, painted):
    art, owner = painted.compose()
    small, own = finish(art, owner, painted.rng)
    ref = ROOT / "references/stages" / stage_id
    ref.mkdir(parents=True, exist_ok=True)
    art.convert("RGB").save(ref / "painting.png", optimize=True)
    dest = ROOT / "public/assets/stages" / stage_id
    dest.mkdir(parents=True, exist_ok=True)
    for name, layer in split(small, own).items():
        layer.save(dest / (name + ".png"), optimize=True)
    print(stage_id, "->", dest.relative_to(ROOT))


# ================================================================= Pasar Malam Kota Kembang Anyar

def pasar_malam():
    st = Stage(5101)
    rng = st.rng
    sky = st.layer("sky")
    sky.im.paste(vgrad([(0, "#0f1230"), (80, "#1f2150"), (150, "#3b2c62"), (205, "#7a3f6e"), (240, "#b4566a")]))
    for _ in range(170):  # stars
        x, y = rng.uniform(0, W), rng.uniform(0, 150) ** 1.08
        sky.dot(x, y, mix("#c9d4ff", "#fff3d0", rng.random()), rng.choice((.35, .35, .5, .8)))
    sky.ell(118, 52, 15, 15, "#f6eccb")
    sky.ell(113, 48, 5, 4, "#fffaf0")
    sky.ell(124, 58, 3, 2.5, "#e2d6b0")
    sky.ell(121, 47, 2, 2, "#e8dcb8")
    st.lights["sky"] = [(118, 52, 34, "#8d86c8", .5), (118, 52, 18, "#fff0c0", .5)]
    st.blur["sky"] = 10
    night_cloud = ramp("#4a3b78")
    for cx, cy, w in ((60, 92, 80), (250, 70, 110), (470, 96, 90), (590, 60, 70)):
        cloud(sky, cx, cy, w, 11, night_cloud, rng, light=(-.8, -.5))

    back = st.layer("mountains")
    far = ridge(rng, 178, 10, peak=(430, 62, 170))
    paint_ridge(back, far, "#28264e", "#221f44", rng)
    town = ramp("#2c2546")
    x = -4
    while x < W:  # skyline of a fictional town: roofs, a water tower, a clock tower
        w = rng.uniform(16, 34)
        top = rng.uniform(176, 204)
        back.rect(x, top, x + w, FLOOR, town[2] if rng.random() < .5 else town[1])
        if rng.random() < .55:
            back.poly([(x - 2, top), (x + w / 2, top - rng.uniform(6, 11)), (x + w + 2, top)], town[1])
        for wy in range(int(top) + 4, 220, 6):
            for wx in range(int(x) + 3, int(x + w) - 2, 5):
                if rng.random() < .32:
                    back.rect(wx, wy, wx + 2, wy + 2.5, rng.choice(("#f2c063", "#ffd98a", "#e0905a")))
        x += w + rng.uniform(-2, 4)
    back.rect(318, 150, 330, 205, town[2])
    back.poly([(315, 150), (324, 138), (333, 150)], town[1])
    back.ell(324, 160, 4, 4, "#f6dfa0")
    back.line([(324, 160), (324, 157.5)], town[1], .5)
    back.rect(520, 164, 523, 200, town[1])
    back.rect(530, 164, 533, 200, town[1])
    back.ell(526.5, 160, 10, 6, town[2])
    st.lights["mountains"] = [(324, 160, 8, "#f2c063", .6)]

    mid = st.layer("village")
    # strings of bulbs across the market
    for (x0, y0), (x1, y1) in (((0, 150), (160, 162)), ((160, 162), (330, 146)), ((330, 146), (480, 160)), ((480, 160), (640, 148))):
        pts = []
        for i in range(41):
            t = i / 40
            pts.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + math.sin(t * math.pi) * 10))
        mid.line(pts, "#241a26", .6)
        for i in range(2, 40, 4):
            bx, by = pts[i]
            c = ("#ffd27a", "#ff8a6a", "#9ae0ff", "#ffe9a8", "#b8ff9a")[(i // 4) % 5]
            mid.ell(bx, by + 1.5, 1.2, 1.5, c)
            st.lights["village"].append((bx, by + 1.5, 4, c, .55))
    stalls = [(4, 66, ("#c8383a", "#f0e2c8")), (76, 58, ("#2f6aa8", "#e8e0c8")), (140, 72, ("#d88a2a", "#7a2a22")),
              (418, 70, ("#3a8a5a", "#efe3c4")), (494, 62, ("#a8344a", "#f2c46a")), (562, 80, ("#5a4aa0", "#e6dcc4"))]
    for x, w, stripes in stalls:
        market_stall(mid, st, x, w, stripes, rng)
    # a food cart (gerobak) in the open middle, set back
    cart(mid, st, 262, 230, rng)
    # cooking smoke
    st.mist("village", [(296 + i * 3 + math.sin(i * .8) * 5, 200 - i * 7, 4 + i * .9, 3 + i * .5) for i in range(14)],
            "#b8a8c8", 90, 2.2)
    st.mist("mountains", [(320, 214, 360, 20)], "#6a4a7a", 70, 10)  # lamp-lit haze over the rooftops

    ground = st.layer("ground")
    paving = ramp("#4a4660")
    perspective_floor(ground, rng, FLOOR, paving, cols=30, rows=6, seam="#1e1a2c", rim="#6a6688")
    for x, w, stripes in stalls:  # warm reflections of the stall lamps in the wet paving
        cx = x + w / 2
        for k in range(40):
            y = FLOOR + 2 + rng.uniform(0, 1) ** 1.6 * 80
            half = rng.uniform(2, 7) * (1 - (y - FLOOR) / 110)
            ox = rng.uniform(-4, 4)
            ground.line([(cx + ox - half, y), (cx + ox + half, y)], mix("#ffcf7a", "#5a5478", (y - FLOOR) / 90), .7)
    for _ in range(9):  # puddles
        px, py = rng.uniform(40, 600), rng.uniform(FLOOR + 14, H - 10)
        ground.ell(px, py, rng.uniform(14, 30), rng.uniform(2.5, 4.5), "#2a2848")
        ground.line([(px - 8, py - 1), (px + 4, py - 1)], "#8e86c0", .6)
    st.lights["ground"] = [(x + w / 2, FLOOR + 8, 30, "#e89a50", .42) for x, w, _ in stalls] + [(287, FLOOR + 6, 26, "#e8904a", .4)]
    st.blur["ground"] = 9

    near = st.layer("foreground")
    crates(near, 0, 330, rng, "#8a5a32", fruit=True)
    near.ell(612, 345, 30, 9, "#1c1626")
    bench(near, 596, 318)
    basket(near, 560, 340, rng)
    return st


def market_stall(cv, st, x, w, stripes, rng):
    roof_y, counter_y = 172 + rng.uniform(-4, 4), 236
    inside = ramp("#3a2430")
    cv.rect(x + 2, roof_y + 6, x + w - 2, counter_y, inside[2])
    cv.rect(x + 2, roof_y + 6, x + w - 2, roof_y + 12, inside[1])
    # shelves of goods at the back
    for sy in (roof_y + 24, roof_y + 40):
        cv.rect(x + 5, sy, x + w - 5, sy + 1.5, inside[4])
        gx = x + 7
        while gx < x + w - 8:
            g = rng.choice(("#e0b040", "#d05a3a", "#6aa050", "#e8e0d0", "#b04a8a", "#4a90c0"))
            hgt = rng.uniform(3, 7)
            cv.rect(gx, sy - hgt, gx + rng.uniform(2.5, 4.5), sy, g)
            cv.rect(gx, sy - hgt, gx + 1, sy, shade(g, 1.2))
            gx += rng.uniform(4, 6.5)
    # hanging goods
    for hx in range(int(x + 8), int(x + w - 6), 9):
        if rng.random() < .7:
            kind = rng.random()
            if kind < .4:
                for k in range(3):
                    cv.ell(hx + k * 1.4, roof_y + 14 + k * 1.2, 1.2, 3.4, "#e8c040")
            elif kind < .7:
                cv.line([(hx, roof_y + 8), (hx, roof_y + 13)], "#2a1c18", .5)
                cv.ell(hx, roof_y + 17, 2.6, 3.6, rng.choice(("#3a7ac0", "#c04a6a", "#e0e0d0")))
            else:
                lantern(cv, hx, roof_y + 15, body=rng.choice(("#d04a2a", "#e08a2a")))
    # counter with cloth and piled produce
    cloth = ramp(stripes[0])
    cv.rect(x, counter_y, x + w, counter_y + 22, cloth[2])
    cv.rect(x, counter_y, x + w, counter_y + 3, cloth[4])
    for k in range(int(w / 6)):
        cv.line([(x + 3 + k * 6, counter_y + 4), (x + 3 + k * 6, counter_y + 21)], cloth[1], .5)
    for px in range(int(x + 6), int(x + w - 6), 12):
        tone = rng.choice(("#e07a2a", "#c83030", "#6ab040", "#e8c848", "#8a3a8a"))
        dabs(cv, px + 4, counter_y - 3, 6, 3.5, tone, rng, count=26, size=(.9, 1.6))
    # posts and striped tarp
    bamboo_post(cv, x + 2, roof_y, counter_y + 24)
    bamboo_post(cv, x + w - 2, roof_y, counter_y + 24)
    a, b = ramp(stripes[0]), ramp(stripes[1])
    band = 6
    k = 0
    sx = x - 5
    while sx < x + w + 5:
        t = a if k % 2 == 0 else b
        cv.poly([(sx + 3, roof_y - 10), (sx + band + 3, roof_y - 10), (sx + band, roof_y + 6), (sx, roof_y + 6)], t[3])
        cv.poly([(sx + 3, roof_y - 10), (sx + band + 3, roof_y - 10), (sx + band + 2.4, roof_y - 6), (sx + 2.4, roof_y - 6)], t[4])
        cv.ell(sx + band / 2, roof_y + 6, band / 2, 2.2, t[2])
        sx += band
        k += 1
    cv.line([(x - 5, roof_y + 6), (x + w + 5, roof_y + 6)], a[1], .5)
    lx = x + w / 2
    cv.line([(lx, roof_y + 6), (lx, roof_y + 10)], "#1a1214", .5)
    cv.ell(lx, roof_y + 12, 2.2, 2.2, "#fff4c8")
    st.lights["village"] += [(lx, roof_y + 13, 16, "#ffb860", .55), (lx, roof_y + 12, 4, "#fff4d0", .9)]
    # a hand-lettered sign (abstract strokes, no real words)
    sign = ramp("#e8dcc0")
    cv.rect(x + w * .2, roof_y - 18, x + w * .8, roof_y - 10, sign[3])
    cv.rect(x + w * .2, roof_y - 18, x + w * .8, roof_y - 17, sign[4])
    for k in range(int(w * .6 / 4)):
        cv.rect(x + w * .24 + k * 4, roof_y - 16, x + w * .24 + k * 4 + 2.4, roof_y - 12, stripes[0] if k % 3 else "#2a2020")


def cart(cv, st, x, y, rng):
    wood, glass, roof = ramp("#2f7a8a"), ramp("#d8eef0"), ramp("#d8a040")
    cv.rect(x, y, x + 52, y + 26, wood[3])
    cv.rect(x, y, x + 52, y + 3, wood[4])
    cv.rect(x + 4, y - 18, x + 48, y, glass[2])
    cv.rect(x + 5, y - 17, x + 24, y - 1, glass[3])
    for k in range(5):
        cv.ell(x + 30 + k * 3.4, y - 6, 1.6, 4, "#c89048")
    cv.poly([(x - 4, y - 18), (x + 56, y - 18), (x + 52, y - 26), (x, y - 26)], roof[3])
    cv.line([(x - 4, y - 18), (x + 56, y - 18)], roof[1], .8)
    cv.ell(x + 12, y + 30, 7, 7, "#2a2228")
    cv.ell(x + 12, y + 30, 3, 3, "#8a8090")
    cv.ell(x + 42, y + 30, 7, 7, "#2a2228")
    cv.ell(x + 42, y + 30, 3, 3, "#8a8090")
    cv.ell(x + 26, y + 34, 6, 3, "#e05a2a")  # brazier
    st.lights["village"] += [(x + 26, y + 32, 12, "#ff8a3a", .7), (x + 26, y - 9, 20, "#ffd890", .45)]


def crates(cv, x, y, rng, base, fruit=False):
    t = ramp(base)
    for bx, by, w, h in ((x - 6, y, 40, 30), (x + 26, y + 8, 34, 24), (x + 2, y - 22, 30, 22)):
        cv.rect(bx, by, bx + w, by + h, t[3])
        cv.rect(bx, by, bx + w, by + 2.5, t[4])
        for k in range(1, 4):
            cv.line([(bx, by + h * k / 4), (bx + w, by + h * k / 4)], t[1], .7)
        cv.line([(bx + w, by), (bx + w, by + h)], t[1], 1)
        if fruit:
            dabs(cv, bx + w / 2, by - 1.5, w * .4, 3, rng.choice(("#e07a2a", "#d03a30", "#7ab040")), rng, count=40, size=(1, 1.8))


def stool(cv, x, y, base):
    t = ramp(base)
    cv.ell(x, y, 16, 4, t[4])
    cv.poly([(x - 15, y), (x + 15, y), (x + 12, y + 40), (x - 12, y + 40)], t[3])
    cv.poly([(x + 3, y), (x + 15, y), (x + 12, y + 40), (x + 5, y + 40)], t[2])
    cv.ell(x - 4, y + 18, 4, 9, t[1])


def bench(cv, x, y):
    t = ramp("#8a5a34")
    cv.rect(x - 34, y, x + 44, y + 7, t[3])
    cv.rect(x - 34, y, x + 44, y + 2, t[4])
    for lx in (-28, 34):
        cv.rect(x + lx, y + 7, x + lx + 6, y + 42, t[2])
        cv.rect(x + lx, y + 7, x + lx + 2, y + 42, t[3])
    cv.ell(x + 10, y - 3, 7, 3, "#e8e0d0")  # a glass of tea
    cv.rect(x + 6, y - 10, x + 13, y - 2, "#c87a3a")


def basket(cv, x, y, rng):
    t = ramp("#b88a48")
    cv.ell(x, y, 22, 8, t[2])
    cv.poly([(x - 22, y), (x + 22, y), (x + 18, y + 24), (x - 18, y + 24)], t[3])
    for k in range(6):
        cv.line([(x - 20, y + 3 + k * 3.6), (x + 20, y + 3 + k * 3.6)], t[1 + k % 2 * 3], .5)
    dabs(cv, x, y - 2, 18, 5, "#6aa040", rng, count=50, size=(1.2, 2))


# ================================================================= Karaton Pakuan Pasir

def karaton():
    st = Stage(5202)
    rng = st.rng
    sky = st.layer("sky")
    sky.im.paste(vgrad([(0, "#5f8fc0"), (70, "#8fb2cf"), (140, "#e9c99a"), (190, "#f5d39a"), (230, "#f2b878")]))
    warm_cloud = ramp("#f0d2b0")
    for cx, cy, w, h in ((90, 58, 120, 16), (300, 36, 150, 13), (520, 70, 130, 18), (640, 40, 90, 12)):
        cloud(sky, cx, cy, w, h, warm_cloud, rng, light=(.6, -.8))
    st.lights["sky"] = [(560, 150, 70, "#ffe0a0", .45)]
    st.blur["sky"] = 18

    back = st.layer("mountains")
    peak = ridge(rng, 172, 6, peak=(170, 78, 190))
    paint_ridge(back, peak, "#7f8fb8", "#9aa8c0", rng, rim="#f2d0a8", rim_side=1, streaks="#6a78a4")
    hills = ridge(rng, 196, 12, base=120)
    paint_ridge(back, hills, "#5a7a68", "#6f8a6a", rng, rim="#d8c890", rim_side=1)
    for k in range(7):  # terraced rice fields on the near slope
        y = 206 + k * 3
        back.line([(0, y + math.sin(k) * 2), (160, y + 2), (480, y - 1), (W, y + math.cos(k) * 2)], ("#8aa860", "#a8b870")[k % 2], 1.2)
    for x in range(0, W, 7):  # far tree line
        if rng.random() < .8:
            dabs(back, x + rng.uniform(-2, 2), hills[x] + 4, rng.uniform(4, 8), rng.uniform(3, 5), "#4a6a48", rng, count=14,
                 size=(.9, 1.6), light=(.6, -.8))

    mid = st.layer("village")
    for x in (40, 600):  # banyan trees flanking the palace
        tree(mid, x, 250, 70, 34, rng, trunk="#5a4434", leaf="#46683a")
        for k in range(10):  # aerial roots
            rx = x + rng.uniform(-30, 30)
            mid.line([(rx, 186 + rng.uniform(0, 10)), (rx + rng.uniform(-2, 2), 246)], "#4a3a2c", .5)
    # pendopo behind the wall: black ijuk roof in two tiers on white posts
    roof = ramp("#2c2a2e")
    mid.rect(234, 190, 406, 236, "#e8dcc4")
    mid.rect(234, 196, 406, 206, "#9a8a78")  # shade under the eaves
    for dx in range(250, 400, 34):  # carved wooden doors
        mid.rect(dx, 208, dx + 14, 236, "#6a3a26")
        mid.rect(dx + 2, 210, dx + 12, 222, "#8a4a2e")
        mid.ell(dx + 7, 216, 2.5, 3, "#d8a848")
    for px in range(242, 404, 20):
        bamboo_post(mid, px, 196, 236, w=3, base="#e0d2b8")
    sunda_roof(mid, 320, 126, 118, 70, "#4a4048", rng, eave=196, flare=6, ridge_rise=4)
    sunda_roof(mid, 320, 104, 60, 36, "#524850", rng, eave=146, flare=4, ridge_rise=4)
    mid.line([(204, 196), (436, 196)], roof[1], 1.4)
    # carved gold ornament on the ridge
    mid.ell(320, 100, 3, 3, "#e8b84a")
    # red brick enclosure wall with a split gate in the middle
    brick = ramp("#a8483a")
    mid.rect(0, 224, 262, 262, brick[3])
    mid.rect(378, 224, 640, 262, brick[3])
    for wy in range(224, 262, 4):
        off = 4 if (wy // 4) % 2 else 0
        for wx in range(-8 + off, W, 8):
            if 262 <= wx <= 378:
                continue
            mid.line([(wx, wy), (wx, wy + 4)], brick[2], .5)
        mid.line([(0, wy), (262, wy)], brick[2], .5)
        mid.line([(378, wy), (640, wy)], brick[2], .5)
    mid.rect(0, 220, 262, 226, brick[4])
    mid.rect(378, 220, 640, 226, brick[4])
    for px in range(10, 640, 48):
        if 250 < px < 390:
            continue
        mid.rect(px - 4, 212, px + 4, 226, brick[3])
        mid.poly([(px - 5, 212), (px, 204), (px + 5, 212)], brick[4])
    for side in (-1, 1):  # the two halves of the split gate (candi bentar)
        gx = 320 + side * 46
        tiers = ((262, 214, 19), (214, 198, 16), (198, 184, 13), (184, 170, 10), (170, 158, 7), (158, 146, 4))
        for bottom, top, half in tiers:  # stepped brick tiers, lit from the right
            mid.poly([(gx - half, bottom), (gx - half + 1, top), (gx + half - 1, top), (gx + half, bottom)], brick[3])
            mid.poly([(gx + half * .2, bottom), (gx + half * .2, top), (gx + half - 1, top), (gx + half, bottom)], brick[4])
            mid.rect(gx - half - 1.5, top, gx + half + 1.5, top + 2, brick[5])
            mid.rect(gx - half - 1.5, top + 2, gx + half + 1.5, top + 3, brick[1])
            for ty in range(int(top) + 6, int(bottom), 5):
                mid.line([(gx - half + 1, ty), (gx + half - 1, ty)], brick[2], .4)
            mid.line([(gx - half + .5, bottom), (gx - half + 1.5, top + 3)], brick[1], .7)
        mid.ell(gx, 143, 2.5, 3, "#e8b84a")
        mid.rect(gx - 4, 214, gx + 4, 226, "#e8dcc4")  # white porcelain plates set in the brick
        mid.ell(gx, 220, 2.5, 2.5, "#4a7ab8")
    # umbul-umbul banners on bamboo poles
    for bx, c in ((150, "#c83a2a"), (196, "#e8c040"), (444, "#e8c040"), (490, "#c83a2a")):
        mid.line([(bx, 262), (bx, 120)], "#a88050", 1.2)
        pts = [(bx, 122), (bx + 3, 120)]
        for k in range(16):
            yy = 124 + k * 6
            pts.append((bx + 6 + math.sin(k * .5) * 3, yy))
        pts += [(bx + 2, 214), (bx, 200)]
        mid.poly(pts, c)
        mid.line([(bx + 1, 124), (bx + 1, 200)], shade(c, 1.25), .8)
    # courtyard shrubs
    for x in range(0, W, 26):
        if 270 < x < 372:
            continue
        dabs(mid, x + rng.uniform(-4, 4), 258, rng.uniform(9, 14), 7, "#4e7a3a", rng, light=(.6, -.8))

    ground = st.layer("ground")
    stone = ramp("#b8a488")
    perspective_floor(ground, rng, FLOOR, stone, cols=22, rows=6, seam="#7a6450", rim="#e2d2b2", mottle=(.72, .92), jitter=.05)
    path = ramp("#c49a6a")
    ground.poly([(296, FLOOR), (344, FLOOR), (420, H), (220, H)], path[3])
    for k in range(9):
        yy = FLOOR + 4 + k ** 1.35 * 4
        ww = 24 + (yy - FLOOR) * .85
        ground.line([(320 - ww, yy), (320 + ww, yy)], path[2], .8)
    ground.line([(296, FLOOR), (220, H)], path[1], 1)
    ground.line([(344, FLOOR), (420, H)], path[1], 1)
    st.lights["ground"] = [(480, FLOOR + 20, 90, "#ffd8a0", .22)]
    st.blur["ground"] = 20

    near = st.layer("foreground")
    for x, y in ((22, 318), (618, 316)):
        pot(near, x, y, rng)
    return st


def pot(cv, x, y, rng):
    clay = ramp("#b05a38")
    dabs(cv, x, y - 18, 24, 18, "#3f7a36", rng, count=260, size=(1.4, 2.8), light=(.5, -.85))
    cv.poly([(x - 20, y), (x + 20, y), (x + 14, y + 44), (x - 14, y + 44)], clay[3])
    cv.poly([(x + 4, y), (x + 20, y), (x + 14, y + 44), (x + 6, y + 44)], clay[2])
    cv.rect(x - 22, y - 3, x + 22, y + 4, clay[4])
    cv.line([(x - 18, y + 14), (x + 18, y + 14)], clay[1], .8)


# ================================================================= Leuweung Sagara

def leuweung():
    st = Stage(5303)
    rng = st.rng
    sky = st.layer("sky")
    sky.im.paste(vgrad([(0, "#2e4a3a"), (60, "#6a8a5a"), (150, "#b8c48a"), (230, "#8aa070")]))
    canopy = ramp("#3e6a3a")
    for _ in range(46):  # high canopy closing over the sky
        x = rng.uniform(-20, W + 20)
        y = rng.uniform(-10, 46) * (1.4 if 200 < x < 440 else 1)
        dabs(sky, x, y, rng.uniform(18, 34), rng.uniform(10, 18), canopy, rng, count=150, size=(1.6, 3.2), light=(.3, -.95), top=4)
    st.lights["sky"] = [(330, 70, 60, "#fff0b0", .5)]
    st.blur["sky"] = 16

    back = st.layer("mountains")
    far = ramp("#5a7a62")
    for k in range(22):  # far trunks with their own leafy crowns, greyed by distance
        x = rng.uniform(0, W)
        w = rng.uniform(4, 9)
        back.poly([(x, 40), (x + w, 40), (x + w * 1.2, FLOOR), (x - w * .2, FLOOR)], far[2])
        back.rect(x + w * .55, 40, x + w * .8, FLOOR, far[3])
        dabs(back, x + w / 2, rng.uniform(40, 90), rng.uniform(16, 26), rng.uniform(10, 16), "#4e6e4a", rng, count=90,
             size=(1.4, 2.6), light=(.3, -.95), top=4)
    for x in range(0, W, 16):  # far shrubs along the misty floor
        dabs(back, x + rng.uniform(-5, 5), 232 + rng.uniform(-6, 6), rng.uniform(14, 22), rng.uniform(8, 14), "#5a7a50", rng,
             count=70, size=(1.3, 2.4), light=(.3, -.95), top=4)
    back.rect(0, 244, W, FLOOR, "#6a8458")
    st.mist("mountains", [(x, 200 + rng.uniform(-30, 30), rng.uniform(50, 90), rng.uniform(14, 24)) for x in range(0, W + 60, 60)],
            "#d8e2c0", 120, 9)
    st.mist("mountains", [(320, 60, 300, 70)], "#e8eab8", 60, 20)

    mid = st.layer("village")
    # stone terrace shrine (punden berundak) with a standing stone, off centre
    rock = ramp("#7a7a6a")
    for i, (w, h) in enumerate(((150, 12), (116, 11), (82, 10))):
        y = 262 - sum(hh for _, hh in ((150, 12), (116, 11), (82, 10))[:i + 1])
        mid.rect(452 - w / 2, y, 452 + w / 2, y + h, rock[3])
        mid.rect(452 - w / 2, y, 452 + w / 2, y + 2, rock[4])
        mid.line([(452 - w / 2, y + h), (452 + w / 2, y + h)], rock[1], .8)
        for bx in range(int(452 - w / 2) + 4, int(452 + w / 2), 9):
            mid.line([(bx, y + 2), (bx, y + h)], rock[2], .5)
        dabs(mid, 452 - w / 2 + rng.uniform(4, 20), y + 1, 6, 2, "#5f8a3a", rng, count=20, size=(.8, 1.4), dark_base=False)
    mid.poly([(444, 229), (446, 196), (452, 188), (458, 194), (460, 229)], rock[3])
    mid.poly([(452, 188), (458, 194), (460, 229), (454, 229)], rock[2])
    mid.ell(452, 230, 10, 2.5, "#e8d090")  # offerings
    for k in range(4):
        mid.dot(446 + k * 4, 229, ("#e84a3a", "#f2e070", "#ffffff", "#e8a030")[k], .9)
    st.lights["village"] = [(452, 205, 26, "#e8f0a0", .35)]
    # giant trees with buttress roots and vines
    for x, w in ((60, 34), (214, 22), (560, 40)):
        giant_tree(mid, x, w, rng)
    for _ in range(9):  # mid-distance foliage masses
        dabs(mid, rng.uniform(0, W), rng.uniform(150, 230), rng.uniform(22, 40), rng.uniform(16, 26), "#3f6a36", rng,
             count=200, size=(1.5, 2.8), light=(.3, -.95), top=4)
    for x in range(0, W, 18):  # undergrowth
        dabs(mid, x + rng.uniform(-6, 6), 258 + rng.uniform(-4, 2), rng.uniform(10, 18), rng.uniform(6, 10),
             rng.choice(("#3f6a32", "#4f7a36", "#5a8a3a")), rng, light=(.3, -.95))
    for x in (150, 300, 380, 640):
        fern(mid, x, 262, rng, 22)

    ground = st.layer("ground")
    soil = ramp("#6a5436")
    ground.im.paste(vgrad([(FLOOR, soil[3]), (H, soil[2])]), (0, 0), ground_mask())
    for _ in range(2600):  # leaf litter and moss
        x, y = rng.uniform(0, W), rng.uniform(FLOOR, H)
        c = rng.choice(("#8a6a3a", "#a07a40", "#5a7a36", "#6a8a3e", "#4a3a26", "#b08a4a"))
        ground.ell(x, y, rng.uniform(.6, 1.8), rng.uniform(.4, 1), c)
    for x0 in (30, 150, 470, 600):  # roots crossing the floor
        pts = [(x0, FLOOR)]
        for k in range(6):
            pts.append((pts[-1][0] + rng.uniform(-14, 14), pts[-1][1] + rng.uniform(5, 12)))
        ground.line(pts, "#4a3626", 2.4)
        ground.line([(px - .6, py - .6) for px, py in pts], "#8a6a46", .6)
    ground.poly([(270, FLOOR), (370, FLOOR), (430, H), (210, H)], soil[4])
    for _ in range(400):
        x, y = rng.uniform(220, 420), rng.uniform(FLOOR, H)
        ground.dot(x, y, rng.choice((soil[3], soil[5], "#9a8a6a")), rng.uniform(.4, .9))
    grass_tufts(ground, FLOOR + 2, H, 0, W, "#5a8a3a", rng, 90)
    st.lights["ground"] = [(250, 300, 40, "#fff2b0", .28), (430, 320, 34, "#fff2b0", .22)]
    st.blur["ground"] = 12

    near = st.layer("foreground")
    fern(near, 6, 362, rng, 50)
    fern(near, 640, 360, rng, 56)
    for x, y in ((600, 338), (612, 344), (40, 346)):
        cap = ramp("#c8502e")
        near.rect(x - 1, y - 6, x + 1, y, "#efe0c8")
        near.ell(x, y - 7, 5, 3, cap[3])
        near.dot(x - 2, y - 8, "#f6ecd8", .7)
    rays(st, [(250, -10, 190, 300, 18), (338, -10, 300, 290, 12), (420, -10, 400, 300, 22)], "#fff4c0")
    return st


def ground_mask():
    m = Image.new("L", (W * SS, H * SS))
    ImageDraw.Draw(m).rectangle([0, FLOOR * SS, W * SS, H * SS], fill=255)
    return m


def giant_tree(cv, x, w, rng):
    bark = ramp("#6a5040")
    cv.poly([(x - w / 2, 0), (x + w / 2, 0), (x + w * .6, 240), (x + w * 1.4, 264), (x - w * 1.4, 264), (x - w * .6, 240)], bark[3])
    cv.poly([(x + w * .1, 0), (x + w / 2, 0), (x + w * .6, 240), (x + w * 1.4, 264), (x + w * .2, 264)], bark[2])
    cv.poly([(x - w / 2, 0), (x - w * .3, 0), (x - w * .4, 240), (x - w * 1.4, 264), (x - w * 1.2, 264)], bark[4])
    for k in range(int(w / 3)):  # bark furrows
        bx = x - w / 2 + k * 3 + rng.uniform(-1, 1)
        cv.line([(bx, 0), (bx + rng.uniform(-2, 2), 120), (bx * 1.0 + (bx - x) * .2, 250)], bark[1], .5)
    for side in (-1, 1):  # buttress roots
        cv.poly([(x + side * w * .3, 220), (x + side * w * 1.8, 266), (x + side * w * .9, 266)], bark[3 if side < 0 else 2])
    for _ in range(int(w / 5)):  # moss
        dabs(cv, x + rng.uniform(-w / 2, w / 2), rng.uniform(60, 250), rng.uniform(3, 6), rng.uniform(4, 9), "#5a8a3a", rng,
             count=24, size=(.8, 1.4), dark_base=False)
    for _ in range(3):  # hanging vines
        vx = x + rng.uniform(-w, w)
        pts = [(vx + math.sin(k * .4) * 2, k * 8) for k in range(int(rng.uniform(10, 22)))]
        cv.line(pts, "#3a5a2a", .8)
        for px, py in pts[::2]:
            cv.ell(px + 1.5, py, 1.4, .8, "#6a9a3e")


def fern(cv, x, y, rng, size):
    t = ramp("#4f8a3a")
    for k in range(9):
        a = math.radians(-160 + k * 17 + rng.uniform(-5, 5))
        pts = []
        for s in range(12):
            r = size * s / 11
            bend = s * s * .012 * size / 20
            pts.append((x + math.cos(a) * r, y + math.sin(a) * r + bend * 6))
        cv.line(pts, t[2], .8)
        for i, (px, py) in enumerate(pts[1:], 1):
            leaf = size * .12 * (1 - i / 13)
            cv.line([(px, py), (px + math.cos(a - 1.2) * leaf, py + math.sin(a - 1.2) * leaf)], t[4 if k % 2 else 3], .7)
            cv.line([(px, py), (px + math.cos(a + 1.2) * leaf, py + math.sin(a + 1.2) * leaf)], t[3], .7)


def rays(st, beams, colour):
    """Shafts of light slanting through the canopy, laid over the whole painting."""
    for x0, y0, x1, y1, w in beams:
        layer = Image.new("RGB", (W * SS, H * SS))
        ImageDraw.Draw(layer).polygon(Canvas.p([(x0 - w / 2, y0), (x0 + w / 2, y0), (x1 + w, y1), (x1 - w, y1)]), fill=col(colour)[:3])
        st.ray_layers = getattr(st, "ray_layers", []) + [layer.filter(ImageFilter.GaussianBlur(8 * SS))]


# ================================================================= Gerbang Perbatasan

def gerbang():
    st = Stage(5404)
    rng = st.rng
    sky = st.layer("sky")
    sky.im.paste(vgrad([(0, "#2a1e44"), (60, "#5a2e58"), (130, "#b8504a"), (185, "#f08a4a"), (225, "#ffc070")]))
    sky.ell(470, 196, 26, 26, "#ffe2a0")
    st.lights["sky"] = [(470, 196, 70, "#ff9a50", .55), (470, 196, 30, "#fff0c0", .6)]
    st.blur["sky"] = 16
    for cx, cy, w, h, c in ((110, 70, 150, 18, "#6a3058"), (360, 54, 170, 16, "#7a3a5a"), (560, 100, 120, 15, "#c0604e"),
                            (240, 120, 140, 12, "#d0704e")):
        cloud(sky, cx, cy, w, h, ramp(c), rng, light=(.7, .6))
    # Kala's shadow creeping in from the left edge, and smoke from fires beyond the hills
    st.mist("sky", [(rng.uniform(-30, 50), rng.uniform(0, 170), rng.uniform(40, 80), rng.uniform(16, 30)) for _ in range(16)],
            "#1c0f2a", 110, 10)
    for sx in (120, 520):
        st.mist("sky", [(sx + k * 3 + math.sin(k * .7) * 7, 200 - k * 8, 5 + k * 1.3, 4 + k * .7) for k in range(18)],
                "#4a3442", 150, 3)

    back = st.layer("mountains")
    cliffs = ridge(rng, 186, 22, base=90, octaves=6)
    paint_ridge(back, cliffs, "#4a2a3e", "#3a2234", rng, rim="#e07a4e", rim_side=1)
    near_hills = ridge(rng, 214, 10, base=140)
    paint_ridge(back, near_hills, "#3a2a2e", "#2e2028", rng, rim="#c8683e", rim_side=1)
    for x in range(0, W, 9):
        if rng.random() < .5:
            tx = x + rng.uniform(-3, 3)
            back.poly([(tx - 4, near_hills[int(tx) % W] + 2), (tx, near_hills[int(tx) % W] - rng.uniform(8, 16)),
                       (tx + 4, near_hills[int(tx) % W] + 2)], "#2a1e26")

    mid = st.layer("village")
    logs = ramp("#7a5434")
    x = -4
    while x < W:  # palisade of sharpened logs
        if 268 < x < 372:
            x += 5
            continue
        w = rng.uniform(5, 7)
        top = 204 + rng.uniform(-4, 4)
        mid.poly([(x, top + 4), (x + w / 2, top - 4), (x + w, top + 4), (x + w, 262), (x, 262)], logs[3])
        mid.poly([(x + w * .6, top + 1), (x + w, top + 4), (x + w, 262), (x + w * .6, 262)], logs[2])
        mid.line([(x + 1, top + 4), (x + 1, 262)], logs[4], .6)
        x += w
    mid.rect(0, 222, 268, 226, logs[1])
    mid.rect(372, 222, 640, 226, logs[1])
    mid.rect(0, 246, 268, 250, logs[1])
    mid.rect(372, 246, 640, 250, logs[1])
    # gate frame and half-open doors
    for gx in (262, 372):
        mid.rect(gx - 8, 150, gx + 4, 264, logs[3])
        mid.rect(gx - 8, 150, gx - 5, 264, logs[4])
    mid.rect(250, 150, 380, 162, logs[3])
    mid.rect(250, 150, 380, 153, logs[4])
    roof = ramp("#6a5232")
    mid.poly([(240, 150), (316, 124), (392, 150)], roof[3])
    mid.poly([(316, 124), (392, 150), (340, 150)], roof[2])
    mid.line([(240, 150), (392, 150)], roof[1], 1.2)
    mid.rect(266, 162, 300, 262, "#2a1a1a")
    mid.rect(332, 162, 368, 262, "#2a1a1a")
    mid.poly([(300, 162), (316, 168), (316, 262), (300, 262)], logs[2])
    mid.poly([(332, 162), (322, 168), (322, 262), (332, 262)], logs[2])
    mid.rect(300, 162, 332, 262, "#1a1018")
    for ty in (180, 230):
        mid.line([(266, ty), (300, ty)], "#5a4a4a", 1.4)
        mid.line([(332, ty), (368, ty)], "#5a4a4a", 1.4)
    # watchtowers
    for tx in (120, 520):
        watchtower(mid, st, tx, rng)
    # banners with a neutral sun emblem (fictional realm)
    for bx in (236, 396):
        mid.line([(bx, 262), (bx, 120)], "#4a3a2a", 1.2)
        mid.poly([(bx, 122), (bx + 16, 124), (bx + 14, 150), (bx + 8, 146), (bx, 152)], "#8a2a2a")
        mid.ell(bx + 7, 134, 3, 3, "#e8b040")
    for fx in (244, 388):
        torch(mid, st, fx, 198)

    ground = st.layer("ground")
    dirt = ramp("#8a6040")
    ground.im.paste(vgrad([(FLOOR, dirt[2]), (FLOOR + 30, dirt[3]), (H, dirt[2])]), (0, 0), ground_mask())
    for k in range(2):  # cart ruts leading to the gate
        sx = 300 + k * 40
        ground.line([(sx, FLOOR), (sx - 90 + k * 180, H)], dirt[1], 2.2)
        ground.line([(sx + 2, FLOOR), (sx - 88 + k * 180, H)], dirt[4], .6)
    for _ in range(900):
        x, y = rng.uniform(0, W), rng.uniform(FLOOR, H)
        ground.ell(x, y, rng.uniform(.5, 1.6), rng.uniform(.4, 1), rng.choice((dirt[2], dirt[4], dirt[5], "#5a4a40", "#a08060")))
    for _ in range(26):  # pebbles
        x, y = rng.uniform(0, W), rng.uniform(FLOOR + 4, H)
        ground.ell(x, y, rng.uniform(1.5, 3.5), rng.uniform(1, 2), "#7a6a62")
        ground.line([(x - 1.2, y - .8), (x + .6, y - .8)], "#b8a898", .5)
    grass_tufts(ground, FLOOR + 1, H, 0, 180, "#7a7a3a", rng, 40)
    grass_tufts(ground, FLOOR + 1, H, 460, W, "#7a7a3a", rng, 40)
    st.lights["ground"] = [(244, FLOOR + 14, 40, "#ff9040", .3), (388, FLOOR + 14, 40, "#ff9040", .3)]
    st.blur["ground"] = 12

    near = st.layer("foreground")
    for x0, flip in ((0, 1), (640, -1)):  # wooden spike barricade
        for k in range(3):
            bx = x0 + flip * (8 + k * 18)
            near.line([(bx - flip * 12, 360), (bx + flip * 10, 316 + k * 4)], "#5a3a24", 3.2)
            near.line([(bx - flip * 11, 360), (bx + flip * 10.5, 316.5 + k * 4)], "#a07a4e", .8)
        near.line([(x0, 344), (x0 + flip * 60, 340)], "#4a3020", 3)
    barrel(near, 608, 330)
    return st


def watchtower(cv, st, x, rng):
    wood = ramp("#6a4a30")
    for lx in (-14, 14):
        cv.line([(x + lx * 1.1, 262), (x + lx * .8, 112)], wood[3], 3)
        cv.line([(x + lx * 1.1 - 1, 262), (x + lx * .8 - 1, 112)], wood[4], .7)
    for y in (240, 200, 160):
        cv.line([(x - 15, y), (x + 15, y - 22)], wood[2], 1.2)
        cv.line([(x + 15, y), (x - 15, y - 22)], wood[2], 1.2)
    cv.rect(x - 18, 104, x + 18, 120, wood[3])
    cv.rect(x - 18, 104, x + 18, 106, wood[4])
    for k in range(7):
        cv.line([(x - 17 + k * 5.6, 106), (x - 17 + k * 5.6, 120)], wood[1], .6)
    thatch = ramp("#8a6a3a")
    cv.poly([(x - 26, 96), (x, 70), (x + 26, 96)], thatch[3])
    cv.poly([(x, 70), (x + 26, 96), (x + 6, 96)], thatch[2])
    for k in range(13):
        cv.line([(x - 24 + k * 4, 96), (x - 12 + k * 2, 82)], thatch[1], .4)
    cv.line([(x - 26, 96), (x + 26, 96)], thatch[1], 1)
    cv.rect(x - 16, 96, x - 13, 104, wood[2])
    cv.rect(x + 13, 96, x + 16, 104, wood[2])
    cv.rect(x - 8, 98, x + 8, 104, "#1a1018")  # lookout gap, a lamp inside
    cv.ell(x + 2, 102, 1.6, 1.6, "#ffd080")
    st.lights["village"].append((x + 2, 102, 12, "#ff9a40", .6))


def torch(cv, st, x, y):
    cv.line([(x, y), (x, y + 64)], "#3a2a1e", 1.6)
    cv.rect(x - 2.5, y - 2, x + 2.5, y + 2, "#5a4030")
    cv.poly([(x - 3, y - 2), (x, y - 14), (x + 3, y - 2)], "#ff7a2a")
    cv.poly([(x - 1.6, y - 2), (x + .4, y - 10), (x + 1.6, y - 2)], "#ffd46a")
    st.lights["village"] += [(x, y - 6, 22, "#ff8a30", .7), (x, y - 6, 6, "#fff0b0", .8)]


def barrel(cv, x, y):
    t = ramp("#7a5030")
    cv.poly([(x - 18, y), (x + 18, y), (x + 21, y + 16), (x + 18, y + 32), (x - 18, y + 32), (x - 21, y + 16)], t[3])
    cv.poly([(x + 4, y), (x + 18, y), (x + 21, y + 16), (x + 18, y + 32), (x + 6, y + 32)], t[2])
    cv.ell(x, y, 18, 4, t[4])
    for yy in (y + 6, y + 26):
        cv.line([(x - 20, yy), (x + 20, yy)], "#3a3a40", 1.4)


# ================================================================= Kota Kembang 1946 (Babak II)

def kota_kembang(burning=False):
    """A colonial Indies street of white walls and red tiles; `burning` is the same street the night it is set alight."""
    st = Stage(5606 if burning else 5505)
    rng = st.rng
    sky = st.layer("sky")
    if burning:
        sky.im.paste(vgrad([(0, "#1a0c16"), (60, "#3e1418"), (130, "#8a2a1a"), (190, "#e0602a"), (232, "#ffb050")]))
        st.lights["sky"] = [(320, 230, 160, "#ff7a30", .55), (120, 220, 70, "#ffb060", .4), (540, 226, 80, "#ffb060", .4)]
        st.blur["sky"] = 22
        for cx, cy, w, h in ((100, 60, 170, 20), (330, 40, 200, 18), (560, 70, 160, 20), (240, 110, 150, 14)):
            cloud(sky, cx, cy, w, h, ramp("#4a2228"), rng, light=(0, .9))  # smoke lit from the fires below
        for sx in (60, 210, 330, 470, 600):  # columns of smoke rising from the town
            st.mist("sky", [(sx + k * 4 + math.sin(k * .6) * 10, 214 - k * 10, 8 + k * 2.2, 6 + k)
                            for k in range(20)], "#1e1016", 170, 5)
        for _ in range(240):  # embers
            x, y = rng.uniform(0, W), rng.uniform(20, 240)
            sky.dot(x, y, rng.choice(("#ffd070", "#ff9a40", "#ffe8a0")), rng.choice((.4, .5, .7)))
    else:
        sky.im.paste(vgrad([(0, "#5c6a86"), (70, "#8a8a96"), (140, "#c8a880"), (195, "#e6c48e"), (232, "#f0cf98")]))
        st.lights["sky"] = [(500, 150, 80, "#ffe0a0", .4)]
        st.blur["sky"] = 18
        for cx, cy, w, h in ((110, 60, 140, 15), (360, 44, 170, 13), (580, 80, 120, 15)):
            cloud(sky, cx, cy, w, h, ramp("#d8c0a0"), rng, light=(.6, -.8))
        for sx in (150, 520):  # far-off smoke: the city is already uneasy
            st.mist("sky", [(sx + k * 3 + math.sin(k * .7) * 6, 200 - k * 8, 4 + k * 1.2, 3 + k * .6) for k in range(16)],
                    "#5a4e50", 120, 3)

    back = st.layer("mountains")
    peak = ridge(rng, 184, 5, peak=(430, 46, 230))  # the long volcano north of the city
    if burning:
        paint_ridge(back, peak, "#3a1a26", "#2e1620", rng, rim="#ff8a4a", rim_side=-1)
    else:
        paint_ridge(back, peak, "#7a86a8", "#8e98b0", rng, rim="#e8d0a8", rim_side=1, streaks="#6c7898")
    town = ridge(rng, 206, 3, base=60)
    paint_ridge(back, town, "#3a2a30" if burning else "#7a7a78", "#2e2228" if burning else "#6e6e6c", rng)
    for x in range(0, W, 11):  # distant rooftops and a church spire on the skyline
        h = rng.uniform(4, 12)
        back.poly([(x, town[x] + 2), (x + 2, town[x] - h), (x + 9, town[x] - h), (x + 11, town[x] + 2)],
                  "#4a2a2a" if burning else "#8a6a5a")
    back.poly([(176, town[176]), (180, town[176] - 34), (184, town[176])], "#3a2026" if burning else "#7a6a64")
    if burning:
        for x in range(0, W, 23):
            if rng.random() < .55:
                back.ell(x, town[x] - 4, rng.uniform(3, 7), rng.uniform(2, 4), "#ff8a3a")
                st.lights["mountains"].append((x, town[x] - 4, 14, "#ff7a30", .6))
        st.blur["mountains"] = 8

    mid = st.layer("village")
    x = -20
    widths = [rng.choice((96, 112, 128)) for _ in range(8)]
    for i, w in enumerate(widths):
        if x > W + 10:
            break
        colonial_house(mid, st, x, w, rng.choice((1, 2, 2)), rng, burning)
        x += w + 2
        if i % 2 == 1:  # a kenari tree between houses, an iron street lamp under it
            tree(mid, x + 10, 258, 54, 22, rng, trunk="#4a3428" if burning else "#5a4434",
                 leaf="#3a2e22" if burning else "#4e6e3e")
            street_lamp(mid, st, x + 22, 196, burning)
            x += 30
    mid.rect(0, 258, W, 266, "#3a2a2a" if burning else "#9a9088")  # kerb and pavement
    mid.line([(0, 258), (W, 258)], "#5a3a30" if burning else "#c8c0b4", 1)

    ground = st.layer("ground")
    stones = ramp("#5a3e38") if burning else ramp("#8a8078")
    perspective_floor(ground, rng, FLOOR, stones, cols=34, rows=7, jitter=.1)
    if burning:
        for _ in range(60):  # fallen tiles and glowing cinders
            x, y = rng.uniform(0, W), rng.uniform(FLOOR + 3, H)
            ground.poly([(x, y), (x + 4, y - 1), (x + 5, y + 2), (x + 1, y + 3)], "#8a3a2a")
        for _ in range(120):
            ground.dot(rng.uniform(0, W), rng.uniform(FLOOR, H), rng.choice(("#ffb050", "#ff7a30")), rng.choice((.5, .8)))
        st.lights["ground"] = [(320, FLOOR + 4, 200, "#ff6a20", .35)]
        st.blur["ground"] = 20
        st.mist("ground", [(rng.uniform(0, W), rng.uniform(FLOOR, FLOOR + 30), rng.uniform(40, 90), 8) for _ in range(10)],
                "#2a1418", 90, 8)

    near = st.layer("foreground")
    for x0, flip in ((0, 1), (640, -1)):  # sandbag walls at the street corners
        for row, (count, y) in enumerate(((4, 344), (3, 332), (2, 320))):
            for k in range(count):
                sandbag(near, x0 + flip * (14 + k * 22 + row * 11), y, "#6a5a40" if burning else "#a8956a")
    if burning:
        near.line([(560, 360), (640, 318)], "#2a1a14", 5)  # a fallen roof beam, still glowing
        near.line([(566, 356), (636, 320)], "#ff7a30", 1)
        st.lights["foreground"] = [(600, 338, 30, "#ff8a30", .5)]
    return st


def colonial_house(cv, st, x, w, storeys, rng, burning):
    wall = ramp("#7a6058") if burning else ramp("#e8e0d0")
    tile = ramp("#5a2a22") if burning else ramp("#b8583a")
    shutter = "#2a2a22" if burning else "#3e6a4a"
    top = 258 - 38 * storeys
    cv.rect(x, top, x + w, 258, wall[4])
    cv.rect(x + w - 10, top, x + w, 258, wall[3])  # the shaded return
    cv.rect(x, 250, x + w, 258, wall[2])  # grey plinth
    for s in range(storeys):
        y0 = top + 8 + s * 38
        for k in range(3):
            wx = x + 12 + k * (w - 24) / 3 + 4
            ww = (w - 24) / 3 - 10
            cv.rect(wx, y0, wx + ww, y0 + 22, "#1c1410")
            if burning and rng.random() < .55:
                cv.rect(wx + 1, y0 + 2, wx + ww - 1, y0 + 22, "#ff9a40")
                st.lights["village"].append((wx + ww / 2, y0 + 12, 16, "#ff7a30", .6))
            cv.rect(wx - 3, y0, wx, y0 + 22, shutter)
            cv.rect(wx + ww, y0, wx + ww + 3, y0 + 22, shutter)
            cv.rect(wx - 4, y0 - 3, wx + ww + 4, y0 - 1, wall[5] if not burning else wall[3])
        if s:
            cv.rect(x, top + s * 38 - 2, x + w, top + s * 38 + 1, wall[2])  # cornice between floors
    door = x + w / 2
    cv.rect(door - 7, 228, door + 7, 252, "#3a2418")
    cv.ell(door, 228, 7, 5, "#3a2418")
    roof_top = top - 26
    cv.poly([(x - 6, top + 2), (x + 18, roof_top), (x + w - 18, roof_top), (x + w + 6, top + 2)], tile[3])
    cv.poly([(x + w - 18, roof_top), (x + w + 6, top + 2), (x + w - 10, top + 2)], tile[2])
    for k in range(1, 6):  # rows of clay tiles
        yy = roof_top + k * 4.6
        inset = 18 * (1 - k / 6)
        cv.line([(x - 6 + inset, yy), (x + w + 6 - inset, yy)], tile[1], .6)
    cv.line([(x + 18, roof_top), (x + w - 18, roof_top)], tile[4], 1)
    cv.line([(x - 6, top + 2), (x + w + 6, top + 2)], tile[1], 1.2)
    if burning:
        for _ in range(rng.randrange(2, 5)):  # flames licking along the roof
            fx = rng.uniform(x + 10, x + w - 10)
            fh = rng.uniform(14, 30)
            cv.poly([(fx - 7, roof_top + 6), (fx - 2, roof_top - fh), (fx + 1, roof_top - fh * .6), (fx + 4, roof_top - fh * .9),
                     (fx + 8, roof_top + 6)], "#ff6a20")
            cv.poly([(fx - 4, roof_top + 6), (fx, roof_top - fh * .55), (fx + 4, roof_top + 6)], "#ffd060")
            st.lights["village"].append((fx, roof_top - fh / 2, 30, "#ff8030", .7))
        st.blur["village"] = 10


def street_lamp(cv, st, x, y, burning):
    cv.line([(x, y), (x, 258)], "#22201e", 1.6)
    cv.rect(x - 3, 254, x + 3, 258, "#22201e")
    cv.line([(x, y + 2), (x + 6, y - 2)], "#22201e", 1)
    cv.poly([(x + 3, y - 2), (x + 9, y - 2), (x + 8, y + 6), (x + 4, y + 6)], "#2a2826")
    cv.rect(x + 4.5, y, x + 7.5, y + 5, "#ffe0a0" if not burning else "#3a2a26")
    if not burning:
        st.lights["village"].append((x + 6, y + 3, 8, "#ffd080", .35))


def sandbag(cv, x, y, base):
    t = ramp(base)
    cv.ell(x, y, 12, 6, t[2])
    cv.ell(x - 1, y - 1, 11, 5, t[3])
    cv.ell(x - 3, y - 2.5, 6, 2.2, t[4])
    cv.line([(x - 9, y + 1), (x + 9, y + 1)], t[1], .5)


# ================================================================= Gudang Mesiu Dayeuh Wetan (Babak II)

def gudang():
    st = Stage(5707)
    rng = st.rng
    sky = st.layer("sky")
    sky.im.paste(vgrad([(0, "#0a0e20"), (90, "#161c36"), (170, "#28304c"), (230, "#3e3e58")]))
    for _ in range(110):
        x, y = rng.uniform(0, W), rng.uniform(0, 140)
        sky.dot(x, y, mix("#b8c4ff", "#fff0d0", rng.random()), rng.choice((.35, .5)))
    sky.ell(540, 50, 11, 11, "#e8e0c4")
    sky.ell(544, 47, 9, 10, "#161c36")  # a thin crescent
    st.lights["sky"] = [(536, 52, 30, "#6a7aa8", .45)]
    st.blur["sky"] = 10
    for cx, cy, w in ((140, 70, 120), (420, 90, 150)):
        cloud(sky, cx, cy, w, 10, ramp("#2e3658"), rng, light=(.8, -.4))

    back = st.layer("mountains")
    hills = ridge(rng, 196, 12, base=120)
    paint_ridge(back, hills, "#1a2036", "#161a2c", rng, rim="#4a5a88", rim_side=1)
    for x in range(0, W, 6):
        if rng.random() < .7:
            dabs(back, x, hills[x] + 3, rng.uniform(4, 7), rng.uniform(3, 5), "#1e2a2e", rng, count=10, size=(.9, 1.5),
                 light=(.8, -.5), top=3)

    mid = st.layer("village")
    brick = ramp("#7a3e30")
    x0, x1, top = 110, 530, 150
    mid.rect(x0, top, x1, 262, brick[2])
    for row, y in enumerate(range(top, 262, 4)):  # brick courses
        off = 4 if row % 2 else 0
        for bx in range(x0 + off, x1, 8):
            mid.rect(bx, y, min(x1, bx + 7), y + 3, brick[rng.choice((2, 3, 3, 3, 4))])
    mid.rect(x1 - 18, top, x1, 262, brick[1])  # the corner in shadow
    roof = ramp("#3a3a44")
    mid.poly([(x0 - 14, top + 2), (320, 92), (x1 + 14, top + 2)], roof[3])
    mid.poly([(320, 92), (x1 + 14, top + 2), (400, top + 2)], roof[2])
    for k in range(1, 12):  # corrugated sheets
        xx = x0 - 14 + k * (x1 - x0 + 28) / 12
        mid.line([(xx, top + 2), (320 + (xx - 320) * .2, 96)], roof[1], .5)
    mid.line([(x0 - 14, top + 2), (x1 + 14, top + 2)], roof[1], 1.4)
    # big double doors, one ajar, dark inside
    mid.rect(268, 182, 372, 262, "#2a1c16")
    mid.rect(272, 186, 318, 262, "#5a3e2a")
    mid.rect(326, 186, 368, 262, "#0c0a0e")
    for yy in (196, 228):
        mid.line([(272, yy), (318, yy)], "#3a2a1e", 1.6)
    mid.line([(272, 186), (318, 262)], "#3a2a1e", 1.6)
    mid.rect(286, 164, 354, 176, "#4a3a2a")  # blank name board
    mid.rect(288, 166, 352, 174, "#6a5a40")
    for wx in (150, 210, 430, 490):  # barred vents
        mid.rect(wx, 196, wx + 22, 214, "#140e10")
        for k in range(5):
            mid.line([(wx + 2 + k * 4.5, 196), (wx + 2 + k * 4.5, 214)], "#4a4040", .8)
    # a lantern on its hook by the doors, and its pool of light
    mid.line([(258, 172), (258, 186)], "#2a2220", .8)
    lantern(mid, 258, 190, body="#8a6a3a", lit="#ffe0a0")
    st.lights["village"] += [(258, 191, 36, "#ff9a40", .55), (258, 191, 8, "#fff0c0", .8)]
    st.blur["village"] = 8
    # stacks of crates and powder kegs against the wall
    for cx, cy in ((126, 238), (150, 238), (138, 216), (470, 238), (494, 238)):
        crate(mid, cx, cy, 22)
    for kx in (186, 204, 436):
        keg(mid, kx, 244)
    mid.rect(0, 222, x0 - 6, 262, "#2a2226")  # a fence running off into the dark
    for fx in range(0, x0 - 6, 7):
        mid.line([(fx, 218), (fx, 262)], "#3a3036", 1.4)
    mid.rect(x1 + 6, 222, W, 262, "#2a2226")
    for fx in range(x1 + 10, W, 7):
        mid.line([(fx, 218), (fx, 262)], "#3a3036", 1.4)

    ground = st.layer("ground")
    dirt = ramp("#4a4248")
    ground.im.paste(vgrad([(FLOOR, dirt[2]), (FLOOR + 40, dirt[3]), (H, dirt[2])]), (0, 0), ground_mask())
    for k in (-1, 1):  # a narrow-gauge cart track running out of the doors
        ground.line([(320 + k * 14, FLOOR), (320 + k * 70, H)], "#8a8a94", 1.4)
        ground.line([(320 + k * 14, FLOOR + 1), (320 + k * 70, H + 1)], "#2a2630", .6)
    y = FLOOR + 3
    while y < H:
        t = (y - FLOOR) / (H - FLOOR)
        ground.line([(320 - 18 - 60 * t, y), (320 + 18 + 60 * t, y)], "#3a2a22", 1 + 2 * t)
        y += 4 + 14 * t
    for _ in range(700):
        ground.ell(rng.uniform(0, W), rng.uniform(FLOOR, H), rng.uniform(.5, 1.4), rng.uniform(.4, .9),
                   rng.choice((dirt[1], dirt[3], dirt[4], "#3a3440")))
    st.lights["ground"] = [(258, FLOOR + 6, 50, "#ff9040", .3)]
    st.blur["ground"] = 14
    st.mist("ground", [(rng.uniform(0, W), FLOOR + rng.uniform(0, 20), rng.uniform(60, 120), 6) for _ in range(8)],
            "#2a3050", 80, 8)

    near = st.layer("foreground")
    crate(near, 26, 322, 38)
    crate(near, 60, 334, 30)
    keg(near, 600, 330, scale=1.7)
    crate(near, 624, 300, 30)
    return st


def crate(cv, x, y, s):
    t = ramp("#8a6a42")
    cv.rect(x - s / 2, y - s / 2, x + s / 2, y + s / 2, t[3])
    cv.rect(x + s / 2 - s * .2, y - s / 2, x + s / 2, y + s / 2, t[2])
    cv.rect(x - s / 2, y - s / 2, x + s / 2, y - s / 2 + 1.5, t[4])
    cv.line([(x - s / 2 + 2, y - s / 2 + 2), (x + s / 2 - 2, y + s / 2 - 2)], t[1], .9)
    for k in (1, 2):
        cv.line([(x - s / 2, y - s / 2 + k * s / 3), (x + s / 2, y - s / 2 + k * s / 3)], t[1], .6)
    cv.line([(x - s / 2, y - s / 2), (x - s / 2, y + s / 2)], t[1], .7)


def keg(cv, x, y, scale=1.0):
    t = ramp("#6a4a2e")
    w, h = 8 * scale, 18 * scale
    cv.poly([(x - w, y - h), (x + w, y - h), (x + w * 1.15, y - h / 2), (x + w, y), (x - w, y), (x - w * 1.15, y - h / 2)], t[3])
    cv.poly([(x + w * .3, y - h), (x + w, y - h), (x + w * 1.15, y - h / 2), (x + w, y), (x + w * .3, y)], t[2])
    cv.ell(x, y - h, w, 2 * scale, t[4])
    for yy in (y - h * .8, y - h * .2):
        cv.line([(x - w * 1.1, yy), (x + w * 1.1, yy)], "#2a2a30", .9 * scale)


# ================================================================= build

STAGES = {
    "pasar-malam": pasar_malam,
    "karaton-pakuan": karaton,
    "leuweung-sagara": leuweung,
    "gerbang-perbatasan": gerbang,
    "kota-kembang-1946": kota_kembang,
    "kota-kembang-hurung": lambda: kota_kembang(burning=True),
    "gudang-mesiu": gudang,
}


def paint(stage_id):
    st = STAGES[stage_id]()
    for ray in getattr(st, "ray_layers", []):  # light shafts go over the top of every layer's own paint
        for name in ("sky", "mountains", "village"):
            layer = st.layers[name].im
            lit = ImageChops.screen(layer.convert("RGB"), ray.point(lambda v: v * 45 // 100))
            out = lit.convert("RGBA")
            out.putalpha(layer.getchannel("A"))
            st.layers[name].im = out
    save(stage_id, st)


if __name__ == "__main__":
    for stage_id in sys.argv[1:] or STAGES:
        paint(stage_id)
