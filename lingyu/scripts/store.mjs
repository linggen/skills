// store.mjs — the ONLY file that writes. door.mjs reads the state through it, apply.mjs decides, and
// the result comes back through `commit`. A test (tests/locks.test.mjs) fails if any other file of
// scripts/ writes to disk.
//
// Files, under <skill folder>/data/ (or data/saves/<name>/ for a scratch save):
//   log.jsonl       the records, one per line, append-only; one append call per verb, so a finding and
//                   its words land together or not at all
//   open-talk.json  the talk that has begun and not ended (see apply.mjs Begin)
//   tries.json      how many answers an analysis may still be given (apply.mjs TRIES)
//   guided.json     per chat, the stage whose guide Look last sent it (apply.mjs guideDueFor)
//   device.json     this Mac's short id, made once: "mac-<6 hex>"
//   .lock           held for the length of one call
//
// Where things are. `LINGYU_HOME` replaces BOTH places the door touches: the folder holding data/
// and, as <LINGYU_HOME>/sessions, the chat sessions it reads. A test sets it and so can never touch a
// real person's data. Unset, data/ sits in the skill folder (the one this file is in) and the chat
// sessions are those of $LINGGEN_HOME (default ~/.linggen). What the skill ships (first-meeting.json,
// scenes.json, references/) is always read from the skill folder itself.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseRows, skillOf } from './transcript.mjs';

// ---- where ------------------------------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url));

const codeRoot = path.resolve(here, '..');
const dataRoot = env => (env.LINGYU_HOME ? path.resolve(env.LINGYU_HOME) : codeRoot);
const sessionsRoot = env => (env.LINGYU_HOME
  ? path.join(path.resolve(env.LINGYU_HOME), 'sessions')
  : path.join(env.LINGGEN_HOME || path.join(os.homedir(), '.linggen'), 'sessions'));

// The files of one save. `save` is '' for the student's own, else a name apply.isSaveName accepted.
export function filesOf(env, save) {
  const root = path.join(dataRoot(env), 'data', ...(save ? ['saves', save] : []));
  return {
    root,
    log: path.join(root, 'log.jsonl'),
    openTalk: path.join(root, 'open-talk.json'),
    tries: path.join(root, 'tries.json'),
    guided: path.join(root, 'guided.json'),
    device: path.join(root, 'device.json'),
    lock: path.join(root, '.lock'),
  };
}

// ---- one writer at a time ---------------------------------------------------------------------
// A model's tool call does not take the engine's per-skill lock (only the page door does), so the
// door holds its own for every call. The same convention as lingjing/scripts/rules/files.mjs (two
// copies by design, one on each side): an exclusive create (`wx`) holding the pid; one older than
// 10 s, or whose holder is gone, is a crashed holder's and is removed; tried every 25 ms for up to
// 5 s, then `busy`. A change to this block belongs in both files.
const LOCK = { stale_ms: 10_000, retry_ms: 25, wait_ms: 5_000 };
const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const lockAge = file => { try { return Date.now() - fs.statSync(file).mtimeMs; } catch { return 0; } };
const lockPid = file => { try { return fs.readFileSync(file, 'utf8').trim(); } catch { return null; } };
function holderGone(file) {
  const pid = Number(lockPid(file));
  if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) return false;
  try { process.kill(pid, 0); return false; } catch (err) { return err.code === 'ESRCH'; }
}

function takeLock(file) {
  const until = Date.now() + LOCK.wait_ms;
  for (;;) {
    try {
      const fd = fs.openSync(file, 'wx');
      try { fs.writeSync(fd, String(process.pid)); } finally { fs.closeSync(fd); }
      return true;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }
    // Taken over only if the file still names the holder judged gone: between reading its pid and
    // the judgement, that holder may have let go and another call taken the lock afresh.
    const seen = lockPid(file);
    if (lockAge(file) > LOCK.stale_ms || holderGone(file)) {
      if (lockPid(file) === seen) fs.rmSync(file, { force: true });
      continue;
    }
    if (Date.now() >= until) return false;
    nap(LOCK.retry_ms);
  }
}

// Run `fn` holding the lock of these files; `busy()` answers when it cannot be had.
export function withLock(files, fn, busy) {
  fs.mkdirSync(files.root, { recursive: true });
  if (!takeLock(files.lock)) return busy();
  try { return fn(); } finally { fs.rmSync(files.lock, { force: true }); }
}

// ---- reading ----------------------------------------------------------------------------------
function readJsonFile(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

// The log's records. A line that does not parse (a write cut short by a crash) is not a record.
function readLog(file) {
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { return []; }
  const records = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { records.push(JSON.parse(line)); } catch { /* a torn line */ }
  }
  return records;
}

export function readState(files) {
  return {
    records: readLog(files.log),
    openTalk: readJsonFile(files.openTalk, null),
    tries: readJsonFile(files.tries, {}),
    guided: readJsonFile(files.guided, {}),
  };
}

