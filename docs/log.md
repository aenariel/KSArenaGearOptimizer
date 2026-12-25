# Log

## 2026-12-14 — first version

- Engine (`core.js`): XP table (checks 73,320 and 42,570), conquest/expedition formulas, greedy over the whole XP pool with a log objective, reforge list, hammers by value per hammer (main mythic sets at +20 or more; helm/boots first when the account starts rallies; stops when the next step doesn't fit and reports how many are missing), sensitivity at expedition values ×0.5 and ×1.5.
- Rules applied automatically: +100 pieces kept, mastered pieces stay at +20 or more, main helm/boots keep their XP when the account starts rallies; locks and min/max per piece.
- Page: profiles in localStorage (key `ksgear.v1`, kept from the KSGear preview so saved data loads), export/import, Apply with up to 20 undo snapshots, light/dark theme, two-tap delete (artifact viewer blocks confirm()).
- Data: epic pieces = 0.6 × mythic (confirmed only on the epic archer helm); default expedition values from one account's reports, cavalry and archer lethality estimated.
- Checked at 390 px with normal and large text in both themes; 5 Node tests pass.
- Left for later: rates from battle reports, hero/skill database (Alcar warning).

## 2026-12-14 — v2026-12-14.2

- Cancel button under the plan: discards it without saving anything.
- Spare XP label says it is total XP points.

## 2026-12-21 — v2026-12-21.1

- Rarity colour: coloured bar on each piece and a dot by the rarity selector (gold mythic, purple epic, grey none).
- Mastery field shown only on mythic pieces.
- Hint on hero totals: rough values are enough. Test (5 sets, 30k XP): totals all ×0.8 or ×1.25 move targets by at most 2–4 levels, one hero ×0.8/×1.25 by at most 5, all ×2 by up to 10.

## 2026-12-21 — v2026-12-21.2

- `data/heroes.json`: 37 heroes (Gen 1–8) with max conquest stats, troop, generation and rarity. Source kingshotguide.com hero pages; Zoe, Rosa, Forrest match in-game; Marlin and Eric from in-game screens.
- Hero stats model from in-game screens: stats = max × (P[stars-tier] + 0.00274 × (level + 4)), same factor for attack, defence and HP. P table in `gear-data.json` (3★ T0–T3, 4★ T0–T1, 5★ from Forrest). No star/tier table is published on the web.
- Per set: hero picked from the list (fills troop and default role) and stats mode: Calculate (stars, tier, level), Current attack (one number, defence and HP follow), Manual (old totals; existing sets migrate to Manual). Unlisted heroes use Manual.
- Apply updates the current attack (Current attack mode) or the totals (Manual); Calculate needs nothing.
- Tests: Eric 3★ T0 at levels 1 and 80, Marlin 3★ T2, Forrest 5★ at levels 1 and 65 all within 0.5%. 7 tests pass.
- Not found on the web: gear stats below epic, widget stats per level, star/tier multipliers.

## 2026-12-21 — v2026-12-21.3

- New star/tier points from Promotion Previews (heroes identified by stat ratio): Hilde 3★ T3 (→ 3★ T4 0.4324), Jaeger 3★ T2, Sophia 4★ T1 (→ 4★ T2 0.5866), Amane 4★ T3 (0.6244 → 4★ T4 0.6621). Jaeger, Hilde and Sophia match the earlier values, so P does not depend on the hero or generation.
- Tier steps are equal within a star except T1→T2, about 10% larger (3★: 0.0271, 0.0298, 0.0270, 0.0270; 4★: 0.0379, 0.0407, 0.0378, 0.0377).
- 3★ T5 and 4★ T5 added as estimates (last tier + usual step), marked `estimated`; the page says so.

## 2026-12-21 — v2026-12-21.4

- Star/tier table replaced by a formula (request: no per-account reference values). P(s, t) = step1 × [7 × (1 + (g^(s−1) − 1)/(g − 1)) + (t + 0.1 if t ≥ 2) × g^(s−1)], step1 0.01352, g 1.404; plus (level + 4)/365. Fitted to 15 preview points from 1★ to 5★ (Helga 1★, Saul 2★, Rosa/Zoe/Marlin/Jaeger/Hilde 3★, Rosa/Zoe/Sophia/Yeonwoo 4★, Forrest 5★): max error 0.23%; 5★ L80 = max. Checks kept in `gear-data.json` and tested.
- Yeonwoo/Amane stats were swapped on kingshotguide.com; Yeonwoo fixed from an in-game preview, Amane unverified.
- 5★ has only tier 0 in the selector.

## 2026-12-21 — v2026-12-21.5

- Default expedition values: archer lethality 0.8 → 0.73 and cavalry lethality 0.5 → 0.18, from one account's bear damage shares (archers ~78%, cavalry ~19%) with the archers' total lethality (433%) taken for both (balanced stats, no typed numbers — a choice). Existing profiles change only with "Use default values".

## 2026-12-21 — v2026-12-21.6

- Collapsible cards in the KSDailyAgenda style (chevron summary, open state remembered in `ksgear.cards`); each gear set is its own collapsible card with a summary (hero, set type, stars/tier/level).
- Wider layout (up to 1240 px): profile, account and expedition cards side by side; sets and plan tables in a responsive grid. Desktop form height 2,753 px for 5 sets (was one long column).
- Each set shows stats without and with gear, and the arena role.
- Role field removed: tank when the hero's max defence > attack, otherwise damage (typed totals for unlisted heroes).
- Plan shows stats after the plan (with gear): now → after and %.

## 2026-12-21 — v2026-12-21.7

- Compact gear sets: each piece is one row (slot, rarity, level, mastery) plus a small line with Lock and Limits; wearer, troop and set type share one row; "fights in the arena" sits beside the stats mode. Desktop form height for 5 sets 2,753 → 2,114 px; set cards about 40% shorter.

## 2026-12-21 — v2026-12-21.8

- Howard's max stats fixed from the game: 1,361 / 2,220 / 26,640 (kingshotguide.com had Fahd's 2,220 / 2,157 / 12,942, which made him a damage hero). His 4★ T0 L66 Hero Stats with gear (1,139 / 1,819 / 22,476) fit the formula plus gear. He is a tank again.
- Sets whose hero max stats come from a website (not checked in-game) show a warning with the values to compare against the hero's "At Max Level & Stars". Epic entries are flagged as error-prone.

