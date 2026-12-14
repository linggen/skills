// A board put away (✕) (Hanli, 2026-10-15 and 11-03 — rules/skips.mjs):
//   1. (11-03, replacing 10-15's stuck gate) 「不需要卡住, 直接就给这个关闭按钮」 — ✕ from the first moment;
//   2. 「跳过没有奖励」 — a skip pays nothing (no grant, grade, mark); the story moves on as after a win;
//   3. ✕ puts it away for good (留 and 收着的棋局 gone 2026-12-09: 「"留"按钮可以删掉」);
//   4. 「对游戏进展要确保没有影响」 — every 卷一 scene and exit is reached skipping every board
//      (tests/playtest.test.mjs), a grade-gated way on opens for a skipped board, 修为 keeps the
//      book's pace (tests/balance.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { look, resolve, task, win, pageOnly } from '../scripts/rules.mjs';
import { dayKey, fitWorld } from '../scripts/state.mjs';
import { stageCards, stageSlots, CARD_KINDS } from '../scripts/stage.mjs';
import { crawlRules } from './crawl.mjs';
import { sceneBoards } from '../scripts/rules/skips.mjs';
import { sceneOf } from '../scripts/rules/world.mjs';

const content = loadContent();
const DAY = 864e5;
const crawl = crawlRules(content, { boards: 'skip' });
/* A save standing at a scene, as the crawl first reached it — the day's 体力 full, nothing left before. */
function at(key) {
  const got = crawl.states.get(key);
  assert.ok(got, `the crawl reached ${key}`);
  return { s: { ...got.s, skipped: [], stamina: 100, stamina_at: got.now.toISOString() }, now: got.now };
}
const ctxAt = (now) => ({ now, quests: [] });
function must(fn, s, now, args) {
  const out = fn(s, content, ctxAt(now), args);
  assert.equal(out.result.ok, true, `${JSON.stringify(args)}: ${JSON.stringify(out.result)}`);
  return out.state ?? s;
}
const later = (now, days = 1) => new Date(now.getTime() + days * DAY);

test('a skip pays nothing: no 修为, no 灵石, no grade, no mark — and the way on opens as after a win', () => {
  const { s: arrived, now } = at('00-waimen/wm-zhoutian');
  // At 一层 (零层 takes no 修为), so the board's grant would land. Won, it pays (the control): 小周天's 三关.
  const s = { ...arrived, step: 1 };
  const won = must(task, must(win, s, now, { id: 'zhoutian-sanguan' }), now, { action: 'done', id: 'zhoutian-sanguan' });
  assert.ok(won.progress > s.progress || won.step > s.step, 'a win pays 修为');
  const left = must(task, s, now, { action: 'skip', id: 'zhoutian-sanguan' });
  assert.deepEqual([left.progress, left.step, left.wealth, left.tier], [s.progress, s.step, s.wealth, s.tier], 'a skip pays nothing');
  assert.deepEqual(left.bag, s.bag, 'no item');
  assert.equal(left.tasks['zhoutian-sanguan'].status, 'done');
  assert.equal(left.tasks['zhoutian-sanguan'].skipped, true, 'recorded as left, not paid');
  assert.equal(left.wins?.['zhoutian-sanguan'], undefined);
  assert.deepEqual(left.skipped ?? [], [], 'put away for good: never offered again by itself (Hanli 11-03)');
  assert.equal(look({ ...left, tell_owed: [] }, content, ctxAt(later(now, 3))).replay, undefined);
  const brief = look(left, content, ctxAt(now)).tasks.find((t) => t.id === 'zhoutian-sanguan');
  assert.deepEqual([brief.paid, brief.skipped], [false, true], 'Look: left, not paid');
  // The story goes on exactly as after the win.
  const on = resolve(left, content, ctxAt(now), { exit: 'breathe' });
  assert.equal(on.result.ok, true, JSON.stringify(on.result));
  assert.equal(on.state.scene, 'wm-qingshi');
  // Left once is left: not again, not counted as a win after.
  assert.equal(task(left, content, ctxAt(now), { action: 'skip', id: 'zhoutian-sanguan' }).result.refused, 'already-done');
  assert.equal(task(left, content, ctxAt(now), { action: 'done', id: 'zhoutian-sanguan' }).result.ok, false, 'a skip is never paid after');
});

