// 象棋残局 deals by how far he has come (Hanli 2026-12-01, shown the one-move 白脸将 at 筑基 · 小成 with the first volume
// done: 「好像重复的, 没有新意, 残局可以越来越复杂」; 2026-12-06: 「其他游戏也要一个系列统一改. 难度递进」 · 「按境界算吧」). The depth
// is a level of the 残局 series (games.json `series.xiangqi`, rules/series.mjs levelFor — the one decider, by his realm's
// phase); rules/canju.mjs then picks the puzzle of that depth he has solved least — none repeats while another of its depth
// is left — by the save, the day and the task, so every device deals the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { look, move, VERBS } from '../scripts/rules.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { plateDealt, plateKey } from '../scripts/rules/rotation.mjs';
import { placeOf } from '../scripts/rules/world.mjs';
import { canjuDeal, canjuWon } from '../scripts/rules/canju.mjs';
import { newGame } from '../scripts/games/xiangqi.js';
import { PUZZLES } from '../scripts/games/xiangqi-puzzles.js';

const content = loadContent();
const NOW = new Date('2026-10-27T09:00:00-03:00');
const DAILY = content.tasks.tasks.find((t) => t.id === 'xiangqi');
const byId = Object.fromEntries(Object.values(PUZZLES).flat().map((p) => [p.id, p]));
const save = (tier, step, extra = {}) => ({ ...newState(content, 'zh', NOW), tier, step, ...extra });
const depthOf = (s, now = NOW) => byId[canjuDeal(content, s, DAILY, now).puzzle].n;
const day = (k) => new Date(NOW.getTime() + k * 86400_000);
const phase = (tier, step) => phaseScale(content)[phaseAt(content, tier, step)].id;

test('the depth follows his phase through the series: one at 练气零层, two at 小成, three from 中成, four at 筑基小成 (卷一\'s end), five from 筑基中成', () => {
  assert.equal(depthOf(save('qi', 0)), 1, 'a new save: a mate in one');
  assert.equal(phase('qi', 1), 'qi-xiao');
  assert.equal(depthOf(save('qi', 1)), 2, '练气小成: his own phase first — two');
  assert.equal(phase('qi', 5), 'qi-zhong');
  assert.equal(depthOf(save('qi', 5)), 3, '练气中成: three, his own phase first');
  assert.equal(phase('qi', 8), 'qi-da');
  assert.equal(depthOf(save('qi', 8)), 3, '练气大成: three (no depth graded 大成; the window is 中成 and 大成)');
  assert.equal(depthOf(save('foundation', 0)), 4, '筑基小成: four, never the one-move mate he met again');
  assert.equal(depthOf(save('foundation', 4)), 5, '筑基中成: five, his own phase first');
  assert.equal(depthOf(save('foundation', 7)), 5, '筑基大成: five');
});

test('卷一\'s whole range is covered: from his first day to the highest 层 the story lets him reach (ladder.json caps), one, two, three, then four', () => {
  const top = content.ladder.caps.hui.h10, tiers = content.ladder.tiers.map((t) => t.id);
  assert.equal(top.tier, 'foundation');
  const step = top.layer - 1; // a realm that does not count from 零层: 一层 is step 0
  assert.equal(depthOf(save(top.tier, step)), 4, `筑基${top.layer}层 is where 卷一 ends`);
  const reach = [];
  for (let i = 0; i <= tiers.indexOf('foundation'); i += 1) for (let st = 0; st < content.ladder.tiers[i].steps.zh.length; st += 1) {
    if (i === tiers.indexOf('foundation') && st > step) break;
    reach.push(depthOf(save(tiers[i], st)));
  }
  assert.deepEqual([...new Set(reach)], [1, 2, 3, 4]);
  assert.deepEqual(reach, [...reach].sort((a, b) => a - b), 'never shallower than before as he climbs (a fresh save)');
});

