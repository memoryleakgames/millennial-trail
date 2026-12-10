# Millennial Trail

A life told in moves. Live in a city for three years, pick where to go next on a cardboard map, pack the car,
drive there with two friends, a pet and a houseplant, and unpack. Nobody dies; you might burn out.
A MemoryLeak Games game, served at https://memoryleakgames.com/millennial-trail/.

First version: 3 chapters (age 22 to 31), 7 cities, 4 road biomes, 10 roadside stops, 4 mini-games, 4 endings.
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
- `js/artlist.js`: generated list of the art in `art/` (sizes, wheel positions). `js/mini.js`: the four mini-games.
- `js/game.js`: the life loop (live, choose, pack, drive, arrive), saving, menus.
- `tools/`: scripts that turn raw Gemini images into game art. The API key is never in this repo.

Saves: `ml.mt.save` (+ `.bak`), save codes start `MLMT1-`.
Testing tip: in the console, `MT.timeScale = 10` speeds up drives; `MT.debug.set("burnout", 95)` tests the burnout ending.
