"""Paint the Adventure world map (public/assets/ui/adventure-map.png).

An original, deterministic pixel-art map of the fictional Tatar Pasundan used by
the Lima Pilar story: coasts, a ring of mountains around the city basin, the
Gunung Batu Rengat volcano, Leuweung Sagara, rice terraces, rivers, the
Karaton Pakuan Pasir compound and Kota Kembang Anyar. No reference images are
used. Node markers and labels are drawn by the page, at the percentage
positions stored in content/adventure.json, so the landmarks below must stay
in step with those positions (see LANDMARKS).

    python tools/generate_adventure_map.py
    python tools/build_manifest.py
"""
from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/assets/ui/adventure-map.png'
W, H = 320, 180
SEED = 1946

# Landmark centres in map pixels. content/adventure.json places nodes at these
# spots as percentages (x / 3.2, y / 1.8).
LANDMARKS = {
    'karaton': (86, 66),        # babak1-1, 27% 37%
    'gate': (115, 86),          # babak1-2, 36% 48%
    'forest': (80, 120),        # babak1-3, 25% 67%
    'watchtower': (38, 122),    # babak1-4, 12% 68%
    'alun-alun': (54, 72),      # babak1-5, 17% 39% (marker just above)
    'city': (194, 98),          # prolog-1 56% 62%, prolog-2 61% 45%
    'tower': (215, 84),
    'volcano': (205, 40),
}

OUTLINE = (30, 26, 22)
SEA_DEEP, SEA, SEA_SHALLOW, SEA_EDGE, FOAM = (24, 46, 74), (31, 62, 96), (41, 88, 124), (66, 128, 160), (168, 214, 222)
SAND, SAND_DARK = (217, 196, 138), (188, 164, 108)
GRASS = [(68, 110, 52), (84, 128, 60), (102, 146, 70), (122, 162, 82)]
FOREST_FLOOR = [(44, 82, 44), (54, 94, 48)]
HIGHLAND = [(112, 128, 74), (126, 136, 82)]
ROCK_LIGHT, ROCK, ROCK_DARK = (166, 146, 116), (124, 106, 84), (88, 74, 60)
TREE_DARK, TREE, TREE_LIGHT, TRUNK = (27, 60, 36), (40, 86, 46), (62, 112, 58), (86, 60, 38)
RICE_A, RICE_B, RICE_WATER = (168, 196, 96), (140, 174, 78), (122, 170, 168)
RIVER, RIVER_LIGHT = (58, 122, 170), (112, 176, 210)
ROOF, ROOF_LIGHT, WALL, STONE = (150, 70, 44), (186, 98, 58), (226, 208, 166), (140, 132, 116)
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def value_noise(cell: int, seed: int):
    rng = random.Random(seed)
    gw, gh = W // cell + 3, H // cell + 3
    grid = [[rng.random() for _ in range(gw)] for _ in range(gh)]

    def sample(x: float, y: float) -> float:
        gx, gy = x / cell, y / cell
        ix, iy = int(gx), int(gy)
        fx, fy = gx - ix, gy - iy
        sx, sy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        ix, iy = ix % (gw - 1), iy % (gh - 1)  # wraps, so scaled lookups stay inside the grid
        a, b, c, d = grid[iy][ix], grid[iy][ix + 1], grid[iy + 1][ix], grid[iy + 1][ix + 1]
        top, bottom = a + (b - a) * sx, c + (d - c) * sx
        return top + (bottom - top) * sy
    return sample


NOISE = [value_noise(44, SEED), value_noise(17, SEED + 1), value_noise(6, SEED + 2)]


def noise(x: float, y: float) -> float:
    return .55 * NOISE[0](x, y) + .3 * NOISE[1](x, y) + .15 * NOISE[2](x, y)


