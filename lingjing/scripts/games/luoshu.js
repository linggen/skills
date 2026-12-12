// 洛书九宫 — break a cauldron's seal by completing a 3×3 magic square (1–9, every line 15).
// Pure module: newGame / html / act. No DOM, no listeners; the host routes [data-g] clicks to act().
//
// 洛书 is no series (doc/design.md § Levels never repeat · 洛书 is no series): the book plays it twice, each its story board's
// own deal (tests/game-luoshu.test.mjs holds it to those two). What a deal may carry:
//   open     numbers never dealt as givens (二试's 二 and 四: 「二四为肩」 is his to set)
//   givens   how many are given (else 4)
//   incense  一炷香 (games/kit/incense.js parOf): the stones he may set or lift before it burns out — out unwon, only 重来
//            plays on (`meta.restart`, the shell's ↺)
//   say      the trial's own lines, each shown once that much of the incense is burnt: [{ from: 0–1, zh, en }]
//   decoy    a way to copy the answer (二试: 葛六's fingers on the wall): { zh, en, take: { zh, en }, done?: { zh, en } } — taking it
//            wins at once, graded `copied` (the task's `marks` keep it: tasks/world.json gate-luoshu)
//   solved   the task's own line when it is won (its done_line, laid on by the host)
//   deep     水底九宫锁 (古九, 九:467–487): the slab under the Zhang in the dark — the stones' dots only, no sums; one held
//            breath running out in real time (`breath`, seconds; out, he chokes: only 重来); his heart (`luan`, 0–1) rising as
//            it runs, and the middle square takes the last stone only once the eight are set and the heart is steady — pressed
//            while it is not, the slab pushes it back and the heart jumps. Held (`hold`: 闭眼 · 听心), the heart slows. Set, the
//            nine light from the middle out, a ring (`lit`, ticked), then it is won. Its words are the deal's: `deep.say`.
import { parOf } from './kit/incense.js';

export const meta = {
  id: 'luoshu',
  sounds: ['pick', 'place', 'lift', 'nope'], // what it names (games/kit/audio/sounds.json; tests/game-sound.test.mjs)
  name: { zh: '洛书九宫', en: 'The Luo Shu square' },
  how: {
    zh: '选一数，点空格落下；横竖斜皆合十五，封印自破。',
    en: 'Pick a number, tap an empty cell; make every row, column and diagonal sum to 15.',
  },
  // Only 水底九宫锁 runs in time (its breath, by `tick`): the shell's pause and count-in for it alone (shell.js timedOf) — asked of
  // the deal a host is about to mount, or the board's state; 二试's incense is counted in moves.
  timed: (of) => Boolean(of?.deep),
  // 重来 under the incense or the held breath (the shell's ↺): the same deal again — once a stone is set, or it is out.
  restart: (state) => Boolean(state && !state.won && state.lit == null && (state.par || state.deep) && (state.moves > 0 || state.out)),
};

const T = {
  zh: { solved: '封印已破', row: '行', col: '列', diag: '斜', clear: '点已落之数可收回', ask: '先在下面选一个数，再点空格',
    incense: '一炷香 · 还剩 {n} 步', out: '香灭了。重来一局。', again: '重来', breath: '一口气', heart: '心' },
  en: { solved: 'The seal gives way', row: 'Rows', col: 'Cols', diag: 'Diag', clear: 'Tap a placed number to lift it', ask: 'Pick a number below first, then a cell',
    incense: 'Incense · {n} moves left', out: 'The incense is out. Start again.', again: 'Start again', breath: 'Breath', heart: 'Heart' },
};

const esc = (v) => String(v).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

