// 华容道 — a 4 wide × 5 tall sliding-block puzzle; tap-only (or WASD / arrows).
// The 2×2 block must reach the exit at the bottom middle (x 1–2, y 3–4) — the exit's place is the kit's rule.
// Pure module: newGame/html/act never touch document or window; `mount` (games/mount.js's contract) resolves
// the level first, then plays the pure board.
//
// 问询 on this board is the board's own (`meta.ask`, cards.js): the first tap says the goal and the one rule, each
// tap after lights one good next move (the shortest way out from the board as it stands, `solve`) — never the
// scenery (Hanli 10-27, 晒经: 「这个怎么玩, 有点难, 第一次玩华容道」). 重来 (`meta.restart`, the shell's ↺) lays the
// same deal again at 0 moves (「能否加一个重来的按钮」).
//
// Levels are data. A level (all keys optional but `id`; a missing one falls back to the built-in `mijing`'s):
//   id        string
//   name      {zh, en}                    the level's title (a host's bar reads it; meta.name is mijing's)
//   how       {zh: {desk, touch}, en: …}   the how-to (likewise; meta.how is mijing's)
//   layouts   {1: [grid, …], 2: […], 3: […]}  by difficulty (newGame's `level`); a grid is 20 chars, rows
//                                         top→bottom, same letter = one block, Y = the 2×2, '.' = empty
//   start     {zh, en}                    a line under the board until the first move (mijing: none)
//   win       {zh, en}                    the line on a win; `{n}` = the moves taken
//   you       {zh, en}                    the 2×2 block's label
//   labels    {v|h|s: {zh, en} | [{zh, en}, …]}  what the small blocks are, by kind (v 1×2, h 2×1, s 1×1);
//                                         a list is handed out in reading order (top→bottom, left→right
//                                         of the dealt grid) — one person each in a crowd
//   exit      {zh, en}                    the exit's name ("the back of the crowd")
//   art       {k, v, h, s, floor}         image paths: relative to this module's art dir (games/huarong/), or
//                                         from the skill root when they start `worlds/jiuding/art/games/`
// Where a level comes from (levelFor / pickLevel): `data.levels[0]` (a deal, as Look hands it), else the
// games.json rows with id `huarong`, by `data.level` (a level id), else `mijing`. The `level` number stays
// the difficulty. Optimal move counts of every layout are asserted in tests/game-huarong.test.mjs.
//
// A level of the 华容道 series (games.json `series.huarong`, its `knob` laid on the deal by rules/series.mjs knobDeal) comes
// as fields of the deal, not as a level: `grid` (one layout), its look (`you` · `labels` · `exit` · `art`, as above; none:
// mijing's rock) and `par` — 一炷香, the moves the incense lasts (parOf: none on a first-meeting level). With a par the
// board counts down; at the par unwon the incense is out and only 重来 plays on; a win gets stars by its moves (starsFor).
// A story board's own level has no par: it plays and pays as it always did.
import { mountPure } from './mount.js';

// Rows top→bottom, 20 chars; same letter = one block, Y = the 2×2, '.' = empty.
// 0 is a first meeting (练气零层 in the 华容道 series, games.json `series.huarong`): 小满 straight above the exit. Every layout
// is a level of that series, graded by its fewest moves (tools/series-grade.mjs `moves`).
const LAYOUTS = {
  0: ['ABBCDYYEFYYGH..IHJKI', 'CCABDYYEFYYGH..IHJKI'], // 10 · 10
  1: ['GDHIBDEEB.YYACYYACF.', 'IFC.EECBYYGBYYADH.AD', 'A.EEA.FBYYCBYYCDIGHD'], // 12 · 15 · 19
  2: ['FEEHAYYBAYYBDC.GDC.I', 'IGEEBYYCBYYCH.DA.FDA', 'EEGDFYYDHYYIB.CAB.CA'], // 29 · 32 · 40
  3: ['YYDDYYG.IB.AHBCAEECF', 'YYFAYYHA.DDB.CCBGIEE', 'CYYDCYYDAEE.A.IBGFHB'], // 63 · 88 · 115
};

export const layouts = LAYOUTS;

/** The built-in level: escape the 秘境 (Painted by FLUX, tools/paint-huarong-flux.py, 2026-10-20). */
export const MIJING = {
  id: 'mijing',
  name: { zh: '华容道', en: 'Huarong Pass' },
  how: {
    zh: { desk: '把小满（最大那块）挪到出口。每块只能滑进空格：点它，再点箭头。', touch: '把小满（最大那块）挪到出口。每块只能滑进空格：点它，再点箭头。' },
    en: { desk: 'Get Xiaoman (the big block) out the exit. A block slides only into empty squares: tap it, then an arrow.', touch: 'Get Xiaoman (the big block) out the exit. A block slides only into empty squares: tap it, then an arrow.' },
  },
  layouts: LAYOUTS,
  win: { zh: '挤出来了 · {n} 步', en: 'Squeezed out · {n} moves' },
  you: { zh: '你', en: 'You' },
  labels: { v: { zh: '岩', en: '' }, h: { zh: '藤', en: '' }, s: { zh: '石', en: '' } },
  exit: { zh: '出口', en: 'Exit' },
  art: { k: 'k.webp', v: 'v.webp', h: 'h.webp', s: 's.webp', floor: 'floor.webp' },
};

