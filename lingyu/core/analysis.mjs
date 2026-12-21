// analysis.mjs — what the teacher may CLAIM about a student, enforced by code, not by the prompt.
//
// `analysisRequest` asks an ordinary (non-live) model to analyse one talk. `parseReply` turns its
// answer text into JSON. `acceptAnalysis` is the only door the answer passes: a weakness is kept
// only with quotes the student really said (LOCATED by code, never trusted from the model), each
// with a correction; its key must be one the language declares; a level only on the language's
// scale; a word only if it is in the talk.
//
// THE SHAPE OF THE ANSWER decides what is a mistake and what is only less standard, by POSITION:
// a quote inside `weaknesses` belongs to a weak point whose key declares its nature (weaknesses.mjs:
// a `mistake` needs 2 quotes that are wrong as said, a `habit` 3 lines that are fine alone). A
// sentence that is fine as said but has a more standard form goes in the top-level `tips` list; it
// never counts toward a weak point, and a line that is a weak point's quote is not also a tip.
//
// Runs unchanged in node and JavaScriptCore: no `node:` import, no clock.
import { MIN_QUOTES, showsCorrection, squashed, isKey, merge, isVerbatim, isHeardNothing, AIM_RESULTS, HOMEWORK_MARKS, WEAK_POINT_ANSWERS, CRITERION_LEVELS, MAX_HOMEWORK_ITEMS, MAX_SHORT_TEXT } from './records.mjs';
import { scales, MAX_LEVEL_SPAN, isWrittenIn } from './scales.mjs';
import { unsaidSpans } from './say.mjs';
import { OTHER_KEY, isOtherKey, isHabit, kindsOf, declaredKind, quotesNeeded, quotesNeededByNature } from './weaknesses.mjs';

const MAX_WORD_LENGTH = 40; // a "word" is a word or a short phrase, never a whole sentence
const DRILL_MARK = '[drill]'; // a student line that answers a drill, not their own speech (isDrillAnswer)
const NOT_HEARD_MARK = '[no words]'; // a student line the recogniser made up from its own context: no one said it (records.mjs isHeardNothing)
const NOT_VERBATIM_MARK = '[transcribed]'; // a student line whose words a recogniser wrote that is not known to keep them as said (records.mjs isVerbatim)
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
      better: { type: 'string', description: 'the same sentence corrected (mistake key), or a fuller way to say it (habit key); it must differ from text' },
      session: { type: 'string', description: 'a hint: id of the session the line is from' },
      line: { type: 'integer', minimum: 1, description: 'a hint: line number, counting from 1' },
    },
    required: ['text', 'better'],
  };
}

function tipSchema() {
  return {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'a student sentence that is fine as said, copied letter for letter' },
      better: { type: 'string', description: 'the more standard or more natural form of the same sentence; it must differ from text' },
    },
    required: ['text', 'better'],
  };
}

// The criteria card's part of the shape, only for a lesson that lists criteria (settlementRules says which): any other request is as it was.
function criteriaSchema() {
  return {
    criteria: {
      type: 'array',
      description: 'one item for each listed criterion the talk shows, never a number',
      items: {
        type: 'object',
        properties: {
          criterion: { type: 'string', description: 'a key from the request\'s list of criteria' },
          level: { type: 'string', enum: RATED_LEVELS, description: 'a plain level word for this criterion in this talk' },
          text: { type: 'string', description: 'a STUDENT sentence of this talk that is your evidence, copied letter for letter' },
          line: { type: 'integer', minimum: 1, description: 'a hint: the number of the line it is in' },
        },
        required: ['criterion', 'level', 'text'],
      },
    },
  };
}

// The level words a model may give a criterion (`not_assessed` is written by code only).
const RATED_LEVELS = Object.keys(CRITERION_LEVELS).filter(word => word !== CRITERION_LEVELS.not_assessed);

// The parts of the answer that settle the lesson (aim_result, homework_given, homework_marks, mood_note): all optional, declared like
// `tips` (a property, never in `required`), so a review with none of them is as it always was. What each may claim is checkAimResult
// and the checks after it, below.
function settlementSchema() {
  return {
    aim_result: {
      type: 'object',
      properties: {
        result: { type: 'string', enum: Object.keys(AIM_RESULTS), description: 'whether the lesson\'s aim was reached; not_checkable when the talk gave no way to tell' },
        line: { type: 'integer', minimum: 1, description: 'the number of a STUDENT line of this talk that shows it' },
      },
      required: ['result'],
    },
    went_on: {
      type: 'object',
      properties: {
        result: { type: 'string', enum: Object.keys(AIM_RESULTS), description: 'whether the second unit was reached; not_checkable when the talk gave no way to tell' },
        line: { type: 'integer', minimum: 1, description: 'the number of a STUDENT line of this talk that shows it' },
      },
      required: ['result'],
    },
    homework_given: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          task: { type: 'string', description: 'the work the teacher gave for before the next lesson, at most ' + MAX_SHORT_TEXT + ' characters' },
          line: { type: 'integer', minimum: 1, description: 'the number of the TEACHER line that gave it; one task to a line' },
          replaces: { type: 'string', description: 'only when it takes the place of an open item listed in the request: that item\'s id' },
        },
        required: ['task', 'line'],
      },
    },
    homework_marks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          of: { type: 'string', description: 'the id of an open item listed in the request, exactly as written' },
          state: { type: 'string', enum: Object.keys(HOMEWORK_MARKS) },
          line: { type: 'integer', minimum: 1, description: 'the number of the STUDENT line where they said or showed it' },
        },
        required: ['of', 'state', 'line'],
      },
    },
    mood_note: { type: 'string', description: 'how the student seemed in this talk, in a few words, only when something showed' },
    weak_point_answer: {
      type: 'object', properties: {
        key: { type: 'string' }, label: { type: 'string' },
        answer: { type: 'string', enum: Object.keys(WEAK_POINT_ANSWERS) }, line: { type: 'integer', minimum: 1 },
      }, required: ['key', 'answer', 'line'],
    },
  };
}

