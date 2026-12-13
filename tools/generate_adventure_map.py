"""Paint the Adventure world map (public/assets/ui/adventure-map.png).

An original, deterministic 640x360 map of the fictional Tatar Pasundan for the
Lima Pilar story, painted to match the Tatar Pasundan arena: the same
golden-hour light, olive and gold fields, violet mountain haze and pink sky
reflections, and the arena's own colours. No reference image is used.

How it is made:
1. Terrain: a height field (coasts, a mountain ring around the city basin, the
   Gunung Batu Rengat volcano, northern hills, an eastern range), lit by a low
   sun from the west-north-west (hillshade) and coloured by biome.
2. Overlay, painted at twice the size and reduced for soft edges: rivers,
   Leuweung Sagara and scattered trees, villages, Karaton Pakuan Pasir with its
   alun-alun, the split gate, the border watchtower, Kota Kembang Anyar with
   Gedong Jangkung, and a few sunset clouds over the sea.
3. The result is reduced to the colours used by the arena layers
   (public/assets/stages/tatar-pasundan/*.png).

Node markers and labels are drawn by the page at the percentage positions in
content/adventure.json; LANDMARKS below must stay in step with them.

    python tools/generate_adventure_map.py
    python tools/build_manifest.py
"""
from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/assets/ui/adventure-map.png'
ARENA = ROOT / 'public/assets/stages/tatar-pasundan'
SEED = 1946
# Map units: 320 x 180. The terrain is computed at 2 px per unit (the output),
# the overlay at 4 px per unit.
UW, UH = 320, 180
T, O = 2, 4
W, H = UW * T, UH * T

# Landmark centres in map units. content/adventure.json places nodes at these
# spots as percentages (x / 3.2, y / 1.8), just below or beside each one.
LANDMARKS = {
    'karaton': (86, 66),        # babak1-1 at 27% 44%
    'gate': (115, 86),          # babak1-2 at 36% 52%
    'forest': (80, 120),        # babak1-3 at 25% 67%
    'watchtower': (38, 122),    # babak1-4 at 12% 71%
    'alun-alun': (54, 72),      # babak1-5 at 17% 39%
    'city': (194, 98),          # prolog-1 at 56% 62%, prolog-2 at 61% 45%; Babak II (1946) round its edge
    'tower': (215, 84),
    'gudang': (252, 104),       # babak2-4 at 77% 62%, babak2-5 at 80% 72%
    'volcano': (205, 40),
}
TERRACES = [(135, 62, 26, 12), (117, 42, 19, 8), (158, 121, 18, 9), (250, 132, 20, 9)]  # centre, radii

Color = tuple[float, float, float]


def hexc(value: str) -> Color:
    return (int(value[1:3], 16), int(value[3:5], 16), int(value[5:7], 16))


def mix(a: Color, b: Color, t: float) -> Color:
    t = max(0., min(1., t))
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def scale(c: Color, k: float) -> Color:
    return (c[0] * k, c[1] * k, c[2] * k)


def smooth(edge0: float, edge1: float, x: float) -> float:
    t = max(0., min(1., (x - edge0) / (edge1 - edge0)))
    return t * t * (3 - 2 * t)


# Colours sampled from the arena layers.
SEA_DEEP, SEA, SEA_MID, SEA_LIGHT = hexc('#283f40'), hexc('#2f4450'), hexc('#3f5880'), hexc('#556995')
SEA_SHALLOW, SHEEN, SHEEN_WARM = hexc('#737ba6'), hexc('#c87ca4'), hexc('#fa9a7a')
SAND, SAND_DARK = hexc('#b27d32'), hexc('#9c6d2c')
FIELD = [hexc('#575c29'), hexc('#796e1e'), hexc('#917e2e'), hexc('#b0993a')]
FOREST = [hexc('#30412e'), hexc('#404627'), hexc('#4a5a3b')]
HIGHLAND, HIGHLAND_LIGHT = hexc('#6d6c46'), hexc('#7e6f45')
ROCK, ROCK_LIT, ROCK_GLOW = hexc('#5c4e4c'), hexc('#6b5c58'), hexc('#946f81')
HAZE, SHADOW, WARM = hexc('#556995'), hexc('#2f4450'), hexc('#fbab65')
RICE_LIT, RICE_WATER, RICE_BANK = hexc('#d9ab32'), hexc('#8a7da4'), hexc('#6f5c1f')
RIVER, RIVER_SHEEN, RIVER_BANK = hexc('#4a5f84'), hexc('#af7da9'), hexc('#2f4450')
ROOF_DARK, ROOF, ROOF_LIT = hexc('#5b2f29'), hexc('#68382d'), hexc('#935d4e')
WALL, WALL_DARK, STONE, STONE_LIT = hexc('#7e6f45'), hexc('#5c4e4c'), hexc('#9c6d2c'), hexc('#c57040')
NIGHT = hexc('#121d23')
CANOPY_DARK, CANOPY, CANOPY_LIT, CANOPY_GLOW = hexc('#30412e'), hexc('#404627'), hexc('#575c29'), hexc('#7c7c31')
BRICK, BRICK_LIT = hexc('#90533a'), hexc('#bd6c3e')
GLASS, GLASS_LIT, GLASS_DARK = hexc('#4a5f84'), hexc('#c87ca4'), hexc('#2f4450')
# Mountains use the arena's far-range colours: violet-blue shade, pink sunset on the west faces.
PEAK_DEEP, PEAK_SHADE, PEAK_MID, PEAK_LIT, PEAK_RIM = hexc('#283f40'), hexc('#3f5880'), hexc('#616f9f'), hexc('#946f81'), hexc('#c87ca4')
PEAK_RIDGE, PEAK_GLOW = hexc('#2f4450'), hexc('#fa9a7a')
HILL_SHADE, HILL, HILL_LIT = hexc('#404627'), hexc('#6d6c46'), hexc('#917e2e')
CRATER = hexc('#221c1e')


