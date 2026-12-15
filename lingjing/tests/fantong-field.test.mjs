// 灵田's herbs in the 饭桶 (build step 7; task KmH2sRvzBO; Hanli 2026-12-14: herbs give pills only, 五行 tilts which pill, 年份 → 转: 当年 and 十年 一转,
// 五十年 二转, 百年 三转). `fantong feed --from=field --herbs=id:年份,…` takes herbs of the 灵田's basket instead of the bag's, still needs the 饭桶 held,
// and rolls on a table of its own (rules/fantong-field.mjs) — the one roller (rules/fantong-roll.mjs) on a closed row set. The odds here are the exact
// ones (`odds`), not samples; the door is walked on a real save.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent, lint } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { fuelCap, realmOf, rollFeed } from '../scripts/rules/fantong.mjs';
import { fieldPot, herbsOf, zhuanOf } from '../scripts/rules/fantong-field.mjs';
import { GRADES, kindOf, odds, outBarred, tierOfItem } from '../scripts/rules/fantong-roll.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.fantong, F = T.field;
const items = new Map(content.items.items.map(i => [i.id, i]));
const START = new Date(2026, 9, 25, 9, 0);
const ctx = (now = START) => ({ now, quests: [] });
const HERBS = content.items.items.filter(i => i.field);
const NEW = HERBS.filter(i => i.only === 'field');
const PILLS = ['qi-pill', 'mend-pill', 'huiqi-pill', 'qi-pill-2', 'mend-pill-2', 'huiqi-pill-2', 'qi-pill-3', 'mend-pill-3', 'huiqi-pill-3'];

function playedTo(scene) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, newState(content, 'zh', START), scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const pastYaoyuan = playedTo('wm-chaifang');
/* A save past the opening scene, holding the 饭桶 and some 炉炭, with a basket (key `id:年份` → count). */
const saveWith = (basket, over = {}) => ({
  ...pastYaoyuan, tier: 'qi', step: 5, stamina: 50, stamina_at: START.toISOString(), bag: { ...pastYaoyuan.bag, danlu: 1, lutan: 6 },
  lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, basket, mastery: {} }, ...over,
});
const feed = (s, args, now = START) => VERBS.fantong(s, content, ctx(now), { action: 'feed', from: 'field', ...args });
const trio = (id, age) => [id, id, id].map(x => `${x}:${age}`).join(',');
const pot = (ids, ages) => fieldPot(T, items, ids.map((id, i) => ({ id, age: [].concat(ages)[i % [].concat(ages).length] })));
const oddsOf = (p, { fuel = 0, tier = 'qi', step = 5 } = {}) => odds(p.table, { ids: p.ids, worths: p.worths, fuel, realm: realmOf(content, { tier, step }) });
const ONE = ['luobo', 'huangjing', 'fuling'], TWO = ['heshouwu', 'chonglou', 'shihu'], THREE = ['lingzhi', 'ginseng', 'longxu-cao'];

test('the table: numbers derived, Hanli\'s 转 table as he said it, every line of the tilt a real pill family', () => {
  assert.deepEqual(lint(content), []);
  assert.deepEqual(F.zhuan, [1, 1, 2, 3], '当年 and 十年 一转, 五十年 二转, 百年 三转');
  // the numbers fantong.json no longer writes: balance.json `lingtian.pot` derives them (tools/master.mjs lingtianOf) and content.mjs lays them on
  assert.equal(F._placeholder, undefined);
  const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'worlds/jiuding/fantong.json'), 'utf8')).field;
  for (const name of ['lean', 'age_worth', 'pill_worth', 'fuel_stones', 'tier_by_ceng']) {
    assert.equal(file[name], undefined, `${name}: the file holds no number of its own`);
    assert.ok([].concat(F[name]).every(n => Number.isFinite(n)), `${name} is a derived number`);
  }
  assert.ok(Number.isFinite(F.cuisheng.w) && file.cuisheng.w === undefined);
  assert.deepEqual(new Set(Object.keys(F.tilt)), new Set(['金', '木', '水', '火', '土']), 'every 五行 leans somewhere');
  for (const line of Object.values(F.tilt)) assert.ok(content.balance.pills.families.includes(line), `${line} is a pill family`);
  assert.equal(F.pill_worth.length, 3);
  assert.ok(F.pill_worth.every((w, i) => i === 0 || w > F.pill_worth[i - 1]), 'a pill of more 转 is worth more');
  assert.ok(F.age_worth.every((w, i) => i === 0 || w >= F.age_worth[i - 1]), 'an older herb is worth no less');
});

