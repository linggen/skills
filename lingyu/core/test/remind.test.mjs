// When a student is reminded of a lesson (view.mjs reminders): the planned days after the last one practised, at their usual time,
// at most REMIND_DAYS of them, with what will wait for them then.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, reminders, REMIND_DAYS, REMIND_MINUTE } from '../index.mjs';

const ATLANTIC = { utcOffsetMinutes: -240 };
const LINES = [{ who: 'teacher', text: 'Hello.' }, { who: 'student', text: 'Hi.' }, { who: 'teacher', text: 'Write three sentences.' }];
let n = 0;
const rec = (kind, fields, now) => make(kind, fields, { device: 'mac', now, id: kind + '-' + ++n });
const talk = (started, extra = {}) => rec('session', { language: 'en', scene: 'work', started, minutes: 12, lines: LINES, ...extra }, started);
// Monday, Wednesday and Friday, 15 minutes each.
const plan = rec('plan', { minutes_per_day: 15, days_per_week: 3, focus: [], why: 'steady', week: [1, 3, 5].map(day => ({ day, items: [{ kind: 'talk', label: 'Talk', minutes: 15 }] })) }, '2026-11-01T10:00:00.000Z');
const agreed = rec('agreed', { plan: plan.id }, '2026-11-01T11:00:00.000Z');
const planned = [plan, agreed];
const dates = list => list.map(r => r.date);

test('no plan, or no lesson yet: nobody is reminded', () => {
  assert.deepEqual(reminders([talk('2026-11-02T22:00:00.000Z')], '2026-11-03T12:00:00.000Z', ATLANTIC), []);
  assert.deepEqual(reminders(planned, '2026-11-03T12:00:00.000Z', ATLANTIC), []);
});

test('the next planned days, at the evening hour until there is a usual one', () => {
  // Monday 2 November, 18:00 in Halifax.
  const log = planned.concat(talk('2026-11-02T22:00:00.000Z'));
  const found = reminders(log, '2026-11-03T12:00:00.000Z', ATLANTIC);
  assert.deepEqual(dates(found), ['2026-11-04', '2026-11-06', '2026-11-09']);
  assert.equal(found.length, REMIND_DAYS);
  assert.equal(REMIND_MINUTE, 19 * 60 + 30);
  assert.equal(found[0].at, '2026-11-04T23:30:00.000Z');
  assert.deepEqual([found[0].minutes, found[0].homework, found[0].words], [15, 0, 0]);
});

test('the usual time is the middle of the latest lessons, on five minutes, and never at night', () => {
  const at = (day, time) => talk('2026-11-0' + day + 'T' + time + ':00.000Z');
  // 12:07, 12:33 and 18:00 in Halifax.
  const noon = planned.concat(at(2, '16:07'), at(3, '22:00'), at(4, '16:33'));
  assert.equal(reminders(noon, '2026-11-05T12:00:00.000Z', ATLANTIC)[0].at, '2026-11-06T16:30:00.000Z');
  // 00:40 and 01:10: called at eight at the earliest. 23:20 twice: half past nine at the latest.
  assert.equal(reminders(planned.concat(at(3, '04:40'), at(4, '05:10')), '2026-11-05T12:00:00.000Z', ATLANTIC)[0].at, '2026-11-06T12:00:00.000Z');
  assert.equal(reminders(planned.concat(at(3, '03:20'), at(4, '03:20')), '2026-11-04T12:00:00.000Z', ATLANTIC)[0].at, '2026-11-05T01:30:00.000Z');
});

test('a lesson today moves the next call to the next planned day; a time that has passed is not called', () => {
  const log = planned.concat(talk('2026-11-02T22:00:00.000Z'));
  assert.deepEqual(dates(reminders(log, '2026-11-04T23:31:00.000Z', ATLANTIC)), ['2026-11-06', '2026-11-09']);
  const done = log.concat(talk('2026-11-04T15:00:00.000Z'));
  assert.deepEqual(dates(reminders(done, '2026-11-04T15:30:00.000Z', ATLANTIC)), ['2026-11-06', '2026-11-09', '2026-11-11']);
});

test('after three planned days with no lesson nobody is called, until they practise again', () => {
  const log = planned.concat(talk('2026-11-02T22:00:00.000Z'));
  assert.deepEqual(reminders(log, '2026-11-10T12:00:00.000Z', ATLANTIC), []);
  assert.deepEqual(reminders(log, '2026-12-24T12:00:00.000Z', ATLANTIC), []);
  const back = log.concat(talk('2026-12-24T22:00:00.000Z'));
  assert.equal(reminders(back, '2026-12-25T01:00:00.000Z', ATLANTIC)[0].date, '2026-12-25');
});

test('what waits is counted at the moment of the call: open homework, and the words due by then', () => {
  const lesson = talk('2026-11-02T22:00:00.000Z', { homework: [{ task: 'Write three sentences.' }] });
  const word = rec('word', { language: 'en', text: 'half court', meaning: '半场', from_session: lesson.id }, '2026-11-04T12:00:00.000Z');
  const found = reminders(planned.concat(lesson, word), '2026-11-04T13:00:00.000Z', ATLANTIC);
  assert.deepEqual(found.map(r => [r.date, r.homework, r.words]), [['2026-11-04', 1, 0], ['2026-11-06', 1, 1], ['2026-11-09', 1, 1]]);
});

test('a course student is called by the default plan: weekdays, ten minutes', () => {
  const lesson = talk('2026-11-06T22:00:00.000Z');
  const finding = rec('finding', { session: lesson.id, level: { low: 'B1', high: 'B2' }, strengths: [], weaknesses: [], words: [] }, '2026-11-06T23:00:00.000Z');
  const found = reminders([lesson, finding], '2026-11-07T12:00:00.000Z', { ...ATLANTIC, position: { language: 'en' } });
  assert.deepEqual(dates(found), ['2026-11-09', '2026-11-10', '2026-11-11']);
  assert.equal(found[0].minutes, 10);
});
