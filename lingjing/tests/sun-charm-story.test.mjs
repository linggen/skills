// 孙二狗的护身符 — 孙二狗's 差事 as a small story (D-2, task nI6emcdzho; Hanli 2026-12-17: one real choice, each path its own
// mark, 恩仇簿 line, last word and thing, the side not chosen gone for that save — proposal-D § 3 ②). Three beats (quests/xu.json
// xu-sun-charm): 孙二狗 at the 柴房 → the fork at 外门 with 马小宝 → handed back to 孙二狗 at the 柴房. 〔跟他打〕 is a 斗法 with
// 马小宝 (仇·马小宝, 恩·孙二狗, 孙家的护身符 — a 佩 either may wear); 〔赔个不是〕 hands over twenty 灵石 (诺·孙二狗, kept at the
// hand-in with his mother's 萝卜干); 〔两清〕, only with 二试's mark ma-gezi, squares the 恩 owed the 马家 (it is marked repaid).
// 银月's question after each is the next day's (xinshi.json `after_mark`). An old save keeps its place by the same id.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { migrate, newState } from '../scripts/state.mjs';
import { duel, look, move, quest, trade, xinshiDue } from '../scripts/rules.mjs';
import { advance } from '../scripts/rules/errands.mjs';
import { rowOf } from '../scripts/rules/ledger.mjs';
import { WORDS, ledgerPopHtml } from '../scripts/cards.js';

process.env.LINGJING_STAMINA_LIMIT = '0';
const content = loadContent();
const NOW = new Date('2026-10-15T12:00:00');
const ctx = { now: NOW, quests: [] };
const ID = 'xu-sun-charm';
const done = NOW.toISOString();
const ROOTS = ['wood', 'water', 'fire', 'earth', 'metal'];
const must = (r) => { assert.ok(r.state, JSON.stringify(r.result)); return r; };
/* 古五 on the open map: 古四 and 今 · 二 done, the story waiting at the 秘境's door (wm-mijing), the 大比 still ahead. */
const FIXTURE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/waimen.json', import.meta.url), 'utf8'));
const WAIMEN = ['wm-ahe', 'wm-jiangtang', 'wm-zhoutian', 'wm-qingshi', 'wm-dianmao', 'wm-zhishi', 'wm-yaoyuan', 'wm-chaifang', 'wm-tonglu', 'wm-danlu', 'wm-diyilu',
  'wm-xunye', 'wm-duizhang', 'wm-yan', 'wm-baoming', 'j04-gym', 'j04-trial', 'j04-line', 'j04-dog'];
const at = (place, extra = {}) => migrate({ ...FIXTURE, scene: 'wm-mijing', place, done_scenes: [...FIXTURE.done_scenes, ...WAIMEN], tier: 'qi', step: 1, progress: 0,
  traits: ROOTS, stamina: 100, stamina_at: done, ...extra }, content);
const taken = (place = 'waimen', extra = {}) => at(place, { quests: { [ID]: { took: '2026-10-15', have: {} } }, ...extra });
const row = (s) => look(s, content, ctx).book.find((b) => b.id === ID);
const choose = (s, path) => quest(s, content, ctx, { action: 'choose', id: ID, path });
const gezi = { zh: '二试那面石壁，照着葛六的指头摆完了——马家银子买的格子，欠下了一个。', en: 'At the second trial, laid the square by Ge Liu\'s fingers: a square the Ma family\'s silver bought, and one owed.' };
const owesMa = (s) => ({ ...s, marks: [...(s.marks ?? []), 'ma-gezi'], ledger: [...(s.ledger ?? []), { who: 'masan', kind: '恩', what: gezi, chapter: '00-prologue', day: '2026-09-29', at: '00-luoshu' }] });

test('the fork as data: at 外门, 跟他打 first (the fight, so the model plays it), 赔个不是 second, 两清 only with ma-gezi; before the 大比 only', () => {
  const q = content.quests.find((x) => x.id === ID);
  assert.equal(q.fork.at, 'waimen');
  assert.deepEqual(q.fork.paths.map((p) => [p.id, p.mark, p.needs?.mark ?? null]), [['stand', 'sun-stood', null], ['pay', 'sun-paid', null], ['clear', 'ma-cleared', 'ma-gezi']]);
  assert.equal(q.fork.paths[0].need[0].creature, 'foe-maxiaobao');
  assert.deepEqual(q.need, [], 'the 拼图 left the errand');
  assert.equal(q.opens.before, 'wm-dabi');
  for (const id of ['sun-hushenfu', 'luobo-gan']) assert.equal(content.items.items.find((i) => i.id === id).only, 'fork', id);
  assert.equal(content.items.items.find((i) => i.id === 'sun-hushenfu').kind, 'pendant', 'a 佩 as an arm: his or hers');
});

