// The Collection tab: one card per coin, in two groups. The cards of the coins still
// to be won show a silhouette; when clicked, they turn over and say how to win it.
//
// The cards are created once and then updated in place, so that the keyboard
// focus stays on the card the user has just picked.

import { assert } from '../lib/assert.js';
import { COINS, isWonByFlipping, progressTo, wearOf } from '../lib/coins.js';
import { formatNumber, t, tn } from '../lib/i18n.js';
import { lifetimeFlips } from '../lib/state.js';
import { createEmblem } from './coin.js';
import { byId, createNode, isMotionReduced } from './dom.js';

/** @typedef {import('../lib/coins.js').Coin} Coin */
/** @typedef {import('../lib/state.js').State} State */
/**
 * @typedef {object} CardNodes
 * @property {HTMLButtonElement} card
 * @property {HTMLElement} art
 * @property {HTMLElement} how How to win the coin, on the back of the card.
 * @property {HTMLElement} bar
 * @property {HTMLElement} note
 * @property {HTMLElement} badge
 */

const groups = [
  { cards: byId('cards-flips'), count: byId('count-flips'), coins: COINS.filter(isWonByFlipping) },
  { cards: byId('cards-luck'), count: byId('count-luck'), coins: COINS.filter((coin) => !isWonByFlipping(coin)) },
];

/** @type {Map<string, CardNodes>} The nodes of each card, by coin id. */
const cards = new Map();

/** Id of the coin whose card is turned over, or ''. */
let turned = '';

/** @returns {CardNodes} */
function createCard(coin) {
  const card = createNode('button', 'card raised');
  const art = createNode('span', 'coin-art');
  const how = createNode('span', 'card-how');
  const name = createNode('span', 'card-name', t(`coin_${coin.id}`));
  const bar = createNode('span', 'bar');
  const note = createNode('span', 'card-note');
  const badge = createNode('span', 'card-badge');
  card.type = 'button';
  art.dataset.coin = coin.id;
  art.append(createEmblem(coin, 'heads'));
  bar.append(createNode('i', ''));
  card.append(art, how, name, bar, note, badge);
  return { card, art, how, bar, note, badge };
}

/**
 * Creates the cards.
 * @param {(coin: Coin) => void} onPick Called with the coin of the card that is clicked, even if locked.
 */
export function buildCollection(onPick) {
  assert(cards.size === 0, 'the collection is built only once');
  for (const group of groups) {
    for (const coin of group.coins) {
      const nodes = createCard(coin);
      nodes.card.addEventListener('click', () => onPick(coin));
      cards.set(coin.id, nodes);
      group.cards.append(nodes.card);
    }
  }
}

/** @returns {string} How to win a coin, for the back of its card. */
function howToWin({ id, unlock }, flips) {
  if (unlock.type === 'flips') return tn('toGo', progressTo({ unlock }, flips).left);
  return t(unlock.type === 'edge' ? 'howEdge' : `how_${id}`);
}

/** @returns {string} The same in two or three words, below its name. */
function shortNote({ id, unlock }, flips) {
  if (unlock.type === 'flips') return `${formatNumber(Math.min(flips, unlock.count))} / ${formatNumber(unlock.count)}`;
  return t(unlock.type === 'edge' ? 'whenEdge' : `when_${id}`);
}

/** Draws the card of a coin to be won, on the side that is up. */
function renderLocked(coin, flips) {
  const { card, art, how, bar, note, badge } = cards.get(coin.id);
  const isTurned = turned === coin.id;
  const hasBar = coin.unlock.type === 'flips';
  how.textContent = howToWin(coin, flips);
  note.textContent = shortNote(coin, flips);
  if (hasBar) bar.firstElementChild.style.setProperty('--filled', `${Math.round(progressTo(coin, flips).share * 100)}%`);
  how.hidden = !isTurned;
  art.hidden = isTurned;
  note.hidden = isTurned;
  bar.hidden = isTurned || !hasBar;
  badge.hidden = true;
  card.classList.toggle('has-bar', hasBar);
  card.removeAttribute('aria-pressed');
  card.setAttribute('aria-label', t('cardToWin', t(`coin_${coin.id}`), how.textContent));
}

/** Draws the card of a coin of the user. */
function renderOwned(coin, { state, news }) {
  const { card, art, how, bar, note, badge } = cards.get(coin.id);
  const flips = state.coinFlips[coin.id];
  const isInHand = state.selectedCoin === coin.id;
  const isNew = news.includes(coin.id) && !isInHand;
  art.style.setProperty('--wear', wearOf(flips).toFixed(3));
  note.textContent = flips > 0 ? tn('flips', flips) : t('unused');
  badge.textContent = t(isInHand ? 'inHand' : 'isNew');
  badge.classList.toggle('is-new', isNew);
  badge.hidden = !isInHand && !isNew;
  art.hidden = false;
  note.hidden = false;
  how.hidden = true;
  bar.hidden = true;
  card.classList.remove('has-bar');
  card.setAttribute('aria-pressed', String(isInHand));
  card.setAttribute('aria-label', [t(`coin_${coin.id}`), note.textContent, ...(isNew ? [t('isNew')] : [])].join(', '));
}

/**
 * Brings the cards up to date.
 * @param {State} state
 * @param {string[]} news Ids of the coins to point out as new.
 */
export function renderCollection(state, news) {
  const flips = lifetimeFlips(state);
  for (const coin of COINS) {
    const isOwned = state.unlocked.includes(coin.id);
    cards.get(coin.id).card.classList.toggle('is-locked', !isOwned);
    if (isOwned) renderOwned(coin, { state, news });
    else renderLocked(coin, flips);
  }
  for (const { count, coins } of groups) {
    const owned = coins.filter(({ id }) => state.unlocked.includes(id)).length;
    count.textContent = t('ownedCount', owned, coins.length);
  }
}

/**
 * Turns the card of a coin over, or back. Only one can be turned at a time.
 * @param {Coin | null} coin Null turns them all back.
 */
export function turnCard(coin) {
  const id = coin === null || coin.id === turned ? '' : coin.id;
  turned = id;
  if (coin === null || isMotionReduced()) return;
  cards.get(coin.id).card.animate([{ transform: 'rotateY(90deg)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
}

/** @param {string} id Moves the keyboard focus to the card of this coin. */
export function focusCard(id) {
  cards.get(id).card.focus();
}
