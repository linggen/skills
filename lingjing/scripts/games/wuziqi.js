// 五子棋 — 斗法 with a rival cultivator. Pure ES module: newGame / html / act.
// Board 15×15; black (1) moves first. He plays black and the rival white answers inside act() — or, where the deal says
// `side: 'white'`, the rival opens as black and he answers. The deal may also cap his stones (`limit`), set stones in pits
// no one owns (`pits`, PIT on the board: a wall to every line) and name his only first point (`eye`: 困阵's).
// Deterministic: every AI tie-break comes from a PRNG seeded by (seed, move count).

export const meta = {
  id: 'wuziqi',
  sounds: ['place', 'reply', 'bad'], // what it names (games/kit/audio/sounds.json; tests/game-sound.test.mjs)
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
function fairPick(board, rand, me) {
  const scored = candidates(board).map((i) => {
    const own = patternScore(board, i, me), theirs = patternScore(board, i, other(me));
    const seen = theirs >= 5000 && theirs < 1e4 && rand() < FAIR.blind ? theirs * 0.05 : theirs;
    const mine = own >= 1e6 ? own : own >= 1e4 && rand() < FAIR.press ? own : own * FAIR.attack;
    return { i, s: mine + seen + rand() };
  }).sort((a, b) => b.s - a.s);
  if (scored[0].s >= 1e5 || rand() >= FAIR.slop) return scored[0].i;
  return scored[Math.min(scored.length - 1, 1 + Math.floor(rand() * 2))].i;
}

function strongPick(board, rand, me) {
  const them = other(me);
  const scored = candidates(board).map((i) => ({ i, s: mediumScore(board, i, me) + rand() }));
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

const PICK = {
  1: (board, rand, me) => bestOf(board, (i) => easyScore(board, i, rand, me)),
  2: fairPick,
  3: (board, rand, me) => bestOf(board, (i) => mediumScore(board, i, me) + rand()),
  4: strongPick,
};
function bestOf(board, score) {
  let best = -1, bestScore = -Infinity;
  for (const i of candidates(board)) {
    const s = score(i);
    if (s > bestScore) { bestScore = s; best = i; }
  }
  return best;
}
export const aiMove = (board, level, rand, me = WHITE) => (PICK[level] ?? PICK[2])(board, rand, me);

/* The deal (opts) — a story board's own (tasks/world.json `deal`: 困阵's), else a level of the 五子棋 series the rules
   dealt by his realm (games.json `series.wuziqi`, its `knob` fields laid on the deal by rules/series.mjs knobDeal):
   - `ai` the rival's strength 1–4 (without it, `level` + 1);
   - `foe` and `face`: the level's person — a name and a portrait (`art/people/….webp`, people.json's) — unless the board
     names its own `rival` (the 阵: 困阵, the 秘境's room), which stands in for both;
   - `side: 'white'` — he plays white and moves second: the rival opens as black;
   - `limit` — his stones: the five must come by the limit-th, else the game is a draw (再来一局);
   - `pits` — [[row, col], …] stones set in the board that no one owns (闵丹师's 炉眼): a wall to every line;
   - `eye` — [row, col], the only point his first stone may take; pressed, the pits lift out (困阵, 五:133–137: eight
     stones round an empty centre — 「你往正中按一下，它现在就开」 — then the game).
   `opts.solved` is the task's done_line, said on the win. */
export function newGame(seed, level = 1, opts = {}) {
  const s = String(seed ?? '');
  const ai = clampAi(opts?.ai ?? (Number(level) || 1) + 1);
  const me = opts?.side === 'white' ? WHITE : BLACK;
  const board = new Array(N * N).fill(EMPTY);
  const pits = cellsOf(opts?.pits);
  for (const i of pits) board[i] = PIT;
  const eye = cellsOf(opts?.eye ? [opts.eye] : [])[0];
  const keep = {
    ...(opts?.solved ? { solved: opts.solved } : {}), ...whoOf(opts),
    ...(me === WHITE ? { side: 'white' } : {}), ...(Number(opts?.limit) > 0 ? { limit: Math.round(Number(opts.limit)) } : {}),
    ...(pits.length ? { pits: opts.pits } : {}), ...(eye != null && board[eye] === EMPTY ? { eye: opts.eye } : {}),
  };
  const state = { game: 'wuziqi', seed: s, base: s, again: 0, ai, ...keep, board, turn: 'black', outcome: 'open', last: null, moves: 0, won: false };
  if (me === BLACK) return state;
  // He plays white: the rival opens (as black), and it is his turn.
  const j = aiMove(board, ai, mulberry32(hash(`${s}|0`)), BLACK);
  board[j] = BLACK;
  return { ...state, moves: 1, last: { i: j, by: 'black' }, turn: 'white' };
}
/* Who he plays: the board's own rival, else the level's person and face. */
const whoOf = (opts) => (opts?.rival ? { rival: opts.rival } : opts?.foe ? { rival: opts.foe, ...(FACE.test(opts.face ?? '') ? { face: opts.face } : {}) } : {});
const FACE = /^art\/people\/[a-z0-9.-]+\.webp$/;
const clampAi = (n) => Math.min(4, Math.max(1, Math.round(Number(n)) || 2));
const cellsOf = (list) => (Array.isArray(list) ? list : [])
  .filter((p) => Array.isArray(p) && inside(Number(p[0]), Number(p[1])))
  .map(([r, c]) => Number(r) * N + Number(c));
const myColour = (state) => (state.side === 'white' ? WHITE : BLACK);
const colourName = (who) => (who === BLACK ? 'black' : 'white');
/* His stones on the board so far (his moves: the rival's opening is not his). */
const mineCount = (state) => state.board.filter((v) => v === myColour(state)).length;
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
/* What a fresh game after this one is dealt: the same rival and the same rules. */
const dealOfState = (state) => ({
  ai: aiOf(state), solved: state.solved, ...(state.face ? { foe: state.rival, face: state.face } : { rival: state.rival }),
  side: state.side, limit: state.limit, pits: state.pits, eye: state.eye,
});

export function act(state, data) {
  const g = data && data.g;
  if (g === 'again') {
    if (state.outcome !== 'lost' && state.outcome !== 'draw') return refused(state);
    const again = (state.again || 0) + 1;
    const fresh = newGame(`${state.base ?? state.seed}|again${again}`, 1, dealOfState(state));
    return { state: { ...fresh, base: state.base ?? state.seed, again }, won: false };
  }
  // A tap on a stone, or on the board once the game is over, is answered (the host rings it), never dead.
  if (g !== 'play' || state.outcome !== 'open') return refused(state);
  const i = Number(data.i);
  if (!Number.isInteger(i) || i < 0 || i >= N * N || state.board[i] !== EMPTY) return refused(state);
  // 困阵's eye: his first stone goes there and nowhere else — and the pits lift out, the binding open.
  const eye = eyeOf(state);
  if (eye >= 0 && i !== eye) return refused(state);

  const me = myColour(state), rival = other(me);
  const board = state.board.slice();
  if (eye >= 0) board.forEach((v, k) => { if (v === PIT) board[k] = EMPTY; });
  board[i] = me;
  let moves = state.moves + 1;
  const mine = mineCount({ ...state, board });
  if (isFive(board, i, me)) {
    const stars = starsFor(mine, state.limit);
    return { state: { ...state, board, moves, last: { i, by: colourName(me) }, mine: i, at: Date.now(), outcome: 'won', turn: 'none', won: true, stars, line: fiveAt(board, i, me) }, won: true };
  }
  if (!board.includes(EMPTY)) {
    return { state: { ...state, board, moves, last: { i, by: colourName(me) }, outcome: 'draw', turn: 'none' }, won: false };
  }
  const rand = mulberry32(hash(`${state.seed}|${moves}`));
  const j = aiMove(board, aiOf(state), rand, rival);
  board[j] = rival;
  moves++;
  let outcome = 'open';
  if (isFive(board, j, rival)) outcome = 'lost';
  else if (!board.includes(EMPTY) || (state.limit && mine >= state.limit)) outcome = 'draw';
  const turn = outcome === 'open' ? colourName(me) : 'none';
  const line = outcome === 'lost' ? { line: fiveAt(board, j, rival) } : {};
  return { state: { ...state, board, moves, last: { i: j, by: colourName(rival) }, mine: i, at: Date.now(), outcome, turn, ...line }, won: false };
}
// A board dealt before 10-19 carried `level` (1–3), never `ai`.
const aiOf = (state) => state.ai ?? clampAi((state.level ?? 1) + 1);

const T = {
  zh: {
    won: '你胜了', lost: (r) => `${r}连成了五子`, draw: '和棋', spent: (n) => `${n} 手下完，没连成五子`, again: '再来一局', rival: '对手',
    open: { black: '你执黑落子', white: '你执白落子' }, eye: '你先按正中的阵眼', cell: (r, c) => `第${r + 1}行第${c + 1}列`,
    moves: (n) => `第 ${n} 手`, left: (n) => `还剩 ${n} 手`,
  },
  en: {
    won: 'You win', lost: (r) => `${r} made five`, draw: 'Draw', spent: (n) => `${n} stones down, no five`, again: 'Play again', rival: 'Your rival',
    open: { black: 'You play black', white: 'You play white' }, eye: 'You press the eye at the centre first', cell: (r, c) => `row ${r + 1}, column ${c + 1}`,
    moves: (n) => `move ${n}`, left: (n) => `${n} left`,
  },
};
const esc = (v) => String(v).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const pickLang = (v, lang) => (v && typeof v === 'object' ? v[lang] ?? v.zh : v);

function statusOf(state, t, lang) {
  if (state.outcome === 'won') return state.solved ? esc(pickLang(state.solved, lang)) : t.won;
  if (state.outcome === 'lost') return t.lost(esc(pickLang(state.rival, lang) ?? t.rival));
  if (state.outcome === 'draw') return state.limit && mineCount(state) >= state.limit ? t.spent(state.limit) : t.draw;
  const mine = mineCount(state), open = t.open[colourName(myColour(state))];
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
    const stone = v === EMPTY ? '' : `<span class="g-wuziqi-stone ${kind}${rivalStone}${last}${mine}${inLine}"></span>`;
    // Every point is a button (a stone, or the board after the end, rings a refusal — no dead tap).
    return `<button type="button" class="g-wuziqi-cell${v === EMPTY ? '' : ' is-taken'}${i === eye ? ' is-eye' : ''}" data-g="play" data-i="${i}" aria-label="${t.cell(r, c)}">${stone}</button>`;
  }).join('');
  const again = state.outcome === 'lost' || state.outcome === 'draw'
    ? `<button type="button" class="g-wuziqi-again" data-g="again">${t.again}</button>` : '';
  const stars = state.outcome === 'won' && state.stars ? `<span class="g-wuziqi-stars" aria-label="${state.stars}/3">${'★'.repeat(state.stars)}${'☆'.repeat(3 - state.stars)}</span>` : '';
  return `<div class="g-wuziqi is-${state.outcome}${me === WHITE ? ' is-me-w' : ''}${fresh}">`
    + `<div class="g-wuziqi-board" style="--n:${N}">${cells}</div>`
    + `<div class="g-wuziqi-foot">${rivalOf(state, lang)}<span class="g-wuziqi-status">${statusOf(state, t, lang)}</span>${stars}${again}</div>`
    + `</div>`;
}

/** What a step sounded (games/kit/heard.js): his stone down (place), the rival's answer (reply), five of the rival's or a
    full board (bad); a fresh game after a loss is a pick-up (place). */
export function sounds(b, a) {
  if (!b || !a) return [];
  if ((a.moves ?? 0) <= (b.moves ?? 0)) return (a.again ?? 0) > (b.again ?? 0) ? ['place'] : [];
  const out = ['place'];
  if (a.last && a.last.by !== colourName(myColour(a))) out.push('reply');
  if (a.outcome === 'lost' || a.outcome === 'draw') out.push('bad');
  return out;
}
