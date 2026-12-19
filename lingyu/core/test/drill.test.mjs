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
// The lines of the class as the door holds them once every heard line of hers is kept (the order of the chat log: her lines cut short by
// the voice service, and the lines she said twice, are in): the unit "Past simple and present perfect". Student lines are what this
// Mac heard (`device`). The tail of goodbyes is left off.
const CLASS = src => [
  /* 1 */ T('Welcome. You are about A2 to B1 right now. This course has eight units, working towards B1. By the end, you can talk about your experiences and say when things happened, and explain what you will do if something possible happens. We will do ten minutes a day, five days a week. You can change that any time, just tell me in the chat after the lesson. Today\'s point is past simple and present perfect. Are you ready?'),
  /* 2 */ S('Yes, I\'m ready. I have seen my daughter yesterday.', src),
  /* 3 */ T('Almost. With yesterday, use the past simple. Say, I saw my daughter yesterday. Now, today\'s point. Tell me about a place you have visited and when you went there.'),
  /* 4 */ S('I have been to the hospital last week.', src),
  /* 5 */ T('Good try. With last week, use the past simple. Say, I went to the hospital last week. Say that again, please.'),
  /* 6 */ T('Good try. With last week, use the past simple. Say, I went to the hospital last week. Say that again, please.'),
  /* 7 */ T('Good. Now let\'s practice. Repeat after me. I went there last year.'),
  /* 8 */ S('I went there last year.', src),
  /* 9 */ T('Good. Now say, I\'ve never seen so much snow.'),
  /* 10 */ S('I have never seen so much snow.', src),
  /* 11 */ T('Good. Now swap a word. Say, I\'ve never tried skiing, but with made a snowman.'),
  /* 12 */ S('Sorry, one quick question before we go on. Do you remember what my daughter is called?', src),
  /* 13 */ T('I don\'t know her name yet. You haven\'t told me. What is her name?'),
  /* 14 */ S('My daughter is Mia. She is seven years old.', src),
  /* 15 */ T('Noted. Mia, seven. Now back to the practice. Say, I\'ve never tried skiing, but with made a snowman.'),
  /* 16 */ T('Noted. Mia, seven. Now back to the practice. Say, I\'ve never tried skiing, but with made a snowman.'),
  /* 17 */ T('Say it like this. I\'ve never made a snowman.'),
  /* 18 */ T('Good. Now with been to Boston.'),
  /* 19 */ S('I\'ve never been to Boston.', src),
  /* 20 */ T('Good. Now, spot my mistake. I say, We\'ve gone to Chicago last year.'),
  /* 21 */ S('We went to Chicago last year.', src),
  /* 22 */ T('Right. Now, a real question. Have you ever made a snowman, or been in a big storm? Tell me when.'),
  /* 23 */ S('I have made a snowman last winter with Mia.', src),
  /* 24 */ T('Almost. With last winter, use the past simple. Say, I made a snowman last winter with Mia.'),
  /* 25 */ T('Good. Now, have you…'),
  /* 26 */ S('I made a snowman last winter with Mia.', src),
  /* 27 */ T('Good. Now, have you ever been in a really big storm?'),
  /* 28 */ T('Have you ever been in a…'),
  /* 29 */ S('Yes, I have been in a big storm last year.', src),
  /* 30 */ T('Almost. With last year, use the past simple. Say, I was in a big storm last year.'),
  /* 31 */ T('Almost. With last year, use the past simple. Say, I was in a big storm last year.'),
  /* 32 */ S('I was in a big storm last year.', src),
  /* 33 */ T('Perfect. What happened in that storm?'),
  /* 34 */ S('The wind was so strong, and I couldn\'t walk.', src),
  /* 35 */ T('That sounds scary. Did you stay inside?'),
  /* 36 */ T('Good. Let\'s stop here. You used the past simple well with finished times like last year. For homework, tell me one thing you have never done, and one thing you did last week.'),
  /* 37 */ S('I have never been to London. I did laundry last week.', src),
  /* 38 */ T('Both right. You can press End now, or stay and talk about anything.'),
];
const talk = (lines, id = 'class') => make('session', { language: 'en', scene: 'lesson', started: '2026-12-18T22:00:00.000Z', minutes: 10, lines }, { device: 'mac', now: '2026-12-18T22:10:00.000Z', id });
const unit = readJson('../../references/ladder/en-general.json').bands.flatMap(b => b.units).find(u => u.id === 'b1-01');

