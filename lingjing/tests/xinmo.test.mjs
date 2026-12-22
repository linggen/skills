// 心魔 — 秘境探险's heart-demon room (rules/mijing.mjs, worlds/jiuding/mijing.json `deals` · gedou; 2026-10-31): 格斗 against
// 沈小满's own shadow. Its weight in the deal draw, a board in every 重, the room hosting a level of the 心魔 series
// (games.json `series.fighter`, 2026-12-06: seven shadows by his realm — the mirror `xinmo` among them: his sheet washed
// dark, his clips for her moves, his own moves turned on him), and every shadow won by a human-like hand while a masher, a
// wall of blocks and an idle hand go down. tests/series.test.mjs holds how they are graded and dealt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo, task, win } from '../scripts/rules.mjs';
import { VERBS } from '../scripts/rules/verbs.mjs';
import { mapOf } from '../scripts/rules/mijing.mjs';
import * as F from '../scripts/games/fighter.js';
import { levelFor, tierFloor } from '../scripts/rules/series.mjs';
import { SCORES, artsOf } from '../tools/series-grade.mjs';
import { bot } from '../scripts/games/bots/fighter.js';
import { playModule, playOnce } from '../tools/board-bots.mjs';
import fs from 'node:fs';

const content = loadContent();
const M = content.mijing;
const NOW = new Date(2026, 9, 31, 10, 0);
const ctx = () => ({ now: NOW, quests: [] });
const call = (verb, s, args) => VERBS[verb](s, content, ctx(), args);
const row = content.games.games.find((g) => g.id === 'fighter' && g.task === 'mijing-xinmo');
const L = row.levels.find((l) => l.id === 'xinmo');

test('心魔 is drawn: 格斗 is a deal of the 秘境 (weight above 0) in every 重, its level the series\' (no table of its own), its room the 心魔\'s', () => {
  const deal = M.deals.pool.find((d) => d.id === 'gedou');
  assert.ok(deal.weight > 0);
  assert.equal(deal.room, 'xinmo');
  assert.equal(M.kinds.xinmo.play, 'board');
  assert.equal(deal.task, 'mijing-xinmo');
  assert.equal(deal.lv, undefined, 'the 重 hold no level: the series deals one by his realm (rules/series.mjs levelFor)');
  const tk = content.tasks.tasks.find((t) => t.id === 'mijing-xinmo');
  assert.deepEqual([tk.kind, tk.game, tk.mijing, tk.period], ['board', 'fighter', true, 'day']);
  assert.ok(L, 'the mirror `xinmo` stays a level (a run already dealt it plays it)');
  // somewhere in a few maps a 心魔 room comes up
  const seen = M.tiers.flatMap((t) => Array.from({ length: 12 }, (_, i) => mapOf(content, t, `xm-${i}`).layers.flat())).flat();
  assert.ok(seen.some((r) => r.kind === 'xinmo'), 'a 心魔 room in the draw');
});

test('the mirror: 小满\'s own sheet washed dark, his clips for every move she makes, his moves turned on him', () => {
  const look_ = L.foe.look;
  assert.equal(look_.sheet, L.me.look.sheet, 'his own frames');
  assert.equal(look_.tint.length, 4);
  const sheet = JSON.parse(fs.readFileSync(new URL(`../worlds/jiuding/${look_.sheet}.json`, import.meta.url), 'utf8'));
  for (const k of ['poke', 'thrust', 'ice', 'feijian', 'edge', 'glow', 'hold', 'strike', 'slip', 'block']) assert.ok(sheet.clips[look_.clips[k] ?? k], `${k} → a clip he has`);
  const R = L.foe.rules;
  assert.equal(R.moves.ice.kind, 'palmfire', 'his 掌心火 for her ice');
  assert.ok(R.ai.sp.rise > 0 && R.ai.sp.spin > 0, 'his 升龙 and 旋风腿 (2026-12-21: his own three, the 飞剑 gone from his hand and so from hers)');
  for (const l of row.levels) assert.equal(l.foe.rules.ai.feijian, 0, `${l.id}: no 飞剑`);
  assert.deepEqual([R.ai.edge, R.ai.palmOn], [false, false], 'none of 秦雁\'s tricks');
  assert.equal(L.stage.win, 'yield');
});