test('every field herb is a herb to the pot and has a 品阶 — the 36 new by their 层, none named in fantong.json — and the pot reads its worth', () => {
  const raw = fs.readFileSync(path.join(ROOT, 'worlds/jiuding/fantong.json'), 'utf8');
  for (const i of HERBS) {
    assert.equal(kindOf(T, i.id), 'herb', `${i.id} is a herb`);
  }
  for (const i of NEW) {
    assert.ok(!raw.includes(`"${i.id}"`), `${i.id} is derived, not listed`);
    assert.equal(tierOfItem(T, i.id), F.tier_by_ceng[i.field.ceng - 1], `${i.id}: 品阶 by 层 ${i.field.ceng}`);
    assert.ok(T.item_info[i.id].worth > 0, `${i.id}: worth read from its 品阶`);
  }
  assert.ok(F.tier_by_ceng.length >= 10 && F.tier_by_ceng.every((n, i) => i === 0 || n >= F.tier_by_ceng[i - 1]), 'a higher 层 is no lower 品阶');
});

test('the new rows: the 二转 and 三转 pills the field pot needs and the 催生丹, out of the ordinary pool, never sold, priced by the master table', () => {
  for (const id of ['mend-pill-2', 'huiqi-pill-2', 'huiqi-pill-3']) {
    const i = items.get(id);
    assert.equal(i.kind, 'pill'); assert.equal(i.only, 'field-pot'); assert.deepEqual(i.sold, []);
    assert.equal(i.zhuan, Number(id.at(-1)), id);
    assert.ok(i.name.zh && i.name.en && i.hint.zh && i.hint.en, id);
  }
  const cs = items.get(F.cuisheng.item);
  assert.ok(cs && cs.only === 'field-pot' && !cs.field && cs.name.zh === '催生丹');
  assert.ok(!T.book.rows.some(r => ['mend-pill-2', 'huiqi-pill-2', 'huiqi-pill-3', cs.id].includes(r.item)), 'in no ordinary pot');
  // …and the table takes every pill of the field's lines up to 三转, so none of them may be a thing the story keeps (a barred pill would leak out of the pot)
  const lines = new Set(Object.values(F.tilt));
  assert.deepEqual([...items.values()].filter(i => i.kind === 'pill' && lines.has(i.of) && i.zhuan <= 3).map(i => i.id).filter(id => !PILLS.includes(id)), [], 'the pills the table can draw are the nine named here');
  for (const id of PILLS) assert.ok(!items.get(id).story && !outBarred(T, items.get(id)), `${id} is no story thing`);
  const heal = id => items.get(id).effect.fight.heal, mana = id => items.get(id).effect.fight.mana;
  assert.ok(heal('mend-pill') < heal('mend-pill-2') && heal('mend-pill-2') < heal('mend-pill-3'), 'a pill of more 转 heals more');
  assert.ok(mana('huiqi-pill') <= mana('huiqi-pill-2') && mana('huiqi-pill-2') <= mana('huiqi-pill-3'));
  for (const id of ['mend-pill-2', 'huiqi-pill-2', 'huiqi-pill-3', cs.id]) assert.deepEqual(content.balance.prices[id], { buy: 0, sell: 0 }, id);
});

