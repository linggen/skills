// Ling in a spoken lesson: who she is, her tools and what was said are the engine's (scripts/live-seat.mjs), the lesson is the page's.
// First the fake engine is held to the case file the engine's own tests run; then the page's talk (scripts/live.js) is held with it, on a
// scripted voice service and time the test moves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, createRoom, tick } from './live-node.mjs';
import { createFakeTalks, CASES, ENGINE_TOOLS } from './live-talks-fake.mjs';
import { CUT_TAG, PAGE_TOOLS, AFTER_CLASS_TOOLS, toolsInTalk, voiceTools, BEFORE_HEADING, SOFAR_HEADING, START_TAG, FRESH_ROWS, STATE_HEADING, TYPED_IN_CHAT, TURN_UNHEARD_MS } from '../scripts/live.mjs';
import { VERBS } from '../scripts/apply.mjs';
import { stripComments } from '../core/test/support.mjs';
import { readText } from './support.mjs';

const { createLiveTalk, ENDED_REASONS, PAUSED_BY, CODES } = await loadLive();

// ---- the shared file --------------------------------------------------------------------------------------------------
test('the fake engine answers as the engine does: every case of the shared file, step by step', async () => {
  for (const { name, steps } of CASES.cases) {
    const talks = createFakeTalks({ callWait: 15, nextWait: 15 });
    const post = async (route, body) => (await talks.answer('/api/live/' + route, 'POST', JSON.stringify({ session_id: 's', ...body }))).body;
    const { talk } = await post('open', { app: 'lingyu', place_text: 'x', rows: [] });
    for (const step of steps) {
      if (step.engine === 'answers') { talks.answers(step.id, { end: step.end, text: step.text, sound: step.sound }); continue; }
      if (step.engine === 'asks') { talks.asks(); continue; }
      if (step.engine === 'ends') { talks.ends(step.why); continue; }
      if (step.engine === 'shows_card') { talks.showsCard(step.id); continue; }
      if (step.engine === 'closes_card') { talks.closesCard(step.id); continue; }
      if (step.engine === 'answers_card_unasked') { talks.answersCardUnasked(step.id); continue; }
      talks.state.run = () => step.in_time || null;
      const got = step.page === 'call' ? await post('call', { talk, id: step.id, name: 'Read', args: {} }) : await post('next', { talk, after: step.after });
      assert.deepEqual(got, step.gets, name);
    }
  }
});

test('LOCK: the page knows every reason the engine can end a talk for, and has a code for each word it does not act on by itself', () => {
  assert.deepEqual([...ENDED_REASONS].sort(), [...CASES.ended].sort());
  for (const code of PAUSED_BY) assert.ok(CODES.includes(code), code);
});

test('LOCK: no tool of the page has a name of the engine\'s, and the lesson\'s five for after class are left out of a talk', () => {
  for (const name of PAGE_TOOLS) assert.ok(!CASES.in_hand.includes(name), name);
  assert.deepEqual([...AFTER_CLASS_TOOLS].sort(), Object.keys(VERBS).filter(v => !VERBS[v].page).map(v => v[0].toUpperCase() + v.slice(1)).sort());
  const own = voiceTools({ free_talk: { lesson: 'open' } });
  const hers = toolsInTalk(own, [...ENGINE_TOOLS, ...AFTER_CLASS_TOOLS.map(name => ({ name })), { name: 'write_board' }]);
  assert.deepEqual(hers.map(t => t.name), ['write_board', 'start_lesson', ...CASES.in_hand]);
});

test('LOCK: the tools her voice keeps in a talk are the ones SKILL.md declares instant, and the page answers each', () => {
  const declared = /^live:\n(?: {2}.*\n)*? {2}instant: \[([^\]]*)\]$/m.exec(readText('../SKILL.md'));
  assert.ok(declared, 'SKILL.md declares live.instant');
  assert.deepEqual(declared[1].split(',').map(x => x.trim()), [...PAGE_TOOLS]);
});

