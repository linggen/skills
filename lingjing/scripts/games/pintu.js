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
//   fade    moves the picture beside the board lasts as he works: it pales at each move and is gone at the `fade`-th (石室四壁,
//           五:159 — 「刻痕，极浅，极细」: the story board's own; back once whole, 重来 shows it again)
//   hue     'wuse': no picture — a cloth of five colours run into one another (三:285 「五种碎布头，拼成的一块抹布」, I Love Hue's
//           board): the four corners are pinned and never move; the rest are put back by their shade alone, no picture beside it
//   shards · nails  锔 (games/pintu-mend.js): the picture lies in `shards` pieces of a broken bowl; once whole, `nails` 锔钉 — the
//           fewest that can — must hold every crack, each on a point where squares meet (the book's last scene, OUTLINE 171)
// So every deal of a level asks the same fewest moves (fewestOf), whatever its seed. No `n`: 3×3, every piece out.
// The picture: the deal's `pics` (paths from the skill root, `{src, a, win?, from?, most?}` with a = width ÷ height, or a bare
// path at 3:2; `from` · `most`: the least and the largest grid it is cut at — past `most` its tiles twin, measured by
// tools/pintu-twins.py), one picked by the seed among those that fit the grid; none fits: the built-in list's. A place's
// and an errand's come from games.json's pintu row `pics` (rules/board-pics.mjs). The board is cut from the picture's `win`
// (windowOf: a square, `[left, top, side]` in its heights), else from its middle square.
import { mountPure } from './mount.js';
import { starsWon } from './kit/incense.js';
import { heldOf, mended, mendOf, nailsLeft, nextNail } from './pintu-mend.js';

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

/** The squares pinned in place (a cloth's four corners: `hue`), never dealt out and never moved. */
export const pinsOf = (L) => (L.hue ? [0, L.n - 1, L.n * (L.n - 1), L.n * L.n - 1] : []);
const freeOf = (L) => { const pins = new Set(pinsOf(L)); return [...Array(L.n * L.n).keys()].filter((k) => !pins.has(k)); };
/* Every free piece off its place, in one ring (Sattolo's shuffle, seeded): each trade puts one piece home, free − 1 trades. */
function ring(n2, free, rand) {
  const ids = [...Array(n2).keys()], at = [...free];
  for (let i = at.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * i);
    [at[i], at[j]] = [at[j], at[i]];
  }
  free.forEach((k, i) => { ids[k] = at[i]; });
  return ids;
}
/* `k` disjoint pairs of free pieces traded: 2k pieces out, one trade a pair. */
function pairs(n2, free, k, rand) {
  const ids = [...Array(n2).keys()], left = [...free];
  for (let p = 0; p < k && left.length >= 2; p++) {
    const a = left.splice(Math.floor(rand() * left.length), 1)[0];
    const b = left.splice(Math.floor(rand() * left.length), 1)[0];
    [ids[a], ids[b]] = [ids[b], ids[a]];
  }
  return ids;
}
/* The quarter turns the i-th turned piece lies at: 1, 2, 3, 1, … — three taps, two, one, three … to stand it upright. */
const turnOf = (i) => 1 + (i % 3);

/* The cloths `hue` names: four corners and the middle (三:285, the 五行's five colours as cloth scraps — 青 · 白 · 黑 · 赤 at the
   corners, 黄 in the middle; set so no two squares of a 4×4 cloth are under 13 of 255 apart). */
const CLOTHS = { wuse: { corners: ['#3d7a74', '#ece3cc', '#34302c', '#b8432c'], mid: '#dca437', w: 0.6 } };

