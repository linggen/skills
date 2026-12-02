// The teacher's fields (records.mjs: aim, homework, aim result, homework marks, mood note) and what the views say of
// them (view.mjs: homework, last lesson, this week's lessons, word counts, mood). Facts only; nothing here is a sentence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, merge, problem, view, week, today, kinds, AIM_RESULTS, HOMEWORK_MARKS, HOMEWORK_STATES, LEARNED_FROM_BOX, MAX_HOMEWORK_ITEMS, MAX_SHORT_TEXT } from '../index.mjs';
import { UTC } from './support.mjs';

const T = '2026-03-02T09:00:00.000Z';
const at = (day, hour = 10) => '2026-03-' + String(day).padStart(2, '0') + 'T' + String(hour).padStart(2, '0') + ':00:00.000Z';
const LINES = [{ who: 'teacher', text: 'Did you do your homework?' }, { who: 'student', text: 'Yes, I did it.' }, { who: 'teacher', text: 'Write three sentences about your week.' }, { who: 'student', text: 'Okay.' }];

const talk = (id, day, extra = {}, hour = 10) => make('session', { language: 'en', scene: 'daily talk', started: at(day, hour), minutes: 10, lines: LINES, ...extra }, { device: 'mac', now: at(day, hour + 1), id });
const finding = (id, session, day, extra = {}) => make('finding', { session, level: { low: 'A2', high: 'B1' }, strengths: [], weaknesses: [], words: [], ...extra }, { device: 'mac', now: at(day, 12), id });
const retract = (id, target) => make('retract', { target }, { device: 'mac', now: at(9, 9), id });
const homeworkOf = (records, now = at(20)) => view(records, now, UTC).homework;
const states = list => list.map(i => i.id + ':' + i.state);

// ---- the closed sets are declared once -----------------------------------------------------------
test('the closed sets: four aim results, two marks, three states, each declared once', () => {
  assert.deepEqual(Object.keys(AIM_RESULTS).sort(), ['met', 'not_checkable', 'not_reached', 'partly']);
  assert.deepEqual(Object.keys(HOMEWORK_MARKS).sort(), ['done', 'not_done']);
  assert.deepEqual(Object.keys(HOMEWORK_STATES).sort(), ['done', 'not_done', 'open']);
  assert.equal(LEARNED_FROM_BOX, 3);
});

