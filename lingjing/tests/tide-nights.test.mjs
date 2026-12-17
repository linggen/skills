// 兽潮's nights past the hand-made rows (rules/shouchao.mjs; Hanli 2026-10-28: 「后面新兽潮是否会到下一关, 还是同一关反复, 最好
// 不要反复」 · 「主力塔防放进兽潮」 · 「关卡要多, 最起码1个月不重复」 · 「改成1小时一次也行」): a month of hourly nights, every one a
// layout the save never held, the kits in turn, a 大妖 on the planned nights, a lost night the same night, the day's pay held.
// Since 2026-12-09 a night is a round of the 小游戏抽屉 (rules/drawer.mjs): no hourly clock, 体力 its only limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo, quest, VERBS } from '../scripts/rules.mjs';
import { bossNight, shouchaoHosted, shouchaoRow, tonight } from '../scripts/rules/shouchao.mjs';
import { TIDES } from '../scripts/games/tide.js';
import { beastOpen } from '../scripts/rules/reveal.mjs';
import { slowTest } from './_slow.mjs';

const content = loadContent();
const T = content.tasks.tasks.find((t) => t.shouchao);
const C = T.shouchao, EV = content.balance.events.shouchao;
const START = new Date(2026, 9, 20, 9, 0);
const ctx = (now) => ({ now, quests: [] });
const HOUR = 3600_000;

const cache = new Map();
function at(target) {
  if (!cache.has(target)) {
    process.env.LINGJING_STAMINA_LIMIT = '0';
    try { cache.set(target, playTo(content, newState(content, 'zh', START), target, { now: START }).state); } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  }
  const s = structuredClone(cache.get(target));
  return { ...s, quests: { ...(s.quests ?? {}), 'guan-shouchao': { done_at: START.toISOString() } }, place: 'waimen', stamina: 100 };
}
/* The drawer's card set to 兽潮 and played: its round open, tonight's night on the board. */
function dealt(s, now) {
  const p = VERBS.drawer({ ...s, drawer: { seq: 0, plays: {}, closes: {}, ...(s.drawer ?? {}), round: null, offer: { id: 'shouchao', seq: s.drawer?.seq ?? 0 } } }, content, ctx(now), { action: 'play' });
  assert.ok(p.state, `the drawer: ${JSON.stringify(p.result)}`);
  return p.state;
}
function night(s, now, stars = 3) {
  const w = VERBS.win(dealt(s, now), content, ctx(now), { id: T.id, stars });
  assert.ok(w.result.ok, `win: ${JSON.stringify(w.result)}`);
  const r = VERBS.task(w.state, content, ctx(now), { action: 'done', id: T.id });
  assert.ok(r.result.ok, `done: ${JSON.stringify(r.result)}`);
  return r;
}
/* `count` hourly nights from a save, each won: what was dealt, in order. */
function run(s, count, from = new Date(2026, 10, 1, 0, 5)) {
  const out = [];
  let now = from;
  for (let i = 0; i < count; i += 1) {
    const t = tonight(content, s);
    out.push({ n: t.n, game: t.game, sig: t.sig, boss: t.boss, kinds: t.kinds });
    const r = night({ ...s, stamina: 100 }, now);
    s = r.state;
    now = new Date(now.getTime() + HOUR);
  }
  return { nights: out, state: s };
}

test('the task row: no cooldown (the drawer deals it), the 主力 塔防 kits in turn, a 大妖 every 3rd night from night 4', () => {
  assert.equal(EV.every_h, undefined, 'no clock: the 小游戏抽屉 deals a night');
  const main = (content.games?.games ?? []).filter((g) => g.group === 'tide' && g.mechanic === '塔防').map((g) => g.id);
  assert.deepEqual(C.rotation.map((k) => k.game).sort(), [...new Set(main)].sort(), 'the 游戏厅\'s 兽潮 塔防 boards (games.json group tide)');
  assert.ok(TIDES.shouqiang, 'every turning kit has its maker');
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => bossNight(C, n)), [4, 7, 10]);
});

