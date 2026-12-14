// 夺路's bot (tools/board-bots.mjs shape: `bot(state, see)` → { hold } | { release } | null): a short forward
// search in the pure model — the runner carried on by the rules themselves, the press it would make tried in turn:
// nothing, a tap, a hold — each for a short stretch, then the same again, to a little under a second ahead; the first
// way that lives is taken (nothing before a tap before a hold). `see.lead` (the hand's delay) is played out first, with the
// presses already in flight (`see.pending`) landing in it where they will: its hand is the pipelined one (tools/board-bots.mjs
// playPiped, 2026-12-11) — the eye looks again while a press is on its way, so it lets go and presses an orb at the top of
// the jump it has just made, as a person plays the two presses as one rhythm.
// A mode stretch (御剑 · 踏云 · 游丝) is searched the same way with its own hand (PLANS): the ship and the wave hold or let go —
// the ufo taps. In the ship and the wave it steers for the middle of the next door (aimOf).
import { ROOF, STEP_MS, act, boxOf, doorsOf, isFlying, tick } from '../dash.js';

/* The search, by the mode the runner is in when it looks: the inputs tried in order, the steps a stretch and the stretches
   ahead. The cube's are the ones it always had (7 steps ~117 ms, 7 ahead ~0.8 s). */
const PLANS = {
  cube: { inputs: ['none', 'tap', 'hold'], seg: 7, depth: 7 },
  ship: { inputs: ['none', 'hold'], seg: 6, depth: 9, middle: true },
  ufo: { inputs: ['none', 'tap'], seg: 6, depth: 8 },
  wave: { inputs: ['none', 'hold'], seg: 4, depth: 12, middle: true },
};
/* The ship and the wave steer for the middle of the next door (dash.js doorsOf: the room between what stands and what hangs,
   within LOOK_S ahead; else the corridor's middle) when either way lives: a hand that hugs the floor until the last moment is
   a fifth of a second late for the next door (measured: the ship's hand died at a one-tile column every try; the wave's, kept
   to the corridor's middle, at a two-tile column's top). It turns half a look's travel past the aim (SWING_S of its speed),
   since its next turn lands a look later: the swing is then centred on it. */
const SWING_S = 0.06, LOOK_S = 1.2;
function aimOf(s) {
  const f = s.lay.flights.find((g) => s.x >= g.x0 && s.x < g.x1), v = s.lay.speedAt(s.x);
  const door = f ? doorsOf(s.lay, f).find((d) => d.x1 > s.x && d.x0 < s.x + v * LOOK_S) : null;
  return door ? (door.lo + door.hi) / 2 : ROOF / 2;
}
const inputsOf = (s, plan) => (plan.middle && s.h + boxOf(s.mode, s.mini).h / 2 - aimOf(s) - s.vy * SWING_S < 0 ? [...plan.inputs].reverse() : plan.inputs);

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
function lives(s, depth, plan) {
  if (depth === 0 || s.won) return true;
  for (const input of plan.inputs) {
    const c = copy(s);
    if (run(c, plan.seg, input) && lives(c, depth - 1, plan)) return true;
  }
  return false;
}
/** The first input that lives, now. */
export function choose(s) {
  const plan = PLANS[s.mode] ?? PLANS.cube;
  for (const input of inputsOf(s, plan)) {
    const c = copy(s);
    if (run(c, plan.seg, input) && lives(c, plan.depth - 1, plan)) return input;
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

/* A press lands a fifth of a second on, give or take (tools/board-bots.mjs: ±JITTER, its sd). In a mode that never rests (the
   ship, the wave) a turn decided for the mean landing can come early enough to set up the next miss (measured: the wave's hand
   turned up 70 ms early and met the roof before it could let go again); there the bot takes, in its order, the input that lives
   landing SPREAD ms early AND late, when one does. */
const SPREAD = 80;
function steady(p, s, see, pending) {
  const plan = PLANS[p.mode];
  if (!plan?.middle || !see.lead) return null;
  const ends = [see.lead - SPREAD, see.lead + SPREAD].map((l) => ahead(s, Math.max(0, l), pending));
  if (ends.some((q) => q.phase !== 'play' || q.mode !== p.mode)) return null;
  return inputsOf(p, plan).find((input) => ends.every((q) => { const c = copy(q); return run(c, plan.seg, input) && lives(c, plan.depth - 1, plan); })) ?? null;
}

export function bot(s, see = {}) {
  const pending = see.pending ?? [];
  if (!s.live || s.won) return s.holding && !pending.length ? { release: true } : null;
  if (s.phase === 'ready') return s.first && !pending.length ? { hold: {} } : null;
  if (s.phase === 'dead') return s.holding && !pending.length ? { release: true } : null;
  const p = ahead(s, see.lead ?? 0, pending);
  if (p.phase !== 'play') return null;
  const want = steady(p, s, see, pending) ?? choose(p);
  if (want === 'none') return p.holding ? { release: true } : null;
  // A press is a hold, let go on a later look: held, a press a little early still jumps on landing (the classic's buffer), as a
  // hand that presses early keeps its finger down. Measured (2026-12-11): a 70 ms tap instead doubled the deaths at ss and bb,
  // and on 伏田 (two orbs) died 3.0 a clear to the hold's 1.7 — the pipelined hand lets go in the air in time for the orb.
  if (!p.holding) return { hold: {} };
  // a tap lets go on a later look (the ufo's next hop wants a fresh press, wherever it is)
  return want === 'tap' && (p.grounded || isFlying(p.mode)) ? { release: true } : null;
}
bot.hand = { pipeline: true };
