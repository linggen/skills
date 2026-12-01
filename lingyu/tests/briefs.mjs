// The voice brief for three kinds of record, made the way a live Begin makes it (lesson.mjs call: the picture from apply.mjs,
// the persona and the stage's guide from the shipped texts, the words from live.mjs). Shared by tests/live.test.mjs and by
// `node tests/briefs.mjs <folder>`, which writes the three briefs as text files to read or to try on the voice model.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { make } from '../core/index.mjs';
import { fixtureLog } from '../core/test/support.mjs';
import { call, tailsFrom } from '../scripts/lesson.mjs';
import { readShipped } from '../scripts/store.mjs';

export const NOW = '2026-11-27T10:00:00.000Z'; // a Friday
const at = (day, hour = 10) => '2026-11-' + String(day).padStart(2, '0') + 'T' + String(hour).padStart(2, '0') + ':00:00.000Z';
const LINES = [{ who: 'teacher', text: 'Did you do your homework?' }, { who: 'student', text: 'Yes, I did it.' }, { who: 'teacher', text: 'Write three sentences.' }, { who: 'student', text: 'Okay.' }];
const device = { device: 'mac', now: NOW };
const talk = (id, day, extra) => make('session', { language: 'en', scene: 'work', started: at(day), minutes: 12, lines: LINES, ...extra }, { ...device, now: at(day, 11), id });
const finding = (id, session, day, extra) => make('finding', { session, level: { low: 'B1', high: 'B2' }, strengths: [], weaknesses: [], words: [], ...extra }, { ...device, now: at(day, 12), id });
const fact = (key, value) => make('fact', { key, value }, { ...device, now: at(2), id: 'fact-' + key });
const plan = make('plan', { minutes_per_day: 15, days_per_week: 4, focus: ['third_person_s', 'short_answers'], week: [1, 2, 3, 4].map(d => ({ day: d, items: [{ kind: 'talk', label: 'a talk', minutes: 15 }] })), why: 'steady' }, { ...device, now: at(5), id: 'plan-1' });
const agreed = make('agreed', { plan: 'plan-1' }, { ...device, now: at(5, 12), id: 'agreed-1' });

/** A log with no aim, no homework and no plan: today's real saves (the six fixture talks and their findings). */
export const emptyLog = () => fixtureLog();
/** A log with a plan in force, an aim and its result, homework in three states, a mood note, and a week with no lesson in it. */
export const richLog = () => fixtureLog().concat([
  fact('goal', 'speak up in meetings'), fact('job', 'developer'), fact('native_language', 'Chinese'), plan, agreed,
  talk('l1', 19, { aim: { focus: ['third_person_s', 'short_answers'], minutes: 15 }, homework: [{ task: 'Write five sentences about your week.' }, { task: 'Read page two aloud.' }, { task: 'Learn the words from the list.' }] }),
  finding('m1', 'l1', 19, { aim_result: { result: 'partly' } }),
  talk('l2', 21, { aim: { focus: ['past_tense_dropped'], minutes: 15 }, homework: [{ task: 'Tell me about last weekend in five sentences.' }] }),
  finding('m2', 'l2', 21, { aim_result: { result: 'not_reached' }, mood_note: 'tired, short answers', homework_marks: [{ of: 'l1#1', state: 'done', line: 2 }, { of: 'l1#2', state: 'not_done', line: 2 }] }),
]);
export const firstMeetingLog = () => [];

/** The voice instruction a live Begin gives, for `records` (the lesson shipped with the skill; args: what the student settled). */
export function liveBrief(records, { language = 'en', args = {}, now = NOW } = {}) {
  const lines = records.map(r => [r]);
  const state = { lines, records, openTalk: null, tries: {}, guided: {}, sync: null };
  const env = { now, device: 'phone-aaaaaa', utcOffsetMinutes: 0, language, sessionId: '', tail: tailsFrom('ab'), chats: { 'chat-main': { skill: 'lingyu', save: '', rows: [] } } };
  const out = call('begin', { for: 'page', language, scene: 'work', talk_session: 'chat-main', mode: 'live', ...args }, state, env, readShipped());
  if (!out.reply.ok) throw new Error('Begin refused: ' + JSON.stringify(out.reply));
  return out.reply.instruction;
}

export const briefs = () => ({ rich: liveBrief(richLog()), empty: liveBrief(emptyLog()), 'first-meeting': liveBrief(firstMeetingLog(), { args: {} }) });

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = process.argv[2];
  if (!dir) throw new Error('usage: node tests/briefs.mjs <folder>');
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(briefs())) {
    writeFileSync(dir + '/' + name + '.txt', text);
    console.log(name + '.txt', text.length, 'characters');
  }
}
