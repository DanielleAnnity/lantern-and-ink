// The game's own characters and objects, drawn with canvas paths: the hooded cartographer and the
// lantern, the Blot, brass and jade keys, oil flasks, mirror pools, the teal beacon, gates and chalk
// marks, and the tool icons. Each takes a centre (cx, cy) in pixels and a tile size s.

import { PALETTE, withAlpha } from './palette.js';

export function drawPlayer(ctx, cx, cy, s, facing, walkPhase, time) {
  const bob = Math.abs(Math.sin(walkPhase * Math.PI)) * s * 0.05;
  const flip = facing.x < 0 ? -1 : 1;
  const y = cy - bob;
  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.32, s * 0.26, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.translate(cx, y);
  ctx.scale(flip, 1);
  const cloak = ctx.createLinearGradient(-s * 0.3, 0, s * 0.3, 0);
  cloak.addColorStop(0, PALETTE.cloakDark);
  cloak.addColorStop(0.6, PALETTE.cloak);
  cloak.addColorStop(1, '#e0675c');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.36);
  ctx.quadraticCurveTo(s * 0.3, -s * 0.12, s * 0.27, s * 0.32);
  ctx.quadraticCurveTo(0, s * 0.38, -s * 0.27, s * 0.32);
  ctx.quadraticCurveTo(-s * 0.3, -s * 0.12, 0, -s * 0.36);
  ctx.fill();
  // Satchel strap and map roll.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = Math.max(1, s * 0.04);
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, -s * 0.12);
  ctx.lineTo(s * 0.14, s * 0.18);
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.fillRect(-s * 0.24, s * 0.02, s * 0.1, s * 0.2);
  // Hood and face.
  ctx.fillStyle = PALETTE.cloakDark;
  ctx.beginPath();
  ctx.arc(0, -s * 0.2, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath();
  ctx.arc(s * 0.05, -s * 0.18, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1d14';
  ctx.beginPath();
  ctx.arc(s * 0.09, -s * 0.19, s * 0.022, 0, Math.PI * 2);
  ctx.fill();
  // Lantern held out in front.
  const flicker = 0.85 + Math.sin(time * 17) * 0.08 + Math.sin(time * 7.3) * 0.07;
  const lx = s * 0.3;
  const ly = s * 0.08;
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(s * 0.18, -s * 0.02);
  ctx.lineTo(lx, ly - s * 0.1);
  ctx.stroke();
  const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, s * 0.45 * flicker);
  halo.addColorStop(0, withAlpha(PALETTE.lanternCore, 0.9));
  halo.addColorStop(0.35, withAlpha(PALETTE.lantern, 0.45));
  halo.addColorStop(1, withAlpha(PALETTE.lantern, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(lx, ly, s * 0.45 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3420';
  ctx.fillRect(lx - s * 0.07, ly - s * 0.1, s * 0.14, s * 0.04);
  ctx.fillStyle = PALETTE.lanternCore;
  ctx.fillRect(lx - s * 0.055, ly - s * 0.065, s * 0.11, s * 0.12);
  ctx.fillStyle = '#4a3420';
  ctx.fillRect(lx - s * 0.07, ly + s * 0.05, s * 0.14, s * 0.035);
  ctx.restore();
}

export function drawBlot(ctx, cx, cy, s, time, lookX, lookY, alpha = 1, stunned = false) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const pulse = 1 + Math.sin(time * 3.1) * 0.06;
  // Dazzled by a flare it squints and pales, but never loses its colour.
  const eyeColor = stunned ? '#ff9cc8' : PALETTE.blotEye;
  // A cold magenta aura, so the thing reads even against dark stone.
  const aura = ctx.createRadialGradient(cx, cy, s * 0.2, cx, cy, s * 1.05);
  aura.addColorStop(0, withAlpha(eyeColor, stunned ? 0.22 : 0.32));
  aura.addColorStop(1, withAlpha(eyeColor, 0));
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 1.05, 0, Math.PI * 2);
  ctx.fill();
  // Tendrils reaching out across the floor, each a tapering wave.
  ctx.fillStyle = PALETTE.blot;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + Math.sin(time * 0.9 + i) * 0.25;
    const reach = s * (0.62 + 0.16 * Math.sin(time * 2.6 + i * 1.9)) * (stunned ? 0.7 : 1);
    const bend = Math.sin(time * 3.4 + i * 2.3) * 0.35;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const base = s * 0.1;
    const tipX = cx + Math.cos(a) * reach + nx * bend * s * 0.2;
    const tipY = cy + Math.sin(a) * reach + ny * bend * s * 0.2;
    const midX = cx + Math.cos(a) * reach * 0.55 - nx * bend * s * 0.18;
    const midY = cy + Math.sin(a) * reach * 0.55 - ny * bend * s * 0.18;
    ctx.beginPath();
    ctx.moveTo(cx + nx * base, cy + ny * base);
    ctx.quadraticCurveTo(midX + nx * base * 0.5, midY + ny * base * 0.5, tipX, tipY);
    ctx.quadraticCurveTo(midX - nx * base * 0.5, midY - ny * base * 0.5, cx - nx * base, cy - ny * base);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tipX, tipY, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  // The body: one wobbling outline, darker at the heart, with a violet rim.
  const radius = s * 0.4 * pulse;
  ctx.beginPath();
  for (let k = 0; k <= 28; k += 1) {
    const a = (k / 28) * Math.PI * 2;
    const r = radius * (1 + 0.1 * Math.sin(a * 4 + time * 3) + 0.06 * Math.sin(a * 7 - time * 4.3));
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r * 0.92;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const body = ctx.createRadialGradient(cx - s * 0.1, cy - s * 0.14, s * 0.02, cx, cy, radius * 1.1);
  body.addColorStop(0, '#3a1d52');
  body.addColorStop(0.6, '#1a0c2a');
  body.addColorStop(1, PALETTE.blot);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = withAlpha(eyeColor, stunned ? 0.25 : 0.55);
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.stroke();
  // A wet highlight.
  ctx.fillStyle = 'rgba(230, 200, 255, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx - s * 0.14, cy - s * 0.2, s * 0.12, s * 0.045, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // Slanted eyes that track you, and a thin grin.
  const len = Math.hypot(lookX, lookY) || 1;
  const ex = (lookX / len) * s * 0.06;
  const ey = (lookY / len) * s * 0.05;
  for (const side of [-1, 1]) {
    const x = cx + side * s * 0.13 + ex;
    const y = cy - s * 0.05 + ey;
    const eyeGlow = ctx.createRadialGradient(x, y, 0, x, y, s * 0.2);
    eyeGlow.addColorStop(0, withAlpha(eyeColor, 0.95));
    eyeGlow.addColorStop(1, withAlpha(eyeColor, 0));
    ctx.fillStyle = eyeGlow;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0f6';
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.075, stunned ? s * 0.016 : s * 0.045, side * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = withAlpha(eyeColor, stunned ? 0.35 : 0.8);
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.13 + ex, cy + s * 0.12 + ey);
  ctx.quadraticCurveTo(cx + ex, cy + s * (stunned ? 0.12 : 0.2) + ey, cx + s * 0.13 + ex, cy + s * 0.12 + ey);
  ctx.stroke();
  ctx.restore();
}

export function drawKey(ctx, cx, cy, s, color, time = 0, glow = true) {
  const main = color === 'brass' ? PALETTE.brass : PALETTE.jade;
  const dark = color === 'brass' ? PALETTE.brassDark : PALETTE.jadeDark;
  const bob = Math.sin(time * 3) * s * 0.04;
  ctx.save();
  ctx.translate(cx, cy + bob);
  if (glow) {
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.5);
    halo.addColorStop(0, withAlpha(main, 0.55));
    halo.addColorStop(1, withAlpha(main, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(-0.6);
  ctx.strokeStyle = dark;
  ctx.fillStyle = main;
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.beginPath();
  ctx.arc(-s * 0.15, 0, s * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(-s * 0.15, 0, s * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = main;
  ctx.fillRect(-s * 0.05, -s * 0.035, s * 0.3, s * 0.07);
  ctx.strokeRect(-s * 0.05, -s * 0.035, s * 0.3, s * 0.07);
  ctx.fillRect(s * 0.14, s * 0.03, s * 0.05, s * 0.08);
  ctx.fillRect(s * 0.2, s * 0.03, s * 0.04, s * 0.06);
  ctx.restore();
}

export function drawFlask(ctx, cx, cy, s, time = 0) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(time * 2.6) * s * 0.03);
  const halo = ctx.createRadialGradient(0, s * 0.05, 0, 0, s * 0.05, s * 0.45);
  halo.addColorStop(0, withAlpha(PALETTE.oil, 0.45));
  halo.addColorStop(1, withAlpha(PALETTE.oil, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, s * 0.05, s * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220, 235, 255, 0.35)';
  ctx.strokeStyle = 'rgba(240, 245, 255, 0.8)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath();
  ctx.arc(0, s * 0.08, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.oil;
  ctx.beginPath();
  ctx.arc(0, s * 0.08, s * 0.14, 0.15, Math.PI - 0.15);
  ctx.fill();
  ctx.fillStyle = 'rgba(220, 235, 255, 0.5)';
  ctx.fillRect(-s * 0.05, -s * 0.18, s * 0.1, s * 0.14);
  ctx.fillStyle = '#8a5a32';
  ctx.fillRect(-s * 0.065, -s * 0.24, s * 0.13, s * 0.07);
  ctx.restore();
}

export function drawPool(ctx, cx, cy, s, time = 0, bright = 1) {
  ctx.save();
  const deep = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.42);
  deep.addColorStop(0, withAlpha('#d9ccff', 0.9 * bright));
  deep.addColorStop(0.45, withAlpha(PALETTE.pool, 0.85 * bright));
  deep.addColorStop(1, withAlpha(PALETTE.poolDeep, 0.9 * bright));
  ctx.fillStyle = deep;
  ctx.beginPath();
  ctx.ellipse(cx, cy, s * 0.4, s * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = withAlpha('#efe8ff', 0.6 * bright);
  ctx.lineWidth = Math.max(1, s * 0.025);
  for (let i = 0; i < 2; i += 1) {
    const k = (time * 0.6 + i * 0.5) % 1;
    ctx.globalAlpha = 1 - k;
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 0.36 * k, s * 0.28 * k, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** The exit: a glowing glyph on the floor. Its light column is drawn by drawBeaconBeam. */
export function drawBeacon(ctx, cx, cy, s, time) {
  ctx.save();
  const pulse = 0.8 + Math.sin(time * 3) * 0.2;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.9);
  glow.addColorStop(0, withAlpha('#e8fffa', 0.95));
  glow.addColorStop(0.3, withAlpha(PALETTE.exit, 0.7 * pulse));
  glow.addColorStop(1, withAlpha(PALETTE.exit, 0));
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = Math.max(1.5, s * 0.05);
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, s * 0.035);
  for (let i = 0; i < 4; i += 1) {
    const a = time * 1.2 + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.22, a, a + 0.9);
    ctx.stroke();
  }
  ctx.fillStyle = '#f2fffc';
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.12);
  ctx.lineTo(cx + s * 0.08, cy);
  ctx.lineTo(cx, cy + s * 0.12);
  ctx.lineTo(cx - s * 0.08, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A column of teal light rising from the beacon, seen above the walls from far away. */
export function drawBeaconBeam(ctx, cx, cy, s, time, strength = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const height = s * 7;
  const width = s * (0.5 + Math.sin(time * 2) * 0.05);
  const beam = ctx.createLinearGradient(cx, cy, cx, cy - height);
  beam.addColorStop(0, withAlpha(PALETTE.exit, 0.55 * strength));
  beam.addColorStop(1, withAlpha(PALETTE.exit, 0));
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - width * 0.5, cy);
  ctx.lineTo(cx - width * 0.25, cy - height);
  ctx.lineTo(cx + width * 0.25, cy - height);
  ctx.lineTo(cx + width * 0.5, cy);
  ctx.closePath();
  ctx.fill();
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 2.2);
  halo.addColorStop(0, withAlpha(PALETTE.exit, 0.35 * strength));
  halo.addColorStop(1, withAlpha(PALETTE.exit, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawGate(ctx, x, y, s, color, horizontalPassage) {
  const main = color === 'brass' ? PALETTE.brass : PALETTE.jade;
  const dark = color === 'brass' ? PALETTE.brassDark : PALETTE.jadeDark;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(x, y, s, s);
  ctx.fillStyle = main;
  ctx.strokeStyle = dark;
  ctx.lineWidth = Math.max(1, s * 0.04);
  const bars = 4;
  for (let i = 0; i < bars; i += 1) {
    const t = (i + 0.5) / bars;
    if (horizontalPassage) {
      ctx.fillRect(x + s * 0.2, y + s * t - s * 0.045, s * 0.6, s * 0.09);
    } else {
      ctx.fillRect(x + s * t - s * 0.045, y + s * 0.2, s * 0.09, s * 0.6);
    }
  }
  if (horizontalPassage) {
    ctx.fillRect(x + s * 0.18, y + s * 0.06, s * 0.08, s * 0.88);
    ctx.fillRect(x + s * 0.74, y + s * 0.06, s * 0.08, s * 0.88);
  } else {
    ctx.fillRect(x + s * 0.06, y + s * 0.18, s * 0.88, s * 0.08);
    ctx.fillRect(x + s * 0.06, y + s * 0.74, s * 0.88, s * 0.08);
  }
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s / 2, s * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s / 2 - s * 0.03, s * 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + s / 2 - s * 0.015, y + s / 2, s * 0.03, s * 0.07);
  ctx.restore();
}

export function drawChalkMark(ctx, cx, cy, s, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha * 0.85;
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.24, 0.2, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.12, cy - s * 0.12);
  ctx.lineTo(cx + s * 0.12, cy + s * 0.12);
  ctx.moveTo(cx + s * 0.12, cy - s * 0.12);
  ctx.lineTo(cx - s * 0.12, cy + s * 0.12);
  ctx.stroke();
  ctx.restore();
}

/** Tool icons for the side panel, drawn in a box of size s centred at (cx, cy). */
export function drawToolIcon(ctx, name, cx, cy, s, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, s * 0.08);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (name === 'pick') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, s * 0.34);
    ctx.lineTo(s * 0.18, -s * 0.14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, -s * 0.36);
    ctx.quadraticCurveTo(s * 0.26, -s * 0.3, s * 0.38, s * 0.04);
    ctx.stroke();
  } else if (name === 'flare') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.06, s * 0.36);
    ctx.lineTo(s * 0.02, -s * 0.02);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(s * 0.06 + Math.cos(a) * s * 0.1, -s * 0.16 + Math.sin(a) * s * 0.1);
      ctx.lineTo(s * 0.06 + Math.cos(a) * s * 0.24, -s * 0.16 + Math.sin(a) * s * 0.24);
      ctx.stroke();
    }
  } else if (name === 'echo') {
    ctx.beginPath();
    ctx.arc(-s * 0.28, 0, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.arc(-s * 0.28, 0, s * 0.18 * i, -0.75, 0.75);
      ctx.stroke();
    }
  } else if (name === 'chalk') {
    ctx.rotate(-0.7);
    ctx.fillRect(-s * 0.32, -s * 0.09, s * 0.5, s * 0.18);
    ctx.rotate(0.7);
    ctx.beginPath();
    ctx.moveTo(s * 0.12, s * 0.3);
    ctx.lineTo(s * 0.38, s * 0.3);
    ctx.stroke();
  }
  ctx.restore();
}

