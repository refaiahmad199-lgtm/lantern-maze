// The rules of a run: walking tile to tile, lantern oil, the key and locked
// door, shadow moths, fog-of-war memory, timer, steps and score. The world
// emits small event flags each step so main.js can play sounds; it never
// touches the canvas or the DOM.
import {
  FLARE_COST, FLARE_SECONDS, MOTH_OIL_BITE, OIL_FLASK, OIL_MAX,
  OIL_PER_SECOND, OIL_PER_STEP, STEP_SECONDS, levelSpec,
} from './config.js';
import { DIR_BY_ID, DIRS, TILE_WALL, bfsPath, generateMaze, tileKey } from './maze.js';

export const EV_STEP = 1;
export const EV_BUMP = 2;
export const EV_KEY = 4;
export const EV_DOOR = 8;
export const EV_FLASK = 16;
export const EV_GEM = 32;
export const EV_MOTH = 64;
export const EV_FLARE = 128;
export const EV_WIN = 256;
export const EV_LOCKED = 512;

const MOTH_STEP_SECONDS = 0.42;

export function createWorld(random) {
  const state = {
    level: 1,
    score: 0,
    totalSteps: 0,
    totalTime: 0,
    maze: null,
    spec: null,
    player: { x: 1, y: 1, px: 1, py: 1, facing: 'right', moving: null, bumpT: 0 },
    moths: [],
    explored: new Set(),
    oil: OIL_MAX,
    hasKey: false,
    doorOpen: false,
    gemsTaken: new Set(),
    flasksTaken: new Set(),
    steps: 0,
    time: 0,
    flareT: 0,
    mothGraceT: 0,
    toast: '',
    toastT: 0,
    won: null, // { levelScore, time, steps, par } once the exit is reached
    shake: 0,
  };

  function lightRadius() {
    const base = 2.6 + 3.0 * (state.oil / OIL_MAX); // dim lantern, small circle
    return base + (state.flareT > 0 ? 3.2 : 0);
  }

  function reveal() {
    const { maze, player } = state;
    const r = lightRadius();
    const x0 = Math.max(0, Math.floor(player.px - r - 1));
    const x1 = Math.min(maze.cols - 1, Math.ceil(player.px + r + 1));
    const y0 = Math.max(0, Math.floor(player.py - r - 1));
    const y1 = Math.min(maze.rows - 1, Math.ceil(player.py + r + 1));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const dx = x - player.px;
        const dy = y - player.py;
        if (dx * dx + dy * dy <= (r + 0.4) * (r + 0.4)) state.explored.add(tileKey(x, y));
      }
    }
  }

  function startLevel(level) {
    state.level = level;
    state.spec = levelSpec(level);
    state.maze = generateMaze(random, state.spec);
    const s = state.maze.start;
    state.player = { x: s.x, y: s.y, px: s.x, py: s.y, facing: 'right', moving: null, bumpT: 0 };
    state.explored = new Set();
    state.oil = OIL_MAX;
    state.hasKey = false;
    state.doorOpen = false;
    state.gemsTaken = new Set();
    state.flasksTaken = new Set();
    state.steps = 0;
    state.time = 0;
    state.flareT = 0;
    state.mothGraceT = 0;
    state.won = null;
    state.shake = 0;
    state.toast = `Level ${level} — find the key, then the glowing gate`;
    state.toastT = 3.2;
    // Moths start on far floor tiles and wander the corridors.
    state.moths = [];
    const floors = [];
    for (let y = 1; y < state.maze.rows - 1; y += 1) {
      for (let x = 1; x < state.maze.cols - 1; x += 1) {
        if (state.maze.grid[y][x] !== TILE_WALL
          && Math.abs(x - s.x) + Math.abs(y - s.y) > 14) floors.push({ x, y });
      }
    }
    random.shuffle(floors);
    for (let i = 0; i < state.spec.moths && i < floors.length; i += 1) {
      const f = floors[i * 7 % floors.length];
      state.moths.push({ x: f.x, y: f.y, px: f.x, py: f.y, fromX: f.x, fromY: f.y, t: 1, dir: null, wait: random.next() * 0.5 });
    }
    reveal();
  }

  function reset() {
    state.score = 0;
    state.totalSteps = 0;
    state.totalTime = 0;
    startLevel(1);
  }

  function isDoor(x, y) {
    return !state.doorOpen && x === state.maze.door.x && y === state.maze.door.y;
  }

  function tryMove(dirId, events) {
    const dir = DIR_BY_ID[dirId];
    const p = state.player;
    p.facing = dirId;
    const nx = p.x + dir.dx;
    const ny = p.y + dir.dy;
    if (isDoor(nx, ny)) {
      if (!state.hasKey) {
        state.toast = 'Locked. The brass key is somewhere behind you…';
        state.toastT = 2.2;
        p.bumpT = 0.18;
        return events | EV_LOCKED;
      }
      state.doorOpen = true;
      state.toast = 'The brass key turns. The gate is close now.';
      state.toastT = 2.2;
      events |= EV_DOOR;
    }
    if (state.maze.grid[ny][nx] === TILE_WALL) {
      p.bumpT = 0.14;
      return events | EV_BUMP;
    }
    p.moving = { fromX: p.x, fromY: p.y, toX: nx, toY: ny, t: 0 };
    p.x = nx;
    p.y = ny;
    state.steps += 1;
    state.totalSteps += 1;
    state.oil = Math.max(0, state.oil - OIL_PER_STEP);
    return events | EV_STEP;
  }

  function arrive(events) {
    const p = state.player;
    const { maze } = state;
    const k = tileKey(p.x, p.y);
    if (!state.hasKey && p.x === maze.key.x && p.y === maze.key.y) {
      state.hasKey = true;
      state.toast = 'Brass key! Now follow the compass to the gate.';
      state.toastT = 2.4;
      events |= EV_KEY;
    }
    maze.flasks.forEach((f, i) => {
      if (f.x === p.x && f.y === p.y && !state.flasksTaken.has(i)) {
        state.flasksTaken.add(i);
        state.oil = Math.min(OIL_MAX, state.oil + OIL_FLASK);
        state.toast = 'Oil flask — the lantern breathes again.';
        state.toastT = 2.0;
        events |= EV_FLASK;
      }
    });
    maze.gems.forEach((g, i) => {
      if (g.x === p.x && g.y === p.y && !state.gemsTaken.has(i)) {
        state.gemsTaken.add(i);
        state.score += 100;
        events |= EV_GEM;
      }
    });
    if (p.x === maze.exit.x && p.y === maze.exit.y) {
      const stepBonus = Math.max(0, (maze.par * 2 - state.steps)) * 4;
      const oilBonus = Math.round(state.oil) * 3;
      const timeBonus = Math.max(0, 600 - Math.floor(state.time) * 2);
      const levelScore = 500 + stepBonus + oilBonus + timeBonus;
      state.score += levelScore;
      state.won = { levelScore, time: state.time, steps: state.steps, par: maze.par };
      events |= EV_WIN;
    }
    reveal();
    return events;
  }

  function stepMoths(dt, events) {
    const { maze, player } = state;
    for (const moth of state.moths) {
      if (moth.t < 1) {
        moth.t = Math.min(1, moth.t + dt / MOTH_STEP_SECONDS);
        moth.px = moth.fromX + (moth.x - moth.fromX) * moth.t;
        moth.py = moth.fromY + (moth.y - moth.fromY) * moth.t;
        continue;
      }
      moth.wait -= dt;
      if (moth.wait > 0) continue;
      // Drift toward the lantern when it is near (the light attracts them),
      // otherwise wander. They cannot cross the locked door either.
      const near = Math.abs(moth.x - player.x) + Math.abs(moth.y - player.y) <= 7;
      let next = null;
      if (near && random.next() < 0.72) {
        const blocked = state.doorOpen ? null : new Set([tileKey(maze.door.x, maze.door.y)]);
        const path = bfsPath(maze.grid, maze.cols, maze.rows, moth.x, moth.y, player.x, player.y, blocked);
        if (path && path.length > 1) next = path[1];
      }
      if (!next) {
        const options = DIRS
          .map((d) => ({ x: moth.x + d.dx, y: moth.y + d.dy }))
          .filter((t) => maze.grid[t.y][t.x] !== TILE_WALL && !isDoor(t.x, t.y));
        if (options.length) next = random.pick(options);
      }
      if (next) {
        moth.fromX = moth.x;
        moth.fromY = moth.y;
        moth.x = next.x;
        moth.y = next.y;
        moth.t = 0;
        moth.wait = 0.05;
      }
    }
    if (state.mothGraceT <= 0) {
      for (const moth of state.moths) {
        if (Math.abs(moth.px - player.px) < 0.55 && Math.abs(moth.py - player.py) < 0.55) {
          state.oil = Math.max(0, state.oil - MOTH_OIL_BITE);
          state.mothGraceT = 2.2;
          state.shake = 0.35;
          state.toast = 'A shadow moth drank your light! Oil lost.';
          state.toastT = 2.2;
          events |= EV_MOTH;
          break;
        }
      }
    }
    return events;
  }

  /**
   * Advance the run by dt seconds. `intent` is a direction id held this frame
   * (or null); `flare` asks for a flare pulse. Returns event flags.
   */
  function step(dt, intent, flare) {
    let events = 0;
    if (state.won) return events;
    state.time += dt;
    state.totalTime += dt;
    state.toastT = Math.max(0, state.toastT - dt);
    state.flareT = Math.max(0, state.flareT - dt);
    state.mothGraceT = Math.max(0, state.mothGraceT - dt);
    state.shake = Math.max(0, state.shake - dt);
    state.player.bumpT = Math.max(0, state.player.bumpT - dt);
    state.oil = Math.max(0, state.oil - OIL_PER_SECOND * dt);

    if (flare && state.flareT <= 0) {
      if (state.oil >= FLARE_COST) {
        state.oil -= FLARE_COST;
        state.flareT = FLARE_SECONDS;
        reveal();
        events |= EV_FLARE;
      } else {
        state.toast = 'Not enough oil for a flare.';
        state.toastT = 1.6;
      }
    }

    const p = state.player;
    if (p.moving) {
      const slow = state.oil <= 0 ? 1.7 : 1; // a sputtering lantern slows you
      p.moving.t += dt / (STEP_SECONDS * slow);
      const t = Math.min(1, p.moving.t);
      p.px = p.moving.fromX + (p.moving.toX - p.moving.fromX) * t;
      p.py = p.moving.fromY + (p.moving.toY - p.moving.fromY) * t;
      if (t >= 1) {
        p.moving = null;
        p.px = p.x;
        p.py = p.y;
        events = arrive(events);
      }
    } else if (intent) {
      events = tryMove(intent, events);
    }
    reveal();
    events = stepMoths(dt, events);
    return events;
  }

  /** Compass bearing from the player to the exit: angle plus tile distance. */
  function compass() {
    const dx = state.maze.exit.x - state.player.px;
    const dy = state.maze.exit.y - state.player.py;
    return { angle: Math.atan2(dy, dx), distance: Math.round(Math.hypot(dx, dy)) };
  }

  return { state, reset, startLevel, step, lightRadius, compass };
}
