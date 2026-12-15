// The after-class settlement (analysis.mjs acceptAnalysis, view.mjs settlementFor): the aim's result, the homework given and
// marked, the mood. Every claim is held to the talk's own lines; a claim that fails is DROPPED with its code and the rest of the
// answer stands (the review is never lost for a settlement part); `met` on an aim that practises a mistake needs a verbatim
// student line. What the gate keeps, the proof at read judges true (proofOf), so the two never disagree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, merge, view, settlementFor, acceptAnalysis, analysisRequest, proofOf, PROOF, SETTLEMENT_PARTS, AIM_RESULTS, HOMEWORK_STATES, MAX_HOMEWORK_ITEMS } from '../index.mjs';
import { UTC } from './support.mjs';

const NOW = '2026-11-27T10:00:00.000Z';
const at = (day, hour = 10) => '2026-11-' + String(day).padStart(2, '0') + 'T' + String(hour).padStart(2, '0') + ':00:00.000Z';
const LINES = [
  { who: 'teacher', text: 'Did you do your homework?' },
  { who: 'student', text: 'Yes, I wrote the sentences.' },
  { who: 'teacher', text: 'Tell me about yesterday.' },
  { who: 'student', text: 'Yesterday I went to the office.', src: 'vendor' },
  { who: 'teacher', text: 'Good. Write five more sentences for next time.' },
  { who: 'student', text: 'Okay, I will.' },
  { who: 'teacher', text: 'And read page two aloud.' },
  { who: 'student', text: 'Yesterday I walked home and I cooked.' },
];
const MISTAKE_AIM = { focus: ['past_tense_dropped'], minutes: 10 };
const HABIT_AIM = { focus: ['short_answers'], minutes: 10 };
const talk = (id, day, extra = {}) => make('session', { language: 'en', scene: 'work', started: at(day), minutes: 10, lines: LINES, ...extra }, { device: 'mac', now: at(day, 11), id });
const marked = (id, session, day, extra = {}) => make('finding', { session, level: { low: 'B1', high: 'B2' }, strengths: [], weaknesses: [], words: [], ...extra }, { device: 'mac', now: at(day, 12), id });
const answer = extra => ({ level: { low: 'B1', high: 'B2' }, strengths: ['You told it in order.'], weaknesses: [], words: [], ...extra });

// An earlier talk that gave two items (settled by its finding: ids `e1#L5` and `e1#L7`), and this talk, e2, after it.
const earlier = () => [talk('e1', 20), marked('f1', 'e1', 20, { homework_given: [{ task: 'Write five sentences.', line: 5 }, { task: 'Read page two.', line: 7 }] })];
const thisTalk = extra => talk('e2', 24, extra);
const accept = (reply, session, records = earlier()) => acceptAnalysis(reply, session, records.concat([session]), settlementFor(records.concat([session]), session, NOW, UTC));
const whys = out => (out.rejected || []).map(r => r.path + ':' + r.why);

test('weak point answers are optional, tied to the reviewed point and a student line', () => {
  const session = thisTalk();
  const weak = { key: 'other', label: 'Infinitives', quote: { text: 'I need finish.' }, asked: false };
  const gate = value => acceptAnalysis(answer({ weak_point_answer: value }), session, [session], { weak_point: weak });
  const good = { key: 'other', label: 'Infinitives', answer: 'slip', line: 2 };
  assert.deepEqual(gate(good).finding.weak_point_answer, good);
  for (const bad of [{ ...good, line: 1 }, { ...good, key: 'past_tense', label: undefined }, { ...good, label: 'Articles' }, { ...good, answer: 'maybe' }]) {
    const out = gate(bad);
    assert.ok(!out.finding.weak_point_answer);
    assert.match(out.rejected[0].why, /^weak_point_answer_/);
  }
  assert.ok(!acceptAnalysis(answer({ weak_point_answer: good }), session, [session], { weak_point: { ...weak, asked: true } }).finding.weak_point_answer);
  const request = analysisRequest(session, null, { meaningLanguage: 'English', settlement: { weak_point: weak } });
  assert.match(request.instruction, /weak_point_answer:.*Infinitives.*I need finish/);
  assert.doesNotMatch(analysisRequest(session, null, { meaningLanguage: 'English', settlement: { weak_point: { ...weak, asked: true } } }).instruction, /weak_point_answer:/);
  const finding = marked('proof-answer', session.id, 24, { weak_point_answer: { ...good, line: 1 } });
  assert.equal(proofOf(finding, new Map([[session.id, session]])), PROOF.unproven);
});

