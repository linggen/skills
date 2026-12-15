// tupu-catalog.js — the 图谱: the 游戏厅 as four card views (Hanli 2026-12-09: 「可以, 叫图谱, 原型改成4个视图」 — 游戏 · 剧情 ·
// 物品 · 法术技能). No DOM: tupu.js draws it, tests/tupu-catalog.test.mjs holds it.
//
// The ONE place for what a level card carries:
//   · which clues it uses — `cluesOf` (the 图谱's entries — the book's things, each in its own table and mapped to the ids the data
//     uses — are read by `entriesOf`, the one reader: skills.json, and the `tupu` of a row of items, creatures, people, places; and
//     the elements of a ladder the book never meets, 残局's mate patterns, made by `ladderEntries` from its series);
//   · which 手印 it offers — `sealsOf` (worlds/jiuding/levels/jieyin.json and each 塔防 kit's own rows);
//   · the realm tag a card carries — `realmOf` (a clue's phase its table's row WRITES; a level's, the levels table's row — `levelKey` names
//     the row, worlds/jiuding/levels.json holds it, tools/levels-table.mjs makes it; Hanli 2026-12-09: 「这个表其实和现在的图谱页面是对应的」);
//   · the cards of each view, in their order — `gamesView`, `storyView`, `clueUses`, `sealCards`, `entryClues`; the small games met
//     beside the story (the 小游戏抽屉's kinds, and 问签 in the 剧情 view) — `besideCards`, read from games.json `tupu.beside`.
// What is listed and which 回 a row is stays arcade-catalog.js's (gameTiles, huiOfRow): this file builds on it.
import { gameTiles, huiOfTask, huiTag, tileWeight } from './arcade-catalog.js';
import { storyCellOf } from './story-cell.mjs';
import { bookEntries } from './book-order.js';
import { movesOf as sadoushouMoves } from './games/sadoushou/core.js';
import { castRows } from './games/jieyin/cast.js';
import { phaseScale } from './state.mjs';
import { MATES } from './games/xiangqi-puzzles.js';

/* ── what the page shows ── */

/** The 图谱's own tables, games.json `tupu` (the page draws from data, never a list kept here — doc/design.md § The 图谱: the
    game's data tables): `prime` the 精品 types in the 游戏 view's order, [mechanic, colour letters (tupu.css `--td` …), legend name], every
    other type one folded 其他 section after them; `fams` a type outside them with a family of its own (对话 → 'chat'); `icons`
    the clue kinds a card shows as icons, in order; `items` · `skills` the 物品 and 法术技能 views, [title, kinds] a section;
    `taskFiles` the task files the page reads for what a task gives or needs (worlds/jiuding/tasks/<f>.json); `placeFiles` the
    places files that hold a place of the book (worlds/jiuding/places/<f>.json); `order` the entries' order (entriesOf); `beside`
    the small games met beside the story, a card each (besideCards). */
export function tablesOf(reg) {
  const t = reg?.tupu ?? {}, secs = (list) => (list ?? []).map((x) => [x.title, x.kinds]);
  return {
    prime: (t.prime ?? []).map((x) => [x.mechanic, x.fam, x.name ?? { zh: x.mechanic }, [x.mechanic, ...(x.also ?? [])]]), fams: t.fams ?? {}, icons: t.icons ?? [], items: secs(t.items), skills: secs(t.skills),
    taskFiles: t.task_files ?? [], placeFiles: t.place_files ?? [], order: t.order ?? [], beside: t.beside ?? [],
  };
}
/** A type's family (a card's colour): a 精品 type's letters, a type's own (`fams`), else 'other'. */
/** A 精品 type holds its own mechanic and any it names `also` (节奏: 砸寨's 投掷 too) — the one match of a game to its type. */
const inType = (type, mechanic) => type[3].includes(mechanic);
export const famOf = (tables, mechanic) => tables.prime.find((x) => inType(x, mechanic))?.[1] ?? tables.fams[mechanic] ?? 'other';

/* ── the reading order ── */

/** The 回 of 卷一 as the book reads them (古1 古2 今1 古3 …): the 剧情 view's order and the 掐诀 gate's. Tags, 「古1」. */
export const readingOrder = (book) => bookEntries(book).filter((h) => h.volume).map(huiTag);

/* ── a level's definition ── */

const rowsOf = (reg, game) => reg.games.filter((g) => g.id === game);
/** The level a row plays by its own deal (`data.lv`, `data.level`), or null. */
export const levelIdOf = (row) => row?.data?.lv ?? row?.data?.level ?? null;
/** A level's definition by (game, id): the game's own kit file (levels/<game>.json), then its registry rows' `levels`, then the
    兽潮 ladders (levels/tide.json). Ids repeat across kits (守墙关's and 撒豆布阵's `shanmen`), so a game looks only in its own. */
export function levelDef(src, game, id) {
  if (id == null) return null;
  const pools = [src.kits?.[game]?.levels, ...rowsOf(src.reg, game).flatMap((g) => [g.levels, g.data?.levels]), src.tide?.[game]?.levels];
  for (const p of pools) {
    const l = Array.isArray(p) ? p.find((x) => x && typeof x === 'object' && x.id === id) : null;
    if (l) return l;
  }
  return null;
}

/* ── clues ── */

/** The beasts a 塔防 level sends (its `waves`, `lanes`, `tide`; its 大妖 `boss`, one or a list, and the crowd it brings; a 头目 it
    writes, `leader.kind`): a [kind, count…] row, or a row's `beast` / `kind` / `type`; and 撒豆冲关's hordes (`track` rows of
    `type: "horde"`, their `beasts` — the rest of a track, gates and hazards, is no beast). The realm pass, step 2 (2026-12-10). */
