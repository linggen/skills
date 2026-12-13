// The story's levels in the 小游戏抽屉, and a won replay paid as the first win (Hanli 2026-12-09: 「剧情关也进抽屉. 没有重玩的
// 限制了, 删掉吧.」; design.md § 小游戏抽屉 · § Pay). A story level passed (its board won in the story) is dealt as a practice board
// is: its play pay, its 体力, and nothing in the story moves. The ~140 levels are ONE game in the draw (rules/drawer.mjs drawOne),
// so they never swamp the card. And every kind that pays, won again and again the same day, pays the same each time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, seedOf } from '../scripts/state.mjs';
import { look } from '../scripts/rules.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { VERBS } from '../scripts/rules/verbs.mjs';
import { drawOne, drawerEntries } from '../scripts/rules/drawer.mjs';
import { boardGrant } from '../scripts/rules/lines.mjs';
import { fightPlay } from '../scripts/rules/playpay.mjs';
import { taskOf } from '../scripts/rules/errands.mjs';
import { dealtBySeries, storyCellOf } from '../scripts/story-cell.mjs';

const content = loadContent();
const T0 = new Date(2026, 9, 20, 9, 0), NOW = new Date(2026, 9, 20, 15, 0);
const ctx = (now = NOW) => ({ now, quests: [] });