test('--herbs: id:年份 pairs, 当年 when the 年份 is left out; a bad one is not a list', () => {
  assert.deepEqual(herbsOf('luobo:0,huangjing:3'), [{ id: 'luobo', age: 0 }, { id: 'huangjing', age: 3 }]);
  assert.deepEqual(herbsOf(['luobo', 'fuling:1']), [{ id: 'luobo', age: 0 }, { id: 'fuling', age: 1 }]);
  for (const bad of ['luobo:x', 'luobo:-1', 'luobo:1.5', ':2']) assert.equal(herbsOf(bad), null, bad);
});

test('年份 → 转: the mean 年份, rounded, through the table — 当年/十年 一转, 五十年 二转, 百年 三转, older holds the last row', () => {
  const z = ages => zhuanOf(T, ages.map(age => ({ age })));
  for (const [ages, want] of [[[0, 0, 0], 1], [[1, 1, 1], 1], [[2, 2, 2], 2], [[3, 3, 3], 3], [[4, 4, 4], 3], [[8, 8, 8], 3]]) assert.equal(z(ages), want, ages.join());
  // mixed: the mean (0,0,3 → 1; 0,3,3 → 2; 0,0,2 → .67 → 1; 2,2,3 → 2.33 → 2; 2,3,3 → 2.67 → 3)
  for (const [ages, want] of [[[0, 0, 3], 1], [[0, 3, 3], 2], [[0, 0, 2], 1], [[2, 2, 3], 2], [[2, 3, 3], 3], [[3], 3], [[0], 1]]) assert.equal(z(ages), want, ages.join());
});

test('pills only: whatever the herbs, the 年份, the 炉炭 and the grade, a field pot gives a pill (or the 催生丹) — no gear, no 符, no 方子残页, no herb back', () => {
  const allowed = new Set([...PILLS, F.cuisheng.item]);
  const lists = [ONE, TWO, THREE, ['luobo', 'luobo', 'luobo'], ['xirangshen', 'xirangshen', 'xirangshen'], ['jiucai', 'jiucai', 'jiucai'], ['aicao', 'bohe', 'jiucai']];
  for (const ids of lists) for (const age of [0, 1, 2, 3, 6]) for (const fuel of [0, 1, 3, 9, 18, 40]) {
    const p = pot(ids, age);
    for (const press of [false, true]) {
      const o = odds(p.table, { ids: p.ids, worths: p.worths, fuel, realm: 6, press });
      assert.ok(Object.keys(o.items).length > 0, `${ids} ${age} ${fuel}: it gives something`);
      for (const id of Object.keys(o.items)) assert.ok(allowed.has(id), `${ids.join('+')} 年份${age} 炉炭${fuel}: ${id} is no pill`);
    }
  }
});

test('pills only, on a save and with her at the pot: 2,000 seeded pots through the verb — every out a pill; no 银月 hair, no 方子, no story pot', () => {
  const allowed = new Set([...PILLS, F.cuisheng.item]);
  const s0 = saveWith({}, { companion: { joined: '2026-10-01', asleep: false } });
  // the 方子 that a lone 茯苓 and a 炉炭 would open (and a 十年黄精's 九节), known to the save: a field pot must not read them
  s0.fantong = { recipes: ['huiqi', 'huangjing', 'huangqi', 'jiujie'], pages: 3, n: 0 };
  let n = 0, seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const ids = [ONE, TWO, ['fuling', 'fuling', 'fuling'], ['huangjing', 'huangjing', 'huangjing'], ['jiucai', 'luobo', 'luobo']][i % 5];
    const age = i % 4, fuel = i % 3;
    const herbs = ids.map(id => `${id}:${age}`).join(',');
    const s = { ...s0, bag: { ...s0.bag, lutan: 9 }, lingtian: { ...s0.lingtian, basket: Object.fromEntries(ids.map(id => [`${id}:${age}`, ids.filter(x => x === id).length])) }, fantong: { ...s0.fantong, n: i } };
    const r = feed(s, { herbs, fuel }, new Date(START.getTime() + i * 61 * 60_000));
    assert.equal(r.result.ok, true, JSON.stringify(r.result));
    if (r.result.spat_back) continue;
    n++;
    for (const o of r.result.outs) { assert.ok(allowed.has(o.id), `${herbs}: ${o.id}`); seen.add(o.id); }
    assert.ok(!r.result.her && !r.result.story && !r.result.discovered, 'no gag, no story pot, no 方子');
  }
  assert.ok(n > 1900 && seen.size >= 6, `${n} pots, ${seen.size} kinds seen`);
});

