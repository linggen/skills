// cast.js — what a 阵法 board offers at the camera: ONE move a level, the same every cast (Hanli 2026-12-10: 「手印, 在每个
// 小游戏, 每次施法用固定的一个吧」). THE ONE PLACE that decides it, for 守家 (games/shoulu.js), 守墙关 (games/shouqiang.js),
// 撒豆布阵 (games/sadoushou/core.js movesOf), 撒豆冲关's 筑基 nights (games/sadou/core.js jieyinOf) and the 图谱 (tupu-catalog.js sealsOf) alike:
//   - a level names its move: `cast`, a move id of its host's rows (the rows keep the name and the `from` gate). How many
//     seals it takes and which level gets which is the levels' data, held by tests/jieyin-ladder.test.mjs (most one seal, a
//     few two, three only at a game's last levels — design § 手印阶梯);
//   - a level of the story that names none offers none (今线 · 沉埋: no 手印 there);
//   - a board off the story that names none (a 秘境 room, 守家's made 兽潮 night) offers the host's own `cast`, `fallback`
//     (飞剑: no gate);
//   - so does a layout a maker LAYS over a row (a 兽潮 night or a 秘境 room whose deal brings its own waves, `data.over.waves`):
//     the row's cast belongs to the row's own waves and 头目, not the night's — the mount lays `overCast` on the dealt level
//     with the rest of `over`. A hand-made row dealt as it is (守墙关's shouchao-1…4) keeps its own;
//   - a cast its player cannot make yet (its row's `from` gate shut: a 法术 or 大招 before 古六's 掐诀, `open`) gives way to the
//     host's own, 飞剑 (the 11-21 「剧情里没学结印前用简单的剑印」) — never no dock on a level that has one.
//
//   castOf(level, fallback) → move id | null
//   castRows(rows, level, fallback, open) → [the one row] | []
//   overCast(data, fallback) → {} | { cast: fallback }   what a mount lays on its row with `data.over`

/** What a deal lays on the row beside its `over`: the host's cast where the deal brings a layout of its own. */
export const overCast = (data, fallback) => (data?.over?.waves && fallback ? { cast: fallback } : {});

/** The move a level offers (see above). */
export function castOf(level, fallback = null) {
  if (level?.cast) return level.cast;
  return level?.story ? null : fallback;
}

/** The host's row for that move, as a list (none when the level offers none or the host has no such row); its gate shut
    (`open(row)` false), the host's own (`fallback`) in its place. */
export function castRows(rows = [], level = null, fallback = null, open = () => true) {
  const id = castOf(level, fallback), row = (k) => rows.filter((m) => m.id === k && open(m));
  if (!id) return [];
  const own = row(id);
  return own.length || !fallback || id === fallback ? own : row(fallback);
}
