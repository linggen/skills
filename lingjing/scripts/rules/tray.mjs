// rules/tray.mjs — 手边的棋局: what stands beside the story now — 闭关, a pool's fight where he stands, the 时辰's happenings,
// a 秘境令 (Hanli 2026-11-02: 「可以, 按你说的做」). The small games are not here: they are the 小游戏抽屉's one card
// (rules/drawer.mjs, Look's `drawer`, Hanli 2026-12-09).
// Part of the rules engine; rules.mjs is its one door.
//
// The tray is one row: the 回's story boards (the page's own, from Look's `tasks`), then this list — Look's `tray`. Each
// system declares its own entry in the one registry (rules/aside.mjs PLAY_KINDS `tray`); here they are read, placed and
// ordered, nothing more: where he stands or where it opens anywhere, 开局 (`act: 'open'`); else a walk there when `move`
// would take him (`act: 'go'`, the same checks the verb makes); else no button. Then a pool at rest, only when back
// within hours (COOL_MAX_MIN).
import { gated } from './locks.mjs';
import { move } from './travel.mjs';
import { placeName, placeOf } from './world.mjs';
import { PLAY_KINDS } from './aside.mjs';
import { shichenOf } from './pool.mjs';
import { seclusionHold } from './seclusion.mjs';

// The page's opener names the action it invokes; seclusion.mjs alone decides whether it is held.
const TRAY_ACTION = {
  play: e => ['task', { action: 'play', id: e.arg }], duel: e => ['duel', { id: e.arg }], divine: () => ['divine', {}],
};
export function traySeclusionHold(state, row) {
  const action = row.act === 'go' ? ['move', { place: row.go?.id }] : row.act === 'open' ? TRAY_ACTION[row.opens]?.(row) : null;
  return action ? seclusionHold(state, ...action) : null;
}

/* A pool at rest is in the tray while it comes back within this many minutes (agent's pick, Hanli delegated 11-02: 6 时辰). */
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
  const sorted = rows.map((r, i) => [r, i]).sort((a, b) => RANK[a[0].seg] - RANK[b[0].seg] || a[1] - b[1]).map(([r]) => {
    const held = traySeclusionHold(state, r);
    return held ? { ...r, held: true, held_say: held.result.say } : r;
  });
  // 观里的事 (rules/happenings.mjs): how many happenings stand lit, and the minutes till the next 时辰 lights its own — the
  // footer chip's 「未时 · 47 分换一批」.
  const lit = sorted.filter(r => r.happening).length, shichen = shichenOf(now);
  return { rows: sorted, hour: lit ? { i: shichen.i, happen: lit, change_min: Math.max(1, Math.ceil((shichen.end - now) / 60_000)) } : null };
}
