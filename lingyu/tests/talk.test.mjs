// A talk is its own: it has an id from Begin, is found in its chat by what identifies its rows, and is
// never lost nor mixed with another one. Through apply.mjs (a world in memory) and through the door.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { MIN_STUDENT_LINES } from '../scripts/apply.mjs';
import { makeWorld, talkRows, jsonl, sessionFixtures } from './support.mjs';
import { makeHome, OLD_ROWS } from './door-support.mjs';

const fixtures = sessionFixtures();
const byId = id => fixtures.find(f => f.id === id);
const row = (from, content, at, more) => ({ agent_id: 'ling', from_id: from, to_id: 'ling', content, timestamp: at, is_observation: false, ...more });
const secondOf = f => Math.floor(Date.parse(f.started) / 1000);
const endTime = f => new Date(Date.parse(f.started) + f.minutes * 60000).toISOString();
const studentLines = record => record.lines.filter(l => l.who === 'student').length;

// ---- End names the talk ----------------------------------------------------------------------------
test('End: a late End for a talk that has already ended cannot close the talk that began after it', () => {
  const world = makeWorld();
  const first = byId('en-intro');
  const second = byId('zh-intro');
  world.setChat('chat-main', jsonl([row('user', 'old', 1), row('ling', 'older', 2)]));
  const one = world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: first.started });
  world.chats['chat-main'].rows.push(...talkRows(first, secondOf(first) + 1));
  assert.equal(world.call('end', { talk: one.talk.id }, { now: endTime(first) }).ok, true);
  const two = world.call('begin', { language: 'zh', scene: 'work', talk_session: 'chat-main' }, { now: second.started });
  assert.notEqual(two.talk.id, one.talk.id, 'the same chat, another talk: another id');
  world.chats['chat-main'].rows.push(...talkRows(second, secondOf(second) + 1));
  const records = JSON.stringify(world.records);
  const open = JSON.stringify(world.openTalk);
  // tab A's delayed End, naming the first talk (it ended already), arrives while the second is open
  const late = world.call('end', { talk: one.talk.id }, { now: endTime(second) });
  assert.deepEqual(late, { ok: false, refused: [{ path: 'talk', why: 'no_open_talk' }] });
  assert.equal(JSON.stringify(world.records), records, 'nothing recorded');
  assert.equal(JSON.stringify(world.openTalk), open, 'the second talk is still open');
  assert.equal(world.call('end', { talk: two.talk.id }, { now: endTime(second) }).ok, true, 'its own End still closes it');
});

// ---- the id carries the start time -----------------------------------------------------------------
test('a chat cleared and used again from its first row makes a new talk with a new id, and its End records it', () => {
  const world = makeWorld();
  const first = byId('en-intro');
  const second = byId('en-standup');
  world.setChat('chat-main', '');
  const one = world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: first.started });
  world.chats['chat-main'].rows = talkRows(first, secondOf(first) + 1);
  assert.equal(world.call('end', { talk: one.talk.id }, { now: endTime(first) }).ok, true);
  world.chats['chat-main'].rows = []; // the student clears the chat; the next talk begins at row 0 again
  const two = world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: second.started });
  world.chats['chat-main'].rows = talkRows(second, secondOf(second) + 1);
  const end = world.call('end', { talk: two.talk.id }, { now: endTime(second) });
  assert.equal(end.ok, true);
  assert.equal(end.already, undefined, 'the new lesson is not taken for the old one');
  assert.notEqual(two.talk.id, one.talk.id);
  assert.equal(world.records.filter(r => r.kind === 'session').length, 2);
});

// ---- a talk is found by what identifies its rows ---------------------------------------------------
function openedTalk(before = [row('user', 'a line from before', 100), row('ling', 'an answer from before', 101)]) {
  const world = makeWorld();
  const f = byId('en-intro');
  world.setChat('chat-main', jsonl(before));
  const begin = world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: f.started });
  return { world, f, id: begin.talk.id, start: secondOf(f) + 1 };
}

