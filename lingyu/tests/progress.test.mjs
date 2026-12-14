// Progress: how the lessons are going, for Ling outside a lesson (a phone's chat, a talk of another app, the Mac's main chat).
// It reads the same record Look reads, answers facts only, and writes nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { call, tailsFrom } from '../scripts/lesson.mjs';
import { readShipped } from '../scripts/store.mjs';
import { richLog, otherLog, firstMeetingLog, NOW } from './briefs.mjs';

const shipped = readShipped();
const ask = (records, who = 'ling', now = NOW) => {
  const state = { lines: records.map(r => [r]), records, openTalk: null, tries: {}, guided: {}, sync: null };
  return call('progress', { for: who }, state, { now, device: 'mac', utcOffsetMinutes: 0, language: 'en', sessionId: '', tail: tailsFrom('ab'), chats: {} }, shipped);
};

test('Progress: a student with a plan and two lessons gets level, weak points with their latest quote, the last lesson, the plan and the next lesson', () => {
  const now = '2026-11-22T12:00:00.000Z'; // the day after the last lesson: the planned Monday is next
  const { reply, changes } = ask(richLog(), 'ling', now);
  assert.equal(reply.ok, true);
  assert.equal(reply.stage, 'lesson');
  assert.ok(reply.level.en && reply.level.en.low, 'a level');
  assert.ok(reply.weak_points.length > 0 && reply.weak_points.length <= 5);
  for (const w of reply.weak_points) {
    assert.ok(w.label && w.key && typeof w.count === 'number');
    assert.ok(w.quote && typeof w.quote.text === 'string' && w.quote.text.length > 0, w.key + ' carries a quote of the student\'s');
  }
  assert.equal(reply.last_lesson.session, 'l2');
  assert.equal(reply.last_lesson.date, '2026-11-21');
  assert.equal(reply.last_lesson.minutes, 12);
  assert.equal(reply.last_lesson.aim_result.result, 'not_reached');
  assert.equal(reply.plan.minutes_per_day, 15);
  assert.equal(reply.plan.days_per_week, 4);
  assert.equal(reply.plan.week.length, 4);
  assert.equal(reply.next_lesson.date, '2026-11-23');
  assert.ok(reply.next_lesson && reply.next_lesson.at > now && typeof reply.next_lesson.minutes === 'number', 'the next lesson, with its reminder time');
  assert.deepEqual(ask(richLog()).reply.next_lesson, null, 'a student who has not practised for days is not chased: no next lesson');
  assert.deepEqual(changes.records, [], 'it writes nothing');
  assert.equal(Object.keys(changes).filter(k => k !== 'records').length, 0, 'no other state moves either');
});

test('Progress: facts only: no stage guide, no teaching instruction, no student sentence beyond the weak points\' latest quote', () => {
  const { reply } = ask(richLog());
  for (const key of ['guide', 'guide_kept', 'week_guide', 'instruction', 'prompt', 'tips', 'open_talk', 'this_chat']) assert.ok(!(key in reply), key + ' is Look\'s or the page\'s, not Progress\'s');
  assert.ok(JSON.stringify(reply).length < 6000, 'compact');
});

test('Progress: a student with no lesson yet, and one with a talk not yet reviewed, get an honest empty picture', () => {
  const none = ask(firstMeetingLog()).reply;
  assert.deepEqual([none.ok, none.stage, none.level, none.weak_points, none.last_lesson, none.plan, none.next_lesson], [true, 'first_meeting', {}, [], null, null, null]);
});

test('Progress: a weak point under the free key keeps its label, and is the same for the page as for Ling (a read, not a page verb)', () => {
  const ling = ask(otherLog('Verb forms after to')).reply;
  assert.equal(ling.weak_points[0].label, 'Verb forms after to');
  assert.equal(ling.weak_points[0].quote.text, 'I look forward to meet new people.');
  assert.deepEqual(ask(otherLog('Verb forms after to'), 'page').reply.weak_points, ling.weak_points);
});

// ---- the reach of the lesson's tools in SKILL.md ----
const skill = readFileSync(fileURLToPath(new URL('../SKILL.md', import.meta.url)), 'utf8');
const front = skill.split('\n---\n')[0];
const toolBlocks = front.slice(front.indexOf('\ntools:')).split(/\n {2}- name: /).slice(1);
const reachOf = name => {
  const block = toolBlocks.find(b => b.startsWith(name + '\n'));
  assert.ok(block, name + ' is declared');
  const hit = /^ {4}reach: (\S+)$/m.exec(block);
  return hit ? hit[1] : null;
};

test('LOCK: Progress has Ling\'s reach (no `reach:`, so any of the owner\'s talks is offered it) and is a read; the lesson\'s own tools stay here', () => {
  assert.equal(reachOf('Progress'), null, 'Progress declares no reach: it is Ling\'s from anywhere');
  assert.ok(!/page_only: true/.test(toolBlocks.find(b => b.startsWith('Progress\n'))), 'a page-only action cannot be offered');
  assert.match(toolBlocks.find(b => b.startsWith('Progress\n')), /^ {4}tier: read$/m);
  for (const name of ['Look', 'Fact', 'Analyse', 'Finding', 'Plan']) assert.equal(reachOf(name), 'here', name + ' stays in the lesson');
});

test('door: the Progress tool\'s command runs the real door for Ling, answers one JSON line, and leaves the record as it was', async () => {
  const { makeHome } = await import('./door-support.mjs');
  const home = makeHome();
  try {
    const none = home.run('progress', {}, { who: 'ling' });
    assert.equal(none.status, 0);
    assert.deepEqual([none.reply.ok, none.reply.stage, none.reply.last_lesson], [true, 'first_meeting', null]);
    assert.equal(home.exists(home.data('log.jsonl')), false, 'nothing was written');
  } finally { home.remove(); }
});
