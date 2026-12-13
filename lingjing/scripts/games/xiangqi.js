// 象棋残局 — 斗法 with a rival cultivator. Pure ES module: newGame / html / act,
// plus think / answer for the rival's turn. Red (the player) must checkmate black
// within N red moves — or, on a hold (守和: 七星聚会, xiangqi-puzzles.js HOLDS), last a long game
// to its draw without being mated; after a red move act() leaves the state waiting (`wait`), and
// black's best defence comes from think() — an exhaustive search (≈1 s at three moves, more
// beyond) that the page runs in a Worker (../think.js) — laid in by answer().
// Board: 9 files (x 0..8) × 10 ranks (y 0..9); black sits at the top (y 0), red at the
// bottom (y 9); river between y 4 and 5.
// A board is a 90-char string, index y*9+x, '.' empty; red pieces upper-case, black lower.
// The endgames are xiangqi-puzzles.js, by depth (mate in N), each tagged with its mate pattern; games.json series.xiangqi deals
// them by level. A deep one's black replies to every first move are laid out
// beforehand in xiangqi-deep.js (tools/canju-pool.mjs), so the player never waits on the search there.

import { HOLDS, PUZZLES } from './xiangqi-puzzles.js';
import { DEEP } from './xiangqi-deep.js';
import { HOLD } from './xiangqi-hold.js';

export const meta = {
  id: 'xiangqi',
  sounds: ['pick', 'move', 'capture', 'reply', 'bad'], // what it names (games/kit/audio/sounds.json; tests/game-sound.test.mjs)
  name: { zh: '象棋残局', en: 'Xiangqi endgame' },
  how: {
    zh: '执红先行，点棋子再点落点：限定步数内将死黑将，守和局则撑满步数不被将死。',
    en: 'You play red: tap a piece, then a point. Mate black within the limit; on a hold, last the moves unmated.',
  },
};

const W = 9, H = 10;
// Puzzles (xiangqi-puzzles.js): pieces as <piece><file a-i><rank 0-9>, rank 0 = black's back rank.
export { PUZZLES };

// ==== rules and search begin: xiangqi-deep.js holds proofs of exactly this text (tools/canju-pool.mjs reads its digest) ====
const inside = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
const isRed = (p) => p >= 'A' && p <= 'Z';
const colorOf = (p) => (p === '.' ? null : isRed(p) ? 'r' : 'b');
const at = (b, x, y) => b[y * W + x];
const inPalace = (c, x, y) => x >= 3 && x <= 5 && (c === 'r' ? y >= 7 : y <= 2);
const ownSide = (c, y) => (c === 'r' ? y >= 5 : y <= 4);
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const HORSE = [[1, 2, 0, 1], [-1, 2, 0, 1], [1, -2, 0, -1], [-1, -2, 0, -1],
  [2, 1, 1, 0], [2, -1, 1, 0], [-2, 1, -1, 0], [-2, -1, -1, 0]]; // dx, dy, leg dx, leg dy

export function parsePos(pos) {
  const b = Array(W * H).fill('.');
  for (const tok of pos.trim().split(/\s+/)) b[(+tok[2]) * W + (tok.charCodeAt(1) - 97)] = tok[0];
  return b.join('');
}

// Pseudo-legal destinations for the piece on (x, y), as board indices.
export function pseudoMoves(b, x, y) {
  const p = at(b, x, y), c = colorOf(p), k = p.toUpperCase(), out = [];
  const add = (tx, ty) => { if (inside(tx, ty) && colorOf(at(b, tx, ty)) !== c) out.push(ty * W + tx); };
  if (k === 'K') for (const [dx, dy] of ORTH) { if (inPalace(c, x + dx, y + dy)) add(x + dx, y + dy); }
  if (k === 'A') for (const [dx, dy] of DIAG) { if (inPalace(c, x + dx, y + dy)) add(x + dx, y + dy); }
  if (k === 'B') for (const [dx, dy] of DIAG) {
    const tx = x + 2 * dx, ty = y + 2 * dy;
    if (inside(tx, ty) && ownSide(c, ty) && at(b, x + dx, y + dy) === '.') add(tx, ty);
  }
  if (k === 'N') for (const [dx, dy, lx, ly] of HORSE) {
    if (inside(x + dx, y + dy) && at(b, x + lx, y + ly) === '.') add(x + dx, y + dy);
  }
  if (k === 'R' || k === 'C') for (const [dx, dy] of ORTH) {
    let tx = x + dx, ty = y + dy, screen = false;
    for (; inside(tx, ty); tx += dx, ty += dy) {
      const q = at(b, tx, ty);
      if (!screen) {
        if (q === '.') { out.push(ty * W + tx); continue; }
        if (k === 'R') { add(tx, ty); break; }
        screen = true;
      } else if (q !== '.') { add(tx, ty); break; }
    }
  }
  if (k === 'P') {
    const f = c === 'r' ? -1 : 1;
    add(x, y + f);
    if (!ownSide(c, y)) { add(x - 1, y); add(x + 1, y); }
  }
  return out;
}

