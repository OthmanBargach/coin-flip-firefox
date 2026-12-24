// Seasonal themes, worked out from the local date only (no network, no location).

/**
 * @typedef {object} Season
 * @property {string} id Also the value of <html data-season="…">, see popup/base.css.
 * @property {string[]} symbols What falls from the sky, and the badge next to the title (the first one).
 */

/**
 * Seasons that start and end on the same dates every year, as [month, day].
 * `from` may be later in the year than `to`: the season then spans New Year.
 */
const FIXED_SEASONS = Object.freeze([
  { id: 'winter', from: [12, 1], to: [1, 6], symbols: ['snowflake'] },
  { id: 'valentine', from: [2, 7], to: [2, 14], symbols: ['heart'] },
  { id: 'summer', from: [6, 21], to: [7, 21], symbols: ['sun', 'sparkle'] },
  { id: 'halloween', from: [10, 20], to: [11, 2], symbols: ['moon', 'sparkle'] },
]);

/** Easter moves every year: from the Monday before to the Monday after. */
const EASTER = Object.freeze({ id: 'easter', symbols: ['flower'], daysBefore: 6, daysAfter: 1 });

/** @returns {number} A number that sorts dates within a year: 1225 is December 25. */
const dayKey = (month, day) => month * 100 + day;

/**
 * Easter Sunday in the Gregorian calendar (Meeus/Jones/Butcher algorithm).
 * The variable names are those of the published algorithm.
 *
 * @param {number} year
 * @returns {Date} Midnight, local time.
 */
export function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/**
 * @param {Date} date
 * @returns {boolean}
 */
function isEaster(date) {
  const sunday = easterSunday(date.getFullYear());
  // Days are added through the calendar, not as 24-hour spans: the clocks may change that week.
  const shifted = (days) => new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + days);
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return today >= shifted(-EASTER.daysBefore) && today <= shifted(EASTER.daysAfter);
}

/**
 * @param {Date} [date]
 * @returns {Season | null} The season on that day, if any.
 */
export function currentSeason(date = new Date()) {
  const today = dayKey(date.getMonth() + 1, date.getDate());
  const fixed = FIXED_SEASONS.find(({ from, to }) => {
    const start = dayKey(...from);
    const end = dayKey(...to);
    return start <= end ? today >= start && today <= end : today >= start || today <= end;
  });
  if (fixed) return fixed;
  return isEaster(date) ? EASTER : null;
}