test('End: a Clear that leaves two student lines keeps them, as a partial talk', () => {
  const { world, f, id, start } = openedTalk();
  world.chats['chat-main'].rows = [row('user', 'I live in Chengdu.', start), row('ling', 'Nice.', start + 5), row('user', 'I work at a bank.', start + 10)];
  const end = world.call('end', { talk: id }, { now: endTime(f) });
  assert.equal(end.ok, true, JSON.stringify(end));
  assert.equal(end.partial, true);
  const record = world.records.find(r => r.kind === 'session');
  assert.equal(record.partial, true);
  assert.equal(studentLines(record), 2, 'fewer than the whole-talk minimum, and kept');
  assert.ok(studentLines(record) < MIN_STUDENT_LINES);
  assert.equal(world.openTalk, null);
});

test('End: a partial talk with no student line is nothing to keep; a whole talk of two student lines is still too short', () => {
  const { world, f, id, start } = openedTalk();
  world.chats['chat-main'].rows = [row('ling', 'Hello?', start)];
  assert.equal(world.call('end', { talk: id }, { now: endTime(f) }).refused[0].why, 'too_short');
  const whole = openedTalk();
  whole.world.chats['chat-main'].rows.push(row('user', 'one', whole.start), row('user', 'two', whole.start + 1));
  assert.equal(whole.world.call('end', { talk: whole.id }, { now: endTime(whole.f) }).refused[0].why, 'too_short');
});

test('End: a row put at the anchor\'s place after a Clear, with the same second, does not hide the talk\'s lines', () => {
  const { world, f, id, start } = openedTalk([row('user', 'a line from before', 100), row('ling', 'an answer from before', 101)]);
  // cleared; the first new rows land where the old ones were, at the same seconds
  world.chats['chat-main'].rows = [row('user', 'I like tea.', 100), row('ling', 'Me too.', 101), row('user', 'I drink it every day.', start), row('user', 'In the evening.', start + 3), row('user', 'With my family.', start + 6)];
  const end = world.call('end', { talk: id }, { now: endTime(f) });
  assert.equal(end.ok, true);
  const record = world.records.find(r => r.kind === 'session');
  assert.deepEqual(record.lines.map(l => l.text), ['I drink it every day.', 'In the evening.', 'With my family.']);
  assert.equal(record.partial, true, 'the talk could not be placed by its start, and the record says so');
});

test('End: rows with no time at all are not skipped as if the talk were whole', () => {
  const noTime = (from, content) => ({ agent_id: 'ling', from_id: from, to_id: 'ling', content, is_observation: false });
  const { world, f, id } = openedTalk([noTime('user', 'before'), noTime('ling', 'earlier')]);
  world.chats['chat-main'].rows = [noTime('user', 'new first'), noTime('ling', 'new second'), noTime('user', 'a'), noTime('user', 'b'), noTime('user', 'c')];
  const end = world.call('end', { talk: id }, { now: endTime(f) });
  assert.equal(end.ok, true);
  assert.equal(end.partial, true, 'not reported as a complete transcript');
});

test('End: a talk begun before this version (a row number, a second) still ends, as a partial talk', () => {
  const { world, f, start } = openedTalk();
  world.openTalk = { id: 's-mac-test01-chatmain-2', language: 'en', scene: 'work', started: f.started, chat_session: 'chat-main', row: 2, anchor: 101 };
  world.chats['chat-main'].rows = [row('user', 'a line from before', 100), row('ling', 'an answer from before', 101), row('user', 'one', start), row('user', 'two', start + 1)];
  const end = world.call('end', { talk: 's-mac-test01-chatmain-2' }, { now: endTime(f) });
  assert.equal(end.ok, true);
  assert.equal(end.partial, true);
  assert.equal(studentLines(world.records[0]), 2);
});

