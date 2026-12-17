// The lock on the SLOW switch (tests/_slow.mjs): no test file reads SLOW itself. Each slow sweep goes through slowTest,
// so the switch is one place and the everyday run's skips are the same skips everywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

test('no test file reads SLOW itself: a gated test goes through slowTest (tests/_slow.mjs)', () => {
  const dir = new URL('.', import.meta.url);
  const READS = /process\.env(\.SLOW\b|\[\s*['"]SLOW['"]\s*\])|\benv\.SLOW\b/;
  const hits = readdirSync(dir).filter((f) => f.endsWith('.mjs') && !['_slow.mjs', 'slow-lock.test.mjs'].includes(f))
    .filter((f) => READS.test(readFileSync(new URL(f, dir), 'utf8')));
  assert.deepEqual(hits, [], 'a test file reads SLOW: use slowTest from ./_slow.mjs instead');
});