export function beastsOf(def) {
  const out = new Set();
  const walk = (x) => {
    if (Array.isArray(x)) {
      if (typeof x[0] === 'string' && x.length >= 2 && typeof x[1] === 'number') out.add(x[0]);
      x.forEach(walk);
    } else if (x && typeof x === 'object') {
      for (const [k, v] of Object.entries(x)) { if (['beast', 'kind', 'type'].includes(k) && typeof v === 'string') out.add(v); walk(v); }
    }
  };
  for (const k of ['waves', 'lanes', 'tide']) walk(def?.[k]);
  // a 守墙关 头目 comes in its waves as `leader` (shouqiang/core.js LEADER): never a beast's name itself
  out.delete('leader');
  // a 大妖 is its `beast` and the crowd it brings (its `charge.kind` is a move, no beast)
  for (const b of [def?.boss ?? []].flat()) { if (typeof b?.beast === 'string') out.add(b.beast); walk(b?.crowd?.beasts); }
  if (typeof def?.leader?.kind === 'string') out.add(def.leader.kind);
  for (const row of Array.isArray(def?.track) ? def.track : []) if (row?.type === 'horde') walk(row.beasts);
  return out;
}
/** The towers and cards a 塔防 level plays under their kit's own names: a tower its `skin` does not rename, a card when the level
    has no skin and names none of its cards itself (守白菜's 竹竿 · 抬鹿下山's 爷爷的弓 are the story's, not 剑阵). */
export function plainTowersOf(def) {
  if (!def) return new Set();
  const skin = def.skin ?? {};
  const cards = (def.cards ?? []).map((c) => (typeof c === 'string' ? c : c?.id ?? ''));
  const named = (def.cards ?? []).some((c) => c && typeof c === 'object' && c.name);
  return new Set([...(def.towers ?? []).filter((t) => !(t in skin)), ...(def.skin || named ? [] : cards)]);
}
/** What a task gives or needs, by item id: its `grant.item`, `gives.bag`, and what a 开炉 deal puts in the pot or takes out. */
export function taskItems(task) {
  const pot = task?.deal?.story?.pot ?? {};
  return new Set([task?.grant?.item, ...[task?.gives?.bag].flat(), ...(pot.in ?? []), ...(pot.out ?? [])].filter((x) => typeof x === 'string'));
}

/* ── the levels table ── */

/**
 * THE ONE PLACE that names a level: `game.key` (worlds/jiuding/levels.json `id`; an id once used is never renamed). The key is the
 * level's own id in its game where it has one — a 斗法 fight's key (`foe`, levels/kapai.json), a chip's level (`lv`), the level a
 * row deals (`data.lv` / `data.level`) — else the task the row plays, else the chat it opens, else the game itself (a game of one
 * board). tools/levels-table.mjs writes the table by it and the page reads a card's row by it; two rows that come to one key play
 * the same level and are one row of the table.
 */
export function levelKey(game, { foe = null, lv = null, row = null } = {}) {
  return `${game}.${foe ?? lv ?? levelIdOf(row) ?? row?.task ?? row?.data?.chat ?? game}`;
}
/** A 游戏厅 chip's level id: the cell's, for a story board no row names (arcade-catalog.js gameTiles); else its level on `row`. */
export const chipKey = (game, chip, row) => (chip.cell ? chip.cell.id : levelKey(game, { lv: chip.lv, row }));
/** The story board a chip's 试玩 opens (a game the model plays: `&row=<task>`, arcade-board.js arcadePlayUrl): its cell's, else its row's. */
export const chipTask = (chip, row) => (chip.cell ? chip.cell.story.task : row?.task ?? null);

/* ── the 图谱's entries ── */

/* The tables an entry lives in (worlds/jiuding/<file>): the link column its own row stands in (an item's entry names its own item
   first under `items`; a person's or a place's row is no id the data uses), and whether the 图鉴 links its rows by id (codex.json
   `kinds`: people, creatures, items). */
const ENTRY_TABLES = { skills: { own: null }, items: { own: 'items', codex: true }, creatures: { own: 'creatures', codex: true }, people: { own: null, codex: true }, places: { own: null } };
const tableOfFile = (f) => (f.startsWith('places/') ? 'places' : f.replace(/\.json$/, ''));
/** The files the 图谱's entries are read from, under worlds/jiuding/: skills.json, items.json, creatures.json, people.json, the
    places files games.json `tupu.place_files` names, and codex.json (the scene a thing with a 图鉴 card is first met in). Every reader (tupu-page.js tupuData, tools/levels-table.mjs, the phone's
    tool/lingjing_tupu.mjs, the tests) reads these and hands them to `tupuContext` as `things`: { [file]: its parsed JSON }. */
export const entryFiles = (reg) => [...Object.keys(ENTRY_TABLES).filter((t) => t !== 'places').map((t) => `${t}.json`), ...tablesOf(reg).placeFiles.map((f) => `places/${f}.json`), 'codex.json'];
/** `things` for tupuContext, read by a caller's own `read(file under worlds/jiuding/)`. */
export const readThings = (reg, read) => Object.fromEntries(entryFiles(reg).map((f) => [f, read(f)]));

/** The scene a game row's thing is first met in, where its 图鉴 entry writes one (codex.json `first.scene`: it brings the meet card on
    the stage, rules/codex.mjs meetsOf) — that decides, and the row's `tupu` writes no `scene` (tests/tupu-entries.test.mjs). The
    图鉴's `first.book` (the book's 回 of its card) is another fact and is not read here. */
export const codexScene = (codex, id) => codex?.entries?.[id]?.first?.scene ?? null;
/* An entry a game row carries (`tupu`): the row's name and art unless the entry writes its own (the book's name — 饭桶（小铜炉）for
   the item 小铜炉 — or an icon other than the row's art, or none: `icon: null`), the scene its 图鉴 card writes (codexScene) else its
   own, and the row itself first in its link column. */
function rowEntry(row, t0, codex) {
  const { name, icon, ...t } = row.tupu;
  const e = { ...t, name: name ?? row.name, icon: icon !== undefined ? icon : row.art ?? null };
  const met = t0.codex ? codexScene(codex, row.id) : null;
  if (met) e.scene = met;
  if (t0.own) e[t0.own] = [row.id, ...(t[t0.own] ?? [])];
  return e;
}
/**
 * THE ONE PLACE the 图谱's entries are read (doc/design.md § The 图谱: the game's data tables — clues.json folded into the tables,
 * 图谱 step 7): [{ id, kind, name, first, scene, realm, realm_note?, book, icon, items?, creatures?, cards?, beasts?, towers? }].
 *   · skills.json: a row a 符 · 印 · 诀, the entry itself;
 *   · items · creatures · people · places: a row the game uses carries its entry as `tupu` (rowEntry); a thing the book has and the
 *     game does not is a row of the file's `tupu_only` list, the entry itself — the rules read neither (tests/tupu-entries.test.mjs).
 * The id is the 图谱's own (爷爷的弓 is `gong`, its item `old-bow`): the page and levels.json `uses.clues` name it; never renamed.
 * In games.json `tupu.order` (a card's icons, a section's ties); an entry it does not list comes after, in its file's order.
 * `files`: { [file under worlds/jiuding/]: parsed } (entryFiles).
 */