test('the shadow casts what he casts: the 掌心火 flies, 升龙 and 旋风腿 are thrown', () => {
  let s = F.newGame('mirror', 1, { levels: [L] });
  const kinds = new Set();
  // he stands off at range and never falls (a dummy): the shadow's ranged moves come
  for (let t = 0; t < 90000 && s.live; t += 10) {
    s = F.tick(s, 10);
    for (const x of s.shots) if (x.who === 'foe') kinds.add(x.kind);
    if (s.foe.act?.sp) kinds.add(s.foe.act.k);
    s.me.hp = 100; s.me.down = 0;
    if (s.foe.qi < 100) s.foe.qi += 0.2;
    if (t % 9000 < 4500 && Math.abs(s.foe.x - s.me.x) < 200 && !s.foe.act) s.me.x = s.foe.x > 550 ? s.foe.x - 360 : s.foe.x + 360;
  }
  for (const k of ['palmfire', 'rise', 'spin']) assert.ok(kinds.has(k), k);
});

/* No 绝 of his (2026-12-21, Hanli: 「绝「两样」 这个就不太好」 · 「不要加超必杀」): 小满 has none, and the shadow mirrors him — no
   「两样 · 影」 move, line, clip or HUD stock on any of the seven, her mind never reaches for one (`ai.qi` 0) and her 气 never fills
   (`ai.qiGain` 0: it fed the 绝 alone), and played out no shadow makes
   it: no 剑气 (core's own default move would stand in for a missing one), no cut-in, no wave along the boards. */
test('心魔 has no 绝: no 「两样」 on any shadow, and none is ever played', () => {
  for (const l of row.levels) {
    assert.equal(l.foe.rules.moves.jianqi, undefined, `${l.id}: no 「两样 · 影」 move`);
    assert.equal(l.foe.rules.ai.qi, 0, `${l.id}: her mind never reaches for a 绝`);
    assert.equal(l.foe.rules.ai.qiGain, 0, `${l.id}: her 气 never fills (no stock of a 绝 on the HUD)`);
    assert.equal(l.words?.full, undefined, `${l.id}: no 绝 word for the HUD`);
    assert.equal(l.lines.jianqi, undefined, `${l.id}: no 「两样」 line`);
    assert.equal(l.foe.look.clips?.jianqi, undefined, `${l.id}: no clip for it`);
    assert.doesNotMatch(JSON.stringify([l.how, l.lines, l.ready ?? null]), /两样|绝|super/i, `${l.id}: no word of it`);
  }
  for (const l of row.levels) { // played as it comes: her 气 never fills, so no stock is ever drawn
    let s = F.newGame('no-jue', 1, { levels: [l] });
    for (let t = 0; t < 40000 && s.live; t += 10) { s = F.tick(s, 10); s.me.hp = 100; s.me.down = 0; assert.equal(s.foe.qi, 0, `${l.id}: her 气 at ${t} ms`); }
  }
  for (const l of row.levels) for (let i = 1; i <= 6; i += 1) {
    let s = F.newGame(`no-jue-${i}`, 1, { levels: [l] });
    for (let t = 0; t < 40000 && s.live; t += 10) {
      s = F.tick(s, 10);
      s.me.hp = 100; s.me.down = 0; s.foe.qi = 300; // he stands and never falls; her stocks always full — a 绝 had every chance
      assert.notEqual(s.foe.act?.k, 'jianqi', `${l.id}: a 剑气 at ${t} ms`);
      assert.equal(s.cutin, null, `${l.id}: a cut-in at ${t} ms`);
      assert.ok(!s.shots.some((x) => x.who === 'foe' && x.kind === 'wave'), `${l.id}: a wave along the boards`);
    }
  }
});

