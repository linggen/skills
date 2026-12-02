// The lesson's set-up and what is on record (view.mjs: offer, onRecord): facts for the aim a lesson starts with and for
// what the teacher may hold the student to. No sentence is built there; the lock in locks.test.mjs holds that.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, offer, onRecord, view, week, MAX_AIM_FOCUS, AIM_RESULTS, HOMEWORK_MARKS, HOMEWORK_STATES, FOCUS_SOURCES, DEFAULT_LESSON_MINUTES } from '../index.mjs';
import { UTC, fixtureLog } from './support.mjs';

// The fixture talks are in English until 2026-11-04; the lessons below come after them.
const NOW = '2026-11-27T10:00:00.000Z'; // a Friday; the week began on Monday 2026-11-23
const at = (day, hour = 10) => '2026-11-' + String(day).padStart(2, '0') + 'T' + String(hour).padStart(2, '0') + ':00:00.000Z';
const LINES = [{ who: 'teacher', text: 'Did you do your homework?' }, { who: 'student', text: 'Yes, I did it.' }, { who: 'teacher', text: 'Write three sentences.' }, { who: 'student', text: 'Okay.' }];
const lesson = (id, day, extra = {}) => make('session', { language: 'en', scene: 'daily talk', started: at(day), minutes: 12, lines: LINES, ...extra }, { device: 'mac', now: at(day, 11), id });
const marking = (id, session, day, extra) => make('finding', { session, level: { low: 'A2', high: 'B1' }, strengths: [], weaknesses: [], words: [], ...extra }, { device: 'mac', now: at(day, 12), id });
const plan = (id, week, extra = {}) => make('plan', { minutes_per_day: 15, days_per_week: 3, focus: ['third_person_s', 'short_answers'], week, why: 'steady', ...extra }, { device: 'mac', now: at(5), id });
const agreed = (id, planId) => make('agreed', { plan: planId }, { device: 'mac', now: at(5, 12), id });
const day = (n, minutes) => ({ day: n, items: [{ kind: 'talk', label: 'a talk', minutes }] });
const keysOf = list => list.focus.map(f => f.key);

// A log of the six fixture talks: two languages, weak points, no plan.
const base = () => fixtureLog();

test('the offer with no plan: the weak points of the language, most quotes first, at most three, and the default length', () => {
  const o = offer(base(), NOW, UTC, { language: 'en' });
  assert.deepEqual(keysOf(o), ['past_tense_dropped', 'third_person_s', 'missing_article']);
  assert.ok(o.focus.every(f => f.from === FOCUS_SOURCES.weak_point && typeof f.label === 'string'));
  assert.equal(o.focus.length, MAX_AIM_FOCUS);
  assert.equal(o.minutes, DEFAULT_LESSON_MINUTES);
  assert.deepEqual(o.homework, []);
  assert.equal(o.language, 'en');
  assert.deepEqual(keysOf(offer(base(), NOW, UTC, { language: 'zh' })), ['word_order', 'le_misuse', 'measure_word']);
  assert.equal(offer(base(), NOW, UTC).language, null, 'no language: every language is considered');
});

test('the offer with a plan: its focus first, then the weak points; the length is the plan\'s day, or its minutes a day on a rest day', () => {
  const p = plan('p1', [day(5, 25), day(1, 15)], { minutes_per_day: 25 }); // Friday is day 5
  const log = base().concat([p, agreed('a1', 'p1')]);
  const o = offer(log, NOW, UTC, { language: 'en' });
  assert.deepEqual(keysOf(o), ['third_person_s', 'short_answers', 'past_tense_dropped']);
  assert.deepEqual(o.focus.map(f => f.from), [FOCUS_SOURCES.plan, FOCUS_SOURCES.plan, FOCUS_SOURCES.weak_point]);
  assert.equal(o.minutes, 25);
  assert.equal(offer(log, '2026-11-28T10:00:00.000Z', UTC, { language: 'en' }).minutes, 25, 'a rest day: the plan\'s minutes a day');
});

test('the offer never passes the live grant\'s limit, and a limit that is not whole minutes is no limit', () => {
  const log = base().concat([plan('p1', [day(5, 25)], { minutes_per_day: 25 }), agreed('a1', 'p1')]);
  assert.equal(offer(log, NOW, UTC, { language: 'en', maxMinutes: 20 }).minutes, 20);
  assert.equal(offer(log, NOW, UTC, { language: 'en', maxMinutes: 30 }).minutes, 25);
  assert.equal(offer(base(), NOW, UTC, { language: 'en', maxMinutes: 5 }).minutes, 5);
  for (const bad of [0, -3, 2.5, '20', NaN, null]) assert.equal(offer(log, NOW, UTC, { language: 'en', maxMinutes: bad }).minutes, 25, String(bad));
});

