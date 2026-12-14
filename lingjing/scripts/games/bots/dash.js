// 夺路's bots (tools/board-bots.mjs shape: `bot(state, see)` → { hold } | { release } | { g: 'slide' } | null). Three hands:
//   bot        the clean hand: a short forward search in the pure model — the runner carried on by the rules themselves, the
//              press it would make tried in turn: nothing, a tap, a hold (and on a chase level a slide) — each for a short
//              stretch, then the same again, to a little under a second ahead; the first way that lives is taken (nothing
//              before a tap before a hold before a slide). On the chase a stumble is no way that lives.
//   badgeBot   the badge-only hand (the prototype's `autoplay=obey`): it plays the still things by sight, as `bot` does, but sees
//              no mover — it dodges each only as the 「!」 says (dash.js hintOf), BADGE_LAG after the 「!」 shows: a slide at
//              once, a jump (or two) when the ring closes. It proves the 「!」 alone is enough.
//   caughtBot  the clean hand until a third of the way, then nothing at all: it stumbles, is caught, and starts over.
// `see.lead` (the hand's delay) is played out first, with the presses already in flight (`see.pending`) landing in it where
// they will: the hand is the pipelined one (tools/board-bots.mjs playPiped, 2026-12-11) — the eye looks again while a press is
// on its way, so it lets go and presses an orb (or the double jump) at the top of the jump it has just made.
import { STEP_MS, WARN_MS, act, tick, isChase, hintOf, tauOf } from '../dash.js';

const SEG = 7; //    steps a stretch (~117 ms)
const DEPTH = 7; //  stretches ahead (~0.8 s)
export const BADGE_LAG = 300; // ms: the badge-only hand acts this long after the 「!」 shows (the prototype's obeyBadge)

const copy = (s) => ({ ...s });
const inputsOf = (s) => (isChase(s.level) ? ['none', 'tap', 'hold', 'slide'] : ['none', 'tap', 'hold']);
function run(s, steps, input) {
  const hurt = s.stumbles;
  for (let i = 0; i < steps; i++) {
    if (i === 0 && input === 'slide') act(s, { g: 'slide' });
    else if (i === 0 && input !== 'none') { if (!s.holding) s.pressed = true; s.holding = true; }
    if (input === 'tap' && i === 1) s.holding = false;
    if (input === 'none' || input === 'slide') s.holding = false;
    tick(s, STEP_MS);
    if (s.phase === 'dead' || s.stumbles > hurt) return false;
    if (s.won) return true;
  }
  return true;
}
/** Does some way of pressing live from `s` for `depth` stretches more? */
function lives(s, depth) {
  if (depth === 0 || s.won) return true;
  for (const input of inputsOf(s)) {
    const c = copy(s);
    if (run(c, SEG, input) && lives(c, depth - 1)) return true;
  }
  return false;
}
/* The music (the chase): a thing a jump clears is laid so its press falls on its beat; within ON_BEAT of that beat the hand
   presses if pressing lives, as a person plays to the beat — not at the last moment the model allows (the search alone waits
   for that, and the hand's jitter then misses the 院墙's second press: measured 2026-12-14). */
const ON_BEAT = 0.05; // s
const JUMPED = new Set(['s', 'ss', 'sss', 'b', 'bb', 'pit', 'wall', 'gorge']);
function onBeat(s) {
  if (!isChase(s.level) || !s.grounded) return false;
  const u = s.lay.beatAt(s.x), k = (ON_BEAT * (s.level.bpm ?? 120)) / 60;
  const near = (b) => Math.abs(u - b) <= k;
  return s.level.things.some(([b, kind]) => JUMPED.has(kind) && near(b)) || s.lay.movers.some((o) => o.how !== 'slide' && near(o.b)); // the movers it sees
}
/** The first input that lives, now. */
export function choose(s) {
  for (const input of onBeat(s) ? ['tap', ...inputsOf(s).filter((x) => x !== 'tap')] : inputsOf(s)) {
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

/* What the hand does about the input it wants, the run as it will be when the hand lands (`p`). */
function handFor(p, want) {
  if (want === 'slide') return p.slideT > 0 || p.slideBuf ? null : { g: 'slide' };
  if (want === 'none') return p.holding ? { release: true } : null;
  // A press is a hold, let go on a later look: held, a press a little early still jumps on landing (the classic's buffer), as a
  // hand that presses early keeps its finger down. Measured (2026-12-11): a 70 ms tap instead doubled the deaths at ss and bb,
  // and on 伏田 (two orbs) died 3.0 a clear to the hold's 1.7 — the pipelined hand lets go in the air in time for the orb.
  if (!p.holding) return { hold: {} };
  // on the chase the finger comes up in the air unless the search holds on: a double jump is a second touch, and a hand
  // that waits to let go until it wants the second press is too late for the 院墙 (measured 2026-12-14)
  if (want === 'tap' && !p.grounded && isChase(p.level)) return { release: true };
  return want === 'tap' && p.grounded ? { release: true } : null;
}
/* The run's own beginnings and ends (a press to start, a release when done); undefined while it plays. */
function framing(s, pending) {
  if (!s.live || s.won) return s.holding && !pending.length ? { release: true } : null;
  if (s.phase === 'ready') return s.first && !pending.length ? { hold: {} } : null;
  if (s.phase === 'dead') return s.holding && !pending.length ? { release: true } : null;
  return undefined;
}

export function bot(s, see = {}) {
  const pending = see.pending ?? [];
  const f = framing(s, pending);
  if (f !== undefined) return f;
  const p = ahead(s, see.lead ?? 0, pending);
  if (p.phase !== 'play') return null;
  return handFor(p, choose(p));
}
bot.hand = { pipeline: true };

/* ── The badge-only hand ── */
const calm = new WeakMap(); // a layout with no movers: what the eye sees when it reads only the 「!」 for them
const blind = (s) => { if (!calm.has(s.lay)) calm.set(s.lay, { ...s.lay, movers: [] }); return { ...s, lay: calm.get(s.lay) }; };
export function badgeBot(s, see = {}) {
  const pending = see.pending ?? [];
  const f = framing(s, pending);
  if (f !== undefined) return f;
  const p = ahead(s, see.lead ?? 0, pending);
  if (p.phase !== 'play') return null;
  // the 「!」 the eye reads now, once it has shown BADGE_LAG; the run as it will be when the hand lands decides the moment
  const h = hintOf(s);
  if (h && WARN_MS / 1000 - h.tau >= BADGE_LAG / 1000) {
    const tau = tauOf(p, p.lay.movers[h.i]);
    if (h.how === 'slide') return p.slideT > 0 || p.slideBuf ? null : { g: 'slide' };
    // the second press near the jump's top (let go first: a press is a new touch)
    if (h.how === 'double' && !p.grounded && !p.dj) return p.holding ? { release: true } : p.vy <= 120 ? { hold: {} } : null;
    if (p.grounded && tau <= h.at + 0.01) return p.holding ? null : { hold: {} }; // the ring has closed: jump
  }
  // the still things by sight, the movers unseen
  return handFor(p, choose(blind(p)));
}
badgeBot.hand = { pipeline: true };

/* ── The hand that gives up: clean to a third of the way, then nothing ── */
export const GIVE_UP = 0.34;
export function caughtBot(s, see = {}) {
  if (s.phase === 'play' && s.x / s.lay.end > GIVE_UP) return s.holding && !(see.pending ?? []).length ? { release: true } : null;
  return bot(s, see);
}
caughtBot.hand = { pipeline: true };

/** The three hands, by name (tests and the table tools). */
export const HANDS = { clean: bot, badge: badgeBot, caught: caughtBot };
