// 手边的棋局 (Hanli 2026-11-02: 「可以, 按你说的做」, then 「1,2 可以合并? 用边框颜色区分一下?」): one row — the 回's story boards,
// every timed or daily game open now (开局 here, 去X › a walk away, a notice), the cooldowns back within hours last.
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
const T = content.tasks.tasks.find((t) => t.shouchao);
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
/* A save that has played nothing is taken as begun in the 时辰 looked at: its own draw (an unplayed draw waits, rules/pool.mjs). */
const trayOf = (s, now = NOW) => look(s.pool_played ? s : { ...s, created: now.toISOString() }, content, ctx(now)).tray ?? [];
const draw = (l, extra = {}) => trayHtml({ look: l, lang: 'zh', words: WORDS.zh, qi: { st: 'full' }, ...extra });

test('seclusion marks held tray actions and boards, but leaves divination live', () => {
  const s = at('waimen', { seclusion: { focus: 'progress', since: NOW.toISOString() } });
  const l = look(s, content, ctx());
  const tide = l.tray.find(e => e.id === T.id), divineRow = l.tray.find(e => e.id === 'divine');
  assert.ok(seclusionHold(s, 'task', { action: 'play', id: T.id }));
  assert.equal(tide.held, true);
  assert.equal(divineRow.held, undefined);
  assert.equal(seclusionHold(s, 'divine', {}), null);
  const actions = { play: ['task', { action: 'play' }], duel: ['duel', {}], duizi: ['duizi', { action: 'open' }], divine: ['divine', {}], gear: ['fantong', { action: 'info' }], seclude: ['seclude', {}], book: ['task', { action: 'list' }] };
  for (const row of l.tray) {
    const action = row.act === 'go' ? ['move', { place: row.go.id }] : row.act === 'open' ? actions[row.opens] : null;
    if (action) assert.equal(Boolean(row.held), Boolean(seclusionHold(s, ...action)), row.id);
  }
  assert.ok(l.tray.some(row => row.act === 'go' && row.held), 'roads stay visible and held');
  for (const task of l.tasks.filter(t => t.kind === 'board')) assert.equal(task.held, true, task.id);
  const html = draw({ tasks: [{ id: 'b1', kind: 'board', title: '一局', status: 'offered', held: true, held_say: tide.held_say }], tray: [tide, divineRow] });
  assert.match(html, /data-play="b1" disabled title="正在闭关。先出关，再做别的。"/);
  assert.match(html, new RegExp(`data-play="${T.id}" disabled title="正在闭关。先出关，再做别的。"`));
  assert.match(html, /data-divine>/);
});

test('one registry: 先放一放 is a facet of it (its kinds unchanged); every tray kind declares itself there', () => {
  assert.deepEqual(ASIDE_KINDS.map((k) => k.kind), ['replay', 'gongke', 'fantong', 'pool', 'tide', 'seclusion', 'her']);
  assert.deepEqual(PLAY_KINDS.filter((k) => k.tray && k.in !== 'shi').map((k) => k.kind), ['fantong', 'pool', 'yaoshou', 'tide', 'seclusion', 'her', 'board', 'happening', 'mijing']);
  // What the 事 book lists stays there only (Hanli 11-02: 「在事里有的, 是否不用放下面显示?」): the tray holds games.
  assert.deepEqual(PLAY_KINDS.filter((k) => k.in === 'shi').map((k) => k.kind), ['errands', 'chance', 'visitor']);
  for (let h = 1; h < 24; h += 2) {
    const rows = trayOf(at('waimen'), new Date(2026, 9, 20, h, 10));
    assert.ok(!rows.some((e) => ['errands', 'chance', 'visitor'].includes(e.kind)), `${h}:10`);
  }
  assert.ok(PLAY_KINDS.filter((k) => !k.open).every((k) => !k.takes), 'a kind never played while set aside takes no verb');
});

test('each entry: what it is, what is left, where, and its button — 开局 here or anywhere, 去X › a walk away', () => {
  const s = at('waimen');
  const rows = trayOf(s);
  const tide = rows.find((e) => e.id === T.id);
  assert.deepEqual({ seg: tide.seg, act: tide.act, opens: tide.opens, arg: tide.arg, left: tide.left, task: tide.task },
    { seg: 'open', act: 'open', opens: 'play', arg: T.id, left: { unit: 'night', n: 1 }, task: T.id }, '兽潮 in the 观: 开局');
  // (闭关 is in the 小游戏池, drawn by the 时辰 — tests/pool.test.mjs; 问卦 stands every 时辰.)
  for (const id of ['divine']) {
    const e = rows.find((x) => x.id === id);
    assert.equal(e?.act, 'open', `${id} opens anywhere`);
    assert.equal(e.where, undefined, `${id}: no place`);
  }
  // Every walk shown is one Move takes; every entry has a button, or is a notice.
  for (const e of rows) {
    assert.ok(['open', 'go', 'notice', 'cool'].includes(e.seg), e.id);
    if (e.act === 'go') assert.equal(move(s, content, ctx(), { place: e.go.id }).result.ok, true, `${e.id}: the walk to ${e.go.id}`);
  }
  // 妖兽出没 from the 外门 is a walk to its pool — and the walk is taken; there, 开局 is the pool's own fight.
  const away = rows.find((e) => e.id === 'yaoshou');
  assert.equal(away.act, 'go');
  assert.deepEqual(away.left, { unit: 'batch', n: content.balance.events.yaoshou.batch, of: content.balance.events.yaoshou.batch });
  const walked = move(s, content, ctx(), { place: away.go.id });
  assert.equal(walked.result.ok, true);
  // (The arrival may meet something first; standing there with the beast up, it is 开局.)
  const there = trayOf({ ...s, place: away.go.id }).find((e) => e.id === 'yaoshou');
  assert.deepEqual([there.act, there.opens], ['open', 'duel']);
  assert.equal(there.stage, `duel:${there.arg}`, 'the 降妖 card it would repeat on the stage');
  const out = s;
  // The page: 开局 opens the board by its own opener, 去X › walks.
  const html = draw({ tasks: [], tray: trayOf(out).filter((e) => e.id === away.id) });
  assert.match(html, new RegExp(`data-go="${away.go.id}"[^>]*>去${away.go.name}`));
  assert.match(draw({ tasks: [], tray: rows.filter((e) => e.id === T.id) }), new RegExp(`data-play="${T.id}"`));
  assert.match(draw({ tasks: [], tray: rows.filter((e) => e.id === 'divine') }), /data-divine/);
});

