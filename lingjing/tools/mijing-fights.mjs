// mijing-fights.mjs — the 秘境's card fights, each 重's rooms weighed at the hand the road has when that 重 opens (the realm
// pass, stage two, 2026-12-11 — Hanli 2026-12-10: 「按照境界, 妖, 和技能等都对上」; stage one found 灵草谷 … 漳渊 80–100%
// walkovers and some rooms walls). A room's beast is weighed by its `hp` in mijing.json (× the 重's depth, balance.json
// mijing.foe_step, rules/mijing.mjs foeFor); that `hp` is SOLVED here, never written by hand, so each kind of room is won
// about its TARGET share by the band's player (fightline.js lookahead, no pills, full 气血, no boons — a run's boons and its
// wounds sit on top) at the 重's opening hand. A 重 opening on the same hand as the one before it is one notch harder
// (NOTCH), so 二重 → 三重 and 四重 → 五重 still step. A 试 (冰夷双龙) is outlasted, never weighed. Met again at a later hand
// a room stands by its own growth (mijing.json `grow`, { his level: { party: × } }, rules/cards.mjs remeetFactor), solved here
// cell by cell as tools/remeet.mjs solves a pool beast's (solveSeries): each hand of the road after the 重 opens, with the road's
// party there and alone, to its kind's share (aimOf). Stage two, 2026-12-11: 四 · 五重 are weighed at 五层 with 阿禾 and 孙二狗; re-entered at 筑基 with 阿禾
// alone they were walls (苍鹰 3%, 蠪侄 12%) — a share of the pool beast's growth (`regrow`, until then) could not reach under 1.
//
//   node tools/mijing-fights.mjs [--seeds N]          the table, nothing written
//   node tools/mijing-fights.mjs --apply [--only 4,5]  solve the rooms' hp (and `grow`) and write mijing.json
//   node tools/mijing-fights.mjs --grow [--only 4,5]   solve only `grow`, the hp kept
//
// tests/mijing-fights.test.mjs holds the table.
import fs from 'node:fs';
import { content, NOW, stateAt, TWO_PILLS } from './story-fights.mjs';
import { fightSetup } from '../scripts/rules.mjs';
import { creatureOf, foeOf } from '../scripts/rules/world.mjs';
import { act, begin, foeTurn } from '../scripts/battle.js';
import { lookahead } from './trial-sim.mjs';
import { cellLine, cellsOf, solveSeries } from './remeet.mjs';

const FILE = new URL('../worlds/jiuding/mijing.json', import.meta.url);
/* The road's hand when each 重 opens (tools/story-fights.mjs stops): 一–三重 after wm-hetan (古五: 一重 at 练气二层, the
   next two after it is cleared, 练气三层), 四 · 五重 after 灵草谷 and 九格崖 (古七), 六重 after 孤崖 (筑基, 古八's end),
   七重 after 漳水 (古九). 八 · 九重 (卷二 on) have no hand yet. */
export const OPEN = { 1: 'h07', 2: 'h07z', 3: 'h07z', 4: 'h11', 5: 'h11', 6: 'h10', 7: 'h10b' };
export const TARGET = { yao: 0.65, xiong: 0.5, boss: 0.4 };
export const NOTCH = 0.05;
export const SEEDS = 60;
const catalog = Object.fromEntries(content.cards.cards.map(c => [c.id, c]));

/* 一重 is the 秘境's first door: a notch gentler, so its run's fights carried on wounds still have a line that wins
   (tests/mijing.test.mjs plays one). */
export const targetOf = (n, kind) => TARGET[kind] - (OPEN[n - 1] === OPEN[n] ? NOTCH : 0) + (n === 1 ? 3 * NOTCH : 0);

/* Every fight room of the 重 with a hand: { n, tier, kind, entry }. */
export function roomsOf(M = content.mijing) {
  const out = [];
  for (const t of M.tiers.filter(x => OPEN[x.n])) {
    for (const e of t.beasts) out.push({ n: t.n, tier: t, kind: 'yao', entry: e });
    for (const e of t.xiong) out.push({ n: t.n, tier: t, kind: 'xiong', entry: e });
    out.push({ n: t.n, tier: t, kind: 'boss', entry: t.boss });
  }
  return out;
}
export const isTrial = r => Boolean(creatureOf(content, r.entry.creature)?.trial);

