// rules/skips.mjs — a board put away (✕) (Hanli, 2026-10-15; the way out 2026-11-03; 留 gone 2026-12-09: 「"留"按钮可以删掉」).
// Part of the rules engine; rules.mjs is its one door (through Task: skip · leave).
//
// His ruling, all of it:
//   1. 「跳过, 我们统一改成右上角的关闭按钮了. 不需要卡住, 直接就给这个关闭按钮」 (11-03) — ✕ on every board from
//      the first moment, no stuck wait (the page's bar, cards.js outHtml);
//   2. 「跳过没有奖励」 — a skip pays NOTHING: no grant, no grade, no mark. The story moves on
//      exactly as after a win (the task stands done, `skipped`, so every `needs.task` is met
//      and the scene's passage after the game is owed as after a win);
//   3. ✕ puts it away for good (a 小游戏抽屉 round is cancelled with it, rules/drawer.mjs); ✕ never pays, on any board (2026-11-04, Hanli at 执事堂: 「点关闭, 结果给奖励了」 — under rule 2 here): an errand's
//      board is put down by it, the errand still open; the 10-27 跳过 · 酬减半 is gone (rules/tasks.mjs);
//   4. 「对游戏进展要确保没有影响」 — skipping never hurts progress: a way on that waits on the
//      board's grade (`needs.grade`) opens for a skipped board whatever the grade (core.mjs
//      meets — his to choose), and what the story needs from a board is its `gives` (a thing,
//      handed over even on a skip), never its `grant` (the reward, withheld).
import { periodKey } from '../state.mjs';
import { clone, pay, refuse } from './core.mjs';
import { taskOf } from './errands.mjs';
import { stow, fullLine } from './pouch.mjs';
import { sceneOf } from './world.mjs';
import { roundBoard } from './drawer-round.mjs';
import { afterKey, afterParts, partAfterBoard, sceneBoards } from './parts.mjs';

/* A story fight may be left from the first moment (Hanli 11-03: 「统一改成右上角的关闭按钮了. 不需要卡住, 直接就给这个关闭
   按钮」; every story fight since 2026-10-27: 「确保都能跳过去, 不会卡住游戏进程」): its card's 留 · ✕ walk the way on a win
   would take, paying nothing (core.mjs resolve `pass`) — no losses waited for. Named `stuck` on Look still (the phone reads it). */
export function fightStuck(content, state, game) {
  return game?.kind === 'duel' && !state.wins?.[game.id];
}

export { sceneBoards };
/* The part of the scene's passage a board leads into (rules/parts.mjs), owed the moment the board is over — won
   or left. A save that read the scene's passage whole before it was cut through its boards (`read_whole`, state.mjs
   v17) owes none: it has read them. */
export function owePart(s, scene, id) {
  if (partAfterBoard(scene, id) < 0 || s.read_whole === scene.id) return;
  // …and the parts after the boards already over beyond it (a save from before the cut played them in the old order): read on.
  const order = sceneBoards(scene);
  for (let k = partAfterBoard(scene, id); k >= 0 && k < afterParts(scene).length && (k === order.indexOf(id) || boardOver(s, order[k])); k += 1) {
    const key = afterKey(scene.id, k);
    if (!(s.tell_owed ?? []).includes(key)) s.tell_owed = [...(s.tell_owed ?? []), key];
  }
}
/* A board over for the story — won and counted, or skipped. */
export const boardOver = (state, id) => state.tasks?.[id]?.status === 'done';
export const skippedBoard = (state, id) => Boolean(state.tasks?.[id]?.skipped);

/* 「算了，往下走」: the scene's board (or a board offered again) left. */
export function skipBoard(state, content, ctx, id) {
  const t = taskOf(content, id);
  if (!t) return refuse('unknown-task', null);
  const scene = sceneOf(content, state), order = sceneBoards(scene);
  const held = state.tasks?.[id];
  if (!order.includes(id)) return refuse('not-here', null);
  if (held?.status === 'done') return refuse('already-done', null);
  if (order.slice(0, Math.max(0, order.indexOf(id))).some(b => !boardOver(state, b))) return refuse('board-waits', null);
  const s = clone(state);
  delete s.wins?.[id];
  s.tasks[id] = { status: 'done', skipped: true, period: periodKey(t.period, ctx.now), done_at: ctx.now.toISOString() };
  // The part of the scene's passage after this board, owed — as after a win (tasks.mjs taskDone).
  owePart(s, scene, id);
  // Put away for good: it never comes back by itself.
  // A thing the story needs from the board (`gives`) is handed over all the same; the reward is not.
  const full = t.gives?.bag ? fullLine(s, [stow(content, s, t.gives.bag, 1, 'task')]) : null;
  return { state: s, result: { ok: true, skipped: id, paid: null, gives: t.gives ?? null, ...(full ? { pouch_full: full } : {}) } };
}

/* 收手 — a board he opened by choice is left at any moment, costing nothing and paying nothing (Hanli, 2026-10-26, at
   兽潮's 先选一门本事: 「兽潮开始了, 不能退出来吗? 必须玩完才行?」). THE one rule of who may: the board's origin. The
   story's own boards — the scene shows it (`show`), or a way on needs it (`needs.task`) — keep their rule (「算了，往下走」
   once stuck, skipBoard); every other board (a 小游戏抽屉 round's — a story level dealt again too —, a 秘境 run's, an errand's
   game) is his to put down. Look carries it per task (`leave`); the Mac's card and the phone's ✕ read it. */
export const storyBoard = (content, state, id) => {
  const scene = sceneOf(content, state);
  return sceneBoards(scene).includes(id) || (scene?.exits ?? []).some(e => e.needs?.task === id);
};
export const leaveOf = (content, state, id) => Boolean(taskOf(content, id)) && (roundBoard(state, id) || !storyBoard(content, state, id));

/* `task --action=leave`: nothing is written for a board put down — no pay, no 体力 spent (those come with the win,
   tasks.mjs). A 小游戏抽屉 round's board put down is the drawer's cancel (rules/drawer.mjs, at the door). */
export function leaveBoard(state, content, ctx, id) {
  if (!taskOf(content, id)) return refuse('unknown-task', null);
  if (!leaveOf(content, state, id)) return refuse('story-board', null);
  return { state: null, result: { ok: true, left: id } };
}
