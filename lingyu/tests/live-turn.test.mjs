// The student speaks over her (scripts/live.js, "she is cut off"), on a scripted Qwen service and time the test moves: what becomes of
// the sound she had left, of the service's own reply to a "yes", of the lines, of the clip of the student's turn, and what she is told.
// The phone runs the same cases in test/lingyu_live_turn_test.dart (linggen-mobile).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLive, createRoom, tick } from './live-node.mjs';
import { cutText, CUT_TAG, pageStopsHer } from '../scripts/live.mjs';

const { createLiveTalk } = await loadLive();

// ---- a talk ---------------------------------------------------------------------------------------------------
const WORDS = 'Bread needs flour and water. Then it needs salt and yeast. Then it rests. Then it is baked in a hot oven. Then it cools down.'; // 12 s of her
async function talking() {
  const socket = { readyState: 1, sent: [], send(text) { this.sent.push(JSON.parse(text)); }, close() {} };
  const room = createRoom({ openSocket: () => { queueMicrotask(() => { socket.onopen(); say({ type: 'session.created' }); say({ type: 'session.updated' }); }); return socket; } });
  const say = frame => socket.onmessage({ data: JSON.stringify(frame) });
  const talk = createLiveTalk({ language: 'en', scene: 'free_talk', talkSession: 'c' }, room.deps);
  await talk.start();
  const t = { room, say, talk, socket };
  // What the page sent since the last look, the microphone aside: each frame in a few words.
  let seen = 0;
  t.sent = () => {
    const out = socket.sent.slice(seen).filter(f => f.type !== 'input_audio_buffer.append').map(f => {
      if (f.type === 'conversation.item.delete') return 'delete ' + f.item_id;
      if (f.type !== 'conversation.item.create') return f.type;
      if (f.item.type === 'function_call_output') return 'answer ' + f.item.call_id;
      const text = f.item.content[0].text;
      const card = /\((card-\w+)\)/.exec(text); // a card of her text side's, told to her to ask
      if (card) return 'card ' + card[1];
      return (text.startsWith(CUT_TAG) ? 'told' : 'text ' + text) + (f.previous_item_id ? ' after ' + f.previous_item_id : '');
    });
    seen = socket.sent.length;
    return out;
  };
  t.told = () => socket.sent.filter(f => f.item && f.item.content && f.item.content[0].text.startsWith(CUT_TAG)).map(f => f.item.content[0].text).pop();
  // Her sound: each 100 ms holds its own number, so a test can tell where in a reply a piece is from.
  const voice = (from, seconds, base) => { const b = Buffer.alloc(Math.round(seconds * 24000) * 2); for (let i = 0; i < b.length / 2; i++) b.writeInt16LE(base + Math.floor(from * 10 + i / 2400), 2 * i); return b.toString('base64'); };
  t.begins = (id, text) => { say({ type: 'response.created', response: { id } }); say({ type: 'conversation.item.created', item: { id, type: 'message', role: 'assistant' } }); say({ type: 'response.audio_transcript.delta', delta: text }); };
  t.sound = (seconds, base, from = 0) => { for (let at = from; at < seconds - 1e-9; at += 0.4) say({ type: 'response.audio.delta', delta: voice(at, Math.min(0.4, seconds - at), base) }); };
  t.done = (status = 'completed') => say({ type: 'response.done', response: { status, usage: { input_tokens: 1, output_tokens: 1 } } });
  t.reply = (id, text, seconds, base) => { t.begins(id, text); t.sound(seconds, base); t.done(); };
  t.starts = atMs => say({ type: 'input_audio_buffer.speech_started', audio_start_ms: atMs, item_id: 'his' });
  t.taken = after => { say({ type: 'input_audio_buffer.speech_stopped', audio_end_ms: 1 }); say({ type: 'input_audio_buffer.committed', item_id: 'his', previous_item_id: after }); };
  t.caption = text => say({ type: 'conversation.item.input_audio_transcription.completed', transcript: text });
  // The numbers of what is heard of her from now on, in the order it plays.
  t.heardFromNow = () => { const now = room.deps.now() / 1000; return room.played.filter(p => p.until > now + 1e-9).sort((a, b) => a.when - b.when).map(p => Math.round(p.data[0] * 32768)); };
  t.lines = async () => { for (let i = 0; i < 20; i++) await tick(); return room.door.lines.map(l => l.who + ': ' + l.text); };
  t.sent();
  return t;
}
// She explains for 12 s (it is all here after a moment); 5 s of it were heard.
async function explaining() {
  const t = await talking();
  t.reply('hers', WORDS, 12, 1000);
  await t.room.at(5050);
  return t;
}

