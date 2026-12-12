// The run is timed and counted: a clock per depth and for the whole descent, steps against the par
// route, penalties for a guttered lantern or a Blot's touch, and up to three stars a depth.

export function createClock() {
  return { depth: 0, run: 0, penalty: 0, running: false };
}

export function tickClock(clock, dt) {
  if (!clock.running) return;
  clock.depth += dt;
  clock.run += dt;
}

/** Add seconds to both clocks: the cost of a mistake. */
export function addPenalty(clock, seconds) {
  clock.depth += seconds;
  clock.run += seconds;
  clock.penalty += seconds;
}

/** "1:07.3", or "12:07" for long runs when `short` is set. */
export function formatTime(seconds, short = false) {
  const s = Math.max(0, seconds);
  const minutes = Math.floor(s / 60);
  const rest = s - minutes * 60;
  if (short && minutes >= 10) return `${minutes}:${String(Math.floor(rest)).padStart(2, '0')}`;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return `${minutes}:${String(whole).padStart(2, '0')}.${tenth}`;
}

/**
 * Stars for a cleared depth: one for reaching the beacon, one for walking within a third of par,
 * one for beating the par time. Returns the count and a line for each.
 */
export function scoreDepth({ steps, par, time, parTime }) {
  const lines = [
    { label: 'Reached the beacon', earned: true },
    { label: `Steps within ${Math.round(par * 1.35)} (par ${par})`, earned: steps <= Math.round(par * 1.35) },
    { label: `Time under ${formatTime(parTime)}`, earned: time <= parTime },
  ];
  return { stars: lines.filter((l) => l.earned).length, lines };
}

/** A title for a whole run, from the stars it earned out of 24. */
export function runTitle(stars, max) {
  const share = stars / max;
  if (share >= 0.95) return 'Master Cartographer';
  if (share >= 0.8) return 'Lamplighter';
  if (share >= 0.6) return 'Pathfinder';
  if (share >= 0.4) return 'Wanderer';
  return 'Lost Soul';
}
