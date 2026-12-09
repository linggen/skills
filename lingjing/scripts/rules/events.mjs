// rules/events.mjs — the event games' rows (兽潮 · 比武切磋 · 妖兽出没): balance.json `events.<id>`.
// Part of the rules engine; rules.mjs is its one door.
//
// No cooldown since 2026-12-09 (Hanli: 「冷却等其他的都从一个抽屉里出, 玩家有体力, 所以不用有其他限制」): when each is played
// is the 小游戏抽屉's (rules/drawer.mjs). No day's share either (Hanli 2026-12-09: 「没有重玩的限制了, 删掉吧」): every round
// won pays as the first. What a row holds is the event's own (妖兽出没's `pools`, `fight_scale`, its title).
// Nothing here names an event: an id is handed in.

/* The event's row (balance.json `events.<id>`), or null where the world declares none. */
export const eventOf = (content, id) => content.balance?.events?.[id] ?? null;
