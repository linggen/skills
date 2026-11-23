// A live (spoken) talk through the door's verbs: Begin with mode live, the page's Heard for each finished line, End
// from those lines (apply.mjs linesOfTalk). The lesson cases (apply-cases.json, scenario live-en-intro) run the whole
// lesson in node, JavaScriptCore and the phone bundle; these are the edges.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closeTalk, linesOfTalk, usageDisplay, IDLE_MINUTES, MIN_STUDENT_LINES } from '../scripts/apply.mjs';
import { makeWorld, sessionFixtures, talkRows } from './support.mjs';

const T0 = '2026-11-02T19:30:00.000Z';
const S0 = Date.parse(T0) / 1000;
const after = seconds => new Date(Date.parse(T0) + seconds * 1000).toISOString();

function liveWorld() {
  const world = makeWorld();
  world.chats['chat-main'] = { skill: 'lingyu', rows: [] };
  const begin = world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main', mode: 'live' }, { now: T0 });
  assert.equal(begin.ok, true);
  world.say = (who, text, src, at) => world.call('heard', { talk: begin.talk.id, who, text, ...(src ? { src } : {}) }, { now: after(at) });
  return { world, talk: begin.talk.id };
}

test('Begin live: the open talk holds no chat position\'s lines, and its chat is never read for them', () => {
  const { world } = liveWorld();
  assert.equal(world.openTalk.mode, 'live');
  assert.deepEqual(world.openTalk.heard, []);
  world.chats['chat-main'].rows = [{ from_id: 'user', content: 'a typed line in the same chat', timestamp: 1_800_000_000 }];
  assert.equal(world.say('student', 'I go to work.', 'device', 10).ok, true);
  assert.deepEqual(linesOfTalk(world.openTalk, world.chats['chat-main'].rows).lines.map(l => l.text), ['I go to work.'], 'a live talk\'s lines are Heard\'s only');
});

test('Heard: each line keeps its speaker, its source (a student line only) and when it arrived', () => {
  const { world } = liveWorld();
  world.say('ling', 'Hi Alex.', null, 1);
  world.say('student', 'Hello.', 'vendor', 3);
  world.say('student', 'I am fine.', 'device', 5);
  world.say('student', 'I typed this.', 'typed', 7);
  assert.deepEqual(world.openTalk.heard, [
    { who: 'teacher', text: 'Hi Alex.', at: S0 + 1 },
    { who: 'student', text: 'Hello.', at: S0 + 3, src: 'vendor' },
    { who: 'student', text: 'I am fine.', at: S0 + 5, src: 'device' },
    { who: 'student', text: 'I typed this.', at: S0 + 7, src: 'typed' },
  ]);
  assert.deepEqual(world.records, [], 'Heard writes no record');
});

test('End of a live talk: the record holds the lines that arrived, a typed line carries no mark, the minutes from their times', () => {
  const { world, talk } = liveWorld();
  world.say('ling', 'Tell me about your day.', null, 0);
  world.say('student', 'Yesterday I explain the plan.', 'vendor', 30);
  world.say('student', 'My manager ask many questions.', 'device', 90);
  world.say('ling', 'And then?', null, 120);
  world.say('student', 'Then we eat lunch.', 'typed', 180);
  const end = world.call('end', { talk }, { now: after(200) });
  assert.equal(end.ok, true);
  const record = world.records.find(r => r.kind === 'session');
  assert.deepEqual(record.lines, [
    { who: 'teacher', text: 'Tell me about your day.' },
    { who: 'student', text: 'Yesterday I explain the plan.', src: 'vendor' },
    { who: 'student', text: 'My manager ask many questions.', src: 'device' },
    { who: 'teacher', text: 'And then?' },
    { who: 'student', text: 'Then we eat lunch.' },
  ]);
  assert.equal(record.minutes, 3);
  assert.equal(world.openTalk, null);
});

// What a live talk used rides End as JSON text and is kept in the session record as the page said it. Nothing reads it:
// the record's lines, minutes and the review are the same with or without it.
test('usage display takes only a valid session usage', () => {
  assert.deepEqual(usageDisplay({ usage: { replies: 2, prompt: 10, response: 4 } }), { replies: 2, input: 10, output: 4 });
  assert.equal(usageDisplay({}), null);
  assert.equal(usageDisplay({ usage: { replies: -1 } }), null);
});

