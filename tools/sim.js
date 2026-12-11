/* Millennial Trail balance simulator. Plays thousands of lives with the game's own rules (js/rules.js), no screen.
 * Run from the game folder:  node tools/sim.js [lives per player type, default 2000] [--json out.json]
 * Mini-games are not played: each one uses a typical result (MINI below). Everything else is the real rules.
 * Player types: "random" picks any choice; the leaning types prefer choices that lean their way; "careful" protects
 * sanity and burnout; "greedy" takes the most money. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var root = path.join(__dirname, "..");
var ctx = { window: {}, console: console, Math: Math };
ctx.window = ctx; vm.createContext(ctx);
["js/data.js", "js/events.js", "js/dates.js", "js/rules.js"].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f }); });
var MT = ctx.MT, RU = MT.rules;
// --set NAME=value overrides a rules number for a what-if run, e.g. --set LEAN_MIN=3
process.argv.forEach(function (a, i, all) { if (a === "--set") { var kv = all[i + 1].split("="); RU[kv[0]] = +kv[1]; } });
// --brief prints one line per player type
var BRIEF = process.argv.indexOf("--brief") >= 0;

// Typical mini-game results (rough middle of each game's outcomes, from js/mini.js).
var MINI = {
  park: { money: -20, sanity: 3 }, couch: { money: -30, sanity: 3 }, bill: { money: -40, sanity: 2 }, load: { sanity: 2 },
  darts: { sanity: 6, money: 10 }, bowl: { sanity: 6, money: 8 }, gallery: { sanity: 5, money: 6 },
  claw: { sanity: 4 }, trivia: { sanity: 5, money: 10 }, shot: { sanity: 6, money: 5 }, lawn: { sanity: 5, money: 5 }, lanyard: { sanity: 6, money: 5 },
  storm: { sanity: 4, money: -10 }, icefish: { sanity: 5 }, ski: { sanity: 6, money: 5 }, latte: { sanity: 5, money: 4 }, bingo: { sanity: 5, money: 8 }, corn: { sanity: 5, money: 5 }
};

function Life(policy, seed) {
  var r = RU.newRun(seed), rnd = function () { return RU.rnd(r); };
  var pick = function (a) { return a[Math.floor(rnd() * a.length)]; };
  var PK = Object.keys(MT.PETS), PL = Object.keys(MT.PLANTS);
  r.you = { look: MT.YOU_LOOKS[0].id, name: "You" };
  r.pet = { kind: pick(PK), name: "Pet", mood: 70 };
  r.plants = [{ kind: pick(PL), name: "Plant", health: 80 }];
  var fr = MT.FRIENDS.slice().sort(function () { return rnd() - 0.5; }).slice(0, 2);
  r.friends = fr.map(function (F) { return { look: F.id, name: F.names[0], quirk: F.quirk }; });
  var log = { events: [], choices: [], zero: 0, minMoney: r.money, minSan: r.sanity, booths: 0 };
  var over = false;

  function choose(ev) {
    var cs = ev.c.map(function (c, i) { return { c: c, i: i, fx: c[1] }; });
    if (policy === "random") return pick(cs);
    if (policy === "careful") return cs.slice().sort(function (a, b) { return val(b.fx, 0) - val(a.fx, 0) || rnd() - 0.5; })[0];
    if (policy === "greedy") return cs.slice().sort(function (a, b) { return (b.fx.money || 0) - (a.fx.money || 0) || rnd() - 0.5; })[0];
    // Leaning types: their leaning if offered (80% of the time), otherwise any choice.
    var mine = cs.filter(function (c) { return c.fx.lean === policy; });
    return mine.length && rnd() < 0.8 ? pick(mine) : pick(cs);
  }
  function val(fx) { return (fx.sanity || 0) - 2 * (fx.burnout || 0) + (fx.money || 0) / 100; }
  function play(ev) {
    if (!ev || over) return;
    if (ev.id !== "quiet" && ev.id !== "mv_reason") r.seen.push(ev.id);
    log.events.push(ev.id); RU.offer(r, ev);
    var ch = choose(ev); log.choices.push(ev.id + "#" + ch.i);
    var fx = ch.fx;
    if (fx.partner === "friend") RU.friendPartner(r);
    else if (fx.partner) { var P = MT.dateIn(r.city); RU.meetPartner(r, P.id, P.name); }
    if (fx.date) RU.dateStep(r, 1);
    if (fx.step) RU.dateStep(r, RU.dating(r) + 1);
    if (fx.mini) eff(MINI[fx.mini] || {});
    eff(fx);
  }
  function eff(fx) {
    if (RU.apply(r, fx, rnd).zeroed) log.zero++;
    log.minMoney = Math.min(log.minMoney, r.money); log.minSan = Math.min(log.minSan, r.sanity);
    if (RU.burnedOut(r)) over = true;
  }
  var QUIET = { id: "quiet", c: [["", { sanity: 3 }]] };

  function season() {
    var cg = MT.CITY_GAMES[r.city];
    if (cg && rnd() < 0.5) { log.booths++; eff(MINI[cg.game] || {}); }
    // Half of everyone says hello to the person in this town; once they're dating they keep going.
    if (!r.partner && (RU.dating(r) || rnd() < 0.3)) { var dv = MT.dateEvent(r.city, RU.datePart(r)); play(dv); if (over) return; }
    var ats = ["home", "work", "hang", "odd"], open = [0, 1, 2, 3].filter(function (i) { return r.done.indexOf(i) < 0; });
    var i = pick(open); r.done.push(i);
    play(RU.findEvent(r, ats[i], rnd) || RU.findEvent(r, "life", rnd) || QUIET);
    if (over) return;
    if (r.burnout >= RU.CHECKIN_AT && !r.flags["checkin" + r.chapter]) { r.flags["checkin" + r.chapter] = true; play(RU.eventById("burn_checkin")); }
    else if (rnd() < RU.LIFE_CHANCE) play(RU.findEvent(r, "life", rnd));
    if (over) return;
    var b = RU.payday(r); if (b.zeroed) log.zero++;
    log.minMoney = Math.min(log.minMoney, r.money);
    if (RU.burnedOut(r)) { over = true; return; }
    if (r.season === 3) RU.souvenir(r);
  }
  function move() {
    play(RU.eventById("mv_reason") || null);
    var opts = Object.keys(MT.CITIES).filter(function (id) { return id !== r.city; }).map(function (id) { return MT.tripTo(r.city, id); }).filter(Boolean);
    // Most people pick something nearby; some go far.
    opts.sort(function (a, b) { return a.hops - b.hops; });
    var o = rnd() < 0.7 ? pick(opts.slice(0, 5)) : pick(opts);
    var route = pick(Object.keys(MT.ROUTES));
    var t = { to: o.to, route: route, legs: RU.planRoute(r, o, route, rnd), leg: 0, pace: pick(["chill", "normal", "normal", "push"]) };
    RU.takeRoute(r, t.legs);
    // Vehicle: the van if a friend has one, a truck if you can afford it and own a lot, else the hatchback.
    var slotsOwned = r.stuff.reduce(function (s, id) { return s + MT.STUFF[id].slots; }, 0);
    var veh = RU.vanFriend(r) ? "van" : slotsOwned > 14 && r.money > 1200 ? "truck" : "hatch";
    var room = RU.slotsFor(r, veh), take = [];
    r.stuff.slice().sort(function (a, b) { return MT.STUFF[b].joy - MT.STUFF[a].joy; }).forEach(function (id) { if (MT.STUFF[id].slots <= room) { take.push(id); room -= MT.STUFF[id].slots; } });
    var left = r.stuff.filter(function (id) { return take.indexOf(id) < 0; });
    var gain = rnd() < 0.6 ? Math.round(left.reduce(function (s, id) { return s + MT.STUFF[id].value; }, 0) * 0.8) : 0;
    RU.leave(r, veh, take, gain);
    while (t.leg < t.legs.length && !over) {
      var lg = t.legs[t.leg];
      if (rnd() < 0.6) play(RU.findEvent(r, "road", rnd));
      if (over) break;
      var o2 = RU.legDone(r, t, lg, rnd); if (o2.zeroed) log.zero++;
      if (RU.burnedOut(r)) { over = true; break; }
      if (lg.stops.length && t.leg < t.legs.length && rnd() < 0.6) {
        var s = pick(lg.stops); RU.stopPerks(r, s);
        play(RU.findEvent(r, "stop:" + s, rnd) || MT.EVENTS.filter(function (e) { return e.at === "stop:" + s; })[0] || QUIET);
      }
    }
    if (over) return;
    RU.arrive(r, t.to); RU.birth(r, rnd); RU.unpack(r);
    eff(MINI.park);
    if (RU.needsCouchGame(r, t.to)) eff(MINI.couch);
    RU.chapterPerks(r, rnd);
  }

  while (!over) {
    while (r.season < 3 && !over) season();
    if (over) break;
    move();
    if (over) break;
    if (RU.lifeOver(r)) break;
  }
  var end = RU.burnedOut(r) ? "burned" : RU.pickEnding(r);
  return { end: end, r: r, log: log };
}

// ---------- Run and report ----------
var args = process.argv.slice(2), N = +args.find(function (a) { return /^\d+$/.test(a); }) || 2000;
var jsonOut = args.indexOf("--json") >= 0 ? args[args.indexOf("--json") + 1] : null;
var POLICIES = ["random", "careful", "greedy", "career", "people", "creative", "roots", "scheme"];
var ENDS = Object.keys(MT.ENDINGS);
var seen = {}, chosen = {}, out = { lives: N, policies: {} };
function pct(n) { return (100 * n / N).toFixed(1).padStart(5) + "%"; }
function q(a, p) { a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(p * (a.length - 1))]; }
var t0 = Date.now();
POLICIES.forEach(function (pol, pi) {
  var ends = {}, money = [], sanity = [], minS = [], burn = [], zero = 0, partner = 0, kidsN = 0, minM = [], evs = [];
  for (var i = 0; i < N; i++) {
    var L = Life(pol, (pi + 1) * 1e6 + i * 7919);
    ends[L.end] = (ends[L.end] || 0) + 1;
    money.push(L.r.money); sanity.push(L.r.sanity); minS.push(L.log.minSan); burn.push(L.r.burnout); minM.push(L.log.minMoney);
    if (L.log.zero) zero++; if (L.r.partner) partner++; if ((L.r.kids || []).length) kidsN++;
    evs.push(L.log.events.length);
    L.log.events.forEach(function (id) { seen[id] = (seen[id] || 0) + 1; });
    L.log.choices.forEach(function (id) { chosen[id] = (chosen[id] || 0) + 1; });
  }
  out.policies[pol] = { ends: ends, money: [Math.round(q(money, 0.1)), Math.round(q(money, 0.5)), Math.round(q(money, 0.9))], minMoney: q(minM, 0.5), burnout: q(burn, 0.5), zeroPct: zero / N, partnerPct: partner / N, events: q(evs, 0.5) };
  if (BRIEF) { console.log(pol.padEnd(9) + ENDS.map(function (e) { return e.slice(0, 5) + " " + Math.round(100 * (ends[e] || 0) / N); }).join("  ") + "  | burnout med " + q(burn, 0.5) + " p90 " + q(burn, 0.9) + ", lowest sanity med " + q(minS, 0.5) + " p10 " + q(minS, 0.1) + ", zero " + Math.round(100 * zero / N) + "%, partner " + Math.round(100 * partner / N) + "%, kids " + Math.round(100 * kidsN / N) + "%"); return; }
  console.log("\n" + pol.toUpperCase() + "  (money at the end: 10% " + Math.round(q(money, 0.1)) + ", median " + Math.round(q(money, 0.5)) + ", 90% " + Math.round(q(money, 0.9)) +
    "; median lowest money " + q(minM, 0.5) + "; median burnout " + q(burn, 0.5) + "; sanity hit zero in " + pct(zero).trim() +
    "; partner " + pct(partner).trim() + "; events a life " + q(evs, 0.5) + ")");
  if (BRIEF) return;
  ENDS.forEach(function (e) { if (ends[e]) console.log("  " + pct(ends[e]) + "  " + MT.ENDINGS[e].name); });
  var missing = ENDS.filter(function (e) { return !ends[e]; });
  if (missing.length) console.log("  never: " + missing.join(", "));
});
var never = MT.EVENTS.filter(function (e) { return !seen[e.id] && e.at !== "never"; }).map(function (e) { return e.id; });
var neverChoice = [];
MT.EVENTS.forEach(function (e) { if (seen[e.id]) e.c.forEach(function (c, i) { if (!chosen[e.id + "#" + i]) neverChoice.push(e.id + "#" + i); }); });
console.log("\nEvents no simulated life ever saw: " + (never.join(", ") || "none"));
console.log("Choices never picked: " + (neverChoice.join(", ") || "none"));
console.log("(" + N * POLICIES.length + " lives in " + ((Date.now() - t0) / 1000).toFixed(1) + " s)");
out.never = never; out.seen = seen;
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
