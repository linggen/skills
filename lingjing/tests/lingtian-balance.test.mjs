// 灵田's numbers are the master's (build step 9, task pYp56K29Ir; Hanli 2026-11-10: 「所有和数值相关的都应该有公式推到」): balance.json
// `master.lingtian` (the knobs) → `lingtian` (tools/master.mjs lingtianOf), laid onto lingtian.json, items.json, fantong.json and gongke.json at load
// (scripts/content.mjs withBalance). No world file holds a number the master derives, and none is a placeholder any more.
// Hanli's own numbers stay as he gave them: cap_over 3, 1 体力 a move, fantong `zhuan` [1,1,2,3], `ages.cap_by_realm` [3,6].
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../scripts/content.mjs';
import { budgetOf, lingtianOf } from '../tools/master.mjs';

const content = loadContent();
const WORLD = fileURLToPath(new URL('../worlds/jiuding/', import.meta.url));
const file = name => JSON.parse(fs.readFileSync(WORLD + name, 'utf8'));
const B = content.balance, K = B.master.lingtian, D = B.lingtian, T = content.lingtian, Z = T.zheng;
const typical = B.model.players.typical.minutes;

test('no world file holds a number the master derives, and none is a placeholder', () => {
  const lt = file('lingtian.json');
  assert.equal(lt._placeholder, undefined);
  for (const k of ['speed', 'water', 'harvest', 'spring', 'mastery', 'seed', 'sell']) assert.equal(lt[k], undefined, `lingtian.json ${k}`);
  assert.equal(lt.bugs, undefined, 'bugs are derived whole (the round went 2026-12-15)');
  assert.ok(Number.isInteger(lt.land.more) && Number.isInteger(lt.first.patches), 'patches are counts (they have no 五行): each one\'s level and price are derived');
  assert.ok(lt.first.seeds.every(s => s.n === undefined), 'how many seeds he starts with is derived');
  for (const k of ['exp', 'need', 'tired_hours', 'cultivate', 'jingli', 'mood', 'pet', 'bond', 'body', 'treat']) assert.equal(lt.zheng[k], undefined, `zheng.${k}`);
  assert.equal(lt.zheng.seal, undefined, 'the 五行 seals are gone (design-lingchong § 1)');
  assert.equal(lt.zheng.card.per_ceng, undefined);
  assert.deepEqual(Object.keys(lt.night), ['zheng_acts']);
  assert.ok(file('items.json').items.filter(i => i.field).every(i => i.field.hours === undefined), 'a herb\'s hours come from its 层');
  assert.ok(Object.values(file('gongke.json').kinds).every(k => k.spring === undefined), 'a chore\'s 灵泉 is derived');
  const ft = file('fantong.json').field;
  assert.equal(ft._placeholder, undefined);
  for (const k of ['tier_by_ceng', 'lean', 'age_worth', 'pill_worth', 'fuel_stones']) assert.equal(ft[k], undefined, `fantong field ${k}`);
  for (const text of [JSON.stringify(lt), JSON.stringify(ft)]) assert.ok(!text.includes('placeholder') && !text.includes('示意'));
  // Hanli's own, as given
  assert.deepEqual([Z.cap_over, T.ages.cap_by_realm, content.fantong.field.zhuan], [3, [3, 6], [1, 1, 2, 3]]);
});

test('the derived block is what the knobs make (node tools/numbers.mjs --apply is a dry run with nothing to change)', () => {
  const read = name => file(name);
  const made = lingtianOf(K, B, { lingtian: read('lingtian.json'), fantong: read('fantong.json'), cards: read('cards.json').cards, items: read('items.json').items });
  assert.deepEqual(made, D);
});

test('growth hours: the first herb takes `grow.first`, each 层 `grow.growth` times the one before; a herb\'s hours are its 层\'s', () => {
  assert.equal(D.hours.length, 10);
  assert.equal(D.hours[0], K.grow.first);
  D.hours.forEach((h, k) => { assert.equal(h, Math.round(K.grow.first * K.grow.growth ** k)); if (k) assert.ok(h > D.hours[k - 1]); });
  for (const i of content.items.items.filter(i => i.field)) assert.equal(i.field.hours, D.hours[i.field.ceng - 1], i.id);
  assert.equal(T.water.hours, D.hours[0], 'a watered herb is wet for a first-herb\'s growth');
  assert.ok(K.visit.hours >= 1 && K.visit.hours < D.hours[0], 'the hourly player is back before the first herb is ripe');
});

