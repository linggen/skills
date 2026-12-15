// The 游戏厅 mirrors the story (Hanli 10-22, of 第二回's row: 「古2三个调息连起来了, 玩家会厌倦」 — 吹鹅毛 and 洗髓 stood under
// 第二回 though neither is played there). Since the 图谱's step 4 (doc/design.md § The 图谱: the game's data tables) one place
// says where a board is played: its cell in the levels table (scripts/story-cell.mjs storyCellOf). Every board a scene shows is
// a cell at that scene, every live cell's board is shown there, and a games.json row says nothing of a place: the 游戏厅's 回
// tags are read off the 节奏 table the cells make (levels/rhythm.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { storyCellOf, storyCells } from '../scripts/story-cell.mjs';

const reg = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8'));
const content = loadContent();
const scenes = Object.fromEntries(Object.values(content.chapters).flatMap((ch) => Object.values(ch.scenes)).map((sc) => [sc.id, sc]));
const boardsOf = (sc) => (sc?.show ?? []).filter((c) => c.card === 'board').map((c) => c.id);

test('every live cell\'s board is one its scene shows, and every board a scene shows is a cell at that scene', () => {
  for (const cell of storyCells(content)) assert.ok(boardsOf(scenes[cell.story.scene]).includes(cell.story.task), `${cell.id}: ${cell.story.scene} shows [${boardsOf(scenes[cell.story.scene])}], not ${cell.story.task}`);
  for (const sc of Object.values(scenes)) for (const id of boardsOf(sc)) assert.equal(storyCellOf(content, id)?.story.scene, sc.id, `${sc.id}: ${id}`);
});

test('no live games.json row says where the story plays it: no `scene`, `hui` or story group (the story\'s groups are history\'s)', () => {
  const storyGroups = new Set(reg.groups.map((g) => g.id).filter((id) => /^h\d|^jin$/.test(id)));
  for (const g of reg.games.filter((r) => !r.replaced && !r.cut)) {
    for (const k of ['scene', 'hui']) assert.ok(!(k in g), `${g.id}/${g.task}: writes ${k}`);
    assert.ok(!storyGroups.has(g.group), `${g.id}/${g.task}: in the story group ${g.group}`);
  }
});

// A row's own how-to (tupu-page.js howOf, 2026-10-22: 雪夜柴垛's tile said 「点虚线圈布符…选中银月」, the kit's, though the level
// has neither) is its story task's, word for word — one how-to for the board, in the story and the 游戏厅.
test('a 游戏厅 row that carries a how-to carries its task\'s', () => {
  for (const g of reg.games.filter((r) => r.how && !r.replaced)) { // a board the story gave to another kit (旧版) keeps the how it had
    const t = content.tasks.tasks.find((x) => x.id === g.task);
    assert.ok(t, `${g.id} ${g.task}: a task`);
    assert.deepEqual(g.how, t.how, `${g.id} ${g.task}: the task's how`);
  }
  // a kit level's own how-to (撒豆布阵's 火把围柴垛: no 大妖, the mirror's light) is read first; on a story board it is its task's
  for (const cell of storyCells(content)) {
    const kit = fs.existsSync(new URL(`../worlds/jiuding/levels/${cell.game}.json`, import.meta.url)) ? JSON.parse(fs.readFileSync(new URL(`../worlds/jiuding/levels/${cell.game}.json`, import.meta.url), 'utf8')) : null;
    const lv = kit?.levels?.find((l) => l.id === cell.lv);
    if (lv?.how) assert.deepEqual(lv.how, content.tasks.tasks.find((x) => x.id === cell.story.task)?.how, `${cell.id}: its level's how is its task's`);
  }
  assert.match(fs.readFileSync(new URL('../scripts/tupu-page.js', import.meta.url), 'utf8'), /how: howOf\(mod, row, lv != null \? opts\?\.kits\?\.\[id\]/);
});
