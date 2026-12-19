// 九节菖蒲 · 十年黄精 — 闵丹师's 差事 as a small story (D-1, task ycdjfRtrv4; Hanli 2026-12-17: one real choice, each path its own
// mark, 恩仇簿 line, last word and thing, the side not chosen gone for that save — proposal-D § 3 ①). Five beats (quests/guan.json
// `chain: jiujie`): 狼 → 黄精, the fork at 后山 → 看炉前的印 → 看炉 → 开炉. 〔撵它走〕 fights the macaque (仇, 闵丹师's 黄纸, 开炉's two
// 二转); 〔拿萝卜换〕 hands over two 萝卜 (恩, a 十年 黄精 crown into the 灵田, 开炉's pills all one-ringed). 银月's question after
// either is the next day's one (xinshi.json `after_mark`). An old save's step of the seven-step chain counts as its beat (`was`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { migrate, newState, threshold } from '../scripts/state.mjs';
import { look, quest, xinshi, xinshiDue } from '../scripts/rules.mjs';
import { advance } from '../scripts/rules/errands.mjs';
import { fieldOf, lingtianOpen } from '../scripts/rules/lingtian.mjs';

process.env.LINGJING_STAMINA_LIMIT = '0';
const content = loadContent();
const NOW = new Date('2026-11-12T12:00:00');
const ctx = { now: NOW, quests: [] };
const FORK = 'guan-jiujie-3', KAILU = 'guan-jiujie-6';
const done = NOW.toISOString();
const ROOTS = ['wood', 'water', 'fire', 'earth', 'metal'];
const at = (place, step, share, extra = {}) => {
  const s = { ...newState(content, 'zh', NOW), chapter: '00-zhuji', scene: '09-shenshi', place, ended: ['00-prologue', '00-waimen'],
    done_scenes: ['wm-yaoyuan', '09-futian', '09-dabi'], tier: 'qi', step, progress: 0, traits: ROOTS, stamina: 100, stamina_at: NOW.toISOString(), ...extra };
  s.progress = Math.floor(share * threshold(content, s));
  return s;
};
const must = (r) => { assert.ok(r.state, JSON.stringify(r.result)); return r; };
const row = (s, id = FORK) => look(s, content, ctx).book.find((b) => b.id === id);
const atFork = (extra = {}) => at('houshan', 7, 0.7, { quests: { 'guan-jiujie-1': { done_at: done }, [FORK]: { took: '2026-11-12', have: {} } }, ...extra });

test('the fork as data: at 后山, 撵它走 first (the old step\'s fight and pay), 拿萝卜换 second; the lint holds it', () => {
  const q = content.quests.find((x) => x.id === FORK);
  assert.equal(q.fork.at, 'houshan');
  assert.deepEqual(q.fork.paths.map((p) => [p.id, p.mark]), [['chase', 'jiujie-chased'], ['feed', 'jiujie-fed']]);
  assert.deepEqual(q.fork.paths[0].need, [{ kind: 'subdue', creature: 'mihou', n: 1 }]);
  assert.deepEqual(q.fork.paths[1].need, [{ kind: 'carry', item: 'luobo', n: 2 }]);
  assert.deepEqual(q.was, ['guan-jiujie-2']);
  assert.equal(content.items.items.find((i) => i.id === 'minshi-huangzhi').only, 'fork');
  for (const id of ['guan-jiujie-2', 'guan-jiujie-4']) assert.ok(!content.quests.some((x) => x.id === id), `${id} is gone`);
});

test('taken, the beat waits on the fork at 后山: the row carries it there, and nowhere else', () => {
  const r = row(atFork());
  assert.ok(r.fork?.ask.includes('猕猴'));
  assert.deepEqual(r.fork.paths.map((p) => p.label), ['撵它走', '拿萝卜换']);
  assert.equal(row(atFork({ place: 'yaoyuan' })).fork, undefined, 'at the 药园: the step says where');
});

test('撵它走: the mark and a 仇, the macaque fought; handed in with 闵丹师\'s 黄纸 and the old step\'s 修为; 4a follows', () => {
  let s = must(quest(atFork(), content, ctx, { action: 'choose', id: FORK, path: 'chase' })).state;
  assert.ok(s.marks.includes('jiujie-chased') && !s.marks.includes('jiujie-fed'));
  assert.deepEqual(s.ledger.at(-1).who, 'mihou');
  assert.equal(s.ledger.at(-1).kind, '仇');
  assert.ok(!s.quests[FORK].done_at, 'the fight is still to win');
  assert.equal(row(s).go?.does, 'fight', 'the next act is the macaque, here');
  s = structuredClone(s);
  const handed = advance(content, s, { kind: 'subdue', creature: 'mihou' }, ctx);
  assert.deepEqual(handed.map((h) => h.id), [FORK]);
  assert.match(handed[0].done, /黄纸/);
  assert.equal(handed[0].gives, '闵丹师的黄纸');
  assert.ok(handed[0].paid.progress > 0, 'the fight\'s path keeps the old step\'s size');
  assert.equal(s.bag['minshi-huangzhi'], 1);
  assert.equal(fieldOf(content, s).seeds['huangjing:1'] ?? 0, 0, 'no crown on this path');
});

