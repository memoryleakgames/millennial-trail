/* Millennial Trail: the life loop. Live (3 seasons) → Choose (map, route) → Pack → Drive (legs, stops) → Arrive.
 * Six chapters, age 22 to 40. The game saves at every step under ml.mt.save. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});
  var $ = function (id) { return document.getElementById(id); };
  var BUILD = "v1.1-2026-12-21";
  var RU = MT.rules;

  // ---------- Saves ----------
  var store = ML.save.create({ game: "mt", version: 1, build: BUILD, skip: ["_tmp"] });
  var data = { run: null, records: { endings: [], cities: [], best: 0, lives: [] } };
  // If the save can't be read, try the one before it (grabbed first: loading a broken save overwrites the backup),
  // and keep the broken one aside in case it can be rescued by hand.
  var spare = null, saveNote = "";
  try { spare = localStorage.getItem(store.key + ".bak"); } catch (e) {}
  var loaded = store.load();
  if (loaded.status === "corrupt") {
    try {
      localStorage.setItem(store.key + ".broken", localStorage.getItem(store.key));
      store.clear();
      if (spare) {
        localStorage.setItem(store.key, spare);
        loaded = store.load();
        if (loaded.status === "corrupt") store.clear();
      }
    } catch (e) {}
    saveNote = loaded.data ? "Your last save wouldn't open, so this picks up from the one just before it." : "Your last save wouldn't open. A copy is kept on this device.";
  }
  if (loaded.status === "recovered") saveNote = "Your last save wouldn't open, so this picks up from the one just before it.";
  if (loaded.status === "newer") saveNote = "Your save is from a newer version of the game. Reload the page to get it. Until then, nothing here is saved.";
  data = RU.mendSave(loaded.data);
  var practice = null;   // while practicing mini-games: the real life, kept aside so saving never touches it
  function save() {
    if (!practice) { if (MT.album) MT.album.check(); return store.write(data); }
    var keep = data.run; data.run = practice.run; store.write(data); data.run = keep;
  }
  addEventListener("visibilitychange", function () { if (document.hidden) { save(); if (MT.radio) MT.radio.stop(); if (MT.music) MT.music.hush(); } });
  addEventListener("pagehide", function () { save(); });
  var run = function () { return data.run; };

  // ---------- Random (seeded, so a resumed life stays the same life) ----------
  function rnd() { return RU.rnd(data.run); }
  function pick(list) { return list[Math.floor(rnd() * list.length)]; }
  function shuffle(list) { var a = list.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var clamp = RU.clamp;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function money(n) { return (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US"); }

  // ---------- Input ----------
  var input = ML.input.create({
    actions: {
      faster: { keys: ["ArrowUp", "KeyW"], pad: [12], label: "Drive faster", touch: "Tap a pace" },
      slower: { keys: ["ArrowDown", "KeyS"], pad: [13], label: "Drive slower", touch: "Tap a pace" },
      turn: { keys: ["KeyR"], pad: [3], label: "Turn a box while packing", touch: "Tap Turn it" }
    },
    onPauseKey: function () { if (!$("title").hidden) return; if ($("menu").hidden) openSheet("menu"); else closeSheet("menu"); },
    // Tab hidden, window blurred or controller unplugged: pause a drive or a mini-game.
    onPause: function () { if ((driving || MT.mini.active()) && !openSheets() && $("title").hidden) openSheet("menu"); },
    // During play the panel is a menu too, so Esc arrives here as Back: open the pause menu.
    onMenuBack: function () { if (!openSheets() && $("title").hidden && run()) openSheet("menu"); }
  });
  MT.reducedMotion = function () { return ML.input.settings.reducedMotion(); };
  MT.input = input;
  addEventListener("keydown", function (e) {
    document.documentElement.classList.add("kb");
    // Holding Enter down doesn't race through a whole conversation.
    if (e.repeat && e.key === "Enter" && e.target && e.target.tagName === "BUTTON") e.preventDefault();
    var n = +e.key;
    if (n >= 1 && n <= 9 && !veil && !$("panel").hidden && openSheets() === 0 && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName)) {
      var opts = $("pitems").querySelectorAll(".opt:not([disabled])");
      if (opts[n - 1]) { opts[n - 1].focus(); opts[n - 1].click(); }
    }
  });
  addEventListener("pointerdown", function () { document.documentElement.classList.remove("kb"); }, true);
  // A long press or a right click is just a press: no browser menus over the game (except where you type or copy text).
  function typingIn(e) { return e.target && e.target.closest && e.target.closest("input, textarea"); }
  addEventListener("contextmenu", function (e) { if (!typingIn(e)) e.preventDefault(); });
  addEventListener("dragstart", function (e) { if (!typingIn(e)) e.preventDefault(); });
  addEventListener("selectstart", function (e) { var n = e.target; if (n && n.nodeType === 3) n = n.parentElement; if (!n || !n.closest("input, textarea")) e.preventDefault(); });
  $("c").addEventListener("touchstart", function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });   // iPhone's magnifier

  // New buttons ignore taps for a moment, so a double-tap can't pick something you haven't read yet.
  var calmUntil = 0, lastTitle = null, veil = 0;   // veil: a full-screen joke (the cartridge, the 99% bar) is up, so nothing under it can be picked
  $("panel").addEventListener("click", function (e) {
    if (veil || (performance.now() < calmUntil && !(e.target.closest && e.target.closest("#pmore")))) { e.stopPropagation(); e.preventDefault(); }
  }, true);

  // ---------- The panel ----------
  var panelFocus = null;
  function panel(o) {
    if (MT.mini.card() && !o.title) o.title = "How it went";   // a finished mini-game stays on screen behind its result
    var p = $("panel"), same = !p.hidden && o.title && o.title.replace(/\d/g, "") === lastTitle;   // the same list redrawn, like packing boxes
    if (!same) calmUntil = performance.now() + 350;
    lastTitle = o.title ? o.title.replace(/\d/g, "") : null;
    p.hidden = false;
    $("pwho").hidden = !o.who; $("pwho").textContent = o.who || "";
    if (o.who && o.talk && o.talk.look) {
      var fc = document.createElement("canvas"); fc.className = "face"; fc.width = fc.height = 96;
      MT.stage.face(o.talk.look, fc); $("pwho").insertBefore(fc, $("pwho").firstChild);
    }
    MT.stage.talk(o.talk);
    $("ptitle").textContent = o.title || "";
    $("ptext").innerHTML = o.html || esc(o.text || "");
    var items = $("pitems");
    items.className = "items" + (o.choices ? " choices" : "") + (o.row ? " row" : "") + (o.doors ? " doors" : "") + (o.duo ? " duo" : "") + (o.tight ? " tight" : "");
    items.innerHTML = "";
    panelFocus = o.onFocus || null;
    (o.items || []).forEach(function (it, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "btn opt" + (it.on ? " on" : "") + (it.go ? " go" : "");
      b.disabled = !!it.disabled;
      b.innerHTML = "<span class='l'>" + (i < 9 ? "<span class='keyn'>" + (i + 1) + "</span>" : "") + esc(it.label) + "</span>" +
        (it.sub ? "<span class='s'>" + esc(it.sub) + "</span>" : "") +
        (it.chips && it.chips.length ? "<span class='chips'>" + it.chips.map(function (c) { return "<span class='chip " + (c[1] || "") + "'>" + esc(c[0]) + "</span>"; }).join("") + "</span>" : "");
      b.addEventListener("click", function () { MT.sfx.pick(); if (MT.mini.active()) MT.mini.fold(true); it.onPick(i); });
      b.addEventListener("focus", function () { if (panelFocus) panelFocus(i); });
      if (o.doors) b.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") lightDoor(i); });
      if (it.def) b.setAttribute("data-ml-default", "");
      items.appendChild(b);
    });
    if (o.extra) items.appendChild(o.extra);
    var acts = $("pacts"); acts.innerHTML = "";
    (o.actions || []).forEach(function (a) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "btn" + (a.go ? " go" : ""); b.textContent = a.label;
      b.disabled = !!a.disabled;
      if (a.def) b.setAttribute("data-ml-default", "");
      if (a.back) b.setAttribute("data-ml-back", "");
      b.addEventListener("click", function () { MT.sfx.tick(); if (MT.mini.active()) MT.mini.fold(true); a.onClick(); });
      acts.appendChild(b);
    });
    if (MT.mini.active()) {   // brings a mini-game's instructions back after its bar has folded down (css: body.folded)
      var q = document.createElement("button");
      q.type = "button"; q.id = "pmore"; q.className = "btn"; q.textContent = "?"; q.setAttribute("aria-label", "Show or hide the instructions");
      q.addEventListener("click", function () { MT.mini.fold(!document.body.classList.contains("folded")); });
      acts.appendChild(q);
    }
    p.scrollTop = 0;
    if (openSheets() === 0) {
      input.menu(p);
      var first = p.querySelector("[data-ml-default]") || p.querySelector(".opt:not([disabled])") || p.querySelector("#pacts .btn");
      if (first && (document.documentElement.classList.contains("kb") || input.device() === "pad")) first.focus({ preventScroll: true });
    }
  }
  function hidePanel() { $("panel").hidden = true; input.menu(null); }
  function toast(msg) {
    var t = $("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, Math.max(2600, msg.length * 75));
  }

  // ---------- Sheets (menu, help, settings, codes) ----------
  var sheetStack = [];
  function openSheets() { return sheetStack.length; }
  // While a sheet is open the world stops (the loop checks openSheets) and everything under it is out of reach.
  function underSheets() {
    var top = sheetStack[sheetStack.length - 1];
    ["title", "panel", "hud"].forEach(function (id) { $(id).inert = !!top; });
    document.querySelectorAll(".sheet").forEach(function (s) { s.inert = sheetStack.indexOf(s.id) >= 0 && s.id !== top; });
  }
  var cameFrom = {};
  function openSheet(id) {
    cameFrom[id] = document.activeElement;
    $(id).hidden = false; sheetStack.push(id);
    underSheets();
    if (id === "menu") { $("mstats").textContent = stats(); $("mtrail").textContent = trailStatus(); $("mtrail").hidden = !run(); }
    input.menu($(id));
    var f = $(id).querySelector(".btn.go, .btn, input, select");
    if (f) f.focus({ preventScroll: true });
    if (id === "help") { $("htable").innerHTML = ""; $("htable").appendChild(input.controlsTable()); }
  }
  function closeSheet(id) {
    $(id).hidden = true; sheetStack = sheetStack.filter(function (s) { return s !== id; });
    underSheets();
    var top = sheetStack[sheetStack.length - 1];
    if (top) input.menu($(top));
    else {
      if (!$("title").hidden) input.menu($("title"));
      else if (!$("panel").hidden) input.menu($("panel"));
      else input.menu(null);
    }
    // Back to the button you were on.
    var f = cameFrom[id]; delete cameFrom[id];
    if (f && f.isConnected && f !== document.body && f.offsetParent !== null) f.focus({ preventScroll: true });
  }
  document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", function () { closeSheet(b.getAttribute("data-close")); }); });
  $("menub").addEventListener("click", function () { openSheet("menu"); });
  $("mresume").addEventListener("click", function () { closeSheet("menu"); });
  $("mhelp").addEventListener("click", function () { openSheet("help"); });
  $("msettings").addEventListener("click", function () { openSheet("settings"); });
  $("thelp").addEventListener("click", function () { openSheet("help"); });
  $("tsettings").addEventListener("click", function () { openSheet("settings"); });
  $("mquit").addEventListener("click", function () { save(); closeSheet("menu"); driving = null; showTitle(); });
  $("spanel").appendChild(ML.input.settingsPanel());
  function musicLabel() { $("musicb").textContent = MT.music.on ? "Music: on" : "Music: off"; $("musicb").setAttribute("aria-pressed", String(MT.music.on)); }
  $("musicb").addEventListener("click", function () { MT.music.set(!MT.music.on); musicLabel(); });
  musicLabel();
  $("fullb").addEventListener("click", function () {
    var d = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen().catch(function () {});
  });
  // Save codes
  function openCodes(mine) {
    $("cmsg").textContent = ""; $("ctext").value = "";
    $("ccopy").hidden = !mine; $("cfile").hidden = !mine; $("cload").hidden = mine;
    $("cintro").textContent = mine ? "Copy this code to carry your life to another device, then paste it there with Load a save code. Or write it on the back of your hand, like the old days." : "Paste a save code (it starts with MLMT1-), or open a save file.";
    openSheet("codes");
    if (mine) store.toCode(data).then(function (c) { $("ctext").value = c; });
  }
  $("mcode").addEventListener("click", function () { openCodes(true); });
  $("tcode").addEventListener("click", function () { openCodes(false); });
  $("ccopy").addEventListener("click", function () { $("ctext").select(); (navigator.clipboard ? navigator.clipboard.writeText($("ctext").value) : Promise.reject()).then(function () { $("cmsg").textContent = "Copied."; }, function () { document.execCommand("copy"); $("cmsg").textContent = "Copied."; }); });
  $("cfile").addEventListener("click", function () {
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([$("ctext").value], { type: "text/plain" }));
    a.download = "millennial-trail-save.txt"; a.click();
  });
  function loadCode(text) {
    store.fromCode(text).then(function (r) {
      data = RU.mendSave(r.data); saveNote = ""; save(); $("cmsg").textContent = "Loaded."; closeSheet("codes"); showTitle();
    }).catch(function (e) { $("cmsg").textContent = (e.message || "That code didn't work.").replace(/care card/g, "save code"); });
  }
  $("cload").addEventListener("click", function () { loadCode($("ctext").value); });
  $("cfilein").addEventListener("change", function (e) { var f = e.target.files[0]; if (f) f.text().then(loadCode); });

  // ---------- HUD ----------
  function hud() {
    var r = run(); if (!r) { $("hud").hidden = true; return; }
    $("hud").hidden = false;
    MT.stage.cast({ chapter: r.chapter, you: r.you.look, mood: r.sanity < 30 || r.burnout >= 60 ? "tired" : null });
    $("where").textContent = "Age " + r.age + " · " + (r.phase === "drive" && r.trip && r.trip.to ? "On the road to " + MT.CITIES[r.trip.to].name : MT.CITIES[r.city].name);
    var m = $("mmoney"); m.querySelector("i").textContent = money(r.money).replace("$", ""); m.classList.toggle("neg", r.money < 0);
    m.querySelector("b").textContent = r.money < 0 ? "−$" : "$";
    m.querySelector("i").textContent = Math.abs(Math.round(r.money)).toLocaleString("en-US");
    [["msanity", r.sanity], ["mburn", r.burnout], ["mcar", r.car]].forEach(function (x) {
      var el = $(x[0]); el.querySelector("u").style.width = clamp(x[1], 0, 100) + "%";
      if (x[0] !== "mburn") el.classList.toggle("low", x[1] < 25);
      el.title = el.querySelector("b").textContent + ": " + Math.round(x[1]) + " of 100";
      el.setAttribute("aria-label", el.querySelector("b").textContent); el.setAttribute("aria-valuenow", Math.round(x[1])); el.setAttribute("aria-valuetext", Math.round(x[1]) + " of 100");
    });
    m.title = "Money: " + money(r.money);
  }
  // The numbers behind the meters: tap one, or open the menu.
  ["mmoney", "msanity", "mburn", "mcar"].forEach(function (id) { $(id).addEventListener("click", function () { if (run()) toast($(id).title); }); });
  function stats() {
    var r = run(); if (!r) return "";
    return "Money " + money(r.money) + " · Sanity " + Math.round(r.sanity) + " · Burnout " + Math.round(r.burnout) + " · Car " + Math.round(r.car) + " (each out of 100). Living with: " + andList(livesWith()) + ".";
  }

  // ---------- Words ----------
  function fill(s) {
    var r = run(); if (!s) return "";
    return s.replace(/\{(\w+)\}/g, function (_, k) {
      if (k === "you") return r.you.name;
      if (k === "f1") return r.friends[0] ? r.friends[0].name : "your friend";
      if (k === "f2") return r.friends[1] ? r.friends[1].name : (r.friends[0] ? r.friends[0].name : "your friend");
      if (k === "pet") return r.pet.name;
      if (k === "plant") return r.plants[0] ? r.plants[0].name : "the plant";
      if (k === "partner") return r.partner ? r.partner.name : "your date";
      if (k === "kid") return r.kids && r.kids[0] ? r.kids[0].name : "the baby";
      if (k === "kid2") return r.kids && r.kids[1] ? r.kids[1].name : (r.kids && r.kids[0] ? r.kids[0].name : "the baby");
      if (k === "gone") return r.gone && r.gone.length ? r.gone[r.gone.length - 1] : "your old friend";
      if (k === "city") return MT.CITIES[r.city].name;
      if (k === "vanfriend") { var v = RU.vanFriend(r); return v ? v.name : "your friend"; }
      if (k === "date") return MT.dateIn(r.city).name;
      return k;
    });
  }
  // An event's speaker. Passing people have their own names and puppets (MT.FOLK).
  function speaker(ev) { return MT.FOLK[ev.id] ? "folk:" + ev.id : ev.who; }
  function folk(who) { return /^folk:/.test(who || "") ? MT.FOLK[who.slice(5)] : null; }
  function whoName(who) {
    var r = run(), f = folk(who);
    if (f) return f[1];
    return { you: r.you.name, f1: r.friends[0] && r.friends[0].name, f2: (r.friends[1] || r.friends[0] || {}).name, pet: r.pet.name, plant: r.plants[0] && r.plants[0].name,
      partner: r.partner && r.partner.name, date: MT.dateIn(r.city).name, mom: "Mom", boss: "Your boss", landlord: "The landlord", stranger: "Someone" }[who] || "";
  }
  function whoLook(who) {
    var r = run(), f = folk(who);
    if (f) return f[0] && (MT.ART || {})["pup-" + f[0]] ? f[0] : f[0] ? "stranger" : null;
    if (who === "f1") return r.friends[0] && r.friends[0].look;
    if (who === "f2") return (r.friends[1] || r.friends[0] || {}).look;
    if (who === "partner") return r.partner && r.partner.look;
    if (who === "date") return MT.dateIn(r.city).id;
    if (who === "mom" || who === "boss" || who === "landlord" || who === "stranger") return who;
    return null;
  }

  // ---------- Effects ----------
  function fxChips(fx) {
    var c = [];
    if (fx.money) c.push([(fx.money > 0 ? "+" : "−") + "$" + Math.abs(fx.money), fx.money > 0 ? "good" : "bad"]);
    if (fx.sanity) c.push([(fx.sanity > 0 ? "+" : "−") + Math.abs(fx.sanity) + " sanity", fx.sanity > 0 ? "good" : "bad"]);
    if (fx.burnout) { var bo = fx.burnout > 0 && run().sanity < 30 ? fx.burnout * 2 : fx.burnout; c.push([(bo > 0 ? "+" : "−") + Math.abs(bo) + " burnout" + (bo !== fx.burnout ? " (running on empty)" : ""), bo > 0 ? "bad" : "good"]); }
    if (fx.car) c.push([(fx.car > 0 ? "+" : "−") + Math.abs(fx.car) + " car", fx.car > 0 ? "good" : "bad"]);
    if (fx.plant) c.push([fx.plant > 0 ? "plant perks up" : "plant suffers", fx.plant > 0 ? "good" : "bad"]);
    if (fx.pet) c.push([fx.pet > 0 ? "happy " + run().pet.kind : "grumpy " + run().pet.kind, fx.pet > 0 ? "good" : "bad"]);
    if (fx.add) c.push(["+ " + MT.STUFF[fx.add].name, "good"]);
    if (fx.lose) c.push([fx.lose === "random" ? "lose something" : "− " + MT.STUFF[fx.lose].name, "bad"]);
    if (fx.mini) c.push(["a little game", ""]);
    if (fx.date) c.push(["a date", "good"]);
    if (fx.partner) c.push(["a partner", "good"]);
    return c;
  }
  function apply(fx) {
    if (fx.sanity >= 3) MT.stage.cast({ until: Date.now() + 2600 });   // a grin after good news
    var was = run().sanity - run().burnout, had = run().money, res = RU.apply(run(), fx, rnd), now = run().sanity - run().burnout;
    if (now > was + 1) MT.stage.react(1); else if (now < was - 1) MT.stage.react(-1);
    if (run().money > had + 40) MT.sfx.cash();
    if (res.zeroed) zeroed();
    hud();
    return res.notes;
  }
  function zeroed() { toast("Sanity hit zero. Burnout went up."); MT.sfx.bad(); }
  function checkSanity() { if (RU.checkSanity(run())) zeroed(); }
  function burnedOut() { return RU.burnedOut(run()); }
  function perks(kind) { return RU.perks(run(), kind); }

  // ---------- Events ----------
  function needOK(ev) { return RU.needOK(run(), ev); }
  function findEvent(at) { return RU.findEvent(run(), at, rnd); }
  function eventFor(id) { var dt = /^dt_([a-z]+)_([a-z]+)$/.exec(id || ""); if (dt) return MT.dateEvent(dt[1], dt[2]); var q = /^quiet(\d*)$/.exec(id || ""); return q ? QUIETS[+q[1] || 0] || QUIET : RU.eventById(id); }
  var QUIET = { id: "quiet", who: "you", say: "A quiet stretch. You did laundry, paid a bill on time and felt like a grown-up.", c: [["Treasure it", { sanity: 3 }, "Nobody saw it, but it happened."]] };
  var QUIETS = [QUIET,
    { id: "quiet1", who: "you", say: "Nothing happened. You made soup, and the soup was good.", c: [["Have seconds", { sanity: 3 }, "There was even enough to freeze. You will never find it again."]] },
    { id: "quiet2", who: "you", say: "You cleaned out the junk drawer. Eleven dead batteries, four mystery keys and a coupon from 2009.", c: [["Keep the keys, just in case", { sanity: 3 }, "The drawer closes now. It's the little things."]] },
    { id: "quiet3", who: "you", say: "A free afternoon. No plans, no texts, no reason to put on real pants.", c: [["Nap like it's a job", { sanity: 3 }, "You woke up not knowing the year. Perfect."]] }];
  // When nothing new is left to happen: a different small nothing each time, so the same words never come up twice running.
  function quiet() { var r = run(); r.flags.quiet = ((r.flags.quiet || 0) + 1) % QUIETS.length; return QUIETS[r.flags.quiet]; }

  var ROOM_WORK = { hometown: "counter", collegeville: "office", brickport: "office", rustwater: "office", twangville: "counter", sunsprawl: "office", drywells: "office", capitolflats: "office", saltair: "counter", lakeshore: "counter", pinepeak: "counter", drizzleton: "office", startupbay: "office", nowherejunction: "office" };
  // Towns whose hangout is a coffee shop, a diner or a gas station lunch counter, not a bar.
  var NO_BAR = ["drizzleton", "drywells", "nowherejunction", "sunsprawl"];
  function roomFor(at) {
    var c = run().city;
    var own = at + "-" + c;   // each town's own workplace and hangout
    if ((at === "work" || at === "hang") && (MT.ART || {})["room-" + own]) return own;
    if (at === "work") return "work-" + ROOM_WORK[c];
    if (at === "hang") return NO_BAR.indexOf(c) >= 0 ? "work-counter" : "hang-bar";
    if (at === "odd") return "odd-" + c;
    return "home-" + c;
  }
  // Where this home's things have been put by hand, if any.
  function placed() { var r = run(); return r.place && r.place.city === r.city ? r.place.pos : {}; }
  // Arranging your place: drag things, or pick one from the list and nudge it.
  var arranging = null;
  function arrange(done) {
    var r = run(), pos = placed(), drag = null;
    var sc = MT.stage.set({ type: "room", key: "home-" + r.city, title: "Your place", actors: [], items: r.stuff, place: pos, arrange: true, focus: 0.5, pet: r.pet.kind, plant: r.plants[0] });
    var living = null;   // the pet or the plant, under your finger
    function rect(id) { return (sc.rects || []).filter(function (z) { return z.id === id; })[0]; }
    function put(id, x, y) {
      var z = rect(id); if (!z) return;
      var k = z.h / z.w, wcm = z.w * 170 / (z.wall && !z.on ? personH(sc.back) : personH(z.y)), q = MT.stage.homeFit(sc.key, hung(z), x, y, wcm, wcm * k);
      pos[id] = [Math.round(q[0]), Math.round(q[1])];
      r.place = { city: r.city, pos: pos };
    }
    function hung(z) { return z.lives === "wall" || z.lives === "pegs"; }
    function personH(y) { return 0.66 * 810 * (y - 476) / 474; }
    // Let go of a small thing over the shelf, the cart or the pegs and it goes back on.
    function settle(id, p) {
      var z = rect(id), home = z && (sc.fixed || []).filter(function (f) { return f.id === z.lives; })[0];
      if (home && Math.abs(p.x - home.x) < home.w / 2 + 20 && p.y > home.y - home.h - 60 && p.y < home.y + (home.wall ? 200 : 20)) delete pos[id];
    }
    arranging = function (type, p) {
      if (type === "down") {
        var hit = (sc.rects || []).slice().reverse().filter(function (z) { return Math.abs(p.x - z.x) < z.w / 2 + 14 && p.y > z.y - z.h - 14 && p.y < z.y + 14; })[0];
        living = (sc.touch || []).filter(function (z) { return z.kind !== "who" && Math.abs(p.x - z.x) < z.w / 2 + 8 && p.y > z.y - z.h - 8 && p.y < z.y + 12; }).pop();
        if (living) { sc.sel = null; touched(living); return; }
        sc.sel = hit ? hit.id : null;
        if (hit) { drag = { id: hit.id, dx: hit.x - p.x, dy: hit.y - p.y, x: p.x, y: p.y, z: hit }; MT.sfx.tick(); }
      } else if (type === "move" && drag) {
        if (!drag.on && Math.hypot(p.x - drag.x, p.y - drag.y) > 14) drag.on = true;
        if (drag.on) put(drag.id, p.x + drag.dx, p.y + drag.dy);
      } else if (type === "up" && drag && !drag.on) {   // just a tap
        touched({ kind: "thing", id: drag.id, x: drag.z.x, y: drag.z.y, w: drag.z.w, h: drag.z.h }); drag = null;
      } else if (type === "up" && drag) { settle(drag.id, p || { x: -999, y: 0 }); drag = null; MT.sfx.box(); save(); }
    };
    function end() { arranging = null; save(); done(); }
    function start() {
      sc.sel = null;
      panel({ title: "Your place", text: "Tap anything to see what it does. Drag your things to move them.", actions: [{ label: "Done", go: true, back: true, onClick: end },
        { label: "Tidy up for me", onClick: function () { for (var k in pos) delete pos[k]; save(); } }, { label: "Pick from a list", onClick: list }] });
    }
    function list() {
      sc.sel = null;
      panel({ title: "Pick something",
        duo: true, items: r.stuff.map(function (id) { return { label: MT.STUFF[id].name, onPick: function () { nudge(id); } }; })
          .concat(["pet", "plant"].map(function (k) { return { label: k === "pet" ? "Pet " + r.pet.name : "Water " + r.plants[0].name, onPick: function () { var z = (sc.touch || []).filter(function (x) { return x.kind === k; })[0]; if (z) touched(z); } }; })),
        onFocus: function (i) { sc.sel = r.stuff[i] || null; },
        actions: [{ label: "Back", go: true, back: true, onClick: start }] });
    }
    function nudge(id) {
      sc.sel = id;
      function by(dx, dy) { return function () { var z = rect(id); if (z) { put(id, z.x + dx, z.y + dy); MT.sfx.tick(); save(); } }; }
      var z0 = rect(id), w = z0 && hung(z0);
      panel({ title: MT.STUFF[id].name, text: "Where should it go?", actions: [{ label: "Use it", onClick: function () { var z = rect(id); if (z) touched({ kind: "thing", id: id, x: z.x, y: z.y, w: z.w, h: z.h }); } }, { label: "◀ Left", onClick: by(-60, 0) }, { label: "Right ▶", onClick: by(60, 0) },
        { label: w ? "▲ Up" : "▲ Back", onClick: by(0, -24) }, { label: w ? "▼ Down" : "▼ Forward", onClick: by(0, 24) }, { label: "That's good", go: true, back: true, onClick: list }] });
    }
    start();
  }
  // Tapping things at home: the pet, the plant, the people and everything you own do something small.
  var turn = {};
  function touched(z) {
    var r = run(), key = r.chapter + "_" + Math.min(3, r.season), line, fx = {};
    function next(k, list) { turn[k] = turn[k] == null ? Math.floor(Math.random() * list.length) : turn[k] + 1; return list[turn[k] % list.length]; }
    if (z.kind === "pet") {
      MT.sfx[{ dog: "bark", cat: "meow", fish: "blub" }[r.pet.kind]]();
      MT.stage.touch(z, { kind: "heart", n: 6, text: fill(next("pet", MT.TOUCH_PET[r.pet.kind])) });
      if (!r.flags["pat" + key]) { r.flags["pat" + key] = true; fx = { pet: 8, sanity: 1 }; toast("Happy " + r.pet.kind + ". +1 sanity"); }
    } else if (z.kind === "plant") {
      var dry = !r.flags["wet" + key]; MT.sfx.blub();
      MT.stage.touch(z, { kind: dry ? "drop" : null, n: 6, text: fill(dry ? MT.TOUCH_PLANT.watered : r.plants[0].health < 40 ? MT.TOUCH_PLANT.sad : MT.TOUCH_PLANT.wet) });
      if (dry) { r.flags["wet" + key] = true; fx = { plant: 8 }; }
    } else if (z.kind === "who") {
      var mate = r.partner && r.partner.look === z.id, pal = r.friends.filter(function (f) { return f.look === z.id; })[0], kd = (r.kids || []).filter(function (k) { return RU.kidLook(r, k) === z.id; })[0];
      var k = z.id === r.you.look ? "you" : mate ? "partner" : pal ? "friend" : kd ? "kid" : z.id === "mom" ? "mom" : "other";
      MT.sfx.pick();
      MT.stage.touch(z, { kind: k === "partner" || k === "kid" ? "heart" : null, text: fill(next(z.id, MT.TOUCH_FOLKS[k]).replace(/\{name\}/g, pal ? pal.name : kd ? kd.name : "")) });
    } else {
      var T = MT.TOUCH[z.id] || MT.TOUCH._, how = T[0];
      (MT.sfx[T[1]] || MT.sfx.tick)();
      if (how === "glow" || how === "flicker") MT.stage.light(z.id, how);
      MT.stage.touch(z, { kind: how === "notes" ? "note" : how === "steam" ? "steam" : null, n: 5, text: fill(next(z.id, T.slice(2))) });
    }
    if (Object.keys(fx).length) { RU.apply(r, fx, Math.random); hud(); save(); }
  }
  MT.nowAge = function () { return data.run ? data.run.age : 22; };   // for pictures that belong to certain years
  function roomScene(key, who, title) {
    var r = run(), actors = [{ look: r.you.look, x: 0.36 }];
    var other = whoLook(who);
    if (other) actors.push({ look: other, x: 0.64 });
    else if (r.partner && key.indexOf("home") === 0) actors.push({ look: r.partner.look, x: 0.6 });
    if (key.indexOf("home") === 0 || who === "kid") (r.kids || []).forEach(function (k) { actors.push({ look: RU.kidLook(r, k), x: 0.5 }); });
    var home = key.indexOf("home") === 0;
    MT.sfx.door();
    return MT.stage.set({ type: "room", key: key, title: title, actors: actors, focus: 0.5, enter: true, items: home ? r.stuff : null, place: home ? placed() : null,
      decor: home ? MT.decorFor(r.city, r.age, r.lived.length) : null,
      pet: key.indexOf("home") === 0 || who === "pet" ? r.pet.kind : null,
      plant: key.indexOf("home") === 0 || who === "plant" ? r.plants[0] : null });
  }

  // Somewhere other than where you're standing (MT.PLACES in js/events.js): a room, Mom's place or an outdoor
  // picture, with whoever else belongs there. false when that picture isn't in the game, so the caller can fall back.
  function placeScene(p, who, title) {
    var r = run(), A = MT.ART || {}, cast = [r.you.look], key = null;
    function add(l) { if (l && cast.indexOf(l) < 0 && cast.length < 4) cast.push(l); }
    add(whoLook(who));
    if (p.mom) add("mom");
    if (p.cast === "friends") r.friends.forEach(function (f) { add(f.look); });
    if (p.cast === "partner" || p.cast === "family" || p.cast === "friends") add(r.partner && r.partner.look);
    if (p.cast === "family") (r.kids || []).forEach(function (k) { add(RU.kidLook(r, k)); });
    if (p.at) key = roomFor(p.at);
    else if (p.mom) key = "home-hometown";
    else if (p.room) key = p.room;
    if (key) {
      if (!A["room-" + key]) return false;
      MT.sfx.door();
      // Mom's place is your old room, still furnished the way you left it.
      MT.stage.set({ type: "room", key: key, title: p.title || title, focus: 0.5, enter: true, actors: cast.map(function (l) { return { look: l }; }),
        low: p.mom || null, items: p.mom ? MT.START_STUFF : null, decor: p.mom ? ["d-boyband", "d-caps"] : null });
      return true;
    }
    if (!p.stop || !A["stop-" + p.stop]) return false;
    var xs = [[0.5], [0.42, 0.58], [0.36, 0.5, 0.64], [0.3, 0.43, 0.57, 0.7]][cast.length - 1], was = MT.stage.scene || {};
    MT.stage.set({ type: "stop", id: p.stop, biome: was.biome || "plains", focus: 0.5, carKind: p.car ? r.vehicle || "hatch" : p.carKind || null,
      items: p.items || null, actors: cast.map(function (l, n) { return { look: l, x: xs[n] }; }) });
    return true;
  }

  // Plays one event: words, choices with their likely cost, then what happened.
  function playEvent(ev, done, opts) {
    opts = opts || {};
    var r = run();
    if (!opts.again) {
      if (!/^quiet/.test(ev.id) && ev.id !== "mv_reason") r.seen.push(ev.id);
      RU.offer(r, ev);
    }
    // Remember the scene in progress, so closing the page in the middle brings you back to it, not past it.
    if (opts.tag) { r.pending = { id: ev.id, tag: opts.tag }; if (opts.x != null) r.pending.x = opts.x; save(); }
    function over() { if (r.pending) r.pending.over = true; }
    var crew = r.friends.slice(), homeWas = RU.home(r);
    function finish() {
      delete r.pending; save();
      if (burnedOut()) return ending("burned");
      var gone = crew.filter(function (f) { return r.friends.indexOf(f) < 0; })[0];
      if (gone) goodbye(gone, homeWas, done); else done();
    }
    var here = opts.place || (MT.PLACES || {})[ev.id];
    if (!opts.keepScene) { if (!(here && placeScene(here, speaker(ev), opts.title))) roomScene(opts.room || "home-" + r.city, speaker(ev), opts.title); }
    else if (here && here.car) placeScene(here, speaker(ev), opts.title);   // pulled over on a drive
    var sp = speaker(ev), says = MT.SPOKEN.indexOf(ev.id) >= 0, look = whoLook(sp);
    var about = sp === "you" || !whoName(sp) || (folk(sp) && !look) ? null : { look: look, name: whoName(sp), pet: sp === "pet", plant: sp === "plant", partner: sp === "partner", says: says };
    panel({
      who: says ? whoName(sp) : null, talk: about, text: fill(ev.say), choices: true,
      items: ev.c.map(function (ch) {
        return { label: fill(ch[0]), chips: fxChips(ch[1]), onPick: function () { choose(ch); } };
      }),
      actions: opts.leave ? [{ label: "Back to the street", back: true, onClick: leave }] : null
    });
    // Walking back out before you've picked anything: as if you never went in.
    function leave() {
      var k = r.seen.lastIndexOf(ev.id); if (k >= 0) r.seen.splice(k, 1);
      var got = {}; ev.c.forEach(function (c) { var l = c[1].lean; if (l && !got[l] && r.offered && r.offered[l]) { got[l] = 1; r.offered[l]--; } });
      delete r.pending; save(); opts.leave();
    }
    function choose(ch) {
      var fx = ch[1];
      delete r.peek;
      if (fx.step) RU.dateStep(r, RU.dating(r) + 1);
      if (fx.date) RU.dateStep(r, 1);
      if (fx.partner) {
        if (fx.partner === "friend") RU.friendPartner(r); else { var D = MT.dateIn(r.city); RU.meetPartner(r, D.id, D.name); }
        crew = r.friends.slice();   // (a friend you're now dating hasn't left)
        MT.sfx.good(); toast("♥ You and " + r.partner.name + ".");
        return after(ch, r.partner.was === "friend" ? r.partner.name + " is your partner now. You'll get a place together at the next move." : r.partner.name + " is coming along from now on. You'll get a place together at the next move.");
      }
      if (fx.mini) { MT.mini.start(fx.mini, mctx(), function (res) { var notes = apply(res.fx || {}); over(); if (!res.skipped) MT.album.note(run(), ev, res.fx || {}, res.text); result(res.text, notes, !res.skipped, res.fx); }); return; }
      after(ch);
    }
    function after(ch, news) {
      var notes = apply(ch[1]); over();
      var then = (MT.PLACES || {})[ev.id + "/" + ev.c.indexOf(ch)];   // the result happens somewhere else
      if (then && ch[2]) placeScene(then, speaker(ev), opts.title);
      if (news) notes = (notes || []).concat(news);
      MT.album.note(run(), ev, ch[1], fill(ch[2] || ""));
      if (!ch[2]) return finish();
      save();
      result(fill(ch[2]), notes);
    }
    function result(text, notes, mini, fx) {
      var mine = r.partner && notes && notes.some(function (n) { return n.indexOf(r.partner.name) === 0; });
      panel({ html: mini ? tally(text, notes, fx) : esc(text) + (notes && notes.length ? "<br><small>" + esc(notes.join(" · ")) + "</small>" : ""),
        actions: [{ label: "Continue", go: true, def: true, onClick: finish }].concat(mini ? [again()] : [], mine && r.partner.was !== "friend" ? [{ label: "Change their name", onClick: function () {
          var look = r.partner.look, P = MT.PARTNERS.filter(function (p) { return p.id === look; })[0];
          askName("What's their name?", P ? P.names : [r.partner.name], function (n) { r.partner.name = n; save(); finish(); });
        } }] : []) });
    }
  }
  // How a mini-game went: the words, then what it cost or earned.
  function tally(text, notes, fx) {
    var chips = fxChips(fx || {});
    return esc(text) + (chips.length ? "<span class='chips'>" + chips.map(function (c) { return "<span class='chip " + (c[1] || "") + "'>" + esc(c[0]) + "</span>"; }).join("") + "</span>" : "") + (notes && notes.length ? "<br><small>" + esc(notes.join(" · ")) + "</small>" : "");
  }
  // After a mini-game, win or lose: play it again. The life goes back to how it was before the attempt.
  function again() { return { label: "Try again", onClick: function () { MT.mini.retry(); } }; }
  function mctx() { return { run: run(), hud: hud, panel: panel, hidePanel: hidePanel, toast: toast, rnd: rnd, stage: MT.stage, input: input, fill: fill, sfx: MT.sfx }; }

  // Names: suggestions for controllers and touch, or type your own on a keyboard.
  function askName(title, names, done, back) {
    var box = document.createElement("div");
    box.className = "namebox";
    box.innerHTML = "<label class='fine'>Or type one: <input type='text' maxlength='16' autocomplete='off' spellcheck='false'></label> <button type='button' class='btn small'>Use this name</button>";
    var inp = box.querySelector("input");
    box.querySelector("button").addEventListener("click", function () { var v = inp.value.trim(); if (v) done(v); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); var v = inp.value.trim(); if (v) done(v); } });
    panel({ title: title, items: names.map(function (n) { return { label: n, onPick: function () { done(n); } }; }), extra: box,
      actions: back ? [{ label: "Back", onClick: back }] : null });
  }

  // ---------- Title ----------
  var APPLE_WEB = (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) && !navigator.standalone && !matchMedia("(display-mode: standalone)").matches;
  function showTitle() {
    if (practice) { data.run = practice.run; practice = null; }
    hidePanel(); $("hud").hidden = true; driving = null; arranging = null; MT.mini.stop();
    MT.stage.set({ type: "title", cover: true, full: true });
    $("title").hidden = false;
    var r = data.run;
    $("tcontinue").hidden = !r;
    $("tsave").textContent = r ? "Life in progress: " + r.you.name + ", age " + r.age + ", in " + MT.CITIES[r.city].name + "." : (store.available ? "" : "Saving is off in this browser, so this life lasts until you close the tab.");
    if (saveNote) $("tsave").textContent = (saveNote + " " + $("tsave").textContent).trim();
    // Safari clears a site's saves after about a week away, unless it was opened from the home screen.
    if (r && APPLE_WEB) $("tsave").textContent += " Safari can erase saves you haven't played for a week, so keep a save code: Menu, then Save code.";
    $("tlives").hidden = !data.records.lives.length && !(data.records.ach || []).length;
    $("tminis").hidden = !MT.practiceOn;
    input.menu($("title"));
    delete $("tnew").dataset.sure; $("tnew").textContent = "New life";
    var f = r ? $("tcontinue") : $("tnew"); f.focus({ preventScroll: true });
  }
  $("tcontinue").addEventListener("click", function () { $("title").hidden = true; resume(); });
  $("tnew").addEventListener("click", function () {
    // With a life in progress, the first press asks and the second starts over (no browser dialog).
    var b = $("tnew");
    if (data.run && !b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Press again: the current life ends"; return; }
    delete b.dataset.sure; b.textContent = "New life";
    $("title").hidden = true; setup();
  });
  // ---------- Secret cheat mode (owner, Dec 11) ----------
  // The famous code on the title screen: up up down down left right left right B A. On a phone or tablet, swipe the
  // eight directions, then tap twice. Huge fanfare, then +$1, once a life.
  var CHEAT = ["u", "u", "d", "d", "l", "r", "l", "r", "b", "a"], cheatAt = 0, cheatSwipe = null;
  function cheatStep(k) {
    if ($("title").hidden) { cheatAt = 0; return; }
    cheatAt = k === CHEAT[cheatAt] ? cheatAt + 1 : k === CHEAT[0] ? 1 : 0;
    if (cheatAt < CHEAT.length) return;
    cheatAt = 0;
    var r = data.run;
    MT.sfx.star(); confetti();
    if (!r) return toast("SECRET CHEAT MODE UNLOCKED! Start a life, then try again. The dollar will wait.");
    if (r.flags.cheat) return toast("Cheat mode is already on. You have the dollar. That's the whole cheat.");
    r.flags.cheat = true; r.money += 1; save();
    toast("SECRET CHEAT MODE UNLOCKED! +$1.");
  }
  document.addEventListener("keydown", function (e) {
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    var k = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r", b: "b", B: "b", a: "a", A: "a" }[e.key];
    if (k) cheatStep(k); else cheatAt = 0;
  });
  $("title").addEventListener("pointerdown", function (e) { cheatSwipe = { x: e.clientX, y: e.clientY }; });
  $("title").addEventListener("pointerup", function (e) {
    if (!cheatSwipe || e.pointerType === "mouse") return;
    var dx = e.clientX - cheatSwipe.x, dy = e.clientY - cheatSwipe.y; cheatSwipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) { if (cheatAt >= 8) cheatStep(cheatAt === 8 ? "b" : "a"); return; }
    cheatStep(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : (dy > 0 ? "d" : "u"));
  });
  function confetti() {
    if (MT.reducedMotion && MT.reducedMotion()) return;
    var box = document.createElement("div"), C = ["#22AA3A", "#FFC845", "#3DA5F4", "#FF6B57", "#7A5CFF"];
    box.className = "confetti"; box.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 60; i++) {
      var p = document.createElement("i");
      p.style.left = Math.random() * 100 + "%"; p.style.background = C[i % C.length];
      p.style.animationDelay = Math.random() * 0.6 + "s"; p.style.animationDuration = 1.6 + Math.random() * 1.2 + "s";
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 3600);
  }
  // ---------- Frame jokes (easter eggs, pass 3, owner Dec 11) ----------
  // The pause screen tells you how you're doing the way the old trail game did.
  function trailStatus() {
    var r = run(); if (!r) return "";
    var s = r.sanity, b = r.burnout, m = r.money;
    return "Date: " + (1986 + r.age) + "\nHealth: " + (s >= 70 ? "good" : s >= 45 ? "fair" : s >= 25 ? "poor" : "very poor") +
      "\nPace: " + (b < 25 ? "steady" : b < 50 ? "40-hour weeks" : b < 75 ? "60-hour weeks" : "grueling") +
      "\nRations: " + (m < 0 ? "bare bones (cereal for dinner)" : m < 300 ? "meager (ramen)" : m < 1500 ? "filling (takeout)" : "lavish (brunch)");
  }
  // Leave the game alone and you go "away", like an old instant messenger. Leave it longer and it asks if you're still there.
  var AWAY = ["brb, being an adult", "afk, staring into the fridge", "away: doing laundry (emotionally)", "brb, my mom is on the phone", "gone to get the mail. there's no mail"];
  var idleAt = Date.now(), idleN = 0, awayOn = false, asked = false;
  function stirred() {
    idleAt = Date.now(); asked = false;
    if (awayOn) { awayOn = false; $("away").hidden = true; }
  }
  ["pointerdown", "keydown", "wheel", "touchstart"].forEach(function (k) { addEventListener(k, stirred, { capture: true, passive: true }); });
  setInterval(function () {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var i = 0; i < pads.length; i++) {
      var g = pads[i]; if (!g) continue;
      if (g.buttons.some(function (b) { return b.pressed; }) || g.axes.some(function (a) { return Math.abs(a) > 0.5; })) stirred();
    }
    if (document.hidden) { idleAt = Date.now(); return; }   // a hidden tab is paused, not idle
    var quiet = (Date.now() - idleAt) / 1000;
    if (quiet > 120 && !awayOn && !asked) {
      awayOn = true; $("away").querySelector("span").textContent = AWAY[idleN++ % AWAY.length]; $("away").hidden = false;
    }
    if (quiet > 600 && !asked && !openSheets() && $("title").hidden && run()) {
      asked = true; awayOn = false; $("away").hidden = true; openSheet("idle");
    }
  }, 1000);
  $("idleyes").addEventListener("click", function () { toast("Great. Your life missed you."); });
  $("idlemore").addEventListener("click", function () { toast("Five more minutes. Sure. That's what we all say."); });

  // While one of these is up, any key or controller button skips it (a tap already does), and nothing reaches the card underneath.
  function veilUp(stop) {
    veil++;
    var t0 = performance.now(), key = function (e) { if (performance.now() - t0 > 300) { e.preventDefault(); e.stopPropagation(); stop(); } };
    addEventListener("keydown", key, true);
    return function () { veil = Math.max(0, veil - 1); removeEventListener("keydown", key, true); };
  }
  // Once a life, the next town takes a moment to load: the bar races to 99%, sticks there, then jumps. A tap skips it.
  function load99(r, done) {
    if (r.flags.load99 || r.lived.length < 2 || practice) return done();
    r.flags.load99 = true; save();
    var box = $("load99"), bar = box.querySelector("i"), pct = box.querySelector("span"), t0 = performance.now(), over = false;
    box.querySelector("p").textContent = "Loading " + MT.CITIES[(r.trip && r.trip.to) || r.city].name + "...";
    box.hidden = false;
    function stop() { if (over) return; over = true; box.hidden = true; box.removeEventListener("click", stop); down(); done(); }
    box.addEventListener("click", stop);
    var down = veilUp(stop);
    (function tick() {
      if (over) return;
      var k = (performance.now() - t0) / 1000, p = k < 0.9 ? Math.round(99 * (1 - Math.pow(1 - k / 0.9, 2))) : k < 2.4 ? 99 : 100;
      bar.style.width = p + "%"; pct.textContent = p + "%";
      if (k > 2.7) return stop();
      requestAnimationFrame(tick);
    })();
  }
  // Now and then a mini-game loads like an old console: you blow on the cartridge first. It works. It always works.
  MT.cartridge = {
    want: function (kind, c) {
      var r = c && c.run; if (!r || practice || kind === "pack" || kind === "commute") return false;   // (an arcade cabinet has no cartridge)
      if (!r.flags.cart) { r.flags.cart = true; return true; }
      return Math.random() < 0.12;
    },
    play: function (done) {
      var box = $("cart"), p = box.querySelector("p"), over = false, timers = [];
      function stop() { if (over) return; over = true; timers.forEach(clearTimeout); box.hidden = true; box.classList.remove("blow"); box.removeEventListener("click", stop); down(); done(); }
      p.textContent = "Blowing on the cartridge..."; box.hidden = false; box.addEventListener("click", stop);
      var down = veilUp(stop);
      box.classList.remove("blow"); void box.offsetWidth; box.classList.add("blow"); MT.sfx.tick();
      timers.push(setTimeout(function () { p.textContent = "It works. It always works."; MT.sfx.star(); }, 900));
      timers.push(setTimeout(stop, 1800));
    }
  };

  // ---------- Mini-game practice (playtest only) ----------
  // Every mini-game from a list, on a throwaway life, so testing one doesn't mean playing a whole life to reach it.
  // Hidden on the live site unless the address has ?minis. A link straight to one: ?mini=claw (or #mini=claw).
  MT.practiceOn = !/(^|\.)memoryleakgames\.com$/.test(location.hostname) || /[?&#]minis?/.test(location.href);
  var PRACTICE = [
    ["park", "Park the truck", "Every move", /^(mini-lot|top)/], ["couch", "Carry the couch", "Moves to a walk-up", /^(mini-house|top)/],
    ["pack", "Pack the car", "Every move", /^item-/], ["yard", "Yard sale", "What didn't fit", /^(mini-yard|item-|pup-buyer|pup-stranger)/],
    ["bill", "Split the bill", "From events", /^(mini-bill|mini-table|food-)/], ["load", "The load shifts", "From road events", /^(mini-truckbox|item-)/], ["commute", "Commute Crossing (arcade)", "Diner and truck stop", /^$/], ["captcha", "Captcha toll booth", "From a road event", /^prop-cap-/]
  ].concat(Object.keys(MT.CITY_GAMES).map(function (c) { var g = MT.CITY_GAMES[c]; return [g.game, g.name, MT.CITIES[c].name + " hangout", null, c]; }));
  function practiceRun(city) {
    var r = RU.newRun((Math.random() * 1e9) | 0), fr = MT.FRIENDS.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 2);
    r.you = { look: MT.YOU_LOOKS[0].id, name: "Sam" };
    r.pet = { kind: "dog", name: "Pancake", mood: 70 };
    r.plants = [{ kind: "pothos", name: "Lord Vine", health: 80 }];
    r.friends = fr.map(function (F) { return { look: F.id, name: F.names[0], quirk: F.quirk }; });
    r.city = city || "hometown"; r.vehicle = "truck"; r.lived = [r.city];
    return r;
  }
  function practiceMenu() {
    if (!practice) practice = { run: data.run };
    $("title").hidden = true; $("hud").hidden = true; MT.mini.stop();
    data.run = null;
    MT.stage.set({ type: "title", cover: true, full: true });
    panel({ title: "Mini-game practice", text: "Every mini-game, on a throwaway life. Your saved life isn't touched. (This list is for playtesting and won't be in the released game.)",
      items: PRACTICE.map(function (p) { return { label: p[1], sub: p[2], onPick: function () { practicePlay(p); } }; }),
      actions: [{ label: "Back to the title", onClick: showTitle }] });
  }
  function practicePlay(p) {
    if (!practice) practice = { run: data.run };
    $("title").hidden = true;
    var r = practiceRun(p[4]); data.run = r; hud();
    var A = Object.keys(MT.ART || {}), first = p[4] ? MT.CITY_GAMES[p[4]].art || [] : A.filter(function (k) { return p[3].test(k); });
    MT.stage.want(first.concat(A.filter(function (k) { return /^pup-(you1|f\d|stranger|buyer\d)$/.test(k); })));
    var c = mctx();
    if (p[0] === "pack") c.opts = { vehicle: "truck", stuff: r.stuff, take: null, seats: 0 };
    if (p[0] === "yard") c.opts = { left: r.stuff.slice(0, 6) };
    MT.stage.set({ type: "room", room: "home-" + r.city });
    MT.mini.start(p[0], c, function (res) {
      if (res.change) return practicePlay(p);
      var notes = res.fx ? apply(res.fx) : [];
      panel({ title: p[1], text: res.text + (notes && notes.length ? " " + notes.join(" · ") : ""),
        actions: [{ label: "Play again", go: true, def: true, onClick: function () { practicePlay(p); } }, { label: "All mini-games", onClick: practiceMenu }, { label: "Title", onClick: showTitle }] });
    });
  }
  $("tminis").addEventListener("click", practiceMenu);

  $("tlives").addEventListener("click", function () { MT.album.open(); });
  MT.album.attach({ data: function () { return data; }, toast: toast, openSheet: openSheet, esc: esc });

  // ---------- A new life ----------
  // Two screens of dials instead of a chain of questions: everything you pick shows up in the room at once,
  // and Back always works. Each dial is ◀ value ▶ (tap the value to step forward; left and right work too).
  function dials(rows) {
    var box = document.createElement("div");
    box.className = "dials";
    var names = document.createElement("div"); names.className = "dnames";
    rows.forEach(function (row) {
      if (row.small) {   // just a button that flips to the next one, three to a row
        var nb = document.createElement("button"); nb.type = "button"; nb.className = "btn dval";
        nb.addEventListener("click", function () { row.step(1); MT.sfx.tick(); paint(); });
        names.appendChild(nb); row.el = nb; return;
      }
      var d = document.createElement("div"); d.className = "dial";
      var prev = document.createElement("button"), val = document.createElement("button"), next = document.createElement("button");
      prev.type = val.type = next.type = "button";
      prev.className = next.className = "btn dstep"; val.className = "btn dval";
      prev.textContent = "◀"; next.textContent = "▶";
      prev.setAttribute("aria-label", "Previous " + row.label.toLowerCase()); next.setAttribute("aria-label", "Next " + row.label.toLowerCase());
      function step(dir) { row.step(dir); MT.sfx.tick(); paint(); }
      prev.addEventListener("click", function () { step(-1); });
      next.addEventListener("click", function () { step(1); });
      val.addEventListener("click", function () { step(1); });
      d.appendChild(prev); d.appendChild(val); d.appendChild(next); box.appendChild(d);
      row.el = val;
    });
    if (names.firstChild) box.appendChild(names);
    function paint() {
      rows.forEach(function (row) { row.el.innerHTML = "<span class='dl'>" + esc(row.label) + "</span> " + esc(row.text()).replace(/ · (.*)$/, "<span class='dsub'> · $1</span>"); });
      if (rows.onChange) rows.onChange();
    }
    box.paint = paint;
    return box;
  }
  function cycle(n, i, dir) { return (i + dir + n) % n; }

  function setup() {
    MT.mini.stop(); driving = null;
    MT.stage.cast({ chapter: 1, you: null, mood: null });
    var r = RU.newRun((Math.random() * 1e9) | 0);
    var PK = Object.keys(MT.PETS), PL = Object.keys(MT.PLANTS);
    // Everything on the dials; typed names (keyboard only) override the suggestions.
    var c = { look: 0, name: 0, pet: 1, petName: 0, plant: 0, plantName: 0, typed: {} };
    function youName() { return c.typed.you || MT.YOU_NAMES[c.name]; }
    function petName() { return c.typed.pet || MT.PETS[PK[c.pet]].names[c.petName]; }
    function plantName() { return c.typed.plant || MT.PLANTS[PL[c.plant]].names[c.plantName]; }
    $("hud").hidden = true;
    stepYou();

    function room() {
      var actors = [{ look: MT.YOU_LOOKS[c.look].id }];
      var sc = MT.stage.scene;
      if (sc.type === "room" && sc.low && sc.key === "home-hometown") { sc.actors = actors; sc.pet = PK[c.pet]; sc.plant = { kind: PL[c.plant], health: 80 }; return; }
      MT.stage.set({ type: "room", low: true, key: "home-hometown", items: MT.START_STUFF, decor: ["d-boyband", "d-caps"], title: "Your old room", actors: actors, pet: PK[c.pet], plant: { kind: PL[c.plant], health: 80 } });
    }

    function stepYou(focusLast) {
      room();
      var rows = [
        { label: "You", text: function () { return MT.YOU_LOOKS[c.look].name; }, step: function (d) { c.look = cycle(MT.YOU_LOOKS.length, c.look, d); } },
        { label: "Your name", small: true, text: youName, step: function (d) { delete c.typed.you; c.name = cycle(MT.YOU_NAMES.length, c.name, d); } },
        { label: "Pet", text: function () { return MT.PETS[PK[c.pet]].name + " · " + MT.PETS[PK[c.pet]].line; }, step: function (d) { c.pet = cycle(PK.length, c.pet, d); c.petName = 0; delete c.typed.pet; } },
        { label: "Pet's name", small: true, text: petName, step: function (d) { delete c.typed.pet; c.petName = cycle(MT.PETS[PK[c.pet]].names.length, c.petName, d); } },
        { label: "Plant", text: function () { return MT.PLANTS[PL[c.plant]].name + " · " + MT.PLANTS[PL[c.plant]].line; }, step: function (d) { c.plant = cycle(PL.length, c.plant, d); c.plantName = 0; delete c.typed.plant; } },
        { label: "Plant's name", small: true, text: plantName, step: function (d) { delete c.typed.plant; c.plantName = cycle(MT.PLANTS[PL[c.plant]].names.length, c.plantName, d); } }
      ];
      rows.onChange = function () { room(); };
      var box = dials(rows);
      panel({ title: "Who are you?", text: innerHeight < 521 ? "" : "You're 22, and back in your old room with a pet and a plant.", extra: box,
        actions: [{ label: "Back", back: true, onClick: showTitle },
          { label: "Type names", onClick: function () { typeNames([["you", "Your name", youName()], ["pet", "Pet's name", petName()], ["plant", "Plant's name", plantName()]], stepYou); } },
          { label: "Start", go: true, def: true, onClick: begin }] });
      box.paint();
    }

    // Keyboard only: type any names. Empty boxes keep the suggestion.
    function typeNames(list, back) {
      var box = document.createElement("div"); box.className = "namebox typed";
      list.forEach(function (n) {
        var l = document.createElement("label"); l.className = "fine";
        l.innerHTML = esc(n[1]) + " <input type='text' maxlength='16' autocomplete='off' spellcheck='false'>";
        l.querySelector("input").value = n[2]; l.querySelector("input").dataset.k = n[0];
        box.appendChild(l);
      });
      function done() {
        Array.prototype.forEach.call(box.querySelectorAll("input"), function (i) { var v = i.value.trim(); if (v) c.typed[i.dataset.k] = v; });
        back();
      }
      box.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); done(); } });
      panel({ title: "Type names", text: "Anything up to 16 letters.", extra: box,
        actions: [{ label: "Back", back: true, onClick: function () { back(); } }, { label: "Use these names", go: true, onClick: done }] });
      var first = box.querySelector("input"); if (first) first.focus({ preventScroll: true });
    }

    function begin() {
      data.run = r;
      r.you = { look: MT.YOU_LOOKS[c.look].id, name: youName() };
      r.pet = { kind: PK[c.pet], name: petName(), mood: 70 };
      r.plants = [{ kind: PL[c.plant], name: plantName(), health: 80 }];
      // Two friends, at random; you meet them as soon as the life starts (and can rename them then).
      var left = MT.FRIENDS.slice();
      r.friends = [0, 1].map(function () {
        var F = left.splice(Math.floor(rnd() * left.length), 1)[0];
        return { look: F.id, name: pick(F.names.filter(function (n) { return n !== r.you.name; })), quirk: F.quirk };
      });
      r.flags.meet = true;
      save(); MT.sfx.good(); live();
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) {}   // ask the browser to keep the save
    }
  }


  function resume() {
    var r = run(); hud();
    if (r.phase === "live") live();
    else if (r.phase === "choose") choose();
    else if (r.phase === "pack") pack();
    else if (r.phase === "drive") drive();
    else if (r.phase === "arrive") arrive();
    else live();
  }

  // ---------- Art: load what this part of the life needs, in the background ----------
  // title: the title and the setup dials. city: the city you live in. trip: the road ahead and the next city.
  function wantArt(what, extra) {
    var A = Object.keys(MT.ART || {}), r = run(), keys = [];
    function add(re) { A.forEach(function (k) { if (re.test(k)) keys.push(k); }); }
    var LOOKS = /^pup-(you\d+|f\d+|p\d+)(-|$)/;
    if (what === "title") {
      keys.push("title", "wheel", "room-home-hometown", "street-hometown-summer", "sprite-bird", "sprite-walker", "sprite-cyclist", "sprite-passcar1", "sprite-passcar2");
      MT.START_STUFF.forEach(function (id) { keys.push("item-" + id); });
      add(/^(pet|petbed|plant|potted)-/);
      add(/^pup-(you\d|f\d)$/);
    }
    if (!r) return MT.stage.want(keys);
    // The people in this life at the age they are now and the age they'll be next (stage.js frameOf picks the
    // look by chapter), plus the extras (boss, mom, strangers). Kids only once there are kids; the ending's
    // own people come with the ending.
    var looks = [r.you.look].concat(r.friends.map(function (f) { return f.look; }), r.partner ? [r.partner.look] : []);
    var AGES = ["", "-26", "-30", "-30", "-34", "-38", "-38"], ch = Math.max(1, Math.min(6, r.chapter || 1));
    var now = [AGES[ch - 1], AGES[ch], "-30"].concat(ch <= 2 ? [""] : [], ch >= 5 ? ["-38"] : []);   // -30 and -38 stand in for people with fewer looks
    var kids = (r.kids || []).length > 0;
    A.forEach(function (k) {
      if (!/^pup-/.test(k)) return;
      var m = k.match(LOOKS);
      if (!m) { if (kids || !/^pup-k\d/.test(k)) keys.push(k); return; }
      if (looks.indexOf(m[1]) < 0) return;
      var ag = (k.slice(4 + m[1].length).match(/^-\d+/) || [""])[0];
      if (now.indexOf(ag) >= 0) keys.push(k);
    });
    looks.forEach(function (k) { keys.push("ride-" + k); });
    if (!r.partner) { var near = MT.dateIn(what === "trip" && r.trip && r.trip.to || r.city).id; A.forEach(function (k) { if (k === "ride-" + near || k.indexOf("pup-" + near) === 0 && !/\d/.test(k.charAt(("pup-" + near).length))) keys.push(k); }); }
    add(/^sprite-trip/); add(/^(pet|plant)-|^potted-fish$/);
    add(/^(car|top\w*|wheel|item|home|food|map)(-|$)/); add(/^mark-(any|sign)-/);
    var city = what === "trip" && r.trip && r.trip.to ? r.trip.to : r.city;
    function cityArt(c) {
      add(new RegExp("^street-" + c + "(-|$)")); keys.push("room-home-" + c, "room-odd-" + c);
      var g = MT.CITY_GAMES[c]; if (g) keys.push.apply(keys, g.art || []);
    }
    // The last chapter: the ending this life is heading for (the other fourteen stay on the shelf).
    if (what === "city" && r.chapter >= RU.CHAPTERS) { try { keys.push("end-" + RU.pickEnding(r)); } catch (e) {} }
    if (what === "city") { cityArt(r.city); keys.push("room-work-" + r.city, "room-hang-" + r.city); add(/^mini-(bill|table)$|^sprite-(coaster|walker|cyclist|bird|passcar|pass-)|^item-d-|^mark-any-/); }
    if (what === "trip" && r.trip) {
      (r.trip.legs || []).forEach(function (l) { add(new RegExp("^(road|mark)-" + l.biome + "-")); (l.stops || []).forEach(function (s) { keys.push("stop-" + s, s === "couch" ? "sign-town-" + l.biome : "sign-" + s); }); });
      add(/^road-(night|storm|blue|pink)-sky$|^sprite-balloon$/); add(/^mini-pack/); add(/^mini-(truckbox|yard|lot|house)$/); add(/^prop-cap-|^mark-any-/);
      cityArt(city);
    }
    MT.stage.want(keys.concat(extra || []));
    if (what === "city" && !wantArt.thumbs) { wantArt.thumbs = new Image(); wantArt.thumbs.src = "images/thumbs.webp"; }   // the map's postcards
  }

  // ---------- Live: three seasons on a city street ----------
  MT.doorNames = function (city) { return ["Home", "Work", "Hangout", MT.CITIES[city].oddity]; };
  // You arrive in spring; the three seasons you live through are summer, fall and winter, and you move the next spring.
  var SEASONS = ["Summer", "Fall", "Winter"];
  function live() {
    var r = run(); r.phase = "live"; save(); hud(); wantArt("city");
    if (r.season >= 3) return moveReason();
    if (r.flags.meet) return meetFriends();
    var c = MT.CITIES[r.city];
    var ats = ["home", "work", "hang", "odd"], cg = MT.CITY_GAMES[r.city], gameAt = cg ? ats.indexOf(cg.at || "hang") : -1;
    var boothKey = "booth" + r.chapter + "_" + r.season, played = cg && r.flags[boothKey];
    var sc = MT.stage.set({ type: "street", city: r.city, season: SEASONS[r.season].toLowerCase(), sel: 0, focus: 0.15, done: r.done,
      bonus: cg && !played ? cg.short : null, bonusAt: gameAt });
    var D = !r.partner && MT.dateIn(r.city), dateKey = "date" + r.chapter + "_" + r.season, dateAt = D && !r.flags[dateKey] ? ats.indexOf(D.at) : -1;
    if (dateAt >= 0) sc.date = { look: D.id, name: D.name, at: dateAt };
    var names = MT.doorNames(r.city);
    var subs = ["Where your stuff lives", r.chapter === 1 ? "A job, technically" : "Pays the rent, mostly", "Friends, drinks, vibes", "Only in " + c.name];
    var doorItems = names.map(function (n, i) {
      return { label: n, sub: subs[i], chips: (r.done.indexOf(i) >= 0 ? [["been there", ""]] : []).concat(i === gameAt && !played ? [["bonus: " + cg.short.toLowerCase(), "good"]] : [], i === dateAt ? [["♥ " + D.name + " is here", "good"]] : []), onPick: function () { (i === gameAt && !played) || i === dateAt ? hangout(i) : door(i); } };
    });
    MT.stage.setHots([]);
    // Closed the page in the middle of something? Carry on from there.
    var pend = r.pending;
    if (pend && /^(door|life|checkin|date)$/.test(pend.tag)) {
      var pe = eventFor(pend.id), next = pend.tag === "door" ? afterDoor : pend.tag === "date" ? live : payday, di = pend.x || 0;
      clickDoor = null;
      if (!pe || pend.over) { delete r.pending; return next(); }
      return playEvent(pe, next, pend.tag === "door" || pend.tag === "date" ? { room: roomFor(ats[di]), title: names[di], tag: pend.tag, x: di, again: true, leave: pend.tag === "door" ? backOut(di, pe) : function () { delete r.flags["date" + r.chapter + "_" + r.season]; save(); live(); } } : { room: "home-" + r.city, title: "Meanwhile, at home", tag: pend.tag, again: true });
    }
    delete r.pending;
    if (r.season === 2 && MT.SOUVENIRS[r.city] && !r.flags["souv_" + r.city]) { clickDoor = null; return souvenir(); }
    panel({ title: c.name + " · " + SEASONS[r.season] + ", year " + (r.season + 1) + " of 3",
      text: r.season > 0 ? "Where to?" : r.chapter === 1 ? c.blurb : "Your first summer here. Where to?",  // (you read the blurb when you pulled in)
      items: doorItems,
      doors: true,  // on wide screens these hide and you click the buildings instead (css: body.inworld)
      actions: r.stuff.length ? [{ label: "Your place", onClick: function () { clickDoor = null; arrange(live); } }] : [],
      onFocus: function (i) { sc.sel = i; sc.focus = [0.15, 0.38, 0.62, 0.85][i]; } });
    // Inside the Hangout (or wherever it fits better): the town's own game, as a bonus, or the season's visit itself. The game doesn't use up the visit.
    // So is the person you could be dating, if this is where they always are.
    function hangout(i) {
      clickDoor = null;
      var game = i === gameAt && !played, who = i === dateAt, part = who && RU.datePart(r);
      roomScene(roomFor(ats[i]), who ? "date" : i === 2 ? "f1" : "you", names[i]);
      panel({ title: names[i], text: game ? cg.lead : RU.dating(r) ? D.name + " lights up when you walk in." : D.name + ", who " + (/^(a|an) /.test(D.job) ? "is " : "") + D.job + ", is here.", choices: true,
        talk: who ? { look: D.id, name: D.name } : null, items: [].concat(
        game ? [{ label: cg.name, sub: "A bonus game, once a season", chips: [["bonus", "good"]], onPick: townGame }] : [],
        who ? [{ label: part === "ask" ? "Have the big talk with " + D.name : part === "date" ? "Go out with " + D.name : "Talk to " + D.name, sub: "Doesn't use up your season", chips: [["♥", "good"]], onPick: function () { seeDate(i, live); } }] : [],
        [{ label: i === gameAt && cg.stay ? cg.stay : i === 1 ? "Get to work" : i === 3 ? "Look around" : r.friends.length ? "Hang out with your friends" : "Just hang out", sub: "Spends this season's outing", onPick: function () { door(i); } }]
      ), actions: [{ label: "Back to the street", back: true, onClick: live }] });
    }
    function townGame() {
      MT.mini.start(cg.game, mctx(), function (res) {
        r.flags[boothKey] = true;
        var notes = apply(res.fx || {}); save(); hud();
        panel({ html: tally(res.text, notes, res.fx),
          actions: [{ label: cg.stay || "Stay and hang out", go: true, def: true, onClick: function () { door(gameAt); } }, { label: "Back to the street", onClick: live }].concat(res.skipped ? [] : [again()]) });
      });
    }
    clickDoor = function (i) { var b = $("pitems").querySelectorAll(".opt")[i]; if (b) b.click(); };
    // Going in spends the season's outing, unless you walk back out first. Then whatever was waiting in there
    // is still waiting next time you go in this season (no shopping for a better one).
    function peekKey(i) { return r.chapter + "_" + r.season + "_" + i; }
    function backOut(i, ev) { return function () { var k = r.done.lastIndexOf(i); if (k >= 0) r.done.splice(k, 1); r.peek = { at: peekKey(i), id: ev.id }; save(); live(); }; }
    function door(i) {
      clickDoor = null;
      var ev = (r.peek && r.peek.at === peekKey(i) && eventFor(r.peek.id)) || findEvent(ats[i]) || findEvent("life") || quiet();
      r.done.push(i);
      playEvent(ev, afterDoor, { room: roomFor(ats[i]), title: names[i], tag: "door", x: i, leave: backOut(i, ev) });
    }
    function afterDoor() {
      // Life also happens on its own. Past 60 burnout, a friend checks in first (once a chapter).
      if (r.burnout >= RU.CHECKIN_AT && !r.flags["checkin" + r.chapter]) {
        r.flags["checkin" + r.chapter] = true;
        var ck = RU.eventById("burn_checkin");
        if (ck) return playEvent(ck, payday, { room: "home-" + r.city, title: "Meanwhile, at home", tag: "checkin" });
      }
      var ev = rnd() < RU.LIFE_CHANCE ? findEvent("life") : null;
      if (ev) playEvent(ev, payday, { room: "home-" + r.city, title: "Meanwhile, at home", tag: "life" });
      else payday();
    }
    function payday() {
      var s0 = r.sanity, u0 = r.burnout, b = RU.payday(r), pay = b.pay, rent = b.rent, petc = b.petc, life = b.life, net = b.net, perkNotes = b.perkNotes;
      if (b.zeroed) zeroed();
      hud(); save();
      if (burnedOut()) return ending("burned");
      // The season's sums over your street as it turns into the next season (winter stays winter: the lease is up).
      clickDoor = null;
      MT.stage.set({ type: "street", city: r.city, season: SEASONS[Math.min(r.season, 2)].toLowerCase(), sel: null, focus: 0.5, done: [] });
      MT.stage.setHots([]);
      panel({ title: SEASONS[r.season - 1] + " is over",
        extra: seasonCard(b, s0, u0),
        actions: [{ label: r.season < 3 ? "Next season" : "Next", go: true, def: true, onClick: r.season === 2 ? souvenir : live }] });
    }
    // The season on one card: where it fell in your stay, the money in and out as bars, and what it did to you.
    function seasonCard(b, s0, u0) {
      var box = document.createElement("div"), c = MT.CITIES[r.city]; box.className = "tally";
      var rows = [["Pay", b.pay]];
      if (b.extra) rows.push(["Your things", b.extra]);
      rows.push([RU.rentShare(r) < 1 && c.rent ? "Your share of rent" : "Rent", -b.rent], ["Food and bills", -b.life], [r.pet.name + "'s food", -b.petc]);
      if (b.care) rows.push(["Childcare", -b.care]);
      var most = rows.reduce(function (m, x) { return Math.max(m, Math.abs(x[1])); }, 1), n = 0;
      function amt(v) { return v ? (v > 0 ? "+" : "−") + money(Math.abs(v)) : "free"; }
      function meter(name, from, to, good) {
        from = Math.round(from); to = Math.round(to);
        var d = to - from, lo = Math.min(from, to), hi = Math.max(from, to), up = d === 0 ? "" : (d > 0) === good ? "good" : "bad";
        return "<div class='tm'><b>" + name + "</b><i class='" + (good ? "" : "hot") + "'><u style='width:" + lo + "%'></u><s class='" + up + "' style='left:" + lo + "%;width:" + (hi - lo) + "%'></s></i><span class='" + up + "'>" + (d ? (d > 0 ? "+" : "−") + Math.abs(d) : "same") + "</span></div>";
      }
      var pl = r.plants[0], chips = b.perkNotes.map(function (x) { return [x, "good"]; });
      if (RU.rentShare(r) < 1 && c.rent) chips.unshift(["Rent split with " + (RU.home(r) === "friends" ? friendNames() : r.partner.name), "good"]);
      if (b.petHappy) chips.push([r.pet.name + " cheered you up", "good"]);
      else if (r.pet.mood < 35) chips.push([r.pet.name + " wants attention", "bad"]);
      if (pl && pl.health < 40) chips.push([pl.name + " is drooping", "bad"]);
      box.innerHTML = "<ol class='tseas' aria-hidden='true'>" + SEASONS.map(function (x, k) { return "<li class='" + (k < r.season ? "on" : "") + "'>" + x + "</li>"; }).join("") + "</ol>" +
        "<div class='trows'>" + rows.map(function (x) {
          return "<div class='tr'><span>" + esc(x[0]) + "</span><i><u class='" + (x[1] > 0 ? "in" : "out") + "' style='width:" + Math.max(x[1] ? 3 : 0, Math.abs(x[1]) / most * 100) + "%;animation-delay:" + (n++ * 0.14 + 0.15) + "s'></u></i><b>" + amt(x[1]) + "</b></div>"; }).join("") + "</div>" +
        "<div class='tnet " + (b.net < 0 ? "bad" : "") + "' style='animation-delay:" + (n * 0.14 + 0.25) + "s'><span>" + (b.net < 0 ? "You lost" : "You saved") + "</span><b>" + money(Math.abs(b.net)) + "</b></div>" +
        "<div class='tms'>" + meter("Sanity", s0, r.sanity, true) + meter("Burnout", u0, r.burnout, false) + "</div>" +
        (chips.length ? "<div class='chips'>" + chips.map(function (x) { return "<span class='chip " + x[1] + "'>" + esc(x[0]) + "</span>"; }).join("") + "</div>" : "");
      if (b.net >= 0) MT.sfx.cash(); else MT.sfx.box();
      return box;
    }
    // Winter: the city hands you its souvenir, wanted or not. It takes up room when you pack.
    function souvenir() {
      var sv = MT.SOUVENIRS[r.city];
      if (!RU.souvenir(r)) return live();
      save();
      var it = MT.STUFF[sv[0]], line = sv[1].replace(/\{partner\|([^}]*)\}/, function (m, alt) { return r.partner ? r.partner.name + "'s family" : alt; });
      roomScene("home-" + r.city, "you", "A souvenir");
      MT.sfx.good();
      panel({ title: "You got: " + it.name, text: line + (it.say ? " (" + it.say + " while you own it. It takes " + it.slots + " slot" + (it.slots > 1 ? "s" : "") + " when you pack.)" : ""),
        actions: [{ label: "Fine. It's mine now.", go: true, def: true, onClick: live }] });
    }
  }
  var clickDoor = null;
  // Seeing the person in this town (js/dates.js): hello, then a date, then the big talk. Once a season.
  function seeDate(i, next) {
    var r = run(), part = RU.datePart(r), ats = ["home", "work", "hang", "odd"];
    clickDoor = null;
    r.flags["date" + r.chapter + "_" + r.season] = true;
    playEvent(MT.dateEvent(r.city, part), next, { room: roomFor(ats[i]), title: part === "date" ? "Date night" : MT.doorNames(r.city)[i], tag: "date", x: i,
      place: part === "date" ? (MT.DATE_PLACES || {})[r.city] : null,
      leave: function () { delete r.flags["date" + r.chapter + "_" + r.season]; save(); next(); } });
  }

  // The start of a life: your two friends let themselves in. Tap one to rename them.
  function meetFriends() {
    var r = run();
    clickDoor = null;
    roomScene("home-" + r.city, "f1", "Your old room");
    MT.stage.scene.actors = [{ look: r.friends[0].look, x: 0.34 }, { look: r.you.look, x: 0.5 }, { look: r.friends[1].look, x: 0.66 }];
    show();
    function show() {
      panel({ title: "Your friends let themselves in", text: "When you move out, they're moving with you and splitting the rent. Pick one to change their name.",
        items: r.friends.map(function (f) {
          var F = MT.FRIENDS.filter(function (x) { return x.id === f.look; })[0];
          return { label: f.name, sub: F.line, onPick: function () { askName("What's their name?", F.names, function (n) { f.name = n; save(); show(); }, show); } };
        }),
        actions: [{ label: "Good to see you", go: true, def: true, onClick: function () { delete r.flags.meet; live(); } }] });
    }
  }

  function moveReason() {
    var r = run();
    var ev = RU.eventById("mv_reason");
    roomScene("home-" + r.city, "you", "Three years later");
    panel({ text: fill(ev.say), actions: [{ label: "Look at the map", go: true, def: true, onClick: function () { r.phase = "choose"; r.trip = null; choose(); } }]
      .concat(RU.dating(r) ? [{ label: "Find " + MT.dateIn(r.city).name + " first", onClick: function () { seeDate(["home", "work", "hang", "odd"].indexOf(MT.dateIn(r.city).at), lastLook); } }] : [], [{ label: "Back to town", onClick: lastLook }]) });
  }
  // Three years are up, but you can still walk around town before you go: rearrange your place, play a missed game, say goodbye.
  function lastLook() {
    var r = run(), c = MT.CITIES[r.city], cg = MT.CITY_GAMES[r.city], ats = ["home", "work", "hang", "odd"], gameAt = gameLeft() ? ats.indexOf(cg.at || "hang") : -1, names = MT.doorNames(r.city);
    clickCity = null; r.phase = "live"; save(); hud(); wantArt("city");
    var sc = MT.stage.set({ type: "street", city: r.city, season: "winter", sel: 0, focus: 0.15, done: [], bonus: gameAt >= 0 ? cg.short : null, bonusAt: gameAt });
    MT.stage.setHots([]);
    var D = !r.partner && !r.flags["date" + r.chapter + "_" + r.season] && MT.dateIn(r.city), dateAt = D ? ats.indexOf(D.at) : -1;
    if (D) sc.date = { look: D.id, name: D.name, at: dateAt };
    var byes = [null, "You turn in your badge. Nobody asks for it. You leave it on the desk anyway, for closure.", "Same seats, same snacks. You say goodbye twice, because you forgot your jacket.", c.oddity + ". Still here. Still odd. You're going to miss it."];
    panel({ title: c.name + " · one last look", text: "The map will wait.", doors: true,
      items: names.map(function (n, i) {
        return { label: n, sub: i === 0 ? "Where your stuff lives" : i === gameAt ? "You never did play this" : "Say goodbye", chips: (i === gameAt ? [["bonus: " + cg.short.toLowerCase(), "good"]] : []).concat(i === dateAt ? [["♥ " + D.name + " is here", "good"]] : []),
          onPick: function () {
            clickDoor = null;
            if (i === 0 && r.stuff.length) return arrange(lastLook);
            if (i === gameAt && i === dateAt) {
              roomScene(roomFor(ats[i]), "date", n);
              return panel({ title: n, text: "One last time.", choices: true, items: [{ label: cg.name, chips: [["bonus", "good"]], onPick: lastGame }, { label: "Talk to " + D.name, chips: [["♥", "good"]], onPick: function () { seeDate(i, lastLook); } }], actions: [{ label: "Back to the street", back: true, onClick: lastLook }] });
            }
            if (i === dateAt) return seeDate(i, lastLook);
            if (i === gameAt) return lastGame();
            roomScene(i ? roomFor(ats[i]) : "home-" + r.city, i === 2 ? "f1" : "you", n);
            panel({ text: byes[i] || "You own nothing, so there's nothing to look at. It's freeing.", actions: [{ label: "Back to the street", go: true, def: true, back: true, onClick: lastLook }] });
          } };
      }),
      onFocus: function (i) { sc.sel = i; sc.focus = [0.15, 0.38, 0.62, 0.85][i]; },
      actions: [{ label: "Open the map", go: true, onClick: function () { clickDoor = null; choose(); } }] });
    clickDoor = function (i) { var b = $("pitems").querySelectorAll(".opt")[i]; if (b) b.click(); };
  }
  // Before you pick a city: who would be coming, and who you'd live with there.
  function party(to) {
    var r = run(), n = r.friends.length, fr = n ? friendNames() : "", p = r.partner && r.partner.name;
    var alone = RU.dating(r) ? " You haven't asked " + MT.dateIn(r.city).name + "." : "";
    if (alone && innerHeight >= 780) return party2() + alone;
    return party2();
    function party2() {
    if (innerHeight < 521 || innerHeight < 780 && innerWidth < innerHeight) return n || p ? "Coming too: " + andList([p].filter(Boolean).concat(n ? r.friends.map(function (f) { return f.name; }) : [])) : "Just you and " + r.pet.name;
    if (to === MT.START_CITY) return n || p ? andList([p].filter(Boolean).concat(r.friends.map(function (f) { return f.name; }))) + (n + (p ? 1 : 0) > 1 ? " come" : " comes") + " with you. You'd live at your mom's." : "It's just you. You'd live at your mom's.";
    if (p) return p + " comes with you, to a place of your own." + (n ? " " + fr + (n > 1 ? " move too, but live" : " moves too, but lives") + " nearby." : "");
    return n ? fr + (n > 1 ? " come" : " comes") + " with you, and you split the rent." : "No friends are coming. It's just you and " + r.pet.name + ", and all the rent.";
    }
  }
  // This city's bonus game, if it hasn't been played in its last season: you can still go back for it before you leave.
  function gameLeft() { var r = run(), cg = MT.CITY_GAMES[r.city]; return cg && !r.flags["booth" + r.chapter + "_2"]; }
  function lastGame() {
    var r = run(), cg = MT.CITY_GAMES[r.city], at = cg.at || "hang";
    hud(); roomScene(roomFor(at), at === "hang" ? "f1" : "you", "One last round");
    MT.mini.start(cg.game, mctx(), function (res) {
      r.flags["booth" + r.chapter + "_2"] = true;
      var notes = apply(res.fx || {}); save();
      panel({ html: tally(res.text, notes, res.fx),
        actions: [{ label: "Continue", go: true, def: true, onClick: function () { if (burnedOut()) return ending("burned"); moveReason(); } }].concat(res.skipped ? [] : [again()]) });
    });
  }

  // ---------- Choose: the map, then a route ----------
  function choose() {
    var r = run(); r.phase = "choose"; delete r.pending; save(); hud();
    if (!r.trip || !r.trip.options) {
      // Every other city is on offer, nearest first. Farther moves cross more roads: more legs, gas and stops.
      var nb = Object.keys(MT.CITIES).filter(function (id) { return id !== r.city; }).map(function (id) { return MT.tripTo(r.city, id); })
        .filter(Boolean).sort(function (a, b) { return a.hops - b.hops || dist(a.to) - dist(b.to); });
      r.trip = { options: nb.map(function (n) { return { to: n.to, biomes: n.biomes, path: n.path, hops: n.hops, reason: pick(MT.CITIES[n.to].reasons) }; }) };
      save();
    }
    var opts = r.trip.options;
    opts.forEach(function (o) { if (!o.path) { var tr = MT.tripTo(r.city, o.to); o.path = tr.path; o.hops = tr.hops; } });  // older saves
    var sc = MT.stage.set({ type: "map", from: r.city, options: opts.map(function (o) { return o.to; }), paths: opts.map(function (o) { return o.path; }), lived: r.lived, sel: 0, focus: MT.CITIES[r.city].x, carAt: r.city });
    // One postcard at a time instead of a long list: flip through them, or tap a flag on the map (again to go there).
    var at = Math.max(0, opts.map(function (o) { return o.to; }).indexOf(r.trip.look)), cityIds = Object.keys(MT.CITIES), ends = Object.keys(MT.ENDINGS).length;
    function card(i, from) {
      at = (i + opts.length) % opts.length;
      var o = opts[at], c = MT.CITIES[o.to], n = ends + cityIds.indexOf(o.to), box = document.createElement("div");
      r.trip.look = o.to; sc.sel = at; sc.focus = c.x;
      var chips = [["rent " + (c.rent ? money(c.rent) : "free"), c.rent > 1500 ? "bad" : ""], ["pay " + money(c.pay), "good"]].concat(r.lived.indexOf(o.to) >= 0 ? [["lived here", ""]] : []);
      box.className = "postcard";
      box.innerHTML = "<button type='button' class='btn dstep' aria-label='Previous city'>◀</button><div class='pc'><span class='th' style='background-position:" + (n % 6) * 20 + "% " + Math.floor(n / 6) * 25 + "%'></span><div class='pt'><b>" + esc(c.name) + "</b><small>" + esc(c.type) + "</small><em>“" + esc(o.reason) + "”</em></div><span class='chips'>" +
        chips.map(function (x) { return "<span class='chip " + x[1] + "'>" + esc(x[0]) + "</span>"; }).join("") + "</span></div><button type='button' class='btn dstep' aria-label='Next city'>▶</button>";
      var b = box.querySelectorAll("button");
      b[0].addEventListener("click", function () { MT.sfx.tick(); card(at - 1, 0); }); b[1].addEventListener("click", function () { MT.sfx.tick(); card(at + 1, 1); });
      panel({ title: "Where next? (" + (at + 1) + " of " + opts.length + ")", text: party(o.to), extra: box,
        actions: [{ label: "Go to " + c.name, go: true, def: true, onClick: function () { routes(at); } }].concat([{ label: "Back to town", back: true, onClick: lastLook }]) });
      if (from != null && (document.documentElement.classList.contains("kb") || input.device() === "pad")) box.querySelectorAll("button")[from].focus({ preventScroll: true });
      clickCity = function (k) { if (k === at) routes(k); else { MT.sfx.tick(); card(k); } };
    }
    card(at);
    function dist(id) { var a = MT.CITIES[r.city], b = MT.CITIES[id]; return Math.hypot(a.x - b.x, a.y - b.y); }
    function routes(i) {
      clickCity = null; at = i;
      var o = opts[i];
      sc.sel = i;
      var plans = {};
      Object.keys(MT.ROUTES).forEach(function (k) {
        var legs = RU.planRoute(r, o, k, rnd);
        plans[k] = legs;
      });
      panel({ title: "To " + MT.CITIES[o.to].name + ": pick a route", tight: true, text: innerHeight < 521 || innerWidth < innerHeight ? party(o.to) : party(o.to) + " Each route shows its roadside stops ahead of time.",
        items: Object.keys(MT.ROUTES).map(function (k) {
          var R = MT.ROUTES[k], stops = [];
          plans[k].forEach(function (lg) { lg.stops.forEach(function (s) { if (stops.indexOf(s) < 0) stops.push(s); }); });
          return { label: R.name + (innerHeight < 521 || innerWidth < innerHeight ? "" : ": " + R.line), sub: "Stops: " + (stops.map(function (s) { return MT.STOPS[s].name; }).join(", ") || "none"),
            chips: [[plans[k].length + " legs", ""], ["gas ~" + money(R.gas * plans[k].length), "bad"], [R.sanity >= 0 ? "easy on sanity" : "long hours", R.sanity >= 0 ? "good" : "bad"]],
            onPick: function () { RU.takeRoute(r, plans[k]); r.trip = { to: o.to, route: k, legs: plans[k], leg: 0, pace: "normal", options: opts }; r.phase = "pack"; save(); wantArt("trip"); pack(); } };
        }),
        actions: [{ label: "Back to the map", onClick: choose }] });
    }
  }
  var clickCity = null, pickActor = null;

  // ---------- Pack: slots, not a fitting puzzle ----------
  function pack() {
    var r = run(); r.phase = "pack"; hud();
    var t = r.trip;
    roomScene("home-" + r.city, "you", "Packing up");
    MT.stage.scene.items = r.stuff; MT.stage.scene.place = placed(); MT.stage.scene.decor = null;
    MT.stage.scene.actors = [{ look: r.you.look, x: 0.5 }];
    var vanFriend = RU.vanFriend(r);
    panel({ title: "Pick a vehicle", duo: true, text: innerHeight < 780 ? "" : "Your stuff has to fit. People, pets and the plant ride along.",
      items: Object.keys(MT.VEHICLES).map(function (k) {
        var v = MT.VEHICLES[k];
        var ok = (k !== "van" || vanFriend) && (k !== "pods" || r.money >= v.cost);
        return { label: v.name, sub: fill(v.line), disabled: !ok, chips: [[RU.slotsFor(r, k) + " slots" + ((r.kids || []).length ? " after car seats" : ""), ""], [v.cost ? money(v.cost) : "free", v.cost ? "bad" : "good"]],
          onPick: function () { t.vehicle = k; shelf(); } };
      }), actions: [{ label: "Back to the map", back: true, onClick: choose }] });
    function shelf() {
      var c = mctx(); c.opts = { vehicle: t.vehicle, stuff: r.stuff, take: t.take, seats: (r.kids || []).length };
      MT.mini.start("pack", c, function (res) {
        if (res.change) { t.take = null; return pack(); }
        t.take = res.take; leftovers();
      });
    }
    function leftovers() {
      var left = r.stuff.filter(function (id) { return t.take.indexOf(id) < 0; });
      var sell = left.reduce(function (s, id) { return s + MT.STUFF[id].value; }, 0);
      function go(gain) {
        RU.leave(r, t.vehicle, t.take, gain); t.take = null; t.leg = 0;
        r.phase = "drive"; save(); hud(); drive();
      }
      if (!left.length) return go(0);
      placeScene({ stop: "curb", items: left }, "you", "The curb");
      panel({ title: "What about the rest?", text: left.map(function (id) { return MT.STUFF[id].name; }).join(", ") + ".",
        items: [{ label: "Yard sale", sub: "Strangers haggle over your past. Worth about " + money(sell) + " if you hold firm.", chips: [["haggle", "good"]], onPick: function () {
                  var c = mctx(); c.opts = { left: left };
                  MT.mini.start("yard", c, function (res) { r.sanity = clamp(r.sanity + ((res.fx && res.fx.sanity) || 0), 0, 100); hud(); panel({ text: res.text, actions: [{ label: "Hit the road", go: true, def: true, onClick: function () { go(res.earned || 0); } }].concat(res.skipped ? [] : [again()]) }); });
                } },
                { label: "Leave it on the curb", sub: "Someone will want it. Someone always does.", chips: [["free", ""], ["+2 sanity", "good"]], onPick: function () { r.sanity = clamp(r.sanity + 2, 0, 100); go(0); } }] });
    }
  }

  // ---------- Drive: legs on the diorama road ----------
  var driving = null;
  // Who's in the car: your partner up front (or the friend whose van it is), then your friends; alone, the pet calls shotgun.
  function crewIn(r) {
    var vf = r.vehicle === "van" ? RU.vanFriend(r) : null, all = (r.partner ? [r.partner] : []).concat(r.friends);
    return all.sort(function (a, b) { return (b === r.partner) - (a === r.partner) || (b === vf) - (a === vf); });
  }
  function riding(r) {
    return { crew: crewIn(r).map(function (p) { return p.look; }), pet: r.pet ? r.pet.kind : null,
      kids: (r.kids || []).map(function (k) { return RU.kidLook(r, k); }) };
  }
  function drive() {
    var r = run(), t = r.trip; r.phase = "drive"; hud(); wantArt("trip");
    if (t.leg >= t.legs.length) return load99(r, arrive);
    // Closed the page while stopped at the roadside signs? That leg is driven and paid for: show the signs again.
    var signs = t.at === "signs" && t.leg > 0 && t.legs[t.leg - 1].stops.length > 0, n = signs ? t.leg - 1 : t.leg;
    if (!signs) delete t.at;
    var pend = r.pending || {}, pendEv = pend.over ? null : eventFor(pend.id);
    if (pend.over && signs) { signs = false; n = t.leg; delete t.at; }   // that stop is done
    if (pend.over || !pendEv || !/^(road|stop)$/.test(pend.tag) || (pend.tag === "stop") !== signs) { delete r.pending; pendEv = null; }
    var lg = t.legs[n], R = MT.ROUTES[t.route];
    var lights = t.legs.length > 3 ? ["morning", "day", "golden", "dusk"] : ["morning", "day", "golden"];
    // The sky for this stretch: mostly the biome's own, sometimes bluer, pinker, stormy or (at the end of a long trip) night.
    var light = lights[n % lights.length], q = (((r.seed || 0) % 997) * 7 + r.chapter * 131 + n * 59) % 100 / 100, sky = null;
    if (light === "dusk") sky = q < 0.65 ? "night" : "pink";
    else if (light === "morning") sky = q < 0.35 ? "pink" : q < 0.6 ? "blue" : q < 0.7 ? "storm" : null;
    else if (light === "day") sky = q < 0.45 ? "blue" : q < 0.65 ? "storm" : null;
    else sky = q < 0.25 ? "pink" : q > 0.9 ? "night" : null;
    if (sky === "night" || sky === "storm") light = sky;
    var stopLegs = []; t.legs.forEach(function (l, k) { if (l.stops.length && k < t.legs.length - 1) stopLegs.push(k); });
    var sc = MT.stage.set({ type: "road", biome: lg.biome, dist: 0, speed: 1, carKind: r.vehicle, light: light, sky: sky, focus: 0.42,
      variant: n + (t.to.length % 3), driver: r.you.look,
      riders: riding(r), 
      trip: { from: MT.CITIES[r.city].name, to: MT.CITIES[t.to].name, legs: t.legs.length, leg: n, frac: signs ? 1 : 0, stops: stopLegs } });
    MT.stage.preload([sky ? "road-" + sky + "-sky" : "wheel", "road-" + lg.biome + "-sky", "road-" + lg.biome + "-far", "road-" + lg.biome + "-mid", "road-" + lg.biome + "-ground"]);
    driving = { t: 0, secs: MT.PACE[t.pace].secs, eventAt: pendEv ? 0 : rnd() < 0.6 ? 0.35 + rnd() * 0.3 : 2, evDone: t.evLeg === n && !pendEv, paused: signs, done: signs, sc: sc, clock: 0, chatAt: 0.8 };
    // A short stand-in for a line, so the save stays small.
    function lineId(s) { for (var h = 7, i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 46655; return h.toString(36); }
    // Somebody in the car always has something to say, every few seconds, and the group chat checks in.
    function chatter() {
      var C = MT.CHAT, said = t.said || (t.said = []), heard = r.heard || (r.heard = []), pool = [], seats = crewIn(r).slice(0, r.vehicle === "truck" ? 2 : 4), mate = seats.length ? pick(seats) : null, who = mate ? mate.look : "you";
      // A line is a string, or [line, from age, to age] for one that belongs to certain years (age 22 is 2008).
      function add(list, speaker, weight, extra) {
        (list || []).forEach(function (s) {
          if (Array.isArray(s)) { if (r.age < s[1] || r.age > (s[2] || 99)) return; s = s[0]; }
          if (said.indexOf(s) < 0) for (var k = 0; k < weight; k++) pool.push([s, speaker, extra]);
        });
      }
      add(C.biome[lg.biome], who, 2);
      var on = MT.radio && MT.radio.playing && MT.radio.playing();
      if (on) add(C.radio[on], who, 3);
      if (r.pet) add(C.pet[r.pet.kind], "pet", 1);
      // Your friends are in the car, so the group chat is whoever got left behind.
      var left = (r.gone || []).concat(["Kevin", "Dev"]).filter(function (n) { return !crewIn(r).some(function (p) { return p.name === n; }); });
      if (left.length) add(C.phone, "phone", 1, pick(left));
      add(C.you, "you", 1);
      if (t.pace === "push" && mate) add(C.push, who, 3);
      if ((r.kids || []).length) add(C.kid, who, 3);
      if (!pool.length) return;
      // Lines nobody has said yet in this life come before ones from an earlier drive.
      var fresh = pool.filter(function (x) { return heard.indexOf(lineId(x[0])) < 0; });
      if (fresh.length) pool = fresh;
      var c = pool[Math.floor(rnd() * pool.length)], text = c[0];
      said.push(text); if (said.length > 60) said.shift();
      heard.push(lineId(text)); if (heard.length > 120) heard.shift();
      var fr = c[2] || "Someone";
      text = text.replace(/\{p\}/g, r.partner ? r.partner.name : "").replace(/\{pet\}/g, r.pet ? r.pet.kind : "plant").replace(/\{f\}/g, fr).replace(/\{k\}/g, (r.kids || [])[0] ? pick(r.kids).name : "the baby");
      sc.chat = { text: text, who: c[1], name: c[1] === "pet" ? r.pet.name : c[1] === "you" ? (mate ? r.you.name : null) : mate && c[1] === mate.look ? mate.name : null, from: c[1] === "phone" ? fr : null, until: driving.clock + Math.max(6.5, 3.5 + text.length * 0.065) };
      if (c[1] === "phone") MT.sfx.tick();
    }
    if (!signs) paceUI();
    function paceUI() {
      var P = MT.PACE;
      panel({ row: true, title: "Leg " + (t.leg + 1) + " of " + t.legs.length + " to " + MT.CITIES[t.to].name, text: MT.BIOMES[lg.biome].name + ". The car drives itself. You set the pace." + (crewIn(r).length ? " Riding along: " + andList(crewIn(r).map(function (p) { return p.name; })) + "." : ""),
        items: Object.keys(P).map(function (k) {
          var p = P[k];
          return { label: p.name + (t.pace === k ? " (now)" : ""), on: t.pace === k, chips: [[k === "push" ? "fast, hard on everyone" : k === "chill" ? "slow, nice" : "steady", k === "push" ? "bad" : k === "chill" ? "good" : ""]],
            onPick: function () { t.pace = k; driving.secs = P[k].secs; paceUI(); } };
        }) });
    }
    driving.paceUI = paceUI;
    driving.tick = function (dt) {
      if (driving.paused || driving.done || openSheets()) return;
      var p = MT.PACE[t.pace];
      driving.t += dt / driving.secs; sc.trip.frac = driving.t;
      sc.speed = p.speed; sc.dist += dt * 520 * p.speed;
      driving.clock += dt;
      if (sc.chat && driving.clock > sc.chat.until) sc.chat = null;
      // One line after another, with a breath between. A leg is only 5 to 11 seconds, so the gap has to be short.
      if (!sc.chat && driving.clock > driving.chatAt && !(sc.sign && sc.say)) { chatter(); if (sc.chat) driving.chatAt = sc.chat.until + 1.2; }
      // A road event waits for whoever is talking to finish (the trip holds still, the scenery keeps rolling).
      if (!driving.evDone && driving.t >= driving.eventAt && sc.chat && sc.chat.who !== "phone" && driving.clock < sc.chat.until) { driving.t = driving.eventAt; sc.trip.frac = driving.t; }
      else if (!driving.evDone && driving.t >= driving.eventAt) {
        driving.evDone = true; driving.paused = true; sc.chat = null; t.evLeg = n;
        var ev = pendEv || findEvent("road"), seenIt = !!pendEv; pendEv = null;
        if (ev) { MT.sfx.honk(); playEvent(ev, function () { MT.stage.set(sc); driving.paused = false; paceUI(); }, { keepScene: true, tag: "road", again: seenIt }); }
        else driving.paused = false;
      }
      // Near the end of a leg with stops, the sign rolls in with the roadside and arrives as the leg ends.
      if (lg.stops.length && t.leg + 1 < t.legs.length) {
        var left = Math.max(0, 1 - driving.t) * driving.secs * 520 * p.speed;
        if (left < 2600) { if (!sc.sign) signFor(lg); sc.signX = left; }
      }
      if (driving.t >= 1) { driving.paused = true; driving.done = true; sc.signX = 0; legDone(); }
    };
    function legDone() {
      var o = RU.legDone(r, t, lg, rnd);
      var notes = ["Gas: −" + money(o.gas)];
      if (t.leg < t.legs.length && lg.stops.length) t.at = "signs";
      if (o.broke) { notes.push("Something broke in the back: " + MT.STUFF[o.broke].name); MT.sfx.thump(); }
      if (o.zeroed) zeroed();
      hud(); save();
      if (burnedOut()) { driving = null; return ending("burned"); }
      if (o.towed) {
        notes.push("The car gave up. A tow and a new belt: −$300.");
        if (!lg.stops.length && t.leg < t.legs.length) placeScene({ stop: "shoulder", car: true, title: "Broken down" }, "you");
      }
      if (t.leg >= t.legs.length) {
        driving = null;
        panel({ title: "You made it", text: notes.join(" · "), actions: [{ label: "Pull up to the new place", go: true, def: true, onClick: function () { load99(r, arrive); } }] });
        return;
      }
      if (!lg.stops.length) { panel({ text: notes.join(" · "), actions: [{ label: "Keep driving", go: true, def: true, onClick: drive }] }); return; }
      signsUp(notes.join(" · "));
    }
    // One sign, one choice: pull in at the place on the sign, or don't. (A leg planned with two stops,
    // in a save from before Dec 11, 2026, offers just the one on its sign.)
    function signsUp(text) {
      if (!sc.sign) signFor(lg);
      var s = signStop(lg);
      panel({ title: "A sign ahead", text: text,
        items: [{ label: "Stop at " + MT.STOPS[s].name, sub: MT.STOPS[s].sign, onPick: function () { stop(s); } },
          { label: "Keep driving", sub: "Make good time.", onPick: function () { delete t.at; driving = null; drive(); } }] });
    }
    function signStop(l) { return l.stops.indexOf("couch") >= 0 ? "couch" : l.stops[0]; }
    // An old friend's town gets a welcome sign and a thought out loud; other stops put up their own sign.
    function signFor(l) {
      if (l.stops.indexOf("couch") >= 0) { var tb = MT.TOWNS[l.biome] ? l.biome : "plains"; sc.sign = { key: "sign-town-" + tb, town: MT.TOWNS[tb].town, pop: MT.TOWNS[tb].pop }; sc.say = "Hey, doesn't Dev from college live here?"; }
      else { sc.sign = { key: "sign-" + l.stops[0], text: MT.STOPS[l.stops[0]].sign }; signLine(l.stops[0]); }
    }
    // Whoever's riding shotgun reads the sign out loud (a line from MT.CHAT.stop), one they haven't said lately.
    function signLine(id) {
      var lines = ((MT.CHAT.stop || {})[id] || []).map(function (x) { return Array.isArray(x) ? x[0] : x; });
      if (!lines.length) return;
      var heard = r.heard || (r.heard = []), fresh = lines.filter(function (x) { return heard.indexOf(lineId(x)) < 0; }), pick1 = (fresh.length ? fresh : lines)[Math.floor(rnd() * (fresh.length || lines.length))];
      heard.push(lineId(pick1)); if (heard.length > 120) heard.shift();
      var seats = crewIn(r);
      sc.say = pick1; sc.sayName = seats.length ? pick(seats).name : null;
    }
    if (signs && pendEv) stop(pend.x, pendEv);
    else if (signs) { signFor(lg); sc.signX = 0; sc.speed = 0; signsUp(""); }
    function stop(s, back) {
      driving = null;
      var st = MT.stage.set({ type: "stop", id: s, biome: lg.biome, focus: 0.5, carKind: r.vehicle, actors: [{ look: r.you.look, x: 0.42 }] });
      var ev = back || findEvent("stop:" + s);
      if (!ev) ev = quiet();
      var other = whoLook(speaker(ev));
      if (other) st.actors.push({ look: other, x: 0.48 });
      if (!back) RU.stopPerks(r, s).forEach(function (id) { toast(MT.STUFF[id].name + ": " + MT.STUFF[id].say + "."); hud(); });
      playEvent(ev, function () { delete t.at; drive(); }, { keepScene: true, tag: "stop", x: s, again: !!back });
    }
  }

  // ---------- Who lives with you ----------
  function andList(a) { return a.length < 2 ? a[0] || "" : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function friendNames() { return andList(run().friends.map(function (f) { return f.name; })); }
  // One sentence on moving in: who came with you, and whose place it is.
  function homeNews(was) {
    var r = run(), at = RU.home(r), fr = friendNames(), n = r.friends.length, nearby = n ? " " + fr + " moved here too, but got " + (n > 1 ? "their own places." : "their own place.") : "";
    if (at === "parents") return (r.partner ? "You and " + r.partner.name + " are in your old room." : "You have your old room back.") + (n ? " " + fr + (n > 1 ? " are" : " is") + " staying with family across town." : "");
    if (at === "friends") return fr + (was === "friends" ? " came along, and you're splitting the rent again." : n > 1 ? " took the other rooms, so you're splitting the rent." : " took the other room, so you're splitting the rent.");
    if (at === "partner") return was === "partner" ? "You and " + r.partner.name + " are splitting the rent again." + (n ? " " + fr + (n > 1 ? " live" : " lives") + " around the corner." : "") : "This one's just for you and " + r.partner.name + ": your first place together." + nearby;
    return was === "own" ? "It's just you again, and all the rent is yours." : "You have a place all to yourself, and all the rent too.";
  }
  function livesWith() {
    var r = run(), at = RU.home(r), L = at === "friends" ? r.friends.map(function (f) { return f.name; }) : at === "parents" ? ["Mom"] : [];
    if (r.partner && (at === "partner" || at === "parents")) L.push(r.partner.name);
    return L.concat((r.kids || []).map(function (k) { return k.name || "the baby"; }), [r.pet.name]);
  }
  function livesHere(gain) {
    var d = document.createElement("div"); d.className = "liveshere";
    d.innerHTML = "<b>Living here</b> " + ["You"].concat(livesWith()).map(function (x) { return "<span class='chip'>" + esc(x) + "</span>"; }).join(" ") + "<span class='chip good'>+" + gain + " sanity</span>";
    return d;
  }
  // A friend has just moved away for good: say what that changes.
  function goodbye(f, was, next) {
    var r = run(), at = RU.home(r), left = friendNames();
    // Out front: their car packed to the roof, and everyone who's still here, waving.
    // (Beside a parked car, the first one stands nearest it: that's the one leaving.)
    var cast = [f.look, r.you.look].concat(r.friends.map(function (x) { return x.look; })).slice(0, 4);
    if ((MT.ART || {})["stop-curb"]) MT.stage.set({ type: "stop", id: "curb", focus: 0.5, carKind: "hatch", actors: cast.map(function (l) { return { look: l }; }) });
    MT.sfx.box();
    panel({ title: f.name + " won't be coming along anymore",
      text: (left ? left + " is still with you." : "That's the last of the old crew.") +
        (was !== "friends" ? "" : at === "friends" ? " You two split the rent now." : at === "partner" ? " It's just you and " + r.partner.name + " at home now, and you split the rent." : " You have the place to yourself, and all the rent too."),
      actions: [{ label: "Continue", go: true, def: true, onClick: next }] });
  }

  // ---------- Arrive: unpack into an empty home ----------
  function arrive() {
    var r = run(), t = r.trip; r.phase = "arrive"; driving = null;
    var to = t.to;
    if (r.city !== to) { t.was = RU.home(r); RU.arrive(r, to); var born = RU.birth(r, rnd); if (born) t.baby = born.look; save(); }
    hud();
    var sc = MT.stage.set({ type: "room", key: "home-" + to, enter: true, place: placed(), title: "The new place", items: [], all: r.stuff, actors: housemates(), pet: r.pet.kind, plant: r.plants[0], focus: 0.5 });
    // Everyone who lives here, standing in it.
    function housemates() {
      var at = RU.home(r), them = (at === "friends" ? r.friends : r.partner ? [r.partner] : []).map(function (p) { return p.look; });
      var xs = [[0.5], [0.4, 0.6], [0.34, 0.5, 0.66]][them.length], all = them.length > 1 ? [them[0], r.you.look, them[1]] : [r.you.look].concat(them);
      return all.map(function (l, n) { return { look: l, x: xs[n] }; }).concat((r.kids || []).map(function (kd) { return { look: RU.kidLook(r, kd), x: 0.5 }; }));
    }
    var k = 0;
    (function unpack() {
      if (k < r.stuff.length) { sc.items.push(r.stuff[k++]); MT.sfx.box(); setTimeout(unpack, MT.reducedMotion() ? 0 : 260); }
    })();
    // Unpacking: the things you brought make the place feel like home. The more you love them, the more sanity.
    if (t.gain == null) { t.gain = RU.unpack(r); save(); }   // once, even if you reload here
    var gain = t.gain;
    var fav = r.stuff.slice().sort(function (a, b) { return MT.STUFF[b].joy - MT.STUFF[a].joy; })[0];
    hud();
    panel({ title: "Welcome to " + MT.CITIES[to].name, text: MT.CITIES[to].blurb + " " + homeNews(t.was) + " " +
      (fav ? "Once " + (/^(the )?grandma/i.test(MT.STUFF[fav].name) ? "" : "the ") + MT.STUFF[fav].name.toLowerCase().replace(/^the /, "").replace(/^grandma/, "Grandma") + " is out, it feels like home." : "You own nothing. It's freeing."), extra: livesHere(gain),
      actions: (r.stuff.length ? [{ label: "Arrange your things", onClick: function () { arrange(next); } }] : []).concat([{ label: "Continue", go: true, def: true, onClick: next }]) });
    function next() { if (t.baby && !t.named) newKid(); else minis(); }
    // The baby arrived somewhere between the old place and the new one. Name them, then carry on.
    function newKid() {
      var kd = (r.kids || []).filter(function (x) { return x.look === t.baby; })[0], K = MT.KIDS.filter(function (x) { return x.id === t.baby; })[0];
      if (!kd || !K) { t.named = true; return minis(); }
      if ((MT.ART || {})["room-place-hospital"]) MT.stage.set({ type: "room", key: "place-hospital", title: "Somebody new", focus: 0.5, enter: true,
        actors: [{ look: r.you.look }].concat(r.partner ? [{ look: r.partner.look }] : [], [{ look: RU.kidLook(r, kd) }]) });
      MT.sfx.good();
      panel({ title: "Somebody new", text: (r.partner ? r.partner.name + " and you" : "You") + " had a baby somewhere between the last place and this one. The plant has been demoted to second-youngest.",
        actions: [{ label: "Name the baby", go: true, def: true, onClick: function () {
          askName("What's the baby's name?", K.names, function (name) { kd.name = name; t.named = true; save(); toast(name + " joined the party."); minis(); });
        } }] });
    }
    function minis() {
      var list = [];
      if (!t.parked) list.push("park");   // every vehicle has to be parked at the new place
      if (!t.couched && RU.needsCouchGame(r, to)) list.push("couch");
      if (!list.length) return chapterEnd();
      var kind = list[0];
      if (kind === "park") t.parked = true; else t.couched = true;
      MT.mini.start(kind, mctx(), function (res) {
        var notes = apply(res.fx || {});
        panel({ html: tally(res.text, notes, res.fx), actions: [{ label: "Continue", go: true, def: true, onClick: minis }].concat(res.skipped ? [] : [again()]) });
      });
    }
    function chapterEnd() {
      r.trip = null;
      RU.chapterPerks(r, rnd).forEach(function (o) { toast(MT.STUFF[o.id].name + " paid out: +" + money(o.p.money) + "!"); MT.sfx.good(); hud(); });
      r.phase = "live"; save();
      if (RU.lifeOver(r)) {
        return ending(pickEnding());
      }
      live();
    }
  }

  // ---------- Endings ----------
  function pickEnding() { return RU.pickEnding(run()); }
  function score(r) { return RU.score(r); }
  function ending(id) {
    var r = run(); driving = null;
    var sc = score(r), rec = data.records, E = MT.ENDINGS[id];
    if (rec.endings.indexOf(id) < 0) rec.endings.push(id);
    r.lived.forEach(function (c) { if (rec.cities.indexOf(c) < 0) rec.cities.push(c); });
    rec.best = Math.max(rec.best, sc);
    rec.lives.push({ name: r.you.name, ending: id, cities: r.lived.slice(), score: sc, age: r.age, at: Date.now() });
    if (rec.lives.length > 30) rec.lives.shift();
    var cities = r.lived.slice();
    // The chore wheel is for people who still have roommates.
    var line = fill(id === "roommates" && RU.home(r) !== "friends" ? "Forty, and the landlord still has your deposit. You hung the pictures anyway, with real nails." : E.line).replace(/^[a-z]/, function (c) { return c.toUpperCase(); }), extra = id === "burned" ? "The party drove you back to your parents' place to recover." : r.flags.kids_maybe && !(r.kids || []).length ? fill("And {partner} is still holding that tiny sock.") : (r.kids || []).length ? fill("{kid} drew the whole trip on the fridge. You're the tall one.") : "";
    data.run = null; save();
    $("hud").hidden = true;
    // Who's in the picture.
    var you = { look: r.you.look, mood: id === "burned" ? "tired" : "happy" }, mate = r.partner ? [{ look: r.partner.look, mood: "happy" }] : [], pals = r.friends.slice(0, 3).map(function (f) { return { look: f.look, mood: "happy" }; });
    var kids = (r.kids || []).map(function (k) { return { look: RU.kidLook(r, k) }; });
    var cast = id === "bedroom" || id === "burned" ? [you, { look: "mom" }].concat(pals.slice(0, 2)) : id === "found" || id === "roommates" ? [you].concat(mate, pals) : id === "cult" ? [you, { look: "mystic" }].concat(pals) : id === "guitar" ? [you].concat(pals.slice(0, 2)) : [you].concat(mate);
    if (kids.length && id !== "bedroom") cast = cast.slice(0, 4).concat(kids);
    MT.stage.set({ type: "end", ending: id, cities: cities, actors: cast, pet: r.pet.kind, plant: r.plants[0] || null, focus: 0.5 });
    var life = { run: r, ending: id, name: E.name, line: line, score: sc, cities: cities, actors: cast };
    MT.sfx[id === "burned" ? "bad" : "good"]();
    panel({ title: E.name,
      html: esc(line) + (extra ? " " + esc(extra) : "") + "<br><small>Score " + sc + " · " + cities.map(function (c) { return MT.CITIES[c].name; }).join(" → ") +
        " · Endings found: " + rec.endings.length + " of " + Object.keys(MT.ENDINGS).length + ".</small>",
      actions: [{ label: "Your scrapbook", onClick: function () { MT.album.scrapbook(life); } }, { label: "New life", go: true, def: true, onClick: function () { setup(); } }, { label: "Title", onClick: showTitle }] });
  }

  // ---------- The street's yellow box: it follows the mouse, the arrow keys (and A and D) and the controller ----------
  function doorButtons() { return clickDoor && MT.stage.scene.type === "street" && !$("panel").hidden ? $("pitems").querySelectorAll(".opt") : []; }
  function lightDoor(i) {
    var sc = MT.stage.scene, a = document.activeElement;
    if (i == null || sc.sel === i || !doorButtons()[i]) return;
    sc.sel = i;
    // The mouse took over: let go of the old door, so Enter can't open one that isn't lit.
    if (a && a.closest && a.closest("#panel")) a.blur();
  }
  // Before the menus see a key: start from the lit door, so the first press already moves (or opens it).
  addEventListener("keydown", function (e) {
    if (openSheets() || !$("title").hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    var b = doorButtons(), side = { KeyA: -1, KeyD: 1 }[e.code], a = document.activeElement;
    if (!b.length || !(side || /^(Arrow.*|Enter|NumpadEnter|Space)$/.test(e.code))) return;
    if (!a || a === document.body) { a = b[MT.stage.scene.sel || 0]; a.focus({ preventScroll: true }); }
    var at = Array.prototype.indexOf.call(b, a);
    if (side && at >= 0 && b[at + side]) b[at + side].focus({ preventScroll: true });
  }, true);

  // ---------- Pointer: doors and cities on the diorama ----------
  $("c").addEventListener("pointerdown", function (e) {
    MT.sfx.unlock();
    if (e.button || !e.isPrimary) return;   // the first finger, or the main mouse button
    try { $("c").setPointerCapture(e.pointerId); } catch (err) {}   // keep following a thumb that slides over the panel
    if (MT.mini.active()) { MT.mini.pointer("down", e); return; }
    if (MT.stage.scene.radio && MT.radio && MT.radio.pointer("down", MT.stage.toScene(e.clientX, e.clientY))) return;
    if (arranging && MT.stage.scene.arrange) { arranging("down", MT.stage.toScene(e.clientX, e.clientY)); return; }
    var id = MT.stage.hit(e.clientX, e.clientY);
    if (id == null) { var z = run() && $("title").hidden && MT.stage.touchAt(e.clientX, e.clientY); if (z) touched(z); else MT.stage.hush(); return; }
    var s = MT.stage.scene.type;
    if (s === "street" && clickDoor) clickDoor(id);
    if (s === "map" && clickCity) clickCity(id);
    if (s === "room" && pickActor) pickActor(id);
  });
  $("c").addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse") return;
    var door = doorButtons().length ? MT.stage.hit(e.clientX, e.clientY) : null;
    lightDoor(door); $("c").style.cursor = door == null ? "" : "pointer";
  });
  $("c").addEventListener("pointermove", function (e) { if (!e.isPrimary) return; if (MT.mini.active()) MT.mini.pointer("move", e); else if (arranging) arranging("move", MT.stage.toScene(e.clientX, e.clientY)); else if (MT.radio) MT.radio.pointer("move", MT.stage.toScene(e.clientX, e.clientY)); });
  ["pointerup", "pointercancel"].forEach(function (up) { addEventListener(up, function (e) { if (!e.isPrimary) return; if (MT.mini.active()) MT.mini.pointer("up", e); else if (arranging) arranging("up", MT.stage.toScene(e.clientX, e.clientY)); else if (MT.radio) MT.radio.pointer("up", MT.stage.toScene(e.clientX, e.clientY)); }); });

  // ---------- Loop ----------
  var last = performance.now();
  var oops = 0;
  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000) * (MT.timeScale || 1); last = now;
    requestAnimationFrame(loop);   // first, so one bad frame can't stop the game
    try { step(dt); oops = 0; }
    catch (e) { if (oops++ === 0) { console.error(e); MT.stage.reset(); } }
  }
  function step(dt) {
    input.update();
    if (input.pressed("mute")) { var s = ML.input.settings.get(); ML.input.settings.set({ sound: !s.sound }); toast(s.sound ? "Sound off" : "Sound on"); }
    if (input.pressed("help") && openSheets() === 0) openSheet("help");
    if (openSheets()) dt = 0;  // a sheet pauses the world
    if (MT.mini.active()) { if (dt) MT.mini.update(dt, input); }
    else if (driving && driving.tick) {
      var tr = run() && run().trip;
      if (!tr) driving = null;
      else if (!openSheets() && !driving.paused) {
        var order = ["chill", "normal", "push"], t = tr, i = order.indexOf(t.pace);
        if (input.pressed("faster") && i < 2 && document.activeElement && !document.activeElement.closest("#panel")) { t.pace = order[i + 1]; driving.secs = MT.PACE[t.pace].secs; driving.paceUI(); }
        if (input.pressed("slower") && i > 0 && document.activeElement && !document.activeElement.closest("#panel")) { t.pace = order[i - 1]; driving.secs = MT.PACE[t.pace].secs; driving.paceUI(); }
      }
      if (driving) driving.tick(dt);
    }
    if (MT.music) MT.music.frame(dt, $("title").hidden ? run() : null, false);
    // The car radio (js/radio.js) is put away for now (owner, Dec 11, 2026): drives are too short to hear it.
    MT.stage.frame(dt);
  }

  MT.stage.init($("c"));
  if (MT.radio) MT.radio.attach({
    run: function () { return data.run; },
    leg: function () { var r = data.run; return r && r.trip ? r.age + "-" + r.trip.to + "-" + r.trip.leg : ""; },
    song: function () { var r = data.run; if (!r) return; r.sanity = clamp(r.sanity + 3, 0, 100); hud(); MT.sfx.good(); toast("Your song! +3 sanity"); }
  });
  wantArt("title");
  // Offline cache (sw.js): only on the real site or a local server, never from a file or a sandboxed preview.
  try {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost") && !/^(file|blob|data):/.test(location.href))
      navigator.serviceWorker.register("sw.js").catch(function () {});
  } catch (e) {}
  MT.debug = { step: step, mctx: mctx, live: function () { live(); }, data: function () { return data; }, run: run, save: save, ending: ending, set: function (k, v) { run()[k] = v; hud(); }, pack: function () { pack(); }, arrive: function () { arrive(); }, load99: function () { var r = run(); delete r.flags.load99; load99(r, function () { toast("Loaded."); }); }, event: function (id) { var e = RU.eventById(id); if (e) playEvent(e, live, { room: "home-" + run().city }); },
    place: function (p) { return placeScene(p, "you", "Test"); }, goodbye: function () { var r = run(); if (r.friends[0]) goodbye(r.friends[0], RU.home(r), live); },
    date: function () { var r = run(); RU.dateStep(r, 1); seeDate(1, live); } };
  var direct = (location.search + location.hash).match(/[?&#]mini=(\w+)/);
  var directP = direct && MT.practiceOn && PRACTICE.filter(function (p) { return p[0] === direct[1] || p[4] === direct[1]; })[0];
  if (directP) practicePlay(directP); else showTitle();
  requestAnimationFrame(loop);
})();
