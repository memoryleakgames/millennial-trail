"""Home-screen icons: the packed hatchback (art/car-hatch.webp) on a sunny square with a black frame.
Run from the repo root after tools/art.py: python tools/icons.py"""
from PIL import Image, ImageDraw
import os
car = Image.open("art/car-hatch.webp").convert("RGBA")
wheel = Image.open("art/wheel.webp").convert("RGBA")
WHEELS = [[0.18, 0.925, 0.148], [0.803, 0.925, 0.148]]  # same as tools/art.py
os.makedirs("icons", exist_ok=True)
for size in (32, 180, 192, 512):
    im = Image.new("RGBA", (size, size), "#FFC845")
    d = ImageDraw.Draw(im)
    d.rectangle([0, int(size * 0.72), size, size], fill="#6E6A64")
    w = int(size * 0.9); h = int(w * car.height / car.width)
    c = car.resize((w, h), Image.LANCZOS)
    x0, y0 = (size - w) // 2, int(size * 0.80) - h
    im.alpha_composite(c, (x0, y0))
    for fx, fy, fr in WHEELS:
        r = max(1, int(fr * w / 2)); wi = wheel.resize((2 * r, 2 * r), Image.LANCZOS)
        im.alpha_composite(wi, (int(x0 + fx * w) - r, int(y0 + fy * h) - r))
    b = max(1, size // 40)
    d.rectangle([0, 0, size - 1, size - 1], outline="#000", width=b)
    im.convert("RGB").save("icons/icon-%d.png" % size, optimize=True)
print("icons done")
