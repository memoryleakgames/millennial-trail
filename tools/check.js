/* Millennial Trail content checker. Reads every event, ending, souvenir and drive line and reports mistakes.
 * Run from the game folder:  node tools/check.js        (exits with 1 if there are errors)
 * Errors break the game or the studio rules. Warnings are worth a look. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var root = path.join(__dirname, "..");
var ctx = { console: console, Math: Math }; ctx.window = ctx; vm.createContext(ctx);
["js/data.js", "js/events.js", "js/dates.js", "js/rules.js", "js/artlist.js"].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f }); });
var MT = ctx.MT, src = {};
["game.js", "rules.js", "mini.js", "stage.js", "booths.js", "arcade.js"].forEach(function (f) { src[f] = fs.readFileSync(path.join(root, "js", f), "utf8"); });

var errors = [], warns = [];
function err(where, msg) { errors.push(where + ": " + msg); }
function warn(where, msg) { warns.push(where + ": " + msg); }

// ---------- What's allowed ----------
var TOKENS = ["you", "f1", "f2", "pet", "plant", "partner", "city", "vanfriend", "kid", "kid2", "gone", "date"];
var FX = ["money", "sanity", "burnout", "car", "plant", "pet", "add", "lose", "flag", "unflag", "leave", "lean", "mini", "partner", "date"];
var NEEDS = ["partner", "nopartner", "nodate", "friends", "twofriends", "truck", "kids", "nokids", "baby", "bigkid", "room", "cat"];
var WHO = ["you", "f1", "f2", "pet", "plant", "partner", "mom", "boss", "landlord", "stranger", "date"];
var PLACES = ["home", "work", "hang", "odd", "life", "road", "kids", "move", "never"];
var MINIS = (src["mini.js"].match(/var GAMES = \{([^}]*)\}/) || [, ""])[1].split(",").map(function (s) { return s.split(":")[0].trim(); }).filter(Boolean)
  .concat(((src["booths.js"] + src["arcade.js"]).match(/K\.add\("(\w+)"/g) || []).map(function (m) { return m.slice(7, -1); }));
// Flags the engine sets or reads by itself (not through an event's flag).
var ENGINE_FLAGS = /^(vanTrip|parent|kids_maybe|kids_no|checkin\d|booth\d_\d|souv_\w+|paid_\w+|green|parks)$/;
// Real brands, products and services that must not appear in player-facing text (studio rule).
var BRANDS = ["walmart", "target", "costco", "ikea", "starbucks", "dunkin", "mcdonald", "uber", "lyft", "airbnb", "netflix", "hulu", "spotify",
  "iphone", "ipad", "apple", "android", "google", "facebook", "instagram", "twitter", "tiktok", "snapchat", "tinder", "bumble", "hinge",
  "venmo", "paypal", "amazon", "etsy", "craigslist", "zillow", "doordash", "grubhub", "peloton", "tesla", "coca-cola", "coke", "pepsi",
  "lego", "nintendo", "playstation", "xbox", "bitcoin", "dogecoin", "clippy", "myspace", "aol", "blockbuster", "red bull", "gatorade",
  "linkedin", "slack", "zoom", "excel", "powerpoint", "photoshop", "segway", "crocs", "nike", "adidas", "lululemon", "trader joe",
  "whole foods", "chipotle", "subway", "taco bell", "home depot", "lowe's", "u-haul", "uhaul", "jeep", "prius", "kombucha co"];
// Brand names that are also ordinary words (chipotle the pepper): only a warning, and only when capitalized.
var MAYBE = ["Chipotle", "Subway", "Target", "Apple", "Zoom", "Slack", "Excel", "Coke", "Amazon", "Hinge", "Bumble", "Crocs", "Jeep"];
var AMBIG = MAYBE.map(function (b) { return b.toLowerCase(); });
BRANDS.push("chipotle");
// British spellings (players see American English).
var BRIT = /\b(colour|favour|flavour|honour|neighbour|behaviour|realis|organis|apologis|recognis|centre|theatre|metre|litre|cheque|tyre|grey|travelled|travelling|cancelled|labelled|mum|whilst|amongst|programme|aluminium|jewellery|pyjamas|catalogue|cosy|mould|plough|sceptic|aeroplane|holiday(?!s? (inn|card)))\b/i;

var set = {}, needed = {}, ids = {};
function text(where, s, extra) {
  if (typeof s !== "string") return;
  (s.match(/\{(\w+)(\|[^}]*)?\}/g) || []).forEach(function (t) {
    var k = t.replace(/[{}]/g, "").split("|")[0];
    if (TOKENS.concat(extra || []).indexOf(k) < 0) err(where, "unknown name token " + t);
  });
  if (/\{|\}/.test(s.replace(/\{(\w+)(\|[^}]*)?\}/g, ""))) err(where, "stray brace in: " + s.slice(0, 60));
  var low = " " + s.toLowerCase() + " ";
  MAYBE.forEach(function (b) { if (new RegExp("\\b" + b + "\\b").test(s)) warn(where, "a brand name? \"" + b + "\""); });
  BRANDS.forEach(function (b) { if (AMBIG.indexOf(b) < 0 && new RegExp("[^a-z]" + b.replace(/[-.']/g, "\\$&") + "[^a-z]").test(low)) err(where, "real brand? \"" + b + "\""); });
  var m = s.match(BRIT); if (m) err(where, "British spelling \"" + m[0] + "\"");
  if (/  /.test(s)) warn(where, "double space");
  if (/\.\.\.(?!\s*$)/.test(s) || /--/.test(s)) warn(where, "use an ellipsis or a sentence break, not \"...\" or \"--\"");
  if (/\b(\w+) \1\b/i.test(s) && !/\b(very very|no no|bye bye|so so|ha ha|knock knock)\b/i.test(s)) warn(where, "repeated word: \"" + s.match(/\b(\w+) \1\b/i)[0] + "\"");
}

// ---------- Events ----------
// The people to date, and what your things say when tapped (js/dates.js).
Object.keys(MT.CITIES).forEach(function (c) {
  var d = MT.DATES[c], w = "date " + c; if (!d) return err(w, "nobody to date in this town");
  if (!MT.dateIn(c) || ["work", "hang", "odd"].indexOf(d.at) < 0) err(w, "bad person or place");
  ["meet", "date", "ask"].forEach(function (p) {
    var e = MT.dateEvent(c, p); if (!e) return err(w, "no " + p);
    text(w, e.say); if (e.say.length > 160) warn(w + " " + p, "long text (" + e.say.length + ")");
    e.c.forEach(function (x) { text(w, x[0]); text(w, x[2]); if (x[0].length > 44) warn(w, "long label"); });
    if (!e.c.some(function (x) { return p === "ask" ? x[1].partner : x[1].step; })) err(w, "no way on from " + p);
  });
});
Object.keys(MT.TOUCH).forEach(function (k) { var dec = MT.DECOR && (MT.DECOR.wall[k] || MT.DECOR.other[k]); if (k !== "_" && !MT.STUFF[k] && !dec) err("touch " + k, "not a thing you own"); MT.TOUCH[k].slice(2).forEach(function (s) { text("touch " + k, s); }); });
[MT.TOUCH_PET, MT.TOUCH_FOLKS].forEach(function (T) { Object.keys(T).forEach(function (k) { T[k].forEach(function (s) { text("touch " + k, s, ["name"]); }); }); });

var leanCount = {}, placeCount = {};
MT.EVENTS.forEach(function (e, n) {
  var w = "event " + (e.id || "#" + n);
  if (!e.id) err(w, "no id");
  if (ids[e.id]) err(w, "duplicate id"); ids[e.id] = 1;
  var at = e.at || "";
  if (at.indexOf("stop:") === 0) { if (!MT.STOPS[at.slice(5)]) err(w, "unknown stop " + at); }
  else if (PLACES.indexOf(at) < 0) err(w, "unknown place \"" + at + "\"");
  placeCount[at.split(":")[0]] = (placeCount[at.split(":")[0]] || 0) + 1;
  if (e.city && !MT.CITIES[e.city]) err(w, "unknown city " + e.city);
  if (e.who && WHO.indexOf(e.who) < 0) err(w, "unknown speaker " + e.who);
  [].concat(e.need || []).forEach(function (n2) {
    if (/^(flag|noflag):/.test(n2)) (needed[n2.split(":")[1]] = needed[n2.split(":")[1]] || []).push(e.id);
    else if (/^item:/.test(n2)) { if (!MT.STUFF[n2.slice(5)]) err(w, "needs unknown item " + n2); }
    else if (/^pet:/.test(n2)) { if (!MT.PETS[n2.slice(4)]) err(w, "needs unknown pet " + n2); }
    else if (NEEDS.indexOf(n2) < 0) err(w, "unknown need " + n2);
  });
  if (e.peak && e.age && (e.peak < e.age[0] || e.peak > e.age[1])) err(w, "peak age outside its age range");
  if ([].concat(e.need || []).some(function (n) { return /kid|baby/.test(n); }) && !e.age) { /* kids only exist after 30 anyway */ }
  text(w, e.say);
  if (!e.say) err(w, "no text");
  else if (e.say.length > 200) warn(w, "long text (" + e.say.length + " characters; long on a phone)");
  if (!e.c || !e.c.length) return err(w, "no choices");
  if (e.c.length > 3) warn(w, e.c.length + " choices (phones fit 3)");
  e.c.forEach(function (c, i) {
    var cw = w + " choice " + (i + 1);
    text(cw, c[0]); text(cw + " result", c[2]);
    if (!c[0]) err(cw, "no label");
    if (c[0] && c[0].length > 44) warn(cw, "long button label (" + c[0].length + ")");
    var fx = c[1] || {};
    Object.keys(fx).forEach(function (k) { if (FX.indexOf(k) < 0) err(cw, "unknown effect \"" + k + "\""); });
    ["money", "sanity", "burnout", "car", "plant", "pet"].forEach(function (k) { if (k in fx && typeof fx[k] !== "number") err(cw, k + " is not a number"); });
    if (fx.add && !MT.STUFF[fx.add]) err(cw, "adds unknown item " + fx.add);
    if (fx.lose && fx.lose !== "random" && !MT.STUFF[fx.lose]) err(cw, "loses unknown item " + fx.lose);
    if (fx.mini && MINIS.indexOf(fx.mini) < 0) err(cw, "unknown mini-game " + fx.mini);
    if (fx.flag) (set[fx.flag] = set[fx.flag] || []).push(e.id);
    if (fx.lean) { if (MT.rules.LEANS.indexOf(fx.lean) < 0) err(cw, "unknown leaning " + fx.lean); leanCount[fx.lean] = (leanCount[fx.lean] || 0) + 1; }
    if (Math.abs(fx.money || 0) > 3000) warn(cw, "big money swing " + fx.money);
  });
  if (e.c.length > 1 && e.c.every(function (c) { return JSON.stringify(c[1]) === JSON.stringify(e.c[0][1]); })) warn(w, "every choice has the same effect");
});
Object.keys(needed).forEach(function (f) { if (!set[f] && !ENGINE_FLAGS.test(f)) err("flag " + f, "needed by " + needed[f].join(", ") + " but nothing sets it"); });
var unread = Object.keys(set).filter(function (f) {
  return !needed[f] && !new RegExp("flags\\." + f + "\\b|flags\\[\"" + f + "\"\\]").test(src["rules.js"] + src["game.js"] + src["stage.js"] + src["mini.js"]);
});
// Engine flags the rules read must be settable by something.
(src["rules.js"].match(/r\.flags\.(\w+)/g) || []).forEach(function (m) { var f = m.slice(8); if (!set[f] && !/^(vanTrip|parent|expecting|paid_\w+)$/.test(f) && !new RegExp("flags\\." + f + " *=|flag: *\"" + f + "\"").test(src["game.js"] + src["mini.js"])) warn("flag " + f, "the rules read it but nothing sets it"); });
// Every city has its place events.
Object.keys(MT.CITIES).forEach(function (c) {
  ["home", "work", "hang", "odd"].forEach(function (at) {
    if (!MT.EVENTS.some(function (e) { return e.city === c && e.at === at; })) warn("city " + c, "no " + at + " event of its own");
  });
});
Object.keys(MT.STOPS).forEach(function (s) { if (!MT.EVENTS.some(function (e) { return e.at === "stop:" + s; })) err("stop " + s, "has no event"); if (s !== "couch" && !MT.ART["sign-" + s]) err("stop " + s, "has no sign picture"); });
Object.keys(MT.TOWNS).forEach(function (b) { if (!MT.ART["sign-town-" + b]) err("town " + b, "has no sign picture"); });
// Where events happen (js/events.js MT.PLACES, MT.DATE_PLACES): a real event, a real choice, a picture that exists.
function placeOK(w, p) {
  if (p.room && !MT.ART["room-" + p.room]) err(w, "no picture room-" + p.room);
  if (p.stop && !MT.ART["stop-" + p.stop]) err(w, "no picture stop-" + p.stop);
  if (!p.room && !p.stop && !p.at && !p.mom) err(w, "says nowhere");
}
Object.keys(MT.PLACES || {}).forEach(function (k) {
  var m = /^([a-z0-9_]+)(?:\/(\d+))?$/.exec(k), ev = m && MT.EVENTS.filter(function (e) { return e.id === m[1]; })[0], w = "place " + k;
  if (!ev) return err(w, "no such event");
  if (m[2] != null && !ev.c[+m[2]]) err(w, "no such choice");
  if (MT.PLACES[k].car && ev.at !== "road") err(w, "car is for road events");
  placeOK(w, MT.PLACES[k]);
});
Object.keys(MT.CITIES).forEach(function (c) { var p = (MT.DATE_PLACES || {})[c]; if (MT.DATES[c] && !p) warn("city " + c, "no date-night place"); if (p) placeOK("date place " + c, p); });

