// rules/series.mjs — a small game's SERIES: one ladder of levels across every place the game is met, each level graded on
// the realm phases, dealt by his realm (Hanli 2026-12-06: 「越往后, 花样越多, 难度越高」 · 「难度可以设置个等级, 这样冷却随机抽取
// 时, 可以根据玩家等级抽取相应难度小游戏关卡」 · 「按境界算吧」 · 「确保玩家筑基中, 不至于抽到练气初的游戏」).
// Part of the rules engine; rules.mjs is its one door.
//
// THE ONE PLACE that decides which level of a series a place deals (`levelFor`). A game joins by data alone: games.json
// `series.<game>` declares the score that measures a level's pressure (`score`, a formula of tools/series-grade.mjs), and
// where its levels are:
//   - a LEVEL series (夺路, 捉虫, 太鼓, 抚琴, 格斗's 心魔): the levels of the game's rows (not `replaced`, not `cut`),
//     story boards' among them (`rows`: only these tasks' rows — and outside the story only these tasks deal it: 格斗's
//     切磋 and 山门's 秦雁 deal its branch ladder); `lanes` where one game's series is met as two ladders (格斗: the 心魔 shadows
//     in their room and the drawer, the fellow disciples at 切磋 and the 山门 — review § 4.4): each dealing task's rows, so a
//     place deals from its own lane alone (levelFor `lane`, the dealing task's id); `elements` where a level's elements are (a list, or a strip of `marks`:
//     太鼓's chart) and `order` their teaching order, when its levels have elements; `story: false` where the story's
//     boards of the game are other things (格斗's bouts are other foes): none anchors the series or is held under it;
//   - a kit whose levels live in its bundle (砸寨's 柴房): `levels` in the registry row itself.
// Every level carries `grade` (a phase id, state.mjs phaseScale) and `score`, written by tools/series-grade.mjs — never
// set by hand (tests/series.test.mjs recomputes them and fails when stale). Its grade comes from the story's own boards
// (their anchors), or where the story has too few boards of the game to anchor it, from the registry's declared `bands`.
import { phaseAt, phaseScale } from '../state.mjs';
import { timelineOf } from '../rhythm.mjs';
import { capOf } from './cap.mjs';
import { topLv } from './climb.mjs';
import { wonEver } from './pool.mjs';
import { passed } from './world.mjs';
import { beastOpen } from './reveal.mjs';
import { roundBoard } from './drawer-round.mjs';
import { cellLevelOf, dealtBySeries, storyCellOf } from '../story-cell.mjs';

import { seriesOf, seriesLevels } from '../series-levels.mjs';
export { seriesOf, seriesLevels } from '../series-levels.mjs';
/* A level's elements, where the registry says they are (`elements`: the list and, in each item, the place of its kind) —
   or a strip of marks (太鼓's `chart`: each of its characters that is one of `marks`, in the order they come); none for a
   series whose levels have none. */
export function elementsOf(spec, level) {
  if (!spec?.elements) return [];
  const list = level?.[spec.elements.list] ?? [];
  if (typeof list === 'string') return [...list].filter(c => spec.elements.marks.includes(c));
  return list.map(x => (spec.elements.at == null ? x : x[spec.elements.at]));
}
/* A story board's level (story-cell.mjs: its cell in the levels table): the level its game's row holds (cellLevelOf: an
   in-row game, 夺路's), else — a kit's level by key — its own deal as it stands
   (`id` null; tools/series-grade.mjs scores it to check the bands). Null: the story does not play the task as this game. */
function storyLevel(content, task) {
  const cell = storyCellOf(content, task?.id);
  if (!cell || cell.story.cut || cell.game !== task.game || dealtBySeries(cell)) return null; // a branch slot is the series' own, no anchor
  return cellLevelOf(content, cell)?.level ?? { id: null, ...(task.deal ?? {}) };
}

/* Who deals a task's level: 'story' (its cell in the levels table places it as this game — a tombstone included) · 'branch' (a
   story slot the series deals, story-cell.mjs dealtBySeries) · 'mijing' · 'place'; null, too, for every board off the story where
   the series says `places: false` (守家's: its 秘境 rooms and hosted boards play their own levels); null when its game has no series, or — a series held to `rows` — a board outside them that is not the story's
   (格斗's 切磋 and 山门's 秦雁 play their own bouts; the 心魔 series is met only in its room and the 小游戏抽屉's `xinmo` round) — or a board cut from the
   book that no cell places (气走经脉's 镜光 · 脉枕: their levels are the 游戏厅's now), dealt nowhere. */
