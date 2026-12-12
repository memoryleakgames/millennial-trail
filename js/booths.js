/* Millennial Trail: the city booth games for the other eleven cities (agreed table on the branch whiteboard, Dec 10).
 * Darts, bowling and the shooting gallery live in mini.js; these plug into it through MT.mini.kit.
 * Like the others: short, skippable, a little sanity or money as the prize, never part of the story.
 * Each one plays with a mouse or finger (drag and let go, or tap), with arrows plus confirm, or a controller.
 *   claw     Hometown          the claw machine at the dead mall
 *   trivia   Collegeville      trivia night; your friends are the team
 *   shot     Twangville        salt, shot, lime on a slow beat
 *   lawn     Sunsprawl         mow the stripes
 *   lanyard  Capitol Flats     untangle the lanyards
 *   storm    Saltair           board up the windows before the storm
 *   icefish  Lakeshore         ice fishing
 *   ski      Pinepeak          ski the slalom
 *   latte    Drizzleton        latte art
 *   bingo    Startup Bay       buzzword bingo at pitch night
 *   corn     Nowhere Junction  cornhole at the gas station */
(function () {
  "use strict";
  var MT = window.MT, K = MT.mini.kit, H = MT.stage.helpers;
  var end = K.end, skipBtn = K.skipBtn, cover = K.cover, sprite = K.sprite, money = K.money;
  function ctx() { return K.ctx(); }
  function cur() { return K.cur(); }
  function now() { return K.t(); }
  function rnd() { var c = ctx(); return c && c.rnd ? c.rnd() : Math.random(); }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function slow() { return MT.reducedMotion() ? 0.65 : 1; }
  function panel(o) { ctx().panel(o); ctx().input.menu(null); }
  function sfx(k) { var s = ctx().sfx; if (s && s[k]) s[k](); }
  function friends() { return (ctx().run.friends || []).slice(0, 2); }
  function youName() { var y = ctx().run.you; return y ? y.name : "You"; }

  // ---------- Hometown: the claw machine at the dead mall ----------
  // Slide the claw, drop it, hope. Three tries for a quarter each (the mall doesn't charge; the mall forgot).
  var PRIZES = { plush: { name: "a plush bear from 1998", pts: 1 }, alien: { name: "a little green alien", pts: 1 }, duck: { name: "a duck in sunglasses", pts: 1 }, retainer: { name: "your own retainer, lost in 1999", pts: 2 } };
  var CLAW = {
    TOP: 250, FLOOR: 930, CHUTE: 1500,
    start: function () {
      var kinds = shuffle(["plush", "alien", "duck", "plush", "alien", "retainer", "duck"]).slice(0, 6);
      var xs = shuffle([260, 430, 600, 770, 940, 1110, 1280]);
      K.begin({ kind: "claw", x: 900, y: this.TOP, phase: "aim", tries: 3, prizes: kinds.map(function (k, i) { return { kind: k, x: xs[i], y: CLAW.FLOOR, held: false, won: false }; }), got: [], hold: null, say: null });
      this.panel();
    },
    panel: function () {
      var c = cur();
      panel({ title: "The claw machine", text: c.phase !== "aim" ? "The claw considers its options…" :
        "Slide the claw over a prize (drag, or the arrows), then drop it. Tries left: " + c.tries + ". The retainer in there is yours. You'd know it anywhere.",
        actions: [{ label: "Drop the claw", go: true, disabled: c.phase !== "aim" || !c.tries, onClick: function () { CLAW.drop(); } },
          skipBtn("Walk on by", { fx: {}, text: "You walk past the fountain that used to have coins in it. Now it has one sad penny. Yours, from 1997." })] });
    },
    drop: function () { var c = cur(); if (c.phase !== "aim" || !c.tries) return; c.tries--; c.phase = "down"; sfx("tick"); this.panel(); },
    update: function (input, dt) {
      var c = cur(), self = this;
      if (c.phase === "aim") {
        var m = input.move ? input.move() : { x: 0 }; c.x = clamp(c.x + m.x * 520 * dt, 160, 1420);
        if (input.pressed("confirm")) this.drop();
        return;
      }
      var sp = 520 * slow() * dt;
      if (c.phase === "down") {
        var under = c.prizes.filter(function (p) { return !p.won && Math.abs(p.x - c.x) < 90; });
        var stop = under.length ? this.FLOOR - 110 : this.FLOOR - 40;
        c.y += sp; if (c.y >= stop) { c.y = stop; this.grab(); c.phase = "up"; }
      } else if (c.phase === "up") {
        c.y -= sp; if (c.hold && rnd() < c.hold.slip * dt) { this.lose(); }
        if (c.y <= this.TOP) { c.y = this.TOP; c.phase = c.hold ? "carry" : "back"; }
      } else if (c.phase === "carry") {
        c.x += sp; if (c.hold && rnd() < c.hold.slip * dt * 0.6) this.lose();
        if (c.x >= this.CHUTE) { c.x = this.CHUTE; if (c.hold) { c.hold.won = true; c.hold.fall = 0; c.got.push(c.hold.kind); c.say = { text: "Got " + PRIZES[c.hold.kind].name + "!", t: 2 }; sfx("good"); c.hold = null; } c.phase = "back"; }
      } else if (c.phase === "back") {
        c.x -= sp * 0.8; if (c.x <= 900 || !c.got.length) { c.x = Math.min(c.x, 900); c.phase = "aim"; if (!c.tries) return this.finish(); this.panel(); }
      }
      if (c.hold) { c.hold.x = c.x; c.hold.y = c.y + 120; }
      c.prizes.forEach(function (p) { if (!p.held && !p.won && p.y < self.FLOOR) p.y = Math.min(self.FLOOR, p.y + 900 * dt); });
      // A won prize lets go over the chute and drops down it.
      c.prizes.forEach(function (p) { if (p.won && p.fall != null && p.fall < 1) { p.fall = p.y > 1060 ? 1 : p.fall + dt * 0.5; p.vy = (p.vy || 0) + 2600 * dt; p.y += p.vy * dt; } });
      if (c.say) c.say.t -= dt;
    },
    grab: function () {
      var c = cur(), best = null, bd = 1e9;
      c.prizes.forEach(function (p) { var d = Math.abs(p.x - c.x); if (!p.won && d < 90 && d < bd) { bd = d; best = p; } });
      if (!best) { c.say = { text: "The claw grabs a fistful of air.", t: 2 }; sfx("thump"); return; }
      var grip = 1 - bd / 90;   // dead center is a sure grab; the edge almost never holds
      if (rnd() < 0.25 + grip * 0.7) { best.held = true; best.slip = 0.25 * (1 - grip); c.hold = best; sfx("box"); }
      else { best.x += (best.x < c.x ? -30 : 30); c.say = { text: "It nudges the prize and lets go. Classic claw.", t: 2 }; sfx("thump"); }
    },
    lose: function () { var c = cur(); c.hold.held = false; c.hold.x += (rnd() - 0.5) * 80; c.hold = null; c.say = { text: "It slipped. The claw is weak. The claw has always been weak.", t: 2.2 }; sfx("thump"); },
    finish: function () {
      var c = cur(), pts = c.got.reduce(function (a, k) { return a + PRIZES[k].pts; }, 0), retainer = c.got.indexOf("retainer") >= 0;
      end({ fx: pts >= 2 ? { sanity: 8 } : pts ? { sanity: 5 } : { sanity: 1 },
        text: retainer ? "You won your own retainer back. It doesn't fit. It never fit. You keep it anyway." :
          pts >= 2 ? "Two prizes! A kid watching you says 'whoa.' It's the nicest thing anyone's said to you all year." :
          pts ? "You won " + PRIZES[c.got[0]].name + ". It smells like the food court. It's perfect." :
          "Three tries, zero prizes. The claw machine is the most honest thing left in this mall." });
    },
    draw: function (cx, W, Hh) {
      var c = cur();
      cover(cx, "mini-claw", W, Hh);
      c.prizes.forEach(function (p) {
        if (!p.won) return sprite(cx, "sprite-" + p.kind, p.x, p.y - 70, 170, 170);
        if (p.fall != null && p.fall < 1) { cx.save(); cx.globalAlpha = Math.max(0, Math.min(1, (1060 - p.y) / 120)); var k = 1 - Math.max(0, p.y - 900) / 600; sprite(cx, "sprite-" + p.kind, p.x, p.y - 70, 170 * k, 170 * k); cx.restore(); }
      });
      cx.strokeStyle = "#555"; cx.lineWidth = 6; cx.beginPath(); cx.moveTo(c.x, 130); cx.lineTo(c.x, c.y - 150); cx.stroke();
      sprite(cx, "sprite-claw", c.x, c.y, 320, 320);
      if (c.phase === "aim") { cx.setLineDash([14, 14]); cx.strokeStyle = "rgba(255,200,69,.8)"; cx.lineWidth = 5; cx.beginPath(); cx.moveTo(c.x, c.y + 100); cx.lineTo(c.x, this.FLOOR - 60); cx.stroke(); cx.setLineDash([]); }
      if (c.say && c.say.t > 0) H.tag(c.say.text, 960, 560, 34, "#FAF7F0");
      H.score("Tries left: " + c.tries + "   Prizes: " + c.got.length, 960, 60, 34, "#FFC845");
    },
    pointer: function (type, p) {
      var c = cur(); if (c.phase !== "aim") return;
      if (type === "down") { c.drag = true; c.x = clamp(p.x, 160, 1420); }
      else if (type === "move" && c.drag) c.x = clamp(p.x, 160, 1420);
      else if (type === "up" && c.drag) { c.drag = false; this.drop(); }
    }
  };

  // ---------- Collegeville: trivia night ----------
  // Five questions about the 90s. Each friend is great at one category; ask the right one, or answer it yourself.
  var CATS = { never: "TV", van: "Music", broke: "Snacks", plans: "Tech" };
  var QUIZ = [
    ["Music", "What did you need a pencil for in 1996?", "Winding a cassette back in", "Homework", "Signing a record deal"],
    ["Music", "What did a boy band wear on the album cover?", "Matching white outfits", "Business casual", "Hiking gear"],
    ["Music", "How long did one song take to download on dial-up?", "About an hour", "About a second", "Songs couldn't be downloaded"],
    ["TV", "What did Saturday morning mean in 1995?", "Cartoons until noon", "Brunch reservations", "A spin class"],
    ["TV", "The picture went fuzzy. What was the fix?", "Smack the side of the TV", "Restart the router", "Update the app"],
    ["TV", "How did you record a show while you were out?", "Set the VCR and pray", "Pause live TV", "Ask a smart speaker"],
    ["Tech", "What sound meant you were getting online?", "A screech, a beep and a hiss", "A gentle chime", "Total silence"],
    ["Tech", "Where did you save your book report?", "A floppy disk", "The cloud", "A group chat"],
    ["Tech", "How did you tell everyone you'd stepped away?", "An away message with song lyrics", "A read receipt", "A story post"],
    ["Snacks", "Those lunchbox kits let you build a tiny what?", "Cracker pizza", "Salad bowl", "Sushi roll"],
    ["Snacks", "What color was the 'clear soda' craze?", "Clear", "Blue", "Beige"],
    ["Snacks", "Fruit snacks came shaped like what?", "Cartoon characters", "Kale leaves", "Tax forms"]
  ];
  var TRIVIA = {
    start: function () {
      K.begin({ kind: "trivia", qs: shuffle(QUIZ).slice(0, 5), i: 0, right: 0, last: null });
      this.panel();
    },
    who: function () {
      var fr = friends().map(function (f) { return { name: f.name, look: f.look, cat: CATS[f.quirk] || "TV" }; });
      return fr;
    },
    panel: function () {
      var c = cur(), q = c.qs[c.i];
      if (!q) return this.done();
      var head = (c.last ? c.last + " " : "") + "Question " + (c.i + 1) + " of 5 · " + q[0] + ": " + q[1];
      var items = this.who().map(function (f) {
        return { label: "Ask " + f.name, sub: "Knows " + f.cat + (f.cat === q[0] ? " (that's this one!)" : ""), chips: [[f.cat, f.cat === q[0] ? "good" : ""]], onPick: function () { TRIVIA.ask(f); } };
      });
      items.push({ label: "Answer it yourself", sub: "How hard can it be", onPick: function () { TRIVIA.self(); } });
      panel({ title: "Trivia night · score " + c.right, text: head, items: items, actions: [skipBtn("Just here for the fries", { fx: { sanity: 1 }, text: "You eat the fries and heckle the other teams. Team spirit." })] });
    },
    ask: function (f) {
      var c = cur(), q = c.qs[c.i], ok = f.cat === q[0] || rnd() < 0.3;
      this.result(ok, ok ? f.name + " gets it: \"" + q[2] + ".\"" : f.name + " says \"" + q[pick([3, 4])] + "\" with total confidence. It's \"" + q[2] + ".\"");
    },
    self: function () {
      var c = cur(), q = c.qs[c.i], opts = shuffle([2, 3, 4]);
      panel({ title: "Trivia night · score " + c.right, text: q[0] + ": " + q[1],
        items: opts.map(function (k) { return { label: q[k], onPick: function () { TRIVIA.result(k === 2, k === 2 ? "You get it. The team chants your name, badly." : "Nope: it's \"" + q[2] + ".\""); } }; }) });
    },
    result: function (ok, say) { var c = cur(); if (ok) { c.right++; sfx("good"); } else sfx("thump"); c.last = say; c.flash = { ok: ok, t: 1.2 }; c.i++; this.panel(); },
    update: function (input, dt) { var c = cur(); if (c.flash) c.flash.t -= dt; },
    done: function () {
      var n = cur().right;
      end({ fx: n >= 5 ? { sanity: 8, money: 50 } : n >= 3 ? { sanity: 6 } : { sanity: 2 },
        text: n >= 5 ? "Five for five. You win the $50 bar tab and a trophy shaped like a brain. The bartender spells your team name wrong on the board." :
          n >= 3 ? n + " out of 5. Third place, which wins a coupon for half off mozzarella sticks." :
          n + " out of 5. Last place. Your team name, 'Quiz in My Pants,' was still the best one." });
    },
    draw: function (cx, W, Hh) {
      var c = cur(), self = this;
      cover(cx, "mini-trivia", W, Hh);
      var fr = this.who(), xs = [700, 1220];
      fr.forEach(function (f, i) { H.puppet(f.look, xs[i], 1030, 460); });
      var q = c.qs[Math.min(c.i, c.qs.length - 1)];
      // The question goes up on the chalkboard.
      if (q) {
        cx.save(); cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "rgba(250,247,240,.92)";
        cx.font = '34px "Caveat Brush", Rubik, cursive'; cx.fillText("Question " + Math.min(c.i + 1, 5) + " of 5 · " + q[0], 963, 350);
        var fs = 56, lines;
        do { cx.font = fs + 'px "Caveat Brush", Rubik, cursive'; lines = []; q[1].split(" ").forEach(function (w) { var l = lines.length - 1; if (l >= 0 && cx.measureText(lines[l] + " " + w).width < 470) lines[l] += " " + w; else lines.push(w); }); fs -= 4; } while (lines.length * fs > 180 && fs > 24);
        lines.forEach(function (l, n) { cx.fillText(l, 963, 462 + (n - (lines.length - 1) / 2) * (fs + 8)); });
        cx.restore();
      }
      H.score("Score: " + c.right + " of " + c.qs.length, 960, 320, 34, "#FFC845");
      if (c.flash && c.flash.t > 0) H.tag(c.flash.ok ? "Correct!" : "Wrong!", 960, 440, 54, c.flash.ok ? "#80FF84" : "#FF6B57");
    }
  };

  // ---------- Twangville: salt, shot, lime ----------
  // A ring closes in on each one, slowly, over and over. Press when it lands. Missing just spills a little.
  var STEPS = [["salt", "Salt"], ["shotglass", "Shot"], ["lime", "Lime"]];
  var SHOT = {
    PERIOD: 1.8,
    start: function () { K.begin({ kind: "shot", round: 0, step: 0, ph: 0, pts: 0, pops: [], done: false }); this.panel(); },
    panel: function () {
      var c = cur();
      panel({ title: "Salt, shot, lime · round " + Math.min(c.round + 1, 3) + " of 3",
        text: "Press when the ring lands on the circle: salt, then the shot, then the lime. The ring comes around again, so there's no rush. The bachelorette party is counting on you.",
        actions: [{ label: STEPS[c.step][1] + "!", go: true, disabled: c.done, onClick: function () { SHOT.hit(); } }, skipBtn("I'll have a water", { fx: { sanity: 2 }, text: "You hold the bride's purse and become a beloved member of the party anyway." })] });
    },
    ring: function () { return 1 - 1.18 * (cur().ph % this.PERIOD) / this.PERIOD; },   // 1 = wide open, 0 = landed, below 0 = late
    hit: function () {
      var c = cur(); if (c.done) return;
      var off = Math.abs(this.ring());   // how far from landing, early or late
      var got = off < 0.1 ? 2 : off < 0.22 ? 1 : 0;
      c.pts += got; c.pops.push({ text: got === 2 ? "Perfect! WOOO!" : got ? "Close enough!" : "Spilled a little", t: 1.2, ok: got });
      sfx(got === 2 ? "good" : got ? "box" : "thump");
      c.hop = { i: c.step, t: 0.45 }; c.step++; c.ph = 0;
      if (c.step >= 3) { c.step = 0; c.round++; if (c.round >= 3) { c.done = true; c.wait = 1.2; } }
      this.panel();
    },
    update: function (input, dt) {
      var c = cur();
      c.ph += dt * slow() * 0.85;
      c.pops.forEach(function (p) { p.t -= dt; });
      if (c.hop && (c.hop.t -= dt) <= 0) c.hop = null;
      if (!c.done && input.pressed("confirm")) this.hit();
      if (c.done && (c.wait -= dt) <= 0 && !c.over) { c.over = true; this.finish(); }
    },
    finish: function () {
      var n = cur().pts;
      end({ fx: n >= 15 ? { sanity: 9, money: 20 } : n >= 9 ? { sanity: 6 } : { sanity: 3 },
        text: n >= 15 ? "Flawless. The bachelorette party adopts you. The bride gives you $20 'for the jukebox' and a tiara. You're the maid of honor now." :
          n >= 9 ? "Solid. The party gives you a sash that says nothing, because they ran out of letters." :
          "Salt in your eye, lime on the floor. The party cheers anyway. They cheer for everything." });
    },
    draw: function (cx, W, Hh) {
      var c = cur(), self = this;
      cover(cx, "mini-shot", W, Hh);
      STEPS.forEach(function (s, i) {
        var x = 560 + i * 400, on = i === c.step && !c.done, hgt = [250, 190, 120][i] * (on ? 1.12 : 1);
        // Standing on the bar, at their own shape; the one you just used gets picked up and tipped.
        var a = K.art("sprite-" + s[0]), up = c.hop && c.hop.i === i ? Math.sin(Math.PI * (1 - c.hop.t / 0.45)) : 0, w = hgt * a.w / a.h;
        cx.fillStyle = "rgba(0,0,0,.35)"; cx.beginPath(); cx.ellipse(x, 828, w * 0.5, 14, 0, 0, 7); cx.fill();
        sprite(cx, "sprite-" + s[0], x, 832 - hgt / 2 - up * 110, w, hgt, up * (MT.reducedMotion() ? 0 : -0.5));
        H.tag(s[1], x, 895, 34, on ? "#FFC845" : "#FAF7F0");
        if (on) {
          var x0 = x, y0 = 400, r = Math.max(8, 60 + self.ring() * 200);
          cx.lineWidth = 12; cx.strokeStyle = "#000"; cx.beginPath(); cx.arc(x0, y0, 60, 0, 7); cx.stroke();
          cx.lineWidth = 6; cx.strokeStyle = "#80FF84"; cx.beginPath(); cx.arc(x0, y0, 60, 0, 7); cx.stroke();
          cx.lineWidth = 12; cx.strokeStyle = "#000"; cx.beginPath(); cx.arc(x0, y0, r, 0, 7); cx.stroke();
          cx.lineWidth = 6; cx.strokeStyle = "#FF6BB0"; cx.beginPath(); cx.arc(x0, y0, r, 0, 7); cx.stroke();
        }
      });
      c.pops.forEach(function (p, i) { if (p.t > 0) H.tag(p.text, 960, 200 - (1.2 - p.t) * 50, 44, p.ok === 2 ? "#80FF84" : p.ok ? "#FFC845" : "#FAF7F0"); });
      H.score("Points: " + c.pts + " of 18", 960, 60, 34, "#FFC845");
    },
    pointer: function (type) { if (type === "down") this.hit(); }
  };

  // ---------- Sunsprawl: mow the stripes ----------
  // A grid of lawn. Mow every square, go around the gnome and the birdbath, and keep the turns down for straight stripes.
  var LAWN = {
    COLS: 12, ROWS: 6, X0: 180, Y0: 150, CELL: 130,
    start: function () {
      var g = [], i;
      for (i = 0; i < this.COLS * this.ROWS; i++) g.push(0);
      var spots = shuffle([[3, 1], [8, 4], [5, 3], [9, 1], [2, 4], [6, 2]]).slice(0, 2);
      var obs = [{ kind: "gnome", x: spots[0][0], y: spots[0][1] }, { kind: "birdbath", x: spots[1][0], y: spots[1][1] }];
      K.begin({ kind: "lawn", g: g, obs: obs, mx: 0, my: 0, dir: null, turns: 0, moves: 0, ang: 0, drag: null, rep: 0 });
      g[0] = 1; this.panel();
    },
    isObs: function (x, y) { return cur().obs.some(function (o) { return o.x === x && o.y === y; }); },
    grass: function () { return this.COLS * this.ROWS - 2; },
    mowed: function () { return cur().g.reduce(function (a, v) { return a + (v ? 1 : 0); }, 0); },
    panel: function () {
      var c = cur(), left = this.grass() - this.mowed();
      panel({ title: "Mow the stripes", text: left ? "Mow every square of the lawn (arrows, or drag the mower). Go around the gnome and the birdbath. Fewer turns make straighter stripes, and the HOA is watching. Squares left: " + left + ". Turns: " + c.turns + "." : "Every blade, handled.",
        actions: [{ label: left ? "Good enough" : "Show the HOA", go: !left, onClick: function () { LAWN.finish(); } }, skipBtn("Hire the neighbor kid", { fx: { money: -20, sanity: 2 }, text: "The neighbor kid mows it in zigzags for $20. The HOA leaves a note. You frame the note." })] });
    },
    step: function (dx, dy) {
      var c = cur(), nx = c.mx + dx, ny = c.my + dy;
      if (nx < 0 || ny < 0 || nx >= this.COLS || ny >= this.ROWS) return;
      if (this.isObs(nx, ny)) { sfx("thump"); return; }
      var d = dx + "," + dy; if (c.dir && c.dir !== d) c.turns++; c.dir = d;
      c.ang = Math.atan2(dy, dx); c.mx = nx; c.my = ny; c.moves++;
      var i = ny * this.COLS + nx; if (!c.g[i]) { c.g[i] = dx ? 1 : 2; sfx("tick"); }
      this.panel();
      if (this.mowed() >= this.grass()) { c.auto = 0.8; }
    },
    update: function (input, dt) {
      var c = cur();
      ["left", "right", "up", "down"].forEach(function (k) {
        if (input.pressed(k)) LAWN.step(k === "left" ? -1 : k === "right" ? 1 : 0, k === "up" ? -1 : k === "down" ? 1 : 0);
      });
      if (c.drag) {
        c.rep -= dt;
        if (c.rep <= 0) {
          var cx0 = this.X0 + (c.mx + 0.5) * this.CELL, cy0 = this.Y0 + (c.my + 0.5) * this.CELL, ddx = c.drag.x - cx0, ddy = c.drag.y - cy0;
          if (Math.max(Math.abs(ddx), Math.abs(ddy)) > this.CELL * 0.6) { if (Math.abs(ddx) > Math.abs(ddy)) this.step(ddx > 0 ? 1 : -1, 0); else this.step(0, ddy > 0 ? 1 : -1); c.rep = 0.12; }
        }
      }
      if (c.auto != null && (c.auto -= dt) <= 0 && !c.over) this.finish();
    },
    finish: function () {
      var c = cur(); if (c.over) return; c.over = true;
      var cov = this.mowed() / this.grass(), perfect = cov >= 1 && c.turns <= 22;
      end({ fx: perfect ? { sanity: 8, money: 25 } : cov >= 0.9 ? { sanity: 5 } : { sanity: 2 },
        text: perfect ? "Perfect stripes. The HOA president slows down her golf cart to look. You win Yard of the Month and a $25 garden center card." :
          cov >= 1 ? "Every square mowed, in " + c.turns + " turns. It looks like a lawn drawn by a toddler, but a mowed one. The HOA lets it slide." :
          cov >= 0.9 ? "You missed a couple of spots. The neighbors call it 'rustic.'" :
          "Patchy. Half lawn, half meadow. A neighbor asks if you're 'going native.' You say yes, on purpose." });
    },
    draw: function (cx, W, Hh) {
      var c = cur(), self = this, S = this.CELL;
      cover(cx, "mini-lawn", W, Hh);
      c.g.forEach(function (v, i) {
        if (!v) return; var x = self.X0 + (i % self.COLS) * S, y = self.Y0 + Math.floor(i / self.COLS) * S;
        cx.fillStyle = v === 1 ? "rgba(210,240,150,.5)" : "rgba(60,120,40,.35)"; cx.fillRect(x, y, S, S);
      });
      cx.strokeStyle = "rgba(0,0,0,.18)"; cx.lineWidth = 2;
      for (var i = 0; i <= this.COLS; i++) { cx.beginPath(); cx.moveTo(this.X0 + i * S, this.Y0); cx.lineTo(this.X0 + i * S, this.Y0 + this.ROWS * S); cx.stroke(); }
      for (i = 0; i <= this.ROWS; i++) { cx.beginPath(); cx.moveTo(this.X0, this.Y0 + i * S); cx.lineTo(this.X0 + this.COLS * S, this.Y0 + i * S); cx.stroke(); }
      c.obs.forEach(function (o) { sprite(cx, "sprite-" + o.kind, self.X0 + (o.x + 0.5) * S, self.Y0 + (o.y + 0.5) * S, S * 1.4, S * 1.4); });
      sprite(cx, "sprite-mower", this.X0 + (c.mx + 0.5) * S, this.Y0 + (c.my + 0.5) * S, S * 1.6, S * 1.6, c.ang + Math.PI);
      H.score("Mowed: " + Math.round(100 * this.mowed() / this.grass()) + "%   Turns: " + c.turns, 960, 100, 34, "#FFC845");
    },
    pointer: function (type, p) {
      var c = cur();
      if (type === "down") { c.drag = { x: p.x, y: p.y }; c.rep = 0; }
      else if (type === "move" && c.drag) { c.drag.x = p.x; c.drag.y = p.y; }
      else if (type === "up") c.drag = null;
    }
  };

  // ---------- Capitol Flats: untangle the lanyards ----------
  // Badges joined by lanyards. Drag the badges around until no two lanyards cross. Untimed.
  var LCOL = ["#3DA5F4", "#FF6B57", "#FFC845", "#7A5CFF", "#22AA3A", "#FF6BB0", "#80FF84", "#E8E2D2", "#3DA5F4", "#FF6B57"];
  var LANYARD = {
    EDGES: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 2], [0, 3], [3, 5]],
    start: function () {
      var pts, tries = 0;
      do { pts = []; for (var i = 0; i < 6; i++) pts.push({ x: 300 + rnd() * 1320, y: 220 + rnd() * 700 }); tries++; }
      while ((this.crossings(pts) < 4 || this.tooClose(pts)) && tries < 200);
      K.begin({ kind: "lanyard", pts: pts, sel: 0, drags: 0, drag: null, keys: false, solved: false });
      this.panel();
    },
    tooClose: function (pts) { for (var i = 0; i < pts.length; i++) for (var j = i + 1; j < pts.length; j++) if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < 170) return true; return false; },
    cross: function (a, b, c, d) {
      function o(p, q, r) { return Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)); }
      return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
    },
    crossings: function (pts) {
      var E = this.EDGES, n = 0;
      for (var i = 0; i < E.length; i++) for (var j = i + 1; j < E.length; j++) {
        var e = E[i], f = E[j]; if (e[0] === f[0] || e[0] === f[1] || e[1] === f[0] || e[1] === f[1]) continue;
        if (this.cross(pts[e[0]], pts[e[1]], pts[f[0]], pts[f[1]])) n++;
      }
      return n;
    },
    panel: function () {
      var c = cur(), n = this.crossings(c.pts);
      panel({ title: "Untangle the lanyards", text: n ? "Drag the badges until no lanyards cross (or pick a badge with confirm and move it with the arrows). Tangles left: " + n + "." : "Untangled! Everyone can go to the panel on panels now.",
        actions: [{ label: "Next badge", onClick: function () { c.sel = (c.sel + 1) % c.pts.length; c.keys = true; } }, skipBtn("Cut them all with scissors", { fx: { sanity: 1 }, text: "You cut the knot. Six people lose their badges and have to re-register. They're thrilled, actually: the line has coffee." })] });
    },
    moved: function () { var c = cur(); c.drags++; var n = this.crossings(c.pts); if (!n && !c.solved) { c.solved = true; c.wait = 1.2; sfx("good"); } this.panel(); },
    update: function (input, dt) {
      var c = cur();
      if (!c.solved) {
        if (input.pressed("confirm")) { c.sel = (c.sel + 1) % c.pts.length; c.keys = true; }
        var m = input.move ? input.move() : { x: 0, y: 0 };
        if (m.x || m.y) { var p = c.pts[c.sel]; p.x = clamp(p.x + m.x * 600 * dt, 120, 1800); p.y = clamp(p.y + m.y * 600 * dt, 140, 1000); c.keys = true; c.kmove = true; }
        else if (c.kmove) { c.kmove = false; this.moved(); }
      }
      if (c.solved && (c.wait -= dt) <= 0 && !c.over) { c.over = true; this.finish(); }
    },
    finish: function () {
      var n = cur().drags;
      end({ fx: n <= 8 ? { sanity: 8, money: 15 } : { sanity: 5 },
        text: n <= 8 ? "Untangled in " + n + (n === 1 ? " move." : " moves.") + " A deputy assistant undersecretary hands you $15 in per diem 'for your service.'" :
          "Untangled. It took " + n + " moves and a little swearing. Someone thanks you by name, reading it off your badge." });
    },
    draw: function (cx, W, Hh) {
      var c = cur(), self = this, E = this.EDGES;
      cover(cx, "mini-lanyard", W, Hh);
      E.forEach(function (e, i) {
        var a = c.pts[e[0]], b = c.pts[e[1]], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + 40;
        [["#000", 26], [LCOL[i], 16]].forEach(function (st) { cx.strokeStyle = st[0]; cx.lineWidth = st[1]; cx.lineCap = "round"; cx.beginPath(); cx.moveTo(a.x, a.y); cx.quadraticCurveTo(mx, my, b.x, b.y); cx.stroke(); });
      });
      c.pts.forEach(function (p, i) {
        sprite(cx, "sprite-badge", p.x, p.y, 130, 130);
        if (c.keys && i === c.sel) { cx.strokeStyle = "#FFC845"; cx.lineWidth = 8; cx.strokeRect(p.x - 74, p.y - 74, 148, 148); }
      });
      var n = this.crossings(c.pts);
      H.score(n ? "Tangles: " + n : "Untangled!", 960, 70, 36, n ? "#FFC845" : "#80FF84");
    },
    pointer: function (type, p) {
      var c = cur(); if (c.solved) return;
      if (type === "down") {
        var best = -1, bd = 110;
        c.pts.forEach(function (q, i) { var d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = i; } });
        if (best >= 0) { c.drag = { i: best, ox: c.pts[best].x - p.x, oy: c.pts[best].y - p.y }; c.sel = best; }
      } else if (type === "move" && c.drag) { var q = c.pts[c.drag.i]; q.x = clamp(p.x + c.drag.ox, 120, 1800); q.y = clamp(p.y + c.drag.oy, 140, 1000); }
      else if (type === "up" && c.drag) { c.drag = null; this.moved(); }
    }
  };

  // ---------- Saltair: board up for the storm ----------
  // Six windows, four boards. The storm comes from one side. Board the ones that matter, then ride it out.
  var STORM = {
    WIN: [[359, 353], [951, 353], [1540, 353], [359, 645], [951, 645], [1540, 645]], WW: 190, WH: 185,
    start: function () {
      MT.stage.preload(["mini-stormbroke", "sprite-patiochair", "sprite-glass"]);
      var r = ctx().run, plant = r.plants && r.plants[0] ? r.plants[0].name : "the plant";
      var stuff = shuffle([["Grandma's quilt", 3], ["the good TV", 3], [plant, 3], ["your record crate", 2], ["a closet of cords", 1], ["the guest room nobody uses", 0], ["a treadmill you hang clothes on", 0]]).slice(0, 6);
      K.begin({ kind: "storm", wins: stuff.map(function (s) { return { what: s[0], v: s[1], board: false, broke: false }; }), from: rnd() < 0.5 ? "west" : "east", boards: 4, phase: "plan", sel: 0, keys: false });
      this.panel();
    },
    left: function () { var c = cur(); return c.boards - c.wins.filter(function (w) { return w.board; }).length; },
    panel: function () {
      var c = cur();
      if (c.phase !== "plan") { panel({ title: "Board up for the storm", text: "The wind howls. Somebody's patio chair flies by." }); return; }
      panel({ title: "Board up for the storm", text: "The storm is coming from the " + c.from + ", so windows on that side get hit hardest. Tap a window to board it up. Boards left: " + this.left() + ".",
        actions: [{ label: "Ride it out", go: true, onClick: function () { STORM.storm(); } }, skipBtn("Go to the hurricane party", { fx: { sanity: 3 }, text: "You leave it to fate and go to the neighbor's hurricane party. The house is fine. The party had a theme." })] });
    },
    toggle: function (i) {
      var c = cur(), w = c.wins[i]; if (c.phase !== "plan" || !w) return;
      if (w.board) w.board = false; else if (this.left() > 0) w.board = true; else { sfx("thump"); return; }
      sfx("box"); this.panel();
    },
    col: function (i) { return i % 3; },
    storm: function () {
      var c = cur(); if (c.phase !== "plan") return;
      c.phase = "storm"; c.clock = 0; c.bits = []; this.panel();
      var self = this;
      c.wins.forEach(function (w, i) {
        var side = c.from === "west" ? self.col(i) : 2 - self.col(i), chance = [0.9, 0.55, 0.25][side];
        w.broke = !w.board && rnd() < chance;
        w.at = 0.7 + side * 0.55 + (i > 2 ? 0.22 : 0);   // the near side goes first
      });
    },
    // A window goes: shards fly out, mostly the way the wind is blowing.
    smash: function (i) {
      var c = cur(), p = this.WIN[i], wind = c.from === "west" ? 1 : -1;
      for (var k = 0; k < (MT.reducedMotion() ? 0 : 26); k++) {
        var r1 = rnd(), r2 = rnd();
        c.bits.push({ t: 0, x: p[0] + (r1 - 0.5) * 120, y: p[1] + (r2 - 0.5) * 130, vx: (r1 - 0.5) * 620 + wind * (120 + rnd() * 420), vy: (r2 - 0.8) * 620, a: rnd() * 6, va: (rnd() - 0.5) * 16, s: 16 + rnd() * rnd() * 62, n: k % 6 });
      }
    },
    update: function (input, dt) {
      var c = cur(), self = this;
      if (c.phase === "plan") {
        if (input.pressed("left")) { c.sel = (c.sel + 5) % 6; c.keys = true; } if (input.pressed("right")) { c.sel = (c.sel + 1) % 6; c.keys = true; }
        if (input.pressed("up") || input.pressed("down")) { c.sel = (c.sel + 3) % 6; c.keys = true; }
        if (input.pressed("confirm")) { c.keys ? this.toggle(c.sel) : (c.keys = true); }
      } else if (c.phase === "storm") {
        c.clock += dt;
        c.wins.forEach(function (w, i) {
          if (w.gone || c.clock < w.at) return;
          w.gone = true; if (w.broke) { self.smash(i); sfx("glass"); } else if (w.board) sfx("thump");
        });
        c.bits.forEach(function (b) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 1500 * dt; b.a += b.va * dt; });
        if (c.clock > 3.4 && !c.over) { c.over = true; this.finish(); }
      }
    },
    finish: function () {
      var c = cur(), lost = c.wins.filter(function (w) { return w.broke; }), v = lost.reduce(function (a, w) { return a + w.v; }, 0);
      var names = lost.filter(function (w) { return w.v; }).map(function (w) { return w.what; });
      end({ fx: v === 0 ? { sanity: 8 } : v <= 2 ? { sanity: 4 } : { sanity: 1, money: -40 },
        text: v === 0 ? (lost.length ? "The storm only took out the windows that didn't matter. The guest room has a sea view now." : "Not a scratch. You sit on the porch the next morning like a sea captain.") + " The neighbors ask you to do theirs next year." :
          v <= 2 ? "A little damage: " + names.join(" and ") + " got wet. Nothing a hair dryer and a long weekend can't fix." :
          "The storm got " + names.join(", ") + ". The window guy charges $40 and tells you a long story about his boat." });
    },
    draw: function (cx, W, Hh) {
      var c = cur(), self = this, shake = c.phase === "storm" && !MT.reducedMotion() ? Math.sin(now() * 40) * 6 : 0;
      cx.save(); cx.translate(shake, 0);
      cover(cx, "mini-storm", W, Hh);
      c.wins.forEach(function (w, i) {
        var p = self.WIN[i], x = p[0], y = p[1];
        if (c.phase === "storm" && w.broke && w.gone) {   // the same window from a picture of the house after the storm
          var im = MT.stage.img("mini-stormbroke");
          if (im) { var q = (im.naturalWidth || im.width) / W, hw = self.WW / 2 + 1, hh = self.WH / 2 + 16; cx.drawImage(im, (x - hw) * q, (y - hh + 8) * q, hw * 2 * q, hh * 2 * q, x - hw, y - hh + 8, hw * 2, hh * 2); }
          else { cx.fillStyle = "#14181C"; cx.fillRect(x - 62, y - 62, 124, 130); }
          var hot = 1 - (c.clock - w.at) / 0.16; if (hot > 0) { cx.fillStyle = "rgba(235,248,255," + hot * 0.85 + ")"; cx.fillRect(x - 66, y - 66, 132, 138); }
        }
        var rattle = w.board && c.phase === "storm" && !c.over && !MT.reducedMotion() ? Math.sin(now() * 46 + i * 2) * (c.clock > w.at && c.clock < w.at + 0.4 ? 7 : 2) : 0;
        if (w.board) sprite(cx, "sprite-plywood", x + rattle, y, 290, 212, (i % 2 ? 0.05 : -0.04) + rattle * 0.002);
        H.tag(w.what, x, y + self.WH / 2 + 4, 26, w.v >= 3 ? "#FFC845" : w.v ? "#FAF7F0" : "#D9D2C2");
        if (c.keys && c.phase === "plan" && i === c.sel) { cx.strokeStyle = "#FFC845"; cx.lineWidth = 10; cx.strokeRect(x - self.WW / 2 - 14, y - self.WH / 2 - 14, self.WW + 28, self.WH + 28); }
      });
      if (c.bits) {
        var gl = MT.stage.img("sprite-glass");
        c.bits.forEach(function (b) {
          if (b.y > Hh + 60) return;
          cx.save(); cx.translate(b.x, b.y); cx.rotate(b.a); cx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(b.a * 1.7)));   // tumbling
          if (gl) { var gw = gl.naturalWidth / 3, gh = gl.naturalHeight / 2; cx.drawImage(gl, (b.n % 3) * gw, Math.floor(b.n / 3) * gh, gw, gh, -b.s / 2, -b.s / 2 * gh / gw, b.s, b.s * gh / gw); }
          cx.restore();
        });
      }
      if (c.phase === "storm" && !MT.reducedMotion()) {   // somebody's patio chair
        var ck = c.clock / 2.2, west = c.from === "west";
        if (ck < 1.1) sprite(cx, "sprite-patiochair", (west ? ck : 1 - ck) * (W + 500) - 250, 620 - Math.sin(ck * Math.PI) * 330 + Math.sin(ck * 13) * 40, 210, 210, (west ? 1 : -1) * ck * 11);
      }
      if (c.phase === "storm") { cx.strokeStyle = "rgba(200,220,255,.55)"; cx.lineWidth = 3; for (var k = 0; k < 70; k++) { var rx = (k * 173 + now() * 900 * (c.from === "west" ? 1 : -1)) % 2100, ry = (k * 97 + now() * 1400) % 1100; rx = c.from === "west" ? rx - 100 : 2000 - rx; cx.beginPath(); cx.moveTo(rx, ry); cx.lineTo(rx + (c.from === "west" ? 30 : -30), ry + 60); cx.stroke(); } }
      cx.restore();
      H.score((c.from === "west" ? "← Storm from the west" : "Storm from the east →") + "   Boards left: " + this.left(), 960, 60, 34, "#FFC845");
    },
    pointer: function (type, p) {
      if (type !== "down") return;
      var self = this;
      this.WIN.forEach(function (w, i) { if (Math.abs(p.x - w[0]) < self.WW / 2 + 20 && Math.abs(p.y - w[1]) < self.WH / 2 + 20) self.toggle(i); });
    }
  };

  // ---------- Lakeshore: ice fishing ----------
  // Fish swim past under the ice. Move the hook up or down to their depth and strike as a mouth reaches it, then
  // land it: stop the sliding marker in the green a few times. Five worms. Nothing hurries you but the fish.
  var CATCH = { walleye: { name: "a walleye", pts: 3, w: 300, v: 150, need: 3, zone: 0.1 }, perch: { name: "a perch", pts: 1, w: 180, v: 220, need: 2, zone: 0.13 },
    boot: { name: "a boot", pts: 0, w: 130, v: 60, need: 1, zone: 0.16 }, thermos: { name: "your uncle's lost thermos", pts: 2, w: 160, v: 60, need: 1, zone: 0.16 } };
  var ICE = {
    HX: 960, SURF: 520, LANES: [670, 770, 860, 945],
    start: function () {
      var c = K.begin({ kind: "icefish", worms: 5, phase: "fish", y: 720, fish: [], got: [], on: null, say: null, mark: 0, drag: null });
      for (var i = 0; i < 4; i++) { var f = this.spawn(i); f.x = [300, 1500, 520, 1250][i]; f.dir = i % 2 ? -1 : 1; c.fish.push(f); }
      this.panel();
    },
    spawn: function (lane) {
      var k = lane === 3 ? (cur().got.indexOf("thermos") < 0 && rnd() < 0.5 ? "thermos" : "boot") : lane === 2 ? "walleye" : lane === 1 ? (rnd() < 0.4 ? "walleye" : "perch") : "perch";
      var dir = rnd() < 0.5 ? -1 : 1;
      return { k: k, lane: lane, x: dir > 0 ? -220 : 2140, y: this.LANES[lane], dir: dir, ph: rnd() * 6, dart: 0 };
    },
    mouth: function (f) { var C = CATCH[f.k]; return f.x + (C.v > 100 ? f.dir * C.w * 0.46 : 0); },
    near: function () {   // the fish whose mouth is at the hook right now, if any
      var c = cur(), self = this, best = null, bd = 1e9;
      c.fish.forEach(function (f) { var dx = Math.abs(self.mouth(f) - self.HX), dy = Math.abs(f.y - c.y), d = dx + dy; if (dx < 80 && dy < 55 && !f.dart && d < bd) { bd = d; best = f; } });
      return best;
    },
    panel: function () {
      var c = cur(), reel = c.phase === "reel";
      panel({ title: "Ice fishing · worms left: " + c.worms,
        text: reel ? "You've got one! Press when the marker is in the green. Two misses and it's gone." :
          "Move the hook to a fish's depth (drag up or down, or the arrows). When its mouth reaches the hook, the ring turns green: tap or press confirm. Deep fish are worth more.",
        actions: [{ label: reel ? "Reel!" : "Set the hook", go: true, disabled: c.phase === "up" || c.endIn != null, onClick: function () { ICE.press(); } },
          skipBtn("Warm up in the shanty", { fx: { sanity: 3 }, text: "You sit in the shanty with a space heater and your uncle's radio. Best hour of the winter." })] });
    },
    tell: function (text, secs) { cur().say = { text: text, t: secs || 1.8 }; },
    zone: function () { var c = cur(); c.at = 0.2 + rnd() * 0.6; },
    press: function () {
      var c = cur(), self = this; if (c.endIn != null) return;
      if (c.phase === "fish" && c.worms) {
        var f = this.near(); c.worms--;
        if (f) { c.on = { k: f.k, f: f, hits: 0, miss: 0, y0: c.y }; c.phase = "reel"; c.clock = 0; this.zone(); sfx("box"); c.say = null; }
        else {
          this.tell("Too soon. Something ate the worm anyway."); sfx("thump");
          c.fish.forEach(function (q) { if (Math.hypot(q.x - self.HX, q.y - c.y) < 420 && CATCH[q.k].v > 100) q.dart = 1.4; });
          if (!c.worms) c.endIn = 1.8;
        }
      } else if (c.phase === "reel") {
        var o = c.on, C = CATCH[o.k];
        if (Math.abs(c.mark - c.at) < C.zone) {
          o.hits++; sfx("good");
          if (o.hits >= C.need) { c.phase = "up"; c.up = 0; c.got.push(o.k); this.tell("You caught " + C.name + "!", 2.2); } else this.zone();
        } else {
          o.miss++; sfx("thump");
          if (o.miss >= 2) { this.tell("It got away. It was huge. Probably."); o.f.dart = 1.6; o.f.y = this.LANES[o.f.lane]; c.on = null; c.phase = "fish"; if (!c.worms) c.endIn = 1.8; }
          else this.tell("It's pulling! One more miss and it's gone.", 1.2);
        }
      } else return;
      this.panel();
    },
    update: function (input, dt) {
      var c = cur(), self = this;
      if (c.say && (c.say.t -= dt) <= 0) c.say = null;
      c.fish.forEach(function (f, i) {
        if (c.on && c.on.f === f) return;
        f.dart = Math.max(0, f.dart - dt);
        f.x += f.dir * CATCH[f.k].v * (f.dart ? 3 : 1) * slow() * dt;
        if (f.x < -260 || f.x > 2180) c.fish[i] = self.spawn(f.lane);
      });
      if (c.phase === "fish") { var m = input.move ? input.move() : { y: 0 }; c.y = clamp(c.y + m.y * 420 * dt, 640, 960); }
      if (c.phase === "reel") { c.clock += dt * slow() * (c.on.k === "walleye" ? 2.6 : 2.1); c.mark = 0.5 - 0.5 * Math.cos(c.clock); }
      if (input.pressed("confirm")) this.press();
      if (c.phase === "up" && (c.up += dt) > 2) { var ln = c.on.f.lane; c.fish[c.fish.indexOf(c.on.f)] = this.spawn(ln); c.on = null; c.phase = "fish"; c.y = 720; if (!c.worms) c.endIn = 0.3; this.panel(); }
      if (c.endIn != null && (c.endIn -= dt) <= 0 && !c.over) { c.over = true; this.finish(); }
    },
    finish: function () {
      var c = cur(), pts = c.got.reduce(function (a, k) { return a + CATCH[k].pts; }, 0);
      end({ fx: pts >= 6 ? { sanity: 9 } : pts >= 2 ? { sanity: 5 } : { sanity: 2 },
        text: c.got.indexOf("thermos") >= 0 ? "You caught your uncle's thermos, lost in this lake in 2004. There's still coffee in it. Nobody drinks it. He cries a little." :
          pts >= 6 ? "A cooler full of fish. Your uncle tells everyone at the bait shop. The story grows by an inch an hour." :
          pts >= 2 ? "You caught something! Your uncle takes a photo of you holding it. It goes on the fridge next to his." :
          c.got.length ? "Mostly footwear. Your uncle says the boot 'put up a good fight.'" :
          "Nothing but cold hands. Your uncle says the fish 'weren't in the mood.' Fish have moods here." });
    },
    swim: function (cx, k, x, y, w, dir, ang) { cx.save(); cx.translate(x, y); cx.scale(dir, 1); sprite(cx, "sprite-" + k, 0, 0, w, w, ang); cx.restore(); },
    draw: function (cx, W, Hh) {
      var c = cur(), self = this, T = now(), X = this.HX, calm = MT.reducedMotion(), o = c.on, fighting = c.phase === "reel";
      cover(cx, "mini-icefish", W, Hh);
      c.fish.forEach(function (f) {
        if (o && o.f === f) return;
        var real = CATCH[f.k].v > 100, bob = calm ? 0 : Math.sin(T * 2 + f.ph) * 8;
        self.swim(cx, f.k, f.x, f.y + bob, CATCH[f.k].w, f.dir, calm ? 0 : real ? Math.sin(T * (f.dart ? 16 : 6) + f.ph) * 0.06 : Math.sin(T + f.ph) * 0.25);
      });
      // Where the hook is: where you put it, or on its way up with a fish.
      var y = c.y;
      if (o) { y = o.y0 + (640 - o.y0) * o.hits / CATCH[o.k].need; if (c.phase === "up") y = 640 + (200 - 640) * Math.min(1, c.up / 0.5); if (c.hy == null) c.hy = y; c.hy += (y - c.hy) * 0.18; y = c.hy; } else c.hy = null;
      // The rod, held from off the right side: it swings around the handle, and dips when something's on.
      var RA = K.art("sprite-rod"), rw = 743, rh = rw * RA.h / RA.w, px = 1980, py = 490, dip = -0.445 + (fighting ? -0.06 : 0) + (calm ? 0 : Math.sin(T * (fighting ? 17 : 1.6)) * (fighting ? 0.02 : 0.008));
      cx.save(); cx.translate(px, py); cx.rotate(dip); cx.translate(-rw / 2, -rh / 2); sprite(cx, "sprite-rod", 0, 0, rw, rh); cx.restore();
      var lx = -rw * 0.97, ly = -rh * 0.97, tx = px + lx * Math.cos(dip) - ly * Math.sin(dip), ty = py + lx * Math.sin(dip) + ly * Math.cos(dip);
      cx.strokeStyle = fighting && o.miss ? "#FF6B57" : "#F4F1EA"; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(tx, ty); cx.lineTo(X, Math.min(this.SURF, y - 60)); if (y - 60 > this.SURF) cx.lineTo(X, y - 60); cx.stroke();
      if (c.phase !== "up") sprite(cx, "sprite-bobber", X, this.SURF + (fighting ? 16 : 0) + (calm ? 0 : Math.sin(T * (fighting ? 14 : 2)) * (fighting ? 8 : 4)), 64, 64);
      if (o) {
        var C = CATCH[o.k], live = C.v > 100, sh = calm ? 0 : Math.sin(T * 13) * 0.16;
        if (live) { cx.save(); cx.translate(X, y); cx.rotate(sh); sprite(cx, "sprite-" + o.k, 0, C.w * 0.42, C.w, C.w, -Math.PI / 2); cx.restore(); }
        else sprite(cx, "sprite-" + o.k, X, y + 40, C.w, C.w, sh);
      } else {
        sprite(cx, "sprite-lure", X, y - 30, 130, 130);
        var hit = this.near(); cx.setLineDash(hit ? [] : [10, 10]);
        [["#000", hit ? 16 : 9], [hit ? "#80FF84" : "#FAF7F0", hit ? 10 : 4]].forEach(function (st) { cx.strokeStyle = st[0]; cx.lineWidth = st[1]; cx.beginPath(); cx.arc(X, y, 80, 0, 7); cx.stroke(); });
        cx.setLineDash([]);
        if (hit) H.tag("Now!", X + 150, y - 60, 40, "#80FF84");
      }
      if (fighting) {   // the reel: stop the marker in the green
        var bx = X - 400, by = 1000, bw = 800, z = CATCH[o.k].zone;
        cx.fillStyle = "#000"; cx.fillRect(bx - 5, by - 5, bw + 18, 78); cx.fillStyle = "#FAF7F0"; cx.fillRect(bx, by, bw, 60);
        cx.fillStyle = "#22AA3A"; cx.fillRect(bx + (c.at - z) * bw, by, z * 2 * bw, 60);
        cx.fillStyle = "#000"; cx.fillRect(bx + c.mark * bw - 11, by - 18, 22, 96); cx.fillStyle = "#FFC845"; cx.fillRect(bx + c.mark * bw - 7, by - 14, 14, 88);
        H.tag("Reel: " + o.hits + " of " + CATCH[o.k].need, X - 300, by - 55, 34, "#FAF7F0");
      }
      if (c.say) H.tag(c.say.text, X, 60, 36, "#FAF7F0");
      if (!fighting) H.score("Worms: " + c.worms + "   Caught: " + c.got.length, X, 1030, 34, "#FFC845");
    },
    // A mouse moves the hook just by pointing, and clicks to strike. A finger drags it up and down, and taps to strike.
    pointer: function (type, p) {
      var c = cur();
      if (type === "down") c.drag = { y: p.y, from: c.y, moved: false };
      else if (type === "move") {
        if (c.phase !== "fish") return;
        if (!c.drag) c.y = clamp(p.y, 640, 960);
        else { if (Math.abs(p.y - c.drag.y) > 30) c.drag.moved = true; if (c.drag.moved) c.y = clamp(c.drag.from + p.y - c.drag.y, 640, 960); }
      } else if (type === "up" && c.drag) { var d = c.drag; c.drag = null; if (!d.moved) this.press(); }
    }
  };

  // ---------- Pinepeak: ski the slalom ----------
  // The slope scrolls up; steer left and right through each pair of flags. Trees on the edges. Crashing is just a pose.
  var SKI = {
    Y: 330,
    start: function () {
      var gates = [], y = 900;
      for (var i = 0; i < 10; i++) { gates.push({ y: y, x: 560 + rnd() * 800, gap: 300, passed: null }); y += 560 + rnd() * 160; }
      var trees = []; for (y = 0; y < gates[9].y + 900; y += 230) { trees.push({ x: 120 + rnd() * 160, y: y }); trees.push({ x: 1640 + rnd() * 160, y: y + 110 }); }
      K.begin({ kind: "ski", x: 960, vx: 0, dist: 0, gates: gates, trees: trees, crash: 0, crashes: 0, go: false, drag: null });
      this.panel();
    },
    panel: function () {
      var c = cur();
      panel({ title: "Ski the slalom", text: c.go ? "Steer through the flags!" : "Steer through each pair of flags (left and right, or drag). Ten gates. The trees are only on the edges. Falling over is free.",
        actions: [{ label: "Push off", go: true, disabled: c.go, onClick: function () { cur().go = true; SKI.panel(); } }, skipBtn("Hot cocoa in the lodge", { fx: { sanity: 3 }, text: "You sit by the fire in the lodge in ski boots you never used. Peak ski-town." })] });
    },
    passed: function () { return cur().gates.filter(function (g) { return g.passed; }).length; },
    update: function (input, dt) {
      var c = cur(), self = this;
      if (!c.go) { if (input.pressed("confirm")) { c.go = true; this.panel(); } return; }
      if (c.crash > 0) { c.crash -= dt; return; }
      var m = input.move ? input.move() : { x: 0 }, want = c.drag ? clamp((c.drag.x - c.x) / 200, -1, 1) : m.x;
      c.vx += (want * 620 - c.vx) * Math.min(1, dt * 5);
      c.x = clamp(c.x + c.vx * dt, 80, 1840);
      c.dist += 430 * slow() * dt;
      c.gates.forEach(function (g) {
        if (g.passed === null && g.y - c.dist < self.Y) { g.passed = Math.abs(c.x - g.x) < g.gap / 2; sfx(g.passed ? "good" : "thump"); }
      });
      c.trees.forEach(function (tr) {
        var ty = tr.y - c.dist;
        if (!tr.hit && Math.abs(ty - self.Y) < 50 && Math.abs(tr.x - c.x) < 70) { tr.hit = true; c.crash = 1.4; c.crashes++; c.vx = 0; c.x += c.x < 960 ? 140 : -140; sfx("thump"); }
      });
      var last = c.gates[c.gates.length - 1];
      if (last.passed !== null && !c.over) { c.over = true; c.endIn = 1.2; }
      if (c.endIn != null && (c.endIn -= dt) <= 0 && !c.fin) { c.fin = true; this.finish(); }
    },
    finish: function () {
      var c = cur(), n = this.passed();
      end({ fx: n === 10 ? { sanity: 9, money: 20 } : n >= 7 ? { sanity: 6 } : { sanity: 3 },
        text: n === 10 ? "All ten gates! A ski instructor named Bodhi offers you a job. You get $20 in lift-ticket refunds for 'being an inspiration.'" :
          n >= 7 ? n + " of 10 gates. You come down the mountain looking like you meant every part of it." :
          n + " of 10 gates" + (c.crashes ? " and " + c.crashes + " trips into the trees" : "") + ". Your photo on the lodge's 'wipeout wall' gets the most likes." });
    },
    draw: function (cx, W, Hh) {
      var c = cur(), self = this, off = (c.dist % Hh);
      cx.save(); cx.translate(0, -off); cover(cx, "mini-ski", W, Hh); cx.translate(0, Hh); cover(cx, "mini-ski", W, Hh); cx.restore();
      c.trees.forEach(function (tr) { var y = tr.y - c.dist; if (y > -200 && y < Hh + 200) sprite(cx, "sprite-pine", tr.x, y, 190, 190); });
      c.gates.forEach(function (g) {
        var y = g.y - c.dist; if (y < -200 || y > Hh + 200) return;
        if (g.passed === false) { cx.globalAlpha = 0.5; }
        sprite(cx, "sprite-gate", g.x - g.gap / 2, y - 70, 110, 180); sprite(cx, "sprite-gate", g.x + g.gap / 2, y - 70, 110, 180);
        cx.globalAlpha = 1;
        if (g.passed) H.tag("✓", g.x, y - 140, 40, "#80FF84");
      });
      if (c.crash > 0) sprite(cx, "sprite-crash", c.x, self.Y, 200, 200);
      else sprite(cx, "sprite-skier", c.x, self.Y, 170, 170, -c.vx / 2000);
      H.score("Gates: " + this.passed() + " of 10", 960, 1020, 34, "#FFC845");
    },
    pointer: function (type, p) {
      var c = cur();
      if (type === "down") { c.drag = { x: p.x }; if (!c.go) { c.go = true; this.panel(); } }
      else if (type === "move" && c.drag) c.drag.x = p.x;
      else if (type === "up") c.drag = null;
    }
  };

  // ---------- Drizzleton: latte art ----------
  // Hold to pour where the pitcher is; wiggle while you pour for leaves. A centered pour makes a heart.
  var LATTE = {
    CX: 950, CY: 530, R: 225,
    start: function () { K.begin({ kind: "latte", cup: 1, ax: 960, ay: 520, pour: [], hold: false, last: null, wig: 0, results: [], lastDx: 0, pulled: false }); this.panel(); },
    panel: function () {
      var c = cur();
      panel({ title: "Latte art · cup " + c.cup + " of 2", text: "Hold to pour the milk (hold confirm, or press and hold on the cup). Wiggle side to side while you pour for a fern. Keep it centered for a heart. Then serve it.",
        actions: [{ label: "Serve it", go: true, disabled: !c.pour.length, onClick: function () { LATTE.serve(); } }, skipBtn("Just drip coffee, please", { fx: { sanity: 2 }, text: "You order drip coffee. The barista respects it. You're regulars now." })] });
    },
    foam: function () { var c = cur(); return c.pour.reduce(function (a, p) { return a + p.r * p.r; }, 0); },
    update: function (input, dt) {
      var c = cur(), hold = c.hold || input.down("confirm");
      K.aimMove(c, input, dt, 300, [this.CX - this.R, this.CY - this.R, this.CX + this.R, this.CY + this.R]);
      if (hold && !c.served) {
        var last = c.pour[c.pour.length - 1];
        if (!last || Math.hypot(last.x - c.ax, last.y - c.ay) > 14) c.pour.push({ x: c.ax, y: c.ay, r: 26 });
        else last.r = Math.min(this.R * 0.62, last.r + dt * 70);
        var dx = c.ax - (c.lastX == null ? c.ax : c.lastX);
        if (Math.abs(dx) > 1.5) { if (c.lastDx && Math.sign(dx) !== Math.sign(c.lastDx)) c.wig++; c.lastDx = dx; }
        c.lastX = c.ax;
        if (!c.wasHold) this.panel();
      }
      c.wasHold = hold;
      if (c.served && (c.wait -= dt) <= 0 && !c.next) { c.next = true; this.next(); }
    },
    judge: function () {
      var c = cur(), A = this.foam(); if (!A) return "nothing";
      var mx = 0, my = 0; c.pour.forEach(function (p) { mx += p.x * p.r * p.r; my += p.y * p.r * p.r; }); mx /= A; my /= A;
      var off = Math.hypot(mx - this.CX, my - this.CY) / this.R, size = Math.sqrt(A) / this.R;
      if (size > 0.95) return "flood"; if (size < 0.3) return "dot";
      if (off < 0.28 && c.wig >= 4) return "fern"; if (off < 0.22) return "heart"; return "blob";
    },
    serve: function () {
      var c = cur(); if (c.served || !c.pour.length) return;
      var j = this.judge(); c.results.push(j); c.served = true; c.wait = 1.6; c.say = { heart: "A heart!", fern: "A fern! A real one!", blob: "The barista calls it 'a fern.'", dot: "A tiny dot. 'Minimalist,' says the barista.", flood: "It's all milk. 'A cloud,' says the barista, kindly." }[j];
      sfx(j === "heart" || j === "fern" ? "good" : "box");
    },
    next: function () {
      var c = cur();
      if (c.cup >= 2) return this.finish();
      K.begin({ kind: "latte", cup: c.cup + 1, ax: 960, ay: 520, pour: [], hold: false, wig: 0, results: c.results, lastDx: 0 });
      this.panel();
    },
    finish: function () {
      var r = cur().results, good = r.filter(function (x) { return x === "heart" || x === "fern"; }).length;
      end({ fx: good >= 2 ? { sanity: 8, money: 15 } : good ? { sanity: 6 } : { sanity: 3 },
        text: good >= 2 ? "Two perfect cups. The barista slides you $15 from the tip jar and asks if you're 'looking.' You are always looking." :
          good ? "One real " + (r.indexOf("fern") >= 0 ? "fern" : "heart") + "! You photograph it from eleven angles before it goes cold." :
          "Two blobs. The barista calls them 'a fern' and 'a different fern.' You drink them both in the rain, content." });
    },
    heart: function (cx) {
      var x = this.CX, y = this.CY;
      [["#F1E4C8", 1], ["#FBF4E4", 0.86]].forEach(function (q) {
        var k = q[1] * 150; cx.fillStyle = q[0]; cx.beginPath(); cx.moveTo(x, y + k);
        cx.bezierCurveTo(x - k * 1.7, y, x - k * 0.95, y - k * 1.25, x, y - k * 0.5);
        cx.bezierCurveTo(x + k * 0.95, y - k * 1.25, x + k * 1.7, y, x, y + k); cx.fill();
      });
    },
    fern: function (cx) {
      // Leaves stacked up a stem that narrows to the tip.
      var x = this.CX, y = this.CY;
      cx.strokeStyle = "#FBF4E4"; cx.lineCap = "round";
      cx.lineWidth = 10; cx.beginPath(); cx.moveTo(x, y + 175); cx.lineTo(x, y - 150); cx.stroke();
      for (var k = 0; k < 7; k++) {
        var w = 150 - k * 17, yy = y + 105 - k * 40; cx.lineWidth = 31 - k * 2.4;
        cx.beginPath(); cx.moveTo(x - w, yy - w * 0.35); cx.quadraticCurveTo(x - w * 0.35, yy + w * 0.12, x, yy + 18); cx.quadraticCurveTo(x + w * 0.35, yy + w * 0.12, x + w, yy - w * 0.35); cx.stroke();
      }
      cx.fillStyle = "#FBF4E4"; cx.beginPath(); cx.arc(x, y - 158, 22, 0, 7); cx.fill();
    },
    draw: function (cx, W, Hh) {
      var c = cur(), self = this;
      cover(cx, "mini-latte", W, Hh);
      cx.save(); cx.beginPath(); cx.arc(this.CX, this.CY, this.R, 0, 7); cx.clip();
      // Served: what you poured settles into the real thing, all in milk.
      var got = c.served ? c.results[c.results.length - 1] : "", art = got === "heart" || got === "fern" ? clamp((1.6 - c.wait) / 0.5, 0, 1) : 0;
      cx.globalAlpha = 1 - art;
      c.pour.forEach(function (p) { cx.fillStyle = "#F1E4C8"; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); });
      c.pour.forEach(function (p) { cx.fillStyle = "#FBF4E4"; cx.beginPath(); cx.arc(p.x, p.y, p.r * 0.72, 0, 7); cx.fill(); });
      cx.globalAlpha = art;
      if (art) this[got](cx);
      cx.restore();
      if (!c.served) sprite(cx, "sprite-pitcher", c.ax + 120, c.ay - 120, 260, 260);
      if (c.say && c.served) H.tag(c.say, 960, 950, 40, "#FAF7F0");
      H.score("Cup " + c.cup + " of 2", 960, 60, 34, "#FFC845");
    },
    pointer: function (type, p) {
      var c = cur(); if (c.served) return;
      if (type === "down") { c.hold = true; c.ax = clamp(p.x, this.CX - this.R, this.CX + this.R); c.ay = clamp(p.y, this.CY - this.R, this.CY + this.R); }
      else if (type === "move" && c.hold) { c.ax = clamp(p.x, this.CX - this.R, this.CX + this.R); c.ay = clamp(p.y, this.CY - this.R, this.CY + this.R); }
      else if (type === "move") { c.ax = clamp(p.x, this.CX - this.R, this.CX + this.R); c.ay = clamp(p.y, this.CY - this.R, this.CY + this.R); }
      else if (type === "up") c.hold = false;
    }
  };

  // ---------- Startup Bay: buzzword bingo at pitch night ----------
  // The founder pitches one line at a time. Mark each buzzword you hear. Four in a row wins.
  var WORDS = ["synergy", "disrupt", "pivot", "circle back", "move fast", "unicorn", "runway", "deep dive", "low-hanging fruit", "thought leader",
    "at scale", "paradigm", "ecosystem", "AI-powered", "hustle", "bandwidth", "game-changer", "growth hacking", "frictionless", "on-demand"];
  var LINES = ["Picture this: a ride app, but for dogs. That's {w}.", "We're here to {w} the dog-walking space.", "Our seed round gives us eighteen months of {w}.",
    "Honestly? It's {w}. My cofounder cried.", "Let's {w} on the numbers later.", "Every dog deserves {w}.", "We're not a company. We're {w}.",
    "The beta had four users, all my mom, and pure {w}.", "Investors keep saying one word to us: {w}.", "Phase two is {w}. Phase three is cats."];
  var BINGO = {
    start: function () {
      var card = shuffle(WORDS).slice(0, 16), row = Math.floor(rnd() * 4);
      var must = card.slice(row * 4, row * 4 + 4), others = shuffle(card.filter(function (w) { return must.indexOf(w) < 0; })).slice(0, 5);
      var decoys = shuffle(WORDS.filter(function (w) { return card.indexOf(w) < 0; })).slice(0, 2);
      var said = shuffle(must.concat(others, decoys)), lines = shuffle(LINES.concat(LINES));
      K.begin({ kind: "bingo", card: card, marked: card.map(function () { return false; }), said: said, i: -1, heard: [], lines: said.map(function (w, k) { return lines[k].replace("{w}", w); }), sel: 0, keys: false, wrong: null, won: false });
      this.next();
    },
    next: function () {
      var c = cur(); if (c.won) return;
      c.i++;
      if (c.i >= c.said.length) return this.finish();
      c.heard.push(c.said[c.i]);
      this.panel();
    },
    panel: function () {
      var c = cur();
      panel({ title: "Buzzword bingo · line " + (c.i + 1) + " of " + c.said.length, text: "The founder: \"" + c.lines[c.i] + "\" Tap the buzzword on your card if it's there (or move with the arrows and press confirm). Four in a row wins.",
        actions: [{ label: "Next line", go: true, onClick: function () { BINGO.next(); } }, skipBtn("Leave for the free pizza", { fx: { sanity: 2 }, text: "You skip the pitch for the free pizza in the lobby. It's the best business decision made in the building tonight." })] });
    },
    mark: function (k) {
      var c = cur(), w = c.card[k]; if (c.won || w == null || c.marked[k]) return;
      if (c.heard.indexOf(w) < 0) { c.wrong = { k: k, t: 0.8 }; sfx("thump"); return; }
      c.marked[k] = true; sfx("tick");
      if (this.line()) { c.won = true; c.wait = 1.2; sfx("good"); }
    },
    line: function () {
      var m = cur().marked, i, L = [];
      for (i = 0; i < 4; i++) { L.push([0, 1, 2, 3].map(function (j) { return i * 4 + j; })); L.push([0, 1, 2, 3].map(function (j) { return j * 4 + i; })); }
      L.push([0, 5, 10, 15], [3, 6, 9, 12]);
      return L.some(function (l) { return l.every(function (k) { return m[k]; }); });
    },
    update: function (input, dt) {
      var c = cur();
      if (c.wrong) { c.wrong.t -= dt; if (c.wrong.t <= 0) c.wrong = null; }
      if (!c.won) {
        if (input.pressed("left")) { c.sel = (c.sel + 15) % 16; c.keys = true; } if (input.pressed("right")) { c.sel = (c.sel + 1) % 16; c.keys = true; }
        if (input.pressed("up")) { c.sel = (c.sel + 12) % 16; c.keys = true; } if (input.pressed("down")) { c.sel = (c.sel + 4) % 16; c.keys = true; }
        if (input.pressed("confirm")) { if (c.keys) this.mark(c.sel); else c.keys = true; }
      }
      if (c.won && (c.wait -= dt) <= 0 && !c.over) { c.over = true; this.finish(); }
    },
    finish: function () {
      var c = cur(), lines = c.i + 1;
      end({ fx: c.won && lines <= 9 ? { sanity: 9, money: 30 } : c.won ? { sanity: 6 } : { sanity: 2 },
        text: c.won && lines <= 9 ? "BINGO after " + lines + " lines. You yell it out loud by accident. The founder thinks it's an offer and gives you $30 in 'advisor equity' (a gift card)." :
          c.won ? "Bingo! You whisper it. The person next to you whispers 'same.' You're friends now." :
          "No bingo. The founder announces a pivot: the dog app is now a cat app. Everyone claps." });
    },
    cell: function (k) { return { x: 960 + ((k % 4) - 1.5) * 300, y: 520 + (Math.floor(k / 4) - 1.5) * 150 }; },
    draw: function (cx, W, Hh) {
      var c = cur(), self = this;
      cover(cx, "mini-bingo", W, Hh);
      H.puppet("founder", 1720, 1060, 560);
      cx.fillStyle = "#000"; cx.globalAlpha = 0.4; cx.fillRect(960 - 620 + 12, 520 - 320 + 14, 1240, 640); cx.globalAlpha = 1;
      // A felt card with a stitched edge.
      cx.fillStyle = "#2A7F86"; cx.fillRect(960 - 620, 520 - 320, 1240, 640); cx.strokeStyle = "rgba(255,255,255,.75)"; cx.lineWidth = 4; cx.setLineDash([18, 12]); cx.strokeRect(960 - 608, 520 - 308, 1216, 616); cx.setLineDash([]);
      c.card.forEach(function (w, k) {
        var p = self.cell(k);
        cx.fillStyle = c.marked[k] ? "#C9B6FF" : c.wrong && c.wrong.k === k ? "#FFC2B8" : "#FBF3DF";
        cx.fillRect(p.x - 140, p.y - 65, 280, 130); cx.strokeStyle = "#4A3A28"; cx.lineWidth = 3; cx.strokeRect(p.x - 140, p.y - 65, 280, 130);
        if (c.marked[k]) { cx.save(); cx.globalAlpha = 0.9; H.drawImg("sprite-dab", p.x - 60, p.y - 60, 120, 120); cx.restore(); }
        H.label(w, p.x, p.y, w.length > 12 ? 26 : 32, "#1E2328");
        if (c.marked[k] && !MT.stage.img("sprite-dab")) { cx.fillStyle = "rgba(122,92,255,.55)"; cx.beginPath(); cx.arc(p.x, p.y, 50, 0, 7); cx.fill(); }
        if (c.keys && k === c.sel && !c.won) { cx.strokeStyle = "#FFC845"; cx.lineWidth = 10; cx.strokeRect(p.x - 146, p.y - 71, 292, 142); }
      });
      if (c.won) H.tag("BINGO!", 960, 520, 90, "#80FF84");
      if (!MT.stage.side()) H.score("Lines heard: " + (c.i + 1) + " of " + c.said.length, 960, 1000, 32, "#FFC845");
    },
    pointer: function (type, p) {
      if (type !== "down") return; var c = cur(), self = this;
      c.card.forEach(function (w, k) { var q = self.cell(k); if (Math.abs(p.x - q.x) < 145 && Math.abs(p.y - q.y) < 70) { c.sel = k; self.mark(k); } });
    }
  };

  // ---------- Nowhere Junction: cornhole at the gas station ----------
  // Drag back from the bag and let go to toss it (or set the angle and power with the arrows and press confirm).
  // On the board is 1, through the hole is 3. Four bags.
  var CORN = {
    GROUND: 930, HX: 230, HY: 760, G: 1500,
    BOARD: { x0: 1250, y0: 900, x1: 1690, y1: 760, hole: 1560, hr: 48 },
    start: function () { K.begin({ kind: "corn", bags: 4, pts: 0, bag: null, ang: -0.75, pow: 0.6, drag: null, rest: [], say: null }); this.panel(); },
    panel: function () {
      var c = cur();
      panel({ title: "Cornhole · bags left " + c.bags, text: "Drag back from the bag and let go to toss it (or arrows for angle and power, then confirm). Board 1, hole 3. The regulars keep score on a napkin.",
        actions: [{ label: "Toss", go: true, disabled: !!c.bag || !c.bags, onClick: function () { CORN.toss(); } }, skipBtn("Keep score on the napkin", { fx: { sanity: 2 }, text: "You keep score. You're very fair. They make you honorary commissioner of cornhole." })] });
    },
    vel: function () { var c = cur(), sp = 700 + c.pow * 900; return { vx: Math.cos(c.ang) * sp, vy: Math.sin(c.ang) * sp }; },
    toss: function () { var c = cur(); if (c.bag || !c.bags) return; c.bags--; var v = this.vel(); c.bag = { x: this.HX, y: this.HY, vx: v.vx, vy: v.vy, slide: false, t: 0 }; sfx("tick"); this.panel(); },
    surf: function (x) { var B = this.BOARD; return B.y0 + (B.y1 - B.y0) * (x - B.x0) / (B.x1 - B.x0); },
    update: function (input, dt) {
      var c = cur(), b = c.bag, B = this.BOARD;
      if (!b) {
        if (input.pressed("up")) c.ang = clamp(c.ang - 0.06, -1.3, -0.2); if (input.pressed("down")) c.ang = clamp(c.ang + 0.06, -1.3, -0.2);
        if (input.pressed("right")) c.pow = clamp(c.pow + 0.05, 0, 1); if (input.pressed("left")) c.pow = clamp(c.pow - 0.05, 0, 1);
        if (input.pressed("confirm")) this.toss();
      } else {
        b.t += dt;
        if (!b.slide) {
          b.vy += this.G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
          var onBoard = b.x >= B.x0 && b.x <= B.x1;
          if (onBoard && b.vy > 0 && b.y >= this.surf(b.x) - 14) {
            if (Math.abs(b.x - B.hole) < B.hr) return this.land(3, "In the hole!");
            b.slide = true; b.y = this.surf(b.x) - 14; b.vx *= 0.35; sfx("box");
          } else if (b.y >= this.GROUND - 14) return this.land(0, "In the dirt.");
          if (b.x > 1950) return this.land(0, "Over the board. A truck honks.");
        } else {
          b.x += b.vx * dt; b.vx *= Math.pow(0.08, dt); b.y = this.surf(b.x) - 14;
          if (Math.abs(b.x - B.hole) < B.hr * 0.7) return this.land(3, "Slid in! The regulars stand up.");
          if (b.x > B.x1) return this.land(0, "Slid off the back.");
          if (Math.abs(b.vx) < 8) return this.land(1, "On the board.");
        }
      }
      if (c.say) c.say.t -= dt;
      if (c.endIn != null && (c.endIn -= dt) <= 0 && !c.over) { c.over = true; this.finish(); }
    },
    land: function (p, say) {
      var c = cur(), b = c.bag; c.pts += p; c.say = { text: say + (p ? " +" + p : ""), t: 1.6 };
      if (p !== 3) c.rest.push({ x: b.x, y: p ? this.surf(b.x) - 14 : this.GROUND - 14 });
      c.bag = null; sfx(p === 3 ? "good" : p ? "box" : "thump");
      if (!c.bags) c.endIn = 1.4; else this.panel();
    },
    finish: function () {
      var n = cur().pts;
      end({ fx: n >= 8 ? { sanity: 8, money: 20 } : n >= 4 ? { sanity: 5 } : { sanity: 2 },
        text: n >= 8 ? n + " points. The napkin is framed behind the register now. You win the $20 pot and a lifetime of local fame (about four people)." :
          n >= 4 ? n + " points. The regulars nod. A man in a seed cap says 'not bad for a city person.'" :
          n + " points. 'Wind,' says the gas station owner, though there isn't any. He's being nice." });
    },
    draw: function (cx, W, Hh) {
      var c = cur(), B = this.BOARD, self = this;
      cover(cx, "mini-cornhole", W, Hh);
      sprite(cx, "sprite-cornboard", (B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2 + 40, (B.x1 - B.x0) * 1.2, 330);
      c.rest.forEach(function (r) { sprite(cx, "sprite-bag", r.x, r.y, 70, 70); });
      if (!c.bag && c.bags) {
        var v = this.vel(), x = this.HX, y = this.HY, vx = v.vx, vy = v.vy;
        cx.fillStyle = "rgba(255,255,255,.8)";
        for (var k = 0; k < 9; k++) { var tt = k * 0.06; cx.beginPath(); cx.arc(x + vx * tt, y + vy * tt + 0.5 * self.G * tt * tt, 7, 0, 7); cx.fill(); }
        sprite(cx, "sprite-bag", this.HX, this.HY, 80, 80);
      }
      if (c.bag) sprite(cx, "sprite-bag", c.bag.x, c.bag.y, 80, 80, c.bag.t * 6);
      if (c.say && c.say.t > 0) H.tag(c.say.text, 960, 160, 38, "#FAF7F0");
      H.score("Points: " + c.pts + "   Bags left: " + c.bags, 960, 60, 34, "#FFC845");
    },
    pointer: function (type, p) {
      var c = cur(); if (c.bag || !c.bags) return;
      if (type === "down") c.drag = { x: p.x, y: p.y };
      else if (type === "move" && c.drag) {
        var dx = c.drag.x - p.x, dy = c.drag.y - p.y, d = Math.hypot(dx, dy);
        if (d > 20) { c.ang = clamp(Math.atan2(dy, Math.max(1, dx)), -1.3, -0.2); c.pow = clamp(d / 500, 0, 1); }
      } else if (type === "up" && c.drag) { var d0 = Math.hypot(c.drag.x - p.x, c.drag.y - p.y); c.drag = null; if (d0 > 40) this.toss(); }
    }
  };

  K.add("claw", CLAW); K.add("trivia", TRIVIA); K.add("shot", SHOT); K.add("lawn", LAWN); K.add("lanyard", LANYARD); K.add("storm", STORM);
  // ---------- The road: the captcha toll booth (easter eggs, pass 3) ----------
  // The gate won't lift until you select every square with traffic lights. Then buses, for safety. Some squares could go
  // either way (half a pole, an empty bus stop); those count whatever you pick, as nobody really knows. Tap squares, or
  // move with the arrows and press confirm; VERIFY checks.
  var CAP_TILES = { light1: { light: 1 }, light2: { light: 1 }, light3: { light: 0.5, hyd: 0.5 }, bus1: { bus: 1 }, bus2: { bus: 1 }, bus3: { bus: 0.5 },
    hyd1: { hyd: 1 }, hyd2: { hyd: 1 }, hyd3: { hyd: 1 }, bike: {}, store: {}, palm: {}, cross: {}, mail: { hyd: 0.5 }, car: {}, stairs: {} };
  var CAP_NAMES = { light: "traffic lights", bus: "buses", hyd: "fire hydrants" };
  var CAPTCHA = {
    T: 200, GAP: 12, TOP: 250,
    start: function () {
      var order = shuffle(["light", "bus", "hyd"]);
      K.begin({ kind: "captcha", targets: order.slice(0, 2), round: 0, misses: 0, sel: 0, keys: false, flash: 0, msg: "", done: false });
      this.deal();
    },
    deal: function () {
      var c = cur(), t = c.targets[c.round], ids = Object.keys(CAP_TILES);
      var yes = ids.filter(function (k) { return CAP_TILES[k][t]; }), no = shuffle(ids.filter(function (k) { return !CAP_TILES[k][t]; }));
      c.tiles = shuffle(yes.concat(no.slice(0, 9 - yes.length))); c.on = c.tiles.map(function () { return false; });
      this.panel();
    },
    panel: function () {
      var c = cur();
      panel({ title: "Toll booth · prove you're human", text: "Tap every square with " + CAP_NAMES[c.targets[c.round]] + ", then press VERIFY. (Arrows and confirm work too.)",
        actions: [skipBtn("Pay the $5 human fee", { fx: { money: -5 }, text: "You pay $5 to skip being a human. The gate lifts. Honestly, worth it." })] });
    },
    cell: function (k) {
      if (k === 9) return { x: 960, y: this.TOP + 3 * (this.T + this.GAP) + 46, w: 420, h: 84 };
      return { x: 960 + ((k % 3) - 1) * (this.T + this.GAP), y: this.TOP + Math.floor(k / 3) * (this.T + this.GAP) + this.T / 2, w: this.T, h: this.T };
    },
    press: function (k) {
      var c = cur(); if (c.done) return;
      if (k === 9) return this.verify();
      c.on[k] = !c.on[k]; sfx("tick");
    },
    verify: function () {
      var c = cur(), t = c.targets[c.round];
      var ok = c.tiles.every(function (id, k) { var v = CAP_TILES[id][t] || 0; return v === 0.5 || (v === 1) === c.on[k]; });
      if (!ok) {
        c.misses++; c.flash = 0.6; sfx("thump");
        if (c.misses >= 3) { c.done = true; c.msg = "Fine. Close enough."; c.wait = 1; return; }
        c.msg = "Please try again."; return this.deal();
      }
      sfx("good");
      if (c.round === 0) { c.round = 1; c.msg = "Please try again. (You were right. Just checking.)"; return this.deal(); }
      c.done = true; c.msg = "Verified. Welcome, human."; c.wait = 1;
    },
    update: function (input, dt) {
      var c = cur();
      if (c.flash > 0) c.flash -= dt;
      if (c.done) { if ((c.wait -= dt) <= 0 && !c.over) { c.over = true; this.finish(); } return; }
      var r = c.sel === 9 ? 3 : Math.floor(c.sel / 3), col = c.sel === 9 ? 1 : c.sel % 3;
      if (input.pressed("left") && r < 3) { c.sel = r * 3 + (col + 2) % 3; c.keys = true; }
      if (input.pressed("right") && r < 3) { c.sel = r * 3 + (col + 1) % 3; c.keys = true; }
      if (input.pressed("up")) { c.sel = r === 0 ? 9 : r === 3 ? 7 : c.sel - 3; c.keys = true; }
      if (input.pressed("down")) { c.sel = r === 3 ? 1 : r === 2 ? 9 : c.sel + 3; c.keys = true; }
      if (input.pressed("confirm")) { if (c.keys) this.press(c.sel); else c.keys = true; }
    },
    finish: function () {
      var c = cur();
      end(c.misses === 0 ? { fx: { sanity: 5 }, text: "The gate lifts. A screen says THANK YOU, HUMAN. It's the nicest thing anyone has said to you all week." } :
        c.misses < 3 ? { fx: { sanity: 2 }, text: "The gate lifts. You are a human, officially, after only " + (c.misses + 2) + " tries." } :
        { fx: { sanity: -2 }, text: "After three tries the gate gives up and lifts anyway. You'll never know if the pole counted." });
    },
    draw: function (cx, W, Hh) {
      var c = cur(), self = this, t = c.targets[c.round], left = 960 - 1.5 * this.T - this.GAP - 24, wide = 3 * this.T + 2 * this.GAP + 48;
      cx.fillStyle = "#2C343D"; cx.fillRect(0, 0, W, Hh);
      var shake = c.flash > 0 && !MT.reducedMotion() ? Math.sin(c.flash * 60) * 10 : 0;
      cx.save(); cx.translate(shake, 0);
      cx.fillStyle = "#000"; cx.fillRect(left + 10, 60, wide, 990);
      cx.fillStyle = "#FFFFFF"; cx.fillRect(left, 50, wide, 990); cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(left, 50, wide, 990);
      cx.fillStyle = "#3DA5F4"; cx.fillRect(left + 24, 74, wide - 48, 150);
      H.label("Select all squares with", 960, 118, 34, "#1E2328", "center", 500);
      H.label(CAP_NAMES[t], 960, 174, 58, "#1E2328", "center", 800);
      c.tiles.forEach(function (id, k) {
        var p = self.cell(k), s = c.on[k] ? self.T * 0.82 : self.T;
        if (!H.drawImg("prop-cap-" + id, p.x - s / 2, p.y - s / 2, s, s)) { cx.fillStyle = "#B9C9A8"; cx.fillRect(p.x - s / 2, p.y - s / 2, s, s); H.label(id, p.x, p.y, 26); }
        if (c.on[k]) { cx.fillStyle = "#3DA5F4"; cx.beginPath(); cx.arc(p.x - s / 2 + 6, p.y - s / 2 + 6, 26, 0, 7); cx.fill(); cx.strokeStyle = "#000"; cx.lineWidth = 3; cx.stroke(); H.label("✓", p.x - s / 2 + 6, p.y - s / 2 + 8, 32, "#000"); }
        if (c.keys && c.sel === k && !c.done) { cx.strokeStyle = "#FFC845"; cx.lineWidth = 10; cx.strokeRect(p.x - self.T / 2 - 5, p.y - self.T / 2 - 5, self.T + 10, self.T + 10); }
      });
      var v = this.cell(9);
      cx.fillStyle = "#3DA5F4"; cx.fillRect(v.x - v.w / 2, v.y - v.h / 2, v.w, v.h); cx.strokeStyle = "#000"; cx.lineWidth = 4; cx.strokeRect(v.x - v.w / 2, v.y - v.h / 2, v.w, v.h);
      H.label("VERIFY", v.x, v.y + 2, 40, "#1E2328", "center", 800);
      if (c.keys && c.sel === 9 && !c.done) { cx.strokeStyle = "#FFC845"; cx.lineWidth = 10; cx.strokeRect(v.x - v.w / 2 - 8, v.y - v.h / 2 - 8, v.w + 16, v.h + 16); }
      if (c.msg) H.label(c.msg, 960, 1003, c.msg.length > 40 ? 22 : 30, c.done && c.misses < 3 ? "#1D6831" : "#C0392B", "center", 700);
      cx.restore();
    },
    pointer: function (type, p) {
      if (type !== "down") return; var c = cur(), self = this;
      for (var k = 0; k < 10; k++) { var q = self.cell(k); if (Math.abs(p.x - q.x) < q.w / 2 && Math.abs(p.y - q.y) < q.h / 2) { c.sel = k; c.keys = false; self.press(k); return; } }
    }
  };
  K.add("captcha", CAPTCHA);

  K.add("icefish", ICE); K.add("ski", SKI); K.add("latte", LATTE); K.add("bingo", BINGO); K.add("corn", CORN);
})();
