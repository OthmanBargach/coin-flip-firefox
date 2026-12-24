// The 3D coin: what is struck on it, where it rests and how it flies.
//
// How the scene is built (see popup.html and coin.css):
//   .table   a plane tilted towards the viewer; everything below lies on it
//   .shadow  stays on the table and shrinks while the coin is in the air
//   .toss    moves the coin up and down, away from the table
//   .coin    turns it: rotateZ is its heading on the table, rotateX the flip itself
// A flip angle of 0 shows heads, 180 shows tails, and 90 stands the coin on its edge.

import { assert } from '../lib/assert.js';
import { randomInt } from '../lib/random.js';
import { byId, createNode, createSymbol, fitFontSize, isMotionReduced } from './dom.js';

/** @typedef {import('../lib/random.js').Result} Result */
/** @typedef {import('../lib/coins.js').Coin} Coin */
/**
 * Position of the coin on the table, kept between two flips so that the next one
 * starts exactly where the previous one ended.
 *
 * @typedef {object} Pose
 * @property {number} angle Flip angle, in degrees.
 * @property {number} heading Rotation on the table, in degrees.
 * @property {number} height Of the centre of the coin above the table, in pixels.
 * @property {string} shadow CSS transform of the shadow.
 */

/** Flat pieces that make up the rim. Enough for a smooth circle at this size. */
const RIM_SEGMENTS = 40;

/** How high the coin flies, in pixels. More would send it out of the popup. */
const TOSS_HEIGHT = 140;

/** Room for a text on a face, and the font sizes to choose from, in pixels. */
const FACE_TEXT = Object.freeze({ sizes: [38, 32, 26, 21, 17, 14, 12], width: 84, height: 52 });

/** How long a flip lasts, in milliseconds, and when the coin lands (0 to 1). */
const TIMING = Object.freeze({
  flat: { duration: 1700, apex: 0.42, landing: 0.78 },
  edge: { duration: 2800, apex: 0.32, landing: 0.6 },
});

/** Speed curves: thrown upwards, pulled down, spinning less and less. */
const RISE = 'cubic-bezier(.2,.75,.35,1)';
const FALL = 'cubic-bezier(.6,0,.85,.45)';
const SPIN = 'cubic-bezier(.22,.6,.3,1)';

const SHADOW_OPACITY = 0.45;

/** Cutting a flip short: possible after this many milliseconds, or a double click would do it, and this many times faster. */
const HURRY = Object.freeze({ after: 400, rate: 6 });

const nodes = {
  toss: byId('toss'),
  coin: byId('coin'),
  shadow: byId('shadow'),
  rim: byId('rim'),
  heads: byId('face-heads'),
  tails: byId('face-tails'),
};

/** @type {Pose} Lying flat, heads up. */
let pose = { angle: 0, heading: 0, height: cssPixels('--thickness') / 2, shadow: 'none' };

/** @type {Animation[]} Those of the flip in progress, as long as it can be cut short. */
let flight = [];

/** @returns {number} The value of a length defined in CSS, so that sizes are written only once. */
function cssPixels(name) {
  const value = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  assert(value > 0, `the CSS does not define ${name}`);
  return value;
}

const flipTransform = (angle, heading) => `rotateZ(${heading}deg) rotateX(${angle}deg)`;

/** `squash` flattens the coin against the table (0: not at all), for a springy landing. */
const tossTransform = (height, squash = 0) => (
  `translateZ(${height}px) scale3d(${1 + squash * 0.4}, ${1 + squash * 0.4}, ${1 - squash})`
);

/* ───────────────────────── Drawing ───────────────────────── */

