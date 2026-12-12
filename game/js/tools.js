// The four tools that change a route: the pick breaks cracked stone, the flare floods the halls with
// light and drives the Blot back, the echo sketches the halls around you onto your map, and chalk
// marks a tile you can fall back to when the lantern gutters.

import { TILE } from './maze-generator.js';
import { walkRoute } from './pathfinding.js';
import { echoReveal } from './visibility.js';
import { emit, refreshLight } from './game-state.js';

export const TOOL_ORDER = Object.freeze(['pick', 'flare', 'echo', 'chalk']);

export const TOOL_INFO = Object.freeze({
  pick: { key: 'Q', name: 'Pick', hint: 'Break a cracked wall you face' },
  flare: { key: 'F', name: 'Flare', hint: 'Light the halls, scare the Blot' },
  echo: { key: 'E', name: 'Echo', hint: 'Sketch nearby halls on the map' },
  chalk: { key: 'C', name: 'Chalk', hint: 'Mark a fallback point' },
});

export const FLARE_SECONDS = 6;
export const ECHO_RADIUS = 9;

/** Swing at the tile in front of you (or at `target`, a cracked wall next to you). */
export function swingPick(game, target = null) {
  const { level, player } = game;
  const index = target ?? (player.y + player.facing.y) * level.w + (player.x + player.facing.x);
  if (player.tools.pick <= 0) {
    emit(game, 'tool-empty', { tool: 'pick' });
    return false;
  }
  if (level.tiles[index] !== TILE.CRACKED) {
    emit(game, 'pick-miss', { x: index % level.w, y: Math.floor(index / level.w) });
    return false;
  }
  const x = index % level.w;
  const y = Math.floor(index / level.w);
  player.facing = { x: Math.sign(x - player.x), y: Math.sign(y - player.y) };
  level.tiles[index] = TILE.FLOOR;
  player.tools.pick -= 1;
  emit(game, 'pick-break', { x, y });
  refreshLight(game);
  return true;
}

/**
 * Click a cracked wall: swing at once when it is beside you, otherwise walk (over tiles you have
 * seen) to the nearest floor beside it and swing there.
 */
export function pickAt(game, index) {
  const { level, player } = game;
  const x = index % level.w;
  const y = Math.floor(index / level.w);
  if (Math.abs(x - player.x) + Math.abs(y - player.y) === 1) return swingPick(game, index);
  let best = null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const stand = (y + dy) * level.w + (x + dx);
    if (level.tiles[stand] !== TILE.FLOOR || !level.seen[stand]) continue;
    const route = walkRoute(level, player.y * level.w + player.x, stand, (i) => level.tiles[i] === TILE.FLOOR);
    if (route && (!best || route.length < best.length)) best = route;
  }
  if (!best) return false;
  game.autoRoute = best;
  game.pendingAction = (g) => swingPick(g, index);
  return true;
}

export function lightFlare(game) {
  const { player } = game;
  if (player.tools.flare <= 0) {
    emit(game, 'tool-empty', { tool: 'flare' });
    return false;
  }
  player.tools.flare -= 1;
  game.flare = FLARE_SECONDS;
  emit(game, 'flare', { x: player.x, y: player.y });
  refreshLight(game);
  return true;
}

export function sendEcho(game) {
  const { level, player } = game;
  if (player.tools.echo <= 0) {
    emit(game, 'tool-empty', { tool: 'echo' });
    return false;
  }
  player.tools.echo -= 1;
  const found = echoReveal(level, player.x, player.y, ECHO_RADIUS);
  game.echo = { x: player.x, y: player.y, age: 0, found };
  emit(game, 'echo', { x: player.x, y: player.y, deadEnds: found.length });
  return true;
}

export function dropChalk(game) {
  const { level, player } = game;
  const index = player.y * level.w + player.x;
  if (level.chalk.includes(index)) {
    emit(game, 'chalk-dup', {});
    return false;
  }
  if (player.chalkLeft <= 0) {
    emit(game, 'tool-empty', { tool: 'chalk' });
    return false;
  }
  player.chalkLeft -= 1;
  level.chalk.push(index);
  player.checkpoint = { x: player.x, y: player.y };
  emit(game, 'chalk', { x: player.x, y: player.y });
  return true;
}

/** Use a tool by name (keys Q, F, E, C or a click on its slot). */
export function useTool(game, name) {
  if (name === 'pick') return swingPick(game);
  if (name === 'flare') return lightFlare(game);
  if (name === 'echo') return sendEcho(game);
  if (name === 'chalk') return dropChalk(game);
  return false;
}