test('no way out of pills: the 方子 a lone 茯苓 and a 炉炭 would open is read by the bag\'s pot and by no field pot; and her hair is a 符 only the bag\'s pot may give', () => {
  const found = ['huiqi', 'huangjing', 'huangqi', 'jiujie'], p = pot(['fuling', 'fuling', 'fuling'], 0);
  let recipe = 0, gag = 0;
  for (let i = 0; i < 300; i++) {
    const r = rollFeed(p.table, { seed: `r${i}`, ids: p.ids, worths: p.worths, fuel: 1, found, herHere: true });
    assert.ok(!r.recipe && !r.event && !r.story, `seed ${i}: ${JSON.stringify(r.outs)}`);
    assert.ok(PILLS.includes(r.out) || r.out === F.cuisheng.item || r.refused, r.out);
    recipe += rollFeed(T, { seed: `r${i}`, ids: ['fuling'], fuel: 1, found }).recipe ? 1 : 0;
    gag += rollFeed(T, { seed: `r${i}`, ids: ['fuling'], fuel: 1, found, herHere: true }).event ? 1 : 0;
  }
  assert.ok(recipe > 100 && gag > 5, `the control: the bag's pot does read them (${recipe} recipes, ${gag} gags in 300)`);
});

test('五行 tilt: a herb leans its pill line (金火 聚气丹, 木水 回春丹, 土 回气丹), and the line\'s weight is 1 + lean × the herbs leaning — exact, at 当年 where every pill is worth the same', () => {
  const by = (o, line) => Object.entries(o.items).filter(([id]) => items.get(id)?.of === line).reduce((n, [, p]) => n + p, 0);
  const pick = want => HERBS.filter(i => i.field.ceng <= 2 && F.tilt[i.field.wx] === want).map(i => i.id);
  const line = { qi: pick('qi'), mend: pick('mend'), huiqi: pick('huiqi') };
  for (const [want, ids] of Object.entries(line)) assert.ok(ids.length >= 2, `${want}: herbs of 层 1–2 lean to it`);
  for (const [want, ids] of Object.entries(line)) {
    const o = oddsOf(pot([ids[0], ids[0], ids[0]], 0)), others = Object.keys(line).filter(l => l !== want);
    assert.ok(by(o, want) > by(o, others[0]) && by(o, want) > by(o, others[1]), `${want}: three herbs lean it`);
    assert.ok(Math.abs(by(o, want) / by(o, others[0]) - (1 + F.lean * 3)) < 1e-6, `${want}: ${(1 + F.lean * 3)} to 1`);
  }
  // a split pot: one of each line is even; two and one is 1 + 2·lean against 1 + lean
  const [a, b, c] = [line.qi[0], line.mend[0], line.huiqi[0]];
  const even = oddsOf(pot([a, b, c], 0));
  assert.ok(Math.abs(by(even, 'qi') - by(even, 'mend')) < 1e-9 && Math.abs(by(even, 'mend') - by(even, 'huiqi')) < 1e-9);
  const skew = oddsOf(pot([a, a, b], 0));
  assert.ok(Math.abs(by(skew, 'qi') / by(skew, 'mend') - (1 + 2 * F.lean) / (1 + F.lean)) < 1e-6);
  assert.ok(Math.abs(by(skew, 'huiqi') / by(skew, 'mend') - 1 / (1 + F.lean)) < 1e-6);
});

