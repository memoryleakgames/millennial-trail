/* Millennial Trail: the four v1 mini-games. Untimed, skippable, and a bad result only costs a little.
 *  park:  slide the parked cars so the rental truck can back into the driveway (a sliding-block puzzle)
 *  couch: get the couch up the stairwell; each bump is a dent off the deposit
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
  function end(res) { var f = finish; cur = null; document.body.classList.remove("side"); if (before) MT.stage.set(before); if (f) f(res); }
  function skipBtn(label, res) { return { label: label, onClick: function () { end(res); } }; }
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
  function art(key) { return (MT.ART || {})[key] || { w: 1, h: 1 }; }
  function ease(a, b, k) { return a + (b - a) * Math.min(1, k); }
  function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function round5(n) { return n < 10 ? Math.max(1, Math.round(n)) : Math.round(n / 5) * 5; }

  // ---------- Park the truck: a 6x6 sliding-block lot, seen from above ----------
  // Each truck day the lot gets a bit harder (lot 1, 2, 3+). Drag a car along its lane, or pick one and use the arrows.
  var PARK = {
    start: function () {
      var lvl = ctx.run.flags.parks = (ctx.run.flags.parks || 0) + 1;
      var g = gen(lvl);
      cur = { kind: "park", blocks: g.blocks, best: g.best, moves: 0, sel: 0, drag: null, hist: [], first: g.blocks.map(copy), lvl: lvl, done: false };
      cur.blocks.forEach(function (b, n) { b.ax = b.x; b.ay = b.y; b.look = n === 0 ? "toptruck" : b.len === 3 ? "toplong-" + (1 + n % 2) : "topcar-" + (1 + n % 4); });
      this.panel();
    },
    panel: function () {
      var c = cur;
      ctx.panel({ title: "Park the truck · lot " + Math.min(3, c.lvl), text: "Slide the parked cars out of the way so the rental truck can back into the driveway on the right. Drag a car along its lane, or pick one and use the arrow keys.",
        actions: [{ label: "Undo", disabled: !c.hist.length, onClick: function () { PARK.undo(); } },
          { label: "Start over", onClick: function () { PARK.reset(); } },
          { label: "Next car", onClick: function () { c.sel = (c.sel + 1) % c.blocks.length; } },
          skipBtn("Get a neighbor to do it", { fx: { money: -40 }, text: "A neighbor named Lou parked it in one move. He accepted $40 and your eternal respect." })] });
      ctx.input.menu(null);
    },
    snap: function () { return cur.blocks.map(function (b) { return [b.x, b.y]; }); },
    undo: function () { var c = cur, h = c.hist.pop(); if (!h || c.done) return; c.blocks.forEach(function (b, i) { b.x = h[i][0]; b.y = h[i][1]; }); c.moves = Math.max(0, c.moves - 1); ctx.sfx.tick(); this.panel(); },
    reset: function () { var c = cur; if (c.done) return; c.blocks.forEach(function (b, i) { b.x = c.first[i].x; b.y = c.first[i].y; }); c.hist = []; c.moves = 0; ctx.sfx.box(); this.panel(); },
    nudge: function (dx, dy) {
      var c = cur, b = c.blocks[c.sel];
      if (c.done || b.h && dy || !b.h && dx) return;
      if (free(c.blocks, b, dx, dy)) { c.hist.push(this.snap()); b.x += dx; b.y += dy; c.moves++; ctx.sfx.tick(); this.check(); this.panel(); }
      else { ctx.sfx.thump(); b.bump = 0.25; }
    },
    check: function () {
      var c = cur, tr = c.blocks[0];
      if (tr.x + tr.len >= 6) { c.done = true; ctx.sfx.good(); }
    },
    finish: function () {
      var c = cur, good = c.moves <= c.best + 4, n = c.moves;
      end({ fx: good ? { sanity: 6 } : { sanity: 2 }, text: good ? "Backed in like a pro, in " + n + " moves (par " + c.best + "). The whole street saw." : "Parked, eventually, in " + n + " moves. Nobody saw. Probably." });
    },
    update: function (input, dt) {
      var c = cur;
      c.blocks.forEach(function (b) { b.ax = ease(b.ax, b.x, dt * 16); b.ay = ease(b.ay, b.y, dt * 16); if (b.bump) b.bump = Math.max(0, b.bump - dt); });
      if (c.done) { var tr = c.blocks[0]; tr.x += dt * 3; if (tr.x > 8.5) this.finish(); return; }
      if (input.pressed("confirm")) c.sel = (c.sel + 1) % c.blocks.length;
      var m = input.pressed.bind(input);
      if (m("left")) this.nudge(-1, 0); if (m("right")) this.nudge(1, 0); if (m("up")) this.nudge(0, -1); if (m("down")) this.nudge(0, 1);
    },
    // The lot photo is flipped so its driveway lines up with the truck's row; the grid sits against the right edge.
    geo: function () { return { s: 125, x: 786, y: 140 }; },
    draw: function (cx, W, Hh, tt) {
      var g = this.geo(), c = cur;
      cover(cx, "mini-lot", W, Hh, true);
      cx.strokeStyle = "rgba(255,255,255,.5)"; cx.lineWidth = 4; cx.setLineDash([18, 14]);
      cx.strokeRect(g.x, g.y, g.s * 6, g.s * 6); cx.setLineDash([]);
      cx.strokeStyle = "rgba(255,255,255,.14)"; cx.lineWidth = 2;
      for (var i = 1; i < 6; i++) { cx.beginPath(); cx.moveTo(g.x + i * g.s, g.y); cx.lineTo(g.x + i * g.s, g.y + 6 * g.s); cx.stroke(); cx.beginPath(); cx.moveTo(g.x, g.y + i * g.s); cx.lineTo(g.x + 6 * g.s, g.y + i * g.s); cx.stroke(); }
      cx.fillStyle = "rgba(255,200,69,.25)"; cx.fillRect(g.x + 6 * g.s, g.y + 2 * g.s + 6, 200, g.s - 12);
      H.tag("Driveway", g.x + 6 * g.s + 110, g.y + 2 * g.s - 30, 30, "#FFC845");
      H.tag("Moves " + c.moves, 420, 230, 40, "#FAF7F0");
      H.tag("Par " + c.best, 420, 320, 34, "#CFF1D5");
      c.blocks.forEach(function (b, n) {
        var len = b.len, shake = b.bump && !MT.reducedMotion() ? Math.sin(tt * 90) * 6 : 0;
        var x = g.x + b.ax * g.s + shake, y = g.y + b.ay * g.s, w = (b.h ? len : 1) * g.s, h = (b.h ? 1 : len) * g.s;
        cx.fillStyle = "rgba(0,0,0,.3)"; cx.fillRect(x + 14, y + 16, w - 16, h - 16);
        var a = art(b.look), L = len * g.s - 14, T = Math.min(g.s - 14, L * a.h / a.w);
        sprite(cx, b.look, x + w / 2, y + h / 2, L, T, b.h ? 0 : Math.PI / 2);
        if (n === c.sel && !c.done) H.selBox({ x: x + 2, y: y + 2, w: w - 4, h: h - 4 });
      });
    },
    pointer: function (type, p) {
      var g = this.geo(), c = cur;
      if (c.done) return;
      var gx = Math.floor((p.x - g.x) / g.s), gy = Math.floor((p.y - g.y) / g.s);
      if (type === "down") {
        c.blocks.forEach(function (b, n) { if (gx >= b.x && gy >= b.y && gx < b.x + (b.h ? b.len : 1) && gy < b.y + (b.h ? 1 : b.len)) { c.sel = n; c.drag = { x: p.x, y: p.y }; } });
      } else if (type === "move" && c.drag) {
        var b = c.blocks[c.sel], d = b.h ? p.x - c.drag.x : p.y - c.drag.y;
        if (Math.abs(d) > g.s * 0.55) {
          var s = d > 0 ? 1 : -1;
          if (b.h) { this.nudge(s, 0); c.drag.x += s * g.s; } else { this.nudge(0, s); c.drag.y += s * g.s; }
        }
      } else if (type === "up") c.drag = null;
    }
  };
  function copy(b) { return Object.assign({}, b); }
  function occ(blocks, skip) {
    var g = {};
    blocks.forEach(function (b) { if (b === skip) return; for (var i = 0; i < b.len; i++) g[(b.x + (b.h ? i : 0)) + "," + (b.y + (b.h ? 0 : i))] = 1; });
    return g;
  }
  function free(blocks, b, dx, dy) {
    var g = occ(blocks, b), nx = b.x + dx, ny = b.y + dy;
    for (var i = 0; i < b.len; i++) {
      var x = nx + (b.h ? i : 0), y = ny + (b.h ? 0 : i);
      if (x < 0 || y < 0 || x > 5 || y > 5 || g[x + "," + y]) return false;
    }
    return true;
  }
  function key(bs) { return bs.map(function (b) { return b.x + "" + b.y; }).join(""); }
  function solve(bs) {
    var start = bs.map(copy), seen = {}, q = [[start, 0]];
    seen[key(start)] = 1;
    while (q.length) {
      var it = q.shift(), s = it[0];
      if (s[0].x + s[0].len >= 6) return it[1];
      if (it[1] > 30 || q.length > 40000) break;
      for (var n = 0; n < s.length; n++) {
        [-1, 1].forEach(function (d) {
          var b = s[n], dx = b.h ? d : 0, dy = b.h ? 0 : d;
          if (!free(s, b, dx, dy)) return;
          var ns = s.map(copy); ns[n].x += dx; ns[n].y += dy;
          var k = key(ns); if (seen[k]) return; seen[k] = 1; q.push([ns, it[1] + 1]);
        });
      }
    }
    return -1;
  }
  function gen(lvl) {
    var range = lvl <= 1 ? [4, 8] : lvl === 2 ? [7, 11] : [9, 16], best0 = null;
    for (var tries = 0; tries < 120; tries++) {
      var bs = [{ x: 0, y: 2, len: 2, h: true }];
      for (var k = 0; k < 40 && bs.length < 6 + Math.min(4, lvl); k++) {
        var h = ctx.rnd() < 0.5, len = ctx.rnd() < 0.7 ? 2 : 3;
        var b = { x: Math.floor(ctx.rnd() * (h ? 7 - len : 6)), y: Math.floor(ctx.rnd() * (h ? 6 : 7 - len)), len: len, h: h };
        if (h && b.y === 2) continue;
        if (free(bs, b, 0, 0)) bs.push(b);
      }
      var best = solve(bs);
      if (best >= range[0] && best <= range[1]) return { blocks: bs, best: best };
      if (best >= 3 && (!best0 || Math.abs(best - range[0]) < Math.abs(best0.best - range[0]))) best0 = { blocks: bs, best: best };
    }
    if (best0) return best0;
    var fb = [{ x: 0, y: 2, len: 2, h: true }, { x: 3, y: 1, len: 3, h: false }, { x: 4, y: 3, len: 2, h: true }, { x: 2, y: 0, len: 3, h: true }];
    return { blocks: fb, best: solve(fb) };
  }

  // ---------- The stairwell couch: a cutaway of the building, side on ----------
  var STAIRS = [
    "########",
    "#GG....#",
    "#####..#",
    "#####..#",
    "#......#",
    "#..#####",
    "#..#####",
    "#CC....#",
    "########"
  ];
  var COUCH = {
    start: function () {
      cur = { kind: "couch", x: 1, y: 7, v: false, dents: 0, shake: 0, ax: 1, ay: 7, ang: 0, marks: [], pop: null, won: false };
      this.panel();
    },
    panel: function () {
      ctx.panel({ title: "The stairwell couch", text: "Get the couch up to your new door. It only fits up the stairs on its end, so pivot it on a landing. Every bump is a dent off your deposit. Tap where you want it to go (tap the couch to pivot), or use the arrows. Dents: " + cur.dents + ".",
        actions: arrows(function (dx, dy) { COUCH.move(dx, dy); }).concat([{ label: "Pivot!", go: true, onClick: function () { COUCH.turn(); } },
          skipBtn("Leave it on the curb", { fx: { lose: "couch", sanity: -3 }, text: "The couch lives on the curb now. Someone took it within the hour. It's happier there." })]) });
      ctx.input.menu(null);
    },
    cells: function (x, y, v) { return v ? [[x, y], [x, y + 1]] : [[x, y], [x + 1, y]]; },
    open: function (p) { return !!(STAIRS[p[1]] && STAIRS[p[1]][p[0]] && STAIRS[p[1]][p[0]] !== "#"); },
    ok: function (x, y, v) { return this.cells(x, y, v).every(this.open); },
    bump: function (dx, dy) {
      var c = cur, s = this.geo().s, cxp = (c.x + (c.v ? 0.5 : 1)) * s, cyp = (c.y + (c.v ? 1 : 0.5)) * s;
      c.marks.push({ x: cxp + dx * (c.v ? 0.5 : 1) * s, y: cyp + dy * (c.v ? 1 : 0.5) * s, r: 10 + ctx.rnd() * 8 });
      c.dents++; c.shake = 0.3; ctx.sfx.thump(); this.panel();
    },
    move: function (dx, dy) {
      var c = cur; if (c.won) return;
      if (this.ok(c.x + dx, c.y + dy, c.v)) { c.x += dx; c.y += dy; ctx.sfx.tick(); this.check(); } else this.bump(dx, dy);
    },
    turn: function () {
      var c = cur, self = this; if (c.won) return;
      var sq = [[c.x, c.y], [c.x + 1, c.y], [c.x, c.y + 1], [c.x + 1, c.y + 1]];
      var clear = sq.every(self.open);
      if (!clear && c.v) { sq = [[c.x - 1, c.y], [c.x, c.y], [c.x - 1, c.y + 1], [c.x, c.y + 1]]; clear = sq.every(self.open); if (clear) c.x -= 1; }
      if (!clear && !c.v) { sq = [[c.x, c.y - 1], [c.x + 1, c.y - 1], [c.x, c.y], [c.x + 1, c.y]]; clear = sq.every(self.open); if (clear) c.y -= 1; }
      if (clear) { c.v = !c.v; c.pop = { text: "PIVOT!", t: 0.9 }; ctx.sfx.pick(); this.check(); } else this.bump(0, -1);
    },
    check: function () {
      var c = cur;
      if (!c.v && c.y === 1 && c.x === 1) {
        c.won = true; var d = c.dents; ctx.sfx.good(); c.pop = { text: d ? "Made it!" : "Not a scratch!", t: 1.2 };
        setTimeout(function () { end({ fx: { money: -15 * d, sanity: d <= 2 ? 6 : 1 }, text: d ? "The couch made it. So did " + d + " dents. That's $" + 15 * d + " off the deposit." : "Not a scratch. The landlord will never know how good you are." }); }, 900);
      }
    },
    update: function (input, dt) {
      var c = cur;
      c.ax = ease(c.ax, c.x, dt * 14); c.ay = ease(c.ay, c.y, dt * 14); c.ang = ease(c.ang, c.v ? Math.PI / 2 : 0, dt * 12);
      c.shake = Math.max(0, c.shake - dt); if (c.pop) { c.pop.t -= dt; if (c.pop.t <= 0) c.pop = null; }
      var m = input.pressed.bind(input);
      if (m("left")) this.move(-1, 0); if (m("right")) this.move(1, 0); if (m("up")) this.move(0, -1); if (m("down")) this.move(0, 1);
      if (m("confirm") || m("turn")) this.turn();
    },
    geo: function () { var s = 112; return { s: s, x: 1920 / 2 - 4 * s, y: 1080 / 2 - 4.5 * s }; },
    draw: function (cx, W, Hh) {
      var g = this.geo(), s = g.s, ox = g.x, oy = g.y, c = cur, k;
      if (c.shake > 0 && !MT.reducedMotion()) ox += Math.sin(c.shake * 120) * 8;
      // night sky and the buildings across the street, for depth
      cx.fillStyle = "#3E4A5C"; cx.fillRect(0, 0, W, Hh);
      for (k = 0; k < 7; k++) { cx.fillStyle = k % 2 ? "#4B3A33" : "#55443B"; cx.fillRect(k * 300 - 40, 140 + (k % 3) * 60, 260, Hh); }
      cx.fillStyle = "rgba(255,214,120,.5)"; for (k = 0; k < 14; k++) cx.fillRect(60 + k * 140, 220 + (k * 97 % 300), 34, 44);
      // the building: a brick shell, plaster inside
      cx.fillStyle = "#8A4E3A"; cx.fillRect(ox - 24, oy - 24, 8 * s + 48, 9 * s + 48);
      STAIRS.forEach(function (row, y) {
        for (var x = 0; x < row.length; x++) {
          var X = ox + x * s, Y = oy + y * s;
          if (row[x] === "#") {
            cx.fillStyle = "#A8664C"; cx.fillRect(X, Y, s, s);
            cx.strokeStyle = "rgba(60,30,20,.35)"; cx.lineWidth = 2;
            for (var r = 0; r < 4; r++) {
              cx.beginPath(); cx.moveTo(X, Y + r * s / 4); cx.lineTo(X + s, Y + r * s / 4); cx.stroke();
              for (var q = (r % 2) * s / 4; q < s; q += s / 2) { cx.beginPath(); cx.moveTo(X + q, Y + r * s / 4); cx.lineTo(X + q, Y + (r + 1) * s / 4); cx.stroke(); }
            }
          } else {
            cx.fillStyle = "#E9DCC0"; cx.fillRect(X, Y, s, s);
            cx.fillStyle = "rgba(120,90,60,.15)"; cx.fillRect(X, Y + s * 0.62, s, 4);   // a rail along the wall
          }
        }
      });
      // landings (wood floors) and the two flights of stairs
      [1, 4, 7].forEach(function (row) { cx.fillStyle = "#7A4E2C"; cx.fillRect(ox + s, oy + (row + 1) * s - 12, 6 * s, 12); });
      function flight(c0, r0) {
        var X = ox + c0 * s, Y = oy + r0 * s, w = 2 * s, h = 2 * s, n = 9, sw = w / n, sh = h / n;
        cx.fillStyle = "#8C5A34"; cx.beginPath(); cx.moveTo(X, Y + h);
        for (var i = 0; i < n; i++) { cx.lineTo(X + i * sw, Y + h - (i + 1) * sh); cx.lineTo(X + (i + 1) * sw, Y + h - (i + 1) * sh); }
        cx.lineTo(X + w, Y + h); cx.closePath(); cx.fill();
        cx.strokeStyle = "#5A3A1E"; cx.lineWidth = 3; cx.stroke();
        cx.strokeStyle = "#3A2A1A"; cx.lineWidth = 6; cx.beginPath(); cx.moveTo(X + 10, Y + h - 70); cx.lineTo(X + w - 10, Y - 50); cx.stroke();   // handrail
      }
      flight(5, 2); flight(1, 5);
      function door(x, y, label, col) {
        cx.fillStyle = col; cx.fillRect(x, y, s * 0.62, s * 0.95); cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(x, y, s * 0.62, s * 0.95);
        cx.fillStyle = "#E8C84A"; cx.beginPath(); cx.arc(x + s * 0.5, y + s * 0.5, 6, 0, 7); cx.fill(); H.tag(label, x + s * 0.31, y - 26, 26, "#FFC845");
      }
      door(ox + s * 0.3, oy + s * 1.04, "Your door", "#3E7A6A");
      door(ox + s * 0.3, oy + s * 7.04, "Street", "#6A4A3A");
      c.marks.forEach(function (m) { cx.fillStyle = "rgba(40,20,10,.55)"; cx.beginPath(); cx.ellipse(ox + m.x, oy + m.y, m.r, m.r * 0.6, 0.4, 0, 7); cx.fill(); });
      // the couch: lying down on landings, on its end on the stairs
      var cw = 2 * s - 14, a = art("item-couch"), ch = Math.min(s - 14, cw * a.h / a.w), f = c.ang / (Math.PI / 2);
      var px = ox + (c.ax + 1) * s - f * s * 0.5, py = oy + (c.ay + 0.5) * s + f * s * 0.5;
      cx.save(); cx.translate(px + 8, py + 10); cx.rotate(c.ang); cx.fillStyle = "rgba(0,0,0,.25)"; cx.fillRect(-cw / 2, -ch / 2, cw, ch); cx.restore();
      sprite(cx, "item-couch", px, py, cw, ch, c.ang);
      if (c.pop) H.tag(c.pop.text, px, py - s * 0.9, 40, "#FFC845");
      H.tag("Dents: " + c.dents, ox + 8 * s + 170, oy + 60, 34, c.dents ? "#FF6B57" : "#CFF1D5");
    },
    pointer: function (type, p) {
      if (type !== "down" || cur.won) return;
      var g = this.geo(), c = cur, s = g.s;
      var mx = g.x + (c.x + (c.v ? 0.5 : 1)) * s, my = g.y + (c.y + (c.v ? 1 : 0.5)) * s, dx = p.x - mx, dy = p.y - my;
      if (Math.abs(dx) < s * 0.7 && Math.abs(dy) < s * 0.7) return this.turn();
      if (Math.abs(dx) > Math.abs(dy)) this.move(dx > 0 ? 1 : -1, 0); else this.move(0, dy > 0 ? 1 : -1);
    }
  };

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
    panel: function (focus) {
      var c = cur, names = this.names(), left = c.dishes.filter(function (d) { return d.who < 0; }).length;
      ctx.panel({ title: "Split the bill",
        text: c.people[1] + " only had the side salad. " + c.people[2] + " had the steak and “one” cocktail. You had the pasta. Everyone picked at the fries and dessert. Drag each dish to whoever ate it, or tap it here to change who pays.",
        items: c.dishes.map(function (d, i) {
          return { label: d.n + " · $" + d.p, chips: [[d.who < 0 ? "nobody yet" : names[d.who], d.who < 0 ? "bad" : "good"]], onPick: function () { d.who = (d.who + 1) % 4; ctx.sfx.tick(); BILL.panel(i); } };
        }),
        actions: [{ label: left ? "Pay up (" + left + " left)" : "Pay up", go: true, disabled: left > 0, onClick: function () { BILL.done(); } }] });
      if (focus != null) { var b = document.querySelectorAll("#pitems .opt")[focus]; if (b) b.focus({ preventScroll: true }); }
    },
    owes: function () { var o = [0, 0, 0]; cur.dishes.forEach(function (d) { if (d.who === 3) o = o.map(function (v) { return v + d.p / 3; }); else if (d.who >= 0) o[d.who] += d.p; }); return o; },
    done: function () {
      var c = cur, wrong = c.dishes.filter(function (d) { return d.who !== d.right; }).length, mine = this.owes()[0];
      var broke = c.broke ? " " + c.broke.name + " will pay you back. Eventually. Spiritually." : "";
      end({ fx: { money: -Math.round(mine), sanity: wrong ? -2 * wrong : 6 },
        text: (wrong ? "Close. " + c.people[1] + " squints at the receipt. You paid $" + Math.round(mine) + ". The group chat will discuss this." : "Perfect split. You paid $" + Math.round(mine) + ". " + c.people[1] + " looked at you like you'd saved their life.") + broke });
    },
    update: function () {},
    spot: function (i) { return { x: 760 + (i % 3) * 330, y: 280 + Math.floor(i / 3) * 290 }; },
    seat: function (k) { return { x: 700 + k * 310, y: 900 }; },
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
        cx.fillStyle = SEAT_COL[k]; cx.beginPath(); cx.arc(s.x, s.y, hot ? 102 : 92, 0, 7); cx.fill();
        cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.stroke();
        H.label(n, s.x, s.y, 30, "#1E2328", "center", 800);
      });
      c.dishes.forEach(function (d, i) {
        if (c.drag && c.drag.i === i) return;
        var p = d.who >= 0 ? self.onSeat(d) : self.spot(i), sz = d.who >= 0 ? 110 : 230, a = art(DISH_ART[d.n]);
        sprite(cx, DISH_ART[d.n], p.x, p.y, sz, sz * a.h / a.w);
        if (d.who < 0) H.tag(d.n + " $" + d.p, p.x, p.y + 140, 24, "#FAF7F0");
      });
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
      ctx.panel({ title: "The load shifts", text: "You open the back. Everything is leaning, very slowly. You have " + c.need + " straps. Tap the things you'd hate to lose to strap them down. Straps left: " + left + ".",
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
      H.tag("Straps left: " + this.straps(), 330, 120, 34, "#FFC845");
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
      ctx.panel({ who: "A bargain hunter", title: nm, text: "“I'll give you $" + b.offer + " for the " + nm.toLowerCase().replace(/^the /, "") + ". " + b.line + "” (It's worth about $" + MT.STUFF[b.id].value + " to you.)",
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
      var x0 = W * 0.19, x1 = W * 0.47, top = 600, list = c.on.slice(0, 6), step = (x1 - x0) / Math.max(1, list.length);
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
      H.tag("Earned " + money(c.earned), W * 0.86, 90, 36, "#CFF1D5");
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
      cur = { kind: "pack", vehicle: o.vehicle, cols: g[0], rows: g[1], stuff: o.stuff.slice(), placed: [], held: null, drag: null, cursor: 0 };
      (o.take || []).forEach(function (id) { var i = cur.stuff.indexOf(id); if (i >= 0) PACK.autoOne(i); });
      this.panel();
    },
    shape: function (i, turned) { var s = SHAPE[MT.STUFF[cur.stuff[i]].slots] || [1, 1]; return turned ? [s[1], s[0]] : [s[0], s[1]]; },
    isPlaced: function (i) { return cur.placed.some(function (p) { return p.i === i; }); },
    pile: function () { var out = []; for (var i = 0; i < cur.stuff.length; i++) if (!this.isPlaced(i) && (!cur.held || cur.held.i !== i)) out.push(i); return out; },
    used: function () { return cur.placed.reduce(function (s, p) { return s + MT.STUFF[cur.stuff[p.i]].slots; }, 0); },
    fits: function (x, y, w, h) {
      if (x < 0 || y < 0 || x + w > cur.cols || y + h > cur.rows) return false;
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
      ctx.panel({ title: "Pack the " + nm + ": " + this.used() + " of " + v.slots + " slots",
        text: pile.length ? "Drag your things into the back, or tap one here. Whatever doesn't fit stays on the curb." : "Everything's in. Somehow.",
        items: pile.map(function (i) {
          var s = MT.STUFF[c.stuff[i]];
          return { label: s.name, chips: [[s.slots + " slot" + (s.slots > 1 ? "s" : ""), ""], [s.kind, s.kind === "sentimental" ? "good" : ""]], onPick: function () { PACK.hold(i); } };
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
      var c = cur, areaW = 1100, areaH = 780;
      var s = Math.floor(Math.min(areaW / c.cols, areaH / c.rows, 230));
      var gw = s * c.cols, gh = s * c.rows;
      return { s: s, x: 70 + (areaW - gw) / 2, y: 210 + (areaH - gh) / 2, w: gw, h: gh, px: 1270, py: 250, pw: 600, ps: Math.max(72, Math.min(124, Math.floor(s * 0.62))) };
    },
    pileRects: function (g) {
      var out = [], x = g.px, y = g.py, rowH = 0;
      this.pile().forEach(function (i) {
        var sh = PACK.shape(i, false), w = sh[0] * g.ps, hh = sh[1] * g.ps;
        if (x + w > g.px + g.pw) { x = g.px; y += rowH + 18; rowH = 0; }
        out.push({ i: i, x: x, y: y, w: w, h: hh }); x += w + 18; rowH = Math.max(rowH, hh);
      });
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
      // The driveway: lawn above, concrete below, the curb pile on the right.
      cx.fillStyle = "#8FA36A"; cx.fillRect(0, 0, W, Hh);
      cx.fillStyle = "#B9B4A6"; cx.fillRect(0, 160, W, Hh - 160);
      cx.fillStyle = "#A39E90"; for (var k = 0; k < W; k += 240) cx.fillRect(k, 160, 6, Hh - 160);
      // The vehicle itself, small, so it's clear whose back this is.
      var key = "car-" + (c.vehicle === "pods" ? "truck" : c.vehicle), ca = (MT.ART || {})[key];
      if (ca && c.vehicle !== "pods") { var cwid = 300; H.drawImg(key, 70, 20, cwid, cwid * ca.h / ca.w); }
      H.label("The back of the " + MT.VEHICLES[c.vehicle].name.replace("Your ", "").toLowerCase(), c.vehicle === "pods" ? 80 : 400, 90, 42, "#1E2328", "left", 800);
      // The cargo space: painted frame, dark floor, dashed cells.
      var fr = 26;
      cx.fillStyle = "#000"; cx.fillRect(g.x - fr + 10, g.y - fr + 10, g.w + fr * 2, g.h + fr * 2);
      cx.fillStyle = PAINT[c.vehicle] || "#9DB59A"; cx.fillRect(g.x - fr, g.y - fr, g.w + fr * 2, g.h + fr * 2);
      cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(g.x - fr, g.y - fr, g.w + fr * 2, g.h + fr * 2);
      cx.fillStyle = "#3D352E"; cx.fillRect(g.x, g.y, g.w, g.h);
      cx.strokeStyle = "rgba(255,255,255,.22)"; cx.lineWidth = 2; cx.setLineDash([10, 10]);
      for (var gx = 1; gx < c.cols; gx++) { cx.beginPath(); cx.moveTo(g.x + gx * g.s, g.y); cx.lineTo(g.x + gx * g.s, g.y + g.h); cx.stroke(); }
      for (var gy = 1; gy < c.rows; gy++) { cx.beginPath(); cx.moveTo(g.x, g.y + gy * g.s); cx.lineTo(g.x + g.w, g.y + gy * g.s); cx.stroke(); }
      cx.setLineDash([]);
      c.placed.forEach(function (p) { PACK.block(cx, p.i, g.x + p.x * g.s + 5, g.y + p.y * g.s + 5, p.w * g.s - 10, p.h * g.s - 10, p.turned); });
      // The curb.
      H.label("On the curb", g.px, g.py - 50, 34, "#1E2328", "left", 800);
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

  var GAMES = { park: PARK, couch: COUCH, bill: BILL, load: LOAD, pack: PACK, yard: YARD };
  MT.mini = {
    start: function (kind, c, done) {
      ctx = c; finish = done; t = 0;
      before = MT.stage.scene;
      document.body.classList.add("side");  // puzzles get the panel beside them, not over them
      MT.stage.set({ type: "mini", focus: 0.5 });
      if (kind === "bill" && !c.run.friends.length) { end({ fx: {}, text: "You ate alone and paid for yourself. Simple. Bleak. Simple." }); return; }
      GAMES[kind].start();
    },
    stop: function () { cur = null; },
    active: function () { return !!cur; },
    update: function (dt, input) { t += dt; if (cur) GAMES[cur.kind].update(input, dt); },
    pointer: function (type, e) { if (!cur || !GAMES[cur.kind].pointer) return; GAMES[cur.kind].pointer(type, MT.stage.toScene(e.clientX, e.clientY)); },
    draw: function (cx, W, Hh, tt) { if (cur) GAMES[cur.kind].draw(cx, W, Hh, tt); }
  };
})();
