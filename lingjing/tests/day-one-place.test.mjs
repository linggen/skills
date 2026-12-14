// What day it is, decided in one place (scripts/state.mjs dayKey and dayNumber): the player's own calendar day, by the clock of
// the machine the rules run on. A UTC date (`toISOString().slice(0, 10)`, getUTC*) read as "today" beside dayKey is another day
// for anyone whose evening crosses UTC midnight — west of Greenwich, every evening — so a day stamped one way and compared the other
// never matches (tools/explore.mjs and tools/numbers.mjs did this until 2026-12-14).
//
// The other half of the rule is the tests': a save made at a wall-clock time (`new Date(2026, 9, 20, 9)`, the same day and hour
// in every zone) takes its seed from that instant (newState: `seed = now.toISOString()`), and the instant is another in each
// zone — so every seeded draw moves with the zone. A test whose draws hang on the seed pins it (tests/mijing.test.mjs SEED).
// CI runs in UTC; scripts/check.sh runs in UTC too (CHECK_TZ to sweep another zone), so the Mac sees what CI sees.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');

/* Every place 灵境 reads a UTC calendar date, and why that one is no player's day. Counted by line: a new one in a listed
   file fails as surely as one in a new file. */
const UTC_DATE = /\.to(ISOString|JSON)\(\)\s*\.\s*(slice|substring|substr|split)\(|\.getUTC(FullYear|Month|Date|Day|Hours)\(/;
const ALLOWED = {
  'scripts/state.mjs': [3, 'weekKey: the ISO week counted on a UTC date built from the local day'],
  'scripts/rules/roots.mjs': [1, 'a typed birthday (YYYY-MM-DD) checked to be a real date: no clock'],
  'scripts/rules/fortune.mjs': [1, 'a typed birthday (YYYY-MM-DD) checked to be a real date: no clock'],
  'scripts/rules/worldline.mjs': [1, 'a moment shown with its Z, not a day'],
  'scripts/rules/analytics.mjs': [2, 'the month file a log line goes in, by its UTC `at`; the line\'s day is dayKey'],
  'scripts/stats.mjs': [1, 'the calendar day after a day key: date arithmetic on a key, no clock'],
  'tools/numbers.mjs': [1, 'the date a report was written, its label'],
  'tools/playbot/playbot.mjs': [1, 'the date a run was made, its label'],
};
function sources(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['vendor', 'node_modules'].includes(e.name)) sources(p, out); continue; }
    if (/\.m?js$/.test(e.name) && !e.name.endsWith('.min.mjs')) out.push(p);
  }
  return out;
}

test('灵境 reads no UTC date as a day, but where the list says why', () => {
  const found = {};
  for (const f of [...sources(path.join(ROOT, 'scripts')), ...sources(path.join(ROOT, 'tools'))]) {
    const n = fs.readFileSync(f, 'utf8').split('\n').filter((l) => UTC_DATE.test(l)).length;
    if (n) found[path.relative(ROOT, f)] = n;
  }
  for (const [f, n] of Object.entries(found)) {
    assert.ok(ALLOWED[f], `${f}: reads a UTC date (${n} lines) — the player's day is state.mjs dayKey / dayNumber`);
    assert.equal(n, ALLOWED[f][0], `${f}: ${n} lines read a UTC date, the list says ${ALLOWED[f][0]} (${ALLOWED[f][1]})`);
  }
  for (const f of Object.keys(ALLOWED)) assert.ok(found[f], `${f}: listed but reads no UTC date now — take it off the list`);
});

/* The day's deciders, read in a zone and at an instant where the local day is not the UTC day. Run in a child: the parent's zone
   is whatever the runner's is (UTC in CI, where the two days are one and this would prove nothing). */
const CHILD = `
const { dayKey, dayNumber, newState, periodKey, rollDay } = await import(${JSON.stringify(path.join(ROOT, 'scripts/state.mjs'))});
const { turnOf } = await import(${JSON.stringify(path.join(ROOT, 'scripts/quest.mjs'))});
const { loadContent } = await import(${JSON.stringify(path.join(ROOT, 'scripts/content.mjs'))});
const now = new Date(process.env.AT);
const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now).map((p) => [p.type, p.value]));
const local = parts.year + '-' + parts.month + '-' + parts.day;
const s = { day: { key: 'old', progress: 1, wealth: 1 } };
rollDay(s, now);
console.log(JSON.stringify({
  utc: now.toISOString().slice(0, 10), local, dayKey: dayKey(now), period: periodKey('day', now), rolled: s.day.key,
  fresh: newState(loadContent(), 'zh', now).day.key,
  number: dayNumber(now), numberOfKey: Date.parse(local + 'T00:00:00Z') / 864e5, turn: turnOf(now),
}));
`;
for (const [tz, at, what] of [
  ['America/New_York', '2026-12-14T03:30:00Z', 'a New York evening, 22:30 — past UTC midnight'],
  ['Asia/Shanghai', '2026-12-13T18:00:00Z', 'a Shanghai night, 02:00 — UTC still on the day before'],
]) {
  test(`the day is the player's own: ${what} (${tz})`, () => {
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', CHILD], { encoding: 'utf8', env: { ...process.env, TZ: tz, AT: at } });
    assert.equal(run.status, 0, run.stderr);
    const d = JSON.parse(run.stdout.trim().split('\n').at(-1));
    assert.notEqual(d.utc, d.local, 'the instant is one where the two days differ, or this proves nothing');
    for (const k of ['dayKey', 'period', 'rolled', 'fresh']) assert.equal(d[k], d.local, `${k} is the local day`);
    assert.equal(d.number, d.numberOfKey, 'dayNumber counts dayKey\'s day');
    assert.equal(d.turn, ((d.numberOfKey % 2) + 2) % 2, 'the quest menu turns by dayKey\'s day');
  });
}
