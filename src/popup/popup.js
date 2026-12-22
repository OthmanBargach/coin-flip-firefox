import { initI18n, t, applyI18n } from '../lib/i18n.js';
import { loadState, saveState } from '../lib/storage.js';
import { tossResult, randomInt, randomFloat } from '../lib/random.js';
import { COINS, coinById, wearOf, findNewUnlocks } from '../lib/coins.js';
import { currentSeason, seasonById } from '../lib/seasons.js';
import { recordFlip, streakOdds, resetStats } from '../lib/stats.js';
import * as sound from '../lib/sound.js';

const $ = (id) => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};
const mod = (n, m) => ((n % m) + m) % m;

const isDev = location.protocol.startsWith('http');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const css = getComputedStyle(document.documentElement);
const COIN = parseFloat(css.getPropertyValue('--coin')) || 132;
const THICK = parseFloat(css.getPropertyValue('--thickness')) || 10;
const RADIUS = COIN / 2;
const EDGE_SEGMENTS = 40;
const TOSS_HEIGHT = 165;
const QUIPS = 8;

const ui = {
  stage: $('stage'),
  particles: $('particles'),
  toss: $('toss'),
  coin: $('coin'),
  shadow: $('shadow'),
  edge: $('edge'),
  glyphHeads: $('glyph-heads'),
  glyphTails: $('glyph-tails'),
  resultBox: document.querySelector('.result'),
  resultMain: $('result-main'),
  resultSub: $('result-sub'),
  streak: $('streak'),
  history: $('history'),
  flipBtn: $('flip-btn'),
  soundBtn: $('sound-btn'),
  decisionToggle: $('decision-toggle'),
  decisionFields: $('decision-fields'),
  decisionHeads: $('decision-heads'),
  decisionTails: $('decision-tails'),
  collection: $('collection'),
  stats: $('stats'),
  resetBtn: $('reset-btn'),
  toast: $('toast'),
  seasonBadge: $('season-badge'),
};

await initI18n();
applyI18n();

const state = await loadState();
const params = new URLSearchParams(location.search);
const season = isDev && params.has('season') ? seasonById(params.get('season')) : currentSeason();

/** Where the coin currently rests (kept between flips so the next toss starts from there). */
const pose = { angle: 0, tilt: 0, z: THICK / 2, shadow: [1, 1, 0] };
let busy = false;
let lastQuip = 0;

/* ───────────────────────── Coin rendering ───────────────────────── */

const coinTransform = (angle, tilt) => `rotateZ(${tilt}deg) rotateX(${angle}deg)`;
const tossTransform = (z) => `translate3d(0, 0, ${z}px)`;
const shadowTransform = ([sx, sy, rot = 0]) => `rotate(${rot}deg) scale(${sx}, ${sy})`;

function buildEdge() {
  const width = (2 * Math.PI * RADIUS) / EDGE_SEGMENTS + 0.8;
  const segments = [];
  for (let i = 0; i < EDGE_SEGMENTS; i++) {
    const a = (i * 360) / EDGE_SEGMENTS;
    const seg = el('div', 'seg');
    seg.style.width = `${width}px`;
    seg.style.marginLeft = `${-width / 2}px`;
    seg.style.marginTop = `${-THICK / 2}px`;
    seg.style.transform = `rotateZ(${a}deg) translateY(${RADIUS - 0.8}px) rotateX(90deg)`;
    const shade = 0.75 + 0.35 * Math.cos(((a - 180) * Math.PI) / 180);
    seg.style.filter = `brightness(${shade.toFixed(2)})`;
    segments.push(seg);
  }
  ui.edge.replaceChildren(...segments);
}

function setGlyph(node, text, fallback) {
  const value = text.trim();
  node.classList.toggle('is-text', Boolean(value));
  node.textContent = value || fallback;
  if (!value) {
    node.style.fontSize = '';
    return;
  }
  const len = [...value].length;
  node.style.fontSize = len <= 3 ? '0.3em' : len <= 6 ? '0.2em' : len <= 11 ? '0.15em' : '0.115em';
}

