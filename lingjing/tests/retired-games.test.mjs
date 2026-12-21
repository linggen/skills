// A save written while a cut game still stood keeps loading. 今日传闻 (cut 2026-12-14, Hanli 「去掉吧」) left its tale, the people
// it made, the seeds it used, a hand-in on the stage and a card's `how: 'tale'` in old saves: the rules drop or ignore them, and
// Look, the book and the card book go on working. Each cut game (砍价, 押宝, 对对子 too, same day) adds its own state below.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WORDS } from '../scripts/cards.js';
import { LEDGER_KINDS } from '../scripts/rules/ledger.mjs';
import { loadContent } from '../scripts/content.mjs';
import { newState, migrate, STATE_VERSION } from '../scripts/state.mjs';
import { look, story, VERBS } from '../scripts/rules.mjs';
import { drawerEntries } from '../scripts/rules/drawer.mjs';
import { cardBook } from '../scripts/rules/cards.mjs';
import { everyJuan } from './prologue.mjs';

const content = everyJuan(loadContent());
const NOW = new Date('2026-12-14T10:00:00');
const ctx = () => ({ now: NOW, quests: [] });
const fresh = () => ({ ...newState(content, 'zh', NOW), scene: null, chapter: '02-yan', ended: ['00-prologue', '01-ji', '02-yan'], tier: 'core', place: 'sishui' });

test('今日传闻 left in an old save is dropped on load; Look, the book and the card book do not throw', () => {
  const old = {
    ...fresh(), version: STATE_VERSION,
    tale: { day: '2026-12-13', title: '河上灯', steps: [{ kind: 'board' }], at: 0 },
    known: [{ id: 'old-li', name: '老李', role: '渔夫', voice: '慢', from: '河上灯' }],
    seeds_used: ['lantern'], story_told: '2026-12-13T09:00:00.000Z',
    handed: [{ id: 'tale:x', tale: true, title: '河上灯', paid: { progress: 3 } }, { id: 'real-errand', paid: { progress: 1 } }],
    card_from: { mucao: { how: 'tale', title: '河上灯' } },
    cards: ['mucao'],
  };
  const s = migrate(old, content);
  for (const k of ['tale', 'known', 'seeds_used', 'story_told']) assert.equal(s[k], undefined, `${k} dropped`);
  assert.deepEqual(s.handed.map(h => h.id), ['real-errand'], 'only the tale\'s hand-in goes');
  assert.doesNotThrow(() => look(s, content, ctx()));
  assert.doesNotThrow(() => story(s, content, ctx()));
  const book = cardBook(content, s);
  assert.ok(book.every(c => c.from.how !== 'tale'), 'no card is read as made by a tale');
  assert.doesNotThrow(() => look(old, content, ctx()), 'even unfitted, Look does not trip on them');
});

test('砍价 left in an old save is dropped on load; the shelf sells at its list price and Look carries no haggle', () => {
  const old = {
    ...fresh(), version: STATE_VERSION, chapter: '00-zhuji', scene: null, ended: ['00-prologue', '00-waimen'], tier: 'qi', step: 0, place: 'zhishi', wealth: 500,
    haggle: { day: '2026-12-13', deals: { zhishi: 2 }, paid: { 'caoren-zha': { place: 'yanwu', price: 50 } }, walked: ['mend-pill'], haggled: ['caoren-zha'],
      open: { item: 'caoren-zha', place: 'zhishi', list: 60, floor: 50, ask: 57, qty: 1, mood: 2, used: ['regular'], countered: false } },
  };
  const s = migrate(old, content);
  assert.equal(s.haggle, undefined, 'dropped');
  const l = look(s, content, ctx());
  assert.equal(l.haggle, undefined, 'Look carries none');
  assert.equal(VERBS.haggle, undefined, 'no verb');
  const item = l.place.shelf.find(i => i.id === 'mend-pill');
  assert.ok(item?.buy > 0, 'the shelf still sells it');
  const bought = VERBS.trade(s, content, ctx(), { action: 'buy', id: 'mend-pill' });
  assert.equal(bought.result.ok, true, JSON.stringify(bought.result).slice(0, 200));
  assert.equal(bought.state.wealth, 500 - item.buy, 'at the list price');
  assert.equal(bought.state.haggle, undefined, 'a buy no longer writes the haggle ledger');
});

test('押宝 left in an old save (its task done or offered, a kept win) loads; the 坊市 stands with its shop and no game', () => {
  for (const held of [{ status: 'done', period: '2026-12-13', done_at: '2026-12-13T08:00:00.000Z' }, { status: 'offered' }]) {
    const old = {
      ...fresh(), version: STATE_VERSION, chapter: '01-ji', scene: null, ended: ['00-prologue', '00-waimen', '00-zhuji', '01-ji'], done_scenes: Object.keys(content.chapters['01-ji'].scenes), tier: 'foundation', step: 0, place: 'fangshi', wealth: 500,
      tasks: { yabao: held }, wins: { yabao: { at: '2026-12-13T08:00:00.000Z', stars: 1 } }, grades: { yabao: 'qi-zero' }, stars: { yabao: 1 },
    };
    const s = migrate(old, content);
    const l = look(s, content, ctx());
    assert.ok(!(l.tasks ?? []).some(t => t.id === 'yabao'), 'no such task is offered');
    assert.ok(l.place.shelf.length > 0, 'the stall still sells');
    assert.equal(VERBS.win(s, content, ctx(), { id: 'yabao' }).result.refused !== undefined, true, 'a win on it is refused, not thrown');
    story(s, content, ctx());
  }
});

