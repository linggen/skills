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

const DAY = 24 * 60;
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
  // The first review also settles the lesson: homework given on the teacher's first line and a mood note stand; a result with no aim
  // and a mark of an item nobody gave are dropped (core acceptAnalysis).
  const teacher = fixture.lines.findIndex(l => l.who === 'teacher');
  const student = fixture.lines.findIndex(l => l.who === 'student');
  const settled = { ...analysis.good, aim_result: { result: 'met', line: student + 1 }, homework_given: [{ task: 'Write three sentences about your week.', line: teacher + 1 }], homework_marks: [{ of: 'nobody#1', state: 'done', line: student + 1 }], mood_note: 'keen, a little tired' };
  return {
    name: fixture.id,
    steps: [
      quiet('Look in a new lesson: the first meeting, with its guide', 'look', 'ling', {}, began, { 'reply.ok': true, 'reply.stage': 'first_meeting', 'reply.guide': { $startsWith: 'A teacher here is not customer service' }, 'reply.this_chat.page': true, 'reply.missing_facts.0': 'studied_for', 'changes.records.length': 0, ['changes.guided.' + CHAT + '.stage']: 'first_meeting' }, { chats: { [CHAT]: OLD_ROWS }, session_id: CHAT }),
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
      quiet('Finding: the answer is accepted, with its words and the settlement that held up; a result with no aim to settle is dropped, and costs no try', 'finding', 'ling', { session: { $var: 'session' }, reply: JSON.stringify(settled), say: 'You kept the talk going and said what is hard for you.' }, later, { 'reply.ok': true, 'reply.words': analysis.good.words.length, 'reply.dropped.0.path': 'aim_result', 'reply.dropped.0.why': 'aim_result_no_aim', 'reply.dropped.1.path': 'homework_marks.0', 'reply.dropped.1.why': 'homework_mark_unknown_item', 'changes.records.length': 1 + analysis.good.words.length, 'changes.records.0.kind': 'finding', 'changes.records.0.weaknesses.length': analysis.good.weaknesses.length, 'changes.records.0.homework_given.0.line': teacher + 1, 'changes.records.0.mood_note': 'keen, a little tired', 'changes.records.0.aim_result': { $absent: true }, 'changes.records.0.homework_marks': { $absent: true }, 'changes.tries': {} }),
      quiet('View: the talk is judged, and nothing is unproven', 'view', 'page', {}, later, { 'reply.ok': true, 'reply.stage': fixture.language === 'en' ? 'lesson' : 'planning', 'reply.unanalysed.length': 0, 'reply.unproven.length': 0, 'reply.last_finding.session': { $var: 'session' }, 'reply.homework.0.task': 'Write three sentences about your week.', 'reply.homework.0.state': 'open', 'reply.last_lesson.aim_result': null, 'reply.facts.job': 'developer', ['reply.level.' + fixture.language + '.findings']: 1 }, { save: { finding: 'reply.last_finding.id' } }),
      quiet('Plan: a proposal, not yet agreed', 'plan', 'ling', { plan: JSON.stringify(plan) }, plus(later, 1), { 'reply.ok': true, 'changes.records.0.kind': 'plan' }, { save: { plan: 'reply.plan' } }),
      quiet('Plan: not JSON is refused with a line to follow', 'plan', 'ling', { plan: '{bad' }, plus(later, 1), { 'reply.refused.0.why': 'not_json', 'reply.next.0.why': 'not_json' }),
      quiet('Agree: the student agrees to the proposal', 'agree', 'page', { plan: { $var: 'plan' } }, plus(later, 2), { 'reply.ok': true, 'changes.records.0.kind': 'agreed' }),
      quiet('Agree again: already agreed', 'agree', 'page', { plan: { $var: 'plan' } }, plus(later, 2), { 'reply.refused.0.why': 'already_agreed' }),
      quiet('Track: a track nobody ships is refused', 'track', 'page', { language: fixture.language, track: 'nonsense' }, plus(later, 2), { 'reply.refused.0.why': 'unknown_track', 'changes.records.length': 0 }),
      quiet('Track: the general track is the choice already, so nothing is written', 'track', 'page', { language: 'en', track: 'general' }, plus(later, 2), { 'reply.ok': true, 'changes.records.length': 0 }),
      quiet('View: the plan is in force', 'view', 'page', {}, plus(later, 3), { 'reply.stage': 'lesson', 'reply.plan.id': { $var: 'plan' }, 'reply.proposal': null }),
      quiet('Object: the student doubts the level', 'object', 'page', { finding: { $var: 'finding' }, what: 'level' }, plus(later, 4), { 'reply.ok': true, 'changes.records.0.kind': 'objection', 'changes.records.0.what': 'level' }),
      quiet('Object: a part that cannot be doubted is refused', 'object', 'page', { finding: { $var: 'finding' }, what: 'zzz' }, plus(later, 4), { 'reply.refused.0.why': 'unknown_target' }),
      quiet('View: the objection is open', 'view', 'page', {}, plus(later, 5), { 'reply.open_objection.what': 'level', ['reply.level.' + fixture.language + '.confidence']: 'lowered' }),
      quiet('Lines: the log\'s lines, six verbs wrote them', 'lines', 'page', { after: BIG, peer: 'log-other' }, plus(later, 6), { 'reply.ok': true, 'reply.total': 6, 'reply.have': 0, 'reply.log_id': { $startsWith: 'log-phone-cases-' }, 'changes.sync.taken': {} }),
      quiet('Take: a record that is not one is refused by its place, and the position stays', 'take', 'page', { from: 'log-other', next: '1', records: '[[{"id":"x","kind":"fact","at":"soon","device":"d"}]]' }, plus(later, 6), { 'reply.ok': false, 'reply.refused.0.path': 'records.0.0', 'reply.refused.0.why': 'bad_time' }),
      quiet('Take: a record of a kind this build does not know is held beside the log, and the position moves', 'take', 'page', { from: 'log-other', next: '2', records: '[[{"id":"x","kind":"future_kind","at":"2026-11-02T19:30:00.000Z","device":"d"}]]' }, plus(later, 6), { 'reply.ok': true, 'reply.taken': 0, 'reply.held': 1, 'reply.position': 2, 'changes.records.length': 0, 'changes.sync.held.length': 1, 'changes.sync.held.0.id': 'x', 'changes.sync.taken.log-other': 2 }),
      quiet('Take: nothing new is written for what the log holds', 'take', 'page', { from: 'log-other', next: '1', records: '[]' }, plus(later, 6), { 'reply.ok': true, 'reply.taken': 0, 'reply.position': 1, 'changes.sync.taken.log-other': 1 }),
      quiet('Word: a word noted today is not due yet', 'view', 'page', {}, plus(later, 7), { 'reply.round.due': 0, 'reply.round.cards.length': 0 }, { save: { word: 'reply.words.1.id' } }),
      quiet('Word: an answer before its day is refused', 'word', 'page', { word: { $var: 'word' }, answer: 'knew' }, plus(later, 7), { 'reply.refused.0.why': 'not_due', 'changes.records.length': 0 }),
      quiet('View: the next day its card is there', 'view', 'page', {}, plus(later, DAY), { 'reply.round.due': analysis.good.words.length, 'reply.round.cards.length': analysis.good.words.length }),
      quiet('Word: the student forgot it, and that is a record', 'word', 'page', { word: { $var: 'word' }, answer: 'forgot' }, plus(later, DAY), { 'reply.ok': true, 'changes.records.0.kind': 'review', 'changes.records.0.ok': false }),
      quiet('Word: struck, it is never due again', 'word', 'page', { word: { $var: 'word' }, answer: 'done' }, plus(later, DAY + 1), { 'reply.ok': true, 'changes.records.0.done': true }),
      quiet('View: a year on only the others wait', 'view', 'page', {}, plus(later, 365 * DAY), { 'reply.round.due': analysis.good.words.length - 1 }),
      quiet('Begin: a free talk has no aim', 'begin', 'page', { language: fixture.language, scene: 'free_talk', talk_session: CHAT }, plus(later, 365 * DAY + 1), { 'reply.ok': true, 'reply.talk.free': true, 'reply.talk.aim': { $absent: true } }, { save: { chat_talk: 'reply.talk.id' } }),
      quiet('View: she knows there is a lesson to take', 'view', 'page', {}, plus(later, 365 * DAY + 1), { 'reply.open_talk.free': true, 'reply.free_talk.lesson': 'open' }),
      quiet('Part: it turns into the lesson, whose aim is settled now', 'part', 'page', { talk: { $var: 'chat_talk' }, to: 'lesson' }, plus(later, 365 * DAY + 2), { 'reply.ok': true, 'reply.talk.free': { $absent: true }, 'reply.talk.aim.minutes': { $near: [15, 10] }, 'changes.openTalk.free': { $absent: true }, 'changes.records.length': 0 }),
      quiet('Part: a lesson is one already', 'part', 'page', { talk: { $var: 'chat_talk' }, to: 'lesson' }, plus(later, 365 * DAY + 2), { 'reply.refused.0.why': 'already_so' }),
      quiet('Part: the lesson over, the talk is free again and keeps its aim', 'part', 'page', { talk: { $var: 'chat_talk' }, to: 'free_talk' }, plus(later, 365 * DAY + 12), { 'reply.talk.free': true, 'reply.talk.aim.minutes': { $near: [15, 10] } }),
      quiet('Part: one lesson to a talk', 'part', 'page', { talk: { $var: 'chat_talk' }, to: 'lesson' }, plus(later, 365 * DAY + 13), { 'reply.refused.0.why': 'lesson_taken' }),
      quiet('View: today\'s lesson has been taken', 'view', 'page', {}, plus(later, 365 * DAY + 13), { 'reply.free_talk.lesson': 'taken' }),
      quiet('End: nothing was said, so nothing is kept', 'end', 'page', { talk: { $var: 'chat_talk' } }, plus(later, 365 * DAY + 14), { 'reply.refused.0.why': 'too_short', 'changes.openTalk': null }),
      // Last, so the steps before it keep their places in the phone's copy of this file (its tests read steps by number).
      quiet('Progress: how the lessons are going, for Ling outside a lesson: the plan in force, the last lesson, the weak points; no guide, nothing written', 'progress', 'ling', {}, plus(later, 365 * DAY + 14), { 'reply.ok': true, 'reply.stage': 'lesson', 'reply.last_lesson.minutes': { $near: [fixture.minutes, 1] }, 'reply.plan.minutes_per_day': { $near: [15, 60] }, ['reply.level.' + fixture.language + '.findings']: 1, 'reply.guide': { $absent: true }, 'changes.records.length': 0 }),
    ],
  };
}