test('拿萝卜换: the mark and an 恩; two 萝卜 handed over at the tap, a 十年 黄精 crown in the 灵田, no 修为', () => {
  let s = must(quest(atFork(), content, ctx, { action: 'choose', id: FORK, path: 'feed' })).state;
  assert.ok(s.marks.includes('jiujie-fed'));
  assert.equal(s.ledger.at(-1).kind, '恩');
  assert.equal(quest(s, content, ctx, { action: 'turn', id: FORK }).result.refused, 'not-done', 'no 萝卜 yet');
  s = { ...s, bag: { ...s.bag, luobo: 3 } };
  assert.equal(row(s).ready, true);
  assert.ok(!s.quests[FORK].done_at, 'a carry waits for his 交差');
  const r = must(quest(s, content, ctx, { action: 'turn', id: FORK }));
  assert.equal(r.state.bag.luobo, 1, 'two handed over');
  assert.equal(r.result.paid.progress, 0, 'the choice gives no 修为');
  assert.equal(r.result.paid.seed?.age, 1);
  assert.equal(fieldOf(content, r.state).seeds['huangjing:1'], 1, 'the crown, at 十年');
  assert.ok(!r.state.bag['minshi-huangzhi']);
  assert.equal(r.state.handed.at(-1).id, FORK);
  assert.equal(quest(r.state, content, ctx, { action: 'choose', id: FORK, path: 'chase' }).result.refused, 'already-done');
});

test('开炉 by the path taken: chased (or the old chain, no mark) two 二转; fed every pill one-ringed', () => {
  const kailu = (marks) => {
    const s = at('yaoyuan', 9, 0.65, { marks, quests: { [KAILU]: { took: '2026-11-12', have: { 0: 1 } } } });
    return must(quest(s, content, ctx, { action: 'turn', id: KAILU }));
  };
  for (const marks of [['jiujie-chased'], []]) {
    const r = kailu(marks);
    assert.equal(r.state.bag['qi-pill-2'], 2, JSON.stringify(marks));
    assert.ok(!r.state.bag['qi-pill']);
    assert.match(look(r.state, content, ctx).handed.at(-1).done, /两颗是两道/);
  }
  const fed = kailu(['jiujie-fed']);
  assert.equal(fed.state.bag['qi-pill'], 2);
  assert.ok(!fed.state.bag['qi-pill-2']);
  assert.match(look(fed.state, content, ctx).handed.at(-1).done, /颗颗一道纹/);
  assert.equal(quest(at('yaoyuan', 9, 0.65, { marks: ['jiujie-fed'], quests: { [KAILU]: { took: '2026-11-12', have: {} } } }), content, ctx, { action: 'info', id: KAILU }).result.gives, '聚气丹 ×2', 'the hand-in names the fed path\'s pills, two');
});

test('银月\'s question after the choice: the next new day\'s one, never drawn from the pool, asked once', () => {
  const joined = (marks) => ({ ...at('houshan', 7, 0.7, { marks }), companion: { joined: '2026-09-29' } });
  const next = new Date('2026-11-13T12:00:00');
  assert.equal(xinshiDue(joined(['jiujie-fed']), content, next).id, 'choice-jiujie-fed');
  assert.equal(xinshiDue(joined(['jiujie-chased']), content, next).id, 'choice-jiujie-chased');
  // Without the mark it is never drawn, whatever the day.
  for (let d = 1; d <= 30; d += 1) assert.ok(!xinshiDue(joined([]), content, new Date(2026, 10, d, 12)).id.startsWith('choice-'));
  // Today's question already pinned: the one-a-day rule holds; the choice's comes the day after.
  const pinned = { ...joined(['jiujie-fed']), xinshi: { day: '2026-11-13', id: 'life-01', done: true, asked: ['life-01'] } };
  assert.equal(xinshiDue(pinned, content, next), null);
  assert.equal(xinshiDue(pinned, content, new Date('2026-11-14T12:00:00')).id, 'choice-jiujie-fed');
  const answered = xinshi(joined(['jiujie-fed']), content, { ...ctx, now: next }, { action: 'answer', id: 'choice-jiujie-fed', answer: '它饿' });
  assert.equal(answered.result.ok, true);
  assert.notEqual(xinshiDue(answered.state, content, new Date('2026-11-14T12:00:00'))?.id, 'choice-jiujie-fed');
});

