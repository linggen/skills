// The games' ladders in the 小游戏抽屉 (rules/ladder.mjs; Hanli 2026-12-15: 「抽屉应该从大部分小游戏里抽取…只有少数不进抽屉」; 心魔 first,
// 2026-12-09: 「Should 心魔 go into the drawer? yes」). 心魔 stands for them all: the shadow his realm deals on 格斗's board — the
// 心魔 series' level (rules/series.mjs levelFor) — played as a practice board is: 体力, ✕, the play pay (one function, playpay.mjs
// playGrant via lines.mjs boardGrant), nothing in the story moves. The 秘境's 心魔 room is the room's: a run standing in it is
// never settled by, nor settles, the round. The first test holds the list to pools.json `drawer.ladders`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look } from '../scripts/rules.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { VERBS } from '../scripts/rules/verbs.mjs';
import { drawerEntries } from '../scripts/rules/drawer.mjs';
import { gameOfKind } from '../scripts/rules/drawer-games.mjs';
import { levelFor } from '../scripts/rules/series.mjs';
import { ladderBoards, ladderHere, ladderPlace } from '../scripts/rules/ladder.mjs';
const XINMO_PLACE = ladderPlace('mijing-xinmo');
const xinmoHere = ladderHere;

const content = loadContent();
const T0 = new Date(2026, 9, 20, 9, 0), NOW = new Date(2026, 9, 20, 15, 0);
// The save's seed pinned: newState seeds it with T0's instant, and a wall-clock T0 is another instant in each time zone (this one
// is T0 where these expectations were made). The deal after the win below hangs on it. tests/day-one-place.test.mjs says why.
const SEED = '2026-10-20T12:00:00.000Z';
const ctx = (now = NOW) => ({ now, quests: [] });
const TASK = 'mijing-xinmo';

