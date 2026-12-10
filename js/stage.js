/* Millennial Trail: the play area. Draws the diorama on the canvas from Gemini art (js/artlist.js),
 * with cardboard placeholders for anything not made yet, so the game always runs.
 * Scenes live in a 1920x1080 space and are fitted into the part of the screen the panel leaves free. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});
  var W = 1920, H = 1080;
  var cv, cx, dpr = 1, view = { x: 0, y: 0, s: 1, w: 0, h: 0 }, scene = { type: "title" }, t = 0;
  var imgs = {};
  var hots = [];
  var reduced = function () { return MT.reducedMotion && MT.reducedMotion(); };

  function img(key) {
    var a = (MT.ART || {})[key];
    if (!a) return null;
    var e = imgs[key];
    if (!e) {
      e = imgs[key] = new Image();
      e.decoding = "async";
      e.onload = function () { e._ok = true; };
      e.onerror = function () { e._bad = true; };
      e.src = a.src;
    }
    return e._ok ? e : null;
  }
  function preload(keys) { keys.forEach(function (k) { img(k); }); }

  // ---------- Layout ----------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
  }
  function computeView() {
    var vw = innerWidth, vh = innerHeight, top = 0, left = 0, right = vw, bottom = vh;
    var hud = document.getElementById("hud");
    if (hud && !hud.hidden) { var hr = hud.getBoundingClientRect(); if (hr.top < vh * 0.5) top = hr.bottom + 4; }  // a HUD at the bottom floats over the scene
    var p = document.getElementById("panel");
    if (p && !p.hidden) {
      var r = p.getBoundingClientRect();
      if (r.left > vw * 0.4) right = r.left - 8; else bottom = r.top - 8;
    }
    if (scene.full) { top = 0; left = 0; right = vw; bottom = vh; }
    var aw = Math.max(50, right - left), ah = Math.max(50, bottom - top);
    // Portrait screens may crop up to a quarter of the scene's width, centered on its focus.
    var crop = aw / ah < 1.2 ? 0.74 : 1;
    var s = Math.min(aw / (W * crop), ah / H);
    if (scene.cover) s = Math.max(aw / W, ah / H);
    var fx = scene.focus == null ? 0.5 : scene.focus;
    var sw = W * s, sh = H * s;
    var x = left + aw / 2 - sw * fx;
    x = Math.min(left, Math.max(x, right - sw));
    if (sw <= aw) x = left + (aw - sw) / 2;
    view = { x: x, y: top + (ah - sh) / 2, s: s, w: sw, h: sh, ax: left, ay: top, aw: aw, ah: ah };
  }

  // ---------- Drawing helpers ----------
  var CARD = "#C9A97A", CARD_D = "#9C7C52", CARD_L = "#E2C89C";
  function label(text, x, y, size, color, align, weight) {
    cx.font = (weight || 700) + " " + size + "px Rubik, system-ui, sans-serif";
    cx.textAlign = align || "center"; cx.textBaseline = "middle";
    cx.fillStyle = color || "#1E2328"; cx.fillText(text, x, y);
  }
  function tag(text, x, y, size, bg) {
    cx.font = "700 " + size + "px Rubik, system-ui, sans-serif";
    var w = cx.measureText(text).width + size * 0.9, h = size * 1.55;
    cx.fillStyle = "#000"; cx.fillRect(x - w / 2 + 6, y - h / 2 + 6, w, h);
    cx.fillStyle = bg || "#FAF7F0"; cx.fillRect(x - w / 2, y - h / 2, w, h);
    cx.lineWidth = 4; cx.strokeStyle = "#000"; cx.strokeRect(x - w / 2, y - h / 2, w, h);
    label(text, x, y + 1, size);
    return { x: x - w / 2, y: y - h / 2, w: w, h: h };
  }
  function drawImg(key, x, y, w, h) {
    var i = img(key); if (!i) return false;
    cx.drawImage(i, x, y, w, h); return true;
  }
  function cardboard(x, y, w, h, c) {
    cx.fillStyle = c || CARD; cx.fillRect(x, y, w, h);
    cx.strokeStyle = "rgba(0,0,0,.08)"; cx.lineWidth = 3;
    for (var i = x + 14; i < x + w; i += 28) { cx.beginPath(); cx.moveTo(i, y); cx.lineTo(i, y + h); cx.stroke(); }
  }
  function backdrop(key, fallback) {
    if (!drawImg(key, 0, 0, W, H)) fallback();
  }
  function selBox(r) {
    var pulse = reduced() ? 0 : Math.sin(t * 5) * 4;
    cx.lineWidth = 10; cx.strokeStyle = "#FFC845";
    cx.strokeRect(r.x - pulse, r.y - pulse, r.w + pulse * 2, r.h + pulse * 2);
    cx.lineWidth = 4; cx.strokeStyle = "#000";
    cx.strokeRect(r.x - 7 - pulse, r.y - 7 - pulse, r.w + 14 + pulse * 2, r.h + 14 + pulse * 2);
  }

  // Puppets: art if we have it, else a clay figure in the right colors.
  var LOOK = {
    you1: ["#2F7F7A", "#D9A25A", "#E7B998"], you2: ["#3B5C8C", "#5A3A2A", "#C98E6B"],
    f1: ["#C2563A", "#2B2018", "#8E5A3C"], f2: ["#6B8E3A", "#C98A2E", "#F0C9A6"],
    f3: ["#8A4FA0", "#1E1A18", "#6E4430"], f4: ["#D98E2B", "#7A3E1E", "#E9C2A0"],
    p1: ["#3E6E9E", "#2A1C14", "#B97D5A"], p2: ["#B3474F", "#D9B36B", "#F2D0B4"],
    mom: ["#A86E9A", "#9C9C9C", "#E9C2A0"], boss: ["#4C5966", "#3A2A20", "#D7A985"],
    landlord: ["#7A6A4A", "#BDBDBD", "#C99A78"], stranger: ["#8C6E5A", "#4A3424", "#D9AE8C"]
  };
  function puppet(look, x, floor, hgt, face, bob) {
    var key = "pup-" + look;
    var a = (MT.ART || {})[key];
    var i = img(key);
    var hop = reduced() ? 0 : Math.abs(Math.sin(t * 2.2 + (bob || 0))) * hgt * 0.012;
    if (i) {
      var w = hgt * (a.w / a.h);
      cx.save(); cx.translate(x, floor - hop);
      if (face < 0) cx.scale(-1, 1);
      cx.drawImage(i, -w / 2, -hgt, w, hgt); cx.restore();
      return;
    }
    var c = LOOK[look] || LOOK.stranger, u = hgt / 10;
    cx.save(); cx.translate(x, floor - hop);
    cx.fillStyle = "rgba(0,0,0,.18)"; cx.beginPath(); cx.ellipse(0, 0, u * 2.2, u * 0.4, 0, 0, 7); cx.fill();
    cx.fillStyle = "#3A4A6A"; cx.fillRect(-u * 1.1, -u * 3.6, u * 0.9, u * 3.4); cx.fillRect(u * 0.2, -u * 3.6, u * 0.9, u * 3.4);
    cx.fillStyle = c[0]; cx.beginPath(); cx.roundRect(-u * 1.6, -u * 7.2, u * 3.2, u * 3.9, u * 0.8); cx.fill();
    cx.fillStyle = c[2]; cx.beginPath(); cx.arc(0, -u * 8.3, u * 1.45, 0, 7); cx.fill();
    cx.fillStyle = c[1]; cx.beginPath(); cx.arc(0, -u * 8.8, u * 1.45, Math.PI, 0); cx.fill();
    cx.fillStyle = "#1E2328"; cx.beginPath(); cx.arc(face < 0 ? -u * 0.5 : u * 0.5, -u * 8.2, u * 0.16, 0, 7); cx.fill();
    cx.restore();
  }
  function critter(kind, x, floor, hgt) {
    var key = "pet-" + kind, a = (MT.ART || {})[key], i = img(key);
    if (i) { var w = hgt * a.w / a.h; cx.drawImage(i, x - w / 2, floor - hgt, w, hgt); return; }
    cx.save(); cx.translate(x, floor);
    if (kind === "fish") {
      cx.fillStyle = "rgba(160,210,255,.6)"; cx.beginPath(); cx.ellipse(0, -hgt * 0.45, hgt * 0.35, hgt * 0.45, 0, 0, 7); cx.fill();
      cx.fillStyle = "#F08A2B"; cx.beginPath(); cx.ellipse(0, -hgt * 0.4, hgt * 0.15, hgt * 0.09, 0, 0, 7); cx.fill();
    } else {
      cx.fillStyle = kind === "cat" ? "#8A8A8A" : "#C08A4A";
      cx.beginPath(); cx.ellipse(0, -hgt * 0.35, hgt * 0.5, hgt * 0.3, 0, 0, 7); cx.fill();
      cx.beginPath(); cx.arc(hgt * 0.45, -hgt * 0.7, hgt * 0.25, 0, 7); cx.fill();
    }
    cx.restore();
  }
  function plant(kind, x, floor, hgt, health) {
    var st = health > 40 ? "ok" : "sad";
    var key = "plant-" + kind + "-" + st, a = (MT.ART || {})[key], i = img(key);
    if (!i) { key = "plant-" + kind; a = (MT.ART || {})[key]; i = img(key); }
    if (i) { var w = hgt * a.w / a.h; cx.drawImage(i, x - w / 2, floor - hgt, w, hgt); return; }
    cx.fillStyle = "#B5573A"; cx.fillRect(x - hgt * 0.2, floor - hgt * 0.35, hgt * 0.4, hgt * 0.35);
    cx.fillStyle = st === "ok" ? "#3E8A3A" : st === "meh" ? "#8A9A3A" : "#9A7A3A";
    for (var k = 0; k < 5; k++) { cx.beginPath(); cx.ellipse(x + (k - 2) * hgt * 0.12, floor - hgt * (0.55 + (k % 2) * 0.15), hgt * 0.09, hgt * 0.22, (k - 2) * 0.4, 0, 7); cx.fill(); }
  }
  function item(id, x, floor, hgt) {
    var key = "item-" + id, a = (MT.ART || {})[key], i = img(key);
    if (i) { var w = hgt * a.w / a.h; cx.drawImage(i, x - w / 2, floor - hgt, w, hgt); return w; }
    var s = MT.STUFF[id] || { slots: 1, name: id };
    var w2 = hgt * (0.6 + s.slots * 0.25);
    cardboard(x - w2 / 2, floor - hgt * 0.8, w2, hgt * 0.8, CARD_L);
    cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(x - w2 / 2, floor - hgt * 0.8, w2, hgt * 0.8);
    label(s.name.split(" ")[0], x, floor - hgt * 0.4, Math.max(14, hgt * 0.16), "#1E2328");
    return w2;
  }

  // ---------- Scenes ----------
  var draw = {};

  draw.title = function () {
    backdrop("title", function () {
      cx.fillStyle = "#E9D3A8"; cx.fillRect(0, 0, W, H);
      hillsBand("#C9A97A", 640, 60, 0.6, 0); hillsBand("#A98A5E", 760, 40, 1.1, 2);
      cx.fillStyle = "#6A6A6A"; cx.fillRect(0, 820, W, 120);
      cx.fillStyle = "#E8C84A"; for (var i = 0; i < W; i += 160) cx.fillRect(i + ((t * 120) % 160), 875, 70, 10);
      car(W * 0.5, 900, 420, "hatch");
    });
  };

  draw.street = function () {
    var c = MT.CITIES[scene.city];
    backdrop("street-" + scene.city, function () {
      cx.fillStyle = "#E9D3A8"; cx.fillRect(0, 0, W, H);
      cx.fillStyle = "#7A7A7A"; cx.fillRect(0, 900, W, 180);
      var colors = ["#D9B98A", "#B9C9A8", "#C9A0A0", "#A8B9D0"];
      for (var k = 0; k < 4; k++) {
        var bx = 40 + k * 470, bh = 520 + (k % 2) * 120;
        cardboard(bx, 900 - bh, 420, bh, colors[k]);
        cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(bx, 900 - bh, 420, bh);
        cx.fillStyle = "#5A3A2A"; cx.fillRect(bx + 170, 900 - 190, 80, 190);
      }
    });
    hots = [];
    var names = MT.doorNames ? MT.doorNames(scene.city) : ["Home", "Work", "Hangout", c.oddity];
    for (var d = 0; d < 4; d++) {
      var r = { x: 40 + d * 470, y: 260, w: 420, h: 660, id: d };
      hots.push(r);
      if (scene.sel === d) selBox(r);
      tag(names[d], r.x + r.w / 2, 210 + (d % 2) * 0, 34, scene.sel === d ? "#FFC845" : "#FAF7F0");
    }
    if (scene.done) scene.done.forEach(function (d) { if (hots[d]) tag("✓", hots[d].x + hots[d].w - 30, hots[d].y + 40, 30, "#CFF1D5"); });
  };

  draw.room = function () {
    var key = scene.key;
    backdrop("room-" + key, function () {
      cx.fillStyle = "#3A2E26"; cx.fillRect(0, 0, W, H);
      cardboard(110, 90, W - 220, H - 180, "#E8D9B8");
      cx.fillStyle = "#C9A36E"; cx.fillRect(110, 820, W - 220, 170);
      cx.strokeStyle = "#7A5A36"; cx.lineWidth = 14; cx.strokeRect(110, 90, W - 220, H - 180);
      label(scene.title || "", W / 2, 160, 40, "#7A5A36", "center", 800);
    });
    var floor = scene.floor || 900;
    if (scene.items) scene.items.forEach(function (it, n) {
      var slot = MT.ROOM_SLOTS[n % MT.ROOM_SLOTS.length];
      item(it, slot[0] * W, floor + slot[1] * H, 170 * (slot[2] || 1));
    });
    if (scene.plant) plant(scene.plant.kind, W * 0.86, floor - 6, 230, scene.plant.health);
    if (scene.pet) critter(scene.pet, W * 0.22, floor, scene.pet === "fish" ? 120 : 140);
    (scene.actors || []).forEach(function (a, n) {
      puppet(a.look, W * a.x, floor, a.h || 520, a.face || (a.x < 0.5 ? 1 : -1), n);
    });
    if (scene.sel != null && hots.length) selBox(hots[scene.sel]);
  };

  draw.stop = function () {
    backdrop("stop-" + scene.id, function () {
      var b = MT.BIOMES[scene.biome] || MT.BIOMES.plains;
      cx.fillStyle = b.sky; cx.fillRect(0, 0, W, H);
      hillsBand(b.far, 640, 70, 0.7, 1);
      cx.fillStyle = b.ground; cx.fillRect(0, 760, W, 320);
      cardboard(980, 430, 560, 360, CARD_L); cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(980, 430, 560, 360);
      tag(MT.STOPS[scene.id].name, 1260, 380, 42, "#FFC845");
      cx.fillStyle = "#6A6A6A"; cx.fillRect(0, 860, W, 120);
    });
    if (scene.actors) scene.actors.forEach(function (a, n) { puppet(a.look, W * a.x, 930, 330, a.x < 0.5 ? 1 : -1, n); });
  };

  // Road: parallax layers that tile, the car in the middle, an optional sign rolling in.
  function hillsBand(color, y, amp, freq, seed) {
    cx.fillStyle = color; cx.beginPath(); cx.moveTo(0, H);
    for (var x = 0; x <= W; x += 20) cx.lineTo(x, y - amp * (Math.sin(x / 300 * freq + seed) * 0.6 + Math.sin(x / 117 * freq + seed * 2) * 0.4));
    cx.lineTo(W, H); cx.fill();
  }
  // A layer is a strip that tiles left to right; bottom = where its bottom edge sits in the scene.
  function layer(key, speed, bottom, fallback) {
    var a = (MT.ART || {})[key], i = img(key);
    var off = (scene.dist || 0) * speed;
    if (i) {
      var x0 = -(off % a.w);
      for (var x = x0; x < W; x += a.w) cx.drawImage(i, Math.floor(x), bottom - a.h, a.w + 1, a.h);
      return a;
    }
    cx.save(); cx.translate(-(off % W), 0); fallback(); cx.translate(W, 0); fallback(); cx.restore();
    return null;
  }
  function car(x, roadY, len, kind) {
    var key = "car-" + (kind || "hatch"), a = (MT.ART || {})[key], i = img(key);
    var bounce = reduced() ? 0 : Math.sin(t * 13) * 2.5 * (scene.speed || 1);
    var hgt = len * (a ? a.h / a.w : 0.42);
    var spin = (scene.dist || 0) / 40;
    var wheels = a ? (a.wheels || []) : [[0.2, 0.86, 0.17], [0.8, 0.86, 0.17]];
    var top = roadY - hgt;
    if (wheels.length) { var w0 = wheels[0]; top = roadY - (w0[1] * hgt + w0[2] * len / 2); }
    cx.fillStyle = "rgba(0,0,0,.22)"; cx.beginPath(); cx.ellipse(x, roadY, len * 0.46, 10, 0, 0, 7); cx.fill();
    if (i) cx.drawImage(i, x - len / 2, top + bounce, len, hgt);
    // wheels go on top: the arches in the art are painted dark, so the wheel sits in front of them
    wheels.forEach(function (w) {
      var wx = x - len / 2 + w[0] * len, wy = top + w[1] * hgt, r = w[2] * len / 2;
      var wi = img("wheel");
      cx.save(); cx.translate(wx, wy); cx.rotate(spin);
      if (wi) cx.drawImage(wi, -r, -r, r * 2, r * 2);
      else { cx.fillStyle = "#1E1E1E"; cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill(); cx.fillStyle = "#BBB"; cx.fillRect(-r * 0.5, -r * 0.1, r, r * 0.2); }
      cx.restore();
    });
    if (i) return;
    var y = top + bounce;
    cx.fillStyle = kind === "truck" ? "#E8E2D2" : kind === "van" ? "#E0A33A" : "#9DB59A";
    cx.beginPath(); cx.roundRect(x - len / 2, y + hgt * 0.3, len, hgt * 0.5, 14); cx.fill();
    cx.beginPath(); cx.roundRect(x - len * 0.3, y, len * 0.55, hgt * 0.4, 18); cx.fill();
    cx.fillStyle = "#BFD8E8"; cx.fillRect(x - len * 0.24, y + hgt * 0.07, len * 0.42, hgt * 0.24);
    cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(x - len / 2, y + hgt * 0.3, len, hgt * 0.5);
  }
  draw.road = function () {
    var b = MT.BIOMES[scene.biome] || MT.BIOMES.plains, bi = scene.biome;
    var tint = scene.light || "day";
    if (!drawImg("road-" + bi + "-sky", 0, 0, W, H)) { cx.fillStyle = b.sky; cx.fillRect(0, 0, W, H); }
    layer("road-" + bi + "-far", 0.12, H * 0.68, function () { hillsBand(b.far, 600, 80, 0.8, 1); });
    layer("road-" + bi + "-mid", 0.35, H * 0.8, function () { hillsBand(shade(b.ground, -20), 720, 40, 1.6, 4); });
    var g = layer("road-" + bi + "-ground", 1, H, function () {
      cx.fillStyle = b.ground; cx.fillRect(0, 760, W, 320);
      cx.fillStyle = "#6E6E6E"; cx.fillRect(0, 830, W, 130);
      cx.fillStyle = "#E8C84A"; for (var x = 0; x < W; x += 200) cx.fillRect(x, 890, 90, 10);
    });
    var road = 930;
    if (g) { var top = H - g.h, rt = g.roadTop || 0.43, rb = g.roadBot || 0.75; road = top + g.h * (rt + (rb - rt) * 0.72); }
    if (scene.sign) {
      var sx = W + 300 - scene.signT * (W + 600);
      cx.fillStyle = "#6A4A2A"; cx.fillRect(sx - 6, road - 420, 12, 300);
      tag(scene.sign, sx, road - 440, 38, "#FAF7F0");
    }
    car(W * 0.42, road, scene.carKind === "truck" ? 640 : scene.carKind === "van" ? 560 : 500, scene.carKind);
    if (tint === "dusk") { cx.fillStyle = "rgba(120,60,90,.22)"; cx.fillRect(0, 0, W, H); }
    if (tint === "night") { cx.fillStyle = "rgba(20,30,70,.45)"; cx.fillRect(0, 0, W, H); }
  };
  function shade(hex, d) {
    var n = parseInt(hex.slice(1), 16), r = Math.max(0, Math.min(255, (n >> 16) + d)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + d)), b = Math.max(0, Math.min(255, (n & 255) + d));
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  // The map: a cardboard country with yarn roads and pin flags.
  function mapXY(c) { return { x: 120 + c.x * (W - 240), y: 80 + c.y * (H - 160) }; }
  draw.map = function () {
    backdrop("map", function () {
      cx.fillStyle = "#3A2E26"; cx.fillRect(0, 0, W, H);
      cardboard(60, 40, W - 120, H - 80, CARD);
      cx.fillStyle = "#B9C98A";
      cx.beginPath();
      [[0.08, 0.18], [0.35, 0.12], [0.62, 0.16], [0.83, 0.1], [0.95, 0.2], [0.9, 0.4], [0.84, 0.6], [0.88, 0.88], [0.78, 0.82], [0.62, 0.8], [0.5, 0.92], [0.4, 0.8], [0.22, 0.82], [0.08, 0.6], [0.05, 0.35]]
        .forEach(function (p, i) { var x = 120 + p[0] * (W - 240), y = 80 + p[1] * (H - 160); if (i) cx.lineTo(x, y); else cx.moveTo(x, y); });
      cx.closePath(); cx.fill(); cx.strokeStyle = "#5A7A3A"; cx.lineWidth = 6; cx.stroke();
    });
    hots = [];
    MT.ROADS.forEach(function (r) {
      var a = mapXY(MT.CITIES[r[0]]), b = mapXY(MT.CITIES[r[1]]);
      var lit = scene.from && ((r[0] === scene.from && scene.options.indexOf(r[1]) >= 0) || (r[1] === scene.from && scene.options.indexOf(r[0]) >= 0));
      var chosen = scene.sel != null && scene.options[scene.sel] && (r[0] === scene.from && r[1] === scene.options[scene.sel] || r[1] === scene.from && r[0] === scene.options[scene.sel]);
      cx.strokeStyle = chosen ? "#E0392B" : lit ? "#B84A3A" : "rgba(120,60,40,.35)";
      cx.lineWidth = chosen ? 12 : lit ? 7 : 4; cx.setLineDash(chosen || lit ? [] : [10, 10]);
      cx.beginPath(); cx.moveTo(a.x, a.y);
      cx.quadraticCurveTo((a.x + b.x) / 2 + 30, (a.y + b.y) / 2 - 30, b.x, b.y); cx.stroke();
    });
    cx.setLineDash([]);
    Object.keys(MT.CITIES).forEach(function (id) {
      var c = MT.CITIES[id], p = mapXY(c);
      var opt = scene.options ? scene.options.indexOf(id) : -1;
      var lived = scene.lived && scene.lived.indexOf(id) >= 0;
      var here = id === scene.from;
      cx.fillStyle = "#000"; cx.fillRect(p.x - 3, p.y - 70, 6, 70);
      cx.fillStyle = here ? "#22AA3A" : opt >= 0 ? "#E0392B" : lived ? "#3DA5F4" : "#9C8C7A";
      cx.beginPath(); cx.moveTo(p.x + 3, p.y - 70); cx.lineTo(p.x + 60, p.y - 55); cx.lineTo(p.x + 3, p.y - 40); cx.fill();
      cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.stroke();
      cx.fillStyle = "#1E2328"; cx.beginPath(); cx.arc(p.x, p.y, 9, 0, 7); cx.fill();
      var r = tag(c.name, p.x, p.y + 38, opt >= 0 || here ? 34 : 26, opt === scene.sel && opt >= 0 ? "#FFC845" : here ? "#CFF1D5" : "#FAF7F0");
      if (opt >= 0) { r.id = opt; r.x -= 20; r.y -= 110; r.w += 40; r.h += 120; hots.push(r); }
    });
    if (scene.carAt) {
      var cp = mapXY(MT.CITIES[scene.carAt]);
      cx.fillStyle = "#FFC845"; cx.strokeStyle = "#000"; cx.lineWidth = 3;
      cx.fillRect(cp.x - 26, cp.y - 120, 52, 26); cx.strokeRect(cp.x - 26, cp.y - 120, 52, 26);
    }
  };

  // The end: the ending scene with a collage of postcards from every city you lived in.
  draw.end = function () {
    backdrop("end-" + scene.ending, function () {
      cx.fillStyle = "#3A2E26"; cx.fillRect(0, 0, W, H);
      cardboard(60, 40, W - 120, H - 80, CARD);
    });
    var list = scene.cities || [];
    list.forEach(function (id, n) {
      var c = MT.CITIES[id], k = list.length;
      var x = W / 2 + (n - (k - 1) / 2) * 380, y = 430 + (n % 2) * 70, rot = ((n * 37) % 11 - 5) / 60;
      cx.save(); cx.translate(x, y); cx.rotate(rot);
      cx.fillStyle = "#000"; cx.fillRect(-160 + 8, -110 + 8, 320, 220);
      cx.fillStyle = "#FAF7F0"; cx.fillRect(-160, -110, 320, 220);
      if (!drawImg("street-" + id, -148, -98, 296, 150)) { cx.fillStyle = "#D9C29A"; cx.fillRect(-148, -98, 296, 150); }
      cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(-160, -110, 320, 220);
      label("Greetings from " + c.name, 0, 82, 24, "#1E2328", "center", 800);
      cx.restore();
    });
  };

  draw.mini = function () { if (MT.mini && MT.mini.draw) MT.mini.draw(cx, W, H, t, api); };

  // ---------- Frame ----------
  function frame(dt) {
    t += dt;
    computeView();
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.fillStyle = "#2B2420"; cx.fillRect(0, 0, innerWidth, innerHeight);
    cx.save();
    cx.beginPath(); cx.rect(view.ax, view.ay, view.aw, view.ah); cx.clip();
    cx.translate(view.x, view.y); cx.scale(view.s, view.s);
    cx.beginPath(); cx.rect(0, 0, W, H); cx.clip();
    (draw[scene.type] || draw.title)();
    cx.restore();
  }

  function toScene(px, py) { return { x: (px - view.x) / view.s, y: (py - view.y) / view.s }; }
  function hit(px, py) {
    var p = toScene(px, py);
    for (var i = hots.length - 1; i >= 0; i--) {
      var r = hots[i];
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return r.id;
    }
    return null;
  }

  var api = MT.stage = {
    W: W, H: H,
    init: function (canvas) { cv = canvas; cx = cv.getContext("2d"); resize(); addEventListener("resize", resize); },
    set: function (s) { scene = s; hots = []; return s; },
    get scene() { return scene; },
    frame: frame, hit: hit, toScene: toScene, img: img, preload: preload,
    helpers: { label: label, tag: tag, cardboard: cardboard, puppet: puppet, item: item, car: car, selBox: selBox, drawImg: drawImg, plant: plant, critter: critter },
    setHots: function (h) { hots = h; },
    get view() { return view; }
  };
  MT.ROOM_SLOTS = [[0.12, 0, 1.2], [0.32, 0, 1], [0.7, 0, 1.1], [0.5, -0.05, 0.8], [0.9, 0, 1], [0.6, 0, 0.9], [0.2, -0.02, 0.8], [0.8, -0.04, 0.8]];
})();
