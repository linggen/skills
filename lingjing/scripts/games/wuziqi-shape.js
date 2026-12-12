// 五子棋's shape reader: where a stone makes five, and so what a four, a straight four and a three are — broken shapes
// included (X.XXX, XX.XX), which games/wuziqi.js `line()` does not see (it reads unbroken runs only, and ai1–4 and the
// phase-1 levels are scored by it: it stays as it is). Read by the 禁手 judge (wuziqi-renju.js), the threat solver
// (wuziqi-solve.js), ai5 (wuziqi-ai5.js) and the practised hand (bots/wuziqi.js). Pure; the board is games/wuziqi.js's
// (15×15, 0 empty · 1 black · 2 white · 3 a pit no one owns).
//
// `exact`: only a run of exactly five is a five (black under 连珠 rules, where six or more is no five). Without it five
// or more is (freestyle — every board before 禁手, and white always).

export const N = 15;
export const EMPTY = 0, BLACK = 1, WHITE = 2, PIT = 3;
export const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
export const other = (who) => (who === BLACK ? WHITE : BLACK);
export const inside = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

/* The rays: for each line (its index in DIRS) and way (+1 / −1), the cells going out from each point, nearest first. */
const RAYS = DIRS.map((d) => [1, -1].map((s) => Array.from({ length: N * N }, (_, i) => {
  const out = [];
  for (let k = 1; ; k++) {
    const r = Math.floor(i / N) + d[0] * s * k, c = (i % N) + d[1] * s * k;
    if (!inside(r, c)) return out;
    out.push(r * N + c);
  }
})));
const dirIndex = (d) => (typeof d === 'number' ? d : d === DIRS[0] ? 0 : d === DIRS[1] ? 1 : d === DIRS[2] ? 2 : d === DIRS[3] ? 3 : DIRS.findIndex((x) => x[0] === d[0] && x[1] === d[1]));
/* For each line and point, the nine cells from four back to four on (the point itself in the middle), −1 off the board. */
export const SPAN = DIRS.map((d, di) => Array.from({ length: N * N }, (_, i) => {
  const out = new Int16Array(9).fill(-1);
  out[4] = i;
  RAYS[di][0][i].slice(0, 4).forEach((j, k) => { out[5 + k] = j; });
  RAYS[di][1][i].slice(0, 4).forEach((j, k) => { out[3 - k] = j; });
  return out;
}));
/* The cell `k` steps from i along d (k may be negative), else -1 (off the board). */
export function step(i, d, k) {
  if (k >= -4 && k <= 4) return SPAN[dirIndex(d)][i][k + 4];
  const ray = RAYS[dirIndex(d)][k > 0 ? 0 : 1][i];
  return ray[Math.abs(k) - 1] ?? -1;
}

/* The unbroken run of `who` through i along d, as if `who` stood on i: its length. */
export function runAt(board, i, d, who) {
  const rays = RAYS[dirIndex(d)], up = rays[0][i], down = rays[1][i];
  let n = 1;
  for (let k = 0; k < up.length && board[up[k]] === who; k++) n++;
  for (let k = 0; k < down.length && board[down[k]] === who; k++) n++;
  return n;
}

/* `who` on the empty i makes five (along d, or along any line). */
export const fiveAlong = (board, i, d, who, exact = false) => {
  const n = runAt(board, i, d, who);
  return exact ? n === 5 : n >= 5;
};
export const makesFive = (board, i, who, exact = false) => board[i] === EMPTY && DIRS.some((d) => fiveAlong(board, i, d, who, exact));

/* Every empty point where `who` makes five now. */
export function fivePoints(board, who, exact = false) {
  const out = [];
  for (let i = 0; i < N * N; i++) if (makesFive(board, i, who, exact)) out.push(i);
  return out;
}

/* The empty points along d within four of i (both ways) where `who` makes five along d — with i taken as `who`'s, whether
   or not it stands there yet. The fours through i along d are read from these. */
export function fivePointsAlong(board, i, d, who, exact = false) {
  const b = board[i] === who ? board : withStone(board, i, who), out = [], rays = RAYS[dirIndex(d)];
  for (const ray of [rays[1][i], rays[0][i]]) for (let k = 0; k < 4 && k < ray.length; k++) {
    const j = ray[k];
    if (b[j] === EMPTY && fiveAlong(b, j, d, who, exact) && inFiveWith(b, j, d, who, i)) out.push(j);
  }
  return out;
}
/* The five j would make along d holds i (i stands on the run through j). */
function inFiveWith(board, j, d, who, i) {
  const rays = RAYS[dirIndex(d)];
  for (const ray of [rays[0][j], rays[1][j]]) for (const x of ray) {
    if (board[x] !== who) break;
    if (x === i) return true;
  }
  return false;
}
/* The five-points a stone of `who` at i makes (or holds, standing there): along every line through it. */
export function fivePointsThrough(board, i, who, exact = false) {
  const out = new Set();
  for (const d of DIRS) for (const j of fivePointsAlong(board, i, d, who, exact)) out.add(j);
  return [...out];
}

/* The fours i makes along d: 0, 1, or 2 (two in one line, X.XXX.X — a 四四 on its own). Two five-points five apart are
   one four, the straight one (.XXXX.). */
export function foursAlong(board, i, d, who, exact = false) {
  const p = fivePointsAlong(board, i, d, who, exact);
  if (p.length < 2) return p.length;
  if (p.length === 2 && Math.abs(lineIndex(p[0], d) - lineIndex(p[1], d)) === 5) return 1;
  return p.length;
}
/* i makes a straight four along d: two five-points five apart (.XXXX.). */
export function straightFourAlong(board, i, d, who, exact = false) {
  const p = fivePointsAlong(board, i, d, who, exact);
  return p.length === 2 && Math.abs(lineIndex(p[0], d) - lineIndex(p[1], d)) === 5;
}
/* A cell's place along a direction (its column, or its row on a vertical). */
const lineIndex = (i, d) => (d[1] === 0 ? Math.floor(i / N) : i % N);

export function withStone(board, i, who) {
  const b = board.slice();
  b[i] = who;
  return b;
}
