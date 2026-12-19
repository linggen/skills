// A reply never passes what the engine lets a tool print (64 KiB a stream, engine/tools/mod.rs:153; past it the
// middle is cut out and the JSON no longer parses). The sizes below are the door's REAL stdout, in bytes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { make } from '../core/index.mjs';
import { utf8Length, fitReply, replyBytes, ENGINE_OUTPUT_BYTES, REPLY_BUDGET_BYTES, GUIDE_ROOM_BYTES } from '../scripts/budget.mjs';
import { makeHome, OLD_ROWS } from './door-support.mjs';
import { jsonl, makeWorld, sessionFixtures, FIRST_MEETING, SCENES, readText } from './support.mjs';
import { apply } from '../scripts/apply.mjs';

const DOOR = fileURLToPath(new URL('../scripts/door.mjs', import.meta.url));
const T = '2026-11-02T19:30:00.000Z';
const row = (from, content, at) => ({ agent_id: 'ling', from_id: from, to_id: 'ling', content, timestamp: at, is_observation: false });

// Run the door and keep its stdout as bytes.
function door(home, verb, flags, { who = 'page', now = T, session = null } = {}) {
  const args = [DOOR, verb, '--for=' + who, ...Object.entries(flags).map(([k, v]) => '--' + k + '=' + v)];
  const run = spawnSync(process.execPath, args, { env: { ...home.env, LINGYU_NOW: now, ...(session ? { LINGGEN_SESSION_ID: session } : {}) }, cwd: home.dir, maxBuffer: 64 * 1024 * 1024 });
  const out = run.stdout.toString('utf8');
  return { bytes: run.stdout.length, reply: JSON.parse(out), lines: out.trim().split('\n').length };
}

test('utf8Length counts as UTF-8 does, and replyBytes as the door prints', () => {
  for (const text of ['abc', 'é', '火锅', 'a😀b', '\u0000\u007f\u0080߿ࠀ￿']) assert.equal(utf8Length(text), Buffer.byteLength(text, 'utf8'), text);
  assert.equal(replyBytes({ a: '火' }), Buffer.byteLength(JSON.stringify({ a: '火' })) + 1);
});

test('fitReply: lists over their cap are cut (newest or first kept), said in `omitted`; a small reply is untouched; it always ends under the budget or says null', () => {
  const full = { ok: true, words: Array.from({ length: 10 }, (_, i) => ({ n: i })), weaknesses: [{ quotes: [1, 2, 3, 4, 5] }, { quotes: [6] }], first: [1, 2, 3, 4, 5, 6] };
  const caps = [{ name: 'words', path: ['words'], cap: 4, newest: true }, { name: 'quotes', path: ['weaknesses', '*', 'quotes'], cap: 2, newest: true }, { name: 'first', path: ['first'], cap: 3, newest: false }];
  const cut = fitReply(full, caps, 10_000);
  assert.deepEqual(cut.words.map(w => w.n), [6, 7, 8, 9]);
  assert.deepEqual(cut.weaknesses.map(w => w.quotes), [[4, 5], [6]]);
  assert.deepEqual(cut.first, [1, 2, 3]);
  assert.deepEqual(cut.omitted, { words: 6, quotes: 3, first: 3 });
  const small = { ok: true, words: [1], weaknesses: [], first: [] };
  assert.deepEqual(fitReply(small, caps, 10_000), small, 'nothing cut, no `omitted`');
  const big = { ok: true, words: Array.from({ length: 5000 }, (_, i) => 'word number ' + i) };
  const fitted = fitReply(big, [{ name: 'words', path: ['words'], cap: 4000, newest: true }], 2_000);
  assert.ok(replyBytes(fitted) <= 2_000 && fitted.words.length > 0 && fitted.omitted.words > 0);
  assert.equal(fitReply({ text: 'x'.repeat(5000) }, [], 2_000), null, 'nothing to cut: no reply that fits');
  assert.deepEqual(big.words.length, 5000, 'the input is not changed');
});

test('the guide texts Look adds after apply fit in the room the budget leaves them', () => {
  const stages = ['first_meeting', 'judging', 'planning', 'proposed', 'lesson'].map(s => utf8Length(readText('../references/stage-' + s + '.md')));
  const week = utf8Length(readText('../references/week.md'));
  assert.ok(Math.max(...stages) + week + 2_000 < GUIDE_ROOM_BYTES, 'the longest guide, the week guide and a `next` line: ' + (Math.max(...stages) + week));
  assert.equal(REPLY_BUDGET_BYTES + GUIDE_ROOM_BYTES, ENGINE_OUTPUT_BYTES);
});

