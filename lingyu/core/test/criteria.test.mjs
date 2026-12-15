// The criteria card of a track whose lesson is judged on named criteria (analysis.mjs checkCriteria, records.mjs finding.criteria):
// a plain level word per criterion and the student's own sentence, FOUND by code in this talk; the label is the ladder's, never the
// model's; what the words cannot show is marked `not_assessed` by code; a number is never a level; the proof at read agrees with the gate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, heldReason, problem, acceptAnalysis, analysisRequest, proofOf, PROOF, CRITERION_LEVELS, SETTLEMENT_PARTS } from '../index.mjs';

const CRITERIA = [
  { key: 'fluency', label: 'Fluency and coherence' },
  { key: 'lexical', label: 'Lexical resource' },
  { key: 'grammar', label: 'Grammatical range and accuracy', verbatim: true },
  { key: 'pronunciation', label: 'Pronunciation', sound: true },
];
const LINES = [
  { who: 'teacher', text: 'Now Part 2. Please begin.' },
  { who: 'student', text: 'I would like to talk about a trip to the coast, and it was a long day.' },
  { who: 'student', text: 'We were extremely tired, yet delighted, because the view was breathtaking.', src: 'vendor' },
  { who: 'student', text: 'If I had known, I would have brought a coat.' },
];
const session = (extra = {}) => make('session', { language: 'en', scene: 'work', started: '2026-11-24T10:00:00.000Z', minutes: 10, lines: LINES, aim: { focus: [], minutes: 10, unit: 'b2-01', track: 'ielts-g' }, ...extra }, { device: 'mac', now: '2026-11-24T11:00:00.000Z', id: 'e2' });
const answer = extra => ({ level: { low: 'B1', high: 'B2' }, strengths: [], weaknesses: [], words: [], ...extra });
const accept = (criteria, settlement = { criteria: CRITERIA }, talk = session()) => acceptAnalysis(answer({ criteria }), talk, [talk], settlement);
const whys = out => (out.rejected || []).map(r => r.path + ':' + r.why);
const good = { criterion: 'fluency', level: 'secure', text: 'I would like to talk about a trip to the coast, and it was a long day.' };

test('a criterion is kept with a level word and the sentence the code found; the label is the ladder\'s; pronunciation is marked not assessed by code', () => {
  const out = accept([{ ...good, line: 3, label: 'Made up by the model' }, { criterion: 'lexical', level: 'strong', text: 'We were extremely tired, yet delighted, because the view was breathtaking.' }]);
  assert.equal(out.rejected, undefined);
  assert.deepEqual(out.finding.criteria, [
    { criterion: 'fluency', label: 'Fluency and coherence', level: 'secure', text: good.text, line: 2 },
    { criterion: 'lexical', label: 'Lexical resource', level: 'strong', text: 'We were extremely tired, yet delighted, because the view was breathtaking.', line: 3 },
    { criterion: 'pronunciation', label: 'Pronunciation', level: CRITERION_LEVELS.not_assessed },
  ]);
  assert.equal(problem(make('finding', { session: 'e2', level: { low: 'B1', high: 'B2' }, strengths: [], weaknesses: [], words: [], criteria: out.finding.criteria }, { device: 'mac', now: '2026-11-24T12:00:00.000Z', id: 'f' })), null);
});

test('what the gate drops: a number, a level the model may not give, a sentence nobody said, a teacher\'s line, an unknown or sound-only or repeated criterion', () => {
  const cases = [
    [{ ...good, level: '7' }, 'criteria.0:criterion_bad_shape'],
    [{ ...good, level: 'not_assessed' }, 'criteria.0:criterion_level_not_given'],
    [{ ...good, text: 'I went to the coast.' }, 'criteria.0:quote_not_said'],
    [{ ...good, text: 'Now Part 2. Please begin.' }, 'criteria.0:quote_teacher_line'],
    [{ ...good, criterion: 'vocabulary' }, 'criteria.0:criterion_unknown'],
    [{ ...good, criterion: 'pronunciation' }, 'criteria.0:criterion_needs_sound'],
    [{ ...good, text: '我想说一次去海边的旅行。' }, 'criteria.0:quote_wrong_language'],
  ];
  for (const [bad, why] of cases) {
    const out = accept([bad, { criterion: 'lexical', level: 'developing', text: LINES[3].text }]);
    assert.ok(whys(out).includes(why), why + ' in ' + whys(out));
    assert.deepEqual(out.finding.criteria.map(c => c.criterion), ['lexical', 'pronunciation'], 'the rest stands: ' + why);
  }
  assert.ok(whys(accept([good, { ...good, level: 'strong' }])).includes('criteria.1:criterion_duplicate'));
  assert.equal(accept([{ ...good, level: '7' }]).finding.criteria, undefined, 'no rated criterion, no card (not even the not-assessed one)');
});