function renderCoin() {
  const coin = coinById(state.selectedCoin);
  ui.coin.dataset.coin = coin.id;
  const wear = wearOf(state.coinFlips[coin.id]);
  for (const face of ui.coin.querySelectorAll('.face')) face.style.setProperty('--wear', wear.toFixed(3));

  const d = state.decision;
  setGlyph(ui.glyphHeads, d.enabled ? d.heads : '', coin.glyph);
  setGlyph(ui.glyphTails, d.enabled ? d.tails : '', '1');
}

/* ───────────────────────── Animation ───────────────────────── */

function tossKeyframes(result) {
  const from = pose.z;
  const rest = result === 'edge' ? RADIUS : THICK / 2;
  const up = 'cubic-bezier(.2,.75,.35,1)';
  const down = 'cubic-bezier(.6,0,.85,.45)';
  if (result === 'edge') {
    return [
      { transform: tossTransform(from), easing: up },
      { transform: tossTransform(TOSS_HEIGHT + 30), offset: 0.32, easing: down },
      { transform: tossTransform(rest), offset: 0.6, easing: 'ease-out' },
      { transform: tossTransform(rest + 6), offset: 0.66, easing: 'ease-in' },
      { transform: tossTransform(rest), offset: 0.72 },
      { transform: tossTransform(rest) },
    ];
  }
  return [
    { transform: tossTransform(from), easing: up },
    { transform: tossTransform(TOSS_HEIGHT), offset: 0.42, easing: down },
    { transform: tossTransform(rest), offset: 0.78, easing: 'ease-out' },
    { transform: tossTransform(rest + 16), offset: 0.86, easing: 'ease-in' },
    { transform: tossTransform(rest), offset: 0.93, easing: 'ease-out' },
    { transform: tossTransform(rest + 4), offset: 0.965, easing: 'ease-in' },
    { transform: tossTransform(rest) },
  ];
}

function coinKeyframes(result, start, end, tiltFrom, tiltTo) {
  const spin = 'cubic-bezier(.22,.6,.3,1)';
  const k = (angle, offset, easing) => ({
    transform: coinTransform(angle, tiltTo),
    ...(offset != null && { offset }),
    ...(easing && { easing }),
  });
  if (result === 'edge') {
    const upright = end + 2; // `end` leans 2° so the coin settles slightly tilted
    return [
      { transform: coinTransform(start, tiltFrom), easing: spin },
      k(upright - 8, 0.6, 'ease-in-out'),
      k(upright + 10, 0.7, 'ease-in-out'),
      k(upright - 7, 0.79, 'ease-in-out'),
      k(upright + 5, 0.87, 'ease-in-out'),
      k(upright - 3, 0.94, 'ease-in-out'),
      k(end),
    ];
  }
  return [
    { transform: coinTransform(start, tiltFrom), easing: spin },
    k(end, 0.78, 'ease-out'),
    k(end - 5, 0.86, 'ease-in-out'),
    k(end + 2, 0.93, 'ease-in-out'),
    k(end),
  ];
}

function shadowKeyframes(result, rest) {
  const from = pose.shadow;
  const land = result === 'edge' ? 0.6 : 0.78;
  const apex = result === 'edge' ? 0.32 : 0.42;
  return [
    { transform: shadowTransform(from), opacity: 0.55 },
    { transform: shadowTransform([0.45, 0.45, rest[2]]), opacity: 0.14, offset: apex },
    { transform: shadowTransform(rest), opacity: 0.55, offset: land },
    { transform: shadowTransform(rest), opacity: 0.55 },
  ];
}

