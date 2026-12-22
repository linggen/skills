// core.js — 撒豆冲关's engine: the crowd run (Hanli 10-20: 「对, 做一个撒豆成兵的关卡」; the genre: crowd + math gates).
// Pure and headless: no Phaser, no DOM. The crowd is a NUMBER (count, lateral x), never a list of agents — gates, beans,
// hazards, the clash and the boss are arithmetic on it; the scene draws as many soldiers as it likes from the count.
// Phaser's play (tools/sadou/src) imports this file as an external, and the tests and bots run it as is.
//
//   newGame(kit, level, { seed }) → g        step(g, dt)        steer(g, x)        sim(kit, level, bot) → result
//
// Space: the 山道 runs up the screen; `g.dist` is how far the crowd has come (px). Lateral `x` is −1 (the road's left
// edge) … 1 (its right). Every track item has `at` (px along the road); the crowd's front meets it when g.dist ≥ at.
// Events go out on g.events (drained by the caller each step): gate · beans · hazard · rock · clash · clash_end · boss ·
// hit · slam_warn · slam · low · end.
//
// The ladder's new pieces are data, each one a field a level may use (worlds/jiuding/levels/sadou.json):
//   gates `flip` (px)   the two faces swap every `flip` px of road until the crowd reaches them (翻符门)
//   rocks               falls of 落石 at `at` + i·`gap`, each on [x − r, x + r], shadowed `warn` px ahead
//   horde `span`        a horde on one lane only; the crowd that runs round it fights nothing
//   maw                 拦路头目 (the 筑基 nights' own pattern, 2026-12-21): one great beast in the road's middle, its mouth open
//                       over [x − r, x + r]. A crowd whose middle runs straight at it (within SPLIT) parts and passes on both
//                       sides whole; off it, `eat` of the soldiers under the mouth are gone. A big crowd cannot hug the
//                       edge clear of it: it must line up and split; a handful may still slip by
//   horde `leader`      a 头目 at its back: { beast, hp } — one beast of a kind the level sends, worth `hp` soldiers (× the
//                       level's difficulty); the horde fights as ever, the 头目 the last one standing (its own little pill)
//   boss `moves`        the slam's pattern, in turn: half (the half the crowd stands in) · edges · middle
//   `difficulty`        the level's one knob (1 = as tuned): scales every horde's beasts and the boss's hp
//
// BEASTS' SKILLS BY REALM (the realm pass, stage two, 2026-12-11; Hanli 2026-12-10: 「按照境界, 妖, 和技能等都对上. 小游戏提高
// 一点花样, 和可玩性」): on a level of the kit's own ladder graded on the book's rung (`realmPhase`, written back by
// tools/levels-table.mjs), a beast opens the skills of its row that are not above the level's realm (beast-skills.js, the one
// table; this file names none): 眠 · 合围 · 俯击, and at 气·大 食人. A horde's kind is one beast to the table — its rank — and acts once
// the crowd is REACH px off (or in the clash with it); what each event means on this road is BEAST_DOES below. The table's
// distances are 守墙关's px: a rank and the crowd are handed to it at PX of their road px. A 兽潮 night (its own id, laid on a row)
// and the 秘境's stand-ins play the rows' old skills only as before — a night opens nothing new.
//
// THE BOOK'S GATES AND THE 大妖's WEAK MOMENTS (the 撒豆 rebuild, phase 2, 2026-12-12; review
// ~/.cache/linggen-tasks/smallgames-review/sadou.md § 4.2: 「冲关要惊险：危险真能输，门要算，大妖照书打」), each a field a level may use:
//   a gate face `dan`      丹门 (四回, 马小宝's 聚气丹 「黄豆大」): + many, but that batch falls twice as fast in the next clash
//   a gate face `tier`     夯实门 (八回, 宁师伯: 「没夯实的土，一拍就散」): the crowd halves and rises a tier (豆兵 → 纸甲兵 → 铜人, the
//                          kit's `tiers`): in a clash each soldier strikes for the tier's power and falls 1/power as fast (so half
//                          the crowd a tier up is worth more — or not, against a big + : the sum is the player's)
//   a gate face `el`       五行门 (五回: 「你推着它们走一圈」): taken in 相生's turn (wuxing.js FEEDS: the element the last one taken
//                          feeds) it is the face as written; out of turn, only +1 (faceOf, the one place a face is read)
//   a `wall` item          门闩墙 (五回: 蛫 was the 石室's 门闩): a number across the road — a crowd stronger than it breaks through
//                          at a cost, a weaker one is lost on it
//   boss `weak`            a weak moment (games/kit/weak.js, the one clock): 蠪侄's true head among its shadows, 合窳's cry
//   boss `reach`           the crowd strikes only standing within `reach` of the road's middle (so a weak moment can be waited for)
//   boss `hold`            冰夷双龙 (九回: 「不是来杀他的……是在试」): it cannot be killed — the run is won by standing `hold` of its
//                          blows, the crowd charging it all the while to hold it off (spent as on any boss, striking nothing);
//                          its bar counts the blows still to stand
//   level `ke`             五行相克 (wuxing.js clash): the crowd's element (its last 五行门) on the end beast's root (kit/roots.js,
//                          stamped from creatures.json) — a blow × 1.5 or × 0.75; on a `hold` boss each blow stood counts so
//                          (水来土掩: 土 stands 1.5 a blow)
//   level `rescue`         鬿雀's carried soldiers (Galaga): struck down or struck hard, the 鬿雀 lets them go and the crowd rises a
//                          tier; let it fly off with them and they are gone
//
// 结印 AT THE END (兽潮 from 筑基, 2026-12-21; Hanli: 「现在太简单, 要不要把结印加入?」): a level with `jieyin` (and its one move,
// `cast`: jieyin/cast.js) offers a seal once the last item is behind and the run-in is clear — nothing to steer for — and on
// through the fight. ONE cast a run: it comes down on the soldiers, and each blow counts × `mul` until the charm has struck
// its worth off the end beast: the move's power (jieyin/spellbook.js, the one place) × the kit's `jieyin.share` of its life,
// at most `cap` — a big chunk, never the whole fight. Never needed: the nights are aimed at their share without it
// (sim plays none unless asked). The dock is jieyin/helper.js; no camera → no dock, and nothing here differs.
//
// A level without these plays exactly as before (tests/game-sadou.test.mjs; every gate and boss of the phase-1 levels unchanged).

import { activeOf, gradedRealm, fliesWith, paceOf, skillEvents, skillsAt, takenBy } from '../beast-skills.js';
import { FEEDS, clash } from '../../wuxing.js';
import { castRows } from '../jieyin/cast.js';
import { lookOf } from '../jieyin/flight.js';
import { spellOn as spellDoes } from '../jieyin/spellbook.js';
import { headAt, headsAcross, weakMul, weakNew, weakStep } from '../kit/weak.js';
export { skillName } from '../beast-skills.js'; // the play names a skill as the table does