test('对对子 once its scene is behind him: today\'s couplets at the 讲堂, walked to from elsewhere', () => {
  const t = content.aigames.duizi.teachers[0];
  const s = at('waimen', { done_scenes: [...BASE.done_scenes, t.after] });
  // In the 小游戏池: first of its 时辰's three in some 时辰 of the week (the row deals one at a time, tests/pool.test.mjs).
  const hours = Array.from({ length: 84 }, (_, i) => new Date(2026, 9, 20 + Math.floor(i / 12), 1 + 2 * (i % 12), 10));
  const drawnAt = (st) => hours.map((h) => trayOf(st, h).find((x) => x.id === 'duizi')).find(Boolean);
  const e = drawnAt(s);
  assert.equal(e.left.unit, 'couplets');
  assert.equal(e.left.n, content.aigames.duizi.rounds);
  assert.equal(e.act, 'go');
  assert.equal(e.go.id, t.at);
  assert.equal(drawnAt({ ...s, place: t.at }).act, 'open', 'at the 讲堂: 开局');
  assert.equal(drawnAt(at('waimen')), undefined, 'before its scene: not there');
});

test('exclusions: a card on the stage, a game done for today, a road Move refuses', () => {
  const s = at('waimen');
  const rows = trayOf(s);
  // On the stage: the entry naming that card is not drawn again; its task never doubles as a story board.
  const tide = rows.find((e) => e.id === T.id);
  const story = { id: T.id, kind: 'board', title: '兽潮 · 第1潮', status: 'offered', tide: true };
  const focused = [tide];
  assert.doesNotMatch(draw({ tasks: [story], tray: focused }, { stageKeys: [tide.stage] }), new RegExp(`data-play="${T.id}"`));
  assert.equal(draw({ tasks: [story], tray: focused }).split(`data-play="${T.id}"`).length, 2, 'drawn once, as the tray entry');
  // Done for today: the day's cast leaves 问卦 out (no cooldown row either).
  const cast = divine(s, content, ctx(), {});
  assert.equal(cast.result.ok, true, JSON.stringify(cast.result).slice(0, 200));
  assert.equal(trayOf(cast.state).find((e) => e.id === 'divine'), undefined);
  // A road refused: the book set aside, nothing walks (Move waits for it) — the entries stay, without the walk.
  const held = trayOf({ ...at('shanlu'), aside: { scene: BASE.scene, items: [], i: 0, j: 0 } });
  assert.ok(held.length);
  assert.ok(held.every((e) => e.act !== 'go'), JSON.stringify(held.map((e) => [e.id, e.act])));
});

test('cooling: only a wait back within hours, muted at the row\'s end; a longer one is not in the tray', () => {
  const s = at('waimen');
  const every = content.balance.events.shouchao.every_h * 60;
  const just = { ...s, shouchao: { ...(s.shouchao ?? {}), n: 1 }, events: { ...(s.events ?? {}), shouchao: { at: new Date(NOW.getTime() - 10 * 60_000).toISOString(), day: null, n: 1 } } };
  const cool = trayOf(just).find((e) => e.id === T.id);
  assert.equal(cool.seg, 'cool');
  assert.equal(cool.wait_min, every - 10);
  assert.ok(cool.act === undefined, 'nothing to start');
  // A wait past the cap (a clock set ahead): out.
  const far = { ...just, events: { ...just.events, shouchao: { ...just.events.shouchao, at: new Date(NOW.getTime() + COOL_MAX_MIN * 60_000).toISOString() } } };
  assert.equal(trayOf(far).find((e) => e.id === T.id), undefined);
  const crowded = draw({ tasks: [], tray: trayOf(just) });
  assert.doesNotMatch(crowded, new RegExp(`data-wait="${T.id}"`), 'three playable rows fill the normal-day tray first');
  const html = draw({ tasks: [], tray: [cool] });
  assert.match(html, new RegExp(`class="card task waiting cool" data-wait="${T.id}"`));
  assert.match(html, /兽潮 · 第1潮/);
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
  assert.ok(attrs.length >= 8, attrs.join());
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
  // An open round of 本王考考你 (a reload mid-round) reads 继续, not a new 开局.
  const html = draw({ tasks: [], tray: [{ kind: 'her', id: 'kao', task: 'benwang-kao', title: '本王考考你', seg: 'open', act: 'open', opens: 'play', arg: 'benwang-kao', resume: true }] });
  assert.match(html, />继续</);
});