test('"Yes" over her: she goes on with the sound she had, from where it stopped; the service\'s reply to it is never heard and is taken out; the word is no line', async () => {
  const t = await explaining();
  t.starts(3000);
  assert.deepEqual(t.heardFromNow(), [], 'her voice stopped');
  assert.equal(t.talk.view().captions.ling, 'Bread needs flour and water. Then it needs salt…');
  t.taken('hers');
  t.reply('stray', 'Good. What else?', 2, 5000);
  t.caption('Yes. ');
  const on = t.heardFromNow();
  assert.ok(on[0] <= 1050 && on[0] >= 1042, 'from a few tenths before where it stopped: ' + on[0]);
  assert.ok(on.every(n => n < 1120) && on[on.length - 1] >= 1116, 'to the end of it, and nothing of the stray reply');
  assert.deepEqual(t.sent(), ['response.cancel', 'delete stray'], 'nobody is told of anything: nothing happened');
  assert.equal(t.talk.view().captions.ling, WORDS);
  await t.room.at(20000);
  assert.deepEqual(t.sent(), [], 'no answer is missed');
  // The next turn: both lines whole, the "yes" in neither.
  t.starts(26000);
  t.taken('hers');
  t.begins('next', 'You are welcome.');
  t.caption('Thank you, that was clear.');
  t.done();
  await t.talk.end();
  assert.deepEqual(await t.lines(), ['ling: ' + WORDS, 'student: Thank you, that was clear.', 'ling: You are welcome.']);
});

test('the caption may come before that reply begins, or while it is being made: it is let go all the same, with what it wrote', async () => {
  const t = await explaining();
  t.starts(3000);
  t.taken('hers');
  t.caption('Okay.');
  assert.ok(t.heardFromNow().length > 0, 'she goes on at once');
  t.begins('stray', 'Shall we');
  t.say({ type: 'conversation.item.created', item: { id: 'call', type: 'function_call' } });
  t.say({ type: 'response.function_call_arguments.done', call_id: 'c1', name: 'write_board', arguments: '{"kind":"example","text":"stray"}' });
  t.sound(1, 5000);
  t.done('cancelled');
  assert.deepEqual(t.sent(), ['response.cancel', 'delete stray', 'delete call']);
  assert.deepEqual(t.talk.view().board, []);
  assert.ok(t.heardFromNow().length > 0 && t.heardFromNow().every(n => n < 1120), 'the end of the stray reply does not stop her');
});

test('a question over her: the reply to it stands, she is told in front of his words what was not heard, and her line is what was heard', async () => {
  const t = await explaining();
  t.starts(3000);
  t.taken('hers');
  t.begins('answer', 'Yeast makes it rise.');
  t.sound(2, 5000);
  assert.deepEqual(t.heardFromNow(), [], 'her answer waits for the caption, a moment');
  t.caption('Wait, what is yeast?');
  assert.deepEqual(t.sent(), ['told after hers']);
  assert.equal(t.told(), cutText('Bread needs flour and water. Then it needs salt', 'and yeast. Then it rests. Then it is baked in a hot oven. Then it cools down.'));
  t.done();
  assert.ok(t.heardFromNow().every(n => n >= 5000) && t.heardFromNow().length === 5);
  await t.room.at(2500);
  await t.talk.end();
  assert.deepEqual(await t.lines(), ['ling: Bread needs flour and water. Then it needs salt…', 'student: Wait, what is yeast?', 'ling: Yeast makes it rise.']);
});

test('no caption comes: her reply is taken up after a second', async () => {
  const t = await explaining();
  t.starts(3000);
  t.taken('hers');
  t.reply('answer', 'Yes?', 1, 5000);
  await t.room.at(900);
  assert.deepEqual(t.heardFromNow(), []);
  await t.room.at(200);
  assert.equal(t.heardFromNow()[0], 5000);
  assert.deepEqual(t.sent(), ['told after hers']);
});

test('he goes on before it is decided: it was a turn, and the next one is his too', async () => {
  const t = await explaining();
  t.starts(3000);
  t.taken('hers');
  t.begins('answer', 'Good. What');
  t.done('cancelled');
  t.starts(5500);
  assert.deepEqual(t.sent(), ['told after hers']);
  t.taken('answer');
  t.caption('Yes. But why salt?'); // a reply cut while being made waits for its caption too: a turn
  t.reply('second', 'For the taste.', 2, 7000);
  assert.ok(t.heardFromNow().every(n => n >= 7000) && t.heardFromNow().length > 0);
});