export const meta = {
  id: 'huarong',
  sounds: ['pick', 'move'], // what it names (games/kit/audio/sounds.json; tests/game-sound.test.mjs)
  name: MIJING.name,
  how: MIJING.how,
  // WASD and the arrow keys slide the picked block (Hanli 2026-10-20: 「可以用wsad触发移动吗」).
  // Q / E pick the block before / after in reading order, Esc puts it back (小满 moves again) — keyboard-only play
  // (Hanli 10-27). `pass`: a key that would change nothing goes on to the page (Esc with nothing picked closes as ever).
  keys: {
    w: { g: 'move', dir: 'up' }, a: { g: 'move', dir: 'left' }, s: { g: 'move', dir: 'down' }, d: { g: 'move', dir: 'right' },
    ArrowUp: { g: 'move', dir: 'up' }, ArrowLeft: { g: 'move', dir: 'left' }, ArrowDown: { g: 'move', dir: 'down' }, ArrowRight: { g: 'move', dir: 'right' },
    q: { g: 'cycle', step: -1 }, e: { g: 'cycle', step: 1 }, Escape: { g: 'unpick', pass: true },
  },
  // The card's 问询 is this board's tap (cards.js): how to play, then a next move — not lore.
  ask: (state) => (state && !state.won && !state.out ? 'hint' : null),
  // …and its ask lights a next move (games/nudge.js: the ? is pointed at as 「看下一步」, not 「看玩法」).
  askStep: true,
  // The shell's ↺ (shell.js restartHtml): this board can start over, once a move has been made.
  restart: (state) => Boolean(state && !state.won && (state.moves > 0 || state.sel != null)), // the incense out (`out`) included: moves > 0
};

/* 一炷香 and its stars (games/kit/incense.js, shared with 拼图): games.json's `par` on every series level graded past 练气零层 is
   parOf(its fewest moves, the series' `score`, tools/series-grade.mjs `moves`) (tests/game-huarong.test.mjs). */
import { parOf, starsFor } from './kit/incense.js';
export { parOf, starsFor };
/* 问询 costs a star (Hanli 2026-12-13 「华容道那几个都按你建议」, row 9VUVBzQd9P; review huarong.md § 6.2): once a 问询 has lit a move
   (`asked`), a win under a par gets one star fewer, never under one. The first tap (the goal and the rule) is free; 重来 keeps the
   mark (a lit way out, then a fresh start, is still a lit way out). A board without a par (练气零层's first meetings, the story's
   boards) has no stars to lose: its 问询 stays free, and says nothing of a cost. 拼图's 问询 is its own (games/pintu.js), unchanged. */
export const ASK_COST = 1;
export const starsWon = (moves, par, asked = false) => Math.max(1, starsFor(moves, par) - (asked ? ASK_COST : 0));

const W = 4, H = 5;
const SIZE = { k: [2, 2], v: [1, 2], h: [2, 1], s: [1, 1] };
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const ARROW = { up: '↑', left: '←', down: '↓', right: '→' };

/* ── The rules a board may add (phase 2; the review § 4.2: one new thing a phase, each a level's `rules`, the series' elements) ──
   In the grid: a lowercase letter is a block that never moves (`fix`, 不动的块: 祁长松 on the 石坎); `Z` a second person to bring
   out (`two`): he leaves by the exit's mouth, and 小满 is out only after him; `X` the broken beam (`beam`, 断梁): it moves only
   while 小满 stands against it (九:397 「小满一个人撑了起来」). On the deal: `door` — the exit up, left or right (down: none);
   `ice` — a block pushed slides on until it meets something; `tide` — every `tide` moves the water takes the bottom row (two at
   most), a block in the water is stuck there, and 小满 under it is the end (only 重来). THE ONE PLACE a move is decided:
   `moveOf` (one step of the board, every rule), read by the page, its 问询 (`solve`), the bot (bots/huarong.js), the grader
   (`fewestOf`, tools/series-grade.mjs) and the search (tools/huarong-search.mjs).
   `lift` (撑梁, 古九 瓦砾's story board, Hanli 2026-12-13 「华容道那几个都按你建议」 — review huarong.md § 4.1 · § 6.1): the grid's
   `X` is a 2×2 broken beam lying on 老胡 (九:393–397). It never slides. Once nothing but 小满 touches it and 小满 stands flush
   against one whole side of it, 小满 pushed into it props it up: the beam leaves the board, and that is the win (`isWon`) —
   always the last move. The door plays no part. */
const DOORS = {
  down: { x: 1, y: 3, mouth: [[1, 4], [2, 4]] },
  up: { x: 1, y: 0, mouth: [[1, 0], [2, 0]] },
  left: { x: 0, y: 1, mouth: [[0, 1], [0, 2]] },
  right: { x: 2, y: 1, mouth: [[3, 1], [3, 2]] },
};
/** The most rows the tide takes. */
export const TIDE_ROWS = 2;
/** A deal's rules as the board reads them (none set: the classic board — the door down, no ice, no tide). */
export function rulesOf(src = {}) {
  const door = Object.hasOwn(DOORS, src?.door) ? src.door : 'down';
  return { door, ice: src?.ice === true, tide: Number.isInteger(src?.tide) && src.tide > 0 ? src.tide : 0, lift: src?.lift === true };
}
/* The rule fields a state carries: only those set, so a classic board's state is as it always was. */
const ruleFields = (src) => { const r = rulesOf(src); return { ...(r.door !== 'down' ? { door: r.door } : {}), ...(r.ice ? { ice: true } : {}), ...(r.tide ? { tide: r.tide } : {}), ...(r.lift ? { lift: true } : {}) }; };
/** The rows under water after `moves` moves. */
export const floodOf = (rules, moves) => (rulesOf(rules).tide ? Math.min(TIDE_ROWS, Math.floor(moves / rulesOf(rules).tide)) : 0);
/** The elements a level holds (games.json `rules`, the series' elements — tests/game-huarong.test.mjs holds them equal). Under
    `lift` the X is the beam to prop up (`lift`), not the beam that slides (`beam`). */