test('年份 → 转 rows: a 当年 or 十年 pot gives 一转 only, 五十年 up to 二转 (and mostly it), 百年 up to 三转 — and a 三转 at a visible chance', () => {
  const zh = o => Object.fromEntries([1, 2, 3].map(z => [z, Object.entries(o.items).filter(([id]) => items.get(id).zhuan === z && id !== F.cuisheng.item).reduce((n, [, p]) => n + p, 0)]));
  for (const ids of [ONE, TWO, THREE]) {
    for (const age of [0, 1]) { const z = zh(oddsOf(pot(ids, age))); assert.equal(z[2] + z[3], 0, `年份${age}: 一转 only`); assert.ok(z[1] > 0.9); }
    const two = zh(oddsOf(pot(ids, 2)));
    assert.equal(two[3], 0, '五十年: no 三转'); assert.ok(two[2] > 0.3, `五十年: 二转 ${two[2].toFixed(2)}`);
    const hundred = zh(oddsOf(pot(ids, 3)));
    assert.ok(hundred[3] > 0.1 && hundred[2] > 0.1 && hundred[3] < 0.9, `百年: ${JSON.stringify(hundred)}`);
    assert.equal(hundred[1], 0, '百年: no 一转 left');
  }
  const more = zh(oddsOf(pot(ONE, 3), { fuel: 5 }));
  assert.ok(more[3] > zh(oddsOf(pot(ONE, 3)))[3], '炉炭 lifts the odds of the 三转');
  assert.equal(zh(oddsOf(pot(ONE, 8)))[3] > 0, true, 'older than the table holds the last row');
});

test('催生丹: now and then out of a field pot, at a small share, whatever the 转; never out of an ordinary pot', () => {
  for (const ids of [ONE, TWO, THREE]) for (const age of [0, 2, 3]) {
    const p = oddsOf(pot(ids, age)).items[F.cuisheng.item] ?? 0;
    assert.ok(p > 0.002 && p < 0.1, `${ids[0]} 年份${age}: ${p.toFixed(4)}`);
  }
  const bag = ['huangjing', 'fuling', 'chaihu'];
  for (const fuel of [0, 3]) for (const realm of [0, 6]) assert.equal(odds(T, { ids: bag, fuel, realm }).items[F.cuisheng.item] ?? 0, 0, 'the bag\'s pot never gives it');
  assert.ok(![...T.book.rows].some(r => r.item === F.cuisheng.item));
});

test('the five rules, as far as a pill-only table can hold them — over trios, the only pot the door takes (三味入炉, 2026-12-15): never above what went in; not a poor trade; the mean 0.75–0.95; more 炉炭 never lowers the top grades and lifts them 1.5× (rule 5, a step up in 品阶, cannot: the pills stop at 三转)', () => {
  const sample = [[ONE, 0, 3], [ONE, 1, 5], [ONE, 2, 5], [ONE, 3, 5], [TWO, 2, 9], [TWO, 3, 9], [THREE, 3, 9], [['luobo', 'luobo', 'luobo'], 0, 1], [['aicao', 'jiucai', 'bohe'], 0, 2]];
  const n = 3, rets = [];
  for (const [all, age, step] of sample) {
    const ids = all.slice(0, n), p = pot(ids, age), st = { tier: 'qi', step }, cap = fuelCap(content, st), top = o => o.grades.rare + o.grades.best;
    const rungs = [...new Set([0, 1, 2, 3, 5, cap].filter(n => n <= cap))].map(fuel => oddsOf(p, { ...st, fuel }));
    for (const o of rungs) assert.ok(o.value / o.worth <= 1.0, `rule 1: ${ids[0]}×${n} 年份${age} gives back ${(o.value / o.worth).toFixed(2)}`);
    for (let k = 1; k < rungs.length; k++) assert.ok(top(rungs[k]) >= top(rungs[k - 1]) - 1e-9, 'rule 4: more fuel never lowers 珍品+逆天');
    if (cap >= 3) assert.ok(top(rungs.at(-1)) >= 1.5 * top(rungs[0]), 'rule 4: the most fuel lifts the top grades 1.5×, as the ordinary pot\'s (a piece counts `fuel_stones`, not ten)');
    const none = rungs[0];
    assert.ok(none.value / none.worth >= 0.55, `rule 3: ${ids[0]}×${n} 年份${age} with no 炉炭 gives back ${(none.value / none.worth).toFixed(2)}`);
    rets.push(none.value / none.worth);
  }
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  assert.ok(mean >= 0.75 && mean <= 0.95, `rule 2, the book's own band, ${n} herbs: mean ${mean.toFixed(3)}`);
  assert.deepEqual(GRADES, ['junk', 'useful', 'rare', 'best']);
});

