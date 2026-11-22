// records.mjs — the ONE place that knows what a log record is.
//
// The log is append-only. A record is `{id, kind, at, device, ...fields}`, never edited, never
// deleted; a change is a new record. This file holds the closed set of kinds (one table), the
// only constructor (`make`) and the only way two copies of a log become one (`merge`).
//
// Runs unchanged in node and JavaScriptCore: no `node:` import, no clock, no random source.
// The caller gives `make` the time and the id.

// Plain string order must equal time order, so `at` has one fixed width.
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
// Keys name a fact or a weakness; they are ids, not prose.
const KEY = /^[a-z][a-z0-9_]{0,63}$/;
const RESERVED = ['id', 'kind', 'at', 'device'];

// A weakness must be shown with at least this many quotes (decided here, used by analysis.mjs).
export const MIN_QUOTES = 2;

const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const isText = x => typeof x === 'string' && x.trim().length > 0;
export const isKey = x => typeof x === 'string' && KEY.test(x);
const isTime = x => typeof x === 'string' && ISO_TIME.test(x) && !Number.isNaN(Date.parse(x));
const isInt = (x, low, high) => Number.isInteger(x) && x >= low && x <= high;
const isMinutes = x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1440;
const isListOf = (x, ok) => Array.isArray(x) && x.every(ok);

const isLine = l => isObject(l) && (l.who === 'student' || l.who === 'teacher') && typeof l.text === 'string';
const isQuote = q => isObject(q) && isText(q.session) && isInt(q.line, 1, 100000) && isText(q.text);
const isWeakness = w => isObject(w) && isKey(w.key) && isText(w.label) && isListOf(w.quotes, isQuote) && w.quotes.length >= MIN_QUOTES;
const isFoundWord = w => isObject(w) && isText(w.text) && isText(w.meaning) && isInt(w.line, 1, 100000);
const isPlanItem = i => isObject(i) && isKey(i.kind) && isText(i.label) && isMinutes(i.minutes);
// Plan weekday: 1 = Monday ... 7 = Sunday (ISO numbering), each day at most once.
const isPlanDay = d => isObject(d) && isInt(d.day, 1, 7) && isListOf(d.items, isPlanItem);
const hasDistinctDays = week => new Set(week.map(d => d.day)).size === week.length;

// kind -> required fields + a validator for the whole record. Adding a kind adds a row here.
export const kinds = Object.freeze({
  fact: {
    required: ['key', 'value'],
    valid: r => isKey(r.key) && r.value !== null && r.value !== undefined,
  },
  session: {
    required: ['language', 'scene', 'started', 'minutes', 'lines'],
    valid: r => isKey(r.language) && isText(r.scene) && isTime(r.started) && isMinutes(r.minutes) && isListOf(r.lines, isLine),
  },
  finding: {
    required: ['session', 'level', 'strengths', 'weaknesses', 'words'],
    valid: r => isText(r.session) && isObject(r.level) && isText(r.level.low) && isText(r.level.high)
      && isListOf(r.strengths, isText) && isListOf(r.weaknesses, isWeakness) && isListOf(r.words, isFoundWord),
  },
  objection: {
    required: ['finding', 'what'],
    valid: r => isText(r.finding) && isText(r.what),
  },
  plan: {
    required: ['minutes_per_day', 'days_per_week', 'focus', 'week', 'why'],
    valid: r => isMinutes(r.minutes_per_day) && r.minutes_per_day > 0 && isInt(r.days_per_week, 1, 7)
      && isListOf(r.focus, isKey) && isListOf(r.week, isPlanDay) && hasDistinctDays(r.week) && isText(r.why),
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
    valid: r => isText(r.word) && typeof r.ok === 'boolean',
  },
});

const hasKind = kind => Object.prototype.hasOwnProperty.call(kinds, kind);

// Why a record is not acceptable, or null when it is. One judge for `make` and `merge`.
export function problem(r) {
  if (!isObject(r)) return 'not_an_object';
  if (!isText(r.id)) return 'bad_id';
  if (!isText(r.device)) return 'bad_device';
  if (!isTime(r.at)) return 'bad_time';
  if (typeof r.kind !== 'string' || !hasKind(r.kind)) return 'unknown_kind';
  const spec = kinds[r.kind];
  const missing = spec.required.find(k => !(k in r));
  if (missing) return 'missing_field:' + missing;
  return spec.valid(r) ? null : 'invalid_fields';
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
  const record = clone({ ...fields, id, kind, at: now, device });
  const why = problem(record);
  if (why) throw new TypeError('make ' + kind + ': ' + why);
  return deepFreeze(record);
}

// Same content however the keys were ordered: lets two devices compare a record by value.
function canonical(x) {
  if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
  if (x !== null && typeof x === 'object') {
    return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}';
  }
  return JSON.stringify(x);
}

// Plain `<`, never localeCompare: the order must be the same in every runtime and locale.
const byTimeThenId = (x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

// Union by `id`, sorted by (at, id). Commutative, associative, idempotent.
// A record that arrives twice must be identical; the same id with other content is an id
// collision (a bug on some device), so it throws instead of silently choosing one.
export function merge(a, b) {
  const byId = new Map();
  for (const r of a.concat(b)) {
    const why = problem(r);
    if (why) throw new TypeError('merge: bad record ' + String(r && r.id) + ': ' + why);
    const known = byId.get(r.id);
    if (!known) byId.set(r.id, Object.isFrozen(r) ? r : deepFreeze(clone(r)));
    else if (canonical(known) !== canonical(r)) throw new Error('merge: id collision ' + r.id);
  }
  return Array.from(byId.values()).sort(byTimeThenId);
}
