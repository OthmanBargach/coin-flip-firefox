import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { COINS, FIRST_COIN, WEAR_FULL, coinById, isWonByFlipping, newlyUnlocked, nextCoin, progressTo, wearOf } from '../src/lib/coins.js';

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const ALL = COINS.map(({ id }) => id);

test('every coin has its own id, colours and symbols', () => {
  const css = read('popup/coin.css');
  const html = read('popup/popup.html');
  assert.equal(new Set(ALL).size, COINS.length);
  for (const { id, heads, tails } of COINS) {
    assert.ok(css.includes(`[data-coin="${id}"]`), `no palette for "${id}" in coin.css`);
    for (const symbol of [heads, tails].filter((name) => name !== null)) {
      assert.ok(html.includes(`<symbol id="${symbol}"`), `no symbol "${symbol}" in popup.html`);
    }
  }
});

test('coins are won by flipping, exactly at the announced number', () => {
  const at = (flips) => newlyUnlocked([FIRST_COIN], { flips, result: 'heads', season: null });
  assert.deepEqual(at(9), []);
  assert.deepEqual(at(10), ['silver']);
  assert.deepEqual(at(75), ['silver', 'copper', 'jade']);
});

test('the edge and the seasons give their own coin, and nothing else', () => {
  const won = (result, season) => newlyUnlocked([FIRST_COIN], { flips: 1, result, season });
  assert.deepEqual(won('edge', null), ['edge']);
  assert.deepEqual(won('tails', 'halloween'), ['halloween']);
  assert.deepEqual(won('tails', null), []);
});

test('a coin is never won twice', () => {
  assert.deepEqual(newlyUnlocked(ALL, { flips: 9999, result: 'edge', season: 'winter' }), []);
});

test('the next coin is the first one that flipping has not brought yet', () => {
  const won = COINS.filter(isWonByFlipping).map(({ id }) => id);
  assert.deepEqual(won, ['gold', 'silver', 'copper', 'jade', 'obsidian', 'holo']);
  won.forEach((id, i) => assert.equal(nextCoin(won.slice(0, i + 1))?.id ?? null, won[i + 1] ?? null, id));
  assert.equal(nextCoin(['gold', 'copper', 'winter', 'edge']).id, 'silver');
});

test('coins won by flipping ask for more and more flips', () => {
  const counts = COINS.filter(({ unlock }) => unlock.type === 'flips').map(({ unlock }) => unlock.count);
  assert.deepEqual(counts, counts.toSorted((a, b) => a - b));
});

test('the progress towards a coin tells what is left, and never less than one flip', () => {
  const jade = coinById('jade');
  assert.deepEqual(progressTo(jade, 0), { left: 75, share: 0 });
  assert.deepEqual(progressTo(jade, 60), { left: 15, share: 0.8 });
  // More flips than needed, without the coin: damaged data. The next flip will bring it.
  assert.deepEqual(progressTo(jade, 500), { left: 1, share: 1 });
  assert.throws(() => progressTo(coinById('edge'), 10), /not won by flipping/);
});

test('wear goes from 0 to 1 and stops there', () => {
  assert.deepEqual([0, WEAR_FULL / 2, WEAR_FULL, WEAR_FULL * 9].map(wearOf), [0, 0.5, 1, 1]);
  assert.throws(() => wearOf(-1), /negative/);
  assert.throws(() => wearOf(Number.NaN), /negative/);
});

test('asking for a coin that does not exist is an error', () => {
  assert.equal(coinById('jade').id, 'jade');
  assert.throws(() => coinById('plastic'), /unknown coin/);
});
