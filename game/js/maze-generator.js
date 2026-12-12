// Carves the maze itself. The maze is a grid of tiles: cells sit on odd coordinates, the tiles
// between them are either wall or passage, and every outer tile is wall. A growing-tree carver mixes
// long winding corridors (always extend the newest cell) with bushy branching (extend a random one);
// later depths add open chambers and "braid" some dead ends into loops, so there is more than one way.

export const TILE = Object.freeze({
  WALL: 0,
  FLOOR: 1,
  CRACKED: 2,
  GATE_BRASS: 3,
  GATE_JADE: 4,
});

export const STEPS4 = Object.freeze([
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]);

export function createGrid(cols, rows) {
  const w = cols * 2 + 1;
  const h = rows * 2 + 1;
  return { cols, rows, w, h, tiles: new Uint8Array(w * h) };
}

export function isCellTile(x, y) {
  return (x & 1) === 1 && (y & 1) === 1;
}

/**
 * Carve a perfect maze (one route between any two cells). `newestBias` near 1 gives long winding
 * corridors, near 0 a bushy maze full of short dead ends.
 */
export function carveGrowingTree(grid, rng, newestBias) {
  const { cols, rows, w, tiles } = grid;
  const visited = new Uint8Array(cols * rows);
  const active = [];
  const c0 = rng.int(cols);
  const r0 = rng.int(rows);
  visited[r0 * cols + c0] = 1;
  tiles[(r0 * 2 + 1) * w + c0 * 2 + 1] = TILE.FLOOR;
  active.push([c0, r0, -1]);
  while (active.length > 0) {
    const index = rng.chance(newestBias) ? active.length - 1 : rng.int(active.length);
    const [c, r, lastDir] = active[index];
    const options = [];
    for (let d = 0; d < 4; d += 1) {
      const nc = c + STEPS4[d][0];
      const nr = r + STEPS4[d][1];
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || visited[nr * cols + nc]) continue;
      options.push(d);
      // A gentle pull toward going straight makes corridors that read as halls, not noise.
      if (d === lastDir) options.push(d);
    }
    if (options.length === 0) {
      active.splice(index, 1);
      continue;
    }
    const d = rng.pick(options);
    const [dx, dy] = STEPS4[d];
    const nc = c + dx;
    const nr = r + dy;
    visited[nr * cols + nc] = 1;
    tiles[(r * 2 + 1 + dy) * w + (c * 2 + 1 + dx)] = TILE.FLOOR;
    tiles[(nr * 2 + 1) * w + nc * 2 + 1] = TILE.FLOOR;
    active.push([nc, nr, d]);
  }
}

/** Open a few chambers (2x2 or 3x2 cells with their inner walls removed): landmarks and loops. */
export function openChambers(grid, rng, count) {
  const { cols, rows, w, tiles } = grid;
  const placed = [];
  for (let attempt = 0; attempt < count * 20 && placed.length < count; attempt += 1) {
    const cw = rng.chance(0.5) ? 3 : 2;
    const ch = 2;
    const c = 1 + rng.int(Math.max(1, cols - cw - 1));
    const r = 1 + rng.int(Math.max(1, rows - ch - 1));
    if (placed.some((p) => c < p.c + p.cw + 1 && c + cw + 1 > p.c && r < p.r + p.ch + 1 && r + ch + 1 > p.r)) continue;
    placed.push({ c, r, cw, ch });
    for (let y = r * 2 + 1; y <= (r + ch - 1) * 2 + 1; y += 1) {
      for (let x = c * 2 + 1; x <= (c + cw - 1) * 2 + 1; x += 1) tiles[y * w + x] = TILE.FLOOR;
    }
  }
  return placed.map((p) => ({ x: p.c * 2 + 1, y: p.r * 2 + 1, w: p.cw * 2 - 1, h: p.ch * 2 - 1 }));
}

/** Count open neighbours of a tile (anything but wall and cracked wall counts as open). */
export function openNeighbours(grid, x, y) {
  let open = 0;
  for (const [dx, dy] of STEPS4) {
    const t = grid.tiles[(y + dy) * grid.w + (x + dx)];
    if (t !== TILE.WALL && t !== TILE.CRACKED) open += 1;
  }
  return open;
}

/** Every cell with exactly one way in: the maze's dead ends. */
export function listDeadEnds(grid) {
  const ends = [];
  for (let y = 1; y < grid.h; y += 2) {
    for (let x = 1; x < grid.w; x += 2) {
      if (grid.tiles[y * grid.w + x] === TILE.FLOOR && openNeighbours(grid, x, y) === 1) ends.push({ x, y });
    }
  }
  return ends;
}

/**
 * Knock through some dead ends to make loops. `allow(wallIndex)` may veto an opening (the furnisher
 * uses it so no loop ever slips around a locked gate).
 */
export function braidDeadEnds(grid, rng, fraction, allow = () => true) {
  const { w, h, tiles } = grid;
  const ends = rng.shuffle(listDeadEnds(grid));
  const target = Math.round(ends.length * fraction);
  let opened = 0;
  for (const end of ends) {
    if (opened >= target) break;
    if (openNeighbours(grid, end.x, end.y) !== 1) continue;
    const choices = [];
    for (const [dx, dy] of STEPS4) {
      const wx = end.x + dx;
      const wy = end.y + dy;
      const nx = end.x + dx * 2;
      const ny = end.y + dy * 2;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      if (tiles[wy * w + wx] !== TILE.WALL) continue;
      choices.push(wy * w + wx);
    }
    rng.shuffle(choices);
    for (const wall of choices) {
      tiles[wall] = TILE.FLOOR;
      if (allow(wall)) {
        opened += 1;
        break;
      }
      tiles[wall] = TILE.WALL;
    }
  }
  return opened;
}
