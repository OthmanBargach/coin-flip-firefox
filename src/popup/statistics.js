// The Stats tab: heads against tails, the runs, the latest results, and the way to
// start again from zero. Before the first flip, it invites the user to play instead.

import { FIRST_COIN, coinById } from '../lib/coins.js';
import { formatNumber, formatPercent, formatShort, t, tn } from '../lib/i18n.js';
import { streakOdds, totalFlips } from '../lib/stats.js';
import { createEmblem } from './coin.js';
import { byId, createNode } from './dom.js';

/** @typedef {import('../lib/stats.js').Stats} Stats */
/** @typedef {import('../lib/stats.js').Streak} Streak */

/** Results shown as letters: what fits on a line. */
const LETTERS = 10;

/** Keeps the height of a line that has nothing to say. */
const BLANK = '\u00a0';

const ui = {
  figures: byId('stats'),
  empty: byId('empty'),
  emptyArt: byId('empty-art'),
  emptyTitle: byId('empty-title'),
  emptyText: byId('empty-text'),
  emptyAction: byId('empty-action'),
  heads: byId('stat-heads'),
  tails: byId('stat-tails'),
  balance: byId('balance'),
  total: byId('stat-total'),
  runs: {
    streak: { figure: byId('stat-streak'), odds: byId('odds-streak') },
    best: { figure: byId('stat-best'), odds: byId('odds-best') },
  },
  latest: byId('latest'),
  latestSpoken: byId('latest-spoken'),
  edges: byId('stat-edges'),
  reset: byId('reset'),
  question: byId('reset-question'),
  keep: byId('reset-keep'),
  erase: byId('reset-erase'),
  help: byId('help'),
};

/** Heads against tails. The edge is counted apart, so the two shares always make 100%. */
function renderDuel(stats) {
  const { heads, tails } = stats;
  const share = heads + tails > 0 ? Math.round((heads / (heads + tails)) * 100) / 100 : 0.5;
  ui.heads.textContent = `${formatShort(heads)} · ${formatPercent(share)}`;
  ui.tails.textContent = `${formatShort(tails)} · ${formatPercent(1 - share)}`;
  ui.balance.style.setProperty('--heads-share', `${Math.round(share * 100)}%`);
  ui.total.textContent = tn('statTotal', totalFlips(stats));
}

/**
 * @param {'streak' | 'best'} name
 * @param {Streak} run
 */
function renderRun(name, { side, count }) {
  const { figure, odds } = ui.runs[name];
  if (side === null) {
    figure.replaceChildren('–');
    odds.textContent = BLANK;
    return;
  }
  figure.replaceChildren(formatNumber(count), createNode('small', '', `× ${t(side)}`));
  odds.textContent = t('odds', formatNumber(streakOdds(count)));
}

function renderLatest({ history }) {
  // Oldest on the left, like the dots of the Play tab.
  const shown = history.slice(0, LETTERS).toReversed();
  const letters = shown.map((result) => createNode('span', `letter letter--${result}`, t(`letter_${result}`)));
  letters.at(-1).classList.add('is-latest');
  ui.latest.replaceChildren(...letters);
  ui.latestSpoken.textContent = shown.map((result) => t(result)).join(', ');
}

/** @param {boolean} isErased Whether the figures have just been erased, and can still come back. */
function renderEmpty(isErased) {
  ui.emptyTitle.textContent = t(isErased ? 'erasedTitle' : 'emptyTitle');
  ui.emptyText.textContent = t(isErased ? 'erasedText' : 'emptyText');
  ui.emptyAction.textContent = t(isErased ? 'undo' : 'tabFlip');
}

/**
 * Brings the tab up to date.
 * @param {Stats} stats
 * @param {boolean} isErased Whether they have just been erased, and can still come back.
 */
export function renderStatistics(stats, isErased) {
  const isEmpty = totalFlips(stats) === 0;
  ui.figures.hidden = isEmpty;
  ui.empty.hidden = !isEmpty;
  ui.reset.hidden = isEmpty;
  ui.question.hidden = true;
  // Not right after erasing: the second click of a double-click would fall on it.
  ui.help.hidden = isErased;
  if (isEmpty) {
    renderEmpty(isErased);
    return;
  }
  renderDuel(stats);
  renderRun('streak', stats.streak);
  renderRun('best', stats.best);
  renderLatest(stats);
  ui.edges.textContent = stats.edges > 0 ? tn('times', stats.edges) : t('never');
}

/** Shows the question of the reset in place of the links, or the links again. */
function ask(isAsking) {
  ui.reset.hidden = isAsking;
  ui.help.hidden = isAsking;
  ui.question.hidden = !isAsking;
  // The focus was on what has just been hidden. It goes to the harmless choice.
  (isAsking ? ui.keep : ui.reset).focus();
}

/**
 * @param {{ onErase: () => void, onEmptyAction: () => void }} actions
 *   What to do once the user is sure, and when the button of the empty tab is pressed.
 */
export function connectStatistics({ onErase, onEmptyAction }) {
  const first = coinById(FIRST_COIN);
  ui.emptyArt.dataset.coin = first.id;
  ui.emptyArt.append(createEmblem(first, 'heads'));
  ui.reset.addEventListener('click', () => ask(true));
  ui.keep.addEventListener('click', () => ask(false));
  ui.erase.addEventListener('click', () => {
    onErase();
    ui.emptyAction.focus();
  });
  ui.emptyAction.addEventListener('click', onEmptyAction);
}
