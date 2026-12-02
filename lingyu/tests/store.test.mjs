// store.mjs: the lock, and what may be written. In-process, on a temp folder, with short waits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, utimesSync, truncateSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { make } from '../core/index.mjs';
import { filesOf, withLock, commit, readState } from '../scripts/store.mjs';

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'lingyu-store-'));
  return { dir, files: filesOf({ LINGYU_HOME: dir }, ''), remove: () => rmSync(dir, { recursive: true, force: true }) };
}
const SHORT = { wait_ms: 150, retry_ms: 10 };
const ageBy = (file, ms) => { const t = new Date(Date.now() - ms); utimesSync(file, t, t); };
const busy = () => 'busy';
const T = '2026-11-02T19:30:00.000Z';
const fact = (id, key = 'job', value = 'x') => make('fact', { key, value }, { device: 'mac-test01', now: T, id });

// A live process that is not this one, for a lock to name.
function liveProcess() {
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' });
  return { pid: child.pid, stop: () => child.kill() };
}

test('LOCK: a live holder is not robbed, however old its lock is', () => {
  const s = scratch();
  const live = liveProcess();
  try {
    withLock(s.files, () => 'made the folder', busy);
    writeFileSync(s.files.lock, live.pid + ' aaaa');
    ageBy(s.files.lock, 15_000); // older than the stale age: age alone is not enough
    let ran = false;
    assert.equal(withLock(s.files, () => { ran = true; return 'ran'; }, busy, SHORT), 'busy');
    assert.equal(ran, false);
    assert.equal(readFileSync(s.files.lock, 'utf8'), live.pid + ' aaaa', 'the holder\'s lock is left alone');
  } finally { live.stop(); s.remove(); }
});

test('LOCK: a lock is taken over when it is old and its holder is gone, or never wrote its pid; not when it is young', () => {
  const s = scratch();
  try {
    withLock(s.files, () => 0, busy);
    for (const text of ['2147483646 aaaa', '']) { // no such process; a crash between create and write
      writeFileSync(s.files.lock, text);
      ageBy(s.files.lock, 15_000);
      assert.equal(withLock(s.files, () => 'ran', busy, SHORT), 'ran', JSON.stringify(text));
      assert.equal(existsSync(s.files.lock), false);
    }
    writeFileSync(s.files.lock, '2147483646 aaaa'); // gone, but young: its call may be about to write
    assert.equal(withLock(s.files, () => 'ran', busy, SHORT), 'busy');
  } finally { s.remove(); }
});

test('LOCK: a lock older than the hard ceiling is taken even when its pid is alive (a pid outlives a reboot)', () => {
  const s = scratch();
  const live = liveProcess();
  try {
    withLock(s.files, () => 0, busy);
    writeFileSync(s.files.lock, live.pid + ' aaaa');
    ageBy(s.files.lock, 600_000);
    assert.equal(withLock(s.files, () => 'ran', busy, SHORT), 'ran');
  } finally { live.stop(); s.remove(); }
});

test('LOCK: only its holder lets a lock go: a call that finds another call\'s lock in the file leaves it', () => {
  const s = scratch();
  try {
    const out = withLock(s.files, () => {
      // while this call is paused, the lock is taken over by another call
      writeFileSync(s.files.lock, process.pid + ' bbbb');
      return 'done';
    }, busy);
    assert.equal(out, 'done');
    assert.equal(readFileSync(s.files.lock, 'utf8'), process.pid + ' bbbb', 'the other call\'s lock is still there');
    rmSync(s.files.lock);
    assert.equal(withLock(s.files, () => 'again', busy, SHORT), 'again');
    assert.equal(existsSync(s.files.lock), false, 'an undisturbed call lets go of its own');
  } finally { s.remove(); }
});

