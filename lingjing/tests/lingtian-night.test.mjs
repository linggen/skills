// 昨夜灵田 (build steps 5 and 12; task c9bhbK17Q1; Hanli 2026-12-14; since 2026-12-21 she eats none: 「她不要偷吃了」):
// what the nights away did, decided in one place (rules/lingtian.mjs nightRaw) on every read from the record's `last_act`, the
// clock and the save's seed — a read writes nothing — and settled into the field by his next move. 银月 is asleep in the 木牌
// until wm-laoyin and does nothing there; awake, she tends. Her line is hers: the rules give facts and the card's short says,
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
  for (const k of ['dawn_hour', 'tend_after']) assert.ok(Number.isFinite(N[k]), `${k} is derived (master.lingtian)`);
  assert.ok(N.zheng_acts.length >= 2);
  const keys = ['night_grew', 'night_bugs', 'night_tended', 'night_spring', ...N.zheng_acts.map(a => `night_zheng_${a}`), 'night_zheng_bristle'];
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
  assert.equal(night.tended, null, 'nobody was there to tend');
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

test('LOCK: 银月 never eats a herb (Hanli 2026-12-21 「她不要偷吃了」) — asleep or awake, any day, any number of nights: every ripe herb is there, whole, at the harvest', () => {
  for (const who of [ASLEEP, AWAKE]) for (let d = 0; d < 12; d += 1) for (const nights of [1, 2, 3]) {
    const at = hours(24 * d), then = hours(24 * d + 24 * nights - 2);
    let s = sown(NOBUGS, save(who), at);
    const { night, patches } = look(NOBUGS, s, then);
    assert.equal('ate' in night, false);
    assert.doesNotMatch([...night.says, ...night.facts].join(''), /尝|吃/);
    assert.ok(patches.slice(0, 3).every(p => p.ripe && !('bitten' in p)));
    for (const i of [0, 1, 2]) s = move(NOBUGS, s, then, { action: 'harvest', patch: i });
    assert.equal(s.lingtian.basket['luobo:0'], 3, `${JSON.stringify(who)} day ${d}, ${nights} night(s)`);
  }
  // and nothing can bring it back unseen: no reader or writer of a bite in the rules, the page or her words
  for (const f of ['scripts/rules/lingtian.mjs', 'scripts/lingtian.js', 'scripts/lingtian-page.js', 'scripts/hersay.js', 'worlds/jiuding/lingtian.json']) {
    const code = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /bitten|night_ate|\bate:|\.ate\b|_ate:|eat_max_age|银月尝过|偷吃/, f);
  }
});

test('an old save with a bitten patch loads, shows no bite and harvests whole; the mark goes with the harvest', () => {
  const s0 = sown(NOBUGS, save(ASLEEP));
  const s = { ...s0, lingtian: { ...s0.lingtian, patches: s0.lingtian.patches.map((p, i) => (i === 1 ? { ...p, bitten: true } : p)) } };
  assert.equal('bitten' in look(NOBUGS, s, hours(22)).patches[1], false);
  const out = call(NOBUGS, s, hours(22), { action: 'harvest', patch: 1 });
  assert.equal(out.result.harvested.n, 1);
  assert.equal(out.state.lingtian.basket['luobo:0'], 1);
  assert.deepEqual(out.state.lingtian.patches[1], { herb: null });
});

test('the same save and day: the same night, on any read; another day, another act of the 狰', () => {
  const s = sown(NOBUGS, save(ASLEEP));
  assert.deepEqual(look(NOBUGS, s, hours(22)).night, look(NOBUGS, s, hours(33)).night);
  const acts = new Set(Array.from({ length: 12 }, (_, d) => look(NOBUGS, sown(NOBUGS, save(ASLEEP), hours(24 * d)), hours(24 * d + 22)).night.zheng.act));
  assert.ok(acts.size >= 2, `the act varies by day: ${[...acts]}`);
});