slowTest('240 nights ( tools/tide-prove.mjs walks 720): every layout distinct, the kits in turn, a 大妖 on the planned nights, beasts of his 回', () => {
  const s8 = at('09-qulao'); // 古八: every beast of the tide open
  const { nights } = run(s8, Number(process.env.TIDE_NIGHTS ?? 240));
  const sigs = nights.map((x) => x.sig);
  assert.equal(new Set(sigs).size, sigs.length, 'no layout twice');
  const turning = C.rotation.filter((k) => TIDES[k.game]).map((k) => k.game);
  const made = nights.filter((x) => !x.sig.startsWith(`${T.game}:`));
  if (turning.length > 1) for (let i = 1; i < made.length; i += 1) assert.notEqual(made[i].game, made[i - 1].game, `night ${made[i].n}: never the same kit running`);
  for (const g of turning) assert.ok(made.filter((x) => x.game === g).length >= made.length / turning.length * 0.8, `${g} comes its share`);
  // A 大妖 on the planned nights where a kit with 结印 can bring one (all of them at 古八), never on the others' made nights.
  const bossKit = turning.some((g) => TIDES[g].boss);
  for (const x of made) {
    if (bossKit && bossNight(C, x.n)) assert.ok(x.boss, `night ${x.n}: a 大妖`);
    if (!bossNight(C, x.n)) assert.ok(!x.boss, `night ${x.n}: no 大妖`);
  }
  // every beast a night sends is one he has met (reveal.mjs beastOpen, the rule the deal itself reads); since the bestiary pass
  // (2026-12-11) the hand-made rows a night may be send 古四 – 古七's beasts too (精精 · 獙獙 · 狼 · 軨軨 …), never 古九's (天马 · 领胡 · 人鱼)
  const unmet = [...new Set(nights.flatMap((x) => x.kinds).filter((k) => !beastOpen(content, s8, k)))];
  assert.deepEqual(unmet, [], 'beasts of his 回 only');
  assert.ok(!nights.some((x) => x.kinds.some((k) => ['tianma', 'linghu', 'renyu'].includes(k))), '古九\'s beasts wait for 古九');
});

test('his save\'s arc (古五, rows 1–3 won): night 4 is the first 大妖\'s', () => {
  const s5 = at('09-snow');
  const four = tonight(content, { ...s5, shouchao: { won: ['shouchao-1', 'shouchao-2', 'shouchao-3'], told: true } });
  assert.deepEqual([four.n, four.row?.id, four.boss], [4, 'shouchao-4', true]);
});

test('a lost night is the same night: nothing moves until it is won, whatever the hour or the day', () => {
  const { state } = run(at('09-qulao'), 6);
  const a = shouchaoRow(content, state, new Date(2026, 11, 1, 9, 0));
  const b = shouchaoRow(content, state, new Date(2026, 11, 4, 22, 0));
  assert.equal(a.night, 7);
  assert.deepEqual(a.deal, b.deal);
  assert.equal(a.game, b.game);
});

test('the day\'s pay: every night won alike — the fifth as the first (2026-12-09: 「没有重玩的限制了」)', () => {
  let s = at('09-qulao');
  const day = (h) => new Date(2026, 10, 3, h, 5);
  const wealth = [];
  for (let h = 8; h < 13; h += 1) {
    const r = night({ ...s, stamina: 100 }, day(h));
    assert.equal(r.result.share, undefined, 'no share');
    wealth.push(r.result.paid.board?.wealth ?? 0);
    s = r.state;
  }
  assert.ok(wealth[0] > 0, 'its rank\'s 灵石');
  assert.deepEqual(wealth, wealth.map(() => wealth[0]), wealth.join());
});

test('a night only in the drawer\'s round (2026-12-09: 「冷却等其他的都从一个抽屉里出」): none up outside it, however long he waits; dealt, the next one', () => {
  const s = run(at('09-qulao'), 2).state;
  const later = new Date(2026, 10, 5, 9, 0);
  assert.deepEqual(shouchaoHosted(content, { ...s, place: 'waimen' }, later), {}, 'no round: no tide');
  const d = dealt({ ...s, stamina: 100 }, later);
  assert.deepEqual(Object.keys(shouchaoHosted(content, d, later)), [T.id]);
  assert.equal(shouchaoRow(content, d, later).night, 3);
  assert.equal(shouchaoRow(content, d, later).deal.once, true, 'one play a round: lost, the round is over');
});