// ---- a chat bound to another save ----------------------------------------------------------------
test('Begin refuses a chat that is bound to another save, and one whose binding cannot be read', () => {
  const world = makeWorld();
  world.save = 'a';
  const call = chat => { world.chats['chat-x'] = { skill: 'lingyu', rows: [], ...chat }; return world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-x' }); };
  assert.deepEqual(call({ save: 'b' }).refused, [{ path: 'talk_session', why: 'chat_other_save' }]);
  assert.deepEqual(call({ save: '' }).refused, [{ path: 'talk_session', why: 'chat_other_save' }], 'a chat bound to none, for a call bound to a save');
  assert.deepEqual(call({ save: null }).refused, [{ path: 'talk_session', why: 'chat_other_save' }]);
  assert.equal(world.openTalk, null);
  assert.equal(call({ save: 'a' }).ok, true);
  const plain = makeWorld(); // the student's own save: a call bound to none takes a chat bound to none, and no other
  plain.chats['chat-x'] = { skill: 'lingyu', rows: [], save: 'a' };
  assert.equal(plain.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-x' }).refused[0].why, 'chat_other_save');
  plain.chats['chat-x'] = { skill: 'lingyu', rows: [], save: '' };
  assert.equal(plain.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-x' }).ok, true);
});

// ---- through the door ----------------------------------------------------------------------------------
test('door: a call bound to scratch save A cannot take the lines of a chat bound to save B', () => {
  const home = makeHome();
  try {
    const f = byId('en-intro');
    home.chat('chat-b', { rows: OLD_ROWS, save: 'b' });
    home.chat('chat-a', { rows: OLD_ROWS, save: 'a' });
    home.chat('chat-own', { rows: OLD_ROWS });
    home.chat('chat-num', { rows: OLD_ROWS, save: '123' });
    const wrong = home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-b', save: 'a' }, { now: f.started });
    assert.deepEqual(wrong.reply, { ok: false, refused: [{ path: 'talk_session', why: 'chat_other_save' }] });
    assert.equal(home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-own', save: 'a' }, { now: f.started }).reply.refused[0].why, 'chat_other_save');
    assert.equal(home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-b' }, { now: f.started }).reply.refused[0].why, 'chat_other_save', 'a call bound to none');
    assert.equal(home.exists(home.data('saves', 'a', 'open-talk.json')), false);
    assert.equal(home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-a', save: 'a' }, { now: f.started }).reply.ok, true);
    assert.equal(home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-num', save: '123' }, { now: f.started }).reply.ok, true);
    assert.equal(home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-own' }, { now: f.started }).reply.ok, true);
  } finally { home.remove(); }
});

test('door: End names the talk by its id, and a late End for another talk changes nothing', () => {
  const home = makeHome();
  try {
    const f = byId('en-intro');
    home.chat('chat-main', { rows: OLD_ROWS });
    const one = home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: f.started }).reply.talk.id;
    home.speak('chat-main', f, secondOf(f) + 1);
    assert.equal(home.run('end', { talk: one }, { now: endTime(f) }).reply.ok, true);
    const g = byId('en-standup');
    const two = home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: g.started }).reply.talk.id;
    home.speak('chat-main', g, secondOf(g) + 1);
    const before = home.read(home.data('log.jsonl'));
    assert.deepEqual(home.run('end', { talk: one }, { now: endTime(g) }).reply.refused, [{ path: 'talk', why: 'no_open_talk' }]);
    assert.equal(home.read(home.data('log.jsonl')), before);
    assert.equal(home.talkId(), two);
    assert.equal(home.run('end', { talk: two }, { now: endTime(g) }).reply.ok, true);
    assert.equal(home.log().filter(r => r.kind === 'session').length, 2);
  } finally { home.remove(); }
});

test('door: an End that lands on a half-rewritten messages file waits for the whole file', () => {
  const home = makeHome();
  try {
    const f = byId('en-intro');
    home.chat('chat-main', { rows: OLD_ROWS });
    home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: f.started });
    home.speak('chat-main', f, secondOf(f) + 1);
    const file = join(home.chatDir('chat-main'), 'messages.jsonl');
    const whole = readFileSync(file, 'utf8');
    // the engine is rewriting the file: what a reader sees now is a prefix that ends cleanly at a newline,
    // two student lines, with the row the talk began after already gone
    const lines = whole.split('\n').filter(Boolean);
    const prefix = lines.filter(l => JSON.parse(l).from_id === 'user' && !l.includes('[HIDDEN]')).slice(1, 3).join('\n') + '\n';
    writeFileSync(file, prefix);
    const later = spawn(process.execPath, ['-e', `setTimeout(() => require('fs').writeFileSync(process.argv[1], process.argv[2]), 220)`, file, whole], { stdio: 'ignore' });
    const end = home.run('end', { talk: home.talkId() }, { now: endTime(f) }).reply;
    later.kill();
    assert.equal(end.ok, true, JSON.stringify(end));
    assert.equal(end.partial, undefined, 'the whole file was waited for');
    assert.deepEqual(home.log().find(r => r.kind === 'session').lines, f.lines);
  } finally { home.remove(); }
});