async function animateCoin(result) {
  const turns = randomInt(4, 6);
  const base = pose.angle - mod(pose.angle, 360) + turns * 360;
  const end = base + (result === 'heads' ? 0 : result === 'tails' ? 180 : 88);
  // On the edge, the coin is also turned around the vertical axis so it clearly reads as "standing".
  const tilt = result === 'edge'
    ? (randomFloat() < 0.5 ? -1 : 1) * randomInt(40, 58)
    : Math.round((randomFloat() * 2 - 1) * 9);
  const rest = {
    angle: mod(end, 360),
    tilt,
    z: result === 'edge' ? RADIUS : THICK / 2,
    shadow: result === 'edge' ? [1, 0.12, tilt] : [1, 1, 0],
  };

  if (reducedMotion.matches) {
    applyPose(rest);
    await ui.coin.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 }).finished;
    if (result === 'edge') sound.playEdge();
    else sound.playLand();
    return;
  }

  const duration = result === 'edge' ? 2800 : 1700;
  const landAt = (duration * (result === 'edge' ? 0.6 : 0.78)) / 1000;
  if (result === 'edge') sound.playEdge(landAt);
  else sound.playLand(landAt);

  const opts = { duration, fill: 'forwards' };
  const animations = [
    ui.toss.animate(tossKeyframes(result), opts),
    ui.coin.animate(coinKeyframes(result, pose.angle, end, pose.tilt, tilt), opts),
    ui.shadow.animate(shadowKeyframes(result, rest.shadow), opts),
  ];
  await Promise.all(animations.map((a) => a.finished));
  applyPose(rest);
  animations.forEach((a) => a.cancel());
}

function applyPose(next) {
  Object.assign(pose, next);
  ui.toss.style.transform = tossTransform(pose.z);
  ui.coin.style.transform = coinTransform(pose.angle, pose.tilt);
  ui.shadow.style.transform = shadowTransform(pose.shadow);
}

/* ───────────────────────── Flip ───────────────────────── */

async function flip(force) {
  if (busy) return;
  busy = true;
  ui.flipBtn.disabled = true;
  ui.stage.classList.remove('is-edge');

  const result = force ?? tossResult();
  showPending();
  sound.playToss();
  await animateCoin(result);

  recordFlip(state.stats, result);
  state.coinFlips[state.selectedCoin] = (state.coinFlips[state.selectedCoin] ?? 0) + 1;
  const unlocked = findNewUnlocks(state, { season, result });
  state.unlocked.push(...unlocked);
  saveState(state);

  if (result === 'edge') ui.stage.classList.add('is-edge');
  showResult(result);
  renderCoin();
  renderStreak();
  renderHistory();
  renderCollection();
  renderStats();
  if (unlocked.length) {
    sound.playUnlock();
    unlocked.forEach((id) => toast(t('toastUnlocked', t(`coin_${id}`))));
  }

  busy = false;
  ui.flipBtn.disabled = false;
}

function showPending() {
  ui.resultBox.classList.remove('pop');
  ui.resultMain.classList.add('is-pending');
  ui.resultMain.textContent = t('flipping');
  ui.resultSub.textContent = ' ';
}

function pickQuip() {
  let n;
  do n = randomInt(1, QUIPS);
  while (n === lastQuip);
  lastQuip = n;
  return t(`quip_${n}`);
}

function showResult(result) {
  ui.resultMain.classList.remove('is-pending');
  if (result === 'edge') {
    ui.resultMain.textContent = t('edge');
    ui.resultSub.textContent = t('edgeQuip');
  } else {
    const side = t(result);
    const option = state.decision.enabled ? state.decision[result].trim() : '';
    ui.resultMain.textContent = option || side;
    ui.resultSub.textContent = option ? `${side} · ${pickQuip()}` : pickQuip();
  }
  void ui.resultBox.offsetWidth; // restart the pop animation
  ui.resultBox.classList.add('pop');
}

/* ───────────────────────── Streak & history ───────────────────────── */