// ---------- Endings, souvenirs, booths, drive lines ----------
Object.keys(MT.ENDINGS).forEach(function (id) {
  var E = MT.ENDINGS[id], w = "ending " + id;
  text(w, E.name); text(w, E.line);
  if (!MT.ART["end-" + id]) err(w, "no end card art (end-" + id + ")");
  if (!new RegExp("\"" + id + "\"").test(src["rules.js"])) err(w, "the rules never pick it");
});
Object.keys(MT.SOUVENIRS || {}).forEach(function (c) {
  var sv = MT.SOUVENIRS[c], w = "souvenir " + c;
  if (!MT.CITIES[c]) err(w, "unknown city");
  if (!MT.STUFF[sv[0]]) err(w, "unknown item " + sv[0]);
  text(w, sv[1]);
});
Object.keys(MT.STUFF).forEach(function (id) { var it = MT.STUFF[id]; text("item " + id, it.name); text("item " + id, it.say); });
Object.keys(MT.CITY_GAMES || {}).forEach(function (c) {
  var g = MT.CITY_GAMES[c], w = "booth " + c;
  if (MINIS.indexOf(g.game) < 0) err(w, "unknown mini-game " + g.game);
  text(w, g.lead);
  (g.art || []).forEach(function (k) { if (!MT.ART[k]) err(w, "no art " + k); });
});
Object.keys(MT.CITIES).forEach(function (c) { if (!(MT.CITY_GAMES || {})[c]) warn("city " + c, "no booth game"); });
// The words inside the mini-games (written in code, not data): brands, spelling.
["mini.js", "booths.js", "arcade.js"].forEach(function (f) {
  (src[f].match(/"(?:[^"\\\n]|\\.)*"/g) || []).forEach(function (q) { var s = q.slice(1, -1); if (/ /.test(s)) text(f, s.replace(/ {2,}/g, " "), ["w"]); });
});
// Easter-egg pictures (js/data.js): every decor thing can be tapped, and every year range is in a life (ages 22 to 40).
if (MT.DECOR) [MT.DECOR.wall, MT.DECOR.other, MT.PASSERS, MT.MARKS_ANY].forEach(function (T) { Object.keys(T).forEach(function (k) {
  var y = T[k]; if (!(y[0] >= 18 && y[1] <= 60 && y[0] <= y[1])) err("easter egg " + k, "odd ages " + y.join("-"));
  if ((T === MT.DECOR.wall || T === MT.DECOR.other) && !MT.TOUCH[k]) err("decor " + k, "nothing to say when tapped");
}); });
var chatN = 0;
(function walk(o, w) {
  if (typeof o === "string") { chatN++; text(w, o, ["p", "f", "k"]); return; }
  if (Array.isArray(o)) return o.forEach(function (x, i) { walk(x, w); });
  Object.keys(o || {}).forEach(function (k) { walk(o[k], w + "." + k); });
})(MT.CHAT, "drive line");
Object.keys(MT.CITIES).forEach(function (c) {
  var C = MT.CITIES[c]; text("city " + c, C.blurb); (C.reasons || []).forEach(function (s) { text("city " + c + " reason", s); });
  ["home", "odd"].forEach(function (k) { if (!MT.ART["room-" + k + "-" + c]) err("city " + c, "no room art (room-" + k + "-" + c + ")"); });
});

