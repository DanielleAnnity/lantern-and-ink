// The Blot: a living spill of ink that wakes in the deep depths. It drifts while it cannot hear you,
// hunts you down the halls once it can, and smudges the map you have drawn wherever it passes.
// Its touch costs oil and time and throws you back to your chalk mark; a flare drives it off.

import { STEPS4, TILE } from './maze-generator.js';
import { distanceField } from './pathfinding.js';
import { addPenalty } from './run-clock.js';
import { MAP_NONE, MAP_SMUDGED } from './visibility.js';
import { emit, refreshLight } from './game-state.js';

const WAKE_SECONDS = 6;
const HEARING = 13;
const CATCH_OIL = 25;
const CATCH_PENALTY = 10;

function walkable(level) {
  return (index) => level.tiles[index] === TILE.FLOOR && !level.pools.has(index);
}

export function createBlot(level) {
  const exitIndex = level.exit.y * level.w + level.exit.x;
  const field = distanceField(level, exitIndex, walkable(level));
  // It lairs a little way from the beacon, so the last stretch is the dangerous one.
  let lair = exitIndex;
  for (let i = 0; i < field.dist.length; i += 1) {
    if (field.dist[i] >= 6 && field.dist[i] <= 9 && level.tiles[i] === TILE.FLOOR) {
      lair = i;
      break;
    }
  }
  const x = lair % level.w;
  const y = Math.floor(lair / level.w);
  return {
    x, y, fromX: x, fromY: y,
    progress: 1,
    stepSeconds: level.depth.rule === 'heart' ? 0.24 : 0.27,
    awake: false,
    hunting: false,
    stun: 0,
    wobble: 0,
    lastDir: 0,
  };
}

export function blotDrawPosition(blot) {
  const t = blot.progress;
  return { x: blot.fromX + (blot.x - blot.fromX) * t, y: blot.fromY + (blot.y - blot.fromY) * t };
}

export function updateBlot(game, dt) {
  const { level, player } = game;
  const blot = game.blot;
  blot.wobble += dt;
  if (!blot.awake) {
    if (game.clock.depth < WAKE_SECONDS) return;
    blot.awake = true;
    emit(game, 'blot-wake', { x: blot.x, y: blot.y });
  }
  if (game.flare > 0 && blot.stun < 0.5) blot.stun = 0.5;
  blot.stun = Math.max(0, blot.stun - dt);
  if (blot.progress < 1) {
    const slow = blot.stun > 0 ? 0.45 : 1;
    blot.progress = Math.min(1, blot.progress + (dt / blot.stepSeconds) * slow);
    if (blot.progress >= 1) smudge(level, blot.x, blot.y);
  } else {
    chooseStep(game);
  }
  const pos = blotDrawPosition(blot);
  const near = Math.hypot(pos.x - player.x, pos.y - player.y) < 0.7;
  if (near && blot.stun <= 0) caught(game);
}

/** Hunt (or, stunned by a flare, flee) along the halls; drift when the player is out of earshot. */
function chooseStep(game) {
  const { level, player } = game;
  const blot = game.blot;
  const here = blot.y * level.w + blot.x;
  const field = distanceField(level, player.y * level.w + player.x, walkable(level));
  const distance = field.dist[here];
  const wasHunting = blot.hunting;
  blot.hunting = distance !== -1 && distance <= HEARING;
  if (blot.hunting && !wasHunting) emit(game, 'blot-hunt', { x: blot.x, y: blot.y });
  let best = -1;
  let bestScore = -Infinity;
  for (let d = 0; d < 4; d += 1) {
    const [dx, dy] = STEPS4[d];
    const next = (blot.y + dy) * level.w + blot.x + dx;
    if (!walkable(level)(next)) continue;
    let score;
    if (blot.stun > 0) score = field.dist[next];
    else if (blot.hunting) score = -field.dist[next];
    else score = game.rng.next() + (d === blot.lastDir ? 0.8 : 0) - (d === (blot.lastDir ^ 1) ? 0.9 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  if (best === -1) return;
  blot.lastDir = best;
  blot.fromX = blot.x;
  blot.fromY = blot.y;
  blot.x += STEPS4[best][0];
  blot.y += STEPS4[best][1];
  blot.progress = 0;
}

/** Ink spreads into your map: the tiles around the Blot are smudged, forgotten until you see them again. */
function smudge(level, x, y) {
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const index = (y + dy) * level.w + (x + dx);
      if (level.mapped[index] !== MAP_NONE && !(level.lit && level.lit[index] > 0)) {
        level.mapped[index] = MAP_SMUDGED;
        level.seen[index] = 0;
      }
    }
  }
}

function caught(game) {
  const { player, level } = game;
  const blot = game.blot;
  player.oil = Math.max(5, player.oil - CATCH_OIL);
  addPenalty(game.clock, CATCH_PENALTY);
  emit(game, 'caught', { x: player.x, y: player.y, penalty: CATCH_PENALTY });
  player.x = player.checkpoint.x;
  player.y = player.checkpoint.y;
  player.fromX = player.x;
  player.fromY = player.y;
  player.progress = 1;
  game.autoRoute = [];
  game.fade = 0.8;
  // The Blot slinks off to the far side of the maze before it hunts again.
  const field = distanceField(level, player.y * level.w + player.x, walkable(level));
  let far = blot.y * level.w + blot.x;
  for (let i = 0; i < field.dist.length; i += 1) if (field.dist[i] > field.dist[far]) far = i;
  blot.x = far % level.w;
  blot.y = Math.floor(far / level.w);
  blot.fromX = blot.x;
  blot.fromY = blot.y;
  blot.progress = 1;
  blot.stun = 3;
  refreshLight(game);
}
