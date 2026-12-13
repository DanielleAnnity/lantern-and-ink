// The cartographer's map, drawn on parchment: inked walls for everything your lantern has shown you,
// pencil-faint sketches for what an echo found, ink smudges where the Blot has been, your route in
// red, dead ends crossed out, and the beacon's star once you have seen it. The same drawing serves
// the side panel, the full-screen map and the cleared card.

import { TILE } from './maze-generator.js';
import { MAP_ECHOED, MAP_INKED, MAP_SMUDGED } from './visibility.js';
import { FONT, PALETTE, withAlpha } from './palette.js';
import { drawStar } from './render-sprites.js';

/** Parchment: warm paper with a darker rim and a few stains, stable for a given seed. */
export function drawParchment(ctx, rect, seed = 1) {
  const { x, y, w, h } = rect;
  ctx.save();
  const paper = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.2, x + w / 2, y + h / 2, Math.max(w, h) * 0.75);
  paper.addColorStop(0, PALETTE.parchment);
  paper.addColorStop(1, PALETTE.parchmentDark);
  ctx.fillStyle = paper;
  ctx.fillRect(x, y, w, h);
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 6; i += 1) {
    const r = Math.min(w, h) * (0.05 + rand() * 0.12);
    const sx = x + rand() * w;
    const sy = y + rand() * h;
    const stain = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    stain.addColorStop(0, 'rgba(150, 110, 60, 0.10)');
    stain.addColorStop(1, 'rgba(150, 110, 60, 0)');
    ctx.fillStyle = stain;
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  }
  ctx.strokeStyle = 'rgba(90, 60, 30, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = 'rgba(90, 60, 30, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  ctx.restore();
}

/** Where the level sits inside `rect`: tile size and offset, centred, with a margin. */
export function mapFrame(level, rect, margin = 10) {
  const cell = Math.min((rect.w - margin * 2) / level.w, (rect.h - margin * 2) / level.h);
  const ox = rect.x + (rect.w - cell * level.w) / 2;
  const oy = rect.y + (rect.h - cell * level.h) / 2;
  return { cell, ox, oy };
}

/**
 * Draw the inked map of `level` inside `rect`. Options: player {x, y}, time (for the pulse),
 * showRoute, blot {x, y} when it is in plain sight.
 */