export const W = 540, H = 960;
export const ROAD = { cx: 270, half: 190 };   // the road's centre and half-width on screen (px)
export const CROWD_Y = 690;                   // where the crowd runs on screen; the world scrolls under it
export const SPACING = 7.2;                    // px between soldiers in the packed crowd (radius = SPACING·√n)
export const REACH = 520;                      // px ahead: a horde's beasts act once the crowd is this near (about 1.8 s)
export const MARK = 0.3;                       // half-width (road units) of the spot a beast aloft hangs over
export const PX = 0.4;                         // road px → the table's px (守墙关's): 食人's reach comes ~1 s before the clash
export const TAKE = 0.15;                      // the share of the crowd a beast carries off (BEAST_DOES.snatch)
export const SPLIT = 0.16;                     // road units off a maw's middle the crowd may run and still part round it

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The crowd's half-width in road units (−1…1). */
export function crowdHalf(n) {
  return Math.min(0.9, (SPACING * Math.sqrt(Math.max(1, Math.min(n, 300))) + 10) / ROAD.half);
}

/** A gate's op on a count: + − × ÷ (÷ floors; a count never goes below 0). */
export function applyOp(n, { op, n: v }) {
  if (op === '+') return n + v;
  if (op === '-') return Math.max(0, n - v);
  if (op === 'x') return n * v;
  if (op === '/') return Math.floor(n / v);
  throw new Error(`unknown gate op ${op}`);
}
export const isGood = (gate) => gate.op === '+' || gate.op === 'x' || Boolean(gate.tier); // 夯实门 halves to rise: a good gate when the sum says so
export const opLabel = ({ op, n }) => `${{ '+': '+', '-': '−', x: '×', '/': '÷' }[op]}${n}`;

/* ── the crowd's tier and element (phase 2) ── */

/** The crowd's tiers (the kit's `tiers`: 豆兵 → 纸甲兵 → 铜人); a kit without them has one, power 1. */
export const tiersOf = (kit) => kit.tiers ?? [{ id: 'dou', power: 1 }];
/** What one soldier strikes for at tier `t` (the crowd's own by default). */
export const powerOf = (g, t = g.tier) => tiersOf(g.kit)[Math.min(t, tiersOf(g.kit).length - 1)].power;
/** The share of a slam's blow a soldier of tier `t` takes (the tier's `slam`: 纸甲 and 铜 are armour; 豆兵 take it whole). */
export const armourOf = (g, t = g.tier) => tiersOf(g.kit)[Math.min(t, tiersOf(g.kit).length - 1)].slam ?? 1;
/** Is a 五行门 of element `el` in turn: the first one taken, or the one the last one feeds (wuxing.js FEEDS)? */
export const inTurn = (g, el) => g.el == null || FEEDS[g.el] === el;
/** A gate face as this crowd meets it — THE one place a face is read (the run, the bots, the play): a 五行门 face out of turn
    gives +1 only (`off`); any other face is as written. */
export function faceOf(g, gate) {
  if (!gate?.el || inTurn(g, gate.el)) return gate;
  return { ...gate, op: '+', n: 1, off: true };
}
/** A 丹门's soldiers count for this share of themselves in the bots' sums: they fall twice as fast in the first fight. */
export const DAN_WORTH = 0.5;
/** The crowd's strength in a clash — soldiers × the tier's power, twice (it strikes harder and falls slower) — after taking
    `gate` with `n` soldiers: the bots' one measure. On a `ke` level a 五行门 face is weighed by 相克 on the end beast too. */
export function worthAfter(g, gate, n = g.count) {
  if (!gate) return n * powerOf(g) ** 2;
  const f = faceOf(g, gate), to = applyOp(n, f);
  const tier = f.tier ? Math.min(tiersOf(g.kit).length - 1, g.tier + f.tier) : g.tier;
  const ke = g.level.ke && gate.el ? clash(gate.el, g.kit.beasts[g.level.boss.beast]?.root) : 1;
  return (to - (f.dan ? Math.max(0, to - n) * (1 - DAN_WORTH) : 0)) * powerOf(g, tier) ** 2 * ke;
}
/** The end beast's root (kit/roots.js stamps it) and × of a blow on it: 相克 by the crowd's element, on a `ke` level only. */
const keOf = (g) => (g.level.ke ? clash(g.el, g.kit.beasts[g.level.boss.beast]?.root) : 1);

/** How much of the crowd [x−h, x+h] lies over the span [a, b]: 0…1. */
export function overlap(x, h, a, b) {
  const lo = Math.max(x - h, a), hi = Math.min(x + h, b);
  return hi > lo ? (hi - lo) / (2 * h) : 0;
}

/** A hazard's span right now (a swinging log moves side to side on the clock). */
export function hazardSpan(hz, t) {
  const c = (hz.x[0] + hz.x[1]) / 2 + (hz.swing ? hz.swing * Math.sin((2 * Math.PI * t) / (hz.period ?? 3)) : 0);
  const half = (hz.x[1] - hz.x[0]) / 2;
  return [c - half, c + half];
}

/** Where along the road the level ends: the boss. */
export const trackEnd = (level) => level.boss.at;

/** The gates as they stand with the crowd `dist` along: a flipping pair has swapped once per `flip` px still to run. */
export function gatesAt(it, dist) {
  if (!it.flip) return it.gates;
  return Math.floor(Math.max(0, it.at - dist) / it.flip) % 2 ? [it.gates[1], it.gates[0]] : it.gates;
}

/** The slam's zones for a move: spans of the road (−1…1) that the blow lands on. */
export function slamZones(move, x) {
  if (move === 'edges') return [[-1, -0.3], [0.3, 1]];
  if (move === 'middle') return [[-0.42, 0.42]];
  return x < 0 ? [[-1, 0]] : [[0, 1]];
}

const zonesHit = (x, h, zones) => zones.reduce((s, [a, b]) => s + overlap(x, h, a, b), 0);

/** A level of the kit's own ladder, graded on the book's rung (its `realmPhase`): its beasts open their skills by it. A 兽潮
    night (its own id laid on a row) is not one: it opens nothing new. */
export const gradedOf = (kit, level) => gradedRealm(level.realmPhase) && kit.levels.some((l) => l.id === level.id);
/** The new skills (with hooks) each beast opens on this level: kind → [skill id]. */
export function openOf(kit, level) {
  const graded = gradedOf(kit, level);
  return Object.fromEntries(Object.entries(kit.beasts).filter(([k, b]) => !k.startsWith('_') && b && typeof b === 'object')
    .map(([k, b]) => [k, graded ? activeOf(skillsAt(b, level.realmPhase)) : []]));
}
/** Drawn in the air: an old 飞 row (`fly`), or a row whose skills keep it aloft. */
export const fliesOf = (row) => Boolean(row?.fly) || fliesWith(row?.skills ?? []);