test('a graded board left writes no grade or mark, owes the rest of the passage, and both grade-gated ways open (wm-qianye, 00-cave 喂饼)', () => {
  // Played in `show` order. No scene stands two boards since 2026-10-20 (09-jiuge's 随叶 told in the 调息 cut, wm-zhaojing's
  // 饭桶 told the same day), so the order is checked on 09-jiuge given a board before 禹步.
  // 09-jiuge stands two boards again since 2026-10-26 (瞿老 on 巽 before 禹步): 禹步 waits on the chat.
  const j = at('00-zhuji/09-jiuge');
  assert.equal(task(j.s, content, ctxAt(j.now), { action: 'skip', id: 'jiuge-yubu' }).result.refused, 'board-waits');
  const said = { ...j.s, tasks: { ...j.s.tasks, 'jiuge-xunsi': { status: 'done' } } };
  assert.notEqual(task(said, content, ctxAt(j.now), { action: 'skip', id: 'jiuge-yubu' }).result.refused, 'board-waits', '禹步 after the chat waits on nothing');
  const h = at('00-waimen/wm-qianye');
  const first = must(task, h.s, h.now, { action: 'skip', id: 'qianye-qiajue' });
  assert.ok((first.tell_owed ?? []).includes('after/wm-qianye'), 'the passage after the first board is owed, as after a win');
  assert.ok(!(first.marks ?? []).some((m) => m.startsWith('qiajue-')), 'no mark');
  const { s, now } = at('00-prologue/00-cave');
  // 守火 is 00-cave's first board since 2026-10-21; 喂饼 its second, after the rest of the passage
  const one = must(task, s, now, { action: 'skip', id: 'cave-fire' });
  assert.ok((one.tell_owed ?? []).includes('after/00-cave'), 'left, 守火 owes the bread passage as a win would');
  const two = must(task, one, now, { action: 'skip', id: 'bread-share' });
  assert.equal(two.grades?.['bread-share'], undefined);
  assert.ok(!(two.marks ?? []).some((m) => m.startsWith('bread-')), 'no mark');
  // 分它一半 (most|half) and 自己吃 (none|little) both wait on a grade: left, both are his to choose.
  for (const exit of ['share', 'keep']) assert.equal(resolve(two, content, ctxAt(now), { exit }).result.ok, true, exit);
  // Won with a grade, only that grade's way opens (the gate still stands for a played board).
  const played = must(task, must(win, one, now, { id: 'bread-share', grade: 'none' }), now, { action: 'done', id: 'bread-share' });
  assert.equal(resolve(played, content, ctxAt(now), { exit: 'share' }).result.ok, false);
  assert.equal(resolve(played, content, ctxAt(now), { exit: 'keep' }).result.ok, true);
});

const sceneBoardsHere = (s) => { const sc = sceneOf(content, s); return [...new Set([...sceneBoards(sc), ...(sc?.exits ?? []).map((e) => e.needs?.task).filter(Boolean)])].filter((id) => s.tasks?.[id]?.status !== 'done'); };
test('✕ opens every way a skip opens, at every story board of 卷一 (crawl: every board left); 留 is gone', () => {
  let n = 0;
  for (const [key, { s, now }] of crawl.states) {
    for (const id of sceneBoardsHere(s)) {
      const skip = task(s, content, ctxAt(now), { action: 'skip', id });
      if (!skip.result.ok) continue;
      assert.equal(task(s, content, ctxAt(now), { action: 'keep', id }).result.refused, 'unknown-action', `${key} ${id}: no 留`);
      n += 1;
    }
  }
  assert.ok(n >= 20, `${n} boards`);
});

