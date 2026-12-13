// 守家's branch ladder (the 守家 rebuild, 2026-12-11 — Hanli: 「原著故事是主线, 走一个分支岔路出去就是一个小游戏的场景」 · 「主线本身的小游戏,
// 就是lingjing里的游戏. 分支的游戏可以是游戏池里抽取的」): the story's long-stretch slots no longer paste one fixed board behind an unrelated
// scene; each is a branch slot (levels.json `deal: "series"`, story-cell.mjs dealtBySeries) that the ONE series dealer
// (rules/series.mjs levelFor → branchLevel) deals from the ladder (games.json `series.shoulu`, its `realm: branch` levels) by
// his realm. The main line's own boards stay the book's moments. Locked here:
//   - who deals: every branch slot is 'branch'; no board off the story deals the ladder (`places: false`);
//   - every slot, at every phase from 零 to 筑基, is dealt a level of the ladder in his window (or, past its top, the highest
//     under him) with its own name and lead — never nothing, never the old 「野猪来了」 paste;
//   - the ladder: each step one new thing, no repeat; every band from 零 to 筑基·小 holds a level; each won by the human hand,
//     lost by idle play.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { branchLevel, dealerOf, scenePhase, seriesLevels, seriesOf, seriesWon } from '../scripts/rules/series.mjs';
import { dealtBySeries, storyCells } from '../scripts/story-cell.mjs';
import { levelsFrom, sim } from '../scripts/games/shoulu/core.js';

const content = loadContent(), NOW = new Date(2026, 11, 11, 10);
const scale = phaseScale(content), at = (id) => scale.findIndex((p) => p.id === id);
const ladder = seriesLevels(content, 'shoulu').map((x) => x.level);
const slots = storyCells(content).filter((c) => c.game === 'shoulu' && dealtBySeries(c));
const taskOf = (id) => content.tasks.tasks.find((t) => t.id === id);
function saveAt(P) {
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier);
  let step = 0; while (step < tier.thresholds.length && phaseAt(content, tier.id, step) !== P) step += 1;
  return { ...newState(content, 'zh', NOW), tier: tier.id, step, seed: `branch-${P}` };
}

test('who deals: every branch slot is the series\'; no board off the story deals the ladder; the main line keeps its own', () => {
  assert.equal(seriesOf(content, 'shoulu').places, false);
  assert.ok(slots.length >= 13, `${slots.length} slots`); // 13 since 古九 瓦砾 went back to 华容道 (2026-12-13, Hanli 「华容道那几个都按你建议」); from 古四, where 银月 and the talismans are his: 古二–三's five stay 小满's own
  // boards (he throws stones, no 符 yet), and the 今 line's three keep theirs (今线无妖, 借古)
  for (const c of slots) assert.equal(dealerOf(content, taskOf(c.story.task)), 'branch', c.id);
  for (const t of content.tasks.tasks.filter((x) => x.game === 'shoulu')) {
    const cell = storyCells(content).find((c) => c.story.task === t.id);
    if (!cell) assert.equal(dealerOf(content, t), null, `${t.id}: off the story, its own level (秘境 room, hosted board)`);
    else if (!dealtBySeries(cell)) assert.equal(dealerOf(content, t), 'story', `${t.id}: a main-line board plays its own`);
  }
  for (const id of ['shouhuo', 'chaiduo', 'sishui', 'yaoyuan-xunye', 'zl-year-kanlu', 'danfang-kanlu', 'zl-rent-scale', 'zl-hall-hong', 'zl-jin-chenmai']) {
    assert.ok(storyCells(content).some((c) => c.level === id && !dealtBySeries(c)), `${id}: still the story's own board`);
  }
});

