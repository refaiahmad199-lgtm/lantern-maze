// Keyboard and mouse input. Keys: arrows / WASD walk (held keys keep
// walking), Space or F fires a flare, P pauses, Enter confirms, R restarts.
// Mouse: click the on-canvas D-pad / flare / pause buttons, or click a side
// of the maze to step that way. Everything is reported through callbacks and
// a held-direction getter the main loop polls each frame.
import { BUTTONS, MAZE_BOX, VIEW } from './config.js';

const KEY_DIRS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
};

export function createInput(canvas, hooks) {
  const held = []; // direction ids, most recent last
  let mouseDir = null;
  let mouseDirUntil = 0;

  function press(dir) {
    const i = held.indexOf(dir);
    if (i >= 0) held.splice(i, 1);
    held.push(dir);
  }
  function release(dir) {
    const i = held.indexOf(dir);
    if (i >= 0) held.splice(i, 1);
  }

  window.addEventListener('keydown', (e) => {
    hooks.onGesture();
    const dir = KEY_DIRS[e.code];
    if (dir) {
      e.preventDefault();
      if (!e.repeat) { press(dir); hooks.onDirection(dir); }
      return;
    }
    if (e.code === 'Space' || e.code === 'KeyF') { e.preventDefault(); if (!e.repeat) hooks.onFlare(); }
    else if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
    else if (e.code === 'Enter') hooks.onConfirm();
    else if (e.code === 'KeyR') hooks.onRestart();
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEY_DIRS[e.code];
    if (dir) release(dir);
  });
  window.addEventListener('blur', () => { held.length = 0; mouseDir = null; });

  function toLogical(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * VIEW.width,
      y: (e.clientY - rect.top) / rect.height * VIEW.height,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    hooks.onGesture();
    const p = toLogical(e);
    for (const b of BUTTONS) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        if (b.id === 'flare') hooks.onFlare();
        else if (b.id === 'pause') hooks.onPause();
        else {
          mouseDir = b.id;
          mouseDirUntil = performance.now() + 420;
          hooks.onDirection(b.id);
        }
        return;
      }
    }
    // Clicking the maze steps toward the click, dominant axis wins.
    if (p.x >= MAZE_BOX.x && p.x <= MAZE_BOX.x + MAZE_BOX.w
      && p.y >= MAZE_BOX.y && p.y <= MAZE_BOX.y + MAZE_BOX.h) {
      const playerPx = hooks.playerPixel();
      if (playerPx) {
        const dx = p.x - playerPx.x;
        const dy = p.y - playerPx.y;
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        mouseDir = dir;
        mouseDirUntil = performance.now() + 420;
        hooks.onDirection(dir);
      }
    }
  });

  return {
    /** The direction the player wants right now, or null. */
    intent() {
      if (held.length) return held[held.length - 1];
      if (mouseDir && performance.now() < mouseDirUntil) return mouseDir;
      mouseDir = null;
      return null;
    },
    clear() { held.length = 0; mouseDir = null; },
  };
}
