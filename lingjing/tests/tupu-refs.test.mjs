// The 图谱's foreign keys (scripts/tupu-refs.mjs REFS, the one place one is written): every id a declared column cites is a row of
// the table it names — reported all at once, each with its file, column and row. Hanli 2026-12-09: 「可以, 按分表来做」.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { BEASTS as SHOULU_BEASTS } from '../scripts/games/shoulu/core.js';
import { LESSONS } from '../scripts/games/jieyin/lesson.js';
import { REFS, TABLES, brokenRefs } from '../scripts/tupu-refs.mjs';
import { entriesOf, readThings } from '../scripts/tupu-catalog.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const W = '../worlds/jiuding/';
const content = loadContent();
const kitFiles = fs.readdirSync(new URL(`${W}levels/`, import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
  .filter((id) => content.games.games.some((g) => g.id === id));
/* Every table as the game reads it: the world's files (content.mjs), each game's level file, 守家's beasts (its module's own
   table), 砸寨's level bundle (games.json series `from`), and the levels table. */
export const tupuSrc = () => ({
  items: content.items, cards: content.cards, creatures: content.creatures, games: content.games, tasks: content.tasks.tasks,
  scenes: Object.values(content.chapters).flatMap((ch) => Object.keys(ch.scenes)), places: Object.values(content.places).flatMap((f) => f.places.map((p) => p.id)), entries: entriesOf(readThings(content.games, (f) => read(`${W}${f}`)), content.games.tupu.order),
  kits: { ...Object.fromEntries(kitFiles.map((id) => [id, read(`${W}levels/${id}.json`)])), shoulu: { beasts: SHOULU_BEASTS }, zhazhai: read(`../${content.games.series.zhazhai.from}`) },
  tide: read(`${W}levels/tide.json`), rhythm: read(`${W}levels/rhythm.json`), mijing: content.mijing, pools: content.pools, jieyin: read(`${W}levels/jieyin.json`),
  levels: read(`${W}levels.json`), modes: { jieyin: LESSONS },
});

test('every id a table cites is a row of the table it names (tupu-refs.mjs REFS)', () => {
  const broken = brokenRefs(tupuSrc());
  assert.deepEqual(broken.map((b) => `${b.from} ${b.column} · ${b.row} → ${b.to} ${b.id}`), []);
});

test('every declared column reads values today, and names a table there is', () => {
  const src = tupuSrc();
  for (const r of REFS) {
    assert.ok(r.to in TABLES || r.to === 'game-level', `${r.from} ${r.column}: no table ${r.to}`);
    const n = r.rows(src).flatMap(([, v]) => (Array.isArray(v) ? v : v == null ? [] : [v])).length;
    assert.ok(n > 0, `${r.from} ${r.column}: reads nothing — a column renamed under it?`);
  }
});

test('a planted bad id is reported, with its file, column and row', () => {
  const src = structuredClone(tupuSrc());
  src.entries.find((c) => c.id === 'gong').items.push('no-such-item');
  src.levels.levels.find((r) => r.story_uses).story_uses.push('no-such-entry');
  src.levels.levels.find((r) => r.story?.task === 'masan-zaotai').story.scene = 'no-such-scene'; // where the story plays it: its cell
  src.kits.sadoushou.levels.find((l) => l.id === 'zaotai').waves.push(['no-such-beast', 3]);
  src.tasks.find((t) => t.id === 'masan-zaotai').deal.lv = 'no-such-level';
  src.levels.levels[0].uses = { ...src.levels.levels[0].uses, clues: ['no-such-clue'] };
  src.pools['mijing.guan.shoulu'][3] = 'shoulu.no-such-level';
  src.pools['drawer.practice'].push('no-such-board');
  src.mijing.deals.pool.find((p) => p.lv_pool).lv_pool = 'no-such-pool';
  const broken = brokenRefs(src).map((b) => `${b.column}:${b.id}`);
  assert.deepEqual(broken.sort(), ['deal.lv:sadoushou.no-such-level', 'deals.pool.lv_pool:no-such-pool', 'drawer.practice:no-such-board', 'items:no-such-item', 'mijing.*:shoulu.no-such-level', 'story.scene:no-such-scene', 'story_uses:no-such-entry', 'uses.clues:no-such-clue', 'waves:sadoushou.no-such-beast'].sort());
});

test('a tombstone (a task or registry row `cut`) keeps the ids it had; it is not checked', () => {
  const src = structuredClone(tupuSrc());
  const cut = src.tasks.find((t) => t.cut && typeof t.game === 'string' && !src.games.games.some((g) => g.id === t.game));
  assert.ok(cut, 'a cut task names a game since removed');
  assert.deepEqual(brokenRefs(src), []);
});
