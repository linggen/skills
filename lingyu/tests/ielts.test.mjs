// The second course track, 「雅思G类口语」 (references/ladder/en-ielts-g.json): the student chooses it, a lesson of it is a mock test of
// three parts, and its review gives a criteria card. Every test here fails without the track mechanism (the choice, aim.track, the
// per-track course, the track's guide, its criteria); none names a unit's own words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyChanges, call, stageGuide, tailsFrom } from '../scripts/lesson.mjs';
import { GUIDE_ROOM_BYTES, utf8Length } from '../scripts/budget.mjs';
import { readShipped } from '../scripts/store.mjs';
import { make, course, chosenTrack } from '../core/index.mjs';
import { PLACE_CHARS } from '../scripts/live.mjs';
import { NOW, unitLog, otherLog } from './briefs.mjs';

const shipped = readShipped();
const ielts = shipped.ladders['en-ielts-g'];
const general = shipped.ladders['en-general'];
const stateFor = records => ({ records, lines: records.map(r => [r]), openTalk: null, guided: {}, tries: {} });
const env = { now: NOW, device: 'test', utcOffsetMinutes: 0, language: 'en', tail: tailsFrom('ab'), sessionId: 'chat-main', chats: { 'chat-main': { skill: 'lingyu', rows: [] } } };
const run = (verb, flags, state, files = shipped) => call(verb, flags, state, env, files);
const begin = { for: 'page', language: 'en', scene: 'work', talk_session: 'chat-main' };
const choose = (state, track = 'ielts-g') => {
  const out = run('track', { for: 'page', language: 'en', track }, state);
  assert.equal(out.reply.ok, true, JSON.stringify(out.reply));
  return applyChanges(state, out.changes);
};

test('the course lists the tracks; the student chooses one, and the choice is a fact the next lesson follows', () => {
  const state = stateFor(unitLog());
  const before = run('view', { for: 'page' }, state).reply;
  assert.deepEqual(before.course_tracks.map(t => [t.track, t.chosen]), [['general', true], ['ielts-g', false]]);
  assert.equal(before.course.track, 'general');
  const chosen = choose(state);
  const after = run('view', { for: 'page' }, chosen).reply;
  assert.deepEqual(after.course_tracks.map(t => [t.track, t.chosen]), [['general', false], ['ielts-g', true]]);
  assert.equal(after.course.track, 'ielts-g');
  assert.equal(chosenTrack(chosen.records, 'en'), 'ielts-g');
  const fact = chosen.records.find(r => r.kind === 'fact' && r.key === 'course_track_en');
  assert.equal(fact.value, 'ielts-g', 'a fact: it syncs by account with the rest and needs no kind an older build lacks');
  assert.deepEqual(run('track', { for: 'page', language: 'en', track: 'ielts-g' }, chosen).changes.records ?? [], [], 'the same choice again writes nothing');
  assert.equal(run('track', { for: 'page', language: 'en', track: 'nonsense' }, state).reply.refused[0].why, 'unknown_track');
  assert.equal(run('track', { for: 'ling', language: 'en', track: 'ielts-g' }, state).reply.refused[0].why, 'page_only');
});

test('a track nobody ships, or only one shipped, is the general track and offers no choice', () => {
  const state = stateFor(unitLog());
  const unknown = { ...state, records: state.records.concat(make('fact', { key: 'course_track_en', value: 'nonsense' }, { device: 'mac', now: NOW, id: 'fact-track' })) };
  assert.equal(run('view', { for: 'page' }, unknown).reply.course.track, 'general');
  const only = { ...shipped, ladders: { 'en-general': general } };
  const view = run('view', { for: 'page' }, state, only).reply;
  assert.ok(!('course_tracks' in view));
  assert.equal(view.course.track, 'general');
});

test('Begin on the chosen track: the aim names the track, goes on to no next unit, and a general Begin is as it was', () => {
  const state = stateFor(unitLog());
  const general1 = run('begin', begin, state).reply.talk.aim;
  assert.ok(!('track' in general1) && 'then' in general1);
  const chosen = choose(state);
  const { reply } = run('begin', begin, chosen);
  assert.equal(reply.talk.aim.track, 'ielts-g');
  assert.equal(reply.talk.aim.unit, run('view', { for: 'page' }, chosen).reply.offer.unit);
  assert.ok(!('then' in reply.talk.aim), 'a mock test is one sitting');
});

