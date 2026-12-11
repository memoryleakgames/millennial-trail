# The album's thumbnails: every ending, then every city (summer), six across, in one picture.
# usage: python tools/thumbs.py   (from the repo root, after tools/art.py)
import os, re
from PIL import Image
d = open("js/data.js", encoding="utf-8").read()
ends = re.findall(r"^    (\w+): \{ name: ", d[d.index("MT.ENDINGS = {"):], re.M)
cities = re.findall(r"^    (\w+): \{", d[d.index("MT.CITIES = {"):d.index("// Roads between")], re.M)
assert len(ends) == 15 and len(cities) == 14, (ends, cities)
keys = ["end-" + e for e in ends] + ["street-" + c + "-summer" for c in cities]
o = Image.new("RGB", (6 * 240, 5 * 135))
for i, k in enumerate(keys): o.paste(Image.open("art/" + k + ".webp").resize((240, 135), Image.LANCZOS), (i % 6 * 240, i // 6 * 135))
os.makedirs("images", exist_ok=True)
o.save("images/thumbs.webp", "WEBP", quality=80, method=6)
