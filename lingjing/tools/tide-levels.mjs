#!/usr/bin/env node
// tools/tide-levels.mjs — 兽潮's levels: twenty a kit, rising (Hanli 2026-10-28: 「塔防类的可以适当加到20个关卡, 每一种, 撒豆成兵,
// 守城墙, 守炉」), laid on the realm phases' rungs (Hanli 2026-12-06: 「按境界算吧」; tasks/world.json shouchao.phases, read by
// rules/shouchao.mjs tideRung): `PER` levels a rung, each made at a tier inside the rung's band with what the rung brings
// the kit (`phase`), the beasts of the 回 the rung is for (`HUI`: the first two rungs 古四's, the next two 古五's, the last
// two 古八's), and a 大妖 every third level (its kit able; a maker's `bossEvery` over it — 守山门 every fifth); each layout new, and kept only
// once its human-like hand wins it on at least `--need` of `--seeds` plays it never made it on (`prove`, no 结印) — and,
// where the maker says (`fair`), its own guard passed; a plain level is proven with its 头目 laid on (the task row's `leader`; the stored deal and its `sig` stay without it). Written to worlds/jiuding/levels/tide.json, which rules/shouchao.mjs deals in order
// before the makers' own nights (tests/tide-levels.test.mjs re-proves them).
//
// A plain level (a 大妖's night sends fewer waves) is kept only at or above its rung's FLOOR too: (1 − TOL) × the
// heaviest median load of the plain levels of the rungs below it
// (tools/td-story.mjs loadOf, the kit's own measure; TOL as the story's boards, tests/td-story-climb.test.mjs), so the
// stored nights never ease back rung over rung (tests/shouchao-phases.test.mjs (e)).
//
//   node tools/tide-levels.mjs [--kit shouqiang] [--seeds 8] [--need 6] [--dry]
// (a kit's own panel in PANEL: 撒豆成兵's nights swing more, so each is kept only at 29 of 30 plays)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../scripts/content.mjs';
import { kitOf } from '../scripts/rules/reveal.mjs';
import { huiOrder } from '../scripts/rules/hui.mjs';
import { TIDES } from '../scripts/games/tide.js';
import { loadOf, tideLevelOf } from './td-story.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const PANEL = { sadou: { seeds: 30, need: 29 } }; // a kit's own proving panel (else 8 plays, 6 won)
const panelOf = (game) => ({ seeds: Number(arg('seeds', PANEL[game]?.seeds ?? 8)), need: Number(arg('need', PANEL[game]?.need ?? 6)) });
export const TOL = 0.1;
const ONLY = arg('kit', null), DRY = process.argv.includes('--dry');
const OUT = fileURLToPath(new URL('../worlds/jiuding/levels/tide.json', import.meta.url));
const content = loadContent();
const creatures = content.creatures?.creatures ?? [];
const LEADER = content.tasks.tasks.find((t) => t.shouchao).shouchao.leader ?? null; // the 头目 every plain night ends on (rules/shouchao.mjs crown): laid at dealing time, so proven with it laid, never stored in a level
const tableOf = (g) => kitOf(content, g) ?? (content.games?.games ?? []).find((x) => x.id === g && Array.isArray(x.levels));
/* The beasts open at a 回 (creatures.json `hui`, in book order). */
const openAt = (h) => new Set(creatures.filter((c) => c.hui && huiOrder(content, c.hui) <= huiOrder(content, h)).map((c) => c.id));
const RUNGS = content.tasks.tasks.find((t) => t.shouchao).shouchao.phases.rungs;
export const PER = [4, 4, 3, 3, 3, 3]; // the levels of each rung (twenty in all)
const HUI = ['h05', 'h05', 'h07', 'h07', 'h09', 'h09'];
if (PER.length !== RUNGS.length || HUI.length !== RUNGS.length) throw new Error('one PER and one HUI a rung of shouchao.phases');
/* Level i (0-based): its rung, the 回 of its beasts, and its tier — the rung's band cut in PER[j] steps from its floor. */
const rungFor = (i) => {
  let j = 0, k = i;
  while (k >= PER[j]) { k -= PER[j]; j += 1; }
  const lo = RUNGS[j].tier, hi = RUNGS[j + 1]?.tier ?? 1;
  return { rung: RUNGS[j], hui: HUI[j], tier: Math.round((lo + ((hi - lo) * k) / PER[j]) * 1000) / 1000 };
};
/* A 大妖 level: every third (the third, sixth …), or every `bossEvery`th where the kit's maker says (守山门: every fifth). */
export const bossAt = (maker, i) => Boolean(maker.boss) && (maker.bossEvery ? (i + 1) % maker.bossEvery === 0 : i % 3 === 2);