test('the course of a track counts only that track\'s lessons: a general unit met does not mark the same id done in the other track', () => {
  const log = unitLog(); // a general lesson on b2-01, met
  const g = course(log, general);
  const i = course(log, ielts);
  assert.equal(g.next.unit.id, 'b2-02');
  assert.equal(i.track, 'ielts-g');
  assert.equal(i.next.unit.id, 'b2-01', 'the mock test of b2-01 has not been sat');
  assert.deepEqual(i.done, []);
  const sat = log.concat([
    make('session', { language: 'en', scene: 'work', started: '2026-11-26T10:00:00.000Z', minutes: 10, aim: { focus: [], minutes: 10, unit: 'b2-01', track: 'ielts-g' }, lines: [{ who: 'student', text: 'I went to the coast last summer.' }] }, { device: 'mac', now: '2026-11-26T11:00:00.000Z', id: 'i1' }),
    make('finding', { session: 'i1', level: { low: 'B1', high: 'B2' }, strengths: [], weaknesses: [], words: [], aim_result: { result: 'met', line: 1 } }, { device: 'mac', now: '2026-11-26T12:00:00.000Z', id: 'if1' }),
  ]);
  assert.equal(course(sat, ielts).next.unit.id, 'b2-02');
  assert.deepEqual(course(sat, ielts).done, ['b2-01']);
  assert.equal(course(sat, general).next.unit.id, 'b2-02');
  assert.deepEqual(course(sat, general).done, ['b2-01'], 'and the general one is as the general lesson left it');
});

test('a mock test is open to any level: a student below its first band or above its last still gets a unit; the general track still practises instead', () => {
  const judged = (low, high) => otherLog().map(r => (r.kind === 'finding' ? { ...r, level: { low, high } } : r));
  for (const [low, high, expect] of [['A1', 'A2', ielts.bands[0]], ['C1', 'C2', ielts.bands[ielts.bands.length - 1]], ['B1', 'B2', ielts.bands.find(b => b.band === 'B2')]]) {
    const position = course(judged(low, high), ielts);
    assert.equal(position.next.unit.id, expect.units[0].id, low + '-' + high);
    assert.equal(course(judged(low, high), general)?.band ?? null, low === 'B1' ? 'B2' : null, 'the general ladder is entered as before');
  }
});

test('a lesson on the track: Look gives its own guide and the mock test; the voice\'s brief tells all three parts and fits the engine', () => {
  const chosen = choose(stateFor(otherLog()));
  const begun = run('begin', { ...begin, mode: 'live' }, chosen);
  assert.equal(begun.reply.ok, true);
  const open = applyChanges(chosen, begun.changes);
  const look = run('look', { for: 'ling' }, open).reply;
  assert.equal(look.course_lesson.guide, ielts.lesson.guide);
  assert.ok(look.guide.includes(shipped.references[ielts.lesson.guide].trim()));
  assert.ok(!look.guide.includes('{{') && !look.guide.includes(shipped.references.talk.split('{{opening}}')[1].trim()), 'the grammar lesson\'s rules are not in a mock test');
  const { mock } = look.course_lesson.unit;
  const text = begun.reply.instruction;
  assert.ok(text.length <= PLACE_CHARS, String(text.length));
  for (const q of [mock.part1[0], mock.part2.topic, mock.part3[0]]) assert.ok(text.includes(q), q);
  assert.ok(text.includes('The shape of a lesson (a mock IELTS'), 'the voice has the mock test\'s rules');
  assert.ok(!text.includes('next_unit gives you'), 'no next unit to go on to');
});

