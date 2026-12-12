"""Reconstruct the historical first Linmas recolour for comparison.

The face, hair, hands and boots stay exactly as drawn (and as approved for likeness).
Only the uniform changes: the camouflage becomes plain olive cloth, the beret badge
is removed, and the chest portrait gets a plain orange shoulder patch. The patch is a
generic shape, not an official emblem.

    python tools/recolor_linmas.py

Inputs:  references/kdm/archive/loreng-tni-v1/{selection-chest,motion,normal,special}.png
Outputs: references/kdm/archive/linmas-recolor-v1/. The current revised
uniform is packed directly from the working costume sheets by pack_fighters.py.
Pillow only; no numpy.
"""
from __future__ import annotations

import colorsys
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "references/kdm/archive/loreng-tni-v1"
TARGET = ROOT / "references/kdm/archive/linmas-recolor-v1"

# Olive shadow-to-highlight ramp for Linmas cloth.
OLIVE = [(28, 34, 18), (56, 66, 34), (88, 100, 54), (122, 134, 80), (160, 168, 110)]

# Sheet name -> (feature scale in source pixels, optional shoulder patch (centre x, top y, width)).
SHEETS = {
    "selection-chest": (21, (1150, 800, 66)),
    "motion": (7, None),
    "normal": (7, None),
    "special": (7, None),
}


# -----------------------------------------------------------------------------
# Small helpers
# -----------------------------------------------------------------------------

def odd(size: float) -> int:
    return max(3, int(size) | 1)


def hsv(r: int, g: int, b: int) -> tuple[float, float, float]:
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return h * 360, s, v


def ramp(t: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, t)) * (len(OLIVE) - 1)
    i = min(int(t), len(OLIVE) - 2)
    f = t - i
    a, b = OLIVE[i], OLIVE[i + 1]
    return tuple(round(a[k] + (b[k] - a[k]) * f) for k in range(3))


class Grid:
    """Flat per-pixel masks with 4-neighbour flood fill and 8-neighbour components."""

    def __init__(self, width: int, height: int):
        self.w, self.h, self.n = width, height, width * height

    def neighbours4(self, i: int):
        x, w = i % self.w, self.w
        for j in (i - 1 if x else -1, i + 1 if x + 1 < w else -1, i - w, i + w):
            if 0 <= j < self.n:
                yield j

    def neighbours8(self, i: int):
        yield from self.neighbours4(i)
        x, w = i % self.w, self.w
        for j in ((i - w - 1, i + w - 1) if x else ()) + ((i - w + 1, i + w + 1) if x + 1 < w else ()):
            if 0 <= j < self.n:
                yield j

    def on_border(self, i: int) -> bool:
        x, y = i % self.w, i // self.w
        return x in (0, self.w - 1) or y in (0, self.h - 1)

    def flood_from_border(self, passable: bytearray) -> bytearray:
        """Pixels reachable from the image border through passable pixels."""
        reached = bytearray(self.n)
        queue = deque(i for i in range(self.n) if passable[i] and self.on_border(i))
        for i in queue:
            reached[i] = 1
        while queue:
            i = queue.popleft()
            for j in self.neighbours4(i):
                if passable[j] and not reached[j]:
                    reached[j] = 1
                    queue.append(j)
        return reached

    def components(self, mask: bytearray):
        seen = bytearray(self.n)
        for start in range(self.n):
            if not mask[start] or seen[start]:
                continue
            comp = [start]
            seen[start] = 1
            for i in comp:
                for j in self.neighbours8(i):
                    if mask[j] and not seen[j]:
                        seen[j] = 1
                        comp.append(j)
            yield comp

    def image(self, mask) -> Image.Image:
        return Image.frombytes("L", (self.w, self.h), bytes(255 if m else 0 for m in mask))

    def grow(self, mask, size: int) -> bytes:
        return self.image(mask).filter(ImageFilter.MaxFilter(odd(size))).tobytes()


