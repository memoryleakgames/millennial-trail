/* Plays each city booth game to its result through the practice screen (load with a ?mini= page, then run
 * playBooth()). Used for testing only; returns the result text and any errors. */
(function () {
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function G() { return MT.mini._test.games(); }
  function C() { return MT.mini._test.cur(); }
  function over() { return !MT.mini.active(); }
  async function until(fn, ms) { var t0 = Date.now(); while (!fn() && Date.now() - t0 < (ms || 20000)) await sleep(50); return fn(); }
  var DRIVE = {
    claw: async function () { for (var i = 0; i < 3 && !over(); i++) { await until(function () { return over() || C().phase === "aim"; }); if (over()) break; C().x = C().prizes.filter(function (p) { return !p.won; })[0].x; G().claw.drop(); await sleep(300); } },
    trivia: async function () { for (var i = 0; i < 12 && !over(); i++) { var o = document.querySelectorAll("#pitems .opt"); if (o.length) o[i % o.length].click(); await sleep(150); } },
    shot: async function () { for (var i = 0; i < 9; i++) { await until(function () { return G().shot.ring() < 0.05; }, 4000); G().shot.hit(); await sleep(100); } },
    lawn: async function () { var L = G().lawn; for (var y = 0; y < L.ROWS && !over(); y++) { for (var x = 0; x < L.COLS - 1; x++) L.step(y % 2 ? -1 : 1, 0); if (y < L.ROWS - 1) L.step(0, 1); } await sleep(200); if (!over()) L.finish(); },
    lanyard: async function () { var c = C(); c.pts.forEach(function (p, i) { p.x = 960 + Math.cos(i / 6 * 6.283) * 380; p.y = 560 + Math.sin(i / 6 * 6.283) * 340; }); G().lanyard.moved(); },
    storm: async function () { [0, 3, 1, 4].forEach(function (i) { G().storm.toggle(i); }); G().storm.storm(); },
    darts: async function () { for (var i = 0; i < 3; i++) { C().ax = 960; C().ay = 500; G().darts.throw(); await sleep(250); if (i === 1 && window.snap) await snap("darts-fly"); await until(function () { return over() || C().darts[i].in; }); } },
    icefish: async function () {
      var I = G().icefish, shots = {};
      while (!over()) {
        var c = C(); if (shots[c.phase] === undefined && window.snap) { shots[c.phase] = 1; await sleep(250); await snap("ice-" + c.phase); }
        if (c.phase === "fish") { var f = c.fish.filter(function (q) { var m = I.mouth(q); return q.dir > 0 ? m < 960 : m > 960; }).sort(function (a, b) { return Math.abs(a.x - 960) - Math.abs(b.x - 960); })[0]; if (f) { c.y = f.y; if (I.near()) I.press(); } }
        else if (c.phase === "reel" && Math.abs(c.mark - c.at) < 0.07) I.press();
        await sleep(16);
      }
    },
    ski: async function () { C().go = true; while (!over()) { var c = C(), g = c.gates.filter(function (g) { return g.passed === null; })[0]; c.drag = g ? { x: g.x } : null; await sleep(40); } },
    latte: async function () { for (var k = 0; k < 2; k++) { var c = C(); c.hold = true; for (var i = 0; i < 40; i++) { c.ax = 950 + (i % 8 < 4 ? 40 : -40); c.ay = 530; await sleep(30); } c.hold = false; G().latte.serve(); await until(function () { return over() || (C() && C().cup === k + 2); }, 4000); } },
    bingo: async function () { while (!over()) { var c = C(); c.card.forEach(function (w, k) { if (c.heard.indexOf(w) >= 0) G().bingo.mark(k); }); await sleep(60); if (!over() && !C().won) G().bingo.next(); await sleep(60); } },
    corn: async function () { for (var i = 0; i < 4 && !over(); i++) { await until(function () { return over() || !C().bag; }); if (over()) break; C().ang = -0.62; C().pow = 0.62 + i * 0.03; G().corn.toss(); await sleep(200); } }
  };
  window.playBooth = async function (kind, shot) {
    var errs = []; addEventListener("error", function (e) { errs.push(e.message + " " + e.lineno); });
    MT.timeScale = 1;
    await until(function () { return MT.mini.active(); }, 5000);
    await sleep(1200);
    if (shot && window.snap) await snap("booth-" + kind + "-start");
    await DRIVE[kind]();
    await sleep(400);
    if (shot && window.snap && !over()) await snap("booth-" + kind + "-mid");
    var ok = await until(over, 30000);
    await sleep(300);
    return { kind: kind, ended: ok, text: document.getElementById("ptext").textContent.slice(0, 160), errs: errs };
  };
})();
