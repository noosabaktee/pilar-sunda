"""Pack the Olympus painting into a stationary backdrop and marble floor."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
destination = root / "public/assets/stages/olympus"
destination.mkdir(parents=True, exist_ok=True)
with Image.open(root / "references/stages/olympus/sanctuary.png") as original:
    scene = original.convert("RGB").resize((640, 360), Image.Resampling.BOX)
    scene = scene.quantize(colors=144, dither=Image.Dither.NONE).convert("RGBA")
scene.save(destination / "sanctuary.png", optimize=True)
floor = Image.new("RGBA", scene.size)
floor.paste(scene.crop((0, 271, 640, 360)), (0, 271))
floor.save(destination / "marble.png", optimize=True)
