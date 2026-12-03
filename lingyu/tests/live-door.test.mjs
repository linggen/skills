// A live talk through the REAL door (scripts/door.mjs as a program, as the engine runs it): Begin live -> Heard for every
// line -> End -> the review. The same lesson twice, in two scratch saves: once with every student line as the voice
// service's transcript (vendor), once as this Mac's recogniser heard it (device), once typed after the voice was gone.
// A mistake is refused on the first two (D5: a recogniser may repair a slip) and taken on the third; a habit on the
// recogniser's lines is taken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeHome } from './door-support.mjs';
import { sessionFixtures, analysisFixtures } from './support.mjs';

const fixture = sessionFixtures().find(f => f.id === 'en-intro');
const analysis = analysisFixtures().find(a => a.session === 'en-intro');
const at = i => new Date(Date.parse(fixture.started) + i * 20_000).toISOString();
const ended = at(fixture.lines.length);
const later = new Date(Date.parse(ended) + 60_000).toISOString();

// The lesson in one save, every student line from `src`. Returns the session id and the door's replies of the run.
function liveLesson(home, save, src) {
  home.chat('chat-' + save, { rows: [], save });
  const begin = home.run('begin', { language: 'en', scene: 'first_meeting', talk_session: 'chat-' + save, mode: 'live', save }, { now: at(0) }).reply;
  assert.equal(begin.ok, true, JSON.stringify(begin));
  fixture.lines.forEach((line, i) => {
    const flags = { talk: begin.talk.id, who: line.who === 'student' ? 'student' : 'ling', text: line.text, save, ...(line.who === 'student' ? { src } : {}) };
    const reply = home.run('heard', flags, { now: at(i) }).reply;
    assert.deepEqual(reply, { ok: true, talk: begin.talk.id, lines: i + 1 });
  });
  const open = JSON.parse(readFileSync(home.data('saves', save, 'open-talk.json'), 'utf8'));
  assert.equal(open.heard.length, fixture.lines.length, 'store.mjs keeps the heard lines beside the open talk');
  const end = home.run('end', { talk: begin.talk.id, save }, { now: ended }).reply;
  assert.equal(end.ok, true, JSON.stringify(end));
  assert.equal(home.exists(home.data('saves', save, 'open-talk.json')), false, 'End clears the open talk and its lines');
  assert.equal(home.run('analyse', { session: end.session, save }, { who: 'ling', now: later }).reply.ok, true);
  return { session: end.session, end };
}

const finding = (home, save, session, answer) => home.run('finding', { session, reply: JSON.stringify(answer), say: 'You kept the talk going.', save }, { who: 'ling', now: later }).reply;
const mistakeOnly = { ...analysis.good, weaknesses: analysis.good.weaknesses.filter(w => w.key === 'past_tense_dropped'), tips: [], words: [] };
const habitOnly = { ...analysis.good, weaknesses: analysis.good.weaknesses.filter(w => w.key === 'short_answers'), tips: [], words: [] };

test('the real door: Begin live, Heard for every line, End; a mistake quoting a transcript or this Mac\'s recogniser is refused, the same sentences typed are taken, a habit on the recogniser\'s lines stands', () => {
  const home = makeHome();
  try {
    const refusals = [];
    for (const src of ['vendor', 'device']) {
      const spoken = liveLesson(home, src, src);
      assert.equal(spoken.end.student_lines, fixture.lines.filter(l => l.who === 'student').length);
      const record = home.read(home.data('saves', src, 'log.jsonl')).trim().split('\n').map(l => JSON.parse(l)).flat().find(r => r.kind === 'session');
      assert.ok(record.lines.filter(l => l.who === 'student').every(l => l.src === src));
      assert.ok(record.lines.filter(l => l.who === 'teacher').every(l => !('src' in l)));

      const refused = finding(home, src, spoken.session, mistakeOnly);
      assert.equal(refused.ok, false, src);
      assert.deepEqual([...new Set(refused.refused.map(r => r.why))], ['spoken_not_verbatim', 'weakness_too_few_quotes'], src);
      assert.equal(refused.next[0].why, 'spoken_not_verbatim');
      assert.match(refused.next[0].do, /\[transcribed\]/);
      refusals.push(src + ' -> ' + refused.refused.map(r => r.why).join(', '));

      const habit = finding(home, src, spoken.session, habitOnly);
      assert.equal(habit.ok, true, src + ' ' + JSON.stringify(habit));
    }

    const typed = liveLesson(home, 'typed', 'typed');
    const taken = finding(home, 'typed', typed.session, mistakeOnly);
    assert.equal(taken.ok, true, JSON.stringify(taken));
    const view = home.run('view', { save: 'typed' }, { now: later }).reply;
    assert.equal(view.weaknesses[0].key, 'past_tense_dropped');
    assert.deepEqual(view.unproven, []);
    console.log('door run: ' + refusals.join('; ') + '; habit on those lines -> ok; typed save, the same mistake -> ok, ' + view.weaknesses[0].count + ' quotes');
  } finally { home.remove(); }
});

