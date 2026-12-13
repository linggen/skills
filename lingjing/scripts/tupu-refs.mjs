// tupu-refs.mjs — the 图谱's foreign keys: which column of which table cites which table, written once (lingjing/doc/design.md
// § The 图谱: the game's data tables — 「按分表来做」). tests/tupu-refs.test.mjs reads every table, walks every column declared here
// and reports each id not found; a new column that cites a table is one more line in REFS, never a check of its own elsewhere.
// No DOM, no fs: the caller hands the parsed files in (`src`, below).
//
//   src = { items, cards, creatures, games (games.json), tasks ([task]), scenes ([scene id]), places ([place id]), entries (the 图谱's entries: tupu-catalog.js tupuEntries), kits
//           ({ game: levels/<game>.json, shoulu: { beasts } }), tide, rhythm, mijing, pools (pools.json), jieyin, levels (levels.json) }
import { beastsOf, levelDef } from './tupu-catalog.js';

const list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
const own = (o) => Object.keys(o ?? {}).filter((k) => !k.startsWith('_'));
/* A tombstone keeps the ids it had when it was cut (a task `cut` on a date, a registry row `cut`): saves and playpay read them as
   history, so the game or level it named may be gone. A tombstone is never checked; a live row always is. */
const live = (row) => !row?.cut;

/** The story's beats by the key the levels table's `story_uses` · `beat_uses` name them: a board or fight by its id, any other beat `kind:id` (rhythm.json). */
export const beatKey = (it) => (it.kind === 'board' || it.kind === 'fight' ? it.id : `${it.kind}:${it.id}`);
const beats = (s) => (s.rhythm?.chapters ?? []).flatMap((c) => c.huis).flatMap((h) => h.items).filter((it) => it.kind !== 'read').map(beatKey);
/* What a 塔防 kit or registry row names a tower or a card by (its `towers`, its `cards`), anywhere in it. */
function towerIds(s) {
  const out = new Set();
  const walk = (x) => {
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (!x || typeof x !== 'object') return;
    for (const t of x.towers ?? []) if (typeof t === 'string') out.add(t);
    for (const c of Array.isArray(x.cards) ? x.cards : []) out.add(typeof c === 'string' ? c : c?.id);
    Object.values(x).forEach(walk);
  };
  walk(s.games); Object.values(s.kits ?? {}).forEach(walk);
  return out;
}

/** The tables, by name: each gives the ids a row of it is keyed by. */
export const TABLES = {
  item: (s) => s.items.items.map((r) => r.id),
  /** A thing a level may use: an item, or a prop a 开炉 board names on its own tray (a tray entry with its own `name` — the book's
      soup bone, 银月's hair: in the pot once, in no bag). */
  thing: (s) => [...TABLES.item(s), ...trays(s).filter(([, e]) => e.name).map(([, e]) => e.id)],
  card: (s) => s.cards.cards.map((r) => r.id),
  creature: (s) => s.creatures.creatures.map((r) => r.id),
  game: (s) => s.games.games.map((r) => r.id),
  task: (s) => s.tasks.map((t) => t.id),
  scene: (s) => s.scenes,
  place: (s) => s.places,
  /** A pool of pools.json (a key not starting `_`): what a row that deals from one names. */
  pool: (s) => own(s.pools),
  /** An entry of the 图谱 (tupu-catalog.js tupuEntries — a ladder's own included): what a level's `uses.clues` and `story_uses` name. */
  clue: (s) => s.entries.map((c) => c.id),
  seal: (s) => own(s.jieyin?.seals),
  /** A beat of the story: a task, or a rhythm.json beat (beatKey) — what levels.json `beat_uses` is keyed by. */
  beat: (s) => [...TABLES.task(s), ...beats(s)],
  /** A 塔防 beast: any kit's `beasts` row (people and the 芦花鸡 too — a kit's beast is not always a creature), or a creature. */
  beast: (s) => [...Object.values(s.kits ?? {}).flatMap((k) => own(k.beasts)), ...TABLES.creature(s)],
  /** A beast of one kit, `game.beast`: what a level of that kit may send. */
  'kit-beast': (s) => Object.entries(s.kits ?? {}).flatMap(([g, k]) => own(k.beasts).map((b) => `${g}.${b}`)),
  tower: (s) => [...towerIds(s)],
  /** The levels table (worlds/jiuding/levels.json). */
  level: (s) => (s.levels?.levels ?? []).map((r) => r.id),
};
/* A table whose membership is a lookup, not a list — `game-level`: a level of a game, `game.level`: its kit file's, its registry
   rows' or its 兽潮 ladder's (tupu-catalog.js levelDef, the page's own lookup); a bundle level by its `key` (砸寨's story yards,
   scripts/games/zhazhai/levels.json — the caller hands the bundle in as the game's kit); or a mode the game's module deals by name
   (`src.modes`: 结印's 师父传印, games/jieyin/lesson.js LESSONS — the caller imports the module's own list). */
