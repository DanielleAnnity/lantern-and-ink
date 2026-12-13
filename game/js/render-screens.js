// The screens around play: the title, the card that opens each depth, the cleared card with its
// stars and inked map, the summary of a whole descent, and the pause and help sheet.

import { DEPTHS, DEPTH_COUNT } from './depths.js';
import { FONT, PALETTE, withAlpha } from './palette.js';
import { SCREEN_SIZE, VIEW } from './layout.js';
import { formatTime, runTitle } from './run-clock.js';
import { TOOL_INFO, TOOL_ORDER } from './tools.js';
import { drawBeacon, drawBeaconBeam, drawFlame, drawStar, drawToolIcon } from './render-sprites.js';
import { drawInkMap, drawParchment } from './render-map.js';
import { roundRect } from './render-world.js';
import { wrapText } from './render-hud.js';
import { totalStars } from './game-state.js';

const RULE_NOTES = ['your map', 'oil & flasks', 'keys & gates', 'pick & cracks', 'mirror pools', 'echo in the dark', 'the Blot', 'everything'];

function card(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 30;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(22, 28, 50, 0.97)');
  g.addColorStop(1, 'rgba(12, 16, 32, 0.97)');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = withAlpha(PALETTE.panelAccent, 0.55);
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
}

function prompt(ctx, text, x, y, time) {
  ctx.save();
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 3.5);
  ctx.font = `bold 20px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelAccent;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** The title: the logo over a sleeping maze, the eight depths, best run and controls. */
export function drawTitle(ctx, game, backdrop, records) {
  const { width, height } = SCREEN_SIZE;
  ctx.save();
  ctx.fillStyle = PALETTE.void;
  ctx.fillRect(0, 0, width, height);
  if (backdrop) drawTitleMaze(ctx, backdrop, game.time);
  const glow = ctx.createRadialGradient(430, 330, 20, 430, 330, 520);
  glow.addColorStop(0, 'rgba(255, 170, 80, 0.28)');
  glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  // Logo.
  ctx.textAlign = 'left';
  const logo = ctx.createLinearGradient(0, 150, 0, 260);
  logo.addColorStop(0, '#fff1c9');
  logo.addColorStop(1, '#f0a640');
  ctx.fillStyle = logo;
  ctx.font = `bold 96px ${FONT.title}`;
  ctx.shadowColor = 'rgba(255, 150, 50, 0.6)';
  ctx.shadowBlur = 30;
  ctx.fillText('Lantern', 90, 220);
  ctx.fillText('& Ink', 150, 318);
  ctx.shadowBlur = 0;
  drawFlame(ctx, 128, 290, 54, game.time);
  ctx.font = `20px ${FONT.ui}`;
  ctx.fillStyle = '#d7d2c4';
  wrapText(ctx, 'Descend eight depths of a living labyrinth. Your lantern burns oil with every step, your map inks itself as you explore, and the clock is always running.', 94, 372, 560, 28, 4);
  // Menu.
  const pulse = 0.7 + 0.3 * Math.sin(game.time * 3.5);
  ctx.fillStyle = withAlpha(PALETTE.panelAccent, 0.16 * pulse + 0.06);
  roundRect(ctx, 90, 486, 430, 58, 12);
  ctx.fill();
  ctx.strokeStyle = withAlpha(PALETTE.panelAccent, 0.8);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `bold 24px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelAccent;
  ctx.fillText('ENTER  Begin the descent', 114, 524);
  ctx.font = `600 18px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelText;
  ctx.fillText(`R  New seed   ·   seed ${game.seed}`, 94, 584);
  const best = records.bestRun;
  ctx.fillStyle = PALETTE.panelDim;
  ctx.fillText(best ? `Best descent ${formatTime(best.time)}  ·  ${best.stars} of ${DEPTH_COUNT * 3} stars` : 'No descent finished yet: set the first record', 94, 616);
  // Controls.
  ctx.font = `600 15px ${FONT.ui}`;
  ctx.fillStyle = '#9ea6c2';
  ctx.fillText('Arrows / WASD walk  ·  click any tile you have seen to walk there  ·  M map  ·  P pause', 94, 700);
  ctx.fillText('Q pick  ·  F flare  ·  E echo  ·  C chalk (right-click too)  ·  N sound', 94, 726);
  // The depths.
  const lx = 860;
  ctx.font = `bold 16px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelDim;
  ctx.fillText('THE EIGHT DEPTHS', lx, 150);
  DEPTHS.forEach((depth, i) => {
    const y = 192 + i * 58;
    const record = records.depths[String(i)];
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    roundRect(ctx, lx - 14, y - 30, 370, 48, 10);
    ctx.fill();
    ctx.font = `bold 26px ${FONT.title}`;
    ctx.fillStyle = PALETTE.panelAccent;
    ctx.fillText(String(i + 1), lx, y + 2);
    ctx.font = `bold 20px ${FONT.title}`;
    ctx.fillStyle = PALETTE.panelText;
    ctx.fillText(depth.name, lx + 32, y - 4);
    ctx.font = `14px ${FONT.ui}`;
    ctx.fillStyle = '#9ea6c2';
    ctx.fillText(`${depth.cols * 2 + 1}×${depth.rows * 2 + 1}  ·  ${RULE_NOTES[i]}`, lx + 32, y + 14);
    for (let s = 0; s < 3; s += 1) drawStar(ctx, lx + 290 + s * 20, y - 6, 8, record ? s < record.stars : false);
  });
  ctx.restore();
}