export function elementsOfLevel(level = {}) {
  const r = rulesOf(level), blocks = typeof level.grid === 'string' ? parseLayout(level.grid) : [];
  return [
    ...(blocks.some((b) => b.fix) ? ['fix'] : []), ...(r.door !== 'down' && !r.lift ? ['door'] : []), ...(blocks.some((b) => b.two) ? ['two'] : []),
    ...(r.ice ? ['ice'] : []), ...(blocks.some((b) => b.beam) ? [r.lift ? 'lift' : 'beam'] : []), ...(r.tide ? ['tide'] : []),
  ];
}

function hash(str) {
  let h = 2166136261;
  for (const c of String(str)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h;
}

/** 小满: the one unmarked 2×2 (a 2×2 `X` is the beam of `lift`). Every rule that asks "where is 小满" asks here. */
export const isYou = (b) => b.t === 'k' && !b.beam;
/** A grid's blocks: 小满 first, then reading order; a lowercase letter's block `fix`, Z's `two`, X's `beam`. */
export function parseLayout(grid) {
  const seen = new Map();
  [...grid].forEach((ch, i) => {
    if (ch === '.') return;
    const x = i % W, y = (i / W) | 0;
    const r = seen.get(ch);
    if (!r) seen.set(ch, { ch, x0: x, y0: y, x1: x, y1: y });
    else Object.assign(r, { x0: Math.min(r.x0, x), y0: Math.min(r.y0, y), x1: Math.max(r.x1, x), y1: Math.max(r.y1, y) });
  });
  const kind = (w, h) => (w === 2 && h === 2 ? 'k' : w === 2 ? 'h' : h === 2 ? 'v' : 's');
  const mark = (ch) => (ch === 'Z' ? { two: true } : ch === 'X' ? { beam: true } : ch !== ch.toUpperCase() ? { fix: true } : {});
  const blocks = [...seen.values()].map((r) => ({ t: kind(r.x1 - r.x0 + 1, r.y1 - r.y0 + 1), x: r.x0, y: r.y0, ...mark(r.ch) }));
  blocks.sort((a, b) => (isYou(a) ? -1 : isYou(b) ? 1 : a.y - b.y || a.x - b.x));
  return blocks.map((b, id) => ({ id, ...b }));
}

/* One 2×2 that is 小满 (another 2×2 only the beam X, `lift`'s), never pinned or to bring out; a letter makes one rectangle of 1–4 cells. */
export const okGrid = (g) => {
  if (typeof g !== 'string' || !/^[A-Za-z.]{20}$/.test(g)) return false;
  const blocks = parseLayout(g), cells = blocks.reduce((n, b) => n + SIZE[b.t][0] * SIZE[b.t][1], 0);
  const ks = blocks.filter((b) => b.t === 'k');
  return ks.filter(isYou).length === 1 && ks.every((k) => !k.fix && !k.two) && cells === [...g].filter((c) => c !== '.').length;
};

/** A level's layouts by difficulty, the ill-formed grids dropped; none left → mijing's. */
function layoutsOf(lvl) {
  const out = {};
  for (const [k, list] of Object.entries(lvl?.layouts ?? {})) {
    const ok = Array.isArray(list) ? list.filter(okGrid) : [];
    if (ok.length && Number.isInteger(Number(k))) out[Number(k)] = ok;
  }
  return Object.keys(out).length ? out : LAYOUTS;
}

/** The level a deal plays: `deal.levels` (the one `deal.level` names, else the first), else mijing. */
export function pickLevel(deal = {}) {
  const levels = Array.isArray(deal?.levels) ? deal.levels.filter((l) => l && typeof l === 'object') : [];
  return levels.find((l) => l.id === deal.level) ?? levels[0] ?? MIJING;
}

/** Every level of the registry's `huarong` rows (worlds/jiuding/games.json), each carrying its row's name. */
export function ladderOf(registry) {
  return (registry?.games ?? []).filter((g) => g.id === meta.id).flatMap((g) => (g.levels ?? []).map((l) => ({ ...(g.name ? { name: g.name } : {}), ...l })));
}

/** The level a mount plays: `data.levels[0]`, else the registry's level named `data.level`, else mijing. */
export function levelFrom(data = {}, registry = null) {
  if (Array.isArray(data?.levels) && data.levels.length) return pickLevel(data);
  if (!data?.level || data.level === MIJING.id) return MIJING;
  return ladderOf(registry).find((l) => l.id === data.level) ?? MIJING;
}

export async function levelFor(opts = {}) {
  const data = opts.data ?? {};
  if ((Array.isArray(data.levels) && data.levels.length) || !data.level || data.level === MIJING.id) return levelFrom(data);
  const res = await fetch(new URL('../../worlds/jiuding/games.json', import.meta.url)).catch(() => null);
  return levelFrom(data, res?.ok ? await res.json().catch(() => null) : null);
}

/* The look a series level's deal carries (its knob, but `grid`, `par` and the rules): the fields html reads off `state.lv`. */
const LOOK = ['you', 'labels', 'exit', 'art'];
const parOfDeal = (deal) => (Number.isInteger(deal?.par) && deal.par > 0 ? { par: deal.par } : {});

export function newGame(seed, level = 1, deal = {}) {
  if (okGrid(deal?.grid)) {
    const look = Object.fromEntries(LOOK.filter((k) => deal[k] != null).map((k) => [k, deal[k]]));
    const lv = typeof deal.lv === 'string' ? { id: deal.lv, ...look } : Object.keys(look).length ? look : null;
    return { level, layout: 0, grid: deal.grid, blocks: parseLayout(deal.grid), sel: null, moves: 0, won: false, help: 0, hint: null, ...parOfDeal(deal), ...ruleFields(deal), ...(lv ? { lv } : {}) };
  }
  const lvl = pickLevel(deal);
  const lays = lvl === MIJING ? LAYOUTS : layoutsOf(lvl);
  // A numeric `lv` (the 游戏厅's chip) is the difficulty, else `level`; the seed picks the layout.
  const asked = deal?.lv != null && lays[Number(deal.lv)] ? Number(deal.lv) : null;
  const want = asked != null ? asked : level;
  const lv = lays[want] ? Number(want) : lays[1] ? 1 : Math.min(...Object.keys(lays).map(Number));
  const list = lays[lv];
  const pick = hash(`${seed}`) % list.length;
  const own = lvl === MIJING ? {} : { lv: Object.fromEntries(['id', 'name', 'start', 'win', 'you', 'labels', 'exit', 'art'].filter((k) => lvl[k] != null).map((k) => [k, lvl[k]])) };
  // A story level's rules are its own (瓦砾's `lift`), as a series level's come on its deal.
  return { level: lv, layout: pick, grid: list[pick], blocks: parseLayout(list[pick]), sel: null, moves: 0, won: false, help: 0, hint: null, ...ruleFields(lvl), ...own };
}

const covers = (b, x, y) => {
  const [w, h] = SIZE[b.t];
  return x >= b.x && x < b.x + w && y >= b.y && y < b.y + h;
};
const wet = (b, flood) => flood > 0 && b.y + SIZE[b.t][1] > H - flood;
/* Two blocks side by side: an edge of one against an edge of the other. */
function touching(a, b) {
  const [aw, ah] = SIZE[a.t], [bw, bh] = SIZE[b.t];
  const rows = a.y < b.y + bh && b.y < a.y + ah, cols = a.x < b.x + bw && b.x < a.x + aw;
  return (rows && (a.x + aw === b.x || b.x + bw === a.x)) || (cols && (a.y + ah === b.y || b.y + bh === a.y));
}

/** 小满 is out: at the door's square, with no one left to bring out first — under `lift`, the beam is propped up (off the board). */
export const isWon = (blocks, rules = {}) => {
  const r = rulesOf(rules);
  if (r.lift) return !blocks.some((b) => b.beam);
  const d = DOORS[r.door];
  return blocks.some((b) => isYou(b) && b.x === d.x && b.y === d.y) && !blocks.some((b) => b.two);
};
/** 小满 under the tide after `moves` moves: the end of the board. */
export const drowned = (blocks, rules, moves) => { const f = floodOf(rules, moves); return f > 0 && blocks.some((b) => isYou(b) && wet(b, f)); };
/* `lift`: 小满 flush against one whole side of the beam (the same span, edge to edge). */
function flush(you, beam) {
  const [yw, yh] = SIZE[you.t], [bw, bh] = SIZE[beam.t];
  const above = you.x === beam.x && yw === bw && (you.y + yh === beam.y || beam.y + bh === you.y);
  const beside = you.y === beam.y && yh === bh && (you.x + yw === beam.x || beam.x + bw === you.x);
  return above || beside;
}
/** `lift`: the beam can be propped up now — 小满 flush against it and nothing else touching it (the rubble dug away). */
export const liftable = (blocks, beam) => blocks.some((o) => isYou(o) && flush(o, beam)) && !blocks.some((o) => o !== beam && !isYou(o) && touching(o, beam));

/** May block `id` slide one cell `dir` now (`moves` made so far: the tide)? */
export function canMove(blocks, id, dir, rules = {}, moves = 0) {
  const b = blocks.find((o) => o.id === id);
  const d = DIRS[dir];
  if (!b || !d || b.fix || (b.beam && rulesOf(rules).lift)) return false; // `lift`'s beam never slides: it is propped up (moveOf)
  const flood = floodOf(rules, moves);
  if (wet(b, flood)) return false;
  if (b.beam && !blocks.some((o) => isYou(o) && touching(o, b))) return false;
  const [w, h] = SIZE[b.t];
  const nx = b.x + d[0], ny = b.y + d[1];
  if (nx < 0 || ny < 0 || nx + w > W || ny + h > H || (flood && ny + h > H - flood)) return false;
  for (let y = ny; y < ny + h; y++)
    for (let x = nx; x < nx + w; x++)
      if (blocks.some((o) => o.id !== id && covers(o, x, y))) return false;
  return true;
}

// Which way must block b slide one step so it covers cell (x, y)? null if not adjacent.
function dirToward(b, x, y) {
  const [w, h] = SIZE[b.t];
  const inCols = x >= b.x && x < b.x + w, inRows = y >= b.y && y < b.y + h;
  if (inRows && x === b.x - 1) return 'left';
  if (inRows && x === b.x + w) return 'right';
  if (inCols && y === b.y - 1) return 'up';
  if (inCols && y === b.y + h) return 'down';
  return null;
}

const stepOne = (blocks, id, dir) => blocks.map((b) => (b.id === id ? { ...b, x: b.x + DIRS[dir][0], y: b.y + DIRS[dir][1] } : b));
/* The person to bring out, wholly in the door's square and on its mouth: he has gone out. */
function atMouth(b, door) {
  const d = DOORS[door], [w, h] = SIZE[b.t];
  const inSquare = b.x >= d.x && b.y >= d.y && b.x + w <= d.x + 2 && b.y + h <= d.y + 2;
  return inSquare && d.mouth.some(([x, y]) => covers(b, x, y));
}
/** THE move: block `id` pushed `dir` — one cell, or on ice until it meets something; a person to bring out at the mouth leaves
    the board. The board after it, or null when it cannot move. */
export function moveOf(blocks, id, dir, rules = {}, moves = 0) {
  const r = rulesOf(rules), lifted = r.lift ? liftOf(blocks, id, dir) : null;
  if (lifted) return lifted;
  if (!canMove(blocks, id, dir, rules, moves)) return null;
  let out = stepOne(blocks, id, dir);
  if (r.ice) while (canMove(out, id, dir, rules, moves)) out = stepOne(out, id, dir);
  const b = out.find((o) => o.id === id);
  return b.two && atMouth(b, r.door) ? out.filter((o) => o.id !== id) : out;
}

/* `lift`: 小满 (`id`) pushed `dir` into the beam it stands flush against, nothing else touching it — the beam propped up, off the
   board (小满 stays where he stands); else null. */
function liftOf(blocks, id, dir) {
  const you = blocks.find((o) => o.id === id), beam = blocks.find((o) => o.beam);
  if (!you || !beam || !isYou(you) || !liftable(blocks, beam)) return null;
  const [w, h] = SIZE[you.t], [dx, dy] = DIRS[dir];
  const ahead = dx ? [you.x + (dx > 0 ? w : -1), you.y] : [you.x, you.y + (dy > 0 ? h : -1)];
  return covers(beam, ...ahead) && flush(you, beam) ? blocks.filter((o) => o !== beam) : null;
}

function slide(state, id, dir) {
  const blocks = moveOf(state.blocks, id, dir, state, state.moves);
  if (!blocks) return { state, won: false };
  const won = isWon(blocks, state), moves = state.moves + 1;
  // Under the tide, 小满 in the water ends the board (`out`, `sunk`); under a par: a win gets its stars, the last move of the
  // incense unwon puts it out (`out`: only 重来 plays on).
  const sunk = !won && drowned(blocks, state, moves);
  const par = won && state.par ? { stars: starsWon(moves, state.par, state.asked) } : sunk ? { out: true, sunk: true } : state.par && moves >= state.par ? { out: true } : {};
  const sel = won || par.out || !blocks.some((b) => b.id === id) ? null : id;
  // A move spends the lit hint; the next 问询 lights the next one from where the board now stands.
  return { state: { ...state, blocks, sel, moves, won, hint: null, ...par }, won };
}

/* Shape-only key: like pieces are interchangeable (a marked one is its own kind). */
function shape(blocks) {
  const g = Array(W * H).fill('.');
  for (const b of blocks) {
    const [w, h] = SIZE[b.t], c = b.t + (b.fix ? 'f' : b.two ? '2' : b.beam ? 'b' : '');
    for (let y = b.y; y < b.y + h; y++) for (let x = b.x; x < b.x + w; x++) g[y * W + x] = c;
  }
  return g.join('');
}

/** The shortest way out from `start` under `rules` (`moves`: made so far — the tide), a breadth-first search, as steps by id;
    null if none. A board reached sooner is never worse (the tide only rises), so each is searched once. */
export function solve(start, rules = {}, moves = 0) {
  const prev = new Map([[shape(start), null]]);
  let frontier = [start];
  for (let at = moves; frontier.length; at++) {
    const next = [];
    for (const s of frontier) {
      if (isWon(s, rules)) {
        const path = [];
        for (let k = shape(s); prev.get(k); k = prev.get(k).from) path.unshift(prev.get(k).step);
        return path;
      }
      for (const b of s)
        for (const dir of Object.keys(DIRS)) {
          const n = moveOf(s, b.id, dir, rules, at);
          if (!n || drowned(n, rules, at + 1)) continue;
          const k = shape(n);
          if (prev.has(k)) continue;
          prev.set(k, { from: shape(s), step: { id: b.id, dir } });
          next.push(n);
        }
    }
    frontier = next;
  }
  return null;
}
/** A level's fewest moves under its rules (Infinity: no way out) — the series' `moves` score (tools/series-grade.mjs). */
export const fewestOf = (level) => (okGrid(level?.grid) ? solve(parseLayout(level.grid), rulesOf(level))?.length ?? Infinity : Infinity);

/* 问询: the first tap says the goal and the rule; each one after lights a good next move and picks its block. */
function ask(state) {
  if (!state.help) return { ...state, help: 1 };
  const step = solve(state.blocks, state, state.moves)?.[0] ?? null;
  return step ? { ...state, help: 2, hint: step, sel: step.id, asked: true } : state;
}

/* 重来: the same deal, as it was laid. */
function restart(state) {
  if (!meta.restart(state) || !okGrid(state.grid)) return state;
  const { out, sunk, ...rest } = state;
  return { ...rest, blocks: parseLayout(state.grid), sel: null, moves: 0, won: false, hint: null };
}

/* `lift`: a tap on the beam when it can be propped up is 小满's push into it; else nothing. */
function liftTap(state, beam) {
  const you = state.blocks.find(isYou), dir = you && liftable(state.blocks, beam) ? Object.keys(DIRS).find((d) => liftOf(state.blocks, you.id, d)) : null;
  return dir ? slide(state, you.id, dir) : { state, won: false };
}

function tapCell(state, x, y) {
  const sel = state.blocks.find((b) => b.id === state.sel);
  if (sel) {
    const dir = dirToward(sel, x, y);
    return dir ? slide(state, sel.id, dir) : { state, won: false };
  }
  // Nothing selected: if exactly one neighbour can slide into this cell, slide it.
  const cands = state.blocks
    .map((b) => [b, dirToward(b, x, y)])
    .filter(([b, d]) => d && canMove(state.blocks, b.id, d, state, state.moves));
  if (cands.length === 1) return slide(state, cands[0][0].id, cands[0][1]);
  return { state, won: false };
}

export function act(state, data = {}) {
  if (!state || state.won) return { state, won: false };
  const g = data.g;
  if (state.out && g !== 'restart') return { state, won: false }; // the incense is out: 重来, nothing else
  if (g === 'block') {
    const id = Number(data.b), b = state.blocks.find((o) => o.id === id);
    if (b?.beam && state.lift) return liftTap(state, b); // the beam is never picked: a tap props it up when it can be
    if (!b || b.fix) return { state, won: false }; // a pinned block is never picked
    return { state: { ...state, sel: state.sel === id ? null : id }, won: false };
  }
  if (g === 'cycle') {
    // Reading order (top→bottom, left→right); from none, E takes the first and Q the last.
    const order = state.blocks.filter((b) => !b.fix && !(b.beam && state.lift)).sort((a, b) => a.y - b.y || a.x - b.x).map((b) => b.id);
    const at = order.indexOf(state.sel), step = Number(data.step) < 0 ? -1 : 1;
    const next = at < 0 ? (step > 0 ? order[0] : order[order.length - 1]) : order[(at + step + order.length) % order.length];
    return { state: { ...state, sel: next }, won: false };
  }
  if (g === 'hint') return { state: ask(state), won: false };
  if (g === 'restart') return { state: restart(state), won: false };
  if (g === 'unpick') return state.sel == null ? { state, won: false } : { state: { ...state, sel: null }, won: false };
  if (g === 'move') {
    if (!DIRS[data.dir]) return { state, won: false };
    // Nothing picked: a key moves 你 (an arrow button stays disabled until a block is picked).
    const id = state.sel ?? state.blocks.find(isYou)?.id;
    if (id == null) return { state, won: false };
    return slide(state, id, data.dir);
  }
  if (g === 'cell') {
    const x = Number(data.x), y = Number(data.y);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= W || y >= H) return { state, won: false };
    if (state.blocks.some((b) => covers(b, x, y))) return { state, won: false };
    return tapCell(state, x, y);
  }
  return { state, won: false };
}

