// tools/huarong-search.mjs — candidate 华容道 layouts and their fewest moves (read-only: prints, writes nothing).
// The review that asked for it: ~/.cache/linggen-tasks/smallgames-review/huarong.md § 5 「一期」 (fill 练气中成 … 筑基大成 with
// layouts of the existing pieces, at least three a phase; doc/design.md § "Levels never repeat across lines").
//
//   node tools/huarong-search.mjs                    every piece set: how many boards it has, and the longest fewest-moves
//   node tools/huarong-search.mjs --from 30 --to 39  candidates whose fewest moves fall in [30, 39], a few a piece set
//        [--set 4,1,4]  only that piece set (v 1×2 · h 2×1 · s 1×1 counts beside the one 2×2; two cells stay empty)
//        [--n 3]        how many a piece set prints     [--seed x]  which ones (a seeded hash, the same every run)
//
// How: every board a piece set can lay is enumerated, then one breadth-first search runs from all the won boards at once
// (the 2×2 at the exit, games/huarong.js EXIT) — moves are reversible, so each board's distance is its fewest moves out.
// A candidate is printed as the page's grid (Y the 2×2, a letter a block in reading order) and proved by the board's own
// `solve` (games/huarong.js), the count the tests assert. Boards that play alike — the same shapes, or the same mirrored
// left to right — are one; any already in games.json (the series' grids, the story's and history's layouts) is left out.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLayout, solve } from '../scripts/games/huarong.js';

const W = 4, H = 5, EXIT = { x: 1, y: 3 };
const GAMES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../worlds/jiuding/games.json');

/* A board as shapes only: 20 chars of k · v · h · s · '.' (like pieces are one). Parsed back into blocks in reading order:
   a block's first cell met is its top-left, so a run of v down a column, or of h along a row, pairs from its start. */
function blocksOf(shape) {
  const used = new Array(W * H).fill(false), out = [];
  for (let i = 0; i < W * H; i++) {
    const t = shape[i];
    if (t === '.' || used[i]) continue;
    const x = i % W, y = (i / W) | 0, w = t === 'k' || t === 'h' ? 2 : 1, h = t === 'k' || t === 'v' ? 2 : 1;
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) used[(y + dy) * W + x + dx] = true;
    out.push({ t, x, y, w, h });
  }
  return out;
}
const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
function* nextOf(shape) {
  for (const b of blocksOf(shape)) for (const [dx, dy] of DIRS) {
    const nx = b.x + dx, ny = b.y + dy;
    if (nx < 0 || ny < 0 || nx + b.w > W || ny + b.h > H) continue;
    let ok = true;
    for (let y = ny; y < ny + b.h && ok; y++) for (let x = nx; x < nx + b.w; x++) {
      const inside = x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
      if (!inside && shape[y * W + x] !== '.') { ok = false; break; }
    }
    if (!ok) continue;
    const g = [...shape];
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) g[y * W + x] = '.';
    for (let y = ny; y < ny + b.h; y++) for (let x = nx; x < nx + b.w; x++) g[y * W + x] = b.t;
    yield g.join('');
  }
}
const won = (shape) => shape[EXIT.y * W + EXIT.x] === 'k' && blocksOf(shape).some((b) => b.t === 'k' && b.x === EXIT.x && b.y === EXIT.y);

/* Every board of a piece set: one 2×2, `v` · `h` · `s` of the others, the two cells left empty. */
function boardsOf([v, h, s]) {
  const out = [], g = new Array(W * H).fill(null), left = { k: 1, v, h, s, '.': 2 };
  const free = (i) => i < W * H && g[i] === null;
  const lay = (i) => {
    while (i < W * H && g[i] !== null) i++;
    if (i === W * H) { out.push(g.join('')); return; }
    const x = i % W, y = (i / W) | 0;
    const put = (t, cells) => { left[t]--; cells.forEach((c) => (g[c] = t)); lay(i + 1); cells.forEach((c) => (g[c] = null)); left[t]++; };
    if (left['.']) put('.', [i]);
    if (left.s) put('s', [i]);
    if (left.h && x + 1 < W && free(i + 1)) put('h', [i, i + 1]);
    if (left.v && y + 1 < H && free(i + W)) put('v', [i, i + W]);
    if (left.k && x + 1 < W && y + 1 < H && free(i + 1) && free(i + W) && free(i + W + 1)) put('k', [i, i + 1, i + W, i + W + 1]);
  };
  lay(0);
  return out;
}

