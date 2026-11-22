import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRows, linesOf, skillOf, saveOf, speakerOf, countStudentLines, placeOf, rowsOfTalk, summariesIn } from '../scripts/transcript.mjs';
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

test('placeOf: the mark of the last row said before the talk; summary rows and tool rows are not it', () => {
  assert.deepEqual(placeOf([]), { anchor: null });
  const user = said('user', 10);
  const ling = said('ling', 11);
  const mark = placeOf([user, ling]).anchor;
  assert.equal(typeof mark, 'string');
  assert.equal(placeOf([user, summary(11), ling]).anchor, mark);
  assert.equal(placeOf([user, ling, summary(12)]).anchor, mark, 'a summary last is not the last row');
  assert.equal(placeOf([user, ling, said('ling', 12, { is_observation: true })]).anchor, mark, 'a tool row (its body may be shortened later) is not it');
  assert.notEqual(placeOf([user]).anchor, mark);
});

test('rowsOfTalk: found by the mark of the row it began after, whatever summaries moved; else by its time, partial', () => {
  const before = [said('user', 10), said('ling', 11)];
  const after = [said('user', 21), said('ling', 22)];
  const talk = { anchor: placeOf(before).anchor, started: new Date(20 * 1000).toISOString() };
  assert.deepEqual(rowsOfTalk(before.concat(after), talk), { rows: after, partial: false, found: true });
  assert.deepEqual(rowsOfTalk([summary(10)].concat(before, after), talk), { rows: after, partial: false, found: true }, 'a summary before the talk');
  assert.equal(rowsOfTalk(before.concat([after[0], summary(22)], [after[1]]), talk).rows.length, 2, 'a summary inside it is not a row of it');
  assert.deepEqual(rowsOfTalk(after, talk), { rows: after, partial: true, found: false }, 'earlier rows gone: by time');
  assert.deepEqual(rowsOfTalk([], talk), { rows: [], partial: true, found: false });
  assert.deepEqual(rowsOfTalk(after, { anchor: null, started: talk.started }), { rows: after, partial: false, found: true }, 'a chat that was empty');
});

test('rowsOfTalk: a row at the anchor\'s place with the same second but other words is not the anchor', () => {
  const before = [said('user', 10), said('ling', 11)];
  const talk = { anchor: placeOf(before).anchor, started: new Date(20 * 1000).toISOString() };
  const replaced = [said('user', 10), { from_id: 'ling', content: 'a new first line after a Clear', timestamp: 11 }, said('user', 25), said('user', 26)];
  const found = rowsOfTalk(replaced, talk);
  assert.equal(found.partial, true, 'not taken for the talk\'s place');
  assert.equal(found.rows.length, 2);
  const noTimes = [{ from_id: 'user', content: 'x' }, { from_id: 'ling', content: 'y' }];
  const anchor = placeOf(noTimes).anchor;
  const again = [{ from_id: 'user', content: 'x' }, { from_id: 'ling', content: 'other' }, { from_id: 'user', content: 'z1' }, { from_id: 'user', content: 'z2' }];
  assert.equal(rowsOfTalk(again, { anchor, started: talk.started }).partial, true, 'rows with no time at all are told apart by their words');
});

test('rowsOfTalk: two rows that look the same as the anchor are no anchor; rows with no time that come after the first timed one are kept', () => {
  const twin = { from_id: 'ling', content: 'Yes.', timestamp: 11 };
  const talk = { anchor: placeOf([said('user', 10), twin]).anchor, started: new Date(20 * 1000).toISOString() };
  const rows = [said('user', 10), twin, { ...twin }, said('user', 25), { from_id: 'user', content: 'no time at all' }];
  const found = rowsOfTalk(rows, talk);
  assert.equal(found.partial, true);
  assert.deepEqual(found.rows.map(r => r.content), [said('user', 25).content, 'no time at all']);
});

test('rowsOfTalk: a talk begun by an older version (a row number and a second, no mark) is read by time, partial, unless the chat was empty', () => {
  const rows = [said('user', 10), said('ling', 11), said('user', 25)];
  const old = { row: 2, anchor: 11, started: new Date(20 * 1000).toISOString() };
  assert.deepEqual(rowsOfTalk(rows, old), { rows: [rows[2]], partial: true, found: false });
  assert.deepEqual(rowsOfTalk(rows, { ...old, row: 0, anchor: null }), { rows, partial: false, found: true });
});

test('transcript: the save a chat is bound to is read from session.yaml, and a binding that cannot be read is not "none"', () => {
  assert.equal(saveOf('id: s1\nskill: lingyu\n'), '', 'bound to nothing');
  assert.equal(saveOf('id: s1\nskill: lingyu\nparams:\n  save: lx-gu3\ncwd: /x\n'), 'lx-gu3');
  assert.equal(saveOf("skill: lingyu\nparams:\n  save: '123'\n"), '123', 'a number in quotes');
  assert.equal(saveOf('skill: lingyu\nparams:\n  other: a\n'), '', 'bound to something else, not a save');
  assert.equal(saveOf('skill: lingyu\nparams: {save: x}\n'), null, 'a form this does not read');
  assert.equal(saveOf('title: "params:"\n'), '', 'only a top-level key counts');
  assert.equal(saveOf(undefined), null);
});

test('summariesIn counts the compaction rows only', () => {
  assert.equal(summariesIn([said('user', 1), summary(2), summary(3), said('ling', 4)]), 2);
  assert.equal(summariesIn([said('user', 1, { is_observation: true, from_id: 'compaction' })]), 0);
});
