// 拼图 — a picture cut into an n×n grid and scrambled; tap one piece, then another, and the two trade places (Hanli
// 2026-10-27: 「七巧板的游戏删了吧, 换成别的. 感觉想给3岁小孩玩的」 — the classic jigsaw-swap in its place, everywhere
// 七巧 stood: a thing in pieces, put back whole). Higher up the ladder some pieces also lie turned, and 转 ↻ (or R)
// turns the picked one a quarter. Tap-only, or the keys: arrows/WASD move the cursor, Enter/Space take it, R turns.
//
// Pure module: newGame / act / tick / html, no DOM; `mount` is mount.js mountPure. State is plain JSON.
//
// 问询 is the board's own (`meta.ask`, cards.js): the first tap says the goal and the rule, each tap after lights one
// piece and where it belongs (or that it wants turning). 重来 (`meta.restart`, the shell's ↺) lays the same deal again.
//
// A level is the deal's own fields — a level of the 拼图 series (games.json `series.pintu`, its `knob` laid on the deal by
// rules/series.mjs knobDeal: places, the 秘境 room, 传闻's steps, the 游戏厅):
//   n       the grid's side, 3–6
//   swaps   'all' — every piece out, in one ring (each trade puts one piece home: n² − 1 trades) — or a number of pairs
//           traded (two pieces out a pair, one trade each)
//   turned  how many pieces lie turned (a quarter, a half, three quarters, in turn: the same taps on every deal)
//   peek    seconds the picture beside the board shows before it is put away (过目不忘); none: it stays
//   par     一炷香 (games/kit/incense.js): the moves the incense lasts — parOf(fewestOf(the level)); at the par unwon it is
//           out and only 重来 plays on; a win gets stars by its moves. None on a first-meeting level.
// So every deal of a level asks the same fewest moves (fewestOf), whatever its seed. No `n`: 3×3, every piece out.
// The picture: the deal's `pics` (paths from the skill root, `{src, a, win?, from?, most?}` with a = width ÷ height, or a bare
// path at 3:2; `from` · `most`: the least and the largest grid it is cut at — past `most` its tiles twin, measured by
// tools/pintu-twins.py), one picked by the seed among those that fit the grid; none fits: the built-in list's. A place's
// and an errand's come from games.json's pintu row `pics` (rules/board-pics.mjs). The board is cut from the picture's `win`
// (windowOf: a square, `[left, top, side]` in its heights), else from its middle square.
import { mountPure } from './mount.js';
import { starsFor } from './kit/incense.js';

/* Its own stylesheet, fetched by the module itself (as 气走经脉's and 守家's are): a page loaded before this board
   existed, or one that never links pintu.css, still draws the grid and the picture (Hanli 10-27: 「图看不到了」 —
   a page open from before the install showed the tiles unstyled). Nothing in node. */
export function ensureCss(doc = globalThis.document) {
  if (!doc?.head || doc.getElementById('g-pintu-css') || doc.querySelector('link[href$="games/pintu.css"]')) return;
  const l = doc.createElement('link');
  l.id = 'g-pintu-css'; l.rel = 'stylesheet'; l.href = new URL('./pintu.css', import.meta.url).href;
  doc.head.appendChild(l);
}
ensureCss();

export const meta = {
  id: 'pintu',
  sounds: ['pick', 'move', 'turn', 'nope'], // what it names (games/kit/audio/sounds.json; tests/game-sound.test.mjs)
  name: { zh: '拼图', en: 'Jigsaw' },
  how: {
    zh: '点一块，再点另一块，两块对调；块块归位，图就拼回来了。',
    en: 'Tap a piece, then another: they trade places. Put every piece back and the picture is whole.',
  },
  keys: {
    w: { g: 'cur', dir: 'up' }, a: { g: 'cur', dir: 'left' }, s: { g: 'cur', dir: 'down' }, d: { g: 'cur', dir: 'right' },
    ArrowUp: { g: 'cur', dir: 'up' }, ArrowLeft: { g: 'cur', dir: 'left' }, ArrowDown: { g: 'cur', dir: 'down' }, ArrowRight: { g: 'cur', dir: 'right' },
    Enter: { g: 'take' }, ' ': { g: 'take' }, r: { g: 'turn' }, Escape: { g: 'unpick', pass: true },
  },
  ask: (state) => (state && !state.won && !state.out ? 'hint' : null),
  askStep: true, // its ask lights the piece to move (games/nudge.js: 「点 ? 看下一步」)
  restart: (state) => Boolean(state && !state.won && (state.moves > 0 || state.sel != null)), // the incense out (`out`) included: moves > 0
};

