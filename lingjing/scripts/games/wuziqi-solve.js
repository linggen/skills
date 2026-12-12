// 五子棋's threat solver: can the side to move force five within k of its stones, playing only threats?
//
//   wins(board, att, k, { mode, jinshou })  → true / false
//   winningMove(board, att, k, opts)        → the first stone of such a win, else -1
//   threatsOf(board, att, opts)             → the stones `att` may play under the mode (below)
//   defences(board, att, opts)              → after a threat that is no four, every reply that is not lost at once
//
// A THREAT (the rule a 习题 holds his every stone to, and the solver's whole move set — so what it proves is exactly the game the
// page plays, never a guess about other moves):
//   - `vcf` (连续冲四): a stone that makes a four — a point where his next stone is five;
//   - `vct` (连续活三): a four, or a three — a stone after which a second, along one of its own lines, would make two
//     five-points at once (a straight four, or a four-four), which no single block stops;
//   - and, whatever the mode, his five, and the one block of the rival's four when he has one (else the rival's five ends it).
// The defender may play ANY stone. After a four he has one answer (its five-point, unless he has a five); after a three, every
// reply outside `defences` leaves the attacker two stones from five with no block — lost within the k − 1 stones left,
// since a three never stands with fewer than two. So the search over `defences` is the whole game: "a win in k" and "no
// win in k − 1" are proofs, not readings (tools/wuziqi-puzzles.mjs proves each 习题 so; tests/wuziqi-puzzles.test.mjs).
// One loose end, said here: under 禁手 (ai5 as black) a white stone far off can turn one of black's forbidden points into an
// allowed one; the defence set does not look that far. That reading is ai5's, never a 习题's (习题 are freestyle).
//
// Pure, seeded by nothing (deterministic), memoised per call by position.
import { BLACK, EMPTY, N, PIT, SPAN, fivePointsThrough, makesFive, other, step, withStone } from './wuziqi-shape.js';
import { isForbidden } from './wuziqi-renju.js';

/* The rules a search plays under. */
const exactFor = (who, o) => Boolean(o.jinshou) && who === BLACK;
const legal = (b, i, who, o) => b[i] === EMPTY && !(exactFor(who, o) && isForbidden(b, i));
/* Every empty point where `who` makes five now. */
export function fivesOf(b, who, o = {}) {
  const out = [], exact = exactFor(who, o);
  for (let i = 0; i < N * N; i++) if (b[i] === EMPTY && touches(b, i, who) && makesFive(b, i, who, exact)) out.push(i);
  return out;
}
/* i has a stone of `who` next to it — every five-point does (it joins or ends a run). */
function touches(b, i, who) {
  const r = Math.floor(i / N), c = i % N;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr * N + cc] === who) return true;
  }
  return false;
}
/* The five-points a new stone of `who` at i makes. */
const madeFives = (b, i, who, o) => fivePointsThrough(b, i, who, exactFor(who, o));

/* Points worth a stone: empty, within two of a stone (pits draw no one), in board order. */
function near(b) {
  const mark = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const v = b[i];
    if (v === EMPTY || v === PIT) continue;
    const r = Math.floor(i / N), c = i % N;
    for (let rr = Math.max(0, r - 2); rr <= Math.min(N - 1, r + 2); rr++) for (let cc = Math.max(0, c - 2); cc <= Math.min(N - 1, c + 2); cc++) mark[rr * N + cc] = 1;
  }
  const out = [];
  for (let i = 0; i < N * N; i++) if (mark[i] && b[i] === EMPTY) out.push(i);
  return out;
}

/* The most stones of `who` in one five-cell window through m that holds no other stone (m itself not counted): a four
   needs three there, a three two — the cheap look before the real one. */
function windowMost(b, m, who) {
  let most = 0;
  for (let d = 0; d < 4; d++) {
    const span = SPAN[d][m];
    for (let lo = 0; lo <= 4; lo++) {
      let n = 0, ok = true;
      for (let k = lo; k < lo + 5; k++) {
        if (k === 4) continue;
        const j = span[k];
        if (j < 0) { ok = false; break; }
        const v = b[j];
        if (v === who) n++;
        else if (v !== EMPTY) { ok = false; break; }
      }
      if (ok && n > most) most = n;
    }
  }
  return most;
}

/* After `att` stood on m: a second stone of his along m's lines (within four) that makes two five-points the rival cannot both
   block — a straight four or a four-four; or one he cannot block at all (a 禁手 for black, under 禁手). The doubles' points.
   (b holds m; each q is tried in place and taken back.) */
function doublesThrough(b, m, att, o) {
  const out = [], def = other(att);
  for (let d = 0; d < 4; d++) for (let k = -4; k <= 4; k++) {
    if (!k) continue;
    const q = step(m, d, k);
    if (q < 0 || !legal(b, q, att, o)) continue;
    b[q] = att;
    if (double(b, q, att, def, o)) out.push(q);
    b[q] = EMPTY;
  }
  return out;
}
/* The stone at q (standing) leaves `def` no block: two five-points or more, or one he may not play. */
function double(b, q, att, def, o) {
  const f = madeFives(b, q, att, o);
  if (f.length >= 2) return true;
  return f.length === 1 && !legal(b, f[0], def, o);
}
/* `att` playing m (empty) makes a double, tried in place. */
function doubleAt(b, m, att, def, o) {
  if (!legal(b, m, att, o) || windowMost(b, m, att) < 3) return false;
  b[m] = att;
  const yes = double(b, m, att, def, o);
  b[m] = EMPTY;
  return yes;
}

