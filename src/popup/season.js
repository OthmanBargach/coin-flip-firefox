// What changes during a season: the sky, a shower of symbols, and a button next to
// the title that tells which season it is and which coin it brings.

import { assert } from '../lib/assert.js';
import { COINS } from '../lib/coins.js';
import { t } from '../lib/i18n.js';
import { createEmblem } from './coin.js';
import { byId, createSymbol } from './dom.js';
import { startShower } from './effects.js';

/** @typedef {import('../lib/seasons.js').Season} Season */

/**
 * @param {Season} season The season of the day.
 * @param {(coinId: string) => boolean} isOwned Whether the user has a coin.
 */
export function connectSeason({ id, symbols }, isOwned) {
  const coin = COINS.find(({ unlock }) => unlock.season === id);
  assert(coin !== undefined, `no coin for the season "${id}"`);
  document.documentElement.dataset.season = id; // its colours are in base.css

  const button = byId('season');
  const label = t('seasonLabel', t(`season_${id}`));
  button.hidden = false;
  button.title = label;
  button.setAttribute('aria-label', label);
  button.append(createSymbol(symbols[0], ''));

  byId('season-name').textContent = t(`season_${id}`);
  byId('season-dates').textContent = t(`dates_${id}`);
  byId('season-art').dataset.coin = coin.id;
  byId('season-art').append(createEmblem(coin, 'heads'));
  byId('season-info').addEventListener('beforetoggle', ({ newState }) => {
    if (newState !== 'open') return;
    byId('season-coin').textContent = t(isOwned(coin.id) ? 'seasonCoinWon' : 'seasonCoinToWin', t(`coin_${coin.id}`));
    startShower(symbols);
  });
  startShower(symbols);
}