/* The game the room is fought as (rules/mijing.mjs foeFor and the room's door: its hp × the 重's depth, its band). */
function gameOf(r, hp = r.entry.hp, grow = r.entry.grow, party = null) {
  const k = content.balance.mijing, c = creatureOf(content, r.entry.creature);
  const deep = 1 + (k.foe_step ?? 0) * (r.n - 1) + (r.kind === 'boss' ? k.boss_more ?? 0 : 0);
  const h = Math.round((hp ?? c?.hp ?? 1) * deep * 100) / 100;
  return { id: `mijing:${r.tier.id}-${r.kind}`, kind: 'duel', creature: r.entry.creature, foe: { hp: h, ...(r.entry.deck ? { deck: r.entry.deck } : {}), grow: grow ?? {}, ...(party ? { party } : {}) }, ...(r.tier.levels ? { levels: r.tier.levels } : {}), mijing: true };
}
function play(setup) {
  const st = begin(setup, catalog);
  for (let g = 0; g < 300 && st.outcome === 'open'; g += 1) {
    if (st.whose === 'foe') { foeTurn(st); continue; }
    act(st, lookahead(st), 'you');
  }
  return st;
}
/* How the room goes at a hand: won / lost / ran dry over fixed deals. `party`: who stands with him (member ids, [] alone), over
   the road's at that hand; `grow`: the room's growth table, over its own. */
export function rateRoom(r, { at = OPEN[r.n], seeds = SEEDS, pills = null, hp, grow, party = null } = {}) {
  const s = stateAt(at);
  if (pills) { for (const id of pills) s.bag[id] = (s.bag[id] ?? 0) + 1; s.pill_pick = [...pills]; } else delete s.pill_pick;
  const game = gameOf(r, hp, grow === undefined ? r.entry.grow : grow, party);
  const setup = fightSetup(content, s, foeOf(content, game), NOW, game.id, 'room');
  let won = 0, lost = 0;
  for (let k = 0; k < seeds; k += 1) {
    const end = play({ ...setup, seed: `band|${k}` });
    if (end.outcome === 'won') won += 1;
    if (end.outcome === 'lost') lost += 1;
  }
  return { win: won / seeds, lost: lost / seeds, withdrew: (seeds - won - lost) / seeds };
}

/* The room's hp for its target (bisection; the win falls as hp rises, within the deals' noise). */
export function solveRoom(r, seeds = SEEDS) {
  const want = targetOf(r.n, r.kind);
  let lo = 0.3, hi = 8;
  for (let i = 0; i < 9; i += 1) {
    const mid = (lo + hi) / 2;
    if (rateRoom(r, { seeds, hp: mid }).win > want) lo = mid; else hi = mid;
  }
  // A cliff (a 气血 that lets it live one blow more) can sit between the two: take the side nearer the target.
  const [a, b] = [lo, hi].map(hp => Math.round(hp * 100) / 100), off = hp => Math.abs(rateRoom(r, { seeds, hp }).win - want);
  return off(a) <= off(b) ? a : b;
}

/* Its growth met again (mijing.json `grow`): every cell of the road's hands after its 重 opens (tools/remeet.mjs cellsOf,
   solveSeries), solved to its kind's share as at its opening hand (targetOf: 一重 stays the gentle door — tests/mijing.test.mjs
   plays a run on its wounds), left alone within AIM_BAND of it; null when it grows nowhere. */
export const AIM_BAND = { under: 0.15, over: 0.13 };
// On the gentler side of a cliff: a room's share is read at full 气血 and the road's hand, and a run fights it on wounds with
// what he holds when he first stands at that level (tests/mijing.test.mjs plays 一重 at 古六's start, a weaker hand than h08's).
export const aimOf = r => { const t = targetOf(r.n, r.kind); return { target: t, under: t - AIM_BAND.under, over: t + AIM_BAND.over, gentler: true }; };
export function solveGrow(r, seeds = SEEDS, log = () => {}) {
  const rate = (cell, table) => rateRoom(r, { seeds, at: cell.hand, party: cell.party, grow: table }).win;
  const { table } = solveSeries(cellsOf(OPEN[r.n]), OPEN[r.n], rate, log, aimOf(r));
  return Object.values(table).some(row => Object.values(row).some(g => g !== 1)) ? table : null;
}
const withoutGrow = e => Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'grow' && k !== 'regrow'));