def is_land(x: int, y: int) -> bool:
    wobble = (noise(x, y) - .5) * 16
    north = 20 + 8 * math.sin(x / 37) + 5 * math.sin(x / 13 + 1)
    south = 160 + 7 * math.sin(x / 29 + 2) + 4 * math.sin(x / 11)
    west = 18 + 7 * math.sin(y / 17) + 3 * math.sin(y / 7 + 2)
    return y > north + wobble and y < south + wobble and x > west + wobble * .6


def dither(x: int, y: int, value: float, palette: list[tuple[int, int, int]]):
    """Ordered dithering between palette steps for value in 0..1."""
    scaled = max(0., min(.999, value)) * (len(palette) - 1)
    low = int(scaled)
    high = min(low + 1, len(palette) - 1)
    return palette[high] if scaled - low > (BAYER[y % 4][x % 4] + .5) / 16 else palette[low]


class Canvas:
    def __init__(self) -> None:
        self.img = Image.new('RGB', (W, H))
        self.px = self.img.load()
        self.land = [[is_land(x, y) for x in range(W)] for y in range(H)]

    def put(self, x: int, y: int, color) -> None:
        if 0 <= x < W and 0 <= y < H:
            self.px[x, y] = color

    def rect(self, x0: int, y0: int, x1: int, y1: int, color) -> None:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.put(x, y, color)

    def outline_rect(self, x0: int, y0: int, x1: int, y1: int, fill, edge=OUTLINE) -> None:
        self.rect(x0, y0, x1, y1, edge)
        self.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, fill)


def coast_distance(c: Canvas) -> list[list[int]]:
    """Chebyshev distance (capped) from each sea pixel to the nearest land."""
    far = 9
    dist = [[0 if c.land[y][x] else far for x in range(W)] for y in range(H)]
    for _ in range(far):
        changed = False
        for y in range(H):
            for x in range(W):
                if dist[y][x] == 0:
                    continue
                best = dist[y][x]
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H and dist[ny][nx] + 1 < best:
                        best = dist[ny][nx] + 1
                if best < dist[y][x]:
                    dist[y][x] = best
                    changed = True
        if not changed:
            break
    return dist


def in_forest(x: float, y: float) -> bool:
    fx, fy = LANDMARKS['forest']
    return math.hypot((x - fx) / 34, (y - fy) / 25) + (noise(x, y) - .5) * .5 < 1


def paint_ground(c: Canvas) -> None:
    dist = coast_distance(c)
    cx, cy = LANDMARKS['city']
    for y in range(H):
        for x in range(W):
            if not c.land[y][x]:
                d = dist[y][x]
                color = FOAM if d == 1 and noise(x * 3, y * 3) > .62 else SEA_EDGE if d <= 2 else SEA_SHALLOW if d <= 4 else SEA if d <= 7 else SEA_DEEP
                if d > 4 and (x * 7 + y * 13) % 53 == 0 and noise(x, y * 2) > .5:
                    color = SEA_EDGE
                c.put(x, y, color)
                continue
            near_sea = any(not c.land[ny][nx] for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if 0 <= nx < W and 0 <= ny < H)
            if near_sea:
                c.put(x, y, SAND if (x + y) % 3 else SAND_DARK)
                continue
            if in_forest(x, y):
                c.put(x, y, dither(x, y, noise(x * 2, y * 2), FOREST_FLOOR))
                continue
            ring = abs(math.hypot((x - cx) * .9, y - cy) - 44)
            height = noise(x, y) + max(0., .35 - ring / 40)
            c.put(x, y, dither(x, y, height - .05, HIGHLAND) if height > .8 else dither(x, y, height * 1.6 - .38, GRASS))


