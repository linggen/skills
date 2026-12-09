// rules/pool.mjs — what a small game's content varies by, and the 时辰 of a moment.
// Part of the rules engine; rules.mjs is its one door.
//
// The 小游戏池 and its 时辰 draw are gone (2026-12-09: the 小游戏抽屉, rules/drawer.mjs, deals one game at a time — Hanli:
// 「冷却等其他的都从一个抽屉里出」). What stays: whether a board varies each play, his wins on it (a content pool deals its
// next by them), and the 时辰 of a moment (观里的事 and 对对子's lean read it).
import { dayKey, seedOf } from '../state.mjs';

/* The 时辰 of a moment: 0 子 (23–1) … 6 午 (11–13), 7 未 (13–15) … 11 亥 (21–23); its start, its end, and the day it
   belongs to (子 from 23:00 is the next day's first). */
export function shichenOf(now) {
  const h = now.getHours(), i = Math.floor(((h + 1) % 24) / 2);
  const start = new Date(now); start.setMinutes(0, 0, 0); start.setHours(h - ((h + 1) % 2));
  const end = new Date(start.getTime() + 2 * 3600_000);
  return { i, start, end, day: dayKey(new Date(start.getTime() + 3600_000)) };
}
/* Short names for the 时辰: the twelve branches, 子 first. */
export const BRANCH = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];

/* A hosted board won (`task done` passed the door, rules/locks.mjs gated): stamped on `pool_won`, and counted on
   `pool_wins` (a content pool deals its next by it, poolDeal). Mutates `next`. */
export function stampWin(content, state, next, verb, args, now) {
  if (verb !== 'task' || args.action !== 'done') return;
  const id = String(args.id ?? '');
  if (!(content.tasks?.tasks ?? []).find(t => t.id === id)?.hosted) return;
  next.pool_won = { ...(next.pool_won ?? {}), [id]: now.toISOString() };
  next.pool_wins = { ...(next.pool_wins ?? {}), [id]: winsOf(state, id) + 1 };
}

/* ── A board that plays the same each time leaves the pool once won (Hanli 2026-11-02, on 周衡's 灯谜 won four times:
   「这个人参的灯谜我是否玩过几次了?」) ──
   The pool keeps only boards that differ each play. A board says so in its data, read here in this order:
   · a content pool in its deal (`deal.pool` · `deal.riddles` · `deal.deck`, true or a list) — it varies, whatever else
     it declares: the hook a riddle pool lands on (周衡's 灯谜 comes back the day its deal carries one);
   · `varies: true | false` on the task — a module that deals by its seed or answers as a foe (五子 · 残局 · 配丹), or a
     fixed level said plainly;
   · a ladder (`climb` of two rungs or more, or `deal.levels` of two or more) — it varies.
   Nothing of these: it is one fixed board (tests/pool-varies.test.mjs: every hosted board says which, one way or another). */
const filled = v => (Array.isArray(v) ? v.length > 0 : Boolean(v));
export function boardVaries(t) {
  if (!t) return false;
  if (['pool', 'riddles', 'deck'].some(k => filled(t.deal?.[k]))) return true;
  if (typeof t.varies === 'boolean') return t.varies;
  return (t.climb?.length ?? 0) > 1 || (t.deal?.levels?.length ?? 0) > 1;
}
/* Whether a board has ever been won: the pool's own stamp, else what a win left before it (the best ★ `stars`, kept by
   the page's `win`; the task done in the story). */
export const wonEver = (state, id) => Boolean(state.pool_won?.[id] || state.stars?.[id] != null || state.tasks?.[id]?.status === 'done');
/* A board's wins so far: the count, else (a save from before it) one when it was ever won, else none. */
export const winsOf = (state, id) => state.pool_wins?.[id] ?? (wonEver(state, id) ? 1 : 0);
/* What a deal with a content pool carries (Look's dealOf, the mini-games dev's ask 11-02): the save's seed and `n`, his
   wins before this play — the board deals the pool's `n`th, so a replay never asks again what he has already won. A deal
   without a pool: nothing. */
export const poolDeal = (state, t) => (filled(t?.deal?.pool) ? { seed: seedOf(state), n: winsOf(state, t.id) } : {});
