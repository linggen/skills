// tools/levels-table.mjs — the levels table (worlds/jiuding/levels.json): one row a level of every game the 图谱 lists, keyed by
// a stable id `game.level` (tupu-catalog.js levelKey), made from today's data (lingjing/doc/design.md § The 图谱: the game's data
// tables — Hanli 2026-12-09: 「可以, 按分表来做」 · 「现阶段json就足够了」). Step 2 of the plan: the table is generated and read by
// the 图谱 page for a level's realm only; the game does not read it yet.
//
//   node tools/levels-table.mjs --write   write it
//   node tools/levels-table.mjs --check   exit 1 if the file is stale (tests/levels-table.test.mjs runs it)
//
// A row: { id, game, level, name {zh, en} | null, realm (a phase id) | null, realm_by, story?, pool?, uses? }.
//   - The levels: the 图谱's 游戏 view (tupu-catalog.js gamesView — every chip of every game, builder's tests left out), 斗法 one
//     row a foe of its picker (levels/kapai.json: the story's five fights and every beast of the pools).
//   - `realm`, and `realm_by` saying where it came from — never guessed:
//       story   a story level: the phase written HERE by hand (carried, below; tests/realm-tags.test.mjs holds it to the story);
//       series  a level of a series: its `grade` (tools/series-grade.mjs writes it);
//       cap     a 斗法 fight of the story: the phase of the story's cap where its scene is first played (capPhaseAt);
//       road    a 斗法 beast of a pool: the phase the road stands at where it is first met (levels/kapai.json `setup.you`,
//               tools/story-fights.mjs STOPS) — or the beast's own clue realm (its creature's `tupu`) when that is later: `beast`;
//       scene · hui · deal · tide · near · floor — a level none of those grade (openRealm below, 图谱 step 9): the cap
//               where the story first stands for it, raised to the floor of what it uses (tupu-catalog.js usedRealms);
//       null    nothing in the data says (none since 图谱 step 9; tests/levels-table.test.mjs holds it): the page shows 待分级.
//   - `story`: where the story plays it — { task, scene, at, seq, hui } (a 斗法 fight: { fight, scene, exit, hui }); `pool`: a 斗法
//     beast's pool and the 回 it is first met in.
//   - Written by hand, carried from the file as it stands (step 3, 2026-12-09: the game places its boards from them —
//     content.mjs placeStory): a board's `story` cell but its `hui` (task, scene, `at` the paragraph it follows, `seq` among boards
//     at one `at`, `cut` a tombstone), `lv` (the id its task deals it by: `deal.lv`), a story level's `realm` (`realm_by: "story"`,
//     or a `realm` written with no `realm_by`), `near` (a scene id, for a level no data places: where its people or place are first
//     met — openRealm grades it there), `story_uses` (the 图谱 entries the story has it use that no field shows — a bout's
//     opponent, a run's 身法; tupu-catalog.js clueIndex), and a person's notes (`_about`, `_was` …). `hui` is the scene's, written
//     here. At the top, by hand: `defaults` (the words of a made task) and `beat_uses` (story_uses for a beat that is no level: a 谜).
//     The realm pass's holds, by hand too: `realm_hold` (why a level stays behind the nearest beast its game has) and `ahead_ok`
//     ({ id: why } for a thing ahead of its 回 or realm) — tupu-catalog.js realmFit weighs both, tests/levels-table.test.mjs locks them.
//   - `uses`: the ids the data shows it uses — `clues` (tupu-catalog.js cluesOf), `beasts` (its waves), `items` (what its tasks
//     give or need), `creatures` (a 斗法 foe), `seals` (the 手印 its moves are cast with, sealsOf). Each column a foreign key
//     (scripts/tupu-refs.mjs).
import fs from 'node:fs';
import { addMember, apply, member, removeMember, replace, spans } from './json-text.mjs';
import { realmGames } from '../scripts/games/beast-skills.js';
import { huiOfTask, huiTable, huiTag, kitIdsOf } from '../scripts/arcade-catalog.js';
import { loadContent } from '../scripts/content.mjs';
import { mainExit } from '../scripts/rhythm.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { capOf } from '../scripts/rules/cap.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { seriesLevels } from '../scripts/series-levels.mjs';
import { beastsOf, cluesOf, learnedFor, levelDef, readThings, sealsOf, taskItems, tablesOf, tupu, tupuContext, usedRealms } from '../scripts/tupu-catalog.js';

