// Task OzyHhSDfNO (faults 4a, 4b): the after-class review knows the unit's slips, and does not judge a drill answer (a repeat, a swap,
// a re-say) as the student's own speech. The fixture is a real spoken class (the unit "Past simple and present perfect", the lines as
// the door holds them once every heard line of hers is kept): analysis.mjs isDrillAnswer is the one rule, the request marks `[drill]`,
// and the gate refuses a habit quoted from such a line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, analysisRequest, acceptAnalysis, view } from '../index.mjs';
import { isDrillAnswer } from '../analysis.mjs';
import { readJson, UTC } from './support.mjs';

const T = text => ({ who: 'teacher', text });
const S = (text, src) => ({ who: 'student', text, ...(src ? { src } : {}) });
// Student lines are what this Mac heard (`device`), as in the class.
const CLASS = src => [
  /* 1 */ T('Welcome. Today\'s point is past simple and present perfect. Are you ready?'),
  /* 2 */ S('Yes, I\'m ready. I have seen my daughter yesterday.', src),
  /* 3 */ T('Almost. With yesterday, use the past simple. Say, I saw my daughter yesterday. Now, today\'s point. Tell me about a place you have visited and when you went there.'),
  /* 4 */ S('I have been to the hospital last week.', src),
  /* 5 */ T('Good try. With last week, use the past simple. Say, I went to the hospital last week. Say that again, please.'),
  /* 6 */ T('Good. Now let\'s practice. Repeat after me. I went there last year.'),
  /* 7 */ S('I went there last year.', src),
  /* 8 */ T('Good. Now say, I\'ve never seen so much snow.'),
  /* 9 */ S('I have never seen so much snow.', src),
  /* 10 */ T('Good. Now swap a word. Say, I\'ve never tried skiing, but with made a snowman.'),
  /* 11 */ S('Sorry, one quick question before we go on. Do you remember what my daughter is called?', src),
  /* 12 */ T('I don\'t know her name yet. You haven\'t told me. What is her name?'),
  /* 13 */ S('My daughter is Mia. She is seven years old.', src),
  /* 14 */ T('Noted. Mia, seven. Now back to the practice. Say, I\'ve never tried skiing, but with made a snowman.'),
  /* 15 */ T('Say it like this. I\'ve never made a snowman.'),
  /* 16 */ T('Good. Now with been to Boston.'),
  /* 17 */ S('I\'ve never been to Boston.', src),
  /* 18 */ T('Good. Now, spot my mistake. I say, We\'ve gone to Chicago last year.'),
  /* 19 */ S('We went to Chicago last year.', src),
  /* 20 */ T('Right. Now, a real question. Have you ever made a snowman, or been in a big storm? Tell me when.'),
  /* 21 */ S('I have made a snowman last winter with Mia.', src),
  /* 22 */ T('Almost. With last winter, use the past simple. Say, I made a snowman last winter with Mia.'),
  /* 23 */ S('I made a snowman last winter with Mia.', src),
  /* 24 */ T('Good. Now, have you ever been in a really big storm?'),
  /* 25 */ S('Yes, I have been in a big storm last year.', src),
  /* 26 */ T('Almost. With last year, use the past simple. Say, I was in a big storm last year.'),
  /* 27 */ S('I was in a big storm last year.', src),
  /* 28 */ T('Perfect. What happened in that storm?'),
  /* 29 */ S('The wind was so strong, and I couldn\'t walk.', src),
  /* 30 */ T('That sounds scary. Did you stay inside?'),
  /* 31 */ T('Good. Let\'s stop here. For homework, tell me one thing you have never done, and one thing you did last week.'),
  /* 32 */ S('I have never been to London. I did laundry last week.', src),
  /* 33 */ T('Both right. You can press End now, or stay and talk about anything.'),
];
const talk = (lines, id = 'class') => make('session', { language: 'en', scene: 'lesson', started: '2026-12-18T22:00:00.000Z', minutes: 10, lines }, { device: 'mac', now: '2026-12-18T22:10:00.000Z', id });
const unit = readJson('../../references/ladder/en-general.json').bands.flatMap(b => b.units).find(u => u.id === 'b1-01');

const repeatsAndRetells = [7, 9, 17, 19, 23, 27]; // the repeat (two), the swap, the spot-the-mistake, the two re-says
const free = [2, 13, 21, 25, 29]; // "Are you ready?", "What is her name?", the snowman question, the storm question, "What happened…?"
// Marked too, and wrongly: no question came before them (the speaking check "Tell me about a place…", the student's own aside, the
// homework "tell me one thing…"). That is a safe error: it only keeps a habit quote off them, mistakes and words may still stand on them.
const markedToo = [4, 11, 32];

test('isDrillAnswer: on a real class the six drill answers are marked, and the answers to a question are not', () => {
  const lines = CLASS('device');
  const drilled = lines.map((l, i) => i + 1).filter(n => lines[n - 1].who === 'student' && isDrillAnswer(lines, n - 1));
  assert.deepEqual(drilled, [...repeatsAndRetells, ...markedToo].sort((a, b) => a - b));
  for (const n of free) assert.equal(isDrillAnswer(lines, n - 1), false, 'line ' + n + ' is their own speech');
});