/** A level's fields as the board plays them (`n` 3–6; else the plain 3×3). */
export function shapeOf(deal = {}) {
  const n = Number(deal?.n);
  const none = { turned: 0, peek: 0, par: 0, fade: 0, hue: null, shards: 0, nails: 0 };
  if (!(Number.isInteger(n) && n >= 3 && n <= 6)) return { ...PLAIN, ...none };
  const hue = Object.hasOwn(CLOTHS, deal.hue ?? '') ? deal.hue : null;
  const n2 = n * n, room = n2 - (hue ? 4 : 0);
  const swaps = deal.swaps === 'all' ? 'all' : Math.max(1, Math.min(Math.floor(room / 2), Number(deal.swaps) || 1));
  const int = (v, top) => (Number.isInteger(v) && v > 0 ? Math.min(v, top) : 0);
  const shards = hue ? 0 : int(deal.shards, 12);
  // 锔 needs at least two shards, and a cloth has no picture to fade or turn
  return { n, swaps, turned: hue ? 0 : int(deal.turned, n2), peek: int(deal.peek, 60), par: int(deal.par, 10000), fade: hue ? 0 : int(deal.fade, 400),
    hue, shards: shards >= 2 ? shards : 0, nails: shards >= 2 ? int(deal.nails, 30) : 0 };
}
/** The fewest moves every deal of a level asks: its trades (a ring's free − 1, else one a pair), its quarter turns, its nails. */
export function fewestOf(deal) {
  const L = shapeOf(deal);
  const trades = L.swaps === 'all' ? freeOf(L).length - 1 : L.swaps;
  let taps = 0;
  for (let i = 0; i < L.turned; i++) taps += (4 - turnOf(i)) % 4;
  return trades + taps + L.nails;
}
/** The pressure of a level (tools/series-grade.mjs `pieces`, the series' score): the pieces to set right — out of place and turned —
    twice that where the picture is put away (`peek`) and a quarter more where it fades as he works (`fade`), and ten for each 锔钉
    (where each goes is reckoned across every crack). A cloth's pieces count as a picture's: its pinned corners stand for the picture. */
export function piecesOf(level) {
  const L = shapeOf(level);
  const out = L.swaps === 'all' ? freeOf(L).length : 2 * L.swaps;
  return (out + L.turned) * (L.peek ? 2 : L.fade ? 1.25 : 1) + 10 * L.nails;
}

export function newGame(seed = '', level = 1, deal = {}) {
  const L = shapeOf(deal), n2 = L.n * L.n, rand = rng(`pintu|${seed}`);
  const pics = L.hue ? [] : picsOf(deal, L.n), pic = L.hue ? null : pics[hash(seed) % pics.length];
  const free = freeOf(L), ids = L.swaps === 'all' ? ring(n2, free, rand) : pairs(n2, free, L.swaps, rand);
  // The turned pieces: `turned` of them, picked by the seed, lying a quarter, a half, three quarters, a quarter … off.
  const at = [...Array(n2).keys()];
  for (let i = n2 - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [at[i], at[j]] = [at[j], at[i]]; }
  const r = new Map(at.slice(0, L.turned).map((k, i) => [k, turnOf(i)]));
  const tiles = ids.map((id, k) => ({ id, r: r.get(k) ?? 0 }));
  const look = L.peek ? { peek: L.peek * 1000, look: L.peek * 1000, live: true } : {};
  // 锔: the bowl's shards, seeded apart from the pieces, tried until the fewest nails are the level's (games/pintu-mend.js)
  const mend = L.shards ? { mend: mendOf(L.n, L.shards, L.nails, (k) => rng(`pintu-mend|${seed}|${k}`)), put: [] } : {};
  return { level, n: L.n, turns: L.turned > 0, pic, deal: tiles, tiles, sel: null, cur: 0, moves: 0, won: false, help: 0, hint: null,
    ...(L.par ? { par: L.par } : {}), ...look, ...(L.fade ? { fade: L.fade } : {}), ...(L.hue ? { hue: L.hue, pins: pinsOf(L) } : {}), ...mend };
}

