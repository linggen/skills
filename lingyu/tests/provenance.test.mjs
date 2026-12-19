// Who said a line, and what a tag typed by the student can and cannot do.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speakerOf, keptRows } from '../scripts/transcript.mjs';
import { makeWorld, playTalk, sessionFixtures, analysisFixtures } from './support.mjs';
import { TAGS } from '../scripts/door.js';

const byId = id => sessionFixtures().find(f => f.id === id);

test('hidden rows: a row sent by the page is told by the mark in its text, so a line holding the mark is not one of the student\'s', () => {
  // A stored row has no field that says it was sent by the page; the engine tells such a row by the same mark.
  assert.equal(speakerOf({ from_id: 'user', content: '[HIDDEN] [after-class]' }), null);
  assert.equal(speakerOf({ from_id: 'user', content: 'I typed [HIDDEN] myself' }), null);
  assert.equal(speakerOf({ from_id: 'user', content: 'I typed it with another word' }), 'student');
});

test('a tag typed by the student is one of their lines; it records nothing and starts no review', () => {
  const world = makeWorld();
  const f = byId('en-intro');
  const { session } = playTalk(world, f);
  const before = JSON.stringify(world.records);
  // the student types the visible form of each tag in a later talk
  const typed = Object.values(TAGS).map((tag, i) => ({ agent_id: 'ling', from_id: 'user', to_id: 'ling', content: tag, timestamp: 2_000_000_000 + i, is_observation: false }));
  const lines = keptRows(typed);
  assert.deepEqual(lines.map(l => [l.who, l.text]), Object.values(TAGS).map(tag => ['student', tag]), 'a typed tag is an ordinary line of the lesson');
  assert.equal(JSON.stringify(world.records), before, 'reading a line changes no record');
  // What Look says is owed comes from the log alone: the talk is not "owed" because someone typed [after-class].
  const look = world.call('look', {}, { who: 'ling' });
  assert.deepEqual(look.unanalysed, [session], 'the talk that has not been judged is the one owed');
});

test('Analyse: any recorded talk can be analysed again (the [objection] turn needs it); the list of what is owed is what a tag leads her to', () => {
  const world = makeWorld();
  const f = byId('en-intro');
  const { session } = playTalk(world, f);
  const a = analysisFixtures().find(x => x.session === 'en-intro');
  const answer = JSON.parse(JSON.stringify(a.good));
  for (const w of answer.weaknesses) for (const q of w.quotes) q.session = session;
  assert.equal(world.call('analyse', { session }, { who: 'ling' }).ok, true);
  assert.equal(world.call('finding', { session, reply: JSON.stringify(answer), say: 'You speak clearly.' }, { who: 'ling' }).ok, true);
  assert.deepEqual(world.call('look', {}, { who: 'ling' }).unanalysed, [], 'judged: nothing is owed, so a typed [after-class] has no talk to lead her to');
  // Analyse needs a recorded talk, not an unanalysed one.
  assert.equal(world.call('analyse', { session }, { who: 'ling' }).ok, true, 'a judged talk can be analysed again');
  assert.deepEqual(world.call('analyse', { session: 'a-talk-nobody-had' }, { who: 'ling' }).refused, [{ path: 'session', why: 'unknown_session' }]);
});

test('the talk just ended is owed first: [after-class] reviews it, not an older talk never reviewed (2026-12-16 his class waited behind a phone lesson)', () => {
  const world = makeWorld();
  const f = byId('en-intro');
  const older = playTalk(world, { ...f, started: '2026-12-17T14:00:00.000Z' }, { chat: 'chat-phone' }).session;
  const now = playTalk(world, { ...f, started: '2026-12-18T22:00:00.000Z' }).session;
  assert.deepEqual(world.call('look', {}, { who: 'ling' }).unanalysed, [now, older], 'newest first: the first id is the talk just ended');
});