test('every slot at every phase from 零 to 筑基 is dealt a ladder level, its own name and lead, never the old paste', () => {
  for (let P = at('qi-zero'); P <= at('foundation-da'); P += 1) {
    const s = saveAt(P);
    for (const c of slots) {
      const deal = dealOf(content, taskOf(c.story.task), s, NOW).deal, L = deal.levels?.[0];
      assert.ok(L && ladder.includes(ladder.find((l) => l.id === deal.lv)), `${c.id} at ${scale[P].id}: ${deal.lv}`);
      assert.equal(L.realm, 'branch');
      assert.ok(at(L.grade) <= Math.max(P, at(ladder[0].grade)), `${c.id} at ${scale[P].id}: ${L.id} is ${L.grade}, above him`);
      if (P <= at('foundation-xiao')) assert.ok(at(L.grade) >= P - 1, `${c.id} at ${scale[P].id}: ${L.id} is ${L.grade}, below his window`);
      assert.ok(L.name?.zh && L.lead.length >= 3);
    }
  }
  assert.equal(branchLevel(content, saveAt(at('foundation-da')), 'shoulu').grade, 'foundation-xiao', 'past the top: the highest under him');
});

test('the ladder: one new thing a step, never repeated; every band 零 → 筑基·小 holds one; won by the human hand, lost by idle play', () => {
  const sorted = [...ladder].sort((a, b) => at(a.grade) - at(b.grade) || a.score - b.score);
  const things = sorted.map((l) => l.new?.thing);
  assert.ok(things.every(Boolean), 'each names its new thing');
  assert.equal(new Set(things).size, things.length, `no repeat: ${things}`);
  for (const p of ['qi-zero', 'qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao']) assert.ok(ladder.some((l) => l.grade === p), `${p}: a level`);
  const row = content.games.games.find((g) => g.id === 'shoulu' && g.levels), played = levelsFrom(row);
  for (const raw of ladder) {
    const l = played.find((x) => x.id === raw.id);
    assert.ok(l.new.zh && l.new.en, l.id);
    let won = 0;
    for (let i = 0; i < 20; i += 1) if (sim(l, 'human', { seed: `lock|${i}` }).result === 'win') won += 1;
    assert.ok(won >= 17, `${l.id}: the human hand ${won}/20`);
    for (let i = 0; i < 3; i += 1) assert.equal(sim(l, 'none', { seed: `lock|${i}` }).result, 'lose', `${l.id}: idle play loses`);
  }
});

test('the straight read: slot after slot in the book\'s order, each won, the ladder moves on — no 雷符 and no 三重 ways before 古七, no level twice while the window holds one unplayed', () => {
  const HUI = content.book?.volumes?.[0]?.hui?.map((h) => h.id).filter((id) => id.startsWith('h')) ?? ['h01', 'h02', 'h04', 'h05', 'h07', 'h08', 'h11', 'h09', 'h10'];
  const scenes = Object.values(content.chapters).flatMap((c) => Object.keys(c.scenes ?? {}));
  const walk = [...slots].sort((a, b) => HUI.indexOf(a.story.hui) - HUI.indexOf(b.story.hui) || scenes.indexOf(a.story.scene) - scenes.indexOf(b.story.scene));
  const s = { ...newState(content, 'zh', NOW), seed: 'straight' }, gu7 = HUI.indexOf('h11'), dealt = [];
  for (const c of walk) {
    const P = Math.max(0, scenePhase(content, c.story.scene)), t = taskOf(c.story.task);
    Object.assign(s, saveAt(P), { series: s.series, seed: 'straight' });
    const L = branchLevel(content, s, 'shoulu', { place: t.id, now: NOW });
    if (HUI.indexOf(c.story.hui) < gu7) assert.ok(!L.towers.includes('lei') && !L.forks, `${c.id} (${c.story.hui}): ${L.id} brings 雷 or 三重 before 古七`);
    const window = ladder.filter((l) => at(l.grade) <= P && at(l.grade) >= P - 1);
    if (window.some((l) => !dealt.includes(l.id))) assert.ok(!dealt.includes(L.id), `${c.id}: ${L.id} again, with an unplayed level in his window`);
    dealt.push(L.id);
    seriesWon(s, content, s, t, NOW);
  }
});