export function dealerOf(content, task) {
  const spec = task?.game ? seriesOf(content, task.game) : null;
  if (!spec) return null;
  const cell = storyCellOf(content, task.id), story = cell?.game === task.game;
  if (task.cut && !story) return null;
  if (spec.places === false && !story) return null;
  if (story && dealtBySeries(cell) && !cell.story.cut) return 'branch';
  const deals = spec.lanes ? Object.hasOwn(spec.lanes, task.id) : spec.rows?.includes(task.id);
  if ((spec.rows || spec.lanes) && !story && !deals) return null;
  if (task.mijing) return 'mijing';
  return story ? 'story' : 'place';
}

/* ── The book's order, once per world ── */
const MEMO = new WeakMap();
const memo = (content, key, make) => {
  if (!MEMO.has(content)) MEMO.set(content, new Map());
  const m = MEMO.get(content);
  if (!m.has(key)) m.set(key, make());
  return m.get(key);
};
/* The main line's scenes in reading order, each with its chapter (rhythm.mjs timelineOf, chapter by chapter). */
const readingOrder = content => memo(content, 'order', () => {
  const out = [], seen = new Set();
  for (const ch of Object.values(content.chapters ?? {})) for (const it of timelineOf(ch)) {
    if (!it.scene || seen.has(it.scene)) continue;
    seen.add(it.scene); out.push({ scene: it.scene, chapter: ch.id, boards: [] });
  }
  for (const ch of Object.values(content.chapters ?? {})) for (const it of timelineOf(ch)) if (it.kind === 'board') out.find(o => o.scene === it.scene)?.boards.push(it.id);
  return out;
});
/* A scene's phase: the realm the book lets him reach there — the cap's grind at that scene (rules/cap.mjs capOf: the 回's
   cap, held lower by its stage quests ahead and its holds not yet let go), with every scene before it behind him. A scene
   with no cap of its own (before the first, 今 · 一; a 卷 not yet given caps) stands where the scene before it stood; the
   first, at the lowest phase. -1: not on the main line. */
const phases = content => memo(content, 'phases', () => {
  const order = readingOrder(content), tiers = content.ladder.tiers, out = new Map();
  let prev = 0;
  order.forEach((o, i) => {
    const cap = capOf(content, { tier: tiers[0].id, step: 0, chapter: o.chapter, scene: o.scene, done_scenes: order.slice(0, i).map(x => x.scene) });
    if (cap && Number.isFinite(cap.grind)) prev = phaseAt(content, tiers[Math.floor(cap.grind / 100)].id, cap.grind % 100);
    out.set(o.scene, prev);
  });
  return out;
});
export const scenePhase = (content, scene) => phases(content).get(scene) ?? -1;
/* Every story board of a game in reading order: `{ task, scene, level, phase }` — its teacher (taughtAt). */
export const teachingBoards = (content, game) => memo(content, `boards|${game}`, () => readingOrder(content).flatMap(o => o.boards.map(id => {
  const task = content.tasks.tasks.find(t => t.id === id), level = task?.game === game ? storyLevel(content, task) : null;
  return level ? { task: id, scene: o.scene, level, phase: scenePhase(content, o.scene) } : null;
}).filter(Boolean)));
/* The story's boards that anchor the series and are held under its bands — every one of teachingBoards, but where the series
   says `story: false` (格斗's 心魔; 砸寨, whose story throws aim at soft spots while its 柴房 yards are graded by the piles
   the weasels hide in): there the story's boards are other targets under other rules — none anchors it or is held under its
   bands; each still plays its own level, and still teaches what it shows (taughtAt: 砸寨's ammo, the card law). */
export const storyBoards = (content, game) => (seriesOf(content, game)?.story === false ? [] : teachingBoards(content, game));
/* Each element's teaching scene: where the story first shows it — on a board of the game, or, where the book gives it in a
   scene no board throws it (`taught`: element → scene; 砸寨's 木藤 · 土墙, taught with the other three at 古六's 讲堂), there;
   in reading order. */
