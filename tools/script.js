/* Millennial Trail script export: every line players can read, in one page, for review and comments.
 * Run from the game folder:  node tools/script.js [out.html]   (default: .playtest/script.html, which git ignores)
 * The page is built from the game's own data, so it is always up to date. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var root = path.join(__dirname, "..");
var ctx = { console: console, Math: Math }; ctx.window = ctx; vm.createContext(ctx);
["js/data.js", "js/events.js", "js/dates.js", "js/rules.js"].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f }); });
var MT = ctx.MT;
var out = process.argv[2] || path.join(root, ".playtest", "script.html");

function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
// Name tokens show as highlighted placeholders, so reviewers see where a name goes.
function t(s) { return esc(s).replace(/\{(\w+)(\|[^}]*)?\}/g, function (m, k) { return "<span class=tok>" + ({ f1: "friend 1", f2: "friend 2", p: "partner", f: "a friend" }[k] || k) + "</span>"; }); }
var WHO = { you: "You", f1: "Friend 1", f2: "Friend 2", pet: "Pet", plant: "Plant", partner: "Partner", mom: "Mom", boss: "Boss", landlord: "Landlord", stranger: "Someone" };
function chips(fx) {
  var c = [];
  if (fx.money) c.push([(fx.money > 0 ? "+$" : "−$") + Math.abs(fx.money), fx.money > 0]);
  if (fx.sanity) c.push([(fx.sanity > 0 ? "+" : "−") + Math.abs(fx.sanity) + " sanity", fx.sanity > 0]);
  if (fx.burnout) c.push([(fx.burnout > 0 ? "+" : "−") + Math.abs(fx.burnout) + " burnout", fx.burnout < 0]);
  if (fx.car) c.push([(fx.car > 0 ? "+" : "−") + Math.abs(fx.car) + " car", fx.car > 0]);
  if (fx.plant) c.push(["plant " + (fx.plant > 0 ? "+" : "−"), fx.plant > 0]);
  if (fx.pet) c.push(["pet " + (fx.pet > 0 ? "+" : "−"), fx.pet > 0]);
  if (fx.add) c.push(["+ " + MT.STUFF[fx.add].name, true]);
  if (fx.lose) c.push(["− " + (fx.lose === "random" ? "something" : MT.STUFF[fx.lose].name), false]);
  if (fx.partner) c.push(["meet a partner", true]);
  if (fx.mini) c.push(["mini-game: " + fx.mini, null]);
  if (fx.flag) c.push(["sets " + fx.flag, null]);
  var h = c.map(function (x) { return "<span class='chip " + (x[1] === true ? "g" : x[1] === false ? "b" : "") + "'>" + esc(x[0]) + "</span>"; }).join("");
  if (fx.lean) h += "<span class='chip lean " + fx.lean + "'>" + fx.lean + "</span>";
  return h;
}
function needText(e) {
  var n = [];
  [].concat(e.need || []).forEach(function (x) { n.push("needs " + x.replace(":", " ")); });
  if (e.peak) n.push("most likely around " + e.peak);
  if (e.first) n.push("comes first when it can");
  if (e.age) n.push("ages " + e.age[0] + "–" + e.age[1]);
  return n.length ? "<span class=need>" + esc(n.join(", ")) + "</span>" : "";
}
function event(e) {
  return "<div class=ev id='" + e.id + "'><div class=evh><b>" + esc(WHO[e.who] || e.who || "") + "</b> <code>" + e.id + "</code> " + needText(e) + "</div>" +
    "<p class=say>" + t(e.say) + "</p><ol>" + e.c.map(function (c) {
      return "<li><span class=btn>" + t(c[0]) + "</span> " + chips(c[1] || {}) + (c[2] ? "<div class=res>" + t(c[2]) + "</div>" : "") + "</li>";
    }).join("") + "</ol></div>";
}
var PLACE = { home: "Home", work: "Work", hang: "Hangout", odd: "Only here", life: "Life (anywhere)", road: "On the road", kids: "The end of a life", move: "Moving day", never: "Unused" };
var nav = [], body = [];
function section(id, title, html) { nav.push("<a href='#" + id + "'>" + esc(title) + "</a>"); body.push("<section id=" + id + "><h2>" + esc(title) + "</h2>" + html + "</section>"); }

// Endings first: they're what a life adds up to.
section("endings", "Endings (" + Object.keys(MT.ENDINGS).length + ")", Object.keys(MT.ENDINGS).map(function (k) {
  var E = MT.ENDINGS[k]; return "<div class=ev><div class=evh><b>" + esc(E.name) + "</b> <code>" + k + "</code></div><p class=say>" + t(E.line) + "</p></div>";
}).join(""));

// Each city: its blurb, reasons to move there, its own events, souvenir and booth.
Object.keys(MT.CITIES).forEach(function (c) {
  var C = MT.CITIES[c], evs = MT.EVENTS.filter(function (e) { return e.city === c; });
  var sv = MT.SOUVENIRS && MT.SOUVENIRS[c], g = MT.CITY_GAMES && MT.CITY_GAMES[c];
  var h = "<p class=blurb>" + t(C.blurb) + "</p><p class=meta>Rent $" + C.rent + " · pay $" + C.pay + " a season · oddity: " + esc(C.oddity) + "</p>" +
    "<p class=meta>Reasons to move here: " + (C.reasons || []).map(function (r) { return "“" + t(r) + "”"; }).join(" · ") + "</p>" +
    (sv ? "<p class=meta>Souvenir: <b>" + esc(MT.STUFF[sv[0]].name) + "</b>. " + t(sv[1]) + (MT.STUFF[sv[0]].say ? " <i>(" + esc(MT.STUFF[sv[0]].say) + ")</i>" : "") + "</p>" : "") +
    (g ? "<p class=meta>Game inside the hangout: <b>" + esc(g.name) + "</b>. " + t(g.lead) + "</p>" : "");
  ["home", "work", "hang", "odd"].forEach(function (at) {
    var list = evs.filter(function (e) { return e.at === at; });
    h += "<h3>" + PLACE[at] + "</h3>" + (list.length ? list.map(event).join("") : "<p class=gap>No event of its own yet.</p>");
  });
  section("city-" + c, C.name, h);
});

// Events anywhere, by place.
["life", "home", "work", "hang", "odd", "road", "kids", "move"].forEach(function (at) {
  var list = MT.EVENTS.filter(function (e) { return e.at === at && !e.city; });
  if (list.length) section("any-" + at, PLACE[at] + " (" + list.length + ")", list.map(event).join(""));
});
section("stops", "Roadside stops", Object.keys(MT.STOPS).map(function (s) {
  return "<h3>" + esc(MT.STOPS[s].name) + "</h3><p class=meta>Sign: " + t(MT.STOPS[s].sign) + "</p>" + MT.EVENTS.filter(function (e) { return e.at === "stop:" + s; }).map(event).join("");
}).join(""));

// Drive chatter.
var ch = "";
(function walk(o, label) {
  if (Array.isArray(o)) { ch += "<h3>" + esc(label) + "</h3><ul class=lines>" + o.map(function (s) { return "<li>" + t(s) + "</li>"; }).join("") + "</ul>"; return; }
  Object.keys(o).forEach(function (k) { walk(o[k], label ? label + " · " + k : k); });
})(MT.CHAT, "");
section("drive", "Drive chatter", ch);

// Things you own.
section("items", "Things you own", "<table><tr><th>Item</th><th>Slots</th><th>Joy</th><th>Sells for</th><th>Perk</th></tr>" + Object.keys(MT.STUFF).map(function (k) {
  var it = MT.STUFF[k]; return "<tr><td>" + esc(it.name) + "</td><td>" + it.slots + "</td><td>" + it.joy + "</td><td>$" + it.value + "</td><td>" + esc(it.say || "") + "</td></tr>";
}).join("") + "</table>");

// Who's in it: the looks, the suggested names, the one-liners on the setup dials and the packing screen.
function people(list) { return "<ul class=lines>" + list.map(function (x) { return "<li><b>" + esc(x.name || x.id) + "</b>" + (x.line ? ". " + t(x.line) : "") + (x.names ? " <i>(" + esc(x.names.join(", ")) + ")</i>" : "") + "</li>"; }).join("") + "</ul>"; }
function vals(o) { return Object.keys(o).map(function (k) { return o[k]; }); }
section("people", "People, pets and vehicles", "<h3>You</h3>" + people(MT.YOU_LOOKS) + "<p class=meta>Suggested names: " + esc(MT.YOU_NAMES.join(", ")) + "</p><h3>Friends</h3>" + people(MT.FRIENDS.map(function (f, i) { return { name: "Friend " + (i + 1), line: f.line, names: f.names }; })) +
  "<h3>Partners and kids</h3>" + people(MT.PARTNERS.map(function (f, i) { return { name: "Partner " + (i + 1), names: f.names }; }).concat(MT.KIDS.map(function (f, i) { return { name: "Kid " + (i + 1), names: f.names }; }))) +
  "<h3>Pets</h3>" + people(vals(MT.PETS)) + "<h3>Plants</h3>" + people(vals(MT.PLANTS)) + "<h3>Vehicles</h3>" + people(vals(MT.VEHICLES)) + "<h3>Routes</h3>" + people(vals(MT.ROUTES)) +
  "<h3>Towns on welcome signs</h3>" + people(vals(MT.TOWNS).map(function (w) { return { name: w.town, line: "Pop. " + w.pop }; })));

// Text written in the code rather than the data files: mini-games, the radio, and the screens between. Any quoted
// text that reads like a sentence. Pieces of one line can show up as separate lines here.
[["js/mini.js", "Moving and event mini-games"], ["js/booths.js", "Town mini-games"], ["js/arcade.js", "The arcade cabinet"], ["js/radio.js", "The car radio"], ["js/game.js", "Screens, menus and pop-ups"]].forEach(function (F) {
  var src = fs.readFileSync(path.join(root, F[0]), "utf8").replace(/^\s*\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""), seen = {}, list = [], m, re = /"((?:[^"\\\n]|\\.)*)"/g;
  while ((m = re.exec(src))) {
    var x = m[1].replace(/\\(.)/g, "$1").trim();
    if (seen[x] || x.length < 14 || x.split(" ").length < 3 || !/^["“A-Z{$]/.test(x) || /[<>;=]|px |rgba?\(|hsl\(/.test(x) || x === "use strict") continue;
    seen[x] = 1; list.push(x);
  }
  if (list.length) section("code-" + path.basename(F[0], ".js"), F[1], "<ul class=lines>" + list.map(function (l) { return "<li>" + t(l) + "</li>"; }).join("") + "</ul>");
});

var lines = 0;
body.join("").replace(/<p class=say>|<span class=btn>|<div class=res>|<li>/g, function () { lines++; });
var html = "<!DOCTYPE html><html lang=en><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>" +
  "<title>Millennial Trail: the script</title><link rel=preconnect href=https://fonts.googleapis.com><link href='https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700;800&display=swap' rel=stylesheet><style>" +
  "body{margin:0;background:#FAF7F0;color:#1E2328;font:16px/1.5 Rubik,system-ui,sans-serif}" +
  "header{background:#4C5966;color:#fff;padding:24px 20px;border-bottom:3px solid #000}header h1{margin:0;font-weight:800;font-size:28px}header p{margin:6px 0 0;opacity:.9}" +
  "nav{position:sticky;top:0;background:#EFE7D3;border-bottom:3px solid #000;padding:8px 20px;display:flex;gap:6px 14px;flex-wrap:wrap;font-size:14px;z-index:2}nav a{color:#1D6831;font-weight:500;text-decoration:none}" +
  "section{scroll-margin-top:96px}main{max-width:860px;margin:0 auto;padding:10px 20px 60px}h2{font-weight:800;font-size:24px;margin:36px 0 10px;padding-top:10px}h3{font-size:17px;margin:22px 0 6px;color:#4C5966}" +
  ".ev{background:#fff;border:3px solid #000;box-shadow:5px 5px 0 #000;padding:12px 14px;margin:0 0 16px}.evh{font-size:14px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}" +
  "code{font-size:12px;color:#4C5966;background:#EFE7D3;padding:1px 5px}.need{font-size:12px;color:#7A5CFF}.say{margin:6px 0;font-size:17px}" +
  "ol{margin:6px 0 0;padding-left:22px}ol li{margin:6px 0}.btn{font-weight:700}.res{color:#4C5966;font-size:15px;margin-top:2px}" +
  ".chip{display:inline-block;font-size:12px;border:2px solid #000;padding:0 5px;margin:0 3px 2px 0;background:#EFE7D3}.chip.g{background:#80FF84}.chip.b{background:#FF6B57}" +
  ".lean{background:#FFC845}.lean.scheme{background:#1E2328;color:#fff}.lean.people{background:#3DA5F4}.lean.creative{background:#7A5CFF;color:#fff}.lean.roots{background:#22AA3A}" +
  ".tok{background:#FFC845;padding:0 3px;font-weight:500}.blurb{font-size:17px}.meta{font-size:14px;color:#4C5966;margin:4px 0}.gap{color:#FF6B57;font-weight:500}" +
  ".lines li{margin:4px 0}table{border-collapse:collapse;background:#fff;border:3px solid #000;font-size:14px}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left}" +
  "</style></head><body><header><h1>Millennial Trail: the script</h1><p>Every line players can read, built from the game's own files. " + lines + " lines. " +
  "Yellow words are names the player picks. Comment on anything.</p></header><nav>" + nav.join("") + "</nav><main>" + body.join("") + "</main></body></html>";
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log("Wrote " + out + " (" + lines + " lines of writing).");
