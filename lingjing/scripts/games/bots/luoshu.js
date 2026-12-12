// The human-like player for 洛书九宫 (games/luoshu.js; tools/board-bots.mjs).
// Think it through: of the eight Lo Shu squares, the one that fits the givens; then pick a number, set it. It never copies
// 葛六's fingers (二试's decoy). Under the Zhang (`deep`): the eight by their dots, then the five pressed once as it comes —
// pushed back, it shuts its eyes and listens (holds) until the heart is well under steady, lets go, and sets the five.
import { allSquares, MIDDLE, DEEP } from '../luoshu.js';

const MARGIN = 0.12; // how far under steady before it lets go: the heart climbs again while the hand moves

export function bot(s) {
  if (s.won || s.out || s.lit != null) return null;
  const fits = (g) => s.givens.every((i) => g[i] === s.cells[i]);
  // under the Zhang nothing is given: the square its stones so far agree with
  const sol = s.deep ? allSquares().find((g) => s.cells.every((n, i) => !n || g[i] === n)) ?? allSquares()[0] : allSquares().find(fits);
  const wrong = s.cells.findIndex((n, i) => n && n !== sol[i]);
  if (wrong >= 0) return { g: 'cell', i: wrong }; // lift a misplaced one
  const order = s.deep ? [0, 1, 2, 3, 5, 6, 7, 8, MIDDLE] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const i = order.find((k) => !s.cells[k]);
  if (i == null) return null;
  if (s.deep && i === MIDDLE && s.pushes > 0) {
    if (s.luan > DEEP.steady - MARGIN) return s.holding ? null : { hold: {} };
    if (s.holding) return { release: true };
  }
  return s.pick === sol[i] ? { g: 'cell', i } : { g: 'pick', n: sol[i] };
}
