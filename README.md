# 🪙 Pile ou Face — Heads or Tails

A small Firefox extension to flip a coin, with the look of a mobile game and a smooth 3D animation.
Collect coins, wear them out, track your streaks — and maybe, once in a thousand flips, see one land on its edge.

*Une petite extension Firefox pour jouer à pile ou face, avec une animation 3D soignée.*

<p align="center">
  <img src="store/demo.gif" width="340" alt="The popup: the coin flies, spins, lands on heads, then flips again and lands on tails.">
</p>

## Features

- **3D animation** in pure CSS and Web Animations: toss, spin, bounce, shadow. In a hurry? Press again and the coin comes down at once. Respects *reduce motion*.
- **The edge**: a 1 in 1000 chance that the coin stays standing on its edge.
- **12 collectible coins**, won by flipping, by landing on the edge, or only during a season. You always see the next one, and how far it is.
- **Wear**: the more you flip a coin, the more scratched it gets.
- **Two options**: pizza or sushi? Write them on the faces of the coin, and let it decide.
- **Streaks**, with their odds: “5 × Heads in a row · 1 chance in 32”.
- **Discreet sounds**, synthesised by the browser, that can be muted.
- **Seasonal themes**: winter holidays, Valentine's, Easter, summer, Halloween.
- **French and English**, keyboard and screen reader support.

<img src="store/screenshots/3-collection.png" alt="A new coin is announced under the result, and waits in the collection next to the coins still to be won.">

### Keyboard

| Keys | What they do |
|---|---|
| `Alt` `Shift` `P`, or `Ctrl` `Shift` `P` on a Mac | Open the popup |
| `Space` or `Enter` | Flip the coin; once more in the air, bring it down |

To change the first one: open `about:addons`, then the gear, then *Manage Extension Shortcuts*.

## Privacy and security

- **Nothing leaves your device.** No data collection, no tracking, no network request.
- **One permission**, `storage`, to keep your statistics and your collection in your browser.
- **A strict security policy** in [`manifest.json`](src/manifest.json): the extension can only load its own files. Connections, inline scripts and `eval` are blocked by the browser itself.
- **No third-party code** in the extension. The only bundled resources are two fonts.
- **One link**, to this page, that opens in a tab if you click on it.
- **A fair coin**: the result comes from the cryptographic generator of the browser, and is drawn before the animation starts ([`random.js`](src/lib/random.js)).

These points are not only promises: [`tests/package.test.js`](tests/package.test.js) checks them at every change.

## Development

