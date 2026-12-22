// 撒豆冲关 on the 筑基 nights of 兽潮 (Hanli 2026-12-21, of 第27潮: 「到筑基阶段了, 应该提高一下难度和花样. 现在太简单, 要不要把结印
// 加入?」): the 拦路头目 (core.js `maw`: line up and part round it), 结印 before the end beast (one cast, helpful, never
// needed, nothing at all without a camera), and the 练气 nights and story levels untouched by either.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOTS, castJieyin, humanBot, jieyinOf, jieyinState, newGame, partsAt, sim, step } from '../scripts/games/sadou/core.js';
import { tide } from '../scripts/games/sadou/tide.js';
import { offerJieyin } from '../scripts/games/jieyin/offer.js';
import { spellOf } from '../scripts/games/jieyin/spellbook.js';
import { openAt } from '../tools/tide-prove-sadou.mjs';
import { rungAsk, rungFair } from '../scripts/rules/shouchao.mjs';

const json = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const kit = json('worlds/jiuding/levels/sadou.json');
const { phases } = json('worlds/jiuding/tasks/world.json').tasks.find((t) => t.shouchao).shouchao;
const stored = json('worlds/jiuding/levels/tide.json').sadou.levels;
const laid = (deal) => ({ ...kit.levels.find((l) => l.id === deal.lv), ...deal.over });
const early = stored.filter((l) => l.phase.startsWith('qi-')), late = stored.filter((l) => l.phase.startsWith('foundation-'));
const base = laid(late[0].deal);
/* One maw alone on the road, met by `n` soldiers whose middle runs at `x`. */
const meet = (x, n, maw = { x: 0.24, r: 0.36, eat: 0.7 }) => {
  const g = newGame(kit, { ...base, start: n, track: [{ type: 'maw', beast: 'yezhu', at: 600, ...maw }] }, { seed: 'maw' });
  g.x = x; g.target = x;
  while (!g.items[0].done) step(g, 1 / 60);
  return g;
};

test('拦路头目: a crowd run straight at it parts and loses none; off its line it is bitten; standing still never parts', () => {
  const on = meet(0.24, 200), off = meet(-0.2, 200), still = meet(0, 200);
  assert.equal(on.count, 200);
  assert.equal(on.stats.split, 1);
  assert.ok(partsAt(on, on.items[0]));
  for (const g of [off, still]) {
    assert.ok(g.stats.lostMaw > 20, `bitten: ${g.stats.lostMaw}`);
    assert.equal(g.count, 200 - g.stats.lostMaw);
    assert.equal(g.stats.split, 0);
  }
  assert.ok(off.count > 0, 'a bite, never the whole crowd');
});

test('the 筑基 nights each have one 拦路头目 off the middle and one 结印; the 练气 nights and the story levels have neither', () => {
  for (const l of late) {
    const lv = laid(l.deal), maws = lv.track.filter((t) => t.type === 'maw');
    assert.equal(maws.length, 1, `level ${l.i}`);
    assert.ok(Math.abs(maws[0].x) > 0.16, 'standing in the middle never parts round it');
    assert.ok(l.kinds.includes(maws[0].beast), 'its beast is one of the night\'s');
    assert.equal(lv.cast, phases.rungs.find((r) => r.phase === l.phase).sadou.seal);
    assert.ok(lv.boss.at - lv.track.at(-1).at >= 1600, 'a clear road to make the seal on');
  }
  for (const lv of [...early.map((l) => laid(l.deal)), ...kit.levels]) {
    assert.ok(!lv.track.some((t) => t.type === 'maw'));
    assert.equal(lv.jieyin, undefined);
    assert.equal(jieyinOf(kit, lv), null);
  }
});

