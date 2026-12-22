# 🪙 Pile ou Face — Heads or Tails

A small Firefox extension to flip a coin, with a smooth 3D animation.
Collect coins, wear them out, track your streaks — and maybe, once in a thousand flips, see one land on its edge.

*Une petite extension Firefox pour jouer à pile ou face, avec une animation 3D soignée.*

<!-- TODO: add a GIF of the animation here: store/demo.gif -->

## Features

- **3D animation** in pure CSS/Web Animations: toss, spin, bounce, shadow. Respects *reduce motion*.
- **The edge**: a 1 in 1000 chance that the coin stays standing on its edge.
- **12 collectible coins**: unlocked by number of flips, by landing on the edge, or only during seasonal events.
- **Wear**: each coin gets a patina the more you flip it.
- **Decision mode**: write your two options, they appear on the coin faces.
- **Streaks**: current and best streak, with the odds (“4 × Heads in a row · 1 chance in 16”).
- **Discreet sounds**, synthesised with the Web Audio API (no audio files), can be muted.
- **Seasonal themes**: winter holidays, Valentine's, Easter, summer, Halloween.
- **French & English**.

## Privacy

No data collection, no network requests, no tracking. The only permission is `storage`, used to keep your stats and collection **locally** in your browser.

## Development

Requirements: Firefox, [Node.js](https://nodejs.org) 20+.

```bash
npm install
npm start        # opens Firefox with the extension loaded, reloads on change
npm run lint     # checks the extension like addons.mozilla.org does
npm run build    # creates web-ext-artifacts/heads_or_tails-x.y.z.zip
```

Without Node: open `about:debugging#/runtime/this-firefox` → *Load Temporary Add-on…* → pick `src/manifest.json`.

**Quick UI preview in any browser**: `npm run preview`, then open <http://localhost:8765/popup/popup.html>.
In this mode, the console exposes `pof.flip('edge')` (or `'heads'` / `'tails'`), and `?season=halloween` forces a seasonal theme.

### Project structure

```
src/                     ← exactly what gets packaged
├── manifest.json
├── _locales/{en,fr}/    ← all UI strings
├── icons/icon.svg
├── popup/               ← popup.html / .css / .js (UI + animation)
└── lib/                 ← coins, seasons, stats, sound, storage, i18n, random
store/                   ← addons.mozilla.org listing texts
.github/workflows/       ← CI (lint + build) and release (submit to AMO)
```

No bundler, no minification: the code submitted to the store is the code in this repository.

### Adding a coin

1. Add an entry to `COINS` in `src/lib/coins.js` (glyph + unlock rule).
2. Add its palette in `src/popup/popup.css` under `[data-coin="…"]`.
3. Add `coin_<id>` to both `messages.json` files.

## Releasing

1. Bump `version` in `src/manifest.json` (and `package.json`), update `CHANGELOG.md`.
2. Commit, then tag: `git tag v0.2.0 && git push --tags`.
3. The *Release* workflow lints, builds, submits the version to addons.mozilla.org and creates a GitHub release with the zip.

The workflow needs two repository secrets, created from your [AMO API keys](https://addons.mozilla.org/developers/addon/api/key/):
`AMO_JWT_ISSUER` and `AMO_JWT_SECRET`.

> The very first version must be submitted manually on addons.mozilla.org, to fill in the listing.

## Contributing

Issues and pull requests are welcome — new coin designs especially!

## License

[MIT](LICENSE)
