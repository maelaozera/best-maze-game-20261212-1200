# Lumen Hollow — The Sunken Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/maelaozera/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/maelaozera/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A lantern-lit maze game that runs offline in desktop Chrome from static
files. Five procedurally carved levels sink deeper and wider — the Moss
Gate, the Flooded Cloister, the Brass Warren, the Vault of Echoes, and the
Heart of the Hollow. Each level hides a brass key in a far dead end; the
exit portal stays sealed behind brass bars until you carry the key to it.
Ward-eye sentries patrol the deeper corridors, gems reward detours, and the
minimap only shows stone your lantern has actually lit, so the map fills
in as you explore. Every run is timed and every step is counted.

## How to play

- **WASD / Arrow keys** — walk the corridors (hold to keep moving).
- **Mouse click** — click any floor tile and your explorer pathfinds there;
  click the on-screen buttons for pause and restart.
- **P / Esc** — pause. **R** — restart the level. **M** — mute.
- **Enter / Space** — start, descend, or play again.

Find the brass key, dodge the ward-eyes (a touch costs a heart and sends
you back to the entrance), gather gems for score, and step through the
portal. Clearing a level pays a time bonus and restores a heart. Escape
all five levels for the victory screen with your total time, steps, gems
and final score — your best escape is remembered between visits.

## Running it

No build step and no network requests: every script, style and sound is a
local file or synthesized in the browser.

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Then open the page in desktop Chrome. (Any static file server pointed at
`game/` works just as well.)

## Layout

- `game/index.html` — the page shell; loads `game/src/main.js`.
- `game/src/maze.js` — seeded maze carving, braiding, BFS pathfinding,
  key/gem/sentry placement.
- `game/src/render.js` — canvas art: lantern-lit stonework, fog of war,
  the HUD panel and the filling minimap, title and end screens.
- `game/src/main.js` — game state, input, movement, sentries, scoring,
  and the `?shot=` staging used to take the screenshots.
- `game/src/audio.js` — procedural WebAudio cues (no audio files).
- `game/src/rng.js` — deterministic seeded randomness.
- `screenshots/` — four real renders of the game (see `shots.json`).
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `serve.ts` — tiny local static server for play-testing.

## Hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
