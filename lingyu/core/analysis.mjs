// analysis.mjs — what the teacher may CLAIM about a student, enforced by code, not by the prompt.
//
// `analysisRequest` asks an ordinary (non-live) model to analyse one talk. `parseReply` turns its
// answer text into JSON. `acceptAnalysis` is the only door the answer passes: a weakness is kept
// only with quotes the student really said (LOCATED by code, never trusted from the model), each
// with a correction and a grade; its key must be one the language declares; a level only on the
// language's scale; a word only if it is in the talk.
//
// TWO GRADES, decided here and nowhere else: a quote is `wrong` (a mistake) or `natural` (fine as
// said, a more standard form exists). Only `wrong` quotes make a weak point (at least MIN_QUOTES of
// them). A `natural` quote becomes a TIP on the finding; it is never counted toward a weak point.
//
// Runs unchanged in node and JavaScriptCore: no `node:` import, no clock.
import { MIN_QUOTES, hasCorrection, isKey, merge } from './records.mjs';
import { scales, MAX_LEVEL_SPAN } from './scales.mjs';
import { OTHER_KEY, isOtherKey, kindsOf, declaredKind } from './weaknesses.mjs';

const GRADE_WRONG = 'wrong';
const GRADE_NATURAL = 'natural';
const GRADES = [GRADE_WRONG, GRADE_NATURAL];

const MAX_WORD_LENGTH = 40; // a "word" is a word or a short phrase, never a whole sentence
const KNOWN_QUOTES_SHOWN = 3;

const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const isText = x => typeof x === 'string' && x.trim().length > 0;

// ---- the reply ------------------------------------------------------------------------------
// The text of a model's answer -> `{json}` (the parsed value) or `{not_json: true}`. A code fence
// around the JSON is stripped; nothing else is guessed. Retrying is the caller's job.
export function parseReply(text) {
  if (typeof text !== 'string') return { not_json: true };
  const fenced = text.trim().match(/^```[A-Za-z]*[ \t]*\r?\n([\s\S]*?)\r?\n?```$/);
  try {
    return { json: JSON.parse(fenced ? fenced[1] : text) };
  } catch (e) {
    return { not_json: true };
  }
}

// ---- the request ----------------------------------------------------------------------------
function quoteSchema() {
  return {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'the student\'s whole line, or one whole sentence of it, copied letter for letter, mistake and all' },
      better: { type: 'string', description: 'the same sentence as it should have been said, or in its more standard form; it must differ from text' },
      grade: { type: 'string', enum: GRADES, description: 'wrong: a mistake. natural: acceptable as said, but a more standard form exists' },
      session: { type: 'string', description: 'a hint: id of the session the line is from' },
      line: { type: 'integer', minimum: 1, description: 'a hint: line number, counting from 1' },
    },
    required: ['text', 'better', 'grade'],
  };
}

function schemaFor(language) {
  const keys = kindsOf(language).map(k => k.key).concat(OTHER_KEY);
  return {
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
            key: { type: 'string', enum: keys },
            label: { type: 'string', description: 'only for key other: what the weak point is' },
            quotes: { type: 'array', minItems: MIN_QUOTES, items: quoteSchema() },
          },
          required: ['key', 'quotes'],
        },
      },
      words: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            text: { type: 'string', description: 'exactly as spoken in that line' },
            meaning: { type: 'string' },
            line: { type: 'integer', minimum: 1 },
          },
          required: ['text', 'meaning', 'line'],
        },
      },
    },
    required: ['level', 'strengths', 'weaknesses', 'words'],
  };
}

function knownAbout(session, known) {
  const view = known || {};
  const level = view.level ? view.level[session.language] : null;
  const weaknesses = (view.weaknesses || [])
    .filter(w => w.language === session.language)
    .map(w => ({ key: w.key, label: w.label, quotes: w.quotes.slice(-KNOWN_QUOTES_SHOWN) }));
  return { facts: view.facts || {}, level: level || null, weaknesses };
}

// The language the word meanings are written in: the student's own (the `native_language` fact),
// else the one the caller names. With neither there is no honest answer, so this throws.
function meaningLanguage(known, options) {
  const fact = known && known.facts ? known.facts.native_language : undefined;
  if (isText(fact)) return fact.trim();
  if (options && isText(options.meaningLanguage)) return options.meaningLanguage.trim();
  throw new TypeError('analysisRequest: no native_language fact and no options.meaningLanguage');
}

