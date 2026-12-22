// store.mjs — the ONLY file that writes. door.mjs reads the state through it, apply.mjs decides, and
// the result comes back through `commit`. A test (tests/locks.test.mjs) fails if any other file of
// scripts/ writes to disk.
//
// Files, under <skill folder>/data/ (or data/saves/<name>/ for a scratch save):
//   log.jsonl       the records, append-only; one LINE per verb (an array when it wrote several records), so a
//                   finding and its words land together or not at all
//   open-talk.json  the talk that has begun and not ended (see apply.mjs Begin); a live talk's lines, as Heard hands them
//                   over, are kept in it (`heard`) until End makes the session record of them
//   tries.json      how many answers an analysis may still be given (apply.mjs TRIES)
//   guided.json     per chat, the stage whose guide Look last sent it (apply.mjs guideDueFor)
//   device.json     this Mac's short id, made once: "mac-<6 hex>"
//   peers.json      { log_id, taken }: this log's own id (made once, by the first sync call) and, per peer's
//                   log_id, how many of the peer's lines were taken (apply.mjs, the sync verbs)
//   .lock           held for the length of one call
//
// Where things are. `LINGYU_HOME` replaces BOTH places the door touches: the folder holding data/
// and, as <LINGYU_HOME>/sessions, the chat sessions it reads. A test sets it and so can never touch a
// real person's data. Unset, data/ sits in the skill folder (the one this file is in) and the chat
// sessions are those of $LINGGEN_HOME (default ~/.linggen). This file is the one place that decides where an
// app's data and quest file live: LINGGEN_APP_DATA and LINGGEN_QUESTS_DIR (the engine's, per account) when set,
// else the places above. A named scratch save is a folder of its own inside that data folder, menu and all, so a
// trial never touches the student's lessons and stays its account's; LINGYU_HOME, a test's, stands over them.
// What the skill ships (first-meeting.json,
// scenes.json, references/) is always read from the skill folder itself.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseRows, skillOf, saveOf, PLACE } from './transcript.mjs';
import { recordProblem } from './apply.mjs'; // the core's own validator, through the one file that imports the core
import { readLadders } from './ladder-files.mjs';
import { openState } from './lesson.mjs'; // what the files hold, read into the state lesson.mjs works on

// ---- where ------------------------------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url));

const codeRoot = path.resolve(here, '..');
const dataOf = env => (env.LINGYU_HOME ? path.join(path.resolve(env.LINGYU_HOME), 'data') : env.LINGGEN_APP_DATA || path.join(codeRoot, 'data'));
const sessionsRoot = env => (env.LINGYU_HOME
  ? path.join(path.resolve(env.LINGYU_HOME), 'sessions')
  : path.join(env.LINGGEN_HOME || path.join(os.homedir(), '.linggen'), 'sessions'));

// THE RECORDINGS THIS MAC HOLDS (lesson.mjs env `held`), by skill path: a file of assets.json the skill folder holds (an install from the
// repo), or the engine's fetched copy of it. Where the engine keeps that is the engine's asset-pack-spec.md (engine repo, "Store path"):
// <linggen home>/assets/sha256/<sha256>.<ext>, the extension as written when it is 1 to 8 letters or digits; a test's LINGYU_HOME stands
// for the linggen home. Read only: the engine fetches, checks and keeps them; a file not held yet is simply not here.
const objectName = file => {
  const ext = path.extname(file.path).slice(1);
  return /^[A-Za-z0-9]{1,8}$/.test(ext) ? file.sha256 + '.' + ext : file.sha256;
};
export function heldFiles(env) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(path.join(codeRoot, 'assets.json'), 'utf8')); } catch { return []; }
  const home = env.LINGYU_HOME ? path.resolve(env.LINGYU_HOME) : env.LINGGEN_HOME || path.join(os.homedir(), '.linggen');
  const store = path.join(home, 'assets', 'sha256');
  return (Array.isArray(manifest.files) ? manifest.files : [])
    .filter(f => fs.existsSync(path.join(codeRoot, f.path)) || fs.existsSync(path.join(store, objectName(f))))
    .map(f => f.path);
}

