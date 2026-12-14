// A save written while a cut game still stood keeps loading. 今日传闻 (cut 2026-12-14, Hanli 「去掉吧」) left its tale, the people
// it made, the seeds it used, a hand-in on the stage and a card's `how: 'tale'` in old saves: the rules drop or ignore them, and
// Look, the book and the card book go on working. Each cut game adds its own state below.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, migrate, STATE_VERSION } from '../scripts/state.mjs';
import { look, story } from '../scripts/rules.mjs';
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
