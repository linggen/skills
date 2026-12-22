// tide-fair.js — a night aimed at a win share. A 秘境 守关 room asks its kit's tide maker for a night the first-time
// human wins `fair` of the time (rules/mijing.mjs fairAt decides the share from the 重; worlds/jiuding/mijing.json
// `deals.guan_fair`; Hanli 2026-12-06: 「秘境五重 · 九格崖 · 守关 · 崖沿 有点太简单了」 → 「九重新手赢六成」). Every maker in
// games/tide.js honours `ask.fair` through this one search (tests/tide-fair.test.mjs fails a maker that does not); with
// no `fair` (兽潮's nights) a maker proves its night its own way, as before.
//
// The search turns ONE difficulty knob of a made night (its beasts' hp or count: the kit says which, `at(m)` → the level
// with that knob × m, m > 1 harder) to the hardest step at which the kit's human-like hand still wins `fair` of a fixed
// panel of plays — eased while it wins less, turned up while it wins more. A play won at m is taken as won at any
// easier m, a play lost as lost at any harder one, so each probe plays only the panel's undecided hands. A player who
// never moves must still lose (`idle`): where he would win, the night is taken a step harder.
//
// Pure: no fs, no DOM.

export const PLAYS = 20; // the panel: twenty first-timers, the same twenty at every step (their seeds `i`)
const CLOSE = 1.04; // stop when the hardest step that holds and the easiest that fails are this close
const STRIDE = 1.3; // the step out from the first guess while the bounds are not yet found

/** The wins of `plays` the panel must reach at `fair`: the share of the panel and one fresh first-timer, so that the
    hardest step that holds sits at `fair` for a hand outside the panel (not above it). */
export const needOf = (fair, plays = PLAYS) => Math.min(plays, Math.max(1, Math.round(fair * (plays + 1))));

/** The share of plays a made night may be won, asked `fair` — what a stored level is kept by (tools/tide-levels.mjs) and the tests
    hold: 6–9 in 10 (never a sure thing), and on a rung asked under that (撒豆冲关 from 筑基) `fair` ± `by`. → [least, most] */
export const LOW = 0.65; // a share asked under this is held to itself, not to the 6–9 in 10
export const shareBand = (fair, by = 0.06) => (fair >= LOW ? [0.6, 0.9] : [fair - by, fair + by]);

/** `fair` (0…1); `at(m)` → the level with the kit's knob × m; `wins(level, i)` → play `i` of the panel won it;
    `idle(level)` → a player who never moves won it; `lo` · `hi` the knob's bounds (× of the night as made); `from` the
    kit's first guess (a guess near the answer spends fewer plays: the wins found there hold for every easier step).
    → { m, level, held: some step held (false: even the easiest, `lo`, fell short), plays: the headless plays spent } */
export function aimAt(fair, { at, wins, idle = () => false, plays = PLAYS, lo = 0.4, hi = 4, from = 1 }) {
  const need = needOf(fair, plays);
  const wonTo = Array(plays).fill(-Infinity), lostFrom = Array(plays).fill(Infinity);
  let spent = 0;
  const holds = (m) => {
    const level = at(m);
    let w = 0, l = 0;
    const open = [];
    for (let i = 0; i < plays; i += 1) {
      if (m <= wonTo[i]) w += 1;
      else if (m >= lostFrom[i]) l += 1;
      else open.push(i);
    }
    for (const i of open) {
      if (w >= need || l > plays - need) break;
      spent += 1;
      if (wins(level, i)) { w += 1; wonTo[i] = Math.max(wonTo[i], m); } else { l += 1; lostFrom[i] = Math.min(lostFrom[i], m); }
    }
    return w >= need;
  };
  let good = null, bad = null, m = Math.min(hi, Math.max(lo, from));
  for (let step = 0; step < 16; step += 1) {
    if (holds(m)) good = m; else bad = m;
    if (good != null && bad != null && bad / good <= CLOSE) break;
    if (bad == null) { if (good >= hi) break; m = Math.min(hi, m * STRIDE); continue; }
    if (good == null) { if (bad <= lo) break; m = Math.max(lo, m / STRIDE); continue; }
    m = Math.sqrt(good * bad);
  }
  // the panel's edge lies between the last step that held and the first that failed: the night is laid midway
  let pick = good != null && bad != null ? Math.sqrt(good * bad) : good ?? lo;
  // standing still must lose, at whatever share that leaves
  for (let k = 0; k < 16 && pick < hi && idle(at(pick)); k += 1) pick = Math.min(hi, bad != null && bad > pick ? bad : pick * STRIDE);
  return { m: pick, level: at(pick), held: good != null, plays: spent };
}
