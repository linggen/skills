// Sync: Lines and Take pass whole records between a person's own devices. First in memory (lesson.mjs), then between
// two real stores through the real door, with the sentences that break a command line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { call, applyChanges, openState, tailsFrom } from '../scripts/lesson.mjs';
import { VERBS, MAX_HELD } from '../scripts/apply.mjs';
import { readShipped } from '../scripts/store.mjs';
import { make, merge, view } from '../core/index.mjs';
import { fixtureLog } from '../core/test/support.mjs';
import { REPLY_BUDGET_BYTES, replyBytes } from '../scripts/budget.mjs';
import { makeHome } from './door-support.mjs';

const shipped = readShipped();
const T = '2026-11-02T19:30:00.000Z';
const BIG = '999999999';
const fact = (id, key, value, at = T, device = 'dev') => make('fact', { key, value }, { device, now: at, id });

// ---- a device in memory -------------------------------------------------------------------------
function device(name, records = []) {
  const me = {
    name,
    state: openState({ log: records.map(r => JSON.stringify(r)).join('\n') }),
    run(verb, flags) {
      const env = { now: T, device: name, utcOffsetMinutes: 0, language: 'en', sessionId: '', tail: tailsFrom(name.slice(0, 2)), chats: {} };
      const out = call(verb, { for: 'page', ...flags }, me.state, env, shipped);
      me.state = applyChanges(me.state, out.changes);
      return { ...out.reply, _changes: out.changes };
    },
  };
  return me;
}

// Move lines from src to dst the way a driver does (apply.mjs, the sync section).
function transfer(src, dst, { page = null } = {}) {
  const srcId = src.run('lines', { after: BIG }).log_id;
  let after = dst.run('lines', { after: BIG, peer: srcId }).have;
  let taken = 0;
  let calls = 0;
  for (;;) {
    const got = src.run('lines', { after: String(after) });
    assert.equal(got.ok, true);
    if (page) page(got);
    calls++;
    if (got.lines.length) {
      const put = dst.run('take', { from: srcId, next: String(got.next), records: JSON.stringify(got.lines) });
      assert.equal(put.ok, true, JSON.stringify(put));
      taken += put.taken;
    }
    after = got.next;
    if (got.done) return { taken, calls };
  }
}

const first = (list, n) => list.slice(0, n);

test('Lines: the log gets an id at the first call, and keeps it', () => {
  const a = device('mac-aaaaaa', [fact('f1', 'job', 'x')]);
  const one = a.run('lines', { after: BIG });
  assert.match(one.log_id, /^log-mac-aaaaaa-/);
  assert.deepEqual(Object.keys(one._changes).sort(), ['records', 'sync']);
  assert.deepEqual(one._changes.sync.taken, {});
  const two = a.run('lines', { after: BIG });
  assert.equal(two.log_id, one.log_id);
  assert.deepEqual(Object.keys(two._changes), ['records'], 'nothing to keep the second time');
});

test('Lines: pages of at most about 40 KB, each under the reply budget, every line once, in order', () => {
  const text = 'x'.repeat(3000);
  const records = Array.from({ length: 40 }, (_, i) => fact('f' + String(i).padStart(2, '0'), 'k' + i, text, '2026-11-02T19:' + String(i).padStart(2, '0') + ':00.000Z'));
  const a = device('mac-aaaaaa', records);
  const pages = [];
  let after = 0;
  for (;;) {
    const got = a.run('lines', { after: String(after) });
    pages.push(got);
    assert.ok(replyBytes(got) <= REPLY_BUDGET_BYTES, 'a page is ' + replyBytes(got));
    assert.ok(got.next > after || got.done);
    after = got.next;
    if (got.done) break;
  }
  assert.ok(pages.length >= 3 && pages.length <= 5, 'pages: ' + pages.length);
  assert.ok(pages.slice(0, -1).every(p => JSON.stringify(p.lines).length <= 41 * 1024 && p.done === false));
  assert.deepEqual(pages.flatMap(p => p.lines.flat()).map(r => r.id), records.map(r => r.id));
  assert.equal(pages[0].total, 40);
  const past = a.run('lines', { after: '500' });
  assert.deepEqual([past.lines, past.next, past.done], [[], 40, true]);
});

