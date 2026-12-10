// scripts/play-address.js — THE ONE PLACE that says how a play link names what it plays, and finds it again (the 图谱's step 4,
// doc/design.md § The 图谱: the game's data tables). A link names a level by its levels table id (`?level=<game>.<level>`,
// tupu-catalog.js levelKey: the id the 图谱's card and worlds/jiuding/levels.json carry), never by a row's place in games.json:
// rows come and go, an id stays. The 游戏厅 tile's own door is its row's key (`shoulu.shoulu`, `rain.rain-basins`); a 斗法 foe is
// `kapai.<foe key>`; a level no chip lists (下一关 to a story level) is `<game>.<level id>` too, played on the game's own row.
// A board the story replaced (history, under 旧版) is `?old=<game>.<task>`. Node and the browser both load this file.
import { gameTiles } from './arcade-catalog.js';
import { levelKey } from './tupu-catalog.js';
import { historyRows } from './story-cell.mjs';

/** The address of a link to registry row `n` of `game` (an index into the registry as loaded), at level `lv` or against `foe`. */
export const addressOf = (reg, game, { n = null, lv = null, foe = null } = {}) =>
  (foe ? `${game}.${foe}` : lv != null ? `${game}.${lv}` : levelKey(game, { row: n == null ? null : reg.games[n] }));

/** The history row's address (旧版): its game and task, or its game and name. */
export const oldAddressOf = (g) => `${g.id}.${g.task ?? g.name?.zh ?? g.id}`;

/* Every address the 游戏厅 can link, to the row and level it plays: each tile's chips first (a level, on the row the chip
   names), then each tile's own door; the first to claim an address keeps it. */
function addressBook(reg, opts) {
  const out = new Map();
  const claim = (key, at) => { if (!out.has(key)) out.set(key, at); };
  const tiles = [...gameTiles(reg, opts), ...gameTiles(reg, { ...opts, test: true })];
  // a chip's address: its cell's id (a story board no row names: gameTiles), else its level's
  for (const t of tiles) for (const c of t.levels) claim(c.cell?.id ?? addressOf(reg, t.id, { lv: c.lv }), { game: t.id, n: c.n, lv: c.lv ?? c.cell?.level ?? null });
  for (const t of tiles) claim(addressOf(reg, t.id, { n: t.n }), { game: t.id, n: t.n, lv: null });
  return { out, tiles };
}
const MEMO = new WeakMap();

/**
 * What `?level=<id>` plays: { row, n, lv, foe, rest } — the row (and its index in the registry as loaded), the level a chip
 * names; else, for an id no chip or door holds, the game's own door with the id's level part as `rest` (the page plays it as
 * the foe of a game that picks one, else as the level). A bare game id is its door. Null for a game with no tile.
 */
export function playAddress(reg, opts, id) {
  if (!id) return null;
  if (!MEMO.has(reg)) MEMO.set(reg, addressBook(reg, opts));
  const { out, tiles } = MEMO.get(reg);
  const at = out.get(id);
  if (at) return { row: reg.games[at.n], n: at.n, lv: at.lv, foe: null, rest: null };
  const dot = id.indexOf('.'), game = dot < 0 ? id : id.slice(0, dot), rest = dot < 0 ? null : id.slice(dot + 1);
  const t = tiles.find((x) => x.id === game);
  return t ? { row: reg.games[t.n], n: t.n, lv: null, foe: null, rest } : null;
}

/** What `?old=<id>` plays: the history row of that address (旧版), or null. */
export const oldRow = (reg, id) => historyRows(reg).find((g) => oldAddressOf(g) === id) ?? null;
