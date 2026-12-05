import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, utimesSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { sessionFixtures, analysisFixtures } from './support.mjs';
import { makeHome, OLD_ROWS } from './door-support.mjs';

const fixtures = sessionFixtures();
const byId = id => fixtures.find(f => f.id === id);
const second = f => Math.floor(Date.parse(f.started) / 1000);
const endTime = f => new Date(Date.parse(f.started) + f.minutes * 60000).toISOString();

// Run a whole fixture talk through the door: Begin, the engine's rows, End.
function haveTalk(home, f, { chat = 'chat-main', scene = 'daily_life', torn = false } = {}) {
  if (!home.exists(home.chatDir(chat))) home.chat(chat, { rows: OLD_ROWS });
  const begin = home.run('begin', { language: f.language, scene, talk_session: chat }, { now: f.started });
  home.speak(chat, f, second(f) + 1, { torn });
  const end = home.run('end', { talk: begin.reply.talk.id }, { now: endTime(f) });
  return { begin: begin.reply, end: end.reply };
}

for (const f of fixtures) {
  test('door, talk ' + f.id + ': End writes the fixture lines read from messages.jsonl, with sane minutes', () => {
    const home = makeHome();
    try {
      const { begin, end } = haveTalk(home, f, { torn: true }); // the engine is mid-row at the end
      assert.equal(begin.ok, true);
      assert.equal(end.ok, true);
      const sessions = home.log().filter(r => r.kind === 'session');
      assert.equal(sessions.length, 1);
      assert.deepEqual(sessions[0].lines, f.lines);
      assert.ok(Math.abs(sessions[0].minutes - f.minutes) <= 1);
      assert.equal(sessions[0].started, f.started);
      assert.match(sessions[0].device, /^mac-[0-9a-f]{6}$/);
      assert.equal(home.exists(home.data('open-talk.json')), false, 'the open talk is cleared');
    } finally { home.remove(); }
  });

  test('door, talk ' + f.id + ': a second End is idempotent, and a bogus `lines` argument is ignored', () => {
    const home = makeHome();
    try {
      const { end } = haveTalk(home, f);
      const before = home.read(home.data('log.jsonl'));
      const again = home.run('end', { talk: end.session, lines: JSON.stringify([{ who: 'student', text: 'invented' }]) });
      assert.deepEqual(again.reply, { ok: false, refused: [{ path: 'talk', why: 'no_open_talk' }] });
      assert.equal(home.read(home.data('log.jsonl')), before);
    } finally { home.remove(); }
  });
}

test('door: End ignores a `lines` argument given on the first End too', () => {
  const home = makeHome();
  try {
    const f = byId('zh-intro');
    home.chat('chat-main', { rows: OLD_ROWS });
    home.run('begin', { language: 'zh', scene: 'work', talk_session: 'chat-main' }, { now: f.started });
    home.speak('chat-main', f, second(f) + 1);
    const end = home.run('end', { talk: home.talkId(), lines: JSON.stringify([{ who: 'student', text: 'I made this up' }]), text: 'x', said: 'y' }, { now: endTime(f) });
    assert.equal(end.reply.ok, true);
    assert.deepEqual(home.log()[0].lines, f.lines);
  } finally { home.remove(); }
});

test('door: a chat that is not the teacher\'s is refused and nothing is written', () => {
  const home = makeHome();
  try {
    home.chat('chat-cfo', { skill: 'cfo', rows: OLD_ROWS });
    for (const chat of ['chat-cfo', 'chat-nothing', '..%2f..', '../..', 'a b']) {
      const out = home.run('begin', { language: 'en', scene: 'work', talk_session: chat });
      assert.deepEqual(out.reply, { ok: false, refused: [{ path: 'talk_session', why: 'not_lingyu_session' }] }, chat);
    }
    assert.equal(home.exists(home.data('open-talk.json')), false);
    assert.equal(home.exists(home.data('log.jsonl')), false);
  } finally { home.remove(); }
});

