// A loss stays put until the player asks to play again.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as dash from '../scripts/games/dash.js';
import * as rain from '../scripts/games/rain.js';
import * as qimai from '../scripts/games/qimai.js';

test('runner does not restart after a loss', () => {
  const level = { id: 'loss', speed: 'normal', bpm: 120, len: 24, things: [[4, 's']] };
  let s = dash.act(dash.newGame('loss', 1, { levels: [level] }), { g: 'hold' }).state;
  dash.act(s, { g: 'release' });
  while (!s.deaths) s = dash.tick(s, 10);
  for (let i = 0; i < 50; i++) s = dash.tick(s, 100);
  assert.equal(s.phase, 'lost');
  assert.equal(s.attempt, 1);
});

test('a broken breath stays lost until retry', () => {
  const level = { id: 'loss', len: 1800, speed: 90, path: [[0, 110], [1800, 110]], width: [[0, 46]] };
  let s = qimai.newGame('loss', 1, { levels: [level] });
  while (!s.chas) s = qimai.tick(s, 50);
  for (let i = 0; i < 50; i++) s = qimai.tick(s, 100);
  assert.equal(s.phase, 'lost');
  s = qimai.act(s, { g: 'restart' }).state;
  assert.equal(s.phase, 'ready');
});

test('flooded rain does not start another night', () => {
  let s = rain.act(rain.newGame('loss'), { g: 'start' }).state;
  while (!s.floods) s = rain.tick(s, 50);
  assert.equal(s.lost, true);
  const at = s.t;
  for (let i = 0; i < 50; i++) s = rain.tick(s, 100);
  assert.equal(s.t, at);
  assert.equal(s.lost, true);
});