// One LIVE talk from an empty log: Begin live, the page's Heard for every line (the past-tense and short-answer lines as
// the voice service's transcript, the third-person lines as this Mac's recogniser heard them, the rest typed after the
// voice was gone), End from those lines, then the review (D5: only typed words may show a mistake): a mistake quoted from
// a transcript or from the Mac's recogniser is refused, the same answer without them is kept, and the habit on transcript
// lines stands.
const VENDOR_LINES = [6, 8, 10, 12, 24, 32, 40]; // en-intro: past_tense_dropped's and short_answers' quotes
const DEVICE_LINES = [20, 42]; // en-intro: third_person_s's quotes
const LIVE_USAGE = { replies: 22, prompt: 14800, response: 1900, total: 16700, prompt_text: 9000, prompt_audio: 5800, response_audio: 1900, model: 'voice-model-x' }; // what the page's sum of one talk looks like
function liveScenarioOf(fixture, analysis) {
  const began = fixture.started;
  const step = (name, verb, who, flags, now, expect, more) => ({ name, verb, for: who, flags, now, expect, ...more });
  const gap = Math.floor((fixture.minutes * 60) / (fixture.lines.length - 1));
  const at = i => new Date(Date.parse(began) + i * gap * 1000).toISOString();
  const ended = at(fixture.lines.length);
  const later = plus(ended, 30);
  const srcOf = n => (VENDOR_LINES.includes(n) ? 'vendor' : DEVICE_LINES.includes(n) ? 'device' : 'typed');
  const heard = fixture.lines.map((line, i) => step('Heard: line ' + (i + 1) + ' (' + line.who + (line.who === 'student' ? ', ' + srcOf(i + 1) : '') + ')', 'heard', 'page',
    { talk: TALK, who: line.who === 'student' ? 'student' : 'ling', text: line.text, ...(line.who === 'student' ? { src: srcOf(i + 1) } : {}) }, at(i),
    { 'reply.ok': true, 'reply.lines': i + 1, 'changes.records.length': 0, ['changes.openTalk.heard.' + i + '.text']: line.text }));
  const SPOKEN_MISTAKES = ['past_tense_dropped', 'third_person_s']; // quoted from transcript lines and from the Mac's recogniser's
  const withoutSpoken = { ...analysis.good, weaknesses: analysis.good.weaknesses.filter(w => !SPOKEN_MISTAKES.includes(w.key)) };
  return {
    name: 'live-' + fixture.id,
    steps: [
      step('Begin: a kind of talk that does not exist is refused', 'begin', 'page', { language: fixture.language, scene: 'first_meeting', talk_session: CHAT, mode: 'video' }, began, { 'reply.refused.0.why': 'unknown_mode', 'changes.records.length': 0 }, { chats: { [CHAT]: OLD_ROWS } }),
      step('Begin live: the talk is open, its lines will come from Heard, and the voice\'s instruction is answered', 'begin', 'page', { language: fixture.language, scene: 'first_meeting', talk_session: CHAT, mode: 'live' }, began, { 'reply.ok': true, 'reply.talk.mode': 'live', 'reply.tools.0.name': 'write_board', 'reply.voice_look': { $absent: true }, 'changes.openTalk.mode': 'live', 'changes.openTalk.heard': [] }, { save: { talk: 'reply.talk.id' } }),
      step('Heard is the page\'s: the teacher is refused', 'heard', 'ling', { talk: TALK, who: 'student', text: 'I go home.', src: 'device' }, began, { 'reply.refused.0.why': 'page_only', 'changes.records.length': 0 }),
      step('Heard: a talk that is not open is refused', 'heard', 'page', { talk: 's-nowhere', who: 'student', text: 'I go home.', src: 'device' }, began, { 'reply.refused.0.why': 'no_open_talk' }),
      step('Heard: an unknown speaker is refused', 'heard', 'page', { talk: TALK, who: 'teacher', text: 'Hello.' }, began, { 'reply.refused.0.why': 'unknown_who' }),
      step('Heard: a student line without its source is refused', 'heard', 'page', { talk: TALK, who: 'student', text: 'I go home.' }, began, { 'reply.refused.0.why': 'unknown_source' }),
      step('Heard: a source outside the closed set is refused', 'heard', 'page', { talk: TALK, who: 'student', text: 'I go home.', src: 'robot' }, began, { 'reply.refused.0.why': 'unknown_source' }),
      step('Heard: Ling\'s line carries no source', 'heard', 'page', { talk: TALK, who: 'ling', text: 'Hello.', src: 'device' }, began, { 'reply.refused.0.why': 'unknown_source' }),
      step('Heard: an empty line is refused', 'heard', 'page', { talk: TALK, who: 'student', text: '   ', src: 'device' }, began, { 'reply.refused.0.why': 'missing' }),
      step('Heard: a line too long to be one turn is refused', 'heard', 'page', { talk: TALK, who: 'student', text: 'word '.repeat(500), src: 'device' }, began, { 'reply.refused.0.why': 'line_too_long', 'changes.openTalk': { $absent: true } }),
      ...heard.slice(0, 4),
      step('Resume is the page\'s: the teacher is refused', 'resume', 'ling', { talk: TALK }, at(4), { 'reply.refused.0.why': 'page_only', 'changes.records.length': 0 }),
      step('Resume: a talk that is not open is refused', 'resume', 'page', { talk: 's-nowhere' }, at(4), { 'reply.refused.0.why': 'no_open_talk' }),
      step('Resume: the line dropped with no handle; the instruction again, ending with the talk so far, and nothing written', 'resume', 'page', { talk: TALK }, at(4), { 'reply.ok': true, 'reply.talk.mode': 'live', 'reply.tools.0.name': 'write_board', 'reply.voice_look': { $absent: true }, 'reply.voice_sofar': { $absent: true }, 'changes.records.length': 0, 'changes.openTalk': { $absent: true } }),
      ...heard.slice(4),
      step('View: the open live talk counts the student lines that arrived', 'view', 'page', {}, ended, { 'reply.open_talk.mode': 'live', 'reply.open_talk.student_lines': fixture.lines.filter(l => l.who === 'student').length, 'reply.open_talk.idle': false }),
      step('End: a usage that is not the declared shape is refused with a code and the talk stays open', 'end', 'page', { talk: TALK, usage: JSON.stringify({ replies: 1, cost_usd: 3 }) }, ended, { 'reply.refused.0.path': 'usage', 'reply.refused.0.why': 'bad_usage', 'changes.records.length': 0, 'changes.openTalk': { $absent: true } }),
      step('End: the session is made from the lines Heard kept, each with its source, and holds what the voice service used', 'end', 'page', { talk: TALK, usage: JSON.stringify(LIVE_USAGE) }, ended, { 'reply.ok': true, 'changes.records.0.usage': LIVE_USAGE, 'reply.student_lines': fixture.lines.filter(l => l.who === 'student').length, 'reply.minutes': { $near: [fixture.minutes, 1] }, 'changes.records.0.kind': 'session', 'changes.records.0.lines.length': fixture.lines.length, 'changes.records.0.lines.0': { who: 'teacher', text: fixture.lines[0].text }, 'changes.records.0.lines.5': { who: 'student', text: fixture.lines[5].text, src: 'vendor' }, 'changes.records.0.lines.19': { who: 'student', text: fixture.lines[19].text, src: 'device' }, 'changes.records.0.lines.3': { who: 'student', text: fixture.lines[3].text }, 'changes.openTalk': null }, { save: { session: 'reply.session' } }),
      step('Heard after End: no talk is open', 'heard', 'page', { talk: TALK, who: 'student', text: 'One more thing.', src: 'device' }, ended, { 'reply.refused.0.why': 'no_open_talk' }),
      step('Analyse: the request marks the transcript and the recogniser lines', 'analyse', 'ling', { session: { $var: 'session' } }, later, { 'reply.ok': true, 'reply.tries_left': 2 }),
      step('Finding: a mistake quoted from the voice service\'s transcript or from the Mac\'s recogniser is refused, nothing is written', 'finding', 'ling', { session: { $var: 'session' }, reply: JSON.stringify(analysis.good), say: 'You kept the talk going.' }, later, { 'reply.ok': false, 'reply.refused.0.path': 'weaknesses.0.quotes.0', 'reply.refused.0.why': 'spoken_not_verbatim', 'reply.next.0.why': 'spoken_not_verbatim', 'reply.refused.5.path': 'weaknesses.1.quotes.0', 'reply.refused.5.why': 'spoken_not_verbatim', 'reply.tries_left': 1, 'changes.records.length': 0 }),
      step('Finding: without them the answer is kept; the habit on transcript lines and the mistakes on typed lines stand', 'finding', 'ling', { session: { $var: 'session' }, reply: JSON.stringify(withoutSpoken), say: 'You kept the talk going.' }, later, { 'reply.ok': true, 'reply.dropped': [], 'changes.records.0.kind': 'finding', 'changes.records.0.weaknesses.length': withoutSpoken.weaknesses.length, 'changes.records.0.weaknesses.2.key': 'short_answers' }),
      step('View: the live talk is judged, and nothing is unproven', 'view', 'page', {}, plus(later, 1), { 'reply.stage': fixture.language === 'en' ? 'lesson' : 'planning', 'reply.unanalysed.length': 0, 'reply.unproven.length': 0 }),
      step('Begin typed on the same chat: the talk is open as before', 'begin', 'page', { language: fixture.language, scene: 'work', talk_session: CHAT }, plus(later, 2), { 'reply.ok': true, 'reply.talk.mode': { $absent: true }, 'reply.instruction': { $absent: true }, 'changes.openTalk.mode': { $absent: true } }, { save: { typed: 'reply.talk.id' } }),
      step('Heard: a typed talk takes no spoken line', 'heard', 'page', { talk: { $var: 'typed' }, who: 'student', text: 'I go home.', src: 'device' }, plus(later, 2), { 'reply.refused.0.why': 'talk_typed', 'changes.openTalk': { $absent: true } }),
      step('Resume: a typed talk has no voice to resume', 'resume', 'page', { talk: { $var: 'typed' } }, plus(later, 2), { 'reply.refused.0.why': 'talk_typed' }),
    ],
  };
}

