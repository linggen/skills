// records.mjs — the ONE place that knows what a log record is.
//
// The log is append-only. A record is `{id, kind, at, device, ...fields}`, never edited; a change
// is a new record, and taking something back is a `retract` record that names it (`merge` then
// drops the named record, and the marker stays). This file holds the closed set of kinds (one
// table), the only constructor (`make`) and the only way two copies of a log become one (`merge`).
//
// Runs unchanged in node and JavaScriptCore: no `node:` import, no clock, no random source.
// The caller gives `make` the time and the id.

// Plain string order must equal time order, so `at` has one fixed width.
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
// Keys name a fact or a weakness; they are ids, not prose.
const KEY = /^[a-z][a-z0-9_]{0,63}$/;
const RESERVED = ['id', 'kind', 'at', 'device'];

// The floor of quotes a weak point in a finding record must have. A record has no language, so it
// cannot know the nature of a key; how many quotes each nature needs (a habit needs more) is
// decided in weaknesses.mjs, which starts from this number, and acceptAnalysis holds the answer to it.
export const MIN_QUOTES = 2;

const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const isText = x => typeof x === 'string' && x.trim().length > 0;
export const isKey = x => typeof x === 'string' && KEY.test(x);
const isTime = x => typeof x === 'string' && ISO_TIME.test(x) && !Number.isNaN(Date.parse(x));
const isInt = (x, low, high) => Number.isInteger(x) && x >= low && x <= high;
const isMinutes = x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1440;
const isListOf = (x, ok) => Array.isArray(x) && x.every(ok);

// WHERE A STUDENT LINE'S WORDS CAME FROM: a closed set, decided here and nowhere else.
//   typed           the student typed it
//   cloud_verbatim  Linggen Cloud's recogniser wrote it down from the sound of that turn (qwen3-asr-flash, asked by the live
//                   page through the engine's /api/stt with `verbatim`; the engine says the same word, `VERBATIM_SOURCE`).
//                   Measured 2026-11-28 to keep a learner's mistakes (25 of 26 clips; the one miss was a dropped article),
//                   so it is verbatim (D11): the one recogniser whose words may show a mistake
//   device          this Mac's own recogniser heard it (hold-to-talk, or a live talk's line the Mac heard again). Whisper kept
//                   mistakes on isolated clips (14/14, 2026-11-22), but the engine's recogniser on a Mac is now Apple's
//                   on-device recognition (2.7), which repairs grammar ("I want speak" came back "I want to speak":
//                   measured 2026-11-25). A line already in a log cannot be told Whisper's from Apple's, so none is
//                   trusted: NOT verbatim
//   phone           the phone's own recogniser heard it (Apple's on-device recognition, push to talk): NOT verbatim
//   vendor          a voice service's transcript: it repairs grammar in a running talk (measured), so its words may not be
//                   the student's own as said
// A line carries `src` only when it is not typed; a line without one (every record written before the mark) reads as
// typed. Only a student line may carry it. Which claims a line may support is analysis.mjs's (`verbatimFault`).
export const LINE_SOURCES = Object.freeze({ typed: 'typed', cloud_verbatim: 'cloud_verbatim', device: 'device', phone: 'phone', vendor: 'vendor' });
const isLineSource = x => typeof x === 'string' && Object.prototype.hasOwnProperty.call(LINE_SOURCES, x);
export const sourceOf = line => (isObject(line) && isLineSource(line.src) ? line.src : LINE_SOURCES.typed);
// THE ONE PLACE that says whose words may show a mistake. Are this line's words the student's own as said? A typed line's
// are, and so are Linggen Cloud's recogniser's (D11); every other speech recogniser, a voice service's or a device's own,
// may repair a slip before it writes the words down (D5, 2026-11-28). A recogniser measured verbatim on the owner's
// recordings (the M0 rule) stays off this list and nothing else changes. Habits, tips and words stand on any line.
const NOT_VERBATIM = Object.freeze([LINE_SOURCES.vendor, LINE_SOURCES.phone, LINE_SOURCES.device]);
export const isVerbatim = line => !NOT_VERBATIM.includes(sourceOf(line));

