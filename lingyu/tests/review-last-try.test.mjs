// The after-class review is never lost to a cascade (2026-12-21: a first meeting on the phone was refused on both tries).
// A spoken talk keeps the student's fillers ("Uh,") and runs sentences together; a model copying a quote leaves the filler
// off, the code drops that weak point, and the paragraph that quoted its better was then refused on the LAST try too, so
// nothing was ever written. The talk below is synthetic, with the same traits: leading fillers, two sentences answered in
// one tip, and the recogniser's own context given back as the first "student" line (records.mjs isHeardNothing).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRIES } from '../scripts/apply.mjs';
import { analysisRequestParts, proven, isHeardNothing } from '../core/index.mjs';
import { makeWorld } from './support.mjs';

const ECHO = '中英双语口语课。The student speaks English, Mandarin Chinese, or both in one sentence.';
const TALK = 's-mac-test01-cascade';
const student = text => ({ who: 'student', text, src: 'cloud_verbatim' });
const teacher = text => ({ who: 'teacher', text });
const LINES = [
  student(ECHO),
  teacher('Hi! How long have you studied English?'),
  student('Uh, I study English at school, but I finish school long ago. I\'m work in a shop now.'),
  teacher('What is hardest for you?'),
  student('Um, the most hard for me is, talking. My neighbor speak too fast.'),
  teacher('What do you say when a neighbor says hello?'),
  student('Oh, I say hello back. I\'m doing good. How are you?'),
  teacher('And last weekend, what did you do?'),
  student('Yesterday I go to the doctor and I don\'t know the word.'),
  teacher('What happened then?'),
  student('Last week I buy a coat for winter, it was cheap.'),
];

function worldWithTalk() {
  const world = makeWorld();
  world.records = [{ kind: 'session', id: TALK, at: '2026-11-02T19:20:00.000Z', device: 'mac-test01', language: 'en', scene: 'daily_life', started: '2026-11-02T19:10:00.000Z', minutes: 8, lines: LINES }];
  return world;
}

// What a qwen-class model answered (shape of the 2026-12-21 replay): one weak point's quote without its leading "Uh, ",
// a tip spanning two sentences, and a paragraph that quotes both their betters.
const ANSWER = {
  level: { low: 'A2', high: 'B1' },
  strengths: ['You answer every question and keep going.'],
  weaknesses: [
    { key: 'word_choice', quotes: [
      { text: 'I study English at school, but I finish school long ago.', better: 'I studied English at school, but I finished school long ago.' }, // "Uh, " left off: not found
      { text: 'I\'m work in a shop now.', better: 'I\'m working in a shop now.' },
    ] },
    { key: 'past_tense_dropped', quotes: [
      { text: 'Yesterday I go to the doctor and I don\'t know the word.', better: 'Yesterday I went to the doctor and I didn\'t know the word.' },
      { text: 'Last week I buy a coat for winter, it was cheap.', better: 'Last week I bought a coat for winter, and it was cheap.' },
    ] },
  ],
  tips: [{ text: 'I\'m doing good. How are you?', better: 'I\'m doing well, thanks. How are you?' }], // two sentences: not found
  words: [],
};
const SAY = '你说话很主动。"Yesterday I went to the doctor" 是过去时的好例子；"I\'m working in a shop now" 更自然；回答问候可以说 "I\'m doing well, thanks."';

const finding = world => world.call('finding', { session: TALK, reply: JSON.stringify(ANSWER), say: SAY }, { who: 'ling' });

test('first try: a paragraph quoting the better of a dropped part is refused, and the refusal names the dropped tip too', () => {
  const world = worldWithTalk();
  assert.equal(world.call('analyse', { session: TALK }, { who: 'ling' }).ok, true);
  const first = finding(world);
  assert.equal(first.ok, false);
  assert.equal(first.tries_left, TRIES - 1);
  const codes = first.refused.map(r => r.path + ':' + r.why);
  assert.ok(codes.includes('say:say_quote_not_said'), codes.join(' '));
  assert.ok(codes.includes('weaknesses.0:weakness_too_few_quotes'), codes.join(' '));
  assert.ok(codes.includes('tips.0:quote_not_said'), 'the dropped tip is listed beside the refused paragraph: ' + codes.join(' '));
  assert.equal(world.records.some(r => r.kind === 'finding'), false, 'nothing written');
});