test('a board not on the stage cannot be left; Ling never leaves or offers one (page-only)', () => {
  const { s, now } = at('00-zhuji/j07-dark');
  assert.equal(task(s, content, ctxAt(now), { action: 'skip', id: 'bread-share' }).result.refused, 'not-here');
  assert.equal(pageOnly('task', { action: 'skip' }), true);
  for (const action of ['keep', 'kept-play', 'kept-drop']) assert.equal(task(s, content, ctxAt(now), { action, id: 'bread-share' }).result.refused, 'unknown-action', `${action}: 留 is gone`);
  for (const action of ['replay', 'later']) assert.equal(task(s, content, ctxAt(now), { action, id: 'bread-share' }).result.refused, 'unknown-action', `${action}: the old replay is gone`);
  assert.equal(pageOnly('tale', { action: 'skip' }), false, '今日传闻 is gone');
  assert.equal(pageOnly('task', { action: 'done' }), false);
});

test('one rule for every board: no game draws a skip of its own; the page lays ✕, ungated', async () => {
  const dir = new URL('../scripts/games/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js') && x !== 'ink.js' && x !== 'seeded.js')) {
    const mod = await import(new URL(f, dir));
    if (!mod.newGame || !mod.html) continue;
    const s = mod.newGame('s', 1);
    for (const lang of ['zh', 'en']) assert.doesNotMatch(mod.html(s, lang), /data-g="skip"/, `${f}: no skip from the start`);
  }
  const cards = fs.readFileSync(new URL('../scripts/cards.js', import.meta.url), 'utf8');
  // No stuck wait (Hanli 11-03: 「不需要卡住, 直接就给这个关闭按钮」): the bar's way out stands whenever the board is in play.
  const board = cards.slice(cards.indexOf('function board(card, ctx)'), cards.indexOf('/// What an item does'));
  assert.match(board, /const out = !today && !made && !shut && !g\?\.state\?\.won && !g\?\.sent \? closeOut\(ctx\.lang, `data-board-close=/);
  assert.doesNotMatch(board, /stuckNow|skipBoard\(g, id, ctx, \{ icon/, 'no gate, no stuck slot in the bar');
  const page = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  assert.match(page, /write\('task', \{ action: 'skip', id \}\)|write\('task', \{ action, id \}\)/, 'a skip is the rules\' skip, never a win');
  assert.doesNotMatch(page.slice(page.indexOf('function skipGame'), page.indexOf('async function onSkip')), /won: true|onWin/, 'never sent as a win');
});

// Live 2026-10-15: 「算了，往下走」 stood on under the won 最后一罚 — the slot was only filled, never emptied.
test('#focus moves to what must be seen, never the page (live 390, 2026-10-19)', () => {
  const src = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  const fn = src.slice(src.indexOf('function bringIntoFocus('), src.indexOf('function bringIntoFocus(') + 500);
  assert.match(fn, /const box = \$\('focus'\);/);
  assert.match(fn, /box\.scrollBy\(/);
  assert.doesNotMatch(fn, /scrollIntoView/, 'scrollIntoView would move the hidden .view too');
});

test('a game won on the story page brings its 所得 into sight: #focus moves up or down to it, never the page (2026-10-21)', () => {
  const src = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  assert.match(src, /else await report\(`\[scene\] won \$\{taskId\}`\);[\s\S]{0,400}?if \(!story\) leaveWonBoard\(taskId\);\s*await refresh\(\);\s*bringWonIntoFocus\(\);/);
  const fn = src.slice(src.indexOf('function bringIntoFocus('), src.indexOf('function bringIntoFocus(') + 500);
  assert.match(fn, /up = r\.top - 12 - f\.top/, 'above the view, it moves up');
  const won = src.slice(src.indexOf('function bringWonIntoFocus('), src.indexOf('function bringWonIntoFocus(') + 300);
  assert.match(won, /#focus \.toasts \.spoils/);
});

test('a 前情 stays in the box: only 银月\'s lines are copied into the chat, never Ling\'s recap line by line (2026-10-21)', () => {
  const src = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  const fn = src.slice(src.indexOf('function companionBeat('), src.indexOf('function quietCopy('));
  assert.match(fn, /if \(who\(b\) !== 'yy'\) continue;/);
  assert.doesNotMatch(fn, /'ling'/);
});
