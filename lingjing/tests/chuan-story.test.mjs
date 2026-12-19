// 第二十六只船 — 邺城's 差事 as a small story (D-3, task Rbex1FXVIs; Hanli 2026-12-17: one real choice, each path its own mark,
// 恩仇簿 line, last word and thing, the side not chosen gone for that save — proposal-D § 3 ③). Three beats (quests/ji.json):
// 刘船匠 at 漳水南岸 sends the new boat's first trip down to 柳湾 with 老胡's bowl of 豆浆 (ji-doufu-liuwan, handed in on arrival,
// the 渔家's word what is seen there) → the fork at 柳湾 (ji-liuwan-renyu, taken with that hand-in) → back to 刘船匠, each path's
// last word his. 〔赶它回深水〕 fights the 人鱼 (仇, 一网干鱼, a fight's 修为); 〔顺着哭声找〕 is walking there and choosing (恩, 人鱼鳞,
// 刘船匠's 工账 line, no 修为). 银月's question after each is the next day's. Old saves stand at the nearest beat (`was`, same ids).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { migrate, newState } from '../scripts/state.mjs';
import { look, move, quest, xinshiDue } from '../scripts/rules.mjs';
import { advance, modelErrand } from '../scripts/rules/errands.mjs';

process.env.LINGJING_STAMINA_LIMIT = '0';
const content = loadContent();
const NOW = new Date('2026-10-20T12:00:00');
const ctx = { now: NOW, quests: [] };
const done = NOW.toISOString();
const BOWL = 'ji-doufu-liuwan', FORK = 'ji-liuwan-renyu';
const must = (r) => { assert.ok(r.state, JSON.stringify(r.result)); return r; };
const offers = (s) => (look(s, content, ctx).offers ?? []).map((o) => o.id);
const row = (s, id = FORK) => look(s, content, ctx).book.find((b) => b.id === id);
const choose = (s, path) => quest(s, content, ctx, { action: 'choose', id: FORK, path });
const go = (s, place) => must(move(s, content, ctx, { place }));

/* An old save (v5, after 卷一's 冀州: the 漳水 behind him), read through migrate — as a save on his disk is. */
const FIXTURE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/ji-home.json', import.meta.url), 'utf8')).state;
const old = (quests = {}, extra = {}) => migrate({ ...structuredClone(FIXTURE), place: 'zhangnan', stamina: 100, stamina_at: done, quests, ...extra }, content);

test('the story as data: 刘船匠 gives both beats at 漳水南岸; the bowl hands over the fork; 赶它回深水 first (the fight the model plays)', () => {
  const bowl = content.quests.find((q) => q.id === BOWL), fork = content.quests.find((q) => q.id === FORK);
  for (const q of [bowl, fork]) assert.equal(q.from.place, 'zhangnan', q.id);
  assert.deepEqual(bowl.need, [{ kind: 'visit', place: 'liuwan', n: 1 }]);
  assert.equal(bowl.then, FORK);
  assert.deepEqual(bowl.was, ['ji-liu-boat'], '刘船匠\'s old 华容道 errand stands for the first beat');
  assert.deepEqual([fork.opens.after, bowl.opens.unless], [BOWL, FORK]);
  assert.equal(fork.fork.at, 'liuwan');
  assert.ok(fork.from.person, 'handed back where 刘船匠 stands');
  assert.deepEqual(fork.fork.paths.map((p) => [p.id, p.mark]), [['drive', 'renyu-driven'], ['follow', 'renyu-freed']]);
  assert.deepEqual(fork.fork.paths.flatMap((p) => p.ledger.map((e) => [e.who, e.kind])), [['renyu', '仇'], ['renyu', '恩']], 'the 恩仇簿 names the 人鱼, never the 渔家');
  const m = modelErrand(fork);
  assert.deepEqual([m.need.map((n) => n.kind), m.work, m.grant.units], [['choose', 'subdue'], 'cultivation', 20]);
});

