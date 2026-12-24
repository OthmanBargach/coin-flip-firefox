// Fair randomness, drawn from the browser's cryptographic generator
// (Math.random gives no guarantee about its quality).

import { assert } from './assert.js';

/** @typedef {'heads' | 'tails' | 'edge'} Result */

/** How many different values a 32-bit draw can take. */
const UINT32_VALUES = 2 ** 32;

/** Probability that the coin stays standing on its edge. */
export const EDGE_CHANCE = 1 / 1000;

/** @returns {number} A uniform number from 0 (included) to 1 (excluded). */
export function randomFloat() {
  const draw = crypto.getRandomValues(new Uint32Array(1));
  return draw[0] / UINT32_VALUES;
}

/**
 * @param {number} min Smallest possible value, an integer.
 * @param {number} max Largest possible value, an integer.
 * @returns {number} A uniform integer between the two, both included.
 */
export function randomInt(min, max) {
  assert(Number.isInteger(min) && Number.isInteger(max), 'randomInt needs integers');
  assert(min <= max, 'randomInt needs min <= max');
  return min + Math.floor(randomFloat() * (max - min + 1));
}

/**
 * Flips the coin. This alone decides the outcome: the animation only shows it.
 * @returns {Result}
 */
export function tossResult() {
  if (randomFloat() < EDGE_CHANCE) return 'edge';
  // Exactly half of the possible draws are below 0.5: no side is favoured.
  return randomFloat() < 0.5 ? 'heads' : 'tails';
}
