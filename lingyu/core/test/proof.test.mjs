// proofOf / proven: a finding is proven only when every quote is a student's line that holds it (analysis.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proven, proofOf, PROOF, analysisRequest, acceptAnalysis, isVerbatim, LINE_SOURCES } from '../index.mjs';
import { fixtureLog, readJson } from './support.mjs';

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

test('the request marks a line a voice service transcribed, and says the rule only for a talk that has one', () => {
  const { sets } = readJson('../cases.json');
  const live = analysisRequest(sets.live_talk[0], null, { meaningLanguage: 'English' }).instruction;
  assert.match(live, /^2\. STUDENT \[transcribed\]: Yesterday I explained/m);
  assert.match(live, /^12\. STUDENT: Yesterday I go to the office\.$/m, 'a line this device heard carries no mark');
  assert.match(live, /never\n? *the quote of a mistake/);
  const typed = analysisRequest(sets.sessions[0], null, { meaningLanguage: 'English' }).instruction;
  assert.ok(!/transcribed/.test(typed), 'a typed talk\'s request is as before');
});

// ---- the M0 rule: whose words may show a mistake --------------------------------------------------------
// records.mjs `isVerbatim` is the one list. Only what the student typed is verbatim. A voice service's transcript
// (`vendor`), the phone's recogniser (`phone`) and the Mac's (`device`: Apple's on-device recognition since the engine's
// 2.7, measured repairing "I want speak" to "I want to speak") may repair a slip before it is written, so none may be quoted
// for a mistake. Each of the three asks it: the gate, the proof at read, and the request's mark. Habits, tips and words
// stand on any line.
const SPOKEN = id => ({ id, kind: 'session', at: '2026-03-14T10:30:00.000Z', device: 'phone-aaaaaa', language: 'en', scene: 'work', started: '2026-03-14T10:00:00.000Z', minutes: 4, lines: [
  { who: 'teacher', text: 'How was your week?' },
  { who: 'student', text: 'Yesterday I go to the office.', src: 'phone' },
  { who: 'teacher', text: 'And then?' },
  { who: 'student', text: 'Then I meet my friend.', src: 'phone' },
  { who: 'teacher', text: 'Was it hard?' },
  { who: 'student', text: 'Yes.', src: 'phone' },
  { who: 'student', text: 'Fine.', src: 'phone' },
  { who: 'student', text: 'Okay.', src: 'phone' },
  { who: 'student', text: 'My manager asked many questions.', src: 'phone' },
] });
const answer = weaknesses => ({ level: { low: 'A2', high: 'B1' }, strengths: [], weaknesses, words: [{ text: 'office', meaning: 'where you work', line: 2 }], tips: [{ text: 'My manager asked many questions.', better: 'My manager asked a lot of questions.' }] });
const mistake = { key: 'past_tense_dropped', quotes: [{ text: 'Yesterday I go to the office.', better: 'Yesterday I went to the office.' }, { text: 'Then I meet my friend.', better: 'Then I met my friend.' }] };
const habit = { key: 'short_answers', quotes: [{ text: 'Yes.', better: 'Yes, it was hard.' }, { text: 'Fine.', better: 'It was fine in the end.' }, { text: 'Okay.', better: 'Okay, it went well.' }] };

test('M0: only a typed line or a Linggen Cloud verbatim line may show a mistake; the Mac\'s recogniser, the phone\'s and a voice service may not', () => {
  const line = src => ({ who: 'student', text: 'x', ...(src ? { src } : {}) });
  assert.deepEqual(Object.keys(LINE_SOURCES).sort(), ['cloud_verbatim', 'device', 'phone', 'typed', 'vendor']);
  assert.equal(isVerbatim(line()), true, 'no mark is typed');
  assert.equal(isVerbatim(line(LINE_SOURCES.typed)), true);
  assert.equal(isVerbatim(line(LINE_SOURCES.device)), false, 'Apple\'s on-device recognition repairs grammar (D5)');
  assert.equal(isVerbatim(line(LINE_SOURCES.vendor)), false);
  assert.equal(isVerbatim(line(LINE_SOURCES.phone)), false);
  assert.equal(isVerbatim(line(LINE_SOURCES.cloud_verbatim)), true, 'Linggen Cloud\'s recogniser kept 25 of 26 mistakes (D11)');
  assert.equal(LINE_SOURCES.cloud_verbatim, 'cloud_verbatim', 'the word the engine answers with (stt.rs VERBATIM_SOURCE)');
});

