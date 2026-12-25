/* KSGear core: gear formulas, XP/hammer costs, optimiser and profile schema.
   Pure functions, shared by the page (window.KSGearCore) and the Node tests (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KSGearCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TROOPS = ['infantry', 'cavalry', 'archer'];
  const SLOTS = ['helm', 'gloves', 'chest', 'boots'];
  const STATS = ['atk', 'def', 'hp'];
  const SCHEMA = 1;
  const MAX_HAMMER_STEPS = 440;  // 20 pieces x 20 mastery levels, with margin

  // ---------- costs ----------
  // Red pieces have their own table: +R counts from the ascension, and milestone levels cost no XP.
  function xpStep(data, L, rarity) {
    const table = rarity === 'red' ? data.red.xpTable : data.xpTable;
    for (const s of table.segments) if (L >= s.from && L <= s.to) return s.a + s.b * (L - s.from);
    return Infinity;
  }
  function xpCum(data, L, rarity) {
    let t = 0;
    for (let i = levelRange(data, rarity)[0]; i < L; i++) t += xpStep(data, i, rarity);
    return t;
  }
  // XP a piece holds at level L. Materials give multiples of 10, so when the cumulative cost ends in 5
  // the piece keeps 5 extra XP in its bar (in-game: chest +26 shows 5/140). Reforge returns all of it.
  function xpHeld(data, L, rarity) { return Math.ceil(xpCum(data, L, rarity) / 10) * 10; }
  function hammerStep(data, M) { return data.hammerCost.perStep * (M + 1); }
  // Mythic gear pieces also spent on mastery M -> M+1 (only above mastery 10, red pieces).
  function gearStep(data, M) { return Math.max(0, M + 1 - data.maxMastery.value); }
  function levelRange(data, rarity) { return rarity === 'red' ? [data.red.minLevel, data.red.maxLevel] : [0, data.maxLevel.value]; }
  function masteryRange(data, rarity) {
    if (rarity === 'red') return [data.red.minMastery, data.red.maxMastery];
    return [0, rarity === 'mythic' ? data.maxMastery.value : 0];
  }
  // Next red milestone above level R (needs Mithril, mythic gear and mastery), or null.
  function nextGate(data, R) { return data.red.gates.find(g => g.level > R) || null; }

  // ---------- piece stats ----------
  function slotStats(slot) { return slot === 'helm' || slot === 'boots' ? ['atk', 'hp'] : ['def', 'hp']; }
  function expStat(slot) { return slot === 'helm' || slot === 'boots' ? 'leth' : 'hp'; }
  function rarityFactor(data, rarity) { return rarity === 'epic' ? data.epicFactor.value : 1; }

  // Conquest stats a piece adds to its hero.
  function pieceConquest(data, troop, slot, rarity, L, M) {
    const out = { atk: 0, def: 0, hp: 0 };
    if (!rarity || rarity === 'none') return out;
    const f = rarityFactor(data, rarity);
    const lvl = rarity === 'red' ? data.red.conquestBase + data.red.conquestPerLevel * L : 1 + data.levelBonus.value * L;
    const mult = lvl * (1 + data.masteryBonus.value * M);
    for (const k of slotStats(slot)) out[k] = data.mythicBases[troop][k].value * f * mult;
    return out;
  }
  // Expedition percentage points a piece gives to its troop type.
  function pieceExpedition(data, slot, rarity, L, M) {
    if (!rarity || rarity === 'none') return 0;
    const f = rarityFactor(data, rarity);
    const lvl = rarity === 'red' ? data.red.expeditionBase + data.red.expeditionPerLevel * L : data.expedition.base + data.expedition.perLevel * L;
    return f * lvl * (1 + data.masteryBonus.value * M);
  }

  // ---------- hero stats ----------
  function findHero(data, name) {
    return ((data.heroes && data.heroes.heroes) || []).find(h => h.name === name) || null;
  }
  // Factor of max stats for stars/tier/level, or null when the star/tier point is unknown.
  // Star/tier part of the factor (see heroProgression.note in the data file).
  function starTierFactor(data, stars, tier) {
    const hp = data.heroProgression, g = hp.stepGrowth.value;
    const maxTier = stars >= hp.maxStars.value ? 0 : 5;
    if (!Number.isInteger(stars) || stars < 1 || stars > hp.maxStars.value || !Number.isInteger(tier) || tier < 0 || tier > maxTier) return null;
    const grow = Math.pow(g, stars - 1);
    const base = hp.stepsPerStar.value * (1 + (grow - 1) / (g - 1));
    return hp.step1.value * (base + (tier + (tier >= 2 ? hp.tier2Bump.value : 0)) * grow);
  }
  function progressionFactor(data, stars, tier, level) {
    const hp = data.heroProgression;
    const P = starTierFactor(data, stars, tier);
    if (P == null || !Number.isInteger(level) || level < 1 || level > 80) return null;
    return P + hp.levelSlope.value * (level + hp.levelOffset.value);
  }
  // Hero conquest stats without gear for one set, by its stats mode. Returns { base } or { error }.
  function setBase(data, s, gear) {
    const h = findHero(data, s.hero);
    // Heroes not in the list can only use typed totals.
    const mode = h ? (s.statsMode || 'manual') : 'manual';
    if (mode === 'calc' || mode === 'attack') {
      let f;
      if (mode === 'calc') {
        f = progressionFactor(data, s.stars, s.tier, s.level);
        if (f == null) return { error: 'check stars (1–5), tier (0–5; 5★ has only tier 0) and level (1–80)' };
      } else {
        if (!isNum(s.attack) || s.attack <= 0) return { error: 'current attack is missing' };
        f = (s.attack - gear.atk) / h.max.atk;
        if (f <= 0) return { error: 'current attack is lower than what the gear alone gives' };
      }
      return { base: { atk: h.max.atk * f, def: h.max.def * f, hp: h.max.hp * f }, factor: f };
    }
    for (const k of STATS) if (!isNum(s.totals[k]) || s.totals[k] <= 0) return { error: `hero ${k.toUpperCase()} total is missing` };
    const base = {};
    for (const k of STATS) {
      base[k] = s.totals[k] - gear[k];
      if (base[k] <= 0) return { error: `${k.toUpperCase()} total is lower than what the gear alone gives` };
    }
    return { base };
  }
  // Arena role from the hero's own stats: more defence than attack = tank, otherwise damage.
  function roleOf(data, s) {
    const h = findHero(data, s.hero);
    if (h) return h.max.def > h.max.atk ? 'tank' : 'damage';
    if (isNum(s.totals.atk) && isNum(s.totals.def)) return s.totals.def > s.totals.atk ? 'tank' : 'damage';
    return s.role === 'tank' ? 'tank' : 'damage';
  }
  function setGear(data, s) {
    const gear = { atk: 0, def: 0, hp: 0 };
    for (const sl of SLOTS) {
      const pc = s.pieces[sl];
      const c = pieceConquest(data, s.troop, sl, pc.rarity, pc.level, pc.mastery);
      for (const k of STATS) gear[k] += c[k];
    }
    return gear;
  }

  // ---------- profile schema ----------
  function emptyPiece() { return { rarity: 'none', level: 0, mastery: 0, lock: false, min: null, max: null }; }
  function newSet(troop, kind) {
    const pieces = {};
    for (const s of SLOTS) pieces[s] = emptyPiece();
    return { id: 's' + Math.random().toString(36).slice(2, 9), troop: troop || 'infantry', kind: kind || 'main',
      hero: '', role: 'tank', arena: true, statsMode: 'calc', stars: 3, tier: 0, level: 80, attack: null,
      totals: { atk: null, def: null, hp: null }, pieces };
  }
  function newProfile(name) {
    return { schema: SCHEMA, id: 'p' + Math.random().toString(36).slice(2, 9), name: name || 'New account',
      kingdom: '', countArena: true, countPvp: true, countBear: false, xp: 0, hammers: 0, mythicGear: 0, redXP: false, spendHammers: true, sets: [], history: [] };
  }
  // What the plan counts. Older profiles start with arena and PvP, which is what they counted before.
  function setCounts(p) {
    if (p.countArena == null) p.countArena = true;
    if (p.countPvp == null) p.countPvp = true;
    if (p.countBear == null) p.countBear = false;
  }
  // Brings stored data up to the current schema without discarding anything.
  function migrateStore(store) {
    if (!store || typeof store !== 'object') return { schema: SCHEMA, profiles: [], activeId: null };
    if (!Array.isArray(store.profiles)) store.profiles = [];
    for (const p of store.profiles) {
      if (!p.schema) p.schema = 1;
      if (!p.history) p.history = [];
      if (p.mythicGear == null) p.mythicGear = 0;
      if (p.redXP == null) p.redXP = false;
      if (p.spendHammers == null) p.spendHammers = true;
      setCounts(p);
      // p.priority (Arena, Balanced or Expedition, until v2026-12-23.9) is kept in old profiles but not used.
      // p.leadsRallies (bear rally option, until v2026-12-23.6) is kept in old profiles but not used.
      // p.rates and p.ratesNote (typed expedition values, until v2026-12-23.3) are kept in old profiles but not used.
      if (!p.sets) p.sets = [];
      for (const s of p.sets) {
        for (const sl of SLOTS) if (!s.pieces[sl]) s.pieces[sl] = emptyPiece();
        // Sets made before hero modes keep their typed totals.
        if (!s.statsMode) { s.statsMode = 'manual'; s.stars = 3; s.tier = 0; s.level = 80; s.attack = null; }
      }
    }
    store.schema = SCHEMA;
    return store;
  }

  // ---------- validation ----------
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function validate(data, p) {
    const errors = [];
    if (!p.sets.length) errors.push('No gear sets yet.');
    if (!p.countArena && !p.countPvp && !p.countBear) errors.push('Tick at least one of Arena, PvP and Bear.');
    if (!isNum(p.xp) || p.xp < 0) errors.push('Spare XP must be a number ≥ 0.');
    if (!isNum(p.hammers) || p.hammers < 0) errors.push('Hammers must be a number ≥ 0.');
    if (!isNum(p.mythicGear) || p.mythicGear < 0) errors.push('Spare mythic gear must be a number ≥ 0.');
    p.sets.forEach((s, i) => {
      const label = setLabel(s, i);
      if (s.arena) { const b = setBase(data, s, setGear(data, s)); if (b.error) errors.push(`${label}: ${b.error}.`); }
      for (const sl of SLOTS) {
        const pc = s.pieces[sl];
        if (pc.rarity === 'none') continue;
        const red = pc.rarity === 'red' ? 'red ' : '';
        const [l0, l1] = levelRange(data, pc.rarity), [m0, m1] = red ? masteryRange(data, 'red') : [0, data.maxMastery.value];
        if (!Number.isInteger(pc.level) || pc.level < l0 || pc.level > l1) errors.push(`${label} ${sl}: ${red}level must be ${l0}–${l1}.`);
        if (!Number.isInteger(pc.mastery) || pc.mastery < m0 || pc.mastery > m1) errors.push(`${label} ${sl}: ${red}mastery must be ${m0}–${m1}.`);
        if (pc.rarity === 'epic' && pc.mastery > 0) errors.push(`${label} ${sl}: epic pieces can't have mastery.`);
      }
    });
    return errors;
  }
  function setLabel(s, i) { return (s.hero || `Set ${i + 1}`) + ` (${s.troop}, ${s.kind})`; }

  // ---------- optimiser ----------
  // Builds the working model: per-set base stats without gear, per-piece bounds.
  function buildModel(data, p, log) {
    const sets = p.sets.map((s, i) => {
      let base = { atk: 0, def: 0, hp: 0 };
      if (s.arena) {
        const b = setBase(data, s, setGear(data, s));
        if (b.error) throw new Error(`${setLabel(s, i)}: ${b.error}.`);
        base = b.base;
      }
      return { i, s, base, w: data.arenaWeights[roleOf(data, s)] };
    });
    const pieces = [];
    sets.forEach(ms => {
      for (const sl of SLOTS) {
        const pc = ms.s.pieces[sl];
        if (pc.rarity === 'none') continue;
        const cur = pc.level, red = pc.rarity === 'red', top = levelRange(data, pc.rarity)[1];
        let fixed = false, why = '';
        if (pc.lock) { fixed = true; why = 'locked'; }
        else if (red && cur >= top) { fixed = true; why = 'red maximum'; }
        // XP in red pieces can't be taken back, so they stay as they are unless the account allows it.
        // A typed minimum above the current level still counts as asking for it.
        else if (red && !p.redXP && !(isNum(pc.min) && pc.min > cur)) { fixed = true; why = 'red gear kept'; }
        let lo = 0, loWhy = '';
        if (red) { lo = cur; loWhy = "red gear: its XP can't be taken back"; }
        if (isNum(pc.min) && pc.min > lo) { lo = pc.min; loWhy = 'your minimum'; }
        // Red pieces stop just below the next milestone, which needs Mithril.
        let hi = red && !fixed ? nextGate(data, cur).level - 1 : top;
        if (isNum(pc.max)) hi = Math.min(hi, pc.max);
        if (red && !p.redXP && isNum(pc.min)) hi = Math.min(hi, pc.min); // only up to the typed minimum
        if (hi < lo) throw new Error(`${setLabel(ms.s, ms.i)} ${sl}: maximum is below the minimum (${lo}).`);
        if (fixed) { lo = cur; hi = cur; }
        pieces.push({ set: ms, slot: sl, rarity: pc.rarity, cur, M: pc.mastery, lo, hi, fixed, why: fixed ? why : loWhy });
      }
    });
    log(`model: ${sets.length} sets, ${pieces.length} pieces (${pieces.filter(x => x.fixed).length} fixed)`);
    return { sets, pieces };
  }

  // How much one troop's lethality or health counts in the marches the account ticked: same shares for every account.
  function expeditionShare(data, p, troop, stat) {
    const m = data.expeditionFormula.modes;
    return (p.countPvp ? m.pvp[stat][troop] : 0) + (p.countBear ? m.bear[stat][troop] : 0);
  }
  // Arena-point value of adding d expedition points when the set's own pieces already give `own` points.
  function expeditionGain(data, p, troop, stat, own, d) {
    const f = data.expeditionFormula;
    return f.weight * expeditionShare(data, p, troop, stat) * Math.log(1 + d / (100 + f.baseBonus + own));
  }
  // Moves one piece from (L, M) to (L2, M2) in the running set stats S (conquest and expedition).
  // rar2: rarity after the move, when it changes (ascension).
  function movePiece(data, pc, S, L, M, L2, M2, rar2) {
    const a = pieceConquest(data, pc.set.s.troop, pc.slot, pc.rarity, L, M);
    const b = pieceConquest(data, pc.set.s.troop, pc.slot, rar2 || pc.rarity, L2, M2);
    for (const k of STATS) S[k] += b[k] - a[k];
    S.exp[expStat(pc.slot)] += pieceExpedition(data, pc.slot, rar2 || pc.rarity, L2, M2) - pieceExpedition(data, pc.slot, pc.rarity, L, M);
  }

  // Objective gain of moving one piece from (L, M) to (L2, M2), given current set stats S.
  function stepGain(data, p, pc, S, L, M, L2, M2, scale, rar2) {
    const ms = pc.set;
    let g = 0;
    if (ms.s.arena && p.countArena) {
      const a = pieceConquest(data, ms.s.troop, pc.slot, pc.rarity, L, M);
      const b = pieceConquest(data, ms.s.troop, pc.slot, rar2 || pc.rarity, L2, M2);
      for (const k of STATS) { const d = b[k] - a[k]; if (d) g += ms.w[k] * Math.log((S[k] + d) / S[k]); }
    }
    if (ms.s.kind === 'main') {
      const d = pieceExpedition(data, pc.slot, rar2 || pc.rarity, L2, M2) - pieceExpedition(data, pc.slot, pc.rarity, L, M);
      g += scale * expeditionGain(data, p, ms.s.troop, expStat(pc.slot), S.exp[expStat(pc.slot)], d);
    }
    return g;
  }

  function currentStats(data, model, levels, masts) {
    return model.sets.map(ms => {
      const S = { atk: ms.base.atk, def: ms.base.def, hp: ms.base.hp, exp: { leth: 0, hp: 0 } };
      model.pieces.forEach((pc, j) => {
        if (pc.set !== ms) return;
        const c = pieceConquest(data, ms.s.troop, pc.slot, pc.rarity, levels[j], masts[j]);
        for (const k of STATS) S[k] += c[k];
        S.exp[expStat(pc.slot)] += pieceExpedition(data, pc.slot, pc.rarity, levels[j], masts[j]);
      });
      return S;
    });
  }

  function planXP(data, p, model, scale, log) {
    const t0 = Date.now();
    let pool = p.xp;
    const levels = model.pieces.map(pc => pc.lo);
    const masts = model.pieces.map(pc => pc.M);
    model.pieces.forEach(pc => { pool += xpHeld(data, pc.cur, pc.rarity) - xpHeld(data, pc.lo, pc.rarity); });
    if (pool < 0) throw new Error(`The minimum levels need ${-pool} XP more than you have.`);
    const poolStart = pool;
    const S = currentStats(data, model, levels, masts);
    // Red pieces only take spare XP: other pieces are never reforged to feed them, since that XP could not come back.
    let redLeft = p.xp;
    model.pieces.forEach(pc => { if (pc.rarity === 'red') redLeft -= xpHeld(data, pc.lo, 'red') - xpHeld(data, pc.cur, 'red'); }); // typed minimums
    let steps = 0;
    const maxSteps = model.pieces.reduce((t, pc) => t + pc.hi - pc.lo, 0); // every level of every piece
    for (; steps < maxSteps; steps++) {
      let best = null;
      model.pieces.forEach((pc, j) => {
        if (pc.fixed || levels[j] >= pc.hi) return;
        const cost = xpHeld(data, levels[j] + 1, pc.rarity) - xpHeld(data, levels[j], pc.rarity);
        if (cost > pool || (pc.rarity === 'red' && cost > redLeft)) return;
        const g = stepGain(data, p, pc, S[pc.set.i], levels[j], masts[j], levels[j] + 1, masts[j], scale);
        const v = g / cost;
        if (!best || v > best.v) best = { v, j, cost };
      });
      if (!best || best.v <= 0) break;
      const pc = model.pieces[best.j];
      movePiece(data, pc, S[pc.set.i], levels[best.j], masts[best.j], levels[best.j] + 1, masts[best.j]);
      levels[best.j]++; pool -= best.cost;
      if (pc.rarity === 'red') redLeft -= best.cost;
    }
    log(`xp plan (expedition x${scale}): pool ${poolStart}, ${steps} level steps, ${pool} XP left, ${Date.now() - t0} ms`);
    return { levels, masts, left: pool, pool: poolStart, S };
  }

  // Hammer order: value per hammer.
  function betterStep(a, b) { return !b || a.v > b.v; }

  function planHammers(data, p, model, xp, scale, log) {
    const masts = xp.masts.slice();
    const S = xp.S.map(o => ({ ...o, exp: { ...o.exp } }));
    let left = p.hammers, gearLeft = p.mythicGear;
    const buys = [];
    // The +20 minimum only counts when hammers are spent; a piece keeps its mastery below it.
    const eligible = j => {
      const pc = model.pieces[j];
      return pc.set.s.kind === 'main' && masts[j] < masteryRange(data, pc.rarity)[1] && (pc.rarity === 'red' || xp.levels[j] >= data.masteryMinLevel.value);
    };
    let next = null, gearBlocked = null;
    for (let n = 0; n < MAX_HAMMER_STEPS; n++) {
      let best = null;
      gearBlocked = null;
      model.pieces.forEach((pc, j) => {
        if (!eligible(j)) return;
        const cost = hammerStep(data, masts[j]);
        const g = stepGain(data, p, pc, S[pc.set.i], xp.levels[j], masts[j], xp.levels[j], masts[j] + 1, scale);
        const cand = { j, cost, gear: gearStep(data, masts[j]), v: g / cost };
        // Steps without enough mythic gear are skipped (and reported), so they don't hold back the other pieces.
        if (cand.gear > gearLeft) { if (betterStep(cand, gearBlocked)) gearBlocked = { ...cand, from: masts[j], missing: cand.gear - gearLeft }; }
        else if (betterStep(cand, best)) best = cand;
      });
      if (!best || best.v <= 0) break;
      // Hammers being saved: nothing is bought, only the best step is reported.
      if (p.spendHammers === false) { next = { ...best, from: masts[best.j], missing: Math.max(0, best.cost - left) }; break; }
      if (best.cost > left) { next = { ...best, from: masts[best.j], missing: best.cost - left }; break; }
      const pc = model.pieces[best.j];
      movePiece(data, pc, S[pc.set.i], xp.levels[best.j], masts[best.j], xp.levels[best.j], masts[best.j] + 1);
      buys.push({ j: best.j, from: masts[best.j], to: masts[best.j] + 1, cost: best.cost, gear: best.gear, v: best.v });
      masts[best.j]++; left -= best.cost; gearLeft -= best.gear;
    }
    if (p.spendHammers === false) gearBlocked = null;
    log((p.spendHammers === false ? 'hammers are being saved; ' : '') + `hammers: ${buys.length} mastery steps bought, ${left} left` + (next ? `, next step needs ${next.missing} more` : ''));
    return { masts, left, gearLeft, buys, next, gearBlocked, S };
  }

  // Advice on ascending main mythic pieces at +100 or close to it, on top of the plan. Never part of the plan:
  // it can't be undone in the game. The first useful goal is red +1 with one more mastery level.
  function ascensionAdvice(data, p, model, xp, hm, scale) {
    const a = data.red.ascension, R1 = data.red.minLevel, goalM = a.mastery + 1;
    const gate = nextGate(data, R1);
    const where = j => ({ setIndex: model.pieces[j].set.i, slot: model.pieces[j].slot });
    // Best use of XP left in the other pieces, per point.
    let xpBest = null;
    model.pieces.forEach((pc, j) => {
      const L = xp.levels[j];
      if (pc.fixed || pc.rarity === 'red' || L >= pc.hi) return;
      const v = stepGain(data, p, pc, hm.S[pc.set.i], L, hm.masts[j], L + 1, hm.masts[j], scale) / (xpHeld(data, L + 1, pc.rarity) - xpHeld(data, L, pc.rarity));
      if (!xpBest || v > xpBest.v) xpBest = { j, v, level: L };
    });
    const list = [];
    model.pieces.forEach((pc, j) => {
      const L = xp.levels[j], M = hm.masts[j];
      if (pc.set.s.kind !== 'main' || pc.rarity !== 'mythic' || L < a.nearLevel) return;
      const S = { ...hm.S[pc.set.i], exp: { ...hm.S[pc.set.i].exp } };
      movePiece(data, pc, S, L, M, a.level, M);
      let hammers = 0;
      for (let m = M; m < goalM; m++) hammers += hammerStep(data, m);
      const gear = a.gear + gearStep(data, a.mastery);
      const cand = { v: stepGain(data, p, pc, S, a.level, M, R1, goalM, scale, 'red') / hammers };
      // Hammer steps of the plan that are worth less than this ascension: their hammers could go here instead.
      const skip = hm.buys.filter(b => b.j !== j && betterStep(cand, b));
      const hammersAvail = hm.left + skip.reduce((t, b) => t + b.cost, 0);
      movePiece(data, pc, S, a.level, M, R1, goalM, 'red');
      const red = { ...pc, rarity: 'red' };
      const xpToGate = xpCum(data, gate.level, 'red');
      const vXP = stepGain(data, p, red, S, R1, goalM, gate.level, goalM, scale) / xpToGate;
      const exp = (rar, l, m) => pieceExpedition(data, pc.slot, rar, l, m);
      const missing = { xp: xpHeld(data, a.level) - xpHeld(data, L), hammers: 0, gear: 0 }; // hammers and gear: see below
      const other = hm.next && hm.next.j !== j && betterStep(hm.next, cand) ? { ...where(hm.next.j), from: hm.next.from } : null;
      list.push({
        ...where(j), level: L, mastery: M, need: { hammers, gear }, missing, hammersAvail,
        // Only what the profile holds now can be marked, not what the plan would reach.
        canMark: pc.cur >= a.level && pc.M >= a.mastery,
        hammersFirst: other,
        skip: skip.map(b => ({ ...where(b.j), from: b.from, cost: b.cost })),
        lockedXP: xpHeld(data, a.level),
        expStat: expStat(pc.slot),
        exp: { now: exp('mythic', L, M), ascended: exp('red', R1, goalM), gate: exp('red', gate.level, goalM) },
        gate, xpToGate, xpFirst: xpBest && xpBest.v > vXP ? { ...where(xpBest.j), level: xpBest.level } : null,
        imbuement: data.red.imbuements[data.red.imbuements.slots[pc.slot]].find(x => x.level === gate.level),
        v: cand.v,
      });
    });
    // Pieces that already meet the game's conditions first, then the same order as hammers.
    const open = x => x.missing.xp || x.mastery < a.mastery ? 1 : 0;
    list.sort((x, y) => open(x) - open(y) || y.v - x.v);
    // In that order, a piece worth ascending now uses up its hammers and gear before the next one is looked at.
    let usedHammers = 0, usedGear = 0;
    for (const x of list) {
      x.missing.hammers = Math.max(0, x.need.hammers - Math.max(0, x.hammersAvail - usedHammers));
      x.missing.gear = Math.max(0, x.need.gear - (hm.gearLeft - usedGear));
      x.ready = !x.missing.xp && !x.missing.hammers && !x.missing.gear && !x.hammersFirst && x.v > 0 && p.spendHammers !== false;
      if (x.ready) { usedHammers += x.need.hammers; usedGear += x.need.gear; }
    }
    return list;
  }

  function optimise(data, p, opts) {
    const log = (opts && opts.log) || (() => {});
    const t0 = Date.now();
    const errors = validate(data, p);
    if (errors.length) return { ok: false, errors };
    let model;
    try { model = buildModel(data, p, log); } catch (e) { return { ok: false, errors: [e.message] }; }
    log(`counting: ${[p.countArena && 'arena', p.countPvp && 'PvP', p.countBear && 'bear'].filter(Boolean).join(', ')}`);
    let xp, hm, low, high;
    try {
      xp = planXP(data, p, model, 1, log);
      hm = planHammers(data, p, model, xp, 1, log);
      low = planXP(data, p, model, 0.5, log);
      high = planXP(data, p, model, 1.5, log);
    } catch (e) { return { ok: false, errors: [e.message] }; }

    const pieces = model.pieces.map((pc, j) => ({
      setIndex: pc.set.i, slot: pc.slot, rarity: pc.rarity,
      from: pc.cur, to: xp.levels[j], mFrom: pc.M, mTo: hm.masts[j],
      reforge: xp.levels[j] < pc.cur,
      xpDelta: xpHeld(data, xp.levels[j], pc.rarity) - xpHeld(data, pc.cur, pc.rarity),
      fixed: pc.fixed, why: pc.why,
      // Meets the game's conditions for ascension now, but not after the plan.
      losesAscension: pc.set.s.kind === 'main' && pc.rarity === 'mythic' && pc.M >= data.red.ascension.mastery
        && pc.cur >= data.red.ascension.level && xp.levels[j] < data.red.ascension.level,
      range: [Math.min(low.levels[j], high.levels[j]), Math.max(low.levels[j], high.levels[j])],
    }));

    // Stat changes: arena % per set, expedition points per troop (main sets).
    const before = currentStats(data, model, model.pieces.map(pc => pc.cur), model.pieces.map(pc => pc.M));
    const arena = model.sets.map((ms, i) => {
      if (!ms.s.arena) return null;
      const o = {};
      for (const k of STATS) o[k] = { from: before[i][k], to: hm.S[i][k], pct: (hm.S[i][k] / before[i][k] - 1) * 100 };
      return o;
    });
    const expedition = {};
    model.pieces.forEach((pc, j) => {
      if (pc.set.s.kind !== 'main') return;
      const t = pc.set.s.troop, k = expStat(pc.slot);
      expedition[t] = expedition[t] || { leth: 0, hp: 0 };
      expedition[t][k] += pieceExpedition(data, pc.slot, pc.rarity, xp.levels[j], hm.masts[j]) - pieceExpedition(data, pc.slot, pc.rarity, pc.cur, pc.M);
    });

    const ascension = ascensionAdvice(data, p, model, xp, hm, 1);
    log(`ascension: ${ascension.length} main pieces at or near +${data.red.ascension.level}, ${ascension.filter(x => x.ready).length} worth ascending now`);
    log(`done in ${Date.now() - t0} ms`);
    return {
      ok: true, pieces, xpPool: xp.pool, xpLeft: xp.left, hammersLeft: hm.left, gearLeft: hm.gearLeft,
      hammerBuys: hm.buys.map(b => ({ ...b, setIndex: model.pieces[b.j].set.i, slot: model.pieces[b.j].slot })),
      hammerNext: hm.next ? { setIndex: model.pieces[hm.next.j].set.i, slot: model.pieces[hm.next.j].slot, from: hm.next.from, cost: hm.next.cost, gear: hm.next.gear, missing: hm.next.missing } : null,
      gearBlocked: hm.gearBlocked ? { setIndex: model.pieces[hm.gearBlocked.j].set.i, slot: model.pieces[hm.gearBlocked.j].slot, from: hm.gearBlocked.from, cost: hm.gearBlocked.cost, gear: hm.gearBlocked.gear, missing: hm.gearBlocked.missing } : null,
      // Next milestone of each red piece.
      redGates: pieces.filter(x => x.rarity === 'red').map(x => ({ setIndex: x.setIndex, slot: x.slot, to: x.to, mTo: x.mTo, gate: nextGate(data, x.to) })),
      arena, expedition, ascension,
    };
  }

  // Copy of the profile to change, with the old state added to its history.
  function copyWithHistory(p, when) {
    const q = JSON.parse(JSON.stringify(p));
    const snap = JSON.parse(JSON.stringify(p)); delete snap.history;
    q.history = [{ when, profile: snap }].concat(p.history || []).slice(0, 20);
    return q;
  }
  // Records an ascension done in the game: the piece becomes red +1 and its mythic gear is spent.
  // Returns { profile } or { error }.
  function ascendPiece(data, p, setIndex, slot, when) {
    const a = data.red.ascension, pc = p.sets[setIndex].pieces[slot];
    if (pc.rarity !== 'mythic' || pc.level < a.level || pc.mastery < a.mastery) return { error: `Ascension needs a mythic piece at +${a.level} with mastery ${a.mastery}.` };
    if (p.mythicGear < a.gear) return { error: `Ascension spends ${a.gear} mythic gear pieces: enter them in Spare mythic gear first.` };
    const q = copyWithHistory(p, when), s = q.sets[setIndex];
    const from = setGear(data, s);
    // The old limits were mythic levels, so they don't carry over.
    Object.assign(s.pieces[slot], { rarity: 'red', level: data.red.minLevel, min: null, max: null });
    const to = setGear(data, s);
    q.mythicGear -= a.gear;
    for (const k of STATS) if (isNum(s.totals[k])) s.totals[k] = Math.round(s.totals[k] + to[k] - from[k]);
    if (isNum(s.attack)) s.attack = Math.round(s.attack + to.atk - from.atk);
    return { profile: q };
  }

  // Returns a copy of the profile with the plan applied; the old state goes to history.
  function applyPlan(data, p, res, when) {
    const q = copyWithHistory(p, when);
    for (const r of res.pieces) {
      const pc = q.sets[r.setIndex].pieces[r.slot];
      pc.level = r.to; pc.mastery = r.mTo;
    }
    q.xp = res.xpLeft; q.hammers = res.hammersLeft; q.mythicGear = res.gearLeft;
    res.arena.forEach((a, i) => {
      if (!a) return;
      const s = q.sets[i], mode = s.statsMode || 'manual';
      if (mode === 'manual') for (const k of STATS) s.totals[k] = Math.round(a[k].to);
      else if (mode === 'attack') s.attack = Math.round(a.atk.to);
    });
    return q;
  }
  function undoApply(p) {
    if (!p.history || !p.history.length) return null;
    const [last, ...rest] = p.history;
    const q = JSON.parse(JSON.stringify(last.profile));
    q.history = rest;
    if (q.mythicGear == null) q.mythicGear = 0; // applied before red gear existed
    if (q.spendHammers == null) q.spendHammers = true; // applied before these options existed
    setCounts(q);
    return q;
  }

  return { TROOPS, SLOTS, STATS, SCHEMA, xpStep, xpCum, xpHeld, hammerStep, gearStep, levelRange, masteryRange, nextGate, pieceConquest, pieceExpedition,
    newProfile, newSet, emptyPiece, migrateStore, findHero, starTierFactor, progressionFactor, setBase, setGear, roleOf, expeditionShare, expeditionGain, validate, optimise, ascendPiece, applyPlan, undoApply, setLabel };
});