function renderStreak() {
  const { side, count } = state.stats.streak;
  ui.streak.classList.toggle('hot', count >= 3);
  if (!side || count < 2) {
    ui.streak.textContent = ' ';
    return;
  }
  const label = `${count >= 3 ? '🔥 ' : ''}${t('streakText', [count, t(side)])}`;
  ui.streak.replaceChildren(
    el('span', null, label),
    el('span', 'odds', ` · ${t('streakOdds', streakOdds(count).toLocaleString())}`),
  );
}

function renderHistory() {
  const dots = [...state.stats.history].reverse().map((r) => el('i', r));
  ui.history.replaceChildren(...dots);
}

/* ───────────────────────── Collection ───────────────────────── */

function lockHint(coin) {
  const u = coin.unlock;
  if (u.type === 'flips') return t('lockedFlips', u.n);
  if (u.type === 'edge') return t('lockedEdge');
  if (u.type === 'season') return t('lockedSeason', t(`season_${u.season}`));
  return '';
}

function renderCollection() {
  const cards = COINS.map((coin) => {
    const owned = state.unlocked.includes(coin.id);
    const selected = state.selectedCoin === coin.id;
    const card = el('button', 'coin-card');
    card.type = 'button';
    card.disabled = !owned;
    card.setAttribute('aria-pressed', String(selected));

    const art = el('div', 'coin-art');
    art.dataset.coin = coin.id;
    art.style.setProperty('--wear', wearOf(state.coinFlips[coin.id]).toFixed(3));
    art.append(el('span', 'glyph', coin.glyph));

    const meta = owned
      ? t('wear', Math.round(wearOf(state.coinFlips[coin.id]) * 100))
      : lockHint(coin);

    card.append(art, el('span', 'name', t(`coin_${coin.id}`)), el('span', 'meta', meta));
    if (selected) card.append(el('span', 'badge', t('inHand')));

    card.addEventListener('click', () => {
      state.selectedCoin = coin.id;
      saveState(state);
      renderCoin();
      renderCollection();
    });
    return card;
  });
  ui.collection.replaceChildren(...cards);
}

/* ───────────────────────── Stats ───────────────────────── */

function renderStats() {
  const s = state.stats;
  const pct = (n) => (s.total ? `${Math.round((n / s.total) * 100)} %` : '');
  const streakValue = ({ side, count }) => (side && count ? `${count} × ${t(side)}` : '—');
  const tile = (label, value, extra, wide) => {
    const box = el('div', wide ? 'wide' : null);
    const dd = el('dd', null, String(value));
    if (extra) dd.append(el('small', null, extra));
    box.append(el('dt', null, label), dd);
    return box;
  };
  ui.stats.replaceChildren(
    tile(t('statTotal'), s.total.toLocaleString(), null, true),
    tile(t('statHeads'), s.heads.toLocaleString(), pct(s.heads)),
    tile(t('statTails'), s.tails.toLocaleString(), pct(s.tails)),
    tile(t('statCurrentStreak'), streakValue(s.streak)),
    tile(t('statBestStreak'), streakValue(s.best)),
    tile(t('statEdges'), s.edges.toLocaleString()),
    tile(t('statCoins'), `${state.unlocked.length} / ${COINS.length}`),
  );
}

let resetTimer = null;
ui.resetBtn.addEventListener('click', () => {
  if (!ui.resetBtn.classList.contains('confirm')) {
    ui.resetBtn.classList.add('confirm');
    ui.resetBtn.textContent = t('statsResetConfirm');
    resetTimer = setTimeout(restoreResetBtn, 3500);
    return;
  }
  clearTimeout(resetTimer);
  restoreResetBtn();
  resetStats(state.stats);
  saveState(state);
  renderStats();
  renderStreak();
  renderHistory();
  toast(t('statsResetDone'));
});

function restoreResetBtn() {
  ui.resetBtn.classList.remove('confirm');
  ui.resetBtn.textContent = t('statsReset');
}

/* ───────────────────────── Toast ───────────────────────── */

const toastQueue = [];
let toastBusy = false;

function toast(message) {
  toastQueue.push(message);
  if (!toastBusy) nextToast();
}