const T = {
  zh: { moves: '步数', pick: '先点一块', incense: '一炷香 · 还剩 {n} 步', askCost: '点 ? 看一步，少一颗星', askPaid: '用过 ?，少一颗星', moreCost: '再点 ? 亮出下一步，少一颗星。', out: '香灭了。重来一局。', again: '重来', keys: { desk: 'WASD/方向键 挪动 · Q/E 换一块 · Esc 回小满', touch: '' },
    rule: '{you}从{door}缺口出去就成；每块只能滑进空格。', more: '再点 ? 亮出下一步。', hint: '亮着的这块，往 {arrow} 挪一格。', hintIce: '亮着的这块，往 {arrow} 推，一滑到底。',
    door: { down: '下方', up: '上方', left: '左边', right: '右边' },
    // the rules' one line each (phase 2), and what they say as the board goes
    rules: { fix: '{fix}挪不动，绕过去。', door: '这回出口在{door}。', two: '先送{two}出口，{you}再走。', ice: '冰面：一推滑到底，撞上才停。', beam: '{beam}要{you}挨着才撑得动。', lift: '清开{beam}四周，{you}贴住它一推，撑起来。' },
    ruleLift: '{beam}推不动：刨开它四周的瓦砾，{you}贴住它再推一下，就撑起来了。', hintLift: '{you}往 {arrow} 一推，撑起{beam}。',
    tideIn: '潮水 · 再 {n} 步涨一行 · 泡水的块不能动', tideFull: '潮水涨满了 · 泡水的块不能动', gone: '{two}出去了，该{you}了。', sunk: '{you}泡在水里了。重来一局。', lift: '撑得动' },
  en: { moves: 'Moves', pick: 'Tap a block first', incense: 'Incense · {n} moves left', askCost: '? shows a move: one star less', askPaid: '? used: one star less', moreCost: 'Tap ? again for a next move, one star less.', out: 'The incense is out. Start again.', again: 'Start again', keys: { desk: 'WASD/arrows move · Q/E pick · Esc back to Xiaoman', touch: '' },
    rule: 'Get {you} out through the gap at the {door}; a block slides only into an empty square.', more: 'Tap ? again for a next move.', hint: 'Slide the lit block {arrow} one square.', hintIce: 'Push the lit block {arrow}; it slides on.',
    door: { down: 'bottom', up: 'top', left: 'left', right: 'right' },
    rules: { fix: '{fix} never moves: go round.', door: 'The way out is at the {door} this time.', two: 'Get {two} out first, then {you}.', ice: 'Ice: a pushed block slides on until it hits something.', beam: '{beam} moves only with {you} against it.', lift: 'Clear round {beam}; {you} flush against it, push: it lifts.' },
    ruleLift: '{beam} will not slide: dig the rubble from round it, then push {you} into it, flush, and it lifts.', hintLift: 'Push {you} {arrow}: lift {beam}.',
    tideIn: 'Tide · rises in {n} · a soaked block is stuck', tideFull: 'The tide is full · a soaked block is stuck', gone: '{two} is out. Now {you}.', sunk: '{you} is under the water. Start again.', lift: 'Lift' },
};

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const say = (o, lang) => (o && typeof o === 'object' ? o[lang] ?? o.zh ?? '' : typeof o === 'string' ? o : '');
const ART_ROOT = 'worlds/jiuding/art/games/';
const okPath = (p) => typeof p === 'string' && /^[\w./-]+$/.test(p) && !p.split('/').includes('..');
/** An art path as a URL: from the skill root under worlds/jiuding/art/games/, else in games/huarong/. */
export const artUrl = (p) => (!okPath(p) ? null : p.startsWith(ART_ROOT) ? new URL(`../../${p}`, import.meta.url).href : new URL(`./huarong/${p}`, import.meta.url).href);