# ---------------------------------------------------------------------------
# Noise and shapes (map units)
# ---------------------------------------------------------------------------

def value_noise(cell: float, seed: int):
    rng = random.Random(seed)
    gw, gh = int(UW / cell) + 3, int(UH / cell) + 3
    grid = [[rng.random() for _ in range(gw)] for _ in range(gh)]
    for row in grid:  # periodic, so wrapped lookups have no seam
        row[-1] = row[0]
    grid[-1] = grid[0][:]

    def sample(x: float, y: float) -> float:
        gx, gy = x / cell, y / cell
        ix, iy = int(gx), int(gy)
        fx, fy = gx - ix, gy - iy
        ix, iy = ix % (gw - 1), iy % (gh - 1)  # wraps, so scaled lookups stay inside the grid
        sx, sy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        a, b, c, d = grid[iy][ix], grid[iy][ix + 1], grid[iy + 1][ix], grid[iy + 1][ix + 1]
        top, bottom = a + (b - a) * sx, c + (d - c) * sx
        return top + (bottom - top) * sy
    return sample


N = [value_noise(44, SEED), value_noise(17, SEED + 1), value_noise(6, SEED + 2), value_noise(2.5, SEED + 3)]


def fbm(x: float, y: float) -> float:
    return .5 * N[0](x, y) + .3 * N[1](x, y) + .15 * N[2](x, y) + .05 * N[3](x, y)


def ridged(x: float, y: float) -> float:
    return 1 - abs(2 * (.6 * N[1](x, y) + .4 * N[2](x, y)) - 1)


def land_margin(x: float, y: float) -> float:
    """Positive on land, roughly the distance in map units to the coast."""
    wobble = (fbm(x, y) - .5) * 16
    north = 20 + 8 * math.sin(x / 37) + 5 * math.sin(x / 13 + 1)
    south = 160 + 7 * math.sin(x / 29 + 2) + 4 * math.sin(x / 11)
    west = 18 + 7 * math.sin(y / 17) + 3 * math.sin(y / 7 + 2)
    return min(y - north - wobble, south + wobble - y, x - west - wobble * .6)


def in_forest(x: float, y: float) -> float:
    """Below 1 inside Leuweung Sagara."""
    fx, fy = LANDMARKS['forest']
    return math.hypot((x - fx) / 34, (y - fy) / 25) + (fbm(x, y) - .5) * .5


def elevation(x: float, y: float) -> float:
    cx, cy = LANDMARKS['city']
    vx, vy = LANDMARKS['volcano']
    e = .06 + .12 * fbm(x, y)
    r = math.hypot((x - cx) * .9, y - cy)
    angle = math.atan2(y - cy, (x - cx) * .9) % math.tau
    gap = min(smooth(.0, .25, abs(angle - .4) - .3), smooth(.0, .2, abs(angle - 3.15) - .22))
    e += .28 * math.exp(-((r - 46) / 12) ** 2) * gap * (.45 + .55 * ridged(x, y))
    e -= .08 * (1 - smooth(18, 34, r))  # the flat basin floor
    d = math.hypot(x - vx, (y - vy) * 1.2)
    e += .35 * max(0., 1 - d / 34) ** 1.4
    e += .18 * smooth(.2, .9, 1 - abs(y - 36) / 12) * smooth(20, 40, x) * (1 - smooth(95, 120, x)) * ridged(x * 1.3, y * 1.3)
    e += .25 * smooth(.2, .9, 1 - abs(y - 62) / 16) * smooth(240, 262, x) * ridged(x, y * 1.2)
    return e