export const OUT = new URL('../worlds/jiuding/levels.json', import.meta.url);
const W = new URL('../worlds/jiuding/', import.meta.url);
const read = (p) => JSON.parse(fs.readFileSync(new URL(p, W), 'utf8'));
const content = loadContent();
const MAIN = phaseScale(content);
/* The columns a person writes (above), by row id, from the file as it stands (a test hands table() its own). */
export const writtenRows = () => new Map((fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).levels : []).map((r) => [r.id, r]));
/* The words of a task made for a cell that has none (content.mjs makeTasks), written by hand at the top of the file. */
const writtenDefaults = () => (fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).defaults ?? null : null);
/* What a beat that is no level uses (levels.json `beat_uses`: a 谜), written by hand at the top of the file. */
const writtenBeatUses = () => (fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).beat_uses ?? null : null);
const sceneHui = new Map(Object.values(content.chapters).flatMap((ch) => Object.values(ch.scenes).map((sc) => [sc.id, sc.hui ?? null])));
const cellOf = (written, id) => {
  const c = written.get(id)?.story;
  if (!c?.task) return {};
  const { task, scene, at, seq, cut } = c;
  return { story: { task, scene, ...(at != null ? { at } : {}), ...(seq != null ? { seq } : {}), ...(cut ? { cut } : {}), hui: sceneHui.get(scene) ?? null } };
};
const lvOf = (written, id) => (written.get(id)?.lv != null ? { lv: written.get(id).lv } : written.get(id)?.deal ? { deal: written.get(id).deal } : {}); // `deal: series`: a branch slot (story-cell.mjs dealtBySeries)
const nearOf = (written, id) => (written.get(id)?.near ? { near: written.get(id).near } : {});
/* The 图谱 entries the story has a level use that no field shows (`story_uses`), written by hand. */
const storyUsesOf = (written, id) => (written.get(id)?.story_uses?.length ? { story_uses: written.get(id).story_uses } : {});
/* The realm pass's two holds, written by hand (tupu-catalog.js realmFit; tests/levels-table.test.mjs): `realm_hold` — why a level's
   beasts stay below the nearest its game has (`book: …` where the book names them); `ahead_ok` — { thing id: why } for a thing it
   uses that the story has not shown by its 回, or of a later realm (Hanli 2026-12-10: 「可以, 尽量不要, 但允许例外」). */
const holdsOf = (written, id) => {
  const w = written.get(id);
  return { ...(w?.realm_hold ? { realm_hold: w.realm_hold } : {}), ...(w?.ahead_ok && Object.keys(w.ahead_ok).length ? { ahead_ok: w.ahead_ok } : {}) };
};
/* A person's notes on a row (`_about`, `_was` …: why a board is where it is), carried as written. */
const notesOf = (written, id) => Object.fromEntries(Object.entries(written.get(id) ?? {}).filter(([k]) => k.startsWith('_')));
/* A story level's realm, written by hand in the table (a phase id), or null: realm_by `story`, or none written beside it. */
const writtenRealm = (written, id) => { const w = written.get(id); return w?.realm && (w.realm_by ?? 'story') === 'story' ? w.realm : null; };
/* A story level placed with no realm written (a new cell, 图谱 step 5): the story's cap where its scene stands (capPhaseAt) — the
   realm he is at when he meets it (Claude 2026-12-09, as a story fight's `cap`). Written by hand later, `story` wins. */
