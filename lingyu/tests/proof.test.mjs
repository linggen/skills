// Evidence is judged where a finding is READ (core view.mjs): a finding with a false quote is no finding for the
// stage, for what is still owed, or for the page, and the page can see that it was left out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make } from '../core/index.mjs';
import { makeWorld, playTalk, sessionFixtures, analysisFixtures } from './support.mjs';

const fixture = sessionFixtures().find(f => f.id === 'en-intro');
const analysis = analysisFixtures().find(a => a.session === 'en-intro');

// A finding a peer device sends: made with the core's own constructor, so it is a valid record whose quote was never said.
function forgedFinding(world, session, id, at) {
  const quote = (line, text) => ({ session, line, text, better: text + ' (better)' });
  return make('finding', {
    session,
    level: { low: 'A2', high: 'B1' },
    strengths: [],
    words: [],
    weaknesses: [{ key: 'past_tense_dropped', label: 'Past tense dropped', quotes: [quote(6, 'I have never been to a real English class.'), quote(8, 'I never studied.')] }],
  }, { device: 'phone-x', now: at, id });
}

test('a finding with a false quote is left out: the talk is still owed, the stage is still judging, View lists it', () => {
  const world = makeWorld();
  const { session } = playTalk(world, fixture);
  world.records = world.records.concat(forgedFinding(world, session, 'finding-forged', '2026-11-02T20:00:00.000Z'));
  const look = world.call('look', {}, { who: 'ling', now: '2026-11-02T20:05:00.000Z' });
  assert.equal(look.stage, 'judging');
  assert.deepEqual(look.unanalysed, [session]);
  assert.deepEqual(look.weaknesses, []);
  const view = world.call('view', {}, { now: '2026-11-02T20:05:00.000Z' });
  assert.deepEqual(view.unproven, ['finding-forged']);
  assert.equal(view.last_finding, null);
});

test('the review that follows is accepted and counts, and the forged finding stays listed, never shown', () => {
  const world = makeWorld();
  const { session } = playTalk(world, fixture);
  world.records = world.records.concat(forgedFinding(world, session, 'finding-forged', '2026-11-02T20:00:00.000Z'));
  const later = '2026-11-02T20:10:00.000Z';
  assert.equal(world.call('analyse', { session }, { who: 'ling', now: later }).ok, true);
  const done = world.call('finding', { session, reply: JSON.stringify(analysis.good), say: 'A good talk.' }, { who: 'ling', now: later });
  assert.equal(done.ok, true);
  const view = world.call('view', {}, { now: later });
  assert.equal(view.stage, 'planning');
  assert.deepEqual(view.unanalysed, []);
  assert.deepEqual(view.unproven, ['finding-forged']);
  assert.equal(view.last_finding.id, done.finding);
  assert.ok(!view.weaknesses.some(w => w.quotes.some(q => q.text === 'I never studied.')));
});

test('a finding the review wrote itself is always proven: no unproven finding on a lesson that ran the normal way', () => {
  const world = makeWorld();
  const { session } = playTalk(world, fixture);
  world.call('analyse', { session }, { who: 'ling' });
  assert.equal(world.call('finding', { session, reply: JSON.stringify(analysis.good), say: 'Fine.' }, { who: 'ling' }).ok, true);
  assert.deepEqual(world.call('view', {}).unproven, []);
});
