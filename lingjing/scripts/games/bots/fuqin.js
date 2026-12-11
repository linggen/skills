// The human-like player for 抚琴 (games/fuqin.js; tools/board-bots.mjs): it hears the tune, so it strikes the next key as
// the hand's delay (`see.lead`) is about to bring it to the bridge — a tap on that lane (a long key is held to its end by
// the rules, Piano Tiles' way). Its hand is the pipelined one (tools/board-bots.mjs playPiped, 2026-12-11: 200 ms ± 40,
// the eye looking again 120 ms after it decided); a key a tap in flight already answers (`see.pending`) is passed over.
export function bot(s, see = {}) {
  if (!s.live || s.won || s.phase !== 'play') return null;
  const when = s.clock + (see.lead ?? 0);
  const n = s.notes.filter((x) => s.res[x.i].head == null)[(see.pending ?? []).length];
  return n && n.t <= when ? { g: 'tap', lane: n.lane } : null;
}
bot.hand = { pipeline: true };
