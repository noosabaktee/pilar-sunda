"""Projectile sprites for the drawn Adventure costumes (no external image tool).

Each sheet is four 44x26 frames, drawn pixel by pixel at game resolution and pointing right; the arena
mirrors it for shots that travel left. It is saved as <costume folder>/projectile.png, which the arena
loads for that costume instead of the fighter's shared bolt.

    python tools/draw_story_fx.py
"""
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from draw_story_cast import ramp, rgb  # noqa: E402  (same colour ramps as the costumes)

ROOT = Path(__file__).resolve().parents[1]
W, H, FRAMES = 44, 26, 4


def outlined(layer, colour):
    """Put a one-pixel outline of `colour` around everything opaque in `layer`."""
    alpha = layer.getchannel("A").point(lambda a: 255 if a >= 128 else 0)
    ring = alpha.filter(ImageFilter.MaxFilter(3))
    out = Image.new("RGBA", layer.size, colour + (0,))
    out.putalpha(ring)
    out.alpha_composite(layer)
    return out


def streaks(d, frame, colour, y_rows, x_end):
    """Speed lines trailing behind the shot; they slide one step a frame."""
    for i, y in enumerate(y_rows):
        start = (frame * 3 + i * 5) % 9
        d.line([(start, y), (x_end - (i % 2) * 4, y)], fill=colour + (255,))


def arrow(frame):
    """Pemanah Kala: a bronze-tipped arrow with green fletching and violet Kala speed lines."""
    wood, bronze, leaf, haze = ramp("#8a5a30"), ramp("#c08a3a"), ramp("#4a6e32"), ramp("#6a4a8a")
    body = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(body)
    d.line([(9, 12), (33, 12)], fill=wood[4] + (255,))          # shaft, lit edge on top
    d.line([(9, 13), (33, 13)], fill=wood[2] + (255,))
    d.polygon([(33, 9), (41, 12), (41, 13), (33, 16)], fill=bronze[3] + (255,))  # head
    d.line([(34, 10), (40, 12)], fill=bronze[5] + (255,))
    d.line([(34, 15), (40, 13)], fill=bronze[2] + (255,))
    flap = 1 if frame % 2 else 0                                   # fletching flutters
    d.polygon([(6, 8 - flap), (13, 12), (9, 12)], fill=leaf[3] + (255,))
    d.polygon([(6, 17 + flap), (13, 13), (9, 13)], fill=leaf[2] + (255,))
    d.line([(7, 9 - flap), (11, 11)], fill=leaf[4] + (255,))
    body = outlined(body, wood[0])

    sheet = Image.new("RGBA", (W, H))
    d2 = ImageDraw.Draw(sheet)
    streaks(d2, frame, haze[4], [7, 18, 10, 15], 7)
    sheet.alpha_composite(body)
    return sheet


def notification(frame):
    """Admin Judol: a pop-up 'win' notification card with a red badge, flung like a shuriken."""
    card, head, coin, badge = ramp("#eeeae4"), ramp("#9a46d6"), ramp("#f6c844"), ramp("#e8344c")
    bob = (0, -1, 0, 1)[frame]
    x0, y0 = 9, 4 + bob
    body = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(body)
    d.rounded_rectangle([x0, y0, x0 + 27, y0 + 17], 3, fill=card[3] + (255,))
    d.rounded_rectangle([x0, y0, x0 + 27, y0 + 5], 3, fill=head[3] + (255,))
    d.rectangle([x0, y0 + 3, x0 + 27, y0 + 5], fill=head[3] + (255,))
    d.line([(x0 + 2, y0 + 1), (x0 + 24, y0 + 1)], fill=head[4] + (255,))
    d.line([(x0 + 1, y0 + 16), (x0 + 26, y0 + 16)], fill=card[2] + (255,))   # shaded lower lip
    d.ellipse([x0 + 3, y0 + 8, x0 + 9, y0 + 14], fill=coin[3] + (255,))      # coin icon
    d.point([(x0 + 5, y0 + 9), (x0 + 4, y0 + 10)], fill=coin[5] + (255,))
    d.line([(x0 + 6, y0 + 10), (x0 + 6, y0 + 12)], fill=coin[1] + (255,))
    d.line([(x0 + 12, y0 + 9), (x0 + 24, y0 + 9)], fill=card[1] + (255,))     # text lines
    d.line([(x0 + 12, y0 + 12), (x0 + 20, y0 + 12)], fill=card[2] + (255,))
    r = 4 if frame in (1, 2) else 3                                          # badge pulses
    cx, cy = x0 + 27, y0
    d.ellipse([cx - r, cy - r + 1, cx + r, cy + r + 1], fill=badge[3] + (255,))
    d.line([(cx, cy - 1), (cx, cy + 1)], fill=(255, 250, 240, 255))
    d.point((cx, cy + 3), fill=(255, 250, 240, 255))
    body = outlined(body, head[0])

    sheet = Image.new("RGBA", (W, H))
    d2 = ImageDraw.Draw(sheet)
    streaks(d2, frame, head[4], [6, 20, 10, 16], 8)
    sparkle = coin[5] + (255,)
    sx, sy = ((40, 20), (41, 4), (38, 22), (42, 6))[frame]
    d2.line([(sx - 1, sy), (sx + 1, sy)], fill=sparkle)
    d2.line([(sx, sy - 1), (sx, sy + 1)], fill=sparkle)
    sheet.alpha_composite(body)
    return sheet


def bullet(frame):
    """Serdadu Kompeni: a brass rifle round with a hot tracer streak and a trailing puff of smoke."""
    brass, smoke, hot = ramp("#c8963a"), ramp("#a8a094"), ramp("#ffd27a")
    sheet = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(sheet)
    for k, (x, r) in enumerate(((5, 4), (11, 3), (16, 2))):  # smoke puffs drift and thin out
        jitter = (frame + k) % 2
        d.ellipse([x - r, 12 - r - jitter, x + r, 12 + r - jitter], fill=smoke[3 if k else 2] + (255,))
    d.line([(14, 12), (33, 12)], fill=hot[3] + (255,))
    d.line([(20, 13), (33, 13)], fill=hot[5] + (255,))
    body = Image.new("RGBA", (W, H))
    bd = ImageDraw.Draw(body)
    bd.rectangle([33, 11, 38, 14], fill=brass[3] + (255,))
    bd.line([(33, 11), (38, 11)], fill=brass[5] + (255,))
    bd.polygon([(38, 11), (41, 12), (41, 13), (38, 14)], fill=brass[4] + (255,))
    sheet.alpha_composite(outlined(body, brass[0]))
    return sheet


SHEETS = {
    ("zeus", "serdadu-kompeni"): bullet,
    ("zeus", "pemanah-kala"): arrow,
    ("zeus", "admin-judol"): notification,
}


def build():
    for (fighter, skin), draw in SHEETS.items():
        out = Image.new("RGBA", (W * FRAMES, H))
        for frame in range(FRAMES):
            out.alpha_composite(draw(frame), (frame * W, 0))
        alpha = out.getchannel("A").point(lambda a: 255 if a >= 96 else 0)  # binary alpha like the cels
        out.putalpha(alpha)
        path = ROOT / "public/assets/characters" / fighter / skin / "projectile.png"
        out.save(path, optimize=True)
        print(path.relative_to(ROOT))


if __name__ == "__main__":
    build()
