// analysis.mjs — what the teacher may CLAIM about a student, enforced by code, not by the prompt.
//
// `analysisRequest` asks an ordinary (non-live) model to analyse one talk. `acceptAnalysis`
// is the only door its answer passes: a weakness is kept only with real quotes of the student,
// a level only on the language's scale, a word only if it is in the talk.
//
// Runs unchanged in node and JavaScriptCore: no `node:` import, no clock.
import { MIN_QUOTES, isKey, merge } from './records.mjs';
import { scales, MAX_LEVEL_SPAN } from './scales.mjs';

const MAX_WORD_LENGTH = 40; // a "word" is a word or a short phrase, never a whole sentence
const KNOWN_QUOTES_SHOWN = 3;

const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const isText = x => typeof x === 'string' && x.trim().length > 0;

const quoteSchema = {
  type: 'object',
  properties: {
    session: { type: 'string', description: 'id of the session the line is from' },
    line: { type: 'integer', minimum: 1, description: 'line number, counting from 1' },
    text: { type: 'string', description: 'the student line, word for word' },
  },
  required: ['session', 'line', 'text'],
};

export const analysisSchema = {
  type: 'object',
  properties: {
    level: {
      type: 'object',
      properties: { low: { type: 'string' }, high: { type: 'string' } },
      required: ['low', 'high'],
    },
    strengths: { type: 'array', items: { type: 'string' } },
    weaknesses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'stable snake_case id; reuse a known key when it is the same weakness' },
          label: { type: 'string' },
          quotes: { type: 'array', minItems: MIN_QUOTES, items: quoteSchema },
        },
        required: ['key', 'label', 'quotes'],
      },
    },
    words: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          meaning: { type: 'string' },
          line: { type: 'integer', minimum: 1 },
        },
        required: ['text', 'meaning', 'line'],
      },
    },
  },
  required: ['level', 'strengths', 'weaknesses', 'words'],
};

// ---- the request ----------------------------------------------------------------------------
function knownAbout(session, known) {
  const view = known || {};
  const level = view.level ? view.level[session.language] : null;
  const weaknesses = (view.weaknesses || [])
    .filter(w => w.language === session.language)
    .map(w => ({ key: w.key, label: w.label, quotes: w.quotes.slice(-KNOWN_QUOTES_SHOWN) }));
  return { facts: view.facts || {}, level: level || null, weaknesses };
}

// `session` is a session record; `known` is the output of `view(...)` (or nothing yet).
export function analysisRequest(session, known) {
  const scale = scales[session.language] || [];
  const numbered = session.lines.map((l, i) => (i + 1) + '. ' + (l.who === 'student' ? 'STUDENT' : 'TEACHER') + ': ' + l.text);
  const instruction = [
    'You analyse one spoken lesson of a language student. Use only the evidence below.',
    'Language: ' + session.language + '. Level scale, lowest first: ' + scale.join(', ') + '.',
    'Session id: ' + session.id + '. Line numbers count from 1.',
    '',
    numbered.join('\n'),
    '',
    'Already known about this student (JSON): ' + JSON.stringify(knownAbout(session, known)),
    '',
    'Rules. Your answer is checked by code and anything that fails is dropped.',
    '- level: low and high from the scale, low not above high, at most ' + MAX_LEVEL_SPAN + ' steps apart.',
    '- weaknesses: each needs at least ' + MIN_QUOTES + ' quotes. A quote is a STUDENT line copied word for word,',
    '  with its session id and line number. Teacher lines and your own corrections are not quotes.',
    '  You may cite a known quote again by its session id and line number.',
    '- words: new words worth learning, each with the line number where it appears in this session.',
    'Answer with one JSON object of the given shape and nothing else.',
  ].join('\n');
  return { instruction, schema: analysisSchema };
}

// ---- the acceptance rule --------------------------------------------------------------------
function parse(json) {
  if (typeof json !== 'string') return json;
  try {
    return JSON.parse(json);
  } catch (e) {
    return undefined;
  }
}

const isLetter = c => /[\p{L}\p{N}]/u.test(c) && !/\p{Script=Han}/u.test(c);

// Is `text` in `line` as a word or phrase (not inside a longer word)? Case does not matter.
function appearsIn(line, text) {
  const hay = line.toLowerCase();
  const needle = text.trim().toLowerCase();
  if (!needle) return false;
  for (let from = hay.indexOf(needle); from >= 0; from = hay.indexOf(needle, from + 1)) {
    const before = from > 0 ? hay[from - 1] : '';
    const after = hay[from + needle.length] || '';
    const cutLeft = before && isLetter(before) && isLetter(needle[0]);
    const cutRight = after && isLetter(after) && isLetter(needle[needle.length - 1]);
    if (!cutLeft && !cutRight) return true;
  }
  return false;
}

// The session a quote may come from: this one, or an earlier one of the same language.
function sourceOf(id, session, records) {
  if (id === session.id) return session;
  const found = records.find(r => r.kind === 'session' && r.id === id);
  return found && found.language === session.language && found.started < session.started ? found : null;
}

