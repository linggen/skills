// 守墙关's 兽潮 nights (games/shouqiang/tide.js): bot-proven, distinct, beasts of his 回 only, a small 大妖 on a boss night
// that lights 结印 and is never needed (the human-like hand wins without a cast). The full sweep: tools/tide-prove.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOTS, castJieyin, jieyinState, newGame, pick, sim, step, withRoots } from '../scripts/games/shouqiang/core.js';
import { tide } from '../scripts/games/shouqiang/tide.js';
import { levelDealt } from '../scripts/games/shouqiang.js';

const at = (p) => new URL(`../${p}`, import.meta.url);
const kit = withRoots(JSON.parse(readFileSync(at('worlds/jiuding/levels/shouqiang.json'), 'utf8')), JSON.parse(readFileSync(at('worlds/jiuding/creatures.json'), 'utf8')).creatures);
// a story board's own beast (creatures.json tupu_only `beasts`: 沂水's 鯥) has no 回, so the rules never open it (rules/reveal.mjs beastOpen)
const boardOnly = (JSON.parse(readFileSync(at('worlds/jiuding/creatures.json'), 'utf8')).tupu_only ?? []).flatMap((c) => c.beasts ?? []);
const SETS = { h05: ['yezhu', 'zheng'], h07: ['yezhu', 'zheng', 'qiuyu', 'heyu'], h09: ['yezhu', 'zheng', 'qiuyu', 'heyu', 'qique'] };
const ask = (seed, tier, boss, set) => tide.night(kit, { seed, tier, boss, open: (k) => SETS[set].includes(k) });
const levelOf = (n) => levelDealt(kit, n.deal, '');

test('one ask, one night; 300 seeds, 300 layouts; only his 回\'s beasts; the deal is laid on a row the phone ships', () => {
  assert.deepEqual(ask('a', 0.5, true, 'h07'), ask('a', 0.5, true, 'h07'));
  const sigs = new Set(Array.from({ length: 300 }, (_, i) => ask(`s${i}`, (i % 5) / 4, i % 3 === 0, 'h09').sig));
  assert.equal(sigs.size, 300);
  for (const set of Object.keys(SETS)) for (let i = 0; i < 40; i += 1) {
    const n = ask(`k${i}`, i / 40, true, set);
    assert.ok(n.kinds.every((k) => SETS[set].includes(k)), `${set}: ${n.kinds}`);
    assert.equal(n.boss, set !== 'h05', `${set}: a 大妖 only where one is open`);
    assert.ok(kit.levels.some((l) => l.id === n.deal.lv) && n.deal.tide);
  }
  // A plain night has none; the places come round.
  assert.equal(ask('p', 1, false, 'h09').boss, false);
  const places = new Set(Array.from({ length: 30 }, (_, i) => ask(`q${i}`, 0, false, 'h05').deal.over.place));
  assert.ok(places.size >= 3, [...places].join());
});

test('every sampled night is won by the human-like hand without 结印 (each on most seeds); nothing done loses', () => {
  const rows = [];
  for (const set of Object.keys(SETS)) for (const tier of [0, 0.5, 1]) for (const boss of [false, true]) for (const seed of ['t0', 't1']) {
    const n = ask(`${seed}|${set}|${tier}`, tier, boss, set), lv = levelOf(n);
    const won = ['x0', 'x1', 'x2', 'x3'].filter((x) => sim(kit, lv, BOTS.human, { seed: x }).won).length;
    rows.push({ set, tier, boss, won });
    assert.ok(won >= 2, `${set} tier ${tier}${boss ? ' 大妖' : ''}: the human hand won ${won}/4`);
  }
  const rate = rows.reduce((a, r) => a + r.won, 0) / (rows.length * 4);
  assert.ok(rate >= 0.8, `human ${Math.round(rate * 100)}%`);
  const lazy = levelOf(ask('lz', 0, false, 'h05'));
  assert.ok(['x0', 'x1'].every((x) => !sim(kit, lazy, BOTS.lazy, { seed: x }).won), 'the heroes alone never hold it');
});

test('a 大妖 night: the 大妖 comes in the last wave, small, and 结印 is lit while it is up', () => {
  const n = ask('boss', 0, true, 'h07'), lv = levelOf(n);
  assert.ok(lv.waves.at(-1).some((g) => g[0] === 'heyu'));
  assert.ok(lv.bossHp > 0 && lv.bossHp < 0.5);
  assert.equal(kit.beasts.heyu.name.zh, '合窳');
  assert.equal(kit.beasts.heyu.size, 200);
  const g = newGame(kit, lv, { seed: 'b' });
  let lit = false;
  for (let t = 0; t < 900 && !['won', 'lost'].includes(g.phase); t += 0.1) {
    if (g.phase === 'pick') pick(g, BOTS.greedy(g));
    step(g, 0.1);
    if (g.beasts.some((b) => b.boss && b.hp > 0)) { lit = jieyinState(g).on; break; }
  }
  assert.ok(lit, '结印 offered while the 大妖 is on the field');
});

test('a damaging seal takes 40% at base mastery: the third lands the kill', () => {
  for (const mastery of [1, 1.5, 2]) {
    const lv = { ...levelOf(ask('cast', 0, true, 'h07')), mastery: { feijian: mastery } };
    const g = newGame(kit, lv), hp = 2400;
    g.phase = 'wave'; g.cool.sword = g.cool.fox = 999;
    const b = { id: 999, kind: 'heyu', boss: true, hp, max: hp, x: 270, y: 400, speed: 0, r: 30, hitBy: new Set(), wailIn: 999 };
    g.beasts.push(b);
    const damage = Math.round(hp * kit.beasts.heyu.spellShare * mastery);
    for (let i = 1; i <= 3 && b.hp > 0; i++) {
      g.cool.jieyin = 0;
      assert.ok(castJieyin(g, 'feijian'));
      for (let t = 0; t < 1.2; t += 1 / 60) step(g, 1 / 60);
      assert.equal(b.hp, hp - i * damage);
      if (mastery === 1 && i === 2) assert.ok(b.hp > 0);
    }
    assert.ok(b.hp <= 0);
  }
});

