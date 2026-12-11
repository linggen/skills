// remeet.mjs — how much stronger a beast stands when it is met again past its own realm (Hanli 2026-12-10: 「重逢的妖要变强」 ·
// 「越往后, 花样越多, 难度越高」): balance.json `remeet.grow`, { beast: { his level: × } }, SOLVED here — never written by hand.
//
//   node tools/remeet.mjs                       solve and print (nothing written)
//   node tools/remeet.mjs --apply               solve and write balance.json remeet.grow
//   … --only id,id                              solve these beasts again, keep the rest
//   … --part FILE                               write this run's factors to FILE (for runs side by side), not balance.json
//   node tools/remeet.mjs --merge FILE;FILE     write the parts into balance.json remeet.grow (the rest kept)
//
// Its own realm: rules/cards.mjs ownRealm (the 图谱 realm, or where its door's band begins) — whether it grows. His level —
// how much. The road has four hands past 气·小 (tools/story-fights.mjs, REMEET.hands, in level order): h08 练气四层 alone,
// h11 五层 with 火柴 and 阿禾 · 孙二狗, h09 七层 with 阿禾, h10 筑基一层 with 阿禾. Every pool beast of 卷一 (FIGHTS with a
// `pool`) is set at each hand whose realm is past its own, in order, one hand a row (stage two, 2026-12-11: one factor for
// 气·中's two hands, solved on their mean, left 四层 a wall and 五层 a walkover; before that one slope solved at 基·小 and
// drawn back left 气·中 · 气·大 won 65–100%). Its floor (floorOf) is the hand before's factor carried to this level — it
// stands at his level (rules/cards.mjs foeLevel), so that is the same beast, never a weaker one. A beast the bot
// (fightline.js lookahead, no pills) wins more than REMEET.grow_over there at its floor is grown until it is won about
// REMEET.target — its 气血 and its blows × g (rules/cards.mjs remeetFactor) — never over REMEET.cap (reported, not forced).
// A floor that makes a wall (won under REMEET.floor) gives way: the band wins, and the row says so. Past 筑基一层 the line is
// drawn on (remeetFactor). tests/remeet.test.mjs locks the band at every hand.
import fs from 'node:fs';
import { BALANCE_FILE, balanceText } from './balance.mjs';
import { content, FIGHTS, keyOf, rateOf, stateAt } from './story-fights.mjs';
import { fightLevel, fightRealm, ownRealm } from '../scripts/rules/cards.mjs';
import { powerKnobs, powerOf } from '../scripts/rules/power.mjs';

export const REMEET = { hands: ['h08', 'h11', 'h09', 'h10'], seeds: 80, floor: 0.25, grow_over: 0.62, top: 0.68, target: 0.45, cap: 3, tol: 0.02 };

/* Every pool beast's rows (one per pool it is dealt in), each as first met. */
export function remeetRows() {
  const seen = new Set(), rows = [];
  for (const f of FIGHTS.filter(x => x.pool)) {
    if (seen.has(keyOf(f))) continue;
    seen.add(keyOf(f));
    rows.push(f);
  }
  return rows;
}
/* His level at a hand. */
export const levelAt = hand => fightLevel(content, stateAt(hand));
/* The hands a beast is met again at, past its own realm. */
export function handsOf(id) {
  const own = ownRealm(content, content.creatures.creatures.find(c => c.id === id));
  return own < 0 ? [] : REMEET.hands.filter(h => fightRealm(content, stateAt(h)) > own);
}

/* What a beast at his level is worth at a hand (P of his level). */
export const powerAt = hand => powerOf(powerKnobs(content), levelAt(hand));
/* The least factor at a hand: the one before, carried to this level — the same beast, never a weaker one. */
export const floorOf = (prev, prevHand, hand) => Math.max(1, Math.round(((prev * powerAt(prevHand)) / powerAt(hand)) * 100) / 100);

