// rules/board-pics.mjs — the picture a board is cut from where its game's row keeps a picture table (games.json `pics`: 拼图,
// the review's § 5 一期, 2026-12-12 — 「拼的画跟地点、差事说的不是一回事」: an errand about 灶王像 dealt a picture of 外门).
// Part of the rules engine; rules.mjs is its one door.
//
// THE ONE PLACE that reads the table (look.mjs dealOf lays what it gives on the deal as `pics`):
//   - `errands`: an errand open now that asks for this board where he stands (tasks.mjs errandAsking — the one that titles
//     the board) shows the thing it names: its own picture (`src`), or — no picture of that thing yet — its place's, the
//     row saying so (`place` · `lacks`, the word of the errand that names the thing);
//   - `places`: else the place's own painting (`src`, the one backdrops.json names for the place — tests/game-pintu.test.mjs
//     holds them equal), or `none`: a painting that does not read when cut (its sky or water twin at 3×3).
// Each picture carries `most`, the largest grid it is cut at (tools/pintu-twins.py measures it); past it, or where the table
// gives nothing, the page's own list (games/pintu.js PICS). A 秘境 room's board is the 重's backdrop (mijing.mjs mijingRow,
// laid after); a board with pictures of its own (`deal.pics`: the 奇遇's) keeps them.
import { errandAsking } from './tasks.mjs';

/* An errand's row in the table: a quest's by its id, a wall tag's (rules/rotation.mjs wallOf: `wall-<day>-<entry>`) by its entry. */
const errandKey = (q) => (q.wall ? q.id.slice(`wall-${q.day}-`.length) : q.id);
const picOf = (row) => ({ src: row.src, a: row.a ?? 1.5, ...(row.from ? { from: row.from } : {}), ...(row.most ? { most: row.most } : {}) });

/** The pictures `task`'s board is dealt here, as the page reads `deal.pics`; null where the table says nothing. */
export function boardPics(content, state, task) {
  if (!task?.game || task.mijing || task.deal?.pics) return null;
  const table = (content.games?.games ?? []).find(g => g.id === task.game && g.pics)?.pics;
  if (!table) return null;
  const errand = errandAsking(content, state, task.id, state.place);
  const row = errand ? table.errands?.[errandKey(errand)] : null;
  if (row?.src) return [picOf(row)];
  const place = table.places?.[row?.place ?? state.place];
  return place?.src ? [picOf(place)] : null;
}
