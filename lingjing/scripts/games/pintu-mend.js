// 锔 — the top of 拼图's ladder (Hanli 2026-12-13: 「拼图那几个也按你建议」, the review ~/.cache/linggen-tasks/smallgames-review/
// pintu.md § 3 锔瓷 · § 4.2 基大 「锔 · 七八片」): the bowl that broke into seven or eight pieces (一:51–63), mended as the book's
// last scene will mend it (OUTLINE 171). Once the picture is whole its cracks still show, and a limited number of 锔钉 must
// hold every one of them. Pure: no DOM, no state of its own; games/pintu.js keeps the deal and plays it.
//
// The shape:
//   - the board's n×n squares fall into `count` shards (`at[cell]`: its shard), each joined, each three squares or more;
//   - a crack is a pair of shards that touch along an edge;
//   - a nail goes on a point inside the board where four squares meet, and holds every crack that runs through that point
//     (`pts[p]`: the cracks it holds, one bit each). Points in reading order, (n − 1)² of them.
// Each deal is kept to the shards whose fewest nails are the level's `nails`, so the budget is that fewest: a nail in reading
// order runs out (tests/game-pintu.test.mjs), and where each goes must be worked out — where three shards meet, one nail holds two
// or three cracks.

/** The shards of an n×n board: `count` seeds grown a square at a time, the smallest shards first, each at least three squares.
    Null where one stayed smaller (the caller tries another seed). */
export function shardsOf(n, count, rand) {
  const N = n * n, at = new Array(N).fill(-1), size = new Array(count).fill(1);
  const cells = [...Array(N).keys()];
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  for (let r = 0; r < count; r++) at[cells[r]] = r;
  const near = (c) => [c % n > 0 ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1, c - n, c + n].filter((d) => d >= 0 && d < N);
  for (let left = N - count; left > 0; left--) {
    const front = [];
    for (let c = 0; c < N; c++) if (at[c] < 0) for (const d of near(c)) if (at[d] >= 0) front.push([c, at[d]]);
    const lo = Math.min(...front.map(([, s]) => size[s]));
    const fair = front.filter(([, s]) => size[s] <= lo + 1);
    const [c, s] = fair[Math.floor(rand() * fair.length)];
    at[c] = s; size[s] += 1;
  }
  return Math.min(...size) >= 3 ? at : null;
}

/** The cracks of a board cut into shards, and what a nail at each inner point holds: `cracks` [[a, b] …] (a < b), `pts` a mask a
    point, in reading order (0 where no crack runs through it). */
export function cracksOf(n, at) {
  const index = new Map(), cracks = [];
  const crack = (a, b) => {
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (!index.has(key)) { index.set(key, cracks.length); cracks.push([Math.min(a, b), Math.max(a, b)]); }
    return index.get(key);
  };
  const pts = [];
  for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) {
    const tl = at[(y - 1) * n + x - 1], tr = at[(y - 1) * n + x], bl = at[y * n + x - 1], br = at[y * n + x];
    let mask = 0;
    for (const [a, b] of [[tl, tr], [bl, br], [tl, bl], [tr, br]]) if (a !== b) mask |= 1 << crack(a, b);
    pts.push(mask);
  }
  return { cracks, pts };
}

const every = (mend) => (1 << mend.cracks.length) - 1;
/** The cracks the nails `put` hold, as a mask. */
export const heldOf = (mend, put) => put.reduce((m, p) => m | (mend.pts[p] ?? 0), 0);
/** Every crack held. */
export const mended = (mend, put) => heldOf(mend, put) === every(mend);

/** Every fewest set of nails that holds every crack (each sorted, the list in order): a search that takes the first crack not yet
    held and tries each point that holds it. */
export function coversOf(mend) {
  const all = every(mend), points = mend.pts.map((m, p) => [m, p]).filter(([m]) => m);
  let best = Infinity;
  const found = new Map();
  const go = (held, chosen) => {
    if (held === all) {
      if (chosen.length < best) { best = chosen.length; found.clear(); }
      const set = [...chosen].sort((a, b) => a - b);
      found.set(set.join(','), set);
      return;
    }
    if (chosen.length >= best) return;
    let bit = 0;
    while ((held >> bit) & 1) bit += 1;
    for (const [m, p] of points) if ((m >> bit) & 1) { chosen.push(p); go(held | m, chosen); chosen.pop(); }
  };
  go(0, []);
  return [...found.values()].sort((a, b) => a.join(',').localeCompare(b.join(',')));
}

/** A deal's shards, tried seed after seed until the fewest nails are `nails`: `{ at, cracks, pts, nails }`. */
export function mendOf(n, count, nails, rngOf) {
  let last = null;
  for (let k = 0; k < 400; k++) {
    const at = shardsOf(n, count, rngOf(k));
    if (!at) continue;
    const mend = { at, ...cracksOf(n, at) };
    last = { ...mend, nails: coversOf(mend)[0].length };
    if (last.nails === nails) return last;
  }
  return last; // never met in the levels' seeds (tests/game-pintu.test.mjs: every deal asks the level's fewest)
}

/* The fewest set nearest what he has put: the fewest taps (a nail put or taken back) from his nails to it. */
function nearest(mend, put) {
  const have = new Set(put);
  let best = null, cost = Infinity;
  for (const set of coversOf(mend)) {
    const c = set.filter((p) => !have.has(p)).length + put.filter((p) => !set.includes(p)).length;
    if (c < cost) { cost = c; best = set; }
  }
  return { set: best ?? [], cost: best ? cost : 0 };
}
/** The taps left to hold every crack within the budget: nails to put and nails to take back. */
export const nailsLeft = (mend, put) => (mended(mend, put) ? 0 : nearest(mend, put).cost);
/** 问询's next nail (and the bot's): a nail his fewest set lacks — `{ put: p }` — else one it has no place for — `{ take: p }`;
    null once every crack is held. A wrong nail is taken back first when the budget is spent. */
export function nextNail(mend, put) {
  if (mended(mend, put)) return null;
  const { set } = nearest(mend, put);
  const wrong = put.find((p) => !set.includes(p)), lack = set.find((p) => !put.includes(p));
  if (wrong != null && (lack == null || put.length >= mend.nails)) return { take: wrong };
  return lack != null ? { put: lack } : { take: wrong };
}
