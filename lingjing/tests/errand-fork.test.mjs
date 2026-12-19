// A 差事 as a small story with ONE real choice (Hanli 2026-12-17; ~/.cache proposal-D § 4, D-0): a quest's `fork` waits for
// `quest choose` where it stands; the path taken writes its mark and its 恩仇簿 line the way a scene's exit does (rules/ledger.mjs
// writeChoice), its steps and pay are the path's (rules/errands.mjs errandNow), and the side not chosen is gone for that save.
// The sample is 柳湾's 夜里哭的鱼 (quests/ji.json): drive the renyu back (a fight, the old errand's pay, 一网干鱼) or follow the
// crying (the choice is the play: 人鱼鳞, no 修为).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent, lint } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, quest } from '../scripts/rules.mjs';
import { advance, modelErrand } from '../scripts/rules/errands.mjs';

process.env.LINGJING_STAMINA_LIMIT ??= '1';
const content = loadContent();
const NOW = new Date('2026-10-08T10:00:00+08:00');
const ctx = { now: NOW, quests: [] };
const ID = 'ji-liuwan-renyu';
const jiScenes = Object.keys(content.chapters['01-ji'].scenes);
const at = (place, extra = {}) => ({
  ...newState(content, 'zh', NOW), chapter: '01-ji', scene: null, place, tier: 'qi', step: 3, progress: 0, wealth: 10,
  traits: ['wood', 'fire'], ended: ['00-prologue', '00-waimen', '00-zhuji', '01-ji'], done_scenes: jiScenes,
  stamina: 100, stamina_at: NOW.toISOString(), ...extra,
});
const must = (r) => { assert.ok(r.state, JSON.stringify(r.result)); return r; };
const row = (s) => look(s, content, ctx).book.find((b) => b.id === ID);
const taken = () => must(quest(at('liuwan'), content, ctx, { action: 'take', id: ID })).state;

test('taken, the errand waits on its fork: the row carries the moment and its two paths, and nothing is promised yet', () => {
  const r = row(taken());
  assert.equal(r.ready, false, 'an unchosen fork is never ready');
  assert.ok(r.fork?.ask.includes('哭声'), 'the moment\'s words');
  assert.deepEqual(r.fork.paths.map((p) => p.id), ['drive', 'follow']);
  assert.deepEqual(r.fork.paths.map((p) => p.label), ['赶它回深水', '顺着哭声找']);
  assert.equal(r.go?.does, 'choose', 'the one next act is the choice');
  assert.equal(r.pays, null, 'no pay before the choice');
  // Away from 柳湾 the step says where it is taken, and the row carries no fork to tap.
  const away = row({ ...taken(), place: 'ye' });
  assert.equal(away.fork, undefined);
  assert.match(away.steps[0].text, /柳湾/);
});

test('choose is refused untaken, elsewhere, or for a path that is not there', () => {
  assert.equal(quest(at('liuwan'), content, ctx, { action: 'choose', id: ID, path: 'follow' }).result.refused, 'not-taken');
  assert.equal(quest({ ...taken(), place: 'ye' }, content, ctx, { action: 'choose', id: ID, path: 'follow' }).result.refused, 'not-here');
  assert.equal(quest(taken(), content, ctx, { action: 'choose', id: ID, path: 'both' }).result.refused, 'unknown-path');
  assert.equal(quest(taken(), content, ctx, { action: 'choose', id: 'xu-sun-charm', path: 'x' }).result.refused, 'no-fork');
});

test('follow the crying: the mark and an 恩 written, handed in at once with its own thing and no 修为', () => {
  const r = must(quest(taken(), content, ctx, { action: 'choose', id: ID, path: 'follow' }));
  const s = r.state;
  assert.equal(r.result.chose, 'follow');
  assert.ok(s.marks.includes('renyu-freed') && !s.marks.includes('renyu-driven'));
  assert.ok(s.mark_days['renyu-freed'], 'dated, as a story exit\'s mark');
  assert.deepEqual(r.result.ledger.map((e) => [e.who, e.kind]), [['renyu', '恩']]);
  assert.ok(s.quests[ID].done_at, 'nothing more to do: handed in');
  assert.equal(r.result.handed[0].id, ID);
  assert.match(r.result.handed[0].done, /旧船/, 'the path\'s own last word');
  assert.equal(s.bag['renyu-lin'], 1, '人鱼鳞: only this path gives it');
  assert.ok(!s.bag['gan-yu']);
  assert.equal(r.result.handed[0].paid.progress, 0, 'the choice itself gives no 修为');
  assert.equal(quest(s, content, ctx, { action: 'choose', id: ID, path: 'drive' }).result.refused, 'already-done');
});

