# Turns raw Gemini images into game art and writes js/artlist.js.
# usage: python tools/art.py <raw folder>      (run from the repo root; the raw folder lives outside the repo)
# Scenes -> 1920x1080 WebP. Road layers -> made to tile (crossfaded seam), cropped to their strip.
# Sprites -> cropped to their alpha, scaled to a fixed size. Nothing is ever painted over by hand.
import sys, os, glob, json, re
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

SHEETS = {}   # puppet -> {"": picture, "blink": ..., "happy": ..., "tired": ...}: one file per puppet, its faces side by side
# Raw pictures the game no longer uses.
UNUSED = re.compile(r"^(street-[a-z]+(-spring)?|room-empty-.*|room-hang-bar|room-work-(office|counter))$")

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

def seam(im):
    """Make a layer tile left to right. The right edge overlaps the left edge, and a wiggly cut is found through the
    overlap where the two match best (usually empty sky or plain grass), so nothing is see-through or doubled."""
    a = np.array(im.convert("RGBA")).astype(np.float32)
    H, W = a.shape[:2]; pre = a[..., :3] * a[..., 3:] / 255
    f = np.dstack([pre, a[..., 3]])
    best = None
    for frac in np.arange(0.05, 0.19, 0.01):
        b = int(W * frac); d = np.abs(f[:, W - b:] - f[:, :b]).sum(2)
        d = d + np.roll(d, 1, 1); d[:, :4] = 1e6; d[:, -4:] = 1e6
        cost = d.copy(); back = np.zeros(d.shape, int)
        for y in range(1, H):
            c = np.stack([np.roll(cost[y - 1], k) for k in (-3, -2, -1, 0, 1, 2, 3)])
            c[0, -3:] = c[1, -2:] = c[2, -1:] = c[4, :1] = c[5, :2] = c[6, :3] = 1e9
            c += np.abs(np.arange(-3, 4))[:, None] * 2.0
            m = c.argmin(0); cost[y] += c[m, np.arange(b)]; back[y] = m - 3
        x = int(cost[-1].argmin()); tot = cost[-1, x]
        if best is None or tot < best[0] * 0.93:
            path = np.zeros(H, int)
            for y in range(H - 1, -1, -1): path[y] = x; x = x - back[y, x] if y else x
            best = (tot, b, path)
    tot, b, path = best; L = W - b
    # A 5-pixel blend along the cut, in premultiplied color so edges stay clean.
    t = np.clip((np.arange(b)[None, :] - path[:, None]) / 5 + 0.5, 0, 1)[..., None]
    out = f[:, :L].copy(); out[:, :b] = f[:, L:] * (1 - t) + f[:, :b] * t
    al = out[..., 3:]; out[..., :3] = np.where(al > 0, out[..., :3] * 255 / np.maximum(al, 1e-3), 0)
    # The photo light differs a little between the two ends: measure the step across the cut, row by row, and
    # spread it out over a wide stretch on both sides so it doesn't show.
    step = np.zeros((H, 3)); wt = np.zeros(H)
    for y in range(H):
        x0, x1 = max(0, path[y] - 40), min(b, path[y] + 40)
        l, r = a[y, x0:x1], a[y, L + x0:L + x1]
        ok = (l[:, 3] > 250) & (r[:, 3] > 250)
        if ok.sum() > 20: step[y] = np.median(l[ok, :3] - r[ok, :3], axis=0); wt[y] = 1
    k = np.exp(-0.5 * (np.arange(-60, 61) / 20.0) ** 2); den = np.convolve(wt, k, "same")
    step = np.stack([np.convolve(step[:, c] * wt, k, "same") / np.maximum(den, 1e-3) for c in range(3)], 1) * (den > 0.05)[:, None]
    R = min(800, L // 2 - 1); dx = (np.arange(L)[None, :] - path[:, None] + L // 2) % L - L // 2
    fall = np.clip(1 - np.abs(dx) / R, 0, 1); fall = fall * fall * (3 - 2 * fall)
    out[..., :3] += np.where(dx < 0, fall, -fall)[..., None] * step[:, None, :] / 2
    print("  seam: overlap", b, "of", W, "mismatch %.0f a row" % (tot / H))
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), "RGBA")

def scene(f, key, q=78):
    im = Image.open(f).convert("RGB").resize((1920, 1080), Image.LANCZOS)
    save(im, key, q)

SPRITE_H = {"pup": 640, "pet": 360, "plant": 420, "mark": 460, "potted": 520, "ride": 300, "sign": 660}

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
        cx, cy = (x0 + x1) / 2, float(ys.max() - r)
        # Spin around the hubcap (the light grey middle), not the guess: a few pixels off and the wheel wobbles.
        yy, xx = np.mgrid[0:H, 0:W]; rgb = a[..., :3]
        hub = ((xx - cx) ** 2 + (yy - cy) ** 2 < (r * 0.75) ** 2) & (rgb.mean(2) > 120) & (rgb.max(2) - rgb.min(2) < 40) & (a[..., 3] > 200)
        if hub.sum() > r * r * 0.3: cx, cy = float(xx[hub].mean()), float(yy[hub].mean())
        out.append([round(cx / W, 4), round(cy / H, 4), round(2 * r / W, 4)])
    return out

def table_span(im):
    """Where a table's legs stand (bottom 6% of the picture), as [left, right] fractions of the width."""
    a = np.array(im.split()[-1]); H = a.shape[0]
    xs = np.where((a[int(H * 0.94):] > 128).any(0))[0]
    return [round(xs.min() / a.shape[1], 4), round((xs.max() + 1) / a.shape[1], 4)]