export function entriesOf(files, order = []) {
  const out = [];
  for (const [f, doc] of Object.entries(files ?? {})) {
    const t = ENTRY_TABLES[tableOfFile(f)];
    if (!t || !doc) continue;
    for (const row of doc[tableOfFile(f)] ?? []) if (row?.tupu) out.push(rowEntry(row, t, files['codex.json']));
    if (tableOfFile(f) === 'skills') out.push(...(doc.skills ?? []));
    out.push(...(doc.tupu_only ?? []));
  }
  const at = (e) => { const i = order.indexOf(e.id); return i < 0 ? Infinity : i; };
  return out.map((e, i) => [e, i]).sort((a, b) => (at(a[0]) === at(b[0]) ? a[1] - b[1] : at(a[0]) < at(b[0]) ? -1 : 1)).map(([e]) => e);
}

/* The names of a series' elements, by game: a series the book never meets that names its elements in the 图谱 (games.json
   `series.<game>.tupu`, the entries' kind) reads them here — 残局's mate patterns (Hanli 2026-12-13: a pattern's name lights once won). */
const ELEMENT_NAMES = { xiangqi: MATES };
/** A ladder entry's id: the game and the element (`xiangqi-baimian`). tupu-page.js lights the ones the save has won by it. */
export const ladderEntryId = (game, element) => `${game}-${element}`;
/**
 * The 图谱's entries that are a ladder's own (the review of 象棋, § 4.3 (2) — 「赢了点亮杀法名（图谱）」): each element of a series that
 * declares `tupu` (its kind; 残局: 杀), in the series' `order` — its name the game's (ELEMENT_NAMES), its realm the grade of the lowest
 * level holding it (the level that teaches it, rules/series.mjs ownTaught), and under `levels` the levels-table ids of the levels
 * that hold it (cluesOf reads them: a level card carries its patterns). No 回 (`first` null, `book` []): the story never meets
 * them; `ladder` names the game.
 */
export function ladderEntries(reg) {
  const out = [];
  for (const [game, spec] of Object.entries(reg?.series ?? {})) {
    if (!spec?.tupu || !ELEMENT_NAMES[game] || !Array.isArray(spec.levels)) continue;
    const holding = (k) => spec.levels.filter((l) => (l[spec.elements.list] ?? []).includes(k));
    for (const k of spec.order ?? []) {
      const lv = holding(k);
      out.push({ id: ladderEntryId(game, k), kind: spec.tupu, name: ELEMENT_NAMES[game][k], first: null, book: [], icon: null, realm: lv[0]?.grade ?? null, ladder: game, levels: lv.map((l) => levelKey(game, { lv: l.id })) });
    }
  }
  return out;
}

/** Every entry of the 图谱: the book's things (entriesOf) and the ladders' own (ladderEntries). What a level may cite as a clue. */
export const tupuEntries = (things, reg) => [...entriesOf(things, tablesOf(reg).order), ...ladderEntries(reg)];

/** The beat a level row's hand-written `story_uses` is keyed by: the task its story cell plays, or the 斗法 fight. A tombstone none. */
export const beatOfRow = (r) => (r?.story?.cut ? null : r?.story?.task ?? r?.story?.fight ?? null);
/** The entries read once: each, and every id the data uses mapped back to the entries that carry it. `uses`: a beat of the story (a
    task, a fight, `riddle:<id>` …) → the entries the story says it uses though no field shows it — written by hand on the level's
    row of the levels table (`story_uses`, keyed by beatOfRow), or, for a beat that is no level, under levels.json `beat_uses`. */
export function clueIndex(clues, levels) {
  const by = (key) => {
    const m = new Map();
    for (const c of clues) for (const id of c[key] ?? []) m.set(id, [...(m.get(id) ?? []), c.id]);
    return m;
  };
  const uses = new Map(Object.entries(levels?.beat_uses ?? {}));
  for (const r of levels?.levels ?? []) if (r.story_uses?.length && beatOfRow(r)) uses.set(beatOfRow(r), [...(uses.get(beatOfRow(r)) ?? []), ...r.story_uses]);
  return { clues, byId: new Map(clues.map((c) => [c.id, c])), beasts: by('beasts'), towers: by('towers'), items: by('items'), uses, creatures: by('creatures'), levels: by('levels') };
}

/**
 * THE ONE PLACE that decides which clues a level uses: [clue id], in the entries' order (entriesOf).
 *   · read from the level's own data — the beasts it sends (`beasts`) and the kit's towers it plays unrenamed (`towers`);
 *   · read from its story tasks — what each gives or needs (`items`);
 *   · and what the levels table writes a beat uses (`story_uses`: the rest — a 格斗 bout's opponent, a 躲避障碍 run's 身法 — which no
 *     field says; clueIndex);
 *   · a 斗法 fight's foe, by its creature id (`creatures`) — a beast of the pools is met by no task, so it is never looked up as one;
 *   · a ladder's elements its level holds (ladderEntries `levels`: 残局's mate patterns), by the level's levels-table id.
 * `def`: the level's definition (levelDef) or null; `tasks`: the story's task ids (a beat that is no task: 'piece:<id>' …);
 * `foes`: the creature ids a 斗法 card fights; `id`: the level's levels-table id (levelKey).
 */
export function cluesOf(ix, taskById, { def = null, tasks = [], foes = [], id = null } = {}) {
  const hit = new Set();
  const add = (list) => (list ?? []).forEach((id) => hit.add(id));
  if (id) add(ix.levels?.get(id));
  for (const id of foes) add(ix.creatures.get(id));
  for (const b of beastsOf(def)) add(ix.beasts.get(b));
  for (const t of plainTowersOf(def)) add(ix.towers.get(t));
  for (const id of tasks) {
    add(ix.uses.get(id));
    for (const item of taskItems(taskById?.get(id))) add(ix.items.get(item));
  }
  return ix.clues.filter((c) => hit.has(c.id)).map((c) => c.id);
}

/* ── 手印 ── */