## 2026-12-21 — v2026-12-21.9

- Epic hero max stats taken from kingshotguide.org, which matches every in-game check (Howard, Fahd, Chenko, Yeonwoo); kingshotguide.com's epic values were wrong. Cavalry epics (Chenko, Fahd, Gordon) 1,776 / 2,220 / 17,760; archer epics (Amane, Diana, Quinn, Yeonwoo) 2,157 / 2,220 / 13,320. Legendaries and rares agree between the two sites.
- Website warning on sets now only for heroes marked `unverified` (none at the moment).

## 2026-12-21 — v2026-12-21.10

- XP counted in steps of 10, as the game's materials give: a piece at level L holds ceil10(cumulative cost) (in-game: cavalry chest +26 shows 5/140, 1,885 needed, 1,890 held). Pool, level costs and plan deltas use the held XP, so every cost is a multiple of 10; total 0→+100 unchanged (73,320).
- Test added for that chest: 228 defence, 1,140 HP, +24.10% cavalry health at +26, M0.
- Widgets left for a future version: Jabel's Banner of Faith Lv1 gives +60 / +60 / +600 (2.70% of her max stats), which explained most of her mismatch.

## 2026-12-22 — v2026-12-22.1

- Red (Legendary) gear: rarity "Red", levels +1 to +100, mastery 10–20. Conquest = base x (3 + 0.03R) x (1 + 0.1M); expedition = (50 + 0.5R) x (1 + 0.1M). Matches the #1130 archer helm +20 M11 (1,377 / 4,252 / 126.00%).
- Optimiser: red pieces are never lowered (XP not refundable, community), stop one level below the next milestone, and the plan lists the Mithril, mythic gear and mastery it needs. Mastery 11+ also costs mythic gear: new profile field "Spare mythic gear" (shown when the account has red pieces); steps without enough are skipped and reported.
- XP (501,050 for +1 to +100), milestone and mastery-gear costs from kingshotoptimizer.com, not checked in-game.
- Archer bases refined: attack 182 → 182.2, HP 562 → 562.5.
- Not included: the ascension itself and the hero imbuement bonuses at +40 and +80 (the page warns).

## 2026-12-23 — v2026-12-23.1

- Piece fields renamed to "Level (+)" and "Mastery (Lv.)", as on the game's gear icons ("Lv. 11" there is the mastery, "+20" the level).

## 2026-12-23 — v2026-12-23.2

- Level and mastery fields take the width of their label, so "Mastery (Lv.)" stays on one line. On narrow cards (phone) the piece name has its own line and rarity, level and mastery share the next one.

## 2026-12-23 — v2026-12-23.3

- Red pieces keep their level by default: community sources agree that XP in red gear can't be taken back, while XP in mythic pieces can be moved later. New account option "Spend spare XP on red gear" (off; shown when the account has red pieces): red pieces then take at most the spare XP, never XP freed from other pieces. A minimum typed above the current level is still honoured.
- Expedition values unchanged: a web search (guides, kingshotoptimizer.com) gives the same order (infantry health, archer lethality, cavalry lethality) and similar ratios, except infantry lethality, where the PvP reports are preferred.

## 2026-12-23 — v2026-12-23.4

