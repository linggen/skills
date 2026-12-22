// 灵田's 狰 (build step 4; task KUcTr0UK2W; Hanli 2026-12-14: 「狰也要和玩家一致, 但不能超过玩家3级」, row B1r2ZtoLeI): a pet on
// the player's own ladder — 练气N层 — fed with the herbs of his harvest. Its 层 is decided in one place (rules/lingtian.mjs
// zhengAt): exp held, never lost; never above his 层 + 3; stopped at a realm's ninth 层 until a 妖丹 is fed; a lost fight
// tires it a day. It never starves, never wilts, never dies.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { loadContent, lint } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { nextRooms } from '../scripts/rules/mijing.mjs';
import { levelOf } from '../scripts/rules/playpay.mjs';
import { shelfOf } from '../scripts/rules/look.mjs';
import { allPlaces } from '../scripts/rules/world.mjs';
import { storySources, zhengAt, zhengNow, zhengTired } from '../scripts/rules/lingtian.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian, Z = T.zheng;
const START = new Date(2026, 9, 25, 9, 0);
const HOUR = 3_600_000;
const hours = n => new Date(START.getTime() + n * HOUR);
const ctx = (now = START) => ({ now, quests: [] });
const call = (s, args, now = START, c = content) => VERBS.lingtian(s, c, ctx(now), args);

function playedTo(scene, from = newState(content, 'zh', START)) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, from, scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const pastYaoyuan = playedTo('wm-chaifang');
const qi = content.ladder.tiers[0].id, foundation = content.ladder.tiers[1].id;
/* A save at a 层 of 练气 (level = step) with the 狰 holding `exp`, a basket and a bag. */
const at = (step, exp, over = {}) => ({
  ...pastYaoyuan, tier: qi, step, stamina: 50, stamina_at: START.toISOString(),
  lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, basket: {}, mastery: {}, sown: storySources(content).map(r => r.herb), zheng: { exp, yaodan: 0, tired_until: null } },
  ...over,
});
const zOf = (s, now = START) => zhengNow(content, s, now);
const must = (s, args, now = START) => {
  const out = call(s, args, now);
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  return out;
};
const refused = (s, args, now = START) => {
  const out = call(s, args, now);
  assert.equal(out.result.ok, false, JSON.stringify(out.result));
  assert.equal(out.state, null, 'a refusal writes nothing');
  return out.result;
};
const HUGE = 1e9;

test('the table: favourite and 妖丹 are items, stages ascend from layer 1, cap rule is +3, numbers derived', () => {
  assert.deepEqual(lint(content), []);
  const items = new Map(content.items.items.map(i => [i.id, i]));
  const likes = content.creatures.creatures.find(c => c.id === Z.beast).likes; // its treat: what tamed it (rules/lingtian.mjs tableFor)
  assert.ok(items.get(likes)?.field, 'the favourite is a field herb');
  assert.equal(likes, T.first.seeds[0].id, 'the 萝卜 that tamed it');
  assert.equal(Z.favourite, undefined, 'the treat is the beast row\'s `likes`, written once');
  for (const id of Z.gate.items) assert.ok(items.get(id), `${id} is an item`);
  assert.equal(Z.cap_over, 3, 'Hanli 2026-12-14: never more than three 层 above the player');
  assert.equal(Z.stages[0].from, 1);
  assert.ok(Z.stages.every((s, i) => i === 0 || s.from > Z.stages[i - 1].from), 'stages ascend');
  assert.deepEqual(Z.stages.map(s => s.id), ['you', 'cheng', 'lingshou', 'guang']);
  for (const v of [Z.exp.per_ceng, Z.exp.age_mult, Z.need.base, Z.need.per_layer, Z.cultivate.per_jingli, Z.jingli.max, Z.treat.exp_share, Z.tired_hours]) assert.ok(Number.isFinite(v) && v > 0, 'a derived number (master.lingtian)');
});