// ---- every new field: accepted when well-formed, refused when malformed --------------------------
const session = extra => () => talk('s', 2, extra);
const found = extra => () => finding('f', 's', 2, extra);
const GOOD = [
  ['session.aim', session, { aim: { focus: ['past_tense_dropped', 'short_answers'], minutes: 15, note: 'ask for the sentence again' } }],
  ['session.aim without a note and with no focus', session, { aim: { focus: [], minutes: 10 } }],
  ['session.homework', session, { homework: [{ task: 'Write three sentences about your week.' }, { task: 'Read page two.', replaces: 'old#1' }] }],
  ['session.homework, none given', session, { homework: [] }],
  ['finding.homework_given', found, { homework_given: [{ task: 'Write three sentences.', line: 3 }, { task: 'Read page two.', line: 1, replaces: 'old#1' }] }],
  ['finding.aim_result', found, { aim_result: { result: AIM_RESULTS.partly, line: 2 } }],
  ['finding.aim_result without a line', found, { aim_result: { result: AIM_RESULTS.not_checkable } }],
  ['finding.homework_marks', found, { homework_marks: [{ of: 'old#1', state: HOMEWORK_MARKS.done, line: 2 }, { of: 'old#2', state: HOMEWORK_MARKS.not_done, line: 4 }] }],
  ['finding.mood_note', found, { mood_note: 'tired after work, short answers' }],
];
const BAD = [
  ['session.aim that is not an object', session, { aim: 'past tense' }],
  ['session.aim with a focus that is not a key', session, { aim: { focus: ['Past Tense'], minutes: 15 } }],
  ['session.aim with four focus keys', session, { aim: { focus: ['a', 'b', 'c', 'd'], minutes: 15 } }],
  ['session.aim with minutes that are not whole', session, { aim: { focus: ['a'], minutes: 7.5 } }],
  ['session.aim with a note too long', session, { aim: { focus: ['a'], minutes: 15, note: 'x'.repeat(MAX_SHORT_TEXT + 1) } }],
  ['session.homework that is not a list', session, { homework: { task: 'x' } }],
  ['session.homework with four items', session, { homework: Array.from({ length: MAX_HOMEWORK_ITEMS + 1 }, (_, n) => ({ task: 'task ' + n })) }],
  ['session.homework with a task of 161 characters', session, { homework: [{ task: 'x'.repeat(MAX_SHORT_TEXT + 1) }] }],
  ['session.homework with an empty task', session, { homework: [{ task: '  ' }] }],
  ['session.homework with replaces that is not text', session, { homework: [{ task: 'x', replaces: 3 }] }],
  ['finding.homework_given without a line', found, { homework_given: [{ task: 'x' }] }],
  ['finding.homework_given with line 0', found, { homework_given: [{ task: 'x', line: 0 }] }],
  ['finding.homework_given with two items on one line', found, { homework_given: [{ task: 'x', line: 3 }, { task: 'y', line: 3 }] }],
  ['finding.homework_given with four items', found, { homework_given: [1, 2, 3, 4].map(n => ({ task: 'x' + n, line: n })) }],
  ['finding.aim_result with a result off the set', found, { aim_result: { result: 'excellent' } }],
  ['finding.aim_result with a result named like an object property', found, { aim_result: { result: 'constructor' } }],
  ['finding.aim_result with a line that is not a number', found, { aim_result: { result: 'met', line: 'two' } }],
  ['finding.homework_marks with a state off the set', found, { homework_marks: [{ of: 'old#1', state: 'open', line: 2 }] }],
  ['finding.homework_marks without a line', found, { homework_marks: [{ of: 'old#1', state: 'done' }] }],
  ['finding.homework_marks without the item', found, { homework_marks: [{ state: 'done', line: 2 }] }],
  ['finding.mood_note that is empty', found, { mood_note: ' ' }],
  ['finding.mood_note too long', found, { mood_note: 'x'.repeat(MAX_SHORT_TEXT + 1) }],
];
for (const [name, build, extra] of GOOD) test('accepted: ' + name, () => assert.doesNotThrow(() => build(extra)()));
for (const [name, build, extra] of BAD) test('refused: ' + name, () => assert.throws(() => build(extra)(), TypeError));

test('a task of exactly 160 characters is accepted', () => {
  assert.doesNotThrow(() => talk('s', 2, { homework: [{ task: 'x'.repeat(MAX_SHORT_TEXT) }] }));
});

test('the record judge says invalid_fields for a malformed aim, and merge refuses the same record', () => {
  const bad = { ...talk('s', 2), aim: { focus: [], minutes: 0 } };
  assert.equal(problem(bad), 'invalid_fields');
  assert.throws(() => merge([], [bad]), /invalid_fields/);
});

test('no new kind: the table still holds the nine kinds', () => {
  assert.equal(Object.keys(kinds).length, 9);
});

// ---- homework ------------------------------------------------------------------------------------
test('homework: what a talk gave is open until a later talk marks it', () => {
  const a = talk('a', 2, { homework: [{ task: 'Write three sentences.' }, { task: 'Read page two.' }] });
  const list = homeworkOf([a]);
  assert.deepEqual(list.map(i => [i.id, i.session, i.given_on, i.line, i.task, i.state, i.mark]), [
    ['a#1', 'a', '2026-03-02', null, 'Write three sentences.', 'open', null],
    ['a#2', 'a', '2026-03-02', null, 'Read page two.', 'open', null],
  ]);
});

// Talk a (day 2) gives two items; talk b (day 4) replaces the second, gives a new one, and its finding marks a#1 done;
// talk c (day 6) has a finding that marks b#1 not done.
const a = () => talk('a', 2, { homework: [{ task: 'Write three sentences.' }, { task: 'Read page two.' }] });
const b = () => talk('b', 4, { homework: [{ task: 'Read page three instead.', replaces: 'a#2' }] });
const c = () => talk('c', 6);
const fb = () => finding('fb', 'b', 4, { homework_marks: [{ of: 'a#1', state: 'done', line: 2 }] });
const fc = () => finding('fc', 'c', 6, { homework_marks: [{ of: 'b#1', state: 'not_done', line: 4 }] });

