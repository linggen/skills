import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseScale } from '../scripts/state.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { seriesLevels, seriesOf } from '../scripts/rules/series.mjs';
import { beastOpen } from '../scripts/rules/reveal.mjs';
import { playTo } from '../scripts/rules/progress.mjs';

const content = loadContent(), now = new Date(2026, 11, 9);
const scale = phaseScale(content), rank = id => scale.findIndex(p => p.id === id);
// 古's story slots of 撒豆布阵 and 守墙关 each play one fixed level of the game's ladder, in the book's order, low to high (Hanli
// 2026-12-15: 「前面的关卡给前面的剧情用」; tools/story-ladder.mjs writes them). 今's slots (沈芒's phone) stay the series'.
for (const game of ['sadoushou', 'shouqiang']) test(`${game}: story ladder is fixed, increasing and legal`, () => {
  const spec = seriesOf(content, game);
  const slots = content.levels.levels.filter(r => r.game === game && r.story && !r.story.cut && r.lv && r.lv !== r.level);
  assert.ok(slots.length >= 10, `${game}: ${slots.length} slots`);
  const ladder = seriesLevels(content, game).filter(x => !spec.lanes || spec.lanes[slots[0].story.task].includes(x.row?.task ?? x.level.lane)).map(x => x.level).sort((a,b) => rank(a.grade)-rank(b.grade) || a.score-b.score || a.id.localeCompare(b.id));
  const positions = slots.map(r => ladder.findIndex(l => l.id === r.lv));
  // a slot never marks the ladder level it plays as the story's: a marked level leaves the 游戏厅's ladder and the 兽潮 and casts
  // the simple 结印 set (tools/levels-table.mjs kitWrites; 2026-12-15 it had marked 21 of them)
  const kit = JSON.parse(readFileSync(new URL(`../worlds/jiuding/levels/${game}.json`, import.meta.url), 'utf8'));
  for (const id of new Set(slots.map(r => r.lv))) assert.ok(!kit.levels.find(l => l.id === id)?.story, `${id}: marked as the story's`);
  assert.equal(positions[0], 0);
  assert.ok(positions.every((p,i) => p >= 0 && (!i || p > positions[i-1])), `${game}: ${positions}`);
  for (const slot of slots) {
    const state = playTo(content, newState(content, 'zh', now), slot.story.scene, { now }).state;
    const task = content.tasks.tasks.find(t => t.id === slot.story.task);
    assert.equal(dealOf(content, task, state, now).deal.lv, slot.lv, slot.id);
    const row = content.levels.levels.find(r => r.id === `${game}.${slot.lv}`);
    if (spec.shown === 'beasts') for (const beast of row.uses?.beasts ?? []) assert.ok(beastOpen(content, state, beast), `${slot.id}: ${beast}`);
  }
  // no slot plays a level above its scene (the realm lock: tools/story-ladder.mjs); the levels past the last slot are the
  // 秘境's and the 游戏厅's (守墙关's last slot is 古八's 黑松岭, so 古九's 漳水 levels are none of the story's)
});
