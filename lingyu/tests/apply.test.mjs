import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apply, stageOf, closeTalk, talkState, VERBS, SENTENCE_VERBS, STAGES, TRIES, MIN_STUDENT_LINES, IDLE_MINUTES, GAP_CAP_MINUTES } from '../scripts/apply.mjs';
import { view, merge, isVerbatim } from '../core/index.mjs';
import { setPath } from '../core/test/support.mjs';
import { makeWorld, playTalk, talkRows, jsonl, sessionFixtures, analysisFixtures, readJson } from './support.mjs';

const fixtures = sessionFixtures();
const byId = id => fixtures.find(f => f.id === id);
const studentTexts = f => f.lines.filter(l => l.who === 'student').map(l => l.text);

// ---- Begin and End, six talks -------------------------------------------------------------------------
for (const f of fixtures) {
  test('talk ' + f.id + ': Begin then End records the fixture lines and sane minutes, and nothing else', () => {
    const world = makeWorld();
    const { begin, end, session } = playTalk(world, f);
    assert.equal(begin.ok, true);
    assert.deepEqual(begin.talk, { id: session, language: f.language, scene: 'daily_life', started: f.started });
    assert.equal(end.ok, true);
    assert.equal(end.student_lines, studentTexts(f).length);
    const record = world.records.find(r => r.kind === 'session');
    assert.deepEqual(record.lines, f.lines, 'the lines are the chat rows of the talk, in order, and only those');
    assert.equal(record.id, session);
    assert.equal(record.started, f.started);
    assert.ok(Math.abs(record.minutes - f.minutes) <= 1, 'minutes ' + record.minutes + ' vs ' + f.minutes);
    assert.equal(world.openTalk, null, 'the open talk is cleared');
    assert.deepEqual(world.records.map(r => r.kind), ['session'], 'End writes the session and nothing else');
  });

  test('talk ' + f.id + ': a second End writes nothing and says there is no open talk', () => {
    const world = makeWorld();
    const { session } = playTalk(world, f);
    const before = JSON.stringify(world.records);
    const again = world.call('end', { talk: session });
    assert.deepEqual(again, { ok: false, refused: [{ path: 'talk', why: 'no_open_talk' }] });
    assert.equal(JSON.stringify(world.records), before);
  });
}

test('End: an End after a crash (session written, open talk still there) clears it and is idempotent', () => {
  const world = makeWorld();
  const f = byId('en-intro');
  const { session } = playTalk(world, f);
  world.openTalk = { id: session, language: 'en', scene: 'daily_life', started: f.started, chat_session: 'chat-main', row: 2, anchor: 2 };
  const out = world.call('end', { talk: world.talkId() });
  assert.deepEqual(out, { ok: true, session, already: true });
  assert.equal(world.records.filter(r => r.kind === 'session').length, 1);
  assert.equal(world.openTalk, null);
});

test('End: bogus arguments change nothing', () => {
  const f = byId('zh-intro');
  const run = extra => {
    const world = makeWorld();
    world.setChat('chat-main', jsonl([]));
    world.call('begin', { language: 'zh', scene: 'work', talk_session: 'chat-main' }, { now: f.started });
    world.chats['chat-main'].rows = talkRows(f, 1000);
    world.call('end', { talk: world.talkId(), ...extra });
    return world.records.find(r => r.kind === 'session').lines;
  };
  const plain = run({});
  assert.deepEqual(plain, f.lines);
  assert.deepEqual(run({ lines: [{ who: 'student', text: 'I invented this' }], text: 'x', said: 'y', quote: 'z' }), plain);
});

test('End: the rows of the chat before Begin are never lines', () => {
  const world = makeWorld();
  const f = byId('en-ielts');
  playTalk(world, f);
  const record = world.records.find(r => r.kind === 'session');
  assert.ok(!record.lines.some(l => l.text.includes('before the talk')));
});

test('End: too few student lines records nothing and clears the open talk', () => {
  const world = makeWorld();
  const f = byId('en-intro');
  const small = { ...f, lines: f.lines.slice(0, 2 * MIN_STUDENT_LINES - 2) }; // 2 student lines
  assert.equal(small.lines.filter(l => l.who === 'student').length, MIN_STUDENT_LINES - 1);
  const { end } = playTalk(world, small);
  assert.deepEqual(end, { ok: false, refused: [{ path: 'talk', why: 'too_short' }] });
  assert.deepEqual(world.records, []);
  assert.equal(world.openTalk, null);
});

test('End: a chat that is gone records nothing and clears the open talk', () => {
  const f = byId('en-intro');
  const world = makeWorld();
  world.setChat('chat-main', jsonl([]));
  world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: f.started });
  delete world.chats['chat-main'];
  assert.deepEqual(world.call('end', { talk: world.talkId() }).refused, [{ path: 'talk', why: 'transcript_gone' }]);
  assert.equal(world.openTalk, null);
});

// ---- a long talk is not lost: the file as the engine leaves it after a compaction or a Clear --------------
// The engine's compaction (compaction.rs with_summary) inserts ONE row from "compaction" at the cut, with
// the timestamp of the row after it, and rewrites the file; no other row moves or goes. A Clear empties it.
const summaryRow = (at, text = '[Context compacted — 40 messages summarized]\n\n- the student talks about work') =>
  ({ agent_id: 'ling', from_id: 'compaction', to_id: 'user', content: text, timestamp: at, is_observation: false });
const insertAt = (rows, index, row) => rows.slice(0, index).concat([row], rows.slice(index));

// A talk of `exchanges` student/teacher pairs, `gap` seconds apart, after `before` rows of an earlier chat.
function longTalk(exchanges, { before = 2, gap = 6 } = {}) {
  const started = '2026-11-02T19:30:00.000Z';
  const start = Math.floor(Date.parse(started) / 1000);
  const lines = [];
  for (let i = 0; i < exchanges; i++) {
    lines.push({ who: 'student', text: 'Student line number ' + i + ' about my work.' });
    lines.push({ who: 'teacher', text: 'Teacher answer number ' + i + '.' });
  }
  const fixture = { language: 'en', started, minutes: Math.round((lines.length * gap) / 60), lines };
  const earlier = Array.from({ length: before }, (_, i) => ({ agent_id: 'ling', from_id: i % 2 ? 'ling' : 'user', to_id: 'ling', content: 'earlier ' + i, timestamp: 100 + i, is_observation: false }));
  const talk = lines.map((l, i) => ({ agent_id: 'ling', from_id: l.who === 'student' ? 'user' : 'ling', to_id: 'ling', content: l.text, timestamp: start + 1 + i * gap, is_observation: false }));
  return { fixture, earlier, talk };
}
const beginIn = (world, fixture, rows) => {
  world.setChat('chat-main', jsonl(rows));
  assert.equal(world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: fixture.started }).ok, true);
};
const endWith = (world, fixture, rows) => {
  world.chats['chat-main'].rows = rows;
  const at = new Date(Date.parse(fixture.started) + fixture.minutes * 60000).toISOString();
  return { end: world.call('end', { talk: world.talkId() }, { now: at }), record: world.records.find(r => r.kind === 'session') };
};

