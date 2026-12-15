// arcade-catalog.js — what the 游戏厅 lists, and in what order. No DOM: tupu-catalog.js builds the 图谱's four views on it, and
// tests/arcade-catalog.test.mjs holds it (Hanli 2026-12-09: 「按类型那个view, 都按类型分吧, 主力, 故事都不是类型, 去掉吧」 ·
// 「按类型里面标出, 剧情的位置, 比如"今1""古2"」 · 「游戏视图按照关卡排序, 不按剧情排」).
//
// The registry (worlds/jiuding/games.json) has one row a place a game is met — a kit's own row, a story board, a 秘境 room.
// The 游戏厅 has one TILE a game id: its levels are the chips (the 图谱's level cards), in the series' order where the game has
// a series, each tagged with the 回 the story plays it in. `group` stays on the rows (the rules read it); the page does not
// section by it.
//
// THE ONE PLACE that decides which 回 a row is: `huiOfRow`. The tag on a card and the 剧情 section a beat sits in come from it.
import { bookEntries } from './book-order.js';
import { arcadeLevels } from './arcade-board.js';
import { seriesLevels } from './series-levels.mjs';
import { storyCellOf, storyCells } from './story-cell.mjs';

/* ── 回 ── */

/* The book's 回, built from bookEntries — never a list of 回 kept here — and the 回 each story board is played in, read off the
   节奏 table (worlds/jiuding/levels/rhythm.json, generated from the levels table's cells by tools/arcade-rhythm.mjs: a section a
   回, labelled as book-order.js labels it, 「第七回」, 「今 · 三」). Read in the order the 游戏厅 lists them: line by line, in the
   order the book first opens each (the 古 line 古1…古9, then the 今 line 今1…今4, then 未 · 序), each in its own order. The
   book's own order interleaves the lines; the list does not. */
export function huiTable(book, rhythm) {
  const entries = bookEntries(book).filter((h) => h.volume), lines = [...new Set(entries.map((h) => h.line))];
  const list = entries.sort((a, b) => lines.indexOf(a.line) - lines.indexOf(b.line) || a.n - b.n);
  const byLabel = new Map(list.map((h) => [h.label.zh, h])), byTask = new Map(), seat = new Map();
  for (const c of rhythm?.chapters ?? []) for (const s of c.huis ?? []) for (const it of s.items ?? []) {
    const h = byLabel.get(s.label?.zh);
    if (it.kind === 'board' && h && !byTask.has(it.id)) { byTask.set(it.id, h); seat.set(it.id, seat.size); }
  }
  return { list, byLabel, byTask, seat };
}
/** The 回 a story board (a task) is played in (the 节奏 table's), or null: no board of the story. */
export const huiOfTask = (table, task) => (task ? table.byTask.get(task) ?? null : null);
/** Where a story board is read within its 回: its place among the 节奏 table's boards (the book's reading order), or Infinity. */
export const seatOfTask = (table, task) => table.seat?.get(task) ?? Infinity;
/** The 回 a row is told in, or null (a kit's own row, a 日常 or 秘境 room): a live row's, its task's (huiOfTask); a row the story
    replaced (`replaced`, `cut`: its history, under 旧版) the 回 it was played in then, as it wrote it. */
export const huiOfRow = (table, row) => {
  if (!row) return null;
  if (row.replaced || row.cut) return row.hui ? table.byLabel.get(row.hui) ?? null : null;
  return huiOfTask(table, row.task);
};
/** 「古1」 · 「今3」: a 回's place, the tag on a chip. */
export const huiTag = (h) => `${h.tag.zh}${h.n}`;
/* ── tiles ── */

/** A row the story plays: not replaced by another game, not cut. */
export const liveRow = (g) => !g.replaced && !g.cut;
/** A row the 游戏厅 and the 图谱's 游戏 view list: a live row that is a small game. A row that is not (`not_small_game`: 开炉, the
    饭桶's own interface — Hanli 2026-12-12) stays a registry row so its story pots have a game, and is listed nowhere. */
export const listedRow = (g) => liveRow(g) && !g.not_small_game;
/* THE ONE PLACE that decides what the player's 游戏厅 (a player who cleared a 卷, ?player=1) lists: a row that plays on its own, as
   a board — not a builder's test (games.json `test`), not a replaced row, and a board
   module of its own (`exists`) that no model plays half of (`ai`: the module's `meta.ai`). The caller says what it knows of the
   module: the Mac page (tupu-page.js) loads it; the phone's build (linggen-mobile tool/lingjing_arcade.mjs) cannot load a browser
   module in node and reads the file and its `meta` text instead. Both ask here; tests/arcade-catalog.test.mjs holds it. */
export const playableRow = (g, { exists = false, ai = false } = {}) => !g.test && !g.replaced && !g.not_small_game && Boolean(exists) && !ai;
/** The rows whose levels live in worlds/jiuding/levels/<id>.json: a kit's own row of the groups games.json `tupu.kit_groups` names
    (兽潮 · 主力 · 结印) — with no series, or a series whose levels are the kit's (`kit`: 守墙关's ladder) — or a `ladder`. */
