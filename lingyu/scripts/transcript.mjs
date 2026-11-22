// transcript.mjs — which rows of a chat session are the student's lines and the teacher's lines.
//
// A session's `messages.jsonl` holds one JSON row a line (linggen doc/storage-spec.md). Most rows are
// not talk: tool calls and results (observations), hidden prompts the page sends, rows another
// place wrote. This file is the ONE place that says which rows are the lesson.
//
// The student filter is the engine's own `said_by_person` (tools/mod.rs): from "user", not an
// observation, no "[HIDDEN]" anywhere in it, not blank. The teacher's line: from "ling", not an
// observation, not blank, and with a letter or a digit in it (a model writes a lone "." beside a
// tool call; it is not something she said). A row written in another place (`place` set and not "lingyu") is skipped.
//
// PORTABLE: no `node:` import, no clock, no random source — the phone runs this file too.
// The case file `tests/transcript-cases.json` holds every row shape; a second runtime is held to it.

export const PLACE = 'lingyu';
const HIDDEN_MARK = '[HIDDEN]';
const SAYS_SOMETHING = /[\p{L}\p{N}]/u;

const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const inThisPlace = row => row.place === undefined || row.place === null || row.place === PLACE;
const wordsOf = row => (typeof row.content === 'string' ? row.content.trim() : '');

// The text of a messages.jsonl -> the rows that parse, in order. A line that does not parse (a torn
// last line, still being written) or is not an object is not a row and is never counted: so a row's
// number is the same whether or not the writer had finished its next line.
export function parseRows(text) {
  if (typeof text !== 'string') return [];
  const rows = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let row;
    try { row = JSON.parse(line); } catch (e) { continue; }
    if (isObject(row)) rows.push(row);
  }
  return rows;
}

// Who spoke in this row: 'student', 'teacher', or null when the row is not a line of the lesson.
export function speakerOf(row) {
  if (!isObject(row) || row.is_observation === true || !inThisPlace(row) || !wordsOf(row)) return null;
  if (row.from_id === 'user') return row.content.includes(HIDDEN_MARK) ? null : 'student';
  return row.from_id === 'ling' && SAYS_SOMETHING.test(row.content) ? 'teacher' : null;
}

// The lesson's lines of these rows, in order: `{who, text, at}` (`at`: the row's unix seconds, or null).
export function keptRows(rows) {
  const kept = [];
  for (const row of rows) {
    const who = speakerOf(row);
    if (who) kept.push({ who, text: wordsOf(row), at: Number.isFinite(row.timestamp) ? row.timestamp : null });
  }
  return kept;
}

// The same, as the session record holds them: `{who, text}`.
export const linesOf = rows => keptRows(rows).map(({ who, text }) => ({ who, text }));

export const countStudentLines = rows => keptRows(rows).filter(l => l.who === 'student').length;

// The skill a chat session is bound to, read from its `session.yaml` text: the value of a top-level
// `skill:` line, or null. (Only the one key is read; the file is the engine's, not ours.)
export function skillOf(yamlText) {
  if (typeof yamlText !== 'string') return null;
  const hit = /^skill:[ \t]*(.*)$/m.exec(yamlText);
  if (!hit) return null;
  const value = hit[1].trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  return value || null;
}