/** The clock, while the picture beside the board still shows (`look`, ms left of `peek`): then it is put away. */
export function tick(state, ms) {
  if (!state?.look || state.won) return state;
  const look = Math.max(0, state.look - ms);
  return { ...state, look, live: look > 0 };
}

const home = (s) => s.tiles.every((t, i) => t.id === i && t.r === 0);

/** The fewest moves left: a trade puts one piece home per cycle step (n − cycles), each quarter turn a move, each nail to put
    or take back (锔). */
export function least(state) {
  const at = state.tiles.map((t) => t.id), seen = new Set();
  let swaps = 0;
  for (let i = 0; i < at.length; i++) {
    if (seen.has(i)) continue;
    let len = 0;
    for (let j = i; !seen.has(j); j = at[j]) { seen.add(j); len++; }
    swaps += len - 1;
  }
  return swaps + state.tiles.reduce((m, t) => m + (4 - t.r) % 4, 0) + (state.mend ? nailsLeft(state.mend, state.put) : 0);
}

/* After a move: whole — and, under 锔, every crack held; whole with a crack left, the nails' turn (`mending`) — or, under a par,
   a win's stars, or the incense out at the par unwon (`out`: only 重来 plays on). */
function settle(next) {
  const whole = home(next), won = whole && (!next.mend || mended(next.mend, next.put));
  if (whole && !won) next = { ...next, mending: true, sel: null };
  const par = next.par ? (won ? { stars: starsWon(next.moves, next.par, next.asked) } : next.moves >= next.par ? { out: true, sel: null, hint: null } : {}) : {};
  return { state: { ...next, won, ...(won ? { sel: null, hint: null, live: false, mending: false } : {}), ...par }, won };
}

/* A tap on the piece at `i`: pick it, put it back, or trade it with the one picked. A pinned square (a cloth's corner) never moves. */
function take(state, i) {
  if (state.mending) return { state, won: false }; // the nails' turn: the pieces lie still
  if (state.pins?.includes(i)) return { state: { ...state, refused: true }, won: false };
  if (state.sel == null) return { state: { ...state, sel: i, cur: i }, won: false };
  if (state.sel === i) return { state: { ...state, sel: null, cur: i }, won: false };
  const tiles = [...state.tiles];
  [tiles[state.sel], tiles[i]] = [tiles[i], tiles[state.sel]];
  return settle({ ...state, tiles, sel: null, cur: i, moves: state.moves + 1, hint: null });
}

/* 锔: a tap on a point puts a nail there, or takes back the one there; none left, a new one is refused. A point no crack runs
   through takes none. */
function nail(state, p) {
  const { mend, put } = state;
  if (!(Number.isInteger(p) && mend.pts[p])) return { state: { ...state, refused: true }, won: false };
  const has = put.includes(p);
  if (!has && put.length >= mend.nails) return { state: { ...state, refused: 'nails' }, won: false };
  return settle({ ...state, put: has ? put.filter((x) => x !== p) : [...put, p], pcur: p, moves: state.moves + 1, hint: null });
}

function turn(state) {
  if (!state.turns || state.sel == null || state.mending) return { state: { ...state, refused: true }, won: false };
  const tiles = state.tiles.map((t, i) => (i === state.sel ? { ...t, r: (t.r + 1) % 4 } : t));
  return settle({ ...state, tiles, moves: state.moves + 1, hint: null });
}

/* 问询: the goal and the rule, then one piece lit, and where it goes or that it wants turning — or, the nails' turn, the point
   to nail or the nail to take back. */
function ask(state) {
  if (!state.help) return { ...state, help: 1 };
  if (state.mending) {
    const next = nextNail(state.mend, state.put);
    return next ? { ...state, help: 2, hint: next, pcur: next.put ?? next.take, asked: true } : state;
  }
  const i = state.tiles.findIndex((t, k) => t.id !== k);
  if (i >= 0) {
    const from = state.tiles.findIndex((t) => t.id === i);
    return { ...state, help: 2, hint: { from, to: i }, sel: from, cur: from, asked: true };
  }
  const k = state.tiles.findIndex((t) => t.r !== 0);
  return k < 0 ? state : { ...state, help: 2, hint: { turn: k }, sel: k, cur: k, asked: true };
}

