// 象棋残局 deals by how far he has come (Hanli 2026-12-01, shown the one-move 白脸将 at 筑基 · 小成 with the first volume
// done: 「好像重复的, 没有新意, 残局可以越来越复杂」). rules/canju.mjs is the one place that decides: the depth of the rung he
// has reached (tasks/world.json `xiangqi`.deal.depths), then the puzzle of that depth he has solved least — none repeats
// while another of its depth is left — picked by the save, the day and the task, so every device deals the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, move, VERBS } from '../scripts/rules.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { plateDealt, plateKey } from '../scripts/rules/rotation.mjs';
import { placeOf } from '../scripts/rules/world.mjs';
import { canjuDeal, canjuDepth, canjuWon } from '../scripts/rules/canju.mjs';
import { newGame } from '../scripts/games/xiangqi.js';
import { PUZZLES } from '../scripts/games/xiangqi-puzzles.js';

const content = loadContent();
const NOW = new Date('2026-10-27T09:00:00-03:00');
const DAILY = content.tasks.tasks.find((t) => t.id === 'xiangqi');
const byId = Object.fromEntries(Object.values(PUZZLES).flat().map((p) => [p.id, p]));
const save = (tier, step, extra = {}) => ({ ...newState(content, 'zh', NOW), tier, step, ...extra });
const depthOf = (s, now = NOW) => byId[canjuDeal(content, s, DAILY, now).puzzle].n;
const day = (k) => new Date(NOW.getTime() + k * 86400_000);

test('the depth follows the player: 练气 mates in one then two, 筑基 two then three, deeper later', () => {
  assert.equal(depthOf(save('qi', 0)), 1, 'a new save: a mate in one');
  assert.equal(depthOf(save('qi', 4)), 1);
  assert.equal(depthOf(save('qi', 5)), 2, '练气 五层: then two');
  assert.equal(depthOf(save('foundation', 0)), 2, '筑基 一层: two, never the one-move mate he met again');
  assert.equal(depthOf(save('foundation', 1)), 3, '筑基 二层: three');
  assert.equal(depthOf(save('foundation', 2)), 3, '筑基 三层 · 小成: three');
  assert.equal(depthOf(save('foundation', 6)), 4, '筑基 大成: four');
  assert.equal(depthOf(save('core', 0)), 4);
  assert.equal(depthOf(save('core', 3)), 5, 'a late save: the deepest the pool has');
  assert.equal(depthOf(save('nascent', 8)), 5);
});

test('卷一\'s whole range is covered: the highest 层 the story lets him reach (ladder.json caps) deals threes, not twos for ever', () => {
  const top = content.ladder.caps.hui.h10, tiers = content.ladder.tiers.map((t) => t.id);
  assert.equal(top.tier, 'foundation');
  const step = top.layer - 1; // a realm that does not count from 零层: 一层 is step 0
  assert.equal(depthOf(save(top.tier, step)), 3, `筑基${top.layer}层 is where 卷一 ends`);
  const reach = [];
  for (let i = 0; i <= tiers.indexOf('foundation'); i += 1) for (let st = 0; st < content.ladder.tiers[i].steps.zh.length; st += 1) {
    if (i === tiers.indexOf('foundation') && st > step) break;
    reach.push(depthOf(save(tiers[i], st)));
  }
  assert.deepEqual([...new Set(reach)], [1, 2, 3], 'from his first day to the end of 卷一 he is dealt one, then two, then three');
});

test('the rungs only climb, and every depth they name is one the pool holds', () => {
  const rungs = DAILY.deal.depths, tiers = content.ladder.tiers.map((t) => t.id);
  let last = [-1, -1], depth = 0;
  for (const r of rungs) {
    const at = [tiers.indexOf(r.from.tier), r.from.step];
    assert.ok(at[0] >= 0, `${r.from.tier} is a realm`);
    assert.ok(at[0] > last[0] || (at[0] === last[0] && at[1] > last[1]), 'rungs ascend by realm and 层');
    assert.ok(r.depth >= depth, 'depth never falls'); depth = r.depth;
    assert.ok(PUZZLES[r.depth]?.length, `the pool has mates in ${r.depth}`);
    last = at;
  }
  assert.equal(canjuDepth(content, save('qi', 0), rungs), rungs[0].depth);
});

test('a task without depths deals nothing here: the 秘境 room and a story board keep their own', () => {
  const mijing = content.tasks.tasks.find((t) => t.id === 'mijing-zhen-xiangqi');
  assert.deepEqual(canjuDeal(content, save('foundation', 0), mijing, NOW), {});
  // A story board names its puzzle outright and newGame keeps it over the level and the seed.
  assert.equal(newGame('x', 1, { puzzle: 'chema' }).puzzle, 'chema');
});