const nameZh = (n, lang = 'zh') => (typeof n === 'string' ? n : n?.[lang] ?? n?.zh ?? '');
/** The marks that open the 法术 (a move row's `from.marks`: 古六's 掐诀). */
const gateMarks = (rows) => [...new Set(rows.flatMap((m) => m?.from?.marks ?? []))];
/** The tasks whose `marks` hand out the 掐诀 marks the 法术 wait on. */
function gateTasks(src) {
  const marks = new Set(gateMarks([...(src.jieyin?.hosts?.shoulu?.moves ?? []), ...(src.kits?.shouqiang?.jieyin?.moves ?? [])]));
  return [...(src.taskById?.values() ?? [])].filter((t) => Object.values(t.marks ?? {}).some((m) => marks.has(m)));
}
/** The 回 the 掐诀 marks are first given in (the task whose `marks` hand them out, the 回 it is played in), as a reading index. */
export function learnedAt(src, order) {
  const at = gateTasks(src)
    .map((t) => huiOfTask(src.table, t.id)).filter(Boolean)
    .map((h) => order.indexOf(huiTag(h))).filter((i) => i >= 0);
  return at.length ? Math.min(...at) : Infinity;
}

/** A move's seals, the one-hand sequence (a phone) and the two-hand one (a Mac) where it has one: the host row's own `seals`,
    else its 法术's 文 (jieyin.json `spells`), else its 小招's shape (`doufa.xiao`), else a 大招's sequence (`doufa.da` → `moves`).
    A 拳劲 is a fist, no seal: []. */
export function sealsOfMove(jy, row) {
  const id = row.jieyin ?? row.id;
  if (row.seals) return { phone: row.seals, desk: row.seals };
  const spell = jy?.spells?.[id];
  if (spell?.wen) return { phone: [spell.wen], desk: [spell.wen] };
  const xiao = jy?.doufa?.xiao?.[id];
  if (xiao) return jy?.seals?.[xiao.shape] ? { phone: [xiao.shape], desk: [xiao.shape] } : { phone: [], desk: [] };
  const da = jy?.doufa?.da?.[id], seq = jy?.moves?.[da?.move ?? id];
  return { phone: seq?.phone ?? [], desk: seq?.desk ?? seq?.phone ?? [] };
}

/* Every move row a host may offer, on any level (hostRows below, per level): 守家's, 守墙关's and both of 撒豆布阵's sets. */
const allHostRows = (src) => [...Object.values(src.jieyin?.hosts ?? {}).flatMap((h) => h?.moves ?? []), ...(src.kits?.shouqiang?.jieyin?.moves ?? []),
  ...Object.entries(src.kits?.sadoushou?.jieyinSets ?? {}).filter(([k]) => !k.startsWith('_')).flatMap(([, set]) => set)];
/* The row a host offers on a level, as its game reads it — the level's one `cast` (games/jieyin/cast.js castRows, called, not
   copied; Hanli 2026-12-10: 「每次施法用固定的一个」):
   守家 — of jieyin.json `hosts.shoulu.moves` (games/shoulu.js offerJieyin);
   守墙关 — of the kit's `jieyin.moves`, none on a level whose own `jieyin` is false (games/shouqiang.js mount);
   撒豆布阵 — of the level's own set (games/sadoushou/core.js movesOf, called, not copied);
   结印 — a lesson level's own `sequence`, one row. Any other game offers none. */
function hostRows(src, game, def, open) {
  const shoulu = src.jieyin?.hosts?.shoulu, wall = src.kits?.shouqiang?.jieyin;
  if (game === 'shoulu') return castRows(shoulu?.moves, def, shoulu?.cast, open);
  if (game === 'shouqiang') return def?.jieyin === false ? [] : castRows(wall?.moves, def, wall?.cast, open);
  if (game === 'sadoushou') return def ? sadoushouMoves(src.kits?.sadoushou ?? {}, def, open) : [];
  if (game === 'jieyin' && Array.isArray(def?.sequence)) return [{ id: def.id, name: def.title, seals: def.sequence }];
  return [];
}
/**
 * THE ONE PLACE the 图谱 reads which 手印 a level offers: [{ id, name, phone: [seal id], desk: [seal id] }] — its one cast (one
 * row; none on a level that offers none).
 * A 法术 behind the 掐诀 marks (a row's `from.marks`) comes only once the level is played at or after the 回 that gives them
 * (`learned`) — before, the host's own 飞剑 stands in (cast.js castRows); the 游戏厅 deals a level with no marks, so a level off
 * the story offers its own (as games/shoulu.js gateOpen).
 */
export function sealsOf(src, { game, def = null, learned = true }) {
  return hostRows(src, game, def, (m) => learned || !m.from).map((m) => ({ id: m.id, name: nameZh(m.name), ...sealsOfMove(src.jieyin, m) }));
}

/* ── realms ── */

const STAGE_SHORT = { zero: '零', xiao: '小', zhong: '中', da: '大' };
/** A side line's word in front of its tags: 今·生·小 is 今's 新生小成, on 今's own ladder (ladder.json `lines`). */
const LINE_SHORT = { jin: '今' };
/**
 * The realm phases as one list, low to high: the book's own ladder (state.mjs phaseScale: qi-zero · qi-xiao · qi-zhong · qi-da ·
 * foundation-xiao …), then each side line's on its own tiers (今: xinsheng-xiao …). [{ id, line, name {zh, en}, short, rank }].
 * `short` is a tag: 气·小, 基·小, 今·生·小 — the last character of the realm's name and its stage; the full name is for the hover.
 */
export function realmScale(ladder) {
  const ladders = [[null, ladder?.tiers], ...Object.entries(ladder?.lines ?? {}).filter(([k, l]) => !k.startsWith('_') && l?.tiers).map(([k, l]) => [k, l.tiers])];
  return ladders.flatMap(([line, tiers]) => (tiers ? phaseScale({ ladder: { ...ladder, tiers } }) ?? [] : []).map((p) => {
    const realm = [...(tiers.find((t) => t.id === p.tier)?.name.zh ?? '')].at(-1), stage = STAGE_SHORT[p.id.slice(p.tier.length + 1)];
    return { id: p.id, line, name: p.name, short: [LINE_SHORT[line], realm, stage].filter(Boolean).join('·') };
  })).map((p, rank) => ({ ...p, rank }));
}
/**
 * THE ONE PLACE that makes a realm tag: a card's written phase id (and its `realm_note`, a stand-in to check) → { id, short, name,
 * rank, note }, or null where nothing is written (the page says 待分级). The values are WRITTEN in the data, never computed here;
 * tests/realm-tags.test.mjs holds them to the story.
 */
