/* Millennial Trail: the car radio. Optional company on the drive. Tune between fuzzy stations with the
 * preset buttons, a drag, or Q/E (bumpers on a controller); find your song for a little sanity, once a leg.
 * All sound is synthesized: static is filtered noise, songs are tiny note loops, talk is mumbling blips. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});
  var LO = 88, HI = 108;
  // Where the display window and the button row sit on the compact radio art, as fractions of its size.
  var D = { x: 0.267, y: 0.302, w: 0.488, h: 0.332 }, B = { x: 0.3, y: 0.72, w: 0.4, h: 0.14 };
  // Seek: -1 the next station down, +1 the next one up, 0 the next station playing a song.
  function seek(dir) {
    var n = STATIONS.length, i = STATIONS.indexOf(nearest());
    if (dir) { var near = Math.abs(STATIONS[i].f - st.f) < 0.15; i = dir > 0 ? (near || STATIONS[i].f < st.f ? i + 1 : i) : (near || STATIONS[i].f > st.f ? i - 1 : i); }
    else { do { i = (i + 1) % n; } while (STATIONS[i].kind !== "song"); }
    st.f = STATIONS[(i + n) % n].f;
  }
  var STATIONS = [
    { f: 88.5, kind: "talk", lines: ["Caller: is rent a feeling?", "Today: should you text back?", "A man calls in about his lawn. For an hour."] },
    { f: 91.9, kind: "song", key: 0, lines: ["♪ Soft hits your parents liked", "♪ That one from the mall"] },
    { f: 96.3, kind: "news", lines: ["Traffic: a mattress on the interstate.", "Weather: hot, then hotter.", "Gas is up. So is everything."] },
    { f: 99.1, kind: "song", key: 1, lines: ["♪ A song you're sick of", "♪ Still the song you're sick of"] },
    { f: 103.5, kind: "ad", lines: ["MATTRESS SALE! Everything must go!", "Buy one cactus, get one cactus.", "Lawyers who will probably call back."] },
    { f: 106.7, kind: "song", key: 2, lines: ["♪ A one-hit wonder, again", "♪ The DJ says this one's a classic"] }
  ];
  var SONGS = [[60, 64, 67, 72, 67, 64, 62, 65, 64, 60, 62, 55], [57, 57, 64, 62, 60, 59, 57, 55, 57, 60, 59, 57], [62, 66, 69, 74, 73, 69, 66, 64, 66, 69, 71, 69]];
  var st = { on: false, f: 91.9, drag: null, hold: 0, songKey: null, cap: 0, capT: 0, rect: null };
  var hook = { run: function () { return null; }, leg: function () { return ""; }, song: function () {} };
  var audio = null;

  function nearest() {
    var best = STATIONS[0];
    STATIONS.forEach(function (s) { if (Math.abs(s.f - st.f) < Math.abs(best.f - st.f)) best = s; });
    return best;
  }
  function clarity(s) { return Math.max(0, 1 - Math.abs(s.f - st.f) / 0.6); }
  function mine() { var r = hook.run(), songs = STATIONS.filter(function (s) { return s.kind === "song"; }); return songs[r ? Math.abs(r.seed || 0) % songs.length : 0]; }
  function soundOn() { var s = ML.input.settings.get(); return s.sound !== false; }
  function vol() { var s = ML.input.settings.get(); return s.volume == null ? 0.8 : s.volume; }

  function ensure() {
    if (audio) return audio;
    var a = MT.sfx && MT.sfx.unlock && MT.sfx.unlock(); if (!a) return null;
    var len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = a.createBufferSource(); src.buffer = buf; src.loop = true;
    var bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2200; bp.Q.value = 0.7;
    var nG = a.createGain(), mG = a.createGain(); nG.gain.value = 0; mG.gain.value = 0;
    src.connect(bp); bp.connect(nG); nG.connect(a.destination); mG.connect(a.destination); src.start();
    audio = { a: a, nG: nG, mG: mG, next: 0, step: 0 };
    return audio;
  }
  function note(f, t0, d, type, g) {
    var a = audio.a, o = a.createOscillator(), v = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(g, t0 + 0.015); v.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(v); v.connect(audio.mG); o.start(t0); o.stop(t0 + d + 0.02);
  }
  function play(active) {
    var playing = active && st.on && soundOn();
    if (!playing && !audio) return;
    if (!ensure()) return;
    var a = audio.a, s = nearest(), c = clarity(s), now = a.currentTime;
    audio.nG.gain.setTargetAtTime(playing ? (1 - c) * 0.035 * vol() + 0.004 : 0, now, 0.05);
    audio.mG.gain.setTargetAtTime(playing ? (0.25 + c * 0.75) * vol() : 0, now, 0.05);
    if (!playing || c < 0.05) { audio.next = Math.max(audio.next, now); return; }
    if (audio.next < now) audio.next = now + 0.02;
    while (audio.next < now + 0.3) {
      var t0 = audio.next, k = audio.step++;
      if (s.kind === "song") { var m = SONGS[s.key][k % SONGS[s.key].length]; note(440 * Math.pow(2, (m - 69) / 12), t0, 0.3, "triangle", 0.09); if (k % 2 === 0) note(440 * Math.pow(2, (m - 81) / 12), t0, 0.5, "sine", 0.05); audio.next += 0.32; }
      else if (s.kind === "ad") { note(220 + Math.random() * 200, t0, 0.07, "square", 0.03); audio.next += 0.09 + Math.random() * 0.06; }
      else { note(140 + Math.random() * 120, t0, 0.1 + Math.random() * 0.08, "sine", 0.07); audio.next += 0.14 + Math.random() * 0.12 + (Math.random() < 0.12 ? 0.4 : 0); }
    }
  }
  function tune(dir) {
    st.on = true;
    var list = STATIONS.slice().sort(function (a, b) { return a.f - b.f; }), pick = null;
    if (dir > 0) pick = list.filter(function (s) { return s.f > st.f + 0.05; })[0] || list[0];
    else pick = list.filter(function (s) { return s.f < st.f - 0.05; }).pop() || list[list.length - 1];
    st.f = pick.f; st.cap = 0; st.capT = 0; MT.sfx.tick();
  }

  MT.radio = {
    attach: function (h) { hook = h; },
    get on() { return st.on; },
    // Each frame: active while a leg is under way (not paused by a sheet or event).
    frame: function (dt, active, input) {
      if (active && input) { if (input.pressed("next")) tune(1); if (input.pressed("prev")) tune(-1); }
      play(active);
      if (!active || !st.on) { st.hold = 0; return; }
      if ((st.capT += dt) > 3.5) { st.capT = 0; st.cap++; }
      var s = nearest();
      if (s === mine() && clarity(s) > 0.85) {
        st.hold += dt;
        var leg = hook.leg();
        if (st.hold > 2 && st.songKey !== leg) { st.songKey = leg; hook.song(); }
      } else st.hold = 0;
    },
    stop: function () { play(false); },
    // What's on, for the people in the car to have opinions about: talk, song, news, ad, or null.
    playing: function () { if (!st.on) return null; var s = nearest(); return clarity(s) < 0.4 ? "static" : s === mine() ? "yours" : s.kind; },
    // Drawn by the road scene, bottom-left of whatever part of the scene is on screen.
    draw: function (cx, H, leftX, helpers) {
      // The compact dash radio: a power knob on the left, the display, three buttons (seek down, songs, seek up).
      var w = 380, a = (MT.ART || {})["stereo-mini"] || { w: 800, h: 248 }, h = w * a.h / a.w, x = leftX + 30, y = H - h - 26;
      st.rect = { x: x, y: y, w: w, h: h };
      if (!helpers.drawImg("stereo-mini", x, y, w, h)) { cx.fillStyle = "#1E1E1E"; cx.fillRect(x, y, w, h); }
      var lx = x + w * D.x, ly = y + h * D.y, lw = w * D.w, lh = h * D.h;
      cx.save(); cx.beginPath(); cx.rect(lx, ly, lw, lh); cx.clip();
      if (!st.on) {
        cx.fillStyle = "rgba(4,20,8,.78)"; cx.fillRect(lx, ly, lw, lh);
        helpers.label("tap for radio", lx + lw / 2, ly + lh / 2, 18, "rgba(150,230,140,.75)", "center", 700);
      } else {
        var s = nearest(), c = clarity(s), lines = c < 0.4 ? ["~ static ~"] : s === mine() ? ["♪ THIS IS YOUR SONG"] : s.lines;
        helpers.label(st.f.toFixed(1) + " FM", lx + 8, ly + lh * 0.3, 18, "#0B2A10", "left", 800);
        var text = lines[st.cap % lines.length];
        cx.font = "700 14px Rubik, system-ui, sans-serif";
        var tw = cx.measureText(text).width, off = tw > lw - 16 ? (st.capT * 50) % (tw + 40) : 0;
        helpers.label(text, lx + 8 - off, ly + lh * 0.75, 14, "#0B2A10", "left", 700);
        if (off) helpers.label(text, lx + 8 - off + tw + 40, ly + lh * 0.75, 14, "#0B2A10", "left", 700);
      }
      cx.restore();
      if (st.on) {   // little marks on the three buttons
        ["◀", "♪", "▶"].forEach(function (g, i) { helpers.label(g, x + w * (B.x + B.w * (i + 0.5) / 3), y + h * (B.y + B.h / 2), 14, "rgba(230,225,210,.8)", "center", 700); });
      }
    },
    // Returns true when the tap was on the stereo (so nothing else takes it).
    pointer: function (type, p) {
      var r = st.rect;
      if (type === "down") {
        if (!r || p.x < r.x || p.x > r.x + r.w || p.y < r.y || p.y > r.y + r.h) return false;
        var rx = (p.x - r.x) / r.w, ry = (p.y - r.y) / r.h;
        MT.sfx.unlock();
        if (!st.on) { st.on = true; MT.sfx.tick(); return true; }
        if (rx < D.x - 0.04) { st.on = false; MT.sfx.tick(); return true; }
        if (ry > B.y - 0.05 && rx > B.x - 0.03 && rx < B.x + B.w + 0.03) {
          var i = Math.max(0, Math.min(2, Math.floor((rx - B.x) / (B.w / 3)))); seek(i === 0 ? -1 : i === 2 ? 1 : 0); st.cap = 0; MT.sfx.tick(); return true;
        }
        st.drag = { x: p.x, f: st.f }; return true;
      }
      if (type === "move" && st.drag) { st.f = Math.max(LO, Math.min(HI, st.drag.f + (p.x - st.drag.x) / r.w * 10)); return true; }
      if (type === "up" && st.drag) { st.drag = null; return true; }
      return false;
    }
  };
})();