test('a turn the service took back: she goes on with what she had; cut while it was being made she is told and asked; a noise while nobody owes anything is nothing', async () => {
  const took = t => t.say({ type: 'input_audio_buffer.speech_stopped', audio_end_ms: 1, reason: 'turn_invalid' });
  const t = await explaining();
  t.starts(3000);
  took(t);
  assert.ok(t.heardFromNow()[0] <= 1050);
  assert.deepEqual(t.sent(), []);
  await t.room.at(20000);
  t.starts(26000);
  took(t);
  await t.room.at(20000);
  assert.deepEqual(t.sent(), [], 'silence over silence');

  const m = await talking();
  m.begins('hers', WORDS);
  m.sound(1.2, 1000);
  await m.room.at(1000);
  m.done('cancelled');
  m.starts(0);
  took(m);
  await m.room.at(10);
  assert.deepEqual(m.sent(), ['told', 'response.create'], 'the rest was never made: she is asked for it');
  m.reply('on', 'and water.', 2, 5000);
  assert.ok(m.heardFromNow().length > 0);
  await m.room.at(20000);
  assert.deepEqual(m.sent(), [], 'once');
});

test('a turn taken and not answered, then a noise taken back: she is asked for the answer at once; a taken turn alone still gets its nudge after 5 s', async () => {
  const t = await talking();
  t.starts(0);
  t.taken(null);
  await t.room.at(1000);
  t.starts(2000);
  t.say({ type: 'input_audio_buffer.speech_stopped', audio_end_ms: 1, reason: 'turn_invalid' });
  await t.room.at(10);
  assert.deepEqual(t.sent(), ['response.create']);
  t.reply('late', 'Here I am.', 1, 5000);
  await t.room.at(2000);
  t.starts(5000);
  t.taken('late');
  await t.room.at(4900);
  assert.deepEqual(t.sent(), []);
  await t.room.at(200);
  assert.deepEqual(t.sent(), ['response.create']);
});

test('a filler the service dropped (no turn at all): she is not stopped, nothing is sent, nothing is asked for', async () => {
  const t = await explaining();
  t.say({ type: 'conversation.item.ambient_audio_transcription.completed', item_id: 'x', transcript: '嗯。' });
  assert.ok(t.heardFromNow().length > 0);
  await t.room.at(30000);
  assert.deepEqual(t.sent(), []);
});

test('he answers in her last second: nothing was cut, the answer goes its usual way', async () => {
  const t = await explaining();
  await t.room.at(6300);
  t.starts(3000);
  t.taken('hers');
  t.reply('answer', 'Good.', 1, 5000);
  assert.deepEqual(t.sent(), []);
  assert.equal(t.talk.view().captions.ling, 'Good.');
  assert.equal(t.heardFromNow()[0], 5000, 'and does not wait for the caption');
});

// The service says late that the student began (1 to 4 s): the clip must hold the first word, and nothing of before it.
test('the clip of a turn begins at its first word, however late the service says so: while she speaks, and begun in her last second', async () => {
  const t = await talking();
  t.reply('hers', WORDS, 12, 1000);
  await t.room.mic(0.01, 4000); // she speaks, the room
  await t.room.mic(0.5, 3600); // his words, over her
  t.starts(4000);
  await t.room.mic(0.5, 400);
  t.taken('hers');
  t.reply('answer', 'Yes?', 3, 5000);
  t.caption('No, wait, what is yeast?');
  await t.room.mic(0.01, 2500); // she answers; he begins in her last half second
  await t.room.mic(0.4, 2000);
  t.starts(10500);
  t.taken('answer');
  t.reply('last', 'Good.', 1, 6000);
  t.caption('I see, so it is alive.');
  await t.talk.end();
  await t.lines();
  const [first, second] = t.room.heardClips;
  assert.equal(first.length, 4 * 16000, 'four seconds');
  assert.ok(first.every(v => v > 10000), 'all of them his');
  assert.equal(second.length, 2 * 16000);
  assert.ok(second.every(v => v > 10000));
});