test('a new-hatched 狰: layer 1, 练气一层, cub, its 火 root, full 精力, calm; a save with no field gives it too; a read writes nothing', () => {
  const s = { ...pastYaoyuan };
  assert.equal(s.lingtian, undefined);
  const z = zOf(s);
  assert.deepEqual([z.L, z.layer, z.stage.id, z.stage.name, z.exp, z.tired, z.gate], [1, '练气一层', 'you', '幼崽', 0, false, null]);
  assert.equal(z.seals, undefined, 'no 五行 seals (design-lingchong § 1)');
  assert.deepEqual([z.root, z.asleep, z.energy, z.mood.n, z.body.n, z.bond, z.pet_left], [{ wx: '火', el: 'fire' }, false, { n: Z.jingli.max, max: Z.jingli.max }, Z.mood.calm, 0, 0, Z.pet.per_sitting]);
  const look = call(s, {});
  assert.equal(look.state, null);
  assert.equal(look.result.lingtian.zheng.L, 1, 'Look carries it');
  assert.equal(zhengNow(content, playedTo('wm-yaoyuan'), START), null, 'before the field opens there is none');
});

test('it never starves and nothing wilts: the clock changes nothing of it', () => {
  const s = at(3, 20);
  const a = zOf(s, START), b = zOf(s, hours(24 * 400));
  assert.deepEqual(b, a);
});

test('feed: a herb of its root gives exp by its 层 and 年份 and 体魄; the treat a little exp, 心情 and 亲近; one 精力 a herb, no 体力, out of the basket', () => {
  const lvl = id => content.items.items.find(i => i.id === id).field.ceng;
  const s = at(9, 0, { lingtian: { ...at(9, 0).lingtian, basket: { 'luobo:0': 3, 'yuanzhi:0': 2, 'yuanzhi:2': 1, 'aicao:0': 9 } } });
  const e = Z.exp;
  assert.equal(lvl('luobo'), 1);
  const lb = must(s, { action: 'feed', id: 'luobo' });
  assert.equal(lb.result.fed.exp, Math.max(1, Math.round(1 * e.per_ceng * Z.treat.exp_share)), 'the treat: a little');
  assert.equal(lb.result.fed.treat, true);
  assert.equal(lb.state.stamina, s.stamina, 'no 体力');
  assert.equal(lb.state.lingtian.basket['luobo:0'], 2);
  assert.equal(lb.state.lingtian.zheng.exp, lb.result.fed.exp);
  assert.deepEqual([lb.result.lingtian.zheng.mood.n, lb.result.lingtian.zheng.bond, lb.result.lingtian.zheng.body.n], [Z.mood.calm + Math.round(Z.treat.mood * Z.nature.lift), Z.treat.bond, 0], 'the treat: 心情 (lifted: the 狰 is 贪吃, tests/lingtian-nature.test.mjs) and 亲近');
  assert.equal(lb.result.lingtian.zheng.energy.n, Z.jingli.max - 1, 'one 精力');
  const yz = must(s, { action: 'feed', id: 'yuanzhi' });
  assert.equal(yz.result.fed.exp, lvl('yuanzhi') * e.per_ceng, 'a herb of its root: its 层');
  assert.deepEqual([yz.result.lingtian.zheng.body.n, yz.result.lingtian.zheng.mood.n], [Z.body.feed, Z.mood.calm], 'a root herb: 体魄, not 心情');
  const old = must(s, { action: 'feed', id: 'yuanzhi', age: 2 });
  assert.equal(old.result.fed.exp, Math.round(lvl('yuanzhi') * e.per_ceng * e.age_mult ** 2), 'each 年份 step is worth more (whole exp)');
  assert.ok(old.result.fed.exp > yz.result.fed.exp);
  const two = must(s, { action: 'feed', id: 'luobo', n: 'all' });
  assert.equal(two.result.fed.n, 3);
  assert.equal(two.state.lingtian.basket['luobo:0'], undefined);
  assert.equal(two.result.fed.exp, 3 * lb.result.fed.exp);
  assert.equal(s.lingtian.basket['luobo:0'], 3, 'the move works on a copy');
  // `all` is cut to its 精力: a herb a point; the last point lays it down
  const many = must(s, { action: 'feed', id: 'aicao', n: 'all' });
  assert.equal(many.result.fed.n, Z.jingli.max);
  assert.equal(many.state.lingtian.basket['aicao:0'], 9 - Z.jingli.max);
  assert.equal(many.result.slept, true);
  assert.equal(many.result.lingtian.zheng.asleep, true);
  // the basket shows what a herb is worth, and whether it is of its root
  const basket = call(s, {}).result.lingtian.basket;
  assert.equal(basket.find(b => b.id === 'luobo').exp, lb.result.fed.exp);
  assert.deepEqual(basket.map(b => [b.id, Boolean(b.own)]).sort(), [['aicao', true], ['luobo', false], ['yuanzhi', true], ['yuanzhi', true]]);
  // not in the basket → refused, nothing written; a seed is not food
  assert.equal(refused(s, { action: 'feed', id: 'jiucai' }).refused, 'none');
  assert.equal(refused({ ...s, lingtian: { ...s.lingtian, seeds: { 'luobo:0': 3 }, basket: {} } }, { action: 'feed', id: 'luobo' }).refused, 'none');
});