/** Builds the rim once: a ring of small rectangles, placed by coin.css from their angle. */
export function buildRim() {
  assert(nodes.rim.childElementCount === 0, 'the rim is built only once');
  nodes.rim.style.setProperty('--segments', String(RIM_SEGMENTS));
  for (let i = 0; i < RIM_SEGMENTS; i += 1) {
    const angle = (i * 360) / RIM_SEGMENTS;
    const segment = createNode('div', 'segment');
    segment.style.setProperty('--angle', `${angle}deg`);
    // The sides are darker than the front, which gives the rim its roundness.
    segment.style.setProperty('--shade', (0.3 * Math.abs(Math.sin((angle * Math.PI) / 180))).toFixed(2));
    nodes.rim.append(segment);
  }
}

/**
 * @param {Coin} coin
 * @param {'heads' | 'tails'} side
 * @returns {Element} What is struck on that side: a symbol, or a plain "1".
 */
export function createEmblem(coin, side) {
  const symbol = coin[side];
  return symbol === null ? createNode('span', 'digit', '1') : createSymbol(symbol, 'emblem');
}

/**
 * @param {HTMLElement} face
 * @param {Coin} coin
 * @param {{ side: 'heads' | 'tails', wear: number, text: string }} look
 */
function renderFace(face, coin, { side, wear, text }) {
  face.style.setProperty('--wear', wear.toFixed(3));
  if (text === '') {
    face.replaceChildren(createEmblem(coin, side));
    return;
  }
  const label = createNode('span', 'face-text', text);
  label.style.fontSize = `${fitFontSize(text, FACE_TEXT)}px`;
  face.replaceChildren(label);
}

/**
 * Draws the coin held by the user.
 *
 * @param {Coin} coin
 * @param {{ wear: number, heads: string, tails: string }} look
 *   Wear from 0 to 1, and the options written by the user ('' shows the usual emblem).
 */
export function renderCoin(coin, { wear, heads, tails }) {
  assert(wear >= 0 && wear <= 1, 'wear goes from 0 to 1');
  nodes.coin.dataset.coin = coin.id;
  renderFace(nodes.heads, coin, { side: 'heads', wear, text: heads });
  renderFace(nodes.tails, coin, { side: 'tails', wear, text: tails });
}

/* ───────────────────────── Flying ───────────────────────── */

/**
 * @param {Result} result
 * @returns {{ spinTo: number, rest: Pose }} The final flip angle, all turns included,
 *   and the pose in which the coin stops.
 */
function landingPose(result) {
  const fullTurns = Math.floor(pose.angle / 360) + randomInt(4, 6);
  if (result === 'edge') {
    // Leaning by 2 degrees and turned sideways, it clearly reads as standing.
    const heading = randomInt(40, 58) * (randomInt(0, 1) === 0 ? -1 : 1);
    const shadow = `rotate(${heading}deg) scale(1, 0.12)`;
    return { spinTo: fullTurns * 360 + 88, rest: { angle: 88, heading, height: cssPixels('--coin') / 2, shadow } };
  }
  const angle = result === 'heads' ? 0 : 180;
  const height = cssPixels('--thickness') / 2;
  return { spinTo: fullTurns * 360 + angle, rest: { angle, heading: randomInt(-9, 9), height, shadow: 'none' } };
}

/** Up, down, then two small bounces. */
function tossFrames(result, { height: rest }) {
  const { apex, landing } = result === 'edge' ? TIMING.edge : TIMING.flat;
  const path = [
    { transform: tossTransform(pose.height), easing: RISE },
    { transform: tossTransform(TOSS_HEIGHT), offset: apex, easing: FALL },
    { transform: tossTransform(rest), offset: landing, easing: 'ease-out' },
  ];
  if (result === 'edge') {
    return [
      ...path,
      { transform: tossTransform(rest + 6), offset: 0.66, easing: 'ease-in' },
      { transform: tossTransform(rest), offset: 0.72 },
      { transform: tossTransform(rest) },
    ];
  }
  return [
    ...path,
    { transform: tossTransform(rest * 0.75, 0.25), offset: 0.805, easing: 'ease-out' },
    { transform: tossTransform(rest + 16), offset: 0.86, easing: 'ease-in' },
    { transform: tossTransform(rest), offset: 0.93, easing: 'ease-out' },
    { transform: tossTransform(rest + 4), offset: 0.965, easing: 'ease-in' },
    { transform: tossTransform(rest) },
  ];
}

