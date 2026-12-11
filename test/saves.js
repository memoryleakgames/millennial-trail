/* Save tests: can a life saved by an older build still be played?
 * Run from the game folder:  node test/saves.js      (must end "All saves open.")
 * test/saves.json holds real saves from the Dec 10, 2026 build, one for every step of a whole life. They stand in for
 * players' saves, so never edit or replace them: add new ones beside them when the save format changes.
 * With a browser, test/saves-browser.js opens each one in the real game. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
var root = path.join(__dirname, "..");
var mem = {}, full = false;
var ls = { getItem: function (k) { return k in mem ? mem[k] : null; }, removeItem: function (k) { delete mem[k]; },
  setItem: function (k, v) { if (full) throw new Error("QuotaExceeded"); mem[k] = String(v); } };
var ctx = { console: console, Math: Math, localStorage: ls, btoa: btoa, atob: atob, Blob: Blob, Response: Response, TextEncoder: TextEncoder, TextDecoder: TextDecoder,
  CompressionStream: CompressionStream, DecompressionStream: DecompressionStream, Uint8Array: Uint8Array };
ctx.window = ctx; vm.createContext(ctx);
["js/data.js", "js/events.js", "js/dates.js", "js/rules.js", "js/save.js"].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f }); });
var MT = ctx.MT, RU = MT.rules, ML = ctx.ML;
var saves = JSON.parse(fs.readFileSync(path.join(__dirname, "saves.json"), "utf8")), names = Object.keys(saves);
var KEY = "ml.mt.save";
var copy = function (x) { return JSON.parse(JSON.stringify(x)); };
var make = function (o) { var q = { game: "mt", version: 1, build: "test" }; for (var k in o || {}) q[k] = o[k]; return ML.save.create(q); };
var put = function (env) { mem = {}; mem[KEY] = typeof env === "string" ? env : JSON.stringify(env); };
var passed = 0, failed = 0;
async function test(name, fn) { try { await fn(); passed++; } catch (e) { failed++; console.log("FAIL  " + name + "\n      " + (e.stack || e).toString().split("\n").slice(0, 3).join("\n      ")); } }
// What every playable life must satisfy, whatever was done to the save.
function playable(r) {
  assert(r, "no life"); assert(r.you && r.you.look && r.you.name, "you"); assert(MT.CITIES[r.city], "city " + r.city); assert(MT.VEHICLES[r.vehicle], "vehicle");
  ["money", "sanity", "burnout", "car", "age", "season", "chapter", "rs", "pay"].forEach(function (k) { assert(Number.isFinite(r[k]), k + " is " + r[k]); });
  ["stuff", "friends", "kids", "plants", "lived", "seen", "done"].forEach(function (k) { assert(Array.isArray(r[k]), k); });
  assert(r.stuff.every(function (s) { return MT.STUFF[s]; }), "stuff"); assert(r.lived.length, "lived"); assert(r.plants.length && MT.PETS[r.pet.kind], "pet or plant");
  if (/pack|drive|arrive/.test(r.phase)) { assert(r.trip && MT.CITIES[r.trip.to] && MT.ROUTES[r.trip.route] && r.trip.legs.length, "trip for " + r.phase); }
  // And the rules run on it without falling over.
  RU.score(r); RU.pickEnding(r); RU.lifeOver(r);
  if (r.trip && r.trip.options) { assert(r.trip.options.length); RU.planRoute(r, r.trip.options[0], "cheap", function () { return 0.5; }); }
  MT.EVENTS.forEach(function (e) { RU.needOK(r, e); });
}
(async function () {
  [["diary", [null, 3, { t: 4, a: 22 }, { t: "ok", a: "x" }, { t: "Fine.", a: 22 }]], ["place", { city: "saltair" }], ["place", { city: "saltair", pos: 3 }], ["place", { city: "saltair", pos: { couch: "x", lamp: [1], gone: [NaN, 2] } }], ["place", "x"], ["diary", {}]].forEach(function (bad) {
    test("odd " + bad[0] + ": " + JSON.stringify(bad[1]), function () { var d = copy(saves[names[0]].data); d.run[bad[0]] = copy(bad[1]); playable(RU.mendSave(d).run); });
  });
  for (const n of names) {
    await test("opens unchanged: " + n, function () {
      put(saves[n]); var L = make().load(); assert.equal(L.status, "ok");
      if (!("diary" in L.data.run)) { L.data.run.diary = []; L.data.run.place = null; }   // these samples are older than the scrapbook; gaining its fields is fine
      var before = JSON.stringify(L.data), d = RU.mendSave(L.data);
      playable(d.run); assert.equal(JSON.stringify(d), before, "mending changed a healthy save");
    });
    await test("save code round trip: " + n, async function () {
      var s = make(), code = await s.toCode(saves[n].data), back = await s.fromCode("  hi! here it is:\n" + code.replace(/(.{40})/g, "$1\n") + "\n");
      assert.deepEqual(copy(back.data), saves[n].data);
    });
    // An older build that didn't have one of the fields yet, or had nonsense in it.
    Object.keys(saves[n].data.run).filter(function (k) { return k !== "you"; }).forEach(function (k) {
      [undefined, null, "junk", 7, [], {}].forEach(function (bad) {
        test(n + " with " + k + " = " + JSON.stringify(bad), function () { var d = copy(saves[n].data); if (bad === undefined) delete d.run[k]; else d.run[k] = copy(bad); playable(RU.mendSave(d).run); });
      });
    });
    // Anything in the game taken out later: rename every town, thing, person, stop and biome the save mentions.
    var text = JSON.stringify(saves[n]);
    [].concat(Object.keys(MT.CITIES), Object.keys(MT.STUFF), Object.keys(MT.STOPS), Object.keys(MT.BIOMES), Object.keys(MT.ROUTES), Object.keys(MT.VEHICLES), Object.keys(MT.PETS), Object.keys(MT.PLANTS),
      MT.YOU_LOOKS.concat(MT.FRIENDS, MT.PARTNERS, MT.KIDS).map(function (x) { return x.id; }), Object.keys(MT.ENDINGS)).forEach(function (id) {
      if (text.indexOf('"' + id + '"') < 0) return;
      test(n + " after " + id + " is removed", function () { playable(RU.mendSave(JSON.parse(text.split('"' + id + '"').join('"gone"')).data).run); });
    });
  }
  await test("no life in progress", function () { var d = RU.mendSave({ run: null }); assert.equal(d.run, null); assert.deepEqual(copy(d.records), { endings: [], cities: [], lives: [], best: 0 }); });
  await test("no save at all", function () { mem = {}; assert.equal(make().load().status, "new"); RU.mendSave(null); });
  await test("a format change runs each step in order", function () {
    put(saves[names[3]]); var log = [];
    var s = make({ version: 3, migrations: { 2: function (d) { log.push(2); d.run.two = 1; return d; }, 3: function (d) { log.push(3); d.run.three = d.run.two + 1; return d; } } });
    var L = s.load(); assert.equal(L.status, "migrated"); assert.deepEqual(log, [2, 3]); assert.equal(L.data.run.three, 2);
    assert(s.write(L.data)); assert.equal(JSON.parse(mem[KEY]).v, 3); assert.equal(JSON.parse(mem[KEY + ".bak"]).v, 1, "the old-format save stays as the backup");
  });
  await test("a format change with a missing step doesn't lose the save", function () { put(saves[names[3]]); var raw = mem[KEY]; assert.equal(make({ version: 3, migrations: { 2: function (d) { return d; } } }).load().status, "corrupt"); assert.equal(mem[KEY + ".bak"], raw); });
  await test("an old save code opens in a newer version", async function () { var c = await make().toCode(saves[names[0]].data), r = await make({ version: 2, migrations: { 2: function (d) { d.up = 1; return d; } } }).fromCode(c); assert.equal(r.data.up, 1); });
  await test("an older game never overwrites a newer save", function () { var e = copy(saves[names[0]]); e.v = 9; put(e); var raw = mem[KEY], s = make(); assert.equal(s.load().status, "newer"); assert.equal(s.write({ run: null }), false); assert.equal(mem[KEY], raw); });
  await test("a newer save code is refused", async function () { var c = await make({ version: 9 }).toCode({}); await assert.rejects(make().fromCode(c), /newer/); });
  for (const raw of ["", "{", "null", "[]", "42", '{"v":1}', '{"v":1,"game":"hh","data":{}}', JSON.stringify(saves[names[5]]).slice(0, 900)]) await test("a broken save: " + raw.slice(0, 20), function () { put(raw); assert(["new", "corrupt"].indexOf(make().load().status) >= 0); });
  for (const n of [names[2], names[9]]) await test("a damaged code is refused: " + n, async function () {
    var c = await make().toCode(saves[n].data);
    await assert.rejects(make().fromCode(c.slice(0, -20))); await assert.rejects(make().fromCode(c.slice(0, 60) + (c[60] === "A" ? "B" : "A") + c.slice(61))); await assert.rejects(make().fromCode("hello")); await assert.rejects(make().fromCode(""));
  });
  await test("storage full: the game carries on", function () { mem = {}; var s = make(); full = true; assert.equal(s.write({ a: 1 }), false); full = false; assert.equal(s.available, false); });
  await test("the save before the last one is kept", function () { mem = {}; var s = make(); s.load(); s.write({ n: 1 }); s.write({ n: 2 }); assert.equal(JSON.parse(mem[KEY]).data.n, 2); assert.equal(JSON.parse(mem[KEY + ".bak"]).data.n, 1); });
  console.log(passed + " passed, " + failed + " failed. " + names.length + " saved lives." + (failed ? "" : " All saves open."));
  process.exit(failed ? 1 : 0);
})();