test('offered at the 柴房 while the 大比 is ahead, never once it is passed', () => {
  assert.ok((look(at('chaifang'), content, ctx).offers ?? []).some((o) => o.id === ID));
  const past = at('chaifang', { done_scenes: [...FIXTURE.done_scenes, ...WAIMEN, 'wm-dabi'] });
  assert.ok(!(look(past, content, ctx).offers ?? []).some((o) => o.id === ID));
});

test('taken, the beat waits on the fork at 外门: two paths there, the third with 二试\'s debt; at the 柴房 the step says where', () => {
  assert.equal(row(taken('chaifang')).fork, undefined);
  assert.match(row(taken('chaifang')).steps[0].text, /外门/);
  assert.deepEqual(row(taken()).fork.paths.map((p) => p.id), ['stand', 'pay']);
  assert.match(row(taken()).fork.ask, /漏勺给结巴出头/);
  assert.deepEqual(row(owesMa(taken())).fork.paths.map((p) => p.label), ['跟他打', '赔个不是 · 二十灵石', '两清 · 二试那个格子']);
  assert.equal(choose(taken(), 'clear').result.refused, 'unknown-path', 'no 两清 without the debt');
});

test('跟他打: the mark, a 仇 and an 恩; 马小宝 fought at 外门 at his own level; handed back at the 柴房 with the 护身符 and a fight\'s 修为', () => {
  let s = must(choose(taken(), 'stand')).state;
  assert.ok(s.marks.includes('sun-stood'));
  assert.deepEqual(s.ledger.slice(-2).map((e) => [e.who, e.kind]), [['maxiaobao', '仇'], ['sunergou', '恩']]);
  const r = row(s);
  assert.equal(r.go?.does, 'fight', 'the next act is 马小宝, here');
  assert.equal(r.steps[1].text, '再在外门跟马小宝打一场');
  // The door: here it opens, at his level inside the errand's band (1–4) and lighter than the 大比's; elsewhere refused.
  const door = duel(s, content, ctx, { id: `quest:${ID}` });
  assert.equal(door.result.started, `quest:${ID}`, JSON.stringify(door.result));
  const { foe, you } = door.state.fight.setup;
  assert.deepEqual([foe.level, foe.hp], [you.level, 1.35], 'at his own level, 气血 the errand\'s');
  assert.ok(you.level < 4, JSON.stringify(you));
  const four = duel({ ...s, step: 6 }, content, ctx, { id: `quest:${ID}` }).state.fight.setup.foe;
  assert.equal(four.level, 4, 'never past the 大比\'s 四层');
  assert.equal(duel({ ...s, place: 'chaifang' }, content, ctx, { id: `quest:${ID}` }).result.refused, 'not-here');
  s = structuredClone(s);
  assert.deepEqual(advance(content, s, { kind: 'subdue', creature: 'foe-maxiaobao' }, ctx), [], 'won at 外门: handed to 孙二狗, at the 柴房');
  assert.equal(row(s).ready, true);
  const back = must(move(s, content, ctx, { place: 'chaifang' }));
  const h = back.result.handed?.find((x) => x.id === ID);
  assert.ok(h, JSON.stringify(back.result.handed));
  assert.equal(h.gives, '孙家的护身符');
  assert.match(h.done, /针脚没我娘的密/);
  assert.ok(h.paid.progress > 0, 'a fight pays as an errand\'s fight does');
  assert.equal(back.state.bag['sun-hushenfu'], 1);
  assert.ok(!back.state.bag['luobo-gan']);
  // A 佩 either of them wears.
  const t = { now: NOW, quests: [] };
  assert.equal(must(trade(back.state, content, t, { action: 'use', id: 'sun-hushenfu' })).state.wear.pendant, 'sun-hushenfu');
  assert.equal(must(trade(back.state, content, t, { action: 'use', id: 'sun-hushenfu', on: 'her' })).state.wear['yinyue.pendant'], 'sun-hushenfu');
});

