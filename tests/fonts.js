// Reads which characters a bundled font can draw, from its "cmap" table. Enough of the
// TrueType and WOFF2 formats for that, and no more.

import { brotliDecompressSync } from 'node:zlib';
import { readBytes } from './files.js';

/** Tables that WOFF2 names with a number instead of four letters: only their place matters. */
const KNOWN_TAGS = 'cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'
  .match(/.{4}(?: |$)/g).map((tag) => tag.slice(0, 4));

/** The "cmap" table of a TrueType file. */
function cmapOfTrueType(font) {
  const entries = Array.from({ length: font.readUInt16BE(4) }, (_, i) => 12 + i * 16);
  const entry = entries.find((at) => font.toString('latin1', at, at + 4) === 'cmap');
  return font.subarray(font.readUInt32BE(entry + 8));
}

/** The same in a WOFF2 file: its tables follow one another in a single compressed block. */
function cmapOfWoff2(font) {
  let at = 48; // length of the header
  let start = 0;
  let cmap = null;
  /** Numbers take from 1 to 5 bytes, 7 bits in each, the last one below 128. */
  const readNumber = () => {
    const end = font.findIndex((byte, i) => i >= at && byte < 128);
    const value = font.subarray(at, end + 1).reduce((sum, byte) => sum * 128 + (byte & 127), 0);
    at = end + 1;
    return value;
  };
  for (let i = 0; i < font.readUInt16BE(12); i += 1) {
    const flags = font[at];
    const isKnown = (flags & 63) !== 63;
    const tag = isKnown ? KNOWN_TAGS[flags & 63] : font.toString('latin1', at + 1, at + 5);
    at += isKnown ? 1 : 5;
    const length = readNumber();
    // glyf and loca are transformed by version 0, the other tables by any other version.
    const isTransformed = ['glyf', 'loca'].includes(tag) ? flags >> 6 !== 3 : flags >> 6 !== 0;
    const stored = isTransformed ? readNumber() : length;
    if (tag === 'cmap') cmap = [start, start + stored];
    start += stored;
  }
  return brotliDecompressSync(font.subarray(at, at + font.readUInt32BE(20))).subarray(...cmap);
}

/**
 * @param {string} path Of a font, in src/.
 * @returns {(character: string) => boolean} Whether the font can draw a character.
 */
export function charactersOf(path) {
  const font = readBytes(path);
  const cmap = path.endsWith('.woff2') ? cmapOfWoff2(font) : cmapOfTrueType(font);
  const subtables = Array.from({ length: cmap.readUInt16BE(2) }, (_, i) => cmap.readUInt32BE(8 + i * 8));
  const table = subtables.find((at) => cmap.readUInt16BE(at) === 4); // format 4: ranges of characters
  const segments = cmap.readUInt16BE(table + 6) / 2;
  const ranges = Array.from({ length: segments }, (_, i) => (
    { end: cmap.readUInt16BE(table + 14 + i * 2), start: cmap.readUInt16BE(table + 16 + (segments + i) * 2) }
  ));
  return (character) => ranges.some(({ start, end }) => character.codePointAt(0) >= start && character.codePointAt(0) <= end);
}
