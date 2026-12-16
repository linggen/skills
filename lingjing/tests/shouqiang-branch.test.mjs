// 守墙关's branch ladder (the 守墙关 rebuild, 2026-12-11 — Hanli: 「那个几何冲刺系列要统一改, 其他游戏也要一个系列统一改. 难度递进, 花样递进」
// · 「以后做小游戏都是这个规则, 你要先读原著故事」 · 「尽量和故事匹配, 但可以有分支」): as 守家's (tests/shoulu-branch.test.mjs), the story's
// long-stretch 守墙关 slots are branch slots (levels.json `deal: "series"`) the ONE series dealer (rules/series.mjs branchLevel) deals
// from one ladder by his realm (games.json `series.shouqiang`, a `kit` series: its levels listed by id, their bodies the kit file's
// `realm: branch` levels). The main line keeps the book's own boards: 守白菜 · 抬鹿下山 · 药园巡夜 (断肋以后) · 凶崖石台的四条火蛇 (xiongya-huoshe). Locked here:
//   - who deals: every branch slot is 'branch'; no board off the story deals the ladder; the book's four keep their own;
//   - the index is the kit's: every listed id a `realm: branch` level of levels/shouqiang.json, and every such level listed;
//   - every slot at every phase from 零 to 筑基 is dealt a ladder level in his window, with its own name and lead;
//   - the ladder: one new thing a step, never repeated; every band 零 → 筑基·小 holds one; each won by the human hand, lost by idle play;
//   - the straight read, slot after slot in the book's order: 寒符 not before 古五's 冰锥符 (wm-tama), 褚先生's 五样 (金刃 · 木藤 ·
//     土墙) not before his lesson (wm-koujue), 雷符 not before 古七; no 狰 (tamed at wm-yaoyuan, 古四) and no 野猪 above 小成;
//     never a level twice while his window holds one unplayed;
//   - every lead of the kit names only beasts its waves send (the 鯥 the boards once named and never sent);
//   - phase 2 (2026-12-12): 25 steps with the 合成 · 两段墙 · 从背后来 · 从下往上爬 rungs; the human hand's wall left falls band
//     by band (WALL_LEFT); one from behind never before 凶崖石台's 火蛇. The mechanics: tests/shouqiang-shapes.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { branchLevel, dealerOf, scenePhase, seriesLevels, seriesOf, seriesWon } from '../scripts/rules/series.mjs';
import { dealtBySeries, storyCells } from '../scripts/story-cell.mjs';
import { BOTS, LEADER, beastsOf, sim, waveKinds, withRoots } from '../scripts/games/shouqiang/core.js';
import { readFileSync } from 'node:fs';
import { levelDealt } from '../scripts/games/shouqiang.js';

const content = loadContent(), NOW = new Date(2026, 11, 11, 10);
const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const KIT = read('worlds/jiuding/levels/shouqiang.json'), PLAY = withRoots(KIT, read('worlds/jiuding/creatures.json').creatures);
const scale = phaseScale(content), at = (id) => scale.findIndex((p) => p.id === id);
const ladder = seriesLevels(content, 'shouqiang').map((x) => x.level);
const body = (id) => KIT.levels.find((l) => l.id === id);
const slots = storyCells(content).filter((c) => c.game === 'shouqiang' && dealtBySeries(c));
const taskOf = (id) => content.tasks.tasks.find((t) => t.id === id);
const cardIds = (l) => (l.cards ?? KIT.cards).map((c) => c.id);
const BANDS = ['qi-zero', 'qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao'];
/* Where each band's wall is left, on the human hand's mean (the 守墙关 rebuild phase 2, 2026-12-12: the ladder was easy for
   it — every rung 0.68–1.00, not falling). */
const WALL_LEFT = { 'qi-zero': 0.86, 'qi-xiao': 0.78, 'qi-zhong': 0.69, 'qi-da': 0.6, 'foundation-xiao': 0.43 };
const familiesOf = (l) => new Set(cardIds(l).map((id) => KIT.cards.find((c) => c.id === id)?.family));
function saveAt(P) {
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier);
  let step = 0; while (step < tier.thresholds.length && phaseAt(content, tier.id, step) !== P) step += 1;
  return { ...newState(content, 'zh', NOW), tier: tier.id, step, seed: `branch-${P}` };
}

