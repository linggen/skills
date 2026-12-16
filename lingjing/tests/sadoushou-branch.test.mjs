// 撒豆布阵's branch ladder (the 撒豆 rebuild, 2026-12-11 — Hanli: 「越往后, 花样越多, 难度越高」 · 「按境界算吧」 · 「确保玩家筑基中,
// 不至于抽到练气初的游戏」): as 守墙关's (tests/shouqiang-branch.test.mjs), the story's long-stretch 撒豆布阵 slots are branch slots
// (levels.json `deal: "series"`) the ONE series dealer (rules/series.mjs) deals from one ladder by his realm (games.json
// `series.sadoushou`, a `kit` series: its levels listed by id, their bodies the kit file's `realm: branch` levels); a place off the
// story (拾遗, 奇遇, 秘境, the boards) deals from it too. The main line keeps the book's own boards: 守灶台 (a 白日梦) and
// 火把围柴垛 (家丁, the mirror's light). Locked here:
//   - who deals: every branch slot is 'branch'; the book's two keep their own;
//   - the index is the kit's: every listed id a `realm: branch` level of levels/sadoushou.json, and every such level listed, last in the file;
//   - every slot at every phase from 零 to 筑基 is dealt a ladder level in his window, with its own name and lead;
//   - the ladder: one new thing a step, never repeated, each heavier; every band 零 → 筑基·大 holds one; each won by the human hand,
//     lost by idle play; no 狰 (tamed at wm-yaoyuan, 古四); what each rung is the first to bring, read from its data (phase 2,
//     2026-12-12: 九首 · 五行卡 · 合窳哭 · 奇正 · 抢回来 · 相克 · 双龙只许挡 — each the one thing new on its rung);
//   - the straight read, slot after slot in the book's order: never a level twice while his window holds one unplayed;
//   - 火把: the 家丁 come for the 柴垛, the mirror's light holds the squad still where it lands, and a squad that steps aside is not held.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { branchLevel, dealerOf, scenePhase, seriesLevels, seriesOf, seriesWon, windowOf } from '../scripts/rules/series.mjs';
import { beastOpen } from '../scripts/rules/reveal.mjs';
import { dealtBySeries, storyCells } from '../scripts/story-cell.mjs';
import { BOTS, aim, bossRows, colMid, humanBot, newGame, sim, step } from '../scripts/games/sadoushou/core.js';
import { levelDealt } from '../scripts/games/sadoushou.js';
import { withRoots } from '../scripts/games/kit/roots.js';

const content = loadContent(), NOW = new Date(2026, 11, 11, 10);
// stamped with each beast's root as the page stamps it (sadoushou.js, kit/roots.js): a 相克 rung plays the page's game
const KIT = withRoots(JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/sadoushou.json', import.meta.url), 'utf8')), JSON.parse(readFileSync(new URL('../worlds/jiuding/creatures.json', import.meta.url), 'utf8')).creatures);
const scale = phaseScale(content), at = (id) => scale.findIndex((p) => p.id === id);
const ladder = seriesLevels(content, 'sadoushou').map((x) => x.level);
const body = (id) => KIT.levels.find((l) => l.id === id);
const slots = storyCells(content).filter((c) => c.game === 'sadoushou' && dealtBySeries(c));
const taskOf = (id) => content.tasks.tasks.find((t) => t.id === id);
const kindsOf = (l) => [...new Set([...l.waves.flatMap((w) => w.beasts.map(([b]) => b)), ...bossRows(l).map((b) => b.beast)])];
function saveAt(P) {
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier);
  let step = 0; while (step < tier.thresholds.length && phaseAt(content, tier.id, step) !== P) step += 1;
  return { ...newState(content, 'zh', NOW), tier: tier.id, step, seed: `branch-${P}` };
}

test('who deals: 今\'s branch slots are the series\'; 古\'s play one fixed ladder level each; the book\'s two (守灶台, 火把围柴垛) keep their own', () => {
  const spec = seriesOf(content, 'sadoushou');
  assert.equal(spec.kit, true);
  assert.equal(spec.story, false);
  assert.equal(slots.length, 6); // 沈芒's phone (今); 古's slots play the ladder in the book's order since 2026-12-15 (tests/story-ladder.test.mjs)
  for (const c of slots) assert.equal(dealerOf(content, taskOf(c.story.task)), 'branch', c.id);
  const fixed = storyCells(content).filter((c) => c.game === 'sadoushou' && c.lv && c.lv !== c.level && !c.story.cut);
  assert.equal(fixed.length, 17); // the book's 古 slots that stay in the story (4 more left it, `story.cut`: tools/story-ladder.mjs)
  for (const c of fixed) {
    assert.equal(dealerOf(content, taskOf(c.story.task)), 'story', c.id);
    assert.equal(taskOf(c.story.task).deal?.lv, c.lv, `${c.id}: its task plays ${c.lv}`);
    assert.ok(ladder.some((l) => l.id === c.lv), `${c.id}: ${c.lv} is a ladder level`);
  }
  for (const id of ['zaotai', 'zl-halfyear-huoba']) {
    const cell = storyCells(content).find((c) => c.game === 'sadoushou' && c.level === id);
    assert.ok(cell && !dealtBySeries(cell) && dealerOf(content, taskOf(cell.story.task)) === 'story', `${id}: the book's own board`);
  }
  // a slot's task says it is a side path, in both languages (03bd39b91's words for 守墙关)
  for (const c of slots) assert.match(taskOf(c.story.task).title.zh, /岔路$/, c.id);
});

