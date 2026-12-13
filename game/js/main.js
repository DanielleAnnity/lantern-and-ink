// Boots the game: sizes the canvas to the window, routes keyboard and mouse to the current screen,
// runs the frame loop (rules, feedback, camera, drawing), and serves the screenshot scenes.

import { SCREEN_SIZE, VIEW, PANEL_PARTS, TILE_PX, inside } from './layout.js';
import { SCREEN, advanceDepth, createGame, enterDepth, setScreen, startRun, updateGame } from './game-state.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles, updateParticles } from './particles.js';
import { handleEvents, toast } from './feedback.js';
import { loadRecords } from './records.js';
import { drawWorld, makeProjector, updateCamera } from './render-world.js';
import { drawPanel, toolSlots } from './render-hud.js';
import { drawFullMap } from './render-map.js';
import { drawClearedCard, drawDepthCard, drawPause, drawSummary, drawTitle } from './render-screens.js';
import { dropChalk, pickAt, useTool } from './tools.js';
import { walkRoute } from './pathfinding.js';
import { TILE } from './maze-generator.js';
import { buildLevel } from './maze-features.js';
import { freshSeed } from './rng.js';
import { stageShot } from './shots.js';
import { PALETTE } from './palette.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const game = createGame();
const audio = createAudio();
const particles = createParticles();
const records = loadRecords();
let shownRecords = records;
const titleMaze = buildLevel(4242, 7);
game.seed = Number(params.get('seed')) || freshSeed();

let scale = 1;
function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const fit = Math.min(window.innerWidth / SCREEN_SIZE.width, window.innerHeight / SCREEN_SIZE.height);
  canvas.style.width = `${Math.floor(SCREEN_SIZE.width * fit)}px`;
  canvas.style.height = `${Math.floor(SCREEN_SIZE.height * fit)}px`;
  canvas.width = Math.round(SCREEN_SIZE.width * fit * dpr);
  canvas.height = Math.round(SCREEN_SIZE.height * fit * dpr);
  scale = canvas.width / SCREEN_SIZE.width;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function beginRun(seed) {
  audio.unlock();
  audio.play('begin');
  game.seed = seed;
  startRun(game, seed);
}

/** A click in the maze view lands on the tile under it; a raised wall's top counts as that wall. */
function tileAtPoint(x, y) {
  const proj = makeProjector({ ...game, shake: 0 });
  const raised = proj.toTile(x, y + TILE_PX * 0.3);
  const { level } = game;
  if (raised.x >= 0 && raised.y >= 0 && raised.x < level.w && raised.y < level.h) {
    const t = level.tiles[raised.y * level.w + raised.x];
    if ((t === TILE.WALL || t === TILE.CRACKED) && level.seen[raised.y * level.w + raised.x]) return raised.y * level.w + raised.x;
  }
  const flat = proj.toTile(x, y);
  if (flat.x < 0 || flat.y < 0 || flat.x >= level.w || flat.y >= level.h) return -1;
  return flat.y * level.w + flat.x;
}