test('a typed line while she speaks: she is told, then the line; what still comes of the old reply is not heard, the new one is', async () => {
  const t = await talking();
  t.begins('hers', WORDS);
  t.sound(6, 1000);
  await t.room.at(2000);
  assert.equal(t.talk.typeIn('What is yeast?'), true);
  assert.deepEqual(t.sent(), ['told', 'response.cancel', 'text What is yeast?', 'response.create']);
  t.sound(7, 1000, 6); // on its way when she was stopped
  assert.deepEqual(t.heardFromNow(), []);
  t.done('cancelled');
  t.reply('answer', 'It makes bread rise.', 2, 5000);
  assert.equal(t.heardFromNow()[0], 5000);
  await t.room.at(2500);
  await t.talk.end();
  const lines = await t.lines();
  assert.match(lines[0], /^ling: Bread.*…$/);
  assert.deepEqual(lines.slice(1), ['student: What is yeast?', 'ling: It makes bread rise.']);
});

test('between two parts of one reply (her tool is answered): all she said was heard, so nothing is told and the line is whole', async () => {
  const t = await talking();
  t.begins('hers', 'Look at the board.');
  t.sound(2, 1000);
  t.say({ type: 'response.function_call_arguments.done', call_id: 'c1', name: 'write_board', arguments: '{"kind":"pattern","text":"enjoy + -ing"}' });
  t.done();
  assert.deepEqual(t.sent(), ['answer c1', 'response.create']);
  await t.room.at(2500);
  t.starts(1000);
  t.taken('hers');
  t.reply('answer', 'Good.', 1, 5000);
  t.caption('I enjoy cooking.');
  assert.deepEqual(t.sent(), []);
  await t.room.at(2000);
  await t.talk.end();
  assert.deepEqual(await t.lines(), ['ling: Look at the board.', 'student: I enjoy cooking.', 'ling: Good.']);
});

test('a typed line while her next part is asked for and not begun: that part is let go, and stopped once only', async () => {
  const t = await talking();
  t.begins('hers', 'Look at the board.');
  t.sound(2, 1000);
  t.say({ type: 'response.function_call_arguments.done', call_id: 'c1', name: 'write_board', arguments: '{"kind":"pattern","text":"enjoy + -ing"}' });
  t.done();
  await t.room.at(2500);
  t.sent();
  t.talk.typeIn('What is yeast?');
  t.begins('part', 'And');
  t.done('cancelled');
  t.reply('answer', 'It makes bread rise.', 2, 5000);
  assert.deepEqual(t.sent(), ['response.cancel', 'text What is yeast?', 'response.create', 'delete part']);
  assert.equal(t.heardFromNow()[0], 5000);
  await t.talk.end();
});

test('the service never began a reply to the "yes" (it misses 1 in 80): the next typed line is answered, not let go', async () => {
  const t = await explaining();
  t.starts(3000);
  t.taken('hers');
  t.caption('Yes.');
  await t.room.at(20000);
  t.talk.typeIn('What is yeast?');
  t.reply('answer', 'It makes bread rise.', 2, 5000);
  assert.deepEqual(t.sent(), ['text What is yeast?', 'response.create']);
  assert.equal(t.heardFromNow()[0], 5000);
  await t.talk.end();
});

test('the line drops while she speaks: the talk so far says only what was heard', async () => {
  const t = await explaining();
  t.socket.onclose();
  await t.lines();
  assert.equal(t.room.door.resumes, 1);
  assert.deepEqual(await t.lines(), ['ling: Bread needs flour and water. Then it needs salt…']);
});

test('a short reply is over before the caption of the turn it answers: that turn keeps its clip and its place before her line', async () => {
  const t = await talking();
  await t.room.mic(0.5, 1000);
  t.starts(0);
  t.taken(null);
  t.reply('answer', 'Good.', 0.8, 5000);
  t.caption('I slept well.');
  await t.room.at(2000);
  t.starts(1000);
  t.taken('answer');
  t.reply('next', 'I see.', 0.8, 6000);
  t.caption('And then I ate.');
  await t.room.at(2000);
  await t.talk.end();
  assert.deepEqual(await t.lines(), ['student: clip 1', 'ling: Good.', 'student: And then I ate.', 'ling: I see.']);
  assert.equal(t.room.heardClips[0].length, 16000);
});

// ---- they speak over her: the page stops her itself (scripts/live.js, "they speak over her") ----------------------------------
// The service says so 1 to 2.4 s late, or not at all for a short word: her sound stops on this Mac's own microphone. The phone runs the
// same cases in test/lingyu_live_turn_test.dart.
const ROOM = 0.001;
const HIS = 0.3;

