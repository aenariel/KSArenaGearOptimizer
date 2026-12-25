// Node tests for core.js: node --test test/
const test = require('node:test');
const assert = require('node:assert');
const C = require('../core.js');
const data = { ...require('../data/gear-data.json'), heroes: require('../data/heroes.json') };

test('XP table matches the in-game checks', () => {
  assert.strictEqual(C.xpCum(data, 100), data.xpTable.checks.total0to100);
  assert.strictEqual(C.xpCum(data, 85), data.xpTable.checks.total0to85);
  assert.strictEqual(C.xpStep(data, 93), 2100);
  // Chest +26 in-game holds 5/140 into the next level: 1,885 needed, 1,890 held.
  assert.strictEqual(C.xpCum(data, 26), 1885);
  assert.strictEqual(C.xpHeld(data, 26), 1890);
  assert.strictEqual(C.xpStep(data, 26), 140);
});

test('piece formulas match the screens', () => {
  assert.strictEqual(Math.round(C.pieceConquest(data, 'infantry', 'gloves', 'mythic', 100, 6).hp), 5400);
  // Formula gives 4252.5; the game shows 4251 (its own rounding).
  assert.ok(Math.abs(C.pieceConquest(data, 'infantry', 'helm', 'mythic', 85, 4).hp - 4251) <= 2);
  assert.strictEqual(+C.pieceExpedition(data, 'helm', 'mythic', 85, 4).toFixed(2), 62.65);
  assert.strictEqual(Math.round(C.pieceConquest(data, 'archer', 'helm', 'epic', 0, 0).atk), 109);
  // Jabel's cavalry chest +26, mastery 0: 228 defence, 1,140 HP, +24.10% cavalry health.
  const ch = C.pieceConquest(data, 'cavalry', 'chest', 'mythic', 26, 0);
  assert.strictEqual(Math.round(ch.def), 228); assert.strictEqual(Math.round(ch.hp), 1140);
  assert.strictEqual(+C.pieceExpedition(data, 'chest', 'mythic', 26, 0).toFixed(2), 24.1);
});

function sample() {
  const p = C.newProfile('test');
  p.xp = 20000; p.hammers = 45;
  const main = C.newSet('archer', 'main'); main.hero = 'Marlin'; main.role = 'damage'; main.statsMode = 'manual';
  main.totals = { atk: 6000, def: 4500, hp: 40000 };
  main.pieces.helm = { rarity: 'mythic', level: 60, mastery: 2, lock: false, min: null, max: null };
  main.pieces.boots = { rarity: 'mythic', level: 60, mastery: 2, lock: false, min: null, max: null };
  main.pieces.gloves = { rarity: 'mythic', level: 100, mastery: 3, lock: false, min: null, max: null };
  main.pieces.chest = { rarity: 'epic', level: 30, mastery: 0, lock: false, min: null, max: null };
  const sec = C.newSet('infantry', 'secondary'); sec.hero = 'Howard'; sec.statsMode = 'manual';
  sec.totals = { atk: 3000, def: 4000, hp: 30000 };
  for (const s of C.SLOTS) sec.pieces[s] = { rarity: 'mythic', level: 0, mastery: 0, lock: false, min: null, max: null };
  p.sets = [main, sec];
  return p;
}

test('optimiser keeps the rules and spends the pool', () => {
  const p = sample();
  const r = C.optimise(data, p);
  assert.ok(r.ok, JSON.stringify(r.errors));
  const get = (si, sl) => r.pieces.find(x => x.setIndex === si && x.slot === sl);
  assert.ok(get(0, 'gloves').to < 100, '+100 pieces take part in the plan like any other');
  const spent = r.pieces.reduce((a, x) => a + x.xpDelta, 0);
  assert.strictEqual(spent + r.xpLeft, p.xp, 'XP balances');
  assert.ok(r.xpLeft < C.xpStep(data, 0) || r.pieces.every(x => x.fixed || x.to >= 100 || C.xpStep(data, x.to) > r.xpLeft), 'nothing affordable left');
  for (const b of r.hammerBuys) assert.strictEqual(b.setIndex, 0, 'hammers only on the main set');
  assert.ok(r.hammerBuys.every(b => r.pieces.find(x => x.setIndex === 0 && x.slot === b.slot).rarity === 'mythic'));
  const used = r.hammerBuys.reduce((a, b) => a + b.cost, 0);
  assert.strictEqual(used + r.hammersLeft, p.hammers);
});

