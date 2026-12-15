// view.mjs — everything the student is shown, as pure functions of (records, now).
//
// Views return FACTS: numbers, keys, labels, quotes, ids, dates. No sentence for the student is built
// here; the teacher writes the words. There is no streak anywhere. Days since the last lesson and the
// state of each homework item are facts the teacher may hold the student to; a made-up score never is.
//
// Runs unchanged in node and JavaScriptCore: no `node:` import, no clock (`now` is a parameter).
// Days are calendar days in the student's zone: the caller MUST pass `{ utcOffsetMinutes }` (the
// student's offset from UTC, in minutes, east positive: UTC+8 is 480, UTC-4 is -240; 0 means UTC
// itself). There is no default: a silent UTC would put an evening talk on the wrong day. The core
// never reads the zone itself.
import { merge, lessonPlanItem, HOMEWORK_MARKS, AIM_RESULTS, WEAK_POINT_ANSWERS, MAX_AIM_FOCUS, MAX_HOMEWORK_ITEMS, MAX_SHORT_TEXT } from './records.mjs';
import { scales } from './scales.mjs';
import { proofOf, PROOF } from './analysis.mjs';
import { isOtherKey, natureOf, isHabit } from './weaknesses.mjs';

const MS_PER_DAY = 86400000;
// A word in box n is due again after this many days (box 1..5).
const LEITNER_DAYS = [1, 2, 4, 8, 16];
// A word is "learned" from this Leitner box on (box 1 is new or just forgotten, 5 the last).
export const LEARNED_FROM_BOX = 3;
const LEVEL_WINDOW = 3; // the level is the median of this many latest findings
const TREND_WINDOW = 2; // trend = last 2 analysed sessions against the 2 before

const last = list => (list.length ? list[list.length - 1] : null);
const round2 = x => Math.round(x * 100) / 100;
const sum = list => list.reduce((n, x) => n + x, 0);
const MAX_OFFSET_MINUTES = 14 * 60; // the widest real zone is UTC+14
function offsetOf(opts) {
  const offset = opts && opts.utcOffsetMinutes;
  if (!Number.isInteger(offset) || Math.abs(offset) > MAX_OFFSET_MINUTES) {
    throw new TypeError('utcOffsetMinutes is required: whole minutes east of UTC, for example 480 or -240');
  }
  return offset;
}

// ---- calendar -------------------------------------------------------------------------------
// Whole days since 1970-01-01 as the student's own calendar counts them.
export const dayNumber = (iso, offset) => Math.floor((Date.parse(iso) + offset * 60000) / MS_PER_DAY);
// 1 = Monday ... 7 = Sunday. Day 0 (1970-01-01) was a Thursday.
const isoWeekday = number => ((number + 3) % 7) + 1;
const dateOfDay = number => new Date(number * MS_PER_DAY).toISOString().slice(0, 10);