const needsKit = (reg, row) => Array.isArray(row.ladder) || ((reg.tupu?.kit_groups ?? []).includes(row.group) && !row.levels && (!reg.series?.[row.id] || Boolean(reg.series[row.id].kit)));
/** The ids whose level file the page must fetch. */
export const kitIdsOf = (reg) => [...new Set(reg.games.filter((g) => liveRow(g) && needsKit(reg, g)).map((g) => g.id))];

const nameOf = (v, lang) => (typeof v === 'string' ? v : v?.[lang] ?? v?.zh ?? '');

/* The level a story row plays in its game's series, by id: its own (a row that holds a level), else the series' `knob`
   read off the row's deal (五子棋's rival `ai`), else the key a `from` bundle names (砸寨's `lv`). null: no level of the list. */
function seriesLevelOf(spec, levels, row) {
  if (Array.isArray(row.levels) && row.levels.length) return (row.levels.find((l) => l.id === row.data?.level) ?? row.levels[0]).id;
  if (spec.knob) return levels.find((l) => spec.knob.every((k) => row.data?.[k] != null && l[k] === row.data[k]))?.id ?? null;
  return spec.from ? row.data?.lv ?? null : null;
}

/* A game's chips, [{ lv, n, name, tasks, cell? }]: `lv` the level a chip opens (null: the row plays whole), `n` the row it opens,
   `tasks` the story boards that play it. `mine`: the game's units in order — [row, n] for a row of games.json, [null, n, cell] for
   a story board no row names (its cell of the levels table, story-cell.mjs; played on the game's door `n`, named by its task:
   `titleOf`); a kit's own rows first, then the story's in the book's order. `told(row)`: a row the story plays (huiOfRow). A
   series gives its levels in its own order; a story board of the game that is none of them, and a row's own levels the series
   does not list, are chips after them. */
/* A kit's own row whose levels are all the story's or a place's (守家 since 2026-12-14: no 游戏厅 ladder of its own) — its levels are
   chips by their cells, the row itself none. */
const storyOnly = (row) => !row.task && Array.isArray(row.levels) && row.levels.length > 0 && row.levels.every((l) => l.story || l.realm);
function chipsOf(reg, id, mine, kit, lang, told, titleOf, levelName) {
  const chips = [];
  const add = (chip) => {
    const same = chip.lv != null ? chips.find((c) => c.lv === chip.lv) : null;
    if (same) same.tasks.push(...chip.tasks); else chips.push(chip);
  };
  const taskOf = ([row, , cell]) => (cell ? cell.story.task : row.task);
  const isTold = (u) => Boolean(u[2]) || told(u[0]);
  const cellChip = ([, n, cell]) => ({ lv: cell.lv ?? null, n, name: nameOf(titleOf(cell.story.task), lang), tasks: [cell.story.task], cell });
  const spec = reg.series?.[id];
  if (!spec) {
    for (const u of mine) {
      const [row, n, cell] = u;
      if (cell) { add(cellChip(u)); continue; }
      const own = arcadeLevels(reg, row, needsKit(reg, row) ? kit : null, lang);
      const tasks = told(row) ? [row.task] : [];
      if (own.length) for (const l of own) add({ lv: l.lv, n, name: l.name, tasks: [...tasks] });
      else if (!storyOnly(row)) add({ lv: null, n, name: nameOf(row.name, lang), tasks });
    }
    return chips;
  }
  const entries = seriesLevels({ games: reg }, id);
  const mainN = (mine.find(([r]) => r && !r.task) ?? mine.find(([r]) => r && !told(r)) ?? mine.find(([r]) => r))[1]; // the game's own door, else a row off the story
  // a `kit` series lists its levels by id: their names are the kit file's
  const body = (level) => (spec.kit ? kit?.levels?.find((l) => l.id === level.id) ?? level : level);
  for (const { level, row } of entries) add({ lv: level.id, n: mainN, name: nameOf(body(level).title ?? body(level).name, lang) || levelName(id, level.id) || level.id, tasks: mine.filter(([r]) => r === row && told(r)).map(taskOf) });
  for (const u of mine.filter(isTold)) {
    if (chips.some((c) => c.tasks.includes(taskOf(u)))) continue;
    const [row, n, cell] = u;
    const lv = cell ? cell.lv ?? cell.level : seriesLevelOf(spec, entries.map((e) => e.level), row);
    const at = lv == null ? null : chips.find((c) => c.lv === lv);
    if (at) at.tasks.push(taskOf(u)); else add(cell ? cellChip(u) : { lv: null, n, name: nameOf(row.name, lang), tasks: [row.task] });
  }
  // A row off the story that holds levels of its own the series does not list (格斗's 切磋 bouts; 守墙关's kit: 山门, 药园, 兽潮)
  // keeps them, after the rest.
  // A `kit` series' row with none (守墙关's 山门 · 守墙: its `data.lv`) plays whole, as it did before the game had a series;
  // a row that names no level (撒豆布阵's 石室 practice: a place the series deals) is the series' chips, none of its own.
  for (const [row, n] of mine.filter((u) => !isTold(u))) {
    const own = (row.levels ?? (needsKit(reg, row) ? kit?.levels : null) ?? []).filter((x) => !x.story && !x.realm);
    for (const l of own) add({ lv: l.id, n, name: nameOf(l.title ?? l.name, lang) || l.id, tasks: [] });
    if (spec.kit && !own.length && (row.data?.lv ?? row.data?.level) != null) add({ lv: null, n, name: nameOf(row.name, lang), tasks: [] });
  }
  return chips;
}