const placedRealm = (written, id) => { const c = written.get(id)?.story; return c?.scene && !c.cut ? capPhaseAt(c.scene) : null; };

/* The phase the story's own cap stands at where a scene is first played: a new save played to the scene, then 修为 ground to the
   cap (rules/cap.mjs capOf, `grind`) — the method that set the written realms (tests/realm-tags.test.mjs reads it from here).
   A fixed day, so the table is the same on every run. */
export const NOW = new Date(2026, 11, 9);
const memo = new Map();
export function capPhaseAt(scene) {
  if (!memo.has(scene)) {
    const s = playTo(content, newState(content, 'zh', NOW), scene, { now: NOW }).state, cap = capOf(content, s);
    const rank = cap ? cap.grind : 0, tier = content.ladder.tiers[Math.floor(rank / 100)];
    memo.set(scene, MAIN[phaseAt(content, tier.id, rank % 100)]?.id ?? 'qi-zero');
  }
  return memo.get(scene);
}
const rankOf = (id) => MAIN.findIndex((p) => p.id === id);
const later = (a, b) => (rankOf(a) >= rankOf(b) ? a : b);

/* Everything the 图谱 reads, as the page fetches it (tupu-page.js tupuData), with the table's hand-written rows (`written`: the story's
   cells place its boards, gameTiles) — this makes the rest. */
/* The name of a series level whose words live in its kit's bundle (`from`: 砸寨's rungs, built from tools/zhazhai/src/data — Hanli
   2026-12-14: the 图谱 shows 柴房 · 头一只, not chaifang-1): read from the built file, never copied by hand; the page reads the
   table's row (arcade-catalog.js gameTiles `levelName`), so a stale name fails `--check`. */
const bundles = new Map();
const bundleName = (lang) => (game, lv) => {
  const from = content.games.series?.[game]?.from;
  if (!from) return null;
  if (!bundles.has(from)) bundles.set(from, new Map(JSON.parse(fs.readFileSync(new URL(`../${from}`, import.meta.url), 'utf8')).levels.filter((l) => l.key).map((l) => [l.key, l])));
  return bundles.get(from).get(lv)?.words?.[lang]?.name ?? null;
};
function source(lang, written) {
  const reg = content.games, book = read('../../story/jiuding-lu/book.json'), table = huiTable(book, read('levels/rhythm.json'));
  const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`levels/${id}.json`)]));
  const ctx = tupuContext({ reg, table, book, kits, tide: read('levels/tide.json'), rhythm: read('levels/rhythm.json'), things: readThings(reg, read),
    ladder: read('ladder.json'), tasks: tablesOf(reg).taskFiles.flatMap((f) => read(`tasks/${f}.json`).tasks ?? []), fights: read('levels/kapai.json'),
    levels: { levels: [...written.values()], beat_uses: writtenBeatUses() ?? {} } });
  return { ctx, model: tupu(ctx, { table, kits, lang, levelName: bundleName(lang) }) };
}
// in the tile's order (`tileK`), not the view's realm order (tupu-catalog.js byRealm): a cell placed by hand lands where its card will
const cardsOf = (model) => [...model.games.prime.flatMap((s) => s.games), ...model.games.other].flatMap((g) => [...g.cards].sort((a, b) => a.tileK - b.tileK));

/* `uses`, its empty columns left out; no column at all, no `uses`. */
const usesOf = (o) => { const u = Object.fromEntries(Object.entries(o).filter(([, v]) => v.length)); return Object.keys(u).length ? { uses: u } : {}; };
const named = (zh, en) => (zh ? { zh, en: en || zh } : null);

/* The first scene of a 回 on its chapter's main line (rhythm.mjs mainExit), where the 回 opens. */
function huiOpens(hui) {
  for (const ch of Object.values(content.chapters)) {
    for (let id = ch.first_scene, seen = new Set(); id && ch.scenes[id] && !seen.has(id); id = mainExit(ch.scenes[id])?.next) {
      seen.add(id);
      if (ch.scenes[id].hui === hui) return id;
    }
  }
  return null;
}
const TIDE = read('levels/tide.json');

