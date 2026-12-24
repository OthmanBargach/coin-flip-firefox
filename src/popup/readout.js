// What is written under the coin: the outcome of the flip in big letters, then a box
// that shows one of three things.
//   progress   the run or a comment, the latest results, the next coin to win
//   options    the two choices typed by the user
//   prize      the coin that was just won, until the next flip
// This file only draws. When to draw what is decided in popup.js.

import { assert } from '../lib/assert.js';
import { COINS, coinById, nextCoin, progressTo } from '../lib/coins.js';
import { formatNumber, t, tn } from '../lib/i18n.js';
import { lifetimeFlips } from '../lib/state.js';
import { streakOdds } from '../lib/stats.js';
import { createEmblem } from './coin.js';
import { byId, createNode, createSymbol, fitFontSize, isMotionReduced } from './dom.js';

/** @typedef {import('../lib/coins.js').Coin} Coin */
/** @typedef {import('../lib/random.js').Result} Result */
/** @typedef {import('../lib/state.js').State} State */
/** @typedef {import('../lib/stats.js').Streak} Streak */

/** Results shown as dots. Same number as in the comment of .history, in popup.css. */
const SLOTS = 18;

/** A run is worth mentioning from this length on. */
const HOT_STREAK = 3;

/**
 * Room for the outcome, and the font sizes to choose from, in pixels. The usual words
 * take the first one; the others are for the options typed by the user.
 */
const OUTCOME_TEXT = Object.freeze({ sizes: [44, 38, 32, 26, 22, 18], width: 300, height: 50 });

/** Size of "Your move!" and "In the air…", which only lead to the outcome. */
const PENDING_SIZE = 26;

const panels = { progress: byId('progress'), options: byId('options'), prize: byId('prize') };
const readout = panels.progress.parentElement;

const ui = {
  outcome: byId('outcome'),
  message: byId('message'),
  history: byId('history'),
  next: { art: byId('next-art'), bar: byId('next-bar'), text: byId('next-text') },
  prize: { art: byId('prize-art'), label: byId('prize-label'), name: byId('prize-name'), reason: byId('prize-reason') },
};

/** @param {'progress' | 'options' | 'prize'} name What the box shows from now on. */
export function showPanel(name) {
  assert(name in panels, `no panel "${name}"`);
  for (const [key, panel] of Object.entries(panels)) panel.hidden = key !== name;
  readout.classList.toggle('is-won', name === 'prize');
}

/** Before the outcome is known. */
export function showPending(text) {
  ui.outcome.textContent = text;
  ui.outcome.dataset.look = 'pending';
  ui.outcome.style.fontSize = `${PENDING_SIZE}px`;
}

/**
 * @param {string} text The side of the coin, or the option that goes with it.
 * @param {Result} result
 */
export function showOutcome(text, result) {
  ui.outcome.textContent = text;
  ui.outcome.dataset.look = result;
  ui.outcome.style.fontSize = `${fitFontSize(text, OUTCOME_TEXT)}px`;
  if (isMotionReduced()) return;
  ui.outcome.animate(
    [{ transform: 'scale(0.6) rotate(-4deg)' }, { transform: 'none' }],
    { duration: 400, easing: 'cubic-bezier(.3,1.9,.5,1)' },
  );
}

/**
 * Writes the first line of the box.
 * @param {string} text
 */
export function showMessage(text) {
  ui.message.textContent = text;
}

/**
 * Writes the run in progress on the first line of the box, with its odds.
 *
 * @param {Streak} streak
 * @returns {boolean} False, and nothing is written, if the run is too short to be mentioned.
 */
export function showStreak({ side, count }) {
  if (count < HOT_STREAK) return false;
  const run = createNode('span', 'is-hot', t('streak', formatNumber(count), t(side)));
  run.prepend(createSymbol('flame', 'flame'));
  ui.message.replaceChildren(run, createNode('span', 'odds', ` · ${t('odds', formatNumber(streakOdds(count)))}`));
  return true;
}

/** @param {Result[]} history Newest first. */
function renderHistory(history) {
  // Oldest on the left: the row fills up from left to right.
  const shown = history.slice(0, SLOTS).toReversed();
  const dots = Array.from({ length: SLOTS }, (_, i) => createNode('i', `dot dot--${shown[i] ?? 'empty'}`));
  if (shown.length > 0) dots[shown.length - 1].classList.add('is-latest');
  ui.history.replaceChildren(...dots);
}

/**
 * @param {HTMLElement} art A .coin-art element.
 * @param {Coin} coin
 */
function drawCoin(art, coin) {
  art.dataset.coin = coin.id;
  art.replaceChildren(createEmblem(coin, 'heads'));
}

/** What there is to win next: a coin for flipping, else what is missing in the collection. */
function renderNext(state) {
  const { unlocked } = state;
  const coin = nextCoin(unlocked);
  const show = (picture, share, text) => {
    drawCoin(ui.next.art, picture);
    ui.next.bar.style.setProperty('--filled', `${Math.round(share * 100)}%`);
    ui.next.text.textContent = text;
  };
  if (coin !== null) {
    const { left, share } = progressTo(coin, lifetimeFlips(state));
    show(coin, share, tn('next', left, t(`coin_${coin.id}`)));
    return;
  }
  const missing = COINS.filter(({ id }) => !unlocked.includes(id));
  const text = missing.length > 0 ? tn('missing', missing.length) : t('allCoins');
  show(missing[0] ?? COINS[0], unlocked.length / COINS.length, text);
}

/** @param {State} state */
export function renderProgress(state) {
  renderHistory(state.stats.history);
  renderNext(state);
}

/** @returns {string} Why a coin was won, in a few words. */
function reasonFor({ unlock }) {
  if (unlock.type === 'flips') return tn('wonFlips', unlock.count);
  return t(unlock.type === 'edge' ? 'wonEdge' : 'wonSeason');
}

/**
 * Fills the panel of the coins that were just won.
 * @param {string[]} ids The first one is drawn; there is rarely another.
 */
export function renderPrize(ids) {
  assert(ids.length > 0, 'no coin was won');
  const [coin, ...others] = ids.map(coinById);
  drawCoin(ui.prize.art, coin);
  ui.prize.label.textContent = others.length > 0 ? tn('newCoins', ids.length) : t('newCoin');
  ui.prize.name.textContent = t(`coin_${coin.id}`);
  ui.prize.reason.textContent = others.length > 0
    ? t('newCoinsRest', others.map(({ id }) => t(`coin_${id}`)).join(', '))
    : reasonFor(coin);
}