/** A deal with no level of its own (the 游戏厅's whole-row chip): 3×3, every piece out. */
const PLAIN = { n: 3, swaps: 'all' };

/** The built-in pictures (worlds/jiuding/art: the book's own paintings, nothing painted for this board), for a board whose
    deal brings none that fits its grid. 沉鼎山 (setpiece/chendingshan) left 2026-12-12: its sky and paper twin at 3×3. */
export const PICS = [
  { src: 'worlds/jiuding/art/places/waimen.webp', a: 1.5, most: 5 },
  { src: 'worlds/jiuding/art/places/zhengdian.webp', a: 1.5 },
  // the ink map is the hardest face (pale, alike all over): only from 4×4 up
  { src: 'worlds/jiuding/art/map/jiuzhou-ink.webp', a: 1536 / 1126, from: 4 },
];

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

function hash(str) {
  let h = 2166136261;
  for (const c of String(str)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h;
}
/* A small seeded generator (mulberry32): the same seed deals the same board. */
function rng(seed) {
  let a = hash(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const okPath = (p) => typeof p === 'string' && /^[\w./-]+$/.test(p) && !p.split('/').includes('..') && p.startsWith('worlds/');
/* A picture cut at side `n`: not below its `from`, not past its `most`. */
const cutsAt = (n) => (p) => !(Number(p.from) > n) && !(Number(p.most) < n);
/** The pictures a deal may show at side `n`: the deal's that fit, else the built-in list's that fit, else the whole list. */
export function picsOf(deal, n) {
  const list = (Array.isArray(deal?.pics) ? deal.pics : [])
    .map((p) => (typeof p === 'string' ? { src: p, a: 1.5 } : p))
    .filter((p) => p && okPath(p.src) && Number(p.a) > 0);
  const own = list.filter(cutsAt(n)), plain = PICS.filter(cutsAt(n));
  return own.length ? own : plain.length ? plain : PICS;
}

/* Every piece off its place, in one ring (Sattolo's shuffle, seeded): each trade puts one piece home, n² − 1 trades. */
function ring(n2, rand) {
  const ids = [...Array(n2).keys()];
  for (let i = n2 - 1; i > 0; i--) {
    const j = Math.floor(rand() * i);
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}
/* `k` disjoint pairs traded: 2k pieces out, k taps-pairs to mend. */
function pairs(n2, k, rand) {
  const ids = [...Array(n2).keys()], free = [...ids];
  for (let p = 0; p < k && free.length >= 2; p++) {
    const a = free.splice(Math.floor(rand() * free.length), 1)[0];
    const b = free.splice(Math.floor(rand() * free.length), 1)[0];
    [ids[a], ids[b]] = [ids[b], ids[a]];
  }
  return ids;
}
/* The quarter turns the i-th turned piece lies at: 1, 2, 3, 1, … — three taps, two, one, three … to stand it upright. */
const turnOf = (i) => 1 + (i % 3);

/** A level's fields as the board plays them (`n` 3–6; else the plain 3×3). */
export function shapeOf(deal = {}) {
  const n = Number(deal?.n);
  if (!(Number.isInteger(n) && n >= 3 && n <= 6)) return { ...PLAIN, turned: 0, peek: 0, par: 0 };
  const n2 = n * n, swaps = deal.swaps === 'all' ? 'all' : Math.max(1, Math.min(Math.floor(n2 / 2), Number(deal.swaps) || 1));
  const int = (v, top) => (Number.isInteger(v) && v > 0 ? Math.min(v, top) : 0);
  return { n, swaps, turned: int(deal.turned, n2), peek: int(deal.peek, 60), par: int(deal.par, 10000) };
}
/** The fewest moves every deal of a level asks: its trades (a ring's n² − 1, else one a pair) and its quarter turns. */
export function fewestOf(deal) {
  const L = shapeOf(deal);
  const trades = L.swaps === 'all' ? L.n * L.n - 1 : L.swaps;
  let taps = 0;
  for (let i = 0; i < L.turned; i++) taps += (4 - turnOf(i)) % 4;
  return trades + taps;
}

export function newGame(seed = '', level = 1, deal = {}) {
  const L = shapeOf(deal), n2 = L.n * L.n, rand = rng(`pintu|${seed}`);
  const pics = picsOf(deal, L.n), pic = pics[hash(seed) % pics.length];
  const ids = L.swaps === 'all' ? ring(n2, rand) : pairs(n2, L.swaps, rand);
  // The turned pieces: `turned` of them, picked by the seed, lying a quarter, a half, three quarters, a quarter … off.
  const at = [...Array(n2).keys()];
  for (let i = n2 - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [at[i], at[j]] = [at[j], at[i]]; }
  const r = new Map(at.slice(0, L.turned).map((k, i) => [k, turnOf(i)]));
  const tiles = ids.map((id, k) => ({ id, r: r.get(k) ?? 0 }));
  const look = L.peek ? { peek: L.peek * 1000, look: L.peek * 1000, live: true } : {};
  return { level, n: L.n, turns: L.turned > 0, pic, deal: tiles, tiles, sel: null, cur: 0, moves: 0, won: false, help: 0, hint: null,
    ...(L.par ? { par: L.par } : {}), ...look };
}

/** The clock, while the picture beside the board still shows (`look`, ms left of `peek`): then it is put away. */
export function tick(state, ms) {
  if (!state?.look || state.won) return state;
  const look = Math.max(0, state.look - ms);
  return { ...state, look, live: look > 0 };
}

const home = (s) => s.tiles.every((t, i) => t.id === i && t.r === 0);

/** The fewest moves left: a trade puts one piece home per cycle step (n − cycles), each quarter turn a move. */
export function least(state) {
  const at = state.tiles.map((t) => t.id), seen = new Set();
  let swaps = 0;
  for (let i = 0; i < at.length; i++) {
    if (seen.has(i)) continue;
    let len = 0;
    for (let j = i; !seen.has(j); j = at[j]) { seen.add(j); len++; }
    swaps += len - 1;
  }
  return swaps + state.tiles.reduce((m, t) => m + (4 - t.r) % 4, 0);
}

/* After a move: whole, or — under a par — a win's stars, or the incense out at the par unwon (`out`: only 重来 plays on). */
function settle(next) {
  const won = home(next);
  const par = next.par ? (won ? { stars: starsFor(next.moves, next.par) } : next.moves >= next.par ? { out: true, sel: null, hint: null } : {}) : {};
  return { state: { ...next, won, ...(won ? { sel: null, hint: null, live: false } : {}), ...par }, won };
}

/* A tap on the piece at `i`: pick it, put it back, or trade it with the one picked. */
function take(state, i) {
  if (state.sel == null) return { state: { ...state, sel: i, cur: i }, won: false };
  if (state.sel === i) return { state: { ...state, sel: null, cur: i }, won: false };
  const tiles = [...state.tiles];
  [tiles[state.sel], tiles[i]] = [tiles[i], tiles[state.sel]];
  return settle({ ...state, tiles, sel: null, cur: i, moves: state.moves + 1, hint: null });
}

function turn(state) {
  if (!state.turns || state.sel == null) return { state: { ...state, refused: true }, won: false };
  const tiles = state.tiles.map((t, i) => (i === state.sel ? { ...t, r: (t.r + 1) % 4 } : t));
  return settle({ ...state, tiles, moves: state.moves + 1, hint: null });
}

/* 问询: the goal and the rule, then one piece lit, and where it goes or that it wants turning. */
function ask(state) {
  if (!state.help) return { ...state, help: 1 };
  const i = state.tiles.findIndex((t, k) => t.id !== k);
  if (i >= 0) {
    const from = state.tiles.findIndex((t) => t.id === i);
    return { ...state, help: 2, hint: { from, to: i }, sel: from, cur: from };
  }
  const k = state.tiles.findIndex((t) => t.r !== 0);
  return k < 0 ? state : { ...state, help: 2, hint: { turn: k }, sel: k, cur: k };
}

/* 重来: the same deal as it was laid, the picture shown again for its seconds, the incense lit again. */
function restart(state) {
  if (!meta.restart(state)) return state;
  const { out, ...rest } = state;
  return { ...rest, tiles: state.deal, sel: null, cur: 0, moves: 0, won: false, hint: null, ...(state.peek ? { look: state.peek, live: true } : {}) };
}

export function act(state, data = {}) {
  if (!state || state.won) return { state, won: false };
  if (state.out && data.g !== 'restart') return { state, won: false }; // the incense is out: 重来, nothing else
  const s = state.refused ? { ...state, refused: false } : state;
  const g = data.g, n2 = s.n * s.n;
  if (g === 'tile') {
    const i = Number(data.i);
    return Number.isInteger(i) && i >= 0 && i < n2 ? take(s, i) : { state: s, won: false };
  }
  if (g === 'take') return take(s, s.cur ?? 0);
  if (g === 'turn') return turn(s);
  if (g === 'hint') return { state: ask(s), won: false };
  if (g === 'restart') return { state: restart(s), won: false };
  if (g === 'unpick') return { state: { ...s, sel: null }, won: false };
  if (g === 'cur') {
    const d = DIRS[data.dir];
    if (!d) return { state: s, won: false };
    const x = Math.min(s.n - 1, Math.max(0, (s.cur % s.n) + d[0])), y = Math.min(s.n - 1, Math.max(0, Math.floor(s.cur / s.n) + d[1]));
    return { state: { ...s, cur: y * s.n + x, kb: true }, won: false };
  }
  return { state: s, won: false };
}

const T = {
  zh: { moves: '步数', pick: '点一块', then: '再点一块对调', turn: '转 ↻', look: '原图', won: '拼回来了 · {n} 步',
    rule: '把每块换回原位：点一块，再点另一块，两块就对调。', ruleTurn: '有的块是歪的：选中它，点「转 ↻」。',
    more: '再点 ? 亮出下一块。', hint: '亮着的这块，该去虚线框那里。', hintTurn: '亮着的这块位置对了，转正它。',
    keys: { desk: '方向键/WASD 移动 · 空格 选/换 · R 转', touch: '' }, refused: '先点一块，再转。',
    incense: '一炷香 · 还剩 {n} 步', out: '香灭了。重来一局。', again: '重来', peek: '还看 {n} 秒', gone: '原图收起了' },
  en: { moves: 'Moves', pick: 'Tap a piece', then: 'now tap another to trade', turn: 'Turn ↻', look: 'Picture', won: 'Whole again · {n} moves',
    rule: 'Put every piece home: tap one, then another, and the two trade places.', ruleTurn: 'Some pieces lie turned: pick one, tap “Turn ↻”.',
    more: 'Tap ? again for a next piece.', hint: 'The lit piece belongs in the dashed square.', hintTurn: 'The lit piece is in place; turn it upright.',
    keys: { desk: 'Arrows/WASD move · Space pick/trade · R turn', touch: '' }, refused: 'Pick a piece first, then turn it.',
    incense: 'Incense · {n} moves left', out: 'The incense is out. Start again.', again: 'Start again', peek: '{n} s left', gone: 'Put away' },
};

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** A picture path (from the skill root) as a URL. */
export const picUrl = (p) => (okPath(p) ? new URL(`../../${p}`, import.meta.url).href : '');
const f = (x) => Number(x.toFixed(4));

/** The square of a picture (aspect `a`, width over height) the board is cut from, `[left, top, side]` in the picture's heights:
    its `win` (games.json pintu `pics`, rules/board-pics.mjs) where that lies inside it, else the middle square, as large as fits. */
export function windowOf(pic) {
  const a = Number(pic?.a) || 1.5, w = pic?.win;
  const fits = Array.isArray(w) && w.length === 3 && w.every((x) => Number.isFinite(x) && x >= 0) && w[2] > 0
    && w[0] + w[2] <= a + 1e-9 && w[1] + w[2] <= 1 + 1e-9;
  if (fits) return w;
  const side = Math.min(1, a);
  return [(a - side) / 2, (1 - side) / 2, side];
}

/* Where piece `id` sits in the picture: the background's size and position, cut from the picture's window (windowOf). */
function slice(id, n, pic) {
  const a = Number(pic?.a) || 1.5, [x, y, side] = windowOf(pic);
  const wide = (a / side) * n, tall = n / side; // the whole picture, in pieces
  const col = id % n, row = Math.floor(id / n);
  const ox = (x / side) * n + col, oy = (y / side) * n + row; // the piece's top-left in the picture, in pieces
  const px = wide - 1 > 0 ? ox / (wide - 1) : 0, py = tall - 1 > 0 ? oy / (tall - 1) : 0;
  return `background-size:${f(wide * 100)}% ${f(tall * 100)}%;background-position:${f(px * 100)}% ${f(py * 100)}%`;
}

export function html(state, lang = 'zh') {
  const t = T[lang] || T.zh, n = state.n, url = picUrl(state.pic?.src), pic = state.pic;
  const img = url ? `background-image:url(&quot;${esc(url)}&quot;);` : '';
  const tiles = state.tiles.map((tile, i) => {
    const cls = ['g-pintu-tile', state.sel === i ? 'is-sel' : '', state.kb && state.cur === i && !state.won ? 'is-cur' : '',
      tile.id === i && tile.r === 0 && !state.won ? 'is-home' : '',
      state.hint && (state.hint.from === i || state.hint.turn === i) ? 'is-hint' : '', state.hint?.to === i ? 'is-goal' : ''].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" data-g="tile" data-i="${i}" aria-label="${i + 1}" style="${img}${slice(tile.id, n, pic)};transform:rotate(${tile.r * 90}deg)"${state.won || state.out ? ' disabled' : ''}></button>`;
  }).join('');
  const help = !state.won && state.help
    ? `<div class="g-pintu-help"><p>${esc(t.rule)}${state.turns ? ` ${esc(t.ruleTurn)}` : ''}</p><p>${esc(state.hint ? (state.hint.turn != null ? t.hintTurn : t.hint) : t.more)}</p></div>` : '';
  // Under a par: the incense left beside the moves; out, one line and 重来 (a win's stars are the shell's result line).
  const incense = state.par && !state.won && !state.out ? `<div class="g-pintu-incense">${esc(t.incense.replace('{n}', String(state.par - state.moves)))}</div>` : '';
  const status = state.won
    ? `<div class="g-pintu-won">${esc(t.won.replace('{n}', String(state.moves)))}</div>`
    : state.out
      ? `<div class="g-pintu-out">${esc(t.out)}</div><button type="button" class="g-pintu-again" data-g="restart">${esc(t.again)}</button>`
      : `${incense}<div class="g-pintu-moves${state.refused ? ' is-refused' : ''}">${state.refused ? esc(t.refused) : `${t.moves} ${state.moves} · ${esc(state.sel == null ? t.pick : t.then)}`}</div>`;
  const tools = state.won || state.out ? '' : `<div class="g-pintu-tools">${state.turns ? `<button type="button" class="g-pintu-turn" data-g="turn"${state.sel == null ? ' disabled' : ''}>${esc(t.turn)}</button>` : ''}</div><div class="g-pintu-keys">${esc(t.keys.desk)}</div>`;
  // 过目不忘 (`peek`): the picture beside the board shows for its seconds, counting down, then is put away — back once whole.
  const shown = !state.peek || state.look > 0 || state.won;
  const label = state.peek && !state.won ? (shown ? t.peek.replace('{n}', String(Math.ceil(state.look / 1000))) : t.gone) : t.look;
  const look = url ? `<div class="g-pintu-look${shown ? '' : ' is-gone'}" aria-hidden="true"><div style="${shown ? `${img}${slice(0, 1, pic)}` : ''}"></div><span>${esc(label)}</span></div>` : '';
  return `<div class="g-pintu${state.won ? ' is-won' : ''}${state.out ? ' is-out' : ''}"><div class="g-pintu-row"><div class="g-pintu-board" style="grid-template-columns:repeat(${n},1fr);grid-template-rows:repeat(${n},1fr)">${tiles}</div>${look}</div>${help}${status}${tools}</div>`;
}

/** What a step sounded (games/kit/heard.js): a piece picked or put back (pick), two traded (move), one turned (turn),
    a turn with nothing picked (nope). */
export function sounds(b, a) {
  if (!b || !a) return [];
  if (a.refused && !b.refused) return ['nope'];
  if ((a.moves ?? 0) > (b.moves ?? 0)) return a.tiles.some((x, i) => x.id !== b.tiles[i].id) ? ['move'] : ['turn'];
  return a.sel !== b.sel ? ['pick'] : [];
}

/* ── Standalone: the mount contract (games/mount.js). ── */
export const mount = mountPure({ meta, newGame, act, tick, html, sounds });
