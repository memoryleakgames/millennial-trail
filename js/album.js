/* Millennial Trail: what you keep. Achievements, the album (every ending and city found so far), and the scrapbook:
 * one shareable picture of a finished life. js/game.js hands over what it needs through MT.album.attach. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {}), RU = MT.rules;
  var G = null;   // { data, toast, openSheet, esc }
  var URL_ = "memoryleakgames.com/millennial-trail";

  // ---------- Achievements ----------
  // test(run, records): run may be null (checked from the title or after an ending).
  function uniq(x, i, a) { return a.indexOf(x) === i; }
  var ACH = MT.ACHIEVEMENTS = [
    ["moved", "Moved out", "Leave your hometown", function (r) { return r && r.lived.length > 1; }],
    ["settled", "Forwarding address", "Live in five cities in one life", function (r) { return r && r.lived.filter(uniq).length >= 5; }],
    ["tourist", "Seen it all", "Live in every city, over as many lives as it takes", function (r, rec) { return rec.cities.length >= Object.keys(MT.CITIES).length; }],
    ["plusone", "Plus one", "Meet somebody", function (r) { return r && !!r.partner; }],
    ["parent", "Demoted the plant", "Have a kid", function (r) { return r && r.kids && r.kids.length > 0; }],
    ["bestie", "The group chat", "Have three friends along at once", function (r) { return r && r.friends.length >= 3; }],
    ["comfy", "Comfortable", "Have $10,000", function (r) { return r && r.money >= 10000; }],
    ["card", "The card has been informed", "Owe $2,000", function (r) { return r && r.money <= -2000; }],
    ["fine", "Actually fine", "Reach 100 sanity", function (r) { return r && r.sanity >= 100; }],
    ["nothing", "Freeing", "Own two things or fewer", function (r) { return r && r.chapter > 1 && r.stuff.length <= 2; }],
    ["hoard", "It might be useful", "Own twelve things", function (r) { return r && r.stuff.length >= 12; }],
    ["souvenir", "Gift shop regular", "Own three city souvenirs at once", function (r) { return r && Object.keys(MT.SOUVENIRS).filter(function (c) { return r.stuff.indexOf(MT.SOUVENIRS[c][0]) >= 0; }).length >= 3; }],
    ["green", "Keeps things alive", "Have a thriving plant at 34", function (r) { return r && r.age >= 34 && r.plants.some(function (p) { return p.health >= 95; }); }],
    ["zen", "No burnout", "Reach 34 with no burnout", function (r) { return r && r.age >= 34 && r.burnout === 0; }],
    ["forty", "Forty", "Make it to 40", function (r, rec) { return rec.lives.some(function (l) { return l.age >= 40; }); }],
    ["ends", "What if", "Find five endings", function (r, rec) { return rec.endings.length >= 5; }],
    ["allends", "Every way it goes", "Find every ending", function (r, rec) { return rec.endings.length >= Object.keys(MT.ENDINGS).length; }]
  ];
  function check() {
    if (!G) return;
    var d = G.data(), rec = d.records; if (!Array.isArray(rec.ach)) rec.ach = [];
    ACH.forEach(function (a) {
      if (rec.ach.indexOf(a[0]) >= 0) return;
      var ok = false; try { ok = a[3](d.run, rec); } catch (e) {}
      if (ok) { rec.ach.push(a[0]); G.toast("★ " + a[1] + ": " + a[2].charAt(0).toLowerCase() + a[2].slice(1) + "."); MT.sfx.star(); }
    });
  }

  // ---------- The album ----------
  // Thumbnails come from one sheet (images/thumbs.webp, tools/thumbs.py): endings first, then cities, six across.
  function thumb(i, on) { return "<span class='th" + (on ? "" : " off") + "' style='background-position:" + (i % 6) * 20 + "% " + Math.floor(i / 6) * 25 + "%'></span>"; }
  function tiles(ids, from, have, name, none) {
    return "<div class='tiles'>" + ids.map(function (id, i) {
      var on = have.indexOf(id) >= 0;
      return "<figure>" + thumb(from + i, on) + "<figcaption>" + (on ? G.esc(name(id)) : none) + "</figcaption></figure>";
    }).join("") + "</div>";
  }
  function open() {
    var rec = G.data().records, E = Object.keys(MT.ENDINGS), C = Object.keys(MT.CITIES), ach = rec.ach || [];
    function city(c) { return (MT.CITIES[c] || { name: c }).name; }
    function count(n, all) { return "<span class='fine'>" + n + " of " + all + "</span>"; }
    var el = document.getElementById("albumin");
    el.innerHTML = "<p><b>Best score " + rec.best + "</b></p>" +
      "<h3>Endings " + count(rec.endings.length, E.length) + "</h3>" + tiles(E, 0, rec.endings, function (id) { return MT.ENDINGS[id].name; }, "Not found yet") +
      "<h3>Cities " + count(rec.cities.length, C.length) + "</h3>" + tiles(C, E.length, rec.cities, city, "Never lived here") +
      "<h3>Achievements " + count(ach.length, ACH.length) + "</h3><ul class='ach'>" + ACH.map(function (a) {
        var on = ach.indexOf(a[0]) >= 0; return "<li class='" + (on ? "on" : "") + "'><b>" + (on ? "★ " : "☆ ") + G.esc(a[1]) + "</b><br>" + G.esc(a[2]) + (on ? "<span class='sr'> (done)</span>" : "") + "</li>";
      }).join("") + "</ul>" +
      (rec.lives.length ? "<h3>Past lives</h3><ul class='ach'>" + rec.lives.slice(-10).reverse().map(function (l) {
        return "<li class='on'><b>" + G.esc(l.name) + ": " + G.esc((MT.ENDINGS[l.ending] || { name: "A life" }).name) + "</b><br>" + G.esc((l.cities || []).map(city).join(" → ")) + " · " + l.score + "</li>";
      }).join("") + "</ul>" : "");
    G.openSheet("album");
    document.getElementById("album").scrollTop = 0;
  }

  // ---------- The diary ----------
  // As a life goes by, the moments that mattered get written down (run.diary). The scrapbook picks the biggest.
  function note(r, ev, fx, text) {
    if (!r || !text || ev.id === "quiet") return;
    if (!Array.isArray(r.diary)) r.diary = [];
    var w = fx.partner || fx.flag === "expecting" ? 60 : fx.flag || fx.lean ? 12 : 0;
    for (var k in fx) if (typeof fx[k] === "number") w += Math.min(20, Math.abs(k === "money" ? fx[k] / 80 : fx[k]));
    var line = (text.match(/^.*?[.!?]['"’”]?(?=\s|$)/) || [text])[0];
    if (line.length > 92) return;
    r.diary.push({ a: r.age, c: r.city, t: line, w: Math.round(w) });
    if (r.diary.length > 40) { var low = 0; r.diary.forEach(function (d, i) { if (d.w < r.diary[low].w) low = i; }); r.diary.splice(low, 1); }
  }
  // The best few, at most one from each age until we run out, in order.
  function best(r, n) {
    var left = (r.diary || []).slice().sort(function (a, b) { return b.w - a.w; }), out = [], ages = {};
    [0, 1].forEach(function (round) { left.forEach(function (d) { if (out.length < n && out.indexOf(d) < 0 && (round || !ages[d.a])) { ages[d.a] = 1; out.push(d); } }); });
    return out.sort(function (a, b) { return a.a - b.a; });
  }

  // ---------- The scrapbook ----------
  var page = null, caption = "";
  function el(id) { return document.getElementById(id); }
  function need(keys) {   // wait for these pictures (or give up after six seconds)
    var t0 = Date.now(); keys = keys.filter(function (k) { return !!(MT.ART || {})[k]; });
    return new Promise(function (done) {
      (function poll() { if (keys.filter(function (k) { return !MT.stage.img(k); }).length === 0 || Date.now() - t0 > 6000) done(); else setTimeout(poll, 120); })();
    });
  }
  function seeded(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
  function scrapbook(L) {   // L: { run, ending, name, line, score, cities, actors }
    var c = el("scrapc"), x = c.getContext("2d"), W = c.width = 1080, H = c.height = 1350, A = MT.ART || {}, i;
    page = null; caption = "Millennial Trail: " + L.name + ". Score " + L.score + ".";
    var looks = L.actors.map(function (a) { return frame(a.look, L.run.chapter, a.mood || "happy"); }), pet = "pet-" + L.run.pet.kind;
    x.fillStyle = "#C9A97A"; x.fillRect(0, 0, W, H);
    el("scrapmsg").textContent = "Gluing things down…";
    G.openSheet("scrap");
    return need(["end-" + L.ending, pet].concat(looks, L.cities.map(function (id) { return "street-" + id + "-summer"; }))).then(function () {
      // Kraft paper, with flecks and a darker edge.
      x.fillStyle = "#D2B483"; x.fillRect(0, 0, W, H);
      for (i = 0; i < 1500; i++) { x.fillStyle = seeded(i) < 0.5 ? "rgba(90,60,25,.10)" : "rgba(255,240,210,.14)"; x.fillRect(seeded(i + 3000) * W, seeded(i + 6000) * H, 2 + seeded(i + 9000) * 7, 1.5); }
      var g = x.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.78); g.addColorStop(0, "rgba(70,40,10,0)"); g.addColorStop(1, "rgba(70,40,10,.35)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.textBaseline = "middle"; x.fillStyle = "#2E2013";
      hand(L.run.you.name + "'s life, " + RU.START_AGE + " to " + L.run.age, W / 2, 70, 78, W - 120);
      // The ending, big, with the people cut out and stuck over the bottom of it.
      photo("end-" + L.ending, W / 2, 366, 760, 428, -0.012, L.name, 44);
      var ph = 300, wid = looks.map(function (k, n) { var a = A[k] || { w: 1, h: 2 }; return ph * MT.kidScale(L.actors[n].look) * a.w / a.h; }), sum = wid.reduce(function (p, q) { return p + q; }, 0);
      var gap = Math.min(16, (660 - sum) / Math.max(1, wid.length)), px = W / 2 - (sum + gap * (wid.length - 1)) / 2;
      looks.forEach(function (k, n) { cut(k, px + wid[n] / 2, 578, ph * MT.kidScale(L.actors[n].look)); px += wid[n] + gap; });
      // Every city.
      var k = L.cities.length, cw = Math.min(230, (W - 60) / k + 14);
      L.cities.forEach(function (id, n) {
        photo("street-" + id + "-summer", W / 2 + (n - (k - 1) / 2) * Math.min(cw + 16, (W - 70 - cw) / Math.max(1, k - 1)), 790 + (n % 2) * 22, cw - 20, (cw - 20) * 0.64, (seeded(n + 11) - 0.5) * 0.12, MT.CITIES[id].name, 27, true);
      });
      // What happened, in handwriting on lined paper.
      var m = best(L.run, 4); if (!m.length) m = [{ a: L.run.age, t: L.line }];
      x.save(); x.translate(W / 2, 1086); x.rotate(-0.008);
      x.fillStyle = "rgba(40,20,0,.3)"; x.fillRect(-452, -132, 920, 290); x.fillStyle = "#FBF7EA"; x.fillRect(-460, -140, 920, 290);
      x.strokeStyle = "rgba(80,130,190,.35)"; x.lineWidth = 2; for (i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-460, -78 + i * 66); x.lineTo(460, -78 + i * 66); x.stroke(); }
      x.strokeStyle = "rgba(220,80,80,.4)"; x.beginPath(); x.moveTo(-370, -140); x.lineTo(-370, 150); x.stroke();
      m.forEach(function (d, n) { x.fillStyle = "#7A3E1E"; hand(String(d.a), -438, -100 + n * 66, 40, 60, "left"); x.fillStyle = "#2A2A3A"; hand(d.t, -352, -100 + n * 66, 36, 790, "left"); });
      x.restore(); tape(W / 2 - 420, 950, -0.5); tape(W / 2 + 420, 944, 0.5);
      cut(pet, W - 120, 1322, 150);
      x.fillStyle = "#2E2013"; hand("Score " + L.score, 60, 1296, 48, 300, "left");
      x.font = "700 27px Rubik, sans-serif"; x.textAlign = "center"; x.fillText(URL_, W / 2, 1300);
      page = c; el("scrapmsg").textContent = "";
    });
    function frame(look, ch, mood) { var b = "pup-" + look, ag = ch >= 6 ? "-38" : ch === 5 ? "-34" : ch >= 3 ? "-30" : ch === 2 ? "-26" : ""; if (/^k\d/.test(look) || !A[b + ag]) ag = ""; return A[b + ag + "-" + mood] ? b + ag + "-" + mood : b + ag; }
    function hand(text, tx, ty, size, max, al) { x.textAlign = al || "center"; do { x.font = size + 'px "Caveat Brush", Rubik, cursive'; size -= 2; } while (size > 14 && x.measureText(text).width > max); x.fillText(text, tx, ty); }
    function tape(tx, ty, rot) { x.save(); x.translate(tx, ty); x.rotate(rot); x.fillStyle = "rgba(250,236,180,.72)"; x.fillRect(-62, -18, 124, 36); x.restore(); }
    function photo(key, cx, cy, w, h, rot, name, size, small) {
      var b = small ? 10 : 20, foot = small ? 40 : 70, im = MT.stage.img(key), a = A[key];
      x.save(); x.translate(cx, cy); x.rotate(rot);
      x.fillStyle = "rgba(40,20,0,.35)"; x.fillRect(-w / 2 - b + 8, -h / 2 - b + 9, w + b * 2, h + b + foot);
      x.fillStyle = "#FBF8EF"; x.fillRect(-w / 2 - b, -h / 2 - b, w + b * 2, h + b + foot);
      if (im) { var s = Math.max(w / a.w, h / a.h), sw = w / s, sh = h / s; x.drawImage(im, (a.w - sw) / 2, (a.h - sh) / 2, sw, sh, -w / 2, -h / 2, w, h); } else { x.fillStyle = "#B8A88A"; x.fillRect(-w / 2, -h / 2, w, h); }
      x.fillStyle = "#2A2A3A"; hand(name, 0, h / 2 + foot / 2, size, w);
      x.translate(0, -h / 2 - b); x.restore();
      x.save(); x.translate(cx, cy); x.rotate(rot); tape(0, -h / 2 - b, (seeded(w + cx) - 0.5) * 0.3); x.restore();
    }
    function cut(key, cx, floor, h) {   // a paper cut-out: a white edge all around
      var im = MT.stage.img(key), a = A[key]; if (!im) return; var w = h * a.w / a.h;
      x.save(); x.shadowColor = "#FFFFFF"; x.shadowBlur = 6; for (var q = 0; q < 4; q++) x.drawImage(im, cx - w / 2, floor - h, w, h);
      x.restore(); x.drawImage(im, cx - w / 2, floor - h, w, h);
    }
  }
  function blob() { return new Promise(function (ok, no) { if (!page) return no(); try { page.toBlob(function (b) { if (b) ok(b); else no(); }, "image/png"); } catch (e) { no(e); } }); }
  function say(t) { el("scrapmsg").textContent = t; }
  function saveIt() {
    blob().then(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "millennial-trail.png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 9000); })
      .catch(function () { say("Saving doesn't work here. Try a screenshot."); });
  }
  function shareIt() {
    var text = caption + " https://" + URL_ + "/";
    function words() {
      if (navigator.share) return navigator.share({ text: text }).catch(function () {});
      if (navigator.clipboard) return navigator.clipboard.writeText(text).then(function () { say("Copied a link to share. Save picture keeps the page itself."); }).catch(function () { say("Sharing doesn't work here. Try Save picture."); });
    }
    if (!navigator.canShare) return words();
    blob().then(function (b) {
      var f = new File([b], "millennial-trail.png", { type: "image/png" });
      if (navigator.canShare({ files: [f] })) return navigator.share({ files: [f], text: text }).catch(function () {});
      return words();
    }).catch(words);
  }

  MT.album = {
    attach: function (g) { G = g; el("scrapsave").addEventListener("click", saveIt); el("scrapshare").addEventListener("click", shareIt); },
    open: open, check: check, note: note, best: best, scrapbook: scrapbook
  };
})();
