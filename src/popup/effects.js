// Decoration around the coin: the impact when it lands, and what falls from the
// sky during a season. Nothing here carries information, and it is all skipped
// when the user asks the system for less motion.
//
// The stars and the shockwave are created once, when the popup opens, and reused
// by every flip: however long the session, the page never grows.

import { assert } from '../lib/assert.js';
import { randomFloat, randomInt } from '../lib/random.js';
import { byId, createNode, createSymbol, isMotionReduced } from './dom.js';

/** Stars available for one impact: all of them on the edge, fewer otherwise. */
const SPARKS = 22;
const SPARKS_FLAT = 10;
const SPARK_COLORS = Object.freeze(['#ffffff', '#ffe45c', '#ffb52e']);

/** Symbols in one shower. */
const FALLING = 18;

const FULL_TURN = 2 * Math.PI;

const scene = byId('scene');
const sky = byId('sky');
const ring = createNode('i', 'ring');
const sparks = Array.from({ length: SPARKS }, () => createNode('i', 'spark'));

/** @type {Animation[]} The animations of the latest impact, played or still to come. */
let impact = [];

/** Adds the reusable nodes to the page. */
export function buildEffects() {
  assert(ring.parentElement === null, 'the effects are built only once');
  byId('effects-back').append(ring);
  byId('effects-front').append(...sparks);
}

/**
 * Sends one star flying away from the coin.
 *
 * @param {HTMLElement} spark
 * @param {{ angle: number, delay: number, strong: boolean }} launch Angle in radians, delay in milliseconds.
 * @returns {Animation}
 */
function throwSpark(spark, { angle, delay, strong }) {
  const reach = (strong ? 105 : 88) + randomFloat() * 34;
  const size = randomInt(10, strong ? 26 : 19);
  spark.style.setProperty('--size', `${size}px`);
  // Flattened vertically: the stars slide over the table, seen at an angle.
  const at = (distance, scale, turn) => {
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance * 0.8;
    return `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})`;
  };
  return spark.animate([
    { transform: at(52, 0.4, 0), opacity: 1 },
    { transform: at(reach, 1, 60), opacity: 1, offset: 0.55 },
    { transform: at(reach + 12, 0, 120), opacity: 1 },
  ], { delay, duration: (strong ? 850 : 520) + randomFloat() * 160, easing: 'cubic-bezier(.1,.7,.4,1)' });
}

/**
 * A short shake of the scene.
 * @returns {Animation}
 */
function shake(delay, strong) {
  const force = strong ? 6 : 3.5;
  const move = (x, y) => ({ transform: `translate(${x * force}px, ${y * force}px)` });
  const frames = [move(0, 0), move(-1, 1), move(1, -0.6), move(-0.4, 0.3), move(0, 0)];
  return scene.animate(frames, { delay, duration: strong ? 360 : 240 });
}

/**
 * Shockwave, stars and shake at the moment the coin hits the table. Replaces the
 * impact planned before, if it has not happened yet: a flip can be cut short.
 *
 * @param {number} delay Milliseconds until the impact.
 * @param {boolean} strong For the rare landing on the edge.
 */
export function playImpact(delay, strong) {
  assert(delay >= 0, 'an impact cannot be in the past');
  if (isMotionReduced()) return;
  for (const animation of impact) animation.cancel();
  const wave = ring.animate([
    { transform: 'scale(0.7)', opacity: 0.9 },
    { transform: 'scale(1.55)', opacity: 0 },
  ], { delay, duration: 420, easing: 'cubic-bezier(.1,.7,.3,1)' });
  const count = strong ? SPARKS : SPARKS_FLAT;
  const stars = sparks.slice(0, count).map((spark, i) => {
    spark.style.setProperty('--color', SPARK_COLORS[i % SPARK_COLORS.length]);
    return throwSpark(spark, { angle: ((i + randomFloat() * 0.7) / count) * FULL_TURN, delay, strong });
  });
  impact = [wave, ...stars, shake(delay, strong)];
}

/**
 * Lets the symbols of a season fall behind the coin, once. The movement is in coin.css.
 * @param {string[]} symbols
 */
export function startShower(symbols) {
  assert(symbols.length > 0, 'a season needs at least one symbol');
  if (isMotionReduced()) return;
  const falling = Array.from({ length: FALLING }, () => {
    const node = createSymbol(symbols[randomInt(0, symbols.length - 1)], 'falling');
    const look = {
      '--x': `${randomFloat() * 100}%`,
      '--y': `${randomInt(-15, 80)}%`,
      '--size': `${randomInt(10, 18)}px`,
      '--drift': `${randomInt(-40, 40)}px`,
      '--opacity': (0.35 + randomFloat() * 0.4).toFixed(2),
    };
    for (const [name, value] of Object.entries(look)) node.style.setProperty(name, value);
    return node;
  });
  // Every symbol ends at the same time as the others: the first one to stop empties the sky.
  falling[0].addEventListener('animationend', () => sky.replaceChildren(), { once: true });
  sky.replaceChildren(...falling);
}
