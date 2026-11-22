import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRows, linesOf, skillOf, speakerOf, countStudentLines } from '../scripts/transcript.mjs';
import { readJson } from './support.mjs';

const file = readJson('./transcript-cases.json');
const textOf = c => c.rows.map(r => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n') + (c.no_final_newline ? '' : '\n');

test('the case file covers every row shape the engine writes', () => {
  const names = file.cases.map(c => c.name).join('\n');
  for (const shape of ['hidden', 'observation', 'another place', 'blank', 'torn', 'timestamp', 'engine', 'another agent', 'Chinese']) {
    assert.ok(names.includes(shape), 'no case for ' + shape);
  }
  assert.ok(file.cases.length >= 20);
});

for (const c of file.cases) {
  test('transcript: ' + c.name, () => {
    const rows = parseRows(textOf(c));
    assert.equal(rows.length, c.expect.rows, 'rows counted');
    assert.deepEqual(linesOf(rows), c.expect.lines);
  });
}

test('transcript: the rows of a whole file are numbered by complete rows only', () => {
  const whole = parseRows('{"from_id":"user","content":"a"}\n{"from_id":"user","content":"b"}\n');
  const torn = parseRows('{"from_id":"user","content":"a"}\n{"from_id":"user","content":"b"}\n{"from_id":"user","con');
  assert.equal(whole.length, 2);
  assert.equal(torn.length, 2, 'the torn row is not counted, so a row number does not move when it is finished');
});

test('transcript: a bad input is no rows, never a throw', () => {
  for (const x of [undefined, null, 5, {}, []]) assert.deepEqual(parseRows(x), []);
  assert.equal(speakerOf(null), null);
  assert.equal(speakerOf('user'), null);
  assert.equal(countStudentLines([{ from_id: 'user', content: 'x' }, { from_id: 'ling', content: 'y' }]), 1);
});

test('transcript: the skill of a session is read from session.yaml', () => {
  assert.equal(skillOf('id: s1\nskill: lingyu\ncreated_at: 5\n'), 'lingyu');
  assert.equal(skillOf('skill: "lingyu"\n'), 'lingyu');
  assert.equal(skillOf('id: s1\ntitle: "skill: lingyu"\n'), null, 'only a top-level key counts');
  assert.equal(skillOf('id: s1\n'), null);
  assert.equal(skillOf(undefined), null);
});
