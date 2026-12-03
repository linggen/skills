// A round of word cards on the page: cards.mjs (the round) and the screen that draws it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { begun, current, answered, opened, answer, next, struck } from '../scripts/cards.mjs';
import { renderPane } from '../scripts/screens.mjs';
import { setLanguage, t, has } from '../scripts/strings.js';

const card = (n, extra = {}) => ({ id: 'w' + n, language: 'en', text: 'half court', meaning: 'm' + n, sentence: 'We play <i>Half Court</i> here.', choices: ['m' + n, 'x', 'y', 'z'], ...extra });

test('a round: the first answer is sent, a word missed comes once more at the end and that answer is not', () => {
  assert.equal(begun([], 'words'), null);
  let step = answer(begun([card(1), card(2)], 'today'), 'x');
  assert.deepEqual(step.send, { word: 'w1', answer: 'forgot' });
  assert.ok(answered(step.round) && step.round.queue.length === 3);
  assert.deepEqual(answer(step.round, 'm1'), { round: step.round, send: null }, 'an answered card takes no second answer');
  step = answer(next(step.round), 'm2');
  assert.deepEqual(step.send, { word: 'w2', answer: 'knew' });
  let round = next(step.round);
  assert.deepEqual([current(round).card.id, current(round).again], ['w1', true]);
  step = answer(round, 'x');
  assert.equal(step.send, null);
  round = next(step.round);
  assert.equal(current(round), null, 'missed twice it does not come a third time');
  assert.deepEqual([round.ok, round.missed, round.from], [1, 1, 'today']);
});

test('a card with no choices is turned over, and the student says whether they knew it', () => {
  const round = opened(begun([card(1, { choices: null })], 'words'));
  assert.ok(round.open && !answered(round));
  assert.deepEqual(answer(round, true).send, { word: 'w1', answer: 'knew' });
  assert.deepEqual(answer(round, false).send, { word: 'w1', answer: 'forgot' });
});

test('struck: the word goes, also from the end of the round, and the door is told it is known for good', () => {
  const first = struck(begun([card(1), card(2)], 'words'));
  assert.deepEqual(first.send, { word: 'w1', answer: 'done' });
  assert.deepEqual([current(first.round).card.id, first.round.ok], ['w2', 1]);
  const missed = answer(begun([card(1), card(2)], 'words'), 'x').round;
  const gone = struck(missed);
  assert.deepEqual(gone.round.queue.map(q => q.card.id), ['w1', 'w2']);
  assert.deepEqual([gone.round.ok, gone.round.missed], [0, 1]);
});

const VIEW = { stage: 'lesson', round: { due: 1, cards: [card(1)] }, words: [{ id: 'w1', language: 'en', text: 'half court', meaning: 'm1', sentence: null, box: 1, last: '2026-11-01T10:00:00.000Z', due: true }],
  today: { items: [], rest_day: false, minutes_done: 0, words_due: [{ id: 'w1' }] }, week: { minutes_done: 0 }, plan: null, proposal: null, unanalysed: [], open_talk: null, weaknesses: [], tips: [], facts: {}, missing_facts: [], level: {}, last_finding: null, homework: [], last_lesson: null, word_counts: { all: 1, due: 1, learned: 0 }, offer: null };
const ctx = { t, has, named: x => x, date: iso => iso, today: { label: 'Monday', day: 1 } };
const draw = (round, speaks = true, tab = 'words') => renderPane({ view: VIEW, tab, pick: { language: 'en', scene: 'work' }, phase: 'idle', expanded: [], filter: 'all', convo: { earlier: [] }, round,
  sound: { mic: { kind: 'never' }, speak: { on: false, can: speaks } }, live: { offer: null } }, ctx);

test('the screen: the word, its sentence with the word standing out and nothing else let through, four choices; after the answer which was right', () => {
  for (const language of ['en', 'zh-Hans']) {
    setLanguage(language);
    const round = begun([card(1)], 'words');
    const html = draw(round);
    assert.ok(html.includes('We play &lt;i&gt;<mark>Half Court</mark>&lt;/i&gt; here.'));
    assert.equal((html.match(/data-act="cards-pick"/g) || []).length, 4);
    assert.ok(html.includes(t('cards.strike')) && html.includes('data-act="cards-hear"') && !html.includes('data-act="cards-next"'));
    const wrong = draw(answer(round, 'x').round);
    assert.ok(wrong.includes('choice right" data-act="cards-pick" data-n="0" disabled') && wrong.includes('choice wrong" data-act="cards-pick" data-n="1" disabled'));
    assert.ok(wrong.includes('data-act="cards-next"') && wrong.includes(t('cards.along')));
    const silent = draw(answer(round, 'm1').round, false);
    assert.ok(!silent.includes('cards-hear') && !silent.includes(t('cards.along')), 'a Mac that cannot read aloud offers no sound');
    const over = draw(next(answer(round, 'm1').round));
    assert.ok(over.includes(t('cards.end.all', { ok: 1 })) && over.includes('data-act="cards-close"'));
    assert.ok(!(html + wrong + over).includes('undefined'));
  }
  setLanguage('en');
});

test('the screen with no choices: the meaning only once it is asked for', () => {
  const round = begun([card(1, { choices: null })], 'words');
  assert.ok(!draw(round).includes('card-meaning') && draw(round).includes('data-act="cards-open"'));
  const open = draw(opened(round));
  assert.ok(open.includes('card-meaning') && open.includes('data-act="cards-knew"') && open.includes('data-act="cards-forgot"'));
});

test('the way in: the Words tab and the start of a lesson offer it while words are due', () => {
  assert.ok(draw(null).includes('data-act="cards-start"'));
  assert.ok(draw(null).includes(t('words.review', { n: 1 })));
});

test('a word keeps the sentence it was met in when its talk is reviewed again and the new review names other words', async () => {
  const { apply } = await import('../scripts/apply.mjs');
  const { make } = await import('../core/index.mjs');
  const rec = (kind, fields, now, id) => make(kind, fields, { device: 'mac', now, id });
  const finding = (id, now, words) => rec('finding', { session: 's1', level: { low: 'B1', high: 'B2' }, strengths: [], weaknesses: [], words }, now, id);
  const records = [
    rec('session', { language: 'en', scene: 'work', started: '2026-11-01T10:00:00.000Z', minutes: 5, lines: [{ who: 'teacher', text: 'Switch! That is what you call out.' }, { who: 'student', text: 'We play half court.' }] }, '2026-11-01T10:10:00.000Z', 's1'),
    finding('f1', '2026-11-01T10:20:00.000Z', [{ text: 'half court', meaning: '半场', line: 2 }]),
    rec('word', { language: 'en', text: 'half court', meaning: '半场', from_session: 's1' }, '2026-11-01T10:20:00.000Z', 'w1'),
    finding('f2', '2026-11-02T10:20:00.000Z', []),
  ];
  const ctx = { for: 'page', now: '2026-11-03T10:00:00.000Z', save: '', device: 'mac', utcOffsetMinutes: 0, newId: k => k + '-x', meaningLanguage: 'Simplified Chinese', firstMeeting: { facts: [] }, ladders: {}, scenes: [], sessionId: null, chats: {}, heardSrc: 'device' };
  const { reply } = apply('view', {}, { records, openTalk: null, tries: {}, guided: {} }, ctx);
  assert.equal(reply.round.cards[0].sentence, 'We play half court.');
});
