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
    if (!e && a.sx != null) e = imgs[key] = slice(key, a);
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
  // A puppet's faces share one picture, side by side: cut each out into its own little canvas.
  var sheets = {};
  function slice(key, a) {
    var c = document.createElement("canvas"), s = sheets[a.src];
    c.width = 1; c.height = 1;   // full size only once there's something to put in it
    function cut() { c.width = a.w; c.height = a.h; c.getContext("2d").drawImage(s, a.sx, 0, a.w, a.h, 0, 0, a.w, a.h); c._ok = true; c.dispatchEvent(new Event("load")); }
    if (!s) {
      s = sheets[a.src] = new Image(); s.decoding = "async"; s.src = a.src;
      s.addEventListener("load", function () { s._ok = true; setTimeout(function () { if (sheets[a.src] === s) delete sheets[a.src]; }, 4000); });
      s.addEventListener("error", function () { if (sheets[a.src] === s) delete sheets[a.src]; });
    }
    if (s._ok) cut();
    else {
      s.addEventListener("load", cut);
      s.addEventListener("error", function () { c._bad = true; c.dispatchEvent(new Event("error")); setTimeout(function () { if (imgs[key] === c) delete imgs[key]; }, 5000); });
    }
    return c;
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
  // Moving between scenes: the old picture fades into the new one. shown: how long this scene has been fully on screen.
  var snap = null, fade = 0, shown = 0, react = null;
  function snapshot() {
    if (!cv || !cv.width || reduced()) return;
    if (!snap) snap = document.createElement("canvas");
    if (snap.width !== cv.width || snap.height !== cv.height) { snap.width = cv.width; snap.height = cv.height; }
    snap.getContext("2d").drawImage(cv, 0, 0); fade = 1;
  }
  // A puppet's little performance on top of standing there: walking in, a happy hop, a disappointed slump.
  var lift = 0, tilt = 0;
  function perform(n, dir) {
    lift = tilt = 0; var dx = 0;
    if (reduced()) return 0;
    if (scene.enter && shown < 0.9) {
      var e = Math.min(1, shown / 0.9); e = 1 - (1 - e) * (1 - e);
      dx = -dir * (1 - e) * 330; lift = Math.abs(Math.sin(shown * 15 + n)) * 12 * (1 - e * e); tilt = Math.sin(shown * 15 + n) * 0.045 * (1 - e * e);
    }
    if (react) {
      var q = react.t - n * 0.12;
      if (react.k > 0 && q > 0 && q < 0.7) { lift += Math.abs(Math.sin(q * Math.PI / 0.35)) * 30 * (1 - q / 1.4); }
      if (react.k < 0 && q > 0 && q < 0.8) tilt += Math.sin(q * 16) * 0.03 * (1 - q / 0.8);
    }
    return dx;
  }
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
    var vw = innerWidth, vh = innerHeight, r = MT.mini.safe(), room = vh - MT.mini.barSpace();
    var s = Math.min(Math.max(vw / W, vh / H), vw / (r[2] - r[0]), room / (r[3] - r[1])), w = W * s, h = H * s;
    function place(size, win, a, b, end) {   // a..b must land inside 0..end; otherwise centered, with no gap if it can be helped
      var p = Math.max(-a * s, Math.min(end - b * s, (win - size) / 2));
      return size >= win ? Math.max(end - size, Math.min(0, p)) : p;   // any gap behind the bar gets filled in (see paint)
    }
    view = { x: place(w, vw, r[0], r[2], vw), y: place(h, vh, r[1], r[3], room), s: s, w: w, h: h, ax: 0, ay: 0, aw: vw, ah: vh, freeL: 0, freeR: 1 };
  }
  // The part of the scene that's on screen right now, in scene units.
  function seen() {
    return { l: Math.max(0, (view.ax - view.x) / view.s), t: Math.max(0, (view.ay - view.y) / view.s), r: Math.min(W, (view.ax + view.aw - view.x) / view.s), b: Math.min(H, (view.ay + view.ah - view.y) / view.s) };
  }
  function computeView() {
    if (scene.type === "mini" && sideLayout() && MT.mini.showing()) { document.body.classList.remove("inworld"); miniView(); return; }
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
    // Rooms and stops go right up under the meters (it's only ceiling and sky there); streets and roads start below them.
    var under = portrait && /^(room|stop|end)$/.test(scene.type);
    if (portrait && !under && hud && !hud.hidden) top = hud.getBoundingClientRect().bottom + 4;
    if (scene.full) { top = 0; left = 0; right = vw; bottom = vh; }
    var aw = Math.max(50, right - left), ah = Math.max(50, bottom - top);
    if (scene.type === "mini" && MT.mini.showing()) {
      // Puzzles on an upright phone: zoom in until the part you need fills the width, with the words below.
      var mr = MT.mini.safe(), mh = Math.max(50, vh * 0.58 - top), ms = Math.max(aw / W, Math.min(aw / (mr[2] - mr[0]), mh / (mr[3] - mr[1])));
      mh = Math.min(mh, H * ms);
      view = { x: Math.max(aw - W * ms, Math.min(0, aw / 2 - (mr[0] + mr[2]) / 2 * ms)), y: top + Math.max(mh - H * ms, Math.min(0, mh / 2 - (mr[1] + mr[3]) / 2 * ms)), s: ms, w: W * ms, h: H * ms, ax: 0, ay: top, aw: aw, ah: mh, freeL: 0, freeR: 1 };
      dock(top + mh, vh);
      return;
    }
    // Upright phones: the scene is nearly half the screen tall, cropped at the sides (never past what the scene needs).
    // The map zooms in on the city you're looking at and slides over as you flip through them.
    var can = portrait && !/^(mini|street|title)$/.test(scene.type), crop = scene.type === "road" ? 0.56 : scene.type === "map" ? 0.6 : 0.47;
    var s = can ? Math.max(Math.min(aw / W, ah / H), Math.min(aw / (W * crop), Math.min(ah, vh * (scene.low ? 0.36 : scene.type === "map" ? 0.38 : under ? 0.53 : 0.45)) / H)) : Math.min(aw / W, ah / H);
    if (scene.cover) s = Math.max(aw / W, ah / H);
    var fx = scene.type === "room" ? 0.5 : scene.focus == null ? 0.5 : scene.focus;
    if (scene.type === "map") {
      var want = (120 + fx * (W - 240)) / W;   // mapXY
      slide = slideOf !== scene || reduced() ? want : slide + (want - slide) * 0.16; slideOf = scene; fx = slide;
    }
    var sw = W * s, sh = H * s;
    var x = left + aw / 2 - sw * fx;
    x = Math.min(left, Math.max(x, right - sw));
    if (sw <= aw) x = left + (aw - sw) / 2;
    var y = portrait ? top : top + (ah - sh) / 2;
    view = { x: x, y: y, s: s, w: sw, h: sh, ax: left, ay: top, aw: aw, ah: ah, freeL: can ? (left - x) / sw : 0, freeR: can ? (right - x) / sw : 1 };
    if (portrait) dock(y + sh, vh);
  }
  // Upright screens: the panel is a sheet that starts where the picture ends, so it never jumps about and nothing shows between.
  var docked = -1, slide = 0.5, slideOf = null;
  function dock(y, vh) {
    y = Math.round(Math.min(y, vh - Math.min(260, vh * 0.45)));
    if (y !== docked) { docked = y; document.documentElement.style.setProperty("--dock", y + "px"); }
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
    else if (scene.type === "street") x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 14, x));
    cx.fillStyle = "#000"; cx.fillRect(x - w / 2 + 6, y - h / 2 + 6, w, h);
    cx.fillStyle = bg || "#FAF7F0"; cx.fillRect(x - w / 2, y - h / 2, w, h);
    cx.lineWidth = 4; cx.strokeStyle = "#000"; cx.strokeRect(x - w / 2, y - h / 2, w, h);
    label(text, x, y + 1, size);
    return { x: x - w / 2, y: y - h / 2, w: w, h: h };
  }
  // A mini-game's score: bottom left on wide screens, across from the menu bar; where the game says otherwise.
  var late = null;   // score tags wait here until the strip under the picture has been filled in
  function score(text, x, y, size, bg) {
    if (late) { late.push([text, x, y, size, bg]); return; }
    if (!sideLayout()) { tag(text, x, y, Math.max(size, 12 / view.s), bg); return; }
    size = Math.max(size, 14 / view.s);
    var v = seen();
    if (document.body.classList.contains("keep")) { tag(text, W / 2, v.t + 40 / view.s, size, bg); return; }   // the bar is in the way down there
    // Too long to fit beside the bar? Then it sits just above it.
    var pn = document.getElementById("panel"), pr = pn && !pn.hidden ? pn.getBoundingClientRect() : null;
    cx.font = "700 " + size + "px Rubik, system-ui, sans-serif";
    if (pr && (cx.measureText(text).width + size * 0.9) * view.s + 24 > pr.left) { tag(text, v.l, (pr.top - 30 - view.y) / view.s, size, bg); return; }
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
  var WAIT_LINES = ["Rewinding the tape...", "Untangling the aux cord...", "Looking for parking...", "Buffering. Like the old days.", "Unfolding the map..."], waitLine = "", waitOn = false;
  function frameOf(look, ph, mood) {
    var A = MT.ART || {}, base = "pup-" + look, ag = cast.chapter >= 6 ? "-38" : cast.chapter === 5 ? "-34" : cast.chapter >= 3 ? "-30" : cast.chapter === 2 ? "-26" : "";
    if (/^k\d/.test(look)) ag = "";   // kids have their own looks for each age
    // Some people have fewer looks: use the nearest one they have.
    var tryAges = { "-38": ["-38", "-34", "-30"], "-34": ["-34", "-30", "-38"], "-30": ["-30", "-26"], "-26": ["-26"] }[ag] || [];
    for (var q = 0; q < tryAges.length; q++) if (A[base + tryAges[q]]) { base += tryAges[q]; break; }
    var m = !reduced() && ((t + ph * 1.37) % 4.3) < 0.14 ? "blink" : mood;
    // Whoever the panel has talking moves their mouth for the first few seconds: open, shut, open, with a little
    // unevenness so it reads as words rather than a metronome.
    if (talk && talk.says && talk.look === look && !reduced() && talkT < 2.8 && A[base + "-talk"]) {
      var syl = Math.floor(talkT * 7.5); if ((syl * 7 + 3) % 5 < 3 && syl % 6 !== 5) return base + "-talk";
    }
    return m && A[base + "-" + m] ? base + "-" + m : base;
  }
  // Who the panel's words are about: a name tag over them, plus a speech bubble when they're the one talking.
  // who: { look, name, pet, plant, you, partner, says }. spot: where their head ended up this frame, in page pixels.
  var talk = null, talkT = 0, spot = null;
  function marker(x, top) {
    if (!talk || soft) return;
    var sz = Math.max(34, 13 / view.s), v = seen(), on = talk.says;
    cx.font = "700 " + sz + "px Rubik, system-ui, sans-serif";
    var nw = cx.measureText(talk.name).width, w = nw + sz * (on ? 3 : 1), h = sz * 1.55, hx = x, low = innerWidth < innerHeight ? hudBottom() : 0;
    var ty = Math.max(top - sz * 1.15, v.t + low / view.s + h / 2 + 6);
    x = Math.max(v.l + w / 2 + 10, Math.min(v.r - w / 2 - 16, x));
    hx = Math.max(x - w / 2 + sz, Math.min(x + w / 2 - sz, hx));
    spot = { x: view.x + hx * view.s, y: view.y + top * view.s };
    var l = x - w / 2, b = ty + h / 2;
    cx.fillStyle = "#000"; cx.fillRect(l + 6, b - h + 6, w, h);
    cx.fillStyle = on ? "#FFC845" : "#FAF7F0"; cx.fillRect(l, b - h, w, h);
    cx.lineWidth = 4; cx.strokeStyle = "#000"; cx.strokeRect(l, b - h, w, h);
    if (on) {   // a tail down to their head, and three dots taking turns
      cx.beginPath(); cx.moveTo(hx - sz * 0.35, b - 2); cx.lineTo(hx, b + sz * 0.42); cx.lineTo(hx + sz * 0.35, b - 2); cx.fillStyle = "#FFC845"; cx.fill();
      cx.beginPath(); cx.moveTo(hx - sz * 0.35, b); cx.lineTo(hx, b + sz * 0.42); cx.lineTo(hx + sz * 0.35, b); cx.stroke();
    }
    label(talk.name, on ? l + sz * 0.5 + nw / 2 : x, ty + 1, sz);
    for (var k = 0; on && k < 3; k++) {
      var up = reduced() ? 0 : Math.max(0, Math.sin(t * 6 - k * 0.9)) * sz * 0.22;
      cx.fillStyle = "#1E2328"; cx.beginPath(); cx.arc(l + nw + sz * (1.2 + k * 0.5), ty + sz * 0.08 - up, sz * 0.16, 0, 7); cx.fill();
    }
  }
  // How far down the stats bar reaches over the picture, in page pixels (the tag stays clear of it).
  var hudAt = 0, hudLow = 0;
  function hudBottom() {
    if (t - hudAt > 0.5 || t < hudAt) { hudAt = t; var e = document.getElementById("hud"); hudLow = e && !e.hidden ? Math.max(0, e.getBoundingClientRect().bottom - Math.max(0, view.ay || 0)) : 0; }
    return hudLow;
  }
  // The panel grows a pointer toward whoever is talking, like a speech balloon.
  function panelTail() {
    var p = document.getElementById("panel");
    if (!talk || !talk.says || !spot || p.hidden) return;
    var r = p.getBoundingClientRect(), side = r.left > spot.x + 30, a, b, c;
    // From the side, only when the speaker stands close and level with the words: otherwise the tail just
    // floats beside the buttons, pointing at nobody (the name tag over them already says who's talking).
    if (side && (r.left - spot.x > 140 || spot.y + 30 < r.top + 20 || spot.y + 30 > r.bottom - 90)) return;
    if (side) { var y = Math.max(r.top + 34, Math.min(r.bottom - 34, spot.y + 30)); a = [r.left + 3, y - 14]; b = [r.left - 24, y - 4]; c = [r.left + 3, y + 14]; }
    else { var x = Math.max(r.left + 34, Math.min(r.right - 34, spot.x)); a = [x - 15, r.top + 3]; b = [x, r.top - 22]; c = [x + 15, r.top + 3]; }
    cx.save(); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.fillStyle = "#FAF7F0"; cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.lineJoin = "round";
    cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.lineTo(c[0], c[1]); cx.fill(); cx.stroke(); cx.restore();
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
      cx.save(); cx.translate(x, floor - lift); cx.rotate(sway + tilt);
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
  function potted(key, x, floor, k, bare) {
    var a = (MT.ART || {})[key], i = img(key);
    if (!i) return 45 * k;
    var lg = a.legs || [0.1, 0.9], w = 55 * k / (lg[1] - lg[0]), h = w * a.h / a.w;
    if (!bare) ground(x, floor, 55 * k * 0.6, 0.7);
    cx.drawImage(i, x - w * (lg[0] + lg[1]) / 2, floor - h, w, h);
    return w;
  }
  function plantKey(p) { var k = "potted-" + p.kind + (p.health > 40 ? "" : "-sad"); return (MT.ART || {})[k] ? k : "potted-" + p.kind; }
  function petFrame(base) {
    var A = MT.ART || {};
    if (reduced() || !A[base + "-b"]) return base;
    var c = t % 9.5;
    if (c > 3 && c < 3.22 || c > 3.45 && c < 3.6) return base + "-b";   // a blink, sometimes a double blink
    if (c > 6.4 && c < 8 && A[base + "-c"]) return base + "-c";       // a head tilt or an ear flick
    return base;
  }
  // The goldfish does laps: right, over to the left, up front with its mouth open, and back. Each move is a short
  // cross-fade, so it drifts rather than jumps (only the fish differs between the pictures).
  var FISH = ["potted-fish", "potted-fish", "potted-fish-b", "potted-fish-b", "potted-fish-c"];
  function fishBowl(x, floor, k) {
    var A = MT.ART || {};
    if (reduced() || !A["potted-fish-b"] || !A["potted-fish-c"]) return potted("potted-fish", x, floor, k);
    var u = t / 1.3, n = Math.floor(u) % 5, f = u % 1, a = FISH[n], b = FISH[(n + 1) % 5];
    var w = potted(a, x, floor, k);
    if (a !== b && f > 0.6 && img(b)) { cx.save(); cx.globalAlpha = (f - 0.6) / 0.4; potted(b, x, floor, k, true); cx.restore(); }
    return w;
  }
  function petBed(kind, x, floor, k) {
    var key = petFrame("petbed-" + kind), a = (MT.ART || {})[key], i = img(key), w = 62 * k, h = a ? w * a.h / a.w : w * 0.6;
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
  // Passers-by: a neighbor and a dog on the sidewalk, a bike and a few cars on the road, birds overhead.
  function crossing(v, every, seed) {   // how far along the street something is, or null while it's away
    var span = W + 800, p = (t * v + seed * span) % (every * v + span);
    return p > span ? null : p - 400;
  }
  // A walk (or pedal) cycle from three pictures: stride, passing, the other stride, passing (a little higher on
  // the passing steps). Without the extra pictures, the one picture is used and ok is false.
  function cycle(base, fps) {
    var f = Math.floor(t * fps) % 4, A = MT.ART || {}, key = f === 0 ? base : f === 2 ? base + "-c" : base + "-b";
    var ok = !!(A[base + "-b"] && A[base + "-c"] && img(key));
    return { key: ok ? key : base, ok: ok, bob: ok && f % 2 ? 4 : 0 };
  }
  function passer(key, x, floor, h, dir, bob) {
    var a = (MT.ART || {})[key], i = img(key); if (!a || !i || x == null) return;
    var w = h * a.w / a.h; if (dir < 0) x = W - x;
    ground(x, floor, w * 0.5, 0.7);
    cx.save(); cx.translate(x, floor - (bob || 0)); cx.scale(dir, 1); cx.drawImage(i, -w / 2, -h, w, h); cx.restore();
  }
  // The sparrows: four wing poses (js/artlist.js). Each picture is cropped differently, so each one says how wide
  // it is next to the first, and where the head sits in it (as fractions), so the bird stays put while its wings move.
  var BIRD = { "sprite-bird": [1, 0.845, 0.499], "sprite-bird-mid": [1.101, 0.829, 0.494], "sprite-bird-down": [1.055, 0.796, 0.29], "sprite-bird-glide": [1.075, 0.823, 0.487] };
  var FLAP = ["sprite-bird", "sprite-bird-mid", "sprite-bird-down", "sprite-bird-mid"];
  function sparrow(key, hx, hy, size, tilt) {
    var a = (MT.ART || {})[key], i = img(key), B = BIRD[key];
    if (!a || !i) { key = "sprite-bird"; a = (MT.ART || {})[key]; i = img(key); B = BIRD[key]; if (!a || !i) return; }
    var w = size * B[0], h = w * a.h / a.w;
    cx.save(); cx.translate(hx, hy); cx.rotate(tilt); cx.drawImage(i, -w * B[1], -h * B[2], w, h); cx.restore();
  }
  // A loose little flock crossing the sky. Sparrows fly in bounds: a quick burst of flapping that lifts them,
  // then a short glide with the wings out, sinking a little, then flapping again. Each bird keeps its own time,
  // drifts about in the flock and flies at its own distance.
  function birds(n, y, seed) {
    if (!img("sprite-bird")) return;
    var x0 = crossing(130, 16, seed); if (x0 == null) return;
    for (var k = 0; k < n; k++) {
      var r1 = Math.abs(Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453) % 1, depth = 0.78 + r1 * 0.36;
      var cyc = 1.05 + r1 * 0.35, u = ((t + k * 0.41 + r1 * 3) % cyc) / cyc, flapping = u < 0.62;
      var bob = 9 * Math.cos(u * Math.PI * 2), slope = -Math.sin(u * Math.PI * 2);
      var x = x0 - k * 104 - (k % 2) * 22 + Math.sin(t * 0.6 + k * 2.1) * 14;
      var yy = y + (k % 2) * 44 + Math.sin(t * 0.8 + k * 1.7) * 10 + bob;
      var key = flapping ? FLAP[Math.floor(t * (16 + r1 * 5) + k * 1.3) % 4] : "sprite-bird-glide";
      sparrow(key, x, yy, 66 * depth, -0.1 + slope * 0.09);
    }
  }
  // Each street's sidewalk, far lane and near lane (scene y, where feet and wheels touch).
  var LANES = { _: [928, 996, 1034], brickport: [944, 1020, 1066], hometown: [938, 1010, 1058], drywells: [826, 884, 924], sunsprawl: [862, 950, 1034], twangville: [906, 988, 1054], rustwater: [926, 1000, 1046] };
  // The person you could be dating, standing outside wherever they always are (their tag is drawn with the doors).
  function datePerson() {
    if (!scene.date) return;
    var dx = 40 + scene.date.at * 470 + 420 * 0.72;   // (the doors are laid out after this: 470 apart, 420 wide)
    puppet(scene.date.look, dx, (LANES[scene.city] || LANES._)[0] + 6, 226, -1, 3);
  }
  function eraPasser() {
    var age = MT.nowAge ? MT.nowAge() : 22, A = MT.ART || {};
    var ok = Object.keys(MT.PASSERS || {}).filter(function (k) { return A[k] && MT.inYears(MT.PASSERS[k], age); });
    return MT.pick ? MT.pick(ok, scene.city + age) : null;
  }
  function streetLife() {
    var ln = LANES[scene.city] || LANES._;
    var era = eraPasser(), eh = era && MT.PASSERS[era][2] === "still" ? 170 : 186;
    if (reduced()) { passer("sprite-walker", W * 0.46, ln[0], 180, 1); if (era) passer(era, W * 0.78, ln[0] + 4, eh, 1); datePerson(); return; }
    var s = (String(scene.city).length * 0.37 + (scene.sel == null ? 0 : 0)) % 1, w = crossing(62, 10, s + 0.3), c = crossing(210, 17, s + 0.1);
    birds(4, 150, s);
    var wf = cycle("sprite-walker", 5.2);
    passer(wf.key, w, ln[0], 180, 1, wf.key === "sprite-walker" && !wf.ok ? Math.abs(Math.sin(t * 5)) * 4 : wf.bob);
    // Someone from another decade (js/data.js MT.PASSERS): walks the other way, or stays put if they're busy planking.
    if (era) {
      if (MT.PASSERS[era][2] === "still") passer(era, W * 0.8, ln[0] + 4, eh, 1);
      else {
        // A walk cycle from three pictures: stride, feet passing, the other stride, feet passing (a little higher
        // on the passing steps). Without the extra pictures, the one picture bobs along as before.
        var jog = era === "sprite-pass-jogger", ef = cycle(era, jog ? 3.2 : 6.5);
        passer(ef.key, crossing(jog ? 34 : 58, 13, s + 0.62), ln[0] + 4, eh, -1, ef.ok ? ef.bob : Math.abs(Math.sin(t * (jog ? 2.4 : 5))) * 4);
      }
    }
    datePerson();   // on the sidewalk too, so the traffic passes in front
    passer("sprite-passcar1", crossing(430, 15, s + 0.55), ln[1], 150, -1, Math.sin(t * 20) * 1.2);
    if (scene.season !== "winter") { var cf = cycle("sprite-cyclist", 6); passer(cf.key, c, ln[1] + 14, 190, 1, cf.ok ? 0 : Math.abs(Math.sin(t * 6)) * 2); }
    passer("sprite-passcar2", crossing(380, 19, s + 0.8), ln[2], 162, 1, Math.sin(t * 19) * 1.2);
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
    streetLife();
    hots = [];
    var names = MT.doorNames ? MT.doorNames(scene.city) : ["Home", "Work", "Hangout", c.oddity];
    // Upright phones show the whole street very small: its name tags grow so they can still be read.
    var tk = !sideLayout() ? Math.max(1, 10 / (34 * view.s)) : 1;
    for (var d = 0; d < 4; d++) {
      var r = { x: 40 + d * 470, y: 260, w: 420, h: 660, id: d };
      hots.push(r);
      if (scene.sel === d) selBox(r);
      if (!scene.bare) tag(names[d], r.x + r.w / 2, Math.max(210, innerHeight <= 520 ? (84 - view.y) / view.s : 0), (names[d].length > 26 - (tk > 1 ? 8 : 0) ? 26 : 34) * tk, scene.sel === d ? "#FFC845" : "#FAF7F0");
    }
    if (scene.done) scene.done.forEach(function (d) { if (hots[d]) tag("✓", hots[d].x + hots[d].w - 30, hots[d].y + 40, 30, "#CFF1D5"); });
    // The town's bonus game, on the building it's in, until it's been played this season.
    if (scene.bonus) { var hb = hots[scene.bonusAt]; tag("+ " + scene.bonus, hb.x + hb.w / 2, Math.max(210, innerHeight <= 520 ? (84 - view.y) / view.s : 0) + 58 * tk, 26 * tk, "#CFF1D5"); }
    // The person you could be dating, standing outside wherever they always are.
    if (scene.date) {
      var dr = hots[scene.date.at], dx2 = dr.x + dr.w * 0.72, df = (LANES[scene.city] || LANES._)[0] + 6;
      var dty = Math.max(210, innerHeight <= 520 ? (84 - view.y) / view.s : 0) + (scene.bonus && scene.bonusAt === scene.date.at ? 112 : 58) * tk;
      tag("♥ " + scene.date.name, dr.x + dr.w / 2, dty, 26 * tk, "#FFD3DC");
    }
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
    var things = scene.items && scene.decor && !scene.arrange ? scene.items.concat(scene.decor) : scene.items;
    if (things && things.length) roomItems(things, key);
    var tz = [];   // what can be tapped, back to front (js/game.js touched)
    if (scene.plant) { poke("plant", L.plant[0], L.plant[1], function () { var pw = potted(plantKey(scene.plant), L.plant[0], L.plant[1], L.plant[2]); tz.push({ kind: "plant", x: L.plant[0], y: L.plant[1], w: pw || 120, h: L.plant[2] * 125 }); }); }
    if (scene.pet === "fish") poke("pet", L.pet[0], L.pet[1], function () { var fw = fishBowl(L.pet[0], L.pet[1], L.pet[2]); tz.push({ kind: "pet", x: L.pet[0], y: L.pet[1], w: fw || 120, h: L.pet[2] * 125 }); });
    if (scene.pick) hots = [];
    (scene.actors || []).forEach(function (a, n) {
      var p = L.actors[n], hh = p[2] * 170, x = p[0];
      var fc = a.face || (x < L.mid * W ? 1 : -1), dx = perform(n, fc);
      if (talk && talk.says && talk.look === a.look && !reduced() && talkT < 2.2) lift += Math.abs(Math.sin(talkT * 9)) * 9 * (1 - talkT / 2.2);   // a little bounce as they start talking
      lift += hop("who:" + a.look);
      puppet(a.look, x + dx, p[1], hh, fc, n, scene.pick && scene.sel !== n, a.mood); lift = tilt = 0;
      tz.push({ kind: "who", id: a.look, x: x, y: p[1], w: hh * 0.4 * kidScale(a.look), h: hh * kidScale(a.look) });
      if (scene.pick) {
        hots.push({ x: x - hh * 0.3, y: p[1] - hh - 20, w: hh * 0.6, h: hh + 40, id: n });
        if (scene.sel === n) tag(a.name || "", x, p[1] - hh - 50, 34, "#FFC845");
      }
    });
    if (scene.pet && scene.pet !== "fish") poke("pet", L.pet[0], L.pet[1], function () { var bw3 = petBed(scene.pet, L.pet[0], L.pet[1], L.pet[2]); tz.push({ kind: "pet", x: L.pet[0], y: L.pet[1], w: bw3 || 150, h: L.pet[2] * 70 }); });
    scene.touch = tz; sparks();
    if (talk && !scene.arrange) {
      var me = -1; (scene.actors || []).forEach(function (a, n) { if (talk.look && a.look === talk.look) me = n; });
      if (me >= 0) marker(L.actors[me][0], L.actors[me][1] - L.actors[me][2] * 170 * kidScale(scene.actors[me].look) - 14);
      else if (talk.pet && scene.pet && L.pet) marker(L.pet[0], L.pet[1] - L.pet[2] * (scene.pet === "fish" ? 130 : 62));
      else if (talk.plant && scene.plant && L.plant) marker(L.plant[0], L.plant[1] - L.plant[2] * 125);
    }
    if (scene.sel != null && hots.length && !scene.pick) selBox(hots[scene.sel]);
  };

  // ---------- Tapping things at home ----------
  // poked: what was tapped and when. It wiggles or hops, throws off a few hearts, notes or drops, and may say something.
  var poked = {}, bits = [], said = null, lit = {};
  function pokeAge(id) { var p = poked[id]; return p == null ? 9 : t - p; }
  function hop(id) { var k = pokeAge(id); return k < 0.6 && !reduced() ? Math.abs(Math.sin(k * 10.5)) * 26 * (1 - k / 0.6) : 0; }
  function poke(id, x, y, fn) {
    var k = pokeAge(id); if (k > 0.6 || reduced()) return fn();
    cx.save(); cx.translate(x, y - hop(id)); cx.rotate(Math.sin(k * 26) * 0.06 * (1 - k / 0.6)); cx.translate(-x, -y); fn(); cx.restore();
  }
  function sparks() {
    for (var i = bits.length - 1; i >= 0; i--) {
      var b = bits[i], k = (t - b.t) / 1.5; if (k > 1 || k < -1) { bits.splice(i, 1); continue; } if (k < 0) continue;
      var x = b.x + b.dx * k + (reduced() ? 0 : Math.sin(k * 7 + b.dx) * 10), y = b.y - (b.kind === "drop" ? -60 * k * k : 170 * k), s = b.s;
      cx.save(); cx.globalAlpha = Math.min(1, (1 - k) * 2); cx.translate(x, y); cx.lineWidth = 3; cx.strokeStyle = "#000"; cx.lineJoin = "round";
      if (b.kind === "heart") { cx.fillStyle = "#FF6B7D"; cx.beginPath(); cx.moveTo(0, s * 0.5); cx.bezierCurveTo(-s, -s * 0.2, -s * 0.5, -s, 0, -s * 0.4); cx.bezierCurveTo(s * 0.5, -s, s, -s * 0.2, 0, s * 0.5); cx.fill(); cx.stroke(); }
      else if (b.kind === "drop") { cx.fillStyle = "#5FB4F0"; cx.beginPath(); cx.moveTo(0, -s * 0.8); cx.quadraticCurveTo(s * 0.6, 0, 0, s * 0.4); cx.quadraticCurveTo(-s * 0.6, 0, 0, -s * 0.8); cx.fill(); cx.stroke(); }
      else if (b.kind === "steam") { cx.fillStyle = "rgba(255,255,255,.65)"; cx.beginPath(); cx.arc(0, 0, s * (0.5 + k), 0, 7); cx.fill(); }
      else { cx.fillStyle = "#1E2328"; cx.beginPath(); cx.ellipse(0, 0, s * 0.4, s * 0.3, -0.4, 0, 7); cx.fill(); cx.lineWidth = 4; cx.strokeStyle = "#1E2328"; cx.beginPath(); cx.moveTo(s * 0.35, -2); cx.lineTo(s * 0.35, -s * 1.2); cx.lineTo(s * 0.8, -s * 0.9); cx.stroke(); }
      cx.restore();
    }
    if (said && said.scene === scene && t < said.until) bubble(said.text, said.x, said.y, null);
    else if (said && (said.scene !== scene || t > said.until)) said = null;
  }
  // What's under a tap: people, pets and plants first, then your things, nearest first.
  function touchAt(px, py) {
    if (scene.type !== "room" || scene.pick) return null;
    var p = toScene(px, py), all = (scene.rects || []).filter(function (z) { return !z.hidden; }).map(function (z) { return { kind: "thing", id: z.id, x: z.x, y: z.y, w: z.w, h: z.h }; }).concat(scene.touch || []);
    for (var i = all.length - 1; i >= 0; i--) { var z = all[i]; if (Math.abs(p.x - z.x) < z.w / 2 + 12 && p.y > z.y - z.h - 12 && p.y < z.y + 16) return z; }
    return null;
  }
  // how: { text, kind: heart | note | drop | steam, n }
  function touch(z, how) {
    var id = z.kind === "thing" ? "thing:" + z.id : z.kind === "who" ? "who:" + z.id : z.kind; poked[id] = t;
    if (how.kind) for (var i = 0; i < (how.n || 5); i++) bits.push({ kind: how.kind, t: t + i * 0.09, x: z.x + (i / 4 - 0.5) * Math.min(120, z.w), y: z.y - z.h * 0.8, dx: (i % 2 ? 1 : -1) * (14 + i * 7), s: how.kind === "heart" ? 24 : 20 });
    if (how.text) said = { text: how.text, x: z.x, y: z.y - z.h - 40, until: t + 1.6 + how.text.length * 0.06, scene: scene };
  }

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

  // ---------- Home: where everything goes ----------
  // Every thing you own has a proper place: the mattress is a made bed (with the quilt on it, if you have it), small
  // things sit on a board-and-block shelf, kitchen things on a cart, coats hang on pegs, pictures hang on the wall and
  // the big things stand along the back wall. What doesn't fit stands along the side walls.
  // ROOMS: for each home, the back wall's left and right corners and where it meets the floor, then what's built in:
  // stretches of wall to keep clear down at the floor [x0, x1], and windows and pictures [x0, x1, y0, y1].
  var ROOMS = {
    brickport: [561, 1356, 704, [[545, 925]], [[545, 925, 100, 720]]], capitolflats: [366, 1520, 826, [], [[440, 600, 360, 570]]],
    collegeville: [592, 1352, 700, [[672, 846]], [[850, 1070, 330, 650], [1130, 1270, 390, 600]]], drizzleton: [366, 1578, 812, [], [[400, 775, 260, 700], [1325, 1520, 380, 570]]],
    drywells: [586, 1350, 700, [], [[1000, 1310, 360, 560]]], hometown: [590, 1352, 698, [], []],
    lakeshore: [360, 1578, 812, [[300, 570]], [[300, 560, 100, 820]]], nowherejunction: [366, 1578, 818, [], [[460, 630, 420, 480], [1280, 1445, 400, 560]]],
    pinepeak: [370, 1566, 822, [], [[630, 890, 270, 500]]], rustwater: [572, 1350, 706, [], [[640, 1280, 340, 610]]],
    saltair: [366, 1578, 816, [], [[530, 950, 360, 620], [1300, 1460, 340, 580]]], startupbay: [370, 1578, 820, [], [[410, 570, 340, 500]]],
    sunsprawl: [592, 1360, 700, [], [[795, 950, 400, 510]]], twangville: [586, 1350, 698, [], [[735, 880, 390, 570]]]
  };
  function roomOf(key) { return ROOMS[String(key).slice(5)] || ROOMS.hometown; }
  var FRONT = 948;   // how far forward things may stand
  // The floor's left and right edges at a given depth: it's a trapezoid, wider toward the front.
  function edges(R, y) { var f = Math.max(0, (y - R[2]) / (955 - R[2])); var v = seen();   // (on a tall phone, only as far as you can see)
    return [Math.max(v.l + 8, R[0] + (150 - R[0]) * f), Math.min(v.r - 8, R[1] + (1770 - R[1]) * f)]; }
  // Each thing: where it lives, then its height ("h") or width ("w") in centimeters (a person is 170).
  // floor: along the wall, in this order left to right. shelf and cart: which board, from the top.
  var LIVES = {
    mattress: ["floor", "w", 200, "home-bed"], lamp: ["floor", "h", 150], dresser: ["floor", "h", 95, "home-dresser"], couch: ["floor", "w", 200], tv: ["floor", "w", 115], desk: ["floor", "h", 105],
    ficus: ["floor", "h", 150], guitar: ["floor", "h", 108, "home-guitar"], beanbag: ["floor", "w", 88], bike: ["floor", "w", 150], skis: ["floor", "h", 165], leafblower: ["floor", "h", 70], generator: ["floor", "h", 70], canoe: ["floor", "w", 230],
    books: ["shelf", "h", 44, 0], crystal: ["shelf", "h", 38, 0], yearbook: ["shelf", "h", 30, 0], records: ["shelf", "h", 29, 1], console: ["shelf", "w", 46, 1], boots: ["shelf", "h", 28, 2], quilt: ["shelf", "h", 23, 2], yogamat: ["shelf", "w", 44, 2],
    espresso: ["cart", "h", 36, 0], airfryer: ["cart", "h", 36, 0], mug: ["cart", "h", 15, 1], starter: ["cart", "h", 22, 1], knife: ["cart", "w", 30, 1], kitchenbox: ["cart", "h", 30, 2],
    raincoat: ["pegs", "h", 82], totes: ["pegs", "h", 46], lanyard: ["pegs", "h", 44], poster: ["wall", "h", 75], options: ["wall", "h", 52],
    // Things from your teenage bedroom (easter eggs, js/data.js MT.DECOR).
    "d-ship": ["wall", "h", 70], "d-coderain": ["wall", "h", 70], "d-milk": ["wall", "h", 66], "d-boyband": ["wall", "h", 70],
    "d-baby": ["shelf", "w", 40, 1], "d-beanies": ["shelf", "w", 52, 0], "d-trophies": ["shelf", "w", 44, 0], "d-binder": ["shelf", "w", 34, 2], "d-folder": ["shelf", "h", 30, 1],
    "d-caps": ["shelf", "h", 22, 2], "d-floppy": ["shelf", "h", 18, 2], "d-wagon": ["floor", "h", 72], "d-lan": ["floor", "h", 58], "d-y2k": ["floor", "h", 62]
  };
  var ORDER = ["mattress", "lamp", "dresser", "guitar", "couch", "ficus", "tv", "shelf", "desk", "cart", "beanbag", "bike", "skis", "leafblower", "generator", "canoe", "d-wagon", "d-lan", "d-y2k"];
  var FIRST = ["mattress", "shelf", "cart", "couch", "tv", "dresser", "lamp", "desk", "guitar", "ficus", "bike", "beanbag", "canoe", "skis", "generator", "leafblower", "d-wagon", "d-lan", "d-y2k"];   // who gets the back wall first
  // The shelf, the cart and the pegs: size in cm, how far down each board is and how wide, as fractions of the picture.
  var KIT = {
    shelf: { key: "home-shelf", w: 128, h: 92, boards: [0.045, 0.405, 0.775], in: [0.05, 0.95, 0.16, 0.84] },
    cart: { key: "home-cart", w: 80, h: 84, boards: [0.05, 0.43, 0.79], in: [0.06, 0.94, 0.15, 0.85] },
    pegs: { key: "home-pegs", w: 110, h: 10 }
  };
  function tidyHome(list, key) {
    var R = roomOf(key), back = R[2] + 12, A = MT.ART || {}, mine = scene.place || {}, kb = personAt(back) / 170, out = [], taken = [], fixed = [], groups = { shelf: [], cart: [], pegs: [], wall: [], floor: [] };
    var bed = list.indexOf("mattress") >= 0, quilted = bed && list.indexOf("quilt") >= 0 && !mine.quilt;
    var e0 = edges(R, R[2]), xl = e0[0] + 6, xr = e0[1] - 6;   // (the same whatever panel is open, so things stay put)
    function cm(id) {   // [width, height] in cm
      if (KIT[id]) return [KIT[id].w, KIT[id].h];
      var p = LIVES[id] || ["floor", "h", 60], a = A[art(id)] || { w: 1, h: 1 };
      return p[1] === "h" ? [p[2] * a.w / a.h, p[2]] : [p[2], p[2] * a.h / a.w];
    }
    function art(id) { if (id === "mattress") return quilted ? "home-bedquilt" : "home-bed"; var k = LIVES[id] && LIVES[id][3]; return typeof k === "string" ? k : "item-" + id; }
    function at(id, x, y, k, o) {
      var c = cm(id), z = { id: id, x: x, y: y, w: c[0] * k, h: c[1] * k, wall: 0, z: y, key: KIT[id] ? KIT[id].key : art(id), lives: (LIVES[id] || ["floor"])[0] };
      for (var q in o || {}) z[q] = o[q];
      (KIT[id] ? fixed : out).push(z); return z;
    }
    list.forEach(function (id) {
      if (id === "quilt" && quilted) return;
      var m = mine[id], lives = (LIVES[id] || ["floor"])[0];
      if (!m) { groups[lives].push(id); return; }
      var up = lives === "wall" || lives === "pegs", c = cm(id), q = fitHome(key, up, m[0], m[1], c[0], c[1]);
      at(id, q[0], q[1], personAt(up ? back : q[1]) / 170, up ? { wall: 1, z: 0 } : null);
    });
    // Along the back wall, between whatever is built in.
    var segs = [[xl, xr]];
    R[3].forEach(function (b) { segs = [].concat.apply([], segs.map(function (g) { return b[1] < g[0] || b[0] > g[1] ? [g] : [[g[0], b[0]], [b[1], g[1]]].filter(function (h) { return h[1] - h[0] > 60; }); })); });
    segs = segs.map(function (g) { return { a: g[0], b: g[1], left: g[1] - g[0], ids: [] }; });
    var floor = groups.floor.slice(), later = [], GAP = 16;
    if (groups.shelf.length) floor.push("shelf");
    if (groups.cart.length) floor.push("cart");
    floor.sort(function (a, b) { return FIRST.indexOf(a) - FIRST.indexOf(b); }).forEach(function (id) {
      var w = cm(id)[0] * kb + GAP, g = segs.filter(function (h) { return h.left >= w; }).sort(function (a, b) { return a.left - b.left; })[0];
      if (g) { g.left -= w; g.ids.push(id); } else later.push(id);
    });
    segs.forEach(function (g) {
      var gap = Math.min(70, g.left / (g.ids.length + 1)), x = g.a + (g.left - gap * (g.ids.length - 1)) / 2 + GAP / 2;
      g.ids.sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); }).forEach(function (id) { var z = at(id, x + cm(id)[0] * kb / 2, back, kb); taken.push(z); x += z.w + GAP + gap; });
    });
    // The rest along the side walls, stepping forward.
    var d = FRONT - back, rows = d > 170 ? [0.28, 0.55, 0.82] : [0.4, 0.8], spots = [];
    rows.forEach(function (f) { [1, 0].forEach(function (right) { var y = back + d * f, e = edges(R, y); spots.push({ y: y, right: right, x: right ? e[1] - 14 : e[0] + 14, used: 0 }); }); });
    var bedZ = out.filter(function (z) { return z.id === "mattress"; })[0];
    later.sort(function (a, b) { return cm(b)[1] - cm(a)[1]; }).forEach(function (id) {   // tall things at the back
      var best = null;
      spots.forEach(function (s) { var w = cm(id)[0] * personAt(s.y) / 170, score = s.used + w > 540 ? 1000 + s.used : s.used + s.y * 0.2, x0 = s.right ? s.x - s.used - w : s.x + s.used;
        if (bedZ && w > 120) score += 3 * Math.max(0, Math.min(x0 + w, bedZ.x + bedZ.w / 2) - Math.max(x0, bedZ.x - bedZ.w / 2));   // don't hide the bed
        if (!best || score < best.score) best = { s: s, w: w, score: score }; });
      var s = best.s, x = s.right ? s.x - s.used - best.w / 2 : s.x + s.used + best.w / 2; s.used += best.w + 12;
      var c = cm(id); at(id, fitHome(key, false, x, s.y, c[0], c[1])[0], s.y, personAt(s.y) / 170);
    });
    // On the shelf and the cart.
    ["shelf", "cart"].forEach(function (kit) {
      var base = fixed.filter(function (z) { return z.id === kit; })[0]; if (!base) return;
      var T = KIT[kit], k = base.w / T.w;
      T.boards.forEach(function (f, n) {
        var ids = groups[kit].filter(function (id) { return LIVES[id][3] === n; }); if (!ids.length) return;
        var a = base.x - base.w / 2 + base.w * T.in[n ? 2 : 0], b = base.x - base.w / 2 + base.w * T.in[n ? 3 : 1], y = base.y - base.h + base.h * f;
        var sum = ids.reduce(function (t2, id) { return t2 + cm(id)[0] * k; }, 0), fit = Math.min(1, (b - a) * 0.96 / sum), gap = (b - a - sum * fit) / (ids.length + 1), x = a + gap;
        ids.forEach(function (id) { var w = cm(id)[0] * k * fit; at(id, x + w / 2, y, k * fit, { z: base.z + 0.1, on: kit }); x += w + gap; });
      });
    });
    // On the wall: wherever there's bare wall, not behind something tall.
    function hang(w, lo, hi, aim) {   // lo, hi: how high off the floor, in cm. aim: where it would rather be (default the middle)
      var y0 = back - hi * kb, y1 = back - lo * kb, best = null, all = R[4].map(function (b) { return { a: b[0], b: b[1], y0: b[2], y1: b[3] }; }).concat(taken.map(function (z) { return { a: z.x - z.w / 2, b: z.x + z.w / 2, y0: z.y - z.h - (KIT[z.id] ? 46 * kb : 0), y1: z.y }; }));
      for (var x = xl + w / 2 + 8; x <= xr - w / 2 - 8; x += 12) {
        var hit = all.reduce(function (t2, b) { return t2 + Math.max(0, Math.min(b.b + 10, x + w / 2) - Math.max(b.a - 10, x - w / 2)) * Math.max(0, Math.min(b.y1, y1) - Math.max(b.y0, y0)); }, 0) + Math.abs(x - (aim == null ? (xl + xr) / 2 : aim)) * 0.5;
        if (!best || hit < best.hit) best = { x: x, hit: hit };
      }
      if (!best || best.hit > w * (y1 - y0) * 0.06 + 400) return null;
      taken.push({ x: best.x, w: w, y: y1, h: y1 - y0 }); return best.x;
    }
    groups.wall.forEach(function (id) {
      // Old posters from your teenage bedroom go off to the left, clear of the panel (on the right on wide screens).
      // They hang high, above the furniture, where they'd been since you were fifteen.
      var c = cm(id), old = /^d-/.test(id), aim = old ? xl : null, lo = old ? 150 : 112, x = hang(c[0] * kb, lo, lo + c[1], aim);
      if (x == null) { lo = old ? 112 : 150; x = hang(c[0] * kb, lo, lo + c[1], aim); }
      if (x != null) at(id, x, back - lo * kb, kb, { wall: 1, z: 0 });
      else at(id, xl + 40, back + 4, kb * 0.8);   // no bare wall: it leans
    });
    if (groups.pegs.length) {
      var P = KIT.pegs, px = hang(P.w * kb, 78, 172); if (px == null) px = xl + P.w * kb / 2 + 8;
      at("pegs", px, back - 160 * kb, kb, { wall: 1, z: 0 });
      groups.pegs.forEach(function (id, n) { var c = cm(id); at(id, px + ([0, -1, 1][n] || 0) * 0.4 * P.w * kb, back - 164 * kb + c[1] * kb, kb, { wall: 1, z: 1, on: "pegs" }); });
    }
    if (quilted) { var bz = out.filter(function (z) { return z.id === "mattress"; })[0]; if (bz) at("quilt", bz.x + bz.w * 0.15, bz.y, 1, { w: bz.w * 0.6, h: bz.h * 0.8, z: bz.z + 0.1, hidden: 1 }); }
    return { out: out, fixed: fixed, back: back };
  }
  // The nearest place a thing can really be: on the floor between the walls, or flat on the back wall.
  function fitHome(key, wall, x, y, wcm, hcm) {
    var R = roomOf(key), back = R[2] + 12, k;
    if (wall) { k = personAt(back) / 170; y = Math.max(back - 265 * k + hcm * k, Math.min(back - 12 * k, y)); return [Math.max(R[0] + wcm * k / 2, Math.min(R[1] - wcm * k / 2, x)), y]; }
    y = Math.max(back, Math.min(FRONT, y)); k = personAt(y) / 170; var e = edges(R, y), l = e[0] + wcm * k / 2 + 6, r = e[1] - wcm * k / 2 - 6;
    return [l > r ? (l + r) / 2 : Math.max(l, Math.min(r, x)), y];
  }
  // A thing with its soft shadow falling on the wall behind it, made once per picture.
  var shades = {};
  function shaded(key) {
    if (shades[key]) return shades[key];
    var i = img(key), a = (MT.ART || {})[key]; if (!i || !a) return null;
    var pad = 40, c = document.createElement("canvas"), x; c.width = a.w + pad * 2; c.height = a.h + pad * 2; x = c.getContext("2d");
    x.shadowColor = "rgba(28,16,6,.5)"; x.shadowBlur = 20; x.shadowOffsetX = 12; x.shadowOffsetY = 4; x.drawImage(i, pad, pad, a.w, a.h);
    c._pad = pad; return (shades[key] = c);
  }
  function roomItems(list, key) {
    var H2 = tidyHome(scene.all || list, key), show = H2.out.concat(H2.fixed).filter(function (z) { return list.indexOf(z.id) >= 0 || KIT[z.id]; });
    show.sort(function (a, b) { return (b.wall - a.wall) || a.z - b.z; });
    show.forEach(function (z) {
      var a = (MT.ART || {})[z.key];
      poke("thing:" + z.id, z.x, z.y, function () {
      if (!z.hidden) {
        var i = img(z.key);
        if (!z.wall && !z.on) { ground(z.x, z.y + 3, z.w * 0.56, 1); cx.fillStyle = "rgba(20,12,6,.32)"; cx.beginPath(); cx.ellipse(z.x, z.y, z.w * 0.47, Math.max(3, z.w * 0.022), 0, 0, 7); cx.fill(); }
        var sh = i && (z.wall || z.y < H2.back + 20) ? shaded(z.key) : null;
        if (sh) { var fx = z.w / a.w, fy = z.h / a.h; cx.drawImage(sh, z.x - z.w / 2 - sh._pad * fx, z.y - z.h - sh._pad * fy, z.w + 2 * sh._pad * fx, z.h + 2 * sh._pad * fy); }
        else if (i) cx.drawImage(i, z.x - z.w / 2, z.y - z.h, z.w, z.h);
        else if (!a) item(z.id, z.x, z.y, z.h, z.wall);
      }
      });
      if (lit[z.id]) glow(z);
      if (scene.sel === z.id) selBox({ x: z.x - z.w / 2 - 6, y: z.y - z.h - 6, w: z.w + 12, h: z.h + 12 });
    });
    scene.rects = show.filter(function (z) { return !KIT[z.id]; }); scene.fixed = H2.fixed; scene.back = H2.back;
  }

  // A lamp that's on, or a screen.
  function glow(z) {
    var tv = lit[z.id] === "flicker", y = z.y - z.h * (tv ? 0.55 : 0.82), r = tv ? z.w * 1.1 : z.h * 1.3, f = tv && !reduced() ? 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3) : 1;
    var g = cx.createRadialGradient(z.x, y, 0, z.x, y, r); g.addColorStop(0, tv ? "rgba(150,200,255," + 0.5 * f + ")" : "rgba(255,214,130,.6)"); g.addColorStop(1, tv ? "rgba(150,200,255,0)" : "rgba(255,200,110,0)");
    cx.save(); cx.globalCompositeOperation = "screen"; cx.fillStyle = g; cx.beginPath(); cx.arc(z.x, y, r, 0, 7); cx.fill(); cx.restore();
  }
  draw.stop = function () {
    backdrop("stop-" + scene.id, function () {
      var b = MT.BIOMES[scene.biome] || MT.BIOMES.plains;
      cx.fillStyle = b.sky; cx.fillRect(0, 0, W, H);
      hillsBand(b.far, 640, 70, 0.7, 1);
      cx.fillStyle = b.ground; cx.fillRect(0, 760, W, 320);
      cardboard(980, 430, 560, 360, CARD_L); cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(980, 430, 560, 360);
      tag(MT.STOPS[scene.id] ? MT.STOPS[scene.id].name : "", 1260, 380, 42, "#FFC845");
      cx.fillStyle = "#6A6A6A"; cx.fillRect(0, 860, W, 120);
    });
    // Things left on the curb (js/game.js pack): in a row along the front, about true to size.
    if (scene.items && scene.items.length) curb(scene.items);
    // Pulled over on the near shoulder: your car parked, you standing beside it.
    var spd = scene.speed; scene.speed = 0;
    if (scene.carKind) car(W * 0.7, 1012, 460, scene.carKind);
    scene.speed = spd;
    if (scene.actors) scene.actors.forEach(function (a, n) { puppet(a.look, W * (scene.carKind ? 0.36 - n * 0.09 : a.x), 1018, 360, 1, n); });
    if (talk && talk.look && scene.actors) scene.actors.forEach(function (a, n) { if (a.look === talk.look) marker(W * (scene.carKind ? 0.36 - n * 0.09 : a.x), 1018 - 374); });
  };

  // The things you're leaving behind, lined up on the curb from the right, big ones at the back.
  function curb(list) {
    var A = MT.ART || {}, k = 360 / 170, x = W * 0.94, row = [];
    list.forEach(function (id) {
      var key = (LIVES[id] && typeof LIVES[id][3] === "string") ? LIVES[id][3] : "item-" + id, a = A[key];
      if (!a) return;
      var p = LIVES[id] || ["floor", "h", 60], hcm = p[1] === "h" ? p[2] : p[2] * a.h / a.w;
      hcm = Math.min(hcm, 120); row.push({ key: key, h: hcm * k, w: hcm * k * a.w / a.h });
    });
    row.sort(function (a, b) { return b.h - a.h; });
    row.forEach(function (z, n) {
      var i = img(z.key); if (!i) return;
      var y = 1000 - (n % 2) * 26;
      if (x - z.w < W * 0.5) return;
      ground(x - z.w / 2, y, z.w * 0.5, 0.8); cx.drawImage(i, x - z.w, y - z.h, z.w, z.h);
      x -= z.w * 0.86;
    });
  }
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
    // Grown-ups in seat order: the first rides up front, the rest in back. A truck only has a front bench, so it's two beside you.
    var crew = (R.crew || []).slice(), kids = (R.kids || []).slice(0, 2), bench = !WN.back;
    var up = bench ? crew.slice(0, 1).concat(kids, crew.slice(1)).slice(0, 2) : crew.slice(0, 1), rear = bench ? [] : kids.concat(crew.slice(1));
    var petUp = R.pet && !up.length;   // nobody else up there, so the pet calls shotgun
    function sit(k, px, top, h, big) {
      out[k] = [px, top];
      if (!/^k\d/.test(k)) return put("ride-" + k, px, top + h * 0.1, h * big, 0.5, 0);
      var baby = /-baby$/.test(k);
      put("pup-" + k, px, top + h * (baby ? 0.2 : 0.14), h * (baby ? 1.5 : /-toddler$/.test(k) ? 1.8 : 2.1), 0.5, 0.01);
    }
    if (WN.back) pane(WN.back, function (l, top, w, h) {
      var seats = rear.slice(0, R.pet && !petUp ? 3 : 4), n = seats.length + (R.pet && !petUp ? 1 : 0), x0w = 0.16, x1w = 0.86;
      if (kind === "hatch") { x0w = 0.3; x1w = 0.84; }   // the back glass slants
      function px(i) { return l + w * (n === 1 ? (x0w + x1w) / 2 + 0.1 : x0w + (x1w - x0w) * i / (n - 1)); }
      seats.forEach(function (k, i) { sit(k, px(i), top, h, 1.6); });
      if (R.pet && !petUp) animal(px(n - 1), top + h * (R.pet === "dog" ? 0.3 : 0.1), h, R.pet === "dog" ? 0.6 : 0.8);
    });
    pane(WN.front, function (l, top, w, h) {
      var you = bench ? (up.length > 1 ? 0.76 : 0.68) : 0.64;
      put("ride-" + (scene.driver || "you1"), l + w * you, top + h * 0.2, h * 1.35, 0.45, 0, 0.82);   // far side, in the shade
      out.you = [l + w * you, top];
      if (up.length > 1) sit(up[1], l + w * 0.46, top + h * 0.06, h, 1.45);
      if (up.length) sit(up[0], l + w * (up.length > 1 ? 0.18 : 0.26), top, h, bench ? 1.5 : 1.65);
      else if (petUp) animal(l + w * 0.3, top, h, R.pet === "dog" ? 0.72 : 0.95);
    });
    out.pet = out.pet || out.you;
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
      // The wheels stay on the road and turn: each hubcap and the tire around it is cut out of the same picture and
      // spun in place. Only the inner part: the top of a tire tucks under the wheel arch, which must not turn with it.
      var sc2 = i.naturalWidth / a.w;
      if (moving && !reduced()) wh.forEach(function (w) {
        var wx = x - len / 2 + w[0] * len, wy = top + w[1] * hgt, r = w[2] * len / 2 * 0.8;
        var ix = w[0] * a.w * sc2, iy = w[1] * a.h * sc2, ir = w[2] * a.w / 2 * 0.8 * sc2;
        cx.save(); cx.beginPath(); cx.arc(wx, wy, r, 0, 7); cx.clip();
        cx.translate(wx, wy); cx.rotate((scene.dist || 0) / (r * 0.6));
        cx.drawImage(i, ix - ir, iy - ir, ir * 2, ir * 2, -r, -r, r * 2, r * 2);
        cx.restore();
      });
      return { x: x, top: top, len: len, hgt: hgt, spots: spots, kind: kind || "hatch", bounce: bounce };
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
    storm: ["rgba(40,55,70,.32)", null],
    dusk: ["rgba(120,60,110,.26)", "rgba(255,120,60,.10)"], night: ["rgba(15,25,70,.5)", null]
  };
  function mirrored(flip, fn) { if (!flip) return fn(); cx.save(); cx.translate(W, 0); cx.scale(-1, 1); fn(); cx.restore(); }
  draw.road = function () {
    var b = MT.BIOMES[scene.biome] || MT.BIOMES.plains, bi = scene.biome, v = scene.variant || 0;
    var dist = scene.dist || 0, saved = dist;
    scene.dist = dist + v * 1777;  // each leg starts somewhere else along the strip
    mirrored(v % 2 === 1, function () {
      if (scene.sky && drawImg("road-" + scene.sky + "-sky", 0, 0, W, H)) return;
      if (!drawImg("road-" + bi + "-sky", 0, 0, W, H)) { cx.fillStyle = b.sky; cx.fillRect(0, 0, W, H); }
    });
    if (!reduced() && scene.sky !== "storm") {
      if (scene.sky !== "night") birds(3 + v % 3, 260, 0.2 + v * 0.13);
      var ba = (MT.ART || {})["sprite-balloon"], bl = ba && v % 3 === 1 && scene.sky !== "night" && img("sprite-balloon");
      if (bl) cx.drawImage(bl, W * 0.72 - (t * 7) % 900, 150 + Math.sin(t * 0.5) * 14, 120, 120 * ba.h / ba.w);
    }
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
    var nowAge = MT.nowAge ? MT.nowAge() : 22, anyMarks = Object.keys(MT.MARKS_ANY || {}).filter(function (k) { return (MT.ART || {})[k] && MT.inYears(MT.MARKS_ANY[k], nowAge); });
    if (marks.length) {
      var gap = 2300, sp = 0.75, d = scene.dist * sp;
      for (var n = Math.floor(d / gap) - 1; n <= Math.floor((d + W) / gap) + 1; n++) {
        var key = marks[((n * 7 + v * 3) % marks.length + marks.length) % marks.length];
        if (anyMarks.length && ((n % 6) + 6) % 6 === 4) key = anyMarks[((n * 5 + v) % anyMarks.length + anyMarks.length) % anyMarks.length];   // now and then, one from anywhere
        var ma = MT.ART[key], mi = img(key);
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
    if (sg) roadsideSign(scene.sign, sg.x, verge - 46);   // its feet in the grass, clear of the road
    var me = car(carX, road, 470, scene.carKind);
    if (scene.say && me && sg && sg.k > 0.97) bubble(scene.say, me.x + me.len * 0.3, me.top - 30, sg.x - SIGN_HALF - 20, scene.sayName);
    // Chatter: someone in the car says something, or the group chat buzzes.
    else if (scene.chat && me && scene.chat.who !== "phone") {
      var sp = (me.spots && me.spots[scene.chat.who]) || [me.x, me.top];
      bubble(scene.chat.text, sp[0], me.top - 30, sg ? sg.x - SIGN_HALF - 20 : null, scene.chat.name);
    }
    if (talk && me) { var ts = me.spots && me.spots[talk.pet ? "pet" : talk.you ? "you" : talk.look || ""]; if (ts) marker(ts[0], me.top - 20); }
    var L = LIGHT[scene.light] || LIGHT.day;
    if (L[0]) { cx.fillStyle = L[0]; cx.fillRect(0, 0, W, H); }
    if (L[1]) { cx.fillStyle = L[1]; cx.fillRect(0, 0, W, H * 0.6); }
    if (scene.sky === "night" && me) {   // headlights
      headlights(me, road);
    }
    if (scene.sky === "storm") rain();
    if (scene.radio && MT.radio) MT.radio.draw(cx, H - Math.max(0, (view.y + view.h - innerHeight) / view.s), Math.max(0, (view.ax - view.x) / view.s), { drawImg: drawImg, label: label });
    if (scene.trip) tripBar(scene.trip);
    if (scene.chat && scene.chat.who === "phone") phone(scene.chat.from, scene.chat.text);
  };
  // Where each vehicle's headlight is, as fractions of its picture (measured from the art): the front edge of the lamp
  // [x, y], and its height. The beam starts there and never touches the car.
  var LAMPS = { hatch: [0.962, 0.655, 0.07], van: [0.981, 0.612, 0.085], truck: [0.979, 0.715, 0.11] };
  function headlights(me, road) {
    var L = LAMPS[me.kind] || LAMPS.hatch, x = me.x - me.len / 2 + me.len * L[0], y = me.top + (me.bounce || 0) + me.hgt * L[1], r = me.hgt * L[2] / 2, far = 640, drop = road - y;
    cx.save(); cx.globalCompositeOperation = "screen";
    // The beam: several thin cones on top of each other, so the middle is brightest and the edges are soft.
    var g = cx.createLinearGradient(x, 0, x + far, 0);
    g.addColorStop(0, "rgba(255,232,170,.2)"); g.addColorStop(0.35, "rgba(255,226,150,.11)"); g.addColorStop(1, "rgba(255,226,150,0)");
    cx.fillStyle = g;
    for (var n = 1; n <= 6; n++) {
      var k = n / 6;
      cx.beginPath(); cx.moveTo(x, y - r * 0.7 * k); cx.lineTo(x + far, y - 95 * k + drop * 0.25); cx.lineTo(x + far, y + drop * (0.4 + 0.75 * k)); cx.lineTo(x, y + r * 0.7 * k); cx.fill();
    }
    // The pool of light on the road ahead.
    var px = x + 250, p = cx.createRadialGradient(px, 0, 0, px, 0, 270);
    p.addColorStop(0, "rgba(255,230,160,.34)"); p.addColorStop(1, "rgba(255,230,160,0)");
    cx.save(); cx.beginPath(); cx.rect(x + 4, 0, W, H); cx.clip(); cx.translate(0, road - 8); cx.scale(1, 0.15); cx.fillStyle = p; cx.beginPath(); cx.arc(px, 0, 270, 0, 7); cx.fill(); cx.restore();
    // The lamp itself.
    var gl = cx.createRadialGradient(x - r * 0.3, y, 0, x - r * 0.3, y, r * 2.2);
    gl.addColorStop(0, "rgba(255,248,220,.95)"); gl.addColorStop(0.3, "rgba(255,236,180,.5)"); gl.addColorStop(1, "rgba(255,230,160,0)");
    cx.fillStyle = gl; cx.beginPath(); cx.arc(x - r * 0.3, y, r * 2.2, 0, 7); cx.fill();
    cx.restore();
  }
  function rain() {
    cx.save(); cx.strokeStyle = "rgba(205,220,230,.4)"; cx.lineWidth = 3; cx.beginPath();
    var tt = reduced() ? 0 : t;
    for (var i = 0; i < 110; i++) {
      var sp = 1500 + (i * 53) % 500, x = ((i * 397 - tt * 420) % (W + 300) + W + 300) % (W + 300) - 100, y = ((i * 211 + tt * sp) % (H + 120)) - 60;
      cx.moveTo(x, y); cx.lineTo(x - 12, y + 44);
    }
    cx.stroke(); cx.restore();
  }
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
  function bubble(text, x, y, maxR, name) {
    cx.save();
    y = Math.max(y, Math.max(0, -view.y / view.s) + 250);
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
    if (name) {
      cx.font = "700 28px Rubik, system-ui, sans-serif"; var nw2 = cx.measureText(name).width + 28, nx2 = l + 24;
      cx.fillStyle = "#FFC845"; cx.fillRect(nx2, top - 26, nw2, 42); cx.lineWidth = 3; cx.strokeRect(nx2, top - 26, nw2, 42);
      cx.fillStyle = "#1E2328"; cx.textAlign = "left"; cx.textBaseline = "middle"; cx.fillText(name, nx2 + 14, top - 4);
      cx.font = fs + 'px "Caveat Brush", Rubik, cursive'; if (fs * 0.4 < 24) top += 6;
    }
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
    cx.font = '46px "Caveat Brush", Rubik, cursive';
    var wA = cx.measureText(tr.from).width, wB = cx.measureText(tr.to).width, pad = 58, gap = 34;
    // Stay in the part of the scene the menu card leaves free.
    var fl = (view.freeL || 0) * W + 30, fr = Math.min(W, (view.freeR || 1) * W) - 30;
    var track = Math.max(220, Math.min(640, fr - fl - (pad * 2 + wA + wB + gap * 2)));
    var bw = pad + wA + gap + track + gap + wB + pad, bh = 100;
    var mid = W * (scene.focus == null ? 0.5 : scene.focus), bx = Math.max(fl, Math.min(fr - bw, mid - bw / 2)), by = Math.max(60 + Math.max(0, -view.y / view.s), sideLayout() ? ((innerHeight <= 520 ? 54 : underTag() + 12) - view.y) / view.s : 0);   // clear of the arcade link and the age tag
    var y = by + bh / 2 + 12, x0 = bx + pad + wA + gap, x1 = x0 + track, n = tr.legs, done = Math.min(1, (tr.leg + Math.min(1, tr.frac)) / n);
    // A strip of old road map, taped up, with red yarn for the road, like the map on the table.
    var st = img("sprite-tripstrip"), sa = (MT.ART || {})["sprite-tripstrip"];
    if (st && sa) {
      var sh = bh + 24, q = (st.naturalWidth || st.width) / sa.w, capA = sa.w * 0.06, kk = sh / sa.h, cw2 = capA * kk, sy = by - 8;
      cx.save(); cx.shadowColor = "rgba(20,12,4,.45)"; cx.shadowBlur = 12 * view.s; cx.shadowOffsetX = 3 * view.s; cx.shadowOffsetY = 6 * view.s;
      var mid0 = capA, midW = sa.w - capA * 2, need = bw - cw2, useW = Math.min(midW, need / kk);
      // Left end, right end, and as much of the middle as it takes (never squashed).
      if (!stripCut || stripCut.key !== Math.round(useW)) {
        var c2 = document.createElement("canvas"), tw = Math.round(capA * 2 + useW), x2; c2.width = tw * q; c2.height = sa.h * q; x2 = c2.getContext("2d");
        x2.drawImage(st, 0, 0, (capA + useW) * q, sa.h * q, 0, 0, (capA + useW) * q, sa.h * q);
        x2.drawImage(st, (sa.w - capA) * q, 0, capA * q, sa.h * q, (capA + useW) * q, 0, capA * q, sa.h * q);
        c2.key = Math.round(useW); stripCut = c2;
      }
      cx.drawImage(stripCut, bx - cw2 / 2, sy, bw + cw2, sh); cx.restore();
    } else { cx.fillStyle = "#F3E9CF"; cx.fillRect(bx, by, bw, bh); }
    cx.font = '46px "Caveat Brush", Rubik, cursive'; cx.textBaseline = "middle"; cx.fillStyle = "#43301C";
    cx.textAlign = "right"; cx.fillText(tr.from, x0 - gap * 0.75, y - 8); cx.textAlign = "left"; cx.fillText(tr.to, x1 + gap * 0.75, y - 8);
    // The yarn hangs in shallow swoops from pin to pin: one pin at each end and one at every stop.
    var pins = [0].concat((tr.stops || []).map(function (st2) { return (st2 + 1) / n; }), [1]);
    function yarnY(f) { for (var i = 1; i < pins.length; i++) if (f <= pins[i]) { var u = (f - pins[i - 1]) / (pins[i] - pins[i - 1]); return y + 7 * 4 * u * (1 - u) * Math.min(1, (pins[i] - pins[i - 1]) * 3); } return y; }
    function strand(f0, f1, col, lo, hi) {
      var m = Math.max(2, Math.ceil((f1 - f0) * track / 5)), i, f;
      cx.lineCap = "round"; cx.lineJoin = "round";
      cx.strokeStyle = "rgba(40,20,5,.28)"; cx.lineWidth = 9; cx.beginPath(); for (i = 0; i <= m; i++) { f = f0 + (f1 - f0) * i / m; cx[i ? "lineTo" : "moveTo"](x0 + f * track + 2, yarnY(f) + 5); } cx.stroke();
      cx.strokeStyle = col; cx.lineWidth = 9; cx.beginPath(); for (i = 0; i <= m; i++) { f = f0 + (f1 - f0) * i / m; cx[i ? "lineTo" : "moveTo"](x0 + f * track, yarnY(f)); } cx.stroke();
      // The twist of the yarn.
      cx.lineWidth = 2;
      for (var xx = f0 * track + 3; xx < f1 * track - 2; xx += 7) { f = xx / track; var yy = yarnY(f), px = x0 + xx; cx.strokeStyle = lo; cx.beginPath(); cx.moveTo(px - 3, yy + 4); cx.quadraticCurveTo(px + 1, yy + 1, px + 3, yy - 4); cx.stroke(); cx.strokeStyle = hi; cx.beginPath(); cx.moveTo(px, yy + 3); cx.quadraticCurveTo(px + 3, yy, px + 5, yy - 3); cx.stroke(); }
    }
    strand(0, 1, "#B9A68A", "rgba(90,70,40,.5)", "rgba(255,245,220,.5)");
    if (done > 0.004) strand(0, done, "#C8372B", "rgba(90,10,5,.5)", "rgba(255,170,150,.45)");
    var pi2 = img("sprite-trippin"), pa2 = (MT.ART || {})["sprite-trippin"];
    pins.forEach(function (f, i) {
      var px = x0 + f * track, end = i === 0 || i === pins.length - 1, ph2 = end ? 64 : 52;
      if (pi2 && pa2) { var pw = ph2 * pa2.w / pa2.h; cx.save(); cx.fillStyle = "rgba(40,20,5,.3)"; cx.beginPath(); cx.ellipse(px + 5, yarnY(f) + 5, 8, 4, 0, 0, 7); cx.fill(); cx.translate(px, yarnY(f) + 3); cx.rotate(0.12); cx.drawImage(pi2, -pw / 2, -ph2, pw, ph2); cx.restore(); }
      else { cx.fillStyle = "#FF6B57"; cx.beginPath(); cx.arc(px, y - 24, 9, 0, 7); cx.fill(); }
    });
    var key = "car-" + (scene.carKind || "hatch"), ci = img(key), ca = (MT.ART || {})[key], cxp = x0 + track * done;
    if (ci && ca) { var cw = scene.carKind === "truck" ? 132 : 106, ch = cw * ca.h / ca.w; cx.save(); cx.shadowColor = "rgba(20,12,4,.45)"; cx.shadowBlur = 7 * view.s; cx.shadowOffsetX = 2 * view.s; cx.shadowOffsetY = 4 * view.s; cx.drawImage(ci, cxp - cw / 2, yarnY(done) - ch + 5, cw, ch); cx.restore(); }
    cx.restore();
  }
  var stripCut = null;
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
    // The people of this life, standing in it.
    var v = seen(), sp = END_SPOT[scene.ending] || [0.18, 0.6, 0.96, 430], vl = Math.max(v.l, (view.freeL || 0) * W), vr = Math.min(v.r, (view.freeR || 1) * W);
    var x0 = Math.max(sp[0] * W, vl + 60), x1 = Math.min(Math.max(sp[1] * W, x0 + 300), vr - 60), who = scene.actors || [], kPx = sp[3] / 170;
    var parts = who.map(function (a) { var pa = (MT.ART || {})["pup-" + a.look] || { w: 0.5, h: 1 }; return { a: a, w: sp[3] * kidScale(a.look) * pa.w / pa.h }; });
    if (scene.pet) parts.push({ pet: scene.pet, w: 62 * kPx });
    if (scene.plant) parts.push({ plant: scene.plant, w: 40 * kPx });
    var sum = parts.reduce(function (s2, p) { return s2 + p.w; }, 0), gap = Math.min(50, (x1 - x0 - sum) / Math.max(1, parts.length - 1)), px = Math.max(x0, (x0 + x1 - sum - gap * (parts.length - 1)) / 2);
    parts.forEach(function (p, n) {
      var c = px + p.w / 2; px += p.w + gap;
      if (p.a) { perform(n, 1); puppet(p.a.look, c, sp[2] * H - (n % 2 ? 14 : 0), sp[3], n < who.length / 2 ? 1 : -1, n, false, p.a.mood); lift = tilt = 0; }
      else if (p.pet) critter(p.pet, c, sp[2] * H + 10, 46 * kPx);
      else plant(p.plant.kind, c, sp[2] * H + 4, 62 * kPx, p.plant.health);
    });
    var list = scene.cities || [];
    // Postcards from every city, pegged on a string along the top.
    var sx0 = vl + (innerWidth > innerHeight ? 190 : 20), sx1 = vr - 20, cw = Math.min(250, (sx1 - sx0) / Math.max(1, list.length) - 14), cs = cw / 320, top = v.t + (innerHeight > innerWidth ? 60 / view.s : 40);
    function sag(x) { var q = (x - vl) / Math.max(1, vr - vl) * 2 - 1; return top + 46 * (1 - q * q); }
    cx.strokeStyle = "rgba(60,40,24,.9)"; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(vl, sag(vl)); for (var s3 = vl; s3 <= vr; s3 += 40) cx.lineTo(s3, sag(s3)); cx.lineTo(vr, sag(vr)); cx.stroke();
    list.forEach(function (id, n) {
      var c = MT.CITIES[id], k = list.length;
      var x = sx0 + (sx1 - sx0) * (n + 0.5) / k, y = sag(x), rot = ((n * 37) % 11 - 5) / 70 + (reduced() ? 0 : Math.sin(t * 0.9 + n * 1.9) * 0.02);
      cx.save(); cx.translate(x, y); cx.rotate(rot); cx.scale(cs, cs); cx.translate(0, 104);
      cx.fillStyle = "rgba(0,0,0,.35)"; cx.fillRect(-160 + 8, -110 + 8, 320, 220);
      cx.fillStyle = "#FAF7F0"; cx.fillRect(-160, -110, 320, 220);
      if (!drawImg("street-" + id + "-summer", -148, -98, 296, 150)) { cx.fillStyle = "#D9C29A"; cx.fillRect(-148, -98, 296, 150); }
      cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(-160, -110, 320, 220);
      var fs = 40; cx.font = fs + 'px "Caveat Brush", Rubik, cursive';
      while (fs > 22 && cx.measureText("Greetings from " + c.name).width > 290) { fs -= 2; cx.font = fs + 'px "Caveat Brush", Rubik, cursive'; }
      cx.fillStyle = "#2A2A3A"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText("Greetings from " + c.name, 0, 84);
      cx.fillStyle = "#C9A36E"; cx.fillRect(-9, -130, 18, 50); cx.strokeStyle = "#6B4A26"; cx.lineWidth = 3; cx.strokeRect(-9, -130, 18, 50);
      cx.restore();
    });
  };

  // Where people stand in each ending: left, right (fractions across), the floor (fraction down), and a grown-up's height.
  var END_SPOT = { abroad: [0.24, 0.62, 0.95, 470], bedroom: [0.14, 0.62, 0.88, 440], billionaire: [0.12, 0.6, 0.87, 440], burned: [0.1, 0.62, 1.0, 560], career: [0.14, 0.6, 0.99, 600], culdesac: [0.14, 0.62, 0.95, 330],
    cult: [0.14, 0.6, 0.97, 360], family: [0.16, 0.62, 0.98, 560], found: [0.16, 0.62, 0.95, 460], guitar: [0.12, 0.6, 0.98, 470], known: [0.12, 0.62, 0.99, 520], own: [0.16, 0.62, 0.89, 340],
    queenpin: [0.14, 0.62, 0.97, 470], roommates: [0.2, 0.62, 0.92, 420], vanlife: [0.26, 0.6, 0.93, 330] };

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
    } else if (scene.type === "mini" && !sideLayout() && document.body.classList.contains("pad")) {
      // Under a steering game on an upright phone: a plain place to put your thumb.
      var py = view.ay + view.ah, pb = document.getElementById("panel").getBoundingClientRect().top;
      cx.fillStyle = "#4C5966"; cx.fillRect(0, py, innerWidth, innerHeight - py);
      if (pb - py > 60) { var my = (py + pb) / 2; cx.strokeStyle = "rgba(255,255,255,.35)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(innerWidth / 2, my - 10, 30, 0, 7); cx.stroke(); label("Drag here to steer", innerWidth / 2, my + 38, 15, "#FAF7F0"); }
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
    spot = null; talkT += dt;
    waiting = 0; late = scene.type === "mini" ? [] : null;
    (draw[scene.type] || draw.title)();
    cx.restore();
    // A mini-game pulled up to clear its bar can leave a strip below it: carry the picture on down, mirrored, as with the sky.
    var gap = innerHeight - (view.y + view.h);
    if (scene.type === "mini" && sideLayout() && gap > 0.5 && gap < view.h * 0.4) {
      var y1 = Math.floor((view.y + view.h) * dpr) - 1, gh = Math.ceil(gap * dpr) + 2;
      // (A game drawn as a flat card, like the captcha, just carries its plain backdrop on down.)
      if (MT.mini.flat && MT.mini.flat()) { cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = MT.mini.flat(); cx.fillRect(0, y1, cv.width, gh); cx.restore(); }
      else { cx.save(); cx.setTransform(1, 0, 0, -1, 0, y1 + gh); cx.drawImage(cv, 0, y1 - gh, cv.width, gh, 0, 0, cv.width, gh); cx.restore(); }
    }
    if (late) {
      var tags = late; late = null;
      cx.save(); cx.translate(view.x, view.y); cx.scale(view.s, view.s);
      tags.forEach(function (a) { score.apply(null, a); }); cx.restore();
    }
    panelTail();
    if (waiting === 0) shown += dt;
    if (react && (react.t += dt) > 2) react = null;
    // The last scene lingers for a moment while the next one's pictures arrive, then fades.
    if (fade > 0 && snap) {
      if (waiting > 0 && age < 0.8) fade = 1;
      cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = fade * fade * (3 - 2 * fade);
      if (snap.width === cv.width && snap.height === cv.height) cx.drawImage(snap, 0, 0);
      cx.restore();
      if (!(waiting > 0 && age < 0.8)) fade = Math.max(0, fade - dt / 0.32);
    }
    // Loading curtain: while a new scene's pictures are still on their way, cover it (no pop-in),
    // then fade it away once everything is there. Gives up after a few seconds and shows what it has.
    age += dt;
    if (waiting > 0 && age < 4) { if (fade <= 0 || age >= 0.8) { curtain = 1; fade = 0; } }
    else curtain = Math.max(0, curtain - dt * (reduced() ? 10 : 3.2));
    if (curtain <= 0) waitOn = false;
    if (curtain > 0) {
      cx.save(); cx.globalAlpha = curtain;
      cx.fillStyle = "#2B2420"; cx.fillRect(view.ax, view.ay, view.aw, view.ah);
      var lx = view.ax + view.aw / 2, ly = view.ay + view.ah / 2, r = Math.max(16, Math.min(34, view.ah * 0.06));
      var wi = img("wheel");
      cx.translate(lx, ly); cx.rotate(reduced() ? 0 : t * 5);
      if (wi) cx.drawImage(wi, -r, -r, r * 2, r * 2);
      else { cx.strokeStyle = "#EFE7D3"; cx.lineWidth = 4; cx.beginPath(); cx.arc(0, 0, r, 0, 4.7); cx.stroke(); }
      cx.restore();
      // A line under the wheel, so a slow connection reads as the game doing something.
      if (!waitOn) { waitOn = true; waitLine = WAIT_LINES[Math.floor(t * 7) % WAIT_LINES.length]; }
      if (age > 0.9 && view.ah > 150) {
        cx.save(); cx.globalAlpha = curtain * Math.min(1, (age - 0.9) * 3); cx.fillStyle = "#EFE7D3"; cx.textAlign = "center"; cx.textBaseline = "top";
        cx.font = "700 " + Math.round(Math.max(13, Math.min(22, view.ah * 0.045))) + "px Rubik, sans-serif";
        cx.fillText(waitLine, lx, ly + r + 12, view.aw - 24); cx.restore();
      }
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
    talk: function (w) { talk = w || null; talkT = 0; },
    // The picture to use for someone's face beside their words.
    homeFit: fitHome,
    face: function (look, cv2) {
      var tries = 0;
      (function go() {
        var k = frameOf(look, 0, look === cast.you ? cast.mood : null), i = img(k) || img("pup-" + look);
        if (!i) { if (tries++ < 40) setTimeout(go, 100); return; }
        var w = i.naturalWidth || i.width, h = i.naturalHeight || i.height, q = h * 0.3;
        cv2.getContext("2d").drawImage(i, (w - q) / 2, 0, q, q, 0, 0, cv2.width, cv2.height);
      })();
    },
    touchAt: touchAt, touch: touch, hush: function () { said = null; },   // a tap on empty floor clears what a thing just said
    light: function (id, how) { if (lit[id]) delete lit[id]; else lit[id] = how; return !!lit[id]; },
    react: function (k) { react = { k: k, t: 0 }; },
    set: function (s) { if (s !== scene) { snapshot(); age = shown = 0; react = null; } scene = s; hots = []; computeView(); return s; },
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