export function realmOf(ctx, id, note = null) {
  const p = id ? ctx.realms.get(id) : null;
  return p ? { id: p.id, short: p.short, name: p.name, rank: p.rank, note } : null;
}
/** A clue's realm tag (its table's `realm`, `realm_note`). */
export const clueRealm = (ctx, clue) => realmOf(ctx, clue.realm, clue.realm_note ?? null);
/** A level card's realm: its row of the levels table (levelKey), the phase written there; null where the table has none (待分级). */
const levelRealm = (ctx, id) => (id ? realmOf(ctx, ctx.levelById.get(id)?.realm) : null);
/* ── a level's realm against what it uses (图谱 step 9) ── */

/**
 * From which realm a 手印 may be offered: { seal id: phase id | null } (null: from the start). Hanli 2026-10-21: 「古6是系统学习,
 * 前面可以出现简单的, 比如剑诀 等. 不展开讲用户看游戏提示就会用.」 The data says which are simple: a seal some move casts with no gate
 * (a host row's `from: null` — 飞剑's 剑诀, and the 小招' 单剑指 · 推掌) comes from the start; every other waits on the 掐诀 marks
 * (`from.marks`), so on the realm of the story level whose task hands them out (古六's 讲堂, its levels-table row).
 */
const sealMemo = new WeakMap();
export function sealRealms(ctx) {
  if (sealMemo.has(ctx)) return sealMemo.get(ctx);
  const gate = new Set(gateTasks(ctx).map((t) => t.id));
  const gateRealm = [...(ctx.levelById?.values() ?? [])].filter((r) => gate.has(r.story?.task) && r.realm)
    .map((r) => ctx.realms.get(r.realm)).filter(Boolean).sort((a, b) => a.rank - b.rank)[0]?.id ?? null;
  const open = new Set(allHostRows(ctx).filter((m) => !m.from).flatMap((m) => { const s = sealsOfMove(ctx.jieyin, m); return [...s.phone, ...s.desk]; }));
  sealMemo.set(ctx, Object.fromEntries(Object.keys(ctx.jieyin?.seals ?? {}).map((id) => [id, open.has(id) ? null : gateRealm])));
  return sealMemo.get(ctx);
}
/**
 * The realm of each thing a level uses (a levels-table row's `uses`): [{ id, realm }] — its clues of a kind the 图谱 lists as a thing
 * (games.json `tupu` items · skills: 物 丹 兽 符 印 诀 — a person or a place is none), by its entry's `realm` (a clue a seal names as
 * its own — jieyin.json `seals.<id>.clue`, 剑诀's — takes that seal's), and its seals' (sealRealms). realm null: from the start.
 */
export function usedRealms(ctx, uses = {}) {
  const seals = sealRealms(ctx), taught = new Map(Object.entries(ctx.jieyin?.seals ?? {}).filter(([, s]) => s?.clue).map(([id, s]) => [s.clue, id]));
  const things = new Set([...ctx.tables.items, ...ctx.tables.skills].flatMap(([, kinds]) => kinds));
  return [
    ...(uses.clues ?? []).filter((id) => things.has(ctx.ix.byId.get(id)?.kind))
      .map((id) => ({ id, realm: taught.has(id) ? seals[taught.get(id)] : ctx.ix.byId.get(id).realm ?? null })),
    ...(uses.seals ?? []).map((id) => ({ id, realm: seals[id] ?? null })),
  ];
}
/* The reading index of a levels-table row's 回 (its story cell's or its pool's `hui`), or -1 for a level the story does not place —
   a ladder level has no 回, so it is weighed by realm alone. */
const rowHuiAt = (ctx, row) => {
  const id = row?.story?.hui ?? row?.pool?.hui, h = id ? ctx.table?.list?.find((x) => x.id === id) : null;
  return h ? ctx.order.indexOf(huiTag(h)) : -1;
};
/* A row's beasts (its clues of kind 兽) as graded entries on the level's ladder (`lv`; null: on any line). */
const beastEntries = (ctx, row, lv) => (row?.uses?.clues ?? []).map((id) => ctx.ix.byId.get(id))
  .filter((c) => c?.kind === '兽').map((c) => ({ c, p: ctx.realms.get(c.realm) })).filter((t) => t.p && (!lv || t.p.line === lv.line));
/* A game's 妖表: the beasts any of its levels sends (the levels table's rows of that game), each once. */
const bestiaryMemo = new WeakMap();
function bestiaryOf(ctx, game) {
  if (!bestiaryMemo.has(ctx)) bestiaryMemo.set(ctx, new Map());
  const memo = bestiaryMemo.get(ctx);
  if (!memo.has(game)) {
    const ids = new Set([...(ctx.levelById?.values() ?? [])].filter((r) => r.game === game).flatMap((r) => r.uses?.clues ?? []));
    memo.set(game, [...ids].map((id) => ctx.ix.byId.get(id)).filter((c) => c?.kind === '兽'));
  }
  return memo.get(game);
}
/* BEHIND (the realm pass, step 3 — doc/design.md § The realm pass; Hanli: 「优先用同级别的, 不够用时找前面最接近的」), two findings:
   `under` — every beast the level sends counts, not only its lead (Hanli 2026-12-11: 「以守家为例, 所有关卡里都有野猪. 高阶的妖没出现过.
              类似的你都查一遍.」): a beast below the level's own phase and the one before it, or of another line (a 今 level borrowing 古's
              beasts), is under — so a 气·零 beast (野猪, 蠪侄) plays only on 零 and 小 levels;
   `lead`  — the level's leading beast (its highest; a 斗法 pool's row: the highest of that pool as met by its 回) is below the highest
              beast its game sends that is not above the level and has been met by its 回 (an entry's `first`; a ladder level: by realm
              alone): `best`.
   { lead, best, under } or null. */