// A LINE NOBODY SAID: Linggen Cloud's recogniser, asked with the fixed context of a mixed Chinese-English lesson
// (linggensite functions/api/_lib/cloudHear.ts LESSON_HINT_SENTENCES, whose check is echoesLessonHint there), gave that
// context back as the transcript of a clip with little or no speech in it. The site answers such a clip as silence since
// 2026-12-20; a line written before that is still in a log. It stays where it is (findings, words and homework name a line by
// its number) and is no one's words: the request shows no text for it and the gate lets nothing quote it (analysis.mjs; as with
// drillFault, a finding already kept is not judged again by it where it is read). THE ONE PLACE that says so. Case, spacing and punctuation are ignored; a line that holds a whole sentence of the context is one.
const HEARING_CONTEXT = Object.freeze(['中英双语口语课', 'The student speaks English, Mandarin Chinese, or both in one sentence']);
const lettersOf = text => String(text).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const isHeardNothing = line => isObject(line) && line.who === 'student' && sourceOf(line) === LINE_SOURCES.cloud_verbatim
  && HEARING_CONTEXT.some(sentence => lettersOf(line.text).includes(lettersOf(sentence)));

// WHAT A LIVE TALK USED, as its session record keeps it: ONE optional field `usage`, decided here and nowhere else.
// The page adds up what the voice service said after each reply and hands the sum over with End; it is the page's word,
// so nothing reads it to decide anything (no gate, no judgement). Numbers only, plus the model string the engine
// named for the talk:
//   replies    how many replies the service counted (required)
//   <tokens>   USAGE_TOKENS: what went in (prompt) and out (response), the total, and the split of each side by kind
//              (text, audio) a price needs. A token field is there only when the service gave it, never worked out.
//   model      the voice model's name as the engine gave it (text, at most MAX_USAGE_MODEL characters)
// A record without it (every typed talk, every record before it) reads as before. scripts/live.mjs USAGE_FIELDS
// names the same tokens; a test holds the two lists equal (that file imports nothing).
export const USAGE_TOKENS = Object.freeze(['prompt', 'response', 'total', 'prompt_text', 'prompt_audio', 'response_text', 'response_audio']);
export const MAX_USAGE_MODEL = 200;
const isCount = x => Number.isSafeInteger(x) && x >= 0;
export const isUsage = x => isObject(x) && isCount(x.replies) && isListOf(Object.keys(x), k => k === 'replies' || k === 'model' || USAGE_TOKENS.includes(k))
  && USAGE_TOKENS.every(k => !(k in x) || isCount(x[k])) && (!('model' in x) || (isText(x.model) && x.model.length <= MAX_USAGE_MODEL));
const hasGoodUsage = r => !('usage' in r) || isUsage(r.usage);