// The files of one save. `save` is '' for the student's own, else a name apply.isSaveName accepted.
const questPaths = new WeakMap();
export function filesOf(env, save) {
  // Scratch saves keep their own data and quests so tests and trials stay isolated.
  const scratch = save || env.LINGYU_HOME;
  const root = save ? path.join(dataOf(env), 'saves', save) : dataOf(env);
  const files = {
    root,
    log: path.join(root, 'log.jsonl'),
    openTalk: path.join(root, 'open-talk.json'),
    tries: path.join(root, 'tries.json'),
    guided: path.join(root, 'guided.json'),
    device: path.join(root, 'device.json'),
    peers: path.join(root, 'peers.json'),
    lock: path.join(root, '.lock'),
  };
  const quests = scratch ? path.join(root, 'quests') : (env.LINGGEN_QUESTS_DIR || path.join(env.LINGGEN_HOME || path.join(os.homedir(), '.linggen'), 'quests'));
  questPaths.set(files, path.join(quests, 'lingyu.json'));
  return files;
}

// ---- one writer at a time ---------------------------------------------------------------------
// A model's tool call does not take the engine's per-skill lock (only the page door does), so the
// door holds its own for every call. The rules, all decided here:
//  - the lock file is made by an exclusive create (`wx`) and holds `<pid> <token>`, the token being
//    this call's own random word;
//  - it is let go only by its holder: the file is removed only while it still holds that token, so a
//    call that was paused past the stale age never removes the lock of the call that came after it;
//  - a live holder is never robbed: a lock is taken over only when it is older than `stale_ms` AND its
//    holder is gone (no such pid) or never wrote one (a crash between create and write);
//  - one ceiling: a lock older than `hard_ms` is taken over whatever its pid says, because a lock file
//    outlives a reboot and its pid may now be some other program. The engine kills a tool at 15 s, so
//    no real call holds it for minutes;
//  - tried every 25 ms for up to 5 s, then `busy`.
// (lingjing/scripts/rules/files.mjs has a similar block; the two now differ, and this one is not a copy of it.)
const LOCK = Object.freeze({ stale_ms: 10_000, hard_ms: 120_000, retry_ms: 25, wait_ms: 5_000 });
const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const lockAge = file => { try { return Date.now() - fs.statSync(file).mtimeMs; } catch { return 0; } };
const lockText = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };
const LOCK_TEXT = /^(\d+) ([0-9a-f]+)$/;

// Is the process of this lock text gone? A lock text with no readable pid counts as gone (its writer died first).
function holderGone(text) {
  const hit = LOCK_TEXT.exec(String(text).trim());
  const pid = hit ? Number(hit[1]) : 0;
  if (!Number.isInteger(pid) || pid <= 0) return true;
  if (pid === process.pid) return false;
  try { process.kill(pid, 0); return false; } catch (err) { return err.code === 'ESRCH'; }
}

// May the lock holding `text` be taken over now?
function isStale(file, text, opts) {
  const age = lockAge(file);
  return age > opts.hard_ms || (age > opts.stale_ms && holderGone(text));
}

// Take a stale lock away: move it aside, and give it back if what was moved is not what was judged
// stale (the holder let go and another call took the lock between the judgement and the move).
function removeStale(file, judged, token) {
  const aside = file + '.' + token + '.stale';
  try { fs.renameSync(file, aside); } catch { return; }
  if (lockText(aside) !== judged) {
    try { fs.linkSync(aside, file); } catch { /* another call holds it already */ }
  }
  fs.rmSync(aside, { force: true });
}

// The token of the lock now held, or null when `busy`.
function takeLock(file, opts) {
  const token = crypto.randomBytes(8).toString('hex');
  const mine = process.pid + ' ' + token;
  const until = Date.now() + opts.wait_ms;
  for (;;) {
    try {
      const fd = fs.openSync(file, 'wx');
      try { fs.writeSync(fd, mine); } finally { fs.closeSync(fd); }
      return mine;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }
    const seen = lockText(file);
    if (seen !== null && isStale(file, seen, opts)) { removeStale(file, seen, token); continue; }
    if (Date.now() >= until) return null;
    nap(opts.retry_ms);
  }
}