// ---------- Leanings ----------
var leanMin = Math.min.apply(null, MT.rules.LEANS.map(function (l) { return leanCount[l] || 0; }));
MT.rules.LEANS.forEach(function (l) { if ((leanCount[l] || 0) < 18) warn("leaning " + l, "only " + (leanCount[l] || 0) + " choices lean this way (aim for 18+ so players see it often)"); });

// ---------- Report ----------
console.log("Checked " + MT.EVENTS.length + " events, " + Object.keys(MT.ENDINGS).length + " endings, " + Object.keys(MT.STUFF).length + " items, " + chatN + " drive lines.");
console.log("Leanings: " + MT.rules.LEANS.map(function (l) { return l + " " + (leanCount[l] || 0); }).join(", ") + ".");
console.log("Events by place: " + Object.keys(placeCount).map(function (k) { return k + " " + placeCount[k]; }).join(", ") + ".");
if (unread.length) console.log("Flags set but not used yet (hooks for callback events): " + unread.join(", ") + ".");
if (errors.length) { console.log("\nERRORS (" + errors.length + ")"); errors.forEach(function (e) { console.log("  " + e); }); }
if (warns.length) { console.log("\nWarnings (" + warns.length + ")"); warns.forEach(function (e) { console.log("  " + e); }); }
if (!errors.length && !warns.length) console.log("All clear.");
process.exitCode = errors.length ? 1 : 0;
