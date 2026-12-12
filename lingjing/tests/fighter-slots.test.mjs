// 格斗's two 心魔 story slots (step 4, 2026-12-12 — review fighter-doufa.md § 4.3; Hanli: 「主线跟原著一样，分支可以加」). The book
// plays no bout on either page — wm-mingpai ¶3 is the shaking after his first kill (「手是干脆的。抖是后来的事」), 09-shijie ¶1 a
// thought (「要是我也过不去呢」) — so each is a branch slot (levels.json `deal: "series"`, story-cell.mjs dealtBySeries) that the ONE
// series dealer deals from the shadows lane (games.json `series.fighter.lanes`) by his realm. Locked here:
//   - who deals: both slots are 'branch', each its own lane, and that lane is the shadows';
//   - every slot, at every phase from 零 to 筑基, is dealt a 心魔 in his window (or, past the top, the highest under him) —
//     never a 切磋 rung, never nothing (rules/series.mjs branchLevel's fallback stays in the lane).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { branchLevel, dealerOf, seriesLevels, seriesOf } from '../scripts/rules/series.mjs';
import { dealtBySeries, storyCells } from '../scripts/story-cell.mjs';

const content = loadContent(), NOW = new Date(2026, 11, 12, 10);
const scale = phaseScale(content), at = (id) => scale.findIndex((p) => p.id === id);
const spec = seriesOf(content, 'fighter');
const shadows = seriesLevels(content, 'fighter').filter((x) => spec.lanes['mijing-xinmo'].includes(x.row.task)).map((x) => x.level);
const slots = storyCells(content).filter((c) => c.game === 'fighter' && dealtBySeries(c));
const taskOf = (id) => content.tasks.tasks.find((t) => t.id === id);
function saveAt(P) {
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier);
  let step = 0; while (step < tier.thresholds.length && phaseAt(content, tier.id, step) !== P) step += 1;
  return { ...newState(content, 'zh', NOW), tier: tier.id, step, seed: `slot-${P}` };
}

test('who deals: the two 心魔 pages are branch slots of the shadows lane; every other 格斗 story cell plays its own bout', () => {
  assert.deepEqual(slots.map((c) => c.story.task).sort(), ['mingpai-xinmo', 'qulao-xinmo']);
  for (const c of slots) {
    assert.equal(dealerOf(content, taskOf(c.story.task)), 'branch', c.id);
    assert.deepEqual(spec.lanes[c.story.task], spec.lanes['mijing-xinmo'], `${c.id}: the shadows' lane`);
    assert.match(taskOf(c.story.task).title.zh, /· 岔路$/, `${c.id}: a side path's title`);
  }
  for (const c of storyCells(content).filter((x) => x.game === 'fighter' && !dealtBySeries(x))) assert.equal(dealerOf(content, taskOf(c.story.task)), 'story', c.id);
});

test('every slot at every phase from 零 to 筑基 is dealt a 心魔 in his window, its own name and lead — never a 切磋 rung', () => {
  for (let P = at('qi-zero'); P <= at('foundation-da'); P += 1) {
    const s = saveAt(P);
    for (const c of slots) {
      const deal = dealOf(content, taskOf(c.story.task), s, NOW).deal, L = deal.levels?.[0];
      assert.ok(L && shadows.some((l) => l.id === deal.lv), `${c.id} at ${scale[P].id}: ${deal.lv}`);
      assert.ok(at(L.grade) <= Math.max(P, at(shadows[0].grade)), `${c.id} at ${scale[P].id}: ${L.id} is ${L.grade}, above him`);
      assert.ok(at(L.grade) >= Math.min(P, at(shadows.at(-1).grade)) - 1, `${c.id} at ${scale[P].id}: ${L.id} is ${L.grade}, below his window`);
      assert.ok(L.name?.zh);
    }
  }
  // past the shadows' top the fallback stays in the lane (it once read the whole series, the 切磋 rungs too)
  for (const c of slots) assert.ok(shadows.includes(branchLevel(content, saveAt(scale.length - 1), 'fighter', { place: c.story.task, now: NOW })), c.id);
});

test('the fallback stays in the lane: shadows cut at 四重, a 筑基 save is dealt 四重, never the 切磋 rung of his realm', () => {
  const games = content.games.games.map((g) => (g.id === 'fighter' && g.task === 'mijing-xinmo' ? { ...g, levels: g.levels.slice(0, 4) } : g));
  const cut = { ...content, games: { ...content.games, games } }, s = saveAt(at('foundation-zhong'));
  assert.equal(branchLevel(cut, s, 'fighter', { place: 'qulao-xinmo', now: NOW }).id, 'xinmo-4');
});
