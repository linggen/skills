// 灵田's seeds and 催生丹 (build step 9b, task ECevZSWt9D; design.md § Herb levels · § The upgrade system): the field had no seed source
// but the starting 萝卜, so no other herb ever grew, and the 催生丹 the 饭桶 gives had no use. Now 灵石 buy a kind's seeds at 当年 only,
// once his 层 reaches the herb's (`buy`), and a 催生丹 lifts one planted herb one 年份 inside the realm's cap (`hasten`).
// Each test fails without the rule it names. The prices are the master's (balance.json master.lingtian.seed), never written in a world file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { stonesAt } from '../scripts/rules/playpay.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian;
const NOBUGS = { ...content, lingtian: { ...T, bugs: { ...T.bugs, chance: 0 } } };
const START = new Date(2026, 9, 25, 9, 0);
const hours = n => new Date(START.getTime() + n * 3_600_000);
const PILL = content.fantong.field.cuisheng.item;
const herbs = content.items.items.filter(i => i.field);
const byCeng = c => herbs.filter(i => i.field.ceng === c);

process.env.LINGJING_STAMINA_LIMIT = '0';
const past = playTo(content, newState(content, 'zh', START), 'wm-chaifang', { now: START }).state;
delete process.env.LINGJING_STAMINA_LIMIT;
/* A save at 层 `level` (1 = 练气一层, 10 = 筑基一层) with 灵石 and 体力. */
const at = (level, over = {}) => ({ ...past, ...(level <= 9 ? { tier: 'qi', step: level } : { tier: 'foundation', step: level - 10 }), stamina: 80, stamina_at: START.toISOString(), wealth: 0, ...over });
const run = (s, args, now = START, c = NOBUGS) => VERBS.lingtian(s, c, { now, quests: [] }, args);
const move = (s, args, now) => { const o = run(s, args, now); assert.equal(o.result.ok, true, JSON.stringify(o.result)); return o.state; };
const refused = (s, args, now) => { const o = run(s, args, now); assert.equal(o.result.ok, false, 'refused'); assert.equal(o.state, null, 'a refusal writes nothing'); return o.result; };
const price = (id, level = content.items.items.find(i => i.id === id).field.ceng) => {
  const f = herbs.find(i => i.id === id).field;
  return Math.max(1, Math.round(stonesAt(content, at(level), f.hours * T.seed.minutes_per_hour, { level: f.ceng })));
};
const words = (r, lang) => (lang === 'en' ? r.say.split(/\s+/).length : [...r.say].length);

test('the shelf: Look lists every kind his 层 reaches — and no kind above it — lowest 层 first, each at its price, with how many 当年 seeds he holds', () => {
  for (const level of [1, 3, 6, 10]) {
    const shelf = run(at(level), { action: 'look' }).result.lingtian.shelf;
    assert.deepEqual(shelf.map(r => r.id).sort(), herbs.filter(i => i.field.ceng <= level).map(i => i.id).sort(), `层 ${level}`);
    assert.ok(shelf.every((r, k) => !k || r.ceng >= shelf[k - 1].ceng), 'lowest 层 first');
    for (const r of shelf) assert.deepEqual([r.age, r.price], [0, price(r.id, level)], r.id);
  }
  const first = run(at(1), { action: 'look' }).result.lingtian.shelf;
  assert.equal(first.find(r => r.id === 'luobo').held, T.first.seeds[0].n, 'the starting seeds count as held');
  assert.equal(first.find(r => r.id === 'luobo').layer, '练气一层');
  assert.ok(first.every(r => r.ceng === 1), 'at 层 1 only the first 层 shelf');
});

test('the price is the master\'s: minutes of income at the herb\'s own 层, growing with its grow time; the world files hold no number of it', () => {
  const K = content.balance.master.lingtian.seed;
  assert.equal(T.seed.minutes_per_hour, Math.round(K.minutes / content.balance.lingtian.hours[0] * 10000) / 10000);
  assert.equal(JSON.parse(fs.readFileSync(path.join(ROOT, 'worlds/jiuding/lingtian.json'), 'utf8')).seed, undefined);
  const prices = [1, 4, 7, 10].map(c => price(byCeng(c)[0].id));
  assert.ok(prices.every((p, k) => !k || p > prices[k - 1]), `a higher 层 costs more: ${prices}`);
  assert.ok(prices[3] <= 2 * stonesAt(content, at(10), content.balance.model.players.typical.minutes), `the dearest first-realm seed is within two days' play: ${prices}`);
});

