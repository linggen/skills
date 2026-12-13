// The human-like player for 拼图 (games/pintu.js; tools/board-bots.mjs): look for the first square whose piece is not
// its own, tap the piece that belongs there, then the square — a trade puts it home; once every piece sits home, pick
// each turned one and turn it upright. Whole under 锔, it reckons the nails as a player who works it out does: the fewest set
// that holds every crack (games/pintu-mend.js nextNail), a nail at a time. A cloth's pinned corners are home: never touched.
import { nextNail } from '../pintu-mend.js';

export function bot(s) {
  if (!s || s.won) return null;
  if (s.mending) {
    const next = nextNail(s.mend, s.put);
    return next ? { g: 'nail', p: next.put ?? next.take } : null;
  }
  const i = s.tiles.findIndex((t, k) => t.id !== k);
  if (i >= 0) {
    const from = s.tiles.findIndex((t) => t.id === i);
    return s.sel === from ? { g: 'tile', i } : { g: 'tile', i: from };
  }
  const k = s.tiles.findIndex((t) => t.r !== 0);
  if (k < 0) return null;
  if (s.sel != null && s.sel !== k) return { g: 'unpick' }; // the last one turned is still picked: a tap on another would trade them
  return s.sel === k ? { g: 'turn' } : { g: 'tile', i: k };
}
