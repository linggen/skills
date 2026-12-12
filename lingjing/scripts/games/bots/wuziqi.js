// The human-like player for 五子棋 (games/wuziqi.js; tools/board-bots.mjs).
// A casual player's eye: his own lines first, the rival's four nearly always, its open three about
// half the time, and now and then a second thought — no lookahead, no 跳三.
import { N, candidates, isFive, patternScore } from '../wuziqi.js';

const EYE = { seeFive: 0.95, seeFour: 0.85, seeThree: 0.55, slop: 0.2, noise: 150 };

/* `rand` defaults to Math.random; the sims pass a seeded one, `eye` a different hand; `me` his colour (1 black, 2 white). */
export function pick(board, rand = Math.random, eye = EYE, me = 1) {
  const sc = candidates(board).map((i) => {
    const own = patternScore(board, i, me), opp = patternScore(board, i, 3 - me);
    let o = opp;
    if (opp >= 1e6 && rand() > eye.seeFive) o = 0;
    else if (opp >= 1e4 && opp < 1e6 && rand() > eye.seeFour) o = opp * 0.01;
    else if (opp >= 5000 && opp < 1e4 && rand() > eye.seeThree) o = opp * 0.05;
    return { i, s: own + o + rand() * eye.noise };
  }).sort((a, b) => b.s - a.s);
  if (sc[0].s >= 1e5 || rand() >= eye.slop) return sc[0].i;
  return sc[Math.min(sc.length - 1, 1 + Math.floor(rand() * 3))].i;
}

/* A practised hand (the 五子棋 series' second measure, tools/series-grade.mjs `holds`): it wins when it can, blocks the
   rival's five, finds a 连续冲四 (VCF: fours one after another, each forcing the one block, till a five or an open four),
   and otherwise plays the sharp eye — every three of the rival's seen. It reads only unbroken lines, as the rival does. */
const SHARP = { seeFive: 1, seeFour: 1, seeThree: 0.97, slop: 0.03, noise: 30 };
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
const empties = (board) => board.flatMap((v, i) => (v === 0 ? [i] : []));
const fiveAt = (board, who) => empties(board).filter((i) => isFive(board, i, who));
/* The points that close a four `who` just made at i: the empty ends of an unbroken four through it. */
function closers(board, i, who) {
  const out = [];
  for (const [dr, dc] of DIRS) {
    const ends = [];
    let n = 1;
    for (const s of [1, -1]) {
      let r = Math.floor(i / N) + dr * s, c = (i % N) + dc * s;
      while (r >= 0 && r < N && c >= 0 && c < N && board[r * N + c] === who) { n++; r += dr * s; c += dc * s; }
      if (r >= 0 && r < N && c >= 0 && c < N && board[r * N + c] === 0) ends.push(r * N + c);
    }
    if (n === 4) out.push(...ends);
  }
  return out;
}
/* The first stone of a VCF for `who` within `depth` fours, else -1. */
export function vcf(board, who, depth = 5) {
  if (depth <= 0) return -1;
  const them = 3 - who;
  for (const i of candidates(board)) {
    const b = board.slice(); b[i] = who;
    const close = closers(b, i, who);
    if (!close.length) continue;
    if (close.length >= 2 && !fiveAt(b, them).length) return i; // an open four (or two fours): one block cannot hold both
    const k = close[0];
    if (fiveAt(b, them).some((x) => x !== k)) continue; // the block is not forced: they have a five of their own
    b[k] = them;
    if (fiveAt(b, them).length) continue; // the block made them a four: no longer forcing
    if (vcf(b, who, depth - 1) >= 0) return i;
  }
  return -1;
}
export function sharpPick(board, rand = Math.random, me = 1) {
  const win = fiveAt(board, me);
  if (win.length) return win[0];
  const threat = fiveAt(board, 3 - me);
  if (threat.length) return threat[0];
  const v = vcf(board, me);
  if (v >= 0) return v;
  return pick(board, rand, SHARP, me);
}

// Seeded by the game and the move, so a run replays (tests/board-bots.test.mjs).
function seeded(key) {
  let a = 0;
  for (const ch of key) a = Math.imul(a ^ ch.codePointAt(0), 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* A loss or a draw: 再来一局 at once — never a dead end. A board with an eye (困阵's) has his first stone there. */
export function bot(s) {
  if (s.outcome === 'lost' || s.outcome === 'draw') return { g: 'again' };
  if (s.outcome !== 'open') return null;
  const me = s.side === 'white' ? 2 : 1;
  if (s.eye && !s.board.includes(me)) return { g: 'play', i: String(s.eye[0] * 15 + s.eye[1]) };
  return { g: 'play', i: String(pick(s.board, seeded(`${s.seed}|${s.moves}`), undefined, me)) };
}
