// rules/tray.mjs — 手边的棋局: every game playable now beside the story, and the cooldowns that come back within hours
// (Hanli 2026-11-02: 「可以, 按你说的做」 — after a reload he could not find where the timed games were).
// Part of the rules engine; rules.mjs is its one door.
//
// The tray is one row: the 回's story boards (the page's own, from Look's `tasks`), then this list — Look's `tray`. Each
// system declares its own entry in the one registry (rules/aside.mjs PLAY_KINDS `tray`); here they are read, placed and
// ordered, nothing more: where he stands or where it opens anywhere, 开局 (`act: 'open'`); else a walk there when `move`
// would take him (`act: 'go'`, the same checks the verb makes); else no button. Then the cooldowns, only those back
// within hours (COOL_MAX_MIN) — a game done for today waits for tomorrow out of the tray (Hanli 10-28: 「玩过一次怎么还有?」).
import { gated } from './locks.mjs';
import { move } from './travel.mjs';
import { placeName, placeOf } from './world.mjs';
import { PLAY_KINDS } from './aside.mjs';
import { drawPool, shichenOf } from './pool.mjs';
import { seclusionHold } from './seclusion.mjs';

// The page's opener names the action it invokes; seclusion.mjs alone decides whether it is held.
const TRAY_ACTION = {
  play: e => ['task', { action: 'play', id: e.arg }], duel: e => ['duel', { id: e.arg }],
  duizi: () => ['duizi', { action: 'open' }], divine: () => ['divine', {}],
};
export function traySeclusionHold(state, row) {
  const action = row.act === 'go' ? ['move', { place: row.go?.id }] : row.act === 'open' ? TRAY_ACTION[row.opens]?.(row) : null;
  return action ? seclusionHold(state, ...action) : null;
}

/* A cooldown is in the tray while it comes back within this many minutes (agent's pick, Hanli delegated 11-02: 6 时辰).
   兽潮 · 切磋 · 妖兽出没 · 饭桶 · a pool at rest wait 1–3 h; nothing daily waits past this, and a wait that long is tomorrow's. */
export const COOL_MAX_MIN = 12 * 60;

/* The order of the row after the story boards: 开局 here, a walk there, a notice, a cooldown. */
const RANK = { open: 0, go: 1, notice: 2, cool: 3 };

/* Whether a tap may walk him to `id` now: the verb itself asked, through every gate the page's call passes
   (the story's locks, a sealed instance, the book set aside, a fight, 闭关, a 秘境 run) — a road refused shows no button. */
let walker = null; // made at first use: the rules' modules import one another
function wayTo(content, state, ctx, id) {
  if (state.fight || state.mijing?.run) return null;
  walker ??= gated({ move }).move;
  // Find the road as it would stand after 出关; seclusionHold marks its button below.
  const walking = state.seclusion ? { ...state, seclusion: null } : state;
  const r = walker(walking, content, { ...ctx, quests: ctx.quests ?? [] }, { place: id })?.result;
  return r?.ok && !r.here ? placeName(content, state, placeOf(content, id)) : null;
}

/* Look's `tray`: the registry's entries, each placed and given its button; the book set aside, only what
   先放一放 does not already offer, and no walk (Move waits for the book). */
export function trayLook(content, state, view, ctx, asideOffers = []) {
  if (!view || state.mijing?.run) return { rows: [], hour: null };
  const now = ctx.now ?? new Date(), offered = new Set(state.aside ? asideOffers.map(o => o.id) : []);
  const ways = new Map(), way = id => (ways.has(id) ? ways.get(id) : ways.set(id, wayTo(content, state, ctx, id)).get(id));
  const name = id => placeName(content, state, placeOf(content, id));
  const rows = PLAY_KINDS.filter(k => k.tray && k.in !== 'shi').flatMap(k => k.tray(content, state, view, now).map(e => ({ kind: k.kind, ...e })))
    .filter(e => !offered.has(e.id))
    .flatMap((e) => {
      const { places = null, notice, ...row } = e;
      const here = !places || places.includes(state.place);
      const where = places ? name(here ? state.place : places[0]) : null;
      if (e.wait_min > 0) return e.wait_min <= COOL_MAX_MIN ? [{ ...row, seg: 'cool', ...(where ? { where } : {}) }] : [];
      if (notice) return [{ ...row, seg: 'notice', ...(where ? { where } : {}) }];
      if (here && e.opens) return [{ ...row, seg: 'open', act: 'open', ...(where ? { where } : {}) }];
      const to = state.aside ? null : (places ?? []).filter(id => id !== state.place).map(way).find(Boolean);
      return [to ? { ...row, seg: 'go', act: 'go', where: to, go: to } : { ...row, seg: 'notice', ...(where ? { where } : {}) }];
    });
  // 小游戏池 (rules/pool.mjs): of the 时辰's three, in their seeded order, only the first not yet played stands — the next
  // comes once it is played (Hanli 11-02: 「如果第一个玩家没玩, 不用接着添加后面的」) — and a round still open beside it.
  // …the one it holds stands until it is itself played (pool.mjs drawPool `shown`, `pool_hold`, 2026-11-04).
  const draw = drawPool(content, state, rows, PLAY_KINDS, now), { drawn, members, open, retired } = draw, shichen = shichenOf(now);
  // A round under way (`resume`) stands wherever it falls in the order: begun from the stage, it is not lost behind the first.
  const shown = new Set([...(draw.shown ? [draw.shown] : []), ...drawn.filter(d => d.resume && !d.played).map(d => d.id), ...open]);
  // This 时辰's draw is marked (`pool`): 事 lists them together under the 时辰's heading, the tray's card says when they change.
  const drawnIds = new Set(drawn.map(d => d.id));
  // A declined light offer stays manually playable even when the rotating pool did not draw it.
  const declined = new Set((view.tasks ?? []).filter(t => t.light && t.declined).map(t => t.id));
  const kept = rows.filter(r => !retired.has(r.id) && (!members.has(r.id) || shown.has(r.id) || declined.has(r.task))).map(r => (drawnIds.has(r.id) ? { ...r, pool: true } : r));
  const sorted = kept.map((r, i) => [r, i]).sort((a, b) => RANK[a[0].seg] - RANK[b[0].seg] || a[1] - b[1]).map(([r]) => {
    const held = traySeclusionHold(state, r);
    return held ? { ...r, held: true, held_say: held.result.say } : r;
  });
  // No 「N 分后换」 (2026-11-04): an unplayed game no longer changes with the 时辰 (pool.mjs drawPool), so no countdown is told.
  // `draw` · `game`: what the row holds, for the door to pin (rules.mjs, pool.mjs pinHold).
  // 观里的事 (rules/happenings.mjs): how many happenings stand lit, and the minutes till the next 时辰 lights its own — the
  // footer chip's 「未时 · 47 分换一批」 (a happening changes with the 时辰; the 小游戏池's one game waits till played).
  const lit = sorted.filter(r => r.happening).length;
  return { rows: sorted, hour: { i: shichen.i, drawn: drawn.length, played: drawn.filter(d => d.played).length, draw: draw.shichen.start.toISOString(), game: draw.shown,
    ...(lit ? { happen: lit, change_min: Math.max(1, Math.ceil((shichen.end - now) / 60_000)) } : {}) } };
}
