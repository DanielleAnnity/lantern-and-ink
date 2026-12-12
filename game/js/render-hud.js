// The side panel: depth and its rule, the run clock and step count against par, the oil gauge, the
// live parchment map with how much of the depth it shows, the four tools with their keys and
// charges, and the keys you carry. Large type, so it reads at a glance mid-run.

import { DEPTH_COUNT } from './depths.js';
import { FONT, PALETTE, withAlpha } from './palette.js';
import { PANEL, PANEL_PARTS } from './layout.js';
import { formatTime } from './run-clock.js';
import { mapCoverage } from './visibility.js';
import { TOOL_INFO, TOOL_ORDER } from './tools.js';
import { blotDrawPosition } from './blot.js';
import { drawFlame, drawKey, drawToolIcon } from './render-sprites.js';
import { drawInkMap, drawParchment } from './render-map.js';
import { roundRect } from './render-world.js';

export function drawPanel(ctx, game) {
  ctx.save();
  const bg = ctx.createLinearGradient(PANEL.x, 0, PANEL.x + PANEL.w, 0);
  bg.addColorStop(0, '#0c1122');
  bg.addColorStop(1, '#121a31');
  ctx.fillStyle = bg;
  ctx.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  ctx.fillStyle = withAlpha(PALETTE.panelAccent, 0.5);
  ctx.fillRect(PANEL.x, PANEL.y, 2, PANEL.h);
  drawHeader(ctx, game);
  drawStats(ctx, game);
  drawOil(ctx, game);
  drawMapBox(ctx, game);
  drawTools(ctx, game);
  drawFooter(ctx, game);
  ctx.restore();
}

