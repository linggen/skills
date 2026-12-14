// A save written while a cut game still stood keeps loading. 今日传闻 (cut 2026-12-14, Hanli 「去掉吧」) left its tale, the people
// it made, the seeds it used, a hand-in on the stage and a card's `how: 'tale'` in old saves: the rules drop or ignore them, and
// Look, the book and the card book go on working. Each cut game adds its own state below.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, migrate, STATE_VERSION } from '../scripts/state.mjs';
import { look, story, VERBS } from '../scripts/rules.mjs';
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
