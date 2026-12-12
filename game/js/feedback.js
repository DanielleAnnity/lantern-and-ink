// Turns what happened (game events) into what you feel: a sound, a burst of sparks, a shake, a line
// of text. Kept apart from the rules so the rules stay readable.

import { PALETTE } from './palette.js';
import { burst, ring } from './particles.js';
import { recordDepth, recordRun } from './records.js';
import { TOOL_INFO } from './tools.js';
import { totalStars } from './game-state.js';

export function toast(game, text, color = PALETTE.panelText, life = 2.4) {
  game.toasts = game.toasts.filter((t) => t.text !== text);
  game.toasts.push({ text, color, age: 0, life });
  if (game.toasts.length > 3) game.toasts.shift();
}

export function handleEvents(game, { audio, particles, records }) {
  const events = game.events;
  game.events = [];
  for (const e of events) {
    const cx = (e.x ?? 0) + 0.5;
    const cy = (e.y ?? 0) + 0.5;
    switch (e.type) {
      case 'step':
        audio.play('step');
        if (Math.random() < 0.5) burst(particles, cx, cy + 0.3, { count: 2, color: '#8d93a8', speed: 0.6, life: 0.4, size: 0.04 });
        break;
      case 'bump':
        audio.play('bump');
        game.shake = Math.max(game.shake, 0.25);
        break;
      case 'bump-cracked':
        audio.play('bump');
        toast(game, game.player.tools.pick > 0 ? 'Cracked stone: swing your pick (Q)' : 'Cracked stone, and no pick swings left', PALETTE.panelAccent);
        break;
      case 'gate-locked':
        audio.play('gateLocked');
        toast(game, `A ${e.color} gate. Its key lies somewhere behind you.`, e.color === 'brass' ? PALETTE.brass : PALETTE.jade);
        break;
      case 'gate-open':
        audio.play('gateOpen');
        burst(particles, cx, cy, { count: 18, color: e.color === 'brass' ? PALETTE.brass : PALETTE.jade, speed: 3, glow: true });
        toast(game, `The ${e.color} gate swings open`, e.color === 'brass' ? PALETTE.brass : PALETTE.jade);
        break;
      case 'key':
        audio.play('key');
        ring(particles, cx, cy, { count: 20, color: e.color === 'brass' ? PALETTE.brass : PALETTE.jade, speed: 2.6 });
        toast(game, `${e.color === 'brass' ? 'Brass' : 'Jade'} key found`, e.color === 'brass' ? PALETTE.brass : PALETTE.jade);
        break;
      case 'flask':
        audio.play('flask');
        burst(particles, cx, cy, { count: 16, color: PALETTE.oil, speed: 2, glow: true, rise: 1 });
        toast(game, 'Oil flask: +35 oil', PALETTE.oil);
        break;
      case 'pool':
        audio.play('pool');
        ring(particles, e.fromX + 0.5, e.fromY + 0.5, { count: 18, color: PALETTE.pool, speed: 2 });
        ring(particles, cx, cy, { count: 26, color: PALETTE.pool, speed: 3 });
        toast(game, 'Through the mirror pool', PALETTE.pool);
        break;
      case 'dead-end':
        audio.play('deadEnd');
        toast(game, 'Dead end: marked on your map', PALETTE.panelDim, 1.6);
        break;
      case 'pick-break':
        audio.play('pickBreak');
        game.shake = Math.max(game.shake, 0.7);
        burst(particles, cx, cy, { count: 26, color: '#a59a8f', speed: 4, size: 0.1, gravity: 9, drag: 1 });
        burst(particles, cx, cy, { count: 10, color: '#d9d2c5', speed: 2, size: 0.05 });
        toast(game, 'The cracked wall gives way', PALETTE.panelAccent);
        break;
      case 'pick-miss':
        audio.play('pickMiss');
        toast(game, 'Only cracked stone gives way to the pick', PALETTE.panelDim, 1.6);
        break;
      case 'flare':
        audio.play('flare');
        burst(particles, cx, cy, { count: 40, color: '#ffd9a0', speed: 6, glow: true, life: 1.1 });
        toast(game, 'Flare! The halls blaze with light', PALETTE.lanternCore);
        break;
      case 'echo':
        audio.play('echo');
        toast(game, e.deadEnds > 0 ? `Echo: ${e.deadEnds} dead end${e.deadEnds === 1 ? '' : 's'} nearby, sketched on your map` : 'Echo: the halls nearby are sketched on your map', '#9fd8ff');
        break;
      case 'chalk':
        audio.play('chalk');
        burst(particles, cx, cy, { count: 8, color: PALETTE.chalk, speed: 1.2, size: 0.05 });
        toast(game, 'Chalk mark: you will fall back here', PALETTE.chalk, 1.8);
        break;
      case 'chalk-dup':
        toast(game, 'Already chalked', PALETTE.panelDim, 1.2);
        break;
      case 'tool-empty':
        audio.play('pickMiss');
        toast(game, `No ${TOOL_INFO[e.tool].name.toLowerCase()} left for this depth`, PALETTE.danger, 1.6);
        break;
      case 'gutter':
        audio.play('gutter');
        toast(game, `Your lantern gutters out. +${e.penalty}s, back to your chalk mark`, PALETTE.danger, 3.2);
        break;
      case 'blot-wake':
        audio.play('blotWake');
        toast(game, 'Something stirs in the ink...', PALETTE.blotEye, 3);
        break;
      case 'blot-hunt':
        audio.play('blotHunt');
        toast(game, 'The Blot has heard you', PALETTE.blotEye, 2);
        break;
      case 'caught':
        audio.play('caught');
        game.shake = 1;
        burst(particles, cx, cy, { count: 30, color: PALETTE.blot, speed: 4, size: 0.12 });
        toast(game, `The Blot! -25 oil, +${e.penalty}s, your map is smudged`, PALETTE.blotEye, 3);
        break;
      case 'exit': {
        audio.play('exit');
        ring(particles, cx, cy, { count: 36, color: PALETTE.exit, speed: 5, life: 1.2 });
        burst(particles, cx, cy, { count: 40, color: '#e6fff8', speed: 7, glow: true, life: 1.3 });
        const beat = recordDepth(records, e.result);
        e.result.newBest = beat.time && beat.previousTime !== null;
        e.result.previousBest = beat.previousTime;
        break;
      }
      case 'depth-start':
        audio.setAmbient(e.depth);
        break;
      case 'run-complete':
        audio.play('exit');
        game.newBestRun = recordRun(records, { time: e.time, stars: totalStars(game), seed: game.seed });
        break;
      default:
        break;
    }
  }
}