/**
 * The tiles of the page, one a game id: { id, mechanic, row, n, levels: [{ lv, n, name, tasks, tags, cell? }], tasks, tags }.
 * `row` and `n` the game's own row (a kit's, else its first) — what a tap on its name opens. A game that is one fixed board
 * has no `levels`; the story boards that play it are `tasks`, their 回 `tags`. `levels`: the levels table (worlds/jiuding/
 * levels.json) — a story board its cell places on a game and no row of the game names is a chip of that game (story-cell.mjs
 * storyCells: Hanli 2026-12-09, 「只改动图谱表就能加进去」), named by its task's title (`taskOf(task id)`: the task). A row naming a
 * task is the story's only where the cell places that task on its game, or the task's `alt` plays it there (讲堂's 结印).
 * `keep(row, place)` narrows the rows (the player's arcade lists only what plays alone); `test` picks the builder's
 * experiments instead of leaving them out. `levelName(game, level id)`: the name of a series level the registry names nowhere (砸寨's
 * rungs: their words are the kit bundle's, `from`) — the page reads the levels table's row (the default), tools/levels-table.mjs
 * reads the bundle and writes it there (`--check` fails when it is stale).
 */
export function gameTiles(reg, { table, kits = {}, levels = null, taskOf = () => null, lang = 'zh', keep = () => true, test = false, levelName = null } = {}) {
  const tableName = (game, lv) => levels?.levels?.find((r) => r.id === `${game}.${lv}`)?.name?.[lang] ?? null;
  const byId = new Map();
  reg.games.forEach((row, n) => {
    if (!listedRow(row) || Boolean(row.test) !== test || !keep(row, n)) return;
    if (!byId.has(row.id)) byId.set(row.id, []);
    byId.get(row.id).push([row, n]);
  });
  const cells = test ? [] : storyCells({ levels });
  const tagsOf = (tasks) => [...new Set(tasks.map((t) => huiOfTask(table, t)).filter(Boolean))].sort((a, b) => table.list.indexOf(a) - table.list.indexOf(b)).map(huiTag);
  const order = (u) => { const h = u[2] ? huiOfTask(table, u[2].story.task) : huiOfRow(table, u[0]); return h ? table.list.indexOf(h) : -1; };
  // within a 回, the book's reading order (Hanli 2026-12-14, 守家: 「前面的对应剧情前面的章节」)
  const seat = (u) => seatOfTask(table, u[2] ? u[2].story.task : u[0]?.task);
  const byBook = (a, b) => order(a) - order(b) || seat(a) - seat(b);
  const placed = (r) => {
    const cell = storyCellOf({ levels }, r.task);
    return !cell || cell.game === r.id || (taskOf(r.task)?.alt ?? []).some((a) => a.game === r.id);
  };
  return [...byId].map(([id, rows]) => {
    const told = (r) => Boolean(huiOfRow(table, r)) && placed(r);
    const ranked = [...rows.filter(([r]) => !told(r)), ...rows.filter(([r]) => told(r)).sort(byBook)];
    const [row, n] = ranked.find(([r]) => !r.task) ?? ranked[0];
    const named = new Set(rows.map(([r]) => r.task).filter(Boolean));
    const story = [...rows.filter(([r]) => told(r)), ...cells.filter((c) => c.game === id && !named.has(c.story.task)).map((c) => [null, n, c])];
    // the game's own rows first, then the story in the book's order, then the boards a place deals beside it (a daily, a hosted practice)
    const own = rows.filter(([r]) => !told(r) && !r.task), beside = rows.filter(([r]) => !told(r) && r.task);
    const mine = [...own, ...story.sort(byBook), ...beside];
    const chips = chipsOf(reg, id, mine, kits[id] ?? null, lang, told, (t) => taskOf(t)?.title ?? null, levelName ?? tableName);
    const whole = chips.length === 1 && chips[0].lv == null && !chips[0].cell; // one board that opens whole: the game itself, not a level of it
    return {
      id, mechanic: row.mechanic ?? '', row, n,
      levels: whole ? [] : chips.map((c) => ({ ...c, tags: tagsOf(c.tasks) })),
      tasks: whole ? chips[0].tasks : [], tags: whole ? tagsOf(chips[0].tasks) : [],
    };
  });
}

/** What a tile counts for in its type: its levels, or 1 for a board that opens whole. */
export const tileWeight = (t) => Math.max(1, t.levels.length);
