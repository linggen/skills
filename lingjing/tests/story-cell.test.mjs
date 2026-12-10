// One place says where the story plays a board: its cell in the levels table (scripts/story-cell.mjs storyCellOf — the 图谱's
// step 4, doc/design.md § The 图谱: the game's data tables; Hanli 2026-12-09: 「需求是每次调整时代价最小, 尽量动态」). games.json's
// live rows say nothing of a place (content.mjs lints a `scene` or `hui` on one); this file holds the code to it: a reader of a
// games.json row's `scene`, `hui` or `group`, or one that finds a row by its `task`, fails here unless it is one of the sites
// below, each with why it is not a second reader of a story board's place.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { cellLevelOf, storyCellOf, storyCells } from '../scripts/story-cell.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const files = [];
const walk = (d) => {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) { if (!/vendor|node_modules|games\/zhazhai$|tools\/zhazhai$/.test(p)) walk(p); } else if (/\.m?js$/.test(f.name) && !f.name.includes('.min.')) files.push(p);
  }
};
walk(path.join(ROOT, 'scripts'));
walk(path.join(ROOT, 'tools'));

/* A lambda over games.json's rows (a line naming the registry: games, reg, registry, …) that reads the row's place, or finds a
   row by its task. */
const READ = /\b(?:games|reg|registry|REG|gamesDoc|all)\b[^\n]*?\(\s*\(?\s*(\w+)\s*\)?\s*=>[^\n]*?\b\1\??\.(scene|hui|group|task)\b/g;
/* file → { field: count } of the sites that are not a second reader, each with its reason. */
const ALLOWED = {
  // off the story: a kit's own row (no task), a place's board, a series held to its rows' tasks (心魔's room, 山门's 捉虫)
  'scripts/games/fuqin.js': { task: 1 },
  'scripts/games/jinchat.js': { task: 1 },
  'scripts/games/taiko.js': { task: 1 },
  'scripts/series-levels.mjs': { task: 1 },
  'scripts/rules/look.mjs': { task: 2 }, // dealOf, after storyRowOf: a board the story does not place (or history's), else the game's own row (no task)
  'scripts/rules/playpay.mjs': { task: 1 }, // rowsFor: a board no cell places, or history's
  'tools/board-bots.mjs': { task: 2 }, // a place's board, after the cell
  'tools/td-story.mjs': { task: 1 }, // the hosted practice boards (a place's)
  'tools/art-packs.mjs': { task: 1 }, // a place's board by the rows naming it, after the cell
  'tools/play-human.mjs': { task: 1 }, // a place's board, after the cells
  'scripts/tupu-refs.mjs': { task: 2, scene: 1 }, // the ref check of the rows' own `task` column; `scene` of games.json `tupu.beside` (a small game's card, no games row)
  'tools/numbers.mjs': { hui: 3 }, // `hui` x3: an item's met list, no row
  'tools/arcade-rhythm.mjs': { task: 1 }, // a kit's own row (no task)
};

test('no second reader of a story board\'s place: games.json rows are read for it only at the allowed sites', () => {
  const found = {};
  for (const f of files) {
    const rel = path.relative(ROOT, f);
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) for (const m of line.matchAll(READ)) {
      (found[rel] ??= {})[m[2]] = (found[rel][m[2]] ?? 0) + 1;
    }
  }
  for (const [rel, fields] of Object.entries(found)) {
    for (const [field, n] of Object.entries(fields)) {
      assert.ok(n <= (ALLOWED[rel]?.[field] ?? 0), `${rel} reads a games.json row's \`${field}\` ${n}× (allowed ${ALLOWED[rel]?.[field] ?? 0}): ask scripts/story-cell.mjs storyCellOf`);
    }
  }
  // …and no allowance outlives its site: a reader removed takes its line here with it
  for (const [rel, fields] of Object.entries(ALLOWED)) for (const [field, n] of Object.entries(fields)) assert.equal(found[rel]?.[field] ?? 0, n, `${rel}: ${field} allowed ${n}×, found ${found[rel]?.[field] ?? 0}`);
});

