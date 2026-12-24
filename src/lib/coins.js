// The collectible coins: what is struck on them and how to unlock them.
// Their colours live in popup/coin.css, under [data-coin="<id>"].
// Their names live in _locales/, under coin_<id>.

import { assert } from './assert.js';

/** @typedef {import('./random.js').Result} Result */
/**
 * @typedef {{ type: 'start' } | { type: 'flips', count: number } | { type: 'edge' }
 *   | { type: 'season', season: string }} Unlock
 */
/**
 * @typedef {object} Coin
 * @property {string} id
 * @property {string} heads Symbol on the heads side: the id of a <symbol> in popup.html.
 * @property {string | null} tails Symbol on the tails side, or null for a plain "1".
 * @property {Unlock} unlock
 */

/** Number of flips after which a coin looks fully worn. */
export const WEAR_FULL = 500;

/** @type {readonly Coin[]} In the order of the collection: those won by flipping come first, one after the other. */
export const COINS = Object.freeze([
  { id: 'gold', heads: 'cat-heads', tails: 'cat-tails', unlock: { type: 'start' } },
  { id: 'silver', heads: 'star', tails: null, unlock: { type: 'flips', count: 10 } },
  { id: 'copper', heads: 'star', tails: null, unlock: { type: 'flips', count: 30 } },
  { id: 'jade', heads: 'tiles', tails: null, unlock: { type: 'flips', count: 75 } },
  { id: 'obsidian', heads: 'gem', tails: null, unlock: { type: 'flips', count: 150 } },
  { id: 'holo', heads: 'sparkle', tails: null, unlock: { type: 'flips', count: 300 } },
  { id: 'winter', heads: 'snowflake', tails: null, unlock: { type: 'season', season: 'winter' } },
  { id: 'valentine', heads: 'heart', tails: null, unlock: { type: 'season', season: 'valentine' } },
  { id: 'easter', heads: 'flower', tails: null, unlock: { type: 'season', season: 'easter' } },
  { id: 'summer', heads: 'sun', tails: null, unlock: { type: 'season', season: 'summer' } },
  { id: 'halloween', heads: 'moon', tails: null, unlock: { type: 'season', season: 'halloween' } },
  { id: 'edge', heads: 'infinity', tails: null, unlock: { type: 'edge' } },
]);

/** The coin everyone starts with. */
export const FIRST_COIN = COINS[0].id;

/**
 * @param {string} id
 * @returns {Coin}
 */
export function coinById(id) {
  const coin = COINS.find((candidate) => candidate.id === id);
  assert(coin !== undefined, `unknown coin "${id}"`);
  return coin;
}

/**
 * @param {Coin} coin
 * @returns {boolean} Whether flipping is enough to win it. The others need a season, or luck.
 */
export function isWonByFlipping({ unlock }) {
  return unlock.type === 'start' || unlock.type === 'flips';
}

/**
 * How far the user is from a coin won by flipping.
 *
 * @param {Coin} coin
 * @param {number} flips Flips made since the installation.
 * @returns {{ left: number, share: number }} Flips still to make, at least 1, and share already made (0 to 1).
 */
export function progressTo({ unlock }, flips) {
  assert(unlock.type === 'flips', 'this coin is not won by flipping');
  return { left: Math.max(1, unlock.count - flips), share: Math.min(1, flips / unlock.count) };
}

/**
 * @param {string[]} owned Ids of the coins already unlocked.
 * @returns {Coin | null} The next coin that flipping will bring, if there is one left.
 */
export function nextCoin(owned) {
  return COINS.find((coin) => coin.unlock.type === 'flips' && !owned.includes(coin.id)) ?? null;
}

/**
 * @param {number} flips How many times the coin was flipped.
 * @returns {number} From 0 (brand new) to 1 (fully worn).
 */
export function wearOf(flips) {
  assert(flips >= 0, 'a coin cannot be flipped a negative number of times');
  return Math.min(1, flips / WEAR_FULL);
}

/**
 * @param {Unlock} unlock
 * @param {{ flips: number, result: Result, season: string | null }} context
 * @returns {boolean}
 */
function isEarned(unlock, { flips, result, season }) {
  switch (unlock.type) {
    case 'start': return true;
    case 'flips': return flips >= unlock.count;
    case 'edge': return result === 'edge';
    case 'season': return season === unlock.season;
    default: throw new Error(`Unknown unlock rule "${unlock.type}"`);
  }
}

/**
 * Coins won by the flip that just landed.
 *
 * @param {string[]} owned Ids of the coins already unlocked.
 * @param {{ flips: number, result: Result, season: string | null }} context
 *   Flips made since the installation, latest result and season of the day.
 * @returns {string[]} Ids of the new coins.
 */
export function newlyUnlocked(owned, context) {
  return COINS
    .filter((coin) => !owned.includes(coin.id) && isEarned(coin.unlock, context))
    .map((coin) => coin.id);
}