test('the index is the kit\'s: every id a `realm: branch` level of levels/sadoushou.json, every such level listed, last in the file', () => {
  const branch = KIT.levels.filter((l) => l.realm === 'branch');
  assert.deepEqual(ladder.map((l) => l.id), branch.map((l) => l.id));
  assert.deepEqual(KIT.levels.slice(-branch.length), branch, 'the branch levels close the file');
  for (const l of ladder) assert.deepEqual(Object.keys(l).sort(), ['grade', 'id', 'score'], `${l.id}: the index holds the grade and score only`);
  for (const l of ladder) assert.equal(body(l.id).realmPhase, l.grade, `${l.id}: its written-back realm is its grade`);
});

/* A save standing in a scene: its 回 the one reached (rules/reveal.mjs beastOpen reads it). */
const standing = (s, scene) => ({ ...s, chapter: Object.entries(content.chapters).find(([, ch]) => scene in (ch.scenes ?? {}))[0], scene, done_scenes: [] });

test('every slot at every phase from 零 to 筑基 is dealt a ladder level in his window, its own name and lead (卷一 read through: every beast shown)', () => {
  for (let P = at('qi-zero'); P <= at('foundation-da'); P += 1) {
    const s = standing(saveAt(P), '01-end');
    for (const c of slots) {
      const deal = dealOf(content, taskOf(c.story.task), s, NOW).deal, L = body(deal.lv);
      assert.ok(L && ladder.some((l) => l.id === deal.lv), `${c.id} at ${scale[P].id}: ${deal.lv}`);
      assert.equal(L.realm, 'branch');
      assert.equal(levelDealt(KIT, deal, '').id, L.id, `${c.id}: the page plays the ladder level`);
      const g = at(L.realmPhase);
      assert.ok(g <= Math.max(P, at(ladder[0].grade)), `${c.id} at ${scale[P].id}: ${L.id} is ${L.realmPhase}, above him`);
      if (P <= at('foundation-da')) assert.ok(g >= P - 1, `${c.id} at ${scale[P].id}: ${L.id} is ${L.realmPhase}, below his window`);
      assert.ok(L.title?.zh && L.title?.en && L.lead.length >= 2);
    }
  }
  assert.equal(branchLevel(content, standing(saveAt(at('foundation-da')), '01-end'), 'sadoushou').grade, 'foundation-da', 'the top: his own (phase 2 climbs to 筑基·大)');
  assert.equal(branchLevel(content, standing(saveAt(at('foundation-da') + 1), '01-end'), 'sadoushou').grade, 'foundation-da', 'past the top: the highest under him');
});

test('each slot in its own scene, at any phase he can stand at (零 → 渡劫), sends only beasts the book has shown by then — the fallback past his window too', () => {
  for (const c of slots) for (let P = 0; P < scale.length; P += 1) {
    if (!content.ladder.tiers.some((t) => t.id === scale[P].tier)) continue;
    const s = standing(saveAt(P), c.story.scene), deal = dealOf(content, taskOf(c.story.task), s, NOW).deal, L = body(deal.lv);
    assert.ok(L && ladder.some((l) => l.id === deal.lv), `${c.id} at ${scale[P].id}: ${deal.lv}`);
    for (const k of kindsOf(L)) assert.ok(beastOpen(content, s, k), `${c.id} (${c.story.scene}) at ${scale[P].id}: ${L.id} sends ${k}`);
  }
});