test('asleep she does nothing, however long he is gone; awake and gone two nights she tends', () => {
  const slow = who => slowField(NOBUGS, who);
  // a growing, dry field and two nights away
  const asleep = look(NOBUGS, slow(ASLEEP), hours(46)).night;
  assert.equal(asleep.nights, 2);
  assert.equal(asleep.tended, null, 'asleep in the 木牌 she tends nothing');
  assert.equal(asleep.any, false, 'nothing grew: no card');
  const awake = look(NOBUGS, slow(AWAKE), hours(46)).night;
  assert.equal(awake.nights, 2);
  assert.deepEqual(awake.tended.watered.slice().sort(), [0, 1]);
  assert.equal(lingtianNightVariant(awake), 'tended');
  assert.equal(awake.says[0], T.words.zh.night_tended);
  // one night away: awake she is not yet tending — 
  assert.equal(look(NOBUGS, slow(AWAKE), hours(22)).night.tended, null);
  // awake and two nights away with ripe herbs and nothing growing: tending has nothing to do
  const none = look(NOBUGS, sown(NOBUGS, save(AWAKE)), DAWN2).night;
  assert.equal(none.tended, null);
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

test('the 狰: it bristles when she came to tend, otherwise does one of the table\'s acts — a fact, with the card\'s say', () => {
  const came = look(NOBUGS, slowField(NOBUGS, AWAKE), hours(46)).night;
  assert.equal(came.zheng.act, 'bristle');
  assert.ok(came.says.includes(named('zh', 'night_zheng_bristle')));
  const alone = look(NOBUGS, sown(NOBUGS, save(NOHER)), hours(22)).night;
  assert.ok(N.zheng_acts.includes(alone.zheng.act));
  assert.ok(alone.says.includes(named('zh', `night_zheng_${alone.zheng.act}`)));
  const en = look(NOBUGS, { ...slowField(NOBUGS, AWAKE), lang: 'en' }, hours(46)).night;
  assert.ok(en.says.includes(named('en', 'night_zheng_bristle')));
});

test('she is not here when she has not joined him, or is on a line she does not live on: only what the field did', () => {
  const night = look(NOBUGS, sown(NOBUGS, save(NOHER)), hours(22)).night;
  assert.equal(night.who, null);
  assert.equal(night.tended, null);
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
      assert.equal(out.lingtian.night.grew.length, 3);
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
    for (const v of [null, 'tended']) {
      assert.ok(poolOf('lingtian_night', { mode: 'awake', lang, variant: v }).length >= 2, `awake/${lang}/${v}`);
    }
    const drowsy = poolOf('lingtian_night', { mode: 'asleep', lang });
    assert.ok(drowsy.length >= 2 && drowsy.every(l => l.startsWith(lang === 'zh' ? '……' : '…')), `asleep/${lang}`);
    assert.equal(POOLS.asleep[lang].lingtian_night_tended, undefined, 'asleep she tends nothing');
  }
  // the page: the model answers → her line; nobody can hear → her pool, at once; once a day
  const shown = [], asked = [];
  const mk = (answer) => createHerSay({ ask: (kind, facts) => { asked.push({ kind, facts }); return answer; }, onLine: l => shown.push(l), mode: () => 'awake', now: () => hours(22).getTime(),
    timers: { set: () => 0, clear: () => {} }, store: { get: () => ({}), set: () => {} } });
  const her = mk({ sent: Promise.resolve(true), line: Promise.resolve('**银月**：田里熟了，自己去收。') });
  her.say('lingtian_night', lingtianNightWhat(night, true), { variant: lingtianNightVariant(night), key: 'k' });
  await new Promise(r => setImmediate(r));
  assert.equal(asked.length, 1);
  assert.equal(asked[0].kind, 'lingtian_night');
  assert.ok(asked[0].facts.startsWith(night.says[0]));
  assert.equal(shown.at(-1).from, 'her');
  assert.equal(her.say('lingtian_night', 'again', {}), null, 'once a day');
  const deaf = mk({ sent: Promise.resolve(false), line: new Promise(() => {}) });
  deaf.say('lingtian_night', lingtianNightWhat(night, true), { variant: 'tended' });
  await new Promise(r => setImmediate(r));
  assert.ok(poolOf('lingtian_night', { mode: 'awake', lang: 'zh', variant: 'tended' }).includes(shown.at(-1).text));
});

test('Progress, her one read, carries the field as facts: what waits where, what he holds, how the 狰 is — no time to wait, no words for her, nothing written', () => {
  const s = sown(NOBUGS, save(AWAKE), START, [0, 1]);
  const read = (state, at) => VERBS.progress(state, NOBUGS, { now: at, quests: [] }, {});
  const { state, result } = read(s, hours(22));
  assert.equal(state, null);
  assert.deepEqual(result.field.patches, [{ n: 1, herb: '萝卜', ripe: true }, { n: 2, herb: '萝卜', ripe: true }, { n: 3, empty: true }]);
  assert.deepEqual(read(s, hours(1)).result.field.patches[0], { n: 1, herb: '萝卜', dry: true, bugs: false });
  assert.equal(result.field.zheng.root, '火');
  assert.equal(result.field.zheng.treat, '萝卜');
  assert.doesNotMatch(JSON.stringify(result.field), /left|ripe_at|_min|hour/);
  assert.equal('field' in read(playedTo('wm-yaoyuan'), START).result, false, 'not before it is his');
});