test('no repeat while there is something new, and solving a whole depth opens the next: two, three, four, five, then five again', () => {
  let s = save('foundation', 0);
  const deepest = Math.max(...Object.keys(PUZZLES).map(Number)), seen = [];
  const total = [2, 3, 4, 5].filter((n) => n <= deepest).reduce((sum, n) => sum + PUZZLES[n].length, 0);
  for (let k = 0; k < total + PUZZLES[deepest].length; k += 1) {
    const id = canjuDeal(content, s, DAILY, day(k)).puzzle;
    seen.push(id);
    const won = structuredClone(s);
    canjuWon(won, s, content, DAILY, { puzzle: id }, day(k));
    s = won;
  }
  const first = seen.slice(0, total);
  assert.equal(new Set(first).size, total, 'no puzzle twice while a new one is left, across the depths');
  assert.deepEqual(first.map((id) => byId[id].n), [2, 3, 4, 5].filter((n) => n <= deepest).flatMap((n) => PUZZLES[n].map(() => n)), 'each depth whole before the next one up');
  const again = seen.slice(total);
  assert.ok(again.every((id) => byId[id].n === deepest), 'at the deepest the least won come round again');
  assert.equal(new Set(again).size, PUZZLES[deepest].length, 'once each in the second cycle');
});

test('an unsolved puzzle is dealt again (a loss changes nothing) and a puzzle added later is dealt first', () => {
  const s = save('foundation', 0, { puzzles_won: { xiangqi: Object.fromEntries(PUZZLES[2].slice(1).map((p) => [p.id, 1])) } });
  for (let k = 0; k < 5; k += 1) assert.equal(canjuDeal(content, s, DAILY, day(k)).puzzle, PUZZLES[2][0].id, 'the only one he has not solved');
});

test('deterministic from the save and the day; saves differ from each other', () => {
  const s = save('foundation', 0);
  const a = canjuDeal(content, structuredClone(s), DAILY, NOW), b = canjuDeal(content, JSON.parse(JSON.stringify(s)), DAILY, new Date(NOW.getTime() + 3600_000));
  assert.deepEqual(a, b, 'the same save, the same day, any hour: the same board');
  const firsts = new Set(Array.from({ length: 30 }, (_, k) => canjuDeal(content, { ...s, seed: `save-${k}` }, DAILY, NOW).puzzle));
  assert.ok(firsts.size > 3, 'different saves are dealt different boards');
  const days = new Set(Array.from({ length: 30 }, (_, k) => canjuDeal(content, s, DAILY, day(k)).puzzle));
  assert.ok(days.size > 3, 'and one save, different days');
});

// The whole way: the board at 执事堂 as a save is dealt it (the rules' Look), won as the page wins it (`win` with the
// puzzle it dealt), dealt again — another puzzle. Set up as tests/kept-taken-played.test.mjs does.
const world = { ...content, happenings: null };
const ctx = { now: NOW };
const run = (s, verb, args) => VERBS[verb](s, world, ctx, args);
function atZhishi(tier, step) {
  let s = playTo(world, newState(world, 'zh', NOW), 'wm-chaifang', { now: NOW, policy: 'skip' }).state;
  s = { ...s, tier: 'qi', step: 1, progress: 100, stamina: 150, stamina_at: NOW.toISOString() };
  const plate = plateKey(placeOf(world, 'cangjing'));
  for (let k = 0; k < 40; k += 1) {
    const d = plateDealt(world, s, plate, NOW);
    if (d.game === 'xiangqi' && d.at === 'zhishi') break;
    const m = move(s, world, ctx, { place: d.at });
    assert.equal(m.result.ok, true, JSON.stringify(m.result));
    s = { ...m.state, stamina: 150 };
    s = run(s, 'task', { action: 'leave', id: d.game }).state ?? s;
  }
  const m = move(s, world, ctx, { place: 'zhishi' });
  assert.equal(m.result.ok, true, JSON.stringify(m.result));
  return { ...m.state, tier, step, stamina: 150 }; // …then he stands where the test says
}
const dealtBy = (s) => look(s, world, ctx).tasks.find((t) => t.id === 'xiangqi');

test('the whole way: Look deals the rules\' puzzle of his depth, the win counts it, the next deal is another', () => {
  const s = atZhishi('foundation', 0);
  const t = dealtBy(s);
  assert.ok(t, 'the endgame stands at 执事堂');
  assert.equal(t.deal.puzzle, canjuDeal(world, s, DAILY, NOW).puzzle, 'Look hands the rules\' pick to the page');
  const g = newGame('any-seed', t.level, t.deal);
  assert.equal(g.puzzle, t.deal.puzzle, 'newGame deals exactly it, over the seed and the level');
  assert.equal(g.n, 2, '筑基 一层: a mate in two');
  const w = run(s, 'win', { id: 'xiangqi', stars: 3, puzzle: t.deal.puzzle });
  assert.equal(w.result.ok, true, JSON.stringify(w.result));
  assert.deepEqual(w.state.puzzles_won, { xiangqi: { [t.deal.puzzle]: 1 } });
  const again = canjuDeal(world, w.state, DAILY, NOW).puzzle;
  assert.notEqual(again, t.deal.puzzle, 'the one he solved is not dealt again while others of its depth are left');
  assert.equal(byId[again].n, 2);
});

test('a win whose page named no puzzle counts the one the rules dealt', () => {
  const s = atZhishi('foundation', 0), dealt = dealtBy(s).deal.puzzle;
  const w = run(s, 'win', { id: 'xiangqi', stars: 3 });
  assert.equal(w.result.ok, true, JSON.stringify(w.result));
  assert.deepEqual(w.state.puzzles_won, { xiangqi: { [dealt]: 1 } });
});
