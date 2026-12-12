// The run itself: which screen is showing, the current depth and everything in it, and the rules
// that move between them (title, depth card, play, the beacon's rise, the cleared card, the summary).
// Things that happen are emitted as events; feedback.js turns them into sound, sparks and messages.

import { DEPTHS, DEPTH_COUNT } from './depths.js';
import { buildLevel } from './maze-features.js';
import { createPlayer, updatePlayer } from './player.js';
import { createBlot, updateBlot } from './blot.js';
import { createClock, scoreDepth, tickClock } from './run-clock.js';
import { lanternRadius, mapCoverage, updateVisibility } from './visibility.js';
import { createRng, hashSeed } from './rng.js';

export const SCREEN = Object.freeze({
  TITLE: 'title',
  INTRO: 'intro',
  PLAY: 'play',
  MAP: 'map',
  PAUSE: 'pause',
  EXITING: 'exiting',
  CLEARED: 'cleared',
  SUMMARY: 'summary',
});

const EXIT_RISE_SECONDS = 1.15;

export function createGame() {
  return {
    screen: SCREEN.TITLE,
    screenTime: 0,
    time: 0,
    seed: 0,
    depthIndex: 0,
    level: null,
    player: null,
    blot: null,
    rng: createRng(1),
    clock: createClock(),
    results: [],
    events: [],
    toasts: [],
    flare: 0,
    echo: null,
    fade: 0,
    shake: 0,
    lightRadius: 5,
    autoRoute: [],
    pendingAction: null,
    queuedAfterStep: null,
    intent: null,
    tap: null,
    camera: { x: 0, y: 0, ready: false },
    hoverTile: -1,
    lastResult: null,
  };
}

export function emit(game, type, data = {}) {
  game.events.push({ type, ...data });
}

export function setScreen(game, screen) {
  game.screen = screen;
  game.screenTime = 0;
}

export function startRun(game, seed) {
  game.seed = seed;
  game.results = [];
  game.clock = createClock();
  startDepth(game, 0);
}

export function startDepth(game, index) {
  game.depthIndex = index;
  game.level = buildLevel(game.seed, index);
  game.rng = createRng(hashSeed('blot', game.seed, index));
  game.player = createPlayer(game.level);
  game.blot = game.level.depth.blot ? createBlot(game.level) : null;
  game.clock.depth = 0;
  game.clock.penalty = 0;
  game.clock.running = false;
  game.flare = 0;
  game.echo = null;
  game.autoRoute = [];
  game.pendingAction = null;
  game.queuedAfterStep = null;
  game.toasts = [];
  game.fade = 0;
  game.camera.ready = false;
  refreshLight(game);
  setScreen(game, SCREEN.INTRO);
  emit(game, 'depth-start', { depth: index });
}

/** Recompute the lantern's light after anything that changes it (a step, oil, a flare, a broken wall). */
export function refreshLight(game) {
  const { level, player } = game;
  game.lightRadius = lanternRadius(level.depth, player.oil, game.flare);
  const fresh = updateVisibility(level, player.x, player.y, game.lightRadius);
  if (fresh > 0) emit(game, 'inked', { tiles: fresh });
  return fresh;
}

/** The player stands on the beacon: stop the clock, score the depth, and let the beacon rise. */
export function beginExit(game) {
  const { level, player, clock } = game;
  clock.running = false;
  const coverage = mapCoverage(level);
  const score = scoreDepth({ steps: player.steps, par: level.par, time: clock.depth, parTime: level.parTime });
  const result = {
    depthIndex: game.depthIndex,
    name: DEPTHS[game.depthIndex].name,
    time: clock.depth,
    steps: player.steps,
    par: level.par,
    parTime: level.parTime,
    penalty: clock.penalty,
    coverage,
    stars: score.stars,
    lines: score.lines,
    runTime: clock.run,
  };
  game.results[game.depthIndex] = result;
  game.lastResult = result;
  game.autoRoute = [];
  setScreen(game, SCREEN.EXITING);
  emit(game, 'exit', { x: player.x, y: player.y, result });
}

/** Move on from the cleared card: the next depth, or the run summary after the last. */
export function advanceDepth(game) {
  if (game.depthIndex + 1 >= DEPTH_COUNT) {
    setScreen(game, SCREEN.SUMMARY);
    emit(game, 'run-complete', { results: game.results, time: game.clock.run });
  } else {
    startDepth(game, game.depthIndex + 1);
  }
}

/** Begin play from the depth card (any key, or a click). */
export function enterDepth(game) {
  setScreen(game, SCREEN.PLAY);
}

export function updateGame(game, dt) {
  game.time += dt;
  game.screenTime += dt;
  game.fade = Math.max(0, game.fade - dt * 1.4);
  game.shake = Math.max(0, game.shake - dt * 3);
  if (game.echo) {
    game.echo.age += dt;
    if (game.echo.age > 4) game.echo = null;
  }
  if (game.screen === SCREEN.PLAY || game.screen === SCREEN.MAP) {
    // The clock keeps running while you study the full map: reading it costs time.
    tickClock(game.clock, dt);
    if (game.flare > 0) {
      game.flare = Math.max(0, game.flare - dt);
      if (game.flare === 0) refreshLight(game);
    }
    if (game.screen === SCREEN.PLAY) updatePlayer(game, dt);
    if (game.blot && game.screen === SCREEN.PLAY) updateBlot(game, dt);
    if (game.player.progress >= 1 && game.lightRadius !== lanternRadius(game.level.depth, game.player.oil, game.flare)) refreshLight(game);
  } else if (game.screen === SCREEN.EXITING) {
    if (game.screenTime >= EXIT_RISE_SECONDS) setScreen(game, SCREEN.CLEARED);
  }
  for (const toast of game.toasts) toast.age += dt;
  game.toasts = game.toasts.filter((t) => t.age < t.life);
}

export function totalStars(game) {
  return game.results.reduce((sum, r) => sum + (r ? r.stars : 0), 0);
}