test('layers by exp: each layer asks need.base + need.per_layer × (L − 1); the level-up says so; a feed writes no 五行 tally', () => {
  const need = L => Z.need.base + Z.need.per_layer * (L - 1);
  const one = need(1), two = one + need(2);
  assert.equal(zOf(at(9, one - 1)).L, 1);
  assert.equal(zOf(at(9, one)).L, 2);
  assert.equal(zOf(at(9, two - 1)).L, 2);
  assert.equal(zOf(at(9, two)).L, 3);
  assert.deepEqual(zOf(at(9, one - 1)).next, { exp: 1, into: one - 1, size: one, ready: false, blocked: null });
  // the bar is its 修为 inside the 层 over what that 层 asks — never all it ever ate over what is left (Hanli 2026-12-21: 「经验19/7」)
  assert.deepEqual(zOf(at(9, one + 5)).next, { exp: need(2) - 5, into: 5, size: need(2), ready: false, blocked: null });
  for (const e of [0, 7, one - 1, one, two - 1, two + 3]) {
    const { next } = zOf(at(9, e));
    assert.ok(next.into >= 0 && next.into <= next.size && next.into + next.exp === next.size, `exp ${e}: ${JSON.stringify(next)}`);
  }
  // a feed that crosses a layer says the new 层, one that doesn't says what it ate
  const s = at(9, one - 1, { lingtian: { ...at(9, 0).lingtian, zheng: { exp: one - 1, yaodan: 0, tired_until: null }, basket: { 'luobo:0': 2 } } });
  const up = must(s, { action: 'feed', id: 'luobo' });
  assert.equal(up.result.say, '狰长到练气二层了。');
  assert.deepEqual([up.result.fed.from, up.result.fed.to, up.result.lingtian.zheng.L], [1, 2, 2]);
  assert.equal(up.state.lingtian.zheng.wx, undefined, 'the 五行 seals are gone: no tally written');
  // a save that still carries the old tallies keeps none of them once the 狰 is written
  const old = { ...s, lingtian: { ...s.lingtian, zheng: { ...s.lingtian.zheng, wx: { 金: 100 } } } };
  assert.equal(must(old, { action: 'feed', id: 'luobo' }).state.lingtian.zheng.wx, undefined);
});

test('the cap: never above his 层 + 3, however much it has eaten; the exp is held and the 层 rises as he does', () => {
  for (let level = 0; level <= 6; level += 1) {
    const s = at(level, HUGE);
    assert.equal(levelOf(content, s.tier, s.step).level, level);
    const z = zOf(s);
    assert.equal(z.L, Math.max(1, level + 3), `at 层 ${level}`);
    assert.equal(z.cap.L, Math.max(1, level + 3));
    assert.equal(z.next.blocked, 'cap');
  }
  // held, not lost: the same exp, a layer higher for him, a layer higher for it — without another feed
  const held = at(3, HUGE);
  assert.equal(zOf(held).L, 6);
  assert.equal(zOf({ ...held, step: 4 }).L, 7);
  // feeding at the cap still works: the exp goes in, and the say tells it is kept
  const full = at(3, HUGE, { lingtian: { ...held.lingtian, basket: { 'luobo:0': 1 } } });
  const out = must(full, { action: 'feed', id: 'luobo' });
  assert.equal(out.result.say, T.words.zh.fed_cap.replace('{beast}', '狰'));
  assert.equal(out.result.lingtian.zheng.L, 6);
  assert.equal(out.state.lingtian.zheng.exp, HUGE + out.result.fed.exp, 'nothing lost');
  // it follows his own ladder: the realm too (筑基 is level 10)
  const f = { ...at(0, HUGE), tier: foundation, step: 0 };
  assert.equal(levelOf(content, f.tier, f.step).level, 10);
});