const USED = { replies: 78, prompt: 216000, response: 4460, total: 220460, prompt_text: 150000, prompt_audio: 66000, response_text: 1200, response_audio: 3260, model: 'voice-model-x' };
function talkWithLines() {
  const made = liveWorld();
  for (let i = 0; i < MIN_STUDENT_LINES; i++) made.world.say('student', 'Line number ' + (i + 1) + '.', 'device', 10 * i);
  return made;
}

test('End of a live talk with usage: the session record holds it, as said, beside the same lines and minutes', () => {
  const { world, talk } = talkWithLines();
  const end = world.call('end', { talk, usage: JSON.stringify(USED) }, { now: after(60) });
  assert.equal(end.ok, true);
  const record = world.records.find(r => r.kind === 'session');
  assert.deepEqual(record.usage, USED);
  assert.equal(world.openTalk, null);
  const plain = talkWithLines();
  plain.world.call('end', { talk: plain.talk }, { now: after(60) });
  const bare = plain.world.records.find(r => r.kind === 'session');
  assert.ok(!('usage' in bare), 'a talk ended without usage has no usage field');
  assert.deepEqual({ ...record, usage: undefined, id: 0, at: 0 }, { ...bare, usage: undefined, id: 0, at: 0 }, 'nothing else about the record depends on it');
});

test('End of a live talk: a usage that is not the declared shape is refused with a code, and the talk stays open to be ended again', () => {
  const { world, talk } = talkWithLines();
  for (const bad of ['{not json', '12', '[]', 'null', JSON.stringify({ prompt: 5 }), JSON.stringify({ replies: 1, prompt: -1 }), JSON.stringify({ replies: 1, prompt: 1.5 }), JSON.stringify({ replies: 1, cost_usd: 2 }), JSON.stringify({ replies: 1, model: '' })]) {
    const end = world.call('end', { talk, usage: bad }, { now: after(60) });
    assert.deepEqual(end, { ok: false, refused: [{ path: 'usage', why: 'bad_usage' }] }, bad);
  }
  assert.deepEqual(world.records, [], 'nothing was written');
  assert.equal(world.openTalk.id, talk, 'the talk is still open');
  assert.equal(world.call('end', { talk, usage: JSON.stringify({ replies: 3 }) }, { now: after(60) }).ok, true, 'ended again with a good one');
  assert.deepEqual(world.records[0].usage, { replies: 3 });
});

test('End of a TYPED talk: usage is refused (it has no voice service), and an End without it records no usage', () => {
  const world = makeWorld();
  const f = sessionFixtures()[0];
  world.chats['chat-t'] = { skill: 'lingyu', rows: [] };
  const begin = world.call('begin', { language: f.language, scene: 'work', talk_session: 'chat-t' }, { now: f.started });
  assert.equal(begin.ok, true);
  world.chats['chat-t'].rows = talkRows(f, Math.floor(Date.parse(f.started) / 1000));
  const endAt = new Date(Date.parse(f.started) + f.minutes * 60000).toISOString();
  assert.deepEqual(world.call('end', { talk: begin.talk.id, usage: JSON.stringify(USED) }, { now: endAt }), { ok: false, refused: [{ path: 'usage', why: 'talk_typed' }] });
  assert.equal(world.openTalk.id, begin.talk.id, 'refused: the talk is still open');
  assert.equal(world.call('end', { talk: begin.talk.id }, { now: endAt }).ok, true);
  assert.ok(!('usage' in world.records.find(r => r.kind === 'session')), 'a typed lesson\'s record has none');
});

test('closeTalk keeps the usage it is given in the fields, and none otherwise', () => {
  const open = { id: 's', language: 'en', scene: 'work', started: T0, mode: 'live', heard: [1, 2, 3].map(i => ({ who: 'student', text: 'Line ' + i + '.', at: S0 + i, src: 'device' })) };
  assert.deepEqual(closeTalk(open, null, T0, false, USED).fields.usage, USED);
  assert.ok(!('usage' in closeTalk(open, null, T0, false).fields));
});

