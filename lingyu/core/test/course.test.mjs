import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { course, make, merge, problem, reviewWeakPoint, settlementFor, view, today, week, onRecord, defaultPlan } from '../index.mjs';

const ladder = { language: 'en', track: 'general', bands: [
  { band: 'B1', units: [{ id: 'b1-01' }, { id: 'b1-02' }] },
  { band: 'B2', units: [{ id: 'b2-01' }] },
  { band: 'C1', units: [{ id: 'c1-01' }] },
] };
const time = n => `2026-11-01T00:${String(n).padStart(2, '0')}:00.000Z`;
const rec = (kind, fields, n) => make(kind, fields, { now: time(n), device: 'mac', id: `${kind}-${n}` });
function lesson(n, unit, aim_result, low = 'A2', high = 'B1') {
  const session = rec('session', { language: 'en', scene: 'work', started: time(n), minutes: 10,
    lines: [{ who: 'student', text: 'I would ask first.' }], ...(unit ? { aim: { focus: [], minutes: 10, unit } } : {}) }, n);
  const finding = rec('finding', { session: session.id, level: { low, high }, strengths: [], weaknesses: [], words: [], ...(aim_result ? { aim_result } : {}) }, n + 1);
  return [session, finding];
}
const met = { result: 'met', line: 1 };
const base = lesson(0);

test('course default is a plan only with a position, and stands until another plan is agreed', () => {
  const position = course(base, ladder);
  const opts = { utcOffsetMinutes: 0, position };
  const monday = '2026-11-02T10:00:00.000Z';
  assert.deepEqual(view(base, monday, opts).plan, defaultPlan());
  assert.equal(view(base, monday, { utcOffsetMinutes: 0 }).plan, null);
  assert.equal(today(base, monday, opts).items[0].minutes, 10);
  assert.deepEqual([week(base, monday, opts).days_planned, week(base, monday, opts).days_missed, week(base, monday, opts).days_ahead], [5, 0, 5]);
  assert.equal(onRecord(base, monday, opts).week.minutes_planned, 50);
  const p = rec('plan', { minutes_per_day: 15, days_per_week: 1, focus: [], week: [{ day: 1, items: [{ kind: 'talk', label: 'Talk', minutes: 15 }] }], why: 'steady' }, 2);
  assert.deepEqual(view(base.concat(p), monday, opts).plan, defaultPlan());
  assert.equal(view(base.concat(p), monday, { utcOffsetMinutes: 0 }).plan, null);
  assert.equal(view(base.concat(p), monday, opts).proposal.id, p.id);
  const agreement = rec('agreed', { plan: p.id }, 3);
  assert.equal(view(base.concat(p, agreement), monday, opts).plan.id, p.id);
});

test('review selection respects answers and three later lessons, and distinguishes other labels', () => {
  const makeTalk = (n, points, response) => {
    const lines = [{ who: 'student', text: 'I need finish.' }, { who: 'student', text: 'I need go.' }];
    const session = rec('session', { language: 'en', scene: 'work', started: time(n), minutes: 10, lines, aim: { focus: [], minutes: 10, unit: 'b1-01' } }, n);
    const weaknesses = points.map(([key, label]) => ({ key, label, quotes: lines.map((l, i) => ({ session: session.id, line: i + 1, text: l.text, better: l.text.replace('need', 'need to') })) }));
    const finding = rec('finding', { session: session.id, level: { low: 'A2', high: 'B1' }, strengths: [], weaknesses, words: [], ...(response ? { weak_point_answer: response } : {}) }, n + 1);
    return [session, finding];
  };
  const point = ['other', 'Infinitives'];
  const other = ['other', 'Articles'];
  const initial = makeTalk(0, [point, other]);
  const slip = makeTalk(2, [], { key: 'other', label: 'Infinitives', answer: 'slip', line: 1 });
  const records = initial.concat(slip);
  assert.equal(reviewWeakPoint(records, 'en').label, 'Articles');
  const later = [makeTalk(4, [point]), makeTalk(6, [point]), makeTalk(8, [point])];
  assert.equal(reviewWeakPoint(records.concat(...later.slice(0, 2)), 'en').label, 'Articles');
  assert.deepEqual([reviewWeakPoint(records.concat(...later), 'en').label, reviewWeakPoint(records.concat(...later), 'en').asked], ['Infinitives', false]);
  const gap = makeTalk(10, [], { key: 'other', label: 'Infinitives', answer: 'gap', line: 1 });
  assert.equal(reviewWeakPoint(records.concat(...later, gap), 'en').asked, true);
  const facts = settlementFor(records.concat(...later, gap), gap[0], time(12), { utcOffsetMinutes: 0 });
  assert.equal(facts.weak_point.asked, false, 'the lesson does not see its own finding');
});

test('course enters exactly one scale step above the judged low level', () => {
  assert.equal(course([], ladder), null);
  assert.equal(course(base.slice(0, 1), ladder), null);
  assert.equal(course(base, null), null);
  for (const [low, high, band, id, total] of [
    ['A2', 'B1', 'B1', 'b1-01', 2],
    ['B1', 'B2', 'B2', 'b2-01', 1],
    ['B2', 'B2', 'C1', 'c1-01', 1],
  ]) {
    assert.deepEqual(course(lesson(0, null, null, low, high), ladder), { language: 'en', track: 'general', band,
      next: { band, number: 1, total, unit: { id } }, then: id === 'b1-01' ? { band: 'B1', number: 2, total: 2, unit: { id: 'b1-02' } } : id === 'b2-01' ? { band: 'C1', number: 1, total: 1, unit: { id: 'c1-01' } } : null, done: [], last: null, last_result: null });
  }
  for (const [low, high] of [['A1', 'A2'], ['C1', 'C2'], ['C2', 'C2']]) {
    assert.equal(course(lesson(0, null, null, low, high), ladder), null, `${low}–${high}`);
  }
});