# -----------------------------------------------------------------------------
# Classification
# -----------------------------------------------------------------------------

def is_skin(h: float, s: float, v: float) -> bool:
    return (h <= 28 or h >= 350) and ((s > .45 and v > .45) or (v > .85 and s > .25))


def is_camo_blob(h: float, s: float, v: float) -> bool:
    tan = 26 <= h <= 55 and .25 <= s <= .65 and .45 <= v <= .85
    brown = (h <= 40 or h >= 340) and s > .4 and .18 <= v <= .45
    return tan or brown


def is_green(h: float, s: float, v: float) -> bool:
    return 45 <= h <= 170 and s > .2 and .15 <= v <= .6


def is_badge_gold(h: float, s: float, v: float) -> bool:
    return 29 <= h <= 48 and s >= .58 and v >= .45


# -----------------------------------------------------------------------------
# Conversion
# -----------------------------------------------------------------------------

def convert(source: Path, target: Path, scale: int, patch: tuple[int, int, int] | None) -> None:
    image = Image.open(source).convert("RGBA")
    grid = Grid(*image.size)
    n = grid.n
    px = list(image.getdata())
    colour = [hsv(r, g, b) for r, g, b, _ in px]
    opaque = bytearray(1 if a >= 128 else 0 for *_, a in px)
    lum = bytearray(round(v * 255) for _, _, v in colour)
    skin = bytearray(1 if opaque[i] and is_skin(*colour[i]) else 0 for i in range(n))
    green = bytearray(1 if opaque[i] and not skin[i] and is_green(*colour[i]) else 0 for i in range(n))
    blob = bytearray(1 if opaque[i] and not skin[i] and is_camo_blob(*colour[i]) else 0 for i in range(n))

    # Skin-coloured specks inside the camouflage are highlights, not skin: real skin
    # (face, neck, hands) forms large connected regions.
    min_skin = int((scale * 1.3) ** 2)
    for comp in list(grid.components(skin)):
        if len(comp) < min_skin:
            for i in comp:
                skin[i] = 0
                blob[i] = 1
    near_skin = grid.grow(skin, scale * 1.3)
    touch_skin = grid.grow(skin, scale * .6)

    # Eyes, brows, teeth and moustache are enclosed by skin: not reachable from outside.
    outside_of_skin = grid.flood_from_border(bytearray(0 if skin[i] else 1 for i in range(n)))
    # The beret badge and camouflage blobs are enclosed by green cloth.
    outside_of_green = grid.flood_from_border(bytearray(0 if green[i] else 1 for i in range(n)))
    enclosed = bytearray(1 if opaque[i] and not green[i] and not skin[i] and not outside_of_green[i] else 0
                         for i in range(n))
    silhouette_outside = grid.flood_from_border(bytearray(0 if opaque[i] else 1 for i in range(n)))

    near_blob = grid.grow(blob, scale)
    near_green = grid.grow(green, scale)

    def candidate(i: int) -> bool:
        if not opaque[i] or skin[i] or not outside_of_skin[i]:
            return False
        _, s, v = colour[i]
        return bool(near_blob[i] or green[i] or (near_green[i] and v < .3 and s < .6))

    rough = grid.image([candidate(i) for i in range(n)])
    closed = rough.filter(ImageFilter.MaxFilter(odd(scale))).filter(ImageFilter.MinFilter(odd(scale))).tobytes()
    cloth = bytearray(1 if (closed[i] and opaque[i] and outside_of_skin[i] and not skin[i]) or enclosed[i] else 0
                      for i in range(n))

    badge = grid.grow([cloth[i] and is_badge_gold(*colour[i]) for i in range(n)], scale)
    seams = thin_dark_lines(grid, cloth, lum, opaque, badge, scale)

    lum_img = Image.frombytes("L", image.size, bytes(lum))
    cloth_img = grid.image(cloth)

    def masked_blur(radius: float) -> list[float]:
        num = Image.composite(lum_img, Image.new("L", image.size, 0), cloth_img).filter(ImageFilter.GaussianBlur(radius)).tobytes()
        den = cloth_img.filter(ImageFilter.GaussianBlur(radius)).tobytes()
        return [num[i] / den[i] * 255 if den[i] else lum[i] for i in range(n)]

    broad = masked_blur(scale * 2.5)       # removes camouflage blobs
    fine = masked_blur(max(1, scale / 7))  # keeps folds as detail

    out = []
    for i, original in enumerate(px):
        alpha = original[3]
        if not cloth[i]:
            out.append(original)
        elif (near_skin[i] and lum[i] < 77 or touch_skin[i] and not green[i]) and not enclosed[i]:
            out.append(original)  # hair, brows and shadows beside skin stay as drawn
        elif lum[i] < 45 and any(silhouette_outside[j] for j in grid.neighbours4(i)):
            out.append(OLIVE[0] + (alpha,))  # outer outline
        elif seams[i]:
            out.append(OLIVE[0] + (alpha,))
        else:
            detail = 0 if enclosed[i] or badge[i] else lum[i] - fine[i]
            if abs(detail) < 14:
                detail = 0
            out.append(ramp((broad[i] + .45 * detail - 22) / 100) + (alpha,))

    result = Image.new("RGBA", image.size)
    result.putdata(out)
    if patch:
        draw_shoulder_patch(result, *patch)
    result.save(target)