// ---- Analyse: a long talk comes in parts ---------------------------------------------------------------------
function talkOf(lines, home, chat = 'chat-main') {
  home.chat(chat, { rows: OLD_ROWS });
  const begin = door(home, 'begin', { language: 'zh', scene: 'work', talk_session: chat }).reply;
  const rows = lines.map((l, i) => row(l.who === 'student' ? 'user' : 'ling', l.text, 1_800_000_000 + i));
  appendFileSync(join(home.chatDir(chat), 'messages.jsonl'), jsonl(rows));
  const end = door(home, 'end', { talk: begin.talk.id }, { now: '2027-01-15T10:00:00.000Z' }).reply;
  assert.equal(end.ok, true, JSON.stringify(end));
  return end.session;
}
const chinese = n => '我昨天和朋友一起去了商店，买了很多东西，然后我们在公园里面走了很久，说了很多话。' + n;
const english = n => 'Yesterday I go to the shop with my friend and we buy many things and then we walk in the park. ' + n;

test('Analyse: the largest talk tested (8000 lines, 837 KiB of text) comes in parts, each under the budget, no line lost or doubled', () => {
  const home = makeHome();
  try {
    const lines = Array.from({ length: 8000 }, (_, i) => ({ who: i % 2 ? 'teacher' : 'student', text: i % 3 === 0 ? chinese(i) : english(i) }));
    const session = talkOf(lines, home);
    const sizes = [];
    const seen = [];
    let parts = 0;
    for (let part = 1; part <= (parts || 1); part++) {
      const out = door(home, 'analyse', { session, part: String(part) }, { who: 'ling' });
      assert.equal(out.lines, 1);
      assert.ok(out.bytes <= REPLY_BUDGET_BYTES, 'part ' + part + ': ' + out.bytes + ' bytes');
      assert.ok(out.bytes < ENGINE_OUTPUT_BYTES);
      assert.equal(out.reply.ok, true);
      assert.equal(out.reply.part, part);
      parts = out.reply.parts;
      assert.equal(Boolean(out.reply.schema), part === 1, 'the schema comes once, with part 1');
      for (const m of out.reply.instruction.matchAll(/^(\d+)\. (STUDENT|TEACHER)(?: \[[a-z]+\])*: /gm)) seen.push(Number(m[1]));
      sizes.push(out.bytes);
    }
    assert.ok(parts >= 20, 'a talk this long is many parts: ' + parts);
    assert.deepEqual(seen, Array.from({ length: 8000 }, (_, i) => i + 1), 'every line once, in order, numbered as in the talk');
    assert.equal(door(home, 'analyse', { session, part: String(parts + 1) }, { who: 'ling' }).reply.refused[0].why, 'unknown_part');
    assert.equal(door(home, 'analyse', { session, part: '0' }, { who: 'ling' }).reply.refused[0].why, 'unknown_part');
    assert.equal(door(home, 'analyse', { session, part: 'two' }, { who: 'ling' }).reply.refused[0].why, 'unknown_part');
    console.log('largest talk: 8000 lines, ' + Math.round(lines.reduce((n, l) => n + utf8Length(l.text), 0) / 1024) + ' KiB of text; ' + parts + ' parts; part sizes in bytes: min ' + Math.min(...sizes) + ', max ' + Math.max(...sizes) + '; engine cap ' + ENGINE_OUTPUT_BYTES);
  } finally { home.remove(); }
});

test('Analyse: part 1 gives the two tries, a later part does not give them again; a short talk is one part', () => {
  const home = makeHome();
  try {
    const lines = Array.from({ length: 600 }, (_, i) => ({ who: i % 2 ? 'teacher' : 'student', text: chinese(i) }));
    const session = talkOf(lines, home);
    const one = door(home, 'analyse', { session }, { who: 'ling' }).reply;
    assert.equal(one.part, 1);
    assert.ok(one.parts > 1);
    assert.equal(one.tries_left, 2);
    const state = () => JSON.parse(readFileSync(home.data('tries.json'), 'utf8'));
    assert.deepEqual(state(), { [session]: 2 });
    writeFileSync(home.data('tries.json'), JSON.stringify({ [session]: 1 })); // one answer already refused
    const two = door(home, 'analyse', { session, part: '2' }, { who: 'ling' }).reply;
    assert.equal(two.tries_left, 1);
    assert.deepEqual(state(), { [session]: 1 }, 'reading the next part spends and gives nothing');
    const f = sessionFixtures().find(x => x.id === 'en-intro');
    const small = talkOf(f.lines, home, 'chat-small');
    const whole = door(home, 'analyse', { session: small }, { who: 'ling' }).reply;
    assert.equal(whole.parts, 1);
    assert.match(whole.instruction, /Rules\./);
  } finally { home.remove(); }
});

test('Analyse: a single line longer than a part is cut, and says so', () => {
  const home = makeHome();
  try {
    const lines = [{ who: 'teacher', text: 'Tell me more.' }, { who: 'student', text: '好'.repeat(60_000) }, { who: 'student', text: 'Short one.' }, { who: 'student', text: 'Another.' }, { who: 'student', text: 'And another.' }];
    const session = talkOf(lines, home);
    const first = door(home, 'analyse', { session }, { who: 'ling' });
    assert.ok(first.bytes <= REPLY_BUDGET_BYTES, String(first.bytes));
    const all = [];
    for (let part = 1; part <= first.reply.parts; part++) all.push(door(home, 'analyse', { session, part: String(part) }, { who: 'ling' }).reply.instruction);
    const text = all.join('\n');
    assert.ok(text.includes('[line cut]'), 'the cut is marked');
    for (const n of [1, 2, 3, 4, 5]) assert.ok(new RegExp('^' + n + '\\. ', 'm').test(text), 'line ' + n + ' is there');
  } finally { home.remove(); }
});

