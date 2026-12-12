// 五子棋 — 斗法 with a rival cultivator. Pure ES module: newGame / html / act.
// Board 15×15; black (1) moves first. He plays black and the rival white answers inside act() — or, where the deal says
// `side: 'white'`, the rival opens as black and he answers. The deal may also cap his stones (`limit`), set stones in pits
// no one owns (`pits`, PIT on the board: a wall to every line) and name his only first point (`eye`: 困阵's).
// Phase 2 (2026-12-12) adds, each where a deal names it: `rules` — 'jinshou' (禁手 for black, games/wuziqi-renju.js) and
// 'steal' (偷子: the rival plays two stones once); `clock` (seconds a move: he loses when it runs out); `puzzles` (五子棋习题:
// a proved position, his every stone a threat, five within its n — games/wuziqi-puzzles.js, tools/wuziqi-puzzles.mjs); ai 5
// (国手, games/wuziqi-ai5.js). A deal naming none of them plays as before (困阵, the story's boards).
// Deterministic: every AI tie-break comes from a PRNG seeded by (seed, move count).
import { ai5Pick } from './wuziqi-ai5.js';
import { forbidden, FOUL } from './wuziqi-renju.js';
import { fivePointsThrough } from './wuziqi-shape.js';
import { refutation, threatsOf } from './wuziqi-solve.js';
import { PUZZLES } from './wuziqi-puzzles.js';

export const meta = {
  id: 'wuziqi',
  sounds: ['place', 'reply', 'bad'], // what it names (games/kit/audio/sounds.json; tests/game-sound.test.mjs)
  // Only a board with a clock runs in time (games/shell.js timedOf): it alone gets the pause and the count-in.
  timed: (of) => Number(of?.clock) > 0,
  name: { zh: '五子棋', en: 'Five in a row' },
  how: {
    zh: '横竖斜连成五子即胜；对手先连成五子则败。',
    en: 'Five in a row in any line wins; the rival\'s five first loses.',
  },
};

export const N = 15;
const EMPTY = 0, BLACK = 1, WHITE = 2, PIT = 3;
const other = (who) => (who === BLACK ? WHITE : BLACK);
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

function hash(str) {
  let h = 2166136261 >>> 0;
  for (let k = 0; k < str.length; k++) h = Math.imul(h ^ str.charCodeAt(k), 16777619) >>> 0;
  return h;
}
function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const inside = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

// Line through i in direction d if colour `who` stood on i: stones in a row + open ends.
function line(board, i, d, who) {
  const r0 = Math.floor(i / N), c0 = i % N;
  let count = 1, open = 0;
  for (const s of [1, -1]) {
    let r = r0 + d[0] * s, c = c0 + d[1] * s;
    while (inside(r, c) && board[r * N + c] === who) { count++; r += d[0] * s; c += d[1] * s; }
    if (inside(r, c) && board[r * N + c] === EMPTY) open++;
  }
  return { count, open };
}

export function isFive(board, i, who) {
  return DIRS.some((d) => line(board, i, d, who).count >= 5);
}

// Pattern score for `who` playing i: five, open four, four, open three, three, twos.
export function patternScore(board, i, who) {
  let total = 0, fours = 0, open3 = 0;
  for (const d of DIRS) {
    const { count, open } = line(board, i, d, who);
    if (count >= 5) return 1e6;
    if (open === 0) continue;
    if (count === 4) { total += open === 2 ? 1e5 : 1e4; fours++; }
    else if (count === 3) { total += open === 2 ? 5000 : 400; if (open === 2) open3++; }
    else if (count === 2) total += open === 2 ? 200 : 30;
    else total += open === 2 ? 10 : 2;
  }
  if (fours >= 2 || (fours && open3)) total += 5e4; // double threat
  else if (open3 >= 2) total += 2e4;
  return total;
}

const isStone = (v) => v === BLACK || v === WHITE;
/* The points worth a look: empty, within two of a stone (a pit is no stone: it draws no one near). Before any stone, the
   empty point nearest the centre. */