test('End of a live talk the page left mid-lesson: it ends cleanly with the lines that arrived', () => {
  const { world, talk } = liveWorld();
  for (let i = 0; i < MIN_STUDENT_LINES; i++) world.say('student', 'Line number ' + (i + 1) + '.', 'device', 10 * i);
  // the page died: nothing more came; the student opens the page again an hour later and it ends the quiet talk
  const end = world.call('end', { talk, abandoned: 'true' }, { now: after(3600) });
  assert.equal(end.ok, true);
  assert.equal(end.student_lines, MIN_STUDENT_LINES);
  assert.equal(world.records[0].lines.length, MIN_STUDENT_LINES);
});

test('End of a live talk: abandoned is believed only when it went quiet; too few lines record nothing and clear it', () => {
  const { world, talk } = liveWorld();
  world.say('student', 'Hello.', 'device', 0);
  assert.equal(world.call('end', { talk, abandoned: 'true' }, { now: after(60) }).refused[0].why, 'talk_live');
  assert.equal(world.call('end', { talk }, { now: after(60) }).refused[0].why, 'too_short');
  assert.equal(world.openTalk, null);
  assert.deepEqual(world.records, []);
});

test('Begin over an idle live talk closes it first, from its heard lines', () => {
  const { world } = liveWorld();
  for (let i = 0; i < MIN_STUDENT_LINES; i++) world.say('student', 'Sentence ' + i + '.', 'vendor', i);
  const next = world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: after(IDLE_MINUTES * 60 + 10) });
  assert.equal(next.ok, true);
  assert.equal(world.records.length, 1);
  assert.ok(world.records[0].lines.every(l => l.src === 'vendor'));
  assert.equal(world.openTalk.mode, undefined, 'the new talk is typed');
});

test('closeTalk of a typed talk reads the chat as before (no mode is a typed talk)', () => {
  const rows = [1, 2, 3].map(i => ({ from_id: 'user', content: 'line ' + i, timestamp: 1000 + i }));
  const typed = closeTalk({ id: 's', language: 'en', scene: 'work', started: T0, chat_session: 'c', anchor: null }, rows, T0, false);
  assert.deepEqual(typed.fields.lines, rows.map(r => ({ who: 'student', text: r.content })));
  assert.equal(closeTalk({ id: 's', language: 'en', scene: 'work', started: T0, chat_session: 'c', anchor: null }, null, T0, false).code, 'transcript_gone');
});

test('Heard refuses a line that is only spaces, and keeps nothing of it', () => {
  const { world } = liveWorld();
  const reply = world.say('student', '   ', 'device', 2);
  assert.equal(reply.ok, false);
  assert.deepEqual(reply.refused.map(r => r.why), ['missing']);
  assert.deepEqual(world.openTalk.heard, []);
});

// Resume: the line dropped and the voice service gave no handle. The door answers the teacher's picture as it stands
// and the open talk's lines so far, for lesson.mjs to make the instruction from (the real door: live-door.test.mjs).
test('Resume: the picture and the talk\'s lines so far, in spoken order; nothing written; refused for a talk not open, a typed talk, and the teacher', () => {
  const { world, talk } = liveWorld();
  world.say('ling', 'Hi Alex. How was your weekend?', null, 1);
  world.say('student', 'I go to the lake.', 'vendor', 5);
  world.say('ling', 'The lake! Who did you go with?', null, 8);
  const before = JSON.stringify(world.openTalk);
  const reply = world.call('resume', { talk }, { now: after(20) });
  assert.equal(reply.ok, true);
  assert.equal(reply.talk.id, talk);
  assert.equal(reply.talk.mode, 'live');
  assert.equal(reply.voice_look.ok, true);
  assert.deepEqual(reply.voice_sofar, [
    { who: 'teacher', text: 'Hi Alex. How was your weekend?' },
    { who: 'student', text: 'I go to the lake.' },
    { who: 'teacher', text: 'The lake! Who did you go with?' },
  ]);
  assert.equal(JSON.stringify(world.openTalk), before, 'Resume changes nothing');
  assert.deepEqual(world.records, []);
  assert.equal(world.call('resume', { talk: 's-nowhere' }, { now: after(21) }).refused[0].why, 'no_open_talk');
  assert.equal(world.call('resume', { talk }, { now: after(21), who: 'ling' }).refused[0].why, 'page_only');
  world.call('end', { talk }, { now: after(30) });
  assert.equal(world.call('resume', { talk }, { now: after(31) }).refused[0].why, 'no_open_talk');
});