/** A five-point star: a rating star (gold, or empty), or with `color` a map marker such as the exit. */
export function drawStar(ctx, cx, cy, r, filled, color = null) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = color ?? (filled ? PALETTE.star : PALETTE.starEmpty);
  ctx.fill();
  if (filled && !color) {
    ctx.strokeStyle = '#a8741a';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.stroke();
  }
  ctx.restore();
}

/** A flame icon for the oil gauge. */
export function drawFlame(ctx, cx, cy, s, time = 0) {
  const f = 1 + Math.sin(time * 12) * 0.06;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, f);
  ctx.fillStyle = PALETTE.oil;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.5);
  ctx.quadraticCurveTo(s * 0.38, -s * 0.05, s * 0.22, s * 0.28);
  ctx.quadraticCurveTo(0, s * 0.48, -s * 0.22, s * 0.28);
  ctx.quadraticCurveTo(-s * 0.38, -s * 0.05, 0, -s * 0.5);
  ctx.fill();
  ctx.fillStyle = PALETTE.lanternCore;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.12);
  ctx.quadraticCurveTo(s * 0.16, s * 0.1, 0, s * 0.3);
  ctx.quadraticCurveTo(-s * 0.16, s * 0.1, 0, -s * 0.12);
  ctx.fill();
  ctx.restore();
}