export function drawInkMap(ctx, level, rect, options = {}) {
  const { player = null, time = 0, showRoute = true, blot = null, revealAll = false } = options;
  const { cell, ox, oy } = mapFrame(level, rect, options.margin ?? 10);
  const c = Math.ceil(cell);
  ctx.save();
  // Unexplored paper gets a faint cross-hatch; explored floor is cleaner, lighter paper.
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, cell * level.w, cell * level.h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(110, 80, 40, 0.10)';
  ctx.lineWidth = 1;
  for (let d = -level.h * cell; d < level.w * cell; d += 7) {
    ctx.beginPath();
    ctx.moveTo(ox + d, oy);
    ctx.lineTo(ox + d + level.h * cell, oy + level.h * cell);
    ctx.stroke();
  }
  ctx.restore();
  for (let y = 0; y < level.h; y += 1) {
    for (let x = 0; x < level.w; x += 1) {
      const index = y * level.w + x;
      const m = revealAll ? MAP_INKED : level.mapped[index];
      if (!m) continue;
      const px = ox + x * cell;
      const py = oy + y * cell;
      const tile = level.tiles[index];
      if (m === MAP_SMUDGED) continue;
      if (tile === TILE.WALL || tile === TILE.CRACKED) {
        ctx.fillStyle = m === MAP_ECHOED ? 'rgba(46, 33, 22, 0.32)' : PALETTE.ink;
        ctx.fillRect(px, py, c, c);
        if (tile === TILE.CRACKED && m === MAP_INKED && cell >= 5) {
          ctx.strokeStyle = PALETTE.parchment;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px + cell * 0.2, py + cell * 0.2);
          ctx.lineTo(px + cell * 0.5, py + cell * 0.6);
          ctx.lineTo(px + cell * 0.8, py + cell * 0.4);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = m === MAP_ECHOED ? 'rgba(255, 250, 235, 0.35)' : 'rgba(255, 250, 235, 0.75)';
        ctx.fillRect(px, py, c, c);
        if (tile === TILE.GATE_BRASS || tile === TILE.GATE_JADE) {
          ctx.fillStyle = tile === TILE.GATE_BRASS ? '#b07d16' : '#1f8a55';
          ctx.fillRect(px + cell * 0.15, py + cell * 0.15, cell * 0.7, cell * 0.7);
        }
      }
    }
  }
  // Smudges: round blots of spilled ink where the Blot has passed.
  for (let y = 0; y < level.h; y += 1) {
    for (let x = 0; x < level.w; x += 1) {
      if (level.mapped[y * level.w + x] !== MAP_SMUDGED) continue;
      const px = ox + (x + 0.5) * cell;
      const py = oy + (y + 0.5) * cell;
      ctx.fillStyle = 'rgba(20, 10, 34, 0.55)';
      ctx.beginPath();
      ctx.arc(px, py, cell * (0.75 + ((x * 7 + y * 3) % 5) * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (showRoute && level.route.length > 1) drawRoute(ctx, level, ox, oy, cell);
  drawMapMarks(ctx, level, ox, oy, cell, time, revealAll);
  if (blot) {
    ctx.fillStyle = PALETTE.blot;
    ctx.beginPath();
    ctx.arc(ox + (blot.x + 0.5) * cell, oy + (blot.y + 0.5) * cell, Math.max(3, cell * 0.7), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.blotEye;
    ctx.fillRect(ox + (blot.x + 0.3) * cell, oy + (blot.y + 0.35) * cell, Math.max(1, cell * 0.15), Math.max(1, cell * 0.15));
    ctx.fillRect(ox + (blot.x + 0.6) * cell, oy + (blot.y + 0.35) * cell, Math.max(1, cell * 0.15), Math.max(1, cell * 0.15));
  }
  if (player) {
    const px = ox + (player.x + 0.5) * cell;
    const py = oy + (player.y + 0.5) * cell;
    const pulse = 1 + 0.25 * Math.sin(time * 5);
    ctx.fillStyle = withAlpha(PALETTE.route, 0.25);
    ctx.beginPath();
    ctx.arc(px, py, Math.max(5, cell * 1.3) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.route;
    ctx.strokeStyle = PALETTE.parchment;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(3.5, cell * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Your walk so far, as a red dashed line, each pool jump left as a gap. */
function drawRoute(ctx, level, ox, oy, cell) {
  ctx.save();
  ctx.strokeStyle = withAlpha(PALETTE.route, 0.75);
  ctx.lineWidth = Math.max(1.2, cell * 0.28);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([Math.max(2, cell * 0.5), Math.max(2, cell * 0.45)]);
  ctx.beginPath();
  let prev = level.start.y * level.w + level.start.x;
  ctx.moveTo(ox + (level.start.x + 0.5) * cell, oy + (level.start.y + 0.5) * cell);
  for (const index of level.route) {
    const x = index % level.w;
    const y = Math.floor(index / level.w);
    const px = prev % level.w;
    const py = Math.floor(prev / level.w);
    if (Math.abs(px - x) + Math.abs(py - y) > 1) ctx.moveTo(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell);
    else ctx.lineTo(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell);
    prev = index;
  }
  ctx.stroke();
  ctx.restore();
}

function drawMapMarks(ctx, level, ox, oy, cell, time, revealAll) {
  const at = (index) => ({ x: ox + ((index % level.w) + 0.5) * cell, y: oy + (Math.floor(index / level.w) + 0.5) * cell });
  const known = (index) => revealAll || level.mapped[index] === MAP_INKED || level.mapped[index] === MAP_ECHOED;
  const r = Math.max(2.5, cell * 0.42);
  ctx.save();
  // Dead ends you have found, crossed out.
  ctx.strokeStyle = '#9b2d24';
  ctx.lineWidth = Math.max(1.2, cell * 0.16);
  for (let i = 0; i < level.deadEnd.length; i += 1) {
    if (!level.deadEnd[i] || !known(i) || level.items.has(i)) continue;
    const p = at(i);
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.7, p.y - r * 0.7);
    ctx.lineTo(p.x + r * 0.7, p.y + r * 0.7);
    ctx.moveTo(p.x + r * 0.7, p.y - r * 0.7);
    ctx.lineTo(p.x - r * 0.7, p.y + r * 0.7);
    ctx.stroke();
  }
  for (const index of level.chalk) {
    const p = at(index);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const [index] of level.pools) {
    if (!known(index)) continue;
    const p = at(index);
    ctx.fillStyle = PALETTE.pool;
    ctx.strokeStyle = PALETTE.poolDeep;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const [index, item] of level.items) {
    if (item.taken || !known(index)) continue;
    const p = at(index);
    ctx.fillStyle = item.kind === 'key' ? (item.color === 'brass' ? '#c9921d' : '#2a9a5e') : PALETTE.oil;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (item.kind === 'key') {
      ctx.moveTo(p.x, p.y - r * 1.1);
      ctx.lineTo(p.x + r, p.y);
      ctx.lineTo(p.x, p.y + r * 1.1);
      ctx.lineTo(p.x - r, p.y);
      ctx.closePath();
    } else {
      ctx.arc(p.x, p.y, r * 0.8, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }
  const start = at(level.start.y * level.w + level.start.x);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(1, cell * 0.15);
  ctx.beginPath();
  ctx.arc(start.x, start.y, r * 1.1, 0, Math.PI * 2);
  ctx.stroke();
  const exitIndex = level.exit.y * level.w + level.exit.x;
  if (known(exitIndex)) {
    const p = at(exitIndex);
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
    glow.addColorStop(0, withAlpha(PALETTE.exitDeep, 0.5 + 0.15 * Math.sin(time * 3)));
    glow.addColorStop(1, withAlpha(PALETTE.exitDeep, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.fillStyle = PALETTE.exitDeep;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r * 2 : r * 0.85;
      ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** The full-screen map: large, with a legend, while the clock keeps running. */
export function drawFullMap(ctx, game, area) {
  const { level } = game;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 12, 0.93)';
  ctx.fillRect(area.x, area.y, area.w, area.h);
  const rect = { x: area.x + 40, y: area.y + 80, w: area.w - 80, h: area.h - 150 };
  drawParchment(ctx, rect, level.seed * 31 + level.depthIndex);
  drawInkMap(ctx, level, rect, { player: game.player, time: game.time, margin: 24 });
  ctx.fillStyle = PALETTE.panelText;
  ctx.font = `bold 30px ${FONT.title}`;
  ctx.textAlign = 'left';
  ctx.fillText(`Depth ${level.depthIndex + 1}: ${level.depth.name}`, rect.x, area.y + 54);
  ctx.textAlign = 'right';
  ctx.font = `600 17px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.danger;
  ctx.fillText('The clock keeps running while you read the map  ·  M to close', rect.x + rect.w, area.y + 54);
  drawLegend(ctx, rect.x, rect.y + rect.h + 34);
  ctx.restore();
}

function drawLegend(ctx, x, y) {
  const entries = [
    ['you', PALETTE.route, 'dot'],
    ['your route', PALETTE.route, 'dash'],
    ['exit', PALETTE.exitDeep, 'star'],
    ['dead end', '#9b2d24', 'cross'],
    ['key', '#c9921d', 'diamond'],
    ['oil', PALETTE.oil, 'dot'],
    ['pool', PALETTE.pool, 'dot'],
    ['chalk', '#ffffff', 'dot'],
    ['echoed', 'rgba(46, 33, 22, 0.4)', 'square'],
  ];
  ctx.save();
  ctx.font = `600 15px ${FONT.ui}`;
  ctx.textAlign = 'left';
  let cx = x;
  for (const [label, color, shape] of entries) {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    if (shape === 'dot') {
      ctx.beginPath();
      ctx.arc(cx + 7, y - 5, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'dash') {
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, y - 5);
      ctx.lineTo(cx + 18, y - 5);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (shape === 'star') {
      drawStar(ctx, cx + 7, y - 5, 9, true, color);
    } else if (shape === 'cross') {
      ctx.beginPath();
      ctx.moveTo(cx + 1, y - 11);
      ctx.lineTo(cx + 13, y + 1);
      ctx.moveTo(cx + 13, y - 11);
      ctx.lineTo(cx + 1, y + 1);
      ctx.stroke();
    } else if (shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(cx + 7, y - 13);
      ctx.lineTo(cx + 14, y - 5);
      ctx.lineTo(cx + 7, y + 3);
      ctx.lineTo(cx, y - 5);
      ctx.fill();
    } else {
      ctx.fillRect(cx, y - 12, 14, 14);
    }
    ctx.fillStyle = PALETTE.panelText;
    ctx.fillText(label, cx + 24, y);
    cx += 24 + ctx.measureText(label).width + 26;
  }
  ctx.restore();
}
