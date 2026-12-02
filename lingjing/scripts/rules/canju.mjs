// rules/canju.mjs — which endgame a 象棋残局 board deals (games/xiangqi-puzzles.js), and which he has solved.
// Part of the rules engine; rules.mjs is its one door.
//
// Hanli 2026-12-01, shown the one-move mate 白脸将 at 筑基 · 小成 with the first volume done: 「好像重复的, 没有新意, 残局可以越来越复杂」.
// Two rules, decided HERE and nowhere else (the page only plays what it is dealt):
//  · THE DEPTH FOLLOWS THE PLAYER. A task's `deal.depths` is a ladder of rungs, easiest first — `{ from: { tier, step }, depth }`:
//    the depth (mate in N) of the last rung he has reached, by his realm and 层 (state.tier, state.step; the 回 he stands in
//    moves them, so a later 回 is a deeper board). A depth the game has no puzzle of deals the deepest it has below it.
//    And solving opens the next depth: every puzzle of his depth won once deals the next one up (grownDepth).
//  · NO REPEAT WHILE THERE IS SOMETHING NEW. `state.puzzles_won[game][id]` counts the wins of each puzzle; the depth deals
//    from the puzzles least won — all of the depth won once, then all twice, a puzzle added later first. Among those the
//    save, the day and the task pick one, so a reload, the phone and a replay deal the same.
// A win records what he solved: the page says which puzzle it dealt (`win` arg `puzzle`, checked against the game's own list),
// else the rules recompute the deal from the save as it stood. A story board that names its puzzle (`deal.puzzle`) is not
// dealt here and keeps it; the 秘境's room deals by its run's level (rules/mijing.mjs), but its wins count here too.
import { dayKey, seedOf } from '../state.mjs';
import { tierIndex } from './world.mjs';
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

/* The depth he is dealt now: the last rung whose `from` he has reached (realm first, then 层). */
export function canjuDepth(content, state, rungs) {
  const at = [tierIndex(content, state), state.step ?? 0];
  let depth = rungs[0]?.depth ?? 1;
  for (const r of rungs) {
    const from = [content.ladder.tiers.findIndex(t => t.id === r.from?.tier), r.from?.step ?? 0];
    if (at[0] > from[0] || (at[0] === from[0] && at[1] >= from[1])) depth = r.depth;
  }
  return depth;
}

/* The deepest depth at or below `depth` that the game has puzzles of (a world whose pool has no mate in five yet deals four). */
function dealtDepth(table, depth) {
  const have = Object.keys(table).map(Number).filter(n => table[n]?.length && n <= depth);
  return have.length ? Math.max(...have) : Math.min(...Object.keys(table).map(Number));
}

/* SOLVING OPENS THE NEXT DEPTH (Hanli 2026-12-01: 「残局可以越来越复杂」; 卷一's realm stops at mate in three, and he plays on
   after its end): when every puzzle of the depth his realm deals has been won once, the next depth the game has is dealt,
   and so on up; at the deepest the least-won come round again. Decided here with the realm's rung, nowhere else. */
function grownDepth(table, depth, won) {
  const depths = Object.keys(table).map(Number).filter(n => table[n]?.length).sort((a, b) => a - b);
  let d = depth;
  for (;;) {
    const next = depths.find(n => n > d);
    if (next === undefined || !table[d].every(p => (won[p.id] ?? 0) > 0)) return d;
    d = next;
  }
}

/* What Look hands the page for a task that declares `deal.depths`: `{ puzzle }`, the id newGame deals outright. */
export function canjuDeal(content, state, task, now = new Date()) {
  const table = PUZZLES_OF[task?.game], rungs = task?.deal?.depths;
  if (!table || !rungs?.length) return {};
  const won = state.puzzles_won?.[task.game] ?? {};
  const depth = grownDepth(table, dealtDepth(table, canjuDepth(content, state, rungs)), won), list = table[depth];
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