test('the offer takes up what the last lesson did not reach, and puts what it reached last', () => {
  const log = base().concat([
    plan('p1', [day(5, 15)], { focus: ['third_person_s'] }), agreed('a1', 'p1'),
    lesson('l1', 17, { aim: { focus: ['short_answers', 'past_tense_dropped'], minutes: 10 } }),
    marking('m1', 'l1', 17, { aim_result: { result: AIM_RESULTS.partly } }),
  ]);
  const o = offer(log, NOW, UTC, { language: 'en' });
  assert.deepEqual(keysOf(o), ['short_answers', 'past_tense_dropped', 'third_person_s']);
  assert.equal(o.focus[0].from, FOCUS_SOURCES.last_aim);
  const reached = base().concat([plan('p1', [day(5, 15)], { focus: ['third_person_s'] }), agreed('a1', 'p1'),
    lesson('l1', 17, { aim: { focus: ['third_person_s'], minutes: 10 } }), marking('m1', 'l1', 17, { aim_result: { result: AIM_RESULTS.met } })]);
  assert.deepEqual(keysOf(offer(reached, NOW, UTC, { language: 'en' })), ['past_tense_dropped', 'missing_article', 'wrong_preposition'], 'an aim that was met comes after the others');
});

test('the offer carries the open homework to check (the newest three), and not what is done or not done', () => {
  const log = base().concat([
    lesson('l1', 10, { homework: [{ task: 'one' }, { task: 'two' }] }),
    marking('m2', 'l2', 12, { homework_marks: [{ of: 'l1#1', state: HOMEWORK_MARKS.done, line: 2 }, { of: 'l1#2', state: HOMEWORK_MARKS.not_done, line: 2 }] }),
    lesson('l2', 12, { homework: [{ task: 'three' }, { task: 'four' }, { task: 'five' }] }),
    lesson('l3', 14, { homework: [{ task: 'six' }] }),
  ]);
  const o = offer(log, NOW, UTC, { language: 'en' });
  assert.deepEqual(o.homework.map(h => h.task), ['four', 'five', 'six']);
  assert.ok(o.homework.every(h => typeof h.id === 'string' && /^2026-11-/.test(h.given_on)));
  assert.ok(!o.homework.some(h => ['one', 'two'].includes(h.task)));
});

// A save shaped like the builder's own: one weak point, under the free key `other`, and no plan. (Measured 2026-12-02: his lesson
// had a length and no aim, because the offer never took an `other` point.)
const OTHER_LABEL = 'Verb forms after to';
const OTHER_LINES = [{ who: 'teacher', text: 'What do you want to do this year?' }, { who: 'student', text: 'I want to going abroad.' }, { who: 'teacher', text: 'Why?' }, { who: 'student', text: 'I look forward to meet new people.' }];
const otherTalk = (id, day) => make('session', { language: 'en', scene: 'daily talk', started: at(day), minutes: 12, lines: OTHER_LINES }, { device: 'mac', now: at(day, 11), id });
const otherFinding = (id, session, day, extra = {}) => make('finding', {
  session, level: { low: 'B1', high: 'B2' }, strengths: ['You gave reasons without being asked.'], words: [],
  weaknesses: [{ key: 'other', label: OTHER_LABEL, quotes: [{ session, line: 2, text: 'I want to going abroad.', better: 'I want to go abroad.' }, { session, line: 4, text: 'I look forward to meet new people.', better: 'I look forward to meeting new people.' }] }], ...extra,
}, { device: 'mac', now: at(day, 12), id });
const hisSave = () => [otherTalk('o1', 20), otherFinding('of1', 'o1', 20)];

test('a weak point under the free key `other` is offered by its label, and the lesson takes it as its aim', () => {
  const o = offer(hisSave(), NOW, UTC, { language: 'en' });
  assert.deepEqual(o.focus, [{ key: 'other', label: OTHER_LABEL, from: FOCUS_SOURCES.weak_point }]);
  assert.equal(o.minutes, DEFAULT_LESSON_MINUTES);
  assert.ok(!keysOf(offer(base(), NOW, UTC, { language: 'en' })).includes('other'), 'a save with no such point offers none');
});

