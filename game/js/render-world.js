// Draws the maze view: flagstone corridors and raised stone walls, lit by the lantern (only what it
// can reach), remembered tiles dim and cold, dead ends tinged violet so you feel them coming, the
// beacon's teal column rising over the walls, then items, the Blot, the player, sparks, the echo's
// ring, and the compass arrow when the beacon is off-screen.

import { TILE } from './maze-generator.js';
import { PALETTE, FONT, withAlpha } from './palette.js';
import { TILE_PX, VIEW } from './layout.js';
import { playerDrawPosition } from './player.js';
import { blotDrawPosition } from './blot.js';
import { drawParticles } from './particles.js';
import { drawBeacon, drawBeaconBeam, drawBlot, drawChalkMark, drawFlask, drawGate, drawKey, drawPlayer, drawPool } from './render-sprites.js';
import { walkRoute } from './pathfinding.js';
import { MAP_SMUDGED } from './visibility.js';

const MEMORY_SHADE = 0.74;

/** Hash of a tile position, for stable per-tile variation (flagstone tone, cracks, specks). */
function tileHash(x, y) {
  let h = Math.imul(x * 374761393 + y * 668265263, 1274126177);
  h ^= h >>> 13;
  return ((h >>> 0) % 1000) / 1000;
}

/** Ease the camera toward the player, keeping a small maze centred in the view. */
export function updateCamera(game, dt) {
  const { level, camera } = game;
  const pos = playerDrawPosition(game.player);
  const cols = VIEW.w / TILE_PX;
  const rows = VIEW.h / TILE_PX;
  const clampAxis = (target, size, span) => (size <= span ? size / 2 : Math.max(span / 2, Math.min(size - span / 2, target)));
  const tx = clampAxis(pos.x + 0.5, level.w, cols);
  const ty = clampAxis(pos.y + 0.5, level.h, rows);
  if (!camera.ready) {
    camera.x = tx;
    camera.y = ty;
    camera.ready = true;
  } else {
    const k = 1 - Math.exp(-dt * 9);
    camera.x += (tx - camera.x) * k;
    camera.y += (ty - camera.y) * k;
  }
}

/** Screen pixel of tile coordinate (x, y) under the current camera. */
export function makeProjector(game) {
  const shakeX = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 8 : 0;
  const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 8 : 0;
  const ox = VIEW.x + VIEW.w / 2 - game.camera.x * TILE_PX + shakeX;
  const oy = VIEW.y + VIEW.h / 2 - game.camera.y * TILE_PX + shakeY;
  return {
    ox,
    oy,
    toScreen: (x, y) => ({ x: ox + x * TILE_PX, y: oy + y * TILE_PX }),
    toTile: (sx, sy) => ({ x: Math.floor((sx - ox) / TILE_PX), y: Math.floor((sy - oy) / TILE_PX) }),
  };
}

