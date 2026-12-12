// board.js — 炼丹, the alchemy board. Pair each herb with its twin; when the
// last pair goes, the pill is made. No model and no 灵气: the rules only ever
// hear the win, through `win`.
//
// A board plays a LEVEL (炼丹's ladder, games.json `series.lianliankan`; rhythm p1 2026-12-12, review
// ~/.cache/linggen-tasks/smallgames-review/others.md § A): every field optional, a missing one the first rung's.
//   pairs    herbs on the board, each twice (8)            cols   the grid's columns (4)
//   turns    the pair's link may bend at most this often through empty cells and the board's edge (四川省 · 连连看's
//            rule); none: any two twins pair
//   stacks   cells that hold two herbs, one on the other: the one below is not to be had till the one on it is gone
//   order    herb ids, 君 · 臣 · 佐 · 使 (第八回 08:17: 黄精 · 九节菖蒲 · 茯苓 · 何首乌): those pairs go in that order
//   clock    seconds of the incense (「火你自己看」, 08:67), lit at the first tap: burnt out, the furnace is spoiled and the
//            board dealt again
//   spoiled  pairs of herbs gone past their roast (「碾过了，药气跑了」), marked 焦: never needed, and a pair of them costs
//            SPOILED_COST seconds of the incense
// A deal is seeded (the same board every time for one seed) and always solvable: the deal is re-drawn till a solver clears
// it, and a board left with no pair to take is shuffled in place (连连看's own way), never stuck.
// Two entrances deal it through `newBoard`: the story page (lingjing.js, the task's deal) and the 游戏厅 (games/lianliankan.js).

import { esc } from './esc.js';
import { rng } from './games/seeded.js';

const PAIRS = 8; // the task is "pair the eight spirit herbs"
export const SPOILED_COST = 15; // seconds of the incense a pair of 焦 herbs costs
const BURNT_LINE = { zh: '一炷香烧完了，炉里的药糊了——重新配一炉。', en: 'The incense is out and the pills have scorched: start the furnace again.' };
const ROLE = { zh: ['君', '臣', '佐', '使'], en: ['Lord', 'Minister', 'Aide', 'Envoy'] };

/* The level as played: its fields over the first rung's. */
export const levelOf = (raw) => ({ pairs: PAIRS, cols: 4, turns: null, stacks: 0, order: [], clock: 0, spoiled: 0, ...(raw ?? {}) });
/** The level a deal names (Look's task deal, the 游戏厅's row: `lv` among `levels`, else the first; none: the first rung). Both
    entrances read it here. */
export const levelIn = (deal) => deal?.levels?.find((l) => l.id === deal.lv) ?? deal?.levels?.[0] ?? null;