test('he speaks over her: her sound stops at his fifth piece of voice (500 ms), before the service says a thing; his turn is then answered as any cut', async () => {
  const t = await explaining();
  await t.room.mic(ROOM, 300);
  await t.room.mic(HIS, 400);
  assert.ok(t.heardFromNow().length > 0, '400 ms of his voice: she still speaks');
  await t.room.mic(HIS, 100);
  assert.deepEqual(t.heardFromNow(), [], '500 ms: her voice stopped');
  assert.equal(t.talk.view().speaking, false);
  assert.match(t.talk.view().captions.ling, /^Bread needs .*…$/);
  assert.deepEqual(t.sent(), [], 'her reply was all made: nothing to stop at the service');
  assert.equal(t.room.logs.filter(l => l.startsWith('they spoke over her')).length, 1);
  await t.room.mic(HIS, 1000);
  t.starts(5400);
  await t.room.mic(ROOM, 600);
  t.taken('hers');
  t.reply('answer', 'Sorry. Bread needs four things.', 2, 5000);
  t.caption('Sorry, I did not understand.');
  assert.deepEqual(t.sent(), ['told after hers'], 'she is told where her voice stopped, before his turn');
  assert.equal(t.heardFromNow()[0], 5000, 'her answer is heard');
  await t.room.at(5000);
  assert.deepEqual(t.sent(), [], 'nothing more: no "she heard no turn"');
});

test('a short sound over her (a 嗯, 300 ms; a "yes", 400 ms) or a voice under the room\'s floor does not stop her', async () => {
  const t = await explaining();
  await t.room.mic(ROOM, 300);
  await t.room.mic(HIS, 300);
  await t.room.mic(ROOM, 500);
  await t.room.mic(HIS, 400);
  await t.room.mic(ROOM, 500);
  await t.room.mic(0.009, 1000);
  assert.ok(t.heardFromNow().length > 0, 'she still speaks');
  assert.equal(t.talk.view().speaking, true);
  assert.deepEqual(t.room.logs.filter(l => l.startsWith('they spoke over her')), []);
});

test('spoken over while her reply is still being made: she only pauses; a line typed then stops it at the service once, before the line', async () => {
  const t = await talking();
  t.begins('hers', WORDS);
  t.sound(4, 1000);
  await t.room.mic(ROOM, 1000);
  await t.room.mic(HIS, 500);
  assert.equal(t.talk.view().speaking, false, 'her sound stops at once');
  assert.deepEqual(t.sent(), [], 'nothing is stopped at the service on a level alone');
  assert.ok(t.room.logs.filter(l => l.startsWith('they spoke over her'))[0].includes('her reply still being made: held'));
  t.sound(8, 1000, 4); // her reply goes on coming: held
  assert.deepEqual(t.heardFromNow(), []);
  assert.equal(t.talk.typeIn('What is yeast?'), true);
  assert.deepEqual(t.sent(), ['response.cancel', 'told', 'text What is yeast?', 'response.create']);
  t.done('cancelled'); // the end of the held reply: let go
  t.reply('answer', 'It makes bread rise.', 2, 5000);
  assert.deepEqual(t.sent(), []);
  assert.equal(t.heardFromNow()[0], 5000);
  await t.room.at(2500);
  await t.talk.end();
  assert.deepEqual(await t.lines(), ['ling: Bread…', 'student: What is yeast?', 'ling: It makes bread rise.']);
});

test('the service says nothing of a turn (it drops a short word): 4 s after his last voice she goes on from where she stopped', async () => {
  const t = await explaining();
  await t.room.mic(HIS, 600); // a long "okay"
  assert.deepEqual(t.heardFromNow(), []);
  await t.room.mic(ROOM, 3900);
  assert.deepEqual(t.heardFromNow(), [], 'the service is given its time');
  await t.room.mic(ROOM, 200);
  const on = t.heardFromNow();
  assert.ok(on.length > 0 && on[0] >= 1040 && on[0] <= 1060, 'from where it stopped: ' + on[0]);
  assert.ok(on[on.length - 1] >= 1116, 'to its end');
  assert.deepEqual(t.sent(), [], 'nobody is told of anything: nothing happened');
  assert.equal(t.talk.view().captions.ling, WORDS);
});

