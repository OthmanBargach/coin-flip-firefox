// Access to the files of the extension, for the tests that check them.

import { readFileSync, readdirSync } from 'node:fs';

const SRC = new URL('../src/', import.meta.url);

/** @returns {string} Content of a file of src/. */
export const read = (path) => readFileSync(new URL(path, SRC), 'utf8');

/** @returns {Buffer} */
export const readBytes = (path) => readFileSync(new URL(path, SRC));

/** Paths of all the files of src/, optionally with one extension only. */
export const list = (extension = '') => readdirSync(SRC, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(extension) && entry.name !== '.DS_Store')
  .map((entry) => `${entry.parentPath}/${entry.name}`.slice(SRC.pathname.length).replace(/^\/+/, ''));
