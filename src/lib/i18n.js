// Texts and number formats. The texts live in _locales/<language>/messages.json;
// the browser picks the language and falls back to English.

/**
 * @param {string} key Name of a message.
 * @param {...(string | number)} values What replaces $1, $2… in the message.
 * @returns {string} The text, or the key itself if the message is missing.
 */
export function t(key, ...values) {
  return browser.i18n.getMessage(key, values.map(String)) || key;
}

/** Language of the texts in use, which may differ from the browser's own. */
export const language = t('languageCode');

const plurals = new Intl.PluralRules(language);

const plain = new Intl.NumberFormat(language);
const compact = new Intl.NumberFormat(language, { notation: 'compact', maximumSignificantDigits: 3 });
const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 });

/** From these values on, numbers are shortened (131 k) so that they always fit in their place. */
const COMPACT_FROM = 100_000;
const COMPACT_FROM_NARROW = 10_000;

/** @param {number} value */
export const formatNumber = (value) => (value < COMPACT_FROM ? plain : compact).format(value);

/** @param {number} value The same, for places where there is less room. */
export const formatShort = (value) => (value < COMPACT_FROM_NARROW ? plain : compact).format(value);

/** @param {number} ratio From 0 to 1. */
export const formatPercent = (ratio) => percent.format(ratio);

/**
 * A text that changes with a number: "1 flip", "32 flips".
 *
 * @param {string} key The message exists twice, as <key>_one and <key>_other.
 * @param {number} count Which one to use, and what replaces $1.
 * @param {...string} values What replaces $2, $3…
 * @returns {string}
 */
export function tn(key, count, ...values) {
  const form = plurals.select(count) === 'one' ? 'one' : 'other';
  return t(`${key}_${form}`, formatShort(count), ...values);
}