test('mythic pieces can go anywhere from +0 to +100, with or without mastery', () => {
  const p = sample();
  p.xp = 0; p.hammers = 0;
  for (const s of C.SLOTS) {
    p.sets[0].pieces[s] = { rarity: 'mythic', level: 100, mastery: 10, lock: false, min: null, max: null };
    p.sets[1].pieces[s] = { rarity: 'mythic', level: 0, mastery: 1, lock: false, min: null, max: null }; // mastery below +20 is allowed in the game
  }
  let r = C.optimise(data, p);
  assert.ok(r.ok, JSON.stringify(r.errors));
  const main = () => r.pieces.filter(x => x.setIndex === 0);
  assert.ok(main().some(x => x.to < 100));
  for (const x of r.pieces) assert.strictEqual(x.losesAscension, x.setIndex === 0 && x.to < 100);
  for (const s of C.SLOTS) p.sets[0].pieces[s].lock = true;
  r = C.optimise(data, p);
  assert.ok(main().every(x => x.to === 100 && !x.losesAscension), 'Lock keeps them');
  // Very little XP: mastered pieces may end below +20, and then take no hammers.
  p.sets = [p.sets[1]]; p.sets[0].kind = 'main'; p.xp = 500; p.hammers = 500;
  r = C.optimise(data, p);
  assert.ok(r.ok && r.pieces.every(x => x.to < 20) && r.hammerBuys.length === 0);
});

test('the plan is not cut short with many sets', () => {
  const p = sample();
  const set = p.sets[1];
  for (const s of C.SLOTS) set.pieces[s] = { rarity: 'mythic', level: 100, mastery: 0, lock: false, min: null, max: null };
  p.sets = Array.from({ length: 7 }, () => JSON.parse(JSON.stringify(set)));
  const r = C.optimise(data, p);
  assert.ok(r.pieces.every(x => x.to === 100), 'enough XP for every piece');
});

test('missing totals are reported, not filled in', () => {
  const p = sample();
  p.sets[1].totals.hp = null;
  const r = C.optimise(data, p);
  assert.ok(!r.ok);
  assert.ok(r.errors.some(e => e.includes('HP total')));
});

test('apply then undo restores the profile', () => {
  const p = sample();
  const r = C.optimise(data, p);
  const q = C.applyPlan(data, p, r, '2026-12-14');
  assert.strictEqual(q.xp, r.xpLeft);
  assert.strictEqual(q.history.length, 1);
  const r2 = C.optimise(data, q);
  assert.ok(r2.ok);
  // New mastery makes a piece worth a little more XP, so targets may shift by a level or two.
  assert.ok(r2.pieces.every(x => Math.abs(x.to - x.from) <= 2), 'second run is stable');
  const p0 = sample(); p0.hammers = 0;
  const q0 = C.applyPlan(data, p0, C.optimise(data, p0), '2026-12-14');
  assert.ok(C.optimise(data, q0).pieces.every(x => x.to === x.from), 'without hammers the second run changes nothing');
  const u = C.undoApply(q);
  assert.deepStrictEqual({ ...u, history: undefined }, { ...p, history: undefined });
});

