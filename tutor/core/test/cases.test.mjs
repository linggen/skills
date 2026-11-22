// lock 4: every case of cases.json runs, and a file that runs fewer than it lists fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { merge, view, today, week, acceptAnalysis } from '../index.mjs';
import { readJson } from './support.mjs';

const file = readJson('../cases.json');
const { sets, cases } = file;
const MINIMUM_CASES = 25;

const expand = list => list.flatMap(item => (typeof item === 'string' && item.startsWith('@') ? sets[item.slice(1)] : [item]));
const viewOptions = input => ({ utcOffsetMinutes: input.utcOffsetMinutes || 0 });

// One runner per op. An op that is not here fails the case: nothing is skipped quietly.
const ops = {
  merge: input => merge(expand(input.a), expand(input.b)).map(r => r.id),
  view: input => view(expand(input.records), input.now, viewOptions(input)),
  today: input => today(expand(input.records), input.now, viewOptions(input)),
  week: input => week(expand(input.records), input.now, viewOptions(input)),
  acceptAnalysis: input => {
    const records = expand(input.records);
    return acceptAnalysis(input.answer, records.find(r => r.id === input.session), records);
  },
};

function at(value, path) {
  if (!path) return value;
  const found = path.split('.').reduce((x, k) => (x === null || x === undefined ? undefined : x[k]), value);
  return found === undefined ? null : found; // a missing value counts as null
}
const plain = x => (x === undefined ? null : JSON.parse(JSON.stringify(x)));

let ran = 0;
for (const c of cases) {
  test('case: ' + c.name, () => {
    ran++;
    assert.ok(Object.prototype.hasOwnProperty.call(ops, c.op), 'unknown op ' + c.op);
    assert.ok(('expect' in c) !== ('throws' in c), 'a case has either expect or throws');
    if ('throws' in c) {
      assert.throws(() => ops[c.op](c.input), error => error.message.includes(c.throws));
      return;
    }
    assert.deepStrictEqual(plain(at(plain(ops[c.op](c.input)), c.path)), c.expect);
  });
}

test('cases.json: enough cases, spread over the ops, every one of them ran', () => {
  assert.ok(cases.length >= MINIMUM_CASES, 'only ' + cases.length + ' cases');
  assert.equal(ran, cases.length, 'cases that ran');
  assert.equal(new Set(cases.map(c => c.name)).size, cases.length, 'case names are distinct');
  for (const op of Object.keys(ops)) assert.ok(cases.filter(c => c.op === op).length >= 3, op + ' has fewer than 3 cases');
});

test('cases.json: every set name that a case uses exists', () => {
  const used = JSON.stringify(cases).match(/"@[a-z0-9_]+"/g) || [];
  for (const u of used) assert.ok(sets[u.slice(2, -1)], 'no set ' + u);
});