// Let go of the lock, but only if it is still this call's own.
function releaseLock(file, mine) {
  if (lockText(file) === mine) fs.rmSync(file, { force: true });
}

// Run `fn` holding the lock of these files; `busy()` answers when it cannot be had. `opts` is for tests.
export function withLock(files, fn, busy, opts = LOCK) {
  fs.mkdirSync(files.root, { recursive: true });
  const mine = takeLock(files.lock, { ...LOCK, ...opts });
  if (mine === null) return busy();
  try { return fn(); } finally { releaseLock(files.lock, mine); }
}

// ---- reading ----------------------------------------------------------------------------------
function readJsonFile(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

const readText = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };

// The state of one save, as lesson.mjs works on it. The log's text is parsed there (a torn line is dropped
// whole), so the phone, which keeps the same text, reads it the same way.
export function readState(files) {
  return openState({
    log: readText(files.log),
    openTalk: readJsonFile(files.openTalk, null),
    tries: readJsonFile(files.tries, {}),
    guided: readJsonFile(files.guided, {}),
    sync: readJsonFile(files.peers, null),
  });
}

// `patient` (readChat's option) is for End, the read that must not lose a lesson to the engine rewriting
// messages.jsonl in place (a Clear empties the file; a compaction writes it all again), so that a read can
// land on nothing, on half a file, or on a prefix that ends cleanly at a newline. A patient read is taken
// again (up to REREAD.times, REREAD.wait_ms apart) until the text ends in a newline, `settled(rows)` says the
// rows are the ones wanted (apply: the row the talk began after is there), and two reads in a row agree.
const REREAD = { times: 4, wait_ms: 150 };
function readMessages(file, settled) {
  let text = fs.readFileSync(file, 'utf8');
  if (!settled) return parseRows(text);
  for (let i = 0; i < REREAD.times; i++) {
    const rows = parseRows(text);
    const whole = text.endsWith('\n') && settled(rows);
    nap(REREAD.wait_ms);
    const again = fs.readFileSync(file, 'utf8');
    if (whole && again === text) return rows;
    text = again;
  }
  return parseRows(text);
}

// A chat session of this Mac, as apply.mjs wants it: `{ skill, save, rows }`; `rows` is null when the
// session has no messages file; `save` is the scratch save the chat is bound to ('' for none, null when
// unreadable). Null when there is no such session. `id` was checked by apply.isChatId, so it cannot leave
// the sessions folder. `settled` is readMessages' (above): End asks for it.
export function readChat(env, id, { settled = null } = {}) {
  const dir = path.join(sessionsRoot(env), id);
  let meta;
  try { meta = fs.readFileSync(path.join(dir, 'session.yaml'), 'utf8'); } catch { return null; }
  let rows = null;
  try { rows = readMessages(path.join(dir, 'messages.jsonl'), settled); } catch { /* no messages yet */ }
  const skill = skillOf(meta);
  return { skill, save: saveOf(meta), rows: skill === PLACE ? rows : placed(rows) };
}

// In a session of no app (the day's) a row that names no place was said at home: it is written out here, because to the
// lesson a row with no place is its own (transcript.mjs inThisPlace: every row of an app's own chat, and of a phone's).
const HOME = ':home';
const placed = rows => rows && rows.map(row => (row.place ? row : { ...row, place: HOME }));

// What the skill ships beside its code, as lesson.mjs wants it (the shape of lingyu-shipped.json): first-meeting.json,
// scenes.json, references/*.md and references/ladder/*.json by stem. Replies carry what the teacher needs.
export function readShipped() {
  const references = {};
  const dir = path.join(codeRoot, 'references');
  for (const name of fs.readdirSync(dir).sort()) if (name.endsWith('.md')) references[name.slice(0, -3)] = fs.readFileSync(path.join(dir, name), 'utf8');
  return { firstMeeting: readJsonShipped('first-meeting.json'), scenes: readJsonShipped('scenes.json'), references, ladders: readLadders(dir) };
}
const readJsonShipped = name => JSON.parse(fs.readFileSync(path.join(here, name), 'utf8'));

