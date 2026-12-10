/* Millennial Trail: small synthesized sounds (Web Audio, no files). Respects the shared sound setting. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});
  var ac = null;
  function ctx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  function on() { var s = ML.input.settings.get(); return s.sound !== false; }
  function vol() { var s = ML.input.settings.get(); return s.volume == null ? 0.8 : s.volume; }
  function tone(f, d, type, g, when, slide) {
    var a = ctx(); if (!a || !on()) return;
    var t0 = a.currentTime + (when || 0), o = a.createOscillator(), v = a.createGain();
    o.type = type || "triangle"; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d);
    v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime((g || 0.12) * vol(), t0 + 0.01);
    v.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(v).connect(a.destination); o.start(t0); o.stop(t0 + d + 0.02);
  }
  MT.sfx = {
    unlock: ctx,
    tick: function () { tone(660, 0.05, "square", 0.04); },
    pick: function () { tone(520, 0.08, "triangle", 0.1); tone(780, 0.1, "triangle", 0.08, 0.06); },
    good: function () { [523, 659, 784].forEach(function (f, i) { tone(f, 0.16, "triangle", 0.09, i * 0.07); }); },
    bad: function () { tone(330, 0.25, "sawtooth", 0.05, 0, 220); },
    honk: function () { tone(392, 0.18, "square", 0.06); tone(392, 0.25, "square", 0.06, 0.22); },
    thump: function () { tone(110, 0.2, "sine", 0.25, 0, 60); },
    box: function () { tone(180, 0.08, "square", 0.06); tone(140, 0.1, "square", 0.05, 0.05); }
  };
})();