test('homework: a replacement takes the old item out, a mark settles one, a later mark settles another', () => {
  assert.deepEqual(states(homeworkOf([a(), b(), c()])), ['a#1:open', 'b#1:open']);
  assert.deepEqual(states(homeworkOf([a(), b(), c(), fb()])), ['a#1:done', 'b#1:open']);
  const list = homeworkOf([a(), b(), c(), fb(), fc()]);
  assert.deepEqual(states(list), ['a#1:done', 'b#1:not_done']);
  assert.deepEqual(list.map(i => i.mark), [{ session: 'b', line: 2 }, { session: 'c', line: 4 }]);
  assert.deepEqual(list.map(i => i.given_on), ['2026-03-02', '2026-03-04']);
});

test('homework: the latest talk\'s mark stands over an earlier one', () => {
  const again = finding('fc', 'c', 6, { homework_marks: [{ of: 'a#1', state: 'not_done', line: 4 }] });
  assert.deepEqual(states(homeworkOf([a(), b(), c(), fb(), again])), ['a#1:not_done', 'b#1:open']);
});

test('homework: records arriving in two different orders (and merged piecemeal) give the same list', () => {
  const all = [a(), b(), c(), fb(), fc()];
  const reversed = all.slice().reverse();
  const shuffled = [all[3], all[0], all[4], all[2], all[1]];
  const want = JSON.stringify(homeworkOf(all));
  assert.equal(JSON.stringify(homeworkOf(reversed)), want);
  assert.equal(JSON.stringify(homeworkOf(shuffled)), want);
  const piecemeal = merge(merge([all[4], all[1]], [all[0]]), merge([all[3]], [all[2], all[0]]));
  assert.equal(JSON.stringify(homeworkOf(piecemeal)), want);
  // a record that arrives LATE (the finding of b after talk c) changes nothing it should not
  assert.deepEqual(states(homeworkOf([a(), b(), c()])), ['a#1:open', 'b#1:open']);
});

test('homework: the finding\'s settled list stands over the talk\'s own, and keeps its identity when analysed again', () => {
  const own = talk('a', 2, { homework: [{ task: 'Write three sentences.' }, { task: 'Read page two.' }] });
  const first = finding('f1', 'a', 2, { homework_given: [{ task: 'Write three sentences about your week.', line: 3 }] });
  const next = [b(), finding('fb2', 'b', 4, { homework_marks: [{ of: 'a#L3', state: 'done', line: 2 }] })];
  assert.deepEqual(homeworkOf([own, first]).map(i => [i.id, i.task, i.line]), [['a#L3', 'Write three sentences about your week.', 3]]);
  // a re-analysis, written later, rewords the item and adds one on line 1: the item of line 3 is still a#L3
  const again = finding('f2', 'a', 2, { homework_given: [{ task: 'Three sentences on your week, past tense.', line: 3 }, { task: 'Bring a photo.', line: 1 }] });
  const list = homeworkOf([own, first, again, ...next]);
  assert.deepEqual(list.map(i => [i.id, i.task, i.state]), [
    ['a#L3', 'Three sentences on your week, past tense.', 'done'],
    ['a#L1', 'Bring a photo.', 'open'],
    ['b#1', 'Read page three instead.', 'open'],
  ]);
  // the settled list is the one of the finding that counts: with the older one alone the item reads as before
  assert.deepEqual(homeworkOf([own, first, ...next]).map(i => i.id), ['a#L3', 'b#1']);
});

// The identity of an item is decided by where it comes from (view.mjs `givenBy`). It does not move when the SAME source is
// read again, but it does when the source changes. These are the rules a writer must keep; each is pinned here.
test('identity: the first settled list renames the talk\'s own items, so a reference made before it dangles', () => {
  const own = a();
  const before = finding('fm', 'b', 4, { homework_marks: [{ of: 'a#1', state: 'done', line: 2 }] });
  assert.deepEqual(states(homeworkOf([own, b(), before])), ['a#1:done', 'b#1:open']);
  const settled = finding('fa', 'a', 2, { homework_given: [{ task: 'Write three sentences.', line: 3 }] });
  assert.deepEqual(states(homeworkOf([own, b(), before, settled])), ['a#L3:open', 'b#1:open'], 'the mark named a#1: it marks nothing now');
});

test('identity: a re-analysis without a settled list, or an unproven newest finding, falls back to the talk\'s own list', () => {
  const own = a();
  const settled = finding('f1', 'a', 2, { homework_given: [{ task: 'Write three sentences.', line: 3 }] });
  const plain = finding('f2', 'a', 2, {});
  assert.deepEqual(homeworkOf([own, settled, plain]).map(i => i.id), ['a#1', 'a#2'], 'the latest finding counts, and it settles nothing');
  const unproven = finding('f3', 'a', 2, { homework_given: [{ task: 'x', line: 2 }] }); // line 2 is the student\'s
  assert.deepEqual(homeworkOf([own, settled, unproven]).map(i => i.id), ['a#L3'], 'an unproven finding does not count: the earlier proven one stands');
});

