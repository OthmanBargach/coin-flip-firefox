// Entry point: loads what was saved, then connects the user's actions to the
// parts of the popup. The rules of the game are in lib/, the drawing is in the
// other files of this folder, and this file is the only one that knows both.

import { assert } from '../lib/assert.js';
import { coinById, newlyUnlocked, wearOf } from '../lib/coins.js';
import { t } from '../lib/i18n.js';
import { randomInt, tossResult } from '../lib/random.js';
import { currentSeason } from '../lib/seasons.js';
import * as sound from '../lib/sound.js';
import { lifetimeFlips, loadState, saveState } from '../lib/state.js';
import { emptyStats, recordFlip } from '../lib/stats.js';
import { animateFlip, buildRim, hurryFlip, landingDelay, renderCoin, setPose } from './coin.js';
import { buildCollection, focusCard, renderCollection, turnCard } from './collection.js';
import { announce, byId, localizePage } from './dom.js';
import { buildEffects, playImpact } from './effects.js';
import { connectKeyboard } from './keyboard.js';
import { connectOptions, markOption, showNote } from './options.js';
import { renderPrize, renderProgress, showMessage, showOutcome, showPanel, showPending, showStreak } from './readout.js';
import { connectSeason } from './season.js';
import { connectStatistics, renderStatistics } from './statistics.js';
import { toast } from './toast.js';

/** @typedef {import('../lib/random.js').Result} Result */
/** @typedef {'flip' | 'collection' | 'stats'} View */

/** Comments shown under a result: quip_1 to quip_8 in _locales/. */
const QUIPS = 8;

/** Where the coin rests in the stage, from its top (0) to its bottom (1). Same as --rest-y in coin.css. */
const COIN_LEVEL = 0.58;

/** Pressing again shortens a flip: this is told from the third flip on, and not for ever. */
const HURRY_HINT = Object.freeze({ from: 2, to: 30 });

const ui = {
  stage: byId('stage'),
  flip: byId('flip'),
  sound: byId('sound'),
  news: byId('news'),
  prizeView: byId('prize-view'),
};

const season = currentSeason();
const state = await loadState();

/** What the popup remembers until it closes. */
const session = {
  isFlipping: false,
  lastQuip: 0,
  /** @type {string[]} Coins to point out as new while the collection is open. */
  news: [],
  /** @type {import('../lib/stats.js').Stats | null} Statistics just erased: the user may want them back. */
  erased: null,
};

/** Saves in the background, and tells the user if their progress cannot be kept. */
function save() {
  saveState(state)
    .then((isSaved) => isSaved || toast(t('saveFailed')))
    .catch(console.error);
}

/* ───────────────────────── Drawing ───────────────────────── */

/** @returns {string} The user's option for a side, or '' when there is none. */
function optionFor(side) {
  return state.decision.enabled ? state.decision[side].trim() : '';
}

function refreshCoin() {
  renderCoin(coinById(state.selectedCoin), {
    wear: wearOf(state.coinFlips[state.selectedCoin]),
    heads: optionFor('heads'),
    tails: optionFor('tails'),
  });
}

/** Redraws everything that depends on the state. */
function refresh() {
  refreshCoin();
  renderProgress(state);
  renderStatistics(state.stats, session.erased !== null);
  renderCollection(state, session.news);
  ui.news.hidden = state.fresh.length === 0;
}

/** The box under the coin shows the two options when they are in use, else the progress. */
const showUsualPanel = () => showPanel(state.decision.enabled ? 'options' : 'progress');

/** What the Play tab says when nothing has just happened. */
function showRest() {
  const hint = matchMedia('(hover: hover)').matches ? 'flipHint' : 'flipHintTouch';
  showPending(t('ready'));
  showUsualPanel();
  if (!showStreak(state.stats.streak)) showMessage(t(hint));
  showNote(t(state.decision.enabled ? 'optionsOn' : 'optionsOff'));
  markOption(null);
}

/** @returns {string} A comment, never the same twice in a row. */
function nextQuip() {
  // Draws among the others: skip over the last one instead of drawing until it differs.
  const draw = randomInt(1, QUIPS - 1);
  const { lastQuip } = session;
  session.lastQuip = draw < lastQuip || lastQuip === 0 ? draw : draw + 1;
  assert(session.lastQuip >= 1 && session.lastQuip <= QUIPS, 'no such quip');
  return t(`quip_${session.lastQuip}`);
}

