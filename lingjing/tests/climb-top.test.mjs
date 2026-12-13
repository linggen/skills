// Past the top of a climbing board (rules/climb.mjs `climb_top`; the coordinator for Hanli, 10-27: levels never repeat):
// once every rung is won, a task that declares top layouts deals one a day, by the day and the save's seed, walked round so
// none comes two days running; a task without them deals its last rung again, as before. 柴房's 赶黄鼠狼 declares five.
import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { climbLv, climbWon, dealtOf, topLv } from '../scripts/rules/climb.mjs';
import { loadContent } from '../scripts/content.mjs';
import { look } from '../scripts/rules.mjs';
import { placeOf } from '../scripts/rules/world.mjs';
import { bundleLevel } from '../tools/series-grade.mjs';

process.env.LINGJING_STAMINA_LIMIT ??= '1';
// The plate's own deal and the boards standing at the 观's places, as a world without 观里的事 has them: since 2026-11-10 a
// plate a happening stands on deals through its happenings (rules/happenings.mjs, tests/happenings.test.mjs) — the
// mechanism held here is the one every plate without happenings still runs.
const content = { ...loadContent(), happenings: null };
const day = (n, h = 10) => new Date(2026, 9, 27 + n, h);
const T = { id: 'demo', game: 'demo-game', climb: ['r1', 'r2', 'r3'], climb_top: ['t1', 't2', 't3', 't4'] };

test('the rungs first, in order; a loss deals the same rung; then one top layout a day', () => {
  const s = { seed: 'a', climb: {} };
  assert.equal(climbLv(s, T, day(0)), 'r1');
  climbWon(s, T); assert.equal(climbLv(s, T, day(0)), 'r2');
  climbWon(s, T); climbWon(s, T);
  assert.equal(s.climb['demo-game'], 3, 'every rung won');
  assert.ok(T.climb_top.includes(climbLv(s, T, day(0))));
  climbWon(s, T);
  assert.equal(s.climb['demo-game'], 3, 'a top won moves nothing');
  assert.equal(dealtOf(s, T, day(0)).lv, topLv(s, T, day(0)));
});

test('the top: never the same layout two days running, every one in turn, the same all day, another save another order', () => {
  for (const seed of ['a', 'b', 'c']) {
    const s = { seed, climb: { 'demo-game': 3 } }, seen = new Set();
    let prev = null;
    for (let n = 0; n < 40; n += 1) {
      const lv = climbLv(s, T, day(n));
      assert.notEqual(lv, prev, `${seed} day ${n}`);
      assert.equal(lv, climbLv(s, T, day(n, 23)), 'the same all day');
      seen.add(lv); prev = lv;
    }
    assert.equal(seen.size, 4, `${seed}: every top layout comes round`);
  }
  const week = (seed) => Array.from({ length: 4 }, (_, n) => climbLv({ seed, climb: { 'demo-game': 3 } }, T, day(n))).join();
  assert.ok(['a', 'b', 'c', 'd'].some((x) => week(x) !== week('a')), 'two saves walk two orders');
});

test('no `climb_top`: the last rung again, as before', () => {
  const t = { ...T, climb_top: undefined };
  assert.equal(climbLv({ seed: 'a', climb: { 'demo-game': 3 } }, t, day(0)), 'r3');
  assert.equal(climbLv({ seed: 'a', climb: { 'demo-game': 9 } }, t, day(5)), 'r3');
});

test('柴房\'s 赶黄鼠狼 is the 砸寨 series (games.json series.zhazhai, 2026-12-06): every level of it built; his window played, Look deals one a day, never twice running', () => {
  const t = content.tasks.tasks.find((x) => x.id === 'chaifang-huangshulang');
  assert.equal(t.climb, undefined, 'no climb of its own');
  assert.equal(t.climb_top, undefined, 'no top of its own');
  const ids = content.games.series.zhazhai.levels.filter((l) => l.lane === 'chaifang').map((l) => l.id);
  assert.equal(new Set(ids).size, 11, 'ten rungs and the top, none twice');
  for (const l of content.games.series.zhazhai.levels) assert.ok(bundleLevel(content.games.series.zhazhai, l), `${l.id} is built`);
  const SAVE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/waimen.json', import.meta.url), 'utf8'));
  const deals = [];
  for (let n = 0; n < 9; n += 1) {
    // Stood up by the 小游戏抽屉's round on it (rules/drawer.mjs, 2026-12-09), unplayed, every day.
    const now = day(n), s = { ...SAVE, place: 'chaifang', tier: 'qi', step: 1, progress: 100, stamina: 100, stamina_at: now.toISOString(), series: { zhazhai: { seen: ids } },
      drawer: { seq: 0, plays: {}, closes: {}, offer: null, round: { rid: 'r0', id: 'board:chaifang-huangshulang', kind: 'board', task: 'chaifang-huangshulang', cost: 3, started: false, opened: now.toISOString() } } };
    const row = look(s, content, { now, quests: [] }).tasks.find((x) => x.id === 'chaifang-huangshulang');
    if (row) deals.push([n, row.deal.lv]);
  }
  assert.equal(deals.length, 9, 'dealt, it stands every day until played');
  const graded = new Map(content.games.series.zhazhai.levels.map((l) => [l.id, l.grade]));
  assert.ok(deals.every(([, lv]) => ['qi-zero', 'qi-xiao'].includes(graded.get(lv))), `练气一层 (小成): his window only — ${JSON.stringify(deals)}`);
  for (let i = 1; i < deals.length; i += 1) assert.notEqual(deals[i][1], deals[i - 1][1], `day ${deals[i][0]}: not the same yard two days running`);
});

