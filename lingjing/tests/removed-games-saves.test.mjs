// 象棋 · 拼图 · 五子棋 · 华容道 left 灵境 with every use (Hanli 2026-12-16: 「全删」). A save made before holds their tasks,
// wins, stars, plays, a kept win, errands of theirs in the book and a 秘境 room dealing one: it must load without error and
// ignore them — nothing paid, nothing shown, no verb thrown on them (state.mjs fitWorld; rules/tasks.mjs, rules/errands.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { fitWorld, migrate, newState } from '../scripts/state.mjs';
import { look, playTo, quest, task, win } from '../scripts/rules.mjs';
import { VERBS } from '../scripts/rules/verbs.mjs';

const content = loadContent();
const NOW = new Date('2026-10-27T07:00:00-03:00');
const ctx = () => ({ now: NOW, quests: [] });
const raw = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/zhishi-09year.json', import.meta.url), 'utf8'));
const iso = NOW.toISOString();

// The last cleanup (2026-12-16): the four boards only 观里的事 dealt, and the fields of machinery no place uses any more.
const LAST_CLEANUP = ['jingtai-tiaoshui-gu', 'danfang-nianyao-gu', 'jiangtang-shifa', 'xunshan-songxin'];
const GAMES = ['xiangqi', 'pintu', 'wuziqi', 'huarong'];
const TASKS = ['xiangqi', 'pintu', 'wuziqi', 'huarong', 'qiyu-pintu', 'qiyu-qiqiao', 'qiyu-wuziqi', 'qiyu-huarong', 'mijing-huarong', 'mijing-zhen-wuziqi',
  'mijing-zhen-xiangqi', 'mijing-jiguan-pintu', 'mijing-jiguan-huarong', 'shishi-sibi', 'qiyu-sadou', ...LAST_CLEANUP];
const ERRANDS = ['xu-waimen-roof', 'guan-fantang-zhengti', 'guan-zhishi-ledger', 'guan-cangjing-shai', 'xu-dushu-boat', 'ji-liu-boat'];
const GONE = [...GAMES, ...TASKS, ...ERRANDS];

/* The save as it was before: done and offered tasks of the four games, their wins and stars, a kept win, plays and a pool win
   of theirs, and their errands held in the book (one of them handed in long ago). */
function oldSave() {
  const s = structuredClone(raw.state ?? raw);
  s.tasks = { ...s.tasks, ...Object.fromEntries(TASKS.map((id, i) => [id, i % 2 ? { status: 'offered' } : { status: 'done', period: 'once', done_at: iso }])) };
  s.wins = { ...s.wins, ...Object.fromEntries(TASKS.map(id => [id, iso])) };
  s.stars = { ...s.stars, wuziqi: 3, huarong: 2 };
  s.plays = { day: '2026-10-27', ids: { pintu: 1, huarong: 2 } };
  s.pool_won = { ...s.pool_won, huarong: iso, pintu: iso };
  s.quests = { ...s.quests, ...Object.fromEntries(ERRANDS.map((id, i) => [id, i < 2 ? { took: '2026-10-27', have: {} } : { took: '2026-10-20', done_at: iso }])) };
  return s;
}
const load = () => fitWorld(migrate(oldSave()), content);

test('a save holding the four games\' tasks, wins and errands loads and looks without error, showing none of them', () => {
  const s = load();
  const l = look(s, content, ctx());
  assert.equal(l.ok, true);
  const shown = JSON.stringify({ tasks: l.tasks, book: l.book, offers: l.offers, tray: l.tray, home: l.home, stage: l.stage });
  for (const id of GONE) assert.ok(!shown.includes(`"${id}"`), `${id}: nothing of it is shown`);
  // What was offered and never done is let go; what was done stays on the record.
  for (const id of TASKS.filter((_, i) => i % 2)) assert.equal(s.tasks[id], undefined, `${id}: let go`);
  for (const id of TASKS.filter((_, i) => !(i % 2))) assert.equal(s.tasks[id]?.status, 'done', `${id}: stays done`);
});

test('verbs on a removed game or errand refuse, never throw, and pay nothing', () => {
  const s = load(), before = JSON.stringify(s);
  for (const id of TASKS) {
    for (const act of ['done', 'lost', 'skip']) {
      const r = task(s, content, ctx(), { action: act, id });
      assert.equal(r.result.ok, false, `${id} ${act}: refused`);
    }
    assert.equal(win(s, content, ctx(), { id }).result.ok, false, `${id}: a win is refused`);
  }
  for (const id of ERRANDS) for (const action of ['take', 'turn', 'drop']) assert.equal(quest(s, content, ctx(), { action, id }).result.ok, false, `${id} ${action}: refused`);
  assert.equal(JSON.stringify(s), before, 'the save is untouched');
});

test('a 秘境 run begun before, standing in a room that deals a removed board, loads and looks; the room can be left', () => {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  let base;
  try { base = playTo(content, newState(content, 'zh', NOW), 'wm-yaban', { now: NOW }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  base.place = 'shimen';
  base.bag[content.mijing.key] = 3;
  const entered = VERBS.mijing(base, content, ctx(), { action: 'enter', tier: 1, seed: 'old-run' });
  assert.ok(entered.result.ok, JSON.stringify(entered.result));
  const s = structuredClone(entered.state), r = s.mijing.run;
  // The way into a play room whose board is a removed game's (as a run begun before the cut holds it).
  r.at = '1a'; r.room = { id: '1a', kind: 'yao', phase: 'done' }; r.done = ['1a'];
  r.map.layers[1][0] = { ...r.map.layers[1][0], id: '2a', kind: 'yue', deal: 'huarong' };
  r.map.ways['1a'] = ['2a'];
  const went = VERBS.mijing(s, content, ctx(), { action: 'go', room: '2a' });
  const inRoom = structuredClone(went.state ?? s);
  inRoom.mijing.run.room = { ...inRoom.mijing.run.room, id: '2a', kind: 'yue', phase: 'play', board: { task: 'mijing-huarong', lv: 'x' } };
  const loaded = fitWorld(migrate(inRoom), content);
  const l = look(loaded, content, ctx());
  assert.equal(l.ok, true);
  assert.ok(!(l.tasks ?? []).some(t => GONE.includes(t.id)), 'its board is not offered');
  assert.equal(task(loaded, content, ctx(), { action: 'done', id: 'mijing-huarong' }).result.ok, false, 'the board cannot be handed in');
  const out = VERBS.mijing(loaded, content, ctx(), { action: 'leave' });
  assert.ok(out.result.ok === true || typeof out.result.refused === 'string', JSON.stringify(out.result).slice(0, 200));
});

test('a save holding fields of machinery that is gone loads and looks: `happen`, a pooled board\'s day, a room\'s `knob`, a series climb', () => {
  const s = oldSave();
  s.happen = { at: { 'shanmen-yanwu': iso }, games: { 'jiangtang-shifa': iso }, kinds: { zhazhai: iso }, last: 'jiangtang-shifa' };
  s.climb = { dash: 3, chaifang: 2, wuziqi: 4 };
  s.series = { ...(s.series ?? {}), huarong: { seen: ['pintu-r0'] }, dash: { seen: ['shanmen-1'] } };
  const loaded = fitWorld(migrate(s), content);
  assert.equal(look(loaded, content, ctx()).ok, true);
  assert.deepEqual(fitWorld(loaded, content).series, loaded.series, 'loaded once, the same again');
});