/* Won share of a beast's rows at a hand (the mean over its rows). */
export const winAt = (rows, hand, seeds) => rows.reduce((t, f) => t + rateOf({ ...f, at: hand }, seeds, 0, 'lookahead').win, 0) / rows.length;

export function solve({ seeds = REMEET.seeds, only = null, log = () => {} } = {}) {
  const k = content.balance.remeet;
  const saved = k.grow;
  const out = only ? Object.fromEntries(Object.entries(saved ?? {}).filter(([id]) => !only.includes(id))) : {};
  const byBeast = Object.groupBy(remeetRows().filter(f => !only || only.includes(f.id)), f => f.id), report = [];
  const bisect = (at, lo, hi) => { while (hi - lo > REMEET.tol) { const mid = (lo + hi) / 2; if (at(mid) > REMEET.target) lo = mid; else hi = mid; } return Math.round(hi * 100) / 100; };
  for (const [id, rows] of Object.entries(byBeast)) {
    const mine = {};
    let prev = null;
    for (const hand of handsOf(id)) {
      const L = levelAt(hand), floor = prev ? floorOf(prev.g, prev.hand, hand) : 1;
      const at = g => { k.grow = { [id]: { ...mine, [L]: g } }; return winAt(rows, hand, seeds); };
      const before = at(floor), r = { id, hand, L, before, g: floor, after: before };
      if (before > REMEET.grow_over) {
        const w = at(REMEET.cap);
        if (w > REMEET.target) Object.assign(r, { capped: true, g: REMEET.cap, after: w });
        else { r.g = bisect(at, floor, REMEET.cap); r.after = at(r.g); }
      } else if (before < REMEET.floor && floor > 1) {
        r.gaveWay = floor;
        r.g = at(1) > REMEET.target ? bisect(at, 1, floor) : 1;
        r.after = at(r.g);
      }
      mine[L] = r.g; // 1 too: a level it does not grow at is said, so a later one is not read for it
      prev = { g: r.g, hand };
      report.push(r);
      log(r);
    }
    if (Object.values(mine).some(g => g > 1)) out[id] = mine;
  }
  k.grow = saved;
  return { grow: Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1))), report };
}

const writeGrow = grow => {
  const raw = JSON.parse(fs.readFileSync(BALANCE_FILE, 'utf8'));
  raw.remeet = { ...raw.remeet, grow };
  delete raw.remeet.after;
  fs.writeFileSync(BALANCE_FILE, balanceText(raw));
  console.log(`wrote balance.json remeet.grow (${Object.keys(grow).length} beasts)`);
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = f => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);
  if (arg('--merge')) {
    const grow = { ...(content.balance.remeet.grow ?? {}) };
    for (const f of arg('--merge').split(';')) Object.assign(grow, JSON.parse(fs.readFileSync(f, 'utf8')));
    writeGrow(Object.fromEntries(Object.entries(grow).sort(([a], [b]) => (a < b ? -1 : 1))));
    process.exit(0);
  }
  const pct = x => `${(x * 100).toFixed(0)}%`;
  const only = arg('--only')?.split(',') ?? null;
  const seeds = Number(arg('--seeds')) || REMEET.seeds;
  const { grow } = solve({ seeds, only, log: r => console.log(`${r.id.padEnd(10)} ${r.hand.padEnd(4)} L${String(r.L).padEnd(3)} ${pct(r.before).padStart(4)} → ${pct(r.after).padStart(4)}  ×${r.g}${r.capped ? '  (capped: needs more than ×' + REMEET.cap + ')' : ''}${r.gaveWay ? `  (its floor ×${r.gaveWay} made a wall: the band wins)` : ''}${!r.gaveWay && r.after < REMEET.floor ? '  (under the band already: growth only adds)' : ''}`) });
  if (arg('--part')) {
    const mine = only ? Object.fromEntries(Object.entries(grow).filter(([id]) => only.includes(id))) : grow;
    fs.writeFileSync(arg('--part'), JSON.stringify(mine, null, 1));
  } else if (process.argv.includes('--apply')) writeGrow(grow);
}
