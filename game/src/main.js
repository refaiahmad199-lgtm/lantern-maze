// Boot and the one loop. Screens: title -> play <-> paused -> win -> next
// level. Input is polled every frame; the world advances in fixed 1/60 s
// steps so walking speed is identical on every display.
//
// ?seed=N fixes the mazes. ?shot=cover|play|exit|win (with &seed=N) stages
// that scene instead of running the loop, paints it twice at a fixed clock
// and sets window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import {
  EV_BUMP, EV_DOOR, EV_FLARE, EV_FLASK, EV_GEM, EV_KEY, EV_LOCKED,
  EV_MOTH, EV_STEP, EV_WIN, createWorld,
} from './world.js';
import { createInput } from './input.js';
import {
  SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createRenderer, mazeGeometry,
} from './render.js';
import { sfx, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const STEP = 1 / 60;
const SHOT_NOW = 12.34; // fixed clock so screenshot frames are reproducible

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

let screen = SCREEN_TITLE;
let flareQueued = false;
let stepSoundT = 0;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
let best = readBest();
function saveBest(level) {
  if (level <= best) return;
  best = level;
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Storage can be off (private windows): best then lasts this visit only.
  }
}

function announce(text) {
  status.textContent = text;
}

function playEvents(events) {
  if (events & EV_WIN) { sfx.win(); return; }
  if (events & EV_MOTH) sfx.moth();
  if (events & EV_KEY) sfx.key();
  if (events & EV_DOOR) sfx.door();
  if (events & EV_LOCKED) sfx.locked();
  if (events & EV_FLASK) sfx.flask();
  if (events & EV_GEM) sfx.gem();
  if (events & EV_FLARE) sfx.flare();
  if (events & EV_BUMP) sfx.bump();
  if ((events & EV_STEP) && performance.now() - stepSoundT > 130) {
    stepSoundT = performance.now();
    sfx.step();
  }
}

function startRun() {
  world.reset();
  screen = SCREEN_PLAY;
  announce('Level 1. Find the brass key, then reach the glowing gate.');
}

function nextLevel() {
  world.startLevel(world.state.level + 1);
  saveBest(world.state.level);
  screen = SCREEN_PLAY;
  announce(`Level ${world.state.level}. Find the brass key, then reach the glowing gate.`);
}

const input = createInput(canvas, {
  onGesture: unlockAudio,
  onDirection() {
    if (screen === SCREEN_TITLE) startRun();
  },
  onFlare() {
    if (screen === SCREEN_PLAY) flareQueued = true;
  },
  onPause() {
    if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; sfx.click(); }
    else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; sfx.click(); }
  },
  onConfirm() {
    if (screen === SCREEN_TITLE) startRun();
    else if (screen === SCREEN_WIN) nextLevel();
    else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
  },
  onRestart() {
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      world.startLevel(world.state.level);
      screen = SCREEN_PLAY;
      announce(`Level ${world.state.level} restarted.`);
    }
  },
  playerPixel() {
    const geo = mazeGeometry(world.state.maze);
    return {
      x: geo.ox + (world.state.player.px + 0.5) * geo.tile,
      y: geo.oy + (world.state.player.py + 0.5) * geo.tile,
    };
  },
});
canvas.addEventListener('pointerdown', () => {
  if (screen === SCREEN_TITLE) startRun();
  else if (screen === SCREEN_WIN) nextLevel();
});

if (shot) {
  // No reset() first: the staged scene must consume the seeded generator
  // exactly as the screenshot tests simulate it, seed for seed.
  const scene = stageShot(shot, world);
  let painted = 0;
  const paint = () => {
    renderer.draw(world, scene.screen, scene.best, SHOT_NOW);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  world.reset();
  let last = performance.now();
  let accumulator = 0;
  const frame = (nowMs) => {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (nowMs - last) / 1000);
    last = nowMs;
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const events = world.step(STEP, input.intent(), flareQueued);
        flareQueued = false;
        playEvents(events);
        if (world.state.won) {
          screen = SCREEN_WIN;
          saveBest(world.state.level + 1);
          announce(`Gate reached. Level ${world.state.level} cleared. Press Enter for the next level.`);
          break;
        }
      }
    } else {
      accumulator = 0;
      flareQueued = false;
    }
    renderer.draw(world, screen, best, nowMs / 1000);
  };
  requestAnimationFrame(frame);
}
