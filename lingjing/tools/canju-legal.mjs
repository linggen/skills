// Is a 象棋残局 position one that could stand on a real board, red to move? (tests/game-xiangqi-pool.test.mjs and
// tools/canju-pool.mjs read it; the game itself never needs it.) Returns the list of faults, empty when legal.
import { parsePos, inCheck } from '../scripts/games/xiangqi.js';

const W = 9;
const MOST = { K: 1, A: 2, B: 2, N: 2, R: 2, C: 2, P: 5 };
const at = ([x, y]) => y * W + x;
const PALACE = (red) => (i) => { const x = i % W, y = (i / W) | 0; return x >= 3 && x <= 5 && (red ? y >= 7 : y <= 2); };
const ADVISOR = { true: new Set([[3, 9], [5, 9], [4, 8], [3, 7], [5, 7]].map(at)), false: new Set([[3, 0], [5, 0], [4, 1], [3, 2], [5, 2]].map(at)) };
const ELEPHANT = { true: new Set([[2, 9], [6, 9], [0, 7], [4, 7], [8, 7], [2, 5], [6, 5]].map(at)), false: new Set([[2, 0], [6, 0], [0, 2], [4, 2], [8, 2], [2, 4], [6, 4]].map(at)) };
const isRed = (p) => p >= 'A' && p <= 'Z';

export function positionFaults(pos) {
  const faults = [], toks = pos.trim().split(/\s+/), seen = new Set();
  for (const t of toks) {
    const sq = t.slice(1);
    if (seen.has(sq)) faults.push(`two pieces on ${sq}`);
    seen.add(sq);
  }
  const b = parsePos(pos), count = {};
  for (let i = 0; i < b.length; i++) {
    const p = b[i];
    if (p === '.') continue;
    const red = isRed(p), k = p.toUpperCase(), x = i % W, y = (i / W) | 0;
    count[p] = (count[p] ?? 0) + 1;
    if (k === 'K' && !PALACE(red)(i)) faults.push(`${p} outside its palace`);
    if (k === 'A' && !ADVISOR[red].has(i)) faults.push(`${p} off its five points (${x},${y})`);
    if (k === 'B' && !ELEPHANT[red].has(i)) faults.push(`${p} off its seven points (${x},${y})`);
    if (k === 'P') {
      const crossed = red ? y <= 4 : y >= 5, behind = red ? y >= 7 : y <= 2;
      if (behind) faults.push(`${p} behind its start rank (${x},${y})`);
      if (!crossed && x % 2 === 1) faults.push(`${p} on an odd file before the river (${x},${y})`);
    }
  }
  for (const [k, most] of Object.entries(MOST)) {
    if ((count[k] ?? 0) > most) faults.push(`too many ${k}`);
    if ((count[k.toLowerCase()] ?? 0) > most) faults.push(`too many ${k.toLowerCase()}`);
  }
  if (count.K !== 1 || count.k !== 1) faults.push('each side needs one general');
  else {
    if (inCheck(b, 'r')) faults.push('red to move is in check (or the generals face)');
    if (inCheck(b, 'b')) faults.push('black is in check with red to move');
  }
  return faults;
}
