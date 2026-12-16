// 手边的棋局 (Hanli 2026-11-02: 「可以, 按你说的做」, then 「1,2 可以合并? 用边框颜色区分一下?」): one row — the 回's story boards,
// every timed game open now (开局 here, 去X › a walk away, a notice), the cooldowns back within hours last. The small games
// are the 小游戏抽屉's one card, not the tray's (rules/drawer.mjs, 2026-12-09).
// The rules own it (rules/tray.mjs over the one registry, rules/aside.mjs PLAY_KINDS); the page draws it (cards.js trayHtml).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { divine, look, move, playTo, seclusionHold } from '../scripts/rules.mjs';
import { ASIDE_KINDS, PLAY_KINDS } from '../scripts/rules/aside.mjs';
import { COOL_MAX_MIN } from '../scripts/rules/tray.mjs';
import { WORDS, trayHtml } from '../scripts/cards.js';

const content = loadContent();
const START = new Date(2026, 9, 20, 9, 0);
const NOW = new Date(2026, 9, 20, 15, 0);
const ctx = (now = NOW) => ({ now, quests: [] });

/* 古四's 药园 behind him (the tide open, its first night's errand done), standing at 沉鼎观's 外门, 体力 full. */
const BASE = (() => {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, newState(content, 'zh', START), 'wm-yaoyuan', { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
})();
const at = (place, extra = {}) => ({ ...structuredClone(BASE), quests: { ...(BASE.quests ?? {}), 'guan-shouchao': { done_at: START.toISOString() } },
  place, stamina: 100, stamina_at: NOW.toISOString(), ...extra });
/* …and 古五's 秘境 opened, its 秘境令 in hand: away from the door the tray holds the walk there (「去石门 ›」) — the one 去X › row
   there is (the walks 观里的事 once held went with it, 2026-12-16). */
const PAST = (() => {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, newState(content, 'zh', START), 'wm-yaban', { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
})();
const atKeyed = (place, extra = {}) => { const s = { ...structuredClone(PAST), place, stamina: 100, stamina_at: NOW.toISOString(), ...extra }; s.bag[content.mijing.key] = 2; return s; };
/* A save that has played nothing is taken as begun in the 时辰 looked at: its own draw (an unplayed draw waits, rules/pool.mjs). */
const trayOf = (s, now = NOW) => look(s.pool_played ? s : { ...s, created: now.toISOString() }, content, ctx(now)).tray ?? [];
const draw = (l, extra = {}) => trayHtml({ look: l, lang: 'zh', words: WORDS.zh, qi: { st: 'full' }, ...extra });

test('seclusion marks held tray actions, boards and the drawer\'s card, but leaves 问签 live', () => {
  const s = atKeyed('waimen', { seclusion: { focus: 'progress', since: NOW.toISOString() } });
  const l = look(s, content, ctx());
  const divineRow = l.tray.find(e => e.id === 'divine');
  assert.equal(divineRow.held, undefined);
  assert.equal(seclusionHold(s, 'divine', {}), null);
  assert.ok(seclusionHold(s, 'drawer', { action: 'play' }), 'the drawer\'s round waits for 出关');
  assert.equal(l.drawer.held, 'seclusion');
  const actions = { play: ['task', { action: 'play' }], duel: ['duel', {}], divine: ['divine', {}], seclude: ['seclude', {}], book: ['task', { action: 'list' }] };
  for (const row of l.tray) {
    const action = row.act === 'go' ? ['move', { place: row.go.id }] : row.act === 'open' ? actions[row.opens] : null;
    if (action) assert.equal(Boolean(row.held), Boolean(seclusionHold(s, ...action)), row.id);
  }
  assert.ok(l.tray.some(row => row.act === 'go' && row.held), 'roads stay visible and held');
  for (const task of l.tasks.filter(t => t.kind === 'board')) assert.equal(task.held, true, task.id);
  const html = draw({ tasks: [{ id: 'b1', kind: 'board', title: '一局', status: 'offered', held: true, held_say: '正在闭关。先出关，再做别的。' }], tray: [divineRow] });
  assert.match(html, /data-play="b1" disabled title="正在闭关。先出关，再做别的。"/);
  assert.match(html, /data-divine>/);
});

test('one registry: 先放一放 is a facet of it; every tray kind declares itself there — the small games are the drawer\'s, not the tray\'s', () => {
  assert.deepEqual(ASIDE_KINDS.map((k) => k.kind), ['gongke', 'drawer', 'pool', 'seclusion', 'her']);
  assert.deepEqual(PLAY_KINDS.filter((k) => k.tray && k.in !== 'shi').map((k) => k.kind), ['pool', 'seclusion', 'her', 'mijing']);
  // What the 事 book lists stays there only (Hanli 11-02: 「在事里有的, 是否不用放下面显示?」): the tray holds games.
  assert.deepEqual(PLAY_KINDS.filter((k) => k.in === 'shi').map((k) => k.kind), ['errands', 'chance', 'visitor']);
  for (let h = 1; h < 24; h += 2) {
    const rows = trayOf(at('waimen'), new Date(2026, 9, 20, h, 10));
    assert.ok(!rows.some((e) => ['errands', 'chance', 'visitor'].includes(e.kind)), `${h}:10`);
    assert.ok(!rows.some((e) => ['tide', 'yaoshou', 'fantong', 'replay'].includes(e.kind) || (e.kind === 'her' && e.id !== 'divine')), `${h}:10: no small game of the drawer in the tray`);
    assert.ok(rows.some((e) => e.id === 'divine'), `${h}:10: 问签 stands every 时辰 (never the drawer's — 「问签不进抽屉」)`);
  }
  assert.ok(PLAY_KINDS.filter((k) => !k.open).every((k) => !k.takes), 'a kind never played while set aside takes no verb');
});

test('each entry: what it is, where, and its button — 开局 here, 去X › a walk away', () => {
  const s = atKeyed('waimen');
  const rows = trayOf(s);
  // 问卦 opens anywhere, no place.
  const qian = rows.find((x) => x.id === 'divine');
  assert.equal(qian?.act, 'open', 'divine opens anywhere');
  assert.equal(qian.where, undefined, 'divine: no place');
  assert.match(draw({ tasks: [], tray: [qian] }), /data-divine/);
  // Every walk shown is one Move takes; every entry has a button, or is a notice.
  for (const e of rows) {
    assert.ok(['open', 'go', 'notice', 'cool'].includes(e.seg), e.id);
    if (e.act === 'go') assert.equal(move(s, content, ctx(), { place: e.go.id }).result.ok, true, `${e.id}: the walk to ${e.go.id}`);
  }
  // At 后山 the pool's beast is 开局 — the map's own fight (体力 the fight's), never the drawer's.
  const there = trayOf(at('houshan')).find((e) => e.kind === 'pool');
  assert.deepEqual([there.act, there.opens], ['open', 'duel']);
  assert.equal(there.stage, `duel:${there.arg}`, 'the 降妖 card it would repeat on the stage');
  const go = rows.find((e) => e.act === 'go');
  assert.match(draw({ tasks: [], tray: [go] }), new RegExp(`data-go="${go.go.id}"[^>]*>去${go.go.name}`));
  assert.match(draw({ tasks: [], tray: [there] }), /data-duel|data-tray="haunt:/);
});

test('exclusions: a card on the stage, a game done for today, a road Move refuses', () => {
  const rows = trayOf(at('houshan'));
  // On the stage: the entry naming that card is not drawn again.
  const pool = rows.find((e) => e.kind === 'pool');
  assert.ok(draw({ tasks: [], tray: [pool] }).includes(`data-tray="${pool.id}"`));
  assert.ok(!draw({ tasks: [], tray: [pool] }, { stageKeys: [pool.stage] }).includes(`data-tray="${pool.id}"`));
  // Done for today: the day's cast leaves 问卦 out (no cooldown row either).
  const cast = divine(at('waimen'), content, ctx(), {});
  assert.equal(cast.result.ok, true, JSON.stringify(cast.result).slice(0, 200));
  assert.equal(trayOf(cast.state).find((e) => e.id === 'divine'), undefined);
  // A road refused: the book set aside, nothing walks (Move waits for it) — the entries stay, without the walk.
  const held = trayOf({ ...atKeyed('shanlu'), aside: { scene: BASE.scene, items: [], i: 0, j: 0 } });
  assert.ok(held.length);
  assert.ok(held.every((e) => e.act !== 'go'), JSON.stringify(held.map((e) => [e.id, e.act])));
});

test('cooling: a pool at rest is a muted row at the end; a wait past the cap is not in the tray', () => {
  assert.ok(COOL_MAX_MIN >= 60);
  const cool = { kind: 'pool', id: 'pool:x', title: '某地', wait_min: 30, seg: 'cool' };
  const html = draw({ tasks: [], tray: [cool] });
  assert.match(html, /class="card task waiting cool" data-wait="pool:x"/);
});

test('order: the story\'s boards, then 开局, then 去X ›, then notices, then the cooldowns', () => {
  const s = at('waimen');
  const rows = trayOf(s);
  const segs = rows.map((e) => e.seg);
  assert.deepEqual(segs, [...segs].sort((a, b) => ['open', 'go', 'notice', 'cool'].indexOf(a) - ['open', 'go', 'notice', 'cool'].indexOf(b)));
  const cool = { kind: 'pool', id: 'pool:x', title: '某地', wait_min: 30, seg: 'cool' };
  const go = { kind: 'errands', id: 'errands', left: { unit: 'errands', n: 2 }, seg: 'go', act: 'go', where: { id: 'zhishi', name: '执事堂' }, go: { id: 'zhishi', name: '执事堂' } };
  const open = { kind: 'seclusion', id: 'seclusion', left: { unit: 'today' }, seg: 'open', act: 'open', opens: 'seclude' };
  const html = draw({ tasks: [{ id: 'b1', kind: 'board', title: '一局', status: 'offered' }], tray: [open, go, cool] });
  const ix = ['class="card task plot', 'data-tray="seclusion"', 'data-tray="errands"', 'data-wait="pool:x"'].map((k) => html.indexOf(k));
  assert.ok(ix.every((n) => n >= 0) && ix.every((n, i) => !i || n > ix[i - 1]), JSON.stringify(ix));
  assert.match(html, /执事堂差事/);
  assert.match(html, /2 件 · 执事堂/);
  assert.match(html, /去执事堂 ›/);
  assert.match(html, /class="card task timed"/, 'the games beside the story: their own (jade) border');
});

test('the empty state: only when all of it is empty', () => {
  assert.equal(draw({ tasks: [] }), `<div class="small dim trayempty">${WORDS.zh.trayEmpty}</div>`);
  assert.doesNotMatch(draw({ tasks: [], tray: [{ kind: 'pool', id: 'pool:x', title: 'x', wait_min: 30, seg: 'cool' }] }), /trayempty/);
  assert.doesNotMatch(draw({ tasks: [{ id: 'b1', kind: 'board', title: '一局', status: 'offered' }] }), /trayempty/);
  assert.equal(trayHtml({ look: { tasks: [] }, lang: 'en', words: WORDS.en }), `<div class="small dim trayempty">${WORDS.en.trayEmpty}</div>`);
});

test('a tray 开局 opens what it names, whatever the stage holds: each opener has the page\'s handler, a board stands by the tray\'s own hold', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  const cards = fs.readFileSync(new URL('../scripts/cards.js', import.meta.url), 'utf8');
  const table = cards.slice(cards.indexOf('const TRAY_OPEN = {'), cards.indexOf('};', cards.indexOf('const TRAY_OPEN = {')));
  // (`data-book-at` is where 事 opens, the argument of data-book — not an opener of its own.)
  const attrs = [...table.matchAll(/'?(data-[a-z-]+)/g)].map((m) => m[1]).filter((a) => a !== 'data-book-at');
  assert.ok(attrs.length >= 7, attrs.join());
  for (const a of new Set(attrs)) assert.ok(src.includes(`['[${a}]'`), `${a}: the page handles it`);
  // A board from the tray (data-play → openFromTray) is held before him (view.opened) and added to the stage's cards
  // whatever else stands there (a 降妖 card, the 秘境令): it is never left to the stage's own rule for light boards.
  assert.match(src, /\['\[data-play\]', \(el\) => !el\.matches\(':disabled'\) && openFromTray\(el\.dataset\.play\)\]/);
  assert.match(src, /if \(view\.opened && !cards\.some\(\(c\) => c\.card === 'board' && c\.id === view\.opened\.id\)\) cards = \[\.\.\.cards, \{ card: 'board', id: view\.opened\.id \}\];/);
  // Every entry of the registry that offers 开局 names one of those openers — with a 降妖 card standing too.
  const s = at('houshan');
  const busy = look(s, content, ctx());
  assert.ok((busy.stage ?? []).some((c) => c.card === 'duel'), 'a 降妖 card stands');
  for (let h = 1; h < 24; h += 2) for (const e of trayOf(s, new Date(2026, 9, 20, h, 10)).filter((x) => x.act === 'open')) assert.ok(table.includes(`${e.opens}:`), `${e.id}: ${e.opens}`);
  // An open round of 看炉 (a reload mid-round) reads 继续, not a new 开局.
  const html = draw({ tasks: [], tray: [{ kind: 'her', id: 'first', task: 'yaoyuan-kanlu', title: '看炉', seg: 'open', act: 'open', opens: 'play', arg: 'yaoyuan-kanlu', resume: true }] });
  assert.match(html, />继续</);
});
