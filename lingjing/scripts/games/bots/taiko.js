// The human-like player for 太鼓 (games/taiko.js; tools/board-bots.mjs): it hears the beat, so it strikes a mark as the
// hand's delay (`see.lead`) is about to bring it to the ring — 咚 or 咔 as the mark is, both keys on a big one; on a roll
// it drums 咚, on a balloon 咚 and 咔 in turn. Its hand is the pipelined one (tools/board-bots.mjs playPiped, 2026-12-11:
// 200 ms ± 40, the eye looking again 120 ms after it decided) — a drummer's six to eight strokes a second, not three; a mark
// a stroke in flight already answers (`see.pending`) is passed over.
export function bot(s, see = {}) {
  if (!s.live || s.won || s.phase !== 'play') return null;
  const when = s.clock + (see.lead ?? 0), pending = see.pending ?? [];
  const long = s.notes.find((n) => n.kind !== 'hit' && when >= n.t && when <= n.end && !(n.kind === 'balloon' && s.res[n.i].done));
  if (long) {
    const last = pending.at(-1)?.a.side ?? s.res[long.i].last;
    return { g: 'hit', side: long.kind === 'balloon' && last === 'don' ? 'ka' : 'don' };
  }
  let owed = pending.length;
  for (let k = s.next; k < s.hits.length; k += 1) {
    const n = s.notes[s.hits[k]];
    if (s.res[n.i].grade != null) continue;
    if (owed > 0) { owed -= 1; continue; }
    return n.t <= when ? { g: 'hit', side: n.side, ...(n.big ? { both: true } : {}) } : null;
  }
  return null;
}
bot.hand = { pipeline: true };