export const taughtAt = (content, game) => memo(content, `taught|${game}`, () => {
  const spec = seriesOf(content, game), seen = new Map();
  for (const b of teachingBoards(content, game)) for (const k of elementsOf(spec, b.level)) if (!seen.has(k)) seen.set(k, b.scene);
  for (const [k, scene] of Object.entries(spec?.taught ?? {})) if (!seen.has(k)) seen.set(k, scene);
  const at = new Map(readingOrder(content).map((o, i) => [o.scene, i]));
  return new Map([...seen].sort(([, a], [, b]) => (at.get(a) ?? Infinity) - (at.get(b) ?? Infinity)));
});
/* ── The deal ── */
const phaseIndex = (content, id) => phaseScale(content)?.findIndex(p => p.id === id) ?? -1;
/* His phase: the 古 line's realm (the 今's boards are dealt by it too). */
export const playerPhase = (content, state) => phaseAt(content, state.tier, state.step ?? 0);
/* The levels he has played: a place's or a room's wins, and every story board of the game he has won. */
export function seenOf(content, state, game) {
  const seen = new Set(state.series?.[game]?.seen ?? []);
  for (const b of storyBoards(content, game)) if (b.level.id && wonEver(state, b.task)) seen.add(b.level.id);
  return seen;
}
const taught = (content, state, game, spec, level) => elementsOf(spec, level).every(k => {
  const at = taughtAt(content, game).get(k);
  return Boolean(at) && passed(content, state, at);
});
/* A series that declares `shown: "beasts"` (撒豆's two: met off the story everywhere, and no story board anchors them, so `taught`
   holds them to nothing) deals a level only once the book has shown him every beast it sends — the levels table's `uses.beasts`
   (tools/levels-table.mjs, the one reading of what a level sends), each open by his 回 (rules/reveal.mjs beastOpen). */
const usesOf = (content, game) => memo(content, `uses|${game}`, () => new Map((content.levels?.levels ?? []).filter(r => r.game === game && r.level).map(r => [r.level, r.uses ?? {}])));
const shown = (content, state, game, spec, level) => spec.shown !== 'beasts' || (usesOf(content, game).get(level.id)?.beasts ?? []).every(b => beastOpen(content, state, b));
/* A lane's levels (`lanes`: the dealing task → its rows' tasks, or — a series whose levels sit in the registry, 砸寨's — the
   `lane` its levels are tagged with: the 柴房's weasels, the 讲堂's 草人) — the whole series where it has no lanes. A laned
   series dealt with no lane of its own is a fault, never a deal from the other ladder (tests/fighter-ladder.test.mjs). */
function laneLevels(content, game, spec, lane) {
  const all = seriesLevels(content, game);
  if (!spec.lanes) return all.map(x => x.level);
  const rows = spec.lanes[lane];
  if (!rows) throw new Error(`series ${game}: no lane for ${lane || '(none)'}`);
  // A dealing task that meets ONE opponent (tasks `who`, a level's `who`: 秦雁 on the 崖顶, D-5's errand board) deals that
  // opponent's rungs of its lane only.
  const who = oneFoe(content, lane);
  return all.filter(x => rows.includes(x.row?.task ?? x.level.lane) && (!who || x.level.who === who)).map(x => x.level);
}
const oneFoe = (content, lane) => (content.tasks?.tasks ?? []).find(t => t.id === lane)?.who ?? null;
/* The dealer's floor, every series at once (Hanli 2026-12-13, 「华容道那几个都按你建议」 — row 9VUVBzQd9P; review huarong.md § 5 一期 ·
   § 6.3): once he has won a story board of the game, the window starts no lower than that board's phase — the highest such board's.
   The story never hands him back what it has already had him past (a 小成 player who won 口子 is no longer dealt 零's 10-move boards).
   A series whose story boards anchor nothing (`story: false`) has none unless it says `floor: "story"`; a branch slot is the series' own, no story board
   (storyLevel). Capped at his phase by windowLo. The 小游戏抽屉's floor for story replays is another rule (rules/drawer-games.mjs). */
export const storyFloor = (content, state, game) => floorBoards(content, game).reduce((f, b) => (b.phase > f && wonEver(state, b.task) ? b.phase : f), -1);
/* The boards that raise that floor: the anchoring ones — and, in a series whose story boards anchor nothing but still move him on
   (`floor: "story"`: 守家, whose main-line boards are the book's moments graded by no band, yet a 小 player who held the 药园 is not
   dealt 零's boars again — the 守家 rebuild phase 2, 2026-12-13), every story board of the game. */
const floorBoards = (content, game) => (seriesOf(content, game)?.floor === 'story' ? teachingBoards(content, game) : storyBoards(content, game));
/** The window's lower bound at phase P: his phase or the one below, raised to `floor` (a phase index), never past P. THE ONE rule
    (tools/series-grade.mjs reports every series' windows by it). */