test('isDrillAnswer: no question before it, or its words inside the teacher line (case and punctuation aside); no teacher line, no drill', () => {
  const ask = (teacher, student) => isDrillAnswer([T(teacher), S(student)], 1);
  assert.equal(ask('Say, I went there last year.', 'i went THERE last year'), true, 'no question');
  assert.equal(ask('Say it again? I\'ve never been to Boston, remember.', 'I\'ve never been to Boston'), true, 'a question, but their words are in her line');
  assert.equal(ask('Did you go there?', 'Yes, I went there last year.'), false);
  assert.equal(ask('你去过北京吗？', '去过。'), false);
  assert.equal(ask('你说：我去过北京。', '我去过北京'), true, 'it works the same in Chinese');
  assert.equal(ask('Did you go? Yes, I did!', '...'), false, 'nothing to compare');
  assert.equal(isDrillAnswer([S('Hello.')], 0), false, 'no teacher line before it');
  assert.equal(isDrillAnswer([T('Say it.'), S('It.'), S('And more.')], 2), true, 'the teacher line before is the nearest one, past another student line');
  assert.equal(isDrillAnswer([T('Say it.')], 0), false, 'a teacher line is never a drill answer');
});

test('the request marks a drill answer [drill] (beside [transcribed]), the rule is said only then, and the free answers carry no mark', () => {
  const lines = CLASS('device');
  const { instruction } = analysisRequest(talk(lines), view([], '2026-12-18T23:00:00.000Z', UTC), { meaningLanguage: 'English' });
  for (const n of repeatsAndRetells) assert.ok(instruction.includes('\n' + n + '. STUDENT [transcribed] [drill]: ' + lines[n - 1].text), 'line ' + n);
  for (const n of free) assert.ok(instruction.includes('\n' + n + '. STUDENT [transcribed]: ' + lines[n - 1].text), 'line ' + n);
  assert.ok(!/TEACHER[^:]*\[drill\]/.test(instruction), 'a teacher line is never marked');
  assert.match(instruction, /A line marked \[drill\] .* never the quote of a habit/);
  const typed = analysisRequest(talk([T('What did you do?'), S('I went home.')]), null, { meaningLanguage: 'English' }).instruction;
  assert.ok(!typed.includes('[drill]'), 'a talk with no drill has no mark and no rule');
});

// A habit needs three quotes from different lines (weaknesses.mjs). `src` none: a typed class, so a mistake may stand on any line.
const habit = lines => ({ key: 'short_answers', quotes: lines.map(text => ({ text, better: text.replace(/\.$/, '') + ', and I liked it very much.' })) });
const accepted = (weaknesses, src) => { const session = talk(CLASS(src)); return acceptAnalysis({ level: { low: 'A2', high: 'B1' }, strengths: [], weaknesses, words: [] }, session, [session]); };

test('the gate: a habit quoted from a [drill] line is refused; a habit from the free answers is kept', () => {
  const refused = accepted([habit(['I went there last year.', 'I\'ve never been to Boston.', 'I was in a big storm last year.'])], 'device');
  assert.deepEqual(refused.rejected.map(r => r.why), ['quote_drill_answer', 'quote_drill_answer', 'quote_drill_answer', 'weakness_too_few_quotes']);
  assert.deepEqual(refused.finding.weaknesses, []);
  const kept = accepted([habit(['My daughter is Mia. She is seven years old.', 'I have made a snowman last winter with Mia.', 'The wind was so strong, and I couldn\'t walk.'])], 'device');
  assert.equal(kept.rejected, undefined, JSON.stringify(kept.rejected));
  assert.deepEqual(kept.finding.weaknesses.map(w => w.key), ['short_answers']);
});

test('the gate: a mistake, a tip and a word may still stand on a [drill] line (D5 is its own rule: a typed class here)', () => {
  const mistake = { key: 'present_perfect_misuse', quotes: [
    { text: 'I have been to the hospital last week.', better: 'I went to the hospital last week.' },
    { text: 'I have made a snowman last winter with Mia.', better: 'I made a snowman last winter with Mia.' },
  ] };
  const session = talk(CLASS(undefined));
  const out = acceptAnalysis({ level: { low: 'A2', high: 'B1' }, strengths: [], weaknesses: [mistake], words: [{ text: 'snowman', meaning: 'a figure made of snow', line: 23 }], tips: [{ text: 'I was in a big storm last year.', better: 'There was a big storm last year.' }] }, session, [session]);
  assert.equal(out.rejected, undefined, JSON.stringify(out.rejected));
  assert.equal(isDrillAnswer(session.lines, 3), true, 'line 4 is a drill answer by the rule');
  assert.deepEqual(out.finding.weaknesses.map(w => w.key), ['present_perfect_misuse']);
  assert.equal(out.finding.tips.length, 1);
  assert.equal(out.finding.words.length, 1);
});

test('the request gives the unit\'s rule and slips as facts (the ladder\'s point.rule and point.slips)', () => {
  assert.ok(unit && unit.point.slips.length >= 2 && unit.point.rule, 'the ladder unit this test reads has a rule and slips: the lock looks at the wrong thing');
  const session = talk(CLASS('device'), 'class-aim');
  const withAim = { ...session, aim: { focus: [], minutes: 10, unit: unit.id } };
  const { instruction } = analysisRequest(withAim, null, { meaningLanguage: 'English', settlement: { unit } });
  assert.ok(instruction.includes('The unit\'s rule: ' + unit.point.rule));
  for (const slip of unit.point.slips) assert.ok(instruction.includes('"' + slip.said + '" -> "' + slip.better + '"'), slip.said);
  const bare = analysisRequest(withAim, null, { meaningLanguage: 'English', settlement: { unit: { can_do: 'x', point: { name: 'X' } } } }).instruction;
  assert.ok(!bare.includes('The unit\'s rule') && !bare.includes('common slips'), 'a unit with neither says nothing of them');
});