test('a review with none of the new parts is accepted exactly as it always was', () => {
  const session = thisTalk({ aim: MISTAKE_AIM });
  const out = accept(answer({}), session);
  assert.deepEqual(Object.keys(out.finding).sort(), ['level', 'session', 'strengths', 'tips', 'weaknesses', 'words']);
  assert.equal(out.rejected, undefined);
  for (const part of SETTLEMENT_PARTS) assert.ok(!(part in out.finding), part);
});

test('settlementFor: the aim, and the open items of EARLIER talks only, with their ids; not what this talk gave, not what later talks gave', () => {
  const log = earlier().concat([talk('e3', 26, { homework: [{ task: 'later work' }] })]);
  const session = thisTalk({ aim: MISTAKE_AIM, homework: [{ task: 'its own work' }] });
  const facts = settlementFor(log.concat([session]), session, NOW, UTC);
  assert.deepEqual(facts.aim, MISTAKE_AIM);
  assert.deepEqual(facts.open_homework.map(i => i.id), ['e1#L5', 'e1#L7']);
  assert.deepEqual(Object.keys(facts.open_homework[0]).sort(), ['given_on', 'id', 'task']);
  assert.equal(settlementFor([session], session, NOW, UTC).aim.minutes, 10);
  assert.deepEqual(settlementFor([session], session, NOW, UTC).open_homework, []);
});

test('settlementFor: an item already marked is no longer open, but this talk\'s own earlier review does not close it (a review done again)', () => {
  const session = thisTalk({ aim: HABIT_AIM });
  const first = marked('f2', 'e2', 24, { homework_marks: [{ of: 'e1#L5', state: 'done', line: 2 }] });
  const log = earlier().concat([session, first]);
  assert.deepEqual(settlementFor(log, session, NOW, UTC).open_homework.map(i => i.id), ['e1#L5', 'e1#L7'], 'its own first review is not counted');
  const later = talk('e3', 26);
  const after = log.concat([later]);
  assert.deepEqual(settlementFor(after, later, NOW, UTC).open_homework.map(i => i.id), ['e1#L7'], 'the next talk sees only what is still open');
});

// ---- the aim's result -------------------------------------------------------------------------------------------
test('aim_result: a result with a student line is kept; partly and not_reached need no line; not_checkable is a result', () => {
  const session = thisTalk({ aim: HABIT_AIM });
  assert.deepEqual(accept(answer({ aim_result: { result: 'met', line: 2 } }), session).finding.aim_result, { result: 'met', line: 2 });
  assert.deepEqual(accept(answer({ aim_result: { result: 'partly' } }), session).finding.aim_result, { result: 'partly' });
  assert.deepEqual(accept(answer({ aim_result: { result: 'not_reached', line: null } }), session).finding.aim_result, { result: 'not_reached' });
  assert.deepEqual(accept(answer({ aim_result: { result: 'not_checkable' } }), session).finding.aim_result, { result: 'not_checkable' });
  assert.deepEqual(Object.keys(AIM_RESULTS), ['met', 'partly', 'not_reached', 'not_checkable']);
});

test('aim_result: met for an aim that practises a mistake needs a verbatim student line, else it is written as not_checkable', () => {
  const session = thisTalk({ aim: MISTAKE_AIM });
  const typed = accept(answer({ aim_result: { result: 'met', line: 8 } }), session); // line 8 is typed
  assert.deepEqual(typed.finding.aim_result, { result: 'met', line: 8 });
  assert.equal(typed.rejected, undefined);
  for (const reply of [{ result: 'met', line: 4 }, { result: 'met' }]) { // line 4 is a voice service's transcript; or no line at all
    const out = accept(answer({ aim_result: reply }), session);
    assert.deepEqual(out.finding.aim_result, { result: 'not_checkable' }, JSON.stringify(reply));
    assert.deepEqual(whys(out), ['aim_result:aim_met_not_checkable']);
  }
  assert.deepEqual(accept(answer({ aim_result: { result: 'partly', line: 4 } }), session).finding.aim_result, { result: 'partly', line: 4 }, 'only met is held to this');
  const mixed = thisTalk({ aim: { focus: ['short_answers', 'past_tense_dropped'], minutes: 10 } });
  assert.equal(accept(answer({ aim_result: { result: 'met', line: 2 } }), mixed).finding.aim_result.result, 'met', 'line 2 is typed: a verbatim line');
});