test('Lines: a log line is never cut; one over the cap alone is refused with a code and the place, never looped', () => {
  const small = fact('f1', 'job', 'x');
  const big = fact('f2', 'goal', 'y'.repeat(45 * 1024)); // over the 40 KB a page carries, under the reply budget
  const huge = fact('f3', 'exam', 'z'.repeat(50 * 1024)); // cannot be printed in one reply at all
  const a = device('mac-aaaaaa', [small, big, huge]);
  const one = a.run('lines', { after: '0' });
  assert.deepEqual(one.lines.flat().map(r => r.id), ['f1'], 'the page stops before the line that would pass the cap');
  const two = a.run('lines', { after: String(one.next) });
  assert.deepEqual(two.lines.flat().map(r => r.id), ['f2'], 'a line over the cap, alone, still goes');
  const three = a.run('lines', { after: String(two.next) });
  assert.deepEqual(three.refused, [{ path: 'after', why: 'reply_too_large' }]);
  assert.equal(three.at, 2);
  assert.ok(replyBytes(three) < 1000);
});

test('Lines: peer asks how many of its lines this log has taken; a bad position or id is a code', () => {
  const a = device('mac-aaaaaa');
  assert.equal(a.run('lines', { after: BIG, peer: 'log-other' }).have, 0);
  assert.deepEqual(a.run('lines', { after: '-1' }).refused, [{ path: 'after', why: 'bad_position' }]);
  assert.deepEqual(a.run('lines', { after: '1.5' }).refused, [{ path: 'after', why: 'bad_position' }]);
  assert.deepEqual(a.run('lines', { after: BIG, peer: '../x' }).refused, [{ path: 'peer', why: 'bad_position' }]);
});

test('Take: a record this log holds is not written again; the same id with other content is another copy and both are kept', () => {
  const mine = fact('dup', 'job', 'developer');
  const theirs = fact('dup', 'job', 'designer');
  const a = device('mac-aaaaaa', [mine]);
  const same = a.run('take', { from: 'log-b', next: '1', records: JSON.stringify([[mine]]) });
  assert.deepEqual([same.ok, same.taken, same.position], [true, 0, 1]);
  assert.deepEqual(same._changes.records, []);
  const lines = a.state.lines.length;
  const other = a.run('take', { from: 'log-b', next: '2', records: JSON.stringify([theirs]) });
  assert.equal(other.taken, 1);
  assert.equal(a.state.lines.length, lines + 1, 'one new line for the batch');
  assert.equal(a.state.records.filter(r => r.id === 'dup').length, 2);
  assert.equal(merge([], a.state.records).filter(r => r.id === 'dup').length, 1, 'merge picks one, the same on every device');
  assert.equal(a.state.sync.taken['log-b'], 2);
});

test('Take: a bad record is refused with its place, the good ones are kept, and the position does not move', () => {
  const a = device('mac-aaaaaa');
  const good = fact('f1', 'job', 'x');
  const out = a.run('take', { from: 'log-b', next: '3', records: JSON.stringify([[good, { id: 'x', kind: 'fact', at: 'soon', device: 'd' }], 5, [good]]) });
  assert.equal(out.ok, false);
  assert.deepEqual(out.refused, [{ path: 'records.0.1', why: 'bad_time' }, { path: 'records.1', why: 'not_an_object' }]);
  assert.equal(out.taken, 1);
  assert.deepEqual(a.state.records.map(r => r.id), ['f1']);
  assert.equal(a.run('lines', { after: BIG, peer: 'log-b' }).have, 0, 'asked again from where it was');
});

