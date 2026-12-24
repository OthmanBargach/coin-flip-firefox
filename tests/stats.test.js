import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HISTORY_SIZE, emptyStats, recordFlip, streakOdds, totalFlips } from '../src/lib/stats.js';

const play = (...results) => results.reduce(recordFlip, emptyStats());

test('each flip is counted once, on its own side', () => {
  const stats = play('heads', 'tails', 'tails', 'edge');
  assert.deepEqual([stats.heads, stats.tails, stats.edges, totalFlips(stats)], [1, 2, 1, 4]);
});

test('a run grows, breaks on the other side, and the best one is kept', () => {
  const stats = play('heads', 'heads', 'heads', 'tails');
  assert.deepEqual(stats.streak, { side: 'tails', count: 1 });
  assert.deepEqual(stats.best, { side: 'heads', count: 3 });
});

test('landing on the edge breaks a run', () => {
  assert.deepEqual(play('heads', 'heads', 'edge').streak, { side: null, count: 0 });
  assert.deepEqual(play('heads', 'heads', 'edge', 'heads').streak, { side: 'heads', count: 1 });
});

test('the history keeps the latest results, newest first', () => {
  const stats = play(...Array(HISTORY_SIZE + 5).fill('heads'), 'tails');
  assert.equal(stats.history.length, HISTORY_SIZE);
  assert.deepEqual(stats.history.slice(0, 2), ['tails', 'heads']);
});

test('recording a flip does not modify the previous statistics', () => {
  const before = play('heads', 'heads');
  const copy = structuredClone(before);
  recordFlip(recordFlip(before, 'heads'), 'tails');
  assert.deepEqual(before, copy);
});

test('an unknown result is refused instead of being counted', () => {
  assert.throws(() => recordFlip(emptyStats(), 'side'), /unknown result/);
  assert.throws(() => recordFlip(emptyStats(), undefined), /unknown result/);
});

test('the odds double with each flip of a run', () => {
  assert.deepEqual([1, 2, 5, 40].map(streakOdds), [2, 4, 32, 1_099_511_627_776]);
  assert.throws(() => streakOdds(-1), /whole length/);
});