test('a board that is not a place\'s deals nothing here: the 秘境 room (the series\' depth, the seed\'s puzzle) and a story board keep their own', () => {
  const mijing = content.tasks.tasks.find((t) => t.id === 'mijing-zhen-xiangqi');
  assert.deepEqual(canjuDeal(content, save('foundation', 0), mijing, NOW), {});
  // A story board names its puzzle outright and newGame keeps it over the depth and the seed.
  assert.equal(newGame('x', 1, { puzzle: 'chema' }).puzzle, 'chema');
  // A room's (or a 传闻 step's) depth: the seed picks one of that depth.
  assert.equal(newGame('x', 1, { depth: 3 }).n, 3);
});

test('no repeat while there is something new at his depth; all of it won, the least won come round again', () => {
  let s = save('qi', 2);
  const list = PUZZLES[2], seen = [];
  for (let k = 0; k < list.length * 2; k += 1) {
    const id = canjuDeal(content, s, DAILY, day(k)).puzzle;
    seen.push(id);
    const won = structuredClone(s);
    canjuWon(won, s, content, DAILY, { puzzle: id }, day(k));
    s = won;
  }
  assert.ok(seen.every((id) => byId[id].n === 2), '练气小成: mates in two only — never past his phase');
  assert.equal(new Set(seen.slice(0, list.length)).size, list.length, 'no puzzle twice while a new one is left');
  assert.equal(new Set(seen.slice(list.length)).size, list.length, 'once each in the second cycle');
});

test('an unsolved puzzle is dealt again (a loss changes nothing) and a puzzle added later is dealt first', () => {
  const s = save('qi', 2, { puzzles_won: { xiangqi: Object.fromEntries(PUZZLES[2].slice(1).map((p) => [p.id, 1])) } });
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
  // …then he stands where the test says, the 小游戏抽屉's round on the endgame (rules/drawer.mjs: practice is the drawer's).
  const at = { ...m.state, tier, step, stamina: 150, drawer: { seq: 0, plays: {}, closes: {}, round: null, offer: { id: 'board:xiangqi', seq: 0 } } };
  const p = run(at, 'drawer', { action: 'play' });
  assert.equal(p.result.ok, true, JSON.stringify(p.result));
  return p.state;
}
const dealtBy = (s) => look(s, world, ctx).tasks.find((t) => t.id === 'xiangqi');

test('the whole way: Look deals the rules\' puzzle of his depth, the win counts it, the next deal is another', () => {
  const s = atZhishi('foundation', 0);
  const t = dealtBy(s);
  assert.ok(t, 'the endgame stands at 执事堂');
  assert.equal(t.deal.puzzle, canjuDeal(world, s, DAILY, NOW).puzzle, 'Look hands the rules\' pick to the page');
  const g = newGame('any-seed', 1, t.deal);
  assert.equal(g.puzzle, t.deal.puzzle, 'newGame deals exactly it, over the seed and the depth');
  assert.equal(g.n, 4, '筑基 一层 (小成): a mate in four');
  const w = run(s, 'win', { id: 'xiangqi', stars: 3, puzzle: t.deal.puzzle });
  assert.equal(w.result.ok, true, JSON.stringify(w.result));
  assert.deepEqual(w.state.puzzles_won, { xiangqi: { [t.deal.puzzle]: 1 } });
  const again = canjuDeal(world, w.state, DAILY, NOW).puzzle;
  assert.notEqual(again, t.deal.puzzle, 'the one he solved is not dealt again while others of its depth are left');
  assert.equal(byId[again].n, 4);
});

test('a win whose page named no puzzle counts the one the rules dealt', () => {
  const s = atZhishi('foundation', 0), dealt = dealtBy(s).deal.puzzle;
  const w = run(s, 'win', { id: 'xiangqi', stars: 3 });
  assert.equal(w.result.ok, true, JSON.stringify(w.result));
  assert.deepEqual(w.state.puzzles_won, { xiangqi: { [dealt]: 1 } });
});
