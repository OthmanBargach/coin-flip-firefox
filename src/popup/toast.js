// Message at the bottom of the popup when something went wrong. There is one at a
// time: a new one takes the place of the previous one.

import { byId } from './dom.js';

/** Long enough to look up and read a dozen words. */
const VISIBLE_MS = 7000;

const node = byId('toast');
let timer = 0;

const hide = () => node.classList.remove('is-visible');

/** @param {string} message */
export function toast(message) {
  clearTimeout(timer);
  node.textContent = message;
  node.classList.add('is-visible');
  timer = setTimeout(hide, VISIBLE_MS);
}