test('the ladder: each shadow is the mirror but for his mind (`foe.rules.ai`), and each next one plays as many arts or more and answers sooner', () => {
  const bare = (l) => { const c = structuredClone(l); for (const k of ['id', 'grade', 'score', 'name', 'how']) delete c[k]; delete c.foe.rules.ai; delete c.me.book; delete c.hint; return c; }; // `me.book` and the hint (it names the buttons he has) are his hand by the book (core.ART_FROM), not the shadow's
  assert.equal(row.levels.length, 7);
  let prev = null;
  for (const l of row.levels) {
    assert.deepEqual(bare(l), bare(L), `${l.id}: only its name, its words and its mind (and the hand the book gives him) differ from the mirror`);
    if (prev) {
      assert.ok(artsOf(l).length >= artsOf(prev).length, `${l.id}: fewer arts than ${prev.id}`);
      assert.ok(SCORES.shadow(l) > SCORES.shadow(prev), `${l.id}: no harder than ${prev.id}`);
    }
    prev = l;
  }
  assert.ok(artsOf(row.levels[0]).length < artsOf(L).length, 'the first shadow plays fewer arts than the mirror');
});

/* Stage two of the realm pass (2026-12-10, Hanli: 「按照境界…都对上」): the ladder is felt, not only graded. Step 3 of the 格斗
   series (2026-12-11, 「越往后, 花样越多, 难度越高」): every layer strictly harder than the one below — a human-like hand (it parries
   and goes in by the book from 古七, games/bots/fighter.js) keeps at least RISE less of his 血 each layer up (60 seeds: the
   spread between seed sets measured about 2), and 七重 costs him 30 more than 一重. Before step 3, 五 · 六 · 七重 kept 59 · 49 · 52:
   六重 and 七重 had only quicker eyes; now they have his 随风 and his 入隙. And no shadow casts the 掌心火 before 三重 (练气中成):
   the book's 火弹 comes with 古六's 掐诀 (第六回), after the 秘境 where 二重 stands (第五回). */
const RISE = 3;
test('the ladder is felt: a human-like hand keeps strictly less 血 each layer up; no 掌心火 before 三重, as the book teaches the 火弹 in 古六', () => {
  const kept = (lv) => {
    let sum = 0;
    for (let i = 1; i <= 60; i++) {
      let hp = 0;
      const look = (s, see) => { hp = s.me.hp; return bot(s, see); };
      const o = playOnce(F, look, { seed: `climb-${i}`, deal: { levels: [lv] }, limit: 180000 });
      sum += o.won ? hp : 0;
    }
    return sum / 60;
  };
  const blood = row.levels.map(kept);
  blood.forEach((b, k) => { if (k) assert.ok(b <= blood[k - 1] - RISE, `${row.levels[k].id} kept ${b}, ${row.levels[k - 1].id} ${blood[k - 1]}: not ${RISE} harder than the layer below`); });
  assert.ok(blood[0] - blood.at(-1) >= 30, `一重 ${blood[0]} → 七重 ${blood.at(-1)}: the climb is not felt`);
  for (const id of ['xinmo-1', 'xinmo-2']) assert.ok(!artsOf(row.levels.find((l) => l.id === id)).includes('ice'), `${id}: 掌心火 before 古六's 火弹`);
});

test('the shadows are named in order, 一重 … 七重 (Hanli 2026-12-09), each with its own line of what it adds; ids never change', () => {
  assert.deepEqual(row.levels.map((l) => l.id), ['xinmo-1', 'xinmo-2', 'xinmo-3', 'xinmo-4', 'xinmo', 'xinmo-6', 'xinmo-7']);
  const zh = ['一重', '二重', '三重', '四重', '五重', '六重', '七重'], en = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh'];
  row.levels.forEach((l, k) => {
    assert.deepEqual(l.name, { zh: `心魔 · ${zh[k]}`, en: `Heart demon · ${en[k]} layer` }, l.id);
    assert.ok([...l.how.zh.desk].length <= 12 && l.how.zh.desk === l.how.zh.touch, `${l.id}: one short line of what it adds`);
  });
  // the line is true: each layer's new arts (the words say what the grader counts, tools/series-grade.mjs artsOf)
  const added = row.levels.map((l, k) => artsOf(l).filter((a) => !(k && artsOf(row.levels[k - 1]).includes(a))));
  assert.deepEqual(added.map((a) => a.length > 0), [true, true, true, true, true, true, true], 'arts added at every layer');
  assert.deepEqual([added[5], added[6]], [['suifeng'], ['ruxi']], '六重 his 随风, 七重 his 入隙 (review § 4.4)');
});

