// 禁手 (games/wuziqi-renju.js) on the textbook cases of the 连珠 rules, each laid out by hand from the definitions.
// Rows and columns 0–14; `p` the point judged (black to play there).
import test from 'node:test';
import assert from 'node:assert/strict';
import { forbidden } from '../scripts/games/wuziqi-renju.js';
import { fivePointsThrough, foursAlong, DIRS } from '../scripts/games/wuziqi-shape.js';

const N = 15, at = (r, c) => r * N + c;
function board(black, white = []) {
  const b = new Array(N * N).fill(0);
  for (const [r, c] of black) b[at(r, c)] = 1;
  for (const [r, c] of white) b[at(r, c)] = 2;
  return b;
}

test('三三: two open threes from one stone is forbidden; one open three is not', () => {
  const b = board([[7, 5], [7, 6], [5, 7], [6, 7]]);
  assert.equal(forbidden(b, at(7, 7)), 'three-three');
  const one = board([[7, 5], [7, 6], [5, 7]]);
  assert.equal(forbidden(one, at(7, 7)), null, 'a three and a two');
});

test('三三 with a broken three (X.X·X and a plain three) is forbidden too', () => {
  // row 7: 4 · 6 and p at 7 → .X.XX. — a split three; column 7: 5, 6 → a plain three
  const b = board([[7, 4], [7, 6], [5, 7], [6, 7]]);
  assert.equal(forbidden(b, at(7, 7)), 'three-three');
});

test('a three already blocked at one end is no live three: three plus a dead three is allowed', () => {
  // row 7: W at 4, black 5 6 · p 7 · and W at 9: neither 4 nor 9 can extend to a straight four
  const b = board([[7, 5], [7, 6], [5, 7], [6, 7]], [[7, 4], [7, 9]]);
  assert.equal(forbidden(b, at(7, 7)), null);
});

test('四四 across two lines is forbidden, open or closed', () => {
  const b = board([[7, 4], [7, 5], [7, 6], [4, 7], [5, 7], [6, 7]]);
  assert.equal(forbidden(b, at(7, 7)), 'four-four');
  const closed = board([[7, 4], [7, 5], [7, 6], [4, 7], [5, 7], [6, 7]], [[7, 3], [3, 7]]);
  assert.equal(forbidden(closed, at(7, 7)), 'four-four');
});

test('四四 in one line: X.XpX.X and XX.pX.XX', () => {
  // row 7: 1 · 3 p=4 5 · 7 — five-points at 2 and 6, two fours in one line
  const b = board([[7, 1], [7, 3], [7, 5], [7, 7]]);
  assert.equal(foursAlong(board([[7, 1], [7, 3], [7, 4], [7, 5], [7, 7]]), at(7, 4), DIRS[0], 1, true), 2);
  assert.equal(forbidden(b, at(7, 4)), 'four-four');
  // row 7: 0 1 · p=3 4 · 6 7 — five-points at 2 and 5
  const c = board([[7, 0], [7, 1], [7, 4], [7, 6], [7, 7]]);
  assert.equal(forbidden(c, at(7, 3)), 'four-four');
});

test('长连: six in a row is forbidden for black, and is no win', () => {
  const b = board([[7, 2], [7, 3], [7, 4], [7, 6], [7, 7]]);
  assert.equal(forbidden(b, at(7, 5)), 'overline');
});

test('an exact five wins even where the same stone makes a 四四 or 三三', () => {
  // row 7: 3 4 5 6 → p 7 is five; column 7: 4 5 6 → a four as well; diagonal three too
  const b = board([[7, 3], [7, 4], [7, 5], [7, 6], [4, 7], [5, 7], [6, 7], [5, 5], [6, 6]]);
  assert.equal(forbidden(b, at(7, 7)), null);
});

test('四三 is allowed (one four and one three)', () => {
  const b = board([[7, 4], [7, 5], [7, 6], [5, 7], [6, 7]]);
  assert.equal(forbidden(b, at(7, 7)), null);
});

test('a false 三三: a three whose every straight-four point is itself a 禁手 (an overline) is no three', () => {
  // row 7: black 6 · p 7 · 8 → .XpX. — its straight-four points are 5 and 9 (the others make no straight four)
  // column 7: black 5, 6 → a plain live three with p
  const base = [[7, 6], [7, 8], [5, 7], [6, 7]];
  assert.equal(forbidden(board(base), at(7, 7)), 'three-three', 'with 5 and 9 open: 三三');
  // columns 5 and 9: three above and two below row 7 — a black stone on (7,5) or (7,9) would make six: 长连
  const cols = [5, 9].flatMap((c) => [[4, c], [5, c], [6, c], [8, c], [9, c]]);
  const b = board([...base, ...cols]);
  assert.equal(forbidden(b, at(7, 5)), 'overline');
  assert.equal(forbidden(b, at(7, 9)), 'overline');
  // the row's only other straight-four points? 4 and 10 give .X.XpX — broken, no straight four
  assert.equal(forbidden(b, at(7, 7)), null, 'the row three is false, so one three: allowed');
});

test('the five-points a stone makes, broken shapes included', () => {
  const b = board([[7, 3], [7, 5], [7, 6]]);
  assert.deepEqual(fivePointsThrough(board([[7, 3], [7, 4], [7, 5], [7, 6]]), at(7, 4), 1).sort((x, y) => x - y), [at(7, 2), at(7, 7)]);
  assert.deepEqual(fivePointsThrough(board([[7, 3], [7, 5], [7, 6], [7, 7]]), at(7, 7), 1), [at(7, 4)], 'X.XXX: the gap');
  assert.equal(forbidden(b, at(7, 4)), null);
});
