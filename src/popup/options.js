// Choosing between two options: the switch at the bottom of the Play tab, and the
// fields in which the user writes what heads and tails stand for.

import { t } from '../lib/i18n.js';
import { OPTION_LENGTH } from '../lib/state.js';
import { byId } from './dom.js';

/** @typedef {import('../lib/state.js').Decision} Decision */
/** @typedef {'heads' | 'tails'} Side */

/** The room left in an option is shown from this many characters down. */
const LOW_ROOM = 8;

const toggle = byId('options-switch');
const note = byId('switch-note');

const sides = {
  heads: { field: byId('field-heads'), input: byId('option-heads'), room: byId('left-heads') },
  tails: { field: byId('field-tails'), input: byId('option-tails'), room: byId('left-tails') },
};

/**
 * Writes the line below the name of the switch.
 * @param {string} text
 * @param {boolean} [isNews] Whether it deserves to be noticed.
 */
export function showNote(text, isNews = false) {
  note.textContent = text;
  note.classList.toggle('is-hot', isNews);
}

/** @param {Side | null} chosen The option drawn by the coin, or null for none. */
export function markOption(chosen) {
  for (const [side, { field }] of Object.entries(sides)) field.classList.toggle('is-chosen', side === chosen);
}

/** Tells how much room is left in an option, before there is none. */
function renderRoom({ input, room }) {
  const left = OPTION_LENGTH - input.value.length;
  room.textContent = left <= LOW_ROOM ? t('roomLeft', left) : '';
  room.classList.toggle('is-full', left === 0);
}

/**
 * @param {Decision} decision Kept up to date with what the user writes.
 * @param {{ onSwitch: () => void, onWrite: () => void }} actions What to do once it has changed.
 */
export function connectOptions(decision, { onSwitch, onWrite }) {
  toggle.checked = decision.enabled;
  toggle.addEventListener('change', () => {
    decision.enabled = toggle.checked;
    onSwitch();
    if (decision.enabled) sides.heads.input.focus();
  });
  for (const [side, nodes] of Object.entries(sides)) {
    nodes.input.value = decision[side];
    renderRoom(nodes);
    nodes.input.addEventListener('input', () => {
      decision[side] = nodes.input.value;
      renderRoom(nodes);
      onWrite();
    });
  }
}
