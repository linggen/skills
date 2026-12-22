// Shifu's days are the days here: a scan at half past eight in the evening in
// New York is today's, though the UTC date has already turned over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

test('an evening scan is filed under its own day', () => {
  const url = (f) => JSON.stringify(new URL(`../scripts/${f}`, import.meta.url).href);
  const code = `
    const real = Date; const at = real.parse('2026-12-23T01:30:00Z');
    globalThis.Date = class extends real { constructor(...a) { super(...(a.length ? a : [at])); } static now() { return at; } };
    const kept = {}; globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
    const { saveScoreHistory, getScoreHistory } = await import(${url('health-score.js')});
    const { localDay } = await import(${url('shifu-io.js')});
    saveScoreHistory(80, 100);
    console.log(JSON.stringify([getScoreHistory()[0].date, localDay(), localDay(at)]));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, TZ: 'America/New_York' }, encoding: 'utf8' });
  assert.deepEqual(JSON.parse(r.stdout), ['2026-12-22', '2026-12-22', '2026-12-22']);
});

test('no script cuts a day out of a UTC stamp', () => {
  const dir = new URL('../scripts/', import.meta.url);
  const cut = readdirSync(dir).filter((f) => /\.(js|sh)$/.test(f))
    .filter((f) => /toISOString\(\)\.slice\(0, (7|10)\)/.test(readFileSync(new URL(f, dir), 'utf8')));
  assert.deepEqual(cut, []);
});