test('End: a summary written INTO the talk is no line, and every line of the talk is kept', () => {
  const { fixture, earlier, talk } = longTalk(30);
  const world = makeWorld();
  beginIn(world, fixture, earlier);
  const cut = earlier.length + 40;
  const file = insertAt(earlier.concat(talk), cut, summaryRow(talk[40].timestamp));
  const { end, record } = endWith(world, fixture, file);
  assert.equal(end.ok, true);
  assert.equal(end.partial, undefined);
  assert.deepEqual(record.lines, fixture.lines);
  assert.equal('partial' in record, false);
  assert.ok(!JSON.stringify(record.lines).includes('Context compacted'));
});

test('End: a summary written BEFORE the talk moves every row by one and the talk is still found whole', () => {
  const { fixture, earlier, talk } = longTalk(30, { before: 6 });
  const world = makeWorld();
  beginIn(world, fixture, earlier);
  const file = insertAt(earlier.concat(talk), 3, summaryRow(earlier[3].timestamp));
  const { end, record } = endWith(world, fixture, file);
  assert.equal(end.ok, true);
  assert.equal(end.partial, undefined, 'nothing was lost: the anchor row is still there');
  assert.deepEqual(record.lines, fixture.lines);
});

test('End: two summaries (before and inside the talk) change nothing', () => {
  const { fixture, earlier, talk } = longTalk(30, { before: 6 });
  const world = makeWorld();
  beginIn(world, fixture, earlier);
  let file = earlier.concat(talk);
  file = insertAt(file, 3, summaryRow(earlier[3].timestamp));
  file = insertAt(file, 50, summaryRow(file[50].timestamp));
  const { end, record } = endWith(world, fixture, file);
  assert.equal(end.ok, true);
  assert.equal(end.partial, undefined);
  assert.deepEqual(record.lines, fixture.lines);
});

test('End: a talk that began in a chat which already held a summary is found whole', () => {
  const { fixture, earlier, talk } = longTalk(10, { before: 4 });
  const world = makeWorld();
  const old = insertAt(earlier, 2, summaryRow(earlier[2].timestamp));
  beginIn(world, fixture, old);
  assert.equal(typeof world.openTalk.anchor, 'string', 'the talk began after a row said in the chat, not after the summary');
  const { end, record } = endWith(world, fixture, old.concat(talk));
  assert.equal(end.ok, true);
  assert.deepEqual(record.lines, fixture.lines);
});

test('End: a 40-minute talk of 400 rows, compacted twice on the way, is recorded line for line', () => {
  const { fixture, earlier, talk } = longTalk(200, { gap: 6 });
  assert.equal(talk.length, 400);
  const world = makeWorld();
  beginIn(world, fixture, earlier);
  let file = earlier.concat(talk);
  file = insertAt(file, earlier.length + 150, summaryRow(file[earlier.length + 150].timestamp));
  file = insertAt(file, earlier.length + 330, summaryRow(file[earlier.length + 330].timestamp));
  const { end, record } = endWith(world, fixture, file);
  assert.equal(end.ok, true);
  assert.equal(end.student_lines, 200);
  assert.equal(end.partial, undefined);
  assert.equal(record.lines.length, 400);
  assert.deepEqual(record.lines, fixture.lines);
  assert.ok(record.minutes >= 38 && record.minutes <= 41, 'minutes ' + record.minutes);
  assert.equal(world.openTalk, null);
});

test('End: the chat was cleared and went on: the lines still there are kept and the record says partial', () => {
  const { fixture, earlier, talk } = longTalk(30, { before: 4 });
  const world = makeWorld();
  beginIn(world, fixture, earlier);
  const remaining = talk.slice(40); // the earlier rows (and the talk's first 40) are gone
  const { end, record } = endWith(world, fixture, remaining);
  assert.equal(end.ok, true);
  assert.equal(end.partial, true);
  assert.equal(record.partial, true);
  assert.deepEqual(record.lines, fixture.lines.slice(40));
  assert.equal(world.openTalk, null);
});

test('End: a chat cleared and so short that no talk is left records nothing and clears the talk', () => {
  const { fixture, earlier } = longTalk(30, { before: 4 });
  const world = makeWorld();
  beginIn(world, fixture, earlier);
  const { end } = endWith(world, fixture, []);
  assert.deepEqual(end, { ok: false, refused: [{ path: 'talk', why: 'too_short' }] });
  assert.deepEqual(world.records, []);
  assert.equal(world.openTalk, null);
});

test('End: a talk whose earlier rows were taken out of the file by a place-clear is partial and keeps what is left', () => {
  const { fixture, earlier, talk } = longTalk(20, { before: 6 });
  const world = makeWorld();
  beginIn(world, fixture, earlier);
  const { record } = endWith(world, fixture, earlier.slice(0, 2).concat(talk)); // four rows before the talk vanished
  assert.equal(record.partial, true);
  assert.deepEqual(record.lines, fixture.lines, 'the talk itself is whole');
});

test('talkState: a summary in the file does not move what the page is told of the open talk', () => {
  const { fixture, earlier, talk } = longTalk(20, { before: 6 });
  const world = makeWorld();
  beginIn(world, fixture, earlier);
  const plain = talkState(world.openTalk, earlier.concat(talk), fixture.started);
  const summarised = talkState(world.openTalk, insertAt(earlier.concat(talk), 3, summaryRow(earlier[3].timestamp)), fixture.started);
  assert.deepEqual(summarised, plain);
  assert.equal(plain.student_lines, 20);
});

test('End: an End for a talk that is not the open one is no_open_talk and changes nothing', () => {
  const world = makeWorld();
  const f = byId('en-intro');
  world.setChat('chat-main', jsonl([]));
  world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: f.started });
  const before = JSON.stringify(world.openTalk);
  assert.equal(world.call('end', { talk: 's-mac-test01-chatmain-an-earlier-talk' }).refused[0].why, 'no_open_talk');
  assert.equal(JSON.stringify(world.openTalk), before);
});

