// The pools (worlds/jiuding/pools.json; lingjing/doc/design.md § The 图谱 · pools; Hanli 2026-12-09: 「需求是每次调整时代价最小, 尽量动态」):
// which levels a pool deals is an id list in one table, so putting a level into or out of a pool is one id. Here: the table's own shape,
// that a pool has one reader and no second copy elsewhere, and what a change of one id does. That every id is a row is
// tests/tupu-refs.test.mjs'.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { dealCell } from '../scripts/rules/mijing.mjs';
import { drawerEntries } from '../scripts/rules/drawer.mjs';
import { practicePairs } from '../scripts/rules/drawer-games.mjs';

const content = loadContent();
const P = content.pools, M = content.mijing;
const taskOf = (c, id) => c.tasks.tasks.find((t) => t.id === id);
const pools = Object.keys(P).filter((k) => !k.startsWith('_'));
const T0 = new Date(2026, 9, 20, 9, 0);
const withPools = (patch) => ({ ...content, pools: { ...P, ...patch } });
let saved = null;
function save() {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { saved ??= playTo(content, newState(content, 'zh', T0), 'wm-baishi', { now: T0 }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  return structuredClone(saved);
}
const boards = (c) => drawerEntries(c, save(), T0).filter((e) => e.kind === 'board').map((e) => e.task);

test('a 秘境 pool is the levels of one 守关 deal, a cell a 重, each id a level of the deal\'s own game; a deal names its pool, and holds no ladder of its own', () => {
  const named = M.deals.pool.filter((d) => d.lv_pool);
  // 守墙关's and 守家's rooms (撒豆's two lost theirs to their series, the 撒豆 rebuild 2026-12-11)
  assert.ok(named.length >= 2);
  for (const d of M.deals.pool) {
    assert.equal(d.lv, undefined, `${d.id}: a deal's \`lv\` lives in its pool (lv_pool), never in the row`);
    if (!d.lv_pool) continue;
    assert.equal(d.lv_pool, `mijing.${d.room}.${d.id}`, `${d.id}: the pool is named for its room and deal`);
    const cells = P[d.lv_pool];
    assert.ok(Array.isArray(cells), `${d.id}: no pool ${d.lv_pool}`);
    assert.equal(cells.length, M.tiers.length, `${d.lv_pool}: a cell a 重`);
    const game = taskOf(content, d.task)?.game;
    // …unless its series deals only the story's side paths (`places: false`: 守家's branch ladder), and its 秘境 room keeps its own
    assert.ok(!content.games.series?.[game] || content.games.series[game].places === false, `${d.id}: a game with a series deals by his realm, it has no pool`);
    for (const cell of cells) for (const id of [cell].flat()) assert.ok(typeof id === 'string' && id.startsWith(`${game}.`), `${d.lv_pool}: ${id} is not a level of ${game}`);
    assert.ok(cells.every((c) => (Array.isArray(c) ? c.length : 1)), `${d.lv_pool}: an empty cell`);
  }
  // …and every pool is read by something: a 秘境 pool by its one deal, the drawer's by the drawer.
  for (const k of pools) assert.ok(k.startsWith('drawer.') || named.some((d) => d.lv_pool === k), `${k}: no deal reads this pool`);
  assert.equal(new Set(named.map((d) => d.lv_pool)).size, named.length, 'a pool is one deal\'s');
});

test('a level changed in a pool is the level a room is dealt; a list in a cell is drawn by the run\'s seed', () => {
  const d = M.deals.pool.find((x) => x.lv_pool === 'mijing.guan.shoulu'), cells = structuredClone(P[d.lv_pool]);
  assert.equal(dealCell(content, d, 'lv', 1, 'k'), cells[0].replace('shoulu.', ''));
  cells[0] = 'shoulu.mijing-2';
  assert.equal(dealCell(withPools({ [d.lv_pool]: cells }), d, 'lv', 1, 'k'), 'mijing-2');
  cells[0] = ['shoulu.mijing-1', 'shoulu.mijing-2', 'shoulu.mijing-3'];
  const seen = new Set(Array.from({ length: 40 }, (_, i) => dealCell(withPools({ [d.lv_pool]: cells }), d, 'lv', 1, `seed-${i}`)));
  assert.deepEqual([...seen].sort(), ['mijing-1', 'mijing-2', 'mijing-3']);
  assert.equal(dealCell(content, M.deals.pool.find((x) => !x.lv_pool), 'lv', 1, 'k'), null, 'a deal with no pool deals no level: its series does');
  assert.equal(dealCell(content, d, 'lv', 99, 'k'), dealCell(content, d, 'lv', 9, 'k'), 'past the last 重, the last cell');
});

test('the drawer\'s practice pool: boards that are practice boards by what they are, each hosted by a place, once', () => {
  const ids = P['drawer.practice'];
  assert.ok(ids.length >= 5); // trimmed 2026-12-15: the 其他 games out, the ladders in `drawer.ladders` (rules/ladder.mjs)
  assert.equal(new Set(ids).size, ids.length, 'a board once');
  const hosted = new Set(practicePairs(content).map(([id]) => id));
  for (const id of ids) {
    const t = taskOf(content, id);
    assert.ok(t, `${id}: no such task`);
    assert.ok(t.kind === 'board' && t.hosted, `${id}: a practice board is a hosted board`);
    for (const f of ['stall', 'shouchao', 'qiecuo', 'kao', 'mijing']) assert.ok(!t[f], `${id}: ${f} — another kind's board, dealt its own way`);
    assert.ok(t.cut || hosted.has(id), `${id}: no place hosts it, so the drawer never deals it`);
  }
});

test('a board put into or out of the drawer pool is dealt, or not, wherever its places are open; its places keep hosting it', () => {
  const B = 'chaifang-huangshulang', was = boards(content);
  assert.ok(was.includes(B), `${B} dealt: ${was}`);
  const without = boards(withPools({ 'drawer.practice': P['drawer.practice'].filter((id) => id !== B) }));
  assert.deepEqual(without, was.filter((id) => id !== B), 'one id out: that board out, no other moved');
  const hosts = Object.values(content.places).flatMap((f) => f.places).filter((p) => (p.has?.games ?? []).includes(B) || (p.has?.games_pool?.from ?? []).includes(B));
  assert.ok(hosts.length >= 1, `${B} still stands in its places: the pool does not move a board off the map`);
  assert.deepEqual(boards(withPools({ 'drawer.practice': [] })), []);
  assert.deepEqual(practicePairs(withPools({ 'drawer.practice': [] })), []);
  assert.deepEqual(boards(withPools({ 'drawer.practice': [...P['drawer.practice'], 'no-such-board'] })), was, 'an id that is no task is dealt nothing');
});