/* 重来: the same deal as it was laid, the picture shown again for its seconds, the incense lit again. */
function restart(state) {
  if (!meta.restart(state)) return state;
  const { out, mending, ...rest } = state;
  return { ...rest, tiles: state.deal, sel: null, cur: 0, moves: 0, won: false, hint: null, ...(state.peek ? { look: state.peek, live: true } : {}),
    ...(state.mend ? { put: [] } : {}) };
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
  if (g === 'nail') return s.mending ? nail(s, Number(data.p)) : { state: s, won: false };
  if (g === 'take') return s.mending ? nail(s, s.pcur ?? firstPoint(s)) : take(s, s.cur ?? 0);
  if (g === 'turn') return turn(s);
  if (g === 'hint') return { state: ask(s), won: false };
  if (g === 'restart') return { state: restart(s), won: false };
  if (g === 'unpick') return { state: { ...s, sel: null }, won: false };
  if (g === 'cur' && s.mending) {
    const d = DIRS[data.dir], m = s.n - 1, p = s.pcur ?? firstPoint(s);
    if (!d) return { state: s, won: false };
    const x = Math.min(m - 1, Math.max(0, (p % m) + d[0])), y = Math.min(m - 1, Math.max(0, Math.floor(p / m) + d[1]));
    return { state: { ...s, pcur: y * m + x, kb: true }, won: false };
  }
  if (g === 'cur') {
    const d = DIRS[data.dir];
    if (!d) return { state: s, won: false };
    const x = Math.min(s.n - 1, Math.max(0, (s.cur % s.n) + d[0])), y = Math.min(s.n - 1, Math.max(0, Math.floor(s.cur / s.n) + d[1]));
    return { state: { ...s, cur: y * s.n + x, kb: true }, won: false };
  }
  return { state: s, won: false };
}

const firstPoint = (s) => Math.max(0, s.mend.pts.findIndex(Boolean));