test('对对子 left in an old save (its state, a drawer offer or an open round on it) loads; the drawer deals only games that have a row', () => {
  const base = {
    ...fresh(), version: STATE_VERSION, chapter: '01-ji', scene: null, ended: ['00-prologue', '00-waimen', '00-zhuji', '01-ji'], done_scenes: Object.keys(content.chapters['01-ji'].scenes),
    tier: 'foundation', step: 0, place: 'jiangtang', wealth: 500, stamina: 100, stamina_at: new Date().toISOString(),
    duizi: { day: '2026-12-13', round: { up: '云对雨', rung: 'one', pending: false, mark: 'dui' }, marks: { one: { good: 2 } }, closed: true },
  };
  const ids = (s) => new Set(drawerEntries(content, s, NOW).map(e => e.id));
  for (const drawer of [
    { seq: 4, plays: { duizi: 3, old: 1 }, closes: { duizi: 1 }, offer: { id: 'duizi', seq: 4 } },
    { seq: 4, plays: { duizi: 3 }, closes: {}, round: { rid: 'r-old', id: 'duizi', kind: 'duizi', cost: 5, started: true, opened: true, open: { opens: 'duizi', stage: 'duizi' } } },
  ]) {
    const s = migrate({ ...base, drawer }, content);
    assert.equal(s.duizi, undefined, 'its state is dropped');
    assert.equal(s.drawer.round ?? null, null, 'a round open on it is let go');
    const l = look(s, content, ctx());
    assert.ok(!l.duizi, 'Look carries none');
    assert.notEqual(l.drawer?.offer?.id, 'duizi', 'the card is no longer it');
    assert.ok(!l.drawer?.offer || ids(s).has(l.drawer.offer.id), 'the offer is a game that has a row');
    assert.equal(VERBS.duizi, undefined, 'no verb');
    for (const args of [{ action: 'look' }, { action: 'play' }, { action: 'cancel' }]) {
      const r = VERBS.drawer(s, content, ctx(), args);
      assert.ok(r.result, `drawer ${args.action} answers`);
      assert.notEqual(r.state?.drawer?.round?.id, 'duizi');
    }
    story(s, content, ctx());
  }
});

/* 银月的心事 (cut 2026-12-21, Hanli: 「yinyue的心事, 不太好玩, 去掉吧.」): the ask must not come back — no verb, no Look field, no
   card, no pool, no source that names it (state.mjs RETIRED_KEYS alone, to drop an old save's). The answers it already wrote
   into the 恩仇簿 stay readable. */
test('银月的心事 left in an old save: its state is dropped on load, its answers still read in the 恩仇簿, the ask is gone', () => {
  const old = {
    ...fresh(), version: STATE_VERSION, companion: { joined: '2026-09-29' },
    xinshi: { day: '2026-12-13', id: 'life-01', done: false, asked: ['life-01'] },
    ledger: [{ who: 'yinyue', kind: '心', what: { zh: '今日过得如何？本王听着。', en: 'How did your day go?' }, said: '还行，吃了面', chapter: '02-yan', day: '2026-12-13', at: 'xinshi:2026-12-13' }],
  };
  const s = migrate(old, content);
  assert.equal(s.xinshi, undefined, 'dropped');
  assert.equal(s.ledger.length, 1, 'the answer is kept');
  const l = look(s, content, ctx());
  assert.equal(l.xinshi, undefined, 'Look carries no question');
  assert.ok(l.stage.every(c => c.card !== 'xinshi'), 'no card over the stage');
  const row = l.ledger.find(e => e.kind === '心');
  assert.equal(row?.said, '还行，吃了面');
  assert.equal(row?.what, '今日过得如何？本王听着。');
  assert.doesNotThrow(() => look(old, content, ctx()), 'even unfitted, Look does not trip on it');
  assert.equal(VERBS.xinshi, undefined, 'no verb');
  assert.equal(content.xinshi, undefined, 'no question pool');
  assert.equal(WORDS.zh.ledgerKinds['心'], '心', 'the old kind still has its label');
});

test('银月的心事 stays gone: no source file or world file names it, and the ledger writes no 心', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]);
  const live = ['scripts', 'worlds', 'guide', 'tools'].flatMap(d => fs.existsSync(path.join(root, d)) ? files(path.join(root, d)) : []).filter(f => /\.(m?js|json|md)$/.test(f));
  assert.ok(live.length > 50, 'the walk found the sources');
  const named = live.filter(f => /xinshi|银月的心事/.test(fs.readFileSync(f, 'utf8'))).map(f => path.relative(root, f));
  assert.deepEqual(named, ['scripts/state.mjs'], 'only the drop of an old save\'s state names it');
  assert.equal(fs.existsSync(path.join(root, 'worlds/jiuding/xinshi.json')), false);
  assert.equal(fs.existsSync(path.join(root, 'scripts/rules/xinshi.mjs')), false);
  assert.ok(!LEDGER_KINDS.includes('心'), 'a new 心 is never written');
});