test('aim_result: a claim that fails is dropped whole, the rest of the answer stands', () => {
  const session = thisTalk({ aim: MISTAKE_AIM });
  const cases = [
    [{ result: 'met', line: 1 }, 'aim_result_line_not_student'], // a teacher line
    [{ result: 'met', line: 99 }, 'aim_result_line_not_student'], // no such line
    [{ result: 'brilliant', line: 2 }, 'aim_result_bad_shape'],
    [{ result: 'met', line: 2.5 }, 'aim_result_bad_shape'],
    [{ result: 'met', line: '2' }, 'aim_result_bad_shape'],
    ['met', 'aim_result_bad_shape'],
  ];
  for (const [value, why] of cases) {
    const out = accept(answer({ aim_result: value }), session);
    assert.ok(out.finding, JSON.stringify(value) + ': the review is not lost');
    assert.ok(!('aim_result' in out.finding), JSON.stringify(value));
    assert.deepEqual(whys(out), ['aim_result:' + why], JSON.stringify(value));
    assert.deepEqual(out.finding.strengths, ['You told it in order.']);
  }
  const none = accept(answer({ aim_result: { result: 'met', line: 2 } }), thisTalk());
  assert.deepEqual(whys(none), ['aim_result:aim_result_no_aim']);
  assert.ok(none.finding && !('aim_result' in none.finding), 'a talk with no aim has no result');
});

test('went_on requires the first result met on a student line and validates the second result', () => {
  const session = thisTalk({ aim: { focus: [], minutes: 10, unit: 'b1-01', then: 'b1-02' } });
  const first = { result: 'met', line: 2 };
  const second = { result: 'met', line: 8 };
  assert.deepEqual(accept(answer({ aim_result: first, went_on: second }), session).finding.went_on, second);
  for (const [talked, aim_result, went_on, code] of [
    [thisTalk({ aim: HABIT_AIM }), first, second, 'went_on_no_then'],
    [session, first, { result: 'met', line: 1 }, 'went_on_line_not_student'],
    [session, { result: 'partly', line: 2 }, second, 'went_on_aim_not_met'],
    [session, { result: 'met' }, second, 'went_on_aim_not_met'],
    [session, first, { result: 'unknown' }, 'went_on_bad_shape'],
  ]) {
    const out = accept(answer({ aim_result, went_on }), talked);
    assert.ok(!out.finding.went_on);
    assert.ok(whys(out).includes('went_on:' + code));
  }
  const request = analysisRequest(session, null, { meaningLanguage: 'English', settlement: { unit: { can_do: 'first', point: { name: 'First' } }, then: { can_do: 'second', point: { name: 'Second' } } } });
  assert.match(request.instruction, /went_on:.*second.*Second/);
  assert.doesNotMatch(analysisRequest(thisTalk({ aim: HABIT_AIM }), null, { meaningLanguage: 'English' }).instruction, /went_on:/);
  assert.equal(proofOf(marked('bad-went', session.id, 24, { went_on: { result: 'met', line: 1 } }), new Map([[session.id, session]])), PROOF.unproven);
});

