// 秦雁 · 崖顶比剑 — 秦雁's own 差事 as a small story (D-5, task 2qdNPdCgSf; Hanli 2026-12-17: one real choice, each path its own
// mark, 恩仇簿 line, last word and thing, the side not chosen gone for that save — proposal-D § 3: 「秦雁崖顶比剑，用剑赢她，还是用
// 两家都是猎户的那一手，给一张出处是秦雁的牌」). Two beats in one errand (quests/guan.json guan-qinyan-yading): she waits at 后山崖顶
// → the fork there at sundown. 〔拔剑，赢她〕 is a 格斗 with 秦雁 herself (tasks/h09.json houshan-qinyan: her rungs of the disciples'
// ladder, by his realm; it pays as a board does): 诺·秦雁 and the card 回雁. 〔不拔剑，等风掉头〕 is the choice alone: 恩·秦雁 and the card 先看风, no 修为.
// 银月's question after each is the next day's (xinshi.json `after_mark`). Old saves: the retired 九节 step 4 (秦雁问剑) stays
// guan-jiujie-4a's `was`; a save that played it meets this story at the 崖顶 like any other.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { migrate, newState, threshold } from '../scripts/state.mjs';
import { look, quest, task, win, xinshiDue } from '../scripts/rules.mjs';
import { advance } from '../scripts/rules/errands.mjs';
import { seriesDeal } from '../scripts/rules/series.mjs';
import { kaceBrief, whereOf } from '../scripts/rules/cards.mjs';
import { pinOf } from '../scripts/rules/pin.mjs';
import { whenceLine } from '../scripts/card-reveal.js';

process.env.LINGJING_STAMINA_LIMIT = '0';
const content = loadContent();
const NOW = new Date('2026-11-20T12:00:00');
const ctx = { now: NOW, quests: [] };
const ID = 'guan-qinyan-yading', BOARD = 'houshan-qinyan', FORK3 = 'guan-jiujie-3';
const done = NOW.toISOString();
const ROOTS = ['wood', 'water', 'fire', 'earth', 'metal'];
const must = (r) => { assert.ok(r.state, JSON.stringify(r.result)); return r; };
/* 古八, the 九节 chain at its 黄精 fork behind him, 八层 at a share. */
const at = (place, share = 0.7, extra = {}) => {
  const s = { ...newState(content, 'zh', NOW), chapter: '00-zhuji', scene: '09-shenshi', place, ended: ['00-prologue', '00-waimen'],
    done_scenes: ['wm-yaoyuan', '09-futian', '09-dabi'], tier: 'qi', step: 8, progress: 0, traits: ROOTS, stamina: 100, stamina_at: done,
    quests: { 'guan-jiujie-1': { done_at: done }, [FORK3]: { done_at: done } }, marks: ['jiujie-chased'], ...extra };
  s.progress = Math.floor(share * threshold(content, s));
  return s;
};
const taken = (place = 'houshan', extra = {}) => { const s = at(place, 0.7, extra); s.quests = { ...s.quests, [ID]: { took: '2026-11-20', have: {} } }; return s; };
const row = (s) => look(s, content, ctx).book.find((b) => b.id === ID);
const offered = (s) => (look(s, content, ctx).offers ?? []).some((o) => o.id === ID);
const choose = (s, path) => quest(s, content, ctx, { action: 'choose', id: ID, path });
const q = content.quests.find((x) => x.id === ID);

test('the fork as data: at the 崖顶, 拔剑 first (the 格斗, so the model plays it), 等风掉头 second; each its own card from 秦雁', () => {
  assert.equal(q.from.place, 'houshan');
  assert.equal(q.from.person, 'neimen-shijie');
  assert.equal(q.fork.at, 'houshan');
  assert.deepEqual(q.fork.paths.map((p) => [p.id, p.mark, p.grant.card]), [['sword', 'qinyan-jian', 'huiyan'], ['wind', 'qinyan-feng', 'xiankanfeng']]);
  assert.deepEqual(q.fork.paths[0].need.map((n) => [n.kind, n.task, n.at]), [['board', BOARD, 'houshan']]);
  assert.equal(q.fork.paths[1].need, undefined, 'the hunter\'s move is the choice itself: no small game');
  assert.deepEqual(q.need, []);
  assert.equal(q.opens.after, FORK3);
  assert.equal(content.tasks.tasks.find((t) => t.id === BOARD).who, 'qinyan');
  assert.ok(!content.quests.some((x) => x.id === 'guan-jiujie-4'), 'the old step stays retired');
  assert.deepEqual(content.quests.find((x) => x.id === 'guan-jiujie-4a').was, ['guan-jiujie-4'], 'held open, the old step is still the 九节 chain\'s next beat');
});