export const windowLo = (P, floor = -1) => Math.min(P, Math.max(0, P - 1, floor));
/* The window's levels: the lane's, graded in [lo, his phase], taught and shown. `floor` (a phase index: a 秘境 重's) and the story's
   floor (storyFloor) raise lo, never past his phase. */
export function windowOf(content, state, game, floor = -1, lane = '') {
  const spec = seriesOf(content, game), P = playerPhase(content, state);
  if (!spec || P < 0) return { P, lo: P, levels: [] };
  const lo = windowLo(P, Math.max(floor, storyFloor(content, state, game)));
  const levels = laneLevels(content, game, spec, lane).filter(l => { const g = phaseIndex(content, l.grade); return g >= lo && g <= P && taught(content, state, game, spec, l) && shown(content, state, game, spec, l); });
  return { P, lo, levels };
}
/* THE decider: the level of `game` a place deals him now (null: nothing fits — the place sits out). */
export function levelFor(content, state, game, { place = '', now = new Date(), floor = -1, lane = '' } = {}) {
  const { P, levels } = windowOf(content, state, game, floor, lane);
  if (!levels.length) return null;
  const seen = seenOf(content, state, game), fresh = levels.filter(l => !seen.has(l.id));
  const own = l => (phaseIndex(content, l.grade) === P ? 0 : 1);
  if (fresh.length) return [...fresh].sort((a, b) => own(a) - own(b) || a.score - b.score || a.id.localeCompare(b.id))[0];
  const id = topLv(state, { id: `${game}|${place}`, climb_top: levels.map(l => l.id) }, now);
  return levels.find(l => l.id === id) ?? null;
}
/* A 秘境 重's floor: the phase of the scene that opens it (mijing.json tiers `after`). */
export const tierFloor = (content, tier) => (tier?.after ? scenePhase(content, tier.after) : -1);

/* A place's deal as Look hands it to the page: the level, in the place's own words where it is another row's (its title
   the task's, its `book` the task's how, no `say` or `end` — the story's lines; rules/mijing.mjs levelsDeal does the same
   for a 秘境 room); a series level of a kit as its id, the page keeping its own look. Null: not a
   place's board of a series; no level (`lv: null, levels: []`) where nothing fits — the board sits out (seriesShut), and
   is never handed an easier one (the page refuses it: games/mount.js dealtNothing). */
/* A branch slot's level (dealerOf 'branch'): the place's choice — and, where his window holds none (past the ladder's top, or
   every level there sends a beast the book has not shown), the highest graded at or under his phase, else the lowest: a story
   board never sits out. The fallback keeps the window's lane (laneLevels) and `shown` (no beast before the book shows it) while
   any level passes it; a series without `shown` falls back over its lane as before (格斗's 心魔 slots stay in the shadows lane:
   tests/fighter-slots.test.mjs). */
export function branchLevel(content, state, game, { place = '', now = new Date() } = {}) {
  const got = levelFor(content, state, game, { place, now, lane: place });
  if (got) return got;
  const spec = seriesOf(content, game), P = playerPhase(content, state), every = laneLevels(content, game, spec, place); // its lane's, as levelFor's
  const fit = every.filter(l => shown(content, state, game, spec, l)), all = fit.length ? fit : every;
  const g = l => phaseIndex(content, l.grade), under = all.filter(l => g(l) <= P);
  return (under.length ? under.sort((a, b) => g(b) - g(a) || b.score - a.score) : all.sort((a, b) => g(a) - g(b) || a.score - b.score))[0] ?? null;
}
/* The page's level for a series level: itself — or, a level of yards (`yards`: 砸寨's 柴房 top, five layouts as hard as one
   another, each a level of the kit's bundle), one of them a day, the save's own walk round them (climb.mjs topLv: never the
   same yard two days running). The series still counts the level as played (seriesWon: its id). */
