// 阿禾的利息 — 阿禾's 差事 as a small story (D-4, task FUUcgXZ47u; Hanli 2026-12-17: one real choice, each path its own mark,
// 恩仇簿 line, last word and thing, the side not chosen gone for that save — proposal-D § 3, its last lines: 「阿禾的利息，渡叔托的
// 那句话，要不要原样告诉阿禾（诺）」). Three beats in one errand (quests/xu.json xu-ahe-lixi): 阿禾 at 坊市 sends a word to 渡叔
// about the fare of 九月初七 → the fork at 渡口, where he answers 「哭的人，我不收钱。……原话告诉她。」 → handed back to 阿禾 at
// 坊市 with two 萝卜. 〔原话带到〕: 诺·渡叔, kept at the hand-in, 阿禾的收条. 〔只说船钱不收〕: 恩·阿禾, 渡叔的卵石. Both still
// give the old errand's 符. 银月's question after each is the next day's (xinshi.json `after_mark`). Old saves keep the id.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { migrate } from '../scripts/state.mjs';
import { look, move, quest, xinshiDue } from '../scripts/rules.mjs';

process.env.LINGJING_STAMINA_LIMIT = '0';
const content = loadContent();
const NOW = new Date('2026-10-15T12:00:00');
const ctx = { now: NOW, quests: [] };
const ID = 'xu-ahe-lixi';
const done = NOW.toISOString();
const must = (r) => { assert.ok(r.state, JSON.stringify(r.result)); return r; };
/* 古九's open map (01-ji): the first map 坊市 is on — 00-waimen and 00-zhuji keep it below the wall. */
const FIXTURE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/waimen.json', import.meta.url), 'utf8'));
const at = (place, extra = {}) => migrate({ ...FIXTURE, chapter: '01-ji', scene: '01-arrive', ended: [...(FIXTURE.ended ?? []), '00-waimen', '00-zhuji'],
  place, stamina: 100, stamina_at: done, ...extra }, content);
const taken = (place = 'dukou', extra = {}) => at(place, { quests: { [ID]: { took: '2026-10-15', have: {} } }, ...extra });
const heard = (extra = {}) => taken('dukou', { quests: { [ID]: { took: '2026-10-15', have: { 0: 1 } } }, ...extra });
const row = (s) => look(s, content, ctx).book.find((b) => b.id === ID);
const choose = (s, path) => quest(s, content, ctx, { action: 'choose', id: ID, path });
const radishes = (s) => ({ ...s, bag: { ...s.bag, luobo: 2 } });
const handIn = (s) => {
  const back = radishes(must(move(s, content, ctx, { place: 'fangshi' })).state);
  return must(quest(back, content, ctx, { action: 'turn', id: ID }));
};

test('the fork as data: at 渡口, 原话带到 first (the model plays it), 只说船钱不收 second; the 萝卜 each path\'s; its two things fork-only', () => {
  const q = content.quests.find((x) => x.id === ID);
  assert.equal(q.thread, 'person');
  assert.equal(q.fork.at, 'dukou');
  assert.equal(q.from.person, 'ahe', 'handed back to 阿禾 where she is');
  assert.deepEqual(q.need.map((n) => [n.kind, n.place]), [['visit', 'dukou']]);
  assert.deepEqual(q.fork.paths.map((p) => [p.id, p.mark]), [['told', 'ahe-told'], ['spared', 'ahe-spared']]);
  for (const p of q.fork.paths) assert.deepEqual(p.need, [{ kind: 'carry', item: 'luobo', n: 2 }]);
  assert.equal(q.grant, undefined, 'its pay is its paths\'');
  for (const id of ['ahe-shoutiao', 'dushu-luanshi']) {
    const item = content.items.items.find((i) => i.id === id);
    assert.equal(item.only, 'fork', id);
    assert.ok(item.story && item.art && item.art_source, `${id}: a story thing with a borrowed picture`);
  }
});

test('offered at 坊市 on 古九\'s map; taken, the walk to 渡口 says the word, and his answer is the fork\'s ask there', () => {
  assert.ok((look(at('fangshi'), content, ctx).offers ?? []).some((o) => o.id === ID));
  const s = must(quest(at('fangshi'), content, ctx, { action: 'take', id: ID })).state;
  assert.equal(row(s).fork, undefined, 'no fork away from 渡口');
  assert.equal(row(s).steps[0].text, '先到渡口给渡叔捎句话');
  const there = must(move(s, content, ctx, { place: 'dukou' })).state;
  const r = row(there);
  assert.match(r.fork.ask, /哭的人，我不收钱/);
  assert.match(r.fork.ask, /原话告诉她/);
  assert.deepEqual(r.fork.paths.map((p) => p.label), ['原话带到', '只说船钱不收']);
  assert.equal(r.go.does, 'choose');
});

