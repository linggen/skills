// rules/qiecuo.mjs — 切磋 · 演武场: a daily bout with a fellow disciple, on 格斗's board — a plot the game alone has, beside
// 兽潮 (Hanli 2026-10-28: 「宗门大比的剧情过后, 可以弄一个每天一次的日常比武切磋, 让用户玩格斗…和兽潮并列的一个时间触发游戏,
// 冷却3小时」). Part of the rules engine; rules.mjs is its one door.
//
// No cooldown since 2026-12-09: one of the 小游戏抽屉's games (rules/drawer.mjs), played wherever he stands when the drawer
// deals it; its 体力 is the drawer's. Every bout won pays alike (Hanli 2026-12-09: 「没有重玩的限制了」).
// The rest is the task row's (tasks/world.json `qiecuo`): the scene that opens it (`after`: the 大比 behind him), the frame
// lines (`lines`: who challenges, and why, by the opponent) and 银月's one telling (`tell`, on the first bout until one is
// over). Its pay: a bout's 体力 × the formula × ★ (boutGrant).
//
// THE BOUTS (step 3 of the 格斗 series, 2026-12-11 — review § 4.4: 「切磋退出自己的 climbed，每一段是一行真正的关」): bout n is
// a rung of 格斗's branch ladder (games.json, the `qiecuo` row: one new thing a rung, each graded), dealt by his realm by the
// ONE series dealer (rules/series.mjs levelFor, the `qiecuo` lane — the 山门 deals the same lane): the lowest rung of his
// window he has not beaten, else one of the window by the save's seed and n — so a bout waiting is the same bout however
// long it waits, and leaving it cannot reroll it. A rung beaten is counted by the win (seriesWon); a bout lost deals the
// same rung again. A bout is over when won (paid) or lost; put down (✕) it is the same bout next time.
import { dayKey, lockedOf, pick, seedOf, staminaCost } from '../state.mjs';
import { clone, pay, refuse } from './core.mjs';
import { roundOf, roundOn } from './drawer-round.mjs';
import { sideLine } from './hui.mjs';
import { stonesAt, xiuweiOf } from './playpay.mjs';
import { hashOf } from './travel.mjs';
import { keyDrop } from './mijing.mjs';
import { eventOf } from './events.mjs';
import { beatOf, passed, sceneOf } from './world.mjs';
import { levelFor } from './series.mjs';

const boutTask = content => (content.tasks?.tasks ?? []).find(t => t.qiecuo) ?? null;
/* The bout's task (tasks.mjs asks it alone, never the generic period). */
export const isBout = (content, id) => boutTask(content)?.id === id;

const EVENT = 'qiecuo';

/* ── Who may spar ── */
/* Opened by the story: past the 大比, a rung for his realm. The drawer's entry reads this alone (rules/drawer.mjs drawerHeld). */
function boutOpen(content, state, t) {
  const c = t.qiecuo;
  if (c.after && !passed(content, state, c.after)) return false;
  return Boolean(rungOf(content, state, t, 1));
}
/* …and fought now: out of any instance, run, fight or key beat, on the 古 line — wherever he stands. */
function boutUp(content, state, t) {
  if (state.sealed || state.rerun || state.fight || beatOf(content, state)) return false;
  return boutOpen(content, state, t) && !sideLine(content, sceneOf(content, state));
}
/* The drawer's entry (rules/drawer-games.mjs): the next bout, once the story has opened it. */
export function boutEntry(content, state) {
  const t = boutTask(content);
  if (!t || !boutOpen(content, state, t)) return [];
  const row = qiecuoRow(content, state);
  return [{ id: EVENT, task: t.id, title: row.title ?? pick(t.qiecuo.title, state.lang), ...(row.lv ? { lv: row.lv } : {}) }];
}
/* Look's task list: the bout offered while the drawer's round is on it. */
export function qiecuoHosted(content, state) {
  const t = boutTask(content);
  if (!t || !roundOn(state, EVENT) || !boutUp(content, state, t)) return {};
  return { [t.id]: { status: 'offered' } };
}
/* Its win may be played and counted: the drawer's round is on it. */
export function qiecuoHere(content, state, id) {
  const t = boutTask(content);
  return Boolean(t) && t.id === id && roundOn(state, EVENT) && boutUp(content, state, t);
}

/* ── The bout ── */
/* Bout n's rung: the series' deal for the 切磋 lane. Fixed by n, never by the day (`now` the epoch: levelFor's turn through a
   window all beaten is by place and day — the place here is the bout). */
const BOUT_DAY = new Date(0);
const rungOf = (content, state, t, n) => levelFor(content, state, t.game, { place: `${t.id}|${n}`, now: BOUT_DAY, lane: t.id });
/* A 格斗 level of games.json by id. */
export function levelOf(content, id) {
  for (const g of content.games?.games ?? []) if (g.id === 'fighter') for (const l of g.levels ?? []) if (l.id === id) return l;
  return null;
}
const draw = (seed, n, key) => hashOf(`${seed}|qiecuo|${n}|${key}`);