// `session` is a session record; `known` is the output of `view(...)` (or nothing yet);
// `options.meaningLanguage` names the language for word meanings when `known` has no
// `native_language` fact.
export function analysisRequest(session, known, options) {
  const scale = scales[session.language] || [];
  const meanings = meaningLanguage(known, options);
  const numbered = session.lines.map((l, i) => (i + 1) + '. ' + (l.who === 'student' ? 'STUDENT' : 'TEACHER') + ': ' + l.text);
  const keyList = kindsOf(session.language).map(k => '- ' + k.key + ': ' + k.label);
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
    '- weaknesses: a weak point is a language mistake that a corrected sentence can show. Each needs at least ' + MIN_QUOTES + ' quotes graded ' + GRADE_WRONG + '.',
    '  A sentence that is simply fine is not a quote. A feeling (nervous, afraid) is not a weak point.',
    '  key: choose from this list only; the code writes the label:',
    keyList.join('\n'),
    '  - ' + OTHER_KEY + ': only when nothing above fits; then also give a label that says what the weak point is.',
    '- quotes: text is a STUDENT line, or one whole sentence of a STUDENT line, copied letter for letter, mistake and all.',
    '  Copy the student\'s words exactly: do not correct, shorten or paraphrase them. Teacher lines are not quotes.',
    '  better is the same sentence as it should have been said, or in its more standard form; it must differ from text.',
    '  grade is required on every quote, and is one of two:',
    '  - ' + GRADE_WRONG + ': a mistake; a native speaker would hear it as an error.',
    '  - ' + GRADE_NATURAL + ': acceptable as said, but a more standard or more natural form exists. Whatever a native speaker could say in casual talk is ' + GRADE_NATURAL + ' at most.',
    '  When unsure between the two, choose ' + GRADE_NATURAL + '. Only ' + GRADE_WRONG + ' quotes count toward a weak point; a ' + GRADE_NATURAL + ' quote is kept apart as a tip and never makes a weak point.',
    '  Give a ' + GRADE_NATURAL + ' quote inside the weaknesses list, under the key it is nearest to; if that weak point has no ' + GRADE_WRONG + ' quotes it is not kept, but its ' + GRADE_NATURAL + ' quotes still are.',
    '  session and line are only hints; the code finds the line itself. You may cite a known quote again.',
    '- words: new words worth learning, each written exactly as spoken in that line (no base form, no gaps),',
    '  with the line number where it appears in this session. Write each meaning in ' + meanings + '.',
    'Answer with one JSON object of the given shape and nothing else.',
  ].join('\n');
  return { instruction, schema: schemaFor(session.language) };
}