export function candidates(board) {
  const out = [];
  let any = false;
  for (let i = 0; i < N * N; i++) {
    if (board[i] !== EMPTY) { any = any || isStone(board[i]); continue; }
    const r = Math.floor(i / N), c = i % N;
    let near = false;
    for (let dr = -2; dr <= 2 && !near; dr++)
      for (let dc = -2; dc <= 2 && !near; dc++)
        if (inside(r + dr, c + dc) && isStone(board[(r + dr) * N + c + dc])) near = true;
    if (near) out.push(i);
  }
  if (!any) return [nearestCentre(board)];
  if (out.length) return out;
  return board.map((v, i) => (v === EMPTY ? i : -1)).filter((i) => i >= 0);
}
const MID = (N - 1) / 2;
function nearestCentre(board) {
  let best = -1, d = Infinity;
  for (let i = 0; i < N * N; i++) {
    if (board[i] !== EMPTY) continue;
    const e = Math.abs(Math.floor(i / N) - MID) + Math.abs((i % N) - MID);
    if (e < d) { d = e; best = i; }
  }
  return best;
}

/* The rival's strength, 1–4 (Hanli 10-19: the first game fair, later ones a real test):
   1 新手 — wins, blocks a five, else lengthens its own longest line (a beginner's board);
   2 公道 — reads the board as 3 does, but half the time it does not see an open three of yours
            coming, and a quarter of its moves are its second or third thought;
   3 稳当 — reads every pattern of both colours and takes the best (no slips);
   4 老辣 — 3, then looks one reply ahead over its eight best moves.
   A tie always breaks by the seeded PRNG, so a game replays move for move. */
// `me` is the rival's colour (white, or black where he plays white); `them` his.
function easyScore(board, i, rand, me) {
  if (isFive(board, i, me)) return 1e6;
  if (isFive(board, i, other(me))) return 1e5;
  let best = 0;
  for (const d of DIRS) best = Math.max(best, line(board, i, d, me).count);
  return best * 10 + rand() * 25;
}

const mediumScore = (board, i, me) => patternScore(board, i, me) * 1.1 + patternScore(board, i, other(me));

// 公道: plays its own lines at FAIR.attack of their worth and makes a four of its own only FAIR.press
// of the times it could; does not see a black open three coming FAIR.blind of the time; FAIR.slop of its
// quiet moves are a second or third thought. Never blind to a five of either colour, nor to your four.
export const FAIR = { attack: 0.4, blind: 0.7, slop: 0.4, press: 0.3 };
function fairPick(board, rand, me, allowed = ANY) {
  const scored = candidates(board).filter(allowed).map((i) => {
    const own = patternScore(board, i, me), theirs = patternScore(board, i, other(me));
    const seen = theirs >= 5000 && theirs < 1e4 && rand() < FAIR.blind ? theirs * 0.05 : theirs;
    const mine = own >= 1e6 ? own : own >= 1e4 && rand() < FAIR.press ? own : own * FAIR.attack;
    return { i, s: mine + seen + rand() };
  }).sort((a, b) => b.s - a.s);
  if (scored[0].s >= 1e5 || rand() >= FAIR.slop) return scored[0].i;
  return scored[Math.min(scored.length - 1, 1 + Math.floor(rand() * 2))].i;
}

function strongPick(board, rand, me, allowed = ANY) {
  const them = other(me);
  const scored = candidates(board).filter(allowed).map((i) => ({ i, s: mediumScore(board, i, me) + rand() }));
  scored.sort((a, b) => b.s - a.s);
  const top = scored.slice(0, 8);
  if (patternScore(board, top[0].i, me) >= 1e6) return top[0].i;
  let best = top[0].i, bestVal = -Infinity;
  for (const { i, s } of top) {
    const b = board.slice(); b[i] = me;
    let reply = 0, threat = 0;
    for (const j of candidates(b)) {
      reply = Math.max(reply, patternScore(b, j, them));
      threat = Math.max(threat, patternScore(b, j, me));
    }
    // A four of its own forces him to answer unless he can make five first.
    if (threat >= 1e6 && reply < 1e6) reply = Math.min(reply, 1e3);
    const val = s - reply * 0.5;
    if (val > bestVal) { bestVal = val; best = i; }
  }
  return best;
}