test('offered by 刘船匠 once the 漳水 is behind him; the fork\'s beat only after the bowl', () => {
  const s = old();
  assert.ok(offers(s).includes(BOWL));
  assert.ok(!offers(s).includes(FORK), 'the bowl first');
  assert.ok(!offers(old({}, { ended: ['00-prologue', '00-waimen'], chapter: '01-ji', scene: '01-altar', done_scenes: ['01-arrive', '01-ye'] })).includes(BOWL), 'not before the 漳水');
  assert.ok(!offers({ ...s, place: 'ye-doufu' }).includes(BOWL), 'no longer at 老胡\'s');
});

test('顺着哭声找: the bowl carried, the fork at 柳湾, back to 刘船匠 — his 工账 line, 人鱼鳞, an 恩 and no 修为', () => {
  let s = must(quest(old(), content, ctx, { action: 'take', id: BOWL })).state;
  const down = go(s, 'liuwan');
  const met = down.result.met.find((m) => m.id === BOWL);
  assert.match(met.seen, /豆浆/);
  assert.match(met.seen, /浅滩上就有东西哭/, 'the 渔家\'s word, at the hand-in');
  const bowl = down.result.handed.find((h) => h.id === BOWL);
  assert.equal(bowl.next.id, FORK);
  assert.equal(bowl.next.took, true, 'the fork\'s beat taken with the bowl');
  s = down.state;
  assert.deepEqual(row(s).fork.paths.map((p) => p.label), ['赶它回深水', '顺着哭声找'], 'the fork, where he stands');
  assert.match(row(s).hand.text, /刘船匠/, 'handed back to 刘船匠');
  const c = must(choose(s, 'follow'));
  assert.deepEqual(c.result.ledger.map((e) => [e.who, e.kind]), [['renyu', '恩']]);
  assert.ok(!c.state.quests[FORK].done_at, 'handed to 刘船匠, not at 柳湾');
  assert.equal(row(c.state).away?.who, '城西的刘船匠');
  const back = go(c.state, 'zhangnan');
  const h = back.result.handed.find((x) => x.id === FORK);
  assert.match(h.done, /柳湾老柳下，旧船一只，起出。/, '刘船匠\'s 工账 line');
  assert.equal(h.gives, '人鱼鳞');
  assert.equal(h.paid.progress, 0, 'the choice gives no 修为');
  assert.equal(back.state.bag['renyu-lin'], 1);
  assert.ok(!back.state.bag['gan-yu'], 'the side not chosen is gone');
  assert.deepEqual(offers(back.state).filter((id) => id === BOWL || id === FORK), [], 'the story is over for this save');
});

test('赶它回深水: the 人鱼 fought at 柳湾, handed back at 漳水南岸 with 一网干鱼 and a fight\'s 修为; the fork never reopens', () => {
  const s0 = old({ [BOWL]: { took: '2026-10-20', have: { 0: 1 }, done_at: done }, [FORK]: { took: '2026-10-20', have: {} } }, { place: 'liuwan' });
  const c = must(choose(s0, 'drive')).state;
  assert.ok(c.marks.includes('renyu-driven'));
  assert.equal(c.ledger.at(-1).kind, '仇');
  assert.equal(choose(c, 'follow').result.refused, 'already-chosen');
  const s = structuredClone(c);
  assert.deepEqual(advance(content, s, { kind: 'subdue', creature: 'renyu' }, ctx), [], 'won at 柳湾: handed to 刘船匠, at 漳水南岸');
  assert.equal(row(s).ready, true);
  const back = go(s, 'zhangnan');
  const h = back.result.handed.find((x) => x.id === FORK);
  assert.match(h.done, /决决水/);
  assert.match(h.done, /刘船匠/);
  assert.equal(h.gives, '一网干鱼');
  assert.ok(h.paid.progress > 0, 'a fight pays as an errand\'s fight does');
  assert.ok(!back.state.bag['renyu-lin']);
});

