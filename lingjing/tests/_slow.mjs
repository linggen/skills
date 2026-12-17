// The one switch for the slow bot sweeps (balance by bot, the 兽潮 nights proved by sweep): off in the everyday run
// (`node --test tests/`), on with SLOW=1 (the release gate's run, and before a balance change). A test that is only a
// sweep goes through slowTest; the instant locks beside it stay plain `test`. No test file reads SLOW itself
// (tests/slow-lock.test.mjs holds that).
import { test } from 'node:test';

export const slow = process.env.SLOW === '1';

/** test(name, [opts], fn): runs only with SLOW=1; otherwise reported as skipped, with the reason. */
export function slowTest(name, opts, fn) {
  if (typeof opts === 'function') [opts, fn] = [{}, opts];
  return test(name, { ...opts, skip: slow ? opts.skip : 'slow bot sweep: SLOW=1 runs it' }, fn);
}
