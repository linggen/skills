// 小游戏抽屉 (rules/drawer.mjs; Hanli 2026-12-09: 「统一成一个小游戏抽屉…玩家有体力, 所以不用有其他限制」 · 「不能让玩家任意选,
// 随机出…最好是玩家没玩过, 或者玩的较少的」 · 「抽取的小游戏, 如果玩家点了关闭, 就减少再次被抽取的概率」 · 「点close 按钮就取消这个
// 小游戏, 如果没开始就不扣体力, 开始了扣一半」 · 「闭关不算小游戏」). One card, drawn by plays and closes, pinned until a round
// ends; ✕ before the first move free, after it half the round's 体力; won or lost, its 体力 once.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../scripts/content.mjs';
import { newState, seedOf } from '../scripts/state.mjs';
import { look } from '../scripts/rules.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { VERBS } from '../scripts/rules/verbs.mjs';
import { standFit } from '../scripts/rules/match.mjs';
import { WEIGHT, drawOne, drawerEntries, pinOffer, weightOf } from '../scripts/rules/drawer.mjs';
import { DRAWER_KINDS } from '../scripts/rules/drawer-games.mjs';
import { stageCards } from '../scripts/stage.mjs';
import { act, begin, foeTurn, tokenOf } from '../scripts/battle.js';
import { lookahead } from '../scripts/fightline.js';

const content = loadContent();
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const T0 = new Date(2026, 9, 20, 9, 0), NOW = new Date(2026, 9, 20, 15, 0);
const ctx = (now = NOW, extra = {}) => ({ now, quests: [], ...extra });
const HOUR = 3600_000;

/* A save played to `target` (体力 off for the walk), then standing with 100 体力 — 兽潮's first night behind him. */
const cache = new Map();
function saveAt(target = 'wm-baishi') {
  if (!cache.has(target)) {
    process.env.LINGJING_STAMINA_LIMIT = '0';
    try { cache.set(target, playTo(content, newState(content, 'zh', T0), target, { now: T0 }).state); } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  }
  const s = structuredClone(cache.get(target));
  return { ...s, stamina: 100, stamina_at: NOW.toISOString(), quests: { ...s.quests, 'guan-shouchao': { took: '2026-10-19', done_at: '2026-10-19T12:00:00.000Z' } } };
}
const verb = (name, s, args, c = ctx()) => VERBS[name](s, content, c, args);
const ok = (out, what = '') => { assert.equal(out.result.ok, true, `${what} ${JSON.stringify(out.result).slice(0, 300)}`); return out.state; };
/* The save with its offer set to `id` (the draw's number kept): a test plays each kind without fishing for it. */
const offering = (s, id) => ({ ...s, drawer: { seq: 0, plays: {}, closes: {}, round: null, ...(s.drawer ?? {}), offer: { id, seq: s.drawer?.seq ?? 0 } } });
const drawerOf = (s, now = NOW) => look(s, content, ctx(now)).drawer;

/* ════════ the draw ════════ */

test('the weights: unplayed 4, played 2/√plays, each close halves it, never below a tenth', () => {
  assert.deepEqual(WEIGHT, { fresh: 4, played: 2, close: 0.5, floor: 0.1 });
  assert.equal(weightOf(0, 0), 4);
  assert.equal(weightOf(1, 0), 2);
  assert.equal(weightOf(4, 0), 1);
  assert.equal(weightOf(0, 1), 2);
  assert.equal(weightOf(0, 2), 1);
  assert.equal(weightOf(0, 50), 0.4, 'the floor: a tenth of the base, never nothing');
  assert.ok(weightOf(9, 3) > 0);
});