test('the 游戏厅: the row\'s chips play its own shadows (games/fighter.js pickLevel by the row\'s `data.level`), never another bout', () => {
  row.levels.forEach((l, k) => assert.equal(F.pickLevel(content.games, row.data ?? {}, `?lv=${k + 1}`).id, l.id, `chip ${k + 1}`));
});

test('the bout, every shadow: a human-like hand and a 320 ms one win within three tries (as tests/fighter-reach.test.mjs asks of every 格斗 level); a masher, a wall of blocks and an idle hand go down', () => {
  const mash = (x) => (x.end ? null : { g: (x.t / 150 | 0) % 2 ? 'light' : 'heavy' });
  const wall = (x) => (x.in.block ? null : { g: 'block', on: true });
  for (const lv of row.levels) {
    const d = { levels: [lv] };
    assert.ok(playModule(F, bot, { tries: 3, deal: d, limit: 180000 }).won, `${lv.id}: a human-like hand`);
    assert.ok(playModule(F, bot, { tries: 3, deal: d, limit: 180000, reaction: 320 }).won, `${lv.id}: a 320 ms hand`);
    for (const [name, b] of [['mash', mash], ['wall', wall], ['idle', () => null]]) assert.ok(!playModule(F, b, { tries: 3, deal: d, limit: 180000 }).won, `${lv.id}: ${name} won`);
  }
});

test('a 心魔 room in a run hosts the bout: Look deals the level, a win hands in by its stars', () => {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  let s;
  try { s = playTo(content, newState(content, 'zh', NOW), 'wm-yaban', { now: NOW }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  s.place = 'shimen'; s.bag[M.key] = 2;
  s = call('mijing', s, { action: 'enter', tier: 1, seed: 'xinmo' }).state;
  s.mijing.run.at = '1a'; s.mijing.run.room = { id: '1a', kind: 'yao', phase: 'done' };
  const r2 = s.mijing.run.map.layers[1][0];
  r2.kind = 'xinmo'; r2.deal = 'gedou';
  s.mijing.run.map.ways['1a'] = [r2.id];
  s = call('mijing', s, { action: 'go', room: r2.id }).state;
  assert.equal(s.mijing.run.room.board.task, 'mijing-xinmo');
  const t = look(s, content, ctx()).tasks.find((x) => x.id === 'mijing-xinmo');
  assert.ok(t?.deal, 'offered with its deal');
  const run = s.mijing.run, want = levelFor(content, s, 'fighter', { place: `mijing|${run.seed}|${r2.id}`, now: new Date(run.started ?? 0), floor: tierFloor(content, M.tiers[0]), lane: 'mijing-xinmo' });
  assert.ok(want, 'the series deals him a shadow');
  assert.equal(run.room.board.lv, want.id, 'the room keeps the series\' level');
  assert.equal(t.deal.lv, want.id);
  assert.deepEqual(t.deal.levels.map((l) => l.id), [want.id], 'Look hands the page that one level, not the row\'s first');
  assert.equal(F.pickLevel(content.games, t.deal).id, want.id, 'the mount finds it by the deal');
  const w = win(s, content, ctx(), { id: 'mijing-xinmo', stars: 3 });
  const done = task(w.state, content, ctx(), { action: 'done', id: 'mijing-xinmo' });
  assert.ok(done.result.ok, JSON.stringify(done.result));
  assert.equal(done.state.mijing.run.room.phase === 'done' || done.state.mijing.run.room.phase === 'reward', true);
});
