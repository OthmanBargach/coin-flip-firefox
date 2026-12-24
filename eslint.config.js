// Static analysis of the code, run by "npm run lint" and by the CI.
//
// The rules transpose NASA/JPL's "Power of Ten: Rules for Developing Safety-Critical
// Code" (G. J. Holzmann, 2006). They were written for C and for flight software, so
// they are adapted here to a browser extension; the README explains how, and what
// is not enforced. The number of the original rule is given next to each check.

import js from '@eslint/js';
import noUnsanitized from 'eslint-plugin-no-unsanitized';
import globals from 'globals';
import noRecursion from './tools/no-recursion.js';

const forbiddenSyntax = [
  // Rule 2: a reader, or a tool, must be able to see that every loop ends.
  { selector: 'WhileStatement', message: 'Rule 2: use a loop with a visible upper bound.' },
  { selector: 'DoWhileStatement', message: 'Rule 2: use a loop with a visible upper bound.' },
  { selector: 'ForStatement[test=null]', message: 'Rule 2: this loop has no exit condition.' },
  { selector: 'ForInStatement', message: 'Rule 2: iterate over Object.keys() or Object.entries().' },
];

/** What the extension may use from the browser. Anything else, network included, is an error. */
const allowedGlobals = [
  'browser', 'document', 'window', 'console', 'crypto', 'matchMedia', 'getComputedStyle',
  'setTimeout', 'clearTimeout', 'scrollY', 'AudioContext', 'ResizeObserver',
];

export default [
  js.configs.recommended,
  {
    // Rule 10: no warning is tolerated, not even a useless "eslint-disable".
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    plugins: { local: { rules: { 'no-recursion': noRecursion } } },
    rules: {
      // Rule 1: simple control flow, no recursion.
      complexity: ['error', 10],
      'max-depth': ['error', 2],
      'no-labels': 'error',
      'no-nested-ternary': 'error',
      'local/no-recursion': 'error',
      // Rule 2: bounded loops.
      'no-restricted-syntax': ['error', ...forbiddenSyntax],
      // Rule 4: a function fits on one printed page.
      'max-lines-per-function': ['error', { max: 60 }],
      'max-statements-per-line': ['error', { max: 1 }],
      // Rule 6: the smallest possible scope.
      'no-var': 'error',
      'prefer-const': 'error',
      'no-shadow': 'error',
      'no-implicit-globals': 'error',
      // Rule 7: values are checked, not ignored or guessed.
      eqeqeq: 'error',
      'array-callback-return': 'error',
      'consistent-return': 'error',
      'default-case': 'error',
      'no-implicit-coercion': 'error',
      radix: 'error',
      // Rule 8: the code that runs is the code that is written.
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'no-extend-native': 'error',
      'no-proto': 'error',
      // Rule 9: few levels of indirection.
      'max-nested-callbacks': ['error', 3],
      'max-params': ['error', 3],
      'no-param-reassign': 'error',
    },
  },
  {
    files: ['src/**/*.js'],
    plugins: { 'no-unsanitized': noUnsanitized },
    languageOptions: {
      globals: Object.fromEntries(allowedGlobals.map((name) => [name, 'readonly'])),
    },
    rules: {
      // Security: no HTML built from strings.
      'no-unsanitized/method': 'error',
      'no-unsanitized/property': 'error',
    },
  },
  {
    files: ['tests/**/*.js', 'tools/**/*.js', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
    // A test reads better in one piece, even if it is long.
    rules: { 'max-nested-callbacks': ['error', 4], 'max-lines-per-function': ['error', { max: 90 }] },
  },
  { ignores: ['node_modules/', 'web-ext-artifacts/'] },
];
