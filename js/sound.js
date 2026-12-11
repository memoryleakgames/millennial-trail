/* Millennial Trail: small synthesized sounds (Web Audio, no files). Respects the shared sound setting.
 * Made to sound like things on a workbench: wood, paper, cardboard, coins. Music and background are in js/music.js. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});
  var ac = null, hissBuf = null;
  function ctx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === "suspended" && !document.hidden) ac.resume();
    return ac;
  }
  function on() { var s = ML.input.settings.get(); return s.sound !== false; }
  function vol() { var s = ML.input.settings.get(); return s.volume == null ? 0.8 : s.volume; }
  function tone(f, d, type, g, when, slide) {
    var a = ctx(); if (!a || !on()) return;
    var t0 = a.currentTime + (when || 0), o = a.createOscillator(), v = a.createGain();
    o.type = type || "triangle"; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d);
    v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(Math.max(0.0002, (g || 0.12) * vol()), t0 + 0.006);
    v.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(v).connect(a.destination); o.start(t0); o.stop(t0 + d + 0.02);
  }
  // A puff of noise through a filter: scuffs, rips, knocks.
  function scuff(f, d, g, when, type, slide) {
    var a = ctx(); if (!a || !on()) return;
    if (!hissBuf) { hissBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); var n = hissBuf.getChannelData(0); for (var i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1; }
    var t0 = a.currentTime + (when || 0), s = a.createBufferSource(), b = a.createBiquadFilter(), v = a.createGain();
    s.buffer = hissBuf; s.loop = true; b.type = type || "bandpass"; b.frequency.setValueAtTime(f, t0); b.Q.value = 1.2;
    if (slide) b.frequency.exponentialRampToValueAtTime(slide, t0 + d);
    v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(Math.max(0.0002, g * vol()), t0 + 0.005); v.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    s.connect(b).connect(v).connect(a.destination); s.start(t0, Math.random() * 0.8); s.stop(t0 + d + 0.02);
  }
  MT.sfx = {
    unlock: ctx,
    context: function () { return ac; },   // the audio, if something has started it (js/music.js waits for this)
    tick: function () { tone(1150, 0.04, "sine", 0.07, 0, 760); scuff(2600, 0.02, 0.05); },                        // a wooden click
    pick: function () { tone(740, 0.07, "sine", 0.1, 0, 560); tone(990, 0.12, "triangle", 0.07, 0.06); scuff(2200, 0.03, 0.05); },
    good: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.4, "sine", 0.07, i * 0.08); tone(f * 4, 0.12, "sine", 0.02, i * 0.08); }); },   // a music-box flourish
    bad: function () { tone(233, 0.3, "triangle", 0.13, 0, 207); tone(185, 0.5, "triangle", 0.13, 0.22, 150); },
    honk: function () { [0, 0.22].forEach(function (w, i) { tone(392, i ? 0.26 : 0.16, "square", 0.035, w); tone(494, i ? 0.26 : 0.16, "square", 0.03, w); }); },
    thump: function () { tone(110, 0.2, "sine", 0.28, 0, 55); scuff(300, 0.09, 0.15, 0, "lowpass"); },
    box: function () { tone(150, 0.1, "sine", 0.2, 0, 80); scuff(700, 0.07, 0.16); scuff(1600, 0.12, 0.04, 0.05); },   // a cardboard box set down
    tape: function () { scuff(1800, 0.45, 0.13, 0, "bandpass", 3600); },                                               // packing tape
    door: function () { scuff(420, 0.05, 0.1); tone(190, 0.08, "sine", 0.1, 0.01, 120); tone(240, 0.07, "sine", 0.07, 0.12, 170); },
    cash: function () { tone(1568, 0.12, "sine", 0.05); tone(2093, 0.5, "sine", 0.05, 0.09); scuff(4200, 0.06, 0.06, 0.02); },
    glass: function () { scuff(5200, 0.1, 0.22, 0, "highpass"); scuff(3800, 0.5, 0.09, 0.03, "highpass"); [2637, 3136, 3951, 2349, 4435, 3520].forEach(function (f, i) { tone(f * (0.97 + Math.random() * 0.06), 0.22, "sine", 0.04, 0.02 + i * 0.055); }); },
    bark: function () { [0, 0.2].forEach(function (w) { tone(420, 0.1, "sawtooth", 0.05, w, 210); scuff(900, 0.07, 0.09, w); }); },
    meow: function () { tone(620, 0.16, "triangle", 0.08, 0, 880); tone(880, 0.3, "triangle", 0.08, 0.15, 520); },
    blub: function () { [300, 420, 360].forEach(function (f, i) { tone(f, 0.09, "sine", 0.12, i * 0.13, f * 1.8); }); },
    strum: function () { [196, 247, 294, 392, 494].forEach(function (f, i) { tone(f, 0.9, "triangle", 0.06, i * 0.035); }); },
    hop: function () { tone(523, 0.05, "square", 0.025, 0, 880); },                                                    // the arcade cabinet's chirp
    coin: function () { tone(988, 0.07, "square", 0.035); tone(1319, 0.28, "square", 0.035, 0.07); },
    star: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.5, "sine", 0.05, i * 0.07); }); }
  };
  ["pointerdown", "keydown"].forEach(function (e) { addEventListener(e, function () { ctx(); }, true); });
  document.addEventListener("visibilitychange", function () { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } });
})();
