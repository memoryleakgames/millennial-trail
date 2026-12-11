# Turns raw Gemini images into game art and writes js/artlist.js.
# usage: python tools/art.py <raw folder>      (run from the repo root; the raw folder lives outside the repo)
# Scenes -> 1920x1080 WebP. Road layers -> made to tile (crossfaded seam), cropped to their strip.
# Sprites -> cropped to their alpha, scaled to a fixed size. Nothing is ever painted over by hand.
import sys, os, glob, json
import numpy as np
from PIL import Image

RAW = sys.argv[1]
OUT = "art"
os.makedirs(OUT, exist_ok=True)
meta = {}
# --only a,b,c : make just these pictures and keep the rest of the list as it is (a full build takes ten minutes).
ONLY = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else None
if ONLY:
    js = open(os.path.join("js", "artlist.js"), encoding="utf-8").read()
    meta = json.loads(js[js.index("MT.ART = ") + 9:].rstrip().rstrip(";"))

def name_of(f): return os.path.splitext(os.path.basename(f))[0]

def save(im, key, q=80, **extra):
    p = os.path.join(OUT, key + ".webp")
    im.save(p, "WEBP", quality=q, method=6)
    meta[key] = dict(src=p.replace("\\", "/"), w=im.width, h=im.height, **extra)

def crop_alpha(im, pad=6):
    a = np.array(im.split()[-1])
    ys, xs = np.where(a > 24)
    if not len(xs): return im
    return im.crop((max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + pad + 1), min(im.height, ys.max() + pad + 1)))

def seam(im, frac=0.08):
    """Make a layer tile left-to-right: crossfade a band of the right edge into the left edge."""
    a = np.array(im.convert("RGBA")).astype(np.float32)
    W = a.shape[1]; b = int(W * frac); L = W - b
    out = a[:, :L].copy()
    for i in range(b):
        t = i / b
        out[:, i] = a[:, L + i] * (1 - t) + a[:, i] * t
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), "RGBA")

def scene(f, key, q=78):
    im = Image.open(f).convert("RGB").resize((1920, 1080), Image.LANCZOS)
    save(im, key, q)

SPRITE_H = {"pup": 640, "pet": 360, "plant": 420, "mark": 460, "potted": 520}

def find_wheels(im):
    """Wheel centers and size in a side-view vehicle: the two widest runs of dark tire columns near the bottom.
    Returns [x, y, d] per wheel as fractions: center x of the width, center y of the height, diameter of the width."""
    a = np.array(im).astype(int); H, W = a.shape[:2]
    dark = (a[..., :3].mean(2) < 75) & (a[..., 3] > 200)
    reg = dark[int(H * 0.6):]; on = reg.sum(0) > reg.shape[0] * 0.25
    runs, st = [], None
    for x in range(W):
        if on[x] and st is None: st = x
        if (not on[x] or x == W - 1) and st is not None: runs.append((st, x)); st = None
    runs = sorted(sorted([r for r in runs if r[1] - r[0] > W * 0.05], key=lambda r: r[0] - r[1])[:2])
    out = []
    for x0, x1 in runs:
        r = (x1 - x0) / 2; ys = np.where(dark[:, x0:x1].any(1))[0]
        out.append([round((x0 + x1) / 2 / W, 4), round(float(ys.max() - r) / H, 4), round(2 * r / W, 4)])
    return out

def table_span(im):
    """Where a table's legs stand (bottom 6% of the picture), as [left, right] fractions of the width."""
    a = np.array(im.split()[-1]); H = a.shape[0]
    xs = np.where((a[int(H * 0.94):] > 128).any(0))[0]
    return [round(xs.min() / a.shape[1], 4), round((xs.max() + 1) / a.shape[1], 4)]