// ---- the ids ----------------------------------------------------------------------------------
// This Mac's id, made once. Called with the lock held.
export function deviceOf(files) {
  const known = readJsonFile(files.device, null);
  if (known && typeof known.device === 'string') return known.device;
  const device = 'mac-' + crypto.randomBytes(3).toString('hex');
  writeAtomic(files.device, JSON.stringify({ device }) + '\n');
  return device;
}

// The random word of a new record id (lesson.mjs makes the rest of the id: this device owns the random source).
export const randomTail = () => crypto.randomBytes(4).toString('hex');

// ---- writing ----------------------------------------------------------------------------------
function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(temp, text);
  fs.renameSync(temp, file);
}

// One verb's records are ONE line, written by one append: a crash can tear that line, never leave half of
// a verb's records on disk (readLog drops a torn line whole).
function appendRecords(file, records) {
  if (!records.length) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let lead = '';
  try {
    const size = fs.statSync(file).size;
    if (size > 0) {
      const fd = fs.openSync(file, 'r');
      const last = Buffer.alloc(1);
      try { fs.readSync(fd, last, 0, 1, size - 1); } finally { fs.closeSync(fd); }
      if (last[0] !== 10) lead = '\n'; // a torn last line: do not glue the new records onto it
    }
  } catch { /* no file yet */ }
  const line = records.length === 1 ? records[0] : records;
  fs.appendFileSync(file, lead + JSON.stringify(line) + '\n');
}

// The app's menu follows the same contract as DJ's quest.mjs; only a kept finding stamps it.
function publishLesson(files, changes) {
  const file = questPaths.get(files);
  if (!file) return;
  const held = readJsonFile(file, null);
  const old = held?.quests?.find(q => q.id === 'lingyu-lesson')?.done_at ?? null;
  const findings = changes.records.filter(r => r.kind === 'finding');
  const records = findings.length ? readState(files).records : [];
  const times = findings.map(f => records.find(r => r.id === f.session && typeof r.started === 'string')?.at)
    .filter(at => typeof at === 'string' && Number.isFinite(Date.parse(at)));
  const done = [old, ...times].filter(at => typeof at === 'string' && Number.isFinite(Date.parse(at)))
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
  const row = { id: 'lingyu-lesson', kind: 'study', period: 'day', reward: 20, device: 'both',
    open: '/apps/lingyu/scripts/index.html', title: { zh: '习语 · 去灵语上一堂课', en: 'Practice · take a lesson in Lingyu' },
    how: { zh: '点「去灵语」，上完一节课', en: 'Open Lingyu and finish a lesson' }, due: true, done_at: done };
  writeAtomic(file, JSON.stringify({ app: 'lingyu', quests: [row, ...(held?.quests ?? []).filter(q => q.id !== row.id)] }) + '\n');
}

// Apply what apply.mjs returned. Every record is judged by the core's own validator FIRST, and nothing
// is written if any is refused: a record `make` would not make is never on disk, whoever built it.
// The log comes next: if the call dies after it, the next End finds its session already there and only
// clears the open talk (apply.mjs endTalk).
export function commit(files, changes) {
  for (const record of changes.records) {
    const why = recordProblem(record);
    if (why) throw new TypeError('commit: bad record ' + String(record && record.id) + ': ' + why);
  }
  appendRecords(files.log, changes.records);
  try { publishLesson(files, changes); } catch { /* a quest failure must not fail the lesson */ }
  if ('openTalk' in changes) {
    if (changes.openTalk === null) fs.rmSync(files.openTalk, { force: true });
    else writeAtomic(files.openTalk, JSON.stringify(changes.openTalk) + '\n');
  }
  if ('tries' in changes) {
    if (Object.keys(changes.tries).length === 0) fs.rmSync(files.tries, { force: true });
    else writeAtomic(files.tries, JSON.stringify(changes.tries) + '\n');
  }
  if ('guided' in changes) writeAtomic(files.guided, JSON.stringify(changes.guided) + '\n');
  if ('sync' in changes) writeAtomic(files.peers, JSON.stringify(changes.sync) + '\n');
}