test('hero stats from stars, tier and level match the screens (Dec 2026)', () => {
  const cases = [ // hero, stars, tier, level, in-game Hero Stats (no gear, no widget)
    ['Eric', 3, 0, 1, { atk: 856, def: 1116, hp: 16740 }],
    ['Eric', 3, 0, 80, { atk: 1408, def: 1836, hp: 27540 }],
    ['Marlin', 3, 2, 80, { atk: 1966, def: 1350, hp: 12150 }],
    ['Forrest', 5, 0, 1, { atk: 866, def: 1740, hp: 16964 }],
    ['Forrest', 5, 0, 65, { atk: 1058, def: 2124, hp: 20708 }],
  ];
  const withGear = [ // in-game Hero Stats with gear on: only checked loosely (gear not modelled here)
    ['Howard', 4, 0, 66, { atk: 1139, def: 1819, hp: 22476 }],
  ];
  const none = { atk: 0, def: 0, hp: 0 };
  for (const [hero, stars, tier, level, want] of withGear) {
    const r = C.setBase(data, { hero, statsMode: 'calc', stars, tier, level }, none);
    for (const k of C.STATS) assert.ok(r.base[k] < want[k] && r.base[k] > want[k] * 0.8, `${hero} ${k}: base ${Math.round(r.base[k])} vs ${want[k]} with gear`);
    assert.strictEqual(C.roleOf(data, { hero, totals: {} }), 'tank');
  }
  for (const [hero, stars, tier, level, want] of cases) {
    const r = C.setBase(data, { hero, statsMode: 'calc', stars, tier, level }, none);
    assert.ok(r.base, hero + ' ' + r.error);
    for (const k of C.STATS) {
      const err = Math.abs(r.base[k] / want[k] - 1);
      assert.ok(err < 0.005, `${hero} ${stars}* L${level} ${k}: ${Math.round(r.base[k])} vs ${want[k]}`);
    }
  }
});

test('current attack mode scales defence and HP; unknown stages are reported', () => {
  const none = { atk: 0, def: 0, hp: 0 };
  const r = C.setBase(data, { hero: 'Marlin', statsMode: 'attack', attack: 1966 }, none);
  assert.ok(Math.abs(r.base.hp - 12150) < 30);
  const u = C.setBase(data, { hero: 'Eric', statsMode: 'calc', stars: 5, tier: 2, level: 80 }, none);
  assert.ok(u.error, '5 stars has only tier 0');
  const store = C.migrateStore({ profiles: [{ sets: [{ hero: 'X', totals: { atk: 1, def: 1, hp: 1 }, pieces: {} }] }] });
  assert.strictEqual(store.profiles[0].sets[0].statsMode, 'manual', 'old sets keep their totals');
});

test('star/tier formula matches every Promotion Preview within 0.3%', () => {
  for (const [k, c] of Object.entries(data.heroProgression.checks)) {
    const [s, t] = k.split('-').map(Number);
    const p = C.starTierFactor(data, s, t);
    assert.ok(Math.abs(p / c.value - 1) < 0.003, `${k}: ${p.toFixed(4)} vs ${c.value}`);
  }
  const top = C.progressionFactor(data, 5, 0, 80);
  assert.ok(Math.abs(top - 1) < 0.003, '5 stars level 80 = max');
});

test('red gear: stats match the #1130 archer helm +20 M11', () => {
  const c = C.pieceConquest(data, 'archer', 'helm', 'red', 20, 11);
  assert.strictEqual(Math.floor(c.atk), 1377); assert.strictEqual(Math.floor(c.hp), 4252);
  assert.strictEqual(+C.pieceExpedition(data, 'helm', 'red', 20, 11).toFixed(2), 126);
  for (const [R, xp] of Object.entries(data.red.xpTable.checks)) assert.strictEqual(C.xpCum(data, +R, 'red'), xp);
  // Published community totals between milestones (0->100 mythic is 73,320).
  for (const [R, tot] of [[5, 83620], [35, 182970], [55, 272070], [75, 386170], [95, 537770]]) assert.strictEqual(73320 + C.xpCum(data, R, 'red'), tot);
});

test('red gear: never lowered, stops below the milestone, mastery 11+ needs mythic gear', () => {
  const p = sample();
  p.xp = 1000000; p.hammers = 130; p.redXP = true;
  p.sets[0].pieces.helm = { rarity: 'red', level: 20, mastery: 11, lock: false, min: null, max: null };
  delete p.mythicGear;
  C.migrateStore({ profiles: [p] });
  assert.strictEqual(p.mythicGear, 0);
  let r = C.optimise(data, p);
  assert.ok(r.ok, JSON.stringify(r.errors));
  let helm = r.pieces.find(x => x.setIndex === 0 && x.slot === 'helm');
  assert.strictEqual(helm.to, 39); assert.strictEqual(helm.xpDelta, 74100); assert.strictEqual(helm.mTo, 11);
  assert.strictEqual(r.gearBlocked.missing, 2);
  assert.ok(r.hammerBuys.length > 0); // other pieces are not held back
  assert.deepStrictEqual(r.redGates[0].gate, { level: 40, mithril: 20, gear: 5, mastery: 12 });
  p.mythicGear = 2;
  p.xp = 0;
  r = C.optimise(data, p);
  helm = r.pieces.find(x => x.setIndex === 0 && x.slot === 'helm');
  assert.ok(helm.to >= 20);
  const q = C.applyPlan(data, p, r, 'now');
  assert.strictEqual(q.mythicGear, 2 - r.hammerBuys.reduce((t, b) => t + b.gear, 0));
  assert.strictEqual(C.undoApply(q).mythicGear, 2);
  p.sets[0].pieces.helm.mastery = 9;
  assert.ok(C.optimise(data, p).errors.some(e => /red mastery/.test(e)));
});