function schemaFor(language, settlement) {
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
      tips: { type: 'array', items: tipSchema(), description: 'sentences that are fine as said but have a more standard form; never mistakes' },
      ...settlementSchema(),
      ...(Array.isArray(settlement?.criteria) && settlement.criteria.length ? criteriaSchema() : {}),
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

// ---- settling the lesson: the aim, the homework, the mood ------------------------------------------------
// What the lesson set out to do, and the homework still open from earlier talks, are FACTS the request hands the model
// (`settlement`, view.mjs `settlementFor`); what it may claim about them is decided below, by code.
const aimLabel = (session, known, key, aim) => {
  if (isOtherKey(key)) return isText(aim.other) ? aim.other : key;
  const seen = ((known && known.weaknesses) || []).find(w => w.language === session.language && w.key === key);
  const declared = declaredKind(session.language, key);
  return seen ? seen.label : declared ? declared.label : key;
};
// Does the aim practise a MISTAKE (a key whose claim is that something was said wrong)? Its result `met` then needs a line the
// words of which are the student's own as said (checkAimResult).
const aimIsAMistake = session => Boolean(session.aim) && session.aim.focus.some(key => claimsAMistake(session.language, key));

// A track whose lessons are judged on named criteria (the ladder's `lesson.criteria`, handed over by apply.mjs) asks for a card of them.
// What a criterion may claim is checkCriteria, below: its level is a word, its evidence a sentence the student said in this talk.
function criteriaRules(criteria) {
  if (!Array.isArray(criteria) || !criteria.length) return []; // no criteria listed: the request is as it always was
  const rated = criteria.filter(c => !c.sound);
  return ['  criteria: this lesson is judged on these criteria, each given by its key: ' + rated.map(c => c.key + ' (' + c.label + ')').join('; ')
    + '. For each one the STUDENT\'s words in this talk can show, give criterion (its key), level (one of ' + RATED_LEVELS.join(', ') + '; a plain word, never a number or a band score) and text, '
    + 'one whole STUDENT sentence of this talk, copied letter for letter, that shows that level: the code finds it, and a criterion whose sentence is not the student\'s is dropped. '
    + 'Leave out a criterion the talk gives no sentence for; never guess.'
    + (criteria.some(c => c.sound) ? ' ' + criteria.filter(c => c.sound).map(c => c.label).join(', ') + ' needs the sound of the voice, which these words do not carry: leave it out (the code marks it not assessed).' : '')
    + (criteria.some(c => c.verbatim) ? ' A line marked ' + NOT_VERBATIM_MARK + ' may have had its grammar repaired by a recogniser: it is never the evidence of ' + criteria.filter(c => c.verbatim).map(c => c.label).join(', ') + '.' : '')];
}

// What the unit teaches, as facts for the review: its rule and its common slips (the course's ladder: point.rule, point.slips), so the
// slip this unit is about can be named from the student's words. Facts only; what may be claimed is decided by the gate.
function unitFacts(card) {
  const { rule, slips } = card.point;
  const facts = [];
  if (isText(rule)) facts.push('  The unit\'s rule: ' + rule);
  const listed = (Array.isArray(slips) ? slips : []).filter(slip => isText(slip.said) && isText(slip.better));
  if (listed.length) facts.push('  The unit\'s common slips (said -> better): ' + listed.map(slip => '"' + slip.said + '" -> "' + slip.better + '"').join('; '));
  return facts;
}

function settlementRules(session, known, settlement) {
  const aim = session.aim || null;
  const open = settlement && Array.isArray(settlement.open_homework) ? settlement.open_homework : [];
  const lines = ['- Settling the lesson (the parts below are optional; leave out what the talk does not show, never guess; any part the code cannot support is left out and the rest stands):'];
  if (aim) {
    const focus = aim.focus.map(key => aimLabel(session, known, key, aim)).join('; ');
    const card = settlement?.unit;
    const target = card ? card.can_do + ' (point: ' + card.point.name + ')' : focus || 'a subject of the student\'s own';
    lines.push('  aim_result: this lesson\'s aim was to practise ' + target + ' for about ' + aim.minutes + ' minutes'
      + (isText(aim.note) ? ' (the student\'s own subject: "' + aim.note + '")' : '') + '. Say whether it was reached: result is one of '
      + Object.keys(AIM_RESULTS).join(', ') + ' (not_checkable: the talk gave no way to tell); line is the number of a STUDENT line that shows it.');
    if (card) lines.push(...unitFacts(card));
    if (aimIsAMistake(session)) lines.push('  This aim practises a mistake: met needs a STUDENT line that shows it said right, one not marked ' + NOT_VERBATIM_MARK + ' (a recogniser may have repaired it); with none, the result is not_checkable.');
    if (aim.then && settlement?.then) {
      const next = settlement.then;
      lines.push('  went_on: the second unit was ' + next.can_do + ' (point: ' + next.point.name + '). Give its result and the number of a STUDENT line showing it only when the teacher said the student already has the first point and taught the second one in this talk. Then aim_result is about the FIRST unit and is met when the student\'s own lines show it. Otherwise leave went_on out.');
    }
  } else {
    lines.push('  aim_result: this lesson had no aim: leave it out.');
  }
  if (open.length) {
    lines.push('  homework_marks: the homework still open from earlier talks is below; mark only these, each by its id exactly as written, state ' + Object.keys(HOMEWORK_MARKS).join(' or ')
      + ', line the number of the STUDENT line where they said or showed it. Mark an item only when this talk checked it.');
    for (const item of open) lines.push('    ' + item.id + ' (given ' + item.given_on + '): ' + item.task);
  } else {
    lines.push('  homework_marks: no earlier homework is open: leave it out.');
  }
  lines.push('  homework_given: the work the TEACHER gave the student in this talk to do before the next lesson, at most ' + MAX_HOMEWORK_ITEMS + ' items, each task up to ' + MAX_SHORT_TEXT
    + ' characters and line the number of the TEACHER line that gave it (one task to a line); replaces only to name an open item above that it takes the place of. Leave it out when none was given.');
  lines.push('  mood_note: how the student seemed in this talk (tired, keen, frustrated), up to ' + MAX_SHORT_TEXT + ' characters, only when something showed.');
  lines.push(...criteriaRules(settlement?.criteria));
  const weak = settlement?.weak_point;
  if (weak && !weak.asked) lines.push('  weak_point_answer: the reviewed weak point is ' + JSON.stringify({ key: weak.key, label: weak.label, said: weak.quote.text }) + '. When the teacher asked whether it was a slip of the tongue or something the student is unsure of, and the STUDENT answered, give its key (and label only for other), answer slip or gap, and the number of the STUDENT line that says so; otherwise leave it out. Never guess from how well they speak.');
  return lines;
}

// The request in three pieces, so that a long talk can be shown in parts: the opening (what the task is),
// the numbered lines, and what is known and the rules. `session` is a session record; `known` is the output
// of `view(...)` (or nothing yet); `options.meaningLanguage` names the language for word meanings when
// `known` has no `native_language` fact.
function requestPieces(session, known, options) {
  const scale = scales[session.language] || [];
  const meanings = meaningLanguage(known, options);
  // A line a recogniser wrote that is not known to keep the words as said (a voice service's, or a device's own) is marked, and only
  // then is the rule about it said: a typed talk's request is as before.
  const repaired = l => l.who === 'student' && !isVerbatim(l);
  const drilled = (l, i) => l.who === 'student' && isDrillAnswer(session.lines, i);
  // A line no one said keeps its number and shows no words (records.mjs isHeardNothing).
  const numbered = session.lines.map((l, i) => (i + 1) + '. ' + (isHeardNothing(l) ? 'STUDENT ' + NOT_HEARD_MARK + ':'
    : (l.who === 'student' ? 'STUDENT' : 'TEACHER') + (repaired(l) ? ' ' + NOT_VERBATIM_MARK : '') + (drilled(l, i) ? ' ' + DRILL_MARK : '') + ': ' + l.text));
  const notHeardRule = session.lines.some(isHeardNothing)
    ? ['- A line marked ' + NOT_HEARD_MARK + ' is a recording with no speech in it: nothing of it is the student\'s, so no quote, word or line number names it.']
    : [];
  const drillRule = session.lines.some(drilled)
    ? ['- A line marked ' + DRILL_MARK + ' answers a drill (it gives back the teacher\'s own words): it is never the quote of a habit. It may be a quote of a mistake, a tip or a word.']
    : [];
  const verbatimRule = session.lines.some(repaired)
    ? ['- A line marked ' + NOT_VERBATIM_MARK + ' was written by a speech recogniser (a voice service, or a device\'s own): it may have repaired the student\'s grammar, so it is never',
      '  the quote of a mistake. It may be a quote of a habit, a tip or a word.']
    : [];
  const keyList = kindsOf(session.language).map(k => '    - ' + k.key + ': ' + k.label + ' (' + k.nature + ')');
  const needs = quotesNeededByNature();
  const opening = [
    'You analyse one spoken lesson of a language student. Use only the evidence below.',
    'Language: ' + session.language + '. Level scale, lowest first: ' + scale.join(', ') + '.',
    'Session id: ' + session.id + '. Line numbers count from 1.',
  ].join('\n');
  const rules = [
    'Already known about this student (JSON): ' + JSON.stringify(knownAbout(session, known)),
    '',
    'Rules. Your answer is checked by code and anything that fails is dropped.',
    '- level: low and high from the scale, low not above high, at most ' + MAX_LEVEL_SPAN + ' steps apart.',
    '- weaknesses: a weak point is a pattern in the student\'s speech that sentences can show. key: choose from this list only;',
    '  the code writes the label. Each key has a nature, in brackets:',
    keyList.join('\n'),
    '    - ' + OTHER_KEY + ': only when nothing above fits; then also give a label that says what the weak point is. Its nature is mistake.',
    '  A key whose nature is mistake: every quote is a sentence that is wrong as said, one a native speaker would hear as an error;',
    '  better is that sentence corrected. It needs at least ' + needs.mistake + ' quotes. A sentence that a native speaker could say in casual talk is never a quote here.',
    '  A key whose nature is habit: every quote is fine by itself and the pattern is the weak point (answers too short to carry the talk,',
    '  the same few words again and again); better is a fuller or richer way to say the same. It needs at least ' + needs.habit + ' quotes, from different lines.',
    '  A sentence that is simply fine and shows no pattern is not a quote. A feeling (nervous, afraid) is not a weak point.',
    '- quotes: text is a STUDENT line, or one whole sentence of a STUDENT line, copied letter for letter, mistake and all.',
    '  Copy the student\'s words exactly: do not correct, shorten or paraphrase them. Keep their fillers and repeats too ("Uh,", "is is"):',
    '  a sentence copied without them is not found. Teacher lines are not quotes.',
    '  better must differ from text in its words, not only in spacing, case or punctuation. session and line are only hints; the code finds the line itself. You may cite a known quote again.',
    ...verbatimRule,
    ...drillRule,
    ...notHeardRule,
    '  Every weak point needs at least one quote from THIS session. A sentence is the evidence of one weak point only, and a line of the',
    '  other language than the talk is no evidence. Quotes of a habit must be different sentences.',
    '- tips: a list at the top of the answer, apart from weaknesses. A tip is a student sentence that is fine as said, but a more standard',
    '  or more natural form exists; text is copied the same way, better is that form. A tip is never a mistake and never makes a weak point.',
    '  When unsure whether a sentence is wrong or only less standard, make it a tip. Give few tips: only sentences worth a note.',
    '  A sentence that is a quote of a weak point is not also a tip (another sentence of the same line may be). A key never goes in tips and a tip never goes in weaknesses.',
    '- words: words and short phrases for this student\'s review cards, from lines of either speaker: what the teacher taught or used that they',
    '  did not have yet, what they were looking for and could not say until it was given, and a good word they reached for and are still learning.',
    '  A phrase people really say is worth more than a rare word. Three to eight when the talk holds them, none when it does not; never a name,',
    '  never a word far below their level, never one of their mistakes. Each is written exactly as spoken in that line (no base form, no gaps),',
    '  with the line number where it appears in this session. Write each meaning in ' + meanings + '.',
    ...settlementRules(session, known, options && options.settlement),
    'Answer with one JSON object of the given shape and nothing else.',
  ].join('\n');
  return { opening, numbered, rules, schema: schemaFor(session.language, options && options.settlement) };
}

// The whole request, for a talk that fits in one reply.
export function analysisRequest(session, known, options) {
  const { opening, numbered, rules, schema } = requestPieces(session, known, options);
  return { instruction: [opening, '', numbered.join('\n'), '', rules].join('\n'), schema };
}

// The request in parts, each no more than `maxBytes` once written as the JSON of a reply (`measure(text)` is the
// size the caller counts a text at; the core knows no bytes). A talk that fits is ONE part, the same as
// analysisRequest. A longer one is cut between lines: part 1 holds the opening, what is known and the rules,
// the schema and the first lines; each later part holds the next lines, numbered as in the talk. A line too
// long for a part of its own is cut, and says so. Returns `[{ instruction, schema? }]` (the schema only in part 1).
const NOTE_SPARE = 700; // room for the note that tells her the talk comes in parts, and for the reply's own keys
const LINE_CUT = ' [line cut]';
export function analysisRequestParts(session, known, options, { measure, maxBytes }) {
  const { opening, numbered, rules, schema } = requestPieces(session, known, options);
  const whole = [opening, '', numbered.join('\n'), '', rules].join('\n');
  if (measure(whole) + measure(JSON.stringify(schema)) + NOTE_SPARE <= maxBytes) return [{ instruction: whole, schema }];
  const first = measure(opening + '\n\n' + rules) + measure(JSON.stringify(schema)) + NOTE_SPARE;
  const later = NOTE_SPARE;
  const parts = [[]];
  let room = maxBytes - first;
  if (room <= 0) { parts.push([]); room = maxBytes - later; } // the opening alone fills the first part: the lines start in the next
  for (let line of numbered) {
    if (measure(line + '\n') > room && parts[parts.length - 1].length) {
      parts.push([]);
      room = maxBytes - later;
    }
    if (measure(line + '\n') > room) line = cutToFit(line, room, measure);
    parts[parts.length - 1].push(line);
    room -= measure(line + '\n');
  }
  const note = n => 'This talk is long, so it comes in ' + n + ' parts: call Analyse again with part=2, 3 and so on to read the rest, and answer with Finding only after the last part.';
  return parts.map((lines, i) => {
    const text = i === 0
      ? [opening, '', note(parts.length), '', rules, '', 'Lines, part 1 of ' + parts.length + ':', lines.join('\n')].join('\n')
      : ['Session ' + session.id + ', lines, part ' + (i + 1) + ' of ' + parts.length + ':', lines.join('\n')].join('\n');
    return i === 0 ? { instruction: text, schema } : { instruction: text };
  });
}

// `line` cut so that it and its cut mark take no more than `room` by `measure` (never inside a character).
function cutToFit(line, room, measure) {
  let low = 0;
  let high = line.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (measure(line.slice(0, mid) + LINE_CUT + '\n') <= room) low = mid;
    else high = mid - 1;
  }
  const kept = line.slice(0, low);
  const safe = /[\ud800-\udbff]$/.test(kept) ? kept.slice(0, -1) : kept; // not in the middle of a surrogate pair
  return safe + LINE_CUT;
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

// ---- which line may carry which claim ------------------------------------------------------------
// THE ONE DECISION, asked by the gate (locateQuote) and where a finding is read (proofOf): may this student line be
// quoted for this claim? A MISTAKE says the student said something wrong, so its line must be the student's words as
// said; a speech recogniser's text (a voice service's, the phone's, the Mac's: records.mjs LINE_SOURCES) repairs grammar, so a
// mistake quoted from one is refused. A habit, a tip or a word is about what was said, not about a slip, and may stand on any line.
// `mistake`: is the claim a mistake? The fault code, or null.
export const verbatimFault = (line, mistake) => (mistake && !isVerbatim(line) ? 'spoken_not_verbatim' : null);
// Is a quote of this weak point a claim of a mistake? Every nature but habit is (the free key, a key nobody declared).
const claimsAMistake = (language, key) => !isHabit(language, key);

// ---- drills ----------------------------------------------------------------------------------------
// A drill answer is the student doing what the teacher just told them to say (repeat, swap a word, say it again), not their own
// speech: "answers too short" quoted from drills judges the exercise. THE ONE RULE, asked by the request's mark (requestPieces)
// and by the gate (drillFault): the student line at `index` answers a drill when what the TEACHER said just before it puts no question
// (no ? or ？), or when the student's words are inside one of her lines (case and punctuation ignored). What she said just before is
// her run of lines in a row: the voice service cuts one turn into lines ("Have you ever been in a…" after a whole question), so a
// ? anywhere in the run is a question asked. The run ends at the nearest teacher line before it, past other student lines. No teacher
// line before it: their own speech. Word-overlap ratios were tried on a real class and failed to tell the two apart.
// A word list of a line: lower case, English short forms said in full (I've = I have), punctuation a break; Chinese and Japanese go
// by the character.
const SHORT_FORMS = [[/n['’]t\b/g, ' not'], [/['’]ve\b/g, ' have'], [/['’]re\b/g, ' are'], [/['’]m\b/g, ' am'], [/['’]ll\b/g, ' will'], [/['’]d\b/g, ' would'], [/['’]s\b/g, ' is']];
const wordsOf = text => SHORT_FORMS.reduce((t, [form, full]) => t.replace(form, full), text.toLowerCase()).replace(/['’]/g, '').replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu, ' $& ')
  .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// Her lines just before a student line: the voice service cuts one turn of hers into several lines, so the whole run counts.
function herRunBefore(lines, index) {
  let end = index - 1;
  while (end >= 0 && lines[end].who !== 'teacher') end--;
  let start = end;
  while (start > 0 && lines[start - 1].who === 'teacher') start--;
  return end < 0 ? [] : lines.slice(start, end + 1);
}
const DRILL_WORDS = 3;
const DRILL_SHARE = 0.8; // measured on the 2026-12-18 class: repeats, the swap and spot-the-mistake 0.83–1; free answers 0.6 at most
// A drill answer gives back her words: a repeat, a swap, a re-say, a mistake spotted. When this share of the student's words was
// said by her just before, the line is a drill answer and not their own speech. Her asking a question or not decides nothing: a cue
// card ("Tell me about a place…") asks none, and its answer is the freest speech of a lesson.
export function isDrillAnswer(lines, index) {
  if (lines[index]?.who !== 'student') return false;
  const said = wordsOf(lines[index].text);
  if (said.length < DRILL_WORDS) return false; // a short answer ("去过。", "Yes, I have.") echoes her question's words: it is their own
  const hers = new Set(herRunBefore(lines, index).flatMap(l => wordsOf(l.text)));
  return said.filter(w => hers.has(w)).length / said.length >= DRILL_SHARE;
}
// A habit quoted from a drill answer is refused (a mistake, a tip or a word may stand on one). The fault code, or null.
// Asked by the gate only: a finding already kept is not unproven when it is read again (see quoteIsReal).
const drillFault = (lines, index, habit) => (habit && isDrillAnswer(lines, index) ? 'quote_drill_answer' : null);

// ---- evidence, judged again where a finding is read ----------------------------------------------
// A finding that came from another device, or was spoken, is not taken on trust: wherever it is READ (view.mjs)
// every quote must be a line of the talk it names, by the test the gate above uses (a student's line that holds
// the text, `holds`). `proof` says what became of it. A quote naming a talk that has not arrived waits: it is
// neither shown nor called false, and it is judged when the talk comes. One false quote makes the finding
// `unproven`, whether or not another quote waits. `sessions`: a Map of talk id -> session record.
export const PROOF = Object.freeze({ proven: 1, waits: 2, unproven: 3 });

// Every quote of a finding with the key of its weak point (a tip has none: it is never a mistake).
const quotesOfFinding = f => f.weaknesses.flatMap(w => w.quotes.map(q => ({ q, key: w.key }))).concat((f.tips || []).map(q => ({ q, key: null })));

// A quote is real when a student's line holds it and the line may carry its claim (verbatimFault). Not drillFault: that is the
// gate's alone, so a finding kept before it existed is still read as proven.
function quoteIsReal({ q, key }, session) {
  const line = Number.isInteger(q.line) ? session.lines[q.line - 1] : undefined;
  if (!line || line.who !== 'student' || isHeardNothing(line) || !holds(line.text, String(q.text).trim())) return false;
  return !verbatimFault(line, key !== null && claimsAMistake(session.language, key));
}

// The lines a finding names in its OWN talk besides its quotes (records.mjs: homework_given, aim_result, homework_marks, criteria):
// each must be a line of that talk spoken by the one the claim needs: the teacher gave the homework, the student's line
// shows the aim reached or the homework done or not. A criterion also keeps the sentence it stands on, and the line must still hold it.
const ownLinesOf = f => (f.homework_given || []).map(h => ({ line: h.line, who: 'teacher' }))
  .concat(f.aim_result && 'line' in f.aim_result ? [{ line: f.aim_result.line, who: 'student' }] : [])
  .concat(f.went_on && 'line' in f.went_on ? [{ line: f.went_on.line, who: 'student' }] : [])
  .concat((f.homework_marks || []).map(m => ({ line: m.line, who: 'student' })))
  .concat(f.weak_point_answer ? [{ line: f.weak_point_answer.line, who: 'student' }] : [])
  .concat((f.criteria || []).filter(c => c.level !== CRITERION_LEVELS.not_assessed).map(c => ({ line: c.line, who: 'student', text: c.text })));

export function proofOf(finding, sessions) {
  let waits = false;
  const own = ownLinesOf(finding);
  const talk = sessions.get(finding.session);
  if (own.length && !talk) waits = true;
  else if (own.some(({ line, who, text }) => !talk.lines[line - 1] || talk.lines[line - 1].who !== who || isHeardNothing(talk.lines[line - 1]) || (text !== undefined && !holds(talk.lines[line - 1].text, text)))) return PROOF.unproven;
  for (const quote of quotesOfFinding(finding)) {
    const session = sessions.get(quote.q.session);
    if (!session) waits = true;
    else if (!quoteIsReal(quote, session)) return PROOF.unproven;
  }
  return waits ? PROOF.waits : PROOF.proven;
}

export const proven = (finding, sessions) => proofOf(finding, sessions) === PROOF.proven;

// The sentences of a line that a quote covers, by number: all of them for the whole line, else the
// one sentence it is. This is what "a sentence counts once" means: two quotes (or a quote and a tip)
// may share a line, never a sentence.
function coverOf(line, text) {
  const sentences = sentencesOf(line);
  return line.trim() === text ? sentences.map((_, i) => i) : [sentences.indexOf(text)];
}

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
      if (line.who !== 'student' || isHeardNothing(line) || !holds(line.text, text)) return;
      const score = (source.id === hint.session ? 2 : 0) + (i + 1 === hint.line ? 1 : 0);
      places.push({ source, line: i + 1, score, order });
    });
  });
  return places.sort((x, y) => y.score - x.score || x.order - y.order || x.line - y.line);
}

// The place of a quote or a tip and its correction, or why it is refused: `{place, text, better}` or `{fault}`.
// A quote is evidence about the talk's language only if it is written in it (scales.mjs isWrittenIn).
// `mistake`: a mistake needs a line that may carry one (verbatimFault); `habit`: a habit needs a line that is no drill answer
// (drillFault). The same sentence said elsewhere in the talk is taken; found only on a line that cannot carry it, it is refused.
function locateQuote(q, sources, language, mistake, habit) {
  if (!isObject(q) || !isText(q.text)) return { fault: 'quote_bad_shape' };
  const text = q.text.trim();
  if (!isWrittenIn(language, text)) return { fault: 'quote_wrong_language' };
  const hint = { session: typeof q.session === 'string' ? q.session : '', line: Number.isInteger(q.line) ? q.line : 0 };
  const said = studentPlaces(text, sources, hint);
  if (!said.length) {
    const teacher = sources.some(source => source.lines.some(l => l.who === 'teacher' && holds(l.text, text)));
    return { fault: teacher ? 'quote_teacher_line' : 'quote_not_said' };
  }
  const faultAt = p => verbatimFault(p.source.lines[p.line - 1], mistake) || drillFault(p.source.lines, p.line - 1, habit);
  const places = said.filter(p => !faultAt(p));
  if (!places.length) return { fault: faultAt(said[0]) };
  if (!showsCorrection(text, q.better)) return { fault: 'no_correction' };
  return { place: places[0], text, better: q.better.trim() };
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

// A located quote as the finding keeps it, with the sentences it covers (`session#line#sentence`).
function placed(found) {
  const { source, line } = found.place;
  const cells = coverOf(source.lines[line - 1].text, found.text).map(i => source.id + '#' + line + '#' + i);
  return { cells, quote: { session: source.id, line, text: found.text, better: found.better } };
}

// Take these sentences for one quote or tip; false (and nothing taken) when any is already taken.
function claim(taken, cells) {
  if (cells.some(c => taken.has(c))) return false;
  cells.forEach(c => taken.add(c));
  return true;
}

// The sentences a kept quote covers, found again from the talks it may come from.
function cellsOfQuote(q, sources) {
  const source = sources.find(s => s.id === q.session);
  return placed({ place: { source, line: q.line }, text: q.text }).cells;
}

// One weak point of the answer, or null when it is refused. Its quotes are kept when the key's
// nature is met (weaknesses.mjs: how many quotes it needs), and:
//  - a habit's quotes are different sentences (the same line said three times is one piece of evidence);
//  - at least one quote is from the talk being judged (earlier talks may add to it, never make it);
//  - a sentence supports ONE weak point of an answer: `claimed` holds the sentences (`session#line#n`) the
//    weak points kept so far took, and a later weak point may not quote them (the first to claim a sentence
//    keeps it; a weak point that is not kept claims nothing). Two sentences of one line may serve two
//    weak points; a whole-line quote covers every sentence of its line.
function checkWeakness(w, path, session, sources, rejected, claimed) {
  if (!isObject(w) || !isKey(w.key) || !Array.isArray(w.quotes)) {
    rejected.push({ path, why: 'weakness_bad_shape' });
    return null;
  }
  const label = labelFor(session.language, w);
  if (!label) {
    rejected.push({ path, why: isOtherKey(w.key) ? 'weakness_bad_shape' : 'unknown_key' });
    return null;
  }
  const distinct = isHabit(session.language, w.key);
  const quotes = [];
  const taking = [];
  const seen = new Set();
  const said = new Set();
  w.quotes.forEach((q, j) => {
    const quotePath = path + '.quotes.' + j;
    const found = locateQuote(q, sources, session.language, claimsAMistake(session.language, w.key), distinct); // distinct: a habit
    if (found.fault) return rejected.push({ path: quotePath, why: found.fault });
    const at = placed(found);
    // Inside one weak point a LINE counts once: two sentences of one line are not two pieces of evidence.
    const lineKey = at.quote.session + '#' + at.quote.line;
    if (seen.has(lineKey)) return rejected.push({ path: quotePath, why: 'quote_duplicate' });
    if (at.cells.some(cell => claimed.has(cell))) return rejected.push({ path: quotePath, why: 'quote_other_weakness' });
    if (distinct && said.has(squashed(at.quote.text))) return rejected.push({ path: quotePath, why: 'quote_duplicate' });
    seen.add(lineKey);
    said.add(squashed(at.quote.text));
    quotes.push(at.quote);
    taking.push(...at.cells);
  });
  if (quotes.length < quotesNeeded(session.language, w.key)) {
    rejected.push({ path, why: 'weakness_too_few_quotes' });
    return null;
  }
  if (!quotes.some(q => q.session === session.id)) {
    rejected.push({ path, why: 'weakness_not_in_this_talk' });
    return null;
  }
  taking.forEach(cell => claimed.add(cell));
  return { key: w.key, label, quotes };
}

// The kept weak points of the answer.
function checkWeaknesses(list, session, sources, rejected) {
  const kept = [];
  const keys = new Set();
  const claimed = new Set();
  list.forEach((w, i) => {
    const path = 'weaknesses.' + i;
    // A key kept once: a second weak point of the same key is refused before it can claim a line.
    if (isObject(w) && !isOtherKey(w.key) && keys.has(w.key)) return rejected.push({ path, why: 'weakness_duplicate_key' });
    const weakness = checkWeakness(w, path, session, sources, rejected, claimed);
    if (!weakness) return;
    keys.add(weakness.key);
    kept.push(weakness);
  });
  return kept;
}

// The tips of the answer (the key may be left out; if it is there it must be a list). A tip is fine as
// said: it needs `better` like a quote does, and its sentence is given once. A sentence that is a kept
// weak point's quote is not also a tip: the weak point wins. Another sentence of the same line may be.
function checkTips(list, session, sources, kept, rejected) {
  if (list === undefined) return []; // no `tips` in the answer: no tips
  if (!Array.isArray(list)) {
    rejected.push({ path: 'tips', why: 'tips_bad_shape' });
    return [];
  }
  const taken = new Set(kept.flatMap(w => w.quotes.flatMap(q => cellsOfQuote(q, sources))));
  const tips = [];
  list.forEach((t, i) => {
    const path = 'tips.' + i;
    const found = locateQuote(t, sources, session.language, false, false); // a tip is never a mistake, and it may stand on a drill line
    if (found.fault) return rejected.push({ path, why: found.fault });
    const at = placed(found);
    if (!claim(taken, at.cells)) return rejected.push({ path, why: 'quote_duplicate' });
    tips.push(at.quote);
  });
  return tips;
}

function checkWords(list, session, rejected) {
  const kept = [];
  const seen = new Set();
  list.forEach((w, i) => {
    const path = 'words.' + i;
    const shaped = isObject(w) && isText(w.text) && w.text.trim().length <= MAX_WORD_LENGTH && isText(w.meaning) && Number.isInteger(w.line);
    if (!shaped) return rejected.push({ path, why: 'word_bad_shape' });
    const line = w.line >= 1 ? session.lines[w.line - 1] : undefined;
    if (!line || isHeardNothing(line) || !appearsIn(line.text, w.text)) return rejected.push({ path, why: 'word_not_in_line' });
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

// ---- the settlement of the lesson ---------------------------------------------------------------------------
// aim_result, homework_given, homework_marks and mood_note are CLAIMS about the talk, and each is held to the evidence like a
// quote: a line it names must be a line of THIS talk spoken by the one the claim needs (records.mjs says which). A claim that
// fails is DROPPED from the finding, with its code in `rejected`, and the rest of the answer stands: the review is never lost
// for a settlement part (apply.mjs does not spend a try on one: FREE_PARTS). The one decision that is not a drop: `met` for an
// aim that practises a mistake needs a student line that is verbatim (records.mjs isVerbatim), else the result is `not_checkable`.
export const SETTLEMENT_PARTS = Object.freeze(['aim_result', 'homework_given', 'homework_marks', 'mood_note', 'weak_point_answer', 'went_on', 'criteria']);
const isOneOf = (set, x) => typeof x === 'string' && Object.prototype.hasOwnProperty.call(set, x);
const isLineNumber = x => Number.isInteger(x) && x >= 1;
const lineOf = (session, n) => (isLineNumber(n) ? session.lines[n - 1] : undefined);
const isLineBy = (session, n, who) => Boolean(lineOf(session, n)) && lineOf(session, n).who === who && !isHeardNothing(lineOf(session, n));
const isShort = x => isText(x) && x.trim().length <= MAX_SHORT_TEXT;

function checkAimResult(value, session, rejected) {
  const path = 'aim_result';
  const given = isObject(value) && value.line !== undefined && value.line !== null;
  if (!isObject(value) || !isOneOf(AIM_RESULTS, value.result) || (given && !isLineNumber(value.line))) return drop(rejected, path, 'aim_result_bad_shape');
  if (!session.aim) return drop(rejected, path, 'aim_result_no_aim');
  if (given && !isLineBy(session, value.line, 'student')) return drop(rejected, path, 'aim_result_line_not_student');
  if (value.result === AIM_RESULTS.met && aimIsAMistake(session) && !(given && verbatimFault(lineOf(session, value.line), true) === null)) {
    rejected.push({ path, why: 'aim_met_not_checkable' });
    return { result: AIM_RESULTS.not_checkable };
  }
  return given ? { result: value.result, line: value.line } : { result: value.result };
}

function checkWentOn(value, session, aimResult, rejected) {
  const path = 'went_on';
  const given = isObject(value) && value.line !== undefined && value.line !== null;
  if (!isObject(value) || !isOneOf(AIM_RESULTS, value.result) || (given && !isLineNumber(value.line))) return drop(rejected, path, 'went_on_bad_shape');
  if (!session.aim?.then) return drop(rejected, path, 'went_on_no_then');
  if (given && !isLineBy(session, value.line, 'student')) return drop(rejected, path, 'went_on_line_not_student');
  if (aimResult?.result !== AIM_RESULTS.met || !isLineBy(session, aimResult.line, 'student')) return drop(rejected, path, 'went_on_aim_not_met');
  return given ? { result: value.result, line: value.line } : { result: value.result };
}

function checkHomeworkItem(h, path, session, open, lines, rejected) {
  if (!isObject(h) || !isShort(h.task) || !isLineNumber(h.line)) return drop(rejected, path, 'homework_given_bad_shape');
  if (!isLineBy(session, h.line, 'teacher')) return drop(rejected, path, 'homework_line_not_teacher');
  if (lines.has(h.line)) return drop(rejected, path, 'homework_line_duplicate');
  const item = { task: h.task.trim(), line: h.line };
  if (h.replaces === undefined || h.replaces === null) return item;
  if (isText(h.replaces) && open.has(h.replaces.trim())) return { ...item, replaces: h.replaces.trim() };
  rejected.push({ path: path + '.replaces', why: 'homework_replaces_unknown' }); // the pointer is dropped; the work she gave stands
  return item;
}

function checkHomeworkGiven(list, session, open, rejected) {
  if (!Array.isArray(list)) return drop(rejected, 'homework_given', 'homework_given_bad_shape');
  const kept = [];
  const lines = new Set();
  list.forEach((h, i) => {
    const path = 'homework_given.' + i;
    if (kept.length >= MAX_HOMEWORK_ITEMS) return rejected.push({ path, why: 'homework_too_many' });
    const item = checkHomeworkItem(h, path, session, open, lines, rejected);
    if (!item) return;
    lines.add(item.line);
    kept.push(item);
  });
  return kept.length ? kept : undefined;
}

// A mark names an OPEN item of an EARLIER talk (`open`: view.mjs settlementFor), by its id, and the student's line that shows it.
function checkHomeworkMarks(list, session, open, rejected) {
  if (!Array.isArray(list)) return drop(rejected, 'homework_marks', 'homework_mark_bad_shape');
  const kept = [];
  const marked = new Set();
  list.forEach((m, i) => {
    const path = 'homework_marks.' + i;
    if (!isObject(m) || !isText(m.of) || !isOneOf(HOMEWORK_MARKS, m.state) || !isLineNumber(m.line)) return rejected.push({ path, why: 'homework_mark_bad_shape' });
    const of = m.of.trim();
    if (!open.has(of)) return rejected.push({ path, why: 'homework_mark_unknown_item' });
    if (!isLineBy(session, m.line, 'student')) return rejected.push({ path, why: 'homework_mark_line_not_student' });
    if (marked.has(of)) return rejected.push({ path, why: 'homework_mark_duplicate' });
    marked.add(of);
    kept.push({ of, state: m.state, line: m.line });
  });
  return kept.length ? kept : undefined;
}

function checkWeakPointAnswer(value, session, weak, rejected) {
  const path = 'weak_point_answer';
  if (!isObject(value) || !isKey(value.key) || !isOneOf(WEAK_POINT_ANSWERS, value.answer) || !isLineNumber(value.line)
    || (isOtherKey(value.key) ? !isShort(value.label) : 'label' in value)) return drop(rejected, path, 'weak_point_answer_bad_shape');
  if (!weak || weak.asked || value.key !== weak.key || (isOtherKey(value.key) && value.label !== weak.label)) return drop(rejected, path, 'weak_point_answer_wrong_point');
  if (!isLineBy(session, value.line, 'student')) return drop(rejected, path, 'weak_point_answer_line_not_student');
  return { key: value.key, ...(isOtherKey(value.key) ? { label: value.label } : {}), answer: value.answer, line: value.line };
}

// THE CRITERIA CARD of a track whose lesson is judged on criteria (`declared`: the ladder's `lesson.criteria`, as apply.mjs hands it over,
// `[{key, label, sound?, verbatim?}]`). Each criterion the model rates is kept with a plain level word and the student's own sentence,
// FOUND by code in a student line of THIS talk (the hint line is only a hint). Code writes the label, and writes `not_assessed` itself
// for a criterion the words cannot show: one marked `sound` (pronunciation), or `verbatim` (grammar) whose sentence is only in a line a
// recogniser wrote. A card with no criterion rated by the model is no card. The card follows the declared order.
function checkCriteria(list, session, declared, rejected) {
  const path = 'criteria';
  if (!Array.isArray(declared) || !declared.length) return drop(rejected, path, 'criteria_not_declared');
  if (!Array.isArray(list)) return drop(rejected, path, 'criteria_bad_shape');
  const byKey = new Map(declared.map(c => [c.key, c]));
  const kept = new Map();
  list.forEach((c, i) => {
    const at = path + '.' + i;
    if (!isObject(c) || !isText(c.criterion) || !isText(c.text) || !isOneOf(CRITERION_LEVELS, c.level)) return rejected.push({ path: at, why: 'criterion_bad_shape' });
    const spec = byKey.get(c.criterion.trim());
    if (!spec) return rejected.push({ path: at, why: 'criterion_unknown' });
    if (spec.sound) return rejected.push({ path: at, why: 'criterion_needs_sound' });
    if (c.level === CRITERION_LEVELS.not_assessed) return rejected.push({ path: at, why: 'criterion_level_not_given' });
    if (kept.has(spec.key)) return rejected.push({ path: at, why: 'criterion_duplicate' });
    const text = c.text.trim();
    if (!isWrittenIn(session.language, text)) return rejected.push({ path: at, why: 'quote_wrong_language' });
    const hint = { session: session.id, line: Number.isInteger(c.line) ? c.line : 0 };
    const said = studentPlaces(text, [session], hint);
    if (!said.length) return rejected.push({ path: at, why: session.lines.some(l => l.who === 'teacher' && holds(l.text, text)) ? 'quote_teacher_line' : 'quote_not_said' });
    const place = said.find(p => !spec.verbatim || verbatimFault(p.source.lines[p.line - 1], true) === null);
    kept.set(spec.key, place ? { criterion: spec.key, label: spec.label, level: c.level, text, line: place.line } : { criterion: spec.key, label: spec.label, level: CRITERION_LEVELS.not_assessed });
  });
  if (![...kept.values()].some(c => c.level !== CRITERION_LEVELS.not_assessed)) return undefined; // no rated criterion, no card
  return declared.map(spec => kept.get(spec.key) ?? (spec.sound ? { criterion: spec.key, label: spec.label, level: CRITERION_LEVELS.not_assessed } : null)).filter(Boolean);
}

// A claim that failed: its code is listed and nothing is kept (the caller returns this undefined).
const drop = (rejected, path, why) => { rejected.push({ path, why }); };
const isGiven = value => value !== undefined && value !== null;

// The settlement parts of an answer that held up, as the fields of the finding (none when none did).
function checkSettlement(answer, session, settlement, rejected) {
  const open = new Set((settlement && Array.isArray(settlement.open_homework) ? settlement.open_homework : []).map(i => i.id));
  const out = {};
  if (isGiven(answer.weak_point_answer)) out.weak_point_answer = checkWeakPointAnswer(answer.weak_point_answer, session, settlement?.weak_point, rejected);
  if (isGiven(answer.aim_result)) out.aim_result = checkAimResult(answer.aim_result, session, rejected);
  if (isGiven(answer.went_on)) out.went_on = checkWentOn(answer.went_on, session, out.aim_result, rejected);
  if (isGiven(answer.criteria)) out.criteria = checkCriteria(answer.criteria, session, settlement?.criteria, rejected);
  if (isGiven(answer.homework_given)) out.homework_given = checkHomeworkGiven(answer.homework_given, session, open, rejected);
  if (isGiven(answer.homework_marks)) out.homework_marks = checkHomeworkMarks(answer.homework_marks, session, open, rejected);
  if (isGiven(answer.mood_note)) {
    if (isShort(answer.mood_note)) out.mood_note = answer.mood_note.trim();
    else rejected.push({ path: 'mood_note', why: 'mood_note_bad_shape' });
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}

// `json`: the model's answer (an object, or its JSON text). `session`: the session record it is
// about. `records`: the log, where earlier sessions may be quoted from (a talk the student has
// taken back is not in it: `merge` drops it, so its sentences cannot be quoted again).
// Result: `{finding}` when nothing was dropped; `{finding, rejected}` when parts were dropped
// (the rest is kept); `{rejected}` when no usable finding exists. `finding` holds the fields for
// `make('finding', ...)`. Each rejection is `{path, why}` with `why` a short code.
export function acceptAnalysis(json, session, records, settlement = null) {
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
  const sources = sourcesFor(session, live);
  const weaknesses = checkWeaknesses(answer.weaknesses, session, sources, rejected);
  const tips = checkTips(answer.tips, session, sources, weaknesses, rejected);
  const words = checkWords(answer.words, session, rejected);
  const settled = checkSettlement(answer, session, settlement, rejected);
  const finding = { session: session.id, level: { low: answer.level.low, high: answer.level.high }, strengths, weaknesses, tips, words, ...settled };
  return rejected.length ? { finding, rejected } : { finding };
}

// The paragraph the student reads, held to the evidence (say.mjs): `[]` when every quotation in it is words
// the student said (this talk, or an earlier one of the language) or a `better` of the finding, else one
// `{path: 'say', why: 'say_quote_not_said', span}` for each that is not. `finding` is what acceptAnalysis kept.
export function acceptSay(say, session, finding, records) {
  const sources = sourcesFor(session, merge([], records));
  const heard = sources.flatMap(source => source.lines.filter(l => l.who === 'student' && !isHeardNothing(l)).map(l => l.text));
  const corrections = finding.weaknesses.flatMap(w => w.quotes).concat(finding.tips || []).map(q => q.better);
  return unsaidSpans(typeof say === 'string' ? say : '', heard.concat(corrections)).map(span => ({ path: 'say', why: 'say_quote_not_said', span }));
}