test('offered by 秦雁 at the 崖顶 once the 黄精 fork is behind him and 八层 is 65% full — not before, not at the 山门', () => {
  assert.ok(offered(at('houshan', 0.66)));
  assert.ok(!offered(at('houshan', 0.6)), '八层 under 65%');
  assert.ok(!offered(at('shanmen', 0.7)), 'she waits on the cliff, not at the gate');
  const before = at('houshan', 0.7);
  before.quests = { 'guan-jiujie-1': { done_at: done }, [FORK3]: { took: '2026-11-19', have: {} } };
  assert.ok(!offered(before), 'the 黄精 fork still open');
});

test('taken, the beat waits on the fork at the 崖顶: both paths there; elsewhere the step says where', () => {
  const r = row(taken());
  assert.match(r.fork.ask, /风要掉头/);
  assert.deepEqual(r.fork.paths.map((p) => p.label), ['拔剑，赢她', '不拔剑，等风掉头']);
  const away = row(taken('yaoyuan'));
  assert.equal(away.fork, undefined);
  assert.match(away.steps[0].text, /崖顶/);
});

test('拔剑: the mark and a 诺; 秦雁 herself dealt at the 崖顶 by his realm; won, the bout pays as a 格斗 board does and the hand-in there gives 回雁 alone', () => {
  let s = must(choose(taken(), 'sword')).state;
  assert.ok(s.marks.includes('qinyan-jian') && !s.marks.includes('qinyan-feng'));
  const nuo = s.ledger.at(-1);
  assert.deepEqual([nuo.who, nuo.kind, nuo.kept], ['neimen-shijie', '诺', undefined], 'her word, open');
  assert.ok(!s.quests[ID].done_at, 'the bout is still to win');
  assert.match(row(s).steps[1].text, /崖顶跟秦雁比一场剑/);
  // The board stands here for the errand, and deals one of her rungs at his realm (八层: 练气大).
  const deal = seriesDeal(content, s, content.tasks.tasks.find((t) => t.id === BOARD), NOW);
  const L = content.games.games.find((g) => g.task === 'qiecuo').levels.find((l) => l.id === deal.lv);
  assert.equal(L.who, 'qinyan', deal.lv);
  assert.equal(deal.levels[0].title.zh, '过招 · 崖顶', 'titled by its task');
  const won = must(win(s, content, ctx, { id: BOARD, stars: 3 }));
  const fin = must(task(won.state, content, ctx, { action: 'done', id: BOARD }));
  s = fin.state;
  assert.ok(s.quests[ID].done_at, JSON.stringify(fin.result));
  const h = fin.result.handed.find((x) => x.id === ID);
  assert.ok(fin.result.paid.progress > 0, 'the bout pays its play pay, as any 格斗 board');
  assert.equal(h.paid.progress, 0, 'the path adds no 修为: its pay is the card');
  assert.match(h.done, /这一招叫回雁/);
  assert.equal(h.gives, '回雁', 'the hand-in names the card');
  assert.ok(s.cards.includes('huiyan') && !s.cards.includes('xiankanfeng'));
  assert.equal(choose(s, 'wind').result.refused, 'already-done');
});

test('拔剑 held open past her rungs (筑基中, 筑基后): her highest rung, replayed — the bout is won, 回雁 handed in, the ladder untouched', () => {
  for (const step of [4, 7]) {
    let s = must(choose(taken(), 'sword')).state;
    s = { ...s, tier: 'foundation', step, progress: 0, series: { fighter: { seen: ['qiecuo-qinyan', 'qiecuo-qinyan-lei'] } } };
    const deal = seriesDeal(content, s, content.tasks.tasks.find((t) => t.id === BOARD), NOW);
    assert.equal(deal.lv, 'qiecuo-qinyan-lei', `筑基 ${step}: her top rung, never nothing`);
    const won = must(win(s, content, ctx, { id: BOARD, stars: 3 }));
    const fin = must(task(won.state, content, ctx, { action: 'done', id: BOARD }));
    assert.ok(fin.state.quests[ID].done_at, `筑基 ${step}: ${JSON.stringify(fin.result)}`);
    assert.equal(fin.result.handed.find((x) => x.id === ID).gives, '回雁');
    assert.ok(fin.state.cards.includes('huiyan'));
    assert.deepEqual(fin.state.series, s.series, 'a replay writes no new mark in the series');
  }
});