test('grammar rests only on a line the student\'s own words stand in: a recogniser\'s line makes it not assessed, a typed line rates it', () => {
  const said = { criterion: 'grammar', level: 'strong' };
  const spoken = accept([{ ...good }, { ...said, text: LINES[2].text }]).finding.criteria.find(c => c.criterion === 'grammar');
  assert.deepEqual(spoken, { criterion: 'grammar', label: 'Grammatical range and accuracy', level: 'not_assessed' });
  const typed = accept([{ ...good }, { ...said, text: LINES[3].text }]).finding.criteria.find(c => c.criterion === 'grammar');
  assert.equal(typed.level, 'strong');
  assert.equal(typed.line, 4);
});

test('a lesson with no criteria listed asks for none and keeps none; criteria is the one part that is in the shape only when listed', () => {
  assert.deepEqual(whys(accept([good], null)), ['criteria:criteria_not_declared']);
  assert.equal(accept([good], null).finding.criteria, undefined);
  const talk = session();
  const plain = analysisRequest(talk, null, { meaningLanguage: 'English', settlement: { aim: talk.aim } });
  assert.ok(!('criteria' in plain.schema.properties));
  assert.doesNotMatch(plain.instruction, /criteria/);
  const listed = analysisRequest(talk, null, { meaningLanguage: 'English', settlement: { aim: talk.aim, criteria: CRITERIA } });
  assert.deepEqual(listed.schema.properties.criteria.items.properties.level.enum, ['starting', 'developing', 'secure', 'strong']);
  assert.match(listed.instruction, /fluency \(Fluency and coherence\); lexical \(Lexical resource\); grammar/);
  assert.doesNotMatch(listed.instruction.split('criteria:')[1].split('\n')[0], /pronunciation \(/, 'the sound criterion is not asked for');
  assert.match(listed.instruction, /Pronunciation needs the sound of the voice/);
  assert.match(listed.instruction, /never a number or a band score/);
  assert.deepEqual(listed.schema.required, ['level', 'strengths', 'weaknesses', 'words']);
  assert.ok(SETTLEMENT_PARTS.includes('criteria'), 'a dropped criteria part costs no try');
});

test('the proof at read agrees with the gate: a sentence no longer in its line, or a line that is the teacher\'s, makes the finding unproven', () => {
  const talk = session();
  const kept = accept([good]).finding;
  const finding = overrides => make('finding', { ...kept, ...overrides }, { device: 'mac', now: '2026-11-24T12:00:00.000Z', id: 'f' });
  const sessions = new Map([[talk.id, talk]]);
  assert.equal(proofOf(finding({}), sessions), PROOF.proven);
  assert.equal(proofOf(finding({}), new Map()), PROOF.waits);
  const moved = kept.criteria.map(c => (c.text ? { ...c, line: 4 } : c));
  assert.equal(proofOf(finding({ criteria: moved }), sessions), PROOF.unproven);
  const teacher = kept.criteria.map(c => (c.text ? { ...c, line: 1 } : c));
  assert.equal(proofOf(finding({ criteria: teacher }), sessions), PROOF.unproven);
});

test('records: a level word this build does not know holds the record aside; a number or a rated criterion with no sentence is not a record', () => {
  const base = { session: 'e2', level: { low: 'B1', high: 'B2' }, strengths: [], weaknesses: [], words: [] };
  const made = criteria => { try { return make('finding', { ...base, criteria }, { device: 'mac', now: '2026-11-24T12:00:00.000Z', id: 'f' }); } catch (e) { return null; } };
  assert.ok(made([{ criterion: 'fluency', label: 'Fluency', level: 'secure', text: 'x', line: 2 }]));
  assert.equal(made([{ criterion: 'fluency', label: 'Fluency', level: 7, text: 'x', line: 2 }]), null);
  assert.equal(made([{ criterion: 'fluency', label: 'Fluency', level: 'secure' }]), null);
  assert.equal(made([{ criterion: 'fluency', label: 'Fluency', level: 'not_assessed', text: 'x', line: 2 }]), null);
  const future = { id: 'f', kind: 'finding', at: '2026-11-24T12:00:00.000Z', device: 'mac', ...base, criteria: [{ criterion: 'fluency', label: 'Fluency', level: 'excellent', text: 'x', line: 2 }] };
  assert.equal(problem(future) === null, false);
  assert.equal(heldReason(future), 'unknown_value', 'held until a build that knows the word, never read as a level it is not');
});
