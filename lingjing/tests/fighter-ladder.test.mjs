// 格斗's branch ladder (step 3 of the series, 2026-12-11 — review § 4.4; Hanli: 「越往后, 花样越多, 难度越高」 · 「确保玩家筑基中,
// 不至于抽到练气初的游戏」). Outside the book's own fights, every bout is one ladder dealt by his realm, by the ONE series dealer
// (rules/series.mjs levelFor). The series is met as two lanes (games.json `series.fighter.lanes`): the 心魔 shadows (the
// 秘境 room, the drawer's 心魔) and the fellow disciples (切磋, the 山门). Locked here:
//   - who deals: each dealing task deals its own lane, at every phase, never the other's; a laned series asked without a
//     lane is a fault, never a deal;
//   - the floor: what a lane deals is graded in his window — 筑基中 is never dealt a 练气 bout;
//   - the disciples' ladder: one new thing a rung, never repeated; 中, 大 and 基小 each hold rungs; each won by the human
//     hand and lost by a masher, a wall of blocks, an idle hand, a forward flick and a hand that only casts (法 · 符 · 火);
//     each band up costs the hand more 血 than the one below.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { dealerOf, levelFor, seriesDeal, seriesLevels, seriesOf } from '../scripts/rules/series.mjs';
import { artsOf } from '../tools/series-grade.mjs';
import { playOnce } from '../tools/board-bots.mjs';
import * as F from '../scripts/games/fighter.js';
import { bot } from '../scripts/games/bots/fighter.js';
import { shortOf } from './fighter-sf-short.mjs';

const content = loadContent(), NOW = new Date(2026, 11, 11, 10);
const scale = phaseScale(content), at = (id) => scale.findIndex((p) => p.id === id);
const spec = seriesOf(content, 'fighter');
const all = seriesLevels(content, 'fighter');
const laneOf = (task) => all.filter((x) => spec.lanes[task].includes(x.row.task)).map((x) => x.level);
const taskOf = (id) => content.tasks.tasks.find((t) => t.id === id);
function saveAt(P) {
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier);
  let step = 0; while (step < tier.thresholds.length && phaseAt(content, tier.id, step) !== P) step += 1;
  return { ...newState(content, 'zh', NOW), tier: tier.id, step, seed: `ladder-${P}` };
}
const rungs = laneOf('qiecuo');

test('who deals: 心魔 from the shadows, 切磋 and the 山门 from the disciples — at every phase, never the other lane', () => {
  // 心魔二重 · 四重's story pages are branch slots of the shadows lane (step 4, 2026-12-12; tests/fighter-slots.test.mjs)
  // 后山崖顶's 秦雁 (D-5's errand board): the disciples' lane held to her rungs by the task's `who`
  assert.deepEqual(Object.keys(spec.lanes).sort(), ['houshan-qinyan', 'mijing-xinmo', 'mingpai-xinmo', 'qiecuo', 'qulao-xinmo', 'shanmen-qinyan']);
  assert.equal(dealerOf(content, taskOf('mijing-xinmo')), 'mijing');
  for (const id of ['qiecuo', 'shanmen-qinyan', 'houshan-qinyan']) assert.equal(dealerOf(content, taskOf(id)), 'place', id);
  for (let P = at('qi-zero'); P <= at('foundation-da'); P += 1) {
    const s = saveAt(P);
    for (const lane of Object.keys(spec.lanes)) {
      const L = levelFor(content, s, 'fighter', { place: lane, now: NOW, lane });
      if (!L) continue;
      assert.ok(laneOf(lane).includes(L), `${lane} at ${scale[P].id}: ${L.id} is another lane's`);
      assert.ok(at(L.grade) <= P && at(L.grade) >= P - 1, `${lane} at ${scale[P].id}: ${L.id} (${L.grade}) outside his window`);
    }
  }
  assert.throws(() => levelFor(content, saveAt(at('qi-da')), 'fighter', { place: 'x', now: NOW }), /no lane/, 'no lane: a fault');
  // one opponent's board deals her rungs alone: 秦雁 at 练气中 and 大 (and 筑基小, one phase up); from 筑基中 on none in the ladder's
  // window — the deal replays her top (rules/series.mjs placeLevel, tests/series.test.mjs (a′)), the ladder itself unmoved
  const hers = (P) => levelFor(content, saveAt(P), 'fighter', { place: 'houshan-qinyan', now: NOW, lane: 'houshan-qinyan' });
  for (const P of [at('qi-zhong'), at('qi-da'), at('foundation-xiao')]) assert.equal(hers(P)?.who, 'qinyan', scale[P].id);
  assert.equal(hers(at('foundation-zhong')), null, '筑基中: none of hers in the ladder\'s window');
  assert.equal(seriesDeal(content, saveAt(at('foundation-zhong')), taskOf('houshan-qinyan'), NOW).lv, 'qiecuo-qinyan-lei', '筑基中: her top, replayed');
  // 切磋 opens at 练气中 (after the 大比) and deals through 筑基中; the 山门 the same
  for (const P of [at('qi-zhong'), at('qi-da'), at('foundation-xiao'), at('foundation-zhong')]) assert.ok(levelFor(content, saveAt(P), 'fighter', { place: 'qiecuo', now: NOW, lane: 'qiecuo' }), scale[P].id);
});