# ---------------------------------------------------------------------------
# Terrain (640 x 360)
# ---------------------------------------------------------------------------

def terrain() -> Image.Image:
    margins = [[land_margin((x + .5) / T, (y + .5) / T) for x in range(W)] for y in range(H)]
    heights = [[elevation((x + .5) / T, (y + .5) / T) if margins[y][x] > 0 else 0. for x in range(W)] for y in range(H)]
    img = Image.new('RGB', (W, H))
    px = img.load()
    lx, ly, lz = -.62, -.48, .62
    norm = math.sqrt(lx * lx + ly * ly + lz * lz)
    lx, ly, lz = lx / norm, ly / norm, lz / norm
    for y in range(H):
        for x in range(W):
            u, v = (x + .5) / T, (y + .5) / T
            margin = margins[y][x]
            if margin <= 0:
                px[x, y] = tuple(int(c) for c in sea_colour(u, v, -margin))
                continue
            e = heights[y][x]
            dx = heights[y][min(W - 1, x + 1)] - heights[y][max(0, x - 1)]
            dy = heights[min(H - 1, y + 1)][x] - heights[max(0, y - 1)][x]
            nx, ny = -dx * 26, -dy * 26
            shade = max(0., (nx * lx + ny * ly + lz) / math.sqrt(nx * nx + ny * ny + 1))
            grain = .94 + .12 * (((x * 73856093) ^ (y * 19349663)) % 1009) / 1009  # per-pixel speckle, like brushed grass
            lit = scale(land_colour(u, v, e, margin), (.8 + .42 * shade) * grain)
            lit = mix(lit, WARM, max(0., shade - .8) * 1.2)
            lit = mix(lit, SHADOW, max(0., .66 - shade) * 1.2)
            px[x, y] = tuple(int(max(0, min(255, c))) for c in lit)
    return img


def sea_colour(u: float, v: float, depth: float) -> Color:
    if depth < .7:
        return SAND_DARK if fbm(u * 3, v * 3) > .55 else SEA_SHALLOW
    c = mix(SEA_SHALLOW, SEA_LIGHT, smooth(.7, 3, depth))
    c = mix(c, SEA_MID, smooth(3, 7, depth))
    c = mix(c, SEA, smooth(7, 14, depth))
    c = mix(c, SEA_DEEP, smooth(14, 26, depth))
    # Sunset glitter: short horizontal streaks, stronger towards the western sun.
    glow = N[3](u * .5, v * 9) * N[1](u, v * 2) * smooth(.75, .1, u / UW) * (1 if 2 < depth < 18 else 0)
    if glow > .5:
        c = mix(c, SHEEN_WARM if glow > .62 else SHEEN, .4)
    elif N[3](u * .6, v * 11) > .93 and depth > 4:
        c = mix(c, SEA_SHALLOW, .6)  # a few wave crests
    return c


def land_colour(u: float, v: float, e: float, margin: float) -> Color:
    if margin < 1.3:
        return mix(SAND, SAND_DARK, fbm(u * 4, v * 4))
    detail = fbm(u * 2.2, v * 2.2)
    if in_forest(u, v) < 1.05:
        return mix(FOREST[0], FOREST[1], detail)
    terrace = terrace_colour(u, v)
    if terrace:
        return terrace
    if e > .3:
        return mix(mix(FIELD[1], HIGHLAND, smooth(.3, .42, e)), ROCK_LIT, smooth(.42, .6, e) * .6)
    t = max(0., min(.999, detail * 1.5 - .1))
    i = min(2, int(t * 3))
    field = mix(FIELD[i], FIELD[i + 1], t * 3 - i)
    field = mix(field, FOREST[2], max(0., .5 - fbm(u * .8 + 40, v * .8)) * 2.2)  # darker groves and meadows
    return mix(field, FIELD[0], smooth(.55, .75, N[1](u * 1.7 + 9, v * 1.7)) * .5)


def terrace_colour(u: float, v: float) -> Color | None:
    for cx, cy, rx, ry in TERRACES:
        d = math.hypot((u - cx) / rx, (v - cy) / ry) + (fbm(u * 2, v * 2) - .5) * .3
        if d < 1:
            band = (v + 1.6 * math.sin(u / 6 + cx)) % 2.4
            if band < .35:
                return RICE_BANK
            if band < .7:
                return RICE_WATER
            return mix(FIELD[3], RICE_LIT, fbm(u * 5, v * 5) * .8)
    return None