function shuffle(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* The herbs a level lays: its recipe's first (君臣佐使), then the rest in the list's order, `pairs` of them; and `spoiled`
   pairs more, 焦, of herbs already on the board. */
function herbsFor(herbs, L) {
  const byId = new Map(herbs.map((h) => [h.id, h]));
  const set = [...L.order.map((id) => byId.get(id)).filter(Boolean), ...herbs.filter((h) => !L.order.includes(h.id))].slice(0, L.pairs);
  const burnt = L.spoiled ? set.slice(-L.spoiled).map((h) => ({ ...h, spoiled: true })) : [];
  return [...set, ...burnt].flatMap((h) => [h, h]);
}

/* A layout: the tiles, and each cell's stack (bottom first). `stacks` cells hold two, never twins. */
function layout(tiles, L, rand) {
  const order = shuffle(tiles.map((_, i) => i), rand), singles = tiles.length - L.stacks;
  const cells = Math.ceil(singles / L.cols) * L.cols;
  const grid = Array.from({ length: cells }, () => []);
  let k = 0;
  for (const c of shuffle(grid.map((_, i) => i), rand).slice(0, singles)) grid[c].push(order[k++]); // the spare cells, if any, open
  const twins = (c, t) => grid[c].some((u) => tiles[u].id === tiles[t].id && Boolean(tiles[u].spoiled) === Boolean(tiles[t].spoiled));
  for (const c of shuffle(grid.map((_, i) => i), rand)) {
    if (k >= order.length) break;
    if (grid[c].length === 1 && !twins(c, order[k])) grid[c].push(order[k++]);
  }
  return k < order.length ? null : grid;
}

/* ── The rules of a pick ── */
const topOf = (b, c) => b.cells[c].filter((t) => !b.gone.has(t)).at(-1) ?? null;
const cellOf = (b, t) => b.cells.findIndex((s) => s.includes(t));
const emptyCell = (b, c) => b.cells[c].every((t) => b.gone.has(t));
export const free = (b, t) => !b.gone.has(t) && topOf(b, cellOf(b, t)) === t;
const same = (x, y) => x.id === y.id && Boolean(x.spoiled) === Boolean(y.spoiled);
/* Do cells a and b link by a line bending at most `turns` times through empty cells (the board's edge counts as empty)? */
function links(b, a, c, turns) {
  const W = b.cols + 2, H = b.cells.length / b.cols + 2;
  const at = (i) => [(i % b.cols) + 1, Math.floor(i / b.cols) + 1];
  const open = (x, y) => x < 1 || y < 1 || x > b.cols || y > H - 2 || emptyCell(b, (y - 1) * b.cols + (x - 1));
  const [sx, sy] = at(a), [tx, ty] = at(c);
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // breadth-first over (cell, heading), the fewest bends first
  const best = new Map(), queue = [];
  for (let d = 0; d < 4; d++) queue.push([sx, sy, d, 0]);
  while (queue.length) {
    const [x, y, d, bends] = queue.shift();
    const nx = x + D[d][0], ny = y + D[d][1];
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    if (nx === tx && ny === ty) return true;
    if (!open(nx, ny)) continue;
    for (let e = 0; e < 4; e++) {
      const nb = bends + (e === d ? 0 : 1);
      if (nb > turns) continue;
      const key = `${nx},${ny},${e}`;
      if ((best.get(key) ?? Infinity) <= nb) continue;
      best.set(key, nb);
      if (e === d) queue.unshift([nx, ny, e, nb]); else queue.push([nx, ny, e, nb]);
    }
  }
  return false;
}
/* Why a pair may not go now (null: it may): not twins, one under another, no link, or out of the recipe's order. */
export function barred(b, i, j) {
  const [x, y] = [b.tiles[i], b.tiles[j]];
  if (i === j || !same(x, y)) return 'mismatch';
  if (!free(b, i) || !free(b, j)) return 'covered';
  if (b.turns != null && !links(b, cellOf(b, i), cellOf(b, j), b.turns)) return 'nolink';
  const k = x.spoiled ? -1 : b.order.indexOf(x.id);
  if (k > 0 && b.order.slice(0, k).some((id) => b.tiles.some((t, n) => t.id === id && !t.spoiled && !b.gone.has(n)))) return 'order';
  return null;
}
/** Every pair that may go now. */
export function movesOf(b) {
  const out = [], open = b.tiles.map((_, i) => i).filter((i) => free(b, i));
  for (let p = 0; p < open.length; p++) for (let q = p + 1; q < open.length; q++) if (!barred(b, open[p], open[q])) out.push([open[p], open[q]]);
  return out;
}
const needed = (b) => b.tiles.every((t, i) => t.spoiled || b.gone.has(i));
/* The pairs worth taking: a 焦 pair is never needed. */
const useful = (b) => movesOf(b).filter(([i]) => !b.tiles[i].spoiled);
/* Can this board be cleared from here (a depth-first search over the pairs; the 焦 ones never needed)? */
function solvable(b, seen = new Set()) {
  if (needed(b)) return true;
  const key = [...b.gone].sort((x, y) => x - y).join(',');
  if (seen.has(key) || seen.size > 4000) return false;
  seen.add(key);
  for (const [i, j] of useful(b)) {
    b.gone.add(i); b.gone.add(j);
    const ok = solvable(b, seen);
    b.gone.delete(i); b.gone.delete(j);
    if (ok) return true;
  }
  return false;
}

/** A board of `level` (games.json the lianliankan row's levels; none: eight herbs, any two twins pair), dealt from `seed`
    (none: a fresh shuffle). */
export function newBoard(herbs, taskId, { level = null, seed = null } = {}) {
  const L = levelOf(level), tiles = herbsFor(herbs, L);
  const base = seed == null ? `${Math.random()}` : String(seed);
  for (let k = 0; ; k++) {
    const rand = rng(`lian:${base}:${k}`), cells = layout(tiles, L, rand);
    if (!cells) continue;
    const b = { taskId, herbs, spec: level, level: level?.id ?? null, tiles, cells, cols: L.cols, turns: L.turns, order: L.order, clock: L.clock, gone: new Set(), sel: null, won: false, seed: base, deal: k, lit: null, burnt: 0, note: null };
    if (k >= 200 || solvable(b)) return b;
  }
}

/* The incense: seconds left at `now` (null: no clock, or not lit yet). */
export const incenseLeft = (b, now) => (b.clock && b.lit != null ? Math.max(0, b.clock - (now - b.lit) / 1000 - b.burnt) : null);
/* No pair to take: the herbs left shuffled among the cells they stand in (连连看's way), till the board can be cleared
   again (solvable: a shuffle that only frees one pair can jam the recipe or bury a twin under its twin). */
function unstick(b) {
  if (needed(b) || useful(b).length) return;
  const rand = rng(`lian:${b.seed}:${b.deal}:shuffle:${b.gone.size}`);
  const left = b.cells.flat().filter((t) => !b.gone.has(t)), slots = b.cells.map((s) => s.filter((t) => !b.gone.has(t)).length);
  for (let n = 0; n < 50 && !solvable(b); n++) {
    const order = shuffle(left, rand);
    let k = 0;
    b.cells = b.cells.map((s, c) => [...s.filter((t) => b.gone.has(t)), ...order.slice(k, (k += slots[c]))]);
  }
  b.note = 'shuffled';
}

/// A tap at `now` (ms). Two of the same herb that may go vanish together; a mismatch moves the selection. Returns true when
/// the board has just been cleared.
export function tap(board, i, now = Date.now()) {
  if (board.won || board.gone.has(i)) return false;
  if (board.clock && board.lit == null) board.lit = now;
  if (board.clock && incenseLeft(board, now) <= 0) { // burnt: the furnace dealt again, the incense out till the next tap
    Object.assign(board, { ...newBoard(board.herbs, board.taskId, { level: board.spec, seed: `${board.seed}|burnt` }), note: 'burnt' });
    return false;
  }
  if (!free(board, i)) { board.note = 'covered'; return false; }
  if (board.sel === null || board.sel === i) {
    board.sel = board.sel === i ? null : i;
    board.note = null;
    return false;
  }
  const why = barred(board, board.sel, i);
  if (!why) {
    if (board.tiles[i].spoiled) board.burnt += SPOILED_COST;
    board.gone.add(board.sel);
    board.gone.add(i);
    board.sel = null;
    board.note = board.tiles[i].spoiled ? 'spoiled' : null;
    board.won = needed(board);
    if (!board.won) unstick(board);
    return board.won;
  }
  board.note = why === 'mismatch' ? null : why;
  board.sel = i;
  return false;
}

/** A tap, and what it sounded (games/kit/sound.js, the board kit's names): a pair made (`match`), a herb picked or put
    back (`pick`), or nothing to take (`nope`). The story's herb board and the 游戏厅's lianliankan sound alike. */
export function tapHeard(board, i, now = Date.now()) {
  const gone = board.gone.size, sel = board.sel, won = tap(board, i, now);
  return { won, event: board.gone.size > gone ? 'match' : board.sel !== sel ? 'pick' : 'nope' };
}

const NOTES = {
  zh: { covered: '底下那味压着，先拿上面的。', nolink: '连不过去：最多拐两个弯，中间不能隔着药。', order: '先君后臣，照方子的次序来。', spoiled: '焦了的药，药气跑了——香烧短了一截。', burnt: BURNT_LINE.zh, shuffled: '没有能配的了，药材重新摊了一遍。' },
  en: { covered: 'Another herb lies on it: take the top one first.', nolink: 'No way through: at most two bends, and no herb in between.', order: 'Lord, then minister: go by the recipe.', spoiled: 'A scorched herb, its virtue gone: the incense burns shorter.', burnt: BURNT_LINE.en, shuffled: 'Nothing left to pair: the herbs are spread out again.' },
};

export function boardHtml(board, words, { lang = 'zh', now = Date.now() } = {}) {
  if (board.won) return `<div class="dim small">${esc(words.boardDone)}</div>`;
  const notes = NOTES[lang] ?? NOTES.zh;
  const cells = board.cells.map((stack) => {
    const t = stack.filter((x) => !board.gone.has(x)).at(-1);
    if (t == null) return '<span class="tile gone" aria-hidden="true"></span>';
    const h = board.tiles[t], under = stack.filter((x) => !board.gone.has(x)).length > 1;
    const cls = `tile${board.sel === t ? ' sel' : ''}${under ? ' is-stack' : ''}${h.spoiled ? ' is-burnt' : ''}`;
    const label = `${h.label}${h.spoiled ? (lang === 'en' ? ' (scorched)' : '（焦）') : ''}`;
    const mark = h.spoiled ? '<i class="tile-mark" aria-hidden="true">焦</i>' : ''; // the mark the rung's how names
    return `<button class="${cls}" data-tile="${t}" title="${esc(label)}" aria-label="${esc(label)}">${esc(h.tile)}${mark}</button>`;
  });
  // The recipe (君臣佐使): each herb's role, struck through once its pair is gone, the next one lit.
  const nextAt = board.order.findIndex((id) => board.tiles.some((x, n) => x.id === id && !x.spoiled && !board.gone.has(n)));
  const recipe = board.order.length ? `<div class="board-recipe">${board.order.map((id, k) => {
    const h = board.tiles.find((x) => x.id === id);
    return `<span class="${k < nextAt || nextAt < 0 ? 'is-done' : k === nextAt ? 'is-next' : ''}">${esc((ROLE[lang] ?? ROLE.zh)[k] ?? '')} ${esc(h?.label ?? id)}</span>`;
  }).join('')}</div>` : '';
  const left = incenseLeft(board, now);
  const incense = board.clock ? `<div class="board-incense${left != null && left < 15 ? ' is-low' : ''}" role="timer" aria-label="${Math.ceil(left ?? board.clock)}s"><i style="--left:${((left ?? board.clock) / board.clock).toFixed(3)};${left != null ? `animation-duration:${left.toFixed(1)}s` : 'animation:none'}"></i></div>` : '';
  const note = board.note && notes[board.note] ? `<div class="board-note">${esc(notes[board.note])}</div>` : '';
  const hint = board.spec?.how?.[lang] ?? board.spec?.how?.zh ?? words.boardHint; // a rung's own rule, said where its board is
  return `<div class="dim small">${esc(hint)}</div>${recipe}${incense}<div class="board" data-board="${esc(board.taskId)}" style="--board-cols:${board.cols}">${cells.join('')}</div>${note}`;
}
