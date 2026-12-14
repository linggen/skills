import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { timedOf } from '../scripts/games/shell.js';

const source = readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
const fn = source.match(/function qianAutoPop\([^)]*\) \{[\s\S]*?\n\}/)[0];
// the one question what pops asks of the stage (lingjing.js timedIn; tests/covered-hold.test.mjs)
const timedInSrc = ['timedIn', 'gameLoading'].map((n) => source.match(new RegExp(`function ${n}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}`))[0]).join('\n');

test('daily qian waits without being spent until the timed board settles', () => {
  const store = new Map(), view = {}, board = { mod: { tick() {} }, state: {} };
  const context = { look: { today: { date: '2026-12-12' }, qian: true, tasks: [{ id: 'lock', game: 'luoshu' }] }, isTale: () => false, GAMES: { luoshu: null }, view, bout: null, timedOf,
    boardFor: () => board, herKey: () => 'save', keep: (v) => Object.assign(view, v),
    localStorage: { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) } };
  const pop = runInNewContext(`${timedInSrc}; (${fn})`, context);
  const slots = { main: [{ card: 'board', id: 'lock' }] };
  pop(slots);
  assert.equal(view.qianOpen, undefined);
  assert.equal(store.size, 0);
  board.state.outcome = 'lost';
  pop(slots);
  assert.equal(view.qianOpen, true);
  assert.equal(store.size, 1);
  assert.match(source, /qianAutoPop\(slots\)/);
});

test('daily qian waits, unspent, while a board in the column is still loading its game', () => {
  const store = new Map(), view = {};
  let board = null;
  const context = { look: { today: { date: '2026-12-13' }, qian: true, tasks: [{ id: 'lock', game: 'luoshu' }] }, isTale: () => false, GAMES: { luoshu: null }, view, bout: null, timedOf,
    boardFor: () => board, herKey: () => 'save', keep: (v) => Object.assign(view, v),
    localStorage: { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) } };
  const pop = runInNewContext(`${timedInSrc}; (${fn})`, context);
  const slots = { main: [{ card: 'board', id: 'lock' }] };
  pop(slots);
  assert.equal(view.qianOpen, undefined);
  assert.equal(store.size, 0);
  board = { mod: { tick() {} }, state: {} };
  pop(slots);
  assert.equal(view.qianOpen, undefined);
  board.state.outcome = 'won';
  pop(slots);
  assert.equal(view.qianOpen, true);
  assert.equal(store.size, 1);
});