test('结印: offered once the road is clear and in the fight, one cast, its charm worth the spellbook\'s power and spent', () => {
  for (const l of late) {
    const lv = laid(l.deal), g = newGame(kit, lv, { seed: 's' }), c = kit.jieyin;
    assert.deepEqual(g.jieyin.moves.map((m) => m.id), [lv.cast], 'the night\'s one move');
    assert.equal(jieyinState(g).on, false, 'not while there is a road to steer');
    assert.equal(castJieyin(g, lv.cast), false);
    let soon = false, on = null;
    for (let t = 0; t < 200 && !on && g.phase !== 'lost'; t += 1 / 30) { g.target = BOTS.good(g) ?? g.target; step(g, 1 / 30); const s = jieyinState(g); soon ||= s.soon; if (s.on) on = g.phase; }
    assert.equal(on, 'run', 'before the end beast');
    assert.ok(soon, 'the ready card came first');
    assert.ok(castJieyin(g, lv.cast));
    assert.ok(Math.abs(g.charm.left - g.boss.hpMax * Math.min(c.cap, c.share * spellOf(lv.cast).power)) < 1e-9);
    assert.ok(g.charm.left <= g.boss.hpMax * 0.3, 'a help, never the fight');
    assert.equal(jieyinState(g).on, false, 'one cast a run');
    assert.equal(castJieyin(g, lv.cast), false);
  }
});

test('结印 the save has not learned falls back to 飞剑; a `hold` beast takes none', () => {
  const lv = laid(late.at(-1).deal);
  assert.deepEqual(jieyinOf(kit, lv, (m) => !m.from).moves.map((m) => m.id), ['feijian']);
  assert.equal(jieyinOf(kit, { ...lv, boss: { ...lv.boss, hold: 10 } }), null);
});

test('no camera, or seals not allowed: nothing is offered, and the run is the same run', async () => {
  const lv = laid(late[0].deal), level = { ...lv, jieyin: jieyinOf(kit, lv) };
  let loaded = 0;
  const load = async () => { loaded += 1; return { offerSeals: async () => null }; }; // helper.js with no camera
  const ask = (allowed) => offerJieyin(level, { ownerDocument: {} }, { lang: 'zh', game: {}, allowed, load });
  assert.equal(await ask(undefined), null);
  assert.equal(loaded, 0, 'not even loaded where it may not be offered');
  assert.equal(await ask(true), null);
  const { jieyin, cast, ...bare } = lv;
  const a = sim(kit, lv, humanBot('x'), { seed: 'x' }), b = sim(kit, bare, humanBot('x'), { seed: 'x' });
  assert.deepEqual([a.won, a.stars, a.stats], [b.won, b.stars, b.stats]);
});

test('measured on the stored 筑基 levels: won near the share asked with no 结印, falling rung by rung; a seal helps, and stays under what 练气 asks', () => {
  let was = 1;
  for (const r of phases.rungs.filter((x) => x.phase.startsWith('foundation-'))) {
    const fair = rungFair(phases, r).sadou, lvs = late.filter((l) => l.phase === r.phase).map((l) => laid(l.deal));
    const share = (casts) => lvs.flatMap((l, i) => Array.from({ length: 60 }, (_, j) => sim(kit, l, humanBot(`f${i}|${j}`), { seed: `f${i}|${j}`, casts }).won)).filter(Boolean).length / (lvs.length * 60);
    const bare = share(null), sealed = share(3);
    assert.ok(Math.abs(bare - fair) <= 0.1, `${r.phase}: ${bare.toFixed(2)} of ${fair}`);
    assert.ok(sealed > bare && sealed < 0.74, `${r.phase}: with a seal ${sealed.toFixed(2)}, without ${bare.toFixed(2)}`);
    assert.ok(fair < was); was = fair;
  }
});

test('the 练气 nights are the very ones made before: the stored levels, written before `split` and `seal`, are made again the same', () => {
  for (const n of [1, 5, 9, 11]) {
    const l = early[n - 1], r = phases.rungs.find((x) => x.phase === l.phase), open = new Set(openAt(l.hui));
    const again = tide.night(kit, { seed: `tide-level|sadou|${n - 1}|0`, tier: l.tier, boss: false, open: (k) => open.has(k), phase: rungAsk(r, 'sadou'), fair: rungFair(phases, r).sadou });
    assert.equal(again.sig, l.sig, `level ${n}`);
    assert.deepEqual(again.deal, l.deal, `level ${n}`);
  }
});