test('identity: a re-analysis that pins the same task to another teacher line makes another item', () => {
  const first = finding('f1', 'a', 2, { homework_given: [{ task: 'Write three sentences.', line: 3 }] });
  const again = finding('f2', 'a', 2, { homework_given: [{ task: 'Write three sentences.', line: 1 }] });
  assert.deepEqual(homeworkOf([talk('a', 2), first, again]).map(i => i.id), ['a#L1']);
});

test('replacement inside one talk: the later item of the list takes the place of an earlier one', () => {
  const own = talk('a', 2, { homework: [{ task: 'Write three sentences.' }, { task: 'Write five instead.', replaces: 'a#1' }] });
  assert.deepEqual(states(homeworkOf([own])), ['a#2:open']);
  const backwards = talk('a', 2, { homework: [{ task: 'one', replaces: 'a#2' }, { task: 'two' }] });
  assert.deepEqual(states(homeworkOf([backwards])), ['a#1:open', 'a#2:open'], 'an item never replaces one that comes after it');
  const itself = talk('a', 2, { homework: [{ task: 'one', replaces: 'a#1' }] });
  assert.deepEqual(states(homeworkOf([itself])), ['a#1:open']);
});

test('homework: a settled list that is empty means nothing was given, whatever the talk\'s own list says', () => {
  const own = talk('a', 2, { homework: [{ task: 'Write three sentences.' }] });
  assert.deepEqual(homeworkOf([own, finding('f1', 'a', 2, { homework_given: [] })]), []);
});

test('homework: a replacement named in a settled list works as in a talk\'s own', () => {
  const fa = finding('fa', 'a', 2, { homework_given: [{ task: 'Write three sentences.', line: 3 }] });
  const fb2 = finding('fb2', 'b', 4, { homework_given: [{ task: 'Write five.', line: 3, replaces: 'a#L3' }] });
  assert.deepEqual(states(homeworkOf([talk('a', 2), talk('b', 4), fa, fb2])), ['b#L3:open']);
});

test('homework: a retracted talk takes its homework, its marks and its replacements with it', () => {
  const all = [a(), b(), c(), fb(), fc()];
  assert.deepEqual(states(homeworkOf([...all, retract('r1', 'b')])), ['a#1:open', 'a#2:open'], 'b gone: a#2 is no longer replaced, a#1 is no longer marked');
  assert.deepEqual(states(homeworkOf([...all, retract('r2', 'a')])), ['b#1:not_done'], 'a gone: its items are gone, the mark of a#1 marks nothing');
  assert.deepEqual(states(homeworkOf([...all, retract('r3', 'c')])), ['a#1:done', 'b#1:open'], 'c gone: its mark goes');
  // the marker may arrive first and the talk later: the same list
  assert.deepEqual(states(homeworkOf([retract('r1', 'b'), ...all.slice().reverse()])), ['a#1:open', 'a#2:open']);
});

test('homework: an unproven finding marks nothing, and a finding that names a line that is not there is unproven', () => {
  const quote = { session: 'c', line: 2, text: 'Never said this.', better: 'It was never said.' };
  const lie = finding('flie', 'c', 6, { homework_marks: [{ of: 'a#1', state: 'done', line: 2 }], weaknesses: [{ key: 'k', label: 'K', quotes: [quote, { ...quote, line: 4 }] }] });
  const v = view([a(), b(), c(), lie], at(20), UTC);
  assert.deepEqual(states(v.homework), ['a#1:open', 'b#1:open']);
  assert.deepEqual(v.unproven, ['flie']);
  const wrongSpeaker = finding('fw', 'c', 6, { homework_marks: [{ of: 'a#1', state: 'done', line: 3 }] }); // line 3 is the teacher's
  assert.deepEqual(states(homeworkOf([a(), b(), c(), wrongSpeaker])), ['a#1:open', 'b#1:open']);
  const pastEnd = finding('fp', 'c', 6, { homework_marks: [{ of: 'a#1', state: 'done', line: 9 }] });
  assert.deepEqual(states(homeworkOf([a(), b(), c(), pastEnd])), ['a#1:open', 'b#1:open']);
  const teacherLineGave = finding('fg', 'a', 2, { homework_given: [{ task: 'x', line: 2 }] }); // line 2 is the student's
  assert.deepEqual(homeworkOf([a(), teacherLineGave]).map(i => i.id), ['a#1', 'a#2'], 'unproven: the talk\'s own list stands');
  const goodGave = finding('fg2', 'a', 2, { homework_given: [{ task: 'x', line: 3 }] });
  assert.deepEqual(homeworkOf([a(), goodGave]).map(i => i.id), ['a#L3']);
});