/**
 * Behind the title: a maze of raised stone drifting slowly left (two copies side by side, so the loop
 * never jumps), warmed by the lantern behind the logo and cooling into the dark, with the teal exit
 * beacon burning in the halls ahead.
 */
function drawTitleMaze(ctx, level, time) {
  const { width, height } = SCREEN_SIZE;
  const s = 31;
  const span = level.w * s;
  const ox = -((time * 6) % span);
  const oy = -12;
  const lift = 7;
  ctx.save();
  for (let y = 0; y < level.h; y += 1) {
    for (let copy = 0; copy < 2; copy += 1) {
      for (let x = 0; x < level.w; x += 1) {
        const px = ox + copy * span + x * s;
        if (px > width || px + s < 0) continue;
        const py = oy + y * s;
        const wall = level.tiles[y * level.w + x] === 0;
        if (!wall) {
          ctx.fillStyle = (x + y) % 2 ? '#121827' : '#141b2c';
          ctx.fillRect(px, py, s, s);
          continue;
        }
        const openBelow = y + 1 < level.h && level.tiles[(y + 1) * level.w + x] !== 0;
        if (openBelow) {
          ctx.fillStyle = '#1a2033';
          ctx.fillRect(px, py + s - lift, s, lift);
        }
        ctx.fillStyle = '#323c5a';
        ctx.fillRect(px, py - lift, s, s);
      }
    }
  }
  // The lantern's warmth on the stone behind the logo.
  ctx.globalCompositeOperation = 'overlay';
  const warm = ctx.createRadialGradient(330, 300, 10, 330, 300, 560);
  warm.addColorStop(0, withAlpha(PALETTE.lantern, 0.7));
  warm.addColorStop(1, withAlpha(PALETTE.lantern, 0));
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
  const fade = ctx.createLinearGradient(0, 0, width, 0);
  fade.addColorStop(0, 'rgba(5, 7, 13, 0.3)');
  fade.addColorStop(0.5, 'rgba(5, 7, 13, 0.5)');
  fade.addColorStop(0.64, 'rgba(5, 7, 13, 0.8)');
  fade.addColorStop(1, 'rgba(5, 7, 13, 0.9)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  // The way out, waiting.
  drawBeaconBeam(ctx, 742, 586, 34, time, 1);
  drawBeacon(ctx, 742, 586, 34, time);
  ctx.restore();
}

/** The card that opens a depth: its name, its new rule and its par. */
export function drawDepthCard(ctx, game) {
  const { level } = game;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 12, 0.55)';
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  const w = 600;
  const h = 330;
  const x = VIEW.x + (VIEW.w - w) / 2;
  const y = VIEW.y + (VIEW.h - h) / 2 - 20;
  card(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.font = `bold 16px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelDim;
  ctx.fillText(`DEPTH ${level.depthIndex + 1} OF ${DEPTH_COUNT}`, x + w / 2, y + 50);
  ctx.font = `bold 52px ${FONT.title}`;
  ctx.fillStyle = PALETTE.panelText;
  ctx.fillText(level.depth.name, x + w / 2, y + 112);
  ctx.font = `19px ${FONT.ui}`;
  ctx.fillStyle = '#cdd2e4';
  ctx.textAlign = 'left';
  const lines = measureLines(ctx, level.depth.twist, w - 100);
  lines.forEach((line, i) => {
    ctx.textAlign = 'center';
    ctx.fillText(line, x + w / 2, y + 156 + i * 28);
  });
  ctx.font = `bold 20px ${FONT.digits}`;
  ctx.fillStyle = PALETTE.panelAccent;
  ctx.fillText(`PAR ${level.par} STEPS  ·  PAR TIME ${formatTime(level.parTime)}`, x + w / 2, y + 238);
  prompt(ctx, 'Press any key to enter', x + w / 2, y + 290, game.time);
  ctx.restore();
}

function measureLines(ctx, text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > width && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** The cleared card: stars earned, the numbers of the run, and the map you inked with your route. */
export function drawClearedCard(ctx, game) {
  const result = game.lastResult;
  const { level } = game;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 12, 0.6)';
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  const w = 820;
  const h = 560;
  const x = VIEW.x + (VIEW.w - w) / 2;
  const y = VIEW.y + (VIEW.h - h) / 2;
  card(ctx, x, y, w, h);
  const t = game.screenTime;
  ctx.textAlign = 'left';
  ctx.font = `bold 16px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.exit;
  ctx.fillText(`DEPTH ${result.depthIndex + 1} CLEARED`, x + 40, y + 52);
  ctx.font = `bold 44px ${FONT.title}`;
  ctx.fillStyle = PALETTE.panelText;
  ctx.fillText(result.name, x + 40, y + 102);
  // Stars land one by one.
  for (let i = 0; i < 3; i += 1) {
    const appear = Math.max(0, Math.min(1, (t - 0.25 - i * 0.3) * 4));
    const earned = i < result.stars;
    const r = 30 * (earned ? 0.6 + 0.4 * appear + (appear < 1 ? 0.3 * Math.sin(appear * Math.PI) : 0) : 1);
    drawStar(ctx, x + 72 + i * 76, y + 160, r, earned && appear > 0);
  }
  if (result.newBest) {
    ctx.save();
    ctx.translate(x + 330, y + 160);
    ctx.rotate(-0.08);
    ctx.fillStyle = PALETTE.danger;
    roundRect(ctx, -54, -18, 108, 34, 8);
    ctx.fill();
    ctx.font = `bold 17px ${FONT.ui}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('NEW BEST', 0, 6);
    ctx.restore();
    ctx.textAlign = 'left';
  }
  const rows = [
    ['Time', formatTime(result.time), result.penalty > 0 ? `incl. +${Math.round(result.penalty)}s penalties` : `par ${formatTime(result.parTime)}`],
    ['Steps', String(result.steps), `par ${result.par}  ·  ${result.steps - result.par >= 0 ? '+' : ''}${result.steps - result.par}`],
    ['Map inked', `${Math.round(result.coverage * 100)}%`, 'of this depth'],
    ['Descent', formatTime(result.runTime), `after ${result.depthIndex + 1} of ${DEPTH_COUNT} depths`],
  ];
  rows.forEach(([name, value, note], i) => {
    const ry = y + 236 + i * 50;
    ctx.font = `600 17px ${FONT.ui}`;
    ctx.fillStyle = PALETTE.panelDim;
    ctx.fillText(name, x + 40, ry);
    ctx.font = `bold 28px ${FONT.digits}`;
    ctx.fillStyle = PALETTE.panelText;
    ctx.fillText(value, x + 160, ry + 2);
    ctx.font = `15px ${FONT.ui}`;
    ctx.fillStyle = '#8f97b3';
    ctx.fillText(note, x + 300, ry);
  });
  result.lines.forEach((line, i) => {
    const ly = y + 448 + i * 26;
    ctx.font = `600 15px ${FONT.ui}`;
    ctx.fillStyle = line.earned ? PALETTE.good : '#69708c';
    ctx.fillText(`${line.earned ? '★' : '☆'}  ${line.label}`, x + 40, ly);
  });
  const paper = { x: x + w - 360, y: y + 40, w: 320, h: 420 };
  drawParchment(ctx, paper, level.seed * 31 + level.depthIndex);
  drawInkMap(ctx, level, paper, { player: game.player, time: game.time, margin: 14 });
  ctx.font = `600 13px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelDim;
  ctx.textAlign = 'center';
  ctx.fillText('your map of this depth, and the route you walked', paper.x + paper.w / 2, paper.y + paper.h + 22);
  const next = result.depthIndex + 1 < DEPTH_COUNT ? `ENTER  Descend to depth ${result.depthIndex + 2}: ${DEPTHS[result.depthIndex + 1].name}` : 'ENTER  See your whole descent';
  prompt(ctx, next, x + w / 2, y + h - 22, game.time);
  ctx.restore();
}

/** The end of a descent: every depth's time, steps and stars, and a title for the run. */
export function drawSummary(ctx, game) {
  const { width, height } = SCREEN_SIZE;
  ctx.save();
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0d1430');
  bg.addColorStop(1, '#05070d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width / 2, 120, 10, width / 2, 120, 600);
  glow.addColorStop(0, withAlpha(PALETTE.exit, 0.18));
  glow.addColorStop(1, withAlpha(PALETTE.exit, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  const stars = totalStars(game);
  const max = DEPTH_COUNT * 3;
  ctx.textAlign = 'center';
  ctx.font = `bold 18px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.exit;
  ctx.fillText('THE DESCENT IS COMPLETE', width / 2, 78);
  ctx.font = `bold 60px ${FONT.title}`;
  ctx.fillStyle = PALETTE.panelText;
  ctx.fillText(runTitle(stars, max), width / 2, 146);
  ctx.font = `bold 30px ${FONT.digits}`;
  ctx.fillStyle = PALETTE.panelAccent;
  ctx.fillText(`${formatTime(game.clock.run)}   ·   ${stars} / ${max} ★   ·   seed ${game.seed}`, width / 2, 196);
  if (game.newBestRun) {
    ctx.font = `bold 18px ${FONT.ui}`;
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('NEW BEST DESCENT', width / 2, 230);
  }
  const x = 220;
  const cols = [x, x + 70, x + 400, x + 560, x + 720];
  ctx.textAlign = 'left';
  ctx.font = `bold 14px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelDim;
  ['DEPTH', '', 'TIME', 'STEPS / PAR', 'STARS'].forEach((h, i) => ctx.fillText(h, cols[i], 272));
  game.results.forEach((r, i) => {
    const y = 310 + i * 48;
    ctx.fillStyle = i % 2 ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(x - 20, y - 30, 880, 44);
    ctx.font = `bold 24px ${FONT.title}`;
    ctx.fillStyle = PALETTE.panelAccent;
    ctx.fillText(String(i + 1), cols[0], y);
    ctx.fillStyle = PALETTE.panelText;
    ctx.fillText(r.name, cols[1], y);
    ctx.font = `bold 22px ${FONT.digits}`;
    ctx.fillText(formatTime(r.time), cols[2], y);
    ctx.fillText(`${r.steps} / ${r.par}`, cols[3], y);
    for (let s = 0; s < 3; s += 1) drawStar(ctx, cols[4] + 12 + s * 30, y - 8, 12, s < r.stars);
  });
  ctx.textAlign = 'center';
  prompt(ctx, 'ENTER  A new descent (new seed)   ·   R  Replay this seed', width / 2, height - 40, game.time);
  ctx.restore();
}

/** Pause and help: the controls and what each tool is for. The clock is stopped here. */
export function drawPause(ctx, game) {
  const { width, height } = SCREEN_SIZE;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 12, 0.82)';
  ctx.fillRect(0, 0, width, height);
  const w = 760;
  const h = 560;
  const x = (width - w) / 2;
  const y = (height - h) / 2;
  card(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.font = `bold 44px ${FONT.title}`;
  ctx.fillStyle = PALETTE.panelText;
  ctx.fillText('Paused', x + w / 2, y + 66);
  ctx.font = `16px ${FONT.ui}`;
  ctx.fillStyle = PALETTE.panelDim;
  ctx.fillText('The clock is stopped. Reach the teal beacon in as few steps and seconds as you can.', x + w / 2, y + 100);
  ctx.textAlign = 'left';
  const lines = [
    ['Arrows / WASD', 'walk; hold to keep walking'],
    ['Left click', 'walk to any tile you have seen; click cracked stone to dig'],
    ['Right click / C', 'chalk mark: where you return if your lantern gutters'],
    ['M or Tab', 'full map (the clock keeps running)'],
    ['N', 'sound on or off   ·   Esc / P resume   ·   X quit to title'],
  ];
  lines.forEach(([k, v], i) => {
    const ly = y + 150 + i * 34;
    ctx.font = `bold 17px ${FONT.ui}`;
    ctx.fillStyle = PALETTE.panelAccent;
    ctx.fillText(k, x + 50, ly);
    ctx.font = `17px ${FONT.ui}`;
    ctx.fillStyle = PALETTE.panelText;
    ctx.fillText(v, x + 220, ly);
  });
  TOOL_ORDER.forEach((name, i) => {
    const tx = x + 50 + i * 172;
    const ty = y + 360;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    roundRect(ctx, tx, ty, 156, 150, 12);
    ctx.fill();
    drawToolIcon(ctx, name, tx + 78, ty + 40, 40, PALETTE.panelText);
    ctx.textAlign = 'center';
    ctx.font = `bold 17px ${FONT.ui}`;
    ctx.fillStyle = PALETTE.panelAccent;
    ctx.fillText(`${TOOL_INFO[name].key}  ${TOOL_INFO[name].name}`, tx + 78, ty + 92);
    ctx.font = `14px ${FONT.ui}`;
    ctx.fillStyle = '#c0c6da';
    const words = measureLines(ctx, TOOL_INFO[name].hint, 136);
    words.forEach((line, j) => ctx.fillText(line, tx + 78, ty + 116 + j * 18));
    ctx.textAlign = 'left';
  });
  ctx.restore();
}