test('原话带到: the mark and a 诺 to 渡叔, open until 阿禾 hears it; at 坊市 with two 萝卜 it is kept — 阿禾的收条 and the 符, no 修为', () => {
  let s = must(choose(heard(), 'told')).state;
  assert.ok(s.marks.includes('ahe-told'));
  const nuo = s.ledger.at(-1);
  assert.deepEqual([nuo.who, nuo.kind, nuo.kept], ['dushu', '诺', undefined]);
  assert.equal(choose(s, 'spared').result.refused, 'already-chosen', 'the side not chosen is gone');
  assert.match(row(s).steps.at(-1).text, /萝卜/, 'the 萝卜 are still to bring');
  assert.equal(quest(must(move(s, content, ctx, { place: 'fangshi' })).state, content, ctx, { action: 'turn', id: ID }).result.refused, 'not-done', 'no 萝卜, no hand-in');
  const t = handIn(s);
  assert.ok(t.state.quests[ID].done_at);
  assert.match(t.result.title, /阿禾的利息/);
  assert.equal(t.state.bag['ahe-shoutiao'], 1);
  assert.ok(t.state.bag.talisman >= 1);
  assert.ok(!t.state.bag['dushu-luanshi']);
  assert.ok(!t.state.bag.luobo, 'the 萝卜 handed over');
  assert.equal(t.result.paid.progress ?? 0, 0, 'the choice gives no 修为');
  assert.equal(t.state.ledger.find((e) => e.who === 'dushu' && e.kind === '诺').kept, true, '诺 kept when she hears it');
});

test('只说船钱不收: the mark and an 恩 to 阿禾; at 坊市 渡叔的卵石 and the 符, no 收条, no 诺, no 修为', () => {
  const s = must(choose(heard(), 'spared')).state;
  assert.ok(s.marks.includes('ahe-spared'));
  assert.deepEqual(s.ledger.slice(-1).map((e) => [e.who, e.kind]), [['ahe', '恩']]);
  assert.ok(!s.ledger.some((e) => e.who === 'dushu'));
  const t = handIn(s);
  assert.equal(t.state.bag['dushu-luanshi'], 1);
  assert.ok(t.state.bag.talisman >= 1);
  assert.ok(!t.state.bag['ahe-shoutiao']);
  assert.equal(t.result.paid.progress ?? 0, 0);
});

test('each path\'s last word is 阿禾\'s at the hand-in, on the stage\'s 所得 card (Look `handed`)', () => {
  for (const [path, words, gives] of [['told', /收讫/, '阿禾的收条'], ['spared', /水知道/, '渡叔的卵石']]) {
    const t = handIn(must(choose(heard(), path)).state);
    // The tap's own answer carries them too (rules/verbs.mjs turn): the page's hand-in card shows her word (lingjing.js).
    assert.match(t.result.done, words, `${path}: the turn says her word`);
    assert.equal(t.result.gives, gives);
    const h = look(t.state, content, ctx).handed.find((x) => x.id === ID);
    assert.match(h.done, words, path);
    assert.match(h.done, /出门在外，带着/, `${path}: the 符, as the old errand gave it`);
    assert.equal(h.gives, gives);
  }
});

test('银月\'s question after each path: the next new day\'s one, never drawn without the mark', () => {
  const joined = (marks) => ({ ...at('fangshi', { marks }), companion: { joined: '2026-09-29' }, xinshi: {} });
  const next = new Date('2026-10-16T12:00:00');
  for (const [mark, id] of [['ahe-told', 'choice-ahe-told'], ['ahe-spared', 'choice-ahe-spared']]) assert.equal(xinshiDue(joined([mark]), content, next).id, id);
  for (let d = 1; d <= 30; d += 1) assert.ok(!['choice-ahe-told', 'choice-ahe-spared'].includes(xinshiDue(joined([]), content, new Date(2026, 9, d, 12))?.id));
});

/* Old saves (proposal-D § 2 「旧存档里已经做过的」): the errand keeps its id. */
test('an old save that handed the old errand in is done: no fork, never offered again', () => {
  const s = at('dukou', { quests: { [ID]: { took: '2026-09-29', have: { 1: 1 }, done_at: done } } });
  assert.equal(row(s), undefined);
  assert.ok(!(look(at('fangshi', { quests: s.quests }), content, ctx).offers ?? []).some((o) => o.id === ID));
});

test('an old save mid-way (its count was 渡口\'s, at the old index 1): carried to the 渡口\'s step on load (`was_have`), its next step is the fork', () => {
  for (const place of ['fangshi', 'dukou']) {
    const s = taken(place, { quests: { [ID]: { took: '2026-09-29', have: { 1: 1 } } } });
    assert.deepEqual(s.quests[ID].have, { 0: 1 }, `${place}: the count moved, the choice's left unmet`);
    const r = row(s);
    assert.deepEqual(r.need.map((n) => [n.kind, n.have]), [['visit', 1], ['choose', 0]]);
    if (place === 'dukou') assert.deepEqual(r.fork.paths.map((p) => p.id), ['told', 'spared'], 'standing there: the fork, his answer as its ask');
    else assert.equal(r.go.place.id, 'dukou', 'elsewhere: one tap back to the fork');
    assert.equal(quest(radishes(s), content, ctx, { action: 'turn', id: ID }).result.refused, 'not-done', 'no hand-in before the fork');
  }
  const twice = migrate(taken('dukou', { quests: { [ID]: { took: '2026-09-29', have: { 1: 1 } } } }), content);
  assert.deepEqual(twice.quests[ID].have, { 0: 1 }, 'a second load moves nothing');
});

test('the old save mid-秘境 (mijing-kunzhen fixture: the errand open, its 令 held) still holds 渡口 on its 令', () => {
  const raw = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/mijing-kunzhen.json', import.meta.url), 'utf8'));
  assert.ok(raw.quests[ID] && !raw.quests[ID].done_at);
  assert.ok(raw.pass.places.includes('dukou'), 'the way back to 渡口 is on its 令');
  const s = migrate(raw, content);
  assert.ok(s.pass.places.includes('dukou'), 'loaded, its 令 still covers 渡口');
  assert.deepEqual(Object.keys(s.quests[ID].have ?? {}).filter((i) => i !== '0'), [], 'no count left at the choice');
});
