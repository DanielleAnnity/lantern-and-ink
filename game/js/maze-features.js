// Furnishes a carved maze into a playable depth: where you start, where the beacon (the exit) stands,
// gates and the keys that open them, cracked walls worth breaking, mirror pools, oil flasks, and the
// par route the run is counted against. Every placement is checked by search, so a depth is always
// solvable and no loop or pool ever slips around a locked gate.

import { DEPTHS, parSeconds } from './depths.js';
import { createRng, hashSeed } from './rng.js';
import { STEPS4, TILE, braidDeadEnds, carveGrowingTree, createGrid, isCellTile, listDeadEnds, openChambers } from './maze-generator.js';
import { distanceField, parSteps, traceRoute } from './pathfinding.js';

const KEY_COLORS = ['brass', 'jade'];
const GATE_TILE = { brass: TILE.GATE_BRASS, jade: TILE.GATE_JADE };

/** Build depth `depthIndex` of the run with seed `runSeed`: the same seed always gives the same maze. */
export function buildLevel(runSeed, depthIndex) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const level = tryBuildLevel(runSeed, depthIndex, attempt);
    if (level) return level;
  }
  throw new Error(`could not furnish depth ${depthIndex + 1} for seed ${runSeed}`);
}

function tryBuildLevel(runSeed, depthIndex, attempt) {
  const depth = DEPTHS[depthIndex];
  const rng = createRng(hashSeed('lantern-and-ink', runSeed, depthIndex, attempt));
  const grid = createGrid(depth.cols, depth.rows);
  carveGrowingTree(grid, rng, depth.style);
  const chambers = openChambers(grid, rng, depth.rooms);
  const level = {
    ...grid,
    depthIndex,
    depth,
    seed: runSeed,
    chambers,
    items: new Map(),
    pools: new Map(),
    gates: [],
    cracks: [],
    start: null,
    exit: null,
  };
  const open = (index) => level.tiles[index] !== TILE.WALL && level.tiles[index] !== TILE.CRACKED;

  // Start on the west edge, the beacon at the cell farthest from it.
  const startY = 1 + 2 * rng.int(depth.rows);
  level.start = { x: 1, y: startY };
  const startIndex = startY * level.w + 1;
  const fromStart = distanceField(level, startIndex, open);
  let exitIndex = startIndex;
  for (let y = 1; y < level.h; y += 2) {
    for (let x = 1; x < level.w; x += 2) {
      const index = y * level.w + x;
      if (fromStart.dist[index] > fromStart.dist[exitIndex]) exitIndex = index;
    }
  }
  level.exit = { x: exitIndex % level.w, y: Math.floor(exitIndex / level.w) };
  const route = traceRoute(fromStart, startIndex, exitIndex);
  if (!route || route.length < 8) return null;

  const used = new Set([startIndex, exitIndex]);
  if (!placeGatesAndKeys(level, rng, route, used)) return null;
  braidDeadEnds(level, rng, depth.braid, () => gatesHold(level, false));
  placeCracks(level, rng, depth.cracks);
  placePools(level, rng, depth.pools, used);
  placeFlasks(level, rng, depth.flasks, used, route);

  level.par = parSteps(level);
  if (level.par < 0) return null;
  level.parTime = parSeconds(level.par, depthIndex);
  finishLevel(level);
  return level;
}