function label(ctx, text, x, y, color = PALETTE.panelDim, size = 13) {
  ctx.font = `700 ${size}px ${FONT.ui}`;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawHeader(ctx, game) {
  const r = PANEL_PARTS.header;
  const { level } = game;
  ctx.textAlign = 'left';
  label(ctx, 'LANTERN & INK', r.x, r.y + 14, PALETTE.panelAccent, 14);
  ctx.textAlign = 'right';
  label(ctx, `SEED ${game.seed}`, r.x + r.w, r.y + 14, PALETTE.panelDim, 13);
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelDim;
  ctx.fillText(`DEPTH ${level.depthIndex + 1} OF ${DEPTH_COUNT}`, r.x, r.y + 44);
  // Depth pips: cleared depths gold, this one glowing.
  for (let i = 0; i < DEPTH_COUNT; i += 1) {
    const px = r.x + r.w - (DEPTH_COUNT - i) * 17 + 6;
    const py = r.y + 39;
    ctx.fillStyle = i < level.depthIndex ? PALETTE.panelAccent : i === level.depthIndex ? PALETTE.exit : '#2b3350';
    ctx.beginPath();
    ctx.moveTo(px, py - 6);
    ctx.lineTo(px + 6, py);
    ctx.lineTo(px, py + 6);
    ctx.lineTo(px - 6, py);
    ctx.closePath();
    ctx.fill();
  }
  ctx.font = `bold 32px ${FONT.title}`;
  ctx.fillStyle = PALETTE.panelText;
  ctx.fillText(level.depth.name, r.x, r.y + 82);
  ctx.font = `15px ${FONT.ui}`;
  ctx.fillStyle = '#b8bed4';
  wrapText(ctx, level.depth.twist, r.x, r.y + 106, r.w, 19, 2);
}

function drawStats(ctx, game) {
  const r = PANEL_PARTS.stats;
  const { clock, player, level } = game;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  roundRect(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  const col = r.w / 3;
  const cells = [
    ['TIME', formatTime(clock.depth), clock.depth > level.parTime ? PALETTE.danger : PALETTE.panelText],
    ['STEPS', String(player.steps), player.steps > Math.round(level.par * 1.35) ? PALETTE.danger : PALETTE.panelText],
    ['PAR', String(level.par), PALETTE.panelDim],
  ];
  ctx.textAlign = 'center';
  cells.forEach(([name, value, color], i) => {
    const cx = r.x + col * i + col / 2;
    label(ctx, name, cx, r.y + 22);
    ctx.font = `bold ${i === 0 ? 30 : 30}px ${FONT.digits}`;
    ctx.fillStyle = color;
    ctx.fillText(value, cx, r.y + 56);
  });
  ctx.font = `600 14px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelDim;
  const penalty = clock.penalty > 0 ? `  ·  penalties +${Math.round(clock.penalty)}s` : '';
  ctx.fillText(`RUN ${formatTime(clock.run)}  ·  par time ${formatTime(level.parTime)}${penalty}`, r.x + r.w / 2, r.y + 84);
  ctx.textAlign = 'left';
}

function drawOil(ctx, game) {
  const r = PANEL_PARTS.oil;
  const oil = game.player.oil;
  drawFlame(ctx, r.x + 12, r.y + 17, 26, game.time);
  label(ctx, 'OIL', r.x + 32, r.y + 22, PALETTE.panelDim, 14);
  const bx = r.x + 70;
  const bw = r.w - 70 - 48;
  ctx.fillStyle = '#1b2135';
  roundRect(ctx, bx, r.y + 7, bw, 20, 10);
  ctx.fill();
  const low = oil < 25;
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, low ? '#ff4b3a' : '#ff7b2e');
  grad.addColorStop(1, low ? '#ff8a5c' : PALETTE.lanternCore);
  ctx.fillStyle = grad;
  const filled = Math.max(0, (bw * oil) / 100);
  if (filled > 2) {
    roundRect(ctx, bx, r.y + 7, filled, 20, 10);
    ctx.fill();
  }
  ctx.textAlign = 'right';
  ctx.font = `bold 20px ${FONT.digits}`;
  ctx.fillStyle = low && Math.sin(game.time * 8) > 0 ? PALETTE.danger : PALETTE.panelText;
  ctx.fillText(String(Math.ceil(oil)), r.x + r.w, r.y + 25);
  ctx.textAlign = 'left';
}

function drawMapBox(ctx, game) {
  const r = PANEL_PARTS.map;
  const { level } = game;
  const coverage = mapCoverage(level);
  label(ctx, 'YOUR MAP', r.x, r.y + 12, PALETTE.panelDim, 13);
  ctx.textAlign = 'right';
  ctx.font = `bold 18px ${FONT.digits}`;
  ctx.fillStyle = PALETTE.panelAccent;
  ctx.fillText(`${Math.round(coverage * 100)}% inked`, r.x + r.w, r.y + 14);
  ctx.textAlign = 'left';
  const paper = { x: r.x, y: r.y + 24, w: r.w, h: r.h - 24 };
  drawParchment(ctx, paper, level.seed * 31 + level.depthIndex);
  let blot = null;
  if (game.blot && game.blot.awake) {
    const b = blotDrawPosition(game.blot);
    const index = Math.round(b.y) * level.w + Math.round(b.x);
    if (level.lit[index] > 0) blot = { x: Math.round(b.x), y: Math.round(b.y) };
  }
  drawInkMap(ctx, level, paper, { player: game.player, time: game.time, blot });
  ctx.font = `600 12px ${FONT.ui}`;
  ctx.fillStyle = 'rgba(60, 40, 20, 0.75)';
  ctx.textAlign = 'right';
  ctx.fillText('M · full map', paper.x + paper.w - 10, paper.y + paper.h - 10);
  ctx.textAlign = 'left';
}

/** The tool slots, also used for clicks: returns each slot's rectangle. */
export function toolSlots() {
  const r = PANEL_PARTS.tools;
  const gap = 10;
  const w = (r.w - gap * 3) / 4;
  return TOOL_ORDER.map((name, i) => ({ name, x: r.x + i * (w + gap), y: r.y, w, h: r.h }));
}

function drawTools(ctx, game) {
  const { player } = game;
  for (const slot of toolSlots()) {
    const count = slot.name === 'chalk' ? player.chalkLeft : player.tools[slot.name];
    const usable = count > 0;
    const active = (slot.name === 'flare' && game.flare > 0) || (slot.name === 'echo' && game.echo && game.echo.age < 1);
    ctx.fillStyle = active ? withAlpha(PALETTE.panelAccent, 0.25) : usable ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.02)';
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 10);
    ctx.fill();
    ctx.strokeStyle = usable ? withAlpha(PALETTE.panelAccent, 0.45) : '#262d44';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const color = usable ? PALETTE.panelText : '#4a5270';
    drawToolIcon(ctx, slot.name, slot.x + slot.w / 2, slot.y + 34, 34, color);
    ctx.textAlign = 'left';
    ctx.font = `bold 13px ${FONT.ui}`;
    ctx.fillStyle = usable ? PALETTE.panelAccent : '#4a5270';
    ctx.fillText(TOOL_INFO[slot.name].key, slot.x + 8, slot.y + 17);
    ctx.textAlign = 'right';
    ctx.font = `bold 16px ${FONT.digits}`;
    ctx.fillStyle = color;
    ctx.fillText(`×${count}`, slot.x + slot.w - 8, slot.y + 18);
    ctx.textAlign = 'center';
    ctx.font = `600 13px ${FONT.ui}`;
    ctx.fillText(TOOL_INFO[slot.name].name, slot.x + slot.w / 2, slot.y + slot.h - 12);
  }
  ctx.textAlign = 'left';
}

function drawFooter(ctx, game) {
  const r = PANEL_PARTS.footer;
  const { player, level } = game;
  const colors = [...new Set(level.gates.map((g) => g.color))];
  label(ctx, 'KEYS', r.x, r.y + 20);
  if (colors.length === 0) {
    ctx.font = `14px ${FONT.ui}`;
    ctx.fillStyle = '#5d6480';
    ctx.fillText('none here', r.x + 52, r.y + 20);
  }
  colors.forEach((color, i) => {
    const cx = r.x + 72 + i * 46;
    ctx.globalAlpha = player.keys[color] ? 1 : 0.25;
    drawKey(ctx, cx, r.y + 14, 40, color, 0, player.keys[color]);
    ctx.globalAlpha = 1;
  });
  ctx.textAlign = 'right';
  ctx.font = `600 13px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelDim;
  ctx.fillText('H help  ·  P pause  ·  N sound', r.x + r.w, r.y + 20);
  ctx.fillText('Arrows/WASD walk  ·  click a seen tile to go', r.x + r.w, r.y + 44);
  ctx.textAlign = 'left';
}

export function wrapText(ctx, text, x, y, width, lineHeight, maxLines = 4) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > width && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = word;
      if (lines >= maxLines) return lines;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines += 1;
  }
  return lines;
}
