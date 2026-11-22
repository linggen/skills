// view.mjs — everything the student is shown, as pure functions of (records, now).
//
// Views return FACTS: numbers, keys, labels, quotes, ids. No sentence for the student is built
// here; the teacher writes the words. There is no streak and no "days missed" anywhere.
//
// Runs unchanged in node and JavaScriptCore: no `node:` import, no clock (`now` is a parameter).
// Days are calendar days in the student's zone: the caller MUST pass `{ utcOffsetMinutes }` (the
// student's offset from UTC, in minutes, east positive: UTC+8 is 480, UTC-4 is -240; 0 means UTC
// itself). There is no default: a silent UTC would put an evening talk on the wrong day. The core
// never reads the zone itself.
import { merge } from './records.mjs';
import { scales } from './scales.mjs';
import { proofOf, PROOF } from './analysis.mjs';
import { isOtherKey, natureOf, isHabit } from './weaknesses.mjs';

const MS_PER_DAY = 86400000;
// A word in box n is due again after this many days (box 1..5).
const LEITNER_DAYS = [1, 2, 4, 8, 16];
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
const dayNumber = (iso, offset) => Math.floor((Date.parse(iso) + offset * 60000) / MS_PER_DAY);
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
    state.box = r.ok ? Math.min(LEITNER_DAYS.length, state.box + 1) : 1;
    state.last = r.at;
  }
  const nowDay = dayNumber(now, offset);
  return Array.from(words.values()).map(({ word, box, last: lastAt }) => ({
    id: word.id,
    language: word.language,
    text: word.text,
    meaning: word.meaning,
    from_session: word.from_session,
    box,
    last: lastAt,
    due: nowDay - dayNumber(lastAt, offset) >= LEITNER_DAYS[box - 1],
  }));
}

// ---- the views ------------------------------------------------------------------------------
export function view(records, now, opts) {
  const offset = offsetOf(opts);
  const log = merge([], records);
  const { analysed, unproven } = analysedSessions(log);
  const groups = byLanguage(analysed);
  const { plan, proposal } = planOf(log);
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
    words: wordsOf(log, now, offset),
  };
}

const sessionsOf = log => log.filter(r => r.kind === 'session');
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

// The facts for the weekly talk: this week (Monday to today) against the plan in force.
export function week(records, now, opts) {
  const offset = offsetOf(opts);
  const v = view(records, now, opts);
  const day = dayNumber(now, offset);
  const start = day - (isoWeekday(day) - 1);
  const done = sessionsOf(merge([], records)).filter(s => {
    const n = dayNumber(s.started, offset);
    return n >= start && n <= day;
  });
  const days = v.plan ? v.plan.week : null;
  const named = w => ({ language: w.language, key: w.key, label: w.label });
  return {
    week_start: dateOfDay(start),
    minutes_done: sum(done.map(s => s.minutes)),
    minutes_planned: days ? plannedMinutes(days) : null,
    days_practised: new Set(done.filter(s => s.minutes > 0).map(s => dayNumber(s.started, offset))).size,
    days_planned: days ? days.filter(d => d.items.length > 0).length : null,
    weaknesses_fell: v.weaknesses.filter(w => w.trend.direction === 'down').map(named),
    weaknesses_still_appear: v.weaknesses.filter(w => w.trend.last !== null && w.trend.last > 0).map(named),
  };
}
