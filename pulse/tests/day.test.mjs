import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const here = (TZ, code) => {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e',
    `const d = await import(${JSON.stringify(new URL('../scripts/day.js', import.meta.url).href)}); console.log(JSON.stringify(${code}))`],
  { env: { ...process.env, TZ }, encoding: 'utf8' });
  return JSON.parse(r.stdout);
};

test('the evening is filed under the day it is here', () => {
  const code = `[d.dayKey(new Date('2026-12-23T01:30:00Z')), d.dayOf('2026-12-23T01:30:00Z'), d.dayOf(null)]`;
  assert.deepEqual(here('America/New_York', code), ['2026-12-22', '2026-12-22', '']);
  assert.deepEqual(here('Asia/Shanghai', code), ['2026-12-23', '2026-12-23', '']);
});

test('the last days are each once, over the hour that is skipped and the one that repeats', () => {
  assert.deepEqual(here('America/New_York', `d.lastDays(3, new Date('2026-03-09T03:30:00Z'))`), ['2026-03-06', '2026-03-07', '2026-03-08']);
  assert.deepEqual(here('America/New_York', `d.lastDays(3, new Date('2026-11-02T04:30:00Z'))`), ['2026-10-30', '2026-10-31', '2026-11-01']);
});

test('the page takes no day from a UTC stamp', () => {
  assert.doesNotMatch(readFileSync(new URL('../scripts/pulse-app.js', import.meta.url), 'utf8'), /toISOString\(\)\.slice\(0, 10\)|_iso \|\| ''\)\.slice\(0, 10\)/);
});