const T = {
  zh: { moves: '步数', pick: '点一块', then: '再点一块对调', turn: '转 ↻', look: '原图', won: '拼回来了 · {n} 步',
    rule: '把每块换回原位：点一块，再点另一块，两块就对调。', ruleTurn: '有的块是歪的：选中它，点「转 ↻」。',
    more: '再点 ? 亮出下一块。', moreCost: '再点 ? 亮出下一块，少一颗星。', hint: '亮着的这块，该去虚线框那里。', hintTurn: '亮着的这块位置对了，转正它。',
    keys: { desk: '方向键/WASD 移动 · 空格 选/换 · R 转', touch: '' }, refused: '先点一块，再转。',
    incense: '一炷香 · 还剩 {n} 步', askCost: '点 ? 看一步，少一颗星', askPaid: '用过 ?，少一颗星', out: '香灭了。重来一局。', again: '重来', peek: '还看 {n} 秒', gone: '原图收起了',
    fade: '刻痕渐淡 · {n} 步', faded: '刻痕褪尽了', cloth: '五色布',
    ruleHue: '没有图，只有颜色：把布拼顺，一格一格过渡。四角有点的钉死了，不动。', pinned: '这一角钉死了，不动。',
    ruleMend: '图拼好了，缝还在：锔钉钉在缝的交点上，一颗锔住穿过那一点的每一条缝。钉只有 {k} 颗，每条缝都要锔上。',
    hintPut: '在亮着的这一点钉一颗。', hintTake: '亮着的这颗钉得不是地方，点它取下来。',
    mend: '锔钉 剩 {left} 颗 · 缝 {held}/{all} 锔上', mendFirst: '缝还裂着：点缝的交点下锔钉 · {left} 颗',
    hueFirst: '没有图：照四角的颜色，把布拼顺', noNails: '锔钉用完了：点一颗钉过的，取下来。', mended: '锔好了 · {n} 步' },
  en: { moves: 'Moves', pick: 'Tap a piece', then: 'now tap another to trade', turn: 'Turn ↻', look: 'Picture', won: 'Whole again · {n} moves',
    rule: 'Put every piece home: tap one, then another, and the two trade places.', ruleTurn: 'Some pieces lie turned: pick one, tap “Turn ↻”.',
    more: 'Tap ? again for a next piece.', moreCost: 'Tap ? again for a next piece, one star less.', hint: 'The lit piece belongs in the dashed square.', hintTurn: 'The lit piece is in place; turn it upright.',
    keys: { desk: 'Arrows/WASD move · Space pick/trade · R turn', touch: '' }, refused: 'Pick a piece first, then turn it.',
    incense: 'Incense · {n} moves left', askCost: '? shows a move: one star less', askPaid: '? used: one star less', out: 'The incense is out. Start again.', again: 'Start again', peek: '{n} s left', gone: 'Put away',
    fade: 'Fading · {n} moves', faded: 'Faded away', cloth: 'Five colours',
    ruleHue: 'No picture, only colour: make the cloth run smooth, shade by shade. The dotted corners are pinned.', pinned: 'That corner is pinned.',
    ruleMend: 'The picture is whole, the cracks are not: a staple on a point where cracks meet holds every crack through it. Only {k} staples; hold every crack.',
    hintPut: 'Put a staple on the lit point.', hintTake: 'The lit staple is in the wrong place: tap it to take it out.',
    mend: '{left} staples left · {held}/{all} cracks held', mendFirst: 'Still cracked: tap where cracks meet to staple · {left} staples',
    hueFirst: 'No picture: shade the cloth from its corners', noNails: 'No staples left: tap one you put, to take it out.', mended: 'Mended · {n} moves' },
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

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** A cloth square's colour (`hue`): the corners run into one another, the middle colour laid over the centre. */
export function clothColour(hue, n, id) {
  const c = CLOTHS[hue], [tl, tr, bl, br] = c.corners.map(rgbOf), mid = rgbOf(c.mid);
  const x = (id % n) / (n - 1), y = Math.floor(id / n) / (n - 1);
  const w = c.w * Math.max(0, 1 - Math.hypot(x - 0.5, y - 0.5) / Math.SQRT1_2);
  return `rgb(${tl.map((v, k) => {
    const top = v + (tr[k] - v) * x, bot = bl[k] + (br[k] - bl[k]) * x, base = top + (bot - top) * y;
    return Math.round(base + (mid[k] - base) * w);
  }).join(',')})`;
}

/* 锔: the cracks a piece carries (the edges where its home neighbour is another shard), drawn as inset lines that turn with it —
   ink while open, copper once a nail holds them. */
const CRACK = '#2a2118', HELD = '#b8732e';
function crackLines(state, id) {
  const { mend } = state, n = state.n, at = mend.at, s = at[id];
  if (!state._cracks) return '';
  const held = state._held;
  const side = (nb) => (nb == null || at[nb] === s ? null : (held >> state._cracks.get(s < at[nb] ? `${s}|${at[nb]}` : `${at[nb]}|${s}`)) & 1 ? HELD : CRACK);
  const sides = [[id >= n ? id - n : null, '0 3px'], [id % n < n - 1 ? id + 1 : null, '-3px 0'], [id < n * (n - 1) ? id + n : null, '0 -3px'], [id % n > 0 ? id - 1 : null, '3px 0']];
  const lines = sides.map(([nb, off]) => [side(nb), off]).filter(([c]) => c).map(([c, off]) => `inset ${off} 0 ${c}`);
  return lines.length ? `;box-shadow:${lines.join(',')}` : '';
}
/* 锔: the points a nail may go (where a crack runs), over the board; a nail put is a copper staple. */
function nailLayer(state) {
  const { mend, put } = state, m = state.n - 1, hint = state.hint;
  const pts = mend.pts.map((mask, p) => {
    if (!mask) return '';
    const on = put.includes(p), lit = hint && (hint.put === p || hint.take === p);
    const cls = ['g-pintu-pt', on ? 'is-nail' : '', lit ? 'is-hint' : '', state.kb && state.pcur === p ? 'is-cur' : ''].filter(Boolean).join(' ');
    const x = f((((p % m) + 1) / state.n) * 100), y = f(((Math.floor(p / m) + 1) / state.n) * 100);
    return `<button type="button" class="${cls}" data-g="nail" data-p="${p}" aria-label="${p + 1}" style="left:${x}%;top:${y}%"${state.won || state.out ? ' disabled' : ''}><span></span></button>`;
  }).join('');
  return `<div class="g-pintu-nails">${pts}</div>`;
}

function helpOf(state, t) {
  if (state.won || !state.help) return '';
  const rule = state.mending ? t.ruleMend.replace('{k}', String(state.mend.nails)) : state.hue ? t.ruleHue : `${t.rule}${state.turns ? ` ${t.ruleTurn}` : ''}`;
  const h = state.hint;
  const next = !h ? (state.par && !state.asked ? t.moreCost : t.more) : h.put != null ? t.hintPut : h.take != null ? t.hintTake : h.turn != null ? t.hintTurn : t.hint;
  return `<div class="g-pintu-help"><p>${esc(rule)}</p><p>${esc(next)}</p></div>`;
}
function lineOf(state, t) {
  if (state.refused === 'nails') return t.noNails;
  if (state.refused) return state.mending ? t.noNails : state.hue ? t.pinned : t.refused;
  // The first moment of a new rule says it on the board itself: the ? that holds the whole rule is not on every bar.
  if (state.mending && !state.put.length) return t.mendFirst.replace('{left}', String(state.mend.nails));
  if (state.hue && !state.moves && state.sel == null) return t.hueFirst;
  if (state.mending) {
    const all = state.mend.cracks.length, held = heldOf(state.mend, state.put);
    let got = 0;
    for (let k = 0; k < all; k++) got += (held >> k) & 1;
    return t.mend.replace('{left}', String(state.mend.nails - state.put.length)).replace('{held}', String(got)).replace('{all}', String(all));
  }
  return `${t.moves} ${state.moves} · ${state.sel == null ? t.pick : t.then}`;
}
/* The picture beside the board: 过目不忘 (`peek`) shows it for its seconds, then puts it away; 石室四壁 (`fade`) pales it at
   each move till the `fade`-th; whole, it is back. A cloth has none — its pinned corners are its picture. */
function lookOf(state, t, img) {
  if (!img) return '';
  const pic = state.pic, faded = state.fade ? Math.max(0, state.fade - state.moves) : null;
  const shown = state.won || ((!state.peek || state.look > 0) && faded !== 0);
  const label = state.won ? t.look : state.peek ? (shown ? t.peek.replace('{n}', String(Math.ceil(state.look / 1000))) : t.gone)
    : state.fade ? (shown ? t.fade.replace('{n}', String(faded)) : t.faded) : t.look;
  const pale = shown && faded != null && !state.won ? `;opacity:${f(0.15 + (0.85 * faded) / state.fade)}` : '';
  return `<div class="g-pintu-look${shown ? '' : ' is-gone'}" aria-hidden="true"><div style="${shown ? `${img}${slice(0, 1, pic)}${pale}` : ''}"></div><span>${esc(label)}</span></div>`;
}

export function html(state, lang = 'zh') {
  const t = T[lang] || T.zh, n = state.n, url = picUrl(state.pic?.src), pic = state.pic;
  const img = url ? `background-image:url(&quot;${esc(url)}&quot;);` : '';
  // 锔: the cracks' index and what the nails hold, once for the board
  const view = state.mend ? { ...state, _cracks: new Map(state.mend.cracks.map(([a, b], k) => [`${a}|${b}`, k])), _held: heldOf(state.mend, state.put) } : state;
  const still = state.won || state.out || state.mending;
  const tiles = state.tiles.map((tile, i) => {
    const pin = state.pins?.includes(i);
    const cls = ['g-pintu-tile', state.sel === i ? 'is-sel' : '', state.kb && state.cur === i && !still ? 'is-cur' : '',
      tile.id === i && tile.r === 0 && !still ? 'is-home' : '', pin ? 'is-pin' : '',
      state.hint && (state.hint.from === i || state.hint.turn === i) ? 'is-hint' : '', state.hint?.to === i ? 'is-goal' : ''].filter(Boolean).join(' ');
    const face = state.hue ? `background-color:${clothColour(state.hue, n, tile.id)}` : `${img}${slice(tile.id, n, pic)}`;
    const crack = state.mend ? crackLines(view, tile.id) : '';
    return `<button type="button" class="${cls}" data-g="tile" data-i="${i}" aria-label="${i + 1}" style="${face};transform:rotate(${tile.r * 90}deg)${crack}"${still ? ' disabled' : ''}></button>`;
  }).join('');
  const nails = state.mend && (state.mending || state.won) ? nailLayer(state) : '';
  // Under a par: the incense left beside the moves; out, one line and 重来 (a win's stars are the shell's result line).
  const incense = state.par && !state.won && !state.out ? `<div class="g-pintu-incense">${esc(t.incense.replace('{n}', String(state.par - state.moves)))}</div><div class="g-pintu-askcost${state.asked ? ' is-paid' : ''}">${esc(state.asked ? t.askPaid : t.askCost)}</div>` : '';
  const status = state.won
    ? `<div class="g-pintu-won">${esc((state.mend ? t.mended : t.won).replace('{n}', String(state.moves)))}</div>`
    : state.out
      ? `<div class="g-pintu-out">${esc(t.out)}</div><button type="button" class="g-pintu-again" data-g="restart">${esc(t.again)}</button>`
      : `${incense}<div class="g-pintu-moves${state.refused ? ' is-refused' : ''}">${esc(lineOf(state, t))}</div>`;
  const tools = state.won || state.out ? '' : `<div class="g-pintu-tools">${state.turns && !state.mending ? `<button type="button" class="g-pintu-turn" data-g="turn"${state.sel == null ? ' disabled' : ''}>${esc(t.turn)}</button>` : ''}</div><div class="g-pintu-keys">${esc(t.keys.desk)}</div>`;
  const cls = `g-pintu${state.won ? ' is-won' : ''}${state.out ? ' is-out' : ''}${state.mending ? ' is-mend' : ''}${state.hue ? ' is-cloth' : ''}`;
  return `<div class="${cls}"><div class="g-pintu-row"><div class="g-pintu-board" style="grid-template-columns:repeat(${n},1fr);grid-template-rows:repeat(${n},1fr)">${tiles}${nails}</div>${lookOf(state, t, img)}</div>${helpOf(state, t)}${status}${tools}</div>`;
}

/** What a step sounded (games/kit/heard.js): a piece picked or put back (pick), two traded or a nail put or taken (move), one
    turned (turn), a turn with nothing picked, a pinned corner or a nail with none left (nope). */
export function sounds(b, a) {
  if (!b || !a) return [];
  if (a.refused && !b.refused) return ['nope'];
  if ((a.moves ?? 0) > (b.moves ?? 0)) return a.tiles.some((x, i) => x.id !== b.tiles[i].id) || a.put !== b.put ? ['move'] : ['turn'];
  return a.sel !== b.sel ? ['pick'] : [];
}

/* ── Standalone: the mount contract (games/mount.js). ── */
export const mount = mountPure({ meta, newGame, act, tick, html, sounds });