/* The points the 国手 looks at, best first (the steady hand's reading of both colours). */
const orderOf = (board, me) => candidates(board).map((i) => ({ i, s: mediumScore(board, i, me) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.i);
const ANY = () => true;
const PICK = {
  1: (board, rand, me, allowed) => bestOf(board, (i) => easyScore(board, i, rand, me), allowed),
  2: fairPick,
  3: (board, rand, me, allowed) => bestOf(board, (i) => mediumScore(board, i, me) + rand(), allowed),
  4: strongPick,
  5: (board, rand, me, allowed, o) => ai5Pick(board, rand, me, o, strongPick, orderOf),
};
function bestOf(board, score, allowed = ANY) {
  let best = -1, bestScore = -Infinity;
  for (const i of candidates(board)) {
    if (!allowed(i)) continue;
    const s = score(i);
    if (s > bestScore) { bestScore = s; best = i; }
  }
  return best;
}
/* `o.jinshou`: under 禁手 a black rival never plays a forbidden point. */
export const aiMove = (board, level, rand, me = WHITE, o = {}) => {
  const allowed = o.jinshou && me === BLACK ? (i) => !forbidden(board, i) : ANY;
  return (PICK[level] ?? PICK[2])(board, rand, me, allowed, o);
};

/* The deal (opts) — a story board's own (tasks/world.json `deal`: 困阵's), else a level of the 五子棋 series the rules
   dealt by his realm (games.json `series.wuziqi`, its `knob` fields laid on the deal by rules/series.mjs knobDeal):
   - `ai` the rival's strength 1–5 (without it, `level` + 1);
   - `foe` and `face`: the level's person — a name and a portrait (`art/people/….webp`, people.json's) — unless the board
     names its own `rival` (the 阵: 困阵, the 秘境's room), which stands in for both;
   - `side: 'white'` — he plays white and moves second: the rival opens as black;
   - `limit` — his stones: the five must come by the limit-th, else the game is a draw (再来一局);
   - `pits` — [[row, col], …] stones set in the board that no one owns (闵丹师's 炉眼): a wall to every line;
   - `eye` — [row, col], the only point his first stone may take; pressed, the pits lift out (困阵, 五:133–137: eight
     stones round an empty centre — 「你往正中按一下，它现在就开」 — then the game);
   - `rules` — the series' elements a board plays by (games.json `series.wuziqi.elements`): 'jinshou' (禁手 binds black,
     whoever plays it: his forbidden tap is refused and named; a black rival never plays one), 'steal' (偷子: once a game, after
     its stealAt-th stone, the rival lays a second at once — never a five or a four); 'clock' and the 习题's 'vcf' / 'vct'
     name the next two fields' rules (the series' elements: one list, tests/wuziqi-ladder.test.mjs);
   - `clock` — seconds a move: his time runs while it is his turn (`tick`), and runs out a loss (再来一局);
   - `puzzles` — the 习题 ids a level deals (the seed picks one; `puzzle`: the one id, for 再来一局): the position laid, he
     plays black, his every stone a threat of its kind (games/wuziqi-solve.js threatsOf: a four, or — VCT — a four or a
     three) or the block of a four of the rival's, five within its `n`; the rival answers by the solver (its refutation) and
     the 国手 where none is left. Stars: ★★★ on the win.
   `opts.solved` is the task's done_line, said on the win. */
export function newGame(seed, level = 1, opts = {}) {
  const s = String(seed ?? '');
  const puzzle = puzzleOf(s, opts);
  const ai = clampAi(puzzle ? opts?.ai ?? 5 : opts?.ai ?? (Number(level) || 1) + 1);
  const me = !puzzle && opts?.side === 'white' ? WHITE : BLACK;
  const board = new Array(N * N).fill(EMPTY);
  const pits = cellsOf(opts?.pits);
  for (const i of pits) board[i] = PIT;
  if (puzzle) for (const [who, list] of [[BLACK, puzzle.black], [WHITE, puzzle.white]]) for (const i of cellsOf(list)) board[i] = who;
  const eye = cellsOf(opts?.eye ? [opts.eye] : [])[0];
  const rules = RULES.filter((k) => (opts?.rules ?? []).includes(k));
  const clock = Number(opts?.clock) > 0 ? Math.round(Number(opts.clock)) : 0;
  const keep = {
    ...(opts?.solved ? { solved: opts.solved } : {}), ...whoOf(opts),
    ...(me === WHITE ? { side: 'white' } : {}), ...(Number(opts?.limit) > 0 && !puzzle ? { limit: Math.round(Number(opts.limit)) } : {}),
    ...(pits.length ? { pits: opts.pits } : {}), ...(eye != null && board[eye] === EMPTY ? { eye: opts.eye } : {}),
    ...(rules.length ? { rules } : {}), ...(rules.includes('steal') ? { stealAt: STEAL.from + Math.floor(mulberry32(hash(`${s}|steal`))() * STEAL.span) } : {}),
    ...(clock ? { clock, left: clock * 1000, live: true } : {}),
    ...(puzzle ? { puzzle: { id: puzzle.id, kind: puzzle.kind, n: puzzle.n }, limit: puzzle.n, given: puzzle.black.length } : {}),
  };
  const state = { game: 'wuziqi', seed: s, base: s, again: 0, ai, ...keep, board, turn: 'black', outcome: 'open', last: null, moves: 0, won: false };
  if (me === BLACK) return state;
  // He plays white: the rival opens (as black), and it is his turn.
  const j = aiMove(board, ai, mulberry32(hash(`${s}|0`)), BLACK, jinOf(state));
  board[j] = BLACK;
  return { ...state, moves: 1, last: { i: j, by: 'black' }, turn: 'white' };
}
/* The rules a board knows (a deal's others are dropped). */
export const RULES = ['jinshou', 'steal'];
/* 偷子: after the rival's 3rd, 4th or 5th stone (by the seed). */
export const STEAL = { from: 3, span: 3 };
const jinOf = (state) => ({ jinshou: Boolean(state.rules?.includes('jinshou')) });
/* The 习题 a deal names: `puzzle` (an id: 再来一局's), else one of `puzzles` by the seed; null — no 习题. */
function puzzleOf(seed, opts) {
  const ids = opts?.puzzle ? [opts.puzzle] : Array.isArray(opts?.puzzles) ? opts.puzzles : [];
  const known = ids.map((id) => PUZZLES.find((p) => p.id === id)).filter(Boolean);
  return known.length ? known[hash(`${seed}|puzzle`) % known.length] : null;
}
/* Who he plays: the board's own rival, else the level's person and face. */
const whoOf = (opts) => (opts?.rival ? { rival: opts.rival } : opts?.foe ? { rival: opts.foe, ...(FACE.test(opts.face ?? '') ? { face: opts.face } : {}) } : {});
const FACE = /^art\/people\/[a-z0-9.-]+\.webp$/;
const clampAi = (n) => Math.min(5, Math.max(1, Math.round(Number(n)) || 2));
const cellsOf = (list) => (Array.isArray(list) ? list : [])
  .filter((p) => Array.isArray(p) && inside(Number(p[0]), Number(p[1])))
  .map(([r, c]) => Number(r) * N + Number(c));
const myColour = (state) => (state.side === 'white' ? WHITE : BLACK);
const colourName = (who) => (who === BLACK ? 'black' : 'white');
/* His stones on the board so far (his moves: the rival's opening is not his, nor a 习题's laid stones). */
const mineCount = (state) => state.board.filter((v) => v === myColour(state)).length - (state.given ?? 0);
/* The eye still to press (its cell), else -1. */
const eyeOf = (state) => (state.eye && state.outcome === 'open' && mineCount(state) === 0 ? state.eye[0] * N + state.eye[1] : -1);

/* The five (or more) in a row through i, as cell indices — the win line drawn on the board. */
export function fiveAt(board, i, who) {
  for (const d of DIRS) {
    const cells = [i];
    const r0 = Math.floor(i / N), c0 = i % N;
    for (const s of [1, -1]) {
      let r = r0 + d[0] * s, c = c0 + d[1] * s;
      while (inside(r, c) && board[r * N + c] === who) { cells.push(r * N + c); r += d[0] * s; c += d[1] * s; }
    }
    if (cells.length >= 5) return cells.sort((a, b) => a - b);
  }
  return null;
}

/* Stars on a win, by the stones it took him (Hanli 10-19: few moves · a win · a long one):
   ★★★ within QUICK, ★★ within STEADY, else ★. The story task reads them as its grade (stars: 3).
   Under a stone limit the marks close in with it (five stones is the least a win takes): ★★★ within two fifths of the
   way from five to the limit, ★★ within seven tenths — a win at the limit itself is ★ (周衡's nine: 6 · 7 · 9). */
export const QUICK = 12, STEADY = 20;
export function starsFor(myStones, limit = 0) {
  const quick = limit ? Math.min(QUICK, 5 + Math.floor((limit - 5) * 0.4)) : QUICK;
  const steady = limit ? Math.min(STEADY, 5 + Math.floor((limit - 5) * 0.7)) : STEADY;
  return myStones <= quick ? 3 : myStones <= steady ? 2 : 1;
}

// Refused: the same state back — the host sees the picture unchanged and rings its seal-red refusal (live-games.js tapNope).
const refused = (state) => ({ state, won: false });
/* What a fresh game after this one is dealt: the same rival and the same rules (a 习题: the same one). */
const dealOfState = (state) => ({
  ai: aiOf(state), solved: state.solved, ...(state.face ? { foe: state.rival, face: state.face } : { rival: state.rival }),
  side: state.side, limit: state.limit, pits: state.pits, eye: state.eye, rules: state.rules, clock: state.clock,
  ...(state.puzzle ? { puzzle: state.puzzle.id } : {}),
});
/* Why his tap on the empty i is refused, else null: a 禁手 (he plays black under 禁手), or — a 习题 — a stone that is no
   threat of its kind. */
function refusalOf(state, i) {
  if (myColour(state) === BLACK && state.rules?.includes('jinshou')) { const f = forbidden(state.board, i); if (f) return f; }
  if (state.puzzle && !threatsOf(state.board, BLACK, { mode: state.puzzle.kind }).includes(i)) return state.puzzle.kind;
  return null;
}

export function act(state, data) {
  const g = data && data.g;
  if (g === 'again') {
    if (state.outcome !== 'lost' && state.outcome !== 'draw') return refused(state);
    const again = (state.again || 0) + 1;
    const fresh = newGame(`${state.base ?? state.seed}|again${again}`, 1, dealOfState(state));
    return { state: { ...fresh, base: state.base ?? state.seed, again }, won: false };
  }
  // A tap on a stone, or on the board once the game is over, is answered (the host rings it), never dead.
  if (g !== 'play' || state.outcome !== 'open' || state.wait) return refused(state);
  const i = Number(data.i);
  if (!Number.isInteger(i) || i < 0 || i >= N * N || state.board[i] !== EMPTY) return refused(state);
  // 困阵's eye: his first stone goes there and nowhere else — and the pits lift out, the binding open.
  const eye = eyeOf(state);
  if (eye >= 0 && i !== eye) return refused(state);
  // A 禁手, or a 习题's stone that is no threat: refused, and said why (the point marked).
  const why = refusalOf(state, i);
  if (why) return state.foul?.at === i ? refused(state) : { state: { ...state, foul: { at: i, why } }, won: false };

  const me = myColour(state);
  const board = state.board.slice();
  if (eye >= 0) board.forEach((v, k) => { if (v === PIT) board[k] = EMPTY; });
  board[i] = me;
  const moves = state.moves + 1;
  const mine = mineCount({ ...state, board });
  const { foul: _, ...was } = state;
  const his = { ...was, board, moves, last: { i, by: colourName(me) }, mine: i, at: Date.now() };
  if (isFive(board, i, me)) {
    const stars = state.puzzle ? 3 : starsFor(mine, state.limit);
    return { state: { ...his, outcome: 'won', turn: 'none', won: true, stars, line: fiveAt(board, i, me), ...stopped(state) }, won: true };
  }
  if (!board.includes(EMPTY)) return { state: { ...his, outcome: 'draw', turn: 'none', ...stopped(state) }, won: false };
  // The rival's turn. A slow one (the 国手, a 习题's solver) is thought off the page (games/mount.js: `think` in the story's
  // Worker, laid by `answer`); the rest answer here, at once — the same two steps.
  const asked = { ...his, wait: true, turn: colourName(other(me)) };
  if (slow(state)) return { state: asked, won: false };
  return { state: answer(asked, think(asked)), won: false };
}
/* The rival that reads ahead thinks off the page. */
const slow = (state) => aiOf(state) >= 5 || Boolean(state.puzzle);
/* The rival's turn, the slow half: its stone (and, 偷子's moment come, the stone it slips in after: −1 none), for a waiting
   state. Seeded by the game and the move: the same answer on every device. */
export function think(state) {
  const me = myColour(state), rival = other(me), jin = jinOf(state), board = state.board.slice();
  const rand = mulberry32(hash(`${state.seed}|${state.moves}`));
  const j = rivalMove(state, board, rand, rival, mineCount(state), jin);
  if (j < 0) return [-1, -1]; // no point left (never: a full board ends at his stone) — answer() calls it drawn
  board[j] = rival;
  const steal = !isFive(board, j, rival) && state.stealAt && state.stole == null && board.filter((v) => v === rival).length >= state.stealAt
    ? stealOf(board, rival, jin) : -1;
  return [j, steal];
}
/* Lay the rival's answer into the waiting state it was thought for: its five, a stone limit spent, a 习题 with no threat
   left, else his turn — the clock full again. */
export function answer(state, m) {
  if (!state.wait) return state;
  const me = myColour(state), rival = other(me), [j, steal] = Array.isArray(m) ? m : [-1, -1];
  const { wait: _w, ...open } = state;
  if (!(state.board[j] === EMPTY)) return { ...open, outcome: 'draw', turn: 'none', ...stopped(state) }; // no answer: never left waiting
  const board = state.board.slice();
  board[j] = rival;
  let moves = state.moves + 1, outcome = 'open', stole = state.stole;
  if (isFive(board, j, rival)) outcome = 'lost';
  else if (steal >= 0 && board[steal] === EMPTY) { board[steal] = rival; stole = steal; moves++; }
  if (outcome === 'open' && (!board.includes(EMPTY) || (state.limit && mineCount({ ...state, board }) >= state.limit))) outcome = 'draw';
  if (outcome === 'open' && state.puzzle && !threatsOf(board, BLACK, { mode: state.puzzle.kind }).length) outcome = 'draw';
  const turn = outcome === 'open' ? colourName(me) : 'none';
  const line = outcome === 'lost' ? { line: fiveAt(board, j, rival) } : {};
  const clock = !state.clock ? {} : outcome === 'open' ? { left: state.clock * 1000 } : stopped(state);
  const theft = stole !== state.stole ? { stole, stoleMove: moves } : {};
  return { ...open, board, moves, last: { i: j, by: colourName(rival) }, outcome, turn, ...line, ...clock, ...theft };
}
/* A clocked game over: no longer in time. */
const stopped = (state) => (state.clock ? { live: false } : {});
/* The rival's answer: a 习题's by the solver (the reply that leaves him no win in the stones he has left), else its
   strength's. */
function rivalMove(state, board, rand, rival, mine, jin) {
  if (state.puzzle) {
    const r = refutation(board, BLACK, state.puzzle.n - mine, { mode: state.puzzle.kind });
    if (r >= 0) return r;
  }
  return aiMove(board, aiOf(state), rand, rival, jin);
}
/* 偷子's second stone: the rival's best point that makes neither a five nor a four (−1: none — it lets the chance go). */
function stealOf(board, rival, jin) {
  for (const k of orderOf(board, rival)) {
    if (jin.jinshou && rival === BLACK && forbidden(board, k)) continue;
    board[k] = rival;
    const quiet = !isFive(board, k, rival) && !fivePointsThrough(board, k, rival).length;
    board[k] = EMPTY;
    if (quiet) return k;
  }
  return -1;
}
// A board dealt before 10-19 carried `level` (1–3), never `ai`.
const aiOf = (state) => state.ai ?? clampAi((state.level ?? 1) + 1);

/* The clock (a deal's `clock`): his time runs while the game is open; out, the game is lost. The host stops it while the
   shell is paused or the page hidden (games/mount.js). */
export function tick(state, dt) {
  if (!state.clock || state.outcome !== 'open' || state.wait) return state; // his time runs only on his turn
  const left = Math.max(0, (state.left ?? state.clock * 1000) - dt);
  if (left > 0) return { ...state, left };
  return { ...state, left: 0, outcome: 'lost', turn: 'none', timeout: true, live: false };
}

const T = {
  zh: {
    won: '你胜了', lost: (r) => `${r}连成了五子`, draw: '和棋', spent: (n) => `${n} 手下完，没连成五子`, again: '再来一局', rival: '对手',
    open: { black: '你执黑落子', white: '你执白落子' }, eye: '你先按正中的阵眼', cell: (r, c) => `第${r + 1}行第${c + 1}列`,
    moves: (n) => `第 ${n} 手`, left: (n) => `还剩 ${n} 手`,
    wait: (r) => `${r}思索中……`, timeout: (r) => `时辰到了，${r}不等了`, stole: (r) => `${r}偷偷多下了一子`, secs: (n) => `${n} 秒`,
    kind: { vcf: '连续冲四', vct: '冲四活三' }, goal: (k, n) => `习题 · ${k} · ${n} 手内连五`,
    threat: { vcf: '这一手要冲四', vct: '这一手要冲四或活三' }, stuck: '没有能逼他的棋了',
  },
  en: {
    won: 'You win', lost: (r) => `${r} made five`, draw: 'Draw', spent: (n) => `${n} stones down, no five`, again: 'Play again', rival: 'Your rival',
    open: { black: 'You play black', white: 'You play white' }, eye: 'You press the eye at the centre first', cell: (r, c) => `row ${r + 1}, column ${c + 1}`,
    moves: (n) => `move ${n}`, left: (n) => `${n} left`,
    wait: (r) => `${r} is thinking…`, timeout: (r) => `Time is up: ${r} would not wait`, stole: (r) => `${r} slipped in a second stone`, secs: (n) => `${n}s`,
    kind: { vcf: 'fours in a row', vct: 'fours and threes' }, goal: (k, n) => `Puzzle · ${k} · five within ${n}`,
    threat: { vcf: 'This stone must make a four', vct: 'This stone must make a four or a three' }, stuck: 'Nothing left to force him with',
  },
};
const esc = (v) => String(v).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const pickLang = (v, lang) => (v && typeof v === 'object' ? v[lang] ?? v.zh : v);

function statusOf(state, t, lang, lg) {
  const rival = esc(pickLang(state.rival, lang) ?? t.rival);
  if (state.outcome === 'won') return state.solved ? esc(pickLang(state.solved, lang)) : t.won;
  if (state.outcome === 'lost') return state.timeout ? t.timeout(rival) : t.lost(rival);
  if (state.outcome === 'draw') return state.limit && mineCount(state) >= state.limit ? t.spent(state.limit) : state.puzzle ? t.stuck : t.draw;
  if (state.wait) return t.wait(rival);
  if (state.foul) return FOUL[lg][state.foul.why] ?? t.threat[state.foul.why];
  if (state.stole != null && state.stoleMove === state.moves) return t.stole(rival);
  const mine = mineCount(state), open = state.puzzle ? t.kind[state.puzzle.kind] : t.open[colourName(myColour(state))];
  if (eyeOf(state) >= 0) return t.eye;
  const count = state.limit ? t.left(state.limit - mine) : t.moves(mine + 1);
  return mine ? `${open} · ${count}` : state.limit ? `${open} · ${count}` : open;
}

/* Who he plays, in the foot: the person's face (art/people/) and name — the 阵, its name alone. */
const WORLD = new URL('../../worlds/jiuding/', import.meta.url).href;
function rivalOf(state, lang) {
  const name = pickLang(state.rival, lang);
  if (!name) return '';
  const face = FACE.test(state.face ?? '') ? `<img class="g-wuziqi-face" src="${WORLD}${state.face}" alt="">` : '';
  return `<span class="g-wuziqi-rival">${face}<span class="g-wuziqi-name">${esc(name)}</span></span>`;
}

/* The stage repaints by replacing its nodes: the drop-in and the glow play only for a move just made
   (FRESH ms), never again on a later repaint of the same board. */
const FRESH = 1500;
export function html(state, lang = 'zh') {
  const t = T[lang] || T.zh;
  const win = new Set(state.line ?? []);
  const fresh = state.at && Date.now() - state.at < FRESH ? ' is-fresh' : '';
  const me = myColour(state);
  const eye = eyeOf(state);
  const cells = state.board.map((v, i) => {
    const r = Math.floor(i / N), c = i % N;
    const last = state.last && state.last.i === i ? ' is-last' : '';
    const mine = state.mine === i ? ' is-mine' : '';
    const inLine = win.has(i) ? ' is-win' : '';
    const kind = v === BLACK ? 'is-b' : v === WHITE ? 'is-w' : 'is-pit';
    const rivalStone = v !== EMPTY && v !== PIT && v !== me ? ' is-rival' : '';
    const stolen = state.stole === i ? ' is-stolen' : '';
    const stone = v === EMPTY ? '' : `<span class="g-wuziqi-stone ${kind}${rivalStone}${last}${mine}${inLine}${stolen}"></span>`;
    const foul = state.foul?.at === i && state.outcome === 'open' ? ' is-foul' : '';
    // Every point is a button (a stone, or the board after the end, rings a refusal — no dead tap).
    return `<button type="button" class="g-wuziqi-cell${v === EMPTY ? '' : ' is-taken'}${i === eye ? ' is-eye' : ''}${foul}" data-g="play" data-i="${i}" aria-label="${t.cell(r, c)}">${stone}</button>`;
  }).join('');
  const again = state.outcome === 'lost' || state.outcome === 'draw'
    ? `<button type="button" class="g-wuziqi-again" data-g="again">${t.again}</button>` : '';
  const stars = state.outcome === 'won' && state.stars ? `<span class="g-wuziqi-stars" aria-label="${state.stars}/3">${'★'.repeat(state.stars)}${'☆'.repeat(3 - state.stars)}</span>` : '';
  const lg = T[lang] ? lang : 'zh';
  const goal = state.puzzle ? `<div class="g-wuziqi-goal">${t.goal(t.kind[state.puzzle.kind], state.puzzle.n)}</div>` : '';
  const secs = Math.ceil((state.left ?? 0) / 1000);
  const clock = state.clock && state.outcome === 'open' ? `<span class="g-wuziqi-clock${secs <= 5 ? ' is-short' : ''}">${t.secs(secs)}</span>` : '';
  const jin = state.rules?.includes('jinshou') ? ' is-jinshou' : '';
  return `<div class="g-wuziqi is-${state.outcome}${me === WHITE ? ' is-me-w' : ''}${jin}${fresh}">`
    + goal
    + `<div class="g-wuziqi-board" style="--n:${N}">${cells}</div>`
    + `<div class="g-wuziqi-foot">${rivalOf(state, lang)}<span class="g-wuziqi-status">${statusOf(state, t, lang, lg)}</span>${clock}${stars}${again}</div>`
    + `</div>`;
}

/** What a step sounded (games/kit/heard.js): his stone down (place), the rival's answer (reply), five of the rival's or a
    full board (bad); a fresh game after a loss is a pick-up (place). */
export function sounds(b, a) {
  if (!b || !a) return [];
  if ((a.moves ?? 0) <= (b.moves ?? 0)) {
    if ((a.again ?? 0) > (b.again ?? 0)) return ['place'];
    return (a.foul && a.foul !== b.foul) || (a.timeout && !b.timeout) ? ['bad'] : []; // a refused 禁手 / non-threat, the clock out
  }
  const out = b.wait ? [] : ['place']; // a slow rival's answer is its own step: only the reply sounds
  if (a.last && a.last.by !== colourName(myColour(a)) && !a.wait) out.push('reply');
  if (a.outcome === 'lost' || a.outcome === 'draw') out.push('bad');
  return out;
}