function behindOf(ctx, row, lv) {
  const at = rowHuiAt(ctx, row);
  const under = beastEntries(ctx, row, null).filter((t) => t.p.line !== lv.line || t.p.rank < lv.rank - 1).map((t) => t.c.id);
  const mine = row.pool
    ? [...ctx.levelById.values()].filter((r) => r.game === row.game && r.pool?.id === row.pool.id && rowHuiAt(ctx, r) <= at).flatMap((r) => beastEntries(ctx, r, lv))
    : beastEntries(ctx, row, lv);
  const top = (list) => list.reduce((a, b) => (!a || b.p.rank > a.p.rank ? b : a), null);
  const lead = top(mine);
  const best = lead && top(bestiaryOf(ctx, row.game).map((c) => ({ c, p: ctx.realms.get(c.realm) }))
    .filter((t) => t.p && t.p.line === lv.line && t.p.rank <= lv.rank && (at < 0 || ctx.order.indexOf(t.c.first) <= at)));
  const low = Boolean(best && lead.p.rank < best.p.rank);
  return low || under.length ? { lead: lead?.c.id ?? null, best: low ? best.c.id : null, under } : null;
}
/**
 * THE ONE PLACE that weighs a level's realm against what it uses (Hanli 2026-12-09: 「练气.中的游戏, 尽量使用练气中的妖, 物品, 手印.
 * 前面的也可以用, 优先用同级别的, 不够用时找前面最接近的」). On one ladder only (古's, or a side line's own):
 *   `hard`   — the things of a later realm than the level;
 *   `ahead`  — the things the story has not shown by the level's 回 (an entry whose `first` is a later 回 of the level's line), and the
 *              `hard` ones (a ladder level has no 回: its realm is its only clock). Hanli 2026-12-10: 「可以, 尽量不要, 但允许例外」 — each
 *              must be named in the row's hand-written `ahead_ok` ({ id: why }), or tests/levels-table.test.mjs fails;
 *   `behind` — { lead, best, under } (behindOf): a beast it sends below its own phase and the one before (`under`), or its leading
 *              beast below the nearest its game has (`best`): the row must write `realm_hold` (why — a book reason), or
 *              tests/levels-table.test.mjs fails; a hold with nothing behind is stale and fails too;
 *   `low`    — every graded thing two phases or more below it (the builder's 图谱 shows a hint; nothing fails).
 */
export function realmFit(ctx, row) {
  const lv = ctx.realms.get(row?.realm);
  if (!lv) return { hard: [], ahead: [], behind: null, low: false };
  const graded = usedRealms(ctx, row.uses).map((t) => ({ ...t, p: ctx.realms.get(t.realm) })).filter((t) => t.p && t.p.line === lv.line);
  const hard = graded.filter((t) => t.p.rank > lv.rank).map(({ id, realm }) => ({ id, realm }));
  const at = rowHuiAt(ctx, row), jin = (tag) => String(tag ?? '').startsWith('今');
  const early = at < 0 ? [] : (row.uses?.clues ?? []).map((id) => ctx.ix.byId.get(id))
    .filter((c) => c?.first && jin(c.first) === jin(ctx.order[at]) && ctx.order.indexOf(c.first) > at).map((c) => ({ id: c.id, first: c.first }));
  return {
    hard,
    ahead: [...hard, ...early.filter((t) => !hard.some((h) => h.id === t.id))],
    behind: behindOf(ctx, row, lv),
    low: graded.length > 0 && graded.every((t) => t.p.rank <= lv.rank - 2),
  };
}
/** 物品 · 法术技能: the clues of a section's kinds by realm, then the 回 they are first met in; no realm last. */
export function entryClues(ctx, kinds) {
  const rank = (c) => clueRealm(ctx, c)?.rank ?? Infinity, at = (c) => ctx.order.indexOf(c.first);
  return ctx.ix.clues.filter((c) => kinds.includes(c.kind)).sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) < rank(b) ? -1 : 1) || at(a) - at(b));
}

/* ── the views ── */

/** Everything the views read, built once: `src` = { reg, table, book, kits, tide, rhythm, things (entryFiles' files), tasks ([task]),
    levels (worlds/jiuding/levels.json: a level's realm), fights (levels/kapai.json: 斗法's foes) }. */
export function tupuContext(src, opts = {}) {
  const order = readingOrder(src.book);
  const taskById = new Map((src.tasks ?? []).map((t) => [t.id, t]));
  const rowOfTask = new Map(src.reg.games.map((g, n) => [g, n]).filter(([g]) => g.task && !g.replaced && !g.test).map(([g, n]) => [g.task, n]));
  const realms = new Map(realmScale(src.ladder).map((p) => [p.id, p]));
  const levelById = new Map((src.levels?.levels ?? []).map((r) => [r.id, r]));
  const ctx = { ...src, jieyin: src.kits?.jieyin ?? src.jieyin, tables: tablesOf(src.reg), order, taskById, rowOfTask, realms, levelById, ix: clueIndex(tupuEntries(src.things, src.reg).filter((entry) => !opts.player || !entry.later_volume), src.levels), opts };
  ctx.learnAt = learnedAt(ctx, order);
  return ctx;
}
export const learnedFor = (ctx, huis) => !huis.length || huis.some((h) => ctx.order.indexOf(h) >= ctx.learnAt);

/** A level card: its levels-table id (`id`, levelKey; null for a beat that is no level), what it plays (`n` the registry row,
    `lv` the level, `foe` a 斗法 fight and `foes` its creature), the story boards that play it (`tasks`), its 回 tags, the
    level's definition (`def`, levelDef; null where none is known), its realm (the table's, a tag or null), its clues and its
    seals. */
/** A level's `how` in Chinese: a string, `{zh, en}`, or `{zh: {desk, touch}}` (the desk's line). */
const howLine = (how) => { const zh = typeof how === 'string' ? how : how?.zh; return typeof zh === 'string' ? zh : zh?.desk ?? null; };
function card(ctx, { id = null, game, k, name, n, lv = null, foe = null, foes = [], huis = [], tasks = [], task = null, def = null }) {
  return {
    id, game, k, name, n, lv, foe, huis, tasks, task, def, realm: levelRealm(ctx, id),
    how: howLine(def?.how), // the level's own line (心魔's layers say what each adds)
    clues: cluesOf(ctx.ix, ctx.taskById, { def, tasks, foes, id }),
    seals: sealsOf(ctx, { game, def, learned: learnedFor(ctx, huis) }),
  };
}
/** The story's 斗法 fights in the book's order (rhythm.json `fight` items): the 斗法 game's levels. */
function fights(ctx) {
  const seen = new Set(), out = [];
  for (const c of ctx.rhythm?.chapters ?? []) for (const h of c.huis) for (const it of h.items) {
    if (it.kind !== 'fight' || seen.has(it.id)) continue;
    const hui = ctx.table.byLabel.get(h.label?.zh);
    if (!hui) continue;
    seen.add(it.id);
    out.push({ it, tag: huiTag(hui) });
  }
  return out;
}