function nextToast() {
  const message = toastQueue.shift();
  if (!message) {
    toastBusy = false;
    return;
  }
  toastBusy = true;
  ui.toast.textContent = message;
  ui.toast.classList.add('show');
  setTimeout(() => {
    ui.toast.classList.remove('show');
    setTimeout(nextToast, 300);
  }, 2200);
}

/* ───────────────────────── Season ───────────────────────── */

function renderSeason() {
  if (!season) return;
  document.body.dataset.season = season.id;
  ui.seasonBadge.hidden = false;
  ui.seasonBadge.textContent = season.badge;
  ui.seasonBadge.title = t('seasonActive', t(`season_${season.id}`));

  if (reducedMotion.matches) return;
  const flakes = Array.from({ length: 14 }, () => {
    const p = el('span', null, season.particles[randomInt(0, season.particles.length - 1)]);
    p.style.left = `${randomFloat() * 100}%`;
    p.style.fontSize = `${9 + randomFloat() * 8}px`;
    p.style.animationDuration = `${6 + randomFloat() * 6}s`;
    p.style.animationDelay = `${-randomFloat() * 12}s`;
    p.style.setProperty('--drift', `${(randomFloat() * 2 - 1) * 40}px`);
    p.style.setProperty('--o', (0.2 + randomFloat() * 0.35).toFixed(2));
    return p;
  });
  ui.particles.replaceChildren(...flakes);
}

/* ───────────────────────── Controls ───────────────────────── */

function renderSound() {
  ui.soundBtn.setAttribute('aria-pressed', String(state.sound));
  const label = t(state.sound ? 'soundOn' : 'soundOff');
  ui.soundBtn.setAttribute('aria-label', label);
  ui.soundBtn.title = label;
  sound.setSoundEnabled(state.sound);
}

ui.soundBtn.addEventListener('click', () => {
  state.sound = !state.sound;
  saveState(state);
  renderSound();
});

function renderDecision() {
  const d = state.decision;
  ui.decisionToggle.checked = d.enabled;
  ui.decisionFields.hidden = !d.enabled;
  ui.decisionHeads.value = d.heads;
  ui.decisionTails.value = d.tails;
}

ui.decisionToggle.addEventListener('change', () => {
  state.decision.enabled = ui.decisionToggle.checked;
  ui.decisionFields.hidden = !state.decision.enabled;
  saveState(state);
  renderCoin();
  if (state.decision.enabled) ui.decisionHeads.focus();
});

let decisionSave = null;
for (const [input, key] of [[ui.decisionHeads, 'heads'], [ui.decisionTails, 'tails']]) {
  input.addEventListener('input', () => {
    state.decision[key] = input.value;
    renderCoin();
    clearTimeout(decisionSave);
    decisionSave = setTimeout(() => saveState(state), 300);
  });
}

ui.flipBtn.addEventListener('click', () => flip());

document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || e.repeat) return;
  if (e.target.closest('input, textarea, button, select')) return;
  if ($('view-flip').hidden) return;
  e.preventDefault();
  flip();
});

/* Tabs */
const tabs = [...document.querySelectorAll('[role="tab"]')];
function selectTab(tab) {
  for (const other of tabs) {
    const active = other === tab;
    other.setAttribute('aria-selected', String(active));
    other.tabIndex = active ? 0 : -1;
    $(other.getAttribute('aria-controls')).hidden = !active;
  }
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (e) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    const next = tabs[mod(i + dir, tabs.length)];
    selectTab(next);
    next.focus();
  });
});

/* ───────────────────────── Init ───────────────────────── */

buildEdge();
applyPose(pose);
renderCoin();
renderSound();
renderDecision();
renderStreak();
renderHistory();
renderCollection();
renderStats();
renderSeason();

if (isDev) {
  // Local preview helpers, e.g. pof.flip('edge') in the console.
  globalThis.pof = { flip, state };
}
