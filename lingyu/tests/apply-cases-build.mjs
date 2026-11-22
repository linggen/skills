// apply-cases-build.mjs — makes apply-cases.json from the fixture talks and answers (core/fixtures), with the
// expectations written here by hand. `node tests/apply-cases-build.mjs --write` rewrites the file; a test fails
// when the file is not what this makes, so the cases cannot drift from the fixtures.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sessionFixtures, analysisFixtures, talkRows } from './support.mjs';

const row = (from, content, timestamp) => ({ agent_id: 'ling', from_id: from, to_id: 'ling', content, timestamp, is_observation: false });
const OLD_ROWS = [row('user', 'a line from before the talk', 1), row('ling', 'an older teacher line', 2)];
const CHAT = 'lesson-thread';
const TALK = { $var: 'talk' };
const BIG = '999999999';

function patched(answer, patches) {
  const copy = JSON.parse(JSON.stringify(answer));
  for (const { path, value } of patches) {
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce((x, k) => x[k], copy)[last] = value;
  }
  return copy;
}

const plus = (iso, minutes) => new Date(Date.parse(iso) + minutes * 60000).toISOString();

// One student's lesson from an empty log: a first meeting, End, the review (a refusal, then the answer), a plan, Agree, Object.
function scenarioOf(fixture, analysis) {
  const began = fixture.started;
  const ended = plus(began, fixture.minutes);
  const later = plus(ended, 30);
  const students = fixture.lines.filter(l => l.who === 'student').length;
  const quiet = (name, verb, who, flags, now, expect, more) => ({ name, verb, for: who, flags, now, expect, ...more });
  const plan = { minutes_per_day: 20, days_per_week: 3, focus: [analysis.good.weaknesses[0].key], week: [{ day: 1, items: [{ kind: 'talk', label: 'a talk', minutes: 20 }] }, { day: 3, items: [{ kind: 'words', label: 'review the words', minutes: 10 }] }], why: 'the first weak point, little and often' };
  const bad = analysis.bad[0];
  return {
    name: fixture.id,
    steps: [
      quiet('Look in a new lesson: the first meeting, with its guide', 'look', 'ling', {}, began, { 'reply.ok': true, 'reply.stage': 'first_meeting', 'reply.guide': { $startsWith: '#' }, 'reply.this_chat.page': true, 'reply.missing_facts.0': 'studied_for', 'changes.records.length': 0, ['changes.guided.' + CHAT + '.stage']: 'first_meeting' }, { chats: { [CHAT]: OLD_ROWS }, session_id: CHAT }),
      quiet('Look again: the guide is kept, not sent twice', 'look', 'ling', {}, began, { 'reply.guide_kept': true, 'reply.guide': { $absent: true } }, { session_id: CHAT }),
      quiet('Fact: a note about the student is a record', 'fact', 'ling', { key: 'job', value: 'developer' }, began, { 'reply.ok': true, 'reply.fact': 'job', 'changes.records.0.kind': 'fact', 'changes.records.0.device': 'phone-cases' }),
      quiet('Fact: a key she may not keep is refused, and she is told what to do', 'fact', 'ling', { key: 'nonsense', value: 'x' }, began, { 'reply.ok': false, 'reply.refused.0.why': 'unknown_fact_key', 'reply.next.0.why': 'unknown_fact_key', 'changes.records.length': 0 }),
      quiet('Begin is the page\'s: the teacher is refused', 'begin', 'ling', { language: fixture.language, scene: 'first_meeting', talk_session: CHAT }, began, { 'reply.refused.0.why': 'page_only', 'reply.next.0.why': 'page_only' }),
      quiet('Begin: the talk is open on this chat', 'begin', 'page', { language: fixture.language, scene: 'first_meeting', talk_session: CHAT }, began, { 'reply.ok': true, 'reply.talk.language': fixture.language, 'changes.openTalk.chat_session': CHAT, 'changes.records.length': 0 }, { save: { talk: 'reply.talk.id' } }),
      quiet('Begin again: a talk is already open', 'begin', 'page', { language: fixture.language, scene: 'first_meeting', talk_session: CHAT }, began, { 'reply.refused.0.why': 'talk_open' }),
      quiet('End: the lines are the chat\'s own rows, and the session is one record', 'end', 'page', { talk: TALK }, ended, { 'reply.ok': true, 'reply.student_lines': students, 'reply.minutes': { $near: [fixture.minutes, 1] }, 'changes.records.length': 1, 'changes.records.0.kind': 'session', 'changes.records.0.lines.length': fixture.lines.length, 'changes.openTalk': null }, { chats: { [CHAT]: OLD_ROWS.concat(talkRows(fixture, Math.floor(Date.parse(began) / 1000) + 1)) }, save: { session: 'reply.session' } }),
      quiet('End again: no talk is open', 'end', 'page', { talk: TALK }, ended, { 'reply.refused.0.why': 'no_open_talk' }),
      quiet('Finding before Analyse is refused', 'finding', 'ling', { session: { $var: 'session' }, reply: JSON.stringify(analysis.good), say: 'x' }, later, { 'reply.refused.0.why': 'analyse_first', 'changes.records.length': 0 }),
      quiet('Analyse: the request, with two tries', 'analyse', 'ling', { session: { $var: 'session' } }, later, { 'reply.ok': true, 'reply.tries_left': 2, 'reply.parts': 1, 'reply.instruction': { $startsWith: 'You analyse one spoken lesson' }, 'changes.records.length': 0 }),
      quiet('Finding: a quote nobody said is refused, nothing is written, one try is left', 'finding', 'ling', { session: { $var: 'session' }, reply: JSON.stringify(patched(analysis.good, bad.patch)), say: 'A good talk.' }, later, { 'reply.ok': false, 'reply.refused.0.why': bad.expect.rejected[0].why, 'reply.refused.0.path': bad.expect.rejected[0].path, 'reply.tries_left': 1, 'reply.next.0.why': 'quote_not_said', 'changes.records.length': 0 }),
      quiet('Finding: the answer is accepted, with its words', 'finding', 'ling', { session: { $var: 'session' }, reply: JSON.stringify(analysis.good), say: 'You kept the talk going and said what is hard for you.' }, later, { 'reply.ok': true, 'reply.words': analysis.good.words.length, 'reply.dropped': [], 'changes.records.length': 1 + analysis.good.words.length, 'changes.records.0.kind': 'finding', 'changes.records.0.weaknesses.length': analysis.good.weaknesses.length, 'changes.tries': {} }),
      quiet('View: the talk is judged, and nothing is unproven', 'view', 'page', {}, later, { 'reply.ok': true, 'reply.stage': 'planning', 'reply.unanalysed.length': 0, 'reply.unproven.length': 0, 'reply.last_finding.session': { $var: 'session' }, 'reply.facts.job': 'developer', ['reply.level.' + fixture.language + '.findings']: 1 }, { save: { finding: 'reply.last_finding.id' } }),
      quiet('Plan: a proposal, not yet agreed', 'plan', 'ling', { plan: JSON.stringify(plan) }, plus(later, 1), { 'reply.ok': true, 'changes.records.0.kind': 'plan' }, { save: { plan: 'reply.plan' } }),
      quiet('Plan: not JSON is refused with a line to follow', 'plan', 'ling', { plan: '{bad' }, plus(later, 1), { 'reply.refused.0.why': 'not_json', 'reply.next.0.why': 'not_json' }),
      quiet('Agree: the student agrees to the proposal', 'agree', 'page', { plan: { $var: 'plan' } }, plus(later, 2), { 'reply.ok': true, 'changes.records.0.kind': 'agreed' }),
      quiet('Agree again: already agreed', 'agree', 'page', { plan: { $var: 'plan' } }, plus(later, 2), { 'reply.refused.0.why': 'already_agreed' }),
      quiet('View: the plan is in force', 'view', 'page', {}, plus(later, 3), { 'reply.stage': 'lesson', 'reply.plan.id': { $var: 'plan' }, 'reply.proposal': null }),
      quiet('Object: the student doubts the level', 'object', 'page', { finding: { $var: 'finding' }, what: 'level' }, plus(later, 4), { 'reply.ok': true, 'changes.records.0.kind': 'objection', 'changes.records.0.what': 'level' }),
      quiet('Object: a part that cannot be doubted is refused', 'object', 'page', { finding: { $var: 'finding' }, what: 'zzz' }, plus(later, 4), { 'reply.refused.0.why': 'unknown_target' }),
      quiet('View: the objection is open', 'view', 'page', {}, plus(later, 5), { 'reply.open_objection.what': 'level', ['reply.level.' + fixture.language + '.confidence']: 'lowered' }),
      quiet('Lines: the log\'s lines, six verbs wrote them', 'lines', 'page', { after: BIG, peer: 'log-other' }, plus(later, 6), { 'reply.ok': true, 'reply.total': 6, 'reply.have': 0, 'reply.log_id': { $startsWith: 'log-phone-cases-' }, 'changes.sync.taken': {} }),
      quiet('Take: a record that is not one is refused by its place, and the position stays', 'take', 'page', { from: 'log-other', next: '1', records: '[[{"id":"x","kind":"nope","at":"2026-11-02T19:30:00.000Z","device":"d"}]]' }, plus(later, 6), { 'reply.ok': false, 'reply.refused.0.path': 'records.0.0', 'reply.refused.0.why': 'unknown_kind' }),
      quiet('Take: nothing new is written for what the log holds', 'take', 'page', { from: 'log-other', next: '1', records: '[]' }, plus(later, 6), { 'reply.ok': true, 'reply.taken': 0, 'reply.position': 1, 'changes.sync.taken.log-other': 1 }),
    ],
  };
}

export function buildCases() {
  const sessions = sessionFixtures();
  const analyses = analysisFixtures();
  const pick = id => ({ fixture: sessions.find(f => f.id === id), analysis: analyses.find(a => a.session === id) });
  return {
    about: [
      'Verbs through lesson.mjs, from an empty log: a first meeting, End, Analyse, a Finding refused then accepted, Plan, Agree, Object, and the two sync verbs.',
      'Built from core/fixtures by tests/apply-cases-build.mjs; the expectations are written there by hand. Run in node, in JavaScriptCore (the modules) and against the phone bundle in JavaScriptCore.',
      'See tests/apply-runner.mjs for the shape of a step and of an expectation.',
    ],
    device: 'phone-cases',
    scenarios: ['en-intro', 'zh-intro'].map(id => { const { fixture, analysis } = pick(id); return scenarioOf(fixture, analysis); }),
  };
}

export const CASES_FILE = fileURLToPath(new URL('./apply-cases.json', import.meta.url));
export const casesText = () => JSON.stringify(buildCases(), null, 1) + '\n';

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && process.argv.includes('--write')) {
  writeFileSync(CASES_FILE, casesText());
  console.log('wrote ' + CASES_FILE);
}