/** A horde's ranks as the table's beasts (one a kind; `who`), when any of its kinds opens a skill here; else none. A 头目 is
    no rank: it opens no skill (it is one beast, not its kind's file). */
function ranksOf(it, open) {
  if (it.called || !it.beasts.some(([b]) => open[b]?.length)) return [];
  return rankUnits(it.left).map((u) => ({ id: `${it.i}:${u.b}`, kind: u.b, skills: open[u.b] ?? [], sk: {}, hp: u.n * u.p, max: u.n * u.p, x: 0, y: it.at * PX }));
}
/** A horde's own files, its 头目 left out (a kind's file is found by its kind: the 头目 may be of the same kind). */
const rankUnits = (h) => h.units.filter((u) => !u.leader);

/** `show`: the page's (a cast flies before it lands; the sims land it at once), `calm`: its reduced motion. */
export function newGame(kit, level, { seed = 'sadou', show = false, calm = false } = {}) {
  const k = level.difficulty ?? 1;
  const open = openOf(kit, level);
  // 相克 needs the end beast's root: a kit not stamped (kit/roots.js withRoots) would play another game than the page's
  if (level.ke && !kit.beasts[level.boss.beast]?.root) throw new Error(`${level.id}: ke (overcoming) on ${level.boss.beast} with no root — stamp the kit (games/kit/roots.js withRoots)`);
  const items = level.track.map((it, i) => ({ ...it, i, done: false, next: 0, left: it.type === 'horde' ? horde(kit, it, k) : null }));
  for (const it of items) if (it.type === 'horde') it.who = ranksOf(it, open);
  const rand = seeded(`core|${seed}`);
  const hold = level.boss.hold ?? null, hp = hold ?? Math.round(level.boss.hp * k);
  return {
    kit, level, seed, rand,
    t: 0,                         // seconds since the run began (after the lead-in)
    phase: 'run',                 // run · clash · boss · won · lost
    dist: 0, speed: level.speed,
    count: level.start, peak: level.start,
    x: 0, target: 0,
    items,
    clash: null,                  // the horde being fought
    boss: { ...level.boss, hp, hpMax: hp, slamT: level.boss.slamEvery, warn: null, feed: 0, slams: 0, held: 0,
      weakSt: level.boss.weak ? weakNew(level.boss.weak, rand) : null },
    tier: 0, loose: 0,            // the crowd's tier (夯实门); the 丹门's batch still to fall twice as fast in its first clash
    el: null, chain: 0,           // the crowd's element (its last 五行门) and how many it has taken in turn
    acc: 0,                       // fractional losses carried between steps
    stillT: 0,                    // a beast's skill on the crowd: it cannot steer (BEAST_DOES.still)
    carried: [],                  // soldiers a beast carries off (BEAST_DOES.snatch): { by (its rank), i (its horde), n }
    low: false,
    jieyin: jieyinOf(kit, level), casts: 0, charm: null, landing: null, show, calm, // 结印 (castJieyin)
    events: [],
    stats: { gates: 0, good: 0, bad: 0, beans: 0, lostHazard: 0, lostRocks: 0, lostClash: 0, lostSlam: 0, beasts: 0,
      skills: 0, slept: 0, flanked: 0, stilled: 0, leaders: 0, snatched: 0, gone: 0, lostWall: 0, wasted: 0, rescued: 0, inTurn: 0, split: 0, lostMaw: 0 },
  };
}

function horde(kit, it, k = 1) {
  const units = it.beasts.map(([b, n]) => ({ b, n: Math.max(1, Math.round(n * k)), p: kit.beasts[b].power }));
  // a 头目 stands at the back (listed first): the last one standing
  if (it.leader) units.unshift({ b: it.leader.beast, n: 1, p: Math.max(1, Math.round(it.leader.hp * k)), leader: true });
  return { units, hp: units.reduce((s, u) => s + u.n * u.p, 0) };
}

/** A horde's 头目 now: { b, hp, max } (hp: what is left of it), or null — none, or fallen. */
export function leaderOf(h) {
  const u = h?.units[0];
  if (!u?.leader) return null;
  const hp = Math.min(u.p, Math.max(0, h.hp));
  return hp > 0 ? { b: u.b, hp, max: u.p } : null;
}

/** Beasts still standing in a horde, by kind (the scene shows these). */
export function hordeLeft(h) {
  let hp = h.hp;
  const out = [];
  // the last kind listed falls first (the front rank); the first kind is the back line
  for (const u of h.units) {
    const n = Math.max(0, Math.min(u.n, Math.ceil(Math.max(0, hp) / u.p - 1e-9)));
    out.push({ b: u.b, n, ...(u.leader ? { leader: true } : {}) });
    hp -= n * u.p;
  }
  return out;
}

export const hordeCount = (h) => hordeLeft(h).reduce((s, u) => s + u.n, 0);

export function steer(g, x) {
  g.target = clamp(x, -1, 1);
}

function lose(g, n, why) {
  // fractional deaths carry over, so a slow drain still costs whole soldiers
  g.acc += n;
  const k = Math.min(g.count, Math.floor(g.acc));
  g.acc -= k;
  if (k > 0) {
    g.count -= k;
    g.stats[why] += k;
  }
  return k;
}

function end(g, won) {
  g.phase = won ? 'won' : 'lost';
  g.events.push({ t: 'end', won, stars: won ? stars(g.level, g.count) : 0, left: g.count });
}

/** Stars by soldiers left at the end: [★★★ at least, ★★ at least]; any win is ★. */
export function stars(level, left) {
  const [three, two] = level.stars;
  return left >= three ? 3 : left >= two ? 2 : 1;
}

function checkLow(g) {
  const low = g.count > 0 && g.count <= (g.level.low ?? 8);
  if (low && !g.low) g.events.push({ t: 'low', count: g.count });
  g.low = low;
  if (g.count <= 0) end(g, false);
}

function moveX(g, dt) {
  if (g.stillT > 0) return; // stilled by a beast: the crowd runs on where it stands
  const h = crowdHalf(g.count);
  const lim = 1 - h * 0.8;
  const tgt = clamp(g.target, -lim, lim);
  const d = tgt - g.x, v = g.level.steer ?? 3.2;
  g.x += Math.sign(d) * Math.min(Math.abs(d), v * dt);
  g.x = clamp(g.x, -lim, lim);
}