test('patch prices: each opens at its 层, costs `first_days` of a typical day\'s play × `growth`^k, in 分钟 the way every price is', () => {
  const rows = T.land.more;
  assert.equal(rows.length, 6);
  rows.forEach((r, k) => {
    assert.equal(r.level, K.land.from_level + k);
    assert.equal(r.minutes, Math.round(K.land.first_days * K.land.growth ** k * typical));
    if (k) assert.ok(r.minutes > rows[k - 1].minutes && r.level === rows[k - 1].level + 1);
  });
  assert.equal(T.first.seeds[0].n, T.first.patches + rows.length, 'one seed for every patch the land can ever hold: seeds are not made, so a patch left empty is one unpaid for');
});

test('seed prices: minutes of income at the herb\'s own 层 by its grow time — `seed.minutes` for the first herb\'s hours, the same rate for every other — never a world file\'s', () => {
  assert.equal(T.seed.minutes_per_hour, Math.round(K.seed.minutes / D.hours[0] * 10000) / 10000);
  assert.equal(D.table.seed.minutes_per_hour, T.seed.minutes_per_hour);
});

test('the 灵泉 against chores: the body and rest chores together fill the day\'s waters; the phone-less day fills the pool less', () => {
  const kinds = Object.fromEntries(Object.entries(content.gongke.kinds).map(([id, k]) => [id, k.spring]));
  assert.ok(kinds.body > 0 && kinds.rest > 0);
  assert.equal(kinds.body + kinds.rest, T.spring.cap, 'both chores a day: a full pool');
  assert.equal(T.spring.start, T.spring.cap / 2);
  assert.equal(T.spring.other, K.spring.other);
  assert.equal(T.spring.cap, T.first.patches * Math.round(24 / (2 * D.hours[0])), 'the first patches, watered each time the twice-a-day player comes');
  assert.ok(T.spring.other < kinds.body, 'a chore from the book is worth less than the two that are his own body');
});

test('the 狰: only its root\'s herbs raise it — a fifth of the field\'s kinds — and 修行 gives the rest; its 层 climbs to the realm line (9) in about `line_days` for the hourly player', () => {
  assert.equal(Z.exp.age_mult, K.age.mult);
  assert.equal(Z.exp.favourite_mult, undefined, 'the favourite is a treat now: `treat.exp_share`, not a multiplier on the climb');
  const need = L => Array.from({ length: L - 1 }, (_, k) => Z.need.base + Z.need.per_layer * k).reduce((a, b) => a + b, 0);
  // Every 灵宠's climb (design-lingchong § 11: one table): the field holds as many kinds of each root, so the share is one for every root.
  const field = content.items.items.filter(i => i.field), shares = ['金', '木', '水', '火', '土'].map(r => field.filter(i => i.field.wx === r).length / field.length);
  assert.ok(shares.every(x => x === shares[0]), `every root holds as many of the field's kinds: ${shares}`);
  const share = shares[0];
  assert.ok(Math.abs(share - 0.2) < 0.01, `the root's share of the field's kinds: ${share}`);
  const cycles = 24 / (D.hours[0] + K.visit.hours), herbsDay = K.zheng.ref_patches * cycles * share;
  const herbDay = herbsDay * Z.exp.per_ceng * Z.exp.age_mult ** T.ages.cap_by_realm[0];
  // 修行: a full bar each time it wakes, the hourly player's sittings, less the 精力 a herb he feeds and his day's 训练 drills, at the top
  // 心情 his strokes keep
  const jingliDay = Math.ceil(K.pet.jingli.day_hours / Z.jingli.sleep_hours) * Z.jingli.max, trainDay = K.skill.train.per_day * Z.train.jingli;
  const cultDay = (jingliDay - herbsDay - trainDay) * Z.cultivate.per_jingli * (1 + Z.mood.bonus);
  const days = need(9) / (herbDay + cultDay);
  assert.ok(Math.abs(days - K.zheng.line_days) < 0.5, `${days.toFixed(2)} days against ${K.zheng.line_days}`);
  const fromHerbs = herbDay / (herbDay + cultDay);
  assert.ok(Math.abs(fromHerbs - K.zheng.herb_share) < 0.02 && fromHerbs < 0.5, `herbs give ${fromHerbs.toFixed(2)} of the climb; 修行 the most`);
  for (let L = 2; L <= 13; L++) assert.ok(need(L) > need(L - 1), `层 ${L}`);
});