test('who deals: the story\'s slots play one fixed ladder level each (none is the series\'); no board off the story deals the ladder; the book\'s four keep their own', () => {
  const spec = seriesOf(content, 'shouqiang');
  assert.equal(spec.places, false);
  assert.equal(spec.kit, true);
  assert.equal(slots.length, 0); // since 2026-12-15 the story plays the ladder in the book's order (tests/story-ladder.test.mjs)
  const fixed = storyCells(content).filter((c) => c.game === 'shouqiang' && c.lv && c.lv !== c.level && !c.story.cut);
  assert.equal(fixed.length, 13); // the book's 古 slots that stay in the story (3 more left it, `story.cut`: tools/story-ladder.mjs)
  for (const c of fixed) {
    assert.equal(dealerOf(content, taskOf(c.story.task)), 'story', c.id);
    assert.equal(taskOf(c.story.task).deal?.lv, c.lv, `${c.id}: its task plays ${c.lv}`);
    assert.ok(ladder.some((l) => l.id === c.lv), `${c.id}: ${c.lv} is a ladder level`);
  }
  for (const id of ['baicai', 'tailu', 'xunye', 'xiongya-huoshe']) {
    const cell = storyCells(content).find((c) => c.level === id);
    assert.ok(cell && !dealtBySeries(cell) && dealerOf(content, taskOf(cell.story.task)) === 'story', `${id}: the book's own board`);
  }
});

test('the index is the kit\'s: every id a `realm: branch` level of levels/shouqiang.json, every such level listed', () => {
  assert.deepEqual(ladder.map((l) => l.id), KIT.levels.filter((l) => l.realm === 'branch').map((l) => l.id));
  for (const l of ladder) assert.deepEqual(Object.keys(l).sort(), ['grade', 'id', 'score'], `${l.id}: the index holds the grade and score only`);
  for (const l of ladder) assert.equal(body(l.id).realmPhase, l.grade, `${l.id}: its written-back realm is its grade`);
});

test('every slot at every phase from 零 to 筑基 is dealt a ladder level in his window, its own name and lead', () => {
  for (let P = at('qi-zero'); P <= at('foundation-da'); P += 1) {
    const s = saveAt(P);
    for (const c of slots) {
      const deal = dealOf(content, taskOf(c.story.task), s, NOW).deal, L = body(deal.lv);
      assert.ok(L && ladder.some((l) => l.id === deal.lv), `${c.id} at ${scale[P].id}: ${deal.lv}`);
      assert.equal(L.realm, 'branch');
      assert.deepEqual(levelDealt(KIT, deal, '').waves, L.waves, `${c.id}: the page plays the ladder level's own waves`);
      const g = at(L.realmPhase);
      assert.ok(g <= Math.max(P, at(ladder[0].grade)), `${c.id} at ${scale[P].id}: ${L.id} is ${L.realmPhase}, above him`);
      if (P <= at('foundation-xiao')) assert.ok(g >= P - 1, `${c.id} at ${scale[P].id}: ${L.id} is ${L.realmPhase}, below his window`);
      assert.ok(L.title?.zh && L.title?.en && L.lead.length >= 3);
    }
  }
  assert.equal(branchLevel(content, saveAt(at('foundation-da')), 'shouqiang').grade, 'foundation-xiao', 'past the top: the highest under him');
});

test('the ladder: one new thing a step, never repeated, each harder; every band 零 → 筑基·小 holds one; won by the human hand, lost by idle play', () => {
  const sorted = [...ladder].sort((a, b) => at(a.grade) - at(b.grade) || a.score - b.score);
  for (let i = 1; i < sorted.length; i += 1) assert.ok(sorted[i].score > sorted[i - 1].score, `${sorted[i].id} is no harder than ${sorted[i - 1].id}`);
  const things = sorted.map((l) => body(l.id).new?.thing);
  assert.ok(things.every(Boolean), 'each names its new thing');
  assert.equal(new Set(things).size, things.length, `no repeat: ${things}`);
  for (const p of BANDS) assert.ok(ladder.some((l) => l.grade === p), `${p}: a level`);
  const left = {};
  for (const { id, grade } of ladder) {
    const l = body(id);
    assert.ok(l.new.zh && l.new.en, id);
    if (l.new.beast) assert.ok(waveKinds(l).includes(l.new.beast), `${id}: its new beast ${l.new.beast} comes`);
    let won = 0;
    for (let i = 0; i < 20; i += 1) { const r = sim(PLAY, l, BOTS.human, { seed: `lock|${i}` }); if (r.won) won += 1; (left[grade] ??= []).push(r.wallLeft); }
    assert.ok(won >= 17, `${id}: the human hand ${won}/20`);
    for (let i = 0; i < 3; i += 1) assert.equal(sim(PLAY, l, BOTS.lazy, { seed: `lock|${i}` }).won, false, `${id}: idle play loses`);
  }
  // 难度越高 (phase 2, 2026-12-12): the human hand's wall left, band by band, falls — each band under the one below by a step
  // and near its mark (WALL_LEFT; measured, tests below the mark's ±0.08)
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  for (let i = 0; i < BANDS.length; i += 1) {
    const m = mean(left[BANDS[i]]);
    assert.ok(Math.abs(m - WALL_LEFT[BANDS[i]]) <= 0.08, `${BANDS[i]}: the wall left ${m.toFixed(2)}, its mark ${WALL_LEFT[BANDS[i]]}`);
    if (i) assert.ok(m < mean(left[BANDS[i - 1]]) - 0.05, `${BANDS[i]} (${m.toFixed(2)}) is no harder than ${BANDS[i - 1]}`);
  }
});

