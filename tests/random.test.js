import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EDGE_CHANCE, randomFloat, randomInt, tossResult } from '../src/lib/random.js';

const MAX_DRAW = 2 ** 32 - 1;

/** Makes the generator return the given 32-bit draws, one after the other. */
function forceDraws(context, draws) {
  let next = 0;
  context.mock.method(crypto, 'getRandomValues', (array) => {
    array[0] = draws[next];
    next += 1;
    return array;
  });
}

test('randomFloat covers 0 (included) to 1 (excluded)', (context) => {
  forceDraws(context, [0, MAX_DRAW]);
  assert.equal(randomFloat(), 0);
  assert.ok(randomFloat() < 1);
});

test('randomInt reaches both bounds and never leaves them', (context) => {
  forceDraws(context, [0, MAX_DRAW]);
  assert.equal(randomInt(4, 6), 4);
  assert.equal(randomInt(4, 6), 6);
});

test('randomInt refuses bounds that make no sense', () => {
  assert.throws(() => randomInt(2, 1), /min <= max/);
  assert.throws(() => randomInt(0, 1.5), /integers/);
  assert.throws(() => randomInt(0, undefined), /integers/);
});

test('the coin lands on its edge for exactly one draw in a thousand', (context) => {
  const lastEdge = Math.ceil(EDGE_CHANCE * 2 ** 32) - 1;
  forceDraws(context, [lastEdge, lastEdge + 1, 0]);
  assert.equal(tossResult(), 'edge');
  assert.equal(tossResult(), 'heads');
});

test('heads and tails share the other draws in two equal halves', (context) => {
  const half = 2 ** 31;
  forceDraws(context, [MAX_DRAW, 0, MAX_DRAW, half - 1, MAX_DRAW, half, MAX_DRAW, MAX_DRAW]);
  assert.deepEqual([tossResult(), tossResult(), tossResult(), tossResult()], ['heads', 'heads', 'tails', 'tails']);
});

test('over many real flips, neither side is favoured', () => {
  const flips = 200_000;
  const counts = { heads: 0, tails: 0, edge: 0 };
  for (let i = 0; i < flips; i += 1) counts[tossResult()] += 1;
  // Six standard deviations: a fair coin fails this about once in 500 million runs.
  const deviation = Math.sqrt(flips) / 2;
  assert.ok(Math.abs(counts.heads - counts.tails) / 2 < 6 * deviation, JSON.stringify(counts));
  assert.ok(counts.edge > 80 && counts.edge < 320, JSON.stringify(counts));
});
