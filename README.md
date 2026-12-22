# Millennial Trail

A life told in moves. Live in a city for three years, pick where to go next on a cardboard map, pack the car,
drive there with two friends, a pet and a houseplant, and unpack. Nobody dies; you might burn out.
A MemoryLeak Games game, served at https://memoryleakgames.com/millennial-trail/.

Six chapters (age 22 to 40), 14 cities, 7 road biomes, 10 roadside stops, 22 mini-games and 15 endings.
Design doc: https://claude.ai/artifact/3dXgcss1MCaDupwgbTwyUj

## Run locally

```
python -m http.server 8000
```

then open http://localhost:8000/. Opening `index.html` from disk also works.

## Files

- `index.html`, `css/game.css`: the page and the studio frame (meters, the scene panel, menus).
- `js/input.js`, `js/save.js`: copies of the studio helpers in `site/brand/`. Never load them from `/brand/`.
- `js/data.js`: cities, roads, routes, stops, stuff, puppets, endings. `js/events.js`: all the event writing.
- `js/stage.js`: draws the diorama on the canvas; anything without art gets a cardboard placeholder.
- `js/artlist.js`: generated list of the art in `art/` (sizes, wheel positions). `js/mini.js`, `js/booths.js`, `js/arcade.js`: the mini-games.
- `js/game.js`: the life loop (live, choose, pack, drive, arrive), saving, menus.
- `tools/`: scripts that turn raw Gemini images into game art. The API key is never in this repo.

Saves: `ml.mt.save` (+ `.bak`), save codes start `MLMT1-`.
Testing tip: in the console, `MT.timeScale = 10` speeds up drives; `MT.debug.set("burnout", 95)` tests the burnout ending.

## Tools (run from this folder, with Node)
- `node tools/check.js`: checks every event, ending, item and drive line (unknown names, flags nothing sets,
  real brand names, British spellings, missing art, leanings that turn up too rarely). Run it after any writing.
- `node tools/sim.js [lives]`: plays thousands of lives with the game's own rules (`js/rules.js`) for eight player
  types and reports how often each ending comes up, money, sanity and burnout. `--brief` for one line per type,
  `--set NAME=value` to try a rules number (for example `--set GRIND=4`) without changing the game.
- `node tools/script.js`: writes `.playtest/script.html`, every line players can read, for review.
- The balance numbers live at the top of `js/rules.js`. Change rules there, never in `game.js`, so the simulator
  stays honest.
- `sw.js` caches pictures for offline play. `tools/art.py` stamps each picture's address with a fingerprint, so
  changed art is fetched again.