test('door: the chat deleted under an open talk gives transcript_gone, clears the talk and records nothing', () => {
  const home = makeHome();
  try {
    const f = byId('en-intro');
    home.chat('chat-main', { rows: OLD_ROWS });
    home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: f.started });
    rmSync(home.chatDir('chat-main'), { recursive: true });
    const gone = home.run('end', { talk: home.talkId() });
    assert.deepEqual(gone.reply, { ok: false, refused: [{ path: 'talk', why: 'transcript_gone' }] });
    assert.equal(home.exists(home.data('open-talk.json')), false);
    assert.deepEqual(home.log(), []);
  } finally { home.remove(); }
});

test('door: a chat with no messages file at End is transcript_gone too', () => {
  const home = makeHome();
  try {
    home.chat('chat-main'); // a session folder, nothing said in it yet
    home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: byId('en-intro').started });
    assert.ok(home.exists(home.data('open-talk.json')));
    assert.equal(home.run('end', { talk: home.talkId() }).reply.refused[0].why, 'transcript_gone');
  } finally { home.remove(); }
});

test('door: every call prints exactly one JSON line and exits 0, even for nonsense', () => {
  const home = makeHome();
  try {
    const cases = [
      ['nonsense', {}, 'page'], ['look', {}, 'nobody'], ['look', { save: 'Bad Name' }, 'ling'], ['look', { save: '../x' }, 'ling'],
      ['fact', { key: 'goal' }, 'ling'], ['begin', {}, 'ling'], ['end', {}, 'page'], ['view', { nothing: 'x' }, 'page'], ['', {}, 'page'],
    ];
    for (const [verb, flags, who] of cases) {
      const out = home.run(verb, flags, { who: who === 'nobody' ? 'x' : who });
      assert.equal(out.status, 0, verb);
      assert.equal(out.stdout.trim().split('\n').length, 1, verb + ': ' + out.stdout);
      assert.ok(out.reply && typeof out.reply.ok === 'boolean', verb);
      if (!out.reply.ok) for (const r of out.reply.refused) assert.match(r.why, /^[a-z][a-z0-9_:]*$/, 'a code, not a sentence: ' + r.why);
      assert.equal(out.stderr, '', verb);
    }
    assert.equal(home.run('look', { save: '../x' }, { who: 'ling' }).reply.refused[0].why, 'bad_save');
    assert.equal(home.run('look', {}, { who: 'x' }).reply.refused[0].why, 'bad_for');
    assert.equal(home.run('nonsense', {}).reply.refused[0].why, 'unknown_verb');
    assert.equal(home.run('begin', { language: 'en', scene: 'work', talk_session: 'c' }, { who: 'ling' }).reply.refused[0].why, 'page_only');
  } finally { home.remove(); }
});

test('door: a broken state file is a code (error), not a crash', () => {
  const home = makeHome();
  try {
    home.run('look', {}, { who: 'ling' });
    writeFileSync(home.data('log.jsonl'), JSON.stringify({ id: 'x', kind: 'homework', at: '2026-11-02T19:30:00.000Z', device: 'm' }) + '\n');
    const out = home.run('look', {}, { who: 'ling' });
    assert.deepEqual(out.reply, { ok: false, refused: [{ path: '', why: 'error' }] });
    assert.equal(out.status, 0);
    assert.match(out.stderr, /unknown_kind/, 'the cause goes to stderr, not into the reply');
  } finally { home.remove(); }
});

// ---- the teacher's tools through the door ------------------------------------------------------------------
function haveAnalysisTalk(home, name = 'en-intro') {
  const f = byId(name);
  const { end } = haveTalk(home, f);
  return { f, session: end.session, analysis: analysisFixtures().find(a => a.session === name) };
}
const sendFinding = (home, session, reply, say = 'You tell your story clearly.') =>
  home.run('finding', { session, reply: typeof reply === 'string' ? reply : JSON.stringify(reply), say }, { who: 'ling', now: '2026-11-03T09:00:00.000Z' }).reply;

