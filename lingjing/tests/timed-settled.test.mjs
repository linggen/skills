import test from 'node:test';
import assert from 'node:assert/strict';
import { timedOf } from '../scripts/games/shell.js';
import * as wuziqi from '../scripts/games/wuziqi.js';

test('a timed board offers pause only until its outcome is settled', () => {
  const state = wuziqi.newGame('clock', 1, { clock: 15 });
  assert.equal(timedOf(wuziqi, state), true);
  for (const outcome of ['won', 'lost', 'draw']) {
    assert.equal(timedOf(wuziqi, { ...state, outcome, won: outcome === 'won' }), false, outcome);
  }
  assert.equal(timedOf({ tick() {} }, { won: true }), false);
  assert.equal(timedOf(wuziqi, { clock: 15 }), true, 'a deal still gets a count-in');
});
