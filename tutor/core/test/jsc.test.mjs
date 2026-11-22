// The cases also run in the Mac's own JavaScriptCore (see jsc-run.sh); skipped where jsc is absent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readJson } from './support.mjs';

const JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc';
const script = fileURLToPath(new URL('./jsc-run.sh', import.meta.url));

test('every case of cases.json passes in JavaScriptCore', { skip: existsSync(JSC) ? false : 'no jsc on this machine' }, () => {
  const run = spawnSync('/bin/sh', [script], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const total = readJson('../cases.json').cases.length;
  assert.ok(run.stdout.includes('jsc: ' + total + ' of ' + total + ' cases pass'), run.stdout);
});