test('once the service said he began, its verdict is waited for (a pause inside his turn is no end), at most 10 s', async () => {
  const t = await explaining();
  await t.room.mic(HIS, 800);
  t.starts(5000);
  await t.room.mic(ROOM, 6000); // he thinks
  assert.deepEqual(t.heardFromNow(), [], 'she does not go on in his pause');
  await t.room.mic(HIS, 800);
  t.taken('hers');
  t.reply('answer', 'Yeast makes bread rise.', 2, 5000);
  t.caption('So what is yeast?');
  assert.deepEqual(t.sent(), ['told after hers']);
  assert.equal(t.heardFromNow()[0], 5000);
  const u = await explaining();
  await u.room.mic(HIS, 800);
  u.starts(5000); // a start it never closes
  await u.room.mic(ROOM, 9900);
  assert.deepEqual(u.heardFromNow(), []);
  await u.room.mic(ROOM, 200);
  assert.ok(u.heardFromNow().length > 0, 'she goes on');
});

test('the service speaks after the wait: she is stopped again, and his turn is answered with where she stopped', async () => {
  const t = await explaining();
  await t.room.mic(HIS, 600);
  await t.room.mic(ROOM, 4100);
  assert.ok(t.heardFromNow().length > 0, 'she went on');
  t.starts(5000);
  assert.deepEqual(t.heardFromNow(), [], 'its own cut stops her');
  t.taken('hers');
  t.reply('answer', 'Yeast is alive.', 2, 5000);
  t.caption('What is yeast?');
  assert.deepEqual(t.sent(), ['told after hers']);
  assert.equal(t.heardFromNow()[0], 5000);
});

test('a voice the service never takes for a turn (her own echo, on a speaker) stops her once, never in a loop, until it takes one', async () => {
  const t = await explaining();
  await t.room.mic(0.1, 600);
  await t.room.mic(ROOM, 4100);
  for (let i = 0; i < 3; i++) { await t.room.mic(0.1, 600); await t.room.mic(ROOM, 300); }
  assert.ok(t.heardFromNow().length > 0, 'she speaks on');
  assert.equal(t.room.logs.filter(l => l.startsWith('they spoke over her')).length, 1);
  assert.equal(t.room.logs.filter(l => l.startsWith('the service heard no turn')).length, 1);
  t.starts(9000); // the service hears him and takes his turn: his voice stops her again from then on
  t.taken('hers');
  t.reply('answer', 'Yes?', 1, 5000);
  t.caption('Sorry, one question.');
  await t.room.at(1500);
  t.reply('more', 'Bread needs flour and water. Then it needs salt and yeast.', 5, 6000);
  await t.room.mic(HIS, 500);
  assert.deepEqual(t.heardFromNow(), []);
  assert.equal(t.room.logs.filter(l => l.startsWith('they spoke over her')).length, 2);
});

test('a service that says so in time stops her itself: the page never does', () => {
  assert.equal(pageStopsHer('alibaba'), true);
  assert.equal(pageStopsHer('google'), false);
});

// ---- her own voice come back (Hanli 2026-12-21, on the phone: 「ling先开口了. 但好像被我调音量给打断了」) -----------------------------
// Measured on his phone: her echo at 0.037 over a floor of 0.003 stopped her opening line; the service then took it for his turn,
// captioned in her own words. The phone runs the same cases in test/lingyu_live_turn_test.dart.
const QUIET = 0.003;
const ECHO = 0.037;

test('her own voice over her opening line, the echo canceller still learning her: she is not stopped; he, loud, still is at once', async () => {
  const t = await talking();
  t.reply('hers', WORDS, 12, 1000);
  await t.room.mic(QUIET, 1000);
  await t.room.mic(ECHO, 1500);
  assert.ok(t.heardFromNow().length > 0, 'her echo does not stop her');
  assert.deepEqual(t.room.logs.filter(l => l.startsWith('they spoke over her')), []);
  await t.room.mic(HIS, 500);
  assert.deepEqual(t.heardFromNow(), [], 'his voice does, at once');
});