/** Gates sit on the route at narrow points; each key hides in a dead end the player can reach first. */
function placeGatesAndKeys(level, rng, route, used) {
  const count = level.depth.keys;
  if (count === 0) return true;
  const bands = count === 1 ? [[0.45, 0.7]] : [[0.28, 0.45], [0.6, 0.8]];
  for (let k = 0; k < count; k += 1) {
    const [lo, hi] = bands[k];
    const target = Math.floor(route.length * rng.range(lo, hi));
    let placed = false;
    for (let offset = 0; offset < route.length && !placed; offset += 1) {
      for (const sign of [1, -1]) {
        const i = target + sign * offset;
        if (i <= 2 || i >= route.length - 2) continue;
        const index = route[i];
        const x = index % level.w;
        const y = Math.floor(index / level.w);
        if (isCellTile(x, y) || used.has(index)) continue;
        const color = KEY_COLORS[k];
        level.tiles[index] = GATE_TILE[color];
        const gate = { index, color, beyond: route[i + 1], routeAt: i };
        level.gates.push(gate);
        if (gatesHold(level, false)) {
          placed = true;
          used.add(index);
          break;
        }
        level.gates.pop();
        level.tiles[index] = TILE.FLOOR;
      }
    }
    if (!placed) return false;
  }
  // Keys: in the part of the maze open before their gate, as far off the route as is fair.
  const onRoute = new Set(route);
  for (let k = 0; k < level.gates.length; k += 1) {
    const gate = level.gates[k];
    const region = reachableWithGatesClosed(level, k);
    const earlier = k > 0 ? reachableWithGatesClosed(level, k - 1) : null;
    const routeDistance = distanceToRoute(level, route);
    const candidates = listDeadEnds(level)
      .map((p) => p.y * level.w + p.x)
      .filter((index) => region[index] && !used.has(index) && !onRoute.has(index) && (!earlier || !earlier[index]));
    const pool = candidates.length > 0 ? candidates : candidates.concat(listDeadEnds(level).map((p) => p.y * level.w + p.x).filter((index) => region[index] && !used.has(index) && !onRoute.has(index)));
    if (pool.length === 0) return false;
    pool.sort((a, b) => routeDistance[b] - routeDistance[a]);
    const pick = pool[Math.min(pool.length - 1, rng.int(Math.max(1, Math.ceil(pool.length * 0.4))))];
    level.items.set(pick, { kind: 'key', color: gate.color, taken: false });
    used.add(pick);
  }
  return true;
}

/** Which tiles can be reached from the start with gates k and later still closed. */
function reachableWithGatesClosed(level, k, cracksOpen = false) {
  const closed = new Set(level.gates.slice(k).map((g) => g.index));
  const field = distanceField(
    level,
    level.start.y * level.w + level.start.x,
    (index) => {
      const t = level.tiles[index];
      if (t === TILE.WALL) return false;
      if (t === TILE.CRACKED) return cracksOpen;
      return !closed.has(index);
    },
    level.pools.size > 0 ? level.pools : null,
  );
  const reach = new Uint8Array(level.tiles.length);
  for (let i = 0; i < reach.length; i += 1) reach[i] = field.dist[i] !== -1 ? 1 : 0;
  return reach;
}

/** True while no gate can be walked around: beyond each closed gate stays out of reach. */
function gatesHold(level, cracksOpen) {
  for (let k = 0; k < level.gates.length; k += 1) {
    const reach = reachableWithGatesClosed(level, k, cracksOpen);
    if (reach[level.gates[k].beyond]) return false;
    if (reach[level.exit.y * level.w + level.exit.x]) return false;
  }
  return true;
}

function distanceToRoute(level, route) {
  const dist = new Int32Array(level.tiles.length).fill(0);
  const field = multiSourceField(level, route);
  for (let i = 0; i < dist.length; i += 1) dist[i] = field[i];
  return dist;
}

function multiSourceField(level, sources) {
  const dist = new Int32Array(level.tiles.length).fill(-1);
  const queue = new Int32Array(level.tiles.length);
  let head = 0;
  let tail = 0;
  for (const s of sources) {
    dist[s] = 0;
    queue[tail++] = s;
  }
  while (head < tail) {
    const at = queue[head++];
    const x = at % level.w;
    const y = (at - x) / level.w;
    for (const [dx, dy] of STEPS4) {
      const next = (y + dy) * level.w + x + dx;
      if (level.tiles[next] === TILE.WALL || dist[next] !== -1) continue;
      dist[next] = dist[at] + 1;
      queue[tail++] = next;
    }
  }
  return dist;
}

