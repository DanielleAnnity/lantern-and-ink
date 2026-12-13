// The screenshot scenes behind ?shot=play|map|cleared|title. Each plays the real game forward from a
// fresh run of a fixed seed, depth by depth, steered by an autopilot that explores the way a careful
// player does (follow the compass, explore the nearest unknown hall, fetch keys and oil it has seen,
// swing at cracked stone it passes, chalk its junctions, echo in the dark, flare at the Blot), so
// every frame is what a real run looks like, and the same seed always gives the same frame.

import { SCREEN, advanceDepth, enterDepth, startRun, updateGame } from './game-state.js';
import { STEPS4, TILE } from './maze-generator.js';
import { distanceField, traceRoute } from './pathfinding.js';
import { dropChalk, lightFlare, sendEcho, swingPick } from './tools.js';
import { handleEvents } from './feedback.js';
import { updateParticles } from './particles.js';
import { blotDrawPosition } from './blot.js';

const DT = 1 / 60;

/** One decision of the autopilot, made whenever the player stands still. */
export function autopilot(game, memory) {
  const { level, player } = game;
  if (game.screen !== SCREEN.PLAY || player.progress < 1 || game.autoRoute.length > 0) return;
  const here = player.y * level.w + player.x;
  const steps = player.steps;
  const openAround = STEPS4.filter(([dx, dy]) => level.tiles[(player.y + dy) * level.w + player.x + dx] === TILE.FLOOR).length;

  // Tools first: they are what a thoughtful player reaches for.
  for (const [dx, dy] of STEPS4) {
    const index = (player.y + dy) * level.w + player.x + dx;
    if (level.tiles[index] === TILE.CRACKED && player.tools.pick > 0 && !memory.skipCracks.has(index)) {
      const beyond = (player.y + dy * 2) * level.w + player.x + dx * 2;
      if (!level.seen[beyond] || memory.crackSwings < 2) {
        memory.crackSwings += 1;
        swingPick(game, index);
        return;
      }
      memory.skipCracks.add(index);
    }
  }
  if (openAround >= 3 && steps - memory.lastChalk >= 38 && player.chalkLeft > 0 && !level.chalk.includes(here)) {
    memory.lastChalk = steps;
    dropChalk(game);
    return;
  }
  if (level.depth.light.max < 5 && openAround >= 3 && steps - memory.lastEcho >= 34 && player.tools.echo > 0) {
    memory.lastEcho = steps;
    sendEcho(game);
    return;
  }
  if (game.blot && game.blot.awake && game.flare <= 0 && player.tools.flare > 0) {
    const b = blotDrawPosition(game.blot);
    if (Math.hypot(b.x - player.x, b.y - player.y) < 4) {
      lightFlare(game);
      return;
    }
  }

  const canPass = (index) => {
    if (!level.seen[index]) return false;
    const tile = level.tiles[index];
    if (tile === TILE.GATE_BRASS) return player.keys.brass;
    if (tile === TILE.GATE_JADE) return player.keys.jade;
    return tile === TILE.FLOOR && (!level.pools.has(index) || memory.poolTarget === index);
  };
  const field = distanceField(level, here, canPass);
  const exitIndex = level.exit.y * level.w + level.exit.x;
  let target = -1;
  if (field.dist[exitIndex] > 0) target = exitIndex;
  if (target === -1) {
    for (const [index, item] of level.items) {
      if (item.taken || field.dist[index] <= 0) continue;
      const wanted = item.kind === 'key' || (item.kind === 'flask' && player.oil < 55 && field.dist[index] < 22);
      if (wanted && (target === -1 || field.dist[index] < field.dist[target])) target = index;
    }
  }
  if (target === -1) {
    let best = Infinity;
    for (let index = 0; index < level.tiles.length; index += 1) {
      if (field.dist[index] <= 0) continue;
      const x = index % level.w;
      const y = (index - x) / level.w;
      const frontier = STEPS4.some(([dx, dy]) => {
        const n = (y + dy) * level.w + x + dx;
        return !level.seen[n] && level.tiles[n] !== TILE.WALL;
      });
      if (!frontier) continue;
      // Like a player with a compass: nearer is better, and toward the beacon a little better still.
      const score = field.dist[index] + (memory.compass ?? 0.35) * (Math.abs(x - level.exit.x) + Math.abs(y - level.exit.y));
      if (score < best) {
        best = score;
        target = index;
      }
    }
  }
  if (target === -1) {
    for (const [pool, twin] of level.pools) {
      if (level.seen[pool] && !level.seen[twin] && memory.poolTarget !== pool) {
        memory.poolTarget = pool;
        return;
      }
    }
    // Nothing left to explore that we know of: wander to an unvisited seen tile.
    return;
  }
  const route = traceRoute(field, here, target);
  if (!route || route.length < 2) return;
  const next = route[1];
  game.tap = { x: (next % level.w) - player.x, y: Math.floor(next / level.w) - player.y };
}

