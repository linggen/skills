// remeet.mjs — how much stronger a beast stands when it is met again past its own realm (Hanli 2026-12-10: 「重逢的妖要变强」 ·
// 「越往后, 花样越多, 难度越高」): balance.json `remeet.grow`, one number a beast, SOLVED here — never written by hand.
//
//   node tools/remeet.mjs            solve and print (nothing written)
//   node tools/remeet.mjs --apply    solve and write balance.json remeet.grow
//   … --only id,id                  solve these beasts again, keep the rest
//
// Its own realm: rules/cards.mjs ownRealm (the 图谱 realm, or where its door's band begins). The one later-realm hand the road
// has is h10 (基·小, tools/story-fights.mjs): every pool beast of 卷一 (FIGHTS with a `pool`) is set there, as tests/remeet.test.mjs sets it. A beast the bot (fightline.js lookahead, no pills) wins more often than the
// pools' band top (REMEET.top) there is grown until it is won about REMEET.target — its 气血 and its blows × g (rules/cards.mjs
// remeetFactor) — and its `grow` is g's rise per phase past its own realm and `after` (g = 1 + grow × phases). A beast inside or
// under the band (REMEET.floor) is left as it is — growth only adds; one under it is reported. g is held under REMEET.cap: one
// that needs more is reported, not forced. Past 基·小 the factor is the same line drawn on (no road's hand there to solve on).
import fs from 'node:fs';
import { BALANCE_FILE, balanceText } from './balance.mjs';
import { content, FIGHTS, foeOf, keyOf, rateOf, roadState } from './story-fights.mjs';
import { fightRealm, ownRealm } from '../scripts/rules/cards.mjs';

export const REMEET = { at: 'h10', seeds: 120, floor: 0.25, top: 0.68, target: 0.45, cap: 3, tol: 0.02 };

/* Every pool beast's rows, met again at h10 (one per pool it is dealt in). */
export function remeetRows() {
  const seen = new Set(), rows = [];
  for (const f of FIGHTS.filter(x => x.pool)) {
    if (seen.has(keyOf(f))) continue;
    seen.add(keyOf(f));
    rows.push({ ...f, at: REMEET.at });
  }
  return rows;
}
/* Phases past its own realm and `after`, at h10. */
export const phasesAt = (id, rows) => {
  const own = ownRealm(content, foeOf(rows[0]));
  return own < 0 ? null : fightRealm(content, roadState(rows[0])) - own - (content.balance.remeet?.after ?? 0);
};

const winOf = (rows, seeds) => rows.reduce((t, f) => t + rateOf(f, seeds, 0, 'lookahead').win, 0) / rows.length;

export function solve({ seeds = REMEET.seeds, only = null, log = () => {} } = {}) {
  const k = content.balance.remeet;
  const saved = k.grow;
  k.grow = {};
  // `only`: these beasts solved again, the rest kept as they stand.
  const byBeast = Object.groupBy(remeetRows().filter(f => !only || only.includes(f.id)), f => f.id), report = [];
  const out = only ? Object.fromEntries(Object.entries(saved ?? {}).filter(([id]) => !only.includes(id))) : {};
  for (const [id, rows] of Object.entries(byBeast)) {
    const before = winOf(rows, seeds), phases = phasesAt(id, rows);
    const r = { id, phases, before, grow: 0, after: before };
    if (before <= REMEET.top || !(phases > 0)) { report.push(r); log(r); continue; }
    const at = g => { k.grow = { [id]: (g - 1) / phases }; return winOf(rows, seeds); };
    let lo = 1, hi = REMEET.cap, w = at(hi);
    if (w > REMEET.target) { r.capped = true; r.grow = Math.round(((hi - 1) / phases) * 100) / 100; r.after = w; }
    else {
      while (hi - lo > REMEET.tol) { const mid = (lo + hi) / 2; if (at(mid) > REMEET.target) lo = mid; else hi = mid; }
      r.grow = Math.round(((hi - 1) / phases) * 100) / 100;
      k.grow = { [id]: r.grow };
      r.after = winOf(rows, seeds);
    }
    out[id] = r.grow;
    report.push(r);
    log(r);
    k.grow = {};
  }
  k.grow = saved;
  return { grow: Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1))), report };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pct = x => `${(x * 100).toFixed(0)}%`;
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
  const { grow } = solve({ only, log: r => console.log(`${r.id.padEnd(10)} phases ${String(r.phases).padEnd(4)} ${pct(r.before).padStart(4)} → ${pct(r.after).padStart(4)}  grow ${r.grow}${r.capped ? '  (capped: needs more than ×' + REMEET.cap + ')' : ''}${r.before < REMEET.floor ? '  (under the band already: growth only adds)' : ''}`) });
  if (process.argv.includes('--apply')) {
    const raw = JSON.parse(fs.readFileSync(BALANCE_FILE, 'utf8'));
    raw.remeet = { ...raw.remeet, grow };
    fs.writeFileSync(BALANCE_FILE, balanceText(raw));
    console.log(`wrote balance.json remeet.grow (${Object.keys(grow).length} beasts)`);
  }
}
