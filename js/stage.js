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
  var amb = null, ambScene = null, ambT = 0;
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
    if (!e._ok && !e._bad) waiting++;
    return e._ok ? e : null;
  }
  var waiting = 0, age = 0, curtain = 0;
  function preload(keys) { keys.forEach(function (k) { img(k); }); }

  // ---------- Layout ----------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
  }
  // The play area keeps one size whatever the panel says. On landscape screens the panel has a fixed
  // column on the right (the scene's backdrop carries on, dimmed, behind it); on upright phones the
  // scene sits at the top and the panel floats below it.
  function sideWidth() {
    var vw = innerWidth, vh = innerHeight;
    if (vw <= vh) return 0;
    return Math.min(vw * 0.46, vh <= 520 ? 400 : 440) + 20;
  }
  function computeView() {
    var vw = innerWidth, vh = innerHeight, portrait = vw <= vh, top = 0, left = 0, right = vw - sideWidth(), bottom = vh;
    var hud = document.getElementById("hud");
    if (portrait && hud && !hud.hidden) top = hud.getBoundingClientRect().bottom + 4;
    if (portrait && document.body.classList.contains("side")) {
      var p = document.getElementById("panel");  // puzzles on an upright phone sit above their short panel
      if (p && !p.hidden) bottom = p.getBoundingClientRect().top - 8;
    }
    if (scene.full) { top = 0; left = 0; right = vw; bottom = vh; }
    var aw = Math.max(50, right - left), ah = Math.max(50, bottom - top);
    var crop = aw / ah < 1.2 && !/^(mini|map|street)$/.test(scene.type) ? 0.74 : 1;
    var s = Math.min(aw / (W * crop), ah / H);
    if (scene.cover) s = Math.max(aw / W, ah / H);
    var fx = scene.type === "room" && scene.actors && scene.actors.length ? layout(scene.key, scene).mid : scene.focus == null ? 0.5 : scene.focus;
    var sw = W * s, sh = H * s;
    var x = left + aw / 2 - sw * fx;
    x = Math.min(left, Math.max(x, right - sw));
    if (sw <= aw) x = left + (aw - sw) / 2;
    var y = portrait ? top : top + (ah - sh) / 2;
    view = { x: x, y: y, s: s, w: sw, h: sh, ax: left, ay: top, aw: aw, ah: ah };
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
  // A soft contact shadow: darkest right under the thing, fading out. Its center sits a little behind the
  // bottom edge, so feet and bases overlap it and read as standing on the floor, not hovering over it.
  function ground(x, floor, rx, k) {
    var cy = floor - rx * 0.06, ry = rx * 0.2;
    var g = cx.createRadialGradient(x, cy, 0, x, cy, rx);
    g.addColorStop(0, "rgba(25,15,8," + (0.62 * (k || 1)) + ")"); g.addColorStop(0.35, "rgba(25,15,8," + (0.38 * (k || 1)) + ")"); g.addColorStop(1, "rgba(25,15,8,0)");
    cx.save(); cx.translate(x, cy); cx.scale(1, ry / rx); cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, rx, 0, 7); cx.fill(); cx.restore();
  }
  function puppet(look, x, floor, hgt, face, bob, dim) {
    var key = "pup-" + look;
    var a = (MT.ART || {})[key];
    var i = img(key);
    var ph = (bob || 0) * 1.7;
    var breathe = reduced() ? 0 : Math.sin(t * 1.9 + ph) * 0.011;           // chest rises and falls
    var sway = reduced() ? 0 : Math.sin(t * 0.55 + ph) * 0.018 + Math.sin(t * 1.3 + ph) * 0.004;  // weight shifts foot to foot
    if (i) {
      var w = hgt * (a.w / a.h);
      ground(x, floor, w * 0.5);
      // Sway leans from the ankles, so the soles stay planted.
      cx.save(); cx.translate(x, floor); cx.rotate(sway);
      if (dim) cx.filter = "brightness(0.72) saturate(0.7)";
      cx.scale(face < 0 ? -(1 - breathe * 0.4) : 1 - breathe * 0.4, 1 + breathe);
      cx.drawImage(i, -w / 2, -hgt, w, hgt); cx.restore();
      return;
    }
    var hop = 0;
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
    if (i) { var w = hgt * a.w / a.h; ground(x, floor, w * 0.5, 0.8); cx.drawImage(i, x - w / 2, floor - hgt, w, hgt); return; }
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
    if (i) { var w = hgt * a.w / a.h; ground(x, floor, w * 0.45, 0.8); cx.drawImage(i, x - w / 2, floor - hgt, w, hgt); return; }
    cx.fillStyle = "#B5573A"; cx.fillRect(x - hgt * 0.2, floor - hgt * 0.35, hgt * 0.4, hgt * 0.35);
    cx.fillStyle = st === "ok" ? "#3E8A3A" : st === "meh" ? "#8A9A3A" : "#9A7A3A";
    for (var k = 0; k < 5; k++) { cx.beginPath(); cx.ellipse(x + (k - 2) * hgt * 0.12, floor - hgt * (0.55 + (k % 2) * 0.15), hgt * 0.09, hgt * 0.22, (k - 2) * 0.4, 0, 7); cx.fill(); }
  }
  // The plant always lives on a little side table, and the fish in a bowl on one; dogs and cats get a bed.
  // That way they belong to the room instead of standing on the floor like props.
  function sideTable(x, floor) {
    var a = (MT.ART || {})["prop-sidetable"], i = img("prop-sidetable"), th = 150, tw = a ? th * a.w / a.h : 200;
    if (i) { ground(x, floor, tw * 0.5, 0.7); cx.drawImage(i, x - tw / 2, floor - th, tw, th); }
    else { cardboard(x - tw / 2, floor - th, tw, th, CARD_L); }
    return floor - th + 6;
  }
  function potted(p, x, floor) { plant(p.kind, x, sideTable(x, floor), 190, p.health); }
  function fishbowl(x, floor) {
    var top = sideTable(x, floor), a = (MT.ART || {})["prop-fishbowl"], i = img("prop-fishbowl"), h = 120, w = a ? h * a.w / a.h : 140;
    if (i) cx.drawImage(i, x - w / 2, top - h, w, h); else critter("fish", x, top, 110);
  }
  function petBed(kind, x, floor) {
    var key = "petbed-" + kind, a = (MT.ART || {})[key], i = img(key), h = 140, w = a ? h * a.w / a.h : 220;
    if (i) { ground(x, floor, w * 0.5, 0.8); cx.drawImage(i, x - w / 2, floor - h, w, h); } else critter(kind, x, floor, 140);
  }
  function item(id, x, floor, hgt, wall) {
    var key = "item-" + id, a = (MT.ART || {})[key], i = img(key);
    if (i) { var w = hgt * a.w / a.h; if (!wall) ground(x, floor, w * 0.55, 0.7); cx.drawImage(i, x - w / 2, floor - hgt, w, hgt); return w; }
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
    var floor = scene.floor || 910, L = layout(key, scene);
    if (scene.items && scene.items.length) roomItems(scene.items, floor);
    if (scene.plant) potted(scene.plant, W * L.plant, floor - 4);
    if (scene.pet === "fish") fishbowl(W * L.pet, floor - 4);
    if (scene.pick) hots = [];
    (scene.actors || []).forEach(function (a, n) {
      var hh = a.h || 520, x = W * L.actors[n];
      puppet(a.look, x, floor, hh, a.face || (L.actors[n] < L.mid ? 1 : -1), n, scene.pick && scene.sel !== n);
      if (scene.pick) {
        hots.push({ x: x - 150, y: floor - hh - 20, w: 300, h: hh + 40, id: n });
        if (scene.sel === n) tag(a.name || "", x, floor - hh - 50, 34, "#FFC845");
      }
    });
    // The pet sits a step in front of everyone, so it never hides behind (or floats on) the furniture.
    if (scene.pet && scene.pet !== "fish") petBed(scene.pet, W * L.pet, floor + 40);
    if (scene.sel != null && hots.length && !scene.pick) selBox(hots[scene.sel]);
  };

  // The clear stretch of floor in each room picture, as fractions of the width (measured at the feet line).
  // People, the pet and the plant are laid out inside it; anything outside is furniture.
  var SPOTS = {
    "home-hometown": [0.36, 0.72], "home-collegeville": [0.43, 0.71], "home-brickport": [0.42, 0.71], "home-twangville": [0.32, 0.9],
    "home-rustwater": [0.38, 0.64], "home-sunsprawl": [0.42, 0.9], "home-drywells": [0.44, 0.88],
    "odd-hometown": [0.32, 0.61], "odd-collegeville": [0.35, 0.67], "odd-brickport": [0.45, 0.75], "odd-twangville": [0.22, 0.57],
    "odd-rustwater": [0.32, 0.62], "odd-sunsprawl": [0.15, 0.75], "odd-drywells": [0.22, 0.58],
    "work-office": [0.4, 0.8], "work-counter": [0.46, 0.88], "hang-bar": [0.46, 0.88],
    "empty-apartment": [0.33, 0.69], "empty-house": [0.33, 0.69], "empty-loft": [0.33, 0.69]
  };
  // Left to right: the plant, the people, the pet. Widths are in shares of the span; a crowded span
  // squeezes everyone together rather than spilling onto the bed.
  function layout(key, sc) {
    var sp0 = sc.spot || SPOTS[key] || [0.25, 0.75], sp = [sp0[0] + 0.015, sp0[1] - 0.015], acts = sc.actors || [], parts = [];
    if (sc.plant) parts.push(["plant", 0.1]);
    acts.forEach(function (a, n) { parts.push(["a" + n, 0.11]); });
    if (sc.pet) parts.push(["pet", sc.pet === "fish" ? 0.1 : 0.12]);
    var need = parts.reduce(function (t, p) { return t + p[1]; }, 0), room = sp[1] - sp[0];
    var k = Math.min(1, room / Math.max(need, 0.01)), gap = need * k < room ? (room - need * k) / (parts.length + 1) : 0;
    var x = sp[0] + gap, out = { actors: [], mid: (sp[0] + sp[1]) / 2 };
    parts.forEach(function (p) {
      var c = x + p[1] * k / 2; x += p[1] * k + gap;
      if (p[0] === "plant") out.plant = c; else if (p[0] === "pet") out.pet = c; else out.actors[+p[0].slice(1)] = c;
    });
    if (acts.length) out.mid = acts.length > 1 ? (out.actors[0] + out.actors[acts.length - 1]) / 2 : out.actors[0] + (out.pet != null ? 0.01 : 0);
    return out;
  }

  // Where unpacked things go. Sizes are real-world centimeters (a person is about 170 cm = 520 px up front).
  // Floor things stand along the back wall, a bit smaller because they're farther away; wall things hang.
  var PLACE = {
    mattress: [0, "w", 170], couch: [0, "w", 190], kitchenbox: [0, "w", 50], records: [0, "w", 60], lamp: [0, "h", 150],
    guitar: [0, "h", 100], bike: [0, "w", 165], tv: [0, "w", 95], books: [0, "h", 55], quilt: [0, "w", 70], console: [0, "w", 40],
    airfryer: [0, "h", 38], desk: [0, "h", 105], poster: [1, "h", 75], beanbag: [0, "w", 90], espresso: [0, "h", 38],
    dresser: [0, "h", 105], yogamat: [0, "w", 65], knife: [1, "w", 32], ficus: [0, "h", 150]
  };
  function roomItems(list, floor) {
    var back = floor - 70, k = 3.06 * 0.8, wallY = floor - 300;
    var A = MT.ART || {};
    function size(id) { var p = PLACE[id] || [0, "h", 60], a = A["item-" + id] || { w: 1, h: 1 }; var h = p[1] === "h" ? p[2] * k : p[2] * k * a.h / a.w; return { h: h, w: h * a.w / a.h, wall: p[0] }; }
    var floorL = [], wallL = [];
    list.forEach(function (id) { var z = size(id); z.id = id; (z.wall ? wallL : floorL).push(z); });
    // Floor things fill from both sides toward the middle, keeping the middle clear for people.
    var lx = W * 0.19, rx = W * 0.81;
    floorL.forEach(function (z, n) {
      if (n % 2 === 0) { if (lx + z.w > W * 0.42) return; item(z.id, lx + z.w / 2, back, z.h); lx += z.w + 14; }
      else { if (rx - z.w < W * 0.58) return; item(z.id, rx - z.w / 2, back, z.h); rx -= z.w + 14; }
    });
    wallL.forEach(function (z, n) { item(z.id, W * (0.3 + n * 0.4), wallY + z.h / 2, z.h, true); });
  }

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
    // Pulled over on the near shoulder: your car parked, you standing beside it.
    var spd = scene.speed; scene.speed = 0;
    if (scene.carKind) car(W * 0.7, 1012, 460, scene.carKind);
    scene.speed = spd;
    if (scene.actors) scene.actors.forEach(function (a, n) { puppet(a.look, W * (scene.carKind ? 0.36 - n * 0.09 : a.x), 1018, 360, 1, n); });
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
      var x0 = -(((off % a.w) + a.w) % a.w);
      for (var x = x0; x < W; x += a.w) cx.drawImage(i, Math.floor(x), bottom - a.h, a.w + 1, a.h);
      return a;
    }
    cx.save(); cx.translate(-(off % W), 0); fallback(); cx.translate(W, 0); fallback(); cx.restore();
    return null;
  }
  function car(x, roadY, len, kind) {
    if (MT.ART && !MT.ART["car-" + (kind || "hatch")]) kind = "hatch";   // shipping pods: you still drive your own car
    // With the player driving, use the version of the art with them at the wheel (far side: American cars are left-hand drive).
    // True to size: a box truck is about 1.6 hatchbacks long, a camper van a bit longer than a hatch.
    len *= ({ truck: 1.6, van: 1.12 })[kind] || 1;
    var key = "car-" + (kind || "hatch"), drv = scene.driver && "cab-" + (kind || "hatch") + "-" + scene.driver;
    if (drv && (MT.ART || {})[drv]) key = drv;
    var a = (MT.ART || {})[key], i = img(key);
    var bounce = reduced() ? 0 : Math.sin(t * 13) * 2.5 * (scene.speed || 1);
    var hgt = len * (a ? a.h / a.w : 0.42);
    var spin = (scene.dist || 0) / 40;
    var wheels = a ? (a.wheels || []) : [[0.2, 0.86, 0.17], [0.8, 0.86, 0.17]];
    var top = roadY - hgt;
    if (wheels.length) { var w0 = wheels[0]; top = roadY - (w0[1] * hgt + w0[2] * len / 2); }
    cx.fillStyle = "rgba(0,0,0,.22)"; cx.beginPath(); cx.ellipse(x, roadY, len * 0.46, 10, 0, 0, 7); cx.fill();
    // Wheels go behind the body, so they show through the empty wheel wells and the arches overlap their tops.
    wheels.forEach(function (w) {
      var wx = x - len / 2 + w[0] * len, wy = top + w[1] * hgt, r = w[2] * len / 2 * 0.94;
      var wi = img("wheel");
      cx.save(); cx.translate(wx, wy); cx.rotate(spin);
      if (wi) cx.drawImage(wi, -r, -r, r * 2, r * 2);
      else { cx.fillStyle = "#1E1E1E"; cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill(); cx.fillStyle = "#BBB"; cx.fillRect(-r * 0.5, -r * 0.1, r, r * 0.2); }
      cx.restore();
    });
    if (i) { cx.drawImage(i, x - len / 2, top + bounce, len, hgt); return; }
    var y = top + bounce;
    cx.fillStyle = kind === "truck" ? "#E8E2D2" : kind === "van" ? "#E0A33A" : "#9DB59A";
    cx.beginPath(); cx.roundRect(x - len / 2, y + hgt * 0.3, len, hgt * 0.5, 14); cx.fill();
    cx.beginPath(); cx.roundRect(x - len * 0.3, y, len * 0.55, hgt * 0.4, 18); cx.fill();
    cx.fillStyle = "#BFD8E8"; cx.fillRect(x - len * 0.24, y + hgt * 0.07, len * 0.42, hgt * 0.24);
    cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(x - len / 2, y + hgt * 0.3, len, hgt * 0.5);
  }
  // Each leg looks different: a time of day, a mirrored or shifted backdrop, and landmarks rolling past.
  var LIGHT = {
    morning: ["rgba(255,190,170,.16)", null], day: [null, null], golden: ["rgba(255,170,60,.16)", null],
    dusk: ["rgba(120,60,110,.26)", "rgba(255,120,60,.10)"], night: ["rgba(15,25,70,.5)", null]
  };
  function mirrored(flip, fn) { if (!flip) return fn(); cx.save(); cx.translate(W, 0); cx.scale(-1, 1); fn(); cx.restore(); }
  draw.road = function () {
    var b = MT.BIOMES[scene.biome] || MT.BIOMES.plains, bi = scene.biome, v = scene.variant || 0;
    var dist = scene.dist || 0, saved = dist;
    scene.dist = dist + v * 1777;  // each leg starts somewhere else along the strip
    mirrored(v % 2 === 1, function () {
      if (!drawImg("road-" + bi + "-sky", 0, 0, W, H)) { cx.fillStyle = b.sky; cx.fillRect(0, 0, W, H); }
    });
    var flipFar = v % 2 === 1;
    if (flipFar) { cx.save(); cx.translate(W, 0); cx.scale(-1, 1); scene.dist = -scene.dist; }
    layer("road-" + bi + "-far", 0.12, H * 0.68, function () { hillsBand(b.far, 600, 80, 0.8, 1); });
    if (flipFar) { cx.restore(); scene.dist = -scene.dist; }
    layer("road-" + bi + "-mid", 0.35, H * 0.8, function () { hillsBand(shade(b.ground, -20), 720, 40, 1.6, 4); });
    var g = layer("road-" + bi + "-ground", 1, H, function () {
      cx.fillStyle = b.ground; cx.fillRect(0, 760, W, 320);
      cx.fillStyle = "#6E6E6E"; cx.fillRect(0, 830, W, 130);
      cx.fillStyle = "#E8C84A"; for (var x = 0; x < W; x += 200) cx.fillRect(x, 890, 90, 10);
    });
    var road = 930;
    if (g) { var top = H - g.h, rt = g.roadTop || 0.43, rb = g.roadBot || 0.75; road = top + g.h * (rt + (rb - rt) * 0.72); }
    // Landmarks: sprites made for this biome roll past behind the road, about one per screen.
    var marks = Object.keys(MT.ART || {}).filter(function (k) { return k.indexOf("mark-" + bi + "-") === 0; });
    if (marks.length) {
      var gap = 2300, sp = 0.75, d = scene.dist * sp;
      for (var n = Math.floor(d / gap) - 1; n <= Math.floor((d + W) / gap) + 1; n++) {
        var key = marks[((n * 7 + v * 3) % marks.length + marks.length) % marks.length], ma = MT.ART[key], mi = img(key);
        var mx = n * gap - d + ((n * 613) % 700), mh = ma ? Math.min(420, ma.h) : 0;
        var signX = scene.sign ? W + 400 - scene.signT * (W + 800) : -1e9;
        if (mi && n % 3 !== 2 && Math.abs(mx + (mh * ma.w / ma.h) / 2 - signX) > 520) { var mw = mh * ma.w / ma.h; cx.drawImage(mi, mx, road - 70 - mh, mw, mh); }
      }
    }
    scene.dist = saved;
    if (scene.sign) roadSign(scene.sign, W + 400 - scene.signT * (W + 800), road - 64);
    car(W * 0.42, road, 470, scene.carKind);
    var L = LIGHT[scene.light] || LIGHT.day;
    if (L[0]) { cx.fillStyle = L[0]; cx.fillRect(0, 0, W, H); }
    if (L[1]) { cx.fillStyle = L[1]; cx.fillRect(0, 0, W, H * 0.6); }
    if (scene.radio && MT.radio) MT.radio.draw(cx, H, Math.max(0, (view.ax - view.x) / view.s), { drawImg: drawImg, label: label });
    if (scene.trip) tripBar(scene.trip);
  };
  // A hand-painted wooden sign on two posts, planted on the verge behind the road, like the landmarks.
  function roadSign(text, x, base) {
    cx.save();
    cx.font = "700 40px Rubik, system-ui, sans-serif";
    var words = text.split(" "), lines = [""], maxW = 520;
    words.forEach(function (w) { var tl = lines[lines.length - 1]; if (tl && cx.measureText(tl + " " + w).width > maxW) lines.push(w); else lines[lines.length - 1] = tl ? tl + " " + w : w; });
    var bw = Math.max.apply(null, lines.map(function (l) { return cx.measureText(l).width; })) + 70, bh = lines.length * 50 + 44;
    var top = base - 190 - bh, l = x - bw / 2;
    ground(x, base, bw * 0.45, 0.6);
    [-0.32, 0.32].forEach(function (f) { cx.fillStyle = "#6B4A2B"; cx.fillRect(x + f * bw - 9, top + bh - 10, 18, base - top - bh + 10); cx.fillStyle = "rgba(0,0,0,.18)"; cx.fillRect(x + f * bw + 3, top + bh - 10, 6, base - top - bh + 10); });
    cx.fillStyle = "rgba(0,0,0,.25)"; cx.fillRect(l + 8, top + 10, bw, bh);
    cx.fillStyle = "#C79A62"; cx.fillRect(l, top, bw, bh);
    cx.strokeStyle = "rgba(90,55,25,.45)"; cx.lineWidth = 3;   // plank seams and a frame
    for (var py = top + bh / 3; py < top + bh - 4; py += bh / 3) { cx.beginPath(); cx.moveTo(l + 6, py); cx.lineTo(l + bw - 6, py); cx.stroke(); }
    cx.strokeStyle = "#5A3A1E"; cx.lineWidth = 8; cx.strokeRect(l + 4, top + 4, bw - 8, bh - 8);
    cx.fillStyle = "#3A2412"; cx.textAlign = "center"; cx.textBaseline = "middle";
    lines.forEach(function (ln, n) { cx.fillText(ln, x, top + 22 + 25 + n * 50); });
    cx.restore();
  }
  // The trip so far: the two cities, a little road between them with a notch per leg and a dot per stop,
  // and a tiny copy of your vehicle where you are on it.
  function tripBar(tr) {
    cx.save();
    cx.font = "800 38px Rubik, system-ui, sans-serif";
    var wA = cx.measureText(tr.from).width, wB = cx.measureText(tr.to).width, track = 640, pad = 30, gap = 28;
    var bw = pad + wA + gap + track + gap + wB + pad, bh = 100;
    var mid = W * (scene.focus == null ? 0.5 : scene.focus), bx = Math.max(30, Math.min(W - 30 - bw, mid - bw / 2)), by = 60;
    cx.fillStyle = "#000"; cx.fillRect(bx + 6, by + 6, bw, bh);
    cx.fillStyle = "#FAF7F0"; cx.fillRect(bx, by, bw, bh);
    cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(bx, by, bw, bh);
    var y = by + bh / 2 + 6, x0 = bx + pad + wA + gap, x1 = x0 + track;
    cx.fillStyle = "#1E2328"; cx.textBaseline = "middle"; cx.textAlign = "left";
    cx.fillText(tr.from, bx + pad, y - 6); cx.textAlign = "right"; cx.fillText(tr.to, bx + bw - pad, y - 6);
    // the road
    cx.fillStyle = "#4A4F55"; cx.fillRect(x0, y - 9, track, 18);
    cx.fillStyle = "#FFC845"; for (var dx = x0 + 8; dx < x1 - 12; dx += 28) cx.fillRect(dx, y - 1.5, 14, 3);
    var n = tr.legs, done = Math.min(1, (tr.leg + Math.min(1, tr.frac)) / n);
    cx.fillStyle = "rgba(34,170,58,.55)"; cx.fillRect(x0, y - 9, track * done, 18);
    for (var k = 1; k < n; k++) { var nx = x0 + track * k / n; cx.fillStyle = "#FAF7F0"; cx.fillRect(nx - 2, y - 13, 4, 26); }
    cx.fillStyle = "#1E2328"; cx.fillRect(x0 - 4, y - 16, 6, 32); cx.fillRect(x1 - 2, y - 16, 6, 32);
    (tr.stops || []).forEach(function (st) { var sx = x0 + track * (st + 0.5) / n; cx.fillStyle = "#FF6B57"; cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.beginPath(); cx.arc(sx, y - 24, 8, 0, 7); cx.fill(); cx.stroke(); cx.fillRect(sx - 1.5, y - 17, 3, 8); });
    var key = "car-" + (scene.carKind || "hatch"), ci = img(key), ca = (MT.ART || {})[key], cxp = x0 + track * done;
    if (ci) { var cw = 104, ch = cw * ca.h / ca.w; cx.drawImage(ci, cxp - cw / 2, y - ch + 6, cw, ch); }
    else { cx.fillStyle = "#FF6B57"; cx.fillRect(cxp - 16, y - 20, 32, 18); }
    cx.restore();
  }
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
    // Behind the panel column and any bars: a soft, dim copy of the scene. It's drawn small into a
    // tiny canvas a few times a second, then stretched, which blurs it for free.
    if (scene.type !== "mini" && (view.w < innerWidth - 2 || view.h < innerHeight - 2)) {
      if (!amb) { amb = document.createElement("canvas"); amb.width = 96; amb.height = 54; }
      if (ambScene !== scene || (ambT += dt) > 0.4) {
        ambScene = scene; ambT = 0;
        var real = cx, keep = hots; cx = amb.getContext("2d");
        cx.setTransform(96 / W, 0, 0, 54 / H, 0, 0); cx.fillStyle = "#2B2420"; cx.fillRect(0, 0, W, H);
        try { (draw[scene.type] || draw.title)(); } finally { cx = real; hots = keep; }
      }
      var s2 = Math.max(innerWidth / W, innerHeight / H);
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high";
      cx.drawImage(amb, view.x + view.w / 2 - W * s2 / 2, view.y + view.h / 2 - H * s2 / 2, W * s2, H * s2);
      cx.fillStyle = "rgba(28,22,18,.55)"; cx.fillRect(0, 0, innerWidth, innerHeight);
    }
    cx.save();
    cx.beginPath(); cx.rect(view.ax, view.ay, view.aw, view.ah); cx.clip();
    cx.translate(view.x, view.y); cx.scale(view.s, view.s);
    cx.beginPath(); cx.rect(0, 0, W, H); cx.clip();
    waiting = 0;
    (draw[scene.type] || draw.title)();
    cx.restore();
    // Loading curtain: while a new scene's pictures are still on their way, cover it (no pop-in),
    // then fade it away once everything is there. Gives up after a few seconds and shows what it has.
    age += dt;
    if (waiting > 0 && age < 4) curtain = 1;
    else curtain = Math.max(0, curtain - dt * (reduced() ? 10 : 3.2));
    if (curtain > 0) {
      cx.save(); cx.globalAlpha = curtain;
      cx.fillStyle = "#2B2420"; cx.fillRect(view.ax, view.ay, view.aw, view.ah);
      var lx = view.ax + view.aw / 2, ly = view.ay + view.ah / 2, r = Math.max(16, Math.min(34, view.ah * 0.06));
      var wi = img("wheel");
      cx.translate(lx, ly); cx.rotate(reduced() ? 0 : t * 5);
      if (wi) cx.drawImage(wi, -r, -r, r * 2, r * 2);
      else { cx.strokeStyle = "#EFE7D3"; cx.lineWidth = 4; cx.beginPath(); cx.arc(0, 0, r, 0, 4.7); cx.stroke(); }
      cx.restore();
    }
  }
  // Fetch every picture in the background, a few at a time, so later scenes are usually ready on arrival.
  function preloadAll(first) {
    var keys = Object.keys(MT.ART || {}), order = (first || []).concat(keys.filter(function (k) { return (first || []).indexOf(k) < 0; }));
    var at = 0, busy = 0;
    function next() {
      while (busy < 4 && at < order.length) {
        var k = order[at++]; img(k); var e = imgs[k]; if (!e || e._ok || e._bad) continue;
        busy++;
        (function (e) { var done = function () { busy--; next(); }; e.addEventListener("load", done); e.addEventListener("error", done); })(e);
      }
    }
    next();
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
    set: function (s) { if (s !== scene) age = 0; scene = s; hots = []; return s; },
    get scene() { return scene; },
    frame: frame, hit: hit, toScene: toScene, img: img, preload: preload, preloadAll: preloadAll,
    get loading() { return curtain > 0; },
    helpers: { label: label, tag: tag, cardboard: cardboard, puppet: puppet, item: item, car: car, selBox: selBox, drawImg: drawImg, plant: plant, critter: critter },
    setHots: function (h) { hots = h; },
    get view() { return view; }
  };
  MT.ROOM_SLOTS = [[0.12, 0, 1.2], [0.32, 0, 1], [0.7, 0, 1.1], [0.5, -0.05, 0.8], [0.9, 0, 1], [0.6, 0, 0.9], [0.2, -0.02, 0.8], [0.8, -0.04, 0.8]];
})();
