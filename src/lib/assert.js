// Runtime checks for things that should never happen.

/**
 * Throws when an invariant is broken, so that a bug stops the current operation
 * instead of spreading. The callers in popup.js catch the error and put the
 * interface back in a usable state.
 *
 * @param {boolean} condition What must be true.
 * @param {string} message What went wrong, for the console.
 */
export function assert(condition, message) {
  if (condition !== true) throw new Error(`Assertion failed: ${message}`);
}