test('red gear is kept unless the account spends XP on it', () => {
  const p = sample();
  p.xp = 1000000;
  p.sets[0].pieces.helm = { rarity: 'red', level: 20, mastery: 11, lock: false, min: null, max: null };
  delete p.redXP;
  C.migrateStore({ profiles: [p] });
  assert.strictEqual(p.redXP, false);
  const helm = () => C.optimise(data, p).pieces.find(x => x.setIndex === 0 && x.slot === 'helm');
  assert.strictEqual(helm().to, 20); assert.strictEqual(helm().xpDelta, 0); assert.match(helm().why, /red gear kept/);
  p.sets[0].pieces.helm.min = 25;
  assert.strictEqual(helm().to, 25);
  p.sets[0].pieces.helm.min = null; p.redXP = true;
  assert.strictEqual(helm().to, 39);
});

test('red gear takes only spare XP, never XP freed from other pieces', () => {
  const p = sample();
  for (const s of C.SLOTS) p.sets[1].pieces[s].level = 85; // XP that could be freed
  p.xp = 15000; p.redXP = true;
  // Expedition worth 10x, so the red helm would want far more than the spare XP.
  const heavy = { ...data, expeditionFormula: { ...data.expeditionFormula, weight: 50 } };
  p.sets[0].pieces.helm = { rarity: 'red', level: 20, mastery: 11, lock: false, min: null, max: null };
  const spent = () => C.optimise(heavy, p).pieces.find(x => x.setIndex === 0 && x.slot === 'helm').xpDelta;
  assert.ok(spent() > 0 && spent() <= 15000, String(spent()));
  p.sets[0].pieces.helm.min = 24;
  assert.ok(spent() <= 15000, String(spent()));
  p.sets[0].pieces.helm.min = null; p.xp = 0;
  assert.strictEqual(spent(), 0);
});

test('expedition formula: shares, falling gain, and old profiles keep their typed values', () => {
  const only = m => ({ countPvp: m === 'pvp', countBear: m === 'bear' });
  for (const m of ['pvp', 'bear']) for (const k of ['leth', 'hp']) {
    const sum = C.TROOPS.reduce((n, t) => n + C.expeditionShare(data, only(m), t, k), 0);
    assert.strictEqual(+sum.toFixed(6), m === 'bear' && k === 'hp' ? 0 : 1, `${m} ${k}`);
  }
  // The bear shares follow from its march and base attack.
  const bear = data.expeditionFormula.modes.bear, part = t => Math.sqrt(bear.march[t]) * bear.baseAttack[t];
  const total = C.TROOPS.reduce((n, t) => n + part(t), 0);
  for (const t of C.TROOPS) assert.strictEqual(+(part(t) / total).toFixed(2), bear.leth[t]);
  const both = { countPvp: true, countBear: true };
  assert.strictEqual(+C.expeditionShare(data, both, 'archer', 'leth').toFixed(2), 1.17);
  const g = own => C.expeditionGain(data, only('pvp'), 'archer', 'leth', own, 10);
  assert.ok(g(0) > g(200));
  // Two steps are worth the same as one step of the same total size.
  assert.ok(Math.abs(g(0) + g(10) - C.expeditionGain(data, only('pvp'), 'archer', 'leth', 0, 20)) < 1e-12);
  const p = sample();
  const before = C.optimise(data, p);
  p.rates = { archer: { leth: 9, hp: 9 } }; p.ratesNote = 'old';
  C.migrateStore({ profiles: [p] });
  assert.deepStrictEqual(p.rates, { archer: { leth: 9, hp: 9 } });
  assert.deepStrictEqual(C.optimise(data, p).pieces, before.pieces);
});