You need Firefox and [Node.js](https://nodejs.org) 22 or later.

```bash
npm install
npm start          # opens Firefox with the extension, and reloads it on each change
npm run check      # everything the CI runs: static analysis, tests, build
```

Without Node: open `about:debugging#/runtime/this-firefox`, *Load Temporary Add-on…*, and pick `src/manifest.json`.

`npm run preview` shows the popup in an ordinary tab. It can also show what is rare:

```bash
npm run preview -- --lang fr --result edge --date 2026-10-31
```

### Organisation

There is no bundler and no minification: the code sent to the store is the code of this repository.

```
src/                    exactly what is shipped
├── manifest.json
├── _locales/{en,fr}/   every text, with a note for translators
├── fonts/  icons/
├── lib/                the rules of the game; no access to the page
│   ├── random.js         the draw
│   ├── stats.js          streaks and counters
│   ├── coins.js          the coins, how to win them, their wear
│   ├── seasons.js        dates of the seasons
│   ├── state.js          what is saved, and how it is checked when read back
│   ├── sound.js          sounds
│   ├── i18n.js           texts and numbers
│   └── assert.js
└── popup/              what you see
    ├── popup.html        the page, and the symbols drawn on the coins
    ├── popup.js          entry point: connects the interface to the rules
    ├── coin.js           the 3D coin and its flight
    ├── effects.js        impact, and what falls from the sky
    ├── readout.js        the outcome, and the box under it
    ├── options.js        choosing between two options
    ├── collection.js     the Collection tab
    ├── statistics.js     the Stats tab
    ├── season.js         what changes during a season
    ├── keyboard.js       Space and Enter
    ├── toast.js          a message when something went wrong
    ├── dom.js            helpers
    ├── base.css          fonts, colours, sizes, shared looks
    └── coin.css  popup.css
tests/                  run by Node, no browser needed
tools/                  preview server, and a custom static analysis rule
store/                  texts and pictures of the addons.mozilla.org page
```

### Adding a coin

1. Add it to `COINS` in [`src/lib/coins.js`](src/lib/coins.js): its symbols, and how to win it.
2. Draw its symbols, if they are new, as `<symbol>` in [`src/popup/popup.html`](src/popup/popup.html).
3. Give it its colours in [`src/popup/coin.css`](src/popup/coin.css), under `[data-coin="…"]`.
4. Name it in each `messages.json`, as `coin_<id>`.

`npm test` tells you if you forgot something.

### Design rules

A few rules keep the interface easy to read. [`tests/style.test.js`](tests/style.test.js) checks them.

- **Relief means “press me”.** Nothing else sticks out of the page.
- **One colour, one meaning.** Green is the main action, red is danger, pink is new… They are all named at the top of [`base.css`](src/popup/base.css).
- **Two fonts, five sizes, four distances.** Lilita One for the big words, Nunito below 22 pixels, where the dots of the first one's “i” would vanish.
- **Nothing jumps, nothing moves for ever.** Every line keeps its place during a flip, and decorations stop after five seconds at most.

### Code rules

The code follows the spirit of NASA/JPL's [*Power of Ten*](https://en.wikipedia.org/wiki/The_Power_of_10:_Rules_for_Developing_Safety-Critical_Code), ten rules written for the C code of spacecraft. A coin flip does not need them to be safe, but they make code easy to read and to check. Some only make sense in C, so here is what each one means in this project:

| | NASA rule | Here | Checked by |
|---|---|---|---|
| 1 | Simple control flow, no recursion | Same | ESLint, [custom rule](tools/no-recursion.js) |
| 2 | Loops with a fixed upper bound | No `while`; loops only go through finite lists | ESLint |
| 3 | No memory allocated after start-up | The coin, the effects and the cards are created once and reused. A flip still creates a few small, bounded objects, as JavaScript and Web Audio require | Review |
| 4 | Functions of 60 lines at most | Same | ESLint |
| 5 | Two assertions per function | Not that many: [assertions](src/lib/assert.js) where an error would otherwise go unnoticed, and a flip that always gives control back | Tests |
| 6 | Smallest possible scope | Modules, `const`, no global variable | ESLint |
| 7 | Check parameters and return values | Saved data is rebuilt field by field when read; a failed save is reported to the user | Tests |
| 8 | Limited preprocessor | No build step, no `eval`, no generated code | ESLint, security policy |
| 9 | Limited pointers | Few nested callbacks, three parameters at most | ESLint |
| 10 | All warnings on, none left | ESLint and the linter of addons.mozilla.org, both at zero warnings | CI |

This is a source of inspiration, not a certification.

## Releasing

1. Change `version` in `src/manifest.json` and `package.json`, and update `CHANGELOG.md`.
2. Commit, then tag: `git tag v0.2.0 && git push --tags`.
3. The *Release* workflow checks and builds the extension, submits it to addons.mozilla.org and creates a GitHub release.

It needs two repository secrets, `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`, created from your [AMO API keys](https://addons.mozilla.org/developers/addon/api/key/).

> The very first version must be submitted by hand on addons.mozilla.org, to fill in the listing.

## Contributing

Issues and pull requests are welcome — new coins especially! Please run `npm run check` first.

## License

[MIT](LICENSE)

The bundled fonts are under the SIL Open Font License 1.1: [Lilita One](src/fonts/LilitaOne-Regular.ttf), by Juan Montoreano ([license](src/fonts/LilitaOne-OFL.txt)), and [Nunito](src/fonts/Nunito-latin.woff2), by Vernon Adams, Cyreal and Jacques Le Bailly ([license](src/fonts/Nunito-OFL.txt)).