test('the 狰 as a 灵宠: every number is the master\'s, and a sitting is the hourly player\'s visit', () => {
  const P = K.pet;
  assert.deepEqual(Z.jingli, { max: P.jingli.max, sleep_hours: P.jingli.sleep_hours });
  assert.deepEqual(Z.pet, { per_sitting: P.pet.per_sitting, sitting_hours: K.visit.hours });
  for (const [k, v] of Object.entries({ mood: P.mood, bond: P.bond, body: P.body, treat: P.treat })) {
    for (const [kk, n] of Object.entries(v).filter(([kk]) => !kk.startsWith('_'))) assert.equal(Z[k][kk], n, `${k}.${kk}`);
    assert.ok(v._why, `${k} says why`);
  }
  assert.ok(P.jingli._why && P.pet._why && K.zheng._why);
  assert.ok(Z.mood.calm > 0 && Z.mood.calm < Z.mood.max && Z.mood.drift > 0, 'it rests at calm, below the top, and drifts back');
  assert.ok(Z.treat.exp_share < 1, 'the treat gives a little 修为');
});

test('灵宠 P2: 训练 and the skills\' growth are the master\'s — even 熟练 steps that take one skill to the top in `top_days` of the hourly player\'s drills', () => {
  const S = K.skill;
  assert.ok(S._why, 'skill says why');
  assert.deepEqual(Z.skill, { levels: S.levels, per_level: S.per_level, per_realm: S.per_realm });
  assert.deepEqual([Z.train.jingli, Z.train.mood, Z.train.points], [S.train.jingli, S.train.mood, S.train.points]);
  assert.equal(Z.train.need.length, S.levels);
  assert.equal(Z.train.need[0], 0);
  const steps = Z.train.need.slice(1).map((n, k) => n - Z.train.need[k]);
  assert.ok(steps.every(d => d === steps[0] && d > 0), `even steps: ${steps}`);
  const days = Z.train.need.at(-1) / (S.train.points * S.train.per_day);
  assert.ok(Math.abs(days - S.train.top_days) < 0.5, `${days} days of drills to the top`);
  assert.ok(S.train.mood < 0 && Math.abs(S.train.mood) < K.pet.mood.pet, '心情 − a little: less than a stroke gives');
  assert.equal(Math.floor(S.per_level * (S.levels - 1)), 1, 'a full 熟练 is one more of its number');
});

test('the 狰 cards: cards.json holds the derived rows (the page reads it raw), each stage the median of its cost plus its premium, each evolving a step up', () => {
  const cards = new Map(content.cards.cards.map(c => [c.id, c]));
  const raw = new Map(file('cards.json').cards.map(c => [c.id, c]));
  for (const [id, r] of Object.entries(D.cards)) {
    const c = raw.get(id);
    assert.deepEqual([c.cost, c.atk, c.hp], [r.cost, r.atk, r.hp], `${id}: cards.json is out of step — run node tools/numbers.mjs --apply --write`);
    assert.deepEqual([cards.get(id).atk, cards.get(id).hp], [r.atk, r.hp]);
  }
  Z.stages.forEach((s, k) => {
    const r = D.cards[s.card];
    assert.equal(r.atk + r.hp, Math.round(budgetOf(content.cards.cards, K.card.cost[k]) * (1 + K.card.premium[k])), s.card);
    if (k) assert.ok(r.atk + r.hp > D.cards[Z.stages[k - 1].card].atk + D.cards[Z.stages[k - 1].card].hp, `${s.card} is a visible step up`);
  });
});

test('the field pot: derived worths lean to the rule — `pill_worth` ×`pill_step` a 转, a 年份 is worth what its 转 returns over the herbs', () => {
  const F = content.fantong.field;
  assert.deepEqual([F.pill_worth, F.age_worth, F.tier_by_ceng, F.fuel_stones, F.lean, F.cuisheng.w], [D.pot.pill_worth, D.pot.age_worth, D.pot.tier_by_ceng, D.pot.fuel_stones, D.pot.lean, D.pot.cuisheng.w]);
  assert.equal(F.pot_least, undefined, 'a pot takes exactly three herbs (三味入炉): no price floor for a pot of one or two');
  F.pill_worth.forEach((w, z) => assert.equal(w, K.pot.pill_base * K.pot.pill_step ** z));
  F.zhuan.forEach((z, a) => assert.ok(F.age_worth[a] * K.pot.herbs * K.pot.ret[z - 1] - F.pill_worth[z - 1] < 0.1, `年份 ${a}`));
  assert.ok(F.tier_by_ceng.every((t, k) => !k || t >= F.tier_by_ceng[k - 1]));
});
