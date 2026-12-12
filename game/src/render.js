// All painting: the lantern-lit maze, fog-of-war darkness, the filling
// minimap, HUD, compass, on-canvas buttons and the title / pause / win
// overlays. Pure presentation — it reads world state and never changes it.
import {
  BUTTONS, COLORS, HUD_H, MAZE_BOX, MINIMAP_BOX, OIL_MAX, PANEL, VIEW,
} from './config.js';
import { TILE_WALL, tileKey } from './maze.js';
import { tileHash } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Tile size and origin that fit the maze into MAZE_BOX, centred. */
export function mazeGeometry(maze) {
  const tile = Math.min(MAZE_BOX.w / maze.cols, MAZE_BOX.h / maze.rows);
  return {
    tile,
    ox: MAZE_BOX.x + (MAZE_BOX.w - tile * maze.cols) / 2,
    oy: MAZE_BOX.y + (MAZE_BOX.h - tile * maze.rows) / 2,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTiles(ctx, state, geo, now) {
  const { maze } = state;
  const { tile, ox, oy } = geo;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const px = ox + x * tile;
      const py = oy + y * tile;
      if (maze.grid[y][x] === TILE_WALL) {
        ctx.fillStyle = COLORS.wall;
        ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
        // Stone courses and a lit top edge give walls readable depth.
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.fillRect(px, py, tile, Math.max(2, tile * 0.16));
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(px, py + tile * 0.52, tile, 1.6);
        const joint = (y % 2 === 0 ? 0.5 : 0.22) + tileHash(x, y) * 0.1;
        ctx.fillRect(px + tile * joint, py + tile * 0.16, 1.6, tile * 0.36);
        ctx.fillRect(px + tile * (1 - joint), py + tile * 0.54, 1.6, tile * 0.44);
        if (tileHash(x, y, 7) > 0.86) { // mossy speck
          ctx.fillStyle = 'rgba(94, 200, 140, 0.35)';
          ctx.beginPath();
          ctx.arc(px + tile * (0.25 + tileHash(x, y, 8) * 0.5), py + tile * 0.78, tile * 0.09, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floor : COLORS.floorAlt;
        ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
        if (tileHash(x, y, 3) > 0.8) { // worn flagstone crack
          ctx.strokeStyle = 'rgba(0,0,0,0.25)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px + tile * 0.2, py + tile * (0.3 + tileHash(x, y, 4) * 0.4));
          ctx.lineTo(px + tile * 0.55, py + tile * 0.55);
          ctx.lineTo(px + tile * 0.82, py + tile * (0.35 + tileHash(x, y, 5) * 0.3));
          ctx.stroke();
        }
      }
    }
  }
  // Start marker: a worn chalk ring where the run began.
  const sx = ox + (maze.start.x + 0.5) * tile;
  const sy = oy + (maze.start.y + 0.5) * tile;
  ctx.strokeStyle = 'rgba(244,236,216,0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(sx, sy, tile * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  void now;
}

function drawExitGate(ctx, state, geo, now) {
  const { maze } = state;
  const { tile, ox, oy } = geo;
  const cx = ox + (maze.exit.x + 0.5) * tile;
  const cy = oy + (maze.exit.y + 0.5) * tile;
  const pulse = 0.75 + Math.sin(now * 3.2) * 0.25;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, tile * 2.6);
  glow.addColorStop(0, `rgba(93,242,166,${0.55 * pulse})`);
  glow.addColorStop(1, 'rgba(93,242,166,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - tile * 2.6, cy - tile * 2.6, tile * 5.2, tile * 5.2);
  // Arched gate with a bright doorway.
  const w = tile * 0.86;
  const h = tile * 1.0;
  ctx.fillStyle = '#0e3d2a';
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy - h * 0.12);
  ctx.arc(cx, cy - h * 0.12, w / 2, Math.PI, 0);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.exit;
  const iw = w * 0.62;
  ctx.beginPath();
  ctx.moveTo(cx - iw / 2, cy + h / 2);
  ctx.lineTo(cx - iw / 2, cy - h * 0.08);
  ctx.arc(cx, cy - h * 0.08, iw / 2, Math.PI, 0);
  ctx.lineTo(cx + iw / 2, cy + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `bold ${Math.max(11, tile * 0.42)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', cx, cy - h * 0.62);
}

function drawDoor(ctx, state, geo) {
  const { maze } = state;
  const { tile, ox, oy } = geo;
  const px = ox + maze.door.x * tile;
  const py = oy + maze.door.y * tile;
  if (state.doorOpen) {
    ctx.fillStyle = 'rgba(120,80,40,0.55)';
    ctx.fillRect(px + 2, py + tile * 0.72, tile - 4, tile * 0.22);
    return;
  }
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(px + 1, py + 1, tile - 2, tile - 2);
  ctx.fillStyle = '#96602e';
  for (let i = 0; i < 3; i += 1) ctx.fillRect(px + 3 + i * (tile - 6) / 3, py + 3, (tile - 10) / 3, tile - 6);
  ctx.fillStyle = '#3a3f52';
  ctx.fillRect(px + 1, py + tile * 0.18, tile - 2, 3);
  ctx.fillRect(px + 1, py + tile * 0.76, tile - 2, 3);
  // Brass padlock.
  const cx = px + tile / 2;
  const cy = py + tile / 2;
  ctx.strokeStyle = COLORS.key;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy - tile * 0.08, tile * 0.16, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = COLORS.key;
  roundRect(ctx, cx - tile * 0.2, cy - tile * 0.08, tile * 0.4, tile * 0.34, 4);
  ctx.fill();
  ctx.fillStyle = '#5c4300';
  ctx.beginPath();
  ctx.arc(cx, cy + tile * 0.08, tile * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

function drawPickups(ctx, state, geo, now) {
  const { maze } = state;
  const { tile, ox, oy } = geo;
  const bob = Math.sin(now * 4) * tile * 0.05;
  // Brass key.
  if (!state.hasKey) {
    const cx = ox + (maze.key.x + 0.5) * tile;
    const cy = oy + (maze.key.y + 0.5) * tile + bob;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, tile * 1.1);
    glow.addColorStop(0, 'rgba(255,217,77,0.5)');
    glow.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - tile * 1.1, cy - tile * 1.1, tile * 2.2, tile * 2.2);
    ctx.strokeStyle = COLORS.key;
    ctx.lineWidth = Math.max(3, tile * 0.13);
    ctx.beginPath();
    ctx.arc(cx - tile * 0.16, cy, tile * 0.17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + tile * 0.34, cy);
    ctx.moveTo(cx + tile * 0.24, cy);
    ctx.lineTo(cx + tile * 0.24, cy + tile * 0.16);
    ctx.moveTo(cx + tile * 0.34, cy);
    ctx.lineTo(cx + tile * 0.34, cy + tile * 0.2);
    ctx.stroke();
  }
  // Oil flasks.
  maze.flasks.forEach((f, i) => {
    if (state.flasksTaken.has(i)) return;
    const cx = ox + (f.x + 0.5) * tile;
    const cy = oy + (f.y + 0.5) * tile + bob * 0.6;
    ctx.fillStyle = '#2e7d6b';
    roundRect(ctx, cx - tile * 0.17, cy - tile * 0.12, tile * 0.34, tile * 0.42, tile * 0.1);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(cx - tile * 0.13, cy + tile * 0.02, tile * 0.26, tile * 0.22);
    ctx.fillStyle = '#c98f4e';
    ctx.fillRect(cx - tile * 0.08, cy - tile * 0.3, tile * 0.16, tile * 0.18);
  });
  // Gems.
  maze.gems.forEach((g, i) => {
    if (state.gemsTaken.has(i)) return;
    const cx = ox + (g.x + 0.5) * tile;
    const cy = oy + (g.y + 0.5) * tile + bob;
    const r = tile * 0.24;
    ctx.fillStyle = '#7ee8fa';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.75, cy - r * 0.15);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.75, cy - r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.75, cy - r * 0.15);
    ctx.lineTo(cx - r * 0.75, cy - r * 0.15);
    ctx.closePath();
    ctx.fill();
  });
}

function drawMoths(ctx, state, geo, now) {
  const { tile, ox, oy } = geo;
  for (const moth of state.moths) {
    const cx = ox + (moth.px + 0.5) * tile;
    const cy = oy + (moth.py + 0.5) * tile + Math.sin(now * 7 + moth.x) * 2;
    const flap = Math.sin(now * 22 + moth.y * 3) * 0.5;
    ctx.fillStyle = 'rgba(24,16,48,0.92)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * tile * 0.26, cy - tile * 0.06 - flap * tile * 0.1,
        tile * 0.27, tile * 0.15, side * (0.5 + flap * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(cx, cy, tile * 0.14, tile * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Two ember eyes, visible even in the dark.
    ctx.fillStyle = COLORS.danger;
    ctx.beginPath();
    ctx.arc(cx - tile * 0.07, cy - tile * 0.08, Math.max(1.8, tile * 0.055), 0, Math.PI * 2);
    ctx.arc(cx + tile * 0.07, cy - tile * 0.08, Math.max(1.8, tile * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, state, geo, now) {
  const { tile, ox, oy } = geo;
  const p = state.player;
  const bump = p.bumpT > 0 ? Math.sin(p.bumpT * 40) * 1.6 : 0;
  const cx = ox + (p.px + 0.5) * tile + bump;
  const walking = p.moving ? 1 : 0;
  const bob = walking ? Math.abs(Math.sin(now * 16)) * tile * 0.05 : Math.sin(now * 2.4) * tile * 0.02;
  const cy = oy + (p.py + 0.5) * tile - bob;
  const flip = p.facing === 'left' ? -1 : 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, oy + (p.py + 0.86) * tile, tile * 0.3, tile * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#c94f30';
  ctx.beginPath();
  ctx.moveTo(cx, cy - tile * 0.42);
  ctx.quadraticCurveTo(cx + tile * 0.34, cy - tile * 0.1, cx + tile * 0.3, cy + tile * 0.4);
  ctx.quadraticCurveTo(cx, cy + tile * 0.3, cx - tile * 0.3, cy + tile * 0.4);
  ctx.quadraticCurveTo(cx - tile * 0.34, cy - tile * 0.1, cx, cy - tile * 0.42);
  ctx.fill();
  ctx.fillStyle = '#a83e24';
  ctx.beginPath();
  ctx.moveTo(cx, cy - tile * 0.42);
  ctx.quadraticCurveTo(cx + tile * 0.34, cy - tile * 0.1, cx + tile * 0.3, cy + tile * 0.4);
  ctx.quadraticCurveTo(cx + tile * 0.08, cy + tile * 0.32, cx + tile * 0.06, cy - tile * 0.2);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#e0683f';
  ctx.beginPath();
  ctx.arc(cx, cy - tile * 0.3, tile * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(cx + flip * tile * 0.03, cy - tile * 0.27, tile * 0.155, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2135';
  ctx.beginPath();
  ctx.arc(cx + flip * tile * 0.09, cy - tile * 0.29, tile * 0.032, 0, Math.PI * 2);
  ctx.arc(cx - flip * tile * 0.03, cy - tile * 0.29, tile * 0.032, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b2135';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx + flip * tile * 0.03, cy - tile * 0.2, tile * 0.06, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Lantern on a swinging arm, toward the facing side.
  const swing = Math.sin(now * (walking ? 9 : 2.4)) * tile * 0.05;
  const lx = cx + flip * tile * 0.42;
  const ly = cy + tile * 0.08 + swing;
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = Math.max(2, tile * 0.07);
  ctx.beginPath();
  ctx.moveTo(cx + flip * tile * 0.16, cy - tile * 0.02);
  ctx.lineTo(lx, ly - tile * 0.16);
  ctx.stroke();
  const flame = 0.8 + Math.sin(now * 13) * 0.2;
  const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, tile * 0.85);
  lg.addColorStop(0, `rgba(255,214,120,${0.85 * flame})`);
  lg.addColorStop(1, 'rgba(255,159,69,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(lx - tile * 0.85, ly - tile * 0.85, tile * 1.7, tile * 1.7);
  ctx.fillStyle = '#3a3f52';
  roundRect(ctx, lx - tile * 0.13, ly - tile * 0.18, tile * 0.26, tile * 0.36, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd678';
  roundRect(ctx, lx - tile * 0.09, ly - tile * 0.12, tile * 0.18, tile * 0.24, 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.ellipse(lx, ly, tile * 0.045, tile * 0.09 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Darkness: unexplored is near-black, remembered corridors stay dim, and a
 *  warm radial cut-out follows the lantern. The exit beacon shines through. */
function drawDarkness(ctx, state, geo, lightRadius, now) {
  const { maze } = state;
  const { tile, ox, oy } = geo;
  const darkness = state.spec.darkness;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (state.explored.has(tileKey(x, y))) continue;
      ctx.fillStyle = `rgba(4,6,20,${darkness})`;
      ctx.fillRect(ox + x * tile, oy + y * tile, tile + 0.5, tile + 0.5);
    }
  }
  const cx = ox + (state.player.px + 0.5) * tile;
  const cy = oy + (state.player.py + 0.5) * tile;
  const r = lightRadius * tile;
  const flicker = 1 + Math.sin(now * 11) * 0.015 + Math.sin(now * 23) * 0.01;
  const grad = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r * flicker);
  grad.addColorStop(0, 'rgba(255,190,90,0.22)');
  grad.addColorStop(0.55, 'rgba(255,170,80,0.10)');
  grad.addColorStop(0.82, 'rgba(6,8,26,0.30)');
  grad.addColorStop(1, 'rgba(4,6,20,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(ox, oy, maze.cols * tile, maze.rows * tile);
  // Exit beacon through the dark: a soft green pillar of light.
  const ex = ox + (maze.exit.x + 0.5) * tile;
  const ey = oy + (maze.exit.y + 0.5) * tile;
  const pulse = 0.6 + Math.sin(now * 3.2) * 0.4;
  const beacon = ctx.createRadialGradient(ex, ey, 1, ex, ey, tile * 1.5);
  beacon.addColorStop(0, `rgba(93,242,166,${0.5 * pulse})`);
  beacon.addColorStop(1, 'rgba(93,242,166,0)');
  ctx.fillStyle = beacon;
  ctx.fillRect(ex - tile * 1.5, ey - tile * 1.5, tile * 3, tile * 3);
  ctx.fillStyle = COLORS.exit;
  ctx.font = `bold ${Math.max(12, tile * 0.5)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦', ex, ey - tile * 0.75);
}

function drawMinimap(ctx, state, now) {
  const { maze } = state;
  const box = MINIMAP_BOX;
  ctx.fillStyle = '#0d1330';
  roundRect(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.stroke();
  const tile = Math.min((box.w - 16) / maze.cols, (box.h - 16) / maze.rows);
  const ox = box.x + (box.w - tile * maze.cols) / 2;
  const oy = box.y + (box.h - tile * maze.rows) / 2;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (!state.explored.has(tileKey(x, y))) {
        // Unexplored map area stays a faint blank so the filled part reads
        // as progress against the whole maze outline.
        ctx.fillStyle = 'rgba(70,83,156,0.16)';
      } else {
        ctx.fillStyle = maze.grid[y][x] === TILE_WALL ? '#5566b4' : '#a7b6f2';
      }
      ctx.fillRect(ox + x * tile, oy + y * tile, Math.max(1, tile - 0.4), Math.max(1, tile - 0.4));
    }
  }
  const dot = (tx, ty, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (tx + 0.5) * tile, oy + (ty + 0.5) * tile, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (state.explored.has(tileKey(maze.key.x, maze.key.y)) && !state.hasKey) dot(maze.key.x, maze.key.y, COLORS.key, 4.5);
  if (!state.doorOpen) dot(maze.door.x, maze.door.y, '#c98f4e', 4);
  // Exit always pulses on the map as the goal beacon.
  const pulse = 4 + Math.sin(now * 4) * 1.4;
  dot(maze.exit.x, maze.exit.y, COLORS.exit, pulse);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + (maze.exit.x + 0.5) * tile, oy + (maze.exit.y + 0.5) * tile, pulse + 2.5, 0, Math.PI * 2);
  ctx.stroke();
  dot(state.player.px, state.player.py, COLORS.ember, 5);
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + (state.player.px + 0.5) * tile, oy + (state.player.py + 0.5) * tile, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  const pct = Math.round(state.explored.size / (maze.cols * maze.rows) * 100);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`MAP ${pct}% explored`, box.x + 2, box.y - 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.exit;
  ctx.fillText('✦ gate', box.x + box.w - 2, box.y - 10);
}

function drawCompass(ctx, state, compass, cx, cy) {
  ctx.fillStyle = '#0d1330';
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', cx, cy - 24);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(compass.angle);
  ctx.fillStyle = COLORS.exit;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(4, -8);
  ctx.lineTo(4, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(169,178,216,0.7)';
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(-4, -6);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(13,17,42,0.92)';
  ctx.fillRect(0, 0, VIEW.width, HUD_H);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, HUD_H - 2, VIEW.width, 2);
  ctx.textBaseline = 'middle';
  // Lantern wordmark.
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('🏮 LANTERN MAZE', 22, HUD_H / 2 + 1);
  const item = (label, value, x, color = COLORS.ink) => {
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(label, x, 19);
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(value, x, 45);
  };
  item('LEVEL', String(state.level), 330);
  item('TIME', formatTime(state.time), 430);
  item('STEPS', String(state.steps), 545);
  item('PAR', String(state.maze.par), 655, COLORS.muted);
  item('SCORE', String(state.score), 740, COLORS.gold);
  // Oil bar.
  const bx = 880;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.muted;
  ctx.fillText('LANTERN OIL', bx, 19);
  ctx.fillStyle = '#0d1330';
  roundRect(ctx, bx, 32, 210, 18, 9);
  ctx.fill();
  const frac = state.oil / OIL_MAX;
  ctx.fillStyle = frac > 0.35 ? COLORS.ember : COLORS.danger;
  if (frac > 0.01) {
    roundRect(ctx, bx + 2, 34, Math.max(10, 206 * frac), 14, 7);
    ctx.fill();
  }
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`${Math.ceil(state.oil)}%`, bx + 218, 42);
  // Key indicator: a drawn brass key, dim until collected.
  ctx.globalAlpha = state.hasKey ? 1 : 0.3;
  ctx.strokeStyle = COLORS.key;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(1186, 34, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1194, 34);
  ctx.lineTo(1226, 34);
  ctx.moveTo(1216, 34);
  ctx.lineTo(1216, 44);
  ctx.moveTo(1226, 34);
  ctx.lineTo(1226, 46);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = state.hasKey ? COLORS.key : COLORS.muted;
  ctx.fillText(state.hasKey ? 'KEY ✓' : 'KEY ?', 1172, 19);
}

function drawPanel(ctx, state, compass, now) {
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.ink;
  ctx.font = '800 21px system-ui, sans-serif';
  const objective = state.hasKey ? 'Reach the glowing gate ✦' : 'Find the brass key';
  ctx.fillText(objective, PANEL.x + 22, PANEL.y + 38);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '500 15.5px system-ui, sans-serif';
  const lines = state.hasKey
    ? ['The locked door will open for you.', 'Watch the oil — moths drink light.']
    : ['It hides off the main route, past', 'a wrong turn or two. Oil is time.'];
  lines.forEach((line, i) => ctx.fillText(line, PANEL.x + 22, PANEL.y + 64 + i * 21));

  drawMinimap(ctx, state, now);

  // Compass + distance row under the map.
  const cy = MINIMAP_BOX.y + MINIMAP_BOX.h + 48;
  drawCompass(ctx, state, compass, PANEL.x + 58, cy);
  ctx.textAlign = 'left'; // drawMinimap leaves alignment at 'right'
  ctx.fillStyle = COLORS.muted;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('GATE BEARING', PANEL.x + 106, cy - 14);
  ctx.fillStyle = COLORS.exit;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(`${compass.distance} tiles`, PANEL.x + 106, cy + 16);
  const gems = `${state.gemsTaken.size}/${state.maze.gems.length}`;
  ctx.fillStyle = '#7ee8fa';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`◆ ${gems}`, PANEL.x + PANEL.w - 22, cy + 14);
  ctx.textAlign = 'left';

  // Buttons.
  for (const b of BUTTONS) {
    ctx.fillStyle = b.id === 'flare' ? '#5a3410' : '#232c5e';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.strokeStyle = b.id === 'flare' ? COLORS.ember : COLORS.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.stroke();
    ctx.fillStyle = b.id === 'flare' ? COLORS.gold : COLORS.ink;
    ctx.font = `800 ${b.id === 'flare' ? 17 : 20}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.muted;
  ctx.font = '500 14.5px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD walk · Space flare', PANEL.x + 22, PANEL.y + PANEL.h - 34);
  ctx.fillText('Click maze to step · P pause · R restart', PANEL.x + 22, PANEL.y + PANEL.h - 12);
}

function drawToast(ctx, state) {
  if (state.toastT <= 0 || !state.toast) return;
  const alpha = Math.min(1, state.toastT / 0.5);
  ctx.font = '700 20px system-ui, sans-serif';
  const w = ctx.measureText(state.toast).width + 44;
  const x = MAZE_BOX.x + (MAZE_BOX.w - w) / 2;
  const y = MAZE_BOX.y + 14;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(13,17,42,0.88)';
  roundRect(ctx, x, y, w, 42, 21);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, 42, 21);
  ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.toast, x + w / 2, y + 22);
  ctx.globalAlpha = 1;
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(5,7,22,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640;
  const h = 120 + lines.length * 34;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = '#171f47';
  roundRect(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 22);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = '800 46px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, y + 56);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '500 21px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 112 + i * 34));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = Math.round(VIEW.width * scale * (window.devicePixelRatio || 1));
    canvas.height = Math.round(VIEW.height * scale * (window.devicePixelRatio || 1));
    canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(world, screen, best, now) {
    const state = world.state;
    const scaleX = canvas.width / VIEW.width;
    ctx.setTransform(scaleX, 0, 0, canvas.height / VIEW.height, 0, 0);
    // Night-sky backdrop with faint stars.
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (let i = 0; i < 90; i += 1) {
      const sx = tileHash(i, 11) * VIEW.width;
      const sy = tileHash(i, 23) * VIEW.height;
      ctx.fillStyle = `rgba(200,214,255,${0.12 + tileHash(i, 31) * 0.3})`;
      ctx.fillRect(sx, sy, 2, 2);
    }
    const geo = mazeGeometry(state.maze);
    ctx.save();
    if (state.shake > 0) {
      const s = state.shake * 14;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    // Maze frame.
    ctx.fillStyle = '#0d1330';
    roundRect(ctx, MAZE_BOX.x - 6, MAZE_BOX.y - 6, MAZE_BOX.w + 12, MAZE_BOX.h + 12, 16);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, MAZE_BOX.x - 6, MAZE_BOX.y - 6, MAZE_BOX.w + 12, MAZE_BOX.h + 12, 16);
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.rect(geo.ox, geo.oy, state.maze.cols * geo.tile, state.maze.rows * geo.tile);
    ctx.clip();
    drawTiles(ctx, state, geo, now);
    drawExitGate(ctx, state, geo, now);
    drawDoor(ctx, state, geo);
    drawPickups(ctx, state, geo, now);
    drawDarkness(ctx, state, geo, world.lightRadius(), now);
    drawMoths(ctx, state, geo, now);
    drawPlayer(ctx, state, geo, now);
    ctx.restore();
    ctx.restore();

    drawHud(ctx, state);
    drawPanel(ctx, state, world.compass(), now);
    drawToast(ctx, state);

    if (screen === SCREEN_TITLE) {
      overlay(ctx, '🏮 Lantern Maze', [
        'Carry your lantern through the dark maze.',
        'Find the brass key, open the locked door,',
        'and reach the glowing gate before the oil runs low.',
        '',
        'Arrows / WASD or click to walk · Space = flare',
        'Shadow moths drink your light — keep moving!',
        best > 0 ? `Best level reached: ${best}` : '',
        'Press Enter or click to start',
      ], COLORS.gold);
    } else if (screen === SCREEN_PAUSED) {
      overlay(ctx, 'Paused', ['The lantern waits.', 'Press P or Enter to continue'], COLORS.muted);
    } else if (screen === SCREEN_WIN && state.won) {
      const w = state.won;
      overlay(ctx, '✦ Gate Reached! ✦', [
        `Level ${state.level} cleared in ${formatTime(w.time)}`,
        `${w.steps} steps (par ${w.par}) · oil left ${Math.ceil(state.oil)}%`,
        `Level bonus +${w.levelScore} · Total score ${state.score}`,
        '',
        `Next: level ${state.level + 1} — bigger maze, darker dark, more moths`,
        'Press Enter for the next level',
      ], COLORS.exit);
    }
  }

  return { draw, resize };
}
