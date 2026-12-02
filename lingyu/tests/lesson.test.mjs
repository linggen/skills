// lesson.mjs: the one copy of the lesson a device runs. In-process, no file but the shipped texts, no clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { call, stageGuide, applyChanges, openState, parseLog, chatRequests, checkEntry, answered, tailsFrom, validate, parseRefusals } from '../scripts/lesson.mjs';
import { readShipped } from '../scripts/store.mjs';
import { parseRows } from '../scripts/transcript.mjs';
import { make } from '../core/index.mjs';
import { sessionFixtures, talkRows, jsonl } from './support.mjs';

const shipped = readShipped();
const T = '2026-11-02T19:30:00.000Z';

// A device in memory: the state, a counter for tails, the chats it holds.
function device({ chats = {}, sessionId = '' } = {}) {
  const me = {
    state: openState({}),
    chats,
    sessionId,
    run(verb, flags, { who = 'page', now = T } = {}) {
      const env = { now, device: 'phone-aaaaaa', utcOffsetMinutes: 0, language: 'en', sessionId: me.sessionId, tail: tailsFrom('ab'), chats: me.chats };
      const out = call(verb, { for: who, ...flags }, me.state, env, shipped);
      me.state = applyChanges(me.state, out.changes);
      return out.reply;
    },
  };
  return me;
}

test('parseLog: a torn line is dropped whole, a verb\'s records stay one line', () => {
  const a = { id: 'a' };
  const b = { id: 'b' };
  const text = JSON.stringify(a) + '\n\n' + JSON.stringify([a, b]) + '\n{"id":"torn';
  assert.deepEqual(parseLog(text), [[a], [a, b]]);
  assert.deepEqual(parseLog(''), []);
  assert.deepEqual(parseLog(undefined), []);
  const state = openState({ log: text });
  assert.equal(state.records.length, 3);
  assert.equal(state.lines.length, 2);
});

test('applyChanges: new records are one new line, other parts change only when named, the old state is kept', () => {
  const r1 = make('fact', { key: 'job', value: 'x' }, { device: 'd', now: T, id: 'f1' });
  const r2 = make('fact', { key: 'goal', value: 'y' }, { device: 'd', now: T, id: 'f2' });
  const before = openState({ openTalk: { id: 't' }, tries: { s: 2 }, guided: { c: 1 } });
  const snapshot = JSON.stringify(before);
  const after = applyChanges(before, { records: [r1, r2], tries: {} });
  assert.equal(JSON.stringify(before), snapshot, 'the old state is not touched');
  assert.deepEqual(after.records, [r1, r2]);
  assert.deepEqual(after.lines, [[r1, r2]]);
  assert.deepEqual(after.tries, {});
  assert.deepEqual(after.openTalk, { id: 't' });
  assert.deepEqual(after.guided, { c: 1 });
  assert.equal(applyChanges(after, { records: [], openTalk: null }).openTalk, null);
  assert.deepEqual(applyChanges(after, { records: [] }).lines, after.lines, 'no records, no new line');
});

test('call: a verb with the same state and environment gives the same answer, and does not touch the state', () => {
  const state = openState({});
  const snapshot = JSON.stringify(state);
  const env = () => ({ now: T, device: 'phone-aaaaaa', utcOffsetMinutes: 0, language: 'en', sessionId: '', tail: tailsFrom('cd'), chats: {} });
  const one = call('fact', { for: 'ling', key: 'job', value: 'developer' }, state, env(), shipped);
  const two = call('fact', { for: 'ling', key: 'job', value: 'developer' }, state, env(), shipped);
  assert.deepEqual(one, two);
  assert.equal(JSON.stringify(state), snapshot);
  assert.match(one.changes.records[0].id, /^fact-phone-aaaaaa-[0-9a-z]+-cd0$/);
});

test('call: Look carries the stage guide once, then says it is kept; the week guide rides with week', () => {
  const me = device({ chats: { c1: { skill: 'lingyu', save: '', rows: [] } }, sessionId: 'c1' });
  const first = me.run('look', {}, { who: 'ling' });
  assert.equal(first.guide, shipped.references.persona.trim() + '\n\n' + shipped.references['stage-first_meeting'], 'the persona, then the stage guide');
  assert.ok(!('guide_due' in first) && !('guide_kept' in first));
  const second = me.run('look', {}, { who: 'ling' });
  assert.equal(second.guide_kept, true);
  assert.ok(!('guide' in second));
  const week = me.run('look', { week: 'true' }, { who: 'ling' });
  assert.equal(week.week_guide, shipped.references.week);
});

