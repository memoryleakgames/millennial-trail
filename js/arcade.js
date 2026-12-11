/* Millennial Trail: Commute Crossing, the arcade cabinet at Dot's Diner and Big Rig Oasis (easter eggs, pass 4).
 * A frog-style dash across rush hour to the office: five lanes of traffic, a median, then a canal of floating
 * moving boxes, couches and mattresses. Hot desking: each day you need a desk nobody has taken. Three days,
 * three sick days, a clock that says 9:00. Lose them all and it's a CONTINUE? countdown with a cup of free
 * quarters on the cabinet (never your money).
 * Everything is drawn here in code as chunky pixel art, with its own pixel lettering, inside the cabinet's screen.
 * Hop with the arrows or WASD, a controller, a swipe, or a tap on the side of your commuter you want to go. */
(function () {
  "use strict";
  var MT = window.MT, K = MT.mini.kit;
  var end = K.end, skipBtn = K.skipBtn;
  function ctx() { return K.ctx(); }
  function cur() { return K.cur(); }
  function rnd() { var c = ctx(); return c && c.rnd ? c.rnd() : Math.random(); }
  function slow() { return MT.reducedMotion() ? 0.65 : 1; }
  function sfx(k) { var s = MT.sfx; if (s && s[k]) s[k](); }

  // ---------- Pixel lettering: a 5 by 7 font, one number per row ----------
  var FONT = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    "0": [14, 17, 19, 21, 25, 17, 14], "1": [4, 12, 4, 4, 4, 4, 14], "2": [14, 17, 1, 2, 4, 8, 31], "3": [31, 2, 4, 2, 1, 17, 14],
    "4": [2, 6, 10, 18, 31, 2, 2], "5": [31, 16, 30, 1, 1, 17, 14], "6": [6, 8, 16, 30, 17, 17, 14], "7": [31, 1, 2, 4, 8, 8, 8],
    "8": [14, 17, 17, 14, 17, 17, 14], "9": [14, 17, 17, 15, 1, 2, 12],
    ".": [0, 0, 0, 0, 0, 12, 12], "!": [4, 4, 4, 4, 4, 0, 4], "?": [14, 17, 1, 2, 4, 0, 4], ":": [0, 12, 12, 0, 12, 12, 0],
    "-": [0, 0, 0, 31, 0, 0, 0], "'": [4, 4, 8, 0, 0, 0, 0], ",": [0, 0, 0, 0, 12, 4, 8], "/": [1, 1, 2, 4, 8, 16, 16],
    "$": [4, 15, 20, 14, 5, 30, 4], "+": [0, 4, 4, 31, 4, 4, 0], "%": [24, 25, 2, 4, 8, 19, 3]
  };
  function textW(s, px) { return s.length * 6 * px - px; }
  // Pixel text with a hard drop shadow. align: "left" | "center" | "right"; y is the top.
  function ptext(cx, s, x, y, px, col, align, shadow) {
    s = String(s).toUpperCase();
    var w = textW(s, px), x0 = Math.round(align === "center" ? x - w / 2 : align === "right" ? x - w : x);
    [[shadow === false ? null : "#000", px * 0.75], [col, 0]].forEach(function (pass) {
      if (!pass[0]) return; cx.fillStyle = pass[0];
      for (var i = 0; i < s.length; i++) {
        var g = FONT[s[i]]; if (!g) continue;
        for (var r = 0; r < 7; r++) for (var b = 0; b < 5; b++) if (g[r] & (16 >> b)) cx.fillRect(x0 + (i * 6 + b) * px + pass[1], y + r * px + pass[1], px, px);
      }
    });
  }

  // ---------- Sprites: rectangles on a 16-unit grid, 4 scene pixels a unit ----------
  var U = 4, SKIN = "#F2C39B";
  function rects(cx, x, y, list, flip, wUnits) {
    list.forEach(function (q) {
      cx.fillStyle = q[4];
      var qx = flip ? wUnits - q[0] - q[2] : q[0];
      cx.fillRect(x + qx * U, y + q[1] * U, q[2] * U, q[3] * U);
    });
  }
  var WHEELS = function (a, b) { return [[a, 12, 5, 4, "#000"], [a + 1, 13, 3, 2, "#6B6B6B"], [b, 12, 5, 4, "#000"], [b + 1, 13, 3, 2, "#6B6B6B"]]; };
  var ART = {
    taxi: [[1, 5, 30, 8, "#FFC845"], [8, 1, 14, 5, "#FFC845"], [9, 2, 5, 3, "#7FD3FF"], [15, 2, 6, 3, "#7FD3FF"], [12, 0, 6, 1, "#FF6B57"],
      [1, 9, 30, 1, "#1E2328"], [29, 6, 2, 2, "#FFFFFF"], [1, 6, 1, 2, "#FF6B57"]].concat(WHEELS(5, 22)),
    van: [[1, 2, 30, 11, "#7A5CFF"], [24, 5, 7, 8, "#7A5CFF"], [4, 4, 6, 4, "#7FD3FF"], [12, 4, 6, 4, "#7FD3FF"], [20, 4, 6, 4, "#7FD3FF"],
      [3, 9, 1, 2, "#FFFFFF"], [5, 9, 1, 2, "#FFFFFF"], [7, 10, 1, 1, "#FFFFFF"], [29, 9, 2, 2, "#FFFFFF"]].concat(WHEELS(5, 22)),
    bus: [[1, 1, 46, 12, "#22AA3A"], [4, 3, 34, 4, "#7FD3FF"], [12, 3, 1, 4, "#1D6831"], [20, 3, 1, 4, "#1D6831"], [28, 3, 1, 4, "#1D6831"],
      [40, 3, 4, 9, "#1D6831"], [41, 4, 2, 4, "#7FD3FF"], [2, 1, 10, 2, "#FFC845"], [1, 9, 38, 1, "#FAF7F0"], [45, 9, 2, 2, "#FFFFFF"]].concat(WHEELS(6, 33)),
    bike: [[1, 11, 5, 4, "#000"], [2, 12, 3, 2, "#4C5966"], [10, 11, 5, 4, "#000"], [11, 12, 3, 2, "#4C5966"], [4, 10, 8, 1, "#FF6B57"],
      [11, 6, 1, 5, "#C0C0C0"], [10, 6, 3, 1, "#C0C0C0"], [5, 3, 5, 6, "#80FF84"], [2, 4, 4, 5, "#FFC845"], [7, 0, 4, 3, SKIN], [7, 0, 4, 1, "#FF6B57"], [6, 9, 2, 2, "#1E2328"]],
    scooter: [[2, 13, 11, 1, "#A8B0B8"], [12, 4, 1, 9, "#D0D0D0"], [11, 4, 3, 1, "#D0D0D0"], [1, 13, 3, 3, "#000"], [12, 13, 3, 3, "#000"],
      [5, 3, 4, 7, "#3DA5F4"], [5, 0, 4, 3, SKIN], [5, 0, 4, 1, "#3A2418"], [8, 4, 3, 2, "#FFFFFF"], [5, 10, 1, 3, "#1E2328"], [8, 10, 1, 3, "#1E2328"]],
    box: [[1, 3, 30, 11, "#C8965A"], [15, 3, 2, 11, "#E8D6A8"], [1, 3, 30, 1, "#E0B57A"], [1, 12, 30, 2, "#8C6239"], [4, 6, 8, 4, "#FAF7F0"], [5, 7, 6, 1, "#4C5966"], [5, 8, 4, 1, "#4C5966"], [22, 7, 5, 3, "#8C6239"]],
    couch: [[1, 8, 46, 6, "#FF6B57"], [3, 2, 42, 7, "#E0503F"], [0, 5, 4, 9, "#C94532"], [44, 5, 4, 9, "#C94532"], [16, 8, 1, 5, "#C94532"], [31, 8, 1, 5, "#C94532"], [3, 2, 42, 1, "#FF8A78"]],
    mattress: (function () {
      var a = [[1, 5, 62, 8, "#F4F1E8"], [1, 5, 62, 1, "#FFFFFF"], [1, 12, 62, 1, "#C9C3B4"]];
      for (var i = 4; i < 62; i += 6) a.push([i, 6, 1, 6, "#9FC3E8"]);
      a.push([26, 7, 6, 3, "#E8D24A"]);   // a mysterious stain, as tradition demands
      return a;
    })()
  };
  // You, the commuter: front view, a coffee in one hand and a bag in the other. Two leg poses for the hop.
  var ME = [[5, 0, 6, 2, "#3A2418"], [5, 2, 6, 4, SKIN], [6, 3, 1, 1, "#000"], [9, 3, 1, 1, "#000"], [4, 1, 1, 2, "#3A2418"], [11, 1, 1, 2, "#3A2418"],
    [4, 6, 8, 5, "#FAF7F0"], [7, 6, 2, 4, "#FF6B57"], [3, 6, 1, 4, "#FAF7F0"], [12, 6, 1, 4, "#FAF7F0"],
    [12, 9, 3, 3, "#FFFFFF"], [12, 9, 3, 1, "#FF6B57"], [0, 9, 4, 3, "#8C5A2B"], [1, 8, 2, 1, "#8C5A2B"]];
  var LEGS = [[[5, 11, 2, 4, "#2C3E70"], [9, 11, 2, 4, "#2C3E70"], [4, 15, 3, 1, "#000"], [9, 15, 3, 1, "#000"]],
    [[4, 11, 2, 3, "#2C3E70"], [10, 11, 2, 3, "#2C3E70"], [3, 14, 3, 1, "#000"], [10, 14, 3, 1, "#000"]]];
  var COFFEE = [[4, 3, 8, 11, "#FFFFFF"], [4, 3, 8, 2, "#FF6B57"], [3, 2, 10, 2, "#2C343D"], [6, 8, 4, 3, "#8C5A2B"], [7, 0, 1, 2, "#D0D0D0"], [9, 0, 1, 1, "#D0D0D0"]];

  // ---------- The board: 13 columns by 13 rows, 64 scene pixels a cell ----------
  var CELL = 64, COLS = 13, GX = 960 - COLS * CELL / 2, GY = 124, LOOP = 18, LEAD = 4;
  var DOORS = [2, 6, 10], DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY"];
  // Row by row from the top: 0 the office, 1-5 the canal, 6 the median, 7-11 the road, 12 your stoop.
  var LANES = [
    { row: 1, kind: "mattress", len: 4, n: 3, v: 1.0, dir: 1 },
    { row: 2, kind: "box", len: 2, n: 4, v: 1.5, dir: -1 },
    { row: 3, kind: "couch", len: 3, n: 3, v: 1.1, dir: 1 },
    { row: 4, kind: "box", len: 2, n: 4, v: 1.3, dir: -1 },
    { row: 5, kind: "mattress", len: 4, n: 3, v: 0.9, dir: 1 },
    { row: 7, kind: "scooter", len: 1, n: 4, v: 2.1, dir: -1 },
    { row: 8, kind: "bus", len: 3, n: 2, v: 1.2, dir: 1 },
    { row: 9, kind: "van", len: 2, n: 3, v: 1.1, dir: -1 },
    { row: 10, kind: "bike", len: 1, n: 3, v: 2.8, dir: 1 },
    { row: 11, kind: "taxi", len: 2, n: 3, v: 1.5, dir: -1 }
  ];
  var WATER = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }, ROAD = { 7: 1, 8: 1, 9: 1, 10: 1, 11: 1 };
  var DAY_SECS = 45, COINS = 5, HISCORES = [["DOT", 48210], ["AAA", 31400], ["MOM", 12600], ["JRK", 9050], ["BOB", 500]];

  function initials() {
    var n = ((ctx().run.you || {}).name || "YOU").toUpperCase().replace(/[^A-Z]/g, "");
    return (n + "AAA").slice(0, 3);
  }
  function lanesAt(c) {   // where everything is right now
    return c.lanes.map(function (l) {
      var xs = l.base.map(function (b) { var x = ((b + l.off) % LOOP + LOOP) % LOOP; return x - LEAD; });
      return { def: l.def, xs: xs };
    });
  }

  var COMMUTE = {
    start: function () {
      K.begin({ kind: "commute", day: 0, lives: 3, score: 0, coins: COINS, used: 0, doors: [false, false, false], days: 0,
        lanes: LANES.map(function (d) {
          var step = LOOP / d.n, j = rnd() * step;
          return { def: d, off: 0, base: d.n ? Array.apply(null, Array(d.n)).map(function (_, i) { return j + i * step + (rnd() - 0.5) * step * 0.25; }) : [] };
        }), pops: [], phase: "ready", wait: 1.4, t: 0, hopT: 0, legs: 0, swipe: null });
      this.spawn();
      this.panel();
    },
    spawn: function () {
      var c = cur();
      c.px = 6; c.py = 12; c.far = 12; c.clock = DAY_SECS / slow(); c.hopT = 0; c.dead = null;
      c.coffee = { col: 1 + Math.floor(rnd() * 11), got: false };
    },
    panel: function () {
      var c = cur(), cont = c.phase === "cont";
      var p = { title: "Commute Crossing · arcade", text: cont ?
        (c.coins ? "Continue? There's a paper cup of quarters on the cabinet with a note: FREE PLAY. TAKE ONE. Quarters left: " + c.coins + "." : "The cup is empty. Dot is not refilling it. Dot has seen this before.") :
        "Get across rush hour and into the office by 9:00. Hop with the arrows, a swipe, or a tap on the side of your commuter you want to go. Ride the floating boxes across the canal. Hot desking: each day, take a desk nobody has.",
        actions: [] };
      if (cont && c.coins) p.actions.push({ label: "Insert coin (" + c.coins + " left)", go: true, onClick: function () { COMMUTE.coin(); } });
      p.actions.push(skipBtn(c.coins ? "Leave the quarters" : "Walk away", { fx: {}, text: "You leave the quarters in the cup for the next kid. There's always a next kid." }));
      ctx().panel(p); ctx().input.menu(null);
    },
    mul: function () { return (1 + 0.15 * cur().day) * slow(); },
    hop: function (dx, dy) {
      var c = cur(); if (c.phase !== "play" || c.dead) return;
      var nx = c.px + dx, ny = c.py + dy;
      if (ny > 12 || nx < -0.45 || nx > 12.45) return;
      if (ny === 0) {
        var col = Math.round(nx), k = DOORS.indexOf(col);
        if (k < 0 || Math.abs(nx - col) > 0.45) { sfx("thump"); this.pop("WALL", c.px, c.py); return; }
        if (c.doors[k]) { sfx("thump"); this.pop("TAKEN", c.px, c.py); return; }
        c.px = col; c.py = 0; sfx("hop"); return this.arrive(k);
      }
      c.px = nx; c.py = ny; c.hopT = 0.12; c.legs ^= 1;
      if (!WATER[ny]) c.px = Math.max(0, Math.min(12, Math.round(c.px)));
      if (ny < c.far) { c.far = ny; c.score += 10; }
      sfx("hop");
    },
    pop: function (text, x, y, col) { cur().pops.push({ text: text, x: x, y: y, t: 0, col: col || "#FFFFFF" }); },
    arrive: function (k) {
      var c = cur(), bonus = Math.ceil(c.clock) * 10;
      c.doors[k] = true; c.days++; c.score += 200 + bonus;
      this.pop("+" + (200 + bonus), c.px, 0.2, "#FFC845");
      c.phase = "clear"; c.wait = 2; sfx("good");
    },
    die: function (why) {
      var c = cur(); if (c.dead) return;
      c.dead = { why: why, t: 0 }; c.phase = "dying"; c.wait = 1.2;
      sfx(why === "SPLASH!" ? "blub" : why === "HONK!" ? "honk" : "bad");
    },
    coin: function () {
      var c = cur(); if (c.phase !== "cont" || !c.coins) return;
      c.coins--; c.used++; c.lives = 3; sfx("coin");
      this.spawn(); c.phase = "ready"; c.wait = 1; this.panel();
    },
    update: function (input, dt) {
      var c = cur(), self = this, m = this.mul();
      c.t += dt; c.hopT = Math.max(0, c.hopT - dt);
      c.lanes.forEach(function (l) { l.off += l.def.dir * l.def.v * m * dt; });
      c.pops = c.pops.filter(function (p) { p.t += dt; return p.t < 1.1; });
      if (c.phase === "ready") { if ((c.wait -= dt) <= 0) c.phase = "play"; return; }
      if (c.phase === "play") {
        if (input.pressed("up") || input.pressed("confirm")) this.hop(0, -1);
        else if (input.pressed("down")) this.hop(0, 1);
        else if (input.pressed("left")) this.hop(-1, 0);
        else if (input.pressed("right")) this.hop(1, 0);
        if (c.phase !== "play") return;
        c.clock -= dt;
        if (c.clock <= 0) return this.die("LATE!");
        var now = lanesAt(c), lane = now.filter(function (l) { return l.def.row === c.py; })[0];
        if (lane && ROAD[c.py]) {
          var a = c.px + 0.2, b = c.px + 0.8;
          if (lane.xs.some(function (x) { return x + 0.1 < b && x + lane.def.len - 0.1 > a; })) return this.die("HONK!");
        }
        if (lane && WATER[c.py]) {
          var mid = c.px + 0.5;
          if (!lane.xs.some(function (x) { return mid > x + 0.05 && mid < x + lane.def.len - 0.05; })) return this.die("SPLASH!");
          c.px += lane.def.dir * lane.def.v * m * dt;
          if (c.px < -0.45 || c.px > 12.45) return this.die("SPLASH!");
        }
        if (c.py === 6 && !c.coffee.got && Math.round(c.px) === c.coffee.col) { c.coffee.got = true; c.score += 100; this.pop("COFFEE +100", c.px, 6, "#80FF84"); sfx("pick"); }
        return;
      }
      if (c.phase === "dying") {
        c.dead.t += dt;
        if ((c.wait -= dt) > 0) return;
        c.lives--;
        if (c.lives > 0) { this.spawn(); c.phase = "ready"; c.wait = 0.6; return; }
        c.phase = "cont"; c.count = 10.99; this.panel(); return;
      }
      if (c.phase === "clear") {
        if ((c.wait -= dt) > 0) return;
        if (c.days >= 3) { c.phase = "won"; c.wait = 4; sfx("star"); return; }
        c.day++; this.spawn(); c.phase = "ready"; c.wait = 1.2; return;
      }
      if (c.phase === "cont") {
        if (input.pressed("confirm") && c.coins) return this.coin();
        var was = Math.floor(c.count); c.count -= dt * (c.coins ? 1 : 3);
        if (Math.floor(c.count) !== was && c.count > 0) sfx("tick");
        if (c.count <= 0) { c.phase = "over"; c.wait = 4; sfx("bad"); this.panel(); }
        return;
      }
      if (c.phase === "won" || c.phase === "over") {
        c.wait -= dt;
        if (c.wait <= 0 || (c.wait < 3 && input.pressed("confirm"))) self.finish();
      }
    },
    finish: function () {
      var c = cur(); if (c.over) return; c.over = true;
      var ini = initials(), q = c.used ? " You used " + c.used + (c.used === 1 ? " quarter" : " quarters") + " from the cup." : "";
      if (c.days >= 3) return end({ fx: { sanity: 6, burnout: -3 }, text: "You made it to work three days in a row. It's only Wednesday. You enter your initials, " + ini + ", with a score of " + c.score + "." + q });
      if (c.days) return end({ fx: { sanity: 3 }, text: "You clocked in " + (c.days === 1 ? "once" : "twice") + " before the cabinet said GAME OVER. You enter your initials anyway. Someone here has been AAA since 1994." + q });
      end({ fx: { sanity: 1 }, text: "You never once made it to the office. Very true to life. The high score is still DOT, the owner, since 1996." + q });
    },
    // Which way a tap or swipe means: a swipe goes its way; a tap goes toward where you tapped, measured from you.
    pointer: function (type, p) {
      var c = cur();
      if (type === "down") { c.swipe = { x: p.x, y: p.y }; return; }
      if (type !== "up" || !c.swipe) return;
      var s = c.swipe; c.swipe = null;
      if (c.phase === "cont") { if (c.coins) this.coin(); return; }
      if ((c.phase === "won" || c.phase === "over") && c.wait < 3) return this.finish();
      if (c.phase !== "play") return;
      var dx = p.x - s.x, dy = p.y - s.y;
      if (Math.abs(dx) + Math.abs(dy) < 40) { dx = p.x - (GX + (c.px + 0.5) * CELL); dy = p.y - (GY + (c.py + 0.5) * CELL); if (Math.abs(dx) < 36 && Math.abs(dy) < 36) { dx = 0; dy = -1; } }
      if (Math.abs(dx) > Math.abs(dy)) this.hop(dx > 0 ? 1 : -1, 0); else this.hop(0, dy > 0 ? 1 : -1);
    },

    // ---------- Drawing ----------
    draw: function (cx, W, Hh) {
      var c = cur(), self = this;
      cx.save(); cx.imageSmoothingEnabled = false;
      this.cabinet(cx, W, Hh, c);
      // The screen.
      cx.save(); cx.beginPath(); cx.rect(GX, GY, COLS * CELL, 13 * CELL); cx.clip();
      this.board(cx, c);
      var now = lanesAt(c);
      now.forEach(function (l) {
        var y = GY + l.def.row * CELL, bob = WATER[l.def.row] && !MT.reducedMotion() ? Math.round(Math.sin(c.t * 3 + l.def.row) * 1.5) * 2 : 0;
        l.xs.forEach(function (x) { rects(cx, GX + x * CELL, y + bob, ART[l.def.kind], l.def.dir < 0, l.def.len * 16); });
      });
      if (!c.coffee.got) rects(cx, GX + c.coffee.col * CELL, GY + 6 * CELL + (Math.floor(c.t * 2) % 2) * U, COFFEE);
      this.me(cx, c);
      c.pops.forEach(function (p) { ptext(cx, p.text, GX + (p.x + 0.5) * CELL, GY + p.y * CELL - p.t * 40, 4, p.col, "center"); });
      cx.restore();
      this.hud(cx, c);
      this.banner(cx, c);
      // Scan lines over the glass.
      cx.fillStyle = "rgba(0,0,0,0.16)";
      for (var y = GY - 72; y < GY + 13 * CELL + 64; y += 6) cx.fillRect(GX - 12, y, COLS * CELL + 24, 2);
      cx.restore();
    },
    cabinet: function (cx, W, Hh, c) {
      cx.fillStyle = "#1A1426"; cx.fillRect(0, 0, W, Hh);
      // The cabinet's sides, with stripes down them.
      [[0, GX - 60], [GX + COLS * CELL + 60, W]].forEach(function (s, i) {
        cx.fillStyle = "#2E2148"; cx.fillRect(s[0], 0, s[1] - s[0], Hh);
        ["#FF6B57", "#FFC845", "#3DA5F4"].forEach(function (col, k) { cx.fillStyle = col; cx.fillRect(i ? s[0] + 30 + k * 26 : s[1] - 48 - k * 26, 0, 14, Hh); });
      });
      cx.fillStyle = "#000"; cx.fillRect(GX - 36, GY - 84, COLS * CELL + 72, 13 * CELL + 160);
      cx.strokeStyle = "#4A3A6A"; cx.lineWidth = 8; cx.strokeRect(GX - 40, GY - 88, COLS * CELL + 80, 13 * CELL + 168);
      // Left: the marquee and the high scores. Right: the coin door and the cup of quarters.
      var lx = (GX - 60 - 110) / 2, rx = (GX + COLS * CELL + 60 + 110 + W) / 2;
      ptext(cx, "COMMUTE", lx, 210, 6, "#FFC845", "center");
      ptext(cx, "CROSSING", lx, 270, 6, "#FF6B57", "center");
      ptext(cx, "HIGH SCORES", lx, 400, 4, "#80FF84", "center");
      this.scores(c).forEach(function (s, i) { ptext(cx, (i + 1) + " " + s[0] + " " + ("     " + s[1]).slice(-6), lx, 450 + i * 46, 3, s[2] ? "#FFC845" : "#FFFFFF", "center"); });
      ptext(cx, "FREE PLAY", rx, 140, 6, "#80FF84", "center");
      var slot = Math.floor(c.t * 2) % 2 && c.phase === "cont";
      cx.fillStyle = "#3A3A44"; cx.fillRect(rx - 110, 240, 220, 260); cx.strokeStyle = "#000"; cx.lineWidth = 6; cx.strokeRect(rx - 110, 240, 220, 260);
      [300, 420].forEach(function (y) { cx.fillStyle = slot ? "#FF6B57" : "#8A2A20"; cx.fillRect(rx - 60, y - 30, 120, 60); cx.fillStyle = "#000"; cx.fillRect(rx - 4, y - 20, 8, 40); });
      ptext(cx, "25C", rx, 350, 3, "#FFFFFF", "center", false);
      // The cup: a plain paper cup, quarters peeking over the rim, one for each continue left.
      var cy = 720;
      for (var i = 0; i < c.coins; i++) { cx.fillStyle = "#C9CED6"; cx.fillRect(rx - 60 + i * 24, cy - 34 - (i % 2) * 10, 28, 28); cx.fillStyle = "#8E95A0"; cx.fillRect(rx - 52 + i * 24, cy - 26 - (i % 2) * 10, 12, 12); }
      cx.fillStyle = "#FAF7F0"; cx.beginPath(); cx.moveTo(rx - 100, cy - 20); cx.lineTo(rx + 100, cy - 20); cx.lineTo(rx + 80, cy + 150); cx.lineTo(rx - 80, cy + 150); cx.closePath(); cx.fill();
      cx.strokeStyle = "#000"; cx.lineWidth = 6; cx.stroke();
      cx.fillStyle = "#3DA5F4"; cx.fillRect(rx - 92, cy + 20, 184, 16);
      ptext(cx, "TAKE ONE", rx, cy + 58, 3, "#1E2328", "center", false);
      ptext(cx, "-DOT", rx, cy + 96, 3, "#1E2328", "center", false);
    },
    scores: function (c) {
      var list = HISCORES.map(function (s) { return [s[0], s[1]]; });
      if (c.score) { list.push([initials(), c.score, true]); list.sort(function (a, b) { return b[1] - a[1]; }); }
      return list.slice(0, 5);
    },
    board: function (cx, c) {
      var x0 = GX, w = COLS * CELL;
      for (var r = 0; r < 13; r++) {
        var y = GY + r * CELL;
        cx.fillStyle = r === 0 ? "#6E5A7E" : WATER[r] ? "#14306E" : ROAD[r] ? "#26262C" : "#8E8E96"; cx.fillRect(x0, y, w, CELL);
        if (WATER[r]) { cx.fillStyle = "#2F5FB0"; for (var k = 0; k < 10; k++) { var wx = ((k * 151 + r * 67 + Math.floor(c.t * 18) * (r % 2 ? 1 : -1)) % (w + 40) + w + 40) % (w + 40) - 20; cx.fillRect(x0 + wx, y + 18 + (k % 3) * 14, 24, 4); } }
        if (ROAD[r] && r > 7) { cx.fillStyle = r === 10 ? "#FFC845" : "#D0D0D0"; for (var d = 0; d < w; d += 64) cx.fillRect(x0 + d + 12, y - 2, 36, 4); }
        if (r === 6 || r === 12) { cx.fillStyle = "#77777F"; for (var t = 0; t < w; t += 64) cx.fillRect(x0 + t, y, 4, CELL); cx.fillRect(x0, y + CELL - 4, w, 4); }
      }
      // The office: brick, windows, and three doors (hot desks). A taken door has someone at the desk inside.
      for (var b = 0; b < COLS; b++) {
        var bx = x0 + b * CELL, k = DOORS.indexOf(b);
        if (k < 0) { cx.fillStyle = "#5A4868"; cx.fillRect(bx + 4, GY + 6, 24, 20); cx.fillRect(bx + 36, GY + 34, 24, 20); cx.fillStyle = "#FFE08A"; if ((b * 7) % 3 === 0) cx.fillRect(bx + 8, GY + 10, 16, 12); continue; }
        cx.fillStyle = "#000"; cx.fillRect(bx + 4, GY + 2, 56, 62);
        cx.fillStyle = c.doors[k] ? "#FFC845" : "#7FD3FF"; cx.fillRect(bx + 8, GY + 6, 48, 58);
        if (c.doors[k]) rects(cx, bx, GY + 2, ME.concat(LEGS[0]));
        else if (c.phase === "play" && Math.floor(c.t * 2) % 2) { cx.fillStyle = "#FFFFFF"; cx.fillRect(bx + 26, GY + 20, 12, 28); }
      }
      // Your stoop.
      cx.fillStyle = "#8C5A2B"; cx.fillRect(x0 + 6 * CELL + 8, GY + 12 * CELL + 40, 48, 24);
    },
    me: function (cx, c) {
      var x = GX + c.px * CELL, y = GY + c.py * CELL, d = c.dead;
      if (c.phase === "clear" || c.phase === "won" || c.phase === "cont" || c.phase === "over") return;
      if (d && d.why === "SPLASH!") {
        var r = 8 + d.t * 50; cx.strokeStyle = "#FFFFFF"; cx.lineWidth = 4; cx.strokeRect(x + 32 - r, y + 32 - r / 2, r * 2, r);
        if (d.t < 0.3) rects(cx, x, y + d.t * 60, ME.slice(0, 6));
      } else if (d && d.why === "HONK!") {
        cx.save(); cx.translate(x, y + CELL); cx.scale(1.3, 0.35); rects(cx, -8, -CELL, ME.concat(LEGS[0])); cx.restore();
      } else {
        var lift = c.hopT > 0 && !MT.reducedMotion() ? -10 : 0;
        if (d) lift = 0;
        rects(cx, x, y + lift, ME.concat(LEGS[c.hopT > 0 ? 1 : 0]));
      }
      if (d) ptext(cx, d.why, x + 32, y - 40 - d.t * 20, 5, d.why === "LATE!" ? "#FF6B57" : "#FFC845", "center");
    },
    hud: function (cx, c) {
      var top = GY - 66, bot = GY + 13 * CELL + 12;
      ptext(cx, "1UP", GX + 8, top, 4, "#FF6B57", "left");
      ptext(cx, ("00000" + c.score).slice(-6), GX + 8, top + 34, 4, "#FFFFFF", "left");
      ptext(cx, "HI-SCORE", 960, top, 4, "#FF6B57", "center");
      ptext(cx, String(Math.max(HISCORES[0][1], c.score)), 960, top + 34, 4, "#FFFFFF", "center");
      ptext(cx, DAYS[c.day], GX + COLS * CELL - 8, top + 34, 4, "#80FF84", "right");
      ptext(cx, "DAY " + (c.day + 1) + "/3", GX + COLS * CELL - 8, top, 4, "#FF6B57", "right");
      // Sick days left, then the clock: 8:15 to 9:00.
      for (var i = 0; i < c.lives - (c.phase === "dying" ? 1 : 0); i++) { cx.save(); cx.translate(GX + 8 + i * 40, bot + 2); cx.scale(0.5, 0.5); rects(cx, 0, 0, ME.concat(LEGS[0])); cx.restore(); }
      var frac = Math.max(0, c.clock) / (DAY_SECS / slow()), mins = 15 + Math.min(45, Math.floor((1 - frac) * 45));
      var late = frac < 0.22, bw = 380, bx = GX + COLS * CELL - bw - 150;
      cx.fillStyle = "#333"; cx.fillRect(bx, bot + 8, bw, 20);
      cx.fillStyle = late ? "#FF6B57" : "#80FF84"; cx.fillRect(bx, bot + 8, bw * frac, 20);
      ptext(cx, (mins >= 60 ? "9:00" : "8:" + ("0" + mins).slice(-2)), GX + COLS * CELL - 8, bot + 4, 4, late ? "#FF6B57" : "#FFFFFF", "right");
      ptext(cx, "CLOCK IN BY 9:00", bx, bot + 40, 3, "#FFC845", "left", false);
    },
    banner: function (cx, c) {
      var mid = GY + 6.5 * CELL;
      function box(h) { cx.fillStyle = "rgba(0,0,0,0.82)"; cx.fillRect(GX, mid - h / 2, COLS * CELL, h); }
      if (c.phase === "ready" && c.wait > 0.3) { box(140); ptext(cx, DAYS[c.day], 960, mid - 46, 7, "#FFC845", "center"); ptext(cx, "GET TO WORK!", 960, mid + 22, 4, "#FFFFFF", "center"); }
      if (c.phase === "clear") { box(160); ptext(cx, "CLOCKED IN!", 960, mid - 52, 7, "#80FF84", "center"); ptext(cx, c.days < 3 ? "SEE YOU TOMORROW" : "THAT'S 3 IN A ROW", 960, mid + 26, 4, "#FFFFFF", "center"); }
      if (c.phase === "won") { box(260); ptext(cx, "3 DAYS IN A ROW!", 960, mid - 100, 6, "#FFC845", "center"); ptext(cx, "IT'S ONLY WEDNESDAY.", 960, mid - 16, 5, "#FFFFFF", "center"); ptext(cx, "SCORE " + c.score, 960, mid + 62, 4, "#80FF84", "center"); }
      if (c.phase === "cont") {
        box(380);
        ptext(cx, "CONTINUE?", 960, mid - 170, 7, "#FFFFFF", "center");
        ptext(cx, String(Math.max(0, Math.floor(c.count))), 960, mid - 90, 14, "#FF6B57", "center");
        var on = Math.floor(c.t * 2.5) % 2 === 0;
        if (c.coins) {
          cx.fillStyle = on ? "#FFC845" : "#C99A1E"; cx.fillRect(960 - 230, mid + 40, 460, 96); cx.strokeStyle = "#FFFFFF"; cx.lineWidth = 6; cx.strokeRect(960 - 230, mid + 40, 460, 96);
          ptext(cx, "INSERT COIN", 960, mid + 70, 6, "#1E2328", "center", false);
          ptext(cx, "QUARTERS IN CUP: " + c.coins, 960, mid + 156, 3, "#FFFFFF", "center");
        } else ptext(cx, "THE CUP IS EMPTY", 960, mid + 74, 5, "#FF6B57", "center");
      }
      if (c.phase === "over") { box(150); ptext(cx, "GAME OVER", 960, mid - 46, 9, "#FF6B57", "center"); ptext(cx, "THANKS FOR PLAYING", 960, mid + 30, 4, "#FFFFFF", "center"); }
    }
  };
  K.add("commute", COMMUTE);
})();
