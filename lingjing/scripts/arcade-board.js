// arcade-board.js — the 游戏厅's 试玩 of a game the model plays (画猜: `meta.ai`), on the REAL game page
// (Hanli, 2026-10-19): the arcade opens index.html on a test save of its own (`arcade-<game>`, seeded
// from a fixture where 银月 walks awake), and the page stands that game's board on the stage as a
// light board — the same card, the same mount, the same her-game hold and the same chat beside it as
// in the story. Only a test save takes it (`board=` is read with `save=`), and a win there pays
// nothing: the board is dealt again. No DOM here.

import { seriesLevels, knobDeal } from './series-levels.mjs';

// The rules own series membership and order; explicit row ladders retain their own boards.
export function arcadeLevels(reg, row, kit = null, lang = 'zh') {
  const name = l => { const n = l?.title ?? l?.name; return typeof n === 'string' ? n : n?.[lang] ?? n?.zh ?? l?.id ?? ''; };
  if (Array.isArray(row.ladder)) return row.ladder.map(id => ({ lv: id, name: name((kit?.levels ?? []).find(l => l.id === id) ?? { id }) }));
  if (row.task && Array.isArray(row.levels)) return row.levels.map((l, i) => ({ lv: l.id ?? String(i + 1), name: name(l) }));
  if (reg.series?.[row.id]) return seriesLevels({ games: reg }, row.id).map(({ level }) => ({ lv: level.id, name: name(level) }));
  const levels = row.data?.levels ?? row.levels ?? kit?.levels ?? [];
  return levels.filter(l => !l.story && !l.realm).map((l, i) => ({ lv: l.id ?? String(i + 1), name: name(l) }));
}

export function arcadeLevelDeal(reg, row, lv) {
  const own = row.data ?? {};
  const entry = !row.ladder && !(row.task && Array.isArray(row.levels)) && reg.series?.[row.id] ? seriesLevels({ games: reg }, row.id).find(x => x.level.id === lv) : null;
  if (entry) {
    if (reg.series[row.id].knob) return { ...own, ...knobDeal({ games: reg }, row.id, entry.level) };
    if (reg.series[row.id].from || reg.series[row.id].kit) return { ...own, lv }; // the page reads the kit's level by `lv`
    return { ...own, levels: [entry.level], lv };
  }
  const level = (row.data?.levels ?? row.levels ?? []).find((l, i) => (l.id ?? String(i + 1)) === lv);
  return level && !row.ladder ? { ...own, levels: [level], lv } : { ...own, lv };
}

export const ARCADE_PREFIX = 'arcade:';
/** The fixture a 试玩 save begins from: 银月 joined and awake (tests/fixtures/saves). */
export const ARCADE_SEED = 'ji-home';

/** The game the page is asked to stand (`&board=<id>`), on a test save only. */
export function arcadeGameOf(search, scratch) {
  if (!scratch) return null;
  const id = new URLSearchParams(search ?? '').get('board') ?? '';
  return /^[a-z]+$/.test(id) ? id : null;
}

export const isArcadeBoard = (id) => String(id ?? '').startsWith(ARCADE_PREFIX);

/** 试玩's address for a game: its own test save, begun again from the fixture, the board named — and, for a story
    row of a game that plays several (今's 聊天: one chat a row), that row's task (`row=`), so its own deal is played. */
export const arcadePlayUrl = (id, task = null) => `index.html?${new URLSearchParams({ save: `arcade-${id}`, seed: ARCADE_SEED, board: id, ...(task ? { row: task } : {}) })}`;

/** The story row a 试玩 asks for (`&row=<task id>`), on a test save only. */
export function arcadeRowOf(search, scratch) {
  if (!scratch) return null;
  const id = new URLSearchParams(search ?? '').get('row') ?? '';
  return /^[a-z0-9-]+$/.test(id) ? id : null;
}

/**
 * 试玩's address for a game the rules stand on the stage themselves (a registry row's `stage`: 讨价还价,
 * 对对子): its own test save begun again from its fixture (tools/arcade-saves.mjs —
 * where its card stands; or a fixture it names, `seed`), and no `board=` — Look brings the card, as in the story.
 */
// `open`: a shelf thing whose 砍价 panel opens as the page lands (the 游戏厅's 砍价 · 货郎上山, kanjia.js).
export const arcadeStageUrl = (stage, days = 0) => `index.html?${new URLSearchParams({ save: stage.save, seed: stage.seed ?? stage.save, ...(days > 0 ? { days: String(days) } : {}), ...(stage.open ? { kanjia: stage.open } : {}) })}`;

/**
 * Days until a visiting shop stands (`visits: { every, offset }` against the local calendar day — rules/visiting.mjs's
 * count): a stage row with a `visitor` (讨价还价 with the pedlar up the mountain) shifts its save's clock that far.
 */