// WHAT THE TEACHER SETS AND CHECKS, as optional fields of a talk and of its finding. Every one may be absent (every
// record written before them reads as before) and nothing here is a new kind, so an older build, which looks at none
// of them, still accepts a log that carries them. Only the fields named here are judged; any other field of an aim
// or an item is left alone, so a later build may add one without an older build refusing the record.
//   session.aim       what this lesson set out to practise: { focus: up to MAX_AIM_FOCUS weak-point keys, minutes: whole
//                     minutes, note?: short text, other?: short text }. `other` is the label of the free-key weak point
//                     (OTHER_KEY) the aim practises, since that key names no one thing: it is there when, and only when,
//                     `focus` holds OTHER_KEY (so at most one such point to an aim: `focus` names a key once)
//   session.homework  what the teacher gave in this talk: up to MAX_HOMEWORK_ITEMS of { task, replaces? }, `replaces` being
//                     the identity (view.mjs `homeworkOf`) of an earlier item this one takes the place of
//   finding.homework_given  the same, as settled after class: [{ task, line, replaces? }], `line` the teacher's line of the
//                     finding's own talk that gave it (a line number as a quote's `line` is one); one item per line
//   finding.aim_result  { result: one of AIM_RESULTS, line?: the student's line that shows it }
//   finding.went_on    the same result and line for the second unit, when the lesson went on
//   finding.homework_marks  [{ of: an item's identity, state: one of HOMEWORK_MARKS, line: the student's line that shows it }]
//   finding.mood_note   one short text: the student's mood in this talk, for the next lesson
//   finding.criteria   [{ criterion: a key the lesson's track declares, label, level: one of CRITERION_LEVELS, text, line }]: a track whose
//                     lesson is judged on named criteria (ladder `lesson.criteria`). `text` is the student's own sentence on `line`
//                     (a line of the finding's own talk that holds it); `not_assessed` has neither, and no number is ever kept
//   finding.weak_point_answer  { key, label? (only for other), answer: slip or gap, line: the student's line }
// That a `line` names a real line of the right speaker is the proof's (analysis.mjs `proofOf`), as for a quote.
// (A closed set is built from its words, so a word that is a value and not a refusal code is not listed twice.)
const closedSet = words => Object.freeze(Object.fromEntries(words.map(w => [w, w])));
export const AIM_RESULTS = closedSet(['met', 'partly', 'not_reached', 'not_checkable']);
export const HOMEWORK_MARKS = closedSet(['done', 'not_done']);
export const WEAK_POINT_ANSWERS = closedSet(['slip', 'gap']);
// A plain level word for one criterion of a lesson: never a number (design-lingyu-teacher.md, 2026-12-15). `not_assessed` is what code
// writes for a criterion the talk's text cannot show (a ladder's `sound: true`, such as pronunciation), never a word the model picks.
export const CRITERION_LEVELS = closedSet(['starting', 'developing', 'secure', 'strong', 'not_assessed']);
export const MAX_CRITERIA = 8;
export const MAX_AIM_FOCUS = 3;
export const MAX_HOMEWORK_ITEMS = 3;
export const MAX_SHORT_TEXT = 160; // a task, an aim's note, an aim's other label, a mood note
// The one key that is not a kind of weak point: a weak point that fits no declared entry and carries its own free label. What
// that means for grouping and proof is weaknesses.mjs's; it is named here because an aim may point at one (`aim.other`).
export const OTHER_KEY = 'other';
const isOneOf = (set, x) => typeof x === 'string' && Object.prototype.hasOwnProperty.call(set, x);
const isShortText = x => isText(x) && x.length <= MAX_SHORT_TEXT;
const isLineNumber = x => isInt(x, 1, 100000);
// Aim extensions (including unit) are opaque here: an older build must accept and retain them.
const isAim = x => isObject(x) && isListOf(x.focus, isKey) && x.focus.length <= MAX_AIM_FOCUS && isInt(x.minutes, 1, 1440)
  && (!('note' in x) || isShortText(x.note)) && ('other' in x ? isShortText(x.other) && x.focus.includes(OTHER_KEY) : !x.focus.includes(OTHER_KEY));
const isHomeworkItem = x => isObject(x) && isShortText(x.task) && (!('replaces' in x) || isText(x.replaces));
const isGivenItem = x => isHomeworkItem(x) && isLineNumber(x.line);
const isHomeworkList = (x, ok) => isListOf(x, ok) && x.length <= MAX_HOMEWORK_ITEMS;
const hasDistinctLines = list => new Set(list.map(i => i.line)).size === list.length;
const isAimResult = x => isObject(x) && isOneOf(AIM_RESULTS, x.result) && (!('line' in x) || isLineNumber(x.line));
const isMark = x => isObject(x) && isText(x.of) && isOneOf(HOMEWORK_MARKS, x.state) && isLineNumber(x.line);
const isWeakPointAnswer = x => isObject(x) && isKey(x.key) && (x.key === OTHER_KEY ? isShortText(x.label) : !('label' in x))
  && isOneOf(WEAK_POINT_ANSWERS, x.answer) && isLineNumber(x.line);
const isCriterion = x => isObject(x) && isKey(x.criterion) && isShortText(x.label) && isOneOf(CRITERION_LEVELS, x.level)
  && (x.level === CRITERION_LEVELS.not_assessed ? !('text' in x) && !('line' in x) : isText(x.text) && isLineNumber(x.line));
