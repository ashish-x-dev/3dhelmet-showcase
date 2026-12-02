"""Trim, centre and compress the studio renders into site product images.

Usage: python3 -I scripts/process_products.py <render-dir> public/assets/products
Writes <name>.webp (800×800, transparent) for every <name>.png.
"""
import glob
import os
import sys

from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
SIZE, PAD = 800, 0.08

for f in sorted(glob.glob(os.path.join(SRC, "*.png"))):
    im = Image.open(f).convert("RGBA")
    # bbox of anything not (almost) fully transparent, so the soft shadow counts
    alpha = im.getchannel("A").point(lambda a: 255 if a > 10 else 0)
    box = alpha.getbbox()
    if box:
        im = im.crop(box)
    side = int(max(im.size) * (1 + PAD * 2))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    canvas = canvas.resize((SIZE, SIZE), Image.LANCZOS)
    name = os.path.splitext(os.path.basename(f))[0]
    canvas.save(os.path.join(OUT, f"{name}.webp"), "WEBP", quality=88, method=6)
    print(name)
