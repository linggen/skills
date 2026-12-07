// rules/series.mjs — a small game's SERIES: one ladder of levels across every place the game is met, each level graded on
// the realm phases, dealt by his realm (Hanli 2026-12-06: 「越往后, 花样越多, 难度越高」 · 「难度可以设置个等级, 这样冷却随机抽取
// 时, 可以根据玩家等级抽取相应难度小游戏关卡」 · 「按境界算吧」 · 「确保玩家筑基中, 不至于抽到练气初的游戏」).
// Part of the rules engine; rules.mjs is its one door.
//
// THE ONE PLACE that decides which level of a series a place deals (`levelFor`). A game joins by data alone: games.json
// `series.<game>` declares the score that measures a level's pressure (`score`, a formula of tools/series-grade.mjs), and
// where its levels are:
//   - a LEVEL series (几何冲刺, 捉虫, 太鼓, 抚琴, 格斗's 心魔): the levels of the game's rows (not `replaced`, not `cut`),
//     story boards' among them (`rows`: only these tasks' rows — and outside the story only these tasks deal it: 格斗's
//     切磋 and 山门's 秦雁 play their own bouts); `elements` where a level's elements are (a list, or a strip of `marks`:
//     太鼓's chart) and `order` their teaching order, when its levels have elements; `story: false` where the story's
//     boards of the game are other things (格斗's bouts are other foes): none anchors the series or is held under it;
//   - a KNOB series (五子棋's rival, 洛书's givens, 残局's depth, 华容道's and 拼图's rungs) or a kit whose levels live in
//     its bundle (砸寨's 柴房): `levels` in the registry row itself, and `knob` the fields of such a level the page plays
//     by, laid on the deal (knobDeal) — a story board's own deal is not one of them.
// Every level carries `grade` (a phase id, state.mjs phaseScale) and `score`, written by tools/series-grade.mjs — never
// set by hand (tests/series.test.mjs recomputes them and fails when stale). Its grade comes from the story's own boards
// (their anchors), or where the story has too few boards of the game to anchor it, from the registry's declared `bands`.
import { phaseAt, phaseScale } from '../state.mjs';
import { timelineOf } from '../rhythm.mjs';
import { capOf } from './cap.mjs';
import { topLv } from './climb.mjs';
import { wonEver } from './pool.mjs';
import { passed } from './world.mjs';

export const seriesOf = (content, game) => content.games?.series?.[game] ?? null;
/* A level's elements, where the registry says they are (`elements`: the list and, in each item, the place of its kind) —
   or a strip of marks (太鼓's `chart`: each of its characters that is one of `marks`, in the order they come); none for a
   series whose levels have none (a knob's). */
export function elementsOf(spec, level) {
  if (!spec?.elements) return [];
  const list = level?.[spec.elements.list] ?? [];
  if (typeof list === 'string') return [...list].filter(c => spec.elements.marks.includes(c));
  return list.map(x => (spec.elements.at == null ? x : x[spec.elements.at]));
}
const liveRows = (content, game) => (content.games?.games ?? []).filter(g => g.id === game && !g.replaced && !g.cut);
const rowsOf = (content, game) => liveRows(content, game).filter(g => Array.isArray(g.levels));
/* Every level of the series, with the row it stands in (none for a registry's own level). */
export const seriesLevels = (content, game) => {
  const spec = seriesOf(content, game);
  if (Array.isArray(spec?.levels)) return spec.levels.map(level => ({ level, row: null }));
  // `rows`: the tasks whose rows hold the series (捉虫: the 药园's own — a story row's level speaks its own scene throughout).
  return rowsOf(content, game).filter(row => !spec?.rows || spec.rows.includes(row.task)).flatMap(row => row.levels.map(level => ({ level, row })));
};
const storyRow = (content, task) => liveRows(content, task?.game).find(g => g.task === task.id && g.scene) ?? null;
/* A story board's level: its row's (the one its `data.level` names), else — a board that plays a knob, or a kit's level by
   key — its own deal as it stands (`id` null: no level of the series; tools/series-grade.mjs scores it to check the bands). */
const levelOfRow = (row, task) => (Array.isArray(row.levels) ? row.levels.find(l => l.id === row.data?.level) ?? row.levels[0] : { id: null, ...(task?.deal ?? {}), ...(row.data ?? {}) });
/* The fields of a knob series' level the page plays by (the registry's `knob`: 五子棋's `ai`, 华容道's `rung` and `layout`),
   laid on a deal — the one translation from a level to what the page reads (Look's place deal, the 秘境 room's, 传闻's step). */
export const knobDeal = (content, game, level) => Object.fromEntries((seriesOf(content, game)?.knob ?? []).filter(k => level?.[k] != null).map(k => [k, level[k]]));

/* Who deals a task's level: 'story' (its scene's row names it — a board the story cut since included) · 'mijing' ·
   'place'; null when its game has no series, or — a series held to `rows` — a board outside them that is not the story's
   (格斗's 切磋 and 山门's 秦雁 play their own bouts; the 心魔 series is met only in its room) — or a board cut from the
   book that kept no scene row (气走经脉's 镜光 · 脉枕: their levels are the 游戏厅's now), dealt nowhere. */