/* A level no story row, no placed cell and no series grades (图谱 step 9 — Hanli 2026-12-09: 「练气.中的游戏, 尽量使用练气中的妖,
   物品, 手印」: a level's realm is when it may first appear): the first data source that says where the story stands for it, by the
   cap there (capPhaseAt), raised to the floor of what it uses (tupu-catalog.js usedRealms: its clues' realms, its seals' gates).
   Sources, in order (realm_by):
     scene  its kit level's `story` scene, or a registry row's level `story`;
     hui    its kit level's `hui`: the scene that 回 opens on;
     deal   a story level whose task deals it (`deal.lv` · `level` · `chat`: 今's chat 617, the board 六一七 plays): that level's realm;
     tide   the 兽潮 nights that deal it (levels/tide.json `deal.lv`): the earliest night's phase;
     near   written by hand in the table (`near`: the scene its people or place are first met), for a level no data places;
     floor  none of those, or one earlier than what it uses: the floor itself — what it uses but its seals (they never raise a
            level: the lock holds them to it), save a level with nothing else (a 结印 lesson). */
function openRealm(ctx, { id, game, lv, def, uses }, written) {
  const rows = ctx.reg.games.filter((g) => g.id === game && !g.cut && !g.replaced);
  // A night that deals the level (deal.lv) plays its waves; 守家's nights are made, borrowing only a level's ground — not a source.
  const nights = (TIDE[game]?.levels ?? []).filter((x) => x.deal?.lv === lv);
  const kitScene = typeof def?.story === 'string' ? def.story : rows.flatMap((g) => g.levels ?? []).find((x) => x?.id === lv && typeof x.story === 'string')?.story;
  const near = written.get(id)?.near;
  const source = [
    ['scene', () => kitScene && capPhaseAt(kitScene)],
    ['hui', () => def?.hui && huiOpens(def.hui) && capPhaseAt(huiOpens(def.hui))],
    ['deal', () => [...written.values()].filter((w) => w.game === game && w.story?.task && !w.story.cut && writtenRealm(written, w.id))
      .filter((w) => { const d = ctx.taskById.get(w.story.task)?.deal; return d && [d.lv, d.level, d.chat].includes(lv); })
      .map((w) => w.realm).sort((a, b) => rankOf(a) - rankOf(b))[0]],
    ['tide', () => nights.map((x) => x.phase).sort((a, b) => rankOf(a) - rankOf(b))[0]],
    ['near', () => near && capPhaseAt(near)],
  ].map(([by, r]) => [by, r()]).find(([, r]) => r);
  // the floor on the source's own ladder (古's, or a side line's): realmScale ranks 今 after all of 古
  const lineOf = (r) => ctx.realms.get(r)?.line ?? null, line = source ? lineOf(source[1]) : null;
  // The floor is what it uses but its 手印 (the realm pass, step 2 — 2026-12-10): a level's realm is set first (story, series,
  // beasts), its seals are then held to it by the lock (tupu-catalog.js realmFit), never raising it. A level that has nothing
  // else — a 结印 lesson, its seals its whole content — takes the seals' floor.
  const top = (u) => usedRealms(ctx, u).map((t) => t.realm).filter((r) => r && (!source || lineOf(r) === line))
    .sort((a, b) => ctx.realms.get(b).rank - ctx.realms.get(a).rank)[0] ?? null;
  const floor = top({ ...uses, seals: [] }) ?? (source ? null : top(uses));
  if (!source) return floor ? { realm: floor, realm_by: 'floor' } : { realm: null, realm_by: null };
  return floor && ctx.realms.get(floor).rank > ctx.realms.get(source[1]).rank ? { realm: floor, realm_by: 'floor' } : { realm: source[1], realm_by: source[0] };
}