test('door: Analyse then Finding writes the finding and its words, with her paragraph', () => {
  const home = makeHome();
  try {
    const { session, analysis } = haveAnalysisTalk(home);
    const asked = home.run('analyse', { session }, { who: 'ling' }).reply;
    assert.equal(asked.tries_left, 2);
    assert.match(asked.instruction, /STUDENT: /);
    assert.deepEqual(JSON.parse(home.read(home.data('tries.json'))), { [session]: 2 });
    const answer = JSON.parse(JSON.stringify(analysis.good));
    for (const w of answer.weaknesses) for (const q of w.quotes) q.session = session;
    const out = sendFinding(home, session, answer);
    assert.equal(out.ok, true);
    const finding = home.log().find(r => r.kind === 'finding');
    assert.equal(finding.say, 'You tell your story clearly.');
    assert.equal(finding.tips.length, 1, 'the natural quote is a tip on the finding');
    assert.equal(home.log().filter(r => r.kind === 'word').length, analysis.good.words.length);
    assert.equal(home.exists(home.data('tries.json')), false, 'the budget is gone when the finding is written');
    const look = home.run('look', {}, { who: 'ling', now: '2026-11-03T10:00:00.000Z' }).reply;
    assert.equal(look.stage, 'lesson');
    assert.deepEqual(look.unanalysed, []);
  } finally { home.remove(); }
});

test('door: text that is not JSON twice gives up, and the log has no finding', () => {
  const home = makeHome();
  try {
    const { session } = haveAnalysisTalk(home);
    home.run('analyse', { session }, { who: 'ling' });
    const first = sendFinding(home, session, 'Here is my analysis: the student is fine.');
    const { next: firstNext, ...firstRest } = first;
    assert.deepEqual(firstRest, { ok: false, refused: [{ path: 'reply', why: 'not_json' }], tries_left: 1 });
    assert.equal(firstNext[0].why, 'not_json', 'she is told what to do next');
    const second = sendFinding(home, session, '{"level":');
    const { next: secondNext, ...secondRest } = second;
    assert.deepEqual(secondRest, { ok: false, refused: [{ path: 'reply', why: 'not_json' }], gave_up: true, tries_left: 0 });
    assert.equal(secondNext[0].why, 'not_json');
    assert.equal(sendFinding(home, session, '{}').refused[0].why, 'tries_spent');
    assert.deepEqual(home.log().map(r => r.kind), ['session']);
  } finally { home.remove(); }
});

test('door: a quote nobody said is refused with its code and NOTHING is written while a try is left', () => {
  const home = makeHome();
  try {
    const { session, analysis } = haveAnalysisTalk(home);
    home.run('analyse', { session }, { who: 'ling' });
    const answer = JSON.parse(JSON.stringify(analysis.good));
    answer.weaknesses[1].quotes[0].text = 'A sentence that nobody ever said.'; // third_person_s holds two quotes: one gone, the weak point goes with it
    const before = home.read(home.data('log.jsonl'));
    const out = sendFinding(home, session, answer);
    assert.equal(out.ok, false);
    assert.equal(out.tries_left, 1);
    assert.equal(out.refused[0].why, 'quote_not_said');
    assert.equal(home.read(home.data('log.jsonl')), before);
    const second = sendFinding(home, session, answer);
    assert.equal(second.ok, true, 'on the last try the kept parts are written');
    assert.deepEqual(second.dropped.map(d => d.why), ['quote_not_said', 'weakness_too_few_quotes']);
  } finally { home.remove(); }
});

