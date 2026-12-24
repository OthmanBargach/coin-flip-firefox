# addons.mozilla.org listing

What to fill in when submitting the extension, in the order of the form. Keep it in sync with the extension.

| Field | Answer |
|---|---|
| Distribution | On this site |
| File | `web-ext-artifacts/heads_or_tails-<version>.zip`, made by `npm run build` |
| Platforms | Firefox and Firefox for Android, both declared in the manifest |
| Source code | No: nothing is minified, bundled or generated |
| Experimental | No |
| Requires payment | No |
| Category | Games & Entertainment, and no other |
| Tags | coin, flip, heads or tails, random, decision |
| Support website | <https://github.com/OthmanBargach/coin-flip-firefox/issues> |
| Support email | Optional, and public |
| License | MIT |
| Privacy policy | None: no data leaves the device |

**Notes for reviewers:**

> The package is the `src/` folder of the public repository (https://github.com/OthmanBargach/coin-flip-firefox), as it is: no build step, no minified code, no third-party library. Nothing is loaded from the network, and the content security policy forbids it. The only link opens the page of the project. The two bundled fonts are under the SIL Open Font License.
>
> Some things are rare: a 1 in 1000 chance to land on the edge, and coins that depend on the date. `npm run preview -- --result edge --date 2026-10-31`, in the repository, shows them in an ordinary tab.

---

## 🇫🇷 Français

**Nom :** Pile ou Face

**Résumé (250 caractères max) :**
Lance une pièce avec une animation 3D soignée. Collectionne 12 pièces, suis tes séries et laisse le destin décider… Et peut-être, une fois sur mille, la verras-tu tomber sur la tranche.

**Description :**

Pizza ou sushi ? Qui sort le chien ? Laisse la pièce décider.

Elle s'envole, tourne et rebondit dans une animation 3D soignée. Pressé ? Appuie encore, elle retombe aussitôt.

- **Choisis entre deux options.** Écris-les sur les faces de la pièce, elle tranche pour toi.
- **Collectionne 12 pièces.** Certaines se gagnent en lançant, d'autres seulement pendant une saison. Tu vois toujours la prochaine, et combien de lancers il te reste.
- **Suis tes séries.** « 5 × Face d'affilée · 1 chance sur 32 » : sauras-tu battre ton record ?
- **Croise les doigts.** Une fois sur mille, la pièce tombe sur la tranche.
- **Change d'ambiance.** L'hiver, la Saint-Valentin, Pâques, l'été et Halloween ont leur ciel et leur pièce.
- **Joue comme tu veux.** Au doigt, à la souris ou au clavier : Alt+Maj+P ouvre la fenêtre (Ctrl+Maj+P sur Mac), Espace lance la pièce. Le son est discret, et se coupe d'un clic.

**Rien ne sort de ton navigateur** : aucune collecte de données, aucune requête réseau. Et la pièce n'est pas truquée : le hasard vient du générateur cryptographique de Firefox.

Le code est ouvert : https://github.com/OthmanBargach/coin-flip-firefox

---

## 🇬🇧 English

**Name:** Heads or Tails

**Summary (max 250 characters):**
Flip a coin with a smooth 3D animation. Collect 12 coins, track your streaks and let fate decide… and maybe, once in a thousand flips, watch it land on its edge.

**Description:**

Pizza or sushi? Who walks the dog? Let the coin decide.

It flies, spins and bounces in a smooth 3D animation. In a hurry? Press again and it comes down at once.

- **Choose between two options.** Write them on the faces of the coin, and let it pick for you.
- **Collect 12 coins.** Some are won by flipping, others only during a season. You always see the next one, and how many flips are left.
- **Follow your streaks.** “5 × Heads in a row · 1 chance in 32”: can you beat your record?
- **Cross your fingers.** Once in a thousand flips, the coin lands on its edge.
- **Enjoy the seasons.** Winter, Valentine's Day, Easter, summer and Halloween have their own sky and their own coin.
- **Play your way.** With a finger, the mouse or the keyboard: Alt+Shift+P opens the popup (Ctrl+Shift+P on a Mac), Space flips the coin. The sound is discreet, and one click away from silence.

**Nothing leaves your browser**: no data collection, no network requests. And the coin is fair: chance comes from the cryptographic generator of Firefox.

The code is open: https://github.com/OthmanBargach/coin-flip-firefox

---

## Pictures

**Icon:** [`icon.png`](icon.png), 128 × 128, made from [`src/icons/icon.svg`](../src/icons/icon.svg): the store does not take SVG icons.

**Screenshots:** in [`screenshots/`](screenshots), 1280 × 800. The store takes a single set for every language, so the interface is in English and no text is added to the pictures: only their captions are translated.

| File | 🇫🇷 | 🇬🇧 |
|---|---|---|
| `1-flip.png` | Lance la pièce : elle s'envole, tourne, rebondit, et donne sa réponse en grand. | Flip the coin: it flies, spins and bounces, then answers in big letters. |
| `2-two-options.png` | Pizza ou sushi ? Écris tes deux options sur la pièce, elle choisit. | Pizza or sushi? Write your two options on the coin, and let it choose. |
| `3-collection.png` | 12 pièces à gagner : tu vois toujours la prochaine, et le chemin qui reste. | 12 coins to win: you always see the next one, and how far it is. |
| `4-edge-and-stats.png` | Une fois sur mille, elle tombe sur la tranche. Tes séries et tes records sont dans les Stats. | Once in a thousand flips, it lands on its edge. Your streaks and records are in the stats. |
| `5-seasons.png` | Le ciel change avec les saisons, et chacune apporte sa pièce. | The sky changes with the seasons, and each one brings its own coin. |