/* THE ONE PLACE a board level's realm is decided (a 斗法 foe's is foeRow's): the phase written on its row of the table (a story
   level's), else the cap where a placed cell stands, else its series grade (the series' own level, or a kit level's `grade`), else
   openRealm. `lv`: the id its series knows it by. */
function levelRealm(ctx, { id, game, lv, def, uses }, written) {
  const mine = writtenRealm(written, id);
  if (mine) return { realm: mine, realm_by: 'story' };
  const placed = placedRealm(written, id);
  if (placed) return { realm: placed, realm_by: 'cap' };
  const grade = seriesLevels(content, game).find((e) => e.level.id === lv)?.level.grade ?? def?.grade;
  if (grade) return { realm: grade, realm_by: 'series' };
  return openRealm(ctx, { id, game, lv: lv ?? id.slice(game.length + 1), def, uses }, written);
}
function boardRow(ctx, c, en, written) {
  const def = c.def, task = ctx.taskById.get(c.tasks[0] ?? ctx.reg.games[c.n]?.task); // a story board's, else the row's own
  const uses = usesOf({
    clues: c.clues, beasts: [...beastsOf(def)], items: [...new Set(c.tasks.flatMap((t) => [...taskItems(ctx.taskById.get(t))]))],
    seals: [...new Set(c.seals.flatMap((m) => [...m.phone, ...m.desk]))],
  });
  return {
    id: c.id, game: c.game, level: c.id.slice(c.game.length + 1), ...lvOf(written, c.id),
    name: named(c.name || task?.title?.zh, en.name || task?.title?.en),
    ...levelRealm(ctx, { id: c.id, game: c.game, lv: c.lv, def, uses: uses.uses }, written), ...nearOf(written, c.id),
    ...cellOf(written, c.id),
    ...storyUsesOf(written, c.id), ...holdsOf(written, c.id),
    ...uses,
    ...notesOf(written, c.id),
  };
}

/* A 斗法 foe: a story fight (rhythm.json's `fight` beat: its scene, its exit) at the cap of its scene; a pool's beast at the road's
   stop where it is first met (its setup), or its clue's realm when that is later. */
function foeRow(ctx, c, fight, beat, written) {
  const clue = ctx.ix.clues.find((x) => (x.creatures ?? []).includes(fight.id) && x.realm);
  let realm, realm_by;
  if (beat) [realm, realm_by] = [capPhaseAt(beat.scene), 'cap'];
  else {
    const road = MAIN[phaseAt(content, fight.setup.you.tier, fight.setup.you.step ?? 0)]?.id ?? null;
    realm = clue ? later(road, clue.realm) : road;
    realm_by = realm === road ? 'road' : 'beast';
  }
  return {
    id: c.id, game: 'kapai', level: fight.key, name: fight.name, realm, realm_by,
    ...(beat ? { story: { fight: beat.id, scene: beat.scene, exit: beat.exit, hui: fight.hui } } : { pool: { id: fight.key.split('@')[1], hui: fight.hui } }),
    ...storyUsesOf(written, c.id), ...holdsOf(written, c.id),
    ...usesOf({ clues: c.clues, creatures: [fight.id] }),
  };
}

/* A level the story places (a written cell, `story.task`) that no card of the 游戏 view lists — a board moved or swapped onto a
   level by its cell alone: the cell is the source, so the row stays, made from the cell and the level's own data. */