// ---- View and Look stay under the budget whatever the log holds --------------------------------------------------
function bigLog(home, { sessions, words }) {
  const rec = (kind, fields, id, at) => make(kind, fields, { device: 'mac-test01', now: at, id });
  const records = [];
  const day = i => new Date(Date.UTC(2026, 0, 1) + i * 3600_000).toISOString().replace(/\.\d+Z$/, '.000Z');
  for (let i = 0; i < sessions; i++) {
    const lines = ['I go to school.', 'He like tea.', 'We eats rice.', 'They plays games.'].flatMap((t, n) => [{ who: 'teacher', text: 'Q' + n }, { who: 'student', text: t + ' ' + i }]);
    records.push(rec('session', { language: 'en', scene: 'daily_life', started: day(i), minutes: 10, lines }, 's' + i, day(i)));
    const quote = (line, text, better) => ({ session: 's' + i, line, text, better });
    records.push(rec('finding', {
      session: 's' + i, level: { low: 'A2', high: 'B1' }, strengths: ['Keeps going'],
      weaknesses: [
        { key: 'past_tense_dropped', label: 'Past events told in the present tense', quotes: [quote(2, 'I go to school. ' + i, 'I went to school. ' + i), quote(4, 'He like tea. ' + i, 'He liked tea. ' + i)] },
        { key: 'third_person_s', label: 'Verb without -s', quotes: [quote(6, 'We eats rice. ' + i, 'We eat rice. ' + i), quote(8, 'They plays games. ' + i, 'They play games. ' + i)] },
      ],
      tips: [quote(2, 'I go to school. ' + i, 'I am going to school. ' + i)],
      words: [{ text: 'rice', meaning: 'a grain', line: 6 }],
      say: 'A paragraph ' + i,
    }, 'f' + i, day(i)));
  }
  for (let i = 0; i < words; i++) records.push(rec('word', { language: 'en', text: 'word' + i, meaning: 'the meaning of a long word number ' + i, from_session: 's0' }, 'w' + i, day(i % 500)));
  mkdirSync(home.data(), { recursive: true });
  writeFileSync(home.data('log.jsonl'), records.map(r => JSON.stringify(r)).join('\n') + '\n');
  return records;
}

test('View and Look: a log of 400 judged talks and 6000 words answers under the engine cap, newest kept, what was left out counted', () => {
  const home = makeHome();
  try {
    bigLog(home, { sessions: 400, words: 6000 });
    const now = '2026-12-01T00:00:00.000Z';
    const view = door(home, 'view', {}, { now });
    assert.ok(view.bytes < ENGINE_OUTPUT_BYTES, 'View: ' + view.bytes);
    assert.equal(view.reply.ok, true);
    assert.ok(view.reply.omitted.words > 5000 && view.reply.words.length <= 300);
    assert.ok(view.reply.words[view.reply.words.length - 1].text.startsWith('word'), 'the newest words are the ones kept');
    assert.ok(view.reply.omitted.quotes > 0 && view.reply.weaknesses.every(w => w.quotes.length <= 40 && w.count > 40), 'a weak point still says how many quotes it has');
    assert.ok(view.reply.tips.length <= 100 && view.reply.omitted.tips > 0);
    const look = door(home, 'look', { week: 'true' }, { who: 'ling', now });
    assert.ok(look.bytes < ENGINE_OUTPUT_BYTES, 'Look with the week: ' + look.bytes);
    assert.equal(look.reply.ok, true);
    assert.ok(look.reply.today.words_due.length <= 50 && look.reply.omitted.words_due > 0);
    console.log('largest log: 400 talks, 6000 words; View ' + view.bytes + ' bytes, Look with week ' + look.bytes + ' bytes; engine cap ' + ENGINE_OUTPUT_BYTES);
  } finally { home.remove(); }
});

test('apply: a reply that cannot be made small enough is a code, never an over-long line', () => {
  const world = makeWorld();
  world.records.push(make('fact', { key: 'goal', value: 'x' }, { device: 'mac-test01', now: T, id: 'f1' }));
  const huge = 'y'.repeat(60_000);
  // A plan whose why is huge cannot be cut: nothing in it is a list the budget may shorten.
  world.records.push(make('plan', { minutes_per_day: 20, days_per_week: 1, focus: ['past_tense_dropped'], week: [{ day: 1, items: [{ kind: 'talk', label: 'Talk', minutes: 20 }] }], why: huge }, { device: 'mac-test01', now: T, id: 'p1' }));
  world.records.push(make('agreed', { plan: 'p1' }, { device: 'mac-test01', now: T, id: 'a1' }));
  const reply = world.call('view', {});
  assert.deepEqual(reply, { ok: false, refused: [{ path: '', why: 'reply_too_large' }] });
});
