// The lesson's aim and length (apply.mjs settleAim, closeTalk) and what the teacher's picture carries of the record.
// Begin takes what the student settled, else the offer (core `offer`); the open talk holds it; closeTalk is the one
// maker of the session record and copies it into `session.aim`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make } from '../core/index.mjs';
import { fixtureLog } from '../core/test/support.mjs';
import { makeWorld, playTalk, sessionFixtures } from './support.mjs';
import { readText } from './support.mjs';
import { stripComments } from '../core/test/support.mjs';

const NOW = '2026-11-27T10:00:00.000Z'; // a Friday
const planRecord = make('plan', { minutes_per_day: 20, days_per_week: 3, focus: ['third_person_s', 'short_answers'], week: [{ day: 5, items: [{ kind: 'talk', label: 'a talk', minutes: 15 }] }], why: 'steady' }, { device: 'mac', now: '2026-11-05T10:00:00.000Z', id: 'plan-1' });
const agreedRecord = make('agreed', { plan: 'plan-1' }, { device: 'mac', now: '2026-11-05T12:00:00.000Z', id: 'agreed-1' });

// A student with a plan in force: the lesson stage.
function lessonWorld(extra = []) {
  const world = makeWorld();
  world.records = fixtureLog().concat([planRecord, agreedRecord], extra);
  world.chats['chat-main'] = { skill: 'lingyu', rows: [] };
  return world;
}
const begin = (world, args = {}) => world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main', ...args }, { now: NOW });

test('Begin with no arguments: the offer stands: its weak points, the plan\'s day for the length; the talk holds it, the reply shows it', () => {
  const world = lessonWorld();
  const reply = begin(world);
  assert.equal(reply.ok, true);
  assert.deepEqual(reply.talk.aim, { focus: ['third_person_s', 'short_answers', 'past_tense_dropped'], minutes: 15 });
  assert.deepEqual(world.openTalk.aim, reply.talk.aim);
  assert.ok(!('note' in reply.talk.aim));
});

test('Begin with what the student settled: their focus, their minutes and their own subject; the rest is the offer', () => {
  const world = lessonWorld();
  const reply = begin(world, { focus: 'missing_article, wrong_preposition', minutes: '25', subject: ' my work: the weekly report ' });
  assert.deepEqual(reply.talk.aim, { focus: ['missing_article', 'wrong_preposition'], minutes: 25, note: 'my work: the weekly report' });
  const part = lessonWorld();
  assert.deepEqual(begin(part, { minutes: '12' }).talk.aim, { focus: ['third_person_s', 'short_answers', 'past_tense_dropped'], minutes: 12 });
  const only = lessonWorld();
  assert.deepEqual(begin(only, { subject: 'a job interview' }).talk.aim, { focus: ['third_person_s', 'short_answers', 'past_tense_dropped'], minutes: 15, note: 'a job interview' });
});

test('Begin: no lesson is longer than the grant\'s limit; minutes that are not whole minutes are as if not said', () => {
  assert.equal(begin(lessonWorld(), { minutes: '40', max_minutes: '20' }).talk.aim.minutes, 20);
  assert.equal(begin(lessonWorld(), { max_minutes: '10' }).talk.aim.minutes, 10, 'the offer is cut to the limit too');
  for (const bad of ['abc', '0', '-5', '2.5', '99999']) assert.equal(begin(lessonWorld(), { minutes: bad }).talk.aim.minutes, 15, bad);
  assert.equal(begin(lessonWorld(), { max_minutes: 'soon' }).talk.aim.minutes, 15, 'a limit that is not minutes is no limit');
});

test('Begin refuses a focus that is not a weak point of the language, one named twice, more than three, and a subject too long', () => {
  const why = args => { const r = begin(lessonWorld(), args); return r.ok ? null : r.refused[0].why + ':' + r.refused[0].path; };
  assert.equal(why({ focus: 'no_such_key' }), 'unknown_target:focus');
  assert.equal(why({ focus: 'zh/word_order' }), 'unknown_target:focus');
  assert.equal(why({ focus: 'word_order' }), 'unknown_target:focus', 'a weak point of the other language');
  assert.equal(why({ focus: 'third_person_s,third_person_s' }), 'unknown_target:focus');
  assert.equal(why({ focus: 'third_person_s,short_answers,past_tense_dropped,missing_article' }), 'too_long:focus');
  assert.equal(why({ subject: 'x'.repeat(161) }), 'too_long:subject');
  assert.equal(why({ subject: 'x'.repeat(160) }), null);
  const world = lessonWorld();
  begin(world, { focus: 'no_such_key' });
  assert.equal(world.openTalk, null, 'a refused Begin opens nothing');
});

test('a first meeting and the judging stage have no aim: what is given there is not read', () => {
  const first = makeWorld();
  first.chats['chat-main'] = { skill: 'lingyu', rows: [] };
  const reply = first.call('begin', { language: 'en', scene: 'first_meeting', talk_session: 'chat-main', focus: 'third_person_s', minutes: '15', subject: 'x' }, { now: NOW });
  assert.equal(reply.ok, true);
  assert.ok(!('aim' in reply.talk) && !('aim' in first.openTalk));
  const judging = makeWorld();
  judging.records = fixtureLog().filter(r => r.kind === 'session' && r.id === 'en-intro');
  judging.chats['chat-main'] = { skill: 'lingyu', rows: [] };
  const second = judging.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: NOW });
  assert.ok(second.ok && !('aim' in second.talk), 'one talk recorded and not yet judged');
});