const hasGoodAimAndHomework = r => (!('aim' in r) || isAim(r.aim)) && (!('homework' in r) || isHomeworkList(r.homework, isHomeworkItem));
const hasGoodSettlement = r => (!('homework_given' in r) || (isHomeworkList(r.homework_given, isGivenItem) && hasDistinctLines(r.homework_given)))
  && (!('aim_result' in r) || isAimResult(r.aim_result)) && (!('went_on' in r) || isAimResult(r.went_on)) && (!('homework_marks' in r) || isListOf(r.homework_marks, isMark))
  && (!('mood_note' in r) || isShortText(r.mood_note)) && (!('weak_point_answer' in r) || isWeakPointAnswer(r.weak_point_answer))
  && (!('criteria' in r) || (isListOf(r.criteria, isCriterion) && r.criteria.length <= MAX_CRITERIA));

const hasGoodSource = l => !('src' in l) || (l.who === 'student' && isLineSource(l.src));
const isLine = l => isObject(l) && (l.who === 'student' || l.who === 'teacher') && typeof l.text === 'string' && hasGoodSource(l);
// A quote shows a mistake only when `better` (the sentence as it should have been said) differs from
// `text`. Two judges, both here:
//  - `hasCorrection` is the floor a STORED record is held to: some difference. An older log still reads.
//  - `showsCorrection` is what a NEW answer must meet (acceptAnalysis asks it): the words differ, not only
//    spacing, case or punctuation (a spoken sentence has none of those to correct).
export const hasCorrection = (text, better) => isText(text) && isText(better) && text.trim() !== better.trim();
// The text as bare words: lower case, every run of anything but letters and digits one space.
export const bareWords = text => String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// The text with every space and mark taken out (dont, don't and don t are one; so are alot and a lot).
export const squashed = text => String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
export const showsCorrection = (text, better) => hasCorrection(text, better) && squashed(text) !== squashed(better);
const isQuote = q => isObject(q) && isText(q.session) && isInt(q.line, 1, 100000) && hasCorrection(q.text, q.better);
const isWeakness = w => isObject(w) && isKey(w.key) && isText(w.label) && isListOf(w.quotes, isQuote) && w.quotes.length >= MIN_QUOTES;
const isFoundWord = w => isObject(w) && isText(w.text) && isText(w.meaning) && isInt(w.line, 1, 100000);
// An item of the default plan (view.mjs): no record, so no label.
export const lessonPlanItem = minutes => ({ kind: 'lesson', minutes });
const isPlanItem = i => isObject(i) && isKey(i.kind) && isText(i.label) && isMinutes(i.minutes);
// Plan weekday: 1 = Monday ... 7 = Sunday (ISO numbering), each day at most once.
const isPlanDay = d => isObject(d) && isInt(d.day, 1, 7) && isListOf(d.items, isPlanItem);
const hasDistinctDays = week => new Set(week.map(d => d.day)).size === week.length;
// A plan must keep its own promise: no day holds more minutes than `minutes_per_day`, and no more
// days carry items than `days_per_week` (a day with no items is a rest day, as `week()` counts it).
// Decided here, once; the door adds no second rule.
const dayMinutes = d => d.items.reduce((n, i) => n + i.minutes, 0);
const isPlanShape = r => isMinutes(r.minutes_per_day) && r.minutes_per_day > 0 && isInt(r.days_per_week, 1, 7)
  && isListOf(r.focus, isKey) && isListOf(r.week, isPlanDay) && hasDistinctDays(r.week) && isText(r.why);
function planFault(r) {
  if (r.week.some(d => dayMinutes(d) > r.minutes_per_day)) return 'plan_day_over_minutes';
  return r.week.filter(d => d.items.length > 0).length > r.days_per_week ? 'plan_too_many_days' : null;
}

// A plan as it is declared: its own fields, each day's `day` and `items`, each item's `kind`, `label` and
// `minutes`. A part that is not the shape it should be is left as it is, for the validator to refuse.
const pick = (from, names) => Object.fromEntries(names.filter(n => n in from).map(n => [n, from[n]]));
const keepPlanItem = i => (isObject(i) ? pick(i, ['kind', 'label', 'minutes']) : i);
const keepPlanDay = d => (isObject(d) ? { ...pick(d, ['day']), ...(Array.isArray(d.items) ? { items: d.items.map(keepPlanItem) } : pick(d, ['items'])) } : d);
function keepPlanFields(fields) {
  const own = pick(fields, ['minutes_per_day', 'days_per_week', 'focus', 'why']);
  return { ...own, ...('week' in fields ? { week: Array.isArray(fields.week) ? fields.week.map(keepPlanDay) : fields.week } : {}) };
}

