// Persistent state. Uses browser.storage.local inside the extension and
// localStorage during local preview. Nothing ever leaves the device.

const area = globalThis.browser?.storage?.local;
const KEY = 'state';

export function defaultState() {
  return {
    version: 1,
    stats: {
      total: 0,
      heads: 0,
      tails: 0,
      edges: 0,
      streak: { side: null, count: 0 },
      best: { side: null, count: 0 },
      history: [],
    },
    unlocked: ['gold'],
    coinFlips: {},
    selectedCoin: 'gold',
    sound: true,
    decision: { enabled: false, heads: '', tails: '' },
  };
}

function merge(base, raw) {
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    stats: { ...base.stats, ...raw.stats },
    decision: { ...base.decision, ...raw.decision },
    coinFlips: { ...raw.coinFlips },
    unlocked: Array.isArray(raw.unlocked) ? raw.unlocked : base.unlocked,
  };
}

export async function loadState() {
  let raw = null;
  try {
    raw = area
      ? (await area.get(KEY))[KEY]
      : JSON.parse(localStorage.getItem(`pile-ou-face:${KEY}`) || 'null');
  } catch (err) {
    console.warn('Could not load state', err);
  }
  return merge(defaultState(), raw);
}

export async function saveState(state) {
  try {
    if (area) await area.set({ [KEY]: state });
    else localStorage.setItem(`pile-ou-face:${KEY}`, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not save state', err);
  }
}