// D11: Linggen Cloud's recogniser wrote the words down as spoken, so the line may carry a mistake, as a typed one does.
test('the real door: a talk whose student lines Linggen Cloud wrote down (cloud_verbatim) keeps them marked, and its mistakes are taken', () => {
  const home = makeHome();
  try {
    const spoken = liveLesson(home, 'cloud_verbatim', 'cloud_verbatim');
    const record = home.read(home.data('saves', 'cloud_verbatim', 'log.jsonl')).trim().split('\n').map(l => JSON.parse(l)).flat().find(r => r.kind === 'session');
    assert.ok(record.lines.filter(l => l.who === 'student').every(l => l.src === 'cloud_verbatim'));
    const taken = finding(home, 'cloud_verbatim', spoken.session, mistakeOnly);
    assert.equal(taken.ok, true, JSON.stringify(taken));
    const view = home.run('view', { save: 'cloud_verbatim' }, { now: later }).reply;
    assert.equal(view.weaknesses[0].key, 'past_tense_dropped');
    assert.deepEqual(view.unproven, []);
  } finally { home.remove(); }
});

test('the real door: Heard is the page\'s; a typed talk takes no spoken line', () => {
  const home = makeHome();
  try {
    home.chat('chat-main', { rows: [] });
    const begin = home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-main' }).reply;
    assert.equal(begin.ok, true);
    const ling = home.run('heard', { talk: begin.talk.id, who: 'student', text: 'I go home.', src: 'device' }, { who: 'ling' }).reply;
    assert.equal(ling.refused[0].why, 'page_only');
    assert.equal(ling.next[0].why, 'page_only');
    assert.equal(home.run('heard', { talk: begin.talk.id, who: 'student', text: 'I go home.', src: 'device' }).reply.refused[0].why, 'talk_typed');
  } finally { home.remove(); }
});

// A dropped line with no handle: the page asks the door (Resume) for the instruction again. It is the same maker's, with
// the talk so far appended door-side (newest lines, under the heading that says not to greet again); Resume writes
// nothing, and is the page's alone.
test('the real door: Resume answers Begin\'s instruction with the talk so far appended; refused for the teacher, a talk not open and a typed talk', () => {
  const home = makeHome();
  try {
    home.chat('chat-live', { rows: [] });
    const begin = home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-live', mode: 'live' }).reply;
    assert.equal(begin.ok, true);
    const said = [['ling', 'Hi Alex, how was your weekend?'], ['student', 'I go to the lake with my family.'], ['ling', 'The lake! What did you do there?']];
    said.forEach(([who, text], i) => assert.equal(home.run('heard', { talk: begin.talk.id, who, text, ...(who === 'student' ? { src: 'vendor' } : {}) }, { now: '2026-11-02T19:30:0' + (i + 1) + '.000Z' }).reply.ok, true));
    const logBefore = home.log().length;
    const resumed = home.run('resume', { talk: begin.talk.id }, { now: '2026-11-02T19:30:09.000Z' }).reply;
    assert.equal(resumed.ok, true, JSON.stringify(resumed));
    assert.deepEqual(Object.keys(resumed).sort(), ['instruction', 'ok', 'talk', 'tools'], 'the page gets the words, not the picture or the lines');
    assert.ok(resumed.instruction.startsWith(begin.instruction.trimEnd()), 'the same maker\'s words as Begin\'s');
    assert.ok(resumed.instruction.endsWith('The talk so far (the line dropped; go on from here without greeting again):\nLing: Hi Alex, how was your weekend?\nStudent: I go to the lake with my family.\nLing: The lake! What did you do there?\n'), resumed.instruction.slice(-300));
    assert.equal(home.log().length, logBefore, 'Resume writes nothing');
    assert.equal(home.run('resume', { talk: begin.talk.id }, { who: 'ling' }).reply.refused[0].why, 'page_only');
    assert.equal(home.run('resume', { talk: 's-nowhere' }).reply.refused[0].why, 'no_open_talk');
    home.run('end', { talk: begin.talk.id }, { now: '2026-11-02T19:31:00.000Z' });
    home.chat('chat-typed', { rows: [] });
    const typed = home.run('begin', { language: 'en', scene: 'work', talk_session: 'chat-typed' }, { now: '2026-11-02T19:32:00.000Z' }).reply;
    assert.equal(typed.ok, true, JSON.stringify(typed));
    assert.equal(home.run('resume', { talk: typed.talk.id }, { now: '2026-11-02T19:32:01.000Z' }).reply.refused[0].why, 'talk_typed');
  } finally { home.remove(); }
});