test('two `other` points are two entries, each by its label; the plan never names one; a last aim that was not reached is taken up again', () => {
  const second = make('finding', { session: 'o2', level: { low: 'B1', high: 'B2' }, strengths: [], words: [], weaknesses: [{ key: 'other', label: 'Sentence stress', quotes: [{ session: 'o2', line: 2, text: 'I want to going abroad.', better: 'I want to go abroad.' }, { session: 'o2', line: 4, text: 'I look forward to meet new people.', better: 'I look forward to meeting new people.' }] }] }, { device: 'mac', now: at(22, 12), id: 'of2' });
  const both = hisSave().concat([otherTalk('o2', 22), second]);
  const o = offer(both, NOW, UTC, { language: 'en' });
  assert.deepEqual(o.focus.map(f => f.label).sort(), ['Sentence stress', OTHER_LABEL]);
  assert.ok(o.focus.every(f => f.key === 'other'));
  const aimed = both.concat([lesson('l1', 24, { aim: { focus: ['other'], other: 'Sentence stress', minutes: 10 } }), marking('m1', 'l1', 24, { aim_result: { result: AIM_RESULTS.not_reached } })]);
  assert.deepEqual(offer(aimed, NOW, UTC, { language: 'en' }).focus.map(f => [f.label, f.from]), [['Sentence stress', FOCUS_SOURCES.last_aim], [OTHER_LABEL, FOCUS_SOURCES.weak_point]]);
  const reached = both.concat([lesson('l1', 24, { aim: { focus: ['other'], other: 'Sentence stress', minutes: 10 } }), marking('m1', 'l1', 24, { aim_result: { result: AIM_RESULTS.met } })]);
  assert.deepEqual(offer(reached, NOW, UTC, { language: 'en' }).focus.map(f => f.label), [OTHER_LABEL, 'Sentence stress'], 'the one just reached comes after');
});

test('an aim that practises the free key must carry its label, and a label with no such key is no aim', () => {
  const aim = extra => () => lesson('x', 3, { aim: { focus: ['other'], minutes: 10, ...extra } });
  assert.doesNotThrow(aim({ other: OTHER_LABEL }));
  assert.throws(aim({}), /invalid_fields/);
  assert.throws(aim({ other: '' }), /invalid_fields/);
  assert.throws(() => lesson('x', 3, { aim: { focus: ['third_person_s'], minutes: 10, other: OTHER_LABEL } }), /invalid_fields/);
});

// ---- what is on record ----------------------------------------------------------------------------------------
test('on record: nothing at all is null, so a log of no lessons has no block', () => {
  assert.equal(onRecord([], NOW, UTC), null);
});

test('on record: the last lesson, this week against the plan, the homework with its state, the mood: facts only', () => {
  const log = base().concat([
    plan('p1', [day(1, 15), day(2, 15), day(3, 15), day(4, 15)], { days_per_week: 4 }), agreed('a1', 'p1'),
    lesson('l1', 19, { aim: { focus: ['third_person_s'], minutes: 15 }, homework: [{ task: 'Write five sentences.' }, { task: 'Read page two.' }] }),
    lesson('l2', 21, { homework: [{ task: 'Say it aloud.' }] }),
    marking('m2', 'l2', 21, { homework_marks: [{ of: 'l1#1', state: HOMEWORK_MARKS.done, line: 2 }, { of: 'l1#2', state: HOMEWORK_MARKS.not_done, line: 2 }], mood_note: 'tired, short answers' }),
    marking('m1', 'l1', 19, { aim_result: { result: AIM_RESULTS.not_reached } }),
  ]);
  const r = onRecord(log, NOW, UTC); // the week began on 2026-11-23: nothing practised in it
  assert.equal(r.last_lesson.session, 'l2');
  assert.equal(r.last_lesson.days_since, 6);
  assert.deepEqual(r.week, { week_start: '2026-11-23', days_practised: 0, days_planned: 4, days_missed: 4, days_ahead: 0, minutes_done: 0, minutes_planned: 60 });
  assert.deepEqual(r.homework.map(h => [h.task, h.state]), [['Write five sentences.', HOMEWORK_STATES.done], ['Read page two.', HOMEWORK_STATES.not_done], ['Say it aloud.', HOMEWORK_STATES.open]]);
  assert.deepEqual(Object.keys(r.homework[0]).sort(), ['given_on', 'id', 'state', 'task']);
  assert.equal(r.mood_note.note, 'tired, short answers');
});

test('on record: a part with nothing to say is not there (no plan and no practice this week: no week; no homework: none)', () => {
  const r = onRecord(base(), NOW, UTC);
  assert.deepEqual(Object.keys(r).sort(), ['last_lesson', 'went_well']);
  assert.ok(!('week' in r) && !('homework' in r) && !('mood_note' in r));
  assert.deepEqual(Object.keys(onRecord(base().concat([lesson('l9', 25)]), NOW, UTC)).sort(), ['last_lesson', 'week', 'went_well']);
});

