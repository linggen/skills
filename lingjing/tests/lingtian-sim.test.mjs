// 灵田's numbers, played for 30 days (build step 9, task pYp56K29Ir): two players work the field through the real verb — one who comes about every
// hour of his waking day, one who comes twice a day — and a third who is the second without the phone. The walk is tests/lingtian-sim.mjs; what
// it must show is here. The pace (his 层 and the 灵石 his play earns by day) is tools/balance.mjs `play` for the typical player, from the day the
// field opens — never made up here.
//
// Seeds (build step 9b): the player buys one more kind for every three patches, so the field grows more than the 萝卜.
//
// Where a rule cannot hold it is said in the test that would have asserted it: a 萝卜 sells for the price floor (1 灵石), so the sales a full
// field makes are its herbs, not their worth; the twice-a-day player's visit is a field's work done at once (about 12 体力), not about 5.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { PROFILES, paceOf, simulate } from './lingtian-sim.mjs';

const content = loadContent();
const B = content.balance, K = B.master.lingtian, T = content.lingtian;
const pace = paceOf(content);
const sum = (a, f = x => x) => a.reduce((n, x) => n + f(x), 0);
const income = sum(pace.income.slice(0, 30));
const run = (name, P = PROFILES[name]) => simulate(content, P, { pace });
const hourly = run('hourly'), twice = run('twice'), mac = run('mac');
const noPhone = run('hourly', { ...PROFILES.hourly, app: false, other: 1 });
const cost = (r, f = () => true) => { const rows = r.rows.filter(f); return sum(rows, x => x.stamina) / Math.max(1, sum(rows, x => x.work)); };
const dayOf = (r, f) => r.rows.findIndex(f);

test('the pace is the typical player\'s: the field opens in the second week, his 层 climbs, 灵石 come in every day', () => {
  assert.ok(pace.open >= 7 && pace.open <= 20 && pace.days >= 30, `opens day ${pace.open}, ${pace.days} days left`);
  assert.ok(pace.level[29] > pace.level[0] && income > 600, `层 ${pace.level[0]}→${pace.level[29]}, ${Math.round(income)} 灵石 in 30 days`);
});

test('growth hours: a first herb is ripe the same day for the hourly player, the 年份 steps come days apart, and the twice-a-day player gets there later', () => {
  const h = hourly.log.firstAge, t = twice.log.firstAge;
  const first = content.balance.lingtian.hours[0] / 24;
  assert.ok(h['luobo:0'] <= first && h['luobo:0'] >= first / (1 + T.water.boost + T.speed.base + 2 * T.speed.neighbour), `the first harvest, day ${h['luobo:0']}: a first herb's ${first * 24} hours, a little less with water and feeders`);
  for (const a of [1, 2, 3]) assert.ok(h[`luobo:${a}`] > h[`luobo:${a - 1}`], `an older 年份 comes later: ${a}`);
  assert.ok(h['luobo:3'] >= 2 && h['luobo:3'] <= 8, `the hourly player's 百年: day ${h['luobo:3'].toFixed(1)}`);
  assert.ok(t['luobo:3'] > h['luobo:3'] && t['luobo:3'] <= 16, `the twice-a-day player's 百年: day ${t['luobo:3']?.toFixed(1)} (reachable, and after the hourly player's)`);
  assert.ok(t['luobo:3'] >= 2, 'the 三转 pot is not a first-week thing');
});

test('the 狰: it follows his 层 (never three above it, never past the realm\'s line without a 妖丹), and the 层 line takes about `line_days` of an attentive hand — its root\'s herbs and 修行', () => {
  for (const r of [hourly, twice]) {
    assert.ok(r.log.fed > 0 && r.log.cultivations > 0, 'it ate its root\'s herbs and it practised');
    assert.ok(r.log.cult > r.log.herbExp, `修行 gives the most: ${r.log.cult} against ${r.log.herbExp} from herbs`);
  }
  assert.ok(hourly.log.cult > twice.log.cult, 'the hourly hand\'s 狰 practises more');
  for (const r of [hourly, twice, mac]) {
    r.rows.forEach((x, d) => assert.ok(x.zheng <= Math.min(x.level + T.zheng.cap_over, 9), `day ${d}: 层 ${x.zheng} at his 层 ${x.level}`));
    r.rows.forEach((x, d) => assert.ok(!d || x.exp >= r.rows[d - 1].exp, 'exp never falls'));
  }
  const at9 = r => dayOf(r, x => x.zheng >= 9);
  assert.ok(at9(hourly) >= K.zheng.line_days && at9(hourly) <= 24, `hourly: 层 9 on day ${at9(hourly)}`);
  assert.ok(at9(twice) > at9(hourly) && at9(twice) < 30, `twice a day: 层 9 on day ${at9(twice)}, after the hourly player`);
  assert.equal(hourly.rows.at(-1).zheng, 9, 'it stops at the realm\'s line: no 妖丹, no more 层');
  assert.ok(hourly.rows.at(-1).exp <= hourly.rows.find(x => x.zheng >= 9).exp + 600, 'it eats no more once it cannot grow (the herbs are sold)');
});

