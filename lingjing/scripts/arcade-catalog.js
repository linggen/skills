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

/* ── 回 ── */

/* The book's 回, built from bookEntries — never a list of 回 kept here — and the 回 each story board is played in, read off the
   节奏 table (worlds/jiuding/levels/rhythm.json, generated from the levels table's cells by tools/arcade-rhythm.mjs: a section a
   回, labelled as book-order.js labels it, 「第七回」, 「今 · 三」). Read in the order the 游戏厅 lists them: line by line, in the
   order the book first opens each (the 古 line 古1…古9, then the 今 line 今1…今4, then 未 · 序), each in its own order. The
   book's own order interleaves the lines; the list does not. */
export function huiTable(book, rhythm) {
  const entries = bookEntries(book).filter((h) => h.volume), lines = [...new Set(entries.map((h) => h.line))];
  const list = entries.sort((a, b) => lines.indexOf(a.line) - lines.indexOf(b.line) || a.n - b.n);
  const byLabel = new Map(list.map((h) => [h.label.zh, h])), byTask = new Map();
  for (const c of rhythm?.chapters ?? []) for (const s of c.huis ?? []) for (const it of s.items ?? []) {
    const h = byLabel.get(s.label?.zh);
    if (it.kind === 'board' && h && !byTask.has(it.id)) byTask.set(it.id, h);
  }
  return { list, byLabel, byTask };
}
/** The 回 a story board (a task) is played in (the 节奏 table's), or null: no board of the story. */
export const huiOfTask = (table, task) => (task ? table.byTask.get(task) ?? null : null);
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

/** A row the page lists: not replaced by another game, not cut. */
export const liveRow = (g) => !g.replaced && !g.cut;
/* THE ONE PLACE that decides what the player's 游戏厅 (a player who cleared a 卷, ?player=1) lists: a row that plays on its own, as
   a board — not a stage row (it needs a seeded save), not a builder's test (games.json `test`), not a replaced row, and a board
   module of its own (`exists`) that no model plays half of (`ai`: the module's `meta.ai`). The caller says what it knows of the
   module: the Mac page (arcade.js) loads it; the phone's build (linggen-mobile tool/lingjing_arcade.mjs) cannot load a browser
   module in node and reads the file and its `meta` text instead. Both ask here; tests/arcade-catalog.test.mjs holds it. */
export const playableRow = (g, { exists = false, ai = false } = {}) => !g.stage && !g.test && !g.replaced && Boolean(exists) && !ai;
/** The rows whose levels live in worlds/jiuding/levels/<id>.json: a kit's own row of the groups games.json `tupu.kit_groups` names
    (兽潮 · 主力 · 结印), or a `ladder`. */
const needsKit = (reg, row) => Array.isArray(row.ladder) || ((reg.tupu?.kit_groups ?? []).includes(row.group) && !row.levels && !reg.series?.[row.id]);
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

/* A game's chips, [{ lv, n, name, rows }]: `lv` the level a chip opens (null: the row plays whole), `n` the row it opens, `rows`
   the story rows (their places in the registry) that play it. `mine`: the game's rows [row, place], a kit's own first, then the
   story's in the book's order; `told(row)`: a row the story plays (huiOfRow). A series gives its levels in its own order; a story board of the game that is none of them,
   and a row's own levels the series does not list, are chips after them. */
function chipsOf(reg, id, mine, kit, lang, told) {
  const chips = [];
  const add = (chip) => {
    const same = chip.lv != null ? chips.find((c) => c.lv === chip.lv) : null;
    if (same) same.rows.push(...chip.rows); else chips.push(chip);
  };
  const spec = reg.series?.[id];
  if (!spec) {
    for (const [row, n] of mine) {
      const own = arcadeLevels(reg, row, needsKit(reg, row) ? kit : null, lang);
      const rows = told(row) ? [n] : [];
      if (own.length) for (const l of own) add({ lv: l.lv, n, name: l.name, rows });
      else add({ lv: null, n, name: nameOf(row.name, lang), rows });
    }
    return chips;
  }
  const entries = seriesLevels({ games: reg }, id);
  const mainN = (mine.find(([r]) => !r.task) ?? mine[0])[1];
  for (const { level, row } of entries) add({ lv: level.id, n: mainN, name: nameOf(level.title ?? level.name, lang) || level.id, rows: mine.filter(([r]) => r === row && told(r)).map(([, n]) => n) });
  for (const [row, n] of mine.filter(([r]) => told(r))) {
    if (chips.some((c) => c.rows.includes(n))) continue;
    const lv = seriesLevelOf(spec, entries.map((e) => e.level), row);
    const at = lv == null ? null : chips.find((c) => c.lv === lv);
    if (at) at.rows.push(n); else add({ lv: null, n, name: nameOf(row.name, lang), rows: [n] });
  }
  // A row off the story that holds levels of its own the series does not list (格斗's 切磋 bouts) keeps them, after the rest.
  for (const [row, n] of mine.filter(([r]) => !told(r))) {
    for (const l of (row.levels ?? []).filter((x) => !x.story && !x.realm)) add({ lv: l.id, n, name: nameOf(l.title ?? l.name, lang) || l.id, rows: [] });
  }
  return chips;
}

/**
 * The tiles of the page, one a game id: { id, mechanic, row, n, levels: [{ lv, n, name, rows, tags }], rows, tags }.
 * `row` and `n` the game's own row (a kit's, else its first) — what a tap on its name opens. A game that is one fixed board
 * has no `levels`; the story rows that play it are `rows`, their 回 `tags`. `keep(row, place)` narrows the rows (the player's
 * arcade lists only what plays alone); `test` picks the builder's experiments instead of leaving them out.
 */
export function gameTiles(reg, { table, kits = {}, lang = 'zh', keep = () => true, test = false } = {}) {
  const order = (n) => { const h = huiOfRow(table, reg.games[n]); return h ? table.list.indexOf(h) : -1; };
  const byId = new Map();
  reg.games.forEach((row, n) => {
    if (!liveRow(row) || Boolean(row.test) !== test || !keep(row, n)) return;
    if (!byId.has(row.id)) byId.set(row.id, []);
    byId.get(row.id).push([row, n]);
  });
  const tagsOf = (rows) => [...new Set(rows.map((n) => huiOfRow(table, reg.games[n])).filter(Boolean))].sort((a, b) => table.list.indexOf(a) - table.list.indexOf(b)).map(huiTag);
  return [...byId].map(([id, rows]) => {
    const told = (r) => Boolean(huiOfRow(table, r));
    const mine = [...rows.filter(([r]) => !told(r)), ...rows.filter(([r]) => told(r)).sort((a, b) => order(a[1]) - order(b[1]))];
    const [row, n] = mine.find(([r]) => !r.task) ?? mine[0];
    const chips = chipsOf(reg, id, mine, kits[id] ?? null, lang, told);
    const whole = chips.length === 1 && chips[0].lv == null; // one board that opens whole: the game itself, not a level of it
    return {
      id, mechanic: row.mechanic ?? '', row, n,
      levels: whole ? [] : chips.map((c) => ({ ...c, tags: tagsOf(c.rows) })),
      rows: whole ? chips[0].rows : [], tags: whole ? tagsOf(chips[0].rows) : [],
    };
  });
}

/** What a tile counts for in its type: its levels, or 1 for a board that opens whole. */
export const tileWeight = (t) => Math.max(1, t.levels.length);