test('LOCK: one file speaks to the engine\'s five routes, and one place opens a voice', () => {
  for (const file of ['live.js', 'lingyu.js', 'door.js', 'mic.js', 'screens.mjs']) assert.ok(!/api\/live\/(open|call|rows|next|end)/.test(stripComments(readText('../scripts/' + file))), file);
  const live = stripComments(readText('../scripts/live.js'));
  assert.equal(live.match(/seat\.open\(/g).length, 1);
  assert.equal(live.match(/deps\.openSocket\(/g).length, 1);
  assert.equal(live.match(/seat\.call\(/g).length, 1);
  assert.ok(!/\{"ok":true\}'\s*\}/.test(live), 'no answer is made up for a tool nobody ran');
});

// ---- a talk ---------------------------------------------------------------------------------------------------------------
const settle = async (n = 30) => { for (let i = 0; i < n; i++) await tick(); };
async function talking({ before = () => undefined, tools = [], opening = null } = {}) {
  const sockets = [];
  const room = createRoom({
    tools,
    openSocket: () => {
      const socket = { readyState: 1, sent: [], send(text) { this.sent.push(JSON.parse(text)); }, close() { this.readyState = 3; } };
      sockets.push(socket);
      queueMicrotask(() => { if (!socket.onopen) return; socket.onopen(); t.say({ type: 'session.created' }); t.say({ type: 'session.updated' }); });
      return socket;
    },
  });
  before(room);
  const talk = createLiveTalk({ language: 'en', scene: 'free_talk', talkSession: 'chat-day', ...(opening || {}) }, room.deps);
  const t = { room, talk, sockets, talks: room.talks };
  t.socket = () => sockets[sockets.length - 1];
  t.say = frame => { const s = t.socket(); if (s.onmessage) s.onmessage({ data: JSON.stringify(frame) }); };
  const voice = seconds => Buffer.alloc(Math.round(seconds * 24000) * 2, 3).toString('base64');
  t.begins = (id, text) => { t.say({ type: 'response.created', response: { id } }); if (text) t.say({ type: 'response.audio_transcript.delta', delta: text }); };
  t.sound = seconds => t.say({ type: 'response.audio.delta', delta: voice(seconds) });
  t.calls = (id, name, args = {}) => t.say({ type: 'response.function_call_arguments.done', call_id: id, name, arguments: JSON.stringify(args) });
  t.done = () => t.say({ type: 'response.done', response: { status: 'completed', usage: { input_tokens: 1, output_tokens: 1 } } });
  t.student = text => { t.say({ type: 'input_audio_buffer.speech_started', audio_start_ms: 0 }); t.say({ type: 'input_audio_buffer.speech_stopped', audio_end_ms: 1 }); t.say({ type: 'input_audio_buffer.committed', item_id: 'x', previous_item_id: null }); t.say({ type: 'conversation.item.input_audio_transcription.completed', transcript: text }); };
  t.answersTo = id => t.sockets.flatMap(s => s.sent).filter(f => f.item && f.item.type === 'function_call_output' && f.item.call_id === id).map(f => JSON.parse(f.item.output));
  t.notes = () => t.sockets.flatMap(s => s.sent).filter(f => f.item && f.item.role === 'system').map(f => f.item.content[0].text);
  // Words of the system's put into the talk: an aside (no reply asked for) or a note (a reply asked for at once).
  const system = () => t.sockets.flatMap(s => s.sent.map((f, i) => ({ f, next: s.sent[i + 1] }))).filter(({ f }) => f.item && f.item.role === 'system');
  t.asides = () => system().filter(x => !x.next || x.next.type !== 'response.create').map(x => x.f.item.content[0].text);
  t.told = () => system().filter(x => x.next && x.next.type === 'response.create').map(x => x.f.item.content[0].text);
  t.record = () => t.room.door.lines.map(l => l.who + ': ' + l.text);
  t.chat = () => t.talks.state.thread.map(l => l.who + ': ' + l.text);
  t.instruction = (i = sockets.length - 1) => sockets[i].sent.find(f => f.type === 'session.update').session.instructions;
  const view = await talk.start();
  await settle();
  t.started = view;
  return t;
}

test('the voice is opened with what the engine says, the lesson at its place, the lesson\'s tools beside hers, and the newest rows of the day behind it', async () => {
  const thread = Array.from({ length: 20 }, (_, i) => ({ id: 'old' + i, who: i % 2 ? 'ling' : 'person', text: 'said ' + i }));
  const t = await talking({ tools: voiceTools({}), before: room => { room.talks.state.thread.push(...thread); } });
  assert.equal(t.started.state, 'live');
  const open = t.talks.state.opens[0];
  assert.deepEqual(open, { session_id: 'chat-day', app: 'lingyu', place_text: 'THE INSTRUCTION', rows: [] });
  const said = t.instruction();
  assert.ok(said.startsWith('YOU ARE LING, SAYS THE ENGINE.\n\nTHE INSTRUCTION\n\n' + BEFORE_HEADING));
  assert.ok(!said.includes('said 7') && said.includes('Student: said 8') && said.trimEnd().endsWith('Ling: said 19'), FRESH_ROWS + ' rows');
  const session = t.socket().sent.find(f => f.type === 'session.update').session;
  assert.deepEqual(session.tools.map(x => x.name), ['write_board', ...CASES.in_hand]);
  assert.equal(t.socket().sent.find(f => f.item).item.content[0].text, START_TAG, 'she speaks first');
});

test('a tool of the lesson is answered by the page; any other name goes to the engine, and its answer is hers to tell', async () => {
  const t = await talking({ tools: voiceTools({}) });
  t.talks.state.run = call => ({ end: call.name === 'memory_search' ? 'done' : 'failed', text: call.name === 'memory_search' ? 'Two cats.' : 'No such thing.' });
  t.begins('r1', 'Let me think, you told me once.');
  t.calls('a', 'write_board', { kind: 'example', text: 'a cat' });
  t.calls('b', 'memory_search', { query: 'cats' });
  t.calls('c', 'something_new', { x: 1 });
  t.calls('d', 'next_unit');
  t.calls('e', 'write_board', { kind: 'nonsense' });
  t.done();
  await settle();
  assert.deepEqual(t.talks.state.calls, [{ id: 'b', name: 'memory_search', args: { query: 'cats' } }, { id: 'c', name: 'something_new', args: { x: 1 } }]);
  assert.deepEqual(t.answersTo('a'), [{ ok: true }]);
  assert.deepEqual(t.answersTo('b'), [{ state: 'done', result: 'Two cats.' }]);
  assert.deepEqual(t.answersTo('c'), [{ state: 'failed', result: 'No such thing.' }], 'a failure is told to her as one');
  assert.deepEqual([t.answersTo('d'), t.answersTo('e')], [[{ ok: false }], [{ ok: false }]], 'and the page makes no success up either');
  assert.equal(t.socket().sent[t.socket().sent.length - 1].type, 'response.create', 'she goes on speaking');
});

test('a line that tells what a tool gave is in the chat and in the lesson, in the same words; the tool\'s own output is in neither', async () => {
  const t = await talking();
  t.talks.state.run = () => ({ end: 'done', text: '2,310 dollars' });
  t.begins('r1', 'Tell me about your week.');
  t.done();
  t.student('How much did I spend this month?');
  t.begins('r2', 'Let me look.');
  t.calls('a', 'use_tool', { name: 'cfo/Summary' });
  t.done();
  await settle();
  t.begins('r3', 'You spent 2,310 dollars.');
  t.done();
  t.student('Thanks. I goed to work.');
  t.begins('r4', 'Oh, you went to work?');
  t.done();
  t.student('Yes I did go there.');
  await t.room.at(2000);
  await t.talk.end();
  await settle();
  const lesson = ['ling: Tell me about your week.', 'student: How much did I spend this month?', 'ling: Let me look. You spent 2,310 dollars.', 'student: Thanks. I goed to work.', 'ling: Oh, you went to work?', 'student: Yes I did go there.'];
  assert.deepEqual(t.record(), lesson);
  assert.deepEqual(t.chat(), lesson.map(l => l.replace(/^student:/, 'person:')));
  assert.deepEqual(t.talks.state.ends, ['live-1'], 'and the chat is let go');
});

// LOCK (task OzyHhSDfNO, fault 2): every heard line of hers reaches the door, the phone's `_hand` does the same. A reply her text side's tell
// asked for, and a reply that called an engine tool (text_side), were once dropped: the drills and the close with the homework were lost.
test('every line of hers reaches the record: one a tell asked for, and one that called an engine tool', async () => {
  const t = await talking();
  t.begins('r1', 'Repeat after me. I went there last year.');
  t.done();
  t.student('I went there last year.');
  t.begins('r1b', 'Good.');
  t.done();
  t.talks.tells([item('c1', 'correction', 'tell', 'say the swap round now.')]);
  await t.room.at(3000);
  assert.equal(t.told().length, 1, 'the tell asked for her reply');
  t.begins('r2', 'Now swap a word. Say, I have never tried skiing.');
  t.done();
  t.student('I have never tried skiing.');
  t.begins('r3', 'Noted. Mia, seven.');
  t.calls('k', 'text_side', { op: 'remember', what: 'Has a daughter, Mia, seven.', asked: 'a45' });
  t.done();
  await settle();
  t.student('Thanks.');
  await t.room.at(2000);
  await t.talk.end();
  await settle();
  assert.deepEqual(t.talks.state.calls.map(c => c.name), ['text_side']);
  assert.deepEqual(t.record(), [
    'ling: Repeat after me. I went there last year.', 'student: I went there last year.',
    'ling: Good.', 'ling: Now swap a word. Say, I have never tried skiing.', 'student: I have never tried skiing.',
    'ling: Noted. Mia, seven.', 'student: Thanks.',
  ]);
});

test('a late result: the call is answered at once with "working", and what it gave is told when nobody speaks', async () => {
  const t = await talking();
  t.begins('r1', 'I will look it up.');
  t.calls('slow', 'WebSearch', { query: 'trains' });
  t.sound(1);
  t.done();
  await t.room.at(1600);
  await settle();
  assert.equal(t.answersTo('slow')[0].state, 'working');
  t.begins('r2', 'It takes a moment. So, your weekend?');
  t.sound(4);
  t.done();
  t.talks.answers('slow', { end: 'done', text: 'The train leaves at nine.' });
  await t.room.at(2000);
  assert.deepEqual(t.notes(), [], 'she is speaking');
  t.say({ type: 'input_audio_buffer.speech_started', audio_start_ms: 0 });
  await t.room.at(4000);
  assert.deepEqual(t.notes(), [], 'the student is');
  t.say({ type: 'input_audio_buffer.speech_stopped', audio_end_ms: 1 });
  t.say({ type: 'input_audio_buffer.committed', item_id: 'x', previous_item_id: null });
  t.say({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'I stayed at home.' });
  await t.room.at(900);
  assert.deepEqual(t.notes(), [], 'she owes an answer');
  t.begins('r3', 'A quiet one, then.');
  t.done();
  await t.room.at(1000);
  assert.equal(t.notes().length, 1);
  assert.match(t.notes()[0], /^What your call of WebSearch gave \(done\): The train leaves at nine\./);
  assert.equal(t.socket().sent[t.socket().sent.length - 1].type, 'response.create');
  t.begins('r4', 'By the way, your train leaves at nine.');
  t.done();
  await t.room.at(3000);
  await t.talk.end();
  await settle();
  assert.equal(t.notes().length, 1, 'told once');
  assert.ok(t.chat().includes('ling: By the way, your train leaves at nine.'));
  assert.ok(t.record().includes('ling: By the way, your train leaves at nine.'), 'and it is a line of the lesson too');
});

test('spoken over while she waits for a result, she answers what was said, and the result is told after', async () => {
  const t = await talking();
  t.begins('r1', 'Let me look.');
  t.calls('a', 'WebSearch', {});
  t.done();
  await settle();
  t.student('Wait, I want to ask something else.');
  t.talks.answers('a', { end: 'done', text: 'fig' });
  await t.room.at(100);
  assert.deepEqual(t.answersTo('a').map(a => a.state), ['working']);
  assert.ok(!t.socket().sent.slice(-1)[0].type.startsWith('response.create'), 'nothing is asked for beside her answer to them');
  t.begins('r2', 'Of course.');
  t.done();
  await t.room.at(1200);
  assert.match(t.notes()[0] || '', /fig/);
});

test('a question that needs a yes: she is told so, the page is told to show it, and its end is told like any late result', async () => {
  const t = await talking();
  t.begins('r1', 'I would change that file.');
  t.calls('w', 'use_tool', { name: 'Write' });
  await settle();
  t.talks.asks();
  await settle();
  t.done();
  await settle();
  const answer = t.answersTo('w')[0];
  assert.equal(answer.state, 'waiting_for_yes');
  assert.match(answer.note, /on their screen/);
  assert.equal(t.talk.view().asks, true);
  t.begins('r2', 'May I change that file? Please answer on the screen.');
  t.done();
  t.talks.answers('w', { end: 'refused', text: 'They said no.' });
  await t.room.at(1500);
  assert.equal(t.talk.view().asks, false);
  assert.match(t.notes()[0], /\(refused\): They said no\./);
});

// SHE IS BUSY AND SILENT (live.js busyNow): a pause must never look frozen (Hanli, 2026-12-07), and the sign must never stick.
test('the page is told she is busy while nothing of hers is heard: thinking for a reply, working for a call; it clears when she is heard', async () => {
  const t = await talking();
  const busy = () => t.talk.view().busy;
  const pushed = []; // what the page was told: it redraws only on a push, never by asking
  t.talk.subscribe(view => pushed.push(view.busy));
  const shown = () => pushed[pushed.length - 1];
  assert.equal(busy(), null, 'nothing owed');
  t.say({ type: 'input_audio_buffer.speech_started', audio_start_ms: 0 });
  assert.equal(busy(), null, 'the student speaks');
  t.say({ type: 'input_audio_buffer.committed', item_id: 'x', previous_item_id: null });
  assert.equal(shown(), 'thinking', 'the service took the turn: the page is told her reply is awaited');
  t.begins('r1', 'Let me note that down.');
  assert.equal(busy(), 'thinking', 'a reply begun, no sound yet');
  t.sound(1);
  assert.equal(busy(), null, 'she is heard');
  t.talks.state.run = () => null; // the save goes on running
  t.calls('m', 'memory_add', { content: 'likes tea' });
  t.done();
  await t.room.at(1100);
  assert.equal(shown(), 'working', 'her voice is over and her call runs');
  t.talks.answers('m', { end: 'done', text: 'Saved.' });
  await settle();
  assert.deepEqual(t.answersTo('m'), [{ state: 'done', result: 'Saved.' }]);
  assert.equal(shown(), 'thinking', 'the call is over and her turn goes on: her next words are awaited');
  t.begins('r2', 'Noted.');
  t.sound(0.5);
  t.done();
  await t.room.at(600);
  assert.deepEqual([busy(), shown()], [null, null], 'all of it is heard and nothing is owed');
});

test('a result that comes late: while she is asked to tell it, the page is told she is thinking', async () => {
  const t = await talking();
  t.talks.state.run = () => null;
  t.begins('r1', 'Let me look that up.');
  t.calls('s', 'WebSearch', { query: 'figs' });
  t.done();
  await t.room.at(1600);
  t.begins('r2', 'Still looking.');
  t.done();
  const pushed = [];
  t.talk.subscribe(view => pushed.push(view.busy));
  t.talks.answers('s', { end: 'done', text: 'Figs are sweet.' });
  await t.room.at(1200);
  assert.match(t.notes()[0] || '', /Figs are sweet/, 'she was asked to tell it');
  assert.equal(pushed[pushed.length - 1], 'thinking', 'and the page was told so');
});

test('the busy sign clears when she gives no answer, when the talk is paused, and when a question waits for a yes', async () => {
  const t = await talking();
  t.student('Hello?');
  assert.equal(t.talk.view().busy, 'thinking');
  await t.room.at(5000 + 6000 + 100);
  assert.deepEqual([t.talk.view().notice, t.talk.view().busy], ['no_answer', null], 'the student is told to say it again: nothing is shown as coming');
  t.student('Hello again?');
  assert.equal(t.talk.view().busy, 'thinking');
  t.talk.pause();
  assert.equal(t.talk.view().busy, null, 'paused');
  t.talk.resume();
  await settle();
  t.begins('r1', 'I would change that file.');
  t.calls('w', 'use_tool', { name: 'Write' });
  t.talks.asks();
  t.done();
  await t.room.at(1600);
  assert.deepEqual([t.talk.view().asks, t.talk.view().busy], [true, null], 'the question on the screen says it');
});

test('a question that opens after the call was answered "working" is put to her too', async () => {
  const t = await talking();
  t.begins('r1', 'One moment.');
  t.calls('w', 'use_tool', { name: 'Write' });
  t.done();
  await t.room.at(1600);
  assert.equal(t.answersTo('w')[0].state, 'working');
  t.begins('r2', 'It is running.');
  t.done();
  t.talks.asks();
  await t.room.at(1500);
  assert.equal(t.talk.view().asks, true);
  assert.match(t.notes()[0], /Your call of use_tool needs their yes\./);
});

test('music she starts on this Mac pauses the talk, in time or late, and one tap goes on with the same voice', async () => {
  for (const late of [false, true]) {
    const t = await talking();
    const gave = { end: 'done', text: '{"playing":true}', sound: true };
    t.talks.state.run = () => (late ? null : gave);
    t.begins('r1', 'I will play it.');
    t.calls('p', 'use_tool', { name: 'dj/PlayInApp' });
    t.done();
    await t.room.at(1600);
    if (late) { assert.equal(t.talk.view().state, 'live'); t.talks.answers('p', gave); await settle(); }
    assert.deepEqual([t.talk.view().state, t.talk.view().code], ['paused', 'sound_here']);
    const heard = t.socket().sent.length;
    await t.room.mic(0.4, 500);
    assert.equal(t.socket().sent.length, heard, 'she does not hear the song');
    assert.ok(t.talks.open(), 'the talk stands');
    t.talk.resume();
    await t.room.at(2000);
    assert.equal(t.talk.view().state, 'live');
    assert.equal(t.sockets.length, 1);
    assert.deepEqual(t.notes(), [], 'what is heard need not be told');
  }
});

// ---- what was said reaches the chat -------------------------------------------------------------------------------------------
test('a line of hers is in the chat as far as it was heard; a line with no answer is sent again, also with the next open, and is there once', async () => {
  const t = await talking();
  t.begins('r1', 'One two three four five six seven eight nine ten eleven twelve.');
  t.sound(12);
  t.done();
  await t.room.at(6000);
  t.student('Stop, what is that?');
  await settle();
  t.talks.state.away = true; // no answer from here
  t.begins('r2', 'A row of numbers.');
  t.done();
  t.student('I see. Go to the next one please.');
  await t.room.at(3000);
  assert.equal(t.chat().length, 1);
  assert.match(t.chat()[0], /^ling: One two.*…$/);
  t.talks.state.away = false;
  t.talks.ends('engine_restart');
  await t.room.at(5000);
  await settle();
  assert.equal(t.talk.view().state, 'live');
  const again = t.talks.state.opens[t.talks.state.opens.length - 1];
  assert.ok(again.rows.every(l => /^[A-Za-z0-9_-]{1,64}$/.test(l.id)));
  assert.deepEqual(t.chat().slice(1), ['person: Stop, what is that?', 'ling: A row of numbers.', 'person: I see. Go to the next one please.']);
  assert.deepEqual(t.record().map(l => l.replace(/^student/, 'person')), t.chat(), 'the lesson has the same words');
});

// ---- why a talk ended ---------------------------------------------------------------------------------------------------------
test('Stop in the chat: paused, the voice let go; one tap opens it again with what was said meanwhile', async () => {
  for (const [why, code] of [['stopped', 'stopped_in_chat']]) {
    const t = await talking();
    t.begins('r1', 'Hello.');
    t.done();
    await t.room.at(2000);
    assert.deepEqual(t.chat(), ['ling: Hello.'], 'kept once it was heard, before anybody speaks again');
    t.talks.ends(why);
    await settle();
    assert.deepEqual([t.talk.view().state, t.talk.view().code], ['paused', code]);
    assert.equal(t.socket().readyState, 3, 'a voice that cannot be heard by the engine is closed');
    t.talks.state.thread.push({ id: 'typed', who: 'person', text: 'What is on today?' }, { id: 'told', who: 'ling', text: 'Nothing before noon.' });
    await t.room.at(60000);
    assert.equal(t.sockets.length, 1, 'it does not go on by itself');
    t.talk.resume();
    await settle();
    assert.equal(t.talk.view().state, 'live');
    assert.equal(t.sockets.length, 2);
    assert.ok(t.instruction().includes(SOFAR_HEADING + '\nLing: Hello.\nStudent: What is on today?\nLing: Nothing before noon.'), t.instruction());
    assert.ok(!t.socket().sent.some(f => f.item), 'no second greeting');
  }
});

test('opened again elsewhere: it says so and stays closed; failed: one line and a button, which opens it again', async () => {
  const t = await talking();
  t.talks.ends('opened_again');
  await t.room.at(60000);
  assert.deepEqual([t.talk.view().state, t.talk.view().code, t.sockets.length], ['broken', 'opened_elsewhere', 1]);
  const u = await talking();
  u.talks.ends('failed');
  await u.room.at(60000);
  assert.deepEqual([u.talk.view().state, u.talk.view().code, u.sockets.length], ['broken', 'talk_failed', 1]);
  await u.talk.again();
  await settle();
  assert.deepEqual([u.talk.view().state, u.sockets.length], ['live', 2]);
});

test('an engine that restarts is waited for, and a lesson goes on by itself; a paused one waits for the tap', async () => {
  const t = await talking();
  t.begins('r1', 'Where were we?');
  t.done();
  t.talks.state.away = true;
  await t.room.at(8000);
  assert.equal(t.talk.view().state, 'live', 'the voice itself is there');
  t.talks.forget();
  t.talks.state.away = false;
  await t.room.at(4000);
  await settle();
  assert.deepEqual([t.talk.view().state, t.sockets.length, t.room.door.resumes], ['live', 2, 1]);
  assert.ok(t.instruction().includes('Ling: Where were we?'));

  t.talk.pause();
  t.talks.forget();
  t.talks.ends('engine_restart');
  await t.room.at(25000);
  await settle();
  assert.deepEqual([t.talk.view().state, t.sockets.length], ['paused', 2]);
  t.talk.resume();
  await settle();
  assert.deepEqual([t.talk.view().state, t.sockets.length], ['live', 3]);
});

test('a page back after a short break goes on by itself; after a long one the microphone waits for the tap', async () => {
  for (const [minutes, want] of [[2, 'live'], [45, 'paused']]) {
    const t = await talking();
    let slept = 0;
    const wall = t.room.deps.wall;
    const real = t.talks.answer;
    assert.ok(real && wall);
    t.talks.ends('page_gone'); // told when the Mac wakes: below, the clock has moved
    slept = minutes;
    t.room.skip(slept * 60000);
    await settle();
    await t.room.at(3000);
    assert.equal(t.talk.view().state, want, minutes + ' minutes');
    if (want === 'paused') assert.equal(t.talk.view().code, 'was_away');
  }
});

test('a voice that keeps dying at once is given up after two new lines, and says so; the student may ask for it again', async () => {
  const t = await talking();
  await t.room.at(60000);
  const drop = async () => { t.socket().onclose(); await settle(); await t.room.at(300); };
  await drop();
  await drop();
  assert.equal(t.talk.view().state, 'live', 'a bad network: the second new line is still made');
  await drop();
  assert.deepEqual([t.talk.view().state, t.talk.view().code, t.sockets.length], ['broken', 'reconnect_failed', 3]);
  await t.talk.again();
  await settle();
  assert.equal(t.talk.view().state, 'live');
  await drop();
  assert.equal(t.talk.view().state, 'live', 'asked for again, it is counted anew');
});

test('the voice service ends its session: the old talk is let go first, so the page never hears that it was opened elsewhere by itself', async () => {
  const t = await talking();
  t.begins('r1', 'First words.');
  t.done();
  for (let i = 0; i < 3; i++) {
    t.socket().onclose();
    await settle();
    await t.room.at(20000); // each line works for a while
    assert.deepEqual([t.talk.view().state, t.talk.view().code], ['live', null]);
  }
  assert.equal(t.sockets.length, 4);
  assert.equal(t.talks.state.opens.length, 4);
  assert.equal(t.talk.view().reconnects, 3);
  assert.ok(t.instruction().includes(SOFAR_HEADING + '\nLing: First words.'));
  const standing = t.talks.state.nexts;
  await t.room.at(10000);
  assert.ok(t.talks.state.nexts - standing <= 1, 'one request stands at next, whatever came before');
});

test('a lookup that was running when the voice was lost is told as stopped, never as done', async () => {
  const t = await talking();
  t.begins('r1', 'Looking.');
  t.calls('a', 'WebSearch', {});
  t.done();
  await t.room.at(1600);
  t.begins('r2', 'One moment.');
  t.done();
  t.socket().onclose();
  await t.room.at(2000);
  await settle();
  assert.match(t.notes()[0], /WebSearch gave \(failed\): It was stopped before it finished\./);
});

test('the day has turned: the talk is opened in the chat the engine names, and the page is told which', async () => {
  const t = await talking({ before: room => { room.talks.state.refuse = [{ error: 'wrong_session', session_id: 'sess-day-2026-12-05' }, null]; } });
  assert.deepEqual(t.talks.state.opens.map(o => o.session_id), ['chat-day', 'sess-day-2026-12-05']);
  assert.deepEqual([t.started.state, t.started.session], ['live', 'sess-day-2026-12-05']);
});

test('a talk that cannot be opened begins nothing: an older engine, a busy chat, another person\'s; the lesson begun at the door is closed again', async () => {
  const refused = [[s => { s.noRoute = true; }, 'engine_old'], [s => { s.refuse = { error: 'busy' }; }, 'talk_busy'], [s => { s.refuse = { error: 'not_theirs' }; }, 'not_owner'], [s => { s.refuse = { error: 'not_saved' }; }, 'talk_failed'], [s => { s.refuse = { error: 'restarting' }; }, 'engine_away']];
  for (const [spoil, code] of refused) {
    const t = await talking({ before: room => spoil(room.talks.state) });
    assert.deepEqual([t.started.state, t.started.code, t.sockets.length], ['idle', code, 0]);
    assert.ok(t.room.door.ends >= 1, code);
  }
});

// ---- typing --------------------------------------------------------------------------------------------------------------------
test('a typed line goes into the voice while it is there, paused too; once it is gone the chat has it, and the lesson too', async () => {
  const t = await talking();
  assert.equal(t.talk.typeIn('What is a fig?'), true);
  await settle();
  assert.deepEqual([t.chat(), t.record()], [['person: What is a fig?'], ['student: What is a fig?']]);
  assert.ok(t.talks.open(), 'nothing was typed into the engine\'s chat');
  t.begins('r1', 'A fruit.');
  t.done();
  t.talk.pause();
  assert.equal(t.talk.typeIn('And a date?'), true);
  await settle();
  t.talks.ends('stopped');
  await settle();
  assert.equal(t.talk.typeIn('Later.'), false);
  assert.equal(t.talk.typed('student', 'Later.'), true);
  await settle();
  assert.equal(t.record().pop(), 'student: Later.');
  assert.ok(!t.chat().includes('person: Later.'), 'the chat has it as it was typed there');
});

test('the talk turns into the lesson: the engine is opened again with the new words, and the same voice goes on with them', async () => {
  const t = await talking({ tools: voiceTools({ free_talk: { lesson: 'open' } }) });
  t.begins('r1', 'Then let us start.');
  t.calls('s', 'start_lesson');
  t.done();
  await settle();
  assert.deepEqual(t.room.door.parts, ['lesson']);
  assert.deepEqual(t.talks.state.opens.map(o => o.place_text), ['THE INSTRUCTION', 'THE NEXT PART']);
  assert.equal(t.sockets.length, 1);
  const changed = t.socket().sent.filter(f => f.type === 'session.update').pop().session;
  assert.equal(changed.instructions, 'YOU ARE LING, SAYS THE ENGINE.\n\nTHE NEXT PART');
  assert.deepEqual(changed.tools.map(x => x.name).slice(-CASES.in_hand.length), CASES.in_hand);
  assert.equal(t.talk.view().state, 'live');
  assert.equal(t.talk.view().part, 'lesson');
});

// ---- her text side, beside the talk (live.js "her text side") ------------------------------------------------------------------
const item = (id, section, weight, words) => ({ id, section, weight, text: '[your text side] ' + words });

test('her text side: a quiet item goes into her context between her replies, with no reply asked for; a tell item is said at a quiet moment; each once', async () => {
  const t = await talking();
  t.begins('r1', 'Tell me about your week.');
  t.sound(2);
  t.talks.tells([item('d1', 'did', 'quiet', 'kept in memory: "works as a nurse"'), item('w1', 'doing', 'never', 'running a search')]);
  await settle();
  assert.deepEqual(t.asides(), [], 'not while her reply is being made');
  t.done();
  await settle();
  assert.deepEqual(t.asides(), ['[your text side] kept in memory: "works as a nurse"'], 'once it is done, and the never item not at all');
  assert.notEqual(t.socket().sent[t.socket().sent.length - 1].type, 'response.create', 'no reply is asked for');
  t.talks.tells([item('d1', 'did', 'quiet', 'kept in memory: "works as a nurse"'), item('c1', 'correction', 'tell', 'you said the exam is in March; it is in May. Correct it in your own words.')]);
  await settle();
  assert.equal(t.asides().length, 1, 'an item is taken once');
  assert.deepEqual(t.told(), [], 'a tell item waits for a quiet moment: her voice still plays');
  await t.room.at(3000);
  assert.equal(t.told().length, 1);
  assert.ok(t.told()[0].startsWith('[your text side] you said the exam is in March'), t.told()[0]);
  t.begins('r2', 'Oh, I said March: your exam is in May.');
  t.done();
  await t.room.at(3000);
  await t.talk.end();
  await settle();
  assert.equal(t.told().length, 1, 'told once');
  assert.ok(t.record().includes('ling: Oh, I said March: your exam is in May.'), 'what her text side had her say is a line of the lesson');
});

test('a question of her text side is told alone, as a line of its own; cut off it is asked again, and heard whole it is asked no more', async () => {
  const t = await talking();
  t.begins('r1', 'Hello.');
  t.done();
  await settle();
  const question = item('card-1', 'question', 'tell', 'needs their yes on the screen: "change notes.md"');
  t.talks.tells([item('f1', 'found', 'tell', 'for your ask a1: "Coffee Break Spanish"; the link is in the chat'), question]);
  await settle();
  await t.room.at(1000);
  assert.equal(t.told().length, 1);
  assert.ok(t.told()[0].startsWith(question.text) && !t.told()[0].includes('Coffee'), 'alone: ' + t.told()[0]);
  t.begins('r2', 'May I change notes.md? It holds your lesson notes. Please answer on your screen.');
  t.sound(5);
  t.done();
  await t.room.at(1000);
  t.student('Sorry, what was that?'); // her voice is stopped with most of the question unheard
  t.begins('r3', 'Let me say it again.');
  t.done();
  await t.room.at(2000);
  assert.equal(t.told().length, 2);
  assert.ok(t.told()[1].startsWith(question.text), 'cut off, it is asked again, before what else waits: ' + t.told()[1]);
  t.begins('r4', 'May I change notes.md? Please answer on your screen.');
  t.done();
  await t.room.at(2000);
  assert.equal(t.told().length, 3);
  assert.match(t.told()[2], /Coffee Break Spanish/, 'then the rest');
  t.begins('r5', 'And here is a podcast for you: Coffee Break Spanish.');
  t.done();
  await t.room.at(5000);
  assert.equal(t.told().length, 3, 'heard whole, the question is not asked again');
});

test('a question told while the student begins to speak, before her reply to it began, is asked again later', async () => {
  const t = await talking();
  t.begins('r1', 'Hello.');
  t.done();
  await settle();
  const question = item('card-2', 'question', 'tell', 'needs their yes on the screen: "read notes.md"');
  t.talks.tells([question]);
  await settle();
  await t.room.at(1000);
  assert.equal(t.told().length, 1);
  t.student('I have a question first.');
  t.begins('r2', 'Of course, go ahead.');
  t.done();
  await t.room.at(2000);
  assert.equal(t.told().length, 2);
  assert.ok(t.told()[1].startsWith(question.text), t.told()[1]);
});

test('a "yes" over her while she asks a question on their screen is their answer, never only listening; her answer taken, it is not asked again', async () => {
  const t = await talking();
  const cutNotes = () => t.sockets.flatMap(s => s.sent).filter(f => f.item && f.item.content && f.item.content[0].text && f.item.content[0].text.startsWith(CUT_TAG));
  t.talks.state.run = () => null; // her answer is given once the test has seen what the chat holds
  t.begins('r1', 'Hello.');
  t.done();
  await settle();
  const question = item('card-5', 'question', 'tell', 'needs their yes: "Write notes.md" (card-5). Choices: "grant:at:edit:/p"; "Deny"');
  t.talks.tells([question]);
  await settle();
  await t.room.at(1000);
  assert.equal(t.told().length, 1);
  assert.match(t.told()[0], /tap it on their screen, or answer you aloud/);
  t.begins('r2', 'May I write your notes into that folder? You can tap it, or just tell me.');
  t.sound(5);
  t.done();
  await t.room.at(1000);
  t.student('Yes.'); // over her, with most of the question unheard
  await settle();
  assert.equal(cutNotes().length, 1, 'a turn: she is told where she stopped, and answers it');
  t.begins('r3', 'Done, I said yes for you.');
  t.calls('c1', 'text_side', { op: 'answer', card: 'card-5', choice: 'grant:at:edit:/p' });
  await settle();
  assert.deepEqual(t.chat().slice(-1), ['person: Yes.'], 'their words are in the chat before her answer is taken: the engine takes it only then');
  const thread = t.talks.state.thread;
  const asking = thread.findIndex(l => l.asks === 'card-5');
  assert.ok(asking >= 0 && asking < thread.findIndex(l => l.text === 'Yes.'), 'her line that asked it, heard in part, names it, kept before their answer');
  assert.deepEqual(Object.keys(thread[asking]).sort(), Object.keys(CASES.asks_a_card.line).sort(), 'the shape the engine reads');
  t.talks.answers('c1', { end: 'done', text: 'answered card-5: "grant:at:edit:/p"' });
  t.done();
  await settle();
  assert.deepEqual(t.answersTo('c1'), [{ state: 'done', result: 'answered card-5: "grant:at:edit:/p"' }]);
  await t.room.at(5000);
  assert.equal(t.told().length, 1, 'answered aloud, the question is not asked again');
  // The card closed, a "yes" over her is only listening again.
  t.begins('r4', 'Now, tell me about your week. What did you do on Monday, and on Tuesday?');
  t.sound(5);
  t.done();
  await t.room.at(1000);
  t.student('Yes.');
  await settle();
  assert.equal(cutNotes().length, 1, 'she goes on');
});

test('her spoken answer to a card made before their caption came: the caption, when it comes, puts their line in the chat before her answer is taken', async () => {
  const t = await talking();
  t.talks.state.run = () => null;
  t.begins('r1', 'Hello.');
  t.done();
  await settle();
  t.talks.tells([item('card-7', 'question', 'tell', 'needs their yes: "Write notes.md" (card-7). Choices: "grant:at:edit:/p"; "Deny"')]);
  await settle();
  await t.room.at(1000);
  t.begins('r2', 'May I write your notes? Tap it, or tell me.');
  t.done();
  await t.room.at(2000);
  // The service takes their turn and begins her reply before their caption (Qwen, as measured).
  t.say({ type: 'input_audio_buffer.speech_started', audio_start_ms: 0 });
  t.say({ type: 'input_audio_buffer.speech_stopped', audio_end_ms: 1 });
  t.say({ type: 'input_audio_buffer.committed', item_id: 'x', previous_item_id: null });
  t.begins('r3', 'Thank you.');
  t.calls('c1', 'text_side', { op: 'answer', card: 'card-7', choice: 'grant:at:edit:/p' });
  await settle();
  assert.ok(!t.chat().includes('person: Yes, go ahead.'), 'no caption yet');
  t.say({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'Yes, go ahead.' });
  await settle();
  assert.deepEqual(t.chat().slice(-1), ['person: Yes, go ahead.'], 'their line is in the chat while her reply goes on');
  const marked = t.talks.state.thread.filter(l => l.asks !== undefined).map(l => [l.text, l.asks]);
  assert.deepEqual(marked, [['May I write your notes? Tap it, or tell me.', 'card-7']], 'only her line that asked it names the card');
  t.talks.answers('c1', { end: 'done', text: 'answered card-7: "grant:at:edit:/p"' });
  t.done();
  await settle();
  assert.deepEqual(t.answersTo('c1'), [{ state: 'done', result: 'answered card-7: "grant:at:edit:/p"' }]);
  await t.room.at(5000);
  assert.equal(t.told().length, 1, 'answered aloud, it is not asked again');
});

test('a question tapped on the screen before she asks it is never asked; the engine telling it closed twice changes nothing', async () => {
  const t = await talking();
  t.begins('r1', 'Let us begin.');
  t.sound(3);
  t.talks.tells([item('card-6', 'question', 'tell', 'needs their yes: "Write notes.md" (card-6)'), item('f1', 'found', 'tell', 'for your ask a1: the podcast is Coffee Break Spanish')]);
  await settle();
  assert.deepEqual(t.told(), [], 'her voice plays');
  t.talks.closesCard('card-6');
  t.talks.closesCard('card-6');
  await settle();
  t.done();
  await t.room.at(6000);
  assert.equal(t.told().length, 1);
  assert.match(t.told()[0], /Coffee Break Spanish/);
  assert.ok(!t.told()[0].includes('card-6'), t.told()[0]);
  assert.deepEqual(t.talks.state.thread.filter(l => l.text.includes('card-6')), []);
});

test('a card answered aloud before it was asked is asked again, and her next spoken line carries it', async () => {
  const t = await talking();
  t.begins('r1', 'Hello.');
  t.done();
  await settle();
  t.talks.tells([item('card-9', 'question', 'tell', 'needs their yes: "Write notes.md" (card-9)')]);
  await settle();
  await t.room.at(1000);
  assert.equal(t.told().length, 1, 'the card is asked once, as its question');
  t.begins('r2', 'May I write your notes?');
  t.sound(3);
  t.done();
  await t.room.at(2000);
  // Her own words about the card, a reply to something else, are not marked as asking it.
  t.begins('r3', 'The card is on the screen, tap it.');
  t.sound(3);
  t.done();
  await t.room.at(2000);
  assert.equal(t.told().length, 1, 'and nothing asks it again by itself');
  // The engine refused her answer: it was never asked as marked. The page asks the card again, first.
  t.talks.answersCardUnasked('card-9');
  await settle();
  await t.room.at(6000);
  assert.equal(t.told().length, 2, 'the question is queued again');
  assert.ok(t.told()[1].includes('card-9'), t.told()[1]);
  t.begins('r4', 'May I write your notes?');
  t.sound(3);
  t.done();
  await t.room.at(2000);
  t.student('Yes.'); // a line is kept when the next turn begins
  await settle();
  assert.deepEqual(t.talks.state.thread.filter(l => l.who === 'ling').map(l => l.asks), [undefined, 'card-9', undefined, 'card-9']);
});

test('a card answered aloud that is closed, unknown or already waiting to be asked is not asked again', async () => {
  const t = await talking();
  t.begins('r1', 'Hello.');
  t.sound(3); // her voice plays: nothing is told yet
  await settle();
  t.talks.tells([item('card-a', 'question', 'tell', 'needs their yes: "A" (card-a)'), item('card-b', 'question', 'tell', 'needs their yes: "B" (card-b)')]);
  t.talks.closesCard('card-a');
  for (const id of ['card-a', 'card-never', 'card-b']) t.talks.sends({ kind: 'card_unasked', id });
  await settle();
  t.done();
  await t.room.at(8000);
  assert.equal(t.told().length, 1, 'only card-b, once: card-a closed, card-never unknown, card-b already waits');
  assert.ok(t.told()[0].includes('card-b') && !t.told()[0].includes('card-a'), t.told()[0]);
});

test('a closed question does not return in the reconnect instruction', async () => {
  const t = await talking();
  t.begins('r1', 'Hello.');
  t.done();
  t.talks.tells([item('card-closed', 'question', 'tell', 'May I change notes?')]);
  await settle();
  await t.room.at(1000);
  t.begins('r2', 'May I change notes?');
  t.done();
  await t.room.at(2000);
  t.talks.closesCard('card-closed');
  await settle();
  t.socket().onclose();
  await settle();
  await t.room.at(300);
  assert.equal(t.sockets.length, 2);
  assert.ok(!t.instruction().includes('[your text side] May I change notes?'));
});

test('typed in the chat beside the talk: it goes on, and at a quiet moment she says the answer is in the chat', async () => {
  const t = await talking();
  t.begins('r1', 'So, what did you do today?');
  t.sound(2);
  t.done();
  t.talks.typed('What is a fig?');
  await settle();
  assert.deepEqual(t.told(), [], 'not over her voice');
  await t.room.at(3000);
  assert.equal(t.talk.view().state, 'live');
  assert.equal(t.sockets.length, 1);
  assert.equal(t.told().length, 1);
  assert.ok(t.told()[0].startsWith(TYPED_IN_CHAT + ': "What is a fig?"'), t.told()[0]);
  assert.match(t.told()[0], /the answer is in the chat/);
});

test('a voice that remembers nothing is told what her text side told her; the asides still waiting go with it, and the engine telling them again sends nothing', async () => {
  const t = await talking();
  t.begins('r1', 'Hello.');
  t.done();
  t.talks.tells([item('d1', 'did', 'quiet', 'kept in memory: "moving to Toronto in May"'), item('c1', 'correction', 'tell', 'their exam is in May, not March.')]);
  await settle();
  await t.room.at(1000);
  assert.equal(t.asides().length, 1);
  assert.equal(t.told().length, 1);
  t.begins('r2', 'Oh, and your exam is in May, not March.');
  t.talks.tells([item('f1', 'found', 'quiet', 'recalled: their sister is Marta')]);
  await settle();
  assert.equal(t.asides().length, 1, 'her reply is being made');
  t.socket().onclose();
  await settle();
  await t.room.at(300);
  assert.equal(t.sockets.length, 2);
  const said = t.instruction();
  const block = said.slice(said.indexOf(STATE_HEADING));
  assert.ok(said.indexOf(SOFAR_HEADING) < said.indexOf(STATE_HEADING), 'after the talk so far');
  for (const words of ['moving to Toronto', 'not March', 'their sister is Marta']) assert.ok(block.includes(words), words + ': ' + block);
  t.talks.tells([item('d1', 'did', 'quiet', 'kept in memory: "moving to Toronto in May"'), item('f1', 'found', 'quiet', 'recalled: their sister is Marta')]);
  await settle();
  assert.equal(t.asides().length, 1, 'nothing is put in twice');
});

test('a card the engine tells is asked aloud, never put in quietly, and a reply to it cut before its first word leaves it to be asked again', async () => {
  const t = await talking();
  t.begins('r1', 'Hello.');
  t.done();
  await settle();
  const question = item('card-3', 'question', 'tell', 'needs their yes on the screen: "write notes.md"');
  t.talks.tells([question]);
  await settle();
  assert.deepEqual(t.asides(), [], 'a card is told');
  await t.room.at(1000);
  assert.equal(t.told().length, 1);
  t.begins('r2'); // her reply begins, and the student speaks before a word of it
  t.say({ type: 'input_audio_buffer.speech_started', audio_start_ms: 0 });
  t.say({ type: 'response.done', response: { status: 'cancelled' } });
  t.say({ type: 'input_audio_buffer.speech_stopped', audio_end_ms: 1 });
  t.say({ type: 'input_audio_buffer.committed', item_id: 'x', previous_item_id: null });
  t.say({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'Wait, one thing.' });
  t.begins('r3', 'Yes?');
  t.done();
  await t.room.at(2000);
  assert.equal(t.told().length, 2);
  assert.ok(t.told()[1].startsWith(question.text), t.told()[1]);
});

// Where she leads the talk (SKILL.md live.told: asked) the engine keeps an unasked ask_them quiet: the page follows its weight, a question
// too (talk_view.rs Section::weight decides; the page never does).
test('a question the engine keeps quiet goes in as an aside, asking her nothing', async () => {
  const t = await talking();
  t.begins('r1', 'Hello.');
  t.done();
  await settle();
  const before = t.told().length;
  t.talks.tells([item('q9', 'question', 'quiet', 'asks you to ask them: Do they want a break?')]);
  await settle();
  assert.equal(t.asides().length, 1);
  assert.match(t.asides()[0], /Do they want a break/);
  await t.room.at(1000);
  assert.equal(t.told().length, before, 'no reply is asked');
});

test('a tell waits while he speaks and the service has not taken the turn, then goes out once his voice has been gone', async () => {
  const t = await talking();
  t.begins('r1', 'How did that trip go?');
  t.sound(1);
  t.done();
  await t.room.at(2500);
  const before = t.told().length;
  await t.room.mic(0.4, 300);
  t.talks.tells([item('f1', 'found', 'tell', 'their exam is in May, not March.')]);
  await settle();
  await t.room.mic(0.4, 2000);
  assert.equal(t.told().length, before, 'no reply is asked into audio the service has not committed');
  await t.room.mic(0.01, TURN_UNHEARD_MS + 2000);
  assert.equal(t.told().length, before + 1);
  assert.match(t.told().at(-1), /not March/);
});

test('nothing goes in quietly while a reply the page asked for has not begun: after a typed line, at the start', async () => {
  const t = await talking();
  t.talks.tells([item('d1', 'did', 'quiet', 'kept in memory: "a nurse"')]);
  await settle();
  assert.deepEqual(t.asides(), [], 'her opening was asked for and has not begun');
  t.begins('r1', 'Hello, Alex.');
  t.done();
  await settle();
  assert.deepEqual(t.asides(), ['[your text side] kept in memory: "a nurse"']);
  assert.equal(t.talk.typeIn('What is a fig?'), true);
  t.talks.tells([item('d2', 'did', 'quiet', 'kept in memory: "moving to Toronto"')]);
  await settle();
  assert.equal(t.asides().length, 1, 'her answer to the typed line was asked for');
  t.begins('r2', 'A fruit.');
  await settle();
  assert.equal(t.asides().length, 1, 'and is being made');
  t.done();
  await settle();
  assert.equal(t.asides().length, 2);
});

test('the voice gone and asked for again: what of her text side never reached her is told to the new one', async () => {
  const t = await talking();
  t.begins('r1', 'Let us begin.');
  t.sound(3);
  const question = item('card-4', 'question', 'tell', 'needs their yes on the screen: "change notes.md"');
  const fact = item('d1', 'did', 'quiet', 'kept in memory: "a nurse"');
  t.talks.tells([fact, question]);
  await settle();
  assert.deepEqual([t.asides(), t.told()], [[], []], 'her reply is being made, and her voice plays');
  t.talks.ends('failed');
  await settle();
  assert.equal(t.talk.view().state, 'broken');
  await t.talk.again();
  await settle();
  assert.equal(t.talk.view().state, 'live');
  t.talks.tells([fact, question]); // the engine's new talk tells every item anew
  await settle();
  await t.room.at(1000);
  assert.deepEqual(t.asides(), [fact.text]);
  assert.equal(t.told().length, 1);
  assert.ok(t.told()[0].startsWith(question.text), t.told()[0]);
});

// THE LISTENING STEP (live.mjs listeningOf): her call is answered without asking her to go on, the talk pauses with the microphone off, the
// recording plays with its credit; over or stopped, the talk goes on and she is told which. Not to be had: she is told there is none.
const LISTENING = { clip: { file: 'audio/en-general/b1-01.mp3', title: 'Lesson 11: The Big Snow', credit: 'Audio: Voice of America. Public domain.', seconds: 267 },
  hears: JSON.parse(readText('./listen-cases.json')).listening.hears,
  words: { plays: 'IT PLAYS', none: 'NO RECORDING', again: 'IT HAS PLAYED' },
  lines: { none: { tag: '[none]', say: 'SAY NONE' }, heard: { tag: '[ended]', say: 'HEARD IT ALL' }, stopped: { tag: '[stopped]', say: 'THEY STOPPED IT' } } };
async function listeningTalk(openClip, begun = {}) {
  const opened = [];
  const t = await talking({ before: room => {
    globalThis.__lingyuDoor.begin = async () => ({ ok: true, talk: { id: 't1' }, instruction: 'THE INSTRUCTION', tools: [], listening: LISTENING, ...begun });
    room.deps.openClip = async file => { opened.push(file); return openClip(); };
  } });
  t.opened = opened;
  t.outputOf = id => t.sockets.flatMap(s => s.sent).filter(f => f.item && f.item.type === 'function_call_output' && f.item.call_id === id).map(f => f.item.output);
  t.told = text => t.sockets.flatMap(s => s.sent).some(f => JSON.stringify(f).includes(text));
  return t;
}
const fakeClip = (started = true) => { const c = { stops: 0, plays: 0, ended: () => undefined, play: async () => { c.plays++; return started; }, stop() { c.stops++; } }; return c; };

test('the listening step: her call is answered and she waits; the talk pauses while the recording plays with its credit; at its end the talk goes on and she is told', async () => {
  const clip = fakeClip();
  const t = await listeningTalk(() => clip);
  t.begins('r1', "Now, let's listen.");
  t.sound(2);
  t.calls('L', 'play_recording');
  t.done();
  await settle();
  assert.deepEqual(t.outputOf('L'), ['IT PLAYS']);
  assert.notEqual(t.socket().sent[t.socket().sent.length - 1].type, 'response.create', 'she is not asked to go on');
  assert.deepEqual(t.opened, [], 'her "let\'s listen" plays out first: the recording never starts over her voice');
  await t.room.at(2500);
  await settle();
  assert.deepEqual(t.opened, ['audio/en-general/b1-01.mp3']);
  const v = t.talk.view();
  assert.deepEqual([v.state, v.code], ['paused', 'listening']);
  assert.deepEqual(v.listening, { title: LISTENING.clip.title, credit: LISTENING.clip.credit, blocked: false });
  assert.equal(clip.plays, 1);
  assert.ok(!t.told('HEARD IT ALL'));
  clip.ended();
  await settle();
  assert.equal(t.talk.view().state, 'live');
  assert.equal(t.talk.view().listening, null);
  await t.room.at(3000);
  assert.ok(t.told('HEARD IT ALL'), 'she is told it is over, at a quiet moment');
});

test('the listening step: Stop (or Resume) stops it and she is told; a refused autoplay waits for Play; bytes not to be had are no recording', async () => {
  const stopped = fakeClip(false);
  const t = await listeningTalk(() => stopped);
  t.begins('r1', '');
  t.calls('L', 'play_recording');
  t.done();
  await settle();
  assert.equal(t.talk.view().listening.blocked, true, 'the browser would not start it alone: Play is shown');
  t.talk.resume();
  await settle();
  assert.equal(stopped.stops, 1);
  assert.equal(t.talk.view().state, 'live');
  await t.room.at(3000);
  assert.ok(t.told('THEY STOPPED IT'));

  const gone = await listeningTalk(() => null);
  gone.begins('r1', '');
  gone.calls('L', 'play_recording');
  gone.done();
  await settle();
  assert.equal(gone.talk.view().state, 'live');
  await gone.room.at(3000);
  assert.ok(gone.told('SAY NONE'), 'the file is not here after all: she goes on to the practice');
});

// Real voice, 18 lessons of 2026-12-22: she started it herself 0 times of 10, forgot it 3 times, refused it 3 times of 8 when asked.
const says = async (t, id, text, seconds = 2) => { t.begins(id, ''); t.say({ type: 'conversation.item.created', item: { id: 'item-' + id, type: 'message', role: 'assistant' } }); t.say({ type: 'response.audio_transcript.delta', delta: text }); t.sound(seconds); t.done(); await settle(); };
const theySay = async (t, text) => { t.student(text); await settle(); };
const asked = (t, words) => t.sockets.flatMap(s => s.sent).filter(f => f.type === 'response.create' && f.response && f.response.instructions === words).length;

test('the listening step: she announces it and calls nothing: it plays once her voice is out, and once only', async () => {
  const clip = fakeClip();
  const t = await listeningTalk(() => clip);
  await says(t, 'r1', "Good. Now, let's listen.");
  assert.deepEqual(t.opened, [], 'not over her voice');
  await t.room.at(2500);
  await settle();
  assert.equal(clip.plays, 1);
  assert.equal(t.talk.view().code, 'listening');
  clip.ended();
  await settle();
  await t.room.at(5000);
  assert.equal(asked(t, 'HEARD IT ALL'), 1, 'asked for in the reply\'s own instructions');
  assert.deepEqual(t.notes(), [], 'no note');
  assert.ok(t.told('[ended]'), 'the talk holds only the tag');
  await says(t, 'r2', "Now, let's listen.");
  await t.room.at(12000);
  assert.equal(t.opened.length, 1, 'announced again: it has played');
});

test('the listening step: they ask and she puts it off: her voice stops at once, and it plays', async () => {
  const clip = fakeClip();
  const t = await listeningTalk(() => clip);
  await theySay(t, 'Can you play the recording now, please?');
  await says(t, 'r1', 'Not yet. First, answer my question: what will you do if it rains tomorrow?', 6);
  assert.equal(clip.plays, 1, 'not after six seconds of her no');
  assert.deepEqual(t.sockets.flatMap(s => s.sent).filter(f => f.type === 'conversation.item.delete').map(f => f.item_id), ['item-r1'], 'she does not take her no up again');
  assert.ok(!t.told(CUT_TAG));
});

test('the listening step: taught, and she goes on to the practice: it plays first; not when they want none', async () => {
  const lesson = async before => {
    const clip = fakeClip();
    const t = await listeningTalk(() => clip);
    t.begins('r1', 'Use was or were with a verb ending in ing. Clear?');
    t.calls('B', 'write_board', { kind: 'pattern', text: 'was/were + verb-ing' });
    t.done();
    await settle();
    await says(t, 'r1b', 'Clear?');
    await t.room.at(3000);
    await theySay(t, before);
    await says(t, 'r2', "Let's practise. Repeat after me: I was watering the flowers when it flew at me.", 5);
    return clip;
  };
  assert.equal((await lesson('Yes, it is clear.')).plays, 1);
  assert.equal((await lesson('Can we skip the recording?')).plays, 0);
});

for (const takesATurn of [true, false]) {
  test('the listening step: a voice on the microphone as she announces it: never over it; ' + (takesATurn ? 'their turn is answered, nothing plays' : 'no turn came of it, it plays once it is quiet'), async () => {
    const clip = fakeClip();
    const t = await listeningTalk(() => clip);
    await t.room.mic(0.3, 200);
    await says(t, 'r1', "Now, let's listen.");
    assert.equal(clip.plays, 0);
    if (takesATurn) {
      await theySay(t, 'Wait, I have a question.');
      await says(t, 'r2', 'Yes, what is it?');
    }
    await t.room.mic(0.0001, 12000);
    await settle();
    assert.equal(clip.plays, takesATurn ? 0 : 1);
  });
}

test('the listening step: a call right after it ended, nobody having asked, plays nothing (it played twice, 2026-12-22)', async () => {
  const clip = fakeClip();
  const t = await listeningTalk(() => clip);
  await says(t, 'r1', "Now, let's listen.");
  await t.room.at(2500);
  clip.ended();
  await settle();
  await t.room.at(5000);
  t.begins('r2', '');
  t.calls('L', 'play_recording');
  t.done();
  await settle();
  assert.deepEqual(t.outputOf('L'), ['IT HAS PLAYED']);
  assert.equal(t.opened.length, 1);
  assert.equal(t.socket().sent.at(-1).type, 'response.create', 'and she goes on');
});

test('next_unit before they tried anything is not taken: today\'s unit stays (real voice, 2026-12-22, at "Yes, I\'m ready.")', async () => {
  const t = await listeningTalk(() => fakeClip(), { next_unit: { band: 'B1', number: 2, total: 8, point: 'P', after: 2, early: 'NOT YET', card: 'CARD' } });
  await theySay(t, 'Hi Ling. Yes, I am ready.');
  t.begins('r1', '');
  t.calls('N', 'next_unit');
  t.done();
  await settle();
  assert.deepEqual(t.outputOf('N'), ['NOT YET']);
  await theySay(t, 'I have visited Rome. I went there in May.');
  t.begins('r2', '');
  t.calls('M', 'next_unit');
  t.done();
  await settle();
  assert.deepEqual(t.outputOf('M'), ['CARD']);
});

test('with no listening step in the lesson, play_recording is refused like any page tool that cannot be done', async () => {
  const t = await talking();
  t.begins('r1', '');
  t.calls('L', 'play_recording');
  t.done();
  await settle();
  assert.deepEqual(t.answersTo('L'), [{ ok: false }]);
  assert.equal(t.talk.view().state, 'live');
});