const input = createInput(canvas, SCREEN_SIZE, {
  onDirection(dir) {
    audio.unlock();
    if (game.screen === SCREEN.INTRO) {
      enterDepth(game);
      game.tap = dir;
    } else if (game.screen === SCREEN.PLAY) {
      game.tap = dir;
      game.autoRoute = [];
    } else if (game.screen === SCREEN.MAP) {
      setScreen(game, SCREEN.PLAY);
      game.tap = dir;
    }
  },
  onKey(code) {
    audio.unlock();
    if (code === 'KeyN') {
      const muted = audio.toggleMute();
      if (game.level) toast(game, muted ? 'Sound off' : 'Sound on', PALETTE.panelDim, 1.2);
      return;
    }
    switch (game.screen) {
      case SCREEN.TITLE:
        if (code === 'Enter' || code === 'Space') beginRun(game.seed);
        else if (code === 'KeyR') {
          game.seed = freshSeed();
          audio.play('ui');
        }
        break;
      case SCREEN.INTRO:
        enterDepth(game);
        break;
      case SCREEN.PLAY:
        if (code === 'KeyQ') useTool(game, 'pick');
        else if (code === 'KeyF') useTool(game, 'flare');
        else if (code === 'KeyE') useTool(game, 'echo');
        else if (code === 'KeyC') useTool(game, 'chalk');
        else if (code === 'KeyM' || code === 'Tab') setScreen(game, SCREEN.MAP);
        else if (code === 'Escape' || code === 'KeyP' || code === 'KeyH') setScreen(game, SCREEN.PAUSE);
        break;
      case SCREEN.MAP:
        if (code === 'KeyM' || code === 'Tab' || code === 'Escape') setScreen(game, SCREEN.PLAY);
        break;
      case SCREEN.PAUSE:
        if (code === 'KeyX') {
          audio.stopAmbient();
          setScreen(game, SCREEN.TITLE);
        } else if (['Escape', 'KeyP', 'KeyH', 'Enter', 'Space'].includes(code)) setScreen(game, SCREEN.PLAY);
        break;
      case SCREEN.CLEARED:
        if (code === 'Enter' || code === 'Space') advanceDepth(game);
        break;
      case SCREEN.SUMMARY:
        if (code === 'Enter' || code === 'Space') beginRun(freshSeed());
        else if (code === 'KeyR') beginRun(game.seed);
        break;
      default:
        break;
    }
  },
  onClick({ x, y, button }) {
    audio.unlock();
    switch (game.screen) {
      case SCREEN.TITLE:
        beginRun(game.seed);
        break;
      case SCREEN.INTRO:
        enterDepth(game);
        break;
      case SCREEN.PLAY:
        clickInPlay(x, y, button);
        break;
      case SCREEN.MAP:
      case SCREEN.PAUSE:
        setScreen(game, SCREEN.PLAY);
        break;
      case SCREEN.CLEARED:
        advanceDepth(game);
        break;
      case SCREEN.SUMMARY:
        beginRun(freshSeed());
        break;
      default:
        break;
    }
  },
  onHover(point) {
    if (!point || game.screen !== SCREEN.PLAY || !inside(VIEW, point.x, point.y)) {
      game.hoverTile = -1;
      canvas.style.cursor = 'default';
      return;
    }
    game.hoverTile = tileAtPoint(point.x, point.y);
    canvas.style.cursor = 'pointer';
  },
});

function clickInPlay(x, y, button) {
  const { level, player } = game;
  if (inside(VIEW, x, y)) {
    if (button === 2) {
      dropChalk(game);
      return;
    }
    const index = tileAtPoint(x, y);
    if (index < 0 || !level.seen[index]) return;
    if (level.tiles[index] === TILE.CRACKED) {
      pickAt(game, index);
      return;
    }
    const route = walkRoute(level, player.y * level.w + player.x, index, (i) => level.tiles[i] === TILE.FLOOR);
    if (route && route.length > 0) {
      game.autoRoute = route;
      game.pendingAction = null;
    }
    return;
  }
  for (const slot of toolSlots()) {
    if (inside(slot, x, y)) {
      useTool(game, slot.name);
      return;
    }
  }
  if (inside(PANEL_PARTS.map, x, y)) setScreen(game, SCREEN.MAP);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.screen === SCREEN.PLAY) setScreen(game, SCREEN.PAUSE);
});

function render() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  if (game.screen === SCREEN.TITLE) {
    drawTitle(ctx, game, titleMaze, shownRecords);
    return;
  }
  if (game.screen === SCREEN.SUMMARY) {
    drawSummary(ctx, game);
    return;
  }
  drawWorld(ctx, game, particles);
  drawPanel(ctx, game);
  if (game.screen === SCREEN.INTRO) drawDepthCard(ctx, game);
  else if (game.screen === SCREEN.MAP) drawFullMap(ctx, game, { x: 0, y: 0, w: SCREEN_SIZE.width, h: SCREEN_SIZE.height });
  else if (game.screen === SCREEN.CLEARED) drawClearedCard(ctx, game);
  else if (game.screen === SCREEN.PAUSE) drawPause(ctx, game);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.intent = game.screen === SCREEN.PLAY ? input.heldDirection() : null;
  updateGame(game, dt);
  handleEvents(game, { audio, particles, records });
  updateParticles(particles, dt);
  if (game.level) updateCamera(game, dt);
  render();
  window.requestAnimationFrame(frame);
}

if (shot) {
  // A screenshot scene: play the real game forward to the named moment, then hold that frame.
  shownRecords = { depths: {}, bestRun: null, runs: 0, ephemeral: true };
  stageShot(shot, game, particles, shownRecords, Number(params.get('seed')) || 0);
  if (game.level) {
    game.camera.ready = false;
    updateCamera(game, 0);
  }
  game.shake = 0;
  game.fade = 0;
  render();
  document.body.dataset.shot = 'ready';
} else {
  window.requestAnimationFrame(frame);
}
