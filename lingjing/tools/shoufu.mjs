// shoufu.mjs — 收服之试 measured (battle.js § spared; Hanli 2026-12-11 「1. 做」): how often a careful player who TRIES to spare
// a beast gets it, and what trying costs him in wins, at every hand the road meets it.
//
//   node tools/shoufu.mjs [--seeds N] [--json]
//
// Two players over the same fixed deals (tools/story-fights.mjs rateOf's `band|k` seeds):
//   · bare   — the band's player (fightline.js lookahead), who never thinks of sparing; a spared win is a win to him too;
//   · spare  — spareLine below: plays the band's line but never a move that drives the beast off, brings it under its quarter,
//              then holds back (nothing at its lead) and plays for his own board and 气血 — until he is under GIVE_UP of his own,
//              when he finishes it.
// Every pool entry with `spare` (places/*.json), at its first hand, with the road's party and alone.
import { act, cowed, foeTurn, offers, simCopy } from '../scripts/battle.js';
import { lookahead, playOut, plain } from '../scripts/fightline.js';
import { begin } from '../scripts/battle.js';
import { content, FIGHTS, keyOf, setupOf } from './story-fights.mjs';

/* Under this share of his own 气血 a careful player stops holding back and finishes it. */
export const GIVE_UP = 0.3;
const bodyOf = side => side.board.reduce((n, m) => n + m.atk + m.hp * 0.6 + (m.taunt ? 2 : 0), 0);
const tried = (st, o) => { const c = simCopy(st); return act(c, o.action, 'you').ok ? c : null; };

/// The move of a player who wants it 收服. Pure; it never touches the fight it reads.
export function spareLine(st) {
  if (!st.foe.spare) return lookahead(st);
  const moves = offers(st).filter(o => o.ok && o.action.kind !== 'end');
  // Low himself: it is finished the plain way.
  if (st.you.hp < st.you.hpMax * GIVE_UP) return lookahead(st);
  if (cowed(st.foe)) {
    // Holding back: only what sends nothing at its lead, weighed by what it leaves him.
    let best = { kind: 'end' }, top = 0.5;
    for (const o of moves) {
      const c = tried(st, o);
      if (!c || c.foe.struck || c.outcome === 'lost') continue;
      if (c.outcome === 'won') return o.action;
      const v = (c.you.hp - st.you.hp) + (bodyOf(c.you) - bodyOf(st.you)) * 1.2 + (bodyOf(st.foe) - bodyOf(c.foe));
      if (v > top) { top = v; best = o.action; }
    }
    return best;
  }
  // Bringing it down: the band's thinking, but never the move that drives it off.
  let best = { kind: 'end' }, top = -Infinity;
  for (const o of [...moves, { action: { kind: 'end' } }]) {
    const c = simCopy(st);
    if (!act(c, o.action, 'you').ok || c.foe.hp <= 0) continue;
    const v = playOut(c, plain) + (cowed(c.foe) ? 50 : 0);
    if (v > top) { top = v; best = o.action; }
  }
  return best;
}

function playWith(setup, line) {
  const st = begin(setup, Object.fromEntries(content.cards.cards.map(c => [c.id, c])));
  for (let g = 0; g < 300 && st.outcome === 'open'; g += 1) {
    if (st.whose === 'foe') { foeTurn(st); continue; }
    act(st, line(st), 'you');
  }
  return st;
}
/// Over `seeds` fixed deals: won, spared (of all), lost, ran dry.
export function spareRate(f, seeds = 80, line = spareLine, { party = null } = {}) {
  const setup = setupOf(f, { party });
  let won = 0, spared = 0, lost = 0;
  for (let k = 0; k < seeds; k += 1) {
    const end = playWith({ ...setup, seed: `band|${k}` }, line);
    if (end.outcome === 'won') won += 1;
    if (end.log.some(e => e.act === 'spared')) spared += 1;
    if (end.outcome === 'lost') lost += 1;
  }
  return { win: won / seeds, spared: spared / seeds, lost: lost / seeds, withdrew: (seeds - won - lost) / seeds };
}
/// Every pool fight whose entry carries `spare`.
export const spareFights = () => FIGHTS.filter(f => f.pool && Object.values(content.places).map(p => p.pools?.[f.pool]).find(Boolean)?.beasts.find(b => b.creature === f.id)?.spare);

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const seeds = Number(args[args.indexOf('--seeds') + 1]) || 120;
  const pct = x => `${(x * 100).toFixed(1)}%`.padStart(6);
  const rows = [];
  for (const f of spareFights()) {
    for (const [who, party] of [['road', null], ['alone', []]]) {
      const bare = spareRate(f, seeds, lookahead, { party }), spare = spareRate(f, seeds, spareLine, { party });
      rows.push({ key: keyOf(f), at: f.at, who, bare, spare });
    }
  }
  if (args.includes('--json')) console.log(JSON.stringify(rows, null, 1));
  else for (const r of rows) console.log(`${r.key.padEnd(16)} ${r.at} ${r.who.padEnd(5)}  bare: win ${pct(r.bare.win)} (spared ${pct(r.bare.spared)})   trying: win ${pct(r.spare.win)} spared ${pct(r.spare.spared)} lost ${pct(r.spare.lost)}`);
}
