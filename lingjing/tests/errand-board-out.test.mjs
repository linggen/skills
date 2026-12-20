// An errand's board, its ways out (Hanli's rule of 2026-11-03: every board has only ✕ and 留 at its top right, the
// per-board 跳过 and the stuck-only 「算了，往下走」 removed, and 「跳过没有奖励」 — a skip never pays stars or a grant).
// 2026-11-04, Hanli at 执事堂's errand board (a wall tag, since gone): 「点留没有用」 · 「点关闭, 结果给奖励了」.
// - ✕ (`skip` or `leave`, and a board's own 跳过 sent as a win) puts an errand's board down: nothing paid, no 体力, the
//   errand still open. The 10-27 跳过 · 酬减半 (errandSkip, `play_pay.skip`) is gone, and its button with it.
// - 留 and 收着 are gone (2026-12-09, the 小游戏抽屉: 「"留"按钮可以删掉」).
// - A loss on it costs its 体力 (`task lost`) as any lost board does; an older save's `board_losses` still loads.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { look, move, task, win } from '../scripts/rules.mjs';
import { WORDS, cardHtml } from '../scripts/cards.js';

const content = loadContent();
const NOW = new Date('2026-10-27T09:00:00-03:00');
const ctx = { now: NOW };
// 九节菖蒲 · 看炉前的印 (褚先生's, at the 讲堂 where he stands; 码柴 at the 柴房 until D-7 retired it, 2026-12-19).
const Q = 'guan-jiujie-4a', BOARD = 'chuanyin-step';
const BEFORE = Object.fromEntries(['guan-jiujie-1', 'guan-jiujie-3'].map((id) => [id, { took: '2026-10-26', have: {}, done_at: '2026-10-26T12:00:00.000Z' }]));

/* 看炉前的印 held, standing at 讲堂 (or `place`), 练气八层 with 体力 to spare. */
function shai(place = 'jiangtang', { held = true } = {}) {
  let s = playTo(content, newState(content, 'zh', NOW), 'wm-chaifang', { now: NOW, policy: 'skip' }).state;
  s = { ...s, tier: 'qi', step: 8, progress: 100, stamina: 100, stamina_at: NOW.toISOString() }; // its layer (练气八层)
  s.quests = { ...s.quests, ...BEFORE, ...(held ? { [Q]: { took: '2026-10-27', have: {} } } : {}) };
  const m = move(s, content, ctx, { place });
  assert.equal(m.result.ok, true, JSON.stringify(m.result));
  return { ...(m.state ?? s), stamina: 100, stamina_at: NOW.toISOString() }; // already there: the move is a look
}
const act = (s, action) => task(s, content, ctx, { action, id: BOARD });
const lost = (s) => { const r = act(s, 'lost'); assert.equal(r.result.ok, true, JSON.stringify(r.result)); return r.state; };
const unpaid = (s, r) => {
  assert.equal(r.result.ok, true, JSON.stringify(r.result));
  assert.equal(r.result.paid ?? null, null);
  assert.equal(r.result.for, undefined, 'never counted for the errand');
  const after = r.state ?? s;
  assert.equal(after.progress, s.progress);
  assert.equal(after.wealth, s.wealth);
  assert.equal(after.stamina, s.stamina);
  assert.equal(after.quests[Q].done_at, undefined, 'the errand stays open');
  assert.equal(after.quests[Q].skipped, undefined);
};

test('the paid skip is gone: the world declares no cut, Look offers no `skip`, before or after a loss', () => {
  assert.equal(content.balance.play_pay.skip, undefined);
  const row = (s) => look(s, content, ctx).tasks.find((t) => t.id === BOARD);
  assert.equal(row(shai()).skip, undefined);
  assert.equal(row(lost(shai())).skip, undefined);
  assert.equal(row(shai()).leave, true, 'the ✕ is 收手');
});

test('✕ on an errand\'s board — `skip`, `leave`, a board\'s own 跳过 — puts it down: nothing paid, no 体力, the errand open', () => {
  for (const s of [shai(), lost(shai())]) {
    unpaid(s, act(s, 'skip'));
    unpaid(s, act(s, 'leave'));
    unpaid(s, win(s, content, ctx, { id: BOARD, grade: 'skipped' }));
  }
});

test('a won errand\'s board still pays and meets the errand (only skips are unpaid)', () => {
  const w = win(shai(), content, ctx, { id: BOARD, stars: 3 });
  const d = task(w.state, content, ctx, { action: 'done', id: BOARD });
  assert.equal(d.result.ok, true, JSON.stringify(d.result));
  assert.ok(d.result.paid.progress > 0);
  assert.ok(d.state.quests[Q].done_at, 'handed in');
});

test('a loss costs the board\'s 体力 and is counted nowhere else; an older save\'s `board_losses` loads and changes nothing', () => {
  const s = shai();
  const l = act(s, 'lost');
  assert.ok(l.result.stamina > 0, JSON.stringify(l.result));
  assert.equal(l.state.board_losses, undefined, 'no stuck count is kept');
  const old = { ...s, board_losses: { [BOARD]: { quest: Q, n: 2 } } };
  assert.equal(look(old, content, ctx).ok ?? true, true);
  unpaid(old, act(old, 'skip'));
});

test('the bar: only ✕, always 不玩了 — no 留, no 跳过 words button, in either tongue', async () => {
  const mod = await import('../scripts/games/luoshu.js');
  const state = mod.newGame('t', 1, {});
  for (const lang of ['zh', 'en']) {
    const page = { lang, words: WORDS[lang], content: {}, reading: null, boardFor: () => ({ mod, state }),
      look: { tasks: [{ id: 'luoshu', kind: 'board', game: 'luoshu', title: '洛书 · 码柴', leave: true, skip: { cut: 0.5 } }], scene: { show: [] } } };
    const html = cardHtml({ card: 'board', id: 'luoshu' }, page);
    const bar = html.slice(html.indexOf('<div class="gshell-tools">'), html.indexOf('</header>'));
    assert.equal((bar.match(/✕/g) ?? []).length, 1, 'one ✕');
    assert.doesNotMatch(bar, /data-board-keep/);
    assert.doesNotMatch(html, /skiphalf|跳过 · 酬|Skip · half/, 'no paid skip, even from an older Look');
  }
});

test('the page: ✕ on a board he may put down is 收手; nothing on the page pays a skip', () => {
  const page = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  const close = page.slice(page.indexOf('function closeBoard('), page.indexOf('async function onSkip('));
  assert.match(close, /return leaveGame\(id\)/);
  assert.doesNotMatch(page, /skipHalf|errandSkipped|data-board-skiphalf/);
  // A pure board's own loss (「输了」) reaches the rules: it costs its 体力.
  assert.match(page.slice(page.indexOf('function gameAct('), page.indexOf('async function herNewLine(')), /turnedLost\(was, g\.state\)\) boardLostNow\(g\)/);
});