test('the 妖丹 gate: it stops at 练气九层 however high he stands and however much it ate, until a 妖丹 is fed — then the next realm opens', () => {
  const s = { ...at(0, HUGE), tier: foundation, step: 0 }; // level 10: the cap is 13
  const z = zOf(s);
  assert.equal(z.L, 9, 'held at the line');
  assert.equal(z.next.blocked, 'gate');
  assert.equal(z.layer, '练气九层');
  assert.deepEqual(z.gate, { item: 'yaodan-1', name: content.items.items.find(i => i.id === 'yaodan-1').name.zh });
  // without one in the bag: refused, nothing written, says which
  const none = refused(s, { action: 'feed', yaodan: true });
  assert.equal(none.refused, 'no-yaodan');
  assert.match(none.say, /一阶妖丹/);
  assert.equal(none.item, 'yaodan-1');
  // with one: it is spent, the line opens, the 狰 goes up to the cap
  const have = { ...s, bag: { ...s.bag, 'yaodan-1': 2 } };
  const out = must(have, { action: 'feed', yaodan: true });
  assert.equal(out.state.bag['yaodan-1'], 1, 'one is spent');
  assert.equal(out.state.lingtian.zheng.yaodan, 1);
  assert.equal(out.state.stamina, s.stamina, 'no 体力');
  assert.equal(out.result.lingtian.zheng.L, 13);
  assert.equal(out.result.lingtian.zheng.stage.id, 'guang');
  assert.equal(zhengNow(content, out.state, START).gate, null, 'the line is open: it asks for no second');
  assert.equal(refused(out.state, { action: 'feed', yaodan: true }).refused, 'no-line', 'a second is not taken where there is no line');
  assert.equal(have.bag['yaodan-1'], 2, 'the move works on a copy');
  // the next realm's line waits at 层 18, and asks the next 妖丹
  const second = { ...out.state, tier: 'core', step: 0, lingtian: { ...out.state.lingtian, zheng: { ...out.state.lingtian.zheng, exp: HUGE } } };
  const z2 = zOf(second);
  assert.equal(z2.L, 18);
  assert.equal(z2.gate.item, 'yaodan-2');
});

test('the 妖丹 is asked only at the line: below it, or with the 狰 held down by his own 层, a 妖丹 is refused and kept', () => {
  const low = { ...at(9, 0), bag: { 'yaodan-1': 1 } };
  const r = refused(low, { action: 'feed', yaodan: true });
  assert.equal(r.refused, 'no-line');
  assert.ok(r.say);
  // 练气九层 for him and a full belly: the cap (12) is above the line (9): at the line, the 妖丹 is asked for
  assert.equal(zOf(at(9, HUGE)).L, 9);
  assert.equal(zOf(at(9, HUGE)).next.blocked, 'gate');
  // exp lower than the line: still below it, no 妖丹 taken even in the bag
  assert.equal(refused({ ...at(9, 50), bag: { 'yaodan-1': 1 } }, { action: 'feed', yaodan: true }).refused, 'no-line');
});