/* ───────────────────────── Flipping ───────────────────────── */

/** The coin is in the air. */
function showFlight() {
  const flips = lifetimeFlips(state);
  const isLearning = flips >= HURRY_HINT.from && flips < HURRY_HINT.to;
  showPending(t('flipping'));
  showUsualPanel();
  showMessage(isLearning ? t('hurryHint') : '');
  ui.stage.classList.remove('is-edge');
  markOption(null);
}

/** Shows the outcome when the user had written two options. */
function showChoice(result, { quip, newCoins }) {
  const name = newCoins.length > 0 ? t(`coin_${newCoins[0]}`) : '';
  if (result !== 'edge') markOption(result);
  showNote(name === '' ? quip : t('newCoinNamed', name), name !== '');
}

/** Shows the outcome of an ordinary flip, and the coins it brought. */
function showProgress({ quip, newCoins }) {
  if (!showStreak(state.stats.streak)) showMessage(quip);
  if (newCoins.length === 0) return;
  renderPrize(newCoins);
  showPanel('prize');
}

/**
 * @param {Result} result
 * @param {string[]} newCoins Ids of the coins won by this flip.
 */
function showResult(result, newCoins) {
  const option = result === 'edge' ? '' : optionFor(result);
  const quip = result === 'edge' ? t('edgeQuip') : nextQuip();
  showOutcome(option || t(result), result);
  ui.stage.classList.toggle('is-edge', result === 'edge');
  if (state.decision.enabled) showChoice(result, { quip, newCoins });
  else showProgress({ quip, newCoins });
  // The user may have gone to the collection while the coin was in the air.
  if (!byId('view-collection').hidden) readNews();
  refresh();
  announce(option, t(result), quip, ...newCoins.map((id) => t('newCoinNamed', t(`coin_${id}`))));
}

/**
 * Counts a flip, and hands out the coins it unlocks.
 * @param {Result} result
 * @param {string} coinId The coin that was in the air.
 * @returns {string[]} Ids of the new coins.
 */
function applyResult(result, coinId) {
  state.stats = recordFlip(state.stats, result);
  state.coinFlips[coinId] += 1;
  session.erased = null;
  const newCoins = newlyUnlocked(state.unlocked, { flips: lifetimeFlips(state), result, season: season?.id ?? null });
  state.unlocked.push(...newCoins);
  state.fresh.push(...newCoins);
  save();
  if (newCoins.length > 0) sound.playUnlock();
  return newCoins;
}

/** @param {boolean} value */
function setFlipping(value) {
  session.isFlipping = value;
  ui.flip.classList.toggle('is-down', value);
}

/** Starts the sounds and the effects that go with a landing. */
function planLanding(delay, isEdge) {
  if (isEdge) sound.playEdgeLanding(delay / 1000);
  else sound.playLanding(delay / 1000);
  playImpact(delay, isEdge);
}

/** The user flips again while the coin is in the air: it comes down at once. */
function hurry() {
  const delay = hurryFlip();
  if (delay !== null) planLanding(delay, false);
}

/** One flip, from the click to the result. */
async function flip() {
  if (session.isFlipping) {
    hurry();
    return;
  }
  setFlipping(true);
  try {
    const coinId = state.selectedCoin;
    const result = tossResult();
    showFlight();
    sound.playToss();
    planLanding(landingDelay(result), result === 'edge');
    await animateFlip(result);
    showResult(result, applyResult(result, coinId));
  } catch (error) {
    console.error('The flip was interrupted', error);
    showPending(t('flipFailed'));
  } finally {
    // Whatever happened, the user can always flip again.
    setFlipping(false);
  }
}

function connectFlip() {
  ui.flip.addEventListener('click', flip);
  ui.stage.addEventListener('click', flip);
  connectKeyboard(flip);
}

/* ───────────────────────── Tabs ───────────────────────── */

const tabs = [...document.querySelectorAll('[role="tab"]')];

/** The collection is on screen: its new coins are pointed out this once, and are not news any more. */
function readNews() {
  if (state.fresh.length === 0) return;
  session.news = state.fresh;
  state.fresh = [];
  showUsualPanel(); // in place of the prize, if it was there
  save();
}

