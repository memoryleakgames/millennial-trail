/* Millennial Trail: the four v1 mini-games. Untimed, skippable, and a bad result only costs a little.
 *  park:  drive the rental truck into the driveway, seen from above (back it in for a bonus)
 *  couch: two movers carry the couch through the apartment to its spot; each bump is a dent
 *  bill:  split the bill; one friend only had a side salad
 *  load:  the load shifts; things lean slowly and you strap down two
 *  yard:  yard sale; buyers haggle over what didn't fit
 *  pack:  fit your stuff into the vehicle's cargo grid (every move, not a random event)
 * Each one draws on the stage (scene type "mini") and uses the panel for words and buttons. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});
  var cur = null, ctx = null, finish = null, t = 0;
  var H = MT.stage.helpers;

  // Ending a mini-game puts back the scene it interrupted (the road, the room), never the title art.
  var before = null;
  // A finished game stays on screen, frozen, behind the card with its result; the next card puts the scene back.
  var frozen = null;
  function end(res) {
    var f = finish, over = cur; cur = null;
    if (res.skipped || res.take || res.change || !over) { leave(); if (before) MT.stage.set(before); }
    else { frozen = { state: over, scene: MT.stage.scene, before: before, cards: 0 }; document.body.classList.remove("folded", "keep", "pad"); }
    if (f) f(res);
  }
  function thaw(stay) { var z = frozen; frozen = null; if (!z) return; leave(); if (!stay && z.before && MT.stage.scene === z.scene) MT.stage.set(z.before); }
  function shown() { return cur || (frozen && frozen.state); }
  // On wide screens the panel is a bar along the bottom: the whole story at first, then just the buttons once
  // you start playing ("?" brings the words back). Games where the words are the game (KEEP) stay open.
  var KEEP = { trivia: 1, yard: 1, bingo: 1 }, openH = 0, barH = 0, barT = 0, pressed = false;
  // What has to stay in view, in scene units: left, top, right, bottom.
  var SAFE = { park: [0, 100, 1820, 915], couch: [120, 170, 1900, 930], pack: [20, 90, 1890, 935], bill: [60, 60, 1740, 1000], load: [300, 500, 1740, 950],
    yard: [340, 420, 1640, 970], darts: [500, 150, 1420, 850], bowl: [180, 300, 1890, 780], gallery: [80, 250, 1840, 880], claw: [150, 120, 1800, 960],
    trivia: [500, 150, 1420, 490], shot: [420, 190, 1500, 925], lawn: [150, 40, 1770, 940], lanyard: [250, 120, 1670, 985], storm: [200, 200, 1700, 790],
    icefish: [400, 130, 1920, 985], ski: [280, 100, 1640, 950], latte: [600, 200, 1300, 985], bingo: [330, 190, 1590, 850], corn: [60, 150, 1860, 985], captcha: [560, 40, 1370, 1045], commute: [500, 40, 1420, 1040] };
  function fold(on) { if (cur && !KEEP[cur.kind]) document.body.classList.toggle("folded", on); }
  function leave() { document.body.classList.remove("side", "mini", "folded", "keep", "pad"); }
  function skipBtn(label, res) { return { label: label, onClick: function () { res.skipped = true; end(res); } }; }
  function arrows(fn) {
    return [
      { label: "←", onClick: function () { fn(-1, 0); } }, { label: "↑", onClick: function () { fn(0, -1); } },
      { label: "↓", onClick: function () { fn(0, 1); } }, { label: "→", onClick: function () { fn(1, 0); } }
    ];
  }

  // Shared bits for the diorama mini-games.
  function cover(cx, key, W, Hh, flipY) {
    cx.save();
    if (flipY) { cx.translate(0, Hh); cx.scale(1, -1); }
    var ok = H.drawImg(key, 0, 0, W, Hh);
    cx.restore();
    if (!ok) { cx.fillStyle = "#3A2E26"; cx.fillRect(0, 0, W, Hh); }
  }
  function sprite(cx, key, x, y, w, h, ang) {   // centered at x, y; turned by ang
    var i = MT.stage.img(key);
    cx.save(); cx.translate(x, y); if (ang) cx.rotate(ang);
    if (i) cx.drawImage(i, -w / 2, -h / 2, w, h);
    else { cx.fillStyle = "#9A8A6A"; cx.fillRect(-w / 2, -h / 2, w, h); cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(-w / 2, -h / 2, w, h); }
    cx.restore();
  }
  // The same, but never stretched: the picture keeps its own shape inside a w by h box.
  function fit(cx, key, x, y, w, h, ang) {
    var a = art(key), k = Math.min(w / a.w, h / a.h);
    if (!(MT.ART || {})[key]) return sprite(cx, key, x, y, w, h, ang);
    sprite(cx, key, x, y, a.w * k, a.h * k, ang);
  }
  function art(key) { return (MT.ART || {})[key] || { w: 1, h: 1 }; }
  function ease(a, b, k) { return a + (b - a) * Math.min(1, k); }
  function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function round5(n) { return n < 10 ? Math.max(1, Math.round(n)) : Math.round(n / 5) * 5; }

  // ---------- Driving, seen from above: shared by "park the truck" and "the couch" ----------
  // One stick (arrows/WASD, a controller's left stick, or a floating joystick under your thumb on a phone):
  // up and down go forward and back, left and right steer. Cars steer like cars; the couch pivots on the spot.
  // Bumping anything costs a dent. Nothing is timed.
  function obb(x, y, ang, L, Wd) {
    var c = Math.cos(ang), s = Math.sin(ang), hx = L / 2, hy = Wd / 2;
    return [[x + c * hx - s * hy, y + s * hx + c * hy], [x - c * hx - s * hy, y - s * hx + c * hy], [x - c * hx + s * hy, y - s * hx - c * hy], [x + c * hx + s * hy, y + s * hx - c * hy]];
  }
  // Vehicles seen from above have rounded corners, so their hit shapes are boxes with the corners cut off
  // (an octagon); square corners crunched across a visible gap.
  function rounded(x, y, ang, L, Wd, cut) {
    var c = Math.cos(ang), s = Math.sin(ang), hx = L / 2, hy = Wd / 2, k = Math.min(hx, hy) * (cut == null ? 0.45 : cut);
    var local = [[hx, hy - k], [hx - k, hy], [-hx + k, hy], [-hx, hy - k], [-hx, -hy + k], [-hx + k, -hy], [hx - k, -hy], [hx, -hy + k]];
    return local.map(function (p) { return [x + c * p[0] - s * p[1], y + s * p[0] + c * p[1]]; });
  }
  function rectPts(r) { return [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]; }
  function overlap(A, B) {   // separating axis test for two convex polygons
    var polys = [A, B];
    for (var p = 0; p < 2; p++) for (var i = 0; i < polys[p].length; i++) {
      var a = polys[p][i], b = polys[p][(i + 1) % polys[p].length], nx = b[1] - a[1], ny = a[0] - b[0];
      var minA = 1e9, maxA = -1e9, minB = 1e9, maxB = -1e9;
      A.forEach(function (q) { var d = q[0] * nx + q[1] * ny; minA = Math.min(minA, d); maxA = Math.max(maxA, d); });
      B.forEach(function (q) { var d = q[0] * nx + q[1] * ny; minB = Math.min(minB, d); maxB = Math.max(maxB, d); });
      if (maxA < minB || maxB < minA) return false;
    }
    return true;
  }
  function angDiff(a, b) { var d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); }

  function makeDrive(def) {
    return {
      start: function (again) {
        var lvl = again || (def.level ? def.level() : 1), L = def.layout(lvl);
        cur = { kind: def.kind, lvl: lvl, L: L, x: L.start[0], y: L.start[1], ang: L.start[2], v: 0, steer: 0, turn: 0,
          bumps: 0, cool: 0, shake: 0, hold: 0, done: false, joy: null, pop: null, spin: 0, marks: [] };
        this.panel();
      },
      panel: function () {
        var c = cur;
        ctx.panel({ title: def.title(c), html: "<b>↑ is always forward, ↓ is always reverse.</b> ← → steer. " + def.text(c),
          actions: [{ label: "Start over", onClick: function () { GAMES[c.kind].start(c.lvl); } }, skipBtn(def.skip[0], def.skip[1])] });
        ctx.input.menu(null);
      },
      body: function (x, y, ang) { return def.model === "car" ? rounded(x, y, ang, def.size[0] * 0.95, def.size[1] * 0.9) : obb(x, y, ang, def.size[0] * 0.92, def.size[1] * 0.86); },
      // Which end is which: a green arrow on the front, a coral one on the back. The one you're driving toward lights up.
      arrow: function (cx, x, y, ang, r, col, on) {
        cx.save(); cx.translate(x, y); cx.rotate(ang); cx.globalAlpha = on ? 1 : 0.75; if (on) cx.scale(1.25, 1.25);
        cx.beginPath(); cx.moveTo(r, 0); cx.lineTo(-r * 0.6, -r * 0.95); cx.lineTo(-r * 0.6, r * 0.95); cx.closePath();
        cx.fillStyle = col; cx.fill(); cx.strokeStyle = "#000"; cx.lineWidth = 5; cx.lineJoin = "round"; cx.stroke(); cx.restore();
      },
      arrows: function (cx, c) {
        var d = def.size[0] / 2 + 34, ca = Math.cos(c.ang), sa = Math.sin(c.ang);
        this.arrow(cx, c.x + ca * d, c.y + sa * d, c.ang, 28, "#80FF84", c.gas > 0.1);
        this.arrow(cx, c.x - ca * d, c.y - sa * d, c.ang + Math.PI, 20, "#FF6B57", c.gas < -0.1);
      },
      legend: function (cx, c) {
        var x = def.legend[0], y = def.legend[1], w = 216, self = this;
        cx.fillStyle = "#000"; cx.fillRect(x + 7, y + 7, w, 150); cx.fillStyle = "#FAF7F0"; cx.fillRect(x, y, w, 150);
        cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(x, y, w, 150);
        [["Forward", -1, "#80FF84", c.gas > 0.1], ["Reverse", 1, "#FF6B57", c.gas < -0.1]].forEach(function (o, i) {
          var ry = y + 40 + i * 70;
          if (o[3]) { cx.fillStyle = o[2]; cx.fillRect(x + 4, ry - 32, w - 8, 64); }
          self.arrow(cx, x + 36, ry, o[1] * Math.PI / 2, 20, o[2], false);
          H.label(o[0], x + 66, ry + 2, 32, "#1E2328", "left", 800);
        });
      },
      hits: function (x, y, ang) {
        var me = this.body(x, y, ang), L = cur.L;
        return L.walls.some(function (r) { return overlap(me, rectPts(r)); }) ||
          L.cars.some(function (o) { return overlap(me, rounded(o.x, o.y, o.ang, o.l * 0.96, o.w * 0.9, 0.6)); });
      },
      update: function (input, dt) {
        var c = cur; if (!c || !dt) return;
        dt = Math.min(dt, 0.05);
        c.cool = Math.max(0, c.cool - dt); c.shake = Math.max(0, c.shake - dt);
        if (c.pop) { c.pop.t -= dt; if (c.pop.t <= 0) c.pop = null; }
        if (c.done) { c.hold += dt; if (c.hold > 1.1 && !c.ended) { c.ended = true; def.finish(c); } return; }
        var m = input.move ? input.move() : { x: 0, y: 0 }, jx = m.x, jy = m.y;
        if (c.joy && c.joy.on) { jx = c.joy.dx; jy = c.joy.dy; }
        jx = Math.max(-1, Math.min(1, jx)); jy = Math.max(-1, Math.min(1, jy));
        c.gas = -jy;
        var gas = -jy, ox = c.x, oy = c.y, oa = c.ang;
        if (def.model === "car") {
          var top = gas >= 0 ? def.speed : def.speed * 0.6;
          c.v += (gas * top - c.v) * Math.min(1, dt * (gas ? 2.2 : 3.5));
          c.steer += (jx * 0.62 - c.steer) * Math.min(1, dt * 8);
          c.ang += c.v / (def.size[0] * 0.62) * Math.tan(c.steer) * dt;
        } else {
          c.v += (gas * def.speed - c.v) * Math.min(1, dt * 6);
          c.turn = jx * def.turnRate * (Math.abs(c.v) > def.speed * 0.4 ? 0.55 : 1);
          c.ang += c.turn * dt;
          if (Math.abs(c.turn) > 0.3 && Math.abs(c.v) < def.speed * 0.3) { c.spin += dt; if (c.spin > 0.45 && !c.pop) { c.pop = { text: "PIVOT!", t: 0.8 }; c.spin = -0.6; } } else c.spin = 0;
        }
        c.x += Math.cos(c.ang) * c.v * dt; c.y += Math.sin(c.ang) * c.v * dt;
        if (this.hits(c.x, c.y, c.ang)) {
          c.x = ox; c.y = oy; c.ang = oa;
          if (Math.abs(c.v) > def.speed * 0.15 && !c.cool) {
            c.bumps++; c.cool = 0.6; c.shake = 0.25; ctx.sfx.thump(); this.panel();
            var hx = c.x + Math.cos(c.ang) * Math.sign(c.v) * def.size[0] * 0.5, hy = c.y + Math.sin(c.ang) * Math.sign(c.v) * def.size[0] * 0.5;
            c.marks.push({ x: hx, y: hy, r: 10 + ctx.rnd() * 8 }); c.pop = { text: def.bumpWord, t: 0.7 };
          }
          c.v = -c.v * 0.25;
        }
        var T = c.L.target, inside = c.x > T.x - T.w / 2 && c.x < T.x + T.w / 2 && c.y > T.y - T.h / 2 && c.y < T.y + T.h / 2;
        var lined = T.angs.some(function (a) { return angDiff(c.ang, a) < 0.3; });
        if (inside && lined && Math.abs(c.v) < def.speed * 0.12) { c.hold += dt; if (c.hold > 0.5) { c.done = true; c.hold = 0; ctx.sfx.good(); c.pop = { text: def.doneWord(c), t: 1.6 }; } }
        else c.hold = 0;
      },
      draw: function (cx, W, Hh, tt) {
        var c = cur, L = c.L, sx = c.shake && !MT.reducedMotion() ? Math.sin(tt * 90) * 6 : 0;
        cx.save(); cx.translate(sx, 0);
        cover(cx, def.bg, W, Hh, def.flipBg);
        c.marks.forEach(function (m) { cx.fillStyle = "rgba(30,20,10,.45)"; cx.beginPath(); cx.ellipse(m.x, m.y, m.r, m.r * 0.6, 0.5, 0, 7); cx.fill(); });
        // the spot to aim for: a dashed outline of where you should end up
        var T = L.target;
        cx.save(); cx.translate(T.x, T.y); cx.rotate(T.angs[0]);
        cx.fillStyle = c.done ? "rgba(34,170,58,.28)" : "rgba(255,200,69,.22)"; cx.fillRect(-def.size[0] / 2 - 10, -def.size[1] / 2 - 10, def.size[0] + 20, def.size[1] + 20);
        cx.setLineDash([16, 12]); cx.lineWidth = 5; cx.strokeStyle = c.done ? "#22AA3A" : "#FFC845";
        cx.strokeRect(-def.size[0] / 2 - 10, -def.size[1] / 2 - 10, def.size[0] + 20, def.size[1] + 20); cx.setLineDash([]); cx.restore();
        H.tag(T.label, T.x, T.y - T.h / 2 - 34, 30, "#FFC845");
        L.cars.forEach(function (o) {
          cx.fillStyle = "rgba(0,0,0,.28)"; cx.save(); cx.translate(o.x + 10, o.y + 12); cx.rotate(o.ang); cx.fillRect(-o.l / 2, -o.w / 2, o.l, o.w); cx.restore();
          sprite(cx, o.key, o.x, o.y, o.l, o.w, o.ang);
        });
        cx.fillStyle = "rgba(0,0,0,.3)"; cx.save(); cx.translate(c.x + 12, c.y + 14); cx.rotate(c.ang); cx.fillRect(-def.size[0] / 2, -def.size[1] / 2, def.size[0], def.size[1]); cx.restore();
        sprite(cx, def.key, c.x, c.y, def.size[0], def.size[1], c.ang);
        if (!c.done) this.arrows(cx, c);
        if (c.pop) H.tag(c.pop.text, c.x, c.y - 110, 40, c.pop.text === def.bumpWord ? "#FF6B57" : "#FFC845");
        cx.restore();
        H.score(def.bumpLabel + ": " + c.bumps, def.hud[0], def.hud[1], 34, c.bumps ? "#FF6B57" : "#CFF1D5");
        this.legend(cx, c);
        if (c.joy && c.joy.on) {   // the floating thumbstick
          H.tag("Forward", c.joy.x, c.joy.y - 170, 44, "#80FF84"); H.tag("Reverse", c.joy.x, c.joy.y + 170, 44, "#FF6B57");
          cx.strokeStyle = "rgba(255,255,255,.75)"; cx.lineWidth = 6; cx.beginPath(); cx.arc(c.joy.x, c.joy.y, 110, 0, 7); cx.stroke();
          cx.fillStyle = "rgba(255,255,255,.85)"; cx.beginPath(); cx.arc(c.joy.x + c.joy.dx * 110, c.joy.y + c.joy.dy * 110, 46, 0, 7); cx.fill();
          cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.stroke();
        }
      },
      pointer: function (type, p) {
        var c = cur; if (!c || c.done) return;
        if (type === "down") c.joy = { on: true, x: p.x, y: p.y, dx: 0, dy: 0 };
        else if (type === "move" && c.joy && c.joy.on) {
          var dx = (p.x - c.joy.x) / 110, dy = (p.y - c.joy.y) / 110, d = Math.hypot(dx, dy);
          if (d > 1) { dx /= d; dy /= d; }
          c.joy.dx = Math.abs(dx) < 0.12 ? 0 : dx; c.joy.dy = Math.abs(dy) < 0.12 ? 0 : dy;
        } else if (type === "up" && c.joy) c.joy.on = false;
      }
    };
  }

  // Park the truck: the lot (the photo is flipped so its driveway is on the right, halfway up).
  // Lot 1 is a straight run; lot 2 puts a row of cars in the way; lot 3 also squeezes the driveway's mouth.
  var LOT = { x0: 232, x1: 1536, y0: 54, y1: 907, dwy0: 330, dwy1: 512, dwx1: 1800 };
  // What you park depends on how you moved: the rental truck, the friend's van, or your own hatchback
  // (also what you drive when the pods carry your stuff).
  var PARKED = {
    truck: { key: "toptruck", size: [300, 136], name: "the rental truck", bill: "The rental place will charge" },
    van: { key: "topme-van", size: [250, 112], name: "the van", bill: "Your friend will want" },
    hatch: { key: "topme-hatch", size: [200, 100], name: "your car", bill: "Touching up the paint will cost" }
  };
  function parked() { var v = PARKED[ctx.run.vehicle] || PARKED.hatch; return MT.ART && !MT.ART[v.key] ? PARKED.truck : v; }
  var PARKDEF = {
    kind: "park", bg: "mini-lot", flipBg: true, key: "toptruck", size: [300, 136], model: "car", speed: 300,
    bumpWord: "CRUNCH", bumpLabel: "Bumps", hud: [420, 140], legend: [10, 600],
    level: function () { var v = parked(); PARKDEF.key = v.key; PARKDEF.size = v.size; return ctx.run.flags.parks = (ctx.run.flags.parks || 0) + 1; },
    title: function (c) { return "Park " + (ctx.run.vehicle === "truck" ? "the truck" : ctx.run.vehicle === "van" ? "the van" : "the car") + " · lot " + Math.min(3, c.lvl); },
    text: function (c) { return "Park in the driveway on the right. Back in to impress the neighbors. Bumps: " + c.bumps + "."; },
    skip: ["Get a neighbor to do it", { fx: { money: -40 }, text: "A neighbor named Lou parked it in one go. He accepted $40 and your eternal respect." }],
    doneWord: function (c) { return angDiff(c.ang, Math.PI) < 0.3 ? "BACKED IN!" : "PARKED!"; },
    finish: function (c) {
      var back = angDiff(c.ang, Math.PI) < 0.3, n = c.bumps;
      end({ fx: { money: -20 * n, sanity: n === 0 ? (back ? 7 : 5) : n <= 2 ? 3 : 1 },
        text: (back ? "Backed in like a pro" : "Nose-first, but parked") + (n ? ", with " + n + " bump" + (n > 1 ? "s" : "") + ". " + parked().bill + " $" + 20 * n + "." : ", not a scratch.") + (back && !n ? " The whole street saw." : "") });
    },
    layout: function (lvl) {
      var cars = [], keys = ["topcar-1", "topcar-2", "topcar-3", "topcar-4", "toplong-1", "toplong-2"], k = 0;
      function park(x, y, ang, long) { var key = long ? "toplong-" + (1 + k % 2) : keys[k % 4]; k++; cars.push({ x: x, y: y, ang: ang, key: key, l: long ? 250 : 200, w: long ? 108 : 100 }); }
      // stalls along the top and bottom edges, nose in, with a few empty ones
      for (var i = 0; i < 9; i++) {
        var sx = 330 + i * 130;
        if (ctx.rnd() > 0.25) park(sx, LOT.y0 + 110, Math.PI / 2, false);
        if (ctx.rnd() > 0.25 && sx < 1420) park(sx, LOT.y1 - 110, -Math.PI / 2, false);
      }
      if (lvl >= 2) { park(820, 440, 0, true); park(1080, 440, 0, false); }
      if (lvl >= 3) park(1470, 600, Math.PI / 2, false);
      var walls = [
        [0, 0, 1920, LOT.y0], [0, LOT.y1, 1920, 1080], [0, 0, LOT.x0, 1080],
        [LOT.x1, 0, 1920, LOT.dwy0], [LOT.x1, LOT.dwy1, 1920, 1080], [LOT.dwx1, 0, 1920, 1080]
      ];
      return { start: [420, lvl >= 2 ? 600 : 420, 0], cars: cars, walls: walls,
        target: { x: 1660, y: (LOT.dwy0 + LOT.dwy1) / 2, w: 200, h: 120, angs: [Math.PI, 0], label: "Driveway" } };
    }
  };
  var PARK = makeDrive(PARKDEF);

  // The couch: two movers shuffle it through the apartment, seen from above with the roof off.
  // Walls are measured from the floor-plan art (1920x1080 scene). The doorway into the living room is the gap.
  var COUCH = makeDrive({
    kind: "couch", bg: "mini-house", key: "topcouch", size: [290, 128], model: "tank", speed: 150, turnRate: 1.5,
    bumpWord: "THUD", bumpLabel: "Dents", hud: [1780, 1040], legend: [1676, 420],
    title: function () { return "The couch"; },
    text: function (c) { return "Get the couch to its spot facing the TV. When in doubt: pivot. Dents: " + c.bumps + "."; },
    skip: ["Leave it on the curb", { fx: { lose: "couch", sanity: -3 }, text: "The couch lives on the curb now. Someone took it within the hour. It's happier there." }],
    doneWord: function (c) { return c.bumps ? "MADE IT!" : "NOT A SCRATCH!"; },
    finish: function (c) {
      var d = c.bumps;
      end({ fx: { money: -15 * d, sanity: d <= 2 ? 6 : 1 },
        text: d ? "The couch made it. So did " + d + " dent" + (d > 1 ? "s" : "") + ". That's $" + 15 * d + " off the deposit." : "Not a scratch. The landlord will never know how good you are." });
    },
    layout: function () {
      return { start: [400, 790, 0], cars: [],
        walls: [
          [0, 0, 1920, 180], [0, 0, 762, 656], [695, 0, 762, 724],          // top wall; the kitchen (closed off); the kitchen's side wall
          [0, 656, 200, 728], [0, 728, 128, 905], [0, 905, 262, 1080],      // the front door on the left
          [0, 928, 1920, 1080], [1648, 0, 1920, 1080],                        // bottom and right walls
          [695, 676, 1010, 724], [1214, 676, 1920, 724],                      // the hall wall, with the doorway between
          [568, 858, 724, 928],                                               // the shoe pile
          [1088, 150, 1338, 272], [1515, 130, 1690, 312]                      // TV stand, the big plant
        ],
        target: { x: 1300, y: 590, w: 260, h: 110, angs: [Math.PI, 0], label: "Couch goes here" } };
    }
  });

  // ---------- Split the bill: drag each dish to whoever ate it ----------
  var DISH_ART = { "Side salad": "food-salad", "Steak": "food-steak", "Three cocktails": "food-cocktails", "Pasta": "food-pasta", "Fries": "food-fries", "Shared dessert": "food-dessert" };
  var SEAT_COL = ["#FFC845", "#3DA5F4", "#FF6B57", "#B9A6FF"];
  var BILL = {
    start: function () {
      var r = ctx.run, f1 = r.friends[0], f2 = r.friends[1] || r.friends[0];
      cur = { kind: "bill", people: [r.you.name, f1.name, f2.name], broke: [f1, f2].filter(function (f) { return f.quirk === "broke"; })[0], drag: null, dishes: [
        { n: "Side salad", p: 9, right: 1 }, { n: "Steak", p: 34, right: 2 }, { n: "Three cocktails", p: 36, right: 2 },
        { n: "Pasta", p: 19, right: 0 }, { n: "Fries", p: 8, right: 3 }, { n: "Shared dessert", p: 12, right: 3 }
      ].map(function (d) { d.who = -1; return d; }) };
      this.panel();
    },
    names: function () { return cur.people.concat(["Split it"]); },
    // Everything happens on the table: drag a dish onto a coaster, or tap it to switch who pays. With keys or a
    // controller, left and right pick a dish (then "Pay up"), and confirm switches who pays. The panel only tells the story.
    panel: function () {
      var c = cur, left = c.dishes.filter(function (d) { return d.who < 0; }).length;
      ctx.panel({ title: "Split the bill",
        text: c.people[1] + " only had the side salad. " + c.people[2] + " had the steak and “one” cocktail. You had the pasta. Everyone picked at the fries and dessert. Drag each dish to whoever ate it, or tap a dish to switch who pays.",
        actions: [{ label: left ? "Pay up (" + left + " left)" : "Pay up", go: true, disabled: left > 0, onClick: function () { BILL.done(); } }] });
      ctx.input.menu(null);
    },
    owes: function () { var o = [0, 0, 0]; cur.dishes.forEach(function (d) { if (d.who === 3) o = o.map(function (v) { return v + d.p / 3; }); else if (d.who >= 0) o[d.who] += d.p; }); return o; },
    done: function () {
      var c = cur, wrong = c.dishes.filter(function (d) { return d.who !== d.right; }).length, mine = this.owes()[0];
      var broke = c.broke ? " " + c.broke.name + " will pay you back. Eventually. Spiritually." : "";
      end({ fx: { money: -Math.round(mine), sanity: wrong ? -2 * wrong : 6 },
        text: (wrong ? "Close. " + c.people[1] + " squints at the receipt. You paid $" + Math.round(mine) + ". The group chat will discuss this." : "Perfect split. You paid $" + Math.round(mine) + ". " + c.people[1] + " looked at you like you'd saved their life.") + broke });
    },
    update: function (input) {
      var c = cur, n = c.dishes.length, left = c.dishes.filter(function (d) { return d.who < 0; }).length;
      if (input.pressed("right")) { c.sel = c.sel == null ? 0 : (c.sel + 1) % (n + 1); ctx.sfx.tick(); }
      if (input.pressed("left")) { c.sel = c.sel == null ? 0 : (c.sel + n) % (n + 1); ctx.sfx.tick(); }
      if (input.pressed("confirm") && c.sel != null) {
        if (c.sel < n) { var d = c.dishes[c.sel]; d.who = (d.who + 1) % 4; ctx.sfx.box(); this.panel(); }
        else if (!left) this.done();
      }
    },
    spot: function (i) { return { x: 760 + (i % 3) * 330, y: 280 + Math.floor(i / 3) * 290 }; },
    seat: function (k) { return { x: 700 + k * 310, y: 868 }; },
    onSeat: function (d) {
      var s = this.seat(d.who), same = cur.dishes.filter(function (e) { return e.who === d.who; }), k = same.indexOf(d);
      var a = -Math.PI / 2 + (k - (same.length - 1) / 2) * 0.6;
      return { x: s.x + Math.cos(a) * 140, y: s.y + Math.sin(a) * 120 };
    },
    draw: function (cx, W, Hh) {
      var c = cur, names = this.names(), self = this, o = this.owes();
      cover(cx, "mini-table", W, Hh);
      // the receipt
      var rx = 80, ry = 80, rw = 440, rh = 820, z;
      cx.fillStyle = "rgba(0,0,0,.3)"; cx.fillRect(rx + 10, ry + 12, rw, rh);
      cx.fillStyle = "#FBF8EE"; cx.beginPath(); cx.moveTo(rx, ry); cx.lineTo(rx + rw, ry);
      for (z = 0; z <= 22; z++) cx.lineTo(rx + rw - z * rw / 22, ry + rh + (z % 2 ? 14 : 0));
      cx.closePath(); cx.fill();
      H.label("THE CORNER BAR", rx + rw / 2, ry + 50, 30, "#1E2328", "center", 800);
      H.label("Table 6 · 3 guests", rx + rw / 2, ry + 90, 22, "#4C5966", "center", 500);
      c.dishes.forEach(function (d, i) {
        var y = ry + 150 + i * 62;
        H.label(d.n, rx + 30, y, 24, "#1E2328", "left", 500); H.label("$" + d.p, rx + rw - 30, y, 24, "#1E2328", "right", 700);
        if (d.who >= 0) { cx.fillStyle = SEAT_COL[d.who]; cx.fillRect(rx + 30, y + 16, 12, 12); H.label(names[d.who], rx + 50, y + 22, 18, "#4C5966", "left", 500); }
      });
      cx.strokeStyle = "#1E2328"; cx.setLineDash([6, 6]); cx.lineWidth = 2; cx.beginPath(); cx.moveTo(rx + 30, ry + 540); cx.lineTo(rx + rw - 30, ry + 540); cx.stroke(); cx.setLineDash([]);
      c.people.forEach(function (n, k) { H.label(n + " pays", rx + 30, ry + 590 + k * 50, 26, "#1E2328", "left", 700); H.label(money(o[k]), rx + rw - 30, ry + 590 + k * 50, 26, "#1E2328", "right", 800); });
      // coasters: one per person, plus a shared one
      names.forEach(function (n, k) {
        var s = self.seat(k), hot = c.drag && Math.hypot(c.drag.x - s.x, c.drag.y - s.y) < 130;
        cx.fillStyle = "rgba(0,0,0,.3)"; cx.beginPath(); cx.arc(s.x + 6, s.y + 8, 92, 0, 7); cx.fill();
        var cr = hot ? 108 : 98;
        if (H.drawImg("sprite-coaster", s.x - cr, s.y - cr, cr * 2, cr * 2)) {   // a felt coaster, dyed
          cx.save(); cx.globalCompositeOperation = "multiply"; cx.fillStyle = SEAT_COL[k]; cx.beginPath(); cx.arc(s.x, s.y, cr * 0.97, 0, 7); cx.fill(); cx.restore();
        } else {
          cx.fillStyle = SEAT_COL[k]; cx.beginPath(); cx.arc(s.x, s.y, cr, 0, 7); cx.fill();
          cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.stroke();
        }
        H.label(n, s.x, s.y, 30, "#1E2328", "center", 800);
      });
      c.dishes.forEach(function (d, i) {
        if (c.drag && c.drag.i === i) return;
        var p = d.who >= 0 ? self.onSeat(d) : self.spot(i), sz = d.who >= 0 ? 110 : 230, a = art(DISH_ART[d.n]);
        sprite(cx, DISH_ART[d.n], p.x, p.y, sz, sz * a.h / a.w);
        if (d.who < 0) H.tag(d.n + " $" + d.p, p.x, p.y + 140, 24, "#FAF7F0");
      });
      if (c.sel != null) {   // the keyboard / controller cursor
        var q = c.sel < c.dishes.length ? (c.dishes[c.sel].who >= 0 ? self.onSeat(c.dishes[c.sel]) : self.spot(c.sel)) : null;
        if (q) { var rr = c.dishes[c.sel].who >= 0 ? 72 : 135; cx.strokeStyle = "#FFC845"; cx.lineWidth = 8; cx.strokeRect(q.x - rr, q.y - rr, rr * 2, rr * 2); }
        else H.tag(c.dishes.some(function (d) { return d.who < 0; }) ? "Give every dish to someone first" : "Press confirm to pay up", 1180, 1040, 30, "#FFC845");
      }
      if (c.drag) { var dd = c.dishes[c.drag.i], da = art(DISH_ART[dd.n]); sprite(cx, DISH_ART[dd.n], c.drag.x, c.drag.y, 230, 230 * da.h / da.w); }
    },
    hitDish: function (p) {
      for (var i = cur.dishes.length - 1; i >= 0; i--) {
        var d = cur.dishes[i], q = d.who >= 0 ? this.onSeat(d) : this.spot(i), r = d.who >= 0 ? 60 : 120;
        if (Math.abs(p.x - q.x) < r && Math.abs(p.y - q.y) < r) return i;
      }
      return -1;
    },
    pointer: function (type, p) {
      var c = cur, self = this;
      if (type === "down") { var i = this.hitDish(p); if (i >= 0) c.drag = { i: i, x: p.x, y: p.y, sx: p.x, sy: p.y }; }
      else if (type === "move" && c.drag) { c.drag.x = p.x; c.drag.y = p.y; }
      else if (type === "up" && c.drag) {
        var d = c.dishes[c.drag.i], moved = Math.hypot(p.x - c.drag.sx, p.y - c.drag.sy) > 20, seat = -1;
        this.names().forEach(function (n, k) { var s = self.seat(k); if (Math.hypot(p.x - s.x, p.y - s.y) < 140) seat = k; });
        if (seat >= 0) d.who = seat; else if (!moved) d.who = (d.who + 1) % 4;
        c.drag = null; ctx.sfx.box(); this.panel();
      }
    }
  };

  // ---------- The load shifts: things lean, slowly; strap down what you can ----------
  var LOAD = {
    start: function () {
      var r = ctx.run, opts = r.stuff.slice().sort(function () { return ctx.rnd() - 0.5; }).slice(0, 4);
      if (opts.length < 2) { end({ fx: { sanity: -1 }, text: "Something rolled around back there. It was a single orange. It's fine." }); return; }
      cur = { kind: "load", need: Math.min(2, opts.length - 1), over: 0,
        items: opts.map(function (id, i) { return { id: id, lean: 0, dir: i % 2 ? 1 : -1, speed: 0.05 + ctx.rnd() * 0.035, wait: 1.2 + i * 0.9, strap: false, fell: false, fall: 0 }; }) };
      this.panel();
    },
    straps: function () { return cur.need - cur.items.filter(function (it) { return it.strap; }).length; },
    panel: function () {
      var c = cur, left = this.straps();
      ctx.panel({ title: "The load shifts", text: "Everything is leaning, very slowly. Tap what you'd hate to lose. Straps left: " + left + ".",
        items: c.items.map(function (it) {
          return { label: MT.STUFF[it.id].name, on: it.strap, disabled: it.fell || (!it.strap && left <= 0), chips: [[it.fell ? "fell" : it.strap ? "strapped" : MT.STUFF[it.id].kind, it.fell ? "bad" : it.strap ? "good" : ""]], onPick: function () { LOAD.strap(it); } };
        }),
        actions: [{ label: "Let the rest fall", go: true, onClick: function () { c.items.forEach(function (it) { if (!it.strap && !it.fell) LOAD.drop(it); }); } }] });
    },
    strap: function (it) { if (it.fell || it.strap || this.straps() <= 0) return; it.strap = true; ctx.sfx.pick(); this.panel(); },
    drop: function (it) { it.fell = true; ctx.sfx.thump(); this.panel(); },
    update: function (input, dt) {
      var c = cur, self = this;
      c.items.forEach(function (it) {
        if (it.strap) { it.lean = ease(it.lean, 0, dt * 8); return; }
        if (it.fell) { it.fall = Math.min(1, it.fall + dt * 3); return; }
        if ((it.wait -= dt) > 0) return;
        it.lean += dt * it.speed * (MT.reducedMotion() ? 0.6 : 1);
        if (it.lean > 0.55) self.drop(it);
      });
      if (c.items.every(function (it) { return it.strap || it.fell && it.fall >= 1; })) { c.over += dt; if (c.over > 0.8 && !c.ended) { c.ended = true; this.done(); } }
    },
    done: function () {
      var r = ctx.run, broke = [];
      cur.items.forEach(function (it) { if (it.fell && ctx.rnd() < 0.6) { broke.push(MT.STUFF[it.id].name); var k = r.stuff.indexOf(it.id); if (k >= 0) r.stuff.splice(k, 1); } });
      end({ fx: { sanity: broke.length ? -3 : 4 }, text: broke.length ? "Casualties: " + broke.join(", ") + ". A moment of silence at the next rest stop." : "Everything survived. You re-stacked it like a game of very sad blocks." });
    },
    place: function (i) { return { x: 540 + i * 290, y: 905 }; },
    size: function (id) { var a = art("item-" + id), h = 250; if (a.w / a.h > 1.6) h = 160; return { h: h, w: h * a.w / a.h }; },
    draw: function (cx, W, Hh, tt) {
      var self = this;
      cover(cx, "mini-truckbox", W, Hh);
      cur.items.forEach(function (it, i) {
        var p = self.place(i), z = self.size(it.id), ang = it.fell ? it.dir * (0.55 + it.fall * 0.95) : it.lean * it.dir;
        var wob = !it.strap && !it.fell && it.wait <= 0 && !MT.reducedMotion() ? Math.sin(tt * 9 + i) * 0.012 : 0;
        cx.save(); cx.translate(p.x + it.dir * z.w / 2, p.y); cx.rotate(ang + wob); cx.translate(-it.dir * z.w / 2, 0);
        H.item(it.id, 0, 0, z.h);
        if (it.strap) {
          cx.fillStyle = "#F2B630"; cx.fillRect(-z.w / 2 - 10, -z.h * 0.55, z.w + 20, 26);
          cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(-z.w / 2 - 10, -z.h * 0.55, z.w + 20, 26);
          cx.fillStyle = "#9A9A9A"; cx.fillRect(-14, -z.h * 0.55 - 4, 28, 34);
        }
        cx.restore();
        if (it.fell) H.tag("CRASH", p.x, p.y - z.h - 40, 30, "#FF6B57");
        else if (it.strap) H.tag("strapped", p.x, p.y - z.h - 40, 26, "#CFF1D5");
        else if (it.lean > 0.3) H.tag("!!", p.x, p.y - z.h - 40, 30, "#FFC845");
      });
      H.score("Straps left: " + this.straps(), 330, 120, 34, "#FFC845");
    },
    pointer: function (type, p) {
      if (type !== "down") return;
      var self = this;
      cur.items.forEach(function (it, i) { var q = self.place(i), z = self.size(it.id); if (Math.abs(p.x - q.x) < z.w / 2 + 30 && p.y < q.y + 20 && p.y > q.y - z.h - 40) self.strap(it); });
    }
  };

  // ---------- Yard sale: what didn't fit goes on a folding table; buyers haggle ----------
  var BUYERS = ["buyer1", "buyer2", "buyer3", "stranger"];
  var LINES = ["Final offer.", "Cash. Today. Now.", "It's got a scratch.", "My cousin has one.", "I'm doing you a favor."];
  var YARD = {
    start: function () {
      var left = (ctx.opts && ctx.opts.left || []).slice();
      cur = { kind: "yard", left: left, on: left.slice(), i: -1, earned: 0, sold: [], curb: [], hurt: 0, buyer: null };
      this.next();
    },
    next: function () {
      var c = cur; c.i++;
      if (c.i >= c.left.length) return this.wrap();
      var id = c.left[c.i], v = Math.max(4, MT.STUFF[id].value), max = v * (0.7 + ctx.rnd() * 0.6), offer = round5(max * (0.35 + ctx.rnd() * 0.25));
      c.buyer = { look: BUYERS[c.i % BUYERS.length], x: 1.15, to: 0.76, id: id, max: max, offer: offer, ask: round5(Math.max(v, offer * 1.6)), line: LINES[c.i % LINES.length], bubble: "$" + offer + "?" };
      this.ask();
    },
    ask: function () {
      var c = cur, b = c.buyer, nm = MT.STUFF[b.id].name;
      ctx.panel({ who: "A bargain hunter", title: nm, text: "“I'll give you $" + b.offer + " for it. " + b.line + "” " + (MT.STUFF[b.id].value ? "(It's worth about $" + MT.STUFF[b.id].value + " to you.)" : "(It's worth nothing to anyone else. To you, a lot.)"),
        actions: [{ label: "Deal: $" + b.offer, go: true, onClick: function () { YARD.sell(b.offer); } },
          { label: "Counter: $" + b.ask, onClick: function () { YARD.counter(); } },
          { label: "Curb it", onClick: function () { YARD.curb("You wave them off. It goes to the curb. Someone will want it."); } },
          { label: "Curb everything", onClick: function () { YARD.wrap(true); } }] });
    },
    counter: function () {
      var c = cur, b = c.buyer;
      if (b.ask <= b.max) { b.bubble = "Fine."; return this.sell(b.ask, "“Fine. $" + b.ask + ".” They count it out in fives."); }
      if (ctx.rnd() < 0.5) {
        var mid = round5((b.offer + b.max) / 2); b.bubble = "$" + mid + "?";
        ctx.panel({ who: "A bargain hunter", title: MT.STUFF[b.id].name, text: "“$" + b.ask + "? Ha. $" + mid + ", and I'm walking away from my own dignity here.”",
          actions: [{ label: "Deal: $" + mid, go: true, onClick: function () { YARD.sell(mid); } }, { label: "Curb it", onClick: function () { YARD.curb("No deal. It goes to the curb."); } }] });
        return;
      }
      b.bubble = "Pass."; this.curb("“For that? No.” They walk off with a free coaster from the box. It goes to the curb.");
    },
    sell: function (n, line) {
      var c = cur, b = c.buyer, sad = MT.STUFF[b.id].kind === "sentimental";
      c.earned += n; c.sold.push(b.id); if (sad) c.hurt++;
      c.on.splice(c.on.indexOf(b.id), 1); b.to = -0.3; b.carry = b.id; ctx.sfx.good();
      this.after((line || "Sold for $" + n + ".") + (sad ? " It hurt a little." : ""));
    },
    curb: function (line) { var c = cur, b = c.buyer; c.curb.push(b.id); c.on.splice(c.on.indexOf(b.id), 1); b.to = 1.25; ctx.sfx.box(); this.after(line); },
    after: function (line) {
      ctx.panel({ text: line + " Total so far: " + money(cur.earned) + ".", actions: [{ label: cur.i + 1 < cur.left.length ? "Next buyer" : "Close up the sale", go: true, def: true, onClick: function () { YARD.next(); } }] });
    },
    wrap: function (all) {
      var c = cur;
      end({ earned: c.earned, fx: { sanity: (c.sold.length ? 1 : 2) - c.hurt },
        text: all ? "You put a FREE sign on everything and went inside." + (c.earned ? " You made " + money(c.earned) + " before that." : "") :
          c.sold.length ? "Yard sale over. " + money(c.earned) + " in your pocket, " + c.sold.length + " thing" + (c.sold.length > 1 ? "s" : "") + " gone to new homes." + (c.curb.length ? " The rest went to the curb." : "") : "Nobody bought anything. Everything went to the curb. The curb is thriving." });
    },
    update: function (input, dt) { var b = cur.buyer; if (b) b.x = ease(b.x, b.to, dt * (b.to < 0 || b.to > 1.2 ? 1.6 : 3)); },
    draw: function (cx, W, Hh) {
      var c = cur, b = c.buyer;
      cover(cx, "mini-yard", W, Hh);
      var x0 = W * 0.19, x1 = W * 0.47, top = 634, list = c.on.slice(0, 6), step = (x1 - x0) / Math.max(1, list.length);
      list.forEach(function (id, k) {
        var a = art("item-" + id), h = Math.min(150, 150 * 1.4 * a.h / a.w), x = x0 + step * (k + 0.5);
        H.item(id, x, top + 4, h);
        H.tag(b && b.id === id ? "?" : "$", x, top + 40, 22, b && b.id === id ? "#FFC845" : "#FAF7F0");
      });
      H.puppet(ctx.run.you.look, W * 0.56, 960, 430, 1, 0);
      if (b) {
        H.puppet(b.look, W * b.x, 960, 440, b.to > 1 ? 1 : -1, 1);
        if (b.carry) { var ca = art("item-" + b.carry); H.item(b.carry, W * b.x - 60, 820, Math.min(140, 140 * 1.4 * ca.h / ca.w)); }
        else if (b.x < 0.9) H.tag(b.bubble, W * b.x, 470, 40, "#FFC845");
      }
      H.score("Earned " + money(c.earned), W * 0.86, 90, 36, "#CFF1D5");
    }
  };

  // ---------- Pack the car: fit your stuff into the cargo grid ----------
  // Each thing is a block sized by its slots (1 = 1x1, 2 = 2x1, 3 = 3x1, 4 = 2x2) and can be turned.
  // Drag it in, or tap it then tap a spot, or pick it in the panel and use the arrows. Untimed.
  var GRIDS = { hatch: [5, 2], van: [5, 3], truck: [5, 4], pods: [8, 5] };
  var PAINT = { hatch: "#9DB59A", van: "#D9822B", truck: "#E8E2D2", pods: "#8C9096" };
  var SHAPE = { 1: [1, 1], 2: [2, 1], 3: [3, 1], 4: [2, 2] };
  var PACK = {
    start: function () {
      var o = ctx.opts, g = GRIDS[o.vehicle] || GRIDS.hatch;
      cur = { kind: "pack", vehicle: o.vehicle, cols: g[0], rows: g[1], stuff: o.stuff.slice(), placed: [], held: null, drag: null, cursor: 0, seats: [] };
      // Car seats are bolted in: two slots each, at the front of the cargo space.
      for (var k = 0; k < (o.seats || 0); k++) cur.seats.push({ x: g[0] - 2, y: k % g[1], w: 2, h: 1 });
      (o.take || []).forEach(function (id) { var i = cur.stuff.indexOf(id); if (i >= 0) PACK.autoOne(i); });
      this.panel();
    },
    shape: function (i, turned) { var s = SHAPE[MT.STUFF[cur.stuff[i]].slots] || [1, 1]; return turned ? [s[1], s[0]] : [s[0], s[1]]; },
    isPlaced: function (i) { return cur.placed.some(function (p) { return p.i === i; }); },
    pile: function () { var out = []; for (var i = 0; i < cur.stuff.length; i++) if (!this.isPlaced(i) && (!cur.held || cur.held.i !== i)) out.push(i); return out; },
    used: function () { return cur.placed.reduce(function (s, p) { return s + MT.STUFF[cur.stuff[p.i]].slots; }, 0); },
    fits: function (x, y, w, h) {
      if (x < 0 || y < 0 || x + w > cur.cols || y + h > cur.rows) return false;
      if (cur.seats.some(function (p) { return x < p.x + p.w && p.x < x + w && y < p.y + p.h && p.y < y + h; })) return false;
      return !cur.placed.some(function (p) { return x < p.x + p.w && p.x < x + w && y < p.y + p.h && p.y < y + h; });
    },
    spot: function (w, h) { for (var y = 0; y < cur.rows; y++) for (var x = 0; x < cur.cols; x++) if (this.fits(x, y, w, h)) return { x: x, y: y }; return null; },
    autoOne: function (i) {
      for (var turn = 0; turn < 2; turn++) {
        var s = this.shape(i, turn === 1), at = this.spot(s[0], s[1]);
        if (at) { cur.placed.push({ i: i, x: at.x, y: at.y, w: s[0], h: s[1], turned: turn === 1 }); return true; }
      }
      return false;
    },
    autoAll: function () {
      cur.held = null;
      var order = this.pile().sort(function (a, b) {
        var A = MT.STUFF[cur.stuff[a]], B = MT.STUFF[cur.stuff[b]];
        return (B.kind === "sentimental") - (A.kind === "sentimental") || B.joy - A.joy || B.slots - A.slots;
      });
      var n = 0; order.forEach(function (i) { if (PACK.autoOne(i)) n++; });
      ctx.sfx.box(); this.panel();
      if (!n) ctx.toast("Nothing else fits. Physics wins again.");
    },
    hold: function (i, fromPlaced) {
      var p = null;
      cur.placed = cur.placed.filter(function (q) { if (q.i === i) p = q; return q.i !== i; });
      var turned = p ? p.turned : false, s = this.shape(i, turned);
      var at = p ? { x: p.x, y: p.y } : (this.spot(s[0], s[1]) || { x: 0, y: 0 });
      cur.held = { i: i, turned: turned, w: s[0], h: s[1], x: at.x, y: at.y };
      ctx.sfx.pick(); this.panel();
    },
    turn: function () {
      var h = cur.held; if (!h) return;
      h.turned = !h.turned; var s = this.shape(h.i, h.turned); h.w = s[0]; h.h = s[1];
      h.x = Math.min(h.x, cur.cols - h.w); h.y = Math.min(h.y, cur.rows - h.h);
      if (h.x < 0 || h.y < 0) { h.turned = !h.turned; s = this.shape(h.i, h.turned); h.w = s[0]; h.h = s[1]; h.x = Math.max(0, h.x); h.y = Math.max(0, h.y); ctx.toast("It won't turn in here."); }
      ctx.sfx.tick(); this.panel();
    },
    place: function () {
      var h = cur.held; if (!h) return;
      if (!this.fits(h.x, h.y, h.w, h.h)) { ctx.sfx.thump(); ctx.toast("Something's in the way."); return; }
      cur.placed.push({ i: h.i, x: h.x, y: h.y, w: h.w, h: h.h, turned: h.turned }); cur.held = null;
      ctx.sfx.box(); this.panel();
    },
    drop: function () { if (!cur.held) return; cur.held = null; ctx.sfx.tick(); this.panel(); },
    panel: function () {
      var c = cur, v = MT.VEHICLES[c.vehicle], nm = v.name.replace("Your ", "").toLowerCase(), h = c.held;
      if (h) {
        var s = MT.STUFF[c.stuff[h.i]];
        ctx.panel({ title: "Fitting: " + s.name, text: "Drag it into place, or use the arrows. Turn it if it doesn't fit.",
          actions: [{ label: "Put it here", go: true, disabled: !this.fits(h.x, h.y, h.w, h.h), onClick: function () { PACK.place(); } },
            { label: "Turn it", onClick: function () { PACK.turn(); } }, { label: "Back on the curb", onClick: function () { PACK.drop(); } }] });
        ctx.input.menu(null);
        return;
      }
      var pile = this.pile();
      ctx.panel({ title: "Pack the " + nm + ": " + this.used() + " of " + (v.slots - c.seats.length * 2) + " slots",
        text: pile.length ? "Drag things in, or tap one and then a spot. The rest stays on the curb." : "Everything's in. Somehow.",
        items: pile.map(function (i) {
          var s = MT.STUFF[c.stuff[i]];
          return { label: s.name, chips: [[s.slots + " slot" + (s.slots > 1 ? "s" : ""), ""], [s.say || s.kind, s.kind === "sentimental" || s.say ? "good" : ""]], onPick: function () { PACK.hold(i); } };
        }),
        actions: [{ label: "Done packing", go: true, onClick: function () { PACK.finish(); } },
          { label: "Pack it for me", onClick: function () { PACK.autoAll(); } },
          { label: "Change vehicle", onClick: function () { end({ change: true }); } }] });
    },
    finish: function () { var take = cur.placed.map(function (p) { return cur.stuff[p.i]; }); end({ take: take }); },
    update: function (input) {
      var h = cur.held; if (!h) return;
      var m = input.pressed.bind(input), moved = false;
      if (m("left") && h.x > 0) { h.x--; moved = true; } if (m("right") && h.x + h.w < cur.cols) { h.x++; moved = true; }
      if (m("up") && h.y > 0) { h.y--; moved = true; } if (m("down") && h.y + h.h < cur.rows) { h.y++; moved = true; }
      if (moved) { ctx.sfx.tick(); this.panel(); }
      if (m("turn")) this.turn();
      if (m("confirm")) this.place();
      if (m("back")) this.drop();
    },
    geo: function (W, Hh) {
      var c = cur, areaW = 1100, areaH = 640;
      var s = Math.floor(Math.min(areaW / c.cols, areaH / c.rows, 230));
      var gw = s * c.cols, gh = s * c.rows;
      return { s: s, x: 70 + (areaW - gw) / 2, y: 262 + (areaH - gh) / 2, w: gw, h: gh, px: 1240, py: 262, pw: 600, ps: Math.max(72, Math.min(124, Math.floor(s * 0.62))) };
    },
    pileRects: function (g) {
      var out = [], x = g.px, y = g.py, rowH = 0, pile = this.pile();
      pile.forEach(function (i) {
        var sh = PACK.shape(i, false), w = sh[0] * g.ps, hh = sh[1] * g.ps;
        if (x + w > g.px + g.pw) { x = g.px; y += rowH + 18; rowH = 0; }
        out.push({ i: i, x: x, y: y, w: w, h: hh }); x += w + 18; rowH = Math.max(rowH, hh);
      });
      // A big pile shrinks until it clears the bar along the bottom.
      if (y + rowH > 900 && g.ps > 50) { g.ps -= 6; return this.pileRects(g); }
      return out;
    },
    block: function (cx, i, x, y, w, h, turned, style) {
      cx.fillStyle = "#000"; cx.fillRect(x + 6, y + 6, w, h);
      cx.fillStyle = style === "bad" ? "#F2B8AE" : style === "ghost" ? "rgba(207,241,213,.92)" : "#E8D3A8"; cx.fillRect(x, y, w, h);
      cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(x, y, w, h);
      var id = cur.stuff[i], key = "item-" + id, a = (MT.ART || {})[key], im = MT.stage.img(key);
      cx.save(); cx.beginPath(); cx.rect(x + 4, y + 4, w - 8, h - 8); cx.clip();
      if (im) {
        cx.translate(x + w / 2, y + h / 2);
        var bw = w, bh = h; if (turned) { cx.rotate(-Math.PI / 2); bw = h; bh = w; }
        var k = Math.min((bw * 0.86) / a.w, (bh * 0.86) / a.h);
        cx.drawImage(im, -a.w * k / 2, -a.h * k / 2, a.w * k, a.h * k);
      } else H.label(MT.STUFF[id].name.split(" ")[0], x + w / 2, y + h / 2, Math.max(16, Math.min(w, h) * 0.2));
      cx.restore();
    },
    draw: function (cx, W, Hh, tt) {
      var c = cur, g = this.geo(W, Hh);
      function paint(text, x, y, size, col) { cx.font = size + 'px "Caveat Brush", Rubik, cursive'; cx.textAlign = "left"; cx.textBaseline = "middle"; cx.fillStyle = col; cx.fillText(text, x, y); }
      // The driveway: lawn above, concrete below, the curb pile on the right.
      if (!H.drawImg("mini-pack", 0, 0, W, Hh)) {
        cx.fillStyle = "#8FA36A"; cx.fillRect(0, 0, W, Hh);
        cx.fillStyle = "#B9B4A6"; cx.fillRect(0, 160, W, Hh - 160);
      }
      paint("The back of the " + MT.VEHICLES[c.vehicle].name.replace("Your ", "").toLowerCase(), Math.max(60, g.x - 26), g.y - 50, 46, "#5A3A1E");
      // The cargo space: painted frame, dark floor, dashed cells.
      // Looking straight down into it: painted sides, a plywood floor in their shadow, the doors swung open, a bumper.
      var fr = 26, pc = PAINT[c.vehicle] || "#9DB59A", bx = g.x - fr, by = g.y - fr, bw = g.w + fr * 2, bh = g.h + fr * 2;
      cx.save(); cx.shadowColor = "rgba(30,20,10,.55)"; cx.shadowBlur = 34; cx.shadowOffsetX = 12; cx.shadowOffsetY = 16; cx.fillStyle = pc; cx.fillRect(bx, by, bw, bh); cx.restore();
      [-1, 1].forEach(function (sd) {   // the doors
        var ex = sd < 0 ? bx : bx + bw;
        cx.fillStyle = "rgba(30,20,10,.3)"; cx.beginPath(); cx.moveTo(ex, by + bh); cx.lineTo(ex + sd * 34, by + bh + 26); cx.lineTo(ex + sd * 34, by + bh - 30); cx.lineTo(ex, by + bh - 70); cx.fill();
        cx.fillStyle = pc; cx.beginPath(); cx.moveTo(ex, by + bh - 8); cx.lineTo(ex + sd * 26, by + bh + 14); cx.lineTo(ex + sd * 26, by + bh - 40); cx.lineTo(ex, by + bh - 76); cx.closePath(); cx.fill(); cx.strokeStyle = "#2A241C"; cx.lineWidth = 4; cx.stroke();
        cx.fillStyle = "#C8342B"; cx.fillRect(sd < 0 ? bx + 6 : bx + bw - 46, by + bh + 2, 40, 14);
      });
      cx.fillStyle = "#4A4641"; cx.fillRect(bx + 52, by + bh, bw - 104, 18); cx.fillStyle = "rgba(255,255,255,.22)"; cx.fillRect(bx + 52, by + bh + 2, bw - 104, 4);
      cx.strokeStyle = "#2A241C"; cx.lineWidth = 4; cx.strokeRect(bx, by, bw, bh);
      cx.fillStyle = "rgba(255,255,255,.18)"; cx.fillRect(bx + 4, by + 4, bw - 8, 6);
      cx.fillStyle = "#6E5238"; cx.fillRect(g.x, g.y, g.w, g.h);
      if (!H.drawImg("mini-packbox", g.x, g.y, g.w, g.h)) { cx.fillStyle = "#3D352E"; cx.fillRect(g.x, g.y, g.w, g.h); }
      [[g.x, g.y, g.x, g.y + 90, g.w, 90], [g.x, g.y, g.x + 60, g.y, 60, g.h], [g.x + g.w, g.y, g.x + g.w - 60, g.y, -60, g.h]].forEach(function (q, n) {   // the sides' shadows on the floor
        var sg = cx.createLinearGradient(q[0], q[1], n ? q[2] : q[0], n ? q[1] : q[3]); sg.addColorStop(0, "rgba(30,14,0,.6)"); sg.addColorStop(1, "rgba(30,14,0,0)");
        cx.fillStyle = sg; cx.fillRect(q[0], q[1], q[4], q[5]);
      });
      cx.strokeStyle = "rgba(50,25,5,.5)"; cx.lineWidth = 3; cx.setLineDash([12, 12]);
      for (var gx = 1; gx < c.cols; gx++) { cx.beginPath(); cx.moveTo(g.x + gx * g.s, g.y); cx.lineTo(g.x + gx * g.s, g.y + g.h); cx.stroke(); }
      for (var gy = 1; gy < c.rows; gy++) { cx.beginPath(); cx.moveTo(g.x, g.y + gy * g.s); cx.lineTo(g.x + g.w, g.y + gy * g.s); cx.stroke(); }
      cx.setLineDash([]);
      c.placed.forEach(function (p) { PACK.block(cx, p.i, g.x + p.x * g.s + 5, g.y + p.y * g.s + 5, p.w * g.s - 10, p.h * g.s - 10, p.turned); });
      c.seats.forEach(function (p) {
        var x = g.x + p.x * g.s + 5, y = g.y + p.y * g.s + 5, w = p.w * g.s - 10, h = p.h * g.s - 10;
        cx.fillStyle = "#4C5966"; cx.fillRect(x, y, w, h); cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(x, y, w, h);
        H.label("Car seat", x + w / 2, y + h / 2, Math.max(18, h * 0.24), "#FAF7F0", "center", 700);
      });
      // The curb.
      paint("On the curb", g.px, g.py - 46, 48, "#5A3A1E");
      var pr = this.pileRects(g);
      pr.forEach(function (r) { PACK.block(cx, r.i, r.x, r.y, r.w, r.h, false); });
      if (!pr.length) H.label("Empty. Nothing left behind.", g.px, g.py + 30, 28, "#4C5966", "left", 500);
      // What you're holding: a ghost on the grid (green fits, red doesn't), or under your finger.
      var h = c.held;
      if (h) {
        if (c.drag && c.drag.free) {
          var dw = h.w * g.s - 10, dh = h.h * g.s - 10;
          PACK.block(cx, h.i, c.drag.px - dw / 2, c.drag.py - dh / 2, dw, dh, h.turned, "ghost");
        } else {
          var ok = this.fits(h.x, h.y, h.w, h.h), lift = MT.reducedMotion() ? 0 : Math.sin(tt * 5) * 4;
          PACK.block(cx, h.i, g.x + h.x * g.s + 5, g.y + h.y * g.s + 5 - 8 - lift, h.w * g.s - 10, h.h * g.s - 10, h.turned, ok ? "ghost" : "bad");
        }
      }
    },
    cellAt: function (g, p, w, h) { return { x: Math.round((p.x - g.x) / g.s - w / 2), y: Math.round((p.y - g.y) / g.s - h / 2) }; },
    inGrid: function (g, p) { return p.x >= g.x - 40 && p.x <= g.x + g.w + 40 && p.y >= g.y - 40 && p.y <= g.y + g.h + 40; },
    pointer: function (type, p) {
      var c = cur, g = this.geo(MT.stage.W, MT.stage.H);
      if (type === "down") {
        var hit = null;
        this.pileRects(g).forEach(function (r) { if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) hit = r.i; });
        if (hit == null) c.placed.forEach(function (q) { var x = g.x + q.x * g.s, y = g.y + q.y * g.s; if (p.x >= x && p.x <= x + q.w * g.s && p.y >= y && p.y <= y + q.h * g.s) hit = q.i; });
        if (hit != null) { this.hold(hit); c.drag = { sx: p.x, sy: p.y, px: p.x, py: p.y, free: false }; return; }
        if (c.held && this.inGrid(g, p)) {  // tap a spot to put the held thing there
          var at = this.cellAt(g, p, c.held.w, c.held.h);
          c.held.x = Math.max(0, Math.min(c.cols - c.held.w, at.x)); c.held.y = Math.max(0, Math.min(c.rows - c.held.h, at.y));
          this.place(); return;
        }
        if (c.held && p.x > g.px - 40) this.drop();
      } else if (type === "move" && c.drag && c.held) {
        c.drag.px = p.x; c.drag.py = p.y;
        if (Math.abs(p.x - c.drag.sx) + Math.abs(p.y - c.drag.sy) > 24) c.drag.free = true;
        if (c.drag.free && this.inGrid(g, p)) {
          var a2 = this.cellAt(g, p, c.held.w, c.held.h);
          c.held.x = Math.max(0, Math.min(c.cols - c.held.w, a2.x)); c.held.y = Math.max(0, Math.min(c.rows - c.held.h, a2.y));
        }
      } else if (type === "up" && c.drag) {
        var d = c.drag; c.drag = null;
        if (!d.free || !c.held) return;  // a tap: keep holding, tap a spot next
        if (this.inGrid(g, p) && this.fits(c.held.x, c.held.y, c.held.w, c.held.h)) this.place();
        else if (this.inGrid(g, p)) { ctx.sfx.thump(); this.panel(); }
        else this.drop();
      }
    }
  };

  // ---------- City booth games: a bonus once a season, never part of the story ----------
  // Each one is short (three darts, two rolls, twelve corks), skippable, and pays a little sanity or money.
  function aimMove(c, input, dt, speed, box) {
    var m = input.move ? input.move() : { x: 0, y: 0 };
    if (m.x || m.y) { c.ax = Math.max(box[0], Math.min(box[2], c.ax + m.x * speed * dt)); c.ay = Math.max(box[1], Math.min(box[3], c.ay + m.y * speed * dt)); c.keys = true; }
  }
  function reticle(cx, x, y, r, col) {
    cx.strokeStyle = "#000"; cx.lineWidth = 10; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.moveTo(x - r - 16, y); cx.lineTo(x + r + 16, y); cx.moveTo(x, y - r - 16); cx.lineTo(x, y + r + 16); cx.stroke();
    cx.strokeStyle = col || "#FFC845"; cx.lineWidth = 5; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.moveTo(x - r - 14, y); cx.lineTo(x + r + 14, y); cx.moveTo(x, y - r - 14); cx.lineTo(x, y + r + 14); cx.stroke();
  }

  // Brickport: darts at the pub. Your aim drifts in a lazy loop; the lower your sanity, the wider it drifts.
  var DARTS = {
    BX: 960, BY: 500, BR: 330, FLY: 0.5,
    start: function () {
      var s = ctx.run.sanity;
      cur = { kind: "darts", ax: 960, ay: 500, darts: [], wob: 26 + (100 - s) * 0.9, hold: false, ended: 0, keys: false };
      this.panel();
    },
    panel: function () {
      var c = cur, left = 3 - c.darts.length;
      ctx.panel({ title: "Darts at the pub", text: left ? "Three darts. Aim, then throw. Your hand wanders more when you're frazzled. Bull 50, outer bull 25, inner ring 30, outer ring 20. Darts left: " + left + "." : "That's three.",
        actions: [{ label: "Throw", go: true, disabled: !left, onClick: function () { DARTS.throw(); } }, skipBtn("Not tonight", { fx: {}, text: "You hold the coats instead. Someone has to." })] });
      ctx.input.menu(null);
    },
    at: function (tt) { var c = cur, k = MT.reducedMotion() ? 0.45 : 1; return { x: c.ax + Math.sin(tt * 1.3 * k) * c.wob, y: c.ay + Math.sin(tt * 2.1 * k + 1) * c.wob * 0.8 }; },
    score: function (x, y) {
      var d = Math.hypot(x - this.BX, y - this.BY) / this.BR;
      if (d <= 0.045) return [50, "Bull!"]; if (d <= 0.1) return [25, "Outer bull"];
      if (d >= 0.57 && d <= 0.64) return [30, "Inner ring"]; if (d >= 0.93 && d <= 1) return [20, "Outer ring"];
      if (d < 1) return [d < 0.6 ? 10 : 5, d < 0.6 ? "10" : "5"]; return [0, "The wall"];
    },
    throw: function () {
      var c = cur, last = c.darts[c.darts.length - 1]; if (c.darts.length >= 3 || (last && !last.in)) return;
      var p = this.at(t), s = this.score(p.x, p.y);
      c.darts.push({ x: p.x, y: p.y, pts: s[0], say: s[1], age: 0, in: false });
      ctx.sfx.tick();
      this.panel();
    },
    total: function () { return cur.darts.reduce(function (a, d) { return a + (d.in ? d.pts : 0); }, 0); },
    update: function (input, dt) {
      var c = cur; aimMove(c, input, dt, 520, [400, 120, 1520, 900]);
      if (input.pressed("confirm")) this.throw();
      c.darts.forEach(function (d) {
        d.age += dt;
        if (!d.in && d.age >= DARTS.FLY) { d.in = true; ctx.sfx[d.pts >= 25 ? "good" : d.pts ? "box" : "thump"](); }
      });
      if (c.darts.length === 3 && c.darts[2].in) { c.ended += dt; if (c.ended > 1.1 && !c.done) { c.done = true; this.done(); } }
    },
    done: function () {
      var n = this.total();
      end({ fx: n >= 100 ? { sanity: 10, money: 40 } : n >= 50 ? { sanity: 6 } : { sanity: 2 },
        text: (n >= 100 ? n + " points. The regulars go quiet, then buy you a pint. You won the $40 pot nobody told you about." :
          n >= 50 ? n + " points. Respectable. A man named Declan nods at you once, which is apparently a lot." :
          (cur.darts.some(function (d) { return !d.pts; }) ? n + " points. One dart is in the wall. The bartender says it's 'part of the décor now.'" : n + " points. The regulars very politely don't comment.")) });
    },
    draw: function (cx, W, Hh, tt) {
      var c = cur, self = this;
      cover(cx, "mini-darts", W, Hh);
      cx.fillStyle = "rgba(0,0,0,.35)"; cx.beginPath(); cx.arc(this.BX + 12, this.BY + 16, this.BR * 1.02, 0, 7); cx.fill();
      sprite(cx, "sprite-dartboard", this.BX, this.BY, this.BR * 2.04, this.BR * 2.04);
      c.darts.forEach(function (d, i) {
        var key = "sprite-dart-" + (i + 1), a = art(key), w = 175, h = w * a.h / a.w, calm = MT.reducedMotion();
        // It leaves your hand big and close, at the bottom right, and shrinks as it flies in along an arc.
        function dart(k, alpha) {
          var e = 1 - Math.pow(1 - k, 1.6), z = 1 + (1 - e) * 3.4, x = 1620 + (d.x - 1620) * e, y = 1240 + (d.y - 1240) * e - Math.sin(Math.PI * e) * 110;
          cx.save(); cx.globalAlpha = alpha; cx.translate(x, y);
          var past = d.age - self.FLY; if (past > 0 && !calm) cx.rotate(Math.sin(past * 55) * Math.exp(-past * 8) * 0.14);   // the thunk
          cx.scale(z, z);
          var im = MT.stage.img(key); if (im) cx.drawImage(im, -w * 0.03, -h * 0.04, w, h);   // the tip is the picture's top left corner
          cx.restore();
        }
        var k = Math.min(1, d.age / self.FLY);
        cx.fillStyle = "rgba(0,0,0," + 0.35 * k + ")"; cx.beginPath(); cx.ellipse(d.x + 60 + (1 - k) * 160, d.y + 62 + (1 - k) * 160, 62, 16, 0.6, 0, 7); cx.fill();
        if (k < 1 && !calm) { dart(Math.max(0, k - 0.16), 0.15); dart(Math.max(0, k - 0.08), 0.3); }
        dart(k, 1);
        if (d.in && d.age < 1.9) H.tag(d.pts ? "+" + d.pts + " · " + d.say : d.say, d.x, d.y - 60, 30, d.pts >= 25 ? "#CFF1D5" : "#FAF7F0");
      });
      if (c.darts.length < 3) { var p = this.at(t); reticle(cx, p.x, p.y, 26); }
      H.score("Score: " + this.total() + "   Darts: " + (3 - c.darts.length), 960, 1020, 34, "#FFC845");
    },
    // Press and hold to aim at a spot (the wobble still applies); let go to throw.
    pointer: function (type, p) {
      var c = cur; if (c.darts.length >= 3) return;
      if (type === "down") { c.hold = true; c.ax = p.x; c.ay = p.y; }
      else if (type === "move" && c.hold) { c.ax = p.x; c.ay = p.y; }
      else if (type === "up" && c.hold) { c.hold = false; this.throw(); }
    }
  };

  // Rustwater: league night bowling, seen from above. Slide the ball along the line, tilt the aim, roll.
  // Two rolls. Pins knock pins. The gutters are real.
  var BOWL = {
    TOP: 352, BOT: 728, LINE: 230,
    PINS: [[1603, 541], [1682, 496], [1683, 585], [1760, 451], [1760, 541], [1760, 629], [1838, 408], [1838, 496], [1839, 585], [1838, 673]],
    start: function () {
      cur = { kind: "bowl", roll: 0, down: [], firstDown: 0, ball: null, by: 540, ang: 0, drag: null, settle: 0, ended: false };
      this.rack(true); this.panel();
    },
    rack: function (all) {
      var c = cur;
      c.pins = this.PINS.map(function (p, i) { return { x: p[0], y: p[1], vx: 0, vy: 0, down: false, gone: c.down.indexOf(i) >= 0 && !all, i: i }; });
    },
    panel: function () {
      var c = cur;
      if (c.ball) { ctx.panel({ title: "League night", text: "Rolling…" }); ctx.input.menu(null); return; }
      ctx.panel({ title: "League night, roll " + (c.roll + 1) + " of 2",
        text: "Drag the ball up or down the line, then pull back and let go to roll it (the arrows and confirm work too). Ten pins, two rolls. Rustwater takes this very seriously.",
        actions: [{ label: "Roll", go: true, onClick: function () { BOWL.go(); } }, skipBtn("Just here for the nachos", { fx: { sanity: 1 }, text: "You eat the nachos. They're league nachos. They're great." })] });
      ctx.input.menu(null);
    },
    go: function () {
      var c = cur; if (c.ball) return;
      var sp = 1500;
      c.ball = { x: this.LINE, y: c.by, vx: Math.cos(c.ang) * sp, vy: Math.sin(c.ang) * sp, gutter: false };
      ctx.sfx.thump(); this.panel();
    },
    update: function (input, dt) {
      var c = cur, self = this;
      if (!c.ball) {
        var m = input.move ? input.move() : { x: 0, y: 0 };
        c.by = Math.max(this.TOP + 40, Math.min(this.BOT - 40, c.by + m.y * 300 * dt));
        c.ang = Math.max(-0.22, Math.min(0.22, c.ang + m.x * 0.35 * dt));
        if (input.pressed("confirm")) this.go();
        return;
      }
      var steps = 4, h = dt / steps;
      for (var s = 0; s < steps; s++) this.step(h);
      var moving = Math.abs(c.ball.vx) > 5 || c.pins.some(function (p) { return !p.gone && Math.hypot(p.vx, p.vy) > 8; });
      if (c.ball.x > 1960 || !moving) { c.settle += dt; if (c.settle > 0.9) this.after(); }
    },
    step: function (h) {
      var c = cur, b = c.ball, R = 34, PR = 22, self = this;
      b.x += b.vx * h; b.y += b.vy * h;
      if (!b.gutter && (b.y < this.TOP + 6 || b.y > this.BOT - 6)) { b.gutter = true; b.vy = 0; b.y = b.y < 540 ? this.TOP - 30 : this.BOT + 30; ctx.sfx.thump(); }
      var live = c.pins.filter(function (p) { return !p.gone; });
      live.forEach(function (p) {
        if (!b.gutter) {
          var dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy);
          if (d < R + PR && d > 0) {
            var nx = dx / d, ny = dy / d, rel = b.vx * nx + b.vy * ny;
            if (rel > 0) { p.vx += nx * rel * 1.7; p.vy += ny * rel * 1.7; b.vx -= nx * rel * 0.25; b.vy -= ny * rel * 0.25; if (!p.down) ctx.sfx.box(); p.down = true; }
            p.x = b.x + nx * (R + PR); p.y = b.y + ny * (R + PR);
          }
        }
        p.x += p.vx * h; p.y += p.vy * h; p.vx *= Math.pow(0.35, h); p.vy *= Math.pow(0.35, h);
        if (p.y < self.TOP || p.y > self.BOT || p.x > 1915) { p.gone = true; p.down = true; }
      });
      for (var i = 0; i < live.length; i++) for (var j = i + 1; j < live.length; j++) {
        var a = live[i], q = live[j], ex = q.x - a.x, ey = q.y - a.y, e = Math.hypot(ex, ey);
        if (e < PR * 2 && e > 0) {
          var ux = ex / e, uy = ey / e, rv = (a.vx - q.vx) * ux + (a.vy - q.vy) * uy;
          if (rv > 0) { a.vx -= ux * rv; a.vy -= uy * rv; q.vx += ux * rv; q.vy += uy * rv; if (rv > 60) { a.down = true; q.down = true; } }
          var push = (PR * 2 - e) / 2; a.x -= ux * push; a.y -= uy * push; q.x += ux * push; q.y += uy * push;
        }
      }
      if (b.gutter) b.vx *= Math.pow(0.9, h); else b.vx *= Math.pow(0.95, h);
    },
    after: function () {
      var c = cur; if (c.ended) return;
      var newly = c.pins.filter(function (p) { return p.down && c.down.indexOf(p.i) < 0; }).map(function (p) { return p.i; });
      c.down = c.down.concat(newly); c.ball = null; c.settle = 0;
      if (c.roll === 0) {
        c.firstDown = c.down.length;
        if (c.down.length === 10) return this.done();
        c.roll = 1; c.by = 540; c.ang = 0; this.rack(false);
        ctx.toast(c.down.length ? c.down.length + " down." : "Gutter. The league goes very quiet.");
        this.panel();
      } else this.done();
    },
    done: function () {
      var c = cur, n = c.down.length; c.ended = true;
      var strike = c.firstDown === 10, spare = !strike && n === 10;
      end({ fx: strike ? { sanity: 10, money: 30 } : spare ? { sanity: 7 } : { sanity: Math.round(n / 3) },
        text: strike ? "STRIKE. The league captain, a retired welder named Barb, gives you a shirt with someone else's name on it. You won the $30 side bet." :
          spare ? "A spare! The scoreboard plays a little animation from 1994. Barb says you 'might be league material.'" :
          n + " pins. Barb says the lanes are 'warped this time of year,' which is kind of her." });
    },
    draw: function (cx, W, Hh, tt) {
      var c = cur, self = this;
      cover(cx, "mini-bowling", W, Hh);
      c.pins.forEach(function (p) {
        if (p.gone) return;
        var r = 22;
        var pd = art("sprite-pin");
        if (p.down && pd && MT.stage.img("sprite-pin")) { sprite(cx, "sprite-pin", p.x, p.y, 92 * pd.w / pd.h, 92, Math.atan2(p.vy, p.vx || 1) + Math.PI / 2); return; }
        if (p.down) { cx.save(); cx.translate(p.x, p.y); cx.rotate(Math.atan2(p.vy, p.vx || 1)); cx.fillStyle = "rgba(0,0,0,.3)"; cx.fillRect(-r * 1.6 + 5, -r * 0.7 + 6, r * 3.2, r * 1.4);
          cx.fillStyle = "#FAF7F0"; cx.fillRect(-r * 1.6, -r * 0.7, r * 3.2, r * 1.4); cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.strokeRect(-r * 1.6, -r * 0.7, r * 3.2, r * 1.4);
          cx.fillStyle = "#E23B2E"; cx.fillRect(r * 0.3, -r * 0.7, 8, r * 1.4); cx.restore(); return; }
        var pa = art("sprite-pin"), ph = 92;
        if (pa && MT.stage.img("sprite-pin")) {   // stands up a little toward you, so it reads as a pin from above
          cx.fillStyle = "rgba(0,0,0,.35)"; cx.beginPath(); cx.ellipse(p.x + 14, p.y + 4, 24, 15, 0, 0, 7); cx.fill();
          sprite(cx, "sprite-pin", p.x, p.y - ph / 2 + 18, ph * pa.w / pa.h, ph); return;
        }
        cx.fillStyle = "rgba(0,0,0,.3)"; cx.beginPath(); cx.arc(p.x + 5, p.y + 7, r, 0, 7); cx.fill();
        cx.fillStyle = "#FAF7F0"; cx.beginPath(); cx.arc(p.x, p.y, r, 0, 7); cx.fill(); cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.stroke();
        cx.strokeStyle = "#E23B2E"; cx.lineWidth = 4; cx.beginPath(); cx.arc(p.x, p.y, r * 0.55, 0, 7); cx.stroke();
        cx.fillStyle = "#FAF7F0"; cx.beginPath(); cx.arc(p.x, p.y, r * 0.3, 0, 7); cx.fill();
      });
      var b = c.ball || { x: this.LINE, y: c.by };
      if (!c.ball) {   // the aim line
        cx.setLineDash([36, 22]); cx.lineCap = "butt";
        [["#000", 22], ["#FFC845", 12]].forEach(function (st) { cx.strokeStyle = st[0]; cx.lineWidth = st[1]; cx.beginPath(); cx.moveTo(b.x + 50, b.y + Math.sin(c.ang) * 50); cx.lineTo(b.x + Math.cos(c.ang) * 900, b.y + Math.sin(c.ang) * 900); cx.stroke(); });
        cx.setLineDash([]);
        if (c.drag && c.drag.pull) { cx.strokeStyle = "#FF6B57"; cx.lineWidth = 6; cx.beginPath(); cx.moveTo(b.x, b.y); cx.lineTo(c.drag.x, c.drag.y); cx.stroke(); }
      }
      cx.fillStyle = "rgba(0,0,0,.35)"; cx.beginPath(); cx.arc(b.x + 6, b.y + 8, 34, 0, 7); cx.fill();
      if (MT.stage.img("sprite-ball")) sprite(cx, "sprite-ball", b.x, b.y, 76, 76 * art("sprite-ball").h / art("sprite-ball").w, c.ball ? (b.x - this.LINE) / 34 : 0);
      else { cx.fillStyle = "#3A2A6E"; cx.beginPath(); cx.arc(b.x, b.y, 34, 0, 7); cx.fill(); cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.stroke();
      cx.fillStyle = "#7A5CFF"; cx.beginPath(); cx.arc(b.x - 9, b.y - 10, 12, 0, 7); cx.fill();
      cx.fillStyle = "#000"; [[8, -6], [14, 6], [2, 10]].forEach(function (o) { cx.beginPath(); cx.arc(b.x + o[0], b.y + o[1], 4.5, 0, 7); cx.fill(); }); }
      H.score("Roll " + (c.roll + 1) + " of 2 · Pins down: " + c.down.length, 960, 1010, 34, "#FFC845");
    },
    // Press on the ball and drag up or down to slide it; drag back to the left and let go to roll toward the pins.
    pointer: function (type, p) {
      var c = cur; if (c.ball) return;
      if (type === "down") c.drag = { sx: p.x, sy: p.y, x: p.x, y: p.y, pull: false, by: c.by };
      else if (type === "move" && c.drag) {
        c.drag.x = p.x; c.drag.y = p.y;
        if (p.x < this.LINE - 30 || c.drag.pull) { c.drag.pull = true; c.ang = Math.max(-0.22, Math.min(0.22, Math.atan2(c.by - p.y, this.LINE - p.x))); }
        else c.by = Math.max(this.TOP + 40, Math.min(this.BOT - 40, c.drag.by + (p.y - c.drag.sy)));
      } else if (type === "up" && c.drag) { var d = c.drag; c.drag = null; if (d.pull && Math.hypot(p.x - this.LINE, p.y - c.by) > 60) this.go(); }
    }
  };

  // Dry Wells: the desert shooting gallery. Cans and cardboard cacti ride the shelves; a tumbleweed rolls by.
  // Twelve corks. Corks take a moment to get there, so lead the moving ones.
  var GALLERY = {
    SHELF: [404, 606, 818],
    start: function () {
      var tg = [], k;
      for (var row = 0; row < 3; row++) for (k = 0; k < 4; k++) tg.push({ row: row, x: 180 + k * 420 + row * 130, kind: (k + row) % 3 === 0 ? "cactus" : "can", hit: 0, up: 1 });
      cur = { kind: "gallery", tg: tg, corks: 12, shots: [], pts: 0, ax: 960, ay: 520, weed: { x: -200, wait: 3, on: false }, ended: 0 };
      this.panel();
    },
    panel: function () {
      ctx.panel({ title: "The shooting gallery", text: cur.corks ? "Tap a target to fire a cork (or aim with the arrows and press confirm). Cans 1, cacti 2, the tumbleweed 5. Corks left: " + cur.corks + "." : "Out of corks.",
        actions: [{ label: "Fire", go: true, disabled: !cur.corks, onClick: function () { GALLERY.fire(cur.ax, cur.ay); } }, skipBtn("Hold my lemonade", { fx: {}, text: "You watch a kid win the giant crystal. Good for them." })] });
      ctx.input.menu(null);
    },
    speed: function (row) { return [150, -110, 190][row] * (MT.reducedMotion() ? 0.6 : 1); },
    size: function (kind) { return kind === "cactus" ? [110, 150] : kind === "weed" ? [120, 120] : [70, 92]; },
    fire: function (x, y) {
      var c = cur; if (!c.corks) return;
      c.corks--; c.shots.push({ x: x, y: y, t: 0, done: false }); ctx.sfx.tick(); this.panel();
    },
    land: function (s) {
      var c = cur, self = this, best = null;
      c.tg.forEach(function (g) {
        if (!g.up) return; var z = self.size(g.kind), gy = self.SHELF[g.row] - z[1] / 2;
        if (Math.abs(s.x - g.x) < z[0] / 2 + 10 && Math.abs(s.y - gy) < z[1] / 2 + 10) best = g;
      });
      if (c.weed.on && Math.hypot(s.x - c.weed.x, s.y - 960) < 75) { c.weed.on = false; c.weed.wait = 4; c.pts += 5; s.say = "+5 tumbleweed!"; ctx.sfx.good(); return; }
      if (best) { best.up = 0; best.hit = 2.2; var v = best.kind === "cactus" ? 2 : 1; c.pts += v; s.say = "+" + v; ctx.sfx.box(); }
      else { s.say = "miss"; }
    },
    update: function (input, dt) {
      var c = cur, self = this;
      aimMove(c, input, dt, 700, [60, 160, 1860, 1040]);
      if (input.pressed("confirm")) this.fire(c.ax, c.ay);
      c.tg.forEach(function (g) {
        g.x += self.speed(g.row) * dt;
        if (g.x > 1980) g.x -= 2080; if (g.x < -100) g.x += 2080;
        if (!g.up) { g.hit -= dt; if (g.hit <= 0) g.up = 1; }
      });
      var w = c.weed;
      if (w.on) { w.x += 260 * dt * (MT.reducedMotion() ? 0.6 : 1); if (w.x > 2050) { w.on = false; w.wait = 5; } }
      else if ((w.wait -= dt) <= 0) { w.on = true; w.x = -100; }
      c.shots.forEach(function (s) { s.t += dt; if (!s.done && s.t >= 0.22) { s.done = true; self.land(s); } });
      if (!c.corks && c.shots.every(function (s) { return s.done; })) { c.ended += dt; if (c.ended > 1 && !c.fin) { c.fin = true; this.done(); } }
    },
    done: function () {
      var n = cur.pts;
      end({ fx: n >= 14 ? { sanity: 8, money: 25 } : n >= 8 ? { sanity: 5 } : { sanity: 2 },
        text: n >= 14 ? n + " points. You win the big prize: a plush scorpion and a $25 gift card to the crystal shop. You spend it on rent." :
          n >= 8 ? n + " points. You win a keychain shaped like a cow skull. It goes on every key you own." :
          n + " points. The carny gives you a pity prize: a single smooth rock. 'For grounding,' he says." });
    },
    draw: function (cx, W, Hh, tt) {
      var c = cur, self = this;
      cover(cx, "mini-gallery", W, Hh);
      c.tg.forEach(function (g) {
        var z = self.size(g.kind), base = self.SHELF[g.row], k = g.up ? 1 : Math.max(0.12, 1 - (2.2 - g.hit) * 4);
        cx.save(); cx.translate(g.x, base); cx.scale(1, k); fit(cx, "sprite-" + (g.kind === "cactus" ? "cactus" : "tincan"), 0, -z[1] / 2, z[0], z[1]); cx.restore();
      });
      if (c.weed.on) { cx.save(); cx.translate(c.weed.x, 960); cx.rotate(c.weed.x / 60); fit(cx, "sprite-tumbleweed", 0, 0, 120, 120); cx.restore(); }
      c.shots.forEach(function (s) {
        if (!s.done) { var k = s.t / 0.22; cx.fillStyle = "#D9B98A"; cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.beginPath(); cx.arc(s.x, s.y, 30 - k * 20, 0, 7); cx.fill(); cx.stroke(); }
        else if (s.t < 1.2) H.tag(s.say, s.x, s.y - 50, 28, s.say === "miss" ? "#FAF7F0" : "#CFF1D5");
      });
      if (c.keys || !("ontouchstart" in window)) reticle(cx, c.ax, c.ay, 24, "#FF6B57");
      H.score("Points: " + c.pts + "   Corks: " + c.corks, 960, 50, 34, "#FFC845");
    },
    pointer: function (type, p) { var c = cur; if (type === "move") { c.ax = p.x; c.ay = p.y; } if (type === "down") { c.ax = p.x; c.ay = p.y; this.fire(p.x, p.y); } }
  };

  var last = null;
  // Put an object back to an earlier copy of itself in place, so anything holding a piece of it (the trip,
  // the stuff list) still sees the same objects.
  function restore(dst, src) {
    if (Array.isArray(dst) && Array.isArray(src)) { dst.length = 0; src.forEach(function (v) { dst.push(v); }); return; }
    Object.keys(dst).forEach(function (k) { if (!(k in src)) delete dst[k]; });
    Object.keys(src).forEach(function (k) {
      var d = dst[k], v = src[k];
      if (d && v && typeof d === "object" && typeof v === "object" && Array.isArray(d) === Array.isArray(v)) restore(d, v); else dst[k] = v;
    });
  }
  var GAMES = { park: PARK, couch: COUCH, bill: BILL, load: LOAD, pack: PACK, yard: YARD, darts: DARTS, bowl: BOWL, gallery: GALLERY };
  MT.mini = {
    // Now and then the game loads like an old console cartridge first (js/game.js MT.cartridge).
    start: function (kind, c, done) {
      if (MT.cartridge && MT.cartridge.want(kind, c)) return MT.cartridge.play(function () { MT.mini.begin(kind, c, done); });
      MT.mini.begin(kind, c, done);
    },
    begin: function (kind, c, done) {
      // Remember the life as it was, so "Try again" can undo whatever this attempt cost or earned.
      last = { kind: kind, c: c, done: done, run: JSON.stringify(c.run) };
      ctx = c; finish = done; t = 0;
      before = frozen ? frozen.before : MT.stage.scene; frozen = null;
      openH = barH = 0; pressed = false; leave();
      document.body.classList.add("side", "mini");   // upright: the panel goes under the game; wide: a bar over it
      if (KEEP[kind]) document.body.classList.add("keep");
      document.body.dataset.mini = kind;
      if (kind === "park" || kind === "couch") document.body.classList.add("pad");   // upright: leaves room under the picture for a thumb
      MT.stage.set({ type: "mini", focus: 0.5 });
      if (kind === "bill" && !c.run.friends.length) { end({ fx: {}, skipped: true, text: "You ate alone and paid for yourself. Simple. Bleak. Simple." }); return; }
      GAMES[kind].start();
    },
    stop: function () { cur = frozen = null; leave(); },
    // Every card the game puts up comes through here (game.js panel): the first one after a game is its result.
    card: function () { if (!frozen) return false; if (frozen.cards++) { thaw(); return false; } return true; },
    fold: fold,
    safe: function () { return SAFE[(shown() || {}).kind] || [120, 100, 1800, 985]; },
    // How much of the bottom of the screen the bar takes while you play.
    barSpace: function () {
      var p = document.getElementById("panel");
      if (p.hidden) return 0;
      if (frozen || KEEP[(cur || {}).kind]) { openH = Math.max(openH, Math.min(innerHeight * 0.5, p.offsetHeight + 14)); return openH; }
      // Make room for the whole bar while it's open, then ease back when it folds (never under a moving finger).
      var want = document.body.classList.contains("folded") ? (innerHeight <= 520 ? 58 : 74) : Math.min(innerHeight * 0.4, p.offsetHeight + 10), now = performance.now(), el = Math.min(60, now - barT); barT = now;
      if (!barH || MT.reducedMotion()) barH = want; else if (!pressed) barH += (want - barH) * Math.min(1, el / 180);
      return barH;
    },
    // Play the last mini-game again from the start, with the life put back the way it was before it.
    retry: function () {
      if (!last) return;
      restore(last.c.run, JSON.parse(last.run));
      if (last.c.hud) last.c.hud();
      MT.mini.begin(last.kind, last.c, last.done);
    },
    active: function () { return !!cur; },
    flat: function () { var k = (shown() || {}).kind; return k === "captcha" ? "#2C343D" : k === "commute" ? "#1A1426" : null; },   // its backdrop color, for the strip under a game drawn as a flat card
    showing: function () { return !!shown(); },   // also the frozen end of one, behind its result card
    update: function (dt, input) {
      t += dt;
      var m = cur && input.move ? input.move() : null;
      if (m && Math.abs(m.x) + Math.abs(m.y) > 0.3) fold(true);
      if (cur) GAMES[cur.kind].update(input, dt); },
    pointer: function (type, e) { if (type === "down") pressed = true; else if (type === "up") pressed = false; if (cur && type === "down") fold(true); if (!cur || !GAMES[cur.kind].pointer) return; GAMES[cur.kind].pointer(type, MT.stage.toScene(e.clientX, e.clientY)); },
    draw: function (cx, W, Hh, tt) {
      if (cur) GAMES[cur.kind].draw(cx, W, Hh, tt);
      else if (frozen) { cur = frozen.state; try { GAMES[cur.kind].draw(cx, W, Hh, tt); } finally { cur = null; } }
    },
    _test: { games: function () { return GAMES; }, cur: function () { return cur; } },
    // For js/booths.js: the city booth games live in their own file and plug in here.
    kit: { add: function (kind, g) { GAMES[kind] = g; }, begin: function (state) { cur = state; return cur; }, cur: function () { return cur; },
      ctx: function () { return ctx; }, t: function () { return t; }, end: end, skipBtn: skipBtn, cover: cover, sprite: fit, art: art,
      reticle: reticle, aimMove: aimMove, money: money }
  };
})();