/** Cracked walls go where breaking through saves the most walking, spread apart. */
function placeCracks(level, rng, count) {
  if (count === 0) return;
  const startIndex = level.start.y * level.w + level.start.x;
  const field = distanceField(level, startIndex, (i) => level.tiles[i] !== TILE.WALL && level.tiles[i] !== TILE.CRACKED);
  const candidates = [];
  for (let y = 1; y < level.h - 1; y += 1) {
    for (let x = 1; x < level.w - 1; x += 1) {
      const index = y * level.w + x;
      if (level.tiles[index] !== TILE.WALL || isCellTile(x, y)) continue;
      const horizontal = (x & 1) === 0 && (y & 1) === 1;
      const vertical = (x & 1) === 1 && (y & 1) === 0;
      if (!horizontal && !vertical) continue;
      const a = horizontal ? index - 1 : index - level.w;
      const b = horizontal ? index + 1 : index + level.w;
      if (field.dist[a] < 0 || field.dist[b] < 0) continue;
      const gain = Math.abs(field.dist[a] - field.dist[b]);
      if (gain < 10) continue;
      candidates.push({ index, x, y, gain: gain + rng.next() * 6 });
    }
  }
  candidates.sort((p, q) => q.gain - p.gain);
  for (const c of candidates) {
    if (level.cracks.length >= count) break;
    if (level.cracks.some((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 7)) continue;
    level.tiles[c.index] = TILE.CRACKED;
    if (gatesHold(level, true)) level.cracks.push({ index: c.index, x: c.x, y: c.y });
    else level.tiles[c.index] = TILE.WALL;
  }
}

/** Mirror pools come in twins: one early in the maze, its twin deep inside. */
function placePools(level, rng, pairs, used) {
  if (pairs === 0) return;
  const startIndex = level.start.y * level.w + level.start.x;
  const field = distanceField(level, startIndex, (i) => level.tiles[i] !== TILE.WALL && level.tiles[i] !== TILE.CRACKED);
  const exitDist = field.dist[level.exit.y * level.w + level.exit.x];
  const ends = rng.shuffle(listDeadEnds(level).map((p) => p.y * level.w + p.x).filter((i) => !used.has(i) && field.dist[i] > 0));
  for (let pair = 0; pair < pairs; pair += 1) {
    const near = ends.filter((i) => !used.has(i) && field.dist[i] < exitDist * 0.45 && field.dist[i] > 4);
    const far = ends.filter((i) => !used.has(i) && field.dist[i] > exitDist * 0.55);
    let done = false;
    for (const a of near) {
      for (const b of far) {
        level.pools.set(a, b);
        level.pools.set(b, a);
        if (gatesHold(level, true)) {
          used.add(a);
          used.add(b);
          done = true;
          break;
        }
        level.pools.delete(a);
        level.pools.delete(b);
      }
      if (done) break;
    }
  }
}

/** Oil flasks wait in dead ends off the route: a detour that might pay for itself. */
function placeFlasks(level, rng, count, used, route) {
  const onRoute = new Set(route);
  const ends = rng.shuffle(listDeadEnds(level).map((p) => p.y * level.w + p.x).filter((i) => !used.has(i) && !onRoute.has(i)));
  for (const index of ends.slice(0, count)) {
    level.items.set(index, { kind: 'flask', taken: false });
    used.add(index);
  }
}

/** The per-run state every depth carries: what you have seen, what your map shows, where you walked. */
function finishLevel(level) {
  const n = level.tiles.length;
  level.seen = new Uint8Array(n);
  level.mapped = new Uint8Array(n);
  level.visits = new Uint16Array(n);
  level.deadEnd = new Uint8Array(n);
  level.chalk = [];
  level.route = [];
  const startIndex = level.start.y * level.w + level.start.x;
  const exitIndex = level.exit.y * level.w + level.exit.x;
  for (const p of listDeadEnds(level)) {
    const index = p.y * level.w + p.x;
    if (index !== startIndex && index !== exitIndex && !level.pools.has(index)) level.deadEnd[index] = 1;
  }
  let floors = 0;
  for (let i = 0; i < n; i += 1) if (level.tiles[i] !== TILE.WALL) floors += 1;
  level.floorCount = floors;
}
