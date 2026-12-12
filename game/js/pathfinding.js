// Breadth-first search over the tile grid: distances for placing things fairly, the par route a
// run is counted against, click-to-walk routes over the part of the maze you have already seen, and
// the Blot's chase.

import { STEPS4, TILE } from './maze-generator.js';

/**
 * Distances from `from` (a tile index) to every tile `canEnter` allows. `teleports` maps a pool tile
 * to its twin: stepping onto one lands you on the other at no extra cost.
 */
export function distanceField(level, from, canEnter, teleports = null) {
  const { w, tiles } = level;
  const dist = new Int32Array(tiles.length).fill(-1);
  const prev = new Int32Array(tiles.length).fill(-1);
  const queue = new Int32Array(tiles.length);
  let head = 0;
  let tail = 0;
  dist[from] = 0;
  queue[tail++] = from;
  while (head < tail) {
    const at = queue[head++];
    const x = at % w;
    const y = (at - x) / w;
    for (const [dx, dy] of STEPS4) {
      const next = (y + dy) * w + (x + dx);
      if (!canEnter(next)) continue;
      const landing = teleports && teleports.has(next) ? teleports.get(next) : next;
      if (dist[landing] !== -1) continue;
      dist[landing] = dist[at] + 1;
      prev[landing] = at;
      queue[tail++] = landing;
    }
  }
  return { dist, prev };
}

/** The tiles from `from` to `to` (both included) through a field's `prev` links, or null. */
export function traceRoute(field, from, to) {
  if (field.dist[to] === -1) return null;
  const route = [to];
  let at = to;
  while (at !== from) {
    at = field.prev[at];
    if (at === -1) return null;
    route.push(at);
  }
  return route.reverse();
}

export function isOpenTile(tile) {
  return tile === TILE.FLOOR;
}

/**
 * The fewest steps from the start to the exit when every key must be fetched before its gate opens:
 * a search over (tile, keys held). This is the depth's par, the count a run is measured against.
 */
export function parSteps(level) {
  const { w, tiles, start, exit } = level;
  const keyBits = new Map();
  for (const [index, item] of level.items) {
    if (item.kind === 'key') keyBits.set(index, item.color === 'brass' ? 1 : 2);
  }
  const gateBit = (tile) => (tile === TILE.GATE_BRASS ? 1 : tile === TILE.GATE_JADE ? 2 : 0);
  const size = tiles.length * 4;
  const dist = new Int32Array(size).fill(-1);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  const startIndex = start.y * w + start.x;
  const exitIndex = exit.y * w + exit.x;
  dist[startIndex * 4] = 0;
  queue[tail++] = startIndex * 4;
  while (head < tail) {
    const state = queue[head++];
    const at = state >> 2;
    const held = state & 3;
    if (at === exitIndex) return dist[state];
    const x = at % w;
    const y = (at - x) / w;
    for (const [dx, dy] of STEPS4) {
      let next = (y + dy) * w + (x + dx);
      const tile = tiles[next];
      if (tile === TILE.WALL || tile === TILE.CRACKED) continue;
      const need = gateBit(tile);
      if (need && !(held & need)) continue;
      if (level.pools.has(next)) next = level.pools.get(next);
      const nextHeld = held | (keyBits.get(next) ?? 0);
      const nextState = next * 4 + nextHeld;
      if (dist[nextState] !== -1) continue;
      dist[nextState] = dist[state] + 1;
      queue[tail++] = nextState;
    }
  }
  return -1;
}

/**
 * A walking route to `to` over tiles the player has seen and may enter, avoiding pools (which would
 * fold the route) unless a pool is the destination. Used by click-to-walk.
 */
export function walkRoute(level, from, to, canPass) {
  const avoidPools = (index) => index === to || !level.pools.has(index);
  const field = distanceField(level, from, (index) => level.seen[index] === 1 && canPass(index) && avoidPools(index));
  const route = traceRoute(field, from, to);
  return route ? route.slice(1) : null;
}