// ---- the homework given ------------------------------------------------------------------------------------------
test('homework_given: the teacher\'s own lines, one task to a line, at most three, a short task; what fails is dropped alone', () => {
  const session = thisTalk({ aim: HABIT_AIM });
  const good = accept(answer({ homework_given: [{ task: ' Write five more sentences. ', line: 5 }, { task: 'Read page two aloud.', line: 7 }] }), session);
  assert.deepEqual(good.finding.homework_given, [{ task: 'Write five more sentences.', line: 5 }, { task: 'Read page two aloud.', line: 7 }]);
  assert.equal(good.rejected, undefined);
  const out = accept(answer({ homework_given: [
    { task: 'Write five more sentences.', line: 5 },
    { task: 'on a student line', line: 6 },
    { task: 'a second task on line 5', line: 5 },
    { task: 'x'.repeat(161), line: 7 },
    { task: 'no line' },
    'not an item',
    { task: 'Read page two aloud.', line: 7 },
  ] }), session);
  assert.deepEqual(out.finding.homework_given, [{ task: 'Write five more sentences.', line: 5 }, { task: 'Read page two aloud.', line: 7 }]);
  assert.deepEqual(whys(out), ['homework_given.1:homework_line_not_teacher', 'homework_given.2:homework_line_duplicate', 'homework_given.3:homework_given_bad_shape', 'homework_given.4:homework_given_bad_shape', 'homework_given.5:homework_given_bad_shape']);
  assert.deepEqual(whys(accept(answer({ homework_given: 'read' }), session)), ['homework_given:homework_given_bad_shape']);
  assert.ok(!('homework_given' in accept(answer({ homework_given: [] }), session).finding), 'none given is no claim');
  const teacherLines = LINES.map((l, i) => [l, i + 1]).filter(([l]) => l.who === 'teacher').map(([, n]) => n);
  assert.equal(teacherLines.length, MAX_HOMEWORK_ITEMS + 1);
  const many = accept(answer({ homework_given: teacherLines.map(line => ({ task: 't' + line, line })) }), session);
  assert.equal(many.finding.homework_given.length, MAX_HOMEWORK_ITEMS);
  assert.deepEqual(whys(many), ['homework_given.3:homework_too_many']);
});

test('homework_given: `replaces` names an open item of an earlier talk; a pointer that names none is dropped and the task stands', () => {
  const session = thisTalk({ aim: HABIT_AIM });
  const out = accept(answer({ homework_given: [{ task: 'Write ten sentences.', line: 5, replaces: 'e1#L5' }, { task: 'Read page three.', line: 7, replaces: 'e1#L99' }] }), session);
  assert.deepEqual(out.finding.homework_given, [{ task: 'Write ten sentences.', line: 5, replaces: 'e1#L5' }, { task: 'Read page three.', line: 7 }]);
  assert.deepEqual(whys(out), ['homework_given.1.replaces:homework_replaces_unknown']);
});

// ---- the homework marks -------------------------------------------------------------------------------------------
test('homework_marks: an open item of an earlier talk, by its id, with a student line; the rest are dropped one by one', () => {
  const session = thisTalk({ aim: HABIT_AIM });
  const out = accept(answer({ homework_marks: [
    { of: 'e1#L5', state: 'done', line: 2 },
    { of: 'e1#L7', state: 'not_done', line: 6 },
    { of: 'e1#L5', state: 'not_done', line: 6 }, // the same item twice
    { of: 'e2#L5', state: 'done', line: 2 }, // an item of its own talk
    { of: 'made-up', state: 'done', line: 2 },
    { of: 'e1#L7', state: 'half', line: 2 },
    { of: 'e1#L7', state: 'done', line: 1 }, // a teacher line
    { of: 'e1#L7', state: 'done' },
  ] }), session);
  assert.deepEqual(out.finding.homework_marks, [{ of: 'e1#L5', state: 'done', line: 2 }, { of: 'e1#L7', state: 'not_done', line: 6 }]);
  assert.deepEqual(whys(out), ['homework_marks.2:homework_mark_duplicate', 'homework_marks.3:homework_mark_unknown_item', 'homework_marks.4:homework_mark_unknown_item', 'homework_marks.5:homework_mark_bad_shape', 'homework_marks.6:homework_mark_line_not_student', 'homework_marks.7:homework_mark_bad_shape']);
  assert.deepEqual(whys(accept(answer({ homework_marks: {} }), session)), ['homework_marks:homework_mark_bad_shape']);
});

