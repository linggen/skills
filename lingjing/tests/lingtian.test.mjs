// 灵田 (Hanli 2026-12-14: 「剧情里, 灵田那一段之后, 打开灵田」; task aFmhim6rv2, build step 2a): his corner of the 药园,
// his from wm-yaoyuan (第四回, the 狰 tamed with a 萝卜). rules/lingtian.mjs decides "open" in one place
// (lingtianOpen); before it the verb refuses `not-yet` with a reason; after it Look gives the field's facts — the
// starting record (lingtian.json `first`) until his first move writes `state.lingtian` — and a read never writes.
// Build step 2b (task ABdCziLuxo): plant · water · harvest · sell, real-time growth, 相生, bugs; nothing ever wilts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadContent, lint } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { readSave } from '../scripts/rules/worlds.mjs';
import { firstField, lingtianOpen, ripeAt, seedKey, storySources } from '../scripts/rules/lingtian.mjs';
import { levelOf, stonesAt } from '../scripts/rules/playpay.mjs';
import { readIgnore } from '../tools/further.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian;
const START = new Date(2026, 9, 25, 9, 0);
// The numbers lingtian.json no longer writes: balance.json `lingtian` derives them (tools/master.mjs lingtianOf) and content.mjs lays them on.
const DERIVED = ['first.seeds[].n', 'speed.base', 'speed.neighbour', 'water.hours', 'water.boost', 'bugs.chance', 'bugs.from', 'bugs.to', 'bugs.slow', 'harvest.seed_back', 'mastery.need[]', 'land.more[].level', 'land.more[].minutes', 'spring.start', 'spring.cap', 'spring.per_water', 'spring.other',
  'seed.minutes_per_hour', 'sell.minutes_per_hour', 'sell.age_mult', 'zheng.exp.per_ceng', 'zheng.exp.age_mult', 'zheng.need.base', 'zheng.need.per_layer',
  'zheng.tired_hours', 'zheng.card.per_ceng.atk', 'zheng.card.per_ceng.hp', 'zheng.cultivate.per_jingli', 'zheng.jingli.max', 'zheng.jingli.sleep_hours',
  'zheng.mood.calm', 'zheng.mood.max', 'zheng.mood.drift', 'zheng.mood.bonus', 'zheng.mood.pet', 'zheng.mood.walk', 'zheng.pet.per_sitting', 'zheng.pet.sitting_hours',
  'zheng.bond.sitting', 'zheng.bond.max', 'zheng.body.feed', 'zheng.body.walk', 'zheng.body.max', 'zheng.treat.exp_share', 'zheng.treat.mood', 'zheng.treat.bond', 'zheng.other.mood',
  'night.dawn_hour', 'night.tend_after', 'night.eat_max_age'];
/* Every kind the story gives a seed of: a fixture that means "exactly these seeds" stamps them given (tests/lingtian-sources.test.mjs holds the gift itself). */
const ALL_SOWN = storySources(content).map(r => r.herb);
const SEEDS = content.lingtian.first.seeds[0].n; // the 萝卜 he starts with: one for every patch the field can ever hold
const hours = n => new Date(START.getTime() + n * 3_600_000);
const ctx = (now = START) => ({ now, quests: [] });
const field = (s, now = START, args = {}) => VERBS.lingtian(s, content, ctx(now), args);

/* The story played to a scene, as a player would (rules/progress.mjs playTo). */
function playedTo(scene, from = newState(content, 'zh', START)) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, from, scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const atYaoyuan = playedTo('wm-yaoyuan');
const pastYaoyuan = playedTo('wm-chaifang', atYaoyuan);

test('the table: opens after a scene of the book; its first seeds are field herbs; three patches, none of a 五行; nine 年份 names; placeholders named', () => {
  assert.ok(T, 'worlds/jiuding/lingtian.json loads');
  assert.deepEqual(lint(content), []);
  assert.equal(T.after, 'wm-yaoyuan');
  assert.ok(content.chapters['00-waimen'].scenes[T.after], 'the opening scene is in the book');
  assert.equal(T.first.patches, 3, 'a count: a patch has no 五行 (Hanli 2026-12-21)');
  const items = new Map(content.items.items.map(i => [i.id, i]));
  for (const s of T.first.seeds) assert.ok(items.get(s.id)?.field, `${s.id} is a field herb`);
  assert.deepEqual(T.first.seeds.map(s => [s.id, s.age]), [['luobo', 0]], 'the first seed is the 萝卜 that tamed the 狰, 当年');
  for (const lang of ['zh', 'en']) assert.equal(T.ages[lang].length, 9, `${lang}: 当年 … 万年`);
  // Every number the table carries is derived (build step 9: balance.json `lingtian`, laid on at load) — none is a placeholder any more.
  assert.equal(T._placeholder, undefined);
  assert.equal(JSON.parse(fs.readFileSync(path.join(ROOT, 'worlds/jiuding/lingtian.json'), 'utf8')).water, undefined, 'the file itself holds none of them');
  for (const p of DERIVED) {
    const vals = p.split('.').reduce((at, key) => at.flatMap(v => (key.endsWith('[]') ? v?.[key.slice(0, -2)] ?? [] : [v?.[key]])), [T]);
    assert.ok(vals.length && vals.every(Number.isFinite), `${p} names numbers`);
  }
});

test('the open point is the end of wm-yaoyuan: in the scene the verb refuses with a reason; after it, the starting record', () => {
  assert.equal(atYaoyuan.scene, 'wm-yaoyuan');
  assert.equal(lingtianOpen(content, atYaoyuan), false);
  const before = field(atYaoyuan);
  assert.equal(before.result.ok, false);
  assert.equal(before.result.refused, 'not-yet');
  assert.equal(before.result.say, T.words.zh.not_yet, 'the refusal says why');
  assert.equal(before.state, null);
  assert.equal(field({ ...atYaoyuan, lang: 'en' }).result.say, T.words.en.not_yet);

  assert.ok(pastYaoyuan.done_scenes.includes('wm-yaoyuan'));
  assert.equal(lingtianOpen(content, pastYaoyuan), true);
  const out = field(pastYaoyuan);
  assert.equal(out.result.ok, true);
  const l = out.result.lingtian;
  assert.deepEqual(l.patches, [{ i: 0, herb: null }, { i: 1, herb: null }, { i: 2, herb: null }]);
  // …and the one seed the story has already given by the 柴房 (his mother's kitchen: 山药; the 黑松岭: 松针): the story's seeds are laid in on every read.
  assert.deepEqual(l.seeds.map(s => [s.id, s.age, s.age_name, s.n, s.wx]), [['luobo', 0, '当年', SEEDS, '金'], ['shanyao', 0, '当年', 1, '土'], ['songzhen', 0, '当年', 1, '木']]);
  assert.deepEqual(l.basket, []);
  assert.equal(l.name, '灵田');
  assert.equal(pastYaoyuan.lingtian, undefined, 'no move yet: the save holds no field, the read gave the starting record');
  // Unknown actions and a world without the table are refused, nothing written.
  assert.equal(field(pastYaoyuan, START, { action: 'dance' }).result.refused, 'unknown-action');
  assert.equal(VERBS.lingtian(pastYaoyuan, { ...content, lingtian: null }, ctx(), {}).result.refused, 'no-lingtian');
});