test('door: a tip on a weak point\'s own quote is dropped, reported under dropped, costs no try and the rest is written at once', () => {
  const home = makeHome();
  try {
    const { session, analysis } = haveAnalysisTalk(home);
    home.run('analyse', { session }, { who: 'ling' });
    const answer = JSON.parse(JSON.stringify(analysis.good));
    for (const w of answer.weaknesses) for (const q of w.quotes) q.session = session;
    const mistake = answer.weaknesses[0].quotes[0];
    answer.tips = [{ text: mistake.text, better: mistake.better }];
    const first = sendFinding(home, session, answer);
    assert.equal(first.ok, true, 'a dropped tip is not a refusal');
    assert.equal(first.refused, undefined);
    assert.deepEqual(first.dropped, [{ path: 'tips.0', why: 'quote_duplicate' }]);
    const finding = home.log().find(r => r.kind === 'finding');
    assert.deepEqual(finding.tips, [], 'the mistake wins: the sentence is not a tip');
    assert.equal(finding.weaknesses.length, analysis.good.weaknesses.length);
    assert.equal(home.exists(home.data('tries.json')), false, 'the budget is cleared with the finding');
  } finally { home.remove(); }
});

test('door: an answer with no tips at all is written whole, with no tips on the finding', () => {
  const home = makeHome();
  try {
    const { session, analysis } = haveAnalysisTalk(home);
    home.run('analyse', { session }, { who: 'ling' });
    const answer = JSON.parse(JSON.stringify(analysis.good));
    for (const w of answer.weaknesses) for (const q of w.quotes) q.session = session;
    delete answer.tips;
    const out = sendFinding(home, session, answer);
    assert.equal(out.ok, true);
    assert.deepEqual(out.dropped, []);
    assert.deepEqual(home.log().find(r => r.kind === 'finding').tips, []);
  } finally { home.remove(); }
});

test('door: Plan, then the page agrees, then Look and View show it; Look is not for the page\'s verbs', () => {
  const home = makeHome();
  try {
    const plan = { minutes_per_day: 20, days_per_week: 2, focus: ['past_tense_dropped'], week: [{ day: 1, items: [{ kind: 'talk', label: 'Talk', minutes: 20 }] }, { day: 4, items: [{ kind: 'talk', label: 'Talk', minutes: 20 }] }], why: 'A short daily talk.' };
    const made = home.run('plan', { plan: JSON.stringify(plan) }, { who: 'ling', now: '2026-11-03T09:00:00.000Z' }).reply;
    assert.equal(made.ok, true);
    assert.equal(home.run('agree', { plan: made.plan }, { who: 'ling' }).reply.refused[0].why, 'page_only');
    assert.equal(home.run('agree', { plan: made.plan }, { now: '2026-11-03T09:05:00.000Z' }).reply.ok, true);
    const view = home.run('view', {}, { now: '2026-11-05T12:00:00.000Z' }).reply; // a Thursday: day 4
    assert.equal(view.plan.id, made.plan);
    assert.deepEqual(view.today.items, [{ kind: 'talk', label: 'Talk', minutes: 20 }]);
    const over = home.run('plan', { plan: JSON.stringify({ ...plan, minutes_per_day: 10 }) }, { who: 'ling' }).reply;
    assert.deepEqual(over.refused, [{ path: 'plan', why: 'plan_day_over_minutes' }]);
  } finally { home.remove(); }
});

test('door: the facts she keeps, and a scratch save apart from the student\'s own', () => {
  const home = makeHome();
  try {
    assert.equal(home.run('fact', { key: 'goal', value: 'pass the IELTS' }, { who: 'ling' }).reply.ok, true);
    assert.equal(home.run('fact', { key: 'goal', value: 'a scratch goal', save: 'e2e' }, { who: 'ling' }).reply.ok, true);
    assert.equal(home.run('look', {}, { who: 'ling' }).reply.facts.goal, 'pass the IELTS');
    assert.equal(home.run('look', { save: 'e2e' }, { who: 'ling' }).reply.facts.goal, 'a scratch goal');
    assert.ok(home.exists(home.data('saves', 'e2e', 'log.jsonl')));
    assert.equal(home.log().length, 1, 'the main log holds only the main record');
    const devices = [home.data('device.json'), home.data('saves', 'e2e', 'device.json')].map(f => JSON.parse(home.read(f)).device);
    assert.match(devices[0], /^mac-[0-9a-f]{6}$/);
    assert.equal(home.run('look', {}, { who: 'ling' }).reply.ok, true);
    assert.equal(JSON.parse(home.read(home.data('device.json'))).device, devices[0], 'the device id is made once');
  } finally { home.remove(); }
});

