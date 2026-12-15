// After-class settlement, end to end through lesson.mjs (the one entry the Mac's door and the phone share): Begin, the talk, End,
// Analyse, Finding, then the view and the next lesson's brief. The core gate's own cases are core/test/settle.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { call, applyChanges, openState, tailsFrom } from '../scripts/lesson.mjs';
import { readShipped } from '../scripts/store.mjs';
import { fixtureLog } from '../core/test/support.mjs';
import { talkRows, readText } from './support.mjs';
import { parseRows } from '../scripts/transcript.mjs';
import { jsonl } from './support.mjs';
import { otherLog } from './briefs.mjs';

const shipped = readShipped();
const practiceFiles = { ...shipped, ladders: {} };
const CHAT = 'chat-main';
const LESSON_A = '2026-11-24T10:00:00.000Z';
const LESSON_B = '2026-11-25T10:00:00.000Z';
const at = (iso, minutes) => new Date(Date.parse(iso) + minutes * 60000).toISOString();

// One student's phone: the log as lines, and every verb through `call` as the page makes it.
function phone(files, records = fixtureLog()) {
  const me = {
    state: openState({ log: jsonl(records) }),
    chat: { skill: 'lingyu', save: '', rows: parseRows(jsonl([])) },
    n: 0,
    run(verb, flags, now, who = 'page') {
      const env = { now, device: 'phone-aaaaaa', utcOffsetMinutes: 0, language: 'en', sessionId: '', tail: tailsFrom('t' + (me.n++).toString(36)), chats: { [CHAT]: me.chat } };
      const out = call(verb, { for: who, ...flags }, me.state, env, files);
      me.state = applyChanges(me.state, out.changes);
      return out.reply;
    },
    log: () => me.state.records,
  };
  return me;
}

const TALK_A = {
  language: 'en', minutes: 10,
  lines: [
    { who: 'teacher', text: 'Today we practise the past tense. Tell me about yesterday.' },
    { who: 'student', text: 'Yesterday I went to the office and I wrote a report.' },
    { who: 'teacher', text: 'Good. What did you eat for lunch?' },
    { who: 'student', text: 'I ate rice and chicken.' },
    { who: 'teacher', text: 'Homework: write five sentences about your weekend in the past tense.' },
    { who: 'student', text: 'Okay, I will do it.' },
    { who: 'teacher', text: 'Tell me about last week.' },
    { who: 'student', text: 'Last week I visited my friend.' },
  ],
};

// Lesson A: typed. Begin takes the offer's aim; End reads the chat's rows.
function lessonA(me, transcript = TALK_A) {
  const begun = me.run('begin', { language: 'en', scene: 'work', talk_session: CHAT }, LESSON_A);
  assert.equal(begun.ok, true, JSON.stringify(begun));
  me.chat = { ...me.chat, rows: parseRows(jsonl(talkRows({ ...transcript, started: LESSON_A }, Math.floor(Date.parse(LESSON_A) / 1000) + 1))) };
  const ended = me.run('end', { talk: begun.talk.id }, at(LESSON_A, 10));
  assert.equal(ended.ok, true, JSON.stringify(ended));
  return { begun, session: ended.session };
}

const reviewA = {
  level: { low: 'B1', high: 'B2' },
  strengths: ['You told the story in order.'],
  weaknesses: [],
  words: [],
  aim_result: { result: 'met', line: 2 },
  homework_given: [{ task: 'Write five sentences about your weekend in the past tense.', line: 5 }],
  mood_note: 'keen',
};