test('the ladder: one new thing a step, never repeated, each heavier; every band 零 → 筑基·大 holds one; won by the human hand, lost by idle play; no 狰', () => {
  const sorted = [...ladder].sort((a, b) => at(a.grade) - at(b.grade) || a.score - b.score);
  assert.deepEqual(sorted.map((l) => l.id), ladder.map((l) => l.id), 'listed in its order');
  for (let i = 1; i < sorted.length; i += 1) assert.ok(sorted[i].score > sorted[i - 1].score, `${sorted[i].id} is no heavier than ${sorted[i - 1].id}`);
  const things = sorted.map((l) => body(l.id).new?.thing);
  assert.ok(things.every(Boolean), 'each names its new thing');
  assert.equal(new Set(things).size, things.length, `no repeat: ${things}`);
  for (const p of ['qi-zero', 'qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao', 'foundation-zhong', 'foundation-da']) assert.ok(ladder.some((l) => l.grade === p), `${p}: a level`);
  for (const { id } of ladder) {
    const l = body(id);
    assert.ok(l.new.zh && l.new.en, id);
    if (l.new.beast) assert.ok(kindsOf(l).includes(l.new.beast), `${id}: its new beast ${l.new.beast} comes`);
    assert.ok(!kindsOf(l).includes('zheng'), `${id}: a 狰`);
    let won = 0;
    for (let i = 0; i < 20; i += 1) if (sim(KIT, l, humanBot(`lock|${i}`), { seed: `lock|${i}` }).won) won += 1;
    assert.ok(won >= 17, `${id}: the human hand ${won}/20`);
    for (let i = 0; i < 3; i += 1) assert.equal(sim(KIT, l, BOTS.idle, { seed: `lock|${i}` }).won, false, `${id}: idle play loses`);
  }
});

test('what each rung is the first to bring, read from its data: phase 2\'s seven rungs bring one thing each, and nothing else new', () => {
  // a beast, a 大妖, two at once, a power on the belt, red cards, a stone wall, one that lifts a tier, the gold card, the mirror's
  // light — and phase 2's (2026-12-12): 五行卡 (wx), 奇正 (qizheng), a 大妖's weak moment (蠪侄's heads, 合窳's cry), 鬿雀's 豆兵
  // struck free (rescue), 相克 (ke), 冰夷双龙 stood (hold)
  const brings = (l) => new Set([
    ...l.belt.lines.flatMap((ln) => [...(ln.wall ? ['wall'] : []), ...(ln.wall?.gives === 'tier' ? ['tier'] : []),
      ...(ln.cards ?? []).flatMap((c) => [...(c.fx ? [`fx:${c.fx}`] : []), ...(c.wx ? ['wx'] : []), ...(c.n < 0 ? ['red'] : []), ...(c.gold ? ['gold'] : [])])]),
    ...l.waves.flatMap((w) => w.beasts.map(([b]) => b)),
    ...bossRows(l).flatMap((b) => [`boss:${b.beast}`, ...(b.weak ? [`weak:${b.weak.kind}`] : []), ...(b.hold ? ['hold'] : [])]),
    ...(bossRows(l).length > 1 ? ['two'] : []), ...(l.beam ? ['beam'] : []),
    ...(l.qizheng ? ['qizheng'] : []), ...(l.rescue ? ['rescue'] : []), ...(l.ke ? ['ke'] : []),
  ]);
  const seen = new Set(), news = {};
  for (const { id } of ladder) { const b = brings(body(id)); news[id] = [...b].filter((k) => !seen.has(k)).sort(); b.forEach((k) => seen.add(k)); }
  assert.deepEqual(Object.fromEntries(['bz-laolin-jiushou', 'bz-jiangtang-wuxing', 'bz-heisong-kusheng', 'bz-jiangtang-qizheng', 'bz-yading-jiuren', 'bz-zhangshui-xiangke', 'bz-zhangshui-zhidang'].map((id) => [id, news[id]])), {
    'bz-laolin-jiushou': ['weak:head'],
    'bz-jiangtang-wuxing': ['wx'],
    'bz-heisong-kusheng': ['weak:cry'],
    'bz-jiangtang-qizheng': ['qizheng'],
    'bz-yading-jiuren': ['rescue'],
    'bz-zhangshui-xiangke': ['ke'],
    'bz-zhangshui-zhidang': ['hold'],
  });
  // and each says it as its `new` (the rung's card)
  const said = { 'bz-laolin-jiushou': 'heads', 'bz-jiangtang-wuxing': 'wuxing', 'bz-heisong-kusheng': 'cry', 'bz-jiangtang-qizheng': 'qizheng', 'bz-yading-jiuren': 'rescue', 'bz-zhangshui-xiangke': 'ke', 'bz-zhangshui-zhidang': 'hold' };
  for (const [id, thing] of Object.entries(said)) assert.equal(body(id).new?.thing, thing, id);
  // a 相克 rung deals its 五行卡 with the element that overcomes its 大妖 among their turns (相生 walks all five)
  assert.ok(body('bz-zhangshui-xiangke').belt.lines.some((ln) => (ln.cards ?? []).some((c) => c.wx)), 'a 相克 rung has 五行卡 to take');
});

