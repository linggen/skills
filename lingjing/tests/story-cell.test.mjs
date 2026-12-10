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
  'scripts/rules/look.mjs': { task: 2 }, // dealOf, after storyRowOf: a board the story does not place
  'scripts/rules/playpay.mjs': { task: 1 }, // rowsFor: a board no cell places, or history's
  'tools/board-bots.mjs': { task: 2 }, // a place's board, after the cell
  'tools/td-story.mjs': { task: 1 }, // the hosted practice boards (a place's)
  'tools/art-packs.mjs': { task: 1 }, // a place's board by the rows naming it, after the cell
  'tools/play-human.mjs': { task: 1 }, // a place's board, after the cells
  'scripts/tupu-refs.mjs': { task: 2 }, // the ref check of the rows' own `task` column
  'tools/numbers.mjs': { task: 1, hui: 3 }, // a row per board, its scene its cell's (boardScene); `hui` x3: an item's met list, no row
  // the 游戏厅's `n=` address of a board — its row's place in games.json (waiting on the addressing decision) — and a kit's own row
  'tools/arcade-rhythm.mjs': { task: 2 },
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