test('Take: a wrong shape is a code and writes nothing; it takes only records, never the open talk, the tries or the guides', () => {
  const a = device('mac-aaaaaa');
  a.state = { ...a.state, openTalk: { id: 't' }, tries: { s: 2 }, guided: { c: 1 } };
  const before = JSON.stringify(a.state);
  for (const [flags, refused] of [
    [{ from: 'log-b', next: '1', records: 'not json' }, [{ path: 'records', why: 'not_json' }]],
    [{ from: 'log-b', next: '1', records: '{"id":"x"}' }, [{ path: 'records', why: 'not_json' }]],
    [{ from: 'log-b', next: 'one', records: '[]' }, [{ path: 'next', why: 'bad_position' }]],
    [{ from: '../x', next: '1', records: '[]' }, [{ path: 'from', why: 'bad_position' }]],
    [{ next: '1', records: '[]' }, [{ path: 'from', why: 'missing' }]],
  ]) {
    assert.deepEqual(a.run('take', flags).refused, refused, JSON.stringify(flags));
  }
  assert.equal(JSON.stringify(a.state), before);
  const own = a.run('lines', { after: BIG }).log_id;
  assert.deepEqual(a.run('take', { from: own, next: '1', records: '[]' }).refused, [{ path: 'from', why: 'bad_position' }], 'a log takes nothing from itself');
  const ok = a.run('take', { from: 'log-b', next: '1', records: JSON.stringify([fact('f1', 'job', 'x')]) });
  assert.deepEqual(Object.keys(ok._changes).sort(), ['records', 'sync']);
  assert.deepEqual([a.state.openTalk, a.state.tries, a.state.guided], [{ id: 't' }, { s: 2 }, { c: 1 }]);
});

// ---- the locks of the two verbs ----------------------------------------------------------------------------------
test('LOCK: only a page-only verb takes records, and the teacher\'s tools are still the six', () => {
  for (const [verb, spec] of Object.entries(VERBS)) {
    if ('records' in spec.args) assert.equal(spec.page, true, verb + ' takes records and is not page-only');
  }
  assert.deepEqual(Object.keys(VERBS).filter(v => 'records' in VERBS[v].args), ['take'], 'take is the one verb that carries records');
  assert.deepEqual(Object.keys(VERBS).filter(v => !VERBS[v].page).sort(), ['analyse', 'fact', 'finding', 'look', 'plan', 'progress']);
  assert.equal(call('take', { for: 'ling', from: 'log-b', next: '1', records: '[]' }, openState({}), { now: T, device: 'd', tail: tailsFrom('a') }, shipped).reply.refused[0].why, 'page_only');
  assert.equal(call('lines', { for: 'ling' }, openState({}), { now: T, device: 'd', tail: tailsFrom('a') }, shipped).reply.refused[0].why, 'page_only');
});

// ---- two devices, in memory ---------------------------------------------------------------------------------------
// Each side holds 30 records the other lacks: facts, a record both have with other content, and a retract of a record
// the other side holds. After a transfer each way both read the same log, and a second round writes nothing.
function diverged(side) {
  const other = side === 'a' ? 'b' : 'a';
  const text = 'v'.repeat(2500);
  const at = i => '2026-11-0' + (side === 'a' ? 1 : 2) + 'T10:' + String(i).padStart(2, '0') + ':00.000Z';
  const records = [];
  for (let i = 0; i < 24; i++) records.push(fact('f' + side + i, 'k_' + side + i, text + side + i, at(i), 'dev-' + side));
  records.push(fact('dup', 'job', 'from ' + side, at(30), 'dev-' + side));
  if (side === 'a') records.push(make('retract', { target: 'fb3' }, { device: 'dev-a', now: at(31), id: 'retract-fb3' }));
  else records.push(fact('f' + side + '24', 'k_' + side + '24', 'x', at(31), 'dev-' + side));
  records.push(make('word', { language: 'en', text: 'tide ' + side, meaning: 'sea', from_session: 'none' }, { device: 'dev-' + side, now: at(32), id: 'word-' + side }));
  records.push(make('word', { language: 'en', text: 'shared', meaning: 'both ' + side, from_session: 'none' }, { device: 'dev-' + side, now: at(33), id: 'word-shared-' + side }));
  records.push(make('review', { word: 'word-' + side, ok: true }, { device: 'dev-' + side, now: at(34), id: 'review-' + side }));
  records.push(fact('f' + side + 'x', 'last_' + other, 'y', at(35), 'dev-' + side));
  return records;
}