const GIVENS = 4; // a deal that names none
const BASE = [2, 7, 6, 9, 5, 1, 4, 3, 8];
export const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function hash(str) {
  let h = 2166136261 >>> 0;
  for (const ch of String(str)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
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

const rotate = (g) => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => g[i]);
const mirror = (g) => [2, 1, 0, 5, 4, 3, 8, 7, 6].map((i) => g[i]);

/** All eight magic squares of order 3 (the Lo Shu under rotation and reflection). */
export function allSquares() {
  const out = [];
  let g = BASE;
  for (let r = 0; r < 4; r++) { out.push(g, mirror(g)); g = rotate(g); }
  return out;
}

/** True when the grid holds 1–9 once each and every line sums to 15. */
export function isMagic(cells) {
  if (cells.length !== 9 || new Set(cells).size !== 9) return false;
  if (!cells.every((n) => Number.isInteger(n) && n >= 1 && n <= 9)) return false;
  return LINES.every((l) => l.reduce((s, i) => s + cells[i], 0) === 15);
}

/* A pair of words from the deal, kept only when both tongues are there. */
const pairOf = (p) => (p && typeof p.zh === 'string' && typeof p.en === 'string' ? { zh: p.zh, en: p.en } : null);
const sayOf = (list) => (Array.isArray(list) ? list.map((l) => ({ from: Number(l?.from) || 0, ...pairOf(l) })).filter((l) => l.zh) : []);
function decoyOf(d) {
  const line = pairOf(d), take = pairOf(d?.take);
  return line && take ? { ...line, take, ...(pairOf(d.done) ? { done: pairOf(d.done) } : {}) } : null;
}

/* 水底九宫锁's numbers (`deep`). The heart: where it starts, how fast it climbs (faster as the breath runs low), how fast it
   slows while held, how much a stone pushed back adds, and below what it is steady. The ring: the middle, then the eight
   round it clockwise from the top, a cell every LIGHT_STEP ms (九:487 「从正中那一格亮起，一格一格往外亮，亮成一个圈」). */
export const DEEP = { breath: 75, luan: 0.55, climb: 0.015, climbLow: 0.05, calm: 0.14, push: 0.2, steady: 0.25 };
export const MIDDLE = 4;
export const RING = [MIDDLE, 1, 2, 5, 8, 7, 6, 3, 0];
export const LIGHT_STEP = 140;
const LIGHT_MS = LIGHT_STEP * (RING.length + 1);
const DEEP_SAY = ['start', 'last', 'push', 'calm', 'steady', 'out', 'hold'];
function deepOf(d) {
  if (!d || typeof d !== 'object') return null;
  const breath = Number(d.breath) > 0 ? Number(d.breath) : DEEP.breath;
  const say = Object.fromEntries(DEEP_SAY.map((k) => [k, pairOf(d.say?.[k])]).filter(([, v]) => v));
  return { breath: breath * 1000, say };
}

/* A deal (the header lists what it may carry). `level` is the host's and plays no part: 洛书 has no levels of its own. */
export function newGame(seed, level = 1, opts = {}) {
  const count = Number.isInteger(opts?.givens) && opts.givens >= 0 && opts.givens <= 8 ? opts.givens : GIVENS;
  const rnd = mulberry32(hash(`luoshu:${seed}:1`));
  const squares = allSquares();
  const solution = squares[Math.floor(rnd() * squares.length)];
  const order = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const open = new Set(opts?.open ?? []);
  const givens = order.filter((i) => !open.has(solution[i])).slice(0, count).sort((a, b) => a - b);
  const cells = solution.map((n, i) => (givens.includes(i) ? n : 0));
  const say = sayOf(opts?.say), decoy = decoyOf(opts?.decoy), deep = deepOf(opts?.deep);
  return {
    seed: String(seed), givens, cells, pick: 0, won: false, moves: 0,
    ...(deep ? { deep, live: true, breath: deep.breath, luan: DEEP.luan, holding: false, pushed: 0, pushes: 0, last: 0 } : {}),
    ...(opts?.incense ? { par: parOf(9 - givens.length) } : {}),
    ...(say.length ? { say } : {}), ...(decoy ? { decoy } : {}),
    ...(opts?.solved ? { solved: String(opts.solved) } : {}),
  };
}

/* After a stone is set or lifted: the incense burns one step; out at the par unwon. */
function burn(state) {
  const moves = state.moves + 1;
  return { ...state, moves, ...(state.par && !state.won && moves >= state.par ? { out: true, pick: 0 } : {}) };
}

function place(state, i) {
  if (!(i >= 0 && i < 9) || state.givens.includes(i)) return null;
  const cells = state.cells.slice();
  if (cells[i]) { cells[i] = 0; return burn({ ...state, cells }); }
  // An empty cell tapped with no number in hand is answered, never dead (10-16 play-human: a first
  // tap goes to the square): the tray asks for a number (`ask` counts, so each tap nudges again).
  if (!state.pick || cells.includes(state.pick)) return { ...state, ask: (state.ask ?? 0) + 1 };
  if (state.deep && i === MIDDLE) {
    // The middle is the ninth: the eight first (九:471 「八块放完，他拿起最后一块」) …
    if (cells.filter(Boolean).length < 8) return { ...state, last: state.last + 1 };
    // … and only a steady heart sets it (九:485): pressed while it is not, the slab pushes the stone back, and the heart jumps.
    if (!steadyNow(state)) return { ...state, pushed: 600, pushes: state.pushes + 1, luan: Math.min(1, state.luan + DEEP.push) };
  }
  cells[i] = state.pick;
  const magic = isMagic(cells);
  return burn({ ...state, cells, pick: 0, ask: 0, ...(magic ? (state.deep ? { lit: 0 } : { won: true, ...(state.decoy ? { grade: 'own' } : {}) }) : {}) });
  // 二试: his own square is graded `own`, the copied one `copied` (the task's marks fork 00-luoshu on them)
}

/** The heart is steady (水底九宫锁): below DEEP.steady. */
export const steadyNow = (state) => state.luan <= DEEP.steady;

/* The decoy taken (二试: 葛六's fingers copied): the square as they signal it, won at once — graded `copied`. */
function copy(state) {
  if (!state.decoy) return null;
  const sol = allSquares().find((g) => state.givens.every((i) => g[i] === state.cells[i]));
  return { ...state, cells: sol.slice(), pick: 0, ask: 0, won: true, grade: 'copied' };
}

/* 重来: the same deal as it was laid, the incense lit again. */
function restart(state) {
  if (!meta.restart(state)) return null;
  const { out, ...rest } = state;
  const deep = state.deep ? { live: true, breath: state.deep.breath, luan: DEEP.luan, holding: false, pushed: 0, pushes: 0, last: 0 } : {};
  return { ...rest, cells: state.cells.map((n, i) => (state.givens.includes(i) ? n : 0)), pick: 0, ask: 0, moves: 0, ...deep };
}

/** The clock (水底九宫锁 only): the breath runs out, the heart climbs or — held — slows; set, the ring lights, then won. */
export function tick(state, ms) {
  if (!state?.deep || !state.live || state.won || state.out) return state;
  if (state.lit != null) {
    const lit = state.lit + ms;
    return lit >= LIGHT_MS ? { ...state, lit, won: true, live: false } : { ...state, lit };
  }
  const breath = Math.max(0, state.breath - ms), s = ms / 1000;
  if (!breath) return { ...state, breath, out: true, live: false, holding: false, pick: 0 };
  const spent = 1 - breath / state.deep.breath;
  const luan = state.holding ? state.luan - DEEP.calm * s : state.luan + (DEEP.climb + DEEP.climbLow * spent) * s;
  return { ...state, breath, luan: Math.min(1, Math.max(0, luan)), pushed: Math.max(0, state.pushed - ms) };
}

function pick(state, n) {
  if (!(n >= 1 && n <= 9) || state.cells.includes(n)) return null;
  return { ...state, pick: state.pick === n ? 0 : n, ask: 0 };
}

const VERBS = {
  pick: (s, d) => pick(s, Number(d.n)),
  cell: (s, d) => place(s, Number(d.i)),
  copy: (s) => copy(s),
  restart: (s) => restart(s),
  hold: (s) => (s.deep ? { ...s, holding: true } : null),
  release: (s) => (s.deep && s.holding ? { ...s, holding: false } : null),
};

export function act(state, data = {}) {
  if (!state || state.won || state.lit != null) return { state, won: false }; // lighting up: the slab is his no more
  if (state.out && data.g !== 'restart') return { state, won: false }; // the incense (or the breath) is out: 重来, nothing else
  const verb = VERBS[data.g];
  const next = verb ? verb(state, data) : null;
  if (!next) return { state, won: false };
  return { state: next, won: next.won === true };
}

const lineSum = (cells, l) => (l.every((i) => cells[i]) ? l.reduce((s, i) => s + cells[i], 0) : null);

function sumTag(v) {
  if (v === null) return '<span class="g-luoshu-sum">·</span>';
  return `<span class="g-luoshu-sum${v === 15 ? ' is-ok' : ' is-off'}">${v}</span>`;
}

function cellHtml(state, i) {
  const n = state.cells[i];
  if (state.givens.includes(i)) {
    return `<button type="button" class="g-luoshu-cell is-given" data-g="cell" data-i="${i}" disabled>${n}</button>`;
  }
  const cls = n ? 'is-placed' : 'is-empty';
  const off = state.won || state.out ? ' disabled' : '';
  return `<button type="button" class="g-luoshu-cell ${cls}" data-g="cell" data-i="${i}"${off}>${n || ''}</button>`;
}

function trayHtml(state) {
  const btns = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
    const used = state.cells.includes(n);
    const cls = n === state.pick ? ' is-picked' : '';
    return `<button type="button" class="g-luoshu-num${cls}" data-g="pick" data-n="${n}"${used ? ' disabled' : ''}>${n}</button>`;
  });
  const ask = state.ask ? ` is-ask is-ask-${state.ask % 2}` : '';
  return `<div class="g-luoshu-tray${ask}">${btns.join('')}</div>`;
}

