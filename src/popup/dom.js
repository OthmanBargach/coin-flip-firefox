// Small helpers to read and build the page. Text always goes through textContent
// and nodes through createElement: no HTML string is ever parsed, so nothing the
// user types can be interpreted as markup.

import { assert } from '../lib/assert.js';
import { language, t } from '../lib/i18n.js';

const SVG = 'http://www.w3.org/2000/svg';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** Hidden element of popup.html in which texts are measured. */
const ruler = byId('ruler');

/** Read aloud by screen readers whenever its text changes. */
const announcer = byId('announcer');

/**
 * @param {string} id
 * @returns {HTMLElement} The element, which must exist in popup.html.
 */
export function byId(id) {
  const node = document.getElementById(id);
  assert(node !== null, `popup.html has no #${id}`);
  return node;
}

/** @returns {boolean} Whether the user asks the system for less motion. */
export const isMotionReduced = () => reducedMotion.matches;

/**
 * Fills in the texts of the page: data-i18n for the content of an element,
 * data-i18n-placeholder and data-i18n-label for its attributes.
 */
export function localizePage() {
  document.documentElement.lang = language;
  document.title = t('extName');
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-placeholder]')) node.placeholder = t(node.dataset.i18nPlaceholder);
  for (const node of document.querySelectorAll('[data-i18n-label]')) node.setAttribute('aria-label', t(node.dataset.i18nLabel));
}

/**
 * @param {string} tag
 * @param {string} className
 * @param {string} [text]
 * @returns {HTMLElement}
 */
export function createNode(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/**
 * @param {string} id Id of a <symbol> in popup.html.
 * @param {string} className
 * @returns {SVGSVGElement}
 */
export function createSymbol(id, className) {
  assert(document.getElementById(id) !== null, `popup.html has no <symbol id="${id}">`);
  const svg = document.createElementNS(SVG, 'svg');
  const use = document.createElementNS(SVG, 'use');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
}

/**
 * Tells the users of a screen reader what has just changed on screen.
 * @param {...string} parts Joined as sentences; the empty ones are left out.
 */
export function announce(...parts) {
  const sentences = parts.filter((part) => part !== '').map((part) => (/[.!?…]$/.test(part) ? part : `${part}.`));
  announcer.textContent = sentences.join(' ');
}

/**
 * Finds the largest font size at which a text fits in a box. Texts typed by the
 * user can be long, or made of wide letters: they shrink instead of overflowing.
 *
 * @param {string} text
 * @param {{ sizes: number[], width: number, height: number }} box
 *   Candidate sizes in pixels, largest first, and room available in pixels.
 * @returns {number} One of the sizes: the smallest one when nothing fits.
 */
export function fitFontSize(text, { sizes, width, height }) {
  assert(sizes.length > 0, 'fitFontSize needs at least one size');
  ruler.textContent = text;
  ruler.style.maxWidth = `${width}px`;
  const fits = (size) => {
    ruler.style.fontSize = `${size}px`;
    return ruler.scrollWidth <= width && ruler.scrollHeight <= height;
  };
  return sizes.find(fits) ?? sizes.at(-1);
}