const findKing = (b, c) => b.indexOf(c === 'r' ? 'K' : 'k');
export const move = (b, from, to) => {
  const p = b[from];
  if (from === to) return b;
  const [lo, hi] = from < to ? [from, to] : [to, from];
  const a = from < to ? '.' : p, z = from < to ? p : '.';
  return b.slice(0, lo) + a + b.slice(lo + 1, hi) + z + b.slice(hi + 1);
};

// Does an enemy piece of side c's opponent attack the square ki (side c's general)? Looked for outward from the
// general along the lines and the horse and pawn jumps, which is the same set of squares as asking every enemy piece
// for its pseudoMoves (tests/game-xiangqi.test.mjs holds the two together).
function attacked(b, ki, c) {
  const kx = ki % W, ky = (ki / W) | 0, foe = c === 'r' ? 'b' : 'r';
  for (const [dx, dy] of ORTH) {
    let tx = kx + dx, ty = ky + dy, screen = false;
    for (; inside(tx, ty); tx += dx, ty += dy) {
      const q = at(b, tx, ty);
      if (q === '.') continue;
      const k = q.toUpperCase(), mine = colorOf(q) === foe;
      if (!screen) {
        if (mine && k === 'R') return true;
        screen = true;
      } else {
        if (mine && k === 'C') return true;
        break;
      }
    }
  }
  for (const [dx, dy, lx, ly] of HORSE) {
    const hx = kx - dx, hy = ky - dy;
    if (!inside(hx, hy)) continue;
    const q = at(b, hx, hy);
    if (q !== '.' && colorOf(q) === foe && q.toUpperCase() === 'N' && at(b, hx + lx, hy + ly) === '.') return true;
  }
  // A pawn of the other side steps toward this general (its forward is up the board for red) or, once across the river, aside.
  const f = foe === 'r' ? -1 : 1, pawn = foe === 'r' ? 'P' : 'p';
  if (inside(kx, ky - f) && at(b, kx, ky - f) === pawn) return true;
  if (!ownSide(foe, ky)) for (const sx of [kx - 1, kx + 1]) if (inside(sx, ky) && at(b, sx, ky) === pawn) return true;
  return false;
}

// Is side c's general attacked (including the two generals facing on an open file)?
export function inCheck(b, c) {
  const ki = findKing(b, c);
  if (ki < 0) return true;
  const kx = ki % W, oi = findKing(b, c === 'r' ? 'b' : 'r');
  if (oi >= 0 && oi % W === kx) {
    const [lo, hi] = [Math.min(ki, oi), Math.max(ki, oi)];
    let open = true;
    for (let i = lo + W; i < hi; i += W) if (b[i] !== '.') { open = false; break; }
    if (open) return true;
  }
  return attacked(b, ki, c);
}

// Legal moves for side c: [from, to] pairs in board order (deterministic).
export function legalMoves(b, c) {
  const out = [];
  for (let i = 0; i < b.length; i++) {
    if (colorOf(b[i]) !== c) continue;
    for (const to of pseudoMoves(b, i % W, (i / W) | 0)) {
      if (!inCheck(move(b, i, to), c)) out.push([i, to]);
    }
  }
  return out;
}
// Has side c any legal move? The same question as legalMoves(b, c).length > 0, stopping at the first.
function hasLegalMove(b, c) {
  for (let i = 0; i < b.length; i++) {
    if (colorOf(b[i]) !== c) continue;
    for (const to of pseudoMoves(b, i % W, (i / W) | 0)) if (!inCheck(move(b, i, to), c)) return true;
  }
  return false;
}

