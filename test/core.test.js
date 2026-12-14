// Node tests for core.js: node --test test/
const test = require('node:test');
const assert = require('node:assert');
const C = require('../core.js');
const data = require('../data/gear-data.json');

test('XP table matches the in-game checks', () => {
  assert.strictEqual(C.xpCum(data, 100), data.xpTable.checks.total0to100);
  assert.strictEqual(C.xpCum(data, 85), data.xpTable.checks.total0to85);
  assert.strictEqual(C.xpStep(data, 93), 2100);
});

test('piece formulas match the screens (Pingu #2116)', () => {
  assert.strictEqual(Math.round(C.pieceConquest(data, 'infantry', 'gloves', 'mythic', 100, 6).hp), 5400);
  // Formula gives 4252.5; the game shows 4251 (its own rounding).
  assert.ok(Math.abs(C.pieceConquest(data, 'infantry', 'helm', 'mythic', 85, 4).hp - 4251) <= 2);
  assert.strictEqual(+C.pieceExpedition(data, 'helm', 'mythic', 85, 4).toFixed(2), 62.65);
  assert.strictEqual(Math.round(C.pieceConquest(data, 'archer', 'helm', 'epic', 0, 0).atk), 109);
});

function sample() {
  const p = C.newProfile('test');
  p.xp = 20000; p.hammers = 45; p.leadsRallies = true;
  for (const t of C.TROOPS) p.rates[t] = { leth: 0.5, hp: 0.5 };
  const main = C.newSet('archer', 'main'); main.hero = 'Marlin'; main.role = 'damage';
  main.totals = { atk: 6000, def: 4500, hp: 40000 };
  main.pieces.helm = { rarity: 'mythic', level: 60, mastery: 2, lock: false, min: null, max: null };
  main.pieces.boots = { rarity: 'mythic', level: 60, mastery: 2, lock: false, min: null, max: null };
  main.pieces.gloves = { rarity: 'mythic', level: 100, mastery: 3, lock: false, min: null, max: null };
  main.pieces.chest = { rarity: 'epic', level: 30, mastery: 0, lock: false, min: null, max: null };
  const sec = C.newSet('infantry', 'secondary'); sec.hero = 'Howard';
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
  assert.strictEqual(get(0, 'gloves').to, 100, '+100 kept');
  assert.ok(get(0, 'helm').to >= 60 && get(0, 'boots').to >= 60, 'leader helm/boots not lowered');
  const spent = r.pieces.reduce((a, x) => a + x.xpDelta, 0);
  assert.strictEqual(spent + r.xpLeft, p.xp, 'XP balances');
  assert.ok(r.xpLeft < C.xpStep(data, 0) || r.pieces.every(x => x.fixed || x.to >= 100 || C.xpStep(data, x.to) > r.xpLeft), 'nothing affordable left');
  for (const b of r.hammerBuys) assert.strictEqual(b.setIndex, 0, 'hammers only on the main set');
  assert.ok(r.hammerBuys.every(b => r.pieces.find(x => x.setIndex === 0 && x.slot === b.slot).rarity === 'mythic'));
  const used = r.hammerBuys.reduce((a, b) => a + b.cost, 0);
  assert.strictEqual(used + r.hammersLeft, p.hammers);
});

test('missing rates and totals are reported, not filled in', () => {
  const p = sample();
  p.rates.archer.leth = null; p.sets[1].totals.hp = null;
  const r = C.optimise(data, p);
  assert.ok(!r.ok);
  assert.ok(r.errors.some(e => e.includes("archer lethality")));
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
  assert.ok(r2.pieces.every(x => x.to === x.from || Math.abs(x.to - x.from) <= 1), 'second run is stable');
  const u = C.undoApply(q);
  assert.deepStrictEqual({ ...u, history: undefined }, { ...p, history: undefined });
});
