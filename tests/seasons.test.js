import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { COINS } from '../src/lib/coins.js';
import { currentSeason, easterSunday } from '../src/lib/seasons.js';

/** Id of the season on a day ([year, month, day]), at a given hour of the local time. */
const seasonOn = ([year, month, day], hour) => currentSeason(new Date(year, month - 1, day, hour))?.id ?? null;

test('Easter Sunday matches the published calendars', () => {
  const known = [[2024, 3, 31], [2025, 4, 20], [2026, 4, 5], [2027, 3, 28], [2035, 3, 25], [2038, 4, 25]];
  for (const [year, month, day] of known) {
    assert.deepEqual(easterSunday(year), new Date(year, month - 1, day), `Easter ${year}`);
  }
});

test('each season starts and ends on the announced days', () => {
  const edges = [
    ['winter', [12, 1], [1, 6]], ['valentine', [2, 7], [2, 14]],
    ['summer', [6, 21], [7, 21]], ['halloween', [10, 20], [11, 2]],
  ];
  for (const [id, first, last] of edges) {
    assert.equal(seasonOn([2026, ...first], 0), id);
    assert.equal(seasonOn([2026, ...last], 23), id);
    assert.equal(seasonOn([2026, first[0], first[1] - 1], 23), null);
    assert.equal(seasonOn([2026, last[0], last[1] + 1], 0), null);
  }
});

test('winter spans New Year', () => {
  assert.deepEqual([seasonOn([2026, 12, 31], 23), seasonOn([2027, 1, 1], 0)], ['winter', 'winter']);
});

test('Easter lasts from the Monday before to the Monday after', () => {
  // Sunday April 5, 2026. The clocks change on that very day in parts of Australia.
  assert.deepEqual(
    [[3, 29], [3, 30], [4, 5], [4, 6], [4, 7]].map((day) => seasonOn([2026, ...day], 23)),
    [null, 'easter', 'easter', 'easter', null],
  );
});

test('every season has a sky, and a coin to win that exists', () => {
  const css = readFileSync(new URL('../src/popup/base.css', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../src/popup/popup.html', import.meta.url), 'utf8');
  const days = [[1, 1], [2, 14], [4, 5], [7, 1], [10, 31]].map(([month, day]) => new Date(2026, month - 1, day));
  const seasons = days.map((day) => currentSeason(day));
  assert.deepEqual(
    seasons.map(({ id }) => id).toSorted(),
    COINS.filter(({ unlock }) => unlock.type === 'season').map(({ unlock }) => unlock.season).toSorted(),
  );
  for (const { id, symbols } of seasons) {
    assert.ok(css.includes(`[data-season="${id}"]`), `no sky for "${id}" in base.css`);
    for (const symbol of symbols) assert.ok(html.includes(`<symbol id="${symbol}"`), `no symbol "${symbol}"`);
  }
});