test('homework_marks: with no settlement handed to the gate nothing is open, so every mark is dropped', () => {
  const session = thisTalk({ aim: HABIT_AIM });
  const out = acceptAnalysis(answer({ homework_marks: [{ of: 'e1#L5', state: 'done', line: 2 }] }), session, earlier().concat([session]));
  assert.deepEqual(whys(out), ['homework_marks.0:homework_mark_unknown_item']);
  assert.ok(out.finding);
});

// ---- the mood -------------------------------------------------------------------------------------------------------
test('mood_note: a short text is kept, trimmed; a long one or a non-text is dropped', () => {
  const session = thisTalk({ aim: HABIT_AIM });
  assert.equal(accept(answer({ mood_note: '  tired, short answers ' }), session).finding.mood_note, 'tired, short answers');
  for (const bad of ['x'.repeat(161), 5, '   ', ['tired']]) assert.deepEqual(whys(accept(answer({ mood_note: bad }), session)), ['mood_note:mood_note_bad_shape'], JSON.stringify(bad));
});

// ---- the gate and the proof agree; the finding is a valid record; the view shows it ----------------------------------
test('what the gate keeps is a record the core accepts and the proof at read judges proven; the view shows the result and the states', () => {
  const session = thisTalk({ aim: HABIT_AIM });
  const out = accept(answer({
    aim_result: { result: 'partly', line: 8 },
    homework_given: [{ task: 'Write five more sentences.', line: 5 }],
    homework_marks: [{ of: 'e1#L5', state: 'done', line: 2 }, { of: 'e1#L7', state: 'not_done', line: 6 }],
    mood_note: 'keen',
  }), session);
  assert.equal(out.rejected, undefined);
  const record = make('finding', out.finding, { device: 'mac', now: at(24, 12), id: 'f2' });
  const sessions = new Map([['e1', earlier()[0]], ['e2', session]]);
  assert.equal(proofOf(record, sessions), PROOF.proven);
  const v = view(earlier().concat([session, record]), NOW, UTC);
  assert.deepEqual(v.last_lesson.aim_result, { result: 'partly', line: 8 });
  assert.deepEqual(v.homework.map(h => [h.id, h.state]), [['e1#L5', HOMEWORK_STATES.done], ['e1#L7', HOMEWORK_STATES.not_done], ['e2#L5', HOMEWORK_STATES.open]]);
  assert.equal(v.mood_note.note, 'keen');
  assert.equal(merge([], earlier().concat([session, record])).length, 4);
});

test('the request tells the model the aim and the open homework by id, and its answer shape declares the new parts as optional', () => {
  const session = thisTalk({ aim: MISTAKE_AIM });
  const log = earlier().concat([session]);
  const request = analysisRequest(session, view(log, NOW, UTC), { meaningLanguage: 'English', settlement: settlementFor(log, session, NOW, UTC) });
  assert.match(request.instruction, /aim_result: this lesson's aim was to practise Past events told in the present tense for about 10 minutes/);
  assert.match(request.instruction, /This aim practises a mistake: met needs a STUDENT line/);
  assert.match(request.instruction, /^ {4}e1#L5 \(given 2026-11-20\): Write five sentences\.$/m);
  assert.match(request.instruction, /^ {4}e1#L7 \(given 2026-11-20\): Read page two\.$/m);
  assert.deepEqual(request.schema.required, ['level', 'strengths', 'weaknesses', 'words'], 'every settlement part may be left out');
  // `criteria` is in the shape only for a lesson that lists criteria (criteria.test.mjs).
  for (const part of SETTLEMENT_PARTS.filter(p => p !== 'criteria')) assert.ok(part in request.schema.properties, part);
  assert.ok(!('criteria' in request.schema.properties));
  assert.deepEqual(request.schema.properties.aim_result.properties.result.enum, Object.keys(AIM_RESULTS));
  assert.deepEqual(request.schema.properties.homework_marks.items.required, ['of', 'state', 'line']);
  const none = analysisRequest(thisTalk(), null, { meaningLanguage: 'English' }).instruction;
  assert.match(none, /aim_result: this lesson had no aim: leave it out\./);
  assert.match(none, /homework_marks: no earlier homework is open: leave it out\./);
});
