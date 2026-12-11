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
      e.onerror = function () { e._bad = true; setTimeout(function () { if (imgs[key] === e) delete imgs[key]; }, 5000); };   // a dropped connection: try again
      e.src = a.src;
    }
    if (drawing) { e._seen = clock; if (!e._ok && !e._bad) waiting++; }
    return e._ok ? e : null;
  }
  // Phones run out of memory if every picture of a life stays unpacked (about 8 MB for each full-screen one). Past
  // KEEP_MB, let go of the ones that haven't been on screen lately; they come back from the browser's cache when needed.
  var drawing = false, clock = 0, tidyAt = 0, KEEP_MB = 160;
  function tidy() {
    if (clock < tidyAt) return;
    tidyAt = clock + 3000;
    var A = MT.ART || {}, sum = 0, keys = Object.keys(imgs).filter(function (k) { return imgs[k]._seen && imgs[k]._ok && A[k]; });
    keys.forEach(function (k) { sum += A[k].w * A[k].h * 4 / 1e6; });
    if (sum < KEEP_MB) return;
    keys.sort(function (a, b) { return imgs[a]._seen - imgs[b]._seen; });
    for (var i = 0; i < keys.length && sum > KEEP_MB * 0.7; i++) {
      var k = keys[i], e = imgs[k]; if (clock - e._seen < 8000) break;
      sum -= A[k].w * A[k].h * 4 / 1e6; e.onload = e.onerror = null; delete imgs[k]; e.removeAttribute("src");
    }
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
  // The menu takes a column on the right only when that leaves the scene bigger: on screens at least
  // 6:5 wide, or short landscape phones. Squarer screens stack the scene on top, full width, with the
  // menu below. The same test is in css/game.css (min-aspect-ratio: 6/5).
  function sideLayout() {
    var vw = innerWidth, vh = innerHeight;
    return vw > vh && (vh <= 520 || vw / vh >= 1.2);
  }
  function sideWidth() {
    var vw = innerWidth, vh = innerHeight;
    if (!sideLayout()) return 0;
    return Math.min(vw * 0.46, vh <= 520 ? 400 : 440) + 20;
  }
  // On every wide screen (laptops, TVs, phones held sideways) the scene fills the whole window, edge to edge,
  // and the menu floats over it: a card on the right, or a bar along the bottom for mini-games. Rooms keep
  // their people out from under the card. The map fits whole on its table, and each mini-game says which part
  // of its picture must stay in view (MT.mini.safe).
  // Where the board sits inside the map art, past its wood rim (scene units).
  var MAP_BOARD = { x: 64, y: 34, w: 1792, h: 1014 };
  function coverLayout() {
    var vw = innerWidth, vh = innerHeight;
    return sideLayout() && (vh <= 520 || vw / vh <= 2.4) && !scene.full && scene.type !== "mini";
  }
  // A mini-game on a wide screen: fill the window, unless that would push something you need off the edge or
  // under the bar; then pull back just enough, and a soft copy of the picture fills the rest.
  function miniView() {
    var vw = innerWidth, vh = innerHeight, r = MT.mini.safe(), keep = document.body.classList.contains("keep"), room = vh - MT.mini.barSpace();
    var s = Math.min(Math.max(vw / W, vh / H), vw / (r[2] - r[0]), room / (r[3] - r[1])), w = W * s, h = H * s;
    function place(size, win, a, b, end) {   // a..b must land inside 0..end; otherwise centered, with no gap if it can be helped
      var p = Math.max(-a * s, Math.min(end - b * s, (win - size) / 2));
      return size >= win ? Math.max((keep || innerHeight <= 520 ? end : win) - size, Math.min(0, p)) : p;   // a gap behind an always-open bar doesn't show
    }
    view = { x: place(w, vw, r[0], r[2], vw), y: place(h, vh, r[1], r[3], room), s: s, w: w, h: h, ax: 0, ay: 0, aw: vw, ah: vh, freeL: 0, freeR: 1 };
  }
  // The part of the scene that's on screen right now, in scene units.
  function seen() {
    return { l: Math.max(0, -view.x / view.s), t: Math.max(0, -view.y / view.s), r: Math.min(W, (innerWidth - view.x) / view.s), b: Math.min(H, (innerHeight - view.y) / view.s) };
  }
  function computeView() {
    if (scene.type === "mini" && sideLayout() && MT.mini.active()) { document.body.classList.remove("inworld"); miniView(); return; }
    var inworld = coverLayout() && scene.type === "street";
    if (document.body.classList.contains("inworld") !== inworld) document.body.classList.toggle("inworld", inworld);
    if (coverLayout()) {
      var cw = innerWidth, ch = innerHeight, cs = Math.max(cw / W, ch / H), csw = W * cs, csh = H * cs, short = ch <= 520, free = cw - sideWidth();
      var place = function (fx, mid) { return Math.min(0, Math.max(mid - csw * fx, cw - csw)); };
      var cxv = place(scene.focus == null ? 0.5 : scene.focus, cw / 2);
      view = { x: cxv, y: (ch - csh) * (short ? 0.8 : 0.5), s: cs, w: csw, h: csh, ax: 0, ay: 0, aw: cw, ah: ch };
      view.freeL = -cxv / csw; view.freeR = (free - cxv) / csw;
      if (scene.type === "street") {
        // Every building has to stay in view: fit the width, keep the road on the bottom edge (the sky's
        // soft copy fills any space above), and on very wide screens trim a little sky, then a little road.
        cs = cw / W; csw = cw; csh = H * cs;
        view = { x: 0, y: csh <= ch ? ch - csh : Math.max(ch - csh, -0.12 * csh), s: cs, w: csw, h: csh, ax: 0, ay: 0, aw: cw, ah: ch, freeL: 0, freeR: 1 };
      }
      if (scene.type === "map") {
        // The whole map has to be seen: it lies on the table, fitted into the space left of the card and
        // below the meters; the table fills the rest of the window.
        var hudEl = document.getElementById("hud"), topM = short ? 8 : hudEl && !hudEl.hidden ? hudEl.getBoundingClientRect().bottom + 10 : 20, m = short ? 8 : 24;
        // Fit the board itself (the map art's wood rim is cut off), then place the scene around it.
        var B = MAP_BOARD;
        cs = Math.min((free - 2 * m) / B.w, (ch - topM - m) / B.h); csw = W * cs; csh = H * cs;
        view = { x: m + (free - 2 * m - B.w * cs) / 2 - B.x * cs, y: topM + (ch - topM - m - B.h * cs) / 2 - B.y * cs, s: cs, w: csw, h: csh, ax: 0, ay: 0, aw: cw, ah: ch, freeL: 0, freeR: 1, board: true };
        return;
      }
      if (scene.type === "room" && scene.actors && scene.actors.length) {
        cxv = place(layout(scene.key, scene).mid, free / 2);
        view.x = cxv; view.freeL = -cxv / csw; view.freeR = (free - cxv) / csw;
      }
      return;
    }
    var vw = innerWidth, vh = innerHeight, portrait = !sideLayout(), top = 0, left = 0, right = vw - sideWidth(), bottom = vh;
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
    view = { x: x, y: y, s: s, w: sw, h: sh, ax: left, ay: top, aw: aw, ah: ah, freeL: 0, freeR: 1 };
  }

  // ---------- Drawing helpers ----------
  var CARD = "#C9A97A", CARD_D = "#9C7C52", CARD_L = "#E2C89C";
  function label(text, x, y, size, color, align, weight) {
    cx.font = (weight || 700) + " " + size + "px Rubik, system-ui, sans-serif";
    cx.textAlign = align || "center"; cx.textBaseline = "middle";
    cx.fillStyle = color || "#1E2328"; cx.fillText(text, x, y);
  }
  var soft = false;   // drawing the blurred copy behind the scene: leave the words out
  function tag(text, x, y, size, bg) {
    if (soft) return { x: x, y: y, w: 0, h: 0 };
    cx.font = "700 " + size + "px Rubik, system-ui, sans-serif";
    var w = cx.measureText(text).width + size * 0.9, h = size * 1.55;
    if (scene.type === "mini") {   // a label never runs off the screen
      var v = seen(); x = Math.max(v.l + w / 2 + 8, Math.min(v.r - w / 2 - 14, x)); y = Math.max(v.t + h / 2 + 8, Math.min(v.b - h / 2 - 14, y));
    }
    cx.fillStyle = "#000"; cx.fillRect(x - w / 2 + 6, y - h / 2 + 6, w, h);
    cx.fillStyle = bg || "#FAF7F0"; cx.fillRect(x - w / 2, y - h / 2, w, h);
    cx.lineWidth = 4; cx.strokeStyle = "#000"; cx.strokeRect(x - w / 2, y - h / 2, w, h);
    label(text, x, y + 1, size);
    return { x: x - w / 2, y: y - h / 2, w: w, h: h };
  }
  // A mini-game's score: bottom left on wide screens, across from the menu bar; where the game says otherwise.
  function score(text, x, y, size, bg) {
    if (!sideLayout()) { tag(text, x, y, Math.max(size, 12 / view.s), bg); return; }
    size = Math.max(size, 14 / view.s);
    var v = seen();
    if (document.body.classList.contains("keep")) { tag(text, W / 2, v.t + 40 / view.s, size, bg); return; }   // the bar is in the way down there
    tag(text, v.l, (innerHeight - 34 - view.y) / view.s, size, bg);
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
  // The cast's frames: everyone ages with the chapters (22, 26, 30, 34 and 38 looks), the player wears a mood
  // (happy after good news, tired when sanity runs low) and everybody blinks now and then. Every frame is
  // the same pose and outline, so swapping them never jumps. Missing frames fall back to the plain puppet.
  var cast = { chapter: 1, you: null, mood: null, until: 0 };
  function frameOf(look, ph, mood) {
    var A = MT.ART || {}, base = "pup-" + look, ag = cast.chapter >= 6 ? "-38" : cast.chapter === 5 ? "-34" : cast.chapter >= 3 ? "-30" : cast.chapter === 2 ? "-26" : "";
    if (/^k\d/.test(look)) ag = "";   // kids have their own looks for each age
    if (ag && A[base + ag]) base += ag;
    var m = !reduced() && ((t + ph * 1.37) % 4.3) < 0.14 ? "blink" : mood;
    return m && A[base + "-" + m] ? base + "-" + m : base;
  }
  // Kids stand shorter than grown-ups: a kid, a toddler, a baby sitting on the floor.
  function kidScale(look) { return !/^k\d/.test(look || "") ? 1 : /-baby$/.test(look) ? 0.3 : /-toddler$/.test(look) ? 0.42 : 0.6; }
  MT.kidScale = kidScale;
  function puppet(look, x, floor, hgt, face, bob, dim, mood) {
    hgt *= kidScale(look);
    var ph = (bob || 0) * 1.7;
    if (mood === undefined && look === cast.you) mood = cast.until > Date.now() ? "happy" : cast.mood;
    var key = frameOf(look, bob || 0, mood), a = (MT.ART || {})[key], i = img(key);
    if (!i) { key = "pup-" + look; a = (MT.ART || {})[key]; i = img(key); }
    // A slow weight shift from the ankles (the soles stay planted); no squash and stretch.
    var sway = reduced() ? 0 : Math.sin(t * 0.55 + ph) * 0.012 + Math.sin(t * 1.3 + ph) * 0.003;
    if (i) {
      var w = hgt * (a.w / a.h);
      ground(x, floor, w * 0.5);
      cx.save(); cx.translate(x, floor); cx.rotate(sway);
      if (dim) cx.filter = "brightness(0.72) saturate(0.7)";
      if (face < 0) cx.scale(-1, 1);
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
  // The plant, and the fish's bowl, come with their own little side table in one picture, so the pot always
  // sits on the tabletop. Sized by the table (45 cm across the legs); k is pixels per cm at that spot.
  function potted(key, x, floor, k) {
    var a = (MT.ART || {})[key], i = img(key);
    if (!i) return 45 * k;
    var lg = a.legs || [0.1, 0.9], w = 55 * k / (lg[1] - lg[0]), h = w * a.h / a.w;
    ground(x, floor, 55 * k * 0.6, 0.7);
    cx.drawImage(i, x - w * (lg[0] + lg[1]) / 2, floor - h, w, h);
    return w;
  }
  function plantKey(p) { var k = "potted-" + p.kind + (p.health > 40 ? "" : "-sad"); return (MT.ART || {})[k] ? k : "potted-" + p.kind; }
  function petBed(kind, x, floor, k) {
    var key = "petbed-" + kind, a = (MT.ART || {})[key], i = img(key), w = 62 * k, h = a ? w * a.h / a.w : w * 0.6;
    if (i) { ground(x, floor, w * 0.5, 0.8); cx.drawImage(i, x - w / 2, floor - h, w, h); } else critter(kind, x, floor, h);
    return w;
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

  // A city street in its season (spring, summer, fall), if that art is there.
  function streetKey() {
    var k = "street-" + scene.city + (scene.season ? "-" + scene.season : "");
    return (MT.ART || {})[k] ? k : "street-" + scene.city;
  }
  // Petals in spring, leaves in fall and snow in winter drift across the street. Still with reduced motion.
  function drift(kind) {
    var snow = kind === "winter";
    var cols = snow ? ["#FFFFFF", "#F2F5F8", "#E4EAF0"] : kind === "spring" ? ["#F6D6E0", "#FBEFF2", "#EDB8C8"] : ["#D8692A", "#E59A2E", "#B8452A", "#C98A2B"];
    var n = snow ? 60 : kind === "spring" ? 26 : 20, tt = reduced() ? 0 : t;
    cx.save();
    for (var i = 0; i < n; i++) {
      var sp = 40 + (i * 37) % 50, x = ((i * 397 + tt * (60 + (i * 13) % 50)) % (W + 200)) - 100;
      var y = ((i * 211 + tt * sp) % (H + 100)) - 50, a = tt * (1 + (i % 3)) + i;
      x += Math.sin(tt * 1.3 + i) * 30;
      cx.save(); cx.translate(x, y); cx.rotate(a); cx.fillStyle = cols[i % cols.length];
      if (snow) cx.globalAlpha = 0.85;
      cx.beginPath(); if (snow) cx.arc(0, 0, 3 + (i % 3) * 1.5, 0, 7); else if (kind === "spring") cx.ellipse(0, 0, 7, 4.5, 0, 0, 7); else cx.ellipse(0, 0, 11, 6, 0, 0, 7);
      cx.fill(); cx.restore();
    }
    cx.restore();
  }
  draw.street = function () {
    var c = MT.CITIES[scene.city];
    backdrop(streetKey(), function () {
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
      tag(names[d], r.x + r.w / 2, Math.max(210, innerHeight <= 520 ? (84 - view.y) / view.s : 0), 34, scene.sel === d ? "#FFC845" : "#FAF7F0");
    }
    if (scene.done) scene.done.forEach(function (d) { if (hots[d]) tag("✓", hots[d].x + hots[d].w - 30, hots[d].y + 40, 30, "#CFF1D5"); });
    // The town's bonus game, on the building it's in, until it's been played this season.
    if (scene.bonus) { var hb = hots[scene.bonusAt]; tag("+ " + scene.bonus, hb.x + hb.w / 2, Math.max(210, innerHeight <= 520 ? (84 - view.y) / view.s : 0) + 58, 26, "#CFF1D5"); }
    // No snowfall in the two warm cities: their winter art is frost and string lights.
    if (scene.season === "spring" || scene.season === "fall" || (scene.season === "winter" && !/^(drywells|sunsprawl|saltair|drizzleton|startupbay)$/.test(scene.city))) drift(scene.season);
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
    var L = layout(key, scene);
    if (scene.items && scene.items.length) roomItems(scene.items, key);
    if (scene.plant) potted(plantKey(scene.plant), L.plant[0], L.plant[1], L.plant[2]);
    if (scene.pet === "fish") potted("potted-fish", L.pet[0], L.pet[1], L.pet[2]);
    if (scene.pick) hots = [];
    (scene.actors || []).forEach(function (a, n) {
      var p = L.actors[n], hh = p[2] * 170, x = p[0];
      puppet(a.look, x, p[1], hh, a.face || (x < L.mid * W ? 1 : -1), n, scene.pick && scene.sel !== n, a.mood);
      if (scene.pick) {
        hots.push({ x: x - hh * 0.3, y: p[1] - hh - 20, w: hh * 0.6, h: hh + 40, id: n });
        if (scene.sel === n) tag(a.name || "", x, p[1] - hh - 50, 34, "#FFC845");
      }
    });
    if (scene.pet && scene.pet !== "fish") petBed(scene.pet, L.pet[0], L.pet[1], L.pet[2]);
    if (scene.sel != null && hots.length && !scene.pick) selBox(hots[scene.sel]);
  };

  // The rooms are built with furniture only along the walls; the front of the floor is an empty stage.
  // FLOORS gives that stage per room as [left, back, right, front], fractions of the scene (test/floors.html
  // marks them by eye). The room sets share one camera: the horizon sits at y 476 and the open front of the box
  // is 810 px tall at y 950, so a 170 cm person standing at y is personAt(y) px tall.
  var FLOORS = { _: [0.14, 0.73, 0.86, 0.87] };
  function personAt(y) { return 0.66 * 810 * (y - 476) / (950 - 476); }
  // Two rows: the plant (on its table) and the people, then the pet a step in front. Left to right in that order,
  // with even gaps; if it gets crowded, the plant tucks in behind the people (it stands a step behind them) and
  // the gaps shrink, but people never overlap each other or the pet.
  function layout(key, sc) {
    var f = sc.spot || FLOORS[key] || FLOORS._, x0 = Math.max(f[0], (view.freeL || 0) + 0.02) * W, x1 = Math.min(f[2], (view.freeR || 1) - 0.03) * W, yb = f[1] * H, yf = f[3] * H, d = yf - yb;
    var rows = { plant: yb + d * 0.55, a: yb + d * 0.62, pet: yb + d * 0.96 };
    var acts = sc.actors || [], parts = [], A = MT.ART || {};
    function kAt(y) { return personAt(y) / 170; }
    if (sc.plant) { var pa = A[plantKey(sc.plant)] || { w: 1, h: 1, legs: [0, 1] }; parts.push({ id: "plant", y: rows.plant, w: 55 * kAt(rows.plant) / ((pa.legs || [0, 1])[1] - (pa.legs || [0, 1])[0]) * 0.8 }); }
    acts.forEach(function (a, n) { var pp = A["pup-" + a.look] || { w: 0.5, h: 1 }; parts.push({ id: n, y: rows.a, w: personAt(rows.a) * kidScale(a.look) * pp.w / pp.h * 0.85 }); });
    if (sc.pet) { var py = sc.pet === "fish" ? rows.plant : rows.pet; parts.push({ id: "pet", y: py, w: (sc.pet === "fish" ? 60 : 62) * kAt(py) }); }
    var sum = parts.reduce(function (s2, p) { return s2 + p.w; }, 0), room = x1 - x0;
    if (sum > room && sc.plant) { sum -= parts[0].w; parts[0].tuck = true; }
    var gap = Math.max(0, (room - sum) / (parts.length + 1)), x = x0 + gap, out = { actors: [] };
    parts.forEach(function (p) {
      var c;
      if (p.tuck) c = x0 + p.w / 2;
      else { c = x + p.w / 2; x += p.w + gap; }
      var e = [c, p.y, kAt(p.y)];
      if (p.id === "plant") out.plant = e; else if (p.id === "pet") out.pet = e; else out.actors[p.id] = e;
    });
    out.mid = acts.length ? (out.actors[0][0] + out.actors[acts.length - 1][0]) / 2 / W : (f[0] + f[2]) / 2;
    return out;
  }

  // Where unpacked things go. Sizes are real-world centimeters (a person is about 170 cm = 520 px up front).
  // Floor things stand along the back wall, a bit smaller because they're farther away; wall things hang.
  var PLACE = {
    mattress: [0, "w", 170], couch: [0, "w", 190], kitchenbox: [0, "w", 50], records: [0, "w", 60], lamp: [0, "h", 150],
    guitar: [0, "h", 100], bike: [0, "w", 165], tv: [0, "w", 95], books: [0, "h", 55], quilt: [0, "w", 70], console: [0, "w", 40],
    airfryer: [0, "h", 38], desk: [0, "h", 105], poster: [1, "h", 75], beanbag: [0, "w", 90], espresso: [0, "h", 38],
    dresser: [0, "h", 105], yogamat: [0, "w", 65], knife: [1, "w", 32], ficus: [0, "h", 150],
    yearbook: [0, "h", 40], totes: [0, "h", 60], mug: [0, "h", 22], boots: [0, "h", 50], leafblower: [0, "h", 90], crystal: [0, "h", 45],
    lanyard: [1, "h", 50], generator: [0, "h", 70], canoe: [0, "w", 230], skis: [0, "h", 160], raincoat: [1, "h", 90], options: [1, "h", 60], starter: [0, "h", 40]
  };
  // Unpacked things stand along the back wall, behind everyone, sized for that depth.
  function roomItems(list, key) {
    var f = FLOORS[key] || FLOORS._, back = f[1] * H - 40, k = personAt(back) / 170, wallY = back - 260 * k / 2.4;
    var A = MT.ART || {};
    function size(id) { var p = PLACE[id] || [0, "h", 60], a = A["item-" + id] || { w: 1, h: 1 }; var h = p[1] === "h" ? p[2] * k : p[2] * k * a.h / a.w; return { h: h, w: h * a.w / a.h, wall: p[0] }; }
    var floorL = [], wallL = [];
    list.forEach(function (id) { var z = size(id); z.id = id; (z.wall ? wallL : floorL).push(z); });
    var lx = W * Math.max(0.3, (view.freeL || 0) + 0.04), rx = W * Math.min(0.7, (view.freeR || 1) - 0.04);
    floorL.forEach(function (z, n) {
      if (n % 2 === 0) { if (lx + z.w > rx) return; item(z.id, lx + z.w / 2, back, z.h); lx += z.w + 10; }
      else { if (rx - z.w < lx) return; item(z.id, rx - z.w / 2, back, z.h); rx -= z.w + 10; }
    });
    var wl = lx / W, wr = rx / W;
    wallL.forEach(function (z, n) { item(z.id, W * (wl + (wr - wl) * (n + 0.5) / Math.max(2, wallL.length)), wallY, z.h, true); });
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
  // Who rides along, seen through the side windows. The car drives to the right, so this is its passenger side:
  // you're on the far side at the wheel, someone rides in the near front seat, and the rest are in back.
  // front, back: the glass, as points in fractions of the car picture (measured from the art).
  var WINDOWS = {
    hatch: { front: [[0.393, 0.362], [0.54, 0.362], [0.575, 0.42], [0.603, 0.49], [0.615, 0.565], [0.393, 0.565]],
      back: [[0.135, 0.552], [0.185, 0.4], [0.225, 0.362], [0.355, 0.362], [0.355, 0.555]] },
    van: { front: [[0.693, 0.232], [0.838, 0.232], [0.845, 0.405], [0.693, 0.408]], back: [[0.13, 0.235], [0.365, 0.235], [0.365, 0.405], [0.13, 0.405]] },
    truck: { front: [[0.674, 0.372], [0.728, 0.372], [0.755, 0.41], [0.778, 0.47], [0.778, 0.55], [0.676, 0.55]], back: null }
  };
  function riders(kind, x0, y0, len, hgt, out) {
    var R = scene.riders || {}, WN = WINDOWS[kind] || WINDOWS.hatch, A = MT.ART || {};
    function pane(pts, fn) {
      var xs = pts.map(function (p) { return x0 + p[0] * len; }), ys = pts.map(function (p) { return y0 + p[1] * hgt; });
      var l = Math.min.apply(null, xs), top = Math.min.apply(null, ys), w = Math.max.apply(null, xs) - l, h = Math.max.apply(null, ys) - top;
      cx.save(); cx.beginPath(); pts.forEach(function (p, n) { cx[n ? "lineTo" : "moveTo"](xs[n], ys[n]); }); cx.closePath(); cx.clip();
      fn(l, top, w, h); cx.restore();
    }
    // A picture with the point (ax, ay) of it, as fractions, placed at (px, py).
    function put(key, px, py, h, ax, ay, dim) {
      var a = A[key], im = img(key); if (!a || !im) return;
      var w = h * a.w / a.h;
      if (dim) cx.filter = "brightness(" + dim + ")";
      cx.drawImage(im, px - w * ax, py - h * ay, w, h); cx.filter = "none";
    }
    function animal(px, top, h, big) {
      if (R.pet === "dog") put("pet-dog", px, top + h * 0.12, h * 1.8 * big, 0.83, 0.02);
      else if (R.pet === "cat") put("pet-cat", px, top + h * 0.1, h * 1.2 * big, 0.6, 0.02);
      else if (R.pet === "fish") put("potted-fish", px, top + h, h * 0.75, 0.5, 1);
      out.pet = [px, top];
    }
    var petUp = R.pet && !R.front;   // nobody else up there, so the pet calls shotgun
    if (WN.back) pane(WN.back, function (l, top, w, h) {
      var seats = [];
      if (R.pet && !petUp) seats.push("pet");
      (R.kids || []).slice(0, 2).forEach(function (k) { seats.unshift(k); });
      seats.forEach(function (k, n) {
        var px = l + w * (seats.length === 1 ? 0.68 : seats.length === 2 ? 0.4 + n * 0.4 : 0.3 + n * 0.27);
        if (k === "pet") return animal(px, top, h, 0.95);
        var baby = /-baby$/.test(k);
        put("pup-" + k, px, top + h * (baby ? 0.2 : 0.14), h * (baby ? 1.5 : /-toddler$/.test(k) ? 1.8 : 2.1), 0.5, 0.01);
      });
    });
    pane(WN.front, function (l, top, w, h) {
      if (R.plant) put("plant-" + R.plant, l + w * (kind === "truck" ? 0.82 : 0.9), top + h * 1.02, h * 0.62, 0.5, 1, 0.85);
      put("ride-" + (scene.driver || "you1"), l + w * 0.64, top + h * 0.2, h * 1.35, 0.45, 0, 0.82);   // far side, in the shade
      out.you = [l + w * 0.64, top];
      if (R.front) { put("ride-" + R.front, l + w * 0.24, top + h * 0.1, h * 1.65, 0.5, 0); out.partner = [l + w * 0.27, top]; }
      else if (petUp) animal(l + w * 0.32, top, h, R.pet === "dog" ? 0.72 : 0.95);
    });
    out.partner = out.partner || out.you; out.pet = out.pet || out.you;
  }
  function car(x, roadY, len, kind) {
    if (MT.ART && !MT.ART["car-" + (kind || "hatch")]) kind = "hatch";   // shipping pods: you still drive your own car
    // True to size: a box truck is about 1.6 hatchbacks long, a camper van a bit longer than a hatch.
    len *= ({ truck: 1.6, van: 1.12 })[kind] || 1;
    var key = "car-" + (kind || "hatch");
    var a = (MT.ART || {})[key], i = img(key);
    var hgt = len * (a ? a.h / a.w : 0.42), wh = (a && a.wheels) || [];
    var low = wh.length ? Math.max.apply(null, wh.map(function (w) { return w[1] * hgt + w[2] * len / 2; })) : hgt;
    var top = roadY - low, moving = (scene.speed || 0) > 0;
    var bounce = reduced() || !moving ? 0 : Math.sin(t * 13) * 2 * scene.speed;
    cx.fillStyle = "rgba(0,0,0,.28)"; cx.beginPath(); cx.ellipse(x, roadY - 2, len * 0.47, 11, 0, 0, 7); cx.fill();
    if (i) {
      cx.drawImage(i, x - len / 2, top + bounce, len, hgt);   // the body rides its springs a little
      var spots = {};
      if (scene.type === "road") riders(kind || "hatch", x - len / 2, top + bounce, len, hgt, spots);
      // The wheels stay on the road and turn: each is cut out of the same picture and spun in place.
      var sc2 = i.naturalWidth / a.w;
      if (moving && !reduced()) wh.forEach(function (w) {
        var wx = x - len / 2 + w[0] * len, wy = top + w[1] * hgt, r = w[2] * len / 2 * 0.97;
        var ix = w[0] * a.w * sc2, iy = w[1] * a.h * sc2, ir = w[2] * a.w / 2 * 0.97 * sc2;
        cx.save(); cx.beginPath(); cx.arc(wx, wy, r, 0, 7); cx.clip();
        cx.translate(wx, wy); cx.rotate((scene.dist || 0) / (r * 0.6));
        cx.drawImage(i, ix - ir, iy - ir, ir * 2, ir * 2, -r, -r, r * 2, r * 2);
        cx.restore();
      });
      return { x: x, top: top, len: len, spots: spots };
    }
    var y = top + bounce;
    cx.fillStyle = kind === "truck" ? "#E8E2D2" : kind === "van" ? "#E0A33A" : "#9DB59A";
    cx.beginPath(); cx.roundRect(x - len / 2, y + hgt * 0.3, len, hgt * 0.5, 14); cx.fill();
    cx.beginPath(); cx.roundRect(x - len * 0.3, y, len * 0.55, hgt * 0.4, 18); cx.fill();
    cx.fillStyle = "#BFD8E8"; cx.fillRect(x - len * 0.24, y + hgt * 0.07, len * 0.42, hgt * 0.24);
    cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(x - len / 2, y + hgt * 0.3, len, hgt * 0.5);
    return { x: x, top: top, len: len };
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
    var road = 930, verge = 830;
    if (g) { var top = H - g.h, rt = g.roadTop || 0.43, rb = g.roadBot || 0.75; road = top + g.h * (rt + (rb - rt) * 0.72); verge = top + g.h * rt; }
    var sg = scene.sign ? signPlace() : null;
    // Landmarks: sprites made for this biome roll past behind the road, about one per screen.
    var marks = Object.keys(MT.ART || {}).filter(function (k) { return k.indexOf("mark-" + bi + "-") === 0; });
    if (marks.length) {
      var gap = 2300, sp = 0.75, d = scene.dist * sp;
      for (var n = Math.floor(d / gap) - 1; n <= Math.floor((d + W) / gap) + 1; n++) {
        var key = marks[((n * 7 + v * 3) % marks.length + marks.length) % marks.length], ma = MT.ART[key], mi = img(key);
        var mx = n * gap - d + ((n * 613) % 700), mh = ma ? Math.min(420, ma.h) : 0;
        var mw = ma ? mh * ma.w / ma.h : 0;
        // A roadside sign stands alone: skip any landmark that would end up beside it once the car stops. Those are still
        // off screen when the sign is announced, so nothing pops or turns see-through.
        var toGo = sg ? Math.max(0, scene.signX || 0) : 0, near = sg && Math.abs(mx - toGo * sp + mw / 2 - (sg.x - toGo)) < SIGN_HALF + mw / 2 + 140;
        if (mi && n % 3 !== 2 && !near) cx.drawImage(mi, mx, road - 70 - mh, mw, mh);
      }
    }
    scene.dist = saved;
    // A sign ahead: the car drops back to the left so the sign stands clear in front of it.
    // A sign ahead rolls in with the roadside and stops in the middle of the view; the car eases back to the
    // left as it comes (at least its front half stays on screen). Too narrow for both: the sign is drawn on top.
    var carX = sg ? sg.carX : W * 0.42;
    if (sg && !sg.clash) roadsideSign(scene.sign, sg.x, verge);
    var me = car(carX, road, 470, scene.carKind);
    if (sg && sg.clash) roadsideSign(scene.sign, sg.x, verge);
    if (scene.say && me && sg && sg.k > 0.97) bubble(scene.say, me.x + me.len * 0.3, me.top - 30, sg.x - SIGN_HALF - 20);
    // Chatter: someone in the car says something, or the group chat buzzes.
    else if (scene.chat && me && scene.chat.who !== "phone") {
      var sp = (me.spots && me.spots[scene.chat.who]) || [me.x, me.top];
      bubble(scene.chat.text, sp[0], me.top - 30, sg ? sg.x - SIGN_HALF - 20 : null);
    }
    var L = LIGHT[scene.light] || LIGHT.day;
    if (L[0]) { cx.fillStyle = L[0]; cx.fillRect(0, 0, W, H); }
    if (L[1]) { cx.fillStyle = L[1]; cx.fillRect(0, 0, W, H * 0.6); }
    if (scene.radio && MT.radio) MT.radio.draw(cx, H - Math.max(0, (view.y + view.h - innerHeight) / view.s), Math.max(0, (view.ax - view.x) / view.s), { drawImg: drawImg, label: label });
    if (scene.trip) tripBar(scene.trip);
    if (scene.chat && scene.chat.who === "phone") phone(scene.chat.from, scene.chat.text);
  };
  // A hand-painted wooden sign on two posts, planted on the verge behind the road, like the landmarks.
  // Roadside signs: blank sign art with the words painted on, a little see-through so the grain shows.
  var SIGN_HALF = 270;   // half a sign's width in the scene
  // The blank face of each sign art, as fractions of the picture (measured from the art).
  var FACE_WOOD = { x: 0.13, y: 0.09, w: 0.73, h: 0.43 }, FACE_GREEN = { x: 0.05, y: 0.075, w: 0.9, h: 0.41 };
  var SIGNS = {
    wood: { key: "mark-sign-wood", face: FACE_WOOD, ink: "#5A3418", font: '"Caveat Brush", Rubik, cursive', alpha: 0.9 },
    green: { key: "mark-sign-green", face: FACE_GREEN, ink: "#EEEADC", font: "800 {s}px Overpass, Rubik, sans-serif", alpha: 0.94 }
  };
  // Where the sign stops (the middle of the open view, leaving room for the car's front half), where it is
  // now (scene.signX: how far it still has to roll), and where the car is.
  function signPlace() {
    var fl = (view.freeL || 0) * W, fr = (view.freeR || 1) * W, clen = 470 * (({ truck: 1.6, van: 1.12 })[scene.carKind] || 1);
    var stopX = Math.min(fr - SIGN_HALF - 20, Math.max((fl + fr) / 2, fl + clen * 0.85 + 40 + SIGN_HALF));   // room for most of the car when there is room
    var x = stopX + Math.max(0, scene.signX || 0);
    var k = Math.max(0, Math.min(1, 1 - (x - stopX) / (W * 0.9))); k = k * k * (3 - 2 * k);
    var back = Math.max(fl, Math.min(W * 0.42, stopX - SIGN_HALF - 40 - clen / 2));
    var carX = W * 0.42 + (back - W * 0.42) * k;
    return { x: x, k: k, carX: carX, clash: carX + clen / 2 > x - SIGN_HALF };
  }
  function roadsideSign(sign, x, verge) {
    if (x - SIGN_HALF > W + 40) return;
    // Every stop and small town has a sign of its own, as big as fits the space; the painted boards below stand in until it loads.
    var own = sign.key && (MT.ART || {})[sign.key];
    if (own) {
      var oh = Math.min(540, SIGN_HALF * 2 * own.h / own.w), ow = oh * own.w / own.h;
      if (drawImg(sign.key, x - ow / 2, verge + 4 - oh, ow, oh)) return;
    }
    var kind = sign.town ? SIGNS.green : SIGNS.wood, a = (MT.ART || {})[kind.key];
    var w = SIGN_HALF * 2, h = a ? w * a.h / a.w : w * 0.7, l = x - w / 2, top = verge + 4 - h;
    if (!drawImg(kind.key, l, top, w, h)) { cx.fillStyle = sign.town ? "#1F6B3A" : "#E8DCC0"; cx.fillRect(l, top, w, h * 0.55); }
    var f = kind.face, fx = l + w * f.x, fy = top + h * f.y, fw = w * f.w, fh = h * f.h;
    cx.save(); cx.textAlign = "center"; cx.textBaseline = "middle";
    // Lettering that belongs to the sign: on wood it is paint soaked into the board (multiplied, so the grain
    // and scuffs show through, with a slightly uneven second stroke); on the highway sign it is raised
    // reflective lettering with a hairline shadow, tinted to the scene's light.
    function put(text, tx, ty) {
      if (sign.town) {
        cx.globalAlpha = 0.3; cx.fillStyle = "#06180C"; cx.fillText(text, tx + 1, ty + 2.5);
        cx.globalAlpha = kind.alpha; cx.fillStyle = kind.ink; cx.fillText(text, tx, ty);
      } else {
        cx.globalCompositeOperation = "multiply";
        cx.globalAlpha = 0.9; cx.fillStyle = kind.ink; cx.fillText(text, tx, ty);
        cx.globalAlpha = 0.22; cx.fillText(text, tx + 1.2, ty + 0.8);
        cx.globalCompositeOperation = "source-over";
      }
    }
    var font = function (px) { return kind.font.indexOf("{s}") >= 0 ? kind.font.replace("{s}", px) : px + "px " + kind.font; };
    if (sign.town) {
      var big = 64; cx.font = font(big); while (big > 30 && cx.measureText(sign.town.toUpperCase()).width > fw * 0.92) { big -= 2; cx.font = font(big); }
      cx.font = font(Math.round(big * 0.45)); put("WELCOME TO", fx + fw / 2, fy + fh * 0.2);
      cx.font = font(big); put(sign.town.toUpperCase(), fx + fw / 2, fy + fh * 0.52);
      cx.font = font(Math.round(big * 0.42)); put("POP. " + sign.pop, fx + fw / 2, fy + fh * 0.83);
    } else {
      // Wrap to at most three lines and shrink until it fits the board.
      // Two even lines if it fits big enough, else three; shrink until it fits the board.
      var size, lines, words = String(sign.text || sign).split(" ");
      function wrap(n) {   // split the words into n lines of about equal width
        var total = cx.measureText(words.join(" ")).width, out = [""], k;
        for (k = 0; k < words.length; k++) {
          var tl = out[out.length - 1], next = tl ? tl + " " + words[k] : words[k];
          if (tl && out.length < n && cx.measureText(next).width > total / n * 1.08) out.push(words[k]); else out[out.length - 1] = next;
        }
        return out;
      }
      var fits = function (ls, sz) { return ls.length * sz * 1.05 <= fh * 0.92 && ls.every(function (ln) { return cx.measureText(ln).width <= fw * 0.9; }); };
      search: for (var n = 1; n <= 3; n++) for (size = 58; size >= (n === 1 ? 46 : n === 2 ? 34 : 24); size -= 2) {
        cx.font = font(size); lines = wrap(n);
        if (fits(lines, size)) break search;
      }
      var lh = size * 1.05, y0 = fy + fh / 2 - (lines.length - 1) * lh / 2;
      lines.forEach(function (ln, n) { put(ln, fx + fw / 2, y0 + n * lh); });
    }
    cx.restore();
  }
  // A speech bubble over the car, its tail pointing down at the driver's window.
  function bubble(text, x, y, maxR) {
    cx.save();
    // Shrink to fit the space between the view's left edge and the sign, if there is a limit.
    var room = (maxR || (view.freeR || 1) * W - 40) - ((view.freeL || 0) * W + 30), fs, wrapW, words = text.split(" "), lines, bw, bh;
    for (fs = 44; ; fs -= 4) {
      cx.font = fs + 'px "Caveat Brush", Rubik, cursive'; wrapW = fs * 9.5; lines = [""];
      words.forEach(function (w) { var tl = lines[lines.length - 1]; if (tl && cx.measureText(tl + " " + w).width > wrapW) lines.push(w); else lines[lines.length - 1] = tl ? tl + " " + w : w; });
      bw = Math.max.apply(null, lines.map(function (l) { return cx.measureText(l).width; })) + fs * 1.3; bh = lines.length * fs * 1.05 + fs * 0.8;
      if (bw <= room || fs <= 32) break;
    }
    var l = Math.max((view.freeL || 0) * W + 30, Math.min(x - bw * 0.35, (maxR || (view.freeR || 1) * W - 40) - bw)), top = y - bh;
    x = Math.max(l + 40, Math.min(x, l + bw - 40));
    cx.fillStyle = "#000"; cx.beginPath(); cx.roundRect(l + 6, top + 6, bw, bh, 26); cx.fill();
    cx.fillStyle = "#FFFFFF"; cx.strokeStyle = "#000"; cx.lineWidth = 4;
    cx.beginPath(); cx.roundRect(l, top, bw, bh, 26); cx.fill(); cx.stroke();
    cx.beginPath(); cx.moveTo(x - 18, top + bh - 3); cx.lineTo(x + 6, top + bh + 34); cx.lineTo(x + 22, top + bh - 3); cx.closePath(); cx.fill();
    cx.beginPath(); cx.moveTo(x - 18, top + bh); cx.lineTo(x + 6, top + bh + 34); cx.lineTo(x + 22, top + bh); cx.stroke();
    cx.fillStyle = "#1E2328"; cx.textAlign = "center"; cx.textBaseline = "middle";
    lines.forEach(function (ln, n) { cx.fillText(ln, l + bw / 2, top + fs * 0.4 + fs * 0.525 + n * fs * 1.05); });
    cx.restore();
  }
  // A text from the group chat, as a phone notification in the corner of the view.
  function phone(from, text) {
    cx.save();
    // Keep it on the part of the scene that's actually on screen (a phone held upright sees only the middle).
    var visL = Math.max(0, (view.ax - view.x) / view.s), visR = Math.min(W, visL + (view.aw || innerWidth) / view.s);
    var fs = visR - visL < 1600 ? 48 : 34, fl = Math.max((view.freeL || 0) * W, visL) + 30, bw = Math.min(fs * 18.5, visR - fl - 30);
    var by = 200 + Math.max(0, -view.y / view.s);
    cx.font = "500 " + fs + "px Rubik, system-ui, sans-serif";
    var words = text.split(" "), lines = [""];
    words.forEach(function (w) { var tl = lines[lines.length - 1]; if (tl && cx.measureText(tl + " " + w).width > bw - 60) lines.push(w); else lines[lines.length - 1] = tl ? tl + " " + w : w; });
    var bh = fs * 2.25 + lines.length * fs * 1.2;
    cx.fillStyle = "#000"; cx.fillRect(fl + 6, by + 6, bw, bh);
    cx.fillStyle = "#FAF7F0"; cx.fillRect(fl, by, bw, bh);
    cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(fl, by, bw, bh);
    cx.fillStyle = "#22AA3A"; cx.fillRect(fl, by, 14, bh);
    cx.fillStyle = "#4C5966"; cx.font = "700 " + Math.round(fs * 0.76) + "px Rubik, system-ui, sans-serif"; cx.textAlign = "left"; cx.textBaseline = "top";
    cx.fillText("Group chat · " + from, fl + 34, by + fs * 0.5);
    cx.fillStyle = "#1E2328"; cx.font = "500 " + fs + "px Rubik, system-ui, sans-serif";
    lines.forEach(function (ln, n) { cx.fillText(ln, fl + 34, by + fs * 1.7 + n * fs * 1.2); });
    cx.restore();
  }
  // The trip so far: the two cities, a little road between them with a notch per leg and a dot per stop,
  // and a tiny copy of your vehicle where you are on it.
  // Where the "Age 25 · Town" tag ends, in page pixels.
  function underTag() { var w = document.getElementById("where"); return w ? w.getBoundingClientRect().bottom : 0; }
  function tripBar(tr) {
    cx.save();
    cx.font = "800 38px Rubik, system-ui, sans-serif";
    var wA = cx.measureText(tr.from).width, wB = cx.measureText(tr.to).width, pad = 30, gap = 28;
    // Stay in the part of the scene the menu card leaves free.
    var fl = (view.freeL || 0) * W + 30, fr = Math.min(W, (view.freeR || 1) * W) - 30;
    var track = Math.max(220, Math.min(640, fr - fl - (pad * 2 + wA + wB + gap * 2)));
    var bw = pad + wA + gap + track + gap + wB + pad, bh = 100;
    var mid = W * (scene.focus == null ? 0.5 : scene.focus), bx = Math.max(fl, Math.min(fr - bw, mid - bw / 2)), by = Math.max(60 + Math.max(0, -view.y / view.s), sideLayout() ? ((innerHeight <= 520 ? 54 : underTag() + 12) - view.y) / view.s : 0);   // clear of the arcade link and the age tag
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
    if (ci && ca) { var cw = scene.carKind === "truck" ? 120 : 96, ch = cw * ca.h / ca.w; cx.drawImage(ci, cxp - cw / 2, y - ch + 6, cw, ch); }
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
      // The picked city's whole chain of roads is red; roads out of town are lit.
      var lit = scene.from && (r[0] === scene.from || r[1] === scene.from), path = scene.paths && scene.sel != null && scene.paths[scene.sel], chosen = false;
      if (path) for (var pi = 1; pi < path.length; pi++) if ((r[0] === path[pi - 1] && r[1] === path[pi]) || (r[1] === path[pi - 1] && r[0] === path[pi])) chosen = true;
      cx.strokeStyle = chosen ? "#E0392B" : lit ? "#B84A3A" : "rgba(120,60,40,.35)";
      cx.lineWidth = chosen ? 12 : lit ? 7 : 4; cx.setLineDash(chosen || lit ? [] : [10, 10]);
      cx.beginPath(); cx.moveTo(a.x, a.y);
      cx.quadraticCurveTo((a.x + b.x) / 2 + 30, (a.y + b.y) / 2 - 30, b.x, b.y); cx.stroke();
    });
    cx.setLineDash([]);
    // Flags first, then every label on top, so a neighbor's flag never covers a name. Labels that would
    // overlap one already placed move down below it.
    var ids = Object.keys(MT.CITIES);
    ids.forEach(function (id) {
      var c = MT.CITIES[id], p = mapXY(c);
      var opt = scene.options ? scene.options.indexOf(id) : -1, lived = scene.lived && scene.lived.indexOf(id) >= 0, here = id === scene.from;
      cx.fillStyle = "#000"; cx.fillRect(p.x - 3, p.y - 70, 6, 70);
      cx.fillStyle = here ? "#22AA3A" : opt >= 0 ? "#E0392B" : lived ? "#3DA5F4" : "#9C8C7A";
      cx.beginPath(); cx.moveTo(p.x + 3, p.y - 70); cx.lineTo(p.x + 60, p.y - 55); cx.lineTo(p.x + 3, p.y - 40); cx.fill();
      cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.stroke();
      cx.fillStyle = "#1E2328"; cx.beginPath(); cx.arc(p.x, p.y, 9, 0, 7); cx.fill();
    });
    // Your car parked by the city you're in (the vehicle you moved in last; your hatchback otherwise).
    if (scene.carAt) {
      var cp = mapXY(MT.CITIES[scene.carAt]), ck = "car-" + (scene.carKind && (MT.ART || {})["car-" + scene.carKind] ? scene.carKind : "hatch"), ca = (MT.ART || {})[ck];
      var cw = 130, ch = ca ? cw * ca.h / ca.w : 60;
      if (!drawImg(ck, cp.x - cw - 6, cp.y - ch + 6, cw, ch)) { cx.fillStyle = "#9CB08A"; cx.fillRect(cp.x - cw - 6, cp.y - 40, cw, 34); }
    }
    var placed = [], order = ids.slice().sort(function (a, b) { return (a === scene.from ? -1 : 0) - (b === scene.from ? -1 : 0); });
    order.forEach(function (id) {
      var c = MT.CITIES[id], p = mapXY(c);
      var opt = scene.options ? scene.options.indexOf(id) : -1, here = id === scene.from, size = opt >= 0 || here ? 34 : 26;
      cx.font = "800 " + size + "px Rubik, system-ui, sans-serif";
      var tw = cx.measureText(c.name).width + size * 0.9, th = size * 1.6, ly = p.y + 38;
      for (var tries = 0; tries < 4; tries++) {
        var clash = placed.filter(function (q) { return Math.abs(q.x - p.x) < (q.w + tw) / 2 + 6 && Math.abs(q.y - ly) < (q.h + th) / 2 + 4; })[0];
        if (!clash) break; ly = clash.y + (clash.h + th) / 2 + 6;
      }
      placed.push({ x: p.x, y: ly, w: tw, h: th });
      var r = tag(c.name, p.x, ly, size, opt === scene.sel && opt >= 0 ? "#FFC845" : here ? "#CFF1D5" : "#FAF7F0");
      if (opt >= 0) { r.id = opt; r.x -= 20; r.y -= 110 + (ly - p.y - 38); r.w += 40; r.h += 120 + (ly - p.y - 38); hots.push(r); }
    });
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
      var fs = 40; cx.font = fs + 'px "Caveat Brush", Rubik, cursive';
      while (fs > 22 && cx.measureText("Greetings from " + c.name).width > 290) { fs -= 2; cx.font = fs + 'px "Caveat Brush", Rubik, cursive'; }
      cx.fillStyle = "#2A2A3A"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText("Greetings from " + c.name, 0, 84);
      cx.restore();
    });
  };

  draw.mini = function () { if (MT.mini && MT.mini.draw) MT.mini.draw(cx, W, H, t, api); };

  // ---------- Frame ----------
  function frame(dt) {
    clock = performance.now(); drawing = true;
    try { paint(dt); } finally { drawing = false; }
    tidy();
  }
  function paint(dt) {
    t += dt;
    computeView();
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.fillStyle = "#2B2420"; cx.fillRect(0, 0, innerWidth, innerHeight);
    // Behind the panel column and any bars: a soft, dim copy of the scene. It's drawn small into a
    // tiny canvas a few times a second, then stretched, which blurs it for free.
    // The map lies on a wooden table that fills the window, with a soft shadow under it.
    var table = scene.type === "map" && img("map-table");
    if (table && (view.w < innerWidth - 2 || view.h < innerHeight - 2)) {
      var ts = Math.max(innerWidth / W, innerHeight / H);
      cx.drawImage(table, (innerWidth - W * ts) / 2, (innerHeight - H * ts) / 2, W * ts, H * ts);
      cx.save(); cx.shadowColor = "rgba(0,0,0,.45)"; cx.shadowBlur = 28 * dpr; cx.shadowOffsetY = 10 * dpr;
      if (view.board) { var B = MAP_BOARD; cx.fillStyle = "#3A5A70"; cx.fillRect(view.x + B.x * view.s, view.y + B.y * view.s, B.w * view.s, B.h * view.s); }
      cx.restore();
    } else if ((view.w < innerWidth - 2 || view.h < innerHeight - 2)) {
      if (!amb) { amb = document.createElement("canvas"); amb.width = 96; amb.height = 54; }
      if (ambScene !== scene || (ambT += dt) > 0.4) {
        ambScene = scene; ambT = 0;
        var real = cx, keep = hots; cx = amb.getContext("2d"); soft = scene.type === "mini";
        cx.setTransform(96 / W, 0, 0, 54 / H, 0, 0); cx.fillStyle = "#2B2420"; cx.fillRect(0, 0, W, H);
        try { (draw[scene.type] || draw.title)(); } finally { cx = real; hots = keep; soft = false; }
      }
      var s2 = Math.max(innerWidth / W, innerHeight / H);
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high";
      var bw2 = W * s2, bh2 = H * s2;  // centered on the scene, but always covering the whole window
      cx.drawImage(amb, Math.min(0, Math.max(innerWidth - bw2, view.x + view.w / 2 - bw2 / 2)), Math.min(0, Math.max(innerHeight - bh2, view.y + view.h / 2 - bh2 / 2)), bw2, bh2);
      cx.fillStyle = scene.type === "mini" ? "rgba(28,22,18,.3)" : "rgba(28,22,18,.55)"; cx.fillRect(0, 0, innerWidth, innerHeight);
    }
    // A street with room above it: carry its own sky up to the top edge, as a mirror image of the top of the
    // sky, so it joins without a seam.
    var sky = scene.type === "street" && view.y > 1 && img(streetKey());
    if (sky) {
      var iw = sky.naturalWidth || sky.width, ih = sky.naturalHeight || sky.height, gapSrc = Math.min(ih * 0.3, (view.y + 2) / view.s * ih / H);
      cx.save(); cx.imageSmoothingEnabled = true; cx.translate(0, view.y + 1); cx.scale(1, -1);
      cx.drawImage(sky, 0, 0, iw, gapSrc, view.x, 0, view.w, view.y + 2);
      cx.restore();
    }
    cx.save();
    cx.beginPath(); cx.rect(view.ax, view.ay, view.aw, view.ah); cx.clip();
    cx.translate(view.x, view.y); cx.scale(view.s, view.s);
    cx.beginPath(); if (view.board) cx.rect(MAP_BOARD.x, MAP_BOARD.y, MAP_BOARD.w, MAP_BOARD.h); else cx.rect(0, 0, W, H); cx.clip();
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
  // Fetch pictures in the background, a few at a time, so the next scenes are usually ready on arrival.
  // Only what this part of the life needs is asked for (game.js wantArt), not the whole game: about 34 MB in all.
  var queue = [], queued = {}, busy = 0;
  function want(keys) {
    keys.forEach(function (k) { if (MT.ART && MT.ART[k] && !queued[k]) { queued[k] = 1; queue.push(k); } });
    pump();
  }
  function pump() {
    while (busy < 4 && queue.length) {
      var k = queue.shift(); img(k); var e = imgs[k]; if (!e || e._ok || e._bad) continue;
      busy++;
      (function (e) { var done = function () { busy--; pump(); }; e.addEventListener("load", done); e.addEventListener("error", done); })(e);
    }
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
    init: function (canvas) {
      cv = canvas; cx = cv.getContext("2d"); resize(); addEventListener("resize", resize);
      // In-world lettering (signs, postcards, speech) uses painted and highway faces; the canvas needs them loaded first.
      if (document.fonts && document.fonts.load) { document.fonts.load('40px "Caveat Brush"'); document.fonts.load('800 40px Overpass'); }
    },
    set: function (s) { if (s !== scene) age = 0; scene = s; hots = []; computeView(); return s; },
    cast: function (o) { for (var k in o) cast[k] = o[k]; },
    floors: FLOORS,
    get scene() { return scene; },
    reset: resize, get memory() { return Object.keys(imgs).filter(function (k) { return imgs[k]._seen && imgs[k]._ok; }).reduce(function (s, k) { return s + MT.ART[k].w * MT.ART[k].h * 4 / 1e6; }, 0); },
    frame: frame, hit: hit, toScene: toScene, img: img, preload: preload, want: want,
    get loading() { return curtain > 0; },
    side: sideLayout,
    helpers: { label: label, tag: tag, score: score, cardboard: cardboard, puppet: puppet, item: item, car: car, selBox: selBox, drawImg: drawImg, plant: plant, critter: critter },
    setHots: function (h) { hots = h; },
    get view() { return view; }
  };
  MT.ROOM_SLOTS = [[0.12, 0, 1.2], [0.32, 0, 1], [0.7, 0, 1.1], [0.5, -0.05, 0.8], [0.9, 0, 1], [0.6, 0, 0.9], [0.2, -0.02, 0.8], [0.8, -0.04, 0.8]];
})();