def mountain(c: Canvas, x: int, y: int, size: int) -> None:
    """A shaded peak with its base centred on (x, y)."""
    for row in range(size):
        half = row * .95
        yy = y - size + 1 + row
        for xx in range(round(x - half), round(x + half) + 1):
            edge = abs(xx - x) >= half - .6 or row == size - 1
            ridge = xx == x + (row // 3) % 2 - 1 and 1 < row < size - 2
            c.put(xx, yy, OUTLINE if edge else ROCK_DARK if ridge else ROCK_LIGHT if xx < x else ROCK if xx <= x + half * .4 else ROCK_DARK)


def volcano(c: Canvas, x: int, y: int) -> None:
    height = 17
    for row in range(height):
        half = 3 + row * 1.1
        yy = y - height + 1 + row
        for xx in range(int(x - half), int(x + half) + 1):
            edge = abs(xx - x) >= half - .9 or row == height - 1
            shade = ROCK_LIGHT if xx < x - half * .35 else ROCK if xx < x + half * .3 else ROCK_DARK
            c.put(xx, yy, OUTLINE if edge or row == 0 else shade)
    c.rect(x - 3, y - height + 1, x + 3, y - height + 2, (58, 44, 40))
    for i, (dx, dy) in enumerate(((0, -2), (1, -4), (0, -6), (2, -8), (1, -10), (3, -12))):
        c.put(x + dx, y - height + dy, (196, 190, 182) if i % 2 else (160, 154, 150))


TREE_KINDS = [(TREE_DARK, TREE, TREE_LIGHT), ((34, 70, 38), (58, 102, 48), (92, 136, 64)), ((30, 64, 44), (46, 94, 60), (76, 128, 82))]


def tree(c: Canvas, x: int, y: int) -> None:
    dark, mid, light = TREE_KINDS[(x * 7 + y * 3) % len(TREE_KINDS)]
    c.put(x, y, TRUNK)
    c.put(x + 1, y, TREE_DARK)  # shadow
    for dx, dy, color in ((-1, -1, mid), (0, -1, mid), (1, -1, dark), (-1, -2, light), (0, -2, mid),
                          (1, -2, dark), (0, -3, light)):
        c.put(x + dx, y + dy, color)


def house(c: Canvas, x: int, y: int, roof=ROOF) -> None:
    c.rect(x - 2, y - 2, x + 2, y, WALL)
    c.put(x, y, OUTLINE)
    for dx in range(-3, 4):
        c.put(x + dx, y - 3, roof)
    for dx in range(-2, 3):
        c.put(x + dx, y - 4, ROOF_LIGHT if dx < 0 else roof)
    c.put(x, y - 5, OUTLINE)


def karaton(c: Canvas, x: int, y: int) -> None:
    """Palace hall with an upswept two-tier roof inside a walled compound."""
    c.outline_rect(x - 16, y - 12, x + 16, y + 10, (124, 164, 84), (176, 150, 104))
    c.rect(x - 9, y + 2, x + 9, y + 4, STONE)
    c.rect(x - 7, y - 3, x + 7, y + 1, WALL)
    for px in (x - 6, x - 2, x + 2, x + 6):
        c.rect(px, y - 3, px, y + 1, (120, 72, 46))
    for row, half in enumerate((11, 10, 8)):
        c.rect(x - half, y - 4 - row, x + half, y - 4 - row, ROOF if row else ROOF_LIGHT)
    for row, half in enumerate((7, 6, 4, 2)):
        c.rect(x - half, y - 8 - row, x + half, y - 8 - row, ROOF_LIGHT if row % 2 else ROOF)
    for side in (-1, 1):  # julang ngapak tips
        c.put(x + side * 12, y - 5, OUTLINE)
        c.put(x + side * 8, y - 9, OUTLINE)
    c.put(x, y - 12, (232, 196, 92))
    c.rect(x - 1, y + 9, x + 1, y + 10, (124, 164, 84))  # opening in the wall


def alun_alun(c: Canvas, x: int, y: int) -> None:
    c.outline_rect(x - 8, y - 6, x + 8, y + 6, (138, 178, 92), (176, 150, 104))
    tree(c, x, y + 2)
    tree(c, x - 2, y + 1)
    tree(c, x + 2, y + 1)


def gate(c: Canvas, x: int, y: int) -> None:
    """Split gate (candi bentar): two stepped halves with a gap."""
    for side in (-1, 1):
        base = x + side * 3
        for row, half in enumerate((3, 2, 2, 1, 1, 0)):
            yy = y - row
            for dx in range(-half, half + 1):
                c.put(base + dx, yy, OUTLINE if abs(dx) == half or row == 5 else (180, 96, 64) if dx * side < 0 else (140, 70, 48))


def watchtower(c: Canvas, x: int, y: int) -> None:
    for px in (x - 2, x + 2):
        c.rect(px, y - 6, px, y, TRUNK)
    c.rect(x - 2, y - 3, x + 2, y - 3, TRUNK)
    c.outline_rect(x - 3, y - 9, x + 3, y - 6, (150, 110, 70))
    c.rect(x - 4, y - 10, x + 4, y - 10, ROOF)
    c.rect(x - 2, y - 11, x + 2, y - 11, ROOF_LIGHT)
    for i in range(-9, 10, 3):  # palisade along the border
        c.rect(x + i + 12, y - 3, x + i + 12, y, (120, 84, 52))


def city(c: Canvas, x: int, y: int) -> None:
    rng = random.Random(SEED + 7)
    road = (196, 178, 136)
    c.rect(x - 22, y, x + 20, y, road)
    c.rect(x, y - 12, x, y + 12, road)
    roofs = [(150, 70, 44), (98, 104, 118), (170, 96, 60), (120, 120, 130), (196, 112, 70)]
    walls = [(226, 208, 166), (200, 198, 190), (236, 226, 204), (176, 182, 190)]
    for gy in range(-12, 13, 5):
        for gx in range(-21, 20, 5):
            if gx in (-1, 0, 1) or abs(gy) <= 1 or math.hypot(gx * .8, gy * 1.2) > 22 or rng.random() < .15:
                continue
            bx, by = x + gx, y + gy
            h = 2 + rng.randrange(2)
            c.rect(bx - 2, by - h, bx + 1, by, rng.choice(walls))
            c.rect(bx - 2, by - h - 1, bx + 1, by - h - 1, rng.choice(roofs))
            c.put(bx + 1, by, OUTLINE)


def tower(c: Canvas, x: int, y: int) -> None:
    glass, light, dark = (86, 150, 190), (168, 216, 236), (52, 96, 132)
    c.outline_rect(x - 3, y - 18, x + 3, y, glass)
    for yy in range(y - 16, y - 1, 3):
        c.rect(x - 2, yy, x - 1, yy, light)
        c.rect(x + 1, yy, x + 2, yy, dark)
    c.rect(x - 1, y - 21, x + 1, y - 19, OUTLINE)
    c.put(x, y - 23, OUTLINE)
    c.put(x, y - 22, (232, 90, 70))


def river(c: Canvas, points: list[tuple[int, int]], width: int = 2) -> None:
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        steps = max(abs(x1 - x0), abs(y1 - y0)) * 2
        for i in range(steps + 1):
            t = i / steps
            x = round(x0 + (x1 - x0) * t + math.sin(t * 6 + x0) * .8)
            y = round(y0 + (y1 - y0) * t)
            for dx in range(width):
                if c.land[min(H - 1, max(0, y))][min(W - 1, max(0, x + dx))]:
                    c.put(x + dx, y, RIVER_LIGHT if (x + y) % 7 == 0 else RIVER)


def terraces(c: Canvas, x0: int, y0: int, x1: int, y1: int) -> None:
    for y in range(y0, y1):
        for x in range(x0, x1):
            if not c.land[y][x] or math.hypot((x - (x0 + x1) / 2) / ((x1 - x0) / 2), (y - (y0 + y1) / 2) / ((y1 - y0) / 2)) > 1:
                continue
            band = (y + 2 * math.sin(x / 7)) % 4
            c.put(x, y, RICE_WATER if band < .8 and x % 5 else RICE_A if band < 2.4 else RICE_B)


def main() -> None:
    c = Canvas()
    paint_ground(c)
    terraces(c, 110, 50, 160, 74)
    terraces(c, 98, 34, 136, 50)
    terraces(c, 140, 112, 176, 130)
    river(c, [(209, 30), (216, 48), (224, 64), (228, 80), (226, 96), (232, 110), (240, 126), (238, 144), (246, 164), (250, 180)], 3)
    river(c, [(170, 80), (150, 88), (134, 98), (126, 108), (108, 140), (100, 170)])
    river(c, [(120, 58), (114, 44), (118, 32), (110, 16)])

    rng = random.Random(SEED + 3)
    fx, fy = LANDMARKS['forest']
    trees: list[tuple[int, int]] = []

    def plant(x: int, y: int, gap: float) -> None:
        if all(abs(x - tx) + abs(y - ty) > gap for tx, ty in trees):
            trees.append((x, y))
    for _ in range(1400):
        x, y = round(fx + rng.uniform(-34, 34)), round(fy + rng.uniform(-24, 26))
        if in_forest(x, y):
            plant(x, y, 3)
    for _ in range(300):
        x, y = rng.randrange(20, W - 4), rng.randrange(24, H - 18)
        if noise(x * 1.7, y * 1.7) > .64:
            plant(x, y, 5)

    cx, cy = LANDMARKS['city']
    vx, vy = LANDMARKS['volcano']
    peaks = []
    for i in range(30):
        angle = i / 30 * math.tau
        if .05 < angle < .75 or 2.9 < angle < 3.4:  # gaps for the river (south-east) and the road west
            continue
        r = 46 + rng.uniform(-3, 4)
        peaks.append((round(cx + math.cos(angle) * r / .9), round(cy + math.sin(angle) * r), rng.choice((6, 7, 8, 9))))
    for x in range(250, 318, 9):  # eastern range
        peaks.append((x + rng.randrange(-2, 3), 62 + rng.randrange(-6, 7), rng.choice((7, 8, 10))))
    for x in range(30, 110, 11):  # northern hills above the karaton
        peaks.append((x, 36 + rng.randrange(-4, 3), rng.choice((5, 6))))

    keep_clear = [(LANDMARKS['karaton'], 22), (LANDMARKS['alun-alun'], 12), (LANDMARKS['city'], 26), (LANDMARKS['gate'], 7),
                  (LANDMARKS['watchtower'], 10), (LANDMARKS['tower'], 6), (LANDMARKS['volcano'], 18)]

    def clear(x: float, y: float) -> bool:
        return all(math.hypot(x - lx, y - ly) > r for (lx, ly), r in keep_clear) and c.land[int(y)][int(x)]

    # Draw back to front so lower sprites overlap higher ones.
    sprites = [(y, 'tree', x, 0) for x, y in trees if clear(x, y) and clear(x, y - 3)]
    sprites += [(y, 'mountain', x, s) for x, y, s in peaks if 0 <= y < H and 0 <= x < W and clear(x, y)]
    sprites.append((vy, 'volcano', vx, 0))
    for y, kind, x, size in sorted(sprites):
        if kind == 'tree':
            tree(c, x, y)
        elif kind == 'mountain':
            mountain(c, x, y, size)
        else:
            volcano(c, x, y)

    for hx, hy in ((150, 104), (154, 107), (147, 109), (60, 98), (64, 101), (250, 140), (254, 143), (270, 110), (274, 112), (170, 146), (174, 149)):
        if c.land[hy][hx]:
            house(c, hx, hy)
    alun_alun(c, *LANDMARKS['alun-alun'])
    karaton(c, *LANDMARKS['karaton'])
    gate(c, *LANDMARKS['gate'])
    watchtower(c, *LANDMARKS['watchtower'])
    city(c, *LANDMARKS['city'])
    tower(c, *LANDMARKS['tower'])

    OUT.parent.mkdir(parents=True, exist_ok=True)
    c.img.save(OUT, optimize=True)
    print(f'wrote {OUT.relative_to(ROOT)} {W}x{H}')


if __name__ == '__main__':
    main()
