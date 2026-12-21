// apply.mjs — the ONE place that decides what each of the eleven verbs does to the student's records.
//
// door.mjs (the shell) reads the files, hands this file the state and the facts of the moment, and
// writes back what this file returns. Nothing here reads a file, a clock or a random source: the
// caller gives `ctx.now`, `ctx.newId` and the chat rows. That is what lets the phone run this file
// too. Only this file imports `make` (the core's only constructor of a record); only store.mjs writes.
//
//   apply(verb, args, state, ctx) -> { reply, changes }
//     state   { records, openTalk, tries, guided, lines?, sync? }   what store.mjs read; `lines` (the log's lines, each
//             an array of records) and `sync` ({ log_id, taken } or null) only the two sync verbs read
//     ctx     { for: 'ling'|'page', now, device, utcOffsetMinutes, newId(prefix), meaningLanguage,
//               firstMeeting, scenes: [id], sessionId (the chat that makes this call, or null),
//               save ('' or the scratch save this call is bound to),
//               heardSrc (what this device's recogniser is called in the core's LINE_SOURCES; absent: `device`, the Mac's),
//               chats: { <chat id>: { skill, save (null when unreadable), rows|null } } }
//     reply   one JSON-able object: { ok: true, ...facts } or { ok: false, refused: [{path, why}], ... }.
//             `why` is a CODE, never a sentence; the teacher and the page write the words.
//     changes { records: [...new records], openTalk?: value|null, tries?: map, guided?: map, sync?: value }   a key is
//             present only when it changes.
//
// No verb of the MODEL takes a student's sentence as an argument. The lines of a typed talk come from the chat's own
// rows (transcript.mjs), read by the shell. The lines of a live talk come from `Heard`, the PAGE's verb (never a
// model's tool): code handing over, one finished line at a time, what a recogniser produced. `End` ignores anything
// else it is given, and `linesOfTalk` is the one answer to "what are the lines of this talk".
import { FREE_TALK, DEFAULT_TRACK, trackOfAim, trackChoiceKey, isTrackChoice, chosenTrack, make, merge, problem, heldReason, canonical, view, today, week, reminders, dayNumber, wordRound, course, courseUnit, reviewWeakPoint, offer, onRecord, settlementFor, isPractisable, SETTLEMENT_PARTS, MAX_AIM_FOCUS, DEFAULT_AIM_FOCUS, MAX_SHORT_TEXT, isOtherKey, analysisRequestParts, acceptAnalysis, acceptSay, parseReply, scales, natureOf, LINE_SOURCES, isUsage } from '../core/index.mjs';
import { isHereNow, keptRows, placeOf, rowsOfTalk, summariesIn } from './transcript.mjs';
import { fitReply, textBytes, utf8Length, REPLY_BUDGET_BYTES } from './budget.mjs';

// ---- the numbers this file decides ------------------------------------------------------------
export const TRIES = 2; // how often one analysis may be answered (the "once for bad JSON" and partial-drop rules)
export const MIN_STUDENT_LINES = 3; // a whole talk with fewer student lines is not recorded
export const MIN_PARTIAL_STUDENT_LINES = 1; // a partial talk (what could still be read) is kept from one student line
export const IDLE_MINUTES = 30; // a talk this long quiet is abandoned (closeTalk is the one place)
export const GAP_CAP_MINUTES = 3; // one silence counts at most this much towards a talk's minutes
const MAX_FACT_CHARS = 200; // a fact is the teacher's note, not a transcript
const LOOK_QUOTES = 2; // Look shows each weak point's latest quotes only; View shows all
const LOOK_TIPS = 3; // Look shows the latest tips only; View shows all
const PROGRESS_WEAK_POINTS = 5; // Progress names this many weak points (the view's order: most quotes first), each with its latest quote
const GUIDED_CHATS = 20; // how many chats' last-sent stage guide is remembered
const MAX_SAY_CHARS = 2000; // the paragraph the student reads is a few sentences; this also bounds what View carries
const MAX_HEARD_CHARS = 2000; // one finished line of a live talk; a turn is a few sentences

// The lists of a reply that grow with the log, and how many of each Look and View carry (budget.mjs cuts
// them to this, and further when the reply is over the engine's cap; `omitted` says what was left out). A list in
// time order keeps its newest; the weak points are most-quotes-first and the owed talks newest-first, so those keep
// their first.
const LOOK_CAPS = Object.freeze([
  { name: 'weaknesses', path: ['weaknesses'], cap: 40, newest: false },
  { name: 'tips', path: ['tips'], cap: 20, newest: true },
  { name: 'words_due', path: ['today', 'words_due'], cap: 50, newest: false },
  { name: 'unanalysed', path: ['unanalysed'], cap: 20, newest: false },
]);
const VIEW_CAPS = Object.freeze([
  { name: 'weaknesses', path: ['weaknesses'], cap: 60, newest: false },
  { name: 'quotes', path: ['weaknesses', '*', 'quotes'], cap: 40, newest: true },
  { name: 'tips', path: ['tips'], cap: 100, newest: true },
  { name: 'words', path: ['words'], cap: 300, newest: true },
  { name: 'round_cards', path: ['round', 'cards'], cap: 10, newest: false },
  { name: 'words_due', path: ['today', 'words_due'], cap: 100, newest: false },
  { name: 'unanalysed', path: ['unanalysed'], cap: 50, newest: false },
  { name: 'finding_quotes', path: ['last_finding', 'weaknesses', '*', 'quotes'], cap: 40, newest: true },
  { name: 'finding_words', path: ['last_finding', 'words'], cap: 100, newest: true },
  { name: 'finding_tips', path: ['last_finding', 'tips'], cap: 50, newest: true },
]);

// How a talk is held: a closed set, decided here. `typed`: its lines are the chat's rows (the default, and every open
// talk written before modes). `live`: a voice talk whose lines the page hands over with Heard; they are kept in the
// open talk itself (`heard`), so store.mjs writes them with it and they go when it goes.
export const TALK_MODES = Object.freeze(['typed', 'live']);
const isLive = openTalk => Boolean(openTalk) && openTalk.mode === 'live';
// A reply names the mode of a live talk only: a typed talk's replies are as they were before modes.
const liveMark = openTalk => (isLive(openTalk) ? { mode: 'live' } : {});
// A talk is a lesson, or a FREE TALK: about anything, with no aim. A free talk may turn into the day's lesson and back (`part`), and a
// lesson that is over into a free talk: it stays ONE talk, with one record and one review, whose aim is the lesson's when one was taken.
// `free` marks the open talk while it is free talk; a lesson carries no mark, as every talk before there was one.
export const PARTS = Object.freeze(['lesson', 'free_talk']);
const isFree = openTalk => Boolean(openTalk) && openTalk.free === true;
const freeMark = openTalk => (isFree(openTalk) ? { free: true } : {});
// Who said a heard line, as the page names it -> as the record does.
const HEARD_WHO = Object.freeze({ student: 'student', ling: 'teacher' });

// The closed set of stages (SKILL.md's references/stage-*.md are one file each).
export const STAGES = Object.freeze(['first_meeting', 'judging', 'planning', 'proposed', 'lesson']);

const CHAT_ID = /^[A-Za-z0-9_-]{1,64}$/;
const SAVE_NAME = /^[a-z0-9][a-z0-9_-]{0,31}$/;
export const isChatId = x => typeof x === 'string' && CHAT_ID.test(x);
export const isSaveName = x => typeof x === 'string' && SAVE_NAME.test(x);

// The core's own judge of a record, for store.mjs to hold every record to before it writes one. Why a record
// is not acceptable, or null.
export const recordProblem = problem;

const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const last = list => (list.length ? list[list.length - 1] : null);

// ---- replies ----------------------------------------------------------------------------------
const done = (reply, changes) => ({ reply, changes: { records: [], ...changes } });
const refused = (path, why, more) => done({ ok: false, refused: [{ path, why }], ...more });
const refusedMany = (list, more, changes) => done({ ok: false, refused: list, ...more }, changes);

// ---- stage ------------------------------------------------------------------------------------
// The closed set of stages, decided here and nowhere else. `log` is the merged log, `v` its `view`.
export function stageOf(log, v) {
  if (!log.some(r => r.kind === 'session')) return 'first_meeting'; // even while that talk is open
  if (!v.analysed.length) return 'judging'; // a finding the view does not show (unproven) is no finding here either
  if (v.proposal) return 'proposed';
  return v.plan ? 'lesson' : 'planning';
}

