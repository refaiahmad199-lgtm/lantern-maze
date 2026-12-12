// Maze generation and pathfinding. Pure logic, no drawing: a tile grid where
// 1 is wall and 0 is floor, built with a recursive-backtracker carve, then
// "braided" (a few dead ends opened into loops) so wrong turns are a choice
// with a price, not a dead stop. Placement of exit, locked door, key, oil
// flasks and gems is solved with breadth-first search so every level is
// guaranteed finishable: the key always sits on the start side of the door.

export const TILE_WALL = 1;
export const TILE_FLOOR = 0;
export const DIRS = [
  { id: 'up', dx: 0, dy: -1 },
  { id: 'right', dx: 1, dy: 0 },
  { id: 'down', dx: 0, dy: 1 },
  { id: 'left', dx: -1, dy: 0 },
];
export const DIR_BY_ID = Object.fromEntries(DIRS.map((d) => [d.id, d]));

export function tileKey(x, y) { return `${x},${y}`; }

/** Breadth-first distances from (sx, sy) over floor tiles; `blocked` is a Set of "x,y". */
export function bfsDistances(grid, cols, rows, sx, sy, blocked = null) {
  const dist = new Map([[tileKey(sx, sy), 0]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    const d = dist.get(tileKey(x, y));
    for (const dir of DIRS) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      const k = tileKey(nx, ny);
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === TILE_WALL || dist.has(k)) continue;
      if (blocked && blocked.has(k)) continue;
      dist.set(k, d + 1);
      queue.push([nx, ny]);
    }
  }
  return dist;
}

/** Shortest floor path from start to goal as a list of {x, y}, or null. */
export function bfsPath(grid, cols, rows, sx, sy, gx, gy, blocked = null) {
  const prev = new Map([[tileKey(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    if (x === gx && y === gy) break;
    for (const dir of DIRS) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      const k = tileKey(nx, ny);
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === TILE_WALL || prev.has(k)) continue;
      if (blocked && blocked.has(k)) continue;
      prev.set(k, [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(tileKey(gx, gy))) return null;
  const path = [];
  let cur = [gx, gy];
  while (cur) {
    path.push({ x: cur[0], y: cur[1] });
    cur = prev.get(tileKey(cur[0], cur[1]));
  }
  return path.reverse();
}

function carveMaze(random, cellsX, cellsY) {
  const cols = cellsX * 2 + 1;
  const rows = cellsY * 2 + 1;
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(TILE_WALL));
  const visited = new Set([tileKey(0, 0)]);
  const stack = [[0, 0]];
  grid[1][1] = TILE_FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = DIRS
      .map((d) => [cx + d.dx, cy + d.dy, d])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cellsX && ny < cellsY && !visited.has(tileKey(nx, ny)));
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dir] = random.pick(options);
    grid[cy * 2 + 1 + dir.dy][cx * 2 + 1 + dir.dx] = TILE_FLOOR; // knock the wall between cells
    grid[ny * 2 + 1][nx * 2 + 1] = TILE_FLOOR;
    visited.add(tileKey(nx, ny));
    stack.push([nx, ny]);
  }
  return { grid, cols, rows };
}

/** Open a share of dead ends into loops so routes can be re-planned. */
function braid(random, grid, cols, rows, share) {
  const deadEnds = [];
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (grid[y][x] !== TILE_FLOOR) continue;
      const open = DIRS.filter((d) => grid[y + d.dy][x + d.dx] === TILE_FLOOR);
      if (open.length === 1) deadEnds.push([x, y]);
    }
  }
  random.shuffle(deadEnds);
  const count = Math.floor(deadEnds.length * share);
  for (let i = 0; i < count; i += 1) {
    const [x, y] = deadEnds[i];
    const walls = DIRS.filter((d) => {
      const wx = x + d.dx;
      const wy = y + d.dy;
      const bx = x + d.dx * 2;
      const by = y + d.dy * 2;
      return bx > 0 && by > 0 && bx < cols - 1 && by < rows - 1
        && grid[wy][wx] === TILE_WALL && grid[by][bx] === TILE_FLOOR;
    });
    if (walls.length) {
      const d = random.pick(walls);
      grid[y + d.dy][x + d.dx] = TILE_FLOOR;
    }
  }
}