/** Spins, then rocks around its final position: a little when flat, a lot on the edge. */
function spinFrames(result, spinTo, heading) {
  const rocking = result === 'edge'
    ? [[-6, 0.6], [12, 0.7], [-5, 0.79], [7, 0.87], [-1, 0.94], [0, 1]]
    : [[0, 0.78], [-5, 0.86], [2, 0.93], [0, 1]];
  return [
    { transform: flipTransform(pose.angle, pose.heading), easing: SPIN },
    ...rocking.map(([swing, offset]) => (
      { transform: flipTransform(spinTo + swing, heading), offset, easing: 'ease-in-out' }
    )),
  ];
}

/** Small and pale while the coin is high. */
function shadowFrames(result, { shadow, heading }) {
  const { apex, landing } = result === 'edge' ? TIMING.edge : TIMING.flat;
  const far = `rotate(${result === 'edge' ? heading : 0}deg) scale(0.45, 0.45)`;
  return [
    { transform: pose.shadow, opacity: SHADOW_OPACITY },
    { transform: far, opacity: 0.14, offset: apex },
    { transform: shadow, opacity: SHADOW_OPACITY, offset: landing },
    { transform: shadow, opacity: SHADOW_OPACITY },
  ];
}

/** Puts the coin down, without any animation. */
export function setPose(next = pose) {
  pose = next;
  nodes.toss.style.transform = tossTransform(pose.height);
  nodes.coin.style.transform = flipTransform(pose.angle, pose.heading);
  nodes.shadow.style.transform = pose.shadow;
}

/**
 * @param {Result} result
 * @returns {number} Milliseconds between the start of the flip and the landing,
 *   for the effects and sounds that go with it.
 */
export function landingDelay(result) {
  if (isMotionReduced()) return 0;
  const { duration, landing } = result === 'edge' ? TIMING.edge : TIMING.flat;
  return duration * landing;
}

/**
 * Plays the flip that leads to a result already drawn.
 *
 * @param {Result} result
 * @returns {Promise<void>} Settles once the coin has stopped.
 */
export async function animateFlip(result) {
  const { spinTo, rest } = landingPose(result);

  if (isMotionReduced()) {
    setPose(rest);
    await nodes.coin.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 }).finished;
    return;
  }

  const { duration } = result === 'edge' ? TIMING.edge : TIMING.flat;
  const options = { duration, fill: 'forwards' };
  const animations = [
    nodes.toss.animate(tossFrames(result, rest), options),
    nodes.coin.animate(spinFrames(result, spinTo, rest.heading), options),
    nodes.shadow.animate(shadowFrames(result, rest), options),
  ];
  // The edge takes its time: it only happens once in a thousand flips.
  flight = result === 'edge' ? [] : animations;
  try {
    await Promise.all(animations.map((animation) => animation.finished));
  } finally {
    // Even if an animation is interrupted, the coin must end up showing the result.
    flight = [];
    setPose(rest);
    for (const animation of animations) animation.cancel();
  }
}

/**
 * Brings the coin down at once, for those who do not want to wait. The result was
 * drawn before the flip: hurrying changes nothing to it.
 *
 * @returns {number | null} Milliseconds until the coin lands, for the effects and the sounds
 *   that go with it. Null when there is nothing to hurry.
 */
export function hurryFlip() {
  const elapsed = flight.length > 0 ? flight[0].currentTime : 0;
  const left = landingDelay('heads') - elapsed;
  if (elapsed < HURRY.after || left <= 0) return null;
  for (const animation of flight) animation.updatePlaybackRate(HURRY.rate);
  flight = [];
  return left / HURRY.rate;
}