test('a turn in her own words stops her: she goes on from where she stopped, it is no line, and her echo over the rest does not stop her again', async () => {
  const t = await talking();
  t.reply('hers', WORDS, 12, 1000);
  await t.room.mic(QUIET, 3100); // the canceller heard her 3 s
  await t.room.mic(ECHO, 500);
  assert.deepEqual(t.heardFromNow(), [], 'her echo stopped her');
  await t.room.mic(QUIET, 300);
  t.starts(3000);
  t.taken('hers');
  t.reply('stray', 'Yes, flour and water.', 2, 5000);
  t.caption('Flour and water.');
  assert.equal(t.room.logs.filter(l => l.startsWith('their turn was her own voice come back')).length, 1);
  const on = t.heardFromNow();
  assert.ok(on[0] >= 1020 && on[0] <= 1036, 'from a few tenths before where it stopped: ' + on[0]);
  assert.ok(on.every(n => n < 1120) && on[on.length - 1] >= 1116, 'to the end of it, and nothing of the stray reply');
  assert.deepEqual(t.sent(), ['response.cancel', 'delete stray'], 'nobody is told of anything: nothing happened');
  assert.equal(t.talk.view().captions.ling, WORDS);
  await t.room.mic(ECHO, 2000);
  assert.ok(t.heardFromNow().length > 0, 'the canceller is given time to learn her again');
  await t.room.at(9000);
  await t.talk.end();
  assert.deepEqual(await t.lines(), ['ling: ' + WORDS]);
});

test('he says her line along with her and goes on once she stopped: his turn, answered', async () => {
  const t = await talking();
  t.reply('hers', WORDS, 12, 1000);
  await t.room.mic(QUIET, 3100);
  await t.room.mic(HIS, 500);
  assert.deepEqual(t.heardFromNow(), [], 'his voice stopped her');
  await t.room.mic(HIS, 1000); // he goes on
  await t.room.mic(QUIET, 300);
  t.starts(3000);
  t.taken('hers');
  t.reply('answer', 'Yes, flour and water.', 2, 5000);
  t.caption('Bread needs flour and water.');
  assert.deepEqual(t.room.logs.filter(l => l.startsWith('their turn was her own voice come back')), []);
  assert.deepEqual(t.sent(), ['told after hers']);
  assert.equal(t.heardFromNow()[0], 5000);  await t.room.at(2500);
  await t.talk.end();
  assert.deepEqual(await t.lines(), ['ling: Bread needs flour and water. Then…', 'student: clip 1', 'ling: Yes, flour and water.']);
});

test('the service cuts her for her own voice (the bar held on this Mac): she goes on, each time', async () => {
  const t = await talking();
  t.reply('hers', WORDS, 12, 1000);
  await t.room.mic(QUIET, 1000);
  await t.room.mic(ECHO, 1000);
  assert.ok(t.heardFromNow().length > 0);
  t.starts(1000);
  assert.deepEqual(t.heardFromNow(), [], 'its own cut');
  t.taken('hers');
  t.reply('stray', 'Flour?', 1, 5000);
  t.caption('Bread needs flour.');
  assert.ok(t.heardFromNow().length > 0, 'she goes on');
  await t.room.mic(ECHO, 1000);
  t.starts(3000);
  t.taken('hers');
  t.reply('stray2', 'And?', 1, 6000);
  t.caption('needs flour and');
  assert.ok(t.heardFromNow().length > 0, 'she goes on again');
  assert.equal(t.room.logs.filter(l => l.startsWith('their turn was her own voice come back')).length, 2);
  assert.deepEqual(t.sent(), ['response.cancel', 'delete stray', 'response.cancel', 'delete stray2']);
  await t.room.at(12000);
  await t.talk.end();
  assert.deepEqual(await t.lines(), ['ling: ' + WORDS]);
});

test('the same words after her line was over are his turn: answered', async () => {
  const t = await talking();
  t.reply('hers', 'Say it after me: I would like a coffee, please.', 3, 1000);
  await t.room.mic(QUIET, 3500);
  t.starts(3500);
  t.taken('hers');
  t.caption('I would like a coffee, please.');
  t.reply('answer', 'Good.', 1, 5000);
  assert.equal(t.heardFromNow()[0], 5000);
  await t.room.at(1500);
  await t.talk.end();
  assert.deepEqual(await t.lines(), ['ling: Say it after me: I would like a coffee, please.', 'student: I would like a coffee, please.', 'ling: Good.']);
});

test('one log line per reply to his spoken turn: from his last voice, when the service took it, to her first sound', async () => {
  const t = await talking();
  await t.room.mic(HIS, 1000);
  await t.room.mic(ROOM, 800);
  t.starts(0);
  t.taken(null);
  await t.room.at(400);
  t.reply('answer', 'Good. And then?', 2, 5000);
  t.caption('I slept well.');
  await t.room.at(3000);
  t.say({ type: 'response.created', response: { id: 'again' } }); // a reply nobody's turn asked for writes nothing
  t.sound(1, 6000);
  t.done();
  assert.deepEqual(t.room.logs.filter(l => l.startsWith('turn:')), ['turn: their voice ended, taken +800 ms, first sound +1200 ms']);
});

