// Discreet sounds, synthesised with the Web Audio API: there is no audio file to ship.
//
// Two ingredients: ping() is a pure tone that fades out (metal ringing), tick() is a
// very short burst of filtered noise (metal hitting the table). Every sound is a
// handful of them, scheduled ahead of time so that they match the animation.

/** Overall volume, from 0 to 1. */
const VOLUME = 0.35;

/** Length of a tick, in seconds. */
const TICK_LENGTH = 0.03;

/** Exponential fades cannot reach 0: they start from and end at this inaudible level. */
const SILENCE = 0.0001;

/**
 * @typedef {object} Mixer
 * @property {AudioContext} context
 * @property {GainNode} output Everything goes through it: muting is setting its gain to 0.
 * @property {AudioBuffer} noise The burst used by every tick, generated once.
 */

/** @type {Mixer | null} Created by the first sound: browsers want a user gesture before that. */
let mixer = null;
let enabled = true;

/** @type {GainNode | null} What the sounds of the latest landing go through. */
let landing = null;

/** @returns {AudioBuffer} White noise that dies away. */
function createNoise(context) {
  const length = Math.floor(context.sampleRate * TICK_LENGTH);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  return buffer;
}

/** @returns {Mixer} */
function createMixer() {
  const context = new AudioContext();
  const output = context.createGain();
  output.gain.value = VOLUME;
  output.connect(context.destination);
  return { context, output, noise: createNoise(context) };
}

/**
 * Runs `play` if the sound is on. A sound is never worth breaking a flip:
 * if the device has no working audio output, the extension just stays silent.
 *
 * @param {(mixer: Mixer, now: number) => void} play
 */
function withMixer(play) {
  if (!enabled) return;
  try {
    mixer ??= createMixer();
    if (mixer.context.state === 'suspended') mixer.context.resume().catch(console.warn);
    play(mixer, mixer.context.currentTime);
  } catch (error) {
    console.warn('No sound', error);
  }
}

/**
 * @param {Mixer} target
 * @param {{ at: number, frequency: number, length: number, gain: number }} tone Times in seconds.
 */
function ping({ context, output }, { at, frequency, length, gain }) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.frequency.setValueAtTime(frequency, at);
  envelope.gain.setValueAtTime(SILENCE, at);
  envelope.gain.exponentialRampToValueAtTime(gain, at + 0.004);
  envelope.gain.exponentialRampToValueAtTime(SILENCE, at + length);
  oscillator.connect(envelope).connect(output);
  oscillator.start(at);
  oscillator.stop(at + length + 0.05);
}

/**
 * @param {Mixer} target
 * @param {{ at: number, frequency: number, gain: number }} hit Time in seconds.
 */
function tick({ context, output, noise }, { at, frequency, gain }) {
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = 1.2;
  const envelope = context.createGain();
  envelope.gain.value = gain;
  source.connect(filter).connect(envelope).connect(output);
  source.start(at);
}

/**
 * Sounds are scheduled when the coin leaves, but a flip can be cut short: the new
 * landing then replaces the one that was planned.
 *
 * @param {Mixer} target
 * @returns {Mixer} The same, for the sounds of one landing.
 */
function replaceLanding(target) {
  landing?.disconnect();
  landing = target.context.createGain();
  landing.connect(target.output);
  return { ...target, output: landing };
}

/**
 * Turns the sound on or off, including the sounds already scheduled.
 * @param {boolean} value
 */
export function setSoundEnabled(value) {
  enabled = value;
  if (mixer) mixer.output.gain.value = value ? VOLUME : 0;
}

/** Metallic "ting" when the thumb flicks the coin. */
export function playToss() {
  withMixer((target, now) => {
    tick(target, { at: now, frequency: 3000, gain: 0.5 });
    ping(target, { at: now, frequency: 2350, length: 0.7, gain: 0.05 });
    ping(target, { at: now, frequency: 3970, length: 0.45, gain: 0.025 });
    ping(target, { at: now, frequency: 6150, length: 0.25, gain: 0.012 });
  });
}

/**
 * The coin hits the table, then bounces twice.
 * @param {number} delay Seconds until the first hit.
 */
export function playLanding(delay) {
  const bounces = [{ after: 0, force: 0.9 }, { after: 0.14, force: 0.45 }, { after: 0.24, force: 0.2 }];
  withMixer((target, now) => {
    const table = replaceLanding(target);
    for (const { after, force } of bounces) {
      const at = now + delay + after;
      tick(table, { at, frequency: 1700, gain: force });
      ping(table, { at, frequency: 2600, length: 0.25, gain: 0.02 * force });
    }
  });
}

/**
 * The coin wobbles on its edge, faster and faster, then rings: it stays up!
 * @param {number} delay Seconds until it touches the table.
 */
export function playEdgeLanding(delay) {
  const wobbles = 7;
  withMixer((target, now) => {
    const start = now + delay;
    tick(target, { at: start, frequency: 1700, gain: 0.9 });
    for (let i = 0; i < wobbles; i += 1) {
      const at = start + 0.1 + i * 0.11 * (1 - i * 0.07);
      tick(target, { at, frequency: 2400, gain: 0.35 * (1 - i / (wobbles + 1)) });
    }
    ping(target, { at: start + 0.9, frequency: 2350, length: 1.6, gain: 0.04 });
    ping(target, { at: start + 0.9, frequency: 3520, length: 1.2, gain: 0.02 });
  });
}

/** Rising arpeggio (A major) when a new coin joins the collection. */
export function playUnlock() {
  const notes = [880, 1108.7, 1318.5, 1760];
  withMixer((target, now) => {
    notes.forEach((frequency, i) => ping(target, { at: now + i * 0.07, frequency, length: 0.5, gain: 0.03 }));
  });
}