test('the lock catches a new reader', () => {
  const probe = ["const s = content.games.games.find((g) => g.task === id)?.scene;", 'const h = reg.games.filter(r => r.hui);'];
  assert.deepEqual(probe.map((l) => [...l.matchAll(READ)].map((m) => m[2])), [['task'], ['hui']]);
});

test('storyCellOf: every live cell of the table, by its task; a tombstone only where no live cell places the task; null off the story', () => {
  const content = loadContent();
  for (const cell of storyCells(content)) assert.equal(storyCellOf(content, cell.story.task), cell);
  assert.equal(storyCellOf(content, 'yaoyuan-zhuochong'), null, 'a place\'s board');
  assert.equal(storyCellOf(content, 'no-such-task'), null);
  const tombRow = { id: 'a.x', game: 'a', story: { task: 't', scene: 's', cut: '2026-12-09' } }, tomb = { levels: { levels: [tombRow] } };
  assert.equal(storyCellOf(tomb, 't').id, 'a.x');
  const both = { levels: { levels: [tombRow, { id: 'b.y', game: 'b', story: { task: 't', scene: 's' } }] } };
  assert.equal(storyCellOf(both, 't').id, 'b.y', 'the live cell wins');
  // a cell's level held in its game's row (an in-row game) — none for a kit's level dealt by `lv`
  assert.equal(cellLevelOf(content, storyCellOf(content, 'masan-taunt'))?.level.id, 'renzi-dash');
  assert.equal(cellLevelOf(content, storyCellOf(content, 'cave-fire')), null);
});

test('Hanli\'s case: one edit of levels.json moves a board — the 游戏厅 lists it under its new game, its address plays it there, the lint stays clean; a row that only points at a cell is refused', async () => {
  // 「比如我要你在古7某处加一个小游戏, 你能只改动图谱表就能加进去」 (2026-12-09): 上崖 (cliff-shangya, 几何冲刺) swapped onto 撒豆布阵's level.
  const { lint } = await import('../scripts/content.mjs');
  const { gameTiles, huiTable, kitIdsOf } = await import('../scripts/arcade-catalog.js');
  const { playAddress } = await import('../scripts/play-address.js');
  const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
  const content = loadContent(), reg = content.games, levels = content.levels;
  const from = levels.levels.find((r) => r.story?.task === 'cliff-shangya'), id = 'sadoushou.zl-cliff-shangya';
  const cell = { id, game: 'sadoushou', level: 'zl-cliff-shangya', lv: 'zl-cliff-shangya', story: { task: 'cliff-shangya', scene: from.story.scene, ...(from.story.at != null ? { at: from.story.at } : {}) } };
  const moved = { ...levels, levels: [...levels.levels.map((r) => (r === from ? (({ story, ...x }) => x)(r) : r)), cell] };
  const table = huiTable(read('../story/jiuding-lu/book.json'), read('../worlds/jiuding/levels/rhythm.json'));
  const kits = Object.fromEntries(kitIdsOf(reg).map((k) => [k, read(`../worlds/jiuding/levels/${k}.json`)]));
  const opts = { table, kits, levels: moved, taskOf: (t) => content.tasks.tasks.find((x) => x.id === t) };
  const where = gameTiles(reg, opts).flatMap((t) => t.levels.filter((l) => l.tasks.includes('cliff-shangya')).map((l) => `${t.id}.${l.lv}`));
  assert.deepEqual(where, [id], 'listed once, under its new game');
  const at = playAddress({ ...reg }, opts, id);
  assert.deepEqual([at.row.id, at.lv], ['sadoushou', 'zl-cliff-shangya']);
  assert.deepEqual(lint({ ...content, levels: moved }), []);
  // a row that says only what the cell and the task say is refused
  const task = content.tasks.tasks.find((t) => t.id === 'cliff-shangya');
  const pointer = { id: 'sadoushou', mechanic: '塔防', task: 'cliff-shangya', stars: 3, name: task.title, data: { lv: 'zl-cliff-shangya' } };
  const games = { ...reg, games: [...reg.games, pointer] };
  assert.deepEqual(lint({ ...content, games, levels: moved }).filter((p) => p.includes('only points at its cell')), ['games sadoushou/cliff-shangya: only points at its cell (levels.json places it, named by its task): delete the row']);
});
