import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COINS, FIRST_COIN } from '../src/lib/coins.js';
import { OPTION_LENGTH, lifetimeFlips, loadState, sanitizeState, saveState } from '../src/lib/state.js';
import { emptyStats, recordFlip } from '../src/lib/stats.js';

const FRESH = sanitizeState(undefined);

/** Replaces the storage of the browser for one test. */
function fakeStorage(context, area) {
  globalThis.browser = { storage: { local: area } };
  context.mock.method(console, 'error', () => {});
  context.after(() => delete globalThis.browser);
}

test('the first start gives one coin, sound on, and no flips', () => {
  assert.deepEqual(FRESH.unlocked, [FIRST_COIN]);
  assert.equal(FRESH.selectedCoin, FIRST_COIN);
  assert.equal(FRESH.sound, true);
  assert.equal(lifetimeFlips(FRESH), 0);
});

test('a valid state goes through unchanged', () => {
  const state = {
    ...FRESH,
    stats: ['heads', 'heads', 'tails', 'edge', 'tails'].reduce(recordFlip, emptyStats()),
    unlocked: [FIRST_COIN, 'silver', 'edge'],
    fresh: ['edge'],
    coinFlips: { ...FRESH.coinFlips, gold: 12, silver: 3 },
    selectedCoin: 'silver',
    sound: false,
    decision: { enabled: true, heads: 'Pizza', tails: 'Sushi 🍣' },
  };
  assert.deepEqual(sanitizeState(JSON.parse(JSON.stringify(state))), state);
});

test('whatever is stored, the result is a usable state', () => {
  const garbage = [null, undefined, 0, -1, 1.5, Number.NaN, Infinity, '', 'x', true, [], [null], {}, { side: 'x', count: 9 }, () => {}];
  const fields = ['stats', 'unlocked', 'fresh', 'coinFlips', 'selectedCoin', 'decision', 'version'];
  const parts = ['heads', 'tails', 'edges', 'streak', 'best', 'history'];
  // Texts are valid options, and true a valid switch: they are not garbage in "decision".
  const neverValid = garbage.filter((value) => typeof value !== 'string' && value !== true);
  const states = [
    ...garbage,
    ...garbage.flatMap((value) => fields.map((field) => ({ [field]: value }))),
    ...garbage.flatMap((value) => parts.map((part) => ({ stats: { [part]: value } }))),
    ...garbage.map((value) => ({ coinFlips: { gold: value } })),
    ...neverValid.map((value) => ({ decision: { enabled: value, heads: value, tails: value } })),
  ];
  for (const raw of states) assert.deepEqual(sanitizeState(raw), FRESH, JSON.stringify(raw));
});

test('one bad value does not cost the rest', () => {
  const state = sanitizeState({ stats: { heads: 7, tails: 'many', history: ['heads', 'x', 'edge'] }, unlocked: ['jade', 'plastic', 'jade'] });
  assert.deepEqual([state.stats.heads, state.stats.tails, state.stats.history], [7, 0, ['heads', 'edge']]);
  assert.deepEqual(state.unlocked, [FIRST_COIN, 'jade']);
});

test('a coin that is not owned cannot be selected', () => {
  assert.equal(sanitizeState({ selectedCoin: 'jade' }).selectedCoin, FIRST_COIN);
  assert.equal(sanitizeState({ selectedCoin: 'jade', unlocked: ['jade'] }).selectedCoin, 'jade');
});

test('only a coin of the user can be new, and never the first one', () => {
  const { fresh } = sanitizeState({ unlocked: ['silver'], fresh: ['silver', 'jade', FIRST_COIN, 'plastic', 'silver'] });
  assert.deepEqual(fresh, ['silver']);
});

test('data saved before the new coins were pointed out is still valid', () => {
  const older = { ...FRESH, unlocked: [FIRST_COIN, 'silver'], coinFlips: { ...FRESH.coinFlips, gold: 12 } };
  delete older.fresh;
  assert.deepEqual(sanitizeState(older), { ...older, fresh: [] });
});

test('names that exist on every object are not mistaken for data', () => {
  const raw = JSON.parse('{"__proto__": {"sound": false}, "coinFlips": {"__proto__": {"gold": 9}}, "selectedCoin": "constructor"}');
  assert.deepEqual(sanitizeState(raw), FRESH);
  assert.equal({}.sound, undefined);
});

test('options are cut to their maximum length, never through an emoji', () => {
  const { decision } = sanitizeState({ decision: { heads: '🍕'.repeat(40), tails: 'x'.repeat(5000) } });
  assert.equal(decision.heads, '🍕'.repeat(OPTION_LENGTH));
  assert.equal(decision.tails.length, OPTION_LENGTH);
});

test('the state is read back as it was saved', async (context) => {
  let stored = {};
  fakeStorage(context, {
    get: async (key) => ({ [key]: stored[key] }),
    set: async (values) => {
      stored = structuredClone(values);
    },
  });
  const state = { ...FRESH, coinFlips: Object.fromEntries(COINS.map(({ id }, i) => [id, i])) };
  assert.equal(await saveState(state), true);
  assert.deepEqual(await loadState(), state);
});

test('a broken storage is reported, and the game still starts', async (context) => {
  const broken = async () => {
    throw new Error('disk full');
  };
  fakeStorage(context, { get: broken, set: broken });
  assert.deepEqual(await loadState(), FRESH);
  assert.equal(await saveState(FRESH), false);
});
