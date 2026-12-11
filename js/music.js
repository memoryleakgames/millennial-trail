/* Millennial Trail: music and the sound of places. The music is recorded loops (music/*.mp3, made with Gemini's Lyria; a tune
 * for the theme, each stretch of road, each town and the ending). Where those can't load (opened from disk, offline), the
 * game plays its own synthesized tunes instead, which use no audio files: guitars are plucked-string models (a burst of noise
 * going round a delay line the length of the string), everything else is oscillators and filtered noise.
 * The theme, one tune per region and an ending; each tune rests now and then so it never nags. Streets, rooms and the
 * road have a quiet background of their own. js/game.js calls MT.music.frame() every frame. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});
  var MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], MIX = [0, 2, 4, 5, 7, 9, 10];

  // ---------- The tunes ----------
  // chords: scale degrees, one a bar. pick: eighth notes of the plucked part (B the bass note, F its fifth, 1-4 chord tones
  // going up, x a strum, . nothing). tune: "degree:beats", - is a rest; 8 is the octave.
  var THEME = "3:1 5:1 5:1.5 6:.5 5:2 2:2 3:1 6:1 6:1.5 5:.5 4:3 -:1 3:1 5:1 8:1.5 7:.5 7:1 6:.5 5:.5 2:2 4:1 6:1 5:1 4:1 3:3 -:1 " +
    "6:1 8:1 8:1.5 6:.5 5:3 3:1 2:1 5:1 7:1.5 6:.5 6:3 -:1 6:.5 6:.5 5:1 4:1 6:1 5:2 3:2 2:1 3:.5 4:.5 2:1 0:1 1:3 -:1";
  var THEME_CHORDS = "1 5 6 4 1 5 4 1 4 1 5 6 4 1 5 1";
  var TRACKS = {
    theme: { bpm: 96, root: 55, scale: MAJ, chords: THEME_CHORDS, pick: "B 3 2 4 F 3 2 3", with: "guitar", lead: "whistle", tune: THEME, bass: 1, brush: "soft" },
    plains: { bpm: 88, root: 50, scale: MAJ, chords: "1 4 1 5 1 4 5 1", pick: "B 2 3 2 F 2 4 3", with: "guitar", lead: "harmonica", bass: 1, brush: "soft",
      tune: "5:1.5 3:.5 5:2 6:1.5 8:.5 6:2 5:1 3:1 2:1 1:1 2:4 5:1.5 3:.5 5:2 6:1 8:1 9:1 8:1 7:1 5:1 6:1 7:1 8:3 -:1" },
    south: { bpm: 108, root: 57, scale: MAJ, chords: "1 1 4 1 1 1 5 1", pick: "1 3 4 2 3 4 1 3", with: "banjo", lead: "fiddle", bass: 1, brush: "train",
      tune: "5:.5 6:.5 8:1 8:.5 9:.5 10:1 9:.5 8:.5 6:1 5:2 6:.5 8:.5 8:1 6:1 5:1 3:3 -:1 5:.5 6:.5 8:1 8:.5 9:.5 10:1 12:1 10:1 9:1 8:1 9:1.5 8:.5 6:1 9:1 8:3 -:1" },
    hills: { bpm: 100, root: 53, scale: MAJ, chords: "2 5 1 6 2 5 1 1", pick: ". x . . . x . x", with: "keys", lead: "keys", bass: 2, brush: "swing", swing: 0.15, seventh: true,
      tune: "6:1.5 5:.5 4:1 6:1 5:2 -:1 2:1 3:1.5 5:.5 7:2 6:3 -:1 4:.5 5:.5 6:1 8:1 6:1 5:1 4:1 2:2 1:1 3:1 5:1 7:1 6:2 5:2" },
    desert: { bpm: 74, root: 52, scale: MIN, chords: "1 1 6 7 1 4 5 1", pick: "B . 2 3 4 . 3 .", with: "guitar", lead: "whistle", bass: 1, pad: 1, brush: "shake",
      tune: "1:2 5:2 4:.5 5:.5 3:3 6:2 5:1 3:1 4:4 1:2 5:2 8:1.5 7:.5 6:2 5:1 4:1 3:1 2:1 1:3 -:1" },
    coast: { bpm: 98, root: 60, scale: MAJ, chords: "1 6 4 5 1 6 5 1", pick: "x . x x . x x .", with: "uke", lead: "marimba", bass: 1, brush: "shake",
      tune: "5:.5 5:.5 6:1 5:1 3:1 3:1 1:1 1:2 4:.5 4:.5 6:1 8:1 6:1 5:3 -:1 5:.5 5:.5 6:1 8:1 9:1 10:1 8:1 6:2 5:1 7:1 6:1 5:1 8:3 -:1" },
    lakes: { bpm: 112, root: 58, beats: 3, scale: MAJ, chords: "1 1 4 1 5 5 1 5 1 1 4 1 5 5 1 1", pick: "B . x . x .", with: "guitar", lead: "harmonica", bass: 1, pad: 1,
      tune: "3:2 5:1 8:3 6:2 8:1 5:3 4:2 5:1 2:3 3:2 4:1 5:3 3:2 5:1 8:3 6:1 8:1 9:1 10:3 9:2 8:1 7:1 6:1 5:1 8:3 -:3" },
    mountains: { bpm: 90, root: 50, scale: MIX, chords: "1 7 4 1 1 4 7 1", pick: "B 3 4 3 2 3 4 3", with: "uke", lead: "flute", bass: 1, pad: 1, brush: "soft",
      tune: "1:1 2:.5 3:.5 5:2 4:1 2:1 0:2 1:.5 2:.5 4:1 6:1 5:.5 4:.5 3:3 -:1 8:1.5 7:.5 5:1 3:1 4:1 6:1 5:.5 4:.5 2:1 2:1 0:1 2:1 4:1 1:3 -:1" },
    end: { bpm: 74, root: 55, scale: MAJ, chords: THEME_CHORDS, pick: "B 2 3 4 3 2 3 2", with: "keys", lead: "flute", tune: THEME, bass: 1, pad: 1 }
  };
  Object.keys(TRACKS).forEach(function (k) {
    var T = TRACKS[k], at = 0;
    T.beats = T.beats || 4; T.chords = T.chords.split(" ").map(Number); T.pick = T.pick.split(" ");
    T.notes = T.tune.split(" ").map(function (s) { var p = s.split(":"), n = { d: p[0] === "-" ? null : +p[0], at: at, len: +p[1] }; at += n.len; return n; });
  });

  // ---------- The band ----------
  var ac = null, out = null, wet = null, amb = null, noise = null, strings = {}, cur = null;
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function settings() { return ML.input.settings.get(); }
  var ON_KEY = "ml.mt.music", on = true;
  try { on = localStorage.getItem(ON_KEY) !== "off"; } catch (e) {}

  function ensure() {
    if (ac) return true;
    var a = MT.sfx.context && MT.sfx.context();   // only once the first tap or key has started the sound
    if (!a || a.state !== "running") return false;
    ac = a;
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    var d = noise.getChannelData(0), i; for (i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    out = ac.createGain(); out.gain.value = 0;
    var comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3;
    out.connect(comp); comp.connect(ac.destination);
    // A small wooden room.
    var len = Math.round(ac.sampleRate * 1.4), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (var c = 0; c < 2; c++) { d = ir.getChannelData(c); for (i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    var rev = ac.createConvolver(); rev.buffer = ir;
    wet = ac.createGain(); wet.gain.value = 0.05; wet.connect(rev); rev.connect(out);
    // The background of a place: one loop of noise through a filter.
    var src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = noise; src.loop = true; g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
    var src2 = ac.createBufferSource(), f2 = ac.createBiquadFilter(), g2 = ac.createGain(); src2.buffer = noise; src2.loop = true; g2.gain.value = 0; f2.type = "highpass"; f2.frequency.value = 2400;
    src2.connect(f2); f2.connect(g2); g2.connect(ac.destination); src2.start(0, 1);
    amb = { f: f, g: g, rain: g2, kind: null, shot: 0 };
    return true;
  }
  // A plucked string.
  function string(kind, m) {
    var key = kind + m; if (strings[key]) return strings[key];
    var K = { guitar: [0.996, 0.5, 2.4], banjo: [0.986, 0.12, 0.9], uke: [0.991, 0.35, 1.2] }[kind];
    var sr = ac.sampleRate, f = hz(m), N = Math.max(8, Math.round(sr / f - 0.5)), len = Math.round(sr * K[2]), b = ac.createBuffer(1, len, sr), y = b.getChannelData(0), last = 0, i;
    for (i = 0; i < N; i++) { var w = Math.random() * 2 - 1; last = last * K[1] + w * (1 - K[1]); y[i] = last; }
    for (i = N; i < len; i++) y[i] = K[0] * 0.5 * (y[i - N] + (i - N - 1 >= 0 ? y[i - N - 1] : 0));
    var peak = 0; for (i = 0; i < len; i++) peak = Math.max(peak, Math.abs(y[i]));
    for (i = 0; i < len; i++) y[i] = y[i] / peak * Math.min(1, (len - i) / (sr * 0.2));
    strings[key] = { b: b, rate: f * (N + 0.5) / sr };
    return strings[key];
  }
  function send(node, dest) { node.connect(dest); node.connect(cur ? cur.wet : wet); }
  function pluck(dest, kind, m, t, g) {
    if (kind === "keys") return keys(dest, m, t, 1.1, g * 0.8);
    var S = string(kind, m), s = ac.createBufferSource(), v = ac.createGain();
    s.buffer = S.b; s.playbackRate.value = S.rate; v.gain.value = g; s.connect(v); send(v, dest); s.start(t);
  }
  function osc(type, f, t, d, env, dest, vib) {
    var o = ac.createOscillator(); o.type = type; o.frequency.value = f;
    if (vib) { var l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = vib[0]; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * vib[1], t + Math.min(0.4, d)); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + d + 0.3); }
    o.connect(env); o.start(t); o.stop(t + d + 0.3); return o;
  }
  function env(t, d, g, attack, release) {
    var v = ac.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + attack); v.gain.setValueAtTime(g, Math.max(t + attack, t + d - 0.02)); v.gain.linearRampToValueAtTime(0, t + d + release); return v;
  }
  function decay(t, d, g) { var v = ac.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.005); v.gain.exponentialRampToValueAtTime(0.0004, t + d); return v; }
  function keys(dest, m, t, d, g) { var v = decay(t, d + 0.5, g); osc("sine", hz(m), t, d + 0.4, v); var v2 = decay(t, 0.25, g * 0.35); osc("sine", hz(m) * 4, t, 0.3, v2); send(v, dest); send(v2, dest); }
  var LEADS = {
    whistle: function (dest, m, t, d, g) { var v = env(t, d * 0.9, g * 0.55, 0.05, 0.12); osc("sine", hz(m + 12), t, d, v, null, [5.2, 0.008]); send(v, dest); },
    flute: function (dest, m, t, d, g) { var v = env(t, d * 0.92, g * 0.6, 0.07, 0.16); osc("triangle", hz(m + 12), t, d, v, null, [4.6, 0.006]); hiss(v, t, d, 2400, 0.05); send(v, dest); },
    harmonica: function (dest, m, t, d, g) {
      var v = env(t, d * 0.9, g * 0.3, 0.06, 0.1), f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1900; f.connect(v);
      osc("sawtooth", hz(m), t, d, f, null, [5, 0.004]); osc("square", hz(m) * 1.004, t, d, f, null, [5, 0.004]); send(v, dest);
    },
    fiddle: function (dest, m, t, d, g) { var v = env(t, d * 0.94, g * 0.3, 0.05, 0.08), f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 2600; f.connect(v); osc("sawtooth", hz(m), t, d, f, null, [5.6, 0.007]); send(v, dest); },
    marimba: function (dest, m, t, d, g) { var v = decay(t, 0.7, g); osc("sine", hz(m + 12), t, 0.7, v); var w = decay(t, 0.09, g * 0.5); osc("sine", hz(m + 12) * 3.9, t, 0.1, w); send(v, dest); send(w, dest); },
    keys: function (dest, m, t, d, g) { keys(dest, m, t, Math.max(0.7, d), g * 0.9); }
  };
  function hiss(dest, t, d, f, g) { var s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; b.type = "bandpass"; b.frequency.value = f; v.gain.value = g; s.connect(b); b.connect(v); v.connect(dest); s.start(t, Math.random() * 2, d + 0.2); }
  function brush(dest, t, g, f) { var s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = decay(t, 0.11, g); s.buffer = noise; b.type = "highpass"; b.frequency.value = f || 4200; s.connect(b); b.connect(v); v.connect(dest); s.start(t, Math.random() * 2, 0.2); }
  function thud(dest, t, g) { var v = decay(t, 0.22, g), o = osc("sine", 95, t, 0.2, v); o.frequency.exponentialRampToValueAtTime(46, t + 0.14); v.connect(dest); }
  function bass(dest, m, t, d, g) { var v = decay(t, Math.max(0.35, d), g); osc("triangle", hz(m), t, d, v); osc("sine", hz(m), t, d, v); v.connect(dest); }

  // ---------- Playing ----------
  function degree(T, d) { var i = d - 1, o = Math.floor(i / 7); return T.scale[i - o * 7] + 12 * o; }
  function start(id, drive) {
    if (cur) { var old = cur; old.g.gain.setTargetAtTime(0, ac.currentTime, 0.5); old.wet.gain.setTargetAtTime(0, ac.currentTime, 0.5); setTimeout(function () { old.g.disconnect(); old.wet.disconnect(); }, 4000); }
    if (!id) { cur = null; return; }
    var g = ac.createGain(), w = ac.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, ac.currentTime, 0.6); g.connect(out); w.gain.value = 1; w.connect(wet);
    cur = { id: id, T: TRACKS[id], g: g, wet: w, step: 0, pass: 0, next: ac.currentTime + 0.35, drive: !!drive };
  }
  // One eighth note of everything.
  function eighth() {
    var T = cur.T, per = T.beats * 2, total = T.chords.length * per, s = cur.step % total, bar = Math.floor(s / per), k = s % per, beat = s / 2, sec = 60 / T.bpm;
    var t = cur.next + (T.swing && k % 2 ? T.swing * sec : 0), jig = function () { return (Math.random() - 0.5) * 0.014; }, dest = cur.g;
    var ch = T.chords[bar], tones = [0, 2, 4].map(function (n) { return T.root + degree(T, ch + n); });
    if (T.seventh) tones.push(T.root + degree(T, ch + 6));
    tones = tones.map(function (m) { return m > T.root + 14 ? m - 12 : m; }).sort(function (a, b) { return a - b; });
    var up = tones.concat(tones.map(function (m) { return m + 12; })), p = T.pick[k % T.pick.length], vel = 0.17 * (k === 0 ? 1.15 : 0.8 + Math.random() * 0.25);
    var lead = cur.pass % 3 !== 0, rest = cur.pass % 5 === 4, i;   // the first time round is only the band; every fifth, only the pick
    if (p === "B") pluck(dest, T.with, tones[0] - 12 < 38 ? tones[0] : tones[0] - 12, t + jig(), vel * 1.15);
    else if (p === "F") pluck(dest, T.with, T.root + degree(T, ch + 4) - 12 < 38 ? T.root + degree(T, ch + 4) : T.root + degree(T, ch + 4) - 12, t + jig(), vel);
    else if (p === "x") for (i = 0; i < Math.min(4, tones.length + 1); i++) pluck(dest, T.with, up[i], t + (k % 4 === 2 ? 3 - i : i) * 0.013, vel * 0.55);
    else if (p !== ".") pluck(dest, T.with, up[Math.min(up.length - 1, +p - 1)], t + jig(), vel * 0.85);
    var low = T.root + degree(T, ch); while (low > 45) low -= 12; while (low < 33) low += 12;
    if (T.bass === 1 && !rest) { if (k === 0) bass(dest, low, t, sec * 1.4, 0.2); else if (k === per / 2 && T.beats === 4) bass(dest, low + (low > 40 ? -5 : 7), t, sec, 0.15); }
    if (T.bass === 2 && !rest && k % 2 === 0) bass(dest, low + [0, degree(T, 3), degree(T, 5), degree(T, 6)][(k / 2) % 4], t, sec * 0.9, 0.16);
    if (T.pad && k === 0) tones.slice(0, 3).forEach(function (m) { var v = env(t, sec * T.beats * 0.95, 0.018, sec * 1.2, 0.8); osc("triangle", hz(m + 12), t, sec * T.beats, v); send(v, dest); });
    var br = rest ? null : T.brush;
    if (br === "soft" && cur.pass > 0) { if (k % 4 === 2) brush(dest, t, 0.035); else if (k % 2) brush(dest, t, 0.012, 7000); }
    if (br === "swing") { if (k % 4 === 2 || k % 2 === 1) brush(dest, t, k % 4 === 2 ? 0.035 : 0.014, 5200); }
    if (br === "train") { brush(dest, t, k % 4 === 2 ? 0.04 : 0.016); if (k % 4 === 0) thud(dest, t, 0.12); }
    if (br === "shake") brush(dest, t, k % 2 ? 0.02 : 0.009, 7500);
    if (cur.drive && !rest) { if (k % 4 === 0) thud(dest, t, 0.16); if (k % 4 === 2) brush(dest, t, 0.05, 2600); }
    if (lead) T.notes.forEach(function (n) {
      if (n.d == null || n.at < beat - 0.001 || n.at >= beat + 0.499) return;
      var m = T.root + degree(T, n.d); if (T.root < 55) m += 12;
      (LEADS[T.lead] || LEADS.whistle)(dest, m, t + (n.at - beat) * sec, n.len * sec, 0.13);
    });
    cur.next += sec / 2; cur.step++;
    if (cur.step % total === 0) { cur.pass++; if (cur.pass % 5 === 0) cur.next += 14; }   // five times round, then a breather
  }

  // ---------- The sound of places ----------
  // [filter, frequency, loudness, how much it swells, swells a second, rain, little sounds]
  var PLACES = {
    town: ["lowpass", 420, 0.008, 0.3, 0.1, 0, "birds"], cold: ["bandpass", 480, 0.010, 0.7, 0.09, 0, null], city: ["lowpass", 260, 0.030, 0.4, 0.13, 0, "traffic"],
    waves: ["lowpass", 620, 0.030, 0.85, 0.12, 0, "gulls"], wind: ["bandpass", 520, 0.016, 0.8, 0.08, 0, null], road: ["lowpass", 170, 0.085, 0.15, 0.3, 0, null], wet: ["lowpass", 200, 0.085, 0.15, 0.3, 0.012, null],
    bar: ["bandpass", 430, 0.016, 0.6, 1.7, 0, "clink"], office: ["lowpass", 190, 0.014, 0.1, 0.2, 0, "keys"], night: ["lowpass", 300, 0.006, 0.3, 0.1, 0, "crickets"]
  };
  function tone(f0, f1, t, d, g, type) { var v = decay(t, d, g), o = osc(type || "sine", f0, t, d, v); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); v.connect(out); if (wet) v.connect(wet); }
  var SHOTS = {
    birds: function (t) { for (var i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) tone(2600 + Math.random() * 900, 3400 + Math.random() * 900, t + i * 0.14, 0.09, 0.012); return 3 + Math.random() * 6; },
    gulls: function (t) { for (var i = 0; i < 3; i++) tone(1500, 950, t + i * 0.28, 0.24, 0.008, "triangle"); return 8 + Math.random() * 10; },
    traffic: function (t) { if (Math.random() < 0.3) { tone(415, null, t, 0.18, 0.006, "square"); } return 7 + Math.random() * 9; },
    clink: function (t) { tone(2300 + Math.random() * 1400, null, t, 0.25, 0.010); return 1.5 + Math.random() * 4; },
    keys: function (t) { for (var i = 0, n = 3 + Math.floor(Math.random() * 6); i < n; i++) brush(out, t + i * (0.09 + Math.random() * 0.07), 0.012, 2800); return 2 + Math.random() * 5; },
    crickets: function (t) { for (var i = 0; i < 3; i++) tone(4300, null, t + i * 0.07, 0.05, 0.007); return 0.9 + Math.random() * 0.9; }
  };
  function placeOf(sc, r) {
    var b = r && r.city && MT.CITIES[r.city] ? MT.CITIES[r.city].biome : "plains";
    if (sc.type === "road") return sc.sky === "storm" ? "wet" : "road";
    if (sc.type === "stop") return /^(motel|diner|truckstop)$/.test(sc.id) ? "night" : sc.biome === "coast" ? "waves" : sc.biome === "desert" || sc.biome === "mountains" ? "wind" : "town";
    if (sc.type === "street") return r && r.city === "saltair" ? "waves" : b === "hills" ? "city" : b === "coast" ? "waves" : b === "desert" || b === "mountains" ? "wind" : sc.season === "winter" ? "cold" : "town";
    if (sc.type === "room") return /^hang/.test(sc.key) ? "bar" : /^work/.test(sc.key) ? "office" : null;
    if (sc.type === "end") return sc.ending === "vanlife" ? "waves" : sc.ending === "cult" ? "night" : null;
    return null;
  }
  // ---------- The recorded loops ----------
  // Name -> how many seconds before it comes round again. Each file runs a little past that, so any stretch exactly that
  // long inside it loops without a seam.
  var LOOPS = {"coast": 76.73195, "desert": 76.8, "end": 64.81093, "hills": 74.80993, "lakes": 68.57152, "mountains": 82.13279, "plains": 62.59864, "south": 83.04751, "t-brickport": 54.82372, "t-capitolflats": 75.42855, "t-collegeville": 60.01134, "t-drizzleton": 71.11109, "t-drywells": 68.57147, "t-hometown": 57.14293, "t-lakeshore": 64.00014, "t-nowherejunction": 63.16819, "t-pinepeak": 83.74753, "t-rustwater": 67.76474, "t-saltair": 52.17406, "t-startupbay": 83.13828, "t-sunsprawl": 65.45442, "t-twangville": 61.42234, "theme": 60.82499};
  var tape = null, going = {}, broken = false, places = {};   // tape: what's playing; places: how far into each tune you'd got
  function loopOf(sc, r) {
    if (sc.type === "end") return "end";
    if (sc.type === "title" || sc.type === "map" || !r) return "theme";
    if (sc.type === "road" || sc.type === "stop") return LOOPS[sc.biome] ? sc.biome : "plains";
    if (sc.type === "mini" && r.phase === "drive" && tape) return tape.id;
    return LOOPS["t-" + r.city] ? "t-" + r.city : "theme";
  }
  function fetchTape(id, then) {
    if (going[id]) return; going[id] = true;
    fetch("music/" + id + ".mp3").then(function (q) { if (!q.ok) throw q.status; return q.arrayBuffer(); })
      .then(function (b) { return new Promise(function (yes, no) { ac.decodeAudioData(b, yes, no); }); })
      .then(function (b) { delete going[id]; then(b); }, function () { delete going[id]; broken = true; setTimeout(function () { broken = false; }, 60000); });
  }
  function stopTape(secs) {
    if (!tape) return; var old = tape; tape = null;
    places[old.id] = (old.at + ac.currentTime - old.since) % LOOPS[old.id];
    old.g.gain.cancelScheduledValues(ac.currentTime); old.g.gain.setTargetAtTime(0, ac.currentTime, secs / 3);
    setTimeout(function () { try { old.s.stop(); } catch (e) {} old.g.disconnect(); }, secs * 1000 + 400);
  }
  function playTape(id, b) {
    stopTape(2);
    var s = ac.createBufferSource(), g = ac.createGain(), L = LOOPS[id], at = places[id] || 0;
    s.buffer = b; s.loop = true; s.loopStart = 0.12; s.loopEnd = 0.12 + L; s.connect(g); g.connect(out);
    g.gain.value = 0; g.gain.setTargetAtTime(1, ac.currentTime, 0.7); s.start(0, 0.12 + at);
    tape = { id: id, s: s, g: g, b: b, at: at, since: ac.currentTime, rest: 0, until: ac.currentTime + L * 3 };
  }
  // Three times round, then half a minute of quiet so it never nags.
  function runTape(id, now) {
    if (tape && tape.id === id) {
      if (now < tape.until) return;
      tape.rest = tape.rest ? 0 : 1; tape.g.gain.setTargetAtTime(tape.rest ? 0 : 1, now, 1.2); tape.until = now + (tape.rest ? 30 : LOOPS[id] * 3);
      return;
    }
    fetchTape(id, function (b) { if (want === id) playTape(id, b); });
  }
  function trackOf(sc, r) {
    if (sc.type === "title" || !r) return sc.type === "end" ? "end" : "theme";
    if (sc.type === "end") return "end";
    if (sc.type === "map") return "theme";
    if (sc.type === "road" || sc.type === "stop") return sc.biome && TRACKS[sc.biome] ? sc.biome : "theme";
    var b = (MT.CITIES[r.city] || {}).biome; return TRACKS[b] ? b : "plains";
  }
  var want = null, wantT = 0;
  function frame(dt, r, radio) {
    if (!ensure()) return;
    var sc = MT.stage.scene, s = settings(), vol = s.sound === false ? 0 : s.volume == null ? 0.8 : s.volume, now = ac.currentTime;
    var quiet = !on || radio || !vol, id = broken ? trackOf(sc, r) : loopOf(sc, r), drive = sc.type === "road";
    out.gain.setTargetAtTime(quiet ? 0 : 0.75 * vol, now, 0.25);
    // Change tunes only once the new place has lasted a moment.
    if (id !== want) { want = id; wantT = 0; } else wantT += dt;
    if (!broken) { if (cur) start(null); if (!quiet && (!tape || wantT > 1.2)) runTape(id, now); }
    else {
      if (tape) stopTape(1);
      if (!cur || (cur.id !== id && wantT > 0.6)) start(id, drive);
      cur.drive = drive;
      if (cur.next < now) cur.next = now + 0.05;   // the tab was away
      if (!quiet) while (cur.next < now + 0.4) eighth(); else cur.next = Math.max(cur.next, now + 0.2);
    }
    var kind = placeOf(sc, r), P = PLACES[kind];
    if (kind !== amb.kind) { amb.kind = kind; amb.shot = 2; if (P) { amb.f.type = P[0]; amb.f.frequency.setTargetAtTime(P[1], now, 0.3); } }
    var sw = P ? 1 - P[3] * (0.5 + 0.5 * Math.sin(now * P[4] * 6.28 + Math.sin(now * P[4] * 2.1))) : 0;
    amb.g.gain.setTargetAtTime(P ? P[2] * sw * vol : 0, now, 0.4); amb.rain.gain.setTargetAtTime(P ? P[5] * vol : 0, now, 0.5);
    if (P && P[6] && vol && on && (amb.shot -= dt) < 0) amb.shot = SHOTS[P[6]](now + 0.05);
  }
  MT.music = {
    frame: frame, tracks: TRACKS,
    get on() { return on; },
    set: function (v) { on = v; try { localStorage.setItem(ON_KEY, v ? "on" : "off"); } catch (e) {} },
    get playing() { return tape ? tape.id : cur && cur.id; },
    hush: function () { if (ac) { out.gain.setTargetAtTime(0, ac.currentTime, 0.05); amb.g.gain.setTargetAtTime(0, ac.currentTime, 0.05); amb.rain.gain.setTargetAtTime(0, ac.currentTime, 0.05); if (cur) cur.next = ac.currentTime + 1; } },
    // For the trailer (tools/): play a tune into any audio context, offline ones included.
    render: function (ctx, id, bars) {
      var keep = [ac, out, wet, noise, strings, cur]; ac = ctx; strings = {};
      noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      out = ac.createGain(); out.gain.value = 0.8; out.connect(ac.destination); wet = ac.createGain(); wet.gain.value = 0;
      var T = TRACKS[id]; cur = { id: id, T: T, g: out, wet: wet, step: 0, pass: 1, next: 0.1, drive: true };
      for (i = 0; i < bars * T.beats * 2; i++) eighth();
      ac = keep[0]; out = keep[1]; wet = keep[2]; noise = keep[3]; strings = keep[4]; cur = keep[5];
    }
  };
})();