def face_blend(base, var, head=True):
    """A face frame (blink, happy, tired) is the base puppet with only the changed head pasted in, feathered,
    so swapping frames never makes the body shimmer."""
    from PIL import ImageFilter
    b = np.array(base).astype(int); v = np.array(var.resize(base.size, Image.LANCZOS)).astype(int)
    d = np.abs(b[..., :3] - v[..., :3]).sum(2) > 45
    ys = np.where((b[..., 3] > 128).any(1))[0]; top, bot = ys.min(), ys.max()
    if head: d[int(top + (bot - top) * 0.3):] = False          # the head only (a pet's frame may change anywhere)
    m = Image.fromarray((d * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(6))
    out = base.copy(); out.paste(var.resize(base.size, Image.LANCZOS), (0, 0), m)
    out.putalpha(base.split()[-1])
    return out

FACE = re.compile(r"^pup-(.+?)-(blink|happy|tired|talk)$")
# Frames for pets at home and the goldfish: the same picture with one small change, kept in one sheet like a puppet's faces.
PETF = re.compile(r"^(petbed-dog|petbed-cat|potted-fish)-([bc])$")
PETBASE = {"petbed-dog", "petbed-cat", "potted-fish"}
for f in sorted(glob.glob(os.path.join(RAW, "*.*"))):
    n = name_of(f)
    if n.startswith(("x_", "b1", "b2", "old")): continue
    if UNUSED.match(n): continue
    fm0 = FACE.match(n) or PETF.match(n)
    grp = ("pup-" + fm0.group(1) if n.startswith("pup-") else fm0.group(1)) if fm0 else n
    if ONLY and n not in ONLY and not (n.startswith("pup-") and any(o == grp or o.startswith(grp + "-") and FACE.match(o) and "pup-" + FACE.match(o).group(1) == grp for o in ONLY)): continue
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
    elif n.startswith(("pup-", "pet-", "plant-", "item-", "home-", "car-", "mark-", "topcar-", "toplong-", "food-", "prop-", "petbed-", "potted-", "topme-", "ride-", "sign-", "sprite-")) or n in ("toptruck", "stereo", "stereo-mini", "topcouch"):
        src = Image.open(f).convert("RGBA")
        fm = FACE.match(n); pf = PETF.match(n)
        if fm:
            bf = os.path.join(RAW, "pup-" + fm.group(1) + ".png")
            if os.path.exists(bf): src = face_blend(Image.open(bf).convert("RGBA"), src)
        if pf:
            bf = os.path.join(RAW, pf.group(1) + ".png")
            if os.path.exists(bf): src = face_blend(Image.open(bf).convert("RGBA"), src, head=False)
        im = crop_alpha(src)
        kind = n.split("-")[0]
        if kind in SPRITE_H: h = SPRITE_H[kind]; w = round(im.width * h / im.height)
        elif kind in ("toplong", "toptruck"): w = 560; h = round(im.height * w / im.width)
        elif kind == "topcouch": w = 640; h = round(im.height * w / im.width)
        elif kind in ("topcar", "topme"): w = 420; h = round(im.height * w / im.width)
        elif kind == "stereo": w = 800; h = round(im.height * w / im.width)
        elif kind == "car": w = 900; h = round(im.height * w / im.width)
        elif n == "wheel": w = h = 160
        elif n == "sprite-dartboard": w = h = 700
        elif n == "sprite-tripstrip": w = 1500; h = round(im.height * w / im.width)
        else:
            s = (640 if kind == "home" else 420) / max(im.width, im.height); w, h = round(im.width * s), round(im.height * s)
        im = im.resize((w, h), Image.LANCZOS); extra = {}
        if kind == "car": extra["wheels"] = find_wheels(im)
        if kind == "potted": extra["legs"] = table_span(im)
        if kind == "pup" or grp in PETBASE: SHEETS.setdefault(grp, {})[fm0.group(2) if fm0 else ""] = (im, extra); continue
        save(im, n, 82, **extra)

for base, fr in SHEETS.items():
    if "" not in fr: continue
    w, h = fr[""][0].size; order = [k for k in ("", "blink", "happy", "tired", "talk", "b", "c") if k in fr]
    sheet = Image.new("RGBA", (w * len(order), h))
    for i, k in enumerate(order): sheet.paste(fr[k][0].resize((w, h)), (w * i, 0))
    save(sheet, base, 82)
    for i, k in enumerate(order):
        meta[base + ("-" + k if k else "")] = dict(src=os.path.join(OUT, base + ".webp").replace("\\", "/"), w=w, h=h, sx=w * i, **fr[""][1])

# Each picture's address carries a fingerprint of its bytes, so the offline cache (sw.js) fetches a changed
# picture again and keeps unchanged ones.
import hashlib
for k in [k for k in meta if UNUSED.match(k)]: del meta[k]
for k in meta:
    f = meta[k]["src"].split("?")[0]
    meta[k]["src"] = f + "?v=" + hashlib.md5(open(f, "rb").read()).hexdigest()[:8]
# The empty apartment is the art test room, used as it is.
js = "/* Generated by tools/art.py: the art that exists. Anything missing is drawn as a cardboard placeholder. */\n" \
     "window.MT = window.MT || {};\nMT.ART = " + json.dumps(meta, indent=0, sort_keys=True) + ";\n"
open(os.path.join("js", "artlist.js"), "w", encoding="utf-8").write(js)
USED = {m["src"].split("?")[0] for m in meta.values()}
# Drop art left over from earlier builds that no raw image makes any more.
for p in glob.glob(os.path.join(OUT, "*.webp")):
    if p.replace("\\", "/") not in USED: os.remove(p)
tot = sum(os.path.getsize(p) for p in USED)
print(len(USED), "files,", round(tot / 1e6, 1), "MB")