export function visitDays(visits, now = new Date()) {
  if (!visits?.every) return 0;
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return (((visits.offset ?? 0) - day) % visits.every + visits.every) % visits.every;
}

/** What the 游戏厅 deals a registry row: what the story deals it (rules/look.mjs dealOf) — the row's `data` (the phone
    falls to its task's `deal`), and a story row's own `levels` (only those marked story or realm, where it marks some).
    A story row with no `data` (宗门大比's 格斗 bouts: 喷嚏符 is 何七's level) dealt nothing, so its board played its
    registry's first level — 秦雁, whatever the row (Hanli on the phone 10-31). linggen-mobile's arcadeGames mirrors it. */
export function arcadeDeal(row, task = null) {
  const own = row?.data ?? task?.deal ?? {};
  if (!row?.task || !Array.isArray(row.levels) || !row.levels.length) return own;
  const off = (l) => l.story || l.realm;
  return { ...own, levels: row.levels.some(off) ? row.levels.filter(off) : row.levels };
}

/** The registry row a 试玩 deals from: the story row asked for (`task`, one that carries its own deal), else — a story board
    no row names (its cell places it, story-cell.mjs; `story` its task) — the game's own row dealt as that task deals it, under
    the task's title; else the game's own row (no story task), else its first. */
export function arcadeRow(registry, id, task = null, story = null) {
  const rows = (registry?.games ?? []).filter((g) => g.id === id && !g.replaced);
  const asked = task ? rows.find((g) => g.task === task && g.data) : null;
  const own = rows.find((g) => !g.task) ?? rows[0] ?? null;
  if (asked || !own || !story || story.id !== task) return asked ?? own;
  return { ...own, task: story.id, ...(story.title ? { name: story.title } : {}), ...(story.how ? { how: story.how } : {}), data: story.deal ?? {} };
}

/** The 试玩's title in the tray: the 游戏厅 row's own name (「周衡 · 一个灯谜」, a story row of 聊天 · 今线), in the page's
    language; a row without one falls to the game module's name, then its id (11-02: every 今线 row read 「聊天 · 今线」). */
export function arcadeTitle(row, meta, id, lang = 'zh') {
  const own = row?.name?.[lang] ?? row?.name?.zh;
  if (own) return own;
  const name = meta?.name;
  return name?.zh ? `${name.zh}${name.en ? ` · ${name.en}` : ''}` : id;
}

/**
 * Look with the 试玩 board among its tasks: a light board standing open (stage.mjs stands it on any
 * stage), the game's deal from its row, and `her` — the round holds 银月 out of the 木牌
 * (rules/hergame.mjs `arcade:<game>`) — and its card first on Look's `stage`. A Look that already holds it is left as it is.
 */
export function withArcade(look, game, { row = null, title = null } = {}) {
  if (!look || !game) return look;
  const id = `${ARCADE_PREFIX}${game}`;
  if ((look.tasks ?? []).some((t) => t.id === id)) return look;
  const deal = { ...(row?.data ?? {}), who: 'yinyue', fixed: true };
  const task = { id, kind: 'board', game, status: 'offered', light: true, open: true, her: true, hosted: true, title: title ?? game, deal };
  // …and on the stage Look drew (its `stage`, the rules' reading — made without the 试玩, so the page stood only what the
  // save had: 泗水岸's 降妖, the 试玩 left in the tray, 11-02): first of the games here, so it takes the slot.
  // …and a row in the tray's list (Look's `agenda`, the rules' — made without it too): put away (✕ · 留), the board waits
  // there, 玩, and never stands up again by itself (Hanli 11-08: 「关闭后会马上再出来」).
  const listed = { key: `task:${id}`, group: 'other', kind: 'task', id, tray: true };
  return { ...look, tasks: [...(look.tasks ?? []), task], ...(Array.isArray(look.stage) ? { stage: [{ card: 'board', id }, ...look.stage] } : {}),
    ...(Array.isArray(look.agenda) ? { agenda: [listed, ...look.agenda] } : {}) };
}

/* 收着的棋局 in the 游戏厅 (Hanli 11-03, 留 on its shell): this browser's own, at most 20 — the 游戏厅 keeps no save. */
const KEPT_KEY = 'lingjing:arcade-kept';
export const keptRead = (store = globalThis.localStorage) => { try { return JSON.parse(store?.getItem(KEPT_KEY) ?? '[]') ?? []; } catch { return []; } };
export function keptAdd(entry, store = globalThis.localStorage) {
  const list = [entry, ...keptRead(store).filter((e) => e.id !== entry.id || e.level !== entry.level)].slice(0, 20);
  try { store?.setItem(KEPT_KEY, JSON.stringify(list)); } catch { /* storage refused: nothing kept */ }
  return list;
}