function runItems(g, dt) {
  const h = crowdHalf(g.count);
  for (const it of g.items) {
    if (it.done || g.dist < it.at) continue;
    if (it.type === 'gates') {
      it.done = true;
      const side = g.x < 0 ? 0 : 1;
      const gate = gatesAt(it, g.dist)[side];
      if (!gate) { g.events.push({ t: 'gate_miss', i: it.i, side }); continue; }
      const from = g.count, f = faceOf(g, gate);
      g.count = applyOp(g.count, f);
      g.peak = Math.max(g.peak, g.count);
      g.stats.gates += 1;
      g.stats[isGood(f) ? 'good' : 'bad'] += 1;
      if (f.dan) g.loose += Math.max(0, g.count - from);
      if (f.tier) g.tier = Math.min(tiersOf(g.kit).length - 1, g.tier + f.tier);
      if (gate.el) { g.chain = f.off ? 0 : g.chain + 1; g.stats.inTurn += f.off ? 0 : 1; g.el = gate.el; }
      g.events.push({ t: 'gate', i: it.i, side, gate: f, from, to: g.count, good: isGood(f), ...(f.tier ? { tier: g.tier } : {}), ...(gate.el ? { el: gate.el, off: Boolean(f.off), chain: g.chain } : {}) });
      checkLow(g);
    } else if (it.type === 'wall') {
      // 门闩墙: stronger than its number, the crowd breaks through and leaves `cost` of the number (in strength) on it; else all
      it.done = true;
      const have = g.count * powerOf(g), broke = have > it.n;
      const k = broke ? Math.min(g.count, Math.ceil((it.n * (it.cost ?? 0.5)) / powerOf(g))) : g.count;
      g.count -= k;
      g.stats.lostWall += k;
      g.events.push({ t: 'wall', i: it.i, n: it.n, broke, lost: k, have: Math.round(have) });
      checkLow(g);
    } else if (it.type === 'maw') {
      it.done = true;
      const parted = partsAt(g, it);
      const k = parted ? 0 : Math.min(g.count, Math.round(g.count * overlap(g.x, h, it.x - it.r, it.x + it.r) * it.eat));
      g.count -= k;
      g.stats.lostMaw += k;
      if (parted) g.stats.split += 1;
      g.events.push({ t: 'maw', i: it.i, x: it.x, parted, killed: k });
      checkLow(g);
    } else if (it.type === 'beans') {
      it.done = true;
      const f = overlap(g.x, h, it.x - 0.18, it.x + 0.18) > 0 ? 1 : 0;
      if (f) {
        g.count += it.n;
        g.peak = Math.max(g.peak, g.count);
        g.stats.beans += it.n;
      }
      g.events.push({ t: 'beans', i: it.i, got: Boolean(f), n: it.n });
    } else if (it.type === 'rocks') {
      // each rock lands as the crowd reaches its place and takes the share of the crowd under it
      while (it.next < it.falls.length && g.dist >= it.at + it.next * it.gap) {
        const j = it.next, x = it.falls[j], r = it.r ?? 0.3;
        it.next += 1;
        const f = overlap(g.x, h, x - r, x + r);
        const k = Math.min(g.count, Math.round(g.count * f * it.kill));
        g.count -= k;
        g.stats.lostRocks += k;
        g.events.push({ t: 'rock', i: it.i, j, x, killed: k });
        checkLow(g);
        if (g.phase !== 'run') return;
      }
      if (it.next >= it.falls.length) it.done = true;
    } else if (it.type === 'hazard') {
      // the crowd crosses the hazard over `len` px; each step kills the share of the crowd over it
      if (g.dist >= it.at + (it.len ?? 60)) { it.done = true; g.events.push({ t: 'hazard_end', i: it.i }); continue; }
      const [a, b] = hazardSpan(it, g.t);
      const f = overlap(g.x, h, a, b);
      if (f > 0) {
        const k = lose(g, g.count * f * it.kill * ((g.speed * dt) / (it.len ?? 60)), 'lostHazard');
        if (k) g.events.push({ t: 'hazard', i: it.i, killed: k, kind: it.kind });
        checkLow(g);
      }
    } else if (it.type === 'horde') {
      const [a, b] = it.span ?? [-1, 1];
      if (overlap(g.x, h, a, b) <= 0) { it.done = true; g.events.push({ t: 'horde_miss', i: it.i }); carriedOff(g, it); continue; }
      it.done = true;
      g.phase = 'clash';
      g.clash = it;
      g.events.push({ t: 'clash', i: it.i, beasts: hordeCount(it.left), count: g.count });
    }
    if (g.phase !== 'run') return;
  }
}

/** Would the crowd, where it runs now, part round this maw? (the run, the bots and the play ask this alone) */
export const partsAt = (g, it) => Math.abs(g.x - it.x) <= SPLIT;

function fight(g, dt) {
  const it = g.clash, hd = it.left;
  // both sides fall at once: fast at first, ~1 s for an even fight, never slower than `clashMin` a second
  const rate = Math.max(g.level.clashMin ?? 24, Math.min(g.count, hd.hp) * 1.1);
  // the front rank takes the blows; its skills may make each one count for less (beast-skills.js taken)
  // a soldier of a higher tier strikes for its power (夯实门); a 丹门's batch falls twice as fast (`loose`, this clash only)
  const front = frontOf(it), k = (front ? takenBy(front) : 1) * powerOf(g);
  const swing = Math.min(rate * dt, hd.hp / k);
  const before = hordeCount(hd);
  hd.hp = Math.max(0, hd.hp - swing * k);
  const killed = before - hordeCount(hd);
  g.stats.beasts += killed;
  const extra = Math.min(g.loose, swing);
  g.loose = Math.max(0, g.loose - swing - extra);
  const lost = lose(g, (swing + extra) / powerOf(g), 'lostClash');
  if (front?.skills.length) {
    syncRanks(it);
    if (front.hp > 0) beastDoes(g, it, front, skillEvents('hit', front, { ...rankCtx(g, it, 0), dmg: swing * k }));
  }
  fallen(g, it);
  leaderNews(g, it);
  g.events.push({ t: 'clash_tick', i: g.clash.i, lost, killed, beasts: hordeCount(hd) });
  checkLow(g);
  if (g.phase === 'lost') return;
  if (hd.hp <= 1e-6) {
    g.events.push({ t: 'clash_end', i: g.clash.i, count: g.count });
    g.loose = 0; // the pill's batch that stood its first fight is as good as any
    g.clash = null;
    g.phase = 'run';
  }
}

/** Can the crowd strike the boss where it stands (a boss with `reach`: only from in front of it)? */
/** What the page draws of the end beast's weak moment and the 五行 road — read here so it never decides them itself: the
    heads across the road (蠪侄's, `null` for a beast of one head), and the element the last 五行门 taken feeds (in turn next). */
export const headsOf = (g) => (g.boss.weak?.kind === 'head' ? headsAcross(g.boss.weak) : null);
export const nextEl = (g) => (g.el == null ? null : FEEDS[g.el]);
export const inReach = (g) => g.boss.reach == null || Math.abs(g.x) <= g.boss.reach;
/** × on a soldier's blow at the boss now: its weak moment (games/kit/weak.js — 蠪侄 by the head the crowd stands under) and 相克. */
export function blowMul(g) {
  const bs = g.boss, w = bs.weakSt ? weakMul(bs.weakSt, bs.weak, headAt(bs.weak, g.x)) : 1;
  return w * keOf(g);
}