test('two devices that diverged by 30 records each end with the same log, the same view, and nothing more to say', () => {
  const a = device('mac-aaaaaa', diverged('a'));
  const b = device('phone-bbbbbb', diverged('b'));
  assert.equal(a.state.records.length, 30);
  assert.equal(b.state.records.length, 30);
  const sizes = [];
  const toB = transfer(a, b, { page: p => sizes.push(p.lines.length) });
  const toA = transfer(b, a);
  assert.ok(toB.calls >= 2 && toA.calls >= 2, 'paged: ' + toB.calls + ' and ' + toA.calls + ' calls (' + sizes.join(',') + ' lines)');
  assert.deepEqual([toB.taken, toA.taken], [30, 30]);
  const readOf = d => merge([], d.state.records);
  assert.deepEqual(readOf(a), readOf(b));
  const ids = readOf(a).map(r => r.id);
  assert.ok(!ids.includes('fb3'), 'the retract of a record the other side held took it away on both');
  assert.ok(ids.includes('retract-fb3') && ids.includes('fa0') && ids.includes('fb0'));
  const read = d => view(d.state.records, '2026-11-09T00:00:00.000Z', { utcOffsetMinutes: 0 });
  assert.deepEqual(read(a), read(b));
  assert.ok(['from a', 'from b'].includes(read(a).facts.job));
  assert.equal(a.state.records.filter(r => r.id === 'dup').length, 2, 'both copies of the conflicting id are on both');
  assert.equal(b.state.records.filter(r => r.id === 'dup').length, 2);
  const lines = [a.state.lines.length, b.state.lines.length];
  assert.deepEqual([transfer(a, b).taken, transfer(b, a).taken], [0, 0]);
  assert.deepEqual([a.state.lines.length, b.state.lines.length], lines, 'a second round writes nothing');
});

