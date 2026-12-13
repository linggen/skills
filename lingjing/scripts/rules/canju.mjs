// rules/canju.mjs — which endgame a 象棋残局 board deals (games/xiangqi-puzzles.js), and which he has solved.
// Part of the rules engine; rules.mjs is its one door.
//
// Hanli 2026-12-01, shown the one-move mate 白脸将 at 筑基 · 小成 with the first volume done: 「好像重复的, 没有新意, 残局可以越来越复杂」;
// 2026-12-06: 「其他游戏也要一个系列统一改. 难度递进」 · 「按境界算吧」; the review's 一期 (2026-12-12): 「越往后, 花样越多, 难度越高」.
//  · THE LEVEL FOLLOWS THE PLAYER, through the game's series (games.json `series.xiangqi`, rules/series.mjs levelFor — the
//    one decider): each level a mate pattern to learn (its `mates`, the series' elements, first met at the level named for
//    it) or the old book's boards of the patterns met, its `puzzles` mates of at most its `cap` pieces, graded on the realm
//    phases — a later phase deals a deeper board, a bigger one, a pattern he has not met. Once his window's levels are all
//    won, one a day comes round.
//  · NO REPEAT WHILE THERE IS SOMETHING NEW — decided HERE. `state.puzzles_won[game][id]` counts the wins of each puzzle;
//    the level deals from its puzzles least won — all of it won once, then all twice, a puzzle added later first.
//    Among those the save, the day and the task pick one, so a reload, the phone and a replay deal the same.
// A win records what he solved: the page says which puzzle it dealt (`win` arg `puzzle`, checked against the game's own list),
// else the rules recompute the deal from the save as it stood. A story board that names its puzzle (`deal.puzzle`) is not
// dealt here and keeps it; the 秘境's room, a 传闻 step and the 游戏厅 deal the level's puzzles by the seed (games/xiangqi.js
// newGame, the level's knob), and their wins count here.
import { dayKey, seedOf } from '../state.mjs';
import { dealerOf, levelFor } from './series.mjs';
import { PUZZLES } from '../games/xiangqi.js';
import { HOLDS } from '../games/xiangqi-puzzles.js';

/* The games that deal named puzzles, by game id: { <depth>: [puzzle with an id, …] } — 象棋's holds (守和) under `hold`. A new game
   adds one line. */
const PUZZLES_OF = { xiangqi: { ...PUZZLES, hold: HOLDS } };

/* FNV-1a and a final mix (rules/climb.mjs's): the pick among puzzles equally unsolved. */
function mix(text) {
  let h = 0x811c9dc5;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/* What Look hands the page for a place's board of an endgame game (象棋's 残局): `{ puzzle }`, the id newGame deals
   outright — one of the level the series deals him there (its `puzzles`); nothing where the series has none for him (the
   board sits out). */
export function canjuDeal(content, state, task, now = new Date()) {
  const table = PUZZLES_OF[task?.game];
  if (!table || dealerOf(content, task) !== 'place') return {};
  const level = levelFor(content, state, task.game, { place: task.id, now });
  if (!level) return {};
  const won = state.puzzles_won?.[task.game] ?? {}, list = level.puzzles;
  const least = Math.min(...list.map(id => won[id] ?? 0));
  const fresh = list.filter(id => (won[id] ?? 0) === least);
  const total = list.reduce((n, id) => n + (won[id] ?? 0), 0);
  return { puzzle: fresh[mix(`${seedOf(state)}|${task.id}|${dayKey(now)}|${level.id}|${total}`) % fresh.length] };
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

/* The patterns of the boards he has won (象棋's MATES keys, 守和 for a hold), in the order the ladder teaches them: what the 图谱
   lights (Hanli 2026-12-13 — the review of 象棋, § 6 (3): a win lights its pattern's name; tupu.js, arcade.js asks by the story verb).
   Read off `puzzles_won`, nothing new kept. */
export function canjuMatesWon(content, state, game = 'xiangqi') {
  const table = PUZZLES_OF[game], won = state.puzzles_won?.[game] ?? {};
  if (!table) return [];
  const mateOf = new Map(Object.values(table).flat().map(p => [p.id, p.mate]));
  const got = new Set(Object.keys(won).filter(id => won[id] > 0).map(id => mateOf.get(id)).filter(Boolean));
  return (content.games?.series?.[game]?.order ?? [...got]).filter(k => got.has(k));
}
