// Shared layout and tuning for Lantern Maze. One place for every number the
// renderer, the input hit-zones and the world rules have to agree on.

export const VIEW = { width: 1280, height: 800 };
export const HUD_H = 66;
export const MAZE_BOX = { x: 22, y: 84, w: 884, h: 694 };
export const PANEL = { x: 926, y: 84, w: 332, h: 694 };
export const MINIMAP_BOX = { x: PANEL.x + 22, y: 214, w: PANEL.w - 44, h: 200 };

// On-canvas mouse controls in the side panel: a D-pad plus the flare button.
// input.js hit-tests these rectangles; render.js paints them.
const padCx = PANEL.x + 102;
const padCy = 612;
const padS = 52;
export const BUTTONS = [
  { id: 'up', label: '▲', x: padCx - padS / 2, y: padCy - padS - 6, w: padS, h: padS },
  { id: 'left', label: '◀', x: padCx - padS - 6 - padS / 2, y: padCy - padS / 2, w: padS, h: padS },
  { id: 'down', label: '▼', x: padCx - padS / 2, y: padCy + 6, w: padS, h: padS },
  { id: 'right', label: '▶', x: padCx + 6 + padS / 2, y: padCy - padS / 2, w: padS, h: padS },
  { id: 'flare', label: '✦ FLARE', x: PANEL.x + 196, y: 560, w: 112, h: 54 },
  { id: 'pause', label: '❚❚', x: PANEL.x + 196, y: 628, w: 112, h: 44 },
];

export const STEP_SECONDS = 0.115; // one tile of walking
export const OIL_MAX = 100;
// Tuned against simulated optimal runs (par is roughly 130-230 steps): the
// direct route via the key should finish with oil to spare, while a few
// wrong turns or a moth bite force a flask detour.
export const OIL_PER_STEP = 0.27;
export const OIL_PER_SECOND = 0.14;
export const OIL_FLASK = 38;
export const FLARE_COST = 12;
export const FLARE_SECONDS = 2.6;
export const MOTH_OIL_BITE = 14;

export const BEST_KEY = 'lantern-maze-best-level';

/** Maze size and hazards for a 1-based level: bigger, darker, more moths. */
export function levelSpec(level) {
  const grow = Math.min(level - 1, 6);
  return {
    cellsX: 12 + grow * 2,
    cellsY: 9 + grow,
    braid: 0.10,
    moths: Math.min(1 + Math.floor((level - 1) / 1), 5),
    flasks: 3,
    gems: 5 + Math.min(level, 4),
    darkness: Math.min(0.58 + (level - 1) * 0.035, 0.74),
  };
}

export const COLORS = {
  bg: '#0b1026',
  panel: '#151b3d',
  panelEdge: '#2c376e',
  ink: '#f4ecd8',
  muted: '#a9b2d8',
  gold: '#ffc857',
  ember: '#ff9f45',
  exit: '#5df2a6',
  key: '#ffd94d',
  danger: '#ff6b81',
  wall: '#4c5daa',
  wallTop: '#7183d4',
  floor: '#2b3768',
  floorAlt: '#313e73',
};
