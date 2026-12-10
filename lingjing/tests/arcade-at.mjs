// Where the 游戏厅 lists and opens a story board, as the page does (arcade-catalog.js gameTiles, play-address.js): the board's
// cell in the levels table places it on its game; no games.json row need name it. For the tests that ask it of a task.
import fs from 'node:fs';
import { gameTiles, huiTable, kitIdsOf } from '../scripts/arcade-catalog.js';
import { playAddress } from '../scripts/play-address.js';
import { storyCellOf } from '../scripts/story-cell.mjs';
import { tablesOf } from '../scripts/tupu-catalog.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const reg = read('worlds/jiuding/games.json'), levels = read('worlds/jiuding/levels.json');
const tasks = new Map(tablesOf(reg).taskFiles.flatMap((f) => read(`worlds/jiuding/tasks/${f}.json`).tasks ?? []).map((t) => [t.id, t]));
export const arcadeOpts = {
  table: huiTable(read('story/jiuding-lu/book.json'), read('worlds/jiuding/levels/rhythm.json')),
  kits: Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`worlds/jiuding/levels/${id}.json`)])),
  levels, taskOf: (id) => tasks.get(id) ?? null,
};
const TILES = gameTiles(reg, arcadeOpts);

/** The 游戏厅's chip that a story board `task` plays — { game, lv, name, tags, cell? } — and what its address opens (`at`:
    { row, lv }), or null: no chip lists it. */
export function arcadeAt(task) {
  for (const t of TILES) {
    const chip = t.levels.find((l) => l.tasks.includes(task)) ?? (t.tasks.includes(task) ? { lv: null, n: t.n, name: t.row.name, tags: t.tags } : null);
    if (!chip) continue;
    const id = storyCellOf({ levels }, task)?.id;
    return { game: t.id, ...chip, at: id ? playAddress(reg, arcadeOpts, id) : null };
  }
  return null;
}
