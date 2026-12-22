/* Test helper: plays a whole life by picking random choices, and can save canvas snapshots
 * (with the frame's panels sketched on top) to a local snapshot server on port 8251.
 * Load it in the console: var s = document.createElement("script"); s.src = "test/autoplay.js"; document.body.appendChild(s);
 * then: await autoplay({ shots: "p_" })   or   await autoplay({})  (no snapshots) */
(function () {
  window.snap = async function (name) {
    MT.stage.frame(0.016);
    var c = document.getElementById("c"), o = document.createElement("canvas");
    o.width = innerWidth; o.height = innerHeight;
    var x = o.getContext("2d"); x.drawImage(c, 0, 0, innerWidth, innerHeight);
    ["panel", "hud", "title", "menu"].forEach(function (id) {
      var e = document.getElementById(id); if (!e || e.hidden) return;
      var el = id === "title" ? e.querySelector(".titlecard") : e, r = el.getBoundingClientRect();
      x.fillStyle = "rgba(250,247,240,.92)"; x.fillRect(r.x, r.y, r.width, r.height);
      x.strokeStyle = "#000"; x.lineWidth = 2; x.strokeRect(r.x, r.y, r.width, r.height);
      x.fillStyle = "#000"; x.font = "11px sans-serif";
      Array.prototype.filter.call(el.querySelectorAll("button:not([hidden]), h1, h2, p, .where, .m, .who"), function (b) { return b.offsetParent; }).forEach(function (b) {
        var q = b.getBoundingClientRect();
        if (b.tagName === "BUTTON") x.strokeRect(q.x, q.y, q.width, q.height);
        x.fillText(b.textContent.trim().slice(0, 70), q.x + 4, q.y + 13);
      });
    });
    await fetch("http://127.0.0.1:8251/" + name, { method: "POST", body: o.toDataURL("image/jpeg", 0.75) });
    return name;
  };
  // Layout problems on screen now: overlaps between the arcade bar, HUD and panel, and main buttons off screen.
  window.layoutIssues = function () {
    var out = [], vw = innerWidth, vh = innerHeight;
    function r(el) { return el && el.offsetParent !== null && !el.closest("[hidden]") ? el.getBoundingClientRect() : null; }
    function hit(a, b) { return a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; }
    var bar = r(document.querySelector(".ml-arcade")), panel = r(document.getElementById("panel"));
    var hud = Array.prototype.map.call(document.querySelectorAll("#hud > *"), r).filter(Boolean);
    hud.forEach(function (h, i) { if (hit(bar, h)) out.push("arcade bar over HUD " + i); if (hit(panel, h)) out.push("panel over HUD " + i); });
    hud.forEach(function (h, i) { if (h.left < 0 || h.right > vw + 1) out.push("HUD " + i + " off screen"); });
    var main = document.querySelector("#pacts .btn.go") || document.querySelector("#pitems .opt");
    // On wide-screen streets the door buttons are hidden on purpose: you click the buildings.
    if (!document.getElementById("panel").hidden && main && !(document.body.classList.contains("inworld") && main.closest("#pitems.doors"))) {
      var m = main.getBoundingClientRect(), sc = main.closest(".panel");
      var visible = m.bottom <= vh + 1 && m.top >= 0 && m.right <= vw + 1;
      if (!visible) out.push("main button off screen: " + main.textContent.trim().slice(0, 30));
    }
    var t = document.getElementById("title");
    if (!t.hidden) { var tn = document.getElementById("tnew").getBoundingClientRect(); if (tn.bottom > vh || tn.top < 0) out.push("title New life off screen"); }
    return out;
  };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  window.autoplay = async function (o) {
    o = o || {};
    var errs = [], shots = {}, steps = 0, log = [], issues = {};
    addEventListener("error", function (e) { errs.push(e.message + " " + e.lineno); });
    MT.timeScale = o.speed || 10; window.confirm = function () { return true; };
    if (o.shots) { await sleep(500); await snap(o.shots + "title"); }
    document.getElementById("tnew").click(); await sleep(100); if (!document.getElementById("title").hidden) document.getElementById("tnew").click(); await sleep(300);
    if (o.shots) await snap(o.shots + "setup");
    while (steps < (o.max || 1000)) {
      steps++; await sleep(40);
      if (!document.getElementById("title").hidden) break;
      var p = document.getElementById("panel"); if (p.hidden) continue;
      var ti = document.getElementById("ptitle").textContent, st = MT.stage.scene.type;
      var txt = ti + "|" + document.getElementById("ptext").textContent.slice(0, 60);
      if (log[log.length - 1] !== txt) { log.push(txt); if (o.check) { await sleep(120); layoutIssues().forEach(function (i) { issues[i + " @ " + ti.slice(0, 24)] = 1; }); } }
      var key = /^Leg/.test(ti) ? "drive" : /^(Signs|A sign) ahead/.test(ti) ? "signs" : /^Where next/.test(ti) ? "map" : /pick a route/.test(ti) ? "route" :
        /^Pack the/.test(ti) ? "pack" : /^Welcome/.test(ti) ? "arrive" : st === "street" ? "street" : st === "stop" ? "stop" : st === "mini" ? "mini" :
        (st === "room" && !ti) ? "event" : st === "end" ? "end" : null;
      if (o.shots && key && !shots[key]) { shots[key] = 1; await sleep(key === "drive" ? 500 : 250); await snap(o.shots + key); }
      if (/^Pack the/.test(ti)) {
        var pb = Array.prototype.slice.call(document.querySelectorAll("#pacts .btn"));
        var auto = pb.filter(function (b) { return /for me/.test(b.textContent); })[0], done = pb.filter(function (b) { return /Done packing/.test(b.textContent); })[0];
        if (auto && !window.__packed) { window.__packed = 1; auto.click(); } else if (done) { window.__packed = 0; done.click(); }
        continue;
      }
      if (MT.mini.active()) {
        if (/load shifts/.test(ti)) { var lo = Array.prototype.slice.call(document.querySelectorAll("#pitems .opt")); if (!lo.some(function (b) { return b.classList.contains("on"); })) lo.slice(0, 2).forEach(function (b) { b.click(); }); }
        if (/Split the bill/.test(ti)) { var bc = MT.mini._test.cur(); if (bc && bc.dishes) { bc.dishes.forEach(function (d) { if (d.who < 0) d.who = d.right; }); MT.mini._test.games().bill.panel(); } }
        window.__minis = (window.__minis || {}); window.__minis[ti.split(" ·")[0]] = 1;
        var sk = Array.prototype.find.call(document.querySelectorAll("#pacts .btn:not([disabled])"), function (b) { return /neighbor|curb|Pay up|Let the rest|Deal|Next buyer|Close up|Throw|^Roll$|^Fire$/.test(b.textContent); });
        // Any other game: its skip button, which is always the last one before the "?".
        if (!sk) sk = Array.prototype.slice.call(document.querySelectorAll("#pacts .btn:not(#pmore):not([disabled])")).pop();
        if (sk) sk.click(); continue;
      }
      if (/^Leg /.test(ti)) continue;
      if (st === "end") break;
      var acts = Array.prototype.slice.call(document.querySelectorAll("#pacts .btn:not([disabled])"));
      var go = acts.filter(function (b) { return b.classList.contains("go"); })[0];
      var opt = Array.prototype.slice.call(document.querySelectorAll("#pitems .opt:not([disabled])"));
      // The friends screen: tapping a friend renames them, which never ends. Take the button instead.
      if (/friends let themselves in/.test(ti) && go) { go.click(); continue; }
      // The map: flip to a random city first, so a run sees more than the nearest town.
      if (/^Where next\?/.test(ti) && go) {
        var nx = document.querySelectorAll(".postcard .dstep")[1], flips = Math.floor(Math.random() * 6);
        while (nx && flips-- > 0) { nx.click(); await new Promise(function (r) { setTimeout(r, 30); }); nx = document.querySelectorAll(".postcard .dstep")[1]; }
        go = document.querySelector("#pacts .btn.go:not([disabled])"); if (go) go.click(); continue;
      }
      if (opt.length) { opt[Math.floor(Math.random() * opt.length)].click(); continue; }
      if (go) { go.click(); continue; }
    }
    var rec = MT.debug.data().records, last = rec.lives[rec.lives.length - 1];
    return { steps: steps, issues: Object.keys(issues), errs: errs, shots: Object.keys(shots), last: last, log: log.slice(-6) };
  };
})();