function cellRow(ctx, was, written) {
  const { id, game, level, lv, story } = was, def = levelDef(ctx, game, lv ?? level), task = ctx.taskById.get(story.task);
  const hui = huiOfTask(ctx.table, story.task), huis = hui ? [huiTag(hui)] : [];
  const uses = usesOf({
    clues: cluesOf(ctx.ix, ctx.taskById, { def, tasks: [story.task] }), beasts: [...beastsOf(def)], items: [...taskItems(task)],
    seals: [...new Set(sealsOf(ctx, { game, def, learned: learnedFor(ctx, huis) }).flatMap((m) => [...m.phone, ...m.desk]))],
  });
  return {
    id, game, level, ...lvOf(written, id),
    name: was.name ?? named(def?.title?.zh ?? def?.name?.zh ?? task?.title?.zh, def?.title?.en ?? def?.name?.en ?? task?.title?.en),
    ...levelRealm(ctx, { id, game, lv: lv ?? level, def, uses: uses.uses }, written), ...nearOf(written, id),
    ...cellOf(written, id),
    ...storyUsesOf(written, id), ...holdsOf(written, id),
    ...uses,
    ...notesOf(written, id),
  };
}

/** The table: one row a level, in the 游戏 view's order; two cards of one key (two registry rows that play the same level) are one row.
    A written cell no card lists keeps its row (cellRow), after its game's last. */
export function table(written = writtenRows()) {
  const zh = source('zh', written), en = source('en', written), ctx = zh.ctx;
  const enCards = cardsOf(en.model);
  const fights = new Map((ctx.fights.fights ?? []).map((f) => [f.key, f]));
  const beats = new Map((ctx.rhythm.chapters ?? []).flatMap((ch) => ch.huis).flatMap((h) => h.items).filter((it) => it.kind === 'fight' && it.key).map((it) => [it.key, it]));
  // A key met twice (结印's 讲堂: the kit's lesson and the story's board that plays it) is one level: its story rows, tasks, clues
  // and seals together, the first card's name.
  const union = (a, b) => [...new Set([...a, ...b])];
  const merged = new Map();
  cardsOf(zh.model).forEach((c, i) => {
    const was = merged.get(c.id);
    if (!was) { merged.set(c.id, { c, en: enCards[i] }); return; }
    const seals = new Map([...was.c.seals, ...c.seals].map((m) => [m.id, m]));
    was.c = { ...was.c, name: was.c.name || c.name, tasks: union(was.c.tasks, c.tasks), clues: union(was.c.clues, c.clues), seals: [...seals.values()] };
    was.en = { ...was.en, name: was.en.name || enCards[i].name };
  });
  const rows = [...merged.values()].map(({ c, en: e }) => (c.foe ? foeRow(ctx, c, fights.get(c.foe), beats.get(c.foe), written) : boardRow(ctx, c, e, written)));
  for (const was of written.values()) {
    if (!was.story?.task || rows.some((r) => r.id === was.id)) continue;
    const at = rows.findLastIndex((r) => r.game === was.game);
    rows.splice(at < 0 ? rows.length : at + 1, 0, cellRow(ctx, was, written));
  }
  return {
    _about: 'Made by tools/levels-table.mjs (--write after any change; --check fails when stale). Written by hand: a board\'s `story` cell — task, scene, `at` (the paragraph of the scene\'s text it follows; none: the end), `seq` (order among boards at one `at`), `cut` (a tombstone) — `lv` (the id its task deals it by) or `deal: series` (a branch slot: its game\'s series deals the level by his realm, story-cell.mjs dealtBySeries), a story level\'s `realm` (realm_by story), and `story_uses` (the 图谱 entries the story has it use that no field shows — a bout\'s opponent, a run\'s 身法; `beat_uses` at the top for a beat that is no level), `realm_hold` (why its beasts stay below the nearest its game has) and `ahead_ok` ({ id: why } for a thing ahead of its 回 or realm — tupu-catalog.js realmFit); the game places its boards from them (content.mjs placeStory); a cell whose task has no row gets one made at load, in the words of `defaults` (content.mjs makeTasks). The rest is generated. One row a level, id `game.level` (tupu-catalog.js levelKey) — an id once used is never renamed. realm_by: story (written here by hand) · series (its grade) · cap (a story fight, or a placed level with no realm written: its scene\'s cap) · road (a pool\'s beast: where the road first meets it) · beast (its clue\'s realm, later than the road) · else (tools/levels-table.mjs openRealm) scene · hui · deal (a story level that deals it: its realm) · stage · tide · near (the cap at that scene; `near`, written by hand, where its people or place are first met) · floor (what it uses, later than those) · null (待分级).',
    // Written by hand too: the words of a task made for a cell that has none (content.mjs makeTasks).
    ...(writtenDefaults() ? { defaults: writtenDefaults() } : {}),
    // and what a beat that is no level uses (tupu-catalog.js clueIndex).
    ...(writtenBeatUses() ? { beat_uses: writtenBeatUses() } : {}),
    levels: rows,
  };
}