const repeatsAndRetells = [8, 10, 19, 21, 26, 32]; // the repeat (two), the swap, the spot-the-mistake, the two re-says
const free = [2, 14, 23, 29, 34, 37]; // "Are you ready?", "What is her name?", the snowman question, the storm question (whose cut second line has no ?), "What happened…?", the homework (after "Did you stay inside?")
// Not marked though no question came before them: the speaking check "Tell me about a place…" (a cue card) and the student's own aside.
const freeWithoutQuestion = [4, 12];

test('isDrillAnswer: on a real class the six drill answers are marked, and the answers to a question are not', () => {
  const lines = CLASS('device');
  const drilled = lines.map((l, i) => i + 1).filter(n => lines[n - 1].who === 'student' && isDrillAnswer(lines, n - 1));
  assert.deepEqual(drilled, repeatsAndRetells);
  for (const n of [...free, ...freeWithoutQuestion]) assert.equal(isDrillAnswer(lines, n - 1), false, 'line ' + n + ' is their own speech');
});

test('isDrillAnswer: most of the student\'s words are hers from just before; a short answer, a cue card\'s answer and a reply to a question are theirs', () => {
  const ask = (teacher, student) => isDrillAnswer([T(teacher), S(student)], 1);
  assert.equal(ask('Say, I went there last year.', 'i went THERE last year'), true, 'her words given back (case and punctuation aside)');
  assert.equal(ask('Say it again? I\'ve never been to Boston, remember.', 'I have never been to Boston'), true, 'a short form is its full words');
  assert.equal(ask('Now, spot my mistake. We\'ve gone to Chicago last year.', 'We went to Chicago last year.'), true, 'a mistake spotted: most of her words');
  assert.equal(ask('Did you go there?', 'Yes, I went there last year.'), false);
  assert.equal(ask('Describe a place you have visited.', 'I visited Paris last summer with my family.'), false, 'a cue card asks no question: its answer is free');
  assert.equal(ask('Tell me more.', 'We walked by the river and ate fish every night.'), false);
  assert.equal(ask('你去过北京吗？', '去过。'), false, 'a short answer echoes her words and is still theirs');
  assert.equal(ask('Have you ever been to Boston?', 'Yes, I have.'), false);
  assert.equal(ask('你说：我去过北京。', '我去过北京'), true, 'it works the same in Chinese');
  assert.equal(ask('Did you go? Yes, I did!', '...'), false, 'nothing to compare');
  assert.equal(isDrillAnswer([S('Hello there my friend.')], 0), false, 'no teacher line before it');
  assert.equal(isDrillAnswer([T('Say, I went there last year.'), S('Okay.'), S('I went there last year.')], 2), true, 'her line before, past another student line');
  assert.equal(isDrillAnswer([T('Say it.')], 0), false, 'a teacher line is never a drill answer');
  assert.equal(isDrillAnswer([T('Now, say: I stayed in all day.'), T('Go on…'), S('I stayed in all day.')], 2), true, 'her run of lines: the service cuts one turn into lines');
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
    { text: 'I have never seen so much snow.', better: 'I have never seen so much snow before.' },
  ] };
  const session = talk(CLASS(undefined));
  const out = acceptAnalysis({ level: { low: 'A2', high: 'B1' }, strengths: [], weaknesses: [mistake], words: [{ text: 'snowman', meaning: 'a figure made of snow', line: 23 }], tips: [{ text: 'I was in a big storm last year.', better: 'There was a big storm last year.' }] }, session, [session]);
  assert.equal(out.rejected, undefined, JSON.stringify(out.rejected));
  assert.equal(isDrillAnswer(session.lines, 9), true, 'line 10 is a drill answer by the rule');
  assert.equal(isDrillAnswer(session.lines, 31), true, 'line 32 (the tip\'s quote) is a drill answer by the rule');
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