test('door: the clock is LINGYU_NOW, and a record id carries the device', () => {
  const home = makeHome();
  try {
    home.run('fact', { key: 'job', value: 'engineer' }, { who: 'ling', now: '2031-05-06T07:08:09.123Z' });
    const record = home.log()[0];
    assert.equal(record.at, '2031-05-06T07:08:09.123Z');
    assert.ok(record.id.startsWith('fact-' + record.device + '-'));
  } finally { home.remove(); }
});

// ---- the lock --------------------------------------------------------------------------------------------------
test('door: eight calls at once all land, one line each', async () => {
  const home = makeHome();
  try {
    const keys = ['studied_for', 'job', 'goal', 'hardest_place', 'exam', 'native_language', 'exam_date', 'correct_when'];
    const results = await Promise.all(keys.map(key => home.runAsync('fact', { key, value: 'v-' + key })));
    assert.ok(results.every(r => r.reply.ok === true), JSON.stringify(results.map(r => r.reply)));
    const facts = home.log().filter(r => r.kind === 'fact');
    assert.deepEqual(facts.map(f => f.key).sort(), keys.slice().sort());
    assert.equal(new Set(facts.map(f => f.id)).size, 8);
    assert.equal(home.exists(home.data('.lock')), false, 'the lock is let go');
  } finally { home.remove(); }
});

test('door: a lock left by a call that died is taken over; a torn last line of the log does not spoil the next record', () => {
  const home = makeHome();
  try {
    home.run('fact', { key: 'job', value: 'a' }, { who: 'ling' });
    writeFileSync(home.data('.lock'), '2147483646'); // no such process
    const old = new Date(Date.now() - 60_000);
    utimesSync(home.data('.lock'), old, old);
    writeFileSync(home.data('log.jsonl'), home.read(home.data('log.jsonl')) + '{"id":"torn","ki');
    const out = home.run('fact', { key: 'goal', value: 'b' }, { who: 'ling' });
    assert.equal(out.reply.ok, true);
    const text = home.read(home.data('log.jsonl'));
    const lines = text.split('\n').filter(Boolean);
    assert.equal(lines.filter(l => { try { JSON.parse(l); return true; } catch { return false; } }).length, 2, 'two whole records');
    assert.ok(lines.includes('{"id":"torn","ki'), 'the torn fragment stays alone on its line');
    const look = home.run('look', {}, { who: 'ling' }).reply;
    assert.deepEqual([look.facts.job, look.facts.goal], ['a', 'b'], 'the door reads past the torn line');
  } finally { home.remove(); }
});

test('door: an open talk sees its student lines and idle minutes through View', () => {
  const home = makeHome();
  try {
    const f = byId('en-intro');
    home.chat('chat-main', { rows: OLD_ROWS });
    home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: f.started });
    home.speak('chat-main', f, second(f) + 1);
    const last = second(f) + 1 + 60 * f.minutes;
    const view = home.run('view', {}, { now: new Date((last + 5 * 60) * 1000).toISOString() }).reply;
    assert.equal(view.open_talk.student_lines, f.lines.filter(l => l.who === 'student').length);
    assert.ok(view.open_talk.idle_minutes >= 5 && view.open_talk.idle_minutes <= 6);
    assert.equal(view.open_talk.idle, false);
  } finally { home.remove(); }
});

// ---- Look: the guide only when needed, and what this chat is ---------------------------------------------
const stageGuideOf = reply => reply.guide || null;