test('灵宠 P2 训练: the hourly hand drills its carried skills `train.per_day` times a day while it climbs, the 层 line still lands in about `line_days`, and a skill drilled every day reaches its top in about `top_days`', () => {
  const S = content.balance.master.lingtian.skill;
  assert.ok(hourly.log.trained > 0 && twice.log.trained > 0, 'both hands drilled');
  hourly.rows.forEach((x, d) => assert.ok(x.trained <= S.train.per_day, `day ${d}: ${x.trained} drills`));
  // its two carried skills share the drills: each reaches 5 in about twice `top_days`
  const top = dayOf(hourly, x => Object.values(x.skills ?? {}).filter(lv => lv >= S.levels).length >= 2);
  assert.ok(top > 0 && Math.abs(top - 2 * S.train.top_days) <= 4, `both carried skills at their top on day ${top}`);
  assert.ok(Object.keys(hourly.rows.find(x => x.zheng >= 4).skills).includes('jishi'), 'at 层 4 it has learned 击石之音');
});

test('patch prices against 灵石 income: every patch is bought within a few days\' play of the day it opens, all six in a month, the lot a fraction of the month\'s income', () => {
  for (const r of [hourly, twice, mac]) {
    assert.equal(r.log.patchAt.length, T.land.more.length, 'every patch he can reach is opened inside the month');
    for (const p of r.log.patchAt) {
      const days = p.price / Math.max(1, pace.income[p.day]), want = T.land.more.find(x => x.level === p.level);
      assert.ok(want && p.level >= K.land.from_level, `patch at 层 ${p.level}`);
      assert.ok(days >= 0.1 && days <= 4, `day ${p.day}: ${p.price} 灵石 is ${days.toFixed(1)} days of that day's play`);
    }
    assert.ok(sum(r.log.patchAt, p => p.price) <= 0.4 * income, `${sum(r.log.patchAt, p => p.price)} of ${Math.round(income)} 灵石`);
    assert.ok(r.log.patchAt.every((p, i) => !i || p.price > r.log.patchAt[i - 1].price), 'each costs more than the last');
  }
});

const weekIncome = d => { const w = pace.income.slice(d, d + 7); return w.reduce((a, b) => a + b, 0) / Math.max(1, w.length); };
test('seeds against 灵石 income: the field grows more than the 萝卜 — new kinds bought at 当年 at the 层 their herb asks, each a fraction of a day\'s play, the lot a few percent of the month\'s income', () => {
  for (const [name, r] of [['hourly', hourly], ['twice', twice], ['mac', mac]]) {
    const kinds = Object.keys(r.log.kinds);
    assert.ok(kinds.length >= 3 && kinds.includes('luobo'), `${name}: grew ${kinds.join(' ')}`);
    // (one kind of the three comes free from the story — 山药, his mother's kitchen — so the player buys at least one)
    assert.ok(r.log.bought >= 1 && r.log.bought === r.log.seedAt.length, `${name}: bought ${r.log.bought}`);
    for (const x of r.log.seedAt) {
      assert.ok(x.ceng <= x.level, `${name} day ${x.day}: ${x.id} at 层 ${x.ceng}, he stood at ${x.level}`);
      // against that week's mean play, not that one day's: since the east wall went (D-7, 2026-12-19) a single day can earn 0
      const days = x.price / Math.max(1, weekIncome(x.day));
      assert.ok(days > 0 && days <= 1, `${name} day ${x.day}: ${x.id} ${x.price} 灵石 is ${days.toFixed(2)} days of that week's play`);
    }
    assert.ok(r.log.spent > 0 && r.log.spent <= 0.1 * income, `${name}: seeds ${r.log.spent} of ${Math.round(income)} 灵石`);
    assert.ok(r.log.spent + sum(r.log.patchAt, p => p.price) <= 0.45 * income, `${name}: land and seeds together stay under half of a month's play`);
  }
  assert.ok(Object.keys(hourly.log.kinds).filter(k => k !== 'luobo' && k !== 'zisu').length >= 1, 'a kind above the first 层 is harvested within the month');
});