test('homework: a mark from the talk that gave the item, or from an earlier talk, is not evidence of it', () => {
  const own = finding('fa', 'a', 2, { homework_marks: [{ of: 'a#1', state: 'done', line: 2 }] });
  assert.deepEqual(states(homeworkOf([a(), b(), own])), ['a#1:open', 'b#1:open']);
  const early = finding('fe', 'a', 2, { homework_marks: [{ of: 'b#1', state: 'done', line: 2 }] });
  assert.deepEqual(states(homeworkOf([a(), b(), early])), ['a#1:open', 'b#1:open']);
});

test('homework: a mark of an item that does not exist marks nothing', () => {
  const stray = finding('fs', 'c', 6, { homework_marks: [{ of: 'nowhere#9', state: 'done', line: 2 }] });
  assert.deepEqual(states(homeworkOf([a(), b(), c(), stray])), ['a#1:open', 'b#1:open']);
});

test('homework: of two findings of one talk, the latest proven one counts', () => {
  const first = finding('fc1', 'c', 6, { homework_marks: [{ of: 'a#1', state: 'done', line: 2 }] });
  const second = finding('fc2', 'c', 6, { homework_marks: [{ of: 'a#1', state: 'not_done', line: 4 }] });
  assert.deepEqual(states(homeworkOf([a(), b(), c(), first, second])), ['a#1:not_done', 'b#1:open']);
});

// ---- the last lesson, days since, this week -------------------------------------------------------
test('last lesson: the date is the student\'s calendar date, and days since are whole calendar days in the student\'s zone', () => {
  const late = talk('late', 8, {}, 23); // 2026-03-08T23:00Z
  const now = '2026-03-09T00:30:00.000Z';
  const utc = view([late], now, UTC).last_lesson;
  assert.deepEqual([utc.session, utc.date, utc.minutes, utc.days_since], ['late', '2026-03-08', 10, 1]);
  const east = view([late], now, { utcOffsetMinutes: 480 }).last_lesson; // 07:00 and 08:30 on the 9th: one day, no days since
  assert.deepEqual([east.date, east.days_since], ['2026-03-09', 0]);
  const west = view([late], now, { utcOffsetMinutes: -240 }).last_lesson; // 19:00 and 20:30 on the 8th
  assert.deepEqual([west.date, west.days_since], ['2026-03-08', 0]);
});

test('last lesson: carries its aim and the result of the finding that counts, or null', () => {
  const aim = { focus: ['past_tense_dropped'], minutes: 15, note: 'again' };
  const s = talk('s', 3, { aim });
  assert.deepEqual(view([s], at(10), UTC).last_lesson, { session: 's', date: '2026-03-03', minutes: 10, aim, aim_result: null, days_since: 7 });
  const f = finding('f', 's', 3, { aim_result: { result: 'met', line: 2 } });
  assert.deepEqual(view([s, f], at(10), UTC).last_lesson.aim_result, { result: 'met', line: 2 });
  const noLine = finding('f2', 's', 3, { aim_result: { result: 'not_reached' } });
  assert.deepEqual(view([s, f, noLine], at(10), UTC).last_lesson.aim_result, { result: 'not_reached', line: null }, 'the latest proven finding counts');
  const unproven = finding('f3', 's', 3, { aim_result: { result: 'met', line: 3 } }); // the teacher's line
  assert.deepEqual(view([s, f, unproven], at(10), UTC).last_lesson.aim_result, { result: 'met', line: 2 }, 'an unproven later finding does not hide the earlier one');
  assert.equal(view([s, unproven], at(10), UTC).last_lesson.aim_result, null, 'an unproven finding shows no result');
});

