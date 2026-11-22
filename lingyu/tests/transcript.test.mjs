import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRows, linesOf, skillOf, speakerOf, countStudentLines, placeOf, rowsOfTalk, summariesIn } from '../scripts/transcript.mjs';
import { readJson } from './support.mjs';

const file = readJson('./transcript-cases.json');
const textOf = c => c.rows.map(r => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n') + (c.no_final_newline ? '' : '\n');

test('the case file covers every row shape the engine writes', () => {
  const names = file.cases.map(c => c.name).join('\n');
  for (const shape of ['hidden', 'observation', 'another place', 'blank', 'torn', 'timestamp', 'engine', 'another agent', 'Chinese', 'compaction']) {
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

// ---- where a talk is in a chat that may have been compacted ---------------------------------------------
const said = (from, at, extra) => ({ from_id: from, content: from + ' ' + at, timestamp: at, ...extra });
const summary = at => said('compaction', at);

test('placeOf: rows before the talk and the second of the last, summary rows not counted', () => {
  assert.deepEqual(placeOf([]), { row: 0, anchor: null });
  assert.deepEqual(placeOf([said('user', 10), said('ling', 11)]), { row: 2, anchor: 11 });
  assert.deepEqual(placeOf([said('user', 10), summary(11), said('ling', 11)]), { row: 2, anchor: 11 });
  assert.deepEqual(placeOf([said('user', 10), said('ling', 11), summary(12)]), { row: 2, anchor: 11 }, 'a summary last is not the last row');
});

test('rowsOfTalk: found by where it began, whatever summaries moved; else by its time and partial', () => {
  const talk = { row: 2, anchor: 11, started: new Date(20 * 1000).toISOString() };
  const before = [said('user', 10), said('ling', 11)];
  const after = [said('user', 21), said('ling', 22)];
  assert.deepEqual(rowsOfTalk(before.concat(after), talk), { rows: after, partial: false });
  assert.deepEqual(rowsOfTalk([summary(10)].concat(before, after), talk), { rows: after, partial: false }, 'a summary before the talk');
  assert.deepEqual(rowsOfTalk(before.concat([after[0], summary(22)], [after[1]]), talk).rows.length, 2, 'a summary inside it is not a row of it');
  assert.deepEqual(rowsOfTalk(after, talk), { rows: after, partial: true }, 'earlier rows gone: by time');
  assert.deepEqual(rowsOfTalk([], talk), { rows: [], partial: true });
  assert.deepEqual(rowsOfTalk(after, { row: 0, anchor: null, started: talk.started }), { rows: after, partial: false });
});

test('summariesIn counts the compaction rows only', () => {
  assert.equal(summariesIn([said('user', 1), summary(2), summary(3), said('ling', 4)]), 2);
  assert.equal(summariesIn([said('user', 1, { is_observation: true, from_id: 'compaction' })]), 0);
});