def thin_dark_lines(grid: Grid, cloth, lum, opaque, badge, scale: int) -> bytes:
    """Seams, pockets, buttons and collar are thin near-black lines; camouflage blobs are thick."""
    blackish = grid.image([opaque[i] and lum[i] < 34 for i in range(grid.n)])
    k = odd(scale // 3)
    thick = blackish.filter(ImageFilter.MinFilter(k)).filter(ImageFilter.MaxFilter(k)).tobytes()
    black = blackish.tobytes()
    thin = bytearray(1 if black[i] and not thick[i] and cloth[i] and not badge[i] else 0 for i in range(grid.n))
    for comp in list(grid.components(thin)):
        if len(comp) < max(10, scale * 5):
            for i in comp:
                thin[i] = 0
    lines = grid.image(thin)
    if scale > 14:  # the chest portrait is reduced ~7x; widen so stitching survives
        lines = lines.filter(ImageFilter.MaxFilter(3))
    return lines.tobytes()


def draw_shoulder_patch(image: Image.Image, cx: int, top: int, width: int) -> None:
    """A plain orange shield with a yellow band: generic, not an official emblem."""
    draw = ImageDraw.Draw(image)
    height = int(width * 1.15)
    x0 = cx - width // 2
    inset = max(3, width // 10)
    draw.polygon([(x0, top), (x0 + width, top), (x0 + width, top + height * .62), (cx, top + height),
                  (x0, top + height * .62)], fill=(24, 22, 14, 255))
    draw.polygon([(x0 + inset, top + inset), (x0 + width - inset, top + inset), (x0 + width - inset, top + height * .6),
                  (cx, top + height - inset * 1.6), (x0 + inset, top + height * .6)], fill=(226, 112, 34, 255))
    draw.rectangle([x0 + inset, top + inset, x0 + width - inset, top + inset + max(2, width // 6)], fill=(244, 196, 64, 255))


def main() -> None:
    if not SOURCE.is_dir():
        raise SystemExit(f"Missing archived Loreng sheets in {SOURCE}")
    TARGET.mkdir(parents=True, exist_ok=True)
    for name, (scale, patch) in SHEETS.items():
        convert(SOURCE / f"{name}.png", TARGET / f"{name}.png", scale, patch)
        print("wrote", (TARGET / f"{name}.png").relative_to(ROOT))


if __name__ == "__main__":
    main()
