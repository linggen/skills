// 禁手 — black's forbidden points under the 连珠 (renju) rules, judged from the definitions (RIF):
//   - five: exactly five in a row. Black's exact five wins even where the same stone also makes a forbidden shape.
//   - 长连 (overline): six or more black in a row — forbidden, and no five for black.
//   - 四四 (double four): one stone making two fours or more — two lines, or two in one line (X.XXX.X, XX.XX.XX). A four is
//     a shape one stone from an exact five; a straight four (.XXXX.) is one four.
//   - 三三 (double three): one stone making two live threes or more. A live three is a three that one more stone turns into a
//     straight four — on a point that is not itself forbidden (the rule recurses: a three whose only straight-four point is a
//     禁手 is no three).
// White is bound by none of it (and five or more wins for white). Pure; games/wuziqi.js asks it where a deal says `jinshou`.
import { BLACK, DIRS, EMPTY, SPAN, fiveAlong, foursAlong, step, straightFourAlong, withStone } from './wuziqi-shape.js';

/* Why black may not play the empty i: 'overline' · 'four-four' · 'three-three', else null (allowed — an exact five, or no
   forbidden shape). */
export function forbidden(board, i) {
  if (board[i] !== EMPTY || !crowded(board, i)) return null;
  const b = withStone(board, i, BLACK);
  if (DIRS.some((d) => fiveAlong(b, i, d, BLACK, true))) return null;
  if (DIRS.some((d) => fiveAlong(b, i, d, BLACK, false))) return 'overline';
  let fours = 0, threes = 0;
  for (const d of DIRS) {
    const f = foursAlong(b, i, d, BLACK, true);
    fours += f;
    if (!f && liveThreeAlong(b, i, d)) threes++;
  }
  if (fours >= 2) return 'four-four';
  if (threes >= 2) return 'three-three';
  return null;
}
export const isForbidden = (board, i) => forbidden(board, i) != null;

/* The quick look: a forbidden shape needs black stones near i on two lines (two each, for 三三 · 四四), or four on one (长连,
   a 四四 in one line). With no five on the board, every stone of such a shape lies within four of i. */
function crowded(board, i) {
  let lines = 0;
  for (let d = 0; d < 4; d++) {
    const span = SPAN[d][i];
    let n = 0;
    for (let k = 0; k < 9; k++) if (k !== 4 && span[k] >= 0 && board[span[k]] === BLACK) n++;
    if (n >= 4) return true;
    if (n >= 2) lines++;
  }
  return lines >= 2;
}

/* The black stone at i (standing) makes a live three along d: some empty point within four along d, itself allowed,
   turns it into a straight four through i. */
function liveThreeAlong(b, i, d) {
  for (let k = -4; k <= 4; k++) {
    if (!k) continue;
    const q = step(i, d, k);
    if (q < 0 || b[q] !== EMPTY) continue;
    const bq = withStone(b, q, BLACK);
    if (!straightFourAlong(bq, i, d, BLACK, true) || !straightFourAlong(bq, q, d, BLACK, true)) continue;
    if (!isForbidden(b, q)) return true;
  }
  return false;
}

/* Words for a refusal, in the player's tongue. */
export const FOUL = {
  zh: { overline: '禁手：长连', 'four-four': '禁手：四四', 'three-three': '禁手：三三' },
  en: { overline: 'Forbidden: an overline', 'four-four': 'Forbidden: a double four', 'three-three': 'Forbidden: a double three' },
};