# ---------------------------------------------------------------------------
# Overlay (1280 x 720, reduced to 640 x 360)
# ---------------------------------------------------------------------------

class Overlay:
    def __init__(self) -> None:
        self.img = Image.new('RGBA', (UW * O, UH * O), (0, 0, 0, 0))
        self.draw = ImageDraw.Draw(self.img)

    @staticmethod
    def p(x: float, y: float) -> tuple[float, float]:
        return x * O, y * O

    @staticmethod
    def fill(c: Color, alpha: int = 255) -> tuple[int, int, int, int]:
        return int(c[0]), int(c[1]), int(c[2]), alpha

    def poly(self, points: list[tuple[float, float]], c: Color, alpha: int = 255) -> None:
        self.draw.polygon([self.p(x, y) for x, y in points], fill=self.fill(c, alpha))

    def rect(self, x0: float, y0: float, x1: float, y1: float, c: Color, alpha: int = 255) -> None:
        self.draw.rectangle([*self.p(x0, y0), *self.p(x1, y1)], fill=self.fill(c, alpha))

    def ellipse(self, x: float, y: float, rx: float, ry: float, c: Color, alpha: int = 255) -> None:
        self.draw.ellipse([*self.p(x - rx, y - ry), *self.p(x + rx, y + ry)], fill=self.fill(c, alpha))

    def line(self, points: list[tuple[float, float]], c: Color, width: float, alpha: int = 255) -> None:
        self.draw.line([self.p(x, y) for x, y in points], fill=self.fill(c, alpha), width=max(1, round(width * O)), joint='curve')

    # -- features ----------------------------------------------------------

    def river(self, points: list[tuple[float, float]], width: float) -> None:
        path = meander(points)
        self.line(path, RIVER_BANK, width + 1.2)
        self.line(path, RIVER, width)
        for i in range(0, len(path) - 3, 9):
            self.line(path[i:i + 3], RIVER_SHEEN, width * .35)

    def tree(self, x: float, y: float, size: float) -> None:
        self.ellipse(x + size * .45, y + size * .35, size * 1.05, size * .7, NIGHT, 150)   # shadow to the east
        self.ellipse(x, y, size, size * .85, CANOPY_DARK)
        self.ellipse(x - size * .15, y - size * .2, size * .78, size * .65, CANOPY)
        self.ellipse(x - size * .35, y - size * .38, size * .42, size * .34, CANOPY_LIT)
        if size > 1.4:
            self.ellipse(x - size * .45, y - size * .48, size * .18, size * .15, CANOPY_GLOW)

    def house(self, x: float, y: float, w: float = 3.6, roof: Color = ROOF) -> None:
        """A rumah panggung seen from above at an angle: gable roof over a short wall."""
        h = w * .55
        self.rect(x - w / 2 + .6, y - .2, x + w / 2 + .9, y + .9, NIGHT, 150)    # shadow
        self.rect(x - w / 2, y - .6, x + w / 2, y + .4, WALL_DARK)              # wall on stilts
        self.rect(x - w / 2 + .3, y - .6, x + w / 2 - .3, y - .2, WALL)
        self.poly([(x - w / 2 - .4, y - .6), (x + w / 2 + .4, y - .6), (x + w / 2 - .4, y - .6 - h), (x - w / 2 + .4, y - .6 - h)], roof)
        self.poly([(x - w / 2 - .4, y - .6), (x - w / 2 + .4, y - .6 - h), (x, y - .6 - h), (x - w * .1, y - .6)], ROOF_LIT)
        self.line([(x - w / 2 + .4, y - .6 - h), (x + w / 2 - .4, y - .6 - h)], ROOF_DARK, .35)

    def karaton(self, x: float, y: float) -> None:
        """Walled compound with a pendopo hall under a three-tier roof and two side pavilions."""
        self.rect(x - 15.5, y - 11, x + 17, y + 11.5, NIGHT, 140)
        self.rect(x - 16, y - 12, x + 16, y + 10.5, STONE)
        self.rect(x - 15, y - 11, x + 15, y + 9.5, FIELD[3])
        self.rect(x - 15, y - 11, x - 14.4, y + 9.5, STONE_LIT)
        self.rect(x - 1.2, y + 2, x + 1.2, y + 10.5, SAND)                      # paved path to the gate
        self.rect(x - 2, y + 9.4, x + 2, y + 10.6, ROOF_DARK)
        for side in (-1, 1):
            self.house(x + side * 10.5, y + 4.5, 5, ROOF_DARK)
            self.tree(x + side * 12.5, y - 8, 2)
        self.rect(x - 8, y - 2, x + 9, y + 2.4, NIGHT, 150)                      # hall shadow
        self.rect(x - 8.5, y - 2.5, x + 8.5, y + 1.6, STONE_LIT)                 # platform
        for i, (half, top, bottom) in enumerate(((10.5, -4.2, -1.2), (7.5, -7.2, -4.4), (4.2, -10, -7.4))):
            self.poly([(x - half, y + bottom), (x + half, y + bottom), (x + half * .72, y + top), (x - half * .72, y + top)], ROOF if i % 2 == 0 else ROOF_DARK)
            self.poly([(x - half, y + bottom), (x - half * .72, y + top), (x - half * .1, y + top), (x - half * .3, y + bottom)], ROOF_LIT)
            for side in (-1, 1):                                                   # upswept eaves
                self.poly([(x + side * half, y + bottom), (x + side * (half + 1.3), y + bottom - 1.2), (x + side * (half - .6), y + bottom - .5)], ROOF_DARK)
        self.ellipse(x, y - 10.6, .8, .8, RICE_LIT)

    def alun_alun(self, x: float, y: float) -> None:
        self.rect(x - 8.5, y - 6.5, x + 8.5, y + 6.5, STONE)
        self.rect(x - 8, y - 6, x + 8, y + 6, FIELD[2])
        self.rect(x - .5, y - 6, x + .5, y + 6, SAND)
        self.rect(x - 8, y - .5, x + 8, y + .5, SAND)
        self.tree(x - 3.6, y - 1.2, 3)                                             # the two banyans
        self.tree(x + 3.8, y - 1.6, 3)

    def gate(self, x: float, y: float) -> None:
        """Candi bentar: two stepped brick halves split by the path."""
        for side in (-1, 1):
            base = x + side * 2.6
            self.rect(base - 1, y - .2, base + 2.5, y + .8, NIGHT, 150)
            bottom = 0.
            for half, top in ((1.7, -1.6), (1.3, -3.4), (.9, -5), (.5, -6.4)):
                self.rect(base - half, y + top, base + half, y + bottom, BRICK)
                self.rect(base - half, y + top, base - half * .2, y + bottom, BRICK_LIT)
                bottom = top

    def gudang(self, x: float, y: float) -> None:
        """Gudang Mesiu Dayeuh Wetan: a long brick warehouse under a grey tin roof, crates stacked by its door."""
        self.rect(x - 5.4, y - .4, x + 6.6, y + 1.2, NIGHT, 150)
        self.rect(x - 6, y - 2.4, x + 6, y + .6, BRICK)
        self.rect(x - 6, y - 2.4, x - 4.6, y + .6, BRICK_LIT)
        self.rect(x - 1, y - 1.4, x + 1, y + .6, NIGHT)                         # the doors
        self.poly([(x - 6.6, y - 2.4), (x + 6.6, y - 2.4), (x + 5.4, y - 6.4), (x - 5.4, y - 6.4)], ROCK)
        self.poly([(x - 6.6, y - 2.4), (x - 5.4, y - 6.4), (x - 1, y - 6.4), (x - 2, y - 2.4)], ROCK_LIT)
        for k in range(1, 7):                                                     # tin ridges
            xx = x - 6 + k * 12 / 7
            self.line([(xx, y - 2.6), (xx * .92 + x * .08, y - 6.2)], SHADOW, .2)
        for cx, cy in ((x + 7.6, y + .2), (x + 8.9, y + .4), (x + 8.2, y - .9)):
            self.rect(cx - .55, cy - .55, cx + .55, cy + .55, STONE)
            self.rect(cx - .55, cy - .55, cx + .55, cy - .25, STONE_LIT)

    def watchtower(self, x: float, y: float) -> None:
        for i in range(-8, 10, 2):                                                 # palisade
            self.rect(x + 6 + i * .9, y - 2.4, x + 6.5 + i * .9, y + .4, RICE_BANK)
        self.rect(x - 1.7, y - .2, x + 2.4, y + .8, NIGHT, 150)
        for post in (x - 1.6, x + 1.2):
            self.rect(post, y - 6, post + .5, y, RICE_BANK)
        self.rect(x - 2.4, y - 8.6, x + 2.4, y - 6, WALL)
        self.poly([(x - 3, y - 8.6), (x + 3, y - 8.6), (x + 1.6, y - 10.8), (x - 1.6, y - 10.8)], ROOF)
        self.poly([(x - 3, y - 8.6), (x - 1.6, y - 10.8), (x, y - 10.8), (x - 1, y - 8.6)], ROOF_LIT)

    def city(self, x: float, y: float) -> None:
        rng = random.Random(SEED + 7)
        self.rect(x - 24, y - .6, x + 22, y + .6, STONE)                         # main roads
        self.rect(x - .6, y - 14, x + .6, y + 13, STONE)
        roofs = [ROOF, ROOF_DARK, ROOF_LIT, WALL_DARK, hexc('#555d5e'), hexc('#6b5c58')]
        blocks = []
        for gy in range(-13, 14, 3):
            for gx in range(-23, 22, 3):
                if abs(gx) < 2 or abs(gy) < 2 or math.hypot(gx * .85, gy * 1.25) > 22 or rng.random() < .12:
                    continue
                blocks.append((y + gy + rng.uniform(-.3, .3), x + gx + rng.uniform(-.3, .3)))
        for by, bx in sorted(blocks):
            w, h = rng.uniform(1.8, 2.6), rng.uniform(1.4, 2.4)
            self.rect(bx - w / 2 + .5, by - h / 2 + .4, bx + w / 2 + .9, by + h / 2 + .8, NIGHT, 150)
            self.rect(bx - w / 2, by - h / 2, bx + w / 2, by + h / 2, rng.choice(roofs))
            self.rect(bx - w / 2, by - h / 2, bx + w / 2, by - h / 2 + .45, ROOF_LIT if rng.random() < .5 else hexc('#a59a83'))
            self.rect(bx - w / 2, by - h / 2, bx - w / 2 + .4, by + h / 2, STONE_LIT)
        for tx, ty in ((x - 20, y - 6), (x + 15, y + 9), (x - 9, y + 11), (x + 8, y - 12)):
            self.tree(tx, ty, 1.6)

    def tower(self, x: float, y: float) -> None:
        self.poly([(x + 3, y + 1), (x + 18, y + 4), (x + 18, y + 7), (x + 3, y + 3.2)], NIGHT, 130)  # long shadow east
        self.rect(x - 3, y - 20, x + 3, y + 1, GLASS)
        self.rect(x - 3, y - 20, x - .6, y + 1, GLASS_LIT)                        # sunset on the west face
        self.rect(x + 1.6, y - 20, x + 3, y + 1, GLASS_DARK)
        for yy in range(-18, 0, 2):
            self.rect(x - 3, y + yy, x + 3, y + yy + .35, GLASS_DARK)
        self.rect(x - 2, y - 23, x + 2, y - 20, WALL_DARK)
        self.rect(x - .3, y - 26, x + .3, y - 23, WALL_DARK)
        self.ellipse(x, y - 26.3, .5, .5, hexc('#f58a8c'))

    def peak(self, x: float, y: float, w: float, h: float, lean: float = 0., hill: bool = False) -> None:
        """A painted peak with its base centred on (x, y): sunset-lit west face, violet shadow to the east."""
        if hill:
            self.ellipse(x + 1.5, y, w * .55, h * .5, NIGHT, 80)
            self.draw.chord([*self.p(x - w / 2, y - h), *self.p(x + w / 2, y + h)], 180, 360, fill=self.fill(HILL))
            self.draw.chord([*self.p(x - w / 2, y - h), *self.p(x + w * .1, y + h)], 180, 300, fill=self.fill(HILL_LIT))
            self.draw.chord([*self.p(x, y - h * .8), *self.p(x + w / 2, y + h * .8)], 270, 360, fill=self.fill(HILL_SHADE))
            return
        top = (x + lean, y - h)
        # A zig-zag ridge from the summit down to the foot splits the lit and shaded faces.
        ridge = [top]
        for k in range(1, 5):
            t = k / 4
            ridge.append((top[0] + w * .14 * t + (.5 if k % 2 else -.5) * w * .05, top[1] + h * t))
        self.poly([(x - w / 2 + 1.5, y + .4), (x + w / 2 + 4, y + .4), (x + w / 2 + 1.5, y - h * .3)], NIGHT, 100)  # cast shadow
        self.poly([*ridge, (x + w / 2, y)], PEAK_SHADE)
        self.poly([*ridge[:3], (x + w * .3, y - h * .25), (x + w / 2, y)], PEAK_DEEP)
        self.poly([(x - w / 2, y), top, *ridge[1:]], PEAK_LIT)
        self.poly([(x - w / 2, y), top, (top[0] - w * .06, top[1] + h * .45), (x - w * .3, y)], PEAK_MID)
        self.line([(x - w / 2, y), (top[0] - w * .2, top[1] + h * .45), top], PEAK_RIM, .5)
        self.poly([top, (top[0] - w * .1, top[1] + h * .22), (top[0] + w * .03, top[1] + h * .16)], PEAK_GLOW)
        for k in (.35, .7):  # gullies on the lit face
            self.line([(top[0] - w * .06 * k, top[1] + h * .3), (x - w * .45 * k, y - h * .05)], PEAK_SHADE, .3)

    def volcano(self, x: float, y: float) -> None:
        w, h = 44, 23
        self.poly([(x - w / 2 + 2, y + .4), (x + w / 2 + 5, y + .4), (x + w / 2 + 2, y - 5)], NIGHT, 90)
        rim_l, rim_r = (x - 4.5, y - h), (x + 4.5, y - h)
        self.poly([(x - w / 2, y), rim_l, rim_r, (x + w / 2, y)], PEAK_MID)
        self.poly([rim_r, (x + w / 2, y), (x + 3, y)], PEAK_SHADE)
        self.poly([rim_r, (x + w / 2, y), (x + 12, y - 6), (x + 6, y - h + 3)], PEAK_DEEP)
        self.poly([(x - w / 2, y), rim_l, (x - 1, y - h), (x - 4, y)], PEAK_LIT)
        self.line([(x - w / 2, y), (x - 13, y - 10), rim_l], PEAK_RIM, .5)
        self.poly([rim_l, (x - 7, y - h + 5), (x - 3.5, y - h + 3)], PEAK_GLOW)
        for dx in (-9, -2, 6, 12):  # lava-worn gullies
            self.line([(x + dx * .25, y - h + 1), (x + dx, y - 2)], PEAK_RIDGE, .4)
        self.ellipse(x, y - h, 4.6, 1.3, CRATER)
        self.ellipse(x - .8, y - h - .3, 2.6, .6, hexc('#5b2f29'))

    def smoke(self, x: float, y: float) -> None:
        for i, (dx, dy, r) in enumerate(((0, -2, 1.6), (1.2, -5, 2), (2.8, -8, 2.4), (5, -11, 2.6), (7.6, -13.5, 2.2))):
            self.ellipse(x + dx, y + dy, r, r * .8, hexc('#946f81') if i % 2 else hexc('#a59a83'), 170)