function bossFight(g, dt) {
  const bs = g.boss;
  if (bs.weakSt) for (const e of weakStep(bs.weakSt, bs.weak, dt, g.rand)) g.events.push({ t: 'weak', kind: bs.weak.kind, ...e });
  // soldiers charge the boss in a stream; each one that reaches it strikes once and is spent (a `hold` boss is only held off:
  // they strike nothing; out of its `reach` the crowd waits)
  if (inReach(g)) {
    bs.feed += Math.max(bs.feedMin ?? 10, g.count * (bs.feedRate ?? 0.7)) * dt;
    const plain = bs.hold ? 0 : bs.dmg * powerOf(g) * blowMul(g), d = plain * (g.charm?.mul ?? 1);
    const n = Math.min(g.count, Math.floor(bs.feed), d > 0 ? Math.ceil(bs.hp / d) : Infinity);
    if (n > 0) {
      bs.feed -= n;
      g.count -= n;
      bs.hp = Math.max(0, bs.hp - n * d);
      if (g.charm) { // what the charm itself struck, spent from its worth
        g.charm.left -= n * (d - plain);
        if (g.charm.left <= 0) { g.charm = null; g.events.push({ t: 'charm_end' }); }
      }
      const wasted = d <= 0 && !bs.hold;
      if (wasted) g.stats.wasted += n;
      g.events.push({ t: 'hit', n, dmg: n * d, hp: bs.hp, ...(wasted ? { wasted } : {}), ...(bs.hold ? { held: true } : {}) });
    }
  } else bs.feed = 0;
  if (bs.hp <= 0) return end(g, true);
  // the slam: warned `warnSec` ahead on the half the crowd stands in; step out of it
  bs.slamT -= dt;
  if (!bs.warn && bs.slamT <= bs.warnSec) {
    const moves = bs.moves ?? ['half'];
    const move = moves[bs.slams % moves.length];
    bs.slams += 1;
    bs.warn = { side: g.x < 0 ? 0 : 1, move, zones: slamZones(move, g.x) };
    g.events.push({ t: 'slam_warn', side: bs.warn.side, move, zones: bs.warn.zones, sec: bs.warnSec });
  }
  if (bs.slamT <= 0) {
    const f = Math.min(1, zonesHit(g.x, crowdHalf(g.count), bs.warn.zones));
    const k = lose(g, g.count * f * bs.slamKill * armourOf(g), 'lostSlam'); // a tier's armour takes part of the blow
    g.events.push({ t: 'slam', side: bs.warn.side, move: bs.warn.move, zones: bs.warn.zones, killed: k });
    bs.warn = null;
    bs.slamT = bs.slamEvery;
    checkLow(g);
    // a `hold` boss: a blow stood (any soldier left) is one fewer to stand — 相克 weighs it (水来土掩)
    if (bs.hold && g.phase === 'boss') {
      bs.held += keOf(g);
      bs.hp = Math.max(0, Math.round((bs.hold - bs.held) * 100) / 100);
      g.events.push({ t: 'held', held: bs.held, hold: bs.hold, by: keOf(g) });
      if (bs.hp <= 0) return end(g, true);
    }
    return;
  }
  checkLow(g);
}

/* ── 结印 at the end of the run ── */

/** A level's 结印 as the dock and the engine read it: the kit's `jieyin` with the level's ONE move (jieyin/cast.js; `open`: the
    save's gate, jieyin/offer.js) — null where the level offers none. */
export function jieyinOf(kit, level, open = () => true) {
  if (!level.jieyin || !kit.jieyin || level.boss.hold) return null; // a `hold` boss is stood, not struck
  return { ...kit.jieyin, ...level.jieyin, moves: level.jieyin.moves ?? castRows(kit.jieyin.moves, level, kit.jieyin.cast, open) };
}
/** What the dock shows (jieyin/helper.js `state`): offered on the clear run-in and in the fight, until the one cast flies;
    `soon` the ready card's moment, `jieyin.soon` px before the end beast. */
export function jieyinState(g) {
  const c = g.jieyin, left = Boolean(c?.moves.length) && g.casts < 1;
  const on = left && (g.phase === 'boss' || (g.phase === 'run' && g.items.every((it) => it.done)));
  return { on, soon: left && !on && (g.phase === 'run' || g.phase === 'clash') && g.boss.at - g.dist <= c.soon, ready: on, cool: 0, coolOf: 0, boss: null, leader: false };
}
/** A move made at the camera: true when it flew. Its charm lands on the soldiers (`mastery`: the 印谱's strength for the move). */
export function castJieyin(g, id) {
  if (!jieyinState(g).ready) return false;
  const c = g.jieyin, m = c.moves.find((x) => x.id === id) ?? c.moves[0];
  const does = spellDoes(m.id, { unit: c.share, K: c.mastery?.[m.id] > 0 ? c.mastery[m.id] : 1 });
  if (!does) return false;
  g.casts += 1;
  const fly = g.show ? (g.calm ? 0.2 : lookOf(m.id)?.fly ?? 0.5) : 0;
  g.landing = { at: g.t + fly, charm: { move: m.id, mul: c.mul, left: g.boss.hpMax * Math.min(c.cap, does.dmg) } };
  g.events.push({ t: 'spell', move: m.id, fly });
  if (!fly) landCharm(g);
  return true;
}
function landCharm(g) {
  if (!g.landing || g.landing.at > g.t) return;
  g.charm = g.landing.charm;
  g.landing = null;
  g.events.push({ t: 'charm', move: g.charm.move, mul: g.charm.mul });
}

/** A 头目's moments in the clash: it stands alone (`leader`), it falls (`leader_down`) — each once. */
function leaderNews(g, it) {
  if (!it.leader) return;
  const ld = leaderOf(it.left), alone = ld && hordeCount(it.left) === 1;
  if (alone && !it.leaderAlone) { it.leaderAlone = true; g.events.push({ t: 'leader', i: it.i, kind: ld.b, hp: ld.hp }); }
  if (!ld && !it.leaderDown) { it.leaderDown = true; g.stats.leaders += 1; g.events.push({ t: 'leader_down', i: it.i, kind: it.leader.beast }); }
}

/* ── the beasts' skills (beast-skills.js: what a skill does is the table's; what its events mean on this road is here) ── */

