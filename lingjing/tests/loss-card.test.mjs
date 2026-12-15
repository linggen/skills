import test from 'node:test';
import assert from 'node:assert/strict';
import { lossCardHtml, isLost } from '../scripts/games/kit/lost.js';

test('loss card has both actions and the stuck line in both languages', () => {
  assert.match(lossCardHtml('zh', true), /再来一局/);
  assert.match(lossCardHtml('zh', true), /退出/);
  assert.match(lossCardHtml('zh', true), /算了，往下走/);
  assert.doesNotMatch(lossCardHtml('zh', false), /算了，往下走/);
  assert.match(lossCardHtml('en', true), /Play again/);
  assert.match(lossCardHtml('en', true), /Leave/);
});

test('recognizes reported loss states without treating a win as a loss', () => {
  for (const state of [{ lost: true }, { phase: 'lost' }, { phase: 'failed' }, { outcome: 'lost' }]) assert.equal(isLost(state), true);
  assert.equal(isLost({ won: true, lost: true }), false);
  assert.equal(isLost({ phase: 'play' }), false);
});
