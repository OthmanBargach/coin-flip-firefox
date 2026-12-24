// Checks on what is shipped: permissions, security policy, and values that are
// written in two places because CSS and HTML cannot import a constant.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { OPTION_LENGTH } from '../src/lib/state.js';
import { list, read } from './files.js';

const manifest = JSON.parse(read('manifest.json'));
const html = read('popup/popup.html');

/** Page of the project. The only address in the extension: a link, that opens in a tab if the user clicks. */
const PROJECT = 'https://github.com/OthmanBargach/coin-flip-firefox';

test('the only permission is storage, and no data collection is declared', () => {
  assert.deepEqual(manifest.permissions, ['storage']);
  for (const key of ['host_permissions', 'optional_permissions', 'optional_host_permissions', 'content_scripts', 'background', 'web_accessible_resources']) {
    assert.equal(key in manifest, false, `unexpected "${key}" in the manifest`);
  }
  assert.deepEqual(manifest.browser_specific_settings.gecko.data_collection_permissions, { required: ['none'] });
});

test('the security policy forbids everything but the files of the extension', () => {
  const policy = manifest.content_security_policy.extension_pages.split('; ');
  assert.equal(policy[0], "default-src 'none'");
  assert.equal(policy.some((rule) => rule.startsWith('connect-src')), false, 'no network access');
  for (const rule of policy) assert.match(rule, /^[a-z-]+ '(none|self)'$/);
});

test('the page has no inline script, style or event handler', () => {
  const page = html.replace(/<!--.*?-->/gs, '');
  assert.equal((page.match(/<script/g) ?? []).length, 1);
  assert.match(page, /<script type="module" src="popup\.js"><\/script>/);
  assert.doesNotMatch(page, /<style|\sstyle=|\son\w+=|javascript:/i);
});

test('nothing refers to a remote address, except the link to the project', () => {
  const namespace = 'http://www.w3.org/2000/svg'; // a name, never downloaded
  const link = `<a class="link" id="help" href="${PROJECT}#readme" target="_blank" rel="noopener noreferrer"`;
  assert.ok(html.includes(link), 'the link to the project has changed');
  assert.equal(manifest.homepage_url, PROJECT);
  const texts = list().filter((path) => /\.(js|css|html|svg|json)$/.test(path));
  assert.ok(texts.length > 15);
  for (const path of texts) {
    const text = read(path).replaceAll(namespace, '').replace(link, '').replace(`"homepage_url": "${PROJECT}"`, '');
    assert.doesNotMatch(text, /\w:\/\/|["'(]\/\//, path);
  }
});

test('every file is used, and every file used exists', () => {
  const files = list();
  const texts = files.filter((path) => /\.(js|css|html|json)$/.test(path)).map((path) => [path, read(path)]);
  const references = texts.flatMap(([path, text]) => (
    [...text.matchAll(/["'(]((?:\.{0,2}\/)?[\w./-]+\.(?:js|css|svg|html|ttf|woff2))["')]/g)].map(([, target]) => {
      // Paths of the manifest start from the root of the extension, the others from their file.
      return new URL(target, `file:///${path}`).pathname.slice(1);
    })
  ));
  for (const target of references) assert.ok(files.includes(target), `"${target}" does not exist`);
  const notReferenced = files.filter((path) => !references.includes(path) && !path.startsWith('_locales/'));
  assert.deepEqual(notReferenced.toSorted(), ['fonts/LilitaOne-OFL.txt', 'fonts/Nunito-OFL.txt', 'manifest.json']);
});

test('every drawing of the page is used', () => {
  const scripts = list('.js').map(read).join('\n');
  const drawings = [...html.matchAll(/<symbol id="([\w-]+)"/g)].map((match) => match[1]);
  assert.ok(drawings.length > 8);
  assert.deepEqual(drawings.filter((id) => !scripts.includes(`'${id}'`)), []);
});

test('ids are unique, and those the scripts look for exist', () => {
  const ids = [...html.matchAll(/\sid="([\w-]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const path of list('.js')) {
    for (const [, id] of read(path).matchAll(/byId\('([\w-]+)'\)/g)) assert.ok(ids.includes(id), `${path}: no #${id} in popup.html`);
  }
});

test('every control has a name for screen readers', () => {
  const buttons = [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/gs)];
  assert.ok(buttons.length > 8);
  // "season" and "empty-action" get theirs from the scripts, because it depends on the day or on the state.
  const nameless = buttons.filter(([, attributes, content]) => !/data-i18n/.test(attributes + content)).map(([, attributes]) => /id="([\w-]+)"/.exec(attributes)[1]);
  assert.deepEqual(nameless, ['season', 'empty-action']);
  assert.match(html, /role="tablist" data-i18n-label="/);
});

test('values written in two places agree', () => {
  const lengths = [...html.matchAll(/maxlength="(\d+)"/g)].map((match) => Number(match[1]));
  assert.deepEqual(lengths, [OPTION_LENGTH, OPTION_LENGTH]);

  const slots = Number(/SLOTS = (\d+)/.exec(read('popup/readout.js'))[1]);
  assert.ok(read('popup/popup.css').includes(`/* ${slots} results:`));

  const level = Number(/COIN_LEVEL = ([\d.]+)/.exec(read('popup/popup.js'))[1]);
  assert.equal(Number(/--rest-y: ([\d.]+)%/.exec(read('popup/coin.css'))[1]), Math.round(level * 100));

  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(manifest.version, version);
});