// The stages with no aim: a first meeting gets to know the student, and judging waits for the first review. A lesson in any
// other stage has an aim and a length from its start (settleAim), and the teacher's picture carries what is on record.
const NO_AIM_STAGES = Object.freeze(['first_meeting', 'judging']);
const hasAim = stage => !NO_AIM_STAGES.includes(stage);

// ---- a talk: its minutes, its idleness, its end -----------------------------------------------
const secondsOf = row => (Number.isFinite(row && row.timestamp) ? row.timestamp : null);
const nowMs = now => Date.parse(now);

// How long a talk took: the gaps between its consecutive lines, each at most GAP_CAP_MINUTES.
function minutesOf(kept) {
  let seconds = 0;
  for (let i = 1; i < kept.length; i++) {
    const gap = kept[i].at !== null && kept[i - 1].at !== null ? kept[i].at - kept[i - 1].at : 0;
    seconds += Math.min(Math.max(gap, 0), GAP_CAP_MINUTES * 60);
  }
  return Math.round(seconds / 60);
}

// What a device's recogniser is called in the core's LINE_SOURCES, from the name its host gives (lesson.mjs env.hearing):
// the Mac's own (`device`) unless the host names another recogniser the core knows. A name that is not a recogniser
// (typed, a vendor, a word nobody declared) is the Mac's.
export const heardSrcOf = name => (name === LINE_SOURCES.phone ? LINE_SOURCES.phone : LINE_SOURCES.device);

// THE LINES OF A TALK, for both modes: `{ lines: [{who, text, at, src?}], partial, gone, lastAt }` (`lastAt`: the unix
// second of the talk's last sign of life: any row of a typed talk that has a time, a line of a live one; null for none). Every reader of a talk's
// lines asks this: End (closeTalk, which writes the session record; Analyse and the say-quote check read that record)
// and what a View shows of the open talk (talkState). `rows`: the chat's rows (null when the chat is gone); a live talk
// does not read them. A typed line's source is the engine's `heard` mark (hold-to-talk: this device heard it), and
// `heardSrc` is what THIS device's recogniser is called in LINE_SOURCES (the Mac's `device`; a phone says `phone`).
export function linesOfTalk(openTalk, rows, heardSrc = LINE_SOURCES.device) {
  if (isLive(openTalk)) {
    const lines = Array.isArray(openTalk.heard) ? openTalk.heard : [];
    return { lines, partial: false, gone: false, lastAt: lines.length ? last(lines).at : null };
  }
  if (!rows) return { lines: [], partial: false, gone: true, lastAt: null };
  const found = rowsOfTalk(rows, openTalk);
  const lines = keptRows(found.rows).map(({ who, text, at, heard }) => ({ who, text, at, ...(heard ? { src: heardSrc } : {}) }));
  const lastRow = last(found.rows.filter(r => secondsOf(r) !== null));
  return { lines, partial: found.partial, gone: false, lastAt: lastRow ? secondsOf(lastRow) : null };
}

// What a View shows of the open talk. `rows`: its chat's rows, or null when the chat is gone.
// A typed talk whose chat is gone counts as idle, so the page ends it and clears it.
export function talkState(openTalk, rows, now) {
  const talk = linesOfTalk(openTalk, rows);
  if (talk.gone) return { student_lines: 0, idle_minutes: null, idle: true, gone: true };
  const lastMs = talk.lastAt !== null ? talk.lastAt * 1000 : Date.parse(openTalk.started);
  const idle = Math.max(0, Math.floor((nowMs(now) - lastMs) / 60000));
  return { student_lines: talk.lines.filter(l => l.who === 'student').length, idle_minutes: idle, idle: idle >= IDLE_MINUTES, gone: false };
}

// A line as the session record keeps it: a typed line carries no source (the core reads none as typed).
const recordLineOf = ({ who, text, src }) => (src && src !== LINE_SOURCES.typed ? { who, text, src } : { who, text });

// Close a talk: the fields of its `session` record, or the code that says why it is not recorded.
// `abandoned: true` is the page saying "this talk went quiet": only believed when it did.
// The lines are linesOfTalk's: the chat's own rows of a typed talk, or what Heard handed over of a live one; no
// caller of End can hand this function a line. A live talk the page left mid-lesson ends with the lines that arrived.
// `usage`: what the page says the voice service counted for a live talk (core records.mjs `isUsage` says its shape;
// the caller has checked it), kept in the record as it is; null for a talk that has none. Nothing here reads it.
export function closeTalk(openTalk, rows, now, abandoned, usage = null, heardSrc = LINE_SOURCES.device) {
  const talk = linesOfTalk(openTalk, rows, heardSrc);
  if (talk.gone) return { code: 'transcript_gone' };
  if (abandoned && !talkState(openTalk, rows, now).idle) return { code: 'talk_live' };
  // A typed talk is found by where it began, or, when earlier rows are gone, by the time it began: what
  // can still be read is kept, and the record says `partial` rather than the lesson being dropped.
  const kept = talk.lines;
  const students = kept.filter(l => l.who === 'student').length;
  // The minimum is for a whole talk: a talk that could only be read in part is kept with what was said.
  if (students < (talk.partial ? MIN_PARTIAL_STUDENT_LINES : MIN_STUDENT_LINES)) return { code: 'too_short' };
  const fields = {
    language: openTalk.language,
    scene: openTalk.scene,
    started: openTalk.started,
    minutes: minutesOf(kept),
    lines: kept.map(recordLineOf),
    ...(openTalk.aim ? { aim: openTalk.aim } : {}), // what the lesson set out to practise: the talk holds it from Begin
    ...(talk.partial ? { partial: true } : {}),
    ...(usage ? { usage } : {}),
  };
  return { fields, student_lines: students, partial: talk.partial };
}

// These codes end the talk for good (nothing can ever be recorded from it), so the open talk is cleared.
const CLEARS_THE_TALK = ['transcript_gone', 'too_short'];

// End a talk and record it: the one place a `session` record is made (End and a Begin that closes
// an idle talk both come here). Returns { records, openTalk, outcome } where `outcome` is the
// part of the reply that tells what happened.
function endTalk(w, openTalk, abandoned, usage = null) {
  const { log, ctx } = w;
  if (log.some(r => r.kind === 'session' && r.id === openTalk.id)) {
    return { records: [], clear: true, outcome: { ok: true, session: openTalk.id, already: true } };
  }
  const chat = ctx.chats[openTalk.chat_session];
  const closed = closeTalk(openTalk, chat ? chat.rows : null, ctx.now, abandoned, usage, ctx.heardSrc);
  if (closed.code) return { records: [], clear: CLEARS_THE_TALK.includes(closed.code), outcome: { ok: false, refused: [{ path: 'talk', why: closed.code }] } };
  const record = make('session', closed.fields, { device: ctx.device, now: ctx.now, id: openTalk.id });
  return { records: [record], clear: true, outcome: { ok: true, session: record.id, minutes: record.minutes, student_lines: closed.student_lines, ...(closed.partial ? { partial: true } : {}) } };
}

// Which chat sessions' rows this call needs (the shell reads them; this file never reads a file).
// Only a valid chat id is ever returned, so the shell can join it into a path.
export function chatsToRead(verb, args, state, sessionId) {
  // A live talk's lines are in the open talk, not in its chat.
  const open = state.openTalk && !isLive(state.openTalk) ? [state.openTalk.chat_session] : [];
  // Look also reads the chat that calls it: what that chat is, and what it has already been told.
  const ids = verb === 'begin' ? [args.talk_session].concat(open) : verb === 'end' ? open : verb === 'look' ? open.concat([sessionId]) : verb === 'view' ? open : [];
  return Array.from(new Set(ids.filter(isChatId)));
}