test('the draw leans to the unplayed and the least played, and a close lowers the chance — never to nothing', () => {
  const E = [{ id: 'a' }, { id: 'b' }];
  const share = (rec, id) => {
    let n = 0;
    for (let k = 0; k < 4000; k++) if (drawOne(E, { seq: k, ...rec }, 'seed')?.id === id) n += 1;
    return n / 4000;
  };
  const fresh = share({ plays: { b: 4 } }, 'a'); // 4 against 1: about 0.8
  assert.ok(fresh > 0.74 && fresh < 0.86, `unplayed drawn ${fresh}`);
  const even = share({}, 'a');
  assert.ok(even > 0.45 && even < 0.55, `even ${even}`);
  const closed = share({ closes: { a: 2 } }, 'a'); // 1 against 4: about 0.2
  assert.ok(closed > 0.14 && closed < 0.26, `closed twice ${closed}`);
  const floor = share({ closes: { a: 40 } }, 'a');
  assert.ok(floor > 0, 'a game closed many times can still come up');
});

test('the draw is seeded: the same save and number deal the same game; another number may deal another', () => {
  const s = saveAt(), E = drawerEntries(content, s, NOW);
  assert.ok(E.length >= 5, `entries ${E.map(e => e.id)}`);
  const a = drawOne(E, { seq: 0 }, seedOf(s)), b = drawOne(E, { seq: 0 }, seedOf(s));
  assert.equal(a.id, b.id);
  const ids = new Set(Array.from({ length: 30 }, (_, k) => drawOne(E, { seq: k }, seedOf(s)).id));
  assert.ok(ids.size > 3, 'the numbers spread over the catalogue');
});

test('the offer, pinned on a write, stands through a reload, a new 时辰, a new day and a story fight', () => {
  const s = saveAt();
  pinOffer(content, s, NOW);
  const id = s.drawer.offer.id;
  const reloaded = JSON.parse(JSON.stringify(s));
  assert.equal(drawerOf(reloaded).offer.id, id, 'a reload');
  assert.equal(drawerOf(reloaded, new Date(NOW.getTime() + 2 * HOUR)).offer.id, id, 'a 时辰 later');
  assert.equal(drawerOf(reloaded, new Date(NOW.getTime() + 30 * HOUR)).offer.id, id, 'the next day');
  const fighting = { ...reloaded, fight: { game: 'story-fight', at: NOW.toISOString() } };
  pinOffer(content, fighting, NOW); // every write pins: a fight's write moves nothing
  assert.equal(fighting.drawer.offer.id, id);
  assert.equal(drawerOf(fighting)?.held ?? null, 'fight', 'the card waits, unplayable');
  assert.equal(verb('drawer', fighting, { action: 'play' }).result.refused, 'held');
});

/* ════════ a round ════════ */

test('✕ before his first move: nothing spent, the close counted, the next drawn', () => {
  const s = offering(saveAt(), 'board:wuziqi');
  const p = ok(verb('drawer', s, { action: 'play' }), 'play');
  assert.equal(p.drawer.round.id, 'board:wuziqi');
  assert.equal(p.stamina, 100, 'opening is no move and costs nothing');
  const c = verb('drawer', p, { action: 'cancel', rid: p.drawer.round.rid });
  const after = ok(c, 'cancel');
  assert.equal(after.stamina, 100);
  assert.equal(c.result.stamina, 0);
  assert.equal(after.drawer.round, null);
  assert.equal(after.drawer.closes['board:wuziqi'], 1);
  assert.equal(after.drawer.seq, 1, 'the next draw');
  assert.equal(after.progress, s.progress);
  assert.equal(after.wealth, s.wealth);
  // A stale ✕ (the other device's, the same round) writes nothing.
  assert.equal(verb('drawer', after, { action: 'cancel', rid: p.drawer.round.rid }).result.refused, 'no-round');
});