/* What the attacker may play now (the mode's threats, above), fours first. */
export function threatsOf(board, att, o = {}) {
  const own = fivesOf(board, att, o);
  if (own.length) return own; // his five: the end of every threat
  const b = board.slice(), def = other(att), dF = fivesOf(b, def, o);
  if (dF.length) return dF.length === 1 && legal(b, dF[0], att, o) ? [dF[0]] : [];
  const fours = [], threes = [];
  for (const m of near(b)) {
    const most = windowMost(b, m, att);
    if (most < (o.mode === 'vct' ? 2 : 3) || !legal(b, m, att, o)) continue;
    b[m] = att;
    if (most >= 3 && madeFives(b, m, att, o).length) fours.push(m);
    else if (o.mode === 'vct' && doublesThrough(b, m, att, o).length) threes.push(m);
    b[m] = EMPTY;
  }
  return [...fours, ...threes];
}
/* The attacker (to move) has a stone that leaves no block: a win in two. */
function winsInTwo(board, att, o) {
  const b = board.slice(), def = other(att), dF = fivesOf(b, def, o);
  if (dF.length > 1) return false;
  if (dF.length === 1) return doubleAt(b, dF[0], att, def, o); // his four: the block is the only stone
  for (const m of near(b)) if (doubleAt(b, m, att, def, o)) return true;
  return false;
}

/* The defender's replies after a threat that made no four (b: the threat on the board, the defender to move): each reply he
   may play after which the attacker has no win in two. A reply away from every line of the attacker's winning seconds, that
   makes the defender no four, changes none of them — lost at once, so never listed. Under 禁手 for a black attacker the reading
   is as near as that (the loose end above). */
export function defences(board, att, o = {}) {
  const b = board.slice(), def = other(att);
  const wins = near(b).filter((m) => doubleAt(b, m, att, def, o));
  const cand = new Set(wins);
  for (const m of wins) for (let d = 0; d < 4; d++) for (let k = -4; k <= 4; k++) { const q = step(m, d, k); if (q >= 0 && b[q] === EMPTY) cand.add(q); }
  for (const r of near(b)) {
    if (windowMost(b, r, def) < 3 || !legal(b, r, def, o)) continue;
    b[r] = def;
    if (madeFives(b, r, def, o).length) cand.add(r);
    b[r] = EMPTY;
  }
  const out = [];
  for (const r of [...cand].sort((x, y) => x - y)) if (legal(b, r, def, o) && !winsInTwo(withStone(b, r, def), att, o)) out.push(r);
  return out;
}

/* The search. `memo` per top call: position + stones left → the first winning stone (or -1). */
function search(b, att, k, o, memo) {
  const def = other(att);
  if (fivesOf(b, att, o).length) return fivesOf(b, att, o)[0];
  if (k <= 1) return -1;
  const key = `${k}|${b.join('')}`;
  if (memo.has(key)) return memo.get(key);
  o.nodes = (o.nodes ?? 0) + 1;
  if (o.nodes > (o.budget ?? Infinity)) return -1; // ai5's budget, never a proof's (a proof runs without one)
  let found = -1;
  for (const m of threatsOf(b, att, o)) {
    const b1 = withStone(b, m, att), f = madeFives(b1, m, att, o);
    if (f.length >= 2 || (f.length === 1 && !legal(b1, f[0], def, o))) { found = m; break; }
    if (f.length === 1) {
      if (search(withStone(b1, f[0], def), att, k - 1, o, memo) >= 0) { found = m; break; }
      continue;
    }
    if (k - 1 < 2) continue; // a stone that is no four leaves at least two to go
    if (holdsAgainst(b1, att, k - 1, o, memo)) { found = m; break; }
  }
  memo.set(key, found);
  return found;
}
/* b: the attacker's stone that is no four just played (a three, or a forced block); the defender to move. Every reply he may
   make, the attacker still wins within k. A forced block that threatens nothing leaves him a free stone: every point. */
function holdsAgainst(b, att, k, o, memo) {
  const def = other(att);
  const replies = winsInTwo(b, att, o) ? defences(b, att, o) : allReplies(b, def, o);
  return replies.every((r) => search(withStone(b, r, def), att, k, o, memo) >= 0);
}
const allReplies = (b, def, o) => {
  const out = [];
  for (let i = 0; i < N * N; i++) if (legal(b, i, def, o)) out.push(i);
  return out;
};

const OPTS = (o) => ({ mode: 'vcf', jinshou: false, ...o });
/* The first stone of a forced five within k of `att`'s stones, playing only threats; -1 when there is none. */
export const winningMove = (board, att, k, o = {}) => search(board, att, k, OPTS(o), new Map());
export const wins = (board, att, k, o = {}) => winningMove(board, att, k, o) >= 0;
/* The fewest stones to a forced five (2 … max), else 0. */
export function fewest(board, att, max, o = {}) {
  for (let k = 1; k <= max; k++) if (wins(board, att, k, o)) return k;
  return 0;
}
/* The defender's best reply to the attacker's last stone with `left` stones to go: one after which the attacker has no win in
   `left` (the first in board order of several); where every reply loses, the one that holds out longest; a four's block is
   the only reply. −1: no threat stands (the caller plays its own). */
export function refutation(board, att, left, o = {}) {
  const def = other(att), opts = OPTS(o), aF = fivesOf(board, att, opts);
  if (aF.length) return legal(board, aF[0], def, opts) ? aF[0] : -1;
  const options = winsInTwo(board, att, opts) ? defences(board, att, opts) : [];
  for (let k = left; k >= 2; k--) for (const r of options) if (!wins(withStone(board, r, def), att, k, opts)) return r;
  return options[0] ?? -1;
}