/* Write the solved hp into mijing.json's own lines (the file is hand-formatted: only the rooms' hp change). */
function writeHp(solved) {
  let text = fs.readFileSync(FILE, 'utf8');
  for (const t of content.mijing.tiers.filter(x => OPEN[x.n] && [...solved.keys()].some(k => k.startsWith(`${x.n}|`)))) {
    const s = text.indexOf(`"id": "${t.id}"`), a = text.indexOf('      "beasts": [', s), q = text.indexOf('      "qiyu": [', a);
    const set = (e, kind, i) => { const s = solved.get(`${t.n}|${kind}|${i}`); return s == null ? e : { creature: e.creature, ...(e.weight ? { weight: e.weight } : {}), hp: s.hp ?? e.hp, ...(s.grow ? { grow: s.grow } : {}), ...(e.deck ? { deck: e.deck } : {}) }; };
    const ind = v => JSON.stringify(v, null, 2).split('\n').map((l, i) => (i ? '      ' + l : l)).join('\n');
    const block = `      "beasts": ${ind(t.beasts.map((e, i) => set(e, 'yao', i)))},\n      "xiong": ${ind(t.xiong.map((e, i) => set(e, 'xiong', i)))},\n      "boss": ${ind(set(t.boss, 'boss', 0))},\n`;
    text = text.slice(0, a) + block + text.slice(q);
  }
  JSON.parse(text);
  fs.writeFileSync(FILE, text);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = f => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);
  const seeds = Number(arg('--seeds')) || SEEDS, only = arg('--only')?.split(',').map(Number) ?? null;
  const pct = x => `${Math.round(x * 100)}`.padStart(3);
  const solved = new Map(), idx = {};
  for (const r of roomsOf()) {
    const key = `${r.n}|${r.kind}`, i = (idx[key] = (idx[key] ?? -1) + 1);
    if (only && !only.includes(r.n)) continue;
    const trial = isTrial(r);
    const log = c => console.log(`    ${r.entry.creature.padEnd(15)} ${cellLine(c)}`);
    if (process.argv.includes('--apply') && !trial) { const hp = solveRoom(r, seeds); r.entry = { ...withoutGrow(r.entry), hp }; const grow = solveGrow(r, seeds, log); if (grow) r.entry.grow = grow; solved.set(`${key}|${i}`, { hp, grow }); }
    else if (process.argv.includes('--grow') && !trial) { r.entry = withoutGrow(r.entry); const grow = solveGrow(r, seeds, log); if (grow) r.entry.grow = grow; solved.set(`${key}|${i}`, { grow }); }
    const later = OPEN[r.n] === 'h10' || OPEN[r.n] === 'h10b' ? null : rateRoom(r, { seeds, at: 'h10' }), alone = later ? rateRoom(r, { seeds, at: 'h10', party: [] }) : null;
    const bare = rateRoom(r, { seeds }), pilled = rateRoom(r, { seeds, pills: TWO_PILLS });
    console.log(`${r.n} ${r.tier.id.padEnd(9)} ${r.kind.padEnd(5)} ${r.entry.creature.padEnd(15)} hp ${String(r.entry.hp ?? '-').padEnd(5)} at ${OPEN[r.n].padEnd(4)} want ${pct(targetOf(r.n, r.kind))}  bare ${pct(bare.win)} lost ${pct(bare.lost)} dry ${pct(bare.withdrew)}  pills ${pct(pilled.win)}  h10 ${later ? pct(later.win) : '  -'} alone ${alone ? pct(alone.win) : '  -'}${trial ? '  (试: outlasted, not weighed)' : ''}`);
  }
  if (solved.size) { writeHp(solved); console.log(`wrote mijing.json (${solved.size} rooms)`); }
}