test('等风掉头: handed in at once, no small game — the 恩, the card 先看风, no 修为; the sword is gone for this save', () => {
  const r = must(choose(taken(), 'wind'));
  const s = r.state;
  assert.ok(s.marks.includes('qinyan-feng'));
  const en = s.ledger.at(-1);
  assert.deepEqual([en.who, en.kind], ['neimen-shijie', '恩']);
  assert.ok(s.quests[ID].done_at, 'nothing left to do: handed in where she stands');
  const h = r.result.handed.find((x) => x.id === ID);
  assert.match(h.done, /算你爹赢我爹/);
  assert.equal(h.paid.progress, 0, 'the choice gives no 修为');
  assert.equal(h.gives, '先看风');
  assert.ok(s.cards.includes('xiankanfeng') && !s.cards.includes('huiyan'));
  // retaken after a drop is impossible (done); and a save that chose and dropped never reopens the fork (D-0)
  const dropped = { ...structuredClone(s), quests: { ...s.quests, [ID]: { took: '2026-11-20', have: {} } } };
  assert.equal(choose(dropped, 'sword').result.refused, 'already-chosen');
});

test('the two cards: each from 秦雁 alone (an errand\'s 出处), 银 in the 卡册, said plainly when they are gained', () => {
  for (const id of ['huiyan', 'xiankanfeng']) {
    const c = content.cards.cards.find((x) => x.id === id);
    assert.deepEqual(c.from.map((f) => [f.kind, f.quest]), [['errand', ID]]);
    assert.equal(pinOf(content, c), 'yin');
    assert.equal(whereOf(content, c, 'zh'), '差事 · 得自秦雁');
    assert.equal(whenceLine(c.from[0], { lang: 'zh' }), '得自秦雁');
  }
  const kace = kaceBrief(content, { ...at('houshan'), cards: ['huiyan'] });
  assert.ok(kace.cards.find((c) => c.id === 'huiyan').held);
  assert.ok(!kace.cards.find((c) => c.id === 'xiankanfeng').held, 'the side not chosen shows, unheld');
});

test('银月\'s question after each path: the next new day\'s one, never drawn without the mark', () => {
  const joined = (marks) => ({ ...at('houshan'), marks, companion: { joined: '2026-09-29' }, xinshi: {} });
  const next = new Date('2026-11-21T12:00:00');
  assert.equal(xinshiDue(joined(['qinyan-jian']), content, next).id, 'choice-qinyan-jian');
  assert.equal(xinshiDue(joined(['qinyan-feng']), content, next).id, 'choice-qinyan-feng');
  for (let d = 1; d <= 30; d += 1) assert.ok(!['choice-qinyan-jian', 'choice-qinyan-feng'].includes(xinshiDue(joined([]), content, new Date(2026, 10, d, 12))?.id));
});

/* Old saves, on the zhuji-cliff fixture (古八, 后山崖顶, 八层): the retired 秦雁问剑 (guan-jiujie-4) done or held open. */
const FIXTURE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/zhuji-cliff.json', import.meta.url), 'utf8'));
const oldSave = (quests) => {
  const s = migrate({ ...FIXTURE, scene: '09-shenshi', place: 'houshan', done_scenes: [...FIXTURE.done_scenes, '09-futian', '09-dabi'], quests }, content);
  s.progress = Math.floor(0.7 * threshold(content, s));
  return s;
};
const past3 = { 'guan-jiujie-1': { done_at: done }, 'guan-jiujie-2': { done_at: done }, [FORK3]: { done_at: done } };

test('an old save that played 秦雁问剑 (done at the 山门): the record kept, the story met at the 崖顶 as its next month — no 山门 step again', () => {
  const s = oldSave({ ...past3, 'guan-jiujie-4': { done_at: done } });
  assert.ok(s.quests['guan-jiujie-4'].done_at, 'a done old step stays for the record');
  assert.ok(offered(s), '秦雁 waits on the cliff');
  assert.ok(!offered({ ...s, place: 'shanmen' }));
  const r = must(choose(must(quest(s, content, ctx, { action: 'take', id: ID })).state, 'wind'));
  assert.ok(r.state.quests[ID].done_at);
});

test('an old save holding 秦雁问剑 open: the 九节 chain\'s next beat (4a) takes its place, and 秦雁\'s story is offered beside it', () => {
  const s = oldSave({ ...past3, 'guan-jiujie-4': { took: '2026-11-12', have: {} } });
  assert.ok(!s.quests['guan-jiujie-4']);
  assert.ok(s.quests['guan-jiujie-4a'] && !s.quests['guan-jiujie-4a'].done_at);
  assert.ok(offered(s));
  assert.deepEqual(migrate(s, content).quests, s.quests, 'a second read writes nothing more');
});
