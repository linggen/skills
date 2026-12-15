import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseScale } from '../scripts/state.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { seriesLevels, seriesOf } from '../scripts/rules/series.mjs';
import { beastOpen } from '../scripts/rules/reveal.mjs';
import { playTo } from '../scripts/rules/progress.mjs';

const content = loadContent(), now = new Date(2026, 11, 9);
const scale = phaseScale(content), rank = id => scale.findIndex(p => p.id === id);
for (const game of ['sadoushou', 'shouqiang', 'fighter']) test(`${game}: story ladder is fixed, increasing and legal`, () => {
  const spec = seriesOf(content, game);
  const slots = content.levels.levels.filter(r => r.game === game && r.deal === 'series' && !r.story.cut);
  const ladder = seriesLevels(content, game).filter(x => !spec.lanes || spec.lanes[slots[0].story.task].includes(x.row?.task ?? x.level.lane)).map(x => x.level).sort((a,b) => rank(a.grade)-rank(b.grade) || a.score-b.score || a.id.localeCompare(b.id));
  const positions = slots.map(r => ladder.findIndex(l => l.id === r.lv));
  assert.equal(positions[0], 0);
  assert.ok(positions.every((p,i) => p >= 0 && (!i || p > positions[i-1])), `${game}: ${positions}`);
  for (const slot of slots) {
    const state = playTo(content, newState(content, 'zh', now), slot.story.scene, { now }).state;
    const task = content.tasks.tasks.find(t => t.id === slot.story.task);
    assert.equal(dealOf(content, task, state, now).deal.lv, slot.lv, slot.id);
    const row = content.levels.levels.find(r => r.id === `${game}.${slot.lv}`);
    if (spec.shown === 'beasts') for (const beast of row.uses?.beasts ?? []) assert.ok(beastOpen(content, state, beast), `${slot.id}: ${beast}`);
  }
  const last = slots.at(-1), state = playTo(content, newState(content, 'zh', now), last.story.scene, { now }).state;
  const legal = l => spec.shown !== 'beasts' || (content.levels.levels.find(r => r.id === `${game}.${l.id}`)?.uses?.beasts ?? []).every(b => beastOpen(content, state, b));
  assert.equal(last.lv, ladder.filter(legal).at(-1).id);
});