/** The rank the crowd strikes now: the front one (the last kind listed with beasts left). */
function frontOf(it) {
  if (!it.who?.length) return null;
  const left = hordeLeft(it.left);
  for (let j = left.length - 1; j >= 0; j -= 1) if (left[j].n > 0) return left[j].leader ? null : it.who.find((v) => v.kind === left[j].b) ?? null;
  return null;
}
/** Each rank's hp now, from the horde's pool (hordeLeft: the back line is the last to go). */
function syncRanks(it) {
  let hp = it.left.hp - (leaderOf(it.left)?.hp ?? 0); // the 头目 at the back holds its share first
  for (const v of it.who) {
    const u = rankUnits(it.left).find((x) => x.b === v.kind);
    v.max = u.n * u.p;
    v.hp = Math.max(0, Math.min(v.max, hp));
    hp -= v.hp;
  }
}
/** What a rank's hook sees: its horde's ranks, the crowd as the one tower (a file of it can be carried off, one at a time), in reach. */
const rankCtx = (g, it, dt) => ({ beasts: it.who, towers: [{ id: 'crowd', x: g.x, y: g.dist * PX, take: !g.carried.length && g.count > 1 }], dt, reach: true, fallen: [] });
/** A horde run round with soldiers in its claws: they are gone. */
function carriedOff(g, it) {
  for (const c of g.carried.filter((x) => x.i === it.i)) { g.stats.gone += c.n; g.events.push({ t: 'gone', i: it.i, n: c.n }); }
  g.carried = g.carried.filter((x) => x.i !== it.i);
}
/** A rank whose last beast just fell: its `die` hook, once. */
function fallen(g, it) {
  if (!it.who?.length) return;
  syncRanks(it);
  for (const v of it.who) if (v.hp <= 0 && !v.dead) { v.dead = true; if (v.skills.length) beastDoes(g, it, v, skillEvents('die', v, rankCtx(g, it, 0))); }
}
/** Every horde within REACH (or in the clash): its ranks with skills act. A rank aloft hangs over where the crowd was when it
    first came in reach — its mark (marksOf). */
function beastsAct(g, dt) {
  for (const it of g.items) {
    if (it.type !== 'horde' || !it.who?.length) continue;
    if (g.clash !== it && (it.done || it.at - g.dist > REACH)) continue;
    if (!it.met) {
      it.met = true;
      for (const v of it.who) v.x = fliesWith(v.skills) ? g.x : it.span ? (it.span[0] + it.span[1]) / 2 : 0;
      for (const v of it.who) if (v.skills.length) beastDoes(g, it, v, skillEvents('spawn', v, rankCtx(g, it, 0)));
    }
    syncRanks(it);
    for (const v of it.who) if (v.skills.length && v.hp > 0) beastDoes(g, it, v, skillEvents('tick', v, rankCtx(g, it, dt)));
  }
}
/** The spots beasts aloft hang over now ({ i, x, r }): step off before they stoop. */
export function marksOf(g) {
  const out = [];
  for (const it of g.items) {
    if (it.type !== 'horde' || !it.met || it.done || !it.who?.length) continue;
    for (const v of it.who) if (v.hp > 0 && paceOf(v).z > 0) out.push({ i: it.i, kind: v.kind, x: v.x, r: MARK });
  }
  return out;
}

/** What a skill's event means here (exhaustive over beast-skills.js DOES; tests/game-sadou-skills.test.mjs holds it). */
export const BEAST_DOES = {
  say(g, it, v, e) { g.stats.skills += 1; g.events.push({ t: 'skill', skill: e.skill, i: it.i, kind: v.kind }); },
  /** It lies down in the clash: the blows count for less a while (the table's `taken`). */
  sleep(g, it, v, e) { g.stats.slept += 1; g.events.push({ t: 'sleep', i: it.i, kind: v.kind, sec: e.for }); },
  /** The pack slips round: `share` of what is left of it (in `n` files) comes at the crowd on the open lane, at the same place
      — run round a lane horde and still meet it; a horde across the road takes them in. Called beasts start no skill. */
  flank(g, it, v, e) {
    const u = rankUnits(it.left).find((x) => x.b === e.kind);
    const left = hordeLeft(it.left).find((x) => x.b === e.kind && !x.leader)?.n ?? 0;
    const n = Math.max(1, Math.round(left * e.share));
    if (!u || !left) return;
    if (!it.span) {
      u.n += n;
      it.left.hp += n * u.p;
      g.stats.flanked += n;
      g.events.push({ t: 'flank', i: it.i, to: it.i, kind: e.kind, n, files: e.n });
      return;
    }
    const [a, b] = it.span, span = a <= -0.99 ? [b, 1] : [-1, a];
    const pack = { type: 'horde', at: it.at, beasts: [[e.kind, n]], span, called: true, i: g.items.length, done: false, next: 0 };
    pack.left = horde(g.kit, pack);
    pack.who = [];
    g.items.push(pack);
    g.stats.flanked += n;
    g.events.push({ t: 'flank', i: it.i, to: pack.i, kind: e.kind, n, files: e.n, span });
  },
  /** It stoops on its mark: a crowd whose middle stands on it cannot steer `for` s (it runs on where it stands); stepped off,
      nothing (the middle, not the edge: a big crowd can never clear a spot by its edge). */
  still(g, it, v, e) {
    const hit = Math.abs(g.x - v.x) < MARK;
    if (hit) { g.stillT = Math.max(g.stillT, e.for); g.stats.stilled += 1; }
    g.events.push({ t: 'still', i: it.i, kind: v.kind, x: v.x, hit, sec: e.for });
  },
  /** It swoops and carries a file of the crowd off (TAKE of it, one file at a time): struck hard, fallen, or its time up, it
      lets them go (back in the crowd); the crowd that runs round it loses them (carriedOff). */
  snatch(g, it, v) {
    const n = Math.max(1, Math.min(g.count - 1, Math.round(g.count * TAKE)));
    g.count -= n;
    g.carried.push({ by: v.id, i: it.i, n });
    g.stats.snatched += n;
    g.events.push({ t: 'snatch', i: it.i, kind: v.kind, n, x: v.x });
    checkLow(g);
  },
  /** It lets them go: back in the crowd. On a `rescue` level (Galaga): struck down or struck hard (beast-skills.js letGo,
      `rescued`), they come back a tier up and lift the crowd with them; let it keep them till its time is up, they are gone. */
  drop(g, it, v, e) {
    const c = g.carried.find((x) => x.by === v.id);
    if (!c) return;
    g.carried = g.carried.filter((x) => x !== c);
    if (g.level.rescue && !e?.rescued) { g.stats.gone += c.n; g.events.push({ t: 'gone', i: it.i, n: c.n }); return; }
    g.count += c.n;
    g.peak = Math.max(g.peak, g.count);
    const up = Boolean(g.level.rescue) && g.tier < tiersOf(g.kit).length - 1;
    if (g.level.rescue) { g.stats.rescued += c.n; if (up) g.tier += 1; }
    g.events.push({ t: g.level.rescue ? 'rescue' : 'drop', i: it.i, kind: v.kind, n: c.n, ...(g.level.rescue ? { tier: g.tier, up } : {}) });
  },
  // no beast of this road mends or comes in two heads (大穰 · 双龙 are not in its rows: a clash here is over in about a second,
  // too short for 当康 to mend anything — games proposal, sadou-proposals.md)
  heal() {},
  twin() {},
  revive() {},
};

