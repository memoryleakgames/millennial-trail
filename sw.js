/* Millennial Trail offline cache. Pictures are kept once fetched, so a returning player downloads almost nothing
 * and the game runs offline. Picture addresses carry a fingerprint (?v=…, from tools/art.py), so a changed picture
 * is a new address and gets fetched again. The page and scripts always try the network first, so updates arrive
 * straight away; the cached copy is only for when you're offline. Other sites (fonts, the arcade bar) pass through. */
"use strict";
var ART = "mt-art-1", SHELL = "mt-shell-1";

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return /^mt-/.test(n) && n !== ART && n !== SHELL; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  var scope = new URL(self.registration.scope).pathname;
  if (url.pathname.indexOf(scope) !== 0) return;
  if (/\/art\/[^/]+\.webp$/.test(url.pathname)) e.respondWith(art(req, url));
  else e.respondWith(shell(req));
});

// Pictures: the cache first. A new fingerprint replaces the old copy of the same picture.
function art(req, url) {
  return caches.open(ART).then(function (c) {
    return c.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res.ok) {
          c.put(req, res.clone());
          c.keys().then(function (ks) { ks.forEach(function (k) { var u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) c.delete(k); }); });
        }
        return res;
      });
    });
  });
}

// The page, scripts, styles and icons: the network first, the cache when offline.
function shell(req) {
  return caches.open(SHELL).then(function (c) {
    return fetch(req).then(function (res) {
      if (res.ok) c.put(req, res.clone());
      return res;
    }).catch(function () {
      return c.match(req, { ignoreSearch: true }).then(function (hit) { return hit || c.match("./") || Response.error(); });
    });
  });
}
