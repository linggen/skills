// remeet.mjs — how a roaming beast stands when it is met again (Hanli 2026-12-10: 「重逢的妖要变强」 · 「越往后, 花样越多,
// 难度越高」): balance.json `remeet.grow`, { beast: { his level: { party: × } } }, SOLVED here — never written by hand.
//
//   node tools/remeet.mjs                       solve and print (nothing written)
//   node tools/remeet.mjs --apply               solve and write balance.json remeet.grow
//   … --only id,id                              solve these beasts again, keep the rest
//   … --part FILE                               write this run's factors to FILE (for runs side by side), not balance.json
//   node tools/remeet.mjs --merge FILE;FILE     write the parts into balance.json remeet.grow (the rest kept)
//
// The road has four hands after 气·小 (tools/story-fights.mjs, REMEET.hands, in level order): h08 练气四层 alone, h11 五层 with
// 火柴 and 阿禾 · 孙二狗, h09 七层 with 阿禾, h10 筑基一层 with 阿禾. Every pool beast of 卷一 (FIGHTS with a `pool`) is set at
// each of them from its first meeting on, one row a hand, and in a row one cell for the road's party there and one for him alone
// (rules/cards.mjs remeetFactor reads them; partyKey names a party). Stage two, 2026-12-11: a companion's worth hangs on the
// beast — on one factor solved with the party, 熊 at 五层 was won 10% alone and 30% with 阿禾 · 孙二狗, 猕猴 at 筑基 88% alone and
// 35% with 阿禾 — so a cell is solved for the party in it, never derived from party.json `roaming`'s flat share;
// that share stays what first meetings are weighed with. At its first meeting the road's party is pinned at 1 (no first meeting moves); alone there is solved too.
//
// A cell (solveSeries): it starts at the same key's factor a hand before carried to this level (the beast stands at his level,
// rules/cards.mjs foeLevel: g × P(L) is what it is worth), never under 1. Won by the bot (fightline.js lookahead, no pills) above
// REMEET.grow_over there, it grows until it is won about REMEET.target, never over REMEET.cap (reported, not forced); won under
// REMEET.floor, it gives way to about the target, never so far that it is worth less than at its first meeting (minOf). Past
// 筑基一层 the line is drawn on (remeetFactor). tests/remeet.test.mjs locks the band at every cell; tools/mijing-fights.mjs solves
// the 秘境 rooms' own rows with the same series.
import fs from 'node:fs';
import { BALANCE_FILE, balanceText } from './balance.mjs';
import { content, FIGHTS, keyOf, rateOf, stateAt } from './story-fights.mjs';
import { fightLevel, partyFor, partyKey } from '../scripts/rules/cards.mjs';
import { overFloor } from '../scripts/rules/world.mjs';
import { powerKnobs, powerOf } from '../scripts/rules/power.mjs';

/* How far over its target a 秘境 room may be won met again before it is a walkover (tests/mijing-fights.test.mjs). */
export const BAND_OVER = 0.2;
export const REMEET = { hands: ['h08', 'h11', 'h09', 'h10'], seeds: 80, floor: 0.3, grow_over: 0.58, top: 0.68, target: 0.45, cap: 3, tol: 0.02 };
/* The road's stops in order (tools/story-fights.mjs STOPS). */
export const ROAD = ['h01', 'h04r', 'h04', 'h05g', 'h05', 'h07', 'h07z', 'h08', 'h08b', 'h08c', 'h11', 'h11b', 'h09', 'h09b', 'h10', 'h10b'];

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
/* What a beast at his level is worth at a hand (P of his level). */
export const powerAt = hand => powerOf(powerKnobs(content), levelAt(hand));
/* Who the road has stand with him at a hand (party.json by_hui): their ids. */
export const roadParty = hand => partyFor(content, stateAt(hand), {}).map(m => m.id);
/* Where the road first meets a beast: the earliest of its pool rows. */
export const firstHand = id => remeetRows().filter(f => f.id === id).map(f => f.at).sort((a, b) => ROAD.indexOf(a) - ROAD.indexOf(b))[0];

/* The cells a beast (or a room, first met at `first`) is set at: each hand of REMEET.hands from its first meeting on — the road's
   party there and him alone (one cell where the road has him alone); the road's party at the first meeting pinned. A pool beast
   (`id`) only at the hands its pools still deal it: the realm floor (rules/world.mjs overFloor, the one place) — 古四's beasts
   are not met again at 练气大成, so they hold no cell there. */
export function cellsOf(first, id = null) {
  return REMEET.hands.filter(h => ROAD.indexOf(h) >= ROAD.indexOf(first) && (!id || overFloor(content, stateAt(h), id))).flatMap(hand => {
    const party = roadParty(hand), L = levelAt(hand), pinned = hand === first;
    const road = { hand, L, party, key: partyKey(party), pinned };
    return party.length ? [road, { hand, L, party: [], key: 'alone', pinned: false }] : [road];
  });
}
/* The least factor at a hand: worth no less than at its first meeting (P of that level). */
export const minOf = (first, hand) => Math.min(1, Math.round((powerAt(first) / powerAt(hand)) * 100) / 100);
/* Where a cell starts: the same key's factor a hand before, carried to this level — the same beast, never a weaker one — never
   under 1 (it stands at his level). */
export const floorOf = (prev, prevHand, hand) => Math.max(1, Math.round(((prev * powerAt(prevHand)) / powerAt(hand)) * 100) / 100);

/* One beast's (or room's) rows, cell by cell in road order. `rate(cell, table)` is its won share with `table` as its growth;
   `aim`: the share it is solved to and the band it is left alone in (a pool beast's REMEET.target · floor · grow_over; a 秘境
   room its kind's, on the gentler side of a cliff — tools/mijing-fights.mjs). Returns { table: { L: { key: g } }, report }. */
