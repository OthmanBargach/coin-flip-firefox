// Discreet sounds synthesised with the Web Audio API: no audio files to ship.

let ctx = null;
let master = null;
let enabled = true;

export function setSoundEnabled(value) {
  enabled = value;
}

function audio() {
  if (!enabled) return null;
  if (!ctx) {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function ping(c, at, freq, duration, gain) {
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, at);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(gain, at + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(env).connect(master);
  osc.start(at);
  osc.stop(at + duration + 0.05);
}

function tick(c, at, gain, freq = 2200) {
  const length = Math.floor(c.sampleRate * 0.03);
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 1.2;
  const env = c.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start(at);
}

/** Metallic "ting" when the thumb flicks the coin. */
export function playToss() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  tick(c, t, 0.5, 3000);
  ping(c, t, 2350, 0.7, 0.05);
  ping(c, t, 3970, 0.45, 0.025);
  ping(c, t, 6150, 0.25, 0.012);
}

/** Landing and small bounces, `delay` seconds from now. */
export function playLand(delay = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  [0, 0.14, 0.24].forEach((offset, i) => {
    const g = [0.9, 0.45, 0.2][i];
    tick(c, t + offset, g, 1700);
    ping(c, t + offset, 2600, 0.25, 0.02 * g);
  });
}

/** Wobbling ring for the (rare) landing on the edge. */
export function playEdge(delay = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  tick(c, t, 0.9, 1700);
  for (let i = 0; i < 7; i++) {
    const at = t + 0.1 + i * 0.11 * (1 - i * 0.07);
    tick(c, at, 0.35 * (1 - i / 8), 2400);
  }
  ping(c, t + 0.9, 2350, 1.6, 0.04);
  ping(c, t + 0.9, 3520, 1.2, 0.02);
}

/** Soft arpeggio when a new coin is unlocked. */
export function playUnlock() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  [880, 1108.7, 1318.5, 1760].forEach((f, i) => ping(c, t + i * 0.07, f, 0.5, 0.03));
}
