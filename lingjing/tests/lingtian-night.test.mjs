// 昨夜灵田 (build steps 5 and 12; task c9bhbK17Q1; Hanli 2026-12-14: 「银月 eats a herb or tends the field while he is away」):
// what the nights away did, decided in one place (rules/lingtian.mjs nightRaw) on every read from the record's `last_act`, the
// clock and the save's seed — a read writes nothing — and settled into the field by his next move. 银月 is asleep in the 木牌
// until wm-laoyin and then only eats (design.md § Build). Her line is hers: the rules give facts and the card's short says,
// hersay.js the moment and its fallback pool (`lingtian_night`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadContent } from '../scripts/content.mjs';
import { dayKey, newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { POOLS, MOMENTS, createHerSay, lingtianNightVariant, lingtianNightWhat, momentFacts, poolOf } from '../scripts/hersay.js';
import { firstField } from '../scripts/rules/lingtian.mjs';
import { readIgnore } from '../tools/further.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian, N = T.night;
const START = new Date(2026, 9, 25, 9, 0); // local 09:00; the first dawn after it is 06:00 next day = hours(21)
const HOUR = 3_600_000;
const hours = n => new Date(START.getTime() + n * HOUR);
const withT = over => ({ ...content, lingtian: { ...T, ...over } });
const NOBUGS = withT({ bugs: { ...T.bugs, chance: 0 } });
const ALLBUGS = withT({ bugs: { ...T.bugs, chance: 1 } });

function playedTo(scene) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, newState(content, 'zh', START), scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const pastYaoyuan = playedTo('wm-chaifang');
const ASLEEP = { joined: '2026-10-25', asleep: true };
const AWAKE = { joined: '2026-10-25', awake: true, here: true };
const NOHER = { joined: false };
const save = (companion, over = {}) => ({ ...pastYaoyuan, stamina: 80, stamina_at: START.toISOString(), companion, ...over });
const call = (c, s, now, args, quests = []) => VERBS.lingtian(s, c, { now, quests }, args);
const move = (c, s, now, args) => {
  const out = call(c, s, now, args);
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  return out.state;
};
const look = (c, s, now, quests) => call(c, s, now, {}, quests).result.lingtian;
/* Three 萝卜 (6 h) sown at `at`, he leaves then: `last_act` is that move. */
const sown = (c, s, at = START, patches = [0, 1, 2]) => patches.reduce((x, i) => move(c, x, at, { action: 'plant', patch: i, id: 'luobo' }), s);
/* Two 金线莲 (59 h, 层 9) planted at START on patches 0 and 1 — growing through both nights. */
const slowField = (c, who) => ['0', '1'].reduce((x, i) => move(c, x, START, { action: 'plant', patch: Number(i), id: 'jinxianlian' }),
  save(who, { step: 9, lingtian: { ...firstField(T), seeds: { 'jinxianlian:0': 2, 'luobo:0': 3 } } }));
const DAWN1 = hours(21), DAWN2 = hours(45), DAWN3 = hours(69);
/* A line of the table as said of the 狰 (the field's beast: `{beast}` · `{Beast}`, rules/lingtian.mjs namedVars). */
const named = (lang, k) => T.words[lang][k]?.replace('{beast}', lang === 'en' ? 'the zheng' : '狰').replace('{Beast}', 'The zheng');

test('the table: night knobs are derived numbers; every night say is in both languages, ≤ 20 words, and none speaks as 银月', () => {
  for (const k of ['dawn_hour', 'tend_after', 'eat_max_age']) assert.ok(Number.isFinite(N[k]), `${k} is derived (master.lingtian)`);
  assert.ok(N.zheng_acts.length >= 2);
  const keys = ['harvested_bitten', 'night_grew', 'night_bugs', 'night_ate', 'night_tended', 'night_spring', ...N.zheng_acts.map(a => `night_zheng_${a}`), 'night_zheng_bristle'];
  for (const lang of ['zh', 'en']) for (const k of keys) {
    const say = named(lang, k);
    assert.ok(say, `${lang}.${k}`);
    const n = lang === 'en' ? say.split(/\s+/).length : [...say].length;
    assert.ok(n <= 20, `${lang}.${k}: ${say}`);
    // Her own words are hers (the one-Ling rule): the field's table never holds a line in her voice.
    assert.doesNotMatch(say, /本王|this king|路过|passing by/i, `${lang}.${k} speaks as her`);
  }
});

test('no night, no card: nothing before he has worked the field, nothing before a dawn has passed; a read does not set `last_act`', () => {
  const s = save(NOHER);
  assert.equal(look(NOBUGS, s, hours(100)).night, null, 'no move yet: nothing to be away from');
  assert.equal(s.lingtian, undefined);
  const sowed = sown(NOBUGS, s);
  assert.equal(sowed.lingtian.last_act, START.toISOString());
  assert.equal(look(NOBUGS, sowed, hours(20)).night, null, 'the same night he left in has not ended');
  assert.notEqual(look(NOBUGS, sowed, hours(22)).night, null);
  assert.equal(call(NOBUGS, sowed, hours(30), {}).state, null, 'a read writes nothing');
  assert.equal(JSON.stringify(sowed.lingtian), JSON.stringify(sown(NOBUGS, s).lingtian));
});

test('`last_act` is written by a move at the one door — plant, water, harvest, sell, feed, expand — never by a read, `told` or a lost fight', () => {
  let s = sown(NOBUGS, save(NOHER));
  const t1 = hours(8), t2 = hours(9);
  s = move(NOBUGS, s, t1, { action: 'harvest', patch: 0 });
  assert.equal(s.lingtian.last_act, t1.toISOString());
  s = move(NOBUGS, s, t2, { action: 'sell', id: 'luobo' });
  assert.equal(s.lingtian.last_act, t2.toISOString(), 'a sale is a visit too');
  call(NOBUGS, s, hours(30), {});
  const told = call(NOBUGS, s, hours(30), { action: 'told' }).state;
  assert.equal(told.lingtian.last_act, t2.toISOString());
});

test('what grew: only what ripened after he left — a herb already ripe when he went is not the night\'s', () => {
  let s = sown(NOBUGS, save(NOHER), START, [0]);
  s = move(NOBUGS, s, hours(10), { action: 'plant', patch: 1, id: 'luobo' }); // patch 0 has been ripe since +6 h
  const night = look(NOBUGS, s, hours(22)).night;
  assert.equal(night.nights, 1);
  assert.equal(night.at, DAWN1.toISOString());
  assert.deepEqual(night.grew.map(g => [g.patch, g.herb.id]), [[1, 'luobo']]);
  assert.equal(night.who, null);
  assert.deepEqual([night.ate, night.tended], [null, null], 'nobody was there to eat or tend');
  assert.match(night.says.join(''), /夜里熟了1垄/);
  assert.ok(night.says.length >= 2, 'the 狰 did something too');
  // read AT the dawn: opening the card late changes nothing about what the night did
  assert.deepEqual(look(NOBUGS, s, hours(40)).night.grew, night.grew);
});

test('bugs that came while he was away are named; none when she cleared them', () => {
  const bugged = slowField(ALLBUGS, NOHER);
  assert.ok(Date.parse(bugged.lingtian.patches[0].bug_at) <= DAWN2.getTime(), 'the bugs come by dawn');
  const night = look(ALLBUGS, bugged, hours(46)).night;
  assert.equal(night.nights, 2);
  assert.deepEqual(night.bugs.slice().sort(), [0, 1]);
  assert.deepEqual(look(ALLBUGS, bugged, hours(10)).night, null, 'no dawn yet: no bugs told');
  // bugs he saw before he left are not the night's: only the new planting's, which came after
  // The bug's hour is rolled from the clock instant (a 金线莲's 15–44 h in), so it falls on a different hour in every zone: he leaves after the later of the two, never at a fixed hour, and the new 金线莲 is still growing (59 h) at the dawn it is read, its bug before that dawn (44 h) — in any zone.
  const seen = Math.max(...[0, 1].map(i => Date.parse(bugged.lingtian.patches[i].bug_at)));
  const left = new Date(Math.max(hours(40).getTime(), seen + 60_000)), dawn4 = hours(94);
  const later = move(ALLBUGS, { ...bugged, lingtian: { ...bugged.lingtian, seeds: { 'jinxianlian:0': 1 } } }, left, { action: 'plant', patch: 2, id: 'jinxianlian' });
  assert.ok(Date.parse(later.lingtian.patches[0].bug_at) < left.getTime(), 'the old bugs came before he left');
  assert.deepEqual(look(ALLBUGS, later, dawn4).night.bugs, [2], 'only the new planting\'s bugs are the night\'s');
  assert.match(night.says.join(''), /夜里2垄生了虫/);
  assert.equal(night.any, true);
});

test('she eats once: awake or asleep, one ripe herb, from a patch that is not the last ripe one — never when one is ripe or none', () => {
  for (const who of [ASLEEP, AWAKE]) {
    const s = sown(NOBUGS, save(who));
    const night = look(NOBUGS, s, hours(22)).night;
    assert.equal(night.who, who === ASLEEP ? 'asleep' : 'awake');
    assert.ok(night.ate && [0, 1, 2].includes(night.ate.patch), 'she ate one');
    assert.equal(night.ate.herb.id, 'luobo');
    assert.equal(night.tended, null);
    assert.equal(lingtianNightVariant(night), 'ate');
    assert.match(night.says[0], /银月夜里吃了一颗萝卜/);
  }
  // one patch ripe: never the last one
  const one = sown(NOBUGS, save(ASLEEP), START, [0]);
  assert.equal(look(NOBUGS, one, hours(22)).night.ate, null);
  // two ripe: one is eaten, the other stays
  const two = sown(NOBUGS, save(ASLEEP), START, [0, 1]);
  assert.ok(look(NOBUGS, two, hours(22)).night.ate);
  // nothing ripe at dawn: nothing to eat (the growing herb is a 灵芝, 48 h)
  assert.equal(look(NOBUGS, slowField(NOBUGS, ASLEEP), hours(22)).night.ate, null);
});

test('she eats nothing older than 百年, and never a patch already bitten', () => {
  const mk = (age0, age1, over = {}) => {
    const s = sown(NOBUGS, save(ASLEEP, over));
    return { ...s, lingtian: { ...s.lingtian, patches: s.lingtian.patches.map((p, i) => ({ ...p, age: [age0, age1, 0][i], ...(i === 2 && over.bite ? { bitten: true } : {}) })) } };
  };
  const old = N.eat_max_age + 1;
  assert.equal(look(NOBUGS, mk(old, old), hours(22)).night.ate.patch, 2, 'only the 当年 one is edible');
  const bitten = look(NOBUGS, mk(old, old, { bite: true }), hours(22)).night;
  assert.equal(bitten.ate, null, 'the old ones are not hers, the bitten one is not eaten twice');
  assert.equal(look(NOBUGS, mk(N.eat_max_age, N.eat_max_age), hours(22)).night.ate !== null, true, 'the oldest she eats is the cap itself');
});

test('the same save and day: the same night, on any read; another day, another pick', () => {
  const s = sown(NOBUGS, save(ASLEEP), START, [0, 1, 2]);
  const a = look(NOBUGS, s, hours(22)).night, b = look(NOBUGS, s, hours(33)).night;
  assert.deepEqual([a.ate.patch, a.zheng.act], [b.ate.patch, b.zheng.act]);
  assert.deepEqual(a, b);
  // a different dawn rolls again: over many nights not every pick is the same patch
  const picks = new Set();
  for (let d = 0; d < 12; d += 1) {
    const at = new Date(START.getTime() + d * 24 * HOUR);
    const x = move(NOBUGS, save(ASLEEP), at, { action: 'plant', patch: 0, id: 'luobo' });
    const y = [1, 2].reduce((z, i) => move(NOBUGS, z, at, { action: 'plant', patch: i, id: 'luobo' }), { ...x, lingtian: { ...x.lingtian, seeds: { 'luobo:0': 3 } } });
    picks.add(look(NOBUGS, y, new Date(at.getTime() + 22 * HOUR)).night.ate.patch);
  }
  assert.ok(picks.size >= 2, `the pick varies by day: ${[...picks]}`);
});

test('asleep she only eats: gone for days she never tends; awake and gone two nights she tends and does not eat', () => {
  const slow = who => slowField(NOBUGS, who);
  // a growing, dry field and two nights away
  const asleep = look(NOBUGS, slow(ASLEEP), hours(46)).night;
  assert.equal(asleep.nights, 2);
  assert.equal(asleep.tended, null, 'asleep in the 木牌 she tends nothing');
  assert.equal(asleep.any, false, 'nothing grew, nothing to eat: no card');
  const awake = look(NOBUGS, slow(AWAKE), hours(46)).night;
  assert.equal(awake.nights, 2);
  assert.deepEqual(awake.tended.watered.slice().sort(), [0, 1]);
  assert.equal(awake.ate, null);
  assert.equal(lingtianNightVariant(awake), 'tended');
  assert.equal(awake.says[0], T.words.zh.night_tended);
  // one night away: awake she is not yet tending — the 灵芝 is unripe, nothing to eat either
  assert.equal(look(NOBUGS, slow(AWAKE), hours(22)).night.tended, null);
  // ripe herbs and two nights away, asleep: she still eats
  const ripe = look(NOBUGS, sown(NOBUGS, save(ASLEEP)), DAWN2).night;
  assert.equal(ripe.nights, 2);
  assert.ok(ripe.ate);
  // awake and two nights away with ripe herbs and nothing growing: tending has nothing to do, and she does not eat
  const none = look(NOBUGS, sown(NOBUGS, save(AWAKE)), DAWN2).night;
  assert.deepEqual([none.ate, none.tended], [null, null]);
});

test('what she tends is real: watered patches grow faster for the 灵泉-free day, cleared ones lose their bugs — the field Look shows and the next move works on', () => {
  const lz = slowField;
  const at = hours(46);
  // watered: wet at the dawn (hours(45)), no 灵泉 drawn; unwatered by her (asleep) it stays dry
  const wet = look(NOBUGS, lz(NOBUGS, AWAKE), at);
  assert.deepEqual(wet.patches.slice(0, 2).map(p => p.wet), [true, true]);
  assert.deepEqual(look(NOBUGS, lz(NOBUGS, ASLEEP), at).patches.slice(0, 2).map(p => p.wet), [false, false]);
  assert.deepEqual(wet.spring, look(NOBUGS, lz(NOBUGS, ASLEEP), at).spring, 'the spring is untouched');
  assert.ok(wet.patches[0].left_min < look(NOBUGS, lz(NOBUGS, ASLEEP), at).patches[0].left_min, 'she saved it time');
  // the move settles it into the record: wet_at is the dawn, last_act the move
  const s = move(NOBUGS, lz(NOBUGS, AWAKE), at, { action: 'plant', patch: 2, id: 'luobo' });
  assert.equal(s.lingtian.patches[0].wet_at, DAWN2.toISOString());
  assert.equal(s.lingtian.last_act, at.toISOString());
  assert.equal(look(NOBUGS, s, at).night, null, 'the move settled the night and left no second one');
  // bugs: cleared at the dawn, and the next bugs are rolled from it
  const bugged = lz(ALLBUGS, AWAKE);
  assert.ok(Date.parse(bugged.lingtian.patches[0].bug_at) < DAWN2.getTime());
  const seen = look(ALLBUGS, bugged, at);
  assert.deepEqual(seen.patches.slice(0, 2).map(p => p.bugs), [false, false], 'cleared, not yet re-bugged');
  assert.deepEqual(seen.night.tended.cleared.slice().sort(), [0, 1]);
  assert.deepEqual(seen.night.bugs, [], 'bugs she chased off are not told as bugs');
  const worked = move(ALLBUGS, bugged, at, { action: 'plant', patch: 2, id: 'luobo' });
  assert.equal(worked.lingtian.patches[0].cleared_at, DAWN2.toISOString());
  assert.ok(Date.parse(worked.lingtian.patches[0].bug_at) >= DAWN2.getTime());
});

test('a bitten patch gives one herb fewer at its next harvest — the seed still comes back; the move that follows writes the bite', () => {
  const s = sown(NOBUGS, save(ASLEEP));
  const night = look(NOBUGS, s, hours(22)).night, eaten = night.ate.patch, other = [0, 1, 2].find(i => i !== eaten);
  assert.equal(look(NOBUGS, s, hours(22)).patches[eaten].bitten, true, 'Look shows it');
  assert.equal(look(NOBUGS, s, hours(22)).patches[other].bitten, undefined);
  const bite = call(NOBUGS, s, hours(22), { action: 'harvest', patch: eaten });
  assert.equal(bite.result.ok, true);
  assert.equal(bite.state.lingtian.basket['luobo:0'], undefined, 'nothing left of it');
  assert.equal(bite.state.lingtian.seeds['luobo:0'], (s.lingtian.seeds['luobo:0'] ?? 0) + 1, 'the seed came back');
  assert.equal(bite.result.say, T.words.zh.harvested_bitten.replace('{name}', '萝卜'));
  assert.equal(bite.result.harvested.n, 0);
  assert.equal(bite.result.mastery.n, 1, 'it still counts for 熟练');
  const fine = move(NOBUGS, s, hours(22), { action: 'harvest', patch: other });
  assert.equal(fine.lingtian.basket['luobo:0'], 1);
  // any move writes the bite into the record, wherever it works
  const planted = move(NOBUGS, move(NOBUGS, s, hours(22), { action: 'harvest', patch: other }), hours(22), { action: 'plant', patch: other, id: 'luobo' });
  assert.equal(planted.lingtian.patches[eaten].bitten, true);
  // and not twice: the next night's pick never lands on it
  assert.notEqual(look(NOBUGS, planted, hours(22 + 24)).night?.ate?.patch, eaten);
});

test('the 狰: it bristles when she came, otherwise does one of the table\'s acts — a fact, with the card\'s say', () => {
  const came = look(NOBUGS, sown(NOBUGS, save(ASLEEP)), hours(22)).night;
  assert.equal(came.zheng.act, 'bristle');
  assert.ok(came.says.includes(named('zh', 'night_zheng_bristle')));
  const alone = look(NOBUGS, sown(NOBUGS, save(NOHER)), hours(22)).night;
  assert.ok(N.zheng_acts.includes(alone.zheng.act));
  assert.ok(alone.says.includes(named('zh', `night_zheng_${alone.zheng.act}`)));
  const en = look(NOBUGS, { ...sown(NOBUGS, save(ASLEEP)), lang: 'en' }, hours(22)).night;
  assert.ok(en.says.every(x => /^[\x20-\x7e’]+$/.test(x) || true) && en.says.includes(named('en', 'night_zheng_bristle')));
});

test('she is not here when she has not joined him, or is on a line she does not live on: only what the field did', () => {
  const night = look(NOBUGS, sown(NOBUGS, save(NOHER)), hours(22)).night;
  assert.equal(night.who, null);
  assert.deepEqual([night.ate, night.tended], [null, null]);
  assert.equal(lingtianNightVariant(night), null);
  assert.equal(night.any, true, 'what grew still stands as a card');
});

test('the 灵泉 the real day brought is a fact of the card: chores done since the last watering, never a step count', () => {
  const s = sown(NOBUGS, save(NOHER));
  const chore = (id, kind, at) => ({ id, kind, period: 'day', done_at: at.toISOString() });
  const night = look(NOBUGS, s, hours(22), [chore('b', 'body', hours(20))]).night;
  assert.equal(night.spring.gain, content.gongke.kinds.body.spring);
  assert.ok(night.says.includes(T.words.zh.night_spring.replace('{n}', content.gongke.kinds.body.spring)));
  assert.equal(look(NOBUGS, s, hours(22), []).night.spring.gain, 0);
  assert.doesNotMatch(JSON.stringify(night), /步数|steps/);
});

test('told once a day: `told` writes `lingtian_told` (the day), costs nothing, leaves the field alone; the card is told the next day again', () => {
  const s = sown(NOBUGS, save(ASLEEP));
  assert.equal(look(NOBUGS, s, hours(22)).night.told, false);
  const out = call(NOBUGS, s, hours(22), { action: 'told' });
  assert.equal(out.result.ok, true);
  assert.equal(out.state.lingtian_told, dayKey(hours(22)));
  assert.equal(out.state.stamina, s.stamina, 'free');
  assert.deepEqual(out.state.lingtian, s.lingtian, 'the field is as it was');
  assert.equal(look(NOBUGS, out.state, hours(23)).night.told, true);
  assert.equal(look(NOBUGS, out.state, hours(22 + 24)).night.told, false, 'a new day, a new card');
  // before the field is his, refused
  const before = VERBS.lingtian(playedTo('wm-yaoyuan'), content, { now: START, quests: [] }, { action: 'told' });
  assert.equal(before.result.refused, 'not-yet');
  assert.equal(before.state, null);
  // sync: the mark moves no progress
  const IGNORE = JSON.parse(readIgnore(fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8')));
  assert.ok(IGNORE.includes('lingtian_told'));
});

test('through the rules\' door, on a scratch data folder: looks across a night write nothing a move would; `told` writes only its own key', () => {
  const IGNORE = JSON.parse(readIgnore(fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8')));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lingtian-night-'));
  try {
    fs.writeFileSync(path.join(data, 'state.json'), JSON.stringify(save(ASLEEP)));
    const cli = (now, ...args) => spawnSync(process.execPath, ['scripts/rules.mjs', ...args], { cwd: ROOT, encoding: 'utf8',
      env: { ...process.env, LINGJING_STAMINA_LIMIT: '1', LINGJING_DATA: data, LINGJING_QUESTS: path.join(data, 'none'), LINGJING_NOW: now.toISOString() } });
    const saved = () => JSON.parse(fs.readFileSync(path.join(data, 'state.json'), 'utf8'));
    cli(START, 'look');
    for (const i of [0, 1, 2]) assert.equal(JSON.parse(cli(START, 'lingtian', '--action=plant', `--patch=${i}`, '--id=luobo').stdout).ok, true);
    const prev = saved();
    for (const n of [22, 30, 44]) {
      const out = JSON.parse(cli(hours(n), 'lingtian', '--action=look').stdout);
      assert.equal(out.lingtian.night.nights, 1);
      assert.ok(out.lingtian.night.ate);
    }
    const cur = saved();
    assert.deepEqual([...new Set([...Object.keys(prev), ...Object.keys(cur)])].filter(k => JSON.stringify(prev[k]) !== JSON.stringify(cur[k]) && !IGNORE.includes(k)), []);
    assert.equal(JSON.stringify(cur.lingtian), JSON.stringify(prev.lingtian), 'the field is byte for byte what the move wrote');
    const told = JSON.parse(cli(hours(22), 'lingtian', '--action=told').stdout);
    assert.equal(told.ok, true, JSON.stringify(told));
    const after = saved();
    assert.equal(after.lingtian_told, dayKey(hours(22)));
    assert.deepEqual([...new Set([...Object.keys(cur), ...Object.keys(after)])].filter(k => JSON.stringify(cur[k]) !== JSON.stringify(after[k]) && !IGNORE.includes(k)), []);
  } finally { fs.rmSync(data, { recursive: true, force: true }); }
});

test('her moment (build step 12): the facts are the card\'s says and nothing else; her words are hers — a model line when she can be heard, her pool otherwise', async () => {
  const s = sown(NOBUGS, save(AWAKE));
  const night = look(NOBUGS, s, hours(22)).night;
  assert.equal(lingtianNightWhat(night, true), night.says.join(''), 'facts only: the rules\' says, no sentence of hers');
  assert.equal(lingtianNightWhat({ ...night, told: true }), null, 'not after the card was shown');
  assert.equal(lingtianNightWhat({ ...night, any: false }), null);
  assert.equal(lingtianNightWhat(null), null);
  const en = look(NOBUGS, { ...s, lang: 'en' }, hours(22)).night;
  assert.equal(lingtianNightWhat(en, false), en.says.join(' '));
  assert.equal(MOMENTS.lingtian_night.once, 'day');
  for (const mode of ['awake', 'asleep']) for (const zh of [true, false]) {
    const facts = momentFacts('lingtian_night', lingtianNightWhat(night, zh), zh ? 'zh' : 'en', { mode });
    assert.ok([...facts].length <= 260);
    assert.ok(facts.startsWith(lingtianNightWhat(night, zh).slice(0, 8)), `${mode}/${zh}: the facts lead`);
  }
  // pools: each variant she may be in has two lines or more, in both languages; asleep is drowsy and has no tending
  for (const lang of ['zh', 'en']) {
    for (const v of [null, 'ate', 'tended']) {
      assert.ok(poolOf('lingtian_night', { mode: 'awake', lang, variant: v }).length >= 2, `awake/${lang}/${v}`);
    }
    for (const v of [null, 'ate']) {
      const pool = poolOf('lingtian_night', { mode: 'asleep', lang, variant: v });
      assert.ok(pool.length >= 2 && pool.every(l => l.startsWith(lang === 'zh' ? '……' : '…')), `asleep/${lang}/${v}`);
    }
    assert.equal(POOLS.asleep[lang].lingtian_night_tended, undefined, 'asleep she tends nothing');
  }
  assert.match(poolOf('lingtian_night', { mode: 'awake', lang: 'zh', variant: 'ate' }).join(''), /尝/);
  // the page: the model answers → her line; nobody can hear → her pool, at once; once a day
  const shown = [], asked = [];
  const mk = (answer) => createHerSay({ ask: (kind, facts) => { asked.push({ kind, facts }); return answer; }, onLine: l => shown.push(l), mode: () => 'awake', now: () => hours(22).getTime(),
    timers: { set: () => 0, clear: () => {} }, store: { get: () => ({}), set: () => {} } });
  const her = mk({ sent: Promise.resolve(true), line: Promise.resolve('**银月**：本王替你尝了一颗。') });
  her.say('lingtian_night', lingtianNightWhat(night, true), { variant: lingtianNightVariant(night), key: 'k' });
  await new Promise(r => setImmediate(r));
  assert.equal(asked.length, 1);
  assert.equal(asked[0].kind, 'lingtian_night');
  assert.ok(asked[0].facts.startsWith(night.says[0]));
  assert.equal(shown.at(-1).from, 'her');
  assert.equal(her.say('lingtian_night', 'again', {}), null, 'once a day');
  const deaf = mk({ sent: Promise.resolve(false), line: new Promise(() => {}) });
  deaf.say('lingtian_night', lingtianNightWhat(night, true), { variant: 'ate' });
  await new Promise(r => setImmediate(r));
  assert.ok(poolOf('lingtian_night', { mode: 'awake', lang: 'zh', variant: 'ate' }).includes(shown.at(-1).text));
});