test('a talk stays on the track its aim names, whatever is chosen after: Look, Analyse and the criteria card all follow the talk', () => {
  const chosen = choose(stateFor(otherLog()));
  const open = applyChanges(chosen, run('begin', begin, chosen).changes);
  assert.equal(run('track', { for: 'page', language: 'en', track: 'general' }, open).reply.refused[0].why, 'talk_open', 'no change while a talk is open');
  // The talk ends (its session is a record), the student goes back to the general track, and the review is still the mock test's.
  const unit = run('view', { for: 'page' }, chosen).reply.offer.unit;
  const lines = [{ who: 'teacher', text: 'Now Part 2.' }, { who: 'student', text: 'I would like to talk about a journey that went wrong, but it was fun.' }, { who: 'student', text: 'We had to walk for an hour because the bus broke down.' }];
  const session = make('session', { language: 'en', scene: 'work', started: '2026-11-27T09:00:00.000Z', minutes: 10, aim: { focus: [], minutes: 10, unit, track: 'ielts-g' }, lines }, { device: 'mac', now: '2026-11-27T09:30:00.000Z', id: 's-ielts' });
  const back = choose({ ...chosen, records: chosen.records.concat(session), lines: chosen.lines.concat([[session]]) }, 'general');
  const analysed = run('analyse', { for: 'ling', session: 's-ielts' }, back);
  assert.equal(analysed.reply.ok, true);
  assert.match(analysed.reply.instruction, /criteria: this lesson is judged on these criteria/);
  const reply = JSON.stringify({
    level: { low: 'B1', high: 'B2' }, strengths: ['You kept the story in order.'], weaknesses: [], words: [],
    criteria: [{ criterion: 'fluency', level: 'developing', text: 'We had to walk for an hour because the bus broke down.' }, { criterion: 'lexical', level: '6.5', text: 'We had to walk for an hour because the bus broke down.' }],
  });
  const done = run('finding', { for: 'ling', session: 's-ielts', reply, say: 'You told the story in order.' }, applyChanges(back, analysed.changes));
  assert.equal(done.reply.ok, true, JSON.stringify(done.reply));
  assert.deepEqual(done.reply.dropped.map(d => d.why), ['criterion_bad_shape']);
  const finding = done.changes.records.find(r => r.kind === 'finding');
  assert.deepEqual(finding.criteria.map(c => [c.criterion, c.level]), [['fluency', 'developing'], ['pronunciation', 'not_assessed']]);
  const shown = run('view', { for: 'page' }, applyChanges(applyChanges(back, analysed.changes), done.changes)).reply.last_finding;
  assert.equal(shown.criteria[0].text, 'We had to walk for an hour because the bus broke down.');
  assert.equal(shown.criteria[0].label, 'Fluency and coherence');
  const generalTalk = run('analyse', { for: 'ling', session: 'u1' }, stateFor(unitLog()));
  assert.doesNotMatch(generalTalk.reply.instruction, /criteria/, 'a general lesson is reviewed as it always was');
});

test('the real End keeps the aim\'s track in the session, and the review that follows is the mock test\'s', () => {
  const chosen = choose(stateFor(otherLog()));
  const begun = run('begin', begin, chosen);
  const start = Math.floor(Date.parse(NOW) / 1000);
  const row = (from, content, n) => ({ agent_id: 'ling', from_id: from, to_id: 'ling', content, timestamp: start + n, is_observation: false });
  const say = ['I would like to talk about a trip.', 'We went to the coast by bus and it was a long day.', 'In the end we were tired but happy.'];
  const rows = say.flatMap((text, i) => [row('ling', 'Please go on.', 10 + i * 60), row('user', text, 40 + i * 60)]);
  const open = applyChanges(chosen, begun.changes);
  const later = { ...env, now: new Date(Date.parse(NOW) + 6 * 60000).toISOString(), chats: { 'chat-main': { skill: 'lingyu', rows } } };
  const ended = call('end', { for: 'page', talk: begun.reply.talk.id }, open, later, shipped);
  assert.equal(ended.reply.ok, true, JSON.stringify(ended.reply));
  const session = ended.changes.records.find(r => r.kind === 'session');
  assert.equal(session.aim.track, 'ielts-g');
  assert.ok(!('then' in session.aim));
  const done = applyChanges(open, ended.changes);
  const analysed = call('analyse', { for: 'ling', session: session.id }, done, later, shipped);
  assert.match(analysed.reply.instruction, /criteria: this lesson is judged on these criteria/);
});

test('the guide is chosen again when the track changes, and the track choice is not one of the facts she is told', () => {
  const state = stateFor(otherLog());
  const generalOpen = applyChanges(state, run('begin', begin, state).changes);
  const first = run('look', { for: 'ling' }, generalOpen);
  assert.ok(first.reply.guide);
  const guided = applyChanges(generalOpen, first.changes);
  assert.equal(run('look', { for: 'ling' }, guided).reply.guide_kept, true, 'the same lesson keeps its guide');
  const chosen = choose(state);
  const mock = applyChanges(chosen, run('begin', begin, chosen).changes);
  const next = run('look', { for: 'ling' }, { ...mock, guided: guided.guided });
  assert.equal(next.reply.guide_kept, undefined, 'another track, another guide');
  assert.ok(next.reply.guide.includes(shipped.references[ielts.lesson.guide].trim()));
  assert.ok(!('course_track_en' in next.reply.facts) && !('course_track_en' in run('view', { for: 'page' }, chosen).reply.facts));
});

test('the guide of a track with a lesson of its own fits the room the budget leaves for the largest stage guide', () => {
  const references = shipped.references;
  for (const ladder of Object.values(shipped.ladders)) {
    if (!ladder.lesson?.guide) continue;
    for (const stage of ['lesson', 'proposed', 'planning']) {
      const guide = references.persona.trim() + '\n\n' + stageGuide(stage, shipped, { guide: ladder.lesson.guide });
      assert.ok(utf8Length(guide) + utf8Length(references.week) + 2_000 < GUIDE_ROOM_BYTES, `${ladder.track} ${stage}: ${utf8Length(guide)}`);
    }
  }
});