/* The search. Red to move mates within n moves: some red move after which every black reply leaves red mating within
   n again (no legal move for the mover is a loss for the mover). Exhaustive and exact; what was settled is kept by
   position — red to move: the most moves it failed in, the fewest it mated in; black to move: the same — so a
   deepening search and a table of replies never ask twice. Cleared when it grows large (a Worker's memory). */
const SETTLED_MAX = 400000;
let settledRed = new Map(), settledBlack = new Map();
function settledOf(map, b) {
  let e = map.get(b);
  if (!e) { if (map.size > SETTLED_MAX) map.clear(); e = { fail: 0, win: Infinity }; map.set(b, e); }
  return e;
}
const settle = (e, n, won) => { if (won) e.win = Math.min(e.win, n); else e.fail = Math.max(e.fail, n); return won; };

// Can red (to move) force a mate within n red moves? No legal move = loss for the mover.
export function redMates(b, n) {
  if (n <= 0) return false;
  const e = settledOf(settledRed, b);
  if (n >= e.win) return true;
  if (n <= e.fail) return false;
  // Moves that give check are tried first: a mate is nearly always found by one, and the answer is the same in any order.
  const tries = legalMoves(b, 'r').map(([f, t]) => { const a = move(b, f, t); return { a, check: inCheck(a, 'b') }; });
  tries.sort((x, y) => y.check - x.check);
  for (const { a } of tries) if (blackLoses(a, n - 1)) return settle(e, n, true);
  return settle(e, n, false);
}
function blackLoses(b, n) {
  if (n <= 0) return !hasLegalMove(b, 'b');
  const e = settledOf(settledBlack, b);
  if (n >= e.win) return true;
  if (n <= e.fail) return false;
  const replies = legalMoves(b, 'b');
  const lost = !replies.length || replies.every(([f, t]) => redMates(move(b, f, t), n));
  return settle(e, n, lost);
}
// Fewest red moves to force mate (red to move), or Infinity beyond `max`.
export function mateDistance(b, max) {
  for (let k = 1; k <= max; k++) if (redMates(b, k)) return k;
  return Infinity;
}
/* Black's best defence within `left` red moves: a reply after which red cannot force mate in time, if there is one — the
   search for it takes the moves that capture the most first, since a defence that wins material is the likeliest to hold and
   holding is what costs the search to prove; else (every reply loses) the one that delays mate longest, the first of them
   in board order. */
const WORTH = { R: 9, C: 5, N: 4, A: 2, B: 2, P: 1, K: 0 };
export function blackReply(b, left) {
  const replies = legalMoves(b, 'b');
  const taken = ([, t]) => (b[t] === '.' ? 0 : WORTH[b[t].toUpperCase()]);
  const holds = [...replies].sort((x, y) => taken(y) - taken(x)).find(([f, t]) => !redMates(move(b, f, t), left));
  if (holds) return holds;
  let best = null, bestD = -1;
  for (const m of replies) {
    const d = mateDistance(move(b, m[0], m[1]), left);
    if (d > bestD) { best = m; bestD = d; }
  }
  return best;
}
// ==== rules and search end ====

/* ── The hold (守和) ── Black's side of the board asked as red's: the board turned over (ranks flipped, colours swapped) is the same
   game with the sides changed, so red's search answers for black — the rules-and-search text above stays as xiangqi-deep.js
   proved it. */
export const mirror = (b) => {
  const a = Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const p = b[i], y = (i / W) | 0;
    a[(H - 1 - y) * W + (i % W)] = p === '.' ? '.' : isRed(p) ? p.toLowerCase() : p.toUpperCase();
  }
  return a.join('');
};
/** Black to move mates within n black moves. */
export const blackMates = (b, n) => redMates(mirror(b), n);
/* How far black looks for a mate off the old book's line: a red move that lets one through within this many is lost. */
export const HOLD_SEE = 3;
/* Black's mating move within n (black to move), the shortest; null where there is none. */
function blackMateMove(b, n) {
  if (!blackMates(b, n)) return null;
  for (let k = 1; k <= n; k++) {
    for (const m of legalMoves(b, 'b')) {
      const a = move(b, m[0], m[1]), rs = legalMoves(a, 'r');
      if (!rs.length || (k > 1 && rs.every(([f, t]) => blackMates(move(a, f, t), k - 1)))) return m;
    }
  }
  return null;
}
/* Black's reply on a hold: the old book's while red has kept to it (the table made from its line, xiangqi-hold.js); off it, a mate
   if one is there within HOLD_SEE, else the defence that leaves red no mate within two, a capture first (blackReply). */
