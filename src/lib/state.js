// What the extension remembers between two openings. It stays on the device,
// in the extension's own storage, and nothing is ever sent anywhere.
//
// Stored data is never trusted: it may come from an older version, or have been
// damaged. sanitizeState() rebuilds it field by field, so that one bad value
// costs that value and not the whole collection.

import { COINS, FIRST_COIN } from './coins.js';
import { HISTORY_SIZE, RESULTS, emptyStats, emptyStreak } from './stats.js';

/** @typedef {import('./stats.js').Stats} Stats */
/** @typedef {{ enabled: boolean, heads: string, tails: string }} Decision */
/**
 * @typedef {object} State
 * @property {number} version Format of the stored data, for future migrations.
 * @property {Stats} stats Can be reset by the user.
 * @property {string[]} unlocked Ids of the coins in the collection.
 * @property {string[]} fresh Among them, those won since the collection was last opened.
 * @property {Record<string, number>} coinFlips Flips made with each coin; never reset.
 * @property {string} selectedCoin
 * @property {boolean} sound
 * @property {Decision} decision
 */

const STORAGE_KEY = 'state';
const FORMAT_VERSION = 1;

/** Longest option that the user can write, in characters. Same as maxlength in popup.html. */
export const OPTION_LENGTH = 30;

const isObject = (value) => typeof value === 'object' && value !== null;

/** @returns {number} The value if it is a usable counter, else 0. */
const toCount = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : 0);

/** @returns {string} At most OPTION_LENGTH characters, never cutting an emoji in half. */
const toOption = (value) => (typeof value === 'string' ? [...value].slice(0, OPTION_LENGTH).join('') : '');

/** @returns {import('./stats.js').Streak} */
function toStreak(value) {
  const count = toCount(value?.count);
  const isValid = count > 0 && (value.side === 'heads' || value.side === 'tails');
  return isValid ? { side: value.side, count } : emptyStreak();
}

/** @returns {Stats} */
function toStats(value) {
  if (!isObject(value)) return emptyStats();
  const history = Array.isArray(value.history) ? value.history : [];
  const streak = toStreak(value.streak);
  const best = toStreak(value.best);
  return {
    heads: toCount(value.heads),
    tails: toCount(value.tails),
    edges: toCount(value.edges),
    streak,
    best: best.count >= streak.count ? best : { ...streak },
    history: history.filter((result) => RESULTS.includes(result)).slice(0, HISTORY_SIZE),
  };
}

/**
 * Turns anything into a valid state. Unknown fields are dropped, bad values are
 * replaced by their default.
 *
 * @param {unknown} raw
 * @returns {State}
 */
export function sanitizeState(raw) {
  const source = isObject(raw) ? raw : {};
  const owned = Array.isArray(source.unlocked) ? source.unlocked : [];
  const fresh = Array.isArray(source.fresh) ? source.fresh : [];
  const unlocked = COINS.map(({ id }) => id).filter((id) => id === FIRST_COIN || owned.includes(id));
  const flips = isObject(source.coinFlips) ? source.coinFlips : {};
  return {
    version: FORMAT_VERSION,
    stats: toStats(source.stats),
    unlocked,
    fresh: unlocked.filter((id) => id !== FIRST_COIN && fresh.includes(id)),
    coinFlips: Object.fromEntries(COINS.map(({ id }) => [id, toCount(flips[id])])),
    selectedCoin: unlocked.includes(source.selectedCoin) ? source.selectedCoin : FIRST_COIN,
    sound: source.sound !== false,
    decision: {
      enabled: source.decision?.enabled === true,
      heads: toOption(source.decision?.heads),
      tails: toOption(source.decision?.tails),
    },
  };
}

/**
 * @param {State} state
 * @returns {number} Flips made since the installation. Unlike the statistics it cannot
 *   be reset, so resetting them does not lose the progress towards the next coin.
 */
export function lifetimeFlips(state) {
  return Object.values(state.coinFlips).reduce((sum, count) => sum + count, 0);
}

/** @returns {Promise<State>} The saved state, or a new one if there is none or it cannot be read. */
export async function loadState() {
  try {
    const stored = await browser.storage.local.get(STORAGE_KEY);
    return sanitizeState(stored[STORAGE_KEY]);
  } catch (error) {
    console.error('Could not read the saved state', error);
    return sanitizeState(null);
  }
}

/**
 * @param {State} state
 * @returns {Promise<boolean>} Whether the state was saved.
 */
export async function saveState(state) {
  try {
    await browser.storage.local.set({ [STORAGE_KEY]: state });
    return true;
  } catch (error) {
    console.error('Could not save the state', error);
    return false;
  }
}
