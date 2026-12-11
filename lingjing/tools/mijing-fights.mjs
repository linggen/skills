// mijing-fights.mjs — the 秘境's card fights, each 重's rooms weighed at the hand the road has when that 重 opens (the realm
// pass, stage two, 2026-12-11 — Hanli 2026-12-10: 「按照境界, 妖, 和技能等都对上」; stage one found 灵草谷 … 漳渊 80–100%
// walkovers and some rooms walls). A room's beast is weighed by its `hp` in mijing.json (× the 重's depth, balance.json
// mijing.foe_step, rules/mijing.mjs foeFor); that `hp` is SOLVED here, never written by hand, so each kind of room is won
// about its TARGET share by the band's player (fightline.js lookahead, no pills, full 气血, no boons — a run's boons and its
// wounds sit on top) at the 重's opening hand. A 重 opening on the same hand as the one before it is one notch harder
// (NOTCH), so 二重 → 三重 and 四重 → 五重 still step. A 试 (冰夷双龙) is outlasted, never weighed. Met again later the beast
// grows as any beast does (rules/cards.mjs remeetFactor, from the realm the 重's band begins at) — a room weighed on its own
// deck and 气血 by its share of that (`regrow`, solved here at 基·小 only where the whole of it makes a wall).
//
//   node tools/mijing-fights.mjs [--seeds N]          the table, nothing written
//   node tools/mijing-fights.mjs --apply [--only 4,5]  solve the rooms' hp (and `regrow`) and write mijing.json
//   node tools/mijing-fights.mjs --regrow [--only 4,5] solve only `regrow`, the hp kept
//
// tests/mijing-fights.test.mjs holds the table.
import fs from 'node:fs';
import { content, NOW, stateAt, TWO_PILLS } from './story-fights.mjs';
import { fightSetup } from '../scripts/rules.mjs';
import { creatureOf, foeOf } from '../scripts/rules/world.mjs';
import { act, begin, foeTurn } from '../scripts/battle.js';
import { lookahead } from './trial-sim.mjs';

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
function gameOf(r, hp = r.entry.hp, regrow = r.entry.regrow) {
  const k = content.balance.mijing, c = creatureOf(content, r.entry.creature);
  const grow = 1 + (k.foe_step ?? 0) * (r.n - 1) + (r.kind === 'boss' ? k.boss_more ?? 0 : 0);
  const h = Math.round((hp ?? c?.hp ?? 1) * grow * 100) / 100;
  return { id: `mijing:${r.tier.id}-${r.kind}`, kind: 'duel', creature: r.entry.creature, foe: { hp: h, ...(r.entry.deck ? { deck: r.entry.deck } : {}), ...(regrow != null ? { regrow } : {}) }, ...(r.tier.levels ? { levels: r.tier.levels } : {}), mijing: true };
}
function play(setup) {
  const st = begin(setup, catalog);
  for (let g = 0; g < 300 && st.outcome === 'open'; g += 1) {
    if (st.whose === 'foe') { foeTurn(st); continue; }
    act(st, lookahead(st), 'you');
  }
  return st;
}
/* How the room goes at a hand: won / lost / ran dry over fixed deals. */
export function rateRoom(r, { at = OPEN[r.n], seeds = SEEDS, pills = null, hp, regrow } = {}) {
  const s = stateAt(at);
  if (pills) { for (const id of pills) s.bag[id] = (s.bag[id] ?? 0) + 1; s.pill_pick = [...pills]; } else delete s.pill_pick;
  const game = gameOf(r, hp, regrow);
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

/* Its share of the beast's growth when met again at 基·小 (rules/cards.mjs remeetFactor × `regrow`): the whole of it, unless
   that makes a wall there (won under REGROW_FLOOR) — then the share that has it won about its kind's target again. */
export const REGROW_FLOOR = 0.3;
export function solveRegrow(r, seeds = SEEDS) {
  if (OPEN[r.n] === 'h10' || OPEN[r.n] === 'h10b') return null;
  const at = k => rateRoom(r, { seeds, at: 'h10', regrow: k }).win;
  if (at(1) >= REGROW_FLOOR) return null;
  const want = targetOf(r.n, r.kind);
  let lo = 0, hi = 1;
  for (let i = 0; i < 7; i += 1) { const mid = (lo + hi) / 2; if (at(mid) > want) lo = mid; else hi = mid; }
  return Math.round(lo * 100) / 100;
}
const withoutRegrow = e => Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'regrow'));

/* Write the solved hp into mijing.json's own lines (the file is hand-formatted: only the rooms' hp change). */
function writeHp(solved) {
  let text = fs.readFileSync(FILE, 'utf8');
  for (const t of content.mijing.tiers.filter(x => OPEN[x.n] && [...solved.keys()].some(k => k.startsWith(`${x.n}|`)))) {
    const s = text.indexOf(`"id": "${t.id}"`), a = text.indexOf('      "beasts": [', s), q = text.indexOf('      "qiyu": [', a);
    const set = (e, kind, i) => { const s = solved.get(`${t.n}|${kind}|${i}`); return s == null ? e : { creature: e.creature, ...(e.weight ? { weight: e.weight } : {}), hp: s.hp ?? e.hp, ...(s.regrow != null ? { regrow: s.regrow } : {}), ...(e.deck ? { deck: e.deck } : {}) }; };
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
    if (process.argv.includes('--apply') && !trial) { const hp = solveRoom(r, seeds); r.entry = { ...withoutRegrow(r.entry), hp }; const regrow = solveRegrow(r, seeds); if (regrow != null) r.entry.regrow = regrow; solved.set(`${key}|${i}`, { hp, regrow }); }
    else if (process.argv.includes('--regrow') && !trial) { r.entry = withoutRegrow(r.entry); const regrow = solveRegrow(r, seeds); if (regrow != null) r.entry.regrow = regrow; solved.set(`${key}|${i}`, { regrow }); }
    const bare = rateRoom(r, { seeds }), pilled = rateRoom(r, { seeds, pills: TWO_PILLS }), later = OPEN[r.n] === 'h10' || OPEN[r.n] === 'h10b' ? null : rateRoom(r, { seeds, at: 'h10' });
    console.log(`${r.n} ${r.tier.id.padEnd(9)} ${r.kind.padEnd(5)} ${r.entry.creature.padEnd(15)} hp ${String(r.entry.hp ?? '-').padEnd(5)} rg ${String(r.entry.regrow ?? 1).padEnd(4)} at ${OPEN[r.n].padEnd(4)} want ${pct(targetOf(r.n, r.kind))}  bare ${pct(bare.win)} lost ${pct(bare.lost)} dry ${pct(bare.withdrew)}  pills ${pct(pilled.win)}  h10 ${later ? pct(later.win) : '  -'}${trial ? '  (试: outlasted, not weighed)' : ''}`);
  }
  if (solved.size) { writeHp(solved); console.log(`wrote mijing.json (${solved.size} rooms)`); }
}