function holdReply(state) {
  const line = HOLD[state.puzzle]?.line ?? [], ply = 2 * (state.hold - state.left) - 1;
  if (state.book && line[ply]) return line[ply];
  return blackMateMove(state.board, HOLD_SEE) ?? blackReply(state.board, 2);
}
/* Red has moved on a hold (`board` black to move, `left` red's moves still to last): the end, or black's turn. Held — `left` run out
   and no mate for black within HOLD_SEE, or a position come round the third time while red did not check at every move since its
   first (和); lost — red's last move lets a mate through, or the third time with red checking at every move since (长将作负). */
function holdStep(state, board, last, left) {
  const check = inCheck(board, 'b'), book = state.book && HOLD[state.puzzle]?.line?.[2 * (state.hold - state.left)]?.join() === [last.from, last.to].join();
  const trail = [...(state.trail ?? []), { b: board, check }];
  const at = trail.findIndex((x) => x.b === board), times = trail.filter((x) => x.b === board).length;
  const end = (outcome, why) => ({ state: { ...state, board, left, sel: null, last, book, trail, outcome, why, ...(outcome === 'won' ? { won: true } : {}) }, won: outcome === 'won' });
  if (times >= 3) return trail.slice(at).every((x) => x.check) ? end('lost', 'perpetual') : end('won', 'repeat');
  if (left <= 0) return blackMates(board, HOLD_SEE) ? end('lost', 'doomed') : end('won', 'held');
  return { state: { ...state, board, left, sel: null, last, book, trail, wait: true }, won: false };
}