def meander(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
    path = []
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        steps = max(4, int(math.hypot(x1 - x0, y1 - y0)))
        for i in range(steps):
            t = i / steps
            path.append((x0 + (x1 - x0) * t + math.sin(t * math.pi * 2 + x0) * .9, y0 + (y1 - y0) * t))
    path.append(points[-1])
    return path


def overlay() -> Image.Image:
    o = Overlay()
    main_river = [(209, 32), (216, 48), (224, 64), (228, 80), (226, 96), (232, 110), (240, 126), (238, 144), (246, 164), (250, 182)]
    o.river(main_river, 2.2)
    o.river([(172, 80), (150, 88), (134, 98), (126, 108), (112, 132), (104, 152), (100, 176)], 1.6)
    o.river([(122, 60), (114, 44), (118, 32), (110, 14)], 1.3)

    rng = random.Random(SEED + 3)
    keep_clear = [(LANDMARKS['karaton'], 21), (LANDMARKS['alun-alun'], 11), (LANDMARKS['city'], 25), (LANDMARKS['gate'], 8),
                  (LANDMARKS['watchtower'], 9), (LANDMARKS['tower'], 8), (LANDMARKS['volcano'], 24), (LANDMARKS['gudang'], 11)]

    def clear(x: float, y: float) -> bool:
        return land_margin(x, y) > 2.5 and all(math.hypot(x - lx, y - ly) > r for (lx, ly), r in keep_clear) \
            and terrace_colour(x, y) is None

    trees: list[tuple[float, float, float]] = []

    def plant(x: float, y: float, size: float, gap: float) -> None:
        if clear(x, y) and all(abs(x - tx) + abs(y - ty) > gap for tx, ty, _ in trees):
            trees.append((x, y, size))
    fx, fy = LANDMARKS['forest']
    for _ in range(2600):
        x, y = fx + rng.uniform(-36, 36), fy + rng.uniform(-27, 28)
        if in_forest(x, y) < 1:
            plant(x, y, rng.uniform(1.6, 2.4), 2.2)
    for _ in range(900):
        x, y = rng.uniform(20, UW - 4), rng.uniform(26, UH - 18)
        if fbm(x * .8 + 40, y * .8) < .4 and elevation(x, y) < .45:
            plant(x, y, rng.uniform(1.2, 1.8), 3)
    for x, y in meander(main_river)[::6]:  # a line of trees along the west bank
        plant(x - rng.uniform(3, 4.5), y, 1.4, 2.5)

    houses = [(150, 104), (154, 107), (147, 109), (60, 98), (64, 101), (250, 140), (254, 143), (271, 110), (276, 112),
              (170, 146), (175, 149), (291, 84), (296, 86), (118, 150), (122, 152), (40, 96)]
    items: list[tuple[float, str, tuple[float, ...]]] = [(y, 'tree', (x, y, s)) for x, y, s in trees]
    items += [(y, 'house', (x, y)) for x, y in houses if land_margin(x, y) > 3]
    items += [(y, 'peak', args) for args in peaks(rng) for y in (args[1],)]
    vx, vy = LANDMARKS['volcano']
    items.append((vy + 4, 'volcano', (vx, vy + 4)))
    for _, kind, args in sorted(items, key=lambda item: item[0]):
        if kind == 'tree':
            o.tree(*args)
        elif kind == 'house':
            o.house(*args)
        elif kind == 'peak':
            o.peak(*args[:4], lean=args[4], hill=bool(args[5]))
        else:
            o.volcano(*args)

    o.alun_alun(*LANDMARKS['alun-alun'])
    o.karaton(*LANDMARKS['karaton'])
    o.gate(*LANDMARKS['gate'])
    o.watchtower(*LANDMARKS['watchtower'])
    o.city(*LANDMARKS['city'])
    o.tower(*LANDMARKS['tower'])
    o.gudang(*LANDMARKS['gudang'])
    o.smoke(vx, vy - 19)
    return o.img.resize((W, H), Image.Resampling.LANCZOS)


def peaks(rng: random.Random) -> list[tuple[float, float, float, float, float, int]]:
    """(x, base y, width, height, lean, hill): overlapping peaks forming the ring round the basin, the eastern range and northern hills."""
    cx, cy = LANDMARKS['city']
    out = []

    def add(x: float, y: float, w: float, h: float) -> None:
        if land_margin(x, y) > 3:
            out.append((x, y, w, h, rng.uniform(-1.5, 1.5), 0))
    for i in range(44):
        angle = i / 44 * math.tau + rng.uniform(-.03, .03)
        if .05 < angle < .8 or 2.8 < angle < 3.5 or 4.15 < angle < 5.15:  # river and road gaps; the volcano stands north
            continue
        r = 46 + rng.uniform(-3, 3)
        add(cx + math.cos(angle) * r / .9, cy + math.sin(angle) * r + 5, rng.uniform(15, 22), rng.uniform(10, 16))
        if rng.random() < .5:  # a lower foothill in front
            add(cx + math.cos(angle) * (r + 6) / .9, cy + math.sin(angle) * (r + 6) + 7, rng.uniform(10, 14), rng.uniform(6, 9))
    for x in range(250, 322, 7):
        add(x, 60 + rng.uniform(-5, 3), rng.uniform(18, 26), rng.uniform(14, 20))
        add(x + 3, 70 + rng.uniform(-3, 4), rng.uniform(13, 18), rng.uniform(8, 12))
    for x in range(28, 112, 10):
        y = 40 + rng.uniform(-3, 3)
        if land_margin(x, y) > 2:
            out.append((x, y, rng.uniform(14, 18), rng.uniform(5, 7), 0., 1))
    return out


def arena_palette() -> Image.Image:
    """The arena layers' colours, most used first, as a 256-entry palette."""
    counts: dict[tuple[int, int, int], int] = {}
    for layer in ('sky', 'mountains', 'village', 'ground', 'foreground'):
        image = Image.open(ARENA / f'{layer}.png').convert('RGBA')
        for n, (r, g, b, a) in image.getcolors(1 << 20):
            if a > 200:
                counts[(r, g, b)] = counts.get((r, g, b), 0) + n
    colours = sorted(counts, key=lambda c: counts[c], reverse=True)[:256]
    flat = [v for c in colours for v in c]
    palette = Image.new('P', (1, 1))
    palette.putpalette(flat + flat[:3] * (256 - len(colours)))
    return palette


def texture(image: Image.Image) -> Image.Image:
    """A fixed per-pixel speckle over everything, so flat faces get the arena's painted grain after quantising."""
    px = image.load()
    for y in range(H):
        for x in range(W):
            k = .93 + .14 * (((x * 2654435761) ^ (y * 40503) ^ (x * y * 97)) % 1013) / 1013
            r, g, b = px[x, y]
            px[x, y] = (min(255, int(r * k)), min(255, int(g * k)), min(255, int(b * k)))
    return image


def main() -> None:
    image = terrain().convert('RGBA')
    image.alpha_composite(overlay())
    image = texture(image.convert('RGB'))
    image = image.quantize(palette=arena_palette(), dither=Image.Dither.NONE).convert('RGB')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    image.save(OUT, optimize=True)
    print(f'wrote {OUT.relative_to(ROOT)} {W}x{H}, {len(image.getcolors(1 << 16))} colours')


if __name__ == '__main__':
    main()