test('ascension: infantry gloves match the in-game preview', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) <= 2, `${a} vs ${b}`); // the game rounds down before mastery
  const m = C.pieceConquest(data, 'infantry', 'gloves', 'mythic', 100, 10), r = C.pieceConquest(data, 'infantry', 'gloves', 'red', 1, 10);
  near(m.def, 900); near(m.hp, 6750); near(r.def, 908); near(r.hp, 6816);
  assert.strictEqual(+C.pieceExpedition(data, 'gloves', 'mythic', 100, 10).toFixed(2), 100);
  assert.strictEqual(+C.pieceExpedition(data, 'gloves', 'red', 1, 10).toFixed(2), 101);
});

test('ascension advice: what is missing, when to wait, and never in the plan', () => {
  const p = sample();
  p.hammers = 0; p.mythicGear = 0;
  for (const s of C.SLOTS) p.sets[0].pieces[s] = { rarity: 'mythic', level: 100, mastery: 10, lock: true, min: null, max: null };
  Object.assign(p.sets[0].pieces.boots, { level: 60, lock: false });
  p.sets[0].totals = { atk: 9000, def: 9000, hp: 60000 };
  let r = C.optimise(data, p);
  const get = sl => r.ascension.find(x => x.slot === sl);
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.ok(r.ascension.every(x => x.setIndex === 0), 'main sets only');
  assert.deepStrictEqual(get('helm').need, { hammers: 110, gear: 3 });
  assert.deepStrictEqual(get('helm').missing, { xp: 0, hammers: 110, gear: 3 });
  assert.strictEqual(get('helm').ready, false);
  assert.strictEqual(+get('helm').exp.ascended.toFixed(2), 106.05);
  assert.strictEqual(+get('helm').exp.gate.toFixed(2), 126);
  assert.strictEqual(r.ascension[0].slot, 'helm', 'archer lethality before archer health');
  p.hammers = 110; p.mythicGear = 3;
  r = C.optimise(data, p);
  assert.strictEqual(get('helm').ready, true);
  assert.strictEqual(r.ascension.filter(x => x.ready).length, 1, 'gear and hammers for one piece only');
  assert.strictEqual(r.pieces.find(x => x.setIndex === 0 && x.slot === 'helm').rarity, 'mythic');
  p.mythicGear = 2;
  r = C.optimise(data, p);
  assert.strictEqual(get('helm').ready, false); assert.strictEqual(get('helm').missing.gear, 1);
  // A better mastery step elsewhere: wait.
  p.mythicGear = 3;
  p.sets[0].pieces.boots = { ...p.sets[0].pieces.boots, level: 100, mastery: 9 };
  p.hammers = 90;
  r = C.optimise(data, p);
  assert.deepStrictEqual(get('gloves').hammersFirst, { setIndex: 0, slot: 'boots', from: 9 });
  assert.strictEqual(get('boots').canMark, false);
});

test('ascension advice may take hammers from steps worth less', () => {
  const p = sample();
  p.mythicGear = 3; p.hammers = 110;
  // Infantry lethality is worth little next to archer lethality.
  p.sets[1].kind = 'main'; p.sets[1].arena = false;
  for (const s of C.SLOTS) {
    p.sets[0].pieces[s] = { rarity: 'mythic', level: 100, mastery: 10, lock: true, min: null, max: null };
    p.sets[1].pieces[s] = { rarity: 'mythic', level: 100, mastery: 10, lock: true, min: null, max: null };
  }
  p.sets[1].pieces.boots.mastery = 8;
  // Infantry health is worth more than archer lethality: keep those pieces far from ascending.
  p.sets[1].pieces.gloves.level = 60; p.sets[1].pieces.chest.level = 60;
  p.sets[0].totals = { atk: 9000, def: 9000, hp: 60000 };
  const r = C.optimise(data, p);
  assert.strictEqual(r.hammersLeft, 20);
  const helm = r.ascension.find(x => x.setIndex === 0 && x.slot === 'helm');
  assert.deepStrictEqual(helm.skip, [{ setIndex: 1, slot: 'boots', from: 8, cost: 90 }]);
  assert.strictEqual(helm.ready, true);
});

