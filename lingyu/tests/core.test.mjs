// The repo's scripts/check.sh runs only `*/tests`; the lesson core's own tests live in lingyu/core/test.
// This runs them (and the JavaScriptCore run of the cases) so CI holds the core too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const coreTests = fileURLToPath(new URL('../core/test/', import.meta.url));
// A `node --test` started inside a test run takes the run's context from the environment and then
// only reports to its parent; without the variable it counts and prints for itself.
const env = { ...process.env };
delete env.NODE_TEST_CONTEXT;

test('the core\'s own tests pass, and a real number of them ran', () => {
  const run = spawnSync(process.execPath, ['--test', coreTests], { encoding: 'utf8', env });
  assert.equal(run.status, 0, run.stdout.slice(-2000) + run.stderr);
  const count = name => Number((new RegExp('ℹ ' + name + ' (\\d+)').exec(run.stdout) || [])[1]);
  assert.ok(count('tests') >= 300, 'only ' + count('tests') + ' core tests ran');
  assert.equal(count('pass'), count('tests'));
  assert.equal(count('fail'), 0);
  assert.equal(count('skipped'), 0, 'a skipped core test is a test that did not run (no jsc on this machine?)');
});