test('银月\'s question after each path: the next new day\'s one, never drawn without the mark', () => {
  const joined = (marks) => ({ ...old({}, { marks }), companion: { joined: '2026-09-29' }, xinshi: {} });
  const next = new Date('2026-10-21T12:00:00');
  for (const [mark, id] of [['renyu-freed', 'choice-renyu-freed'], ['renyu-driven', 'choice-renyu-driven']]) assert.equal(xinshiDue(joined([mark]), content, next).id, id);
  for (let d = 1; d <= 30; d += 1) assert.ok(!['choice-renyu-freed', 'choice-renyu-driven'].includes(xinshiDue(joined([]), content, new Date(2026, 9, d, 12))?.id));
});

/* Old saves (proposal-D § 2 「旧存档里已经做过的」): each stands at the nearest beat; a fork chosen is never reopened. */
test('刘船匠\'s old boat (its 华容道 gone): held open it stands for the first beat; handed in, the first beat is offered', () => {
  const open = old({ 'ji-liu-boat': { took: '2026-10-10', have: {} } });
  assert.ok(!open.quests['ji-liu-boat']);
  assert.deepEqual(open.quests[BOWL], { took: '2026-10-10', have: {} });
  assert.deepEqual(look(open, content, ctx).book.map((b) => b.id), [BOWL]);
  assert.deepEqual(migrate(open, content).quests, open.quests, 'a second read writes nothing more');
  const handed = old({ 'ji-liu-boat': { took: '2026-10-10', done_at: done } });
  assert.ok(handed.quests['ji-liu-boat'].done_at, 'done stays for the record');
  assert.ok(offers(handed).includes(BOWL), 'his save: the story starts at the bowl');
  // Beside the 人鱼 already taken, the old boat leaves no beat behind him in the book.
  const past = old({ 'ji-liu-boat': { took: '2026-10-10', have: {} }, [FORK]: { took: '2026-10-12', have: {} } });
  assert.deepEqual(Object.keys(past.quests), [FORK]);
});

test('老胡\'s old bowl: held open (taken at the 豆腐坊) it walks on to 柳湾; handed in, the fork\'s beat is 刘船匠\'s to give', () => {
  const s = old({ [BOWL]: { took: '2026-10-10', have: {} } }, { place: 'ye' });
  const down = go(go(s, 'zhangnan').state, 'liuwan');
  assert.ok(down.state.quests[BOWL].done_at);
  assert.ok(row(down.state).fork, 'the fork, there');
  const handed = old({ [BOWL]: { took: '2026-10-10', have: { 0: 1 }, done_at: done } });
  assert.ok(offers(handed).includes(FORK));
});

test('the old 人鱼 errand: open with no mark meets the fork; open with a path chosen keeps it; done — or chosen and done — never reopens', () => {
  const open = old({ [FORK]: { took: '2026-10-10', have: { 0: 0 } } }, { place: 'liuwan' });
  assert.deepEqual(row(open).fork.paths.map((p) => p.id), ['drive', 'follow']);
  assert.equal(quest(open, content, ctx, { action: 'turn', id: FORK }).result.refused, 'not-done', 'no hand-in before the choice');
  const driven = old({ [FORK]: { took: '2026-10-10', have: {} } }, { place: 'liuwan', marks: ['renyu-driven'] });
  assert.equal(row(driven).fork, undefined);
  assert.deepEqual(row(driven).need.map((n) => [n.kind, n.have]), [['choose', 1], ['subdue', 0]], 'the fight still asked');
  for (const marks of [[], ['renyu-freed']]) {
    const s = old({ [FORK]: { took: '2026-10-10', done_at: done } }, { marks });
    assert.equal(row(s), undefined);
    assert.deepEqual(offers(s).filter((id) => id === BOWL || id === FORK), [], 'past the bowl too (`unless`): nothing of the story offered');
  }
});