export function drawWorld(ctx, game, particles) {
  const { level } = game;
  const s = TILE_PX;
  const proj = makeProjector(game);
  ctx.save();
  ctx.beginPath();
  ctx.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.clip();
  ctx.fillStyle = PALETTE.void;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  const x0 = Math.max(0, Math.floor((VIEW.x - proj.ox) / s) - 1);
  const y0 = Math.max(0, Math.floor((VIEW.y - proj.oy) / s) - 1);
  const x1 = Math.min(level.w - 1, Math.ceil((VIEW.x + VIEW.w - proj.ox) / s) + 1);
  const y1 = Math.min(level.h - 1, Math.ceil((VIEW.y + VIEW.h - proj.oy) / s) + 1);

  // Floors first, then walls on top so their raised faces overlap the corridor edge.
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const index = y * level.w + x;
      const tile = level.tiles[index];
      if (tile === TILE.WALL || tile === TILE.CRACKED) continue;
      if (!level.seen[index]) continue;
      drawFloor(ctx, game, x, y, proj.ox + x * s, proj.oy + y * s, s, index);
    }
  }
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const index = y * level.w + x;
      const tile = level.tiles[index];
      if (tile !== TILE.WALL && tile !== TILE.CRACKED) continue;
      if (!level.seen[index]) continue;
      drawWall(ctx, level, x, y, proj.ox + x * s, proj.oy + y * s, s, tile === TILE.CRACKED);
    }
  }
  drawObjects(ctx, game, proj, x0, y0, x1, y1);
  drawShading(ctx, level, proj, x0, y0, x1, y1);
  drawSmudges(ctx, game, proj, x0, y0, x1, y1);
  drawLanternGlow(ctx, game, proj);
  drawBeaconColumn(ctx, game, proj);
  drawEcho(ctx, game, proj);
  drawActors(ctx, game, proj);
  drawParticles(ctx, particles, proj.toScreen, s);
  drawHoverRoute(ctx, game, proj);
  drawVignette(ctx, game);
  drawExitLabel(ctx, game, proj);
  drawCompass(ctx, game, proj);
  drawToasts(ctx, game);
  if (game.fade > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, game.fade)})`;
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  }
  ctx.restore();
}

function drawFloor(ctx, game, x, y, px, py, s, index) {
  const level = game.level;
  const h = tileHash(x, y);
  const tile = level.tiles[index];
  ctx.fillStyle = h < 0.5 ? PALETTE.floor : PALETTE.floorAlt;
  ctx.fillRect(px, py, s, s);
  // Flagstone joints and a few specks of grit.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(px, py, s, 1.5);
  ctx.fillRect(px, py, 1.5, s);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fillRect(px + 1.5, py + 1.5, s - 3, 1.5);
  ctx.fillStyle = PALETTE.floorSpeck;
  ctx.fillRect(px + s * (0.2 + h * 0.5), py + s * (0.3 + ((h * 7) % 1) * 0.4), 2, 2);
  // Your own footsteps: a warm wear on every tile you have walked.
  if (level.visits[index] > 0) {
    ctx.fillStyle = withAlpha('#ffc07a', Math.min(0.14, 0.05 + level.visits[index] * 0.03));
    ctx.fillRect(px + 3, py + 3, s - 6, s - 6);
  }
  if (level.deadEnd[index] && !level.items.has(index)) {
    ctx.fillStyle = PALETTE.deadEnd;
    ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = 'rgba(190, 140, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + s * 0.3, py + s * 0.3);
    ctx.lineTo(px + s * 0.7, py + s * 0.7);
    ctx.moveTo(px + s * 0.7, py + s * 0.3);
    ctx.lineTo(px + s * 0.3, py + s * 0.7);
    ctx.stroke();
  }
  if (tile === TILE.GATE_BRASS || tile === TILE.GATE_JADE) {
    const horizontal = level.tiles[index - 1] !== TILE.WALL && level.tiles[index + 1] !== TILE.WALL;
    drawGate(ctx, px, py, s, tile === TILE.GATE_BRASS ? 'brass' : 'jade', horizontal);
  }
}

function drawWall(ctx, level, x, y, px, py, s, cracked) {
  const below = y + 1 < level.h ? level.tiles[(y + 1) * level.w + x] : TILE.WALL;
  const above = y > 0 ? level.tiles[(y - 1) * level.w + x] : TILE.WALL;
  const left = x > 0 ? level.tiles[y * level.w + x - 1] : TILE.WALL;
  const right = x + 1 < level.w ? level.tiles[y * level.w + x + 1] : TILE.WALL;
  const solid = (t) => t === TILE.WALL || t === TILE.CRACKED;
  const face = solid(below) ? 0 : s * 0.34;
  const lift = s * 0.3;
  // The top of the wall is raised: drawn shifted up, so walls stand above the floor.
  const top = py - (solid(above) ? 0 : lift * 0.0);
  ctx.fillStyle = cracked ? PALETTE.crackedTop : PALETTE.wallTop;
  ctx.fillRect(px, top - lift, s, s);
  if (face > 0) {
    const grad = ctx.createLinearGradient(0, py + s - lift, 0, py + s);
    grad.addColorStop(0, cracked ? '#4a3f3a' : PALETTE.wallFace);
    grad.addColorStop(1, cracked ? '#2c2522' : PALETTE.wallFaceDark);
    ctx.fillStyle = grad;
    ctx.fillRect(px, py + s - lift, s, lift);
    // Brick courses on the face.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(px, py + s - lift * 0.5, s, 1);
    const offset = (x & 1) * s * 0.5;
    ctx.fillRect(px + ((s * 0.5 + offset) % s), py + s - lift, 1, lift * 0.5);
    ctx.fillRect(px + offset, py + s - lift * 0.5, 1, lift * 0.5);
  }
  // Rim light on the top edges that face open floor.
  ctx.fillStyle = cracked ? '#9b8b7e' : PALETTE.wallEdge;
  if (!solid(above)) ctx.fillRect(px, top - lift, s, 2.5);
  if (!solid(left)) ctx.fillRect(px, top - lift, 2, s - (face > 0 ? 0 : 0));
  if (!solid(right)) ctx.fillRect(px + s - 2, top - lift, 2, s);
  // Stone texture.
  const h = tileHash(x, y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(px + s * (0.15 + h * 0.4), top - lift + s * (0.2 + h * 0.3), s * 0.3, 2);
  if (cracked) {
    ctx.strokeStyle = PALETTE.crack;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px + s * 0.18, top - lift + s * 0.12);
    ctx.lineTo(px + s * 0.42, top - lift + s * 0.4);
    ctx.lineTo(px + s * 0.34, top - lift + s * 0.6);
    ctx.lineTo(px + s * 0.62, top - lift + s * 0.88);
    ctx.moveTo(px + s * 0.42, top - lift + s * 0.4);
    ctx.lineTo(px + s * 0.78, top - lift + s * 0.3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 190, 120, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + s * 0.2, top - lift + s * 0.16);
    ctx.lineTo(px + s * 0.44, top - lift + s * 0.44);
    ctx.stroke();
  }
}

function drawObjects(ctx, game, proj, x0, y0, x1, y1) {
  const { level, time } = game;
  const s = TILE_PX;
  for (const index of level.chalk) {
    const x = index % level.w;
    const y = Math.floor(index / level.w);
    if (x < x0 || x > x1 || y < y0 || y > y1 || !level.seen[index]) continue;
    const p = proj.toScreen(x + 0.5, y + 0.5);
    drawChalkMark(ctx, p.x, p.y, s);
  }
  for (const [index, twin] of level.pools) {
    if (!level.seen[index]) continue;
    const p = proj.toScreen((index % level.w) + 0.5, Math.floor(index / level.w) + 0.5);
    drawPool(ctx, p.x, p.y, s, time + (index % 7) * 0.3, level.lit[index] > 0 ? 1 : 0.6);
    void twin;
  }
  for (const [index, item] of level.items) {
    if (item.taken || !level.seen[index]) continue;
    const p = proj.toScreen((index % level.w) + 0.5, Math.floor(index / level.w) + 0.5);
    if (item.kind === 'key') drawKey(ctx, p.x, p.y, s, item.color, time);
    else if (item.kind === 'flask') drawFlask(ctx, p.x, p.y, s, time + index);
  }
  const exitIndex = level.exit.y * level.w + level.exit.x;
  if (level.seen[exitIndex]) {
    const p = proj.toScreen(level.exit.x + 0.5, level.exit.y + 0.5);
    drawBeacon(ctx, p.x, p.y, s, time);
  }
}

/** Where the Blot has passed, the halls you knew are lost under spilled ink until you see them again. */
function drawSmudges(ctx, game, proj, x0, y0, x1, y1) {
  const { level, time } = game;
  const s = TILE_PX;
  const spots = [];
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const index = y * level.w + x;
      if (level.mapped[index] === MAP_SMUDGED && !level.seen[index]) spots.push({ x, y, h: tileHash(x, y) });
    }
  }
  if (spots.length === 0) return;
  // Every smudged tile adds a wobbling lobe to one path, so neighbouring lobes run together into a
  // single spill of ink (one fill, so overlaps never darken twice).
  const spill = (grow) => {
    ctx.beginPath();
    for (const { x, y, h } of spots) {
      const cx = proj.ox + (x + 0.5) * s;
      const cy = proj.oy + (y + 0.5) * s;
      const r = s * (0.64 + h * 0.14) + grow;
      for (let k = 0; k <= 12; k += 1) {
        const a = (k / 12) * Math.PI * 2;
        const wobble = 1 + 0.13 * Math.sin(a * 3 + h * 20) + 0.05 * Math.sin(a * 5 + time * 1.4 + h * 7);
        const px = cx + Math.cos(a) * r * wobble;
        const py = cy + Math.sin(a) * r * wobble;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  };
  ctx.save();
  spill(s * 0.16);
  ctx.fillStyle = 'rgba(110, 36, 130, 0.30)';
  ctx.fill();
  spill(0);
  ctx.fillStyle = '#0c0614';
  ctx.fill();
  // A wet sheen on some of the ink, and a drip running down from the lowest lobes.
  for (const { x, y, h } of spots) {
    const cx = proj.ox + (x + 0.5) * s;
    const cy = proj.oy + (y + 0.5) * s;
    if (h < 0.45) {
      ctx.fillStyle = `rgba(210, 170, 255, ${0.13 + 0.05 * Math.sin(time * 1.7 + h * 11)})`;
      ctx.beginPath();
      ctx.ellipse(cx - s * 0.16, cy - s * 0.2, s * 0.17, s * 0.06, -0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    if (h > 0.8 && level.mapped[(y + 1) * level.w + x] !== MAP_SMUDGED) {
      ctx.fillStyle = '#0c0614';
      ctx.beginPath();
      ctx.ellipse(cx + s * (h - 0.9), cy + s * 0.7, s * 0.07, s * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Darken by distance from the lantern; remembered tiles sit in a cold half-light. */
function drawShading(ctx, level, proj, x0, y0, x1, y1) {
  const s = TILE_PX;
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const index = y * level.w + x;
      if (!level.seen[index]) continue;
      const lit = level.lit[index];
      const solid = (t) => t === TILE.WALL || t === TILE.CRACKED;
      const wall = solid(level.tiles[index]);
      const belowSolid = y + 1 >= level.h || solid(level.tiles[index + level.w]);
      // Each tile shades exactly the area it was drawn in: a raised wall top covers the bottom of
      // the tile above it, so neither strip is darkened twice.
      const px = proj.ox + x * s;
      const py = proj.oy + y * s - (wall ? s * 0.3 : 0);
      const height = wall ? (belowSolid ? s : s * 1.3) : belowSolid ? s * 0.7 : s;
      if (lit > 0) {
        const dark = 1 - lit;
        if (dark > 0.02) {
          ctx.fillStyle = `rgba(5, 7, 14, ${dark * 0.88})`;
          ctx.fillRect(px, py, s, height);
        }
      } else {
        ctx.fillStyle = `rgba(8, 12, 26, ${MEMORY_SHADE})`;
        ctx.fillRect(px, py, s, height);
      }
    }
  }
}

function drawLanternGlow(ctx, game, proj) {
  const { level } = game;
  const s = TILE_PX;
  const pos = playerDrawPosition(game.player);
  const p = proj.toScreen(pos.x + 0.5, pos.y + 0.5);
  const flicker = 1 + Math.sin(game.time * 13) * 0.025 + Math.sin(game.time * 5.1) * 0.02;
  const r = game.lightRadius * s * flicker;
  ctx.save();
  // The light falls only where the lantern reaches: clip to the lit tiles (in the same shapes the
  // shading uses, raised wall tops included), so it stops at stone and never hazes the dark.
  const solid = (t) => t === TILE.WALL || t === TILE.CRACKED;
  const reach = Math.ceil(game.lightRadius) + 1;
  ctx.beginPath();
  for (let y = Math.max(0, game.player.y - reach); y <= Math.min(level.h - 1, game.player.y + reach); y += 1) {
    for (let x = Math.max(0, game.player.x - reach); x <= Math.min(level.w - 1, game.player.x + reach); x += 1) {
      const index = y * level.w + x;
      if (!(level.lit[index] > 0)) continue;
      const wall = solid(level.tiles[index]);
      const belowSolid = y + 1 >= level.h || solid(level.tiles[index + level.w]);
      const top = proj.oy + y * s - (wall ? s * 0.3 : 0);
      const height = wall ? (belowSolid ? s : s * 1.3) : belowSolid ? s * 0.7 : s;
      ctx.rect(proj.ox + x * s, top, s, height);
    }
  }
  ctx.clip();
  // First the stone takes the lantern's colour (overlay keeps its texture, warms and lifts it)...
  ctx.globalCompositeOperation = 'overlay';
  const tint = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  tint.addColorStop(0, withAlpha(PALETTE.lantern, 0.8));
  tint.addColorStop(0.6, withAlpha(PALETTE.lantern, 0.45));
  tint.addColorStop(1, withAlpha(PALETTE.lantern, 0.1));
  ctx.fillStyle = tint;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  // ...then the light itself, brightest at the flame.
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  const strength = game.flare > 0 ? 0.34 : 0.3;
  warm.addColorStop(0, withAlpha(PALETTE.lanternCore, strength));
  warm.addColorStop(0.2, withAlpha(PALETTE.lantern, strength * 0.7));
  warm.addColorStop(0.6, withAlpha(PALETTE.lantern, strength * 0.25));
  warm.addColorStop(1, withAlpha(PALETTE.lantern, 0));
  ctx.fillStyle = warm;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  ctx.restore();
  // The flame's own halo is not stopped by anything.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 1.4);
  halo.addColorStop(0, withAlpha(PALETTE.lanternCore, 0.32));
  halo.addColorStop(1, withAlpha(PALETTE.lantern, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(p.x - s * 1.4, p.y - s * 1.4, s * 2.8, s * 2.8);
  ctx.restore();
}

function drawBeaconColumn(ctx, game, proj) {
  const { level } = game;
  const exitIndex = level.exit.y * level.w + level.exit.x;
  const p = proj.toScreen(level.exit.x + 0.5, level.exit.y + 0.5);
  if (p.x < VIEW.x - 200 || p.x > VIEW.x + VIEW.w + 200 || p.y < VIEW.y - 100 || p.y > VIEW.y + VIEW.h + 400) return;
  const rising = game.screen === 'exiting' ? 1 + Math.min(2, game.screenTime * 2) : 1;
  const strength = (level.seen[exitIndex] ? 1 : 0.55) * rising;
  drawBeaconBeam(ctx, p.x, p.y, TILE_PX, game.time, strength);
  if (game.screen === 'exiting') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = withAlpha(PALETTE.exit, Math.min(0.5, game.screenTime * 0.45));
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
    ctx.restore();
  }
}

/** Once you have seen the beacon, a tag over it says plainly what it is: the way out. */
function drawExitLabel(ctx, game, proj) {
  const { level } = game;
  if (!level.seen[level.exit.y * level.w + level.exit.x] || game.screen === 'exiting') return;
  const p = proj.toScreen(level.exit.x + 0.5, level.exit.y + 0.5);
  if (p.x < VIEW.x + 30 || p.x > VIEW.x + VIEW.w - 30 || p.y < VIEW.y + 60 || p.y > VIEW.y + VIEW.h) return;
  const bob = Math.sin(game.time * 3) * 2;
  const y = p.y - TILE_PX * 1.05 + bob;
  ctx.save();
  ctx.font = `800 14px ${FONT.ui}`;
  ctx.textAlign = 'center';
  const w = ctx.measureText('EXIT').width + 22;
  ctx.fillStyle = 'rgba(4, 24, 26, 0.88)';
  roundRect(ctx, p.x - w / 2, y - 13, w, 24, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.moveTo(p.x - 5, y + 11);
  ctx.lineTo(p.x + 5, y + 11);
  ctx.lineTo(p.x, y + 17);
  ctx.closePath();
  ctx.fill();
  ctx.fillText('EXIT', p.x, y + 4);
  ctx.restore();
}

function drawEcho(ctx, game, proj) {
  const echo = game.echo;
  if (!echo) return;
  const p = proj.toScreen(echo.x + 0.5, echo.y + 0.5);
  ctx.save();
  for (let i = 0; i < 3; i += 1) {
    const t = echo.age * 1.4 - i * 0.25;
    if (t < 0 || t > 1) continue;
    ctx.strokeStyle = `rgba(150, 215, 255, ${0.7 * (1 - t)})`;
    ctx.lineWidth = 3 - i;
    ctx.beginPath();
    ctx.arc(p.x, p.y, t * 9 * TILE_PX, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The dead ends the echo found pulse for a while.
  const fade = Math.max(0, 1 - echo.age / 4);
  for (const index of echo.found) {
    const q = proj.toScreen((index % game.level.w) + 0.5, Math.floor(index / game.level.w) + 0.5);
    ctx.strokeStyle = `rgba(200, 150, 255, ${fade})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(q.x, q.y, TILE_PX * (0.3 + 0.1 * Math.sin(game.time * 8)), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawActors(ctx, game, proj) {
  const { player, blot, level } = game;
  const pos = playerDrawPosition(player);
  if (blot && blot.awake) {
    const b = blotDrawPosition(blot);
    const tileIndex = Math.round(b.y) * level.w + Math.round(b.x);
    const lit = level.lit[tileIndex] > 0;
    const distance = Math.hypot(b.x - pos.x, b.y - pos.y);
    const p = proj.toScreen(b.x + 0.5, b.y + 0.5);
    if (lit) drawBlot(ctx, p.x, p.y, TILE_PX * 1.25, game.time, pos.x - b.x, pos.y - b.y, 1, blot.stun > 0);
    else if (distance < 9) drawBlotEyes(ctx, p.x, p.y, game.time, Math.max(0.25, 1 - distance / 9));
  }
  const p = proj.toScreen(pos.x + 0.5, pos.y + 0.5);
  drawPlayer(ctx, p.x, p.y, TILE_PX, player.facing, player.walkPhase, game.time);
}

/** In the dark you see only its eyes. */
function drawBlotEyes(ctx, x, y, time, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha * (0.7 + 0.3 * Math.sin(time * 2));
  ctx.fillStyle = PALETTE.blotEye;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * 5, y - 2, 2.5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Hovering a tile you have seen shows the route a click would walk. */
function drawHoverRoute(ctx, game, proj) {
  if (game.screen !== 'play' || game.hoverTile < 0) return;
  const { level, player } = game;
  const target = game.hoverTile;
  const tile = level.tiles[target];
  if (!level.seen[target]) return;
  const tx = target % level.w;
  const ty = Math.floor(target / level.w);
  const p = proj.toScreen(tx, ty);
  ctx.save();
  if (tile === TILE.CRACKED) {
    ctx.strokeStyle = PALETTE.panelAccent;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x + 2, p.y - TILE_PX * 0.3 + 2, TILE_PX - 4, TILE_PX - 4);
    ctx.restore();
    return;
  }
  if (tile !== TILE.FLOOR) {
    ctx.restore();
    return;
  }
  if (!game.hoverRoute || game.hoverRouteFor !== `${target}:${player.x},${player.y}`) {
    game.hoverRoute = walkRoute(level, player.y * level.w + player.x, target, (i) => level.tiles[i] === TILE.FLOOR);
    game.hoverRouteFor = `${target}:${player.x},${player.y}`;
  }
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x + 3, p.y + 3, TILE_PX - 6, TILE_PX - 6);
  if (game.hoverRoute) {
    ctx.fillStyle = 'rgba(255, 220, 160, 0.55)';
    for (const index of game.hoverRoute) {
      const q = proj.toScreen((index % level.w) + 0.5, Math.floor(index / level.w) + 0.5);
      ctx.beginPath();
      ctx.arc(q.x, q.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawVignette(ctx, game) {
  const g = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.35, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.8);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, game.player.oil < 20 ? 'rgba(40, 0, 0, 0.55)' : 'rgba(0, 0, 0, 0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
}

/** When the beacon is off-screen, a teal arrow on the view's edge points the way as the crow flies. */
function drawCompass(ctx, game, proj) {
  const { level } = game;
  const p = proj.toScreen(level.exit.x + 0.5, level.exit.y + 0.5);
  const margin = 34;
  if (p.x > VIEW.x + margin && p.x < VIEW.x + VIEW.w - margin && p.y > VIEW.y + margin && p.y < VIEW.y + VIEW.h - margin) return;
  const cx = VIEW.x + VIEW.w / 2;
  const cy = VIEW.y + VIEW.h / 2;
  const angle = Math.atan2(p.y - cy, p.x - cx);
  const scale = Math.min((VIEW.w / 2 - margin) / Math.abs(Math.cos(angle) || 1e-6), (VIEW.h / 2 - margin) / Math.abs(Math.sin(angle) || 1e-6));
  const ax = cx + Math.cos(angle) * scale;
  const ay = cy + Math.sin(angle) * scale;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  const pulse = 0.75 + 0.25 * Math.sin(game.time * 4);
  ctx.fillStyle = withAlpha(PALETTE.exit, 0.25 * pulse);
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const dist = Math.round(Math.hypot(level.exit.x - game.player.x, level.exit.y - game.player.y));
  ctx.save();
  ctx.font = `bold 13px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.exit;
  ctx.textAlign = 'center';
  ctx.fillText(`EXIT ${dist}`, ax - Math.cos(angle) * 40, ay - Math.sin(angle) * 34 + 4);
  ctx.restore();
}

function drawToasts(ctx, game) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `600 19px ${FONT.ui}`;
  let y = VIEW.y + 44;
  for (const t of game.toasts) {
    const alpha = Math.min(1, t.age * 6, (t.life - t.age) * 2);
    const width = ctx.measureText(t.text).width + 36;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(8, 10, 20, 0.78)';
    roundRect(ctx, VIEW.x + VIEW.w / 2 - width / 2, y - 24, width, 36, 18);
    ctx.fill();
    ctx.strokeStyle = withAlpha('#ffffff', 0.08);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, VIEW.x + VIEW.w / 2, y);
    y += 44;
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
