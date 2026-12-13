// 守家's ground and 褚先生's two talismans that do not fire (the 守家 rebuild phase 2, 2026-12-13; the review shoujia.md § 4.3):
// a spot on the road takes only 土墙, any other never it; 水涨 washes the low spots' talismans off and shuts them; 瓦砾 buries spots
// until dug; 木藤 roots one ground beast; 土墙 stops the ground beasts until bitten through, the fliers pass; 鯥 drags an ox back
// to the river, and struck down on the way it is back. One place decides what a spot takes: core.js spotTakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HP, TOWERS, build, canBuild, dig, kindsFor, newGame, refund, spawnAt, spotTakes, step } from '../scripts/games/shoulu/core.js';

const ROAD = [[300, -30], [300, 700]];
const row = (over = {}) => ({ id: 't', road: ROAD, furnace: [300, 730], hero: [60, 60], money: 1e4, towers: ['jian', 'huo', 'han', 'lei', 'mu', 'tu'],
  spots: [[220, 300], [380, 300], [300, 420, 'road'], [220, 520]], waves: [[['yezhu', 1, 1, 0]], [['yezhu', 1, 1, 0]], [['yezhu', 1, 1, 0]]], ...over });
const quiet = (g) => { g.nextTimer = 1e9; g.hero.dead = 1e9; return g; }; // no waves of its own, 银月 out of it
const run = (g, s) => { for (let t = 0; t < s; t += 1 / 30) step(g, 1 / 30); };

test('a road spot takes 土墙 only; every other spot never it', () => {
  const g = quiet(newGame(row(), { seed: 'g', headless: true }));
  assert.equal(spotTakes(g, 2), 'road');
  assert.deepEqual(kindsFor(g, 2), ['tu']);
  assert.ok(!kindsFor(g, 0).includes('tu'));
  assert.ok(kindsFor(g, 0).includes('mu'));
  assert.equal(canBuild(g, 0, 'tu'), false);
  assert.equal(canBuild(g, 2, 'jian'), false);
  assert.ok(build(g, 2, 'tu'));
  assert.equal(spotTakes(g, 2), 'used');
});

test('土墙 holds a boar short of it until bitten through; a flier passes over', () => {
  const g = quiet(newGame(row(), { seed: 'g', headless: true }));
  build(g, 2, 'tu');
  const b = spawnAt(g, 'yezhu', 300);
  run(g, 5);
  assert.ok(b.d < 450 && b.atWall, `stopped at the wall (d ${b.d.toFixed(0)})`);
  assert.ok(g.towers[2].hp < TOWERS.tu.hp[0], 'bitten');
  run(g, 60);
  assert.equal(g.towers[2], null, 'bitten through: the spot is bare');
  assert.ok(b.dead || b.d > 450, 'and it walks on');
  const f = quiet(newGame(row({ air: [300, -30] }), { seed: 'g', headless: true }));
  build(f, 2, 'tu');
  const q = spawnAt(f, 'qique', 300);
  run(f, 1.5);
  assert.ok(!q.atWall, 'a flier is not held');
});

test('木藤 roots the ground beast in reach, not a flier', () => {
  const g = quiet(newGame(row(), { seed: 'g', headless: true }));
  build(g, 0, 'mu');
  const b = spawnAt(g, 'yezhu', 280);
  run(g, 0.5);
  assert.ok(b.stunT > 0, 'held');
  const d = b.d;
  run(g, 0.5);
  assert.equal(b.d, d, 'it does not move while held');
});

test('水涨: as its wave is called the low spots go under — the talisman there paid back as sold, nothing laid again', () => {
  const g = newGame(row({ flood: { wave: 2, spots: [3] } }), { seed: 'g', headless: true });
  g.hero.dead = 1e9;
  build(g, 3, 'jian');
  const back = refund(g.towers[3]), money = g.money;
  g.nextTimer = 0; run(g, 0.1);
  assert.equal(g.wave, 1);
  assert.ok(g.towers[3], 'the first wave: still dry');
  g.nextTimer = 0; run(g, 0.1);
  assert.equal(g.wave, 2);
  assert.equal(g.towers[3], null, 'washed off');
  assert.ok(g.money >= money + back, 'its stones back');
  assert.equal(spotTakes(g, 3), 'water');
  assert.equal(canBuild(g, 3, 'jian'), false);
});

test('瓦砾: a buried spot is dug out (its cost) before a talisman is laid', () => {
  const g = quiet(newGame(row({ rubble: [1], dig: 50 }), { seed: 'g', headless: true }));
  assert.equal(spotTakes(g, 1), 'rubble');
  assert.equal(canBuild(g, 1, 'jian'), false);
  const m = g.money;
  assert.ok(dig(g, 1));
  assert.equal(g.money, m - 50);
  assert.ok(build(g, 1, 'jian'));
  g.money = 10;
  const h = quiet(newGame(row({ rubble: [1], dig: 50 }), { seed: 'g', headless: true }));
  h.money = 10;
  assert.equal(dig(h, 1), false, 'too poor to dig');
});

test('鯥 drags an ox from the furnace back to the river; struck down on the way it is back, out at the river it is gone', () => {
  const g = quiet(newGame(row({ money: 0 }), { seed: 'g', headless: true }));
  const b = spawnAt(g, 'lu6', 680);
  run(g, 4);
  assert.equal(g.hp, HP - 1, 'an ox taken');
  assert.ok(b.homeward && b.carry === 1);
  b.hp = 1; g.money = 1e4; build(g, 0, 'jian'); build(g, 1, 'jian');
  run(g, 20);
  assert.ok(b.dead);
  assert.equal(g.hp, HP, 'struck down: the ox is back');
  const h = quiet(newGame(row({ money: 0 }), { seed: 'g', headless: true }));
  spawnAt(h, 'lu6', 680);
  run(h, 80);
  assert.equal(h.hp, HP - 1, 'into the river with it: gone');
});