function newMemory() {
  return { lastChalk: 0, lastEcho: -40, crackSwings: 0, skipCracks: new Set(), poolTarget: -1 };
}

const silent = { play() {}, setAmbient() {}, stopAmbient() {}, unlock() {}, toggleMute() {}, muted: true };

/** Play the current depth with the autopilot until `until(game)` holds or `seconds` pass. */
function playFor(game, kit, seconds, until = () => false) {
  const memory = kit.memory;
  for (let t = 0; t < seconds; t += DT) {
    autopilot(game, memory);
    updateGame(game, DT);
    handleEvents(game, kit.context);
    updateParticles(kit.context.particles, DT);
    if (until(game)) return true;
    if (game.screen === SCREEN.CLEARED) return true;
  }
  return false;
}

/** Clear depths until the run reaches `depthIndex`, leaving its card dismissed and play under way. */
function descendTo(game, kit, depthIndex) {
  while (game.depthIndex < depthIndex) {
    enterDepth(game);
    kit.memory = newMemory();
    playFor(game, kit, 600);
    advanceDepth(game);
  }
  enterDepth(game);
  kit.memory = newMemory();
}

/**
 * Stage scene `name` on `game` with the shared `particles` and `records`. Returns what main.js
 * should show: the screen is already set on the game.
 */
export function stageShot(name, game, particles, records) {
  const kit = { memory: newMemory(), context: { audio: silent, particles, records } };
  // Seed 81 is a descent that ends well: the Heart of Ink cleared with all three stars.
  startRun(game, name === 'map' ? 2718 : 81);
  if (name === 'title') {
    // A whole descent first, so the title shows the stars and best time it earned.
    descendTo(game, kit, 7);
    playFor(game, kit, 600);
    advanceDepth(game);
    handleEvents(game, kit.context);
    game.seed = 5150;
    game.screen = SCREEN.TITLE;
    game.time = 2.2;
    return;
  }
  if (name === 'cleared') {
    descendTo(game, kit, 7);
    playFor(game, kit, 600);
    // Let the stars land.
    for (let t = 0; t < 2.4; t += DT) {
      updateGame(game, DT);
      handleEvents(game, kit.context);
      updateParticles(particles, DT);
    }
    return;
  }
  if (name === 'map') {
    descendTo(game, kit, 7);
    playFor(game, kit, 600, (g) => g.player.steps >= 150 && g.level.seen[g.level.exit.y * g.level.w + g.level.exit.x] === 1);
    game.screen = SCREEN.MAP;
    game.toasts = [];
    return;
  }
  // The cover: the Blot's Den on a run where the player found a good line. A flare has just been lit
  // and drives the Blot back into the light, the beacon stands in sight, and the map is half inked.
  startRun(game, 1129);
  descendTo(game, kit, 6);
  playFor(game, kit, 600, (g) => {
    const { level, player, blot } = g;
    if (player.progress < 1 || g.flare <= 0 || g.flare > 5 || !blot || !blot.awake) return false;
    const b = blotDrawPosition(blot);
    const near = Math.hypot(b.x - player.x, b.y - player.y);
    const blotLit = level.lit[Math.round(b.y) * level.w + Math.round(b.x)] > 0;
    const exitIndex = level.exit.y * level.w + level.exit.x;
    const beaconInView = level.seen[exitIndex] === 1 && Math.abs(level.exit.x - player.x) <= 9 && Math.abs(level.exit.y - player.y) <= 7;
    return blotLit && near >= 2 && near <= 5 && beaconInView;
  });
}