const pageLv = (state, task, level, now) => (level.yards?.length ? topLv(state, { id: `${task.game}|${level.id}|${task.id}`, climb_top: level.yards }, now) : level.id);
export function seriesDeal(content, state, task, now = new Date()) {
  const who = dealerOf(content, task);
  if (who === 'branch') { const level = branchLevel(content, state, task.game, { place: task.id, now }); return level ? { lv: pageLv(state, task, level, now), levels: [level] } : null; } // its own name and lead
  if (who !== 'place') return null;
  const level = placeLevel(content, state, task, { now });
  if (!level) return { lv: null, levels: [] };
  const row = seriesLevels(content, task.game).find(x => x.level === level)?.row;
  const lv = pageLv(state, task, level, now);
  if (!row) return { lv };
  if (row.task === task.id) return { lv, levels: [level] };
  const { say, end, ...rest } = level;
  return { lv, levels: [{ ...rest, ...(task.title ? { title: task.title } : {}), ...('book' in level ? { book: task.how ?? null } : {}) }] };
}
/* A place's or a room's board of a series with nothing to deal him: it sits out of the draw (`floor` the 秘境 重's). */
export function seriesShut(content, state, task, { now = new Date(), floor = -1 } = {}) {
  const who = dealerOf(content, task);
  if (who !== 'place' && who !== 'mijing') return false;
  return !(who === 'place' ? placeLevel(content, state, task, { now, floor }) : levelFor(content, state, task.game, { place: task.id, now, floor, lane: task.id }));
}
/* A place's level (seriesDeal, seriesShut — the two that deal a place's board): levelFor's, the ladder's — or, on a lane held to
   ONE opponent (a dealing task's `who`: 秦雁 on the 崖顶, D-5's 〔拔剑〕) where he has climbed past every rung of hers, her
   highest, as a replay: an errand that sends him to her is never a dead end. Ordinary lanes sit out as before (tests/series.test.mjs
   (a)), and a lane of hers below his window's floor only. The replay moves nothing: seriesWon records levelFor's level alone, so
   `seen` and the window stay where the ladder put them (tests/qinyan-story.test.mjs). */
function placeLevel(content, state, task, { now = new Date(), floor = -1 } = {}) {
  return levelFor(content, state, task.game, { place: task.id, now, floor, lane: task.id }) ?? pastOneFoe(content, state, task.game, task.id, floor);
}
/** Her highest rung, when every rung of the one opponent's lane is under his window (null for an ordinary lane, or where a rung of
    hers is in it or above him — levelFor's case). */
export function pastOneFoe(content, state, game, lane, floor = -1) {
  if (!oneFoe(content, lane)) return null;
  const spec = seriesOf(content, game), { P, lo } = windowOf(content, state, game, floor, lane);
  if (!spec || P < 0) return null;
  const g = l => phaseIndex(content, l.grade);
  const hers = laneLevels(content, game, spec, lane).filter(l => taught(content, state, game, spec, l) && shown(content, state, game, spec, l));
  if (!hers.length || hers.some(l => g(l) >= lo)) return null;
  return [...hers].sort((a, b) => g(b) - g(a) || b.score - a.score || a.id.localeCompare(b.id))[0];
}
/* Won (in place on `s`, from the save `state` it was dealt on): the level the place dealt — or the 秘境 room's, kept on
   the run (rules/mijing.mjs boardFor), or the 小游戏抽屉's round's (`lv`, rules/ladder.mjs) — is played. A story board's is
   counted by its win (seenOf). */
/* A 秘境 board's level as played: the run's room's. */
const mijingLevel = (state, task) => (state.mijing?.run?.room?.board?.task === task.id ? state.mijing.run.room.board.lv : null);
/* The drawer's round's level (`lv`, rules/ladder.mjs): the level it dealt — whoever deals the board elsewhere (守墙's room board plays
   a pool's levels in a run, the series' in the drawer). */
const drawnLevel = (state, task) => (roundBoard(state, task.id) ? state.drawer.round.lv ?? null : null);
export function seriesWon(s, content, state, task, now = new Date()) {
  const who = dealerOf(content, task), drawn = state.mijing?.run ? null : drawnLevel(state, task);
  const lv = drawn ?? (who === 'place' ? levelFor(content, state, task.game, { place: task.id, now, lane: task.id })?.id : who === 'branch' ? branchLevel(content, state, task.game, { place: task.id, now })?.id : who === 'mijing' ? mijingLevel(state, task) : null);
  if (lv) seriesPlayed(s, task.game, lv);
}
/* THE ONE WRITE of a series' `seen` (in place on `s`): this level of `game` is behind him, so the series deals another next.
   A place's or a room's win comes here through seriesWon; the 灵田's bug round (rules/lingtian.mjs `bugs`), which is no task,
   comes here itself — tests/lingtian-bugs.test.mjs locks that no other rules file writes `.series`. */
export function seriesPlayed(s, game, lv) {
  const was = s.series?.[game]?.seen ?? [];
  if (was.includes(lv)) return;
  s.series = { ...(s.series ?? {}), [game]: { ...(s.series?.[game] ?? {}), seen: [...was, lv] } };
}
// A save from before the series is carried by state.mjs seriesCarry: the page loads state.mjs, and this module's
// imports reach node:fs (tests/page-imports.test.mjs).
