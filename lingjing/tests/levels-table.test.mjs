// The levels table (worlds/jiuding/levels.json, made by tools/levels-table.mjs): one row a level of every game the 图谱 lists, by a
// stable id `game.level` (tupu-catalog.js levelKey), each with its realm and where that realm came from. Hanli 2026-12-09:
// 「需求是每次调整时代价最小, 尽量动态」 · 「可以, 按分表来做」 · 「现阶段json就足够了」.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { huiTable, kitIdsOf } from '../scripts/arcade-catalog.js';
import { seriesLevels } from '../scripts/series-levels.mjs';
import { levelKey, realmScale, tablesOf, tupu, tupuContext } from '../scripts/tupu-catalog.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const W = '../worlds/jiuding/';
const reg = read(`${W}games.json`), book = read('../story/jiuding-lu/book.json'), table = huiTable(book, read(`${W}levels/rhythm.json`)), ladder = read(`${W}ladder.json`);
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`${W}levels/${id}.json`)]));
const file = read(`${W}levels.json`), levels = file.levels, byId = new Map(levels.map((r) => [r.id, r]));
const fights = read(`${W}levels/kapai.json`).fights;
const ctx = tupuContext({ reg, table, book, kits, tide: read(`${W}levels/tide.json`), rhythm: read(`${W}levels/rhythm.json`), clues: read(`${W}clues.json`), ladder,
  tasks: tablesOf(reg).taskFiles.flatMap((f) => read(`${W}tasks/${f}.json`).tasks ?? []), levels: file, fights: { fights } });
const model = tupu(ctx, { table, kits });
const cards = [...model.games.prime.flatMap((s) => s.games), ...model.games.other].flatMap((g) => g.cards);
const rank = new Map(realmScale(ladder).map((p) => [p.id, p.rank]));