function gameLevel(s, id) {
  const [g, ...rest] = id.split('.'), lv = rest.join('.');
  if (levelDef({ kits: s.kits, reg: s.games, tide: s.tide }, g, lv) != null) return true;
  return (s.kits?.[g]?.levels ?? []).some((l) => l?.key === lv) || (s.modes?.[g] ?? []).includes(lv);
}
const LOOKUP = { 'game-level': gameLevel };

/* The levels a kit file holds, each with its kit's id. */
const kitLevels = (s) => Object.entries(s.kits ?? {}).flatMap(([g, k]) => (Array.isArray(k.levels) ? k.levels : []).map((l) => [g, l]));
const tideLevels = (s) => Object.entries(s.tide ?? {}).filter(([g]) => !g.startsWith('_')).flatMap(([g, t]) => (t.levels ?? []).map((l) => [g, l]));
const fromOf = (c) => list(c.from).filter((f) => f && typeof f === 'object');
/* A 开炉 board's tray, [task id, entry] (tasks' `deal.story.tray`). */
const trays = (s) => s.tasks.filter(live).flatMap((t) => list(t.deal?.story?.tray).map((e) => [t.id, e]));

/**
 * THE ONE PLACE a foreign key is written: { from, column, to, rows(src) → [[row id, value | [value]]] }. `to` names a TABLES entry.
 * A column whose values are kit-scoped (`kit-beast`, `game-level`) gives them as `game.id`.
 */