test('door, Look: the stage guide comes the first time in a chat, not on every call, and again when asked', () => {
  const home = makeHome();
  try {
    home.chat('chat-main', { rows: OLD_ROWS });
    const first = home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply;
    assert.ok(stageGuideOf(first) && first.guide_kept === undefined);
    assert.equal(first.guide_due, undefined, 'the internal flag never reaches her');
    const second2 = home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply;
    assert.equal(second2.guide, undefined);
    assert.equal(second2.guide_kept, true);
    assert.equal(second2.stage, first.stage, 'everything else is still there');
    const asked = home.run('look', { guide: 'true' }, { who: 'ling', session: 'chat-main' }).reply;
    assert.equal(asked.guide, first.guide);
    assert.equal(home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply.guide, undefined, 'asking does not make the next one carry it');
    home.chat('chat-other', { rows: OLD_ROWS });
    assert.ok(home.run('look', {}, { who: 'ling', session: 'chat-other' }).reply.guide, 'another chat has not been told yet');
    assert.ok(home.run('look', {}, { who: 'ling' }).reply.guide, 'a call that names no chat always gets it');
  } finally { home.remove(); }
});

test('door, Look: the guide comes again when the stage changed, and when the chat was compacted or emptied', () => {
  const home = makeHome();
  try {
    const f = byId('en-intro');
    home.chat('chat-main', { rows: OLD_ROWS });
    assert.ok(home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply.guide);
    assert.equal(home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply.guide, undefined);
    home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: f.started });
    home.speak('chat-main', f, second(f) + 1);
    home.run('end', { talk: home.talkId() }, { now: endTime(f) });
    const afterTalk = home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply;
    assert.equal(afterTalk.stage, 'judging');
    assert.ok(afterTalk.guide, 'the talk was recorded, so the stage changed: she gets the new stage\'s guide');
    assert.equal(home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply.guide, undefined);
    // the engine compacts the chat: one summary row goes in, her earlier Look result is summarised away
    const rows = home.read(join(home.chatDir('chat-main'), 'messages.jsonl')).split('\n').filter(Boolean);
    rows.splice(2, 0, JSON.stringify({ agent_id: 'ling', from_id: 'compaction', to_id: 'user', content: '[Context compacted — 2 messages summarized]\n\n- x', timestamp: 3, is_observation: false }));
    writeFileSync(join(home.chatDir('chat-main'), 'messages.jsonl'), rows.join('\n') + '\n');
    assert.ok(home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply.guide, 'after a compaction she gets it again');
    assert.equal(home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply.guide, undefined);
    writeFileSync(join(home.chatDir('chat-main'), 'messages.jsonl'), '');
    assert.ok(home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply.guide, 'after a Clear she gets it again');
  } finally { home.remove(); }
});

test('door, Look: the stage changing sends the new guide', () => {
  const home = makeHome();
  try {
    home.chat('chat-main', { rows: OLD_ROWS });
    const first = home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply;
    assert.equal(first.stage, 'first_meeting');
    const stored = JSON.parse(home.read(home.data('guided.json')));
    stored['chat-main'].stage = 'judging'; // as if she was last given another stage's guide
    writeFileSync(home.data('guided.json'), JSON.stringify(stored));
    assert.ok(home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply.guide);
  } finally { home.remove(); }
});

test('door, Look: a chat with no page is told so as facts: not a Lingyu chat, nothing recorded', () => {
  const home = makeHome();
  try {
    home.chat('chat-day', { skill: '', rows: OLD_ROWS });
    const none = home.run('look', {}, { who: 'ling', session: 'chat-day' }).reply;
    assert.deepEqual(none.this_chat, { page: false, talk_recorded: false });
    assert.equal(none.open_talk, null);
    home.chat('chat-main', { rows: OLD_ROWS });
    assert.deepEqual(home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply.this_chat, { page: true, talk_recorded: false });
    home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }, { now: byId('en-intro').started });
    assert.deepEqual(home.run('look', {}, { who: 'ling', session: 'chat-main' }).reply.this_chat, { page: true, talk_recorded: true });
    assert.deepEqual(home.run('look', {}, { who: 'ling', session: 'chat-day' }).reply.this_chat, { page: false, talk_recorded: false }, 'a talk open in another chat is not recorded from this one');
    assert.equal(home.run('look', {}, { who: 'ling' }).reply.this_chat, undefined, 'no chat named: nothing to say');
  } finally { home.remove(); }
});

