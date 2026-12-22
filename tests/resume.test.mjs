// Which chat a page picks up is the engine's one rule (`pickResumable`, /shared/api.js): the day's
// session, else the newest one spoken in. A page that takes the newest session itself opens to a
// silent chat when the greeting was lost, and to an older one while the day's session is on.
// CFO, Pulse and Shifu still choose for themselves (each with a case of its own).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const page of ['dj/scripts/dj.js', 'health/scripts/health.js', 'lingjing/scripts/lingjing.js', 'lingyu/scripts/lingyu.js']) {
  test(`${page} resumes by the shared rule`, () => {
    const code = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8');
    assert.match(code, /pickResumable\(/);
    assert.doesNotMatch(code, /created_at/, 'it works out no age of its own');
  });
}
