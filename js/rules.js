/* Millennial Trail: the rules, with no screen. The game (game.js) and the balance simulator (tools/sim.js) both use
 * these, so what the simulator measures is what players get. Every function takes the run (r) and, where chance is
 * involved, the seeded random function (rnd). Nothing here draws, saves or plays sound. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var R = MT.rules = { CHAPTERS: 6, START_AGE: 22, clamp: clamp };   // six chapters: 22 to 40 (owner, Dec 10)

  R.newRun = function (seed) {
    return { seed: seed, rs: seed, chapter: 1, age: R.START_AGE, city: MT.START_CITY, phase: "live", season: 0,
      money: 600, sanity: 70, burnout: 0, car: 80, pay: MT.CITIES[MT.START_CITY].pay, vehicle: "hatch",
      you: null, pet: null, plants: [], friends: [], partner: null,
      stuff: MT.START_STUFF.slice(), lived: [MT.START_CITY], seen: [], flags: {}, done: [], trip: null, lean: {}, kids: [], diary: [], place: null };
  };

  // ---------- Kids (an optional branch: never a push, and "no" is just as good) ----------
  // A kid is born at the move after you say yes, then grows between chapters: baby, toddler, kid.
  R.kidStage = function (r, k) { var a = r.age - k.born; return a < 2 ? "baby" : a < 5 ? "toddler" : "kid"; };
  R.kidLook = function (r, k) { var s = R.kidStage(r, k); return k.look + (s === "kid" ? "" : "-" + s); };
  R.kidAge = function (r, k) { return Math.max(0, r.age - k.born); };
  R.MAX_KIDS = 2;
  R.CARE = { baby: 500, toddler: 450, kid: 250 };   // childcare a season ("more than rent" is the joke)
  R.KID_SANITY = { baby: -3, toddler: -2, kid: 0 }; // sleep, mostly
  R.KID_SLOTS = 2;                                    // a car seat takes two slots in any vehicle
  // At a move: if you were expecting, the baby arrives. Returns the new kid (the game asks for a name).
  R.birth = function (r, rnd) {
    r.kids = r.kids || [];
    if (!r.flags.expecting || r.kids.length >= R.MAX_KIDS) return null;
    r.flags.expecting = false; r.flags.parent = true;
    var used = r.kids.map(function (k) { return k.look; });
    var free = MT.KIDS.filter(function (K) { return used.indexOf(K.id) < 0; });
    var K = free[Math.floor(rnd() * free.length)] || MT.KIDS[0];
    var kid = { look: K.id, name: K.names[0], born: r.age };
    r.kids.push(kid);
    return kid;
  };

  // Seeded random, stored on the run so a resumed life stays the same life.
  R.rnd = function (r) {
    var a = (r.rs = (r.rs + 0x6D2B79F5) | 0);
    var x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };

  // Burnout compounds: while sanity is low, every burnout gain counts double (owner, Dec 10).
  R.burnoutGain = function (r, b) { return b > 0 && r.sanity < 30 ? b * 2 : b; };

  // Applies an effect. Returns { notes, zeroed } (zeroed: sanity hit zero and turned into burnout).
  R.apply = function (r, fx, rnd) {
    var notes = [];
    if (fx.money) r.money += fx.money;
    if (fx.sanity) r.sanity = clamp(r.sanity + fx.sanity, 0, 100);
    if (fx.burnout) r.burnout = clamp(r.burnout + R.burnoutGain(r, fx.burnout), 0, 100);
    if (fx.car) r.car = clamp(r.car + fx.car, 0, 100);
    if (fx.plant) r.plants.forEach(function (p) { p.health = clamp(p.health + fx.plant, 0, 100); });
    if (fx.pet && r.pet) r.pet.mood = clamp(r.pet.mood + fx.pet, 0, 100);
    if (fx.add) { r.stuff.push(fx.add); notes.push("Got: " + MT.STUFF[fx.add].name); }
    if (fx.lose) {
      var id = fx.lose === "random" ? (r.stuff.length ? r.stuff[Math.floor(rnd() * r.stuff.length)] : null) : fx.lose;
      if (id && r.stuff.indexOf(id) >= 0) { r.stuff.splice(r.stuff.indexOf(id), 1); notes.push("Gone: " + MT.STUFF[id].name); }
    }
    if (fx.flag) r.flags[fx.flag] = true;
    if (fx.unflag) r.flags[fx.unflag] = false;
    // A friend moves away for good: they leave the party (and the rent split).
    if (fx.leave && r.friends.length) { var gone = r.friends.splice(fx.leave === "f2" && r.friends.length > 1 ? 1 : 0, 1)[0]; notes.push(gone.name + " moved away"); (r.gone = r.gone || []).push(gone.name); r.flags.spark = false; }
    if (fx.lean) { r.lean = r.lean || {}; r.lean[fx.lean] = (r.lean[fx.lean] || 0) + 1; }
    return { notes: notes, zeroed: R.checkSanity(r) };
  };
  // Sanity at zero turns into burnout, which never really goes away.
  R.checkSanity = function (r) {
    if (r.sanity > 0) return false;
    r.burnout = clamp(r.burnout + 15, 0, 100); r.sanity = 30; return true;
  };
  R.burnedOut = function (r) { return r.burnout >= 100; };

  // Souvenir perks: each item you own may carry one. kind: season | leg | stop | chapter.
  R.perks = function (r, kind) {
    var out = [];
    r.stuff.forEach(function (id) { var p = MT.STUFF[id].perk; if (p && p[kind]) out.push({ id: id, p: p[kind] }); });
    return out;
  };

  // ---------- Events ----------
  R.needOK = function (r, ev) {
    var n = ev.need;
    if (ev.city && ev.city !== r.city) return false;
    if (ev.age && (r.age < ev.age[0] || r.age > ev.age[1])) return false;
    if (!n) return true;
    if (Array.isArray(n)) return n.every(function (x) { return R.needOK(r, { need: x }); });   // all of them
    if (n === "partner") return !!r.partner;
    if (n === "nopartner") return !r.partner;
    if (n === "nodate") return !R.dating(r);
    if (n === "friends") return r.friends.length > 0;
    if (n === "twofriends") return r.friends.length > 1;
    if (n === "kids") return (r.kids || []).length > 0;
    if (n === "nokids") return !(r.kids || []).length;
    if (n === "baby") return (r.kids || []).some(function (k) { return R.kidStage(r, k) !== "kid"; });
    if (n === "bigkid") return (r.kids || []).some(function (k) { return R.kidStage(r, k) === "kid"; });
    if (n === "room") return (r.kids || []).length < R.MAX_KIDS && !r.flags.expecting;
    if (n === "cat") return r.pet && r.pet.kind === "cat";
    if (n === "truck") return r.vehicle === "truck" || r.vehicle === "van";
    if (n.indexOf("pet:") === 0) return r.pet.kind === n.slice(4);
    if (n.indexOf("item:") === 0) return r.stuff.indexOf(n.slice(5)) >= 0;
    if (n.indexOf("flag:") === 0) return !!r.flags[n.slice(5)];
    if (n.indexOf("noflag:") === 0) return !r.flags[n.slice(7)];
    return true;
  };
  // City events come first; otherwise any event for that place you haven't seen.
  // An event with a peak age turns up most around that age (weddings near 28, "should we buy?" near 34).
  R.PEAK_WIDTH = 4;
  R.weight = function (r, e) { return e.peak ? 0.15 + Math.exp(-Math.pow((r.age - e.peak) / R.PEAK_WIDTH, 2)) : 1; };
  R.findEvent = function (r, at, rnd) {
    var pool = MT.EVENTS.filter(function (e) { return e.at === at && r.seen.indexOf(e.id) < 0 && R.needOK(r, e); });
    // Big life moments ("first": true) come before anything else once they can happen.
    var first = pool.filter(function (e) { return e.first; });
    var local = pool.filter(function (e) { return e.city; });
    var list = first.length ? first : local.length ? local : pool;
    if (!list.length) return null;
    var tot = list.reduce(function (s, e) { return s + R.weight(r, e); }, 0), x = rnd() * tot;
    for (var i = 0; i < list.length; i++) { x -= R.weight(r, list[i]); if (x <= 0) return list[i]; }
    return list[list.length - 1];
  };
  // Leanings are judged by how often you took one when it was offered, so a leaning with many choices
  // (people) doesn't win just by turning up more. Call when an event is shown.
  R.offer = function (r, ev) {
    r.offered = r.offered || {};
    var got = {};
    ev.c.forEach(function (c) { var l = c[1].lean; if (l && !got[l]) { got[l] = 1; r.offered[l] = (r.offered[l] || 0) + 1; } });
  };
  R.LEAN_MIN = 5;        // picks needed for a leaning ending (six chapters)
  R.LEAN_SHARE = 0.7;    // of the times it was offered
  R.SCHEME_MIN = 5;
  R.SCHEME_SHARE = 0.65;
  R.leaning = function (r) {
    var L = r.lean || {}, O = r.offered || {}, best = null;
    R.LEANS.forEach(function (k) {
      var n = L[k] || 0, share = n / Math.max(n, O[k] || n || 1);
      var ok = k === "scheme" ? n >= R.SCHEME_MIN && share >= R.SCHEME_SHARE : n >= R.LEAN_MIN && share >= R.LEAN_SHARE;
      if (ok && (!best || n > best.n || (n === best.n && share > best.share))) best = { k: k, n: n, share: share };
    });
    return best;
  };
  R.eventById = function (id) { return MT.EVENTS.filter(function (e) { return e.id === id; })[0]; };
  R.LIFE_CHANCE = 0.55;   // after each door, the chance that life happens at home too
  R.CHECKIN_AT = 60;      // burnout at which a friend checks in (once a chapter)

  // ---------- Balance numbers (tuned with tools/sim.js) ----------
  // Dec 10 targets: always taking the money burns out about 1 life in 8; random play rarely; careful play never.
  // Retune when chapters 4 to 6 arrive: twice the seasons means twice the grind.
  R.SEASON_SANITY = 8;   // sanity each season costs you
  R.PET_HAPPY = 3;       // ...given back by a happy pet (mood over 60)
  R.PET_DRIFT = -6;      // pet mood change each season (they need attention)
  R.GRIND = 1;           // burnout each season from work (3 when lives ended at 31; 18 seasons now)
  R.PUSH_BURNOUT = 3;    // burnout for each leg driven at Push

  // ---------- Money ----------
  // The end of a season. Changes the run and returns the breakdown for the screen.
  R.payday = function (r) {
    var c = MT.CITIES[r.city];
    var pay = r.pay, rent = c.rent * R.rentShare(r), petc = 40, life = 250, extra = 0, perkNotes = [];
    R.perks(r, "season").forEach(function (o) {
      var p = o.p;
      if (p.payPct) pay = Math.round(pay * (1 + p.payPct / 100));
      if (p.rent && rent) rent = Math.max(0, rent + p.rent);
      if (p.life) life += p.life;
      if (p.money) extra += p.money;
      if (p.sanity) r.sanity = clamp(r.sanity + p.sanity, 0, 100);
      perkNotes.push(MT.STUFF[o.id].name + ": " + MT.STUFF[o.id].say);
    });
    var care = 0, kidSan = 0;
    (r.kids || []).forEach(function (k) { var s = R.kidStage(r, k); care += R.CARE[s]; kidSan += R.KID_SANITY[s]; });
    if (kidSan) r.sanity = clamp(r.sanity + kidSan, 0, 100);
    var net = pay - rent - petc - life - care + extra;
    r.money += net;
    r.plants.forEach(function (p) { p.health = clamp(p.health - 4 + (r.flags.green ? 4 : 0), 0, 100); });
    var happy = r.pet && r.pet.mood > 60 ? R.PET_HAPPY : 0, b0 = r.burnout;
    r.sanity = clamp(r.sanity - R.SEASON_SANITY + happy, 0, 100);
    if (r.pet) r.pet.mood = clamp(r.pet.mood + R.PET_DRIFT, 0, 100);
    if (R.GRIND) r.burnout = clamp(r.burnout + R.burnoutGain(r, R.GRIND), 0, 100);
    var zeroed = R.checkSanity(r);
    r.season++;
    return { sanity: happy - R.SEASON_SANITY + kidSan, petHappy: !!happy, grind: r.burnout - b0, care: care, pay: pay, rent: rent, petc: petc, life: life, extra: extra, net: net, perkNotes: perkNotes, zeroed: zeroed };
  };
  // Winter: the city hands you its souvenir. Returns the item id, or null.
  R.souvenir = function (r) {
    var sv = MT.SOUVENIRS[r.city];
    if (!sv || r.flags["souv_" + r.city] || r.stuff.indexOf(sv[0]) >= 0) return null;
    r.flags["souv_" + r.city] = true; r.stuff.push(sv[0]);
    return sv[0];
  };
  R.meetPartner = function (r, look, name) { r.partner = { look: look, name: name, met: r.city }; r.pay = Math.round(r.pay * 1.3); delete r.date; };
  // A friend becomes your partner: they're no longer just a friend, but they still own the van.
  R.friendPartner = function (r) { var f = r.friends.shift(); if (!f) return; R.meetPartner(r, f.look, f.name); r.partner.was = "friend"; r.partner.quirk = f.quirk; };
  R.vanFriend = function (r) { return r.friends.concat(r.partner ? [r.partner] : []).filter(function (f) { return f.quirk === "van"; })[0] || null; };
  // Dating: how far along you are with this town's person (js/dates.js). 0: never met. 1: they said yes. 2: been on a date.
  R.dating = function (r) { var d = r.date; return d && !r.partner && d.city === r.city && d.ch === r.chapter ? d.step : 0; };
  R.dateStep = function (r, step) { r.date = { city: r.city, ch: r.chapter, step: Math.max(R.dating(r), step) }; };
  // What seeing them would be next: meet, date or ask. Once your three years are up, one date is enough to ask.
  R.datePart = function (r) { var s = R.dating(r); return s >= 2 || (s && r.season >= 3) ? "ask" : s ? "date" : "meet"; };

  // Who you live with. parents: your old room. partner: a place with them (from the move after you meet).
  // friends: roommates. own: just you. Friends who aren't roommates still live in town.
  R.home = function (r) {
    if (r.city === MT.START_CITY) return "parents";
    if (r.partner && (r.home === "partner" || (r.partner.was === "friend" && !r.friends.length))) return "partner";
    return r.friends.length ? "friends" : "own";
  };
  R.rentShare = function (r) { return /^(friends|partner)$/.test(R.home(r)) ? 0.7 : 1; };

  // ---------- The road ----------
  // Plans the legs of a route: farther moves add up to two legs. Each leg's biome follows the path.
  R.planRoute = function (r, opt, routeKey, rnd) {
    var RT = MT.ROUTES[routeKey], legs = [], passed = r.passed || {}, last = r.lastStops || [], used = {}, n = RT.legs + Math.min(2, (opt.hops || 1) - 1);
    for (var l = 0; l < n; l++) {
      var biome = opt.biomes[Math.min(opt.biomes.length - 1, Math.floor(l * opt.biomes.length / n))];
      var stops = [];
      if (l < n - 1) {
        // Never the same stop twice on one drive, and never one with nothing new to say. Ones you've passed
        // least in this life come first, and ones from your last drive come last.
        var all = MT.stopsFor(biome).filter(function (s) {
          return !used[s] && (passed[s] || 0) < (MT.STOPS[s].max || 2) && MT.EVENTS.some(function (e) { return e.at === "stop:" + s && r.seen.indexOf(e.id) < 0 && R.needOK(r, e); });
        });
        for (var i = all.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = all[i]; all[i] = all[j]; all[j] = t; }
        var rank = function (s) { return (passed[s] || 0) + (last.indexOf(s) >= 0 ? 10 : 0); };
        all.sort(function (a, b) { return rank(a) - rank(b); });
        stops = all.slice(0, RT.stops);
        stops.forEach(function (s) { used[s] = true; });
      }
      legs.push({ biome: biome, stops: stops });
    }
    return legs;
  };
  // You picked this route: remember its stops so later drives show different ones.
  R.takeRoute = function (r, legs) {
    r.passed = r.passed || {}; r.lastStops = [];
    legs.forEach(function (l) { l.stops.forEach(function (s) { r.passed[s] = (r.passed[s] || 0) + 1; r.lastStops.push(s); }); });
  };
  // Leaving town: the vehicle's cost and whatever the leftovers sold for.
  R.slotsFor = function (r, vehicle) { return MT.VEHICLES[vehicle].slots - (r.kids || []).length * R.KID_SLOTS; };
  R.leave = function (r, vehicle, take, gain) {
    r.money += gain - MT.VEHICLES[vehicle].cost;
    r.vehicle = vehicle; r.stuff = take.slice();
    if (vehicle === "van") r.flags.vanTrip = true;
  };
  // The end of a leg: gas, sanity, wear, perks, and maybe something breaks. Returns notes for the screen.
  R.legDone = function (r, t, lg, rnd) {
    var p = MT.PACE[t.pace], RT = MT.ROUTES[t.route];
    var gas = Math.round(RT.gas * p.gas * (r.vehicle === "truck" ? 1.6 : 1));
    r.money -= gas;
    r.sanity = clamp(r.sanity + RT.sanity / 2 + p.sanity + (r.pet && r.pet.mood > 60 ? 1 : 0), 0, 100);
    r.car = clamp(r.car - 5 * p.car, 0, 100);
    if (t.pace === "push" && R.PUSH_BURNOUT) r.burnout = clamp(r.burnout + R.burnoutGain(r, R.PUSH_BURNOUT), 0, 100);
    R.perks(r, "leg").forEach(function (o) {
      if (o.p.biome && o.p.biome !== lg.biome) return;
      if (o.p.sanity) r.sanity = clamp(r.sanity + o.p.sanity, 0, 100);
      if (o.p.car) r.car = clamp(r.car + o.p.car, 0, 100);
    });
    r.plants.forEach(function (pl) { pl.health = clamp(pl.health - (t.pace === "push" ? 6 : 3), 0, 100); });
    var out = { gas: gas, broke: null, towed: false, zeroed: false };
    if (t.pace === "push" && r.stuff.length && rnd() < 0.2) { var id = r.stuff[Math.floor(rnd() * r.stuff.length)]; r.stuff.splice(r.stuff.indexOf(id), 1); out.broke = id; }
    out.zeroed = R.checkSanity(r);
    t.leg++;
    if (r.car <= 0) { r.money -= 300; r.car = 50; out.towed = true; }
    return out;
  };
  // A roadside stop's souvenir perks. Returns the items that helped.
  R.stopPerks = function (r, s) {
    var hit = [];
    R.perks(r, "stop").forEach(function (o) { if (o.p.id === s) { r.sanity = clamp(r.sanity + o.p.sanity, 0, 100); hit.push(o.id); } });
    return hit;
  };
  // Arriving: new city, new pay, three years older. Unpacking your favorite things gives sanity.
  R.arrive = function (r, to) {
    if (r.city !== to) {
      r.city = to; r.pay = MT.CITIES[to].pay * (r.partner ? 1.3 : 1);
      if (r.lived.indexOf(to) < 0) r.lived.push(to);
      r.home = r.partner ? "partner" : "friends"; r.age += 3; r.season = 0; r.done = []; r.chapter++;
      r.kids = r.kids || [];
    }
  };
  R.unpack = function (r) {
    var joy = r.stuff.reduce(function (s, id) { return s + MT.STUFF[id].joy; }, 0);
    var gain = r.stuff.length ? Math.min(16, 3 + Math.round(joy / 2)) : 4;
    r.sanity = clamp(r.sanity + gain, 0, 100);
    return gain;
  };
  R.needsCouchGame = function (r, to) { return r.stuff.indexOf("couch") >= 0 && /brickport|twangville|collegeville|capitolflats/.test(to); };
  // A new chapter: chapter perks (the stock options) may pay out, once.
  R.chapterPerks = function (r, rnd) {
    var paid = [];
    R.perks(r, "chapter").forEach(function (o) {
      if (rnd() < o.p.chance && !r.flags["paid_" + o.id]) { r.flags["paid_" + o.id] = true; r.money += o.p.money; paid.push(o); }
    });
    return paid;
  };
  R.lifeOver = function (r) { return r.chapter > R.CHAPTERS; };

  // ---------- Endings ----------
  R.LEANS = ["career", "people", "creative", "roots", "scheme"];
  R.pickEnding = function (r) {
    if (r.burnout >= 100) return "burned";
    // Schemes win if you kept taking them: which dark ending depends on where you schemed.
    var L = r.lean || {}, O = r.offered || {}, sn = L.scheme || 0;
    if (sn >= R.SCHEME_MIN && sn / Math.max(sn, O.scheme || sn) >= R.SCHEME_SHARE) {
      if (r.flags.pivot || r.flags.paid_options || (r.lived.indexOf("startupbay") >= 0 && r.money >= 5000)) return "billionaire";
      if (r.flags.robe || r.stuff.indexOf("crystal") >= 0 || r.lived.indexOf("drywells") >= 0) return "cult";
      return "queenpin";
    }
    // Choices that end a life somewhere else entirely.
    if (r.flags.abroad) return "abroad";
    if (r.flags.vanlife) return "vanlife";
    if (r.money < -500) return "bedroom";
    // Kids, a partner, a house-ish city and enough money: the minivan in the cul-de-sac.
    if ((r.kids || []).length && r.partner && r.money >= R.CULDESAC_MONEY && MT.CITIES[r.city].rent <= 1700 && r.city !== "hometown") return "culdesac";
    // Otherwise, a leaning you kept choosing picks a happy ending that isn't about money.
    var top = R.leaning(r);
    if (top && top.k !== "scheme") {
      if (top.k === "career") return "career";
      if (top.k === "creative") return "guitar";
      if (top.k === "roots") return "known";
      if (top.k === "people") return r.partner ? "family" : "found";
    }
    if (r.city === "hometown") return "bedroom";
    if (r.money >= 2500 && (r.partner || MT.CITIES[r.city].rent <= 1000)) return "own";
    return "roommates";
  };
  R.CULDESAC_MONEY = 2000;
  R.score = function (r) {
    return Math.max(0, Math.round(r.money / 50)) + r.stuff.length * 15 + (r.friends.length + (r.partner ? 1 : 0) + (r.kids || []).length + 1) * 60 +
      Math.round(r.plants.reduce(function (s, p) { return s + p.health; }, 0)) + (100 - r.burnout) * 2;
  };
  // ---------- Old saves ----------
  // A saved life may come from an older build, or a save code somebody trimmed by hand: fields that didn't exist yet,
  // or a town, friend or lamp that has been taken out since. This fills in what's missing and drops what no longer
  // exists, so the life can carry on. Returns the run, or null if there's nothing to save. Tested by test/saves.js.
  R.mend = function (r) {
    if (!r || typeof r !== "object" || !r.you || !r.you.name) return null;
    var base = R.newRun(1), k;
    var has = function (map, id) { return typeof id === "string" && Object.prototype.hasOwnProperty.call(map, id); };
    var ids = function (list) { return function (x) { return x && list.some(function (L) { return L.id === x.look; }); }; };
    for (k in base) {
      var b = base[k], v = r[k];
      if (v === undefined || (Array.isArray(b) && !Array.isArray(v)) || (typeof b === "number" && !isFinite(parseFloat(v))) ||
        (k === "flags" || k === "lean" ? !v || typeof v !== "object" || Array.isArray(v) : false)) r[k] = b;
      else if (typeof b === "number") r[k] = +v;
    }
    ["sanity", "burnout", "car"].forEach(function (f) { r[f] = clamp(r[f], 0, 100); });
    r.season = clamp(Math.round(r.season), 0, 3);
    if (!ids(MT.YOU_LOOKS)(r.you)) r.you.look = MT.YOU_LOOKS[0].id;
    if (!has(MT.CITIES, r.city)) { r.city = MT.START_CITY; r.trip = null; if (r.phase !== "live") r.phase = "choose"; }
    if (!has(MT.VEHICLES, r.vehicle)) r.vehicle = "hatch";
    r.lived = r.lived.filter(function (c) { return has(MT.CITIES, c); });
    if (!r.lived.length) r.lived = [r.city];
    r.stuff = r.stuff.filter(function (s) { return has(MT.STUFF, s); });
    r.friends = r.friends.filter(ids(MT.FRIENDS));
    r.kids = r.kids.filter(ids(MT.KIDS));
    r.kids.forEach(function (kd) { if (!isFinite(parseFloat(kd.born))) kd.born = r.age; });
    if (r.partner && !ids(MT.PARTNERS.concat(MT.FRIENDS))(r.partner)) r.partner = null;
    if (r.date && (typeof r.date !== "object" || !isFinite(parseFloat(r.date.step)))) delete r.date;
    if (!r.pet || !has(MT.PETS, r.pet.kind)) r.pet = { kind: "cat", name: (r.pet && r.pet.name) || MT.PETS.cat.names[0], mood: 70 };
    if (!isFinite(parseFloat(r.pet.mood))) r.pet.mood = 70;
    r.diary = r.diary.filter(function (d) { return d && typeof d.t === "string" && isFinite(d.a); });
    if (!r.place || typeof r.place !== "object" || !r.place.pos || typeof r.place.pos !== "object") r.place = null;
    else for (k in r.place.pos) { var xy = r.place.pos[k]; if (!Array.isArray(xy) || !isFinite(xy[0]) || !isFinite(xy[1])) delete r.place.pos[k]; }
    r.plants = r.plants.filter(function (p) { return p && has(MT.PLANTS, p.kind); });
    if (!r.plants.length) r.plants = [{ kind: "pothos", name: MT.PLANTS.pothos.names[0], health: 80 }];
    r.plants.forEach(function (p) { if (!isFinite(parseFloat(p.health))) p.health = 80; });
    // The drive in progress: if any of it no longer makes sense, go back to the map.
    var t = r.trip, biomeOK = function (b) { return has(MT.BIOMES, b); }, moving = /^(pack|drive|arrive)$/.test(r.phase);
    if (t) {
      if (t.options) {
        t.options = Array.isArray(t.options) ? t.options.filter(function (o) { return o && has(MT.CITIES, o.to) && Array.isArray(o.biomes) && o.biomes.length && o.biomes.every(biomeOK); }) : [];
        if (!t.options.length) delete t.options;
      }
      var legsOK = Array.isArray(t.legs) && t.legs.length && t.legs.every(function (l) { return l && biomeOK(l.biome) && Array.isArray(l.stops); });
      if (moving && (!has(MT.CITIES, t.to) || !has(MT.ROUTES, t.route) || !legsOK)) { r.trip = t = null; }
      else if (moving) {
        t.legs.forEach(function (l) { l.stops = l.stops.filter(function (s) { return has(MT.STOPS, s); }); });
        if (!has(MT.PACE, t.pace)) t.pace = "normal";
        if (!isFinite(parseFloat(t.leg))) t.leg = 0;
        if (t.said && !Array.isArray(t.said)) delete t.said;
      }
    }
    if (moving && !t) r.phase = "choose";
    if (r.pending && (typeof r.pending !== "object" || Array.isArray(r.pending) || typeof r.pending.id !== "string" || (r.pending.tag === "stop" && !has(MT.STOPS, r.pending.x)))) delete r.pending;
    ["heard", "lastStops", "gone"].forEach(function (f) { if (r[f] && !Array.isArray(r[f])) delete r[f]; });
    ["passed", "offered"].forEach(function (f) { if (r[f] && (typeof r[f] !== "object" || Array.isArray(r[f]))) delete r[f]; });
    if (["live", "choose", "pack", "drive", "arrive"].indexOf(r.phase) < 0) r.phase = "live";
    return r;
  };
  // The whole save: the life in progress and the record of finished ones.
  R.mendSave = function (d) {
    d = d && typeof d === "object" && !Array.isArray(d) ? d : {};
    d.run = R.mend(d.run);
    var rec = d.records = d.records && typeof d.records === "object" ? d.records : {};
    ["endings", "cities", "lives"].forEach(function (k) { if (!Array.isArray(rec[k])) rec[k] = []; });
    rec.endings = rec.endings.filter(function (e) { return MT.ENDINGS[e]; });
    rec.cities = rec.cities.filter(function (c) { return MT.CITIES[c]; });
    rec.lives = rec.lives.filter(function (l) { return l && MT.ENDINGS[l.ending]; });
    rec.lives.forEach(function (l) { l.score = +l.score || 0; l.cities = (Array.isArray(l.cities) ? l.cities : []).filter(function (c) { return MT.CITIES[c]; }); });
    rec.best = +rec.best || 0;
    return d;
  };
})();