test('the door: the 饭桶 held, the field his, the herbs in the basket — each refused with its reason and nothing written', () => {
  const s = saveWith({ 'luobo:0': 3, 'huangjing:3': 1 });
  const refused = (state, args, reason) => {
    const r = feed(state, args);
    assert.equal(r.result.ok, false, JSON.stringify(r.result)); assert.equal(r.state, null, 'a refusal writes nothing');
    if (reason) assert.equal(r.result.refused, reason, JSON.stringify(r.result));
    return r.result;
  };
  refused({ ...s, bag: { ...s.bag, danlu: 0 } }, { herbs: trio('luobo', 0) }, 'no-fantong');
  refused({ ...s, done_scenes: s.done_scenes.filter(x => x !== 'wm-yaoyuan') }, { herbs: trio('luobo', 0) }, 'not-yet');
  refused(s, { herbs: 'luobo:0,luobo:0,luobo:0,luobo:0' }, 'too-many');
  refused(s, { herbs: '' }, 'not-feedable');
  // 三味入炉: a pot of one or two herbs is refused, with the words and the count it lacks, nothing taken (pills are whole: one herb alone beat a trio)
  for (const herbs of ['luobo:0', 'luobo:0,luobo:0', 'luobo:0,huangjing:3']) {
    const r = refused(s, { herbs, fuel: 1 }, 'too-few');
    assert.deepEqual([r.have, r.need], [herbs.split(',').length, 3]);
    assert.equal(r.say, T.words.zh.too_few);
  }
  refused(s, { herbs: 'danlu:0' }, 'not-feedable'); // the bucket is no herb
  refused(s, { herbs: 'qi-pill:0' }, 'not-feedable'); // nor is a pill
  refused(s, { herbs: 'luobo:x' }, 'not-feedable');
  const none = refused(s, { herbs: trio('luobo', 1) }, 'none'); // a herb of a 年份 the basket does not hold
  assert.ok(none.say && /[一-龥]/.test(none.say));
  refused(s, { herbs: trio('luobo', 0), fuel: 99 }, 'bad-fuel');
  refused({ ...s, bag: { ...s.bag, lutan: 0 } }, { herbs: trio('luobo', 0), fuel: 1 }, 'no-fuel');
  // …and the bag's own door is as it was: the same herb, from the bag, is the bag's
  const ordinary = VERBS.fantong({ ...s, bag: { ...s.bag, luobo: 1 } }, content, ctx(), { action: 'feed', ids: 'luobo' });
  assert.equal(ordinary.result.ok, true);
  assert.equal(ordinary.state.lingtian.basket['luobo:0'], 3, 'the bag\'s pot leaves the basket whole');
});