test('the record\'s shape: the starting record is the documented shape; a stored record is read as it is', () => {
  const first = firstField(T);
  assert.deepEqual(Object.keys(first).sort(), ['basket', 'mastery', 'patches', 'seeds']);
  assert.deepEqual(first.patches, [{ herb: null }, { herb: null }, { herb: null }]);
  assert.deepEqual(first.seeds, { [seedKey('luobo', 0)]: SEEDS });
  assert.equal(seedKey('huangjing', 1), 'huangjing:1');
  // A record a move wrote (step 2b's shape — an old save's, whose patches still carry the `soil` patches had before 2026-12-21): it wins
  // over `first`, kinds by their 年份.
  const own = {
    patches: [{ soil: '金', herb: 'luobo', age: 0, planted_at: START.toISOString(), wet_at: null, cleared_at: null, bonus: 0 }, { soil: '木', herb: null }, { soil: '土', herb: null }],
    seeds: { 'luobo:0': 2, 'huangjing:1': 1 }, basket: { 'luobo:0': 4 }, mastery: { luobo: 1 }, sown: ALL_SOWN,
  };
  const l = field({ ...pastYaoyuan, lingtian: own }).result.lingtian;
  assert.deepEqual(l.seeds.map(s => [s.id, s.age_name, s.n]), [['luobo', '当年', 2], ['huangjing', '十年', 1]]);
  assert.deepEqual(l.basket.map(s => [s.id, s.n]), [['luobo', 4]]);
  assert.equal(l.patches[0].herb.id, 'luobo');
  assert.deepEqual(l.patches.filter(p => 'soil' in p), [], 'an old save\'s soil is read past: no patch in Look names one');
});

test('ripe or not, by the clock passed in — the 萝卜 grows its items.json hours', () => {
  const h = content.items.items.find(i => i.id === 'luobo').field.hours;
  const planted = { soil: '金', herb: 'luobo', age: 0, planted_at: START.toISOString() };
  const s = { ...pastYaoyuan, lingtian: { ...firstField(T), patches: [planted, { soil: '木', herb: null }, { soil: '土', herb: null }] } };
  assert.equal(ripeAt(content, planted).getTime(), hours(h).getTime());
  assert.equal(ripeAt(content, { soil: '木', herb: null }), null);
  const early = field(s, hours(h - 1)).result.lingtian.patches[0];
  assert.equal(early.ripe, false);
  assert.equal(early.left_min, 60);
  assert.equal(early.ripe_at, hours(h).toISOString());
  const ripe = field(s, hours(h)).result.lingtian.patches[0];
  assert.equal(ripe.ripe, true);
  assert.equal(ripe.left_min, undefined);
  assert.equal(field(s, hours(h + 100)).result.lingtian.patches[0].ripe, true, 'it waits; nothing wilts');
});

test('a read writes nothing: the verb hands back no state and leaves the save as it was', () => {
  for (const s of [atYaoyuan, pastYaoyuan]) {
    const kept = structuredClone(s);
    for (const now of [START, hours(5), hours(30)]) assert.equal(field(s, now).state, null);
    assert.deepEqual(s, kept);
  }
});