test('the straight read: slot after slot in the book\'s order, each won, the ladder moves on — each beast one the book has shown by then', () => {
  const HUI = content.book?.volumes?.[0]?.hui?.map((h) => h.id).filter((id) => id.startsWith('h')) ?? ['h01', 'h02', 'h04', 'h05', 'h07', 'h08', 'h11', 'h09', 'h10'];
  const scenes = Object.values(content.chapters).flatMap((c) => Object.keys(c.scenes ?? {}));
  const pos = (hui, scene) => (HUI.includes(hui) ? HUI.indexOf(hui) : 100 + Number(hui.slice(1))) * 1000 + scenes.indexOf(scene);
  const walk = [...slots].sort((a, b) => pos(a.story.hui, a.story.scene) - pos(b.story.hui, b.story.scene));
  const s = { ...newState(content, 'zh', NOW), seed: 'straight' }, dealt = [];
  for (const c of walk) {
    const P = Math.max(0, scenePhase(content, c.story.scene)), t = taskOf(c.story.task);
    const chapter = Object.entries(content.chapters).find(([, ch]) => c.story.scene in (ch.scenes ?? {}))[0];
    Object.assign(s, saveAt(P), { series: s.series, seed: 'straight', chapter, scene: c.story.scene });
    const L = body(branchLevel(content, s, 'sadoushou', { place: t.id, now: NOW }).id);
    // games.json series.sadoushou `shown: beasts` (rules/series.mjs): never a beast before the book shows it (蠪侄 from 古三, 豺 from 古七)
    for (const k of kindsOf(L)) assert.ok(beastOpen(content, s, k), `${c.id} (${c.story.scene}): ${L.id} sends ${k} before the book shows it`);
    const window = windowOf(content, s, 'sadoushou').levels;
    if (window.some((l) => !dealt.includes(l.id))) assert.ok(!dealt.includes(L.id), `${c.id}: ${L.id} again, with an unplayed level in his window`);
    dealt.push(L.id);
    seriesWon(s, content, s, t, NOW);
  }
});

test('火把围柴垛 (古二): the 家丁 come for the 柴垛, no 大妖; the mirror\'s light holds a squad that stays, not one that steps aside', () => {
  const L = body('zl-halfyear-huoba');
  assert.equal(L.boss, null, 'the book has no 大妖 here');
  assert.deepEqual(kindsOf(L).sort(), ['genban', 'jiading']);
  assert.ok(L.lead.some((x) => x.zh.includes('镜')), 'the lead names the mirror');
  assert.ok(L.beam && L.beam.warn > 0 && L.beam.hold > 0 && L.beam.every > L.beam.warn, JSON.stringify(L.beam));
  let won = 0;
  for (let i = 0; i < 20; i += 1) if (sim(KIT, L, humanBot(`lock|${i}`), { seed: `lock|${i}` }).won) won += 1;
  assert.ok(won >= 17, `the human hand ${won}/20`);
  for (let i = 0; i < 3; i += 1) assert.equal(sim(KIT, L, BOTS.idle, { seed: `lock|${i}` }).won, false, 'idle play loses');
  // the light: a warning on the squad's column, then the squad is held there — unless it moved off that column
  const lit = (move) => {
    const g = newGame(KIT, L, { seed: 'beam' }), ev = [];
    aim(g, colMid('L'));
    while (g.t < L.beam.first + L.beam.warn + 0.5) {
      step(g, 1 / 30);
      for (const e of g.events) if (e.t === 'beam_warn' || e.t === 'beam') ev.push(e);
      if (move && ev.some((e) => e.t === 'beam_warn')) aim(g, colMid('R'));
      g.events.length = 0;
    }
    return { g, ev };
  };
  const stay = lit(false), go = lit(true);
  assert.deepEqual(stay.ev.map((e) => e.t), ['beam_warn', 'beam']);
  assert.equal(stay.ev[0].col, 'L');
  assert.ok(stay.ev[1].hit && stay.g.stats.stilled === 1 && stay.g.stillOf === 'beam', 'stayed: held, by the light (play.js drawBeam frames it, drawChip says 定住)');
  assert.ok(!go.ev[1].hit && go.g.stats.stilled === 0, 'stepped aside: not held');
  // the torches dip once, at the first warning: the road slows, told by its own banner — never the 冰符 chip (play.js drawChip)
  const g = newGame(KIT, L, { seed: 'dip' });
  while (g.t < L.beam.first + 0.1) { step(g, 1 / 30); g.events.length = 0; }
  assert.ok(g.slowT > 0 && g.slowOf === 'dip', `${g.slowT} ${g.slowOf}`);
});
