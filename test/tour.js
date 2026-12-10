/* Screen tour: sets every scene the game can show, one at a time, and snaps each (via autoplay.js's snap).
 * Use: load test/autoplay.js and this file, start a life, then  await tour("t_")  in the console.
 * Panels are hidden so the scene itself can be checked for things that look misplaced. */
(function () {
  "use strict";
  var sl = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  async function settle() {
    for (var i = 0; i < 60 && MT.stage.loading; i++) await sl(100);
    MT.debug.step(0.05); await sl(250);
  }
  window.tour = async function (prefix, only) {
    var r = MT.debug.run(), shots = [], n = 0;
    var you = r.you.look, f1 = r.friends[0].look, f2 = r.friends[1].look, pet = r.pet.kind, plant = r.plants[0];
    async function shot(name, sc) {
      if (only && !only.test(name)) return;
      document.getElementById("panel").hidden = true;
      sc.full = true; MT.stage.set(sc); document.getElementById("hud").hidden = true; await settle();
      var file = prefix + String(++n).padStart(3, "0") + "_" + name;
      await snap(file); shots.push(file + ".jpg");
    }
    var C = Object.keys(MT.CITIES), EMPTY = ["apartment", "house", "loft"];
    await shot("title", { type: "title", cover: true, full: true });
    for (var i = 0; i < C.length; i++) await shot("home-" + C[i], { type: "room", key: "home-" + C[i], actors: [{ look: you }, { look: "p1" }], pet: pet, plant: plant, focus: 0.5 });
    await shot("home-hometown-crowd", { type: "room", key: "home-hometown", actors: [{ look: you }, { look: f1 }, { look: f2 }], pet: pet, plant: plant });
    for (i = 0; i < C.length; i++) await shot("odd-" + C[i], { type: "room", key: "odd-" + C[i], actors: [{ look: you }, { look: "stranger" }] });
    await shot("work-office", { type: "room", key: "work-office", actors: [{ look: you }, { look: "boss" }] });
    await shot("work-counter", { type: "room", key: "work-counter", actors: [{ look: you }, { look: "boss" }] });
    await shot("hang-bar", { type: "room", key: "hang-bar", actors: [{ look: you }, { look: f1 }, { look: f2 }] });
    for (i = 0; i < EMPTY.length; i++) await shot("empty-" + EMPTY[i], { type: "room", key: "empty-" + EMPTY[i], title: "The new place", items: r.stuff.slice(), actors: [{ look: you }], pet: pet, plant: plant });
    for (i = 0; i < C.length; i++) await shot("street-" + C[i], { type: "street", city: C[i], sel: 0, focus: 0.15, done: [] });
    var S = Object.keys(MT.STOPS), V = Object.keys(MT.VEHICLES || { hatch: 1 });
    for (i = 0; i < S.length; i++) await shot("stop-" + S[i], { type: "stop", id: S[i], biome: "plains", focus: 0.5, carKind: V[i % V.length], actors: [{ look: you, x: 0.42 }] });
    var B = Object.keys(MT.BIOMES);
    for (i = 0; i < B.length; i++) await shot("road-" + B[i], { type: "road", radio: true, biome: B[i], dist: 1500 + i * 700, speed: 1, carKind: V[i % V.length], light: ["morning", "golden", "dusk", "night"][i], focus: 0.42, driver: you,
      trip: { from: "Hometown", to: "Collegeville", legs: 3, leg: 1, frac: 0.4, stops: [2] } });
    await shot("map", { type: "map", from: r.city, options: C.slice(1, 4), lived: [r.city], sel: 0, focus: 0.5, carAt: r.city });
    await shot("end", { type: "end", ending: "roommates", cities: C.slice(0, 3), focus: 0.5 });
    document.getElementById("panel").hidden = false; document.getElementById("hud").hidden = false;
    // The mini-games, with their panels, as you meet them.
    var minis = [["park", null], ["couch", null], ["bill", null], ["load", null], ["yard", { left: ["dresser", "beanbag", "guitar"] }]];
    for (i = 0; i < minis.length; i++) {
      if (only && !only.test("mini-" + minis[i][0])) continue;
      var c = MT.debug.mctx(); if (minis[i][1]) c.opts = minis[i][1];
      MT.mini.start(minis[i][0], c, function () {});
      for (var k = 0; k < 6; k++) MT.debug.step(0.05);
      await settle();
      var file = prefix + String(++n).padStart(3, "0") + "_mini-" + minis[i][0];
      await snap(file); shots.push(file + ".jpg"); MT.mini.stop();
    }
    return shots;
  };
})();