/* Each board's fewest moves out (Infinity: no way out from it). */
function distances(boards) {
  const dist = new Map(boards.map((b) => [b, Infinity]));
  let frontier = boards.filter(won);
  frontier.forEach((b) => dist.set(b, 0));
  for (let d = 1; frontier.length; d++) {
    const next = [];
    for (const b of frontier) for (const n of nextOf(b)) if (dist.get(n) === Infinity) { dist.set(n, d); next.push(n); }
    frontier = next;
  }
  return dist;
}

export const shapeOf = (grid) => {
  const g = new Array(W * H).fill('.');
  for (const b of parseLayout(grid)) {
    const w = b.t === 'k' || b.t === 'h' ? 2 : 1, h = b.t === 'k' || b.t === 'v' ? 2 : 1;
    for (let y = b.y; y < b.y + h; y++) for (let x = b.x; x < b.x + w; x++) g[y * W + x] = b.t;
  }
  return g.join('');
};
const mirror = (shape) => Array.from({ length: H }, (_, y) => [...shape.slice(y * W, y * W + W)].reverse().join('')).join('');
/** One key for boards that play alike: the shapes, or the same mirrored. */
export const playsAs = (grid) => { const s = shapeOf(grid), m = mirror(s); return s < m ? s : m; };

/** How few moves lie between two grids (either may be mirrored), searched up to `cap`; null: further than that. Two levels a few
    moves apart are one level: the far one's solve runs through the near one (huarong-r3c lies three moves into 横刀立马). */
export function stepsBetween(a, b, cap = 10) {
  const goal = playsAs(b);
  let frontier = [shapeOf(a)];
  const seen = new Set(frontier);
  for (let d = 0; d <= cap; d++) {
    const next = [];
    for (const s of frontier) {
      const m = mirror(s);
      if ((s < m ? s : m) === goal) return d;
      for (const n of nextOf(s)) if (!seen.has(n)) { seen.add(n); next.push(n); }
    }
    frontier = next;
  }
  return null;
}
/** The piece set of a grid: [v, h, s] beside the one 2×2. */
export const piecesOf = (grid) => ['v', 'h', 's'].map((t) => parseLayout(grid).filter((b) => b.t === t).length);

/* The page's grid of a shape board: Y the 2×2, A, B, … the others in reading order. */
function gridOf(shape) {
  const g = new Array(W * H).fill('.'), letters = 'ABCDEFGHIJKLMNOPQRSTUVWXZ';
  let n = 0;
  for (const b of blocksOf(shape)) {
    const ch = b.t === 'k' ? 'Y' : letters[n++];
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) g[y * W + x] = ch;
  }
  return g.join('');
}

/* Every grid games.json already plays: the series' levels and every huarong row's layouts (games and history). */
function knownGrids() {
  const reg = JSON.parse(fs.readFileSync(GAMES, 'utf8')), out = [];
  for (const l of reg.series?.huarong?.levels ?? []) if (l.grid) out.push(l.grid);
  for (const row of [...reg.games, ...reg.history]) if (row.id === 'huarong') for (const l of row.levels ?? []) for (const list of Object.values(l.layouts ?? {})) out.push(...list);
  return out;
}

function hashOf(str) {
  let h = 2166136261;
  for (const c of String(str)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h;
}
const SETS = [];
for (let v = 0; v <= 7; v++) for (let h = 0; h <= 7 - v; h++) { const s = 14 - 2 * v - 2 * h; if (s >= 0) SETS.push([v, h, s]); }

function main() {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
  const from = Number(arg('from', NaN)), to = Number(arg('to', from)), n = Number(arg('n', 3)), seed = arg('seed', 'huarong');
  const only = arg('set', null)?.split(',').map(Number) ?? null;
  const known = new Set(knownGrids().map(playsAs));
  for (const set of only ? [only] : SETS) {
    const boards = boardsOf(set), dist = distances(boards);
    const finite = [...dist.values()].filter(Number.isFinite), top = finite.length ? finite.reduce((a, b) => Math.max(a, b), 0) : null;
    console.log(`set v${set[0]} h${set[1]} s${set[2]}: ${boards.length} boards, ${finite.length} with a way out, longest ${top}`);
    if (!Number.isFinite(from)) continue;
    const seen = new Set(), picks = [];
    const cands = [...dist].filter(([, d]) => d >= from && d <= to).map(([b]) => b).sort((a, b) => hashOf(`${seed}|${a}`) - hashOf(`${seed}|${b}`));
    for (const b of cands) {
      const grid = gridOf(b), key = playsAs(grid);
      if (known.has(key) || seen.has(key)) continue;
      seen.add(key);
      picks.push(grid);
      if (picks.length >= n) break;
    }
    for (const grid of picks) console.log(`  ${grid}  fewest ${solve(parseLayout(grid))?.length ?? 'none'}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