// Since the 灵根 (design-lingchong § 1, 2026-12-16) the 狰 grows on its root's herbs alone — a fifth of the kinds — so most of a harvest is sold:
// the field now pays about what its sale was derived at (balance.json master.lingtian.sell: a full field's day ≈ a quarter of a day's play),
// lifted a little by the price floor. The bounds were 0.35 (hourly) and 0.1 (twice a day, when it ate nearly all); measured on the switch:
// 0.36 and 0.20 of the month's play. D-7 (2026-12-19) retired the east wall: play income fell ~13% (31→27 灵石 a day) while the field
// did not change, so the hourly share rose to 0.43 — bound 0.45 (Claude's call: the field's price is left as it is).
// 银月 eats no herb since 2026-12-21, so the one she took of a night is sold too: 484 of 1068, 0.453 — bound 0.46;
// twice a day 269, 0.252 — bound 0.26. The price is left as it is.
test('sales against 灵石 income: a month of selling is a fraction of what play earns (a 萝卜 is the price floor, so a full field\'s sales are its herb count)', () => {
  assert.ok(hourly.log.earned <= 0.46 * income, `hourly sold ${Math.round(hourly.log.earned)} of ${Math.round(income)}`);
  assert.ok(twice.log.earned <= 0.26 * income && mac.log.earned <= 0.26 * income, `twice a day sells less: ${Math.round(twice.log.earned)} of ${Math.round(income)}`);
  assert.ok(twice.log.earned < hourly.log.earned, 'coming less often sells less');
  assert.ok(hourly.log.earned > 0, 'once the 狰 cannot grow, the herbs are worth something');
  assert.ok(hourly.log.earned <= hourly.log.ripened, 'at most a stone a herb: the price floor is the ceiling for a 凡草 field');
});

test('the 灵泉 against chores: the phone\'s two chores a day are what waters a field; without them the pool runs dry sooner and fewer patches are watered', () => {
  assert.ok(hourly.log.watered > 3 * noPhone.log.watered, `hourly: ${hourly.log.watered} waters with the phone's chores, ${noPhone.log.watered} without`);
  assert.ok(twice.log.watered > mac.log.watered, `twice a day: ${twice.log.watered} with, ${mac.log.watered} without`);
  assert.ok(hourly.rows.every(x => x.spring <= T.spring.cap), 'never past the cap');
  assert.ok(hourly.log.watered <= 30 * (T.spring.cap + 2 * T.spring.other), 'a month\'s waters never exceed a month of chores');
  assert.ok(sum(mac.rows, x => (x.spring === 0 ? 1 : 0)) >= 5, 'the phone-less player meets the empty pool');
});

test('a visit costs about 5 体力 for the hourly player (every move is 1); the twice-a-day player does a field\'s work in one go — about two and a half times that, never near the pool', () => {
  for (const r of [hourly, twice, mac]) assert.equal(r.log.stamina, r.log.moves, 'Hanli\'s own: 1 体力 a move, off the pool itself');
  const early = cost(hourly, x => x.patches <= 5), all = cost(hourly);
  assert.ok(early >= 3 && early <= 5.5, `hourly, a five-patch field: ${early.toFixed(2)}`);
  assert.ok(all >= 3.5 && all <= 6.5, `hourly, the month: ${all.toFixed(2)}`);
  const t = cost(twice);
  assert.ok(t > 1.5 * all && t < 20, `twice a day: ${t.toFixed(2)} a visit, bounded by the patches (9 patches × plant, harvest, water)`);
  for (const r of [hourly, twice, mac]) assert.ok(Math.max(...r.rows.map(x => x.stamina)) < 100, 'a day\'s field never asks a full pool');
});

test('the same month in either time zone: the walk is by the clock the player keeps, not the machine\'s', () => {
  assert.equal(hourly.rows.length, 30);
  assert.equal(twice.log.visits, 60);
  assert.equal(hourly.log.visits, 480);
});
