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
// A compaction (the engine's summary of a long chat) puts ONE row from "compaction" into the file at
// the cut and rewrites the file; no row is dropped or renumbered except by that one insertion, and
// only a Clear removes rows (the engine's compaction.rs with_summary, sessions.rs clear_chat_history).
// So a talk is found by the mark of the row it began after, not by a row number: `placeOf` / `rowsOfTalk`
// below are the one pair that marks and finds it, and the summary row is never a line (speakerOf).
//
// PORTABLE: no `node:` import, no clock, no random source — the phone runs this file too.
// The case file `tests/transcript-cases.json` holds every row shape; a second runtime is held to it.

export const PLACE = 'lingyu';
const SUMMARY_SENDER = 'compaction'; // the engine's COMPACTION_SENDER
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

const isSummary = row => isObject(row) && row.from_id === SUMMARY_SENDER && row.is_observation !== true;
const withoutSummaries = rows => rows.filter(row => !isSummary(row));
const secondOf = row => (isObject(row) && Number.isFinite(row.timestamp) ? row.timestamp : null);

// Is the person at this place now: does the newest thing sent from their side (a line, or the page's hidden tag) stand here?
export function isHereNow(rows) {
  const theirs = withoutSummaries(rows || []).filter(row => row.from_id === 'user' && row.is_observation !== true);
  return theirs.length > 0 && inThisPlace(theirs[theirs.length - 1]);
}

// How many compaction summaries a chat's file holds (a long chat has had its earlier turns summarised).
export const summariesIn = rows => rows.filter(isSummary).length;

// A row's own mark: what tells it from every other row of the chat, and survives the engine rewriting the
// file (a rewrite keeps a spoken row as it was). Time, who, the sending surface's id for its bubble (or the
// run that wrote it), and the start of its words. Never a row's NUMBER: a Clear and a new start put another
// row at the same number.
const MARK_CHARS = 120;
function markOf(row) {
  const own = typeof row.client_id === 'string' ? row.client_id : typeof row.run_id === 'string' ? row.run_id : '';
  return JSON.stringify([secondOf(row), row.from_id, own, typeof row.content === 'string' ? row.content.length : 0, typeof row.content === 'string' ? row.content.slice(0, MARK_CHARS) : '']);
}

// Where a talk begins in a chat: `{ anchor }`, the mark of the last row said before it (summary rows and tool
// rows do not count: a tool's body may be shortened later), or null when nothing was said yet. Begin keeps it.
export function placeOf(rows) {
  const said = withoutSummaries(rows).filter(row => row.is_observation !== true);
  return { anchor: said.length ? markOf(said[said.length - 1]) : null };
}

// The rows of a talk that began at `talk` = `{anchor, started}` (started: an ISO time), and whether they
// are all there: `{rows, partial, found}`.
// - The talk is found by the row it began after (its mark), which must be there once: the rows after it are
//   the talk's, and `partial` is false. A chat that was empty when the talk began (`anchor` null) is all talk.
// - When that row is gone (a Clear, a rewrite not yet whole) or is not one row (two alike), earlier rows
//   cannot be told from the talk's: take every row written since the talk began, by its time, and say
//   `partial`: what was lost before this End cannot be got back. (A talk begun by an older version has a
//   number and no mark: it is read the same way, unless the chat was empty.)
export function rowsOfTalk(rows, talk) {
  const plain = withoutSummaries(rows);
  if (typeof talk.anchor === 'string') {
    const at = plain.map((row, i) => (row.is_observation !== true && markOf(row) === talk.anchor ? i : -1)).filter(i => i >= 0);
    if (at.length === 1) return { rows: plain.slice(at[0] + 1), partial: false, found: true };
  } else if (talk.anchor === null && !talk.row) {
    return { rows: plain, partial: false, found: true };
  }
  // From the first row written since the talk began: a row with no time of its own that comes after it is kept.
  const since = Math.floor(Date.parse(talk.started) / 1000);
  // (A file where no row has a time cannot be told apart by it: every row is kept, as a partial talk.)
  const first = plain.some(row => secondOf(row) !== null) ? plain.findIndex(row => secondOf(row) !== null && secondOf(row) >= since) : 0;
  return { rows: first < 0 ? [] : plain.slice(first), partial: true, found: false };
}

// Are all of a talk's rows readable now: is the row it began after there, once (or was the chat empty)?
export const talkIsFound = (rows, talk) => rowsOfTalk(rows, talk).found;

// Who spoke in this row: 'student', 'teacher', or null when the row is not a line of the lesson.
export function speakerOf(row) {
  if (!isObject(row) || row.is_observation === true || !inThisPlace(row) || !wordsOf(row)) return null;
  if (row.from_id === 'user') return row.content.includes(HIDDEN_MARK) ? null : 'student';
  return row.from_id === 'ling' && SAYS_SOMETHING.test(row.content) ? 'teacher' : null;
}

// The lesson's lines of these rows, in order: `{who, text, at, heard}` (`at`: the row's unix seconds, or null; `heard`:
// the engine marked the student's row as spoken aloud and heard by this device's recogniser, its `heard` field). What
// that makes the line's source is the core's word (apply.mjs asks it); this file only reports the engine's mark.
export function keptRows(rows) {
  const kept = [];
  for (const row of rows) {
    const who = speakerOf(row);
    if (who) kept.push({ who, text: wordsOf(row), at: Number.isFinite(row.timestamp) ? row.timestamp : null, heard: who === 'student' && row.heard === true });
  }
  return kept;
}

// The same, as the session record holds them: `{who, text}`.
export const linesOf = rows => keptRows(rows).map(({ who, text }) => ({ who, text }));

export const countStudentLines = rows => keptRows(rows).filter(l => l.who === 'student').length;

const unquoted = text => text.trim().replace(/^(['"])(.*)\1$/, '$2').trim();

// The skill a chat session is bound to, read from its `session.yaml` text: the value of a top-level
// `skill:` line, or null. (Only the one key is read; the file is the engine's, not ours.)
export function skillOf(yamlText) {
  if (typeof yamlText !== 'string') return null;
  const hit = /^skill:[ \t]*(.*)$/m.exec(yamlText);
  if (!hit) return null;
  return unquoted(hit[1]) || null;
}

// The scratch save a chat session is bound to (the engine's `params`, written as a block under a top-level
// `params:` line, one `name: value` a line, a value that looks like a number or a word of YAML in quotes):
// '' when the chat is bound to none, the name when it is bound to one, and null when the file says it is bound
// but this cannot read how (a chat that cannot be read is not trusted as unbound).
export function saveOf(yamlText) {
  if (typeof yamlText !== 'string') return null;
  if (!/^params:/m.test(yamlText)) return '';
  const block = /^params:[ \t]*\r?\n((?:[ \t]+[^\r\n]*(?:\r?\n|$))*)/m.exec(yamlText);
  if (!block) return null;
  const hit = /^[ \t]+save:[ \t]*(.*)$/m.exec(block[1]);
  return hit ? unquoted(hit[1]) : '';
}