let cached = null;
function saveAt() {
  if (!cached) {
    process.env.LINGJING_STAMINA_LIMIT = '0';
    try { cached = playTo(content, { ...newState(content, 'zh', T0), seed: SEED }, 'wm-baishi', { now: T0 }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  }
  const s = structuredClone(cached);
  return { ...s, stamina: 100, stamina_at: NOW.toISOString(), companion: { ...(s.companion ?? {}), joined: true, asleep: false, away: null } };
}
const verb = (name, s, args, c = ctx()) => VERBS[name](s, content, c, args);
const ok = (out, what = '') => { assert.equal(out.result.ok, true, `${what} ${JSON.stringify(out.result).slice(0, 300)}`); return out.state; };
const offering = (s, id) => ({ ...s, drawer: { seq: 0, plays: {}, closes: {}, round: null, ...(s.drawer ?? {}), offer: { id, seq: s.drawer?.seq ?? 0 } } });
const entryOf = s => drawerEntries(content, s, NOW).find(e => e.kind === 'ladder' && e.task === TASK) ?? null;
const play = s => ok(verb('drawer', offering(s, 'ladder:mijing-xinmo'), { action: 'play' }), 'play');
const won = (s, stars = 3) => verb('task', ok(verb('win', s, { id: TASK, stars }), 'win'), { action: 'done', id: TASK });
const tier = id => content.ladder.tiers.find(t => t.id === id);

test('心魔 enters the drawer at a realm that has a level, dealt the level levelFor gives that realm — none before 入门, none where no level fits', () => {
  const s = saveAt(), e = entryOf(s);
  assert.ok(e, 'dealt at 外门');
  assert.equal(e.task, TASK);
  assert.equal(e.lv, levelFor(content, s, 'fighter', { place: XINMO_PLACE, now: NOW, lane: 'mijing-xinmo' }).id, 'the series\' level for his realm');
  assert.equal(e.title, `心魔 · ${['一', '二', '三', '四', '五', '六', '七'][content.games.games.find(g => g.task === TASK).levels.findIndex(l => l.id === e.lv)]}重`, 'named by its layer');
  // a realm past the last shadow: levelFor deals nothing, the card is not dealt
  const high = { ...s, tier: content.ladder.tiers.at(-1).id, step: 0 };
  assert.equal(levelFor(content, high, 'fighter', { place: XINMO_PLACE, now: NOW, lane: 'mijing-xinmo' }), null);
  assert.equal(entryOf(high), null);
  // the story first: before the 秘境 opens (its first 重 `after` wm-hetan), 心魔 only once he has won one of its own slots
  // (格斗's lane `mijing-xinmo`: 明牌 · 心魔), never for a 切磋 bout won (another lane)
  process.env.LINGJING_STAMINA_LIMIT = '0';
  let early;
  try { early = playTo(content, newState(content, 'zh', T0), 'wm-chu', { now: T0 }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  assert.ok(drawerEntries(content, early, NOW).length > 0, 'the drawer is open at wm-chu');
  const slots = Object.entries(content.games.series.fighter.lanes).filter(([, rows]) => rows.includes(TASK)).map(([id]) => id);
  const unmet = { ...early, tasks: Object.fromEntries(Object.entries(early.tasks ?? {}).filter(([id]) => !slots.includes(id))), stars: Object.fromEntries(Object.entries(early.stars ?? {}).filter(([id]) => !slots.includes(id))), pool_won: {} };
  assert.equal(entryOf(unmet), null, 'no 心魔 before the 秘境 opens and none of its slots won');
  assert.ok(slots.some(id => early.tasks?.[id]?.status === 'done'), 'wm-chu: 明牌\'s 心魔 won');
  assert.ok(entryOf(early), 'so 心魔 is dealt');
});

test('the drawer\'s ladders: one board a game of pools.json `drawer.ladders`, each a 秘境 room\'s, and every one dealt by 筑基', () => {
  const boards = ladderBoards(content);
  assert.equal(boards.length, content.pools['drawer.ladders'].length, 'every id a task');
  assert.equal(new Set(boards.map(t => t.game)).size, boards.length, 'one board a game');
  for (const t of boards) assert.ok(t.mijing, `${t.id}: a 秘境 room's board`);
  process.env.LINGJING_STAMINA_LIMIT = '0';
  let late;
  try { late = playTo(content, { ...newState(content, 'zh', T0), seed: SEED }, '01-tower', { now: T0 }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  const dealt = drawerEntries(content, late, NOW).filter(e => e.kind === 'ladder').map(e => e.task);
  assert.deepEqual(dealt, boards.map(t => t.id), 'at 01-tower each ladder has a level for him');
  // before 入门 the whole drawer is shut
  assert.deepEqual(drawerEntries(content, newState(content, 'zh', T0), NOW), []);
});

test('the round is a practice board on the Mac\'s `play` door: Look hosts the task with the one level dealt, the room\'s run untouched', () => {
  const s = saveAt(), p = play(s), r = p.drawer.round;
  assert.equal(r.lv, entryOf(s).lv);
  const l = look(p, content, ctx());
  assert.deepEqual(l.drawer.round.open, { opens: 'play', arg: TASK, stage: `board:${TASK}` });
  const t = l.tasks.find(x => x.id === TASK);
  assert.ok(t && t.hosted && t.practice !== false && t.drawer === r.rid, 'the board stands for the round');
  assert.equal(t.deal.lv, r.lv);
  assert.deepEqual(t.deal.levels.map(x => x.id), [r.lv], 'one level, not the series\' seven');
  assert.equal(t.title, entryOf(s).title);
  assert.ok(t.pays?.progress > 0, 'it shows what it pays');
  // outside the round the board is nobody's
  assert.ok(!look(s, content, ctx()).tasks.some(x => x.id === TASK));
});

test('won: the play pay and its 体力, the level counted played (the room shares it), nothing in the story or the room moves', () => {
  const s = saveAt(), p = play(s), lv = p.drawer.round.lv;
  const out = won(p), after = ok(out, 'done');
  assert.ok(out.result.paid.progress > 0 || out.result.paid.wealth > 0, JSON.stringify(out.result.paid));
  assert.equal(after.drawer.round, null);
  assert.equal(after.drawer.plays['ladder:mijing-xinmo'], 1);
  assert.equal(s.stamina - after.stamina, p.drawer.round.cost, 'the round\'s 体力, once');
  // the story's 心魔 slot on the way here (wm-mingpai, a branch slot since the 格斗 step 4) counted its shadow seen already
  assert.deepEqual(s.series?.fighter?.seen, ['xinmo-2']);
  assert.deepEqual(after.series.fighter.seen, ['xinmo-2', lv]);
  assert.equal(after.tasks[TASK], undefined, 'no task row written: not the room\'s, not the story\'s');
  assert.deepEqual(after.mijing ?? null, s.mijing ?? null);
  assert.deepEqual(after.marks, s.marks);
  // the window (xinmo-2 · xinmo-3 at 外门) all played now: the next is the series' walk round it (levelFor topLv), a level of it
  assert.ok(['xinmo-2', 'xinmo-3'].includes(entryOf(after).lv), 'the next round deals from the window');
});

test('won twice pays alike', () => {
  let s = { ...saveAt(), progress: 0 };
  const paid = [];
  for (let n = 0; n < 2; n++) {
    s = { ...s, stamina: 100, stamina_at: NOW.toISOString() };
    const out = won(play(s));
    s = ok(out, `win ${n + 1}`);
    paid.push({ progress: out.result.paid?.progress ?? 0, wealth: out.result.paid?.wealth ?? 0 });
  }
  assert.ok(paid[0].progress > 0, 'it pays');
  assert.deepEqual(paid[1], paid[0]);
});

test('lost: its 体力 and no pay; ✕ lets it go — before a move nothing, after one half the 体力 — and counts as a close', () => {
  const s = saveAt(), p = play(s);
  const lost = ok(verb('task', p, { action: 'lost', id: TASK }));
  assert.equal(s.stamina - lost.stamina, p.drawer.round.cost);
  assert.equal(lost.progress, s.progress);
  assert.equal(lost.drawer.plays['ladder:mijing-xinmo'], 1);
  for (const out of [(x) => verb('task', x, { action: 'leave', id: TASK }), (x) => verb('win', x, { id: TASK, grade: 'skipped' })]) {
    const after = ok(out(play(s)), '✕');
    assert.equal(after.drawer.round, null);
    assert.equal(after.drawer.closes['ladder:mijing-xinmo'], 1);
    assert.equal(after.stamina, s.stamina);
    assert.equal(after.progress, s.progress);
  }
  const moved = ok(verb('drawer', play(s), { action: 'move', rid: 'r0' }), 'move'), half = ok(verb('drawer', moved, { action: 'cancel' }), '✕ after a move');
  assert.equal(s.stamina - half.stamina, Math.ceil(moved.drawer.round.cost / 2));
});

test('the room is the room\'s: while a run stands the round neither takes nor ends on the room\'s board', () => {
  const s = saveAt(), p = play(s), round = p.drawer.round, g = gameOfKind('ladder');
  assert.equal(xinmoHere(content, p, TASK), true);
  assert.equal(g.takes('win', { id: TASK }, round, p), true);
  const run = { ...p, mijing: { run: { room: { phase: 'board', board: { task: TASK } } } } };
  assert.equal(xinmoHere(content, run, TASK), false);
  assert.equal(g.takes('win', { id: TASK }, round, run), false);
  assert.equal(g.ends('task', { action: 'done', id: TASK }, round, { ok: true }, run), null);
});