test('a 妖丹 is won in a fight, never bought: no shop, shelf or visiting trader sells it, and the catalog lists no province for it', () => {
  const item = content.items.items.find(i => i.id === 'yaodan-1');
  assert.deepEqual(item.sold, []);
  const drops = JSON.stringify(content.rewards);
  assert.ok(drops.includes('"yaodan-1"'), 'a fight\'s table gives it (秘境)');
  for (const place of allPlaces(content)) {
    const shop = place.has?.shop && typeof place.has.shop === 'object' ? place.has.shop : null;
    const goods = [...(shop?.goods ?? []), ...(place.has?.visitor?.goods ?? []), ...(place.has?.visitor?.odd ?? [])];
    assert.ok(!goods.includes('yaodan-1'), `${place.id} does not sell it`);
    assert.ok(!shelfOf(content, place, null, START).some(i => i.id === 'yaodan-1'), `${place.id}'s shelf`);
  }
});

test('stages follow the 层: cub, grown at 4, spirit beast at 10 (past the first line), horn alight at 13', () => {
  const stage = (step, exp, tier = qi) => zOf({ ...at(0, exp), tier, step }).stage.id;
  assert.equal(stage(0, 0), 'you');
  assert.equal(stage(0, HUGE), 'you', 'layer 3: his 层 0 + 3');
  assert.equal(stage(1, HUGE), 'cheng', 'layer 4: grown from 4');
  assert.equal(stage(9, HUGE), 'cheng', 'held at the line: 9');
  const past = { ...at(0, HUGE), tier: foundation, step: 0 };
  const open = (n, level) => zOf({ ...past, tier: level >= 10 ? foundation : qi, step: level >= 10 ? level - 10 : level, lingtian: { ...past.lingtian, zheng: { ...past.lingtian.zheng, yaodan: n } } });
  assert.equal(open(1, 10).L, 13);
  assert.equal(open(1, 10).stage.id, 'guang');
  const z10 = zhengAt(content, { ...past }, { ...past.lingtian, zheng: { exp: HUGE, yaodan: 1, tired_until: null } }, START);
  assert.equal(z10.L, 13);
  const lvl10 = zhengAt(content, { ...past, tier: qi, step: 7 }, { ...past.lingtian, zheng: { exp: HUGE, yaodan: 1, tired_until: null } }, START);
  assert.equal(lvl10.L, 10, 'level 7 + 3');
  assert.equal(lvl10.stage.id, 'lingshou');
});

const DEALT = { you: { pet: { id: 'zheng' } } }; // a fight's frozen setup that dealt the 狰 in (rules/cards.mjs fightSetup `you.pet`)

test('tired: a lost fight tires it for `tired_hours` — fights only; feeding works, its 层 and exp stand, it is never hurt', () => {
  const s = at(3, 100, { lingtian: { ...at(3, 100).lingtian, basket: { 'luobo:0': 2 } } });
  const before = zOf(s);
  const lost = structuredClone(s);
  zhengTired(content, lost, START, DEALT);
  assert.equal(s.lingtian.zheng.tired_until, null, 'the caller\'s save is the one written');
  assert.equal(lost.lingtian.zheng.tired_until, hours(Z.tired_hours).toISOString());
  assert.equal(Z.tired_hours, 24);
  assert.equal(zOf(lost, hours(1)).tired, true);
  assert.equal(zOf(lost, hours(23)).tired, true);
  assert.equal(zOf(lost, hours(24)).tired, false, 'a day, then it is rested');
  assert.equal(zOf(lost, hours(1)).tired_until, hours(24).toISOString());
  const t = zOf(lost, hours(1));
  assert.deepEqual([t.L, t.exp], [before.L, before.exp], 'never hurt');
  // feeding still works while tired
  const fed = must(lost, { action: 'feed', id: 'luobo' }, hours(2));
  assert.equal(fed.result.lingtian.zheng.tired, true);
  assert.ok(fed.state.lingtian.zheng.exp > before.exp);
  // a second loss never shortens it; a later one moves it on
  const again = structuredClone(lost);
  zhengTired(content, again, hours(10), DEALT);
  assert.equal(again.lingtian.zheng.tired_until, hours(34).toISOString());
  const earlier = structuredClone(again);
  zhengTired(content, earlier, hours(5), DEALT);
  assert.equal(earlier.lingtian.zheng.tired_until, hours(34).toISOString());
  // a fight it sat out cannot tire it (step 8: the setup carries `you.pet` only when the 狰 was dealt in)
  const sat = structuredClone(s);
  zhengTired(content, sat, START, { you: {} });
  assert.deepEqual(sat, s, 'a fight without the 狰 writes nothing');
  // nothing before the field opens
  const early = playedTo('wm-yaoyuan');
  zhengTired(content, early, START, DEALT);
  assert.equal(early.lingtian, undefined);
  // a save with no field yet gets one with its starting seeds when the first loss writes it
  const fresh = { ...pastYaoyuan };
  zhengTired(content, fresh, START, DEALT);
  assert.equal(fresh.lingtian.zheng.tired_until, hours(24).toISOString());
  assert.deepEqual(fresh.lingtian.seeds, { 'luobo:0': T.first.seeds[0].n, 'shanyao:0': 1, 'songzhen:0': 1 }, 'his starting seeds, and the two the story had already given');
});

