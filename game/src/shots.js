// Screenshot scenes behind ?shot=cover|play|exit|win. Each scene plays the
// real rules forward with a simple autopilot (breadth-first path to the key,
// then to the gate), so every frame is a moment a real run passes through
// and the same seed always gives the same frame.
import { bfsPath, tileKey } from './maze.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

const DT = 1 / 60;
const DIR_OF = (dx, dy) => (dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up');

/** Walk the autopilot until `done(state)` or the frame budget runs out. */
function walk(world, done, maxFrames = 60 * 240) {
  const { state } = world;
  for (let frame = 0; frame < maxFrames; frame += 1) {
    if (done(state)) return;
    const { maze, player } = state;
    const goal = state.hasKey ? maze.exit : maze.key;
    const blocked = state.hasKey || state.doorOpen
      ? null
      : new Set([tileKey(maze.door.x, maze.door.y)]);
    const path = bfsPath(maze.grid, maze.cols, maze.rows, player.x, player.y, goal.x, goal.y, blocked);
    let intent = null;
    if (path && path.length > 1) {
      intent = DIR_OF(path[1].x - player.x, path[1].y - player.y);
    }
    world.step(DT, intent, false);
    if (state.won) return;
  }
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // Early run: lantern lit, map just starting to fill, key still ahead.
    walk(world, (s) => s.steps >= 16);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'exit') {
    // Key in hand, door opened, gate beacon a few tiles away.
    walk(world, (s) => s.hasKey
      && Math.abs(s.player.x - s.maze.exit.x) + Math.abs(s.player.y - s.maze.exit.y) <= 5);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'win') {
    walk(world, (s) => Boolean(s.won));
    return { screen: SCREEN_WIN, best: 1 };
  }
  // Cover (default): a level-2 run mid-maze — bigger maze, map well filled,
  // key collected, flare just fired so the lantern circle reads clearly.
  world.startLevel(2);
  world.state.score = 300;
  walk(world, (s) => s.hasKey && s.steps >= Math.floor(s.maze.par * 0.62));
  world.step(DT, null, true); // flare pulse for the cover frame
  for (let i = 0; i < 20; i += 1) world.step(DT, null, false);
  world.state.toast = 'Flare! The way to the gate, revealed.';
  world.state.toastT = 2.4;
  return { screen: SCREEN_PLAY, best: 2 };
}