function beastDoes(g, it, v, events) {
  for (const e of events) BEAST_DOES[e.do](g, it, v, e);
}

export function step(g, dt) {
  if (g.phase === 'won' || g.phase === 'lost') return g;
  g.t += dt;
  landCharm(g);
  g.stillT = Math.max(0, g.stillT - dt);
  moveX(g, dt);
  beastsAct(g, dt);
  if (g.phase === 'run') {
    g.dist += g.speed * dt;
    if (g.dist >= g.boss.at) {
      g.dist = g.boss.at;
      g.phase = 'boss';
      g.events.push({ t: 'boss', hp: g.boss.hp, count: g.count });
    } else runItems(g, dt);
  } else if (g.phase === 'clash') fight(g, dt);
  else if (g.phase === 'boss') bossFight(g, dt);
  return g;
}

// ---------------------------------------------------------------- bots (the level's balance tests play these)

const ahead = (g, type, range) => g.items.find((it) => !it.done && it.type === type && it.at >= g.dist - 1 && it.at - g.dist < range);
const lim = (g) => 1 - crowdHalf(g.count) * 0.8;

/** The x where the crowd is least under `zones` (ties: the nearest to `near`, where it runs now by default). */
export function safeX(g, zones, worst = false, near = g.x) {
  const h = crowdHalf(g.count), L = lim(g);
  const xs = [g.x, -L, L, 0, Math.max(-L, Math.min(L, near))];
  for (const [a, b] of zones) xs.push(a - h - 0.05, b + h + 0.05);
  const ok = xs.filter((v) => v >= -L && v <= L);
  const cost = (v) => (worst ? -1 : 1) * zonesHit(v, h, zones) + Math.abs(v - near) * 1e-3;
  return ok.sort((p, q) => cost(p) - cost(q))[0];
}

/** Where a hand that reads the 大妖's weak moment wants to stand (games/kit/weak.js): under the true head — the next one as soon
    as it shakes; in front of a crying one (its face screwing up is the cue), back out of its `reach` between cries. None to
    read: where it stands. */
export function weakX(g) {
  const bs = g.boss, st = bs.weakSt, L = lim(g);
  if (!st) return g.x;
  // the next head shook: cross over just before it turns true (a crossing takes about this long), not while this one still counts
  if (st.kind === 'head') return Math.max(-L, Math.min(L, headsAcross(bs.weak)[st.next != null && st.t <= CROSS ? st.next : st.head]));
  if (st.on || st.tell || bs.reach == null) return 0;
  const out = Math.min(L, bs.reach + crowdHalf(g.count) * 0.2 + 0.08);
  return g.x < 0 ? -out : out;
}
/** Seconds a hand allows to cross to the next true head before it turns (steering and a look). */
const CROSS = 0.8;
/** A hand that reads the 大妖: off a warned slam first, as near its weak spot as that allows. */
const bossX = (g) => (g.boss.warn ? safeX(g, g.boss.warn.zones, false, weakX(g)) : weakX(g));

/** The x that keeps the crowd off a hazard's span (or the nearer side of it). */
function dodge_(g, hz) {
  return safeX(g, [hazardSpan(hz, g.t + (hz.at - g.dist) / g.speed)]);
}

/** The next rock still to fall within `range` px: { it, j, zone }. */
function rockAhead(g, range) {
  for (const it of g.items) {
    if (it.done || it.type !== 'rocks') continue;
    const j = it.next, land = it.at + j * it.gap;
    if (j < it.falls.length && land - g.dist < range) return { it, j, zone: [it.falls[j] - (it.r ?? 0.3), it.falls[j] + (it.r ?? 0.3)] };
  }
  return null;
}

/** The next 拦路头目 within `range` px. */
const mawAhead = (g, range) => ahead(g, 'maw', range);

/** The side to take at a gate pair as it will stand when the crowd reaches it (`shown`: as it stands now). */
function gateSide(g, it, best, shown = false) {
  const val = (gate) => worthAfter(g, gate);
  const [l, r] = gatesAt(it, shown ? g.dist : it.at).map(val);
  return best ? (l >= r ? -0.5 : 0.5) : (l <= r ? -0.5 : 0.5);
}

/** A horde on one lane: run through it (and take the gate behind it on that side) or round it (the other gate)? */
function lanePlan(g, hd) {
  const [a, b] = hd.span;
  const through = Math.max(0, g.count - hd.left.hp);
  // another horde at the same place (a pack slipped round to the open lane) is met by going round
  const other = g.items.find((it) => it !== hd && !it.done && it.type === 'horde' && it.at === hd.at);
  const round = Math.max(0, g.count - (other ? other.left.hp : 0));
  const side = a + b > 0 ? 1 : 0;
  const gt = g.items.find((it) => !it.done && it.type === 'gates' && it.at > hd.at && it.at - hd.at < 900);
  const val = (n, s) => worthAfter(g, gt && gatesAt(gt, gt.at)[s], n);
  const goThrough = val(through, side) > val(round, 1 - side);
  const h = crowdHalf(g.count), L = lim(g);
  const roundX = side ? Math.max(-L, a - h - 0.05) : Math.min(L, b + h + 0.05);
  return { through: goThrough, x: goThrough ? (a + b) / 2 : roundX, round: roundX };
}
/** The x nearest where the crowd runs whose middle is off every mark (a lane horde's side kept when it can be). */
function offMarks(g, marks) {
  const L = lim(g), off = (x) => marks.every((m) => Math.abs(x - m.x) >= m.r + 0.04);
  if (off(g.x)) return g.x;
  const xs = marks.flatMap((m) => [m.x - m.r - 0.06, m.x + m.r + 0.06]).filter((x) => x >= -L && x <= L && off(x));
  return xs.sort((a, b) => Math.abs(a - g.x) - Math.abs(b - g.x))[0] ?? g.x;
}
const laneHorde = (g, range) => g.items.find((it) => !it.done && it.type === 'horde' && it.span && it.at - g.dist < range && it.at >= g.dist - 1);

