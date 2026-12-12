// 五子棋's ai5 — 国手, the 筑基 rival (phase 2): it reads threats, which ai1–4 do not (they score one stone at a time,
// games/wuziqi.js). In order:
//   1. its own five; 2. the block of his five; 3. its own 连续冲四 (VCF, up to VCF_DEPTH stones); 4. if he has a VCF, the reply
//   that leaves him none (a counter-four of its own counts); 5. its own 连续活三 (VCT, up to VCT_DEPTH); 6. if he has a VCT, a
//   reply that leaves him none, as far as the budget reads; 7. otherwise the steady hand's look-one-ahead (`fallback`: ai4's).
// The searches are games/wuziqi-solve.js's, held by a node budget (never the clock), so a move is the same on every device
// and every seed. Under 禁手 (`jinshou`) as black it never plays a forbidden point; as white it reads black's forbidden
// blocks as no blocks (the solver's rule), the trap 褚先生 sets.
import { fivesOf, wins, winningMove } from './wuziqi-solve.js';
import { BLACK, other, withStone } from './wuziqi-shape.js';
import { isForbidden } from './wuziqi-renju.js';

export const VCF_DEPTH = 9, VCT_DEPTH = 5;
const BUDGET = { vcf: 1500, vct: 400, hold: 150 };

/* `me` its colour; `fallback(board, rand, me, allowed)` the quiet move; `order(board, me)` the points worth a look, best first. */
export function ai5Pick(board, rand, me, { jinshou = false } = {}, fallback, order) {
  const them = other(me), o = { jinshou };
  const allowed = (i) => !(jinshou && me === BLACK && isForbidden(board, i));
  const mine = fivesOf(board, me, o).filter(allowed);
  if (mine.length) return mine[0];
  const theirs = fivesOf(board, them, o);
  const block = theirs.find(allowed);
  if (block != null) return block;
  const vcf = winningMove(board, me, VCF_DEPTH, { ...o, mode: 'vcf', budget: BUDGET.vcf });
  if (vcf >= 0) return vcf;
  const top = order(board, me).filter(allowed).slice(0, 8);
  const threatened = (mode, depth) => wins(board, them, depth, { ...o, mode, budget: BUDGET[mode] });
  const holds = (mode, depth) => top.find((i) => !wins(withStone(board, i, me), them, depth, { ...o, mode, budget: BUDGET.hold }));
  if (threatened('vcf', VCF_DEPTH)) { const i = holds('vcf', VCF_DEPTH); if (i != null) return i; }
  const vct = winningMove(board, me, VCT_DEPTH, { ...o, mode: 'vct', budget: BUDGET.vct });
  if (vct >= 0) return vct;
  if (threatened('vct', VCT_DEPTH - 1)) { const i = holds('vct', VCT_DEPTH - 1); if (i != null) return i; }
  return fallback(board, rand, me, allowed);
}