test('a 秘境 fight lost through the rules\' door tires it, and opening its door tires nothing', () => {
  const world = content, now = new Date(2026, 9, 28, 10), c = { ...world, balance: { ...world.balance, mijing: { ...world.balance.mijing, door: 0, key_on: true } } };
  const duel = (s, args) => VERBS.duel(s, c, { now, quests: [] }, args);
  process.env.LINGJING_STAMINA_LIMIT = '0';
  let base;
  try { base = playTo(c, newState(c, 'zh', now), 'wm-yaban', { now }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  assert.ok(base.done_scenes.includes('wm-yaoyuan'));
  const entered = () => {
    let s = structuredClone(base); s.place = 'shimen'; s.bag[c.mijing.key] = 3;
    s = VERBS.mijing(s, c, { now, quests: [] }, { action: 'enter', tier: 1, seed: 'tired' }).state;
    s.mijing.run.hp = 2;
    const id = nextRooms(s.mijing.run)[0];
    s.mijing.run.map.layers[0].find(x => x.id === id).kind = 'boss';
    const go = VERBS.mijing(s, c, { now, quests: [] }, { action: 'go', room: id });
    assert.ok(go.result.ok);
    return { s: go.state, id: `mijing:${id}` };
  };
  delete base.lingtian; // the bot that played the story to here may have lost a fight on the way
  const { s, id } = entered();
  assert.equal(s.lingtian, undefined);
  const door = duel(s, { id });
  assert.ok(door.result.ok);
  assert.equal(door.state.lingtian, undefined, 'opening the door tires nothing');
  const lost = duel(door.state, { id, picks: Array(80).fill('end').join(',') });
  assert.equal(lost.result.outcome, 'lost');
  assert.equal(lost.state.lingtian.zheng.tired_until, new Date(now.getTime() + Z.tired_hours * HOUR).toISOString());
});

test('every place that settles a lost card fight tires the 狰: a file calling recordDuelOutcome also calls zhengTired', () => {
  const dir = path.join(ROOT, 'scripts');
  const files = fs.readdirSync(dir, { recursive: true }).filter(f => /\.m?js$/.test(f));
  const callers = files.filter(f => /\brecordDuelOutcome\(/.test(fs.readFileSync(path.join(dir, f), 'utf8').replace(/export function recordDuelOutcome\(/, '')));
  assert.deepEqual(callers.map(f => path.basename(f)).sort(), ['mijing.mjs', 'tasks.mjs']);
  for (const f of callers) assert.match(fs.readFileSync(path.join(dir, f), 'utf8'), /zhengTired\(/, `${f} settles a loss`);
});

test('the 狰\'s refusals and says are in both languages, ≤ 20 words, and write nothing', () => {
  const s = at(9, HUGE, { bag: { ...pastYaoyuan.bag }, lingtian: { ...at(9, HUGE).lingtian, basket: { 'luobo:0': 1 } } });
  const cases = [
    [{ action: 'feed', id: 'jiucai' }, 'none', s],
    [{ action: 'feed', yaodan: true }, 'no-yaodan', { ...s, bag: {} }],
    [{ action: 'feed', yaodan: true }, 'no-line', at(2, 0)],
  ];
  for (const lang of ['zh', 'en']) {
    for (const [args, why, save] of cases) {
      const r = refused({ ...save, lang }, args);
      assert.equal(r.refused, why);
      const words = lang === 'en' ? r.say.split(/\s+/).length : [...r.say].length;
      assert.ok(r.say && words <= 20, `${lang} ${why}: ${r.say}`);
    }
    // the says of a feed (cap, gate, level-up, plain) and of the line crossed
    const says = [];
    const base = { ...s, lang };
    says.push(must(base, { action: 'feed', id: 'luobo' }).result.say); // at the gate
    says.push(must({ ...at(5, HUGE, { lang }), lingtian: { ...at(5, 0).lingtian, zheng: { exp: HUGE, yaodan: 0, tired_until: null }, basket: { 'luobo:0': 1 } } }, { action: 'feed', id: 'luobo' }).result.say); // at the cap
    says.push(must({ ...at(9, 0, { lang }), lingtian: { ...at(9, 0).lingtian, basket: { 'luobo:0': 1 } } }, { action: 'feed', id: 'luobo' }).result.say); // plain
    says.push(must({ ...at(9, Z.need.base - 1, { lang }), lingtian: { ...at(9, 0).lingtian, zheng: { exp: Z.need.base - 1, yaodan: 0, tired_until: null }, basket: { 'luobo:0': 1 } } }, { action: 'feed', id: 'luobo' }).result.say); // level-up
    says.push(must({ ...s, lang, tier: foundation, step: 0, bag: { 'yaodan-1': 1 } }, { action: 'feed', yaodan: true }).result.say);
    assert.equal(new Set(says).size, says.length, 'each case says its own');
    for (const say of says) {
      const words = lang === 'en' ? say.split(/\s+/).length : [...say].length;
      assert.ok(say && words <= 20, `${lang}: ${say}`);
    }
  }
});

test('the move is the field\'s one door: feeding writes through lingtian.mjs only, and the record keeps the herbs it did not touch', () => {
  const s = at(9, 0, { lingtian: { ...at(9, 0).lingtian, seeds: { 'luobo:0': 2 }, basket: { 'luobo:0': 2, 'huangjing:0': 1 }, mastery: { luobo: 1 } } });
  const out = must(s, { action: 'feed', id: 'luobo' }).state;
  assert.deepEqual(out.lingtian.seeds, { 'luobo:0': 2 });
  assert.deepEqual(out.lingtian.mastery, { luobo: 1 });
  assert.deepEqual(out.lingtian.patches, s.lingtian.patches);
  assert.deepEqual(out.lingtian.basket, { 'luobo:0': 1, 'huangjing:0': 1 });
});

test('a scene fight lost through the rules\' door (tasks.mjs) tires it too; the same fight\'s open door does not', () => {
  const c = { ...content, chapters: { ...content.chapters, '00-prologue': { ...content.chapters['00-prologue'], scenes: { ...content.chapters['00-prologue'].scenes,
    '00-fuzhu': JSON.parse(fs.readFileSync(new URL('./fixtures/scene-fuzhu.json', import.meta.url), 'utf8')) } } } };
  const s = { ...structuredClone(pastYaoyuan), scene: '00-fuzhu', place: 'sibei', chapter: '00-prologue' };
  delete s.lingtian;
  const door = VERBS.duel(s, c, ctx(), { id: 'subdue-fuzhu' });
  assert.equal(door.result.ok, true, JSON.stringify(door.result));
  assert.equal(door.state.lingtian, undefined, 'opening the door tires nothing');
  const lost = VERBS.duel(door.state, c, ctx(), { id: 'subdue-fuzhu', picks: Array(80).fill('end').join(',') });
  assert.equal(lost.result.outcome, 'lost', JSON.stringify(lost.result).slice(0, 300));
  assert.equal(lost.state.lingtian.zheng.tired_until, hours(Z.tired_hours).toISOString());
});

test('the realm line is crossed from the command line too: `--yaodan=true` (parseArgs takes no bare flag) reaches the line, not the basket', () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lingtian-yaodan-'));
  try {
    fs.writeFileSync(path.join(data, 'state.json'), JSON.stringify({ ...pastYaoyuan, stamina: 50, stamina_at: START.toISOString() }));
    const cli = (...args) => spawnSync(process.execPath, ['scripts/rules.mjs', ...args], { cwd: ROOT, encoding: 'utf8',
      env: { ...process.env, LINGJING_STAMINA_LIMIT: '1', LINGJING_DATA: data, LINGJING_QUESTS: path.join(data, 'none'), LINGJING_NOW: START.toISOString() } });
    const out = cli('lingtian', '--action=feed', '--yaodan=true');
    assert.equal(out.status, 0, out.stderr);
    assert.equal(JSON.parse(out.stdout).refused, 'no-line', out.stdout);
    const herb = cli('lingtian', '--action=feed', '--id=luobo');
    assert.equal(JSON.parse(herb.stdout).refused, 'none', 'a herb that is not in the basket');
  } finally { fs.rmSync(data, { recursive: true, force: true }); }
});

test('the shelf lock is not vacuous: there are places, shops do list goods, and a sold item shows on a shelf', () => {
  const places = allPlaces(content);
  assert.ok(places.length > 20);
  assert.ok(places.some(p => (p.has?.shop?.goods ?? []).length > 0), 'some shop lists goods');
  assert.ok(places.some(p => shelfOf(content, p, null, START).length > 0), 'some shelf is not empty');
});

test('the 狰 rests far more than it moves: a long sit and a long sleep, the chase every other outing (Hanli 2026-12-16)', () => {
  const src = fs.readFileSync(new URL('../scripts/lingtian-zheng.js', import.meta.url), 'utf8');
  const m = src.match(/const REST = \{ sit: (\d+), sleep: (\d+) \}/);
  assert.ok(m && Number(m[1]) >= 20000 && Number(m[2]) >= 30000, 'rests of at least 20 s and 30 s');
  assert.match(src, /if \(round % 2 === 1\) \{ await chase\(gen\)/);
});

// 灵宠 P1b (task YWug5z392a): asleep is the rules' fact, handed in on every read (`rest`); while it holds it lies in the sleep pose and
// nothing walks it off — its day, a tap, 银月's word. A verb's motion plays once and settles into it; awake gets it up. No timer.
test('the sprite: asleep holds the sleep pose through its day, a stroke and her word; awake lets it up; 修行 sits by the spring and lies down', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  globalThis.Image ??= class {};
  const { createZheng } = await import('../scripts/lingtian-zheng.js');
  const pass = async (ms) => { t.mock.timers.tick(ms); for (let k = 0; k < 6; k += 1) await Promise.resolve(); };
  const node = () => ({ className: '', innerHTML: '', style: { setProperty() {} }, querySelector: () => node(), appendChild() {}, remove() {}, parentNode: null });
  for (const still of [true, false]) {
    const z = createZheng({ src: (n) => n, flySrc: '', ripe: () => null, still, doc: { createElement: node } });
    z.start(0);
    z.rest(true);
    assert.equal(z.pose(), 'sleep', 'the read says asleep: it lies down');
    z.bristle(1000); z.rub(); z.start(0); await pass(60_000);
    assert.equal(z.pose(), 'sleep', 'her word, a stroke, its day: it sleeps on');
    z.rest(false); await pass(10);
    assert.notEqual(z.pose(), 'sleep', 'the read says awake: it is up');
    z.cultivate(); await pass(2100);
    assert.equal(z.pose(), 'cultivate', '修行: it sits by the spring');
    z.rest(false); // a read before the move was written does not cut the sitting short
    assert.equal(z.pose(), 'cultivate');
    await pass(6100);
    assert.equal(z.pose(), 'sleep', 'then it lies down');
    z.rest(true); await pass(60_000);
    assert.equal(z.pose(), 'sleep');
    z.rest(false); await pass(10);
    z.sleep(); z.rest(false); await pass(10); // 睡觉 taken; the repaint before the read still says awake
    assert.equal(z.pose(), 'sleep', 'a lie-down the rules took is not undone by the read from before it');
    z.rest(true); z.rest(false); await pass(10);
    assert.notEqual(z.pose(), 'sleep', 'once a read said asleep, a later awake gets it up');
    z.stop();
  }
});
