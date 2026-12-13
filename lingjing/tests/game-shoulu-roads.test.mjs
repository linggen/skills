// 守家's roads (the 守家 rebuild phase 2, 2026-12-13; the review shoujia.md § 4.3 — Kingdom Rush's maps: two mouths, a fork, a
// climb): a level has one road or more (its row's `road`, or `roads`), every one ending at the furnace; a beast walks one road all
// its life, the one its wave group names (`{ road }`: an index, or 'each' round the roads in turn) — core.js roadOfB, the one read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { coverage, layLevel, newGame, posOnPath, roadsOf, sim, spawnAt, step } from '../scripts/games/shoulu/core.js';

const A = [[100, -30], [100, 400], [300, 400], [300, 700]];
const B = [[520, -30], [520, 400], [300, 400], [300, 700]];
const two = (waves) => ({ id: 't', roads: [A, { pts: B, look: 'cliff' }], furnace: [300, 730], spots: [[200, 330], [400, 330]], hero: [300, 560], money: 200, waves });

test('a row with one `road` lays one road; `roads` lays each, a road\'s look carried', () => {
  const one = layLevel({ ...two([]), roads: undefined, road: A });
  assert.equal(one.roads.length, 1);
  assert.equal(one.road, one.roads[0]);
  const L = layLevel(two([]));
  assert.equal(L.roads.length, 2);
  assert.equal(L.road, L.roads[0], 'the first is the level\'s `road` (its label, its mouth)');
  assert.equal(L.roads[1].look, 'cliff');
  assert.deepEqual(roadsOf(two([])).map((r) => r.points), [A, B]);
});

test('a wave group names its road; \'each\' deals its beasts round the roads; a beast keeps its road to the furnace', () => {
  const g = newGame(two([[['yezhu', 4, 0.5, 0, { road: 'each' }], ['lang', 2, 0.5, 0, { road: 1 }], ['zheng', 1, 0.5, 0]]]), { seed: 'r', headless: true });
  g.nextTimer = 0;
  for (let t = 0; t < 3; t += 1 / 30) step(g, 1 / 30);
  const by = (type) => g.beasts.filter((b) => b.type === type).map((b) => b.ri);
  assert.deepEqual(by('yezhu').sort(), [0, 0, 1, 1]);
  assert.deepEqual(by('lang'), [1, 1]);
  assert.deepEqual(by('zheng'), [0], 'no `road`: the first');
  const b = g.beasts.find((x) => x.ri === 1);
  const p = posOnPath(g.L.roads[1], b.d, b.off);
  assert.ok(Math.hypot(p.x - b.x, p.y - b.y) < 0.01, 'it stands on its own road');
  assert.equal(b.len, g.L.roads[1].len);
});

test('a beast put on a road (spawnAt) stands there; coverage counts every road', () => {
  const g = newGame(two([[['yezhu', 1, 1, 0]]]), { seed: 'r', headless: true });
  const b = spawnAt(g, 'yezhu', 100, 1);
  const p = posOnPath(g.L.roads[1], 100);
  assert.ok(Math.hypot(p.x - b.x, p.y - b.y) < 0.01);
  const L = layLevel(two([])), L1 = layLevel({ ...two([]), roads: [A] });
  assert.ok(coverage(L, 400, 330, 160) > coverage(L1, 400, 330, 160), 'the second road is seen too');
});

test('a two-road board plays to its end: idle loses, the human hand wins', () => {
  const row = { ...two([[['yezhu', 10, 0.8, 0, { road: 'each' }]], [['yezhu', 14, 0.6, 0, { road: 'each' }]], [['yezhu', 18, 0.5, 0, { road: 'each' }]]]), hero: [300, 690] };
  assert.equal(sim(row, 'none', { seed: 'r0' }).result, 'lose');
  assert.equal(sim({ ...row, money: 400 }, 'human', { seed: 'r0' }).result, 'win');
});