test('柴房\'s top (`chaifang-top`, a level of five yards): past every rung, the place deals one yard a day — never the same two days running, every yard in turn', () => {
  const spec = content.games.series.zhazhai, top = spec.levels.find((l) => l.id === 'chaifang-top');
  assert.equal(top.id, 'chaifang-top');
  const SAVE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/waimen.json', import.meta.url), 'utf8'));
  const done = content.levels.levels.filter((r) => r.story?.scene).map((r) => r.story.scene);
  const lvs = [];
  for (let n = 0; n < 12; n += 1) {
    // 筑基中成 with every rung and the top seen: his window holds the top and rung 10, both played — the day's walk deals.
    const now = day(n), s = { ...SAVE, place: 'chaifang', tier: 'foundation', step: 5, progress: 100, stamina: 100, stamina_at: now.toISOString(), done_scenes: [...new Set([...(SAVE.done_scenes ?? []), ...done])],
      series: { zhazhai: { seen: spec.levels.map((l) => l.id) } },
      drawer: { seq: 0, plays: {}, closes: {}, offer: null, round: { rid: 'r0', id: 'board:chaifang-huangshulang', kind: 'board', task: 'chaifang-huangshulang', cost: 3, started: false, opened: now.toISOString() } } };
    const row = look(s, content, { now, quests: [] }).tasks.find((x) => x.id === 'chaifang-huangshulang');
    if (row?.deal?.lv) lvs.push(row.deal.lv);
  }
  const yards = lvs.filter((lv) => top.yards.includes(lv));
  assert.ok(yards.length >= 4, `the top dealt on most days: ${lvs.join()}`);
  for (let i = 1; i < lvs.length; i += 1) assert.notEqual(lvs[i], lvs[i - 1], `day ${i}: not the same yard two days running (${lvs.join()})`);
  assert.ok(new Set(yards).size >= 3, `the yards come round: ${yards.join()}`);
});

test('the 讲堂早课 deals the 讲堂\'s 草人 lane, the 柴房 its weasels (Hanli 2026-12-13): stones before 古六, a spell rung of his realm after', async () => {
  const { levelFor, seriesDeal } = await import('../scripts/rules/series.mjs');
  const { phaseAt, phaseScale } = await import('../scripts/state.mjs');
  const spec = content.games.series.zhazhai, lane = id => spec.levels.find(l => l.id === id)?.lane;
  const SAVE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/waimen.json', import.meta.url), 'utf8'));
  const jiangtang = content.tasks.tasks.find(t => t.id === 'jiangtang-shifa'), chaifang = content.tasks.tasks.find(t => t.id === 'chaifang-huangshulang');
  const now = day(0), before = { ...SAVE, tier: 'qi', step: 1, done_scenes: (SAVE.done_scenes ?? []).filter(x => x !== 'wm-qianye'), series: {} };
  assert.equal(seriesDeal(content, before, jiangtang, now).lv, 'caoren-1', 'before 古六: stones at the dummy');
  assert.equal(lane(seriesDeal(content, before, chaifang, now).lv), 'chaifang');
  // 练气中成, every scene of the book through 古六's 讲堂 behind him: a spell rung, never a weasel yard.
  const done = content.levels.levels.filter(r => r.story?.scene).map(r => r.story.scene);
  const P = phaseScale(content).findIndex(p => p.id === 'qi-zhong'), step = content.ladder.tiers.find(t => t.id === 'qi').thresholds.findIndex((_, st) => phaseAt(content, 'qi', st) === P);
  const mid = { ...SAVE, tier: 'qi', step, done_scenes: [...new Set([...(SAVE.done_scenes ?? []), ...done])], series: {} };
  const lv = levelFor(content, mid, 'zhazhai', { place: jiangtang.id, now, lane: jiangtang.id });
  assert.equal(lane(lv.id), 'jiangtang');
  assert.ok(lv.ammo.length >= 1, `a spell rung: ${lv.id}`);
});

test('every 砸寨 level played, at 筑基中成: the 讲堂 walks its own three halls and the 柴房 its own five yards, day by day — one lane never deals the other\'s', async () => {
  const { seriesDeal } = await import('../scripts/rules/series.mjs');
  const spec = content.games.series.zhazhai, top = id => spec.levels.find(l => l.id === id);
  const SAVE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/waimen.json', import.meta.url), 'utf8'));
  const done = content.levels.levels.filter(r => r.story?.scene).map(r => r.story.scene);
  const s = { ...SAVE, tier: 'foundation', step: 5, done_scenes: [...new Set([...(SAVE.done_scenes ?? []), ...done])], series: { zhazhai: { seen: spec.levels.map(l => l.id) } } };
  for (const [task, own, other] of [['jiangtang-shifa', 'caoren-top', 'chaifang'], ['chaifang-huangshulang', 'chaifang-top', 'caoren']]) {
    const t = content.tasks.tasks.find(x => x.id === task), lvs = [];
    for (let n = 0; n < 12; n += 1) lvs.push(seriesDeal(content, s, t, day(n)).lv);
    assert.ok(lvs.every(lv => lv && !lv.startsWith(other)), `${task}: its own lane only (${lvs.join()})`);
    const yards = lvs.filter(lv => top(own).yards.includes(lv));
    assert.ok(yards.length >= 4, `${task}: its top dealt on most days (${lvs.join()})`);
    assert.ok(new Set(yards).size >= Math.min(3, top(own).yards.length), `${task}: its halls come round (${yards.join()})`);
    for (let i = 1; i < lvs.length; i += 1) assert.notEqual(lvs[i], lvs[i - 1], `${task} day ${i}: not the same two days running (${lvs.join()})`);
  }
});