/* A save played to 外门's 拜师 (体力 off for the walk), standing with 100 体力, 银月 beside him, 兽潮's first night behind him. */
let cached = null;
function saveAt() {
  if (!cached) {
    process.env.LINGJING_STAMINA_LIMIT = '0';
    try { cached = playTo(content, newState(content, 'zh', T0), 'wm-baishi', { now: T0 }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  }
  const s = structuredClone(cached);
  return { ...s, stamina: 100, stamina_at: NOW.toISOString(), companion: { ...(s.companion ?? {}), joined: true, asleep: false, away: null },
    quests: { ...s.quests, 'guan-shouchao': { took: '2026-10-19', done_at: '2026-10-19T12:00:00.000Z' } } };
}
const verb = (name, s, args, c = ctx()) => VERBS[name](s, content, c, args);
const ok = (out, what = '') => { assert.equal(out.result.ok, true, `${what} ${JSON.stringify(out.result).slice(0, 300)}`); return out.state; };
const offering = (s, id) => ({ ...s, drawer: { seq: 0, plays: {}, closes: {}, round: null, ...(s.drawer ?? {}), offer: { id, seq: s.drawer?.seq ?? 0 } } });
const storyIds = s => drawerEntries(content, s, NOW).filter(e => e.kind === 'story').map(e => e.task);
/* Where a board is shown: its chapter and scene — the save standing in that scene. */
const sceneOfBoard = id => {
  for (const ch of Object.values(content.chapters)) for (const sc of Object.values(ch.scenes ?? {})) if ((sc.show ?? []).some(c => c.card === 'board' && c.id === id)) return { chapter: ch.id, scene: sc.id };
  return null;
};
const standIn = (s, id) => ({ ...s, ...sceneOfBoard(id) });

/* What a round may move: pay, the drawer, the play counts — never the story (stars keep their best: tasks.mjs win). */
// a branch slot (守家's side paths) is the ladder's: its play marks the level seen, so the next is dealt (rules/series.mjs)
const ownOf = (id) => (dealtBySeries(storyCellOf(content, id)) ? new Set(['series']) : new Set());
const PAY = new Set(['progress', 'wealth', 'day', 'stamina', 'stamina_at', 'plays', 'drawer', 'stars', 'play_stars', 'play_rows', 'lines', 'last_seen']);
/* One story round, won and handed in: the drawer's play, the page's win, the hand-in. */
function playStory(s, id, win = {}) {
  const p = ok(verb('drawer', offering(s, `story:${id}`), { action: 'play' }), `play ${id}`);
  const w = ok(verb('win', p, { id, stars: 3, ...win }), `win ${id}`);
  return verb('task', w, { action: 'done', id });
}

/* ════════ which levels ════════ */

test('story replays keep one phase below the player, including the first phase', () => {
  const base = saveAt(), old = 'baicai-hens', near = 'altar-dagu';
  const tasks = { [old]: { status: 'done' }, [near]: { status: 'done' } };
  const foundation = { ...base, tier: 'foundation', step: 4, tasks };
  assert.ok(!storyIds(foundation).includes(old), '练气零 is below 筑基中’s floor');
  assert.ok(storyIds(foundation).includes(near), '筑基小 is within the floor');
  const first = { ...base, tier: 'qi', step: 0, tasks: { [old]: tasks[old] } };
  assert.ok(storyIds(first).includes(old), '练气零 keeps its own board');
  const none = { ...foundation, tasks: { [old]: tasks[old] }, drawer: null };
  assert.deepEqual(storyIds(none), []);
  const entries = drawerEntries(content, none, NOW);
  assert.ok(entries.length > 0 && drawOne(entries, {}, seedOf(none))?.id, 'other kinds are dealt without an empty slot');
});

test('a story level enters the drawer once passed — won in the story, not left, and he stands outside its scene', () => {
  const s = saveAt(), ids = storyIds(s);
  assert.ok(ids.length > 40, `levels passed at 拜师: ${ids.length}`);
  for (const id of ids) {
    const held = s.tasks[id];
    assert.equal(held?.status, 'done', `${id}: won in the story`);
    assert.ok(!held.skipped, `${id}: not left`);
    assert.ok(!taskOf(content, id).cut, `${id}: not cut`);
  }
  // One not reached yet is not dealt; one left with 算了 is not; nor one whose scene he stands in.
  const ahead = Object.values(content.chapters).flatMap(ch => Object.values(ch.scenes ?? {})).flatMap(sc => (sc.show ?? []).filter(c => c.card === 'board').map(c => c.id)).find(id => !s.tasks[id]);
  assert.ok(ahead && !ids.includes(ahead), `a level ahead (${ahead}) is not dealt`);
  const id = ids[0];
  const left = { ...s, tasks: { ...s.tasks, [id]: { ...s.tasks[id], skipped: true } } };
  assert.ok(!storyIds(left).includes(id), 'a level left (skipped) is not dealt');
  const there = standIn(s, id);
  assert.ok(!storyIds(there).includes(id), 'standing in its own scene, the scene keeps it');
  // The story's card fights stay the scene's: no duel is a story entry.
  assert.ok(drawerEntries(content, s, NOW).filter(e => e.kind === 'story').every(e => taskOf(content, e.task)?.kind === 'board'));
});

test('a level played with 银月 waits for her: held while she is away, never redrawn for it', () => {
  const s = saveAt(), id = storyIds(s).find(x => taskOf(content, x).needs === 'her');
  assert.ok(id, 'a level with her among those passed');
  // Not beside him (companion.mjs herNear: not with him, or on a line she does not live on).
  const away = offering({ ...s, companion: { ...s.companion, joined: false } }, `story:${id}`);
  const d = look(away, content, ctx()).drawer;
  assert.equal(d.offer.id, `story:${id}`, 'the card stays');
  assert.equal(d.held, 'her-away');
  assert.equal(verb('drawer', away, { action: 'play' }).result.refused, 'held');
  assert.equal(look(offering(s, `story:${id}`), content, ctx()).drawer.held ?? null, null, 'beside him: playable');
});

/* ════════ a round ════════ */

test('playing a story level moves nothing in the story: its task, scene, marks, grades, ledger, bag, gifts and errands stay', () => {
  const s = saveAt();
  // The levels whose first win wrote the most: a grade's mark, the ledger, a thing handed over, 银月 needed.
  const rich = storyIds(s).filter(id => { const t = taskOf(content, id); return t.marks || t.ledger || t.gives || t.grant?.item || t.needs; });
  assert.ok(rich.length >= 4, `rich levels: ${rich}`);
  for (const id of rich) {
    const t = taskOf(content, id), grade = t.marks ? Object.keys(t.marks)[0] : undefined;
    const d = playStory(s, id, grade ? { grade } : {});
    const after = ok(d, id);
    const moved = Object.keys({ ...s, ...after }).filter(k => !PAY.has(k) && !ownOf(id).has(k) && JSON.stringify(s[k]) !== JSON.stringify(after[k]));
    assert.deepEqual(moved, [], `${id}: only pay and the drawer move`);
    assert.deepEqual(after.tasks[id], s.tasks[id], `${id}: its task as the first win left it`);
    assert.equal(d.result.drawer?.settled, `story:${id}`, `${id}: the round settled`);
    assert.equal(after.drawer.plays[`story:${id}`], 1);
  }
});

test('every level passed by 卷一\'s 第八回, each played once at ★1: nothing but pay and the drawer moves, and it pays', () => {
  let late;
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { late = playTo(content, newState(content, 'zh', T0), '09-qulao', { now: T0 }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  const s = { ...late, stamina: 100, stamina_at: NOW.toISOString(), progress: 0, companion: { ...(late.companion ?? {}), joined: true, asleep: false, away: null } };
  const ids = storyIds(s);
  assert.ok(ids.length > 40, `eligible levels at 09-qulao: ${ids.length}`);
  for (const id of ids) {
    const t = taskOf(content, id), grade = t.marks ? Object.keys(t.marks).at(-1) : undefined;
    const d = playStory(s, id, { stars: 1, ...(grade ? { grade } : {}) });
    const after = ok(d, id);
    const moved = Object.keys({ ...s, ...after }).filter(k => !PAY.has(k) && !ownOf(id).has(k) && JSON.stringify(s[k]) !== JSON.stringify(after[k]));
    assert.deepEqual(moved, [], `${id}: only pay and the drawer move`);
    for (const [k, n] of Object.entries(s.stars ?? {})) assert.equal(after.stars[k], n, `${id}: a ★1 replay lowers no story record (${k})`);
    // …but a pause in the reading (`play_pay: false`, rules/playpay.mjs playGrant — 卷一's six 今 boards for the reading cap,
    // 2026-12-11): it pays nothing, as its first win paid nothing.
    if (t.play_pay === false) { assert.ok(!d.result.paid?.progress && !d.result.paid?.wealth, `${id}: pays none`); continue; }
    assert.ok((d.result.paid?.progress ?? 0) + (d.result.paid?.wealth ?? 0) > 0 || d.result.paid?.line, `${id}: it pays ${JSON.stringify(d.result.paid)}`);
  }
});

test('a 古 level replayed while he stands on a 今 scene pays the 古 (its own line), and a 今 level the 今 from a 古 scene', () => {
  const s = saveAt(), ids = storyIds(s);
  const gu = ids.find(id => taskOf(content, id).play_pay !== false && !boardGrant(content, s, id, taskOf(content, id), NOW)?.line), jin = ids.find(id => taskOf(content, id).play_pay !== false && boardGrant(content, s, id, taskOf(content, id), NOW)?.line);
  const jinScene = sceneOfBoard(jin);
  assert.ok(jinScene, 'a 今 scene');
  const onJin = { ...s, ...jinScene };
  assert.equal(boardGrant(content, onJin, gu, taskOf(content, gu), NOW)?.line, undefined, `${gu}: the 古's pay on a 今 scene`);
  assert.deepEqual(boardGrant(content, onJin, gu, taskOf(content, gu), NOW), boardGrant(content, s, gu, taskOf(content, gu), NOW));
  assert.equal(boardGrant(content, s, jin, taskOf(content, jin), NOW)?.line, 'jin');
});

test('a story level pays its play pay — its minutes\' 修为 by ★, its kind\'s 灵石 — and costs its 体力; a 今 level pays the 今', () => {
  // room under the 修为 cap, so the formula is not cut to it: the walk to 拜师 has come within a board's pay of it since
  // the 2026-12-10 story boards (the cap's own conversion: tests elsewhere)
  const s0 = saveAt(), s = { ...s0, progress: s0.progress - 100 }, ids = storyIds(s);
  const gu = ids.find(id => taskOf(content, id).play_pay !== false && !boardGrant(content, s, id, taskOf(content, id), NOW)?.line), jin = ids.find(id => taskOf(content, id).play_pay !== false && boardGrant(content, s, id, taskOf(content, id), NOW)?.line);
  assert.ok(gu && jin, `a 古 and a 今 level (${gu}, ${jin})`);
  for (const id of [gu, jin]) {
    const want = boardGrant(content, s, id, taskOf(content, id), NOW, 3);
    const p = ok(verb('drawer', offering(s, `story:${id}`), { action: 'play' }));
    const row = look(p, content, ctx()).tasks.find(t => t.id === id);
    assert.ok(row?.drawer && row.status === 'offered', `${id}: Look offers the round's board`);
    assert.deepEqual(look(p, content, ctx()).drawer.round.open, { opens: 'play', arg: id, stage: `board:${id}` }, 'opened by the play door');
    const d = verb('task', ok(verb('win', p, { id, stars: 3 })), { action: 'done', id });
    const after = ok(d, id);
    assert.equal(d.result.paid.progress, want.progress, `${id}: 修为 as the formula`);
    if (want.line) {
      assert.equal(d.result.paid.line, 'jin');
      assert.equal(after.wealth, s.wealth, 'a 今 level pays no 灵石');
    } else {
      assert.equal(after.progress - s.progress, want.progress);
      assert.equal(after.wealth - s.wealth, want.wealth, 'its kind\'s 灵石');
    }
    assert.equal(s.stamina - after.stamina, p.drawer.round.cost, 'the round\'s 体力, once');
    assert.ok(p.drawer.round.cost > 0);
  }
});

test('✕ on a story level: the drawer\'s cancel — from anywhere, its own scene too; lost, its 体力 and no pay', () => {
  const s = saveAt(), id = storyIds(s)[0];
  for (const out of [(x) => verb('task', x, { action: 'leave', id }), (x) => verb('task', x, { action: 'skip', id }), (x) => verb('win', x, { id, grade: 'skipped' })]) {
    const p = ok(verb('drawer', offering(s, `story:${id}`), { action: 'play' }));
    for (const at of [p, standIn(p, id)]) {
      const after = ok(out(at), 'its own ✕');
      assert.equal(after.drawer.round, null);
      assert.equal(after.drawer.closes[`story:${id}`], 1);
      assert.deepEqual(after.tasks[id], s.tasks[id], 'the story\'s task untouched');
      assert.equal(after.progress, s.progress);
    }
  }
  const p = ok(verb('drawer', offering(s, `story:${id}`), { action: 'play' }));
  const lost = ok(verb('task', p, { action: 'lost', id }));
  assert.equal(s.stamina - lost.stamina, p.drawer.round.cost);
  assert.equal(lost.progress, s.progress);
  assert.deepEqual(lost.tasks[id], s.tasks[id]);
});

/* ════════ the draw: one family ════════ */

test('the story\'s levels are one game in the draw: a seeded run never lets them swamp the card', () => {
  const s = saveAt(), E = drawerEntries(content, s, NOW);
  const story = E.filter(e => e.family === 'story'), others = E.filter(e => !e.family);
  assert.ok(story.length > 40 && others.length >= 5, `${story.length} levels, ${others.length} other games`);
  const games = others.length + 1, seed = seedOf(s);
  // Fresh, every game unplayed: the family is one of `games`, about 1/games of the draws — never its levels' share.
  const share = rec => { let n = 0; for (let k = 0; k < 2000; k++) if (drawOne(E, { ...rec, seq: k }, seed).family === 'story') n += 1; return n / 2000; };
  const fresh = share({});
  assert.ok(fresh < 1.5 / games, `fresh: ${fresh.toFixed(3)} of the draws (1/${games} = ${(1 / games).toFixed(3)}; its ${story.length} levels would be ${(story.length / E.length).toFixed(2)})`);
  // Played as he would: each draw played once (its plays counted). Over 300 rounds the family keeps under 1.5× its fair share,
  // and every other game still comes up.
  const rec = { seq: 0, plays: {}, closes: {} }, hits = new Map();
  for (let k = 0; k < 300; k++) {
    const e = drawOne(E, { ...rec, seq: k }, seed);
    rec.plays[e.id] = (rec.plays[e.id] ?? 0) + 1;
    const g = e.family ?? e.id;
    hits.set(g, (hits.get(g) ?? 0) + 1);
  }
  const fam = (hits.get('story') ?? 0) / 300;
  assert.ok(fam < 1.5 / games, `played: the family took ${fam.toFixed(3)} (bound ${(1.5 / games).toFixed(3)})`);
  for (const o of others) assert.ok(hits.get(o.id) > 0, `${o.id} came up`);
  // Inside the family, the unplayed levels first: no level dealt twice before most have been dealt once.
  const dealt = Object.keys(rec.plays).filter(id => id.startsWith('story:'));
  assert.ok(dealt.every(id => rec.plays[id] <= 2), 'levels spread, none dealt over and over');
});

test('a family\'s closes count for the family: closed often, it comes up less — never to nothing', () => {
  const E = [{ id: 'a' }, { id: 'b' }, ...Array.from({ length: 50 }, (_, i) => ({ id: `story:${i}`, family: 'story' }))];
  const share = rec => { let n = 0; for (let k = 0; k < 3000; k++) if (drawOne(E, { ...rec, seq: k }, 'seed').family === 'story') n += 1; return n / 3000; };
  const even = share({});
  assert.ok(even > 0.27 && even < 0.40, `one of three: ${even}`);
  const closed = share({ closes: { 'story:1': 1, 'story:2': 1 } });
  assert.ok(closed < even * 0.5 && closed > 0, `closed twice: ${closed}`);
});

/* ════════ the lock: a won replay pays as the first win ════════ */

test('a game won again and again the same day pays the same each time — every kind that pays (Hanli 2026-12-09)', () => {
  // 兽潮's nights are each their own kit (its minutes, its 体力): each pays its own night in full — no share by the day's count.
  const base = saveAt();
  const story = storyIds(base).find(id => taskOf(content, id).play_pay !== false && !boardGrant(content, base, id, taskOf(content, id), NOW)?.line);
  const board = drawerEntries(content, base, NOW).find(e => e.kind === 'board');
  const KINDS = {
    story: { id: `story:${story}`, won: (s) => playStory(s, story) },
    board: { id: board.id, won: (s) => { const p = ok(verb('drawer', offering(s, board.id), { action: 'play' })); return verb('task', ok(verb('win', p, { id: board.task, stars: 3 })), { action: 'done', id: board.task }); } },
    shouchao: {
      id: 'shouchao',
      won: (s) => { const p = ok(verb('drawer', offering(s, 'shouchao'), { action: 'play' })), t = p.drawer.round.task; return verb('task', ok(verb('win', p, { id: t, stars: 3 })), { action: 'done', id: t }); },
      // The night's own pay in full: its kit's minutes × the formula (a small game's; a 大妖 night a boss's), ★3.
      full: (s, d) => { const p = ok(verb('drawer', offering(s, 'shouchao'), { action: 'play' })); return fightPlay(content, s, { play: 'tide', board: true, units: p.drawer.round.cost, star: 1, ...(d.result.boss ? { boss: true } : {}) }); },
    },
    xinmo: { id: 'xinmo', won: (s) => { const p = ok(verb('drawer', offering(s, 'xinmo'), { action: 'play' })), t = p.drawer.round.task; return verb('task', ok(verb('win', p, { id: t, stars: 3 })), { action: 'done', id: t }); } },
    qiecuo: { id: 'qiecuo', won: (s) => { const p = ok(verb('drawer', offering(s, 'qiecuo'), { action: 'play' })), t = p.drawer.round.task; return verb('task', ok(verb('win', p, { id: t, stars: 3 })), { action: 'done', id: t }); } },
    kao: { id: 'kao', won: (s) => { const p = ok(verb('drawer', offering(s, 'kao'), { action: 'play' })), t = p.drawer.round.task, o = ok(verb('kao', p, { action: 'open' })); return verb('task', ok(verb('win', o, { id: t, stars: 3 })), { action: 'done', id: t }); } },
  };
  for (const [kind, k] of Object.entries(KINDS)) {
    assert.ok(drawerEntries(content, base, NOW).some(e => e.id === k.id), `${kind} dealt here`);
    let s = { ...base, progress: 0 }; // low in the layer: four wins never cross it, so R stays the same
    const paid = [];
    for (let n = 0; n < 4; n++) {
      s = { ...s, stamina: 100, stamina_at: NOW.toISOString() };
      const d = k.won(s), full = k.full?.(s, d);
      s = ok(d, `${kind} win ${n + 1}`);
      paid.push({ progress: d.result.paid?.progress ?? 0, wealth: d.result.paid?.wealth ?? 0 });
      if (full != null) assert.equal(paid[n].progress, full, `${kind}: win ${n + 1} pays its own in full`);
    }
    assert.ok(paid[0].progress > 0 || paid[0].wealth > 0, `${kind} pays`);
    const same = k.full ? paid.map(x => ({ wealth: x.wealth })) : paid;
    for (let n = 1; n < 4; n++) assert.deepEqual(same[n], same[0], `${kind}: win ${n + 1} pays as the first (${JSON.stringify(paid)})`);
  }
});

test('a pool\'s beast beaten again pays as the first time: no falling share on the haunt table', () => {
  const s = saveAt(), PP = content.balance.play_pay;
  assert.equal(PP.replay, undefined, 'play_pay.replay is gone');
  assert.equal(PP.replay_sealed, undefined, 'play_pay.replay_sealed is gone');
  assert.equal(PP.xiuwei.difficulty.first_clear, undefined, 'no first-clear extra');
  for (const id of ['shouchao', 'qiecuo', 'yaoshou']) assert.equal(content.balance.events[id].full, undefined, `events.${id}.full is gone`);
  // The haunt pay carries no share but 妖兽出没's own fight scale.
  assert.equal(content.balance.events.yaoshou.fight_scale, 1);
  assert.ok(s);
});
