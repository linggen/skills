// 几何冲刺's bot (tools/board-bots.mjs shape: `bot(state, see)` → { hold } | { release } | null): a short forward
// search in the pure model — the runner carried on by the rules themselves, the press it would make tried in turn:
// nothing, a tap, a hold — each for a short stretch, then the same again, to a little under a second ahead; the first
// way that lives is taken (nothing before a tap before a hold). `see.lead` (the hand's delay) is played out first, with the
// presses already in flight (`see.pending`) landing in it where they will: its hand is the pipelined one (tools/board-bots.mjs
// playPiped, 2026-12-11) — the eye looks again while a press is on its way, so it lets go and presses an orb at the top of
// the jump it has just made, as a person plays the two presses as one rhythm.
import { STEP_MS, act, tick } from '../dash.js';

const SEG = 7; //    steps a stretch (~117 ms)
const DEPTH = 7; //  stretches ahead (~0.8 s)

const copy = (s) => ({ ...s });
function run(s, steps, input) {
  for (let i = 0; i < steps; i++) {
    if (i === 0 && input !== 'none') { if (!s.holding) s.pressed = true; s.holding = true; }
    if (input === 'tap' && i === 1) s.holding = false;
    if (input === 'none') s.holding = false;
    tick(s, STEP_MS);
    if (s.phase === 'dead') return false;
    if (s.won) return true;
  }
  return true;
}
/** Does some way of pressing live from `s` for `depth` stretches more? */
function lives(s, depth) {
  if (depth === 0 || s.won) return true;
  for (const input of ['none', 'tap', 'hold']) {
    const c = copy(s);
    if (run(c, SEG, input) && lives(c, depth - 1)) return true;
  }
  return false;
}
/** The first input that lives, now. */
export function choose(s) {
  for (const input of ['none', 'tap', 'hold']) {
    const c = copy(s);
    if (run(c, SEG, input) && lives(c, DEPTH - 1)) return input;
  }
  return 'tap';
}

/* The run `lead` ms on, the presses in flight landing on the way (as the harness's dataOf sends them). */
function ahead(s, lead, pending = []) {
  let p = copy(s), t = 0;
  for (const { a, in: at } of [...pending].sort((x, y) => x.in - y.in)) {
    if (at > lead) break;
    if (at > t) { p = tick(p, at - t); t = at; }
    p = act(p, a.hold ? { g: 'hold' } : a.release ? { g: 'release' } : a).state ?? p;
  }
  return lead > t ? tick(p, lead - t) : p;
}

export function bot(s, see = {}) {
  const pending = see.pending ?? [];
  if (!s.live || s.won) return s.holding && !pending.length ? { release: true } : null;
  if (s.phase === 'ready') return s.first && !pending.length ? { hold: {} } : null;
  if (s.phase === 'dead') return s.holding && !pending.length ? { release: true } : null;
  const p = ahead(s, see.lead ?? 0, pending);
  if (p.phase !== 'play') return null;
  const want = choose(p);
  if (want === 'none') return p.holding ? { release: true } : null;
  // A press is a hold, let go on a later look: held, a press a little early still jumps on landing (the classic's buffer), as a
  // hand that presses early keeps its finger down. Measured (2026-12-11): a 70 ms tap instead doubled the deaths at ss and bb,
  // and on 伏田 (two orbs) died 3.0 a clear to the hold's 1.7 — the pipelined hand lets go in the air in time for the orb.
  if (!p.holding) return { hold: {} };
  return want === 'tap' && p.grounded ? { release: true } : null;
}
bot.hand = { pipeline: true };
