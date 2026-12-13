// The human-like player for 象棋残局 (games/xiangqi.js; tools/board-bots.mjs): read the position through — a red move
// after which every black reply still loses within the moves left (the board's own search, redMates) — then pick the
// piece and set it down. Black's turn is the board's (think/answer, the page's Worker; the harness lays it in).
import { HOLD_SEE, blackMates, inCheck, legalMoves, redMates } from '../xiangqi.js';
import { HOLD } from '../xiangqi-hold.js';

const W = 9;
const after = (b, f, t) => { const a = b.split(''); a[t] = a[f]; a[f] = '.'; return a.join(''); };
const at = (i) => `${i % W},${Math.floor(i / W)}`;
// A move that gives check is read first: a mate is nearly always one (the answer is the same in any order, and a deep
// board's wrong moves are the slow ones to rule out).
const checksFirst = (b) => legalMoves(b, 'r').sort((p, q) => inCheck(after(b, q[0], q[1]), 'b') - inCheck(after(b, p[0], p[1]), 'b'));
const wins = (b, left) => checksFirst(b).find(([f, t]) => {
  const n = after(b, f, t), replies = legalMoves(n, 'b');
  return !replies.length || (left > 1 && replies.every(([g, h]) => redMates(after(n, g, h), left - 1)));
});

/* A hold (守和: 七星聚会) is played as a player who knows the old book plays it: its line while black keeps to it, else a move after
   which black has no mate within the board's own look (HOLD_SEE), a check first. */
const holds = (s) => {
  const book = s.book ? HOLD[s.puzzle]?.line?.[2 * (s.hold - s.left)] : null;
  return book ?? checksFirst(s.board).find(([f, t]) => !blackMates(after(s.board, f, t), HOLD_SEE));
};

export function bot(s) {
  if (!s || s.outcome !== 'open' || s.wait) return null;
  const m = s.hold ? holds(s) : wins(s.board, s.left);
  if (!m) return null;
  return s.sel === m[0] ? { g: 'go', at: at(m[1]) } : { g: 'pick', at: at(m[0]) };
}