export const text = () => {
  const t = table();
  return `{\n "_about": ${JSON.stringify(t._about)},\n${t.defaults ? ` "defaults": ${JSON.stringify(t.defaults)},\n` : ''}${t.beat_uses ? ` "beat_uses": ${JSON.stringify(t.beat_uses)},\n` : ''} "levels": [\n${t.levels.map((r) => `  ${JSON.stringify(r)}`).join(',\n')}\n ]\n}\n`;
};

/* The kits' own mark of a story level, written back from the table (as tools/series-grade.mjs writes grades): the kit modules read
   a level's `story` in the browser to keep it off the ladder and the 兽潮 (sadoushou.js ladderOf, shoulu.js, shouqiang.js,
   sadoushou/tide.js, rules/shouchao.mjs tideRows) and 撒豆布阵 its simple seals (sadoushou/core.js setOf). A level a live cell
   places gets its scene as `story` (a `true` stays true) and, where the level writes a `hui`, its scene's 回. Only in a kit whose
   levels carry `story` (levels/<game>.json, or the game's own row in games.json). A level no cell places is left as it is: a
   story level swapped out keeps off the ladder, as before. And the level's realm as `realmPhase`, on every level of a kit whose
   engine opens its beasts' skills by it (games/beast-skills.js realmGames: 守墙关 · 守家) — none where the table grades it none.
   Returns [{file, text}] for the files that change. */
export function kitWrites(rows = table().levels) {
  const files = new Map();
  const edit = (file) => {
    if (!files.has(file)) { const text = fs.readFileSync(file, 'utf8'); files.set(file, { text, edits: [], root: spans(text) }); }
    return files.get(file);
  };
  const levelsIn = (f, game) => {
    const top = member(f.root, 'levels');
    if (top) return top.items;
    const row = member(f.root, 'games')?.items.find((g) => member(g, 'id')?.value === game && member(g, 'levels'));
    return row ? member(row, 'levels').items : [];
  };
  for (const r of rows) {
    const c = r.story;
    if (!c?.task || c.cut) continue;
    if (r.lv && r.lv !== r.level) continue; // a slot playing a ladder level (tools/story-ladder.mjs) marks none: the level stays the ladder's
    const own = new URL(`levels/${r.game}.json`, W);
    const file = fs.existsSync(own) ? own.pathname : new URL('games.json', W).pathname;
    const f = edit(file), items = levelsIn(f, r.game);
    if (!items.some((l) => member(l, 'story'))) continue;
    const lv = items.find((l) => member(l, 'id')?.value === (r.lv ?? r.level));
    if (!lv) continue;
    const story = member(lv, 'story'), hui = member(lv, 'hui');
    if (!story) throw new Error(`${r.id}: its kit level writes no story key to set`);
    if (story.value !== true && story.value !== c.scene) f.edits.push(replace(story, JSON.stringify(c.scene)));
    if (hui && c.hui && hui.value !== c.hui) f.edits.push(replace(hui, JSON.stringify(c.hui)));
  }
  // a level's realm is its own row's: a story slot that plays a ladder level (`lv`, tools/story-ladder.mjs) plays it below its
  // scene, so never sets the level's realm
  const byLevel = new Map(rows.filter((r) => !r.lv || r.lv === r.level).map((r) => [`${r.game}.${r.level}`, r]));
  for (const game of realmGames()) {
    const own = new URL(`levels/${game}.json`, W); // else the game's own row in games.json (守家), as for the story marks
    const f = edit(fs.existsSync(own) ? own.pathname : new URL('games.json', W).pathname);
    for (const lv of levelsIn(f, game)) {
      const realm = byLevel.get(`${game}.${member(lv, 'id')?.value}`)?.realm ?? null, at = member(lv, 'realmPhase');
      if (at && at.value === realm) continue;
      if (at) f.edits.push(realm ? replace(at, JSON.stringify(realm)) : removeMember(f.text, lv, 'realmPhase'));
      else if (realm) f.edits.push(addMember(f.text, lv, 'realmPhase', JSON.stringify(realm)));
    }
  }
  const out = new Map([...files].filter(([, f]) => f.edits.length).map(([file, f]) => [file, apply(f.text, f.edits)]));
  // 守家's levels (its own row in games.json, every one a story board since phase 4, 2026-12-14) stand in the table's order — the
  // book's — so the 游戏厅's ladder is the book's (shoulu.js ladderOf; tests/shoulu-book.test.mjs holds it)
  const reg = new URL('games.json', W).pathname, ordered = bookOrder(out.get(reg) ?? fs.readFileSync(reg, 'utf8'), 'shoulu', rows);
  if (ordered !== (out.get(reg) ?? fs.readFileSync(reg, 'utf8'))) out.set(reg, ordered);
  return [...out].map(([file, text]) => ({ file, text }));
}