/** 斗法's foes, every one its picker plays (levels/kapai.json `fights`, in the book's order): the story's fights, tagged with the 回
    the story plays them in, and the beasts of the pools (降妖 · 妖兽出没 · 秘境), off the story. */
function foeCards(ctx, tile) {
  const story = new Map(fights(ctx).map(({ it, tag }) => [it.key, { it, tag }]));
  return (ctx.fights?.fights ?? []).map((f, i) => {
    const s = story.get(f.key);
    return card(ctx, { id: levelKey(tile.id, { foe: f.key }), game: tile.id, k: i + 1, name: f.name?.zh ?? f.id, n: tile.n, foe: f.key, foes: [f.id], huis: s ? [s.tag] : [], tasks: s ? [s.it.id] : [] });
  });
}
/** A game's cards: a tile's chips (arcade-catalog.js gameTiles, in its order — Hanli: 「游戏视图按照关卡排序, 不按剧情排」), or,
    for 斗法 (one row, a picker), its foes. A game of one board is one card (named by its row, else the page names it after its
    game). */
function gameCards(ctx, tile) {
  const reg = ctx.reg;
  if (tile.row?.mechanic === '斗法' && !tile.levels.length) return foeCards(ctx, tile);
  const chips = tile.levels.length ? tile.levels : [{ lv: null, n: tile.n, name: nameZh(tile.row?.name), tasks: tile.tasks, tags: tile.tags }];
  return chips.map((c, i) => {
    const row = reg.games[c.n];
    const def = levelDef(ctx, tile.id, c.lv ?? (c.cell ? c.cell.level : levelIdOf(row)));
    return card(ctx, { id: chipKey(tile.id, c, row), game: tile.id, k: i + 1, name: c.name, n: c.n, lv: c.lv, huis: c.tags, tasks: c.tasks, task: chipTask(c, row), def });
  });
}

/** THE ONE PLACE that orders a game's cards: by realm, low to high (气·零 → 气·小 … → 筑基, then the side lines' 今·生 …), the tile's
    order kept within a realm; a card with no realm written (待分级) last. Numbered after (`k`); `tileK` keeps its number in the
    tile, the order the levels table keeps (tools/levels-table.mjs cardsOf). Hanli 2026-12-15 (the 图谱's 撒豆布阵):
    「撒豆布阵的关卡应该按等级排列, 前面的是练气0, 一直到1,2,3.. 到筑基」 · 「其他游戏的关卡也这么排」. */
export function byRealm(cards) {
  const rankOf = (c) => c.realm?.rank ?? Infinity;
  return cards.map((c, i) => [c, i]).sort((a, b) => rankOf(a[0]) - rankOf(b[0]) || a[1] - b[1]).map(([c], i) => ({ ...c, k: i + 1, tileK: c.k }));
}

/** A type's games, the one holding most levels first (as arcade-catalog.js typeSections orders the types); ties keep the registry's. */
const byWeight = (tiles) => tiles.map((t, i) => [t, i]).sort((a, b) => tileWeight(b[0]) - tileWeight(a[0]) || a[1] - b[1]).map(([t]) => t);
/**
 * 游戏: { prime: [{ mechanic, fam, games }], other: [game] } — a section a 精品 type (`tupu.prime`'s order), its games most levels first,
 * then every other type's games, the same way. A game: { id, tile, mechanic, fam, cards }.
 */
export function gamesView(ctx, tiles) {
  const game = (t) => ({ id: t.id, tile: t, mechanic: t.mechanic, fam: famOf(ctx.tables, t.mechanic), cards: byRealm(gameCards(ctx, t)) });
  return {
    prime: ctx.tables.prime.map((x) => ({ mechanic: x[0], fam: x[1], games: byWeight(tiles.filter((t) => inType(x, t.mechanic))).map(game) })).filter((s) => s.games.length),
    other: byWeight(tiles.filter((t) => !ctx.tables.prime.some((x) => inType(x, t.mechanic)))).map(game),
  };
}

const BEAT_KINDS = new Set(['piece', 'seen', 'riddle', 'breakthrough']);
/**
 * 剧情: [{ tag, label, chapter, firsts, cards }] — a 回 a section in the book's reading order (古1 古2 今1 古3 …: the story as it
 * is read), what it brings FIRST (clue ids whose `first` is this 回, the icon kinds only), then a card a beat in order: a board
 * (its game's level, played where its chip plays), a fight (斗法, its foe), or a 大场面 · 察看 · 谜 · 突破 (no play); and a
 * daily game out of the drawer (问签, `beat: 'daily'`, its row in `daily`) last in the 回 that first opens it.
 * `tiles`: the page's (a row the player's page leaves out plays nothing here).
 */