test('LOG: one verb\'s records are ONE line, and a torn line is dropped whole, never by halves', () => {
  const s = scratch();
  try {
    commit(s.files, { records: [fact('a', 'job'), fact('b', 'goal'), fact('c', 'exam')] });
    commit(s.files, { records: [fact('d', 'studied_for')] });
    const lines = readFileSync(s.files.log, 'utf8').split('\n').filter(Boolean);
    assert.equal(lines.length, 2, 'three records of one verb are one line');
    assert.deepEqual(readState(s.files).records.map(r => r.id), ['a', 'b', 'c', 'd']);
    // the crash tears the last line in the middle of its second record
    const text = readFileSync(s.files.log, 'utf8');
    truncateSync(s.files.log, Buffer.byteLength(text.slice(0, text.indexOf('"id":"b"') + 5)));
    assert.deepEqual(readState(s.files).records, [], 'the torn batch gives none of its records, not the first one');
  } finally { s.remove(); }
});

test('LOG: a log of one record per line (as written before) is still read', () => {
  const s = scratch();
  try {
    mkdirSync(s.files.root, { recursive: true });
    writeFileSync(s.files.log, [fact('a'), fact('b', 'goal')].map(r => JSON.stringify(r)).join('\n') + '\n');
    assert.deepEqual(readState(s.files).records.map(r => r.id), ['a', 'b']);
  } finally { s.remove(); }
});

test('a lesson chore is witnessed only by a kept finding of an ended talk', () => {
  const s = scratch();
  try {
    const menu = () => JSON.parse(readFileSync(join(s.files.root, 'quests', 'lingyu.json'), 'utf8')).quests[0];
    const session = (id, at) => make('session', { language: 'en', scene: 'work', started: at, minutes: 1, lines: [] }, { device: 'mac-test01', now: at, id });
    const finding = (id, session, at) => make('finding', { session, level: { low: 'A1', high: 'A2' }, strengths: [], weaknesses: [], words: [] }, { device: 'mac-test01', now: at, id });
    commit(s.files, { records: [], openTalk: { id: 'today' } });
    assert.equal(menu().done_at, null, 'Begin is not a lesson');
    commit(s.files, { records: [session('today', T)], openTalk: null });
    assert.equal(menu().done_at, null, 'End without review is not a lesson');
    commit(s.files, { records: [finding('f1', 'today', T)] });
    assert.equal(menu().done_at, T);
    assert.equal(menu().device, 'both');
    commit(s.files, { records: [session('yesterday', '2026-11-01T19:30:00.000Z')] });
    commit(s.files, { records: [finding('f2', 'yesterday', T)] });
    assert.equal(menu().done_at, T, 'reviewing an older talk never moves the fact backwards');
  } finally { s.remove(); }
});

test('COMMIT: every record is judged by the core\'s validator and nothing is written if one is refused', () => {
  const s = scratch();
  try {
    const bad = { id: 'x1', kind: 'fact', at: T, device: 'mac-test01', key: 'Not A Key', value: 'v' }; // `make` would refuse a key like this
    const unknownKind = { id: 'x2', kind: 'homework', at: T, device: 'mac-test01' };
    const noCorrection = { id: 'x3', kind: 'finding', at: T, device: 'mac-test01', session: 's', level: { low: 'A1', high: 'A2' }, strengths: [], words: [],
      weaknesses: [{ key: 'plural_s', label: 'x', quotes: [{ session: 's', line: 1, text: 'a', better: 'a' }, { session: 's', line: 2, text: 'b', better: 'b' }] }] };
    for (const record of [bad, unknownKind, noCorrection, 'not an object', null]) {
      assert.throws(() => commit(s.files, { records: [fact('good'), record], openTalk: { id: 't' } }), /commit: bad record/);
      assert.equal(existsSync(s.files.log), false, 'not even the good record before it is written');
      assert.equal(existsSync(s.files.openTalk), false, 'and no other state changes');
    }
    commit(s.files, { records: [fact('good')] });
    assert.equal(statSync(s.files.log).size > 0, true);
  } finally { s.remove(); }
});