export const REFS = [
  // the 图谱's entries (skills.json, a table row's `tupu`, a book-only row: tupu-catalog.js entriesOf): the book's things, each mapped to the ids the data uses
  { from: 'entries', column: 'items', to: 'item', rows: (s) => s.entries.map((c) => [c.id, c.items]) },
  { from: 'entries', column: 'cards', to: 'card', rows: (s) => s.entries.map((c) => [c.id, c.cards]) },
  { from: 'entries', column: 'creatures', to: 'creature', rows: (s) => s.entries.map((c) => [c.id, c.creatures]) },
  { from: 'entries', column: 'beasts', to: 'beast', rows: (s) => s.entries.map((c) => [c.id, c.beasts]) },
  { from: 'entries', column: 'towers', to: 'tower', rows: (s) => s.entries.map((c) => [c.id, c.towers]) },
  { from: 'entries', column: 'scene', to: 'scene', rows: (s) => s.entries.map((c) => [c.id, c.scene]) },
  { from: 'games.json', column: 'tupu.order', to: 'clue', rows: (s) => [['tupu.order', s.games.tupu?.order]] },
  // the small games met beside the story (tupu-catalog.js besideCards): the scene first met in, the level its ▶ plays
  { from: 'games.json', column: 'tupu.beside.scene', to: 'scene', rows: (s) => (s.games.tupu?.beside ?? []).map((b) => [b.id, b.scene]) },
  { from: 'games.json', column: 'tupu.beside.play', to: 'level', rows: (s) => (s.games.tupu?.beside ?? []).map((b) => [b.id, b.play]) },
  // tasks: the game a board plays, and the level of it its deal names
  { from: 'tasks/*.json', column: 'game', to: 'game', rows: (s) => s.tasks.filter(live).filter((t) => typeof t.game === 'string').map((t) => [t.id, t.game]) },
  { from: 'tasks/*.json', column: 'deal.story.tray', to: 'item', rows: (s) => trays(s).filter(([, e]) => !e.name).map(([t, e]) => [t, e.id]) },
  { from: 'tasks/*.json', column: 'deal.lv', to: 'game-level', rows: (s) => s.tasks.filter(live).filter((t) => typeof t.game === 'string' && typeof t.deal?.lv === 'string').map((t) => [t.id, `${t.game}.${t.deal.lv}`]) },
  // games.json: a row's task, its ladder's levels (where the story plays a board is the levels table's cell, below)
  { from: 'games.json', column: 'task', to: 'task', rows: (s) => s.games.games.filter(live).map((r) => [`${r.id}:${r.task}`, r.task]) },
  { from: 'games.json', column: 'ladder', to: 'game-level', rows: (s) => s.games.games.filter(live).map((r) => [`${r.id}:${r.task}`, list(r.ladder).map((lv) => `${r.id}.${lv}`)]) },
  // a 塔防 level's beasts: its waves (tupu-catalog.js beastsOf), a 兽潮 night's `kinds` — each its own kit's
  { from: 'levels/<kit>.json', column: 'waves', to: 'kit-beast', rows: (s) => kitLevels(s).map(([g, l]) => [`${g}.${l.id}`, [...beastsOf(l)].map((b) => `${g}.${b}`)]) },
  { from: 'levels/<kit>.json', column: 'story', to: 'scene', rows: (s) => kitLevels(s).map(([g, l]) => [`${g}.${l.id}`, typeof l.story === 'string' ? l.story : null]) },
  { from: 'levels/tide.json', column: 'kinds', to: 'kit-beast', rows: (s) => tideLevels(s).map(([g, l]) => [`${g}.${l.i}`, list(l.kinds).map((b) => `${g}.${b}`)]) },
  // cards.json: where a card is had — the creature it is won off, the scene, task or item that gives it
  { from: 'cards.json', column: 'from.creature', to: 'creature', rows: (s) => s.cards.cards.map((c) => [c.id, fromOf(c).map((f) => f.creature).filter(Boolean)]) },
  { from: 'cards.json', column: 'from.scene', to: 'scene', rows: (s) => s.cards.cards.map((c) => [c.id, fromOf(c).map((f) => f.scene).filter(Boolean)]) },
  { from: 'cards.json', column: 'from.task', to: 'task', rows: (s) => s.cards.cards.map((c) => [c.id, fromOf(c).map((f) => f.task).filter(Boolean)]) },
  { from: 'cards.json', column: 'from.item', to: 'item', rows: (s) => s.cards.cards.map((c) => [c.id, fromOf(c).map((f) => f.item).filter(Boolean)]) },
  // mijing.json: a room's task and the levels its pool deals
  { from: 'mijing.json', column: 'deals.pool.task', to: 'task', rows: (s) => (s.mijing?.deals?.pool ?? []).map((p) => [p.id, p.task]) },
  { from: 'mijing.json', column: 'deals.pool.lv_pool', to: 'pool', rows: (s) => (s.mijing?.deals?.pool ?? []).map((p) => [p.id, p.lv_pool]) },
  // pools.json: a 秘境 deal's levels, a cell a 重 (an id, or a list of ids), each `game.level`; the boards the 小游戏抽屉 may deal
  { from: 'pools.json', column: 'mijing.*', to: 'game-level', rows: (s) => Object.entries(s.pools ?? {}).filter(([k]) => k.startsWith('mijing.')).map(([k, cells]) => [k, cells.flat()]) },
  { from: 'pools.json', column: 'drawer.practice', to: 'task', rows: (s) => [['drawer.practice', s.pools?.['drawer.practice']]] },
  // jieyin.json: the clue a seal is (its realm follows the seal's: tupu-catalog.js usedRealms)
  { from: 'levels/jieyin.json', column: 'seals.clue', to: 'clue', rows: (s) => Object.entries(s.jieyin?.seals ?? {}).filter(([k]) => !k.startsWith('_')).map(([k, v]) => [k, v?.clue]) },
  // levels.json: the levels table — its game, its place in the story, what it uses
  { from: 'levels.json', column: 'game', to: 'game', rows: (s) => (s.levels?.levels ?? []).map((r) => [r.id, r.game]) },
  { from: 'levels.json', column: 'story.task', to: 'task', rows: (s) => (s.levels?.levels ?? []).map((r) => [r.id, r.story?.task]) },
  { from: 'levels.json', column: 'story.scene', to: 'scene', rows: (s) => (s.levels?.levels ?? []).map((r) => [r.id, r.story?.scene]) },
  { from: 'levels.json', column: 'near', to: 'scene', rows: (s) => (s.levels?.levels ?? []).map((r) => [r.id, r.near]) },
  { from: 'levels.json', column: 'uses.clues', to: 'clue', rows: (s) => (s.levels?.levels ?? []).map((r) => [r.id, r.uses?.clues]) },
  { from: 'levels.json', column: 'story_uses', to: 'clue', rows: (s) => (s.levels?.levels ?? []).map((r) => [r.id, r.story_uses]) },
  { from: 'levels.json', column: 'beat_uses', to: 'beat', rows: (s) => [['beat_uses', Object.keys(s.levels?.beat_uses ?? {})]] },
  { from: 'levels.json', column: 'beat_uses.*', to: 'clue', rows: (s) => Object.entries(s.levels?.beat_uses ?? {}) },
  { from: 'levels.json', column: 'uses.items', to: 'thing', rows: (s) => (s.levels?.levels ?? []).map((r) => [r.id, r.uses?.items]) },
  { from: 'levels.json', column: 'uses.beasts', to: 'beast', rows: (s) => (s.levels?.levels ?? []).map((r) => [r.id, r.uses?.beasts]) },
  { from: 'levels.json', column: 'uses.creatures', to: 'creature', rows: (s) => (s.levels?.levels ?? []).map((r) => [r.id, r.uses?.creatures]) },
  { from: 'levels.json', column: 'uses.seals', to: 'seal', rows: (s) => (s.levels?.levels ?? []).map((r) => [r.id, r.uses?.seals]) },
];

/** Every id a declared column cites that its table does not hold: [{ from, column, row, id, to }]. */
export function brokenRefs(src) {
  const sets = new Map();
  const has = (to, id) => {
    if (LOOKUP[to]) return LOOKUP[to](src, id);
    if (!sets.has(to)) sets.set(to, new Set(TABLES[to](src)));
    return sets.get(to).has(id);
  };
  const out = [];
  for (const ref of REFS) {
    for (const [row, v] of ref.rows(src)) for (const id of list(v)) if (!has(ref.to, id)) out.push({ from: ref.from, column: ref.column, row, id, to: ref.to });
  }
  return out;
}