export function storyView(ctx, tiles) {
  const place = new Map();
  for (const t of tiles) {
    const put = (task, chip) => place.set(task, [...(place.get(task) ?? []), { tile: t, chip }]);
    t.levels.forEach((l) => l.tasks.forEach((task) => put(task, l)));
    t.tasks.forEach((task) => put(task, { lv: null, n: t.n }));
  }
  const kapai = tiles.find((t) => t.mechanic === '斗法');
  const rowOfTask = ctx.rowOfTask;
  const out = [];
  for (const c of ctx.rhythm?.chapters ?? []) for (const h of c.huis) {
    const hui = ctx.table.byLabel.get(h.label?.zh);
    if (!hui) continue;
    const tag = huiTag(hui), seen = new Set(), cards = [];
    for (const it of h.items) {
      const key = it.kind === 'board' || it.kind === 'fight' ? it.id : `${it.kind}:${it.id}`;
      if (it.kind === 'read' || seen.has(key)) continue;
      seen.add(key);
      const title = it.title?.zh ?? it.id;
      if (it.kind === 'fight') {
        cards.push({ beat: 'fight', fam: 'df', mechanic: '斗法', ...card(ctx, { id: it.key ? levelKey('kapai', { foe: it.key }) : null, game: 'kapai', k: 0, name: title, n: kapai?.n ?? null, foe: kapai ? it.key ?? null : null, foes: [it.id], huis: [tag], tasks: [it.id] }), play: Boolean(kapai) });
      } else if (it.kind === 'board') {
        // where its chip plays: the row of games.json that names it (a board with content of its own), else its cell's game
        const n = rowOfTask.get(it.id), row = n == null ? null : ctx.reg.games[n], cell = row ? null : storyCellOf(ctx, it.id);
        const mine = (place.get(it.id) ?? []).filter((p) => p.tile.id === (row?.id ?? it.game));
        const at = mine.find((p) => chipKey(p.tile.id, p.chip, ctx.reg.games[p.chip.n]) === it.address) ?? mine[0] ?? null; // its cell's level
        const def = levelDef(ctx, it.game, (row ? levelIdOf(row) : cell?.lv) ?? it.level ?? null);
        const id = at ? chipKey(at.tile.id, at.chip, row ?? ctx.reg.games[at.chip.n]) : null, task = at ? chipTask(at.chip, row ?? ctx.reg.games[at.chip.n]) : null;
        cards.push({ beat: 'board', fam: famOf(ctx.tables, it.mechanic), mechanic: it.mechanic, ...card(ctx, { id, game: it.game, k: 0, name: title, n: at?.chip.n ?? null, lv: at?.chip.lv ?? null, huis: [tag], tasks: [it.id], task, def }), play: Boolean(at) });
      } else if (BEAT_KINDS.has(it.kind)) {
        cards.push({ beat: it.kind, fam: 'beat', mechanic: '', ...card(ctx, { game: null, k: 0, name: title, n: null, huis: [tag], tasks: [key] }), play: false });
      }
    }
    // a daily game out of the drawer (问签) stands in the 回 that first opens it, after the beats
    for (const d of besideCards(ctx).filter((b) => b.daily && b.huis[0] === tag)) cards.push({ beat: 'daily', fam: 'beat', mechanic: '', ...card(ctx, { game: null, k: 0, name: d.name.zh, huis: [tag], tasks: [`daily:${d.id}`] }), realm: d.realm, play: false, daily: d });
    const firsts = ctx.ix.clues.filter((x) => x.first === tag && ctx.tables.icons.includes(x.kind)).map((x) => x.id);
    if (cards.length) out.push({ tag, label: h.label.zh, chapter: c.title?.zh ?? '', firsts, cards }); // a 回 with no beat (未 · 序: read only) is no section
  }
  return out;
}

/**
 * 物品 · 法术技能: where each clue is used — { [clue id]: { prime: [card], other: [card] } }: the 游戏 view's level cards that use it
 * (one a level), split into the 精品 types' and the rest, and the 剧情's beats that are no game (察看 · 谜 …) under `other`.
 * A clue no 精品 level uses and no 斗法 card carries is a gap (`isGap`; the builder sees it).
 */
export function clueUses(ctx, games, story) {
  const out = Object.fromEntries(ctx.ix.clues.map((c) => [c.id, { prime: [], other: [] }]));
  const all = [...games.prime.flatMap((s) => s.games), ...games.other];
  for (const g of all) {
    const fam = famOf(ctx.tables, g.mechanic), side = fam === 'other' || fam === 'chat' ? 'other' : 'prime';
    for (const c of g.cards) for (const id of c.clues) out[id][side].push({ ...c, mechanic: g.mechanic, fam });
  }
  for (const s of story) for (const c of s.cards.filter((x) => x.fam === 'beat')) for (const id of c.clues) out[id].other.push({ ...c, mechanic: '' });
  return out;
}
export const isGap = (clue, use) => !clue.ladder && !use.prime.length && !(clue.cards ?? []).length; // a ladder's own is its game's, never a gap

/** The 手印 section (法术技能's last): a card a seal of jieyin.json `seals` — its glyph, name, the moves that cast it (either hand
    set) and how many of the 游戏 view's level cards offer it. */
export function sealCards(ctx, games) {
  const all = [...games.prime.flatMap((s) => s.games), ...games.other].flatMap((g) => g.cards);
  const casts = new Map(), levels = new Map();
  for (const c of all) for (const m of c.seals) for (const s of new Set([...m.phone, ...m.desk])) {
    casts.set(s, new Set([...(casts.get(s) ?? []), m.name]));
    levels.set(s, new Set([...(levels.get(s) ?? []), `${c.game}:${c.k}`]));
  }
  return Object.entries(ctx.jieyin?.seals ?? {}).map(([id, s]) => ({ id, glyph: s.glyph, name: nameZh(s.name), casts: [...(casts.get(id) ?? [])], levels: levels.get(id)?.size ?? 0 }));
}

/**
 * THE ONE PLACE that reads the small games met beside the story (games.json `tupu.beside`; Hanli 2026-12-09: 「除了闭关, 其他都放游戏
 * 目录吧」): the 小游戏抽屉's own kinds (`drawer`: the 游戏 view's first section, 抽屉) and the daily ones out of it (`daily`: 问签,
 * a card of the 剧情 view's 回 that first opens it — Hanli 2026-12-14). [{ id, name, what, where, drawer, daily, play, huis, realm }]
 * in the table's order: `huis` its first 回 (the tag a level card carries), `realm` its tag (realmOf), `play` the levels-table id its ▶
 * plays where the page's tiles hold it (tupu-page.js links it; none: a card that informs). No level card: the levels table, the clue
 * uses and the seals never count these. tests/tupu-beside.test.mjs holds the rows to the drawer.
 */
export const besideCards = (ctx) => ctx.tables.beside.map((b) => ({
  id: b.id, name: b.name, what: b.what ?? null, where: b.where ?? null, drawer: b.drawer ?? null, daily: b.daily ?? null,
  play: b.play ?? null, huis: b.first ? [b.first] : [], realm: realmOf(ctx, b.realm),
}));

/** The whole 图谱 for one page: the tiles (arcade-catalog.js gameTiles with the page's options) and the four views' data. */
export function tupu(ctx, tileOpts) {
  const tiles = gameTiles(ctx.reg, { levels: ctx.levels, taskOf: (task) => ctx.taskById.get(task) ?? null, ...tileOpts });
  const games = gamesView(ctx, tiles), story = storyView(ctx, tiles);
  return { tiles, games, story, beside: besideCards(ctx).filter((c) => c.drawer), uses: clueUses(ctx, games, story), seals: sealCards(ctx, games) };
}
