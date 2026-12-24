// Flip statistics. Pure functions: they return new objects and touch nothing else.

import { assert } from './assert.js';

/** @typedef {import('./random.js').Result} Result */
/** @typedef {{ side: 'heads' | 'tails' | null, count: number }} Streak */
/**
 * @typedef {object} Stats
 * @property {number} heads
 * @property {number} tails
 * @property {number} edges
 * @property {Streak} streak The run in progress.
 * @property {Streak} best The longest run so far.
 * @property {Result[]} history Latest results, newest first.
 */

/** Every possible outcome of a flip. */
export const RESULTS = Object.freeze(['heads', 'tails', 'edge']);

/** How many past results are kept and shown. */
export const HISTORY_SIZE = 20;

/** @returns {Streak} */
export function emptyStreak() {
  return { side: null, count: 0 };
}

/** @returns {Stats} */
export function emptyStats() {
  return { heads: 0, tails: 0, edges: 0, streak: emptyStreak(), best: emptyStreak(), history: [] };
}

/**
 * @param {Stats} stats
 * @returns {number} Flips recorded since the last reset.
 */
export function totalFlips(stats) {
  return stats.heads + stats.tails + stats.edges;
}

/**
 * @param {Streak} streak
 * @param {Result} result
 * @returns {Streak} The run after one more flip. Landing on the edge breaks it.
 */
function nextStreak(streak, result) {
  if (result === 'edge') return emptyStreak();
  if (result === streak.side) return { side: result, count: streak.count + 1 };
  return { side: result, count: 1 };
}

/**
 * @param {Stats} stats
 * @param {Result} result
 * @returns {Stats} The statistics after one more flip.
 */
export function recordFlip(stats, result) {
  assert(RESULTS.includes(result), `unknown result "${result}"`);
  const streak = nextStreak(stats.streak, result);
  const next = {
    heads: stats.heads + (result === 'heads' ? 1 : 0),
    tails: stats.tails + (result === 'tails' ? 1 : 0),
    edges: stats.edges + (result === 'edge' ? 1 : 0),
    streak,
    best: streak.count > stats.best.count ? { ...streak } : stats.best,
    history: [result, ...stats.history].slice(0, HISTORY_SIZE),
  };
  assert(totalFlips(next) === totalFlips(stats) + 1, 'a flip must be counted exactly once');
  return next;
}

/**
 * @param {number} count Length of a run.
 * @returns {number} N, where the odds of flipping one given side that many times in a row are 1 in N.
 */
export function streakOdds(count) {
  assert(Number.isInteger(count) && count >= 0, 'a run has a whole length');
  return 2 ** count;
}
