// The collectible coins. Colours live in popup.css under [data-coin="…"].

const T = '︎'; // text presentation: keeps symbols monochrome, never emoji

export const COINS = [
  { id: 'gold', glyph: `★${T}`, unlock: { type: 'start' } },
  { id: 'silver', glyph: `★${T}`, unlock: { type: 'flips', n: 10 } },
  { id: 'copper', glyph: `★${T}`, unlock: { type: 'flips', n: 30 } },
  { id: 'jade', glyph: `❖${T}`, unlock: { type: 'flips', n: 75 } },
  { id: 'obsidian', glyph: `◆${T}`, unlock: { type: 'flips', n: 150 } },
  { id: 'holo', glyph: `✦${T}`, unlock: { type: 'flips', n: 300 } },
  { id: 'edge', glyph: `∞${T}`, unlock: { type: 'edge' } },
  { id: 'winter', glyph: `❄${T}`, unlock: { type: 'season', season: 'winter' } },
  { id: 'valentine', glyph: `♥${T}`, unlock: { type: 'season', season: 'valentine' } },
  { id: 'easter', glyph: `✿${T}`, unlock: { type: 'season', season: 'easter' } },
  { id: 'summer', glyph: `☀${T}`, unlock: { type: 'season', season: 'summer' } },
  { id: 'halloween', glyph: `☾${T}`, unlock: { type: 'season', season: 'halloween' } },
];

/** Number of flips after which a coin looks fully worn. */
export const WEAR_FULL = 500;

export function coinById(id) {
  return COINS.find((c) => c.id === id) ?? COINS[0];
}

export function wearOf(flips = 0) {
  return Math.min(1, flips / WEAR_FULL);
}

/**
 * Coins that should become unlocked given the current state.
 * @param {object} state
 * @param {{ season: object|null, result: string }} ctx
 */
export function findNewUnlocks(state, { season, result }) {
  const owned = new Set(state.unlocked);
  return COINS.filter((coin) => {
    if (owned.has(coin.id)) return false;
    const u = coin.unlock;
    if (u.type === 'start') return true;
    if (u.type === 'flips') return state.stats.total >= u.n;
    if (u.type === 'edge') return result === 'edge';
    if (u.type === 'season') return season?.id === u.season;
    return false;
  }).map((c) => c.id);
}
