// A live talk through the REAL door (scripts/door.mjs as a program, as the engine runs it): Begin live -> Heard for every
// line -> End -> the review. The same lesson twice, in two scratch saves: once with every student line as the voice
// service's transcript (vendor), once as heard by this device (device). A mistake is refused on the first and taken on
// the second; a habit on the transcript lines is taken.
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

test('the real door: Begin live, Heard for every line, End; a mistake quoting the transcript is refused, the same sentences heard by the device are taken, a habit on the transcript stands', () => {
  const home = makeHome();
  try {
    const vendor = liveLesson(home, 'vendor', 'vendor');
    assert.equal(vendor.end.student_lines, fixture.lines.filter(l => l.who === 'student').length);
    const record = home.read(home.data('saves', 'vendor', 'log.jsonl')).trim().split('\n').map(l => JSON.parse(l)).flat().find(r => r.kind === 'session');
    assert.ok(record.lines.filter(l => l.who === 'student').every(l => l.src === 'vendor'));
    assert.ok(record.lines.filter(l => l.who === 'teacher').every(l => !('src' in l)));

    const refused = finding(home, 'vendor', vendor.session, mistakeOnly);
    assert.equal(refused.ok, false);
    assert.deepEqual([...new Set(refused.refused.map(r => r.why))], ['spoken_not_verbatim', 'weakness_too_few_quotes']);
    assert.equal(refused.next[0].why, 'spoken_not_verbatim');
    assert.match(refused.next[0].do, /\[transcribed\]/);

    const habit = finding(home, 'vendor', vendor.session, habitOnly);
    assert.equal(habit.ok, true, JSON.stringify(habit));

    const device = liveLesson(home, 'device', 'device');
    const taken = finding(home, 'device', device.session, mistakeOnly);
    assert.equal(taken.ok, true, JSON.stringify(taken));
    const view = home.run('view', { save: 'device' }, { now: later }).reply;
    assert.equal(view.weaknesses[0].key, 'past_tense_dropped');
    assert.deepEqual(view.unproven, []);
    console.log('door run: vendor save -> ' + refused.refused.map(r => r.why).join(', ') + '; habit on vendor lines -> ok; device save, the same mistake -> ok, ' + view.weaknesses[0].count + ' quotes');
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
