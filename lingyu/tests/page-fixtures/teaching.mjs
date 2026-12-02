// The View of a student who has been taught for a while: an aim and its result, homework in all three states, three weak
// points, words kept, learned and due. The new fields (homework, last_lesson, word_counts, week.lessons) are NOT written by
// hand: they come out of core's view() and week() over records built with core's own `make`, so their shape cannot drift
// from the core's (tests/page.test.mjs holds that too). The rest of the View is a recorded one of a real first lesson.
import { make, view, week, merge, offer } from '../../core/index.mjs';
import { fixtureLog } from '../../core/test/support.mjs';

const ZONE = { utcOffsetMinutes: 0 };
const at = (day, hour = 10) => '2026-11-' + String(day).padStart(2, '0') + 'T' + String(hour).padStart(2, '0') + ':00:00.000Z';
export const NOW = at(25, 12); // a Wednesday; the last lesson was the day before
const TALK = [
  { who: 'teacher', text: 'Did you write your three sentences?' },
  { who: 'student', text: 'Yes, I wrote them on Sunday.' },
  { who: 'teacher', text: 'Good. Now tell me about your weekend.' },
  { who: 'student', text: 'I go to the park with my sister.' },
  { who: 'teacher', text: 'Next time, bring a photo and read page two.' },
  { who: 'student', text: 'Okay.' },
];
const talk = (id, day, extra) => make('session', { language: 'en', scene: 'daily_life', started: at(day), minutes: 12, lines: TALK, ...extra }, { device: 'mac', now: at(day, 11), id });
const findingOf = (id, session, day, extra) => make('finding', { session, level: { low: 'B1', high: 'B2' }, strengths: [], weaknesses: [], words: [], ...extra }, { device: 'mac', now: at(day, 12), id });
const word = (id, text, day) => make('word', { language: 'en', text, meaning: 'a meaning of ' + text, from_session: 'lesson-1' }, { device: 'mac', now: at(day), id });
const review = (id, w, ok, day) => make('review', { word: w, ok }, { device: 'mac', now: at(day), id });

// Lesson 1 sets three tasks; lesson 2 marks the first done and the second not done (the third stays open) and gives one more.
const RECORDS = [
  talk('lesson-1', 18, { aim: { focus: ['past_tense_dropped'], minutes: 15 }, homework: [{ task: 'Write three sentences about your week.' }, { task: 'Retell one event in the past tense.' }, { task: 'Read page two aloud.' }] }),
  talk('lesson-2', 24, { aim: { focus: ['past_tense_dropped', 'short_answers'], minutes: 15, note: 'Ask for the sentence again.' }, homework: [{ task: 'Bring a photo of your weekend.' }] }),
  findingOf('finding-2', 'lesson-2', 24, { aim_result: { result: 'partly', line: 4 }, homework_marks: [{ of: 'lesson-1#1', state: 'done', line: 2 }, { of: 'lesson-1#2', state: 'not_done', line: 6 }] }),
  word('w1', 'subtitles', 19), word('w2', 'database', 19), word('w3', 'deadline', 19), word('w4', 'schedule', 23),
  review('r1', 'w1', true, 20), review('r2', 'w1', true, 22), review('r3', 'w1', true, 24), review('r4', 'w2', true, 21),
];

// A recorded view (page-shaped, from recorded-views.json) with the core's teaching facts laid over it.
export function teachingView(base) {
  const log = merge([], RECORDS);
  const core = view(log, NOW, ZONE);
  const v = JSON.parse(JSON.stringify(base));
  v.homework = core.homework;
  v.last_lesson = core.last_lesson;
  v.word_counts = core.word_counts;
  v.week = { ...week(log, NOW, ZONE), minutes_planned: 95, days_planned: 5 }; // the plan's own figures: the records above hold no plan
  v.words = v.words.slice(0, core.word_counts.all).map((w, n) => ({ ...w, due: n < core.word_counts.due }));
  v.today.words_due = v.words.filter(w => w.due);
  v.last_finding = { ...v.last_finding, session: 'lesson-2' };
  v.unanalysed = [];
  v.open_talk = null;
  return v;
}

// A student with a plan and a judged first lesson but nothing taught yet: every new fact absent or empty (a save made today).
export function plainView(base) {
  const v = JSON.parse(JSON.stringify(base));
  for (const key of ['homework', 'last_lesson', 'word_counts']) delete v[key];
  v.unanalysed = [];
  return v;
}

// The View of someone who has begun and has nothing yet (past the first meeting): no level, goal, plan, week, words.
export function emptyView(base) {
  const v = plainView(base);
  Object.assign(v, { stage: 'lesson', facts: {}, level: {}, plan: null, proposal: null, weaknesses: [], tips: [], words: [], last_finding: null, open_objection: null });
  v.today = { items: [], rest_day: false, minutes_done: 0, words_due: [] };
  v.week = { week_start: '2026-11-23', minutes_done: 0, minutes_planned: null, days_practised: 0, days_planned: null, lessons: [], weaknesses_fell: [], weaknesses_still_appear: [] };
  return v;
}

// The same student with the door's offer on the View: the core's own `offer` over a real record of three weak points and a
// plan in force (the one lead.test.mjs teaches), cut to a 20-minute limit as the page asks before any lesson.
const PLAN = make('plan', { minutes_per_day: 20, days_per_week: 3, focus: ['third_person_s', 'short_answers'], week: [{ day: 5, items: [{ kind: 'talk', label: 'a talk', minutes: 15 }] }], why: 'steady' }, { device: 'mac', now: '2026-11-05T10:00:00.000Z', id: 'plan-1' });
const AGREED = make('agreed', { plan: 'plan-1' }, { device: 'mac', now: '2026-11-05T12:00:00.000Z', id: 'agreed-1' });
export const OFFER_LIMIT = 20;
export function offeredView(base) {
  const v = teachingView(base);
  v.offer = offer(merge(fixtureLog().concat([PLAN, AGREED]), []), '2026-11-27T10:00:00.000Z', ZONE, { language: 'en', maxMinutes: OFFER_LIMIT });
  return v;
}