test('buy: seeds at 当年 only, for the price, off the 灵石, no 体力; the seeds can be planted at once', () => {
  const herb = byCeng(3)[0], each = price(herb.id), s0 = at(3, { wealth: each * 2 + 5 });
  const out = run(s0, { action: 'buy', id: herb.id, n: 2, age: 3 }); // an age asked for is never sold
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  assert.deepEqual(out.result.bought, { id: herb.id, name: herb.name.zh, age: 0, n: 2, each });
  assert.deepEqual([out.state.wealth, out.state.stamina, out.result.paid], [5, 80, { wealth: -each * 2 }]);
  assert.deepEqual(Object.keys(out.state.lingtian.seeds).filter(k => k.startsWith(herb.id)), [`${herb.id}:0`]);
  assert.equal(out.state.lingtian.seeds[`${herb.id}:0`], 2);
  assert.ok(out.state.lingtian.last_act, 'buying counts as his coming');
  assert.equal(s0.lingtian, undefined, 'the move works on a copy');
  assert.equal(out.result.lingtian.shelf.find(r => r.id === herb.id).held, 2);
  const planted = move(out.state, { action: 'plant', patch: 0, id: herb.id });
  assert.equal(planted.lingtian.patches[0].herb, herb.id);
  assert.equal(move(at(1, { wealth: 99 }), { action: 'buy', id: 'luobo' }).lingtian.seeds['luobo:0'], T.first.seeds[0].n + 1, 'one is the default; the starting 萝卜 are the same line');
  assert.match(out.result.say, /2颗/);
});

test('buy is refused — nothing written — below the herb\'s 层, without the 灵石, and for what is no herb; each in the rules\' own words, ≤ 20', () => {
  const high = byCeng(8)[0], low = refused(at(3, { wealth: 1e6 }), { action: 'buy', id: high.id });
  assert.deepEqual([low.refused, low.need, low.level], ['too-high', 8, 3]);
  assert.match(low.say, /练气八层/);
  const poor = refused(at(8, { wealth: price(high.id) - 1 }), { action: 'buy', id: high.id });
  assert.deepEqual([poor.refused, poor.price], ['no-stones', price(high.id)]);
  assert.equal(refused(at(8, { wealth: price(high.id) * 2 - 1 }), { action: 'buy', id: high.id, n: 2 }).refused, 'no-stones', 'two cost two');
  assert.equal(refused(at(8, { wealth: 99 }), { action: 'buy', id: 'jade-ring' }).refused, 'not-herb');
  assert.equal(refused(at(8, { wealth: 99 }), { action: 'buy' }).refused, 'not-herb');
  for (const lang of ['zh', 'en']) {
    for (const r of [refused({ ...at(3, { wealth: 1e6 }), lang }, { action: 'buy', id: high.id }), refused({ ...at(8, { wealth: 0 }), lang }, { action: 'buy', id: high.id, n: 9 })]) assert.ok(words(r, lang) <= 20, `${lang}: ${r.say}`);
    const ok = run({ ...at(8, { wealth: 1e6 }), lang }, { action: 'buy', id: high.id, n: 9 }).result;
    assert.ok(words(ok, lang) <= 20, `${lang}: ${ok.say}`);
  }
});

/* A field with a planted 萝卜 of `age` on patch 0 and 催生丹 in the bag. */
const grown = (level, age, pills = 1) => {
  let s = at(level, { bag: { ...(past.bag ?? {}), ...(pills ? { [PILL]: pills } : {}) } });
  s = move(s, { action: 'plant', patch: 0, id: 'luobo', age: 0 });
  s.lingtian.seeds['luobo:0'] = 1;
  s.lingtian.patches[0].age = age;
  return s;
};

