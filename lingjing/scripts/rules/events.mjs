// rules/events.mjs — the day's share of the three event games (兽潮 · 比武切磋 · 妖兽出没): one mechanism.
// Part of the rules engine; rules.mjs is its one door.
//
// No cooldown since 2026-12-09 (Hanli: 「冷却等其他的都从一个抽屉里出, 玩家有体力, 所以不用有其他限制」): when each is played
// is the 小游戏抽屉's (rules/drawer.mjs). What stays is pay: the day's first `full` pay in full, then play_pay.replay's
// falling share (100 · 50 · 10%: the third half, the rest a tenth). Declared in balance.json `events.<id>` (`full`, and the
// event's own keys); the save keeps `state.events[<id>] = { at, day, n }` — `n` how many were completed on `day`.
// Nothing here names an event: an id is handed in.
import { dayKey } from '../state.mjs';

/* The event's row (balance.json `events.<id>`), or null where the world declares none. */
export const eventOf = (content, id) => content.balance?.events?.[id] ?? null;
/* What the save keeps of it. */
export const eventRec = (state, id) => state?.events?.[id] ?? null;

/* How many were completed today. */
export const eventsToday = (state, id, now) => (eventRec(state, id)?.day === dayKey(now) ? eventRec(state, id).n ?? 0 : 0);

/* The share the next pays: the day's first `full` in full, then play_pay.replay's falling share. */
export function eventShare(content, state, id, now) {
  const full = eventOf(content, id)?.full ?? Infinity, fall = content.balance?.play_pay?.replay ?? [1];
  const today = eventsToday(state, id, now);
  return today < full ? 1 : fall[Math.min(today - full + 1, fall.length - 1)];
}

/* Completed and paid: the day's count moves on. Mutates `state`. */
export function eventDone(state, id, now) {
  const n = eventsToday(state, id, now) + 1;
  state.events = { ...state.events, [id]: { at: now.toISOString(), day: dayKey(now), n } };
  return state.events[id];
}
