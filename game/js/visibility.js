// What the lantern shows. Floors are lit when a straight line from the lantern reaches them; walls are
// lit when they border a lit floor, so you never see through stone. Everything lit is remembered
// (dimly, in the view) and inked onto your map. The lantern's reach shrinks as the oil runs down.

import { TILE } from './maze-generator.js';

export const MAP_NONE = 0;
export const MAP_INKED = 1;
export const MAP_ECHOED = 2;
export const MAP_SMUDGED = 3;

/** Lantern reach in tiles: full oil gives the depth's max, an empty lantern its min, a flare much more. */
export function lanternRadius(depth, oil, flareLeft) {
  const share = Math.max(0, Math.min(1, oil / 100));
  const base = depth.light.min + (depth.light.max - depth.light.min) * Math.pow(share, 0.75);
  return flareLeft > 0 ? Math.max(base, 9.5) : base;
}

function isOpaque(tile) {
  return tile === TILE.WALL || tile === TILE.CRACKED || tile === TILE.GATE_BRASS || tile === TILE.GATE_JADE;
}

/** Walk the line from the lantern to a tile's centre; false if stone stands in between. */
function lineOfSight(level, ox, oy, tx, ty) {
  const sx = ox + 0.5;
  const sy = oy + 0.5;
  const ex = tx + 0.5;
  const ey = ty + 0.5;
  const steps = Math.ceil(Math.hypot(ex - sx, ey - sy) * 4);
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const x = Math.floor(sx + (ex - sx) * t);
    const y = Math.floor(sy + (ey - sy) * t);
    if ((x === tx && y === ty) || (x === ox && y === oy)) continue;
    if (isOpaque(level.tiles[y * level.w + x])) return false;
  }
  return true;
}

/**
 * Recompute `level.lit` (brightness 0..1 per tile) around the player at (px, py), and ink what is
 * lit into `level.seen` and `level.mapped`. A flare burns high above the walls, so with `overWalls`
 * every hall within reach is lit, not only those in the lantern's line of sight. Returns how many
 * tiles were inked for the first time.
 */
export function updateVisibility(level, px, py, radius, overWalls = false) {
  const { w, h, tiles } = level;
  if (!level.lit) level.lit = new Float32Array(tiles.length);
  level.lit.fill(0);
  const reach = Math.ceil(radius) + 1;
  const x0 = Math.max(0, px - reach);
  const x1 = Math.min(w - 1, px + reach);
  const y0 = Math.max(0, py - reach);
  const y1 = Math.min(h - 1, py + reach);
  const brightness = (x, y) => {
    const d = Math.hypot(x - px, y - py);
    if (d > radius) return 0;
    return Math.max(0.12, 1 - Math.pow(d / radius, 2) * 0.82);
  };
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const index = y * w + x;
      if (isOpaque(tiles[index])) continue;
      const b = brightness(x, y);
      if (b > 0 && (overWalls || lineOfSight(level, px, py, x, y))) level.lit[index] = b;
    }
  }
  // Walls (and gates, and cracked stone) catch the light of any lit floor beside them.
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const index = y * w + x;
      if (!isOpaque(tiles[index])) continue;
      let best = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const lit = level.lit[ny * w + nx];
          if (lit > 0 && !isOpaque(tiles[ny * w + nx])) best = Math.max(best, lit * 0.95);
        }
      }
      if (best > 0) level.lit[index] = Math.min(best, brightness(x, y) || 0.12);
    }
  }
  let fresh = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    if (level.lit[i] <= 0) continue;
    level.seen[i] = 1;
    if (level.mapped[i] !== MAP_INKED) {
      if (level.mapped[i] === MAP_NONE && tiles[i] !== TILE.WALL) fresh += 1;
      level.mapped[i] = MAP_INKED;
    }
  }
  return fresh;
}

/**
 * An echo: sound runs through the stone, sketching every tile within `radius` onto the map (faintly,
 * as "echoed") and marking the dead ends it finds. Returns the dead ends it found.
 */
export function echoReveal(level, px, py, radius) {
  const found = [];
  for (let y = Math.max(0, py - radius); y <= Math.min(level.h - 1, py + radius); y += 1) {
    for (let x = Math.max(0, px - radius); x <= Math.min(level.w - 1, px + radius); x += 1) {
      if (Math.hypot(x - px, y - py) > radius) continue;
      const index = y * level.w + x;
      if (level.mapped[index] === MAP_NONE || level.mapped[index] === MAP_SMUDGED) level.mapped[index] = MAP_ECHOED;
      level.seen[index] = 1;
      if (level.deadEnd[index]) found.push(index);
    }
  }
  return found;
}

/** Share of the depth's open floor your map shows, 0..1. */
export function mapCoverage(level) {
  let inked = 0;
  for (let i = 0; i < level.tiles.length; i += 1) {
    if (level.tiles[i] === TILE.WALL) continue;
    const m = level.mapped[i];
    if (m === MAP_INKED || m === MAP_ECHOED) inked += 1;
  }
  return inked / level.floorCount;
}
