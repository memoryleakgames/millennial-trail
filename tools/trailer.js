/* The launch trailer: plays a 32-second script on the real stage, frame by frame, and posts every frame and the
 * soundtrack to a little local server that saves them (tools/trailer_server.py <folder>), then ffmpeg joins them.
 * Use: open /?mini=ski in a 1920x1080 window with the server running, load this file, then  trailer()  in the console. */
(function () {
  "use strict";
  var FPS = 30, BAR = 2.5, W = 1920, H = 1080, TO = "http://localhost:8252/";
  var sl = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var VT = null, real = performance.now.bind(performance);
  async function post(name, blob) { await fetch(TO + name, { method: "POST", body: blob }); }

  window.trailer = async function (o) {
    o = o || {};
    var A = ["k1"], you = "you1", st = MT.stage, S = window.trailerState = { done: 0, of: 0, finished: false };
    window.requestAnimationFrame = function () { return 0; };   // the game's own loop stops; we turn the crank
    await sl(60);
    ["panel", "hud", "title"].forEach(function (id) { document.getElementById(id).hidden = true; });
    MT.mini.stop(); document.body.classList.remove("mini", "side", "keep", "folded");
    performance.now = function () { return VT === null ? real() : VT; };
    var pet = "dog", plant = MT.debug.run().plants[0], stuff = ["mattress", "couch", "records", "lamp", "poster", "tv", "bike", "guitar"].filter(function (k) { return MT.STUFF[k]; });
    function room(key, o2) { return function () { document.getElementById("panel").hidden = true; return st.set(Object.assign({ type: "room", key: key, focus: 0.5, full: true, pet: pet, plant: plant }, o2)); }; }
    function street(city, season) { return function () { return st.set({ type: "street", city: city, season: season, sel: -1, focus: 0.5, full: true, bare: true, done: [] }); }; }
    function road(biome, car, sky, light, dist) { return function () { return st.set({ type: "road", biome: biome, dist: dist, speed: 1, carKind: car, sky: sky, light: light, focus: 0.45, driver: you, riders: {}, full: true, variant: 1, _go: true }); }; }
    function mini(kind) { return function () { MT.mini.start(kind, MT.debug.mctx(), function () {}); document.getElementById("panel").hidden = true; document.body.classList.remove("side"); return st.scene; }; }
    var SHOTS = [
      { go: function () { return st.set({ type: "title", full: true }); }, logo: 1, z: [1, 1.05] },
      { go: room("home-hometown", { items: stuff, actors: [{ look: you, x: 0.45 }] }), cap: "You're 22. You live in your old bedroom." },
      { go: road("plains", "hatch", "blue", "day", 1200), cap: "So you pack the car and go." },
      { go: street("rustwater", "summer"), cap: "Pick a city." },
      { go: room("work-startupbay", { actors: [{ look: you, x: 0.4 }, { look: "boss", x: 0.62 }], pet: null, plant: null }), cap: "Get a job, technically." },
      { go: mini("ski"), cap: "Try things.", mini: 1 },
      { go: road("desert", "van", "pink", "golden", 5200), cap: "Move again." },
      { go: street("saltair", "summer") },
      { go: room("home-saltair", { items: stuff.slice(0, 6), actors: [{ look: you, x: 0.36 }, { look: "p1", x: 0.6 }] }), cap: "Fall in love. Keep the couch." },
      { go: road("mountains", "van", "night", "night", 3300), cap: "Sleep when you get there." },
      { go: street("pinepeak", "winter") },
      { go: function () { return st.set({ type: "end", ending: "found", cities: ["hometown", "collegeville", "rustwater", "saltair", "drywells", "pinepeak"], actors: [{ look: you }, { look: "p1" }, { look: "f1" }, { look: "f2" }], pet: pet, plant: plant, focus: 0.5, full: true }); }, cap: "Nobody dies. You might burn out.", cy: 950, cx: 1330 },
      { go: function () { return st.set({ type: "title", full: true }); }, logo: 2, url: 1, z: [1.06, 1] }
    ];
    if (o.only) SHOTS = o.only.map(function (n) { return SHOTS[n]; });
    // First, everything has to be loaded.
    for (var k of SHOTS) { MT.mini.stop(); document.body.classList.remove("mini"); k.go(); st.frame(0.03); for (var i = 0; i < 80; i++) { await sl(60); st.frame(0.03); if (!st.loading && i > 12) break; } }
    var logo = new Image(); logo.src = "art/sign-logo.webp"; await logo.decode();
    await document.fonts.load("800 60px Rubik");
    var out = document.createElement("canvas"); out.width = W; out.height = H; var x = out.getContext("2d"), c = document.getElementById("c");
    var per = Math.round(BAR * FPS), n = o.at || 0; S.of = SHOTS.length * per; VT = real();
    var from = o.still ? Math.round(per * 0.6) : 0;
    for (var s = 0; s < SHOTS.length; s++) {
      var sh = SHOTS[s]; MT.mini.stop(); document.body.classList.remove("mini"); VT = null; var sc = sh.go();
      for (i = 0; i < 200; i++) { st.frame(1 / FPS); if (!st.loading && i > 10) break; await sl(30); }
      VT = real(); sc = sh.go();
      for (var f = 0; f < per; f++) {
        VT += 1000 / FPS; var p = f / per;
        if (sc._go) sc.dist += 1 / FPS * 520;
        if (sh.mini) { var mc = MT.mini._test.cur(), g = mc.gates.filter(function (q) { return q.passed === null; })[0]; mc.go = true; mc.drag = { x: g.x }; }   // ski it well
        if (sh.mini) MT.mini.update(1 / FPS, MT.trailerInput);
        st.frame(1 / FPS);
        if (o.still && f !== from) continue;
        var z = sh.z ? sh.z[0] + (sh.z[1] - sh.z[0]) * p : 1 + 0.03 * p;
        x.imageSmoothingQuality = "high"; x.drawImage(c, (W - W * z) / 2, (H - H * z) / 2, W * z, H * z);
        if (sh.logo) { var lw = 700 * (sh.logo === 2 ? 1.12 : 1), lh = lw * logo.height / logo.width, drop = Math.min(1, f / 14); drop = 1 - Math.pow(1 - drop, 3); x.drawImage(logo, 1010, -lh + (lh + 60) * drop, lw, lh); }
        if (sh.url) words(x, "Play free in your browser", 850, Math.min(1, Math.max(0, (f - 10) / 8)), 54, 1390), words(x, "memoryleakgames.com", 965, Math.min(1, Math.max(0, (f - 16) / 8)), 54, 1390);
        if (sh.cap) words(x, sh.cap, sh.cy || 110, Math.min(1, f / 7), 64, sh.cx);
        if (s === SHOTS.length - 1 && f > per - 12 && !o.only) { x.fillStyle = "rgba(0,0,0," + (f - per + 12) / 12 + ")"; x.fillRect(0, 0, W, H); }
        await post("f" + String(n++).padStart(4, "0") + ".jpg", await new Promise(function (r) { out.toBlob(r, "image/jpeg", 0.92); }));
        S.done = n;
      }
    }
    if (!o.still && !o.only) {
      var len = SHOTS.length * BAR, ac = new OfflineAudioContext(2, Math.ceil(len * 44100), 44100);
      MT.music.render(ac, "theme", SHOTS.length);
      await post("music.wav", wav(await ac.startRendering()));
    }
    S.finished = true;
  };
  MT.trailerInput = { pressed: function () { return false; }, down: function () { return false; }, held: function () { return false; }, move: function () { return { x: 0, y: 0 }; }, axis: function () { return 0; }, update: function () {}, rumble: function () {} };
  // A caption card: paper, black outline, hard shadow.
  function words(x, text, y, a, size, mid) {
    var M = mid || W / 2;
    if (a <= 0) return;
    x.save(); x.font = "800 " + size + "px Rubik, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    var w = x.measureText(text).width + 64, h = size * 1.7, yy = y + (1 - a) * 40; x.globalAlpha = a;
    x.fillStyle = "#000"; x.fillRect(M - w / 2 + 8, yy - h / 2 + 8, w, h); x.fillStyle = "#FAF7F0"; x.fillRect(M - w / 2, yy - h / 2, w, h);
    x.strokeStyle = "#000"; x.lineWidth = 5; x.strokeRect(M - w / 2, yy - h / 2, w, h); x.fillStyle = "#1E2328"; x.fillText(text, M, yy + 4); x.restore();
  }
  function wav(b) {
    var L = b.getChannelData(0), R = b.getChannelData(1), v = new DataView(new ArrayBuffer(44 + L.length * 4)), i, pk = 0.01;
    for (i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); var g = 0.85 / pk;
    function s(o, t) { for (var j = 0; j < t.length; j++) v.setUint8(o + j, t.charCodeAt(j)); }
    s(0, "RIFF"); v.setUint32(4, 36 + L.length * 4, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, L.length * 4, true);
    for (i = 0; i < L.length; i++) { v.setInt16(44 + i * 4, L[i] * g * 32767, true); v.setInt16(46 + i * 4, R[i] * g * 32767, true); }
    return new Blob([v]);
  }
})();