// The day's session: one for all places, and no app's own. What was said elsewhere in it is no line of a lesson.
test('door, a lesson held in the day: Begin takes it, only the rows said here are its lines, and Look knows whether the student is here', () => {
  const home = makeHome();
  try {
    const f = byId('en-ielts');
    const said = (content, at, place, from = 'user') => ({ agent_id: 'ling', from_id: from, to_id: 'ling', content, timestamp: at, is_observation: false, ...(place ? { place } : {}) });
    home.chat('sess-day-2026-11-02', { skill: '', rows: [...OLD_ROWS, said('what is on today', second(f) - 60, ':home')] });
    const look = () => home.run('look', {}, { who: 'ling', session: 'sess-day-2026-11-02', now: f.started }).reply.this_chat;
    assert.deepEqual(look(), { page: false, talk_recorded: false }, 'she is asked from home');
    const began = home.run('begin', { language: f.language, scene: 'work', talk_session: 'sess-day-2026-11-02' }, { now: f.started }).reply;
    assert.equal(began.ok, true, JSON.stringify(began));
    const file = join(home.chatDir('sess-day-2026-11-02'), 'messages.jsonl');
    const here = home.read(file);
    home.speak('sess-day-2026-11-02', f, second(f) + 1);
    const lesson = home.read(file).slice(here.length).split('\n').filter(Boolean).map(l => ({ place: 'lingyu', ...JSON.parse(l) }));
    const elsewhere = [said('play something quiet', second(f) + 2, 'dj'), said('It is playing.', second(f) + 3, 'dj', 'ling'), said('an old row of home', second(f) + 4, null)];
    writeFileSync(file, here + [lesson[0], ...elsewhere, ...lesson.slice(1)].map(r => JSON.stringify(r)).join('\n') + '\n');
    assert.deepEqual(look(), { page: true, talk_recorded: true });
    const end = home.run('end', { talk: home.talkId() }, { now: endTime(f) }).reply;
    assert.equal(end.ok, true);
    assert.deepEqual(home.log().find(r => r.kind === 'session').lines, f.lines, 'the lesson is whole, and nothing else is in it');
  } finally { home.remove(); }
});

test('door, End: a talk through a compacted file (a summary before and inside it) is kept whole', () => {
  const home = makeHome();
  try {
    const f = byId('en-ielts');
    home.chat('chat-main', { rows: OLD_ROWS });
    home.run('begin', { language: f.language, scene: 'work', talk_session: 'chat-main' }, { now: f.started });
    home.speak('chat-main', f, second(f) + 1);
    const file = join(home.chatDir('chat-main'), 'messages.jsonl');
    const rows = home.read(file).split('\n').filter(Boolean);
    const summary = at => JSON.stringify({ agent_id: 'ling', from_id: 'compaction', to_id: 'user', content: '[Context compacted — 9 messages summarized]\n\n- x', timestamp: at, is_observation: false });
    rows.splice(1, 0, summary(2));
    rows.splice(20, 0, summary(second(f) + 100));
    writeFileSync(file, rows.join('\n') + '\n');
    const end = home.run('end', { talk: home.talkId() }, { now: endTime(f) }).reply;
    assert.equal(end.ok, true);
    assert.equal(end.partial, undefined);
    assert.deepEqual(home.log().find(r => r.kind === 'session').lines, f.lines);
  } finally { home.remove(); }
});
