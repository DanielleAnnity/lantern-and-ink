// Best times and stars, kept in the browser's local storage so a run has something to beat.

const STORAGE_KEY = 'lantern-and-ink/records/v1';

function emptyRecords() {
  return { depths: {}, bestRun: null, runs: 0 };
}

export function loadRecords() {
  try {
    const text = window.localStorage.getItem(STORAGE_KEY);
    if (!text) return emptyRecords();
    const parsed = JSON.parse(text);
    return { ...emptyRecords(), ...parsed };
  } catch {
    return emptyRecords();
  }
}

export function saveRecords(records) {
  if (records.ephemeral) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Private windows may refuse storage; the game plays on without records.
  }
}

/** Record a cleared depth; returns which bests it beat (time, steps) and the previous best time. */
export function recordDepth(records, result) {
  const key = String(result.depthIndex);
  const previous = records.depths[key] ?? null;
  const beat = {
    time: !previous || result.time < previous.time,
    steps: !previous || result.steps < previous.steps,
    previousTime: previous ? previous.time : null,
  };
  records.depths[key] = {
    time: previous ? Math.min(previous.time, result.time) : result.time,
    steps: previous ? Math.min(previous.steps, result.steps) : result.steps,
    stars: previous ? Math.max(previous.stars, result.stars) : result.stars,
  };
  saveRecords(records);
  return beat;
}

export function recordRun(records, run) {
  records.runs += 1;
  const better = !records.bestRun || run.time < records.bestRun.time;
  if (better) records.bestRun = { time: run.time, stars: run.stars, seed: run.seed };
  saveRecords(records);
  return better;
}