test('M0: every mistake from a talk the phone heard is refused at the gate; its habit, its tips and its words are kept', () => {
  const talk = SPOKEN('p1');
  const refused = acceptAnalysis(answer([mistake]), talk, [talk]);
  assert.deepEqual(refused.rejected.filter(r => r.why === 'spoken_not_verbatim').map(r => r.path), ['weaknesses.0.quotes.0', 'weaknesses.0.quotes.1']);
  const kept = acceptAnalysis(answer([habit]), talk, [talk]);
  assert.equal(kept.rejected, undefined, JSON.stringify(kept.rejected));
  assert.deepEqual(kept.finding.weaknesses.map(w => w.key), ['short_answers']);
  assert.equal(kept.finding.words.length, 1);
  assert.equal(kept.finding.tips.length, 1);
});

test('M0: the Mac\'s recogniser and a voice service are held to the same rule as the phone\'s', () => {
  for (const src of [LINE_SOURCES.device, LINE_SOURCES.vendor]) {
    const talk = { ...SPOKEN('m-' + src), lines: SPOKEN('x').lines.map(l => (l.src ? { ...l, src } : l)) };
    const refused = acceptAnalysis(answer([mistake]), talk, [talk]);
    assert.deepEqual(refused.rejected.filter(r => r.why === 'spoken_not_verbatim').map(r => r.path), ['weaknesses.0.quotes.0', 'weaknesses.0.quotes.1'], src);
    const kept = acceptAnalysis(answer([habit]), talk, [talk]);
    assert.equal(kept.rejected, undefined, src + ' ' + JSON.stringify(kept.rejected));
  }
});

test('M0: a talk Linggen Cloud wrote down word for word shows its mistakes at the gate, where a finding is read, and keeps the rest', () => {
  const talk = { ...SPOKEN('c1'), lines: SPOKEN('x').lines.map(l => (l.src ? { ...l, src: LINE_SOURCES.cloud_verbatim } : l)) };
  const got = acceptAnalysis(answer([mistake, habit]), talk, [talk]);
  assert.equal(got.rejected, undefined, JSON.stringify(got.rejected));
  assert.deepEqual(got.finding.weaknesses.map(w => w.key), ['past_tense_dropped', 'short_answers']);
});

test('M0: the same words as typed lines show the mistake, and a finding that quotes the phone\'s line for one is unproven where it is read', () => {
  const heard = SPOKEN('p2');
  const typedTalk = { ...heard, id: 'p3', lines: heard.lines.map(({ src, ...l }) => l) };
  assert.equal(acceptAnalysis(answer([mistake]), typedTalk, [typedTalk]).rejected, undefined, 'typed, they are quotable');
  const finding = { id: 'f-p2', kind: 'finding', at: '2026-03-14T11:00:00.000Z', device: 'mac-1', session: 'p2', level: { low: 'A2', high: 'B1' }, strengths: [], words: [], weaknesses: [{ ...mistake, label: 'x', quotes: mistake.quotes.map(q => ({ ...q, session: 'p2', line: q.text.startsWith('Yesterday') ? 2 : 4 })) }] };
  assert.equal(proofOf(finding, new Map([['p2', heard]])), PROOF.unproven, 'a finding another device wrote is judged by this rule too');
  assert.equal(proofOf(finding, new Map([['p2', typedTalk]])), PROOF.proven);
});

test('M0: the request marks the phone\'s lines and says the rule', () => {
  const instruction = analysisRequest(SPOKEN('p4'), null, { meaningLanguage: 'English' }).instruction;
  assert.match(instruction, /^2\. STUDENT \[transcribed\]: Yesterday I go to the office\.$/m);
  assert.match(instruction, /speech recogniser/);
});