/** @param {View} view */
function showView(view) {
  session.news = [];
  turnCard(null);
  if (view === 'collection') readNews();
  for (const tab of tabs) {
    const isSelected = tab.id === `tab-${view}`;
    tab.setAttribute('aria-selected', String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
    byId(tab.getAttribute('aria-controls')).hidden = !isSelected;
  }
  document.documentElement.dataset.view = view;
  refresh();
}

/** Tabs follow the usual keyboard pattern: arrows move, Tab enters the panel. */
function connectTabs() {
  const viewOf = (tab) => /** @type {View} */ (tab.id.slice('tab-'.length));
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => showView(viewOf(tab)));
    tab.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key] ?? 0;
      if (step === 0) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      showView(viewOf(next));
      next.focus();
    });
  });
}

/* ───────────────────────── Other controls ───────────────────────── */

function renderSoundButton() {
  ui.sound.setAttribute('aria-pressed', String(state.sound));
  ui.sound.title = t(state.sound ? 'soundOn' : 'soundOff');
  sound.setSoundEnabled(state.sound);
}

function connectSound() {
  renderSoundButton();
  ui.sound.addEventListener('click', () => {
    state.sound = !state.sound;
    renderSoundButton();
    save();
  });
}

/** The two options replace the pictures of the coin as the user writes them. */
function connectChoice() {
  connectOptions(state.decision, {
    onSwitch() {
      refreshCoin();
      if (session.isFlipping) showUsualPanel();
      else showRest();
      save();
    },
    onWrite() {
      refreshCoin();
      save();
    },
  });
}

function connectCollection() {
  buildCollection((coin) => {
    if (state.unlocked.includes(coin.id)) {
      state.selectedCoin = coin.id;
      turnCard(null);
      refreshCoin();
      save();
    } else {
      turnCard(coin);
    }
    renderCollection(state, session.news);
  });
  ui.prizeView.addEventListener('click', () => {
    showView('collection');
    focusCard(session.news[0]);
  });
}

function connectStats() {
  connectStatistics({
    onErase() {
      session.erased = state.stats;
      state.stats = emptyStats();
      refresh();
      showRest();
      announce(t('erasedTitle'), t('erasedText'));
      save();
    },
    onEmptyAction() {
      if (session.erased === null) {
        showView('flip');
        return;
      }
      state.stats = session.erased;
      session.erased = null;
      refresh();
      showRest();
      save();
    },
  });
}

/* ───────────────────────── Layout ───────────────────────── */

/**
 * On a computer the popup has a fixed size. On a phone, Firefox shows it full
 * screen: the page then stretches to fill it (see .is-page in base.css).
 */
async function detectFullPage() {
  const { os } = await browser.runtime.getPlatformInfo();
  const isPopup = os !== 'android' && browser.extension.getViews({ type: 'popup' }).includes(window);
  document.documentElement.classList.toggle('is-page', !isPopup);
}

/** Keeps the rays of the background centred on the coin when the stage changes size. */
function connectSun() {
  const follow = () => {
    // The stage has no size while another tab is shown: the rays stay where they were.
    if (ui.stage.offsetHeight === 0) return;
    const { top, height } = ui.stage.getBoundingClientRect();
    const middle = Math.round(top + scrollY + height * COIN_LEVEL);
    document.documentElement.style.setProperty('--sun-y', `${middle}px`);
  };
  new ResizeObserver(follow).observe(ui.stage);
}

/* ───────────────────────── Start ───────────────────────── */

async function start() {
  localizePage();
  await detectFullPage();
  // Texts are measured to fit their box, so the fonts have to be there first.
  await Promise.all([document.fonts.load('26px "Lilita One"'), document.fonts.load('700 14px Nunito')]);
  buildRim();
  buildEffects();
  setPose();
  connectCollection();
  connectFlip();
  connectSound();
  connectChoice();
  connectStats();
  connectTabs();
  connectSun();
  if (season !== null) connectSeason(season, (id) => state.unlocked.includes(id));
  showView('flip');
  showRest();
}

start().catch((error) => {
  console.error('The popup could not start', error);
  toast(t('startFailed'));
});