// ---- the acceptance rule --------------------------------------------------------------------
// An answer may arrive as an object, or as the text of one (a code fence is allowed).
function parse(json) {
  if (typeof json !== 'string') return json;
  return parseReply(json).json;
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

// ---- locating a quote --------------------------------------------------------------------------
// The model says WHAT the student said; the code finds WHERE. A quote is a student's whole line or
// one whole sentence of it. Sentences end at . ! ? 。！？ (an ASCII one only before a space or the
// end of the line, so 6.5 stays whole) and at the line's ends.
const isCjkEnd = c => c === '。' || c === '！' || c === '？';
const isEnd = c => c === '.' || c === '!' || c === '?' || isCjkEnd(c);
const isCloser = c => '"\'”’」』)）'.includes(c);

function sentencesOf(line) {
  const out = [];
  let from = 0;
  let i = 0;
  while (i < line.length) {
    if (!isEnd(line[i])) { i++; continue; }
    let j = i;
    let cjk = false;
    while (j < line.length && (isEnd(line[j]) || isCloser(line[j]))) { cjk = cjk || isCjkEnd(line[j]); j++; }
    if (cjk || j >= line.length || /\s/.test(line[j])) {
      out.push(line.slice(from, j).trim());
      from = j;
    }
    i = j;
  }
  out.push(line.slice(from).trim());
  return out.filter(Boolean);
}

const holds = (line, text) => line.trim() === text || sentencesOf(line).includes(text);

// Where a quote may come from: this talk, then earlier talks of the same language, newest first.
function sourcesFor(session, live) {
  const earlier = live
    .filter(r => r.kind === 'session' && r.language === session.language && r.id !== session.id && r.started < session.started)
    .sort((x, y) => (x.started < y.started ? 1 : x.started > y.started ? -1 : 0));
  return [session].concat(earlier);
}

// Every student line (of the allowed talks) that holds `text`, best match to the hints first.
// Order: hint session and line, hint session, hint line, then talk order and line order.
function studentPlaces(text, sources, hint) {
  const places = [];
  sources.forEach((source, order) => {
    source.lines.forEach((line, i) => {
      if (line.who !== 'student' || !holds(line.text, text)) return;
      const score = (source.id === hint.session ? 2 : 0) + (i + 1 === hint.line ? 1 : 0);
      places.push({ source, line: i + 1, score, order });
    });
  });
  return places.sort((x, y) => y.score - x.score || x.order - y.order || x.line - y.line);
}

// The place of a quote, its correction and its grade, or why it is refused: `{place, text, better, grade}` or `{fault}`.
function locateQuote(q, sources) {
  if (!isObject(q) || !isText(q.text)) return { fault: 'quote_bad_shape' };
  const text = q.text.trim();
  const hint = { session: typeof q.session === 'string' ? q.session : '', line: Number.isInteger(q.line) ? q.line : 0 };
  const places = studentPlaces(text, sources, hint);
  if (!places.length) {
    const teacher = sources.some(source => source.lines.some(l => l.who === 'teacher' && holds(l.text, text)));
    return { fault: teacher ? 'quote_teacher_line' : 'quote_not_said' };
  }
  if (!GRADES.includes(q.grade)) return { fault: 'no_grade' };
  if (!hasCorrection(text, q.better)) return { fault: 'no_correction' };
  return { place: places[0], text, better: q.better.trim(), grade: q.grade };
}

function checkLevel(level, scale) {
  if (!isObject(level)) return 'level_bad_shape';
  const low = scale.indexOf(level.low);
  const high = scale.indexOf(level.high);
  if (low < 0 || high < 0) return 'level_off_scale';
  if (low > high) return 'level_reversed';
  return high - low > MAX_LEVEL_SPAN ? 'level_too_wide' : null;
}

// The label the student sees: the declared one, or the model's own for the free key.
function labelFor(language, w) {
  const declared = declaredKind(language, w.key);
  return declared ? declared.label : isOtherKey(w.key) && isText(w.label) ? w.label.trim() : null;
}

// One weak point of the answer: `{weakness, tips}`. `weakness` is null when it is refused; its
// `natural` quotes are tips either way. `tipPlaces` (shared by the whole answer) holds the lines
// already given as tips, so a line is a tip once.
function checkWeakness(w, path, session, sources, rejected, tipPlaces) {
  if (!isObject(w) || !isKey(w.key) || !Array.isArray(w.quotes)) {
    rejected.push({ path, why: 'weakness_bad_shape' });
    return { weakness: null, tips: [] };
  }
  const label = labelFor(session.language, w);
  if (!label) {
    rejected.push({ path, why: isOtherKey(w.key) ? 'weakness_bad_shape' : 'unknown_key' });
    return { weakness: null, tips: [] };
  }
  const quotes = [];
  const tips = [];
  const placed = new Set();
  w.quotes.forEach((q, j) => {
    const quotePath = path + '.quotes.' + j;
    const found = locateQuote(q, sources);
    if (found.fault) return rejected.push({ path: quotePath, why: found.fault });
    const place = found.place.source.id + '#' + found.place.line;
    const quote = { session: found.place.source.id, line: found.place.line, text: found.text, better: found.better };
    const natural = found.grade === GRADE_NATURAL;
    const seen = natural ? tipPlaces : placed;
    if (seen.has(place)) return rejected.push({ path: quotePath, why: 'quote_duplicate' });
    seen.add(place);
    if (natural) tips.push({ path: quotePath, place, quote });
    else quotes.push(quote);
  });
  if (quotes.length >= MIN_QUOTES) return { weakness: { key: w.key, label, quotes }, tips };
  rejected.push({ path, why: !quotes.length && tips.length ? 'weakness_only_natural' : 'weakness_too_few_quotes' });
  return { weakness: null, tips };
}

// The kept weak points and the tips of the whole answer. A line that is a kept weak point's wrong
// quote is not also a tip: it is refused as `quote_duplicate`.
function checkWeaknesses(list, session, sources, rejected) {
  const kept = [];
  const keys = new Set();
  const tipPlaces = new Set();
  const offered = [];
  list.forEach((w, i) => {
    const path = 'weaknesses.' + i;
    const checked = checkWeakness(w, path, session, sources, rejected, tipPlaces);
    offered.push(...checked.tips);
    const weakness = checked.weakness;
    if (!weakness) return;
    // Weak points under the free key never share a key; every other key is kept once.
    if (!isOtherKey(weakness.key) && keys.has(weakness.key)) return rejected.push({ path, why: 'weakness_duplicate_key' });
    keys.add(weakness.key);
    kept.push(weakness);
  });
  const wrongPlaces = new Set(kept.flatMap(w => w.quotes.map(q => q.session + '#' + q.line)));
  const tips = [];
  for (const tip of offered) {
    if (wrongPlaces.has(tip.place)) rejected.push({ path: tip.path, why: 'quote_duplicate' });
    else tips.push(tip.quote);
  }
  return { weaknesses: kept, tips };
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
  const { weaknesses, tips } = checkWeaknesses(answer.weaknesses, session, sourcesFor(session, live), rejected);
  const words = checkWords(answer.words, session, rejected);
  const finding = { session: session.id, level: { low: answer.level.low, high: answer.level.high }, strengths, weaknesses, tips, words };
  return rejected.length ? { finding, rejected } : { finding };
}