test('stageGuide: the talk rules are put where a stage file says so, and a stage without the mark is its file as written', () => {
  const lesson = stageGuide('lesson', shipped);
  assert.ok(!lesson.includes('{{talk}}') && lesson.includes(shipped.references['talk-practice'].trim()));
  assert.equal(stageGuide('judging', shipped), shipped.references['stage-judging']);
  assert.equal(stageGuide('first_meeting', shipped), shipped.references['stage-first_meeting']);
});

test('call: a refusal to the teacher carries `next`; to the page it does not; a busy answer is dressed the same way', () => {
  const me = device();
  const ling = me.run('fact', { key: 'nonsense', value: 'x' }, { who: 'ling' });
  assert.deepEqual(ling.refused, [{ path: 'key', why: 'unknown_fact_key' }]);
  assert.equal(ling.next[0].why, 'unknown_fact_key');
  assert.equal(ling.next[0].do, parseRefusals(shipped.references.refusals).unknown_fact_key);
  const page = me.run('object', { finding: 'nope', what: 'level' });
  assert.equal(page.ok, false);
  assert.ok(!('next' in page));
  const busy = { ok: false, refused: [{ path: '', why: 'busy' }] };
  assert.equal(answered({ for: 'ling' }, busy, shipped).next[0].why, 'busy');
  assert.ok(!('next' in answered({ for: 'page' }, { ok: false, refused: [{ path: '', why: 'busy' }] }, shipped)));
});

test('checkEntry: the caller and the scratch save are closed sets', () => {
  assert.equal(checkEntry({ for: 'ling' }), null);
  assert.equal(checkEntry({ for: 'page', save: 'e2e-1' }), null);
  assert.deepEqual(checkEntry({ for: 'x' }).refused, [{ path: 'for', why: 'bad_for' }]);
  assert.deepEqual(checkEntry({ for: 'ling', save: '../x' }).refused, [{ path: 'save', why: 'bad_save' }]);
  assert.deepEqual(call('look', { for: 'x' }, openState({}), {}, shipped).reply.refused, [{ path: 'for', why: 'bad_for' }]);
});

test('chatRequests: which chats a verb needs, and the check End waits on', () => {
  const talk = { id: 't', chat_session: 'chat-a', anchor: null };
  const open = openState({ openTalk: talk });
  assert.deepEqual(chatRequests('end', {}, open, '').map(r => r.id), ['chat-a']);
  assert.equal(typeof chatRequests('end', {}, open, '')[0].settled, 'function');
  assert.equal(chatRequests('view', {}, open, '')[0].settled, null);
  assert.deepEqual(chatRequests('look', {}, open, 'chat-b').map(r => r.id).sort(), ['chat-a', 'chat-b']);
  assert.deepEqual(chatRequests('look', {}, open, '../etc'), [{ id: 'chat-a', settled: null }]);
  assert.deepEqual(chatRequests('fact', {}, open, 'chat-b'), []);
});

test('tailsFrom: a call without its own salt is refused, not given the same ids as the next', () => {
  for (const salt of [undefined, '', null, 5]) assert.throws(() => tailsFrom(salt), /salt/);
});

test('tailsFrom: one word, a count after it, never the same twice', () => {
  const tail = tailsFrom('9f');
  assert.deepEqual([tail(), tail(), tail()], ['9f0', '9f1', '9f2']);
});

test('validate: the core\'s judge, record by record', () => {
  const good = make('fact', { key: 'job', value: 'x' }, { device: 'd', now: T, id: 'f1' });
  assert.deepEqual(validate([good]), []);
  assert.deepEqual(validate([good, { id: 'x', kind: 'nope', at: T, device: 'd' }, 5]), [{ index: 1, id: 'x', why: 'unknown_kind' }, { index: 2, id: null, why: 'not_an_object' }]);
});

test('a first meeting runs through lesson.mjs alone: Begin, the chat\'s rows, End, a session record', () => {
  const f = sessionFixtures().find(x => x.id === 'en-intro');
  const me = device({ chats: { phone: { skill: 'lingyu', save: '', rows: parseRows(jsonl([])) } } });
  const begin = me.run('begin', { language: 'en', scene: 'first_meeting', talk_session: 'phone' }, { now: f.started });
  assert.equal(begin.ok, true);
  const start = Math.floor(Date.parse(f.started) / 1000) + 1;
  me.chats = { phone: { skill: 'lingyu', save: '', rows: parseRows(jsonl(talkRows(f, start))) } };
  const end = me.run('end', { talk: begin.talk.id }, { now: new Date(Date.parse(f.started) + f.minutes * 60000).toISOString() });
  assert.equal(end.ok, true);
  assert.deepEqual(me.state.records[0].lines, f.lines);
  assert.equal(me.state.openTalk, null);
  assert.equal(me.state.lines.length, 1);
});
