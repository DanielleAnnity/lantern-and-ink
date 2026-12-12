// The cartographer: tile-to-tile movement that answers the instant a key is pressed (a tap made
// mid-step is buffered, a held key keeps walking), oil burned with every step, and what happens on
// arrival: keys, flasks, mirror pools, dead ends, the beacon, and a lantern that gutters out.

import { TILE } from './maze-generator.js';
import { addPenalty } from './run-clock.js';
import { emit, refreshLight, beginExit } from './game-state.js';

export const STEP_SECONDS = 0.118;
const GUTTER_PENALTY = 12;
const GUTTER_OIL = 45;
const FLASK_OIL = 35;

export function createPlayer(level) {
  return {
    x: level.start.x,
    y: level.start.y,
    fromX: level.start.x,
    fromY: level.start.y,
    progress: 1,
    facing: { x: 1, y: 0 },
    oil: 100,
    steps: 0,
    keys: { brass: false, jade: false },
    tools: { ...level.depth.tools },
    chalkLeft: 9,
    bump: 0,
    bumpDir: { x: 0, y: 0 },
    bumpCooldown: 0,
    checkpoint: { x: level.start.x, y: level.start.y },
    walkPhase: 0,
  };
}

/** Where to draw the player: eased between the last tile and the next, plus a nudge when bumping. */
export function playerDrawPosition(player) {
  const t = player.progress;
  const eased = t < 1 ? t * t * (3 - 2 * t) : 1;
  const nudge = Math.sin(Math.min(1, player.bump) * Math.PI) * 0.16;
  return {
    x: player.fromX + (player.x - player.fromX) * eased + player.bumpDir.x * nudge,
    y: player.fromY + (player.y - player.fromY) * eased + player.bumpDir.y * nudge,
  };
}

export function isMoving(player) {
  return player.progress < 1;
}

/** Advance the current step; when standing still, take the next step from a click route, a tap or a held key. */
export function updatePlayer(game, dt) {
  const player = game.player;
  player.bump = Math.max(0, player.bump - dt * 5);
  player.bumpCooldown -= dt;
  if (player.progress < 1) {
    player.walkPhase += dt / STEP_SECONDS;
    player.progress = Math.min(1, player.progress + dt / STEP_SECONDS);
    if (player.progress < 1) return;
    arrive(game);
    if (game.screen !== 'play') return;
  }
  if (game.autoRoute.length > 0) {
    if (game.tap || game.intent) {
      game.autoRoute = [];
    } else {
      const next = game.autoRoute[0];
      const nx = next % game.level.w;
      const ny = Math.floor(next / game.level.w);
      const dx = nx - player.x;
      const dy = ny - player.y;
      if (Math.abs(dx) + Math.abs(dy) !== 1 || !tryStep(game, dx, dy)) {
        game.autoRoute = [];
      } else {
        game.autoRoute.shift();
        if (game.autoRoute.length === 0 && game.pendingAction) {
          // A queued pick swing waits until the walk ends.
          const action = game.pendingAction;
          game.pendingAction = null;
          game.queuedAfterStep = action;
        }
      }
      return;
    }
  }
  if (game.queuedAfterStep && player.progress >= 1) {
    const action = game.queuedAfterStep;
    game.queuedAfterStep = null;
    action(game);
    return;
  }
  const dir = game.tap ?? game.intent;
  game.tap = null;
  if (dir) tryStep(game, dir.x, dir.y);
}

/** Try to step one tile; returns false (and bumps) when stone or a locked gate is in the way. */
export function tryStep(game, dx, dy) {
  const { level, player } = game;
  player.facing = { x: dx, y: dy };
  const tx = player.x + dx;
  const ty = player.y + dy;
  const index = ty * level.w + tx;
  const tile = level.tiles[index];
  if (tile === TILE.GATE_BRASS || tile === TILE.GATE_JADE) {
    const color = tile === TILE.GATE_BRASS ? 'brass' : 'jade';
    if (!player.keys[color]) {
      bump(game, dx, dy, 'gate-locked', { color });
      return false;
    }
    level.tiles[index] = TILE.FLOOR;
    emit(game, 'gate-open', { x: tx, y: ty, color });
  } else if (tile === TILE.WALL || tile === TILE.CRACKED) {
    bump(game, dx, dy, tile === TILE.CRACKED ? 'bump-cracked' : 'bump', {});
    return false;
  }
  player.fromX = player.x;
  player.fromY = player.y;
  player.x = tx;
  player.y = ty;
  player.progress = 0;
  player.steps += 1;
  player.oil = Math.max(0, player.oil - level.depth.oilPerStep);
  level.route.push(index);
  game.clock.running = true;
  emit(game, 'step', { x: tx, y: ty });
  refreshLight(game);
  return true;
}

function bump(game, dx, dy, type, data) {
  const player = game.player;
  if (player.bumpCooldown > 0) return;
  player.bump = 1;
  player.bumpDir = { x: dx, y: dy };
  player.bumpCooldown = 0.22;
  emit(game, type, { x: player.x + dx, y: player.y + dy, ...data });
}

/** Everything that happens when a step lands. */
function arrive(game) {
  const { level, player } = game;
  player.fromX = player.x;
  player.fromY = player.y;
  const index = player.y * level.w + player.x;
  level.visits[index] += 1;
  const item = level.items.get(index);
  if (item && !item.taken) {
    item.taken = true;
    if (item.kind === 'key') {
      player.keys[item.color] = true;
      emit(game, 'key', { x: player.x, y: player.y, color: item.color });
    } else if (item.kind === 'flask') {
      player.oil = Math.min(100, player.oil + FLASK_OIL);
      emit(game, 'flask', { x: player.x, y: player.y });
      refreshLight(game);
    }
  }
  if (level.pools.has(index)) {
    const twin = level.pools.get(index);
    const fromX = player.x;
    const fromY = player.y;
    player.x = twin % level.w;
    player.y = Math.floor(twin / level.w);
    player.fromX = player.x;
    player.fromY = player.y;
    level.visits[twin] += 1;
    game.autoRoute = [];
    emit(game, 'pool', { x: player.x, y: player.y, fromX, fromY });
    refreshLight(game);
  }
  if (level.deadEnd[index] && level.visits[index] === 1 && !item) {
    emit(game, 'dead-end', { x: player.x, y: player.y });
  }
  if (player.x === level.exit.x && player.y === level.exit.y) {
    beginExit(game);
    return;
  }
  if (player.oil <= 0) gutter(game);
}

/** The lantern goes out: you feel your way back to your last chalk mark (or the start), and lose time. */
export function gutter(game) {
  const { player } = game;
  addPenalty(game.clock, GUTTER_PENALTY);
  player.x = player.checkpoint.x;
  player.y = player.checkpoint.y;
  player.fromX = player.x;
  player.fromY = player.y;
  player.progress = 1;
  player.oil = GUTTER_OIL;
  game.autoRoute = [];
  game.fade = 1;
  emit(game, 'gutter', { penalty: GUTTER_PENALTY });
  refreshLight(game);
}