test('levels.json is what tools/levels-table.mjs makes of today\'s data (regenerate it, never edit it)', () => {
  execFileSync(process.execPath, [new URL('../tools/levels-table.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' });
});

test('one row a level: ids unique, each `game.level`; every card of the 图谱\'s 游戏 view is one row, and every row a card', () => {
  assert.equal(byId.size, levels.length, 'ids unique');
  for (const r of levels) assert.equal(r.id, `${r.game}.${r.level}`, r.id);
  for (const c of cards) assert.ok(byId.has(c.id), `${c.game} ${c.k} ${c.name}: ${c.id}`);
  assert.deepEqual(levels.map((r) => r.id).filter((id) => !cards.some((c) => c.id === id)), [], 'a row no card shows');
  // two registry rows that play one level are one row (结印's 讲堂: the kit's lesson and the story's board; 今线's chat 617 twice)
  assert.ok(cards.length > levels.length);
});

test('levelKey: a level\'s own id in its game, else its task, else its chat, else the game', () => {
  assert.equal(levelKey('fighter', { lv: 'xinmo-3' }), 'fighter.xinmo-3');
  assert.equal(levelKey('sadoushou', { row: { task: 'masan-zaotai', data: { lv: 'zaotai' } } }), 'sadoushou.zaotai');
  assert.equal(levelKey('rain', { row: { task: 'rain-basins' } }), 'rain.rain-basins');
  assert.equal(levelKey('kapai', { foe: 'yezhu@mengshan' }), 'kapai.yezhu@mengshan');
  assert.equal(levelKey('haggle', { row: {} }), 'haggle.haggle');
  for (const id of ['sadoushou.zaotai', 'fighter.xinmo-3', 'shoulu.zl-year-kanlu', 'kapai.yezhu@mengshan']) assert.ok(byId.has(id), id);
});

test('a realm is a phase of the ladder or null, and says where it came from; null only where the data says nothing', () => {
  for (const r of levels) {
    assert.equal(r.realm === null, r.realm_by === null, r.id);
    if (r.realm) assert.ok(rank.has(r.realm), `${r.id}: ${r.realm}`);
    assert.ok([null, 'story', 'series', 'cap', 'road', 'beast'].includes(r.realm_by), `${r.id}: ${r.realm_by}`);
    if (r.realm === null) {
      assert.ok(!r.story && r.game !== 'kapai', `${r.id}: a story level or a 斗法 foe always has one`);
      assert.ok(!seriesLevels({ games: reg }, r.game).some((e) => e.level.id === r.level && e.level.grade), `${r.id}: a graded series level`);
    }
  }
  const n = (k) => levels.filter((r) => r.realm_by === k).length;
  console.log(`levels ${levels.length}: realm ${levels.filter((r) => r.realm).length} (story ${n('story')} · series ${n('series')} · cap ${n('cap')} · road ${n('road')} · beast ${n('beast')}), none ${n(null)}`);
  assert.ok(n('story') >= 140 && n('series') >= 80, 'every story level and every graded series level');
});

test('a story level\'s realm is written in the table itself (realm_by story): every live cell has one; games.json\'s live rows write none', () => {
  // A level met in two places keeps it too: 喂饼's four levels play as one board (its cell on bread.one), 讲堂's 结印 is the task's
  // camera `alt` (its cell on zhazhai.jiangtang).
  const celless = levels.filter((x) => x.realm_by === 'story' && !x.story).map((x) => x.id);
  assert.deepEqual(celless, ['bread.two', 'bread.stone', 'bread.gust', 'jieyin.jiangtang']);
  for (const r of levels.filter((x) => x.story?.task && !x.story.cut)) {
    assert.equal(r.realm_by, 'story', `${r.id}: a story level writes its realm`);
    assert.equal(r.story.hui, table.byTask.get(r.story.task)?.id ?? r.story.hui, `${r.id}: its 回 is the one the 节奏 table plays it in`);
  }
  assert.deepEqual(reg.games.filter((g) => 'realm' in g).map((g) => g.id), [], 'the realm is the table\'s');
});

test('a series level takes its grade (tools/series-grade.mjs)', () => {
  for (const r of levels.filter((x) => x.realm_by === 'series')) {
    const lv = seriesLevels({ games: reg }, r.game).find((e) => e.level.id === r.level)?.level ?? kits[r.game]?.levels?.find((l) => l.id === r.level);
    assert.equal(r.realm, lv?.grade, r.id);
  }
});

test('斗法: a row a foe of its picker — the story\'s five fights at their scene\'s cap, every beast of the pools where the road first meets it', () => {
  const foes = levels.filter((r) => r.game === 'kapai');
  assert.deepEqual(foes.map((r) => r.level), fights.map((f) => f.key), 'levels/kapai.json\'s fights, in its order');
  assert.equal(foes.filter((r) => r.story).length, 5);
  for (const r of foes) {
    assert.ok(r.realm, `${r.id}: graded`);
    assert.deepEqual(r.uses.creatures, [fights.find((f) => f.key === r.level).id], r.id);
    if (r.story) assert.equal(r.realm_by, 'cap', r.id);
    else assert.ok(r.pool?.id && ['road', 'beast'].includes(r.realm_by), r.id);
  }
  // a pool's beast is never graded under its own clue (野猪 · 犰狳 · 合窳 …: clues.json `creatures`)
  for (const r of foes.filter((x) => x.pool)) {
    const clue = ctx.ix.clues.find((c) => (c.creatures ?? []).includes(r.uses.creatures[0]));
    if (clue) assert.ok(rank.get(r.realm) >= rank.get(clue.realm), `${r.id}: ${r.realm} under ${clue.id}'s ${clue.realm}`);
  }
});

test('the 图谱 reads a level\'s realm from the table, and 斗法 lists every foe', () => {
  const kapai = model.games.prime.find((s) => s.mechanic === '斗法').games[0];
  assert.equal(kapai.cards.length, fights.length);
  assert.ok(kapai.cards.every((c) => c.realm), '斗法: no 待分级');
  for (const c of cards) assert.equal(c.realm?.id ?? null, byId.get(c.id).realm, c.id);
  const src = fs.readFileSync(new URL('../scripts/tupu-catalog.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /games\[[^\]]*\]\??\.realm\b/, 'no card reads games.json\'s realm: the table is the one place');
});

test('a cell is the source: a board swapped onto a level no card lists keeps its row (and its cell) through --write, every time', async () => {
  // 上崖 (cliff-shangya), 几何冲刺 since 10-28, swapped back onto the 撒豆布阵 level it was by the levels table alone (Hanli
  // 2026-12-09: 「你能只改动图谱表就能加进去」): the 游戏厅's cards do not list that level, so the cell must hold the row.
  const { table: make, writtenRows } = await import('../tools/levels-table.mjs');
  const w = writtenRows(), from = [...w.values()].find((r) => r.story?.task === 'cliff-shangya'), id = 'sadoushou.zl-cliff-shangya';
  assert.ok(!w.has(id), 'a level the table does not list');
  w.set(from.id, (({ story, ...r }) => r)(from));
  w.set(id, { id, game: 'sadoushou', level: 'zl-cliff-shangya', lv: 'zl-cliff-shangya', story: { task: 'cliff-shangya', scene: from.story.scene, ...(from.story.at != null ? { at: from.story.at } : {}) } });
  const once = make(w), again = make(new Map(once.levels.map((r) => [r.id, r])));
  for (const t of [once, again]) {
    const row = t.levels.find((r) => r.id === id);
    assert.equal(row?.story?.task, 'cliff-shangya');
    assert.equal(row.lv, 'zl-cliff-shangya');
    assert.equal(t.levels.filter((r) => r.story?.task === 'cliff-shangya').length, 1);
  }
  assert.deepEqual(again, once, 'a second write changes nothing');
});

test('a level placed in the story with no realm written takes its scene\'s cap (realm_by cap); one written by hand wins', async () => {
  // 图谱 step 5: adding a level is one row — its realm is where the story stands when he meets it (Claude 2026-12-09).
  const { table: make, writtenRows, capPhaseAt } = await import('../tools/levels-table.mjs');
  const w = writtenRows(), row = w.get('shoulu.shiao');
  assert.ok(row && !row.story, 'a level not yet in the story');
  w.set(row.id, { ...row, realm: undefined, realm_by: undefined, story: { task: 'yishui-new', scene: '09-yishui' } });
  const placed = make(w).levels.find((r) => r.id === 'shoulu.shiao');
  assert.equal(placed.realm, capPhaseAt('09-yishui'));
  assert.equal(placed.realm_by, 'cap');
  w.set(row.id, { ...w.get(row.id), realm: 'qi-zero', realm_by: 'story' });
  assert.equal(make(w).levels.find((r) => r.id === 'shoulu.shiao').realm, 'qi-zero', 'a hand-written realm wins');
});
