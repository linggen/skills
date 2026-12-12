// The human-like player for 五子棋 (games/wuziqi.js; tools/board-bots.mjs).
// A casual player's eye: his own lines first, the rival's four nearly always, its open three about
// half the time, and now and then a second thought — no lookahead, no 跳三.
import { N, aiMove, candidates, isFive, patternScore } from '../wuziqi.js';
import { forbidden } from '../wuziqi-renju.js';
import { threatsOf, winningMove } from '../wuziqi-solve.js';

const EYE = { seeFive: 0.95, seeFour: 0.85, seeThree: 0.55, slop: 0.2, noise: 150 };

/* `rand` defaults to Math.random; the sims pass a seeded one, `eye` a different hand; `me` his colour (1 black, 2 white). */
export function pick(board, rand = Math.random, eye = EYE, me = 1, allowed = () => true) {
  const sc = candidates(board).filter(allowed).map((i) => {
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
export function sharpPick(board, rand = Math.random, me = 1, allowed = () => true, depth = 5, eye = SHARP) {
  const win = fiveAt(board, me).filter(allowed);
  if (win.length) return win[0];
  const threat = fiveAt(board, 3 - me).filter(allowed);
  if (threat.length) return threat[0];
  const v = vcf(board, me, depth);
  if (v >= 0 && allowed(v)) return v;
  return pick(board, rand, eye, me, allowed);
}

/* The seasoned hand: an attacker who reads — its five, his five's block, its own 连续冲四 (VCF) and 连续活三 (VCT), the
   block of his VCF, else its own lines first (its shapes half again his). */
const SEASONED = { vcf: 7, vct: 4, budget: 600 };
export function seasonedPick(board, rand, me, allowed = () => true, jinshou = false) {
  const o = { jinshou, budget: SEASONED.budget }, them = 3 - me;
  const mine = fiveAt(board, me).filter(allowed);
  if (mine.length) return mine[0];
  const block = fiveAt(board, them).filter(allowed);
  if (block.length) return block[0];
  const f = winningMove(board, me, SEASONED.vcf, { ...o, mode: 'vcf' });
  if (f >= 0 && allowed(f)) return f;
  const t = winningMove(board, me, SEASONED.vct, { ...o, mode: 'vct' });
  if (t >= 0 && allowed(t)) return t;
  const sc = candidates(board).filter(allowed).map((i) => ({ i, s: 1.5 * patternScore(board, i, me) + patternScore(board, i, them) + rand() * 20 })).sort((a, b) => b.s - a.s);
  if (winningMove(board, them, 5, { ...o, mode: 'vcf' }) >= 0) {
    const hold = sc.slice(0, 8).find(({ i }) => { const b = board.slice(); b[i] = me; return winningMove(b, them, 5, { ...o, mode: 'vcf' }) < 0; });
    if (hold) return hold.i;
  }
  return sc[0].i;
}

/* The two hands on a dealt board (the series' measure: tools/wuziqi-sweep.mjs, tests/wuziqi-ladder.test.mjs), as a person
   plays it — the rules he is held to and the pressure on him:
   - under 禁手 as black, never a forbidden point (he sees the board refuse it);
   - a 习题 (state.puzzle): only the threats the board takes, read as deep as the hand reads its own games (READS);
   - the seasoned hand reads fours and threes ahead (seasonedPick);
   - a clock (state.clock) is not felt: a bot is never short of time. Its pressure on a person is declared (tools/series-grade.mjs
     `rival`), not measured. */
export const HANDS = ['casual', 'practised', 'seasoned'];
export function handMove(state, hand, rand) {
  const me = state.side === 'white' ? 2 : 1, board = state.board;
  const allowed = state.rules?.includes('jinshou') && me === 1 ? (i) => !forbidden(board, i) : () => true;
  if (state.puzzle) return puzzleMove(state, hand, rand);
  if (hand === 'casual') return pick(board, rand, EYE, me, allowed);
  if (hand === 'seasoned') return seasonedPick(board, rand, me, allowed, Boolean(state.rules?.includes('jinshou')));
  return sharpPick(board, rand, me, allowed);
}
/* How many of his own stones ahead each hand reads a 习题 — as far as it reads in its own games: the casual hand sees a five,
   the practised reads fours (its VCF, five deep) and a three's next stone, the seasoned its SEASONED depths. Else the threat
   its eye likes best. */
const READS = { casual: { vcf: 1, vct: 1 }, practised: { vcf: 5, vct: 2 }, seasoned: { vcf: SEASONED.vcf, vct: SEASONED.vct } };
function puzzleMove(state, hand, rand) {
  const mine = state.board.filter((v) => v === 1).length - (state.given ?? 0), left = state.puzzle.n - mine;
  const o = { mode: state.puzzle.kind };
  const win = winningMove(state.board, 1, Math.min(left, READS[hand][state.puzzle.kind]), o);
  if (win >= 0) return win;
  const threats = threatsOf(state.board, 1, o);
  const eye = (i) => patternScore(state.board, i, 1) + rand() * (hand === 'casual' ? 4000 : 400);
  return threats.sort((a, b) => eye(b) - eye(a))[0];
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
  return { g: 'play', i: String(handMove(s, 'casual', seeded(`${s.seed}|${s.moves}`))) };
}