test('✕ after his first move: half the round\'s 体力, rounded up — once — and no reward', () => {
  const s = offering(saveAt(), 'board:wuziqi');
  const p = ok(verb('drawer', s, { action: 'play' }));
  const cost = p.drawer.round.cost;
  assert.ok(cost > 0);
  const m = ok(verb('drawer', p, { action: 'move', rid: p.drawer.round.rid }));
  assert.equal(m.drawer.round.started, true);
  assert.equal(verb('drawer', m, { action: 'move', rid: p.drawer.round.rid }).state, null, 'a second move writes nothing');
  const c = ok(verb('drawer', m, { action: 'cancel', rid: p.drawer.round.rid }));
  assert.equal(100 - c.stamina, Math.ceil(cost / 2));
  assert.equal(drawerOf(m).round.half, Math.ceil(cost / 2), 'Look says what ✕ will cost');
  assert.equal(c.progress, s.progress);
  assert.equal(c.wealth, s.wealth);
  assert.equal(c.drawer.plays['board:wuziqi'] ?? 0, 0, 'a cancel is no play');
});

test('the board\'s own ✕ (收手 · its skip) is the drawer\'s cancel; its own first input starts the round', () => {
  for (const out of [(x) => verb('task', x, { action: 'leave', id: 'wuziqi' }), (x) => verb('task', x, { action: 'skip', id: 'wuziqi' }), (x) => verb('win', x, { id: 'wuziqi', grade: 'skipped' })]) {
    const p = ok(verb('drawer', offering(saveAt(), 'board:wuziqi'), { action: 'play' }));
    const r = out(p);
    const after = ok(r);
    assert.equal(after.drawer.round, null);
    assert.equal(after.drawer.closes['board:wuziqi'], 1);
    assert.equal(after.stamina, 100);
  }
});

test('won and handed in, or lost: the round\'s 体力 taken once, a play counted, the next drawn; a duplicate does nothing', () => {
  const s = offering(saveAt(), 'board:wuziqi');
  const p = ok(verb('drawer', s, { action: 'play' }));
  const cost = p.drawer.round.cost;
  const w = ok(verb('win', p, { id: 'wuziqi', stars: 3 }));
  assert.equal(w.drawer.round.started, true, 'a win is a move');
  const d = verb('task', w, { action: 'done', id: 'wuziqi' });
  const done = ok(d);
  assert.equal(100 - done.stamina, cost);
  assert.equal(d.result.drawer.settled, 'board:wuziqi');
  assert.equal(done.drawer.plays['board:wuziqi'], 1);
  assert.equal(done.drawer.round, null);
  assert.notEqual(verb('task', done, { action: 'done', id: 'wuziqi' }).result.ok, true, 'handed in twice: refused');
  const lost = ok(verb('task', ok(verb('drawer', offering(saveAt(), 'board:wuziqi'), { action: 'play' })), { action: 'lost', id: 'wuziqi' }));
  assert.equal(100 - lost.stamina, cost);
  assert.equal(lost.drawer.plays['board:wuziqi'], 1);
});

test('a play refused: a card the other device moved past (stale), 体力 spent (the offer stays)', () => {
  const s = offering(saveAt(), 'board:wuziqi');
  assert.equal(verb('drawer', s, { action: 'play', id: 'kao' }).result.refused, 'stale');
  const spent = { ...s, stamina: 0 };
  assert.equal(verb('drawer', spent, { action: 'play' }).result.refused, 'no-stamina');
  assert.equal(drawerOf(spent).affordable, false);
  assert.equal(drawerOf(spent).offer.id, 'board:wuziqi');
});

/* ════════ each kind ════════ */

/* A card fight played out as the page would (tests/hunt.test.mjs fightOut); `line: 'pass'` throws it. */
const catalog = Object.fromEntries(content.cards.cards.map(x => [x.id, x]));
function fightOut(state, id, line = null) {
  const started = verb('duel', state, { id });
  ok(started, `duel ${id}`);
  const st = begin(started.result.duel.setup, catalog), actions = [];
  for (let guard = 0; guard < 160 && st.outcome === 'open'; guard += 1) {
    if (st.whose === 'foe') { foeTurn(st); continue; }
    const pick = line === 'pass' ? { kind: 'end' } : lookahead(st, { deep: true });
    if (pick.kind === 'end') { act(st, { kind: 'end' }, 'you'); actions.push('end'); continue; }
    act(st, pick, 'you');
    actions.push(tokenOf(pick));
  }
  return verb('duel', started.state, { id, picks: actions.join(',') });
}