test('drive it back: the fight is the path\'s step; a drop and a retake never open the fork again', () => {
  let s = must(quest(taken(), content, ctx, { action: 'choose', id: ID, path: 'drive' })).state;
  assert.ok(s.marks.includes('renyu-driven'));
  assert.equal(s.ledger.at(-1).kind, '仇');
  assert.ok(!s.quests[ID].done_at, 'the fight is still to win');
  const r = row(s);
  assert.equal(r.fork, undefined, 'chosen: no fork on the row');
  assert.deepEqual(r.steps.map((x) => x.done), [true, false]);
  assert.match(r.steps[0].text, /赶它回深水/, 'the choice reads as the path taken');
  // Dropped and taken again: the path is still the one held by the mark.
  s = must(quest(s, content, ctx, { action: 'drop', id: ID })).state;
  s = must(quest(s, content, ctx, { action: 'take', id: ID })).state;
  assert.equal(row(s).fork, undefined);
  assert.deepEqual(quest(s, content, ctx, { action: 'choose', id: ID, path: 'follow' }).result, { ok: false, refused: 'already-chosen', say: null, path: 'drive' });
  // The renyu subdued: handed in with the old errand's pay and its own thing.
  const handed = advance(content, s, { kind: 'subdue', creature: 'renyu' }, ctx);
  assert.equal(handed[0]?.id, ID);
  assert.match(handed[0].done, /决决水/);
  assert.ok(handed[0].paid.progress > 0, 'the fight path keeps the errand\'s 修为');
  assert.equal(s.bag['gan-yu'], 1);
  assert.ok(!s.bag['renyu-lin'], 'the other side is gone for this save');
});

test('the pacing model and the numbers report play a fork\'s first path — the old errand\'s play and pay', () => {
  const q = modelErrand(content.quests.find((x) => x.id === ID));
  assert.deepEqual(q.need.map((n) => n.kind), ['choose', 'subdue']);
  assert.equal(q.grant.units, 20);
  assert.equal(q.work, 'cultivation');
});

test('lint: a fork is 2–3 paths, each with its own mark, a ledger line and a thing only it gives', () => {
  const sample = content.quests.find((x) => x.id === ID);
  const broken = structuredClone(sample);
  broken.grant = { table: 'quest', units: 1 };
  broken.fork.paths[1].mark = broken.fork.paths[0].mark;
  broken.fork.paths[1].ledger = [];
  broken.fork.paths[1].grant = { table: 'quest', item: 'gan-yu' };
  const problems = lint({ ...content, quests: content.quests.map((x) => (x.id === ID ? broken : x)) }).filter((p) => p.includes(ID) || p.includes('fork'));
  const has = (re) => assert.ok(problems.some((p) => re.test(p)), `${re}: ${problems.join(' | ')}`);
  has(/the quest's grant is its paths'/);
  has(/mark renyu-driven is written elsewhere too/);
  has(/follow: writes an 恩仇簿 line/);
  has(/drive: gives a thing only it gives/);
  has(/item renyu-lin: only: fork — given by 0 fork paths/);
  has(/item gan-yu: only: fork — given by 2 fork paths/);
  const one = structuredClone(sample);
  one.fork.paths = [one.fork.paths[0]];
  assert.ok(lint({ ...content, quests: content.quests.map((x) => (x.id === ID ? one : x)) }).some((p) => /has 1 paths/.test(p)));
  // …and a fork-only thing named anywhere else (a shelf, a drop, another errand) fails.
  const sold = { ...content, items: { ...content.items, items: content.items.items.map((i) => (i.id === 'gan-yu' ? { ...i, sold: ['冀'] } : i)) } };
  assert.ok(lint(sold).some((p) => /gan-yu: only: fork — on no shelf/.test(p)));
});

test('the Mac\'s 事 book draws the fork as one button a path, each `quest choose` — and none once chosen', async () => {
  const { WORDS, bookPopHtml } = await import('../scripts/cards.js');
  const page = (s) => ({ look: look(s, content, ctx), lang: 'zh', words: WORDS.zh, qi: { st: 'full' } });
  const html = bookPopHtml(page(taken()));
  for (const [path, label] of [['drive', '赶它回深水'], ['follow', '顺着哭声找']]) assert.match(html, new RegExp(`data-choose="${ID}" data-path="${path}">${label}<`));
  assert.match(html, /浅滩上的哭声又起来/, 'the moment under the steps');
  const chosen = must(quest(taken(), content, ctx, { action: 'choose', id: ID, path: 'drive' })).state;
  assert.doesNotMatch(bookPopHtml(page(chosen)), /data-choose=/);
});