test('赔个不是: short of twenty 灵石 nothing is written; twenty paid, a 诺 — kept at the 柴房 with the 萝卜干, no 修为', () => {
  const poor = choose(taken('waimen', { wealth: 19 }), 'pay');
  assert.equal(poor.result.refused, 'needs-wealth');
  assert.match(poor.result.say, /穷鬼/);
  assert.equal(poor.state, null, 'no mark, no stones taken');
  let s = must(choose(taken('waimen', { wealth: 25 }), 'pay')).state;
  assert.equal(s.wealth, 5);
  assert.ok(s.marks.includes('sun-paid'));
  const nuo = s.ledger.at(-1);
  assert.deepEqual([nuo.who, nuo.kind, nuo.kept], ['sunergou', '诺', undefined], 'the 诺 open until he is paid back');
  assert.equal(choose(s, 'stand').result.refused, 'already-chosen', 'the side not chosen is gone');
  const back = must(move(s, content, ctx, { place: 'chaifang' }));
  const h = back.result.handed.find((x) => x.id === ID);
  assert.deepEqual(back.state.marks, s.marks, 'the 诺 kept at the hand-in writes no mark');
  assert.ok(back.state.marks.every((m) => typeof m === 'string' && m));
  assert.equal(h.gives, '娘腌的萝卜干');
  assert.equal(h.paid.progress, 0, 'the choice gives no 修为');
  assert.equal(back.state.bag['luobo-gan'], 1);
  const kept = back.state.ledger.find((e) => e.who === 'sunergou' && e.kind === '诺');
  assert.equal(kept.kept, true, '诺 kept at the hand-in');
  assert.ok(!back.state.bag['sun-hushenfu']);
});

test('两清: the 恩 owed the 马家 is marked repaid — written by the ledger, shown on the page; no 护身符, no 修为', () => {
  let s = must(choose(owesMa(taken()), 'clear')).state;
  assert.ok(s.marks.includes('ma-cleared'));
  const en = s.ledger.find((e) => e.who === 'masan' && e.kind === '恩');
  assert.equal(en.kept, true);
  assert.ok(en.settled?.day);
  assert.equal(rowOf(content, s, en).kept, true);
  const html = ledgerPopHtml({ words: WORDS.zh, lang: 'zh', look: { ledger: [rowOf(content, s, en)] } });
  assert.match(html, /已还/);
  const back = must(move(s, content, ctx, { place: 'chaifang' }));
  const h = back.result.handed.find((x) => x.id === ID);
  assert.match(h.done, /……师兄。/);
  assert.equal(h.gives, undefined);
  assert.equal(h.paid.progress, 0);
  assert.ok(!back.state.bag['sun-hushenfu'] && !back.state.bag['luobo-gan']);
});

test('银月\'s question after each path: the next new day\'s one, never drawn without the mark', () => {
  const joined = (marks) => ({ ...at('waimen', { marks }), companion: { joined: '2026-09-29' }, xinshi: {} });
  const next = new Date('2026-10-16T12:00:00');
  for (const [mark, id] of [['sun-stood', 'choice-sun-stood'], ['sun-paid', 'choice-sun-paid'], ['ma-cleared', 'choice-ma-cleared']]) {
    assert.equal(xinshiDue(joined([mark]), content, next).id, id);
  }
  for (let d = 1; d <= 30; d += 1) assert.ok(!['choice-sun-stood', 'choice-sun-paid', 'choice-ma-cleared'].includes(xinshiDue(joined([]), content, new Date(2026, 9, d, 12))?.id));
});

/* Old saves (proposal-D § 2 「旧存档里已经做过的」): the errand keeps its id, so a save read through migrate stands where it was. */
test('an old save with the charm open (its board not won) meets the fork at 外门', () => {
  const s = taken();
  assert.deepEqual(s.quests[ID], { took: '2026-10-15', have: {} });
  assert.deepEqual(row(s).fork.paths.map((p) => p.id), ['stand', 'pay']);
});

test('an old save with the old board\'s count standing (have 0: 1): no hand-in at the 柴房 before the fork, nor without a mark', () => {
  const s = at('chaifang', { quests: { [ID]: { took: '2026-10-15', have: { 0: 1 } } } });
  assert.equal(row(s).ready, false);
  assert.equal(quest(s, content, ctx, { action: 'turn', id: ID }).result.refused, 'not-done');
  const there = must(move(s, content, ctx, { place: 'waimen' }));
  assert.ok(!there.result.handed?.some((h) => h.id === ID));
  const stood = must(choose(there.state, 'stand')).state;
  assert.deepEqual(quest(stood, content, ctx, { action: 'turn', id: ID }).result.need.map((n) => [n.kind, n.have]), [['choose', 1], ['subdue', 0]], 'the old count is not the fight');
});

test('an old save that handed the charm in keeps it done: no row, no offer, no fork, no question', () => {
  const s = at('chaifang', { quests: { [ID]: { took: '2026-10-15', have: { 0: 1 }, done_at: done } } });
  assert.equal(row(s), undefined);
  assert.ok(!(look(s, content, ctx).offers ?? []).some((o) => o.id === ID));
  assert.equal(choose({ ...s, place: 'waimen' }, 'pay').result.refused, 'already-done');
  assert.ok(!['sun-stood', 'sun-paid', 'ma-cleared'].some((m) => (s.marks ?? []).includes(m)));
});