// ---- what the teacher and the page are told ---------------------------------------------------
const startedOrder = (x, y) => (x.started < y.started ? -1 : x.started > y.started ? 1 : x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
const sessionsOf = log => log.filter(r => r.kind === 'session');
const findingsOf = log => log.filter(r => r.kind === 'finding');

// Sessions with no finding the view shows, NEWEST first: what the after-class review still owes. [after-class] analyses the
// first id (SKILL.md), so the talk just ended is reviewed at once and an older owed one waits its turn — oldest first, a
// phone lesson never reviewed made the class just ended wait behind it, its review never shown (2026-12-16, seen on terra
// 2026-12-18). A finding with a false quote (the view lists it as `unproven`) is no finding, so its talk is owed again.
function unanalysedOf(log, v) {
  const analysed = new Set(v.analysed);
  return sessionsOf(log).filter(s => !analysed.has(s.id)).sort((x, y) => startedOrder(y, x)).map(s => s.id);
}

// The finding the page shows after class, with each word joined to the sentence it was heard in. The
// view chooses the finding (`last_finding`: the latest talk's, one per talk); this only adds the
// sentences, which are in the session, not in the word record.
export function usageDisplay(session) {
  const value = session && session.usage;
  if (!isUsage(value)) return null;
  return { replies: value.replies, input: value.prompt ?? null, output: value.response ?? null };
}

function lastFindingOf(log, v) {
  const finding = v.last_finding;
  if (!finding) return null;
  const session = sessionsOf(log).find(s => s.id === finding.session);
  const lineOf = n => (session && session.lines[n - 1] ? session.lines[n - 1].text : null);
  // The page needs the talk's language and each weak point's nature to show a habit as a habit; the core
  // decides both (natureOf), this only joins them to the finding.
  const language = session ? session.language : null;
  return {
    id: finding.id,
    session: finding.session,
    usage_display: usageDisplay(session),
    language,
    say: has(finding, 'say') ? finding.say : null,
    level: finding.level,
    strengths: finding.strengths,
    weaknesses: finding.weaknesses.map(x => ({ ...x, nature: natureOf(language, x.key) })),
    tips: has(finding, 'tips') ? finding.tips : [],
    ...(has(finding, 'criteria') ? { criteria: finding.criteria } : {}),
    words: finding.words.map(w => ({ ...w, sentence: lineOf(w.line) })),
  };
}

// The word list with each word's sentence (the line of the finding that named it), when known.
function wordsWithSentences(log, words) {
  return words.map(word => {
    // The newest review that named the word: a talk reviewed again may name others, and the word and its line stand all the same.
    const named = findingsOf(log).filter(f => f.session === word.from_session).map(f => f.words.find(w => w.text.trim().toLowerCase() === word.text.trim().toLowerCase())).filter(Boolean);
    const found = named.length ? named[named.length - 1] : null;
    const session = sessionsOf(log).find(s => s.id === word.from_session);
    const line = found && session ? session.lines[found.line - 1] : null;
    return { ...word, sentence: line ? line.text : null };
  });
}

function openTalkFacts(openTalk, ctx) {
  if (!openTalk) return null;
  const chat = ctx.chats[openTalk.chat_session];
  const { id, language, scene, started, chat_session: chatSession } = openTalk;
  return { id, language, scene, started, chat_session: chatSession, ...(openTalk.aim ? { aim: openTalk.aim } : {}), ...freeMark(openTalk), ...liveMark(openTalk), ...talkState(openTalk, chat ? chat.rows : null, ctx.now) };
}

// THE LADDER A LESSON IS ON, decided by these three and nowhere else (the track ids themselves: core view.mjs). A ladder is one file,
// references/ladder/<language>-<track>.json. A TALK is on the track its aim names; the student's CHOICE (the fact core `chosenTrack`)
// is only for a lesson not begun yet, and a choice nobody ships is the general track. Adding a track adds a file and changes none of this.
const ladderOfTrack = (ctx, language, track) => ctx.ladders?.[language + '-' + track];
const ladderOfTalk = (ctx, talk) => ladderOfTrack(ctx, talk?.language, trackOfAim(talk?.aim));
const ladderChosen = (ctx, log, language) => ladderOfTrack(ctx, language, chosenTrack(log, language)) ?? ladderOfTrack(ctx, language, DEFAULT_TRACK);
// What the picture is of: the open lesson's own ladder, else the chosen one.
const ladderNow = (w, language) => (w.openTalk?.aim && w.openTalk.language === language ? ladderOfTalk(w.ctx, w.openTalk) : ladderChosen(w.ctx, w.log, language));
const unitFor = (ctx, talk) => courseUnit(ladderOfTalk(ctx, talk), talk?.aim?.unit);

// The tracks a student may choose between for a language (only when there is a choice): `[{ track, title, chosen }]`.
function tracksOf(ctx, log, language) {
  const prefix = language + '-';
  const own = Object.entries(ctx.ladders || {}).filter(([name]) => name.startsWith(prefix)).map(([, ladder]) => ladder);
  const chosen = ladderChosen(ctx, log, language)?.track;
  return own.length > 1 ? own.map(l => ({ track: l.track, title: l.title, title_zh: l.title_zh, chosen: l.track === chosen })) : [];
}

// A unit's recording (its ladder's `listen`, scripts/ladder-files.mjs) when THIS device holds the file, else null: the one place that
// decides whether a lesson has its listening step (live.mjs listeningOf). `held`: the files the device says it holds (env `held`: the
// Mac's door asks the engine's store, store.mjs heldFiles; the phone its own). Not held yet: no step, and the lesson goes on without it.
export function listenOf(ladder, unitId, held) {
  const clip = ladder && ladder.listen ? ladder.listen[unitId] : null;
  if (!clip || !held.includes(clip.file)) return null;
  return { file: clip.file, title: clip.title, credit: clip.credit, seconds: clip.seconds };
}

// A unit as a card tells it, with its recording when held (listenOf).
function heldCard(ladder, unitCard, held) {
  const listen = unitCard && listenOf(ladder, unitCard.unit.id, held);
  return listen ? { ...unitCard, listen } : unitCard;
}

function courseLessonOf(ladder, position, openTalk, records, level, plan, held) {
  const card = heldCard(ladder, courseUnit(ladder, openTalk?.aim?.unit), held);
  if (!card) return null;
  const prior = courseUnit(ladder, position?.last);
  const then = heldCard(ladder, courseUnit(ladder, openTalk?.aim?.then), held);
  const weak = reviewWeakPoint(records, ladder.language);
  const quote = weak?.quote;
  const band = ladder.bands.find(b => b.band === card.band);
  const briefing = !position?.last && band && level ? {
    level: { low: level.low, high: level.high }, band: band.band, total: band.units.length,
    can_do: [band.units[0], band.units[Math.floor((band.units.length - 1) / 2)], band.units[band.units.length - 1]].map(u => u.can_do),
    rhythm: plan ? { minutes_per_day: plan.minutes_per_day, days_per_week: plan.days_per_week } : null,
  } : null;
  return {
    ...card,
    ...(ladder.lesson?.guide ? { guide: ladder.lesson.guide } : {}), // a track with its own shape of lesson (lesson.mjs stageGuide)
    done: band ? band.units.filter(u => (position?.done || []).includes(u.id)).length : 0,
    ...(then ? { then } : {}),
    ...(briefing ? { briefing } : {}),
    review: {
      last_point: prior?.unit.point.name ?? null,
      last_result: prior ? position.last_result : null,
      weak_point: quote ? { label: weak.label, said: quote.text, better: quote.better, asked: weak.asked } : null,
    },
  };
}

// The part of the picture Look and View share.
function pictureOf(w, language = w.openTalk?.language ?? latestLanguage(w.log)) {
  const { log, openTalk, ctx } = w;
  const ladder = ladderNow(w, language);
  const position = course(log, ladder);
  const opts = { utcOffsetMinutes: ctx.utcOffsetMinutes, position };
  const v = view(log, ctx.now, opts);
  const asked = ctx.firstMeeting.facts.filter(f => f.ask).map(f => f.key);
  const stage = stageOf(log, v);
  const tracks = tracksOf(ctx, log, language);
  return {
    v, ladder,
    shared: {
      stage,
      ...(position ? { course: position } : {}),
      ...(tracks.length ? { course_tracks: tracks } : {}),
      facts: Object.fromEntries(Object.entries(v.facts).filter(([key]) => !isTrackChoice(key))), // the track choice is the page's setting; Look says the track in `course`
      missing_facts: asked.filter(key => !has(v.facts, key)),
      open_talk: openTalkFacts(openTalk, ctx),
      level: v.level,
      open_objection: v.open_objection,
      plan: v.plan,
      proposal: v.proposal,
      today: today(log, ctx.now, opts),
      unanalysed: unanalysedOf(log, v),
    },
  };
}

// A lesson is held in Lingyu's own chat, or in a session of no app: the day's, where Lingyu is one place among others (the
// engine lets the page stand in no other: its page door answers for the session a call names).
const holdsLessons = chat => Boolean(chat) && (chat.skill === 'lingyu' || !chat.skill);

// What the chat that calls Look is, as facts: whether the student is at the Lingyu page (so Start and End are there) and
// whether the open talk is being recorded from it. Null when the call names no chat.
function thisChatOf(w) {
  const { ctx, openTalk } = w;
  if (!isChatId(ctx.sessionId)) return null;
  const chat = ctx.chats[ctx.sessionId];
  const page = Boolean(chat) && (chat.skill === 'lingyu' || (!chat.skill && isHereNow(chat.rows)));
  return { page, talk_recorded: Boolean(openTalk) && openTalk.chat_session === ctx.sessionId };
}

// Is the stage guide due to this chat? It is sent the first time, when the stage changed since it was
// last sent, when the chat was compacted or emptied since (the guide was summarised away or is gone), and
// when she asks (`guide=true`); otherwise it only weighs down a long lesson. Returns `{ due, guided }`
// where `guided` is the new remembered map, present only when it changes. A call that names no chat
// always gets it.
function guideDueFor(w, stage, card, free = null) {
  const { args, ctx } = w;
  if (!isChatId(ctx.sessionId)) return { due: true };
  const chat = ctx.chats[ctx.sessionId];
  const rows = chat && chat.rows ? chat.rows : [];
  const now = { stage, summaries: summariesIn(rows), rows: rows.length, ...(card ? { course_lesson: (card.briefing ? 'first' : '') + (card.guide ? ':' + card.guide : '') || true } : {}), ...(free ? { free: true } : {}) };
  const known = w.guided[ctx.sessionId];
  const unchanged = known && known.stage === now.stage && known.course_lesson === now.course_lesson && known.free === now.free && known.summaries === now.summaries && rows.length >= known.rows;
  if (unchanged && args.guide !== 'true') return { due: false };
  const rest = { ...w.guided };
  delete rest[ctx.sessionId];
  return { due: true, guided: Object.fromEntries(Object.entries({ ...rest, [ctx.sessionId]: now }).slice(-GUIDED_CHATS)) };
}

// THE TEACHER'S PICTURE of the lesson: what Look answers her, and what a live Begin hands lesson.mjs to build the voice
// model's instruction from (the same teacher in speech). One function, so the two never drift.
function teacherPictureOf(w) {
  const { v, shared, ladder } = pictureOf(w);
  const opts = { utcOffsetMinutes: w.ctx.utcOffsetMinutes, position: shared.course };
  const free = isFree(w.openTalk);
  const card = hasAim(shared.stage) && !free ? courseLessonOf(ladder, shared.course, w.openTalk, w.log, v.level[ladder?.language], v.plan, w.ctx.held || []) : null;
  const weaknesses = v.weaknesses.map(x => ({ language: x.language, key: x.key, label: x.label, nature: x.nature, count: x.count, trend: x.trend, last_seen: x.last_seen, quotes: x.quotes.slice(-LOOK_QUOTES) }));
  // What the teacher may hold the student to: only in a lesson that has an aim (a first meeting or a first review has no record to hold anyone to).
  const record = hasAim(shared.stage) ? onRecord(w.log, w.ctx.now, opts) : null;
  return { ok: true, ...shared, weaknesses, tips: v.tips.slice(-LOOK_TIPS), ...(record ? { on_record: record } : {}), ...(card ? { course_lesson: card } : {}), ...(free ? { free_talk: freeTalkOf(w, ladder, shared.course) } : {}) };
}

// What Ling knows of the course in a free talk: where it stands, what the last lesson taught, what the next one will, and whether
// there is a lesson to take: today's is still to come (`open`: she offers it once), one was taken today in another talk (`more`: only if
// the student asks for one more), this talk has had its own (`taken`), or none (null: the course is finished).
function freeTalkOf(w, ladder, position) {
  const { log, openTalk, ctx } = w;
  const todayIs = dayNumber(ctx.now, ctx.utcOffsetMinutes);
  const today = sessionsOf(log).some(s => s.aim && dayNumber(s.started, ctx.utcOffsetMinutes) === todayIs);
  const next = position && position.next;
  return {
    lesson: openTalk.aim ? 'taken' : !next && ladder ? null : today ? 'more' : 'open',
    ...(next ? { band: next.band, done: next.number - 1, total: next.total, next_point: next.unit.point.name } : {}),
    last_point: courseUnit(ladder, position && position.last)?.unit.point.name ?? null,
  };
}

function look(w) {
  const reply = teacherPictureOf(w);
  const chat = thisChatOf(w);
  if (chat) reply.this_chat = chat;
  if (w.args.week === 'true') reply.week = week(w.log, w.ctx.now, { utcOffsetMinutes: w.ctx.utcOffsetMinutes, position: reply.course });
  const guide = guideDueFor(w, reply.stage, reply.course_lesson, reply.free_talk);
  reply.guide_due = guide.due; // door.mjs turns this into the `guide` text, or says it was left out
  return done(reply, guide.guided ? { guided: guide.guided } : {});
}

// PROGRESS: how the student's lessons are going, for Ling outside a lesson (the phone's chat, a talk of any other app, the Mac's main
// chat) — the facts a friend would know, from the same view Look and View read. No stage guide, no teaching instructions, and it
// writes nothing. Look is the lesson's own read; this is the one read of the lessons that is Ling's from anywhere.
function progress(w) {
  const { v, shared, ladder } = pictureOf(w);
  const opts = { utcOffsetMinutes: w.ctx.utcOffsetMinutes, position: shared.course };
  const weakPoints = v.weaknesses.slice(0, PROGRESS_WEAK_POINTS).map(x => {
    const quote = last(x.quotes);
    return { language: x.language, key: x.key, label: x.label, nature: x.nature, count: x.count, trend: x.trend, last_seen: x.last_seen, quote: quote ? { text: quote.text, better: quote.better ?? null } : null };
  });
  const plan = v.plan ? { minutes_per_day: v.plan.minutes_per_day, days_per_week: v.plan.days_per_week, focus: v.plan.focus, week: v.plan.week } : null;
  return done({
    ok: true,
    stage: shared.stage,
    level: v.level,
    weak_points: weakPoints,
    last_lesson: v.last_lesson,
    plan,
    next_lesson: reminders(w.log, w.ctx.now, opts)[0] || null,
    recording: nextRecordingOf(ladder, shared.course, w.ctx.held || []),
  });
}

// The next lesson's unit recording (its VOA lesson) when THIS device holds it (listenOf, the one judge), else null: Ling's text side is
// told what 灵语 has, so it never looks for the recording elsewhere (on build 77 it searched the music library, found nothing and told her
// "no VOA on this phone"). It plays only in a spoken lesson begun in the classroom (its play_recording); no other talk has that tool.
function nextRecordingOf(ladder, position, held) {
  const unit = position && position.next && position.next.unit;
  const listen = unit ? listenOf(ladder, unit.id, held) : null;
  return listen ? { unit: unit.id, point: unit.point.name, title: listen.title, seconds: listen.seconds, credit: listen.credit } : null;
}

// A length in whole minutes as a call says it, or null for anything else (an aim's bound is the core's, records.mjs isAim).
// Nothing a caller says here is refused: what is not whole minutes is as if it were not said, and the offer stands.
const MAX_LESSON_MINUTES = 1440;
const wholeMinutes = text => (/^[0-9]{1,4}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= MAX_LESSON_MINUTES ? Number(text) : null);

// The language of the student's latest talk (the language of an offer that is asked for before a lesson is chosen), or null.
const latestLanguage = log => {
  const latest = sessionsOf(log).slice().sort(startedOrder).pop();
  return latest ? latest.language : null;
};

function viewVerb(w) {
  const language = latestLanguage(w.log);
  const { v, shared } = pictureOf(w, language);
  const opts = { utcOffsetMinutes: w.ctx.utcOffsetMinutes, position: shared.course };
  const words = wordsWithSentences(w.log, v.words);
  return done({
    ok: true,
    ...shared,
    // What a lesson would be if nothing were settled (core `offer`), for the page's set-up; null where a lesson has no aim.
    offer: hasAim(shared.stage) ? offer(w.log, w.ctx.now, opts, { language, maxMinutes: wholeMinutes(w.args.max_minutes), position: shared.course }) : null,
    weaknesses: v.weaknesses,
    tips: v.tips,
    unproven: v.unproven, // findings with a quote that is not a line of the talk it names (the view judges)
    words,
    ...(isFree(w.openTalk) ? { free_talk: freeTalkOf(w, ladderNow(w, w.openTalk.language), shared.course) } : {}), // is there a lesson to turn to
    round: wordRound(words, dayNumber(w.ctx.now, w.ctx.utcOffsetMinutes)), // the cards of a review of the words that are due
    last_finding: lastFindingOf(w.log, v),
    week: week(w.log, w.ctx.now, opts),
    reminders: reminders(w.log, w.ctx.now, opts), // when a phone reminds of the next lessons, and of what
    // Where the student stands, as the core view decides it (the page states these and decides none of them).
    homework: v.homework,
    last_lesson: v.last_lesson,
    word_counts: v.word_counts,
  });
}

// ---- the teacher's verbs ----------------------------------------------------------------------
function fact(w) {
  const { args, ctx } = w;
  if (!ctx.firstMeeting.facts.some(f => f.key === args.key)) return refused('key', 'unknown_fact_key');
  const value = args.value.trim();
  if (value.length > MAX_FACT_CHARS) return refused('value', 'too_long');
  const record = make('fact', { key: args.key, value }, { device: ctx.device, now: ctx.now, id: ctx.newId('fact') });
  return done({ ok: true, fact: record.key }, { records: [record] });
}

// WHAT A TALK'S REVIEW MAY SETTLE: the core's facts (settlementFor) and, from the ladder of the talk's own track, the criteria its lesson is
// judged on (`lesson.criteria`), when it declares any. Analyse shows them to the model and Finding holds the answer to them: one function, both ends.
function settlementOf(w, session) {
  const settlement = settlementFor(w.log, session, w.ctx.now, { utcOffsetMinutes: w.ctx.utcOffsetMinutes });
  const criteria = ladderOfTalk(w.ctx, session)?.lesson?.criteria;
  return criteria ? { ...settlement, criteria } : settlement;
}

const sessionNamed = (log, id) => sessionsOf(log).find(s => s.id === id) || null;

// A talk too long for one reply comes in parts (core analysisRequestParts, each under the reply budget): the call
// names the part, the first starts the two tries, and `part` and `parts` say where she is.
function analyse(w) {
  const { args, log, tries, ctx } = w;
  const session = sessionNamed(log, args.session);
  if (!session) return refused('session', 'unknown_session');
  const known = view(log, ctx.now, { utcOffsetMinutes: ctx.utcOffsetMinutes });
  const settlement = settlementOf(w, session);
  const card = unitFor(ctx, session);
  const then = courseUnit(ladderOfTalk(ctx, session), session.aim?.then);
  const parts = analysisRequestParts(session, known, { meaningLanguage: ctx.meaningLanguage, settlement: { ...settlement, ...(card ? { unit: card.unit } : {}), ...(then ? { then: then.unit } : {}) } }, { measure: textBytes, maxBytes: REPLY_BUDGET_BYTES });
  const asked = args.part.trim() === '' ? 1 : Number(args.part);
  if (!Number.isInteger(asked) || asked < 1 || asked > parts.length) return refused('part', 'unknown_part');
  const first = asked === 1;
  const left = first || !has(tries, session.id) ? TRIES : tries[session.id];
  return done({ ok: true, session: session.id, tries_left: left, part: asked, parts: parts.length, ...parts[asked - 1] }, first ? { tries: { ...tries, [session.id]: TRIES } } : {});
}

// What one answer to an analysis came to: `{ fatal }` (no usable finding), or `{ finding, dropped, unsaid }`: `unsaid`, the
// quotations of the paragraph the student reads that are not real (core acceptSay; [] when every one is).
function judgeAnswer(w, session) {
  const parsed = parseReply(w.args.reply);
  if (parsed.not_json) return { fatal: [{ path: 'reply', why: 'not_json' }] };
  const settlement = settlementOf(w, session);
  const accepted = acceptAnalysis(parsed.json, session, w.log, settlement);
  if (!accepted.finding) return { fatal: accepted.rejected };
  // The paragraph may quote only what is real: it is judged against the parts that were KEPT, so a better of a part the
  // code dropped is not one of this answer's.
  const unsaid = acceptSay(w.args.say, session, accepted.finding, w.log);
  return { finding: accepted.finding, dropped: accepted.rejected || [], unsaid };
}

// THE PARTS OF AN ANSWER WHOSE LOSS COSTS NO TRY: the tips, and the settlement parts (core SETTLEMENT_PARTS). One of them dropped
// is listed in the reply's `dropped` and the finding is written without it.
const FREE_PARTS = Object.freeze(['tips', ...SETTLEMENT_PARTS]);
const isFreePath = path => FREE_PARTS.some(part => path === part || path.startsWith(part + '.'));

// What a refused answer lists: every quotation of the paragraph that is not real and what else the code dropped, so one
// refusal says everything to fix. A dropped tip or settlement part is listed only beside a refused paragraph: alone it
// is no fault, but a paragraph that quotes its better needs to know it is gone (a cascade that lost a real review twice,
// 2026-12-21).
const refusalOf = (judged, costly) => (judged.unsaid.length ? judged.unsaid.concat(judged.dropped) : costly);

function finding(w) {
  const { args, log, tries, ctx } = w;
  const session = sessionNamed(log, args.session);
  if (!session) return refused('session', 'unknown_session');
  if (!has(tries, session.id)) return refused('session', 'analyse_first');
  if (args.say.length > MAX_SAY_CHARS) return refused('say', 'say_too_long');
  const left = tries[session.id];
  if (left <= 0) return refused('session', 'tries_spent');
  const judged = judgeAnswer(w, session);
  const lastTry = left - 1 <= 0;
  const asNow = { ...tries, [session.id]: left - 1 };
  // Nothing usable: write NOTHING and say what failed.
  if (judged.fatal) {
    return refusedMany(judged.fatal, lastTry ? { gave_up: true, tries_left: 0 } : { tries_left: left - 1 }, { tries: asNow });
  }
  // With a try left, a weak point or word dropped, or a paragraph quoting what is not real, is refused: nothing is written.
  // A dropped TIP or settlement part alone is a small loss: it never costs a try and never makes a refusal; it is reported
  // under `dropped` of the reply that writes the finding.
  const costly = judged.dropped.filter(d => !isFreePath(d.path));
  if (!lastTry && (costly.length || judged.unsaid.length)) return refusedMany(refusalOf(judged, costly), { tries_left: left - 1 }, { tries: asNow });
  // On the LAST try what holds up is written: the analysis without what was dropped and, when the paragraph quotes what is
  // not real, the finding without its paragraph (`dropped` names it, so she tells the student in the chat). The student's
  // review is never lost to the paragraph alone, and the page never shows a quotation that is not real.
  const say = judged.unsaid.length ? '' : args.say.trim();
  const at = { device: ctx.device, now: ctx.now };
  const record = make('finding', { ...judged.finding, ...(say ? { say } : {}) }, { ...at, id: ctx.newId('finding') });
  const words = record.words.map(x => make('word', { language: session.language, text: x.text, meaning: x.meaning, from_session: session.id }, { ...at, id: ctx.newId('word') }));
  const rest = { ...tries };
  delete rest[session.id];
  return done({ ok: true, finding: record.id, words: words.length, dropped: judged.dropped.concat(judged.unsaid) }, { records: [record].concat(words), tries: rest });
}

// "plan" is JSON text in one word. The core decides what a plan may be (make); this turns its
// refusal into a code.
function plan(w) {
  const { args, ctx } = w;
  const parsed = parseReply(args.plan);
  if (parsed.not_json) return refused('plan', 'not_json');
  if (!isObject(parsed.json)) return refused('plan', 'plan_bad_shape');
  let record;
  try {
    record = make('plan', parsed.json, { device: ctx.device, now: ctx.now, id: ctx.newId('plan') });
  } catch (e) {
    const code = /^make plan: (\w+)$/.exec(String(e && e.message));
    return refused('plan', code ? code[1] : 'plan_bad_shape');
  }
  return done({ ok: true, plan: record.id }, { records: [record] });
}

// ---- the page's verbs -------------------------------------------------------------------------
// A tail of the chat id, letters and digits only; with the talk's start time it makes the talk's id. The
// start time is in it so the same chat, cleared and used again, never makes an id an earlier talk has.
const tailOf = chatId => (chatId.toLowerCase().replace(/[^a-z0-9]/g, '').slice(-8) || 'x');
const talkIdOf = (device, chatId, now) => 's-' + device + '-' + tailOf(chatId) + '-' + Date.parse(now).toString(36);


// THE AIM OF A LESSON, decided here and nowhere else: what Begin was given (`focus`: weak-point keys, comma between;
// `other`: the label of the weak point under the free key `other`, which names no one thing by its key; `minutes`; `subject`:
// what the student wants to talk about, in their own words, kept as the aim's `note`), and for each thing it was not given,
// the offer (core `offer`). `max_minutes` is the live grant's limit when the page knows it: no lesson is longer. A first
// meeting and the judging stage have no aim, so what is given there is not read. `log` is the merged log the talk begins in.
// An aim that holds `other` in its focus carries the label (the core's isAim holds the pair): a label this student has no weak
// point of, or a label with no `other` in the focus, is `unknown_target`; `other` in the focus with no label takes the offer's.
function settleAim(w, log) {
  const { args, ctx } = w;
  const ladder = ladderChosen(ctx, log, args.language);
  const position = course(log, ladder);
  const opts = { utcOffsetMinutes: ctx.utcOffsetMinutes, position };
  const v = view(log, ctx.now, opts);
  if (!hasAim(stageOf(log, v))) return { aim: null };
  const cap = wholeMinutes(args.max_minutes);
  const offered = offer(log, ctx.now, opts, { language: args.language, maxMinutes: cap, position });
  const asked = wholeMinutes(args.minutes);
  const minutes = Math.min(asked === null ? offered.minutes : asked, cap === null ? MAX_LESSON_MINUTES : cap);
  const note = args.subject.trim();
  if (offered.unit) {
    if (note.length > MAX_SHORT_TEXT) return { refusal: refused('subject', 'too_long') };
    // `track` only off the general track (an aim without one is general, as every aim was); `then` only for a track whose lesson may go on to the next unit.
    const goesOn = position.then && ladder.lesson?.goes_on !== false;
    return { aim: { focus: [], minutes, unit: offered.unit, ...(ladder.track !== DEFAULT_TRACK ? { track: ladder.track } : {}), ...(goesOn ? { then: position.then.unit.id } : {}), ...(note ? { note } : {}) } };
  }
  const given = args.focus.trim() === '' ? null : args.focus.split(',').map(k => k.trim()).filter(Boolean);
  const keys = given || offered.focus.slice(0, DEFAULT_AIM_FOCUS).map(f => f.key);
  const here = v.weaknesses.filter(x => x.language === args.language && isPractisable(x));
  const standing = (offered.focus.find(f => isOtherKey(f.key)) || here.find(x => isOtherKey(x.key)) || { label: '' }).label;
  const other = keys.some(isOtherKey) ? args.other.trim() || standing : '';
  const known = new Set(here.filter(x => !isOtherKey(x.key)).map(x => x.key));
  if (keys.length > MAX_AIM_FOCUS) return { refusal: refused('focus', 'too_long') };
  if (new Set(keys).size !== keys.length || keys.some(k => !isOtherKey(k) && !known.has(k))) return { refusal: refused('focus', 'unknown_target') };
  if (keys.some(isOtherKey) ? !here.some(x => isOtherKey(x.key) && x.label === other) : args.other.trim() !== '') return { refusal: refused('other', 'unknown_target') };
  if (note.length > MAX_SHORT_TEXT) return { refusal: refused('subject', 'too_long') };
  return { aim: { focus: keys, minutes, ...(other ? { other } : {}), ...(note ? { note } : {}) } };
}

function begin(w) {
  const { args, openTalk, ctx } = w;
  const mode = args.mode === '' ? 'typed' : args.mode;
  if (!TALK_MODES.includes(mode)) return refused('mode', 'unknown_mode');
  if (!has(scales, args.language)) return refused('language', 'unknown_language');
  if (!ctx.scenes.includes(args.scene)) return refused('scene', 'unknown_scene');
  if (!isChatId(args.talk_session)) return refused('talk_session', 'not_lingyu_session');
  const chat = ctx.chats[args.talk_session];
  if (!holdsLessons(chat)) return refused('talk_session', 'not_lingyu_session');
  // A chat is bound to one save when it is made; a call bound to another save must not take its lines.
  if ((has(chat, 'save') ? chat.save : '') !== ctx.save) return refused('talk_session', 'chat_other_save');
  const records = [];
  let closed = null;
  if (openTalk) {
    // A live talk is not ended by starting another; an idle one is closed first, like an End with abandoned.
    if (!openTalkFacts(openTalk, ctx).idle) return refused('talk', 'talk_open');
    const ended = endTalk(w, openTalk, true);
    records.push(...ended.records);
    closed = ended.records.length ? ended.records[0].id : null;
  }
  const { anchor } = placeOf(chat.rows || []);
  // A free talk has no aim, and is for a student she knows: before a first review there is a meeting to hold, or a talk to judge.
  const free = args.scene === FREE_TALK;
  const log = merge(w.log, records);
  if (free && !hasAim(stageOf(log, view(log, ctx.now, { utcOffsetMinutes: ctx.utcOffsetMinutes, position: course(log, ladderChosen(ctx, log, args.language)) })))) return refused('scene', 'too_soon');
  const settled = free ? { aim: null } : settleAim(w, log);
  if (settled.refusal) return settled.refusal;
  const aim = settled.aim ? { aim: settled.aim } : {};
  const talk = { id: talkIdOf(ctx.device, args.talk_session, ctx.now), language: args.language, scene: args.scene, started: ctx.now, chat_session: args.talk_session, anchor, ...aim, ...(free ? { free: true } : {}), ...(mode === 'live' ? { mode, heard: [] } : {}) };
  const reply = { ok: true, talk: { id: talk.id, language: talk.language, scene: talk.scene, started: talk.started, ...aim, ...freeMark(talk), ...liveMark(talk) }, closed };
  // A live talk's voice is told who the student is by an instruction made from the teacher's picture as it stands once
  // this Begin is done. lesson.mjs adds the stage's guide, builds the words (live.mjs) and takes `voice_look` out again:
  // the page gets the instruction, never the picture.
  if (isLive(talk)) reply.voice_look = teacherPictureOf({ ...w, log: merge(w.log, records), openTalk: talk });
  return done(reply, { records, openTalk: talk });
}

// The open LIVE talk goes on over a new connection that remembers nothing (the line dropped and the service gave no
// handle to reopen it): lesson.mjs makes the voice's instruction again, from the teacher's picture as it stands now,
// with the talk's heard lines appended (live.mjs instructionFor, the one maker). Page-only: the page composes nothing.
function resume(w) {
  const { args, openTalk } = w;
  if (!openTalk || openTalk.id !== args.talk) return refused('talk', 'no_open_talk');
  if (!isLive(openTalk)) return refused('talk', 'talk_typed');
  const talk = { id: openTalk.id, language: openTalk.language, scene: openTalk.scene, started: openTalk.started, ...liveMark(openTalk) };
  const sofar = linesOfTalk(openTalk, null).lines.map(({ who, text }) => ({ who, text }));
  return done({ ok: true, talk, voice_look: teacherPictureOf(w), voice_sofar: sofar });
}

// The open talk goes on as something else: a free talk as today's lesson (its aim is settled now, as Begin settles one), or a lesson
// that is over as a free talk. One lesson to a talk. A live talk's answer carries the voice's new instruction (lesson.mjs), for the
// connection it has: the voice remembers what was said.
function part(w) {
  const { args, openTalk, ctx } = w;
  if (!openTalk || openTalk.id !== args.talk) return refused('talk', 'no_open_talk');
  if (!PARTS.includes(args.to)) return refused('to', 'unknown_part_of_talk');
  const toFree = args.to === FREE_TALK;
  if (toFree === isFree(openTalk)) return refused('to', 'already_so');
  if (!toFree && openTalk.aim) return refused('to', 'lesson_taken');
  let talk;
  if (toFree) talk = { ...openTalk, free: true };
  else {
    const settled = settleAim({ ...w, args: { language: openTalk.language, max_minutes: args.max_minutes, minutes: '', focus: '', other: '', subject: '' } }, w.log);
    if (settled.refusal || !settled.aim) return settled.refusal || refused('to', 'unknown_target');
    const { free, ...rest } = openTalk;
    talk = { ...rest, aim: settled.aim };
  }
  const reply = { ok: true, talk: { id: talk.id, language: talk.language, scene: talk.scene, started: talk.started, ...(talk.aim ? { aim: talk.aim } : {}), ...freeMark(talk), ...liveMark(talk) } };
  if (isLive(talk)) reply.voice_look = teacherPictureOf({ ...w, openTalk: talk });
  return done(reply, { openTalk: talk });
}

// One finished line of the open LIVE talk, handed over by the page: code passing on what a recogniser produced (the
// device's, or the voice service's transcript), never a model. `who` is student or ling; `src` says where a student
// line's words came from (typed, device or vendor: the core's closed set) and is empty for Ling's line. The line is
// kept in the open talk, with the time it arrived, until End makes the session record of it.
function heard(w) {
  const { args, openTalk, ctx } = w;
  if (!openTalk || openTalk.id !== args.talk) return refused('talk', 'no_open_talk');
  if (!isLive(openTalk)) return refused('talk', 'talk_typed');
  if (!has(HEARD_WHO, args.who)) return refused('who', 'unknown_who');
  const who = HEARD_WHO[args.who];
  const student = who === 'student';
  if (student ? !has(LINE_SOURCES, args.src) : args.src !== '') return refused('src', 'unknown_source');
  const text = args.text.trim();
  if (!text) return refused('text', 'missing'); // a line of spaces is no line
  if (text.length > MAX_HEARD_CHARS) return refused('text', 'line_too_long');
  const line = { who, text, at: Math.floor(nowMs(ctx.now) / 1000), ...(student ? { src: args.src } : {}) };
  const lines = linesOfTalk(openTalk, null).lines.concat([line]);
  return done({ ok: true, talk: openTalk.id, lines: lines.length }, { openTalk: { ...openTalk, heard: lines } });
}

// What a live talk used, as End is given it: JSON text of the page's sum (core records.mjs `isUsage` is its one shape).
// Empty is none. A shape that is not that, or a usage for a typed talk (it has no voice service), is refused with a code
// and nothing is ended, so the page can say End again without it.
function usageOf(text, openTalk) {
  if (text.trim() === '') return { usage: null };
  if (!isLive(openTalk)) return { code: 'talk_typed' };
  const parsed = parseReply(text);
  return !parsed.not_json && isUsage(parsed.json) ? { usage: parsed.json } : { code: 'bad_usage' };
}

// End names the talk by its id (Begin gave it). A call for any talk but the open one changes nothing: a tab
// that waited on a slow reply cannot close the lesson that began after it. A live talk's End may carry `usage`.
function end(w) {
  const { args, openTalk } = w;
  if (!openTalk || openTalk.id !== args.talk) return refused('talk', 'no_open_talk');
  const used = usageOf(args.usage, openTalk);
  if (used.code) return refused('usage', used.code);
  const ended = endTalk(w, openTalk, args.abandoned === 'true', used.usage);
  return done(ended.outcome, ended.clear ? { records: ended.records, openTalk: null } : { records: ended.records });
}

// The student's answer to a word's card: `knew`, `forgot`, or `done` (they know it for good). The first two count only on a
// word that is due, so a second answer the same day, here or on another device, moves nothing.
const WORD_ANSWERS = Object.freeze({ knew: { ok: true }, forgot: { ok: false }, done: { ok: true, done: true } });
function word(w) {
  const { args, log, ctx } = w;
  if (!has(WORD_ANSWERS, args.answer)) return refused('answer', 'unknown_answer');
  // A word noted twice is one word (the core's wordsOf): the card names the record that stands for it.
  const found = view(log, ctx.now, { utcOffsetMinutes: ctx.utcOffsetMinutes }).words.find(x => x.id === args.word);
  if (!found) return refused('word', 'unknown_word');
  if (args.answer !== 'done' && !found.due) return refused('word', 'not_due');
  const record = make('review', { word: found.id, ...WORD_ANSWERS[args.answer] }, { device: ctx.device, now: ctx.now, id: ctx.newId('review') });
  return done({ ok: true, word: found.id }, { records: [record] });
}

// THE STUDENT CHOOSES A TRACK of a language's course (the ladders of core `tracksOf`): kept as a fact, which syncs by account with the rest and
// needs no kind an older build would not know. The next Begin takes it; a talk already begun stays on the track its aim names.
function track(w) {
  const { args, log, openTalk, ctx } = w;
  if (!has(scales, args.language)) return refused('language', 'unknown_language');
  if (!ladderOfTrack(ctx, args.language, args.track)) return refused('track', 'unknown_track');
  if (openTalk && !openTalkFacts(openTalk, ctx).idle) return refused('talk', 'talk_open');
  if (chosenTrack(log, args.language) === args.track) return done({ ok: true, track: args.track });
  const record = make('fact', { key: trackChoiceKey(args.language), value: args.track }, { device: ctx.device, now: ctx.now, id: ctx.newId('fact') });
  return done({ ok: true, track: args.track }, { records: [record] });
}

function agree(w) {
  const { args, log, ctx } = w;
  const v = view(log, ctx.now, { utcOffsetMinutes: ctx.utcOffsetMinutes });
  if (!log.some(r => r.kind === 'plan' && r.id === args.plan)) return refused('plan', 'unknown_plan');
  if (v.plan && v.plan.id === args.plan) return refused('plan', 'already_agreed');
  if (!v.proposal || v.proposal.id !== args.plan) return refused('plan', 'not_the_proposal');
  const record = make('agreed', { plan: args.plan }, { device: ctx.device, now: ctx.now, id: ctx.newId('agreed') });
  return done({ ok: true, agreed: args.plan }, { records: [record] });
}

// What the student objects to is a CODE, never a sentence: the level, the words, or one weak point's
// key. The reasons are said in the chat, where the teacher reads them.
function object(w) {
  const { args, log, ctx } = w;
  const found = findingsOf(log).find(f => f.id === args.finding);
  if (!found) return refused('finding', 'unknown_finding');
  const targets = ['level', 'words'].concat(found.weaknesses.map(x => 'weakness:' + x.key));
  if (!targets.includes(args.what)) return refused('what', 'unknown_target');
  const record = make('objection', { finding: found.id, what: args.what }, { device: ctx.device, now: ctx.now, id: ctx.newId('objection') });
  return done({ ok: true, objection: record.id }, { records: [record] });
}

// ---- sync: two devices hand each other their records ----------------------------------------------
// Neither verb is ever the model's (no tool of hers carries a record, and Take carries whole records, which
// hold the student's sentences: it passes them between a person's own devices, and only through the page's
// door). The log is append-only, so a position is a number of its lines and stays true. A log is known by its
// `log_id`, made once (the first Lines or Take): a peer's position is kept against it, so a log that was made
// anew starts again from the first line. `sync.taken[<peer's log_id>]` is how many of that peer's lines this
// device has taken. To move lines from device S to device D (either may be the one that asks):
//   S Lines(after=a large number) -> S's log_id, and D Lines(peer=S's log_id, after=a large number) -> `have`: how many
//   of S's lines D has taken, which is where to start
//   S Lines(after=have) -> lines, next, done; then D Take(from=S's log_id, next, records=lines); again from next, until done
// So the position is kept by whoever receives, and a push and a pull are the same steps with S and D the other way round.
// The raw log travels, not the merged one: a retract and both copies of an id with other content must arrive.
const LINES_BYTES = 40 * 1024; // what one Lines reply carries at most (a log line is never cut, so the first may pass it)
const LOG_ID = /^[A-Za-z0-9_-]{1,64}$/;
const isLogId = x => typeof x === 'string' && LOG_ID.test(x);
const positionOf = text => (text === '' ? 0 : /^[0-9]{1,9}$/.test(text) ? Number(text) : null);

// This log's sync state, made at the first call that needs it. `made` is set when it is new (the call must keep it).
function syncOf(w) {
  if (w.sync) return { sync: w.sync, made: false };
  return { sync: { log_id: w.ctx.newId('log'), taken: {} }, made: true };
}

// WHAT THIS BUILD DOES NOT UNDERSTAND YET, kept beside the log (`sync.held`, never in `records`): records a peer on a newer
// build wrote, of a kind or with a closed-set word this build has no row for (core `heldReason` is the one judge of that).
// A person's devices are not always updated together: without this, one such record would make Take refuse for good and the
// position never move. A held record is never shown, merged or judged. Every Lines and Take asks the core again, and the ones
// it now accepts join the log as a new line, so an update brings them in without the peer sending anything again (at the next
// Lines or Take, not at open). At most MAX_HELD are kept, the newest: one that falls off is LOST to this device (the position has
// moved, so the peer does not offer it again; the peer's own log still holds it). A driver that does not read `held` is not affected
// (the Dart driver reads `ok` and `taken`, and `taken` counts only what joined the log).
export const MAX_HELD = 100;
const heldOf = sync => (Array.isArray(sync.held) ? sync.held : []);
const withHeld = (sync, held) => {
  const { held: _gone, ...rest } = sync;
  return held.length ? { ...rest, held: held.slice(-MAX_HELD) } : rest;
};

// The held records asked again: `{ held, joined }`: the ones this build still does not understand, and the ones it now
// accepts that the log does not hold already (`known`, the canonical texts, gains them). A held record this build knows the
// kind of and still refuses is garbage, and is let go.
function askHeldAgain(held, known) {
  const joined = [];
  const still = [];
  for (const record of held) {
    if (problem(record) === null) {
      const text = canonical(record);
      if (!known.has(text)) { known.add(text); joined.push(record); }
    } else if (heldReason(record)) still.push(record);
  }
  return { held: still, joined };
}

function linesVerb(w) {
  const { args, records } = w;
  const after = positionOf(args.after);
  if (after === null) return refused('after', 'bad_position');
  if (args.peer !== '' && !isLogId(args.peer)) return refused('peer', 'bad_position');
  const { sync, made } = syncOf(w);
  const before = heldOf(sync);
  const again = before.length ? askHeldAgain(before, new Set(records.map(canonical))) : { held: before, joined: [] };
  const lines = again.joined.length ? w.lines.concat([again.joined]) : w.lines;
  const total = lines.length;
  const out = [];
  let bytes = 0;
  let next = Math.min(after, total);
  while (next < total) {
    const size = utf8Length(JSON.stringify(lines[next])) + 1; // the line goes into the reply as it is (a comma after it)
    if (out.length && bytes + size > LINES_BYTES) break;
    // A single line that cannot be printed in one reply can never be sent: say so, never cut it or loop.
    if (!out.length && size > REPLY_BUDGET_BYTES) return refused('after', 'reply_too_large', { log_id: sync.log_id, at: next });
    out.push(lines[next]);
    bytes += size;
    next++;
  }
  const reply = { ok: true, log_id: sync.log_id, total, after, next, done: next >= total, lines: out };
  if (args.peer !== '') reply.have = has(sync.taken, args.peer) ? sync.taken[args.peer] : 0;
  if (again.joined.length || again.held.length !== before.length) return done(reply, { records: again.joined, sync: withHeld(sync, again.held) });
  return done(reply, made ? { sync } : {});
}

// Take what a peer sent: `records` is a JSON list of that peer's log lines (a record, or a list of records), and
// `next` the position in its log after them. Every record goes through the core's validator; the ones this log
// does not hold yet (by id AND content: the same id with other content is another copy, and both are kept, so
// every device reads the same log) are written as ONE new line. A record this build does not understand but a newer
// one would (core `heldReason`: an unknown kind, an unknown closed-set word) is HELD beside the log (above) and does not
// stop the position; the reply says `held` (how many were put aside by this call) only when some were. The open talk, the
// tries and the guides of a device are its own and never travel. The position moves only when every record was acceptable
// or held: a refusal (garbage: no id, a bad time, not an object, a known kind with bad fields) keeps the good records and
// reports the bad ones by place, and leaves the position where it was, so the same lines are offered again. What a driver does with a refusal (stop, or carry
// on past the record) is its own decision, and a driver that carries on skips the bad record for good.
function take(w) {
  const { args, records } = w;
  const { sync } = syncOf(w);
  if (!isLogId(args.from) || args.from === sync.log_id) return refused('from', 'bad_position');
  const next = positionOf(args.next);
  if (next === null) return refused('next', 'bad_position');
  const parsed = parseReply(args.records);
  if (parsed.not_json || !Array.isArray(parsed.json)) return refused('records', 'not_json');
  const known = new Set(records.map(canonical));
  const before = heldOf(sync);
  const again = askHeldAgain(before, known);
  const heldNow = new Set(again.held.map(canonical));
  const fresh = again.joined.slice();
  const put = [];
  const faults = [];
  parsed.json.forEach((line, i) => {
    const list = Array.isArray(line) ? line : [line];
    list.forEach((record, j) => {
      const why = problem(record);
      if (why && !heldReason(record)) return faults.push({ path: 'records.' + i + (Array.isArray(line) ? '.' + j : ''), why });
      const text = canonical(record);
      if (why) {
        if (known.has(text) || heldNow.has(text)) return;
        heldNow.add(text);
        return put.push(record);
      }
      if (known.has(text)) return;
      known.add(text);
      fresh.push(record);
    });
  });
  const moved = faults.length === 0 && sync.taken[args.from] !== next;
  const heldChanged = put.length > 0 || again.held.length !== before.length;
  const changes = { records: fresh };
  if (moved || !w.sync || heldChanged) changes.sync = withHeld({ ...sync, taken: moved ? { ...sync.taken, [args.from]: next } : sync.taken }, again.held.concat(put));
  const aside = put.length ? { held: put.length } : {};
  if (faults.length) return refusedMany(faults, { taken: fresh.length, ...aside }, changes);
  return done({ ok: true, taken: fresh.length, position: next, ...aside }, changes);
}

// ---- the table of verbs -----------------------------------------------------------------------
// One row per verb: who may call it, its tier, its arguments (name -> required) and what it runs.
// SKILL.md's `tools:` is held to this table by a test. The tool a verb has is its name with a
// capital letter. No argument of a MODEL's verb is a student's sentence: the lock refuses a name like lines or text
// there; of the page's verbs only Heard carries one (`SENTENCE_VERBS`), and only for a live talk.
export const SENTENCE_VERBS = Object.freeze(['heard']);
export const VERBS = Object.freeze({
  look: { page: false, tier: 'read', args: { week: false, guide: false }, run: look, caps: LOOK_CAPS },
  fact: { page: false, tier: 'edit', args: { key: true, value: true }, run: fact },
  analyse: { page: false, tier: 'edit', args: { session: true, part: false }, run: analyse },
  finding: { page: false, tier: 'edit', args: { session: true, reply: true, say: true }, run: finding },
  plan: { page: false, tier: 'edit', args: { plan: true }, run: plan },
  // Ling's from anywhere (SKILL.md: no `reach:`): how the lessons are going, read only. The tool a phone's Ling is offered too (lingyu_progress).
  progress: { page: false, tier: 'read', args: {}, run: progress },
  view: { page: true, tier: 'read', args: { max_minutes: false }, run: viewVerb, caps: VIEW_CAPS },
  // The aim: focus (weak-point keys, comma between), other (the label of the free-key weak point the focus holds), minutes, subject (the student's own subject), max_minutes (the grant's limit);
  // each one absent means the offer stands (settleAim).
  begin: { page: true, tier: 'edit', args: { language: true, scene: true, talk_session: true, mode: false, focus: false, other: false, minutes: false, subject: false, max_minutes: false }, run: begin },
  part: { page: true, tier: 'edit', args: { talk: true, to: true, max_minutes: false }, run: part },
  // The one verb that carries a sentence: the page's, for a live talk (heard above). No model's tool has one.
  heard: { page: true, tier: 'edit', args: { talk: true, who: true, text: true, src: false }, run: heard },
  // A live talk's voice reconnected with no handle: its instruction again, with the talk so far. Writes nothing.
  resume: { page: true, tier: 'read', args: { talk: true }, run: resume },
  // `usage`: a live talk's sum of what the voice service counted, as JSON text, kept in the session record (never read).
  end: { page: true, tier: 'edit', args: { talk: true, abandoned: false, usage: false }, run: end },
  word: { page: true, tier: 'edit', args: { word: true, answer: true }, run: word },
  // The student's choice among a language's course tracks (the page's chips); the next Begin follows it.
  track: { page: true, tier: 'edit', args: { language: true, track: true }, run: track },
  agree: { page: true, tier: 'edit', args: { plan: true }, run: agree },
  object: { page: true, tier: 'edit', args: { finding: true, what: true }, run: object },
  // Page-only, and the only verbs that read the log as it is (raw), not merged: sync passes records between a person's own devices.
  lines: { page: true, tier: 'read', args: { after: false, peer: false }, run: linesVerb, raw: true },
  take: { page: true, tier: 'edit', args: { from: true, next: true, records: true }, run: take, raw: true },
});

// Only the declared arguments are read, each as a string; anything else a caller sends is dropped.
function pickArgs(spec, given) {
  const args = {};
  const missing = [];
  for (const name of Object.keys(spec.args)) {
    const value = given && typeof given[name] === 'string' ? given[name] : '';
    args[name] = value;
    if (spec.args[name] && !value.trim()) missing.push(name);
  }
  return { args, missing };
}

// A reply that grows with the log, held to the budget: the lists cut to what a reply may carry, or, when even
// the shortest form is too long (it cannot be, with every list gone, but the code does not rely on that), a code.
function fitted(result, caps) {
  const reply = fitReply(result.reply, caps, REPLY_BUDGET_BYTES);
  return { ...result, reply: reply || { ok: false, refused: [{ path: '', why: 'reply_too_large' }] } };
}

export function apply(verb, args, state, ctx) {
  const spec = has(VERBS, verb) ? VERBS[verb] : null;
  if (!spec) return refused('verb', 'unknown_verb');
  if (spec.page && ctx.for !== 'page') return refused('verb', 'page_only');
  const picked = pickArgs(spec, args);
  if (picked.missing.length) return refusedMany(picked.missing.map(path => ({ path, why: 'missing' })));
  const world = { args: picked.args, log: spec.raw ? null : merge([], state.records), records: state.records, lines: state.lines || [], sync: state.sync || null, openTalk: state.openTalk || null, tries: state.tries || {}, guided: state.guided || {}, ctx };
  try {
    const result = spec.run(world);
    return spec.caps ? fitted(result, spec.caps) : result;
  } catch (e) {
    // A code for the reply; the cause is for the developer, who reads `fault`.
    return { ...refused('', 'error'), fault: String(e && e.message) };
  }
}