// ---- ordering -------------------------------------------------------------------------------
const bySessionOrder = (x, y) => (x.started < y.started ? -1 : x.started > y.started ? 1 : x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

// ---- facts ----------------------------------------------------------------------------------
function factsOf(log) {
  const facts = {};
  for (const r of log) if (r.kind === 'fact') facts[r.key] = r.value; // log order: latest `at` wins
  return facts;
}

// ---- findings -------------------------------------------------------------------------------
// One finding counts per session: the latest PROVEN one (every quote is a line of the talk it names, judged here
// again whoever wrote the finding: analysis.mjs proofOf). A re-analysis therefore answers an objection to the older
// finding, and a later finding that is not proven never hides an earlier one that is. A finding whose session has
// not arrived yet waits; so does one quoting a talk that has not. A finding with a false quote is listed in
// `unproven` and in no view. It is not dropped by `merge`: merge keeps what it is given, so the log stays the
// same on every device and the judgement is made by whoever reads.
function analysedSessions(log) {
  const sessions = new Map(log.filter(r => r.kind === 'session').map(s => [s.id, s]));
  const latest = new Map();
  const unproven = [];
  for (const r of log) {
    if (r.kind !== 'finding' || !sessions.has(r.session)) continue;
    const proof = proofOf(r, sessions);
    if (proof === PROOF.unproven) unproven.push(r.id);
    else if (proof === PROOF.proven) latest.set(r.session, r);
  }
  const analysed = Array.from(latest.values())
    .map(finding => ({ session: sessions.get(finding.session), finding }))
    .sort((x, y) => bySessionOrder(x.session, y.session));
  return { analysed, unproven };
}

function byLanguage(analysed) {
  const groups = new Map();
  for (const a of analysed) {
    if (!groups.has(a.session.language)) groups.set(a.session.language, []);
    groups.get(a.session.language).push(a);
  }
  return groups;
}

// The finding the page shows after class: the finding of the latest analysed talk (the one-per-session
// choice above), or null. The door asks the view and never chooses a finding of its own.
const lastFindingOf = analysed => (analysed.length ? last(analysed).finding : null);

// The objection still waiting for an answer, or null: the latest one to a finding that is still its
// session's latest (a re-analysis replaces the finding and so answers the objection). The teacher's
// [objection] turn reads it from here: which finding, which talk, which part (`what`).
function openObjectionOf(log, analysed) {
  const current = new Map(analysed.map(a => [a.finding.id, a.finding]));
  const open = log.filter(r => r.kind === 'objection' && current.has(r.finding));
  if (!open.length) return null;
  const newest = last(open);
  return { finding: newest.finding, session: current.get(newest.finding).session, what: newest.what };
}

// ---- level ----------------------------------------------------------------------------------
// Lower median: for 1, 2 or 3 numbers it picks the 1st, 1st, 2nd smallest.
const median = numbers => numbers.slice().sort((x, y) => x - y)[Math.floor((numbers.length - 1) / 2)];

function levelOf(language, list, log) {
  const scale = scales[language];
  if (!scale) return null;
  const rated = list
    .map(a => ({ finding: a.finding, low: scale.indexOf(a.finding.level.low), high: scale.indexOf(a.finding.level.high) }))
    .filter(x => x.low >= 0 && x.high >= x.low);
  if (!rated.length) return null;
  const recent = rated.slice(-LEVEL_WINDOW);
  const newest = last(rated).finding;
  const objected = log.some(r => r.kind === 'objection' && r.finding === newest.id);
  return {
    low: scale[median(recent.map(x => x.low))],
    high: scale[median(recent.map(x => x.high))],
    calibrating: rated.length < LEVEL_WINDOW,
    confidence: objected ? 'lowered' : 'normal',
    findings: rated.length,
  };
}

function levelsOf(log, groups) {
  const levels = {};
  for (const [language, list] of groups) {
    const level = levelOf(language, list, log);
    if (level) levels[language] = level;
  }
  return levels;
}

// ---- weaknesses -----------------------------------------------------------------------------
const studentLines = session => session.lines.filter(l => l.who === 'student').length;

// Quotes per 10 student lines over a group of sessions; null when there is nothing to measure.
function quoteRate(quotes, sessions) {
  const lines = sum(sessions.map(studentLines));
  if (!sessions.length || !lines) return null;
  const ids = new Set(sessions.map(s => s.id));
  return round2((quotes.filter(q => ids.has(q.session)).length * 10) / lines);
}

// How often a habit showed up per talk in a group of sessions: its own count (never a rate of
// mistakes per ten lines). Per TALK, not in total, because the two windows hold different numbers of
// talks (2 against 1 while only three talks are judged): a raw total would "rise" on no change at all.
// Null when there is no session to look at.
function quoteCount(quotes, sessions) {
  if (!sessions.length) return null;
  const ids = new Set(sessions.map(s => s.id));
  return round2(quotes.filter(q => ids.has(q.session)).length / sessions.length);
}

// A mistake's trend is a rate (quotes per 10 student lines); a habit's is its own count per talk. Which one
// a key gets is decided by its nature in weaknesses.mjs, nowhere else.
function trendOf(quotes, talks, habit) {
  const sessions = talks.map(a => a.session);
  const recent = sessions.slice(-TREND_WINDOW);
  const before = sessions.slice(-2 * TREND_WINDOW, -TREND_WINDOW);
  const measure = habit ? quoteCount : quoteRate;
  const now = measure(quotes, recent);
  const then = measure(quotes, before);
  const direction = now === null || then === null ? null : now < then ? 'down' : now > then ? 'up' : 'same';
  return { last: now, before: then, direction };
}

function weaknessesOf(groups) {
  const out = [];
  for (const [language, talks] of groups) {
    const sessionById = new Map(talks.map(a => [a.session.id, a.session]));
    const byKey = new Map();
    for (const { finding } of talks) {
      finding.weaknesses.forEach((w, n) => {
        // A weak point under the free key `other` is never grouped: it stands alone.
        const group = isOtherKey(w.key) ? w.key + '#' + finding.id + '#' + n : w.key;
        if (!byKey.has(group)) byKey.set(group, { language, key: w.key, label: w.label, quotes: [], seen: new Set() });
        const g = byKey.get(group);
        g.label = w.label; // the newest wording
        for (const q of w.quotes) {
          const place = q.session + '#' + q.line;
          if (g.seen.has(place)) continue; // the same line cited twice is one quote
          g.seen.add(place);
          g.quotes.push(q);
        }
      });
    }
    for (const g of byKey.values()) out.push(describeWeakness(g, sessionById, talks));
  }
  // Most quotes first; ties by language, key, label, then by when it was first seen (several
  // weak points under the free key `other` share a key, and the order must still be the same everywhere).
  const name = w => w.language + '|' + w.key + '|' + w.label + '|' + (w.first_seen || '');
  return out.sort((x, y) => y.count - x.count || (name(x) < name(y) ? -1 : name(x) > name(y) ? 1 : 0));
}

// A slip is reconsidered only after evidence in this many later lessons.
export const SLIP_RETURN_LESSONS = 3;
export function reviewWeakPoint(records, language) {
  const { analysed } = analysedSessions(merge([], records));
  const talks = analysed.filter(a => a.session.language === language);
  const weaknesses = weaknessesOf(byLanguage(talks));
  // The student page keeps other findings separate; review ranks the same label together.
  const combined = new Map();
  for (const weak of weaknesses) {
    const id = focusId(weak.key, weak.label);
    if (!combined.has(id)) combined.set(id, { ...weak, quotes: [] });
    const group = combined.get(id);
    for (const q of weak.quotes) if (!group.quotes.some(existing => existing.session === q.session && existing.line === q.line)) group.quotes.push(q);
  }
  const starts = new Map(talks.map(a => [a.session.id, a.session.started]));
  for (const weak of combined.values()) weak.quotes.sort((a, b) => (starts.get(a.session) < starts.get(b.session) ? -1 : starts.get(a.session) > starts.get(b.session) ? 1 : a.line - b.line));
  const ranked = Array.from(combined.values()).sort((a, b) => b.quotes.length - a.quotes.length);
  const same = (a, b) => a.key === b.key && (!isOtherKey(a.key) || a.label === b.label);
  for (const weak of ranked) {
    const answers = talks.filter(a => a.finding.weak_point_answer && same(a.finding.weak_point_answer, weak));
    const latest = last(answers);
    if (latest?.finding.weak_point_answer.answer === WEAK_POINT_ANSWERS.slip) {
      const later = talks.filter(a => a.session.started > latest.session.started && a.finding.weaknesses.some(w => same(w, weak) && w.quotes.some(q => q.session === a.session.id)));
      if (later.length < SLIP_RETURN_LESSONS) continue;
    }
    return { key: weak.key, label: weak.label, quote: last(weak.quotes), asked: latest?.finding.weak_point_answer.answer === WEAK_POINT_ANSWERS.gap };
  }
  return null;
}

function describeWeakness(g, sessionById, talks) {
  const startedOf = q => (sessionById.has(q.session) ? sessionById.get(q.session).started : '');
  const quotes = g.quotes.slice().sort((x, y) => (startedOf(x) < startedOf(y) ? -1 : startedOf(x) > startedOf(y) ? 1 : x.line - y.line));
  const dated = quotes.map(startedOf).filter(Boolean);
  return {
    language: g.language,
    key: g.key,
    label: g.label,
    nature: natureOf(g.language, g.key),
    count: quotes.length,
    quotes,
    first_seen: dated.length ? dated[0] : null,
    last_seen: dated.length ? dated[dated.length - 1] : null,
    trend: trendOf(quotes, talks, isHabit(g.language, g.key)),
  };
}

// ---- tips -----------------------------------------------------------------------------------
// Sentences that were fine as said but have a more standard form (grade `natural`, decided in
// analysis.mjs). They are listed apart from the weak points: never grouped, never counted in a
// trend. One finding counts per session, as for weak points; a line is listed once.
function tipsOf(groups) {
  const out = [];
  for (const [language, talks] of groups) {
    const startedOf = new Map(talks.map(a => [a.session.id, a.session.started]));
    const when = tip => startedOf.get(tip.session) || '';
    const seen = new Set();
    const tips = [];
    for (const { finding } of talks) {
      for (const tip of finding.tips || []) {
        const place = tip.session + '#' + tip.line;
        if (seen.has(place)) continue;
        seen.add(place);
        tips.push({ language, session: tip.session, line: tip.line, text: tip.text, better: tip.better });
      }
    }
    out.push(...tips.sort((x, y) => (when(x) < when(y) ? -1 : when(x) > when(y) ? 1 : x.line - y.line)));
  }
  return out;
}

// ---- plan -----------------------------------------------------------------------------------
// A student with a course has a plan from the start: this one, until they agree another. It is no record and has no id to agree.
// Its items carry no `label` (a label is words in the student's language, and the core has none): a page names them by `kind`.
export const DEFAULT_PLAN_MINUTES = 10;
export const DEFAULT_PLAN_DAYS = 5;
export function defaultPlan() {
  return { default: true, minutes_per_day: DEFAULT_PLAN_MINUTES, days_per_week: DEFAULT_PLAN_DAYS, focus: [],
    week: Array.from({ length: DEFAULT_PLAN_DAYS }, (_, n) => ({ day: n + 1, items: [lessonPlanItem(DEFAULT_PLAN_MINUTES)] })) };
}
// The plan in force is the one the latest `agreed` record names. A proposal is a plan made after
// that agreement and not agreed itself (with no agreement yet: the latest plan).
function planOf(log) {
  const plans = new Map(log.filter(r => r.kind === 'plan').map(p => [p.id, p]));
  const agreements = log.filter(r => r.kind === 'agreed' && plans.has(r.plan));
  const inForce = last(agreements);
  const agreedIds = new Set(agreements.map(r => r.plan));
  const since = inForce ? inForce.at : '';
  const open = Array.from(plans.values()).filter(p => !agreedIds.has(p.id) && p.at > since);
  return { plan: inForce ? plans.get(inForce.plan) : null, proposal: last(open) };
}

// ---- words ----------------------------------------------------------------------------------
// Leitner boxes. The same word entered twice (say from both devices) is one word: the earliest
// record stands and reviews of either id count for it.
function wordsOf(log, now, offset) {
  const stand = new Map(); // word id -> the id that stands for it
  const byText = new Map();
  const words = new Map();
  for (const w of log) {
    if (w.kind !== 'word') continue;
    const same = w.language + '/' + w.text.trim().toLowerCase();
    if (!byText.has(same)) {
      byText.set(same, w.id);
      words.set(w.id, { word: w, box: 1, last: w.at });
    }
    stand.set(w.id, byText.get(same));
  }
  for (const r of log) {
    if (r.kind !== 'review' || !stand.has(r.word)) continue;
    const state = words.get(stand.get(r.word));
    state.done = state.done || r.done === true; // known for good: never due again, whatever other reviews say
    state.box = state.done ? LEITNER_DAYS.length : r.ok ? Math.min(LEITNER_DAYS.length, state.box + 1) : 1;
    state.last = r.at;
  }
  const nowDay = dayNumber(now, offset);
  return Array.from(words.values()).map(({ word, box, done, last: lastAt }) => ({
    id: word.id,
    language: word.language,
    text: word.text,
    meaning: word.meaning,
    from_session: word.from_session,
    box,
    last: lastAt,
    due: !done && nowDay - dayNumber(lastAt, offset) >= LEITNER_DAYS[box - 1],
  }));
}

const sessionsOf = log => log.filter(r => r.kind === 'session');

// ---- lessons --------------------------------------------------------------------------------
// A lesson is a talk with minutes in it (the same notion `days_practised` counts). Its aim is what the talk itself
// carries; its result is the counting finding's (the latest proven one of that talk), or null.
const aimResultsOf = analysed => new Map(analysed.filter(a => a.finding.aim_result).map(a => [a.session.id, a.finding.aim_result]));
const dateOfSession = (session, offset) => dateOfDay(dayNumber(session.started, offset));

function lessonOf(session, results, offset) {
  const result = results.get(session.id);
  return {
    session: session.id,
    date: dateOfSession(session, offset),
    minutes: session.minutes,
    aim: session.aim || null,
    aim_result: result ? { result: result.result, line: 'line' in result ? result.line : null } : null,
  };
}

// A free talk in which no lesson was taken is practice (its minutes count) but no lesson.
export const FREE_TALK = 'free_talk';
const lessonsAmong = sessions => sessions.filter(s => s.minutes > 0 && (s.scene !== FREE_TALK || s.aim)).sort(bySessionOrder);

// The last lesson and the whole calendar days since it, or null when there is none.
function lastLessonOf(log, analysed, now, offset) {
  const session = last(lessonsAmong(sessionsOf(log)));
  if (!session) return null;
  const since = Math.max(0, dayNumber(now, offset) - dayNumber(session.started, offset));
  return { ...lessonOf(session, aimResultsOf(analysed), offset), days_since: since };
}

// The student's latest mood note: from the latest talk whose counting finding has one.
function moodOf(analysed, offset) {
  const noted = analysed.filter(a => a.finding.mood_note);
  if (!noted.length) return null;
  const { session, finding } = last(noted);
  return { session: session.id, date: dateOfSession(session, offset), note: finding.mood_note };
}

// ---- homework -------------------------------------------------------------------------------
// The states of a homework item. Open is "given and not yet marked": it is NOT "not done" (the teacher asks first).
export const HOMEWORK_STATES = Object.freeze({ open: 'open', done: HOMEWORK_MARKS.done, not_done: HOMEWORK_MARKS.not_done });

// What a talk gave, as items with an IDENTITY, which is what `replaces` and a mark's `of` name. The identity is
// built from the talk's id and where the item sits, never from what a later reading decides, so it is the same on
// every device, in whatever order the records arrived, and after the talk is analysed again:
//  - the finding's settled list stands over the talk's own when it has one: an item is `<talk id>#L<line>`, `line`
//    being the teacher's line that gave it (a talk's lines never change, and the finding allows one item per line, so
//    a re-analysis that rewords or reorders the list keeps the identity of an item the same line still gives);
//  - without a settled list, the talk's own list: `<talk id>#<n>`, n the item's place in it (1, 2, 3; a session record
//    is never edited, so the place does not move).
// An item whose reference names no item (a settled list that dropped the line, a talk that was taken back) is left out
// of every result: a mark of it marks nothing, a replacement of it replaces nothing.
function givenBy(session, finding) {
  if (finding && Array.isArray(finding.homework_given)) {
    return finding.homework_given.map(h => ({ id: session.id + '#L' + h.line, line: h.line, task: h.task, replaces: h.replaces || null }));
  }
  return (session.homework || []).map((h, n) => ({ id: session.id + '#' + (n + 1), line: null, task: h.task, replaces: h.replaces || null }));
}

// THE ONE PLACE that decides a homework item's state, from all talks:
//  - given: every talk's items (givenBy), in the order of the talks, then of the list. A talk taken back is not in the
//    log, so its items are not here;
//  - replaced: an item that a LATER item (of a later talk, or further down the same talk's list: she changes her mind)
//    names in `replaces` is no longer wanted and is left out;
//  - marked: only the finding that counts for its talk (`analysed`: the latest proven one) marks, and only an item of an
//    EARLIER talk (a talk cannot show its own homework done); the latest talk's mark stands, and within one finding the
//    later mark of an item stands.
// Facts only: { id, session, given_on, line (the teacher's, or null), task, state, mark: { session, line } | null }.
function homeworkOf(log, analysed, offset) {
  const findings = new Map(analysed.map(a => [a.session.id, a.finding]));
  const sessions = sessionsOf(log).slice().sort(bySessionOrder);
  const place = new Map(sessions.map((s, n) => [s.id, n]));
  const items = sessions.flatMap(s => givenBy(s, findings.get(s.id)).map(item => ({ ...item, session: s.id, given_on: dateOfSession(s, offset) })));
  const order = new Map(items.map((i, n) => [i.id, n]));
  const replaced = new Set(items.filter((i, n) => i.replaces && order.get(i.replaces) < n).map(i => i.replaces));
  const byId = new Map(items.map(i => [i.id, i]));
  const givenBefore = (itemId, talkId) => byId.has(itemId) && place.get(byId.get(itemId).session) < place.get(talkId);
  const marks = new Map();
  for (const { session, finding } of analysed) {
    for (const m of finding.homework_marks || []) {
      if (givenBefore(m.of, session.id)) marks.set(m.of, { state: m.state, session: session.id, line: m.line });
    }
  }
  return items.filter(i => !replaced.has(i.id)).map(i => {
    const marked = marks.get(i.id);
    return {
      id: i.id, session: i.session, given_on: i.given_on, line: i.line, task: i.task,
      state: marked ? marked.state : HOMEWORK_STATES.open,
      mark: marked ? { session: marked.session, line: marked.line } : null,
    };
  });
}

// The items still waiting to be checked, in their order. "Open" is decided by homeworkOf above; this only asks it.
const stillOpen = items => items.filter(i => i.state === HOMEWORK_STATES.open);

// ---- the views ------------------------------------------------------------------------------
export function view(records, now, opts) {
  const offset = offsetOf(opts);
  const log = merge([], records);
  const { analysed, unproven } = analysedSessions(log);
  const groups = byLanguage(analysed);
  const { plan: agreed, proposal } = planOf(log);
  const plan = agreed || (opts.position ? defaultPlan() : null); // it stands while a change is only proposed, as an agreed one does
  const words = wordsOf(log, now, offset);
  return {
    facts: factsOf(log),
    level: levelsOf(log, groups),
    weaknesses: weaknessesOf(groups),
    tips: tipsOf(groups),
    analysed: analysed.map(a => a.session.id),
    unproven,
    last_finding: lastFindingOf(analysed),
    open_objection: openObjectionOf(log, analysed),
    plan,
    proposal,
    words,
    word_counts: { all: words.length, due: words.filter(w => w.due).length, learned: words.filter(w => w.box >= LEARNED_FROM_BOX).length },
    last_lesson: lastLessonOf(log, analysed, now, offset),
    homework: homeworkOf(log, analysed, offset),
    mood_note: moodOf(analysed, offset),
  };
}

const plannedMinutes = days => sum(days.map(d => sum(d.items.map(i => i.minutes))));

// Today's items from the plan in force, whether it is a rest day, minutes done today, words due. Facts only.
export function today(records, now, opts) {
  const offset = offsetOf(opts);
  const v = view(records, now, opts);
  const day = dayNumber(now, offset);
  const planned = v.plan ? v.plan.week.find(d => d.day === isoWeekday(day)) : null;
  const done = sessionsOf(merge([], records)).filter(s => dayNumber(s.started, offset) === day);
  const items = planned ? planned.items : [];
  return {
    items,
    // A plan is in force and gives this day nothing: a fact the page shows as a rest day. No plan is no fact.
    rest_day: Boolean(v.plan) && items.length === 0,
    minutes_done: sum(done.map(s => s.minutes)),
    words_due: v.words.filter(w => w.due),
  };
}

// WHERE THE WEEK'S PLANNED DAYS STAND, the one place that says whether a planned day is missed: a planned day that has
// already PASSED (before today) without a minute practised on it is `days_missed`; a planned day still to come, today's
// included until a minute is practised on it, is `days_ahead`. Nothing is reproached for a day that has not ended, nor for a day on
// or before the one the plan was agreed (`agreedWeekday`: that day's number in this week, less than 1 when it was agreed in an
// earlier week). `kept` is the weekdays (1 Monday ... 7 Sunday) with a minute practised on them this week. Null both with no plan.
// The calendar day the plan in force was agreed on (the latest agreement naming it), or minus infinity with no plan.
const agreedDayOf = (log, plan, offset, position) => {
  if (plan?.default) {
    const { analysed } = analysedSessions(log);
    const first = analysed.find(a => a.session.language === position?.language);
    return first ? dayNumber(first.finding.at, offset) : -Infinity;
  }
  const agreements = plan ? log.filter(r => r.kind === 'agreed' && r.plan === plan.id) : [];
  return agreements.length ? dayNumber(last(agreements).at, offset) : -Infinity;
};
function plannedDaysByTime(days, weekday, kept, agreedWeekday) {
  if (!days) return { days_missed: null, days_ahead: null };
  const planned = days.filter(d => d.items.length > 0).map(d => d.day);
  return {
    days_missed: planned.filter(d => d > agreedWeekday && d < weekday && !kept.has(d)).length,
    days_ahead: planned.filter(d => d >= weekday && !kept.has(d)).length,
  };
}

// The facts for the weekly talk: this week (Monday to today) against the plan in force.
export function week(records, now, opts) {
  const offset = offsetOf(opts);
  const v = view(records, now, opts);
  const day = dayNumber(now, offset);
  const start = day - (isoWeekday(day) - 1);
  const log = merge([], records);
  const done = sessionsOf(log).filter(s => {
    const n = dayNumber(s.started, offset);
    return n >= start && n <= day;
  });
  const days = v.plan ? v.plan.week : null;
  const kept = new Set(done.filter(s => s.minutes > 0).map(s => isoWeekday(dayNumber(s.started, offset))));
  const named = w => ({ language: w.language, key: w.key, label: w.label });
  const results = aimResultsOf(analysedSessions(log).analysed);
  return {
    week_start: dateOfDay(start),
    minutes_done: sum(done.map(s => s.minutes)),
    minutes_planned: days ? plannedMinutes(days) : null,
    days_practised: new Set(done.filter(s => s.minutes > 0).map(s => dayNumber(s.started, offset))).size,
    days_planned: days ? days.filter(d => d.items.length > 0).length : null,
    ...plannedDaysByTime(days, isoWeekday(day), kept, agreedDayOf(log, v.plan, offset, opts.position) - start + 1),
    lessons: lessonsAmong(done).map(s => lessonOf(s, results, offset)),
    weaknesses_fell: v.weaknesses.filter(w => w.trend.direction === 'down').map(named),
    weaknesses_still_appear: v.weaknesses.filter(w => w.trend.last !== null && w.trend.last > 0).map(named),
  };
}

// ---- reminders --------------------------------------------------------------------------------
// THE ONE PLACE that says when a student is reminded of a lesson: on the planned days after the last day they practised, at the
// time of day they usually do, and on at most REMIND_DAYS of them. After that nobody is called until they practise again, so a
// student who left is not chased. A phone hands these to its system ahead of time and writes the words; none here. No plan, or no
// lesson yet: none. `at` is in the future; `words` and `homework` are what will wait for them at that moment.
export const REMIND_DAYS = 3;
export const REMIND_MINUTE = 19 * 60 + 30; // with fewer than two lessons there is no usual time yet
const REMIND_FROM = 8 * 60;
const REMIND_UNTIL = 21 * 60 + 30;
const USUAL_LESSONS = 5; // the latest so many say the usual time
const minuteOfDay = (iso, offset) => Math.floor((((Date.parse(iso) + offset * 60000) % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY / 60000);
function usualMinute(sessions, offset) {
  const minutes = sessions.slice(-USUAL_LESSONS).map(s => minuteOfDay(s.started, offset)).sort((a, b) => a - b);
  if (minutes.length < 2) return REMIND_MINUTE;
  const middle = minutes[Math.floor((minutes.length - 1) / 2)];
  return Math.min(REMIND_UNTIL, Math.max(REMIND_FROM, middle - (middle % 5)));
}
export function reminders(records, now, opts) {
  const offset = offsetOf(opts);
  const log = merge([], records);
  const { plan } = view(log, now, opts);
  const sessions = lessonsAmong(sessionsOf(log));
  if (!plan || !sessions.length) return [];
  const minute = usualMinute(sessions, offset);
  const homework = stillOpen(homeworkOf(log, analysedSessions(log).analysed, offset)).length;
  const first = dayNumber(last(sessions).started, offset) + 1;
  const days = Array.from({ length: 7 * REMIND_DAYS }, (_, n) => first + n)
    .map(day => ({ day, planned: plan.week.find(d => d.day === isoWeekday(day) && d.items.length) }))
    .filter(d => d.planned).slice(0, REMIND_DAYS);
  return days.map(({ day, planned }) => ({ day, planned, at: new Date(day * MS_PER_DAY + (minute - offset) * 60000).toISOString() }))
    .filter(d => d.at > now)
    .map(({ day, planned, at }) => {
      return { at, date: dateOfDay(day), minutes: plannedMinutes([planned]), homework, words: wordsOf(log, at, offset).filter(w => w.due).length };
    });
}

// ---- the lesson's set-up and what is on record ---------------------------------------------------
// THE TRACKS OF A COURSE: a ladder file (references/ladder/<language>-<track>.json) is one track, and a track is what the student
// chooses. Decided here and nowhere else: which track a talk is on (its aim says, `aim.track`; an aim without one is the general
// track, as every talk was before tracks) and which track a student has chosen (the fact `course_track_<language>`, written by
// apply.mjs's Track verb; none, or a track nobody ships, is the general one). Unit ids are local to a ladder (b2-01 is in every track).
// The current card can also be looked up by the open talk's settled id, even if sync advances the course.
export const DEFAULT_TRACK = 'general';
export const trackOfAim = aim => (aim && aim.track) || DEFAULT_TRACK;
export const trackChoiceKey = language => 'course_track_' + language;
export const isTrackChoice = key => typeof key === 'string' && key.startsWith('course_track_'); // a fact that is the page's own setting, not something she knows of the person
export const chosenTrack = (log, language) => factsOf(log)[trackChoiceKey(language)] || DEFAULT_TRACK;
export function courseUnit(ladder, id) {
  const band = ladder?.bands.find(b => b.units.some(u => u.id === id));
  if (!band) return null;
  const index = band.units.findIndex(u => u.id === id);
  return { band: band.band, number: index + 1, total: band.units.length, unit: band.units[index] };
}

// THE COURSE: enter one scale step above the judged low level. If the ladder lacks that band,
// practise instead; a ladder whose lesson says `enter: "nearest"` (a mock test: anyone may sit it) enters at its band nearest
// to that step instead. Ignore units below entry; from entry, follow the declared order across bands, skipping the units that
// are DONE. A unit is done when the latest proven finding of its lesson says the point was met, or partly, on a student line
// (what was missing is asked again at the next lesson's start: `last_result`), and, whatever came of it, once it was taught in
// UNIT_LESSONS judged lessons: nobody is held at one unit for a third time.
export const UNIT_LESSONS = 2;
// The index of the band a student enters at: the band of the entry step, or, for a ladder that enters at its nearest band, the first
// band at or above the step (else its last), so a student below the ladder starts at its first band and one above it at its last.
function entryBand(ladder, scale, entry) {
  const exact = ladder.bands.findIndex(b => b.band === entry);
  if (exact >= 0 || ladder.lesson?.enter !== 'nearest') return exact;
  const above = ladder.bands.findIndex(b => scale.indexOf(b.band) >= scale.indexOf(entry));
  return above >= 0 ? above : ladder.bands.length - 1;
}
export function course(records, ladder) {
  if (!ladder) return null;
  const log = merge([], records);
  const { analysed } = analysedSessions(log);
  const { language } = ladder;
  const level = levelOf(language, analysed.filter(a => a.session.language === language), log);
  if (!level) return null;
  const scale = scales[language];
  const entry = scale[scale.indexOf(level.low) + 1] ?? (ladder.lesson?.enter === 'nearest' ? last(scale) : undefined);
  if (!entry) return null;
  const start = entryBand(ladder, scale, entry);
  if (start < 0) return null;
  const units = ladder.bands.slice(start).flatMap(b => b.units);
  const ids = units.map(u => u.id);
  const taught = sessionsOf(log).filter(s => s.language === language && trackOfAim(s.aim) === ladder.track && ids.includes(s.aim?.unit)).sort(bySessionOrder);
  const findings = new Map(analysed.map(a => [a.session.id, a.finding]));
  const shown = result => [AIM_RESULTS.met, AIM_RESULTS.partly].includes(result?.result) && Number.isInteger(result.line);
  const done = new Set();
  const lessons = new Map(); // unit id -> how many judged lessons taught it
  const taughtIn = (id, result) => {
    lessons.set(id, (lessons.get(id) || 0) + 1);
    if (shown(result) || lessons.get(id) >= UNIT_LESSONS) done.add(id);
  };
  for (const s of taught) {
    const finding = findings.get(s.id);
    if (!finding) continue; // not judged yet: it neither counts nor passes
    taughtIn(s.aim.unit, finding.aim_result);
    if (ids.includes(s.aim.then) && finding.went_on) taughtIn(s.aim.then, finding.went_on);
  }
  const remaining = units.filter(u => !done.has(u.id));
  const spot = remaining[0] ? courseUnit(ladder, remaining[0].id) : null;
  const then = remaining[1] ? courseUnit(ladder, remaining[1].id) : null;
  const latest = last(taught);
  const judged = latest ? findings.get(latest.id) : null;
  const wentOn = Boolean(latest?.aim.then && judged?.went_on);
  const lastUnit = wentOn ? latest.aim.then : latest?.aim.unit;
  return {
    language, track: ladder.track,
    band: spot?.band ?? last(ladder.bands).band,
    next: spot,
    then,
    done: ids.filter(id => done.has(id)),
    last: lastUnit ?? null,
    last_result: (wentOn ? judged.went_on : judged?.aim_result)?.result ?? null,
  };
}

// THE OFFER: what a lesson would be if the student settled nothing, as FACTS (no model runs before Begin, no sentence is
// built here). Where each suggested weak point comes from is a closed set the page shows its label for.
export const FOCUS_SOURCES = Object.freeze({ last_aim: 'last_aim', plan: 'plan', weak_point: 'weak_point' });
// A lesson with no plan to take its length from.
export const DEFAULT_LESSON_MINUTES = 10;
// How many of the offered weak points a lesson practises when the student chose none: ONE. Measured on the voice
// model (2026-12-01): with two structures in one aim she named the wrong rule in her corrections; with one she did not.
// The offer still ranks up to MAX_AIM_FOCUS for the student to choose from.
export const DEFAULT_AIM_FOCUS = 1;

// The weak points to practise, at most MAX_AIM_FOCUS, in this order: those the last lesson's aim named and did not
// reach (the aim was not reached, or only partly), then the plan's focus, then the weak points with most quotes; a key
// the last lesson's aim reached comes after the others. Each is `{ key, label, from }`. A weak point under the free key
// `other` is offered by its LABEL (it names no one thing by its key): its entry has key `other` and its own label, and an aim
// that practises it carries that label (records.mjs `aim.other`). The plan's focus never names one (a plan holds keys).
function focusOffer(v, language, lastLesson) {
  const weak = new Map();
  for (const w of v.weaknesses) {
    if (isPractisable(w) && (language === null || w.language === language) && !weak.has(focusId(w.key, w.label))) weak.set(focusId(w.key, w.label), { key: w.key, label: w.label });
  }
  const aim = lastLesson && lastLesson.aim ? lastLesson.aim : null;
  const result = lastLesson && lastLesson.aim_result ? lastLesson.aim_result.result : null;
  const aimIds = aim ? aim.focus.map(key => focusId(key, aim.other)) : [];
  const unmet = result === AIM_RESULTS.not_reached || result === AIM_RESULTS.partly ? aimIds : [];
  const reached = result === AIM_RESULTS.met ? aimIds : [];
  const ranked = unmet.map(id => [id, FOCUS_SOURCES.last_aim])
    .concat((v.plan ? v.plan.focus : []).filter(key => !isOtherKey(key)).map(key => [focusId(key), FOCUS_SOURCES.plan]))
    .concat(Array.from(weak.keys()).map(id => [id, FOCUS_SOURCES.weak_point]));
  const seen = new Set();
  const offered = [];
  for (const [id, from] of ranked) {
    if (!weak.has(id) || seen.has(id)) continue;
    seen.add(id);
    offered.push({ id, key: weak.get(id).key, label: weak.get(id).label, from });
  }
  const fresh = offered.filter(f => !reached.includes(f.id));
  return fresh.concat(offered.filter(f => reached.includes(f.id))).slice(0, MAX_AIM_FOCUS).map(({ key, label, from }) => ({ key, label, from }));
}
// THE ONE QUESTION "may a lesson's aim practise this weak point?": one under a declared key always; one under the free key only when its
// label fits an aim (records.mjs `aim.other`, at most MAX_SHORT_TEXT). The offer asks it, and so does Begin (apply.mjs settleAim),
// so whatever the offer gives, Begin can take and End can record.
export const isPractisable = w => !isOtherKey(w.key) || w.label.trim().length <= MAX_SHORT_TEXT;
// What stands for a weak point in a ranking: its key, or, for the free key, the label too.
const focusId = (key, label = '') => (isOtherKey(key) ? key + '\u0000' + label : key);

// The lesson's length: the plan's day for today (or, a rest day, the plan's minutes a day), else the default; never over
// `maxMinutes`, the live grant's limit, when the caller knows one.
function minutesOffer(records, now, opts, v, maxMinutes) {
  const day = today(records, now, opts).items.reduce((n, i) => n + i.minutes, 0);
  const wanted = v.plan ? (day > 0 ? day : v.plan.minutes_per_day) : DEFAULT_LESSON_MINUTES;
  return Number.isInteger(maxMinutes) && maxMinutes >= 1 ? Math.min(wanted, maxMinutes) : wanted;
}

// `language`: the language of the lesson, or null (the weak points of every language are then considered).
// Facts: { language, focus: [{ key, label, from }], minutes, homework: [{ id, given_on, task }] } (open items).
// A position with a next card offers its `unit` id instead of weak-point focus.
export function offer(records, now, opts, { language = null, maxMinutes = null, position = null } = {}) {
  const v = view(records, now, opts);
  const { homework } = v;
  return {
    language,
    focus: position?.next ? [] : focusOffer(v, language, v.last_lesson),
    ...(position?.next ? { unit: position.next.unit.id } : {}),
    minutes: minutesOffer(records, now, opts, v, maxMinutes),
    homework: stillOpen(homework).slice(-MAX_HOMEWORK_ITEMS).map(i => ({ id: i.id, given_on: i.given_on, task: i.task })),
  };
}

// THE RECORD the teacher may hold the student to, as facts only: the last lesson (its date, days since, aim and result),
// this week against the plan (with the planned days that have passed unpractised: the only count she may reproach a missed
// day from), the latest homework items with their state, what the last review found went well (its strengths), the latest mood note. A part with nothing to
// say is not there; no part at all is null. The one picture the text model's Look and the voice's brief both read.
const WENT_WELL_ON_RECORD = 3; // what the last review found good: the only praise she may give from the past
const HOMEWORK_ON_RECORD = 6; // the newest items: an old one nobody marked is not chased for ever
export function onRecord(records, now, opts) {
  const v = view(records, now, opts);
  const w = week(records, now, opts);
  const { homework } = v;
  const wentWell = (v.last_finding ? v.last_finding.strengths : []).slice(0, WENT_WELL_ON_RECORD).map(x => x.trim().slice(0, MAX_SHORT_TEXT));
  const weekFacts = w.days_planned !== null || w.days_practised > 0
    ? { week_start: w.week_start, days_practised: w.days_practised, days_planned: w.days_planned, days_missed: w.days_missed, days_ahead: w.days_ahead, minutes_done: w.minutes_done, minutes_planned: w.minutes_planned }
    : null;
  const out = {
    ...(v.last_lesson ? { last_lesson: v.last_lesson } : {}),
    ...(weekFacts ? { week: weekFacts } : {}),
    ...(homework.length ? { homework: homework.slice(-HOMEWORK_ON_RECORD).map(i => ({ id: i.id, given_on: i.given_on, task: i.task, state: i.state })) } : {}),
    ...(wentWell.length ? { went_well: wentWell } : {}),
    ...(v.mood_note ? { mood_note: v.mood_note } : {}),
  };
  return Object.keys(out).length ? out : null;
}

// WHAT THE AFTER-CLASS REVIEW OF ONE TALK MAY SETTLE, as facts: the talk's aim (or null) and the homework items it may mark, with
// their identities: the open items of EARLIER talks (a talk cannot show its own homework done), the newest HOMEWORK_ON_RECORD of them.
// This talk's own earlier finding is left out of the picture, so a review done again may mark again what the first one marked. The
// request shows the model these items, and the gate (analysis.mjs acceptAnalysis) takes a mark of no other: one function, both ends.
export function settlementFor(records, session, now, opts) {
  const log = merge([], records);
  const sessions = new Map(sessionsOf(log).map(s => [s.id, s]));
  const rest = log.filter(r => !(r.kind === 'finding' && r.session === session.id));
  const earlier = item => sessions.has(item.session) && bySessionOrder(sessions.get(item.session), session) < 0;
  const { homework } = view(rest, now, opts);
  const open = stillOpen(homework).filter(earlier).slice(-HOMEWORK_ON_RECORD);
  const prior = rest.filter(r => r.kind !== 'session' && r.kind !== 'finding' || (r.kind === 'session' ? bySessionOrder(r, session) < 0 : sessions.has(r.session) && bySessionOrder(sessions.get(r.session), session) < 0));
  const weak_point = session.aim?.unit ? reviewWeakPoint(prior, session.language) : null;
  return { aim: session.aim || null, open_homework: open.map(i => ({ id: i.id, given_on: i.given_on, task: i.task })), weak_point };
}