export const AIM = { target: REMEET.target, under: REMEET.floor, over: REMEET.grow_over };
export function solveSeries(cells, first, rate, log = () => {}, aim = AIM) {
  const table = {}, report = [], last = {};
  const put = (c, g) => ({ ...table, [c.L]: { ...table[c.L], [c.key]: g } });
  // A cliff (a factor that lets it live one blow more) can sit between the last two: the side nearer the target.
  const bisect = (at, lo, hi) => {
    while (hi - lo > REMEET.tol) { const mid = (lo + hi) / 2; if (at(mid) > aim.target) lo = mid; else hi = mid; }
    const [a, b] = [lo, hi].map(g => Math.round(g * 100) / 100), off = g => Math.abs(at(g) - aim.target);
    // `gentler`: the side won at least the target (a 秘境 room, fought on a run's wounds) — unless a cliff leaves that side a
    // walkover past the band tests/mijing-fights.test.mjs holds (target + BAND_OVER), then the side under it.
    if (aim.gentler) { const g = Math.floor(lo * 100) / 100; return at(g) <= aim.target + BAND_OVER ? g : Math.ceil(hi * 100) / 100; }
    return off(b) <= off(a) ? b : a;
  };
  for (const c of cells) {
    const at = g => rate(c, put(c, g));
    const start = last[c.key] ? floorOf(last[c.key].g, last[c.key].hand, c.hand) : 1;
    const r = { ...c, before: null, g: c.pinned ? 1 : start, after: null };
    if (!c.pinned) {
      r.before = at(start);
      r.after = r.before;
      if (r.before > aim.over) {
        const w = at(REMEET.cap);
        if (w > aim.target) Object.assign(r, { capped: true, g: REMEET.cap, after: w });
        else { r.g = bisect(at, start, REMEET.cap); r.after = at(r.g); }
      } else if (r.before < aim.under) {
        const lo = minOf(first, c.hand), w = at(lo);
        r.gaveWay = start;
        if (w < aim.target) Object.assign(r, { walled: true, g: lo, after: w });
        else { r.g = bisect(at, lo, start); r.after = at(r.g); }
      }
    }
    table[c.L] = { ...table[c.L], [c.key]: r.g };
    last[c.key] = { g: r.g, hand: c.hand };
    report.push(r);
    log(r);
  }
  return { table, report };
}

/* Won share of a beast's rows at a cell (the mean over its rows), with `party` standing beside him. */
export const winAt = (rows, cell, seeds) => rows.reduce((t, f) => t + rateOf({ ...f, at: cell.hand }, seeds, 0, 'lookahead', { party: cell.party }).win, 0) / rows.length;

export function solve({ seeds = REMEET.seeds, only = null, log = () => {} } = {}) {
  const k = content.balance.remeet;
  const saved = k.grow;
  const out = only ? Object.fromEntries(Object.entries(saved ?? {}).filter(([id]) => !only.includes(id))) : {};
  const byBeast = Object.groupBy(remeetRows().filter(f => !only || only.includes(f.id)), f => f.id), report = [];
  for (const [id, rows] of Object.entries(byBeast)) {
    const first = firstHand(id);
    const rate = (cell, table) => { k.grow = { [id]: table }; return winAt(rows, cell, seeds); };
    const { table, report: r } = solveSeries(cellsOf(first, id), first, rate, x => log({ id, ...x }));
    report.push(...r.map(x => ({ id, ...x })));
    if (Object.values(table).some(row => Object.values(row).some(g => g !== 1))) out[id] = table;
  }
  k.grow = saved;
  return { grow: Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1))), report };
}

const writeGrow = grow => {
  const raw = JSON.parse(fs.readFileSync(BALANCE_FILE, 'utf8'));
  raw.remeet = { ...raw.remeet, grow };
  fs.writeFileSync(BALANCE_FILE, balanceText(raw));
  console.log(`wrote balance.json remeet.grow (${Object.keys(grow).length} beasts)`);
};

const pct = x => (x == null ? '  - ' : `${(x * 100).toFixed(0)}%`.padStart(4));
/* One cell's line for the report (tools/mijing-fights.mjs prints its rooms' with it too). */
export const cellLine = r => `${r.hand.padEnd(4)} L${String(r.L).padEnd(3)} ${r.key.padEnd(8)} ${r.pinned ? 'first meeting, pinned ×1' : `${pct(r.before)} → ${pct(r.after)}  ×${r.g}`}${r.capped ? `  (capped: needs more than ×${REMEET.cap})` : ''}${r.walled ? '  (a wall even at its first meeting\'s worth)' : r.gaveWay ? `  (×${r.gaveWay} walled: gave way)` : ''}`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = f => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);
  if (arg('--merge')) {
    const grow = { ...(content.balance.remeet.grow ?? {}) };
    for (const f of arg('--merge').split(';')) Object.assign(grow, JSON.parse(fs.readFileSync(f, 'utf8')));
    writeGrow(Object.fromEntries(Object.entries(grow).sort(([a], [b]) => (a < b ? -1 : 1))));
    process.exit(0);
  }
  const only = arg('--only')?.split(',') ?? null;
  const seeds = Number(arg('--seeds')) || REMEET.seeds;
  const { grow } = solve({ seeds, only, log: r => console.log(`${r.id.padEnd(10)} ${cellLine(r)}`) });
  if (arg('--part')) {
    const mine = only ? Object.fromEntries(Object.entries(grow).filter(([id]) => only.includes(id))) : grow;
    fs.writeFileSync(arg('--part'), JSON.stringify(mine, null, 1));
  } else if (process.argv.includes('--apply')) writeGrow(grow);
}