test('the straight read: slot after slot in the book\'s order, each won, the ladder moves on — each card and beast no earlier than the book', () => {
  const HUI = content.book?.volumes?.[0]?.hui?.map((h) => h.id).filter((id) => id.startsWith('h')) ?? ['h01', 'h02', 'h04', 'h05', 'h07', 'h08', 'h11', 'h09', 'h10'];
  const scenes = Object.values(content.chapters).flatMap((c) => Object.keys(c.scenes ?? {}));
  const order = (scene) => scenes.indexOf(scene);
  const pos = (hui, scene) => HUI.indexOf(hui) * 1000 + scenes.indexOf(scene);
  const walk = [...slots].sort((a, b) => pos(a.story.hui, a.story.scene) - pos(b.story.hui, b.story.scene));
  // what the book teaches, and where: 冰锥符 at 古五's 踏马 (wm-tama), 褚先生's 五样 at 古六's 口诀 (wm-koujue); 雷符 from 古七 (as 守家's)
  const taught = { han: pos('h07', 'wm-tama'), jin: pos('h08', 'wm-koujue'), mu: pos('h08', 'wm-koujue'), tu: pos('h08', 'wm-koujue') };
  const s = { ...newState(content, 'zh', NOW), seed: 'straight' }, dealt = [];
  for (const c of walk) {
    const P = Math.max(0, scenePhase(content, c.story.scene)), t = taskOf(c.story.task), here = pos(c.story.hui, c.story.scene);
    Object.assign(s, saveAt(P), { series: s.series, seed: 'straight' });
    const L = body(branchLevel(content, s, 'shouqiang', { place: t.id, now: NOW }).id), fams = familiesOf(L);
    // (a slot in the teaching scene stands at its end, past the lesson: 阿禾's grain after the 冰锥符 in wm-tama)
    for (const [f, from] of Object.entries(taught)) assert.ok(!fams.has(f) || here >= from, `${c.id} (${c.story.scene}): ${L.id} offers ${f} before the book teaches it`);
    if (HUI.indexOf(c.story.hui) < HUI.indexOf('h11')) assert.ok(!fams.has('lei'), `${c.id} (${c.story.hui}): ${L.id} brings 雷 before 古七`);
    // one from behind no earlier than 凶崖石台's fourth 火蛇 (wm-tama ¶1, the main line's)
    if (L.waves.flat().some((grp) => grp[4] === 'back')) assert.ok(here >= pos('h07', 'wm-tama'), `${c.id}: ${L.id} sends one from behind before 凶崖石台`);
    const window = ladder.filter((l) => at(l.grade) <= P && at(l.grade) >= P - 1);
    if (window.some((l) => !dealt.includes(l.id))) assert.ok(!dealt.includes(L.id), `${c.id}: ${L.id} again, with an unplayed level in his window`);
    dealt.push(L.id);
    seriesWon(s, content, s, t, NOW);
  }
  // no 狰 on the ladder (tamed at wm-yaoyuan), no 野猪 above 小成 (tide.js keeps them to 零 and 小 the same)
  for (const { id } of ladder) {
    const l = body(id), kinds = waveKinds(l);
    assert.ok(!kinds.includes('zheng'), `${id}: a 狰`);
    if (at(l.realmPhase) > at('qi-xiao')) assert.ok(!kinds.includes('yezhu'), `${id} (${l.realmPhase}): a 野猪`);
  }
});

test('every lead of the kit names only beasts its waves send (or a wail calls up)', () => {
  // the kit's beasts, and every 图谱 beast besides (a lead naming 鯥 when no wave sends one is the fault this lock was made for)
  const C = read('worlds/jiuding/creatures.json');
  // — not the people (foe-*), and not the deer: 鹿 is carried down the hill (抬鹿) and grazes in the 腐石 lead, never fought
  const NOT_FOES = new Set(['lu']);
  const book = [...C.creatures, ...(C.tupu_only ?? [])].filter((c) => c.id && c.name?.zh && !KIT.beasts[c.id] && !c.id.startsWith('foe-') && !NOT_FOES.has(c.id)).map((c) => [c.id, c.name.zh]);
  const names = [...Object.entries(KIT.beasts).filter(([id, b]) => !id.startsWith('_') && b.name?.zh).map(([id, b]) => [id, b.name.zh]), ...book];
  for (const l of KIT.levels) {
    const rows = beastsOf(KIT, l), sent = new Set(waveKinds(l).filter((k) => k !== LEADER));
    for (const k of [...sent]) for (const c of [rows[k]?.wail?.calls?.[0]].filter(Boolean)) sent.add(c);
    const text = (l.lead ?? []).map((x) => x.zh).join('');
    // a name read inside a longer one is not its own (狼 in 狼嚎 is the wolf's; 鬿雀 holds no other)
    for (const [id, zh] of names) if (text.includes(zh)) assert.ok(sent.has(id), `${l.id}: its lead names ${zh} (${id}), its waves never send one`);
  }
});
