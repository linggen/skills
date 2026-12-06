// rules/canju.mjs — which endgame a 象棋残局 board deals (games/xiangqi-puzzles.js), and which he has solved.
// Part of the rules engine; rules.mjs is its one door.
//
// Hanli 2026-12-01, shown the one-move mate 白脸将 at 筑基 · 小成 with the first volume done: 「好像重复的, 没有新意, 残局可以越来越复杂」;
// 2026-12-06: 「其他游戏也要一个系列统一改. 难度递进」 · 「按境界算吧」.
//  · THE DEPTH FOLLOWS THE PLAYER, through the game's series (games.json `series.xiangqi`, rules/series.mjs levelFor — the
//    one decider): each depth (mate in N) is a level graded on the realm phases, so a later phase deals a deeper board. Its
//    own ladder (`deal.depths`, by realm and 层) and "solving opens the next depth" (grownDepth: past his realm) are gone —
//    the series never deals above his phase; once his window's depths are all won, one a day comes round.
//  · NO REPEAT WHILE THERE IS SOMETHING NEW — decided HERE. `state.puzzles_won[game][id]` counts the wins of each puzzle;
//    the depth deals from the puzzles least won — all of the depth won once, then all twice, a puzzle added later first.
//    Among those the save, the day and the task pick one, so a reload, the phone and a replay deal the same.
// A win records what he solved: the page says which puzzle it dealt (`win` arg `puzzle`, checked against the game's own list),
// else the rules recompute the deal from the save as it stood. A story board that names its puzzle (`deal.puzzle`) is not
// dealt here and keeps it; the 秘境's room deals by the series too (its depth, rules/mijing.mjs), and its wins count here.
import { dayKey, seedOf } from '../state.mjs';
import { dealerOf, levelFor } from './series.mjs';
import { PUZZLES } from '../games/xiangqi.js';

/* The games that deal named puzzles, by game id: { <depth>: [puzzle with an id, …] }. A new game adds one line. */
const PUZZLES_OF = { xiangqi: PUZZLES };

/* FNV-1a and a final mix (rules/climb.mjs's): the pick among puzzles equally unsolved. */
function mix(text) {
  let h = 0x811c9dc5;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/* The deepest depth at or below `depth` that the game has puzzles of (a world whose pool has no mate in five yet deals four). */
function dealtDepth(table, depth) {
  const have = Object.keys(table).map(Number).filter(n => table[n]?.length && n <= depth);
  return have.length ? Math.max(...have) : Math.min(...Object.keys(table).map(Number));
}

/* What Look hands the page for a place's board of an endgame game (象棋's 残局): `{ puzzle }`, the id newGame deals
   outright — of the depth the series deals him there; nothing where the series has none for him (the board sits out). */
export function canjuDeal(content, state, task, now = new Date()) {
  const table = PUZZLES_OF[task?.game];
  if (!table || dealerOf(content, task) !== 'place') return {};
  const level = levelFor(content, state, task.game, { place: task.id, now });
  if (!level) return {};
  const won = state.puzzles_won?.[task.game] ?? {};
  const depth = dealtDepth(table, level.depth), list = table[depth];
  const least = Math.min(...list.map(p => won[p.id] ?? 0));
  const fresh = list.filter(p => (won[p.id] ?? 0) === least);
  const total = list.reduce((n, p) => n + (won[p.id] ?? 0), 0);
  return { puzzle: fresh[mix(`${seedOf(state)}|${task.id}|${dayKey(now)}|${depth}|${total}`) % fresh.length].id };
}

/* A win counted against its puzzle (in place on `s`, the save after the win; `before` the save as it stood). */
export function canjuWon(s, before, content, task, args, now = new Date()) {
  const table = PUZZLES_OF[task?.game];
  if (!table) return;
  const named = String(args?.puzzle ?? ''), ids = new Set(Object.values(table).flat().map(p => p.id));
  const id = ids.has(named) ? named : canjuDeal(content, before, task, now).puzzle;
  if (!id) return;
  const won = s.puzzles_won?.[task.game] ?? {};
  s.puzzles_won = { ...(s.puzzles_won ?? {}), [task.game]: { ...won, [id]: (won[id] ?? 0) + 1 } };
}