/* Old saves (proposal-D § 2 「旧存档里已经做过的」): a fixture save walked on the seven-step chain, read through migrate. */
const FIXTURE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/zhuji-cliff.json', import.meta.url), 'utf8'));
// Stood at 09-shenshi (古八, after 09-dabi opens the chain), as tests/chain-errand.test.mjs stands its saves.
const oldSave = (quests, extra = {}) => migrate({ ...FIXTURE, scene: '09-shenshi', place: 'houshan', done_scenes: [...FIXTURE.done_scenes, '09-futian', '09-dabi'], quests, ...extra }, content);

test('an old save at the old step 3 (捉虫 done, 黄精 open) meets the fork', () => {
  const s = oldSave({ 'guan-jiujie-1': { took: '2026-11-10', have: { 0: 1 }, done_at: done }, 'guan-jiujie-2': { took: '2026-11-12', have: { 0: 1 }, done_at: done }, [FORK]: { took: '2026-11-12', have: {} } });
  assert.deepEqual(Object.keys(s.quests).sort(), ['guan-jiujie-1', 'guan-jiujie-2', FORK], 'a done old step stays for the record');
  assert.deepEqual(row(s).fork.paths.map((p) => p.id), ['chase', 'feed']);
});

test('his old step 3 open with a stale count (the old fight, need 0 — now the choice): no hand-in before the fork, the fight still asked after it', () => {
  const s = oldSave({ 'guan-jiujie-1': { took: '2026-11-10', have: { 0: 1 }, done_at: done }, 'guan-jiujie-2': { took: '2026-11-12', have: { 0: 1 }, done_at: done }, [FORK]: { took: '2026-11-12', have: { 0: 1 } } });
  assert.deepEqual(row(s).fork.paths.map((p) => p.id), ['chase', 'feed'], 'the fork is met');
  assert.equal(quest(s, content, ctx, { action: 'turn', id: FORK }).result.refused, 'not-done', 'no hand-in with no mark');
  const c = must(quest(s, content, ctx, { action: 'choose', id: FORK, path: 'chase' })).state;
  const r = quest(c, content, ctx, { action: 'turn', id: FORK }).result;
  assert.equal(r.refused, 'not-done', 'chosen, the macaque is still to be fought');
  assert.deepEqual(r.need.map((n) => [n.kind, n.have]), [['choose', 1], ['subdue', 0]], 'the old count does not stand for the fight');
});

test('the 芦头 always has a field to go to: the 灵田 opens (外门) before the chain does (古八)', () => {
  const opensAfter = content.quests.find((q) => q.id === 'guan-jiujie-1').opens.done;
  assert.equal(content.lingtian.after, 'wm-yaoyuan');
  assert.ok(FIXTURE.done_scenes.includes(content.lingtian.after) && !FIXTURE.done_scenes.includes(opensAfter), 'his save had the field before the chain opened');
  assert.ok(lingtianOpen(content, oldSave({})), 'open on his save');
});

test('an old save holding a retired step open has the beat after it instead — no slot kept by a step with nothing to do', () => {
  const s2 = oldSave({ 'guan-jiujie-1': { done_at: done }, 'guan-jiujie-2': { took: '2026-11-11', have: {} } });
  assert.ok(!s2.quests['guan-jiujie-2']);
  assert.deepEqual(s2.quests[FORK], { took: '2026-11-11', have: {} });
  const s4 = oldSave({ 'guan-jiujie-1': { done_at: done }, 'guan-jiujie-2': { done_at: done }, [FORK]: { done_at: done }, 'guan-jiujie-4': { took: '2026-11-12', have: {} } });
  assert.ok(!s4.quests['guan-jiujie-4']);
  assert.ok(s4.quests['guan-jiujie-4a'] && !s4.quests['guan-jiujie-4a'].done_at);
  assert.equal(look(s4, content, ctx).book.length, 1, 'one row: the seal\'s beat');
  // A second read writes nothing more.
  assert.deepEqual(migrate(s4, content).quests, s4.quests);
});

test('an old save past the old step 3 (fought the macaque, no mark): no fork, the seal\'s beat offered, 开炉 the old way', () => {
  const s = oldSave({ 'guan-jiujie-1': { done_at: done }, 'guan-jiujie-2': { done_at: done }, [FORK]: { done_at: done }, 'guan-jiujie-4': { done_at: done } },
    { place: 'jiangtang', tier: 'qi', step: 8, progress: 0 });
  s.progress = Math.floor(0.6 * threshold(content, s));
  assert.equal(row(s), undefined, 'the fork\'s beat is done: no row, no fork');
  assert.ok((look(s, content, ctx).offers ?? []).some((o) => o.id === 'guan-jiujie-4a'), '褚先生 offers the seal\'s beat');
});
