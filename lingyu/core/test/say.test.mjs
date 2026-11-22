import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quotedSpans, unsaidSpans, showsCorrection, isWrittenIn } from '../index.mjs';

test('quotedSpans: quotation marks of both languages open and close a span', () => {
  assert.deepEqual(quotedSpans('a "b c" d “e f” g 「h i」 j 『k l』 m «n o» p'), ['b c', 'e f', 'h i', 'k l', 'n o']);
  assert.deepEqual(quotedSpans("say 'one two' and ‘three four’ now"), ['one two', 'three four']);
});

test('quotedSpans: an apostrophe is not a quotation mark', () => {
  assert.deepEqual(quotedSpans("don't do it; the students' notes and the student's book aren't lost, nor don’t they"), []);
  assert.deepEqual(quotedSpans("He said 'don't stop now' and left"), ["don't stop now"]);
  assert.deepEqual(quotedSpans("the students' 'good work' is here"), ['good work']);
  assert.deepEqual(quotedSpans('an unclosed "quote never ends'), []);
});

test('unsaidSpans: real words pass, even a fragment, spacing and punctuation aside; short spans are not judged', () => {
  const heard = ['I come here two years ago for the job.'];
  assert.deepEqual(unsaidSpans('"I come here, two years ago for the job"', heard), []);
  assert.deepEqual(unsaidSpans('"years ago for"', heard), []);
  assert.deepEqual(unsaidSpans('"ears ago for"', heard), ['ears ago for'], 'a Latin edge falls between words');
  assert.deepEqual(unsaidSpans('"go" and "I"', heard), []);
  assert.deepEqual(unsaidSpans('"I came here two years ago"', heard), ['I came here two years ago']);
  assert.deepEqual(unsaidSpans('「去了商店」', ['我昨天去了商店买东西。']), [], 'a Chinese edge may fall inside a run of characters');
});

test('showsCorrection: spacing, case and punctuation are no correction; a changed word is', () => {
  assert.equal(showsCorrection('I go to school.', 'i go to school'), false);
  assert.equal(showsCorrection('I go to school.', 'I go , to school!'), false);
  assert.equal(showsCorrection('我去学校。', '我去学校'), false);
  assert.equal(showsCorrection('I go to school.', 'I went to school.'), true);
  assert.equal(showsCorrection('I dont know', "I don't know"), false, 'an apostrophe is a mark');
  assert.equal(showsCorrection('alot', 'a lot'), false, 'a space is spacing');
  assert.equal(showsCorrection('Im fine', 'I am fine'), true, 'a word is a word');
  assert.equal(showsCorrection('我昨天去了学校', '我去学校了'), true);
});

test('isWrittenIn: a line is evidence of a language when it holds a letter of its script', () => {
  assert.equal(isWrittenIn('en', 'Yes.'), true);
  assert.equal(isWrittenIn('en', '我不知道'), false);
  assert.equal(isWrittenIn('en', 'I want 火锅'), true);
  assert.equal(isWrittenIn('zh', 'I am fine'), false);
  assert.equal(isWrittenIn('zh', '我买了 apples'), true);
  assert.equal(isWrittenIn('fr', 'anything'), true, 'a language with no entry is not tested');
});