const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
out._about = 'Twenty 兽潮 levels a 主力 塔防 kit, rising (Hanli 2026-10-28: 「塔防类的可以适当加到20个关卡, 每一种」), laid on the realm phases\' rungs (tasks/world.json shouchao.phases): written by tools/tide-levels.mjs from each kit\'s maker (games/<kit>/tide.js), each made at a `tier` inside its rung\'s band (`phase`) with what the rung brings the kit, every one won by its human-like hand without 结印 on at least `need` of `seeds` plays (`won`); `hui` the 回 whose beasts it plays, `boss` a 大妖 in it. rules/shouchao.mjs deals a kit\'s levels of his rung in order (a 大妖\'s night its next boss level), then its maker\'s own nights. tests/tide-levels.test.mjs re-proves them.';
for (const [game, maker] of Object.entries(TIDES)) {
  if (ONLY && game !== ONLY) continue;
  const table = tableOf(game), used = new Set(), levels = [], { seeds: SEEDS, need: NEED } = panelOf(game);
  const loads = new Map(); // rung → the kept levels' loads
  const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
  for (let i = 0; i < 20; i += 1) {
    const { rung, hui, tier } = rungFor(i), open = openAt(hui), boss = bossAt(maker, i);
    const below = [...loads].filter(([p]) => p !== rung.phase).map(([, xs]) => median(xs));
    const floor = (1 - TOL) * Math.max(0, ...below);
    let kept = null;
    for (let t = 0; t < 60 && !kept; t += 1) {
      const n = maker.night(table, { seed: `tide-level|${game}|${i}|${t}`, tier, boss, open: (k) => open.has(k), phase: rung[game] ?? {} });
      if (!n || used.has(n.sig) || n.fair === false) continue; // a maker that says its own guard never passed: the next
      if (n.rout && i >= 4 && t < 29) continue; // a rout past the first four (a maker that says so): the next layout
      const load = loadOf(game, table, tideLevelOf(game, table, n.deal));
      if (!n.boss && load < floor) { console.log(`${game} ${i + 1}: try ${t} load ${Math.round(load)} under ${Math.round(floor)}, again`); continue; }
      const played = n.boss ? n.deal : maker.withLeader(table, n.deal, LEADER, { open: (k) => open.has(k), tier, seed: `tide-level|${game}|${i}` });
      const won = Array.from({ length: SEEDS }, (_, j) => maker.prove(table, played, `lv-prove|${j}`, creatures)).filter(Boolean).length;
      if (won >= NEED) kept = { i: i + 1, phase: rung.phase, tier, hui, boss: n.boss, kinds: n.kinds, sig: n.sig, won: `${won}/${SEEDS}`, deal: n.deal };
      else console.log(`${game} ${i + 1}: try ${t} won ${won}/${SEEDS}, again`);
    }
    if (!kept) throw new Error(`${game} level ${i + 1}: no layout held`);
    used.add(kept.sig);
    levels.push(kept);
    if (!kept.boss) loads.set(rung.phase, [...(loads.get(rung.phase) ?? []), loadOf(game, table, tideLevelOf(game, table, kept.deal))]);
    console.log(`${game} ${kept.i}: ${kept.phase} ${kept.hui} tier ${tier}${kept.boss ? ' 大妖' : ''} ${kept.kinds.join(',')} — won ${kept.won}`);
  }
  out[game] = { seeds: SEEDS, need: NEED, levels };
}
if (!DRY) fs.writeFileSync(OUT, `${JSON.stringify(out)}\n`);
console.log(DRY ? 'dry run' : `written → ${OUT}`);