test('hasten: a 催生丹 from the bag lifts the herb one 年份 — 1 体力, one pill, nothing else changes, the harvest is of the new 年份', () => {
  const s = grown(3, 1, 2), before = run(s, { action: 'look' }).result.lingtian.patches[0];
  const out = run(s, { action: 'hasten', patch: 0 });
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  assert.deepEqual(out.result.hastened, { patch: 0, id: 'luobo', name: '萝卜', from: 1, to: 2 });
  assert.deepEqual([out.state.stamina, out.state.bag[PILL]], [s.stamina - 1, 1], '1 体力, one pill');
  const p = out.result.lingtian.patches[0];
  assert.deepEqual([p.herb.age, p.herb.age_name, p.ripe_at, p.planted_at, p.speed], [2, '五十年', before.ripe_at, before.planted_at, before.speed], 'the same ripening, a later 年份');
  assert.equal(out.result.lingtian.pill.n, 1);
  assert.ok(out.state.lingtian.last_act);
  const done = move(out.state, { action: 'harvest', patch: 0 }, hours(100));
  assert.ok(done.lingtian.basket['luobo:2'] >= 1 && !done.lingtian.basket['luobo:1'], 'the herb comes out at 五十年');
  const last = move(out.state, { action: 'hasten', patch: 0 }, START);
  assert.equal(last.lingtian.patches[0].age, 3);
  assert.equal(last.bag[PILL], undefined, 'the last pill leaves the bag');
});

test('hasten stops at the realm\'s cap: 练气 holds 百年, 筑基 千年; a refusal takes no pill and no 体力', () => {
  const qi = refused(grown(3, 3), { action: 'hasten', patch: 0 });
  assert.deepEqual([qi.refused, qi.age], ['age-cap', 3]);
  assert.match(qi.say, /萝卜/);
  assert.equal(run(grown(3, 3), { action: 'look' }).result.lingtian.patches[0].hasten, false, 'Look says it cannot');
  assert.equal(run(grown(3, 2), { action: 'look' }).result.lingtian.patches[0].hasten, true);
  const fo = grown(10, 3), up = move(fo, { action: 'hasten', patch: 0 });
  assert.equal(up.lingtian.patches[0].age, 4, '三百年 at 筑基');
  assert.equal(refused(grown(10, 6), { action: 'hasten', patch: 0 }).refused, 'age-cap');
  assert.equal(T.ages.cap_by_realm.join(), '3,6');
});

test('hasten is refused without a pill, on an empty patch, on no patch, and at 0 体力 — nothing written, the pill kept', () => {
  assert.equal(refused(grown(3, 0, 0), { action: 'hasten', patch: 0 }).refused, 'no-pill');
  assert.equal(refused(grown(3, 0), { action: 'hasten', patch: 1 }).refused, 'empty');
  assert.equal(refused(grown(3, 0), { action: 'hasten', patch: 9 }).refused, 'no-patch');
  const dry = { ...grown(3, 0), stamina: 0 };
  const r = refused(dry, { action: 'hasten', patch: 0 });
  assert.equal(r.refused, 'no-stamina');
  assert.equal(dry.bag[PILL], 1);
  assert.equal(run(grown(3, 0, 0), { action: 'look' }).result.lingtian.pill, null);
  assert.deepEqual(run(grown(3, 0, 2), { action: 'look' }).result.lingtian.pill, { id: PILL, name: '催生丹', art: content.items.items.find(i => i.id === PILL).art, n: 2 });
  for (const lang of ['zh', 'en']) {
    for (const r2 of [refused({ ...grown(3, 0, 0), lang }, { action: 'hasten', patch: 0 }), refused({ ...grown(3, 3), lang }, { action: 'hasten', patch: 0 })]) assert.ok(words(r2, lang) <= 20, `${lang}: ${r2.say}`);
    assert.ok(words(run({ ...grown(3, 0), lang }, { action: 'hasten', patch: 0 }).result, lang) <= 20);
  }
});

test('seeds are written by rules/lingtian.mjs alone — the harvest\'s seed back, a purchase and a planting; no page or other rule touches them', () => {
  const files = fs.readdirSync(path.join(ROOT, 'scripts'), { recursive: true }).filter(f => /\.m?js$/.test(f) && !f.includes('vendor'));
  const writes = /(give|take)\(\s*[\w.]*\.seeds\b|\.seeds\[[^\]]+\]\s*=(?!=)|\.seeds\s*=(?!=)/;
  assert.deepEqual(files.filter(f => writes.test(fs.readFileSync(path.join(ROOT, 'scripts', f), 'utf8'))), [path.join('rules', 'lingtian.mjs')]);
});