test('feeding takes exactly those herbs out of the basket, the 炉炭 out of the bag, writes the pot\'s record, and says what the pot was', () => {
  const s = saveWith({ 'luobo:0': 4, 'huangjing:3': 2, 'fuling:3': 1 });
  const r = feed(s, { herbs: 'luobo:0,luobo:0,huangjing:3', fuel: 2 });
  assert.equal(r.result.ok, true, JSON.stringify(r.result));
  assert.equal(r.result.spat_back, undefined);
  assert.deepEqual(r.state.lingtian.basket, { 'luobo:0': 2, 'huangjing:3': 1, 'fuling:3': 1 });
  assert.equal(r.state.bag.lutan, s.bag.lutan - 2);
  assert.equal(r.state.bag.danlu, 1);
  assert.equal(r.state.fantong.n, 1);
  assert.equal(r.result.field.zhuan, 1, 'mean 年份 1 → 一转');
  assert.deepEqual(r.result.field.herbs.map(h => h.id), ['luobo', 'luobo', 'huangjing']);
  assert.ok(r.result.out && (r.state.bag[r.result.out.id] ?? 0) + (r.state.full_offer ?? []).length > 0, 'the pill is in the pouch');
  assert.equal(r.state.lingtian.last_act, START.toISOString(), 'a move: the field counts him as having worked it');
  assert.equal(s.lingtian.basket['luobo:0'], 4, 'the save passed in is untouched');
  // the same save, the same day, the same herbs: the same pot
  const again = feed(s, { herbs: 'luobo:0,luobo:0,huangjing:3', fuel: 2 });
  assert.deepEqual(again.result.out, r.result.out);
  assert.equal(r.result.say.length > 0, true);
});

test('a pot that is spat back takes nothing from the basket or the bag (the 饭桶\'s own quirk), and the next try is a fresh roll', () => {
  const s = saveWith({ 'luobo:0': 3 });
  let spat = null;
  for (let i = 0; i < 400 && !spat; i++) {
    const r = feed({ ...s, fantong: { n: i } }, { herbs: trio('luobo', 0), fuel: 1 });
    if (r.result.spat_back) spat = r;
  }
  assert.ok(spat, 'a spat-back came up');
  assert.deepEqual(spat.state.lingtian.basket, { 'luobo:0': 3 }, 'the herbs are whole');
  assert.equal(spat.state.bag.lutan, s.bag.lutan);
  assert.equal(spat.state.fantong.spat, 1);
});

test('the field is written by lingtian.mjs alone: fantong.mjs takes herbs through takeHerbs and assigns no `.lingtian`; no id of a field herb or of the new pills is named in rules code', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/rules/fantong.mjs'), 'utf8') + fs.readFileSync(path.join(ROOT, 'scripts/rules/fantong-field.mjs'), 'utf8');
  assert.ok(!/\.lingtian\s*=[^=]/.test(src), 'no assignment to .lingtian');
  assert.match(src, /takeHerbs\(/);
  for (const id of [...HERBS.map(i => i.id), ...PILLS, F.cuisheng.item]) assert.ok(!new RegExp(`['"\`]${id}['"\`]`).test(src), `${id} is data, not code`);
});

test('every word the door adds is in both tongues, at most 20 字 / words', () => {
  const len = (text, lang) => (lang === 'zh' ? [...text.replace(/[\s「」，。、：；！？“”（）—…·*]/g, '')].length : text.trim().split(/\s+/).length);
  for (const id of ['mend-pill-2', 'huiqi-pill-2', 'huiqi-pill-3', F.cuisheng.item]) for (const lang of ['zh', 'en']) {
    assert.ok(len(items.get(id).hint[lang], lang) <= 20, `${id} hint ${lang}`);
  }
  for (const lang of ['zh', 'en']) for (const k of ['not_feedable', 'no_fuel', 'too_many', 'too_few']) assert.ok(T.words[lang][k] && len(T.words[lang][k], lang) <= 20, `${k} ${lang}`);
});