export const BOTS = {
  /** Takes the better gate, steps off hazards and falling rocks, grabs beans, plays a lane horde right, dodges the slam. */
  good(g) {
    if (g.phase === 'boss') return bossX(g);
    const hz = ahead(g, 'hazard', 220) ?? g.items.find((it) => !it.done && it.type === 'hazard' && g.dist >= it.at);
    if (hz) return dodge_(g, hz);
    const rk = rockAhead(g, 240);
    if (rk) return safeX(g, [rk.zone]);
    const mw = mawAhead(g, 300);
    if (mw) return mw.x;
    const mk = marksOf(g);
    if (mk.length) return offMarks(g, mk);
    const ln = laneHorde(g, 420);
    if (ln) return lanePlan(g, ln).x;
    const gt = ahead(g, 'gates', 420);
    if (gt) return gateSide(g, gt, true);
    const bn = ahead(g, 'beans', 260);
    if (bn) return bn.x;
    return g.x;
  },
  /** Takes the worse gate and walks into everything. */
  bad(g) {
    if (g.phase === 'boss') return g.boss.warn ? safeX(g, g.boss.warn.zones, true) : g.x;
    const gt = ahead(g, 'gates', 420);
    if (gt) return gateSide(g, gt, false);
    const rk = rockAhead(g, 240);
    if (rk) return (rk.zone[0] + rk.zone[1]) / 2;
    const hz = ahead(g, 'hazard', 220);
    if (hz) { const [a, b] = hazardSpan(hz, g.t); return (a + b) / 2; }
    return g.x;
  },
  /** Takes the better gate but walks into hazards and stands under the slam. */
  careless(g) {
    if (g.phase === 'boss') return g.x;
    const gt = ahead(g, 'gates', 420);
    return gt ? gateSide(g, gt, true) : g.x;
  },
  /** Never steers: runs the middle of the road (every gate's right half, by the x ≥ 0 rule). */
  idle() { return 0; },
};

/** A tiny seeded RNG (mulberry32 over a string hash) for the human-like bot. */
export function seeded(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A first-time human (the coordinator's lesson from 守墙关 10-20: a level tuned by perfect bots was too hard for
 * Hanli): sees things late and reacts ~`react` s after, picks the worse gate `wrong` of the time (and reads a flipping
 * pair as it stands NOW, not as it will land), steps off a hazard, a falling rock or a beast's mark (or lines up with a maw) only `dodge` of the time, plays a
 * lane horde wrong `wrong` of the time, goes for beans `beans` of the time, sidesteps the boss's slam `slam` of the
 * time, and never lands exactly where meant.
 */
export function humanBot(seed, { react = 0.4, wrong = 0.2, dodge = 0.65, beans = 0.5, slam = 0.5, aim = 0.12, read = 0.6, rescue = null, el = null } = {}) {
  const r = seeded(`human|${seed}`);
  const plan = new Map();         // item index (or 'slam'+n) → this player's decision, made once
  const once = (k, f) => { if (!plan.has(k)) plan.set(k, f()); return plan.get(k); };
  const hist = [];
  let slams = 0, warned = false, cue = '', cues = 0;
  const wants = (g) => {
    if (g.phase === 'boss') {
      // the weak moment: each cue (a head shakes, a face screws up, a cry ends) read `read` of the time
      const st = g.boss.weakSt, sig = st ? (st.kind === 'head' ? `${st.head}|${st.next}` : `${st.on}|${st.tell}`) : '';
      if (sig !== cue) { cue = sig; cues += 1; }
      const reads = st && once(`weak${cues}`, () => r() < read);
      if (!g.boss.warn) return reads ? weakX(g) : null;
      return once(`slam${slams}`, () => r() < slam) ? safeX(g, g.boss.warn.zones, false, reads ? weakX(g) : g.x) : null;
    }
    const hz = ahead(g, 'hazard', 200);
    if (hz && once(hz.i, () => r() < dodge)) return dodge_(g, hz);
    const rk = rockAhead(g, 220);
    if (rk && once(`${rk.it.i}.${rk.j}`, () => r() < dodge)) return safeX(g, [rk.zone]);
    const mw = mawAhead(g, 320); // lines up to part round it `dodge` of the time, never exactly
    if (mw && once(mw.i, () => r() < dodge)) return mw.x + once(`aim${mw.i}`, () => (r() - 0.5) * 2 * aim);
    const mk = marksOf(g).find((m) => once(`mark${m.i}.${m.kind}`, () => r() < dodge));
    if (mk) return offMarks(g, [mk]);
    const ln = laneHorde(g, 360);
    if (ln) {
      // `rescue` (a measure, not a player): true goes into the horde that holds soldiers, false runs round it
      if (rescue != null && g.carried.some((c) => c.i === ln.i)) return rescue ? (ln.span[0] + ln.span[1]) / 2 : lanePlan(g, ln).round;
      const right = once(`lane${ln.i}`, () => r() >= wrong);
      const p = lanePlan(g, ln);
      return right === p.through ? (ln.span[0] + ln.span[1]) / 2 : p.round;
    }
    const gt = ahead(g, 'gates', 380);
    const lastEl = gt && el && g.level.ke && !g.items.some((it) => it.type === 'gates' && it.at > gt.at && gatesAt(it, it.at).some((x) => x?.el));
    if (lastEl) {
      // `el` (a measure, not a player): at the last 五行门 pair (the element the end beast meets), 'right' takes the face that best
      // overcomes it, 'wrong' the worst; every other gate as the hand would
      const root = g.kit.beasts[g.level.boss.beast]?.root;
      const k = gatesAt(gt, g.dist).map((x) => (x?.el && inTurn(g, x.el) ? clash(x.el, root) : 1));
      if (k[0] !== k[1]) return (el === 'right') === (k[0] > k[1]) ? -0.5 : 0.5;
    }
    if (gt) {
      const right = once(gt.i, () => r() >= wrong), off = once(`aim${gt.i}`, () => (r() - 0.5) * 2 * aim);
      return gateSide(g, gt, right, true) + off;
    }
    const bn = ahead(g, 'beans', 240);
    if (bn && once(bn.i, () => r() < beans)) return bn.x;
    return null;
  };
  return (g) => {
    if (Boolean(g.boss.warn) !== warned) { warned = Boolean(g.boss.warn); if (warned) slams += 1; }
    const w = wants(g);
    hist.push([g.t, w]);
    while (hist.length > 1 && hist[1][0] <= g.t - react) hist.shift();
    const seen = hist[0][0] <= g.t - react ? hist[0][1] : null;
    return seen ?? g.target;
  };
}

/** Plays a whole level with a bot, headless. `casts`: a player at the camera, his one seal made this many seconds after it is
    offered (none by default: a level is measured without 结印). */
export function sim(kit, level, bot, { seed = 'sim', dt = 1 / 30, maxSec = 300, casts = null } = {}) {
  const g = newGame(kit, level, { seed });
  let ended = null, offered = null;
  while (g.t < maxSec && !ended) {
    steer(g, bot(g));
    if (casts != null && jieyinState(g).ready) { offered ??= g.t; if (g.t - offered >= casts) castJieyin(g); }
    step(g, dt);
    for (const e of g.events) if (e.t === 'end') ended = e;
    g.events.length = 0;
  }
  return { won: Boolean(ended?.won), stars: ended?.stars ?? 0, left: g.count, peak: g.peak, sec: g.t, stats: g.stats, phase: g.phase, bossHp: g.boss.hp };
}
