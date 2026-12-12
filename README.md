# Lantern Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/refaiahmad199-lgtm/lantern-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/refaiahmad199-lgtm/lantern-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Carry a lantern through a dark stone maze. Only the circle of lamplight is
fully visible; corridors you have walked stay dim in memory, and the minimap
fills in as you explore. Somewhere off the main route hides a brass key, and
the glowing gate at the far end of the maze is locked behind a wooden door.
Find the key, open the door, and reach the gate — while your oil lasts.

## How to play

- **Walk:** Arrow keys / WASD (hold to keep walking), click a side of the
  maze to step that way, or use the on-screen D-pad.
- **Flare:** Space / F (or the FLARE button) burns 12% oil for a few seconds
  of much wider light that also fills in the map.
- **Pause:** P or Esc. **Restart level:** R. **Confirm / next level:** Enter.

## The run

- Every run is **timed and counted**: time, steps, par steps, score, oil and
  the key are always on the HUD.
- **Oil is the price of wrong turns.** It drains as you walk and as time
  passes, the light circle shrinks with it, and a dry lantern slows you down.
  Green oil flasks refill it — detouring for one is a real decision.
- **The key changes the route.** It is placed off the solution path on the
  start side of a locked door that truly gates the gate, so no level can be
  finished by simply hugging one wall.
- **Shadow moths** drift toward your light and drink 14% oil on contact.
  Their ember eyes show in the dark before they reach you.
- **Compass and beacon:** the gate glows green through the darkness and the
  compass needle points its bearing, so the way out is always worth finding —
  the challenge is the route, not guessing the goal.
- **Gems** (+100) reward exploring dead ends. Clearing a level pays a bonus
  for few steps, leftover oil and a fast time.
- **Levels grow:** each next maze is bigger, darker and has more moths.

## Running it

Static files, no build step and no network requests. Serve the folder and
open the game, for example with the included server:

```sh
node serve.ts        # then open http://localhost:8080
```

`?seed=N` fixes the mazes. `?shot=cover|play|exit|win&seed=N` stages the
screenshot scenes (the autopilot plays the real rules forward).

## Source layout

- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output folder and writes `dossier.json` with the vendored make.fun library.
- `game/src/maze.js` — maze generation (recursive backtracker + braiding)
  and BFS pathfinding; guarantees key/door/exit placement is solvable.
- `game/src/world.js` — run rules: walking, oil, key and door, moths,
  fog-of-war memory, timer, steps, score.
- `game/src/render.js` — all painting: lantern light, darkness, minimap,
  HUD, compass, buttons and overlays.
- `game/src/input.js` — keyboard and mouse (D-pad, flare, click-to-step).
- `game/src/audio.js` — synthesized WebAudio sounds, no audio files.
- `game/src/shots.js` — deterministic screenshot scenes via an autopilot.
- `game/src/config.js`, `game/src/random.js` — layout/tuning and the seeded
  random generator.