test('the full path: aim set at Begin, settled after class, shown by the view, and carried into the next lesson\'s brief', () => {
  const me = phone(practiceFiles);
  const { begun, session } = lessonA(me);
  assert.deepEqual(begun.talk.aim, { focus: ['past_tense_dropped'], minutes: 10 });
  assert.deepEqual(me.log().find(r => r.id === session).aim, begun.talk.aim, 'End keeps the aim in the talk\'s record');

  const asked = me.run('analyse', { session }, at(LESSON_A, 30), 'ling');
  assert.equal(asked.ok, true);
  assert.match(asked.instruction, /aim_result: this lesson's aim was to practise Past events told in the present tense for about 10 minutes/);
  assert.match(asked.instruction, /homework_marks: no earlier homework is open: leave it out\./);
  assert.ok('aim_result' in asked.schema.properties && !asked.schema.required.includes('aim_result'));

  const found = me.run('finding', { session, reply: JSON.stringify(reviewA), say: 'You told the story in order.' }, at(LESSON_A, 31), 'ling');
  assert.equal(found.ok, true, JSON.stringify(found));
  assert.deepEqual(found.dropped, []);
  const record = me.log().find(r => r.kind === 'finding' && r.session === session);
  assert.deepEqual(record.aim_result, { result: 'met', line: 2 });
  assert.deepEqual(record.homework_given, [{ task: 'Write five sentences about your weekend in the past tense.', line: 5 }]);
  assert.equal(record.mood_note, 'keen');

  const seen = me.run('view', {}, LESSON_B);
  assert.deepEqual(seen.last_lesson.aim_result, { result: 'met', line: 2 });
  assert.deepEqual(seen.homework.map(h => [h.id, h.state, h.task]), [[session + '#L5', 'open', 'Write five sentences about your weekend in the past tense.']]);
  assert.equal(seen.unproven.length, 0, 'the settled finding is proven');
  assert.equal(seen.offer.homework.length, 1, 'the next lesson\'s offer carries the item to check');

  // Lesson B, spoken: its brief carries the aim's result, the homework not yet checked, and what went well.
  const live = me.run('begin', { language: 'en', scene: 'work', talk_session: CHAT, mode: 'live' }, LESSON_B);
  assert.equal(live.ok, true, JSON.stringify(live));
  assert.match(live.instruction, /- Last lesson: 2026-11-24, yesterday, 10 minutes\. Its aim: Past events told in the present tense; the aim was met\./);
  assert.match(live.instruction, /- Homework from 2026-11-24: "Write five sentences about your weekend in the past tense\.", not checked yet, so ask them first\./);
  assert.match(live.instruction, /- What went well in the last review \(the only past praise you may give\): You told the story in order\./);
  assert.match(live.instruction, /- Noted after the lesson of 2026-11-24: keen/);

  const heard = [['ling', '', 'Did you write the five sentences?'], ['student', 'vendor', 'Yes, I wrote them last night.'], ['ling', '', 'Good. Tell me about your commute.'], ['student', 'vendor', 'Yesterday I go by bus.'], ['ling', '', 'And on the way home?'], ['student', 'vendor', 'I walk home with my friend.'], ['ling', '', 'Say it again.'], ['student', 'vendor', 'I walk home with my friend.']];
  heard.forEach(([who, src, text], i) => assert.equal(me.run('heard', { talk: live.talk.id, who, src, text }, at(LESSON_B, i * 0.5)).ok, true));
  const endedB = me.run('end', { talk: live.talk.id }, at(LESSON_B, 6));
  assert.equal(endedB.ok, true, JSON.stringify(endedB));

  // Its review: Analyse lists the open item with its id; the mark of it stands; a mark of the talk's own item is dropped; `met`
  // for a mistake aim on a voice service's line is written as not_checkable. None of it costs a try or loses the review.
  const askedB = me.run('analyse', { session: endedB.session }, at(LESSON_B, 30), 'ling');
  assert.match(askedB.instruction, new RegExp('^ {4}' + session + '#L5 \\(given 2026-11-24\\): Write five sentences about your weekend in the past tense\\.$', 'm'));
  const reviewB = {
    level: { low: 'B1', high: 'B2' }, strengths: ['You answered at once.'], weaknesses: [], words: [],
    aim_result: { result: 'met', line: 4 },
    homework_marks: [{ of: session + '#L5', state: 'done', line: 2 }, { of: endedB.session + '#L1', state: 'done', line: 2 }],
  };
  const foundB = me.run('finding', { session: endedB.session, reply: JSON.stringify(reviewB), say: 'You answered at once.' }, at(LESSON_B, 31), 'ling');
  assert.equal(foundB.ok, true, JSON.stringify(foundB));
  assert.deepEqual(foundB.dropped.map(d => d.path + ':' + d.why), ['aim_result:aim_met_not_checkable', 'homework_marks.1:homework_mark_unknown_item']);
  assert.deepEqual(me.state.tries, {}, 'the review is finished: no try is left over');

  const after = me.run('view', {}, at(LESSON_B, 40));
  assert.deepEqual(after.last_lesson.aim_result, { result: 'not_checkable', line: null });
  assert.deepEqual(after.homework.map(h => [h.id, h.state, h.mark && h.mark.session]), [[session + '#L5', 'done', endedB.session]]);

  // The lesson after: the record says it plainly.
  const third = me.run('begin', { language: 'en', scene: 'work', talk_session: CHAT, mode: 'live' }, '2026-11-26T10:00:00.000Z');
  assert.equal(third.ok, true, JSON.stringify(third));
  assert.match(third.instruction, /- Homework from 2026-11-24: "Write five sentences about your weekend in the past tense\.", done\./);
  assert.match(third.instruction, /the aim was not checkable from the talk\./);
});

test('a wrong settlement line never costs the review: the finding is written, the part is dropped, and no try is spent', () => {
  const me = phone(practiceFiles);
  const { session } = lessonA(me);
  me.run('analyse', { session }, at(LESSON_A, 30), 'ling');
  const wrong = { ...reviewA, aim_result: { result: 'met', line: 1 }, homework_given: [{ task: 'Write five sentences.', line: 2 }] }; // line 1 and 2: the teacher's and the student's the wrong way round
  const out = me.run('finding', { session, reply: JSON.stringify(wrong), say: 'Good talk.' }, at(LESSON_A, 31), 'ling');
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.deepEqual(out.dropped.map(d => d.path + ':' + d.why), ['aim_result:aim_result_line_not_student', 'homework_given.0:homework_line_not_teacher']);
  const record = me.log().find(r => r.kind === 'finding' && r.session === session);
  assert.ok(!('aim_result' in record) && !('homework_given' in record));
  assert.equal(record.mood_note, 'keen', 'what held up stands');
  assert.deepEqual(me.run('view', {}, LESSON_B).unproven, []);
});

test('a quote of a mistake that fails still costs a try, as it did: only the settlement parts are free', () => {
  const me = phone(practiceFiles);
  const { session } = lessonA(me);
  me.run('analyse', { session }, at(LESSON_A, 30), 'ling');
  const quoted = { ...reviewA, weaknesses: [{ key: 'past_tense_dropped', quotes: [{ text: 'Nobody said this.', better: 'x y' }, { text: 'Nor this.', better: 'a b' }] }] };
  const out = me.run('finding', { session, reply: JSON.stringify(quoted), say: 'x' }, at(LESSON_A, 31), 'ling');
  assert.equal(out.ok, false);
  assert.equal(out.tries_left, 1);
  assert.ok(out.refused.every(r => !/^(aim_result|homework|mood_note)/.test(r.path)), 'the settlement parts are not in the refusal: ' + JSON.stringify(out.refused));
});

test('a unit aim settles through the same gate and advances the next lesson to a new point', () => {
  const me = phone(shipped, otherLog());
  const [first, next] = shipped.ladders['en-general'].bands.find(b => b.band === 'B2').units;
  const transcript = { ...TALK_A, lines: [
    { who: 'teacher', text: first.check },
    { who: 'student', text: first.point.examples[0] },
    { who: 'teacher', text: 'Give another example.' },
    { who: 'student', text: first.point.examples[1] },
    { who: 'teacher', text: 'And one more?' },
    { who: 'student', text: first.point.examples[2] },
  ] };
  const { begun, session } = lessonA(me, transcript);
  assert.deepEqual(begun.talk.aim, { unit: first.id, then: next.id, focus: [], minutes: 10 });
  assert.deepEqual(me.log().find(r => r.id === session).aim, begun.talk.aim);

  const asked = me.run('analyse', { session }, at(LESSON_A, 30), 'ling');
  assert.equal(asked.ok, true);
  assert.ok(asked.instruction.includes(first.can_do));
  const aim_result = { result: 'met', line: 2 };
  const review = { level: reviewA.level, strengths: [], weaknesses: [], words: [], aim_result };
  const found = me.run('finding', { session, reply: JSON.stringify(review), say: 'You met the aim.' }, at(LESSON_A, 31), 'ling');
  assert.equal(found.ok, true, JSON.stringify(found));
  assert.deepEqual(found.dropped, []);
  assert.deepEqual(me.log().find(r => r.kind === 'finding' && r.session === session).aim_result, aim_result);

  const seen = me.run('view', {}, LESSON_B);
  assert.deepEqual(seen.last_lesson.aim_result, aim_result);
  assert.deepEqual(seen.course.done, [first.id]);
  assert.equal(seen.course.last, first.id);
  assert.equal(seen.offer.unit, next.id);
  const live = me.run('begin', { language: 'en', scene: 'work', talk_session: CHAT, mode: 'live' }, LESSON_B);
  assert.equal(live.ok, true, JSON.stringify(live));
  assert.equal(live.talk.aim.unit, next.id);
  assert.ok(live.instruction.split('\n').includes('Last unit’s point (review question only): ' + first.point.name));
  assert.equal(live.instruction.match(/^Rule: .*$/gm)[0], 'Rule: ' + next.point.rule);
});

// ---- locks ------------------------------------------------------------------------------------------------------------
test('LOCK: Analyse shows the model what the gate will accept, from one function (settlementOf over core settlementFor), and no other file of the door asks it', () => {
  const apply = readText('../scripts/apply.mjs');
  assert.equal((apply.match(/settlementFor\(/g) || []).length, 1, 'only settlementOf asks the core');
  assert.equal((apply.match(/settlementOf\(/g) || []).length, 3, 'its definition, and Analyse and the judging of an answer each ask it once');
  assert.ok(/function analyse\b[^]*settlementOf\([^]*\nfunction judgeAnswer\b[^]*settlementOf\(/.test(apply.replace(/\/\/[^\n]*/g, '')), 'the two asks are in analyse and judgeAnswer');
  for (const file of ['lesson.mjs', 'live.mjs', 'store.mjs', 'door.mjs']) assert.ok(!/settlementFor/.test(readText('../scripts/' + file)), file);
  assert.ok(/FREE_PARTS = Object\.freeze\(\['tips', \.\.\.SETTLEMENT_PARTS\]\)/.test(apply), 'a dropped settlement part costs no try, like a tip, by the core\'s own list');
});
