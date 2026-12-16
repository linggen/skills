import test from 'node:test';
import assert from 'node:assert/strict';
import { timedOf } from '../scripts/games/shell.js';
import * as luoshu from '../scripts/games/luoshu.js';

test('a timed board offers pause only until its outcome is settled', () => {
  const state = { deep: true };
  assert.equal(timedOf(luoshu, state), true);
  for (const outcome of ['won', 'lost', 'draw']) {
    assert.equal(timedOf(luoshu, { ...state, outcome, won: outcome === 'won' }), false, outcome);
  }
  assert.equal(timedOf({ tick() {} }, { won: true }), false);
  assert.equal(timedOf(luoshu, {}), false, 'a deal without the held breath gets no count-in');
});
