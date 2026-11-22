// lock 4: every case of cases.json runs, and a file that runs fewer than it lists fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../index.mjs';
import { readJson } from './support.mjs';
import { outcome, opNames } from './case-runner.mjs';

const file = readJson('../cases.json');
const { sets, cases } = file;
const MINIMUM_CASES = 25;

let ran = 0;
for (const c of cases) {
  test('case: ' + c.name, () => {
    ran++;
    assert.ok(opNames.includes(c.op), 'unknown op ' + c.op);
    assert.ok(('expect' in c) !== ('throws' in c), 'a case has either expect or throws');
    const got = outcome(c, sets, core);
    if ('throws' in c) {
      assert.ok('threw' in got, 'it did not throw');
      assert.ok(got.threw.includes(c.throws), 'it threw: ' + got.threw);
      return;
    }
    assert.ok(!('threw' in got), 'it threw: ' + got.threw);
    assert.deepStrictEqual(got.value, c.expect);
  });
}

test('cases.json: enough cases, spread over the ops, every one of them ran', () => {
  assert.ok(cases.length >= MINIMUM_CASES, 'only ' + cases.length + ' cases');
  assert.equal(ran, cases.length, 'cases that ran');
  assert.equal(new Set(cases.map(c => c.name)).size, cases.length, 'case names are distinct');
  for (const op of opNames) assert.ok(cases.filter(c => c.op === op).length >= 3, op + ' has fewer than 3 cases');
});

test('cases.json: every set name that a case uses exists', () => {
  const used = JSON.stringify(cases).match(/"@[a-z0-9_]+"/g) || [];
  for (const u of used) assert.ok(sets[u.slice(2, -1)], 'no set ' + u);
});