// ---- the idle rule -------------------------------------------------------------------------------------
const quietTalk = () => {
  const world = makeWorld();
  const f = byId('en-intro');
  world.setChat('chat-main', jsonl([]));
  world.call('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: f.started });
  world.chats['chat-main'].rows = talkRows(f, Math.floor(Date.parse(f.started) / 1000));
  const lastSecond = world.chats['chat-main'].rows.reduce((m, r) => Math.max(m, r.timestamp), 0);
  return { world, f, lastSecond };
};
const isoAfter = (second, minutes) => new Date(second * 1000 + minutes * 60000).toISOString();

test('idle: IDLE_MINUTES is the one line between a live talk and an abandoned one', () => {
  const { world, lastSecond } = quietTalk();
  const rows = world.chats['chat-main'].rows;
  assert.equal(talkState(world.openTalk, rows, isoAfter(lastSecond, IDLE_MINUTES - 1)).idle, false);
  assert.equal(talkState(world.openTalk, rows, isoAfter(lastSecond, IDLE_MINUTES)).idle, true);
  assert.equal(talkState(world.openTalk, null, isoAfter(lastSecond, 1)).idle, true, 'a talk whose chat is gone is idle');
});

test('idle: End{abandoned} on a live talk is refused talk_live and keeps the talk', () => {
  const { world, lastSecond } = quietTalk();
  const out = world.call('end', { talk: world.talkId(), abandoned: 'true' }, { now: isoAfter(lastSecond, 5) });
  assert.deepEqual(out.refused, [{ path: 'talk', why: 'talk_live' }]);
  assert.ok(world.openTalk);
  assert.deepEqual(world.records, []);
});

test('idle: End{abandoned} on an idle talk records the lines so far', () => {
  const { world, f, lastSecond } = quietTalk();
  const out = world.call('end', { talk: world.talkId(), abandoned: 'true' }, { now: isoAfter(lastSecond, IDLE_MINUTES + 1) });
  assert.equal(out.ok, true);
  assert.deepEqual(world.records.find(r => r.kind === 'session').lines, f.lines);
});

test('Begin: on a live talk refuses talk_open; on an idle one it closes that talk first', () => {
  const { world, lastSecond } = quietTalk();
  const live = world.call('begin', { language: 'en', scene: 'study', talk_session: 'chat-main' }, { now: isoAfter(lastSecond, 5) });
  assert.deepEqual(live.refused, [{ path: 'talk', why: 'talk_open' }]);
  assert.equal(world.records.length, 0);
  const later = world.call('begin', { language: 'zh', scene: 'study', talk_session: 'chat-main' }, { now: isoAfter(lastSecond, IDLE_MINUTES + 5) });
  assert.equal(later.ok, true);
  assert.equal(later.closed, world.records[0].id);
  assert.equal(world.records[0].kind, 'session');
  assert.equal(world.openTalk.language, 'zh');
  assert.equal(typeof world.openTalk.anchor, 'string');
});

test('minutes: a long silence counts at most GAP_CAP_MINUTES', () => {
  const rows = [
    { from_id: 'ling', content: 'a', timestamp: 1000 },
    { from_id: 'user', content: 'b', timestamp: 1000 + 60 },
    { from_id: 'user', content: 'c', timestamp: 1000 + 60 + 3600 }, // an hour of silence
    { from_id: 'user', content: 'd', timestamp: 1000 + 60 + 3600 + 60 },
  ];
  const talk = { id: 's', language: 'en', scene: 'work', started: '2026-11-02T19:30:00.000Z', chat_session: 'c', row: 0, anchor: null };
  const closed = closeTalk(talk, rows, '2026-11-02T19:35:00.000Z', false);
  assert.equal(closed.fields.minutes, 1 + GAP_CAP_MINUTES + 1);
});

// ---- the stage table ----------------------------------------------------------------------------------------
const NOW = '2026-11-20T12:00:00.000Z';
const stageIn = records => { const log = merge([], records); return stageOf(log, view(log, NOW, { utcOffsetMinutes: 0 })); };

test('stageOf: the table of (log -> stage)', () => {
  const w = makeWorld();
  const f = byId('en-intro');
  assert.equal(stageIn([]), 'first_meeting');
  w.setChat('chat-main', jsonl([]));
  w.call('begin', { language: 'en', scene: 'first_meeting', talk_session: 'chat-main' }, { now: f.started });
  assert.equal(stageIn(w.records), 'first_meeting', 'an open first talk is still the first meeting');
  w.chats['chat-main'].rows = talkRows(f, 5000);
  w.call('end', { talk: w.talkId() }, { now: '2026-11-02T19:50:00.000Z' });
  assert.equal(stageIn(w.records), 'judging');
  const sid = w.records[0].id;
  const a = analysisFixtures().find(x => x.session === 'en-intro');
  w.call('analyse', { session: sid }, { who: 'ling' });
  const ok = w.call('finding', { session: sid, reply: JSON.stringify(mapSessions(a.good, { 'en-intro': sid })), say: 'You speak clearly.' }, { who: 'ling' });
  assert.equal(ok.ok, true);
  assert.equal(stageIn(w.records), 'planning');
  const proposed = w.call('plan', { plan: JSON.stringify(PLAN) }, { who: 'ling', now: '2026-11-03T10:00:00.000Z' });
  assert.equal(stageIn(w.records), 'proposed');
  w.call('agree', { plan: proposed.plan }, { now: '2026-11-03T10:05:00.000Z' });
  assert.equal(stageIn(w.records), 'lesson');
  w.call('plan', { plan: JSON.stringify({ ...PLAN, why: 'another' }) }, { who: 'ling', now: '2026-11-03T10:10:00.000Z' });
  assert.equal(stageIn(w.records), 'proposed', 'a new proposal is a proposal again');
  assert.deepEqual(STAGES, ['first_meeting', 'judging', 'planning', 'proposed', 'lesson']);
});

// ---- analysis: every good answer accepted, every bad one refused -----------------------------------------
// The answers in the fixtures name sessions by their fixture id; the door's ids are its own.
function mapSessions(answer, ids) {
  const copy = JSON.parse(JSON.stringify(answer));
  for (const w of copy.weaknesses || []) {
    for (const q of w.quotes || []) if (q && typeof q.session === 'string' && ids[q.session]) q.session = ids[q.session];
  }
  return copy;
}

// A world where every talk of `a.log` has been had (oldest first), and the talk `a.session` is ready to analyse.
function worldFor(a) {
  const world = makeWorld();
  const talks = a.log.map(id => byId(id)).sort((x, y) => (x.started < y.started ? -1 : 1));
  const ids = {};
  for (const talk of talks) ids[talk.id] = playTalk(world, talk, { chat: 'chat-' + talk.id }).session;
  return { world, ids, session: ids[a.session] };
}

for (const a of analysisFixtures()) {
  const say = 'You tell your stories clearly; the past tense is the one to work on.';
  const ask = (setup, answer) => setup.world.call('finding', { session: setup.session, reply: JSON.stringify(mapSessions(answer, setup.ids)), say }, { who: 'ling' });

  test('analysis ' + a.session + ': the good answer is accepted, its finding and its words written', () => {
    const setup = worldFor(a);
    assert.equal(setup.world.call('analyse', { session: setup.session }, { who: 'ling' }).tries_left, TRIES);
    const out = ask(setup, a.good);
    assert.equal(out.ok, true);
    assert.deepEqual(out.dropped, []);
    const finding = setup.world.records.find(r => r.kind === 'finding');
    assert.equal(finding.say, say);
    assert.equal(finding.session, setup.session);
    assert.deepEqual(finding.weaknesses.map(w => [w.key, w.quotes.map(q => q.text)]), a.good.weaknesses.map(w => [w.key, w.quotes.map(q => q.text)]), 'the quotes of weaknesses make the weak points');
    assert.deepEqual(finding.tips.map(t => t.text), a.good.tips.map(t => t.text), 'the tips of the answer are the tips of the finding');
    const words = setup.world.records.filter(r => r.kind === 'word');
    assert.deepEqual(words.map(x => x.text), a.good.words.map(x => x.text));
    assert.ok(words.every(x => x.from_session === setup.session && x.language === byId(a.session).language));
    assert.deepEqual(setup.world.tries[setup.session], undefined, 'the budget is cleared when a finding is written');
  });

  for (const bad of a.bad) {
    // A tip that is dropped never costs a try: the answer is written at once, the drop reported under `dropped`.
    const tipOnly = Boolean(bad.expect.rejected) && bad.expect.rejected.every(r => r.path === 'tips' || r.path.startsWith('tips.'));
    const refusedAtFirst = Boolean(bad.expect.rejected) && !tipOnly;
    test('analysis ' + a.session + ': ' + bad.name + (refusedAtFirst ? ' is refused with its code, nothing written, a try is left' : tipOnly ? ' is written at once, the tip reported under dropped' : ' is accepted whole'), () => {
      const setup = worldFor(a);
      const answer = JSON.parse(JSON.stringify(a.good));
      for (const p of bad.patch) setPath(answer, p.path, p.value);
      setup.world.call('analyse', { session: setup.session }, { who: 'ling' });
      const before = JSON.stringify(setup.world.records);
      const first = ask(setup, answer);
      if (tipOnly) {
        assert.equal(first.ok, true, 'a dropped tip is not a refusal');
        assert.equal(first.refused, undefined);
        assert.deepEqual(first.dropped, bad.expect.rejected);
        assert.equal(setup.world.tries[setup.session], undefined, 'the finding is written, so the budget is cleared');
        const written = setup.world.records.find(r => r.kind === 'finding');
        assert.deepEqual(written.weaknesses.map(w => w.key), bad.expect.kept_weaknesses);
        assert.deepEqual(written.tips, bad.expect.tips);
        return;
      }
      if (!refusedAtFirst) {
        assert.equal(first.ok, true);
        assert.deepEqual(first.dropped, []);
        return;
      }
      assert.equal(first.ok, false);
      assert.deepEqual(first.refused, bad.expect.rejected, 'the core codes, unchanged');
      assert.equal(first.tries_left, TRIES - 1);
      assert.equal(first.gave_up, undefined);
      assert.equal(JSON.stringify(setup.world.records), before, 'NOTHING is written while a try is left');
      assert.equal(setup.world.tries[setup.session], TRIES - 1);

      const second = ask(setup, answer);
      if (bad.expect.has_finding) {
        assert.equal(second.ok, true, 'on the last try the kept parts are written');
        assert.deepEqual(second.dropped, bad.expect.rejected);
        const finding = setup.world.records.find(r => r.kind === 'finding');
        assert.deepEqual(finding.weaknesses.map(w => w.key), bad.expect.kept_weaknesses);
        assert.equal(finding.say, say);
      } else {
        assert.equal(second.ok, false);
        assert.equal(second.gave_up, true);
        assert.equal(second.tries_left, 0);
        assert.equal(JSON.stringify(setup.world.records), before, 'with no usable finding nothing is ever written');
        assert.equal(ask(setup, answer).refused[0].why, 'tries_spent');
      }
    });
  }
}

test('Finding: text that is not JSON twice gives up and writes nothing', () => {
  const a = analysisFixtures()[0];
  const setup = worldFor(a);
  const w = setup.world;
  w.call('analyse', { session: setup.session }, { who: 'ling' });
  const before = JSON.stringify(w.records);
  const send = reply => w.call('finding', { session: setup.session, reply, say: 'x' }, { who: 'ling' });
  const one = send('I am sorry, here is my analysis in words.');
  assert.deepEqual(one, { ok: false, refused: [{ path: 'reply', why: 'not_json' }], tries_left: 1 });
  const two = send('{"level": ');
  assert.deepEqual(two, { ok: false, refused: [{ path: 'reply', why: 'not_json' }], gave_up: true, tries_left: 0 });
  assert.equal(send(JSON.stringify(a.good)).refused[0].why, 'tries_spent');
  assert.equal(JSON.stringify(w.records), before);
});

test('Finding: a code fence around the JSON is fine; a new Analyse gives a fresh budget', () => {
  const a = analysisFixtures().find(x => x.session === 'zh-intro');
  const setup = worldFor(a);
  const w = setup.world;
  const reply = '```json\n' + JSON.stringify(mapSessions(a.good, setup.ids)) + '\n```';
  assert.equal(w.call('finding', { session: setup.session, reply, say: 'x' }, { who: 'ling' }).refused[0].why, 'analyse_first');
  w.call('analyse', { session: setup.session }, { who: 'ling' });
  w.call('finding', { session: setup.session, reply: 'no', say: 'x' }, { who: 'ling' });
  w.call('finding', { session: setup.session, reply: 'no', say: 'x' }, { who: 'ling' });
  assert.equal(w.call('finding', { session: setup.session, reply, say: 'x' }, { who: 'ling' }).refused[0].why, 'tries_spent');
  w.call('analyse', { session: setup.session }, { who: 'ling' });
  assert.equal(w.call('finding', { session: setup.session, reply, say: 'x' }, { who: 'ling' }).ok, true);
});

test('Finding: say is required, and a finding is for a session that exists', () => {
  const a = analysisFixtures()[0];
  const setup = worldFor(a);
  const w = setup.world;
  w.call('analyse', { session: setup.session }, { who: 'ling' });
  assert.deepEqual(w.call('finding', { session: setup.session, reply: JSON.stringify(a.good), say: '  ' }, { who: 'ling' }).refused, [{ path: 'say', why: 'missing' }]);
  assert.equal(w.tries[setup.session], TRIES, 'a call with a missing argument costs no try');
  assert.equal(w.call('finding', { session: 'no-such', reply: '{}', say: 'x' }, { who: 'ling' }).refused[0].why, 'unknown_session');
  assert.equal(w.call('analyse', { session: 'no-such' }, { who: 'ling' }).refused[0].why, 'unknown_session');
});

// ---- plan, agree, object ----------------------------------------------------------------------------------------
const PLAN = {
  minutes_per_day: 20,
  days_per_week: 3,
  focus: ['past_tense_dropped'],
  week: [{ day: 1, items: [{ kind: 'talk', label: 'Talk about your day', minutes: 20 }] }, { day: 3, items: [{ kind: 'talk', label: 'Retell a story', minutes: 20 }] }],
  why: 'Short daily speaking fits the goal.',
};

test('Plan: a good plan is written; a broken promise or a bad text is refused with a code', () => {
  const w = makeWorld();
  const plan = body => w.call('plan', { plan: typeof body === 'string' ? body : JSON.stringify(body) }, { who: 'ling' });
  assert.equal(plan(PLAN).ok, true);
  assert.equal(plan('```json\n' + JSON.stringify(PLAN) + '\n```').ok, true, 'a fence is stripped');
  assert.deepEqual(plan({ ...PLAN, week: [{ day: 1, items: [{ kind: 'talk', label: 'Long', minutes: 25 }] }] }).refused, [{ path: 'plan', why: 'plan_day_over_minutes' }]);
  assert.deepEqual(plan({ ...PLAN, days_per_week: 1 }).refused, [{ path: 'plan', why: 'plan_too_many_days' }]);
  assert.deepEqual(plan({ ...PLAN, minutes_per_day: 0 }).refused, [{ path: 'plan', why: 'invalid_fields' }]);
  assert.deepEqual(plan('here is a plan').refused, [{ path: 'plan', why: 'not_json' }]);
  assert.deepEqual(plan([1]).refused, [{ path: 'plan', why: 'plan_bad_shape' }]);
  assert.deepEqual(plan({ ...PLAN, id: 'mine' }).refused, [{ path: 'plan', why: 'plan_bad_shape' }], 'she cannot choose an id');
  assert.equal(w.records.filter(r => r.kind === 'plan').length, 2);
});

test('Agree: only the proposal can be agreed, and only once', () => {
  const w = makeWorld();
  const first = w.call('plan', { plan: JSON.stringify(PLAN) }, { who: 'ling', now: '2026-11-03T10:00:00.000Z' }).plan;
  const second = w.call('plan', { plan: JSON.stringify({ ...PLAN, why: 'Another way.' }) }, { who: 'ling', now: '2026-11-03T10:05:00.000Z' }).plan;
  assert.equal(w.call('agree', { plan: 'nope' }).refused[0].why, 'unknown_plan');
  assert.equal(w.call('agree', { plan: first }).refused[0].why, 'not_the_proposal');
  assert.equal(w.call('agree', { plan: second }, { now: '2026-11-03T10:10:00.000Z' }).ok, true);
  assert.equal(w.call('agree', { plan: second }, { now: '2026-11-03T10:11:00.000Z' }).refused[0].why, 'already_agreed');
  assert.equal(w.records.filter(r => r.kind === 'agreed').length, 1);
});

test('Object: what is objected to is a code from the finding, never a sentence', () => {
  const a = analysisFixtures()[0];
  const setup = worldFor(a);
  const w = setup.world;
  w.call('analyse', { session: setup.session }, { who: 'ling' });
  w.call('finding', { session: setup.session, reply: JSON.stringify(mapSessions(a.good, setup.ids)), say: 'x' }, { who: 'ling' });
  const finding = w.records.find(r => r.kind === 'finding');
  const key = finding.weaknesses[0].key;
  assert.equal(w.call('object', { finding: finding.id, what: 'level' }).ok, true);
  assert.equal(w.call('object', { finding: finding.id, what: 'weakness:' + key }).ok, true);
  assert.equal(w.call('object', { finding: finding.id, what: 'I do not think my English is that bad' }).refused[0].why, 'unknown_target');
  assert.equal(w.call('object', { finding: finding.id, what: 'weakness:not_one_of_them' }).refused[0].why, 'unknown_target');
  assert.equal(w.call('object', { finding: 'nope', what: 'level' }).refused[0].why, 'unknown_finding');
  assert.equal(view(merge([], w.records), NOW, { utcOffsetMinutes: 0 }).level.en.confidence, 'lowered');
});

test('Fact: only declared keys, short values; it is the teacher\'s note', () => {
  const w = makeWorld();
  assert.equal(w.call('fact', { key: 'goal', value: ' pass the IELTS ' }, { who: 'ling' }).ok, true);
  assert.equal(w.records[0].value, 'pass the IELTS');
  assert.equal(w.call('fact', { key: 'favourite_colour', value: 'blue' }, { who: 'ling' }).refused[0].why, 'unknown_fact_key');
  assert.equal(w.call('fact', { key: 'goal', value: 'x'.repeat(201) }, { who: 'ling' }).refused[0].why, 'too_long');
  assert.deepEqual(w.call('fact', { key: 'goal' }, { who: 'ling' }).refused, [{ path: 'value', why: 'missing' }]);
});

// ---- Begin refusals, the callers, Look and View ---------------------------------------------------------------------
test('Begin: an unknown language or scene, or a chat that is not the teacher\'s, is refused and writes nothing', () => {
  const w = makeWorld();
  w.setChat('chat-main', jsonl([]));
  w.setChat('chat-other', jsonl([]), 'cfo');
  const begin = (language, scene, chat) => w.call('begin', { language, scene, talk_session: chat }).refused[0].why;
  assert.equal(begin('xx', 'work', 'chat-main'), 'unknown_language');
  assert.equal(begin('constructor', 'work', 'chat-main'), 'unknown_language');
  assert.equal(begin('en', 'a sentence the student typed', 'chat-main'), 'unknown_scene');
  assert.equal(begin('en', 'work', 'chat-other'), 'not_lingyu_session');
  assert.equal(begin('en', 'work', 'chat-missing'), 'not_lingyu_session');
  assert.equal(begin('en', 'work', '../../etc'), 'not_lingyu_session');
  assert.equal(w.openTalk, null);
});

test('Begin: the open talk remembers the row it began after, by its mark', () => {
  const w = makeWorld();
  w.setChat('chat-main', jsonl([{ from_id: 'user', content: 'old', timestamp: 40 }, { from_id: 'ling', content: 'older', timestamp: 41 }]));
  const out = w.call('begin', { language: 'zh', scene: 'work', talk_session: 'chat-main' }, { now: '2026-11-09T12:00:00.000Z' });
  assert.equal(out.ok, true);
  const { anchor, ...rest } = w.openTalk;
  assert.deepEqual(rest, { id: out.talk.id, language: 'zh', scene: 'work', started: '2026-11-09T12:00:00.000Z', chat_session: 'chat-main' });
  assert.match(anchor, /older/, 'the mark of the last row said before it: its words are in it');
  assert.match(out.talk.id, /^s-mac-test01-[a-z0-9]+-[a-z0-9]+$/);
});

test('the page\'s verbs are refused to the teacher, an unknown verb is refused, and every refusal is a code', () => {
  const w = makeWorld();
  for (const verb of Object.keys(VERBS).filter(v => VERBS[v].page)) {
    assert.deepEqual(w.call(verb, { language: 'en', scene: 'work', talk_session: 'x', plan: 'p', finding: 'f', what: 'level' }, { who: 'ling' }).refused, [{ path: 'verb', why: 'page_only' }]);
  }
  assert.deepEqual(w.call('delete_everything', {}).refused, [{ path: 'verb', why: 'unknown_verb' }]);
  assert.deepEqual(w.call('toString', {}).refused, [{ path: 'verb', why: 'unknown_verb' }]);
  assert.deepEqual(w.records, []);
});

test('Look and View: facts for the teacher and the page, the same stage', () => {
  const w = makeWorld();
  const f = byId('en-intro');
  w.call('fact', { key: 'goal', value: 'IELTS 7' }, { who: 'ling' });
  playTalk(w, f);
  const look = w.call('look', {}, { who: 'ling', now: '2026-11-02T20:00:00.000Z' });
  assert.equal(look.stage, 'judging');
  assert.deepEqual(look.unanalysed, [w.records.find(r => r.kind === 'session').id]);
  assert.deepEqual(look.missing_facts, ['studied_for', 'job', 'hardest_place', 'exam', 'native_language']);
  assert.equal(look.open_talk, null);
  assert.equal(look.week, undefined);
  assert.ok(w.call('look', { week: 'true' }, { who: 'ling' }).week.week_start);
  const page = w.call('view', {});
  assert.equal(page.stage, look.stage);
  assert.ok('last_finding' in page && 'words' in page && 'week' in page);
  assert.ok(Array.isArray(page.homework) && 'last_lesson' in page && page.word_counts && typeof page.word_counts.all === 'number', 'the page is handed homework, the last lesson and the word counts');
});

test('View: an open talk reports its student lines and idle minutes', () => {
  const { world, lastSecond } = quietTalk();
  const page = world.call('view', {}, { now: isoAfter(lastSecond, 7) });
  assert.equal(page.open_talk.student_lines, studentTexts(byId('en-intro')).length);
  assert.equal(page.open_talk.idle_minutes, 7);
  assert.equal(page.open_talk.idle, false);
});

test('View: a finding comes back with its say and each word joined to the sentence it was heard in', () => {
  const a = analysisFixtures().find(x => x.session === 'en-intro');
  const setup = worldFor(a);
  const w = setup.world;
  w.call('analyse', { session: setup.session }, { who: 'ling' });
  w.call('finding', { session: setup.session, reply: JSON.stringify(mapSessions(a.good, setup.ids)), say: 'A paragraph of her own.' }, { who: 'ling' });
  const page = w.call('view', {});
  assert.equal(page.last_finding.say, 'A paragraph of her own.');
  assert.equal(page.last_finding.language, 'en', 'the finding says which language the talk was in');
  assert.deepEqual(page.last_finding.weaknesses.map(x => [x.key, x.nature]).sort(), page.weaknesses.map(x => [x.key, x.nature]).sort(), 'each weak point of the finding carries the core\'s nature');
  assert.deepEqual(page.last_finding.tips.map(t => t.text), byId('en-intro').planted_natural.map(n => n.text), 'the page gets the tips of the finding');
  assert.deepEqual(page.tips.map(t => [t.session, t.line]), [[setup.session, byId('en-intro').planted_natural[0].line]]);
  assert.deepEqual(w.call('look', {}, { who: 'ling' }).tips, page.tips, 'Look shows the tips too');
  const looked = w.call('look', {}, { who: 'ling' }).weaknesses;
  assert.deepEqual(looked.map(x => [x.key, x.nature]).sort(), page.weaknesses.map(x => [x.key, x.nature]).sort(), 'Look carries each weak point\'s nature');
  assert.ok(looked.some(x => x.key === 'short_answers' && x.nature === 'habit') && looked.some(x => x.nature === 'mistake'), 'a habit and a mistake are told apart');
  assert.ok(page.last_finding.weaknesses.every(x => x.quotes.every(q => !byId('en-intro').planted_natural.some(n => n.line === q.line))));
  const session = w.records.find(r => r.id === setup.session);
  for (const word of page.last_finding.words) assert.equal(word.sentence, session.lines[word.line - 1].text);
  assert.ok(page.words.length > 0 && page.words.every(x => typeof x.sentence === 'string' && x.sentence.toLowerCase().includes(x.text.toLowerCase())));
});

test('View: last_finding is the view\'s choice (the latest talk\'s finding), not the newest record', () => {
  const first = analysisFixtures().find(x => x.session === 'en-intro');
  const second = analysisFixtures().find(x => x.session === 'en-standup');
  const setup = worldFor(second);
  const w = setup.world;
  const say = 'x';
  const give = (a, session) => w.call('finding', { session, reply: JSON.stringify(mapSessions(a.good, setup.ids)), say }, { who: 'ling' });
  for (const [a, id] of [[first, setup.ids['en-intro']], [second, setup.ids['en-standup']]]) {
    w.call('analyse', { session: id }, { who: 'ling' });
    assert.equal(give(a, id).ok, true);
  }
  assert.equal(w.call('view', {}).last_finding.session, setup.ids['en-standup']);
  w.call('analyse', { session: setup.ids['en-intro'] }, { who: 'ling' });
  assert.equal(give(first, setup.ids['en-intro']).ok, true, 'a re-analysis of the older talk, written last');
  assert.equal(w.call('view', {}).last_finding.session, setup.ids['en-standup'], 'the page still shows the latest talk\'s finding');
  assert.equal(w.call('view', {}).last_finding.id, view(w.records, '2026-11-30T00:00:00.000Z', { utcOffsetMinutes: 0 }).last_finding.id, 'the door shows what the view chose');
});

test('the verbs: no argument of a model\'s verb is a student\'s sentence; only the page\'s Heard carries one; the table says who may call what', () => {
  const FORBIDDEN = ['lines', 'line', 'text', 'said', 'quote', 'words', 'sentence'];
  for (const [verb, spec] of Object.entries(VERBS)) {
    const carries = Object.keys(spec.args).some(name => FORBIDDEN.includes(name));
    assert.equal(carries, SENTENCE_VERBS.includes(verb), verb + (carries ? ' carries a sentence and is not in SENTENCE_VERBS' : ' is in SENTENCE_VERBS and carries none'));
    if (carries) assert.equal(spec.page, true, verb + ' carries a sentence: only the page may call it');
    assert.ok(['read', 'edit'].includes(spec.tier));
    assert.equal(typeof spec.run, 'function');
  }
  assert.deepEqual([...SENTENCE_VERBS], ['heard']);
  assert.deepEqual(Object.keys(VERBS).filter(v => VERBS[v].page).sort(), ['agree', 'begin', 'end', 'heard', 'lines', 'object', 'part', 'resume', 'take', 'track', 'view', 'word']);
  assert.deepEqual(Object.keys(VERBS).filter(v => !VERBS[v].page).sort(), ['analyse', 'fact', 'finding', 'look', 'plan', 'progress']);
});

test('a throw inside a verb comes out as a code, with the cause apart', () => {
  const w = makeWorld();
  const ctx = w.ctxFor('ling');
  ctx.meaningLanguage = '';
  const a = analysisFixtures()[0];
  const setup = worldFor(a);
  const out = apply('analyse', { session: setup.session }, { records: setup.world.records, openTalk: null, tries: {} }, ctx);
  assert.deepEqual(out.reply, { ok: false, refused: [{ path: '', why: 'error' }] });
  assert.match(out.fault, /meaningLanguage/);
});

// ---- tips never cost a try ----------------------------------------------------------------------------------
test('Finding: a dropped tip with a weak point also dropped still costs only the weak point\'s try, and the tip is not in the refusal', () => {
  const a = analysisFixtures().find(x => x.session === 'en-intro');
  const setup = worldFor(a);
  const w = setup.world;
  w.call('analyse', { session: setup.session }, { who: 'ling' });
  const answer = mapSessions(a.good, setup.ids);
  answer.weaknesses[0].quotes = answer.weaknesses[0].quotes.slice(0, 1); // one quote: the weak point is dropped
  answer.tips = [{ text: 'Nobody said this sentence at all.', better: 'Nobody said that.' }];
  const first = w.call('finding', { session: setup.session, reply: JSON.stringify(answer), say: 'x' }, { who: 'ling' });
  assert.equal(first.ok, false);
  assert.deepEqual(first.refused.map(r => r.why), ['weakness_too_few_quotes'], 'only the weak point is refused');
  assert.equal(first.tries_left, TRIES - 1);
  const second = w.call('finding', { session: setup.session, reply: JSON.stringify(answer), say: 'x' }, { who: 'ling' });
  assert.equal(second.ok, true);
  assert.deepEqual(second.dropped.map(d => d.why).sort(), ['quote_not_said', 'weakness_too_few_quotes']);
});

test('Finding: a tip and a mistake may be two sentences of one line; the tip is kept', () => {
  const a = analysisFixtures().find(x => x.session === 'en-intro');
  const setup = worldFor(a);
  const w = setup.world;
  const session = w.records.find(r => r.kind === 'session' && r.id === setup.session);
  const line = session.lines.findIndex(l => l.who === 'student' && /[.!?] \S/.test(l.text));
  assert.ok(line >= 0, 'the fixture has a student line of two sentences');
  const [first, second] = session.lines[line].text.split(/(?<=[.!?]) /);
  const answer = mapSessions(a.good, setup.ids);
  // a weak point of two quotes whose second is the first sentence of that line, and a tip on its second sentence
  answer.weaknesses = [{ key: 'word_choice', quotes: [{ text: first, better: first + ' (fixed)' }, { text: session.lines.find((l, i) => l.who === 'student' && i !== line).text, better: 'a better line' }] }];
  answer.tips = [{ text: second, better: second + ' (more standard)' }];
  w.call('analyse', { session: setup.session }, { who: 'ling' });
  const out = w.call('finding', { session: setup.session, reply: JSON.stringify(answer), say: 'x' }, { who: 'ling' });
  assert.equal(out.ok, true);
  assert.ok(!out.dropped.some(d => d.path.startsWith('tips')), 'the tip is not dropped');
  const written = w.records.find(r => r.kind === 'finding');
  assert.deepEqual(written.tips.map(t => t.text), [second]);
});

// ---- Look carries the open objection ------------------------------------------------------------------------
test('Look and View: the open objection names the finding, its talk and the part; a new finding answers it', () => {
  const a = analysisFixtures()[0];
  const setup = worldFor(a);
  const w = setup.world;
  const send = () => {
    w.call('analyse', { session: setup.session }, { who: 'ling' });
    return w.call('finding', { session: setup.session, reply: JSON.stringify(mapSessions(a.good, setup.ids)), say: 'x' }, { who: 'ling' });
  };
  send();
  assert.equal(w.call('look', {}, { who: 'ling' }).open_objection, null);
  const finding = w.records.find(r => r.kind === 'finding');
  w.call('object', { finding: finding.id, what: 'words' });
  const look = w.call('look', {}, { who: 'ling' });
  assert.deepEqual(look.open_objection, { finding: finding.id, session: setup.session, what: 'words' });
  assert.deepEqual(w.call('view', {}).open_objection, look.open_objection, 'the page and the teacher see the same one');
  send();
  assert.equal(w.call('look', {}, { who: 'ling' }).open_objection, null, 'a re-analysis of that talk answers it');
});

// ---- what the student reads is real ------------------------------------------------------------------------
test('Finding: a paragraph that quotes a sentence nobody said is refused with its code, nothing is written, a try is spent', () => {
  const a = analysisFixtures().find(x => x.session === 'en-intro');
  const setup = worldFor(a);
  setup.world.call('analyse', { session: setup.session }, { who: 'ling' });
  const ask = say => setup.world.call('finding', { session: setup.session, reply: JSON.stringify(mapSessions(a.good, setup.ids)), say }, { who: 'ling' });
  const invented = ask('Last week you told me "I never went to a real English class" and that worries me.');
  assert.deepEqual(invented.refused, [{ path: 'say', why: 'say_quote_not_said', span: 'I never went to a real English class' }]);
  assert.equal(invented.tries_left, TRIES - 1);
  assert.equal(setup.world.records.some(r => r.kind === 'finding'), false, 'no finding, so no paragraph on the page');
  const honest = ask('You said "I come here two years ago for the job." and the better way is "I came here two years ago for the job"; don\'t worry, the students\' notes help.');
  assert.equal(honest.ok, true, JSON.stringify(honest));
  assert.ok(setup.world.records.find(r => r.kind === 'finding').say.includes('don\'t worry'));
});

test('Finding: a paragraph is judged against what was kept: with no weak point kept, a correction is not a better of this answer', () => {
  const a = analysisFixtures().find(x => x.session === 'en-intro');
  const setup = worldFor(a);
  setup.world.call('analyse', { session: setup.session }, { who: 'ling' });
  const answer = JSON.stringify(mapSessions({ ...a.good, weaknesses: [] }, setup.ids));
  const ask = say => setup.world.call('finding', { session: setup.session, reply: answer, say }, { who: 'ling' });
  const refused = ask('Your "I come here two years ago for the job." is where the past tense slips; try "I came here two years ago".');
  assert.deepEqual(refused.refused, [{ path: 'say', why: 'say_quote_not_said', span: 'I came here two years ago' }]);
  const ok = ask('Your "I come here two years ago for the job." is where the past tense slips; keep the part "two years ago for the job".');
  assert.equal(ok.ok, true, 'the student\'s own sentence is real, and so is a fragment of it');
});

test('Finding: a refused paragraph lists the dropped weak points of the same answer too, so one refusal says all there is to fix', () => {
  const a = analysisFixtures().find(x => x.session === 'en-intro');
  const setup = worldFor(a);
  setup.world.call('analyse', { session: setup.session }, { who: 'ling' });
  const answer = JSON.parse(JSON.stringify(a.good));
  answer.weaknesses[0].quotes[0].text = 'I have never been to a real English class in my life.'; // nobody said it
  const out = setup.world.call('finding', { session: setup.session, reply: JSON.stringify(mapSessions(answer, setup.ids)), say: 'You said "I never learned any tenses" today.' }, { who: 'ling' });
  const codes = out.refused.map(r => r.path + ':' + r.why);
  assert.ok(codes.includes('say:say_quote_not_said'));
  assert.ok(codes.includes('weaknesses.0.quotes.0:quote_not_said'), 'the dropped quote is in the same refusal: ' + codes.join(' '));
  assert.equal(out.tries_left, TRIES - 1);
  assert.equal(setup.world.records.some(r => r.kind === 'finding'), false);
});

test('Plan: only the declared fields are stored, at every depth', () => {
  const w = makeWorld();
  const out = w.call('plan', { plan: JSON.stringify({ ...PLAN, mood: 'cheerful', week: PLAN.week.map(d => ({ ...d, note: 'a note', items: d.items.map(i => ({ ...i, secret: 'x' })) })) }) }, { who: 'ling' });
  assert.equal(out.ok, true);
  const record = w.records.find(r => r.kind === 'plan');
  assert.deepEqual(Object.keys(record).sort(), ['at', 'days_per_week', 'device', 'focus', 'id', 'kind', 'minutes_per_day', 'week', 'why']);
  for (const d of record.week) {
    assert.deepEqual(Object.keys(d).sort(), ['day', 'items']);
    for (const i of d.items) assert.deepEqual(Object.keys(i).sort(), ['kind', 'label', 'minutes']);
  }
});

// ---- where a line's words came from (core records.mjs LINE_SOURCES) ---------------------------------------------
test('End of a typed talk: a row the engine marked heard is a `device` line; a typed row carries no mark, as before', () => {
  const rows = [
    { from_id: 'ling', content: 'Tell me about your week.', timestamp: 1000 },
    { from_id: 'user', content: 'Yesterday I go to the office.', timestamp: 1010, heard: true },
    { from_id: 'ling', content: 'And then?', timestamp: 1020 },
    { from_id: 'user', content: 'Then I meet my friend.', timestamp: 1030 },
    { from_id: 'user', content: 'We eat dinner together.', timestamp: 1040, heard: false },
    { from_id: 'ling', content: 'Nice.', timestamp: 1050, heard: true }, // the mark is a person's: never on her line
  ];
  const talk = { id: 's', language: 'en', scene: 'work', started: '2026-11-02T19:30:00.000Z', chat_session: 'c', anchor: null };
  const closed = closeTalk(talk, rows, '2026-11-02T19:35:00.000Z', false);
  assert.deepEqual(closed.fields.lines, [
    { who: 'teacher', text: 'Tell me about your week.' },
    { who: 'student', text: 'Yesterday I go to the office.', src: 'device' },
    { who: 'teacher', text: 'And then?' },
    { who: 'student', text: 'Then I meet my friend.' },
    { who: 'student', text: 'We eat dinner together.' },
    { who: 'teacher', text: 'Nice.' },
  ]);
});

// D5: the Mac's own recogniser is Apple's on-device recognition, which repairs grammar. So a row it heard may not be
// quoted for a mistake, and the typed row beside it may (records.mjs isVerbatim is the one rule).
test('a mistake may be quoted from a typed row, never from a row the Mac\'s recogniser heard', () => {
  const rows = [
    { from_id: 'ling', content: 'Tell me about your week.', timestamp: 1000 },
    { from_id: 'user', content: 'Yesterday I go to the office.', timestamp: 1010, heard: true },
    { from_id: 'ling', content: 'And then?', timestamp: 1020 },
    { from_id: 'user', content: 'Then I meet my friend.', timestamp: 1030 },
    { from_id: 'user', content: 'We eat dinner together.', timestamp: 1040 },
  ];
  const talk = { id: 's', language: 'en', scene: 'work', started: '2026-11-02T19:30:00.000Z', chat_session: 'c', anchor: null };
  const [heardLine, typedLine] = closeTalk(talk, rows, '2026-11-02T19:35:00.000Z', false).fields.lines.filter(l => l.who === 'student');
  assert.equal(isVerbatim(heardLine), false);
  assert.equal(isVerbatim(typedLine), true);
});