test('the first night is the 执事堂\'s errand 「兽潮来袭 · 守后山」: up after 小周天, once; no hourly tide before it; a save with a night held skips it', () => {
  const Q = 'guan-shouchao', at0 = new Date(2026, 10, 2, 10, 0);
  const fresh = structuredClone(cache.get('09-qulao') ?? at('09-qulao'));
  let s = { ...structuredClone(cache.get('09-qulao')), stamina: 100 };
  delete s.quests?.[Q];
  assert.equal(content.quests.find((q) => q.id === Q)?.need[0].task, T.id);
  // Before it: no tide anywhere.
  for (const place of ['waimen', 'houshan', 'shanmen']) assert.deepEqual(shouchaoHosted(content, { ...s, place }, at0), {}, place);
  // Posted on the 执事堂's east wall.
  const offers = (st) => (look({ ...st, place: 'zhishi' }, content, ctx(at0)).offers ?? []).map((o) => o.id);
  assert.ok(offers(s).includes(Q), offers(s).join());
  // …never before 古四's 小周天.
  assert.ok(!offers(at('wm-zhoutian')).includes(Q) || !at('wm-zhoutian').done_scenes.includes('wm-zhoutian'));
  s = quest({ ...s, place: 'zhishi' }, content, ctx(at0), { action: 'take', id: Q }).state;
  assert.ok(s.quests[Q] && !s.quests[Q].done_at);
  // Taken: still no hourly tide; the board stands at the 后山 only, night 1.
  assert.deepEqual(shouchaoHosted(content, { ...s, place: 'waimen' }, at0), {});
  const row = (look({ ...s, place: 'houshan' }, content, ctx(at0)).tasks ?? []).find((t) => t.id === T.id);
  assert.ok(row && row.status === 'offered', 'the board at the 后山');
  // the save stands at 练气大成, past the `upto` of rows 1–3 (练气小成 · 练气小成 · 练气中成: rules/shouchao.mjs tideRung) — its
  // first night is the next row it may have
  assert.equal(row.deal.lv, 'shouchao-4');
  assert.match(row.title, /第1潮/);
  // Played there: the tide's first night held, the errand done.
  const w = VERBS.win({ ...s, place: 'houshan' }, content, ctx(at0), { id: T.id, stars: 3 });
  assert.ok(w.result.ok, JSON.stringify(w.result));
  const r = VERBS.task(w.state, content, ctx(at0), { action: 'done', id: T.id });
  assert.ok(r.result.ok, JSON.stringify(r.result));
  assert.equal(r.result.night, 1);
  s = r.state;
  assert.ok(s.quests[Q].done_at, 'the errand done');
  assert.equal(s.shouchao.n, 1);
  // Then the drawer's tide: none up until a round deals it, then night 2 — and the errand never again.
  assert.deepEqual(shouchaoHosted(content, { ...s, place: 'waimen' }, at0), {});
  const d = dealt({ ...s, place: 'waimen', stamina: 100 }, at0);
  assert.deepEqual(Object.keys(shouchaoHosted(content, d, at0)), [T.id]);
  assert.equal(shouchaoRow(content, d, at0).night, 2);
  assert.ok(!offers(s).includes(Q), 'once');
  // An old save with a night held (his: rows 1–3 won before the errand existed) never sees it, and its tide runs on.
  const old = { ...fresh, quests: {}, shouchao: { won: ['shouchao-1', 'shouchao-2'], told: true, at: '2026-10-28T14:00:00.000Z' } };
  assert.ok(!offers(old).includes(Q));
  assert.deepEqual(Object.keys(shouchaoHosted(content, dealt({ ...old, place: 'waimen', stamina: 100 }, at0), at0)), [T.id]);
});

test('兽潮 keeps no day\'s count (2026-12-09): a night writes no clock, the drawer counts its plays', () => {
  let s = at('09-qulao');
  const day = (h) => new Date(2026, 10, 3, h, 5);
  for (const h of [8, 9]) s = night({ ...s, stamina: 100 }, day(h)).state;
  const r = night({ ...s, stamina: 100 }, day(10));
  assert.equal(r.state.events?.shouchao, undefined, 'no event clock');
  assert.ok(!('at' in r.state.shouchao) && !('day' in r.state.shouchao), 'none of its own');
});