test('course neither teaches nor counts completed units below the entry band', () => {
  const records = lesson(0, 'b1-01', met, 'B1', 'B2');
  assert.deepEqual(course(records, ladder), { language: 'en', track: 'general', band: 'B2',
    next: { band: 'B2', number: 1, total: 1, unit: { id: 'b2-01' } }, then: { band: 'C1', number: 1, total: 1, unit: { id: 'c1-01' } }, done: [], last: null, last_result: null });
});

test('course advances on a point shown on a student line, whole or in part, across bands and to completion', () => {
  const first = base.concat(lesson(2, 'b1-01', met));
  for (const result of [undefined, { result: 'not_reached' }, { result: 'not_checkable' }, { result: 'partly' }, { result: 'met' }, { result: 'met', line: 2 }]) {
    const retry = course(first.concat(lesson(4, 'b1-02', result)), ladder);
    assert.deepEqual(retry.done, ['b1-01']);
    assert.equal(retry.last, 'b1-02');
    assert.deepEqual(retry.next, { band: 'B1', number: 2, total: 2, unit: { id: 'b1-02' } });
  }
  const partly = course(first.concat(lesson(4, 'b1-02', { result: 'partly', line: 1 })), ladder);
  assert.deepEqual([partly.done, partly.next.unit.id, partly.last, partly.last_result], [['b1-01', 'b1-02'], 'b2-01', 'b1-02', 'partly'], 'in part is enough to go on; the next lesson asks it again');
  const next = first.concat(lesson(4, 'b1-02', met));
  assert.deepEqual(course(next.slice().reverse(), ladder), { language: 'en', track: 'general', band: 'B2',
    next: { band: 'B2', number: 1, total: 1, unit: { id: 'b2-01' } }, then: { band: 'C1', number: 1, total: 1, unit: { id: 'c1-01' } }, done: ['b1-01', 'b1-02'], last: 'b1-02', last_result: 'met' });
  const complete = course(next.concat(lesson(6, 'b2-01', met), lesson(8, 'c1-01', met)), ladder);
  assert.equal(complete.next, null);
  assert.deepEqual(complete.done, ['b1-01', 'b1-02', 'b2-01', 'c1-01']);
});

test('a unit is taught in two judged lessons at most, whatever came of them; a lesson not judged yet counts for nothing', () => {
  const missed = { result: 'not_reached' };
  const once = base.concat(lesson(2, 'b1-01', missed));
  assert.equal(course(once, ladder).next.unit.id, 'b1-01');
  assert.equal(course(once, ladder).last_result, 'not_reached');
  const twice = once.concat(lesson(4, 'b1-01', missed));
  assert.deepEqual([course(twice, ladder).done, course(twice, ladder).next.unit.id], [['b1-01'], 'b1-02']);
  const [unjudged] = lesson(4, 'b1-01', missed);
  assert.equal(course(once.concat(unjudged), ladder).next.unit.id, 'b1-01');
});

test('going on counts both results and reviews the second even when it was not reached', () => {
  const [original, oldFinding] = lesson(2, 'b1-01', met);
  const session = { ...original, aim: { ...original.aim, then: 'b1-02' } };
  const finding = { ...oldFinding, went_on: met };
  const both = course(base.concat(session, finding), ladder);
  assert.deepEqual(both.done, ['b1-01', 'b1-02']);
  assert.equal(both.next.unit.id, 'b2-01');
  assert.equal(both.last, 'b1-02');
  const partial = course(base.concat(session, { ...finding, went_on: { result: 'not_reached' } }), ladder);
  assert.deepEqual(partial.done, ['b1-01']);
  assert.equal(partial.next.unit.id, 'b1-02');
  assert.equal(partial.last, 'b1-02');
  assert.equal(course(base.concat(session, oldFinding), ladder).last, 'b1-01');
  const final = course(base.concat(lesson(2, 'b1-01', met), lesson(4, 'b1-02', met), lesson(6, 'b2-01', met)), ladder);
  assert.equal(final.next.unit.id, 'c1-01');
  assert.equal(final.then, null);
});

test('the pre-course build accepts and retains an aim with an unknown unit field', async () => {
  // Lock the two-line pre-course predicate verbatim without needing Git history in a shallow checkout.
  const source = await readFile(new URL('../records.mjs', import.meta.url), 'utf8');
  const predicate = `const isAim = x => isObject(x) && isListOf(x.focus, isKey) && x.focus.length <= MAX_AIM_FOCUS && isInt(x.minutes, 1, 1440)
  && (!('note' in x) || isShortText(x.note)) && ('other' in x ? isShortText(x.other) && x.focus.includes(OTHER_KEY) : !x.focus.includes(OTHER_KEY));`;
  assert.ok(source.includes(predicate));
  const [session] = lesson(2, 'b1-01', met);
  assert.equal(problem(session), null);
  assert.equal(merge([], [session])[0].aim.unit, 'b1-01');
});