/**
 * Build one level: grid plus placed exit, door, key, flasks, gems and the
 * solution length (par steps, via the key) used for scoring.
 */
export function generateMaze(random, spec) {
  const { grid, cols, rows } = carveMaze(random, spec.cellsX, spec.cellsY);
  braid(random, grid, cols, rows, spec.braid);
  const start = { x: 1, y: 1 };

  // Exit: the floor tile farthest from the start, so the run crosses the maze.
  const fromStart = bfsDistances(grid, cols, rows, start.x, start.y);
  let exit = start;
  let exitDist = -1;
  for (const [k, d] of fromStart) {
    if (d > exitDist) { exitDist = d; const [x, y] = k.split(',').map(Number); exit = { x, y }; }
  }
  const solution = bfsPath(grid, cols, rows, start.x, start.y, exit.x, exit.y);

  // Locked door on the solution route, a little past halfway. It must truly
  // gate the exit: with the door blocked, no path to the exit may remain
  // (braided loops could otherwise sneak around it). Try candidates from
  // 65% back toward 40% of the route until one really locks the way.
  let door = null;
  for (let frac = 0.65; frac >= 0.38 && !door; frac -= 0.03) {
    const cand = solution[Math.floor(solution.length * frac)];
    if (!cand || (cand.x === exit.x && cand.y === exit.y)) continue;
    const blocked = new Set([tileKey(cand.x, cand.y)]);
    if (!bfsPath(grid, cols, rows, start.x, start.y, exit.x, exit.y, blocked)) door = cand;
  }
  if (!door) door = solution[Math.floor(solution.length * 0.55)];

  // Key: far from the start, reachable without crossing the door, and off the
  // solution route when possible, so fetching it is a real detour decision.
  const doorBlocked = new Set([tileKey(door.x, door.y)]);
  const reachable = bfsDistances(grid, cols, rows, start.x, start.y, doorBlocked);
  const onSolution = new Set(solution.map((p) => tileKey(p.x, p.y)));
  const keyCands = [];
  for (const [k, d] of reachable) {
    if (d < 8 || k === tileKey(start.x, start.y)) continue;
    const [x, y] = k.split(',').map(Number);
    const degree = DIRS.filter((dir) => grid[y + dir.dy][x + dir.dx] === TILE_FLOOR).length;
    keyCands.push({ x, y, d, deadEnd: degree === 1, offRoute: !onSolution.has(k) });
  }
  keyCands.sort((a, b) => (Number(b.offRoute) - Number(a.offRoute))
    || (Number(b.deadEnd) - Number(a.deadEnd)) || (b.d - a.d));
  const keyTile = keyCands.length
    ? keyCands[random.int(Math.min(4, keyCands.length))]
    : { x: 1, y: 3 };
  const key = { x: keyTile.x, y: keyTile.y };

  // Par: start -> key -> door -> exit.
  const legA = bfsPath(grid, cols, rows, start.x, start.y, key.x, key.y, doorBlocked);
  const legB = bfsPath(grid, cols, rows, key.x, key.y, exit.x, exit.y);
  const par = (legA ? legA.length - 1 : exitDist) + (legB ? legB.length - 1 : 0);

  // Scatter flasks and gems on floor tiles away from the start and each other.
  const taken = new Set([tileKey(start.x, start.y), tileKey(exit.x, exit.y),
    tileKey(door.x, door.y), tileKey(key.x, key.y)]);
  const floors = [];
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (grid[y][x] === TILE_FLOOR && !taken.has(tileKey(x, y))
        && (fromStart.get(tileKey(x, y)) ?? 0) > 6) floors.push({ x, y });
    }
  }
  random.shuffle(floors);
  const spread = (count) => {
    const placed = [];
    for (const f of floors) {
      if (placed.length >= count) break;
      if (taken.has(tileKey(f.x, f.y))) continue;
      if (placed.some((p) => Math.abs(p.x - f.x) + Math.abs(p.y - f.y) < 7)) continue;
      placed.push(f);
      taken.add(tileKey(f.x, f.y));
    }
    return placed;
  };
  const flasks = spread(spec.flasks);
  const gems = spread(spec.gems);

  return { grid, cols, rows, start, exit, door, key, flasks, gems, par };
}