/* Bout n: the rung, who stands on it (the level's `who`), the words — from the save's seed and n. */
export function boutOf(content, state) {
  const t = boutTask(content);
  if (!t) return null;
  const c = t.qiecuo, n = (state.qiecuo?.n ?? 0) + 1;
  // the rung the drawer's round was dealt rides on it (its entry's `lv`), so the win that counts the rung seen (rules/series.mjs
  // seriesWon) leaves the bout it ends the same bout — as rules/ladder.mjs keeps its level on the round
  const held = roundOn(state, EVENT) ? roundOf(state)?.lv : null;
  const level = (held && levelOf(content, held)) || rungOf(content, state, t, n);
  if (!level) return null;
  const lines = (c.lines ?? []).filter(l => l.who === level.who);
  const line = lines.length ? lines[draw(seedOf(state), n, 'line') % lines.length] : null;
  return { n, level, foe: { id: level.who ?? level.id }, line };
}

/* The level bout n plays: the rung as it stands; 银月's one telling the first time and the frame line before its own `ready`. */
export function boutLevel(content, state, bout, t = boutTask(content)) {
  const base = bout.level, c = t.qiecuo;
  const lead = [...(state.qiecuo?.told ? [] : c.tell ?? []), ...(bout.line ? [bout.line] : []), base.ready].filter(Boolean);
  const ready = Object.fromEntries(['zh', 'en'].map(l => [l, lead.map(x => pick(x, l)).join('\n\n')]));
  return { ...base, ready, bout: { n: bout.n, foe: bout.foe.id } };
}

/* Look's row for the bout: its title (the opponent, the style), the deal (one level; `once`: a loss is the bout's end,
   never dealt again in place). */
export function qiecuoRow(content, state) {
  const t = boutTask(content), bout = boutOf(content, state);
  if (!t || !bout) return {};
  const lang = state.lang, c = t.qiecuo;
  const title = [pick(c.title, lang), pick(bout.level.foe?.name, lang) ?? bout.foe.id].filter(Boolean).join(' · ');
  return {
    tide: true, qiecuo: true, bout: bout.n, foe: bout.foe.id, lv: bout.level.id, title,
    ...(bout.line ? { call: pick(bout.line, lang) } : {}),
    deal: { levels: [boutLevel(content, state, bout, t)], once: true },
  };
}

/* ── Pay ── */
/* A bout won's grant: the bout's 体力 × the formula (playpay.mjs xiuweiOf, 2026-11-02 — was `events.qiecuo.share` of the
   layer) × ★; 灵石 as a 格斗 board's. The same for every bout won. */
export function boutGrant(content, state, stars = 3) {
  const pp = content.balance?.play_pay ?? {}, ev = eventOf(content, EVENT);
  if (!ev) return null;
  const f = pp.stars?.[String(stars)] ?? 1;
  const units = staminaCost(content, boutTask(content)?.qiecuo?.cost ?? 'game');
  const progress = Math.round(xiuweiOf(content, state, units, { board: true }) * f); // a bout is a small game (2026-11-10)
  const wealth = Math.round(stonesAt(content, state, pp.wealth?.['格斗'] ?? pp.wealth?.default ?? 0) * f);
  return { table: 'play', progress, wealth };
}

/* ── Over ── */
/* The bout over, won or lost: the next bout is the next n. */
function overOn(s, bout, ctx, id, outcome) {
  const held = s.qiecuo ?? {}, key = dayKey(ctx.now);
  s.qiecuo = {
    ...held, n: bout.n, told: true,
    last: { foe: bout.foe.id, lv: bout.level.id, outcome },
  };
  s.tasks[id] = { status: 'done', period: key, done_at: ctx.now.toISOString(), ...(outcome !== 'won' ? { outcome } : {}) };
}
/* Its win handed in (tasks.mjs taskDone): the bout's 灵气, the pay by stars, the next bout. */
export function qiecuoDone(state, content, ctx, id) {
  const t = boutTask(content), c = t.qiecuo;
  if (!state.wins?.[id]) return refuse('not-won', null);
  const bout = boutOf(content, state);
  if (!bout) return refuse('not-here', null);
  const s = clone(state); // its 体力 is the drawer's (rules/drawer.mjs), at the round's end
  delete s.wins[id];
  const stars = Math.max(1, Math.min(3, Number(s.stars?.[id] ?? 1) || 1));
  if (s.stars) delete s.stars[id];
  const g = boutGrant(content, state, stars);
  const locked = lockedOf(content, s).includes('wealth');
  const paid = g ? pay(content, s, ctx, { table: g.table, play: 'qiecuo', progress: g.progress, wealth: locked ? 0 : g.wealth }) : {}; // `play`: 问签's 宜 (fortune.mjs)
  overOn(s, bout, ctx, id, 'won');
  const key = keyDrop(content, s, ctx, 'qiecuo'); // a bout won may drop a 秘境令 (rules/mijing.mjs: balance.json's chance, its day cap)
  return { state: s, result: { ok: true, done: id, ...(key ? { key } : {}), bout: bout.n, foe: bout.foe.id, lv: bout.level.id, stars, paid, gives: null, line: pick(t.done_line, s.lang) } };
}
/* Lost (`task --action=lost`, the page as the bout ends unwon): over, unpaid. */
export function qiecuoOver(state, content, ctx, id, outcome) {
  if (!qiecuoHere(content, state, id)) return refuse('not-here', null);
  const bout = boutOf(content, state);
  if (!bout) return refuse('not-here', null);
  const s = clone(state);
  delete s.wins?.[id];
  overOn(s, bout, ctx, id, outcome);
  const t = boutTask(content);
  return { state: s, result: { ok: true, over: id, outcome, bout: bout.n, foe: bout.foe.id, ...(outcome === 'skipped' ? { left: id } : {}), line: pick(t.qiecuo[outcome === 'lost' ? 'lost_line' : 'left_line'], s.lang) ?? null } };
}