test('the offer and the record agree with the view: the one picture', () => {
  const log = base().concat([lesson('l1', 10, { homework: [{ task: 'one' }] })]);
  assert.deepEqual(onRecord(log, NOW, UTC).last_lesson, view(log, NOW, UTC).last_lesson);
  assert.deepEqual(onRecord(log, NOW, UTC).homework.map(h => h.id), view(log, NOW, UTC).homework.map(h => h.id));
});

// ---- the week against the plan: a day is missed only when it has passed ---------------------------------------------------------
// Measured 2026-12-02: on a Monday morning the brief could say "practised on 0 days of 4 planned" and invite a reproach for days
// that had not come. `days_missed` counts planned days BEFORE today with no minute practised; `days_ahead` the planned days still
// to come (today's included until a minute is practised on it).
const MONDAY = '2026-11-23T08:00:00.000Z';
const THURSDAY = '2026-11-26T09:00:00.000Z';
const fourDays = base().concat([plan('p1', [day(1, 15), day(2, 15), day(3, 15), day(4, 15)], { days_per_week: 4 }), agreed('a1', 'p1')]);

test('Monday morning: four days planned and none practised is no missed day; all four are ahead', () => {
  const w = week(fourDays, MONDAY, UTC);
  assert.deepEqual([w.days_practised, w.days_planned, w.days_missed, w.days_ahead], [0, 4, 0, 4]);
  assert.deepEqual([onRecord(fourDays, MONDAY, UTC).week.days_missed, onRecord(fourDays, MONDAY, UTC).week.days_ahead], [0, 4]);
});

test('Thursday: Tuesday passed without practice is missed; today and nothing else is ahead; a practised day is neither', () => {
  const kept = fourDays.concat([lesson('t1', 23), lesson('t3', 25)]); // Monday and Wednesday
  const w = week(kept, THURSDAY, UTC);
  assert.deepEqual([w.days_practised, w.days_planned, w.days_missed, w.days_ahead], [2, 4, 1, 1]);
  const today = fourDays.concat([lesson('t1', 23), lesson('t2', 24), lesson('t3', 25), lesson('t4', 26, {})]);
  const done = week(today, '2026-11-26T20:00:00.000Z', UTC);
  assert.deepEqual([done.days_missed, done.days_ahead], [0, 0], 'Thursday practised too: nothing missed, nothing ahead');
  const saturday = week(kept, '2026-11-28T10:00:00.000Z', UTC);
  assert.deepEqual([saturday.days_missed, saturday.days_ahead], [2, 0], 'Saturday: Tuesday and Thursday both passed');
});

test('with no plan there is nothing planned to miss', () => {
  const w = week(base().concat([lesson('t1', 23)]), THURSDAY, UTC);
  assert.deepEqual([w.days_missed, w.days_ahead], [null, null]);
});

test('on record: what the last review found went well (its strengths, three at most), and nothing when it found none', () => {
  const r = onRecord(hisSave(), NOW, UTC);
  assert.deepEqual(r.went_well, ['You gave reasons without being asked.']);
  const none = base().concat([lesson('l1', 20), marking('m1', 'l1', 20)]);
  assert.ok(!('went_well' in onRecord(none, NOW, UTC)));
  const many = base().concat([lesson('l1', 20), marking('m1', 'l1', 20, { strengths: ['a', 'b', 'c', 'd'] })]);
  assert.deepEqual(onRecord(many, NOW, UTC).went_well, ['a', 'b', 'c']);
});

test('a plan agreed in the middle of the week misses no day before the agreement, nor the day of it', () => {
  // plan() and agreed() are made on the 5th; here the same plan is agreed on Wednesday the 25th.
  const wed = make('agreed', { plan: 'p1' }, { device: 'mac', now: '2026-11-25T18:00:00.000Z', id: 'a-wed' });
  const midweek = base().concat([plan('p1', [day(1, 15), day(2, 15), day(3, 15), day(4, 15)], { days_per_week: 4 }), wed]);
  const thursday = week(midweek, THURSDAY, UTC);
  assert.deepEqual([thursday.days_missed, thursday.days_ahead], [0, 1], 'Monday to Wednesday came before or on the agreement: none missed');
  const saturday = week(midweek, '2026-11-28T10:00:00.000Z', UTC);
  assert.deepEqual([saturday.days_missed, saturday.days_ahead], [1, 0], 'Thursday, after the agreement, passed with no practice');
  const monday = week(midweek, '2026-11-30T08:00:00.000Z', UTC);
  assert.deepEqual([monday.days_missed, monday.days_ahead], [0, 4], 'a new week: the plan has been in force since last week');
});
