// story-cell.mjs — THE ONE PLACE that answers "where does the story play this task's board, and as which level" (doc/design.md
// § The 图谱: the game's data tables — maintenance mode; Hanli 2026-12-09: 「需求是每次调整时代价最小, 尽量动态」). The answer is the
// task's row of the levels table (worlds/<world>/levels.json): its `story` cell (task, scene, `at`, `seq`, `cut`, and the
// scene's `hui`), its `game`, its `level` and its `lv`. content.mjs placeStory places the boards from the same cells.
//
// Every reader asks here — the rules (series.mjs, look.mjs dealOf, playpay.mjs, wordboard.mjs, the content lint), the tools
// and the 图谱 (arcade-catalog.js, tupu-catalog.js). games.json's rows say nothing of where a level sits; a row is the game's
// content (its levels, its name). tests/story-cell.test.mjs holds that no second reader of a story row's place appears.
//
// `src` is anything that carries the levels table as `levels` (the loaded content, the 图谱's context). No DOM, no fs: the
// page and the phone's bundle import it as the rules do.

const MEMO = new WeakMap();
/* The table's cells by task, once per table: the live cell, else a tombstone (`cut`) when no live cell places the task. */
function cellsOf(doc) {
  if (!MEMO.has(doc)) {
    const live = new Map(), tombs = new Map();
    for (const row of doc.levels ?? []) {
      const task = row.story?.task;
      if (!task) continue;
      const into = row.story.cut ? tombs : live;
      if (!into.has(task)) into.set(task, row);
    }
    for (const [task, row] of tombs) if (!live.has(task)) live.set(task, row);
    MEMO.set(doc, live);
  }
  return MEMO.get(doc);
}

/** The levels-table row whose `story` cell places task `taskId` (a live cell, else its tombstone), or null: a board the
    story does not place (a place's, a 秘境 room's, a 游戏厅 level). The row: { id, game, level, lv?, story: { task, scene, at?,
    seq?, cut?, hui } }. */
/** games.json's `history`: the rows the story replaced or cut (`replaced`, `cut`) — under the 游戏厅's 旧版, read-only; the pay of a
    board the story cut reads its rows here (rules/playpay.mjs). `games` holds only what plays now (content.mjs lints both). */
export const historyRows = (reg) => reg?.history ?? [];

export function storyCellOf(src, taskId) {
  const doc = src?.levels;
  if (!doc || !taskId) return null;
  return cellsOf(doc).get(taskId) ?? null;
}

/** A story slot its game's series deals (`deal: "series"`, written by hand on the row — 守家's branch slots, 2026-12-11: 「原著故事是主线,
    走一个分支岔路出去就是一个小游戏的场景」): the board plays the ladder's level for his realm (rules/series.mjs, 'branch'), never one
    fixed level; the row names no `lv`. */
export const dealtBySeries = (cell) => cell?.deal === 'series';

/** Every live cell of the table, in the table's order: the story's boards (a 斗法 fight's cell, `story.fight`, is none). */
export function storyCells(src) {
  return (src?.levels?.levels ?? []).filter((r) => r.story?.task && !r.story.cut);
}

/** The games.json row that holds a story cell's level among its own `levels` (an in-row game: 几何冲刺, 格斗, 喂饼 …) and that
    level, or null: the board's level is its kit's, dealt by the task's `deal.lv` (the cell's `lv`), or the game plays whole. */
export function cellLevelOf(src, cell) {
  if (!cell || cell.lv != null) return null;
  for (const row of src?.games?.games ?? []) {
    if (row.id !== cell.game || row.replaced || row.cut || !Array.isArray(row.levels)) continue;
    const level = row.levels.find((l) => l.id === cell.level);
    if (level) return { row, level };
  }
  return null;
}