// One SPOKEN talk on a PHONE from an empty log, typed-talk shape: the chat's student rows are marked `heard` and the host says
// its recogniser is the phone's (`hearing`), so End writes every student line as `src: phone`. The review: a mistake quoted
// from such a line is refused (the M0 rule, records.mjs isVerbatim), the same answer with only a habit, the tips and the words
// is kept, and the view shows it with nothing unproven. The Mac's own recogniser (`device`) is not this: see the live talk.
function phoneScenarioOf(fixture, analysis) {
  const began = fixture.started;
  const ended = plus(began, fixture.minutes);
  const later = plus(ended, 30);
  const step = (name, verb, who, flags, now, expect, more) => ({ name, verb, for: who, flags, now, expect, ...more });
  const spoken = talkRows(fixture, Math.floor(Date.parse(began) / 1000) + 1).map(r => (r.from_id === 'user' && !r.place && !String(r.content).includes('[HIDDEN]') && r.content.trim() ? { ...r, heard: true } : r));
  const firstStudent = fixture.lines.findIndex(l => l.who === 'student');
  const habitOnly = { ...analysis.good, weaknesses: analysis.good.weaknesses.filter(w => w.key === 'short_answers') };
  return {
    name: 'phone-' + fixture.id,
    steps: [
      step('Begin: the talk is open on the phone\'s thread', 'begin', 'page', { language: fixture.language, scene: 'first_meeting', talk_session: CHAT }, began, { 'reply.ok': true }, { hearing: 'phone', chats: { [CHAT]: OLD_ROWS }, save: { talk: 'reply.talk.id' } }),
      step('End: every student line the engine marked heard is written with the phone\'s source, the teacher\'s with none', 'end', 'page', { talk: TALK }, ended,
        { 'reply.ok': true, 'changes.records.0.lines.0.src': { $absent: true }, ['changes.records.0.lines.' + firstStudent + '.src']: 'phone' }, { hearing: 'phone', chats: { [CHAT]: OLD_ROWS.concat(spoken) }, save: { session: 'changes.records.0.id' } }),
      step('Analyse: the request marks the phone\'s lines', 'analyse', 'ling', { session: { $var: 'session' } }, later, { 'reply.ok': true, 'reply.tries_left': 2, 'reply.instruction': { $startsWith: 'You analyse one spoken lesson' } }, { hearing: 'phone' }),
      step('Finding: mistakes quoted from the phone\'s recogniser are refused, nothing is written', 'finding', 'ling', { session: { $var: 'session' }, reply: JSON.stringify(analysis.good), say: 'A good talk.' }, later, { 'reply.ok': false, 'reply.refused.0.why': 'spoken_not_verbatim', 'changes.records.length': 0 }, { hearing: 'phone' }),
      step('Finding: a habit, the tips and the words from the same lines are kept', 'finding', 'ling', { session: { $var: 'session' }, reply: JSON.stringify(habitOnly), say: 'You kept the talk going.' }, later, { 'reply.ok': true, 'changes.records.0.kind': 'finding', 'changes.records.0.weaknesses.0.key': 'short_answers', 'reply.words': habitOnly.words.length }, { hearing: 'phone' }),
      step('View: the spoken talk is judged, and nothing is unproven', 'view', 'page', {}, plus(later, 1), { 'reply.ok': true, 'reply.unanalysed.length': 0, 'reply.unproven.length': 0, 'reply.last_finding.session': { $var: 'session' } }, { hearing: 'phone' }),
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
      'A fourth is a spoken talk on a phone (typed-talk rows marked heard, the host naming the phone\'s recogniser): its lines are written `src: phone` and a mistake quoted from them is refused.',
      'A third scenario is a live talk: Begin live, Heard for every line, a Resume after a drop with no handle, End from those lines, and the gate on a voice service\'s transcript.',
      'Built from core/fixtures by tests/apply-cases-build.mjs; the expectations are written there by hand. Run in node, in JavaScriptCore (the modules) and against the phone bundle in JavaScriptCore.',
      'See tests/apply-runner.mjs for the shape of a step and of an expectation.',
    ],
    device: 'phone-cases',
    scenarios: ['en-intro', 'zh-intro'].map(id => { const { fixture, analysis } = pick(id); return scenarioOf(fixture, analysis); })
      .concat([liveScenarioOf(pick('en-intro').fixture, pick('en-intro').analysis), phoneScenarioOf(pick('en-intro').fixture, pick('en-intro').analysis)]),
  };
}

export const CASES_FILE = fileURLToPath(new URL('./apply-cases.json', import.meta.url));
export const casesText = () => JSON.stringify(buildCases(), null, 1) + '\n';

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && process.argv.includes('--write')) {
  writeFileSync(CASES_FILE, casesText());
  console.log('wrote ' + CASES_FILE);
}