test('last lesson: the latest talk by start time; a talk of no minutes is not a lesson; none, none', () => {
  const early = talk('early', 2);
  const empty = make('session', { language: 'en', scene: 'x', started: at(5), minutes: 0, lines: LINES }, { device: 'mac', now: at(5), id: 'empty' });
  assert.equal(view([early, empty], at(10), UTC).last_lesson.session, 'early');
  assert.equal(view([], at(10), UTC).last_lesson, null);
  assert.equal(view([empty], at(10), UTC).last_lesson, null);
});

test('week: this week\'s lessons with aim and result, in the student\'s zone', () => {
  const aim = { focus: [], minutes: 10 };
  const w1 = talk('w1', 3, { aim });
  const f1 = finding('f1', 'w1', 3, { aim_result: { result: 'partly' } });
  const w2 = talk('w2', 4);
  const lastWeek = talk('old', 1); // a Sunday: the week before
  const got = week([lastWeek, w1, f1, w2], at(5), UTC).lessons;
  assert.deepEqual(got.map(l => [l.session, l.date, l.aim, l.aim_result]), [['w1', '2026-03-03', aim, { result: 'partly', line: null }], ['w2', '2026-03-04', null, null]]);
  const edge = talk('edge', 1, {}, 23); // Sunday 23:00Z: Monday 07:00 at +8, so this week there
  assert.deepEqual(week([edge], at(5), { utcOffsetMinutes: 480 }).lessons.map(l => l.date), ['2026-03-02']);
  assert.deepEqual(week([edge], at(5), UTC).lessons, []);
});

// ---- words, mood -----------------------------------------------------------------------------------
test('word counts: all, due, and learned from box 3 on', () => {
  const w = (id, text, day) => make('word', { language: 'en', text, meaning: 'm', from_session: 's' }, { device: 'mac', now: at(day), id });
  const r = (id, word, ok, day) => make('review', { word, ok }, { device: 'mac', now: at(day), id });
  const log = [w('w1', 'alpha', 1), w('w2', 'beta', 1), w('w3', 'gamma', 1), r('r1', 'w1', true, 2), r('r2', 'w1', true, 4), r('r3', 'w2', true, 2)]; // alpha box 3, beta box 2, gamma box 1
  const v = view(log, at(5), UTC);
  assert.deepEqual(v.words.map(x => x.box), [3, 2, 1]);
  assert.deepEqual(v.word_counts, { all: 3, due: v.words.filter(x => x.due).length, learned: 1 });
  assert.equal(v.word_counts.due, 2, 'beta (2 days) and gamma (1 day) are due; alpha was seen yesterday');
  assert.deepEqual(view([], at(5), UTC).word_counts, { all: 0, due: 0, learned: 0 });
});

test('mood: the latest talk\'s note, from the finding that counts', () => {
  const s1 = talk('s1', 2);
  const s2 = talk('s2', 4);
  const f1 = finding('f1', 's1', 2, { mood_note: 'cheerful' });
  const f2 = finding('f2', 's2', 4, { mood_note: 'tired, wants shorter tasks' });
  assert.deepEqual(view([s1, s2, f1, f2], at(10), UTC).mood_note, { session: 's2', date: '2026-03-04', note: 'tired, wants shorter tasks' });
  assert.deepEqual(view([s1, s2, f1], at(10), UTC).mood_note, { session: 's1', date: '2026-03-02', note: 'cheerful' });
  assert.equal(view([s1, s2], at(10), UTC).mood_note, null);
});

// ---- a log without the new fields reads as before ---------------------------------------------------
test('an old-shape log: the new keys are empty, nothing else moved', () => {
  const log = [talk('s', 3), finding('f', 's', 3)];
  const v = view(log, at(10), UTC);
  assert.deepEqual(v.homework, []);
  assert.equal(v.mood_note, null);
  assert.equal(v.last_lesson.aim, null);
  assert.equal(v.last_lesson.aim_result, null);
  assert.deepEqual(Object.keys(v).sort(), ['analysed', 'facts', 'homework', 'last_finding', 'last_lesson', 'level', 'mood_note', 'open_objection', 'plan', 'proposal', 'tips', 'unproven', 'weaknesses', 'word_counts', 'words']);
  assert.deepEqual(Object.keys(today(log, at(10), UTC)).sort(), ['items', 'minutes_done', 'rest_day', 'words_due']);
  assert.deepEqual(Object.keys(week(log, at(10), UTC)).sort(), ['days_ahead', 'days_missed', 'days_planned', 'days_practised', 'lessons', 'minutes_done', 'minutes_planned', 'weaknesses_fell', 'weaknesses_still_appear', 'week_start']);
});
