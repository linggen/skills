// A round of word cards (round.mjs) and what an answer does to a word (view.mjs wordsOf).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, problem, view, wordRound, ROUND_WORDS } from '../index.mjs';
import { UTC } from './support.mjs';

const word = (n, extra = {}) => ({ id: 'w' + n, language: 'en', text: 'word ' + n, meaning: 'meaning ' + n, sentence: 'A word ' + n + ' here.', last: '2026-11-0' + (1 + (n % 9)) + 'T10:00:00.000Z', due: true, box: 1, ...extra });
const many = n => Array.from({ length: n }, (_, i) => word(i));

test('a round is the due words only, the longest waiting first, ten at most; `due` counts them all', () => {
  const round = wordRound(many(14).concat(word(50, { due: false })), 100);
  assert.equal(round.due, 14);
  assert.equal(round.cards.length, ROUND_WORDS);
  const last = new Map(many(14).map(w => [w.id, w.last]));
  assert.deepEqual(round.cards.map(c => last.get(c.id)), round.cards.map(c => last.get(c.id)).sort());
  assert.deepEqual(wordRound([], 1), { due: 0, cards: [] });
});

test('four meanings: the right one and three others, all different, the same all day and placed differently from word to word', () => {
  const words = many(10);
  const round = wordRound(words, 100);
  for (const card of round.cards) {
    assert.equal(card.choices.length, 4);
    assert.equal(new Set(card.choices).size, 4);
    assert.ok(card.choices.includes(card.meaning));
  }
  assert.deepEqual(wordRound(words.slice().reverse(), 100), round, 'the order the words come in does not matter');
  assert.ok(new Set(round.cards.map(c => c.choices.indexOf(c.meaning))).size > 1, 'the right one moves');
  assert.notDeepEqual(wordRound(words, 101).cards.map(c => c.choices), round.cards.map(c => c.choices), 'another day, another order');
});

test('the others come from words of the same language, due or not; too few different meanings: no choices', () => {
  const zh = [0, 1, 2, 3].map(n => word(n, { id: 'zh' + n, language: 'zh', meaning: 'chinese ' + n }));
  const en = [word(1), word(2, { due: false }), word(3, { due: false }), word(4, { due: false })];
  const [card] = wordRound([...en, ...zh.map(w => ({ ...w, due: false }))], 5).cards;
  assert.ok(card.choices.every(c => c.startsWith('meaning ')));
  assert.equal(wordRound(en.slice(0, 3), 5).cards[0].choices, null);
  assert.equal(wordRound([word(1), word(2, { meaning: 'Same' }), word(3, { meaning: ' same ' }), word(4, { meaning: 'other' })], 5).cards[0].choices, null, 'the same meaning twice is one');
});

const at = (day, hour = 10) => '2026-11-' + String(day).padStart(2, '0') + 'T' + hour + ':00:00.000Z';
let n = 0;
const rec = (kind, fields, now) => make(kind, fields, { device: 'mac', now, id: kind + ++n });
const noted = rec('word', { language: 'en', text: 'half court', meaning: '半场', from_session: 's1' }, at(1));
const of = (log, day) => view(log, at(day, 12), UTC).words[0];

test('knew: a step on and later next time; forgot: the first step and back the next day; done: never again, whatever comes after', () => {
  assert.equal(of([noted], 1).due, false);
  assert.equal(of([noted], 2).due, true);
  const knew = rec('review', { word: noted.id, ok: true }, at(2));
  assert.deepEqual([of([noted, knew], 3).due, of([noted, knew], 4).due, of([noted, knew], 4).box], [false, true, 2]);
  const forgot = rec('review', { word: noted.id, ok: false }, at(4));
  assert.deepEqual([of([noted, knew, forgot], 4).due, of([noted, knew, forgot], 5).due, of([noted, knew, forgot], 5).box], [false, true, 1]);
  const done = rec('review', { word: noted.id, ok: true, done: true }, at(5));
  const later = rec('review', { word: noted.id, ok: false }, at(6));
  assert.deepEqual([of([noted, done, later], 28).due, of([noted, done, later], 28).box], [false, 5]);
});

test('`done` is true or not there', () => {
  assert.equal(problem(rec('review', { word: 'w', ok: true, done: true }, at(1))), null);
  assert.throws(() => rec('review', { word: 'w', ok: true, done: false }, at(1)));
});