const hasGoodFields = r => isKey(r.language) && isText(r.scene) && isTime(r.started) && isMinutes(r.minutes) && isListOf(r.lines, isLine)
  && (!('partial' in r) || r.partial === true);

// A VALUE OF A CLOSED SET THIS BUILD DOES NOT KNOW. A newer build may add a word to LINE_SOURCES, AIM_RESULTS or
// HOMEWORK_MARKS; a record that carries it is not wrong, it is ahead of this build. Each kind that holds such a set says,
// in `tolerate`, how to read its record with every unknown word of the set put as a known one; `heldReason` (below) holds
// the record when only that makes it acceptable. A new closed set in a record is declared here, in its kind's `tolerate`.
const isFutureWord = (set, x) => isKey(x) && !isOneOf(set, x);
const knownSource = l => (isObject(l) && isFutureWord(LINE_SOURCES, l.src) ? { ...l, src: LINE_SOURCES.typed } : l);
const knownAimResult = a => (isObject(a) && isFutureWord(AIM_RESULTS, a.result) ? { ...a, result: AIM_RESULTS.met } : a);
const knownCriterion = c => (isObject(c) && isFutureWord(CRITERION_LEVELS, c.level) ? { criterion: c.criterion, label: c.label, level: CRITERION_LEVELS.not_assessed } : c);
const knownMark = m => (isObject(m) && isFutureWord(HOMEWORK_MARKS, m.state) ? { ...m, state: HOMEWORK_MARKS.done } : m);
const knownSettlementValues = r => ({
  ...r,
  ...('aim_result' in r ? { aim_result: knownAimResult(r.aim_result) } : {}),
  ...('went_on' in r ? { went_on: knownAimResult(r.went_on) } : {}),
  ...('weak_point_answer' in r ? { weak_point_answer: isObject(r.weak_point_answer) && isFutureWord(WEAK_POINT_ANSWERS, r.weak_point_answer.answer) ? { ...r.weak_point_answer, answer: WEAK_POINT_ANSWERS.gap } : r.weak_point_answer } : {}),
  ...(Array.isArray(r.homework_marks) ? { homework_marks: r.homework_marks.map(knownMark) } : {}),
  ...(Array.isArray(r.criteria) ? { criteria: r.criteria.map(knownCriterion) } : {}),
});