/* How much of the incense is burnt, 0–1 (none lit: 0). */
const burnt = (state) => (state.par ? Math.min(1, state.moves / state.par) : 0);
/* The trial's line now: the last of its `say` whose time has come. */
const sayNow = (state) => (state.say ?? []).filter((l) => l.from <= burnt(state)).at(-1) ?? null;

/* Under the board: the incense left; the decoy and its button, above the trial's line so a phone sees it unscrolled
   (375×812, the story page) and it never moves as the line changes; or, out, one line and 重来. */
function footHtml(state, t, lang) {
  if (state.out) return `<div class="g-luoshu-out">${esc(t.out)}</div><button type="button" class="g-luoshu-again" data-g="restart">${esc(t.again)}</button>`;
  const incense = state.par ? `<div class="g-luoshu-incense">${esc(t.incense.replace('{n}', String(state.par - state.moves)))}</div>` : '';
  const say = sayNow(state), line = say ? `<div class="g-luoshu-say">${esc(say[lang] ?? say.zh)}</div>` : '';
  const d = state.decoy;
  const decoy = d ? `<div class="g-luoshu-decoy"><span>${esc(d[lang] ?? d.zh)}</span><button type="button" class="g-luoshu-copy" data-g="copy">${esc(d.take[lang] ?? d.take.zh)}</button></div>` : '';
  return `${incense}${decoy}${line}`;
}