// ---- the real door, two real stores, a command line -------------------------------------------------------------------
const DOOR = fileURLToPath(new URL('../scripts/door.mjs', import.meta.url));
const q = text => "'" + String(text).replace(/'/g, "'\\''") + "'"; // the engine puts each argument in one single-quoted word (skill-spec.md "Custom tools")

// Run a verb on a home the way the engine runs a tool: through a shell, every value single-quoted. `argv: true` passes the values as plain arguments.
function viaEngine(home, verb, flags, { now = T, argv = false } = {}) {
  const env = { ...home.env, LINGYU_NOW: now };
  const run = argv
    ? spawnSync(process.execPath, [DOOR, verb, '--for=page', ...Object.entries(flags).map(([k, v]) => '--' + k + '=' + v)], { encoding: 'utf8', env, cwd: home.dir, maxBuffer: 64 << 20 })
    : spawnSync('/bin/sh', ['-c', [q(process.execPath), q(DOOR), verb, '--for=page', ...Object.entries(flags).map(([k, v]) => '--' + k + '=' + q(v))].join(' ')], { encoding: 'utf8', env, cwd: home.dir, maxBuffer: 64 << 20 });
  return JSON.parse(run.stdout);
}

function seed(home, records) {
  mkdirSync(home.data(), { recursive: true });
  writeFileSync(home.data('log.jsonl'), records.map(r => JSON.stringify(r)).join('\n') + '\n');
}

function transferThroughDoors(src, dst, options) {
  const srcId = viaEngine(src, 'lines', { after: BIG }, options).log_id;
  let after = viaEngine(dst, 'lines', { after: BIG, peer: srcId }, options).have;
  let taken = 0;
  let calls = 0;
  for (;;) {
    const got = viaEngine(src, 'lines', { after: String(after) }, options);
    assert.equal(got.ok, true, JSON.stringify(got).slice(0, 300));
    calls++;
    if (got.lines.length) {
      const put = viaEngine(dst, 'take', { from: srcId, next: String(got.next), records: JSON.stringify(got.lines) }, options);
      assert.equal(put.ok, true, JSON.stringify(put).slice(0, 300));
      taken += put.taken;
    }
    after = got.next;
    if (got.done) return { taken, calls };
  }
}

test('through the real door, by the engine\'s quoting: two stores, 30 records each, a retract and a conflict, end with one view', () => {
  const a = makeHome();
  const b = makeHome();
  try {
    seed(a, diverged('a'));
    seed(b, diverged('b'));
    const toB = transferThroughDoors(a, b);
    const toA = transferThroughDoors(b, a);
    assert.ok(toB.calls >= 2 && toA.calls >= 2, 'paged: ' + toB.calls + ' and ' + toA.calls);
    assert.deepEqual([toB.taken, toA.taken], [30, 30]);
    const now = '2026-11-09T00:00:00.000Z';
    const viewOf = h => { const r = viaEngine(h, 'view', {}, { now }); delete r.open_talk; return r; };
    assert.deepEqual(viewOf(a), viewOf(b));
    assert.deepEqual(merge([], a.log()), merge([], b.log()));
    assert.ok(!merge([], a.log()).some(r => r.id === 'fb3'), 'the retract took the record away on both');
    const bytes = [readFileSync(a.data('log.jsonl'), 'utf8'), readFileSync(b.data('log.jsonl'), 'utf8')];
    assert.deepEqual([transferThroughDoors(a, b).taken, transferThroughDoors(b, a).taken], [0, 0]);
    assert.deepEqual([readFileSync(a.data('log.jsonl'), 'utf8'), readFileSync(b.data('log.jsonl'), 'utf8')], bytes, 'a second round writes nothing');
    for (const h of [a, b]) {
      const peers = JSON.parse(readFileSync(h.data('peers.json'), 'utf8'));
      assert.match(peers.log_id, /^log-mac-/);
      assert.equal(Object.keys(peers.taken).length, 1);
      assert.ok(!existsSync(h.data('open-talk.json')) && !existsSync(h.data('tries.json')) && !existsSync(h.data('guided.json')), 'no talk, tries or guide was copied');
    }
  } finally { a.remove(); b.remove(); }
});

// A session as it comes out of a real talk: the sentences that break a command line.
const AWKWARD = [
  "It's fine, isn't it?",
  'She said "no" and left.',
  "Line one\nline two with 'quotes' and \"double\" ones",
  'a back\\slash, a $HOME, a `backtick`, $(echo no), a ; semicolon & an ampersand | a pipe',
  '火锅 is "好吃" — it\'s 一件事。',
  '  leading and trailing  ',
];

test('through the real door: sentences with apostrophes, quotes and newlines survive Take by the engine\'s quoting, by arguments, and back out through Lines', () => {
  const lines = AWKWARD.flatMap((text, i) => [{ who: 'teacher', text: 'Tell me more.' + (i % 2 ? '' : ' Go on') }, { who: 'student', text }]);
  const session = make('session', { language: 'en', scene: 'daily_life', started: T, minutes: 3, lines }, { device: 'phone-bbbbbb', now: T, id: 's-awkward' });
  const batch = [[session], [fact('f1', 'job', "it's \"a\"\nfact")]];
  for (const mode of [{ argv: false, text: JSON.stringify(batch) }, { argv: false, text: JSON.stringify(batch, null, 2) }, { argv: true, text: JSON.stringify(batch) }]) {
    const home = makeHome();
    try {
      const put = viaEngine(home, 'take', { from: 'log-phone', next: '2', records: mode.text }, { argv: mode.argv });
      assert.equal(put.ok, true, JSON.stringify(put));
      assert.equal(put.taken, 2);
      assert.deepEqual(home.log().find(r => r.id === 's-awkward').lines, lines, 'sentences are as said');
      assert.equal(home.log().find(r => r.id === 'f1').value, "it's \"a\"\nfact");
      const back = viaEngine(home, 'lines', { after: '0' }, { argv: mode.argv });
      assert.deepEqual(back.lines.flat().find(r => r.id === 's-awkward').lines, lines);
    } finally { home.remove(); }
  }
});

// ---- evidence and sync meet: what arrives is judged where it is read -----------------------------------------------------
test('through the real door: a finding Take brought with a false quote is listed as unproven; one that arrives before its talk waits, then shows', () => {
  const log = fixtureLog();
  const session = log.find(r => r.kind === 'session' && r.id === 'en-intro');
  const real = log.find(r => r.kind === 'finding' && r.session === 'en-intro');
  const forged = JSON.parse(JSON.stringify(real));
  forged.id = 'finding-forged';
  forged.weaknesses[0].quotes[0].text = 'I have never been to a real English class in my life.';
  const home = makeHome();
  try {
    const take = records => viaEngine(home, 'take', { from: 'log-phone', next: '9', records: JSON.stringify(records) });
    const now = '2026-11-09T00:00:00.000Z';
    const seen = () => viaEngine(home, 'view', {}, { now });
    assert.equal(take([real, forged]).ok, true);
    let v = seen();
    assert.deepEqual([v.stage, v.unproven, v.last_finding], ['first_meeting', [], null], 'both wait for their talk: not shown, not called false');
    assert.equal(take([session]).ok, true);
    v = seen();
    assert.deepEqual(v.unproven, ['finding-forged'], 'the talk is here: the forged one is judged, and listed');
    assert.equal(v.last_finding.id, real.id);
    assert.equal(v.stage, 'lesson');
    assert.deepEqual(v.unanalysed, []);
    assert.equal(home.log().length, 3, 'all three were taken: the log keeps what it was given, the view judges');
  } finally { home.remove(); }
});

test('through the real door: a session whose lines carry source marks travels by Lines and Take like any other, marks and all; a bad mark is refused by its place', () => {
  const lines = [{ who: 'teacher', text: 'How was your week?' }, { who: 'student', text: 'I explained the plan.', src: 'vendor' }, { who: 'student', text: 'I go home.', src: 'device' }, { who: 'student', text: 'Fine.' }];
  const session = make('session', { language: 'en', scene: 'work', started: T, minutes: 2, lines }, { device: 'phone-cccccc', now: T, id: 's-marked' });
  const home = makeHome();
  try {
    const put = viaEngine(home, 'take', { from: 'log-phone', next: '1', records: JSON.stringify([[session]]) }, { argv: false });
    assert.equal(put.ok, true, JSON.stringify(put));
    assert.deepEqual(home.log().find(r => r.id === 's-marked').lines, lines, 'the marks arrive as sent');
    const back = viaEngine(home, 'lines', { after: '0' }, { argv: false });
    assert.deepEqual(back.lines.flat().find(r => r.id === 's-marked').lines, lines);
    const bad = { ...JSON.parse(JSON.stringify(session)), id: 's-bad-mark', lines: [{ who: 'student', text: 'x', src: 'Not A Mark!' }] };
    const refused = viaEngine(home, 'take', { from: 'log-phone', next: '2', records: JSON.stringify([[bad]]) }, { argv: false });
    assert.deepEqual(refused.refused, [{ path: 'records.0.0', why: 'invalid_fields' }]);
  } finally { home.remove(); }
});

test('through the real door: a session with usage travels by Lines and Take like any other, as sent; a usage that is not the declared shape is refused by its place with its own code', () => {
  const usage = { replies: 78, prompt: 216000, response: 4460, total: 220460, prompt_audio: 66000, model: 'voice-model-x' };
  const lines = [{ who: 'teacher', text: 'How was your week?' }, { who: 'student', text: 'I go home.', src: 'device' }];
  const session = make('session', { language: 'en', scene: 'work', started: T, minutes: 2, lines, usage }, { device: 'phone-cccccc', now: T, id: 's-used' });
  const home = makeHome();
  try {
    const put = viaEngine(home, 'take', { from: 'log-phone', next: '1', records: JSON.stringify([[session]]) }, { argv: false });
    assert.equal(put.ok, true, JSON.stringify(put));
    assert.deepEqual(home.log().find(r => r.id === 's-used').usage, usage, 'it arrives as sent');
    const back = viaEngine(home, 'lines', { after: '0' }, { argv: false });
    assert.deepEqual(back.lines.flat().find(r => r.id === 's-used').usage, usage);
    const bad = { ...JSON.parse(JSON.stringify(session)), id: 's-bad-usage', usage: { replies: 1, cost_usd: 3 } };
    const refused = viaEngine(home, 'take', { from: 'log-phone', next: '2', records: JSON.stringify([[bad]]) }, { argv: false });
    assert.deepEqual(refused.refused, [{ path: 'records.0.0', why: 'bad_usage' }]);
    assert.ok(!home.log().some(r => r.id === 's-bad-usage'));
  } finally { home.remove(); }
});

// ---- what this build does not understand yet is held, never in the log (core heldReason, apply.mjs `askHeldAgain`) ------
// The "future kind" and "future closed value" fixtures stand for a newer build's records reaching this one.
const futureKind = (id = 'fk1') => ({ id, kind: 'progress_note', at: T, device: 'mac-newer', text: 'written by a later build' });
const futureSrc = (id = 'fs1') => make('session', { language: 'en', scene: 'work', started: T, minutes: 2, lines: [{ who: 'teacher', text: 'Hello.' }, { who: 'student', text: 'Hi.' }] }, { device: 'mac-newer', now: T, id });
const withFutureSrc = id => ({ ...JSON.parse(JSON.stringify(futureSrc(id))), lines: [{ who: 'teacher', text: 'Hello.' }, { who: 'student', text: 'Hi.', src: 'smart_glasses' }] });

test('Take: a record of a kind this build does not know is held beside the log: the position moves, the log and the view do not change', () => {
  const a = device('mac-aaaaaa', [fact('f1', 'job', 'x')]);
  const out = a.run('take', { from: 'log-b', next: '4', records: JSON.stringify([[futureKind(), fact('f2', 'goal', 'y')]]) });
  assert.deepEqual([out.ok, out.taken, out.held, out.position], [true, 1, 1, 4]);
  assert.deepEqual(a.state.records.map(r => r.id), ['f1', 'f2'], 'only the understood record joined the log');
  assert.deepEqual(a.state.sync.held, [futureKind()]);
  assert.equal(a.state.sync.taken['log-b'], 4);
  assert.equal(a.run('lines', { after: '0' }).lines.flat().some(r => r.id === 'fk1'), false, 'a held record is never offered on');
  assert.deepEqual(Object.keys(view(a.state.records, T, { utcOffsetMinutes: 0 }).facts).sort(), ['goal', 'job']);
  const again = a.run('take', { from: 'log-b', next: '4', records: JSON.stringify([[futureKind()]]) });
  assert.deepEqual([again.ok, again.taken, again.held], [true, 0, undefined], 'the same record again is not held twice');
  assert.equal(a.state.sync.held.length, 1);
});

test('Take: a record with a closed-set word this build does not know (a source mark) is held; with a real fault besides, it is refused', () => {
  const a = device('mac-aaaaaa');
  const out = a.run('take', { from: 'log-b', next: '1', records: JSON.stringify([[withFutureSrc('fs1')]]) });
  assert.deepEqual([out.ok, out.taken, out.held, out.position], [true, 0, 1, 1]);
  assert.deepEqual(a.state.records, []);
  const faulty = withFutureSrc('fs2');
  faulty.lines.push({ who: 'student', text: 7 });
  const refused = a.run('take', { from: 'log-b', next: '2', records: JSON.stringify([[faulty]]) });
  assert.deepEqual(refused.refused, [{ path: 'records.0.0', why: 'invalid_fields' }]);
  assert.equal(a.state.sync.taken['log-b'], 1, 'the position stayed');
});

test('Take: garbage is still refused beside held records, which are kept; and the held record is not kept twice when the lines are offered again', () => {
  const a = device('mac-aaaaaa');
  const lines = JSON.stringify([[futureKind(), { kind: 'progress_note', at: T, device: 'd' }], 5]);
  const out = a.run('take', { from: 'log-b', next: '2', records: lines });
  assert.equal(out.ok, false);
  assert.deepEqual(out.refused, [{ path: 'records.0.1', why: 'bad_id' }, { path: 'records.1', why: 'not_an_object' }]);
  assert.equal(out.held, 1);
  assert.equal(a.state.sync.held.length, 1);
  assert.equal(a.run('lines', { after: BIG, peer: 'log-b' }).have, 0, 'the position did not move');
  a.run('take', { from: 'log-b', next: '2', records: lines });
  assert.equal(a.state.sync.held.length, 1);
});

test('Held records are asked again at every Lines and Take, and join the log (as one new line) when this build understands them', () => {
  // A record an OLDER build held, as its sync state carried it over an update: this build knows the kind.
  const joined = fact('later-known', 'goal', 'travel', T, 'mac-newer');
  const a = device('mac-aaaaaa', [fact('f1', 'job', 'x')]);
  a.state = { ...a.state, sync: { log_id: 'log-mac-aaaaaa-1', taken: { 'log-b': 3 }, held: [joined, futureKind(), { id: 'stale', kind: 'fact', at: T, device: 'd' }] } };
  const lines = a.run('lines', { after: '0' });
  assert.deepEqual(lines.lines.map(l => l.map(r => r.id)), [['f1'], ['later-known']], 'it joins the log as one new line');
  assert.deepEqual(a.state.records.map(r => r.id), ['f1', 'later-known']);
  assert.deepEqual(a.state.sync.held, [futureKind()], 'still-unknown stays; one this build knows and refuses is let go');
  assert.deepEqual(a.state.sync.taken, { 'log-b': 3 }, 'the position is untouched');
  const b = device('mac-bbbbbb');
  b.state = { ...b.state, sync: { log_id: 'log-mac-bbbbbb-1', taken: {}, held: [joined] } };
  const put = b.run('take', { from: 'log-a', next: '1', records: '[]' });
  assert.deepEqual([put.ok, put.taken], [true, 1], 'a Take with nothing new brings it in too');
  assert.deepEqual(b.state.records.map(r => r.id), ['later-known']);
  assert.equal('held' in b.state.sync, false, 'nothing held is no field');
});

test('Take: at most MAX_HELD records are held, the newest', () => {
  const a = device('mac-aaaaaa');
  const many = Array.from({ length: MAX_HELD + 5 }, (_, i) => futureKind('fk' + String(i).padStart(3, '0')));
  const out = a.run('take', { from: 'log-b', next: '1', records: JSON.stringify([many]) });
  assert.deepEqual([out.ok, out.held], [true, MAX_HELD + 5]);
  assert.equal(a.state.sync.held.length, MAX_HELD);
  assert.equal(a.state.sync.held[0].id, 'fk005');
  assert.equal(a.state.sync.held.at(-1).id, 'fk' + String(MAX_HELD + 4).padStart(3, '0'));
});

test('LOCK: a held record changes nothing a view reads, and sync from a newer device to an older one completes', () => {
  const newer = device('mac-newer', [fact('f1', 'job', 'x'), fact('f2', 'goal', 'y', '2026-11-02T19:31:00.000Z')]);
  newer.state = openState({ log: [fact('f1', 'job', 'x'), futureKind(), fact('f2', 'goal', 'y', '2026-11-02T19:31:00.000Z')].map(r => JSON.stringify(r)).join('\n') });
  const older = device('mac-older');
  const result = transfer(newer, older);
  assert.equal(result.taken, 2);
  assert.deepEqual(older.state.records.map(r => r.id), ['f1', 'f2']);
  assert.equal(older.state.sync.held.length, 1);
  assert.deepEqual(transfer(newer, older), { taken: 0, calls: 1 }, 'the next sync has nothing to carry, and nothing stalls');
});

test('through the real door: held records live in peers.json beside the log and never in log.jsonl', () => {
  const home = makeHome();
  try {
    const put = viaEngine(home, 'take', { from: 'log-phone', next: '2', records: JSON.stringify([[withFutureSrc('fs1'), futureKind()]]) }, { argv: false });
    assert.equal(put.ok, true, JSON.stringify(put));
    assert.deepEqual([put.taken, put.held, put.position], [0, 2, 2]);
    assert.deepEqual(home.log(), []);
    const peers = JSON.parse(readFileSync(join(home.dir, 'data', 'peers.json'), 'utf8'));
    assert.deepEqual(peers.held.map(r => r.id), ['fs1', 'fk1']);
    assert.equal(peers.taken['log-phone'], 2);
  } finally { home.remove(); }
});

test('through the real door: a held record this build now understands joins the log at the next Lines, which reports it and writes it as one new line', () => {
  const home = makeHome();
  try {
    seed(home, [fact('f1', 'job', 'x')]);
    // What an older build left in peers.json: a record of a kind it did not know, which this build does (a fact), and one it still does not.
    writeFileSync(home.data('peers.json'), JSON.stringify({ log_id: 'log-mac-door-1', taken: { 'log-phone': 3 }, held: [fact('f2', 'goal', 'travel', T, 'mac-newer'), futureKind()] }) + '\n');
    const first = viaEngine(home, 'lines', { after: '0' }, { argv: false });
    assert.deepEqual([first.ok, first.total, first.done], [true, 2, true]);
    assert.deepEqual(first.lines.map(l => l.map(r => r.id)), [['f1'], ['f2']], 'the rejoined record is a line of its own, after the others');
    assert.deepEqual(home.log().map(r => r.id), ['f1', 'f2'], 'it is on disk, not only in the reply');
    const peers = JSON.parse(readFileSync(home.data('peers.json'), 'utf8'));
    assert.deepEqual([peers.held.map(r => r.id), peers.taken], [['fk1'], { 'log-phone': 3 }]);
    const again = viaEngine(home, 'lines', { after: '0' }, { argv: false });
    assert.equal(again.total, 2, 'asked again, nothing is added twice');
    assert.deepEqual(home.log().map(r => r.id), ['f1', 'f2']);
  } finally { home.remove(); }
});
