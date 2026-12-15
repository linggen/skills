// rules/drawer-round.mjs — the round open in the 小游戏抽屉, read (rules/drawer.mjs decides and settles it).
// Part of the rules engine; rules.mjs is its one door.
//
// A game module asks here whether the drawer has opened its game — and nothing else: when a game may be played is
// rules/drawer.mjs's alone (tests/drawer-lock.test.mjs). It imports nothing, so every module may read it.

/* The open round: { rid, id, kind, task?, at?, game?, cost, started, opened } — or null. */
export function roundOf(state) {
  return state?.drawer?.round ?? null;
}
/* Is the round open on this catalogue kind (`shouchao`, `ladder`, `board` …)? */
export function roundOn(state, kind) {
  return roundOf(state)?.kind === kind;
}
/* Is the round open on this board (a task id)? */
export function roundBoard(state, task) {
  const r = roundOf(state);
  return Boolean(r && task && r.task === task);
}
/* Where the round's game is met (妖兽出没's pool), when it is a place's: its place id, else null. */
export function roundPlace(state, kind) {
  const r = roundOf(state);
  return r && r.kind === kind ? r.at ?? null : null;
}