/* A stone's dots (水底: counted by the finger, never a numeral): three by three, as a die lays them. */
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8], 7: [0, 2, 3, 4, 5, 6, 8], 8: [0, 1, 2, 3, 5, 6, 7, 8], 9: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
const pipsHtml = (n) => `<span class="g-luoshu-pips" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => `<i${PIPS[n]?.includes(k) ? ' class="on"' : ''}></i>`).join('')}</span>`;
/* How far the ring has lit: the cells lit by now, middle first. */
const litCells = (state) => (state.lit == null ? [] : RING.slice(0, Math.min(RING.length, Math.floor(state.lit / LIGHT_STEP) + 1)));
/* The line under the slab: what the moment is. */
function deepLine(state) {
  const say = state.deep.say;
  if (state.out) return say.out;
  if (state.lit != null) return null;
  if (state.pushed > 0) return say.push;
  if (state.holding) return steadyNow(state) ? say.steady : say.calm;
  if (state.pushes && steadyNow(state)) return say.steady;
  if (state.last && state.cells.filter(Boolean).length < 8) return say.last;
  return say.start;
}
const pct = (x) => `${Math.round(Math.max(0, Math.min(1, x)) * 100)}%`;
function deepHtml(state, t, lang) {
  const lit = new Set(litCells(state)), heart = state.cells.filter(Boolean).length >= 8 && state.lit == null;
  const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
    const n = state.cells[i];
    const cls = ['g-luoshu-cell', 'g-luoshu-stone', n ? 'is-placed' : 'is-empty', i === MIDDLE ? 'is-middle' : '', i === MIDDLE && heart ? 'is-heart' : '',
      i === MIDDLE && state.pushed > 0 ? 'is-pushed' : '', lit.has(i) ? 'is-lit' : ''].filter(Boolean).join(' ');
    const off = state.won || state.out || state.lit != null ? ' disabled' : '';
    return `<button type="button" class="${cls}" data-g="cell" data-i="${i}" aria-label="${n || ''}"${off}>${n ? pipsHtml(n) : ''}</button>`;
  }).join('');
  const slab = `<div class="g-luoshu-slab${state.lit != null ? ' is-lighting' : ''}">${cells}</div>`;
  const bars = `<div class="g-luoshu-bars"><span>${esc(t.breath)}</span><b class="g-luoshu-breath"><i style="width:${pct(state.breath / state.deep.breath)}"></i></b>`
    + `<span>${esc(t.heart)}</span><b class="g-luoshu-luan${steadyNow(state) ? ' is-steady' : ''}"><i style="width:${pct(state.luan)}"></i><u style="left:${pct(DEEP.steady)}"></u></b></div>`;
  const line = deepLine(state), said = line ? `<div class="g-luoshu-say g-luoshu-deepsay">${esc(line[lang] ?? line.zh)}</div>` : '';
  if (state.won) return `<div class="g-luoshu is-deep is-won">${bars}${slab}<div class="g-luoshu-solved">${esc(state.solved ?? t.solved)}</div></div>`;
  if (state.out) return `<div class="g-luoshu is-deep is-out">${bars}${slab}${said}<button type="button" class="g-luoshu-again" data-g="restart">${esc(t.again)}</button></div>`;
  const tray = `<div class="g-luoshu-tray">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="g-luoshu-num g-luoshu-stone${n === state.pick ? ' is-picked' : ''}" data-g="pick" data-n="${n}" aria-label="${n}"${state.cells.includes(n) || state.lit != null ? ' disabled' : ''}>${pipsHtml(n)}</button>`).join('')}</div>`;
  const hold = state.deep.say.hold;
  const still = hold ? `<button type="button" class="g-luoshu-still${state.holding ? ' is-held' : ''}" data-g-hold=""${state.lit != null ? ' disabled' : ''}>${esc(hold[lang] ?? hold.zh)}</button>` : '';
  const beat = `--beat:${(0.35 + (1 - state.luan) * 0.9).toFixed(2)}s`;
  // 「闭眼 · 听心」 before the line: on a phone the one control that matters stays on screen as the line wraps (375×812).
  return `<div class="g-luoshu is-deep${state.holding ? ' is-holding' : ''}" style="${beat}">${bars}${slab}${tray}${still}${said}</div>`;
}

export function html(state, lang = 'zh') {
  const t = T[lang] || T.zh;
  if (state.deep) return deepHtml(state, t, lang);
  const c = state.cells;
  const rows = [0, 1, 2].map((r) =>
    [0, 1, 2].map((k) => cellHtml(state, r * 3 + k)).join('') + sumTag(lineSum(c, LINES[r])),
  );
  const foot = [3, 4, 5].map((k) => sumTag(lineSum(c, LINES[k]))).join('') + sumTag(lineSum(c, LINES[6]));
  const board = `<div class="g-luoshu-board">${rows.join('')}${foot}</div>`;
  const anti = `<div class="g-luoshu-anti">${t.diag} ↙ ${sumTag(lineSum(c, LINES[7]))}</div>`;
  const solved = state.grade === 'copied' && state.decoy?.done ? state.decoy.done[lang] ?? state.decoy.done.zh : state.solved ?? t.solved;
  const bottom = state.won
    ? `<div class="g-luoshu-solved">${esc(solved)}</div>`
    : state.out ? footHtml(state, t, lang)
      : `${trayHtml(state)}<div class="g-luoshu-note${state.ask ? ' is-ask' : ''}">${state.ask ? t.ask : t.clear}</div>${footHtml(state, t, lang)}`;
  return `<div class="g-luoshu${state.won ? ' is-won' : ''}${state.out ? ' is-out' : ''}">${board}${anti}${bottom}</div>`;
}

/** What a step sounded (games/kit/heard.js): a number taken from the tray (pick), set in a cell (place) or lifted out
    (lift), a cell tapped with nothing in hand (nope). */
export function sounds(b, a) {
  if (!b || !a) return [];
  const n = (s) => (s.cells ?? []).filter(Boolean).length;
  if (n(a) > n(b)) return ['place'];
  if (n(a) < n(b)) return ['lift'];
  if ((a.ask ?? 0) > (b.ask ?? 0) || (a.pushes ?? 0) > (b.pushes ?? 0) || (a.last ?? 0) > (b.last ?? 0)) return ['nope'];
  return a.pick !== b.pick ? ['pick'] : [];
}