function hash(str) {
  let h = 2166136261 >>> 0;
  for (let k = 0; k < str.length; k++) h = Math.imul(h ^ str.charCodeAt(k), 16777619) >>> 0;
  return h;
}
function mulberry32(a) {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function fresh(level, pid) {
  if (level === 'hold') {
    const h = HOLDS[pid];
    return { level, pid, puzzle: h.id, hold: h.hold, board: parsePos(h.pos), left: h.hold, book: true, trail: [], sel: null, last: null, outcome: 'open' };
  }
  const pz = PUZZLES[level][pid];
  return { level, pid, puzzle: pz.id, n: pz.n, board: parsePos(pz.pos), left: pz.n, sel: null, last: null, outcome: 'open' };
}

/* `opts.puzzle` names a puzzle outright — a story board's own (tasks/world.json `deal.puzzle`), the daily 残局's
   (rules/canju.mjs, one of its level's); else the seed picks one of `opts.puzzles`, a level of the 残局 series the rules
   dealt by his realm (its knob, rules/series.mjs knobDeal: a 秘境 room's, a 传闻 step's, the 游戏厅's); else one of the
   mates in `level`. `opts.name`, the level's name, heads the goal line (the pattern he is learning). */
export function newGame(seed, level = 1, opts = {}) {
  const named = opts?.name ? { name: opts.name } : {};
  const ids = opts?.puzzle ? [opts.puzzle] : Array.isArray(opts?.puzzles) ? opts.puzzles : [];
  const id = ids.length ? ids[Math.floor(mulberry32(hash(String(seed) + ':' + ids.join(','))) * ids.length)] : null;
  for (const [k, list] of Object.entries(PUZZLES)) {
    const pid = list.findIndex((p) => p.id === id);
    if (pid >= 0) return { ...fresh(Number(k), pid), ...named };
  }
  const hold = HOLDS.findIndex((h) => h.id === id);
  if (hold >= 0) return { ...fresh('hold', hold), ...named };
  const lv = PUZZLES[level] ? Number(level) : 1;
  const list = PUZZLES[lv];
  return fresh(lv, Math.floor(mulberry32(hash(String(seed) + ':' + lv)) * list.length));
}

const parseAt = (s) => {
  const [x, y] = String(s || '').split(',').map(Number);
  return Number.isInteger(x) && Number.isInteger(y) && inside(x, y) ? y * W + x : -1;
};

export function act(state, data = {}) {
  const g = data.g;
  if (g === 'again') return { state: { ...fresh(state.level, state.pid), ...(state.name ? { name: state.name } : {}) }, won: false };
  if (state.outcome !== 'open' || state.wait) return { state, won: false };
  const i = parseAt(data.at);
  if (i < 0) return { state, won: false };
  if (g === 'pick') {
    if (colorOf(state.board[i]) !== 'r') return { state, won: false };
    return { state: { ...state, sel: state.sel === i ? null : i }, won: false };
  }
  if (g !== 'go' || state.sel === null) return { state, won: false };
  const ok = legalMoves(state.board, 'r').some(([f, t]) => f === state.sel && t === i);
  if (!ok) return { state, won: false };
  let board = move(state.board, state.sel, i);
  const left = state.left - 1;
  let last = { from: state.sel, to: i, side: 'r' };
  if (!legalMoves(board, 'b').length) {
    return { state: { ...state, board, left, sel: null, last, outcome: 'won', won: true }, won: true };
  }
  if (state.hold) return holdStep(state, board, last, left);
  if (left <= 0) return { state: { ...state, board, left, sel: null, last, outcome: 'lost' }, won: false };
  return { state: { ...state, board, left, sel: null, last, wait: true }, won: false };
}

// The rival's turn, the slow half: black's reply [from, to] to a waiting state.
// Plain data in and out, so it can run in a Worker.
export function think(state) {
  if (state.hold) return holdReply(state);
  return deepReply(state) ?? blackReply(state.board, state.left);
}
// A deep puzzle's reply to red's first move, from the table made beforehand — only when the board is exactly that puzzle
// after that move; else null and the search answers.
function deepReply(state) {
  const deep = DEEP[state.puzzle], first = state.last;
  if (!deep || first?.side !== 'r' || state.left !== deep.n - 1) return null;
  const start = Object.values(PUZZLES).flat().find((p) => p.id === state.puzzle);
  const hit = deep.replies[`${first.from},${first.to}`];
  return hit && start && state.board === move(parsePos(start.pos), first.from, first.to) ? hit : null;
}

// Lay black's reply into the waiting state it was thought for.
export function answer(state, m) {
  if (!state.wait || !m) return state;
  const board = move(state.board, m[0], m[1]);
  const outcome = legalMoves(board, 'r').length ? 'open' : 'lost';
  return { ...state, board, wait: false, last: { from: m[0], to: m[1], side: 'b' }, outcome };
}

const GLYPH = { K: '帅', A: '仕', B: '相', N: '马', R: '车', C: '炮', P: '兵',
  k: '将', a: '士', b: '象', n: '马', r: '车', c: '炮', p: '卒' };
const T = {
  zh: { goal: (n, l) => `红先，${n} 步内将死（余 ${l} 步）`, open: '轮到你走红棋。', won: '将死！斗法得胜。',
    lost: '未能将死，此局告负。', again: '再来一局', check: '将军！', wait: '对手思索中……',
    hold: (n, l) => `红先守和：撑满 ${n} 步不被将死（余 ${l} 步）`,
    ends: { held: '撑满了，和局，守住了！', repeat: '局面三复，和局，守住了！', mate: '被将死了，此局告负。', doomed: '黑方已有杀着，此局告负。', perpetual: '长将不变，判负。' } },
  en: { goal: (n, l) => `Red to move: mate in ${n} (${l} left)`, open: 'Your move (red).', won: 'Checkmate! You win.',
    lost: 'No mate in time; the puzzle is lost.', again: 'Try again', check: 'Check!', wait: 'Your rival is thinking…',
    hold: (n, l) => `Red to move: hold the draw, ${n} moves unmated (${l} left)`,
    ends: { held: 'All moves lasted: a draw. Held!', repeat: 'The same position thrice: a draw. Held!', mate: 'Mated: the game is lost.', doomed: 'Black has a forced mate: the game is lost.', perpetual: 'Perpetual check: the game is lost.' } },
};

function boardSvg() {
  const L = [];
  for (let y = 0; y < H; y++) L.push(`M0.5 ${y + 0.5}H8.5`);
  for (let x = 0; x < W; x++) {
    if (x === 0 || x === 8) L.push(`M${x + 0.5} 0.5V9.5`);
    else L.push(`M${x + 0.5} 0.5V4.5M${x + 0.5} 5.5V9.5`);
  }
  L.push('M3.5 0.5L5.5 2.5M5.5 0.5L3.5 2.5M3.5 7.5L5.5 9.5M5.5 7.5L3.5 9.5');
  return `<svg class="g-xiangqi-lines" viewBox="0 0 9 10" aria-hidden="true">`
    + `<path d="${L.join('')}"/>`
    + `<text x="2.5" y="5.18">楚 河</text><text x="6.5" y="5.18">汉 界</text></svg>`;
}

/* The level's name over the goal (「马后炮」, then 「红先，1 步内将死」), where the series dealt one. */
const named = (state, lang) => {
  const v = state.name?.[lang] ?? state.name?.zh;
  return v ? `<span class="g-xiangqi-name">${String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])}</span>` : '';
};
export function html(state, lang = 'zh') {
  const t = T[lang] || T.zh;
  // While black thinks the board stands still: no piece to pick, no point to go to.
  const open = state.outcome === 'open' && !state.wait;
  const b = state.board;
  const dests = open && state.sel !== null
    ? new Set(legalMoves(b, 'r').filter(([f]) => f === state.sel).map(([, to]) => to)) : new Set();
  const cells = [];
  for (let i = 0; i < b.length; i++) {
    const x = i % W, y = (i / W) | 0, p = b[i];
    const pos = `grid-column:${x + 1};grid-row:${y + 1}`;
    const cls = ['g-xiangqi-pt'];
    if (state.last && (state.last.from === i || state.last.to === i)) cls.push('is-last');
    if (state.sel === i) cls.push('is-sel');
    const disc = p === '.' ? '' : `<span class="g-xiangqi-piece ${isRed(p) ? 'is-red' : 'is-black'}">${GLYPH[p]}</span>`;
    let attrs = '';
    if (dests.has(i)) { cls.push('is-dest'); attrs = `data-g="go" data-at="${x},${y}"`; }
    else if (open && isRed(p)) attrs = `data-g="pick" data-at="${x},${y}"`;
    cells.push(attrs
      ? `<button type="button" class="${cls.join(' ')}" style="${pos}" ${attrs}>${disc}</button>`
      : `<span class="${cls.join(' ')}" style="${pos}">${disc}</span>`);
  }
  const checked = open && inCheck(b, 'r') ? ` ${t.check}` : '';
  // a hold's end says how it ended: held, or lost — mated (answer()'s, with no `why`), a mate let through, 长将; a mate of his own is a win
  const end = state.hold && state.outcome !== 'open' && (state.why || state.outcome === 'lost') ? t.ends[state.why ?? 'mate'] : null;
  const status = state.wait ? t.wait : end ?? `${t[state.outcome]}${checked}`;
  const again = state.outcome === 'lost'
    ? `<button type="button" class="g-xiangqi-again" data-g="again">${t.again}</button>` : '';
  return `<div class="g-xiangqi is-${state.outcome}${state.wait ? ' is-wait' : ''}">`
    + `<p class="g-xiangqi-goal">${named(state, lang)}${state.hold ? t.hold(state.hold, state.left) : t.goal(state.n, state.left)}</p>`
    + `<div class="g-xiangqi-board">${boardSvg()}<div class="g-xiangqi-grid">${cells.join('')}</div></div>`
    + `<div class="g-xiangqi-foot"><span class="g-xiangqi-status">${status}</span>${again}</div>`
    + `</div>`;
}

/** What a step sounded (games/kit/heard.js): a red piece picked (pick), moved (move) or taking one (capture), black's
    answer (reply), the puzzle lost (bad). */
export function sounds(b, a) {
  if (!b || !a) return [];
  const out = [];
  const pieces = (s) => [...String(s.board ?? '')].filter((c) => c !== '.').length;
  if (a.last && a.last !== b.last) out.push(pieces(a) < pieces(b) ? 'capture' : a.last.side === 'b' ? 'reply' : 'move');
  else if (a.sel !== b.sel) out.push('pick');
  if (a.outcome === 'lost' && b.outcome !== 'lost') out.push('bad');
  return out;
}