/* How each kind's round is won or lost by its own verbs — every kind of the catalogue has its row (the lock below). */
const ROUNDS = {
  story: { id: 'story:baicai-hens', won: (s) => verb('task', ok(verb('win', s, { id: 'baicai-hens', stars: 3 })), { action: 'done', id: 'baicai-hens' }), lost: (s) => verb('task', s, { action: 'lost', id: 'baicai-hens' }) },
  board: { id: 'board:wuziqi', won: (s) => verb('task', ok(verb('win', s, { id: 'wuziqi', stars: 3 })), { action: 'done', id: 'wuziqi' }), lost: (s) => verb('task', s, { action: 'lost', id: 'wuziqi' }) },
  shouchao: { id: 'shouchao', won: (s, r) => verb('task', ok(verb('win', s, { id: r.task, stars: 3 })), { action: 'done', id: r.task }), lost: (s, r) => verb('task', s, { action: 'lost', id: r.task }) },
  qiecuo: { id: 'qiecuo', won: (s, r) => verb('task', ok(verb('win', s, { id: r.task, stars: 3 })), { action: 'done', id: r.task }), lost: (s, r) => verb('task', s, { action: 'lost', id: r.task }) },
  xinmo: { id: 'xinmo', won: (s, r) => verb('task', ok(verb('win', s, { id: r.task, stars: 3 })), { action: 'done', id: r.task }), lost: (s, r) => verb('task', s, { action: 'lost', id: r.task }) },
  kao: {
    id: 'kao',
    before: (s) => ({ ...s, companion: { ...(s.companion ?? {}), joined: true, asleep: false, away: null } }),
    won: (s, r) => { const o = ok(verb('kao', s, { action: 'open' })); return verb('task', ok(verb('win', o, { id: r.task, stars: 3 })), { action: 'done', id: r.task }); },
    lost: (s) => verb('kao', ok(verb('kao', s, { action: 'open' })), { action: 'miss' }),
  },
  yaoshou: { id: 'yaoshou', won: (s, r, open) => fightOut(s, open.arg), lost: (s, r, open) => fightOut(s, open.arg, 'pass'), either: true },
  duizi: {
    id: 'duizi',
    won: (s) => { let x = ok(verb('duizi', s, { action: 'open' })); x = ok(verb('duizi', x, { action: 'submit', down: x.duizi.round.ref })); return verb('duizi', x, { action: 'grade', pos: 2, sense: 2, art: 1 }, ctx(NOW, { reader: 'ling' })); },
  },
  fantong: {
    id: 'fantong',
    before: (s) => ({ ...s, bag: { ...(s.bag ?? {}), kuye: 3 } }),
    won: (s) => verb('fantong', s, { action: 'feed', id: 'kuye' }),
  },
};

