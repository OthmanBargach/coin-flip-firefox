// Shows the popup in an ordinary tab, in any browser, without installing the extension.
// Handy to work on the design, and to see what is rare: the edge, or another season.
//
//   npm run preview -- --lang fr --result edge --date 2026-10-31 --page
//
//   --lang    language of the texts: a folder of src/_locales (default: en)
//   --result  outcome of every flip: heads, tails or edge (default: a real draw)
//   --date    day to pretend to be, as YYYY-MM-DD (default: today)
//   --page    layout of phones and tablets, instead of the popup
//
// This is a development tool: nothing here is shipped with the extension.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { RESULTS } from '../src/lib/stats.js';

const PORT = 8765;

/** Shows the popup at its real size, in the middle of the tab. */
const FRAME = `<!doctype html>
<title>Preview</title>
<style>body { display: grid; place-items: center; height: 100vh; margin: 0; background: #999 } iframe { border: 0 }</style>
<iframe src="/popup/popup.html" width="340" height="564"></iframe>`;
const ROOT = new URL('../src/', import.meta.url);
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };

const { values: options } = parseArgs({
  options: {
    lang: { type: 'string', default: 'en' },
    result: { type: 'string' },
    date: { type: 'string' },
    page: { type: 'boolean', default: false },
  },
});
if (options.result !== undefined && !RESULTS.includes(options.result)) throw new Error(`--result must be one of: ${RESULTS.join(', ')}`);
if (options.date !== undefined && Number.isNaN(Date.parse(options.date))) throw new Error('--date must look like 2026-10-31');

/**
 * Stands in for what Firefox gives to an extension. Runs in the page, before it:
 * its source is sent to the browser, so it can only use its parameters.
 */
function installFakeBrowser(messages, { date, page }) {
  const fill = (text, values) => text.replace(/\$(\d)/g, (_, position) => values[position - 1] ?? '');
  globalThis.browser = {
    i18n: {
      getMessage(key, values = []) {
        const { message = '', placeholders = {} } = messages[key] ?? {};
        return message.replace(/\$(\w+)\$/g, (_, name) => fill(placeholders[name.toLowerCase()].content, values));
      },
    },
    storage: {
      local: {
        get: async (key) => ({ [key]: JSON.parse(globalThis.localStorage.getItem(key)) }),
        set: async (items) => Object.entries(items).forEach(([key, value]) => globalThis.localStorage.setItem(key, JSON.stringify(value))),
      },
    },
    runtime: { getPlatformInfo: async () => ({ os: 'mac' }) },
    extension: { getViews: () => (page ? [] : [globalThis]) },
  };
  if (date === undefined) return;
  globalThis.Date = class extends Date {
    constructor(...args) {
      super(...(args.length === 0 ? [`${date}T12:00`] : args));
    }
  };
}

/** Changes made to a file on its way to the browser. */
async function transform(path, text) {
  if (path === 'popup/popup.html') {
    const messages = await readFile(new URL(`_locales/${options.lang}/messages.json`, ROOT), 'utf8');
    return text.replace('<head>', `<head><script>(${installFakeBrowser})(${messages}, ${JSON.stringify(options)})</script>`);
  }
  if (path === 'lib/random.js' && options.result !== undefined) {
    return text.replace('export function tossResult() {', `$&\n  return '${options.result}';`);
  }
  return text;
}

async function answer(request, response) {
  // URL() resolves "..": the path cannot leave the folder.
  const { pathname } = new URL(request.url, 'http://localhost');
  if (pathname === '/' && !options.page) {
    response.writeHead(200, { 'content-type': 'text/html' }).end(FRAME);
    return;
  }
  const path = pathname === '/' ? 'popup/popup.html' : pathname.slice(1);
  const content = await readFile(new URL(path, ROOT));
  const isText = !TYPES[extname(path)]?.startsWith('font/');
  const body = isText ? await transform(path, content.toString()) : content;
  response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain', 'cache-control': 'no-store' }).end(body);
}

createServer((request, response) => {
  answer(request, response).catch(() => response.writeHead(404).end());
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Popup of ${fileURLToPath(ROOT)}\nhttp://localhost:${PORT}/`);
});