// kind -> required fields + a validator for the whole record (+ optionally `fault`, a finer reason
// code for a record `valid` refused). Adding a kind adds a row here.
export const kinds = Object.freeze({
  fact: {
    required: ['key', 'value'],
    valid: r => isKey(r.key) && r.value !== null && r.value !== undefined,
  },
  session: {
    required: ['language', 'scene', 'started', 'minutes', 'lines'],
    // A student line may carry `src` (LINE_SOURCES above): where its words came from.
    // `partial: true` (only ever true, or absent) says the chat lost its earlier rows before the talk
    // was read, so these lines are the ones that could still be read, not the whole talk.
    // `usage` (USAGE_TOKENS above) may be there, once, on a live talk's record: what the voice service counted.
    // `aim` and `homework` (above) may be there: what the lesson set out to practise, what the teacher gave.
    valid: r => hasGoodFields(r) && hasGoodUsage(r) && hasGoodAimAndHomework(r),
    tolerate: r => (Array.isArray(r.lines) ? { ...r, lines: r.lines.map(knownSource) } : r),
    // A record whose only fault is its usage says so, so the page can end the talk again without it.
    fault: r => (hasGoodFields(r) && !hasGoodUsage(r) ? 'bad_usage' : null),
  },
  finding: {
    required: ['session', 'level', 'strengths', 'weaknesses', 'words'],
    // `say` is the teacher's own paragraph about this finding. A record may lack it (old logs, the
    // fixtures); when it is there it is text. That the DOOR requires it is the door's rule (apply.mjs).
    // `homework_given`, `aim_result`, `homework_marks` and `mood_note` (above) may be there: how the talk went
    // against the aim and the homework, settled after class. A record may lack them.
    // `tips` are sentences that were fine as said but have a more standard form (the answer's own
    // `tips` list, checked in analysis.mjs): quotes like a weakness's, never a weak point. A record may lack them.
    valid: r => isText(r.session) && isObject(r.level) && isText(r.level.low) && isText(r.level.high)
      && isListOf(r.strengths, isText) && isListOf(r.weaknesses, isWeakness) && isListOf(r.words, isFoundWord)
      && (!('say' in r) || isText(r.say)) && (!('tips' in r) || isListOf(r.tips, isQuote)) && hasGoodSettlement(r),
    tolerate: knownSettlementValues,
  },
  objection: {
    required: ['finding', 'what'],
    valid: r => isText(r.finding) && isText(r.what),
  },
  plan: {
    required: ['minutes_per_day', 'days_per_week', 'focus', 'week', 'why'],
    // Only the declared fields are kept (`make` applies this before it judges): whatever else a caller put
    // in a plan, at any depth, is not stored.
    keep: keepPlanFields,
    valid: r => isPlanShape(r) && !planFault(r),
    // A finer reason than `invalid_fields`, so the teacher can fix her plan.
    fault: r => (isPlanShape(r) ? planFault(r) : null),
  },
  agreed: {
    required: ['plan'],
    valid: r => isText(r.plan),
  },
  word: {
    required: ['language', 'text', 'meaning', 'from_session'],
    valid: r => isKey(r.language) && isText(r.text) && isText(r.meaning) && isText(r.from_session),
  },
  review: {
    required: ['word', 'ok'],
    valid: r => isText(r.word) && typeof r.ok === 'boolean' && (!('done' in r) || r.done === true),
  },
  // The student takes back a record (a word, a finding) or a whole talk. `target` is a record id.
  retract: {
    required: ['target'],
    valid: r => isText(r.target),
  },
});

const hasKind = kind => Object.prototype.hasOwnProperty.call(kinds, kind);

// What every record must be, whatever its kind: an object with an id, a device and a time. A record that is not even this is
// garbage (never held). A code, or null.
function envelopeProblem(r) {
  if (!isObject(r)) return 'not_an_object';
  if (!isText(r.id)) return 'bad_id';
  if (!isText(r.device)) return 'bad_device';
  return isTime(r.at) ? null : 'bad_time';
}

// Why a record is not acceptable, or null when it is. One judge for `make` and `merge`.
export function problem(r) {
  const bad = envelopeProblem(r);
  if (bad) return bad;
  if (typeof r.kind !== 'string' || !hasKind(r.kind)) return 'unknown_kind';
  const spec = kinds[r.kind];
  const missing = spec.required.find(k => !(k in r));
  if (missing) return 'missing_field:' + missing;
  if (spec.valid(r)) return null;
  return (spec.fault && spec.fault(r)) || 'invalid_fields';
}

// THE ONE PLACE that says a record is AHEAD of this build rather than wrong (a person's devices may run different builds,
// and a newer one writes what an older one cannot read). Its answer, or null:
//   unknown_kind    a well-formed record (id, device, time, a kind of up to MAX_KIND_CHARS characters) of a kind this build has no row for
//   unknown_value   a record of a known kind that `problem` refuses ONLY because a closed set holds a word this build does not
//                   know (`tolerate` of its kind: with those words read as known, the record is acceptable)
// Anything else `problem` refuses is garbage and null here. A held record is never a record of the log: `take` (apply.mjs) keeps
// it beside the log and asks again at every sync, and it joins the log when `problem` accepts it.
export const MAX_KIND_CHARS = 64;
export function heldReason(r) {
  if (envelopeProblem(r)) return null;
  if (!isText(r.kind) || r.kind.length > MAX_KIND_CHARS) return null;
  if (!hasKind(r.kind)) return 'unknown_kind';
  const spec = kinds[r.kind];
  if (!spec.tolerate || problem(r) === null) return null;
  return problem(spec.tolerate(r)) === null ? 'unknown_value' : null;
}

