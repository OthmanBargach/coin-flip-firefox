// Playing with the keyboard: Space and Enter flip the coin, without getting in the
// way of the buttons and of the text fields.

import { byId } from './dom.js';

const view = byId('view-flip');

/**
 * After a click, the browser leaves the keyboard focus on the button: Space would then
 * press it again, instead of flipping the coin. So the button lets go of the focus,
 * unless it was pressed with the keyboard: those who move with Tab keep their place.
 */
function releaseFocusAfterClicks() {
  let isPointer = false;
  const remember = ({ type }) => {
    isPointer = type === 'pointerdown';
  };
  document.addEventListener('pointerdown', remember, true);
  document.addEventListener('keydown', remember, true);
  document.addEventListener('click', () => {
    const { activeElement } = document;
    if (isPointer && activeElement.matches('button, a, input[type="checkbox"]')) activeElement.blur();
  });
}

/**
 * @param {KeyboardEvent} event
 * @returns {boolean} Whether the key is meant for the coin. On a button it presses the
 *   button, and in a text Space is just a space.
 */
function isForCoin({ key, target, isComposing }) {
  if (view.hidden || isComposing || (key !== ' ' && key !== 'Enter')) return false;
  if (target.matches('input[type="text"]')) return key === 'Enter';
  return target.closest('button, input') === null;
}

/** @param {() => void} flip */
export function connectKeyboard(flip) {
  releaseFocusAfterClicks();
  document.addEventListener('keydown', (event) => {
    if (!isForCoin(event)) return;
    event.preventDefault(); // or the page would scroll
    // Leaves the field that was being written: on a phone, this also puts the keyboard away.
    document.activeElement.blur();
    if (!event.repeat) flip();
  });
}
