# KSArenaGearOptimizer

Static page that plans Kingshot hero gear enhancement per account: which pieces to reforge, which levels to buy with your XP, and in which order to spend hammers, balancing arena (hero conquest stats) against expedition (troop lethality and health).

## Use

1. Open the page (GitHub Pages) and create a profile for each game account.
2. Enter spare XP, hammers (turn off **Spend hammers** to plan XP only and keep them), the priority (arena, balanced or expedition), and the gear sets: troop type, main or secondary, the wearer's conquest stats, and each piece's rarity, level and mastery.
3. Press **Optimise**.
   Red pieces use their own levels (+1 to +100); for ascension and mastery above 10, also enter your spare mythic gear (any type, not in a set).
4. Follow the order in the plan: reforges, then XP, then hammers. Press **Apply** to save the new levels, leftover XP and hammers, so the next run only needs what changed. **Undo** restores the state before the last Apply.

When a main mythic piece is at +100 or close, an **Ascension** card says what is missing, what you gain and whether to wait. **Mark as ascended** only records an ascension you did in the game.

Profiles live in your browser only. Use **Export** or **Copy export** to keep a backup, and **Import** to restore it.

## Run locally

Serve the folder with any static server (the page fetches `data/gear-data.json`), e.g. `python3 -m http.server`, then open http://localhost:8000.

- Tests: `node --test test/core.test.js`
- Single-file copy for the claude.ai artifact: `node tools/build-artifact.js` (writes `dist/artifact.html`).