test('the disciples\' ladder: one new thing a rung, never repeated; 中, 大 and 基小 each hold rungs', () => {
  const things = rungs.map((l) => l.new?.thing);
  assert.ok(things.every(Boolean), 'each names its new thing');
  assert.equal(new Set(things).size, things.length, `no repeat: ${things}`);
  for (const l of rungs) assert.ok(l.new.zh && l.new.en && l.who, l.id);
  for (const p of ['qi-zhong', 'qi-da', 'foundation-xiao']) assert.ok(rungs.some((l) => l.grade === p), `${p}: a rung`);
  // a thing that is a move of hers is in her mind (tools/series-grade.mjs artsOf), so the grade counts it
  for (const l of rungs) if (['fu', 'wall', 'volley', 'beat', 'tilt', 'lei', 'ward'].includes(l.new.thing)) assert.ok(artsOf(l).includes(l.new.thing), `${l.id}: ${l.new.thing}`);
});

/* The hand of tests/xinmo.test.mjs: 200 ms, its own seeds. */
const N = 10;
function kept(l) {
  let sum = 0, won = 0;
  for (let i = 1; i <= N; i += 1) {
    let hp = 0;
    const look = (s, see) => { hp = s.me.hp; return bot(s, see); };
    const o = playOnce(F, look, { seed: `rung-${i}`, deal: { levels: [l] }, reaction: 200, limit: 400000 });
    if (o.won) { won += 1; sum += hp; }
  }
  return { won, blood: sum / N };
}
test('each rung: won by the human hand; a masher, a wall of blocks and an idle hand go down; each band up costs him more 血', () => {
  const toward = (x) => Math.sign(x.foe.x - x.me.x) || 1;
  const lazy = {
    mash: (x) => (x.end ? null : { g: (x.t / 150 | 0) % 2 ? 'light' : 'heavy' }), wall: (x) => (x.in.block ? null : { g: 'block', on: true }), idle: () => null,
    // 接镜's old holes (tests/fighter-hand.test.mjs): a forward flick, and a hand that only casts — the 掌心火 (his only one, 2026-12-21)
    flick: (x) => (x.end ? null : { g: 'walk', dir: (x.t / 100 | 0) % 2 ? toward(x) : 0 }),
    fire: (x) => (x.end || (x.me.cdPf ?? 0) > 0 ? null : { g: 'light', motion: ['d', 'df', 'f'] }), // each 掌心火 as it cools, nothing between
  };
  const band = {}, short = [];
  for (const l of rungs) {
    const k = kept(l);
    if (k.won < N - 1) short.push(`${l.id}:rung`);
    (band[l.grade] ??= []).push(k.blood);
    for (const [name, hand] of Object.entries(lazy)) for (let i = 1; i <= 3; i += 1) {
      const won = playOnce(F, hand, { seed: `rung-${i}`, deal: { levels: [l] }, limit: 400000 }).won;
      if (name !== 'fire') { assert.equal(won, false, `${l.id}: ${name} (seed ${i})`); continue; }
      if (won && short.at(-1) !== `${l.id}:zoner`) short.push(`${l.id}:zoner`); // a 掌心火 at every cooldown, standing: measured
    }
  }
  assert.deepEqual(short, shortOf(rungs.map((l) => l.id), ['rung', 'zoner']), 'the hand wins nine in ten of each rung and the lazy hands lose, but the ones measured short (fighter-sf-short.mjs)');
  const mean = (p) => band[p].reduce((a, b) => a + b, 0) / band[p].length;
  assert.ok(mean('qi-zhong') > mean('qi-da') + 5 && mean('qi-da') > mean('foundation-xiao'), `血 by band: ${['qi-zhong', 'qi-da', 'foundation-xiao'].map((p) => mean(p).toFixed(1))}`);
});