// Why a quote is not a real student line, or null when it is.
function quoteFault(q, session, records) {
  if (!isObject(q) || !isText(q.session) || !Number.isInteger(q.line) || typeof q.text !== 'string') return 'quote_bad_shape';
  const source = sourceOf(q.session, session, records);
  if (!source) return 'quote_unknown_session';
  const line = q.line >= 1 ? source.lines[q.line - 1] : undefined;
  if (!line) return 'quote_line_missing';
  if (line.who !== 'student') return 'quote_teacher_line';
  if (line.text.trim() === q.text.trim() && q.text.trim()) return null;
  const spoken = source.lines.filter(l => l.text.trim() === q.text.trim());
  if (spoken.some(l => l.who === 'teacher')) return 'quote_teacher_line';
  return spoken.length ? 'quote_wrong_line' : 'quote_not_said';
}

function checkLevel(level, scale) {
  if (!isObject(level)) return 'level_bad_shape';
  const low = scale.indexOf(level.low);
  const high = scale.indexOf(level.high);
  if (low < 0 || high < 0) return 'level_off_scale';
  if (low > high) return 'level_reversed';
  return high - low > MAX_LEVEL_SPAN ? 'level_too_wide' : null;
}

function checkWeakness(w, path, session, records, rejected) {
  if (!isObject(w) || !isKey(w.key) ||!isText(w.label) || !Array.isArray(w.quotes)) {
    rejected.push({ path, why: 'weakness_bad_shape' });
    return null;
  }
  const quotes = [];
  const placed = new Set();
  w.quotes.forEach((q, j) => {
    const quotePath = path + '.quotes.' + j;
    const fault = quoteFault(q, session, records);
    if (fault) return rejected.push({ path: quotePath, why: fault });
    const place = q.session + '#' + q.line;
    if (placed.has(place)) return rejected.push({ path: quotePath, why: 'quote_duplicate' });
    placed.add(place);
    const source = sourceOf(q.session, session, records);
    quotes.push({ session: q.session, line: q.line, text: source.lines[q.line - 1].text.trim() });
  });
  if (quotes.length < MIN_QUOTES) {
    rejected.push({ path, why: 'weakness_too_few_quotes' });
    return null;
  }
  return { key: w.key, label: w.label, quotes };
}

function checkWeaknesses(list, session, records, rejected) {
  const kept = [];
  const keys = new Set();
  list.forEach((w, i) => {
    const path = 'weaknesses.' + i;
    const weakness = checkWeakness(w, path, session, records, rejected);
    if (!weakness) return;
    if (keys.has(weakness.key)) return rejected.push({ path, why: 'weakness_duplicate_key' });
    keys.add(weakness.key);
    kept.push(weakness);
  });
  return kept;
}

function checkWords(list, session, rejected) {
  const kept = [];
  const seen = new Set();
  list.forEach((w, i) => {
    const path = 'words.' + i;
    const shaped = isObject(w) && isText(w.text) && w.text.trim().length <= MAX_WORD_LENGTH && isText(w.meaning) && Number.isInteger(w.line);
    if (!shaped) return rejected.push({ path, why: 'word_bad_shape' });
    const line = w.line >= 1 ? session.lines[w.line - 1] : undefined;
    if (!line || !appearsIn(line.text, w.text)) return rejected.push({ path, why: 'word_not_in_line' });
    const same = w.text.trim().toLowerCase();
    if (seen.has(same)) return rejected.push({ path, why: 'word_duplicate' });
    seen.add(same);
    kept.push({ text: w.text.trim(), meaning: w.meaning.trim(), line: w.line });
  });
  return kept;
}

function checkStrengths(list, rejected) {
  const kept = [];
  list.forEach((s, i) => {
    if (isText(s)) kept.push(s.trim());
    else rejected.push({ path: 'strengths.' + i, why: 'strength_bad_shape' });
  });
  return kept;
}

// `json`: the model's answer (an object, or its JSON text). `session`: the session record it is
// about. `records`: the log, where earlier sessions may be quoted from (a talk the student has
// taken back is not in it: `merge` drops it, so its sentences cannot be quoted again).
// Result: `{finding}` when nothing was dropped; `{finding, rejected}` when parts were dropped
// (the rest is kept); `{rejected}` when no usable finding exists. `finding` holds the fields for
// `make('finding', ...)`. Each rejection is `{path, why}` with `why` a short code.
export function acceptAnalysis(json, session, records) {
  const answer = parse(json);
  if (!isObject(answer)) return { rejected: [{ path: '', why: 'answer_not_an_object' }] };
  const scale = scales[session.language];
  if (!scale) return { rejected: [{ path: 'level', why: 'language_has_no_scale' }] };
  const fatal = [];
  const levelFault = checkLevel(answer.level, scale);
  if (levelFault) fatal.push({ path: 'level', why: levelFault });
  for (const part of ['strengths', 'weaknesses', 'words']) {
    if (!Array.isArray(answer[part])) fatal.push({ path: part, why: part + '_bad_shape' });
  }
  if (fatal.length) return { rejected: fatal };

  const rejected = [];
  const live = merge([], records);
  const strengths = checkStrengths(answer.strengths, rejected);
  const weaknesses = checkWeaknesses(answer.weaknesses, session, live, rejected);
  const words = checkWords(answer.words, session, rejected);
  const finding = { session: session.id, level: { low: answer.level.low, high: answer.level.high }, strengths, weaknesses, words };
  return rejected.length ? { finding, rejected } : { finding };
}