/* A marked block's mark: the label and art key it is read by before its kind's. */
const markOf = (b) => (b.fix ? 'fix' : b.two ? 'two' : b.beam ? 'beam' : null);
/* What a marked block is called when the level names none. */
const MARKED = { fix: { zh: '钉住的石头', en: 'A fixed stone' }, two: { zh: '孙二狗', en: 'Sun Ergou' }, beam: { zh: '断梁', en: 'The broken beam' } };
/** A block's label: a marked one's (the level's `labels.fix` · `two` · `beam`), else the level's `labels[kind]` (a list in reading
    order), the 2×2 the level's `you`. */
function labelOf(lvl, state, b, lang) {
  if (isYou(b)) return say(lvl.you ?? MIJING.you, lang);
  const m = markOf(b);
  if (m) return say(lvl.labels?.[m] ?? MARKED[m], lang);
  const l = (lvl.labels ?? MIJING.labels)[b.t];
  if (!Array.isArray(l)) return say(l, lang);
  const nth = state.blocks.filter((o) => o.t === b.t && !markOf(o) && o.id < b.id).length;
  return say(l[nth % l.length], lang);
}

const EXIT_MARK = { down: '▼', up: '▲', left: '◀', right: '▶' };

export function html(state, lang = 'zh') {
  const t = T[lang] || T.zh;
  const lvl = state.lv ?? MIJING;
  const rules = rulesOf(state), flood = floodOf(state, state.moves);
  const laid = okGrid(state.grid) ? parseLayout(state.grid) : state.blocks;
  // A data level's art goes inline (huarong.css holds mijing's): the floor under the board's two exit walls, a picture per block kind.
  const art = state.lv?.art ?? {};
  const bg = (k) => { const u = artUrl(art[k]); return u ? `url(&quot;${esc(u)}&quot;)` : ''; };
  const wall = 'linear-gradient(var(--line), var(--line))';
  const boardStyle = bg('floor') ? ` style="background-image:${wall},${wall},${bg('floor')}"` : '';
  const you = say(lvl.you ?? MIJING.you, lang) === say(MIJING.you, lang) ? (lang === 'en' ? 'Xiaoman' : '小满') : say(lvl.you, lang);
  const named = (m) => { const b = laid.find((o) => markOf(o) === m); return b ? labelOf(lvl, { blocks: laid }, b, lang) : ''; };
  const fill = (s, n) => s.replace('{you}', you).replace('{door}', t.door[rules.door]).replace('{two}', named('two')).replace('{fix}', named('fix'))
    .replace('{beam}', named('beam')).replace('{tide}', String(rules.tide)).replace('{arrow}', ARROW[state.hint?.dir] ?? '').replace('{n}', String(n ?? ''));
  const ended = state.won || state.out;
  const cells = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (!state.blocks.some((b) => covers(b, x, y)))
        cells.push(`<button type="button" class="g-huarong-cell" data-g="cell" data-x="${x}" data-y="${y}" style="grid-column:${x + 1};grid-row:${y + 1}" aria-label="${x},${y}"${ended ? ' disabled' : ''}></button>`);
  const blocks = state.blocks.map((b) => {
    const [w, h] = SIZE[b.t], m = markOf(b), propped = b.beam && rules.lift;
    // the beam shows when it can be lifted now: 小满 against it — under `lift`, flush and nothing else touching it
    const free = b.beam && (propped ? liftable(state.blocks, b) : state.blocks.some((o) => isYou(o) && touching(o, b)));
    const kind = propped ? 'lift' : b.t; // `lift`'s 2×2 beam is no 小满: never the gold block
    const cls = `g-huarong-block g-huarong-${kind}${m ? ` is-${m}` : ''}${free ? ' is-free' : ''}${wet(b, flood) ? ' is-wet' : ''}${state.sel === b.id ? ' is-sel' : ''}${state.hint?.id === b.id ? ' is-hint' : ''}`;
    const label = labelOf(lvl, state, b, lang), pic = bg(m) || bg(b.t);
    const tag = m ? `<span class="g-huarong-tag">${esc(b.beam && free ? t.lift : label)}</span>` : '';
    // the beam lying across the rubble: the level's beam art (else its upright 1×2's) turned on its side
    const lying = propped ? `<span class="g-huarong-lying" aria-hidden="true"${bg('beam') || bg('v') ? ` style="background-image:${bg('beam') || bg('v')}"` : ''}></span>` : '';
    return `<button type="button" class="${cls}" data-g="block" data-b="${b.id}" aria-label="${esc(label || b.t)}" style="grid-column:${b.x + 1} / span ${w};grid-row:${b.y + 1} / span ${h}${pic && !propped ? `;background-image:${pic}` : ''}"${ended || b.fix || (propped && !free) ? ' disabled' : ''}>${lying}${tag}</button>`;
  });
  // The tide: the rows under water, and the next it takes, faint (`flood` rows now; TIDE_ROWS at most).
  const water = rules.tide ? [
    ...(flood ? [`<div class="g-huarong-water" aria-hidden="true" style="grid-column:1 / span ${W};grid-row:${H - flood + 1} / span ${flood}"></div>`] : []),
    ...(flood < TIDE_ROWS && !ended ? [`<div class="g-huarong-water is-next" aria-hidden="true" style="grid-column:1 / span ${W};grid-row:${H - flood} / span 1"></div>`] : []),
  ] : [];
  const ice = rules.ice ? `<div class="g-huarong-ice" aria-hidden="true" style="grid-column:1 / span ${W};grid-row:1 / span ${H}"></div>` : '';
  const arrows = Object.keys(ARROW).map((dir) => {
    const ok = !ended && state.sel != null && moveOf(state.blocks, state.sel, dir, state, state.moves) != null; // the lift too (`lift`: 小满 into the beam)
    const lit = ok && state.hint?.id === state.sel && state.hint?.dir === dir ? ' is-hint' : '';
    return `<button type="button" class="g-huarong-arrow g-huarong-${dir}${lit}" data-g="move" data-dir="${dir}"${ok ? '' : ' disabled'}>${ARROW[dir]}</button>`;
  });
  const start = state.moves === 0 && !state.won ? say(lvl.start, lang) : '';
  // 问询's words, two short lines at most: the goal and the rule, then the lit move.
  const litLift = rules.lift && state.hint && liftOf(state.blocks, state.hint.id, state.hint.dir);
  const help = !state.won && state.help ? `<div class="g-huarong-help"><p>${esc(fill(rules.lift ? t.ruleLift : t.rule))}</p><p>${esc(fill(state.hint ? (litLift ? t.hintLift : rules.ice ? t.hintIce : t.hint) : state.par && !state.asked ? t.moreCost : t.more))}</p></div>` : '';
  // The board's rules, a line each, while it plays (phase 2: each first met at its own phase); the tide's own line is its countdown,
  // and under the tide the door line goes (the exit's tag shows it; a phone's height holds the arrows); the person out.
  const out = laid.some((b) => b.two) && !state.blocks.some((b) => b.two); // the person to bring out has gone out
  const els = elementsOfLevel({ grid: state.grid, ...rules }).filter((k) => !(k === 'two' && out) && k !== 'tide' && !(k === 'door' && rules.tide));
  const ruleLines = !ended && els.length ? `<div class="g-huarong-rules">${els.map((k) => `<p>${esc(fill(t.rules[k]))}</p>`).join('')}</div>` : '';
  const tideIn = rules.tide && !ended ? `<div class="g-huarong-tidein">${esc(flood < TIDE_ROWS ? fill(t.tideIn, rules.tide - (state.moves % rules.tide)) : t.tideFull)}</div>` : '';
  const gone = !ended && out ? `<div class="g-huarong-gone">${esc(fill(t.gone))}</div>` : '';
  // Under a par: the incense left beside the moves; out, one line and 重来 (a win's stars are the shell's result line).
  // …and under it, what 问询 costs (before the first lit move) or has cost: one line, the board's own, so every host shows it.
  const incense = state.par && !ended ? `<div class="g-huarong-incense">${esc(t.incense.replace('{n}', String(state.par - state.moves)))}</div><div class="g-huarong-askcost${state.asked ? ' is-paid' : ''}">${esc(state.asked ? t.askPaid : t.askCost)}</div>` : '';
  const status = state.won
    ? `<div class="g-huarong-won">${esc(say(lvl.win ?? MIJING.win, lang).replace('{n}', String(state.moves)))}</div>`
    : state.out
      ? `<div class="g-huarong-out">${esc(state.sunk ? fill(t.sunk) : t.out)}</div><button type="button" class="g-huarong-again" data-g="restart">${esc(t.again)}</button>`
      : `${start ? `<div class="g-huarong-start">${esc(start)}</div>` : ''}${gone}${tideIn}${incense}<div class="g-huarong-moves">${t.moves} ${state.moves}${state.sel == null ? ` · ${t.pick}` : ''}</div>`;
  const doorCls = rules.lift ? ' is-lift' : rules.door !== 'down' ? ` door-${rules.door}` : ''; // under `lift` no door: the board's walls stay shut
  return `<div class="g-huarong${doorCls}${state.won ? ' is-won' : ''}${state.out ? ' is-out' : ''}">
<div class="g-huarong-board${rules.ice ? ' is-ice' : ''}"${boardStyle}>${ice}${cells.join('')}${blocks.join('')}${water.join('')}${rules.lift ? '' : `<div class="g-huarong-exit" data-mark="${EXIT_MARK[rules.door]}" aria-hidden="true">${esc(say(lvl.exit ?? MIJING.exit, lang))}</div>`}</div>
${ruleLines}${help}${status}
${ended ? '' : `<div class="g-huarong-pad">${arrows.join('')}</div><div class="g-huarong-keys">${esc(t.keys.desk)}</div>`}
</div>`;
}

/* ── Standalone: the mount contract (games/mount.js) — the level resolved, then the pure board. ── */
export async function mount(container, opts = {}) {
  const level = await levelFor(opts);
  return mountPure({ meta, newGame, act, html })(container, { ...opts, data: { ...(opts.data ?? {}), levels: [level] } });
}

/** What a step sounded (games/kit/heard.js): a block picked up or put back (pick), a block slid (move). */
export function sounds(b, a) {
  if (!b || !a) return [];
  if ((a.moves ?? 0) > (b.moves ?? 0)) return ['move'];
  return a.sel !== b.sel ? ['pick'] : [];
}
