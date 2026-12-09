// A small game's 灵石 (Hanli 2026-10-16, then 2026-12-09: 「没有重玩的限制了, 删掉吧」; design.md § Pay): a story board's win
// pays its play pay — its kind's minutes of income (balance.json `play_pay.wealth`) × its ★, priced where he stands — the
// same every time it is won; its task's own grant on top, the story's, once. No rank, no first-clear extra. Before 入门
// nothing at all. (`boards`, the ranks, are 兽潮's alone now: tests/shouchao.test.mjs.)
import test from 'node:test';
import fs from 'node:fs';
import { derive, inputsOf } from '../tools/master.mjs';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { task, win } from '../scripts/rules.mjs';
import { crawlRules } from './crawl.mjs';
import { playGrant, playedRow, stonesAt } from '../scripts/rules/playpay.mjs';
import { taskOf } from '../scripts/rules/errands.mjs';

const content = loadContent();
const PP = content.balance.play_pay;
const crawl = crawlRules(content, { boards: 'skip' });
const ctx = (now) => ({ now, quests: [] });
function at(key) {
  const got = crawl.states.get(key);
  assert.ok(got, `the crawl reached ${key}`);
  // At the bottom of his layer: since 2026-10-31 he comes to 千叶 at 四层圆满 (古五's 石室), where a board's 修为 past the mark
  // turns to 灵石 (convert) — this counts the board's own 灵石 only.
  return { s: { ...got.s, progress: 0, skipped: [], stamina: 100, stamina_at: got.now.toISOString() }, now: got.now };
}
function clear(s, now, id, grade, stars) {
  const won = win(s, content, ctx(now), { id, grade, stars });
  assert.equal(won.result.ok, true, JSON.stringify(won.result));
  const done = task(won.state, content, ctx(now), { action: 'done', id });
  assert.equal(done.result.ok, true, JSON.stringify(done.result));
  return done;
}
// 掐诀 at 千叶 (h08): its grant pays 修为 only, so every 灵石 is the board's.
const ID = 'qianye-qiajue';
/* Its kind's 灵石 by ★ where he stands (rules/playpay.mjs playGrant). */
const stonesFor = (s, stars) => Math.round(stonesAt(content, s, PP.wealth[playedRow(content, ID, taskOf(content, ID)).mechanic] ?? PP.wealth.default) * (stars == null ? 1 : PP.stars[String(stars)]));

test('no rank, no first clear: the story board\'s win pays its kind\'s play 灵石 by ★, as playGrant prices it', () => {
  const { s, now } = at('00-waimen/wm-qianye');
  for (const stars of [1, 3]) {
    const done = clear(s, now, ID, 'loose', stars), want = stonesFor(s, stars);
    assert.ok(want > 0, 'a 投掷 board pays 灵石');
    assert.equal(done.state.wealth - s.wealth, want);
    assert.equal(done.result.paid.wealth, want, 'the win line shows it');
    assert.equal(done.result.paid.board, undefined, 'no rank');
    assert.equal(done.state.boards_paid, s.boards_paid, 'no first-clear record');
    assert.equal(done.result.paid.wealth, playGrant(content, s, ID, taskOf(content, ID), now, stars).wealth);
  }
});

test('earn halves a board grant without changing a shop price', () => {
  const { s, now } = at('00-waimen/wm-qianye');
  const original = content.balance.economy.earn;
  const read = f => JSON.parse(fs.readFileSync(new URL(`../worlds/jiuding/${f}`, import.meta.url), 'utf8'));
  const raw = read('balance.json'), inputs = inputsOf(read);
  raw.master.economy.earn = 1;
  const prices = derive(raw, inputs).prices;
  raw.master.economy.earn = 0.5;
  assert.deepEqual(derive(raw, inputs).prices, prices);
  try {
    content.balance.economy.earn = 1;
    const full = clear(s, now, ID, 'loose', 3).result.paid.wealth;
    content.balance.economy.earn = 0.5;
    const half = clear(s, now, ID, 'loose', 3).result.paid.wealth;
    assert.equal(half, Math.max(1, Math.round(full * 0.5)));
  } finally { content.balance.economy.earn = original; }
});

test('a replay pays as the first win (Hanli 2026-12-09): the board stood again and won pays its play pay again', () => {
  const { s, now } = at('00-waimen/wm-qianye');
  const first = clear(s, now, ID, 'tight', 3);
  const again = { ...first.state, tasks: { ...first.state.tasks, [ID]: { ...first.state.tasks[ID], status: 'offered', replay: true } } };
  const done = clear(again, now, ID, 'tight', 3);
  assert.equal(done.state.wealth - first.state.wealth, first.state.wealth - s.wealth, 'the same 灵石 the second time');
});

test('before 入门 nothing is paid (喂饼 at the cave)', () => {
  const at0 = at('00-prologue/00-cave'), now = at0.now;
  const s = clear(at0.s, now, 'cave-fire', undefined, 3).state; // 守火, the cave's first board (2026-10-21): it pays nothing either
  assert.equal(s.wealth ?? 0, at0.s.wealth ?? 0);
  const done = clear(s, now, 'bread-share', 'half', 3);
  assert.equal(done.state.wealth ?? 0, s.wealth ?? 0);
  assert.equal(done.state.progress ?? 0, s.progress ?? 0);
});