test('every kind of the catalogue: won (and lost where it can be) takes the round\'s 体力 exactly once; ✕ before a move is free', () => {
  assert.deepEqual(Object.keys(ROUNDS).sort(), [...DRAWER_KINDS].sort(), 'a row for every kind');
  const base = saveAt();
  const ids = new Set(drawerEntries(content, base, NOW).map(e => e.id));
  for (const [kind, row] of Object.entries(ROUNDS)) {
    assert.ok(ids.has(row.id), `${kind}: dealt at this save (${[...ids]})`);
    const start = () => {
      const s = (row.before ?? (x => x))(offering(saveAt(), row.id));
      const p = verb('drawer', s, { action: 'play' });
      // The door as the page reads it: Look's round.open (rules/drawer.mjs play's reply carries none).
      return { p: ok(p, `${kind} play`), open: drawerOf(p.state).round?.open ?? null };
    };
    // ✕ before a move.
    { const { p } = start(); const c = ok(verb('drawer', p, { action: 'cancel' }), `${kind} cancel`); assert.equal(c.stamina, p.stamina, `${kind}: ✕ before a move is free`); }
    for (const way of ['won', 'lost']) {
      if (!row[way]) continue;
      const { p, open } = start(), r = p.drawer.round;
      const out = row[way](p, r, open);
      const after = ok(out, `${kind} ${way}`);
      assert.equal(after.drawer.round, null, `${kind} ${way}: the round settled`);
      assert.equal(after.drawer.plays[row.id], 1, `${kind} ${way}: one play`);
      // The round's cost once (a fight's own door 体力 is the round's: never twice).
      assert.equal(p.stamina - after.stamina, r.cost, `${kind} ${way}: 体力 ${p.stamina} → ${after.stamina}, the round's ${r.cost}`);
      if (row.either) break; // a card fight's outcome is the fight's own: one settle checked
    }
  }
});

test('outside a round, the drawer\'s games are not played: a practice board, 兽潮, 切磋, 考考你, 对对子, 饭桶', () => {
  const s = { ...saveAt(), companion: { ...(saveAt().companion ?? {}), joined: true, asleep: false, away: null }, bag: { ...(saveAt().bag ?? {}), kuye: 3 } };
  assert.notEqual(verb('win', s, { id: 'wuziqi', stars: 3 }).result.ok, true, 'a practice board');
  const tide = drawerEntries(content, s, NOW).find(e => e.id === 'shouchao'), bout = drawerEntries(content, s, NOW).find(e => e.id === 'qiecuo');
  assert.notEqual(verb('win', s, { id: tide.task, stars: 3 }).result.ok, true, '兽潮');
  assert.notEqual(verb('win', s, { id: bout.task, stars: 3 }).result.ok, true, '切磋');
  assert.notEqual(verb('kao', s, { action: 'open' }).result.ok, true, '考考你');
  assert.notEqual(verb('duizi', s, { action: 'open' }).result.ok, true, '对对子');
  assert.notEqual(verb('fantong', s, { action: 'feed', id: 'kuye' }).result.ok, true, '饭桶');
});

/* ════════ what stays outside ════════ */

test('闭关 is no small game: never in the drawer, and reachable at 0 体力', () => {
  const s = { ...saveAt(), stamina: 0 };
  assert.ok(!drawerEntries(content, s, NOW).some(e => /seclu|biguan/.test(e.id)));
  const l = look(s, content, ctx());
  assert.ok((l.tray ?? []).some(e => e.id === 'seclusion'), 'the tray\'s 闭关 stands');
  const entered = verb('seclude', s, { action: 'enter', focus: 'progress' });
  assert.equal(entered.result.ok, true, JSON.stringify(entered.result).slice(0, 200));
});

test('问签 is no small game (「问签不进抽屉」): never dealt, the tray\'s 问签 till it is shaken, drawn with no round, once a day', () => {
  assert.ok(!DRAWER_KINDS.includes('divine'), 'no kind of the catalogue');
  const s = saveAt();
  assert.ok(!drawerEntries(content, s, NOW).some(e => e.id === 'divine' || e.kind === 'divine'), 'never an entry');
  const l = look(s, content, ctx());
  assert.ok(l.qian, 'the 签筒 is his here');
  assert.ok((l.tray ?? []).some(e => e.id === 'divine' && e.opens === 'divine'), 'the tray\'s 问签');
  const d = verb('divine', s, { action: 'draw' });
  assert.equal(d.result.ok, true, JSON.stringify(d.result).slice(0, 200));
  assert.equal(d.state.drawer?.round ?? null, null, 'no round opened');
  assert.ok(!(look(d.state, content, ctx()).tray ?? []).some(e => e.id === 'divine'), 'drawn: off the tray');
  assert.equal(verb('divine', d.state, { action: 'draw' }).result.refused, 'cast-today', 'one a real day');
});

