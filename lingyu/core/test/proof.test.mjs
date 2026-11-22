// proofOf / proven: a finding is proven only when every quote is a student's line that holds it (analysis.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proven, proofOf, PROOF } from '../index.mjs';
import { fixtureLog } from './support.mjs';

const log = fixtureLog();
const sessions = new Map(log.filter(r => r.kind === 'session').map(s => [s.id, s]));
const finding = log.find(r => r.kind === 'finding' && r.session === 'en-intro');
const edited = (change) => { const copy = JSON.parse(JSON.stringify(finding)); change(copy); return copy; };

test('a finding the gate accepted is proven against its talks', () => {
  for (const f of log.filter(r => r.kind === 'finding')) assert.equal(proven(f, sessions), true, f.id);
  assert.equal(proofOf(finding, sessions), PROOF.proven);
});

test('one false quote, in a weak point or in a tip, makes it unproven', () => {
  const said = edited(f => { f.weaknesses[0].quotes[0].text = 'Nobody ever said this sentence.'; });
  assert.equal(proofOf(said, sessions), PROOF.unproven);
  const teacher = edited(f => { f.weaknesses[0].quotes[0].line = 1; });
  assert.equal(proven(teacher, sessions), false, 'line 1 is the teacher\'s');
  const tip = edited(f => { f.tips = [{ session: 'en-intro', line: 2, text: 'Not the sentence of line two.', better: 'x' }]; });
  assert.equal(proofOf(tip, sessions), PROOF.unproven);
});

test('a quote of a talk that is not there waits: neither proven nor unproven; a false one beside it still decides', () => {
  const waiting = edited(f => { f.weaknesses[0].quotes[0].session = 'not-yet'; });
  assert.equal(proofOf(waiting, sessions), PROOF.waits);
  assert.equal(proven(waiting, sessions), false);
  const both = edited(f => { f.weaknesses[0].quotes[0].session = 'not-yet'; f.weaknesses[0].quotes[1].text = 'Never said.'; });
  assert.equal(proofOf(both, sessions), PROOF.unproven);
});