// ---- recorded and shared: tests/live-frames/alibaba.json `held` (the phone runs the same, test/lingyu_live_turn_test.dart) ----------
// The page's own ear stopped her while her reply was still being made: a pause, and what was said decides (scripts/live.js, "they speak
// over her" and "she is cut off").
const HELD = JSON.parse(readFileSync(new URL('./live-frames/alibaba.json', import.meta.url), 'utf8')).held;
async function step(t, [what, ...a]) {
  const why = JSON.stringify([what, ...a]);
  switch (what) {
    case 'begins': return t.begins(a[0], a[1]);
    case 'sound': return t.sound(a[0], a[1], a[2] ?? 0);
    case 'done': return t.done(a[0]);
    case 'reply': return t.reply(a[0], a[1], a[2], a[3]);
    case 'mic': return t.room.mic(a[0], a[1]);
    case 'starts': return t.starts(a[0]);
    case 'taken': return t.taken(a[0]);
    case 'took_back': return t.say({ type: 'input_audio_buffer.speech_stopped', audio_end_ms: 1, reason: 'turn_invalid' });
    case 'caption': return t.caption(a[0]);
    case 'at': return t.room.at(a[0]);
    case 'calls': return t.say({ type: 'response.function_call_arguments.done', call_id: a[0], name: a[1], arguments: JSON.stringify(a[2]) });
    case 'card': t.room.talks.tells([{ id: a[0], section: 'question', weight: 'tell', text: a[1] }]); return tick();
    case 'card_closed': t.room.talks.closesCard(a[0]); return tick();
    case 'end': return t.talk.end();
    case 'speaking': return assert.equal(t.talk.view().speaking, a[0], why);
    case 'sent': return assert.deepEqual(t.sent(), a[0], why);
    case 'plays': {
      const on = t.heardFromNow();
      assert.ok(on[0] >= a[0] && on[0] <= a[1], why + ': ' + on[0]);
      return assert.ok(on[on.length - 1] >= a[2], why + ': ' + on[on.length - 1]);
    }
    case 'told': return assert.equal(t.told(), cutText(a[0], a[1]), why);
    case 'lines': return assert.deepEqual(await t.lines(), a[0], why);
    case 'her_lines': return assert.deepEqual((await t.lines()).filter(l => l.startsWith('ling: ')).map(l => l.slice(6)), a[0], why);
    default: throw new Error('a step this runner does not know: ' + why);
  }
}
for (const c of HELD) {
  test('held: ' + c.name, async () => {
    const t = await talking();
    for (const s of c.steps) await step(t, s);
  });
}

test('LOCK: her reply is stopped at the service in one place, never by the page\'s own ear: only after a verdict, the student\'s act, or a reply let go', () => {
  // scripts/live.js stopAtService holds the one send of live.mjs stopFrames; it is called by letHeldGo (her held reply ends: a verdict or
  // the student's act), turnTo (the student's act) and letGo (a reply let go). The pause (spokeOver) and the service's own cut send
  // nothing. (stopHer reads stopFrames(provider).length only to know whether the service can be stopped.) A second sender, or a stop on
  // a level alone, fails here.
  const source = readFileSync(new URL('../scripts/live.js', import.meta.url), 'utf8');
  assert.equal((source.match(/sendAll\(socket, stopFrames\(provider\)\)/g) || []).length, 1, 'stopFrames is sent only inside stopAtService');
  const callers = [...source.matchAll(/\n {2,4}(?:function |async function )?(\w+)\([^\n]*\{\n(?:(?!\n {2,4}\}\n)[\s\S])*?stopAtService\(\)/g)].map(m => m[1]);
  assert.deepEqual(callers.sort(), ['letGo', 'letHeldGo', 'turnTo']);
  const pause = source.match(/function spokeOver\([\s\S]*?\n {2}\}/)[0];
  assert.ok(!pause.includes('sendAll'), 'the pause sends nothing');
});

test('LOCK: her player is cut in one place, so what was not heard is always known', () => {
  assert.equal((readFileSync(new URL('../scripts/live.js', import.meta.url), 'utf8').match(/player\.cut\(\)/g) || []).length, 1);
});
