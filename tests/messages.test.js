import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COINS } from '../src/lib/coins.js';
import { RESULTS } from '../src/lib/stats.js';
import { list, read } from './files.js';
import { charactersOf } from './fonts.js';

const LANGUAGES = list('messages.json').map((path) => path.split('/')[1]);
const messages = Object.fromEntries(LANGUAGES.map((code) => [code, JSON.parse(read(`_locales/${code}/messages.json`))]));
const reference = messages.en;

/** Texts that depend on a number come in two forms: tn('flips', 3) reads flips_one or flips_other. */
const PLURALS = list('.js').flatMap((path) => [...read(path).matchAll(/\btn\('(\w+)'/g)].map((match) => match[1]));

const SEASONAL_COINS = COINS.filter(({ unlock }) => unlock.type === 'season').map(({ id }) => id);

/** Messages whose name is put together by the code: none of them appears whole in a file. */
const COMPOSED = [
  ...COINS.map(({ id }) => `coin_${id}`),
  ...SEASONAL_COINS.flatMap((id) => [`season_${id}`, `dates_${id}`, `how_${id}`, `when_${id}`]),
  ...RESULTS.map((result) => `letter_${result}`),
  ...Array.from({ length: 8 }, (_, i) => `quip_${i + 1}`),
  ...PLURALS.flatMap((key) => [`${key}_one`, `${key}_other`]),
];

/** Names of the messages that the code, the page and the manifest ask for. */
function usedMessages() {
  const code = [...list('.js'), 'popup/popup.html', 'manifest.json'].map(read).join('\n');
  const patterns = [/data-i18n(?:-\w+)?="(\w+)"/g, /__MSG_(\w+)__/g, /'(\w+)'/g];
  const words = patterns.flatMap((pattern) => [...code.matchAll(pattern)].map((match) => match[1]));
  return new Set([...COMPOSED, ...words]);
}

test('every language has the same messages, with the same placeholders', () => {
  const shape = (all) => Object.entries(all).map(([key, { placeholders }]) => [key, Object.keys(placeholders ?? {})]);
  assert.ok(LANGUAGES.length >= 2);
  for (const code of LANGUAGES) assert.deepEqual(shape(messages[code]), shape(reference), code);
});

test('the letters of the results are different from one another', () => {
  for (const code of LANGUAGES) {
    const letters = RESULTS.map((result) => messages[code][`letter_${result}`].message);
    assert.equal(new Set(letters).size, RESULTS.length, code);
    for (const letter of letters) assert.equal(letter.length, 1, code);
  }
});

test('each placeholder is used in its message, and the other way round', () => {
  for (const code of LANGUAGES) {
    for (const [key, { message, placeholders = {} }] of Object.entries(messages[code])) {
      const used = [...message.matchAll(/\$(\w+)\$/g)].map((match) => match[1].toLowerCase());
      assert.deepEqual(used.toSorted(), Object.keys(placeholders).toSorted(), `${code}: ${key}`);
    }
  }
});

test('no message is missing, and none is useless', () => {
  const used = usedMessages();
  for (const key of COMPOSED) assert.ok(key in reference, `missing message "${key}"`);
  for (const match of read('popup/popup.html').matchAll(/data-i18n(?:-\w+)?="(\w+)"/g)) assert.ok(match[1] in reference, `missing message "${match[1]}"`);
  for (const path of list('.js')) {
    for (const match of read(path).matchAll(/\bt\('(\w+)'/g)) assert.ok(match[1] in reference, `${path}: missing message "${match[1]}"`);
  }
  assert.deepEqual(Object.keys(reference).filter((key) => !used.has(key)), []);
});

test('texts respect the limits of the add-ons site and of the interface', () => {
  const limits = {
    extName: 45, extDescription: 132, edge: 13, edgeQuip: 40, optionsSwitch: 27, optionsOff: 34, optionsOn: 34,
    isNew: 9, inHand: 9, unused: 14, resetQuestion: 19, wonEdge: 22, wonSeason: 22,
  };
  const families = [[/^quip_/, 33], [/^coin_/, 12], [/^when/, 14], [/^how/, 33]];
  for (const code of LANGUAGES) {
    for (const [key, { message }] of Object.entries(messages[code])) {
      const limit = limits[key] ?? families.find(([pattern]) => pattern.test(key))?.[1] ?? Infinity;
      assert.ok(message.length <= limit, `${code}: "${key}" has ${message.length} characters, ${limit} at most`);
    }
  }
});

test('the bundled fonts can draw every character of the texts', () => {
  const texts = LANGUAGES.flatMap((code) => Object.values(messages[code]).map(({ message }) => message)).join('');
  const characters = new Set(texts.replaceAll('\u00a0', '')); // the browser draws a no-break space by itself
  assert.ok(characters.size > 60);
  for (const path of ['fonts/LilitaOne-Regular.ttf', 'fonts/Nunito-latin.woff2']) {
    const canDraw = charactersOf(path);
    assert.ok(canDraw('A') && !canDraw('漢'), `${path} was not read properly`);
    assert.deepEqual([...characters].filter((character) => !canDraw(character)), [], path);
  }
});