export function dealerOf(content, task) {
  const spec = task?.game ? seriesOf(content, task.game) : null;
  if (!spec) return null;
  const story = (content.games?.games ?? []).some(g => g.id === task.game && g.task === task.id && g.scene);
  if (task.cut && !story) return null;
  if (spec.rows && !story && !spec.rows.includes(task.id)) return null;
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
/* The story's boards of a game in reading order: `{ task, scene, level, phase }` — its anchors and its teacher.
   `story: false` (格斗's 心魔): the story's boards of the game are other foes under other rules — none anchors the series
   or is held under its bands; each still plays its own level. */
export const storyBoards = (content, game) => memo(content, `story|${game}`, () => seriesOf(content, game)?.story === false ? [] : readingOrder(content).flatMap(o => o.boards.map(id => {
  const task = content.tasks.tasks.find(t => t.id === id), row = task?.game === game ? storyRow(content, task) : null;
  return row ? { task: id, scene: o.scene, level: levelOfRow(row, task), phase: scenePhase(content, o.scene) } : null;
}).filter(Boolean)));
/* Each element's teaching scene: where the story first shows it. */
export const taughtAt = (content, game) => memo(content, `taught|${game}`, () => {
  const spec = seriesOf(content, game), out = new Map();
  for (const b of storyBoards(content, game)) for (const k of elementsOf(spec, b.level)) if (!out.has(k)) out.set(k, b.scene);
  return out;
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
const taught = (content, state, game, spec, level) => elementsOf(spec, level).every(k => { const at = taughtAt(content, game).get(k); return Boolean(at) && passed(content, state, at); });
/* The window's levels: graded in [lo, his phase] and taught. `floor` (a phase index) raises lo, never past his phase. */
export function windowOf(content, state, game, floor = -1) {
  const spec = seriesOf(content, game), P = playerPhase(content, state);
  if (!spec || P < 0) return { P, lo: P, levels: [] };
  const lo = Math.min(P, Math.max(0, P - 1, floor));
  const levels = seriesLevels(content, game).map(x => x.level).filter(l => { const g = phaseIndex(content, l.grade); return g >= lo && g <= P && taught(content, state, game, spec, l); });
  return { P, lo, levels };
}
/* THE decider: the level of `game` a place deals him now (null: nothing fits — the place sits out). */
export function levelFor(content, state, game, { place = '', now = new Date(), floor = -1 } = {}) {
  const { P, levels } = windowOf(content, state, game, floor);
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
   for a 秘境 room); a knob series' level as its id and its knob (knobDeal), the page keeping its own look. Null: not a
   place's board of a series; no level (`lv: null, levels: []`) where nothing fits — the board sits out (seriesShut), and
   is never handed an easier one (the page refuses it: games/mount.js dealtNothing). */
export function seriesDeal(content, state, task, now = new Date()) {
  if (dealerOf(content, task) !== 'place') return null;
  const level = levelFor(content, state, task.game, { place: task.id, now });
  if (!level) return { lv: null, levels: [] };
  const row = seriesLevels(content, task.game).find(x => x.level === level)?.row;
  if (!row) return { lv: level.id, ...knobDeal(content, task.game, level) };
  if (row.task === task.id) return { lv: level.id, levels: [level] };
  const { say, end, ...rest } = level;
  return { lv: level.id, levels: [{ ...rest, ...(task.title ? { title: task.title } : {}), ...('book' in level ? { book: task.how ?? null } : {}) }] };
}
/* A place's or a room's board of a series with nothing to deal him: it sits out of the draw (`floor` the 秘境 重's). */
export function seriesShut(content, state, task, { now = new Date(), floor = -1 } = {}) {
  const who = dealerOf(content, task);
  if (who !== 'place' && who !== 'mijing') return false;
  return !levelFor(content, state, task.game, { place: task.id, now, floor });
}
/* Won (in place on `s`, from the save `state` it was dealt on): the level the place dealt — or the 秘境 room's, kept on
   the run (rules/mijing.mjs boardFor) — is played. A story board's is counted by its win (seenOf). */
export function seriesWon(s, content, state, task, now = new Date()) {
  const who = dealerOf(content, task);
  const lv = who === 'place' ? levelFor(content, state, task.game, { place: task.id, now })?.id
    : who === 'mijing' && state.mijing?.run?.room?.board?.task === task.id ? state.mijing.run.room.board.lv : null;
  if (!lv) return;
  const was = s.series?.[task.game]?.seen ?? [];
  if (was.includes(lv)) return;
  s.series = { ...(s.series ?? {}), [task.game]: { ...(s.series?.[task.game] ?? {}), seen: [...was, lv] } };
}
/* A save from before the series (state.mjs fitWorld, unmarked): a game's old climb count (`climb.<game>`, the rungs of
   its practice ladder won — the registry keeps that ladder as `climb_were`) is those levels played. The fields to change. */
export function seriesCarry(content, state) {
  const games = Object.keys(state.climb ?? {}).filter(g => seriesOf(content, g)?.climb_were);
  if (!games.length) return null;
  const series = { ...(state.series ?? {}) }, climb = { ...state.climb };
  for (const g of games) {
    const seen = new Set([...(series[g]?.seen ?? []), ...seriesOf(content, g).climb_were.slice(0, Math.max(0, Number(state.climb[g]) || 0))]);
    series[g] = { ...(series[g] ?? {}), seen: [...seen] };
    delete climb[g];
  }
  return { series, climb };
}