/* A game's levels in its games.json row put in the table's order: the levels a table row names first, as the table lists them,
   then the rest as they stood. Each level keeps its own text; only the places change. */
export function bookOrder(text, game, rows) {
  const row = member(spans(text), 'games')?.items.find((g) => member(g, 'id')?.value === game && member(g, 'levels'));
  if (!row) return text;
  const items = member(row, 'levels').items, idOf = (n) => member(n, 'id')?.value;
  const order = rows.filter((r) => r.game === game).map((r) => r.lv ?? r.level);
  const rank = (n) => { const k = order.indexOf(idOf(n)); return k < 0 ? order.length : k; };
  const sorted = items.map((n, i) => [n, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([n]) => n);
  if (sorted.every((n, i) => n === items[i])) return text;
  return apply(text, items.map((n, i) => ({ start: n.start, end: n.end, text: text.slice(sorted[i].start, sorted[i].end) })));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '', next = text(), kits = kitWrites(JSON.parse(next).levels);
  if (process.argv.includes('--check')) {
    if (now !== next) { console.error('worlds/jiuding/levels.json is stale: node tools/levels-table.mjs --write'); process.exit(1); }
    if (kits.length) { console.error(`the kits' story marks, realms or 守家's book order are stale (${kits.map((k) => k.file.split('/jiuding/')[1]).join(', ')}): node tools/levels-table.mjs --write`); process.exit(1); }
  } else if (process.argv.includes('--write')) {
    fs.writeFileSync(OUT, next);
    for (const k of kits) { fs.writeFileSync(k.file, k.text); console.log(`wrote ${k.file}: its levels' story marks, realms and order`); }
    const levels = JSON.parse(next).levels, by = (k) => levels.filter((r) => r.realm_by === k).length;
    const open = ['scene', 'hui', 'deal', 'tide', 'near', 'floor'].map((k) => `${k} ${by(k)}`).join(' · ');
    console.log(`wrote ${OUT.pathname}: ${levels.length} levels, ${levels.filter((r) => r.realm).length} with a realm (story ${by('story')} · series ${by('series')} · cap ${by('cap')} · road ${by('road')} · beast ${by('beast')} · ${open}), ${by(null)} none`);
  } else {
    console.error('node tools/levels-table.mjs --write | --check');
    process.exit(2);
  }
}
