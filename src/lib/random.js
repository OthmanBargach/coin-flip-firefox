// Fair randomness from the Web Crypto API (better than Math.random).

export const EDGE_CHANCE = 1 / 1000;

export function randomFloat() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}

export function randomInt(min, max) {
  return min + Math.floor(randomFloat() * (max - min + 1));
}

/** @returns {'heads' | 'tails' | 'edge'} */
export function tossResult() {
  if (randomFloat() < EDGE_CHANCE) return 'edge';
  return randomFloat() < 0.5 ? 'heads' : 'tails';
}