test('mark as ascended updates the profile, and undo takes it back', () => {
  const p = sample();
  p.mythicGear = 1;
  assert.match(C.ascendPiece(data, p, 0, 'gloves', 'now').error, /mastery 10/);
  Object.assign(p.sets[0].pieces.gloves, { mastery: 10, min: 90 });
  assert.match(C.ascendPiece(data, p, 0, 'gloves', 'now').error, /2 mythic gear/);
  p.mythicGear = 3;
  const before = JSON.stringify(p), base = C.setBase(data, p.sets[0], C.setGear(data, p.sets[0])).base;
  const q = C.ascendPiece(data, p, 0, 'gloves', 'now').profile;
  assert.strictEqual(JSON.stringify(p), before, 'the original is not touched');
  assert.deepStrictEqual(q.sets[0].pieces.gloves, { rarity: 'red', level: 1, mastery: 10, lock: false, min: null, max: null });
  assert.strictEqual(q.mythicGear, 1);
  const after = C.setBase(data, q.sets[0], C.setGear(data, q.sets[0])).base;
  for (const k of C.STATS) assert.ok(Math.abs(after[k] - base[k]) < 1, 'the hero without gear stays the same');
  assert.ok(C.optimise(data, q).ok);
  assert.deepStrictEqual({ ...C.undoApply(q), history: undefined }, { ...p, history: undefined });
});

test('spend hammers off: same XP plan, no hammers spent', () => {
  const p = sample();
  p.hammers = 500;
  delete p.spendHammers;
  C.migrateStore({ profiles: [p] });
  assert.strictEqual(p.spendHammers, true);
  const on = C.optimise(data, p);
  p.spendHammers = false;
  const off = C.optimise(data, p);
  assert.ok(on.hammerBuys.length > 0);
  assert.deepStrictEqual(off.hammerBuys, []);
  assert.strictEqual(off.hammersLeft, 500);
  assert.deepStrictEqual(off.pieces.map(x => x.to), on.pieces.map(x => x.to));
  assert.ok(off.pieces.every(x => x.mTo === x.mFrom));
  assert.strictEqual(off.hammerNext.from, on.hammerBuys[0].from);
  assert.ok(off.ascension.every(x => !x.ready));
  assert.strictEqual(C.applyPlan(data, p, off, 'now').hammers, 500);
});

test('what counts: arena, PvP and bear; old profiles start with arena and PvP', () => {
  const p = sample();
  for (const k of ['countArena', 'countPvp', 'countBear']) delete p[k];
  p.priority = 'expedition'; p.leadsRallies = true;
  C.migrateStore({ profiles: [p] });
  assert.deepStrictEqual([p.countArena, p.countPvp, p.countBear], [true, true, false]);
  assert.strictEqual(p.priority, 'expedition', 'old value kept'); assert.strictEqual(p.leadsRallies, true, 'old value kept');
  const plan = (a, v, b) => { Object.assign(p, { countArena: a, countPvp: v, countBear: b }); return C.optimise(data, p); };
  // XP in the main set.
  const main = r => r.pieces.filter(x => x.setIndex === 0).reduce((t, x) => t + C.xpHeld(data, x.to, x.rarity), 0);
  assert.ok(main(plan(true, false, false)) < main(plan(true, true, false)));
  assert.ok(main(plan(true, true, false)) < main(plan(true, true, true)));
  // Without the arena, secondary sets have nothing to gain.
  const noArena = plan(false, true, true);
  assert.ok(noArena.pieces.filter(x => p.sets[x.setIndex].kind !== 'main').every(x => x.to === 0));
  // Bear only: health is worth nothing, so gloves and chest get no XP.
  assert.ok(plan(false, false, true).pieces.filter(x => ['gloves', 'chest'].includes(x.slot)).every(x => x.to === 0));
  const none = plan(false, false, false);
  assert.strictEqual(none.ok, false); assert.match(none.errors.join(), /Tick at least one/);
});

test('the page loads core.js with its own version', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '../index.html'), 'utf8');
  const version = html.match(/const VERSION = '([^']+)'/)[1];
  assert.ok(html.includes(`<script src="core.js?v=${version}"></script>`), version);
});