const clone = x => JSON.parse(JSON.stringify(x));
function deepFreeze(x) {
  if (x !== null && typeof x === 'object') {
    Object.keys(x).forEach(k => deepFreeze(x[k]));
    Object.freeze(x);
  }
  return x;
}

// The only constructor of a record. `now` (ISO time, millisecond width, Z) and `id` come from the
// caller, so this file never reads a clock or a random source.
export function make(kind, fields, { device, now, id } = {}) {
  if (!isObject(fields)) throw new TypeError('make: fields must be an object');
  const reserved = RESERVED.find(k => k in fields);
  if (reserved) throw new TypeError('make: fields may not set ' + reserved);
  const keep = hasKind(kind) ? kinds[kind].keep : null;
  const record = clone({ ...(keep ? keep(fields) : fields), id, kind, at: now, device });
  const why = problem(record);
  if (why) throw new TypeError('make ' + kind + ': ' + why);
  return deepFreeze(record);
}

// Same content however the keys were ordered: lets two devices compare a record by value.
export function canonical(x) {
  if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
  if (x !== null && typeof x === 'object') {
    return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}';
  }
  return JSON.stringify(x);
}

// Plain `<`, never localeCompare: the order must be the same in every runtime and locale.
// Two copies of one id (a conflict) tie on time and id: their canonical text breaks it, so the order is total.
const byTimeThenId = (x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : x.id < y.id ? -1 : x.id > y.id ? 1 : canonical(x) < canonical(y) ? -1 : canonical(x) > canonical(y) ? 1 : 0);

// Every quote a finding holds: its weak points' and its tips'.
const findingQuotes = f => f.weaknesses.flatMap(w => w.quotes).concat(f.tips || []);

// Is this record taken back? Decided HERE and nowhere else (views read the merged log):
// - a record whose id a `retract` names;
// - a `finding` or a `word` that came from a talk a `retract` names (the talk's own sentences
//   live in the talk, its findings quote them, its words were cut from them);
// - a `finding` of ANOTHER talk that quotes a line of such a talk (a copy of the sentence), as a
//   weak point's quote or as a tip.
// A `retract` is never dropped, not even by another retract: the marker is what keeps a record
// that arrives late from another device out, and that must not depend on the order of merging.
function isTakenBack(r, targets) {
  if (r.kind === 'retract') return false;
  if (targets.has(r.id)) return true;
  if (r.kind === 'finding') return targets.has(r.session) || findingQuotes(r).some(q => targets.has(q.session));
  if (r.kind === 'word') return targets.has(r.from_session);
  return false;
}

// Union by `id`, then drop what a `retract` names; sorted by (at, id). Commutative, associative,
// idempotent: the retracts of the union decide, and every retract survives every merge.
// The same id with other content (a bug on some device) must not make the whole log unreadable, and
// must not depend on which copies met first. Decided BEFORE any retract is read, so every grouping of
// the same copies gives the same log:
//  - of a record's copies the one whose canonical text sorts first is the record;
//  - copies of a retract with other targets all stay: a marker is never lost, and each one still counts.
// (One corner is not order-free: two copies of one id of which a retract takes back only one, by what
// it quotes rather than by its id.)
export function merge(a, b) {
  const all = a.concat(b);
  for (const r of all) {
    const why = problem(r);
    if (why) throw new TypeError('merge: bad record ' + String(r && r.id) + ': ' + why);
  }
  const winners = new Map();
  for (const r of all) {
    const key = r.kind === 'retract' ? r.id + '\u0000' + canonical(r) : r.id;
    const known = winners.get(key);
    if (!known || (known !== r && canonical(r) < canonical(known))) winners.set(key, r);
  }
  const kept = Array.from(winners.values());
  const targets = new Set(kept.filter(r => r.kind === 'retract').map(r => r.target));
  return kept
    .filter(r => !isTakenBack(r, targets))
    .map(r => (Object.isFrozen(r) ? r : deepFreeze(clone(r))))
    .sort(byTimeThenId);
}