test('the aim reaches session.aim through closeTalk, and a talk with no aim leaves the record as it was', () => {
  const world = lessonWorld();
  const fixture = sessionFixtures().find(f => f.id === 'en-standup');
  const played = playTalk(world, { ...fixture, started: NOW }, { chat: 'chat-main', scene: 'work' });
  assert.equal(played.end.ok, true, JSON.stringify(played.end));
  const session = world.records.find(r => r.id === played.session);
  assert.deepEqual(session.aim, { focus: ['third_person_s', 'short_answers', 'past_tense_dropped'], minutes: 15 });
  const first = makeWorld();
  const intro = playTalk(first, sessionFixtures().find(f => f.id === 'en-intro'));
  assert.equal(intro.end.ok, true);
  assert.ok(!('aim' in first.records.find(r => r.id === intro.session)));
});

test('the aim is the talk\'s from Begin: the student\'s own subject is kept in the record\'s note', () => {
  const world = lessonWorld();
  const fixture = sessionFixtures().find(f => f.id === 'en-standup');
  const begun = begin(world, { subject: 'my report' });
  assert.equal(begun.talk.aim.note, 'my report');
  const startSec = Math.floor(Date.parse(NOW) / 1000);
  const rows = fixture.lines.map((l, i) => ({ agent_id: 'ling', from_id: l.who === 'student' ? 'user' : 'ling', to_id: 'ling', content: l.text, timestamp: startSec + 1 + i * 20, is_observation: false }));
  world.chats['chat-main'] = { skill: 'lingyu', rows };
  const ended = world.call('end', { talk: world.talkId() }, { now: new Date(Date.parse(NOW) + 600000).toISOString() });
  assert.equal(ended.ok, true, JSON.stringify(ended));
  assert.equal(world.records.find(r => r.id === ended.session).aim.note, 'my report');
});

test('a live Begin and a Resume carry the aim: the teacher\'s picture holds it in open_talk, and the record in on_record', () => {
  const world = lessonWorld();
  const reply = begin(world, { mode: 'live', subject: 'my report' });
  assert.equal(reply.ok, true);
  assert.deepEqual(reply.voice_look.open_talk.aim, reply.talk.aim);
  assert.deepEqual(Object.keys(reply.voice_look.on_record).sort(), ['last_lesson', 'week'], 'the plan in force gives the week a count of planned days');
  const resumed = world.call('resume', { talk: reply.talk.id }, { now: NOW });
  assert.deepEqual(resumed.voice_look.open_talk.aim, reply.talk.aim, 'Resume keeps the aim');
  const first = makeWorld();
  first.chats['chat-main'] = { skill: 'lingyu', rows: [] };
  const intro = first.call('begin', { language: 'en', scene: 'first_meeting', talk_session: 'chat-main', mode: 'live' }, { now: NOW });
  assert.ok(!('on_record' in intro.voice_look) && !('aim' in intro.voice_look.open_talk), 'a first meeting has no record to hold anyone to');
});

test('Look (the text model) carries the aim of the open talk and the same record; View carries the offer, cut to a limit', () => {
  const world = lessonWorld();
  begin(world);
  const look = world.call('look', {}, { who: 'ling' });
  assert.deepEqual(look.open_talk.aim, world.openTalk.aim);
  assert.equal(look.on_record.last_lesson.date, '2026-11-16');
  const idle = lessonWorld();
  const view = idle.call('view', {}, { now: NOW });
  assert.deepEqual(view.offer.focus.map(f => f.key), ['word_order', 'le_misuse', 'measure_word'], 'the language of the latest talk (Chinese); the plan\'s English keys are not offered');
  assert.equal(view.offer.language, 'zh');
  assert.equal(view.offer.minutes, 15);
  assert.equal(idle.call('view', { max_minutes: '5' }, { now: NOW }).offer.minutes, 5);
  assert.equal(idle.call('view', { max_minutes: 'x' }, { now: NOW }).offer.minutes, 15);
  assert.equal(makeWorld().call('view', {}).offer, null, 'a first meeting has no offer');
});

test('LOCK: one place decides the aim: settleAim; one place copies it into a record: closeTalk', () => {
  const source = stripComments(readText('../scripts/apply.mjs'));
  assert.equal((source.match(/\bsettleAim\(/g) || []).length, 2, 'declared once, called once (Begin)');
  const close = source.slice(source.indexOf('export function closeTalk('), source.indexOf('// These codes end the talk for good'));
  assert.ok(/aim: openTalk\.aim/.test(close), 'closeTalk copies it into the session record\'s fields');
  assert.equal((source.match(/make\('session'/g) || []).length, 1, 'one maker of a session record');
  assert.equal((source.match(/NO_AIM_STAGES/g) || []).length, 2, 'the stages with no aim are one closed set, asked through hasAim');
});