test('last try: what holds up is written, without the paragraph whose quotations are not real; the review is not lost', () => {
  const world = worldWithTalk();
  world.call('analyse', { session: TALK }, { who: 'ling' });
  finding(world);
  const second = finding(world);
  assert.equal(second.ok, true, JSON.stringify(second));
  const codes = second.dropped.map(d => d.path + ':' + d.why);
  assert.ok(codes.includes('say:say_quote_not_said'), 'dropped names the paragraph: ' + codes.join(' '));
  const written = world.records.find(r => r.kind === 'finding');
  assert.ok(!('say' in written), 'the page never shows a quotation that is not real');
  assert.deepEqual(written.weaknesses.map(w => w.key), ['past_tense_dropped']);
  assert.deepEqual(world.tries, {}, 'the tries are settled');
  const sessions = new Map([[TALK, world.records[0]]]);
  assert.equal(proven(written, sessions), true, 'what was kept is evidence where it is read');
  assert.deepEqual(world.call('look', {}, { who: 'ling' }).unanalysed, [], 'the talk is reviewed');
});

test('last try: a paragraph whose quotations are real is kept as written', () => {
  const world = worldWithTalk();
  world.call('analyse', { session: TALK }, { who: 'ling' });
  finding(world);
  const honest = 'You keep going. "Yesterday I went to the doctor" is the past tense.';
  const out = world.call('finding', { session: TALK, reply: JSON.stringify(ANSWER), say: honest }, { who: 'ling' });
  assert.equal(out.ok, true);
  assert.equal(world.records.find(r => r.kind === 'finding').say, honest);
});

test('a line the recogniser made up from its context keeps its number, shows no words and is no one\'s evidence', () => {
  assert.equal(isHeardNothing(LINES[0]), true);
  assert.equal(isHeardNothing({ who: 'student', text: ECHO }), false, 'a typed line is the student\'s own, whatever it says');
  assert.equal(isHeardNothing(LINES[2]), false);
  const world = worldWithTalk();
  const [part] = analysisRequestParts(world.records[0], null, { meaningLanguage: 'Mandarin Chinese' }, { measure: t => t.length, maxBytes: 1e6 });
  assert.match(part.instruction, /^1\. STUDENT \[no words\]:$/m);
  assert.match(part.instruction, /^3\. STUDENT: Uh, I study English/m, 'the numbers of the other lines stand');
  assert.ok(!part.instruction.includes('中英双语口语课'), 'the made-up words are not shown as speech');
  world.call('analyse', { session: TALK }, { who: 'ling' });
  const echoed = { ...ANSWER, weaknesses: [ANSWER.weaknesses[1]], tips: [{ text: 'The student speaks English, Mandarin Chinese, or both in one sentence.', better: 'I speak English and Mandarin.' }] };
  const out = world.call('finding', { session: TALK, reply: JSON.stringify(echoed), say: 'You said "The student speaks English, Mandarin Chinese" today.' }, { who: 'ling' });
  assert.equal(out.ok, false);
  const codes = out.refused.map(r => r.path + ':' + r.why);
  assert.ok(codes.includes('tips.0:quote_not_said') && codes.includes('say:say_quote_not_said'), codes.join(' '));
});

test('the request tells the model that a quote keeps the student\'s fillers and repeats', () => {
  const [part] = analysisRequestParts(worldWithTalk().records[0], null, { meaningLanguage: 'Mandarin Chinese' }, { measure: t => t.length, maxBytes: 1e6 });
  assert.match(part.instruction, /Keep their fillers and repeats too/);
});