def face_blend(base, var):
    """A face frame (blink, happy, tired) is the base puppet with only the changed head pasted in, feathered,
    so swapping frames never makes the body shimmer."""
    from PIL import ImageFilter
    b = np.array(base).astype(int); v = np.array(var.resize(base.size, Image.LANCZOS)).astype(int)
    d = np.abs(b[..., :3] - v[..., :3]).sum(2) > 45
    ys = np.where((b[..., 3] > 128).any(1))[0]; top, bot = ys.min(), ys.max()
    d[int(top + (bot - top) * 0.3):] = False          # the head only
    m = Image.fromarray((d * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(6))
    out = base.copy(); out.paste(var.resize(base.size, Image.LANCZOS), (0, 0), m)
    out.putalpha(base.split()[-1])
    return out

import re
FACE = re.compile(r"^pup-(.+?)-(blink|happy|tired)$")
for f in sorted(glob.glob(os.path.join(RAW, "*.*"))):
    n = name_of(f)
    if n.startswith(("x_", "b1", "b2", "old")): continue
    if ONLY and n not in ONLY: continue
    if n.startswith(("street-", "stop-", "end-", "mini-")) or n in ("map", "map-table", "title"):
        scene(f, n)
    elif n.startswith("room-"):
        scene(f, n[5:] if False else n.replace("room-", "room-", 1))
    elif n.startswith("road-") and n.endswith("-sky"):
        scene(f, n, 70)
    elif n.startswith("road-"):
        im = seam(Image.open(f).convert("RGBA"))
        s = 1080 / im.height
        im = im.resize((round(im.width * s), 1080), Image.LANCZOS)
        a = np.array(im.split()[-1]); rows = np.where(a.max(axis=1) > 24)[0]
        top, bot = int(rows.min()), int(rows.max()) + 1
        strip = im.crop((0, top, im.width, bot))
        extra = {}
        if n.endswith("-ground"):
            # find the road: the rows where most pixels are grey and opaque
            px = np.array(strip.convert("RGBA")).astype(int)
            r, g, b, al = px[..., 0], px[..., 1], px[..., 2], px[..., 3]
            grey = (abs(r - g) < 14) & (abs(g - b) < 16) & (r > 60) & (r < 170) & (al > 200)
            frac = grey.mean(axis=1); rr = np.where(frac > 0.5)[0]
            if len(rr): extra = dict(roadTop=round(rr.min() / strip.height, 3), roadBot=round((rr.max() + 1) / strip.height, 3))
        save(strip, n, 80, **extra)
    elif n.startswith(("pup-", "pet-", "plant-", "item-", "car-", "cab-", "mark-", "topcar-", "toplong-", "food-", "prop-", "petbed-", "potted-", "topme-", "booth-", "sprite-")) or n in ("toptruck", "stereo", "stereo-mini", "topcouch"):
        src = Image.open(f).convert("RGBA")
        fm = FACE.match(n)
        if fm:
            bf = os.path.join(RAW, "pup-" + fm.group(1) + ".png")
            if os.path.exists(bf): src = face_blend(Image.open(bf).convert("RGBA"), src)
        im = crop_alpha(src)
        kind = n.split("-")[0]
        if kind in SPRITE_H: h = SPRITE_H[kind]; w = round(im.width * h / im.height)
        elif kind in ("toplong", "toptruck"): w = 560; h = round(im.height * w / im.width)
        elif kind == "topcouch": w = 640; h = round(im.height * w / im.width)
        elif kind in ("topcar", "topme"): w = 420; h = round(im.height * w / im.width)
        elif kind == "stereo": w = 800; h = round(im.height * w / im.width)
        elif kind in ("car", "cab"): w = 900; h = round(im.height * w / im.width)
        elif n == "wheel": w = h = 160
        elif n == "sprite-dartboard": w = h = 700
        else:
            s = 420 / max(im.width, im.height); w, h = round(im.width * s), round(im.height * s)
        im = im.resize((w, h), Image.LANCZOS); extra = {}
        if kind in ("car", "cab"): extra["wheels"] = find_wheels(im)
        if kind == "potted": extra["legs"] = table_span(im)
        save(im, n, 82, **extra)

# A vehicle with the player driving is an edit of the plain one, so if a wheel wasn't found cleanly there, use the plain one's.
for k in list(meta):
    if k.startswith("cab-"):
        w, base = meta[k].get("wheels") or [], (meta.get("car-" + k.split("-")[1]) or {}).get("wheels")
        if base and (len(w) != 2 or abs(w[0][2] - w[1][2]) > 0.15 * max(w[0][2], w[1][2])): meta[k]["wheels"] = base
# Each picture's address carries a fingerprint of its bytes, so the offline cache (sw.js) fetches a changed
# picture again and keeps unchanged ones.
import hashlib
for k in meta:
    f = meta[k]["src"].split("?")[0]
    meta[k]["src"] = f + "?v=" + hashlib.md5(open(f, "rb").read()).hexdigest()[:8]
# The empty apartment is the art test room, used as it is.
js = "/* Generated by tools/art.py: the art that exists. Anything missing is drawn as a cardboard placeholder. */\n" \
     "window.MT = window.MT || {};\nMT.ART = " + json.dumps(meta, indent=0, sort_keys=True) + ";\n"
open(os.path.join("js", "artlist.js"), "w", encoding="utf-8").write(js)
# Drop art left over from earlier builds that no raw image makes any more.
for p in glob.glob(os.path.join(OUT, "*.webp")):
    if name_of(p) not in meta: os.remove(p)
tot = sum(os.path.getsize(os.path.join(OUT, k + ".webp")) for k in meta)
print(len(meta), "images,", round(tot / 1e6, 1), "MB")