- Expedition values typed per account replaced by one formula for every account: gain = 5 × troop share × ln(growth of the total bonus). Share: lethality = √(march share) × base attack (1 : 3 : 4), health = march share, on a standard 50/20/30 march. Total bonus = 300% fixed + what the set's own pieces give.
- Base bonus tested at 200, 300 and 450%: targets move by at most about 5 levels, so no account stats are needed.
- Against three PvP reports the formula fits archers within about 5 points, gives cavalry too little (32–38% against 41–45%) and infantry too much.
- Expedition card: explanation only. Old typed values stay stored, unused. "Copy hero totals" moved to the Account card.
- Account and player names removed from the page, data, tests and log.

## 2026-12-23 — v2026-12-23.5

- Ascension card under the plan, for main mythic pieces at +85 or more: what is missing (XP, hammers, mythic gear), expedition stat now, at red +1 M11 and at +20, order, and whether hammers or XP do more elsewhere first. Advice only: the plan never ascends a piece, because it can't be undone.
- "Mark as ascended" records it (red +1, 2 mythic gear less, typed totals and attack updated) and works the plan out again. Undo covers it.
- "Spare mythic gear" is always shown and means pieces of any type that are not in a set.
- Seen in-game: ascension costs 2 mythic pieces of any troop and slot, starts at +1, keeps mastery; red gear can't be reforged; infantry gloves +100 M10 → +1 M10 = 908 / 6,816 / 101.00% (formula 909 / 6,817.5 / 101%); the five imbuement bonuses of the infantry gloves match kingshotoptimizer.com.

## 2026-12-23 — v2026-12-23.6

- "Copy hero totals from" and the messages about a profile show its kingdom too, as the profile list does: accounts in different kingdoms can share a name.

## 2026-12-23 — v2026-12-23.7

- New account option "Spend hammers" (on by default, also for old profiles). Off: the plan moves only XP, keeps all hammers and just names the best next mastery step; the Ascension card says to wait.
- Page layout reworked: one Account card (profile, XP, hammers, spare mythics, options; the rest under "Manage profiles"); piece fields in columns with their names once; hero stats, lock and limits folded; fewer icons and colours.
- Plan: every set table has the same four rows, unchanged pieces show one grey value, reasons go below the table; hammers, red milestones, ascension and stats are short tables. The expedition explanation, assumptions, sensitivity and run log are under "How the plan decides".
- Bear rally option removed: as a joiner the leader's stats count, so it cost arena and expedition value for a gain in one march only, and it was a yes/no for something that isn't. Hammers now go strictly by value per hammer. The old value stays stored, unused. Lock and limits can still protect a piece.
- New account option "Priority": Arena (expedition counts half), Balanced (as before, default) or Expedition (double). It applies to XP, hammers and ascension advice. Half or double moves main sets by about 4 levels and secondary sets by up to 8.

## 2026-12-23 — v2026-12-23.8

- Mythic and epic pieces at +100 are no longer kept automatically: reforging returns all their XP, so they take part in the plan like any other. Lock or Min still protects a piece. Red pieces are unchanged.
- Pieces with mastery can go below +20, in the plan and as typed levels: the game asks for +20 only when hammers are spent. The plan still gives hammers only to pieces it leaves at +20 or more.
- The plan names main pieces that are ready to ascend now (+100 M10) but would not be after it.
- The limit of 2,000 level steps now follows the number of pieces, so the plan is not cut short with more than 5 sets.
- Plan tables: level and mastery wrap on phones with large text, where the XP column was cut off.

## 2026-12-23 — v2026-12-23.9

- Plan tables: XP is only informative, so it is short (11.1k; exact value in the tooltip), small and grey, in a narrower column.
- On phones the desktop column widths no longer apply, so each piece fits one line with large text too.
- New levels and mastery in the plan are green when they go up and red when they go down (the colours were on the XP before v2026-12-23.7).

## 2026-12-25 — v2026-12-25.1

- "Priority" replaced by three boxes under "What counts": Arena, PvP and Bear. Each one counts or not, and the ticked ones are worth the same, so no multipliers are picked by hand. It applies to XP, hammers and ascension advice. Old profiles start with Arena and PvP; their old priority stays stored, unused.
- PvP shares measured by simulating battles instead of taken from the starting march: lethality 8 / 44 / 48 (was 17 / 32 / 52) and health 73 / 6 / 21 (was 50 / 20 / 30) for infantry / cavalry / archers. The old shares ignored that infantry falls first. The lethality shares agree with three PvP reports.
- Bear shares from the community formula on a rally leader's march: lethality 3 / 28 / 69, health nothing.
- The plan says when Arena is off, because secondary sets then get no XP. With no box ticked, it asks for one.
- A piece whose stat counts nothing is never advised to ascend now.

## 2026-12-25 — v2026-12-25.2

- core.js is loaded with the page's version in its address. After v2026-12-25.1 a browser could keep the old core.js with the new page: the "What counts" boxes showed empty and Optimise did nothing. A test checks that both versions match.