// `patient` (readChat's option): the file is read again (up to three times, 150 ms apart) while it is empty or does not end
// in a newline. The engine rewrites messages.jsonl in place (it empties the file, then writes it all; a
// compaction does this), so a read that lands in the middle sees nothing or half a file. End is the read
// that must not lose a lesson to that, so it asks to be patient.
const REREAD = { times: 3, wait_ms: 150 };
function readMessages(file, patient) {
  let text = fs.readFileSync(file, 'utf8');
  for (let i = 0; patient && i < REREAD.times && !text.endsWith('\n'); i++) {
    nap(REREAD.wait_ms);
    text = fs.readFileSync(file, 'utf8');
  }
  return parseRows(text);
}

// A chat session of this Mac, as apply.mjs wants it: `{ skill, rows }`; `rows` is null when the
// session has no messages file. Null when there is no such session. `id` was checked by
// apply.isChatId, so it cannot leave the sessions folder.
// `patient` is readMessages' (above): End asks for it.
export function readChat(env, id, { patient = false } = {}) {
  const dir = path.join(sessionsRoot(env), id);
  let meta;
  try { meta = fs.readFileSync(path.join(dir, 'session.yaml'), 'utf8'); } catch { return null; }
  let rows = null;
  try { rows = readMessages(path.join(dir, 'messages.jsonl'), patient); } catch { /* no messages yet */ }
  return { skill: skillOf(meta), rows };
}

// A text shipped with the skill for the teacher: references/<name>.md, or null. She has no Read tool,
// so the door hands these to her inside its replies (door.mjs). `name` is never text from outside.
export function readReference(name) {
  try { return fs.readFileSync(path.join(codeRoot, 'references', name + '.md'), 'utf8'); } catch { return null; }
}

// The stage's guide (references/stage-<stage>.md); `stage` is one of apply.STAGES.
export const readGuide = stage => readReference('stage-' + stage);

// references/refusals.md: one line per refusal code, `- code: what to do next`. Code -> line.
export function parseRefusals(text) {
  const lines = {};
  for (const line of String(text || '').split('\n')) {
    const hit = /^- ([a-z_]+): (.+)$/.exec(line);
    if (hit) lines[hit[1]] = hit[2].trim();
  }
  return lines;
}

// What to do next for each distinct code of a refusal: `[{ why, do }]`, in the order they came.
export function nextStepsFor(refused) {
  const lines = parseRefusals(readReference('refusals'));
  const seen = new Set();
  const steps = [];
  for (const r of Array.isArray(refused) ? refused : []) {
    if (!r || seen.has(r.why) || !Object.prototype.hasOwnProperty.call(lines, r.why)) continue;
    seen.add(r.why);
    steps.push({ why: r.why, do: lines[r.why] });
  }
  return steps;
}

// Read-only files shipped with the skill (first-meeting.json, scenes.json).
export const readShipped = name => JSON.parse(fs.readFileSync(path.join(here, name), 'utf8'));

// ---- the ids ----------------------------------------------------------------------------------
// This Mac's id, made once. Called with the lock held.
export function deviceOf(files) {
  const known = readJsonFile(files.device, null);
  if (known && typeof known.device === 'string') return known.device;
  const device = 'mac-' + crypto.randomBytes(3).toString('hex');
  writeAtomic(files.device, JSON.stringify({ device }) + '\n');
  return device;
}

// A new record id: kind, device, the call's time and a random tail. The core makes no ids.
export function idMaker(device, now) {
  const stamp = Date.parse(now).toString(36);
  return prefix => prefix + '-' + device + '-' + stamp + '-' + crypto.randomBytes(2).toString('hex');
}

// ---- writing ----------------------------------------------------------------------------------
function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(temp, text);
  fs.renameSync(temp, file);
}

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
      if (last[0] !== 10) lead = '\n'; // a torn last line: do not glue the new record onto it
    }
  } catch { /* no file yet */ }
  fs.appendFileSync(file, lead + records.map(r => JSON.stringify(r) + '\n').join(''));
}

// Apply what apply.mjs returned. The log first: if the call dies after it, the next End finds its
// session already there and only clears the open talk (apply.mjs endTalk).
export function commit(files, changes) {
  appendRecords(files.log, changes.records);
  if ('openTalk' in changes) {
    if (changes.openTalk === null) fs.rmSync(files.openTalk, { force: true });
    else writeAtomic(files.openTalk, JSON.stringify(changes.openTalk) + '\n');
  }
  if ('tries' in changes) {
    if (Object.keys(changes.tries).length === 0) fs.rmSync(files.tries, { force: true });
    else writeAtomic(files.tries, JSON.stringify(changes.tries) + '\n');
  }
  if ('guided' in changes) writeAtomic(files.guided, JSON.stringify(changes.guided) + '\n');
}
