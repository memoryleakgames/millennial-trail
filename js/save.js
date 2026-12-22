/* MemoryLeak Games save helper, version 2 (Dec 11, 2026).
 * Master copy: site/brand/save.js. Each game keeps its own copy and loads it locally;
 * never load this from /brand/ at run time.
 *
 * ML.save.create({ game: "hh", version: 1, build: "...", migrations: { 2: fn(data) -> data }, skip: ["_box"] })
 *   skip: property names never written (run-time scratch the game hangs on its objects).
 *   check: fn(data) -> true when the data is complete enough to play (optional)
 *   .load()            -> { data, status } status: "new" | "ok" | "migrated" | "recovered" | "newer" | "corrupt" | "nostore"
 *                         "recovered": the save couldn't be read, so this is the .bak one. A save that can't be
 *                         read is kept in .broken and never replaces the good one in .bak.
 *   .write(data)       -> true when stored (previous good save moves to .bak)
 *   .toCode(data)      -> Promise<string>  e.g. "MLHH1-..."
 *   .fromCode(text)    -> Promise<{ data, savedAt }>  (throws Error with a friendly message)
 *   .backupCode()      -> Promise<string|null>  the .bak save as a code
 *   .available         -> false when storage is off or full (game carries on in memory)
 *   .clear()           -> removes the save (keeps .bak)
 * Envelope: { v, game, savedAt, build, data }. Unknown fields are kept.
 */
(function () {
  var ML = (window.ML = window.ML || {});

  function storageOK() {
    try {
      var k = "ml.__probe";
      localStorage.setItem(k, "1");
      localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  // Small checksum (FNV-1a, 32-bit) written as 6 base36 chars.
  function checksum(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ("000000" + h.toString(36)).slice(-6);
  }

  function b64urlFromBytes(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function bytesFromB64url(t) {
    t = t.replace(/-/g, "+").replace(/_/g, "/");
    while (t.length % 4) t += "=";
    var s = atob(t);
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  function pipe(bytes, stream) {
    var out = new Blob([bytes]).stream().pipeThrough(stream);
    return new Response(out).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
  }
  var canCompress = typeof CompressionStream === "function" && typeof DecompressionStream === "function";

  function create(opts) {
    var game = opts.game;
    var version = opts.version || 1;
    var key = "ml." + game + ".save";
    var bakKey = key + ".bak";
    var brokenKey = key + ".broken";
    var prefix = "ML" + game.toUpperCase() + "1-";
    var migrations = opts.migrations || {};
    var skip = opts.skip || [];
    function replacer(k, v) { return skip.indexOf(k) >= 0 ? undefined : v; }
    var api = { available: storageOK(), key: key };
    var lastRaw = null; // last good raw string we wrote or read

    function wrap(data) {
      return { v: version, game: game, savedAt: Date.now(), build: opts.build || "", data: data };
    }

    // Returns { env, status } or throws.
    function upgrade(env) {
      if (!env || typeof env !== "object" || env.game !== game || typeof env.v !== "number") {
        throw new Error("not a save for this game");
      }
      if (env.v > version) return { env: env, status: "newer" };
      if (!env.data || typeof env.data !== "object") throw new Error("nothing in this save");
      var status = "ok";
      while (env.v < version) {
        var next = env.v + 1;
        if (!migrations[next]) throw new Error("no migration to v" + next);
        env.data = migrations[next](env.data);
        env.v = next;
        status = "migrated";
      }
      if (opts.check && !opts.check(env.data)) throw new Error("this save has pieces missing");
      return { env: env, status: status };
    }

    api.load = function () {
      if (!api.available) return { data: null, status: "nostore" };
      var raw = localStorage.getItem(key);
      if (!raw) return { data: null, status: "new" };
      try {
        var r = upgrade(JSON.parse(raw));
        if (r.status === "newer") return { data: null, status: "newer" };
        lastRaw = raw;
        return { data: r.env.data, status: r.status, savedAt: r.env.savedAt };
      } catch (e) {
        // Keep the broken save aside (never over the good one in .bak), then try the one before it.
        try { localStorage.setItem(brokenKey, raw); } catch (e2) {}
        try {
          var b = upgrade(JSON.parse(localStorage.getItem(bakKey)));
          if (b.status === "newer") return { data: null, status: "newer" };
          return { data: b.env.data, status: "recovered", savedAt: b.env.savedAt };
        } catch (e3) {}
        return { data: null, status: "corrupt" };
      }
    };

    api.write = function (data) {
      if (!api.available) return false;
      try {
        var cur = localStorage.getItem(key);
        if (cur && cur !== lastRaw) { // something other than our own last write: look before backing it up
          try {
            if (upgrade(JSON.parse(cur)).status === "newer") return false; // never overwrite a newer save
          } catch (e) {
            try { localStorage.setItem(brokenKey, cur); } catch (e2) {}
            cur = null;
          }
        }
        var raw = JSON.stringify(wrap(data), replacer);
        if (cur && cur !== lastRaw) localStorage.setItem(bakKey, cur);
        else if (lastRaw) localStorage.setItem(bakKey, lastRaw);
        localStorage.setItem(key, raw);
        lastRaw = raw;
        return true;
      } catch (e) {
        api.available = false; // full or blocked: carry on in memory
        return false;
      }
    };

    api.clear = function () {
      try { localStorage.removeItem(key); } catch (e) {}
      lastRaw = null;
    };

    function envToCode(envJson) {
      var bytes = new TextEncoder().encode(envJson);
      var body = canCompress
        ? pipe(bytes, new CompressionStream("deflate-raw")).then(function (z) { return "z" + b64urlFromBytes(z); })
        : Promise.resolve("j" + b64urlFromBytes(bytes));
      return body.then(function (b) { return prefix + b + "-" + checksum(b); });
    }

    api.toCode = function (data) {
      return envToCode(JSON.stringify(wrap(data), replacer));
    };

    api.backupCode = function () {
      var raw = null;
      try { raw = localStorage.getItem(bakKey); } catch (e) {}
      return raw ? envToCode(raw) : Promise.resolve(null);
    };

    api.fromCode = function (text) {
      var t = String(text || "").replace(/\s+/g, "");
      var at = t.indexOf(prefix);
      if (at < 0) return Promise.reject(new Error("That doesn't look like a care card for this game."));
      t = t.slice(at + prefix.length);
      var dash = t.lastIndexOf("-");
      if (dash < 0) return Promise.reject(new Error("That care card is cut short. Try copying all of it."));
      var body = t.slice(0, dash);
      var sum = t.slice(dash + 1, dash + 7);
      if (checksum(body) !== sum) return Promise.reject(new Error("That care card is missing a piece. Try copying all of it."));
      var kind = body.charAt(0);
      var bytes;
      try { bytes = bytesFromB64url(body.slice(1)); } catch (e) {
        return Promise.reject(new Error("That care card is garbled."));
      }
      var p;
      if (kind === "z") {
        if (!canCompress) return Promise.reject(new Error("This browser can't open compressed care cards. Try a newer browser."));
        p = pipe(bytes, new DecompressionStream("deflate-raw"));
      } else p = Promise.resolve(bytes);
      return p.then(function (b) {
        var env = JSON.parse(new TextDecoder().decode(b));
        var r = upgrade(env);
        if (r.status === "newer") throw new Error("That care card is from a newer version. Reload the page and try again.");
        return { data: r.env.data, savedAt: r.env.savedAt };
      }).catch(function (e) {
        throw e instanceof Error && /care card/.test(e.message) ? e : new Error("That care card couldn't be read.");
      });
    };

    return api;
  }

  ML.save = { create: create, version: 2 };
})();