// Stage two of the realm pass (2026-12-10): a night plays at his rung's realm (rules/shouchao.mjs rungAsk → `ask.phase.realm`), so its
// beasts' skills open by it — 鬿雀's 食人 from 气·大 on, never on a 小成 night; and the beasts that bring a skill of their own
// (苍鹰 · 豺 · 当康, once his 回 has met them) come one kind a night.
test('a night plays at its rung\'s realm: its beasts\' skills open by it (食人 on a 大成 night, not on a 小成 one)', async () => {
  const { beastsOf } = await import('../scripts/games/shouqiang/core.js');
  const { rungAsk } = await import('../scripts/rules/shouchao.mjs');
  const phases = JSON.parse(readFileSync(at('worlds/jiuding/tasks/world.json'), 'utf8')).tasks.find((t) => t.shouchao).shouchao.phases;
  for (const r of phases.rungs) assert.equal(rungAsk(r, 'shouqiang').realm, r.phase, `${r.phase}: the ask carries the rung's realm`);
  const open = (k) => SETS.h09.includes(k);
  const nightAt = (realm) => tide.night(kit, { seed: 'realm', tier: 0.6, open, phase: { cards: ['jian', 'huo', 'han', 'lei'], places: ['shanmen'], groups: 2, realm } });
  for (const [realm, snatch] of [['qi-xiao', false], ['qi-da', true], ['foundation-da', true]]) {
    const n = nightAt(realm), lv = levelOf(n);
    assert.equal(lv.realmPhase, realm);
    assert.equal(beastsOf(kit, lv).qique.open.includes('shiren'), snatch, `${realm}: 食人 ${snatch ? 'opens' : 'stays shut'}`);
  }
  // past the last 阵法 rung (筑基中 · 大成), every skill a row names is open
  assert.deepEqual(beastsOf(kit, { ...levelOf(nightAt('foundation-da')) }).shuanglong.open, kit.beasts.shuanglong.skills);
});

test('the beasts with a skill of their own come one kind a night, and only once his 回 has met them', () => {
  const OWN = ['cangying', 'chai', 'dangkang'], all = [...SETS.h09, ...OWN];
  const seen = new Set();
  for (let i = 0; i < 60; i += 1) {
    const n = tide.night(kit, { seed: `own${i}`, tier: (i % 5) / 4, boss: i % 3 === 0, open: (k) => all.includes(k), phase: { realm: 'qi-zhong' } });
    const own = n.kinds.filter((k) => OWN.includes(k));
    assert.ok(own.length <= 1, `night ${i}: ${own}`);
    own.forEach((k) => seen.add(k));
  }
  assert.deepEqual([...seen].sort(), OWN, 'each comes on some night');
  for (let i = 0; i < 20; i += 1) assert.ok(!ask(`old${i}`, 0.5, false, 'h09').kinds.some((k) => OWN.includes(k)), 'none before they are met');
});

test('冰夷双龙 is a 大妖 of 筑基 nights (its 双龙 opens at 基·小): never below, about half the boss nights from there, won like 合窳\'s, lost standing still', () => {
  const open = (k) => k !== 'leader' && !boardOnly.includes(k);
  const bossOf = (n) => levelOf(n).waves.at(-1).find((g) => kit.beasts[g[0]]?.boss)?.[0];
  const night = (seed, realm) => tide.night(kit, { seed, tier: 0.8, boss: true, open, phase: { realm } });
  for (const realm of ['qi-xiao', 'qi-zhong', 'qi-da']) for (let i = 0; i < 40; i += 1) assert.equal(bossOf(night(`sl${i}`, realm)), 'heyu', `${realm}: 合窳 only`);
  const at = Array.from({ length: 60 }, (_, i) => night(`sl${i}`, 'foundation-xiao'));
  const twins = at.filter((n) => bossOf(n) === 'shuanglong');
  assert.ok(twins.length >= 15 && twins.length <= 45, `双龙 on ${twins.length}/60 筑基 boss nights`);
  // the same night's layout without 双龙 (its own stream draws the 大妖): only the boss differs, never the sig's waves (compared at
  // 基·小 itself — its rung sends kinds a 气 night does not, tide.js SPAN)
  const i = at.indexOf(twins[0]);
  const noTwins = tide.night(kit, { seed: `sl${i}`, tier: 0.8, boss: true, open: (k) => open(k) && k !== 'shuanglong', phase: { realm: 'foundation-xiao' } });
  assert.equal(twins[0].sig.replaceAll('shuanglong', 'heyu'), noTwins.sig);
  // 银月's line names tonight's 大妖 (the kit's own level that brings it says it)
  assert.ok(levelOf(twins[0]).moments.boss.some((l) => l.zh.includes('双龙')));
  let won = 0, plays = 0;
  for (const n of twins.slice(0, 6)) {
    const lv = levelOf(n);
    for (const x of ['x0', 'x1', 'x2']) { won += sim(kit, lv, BOTS.human, { seed: x }).won ? 1 : 0; plays += 1; }
    assert.ok(!sim(kit, lv, BOTS.lazy, { seed: 'x0' }).won, 'the heroes alone never hold it');
  }
  assert.ok(won / plays >= 0.7, `human ${won}/${plays} on 双龙 nights`);
});
