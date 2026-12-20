// rules/rotation.mjs — a place's boards inside the walls.
// Part of the rules engine; rules.mjs is its one door.
//
// - **A place's boards**: its fixed `has.games` (gamesAt). The daily pool of boards (`has.games_pool`) is gone — no place kept one.
// - **A wall's daily errands** (执事堂's east-wall board, quests/wall.json, 2026-10-27) went 2026-12-19 with the 榜文 (proposal-D § 4:
//   差事 are small stories now). A save's open one is let go on load (state.mjs fitQuests, RETIRED_QUEST).
// Nothing here names a place or a board: the data declares them.

/* The boards a place hosts: its fixed `has.games`, the one answer (no place keeps a daily pool of boards any more, 2026-12-16:
   the map, the errands, the gates and the drawer all read it; content.mjs lints the places' list). */
export const gamesAt = place => place?.has?.games ?? [];