test('an older save — past wm-yaoyuan, with no field — loads and gets the field on open; a save with one keeps it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lingtian-save-'));
  try {
    const file = path.join(dir, 'old.json');
    fs.writeFileSync(file, JSON.stringify({ id: 'old', kind: 'named', state: pastYaoyuan }));
    const loaded = readSave(file).state;
    assert.equal(loaded.lingtian, undefined);
    assert.equal(field(loaded).result.lingtian.seeds[0].id, 'luobo');
    const own = { ...firstField(T), sown: ALL_SOWN, seeds: { 'luobo:0': 1 } };
    fs.writeFileSync(file, JSON.stringify({ id: 'old', kind: 'named', state: { ...pastYaoyuan, lingtian: own } }));
    assert.deepEqual(readSave(file).state.lingtian, own);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('through the rules\' door, on a scratch data folder: `lingtian` hours apart writes no key a move would (cloud.ignore only)', () => {
  const IGNORE = JSON.parse(readIgnore(fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8')));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lingtian-data-'));
  try {
    fs.writeFileSync(path.join(data, 'state.json'), JSON.stringify(pastYaoyuan));
    const cli = (now, ...args) => spawnSync(process.execPath, ['scripts/rules.mjs', ...args], { cwd: ROOT, encoding: 'utf8',
      env: { ...process.env, LINGJING_STAMINA_LIMIT: '1', LINGJING_DATA: data, LINGJING_QUESTS: path.join(data, 'none'), LINGJING_NOW: now.toISOString() } });
    const saved = () => JSON.parse(fs.readFileSync(path.join(data, 'state.json'), 'utf8'));
    cli(START, 'look'); // a hand-made save is fitted to the world once; that is the save's, not a read's
    const prev = saved();
    for (const n of [1, 7, 30]) {
      const out = cli(hours(n), 'lingtian', '--action=look');
      assert.equal(out.status, 0, out.stderr);
      assert.equal(JSON.parse(out.stdout).lingtian.seeds[0].id, 'luobo');
    }
    const cur = saved();
    const moved = [...new Set([...Object.keys(prev), ...Object.keys(cur)])].filter(k => JSON.stringify(prev[k]) !== JSON.stringify(cur[k]) && !IGNORE.includes(k));
    assert.deepEqual(moved, []);
    assert.equal(cur.lingtian, undefined, 'the field is never written by a read');
  } finally { fs.rmSync(data, { recursive: true, force: true }); }
});

/* ── Step 2b: the moves. A fake clock (`hours(n)`), the table's knobs overridden through `content` (no hunting for a lucky
   hash): NOBUGS never has bugs, ALLBUGS always. ── */
const withT = over => ({ ...content, lingtian: { ...T, ...over } });
// NOBUGS is also without the `base` share every planting gets: a planting alone grows at 1, so the hours below are the herb's own (the
// share is held in the 相生 test, on the real table).
const NOBUGS = withT({ bugs: { ...T.bugs, chance: 0 }, speed: { ...T.speed, base: 0 } });
const ALLBUGS = withT({ bugs: { ...T.bugs, chance: 1 } });
const stood = (over = {}) => ({ ...pastYaoyuan, ...over });
const luobo = content.items.items.find(i => i.id === 'luobo').field.hours; // 6
const lingzhiH = content.items.items.find(i => i.id === 'lingzhi').field.hours; // 48, 层 7
const HOUR_MS = 3_600_000;
/* One move on `c`, which must be accepted: returns the save it leaves. */
function move(c, s, now, args) {
  const out = VERBS.lingtian(s, c, ctx(now), args);
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  assert.ok(out.state, 'a move hands back the save');
  return out.state;
}
const refused = (c, s, now, args) => {
  const out = VERBS.lingtian(s, c, ctx(now), args);
  assert.equal(out.result.ok, false);
  assert.equal(out.state, null, 'a refusal writes nothing');
  return out.result;
};
const patchAt = (c, s, now, i) => VERBS.lingtian(s, c, ctx(now), {}).result.lingtian.patches[i];
const plant = (c, s, now, patch, id = 'luobo') => move(c, s, now, { action: 'plant', patch, id });
/* Bugs go by one tap, a move like the others (Hanli 2026-12-15: 「灵田里捉虫, 不要小游戏」). */
const clearBugs = (c, s, now, patch) => move(c, s, now, { action: 'bugs', patch });
const ms = d => d.getTime();

test('he is at 练气一层 past wm-yaoyuan: the 萝卜 (层 1) can be planted', () => {
  assert.equal(levelOf(content, pastYaoyuan.tier, pastYaoyuan.step).level, 1);
});

test('plant → ripe at the right hour → harvest: the herb goes to the basket by 年份, a seed comes back, the patch is empty', () => {
  const s = plant(NOBUGS, pastYaoyuan, START, 0);
  assert.equal(s.lingtian.seeds['luobo:0'], SEEDS - 1, 'a seed is taken');
  assert.equal(pastYaoyuan.lingtian, undefined, 'the move works on a copy');
  const p = s.lingtian.patches[0];
  assert.equal(p.herb, 'luobo');
  assert.equal(p.planted_at, START.toISOString());
  assert.equal(p.speed, 1, 'alone, on a patch of no 五行');
  const ripe = new Date(ms(START) + luobo / p.speed * HOUR_MS);
  assert.equal(ms(ripeAt(NOBUGS, p)), ms(ripe));
  const early = new Date(ms(ripe) - 60_000);
  assert.equal(patchAt(NOBUGS, s, early, 0).ripe, false);
  assert.equal(refused(NOBUGS, s, early, { action: 'harvest', patch: 0 }).refused, 'not-ripe');
  assert.equal(refused(NOBUGS, s, early, { action: 'harvest', patch: 0 }).left_min, 1);
  assert.equal(patchAt(NOBUGS, s, ripe, 0).ripe, true);
  const done = move(NOBUGS, s, ripe, { action: 'harvest', patch: 0 });
  assert.deepEqual(done.lingtian.basket, { 'luobo:0': 1 });
  assert.equal(done.lingtian.seeds['luobo:0'], SEEDS, 'one seed of the same 年份 comes back');
  assert.deepEqual(done.lingtian.patches[0], { herb: null });
  const out = VERBS.lingtian(s, NOBUGS, ctx(ripe), { action: 'harvest', patch: 0 }).result;
  assert.deepEqual([out.harvested.id, out.harvested.age_name, out.harvested.n], ['luobo', '当年', 1]);
  assert.equal(out.lingtian.basket[0].age_name, '当年');
  // …the read is as before: a Look of the move's result writes nothing
  assert.equal(field(done, ripe).state, null);
});

test('the clock: nothing is ripe before it is, a clock earlier than the planting breaks nothing', () => {
  const s = plant(NOBUGS, pastYaoyuan, START, 1); // alone: speed 1
  assert.equal(s.lingtian.patches[1].speed, 1);
  assert.equal(patchAt(NOBUGS, s, hours(luobo - 0.01), 1).ripe, false);
  assert.equal(patchAt(NOBUGS, s, hours(luobo), 1).ripe, true);
  assert.equal(patchAt(NOBUGS, s, hours(-5), 1).ripe, false);
  assert.equal(patchAt(NOBUGS, s, hours(-5), 1).bugs, false);
});

test('refusals each say why, in both languages, in ≤20 words, and write nothing', () => {
  const s = plant(NOBUGS, stood({ lingtian: { ...firstField(T), sown: ALL_SOWN, seeds: { 'luobo:0': 3, 'huangjing:0': 1 } } }), START, 0);
  const cases = [
    [{ action: 'plant', patch: 7, id: 'luobo' }, 'no-patch'],
    [{ action: 'plant', patch: 'x', id: 'luobo' }, 'no-patch'],
    [{ action: 'plant', patch: 0, id: 'luobo' }, 'taken'],
    [{ action: 'plant', patch: 1, id: 'no-such-herb' }, 'not-herb'],
    [{ action: 'plant', patch: 1, id: 'jiucai' }, 'no-seed'],
    [{ action: 'plant', patch: 1, id: 'huangjing' }, 'too-high'],
    [{ action: 'water', patch: 1 }, 'empty'],
    [{ action: 'harvest', patch: 1 }, 'empty'],
    [{ action: 'bugs', patch: 1 }, 'no-bugs'],
    [{ action: 'bugs', patch: 0 }, 'no-bugs'],
    [{ action: 'harvest', patch: 0 }, 'not-ripe'],
    [{ action: 'sell', id: 'luobo' }, 'none'],
  ];
  for (const lang of ['zh', 'en']) {
    for (const [args, why] of cases) {
      const r = refused(NOBUGS, { ...s, lang }, hours(1), args);
      assert.equal(r.refused, why, JSON.stringify(args));
      assert.ok(r.say, `${lang} ${why} says why`);
      const words = lang === 'en' ? r.say.split(/\s+/).length : [...r.say].length;
      assert.ok(words <= 20, `${lang} ${why}: ${r.say}`);
    }
  }
  const high = refused(NOBUGS, s, hours(1), { action: 'plant', patch: 1, id: 'huangjing' });
  assert.match(high.say, /黄精.*练气三层/, 'it names the 层 the herb needs');
  assert.deepEqual([high.need, high.level], [3, 1]);
  // a ripe patch is not watered; a wet one neither
  const wet = move(NOBUGS, plant(NOBUGS, s, START, 1), START, { action: 'water', patch: 1 });
  assert.equal(refused(NOBUGS, wet, hours(1), { action: 'water', patch: 1 }).refused, 'wet');
  assert.equal(refused(NOBUGS, wet, hours(20), { action: 'water', patch: 1 }).refused, 'ripe');
  // the story's gate: before wm-yaoyuan every move says `not-yet`
  assert.equal(refused(NOBUGS, atYaoyuan, START, { action: 'plant', patch: 0, id: 'luobo' }).refused, 'not-yet');
});

test('the realm gate: at 练气三层 the 层 3 黄精 goes in; a seed of an unheld 年份 is not a seed', () => {
  const s3 = stood({ step: 3, lingtian: { ...firstField(T), sown: ALL_SOWN, seeds: { 'huangjing:0': 1 } } });
  assert.equal(levelOf(content, s3.tier, s3.step).level, 3);
  assert.equal(plant(NOBUGS, s3, START, 2, 'huangjing').lingtian.patches[2].herb, 'huangjing');
  assert.equal(refused(NOBUGS, s3, START, { action: 'plant', patch: 2, id: 'huangjing', age: 1 }).refused, 'no-seed');
});

test('water: faster for a day, never delays growth already earned, and is refused while wet or when ripe', () => {
  const s7 = stood({ step: 7, lingtian: { ...firstField(T), sown: ALL_SOWN, seeds: { 'lingzhi:0': 1 } } });
  const planted = plant(NOBUGS, s7, START, 1, 'lingzhi'); // alone: speed 1
  const base = ms(ripeAt(NOBUGS, planted.lingtian.patches[1]));
  assert.equal(base, ms(hours(lingzhiH)));
  const wet = move(NOBUGS, planted, START, { action: 'water', patch: 1 });
  const k = 1 + T.water.boost, wetEnds = T.water.hours;
  const once = ms(ripeAt(NOBUGS, wet.lingtian.patches[1]));
  assert.ok(once < base, 'water shortens the time');
  assert.ok(Math.abs(once - ms(hours(lingzhiH - T.water.hours * T.water.boost))) < 1, 'by the boost for the wet hours');
  assert.equal(patchAt(NOBUGS, wet, hours(wetEnds / 2), 1).wet, true);
  assert.equal(patchAt(NOBUGS, wet, hours(wetEnds), 1).wet, false);
  // Watered again when the first water has dried: the earlier growth is banked, so it can only come sooner
  const later = hours(wetEnds + 1);
  const twice = move(NOBUGS, wet, later, { action: 'water', patch: 1 });
  const p2 = twice.lingtian.patches[1];
  assert.equal(p2.since, later.toISOString());
  const grown = k * wetEnds + 1; // the wet stretch at its boost, the dry hour at 1
  assert.ok(Math.abs(p2.grown - grown) < 1e-9, `${p2.grown}`);
  const second = ms(ripeAt(NOBUGS, p2));
  // watered again, it runs the new wet stretch at the boost, then dry: the herb has more than that left to grow
  assert.ok(lingzhiH - grown > k * wetEnds);
  assert.ok(Math.abs(second - (ms(later) + (wetEnds + lingzhiH - grown - k * wetEnds) * HOUR_MS)) < 1);
  assert.ok(second < once && second < base, 'a second watering never makes it later');
});

test('相生: a neighbour whose herb 生 this one grows it faster, fixed when planted — harvesting the neighbour later changes nothing', () => {
  // 土 生 金: a 山药 (土) beside the 萝卜 (金) on the row
  const seeded = stood({ lingtian: { ...firstField(T), sown: ALL_SOWN, seeds: { 'luobo:0': 3, 'shanyao:0': 1, 'aicao:0': 1 } } });
  const alone = plant(NOBUGS, seeded, START, 1);
  assert.equal(alone.lingtian.patches[1].speed, 1);
  const fed = plant(NOBUGS, plant(NOBUGS, seeded, START, 2, 'shanyao'), START, 1);
  assert.equal(fed.lingtian.patches[2].speed, 1, 'a patch has no 五行: the 山药 alone grows at 1');
  assert.equal(fed.lingtian.patches[1].speed, 1 + T.speed.neighbour);
  assert.ok(ms(ripeAt(NOBUGS, fed.lingtian.patches[1])) < ms(ripeAt(NOBUGS, alone.lingtian.patches[1])), 'the neighbour shortens it');
  // the other way round does not help: 金 生 水, not 土
  const wrong = plant(NOBUGS, plant(NOBUGS, seeded, START, 1), START, 2, 'shanyao');
  assert.equal(wrong.lingtian.patches[2].speed, 1);
  // 火 does not 生 金: a 艾草 beside changes nothing
  assert.equal(plant(NOBUGS, plant(NOBUGS, seeded, START, 2, 'aicao'), START, 1).lingtian.patches[1].speed, 1);
  // not a neighbour (patches 0 and 2 are two apart on a row of three)
  assert.equal(plant(NOBUGS, plant(NOBUGS, seeded, START, 2, 'shanyao'), START, 0).lingtian.patches[0].speed, 1);
  // the real table: every planting has the `base` share (the pace the patches' 五行 gave before 2026-12-21), a feeder adds its own
  const real = withT({ bugs: { ...T.bugs, chance: 0 } });
  assert.ok(T.speed.base > 0 && T.speed.soil === undefined, 'a share for all, none for a soil');
  assert.equal(plant(real, seeded, START, 1).lingtian.patches[1].speed, 1 + T.speed.base);
  assert.equal(plant(real, plant(real, seeded, START, 2, 'shanyao'), START, 1).lingtian.patches[1].speed, 1 + T.speed.base + T.speed.neighbour);
  // the neighbour harvested, or ripe long before: the ripe patch stays ripe and the same hour
  const at = ripeAt(NOBUGS, fed.lingtian.patches[1]);
  const gone = move(NOBUGS, fed, hours(luobo), { action: 'harvest', patch: 2 });
  assert.equal(ms(ripeAt(NOBUGS, gone.lingtian.patches[1])), ms(at), 'a harvest beside it never moves its hour');
  assert.equal(patchAt(NOBUGS, gone, at, 1).ripe, true);
  assert.equal(patchAt(NOBUGS, gone, hours(1000), 1).ripe, true);
});

test('bugs come by the clock, slow the herb until cleared, and never kill it; the same save rolls the same', () => {
  const s = plant(ALLBUGS, pastYaoyuan, START, 0);
  const p = s.lingtian.patches[0], speed = p.speed;
  const bugAt = Date.parse(p.bug_at);
  assert.ok(bugAt >= ms(hours(T.bugs.from * luobo)) && bugAt <= ms(hours(T.bugs.to * luobo)), 'at its share of the grow time');
  assert.equal(plant(ALLBUGS, pastYaoyuan, START, 0).lingtian.patches[0].bug_at, p.bug_at, 'the roll is the save\'s, not the call\'s');
  assert.equal(plant(NOBUGS, pastYaoyuan, START, 0).lingtian.patches[0].bug_at, null);
  assert.equal(patchAt(ALLBUGS, s, new Date(bugAt - 1000), 0).bugs, false);
  const hit = patchAt(ALLBUGS, s, new Date(bugAt + 1000), 0);
  assert.equal(hit.bugs, true);
  // the time: full speed to the bugs, then `slow` of it
  const grown = speed * (bugAt - ms(START)) / HOUR_MS, ripeMs = bugAt + (luobo - grown) / (speed * T.bugs.slow) * HOUR_MS;
  assert.ok(Math.abs(ms(ripeAt(ALLBUGS, p)) - ripeMs) < 1);
  const clean = plant(NOBUGS, pastYaoyuan, START, 0).lingtian.patches[0];
  assert.ok(ms(ripeAt(ALLBUGS, p)) > ms(ripeAt(NOBUGS, clean)), 'bugs lengthen it');
  assert.equal(hit.ripe, false);
  // water is no help against them
  assert.equal(refused(ALLBUGS, s, new Date(bugAt + 1000), { action: 'water', patch: 0 }).refused, 'bugs');
  // cleared: the growth so far kept, full speed again — sooner than leaving them, later than none
  const clearAt = new Date(bugAt + HOUR_MS);
  const cleared = clearBugs(NOBUGS, s, clearAt, 0); // no new bugs rolled: the time is exact
  const c = cleared.lingtian.patches[0];
  assert.equal(c.cleared_at, clearAt.toISOString());
  assert.ok(Math.abs(c.grown - (grown + speed * T.bugs.slow)) < 1e-9, 'one slow hour banked');
  assert.equal(patchAt(NOBUGS, cleared, clearAt, 0).bugs, false);
  const after = ms(ripeAt(NOBUGS, c));
  assert.ok(after < ripeMs && after > ms(ripeAt(NOBUGS, clean)));
  // the next bugs are rolled from the clearing, never before it
  const again = clearBugs(ALLBUGS, s, clearAt, 0).lingtian.patches[0];
  assert.ok(Date.parse(again.bug_at) >= ms(clearAt) && c.bug_at === null);
  // never cleared, never killed: it ripens slowly and is harvested
  assert.equal(patchAt(ALLBUGS, s, hours(1000), 0).ripe, true);
  assert.equal(move(ALLBUGS, s, hours(1000), { action: 'harvest', patch: 0 }).lingtian.basket['luobo:0'], 1);
});

test('nothing ever wilts: after 1000 hours every herb is whole, ripe herbs wait, bugs that stop growth wait to be cleared', () => {
  const STILL = withT({ bugs: { ...T.bugs, chance: 1, slow: 0 } });
  const s = plant(STILL, pastYaoyuan, START, 0);
  const late = hours(1000);
  const p = patchAt(STILL, s, late, 0);
  assert.equal(p.herb.id, 'luobo');
  assert.deepEqual([p.bugs, p.ripe, p.ripe_at], [true, false, null], 'a standing-still herb is still there, waiting for the clearing');
  // cleared (the next roll is turned off, so the outcome does not hang on a hash): it is whole and ripens after
  const CALM = withT({ bugs: { ...T.bugs, chance: 0, slow: 0 } });
  const cleared = clearBugs(CALM, s, late, 0);
  assert.equal(patchAt(CALM, cleared, late, 0).herb.id, 'luobo');
  assert.ok(ripeAt(CALM, cleared.lingtian.patches[0]) > late);
  // and the ordinary herb 1000 hours on
  const ok = plant(NOBUGS, pastYaoyuan, START, 0);
  assert.equal(patchAt(NOBUGS, ok, late, 0).ripe, true);
  assert.equal(move(NOBUGS, ok, late, { action: 'harvest', patch: 0 }).lingtian.basket['luobo:0'], 1);
});

test('sell: the basket\'s herbs go for 灵石 through `wealth`, by the herb\'s 层; it never touches 修为 or the day\'s earning', () => {
  const grown = move(NOBUGS, plant(NOBUGS, pastYaoyuan, START, 0), hours(luobo), { action: 'harvest', patch: 0 });
  const bank = { ...grown, wealth: 10 };
  const each = Math.max(1, Math.round(stonesAt(content, bank, luobo * T.sell.minutes_per_hour, { level: 1 })));
  const out = VERBS.lingtian(bank, NOBUGS, ctx(hours(luobo)), { action: 'sell', id: 'luobo' });
  assert.equal(out.result.ok, true);
  assert.equal(out.state.wealth, 10 + each);
  assert.deepEqual([out.result.paid, out.result.sold.n, out.result.sold.each, out.result.wealth], [{ wealth: each }, 1, each, 10 + each]);
  assert.deepEqual(out.state.lingtian.basket, {}, 'sold herbs leave the basket');
  assert.equal(out.state.lingtian.seeds['luobo:0'], SEEDS, 'the seed stays');
  assert.equal(out.state.progress, bank.progress);
  assert.deepEqual(out.state.day, bank.day);
  assert.ok(each >= 1 && each <= 5, 'tiny');
  // several, `all`, more than he has
  const more = { ...bank, lingtian: { ...bank.lingtian, basket: { 'luobo:0': 3, 'luobo:2': 1 } } };
  assert.equal(VERBS.lingtian(more, NOBUGS, ctx(), { action: 'sell', id: 'luobo', n: 2 }).result.sold.n, 2);
  assert.equal(VERBS.lingtian(more, NOBUGS, ctx(), { action: 'sell', id: 'luobo', n: 'all' }).result.sold.n, 3);
  assert.equal(VERBS.lingtian(more, NOBUGS, ctx(), { action: 'sell', id: 'luobo', n: 9 }).result.sold.n, 3);
  // an older 年份 is its own line, and is worth more
  const old = VERBS.lingtian(more, NOBUGS, ctx(), { action: 'sell', id: 'luobo', age: 2 }).result;
  assert.equal(old.sold.age, 2);
  assert.ok(old.sold.each >= each, 'an older 年份 is worth no less (a 萝卜 is a stone whatever its 年份: the coin is whole)');
  const rich = { ...bank, lingtian: { ...bank.lingtian, basket: { 'xirangshen:0': 1, 'xirangshen:3': 1 } } };
  assert.ok(VERBS.lingtian(rich, NOBUGS, ctx(), { action: 'sell', id: 'xirangshen', age: 3 }).result.sold.each > VERBS.lingtian(rich, NOBUGS, ctx(), { action: 'sell', id: 'xirangshen' }).result.sold.each, 'where the price is above one stone an older 年份 is worth more');
  assert.equal(refused(NOBUGS, out.state, START, { action: 'sell', id: 'luobo' }).refused, 'none');
});

/* ── Step 2c+3, the visit rule (Hanli 2026-12-15 「按你说的, 活干完自然结束, 不要倒计时」): every move — plant, water, clearing
   the bugs (one tap), harvest — costs 1 体力 through the pool's one door (core.mjs spendStamina); sell costs nothing; no timer anywhere. ── */
const pool = (n, over = {}) => stood({ stamina: n, stamina_at: START.toISOString(), ...over });
const cost1 = (c, s, now, args) => {
  const out = move(c, s, now, args);
  assert.equal(out.stamina, s.stamina - 1, `${args.action} costs 1 体力`);
  return out;
};

test('the visit rule: plant, water, clearing the bugs and harvest cost 1 体力 each; sell and a look cost none; the rule is rewards.json\'s `lingtian` cost', () => {
  assert.equal(content.rewards.stamina.cost.lingtian, 1);
  assert.equal(content.rewards.stamina.cost.lingtian_bugs, undefined, 'the bug round and its own cost are gone');
  let s = cost1(ALLBUGS, pool(50), START, { action: 'plant', patch: 0, id: 'luobo' });
  s = cost1(ALLBUGS, s, START, { action: 'water', patch: 0 });
  const bugAt = new Date(Date.parse(s.lingtian.patches[0].bug_at) + 1000);
  s = cost1(NOBUGS, s, bugAt, { action: 'bugs', patch: 0 });
  s = cost1(NOBUGS, s, hours(100), { action: 'harvest', patch: 0 });
  assert.equal(s.stamina, 46);
  const before = s.stamina;
  const sold = VERBS.lingtian(s, NOBUGS, ctx(hours(100)), { action: 'sell', id: 'luobo' });
  assert.equal(sold.result.ok, true);
  assert.equal(sold.state.stamina, before, 'selling costs nothing');
  assert.equal(field(s, hours(100)).state, null, 'a look hands back no save, so spends nothing');
});

test('an empty pool refuses a move with its own reason, writes nothing, and still lets him sell; the last point buys one move', () => {
  const tired = pool(0, { resting: true, lingtian: { ...firstField(T), basket: { 'luobo:0': 1 } } });
  const r = refused(NOBUGS, tired, START, { action: 'plant', patch: 0, id: 'luobo' });
  assert.equal(r.refused, 'no-stamina');
  assert.ok(r.say);
  assert.equal(tired.lingtian.seeds['luobo:0'], SEEDS, 'the seed was not taken');
  assert.equal(VERBS.lingtian(tired, NOBUGS, ctx(START), { action: 'sell', id: 'luobo' }).result.ok, true);
  // a refusal for the move itself still comes first: an empty patch is `empty`, not `no-stamina`
  assert.equal(refused(NOBUGS, tired, START, { action: 'harvest', patch: 1 }).refused, 'empty');
  // 1 point left: it buys the move and takes him to 0, then the next is refused
  const last = cost1(NOBUGS, pool(1), START, { action: 'plant', patch: 0, id: 'luobo' });
  assert.equal(last.stamina, 0);
  assert.equal(refused(NOBUGS, last, START, { action: 'plant', patch: 1, id: 'luobo' }).refused, 'no-stamina');
});

/* ── `work`: the icon's dot. ── */
const workAt = (c, s, now) => VERBS.lingtian(s, c, ctx(now), {}).result.lingtian.work;
test('work: ripe, bugs, dry soil and an empty patch with a seed each light it; with none, `next_at` says when the clock brings some', () => {
  // the starting field: three empty patches, seeds in hand → plant
  assert.deepEqual(workAt(NOBUGS, pastYaoyuan, START), { any: true, ripe: 0, bugs: 0, dry: 0, plant: 3, next_at: null });
  // no seed his 层 allows, nothing planted: no work
  const noSeed = stood({ lingtian: { ...firstField(T), sown: ALL_SOWN, seeds: { 'huangjing:0': 1 } } }); // 层 3 > his 层 1
  assert.deepEqual(workAt(NOBUGS, noSeed, START), { any: false, ripe: 0, bugs: 0, dry: 0, plant: 0, next_at: null });
  // planted and dry: water
  const all3 = [0, 1, 2].reduce((s, i) => plant(NOBUGS, s, START, i), pastYaoyuan);
  assert.deepEqual(workAt(NOBUGS, all3, START), { any: true, ripe: 0, bugs: 0, dry: 3, plant: 0, next_at: null });
  // watered: none now; next is the earlier of the water drying and the ripening — here the 萝卜 ripens (6 h) before 24 h of water ends
  const wet = [0, 1, 2].reduce((s, i) => move(NOBUGS, s, START, { action: 'water', patch: i }), all3);
  const w = workAt(NOBUGS, wet, START);
  assert.equal(w.any, false);
  const ripes = [0, 1, 2].map(i => ms(ripeAt(NOBUGS, wet.lingtian.patches[i])));
  assert.equal(w.next_at, new Date(Math.min(...ripes)).toISOString());
  // ripe: harvest, and the dot's count is the patches
  assert.equal(workAt(NOBUGS, wet, new Date(Math.max(...ripes))).ripe, 3);
  assert.equal(workAt(NOBUGS, wet, new Date(Math.max(...ripes))).any, true);
  // the water dries before the herb ripens (a 灵芝, 48 h; water lasts T.water.hours): next work is the drying
  const s7 = stood({ step: 7, lingtian: { ...firstField(T), sown: ALL_SOWN, seeds: { 'lingzhi:0': 1 } } });
  const dried = move(NOBUGS, move(NOBUGS, s7, START, { action: 'plant', patch: 1, id: 'lingzhi' }), START, { action: 'water', patch: 1 });
  assert.deepEqual(workAt(NOBUGS, dried, hours(1)), { any: false, ripe: 0, bugs: 0, dry: 0, plant: 0, next_at: hours(T.water.hours).toISOString() });
  assert.equal(workAt(NOBUGS, dried, hours(T.water.hours)).dry, 1, 'dry again: water');
  // bugs coming: the next work is the bugs' arrival, when it comes before ripening and the water drying
  const one = stood({ lingtian: { ...firstField(T), sown: ALL_SOWN, seeds: { 'luobo:0': 1 } } }); // no seed left to plant
  const bugged = move(ALLBUGS, plant(ALLBUGS, one, START, 1), START, { action: 'water', patch: 1 });
  const arrives = Date.parse(bugged.lingtian.patches[1].bug_at);
  assert.equal(workAt(ALLBUGS, bugged, START).next_at, new Date(arrives).toISOString());
  assert.deepEqual([workAt(ALLBUGS, bugged, new Date(arrives + 1000)).any, workAt(ALLBUGS, bugged, new Date(arrives + 1000)).bugs], [true, 1]);
  // never lit for a move that would be refused: a bugged patch is not `dry` (water refuses on bugs)
  assert.equal(workAt(ALLBUGS, bugged, new Date(arrives + 1000)).dry, 0);
});

/* ── Step 2c: 熟练 (mastery), counted at harvest per kind. When its bar for the 年份 is full, the harvest keeps a seed one
   年份 older — never past what his realm holds (练气 百年, 筑基 千年). ── */
const sowReap = (c, s, round, age = 0) => { // plant patch 0 with a seed of `age`, harvest it long after: returns [save, harvest result]
  const at = hours(200 * round);
  const planted = move(c, s, at, { action: 'plant', patch: 0, id: 'luobo', age });
  const out = VERBS.lingtian(planted, c, ctx(hours(200 * round + 100)), { action: 'harvest', patch: 0 });
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  return [out.state, out.result];
};

test('熟练: each harvest of a kind counts; at the bar the harvest keeps a seed one 年份 up and the count starts again', () => {
  const bar = T.mastery.need[0];
  assert.ok(bar >= 2, 'a bar worth testing');
  let s = pool(90), r;
  for (let k = 1; k < bar; k += 1) {
    [s, r] = sowReap(NOBUGS, s, k);
    assert.deepEqual([r.mastery.n, r.mastery.need, r.mastery.lifted], [k, bar, false]);
    assert.equal(r.harvested.seed_age, 0);
  }
  assert.deepEqual(s.lingtian.mastery, { luobo: bar - 1 });
  [s, r] = sowReap(NOBUGS, s, bar);
  assert.equal(r.mastery.lifted, true);
  assert.equal(r.harvested.seed_age, 1, 'the seed kept is 十年');
  assert.equal(r.harvested.age, 0, 'the herb in the basket is the age it was planted');
  assert.match(r.say, /十年/);
  assert.deepEqual(s.lingtian.mastery, { luobo: 0 });
  assert.equal(s.lingtian.seeds['luobo:1'], 1);
  assert.equal(s.lingtian.seeds['luobo:0'], SEEDS - 1, 'each harvest gave its seed back but the lifting one: that one went up a 年份');
  assert.equal(s.lingtian.basket['luobo:0'], bar);
  // the Look names the count: its bar is the one for the 年份 he holds seed of
  assert.deepEqual(field(s, hours(9999)).result.lingtian.mastery, []);
  // the older seed is its own 年份: planting it grows a herb of that 年份, and its bar is the next row's
  const [t2, r2] = sowReap(NOBUGS, s, bar + 1, 1);
  assert.deepEqual([r2.harvested.age, r2.mastery.n, r2.mastery.need], [1, 1, T.mastery.need[1]]);
  assert.equal(t2.lingtian.basket['luobo:1'], 1);
  // each refusal and say stays short, in both languages
  for (const lang of ['zh', 'en']) {
    const out = VERBS.lingtian({ ...pool(90), lang }, withT({ mastery: { need: [1] } }), ctx(hours(0)), { action: 'plant', patch: 0, id: 'luobo' });
    const got = VERBS.lingtian(out.state, withT({ mastery: { need: [1] } }), ctx(hours(100)), { action: 'harvest', patch: 0 }).result;
    const words = lang === 'en' ? got.say.split(/\s+/).length : [...got.say].length;
    assert.ok(got.mastery.lifted && words <= 20, `${lang}: ${got.say}`);
  }
});

test('熟练: the seed lifts one 年份 at a time and stops at the realm\'s cap — 练气 百年, 筑基 千年 — waiting there until the realm rises', () => {
  const FAST = withT({ mastery: { need: [1] } }); // every harvest fills the bar
  assert.deepEqual(T.ages.cap_by_realm, [3, 6]);
  assert.equal(T.ages.zh[3], '百年');
  assert.equal(T.ages.zh[6], '千年');
  let s = pool(90), r;
  const seen = [];
  for (let k = 0; k < 3; k += 1) { [s, r] = sowReap(FAST, s, k, k); seen.push(r.harvested.seed_age); }
  assert.deepEqual(seen, [1, 2, 3], '当年 → 十年 → 五十年 → 百年');
  assert.equal(s.lingtian.seeds['luobo:3'], 1);
  // at 练气 百年 is the top: the bar is full, the seed comes back the same 年份, the lift waits (and says so)
  [s, r] = sowReap(FAST, s, 3, 3);
  assert.deepEqual([r.harvested.seed_age, r.mastery.lifted, r.mastery.capped, r.mastery.n], [3, false, true, 1]);
  assert.equal(field(s, hours(9999)).result.lingtian.age_cap.age, 3);
  assert.equal(s.lingtian.mastery.luobo, 1, 'the bar stays full, it does not overflow');
  // the realm rises: the next harvest lifts at once, to 三百年, and so on to 千年 and no further
  s = { ...s, tier: 'foundation', step: 0 };
  assert.equal(field(s, hours(9999)).result.lingtian.age_cap.age, 6);
  const up = [];
  for (let k = 4; k < 8; k += 1) { [s, r] = sowReap(FAST, s, k, up.length ? up.at(-1) : 3); up.push(r.harvested.seed_age); }
  assert.deepEqual(up, [4, 5, 6, 6], '三百年 → 五百年 → 千年, then 千年 holds');
  assert.equal(r.mastery.capped, true);
  assert.equal(field(s, hours(9999)).result.lingtian.age_cap.name, '千年');
});

/* ── Step 3: more patches (his 层 + 灵石) and the 灵泉 (人间功课 done fill it; watering draws on it). ── */
const say = (r, lang) => { const w = lang === 'en' ? r.say.split(/\s+/).length : [...r.say].length; return w; };
const withQ = (quests, now = START) => ({ now, quests });
const chore = (id, kind, at, period = 'day') => ({ id, kind, period, done_at: at.toISOString() });

test('the land table: six more patches after the first three, none of a 五行, ascending 层, all nine on the 3 × 3 layout, priced', () => {
  const more = T.land.more;
  assert.equal(T.first.patches + more.length, 9);
  assert.equal(T.layout.cols, 3);
  for (const row of more) assert.ok(row.soil === undefined && row.level >= 1 && row.minutes > 0, JSON.stringify(row));
  assert.deepEqual(more.map(r => r.level), [...more.map(r => r.level)].sort((a, b) => a - b), 'they open in order, at rising 层');
  assert.deepEqual(more.map(r => r.minutes), [...more.map(r => r.minutes)].sort((a, b) => a - b), 'and cost more');
});

test('a new patch: refused below its 层 (naming it), refused without the 灵石, else bought at its price — no 体力, in order, until none is left', () => {
  const next = field(pastYaoyuan).result.lingtian.next_patch;
  const row = T.land.more[0];
  assert.deepEqual(Object.keys(next).sort(), ['ceng', 'layer', 'price']);
  assert.equal(next.ceng, row.level);
  assert.equal(next.price, Math.max(1, Math.round(stonesAt(content, pastYaoyuan, row.minutes, { level: row.level }))));
  assert.match(next.layer, /练气三层/);
  const rich = n => pool(80, { step: n, wealth: 100000 });
  // the realm gate: 层 1 is under the 层 3 the first new patch asks
  const low = refused(NOBUGS, rich(1), START, { action: 'expand' });
  assert.deepEqual([low.refused, low.need, low.level], ['land-low', 3, 1]);
  assert.match(low.say, /练气三层/);
  // the price gate
  const poor = refused(NOBUGS, pool(80, { step: 3, wealth: next.price - 1 }), START, { action: 'expand' });
  assert.deepEqual([poor.refused, poor.price], ['no-stones', next.price]);
  for (const lang of ['zh', 'en']) {
    for (const r of [low, poor, refused(NOBUGS, { ...rich(1), lang }, START, { action: 'expand' })]) assert.ok(r.say);
    for (const st of [{ ...rich(1), lang }, { ...pool(80, { step: 3, wealth: 0 }), lang }]) {
      const r = refused(NOBUGS, st, START, { action: 'expand' });
      assert.ok(say(r, lang) <= 20, `${lang}: ${r.say}`);
    }
  }
  // bought: the patch, exactly the price off the stones, no 体力, the Look shows it
  let s = pool(80, { step: 3, wealth: next.price + 7 });
  const out = VERBS.lingtian(s, NOBUGS, ctx(START), { action: 'expand' });
  assert.equal(out.result.ok, true);
  assert.deepEqual([out.state.wealth, out.state.stamina, out.result.paid], [7, 80, { wealth: -next.price }]);
  assert.deepEqual(out.state.lingtian.patches, [{ herb: null }, { herb: null }, { herb: null }, { herb: null }]);
  assert.deepEqual(out.result.opened, { patch: 3, price: next.price });
  assert.equal(out.result.lingtian.patches.length, 4);
  assert.equal(out.result.opened.patch, 3);
  assert.equal(s.lingtian, undefined, 'the move works on a copy');
  assert.equal(out.result.lingtian.next_patch.ceng, T.land.more[1].level, 'the next one asks its own 层');
  // it can be planted at once, and one more is for the next 层
  const plantedNew = move(NOBUGS, out.state, START, { action: 'plant', patch: 3, id: 'luobo' });
  assert.equal(plantedNew.lingtian.patches[3].herb, 'luobo');
  // all six, in order, then none
  s = pool(80, { step: 8, wealth: 1e6 });
  for (let k = 0; k < 6; k += 1) s = move(NOBUGS, s, START, { action: 'expand' });
  assert.equal(s.lingtian.patches.length, T.first.patches + T.land.more.length);
  assert.equal(refused(NOBUGS, s, START, { action: 'expand' }).refused, 'land-full');
  assert.equal(field(s).result.lingtian.next_patch, null);
});

test('the 灵泉: done chores fill it, watering draws on it, an empty one refuses with a reason; a chore fills it once; a read banks nothing', () => {
  const ONE = withT({ bugs: { ...T.bugs, chance: 0 }, spring: { ...T.spring, start: 1 } });
  const lookAt = (s, now, quests) => VERBS.lingtian(s, ONE, withQ(quests, now), {}).result.lingtian;
  const act = (s, now, quests, args) => VERBS.lingtian(s, ONE, withQ(quests, now), args);
  let s = move(ONE, move(ONE, pool(80), START, { action: 'plant', patch: 0, id: 'luobo' }), START, { action: 'plant', patch: 1, id: 'luobo' });
  assert.equal(lookAt(s, START, []).spring.fill, 1, 'the starting fill');
  // drained by watering: one drop, then it is dry
  s = act(s, START, [], { action: 'water', patch: 0 }).state;
  assert.equal(s.lingtian.spring.fill, 0);
  assert.equal(lookAt(s, START, []).spring.fill, 0);
  assert.equal(lookAt(s, START, []).work.dry, 0, 'no water to draw: the dot is not lit for watering');
  for (const lang of ['zh', 'en']) {
    const r = act({ ...s, lang }, hours(1), [], { action: 'water', patch: 1 });
    assert.equal(r.result.refused, 'spring-dry');
    assert.equal(r.state, null, 'nothing written, nothing spent');
    assert.ok(say(r.result, lang) <= 20 && r.result.say, `${lang}: ${r.result.say}`);
  }
  // filled by a chore: a body chore done after the last banking adds its kind's `spring`, read without writing
  const body = chore('body-1', 'body', hours(2));
  assert.equal(lookAt(s, hours(3), [body]).spring.fill, content.gongke.kinds.body.spring);
  assert.equal(lookAt(s, hours(3), [body]).work.dry, 1, 'water to draw again: the dot lights');
  assert.equal(VERBS.lingtian(s, ONE, withQ([body], hours(3)), {}).state, null, 'a read writes nothing');
  assert.equal(lookAt(s, hours(1), [body]).spring.fill, 0, 'a chore not yet done by the clock counts nothing');
  s = act(s, hours(3), [body], { action: 'water', patch: 1 }).state;
  assert.deepEqual([s.lingtian.spring.fill, s.lingtian.spring.at], [content.gongke.kinds.body.spring - 1, hours(3).toISOString()]);
  // the same chore never fills it twice; a new one does — a kind with no `spring` adds the table's `other`
  assert.equal(lookAt(s, hours(4), [body]).spring.fill, content.gongke.kinds.body.spring - 1);
  const odd = chore('odd-1', 'no-such-kind', hours(5));
  assert.equal(lookAt(s, hours(6), [body, odd]).spring.fill, content.gongke.kinds.body.spring - 1 + T.spring.other);
  // a kind without `spring` in gongke.json (a ledger chore), a rest chore, and the cap
  assert.equal(content.gongke.kinds.ledger.spring, undefined);
  const rest = chore('rest-1', 'rest', hours(5));
  assert.equal(lookAt(s, hours(6), [rest]).spring.fill, content.gongke.kinds.body.spring - 1 + content.gongke.kinds.rest.spring);
  const many = Array.from({ length: 10 }, (_, k) => chore(`b${k}`, 'body', hours(5)));
  assert.equal(lookAt(s, hours(6), many).spring.fill, T.spring.cap, 'the spring holds only its cap');
  // a milestone (once) is no chore of a day; a chore done before the field's first banking day counts nothing
  assert.equal(lookAt(s, hours(6), [chore('once-1', 'body', hours(5), 'once')]).spring.fill, content.gongke.kinds.body.spring - 1);
  const fresh = pool(80);
  assert.equal(VERBS.lingtian(fresh, ONE, withQ([chore('old', 'body', hours(-12))], START), {}).result.lingtian.spring.fill, 1, 'yesterday\'s chore, before any banking: nothing');
});

test('the 灵泉 is real life only: nothing in the field fills it but a chore done — selling, planting, harvesting and the clock do not', () => {
  const ONE = withT({ bugs: { ...T.bugs, chance: 0 }, spring: { ...T.spring, start: 1 } });
  let s = move(ONE, pool(80), START, { action: 'plant', patch: 0, id: 'luobo' });
  s = move(ONE, s, hours(200), { action: 'harvest', patch: 0 });
  assert.equal(VERBS.lingtian(s, ONE, withQ([], hours(300)), {}).result.lingtian.spring.fill, 1);
  const w = move(ONE, move(ONE, s, hours(300), { action: 'plant', patch: 0, id: 'luobo' }), hours(300), { action: 'water', patch: 0 });
  assert.equal(VERBS.lingtian(w, ONE, withQ([], hours(900)), {}).result.lingtian.spring.fill, 0, 'days pass, the spring stays dry');
});

test('through the rules\' door: plant, harvest and sell on a scratch data folder; looks hours apart leave the field\'s bytes alone', () => {
  const IGNORE = JSON.parse(readIgnore(fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8')));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lingtian-moves-'));
  try {
    fs.writeFileSync(path.join(data, 'state.json'), JSON.stringify(pastYaoyuan));
    const cli = (now, ...args) => spawnSync(process.execPath, ['scripts/rules.mjs', ...args], { cwd: ROOT, encoding: 'utf8',
      env: { ...process.env, LINGJING_STAMINA_LIMIT: '1', LINGJING_DATA: data, LINGJING_QUESTS: path.join(data, 'none'), LINGJING_NOW: now.toISOString() } });
    const saved = () => JSON.parse(fs.readFileSync(path.join(data, 'state.json'), 'utf8'));
    cli(START, 'look');
    const planted = cli(START, 'lingtian', '--action=plant', '--patch=0', '--id=luobo');
    assert.equal(planted.status, 0, planted.stderr);
    assert.equal(JSON.parse(planted.stdout).ok, true, planted.stdout);
    const prev = saved();
    assert.equal(prev.lingtian.patches[0].herb, 'luobo');
    const field = JSON.stringify(prev.lingtian);
    for (const n of [1, 7, 30]) {
      const out = cli(hours(n), 'lingtian', '--action=look');
      assert.equal(out.status, 0, out.stderr);
      assert.equal(JSON.parse(out.stdout).lingtian.patches[0].herb.id, 'luobo');
    }
    const cur = saved();
    assert.equal(JSON.stringify(cur.lingtian), field, 'the field is byte for byte what the move wrote');
    const moved = [...new Set([...Object.keys(prev), ...Object.keys(cur)])].filter(k => JSON.stringify(prev[k]) !== JSON.stringify(cur[k]) && !IGNORE.includes(k));
    assert.deepEqual(moved, []);
    // a harvest and a sale a day later (bugs, if the save's roll brought any, only slow it: 100 hours is long enough)
    const got = cli(hours(100), 'lingtian', '--action=harvest', '--patch=0');
    assert.equal(JSON.parse(got.stdout).ok, true, got.stdout);
    assert.deepEqual(saved().lingtian.basket, { 'luobo:0': 1 });
    const sold = cli(hours(100), 'lingtian', '--action=sell', '--id=luobo');
    assert.equal(JSON.parse(sold.stdout).ok, true, sold.stdout);
    assert.ok(saved().wealth > (prev.wealth ?? 0));
  } finally { fs.rmSync(data, { recursive: true, force: true }); }
});


test('one writer: no rules or page file but rules/lingtian.mjs assigns `state.lingtian`', () => {
  const scripts = path.join(ROOT, 'scripts');
  const files = fs.readdirSync(scripts, { recursive: true }).filter(f => /\.m?js$/.test(f)).map(f => path.join(scripts, f));
  const writes = /\.lingtian\s*=(?!=)|\[\s*['"]lingtian['"]\s*\]\s*=(?!=)/;
  const offenders = files.filter(f => !f.endsWith(path.join('rules', 'lingtian.mjs')))
    .filter(f => writes.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(offenders.map(f => path.relative(ROOT, f)), []);
});
