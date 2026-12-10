/* Millennial Trail: the four v1 mini-games. Untimed, skippable, and a bad result only costs a little.
 *  park:  slide the parked cars so the rental truck can back into the driveway (a sliding-block puzzle)
 *  couch: get the couch up the stairwell; each bump is a dent off the deposit
 *  bill:  split the bill; one friend only had a side salad
 *  load:  the load shifts; save two things, no timer
 * Each one draws on the stage (scene type "mini") and uses the panel for words and buttons. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});
  var cur = null, ctx = null, finish = null, t = 0;
  var H = MT.stage.helpers;

  function end(res) { var f = finish; cur = null; MT.stage.set({ type: "title", full: true }); if (f) f(res); }
  function skipBtn(label, res) { return { label: label, onClick: function () { end(res); } }; }
  function arrows(fn) {
    return [
      { label: "←", onClick: function () { fn(-1, 0); } }, { label: "↑", onClick: function () { fn(0, -1); } },
      { label: "↓", onClick: function () { fn(0, 1); } }, { label: "→", onClick: function () { fn(1, 0); } }
    ];
  }

  // ---------- Park the truck: a 6x6 sliding-block lot ----------
  var PARK = {
    start: function () {
      var g = gen();
      cur = { kind: "park", blocks: g.blocks, best: g.best, moves: 0, sel: 0, drag: null };
      this.panel();
    },
    panel: function () {
      var c = cur;
      ctx.panel({ title: "Park the truck", text: "Slide the cars so the truck (yellow) can back out the right side into the driveway. Best: " + c.best + " moves. Moves so far: " + c.moves + ".",
        actions: [{ label: "Next car", onClick: function () { c.sel = (c.sel + 1) % c.blocks.length; } }].concat(arrows(function (dx, dy) { PARK.nudge(dx, dy); }))
          .concat([skipBtn("Get a neighbor to do it", { fx: { money: -40 }, text: "A neighbor named Lou parked it in one move. He accepted $40 and your eternal respect." })]) });
      ctx.input.menu(null);
    },
    nudge: function (dx, dy) {
      var c = cur, b = c.blocks[c.sel];
      if (b.h && dy || !b.h && dx) return;
      if (free(c.blocks, b, dx, dy)) { b.x += dx; b.y += dy; c.moves++; ctx.sfx.tick(); this.check(); this.panel(); }
      else ctx.sfx.thump();
    },
    check: function () {
      var tr = cur.blocks[0];
      if (tr.x + tr.len >= 6) {
        var good = cur.moves <= cur.best + 4;
        ctx.sfx.good();
        setTimeout(function () { end({ fx: good ? { sanity: 6 } : { sanity: 2 }, text: good ? "Parked like a pro, in " + cur_moves + " moves. The whole street saw." : "Parked, eventually, in " + cur_moves + " moves. Nobody saw. Probably." }); }, 400);
        var cur_moves = cur.moves;
      }
    },
    update: function (input) {
      var c = cur;
      if (input.pressed("confirm")) c.sel = (c.sel + 1) % c.blocks.length;
      var m = input.pressed.bind(input);
      if (m("left")) this.nudge(-1, 0); if (m("right")) this.nudge(1, 0); if (m("up")) this.nudge(0, -1); if (m("down")) this.nudge(0, 1);
    },
    geo: function (W, Hh) { var s = 130; return { s: s, x: W / 2 - 3 * s, y: Hh / 2 - 3 * s + 20 }; },
    draw: function (cx, W, Hh) {
      var g = this.geo(W, Hh), c = cur;
      cx.fillStyle = "#5E6B4A"; cx.fillRect(0, 0, W, Hh);
      cx.fillStyle = "#6E6E6E"; cx.fillRect(g.x, g.y, g.s * 6, g.s * 6);
      cx.fillStyle = "#C9B48A"; cx.fillRect(g.x + g.s * 6, g.y + g.s * 2, g.s * 2, g.s);
      H.label("DRIVEWAY →", g.x + g.s * 7, g.y + g.s * 2.5, 30, "#1E2328");
      cx.strokeStyle = "rgba(255,255,255,.25)"; cx.lineWidth = 2;
      for (var i = 0; i <= 6; i++) { cx.beginPath(); cx.moveTo(g.x + i * g.s, g.y); cx.lineTo(g.x + i * g.s, g.y + 6 * g.s); cx.stroke(); cx.beginPath(); cx.moveTo(g.x, g.y + i * g.s); cx.lineTo(g.x + 6 * g.s, g.y + i * g.s); cx.stroke(); }
      var cols = ["#E8E2D2", "#C2563A", "#3B5C8C", "#6B8E3A", "#8A4FA0", "#D98E2B", "#4C5966", "#B3474F", "#2F7F7A"];
      c.blocks.forEach(function (b, n) {
        var x = g.x + b.x * g.s + 8, y = g.y + b.y * g.s + 8, w = (b.h ? b.len : 1) * g.s - 16, h = (b.h ? 1 : b.len) * g.s - 16;
        cx.fillStyle = "#000"; cx.fillRect(x + 6, y + 6, w, h);
        cx.fillStyle = n === 0 ? "#FFC845" : cols[n % cols.length]; cx.fillRect(x, y, w, h);
        cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(x, y, w, h);
        if (n === 0) H.label("TRUCK", x + w / 2, y + h / 2, 36, "#1E2328", "center", 800);
        if (n === c.sel) H.selBox({ x: x, y: y, w: w, h: h });
      });
    },
    pointer: function (type, p) {
      var g = this.geo(MT.stage.W, MT.stage.H), c = cur;
      var gx = Math.floor((p.x - g.x) / g.s), gy = Math.floor((p.y - g.y) / g.s);
      if (type === "down") {
        c.blocks.forEach(function (b, n) { if (gx >= b.x && gy >= b.y && gx < b.x + (b.h ? b.len : 1) && gy < b.y + (b.h ? 1 : b.len)) { c.sel = n; c.drag = { x: p.x, y: p.y }; } });
      } else if (type === "move" && c.drag) {
        var b = c.blocks[c.sel], d = b.h ? p.x - c.drag.x : p.y - c.drag.y;
        if (Math.abs(d) > g.s * 0.6) {
          var s = d > 0 ? 1 : -1;
          if (b.h) { this.nudge(s, 0); c.drag.x += s * g.s; } else { this.nudge(0, s); c.drag.y += s * g.s; }
        }
      } else if (type === "up") c.drag = null;
    }
  };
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
    var start = bs.map(function (b) { return Object.assign({}, b); }), seen = {}, q = [[start, 0]];
    seen[key(start)] = 1;
    while (q.length) {
      var it = q.shift(), s = it[0];
      if (s[0].x + s[0].len >= 6) return it[1];
      if (it[1] > 30 || q.length > 40000) break;
      for (var n = 0; n < s.length; n++) {
        [-1, 1].forEach(function (d) {
          var b = s[n], dx = b.h ? d : 0, dy = b.h ? 0 : d;
          if (!free(s, b, dx, dy)) return;
          var ns = s.map(function (o) { return Object.assign({}, o); }); ns[n].x += dx; ns[n].y += dy;
          var k = key(ns); if (seen[k]) return; seen[k] = 1; q.push([ns, it[1] + 1]);
        });
      }
    }
    return -1;
  }
  function gen() {
    for (var tries = 0; tries < 60; tries++) {
      var bs = [{ x: 0, y: 2, len: 2, h: true }];
      for (var k = 0; k < 40 && bs.length < 9; k++) {
        var h = ctx.rnd() < 0.5, len = ctx.rnd() < 0.7 ? 2 : 3;
        var b = { x: Math.floor(ctx.rnd() * (h ? 7 - len : 6)), y: Math.floor(ctx.rnd() * (h ? 6 : 7 - len)), len: len, h: h };
        if (h && b.y === 2) continue;
        if (free(bs, b, 0, 0)) bs.push(b);
      }
      var best = solve(bs);
      if (best >= 5 && best <= 14) return { blocks: bs, best: best };
    }
    return { blocks: [{ x: 0, y: 2, len: 2, h: true }, { x: 3, y: 1, len: 3, h: false }, { x: 4, y: 3, len: 2, h: true }, { x: 2, y: 0, len: 3, h: true }], best: solve([{ x: 0, y: 2, len: 2, h: true }, { x: 3, y: 1, len: 3, h: false }, { x: 4, y: 3, len: 2, h: true }, { x: 2, y: 0, len: 3, h: true }]) };
  }

  // ---------- The stairwell couch ----------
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
      cur = { kind: "couch", x: 1, y: 7, v: false, dents: 0, shake: 0 };
      this.panel();
    },
    panel: function () {
      ctx.panel({ title: "The stairwell couch", text: "Get the couch to the top landing. Turn it to fit the narrow stairs. Every bump is a dent off your deposit. Dents: " + cur.dents + ".",
        actions: arrows(function (dx, dy) { COUCH.move(dx, dy); }).concat([{ label: "Turn", go: true, onClick: function () { COUCH.turn(); } },
          skipBtn("Leave it on the curb", { fx: { lose: "couch", sanity: -3 }, text: "The couch lives on the curb now. Someone took it within the hour. It's happier there." })]) });
      ctx.input.menu(null);
    },
    cells: function (x, y, v) { return v ? [[x, y], [x, y + 1]] : [[x, y], [x + 1, y]]; },
    ok: function (x, y, v) { return this.cells(x, y, v).every(function (p) { return STAIRS[p[1]] && STAIRS[p[1]][p[0]] && STAIRS[p[1]][p[0]] !== "#"; }); },
    bump: function () { cur.dents++; cur.shake = 0.3; ctx.sfx.thump(); this.panel(); },
    move: function (dx, dy) {
      var c = cur;
      if (this.ok(c.x + dx, c.y + dy, c.v)) { c.x += dx; c.y += dy; ctx.sfx.tick(); this.check(); } else this.bump();
    },
    turn: function () {
      var c = cur;
      // turning needs a clear 2x2 square
      var sq = [[c.x, c.y], [c.x + 1, c.y], [c.x, c.y + 1], [c.x + 1, c.y + 1]];
      var clear = sq.every(function (p) { return STAIRS[p[1]] && STAIRS[p[1]][p[0]] && STAIRS[p[1]][p[0]] !== "#"; });
      if (!clear && c.v) { sq = [[c.x - 1, c.y], [c.x, c.y], [c.x - 1, c.y + 1], [c.x, c.y + 1]]; clear = sq.every(function (p) { return STAIRS[p[1]][p[0]] !== "#"; }); if (clear) c.x -= 1; }
      if (clear) { c.v = !c.v; ctx.sfx.tick(); this.check(); } else this.bump();
    },
    check: function () {
      var c = cur;
      if (!c.v && c.y === 1 && c.x === 1) {
        var d = c.dents; ctx.sfx.good();
        setTimeout(function () { end({ fx: { money: -15 * d, sanity: d <= 2 ? 6 : 1 }, text: d ? "The couch made it. So did " + d + " dents. That's $" + 15 * d + " off the deposit." : "Not a scratch. The landlord will never know how good you are." }); }, 400);
      }
    },
    update: function (input) {
      var m = input.pressed.bind(input);
      if (m("left")) this.move(-1, 0); if (m("right")) this.move(1, 0); if (m("up")) this.move(0, -1); if (m("down")) this.move(0, 1);
      if (m("confirm")) this.turn();
    },
    draw: function (cx, W, Hh, tt) {
      var s = 108, ox = W / 2 - 4 * s, oy = Hh / 2 - 4.5 * s;
      if (cur.shake > 0 && !MT.reducedMotion()) { ox += Math.sin(tt * 80) * 10; }
      cx.fillStyle = "#3A2E26"; cx.fillRect(0, 0, W, Hh);
      STAIRS.forEach(function (row, y) {
        for (var x = 0; x < row.length; x++) {
          if (row[x] === "#") { cx.fillStyle = "#B9A27A"; cx.fillRect(ox + x * s, oy + y * s, s, s); cx.fillStyle = "rgba(0,0,0,.1)"; cx.fillRect(ox + x * s, oy + y * s + s - 8, s, 8); }
          else { cx.fillStyle = y % 2 ? "#D9C29A" : "#CDB48A"; cx.fillRect(ox + x * s, oy + y * s, s, s); }
          if (row[x] === "G") { cx.fillStyle = "rgba(34,170,58,.35)"; cx.fillRect(ox + x * s, oy + y * s, s, s); }
        }
      });
      H.label("Your new door", ox + 2 * s, oy + 0.5 * s, 34, "#FAF7F0", "center", 800);
      var c = cur, w = (c.v ? 1 : 2) * s - 12, h = (c.v ? 2 : 1) * s - 12, x = ox + c.x * s + 6, y = oy + c.y * s + 6;
      var ci = MT.stage.img("item-couch");
      cx.fillStyle = "#000"; cx.fillRect(x + 6, y + 6, w, h);
      if (ci && !c.v) cx.drawImage(ci, x, y, w, h);
      else { cx.fillStyle = "#7A4A6A"; cx.fillRect(x, y, w, h); cx.fillStyle = "#94607F"; cx.fillRect(x + 8, y + 8, w - 16, h * 0.45); }
      cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(x, y, w, h);
      cur.shake = Math.max(0, cur.shake - 1 / 60);
    }
  };

  // ---------- Split the bill ----------
  var BILL = {
    start: function () {
      var r = ctx.run, f1 = r.friends[0], f2 = r.friends[1] || r.friends[0];
      cur = { kind: "bill", people: [r.you.name, f1.name, f2.name], dishes: [
        { n: "Side salad", p: 9, right: 1 }, { n: "Steak", p: 34, right: 2 }, { n: "Three cocktails", p: 36, right: 2 },
        { n: "Pasta", p: 19, right: 0 }, { n: "Fries", p: 8, right: 3 }, { n: "Shared dessert", p: 12, right: 3 }
      ].map(function (d) { d.who = 3; return d; }) };
      this.panel();
    },
    panel: function (focus) {
      var c = cur, names = c.people.concat(["Everyone"]);
      ctx.panel({ title: "Split the bill",
        text: c.people[1] + " only had the side salad. " + c.people[2] + " had the steak and “one” cocktail. You had the pasta. Everyone picked at the fries and dessert. Tap a dish to change who pays.",
        items: c.dishes.map(function (d, i) {
          return { label: d.n + " · $" + d.p, chips: [[names[d.who], d.who === 3 ? "" : "good"]], onPick: function () { d.who = (d.who + 1) % 4; BILL.panel(i); } };
        }),
        actions: [{ label: "Pay up", go: true, onClick: function () { BILL.done(); } }] });
      if (focus != null) { var b = document.querySelectorAll("#pitems .opt")[focus]; if (b) b.focus({ preventScroll: true }); }
    },
    done: function () {
      var wrong = cur.dishes.filter(function (d) { return d.who !== d.right; }).length;
      var mine = cur.dishes.reduce(function (s, d) { return s + (d.who === 0 ? d.p : d.who === 3 ? d.p / 3 : 0); }, 0);
      end({ fx: { money: -Math.round(mine), sanity: wrong ? -2 * wrong : 6 },
        text: wrong ? "Close. " + cur.people[1] + " squints at the receipt. You paid $" + Math.round(mine) + ". The group chat will discuss this." : "Perfect split. You paid $" + Math.round(mine) + ". " + cur.people[1] + " looked at you like you'd saved their life." });
    },
    update: function () {},
    draw: function (cx, W, Hh) {
      cx.fillStyle = "#3A2E26"; cx.fillRect(0, 0, W, Hh);
      cx.fillStyle = "#8A5A3A"; cx.beginPath(); cx.ellipse(W / 2, Hh * 0.58, 720, 300, 0, 0, 7); cx.fill();
      cx.strokeStyle = "#000"; cx.lineWidth = 5; cx.stroke();
      var names = cur.people.concat(["Everyone"]);
      cur.dishes.forEach(function (d, i) {
        var a = i / cur.dishes.length * Math.PI * 2, x = W / 2 + Math.cos(a) * 470, y = Hh * 0.58 + Math.sin(a) * 180;
        cx.fillStyle = "#FAF7F0"; cx.beginPath(); cx.ellipse(x, y, 110, 60, 0, 0, 7); cx.fill(); cx.stroke();
        H.label(d.n, x, y - 10, 26, "#1E2328", "center", 700);
        H.label(names[d.who], x, y + 22, 22, d.who === 3 ? "#4C5966" : "#1D6831", "center", 700);
      });
      H.tag("THE CHECK", W / 2, Hh * 0.58, 40, "#FFC845");
    }
  };

  // ---------- The load shifts ----------
  var LOAD = {
    start: function () {
      var r = ctx.run, opts = r.stuff.slice().sort(function () { return ctx.rnd() - 0.5; }).slice(0, 4);
      if (opts.length < 2) { end({ fx: { sanity: -1 }, text: "Something rolled around back there. It was a single orange. It's fine." }); return; }
      cur = { kind: "load", opts: opts, saved: [] };
      this.panel();
    },
    panel: function () {
      var c = cur, need = Math.min(2, c.opts.length - 1);
      ctx.panel({ title: "The load shifts", text: "You open the back. Everything is leaning. You can steady " + need + " things. Take your time; it's a very slow avalanche.",
        items: c.opts.map(function (id) {
          return { label: MT.STUFF[id].name, on: c.saved.indexOf(id) >= 0, chips: [[MT.STUFF[id].kind, ""]], onPick: function () {
            var k = c.saved.indexOf(id); if (k >= 0) c.saved.splice(k, 1); else if (c.saved.length < need) c.saved.push(id); LOAD.panel();
          } };
        }),
        actions: [{ label: "Let the rest fall", go: true, disabled: c.saved.length < need, onClick: function () { LOAD.done(); } }] });
    },
    done: function () {
      var r = ctx.run, broke = [];
      cur.opts.forEach(function (id) { if (cur.saved.indexOf(id) < 0 && ctx.rnd() < 0.6) { broke.push(MT.STUFF[id].name); r.stuff.splice(r.stuff.indexOf(id), 1); } });
      end({ fx: { sanity: broke.length ? -3 : 4 }, text: broke.length ? "Casualties: " + broke.join(", ") + ". A moment of silence at the next rest stop." : "Everything survived. You re-stacked it like a game of very sad blocks." });
    },
    update: function () {},
    draw: function (cx, W, Hh, tt) {
      cx.fillStyle = "#2B2420"; cx.fillRect(0, 0, W, Hh);
      cx.fillStyle = "#D8D2C2"; cx.fillRect(160, 120, W - 320, Hh - 200);
      cx.strokeStyle = "#000"; cx.lineWidth = 6; cx.strokeRect(160, 120, W - 320, Hh - 200);
      cur.opts.forEach(function (id, i) {
        var saved = cur.saved.indexOf(id) >= 0;
        var lean = saved ? 0 : (0.12 + 0.03 * Math.sin(tt * 2 + i)) * (i % 2 ? 1 : -1);
        cx.save(); cx.translate(420 + i * 360, Hh - 120); cx.rotate(MT.reducedMotion() ? lean * 0.5 : lean);
        H.item(id, 0, 0, 300);
        if (saved) H.tag("steady", 0, -330, 30, "#CFF1D5");
        cx.restore();
      });
    }
  };

  var GAMES = { park: PARK, couch: COUCH, bill: BILL, load: LOAD };
  MT.mini = {
    start: function (kind, c, done) {
      ctx = c; finish = done; t = 0;
      MT.stage.set({ type: "mini", focus: 0.5 });
      if (kind === "bill" && !c.run.friends.length) { end({ fx: {}, text: "You ate alone and paid for yourself. Simple. Bleak. Simple." }); return; }
      GAMES[kind].start();
    },
    stop: function () { cur = null; },
    active: function () { return !!cur; },
    update: function (dt, input) { t += dt; if (cur) GAMES[cur.kind].update(input); },
    pointer: function (type, e) { if (!cur || !GAMES[cur.kind].pointer) return; GAMES[cur.kind].pointer(type, MT.stage.toScene(e.clientX, e.clientY)); },
    draw: function (cx, W, Hh, tt) { if (cur) GAMES[cur.kind].draw(cx, W, Hh, tt); }
  };
})();
