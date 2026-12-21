# Log

## 2026-12-14 — first version

- Engine (`core.js`): XP table (checks 73,320 and 42,570), conquest/expedition formulas, greedy over the whole XP pool with a log objective, reforge list, hammers by value per hammer (main mythic sets at +20 or more; helm/boots first when the account starts rallies; stops when the next step doesn't fit and reports how many are missing), sensitivity at expedition values ×0.5 and ×1.5.
- Rules applied automatically: +100 pieces kept, mastered pieces stay at +20 or more, main helm/boots keep their XP when the account starts rallies; locks and min/max per piece.
- Page: profiles in localStorage (key `ksgear.v1`, kept from the KSGear preview so saved data loads), export/import, Apply with up to 20 undo snapshots, light/dark theme, two-tap delete (artifact viewer blocks confirm()).
- Data: epic pieces = 0.6 × mythic (confirmed only on the epic archer helm); default expedition values from Pingu #2116 reports, cavalry and archer lethality estimated.
- Checked at 390 px with normal and large text in both themes; 5 Node tests pass.
- Left for later: rates from battle reports, hero/skill database (Alcar warning).

## 2026-12-14 — v2026-12-14.2

- Cancel button under the plan: discards it without saving anything.
- Spare XP label says it is total XP points.

## 2026-12-21 — v2026-12-21.1

- Rarity colour: coloured bar on each piece and a dot by the rarity selector (gold mythic, purple epic, grey none).
- Mastery field shown only on mythic pieces.
- Hint on hero totals: rough values are enough. Test (5 sets, 30k XP): totals all ×0.8 or ×1.25 move targets by at most 2–4 levels, one hero ×0.8/×1.25 by at most 5, all ×2 by up to 10.