test('an errand\'s board is still reached its own way (it is no drawer round, and pays the errand)', () => {
  const Q = 'guan-cangjing-shai';
  let s = playTo(content, newState(content, 'zh', NOW), 'wm-chaifang', { now: NOW, policy: 'skip' }).state;
  s = { ...s, tier: 'qi', step: 1, progress: 100, stamina: 100, stamina_at: NOW.toISOString(), quests: { ...s.quests, [Q]: { took: '2026-10-20', have: {} } } };
  s = ok(verb('move', s, { place: 'cangjing' }));
  s = { ...s, stamina: 100, stamina_at: NOW.toISOString() };
  const row = look(s, content, ctx()).tasks.find(t => t.id === 'huarong');
  assert.ok(row && row.status === 'offered' && !row.drawer, 'the errand\'s board stands, no round');
  assert.equal(row.practice, undefined, 'for the errand, not practice');
  const w = ok(verb('win', s, { id: 'huarong', stars: 3 }));
  const d = verb('task', w, { action: 'done', id: 'huarong' });
  ok(d);
  assert.equal(d.result.for, 'errand', 'counted for the errand');
  assert.equal(d.result.drawer, undefined);
});

test('the stage stands no light board, and 留 is gone from the story\'s page', () => {
  const s = saveAt();
  const cards = stageCards(look(s, content, ctx())) ?? [];
  assert.ok(!JSON.stringify(cards).includes('"light"'), 'no light board on the stage');
  const src = ['scripts/cards.js', 'scripts/lingjing.js', 'scripts/stage.mjs'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  for (const gone of ['data-board-keep', 'data-kept-', 'data-panel-keep', "'keep', words().boardKeep", 'keptGroupHtml', 'keepGame(']) assert.ok(!src.includes(gone), gone);
  assert.equal(look(s, content, ctx()).kept, undefined, 'Look carries no 收着的棋局');
});

test('no board stands at a place by itself: the plate\'s deal is gone, and a drawer board played today pays in full again', () => {
  const s = saveAt();
  const l = look(s, content, ctx());
  assert.equal(l.boards, undefined, 'no 今日棋局 on the plate');
  assert.ok(!(l.tasks ?? []).some(t => t.practice), 'no practice board standing here outside a round');
  const src = fs.readFileSync(path.join(ROOT, 'scripts/rules/rotation.mjs'), 'utf8');
  assert.ok(!/plateDealt|advanceDeal|plate_deal/.test(src), 'no plate deal');
  // A board the drawer deals, played twice today already: its next play pays as the first (Hanli 2026-12-09: 「没有重玩的限制了」).
  const e = drawerEntries(content, s, NOW).find(x => x.id.startsWith('board:'));
  assert.ok(e, 'a board among the drawer\'s');
  const id = e.id.slice('board:'.length);
  const p = ok(verb('drawer', offering({ ...s, plays: { day: '2026-10-20', ids: { [id]: 2 } } }, e.id), { action: 'play' }));
  const t = look(p, content, ctx()).tasks.find(x => x.id === id);
  assert.ok(t?.drawer, 'its row is the round\'s');
  assert.equal(t.share, undefined, 'no share of the full');
  const fresh = look(ok(verb('drawer', offering(s, e.id), { action: 'play' })), content, ctx()).tasks.find(x => x.id === id);
  assert.deepEqual(t.pays, fresh.pays, 'it pays what a first play pays');
});

test('the 饭桶\'s 「呸」 (the pot spat back whole) keeps the round open: his move made, nothing spent, fed again to end it', () => {
  const spits = structuredClone(content);
  spits.fantong.quirks = { ...(spits.fantong.quirks ?? {}), refuse: 100, twin: 0 };
  spits.fantong.events = [];
  const s = { ...offering(saveAt(), 'fantong'), bag: { ...(saveAt().bag ?? {}), kuye: 3 } };
  const p = ok(VERBS.drawer(s, spits, ctx(), { action: 'play' }), 'play');
  const spat = VERBS.fantong(p, spits, ctx(), { action: 'feed', id: 'kuye' });
  ok(spat, 'feed');
  assert.equal(spat.result.spat_back, true);
  assert.ok(spat.state.drawer.round?.started, 'the round stands, started');
  assert.equal(spat.state.stamina, p.stamina, 'nothing spent yet');
  const fed = ok(VERBS.fantong(spat.state, content, ctx(), { action: 'feed', id: 'kuye' }), 'fed again');
  assert.equal(fed.drawer.round, null, 'a pot that lands ends it');
  assert.equal(p.stamina - fed.stamina, p.drawer.round.cost);
});

test('the page: a round\'s stage card (对对子) stands alone as an opened board does, and its ✕ is the drawer\'s cancel', () => {
  const page = fs.readFileSync(path.join(ROOT, 'scripts/lingjing.js'), 'utf8');
  assert.match(page, /const drawnStage = \(cards\) => \{ const k = drawerRound\(\)\?\.open\?\.stage;/);
  assert.match(page, /\?\? \(drawn \? \[drawn\] : null\);/, 'soloSlots: the drawn stage card alone');
  assert.match(page, /if \(drawerRound\(\)\?\.open\?\.stage === kind\) return run\('drawer:cancel', drawerCancel\);/, 'putAway: ✕ cancels the round');
  assert.match(page, /if \(open\?\.stage && view\.away\.some/, 'put away before, it comes back when the drawer opens it');
  // The 储物袋 the 饭桶 docks in: shut by him while the round is on it, the round is let go. (The 签 modal is no round's.)
  assert.doesNotMatch(page, /shutQian|drawerOpens\('divine'\)/);
  assert.match(page, /\['\[data-qian-close\]', \(\) => closeQian\(\)\]/);
  assert.match(page, /\['\[data-pouch-close\]', \(\) => shutPouch\(\)\]/);
  assert.match(page.slice(page.indexOf('function shutPouch('), page.indexOf('function shutPouch(') + 200), /if \(drawerOpens\('gear'\)\) run\('drawer:cancel', drawerCancel\);/);
});

test('妖兽出没: the door is Look\'s, read after the load fits the beast — the duel takes it (phone 2026-12-09: 5 of 8 refused)', () => {
  let checked = 0;
  for (let n = 0; n < 8; n++) {
    const day = new Date(NOW.getTime() + n * 86400000);
    const s0 = offering(saveAt(), 'yaoshou');
    const p = verb('drawer', s0, { action: 'play' }, ctx(day));
    const s = ok(p, `play ${n}`);
    assert.equal('open' in p.result, false, 'the play reply carries no door');
    // What the next load does to the save (rules.mjs: standFit on every read), then Look, as the page and the phone read it.
    const loaded = standFit(content, s, day);
    const open = look(loaded, content, ctx(day)).drawer.round?.open;
    if (!open) continue;
    checked++;
    assert.equal(verb(open.opens === 'duel' ? 'duel' : 'play', loaded, { id: open.arg }, ctx(day)).result.ok, true, `day ${n}: ${open.opens} ${open.arg} opens`);
  }
  assert.ok(checked >= 4, `rounds checked: ${checked}`);
});

test('the page opens the round\'s door from Look, never from the play reply', () => {
  const page = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../scripts/lingjing.js'), 'utf8');
  assert.match(page, /const open = drawerRound\(\)\?\.open \?\? null;/);
  assert.doesNotMatch(page, /r\.open \?\? null/);
});

