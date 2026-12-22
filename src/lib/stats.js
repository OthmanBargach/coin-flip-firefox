// Flip statistics and streak tracking.

export const HISTORY_SIZE = 20;

/** Mutates `stats` with the outcome of one flip. */
export function recordFlip(stats, result) {
  stats.total += 1;
  if (result === 'heads') stats.heads += 1;
  else if (result === 'tails') stats.tails += 1;
  else stats.edges += 1;

  if (result === 'edge') {
    stats.streak = { side: null, count: 0 };
  } else if (stats.streak.side === result) {
    stats.streak = { side: result, count: stats.streak.count + 1 };
  } else {
    stats.streak = { side: result, count: 1 };
  }

  if (stats.streak.count > stats.best.count) stats.best = { ...stats.streak };
  stats.history = [result, ...stats.history].slice(0, HISTORY_SIZE);
}

/** Odds of getting `count` times the same given side in a row: 1 in 2^count. */
export function streakOdds(count) {
  return 2 ** count;
}

export function resetStats(stats) {
  Object.assign(stats, {
    total: 0,
    heads: 0,
    tails: 0,
    edges: 0,
    streak: { side: null, count: 0 },
    best: { side: null, count: 0 },
    history: [],
  });
}
