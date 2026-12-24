// Rules of the interface that are easy to break without noticing. Each one comes from
// a flaw found while auditing the design: see the comments of the style sheets.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { list, read } from './files.js';

const withoutComments = (css) => css.replace(/\/\*.*?\*\//gs, '');
const sheets = Object.fromEntries(list('.css').map((path) => [path, withoutComments(read(path))]));
const interfaceCss = sheets['popup/popup.css'];
const html = read('popup/popup.html');

test('the colours of the interface are named in base.css, and only there', () => {
  assert.deepEqual(interfaceCss.match(/#[\da-f]{3,8}\b/gi) ?? [], []);
  const names = [...sheets['popup/base.css'].matchAll(/^\s+(--[\w-]+): #[\da-f]{3,8};/gmi)].map((match) => match[1]);
  assert.ok(names.length > 10 && new Set(names).size === names.length, 'a colour is defined twice');
  for (const name of names) {
    assert.ok(Object.values(sheets).some((css) => css.includes(`var(${name})`)), `${name} is never used`);
  }
});

test('texts have one of the five planned sizes', () => {
  const sizes = [...sheets['popup/base.css'].matchAll(/--size-\w+: (\d+)px/g)].map((match) => Number(match[1]));
  assert.deepEqual(sizes, [44, 26, 22, 16, 14]);
  const rules = [...interfaceCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => [selector.trim(), body]);
  for (const [selector, body] of rules) {
    // The drawings of the coins are sized with font-size too: they are not texts.
    if (selector.endsWith('.coin-art')) continue;
    for (const [, size] of body.matchAll(/font(?:-size)?:([^;]+);/g)) assert.match(size, /var\(--size-\w+\)/, selector);
  }
});

test('distances are taken from the scale of base.css', () => {
  for (const [, property, value] of interfaceCss.matchAll(/\b((?:margin|padding|gap|row-gap|column-gap)(?:-\w+)*):([^;}]+)/g)) {
    assert.doesNotMatch(value, /\d+px/, `${property}:${value}`);
  }
});

test('the display font is kept for big words', () => {
  const small = /var\(--size-(?:control|detail)\)[^;]*var\(--display\)/;
  for (const [path, css] of Object.entries(sheets)) assert.equal(small.exec(css), null, path);
});

test('what looks like a button is a button', () => {
  const raised = [...html.matchAll(/<(\w+)[^>]*class="[^"]*\braised\b/g)].map((match) => match[1]);
  assert.ok(raised.length > 5);
  assert.deepEqual(raised.filter((tag) => tag !== 'button'), []);
});

test('nothing on the page moves for ever', () => {
  // More than five seconds of movement would need a button to stop it (WCAG 2.2.2).
  for (const [path, css] of Object.entries(sheets)) {
    assert.equal(css.includes('infinite'), false, path);
    for (const [, seconds] of css.matchAll(/animation: \w+ ([\d.]+)s/g)) assert.ok(Number(seconds) <= 5, `${path}: ${seconds}s`);
  }
});
