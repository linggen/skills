// core.js — 守墙关 (wall defense), the engine: pure, seeded, no DOM, no Phaser — the play (shouqiang.min.mjs) draws
// what this holds, and tests/game-shouqiang.test.mjs runs it headless with bots. Every number comes from the level
// file (worlds/jiuding/levels/shouqiang.json): beasts, the heroes' base shots, the cards.
//
// The board is 540×960, y down. Beasts come down from above the top edge to the wall's face (`wallY`), stop there and
// bite the wall. The wall's SHAPES (phase 2 of the 守墙关 rebuild, 2026-12-12), each a level's data, decided here alone:
//   - two sections (`sections: 2`, or `split: "boss"`: it splits where the 大妖 first strikes it — 黑松岭's 土墙 「从当中裂成了
//     两半」): each half holds its share and is bitten where the beast stands; either half down, the wall is down (wallDown);
//   - from behind (a wave group's lane `"back"`): the beast comes up from below the heroes and bites the wall from its back — the
//     heroes turn round to it (`g.at.back` is the hand they shoot from; it is the nearest the wall of all, so shot first);
//   - climbing from below (`view: "up"`): the engine is the same, the play draws the board turned (tools/shouqiang/src/play.js Y);
//   - a plank (`plank`: 孙二狗's 松木板 at 沂水): a low wall standing from the start, that slides back once when first struck. 小满 (on the wall) casts his main attack — the line picked at the opening: flying swords, the 火符 or
// the 雷符 — and, with cards, more; 银月 beside him spits a spirit bolt. Phases: lead (the lead-in lines) → pick (the
// OPENING: 小满's main attack, Hanli 10-20 「可否上来先选一个基础攻击?」) → count (3-2-1) → wave → pick (the game waits
// for a card) → count → wave … → won | lost. The game never waits for a "start wave" tap; only a pick waits. A level
// marked `"opening": false` (the 药园) has no opening: lead (its lead-in and 3-2-1) → wave, 小满 on swords.
//
// What happened in a step is pushed to `g.events` (the play drains it): spawn, hit, kill, boom, chain, strike, howl,
// wail, roar, cast, fade, wall, wave, clear, offer, boss, low, won, lost — and a beast's skills' (skill, sleep, heal, still,
// snatch, drop, revive, flank; BEAST SKILLS below).
//
// LANE MODE (levels 2–5, the 药园 at night; Hanli 10-20: 「植物大战僵尸方向好, 策略更多」「第一关没有"植物", 后面可以布置
// 植物」): a level with a `grid` is played in lanes. The field is `grid.cols` vertical lanes; beasts walk straight down
// their lane; the player spends 灵气 (`g.ling`) to place talismans (`units`) on the grid's cells in front of the wall —
// a shooter fires up its lane, the 聚灵阵 makes 灵气 orbs, the 土墙符 blocks, the 寒符 slows, the 雷符 bursts once. A beast
// meets the first talisman in its lane and chews it (狰 leaps the first one, 鬿雀 flies over all). 小满 and 银月 only
// guard the wall's foot (`guard` px above its face). Nothing hits above the range line here either. Logic knows
// lanes and distance only: the play lays the same field out in portrait or landscape. Lane-mode events: place, orb,
// collect, chew, unitDie, leap, bomb, shot, huge.

import { COUNTER, REFERENCE_UNIT, overcomes, spellOf, spellOn, struck } from '../jieyin/spellbook.js';
import { FAMILY } from '../../wuxing.js';
import { activeOf, fliesWith, paceOf, pair, skillEvents, skillsAt, takenBy, twinOf, wardsOff, weakTo } from '../beast-skills.js';
export { skillName } from '../beast-skills.js'; // the play's bubble names a skill by the table
export const W = 540, H = 960;
export const HERO = { x: 270, y: 846 };
export const FOX = { x: 188, y: 868 };
/** 小满's raised hand: his hovering sword waits there, tip up-field, and the volleys launch from it (Hanli 10-20:
 *  「小满手上的剑, 不要剑锋对着自己」 — no blade, painted or flying, ever points at him). */
export const HAND = { x: HERO.x + 40, y: HERO.y - 104 };
/** Where the two stand on a level: HERO · FOX · HAND, or a level's own (`stand: { hero: [x, y], side: [x, y] }` — 抬鹿下山's
 *  小满 and 老周 either side of the 门板, so the stag on it is seen, 2026-10-22). The shots leave from here. */
export function standOf(level) {
  const [hx, hy] = level.stand?.hero ?? [HERO.x, HERO.y], [fx, fy] = level.stand?.side ?? [FOX.x, FOX.y];
  // `back`: the hand he turns round with to one come from behind (the wall's shapes) — low, at his side, so no sword crosses him
  return { hero: { x: hx, y: hy }, fox: { x: fx, y: fy }, hand: { x: hx + HAND.x - HERO.x, y: hy + HAND.y - HERO.y }, back: { x: hx - 36, y: hy + 14 } };
}
/** A `paths` track's x at height `y`: a number is a straight track; `[[x, y], …]` a painted one the beast follows down
 *  (抬鹿下山's two trails either side of the 溪, 2026-10-22). */
export function pathX(p, y) {
  if (typeof p === 'number') return p;
  let i = 0;
  while (i < p.length - 2 && y > p[i + 1][1]) i += 1;
  const [x0, y0] = p[i], [x1, y1] = p[i + 1], k = Math.max(0, Math.min(1, (y - y0) / (y1 - y0 || 1)));
  return x0 + (x1 - x0) * k;
}
const STEP = 1 / 60;

/** Each blow's element (wuxing.js FAMILY, the one place: by its family), by the kind `hurt` is told: what a beast's skill weighs it by (beast-skills.js
    `taken` — 犰狳's 金克木, 蛫's 御火, the 火蛇's 火身). 剑 is metal, 火 and the ground it burns fire, 寒 water; the 五样 cards'
    (金刃 · 木藤 · 土墙) are hit by their family, which is their element: each card row names its spell (the kit's `spell`, read by
    spellOfCard — tests/game-shouqiang.test.mjs holds the family to the spell's element). 雷 and 银月's are of none, and a 结印
    spell weighs 相克 by the beast's root instead (spellMul) — never both. 守家's talismans name theirs the same way (shoulu/core.js ELEMENT). */
export const ELEMENT = { sword: FAMILY.jian, fire: FAMILY.huo, ground: FAMILY.huo, frost: FAMILY.han, jin: FAMILY.jin, mu: FAMILY.mu, tu: FAMILY.tu };
/** A 五样 card's spell (its numbers and its look are the spellbook's): the kit row's `spell`. */
const spellOfCard = (g, id) => spellOf(card(g, id).spell);

/** A string seed → a small fast generator (games/seeded.js's, kept here so the bundle needs nothing else). */
export function rng(seed) {
  let a = 2166136261 >>> 0;
  for (const ch of String(seed)) a = Math.imul(a ^ ch.codePointAt(0), 16777619) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const at = (arr, lv) => (Array.isArray(arr) ? arr[Math.min(lv, arr.length) - 1] : arr);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** A new game on `level` (a row of levels/shouqiang.json), with that file's `kit` (beasts, hero, cards). */
export function newGame(kit, level, { seed = 'x' } = {}) {
  return {
    kit, level, rnd: rng(seed), t: 0, phase: 'lead', timer: level.leadSec ?? 5,
    wave: 0, waves: level.waves.length, wall: level.wall, wallMax: level.wall,
    beasts: [], shots: [], grounds: [], spawns: [], nextId: 1,
    skills: { ...(level.start ?? {}) }, cool: { sword: 0.4, fox: 0.8, jieyin: 0 }, focus: null, offer: null, mound: plankOf(level),
    sections: level.sections ? sectionsOf(level.wall, level.sections) : null, // the wall in halves (wallDown)
    still: {}, taken: null, fallen: [], flanks: [], // the beasts' skills on the defenders: a hero standing idle (s), 小满's 符 carried off, a twin down, a 合围 on its way
    opening: openingOf(kit, level), main: null,
    kills: 0, low: false, events: [],
    casts: {}, jieyinWhen: level.jieyinWhen ?? null, // 结印's spells cast, by move id (castJieyin); a dev's `when`
    beastKit: beastsOf(kit, level), at: standOf(level),
    ...(level.grid ? laneState(kit, level) : {}),
  };
}

/** The kind a level's 头目 is dealt under in its waves: `[LEADER, 1, 1, delay]` (兽潮's finale, rules/shouchao.mjs). */
export const LEADER = 'leader';
/** The beast kinds a level's waves send, a 头目 (`LEADER`) read as the beast it is (`level.leader.kind`) — what a reader of a row's
    beasts wants (the 图谱's own walk, tupu-catalog.js beastsOf, does the same). */
export const waveKinds = (level) => [...new Set(level.waves.flat().map(([k]) => (k === LEADER ? level.leader?.kind : k)).filter(Boolean))];

/** A level's 头目 (`level.leader` { kind, hp, threat }: a beast of his 回 and the shares of the 大妖's health and bite —
    set once, in the task row `shouchao.leader`): the 大妖 row `kit.leader.like` made smaller (its `scale`, no wail), drawn
    as `kind`, named `kit.leader.name`. It is a `boss` — 结印 is offered against it as against the 大妖. */
function leaderRow(kit, spec, beasts = kit.beasts) {
  const c = kit.leader, { wail, ...like } = beasts[c.like], base = beasts[spec.kind] ?? like;
  return { ...like, sprite: base.sprite ?? spec.kind, root: base.root ?? like.root, name: c.name, leader: true,
    hp: Math.round(like.hp * spec.hp), bite: Math.round(like.bite * spec.threat), size: Math.round(like.size * c.scale), r: Math.round(like.r * c.scale),
    ...(like.chew != null ? { chew: Math.round(like.chew * spec.threat) } : {}) }; // a 药园 level's: its lane row, its chew at the threat's share
}

/** The beasts' stats for a level: the kit's, with each lane-mode override (`kit.laneBeasts`) merged on a lane level, and
    the level's 头目 (`level.leader`) among them. Each row's `open`: the skills it has on this level (beast-skills.js skillsAt,
    by the level's `realmPhase` — the levels table's realm, written back by tools/levels-table.mjs). */
export function beastsOf(kit, level) {
  const beasts = Object.fromEntries(Object.entries(kit.beasts).filter(([k]) => !k.startsWith('_'))
    .map(([k, b]) => [k, level.grid ? { ...b, ...(kit.laneBeasts?.[k] ?? {}) } : b]));
  const all = level.leader ? { ...beasts, [LEADER]: leaderRow(kit, level.leader, beasts) } : beasts;
  return Object.fromEntries(Object.entries(all).map(([k, b]) => [k, { ...b, open: skillsAt(b, level.realmPhase) }]));
}

/** The opening's lines (小满's main attack to pick before wave 1), or null: a lane level, or one marked `opening: false`.
    A level that names its `cards` (a story level's realm phase: 剑 · 火 in 小成, + 寒 in 中成, + 雷 in 大成; 银月's always) opens only
    the lines whose first card is among them — the same list `open` reads, so no line leaks in by the opening. */
export function openingOf(kit, level) {
  if (level.grid || level.opening === false || !kit.opening?.lines?.length) return null;
  const only = level.cards ? new Set(level.cards.map((c) => c.id)) : null;
  const lines = only ? kit.opening.lines.filter((l) => !l.gives || only.has(l.gives)) : kit.opening.lines;
  return lines.length ? lines : null;
}

/** True while the opening pick is still to come or up (nothing has been chosen yet). */
export const opening = (g) => Boolean(g.opening && !g.main);

const lv = (g, id) => g.skills[id] ?? 0;
const card = (g, id) => g.kit.cards.find((c) => c.id === id);
/** A card as this level shows it: the kit's card, with the level's own name, line and icon laid over (a story level's
    `cards` — 守白菜: the 剑阵 line is 阿禾's 竹竿). The numbers are always the kit's. */
export function cardOf(g, id) {
  const base = card(g, id) ?? g.kit.unitCards?.find((c) => c.id === id) ?? g.kit.opening?.lines.find((c) => c.id === id);
  const own = g.level.cards?.find((c) => c.id === id);
  return base && own ? { ...base, ...own } : base;
}
const emit = (g, e) => { g.events.push(e); };

// ---- waves -------------------------------------------------------------------------------------------------------

function startWave(g) {
  g.phase = 'wave';
  // `difficulty` (the level's one knob, 1 = as tuned) scales every wave's beast count and hp — never the boss count.
  const k = g.level.difficulty ?? 1, mul = waveMul(g, g.wave) * k;
  g.spawns = g.level.waves[g.wave].flatMap(([kind, n, gap, delay, lane]) =>
    Array.from({ length: g.beastKit[kind].boss ? n : Math.max(1, Math.round(n * k)) }, (_, i) => ({ kind, at: g.t + delay + i * gap, mul, lane })));
  g.wave += 1;
  if (g.level.huge?.includes(g.wave)) emit(g, { t: 'huge', n: g.wave });
  emit(g, { t: 'wave', n: g.wave, of: g.waves });
}

/** The beasts' hp × for wave `i` (0-based): hpMul grown by `growth` a wave. */
const waveMul = (g, i) => (g.level.hpMul ?? 1) * (1 + (g.level.growth ?? 0) * i);

function spawn(g, { kind, mul, lane }, near, { twin = false } = {}) {
  const b = g.beastKit[kind];
  // `paths` (a story level's tracks, 抬鹿下山's two down to the 门板): a beast comes down one of them, a little either side —
  // its group's `lane` where it names one (an index into `paths`, or a list to draw from: 分开走's two trails taken in turn,
  // a herd down one alley of the 药园), else any. A group whose lane is BACK comes up from below the board's foot, behind the
  // heroes, anywhere across it (moveBehind; the wall's shapes, above).
  const behind = !near && !g.grid && lane === BACK;
  const P = behind ? null : g.level.paths, track = !g.grid && P?.length && lane != null ? (Array.isArray(lane) ? lane[Math.floor(g.rnd() * lane.length)] : lane) : null;
  const path = near ? near.path : P?.length ? P[track ?? Math.floor(g.rnd() * P.length)] : null;
  let off = !near && path != null ? (g.rnd() - 0.5) * 50 : 0;
  let x = near ? Math.max(60, Math.min(W - 60, near.x + (g.rnd() - 0.5) * 140)) : path != null ? 0 : behind ? besideHeroes(g.rnd()) : 70 + g.rnd() * (W - 140);
  let y = near ? near.y + 20 : behind ? H + 30 + g.rnd() * 30 : -40 - g.rnd() * 30;
  if (path != null) { if (near) off = x - pathX(path, y); else x = Math.max(60, Math.min(W - 60, pathX(path, y) + off)); }
  let col = null;
  if (g.grid) {
    // A lane: the wave's own, else drawn; a wail's calls go to the lanes either side of the caller.
    col = near ? clampCol(g, near.col + (g.rnd() < 0.5 ? -1 : 1)) : Array.isArray(lane) ? lane[Math.floor(g.rnd() * lane.length)] : lane ?? pickLane(g);
    x = laneX(g, col);
    y = near ? near.y : (g.level.spawnY ?? -40) - g.rnd() * 20;
  }
  // A 大妖's hp: the level's hpMul and difficulty, × its own `bossHp` (兽潮's small first 大妖, games/shouqiang/tide.js); its
  // crawl in reach × `bossSpeed` (窄坡's 合窳 must reach the wall it splits — a pace, not hp, so the load is unchanged).
  const hp = Math.round(b.hp * (b.boss ? (g.level.hpMul ?? 1) * (g.level.difficulty ?? 1) * (g.level.bossHp ?? 1) : mul));
  const pace = b.boss ? g.level.bossSpeed ?? 1 : 1;
  const beast = { id: g.nextId++, kind, x, y, col, path, off, hp, max: hp, leapt: false, leap: null,
    speed: b.speed * pace * (0.9 + g.rnd() * 0.2), r: b.r,
    fly: Boolean(b.fly) || fliesWith(b.open), boss: Boolean(b.boss), back: behind, slow: 0, slowT: 0, freezeT: 0, stunT: 0, burnT: 0, burn: 0,
    wailT: 0, wailIn: b.wail?.every ?? 0, atWall: false, sway: g.rnd() * 6.28, hitBy: new Set(),
    skills: activeOf(b.open), sk: {}, called: Boolean(near) };
  g.beasts.push(beast);
  emit(g, { t: 'spawn', id: beast.id, kind, ...(behind ? { back: true } : {}) });
  if (beast.boss && !twin) emit(g, { t: 'boss', id: beast.id });
  // one off the road (never one called up by a wail or a skill) starts its skills
  if (!near) beastDoes(g, beast, skillEvents('spawn', beast, skillCtx(g, beast, 0)));
  return beast;
}

/** A wave group's lane that brings it from behind the heroes (level data: `[kind, n, gap, delay, "back"]`). */
export const BACK = 'back';
/** Where a beast from behind stops and bites: a little below the lower of the two who stand there. */
/** Where one from behind comes up: beside the two, never under them (小满 at x 270, 银月 at 188 would hide it) — one draw. */
const besideHeroes = (u) => (u < 0.35 ? 50 + (u / 0.35) * 80 : 330 + ((u - 0.35) / 0.65) * 160);
export const backY = (g) => Math.max(g.at.hero.y, g.at.fox.y) + 30;
function runSpawns(g) {
  while (g.spawns.length && g.spawns[0].at <= g.t) spawn(g, g.spawns.shift());
  g.spawns.sort((a, b) => a.at - b.at);
}

// ---- damage ------------------------------------------------------------------------------------------------------

/** Hurt one beast; `kind` is sword | fire | frost | thunder | fox | howl | ground (armour reads it). */
export function hurt(g, b, dmg, kind, extra = {}) { // `extra.el`: a 合成 card's blow, of its spell's element
  if (!inReach(g, b)) return 0;
  const k = g.beastKit[b.kind];
  const fixedSeal = kind === 'spell' && g.level.tideSeal && k.spellShare;
  let d = dmg * (fixedSeal ? 1 : k.armor?.[kind] ?? 1);
  if (b.freezeT > 0 && !fixedSeal) d *= at(card(g, 'han-freeze').takes, lv(g, 'han-freeze')) ?? 1;
  if (b.wailT > 0 && !fixedSeal) d *= k.wail.takes;
  if (b.rootT > 0 && !fixedSeal) d *= at(card(g, 'mu-teng').takes, lv(g, 'mu-teng')) ?? 1; // 木藤: 「缠住了，才轮得到别的」
  if (!fixedSeal) d *= takenBy(b, kind === 'spell' ? null : extra.el ?? ELEMENT[kind] ?? null);
  d = Math.max(0, Math.round(d));
  if (!d) return 0;
  b.hp -= d;
  emit(g, { t: 'hit', id: b.id, x: b.x, y: b.y, dmg: d, kind, big: d >= 60 || extra.big, weak: (k.armor?.[kind] ?? 1) < 1 });
  if (b.hp <= 0) kill(g, b);
  else beastDoes(g, b, skillEvents('hit', b, { ...skillCtx(g, b, 0), dmg: d }));
  return d;
}

function kill(g, b) {
  g.kills += 1;
  emit(g, { t: 'kill', id: b.id, kind: b.kind, x: b.x, y: b.y, boss: b.boss });
  beastDoes(g, b, skillEvents('die', b, skillCtx(g, b, 0)));
  // a twin down while the other head stands is kept: the other may pull it back up (双龙)
  const twin = twinOf(b);
  if (twin != null && g.beasts.some((o) => o.id === twin && o.hp > 0)) g.fallen.push(b);
}

/** The range line: 小满's and 银月's reach ends at `rangeY` (level data). Above it a beast is seen, never hit. */
export const reachY = (g) => g.level.rangeY ?? -Infinity;
/** On the board, to be cast at: come down past the top edge — or, one from behind, up past the foot. */
const onBoard = (g, b) => (b.back ? b.y <= H - 20 : b.y > 20);
const inReach = (g, b) => b.hp > 0 && b.y >= reachY(g) && !(b.back && b.y > H - 20);
const alive = (g) => g.beasts.filter((b) => inReach(g, b));

function inRadius(g, x, y, r, { air = true } = {}) {
  return alive(g).filter((b) => (air || !b.fly) && Math.hypot(b.x - x, b.y - y) <= r + b.r * 0.5);
}

// The heroes' reach: the range line; in lane mode only the wall's foot (`guard` px above its face, more with a card).
const heroReach = (g, b) => inReach(g, b) && (!g.grid || b.y >= g.level.wallY - guardOf(g));

/** The tapped beast while it lives (else the focus is let go). */
function focused(g) {
  const f = g.focus == null ? null : g.beasts.find((b) => b.id === g.focus && b.hp > 0) ?? null;
  if (!f && g.focus != null) g.focus = null;
  return f;
}

/** The tapped beast is still above where anyone can reach it: the mark stays, and every shooter takes it the moment it comes in. */
export const focusFar = (g) => { const f = focused(g); return Boolean(f) && !heroReach(g, f); };

// The one to shoot: the focus while it lives, else the one nearest the wall.
function target(g) {
  const f = g.beasts.find((b) => b.id === g.focus && b.hp > 0);
  if (f && heroReach(g, f)) return f;
  if (!f && g.focus) g.focus = null;
  let best = null;
  for (const b of g.beasts) if (heroReach(g, b) && (!best || b.y > best.y)) best = b;
  return best;
}

// Where a blast hurts most: the beast with the most others within r (ties: the one nearer the wall).
function crowd(g, r) {
  const list = alive(g).filter((b) => onBoard(g, b));
  let best = null, bestN = -1;
  for (const b of list) {
    const n = list.reduce((s, o) => s + (Math.hypot(o.x - b.x, o.y - b.y) < r ? 1 : 0), 0) + b.y / 2000;
    if (n > bestN) { best = b; bestN = n; }
  }
  return best;
}

// ---- shots (things in flight) ------------------------------------------------------------------------------------

function shoot(g, s) {
  const shot = { id: g.nextId++, age: 0, hit: new Set(), ...s };
  notAtHim(g, shot);
  g.shots.push(shot);
}

function aim(from, to, speed, spread = 0) {
  const a = Math.atan2(to.y - from.y, to.x - from.x) + spread;
  return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed };
}

function fireSwords(g) {
  const t = target(g);
  if (!t) return;
  const h = g.kit.hero.sword, n = 1 + lv(g, 'jian-more'), pierce = at(card(g, 'jian-pierce').n, lv(g, 'jian-pierce')) ?? 0;
  const dmg = h.dmg + (at(card(g, 'jian-pierce').dmg, lv(g, 'jian-pierce')) ?? 0), from = handFor(g, t);
  for (let i = 0; i < n; i += 1) {
    const spread = (i - (n - 1) / 2) * 0.13;
    shoot(g, { kind: 'sword', x: from.x + (i - (n - 1) / 2) * 14, y: from.y, ...aim(from, t, h.speed, spread),
      dmg, r: h.r, pierce: 1 + pierce, home: t.id });
  }
  emit(g, { t: 'cast', who: 'xm', kind: 'sword' });
}

function fireFox(g) {
  const t = target(g);
  if (!t) return;
  const f = lv(g, 'yy-foxfire'), c = card(g, 'yy-foxfire'), h = g.kit.hero.fox;
  const n = f ? at(c.shots, f) : 1;
  // The tapped one first when she can reach it (集火), then the nearest the wall.
  const foes = [t, ...alive(g).filter((b) => b !== t && b.y > -10).sort((a, b) => b.y - a.y)].slice(0, n);
  for (const b of foes) {
    shoot(g, { kind: f ? 'foxfire' : 'fox', x: g.at.fox.x, y: g.at.fox.y - 20, ...aim(g.at.fox, b, h.speed), dmg: f ? at(c.dmg, f) : h.dmg,
      r: h.r, pierce: 1, splash: f ? at(c.radius, f) : 0, home: b.id });
  }
  emit(g, { t: 'cast', who: 'yy', kind: f ? 'foxfire' : 'fox' });
}

/** The hand a shot at `t` leaves from: his raised one, or — at one come from behind — the one he turns round with. */
const handFor = (g, t) => (t?.back ? g.at.back : g.at.hand);

// A talisman lobbed at a spot: lands after `fly` seconds and bursts.
function lob(g, kind, to, extra) {
  const from = handFor(g, to);
  shoot(g, { kind, x: from.x, y: from.y, fromX: from.x, fromY: from.y, toX: to.x, toY: to.y + 18, lob: true, ...extra, fly: extra?.fly ?? 0.45 });
  emit(g, { t: 'cast', who: 'xm', kind });
}

const CASTS = {
  huo(g) {
    const L = lv(g, 'huo-blast'), c = card(g, 'huo-blast');
    const t = crowd(g, at(c.radius, L));
    if (!t) return false;
    lob(g, 'huo', t, { dmg: at(c.dmg, L), radius: at(c.radius, L) });
    return at(c.every, L);
  },
  han(g) {
    const L = lv(g, 'han-slow'), c = card(g, 'han-slow');
    const t = crowd(g, at(c.radius, L));
    if (!t) return false;
    lob(g, 'han', t, { dmg: at(c.dmg, L), radius: at(c.radius, L) });
    return at(c.every, L);
  },
  lei(g) {
    const L = lv(g, 'lei-chain'), c = card(g, 'lei-chain');
    const first = target(g);
    if (!first) return false;
    const pts = [{ x: g.at.hand.x, y: g.at.hand.y }];
    let cur = first, dmg = at(c.dmg, L);
    const done = new Set();
    for (let j = 0; cur && j <= at(c.jumps, L); j += 1) {
      done.add(cur.id);
      pts.push({ x: cur.x, y: cur.y });
      hurt(g, cur, dmg, 'thunder');
      dmg *= 0.88;
      const from = cur;
      cur = alive(g).filter((b) => !done.has(b.id) && dist(b, from) <= c.reach).sort((a, b) => dist(a, from) - dist(b, from))[0];
    }
    emit(g, { t: 'chain', pts });
    emit(g, { t: 'cast', who: 'xm', kind: 'lei' });
    return at(c.every, L);
  },
  strike(g) {
    const L = lv(g, 'lei-strike'), c = card(g, 'lei-strike');
    const f = focused(g);
    const t = (f && inReach(g, f) ? f : null) ?? alive(g).filter((b) => onBoard(g, b)).sort((a, b) => b.hp - a.hp)[0];
    if (!t) return false;
    emit(g, { t: 'strike', x: t.x, y: t.y, r: c.radius });
    for (const b of inRadius(g, t.x, t.y, c.radius)) {
      hurt(g, b, b === t ? at(c.dmg, L) : at(c.dmg, L) * 0.35, 'thunder', { big: b === t });
      b.stunT = Math.max(b.stunT, c.stun);
    }
    return at(c.every, L);
  },
  // 金刃 (六回, 褚先生: 「金刃贴着地走，专削脚踝」): a blade along the ground across the road where the most ground beasts walk —
  // each in its band hurt and slowed by the spell's own slow; a flier is over it.
  jin(g) {
    const L = lv(g, 'jin-ren'), c = card(g, 'jin-ren'), m = spellOfCard(g, 'jin-ren');
    const ground = alive(g).filter((b) => !b.fly && onBoard(g, b));
    const band = (y) => ground.filter((o) => Math.abs(o.y - y) <= m.width);
    const best = ground.reduce((top, b) => { const n = band(b.y).length + b.y / 2000; return !top || n > top.n ? { b, n } : top; }, null)?.b;
    if (!best) return false;
    emit(g, { t: 'boom', kind: 'card', move: card(g, 'jin-ren').spell, shape: m.shape, x: W / 2, y: best.y, r: m.width, fromX: g.at.hand.x, fromY: g.at.hand.y });
    for (const b of band(best.y)) { hurt(g, b, at(c.dmg, L), 'jin'); b.slow = Math.max(b.slow, m.slow); b.slowT = Math.max(b.slowT, m.for); }
    emit(g, { t: 'cast', who: 'xm', kind: 'jin' });
    return at(c.every, L);
  },
  // 木藤 (「木藤不伤人，缠人，缠住了，才轮得到别的」): the toughest in reach (the tapped one first) held a while — a 大妖 a short
  // while — and, held, it takes `takes` × every blow (hurt).
  mu(g) {
    const L = lv(g, 'mu-teng'), c = card(g, 'mu-teng'), m = spellOfCard(g, 'mu-teng'), f = focused(g);
    const free = alive(g).filter((b) => onBoard(g, b) && !(b.rootT > 0));
    const picks = [...free].sort((a, b) => (b === f) - (a === f) || b.hp - a.hp).slice(0, at(c.n, L));
    if (!picks.length) return false;
    // 冰藤 (合成: 寒符 + 木藤 — 五回, 「连藤带人冻成一坨」): a bound one is frozen in it, and slowed after by the card's spell
    const ice = lv(g, ICEVINE) ? spellOfCard(g, ICEVINE) : null;
    for (const b of picks) {
      const hold = at(c.hold, L) * (b.boss ? c.boss : 1);
      b.rootT = Math.max(b.rootT ?? 0, hold); b.stunT = Math.max(b.stunT, hold);
      if (ice) { b.freezeT = Math.max(b.freezeT, hold); b.slow = ice.slow; b.slowT = Math.max(b.slowT, hold + ice.for); }
      emit(g, { t: 'boom', kind: 'card', move: card(g, 'mu-teng').spell, shape: m.shape, x: b.x, y: b.y, r: b.r * 1.4, fromX: g.at.hand.x, fromY: g.at.hand.y });
    }
    emit(g, { t: 'cast', who: 'xm', kind: 'mu' });
    return at(c.every, L);
  },
  // 土墙 (「土墙不打人，挡人，也挤人」): a low earth wall raised across the road `ahead` px before the gate; the ground beasts on its
  // line are shoved back up the road (the spell's `push`), and those that come to it stand and bite it till it falls (moveBeast).
  // One stands at a time: while it stands, look again soon.
  tu(g) {
    const L = lv(g, 'tu-qiang'), c = card(g, 'tu-qiang'), m = spellOfCard(g, 'tu-qiang');
    if (moundUp(g)) return 0.5;
    if (!alive(g).some((b) => onBoard(g, b))) return false;
    const y = g.level.wallY - c.ahead;
    g.mound = { y, hp: at(c.hp, L), max: at(c.hp, L) };
    for (const b of g.beasts) b.atMound = false;
    for (const b of alive(g).filter((o) => !o.fly && Math.abs(o.y - y) < m.radius)) {
      b.y = Math.max(reachY(g) + 10, Math.min(b.y, y) - m.push); b.atWall = false;
      hurt(g, b, at(c.dmg, L), 'tu');
    }
    emit(g, { t: 'boom', kind: 'card', move: card(g, 'tu-qiang').spell, shape: m.shape, x: W / 2, y, r: m.radius, fromX: g.at.hand.x, fromY: g.at.hand.y });
    emit(g, { t: 'mound', y, hp: g.mound.hp, max: g.mound.max, up: true });
    emit(g, { t: 'cast', who: 'xm', kind: 'tu' });
    return at(c.every, L);
  },
  // 缚斩 (合成: 木藤 + 剑阵 — 八回, 藤一拽，剑钻进去): a held one (bound, frozen, stunned; the tapped one first, else the
  // toughest) cut by the card's spell — its strength and its × on a held beast are the spellbook's (spellOn `held`).
  bind(g) {
    const c = card(g, BIND), m = spellOfCard(g, BIND), f = focused(g);
    const held = alive(g).filter((b) => onBoard(g, b) && (b.rootT > 0 || b.freezeT > 0 || b.stunT > 0));
    const t = held.find((b) => b === f) ?? held.sort((a, b) => b.hp - a.hp)[0];
    if (!t) return false;
    emit(g, { t: 'boom', kind: 'card', move: c.spell, shape: m.shape, x: t.x, y: t.y, r: t.r * 1.5, fromX: handFor(g, t).x, fromY: handFor(g, t).y });
    hurt(g, t, spellOn(c.spell, { unit: c.unit, held: true }).dmg, 'sword', { el: m.element, big: true });
    emit(g, { t: 'cast', who: 'xm', kind: 'bind' });
    return c.every;
  },
  howl(g) {
    const L = lv(g, 'yy-howl'), c = card(g, 'yy-howl');
    const foes = alive(g).filter((b) => b.y > -10);
    if (!foes.length) return false;
    emit(g, { t: 'howl', x: g.at.fox.x, y: g.at.fox.y });
    for (const b of foes) {
      if (!b.boss) b.stunT = Math.max(b.stunT, at(c.stun, L));
      hurt(g, b, at(c.dmg, L), 'howl');
    }
    return at(c.every, L);
  },
};
// ---- 结印 (the player's hand seals at the camera; games/jieyin/helper.js judges them) ---------------------------------
//
// Not a hero's cast: the player's, and a big one, rarely (Hanli 10-21: 「别让用户太累」「加一个手势的冷却, 让用户大部分时间
// 在休息」「不然打小怪, 结手印太频繁很累」「手印攻击高, 可以引导玩家用于打boss」). Offered only while a 大妖 is on the field
// (`when`: boss | elite | always), with a long cooldown between casts; each spell hits hard, harder on the boss
// (`bossMul`) and harder again on a beast its element overcomes (五行相克: wuxing.js, the one table, through jieyin/spellbook.js COUNTER; the beast's `root`
// from creatures.json). Which moves are offered is the kit's `jieyin.moves` (id, tier, name, `from` gate); what each DOES —
// its strength, shape, holds, look — is jieyin/spellbook.js's alone (Hanli 2026-12-06: 「可以，按守墙关的比例统一」), in
// 守墙关's units (REFERENCE_UNIT: one power = 320 hp here). The target: the beast the player tapped,
// else the 大妖 in reach (`aim: boss`), else the one nearest the wall; anywhere below the range line, lane levels too.
// With no camera nothing ever calls this, and the game is the game it always was.

const spellKit = (g) => g.kit.jieyin ?? null;
/** A spell's row by id: the kit's offer (`jieyin.moves`: id, name, gate) with what it does laid in (jieyin/spellbook.js). */
export function jieyinMove(g, id) {
  const m = spellKit(g)?.moves?.find((x) => x.id === id), s = m && spellOf(m.id);
  return s ? { ...s, ...m } : null;
}

/** Is 结印 offered now? A wave on and — `when` boss — a 大妖 on the field; elite — or a beast its kit marks `elite`. */
export function jieyinOn(g, c = spellKit(g)) {
  if (!c || g.level.jieyin === false || g.phase !== 'wave') return false; // a level may take no spell (守白菜: hens, before any 结印)
  const when = g.jieyinWhen ?? c.when ?? 'boss';
  return when === 'always' || g.beasts.some((b) => b.hp > 0 && (b.boss || (when === 'elite' && g.beastKit[b.kind].elite)));
}

/** The spell's beast: the tapped one below the range line, else the 大妖 there (`aim: boss`; of two heads, the one standing
    stronger — the pair falls together, and neither pulls the other up), else the one nearest the wall. */
export function jieyinTarget(g) {
  const live = g.beasts.filter((b) => inReach(g, b));
  const f = live.find((b) => b.id === g.focus);
  if (f) return f;
  const boss = (spellKit(g)?.aim ?? 'boss') === 'boss' && live.filter((b) => b.boss).reduce((m, b) => (!m || b.hp > m.hp ? b : m), null);
  return boss || live.reduce((m, b) => (!m || b.y > m.y ? b : m), null);
}

/** The kit with each beast's element (`root`, creatures.json — data, one place) for 五行相克. */
export function withRoots(kit, creatures = []) {
  const creatureOf = (id) => creatures.find((c) => c.id === id);
  const stamp = (beasts) => Object.fromEntries(Object.entries(beasts ?? {}).map(([id, b]) => [id, { ...b, root: b.root ?? creatureOf(id)?.root ?? null, name: b.name ?? creatureOf(id)?.name ?? null }]));
  return { ...kit, beasts: stamp(kit.beasts) };
}

/** Seconds until the next spell may fly (0 = ready). */
export const jieyinCool = (g) => Math.max(0, g.cool.jieyin ?? 0);

/** What 结印's button shows: offered now, cooldown left of how long, ready, and the 大妖's element (pick its counter). */
export function jieyinState(g, c = spellKit(g)) {
  const on = jieyinOn(g, c), cool = jieyinCool(g), boss = g.beasts.find((b) => b.boss && b.hp > 0);
  return { on, soon: jieyinSoon(g, c), cool, coolOf: c?.cool ?? 0, ready: on && cool <= 0 && Boolean(jieyinTarget(g)), boss: boss ? g.beastKit[boss.kind].root ?? null : null, leader: Boolean(boss && g.beastKit[boss.kind].leader) };
}

/** The ready card's moment (Hanli 10-28: 「结手印前给一个提示, 让用户准备好」): between the waves (the pick, the count in),
    the next wave bringing the 大妖 (or the 头目: `'leader'`) that opens 结印 — a `boss` offer only (an `always` one is offered every wave). */
export function jieyinSoon(g, c = spellKit(g)) {
  if (!c || g.level.jieyin === false || (g.jieyinWhen ?? c.when ?? 'boss') !== 'boss') return false;
  if (g.phase !== 'pick' && g.phase !== 'count') return false;
  const next = (g.level.waves[g.wave] ?? []).map(([kind]) => g.beastKit[kind]).find((k) => k?.boss);
  return next ? (next.leader ? 'leader' : true) : false; // 'leader': a 头目's wave, the ready card names it so (helper.js soonLine)
}

/** × on this beast: the 大妖's, and 相克 (the spell's element overcomes the beast's root — wuxing.js through spellbook.js COUNTER). */
export function spellMul(g, m, b, c = spellKit(g)) {
  const counter = overcomes(m.id, g.beastKit[b.kind].root) ? COUNTER.mult : 1;
  return (b.boss ? c.bossMul ?? 1 : 1) * counter;
}

/** A spell made: it flies (true), or `false` (not offered now, cooling, nothing in reach — the seals are not spent). */
export function castJieyin(g, id = spellKit(g)?.moves?.[0]?.id) {
  const c = spellKit(g), m = jieyinMove(g, id);
  if (!m || !jieyinOn(g, c) || jieyinCool(g) > 0) return false;
  const t = jieyinTarget(g);
  if (!t) return false;
  lob(g, 'spell', t, { move: m.id, shape: m.shape, element: m.element ?? null, fly: m.look?.fly ?? 0.5, home: t.id });
  g.cool.jieyin = c.cool;
  g.casts[m.id] = (g.casts[m.id] ?? 0) + 1;
  g.eggs = (g.eggs ?? 0) + 1;
  return true;
}

// What a spell does to each beast it takes: damage, a slow, roots (held, no damage), a push back up the road.
function spellLands(g, s) {
  const c = spellKit(g), m = jieyinMove(g, s.move);
  const t = g.beasts.find((b) => b.id === s.home && b.hp > 0) ?? null;
  emit(g, { t: 'boom', kind: 'spell', move: m.id, shape: m.shape, element: m.element ?? null, x: s.x, y: s.y, r: m.radius ?? m.width ?? 40, fromX: s.fromX, fromY: s.fromY });
  // 师父传印: the seal's mastery (the level's `mastery[move id]` = 1 + power, from the 印谱; none → 1) lends the spell its strength.
  const K = g.level?.mastery?.[m.id] > 0 ? g.level.mastery[m.id] : 1;
  const taken = struck(m.id, { beasts: alive(g), t, at: { x: s.x, y: s.y }, from: { x: s.fromX, y: s.fromY } });
  for (const [b, share] of taken) {
    const held = b.stunT > 0 || (b.freezeT ?? 0) > 0; // held as it lands (缚斩 strikes a held one harder: spellbook.js `held`)
    const k = spellMul(g, m, b, c), hit = spellOn(m.id, { unit: c.unit ?? REFERENCE_UNIT, K, share, mul: k, held });
    if (hit.root) b.stunT = Math.max(b.stunT, hit.root * k / (b.boss ? c.bossMul ?? 1 : 1));
    if (hit.slow) { b.slow = hit.slow; b.slowT = Math.max(b.slowT, hit.slowFor); }
    if (hit.push && !b.boss) { b.y = Math.max(reachY(g) + 10, b.y - hit.push); b.atWall = false; b.stunT = Math.max(b.stunT, 0.6); }
    const fixedShare = g.level.tideSeal && g.beastKit[b.kind].spellShare;
    const dmg = fixedShare ? b.max * fixedShare * K * spellOn(m.id, { unit: 1, held }).dmg : hit.dmg; // a 兽潮 night's share × the spell's strength (a 飞剑 1)
    if (m.power) hurt(g, b, dmg, 'spell', { big: b === t || k > 1 });
  }
}

// The 合成 cards (two families at level 2 each make one: offerCards), by id — 缚斩 casts; 冰藤 and 烟 change a card they grow from.
const BIND = 'he-bind', ICEVINE = 'he-icevine', SMOKE = 'he-smoke';
const CAST_NEEDS = { huo: 'huo-blast', han: 'han-slow', lei: 'lei-chain', strike: 'lei-strike', howl: 'yy-howl', jin: 'jin-ren', mu: 'mu-teng', tu: 'tu-qiang', bind: BIND };

function burst(g, s) {
  if (s.kind === 'spell') return spellLands(g, s);
  const air = s.kind !== 'huo' || true;
  const hits = inRadius(g, s.x, s.y, s.radius, { air });
  emit(g, { t: 'boom', kind: s.kind, x: s.x, y: s.y, r: s.radius });
  const BURSTS = {
    huo: (b) => hurt(g, b, s.dmg, 'fire'),
    han: (b) => {
      const L = lv(g, 'han-slow'), c = card(g, 'han-slow');
      b.slow = at(c.slow, L); b.slowT = at(c.for, L);
      const F = lv(g, 'han-freeze');
      if (F && !b.boss) b.freezeT = at(card(g, 'han-freeze').for, F);
      hurt(g, b, s.dmg, 'frost');
    },
    foxfire: (b) => hurt(g, b, s.dmg, 'fox'),
  };
  for (const b of hits) BURSTS[s.kind](b);
  if (s.kind === 'huo') smoke(g, s, hits);
  const G = lv(g, 'huo-ground');
  if (s.kind === 'huo' && G) {
    const c = card(g, 'huo-ground');
    const ground = { id: g.nextId++, x: s.x, y: s.y, r: s.radius * 0.85, dps: at(c.dps, G), life: at(c.for, G), max: at(c.for, G) };
    g.grounds.push(ground);
    emit(g, { t: 'ground', ...ground });
  }
}

// 烟 (合成: 土墙 + 火符 — 八回大比, 拿土墙接火弹，满台是烟): a 火符 bursting by the standing earth wall (within its spell's
// radius) smokes; the ground beasts it took are driven back up the road by the spell's push and stand lost `for` s.
function smoke(g, s, hits) {
  const m = moundUp(g);
  if (!lv(g, SMOKE) || !m || Math.abs(s.y - m.y) > spellOfCard(g, SMOKE).radius) return;
  const sp = spellOfCard(g, SMOKE), c = card(g, SMOKE);
  emit(g, { t: 'smoke', x: s.x, y: m.y, r: sp.radius });
  for (const b of hits.filter((o) => o.hp > 0 && !o.fly && !o.boss && !o.back)) {
    b.y = Math.max(reachY(g) + 10, b.y - sp.push); b.atWall = false; b.atMound = false;
    b.stunT = Math.max(b.stunT, c.for);
  }
}

function notAtHim(g, s) {
  if (s.kind !== 'sword' || !towardHim(s, g.at.hero)) return;
  const sp = Math.hypot(s.vx, s.vy);
  s.vy = 0; s.vx = Math.sign(s.vx || 1) * sp;
  if (towardHim(s, g.at.hero)) s.vx = -s.vx;
}

/** True when a flying sword's line of flight runs through 小满 (within his body's ~36 px of his chest, ahead of it). */
export function towardHim(s, hero = HERO) {
  const dx = hero.x - s.x, dy = hero.y - 50 - s.y, sp = Math.hypot(s.vx, s.vy);
  if (!sp) return false;
  const along = (dx * s.vx + dy * s.vy) / sp;
  return along > 0 && Math.abs(dx * s.vy - dy * s.vx) / sp < 36;
}

function moveShot(g, s, dt) {
  s.age += dt;
  if (s.lane != null) return moveBolt(g, s, dt);
  if (s.lob) {
    const home = s.home != null && g.beasts.find((b) => b.id === s.home && b.hp > 0);
    if (home) { s.toX = home.x; s.toY = home.y + 18; } // the 火蛋 follows its beast down the road
    const k = Math.min(1, s.age / s.fly);
    s.x = s.fromX + (s.toX - s.fromX) * k;
    s.y = s.fromY + (s.toY - s.fromY) * k;
    s.z = Math.sin(k * Math.PI) * 90;
    if (k >= 1) { burst(g, s); s.dead = true; }
    return;
  }
  // Homing a little toward the one it was fired at (a sword that curls in looks alive; misses look broken). A 回旋
  // sword turns harder, so its sideways start bends into an arc.
  const home = g.beasts.find((b) => b.id === s.home && b.hp > 0);
  // In the 药园 the heroes only guard the wall's foot: a shot whose beast is gone fades rather than fly up the beds.
  if (g.grid && !home) return fade(g, s);
  if (home) {
    const want = Math.atan2(home.y - s.y, home.x - s.x), sp = Math.hypot(s.vx, s.vy), turn = s.arcing ? 7 : 6;
    let cur = Math.atan2(s.vy, s.vx), d = want - cur;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    cur += Math.max(-turn * dt, Math.min(turn * dt, d));
    s.vx = Math.cos(cur) * sp; s.vy = Math.sin(cur) * sp;
  }
  // A sword never points at 小满 (Hanli 10-20: 「别对着自己」「不要剑锋对着自己」): one whose line of flight would run
  // through him runs level across the road instead. It may dip toward a beast biting the wall beside him (launched from his raised
  // hand, those are a little below it), never at him.
  notAtHim(g, s);
  if (s.arcing) {
    s.arcAge += dt;
    if (s.arcAge > 1.1) return fade(g, s);
  }
  s.x += s.vx * dt; s.y += s.vy * dt;
  for (const b of g.beasts) {
    if (!heroReach(g, b) || s.hit.has(b.id) || Math.hypot(b.x - s.x, b.y - s.y) > b.r + s.r) continue;
    s.hit.add(b.id);
    if (s.splash) { burst(g, { ...s, radius: s.splash }); s.dead = true; return; }
    const arc = s.arcing ? at(card(g, 'jian-arc').dmg, lv(g, 'jian-arc')) : 1;
    hurt(g, b, s.dmg * arc, s.kind === 'sword' ? 'sword' : 'fox');
    s.pierce -= 1;
    if (s.pierce <= 0) return void arcOrEnd(g, s);
  }
  if (s.y < -60 || s.x < -60 || s.x > W + 60 || s.y > H + 80) s.dead = true;
}

// 剑阵 · 回旋: a sword that has struck swings off sideways in an arc to one more beast (two at L2), never back
// toward the wall, then dissolves in light up the road. No 回旋 (or no beast to swing to): it ends where it hit.
function arcOrEnd(g, s) {
  const L = s.kind === 'sword' && !s.arcing ? lv(g, 'jian-arc') : 0;
  const next = L ? alive(g).filter((b) => !s.hit.has(b.id) && b.y < s.y + 30 && b.y > -10 && dist(b, s) < 320)
    .sort((a, b) => dist(a, s) - dist(b, s))[0] : null;
  if (!next) return s.arcing ? fade(g, s) : void (s.dead = true);
  const sp = Math.hypot(s.vx, s.vy), side = next.x >= s.x ? 1 : -1;
  s.arcing = true; s.arcAge = 0; s.home = next.id;
  s.pierce = at(card(g, 'jian-arc').hits, L);
  s.vx = side * sp * 0.92; s.vy = -sp * 0.4;
  notAtHim(g, s);
}

function fade(g, s) {
  s.dead = true;
  emit(g, { t: 'fade', x: s.x, y: s.y });
}

// ---- beasts ------------------------------------------------------------------------------------------------------

function moveBeast(g, b, dt) {
  for (const k of ['slowT', 'freezeT', 'stunT', 'burnT', 'wailT', 'rootT']) b[k] = Math.max(0, (b[k] ?? 0) - dt);
  const k = g.beastKit[b.kind];
  if (b.skills?.length) beastDoes(g, b, skillEvents('tick', b, skillCtx(g, b, dt)));
  if (k.wail) wail(g, b, k.wail, dt);
  const pace = paceOf(b);
  if (g.grid) return moveLane(g, b, k, dt, pace);
  if (b.back) return moveBehind(g, b, k, dt, pace);
  b.z = pace.z;
  const held = b.freezeT > 0 || b.stunT > 0 || pace.hold;
  if (atMound(g, b)) return biteMound(g, b, k, held, dt);
  const wallY = g.level.wallY - b.r * 0.4;
  if (b.y >= wallY) return biteAt(g, b, k, held, dt);
  if (held) return;
  if (k.march && march(g, b, k.march, dt)) return;
  const sp = (k.march && !b.roared ? k.march.speed : b.speed) * (b.slowT > 0 ? 1 - b.slow : 1) * (b.wailT > 0 ? 0 : 1) * pace.speed;
  b.sway += dt * 3;
  if (b.path != null) { // down its track: the track's x where it is, its own step aside, the sway
    b.off += Math.sin(b.sway) * (b.fly ? 22 : 8) * dt;
    b.y = Math.min(atMoundY(g, b) ?? wallY, b.y + sp * dt);
    b.x = Math.max(40, Math.min(W - 40, pathX(b.path, b.y) + b.off));
    return;
  }
  b.x = Math.max(40, Math.min(W - 40, b.x + Math.sin(b.sway) * (b.fly ? 22 : 8) * dt));
  b.y = Math.min(atMoundY(g, b) ?? wallY, b.y + sp * dt);
}

// One from behind (a lane BACK): up from the board's foot to the heroes' line, where it bites the wall from its back.
function moveBehind(g, b, k, dt, pace) {
  b.z = pace.z;
  const held = b.freezeT > 0 || b.stunT > 0 || pace.hold, stop = backY(g) + b.r * 0.4;
  if (b.y <= stop) return biteAt(g, b, k, held, dt);
  if (held) return;
  b.sway += dt * 3;
  b.x = Math.max(40, Math.min(W - 40, b.x + Math.sin(b.sway) * (b.fly ? 22 : 8) * dt));
  b.y = Math.max(stop, b.y - b.speed * (b.slowT > 0 ? 1 - b.slow : 1) * pace.speed * dt);
}

/** A beast at the wall (its face, its back, a lane's foot): it bites once a second, held ones never. */
function biteAt(g, b, k, held, dt) {
  if (!b.atWall) { b.atWall = true; b.biteIn = 0.3; }
  if (held || (b.biteIn -= dt) > 0) return;
  b.biteIn = 1;
  biteWall(g, b, k.bite * (b.slowT > 0 ? 1 - b.slow * 0.5 : 1));
}

// ---- the wall: one bite, its halves --------------------------------------------------------------------------------

/** The wall in `n` (2) halves side by side, each its share of `wall`. */
function sectionsOf(wall, n) {
  return Array.from({ length: n }, (_, i) => ({ x0: (W * i) / n, x1: (W * (i + 1)) / n, hp: wall / n, max: wall / n }));
}
const sectionAt = (g, x) => g.sections.find((s) => x < s.x1) ?? g.sections.at(-1);
/** Every bite the wall takes, the one place: the total (`g.wall`, what stars and the HUD read) and the half where it lands. A
    `split: "boss"` wall breaks in two where the 大妖 first strikes it, each half the share of what stands. */
export function biteWall(g, b, bite) {
  if (!g.sections && g.level.split === 'boss' && b.boss) {
    g.sections = sectionsOf(g.wall, 2);
    emit(g, { t: 'split', x: b.x, id: b.id });
  }
  g.wall = Math.max(0, g.wall - bite);
  const s = g.sections ? sectionAt(g, b.x) : null;
  if (s) s.hp = Math.max(0, s.hp - bite);
  emit(g, { t: 'wall', dmg: bite, x: b.x, id: b.id, ...(s ? { section: g.sections.indexOf(s) } : {}), ...(b.back ? { back: true } : {}) });
}
/** The wall is down: all of it, or either half. */
export const wallDown = (g) => g.wall <= 0 || Boolean(g.sections?.some((s) => s.hp <= 0));

/** 孙二狗's plank (a level's `plank` { ahead, hp, slide }): a low wall standing from the start, `ahead` px before the wall. */
function plankOf(level) {
  const p = level.plank;
  return p ? { y: level.wallY - p.ahead, hp: p.hp, max: p.hp, slide: p.slide ?? 0, plank: true } : null;
}

// 土墙 (the card, CASTS.tu): a ground beast that comes to the low wall stands at it and bites it till it falls; one already past
// it, or a flier, goes on to the gate.
const moundUp = (g) => g.mound?.hp > 0 ? g.mound : null;
const atMoundY = (g, b) => { const m = moundUp(g); return m && !b.fly && b.y < m.y ? m.y - b.r * 0.4 : null; };
const atMound = (g, b) => { const y = atMoundY(g, b); return y != null && b.y >= y; };
function biteMound(g, b, k, held, dt) {
  const m = g.mound;
  if (!b.atMound) { b.atMound = true; b.biteIn = 0.3; }
  if (held) return;
  if ((b.biteIn -= dt) > 0) return;
  b.biteIn = 1;
  m.hp = Math.max(0, m.hp - k.bite * (b.slowT > 0 ? 1 - b.slow * 0.5 : 1));
  // a plank's first blow drives it back (「板子往后滑了三尺，在泥里犁出两道沟——停住了」): it stands again further down
  if (m.slide && !m.slid) {
    m.slid = true; m.y += m.slide;
    for (const o of g.beasts) o.atMound = false;
    emit(g, { t: 'mound', y: m.y, hp: m.hp, max: m.max, x: b.x, slid: m.slide });
    return;
  }
  emit(g, { t: 'mound', y: m.y, hp: m.hp, max: m.max, x: b.x });
  if (m.hp > 0) return;
  for (const o of g.beasts) o.atMound = false;
}

// A boss with a `march` strides down the road in plain view, stops just above the range line and roars for
// `march.roar` seconds (true while it stands), then crawls on into reach.
function march(g, b, m, dt) {
  if (!b.roared && b.y >= reachY(g) - (m.stop ?? 40)) {
    b.roared = true;
    b.roarT = m.roar;
    emit(g, { t: 'roar', id: b.id, x: b.x, y: b.y });
  }
  if (!(b.roarT > 0)) return false;
  b.roarT -= dt;
  return true;
}

function wail(g, b, w, dt) {
  if (b.wailT > 0) return;
  b.wailIn -= dt;
  if (b.wailIn > 0 || !inReach(g, b)) return;
  b.wailIn = w.every;
  b.wailT = w.for;
  emit(g, { t: 'wail', id: b.id, x: b.x, y: b.y });
  const [kind, n] = w.calls;
  for (let i = 0; i < n; i += 1) spawn(g, { kind, mul: waveMul(g, g.wave - 1) * (g.level.difficulty ?? 1) }, b);
}

// ---- BEAST SKILLS (beast-skills.js decides what a skill does; here, what it means on this wall) -------------------------
//
// A tower here: 小满's 符 (`xm` — a 符 off his belt can be carried off: the cast line he holds most of, else his swords) and
// 银月 (`yy`, never carried); on a lane level, each standing talisman. A tower stilled stands idle; one carried off is gone
// till its beast is struck, falls, or lets go — and back, he holds it tight a while (HOLD_TIGHT s; a talisman is never taken
// twice). 合围's two come out of the grass near the wall (in lanes: either side, behind the
// first talisman) FLANK_WARN s after the call — the spots are told at once (`flank`), so the play marks them first (Hanli
// 2026-12-11: show where the flank comes from); 双龙's twin walks beside, and a head down is kept (`g.fallen`) while the other may pull it back up.

function skillCtx(g, b, dt) {
  return { beasts: g.beasts.filter((o) => o.hp > 0), fallen: g.fallen, towers: towersOf(g, b), dt, rnd: g.rnd, reach: inReach(g, b) };
}

// 小满's 符 hang all along the wall top: the one nearest a beast is where it comes to the wall.
function towersOf(g, b) {
  if (g.grid) return g.units.filter((u) => u.hp > 0 && u.carried == null && !g.kit.units[u.kind].bomb).map((u) => ({ id: u.id, x: u.x, y: u.y, take: !u.back }));
  return [{ id: 'xm', x: b.x, y: g.level.wallY, take: !g.taken && !(g.held > g.t) }, { id: 'yy', x: g.at.fox.x, y: g.at.fox.y, take: false }];
}

/** The line a carried-off 符 stops: the cast he holds most of, else his swords. */
function lineTaken(g) {
  const held = Object.entries(CAST_NEEDS).filter(([, need]) => lv(g, need)).sort((a, b) => lv(g, b[1]) - lv(g, a[1]));
  return held[0]?.[0] ?? 'sword';
}

const unitById = (g, id) => g.units?.find((u) => u.id === id) ?? null;
const HOLD_TIGHT = 6;
const FLANK_WARN = 1; // s between 合围's call (its spots marked) and its two coming out there

/** Where the i-th of 合围's two comes out: on the trails, the field's edge toward the wall; in the lanes, the lane either
    side, behind its first talisman. Decided here only — the `flank` event carries it to the play's mark. */
function flankSpot(g, b, i) {
  if (!g.grid) return { x: i % 2 ? W - 80 : 80, y: Math.min(g.level.wallY - 150, Math.max(b.y + 160, reachY(g) + 60)) };
  const col = b.col + (i % 2 ? 1 : -1), lane = clampCol(g, col < 0 || col >= g.grid.cols ? b.col - (i % 2 ? 1 : -1) : col);
  const first = g.units.filter((u) => u.hp > 0 && u.col === lane && !g.kit.units[u.kind].bomb).sort((x, y) => x.y - y.y)[0];
  return { col: lane, x: laneX(g, lane), y: Math.min(g.level.wallY - b.r, first ? first.y + g.grid.ch * 0.62 : b.y + g.grid.ch) };
}

/** 合围's two, once their FLANK_WARN is up: out at the spots told, smaller (`share`), calling none. */
function runFlanks(g) {
  if (!g.flanks.length) return;
  const due = g.flanks.filter((f) => f.at <= g.t);
  if (!due.length) return;
  g.flanks = g.flanks.filter((f) => f.at > g.t);
  for (const f of due) {
    for (const s of f.spots) {
      const c = spawn(g, { kind: f.kind, mul: f.mul }, f.by);
      c.hp = c.max = Math.max(1, Math.round(c.max * f.share));
      c.x = s.x; c.y = s.y; c.path = null;
      if (g.grid) c.col = s.col;
    }
  }
}

const BEAST_DOES = {
  say: (g, b, e) => emit(g, { t: 'skill', id: b.id, kind: b.kind, skill: e.skill, x: b.x, y: b.y }),
  sleep: (g, b, e) => emit(g, { t: 'sleep', id: b.id, for: e.for }),
  flank(g, b, e) {
    const mul = waveMul(g, Math.max(0, g.wave - 1)) * (g.level.difficulty ?? 1);
    const spots = Array.from({ length: e.n }, (_, i) => flankSpot(g, b, i));
    g.flanks.push({ at: g.t + FLANK_WARN, kind: e.kind, mul, share: e.share, spots, by: { x: b.x, y: b.y, col: b.col, path: null } });
    emit(g, { t: 'flank', id: b.id, kind: e.kind, spots, in: FLANK_WARN });
  },
  heal(g, b, e) {
    const o = g.beasts.find((x) => x.id === e.id && x.hp > 0);
    if (!o) return;
    o.hp = Math.min(o.max, o.hp + e.hp);
    emit(g, { t: 'heal', id: o.id, x: o.x, y: o.y, hp: e.hp, from: b.id });
  },
  still(g, b, e) {
    const u = g.grid ? unitById(g, e.tower) : null;
    if (u) u.stillT = Math.max(u.stillT ?? 0, e.for);
    else g.still[e.tower] = Math.max(g.still[e.tower] ?? 0, e.for);
    emit(g, { t: 'still', id: b.id, tower: e.tower, for: e.for, x: e.x, y: e.y });
  },
  snatch(g, b, e) {
    const u = g.grid ? unitById(g, e.tower) : null;
    if (u) u.carried = b.id;
    else g.taken = { by: b.id, line: lineTaken(g) };
    emit(g, { t: 'snatch', id: b.id, tower: e.tower, line: u ? u.kind : g.taken.line });
  },
  drop(g, b, e) {
    const u = g.grid ? unitById(g, e.tower) : null;
    if (u) { u.carried = null; u.back = true; }
    else if (g.taken?.by === b.id) { g.taken = null; g.held = g.t + HOLD_TIGHT; }
    emit(g, { t: 'drop', id: b.id, tower: e.tower, x: b.x, y: b.y });
  },
  twin(g, b, e) {
    const o = spawn(g, { kind: e.kind, mul: 1 }, b, { twin: true });
    o.second = true; // the second head: the play draws it as its row's `twinArt` (双龙 is two dragons, not one twice)
    if (g.grid) { o.col = clampCol(g, b.col + (b.col + 1 < g.grid.cols ? 1 : -1)); o.x = laneX(g, o.col); o.y = b.y; }
    else { o.x = Math.max(60, Math.min(W - 60, b.x + (b.x < W / 2 ? 90 : -90))); o.y = b.y; o.path = null; }
    pair(b, o);
  },
  revive(g, b, e) {
    const o = g.fallen.find((x) => x.id === e.id);
    if (!o) return;
    g.fallen = g.fallen.filter((x) => x !== o);
    o.hp = Math.max(1, Math.round(e.hp));
    o.y = b.y; o.atWall = false;
    if (!g.grid) o.x = Math.max(60, Math.min(W - 60, b.x + (o.x < b.x ? -90 : 90)));
    g.beasts.push(o);
    emit(g, { t: 'revive', id: o.id, kind: o.kind, x: o.x, y: o.y, by: b.id });
  },
};

function beastDoes(g, b, events) {
  for (const e of events) BEAST_DOES[e.do](g, b, e);
}

function burnGrounds(g, dt) {
  for (const z of g.grounds) {
    z.life -= dt;
    z.tick = (z.tick ?? 0) - dt;
    if (z.tick > 0) continue;
    z.tick = 0.5;
    for (const b of inRadius(g, z.x, z.y, z.r, { air: false })) hurt(g, b, z.dps * 0.5, 'ground');
  }
  g.grounds = g.grounds.filter((z) => z.life > 0);
}

// ---- the clock ---------------------------------------------------------------------------------------------------

// 小满 throws swords on the 剑阵 line, once a 剑阵 card is taken, or on a level with no opening at all.
const swordsOn = (g) => !g.opening || g.main === 'jian' || g.kit.cards.some((c) => c.family === 'jian' && lv(g, c.id));

function heroes(g, dt) {
  for (const k of Object.keys(g.cool)) g.cool[k] -= dt;
  for (const k of Object.keys(g.still)) g.still[k] = Math.max(0, g.still[k] - dt);
  // a hero stilled by a beast stands idle; a 符 carried off stops its line (BEAST SKILLS)
  const xm = !(g.still.xm > 0), off = g.taken?.line;
  g.turned = Boolean(target(g)?.back); // turned round to one from behind (the play draws him so)
  if (xm && off !== 'sword' && g.cool.sword <= 0 && swordsOn(g) && target(g)) { fireSwords(g); g.cool.sword = g.kit.hero.sword.every; }
  if (!(g.still.yy > 0) && g.cool.fox <= 0 && target(g)) { fireFox(g); g.cool.fox = g.kit.hero.fox.every; }
  for (const [cast, need] of Object.entries(CAST_NEEDS)) {
    if (!lv(g, need) || !xm || off === cast) continue;
    if ((g.cool[cast] ?? 0) > 0) continue;
    const again = CASTS[cast](g);
    g.cool[cast] = again === false ? 0.25 : again;
  }
}

function tick(g, dt) {
  g.t += dt;
  if (g.grid && g.phase !== 'pick' && g.phase !== 'won' && g.phase !== 'lost') economy(g, dt);
  const TIMED = {
    lead: () => { g.timer -= dt; if (g.timer <= 0) (opening(g) ? offerOpening(g) : startWave(g)); },
    count: () => { g.timer -= dt; if (g.timer <= 0) startWave(g); },
    wave: () => fight(g, dt),
  };
  TIMED[g.phase]?.(dt);
}

function fight(g, dt) {
  runSpawns(g);
  runFlanks(g);
  if (g.grid) sortLanes(g);
  heroes(g, dt);
  if (g.grid) unitsAct(g, dt);
  for (const b of g.beasts) if (b.hp > 0) moveBeast(g, b, dt);
  for (const s of g.shots) moveShot(g, s, dt);
  burnGrounds(g, dt);
  if (g.fallen.length) g.fallen = g.fallen.filter((f) => g.beasts.some((o) => o.id === twinOf(f) && o.hp > 0));
  if (g.grid) g.units = g.units.filter((u) => u.hp > 0);
  g.shots = g.shots.filter((s) => !s.dead);
  g.beasts = g.beasts.filter((b) => b.hp > 0);
  if (!g.low && g.wall < g.wallMax * 0.3 && g.wall > 0) { g.low = true; emit(g, { t: 'low' }); }
  if (wallDown(g)) return end(g, false);
  if (!g.spawns.length && !g.flanks.length && !g.beasts.length) {
    g.shots = g.shots.filter((s) => s.lob);
    if (g.grid) collectAll(g);
    emit(g, { t: 'clear', n: g.wave });
    if (g.wave >= g.waves) return end(g, true);
    g.phase = 'pick';
    g.offer = offerCards(g);
    emit(g, { t: 'offer', cards: g.offer });
  }
}

function end(g, won) {
  g.phase = won ? 'won' : 'lost';
  emit(g, { t: won ? 'won' : 'lost', stars: stars(g) });
}

/** Advance the game by `dt` seconds (in fixed steps, so a frame hitch never changes the outcome). */
export function step(g, dt) {
  g.acc = (g.acc ?? 0) + Math.min(dt, 0.25);
  while (g.acc >= STEP) {
    g.acc -= STEP;
    tick(g, STEP);
  }
}

/** Stars from the wall left: 0 when lost. */
export function stars(g) {
  if (wallDown(g) || g.phase === 'lost') return 0;
  const left = g.wall / g.wallMax, [three, two] = g.level.stars;
  return left >= three ? 3 : left >= two ? 2 : 1;
}

// ---- cards -------------------------------------------------------------------------------------------------------

/** The cards one could take now: not maxed, and its `needs` held. */
export function open(g) {
  if (g.grid) return (g.kit.unitCards ?? []).filter((c) => lv(g, c.id) < c.max && (!c.unit || g.level.units.includes(c.unit)));
  // a level that names its `cards` offers only those (守白菜: the 竹竿's three)
  const only = g.level.cards ? new Set(g.level.cards.map((c) => c.id)) : null;
  return g.kit.cards.filter((c) => (c.combo ? only?.has(c.id) && comboReady(g, c) : !only || only.has(c.id)) && lv(g, c.id) < c.max && (!c.needs || lv(g, c.needs) > 0));
}

/** A family's level: its highest card's. */
const familyLv = (g, fam) => Math.max(0, ...g.kit.cards.filter((c) => c.family === fam).map((c) => lv(g, c.id)));
/** The level each of a 合成's two families must reach (「两家卡各升到二级」, 《吸血鬼幸存者》's evolution). */
export const COMBO_AT = 2;
/** The families a 合成 the level names still waits on (below COMBO_AT), while none is taken. */
export function comboWants(g) {
  const named = (g.level.cards ?? []).map((c) => card(g, c.id)).filter((c) => c?.combo);
  if (named.some((c) => lv(g, c.id))) return new Set();
  return new Set(named.flatMap((c) => c.combo).filter((f) => familyLv(g, f) < COMBO_AT));
}
/** A 合成 card may be offered: only on a level that names it (its rung — never on a level that lists no cards, a 兽潮 row, a
    made night), both its families at COMBO_AT, and no 合成 taken yet (one a game). */
function comboReady(g, c) {
  return c.combo.every((f) => familyLv(g, f) >= COMBO_AT) && !g.kit.cards.some((o) => o.combo && lv(g, o.id));
}

/** Three different cards (fewer if fewer are open), drawn by the seed. The first between-wave offers lean to the
 *  opening's line: after wave n (1-based), `lean − n + 1` of the three are its family's (as many as are open). */
export function offerCards(g) {
  const pool = open(g).map((c) => c.id);
  const out = [];
  const draw = (from) => out.push(pool.splice(pool.indexOf(from[Math.floor(g.rnd() * from.length)]), 1)[0]);
  // a 合成 the two families have made is always among the three, the first pick after it opens; till then, on its rung (a
  // level that names it), each offer holds a card of a family it still waits on — the rung is where it is taught
  const made = pool.filter((id) => card(g, id)?.combo);
  if (made.length) draw(made);
  const toward = pool.filter((id) => comboWants(g).has(card(g, id)?.family));
  if (!made.length && toward.length) draw(toward);
  const fam = g.main && (g.kit.opening.lean ?? 0) - g.wave + 1;
  for (let i = 0; i < fam; i += 1) {
    const mine = pool.filter((id) => card(g, id).family === g.main);
    if (!mine.length || out.length >= 3) break;
    draw(mine);
  }
  while (out.length < 3 && pool.length) draw(pool);
  // Shuffle, so the line's card is not always in the top slot.
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(g.rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

// The lead-in is over: the opening pick comes up, and the game waits for it (no timer, no beast on the road). A level
// whose cards open one line only (金刃 · 土墙's ladder steps: 剑, no 火 or 雷) has no pick to make: that line is taken.
function offerOpening(g) {
  g.phase = 'pick';
  if (g.opening.length === 1) return takeOpening(g, g.opening[0].id);
  g.offer = g.opening.map((l) => l.id);
  emit(g, { t: 'offer', cards: g.offer, opening: true });
}

// The opening chosen (null or unknown: the first line — the lazy bot keeps today's swords): 小满's main attack is that
// line at level 1, then the 3-2-1 into wave 1.
function takeOpening(g, id) {
  const l = g.opening.find((x) => x.id === id) ?? g.opening[0];
  g.main = l.line;
  if (l.gives) {
    g.skills[l.gives] = 1;
    const cast = Object.keys(CAST_NEEDS).find((k) => CAST_NEEDS[k] === l.gives);
    if (cast) g.cool[cast] = 0.4;
  }
  emit(g, { t: 'picked', id: l.id, gives: l.gives ?? null, line: l.line, opening: true });
  g.offer = null;
  g.phase = 'count';
  g.timer = g.level.countIn ?? 3.4;
  return true;
}

/** Take one of the offered cards (null: take none — the lazy bot) and count down to the next wave. */
export function pick(g, id) {
  if (g.phase !== 'pick') return false;
  if (opening(g)) return takeOpening(g, id);
  if (id != null) {
    if (!g.offer.includes(id)) return false;
    g.skills[id] = lv(g, id) + 1;
    if (g.grid) cardTaken(g, id);
    if (CAST_NEEDS[Object.keys(CAST_NEEDS).find((k) => CAST_NEEDS[k] === id)] && g.skills[id] === 1) {
      g.cool[Object.keys(CAST_NEEDS).find((k) => CAST_NEEDS[k] === id)] = 0.6;
    }
  }
  emit(g, { t: 'picked', id });
  g.offer = null;
  g.phase = 'count';
  g.timer = g.level.between ?? 3;
  return true;
}

/** Click a beast to make it everyone's target (null clears). */
export function setFocus(g, id) {
  // The focused one tapped again lets it go (Hanli 11-05: 「兽潮里点一只怪集火似乎没用」).
  if (id != null && id === g.focus) { g.focus = null; return null; }
  g.focus = g.beasts.some((b) => b.id === id && b.hp > 0) ? id : null;
  return g.focus;
}

// ---- lane mode: the 药园 (levels 2–5) -----------------------------------------------------------------------------
//
// The framework is 植物大战僵尸's (Hanli 10-20: 「借用它经过验证的数值框架」), mapped onto ours: 灵气 is the sun (start
// 50; a 聚灵阵 costs 50 and drops 25 every 24 s, the first ~7 s after it is set; the night sky lets fall 25 every ~10 s),
// the talismans cost 50–175 with PvZ's recharges, a shooter's sword does 20 every 1.5 s, a beast chews 100 hp/s, a
// 土墙符 holds 4000, a 雷符 bursts for 1800 over 3×3 cells. Beasts keep PvZ's hp ratios: 野猪 270 (the basic), 狰 500
// (the vaulter: fast until it has leapt), 犰狳 the tough one (its 金克木: the sword talismans cut it ×1.5), 鬿雀 300 (flies),
// 合窳 3000 (the giant: smashes what it meets). Names, art and story are ours. All numbers live in the level file.

function laneState(kit, level) {
  const gr = level.grid;
  const ch = (gr.bottom - gr.top) / gr.rows;
  const seedCool = {};
  for (const k of level.units) seedCool[k] = kit.units[k].startCool ?? 0;
  return {
    grid: { ...gr, ch, cw: W / gr.cols }, units: [], orbs: [], ling: level.ling ?? 50, seedCool,
    skyIn: level.sky?.first ?? 6, lanes: Array.from({ length: gr.cols }, () => []), lastLane: -1,
  };
}

export const laneX = (g, col) => (col + 0.5) * g.grid.cw;

/** The one bed a lane level's first wave comes down, when every beast of it is sent down the same fixed lane (PvZ
 *  1-1's lesson: one lane to hold) — else null. Read from the wave data, never the level's id. */
export function firstLane(level) {
  const w = level.grid ? level.waves?.[0] : null;
  const lanes = new Set((w ?? []).map((e) => e[4]));
  const [l] = lanes;
  return lanes.size === 1 && Number.isInteger(l) ? l : null;
}
/** A cell's centre: row 0 is the one against the wall, `rows − 1` the one nearest the range line. */
export const cellY = (g, row) => g.grid.bottom - (row + 0.5) * g.grid.ch;
const clampCol = (g, c) => Math.max(0, Math.min(g.grid.cols - 1, c));
/** The cell under a board point, or null off the grid. */
export function cellAt(g, x, y) {
  if (!g.grid || y < g.grid.top || y > g.grid.bottom || x < 0 || x >= W) return null;
  return { col: Math.floor(x / g.grid.cw), row: Math.min(g.grid.rows - 1, Math.floor((g.grid.bottom - y) / g.grid.ch)) };
}

// A drawn lane, never the same one three times running (a run of one lane reads as a bug, not a horde).
function pickLane(g) {
  let c = Math.floor(g.rnd() * g.grid.cols);
  if (c === g.lastLane && g.rnd() < 0.5) c = (c + 1 + Math.floor(g.rnd() * (g.grid.cols - 1))) % g.grid.cols;
  g.lastLane = c;
  return c;
}

/** A unit's number at the card level held now: the card's list (by its level) over the kit's base. */
export function unitStat(g, kind, key) {
  const base = g.kit.units[kind];
  for (const c of g.kit.unitCards ?? []) {
    if (c.unit !== kind || !(key in c) || !lv(g, c.id)) continue;
    return at(c[key], lv(g, c.id));
  }
  return key in base ? base[key] : base.shoot?.[key] ?? base.make?.[key] ?? base.bomb?.[key];
}

const guardOf = (g) => {
  const c = (g.kit.unitCards ?? []).find((x) => x.guard);
  return (c && lv(g, c.id) ? at(c.guard, lv(g, c.id)) : 0) + (g.level.guard ?? 0);
};

/** Why `kind` can't go on (col,row) now — '' when it can. */
export function canPlace(g, kind, col, row) {
  if (!g.grid) return 'no-grid';
  if (!['lead', 'count', 'wave'].includes(g.phase)) return 'phase';
  if (!g.level.units.includes(kind)) return 'locked';
  if (!(col >= 0 && col < g.grid.cols && row >= 0 && row < g.grid.rows)) return 'off-grid';
  if (g.units.some((u) => u.col === col && u.row === row && u.hp > 0)) return 'taken';
  if (g.seedCool[kind] > 0) return 'recharge';
  if (g.ling < unitStat(g, kind, 'cost')) return 'ling';
  return '';
}

/** Set a talisman: spends its 灵气 and starts its recharge. Returns the unit, or null (canPlace says why). */
export function place(g, kind, col, row) {
  if (canPlace(g, kind, col, row)) return null;
  const k = g.kit.units[kind];
  const hp = unitStat(g, kind, 'hp');
  const u = { id: g.nextId++, kind, col, row, x: laneX(g, col), y: cellY(g, row), hp, max: hp,
    cool: k.shoot ? 0.6 : 0, makeIn: k.make?.first ?? 0, fuse: k.bomb?.fuse ?? 0 };
  g.ling -= unitStat(g, kind, 'cost');
  g.seedCool[kind] = unitStat(g, kind, 'recharge');
  g.units.push(u);
  emit(g, { t: 'place', id: u.id, kind, col, row, x: u.x, y: u.y });
  return u;
}

/** Pick up a 灵气 orb (a tap; the bot's hand; or the slow auto-collect). */
export function collect(g, id) {
  const i = g.orbs.findIndex((o) => o.id === id);
  if (i < 0) return 0;
  const [o] = g.orbs.splice(i, 1);
  g.ling += o.amount;
  emit(g, { t: 'collect', id: o.id, x: o.x, y: o.y, amount: o.amount });
  return o.amount;
}

function collectAll(g) {
  while (g.orbs.length) collect(g, g.orbs[0].id);
}

function dropOrb(g, x, y, amount, from) {
  const o = { id: g.nextId++, x, y, amount, age: 0, from };
  g.orbs.push(o);
  emit(g, { t: 'orb', id: o.id, x, y, amount, from });
}

// The clock of the economy: recharges, the 聚灵阵's drops, the night sky's, and orbs left lying collect themselves.
function economy(g, dt) {
  for (const k of Object.keys(g.seedCool)) g.seedCool[k] = Math.max(0, g.seedCool[k] - dt);
  for (const u of g.units) {
    if (g.kit.units[u.kind].make && (u.makeIn -= dt) <= 0) {
      u.makeIn = unitStat(g, 'juling', 'every');
      dropOrb(g, u.x + (g.rnd() - 0.5) * 30, u.y - 20, g.kit.units[u.kind].make.amount, u.id);
    }
  }
  const sky = g.level.sky;
  if (sky && (g.skyIn -= dt) <= 0) {
    g.skyIn = sky.every;
    dropOrb(g, 40 + g.rnd() * (W - 80), g.grid.top + g.rnd() * (g.grid.bottom - g.grid.top), sky.amount, 'sky');
  }
  const auto = g.level.autoCollect ?? 7;
  for (let i = g.orbs.length - 1; i >= 0; i -= 1) if ((g.orbs[i].age += dt) >= auto) collect(g, g.orbs[i].id);
}

// Each lane's live beasts, nearest the wall first — built once a step, read by every unit and bolt.
function sortLanes(g) {
  for (const l of g.lanes) l.length = 0;
  for (const b of g.beasts) if (b.hp > 0 && b.col != null) g.lanes[b.col].push(b);
  for (const l of g.lanes) if (l.length > 1) l.sort((a, b) => b.y - a.y);
}

/** The beast a unit at `u` shoots: the nearest one up its lane, past the range line, not yet past the unit. */
function laneTarget(g, u) {
  // The tapped beast when it is in this bed's lane and in reach: the bed's 剑符 send theirs at it, past the others.
  const f = focused(g);
  if (f && f.col === u.col && f.y < u.y + 8 && inReach(g, f)) return f;
  for (const b of g.lanes[u.col]) if (b.hp > 0 && b.y < u.y + 8 && inReach(g, b)) return b;
  return null;
}

const UNIT_ACTS = {
  shoot(g, u, k, dt) {
    if ((u.cool -= dt) > 0) return;
    const t = laneTarget(g, u);
    if (!t) { u.cool = 0.1; return; }
    u.cool = unitStat(g, u.kind, 'every');
    const n = unitStat(g, u.kind, 'n') ?? 1;
    for (let i = 0; i < n; i += 1) {
      g.shots.push({ id: g.nextId++, kind: `bolt-${u.kind}`, lane: u.col, x: u.x, y: u.y - 34 + i * 22, vy: -k.shoot.speed,
        dmg: unitStat(g, u.kind, 'dmg'), slow: unitStat(g, u.kind, 'slow') ?? 0, slowFor: k.shoot.for ?? 0, r: k.shoot.r ?? 12, age: 0, hit: null,
        ...(t.id === g.focus ? { aim: t.id } : {}) });
    }
    emit(g, { t: 'shot', id: u.id, kind: u.kind });
  },
  bomb(g, u, k, dt) {
    if ((u.fuse -= dt) > 0) return;
    const r = unitStat(g, u.kind, 'radius') ?? k.bomb.radius;
    emit(g, { t: 'bomb', id: u.id, x: u.x, y: u.y, cols: r, rows: k.bomb.rows });
    for (const b of g.beasts) {
      if (b.hp <= 0 || Math.abs(b.col - u.col) > r || Math.abs(b.y - u.y) > k.bomb.rows * g.grid.ch) continue;
      hurt(g, b, unitStat(g, u.kind, 'dmg'), 'thunder', { big: true });
    }
    u.hp = 0;
    emit(g, { t: 'unitDie', id: u.id, kind: u.kind, x: u.x, y: u.y, spent: true });
  },
};

function unitsAct(g, dt) {
  for (const u of g.units) {
    if (u.hp <= 0 || u.carried != null) continue;
    if (u.stillT > 0) { u.stillT -= dt; continue; }
    const k = g.kit.units[u.kind];
    if (k.shoot) UNIT_ACTS.shoot(g, u, k, dt);
    else if (k.bomb) UNIT_ACTS.bomb(g, u, k, dt);
  }
}

// A sword or frost bolt flies straight up its lane and strikes the first beast it reaches (in reach).
function moveBolt(g, s, dt) {
  s.y += s.vy * dt;
  // A bolt sent at the tapped beast flies past the others to it (while it lives); else the first it reaches.
  const aimed = s.aim != null && g.beasts.some((b) => b.id === s.aim && b.hp > 0);
  for (const b of g.lanes[s.lane]) {
    if (aimed && b.id !== s.aim) continue;
    if (b.hp <= 0 || !inReach(g, b) || b.y < s.y - b.r - s.r || b.y - b.r * 1.4 > s.y) continue;
    hurt(g, b, s.dmg, s.kind === 'bolt-han' ? 'frost' : 'sword');
    if (s.slow) { b.slow = Math.max(b.slow, s.slow); b.slowT = Math.max(b.slowT, s.slowFor); }
    s.dead = true;
    emit(g, { t: 'boltHit', kind: s.kind, x: s.x, y: b.y - b.r * 0.6 });
    return;
  }
  if (s.y < reachY(g) - 20) s.dead = true;
}

/** The talisman this beast is up against in its lane (the first one below it within touch), or null. */
function blocker(g, b) {
  let best = null;
  for (const u of g.units) {
    if (u.hp <= 0 || u.col !== b.col || g.kit.units[u.kind].bomb || u.carried != null) continue;
    const gap = u.y - b.y;
    if (gap > -10 && gap < (g.grid.ch * 0.42) && (!best || u.y < best.y)) best = u;
  }
  return best;
}

function moveLane(g, b, k, dt, pace) {
  if (b.leap) {
    b.leap.t += dt;
    const p = Math.min(1, b.leap.t / b.leap.dur);
    b.y = b.leap.from + (b.leap.to - b.leap.from) * p;
    b.z = Math.sin(p * Math.PI) * 70;
    if (p >= 1) { b.leap = null; b.z = 0; }
    return;
  }
  b.z = pace.z;
  const held = b.freezeT > 0 || b.stunT > 0 || pace.hold;
  const wallY = g.level.wallY - b.r * 0.4;
  const slowK = b.slowT > 0 ? 1 - b.slow : 1;
  if (b.y >= wallY) return biteAt(g, b, k, held, dt);
  if (held) return;
  if (k.march && march(g, b, k.march, dt)) return;
  const u = b.fly ? null : blocker(g, b);
  if (u) {
    if (k.leap && !b.leapt) {
      b.leapt = true;
      b.leap = { t: 0, dur: k.leap.dur ?? 0.7, from: b.y, to: u.y + g.grid.ch * 0.62 };
      emit(g, { t: 'leap', id: b.id, x: b.x, y: b.y, over: u.id });
      return;
    }
    b.chewing = u.id;
    u.hp -= k.chew * slowK * dt;
    if ((b.chewIn = (b.chewIn ?? 0) - dt) <= 0) { b.chewIn = 0.45; emit(g, { t: 'chew', id: b.id, unit: u.id, x: u.x, y: u.y }); }
    if (u.hp <= 0) { u.hp = 0; b.chewing = null; emit(g, { t: 'unitDie', id: u.id, kind: u.kind, x: u.x, y: u.y }); }
    return;
  }
  b.chewing = null;
  const base = k.leap && !b.leapt ? k.speed : k.leap ? k.leap.after : b.speed;
  const rush = b.y < reachY(g) ? g.level.approach ?? 1 : 1;
  const sp = (k.march && !b.roared ? k.march.speed : base) * rush * slowK * (b.wailT > 0 ? 0 : 1) * pace.speed;
  b.y = Math.min(wallY, b.y + sp * dt);
}

// A lane card: its effect lands now on what stands already (a thicker 土墙 grows its hp; 灵气 comes at once).
function cardTaken(g, id) {
  const c = g.kit.unitCards.find((x) => x.id === id);
  if (c.ling) g.ling += at(c.ling, lv(g, id));
  if (c.hp) for (const u of g.units) if (u.kind === c.unit) { const max = at(c.hp, lv(g, id)); u.hp += max - u.max; u.max = max; }
}

// ---- headless play -----------------------------------------------------------------------------------------------

/** The sensible build (the greedy bot): a wide answer first — fire for herds, thunder for chains, then depth. Its
 *  opening is the 火符 (the herds come first). */
export const GREEDY = ['open-huo', 'huo-blast', 'lei-chain', 'jian-more', 'huo-ground', 'han-slow', 'yy-foxfire', 'lei-chain', 'huo-blast',
  'jian-pierce', 'lei-strike', 'han-freeze', 'yy-howl', 'jian-more', 'huo-blast', 'lei-chain', 'yy-foxfire', 'jian-arc', 'jin-ren', 'mu-teng', 'tu-qiang',
  'jin-ren', 'mu-teng', 'tu-qiang'];

// A first-time human: picks a card that looks good (a rough sense of value plus whim, never the build list), reacts
// ~0.4 s late, and taps a beast now and then (and the boss, sometimes, when it wails) — far from the bots' perfect play.
const LOOKS = { 'open-jian': 3, 'open-huo': 3, 'open-lei': 3, 'huo-blast': 3, 'lei-chain': 3, 'jian-more': 3, 'han-slow': 2.4, 'yy-foxfire': 2.4, 'jian-pierce': 2.2,
  'huo-ground': 2, 'lei-strike': 2, 'yy-howl': 1.6, 'han-freeze': 1.6, 'jian-arc': 2, 'jin-ren': 2.6, 'mu-teng': 2.2, 'tu-qiang': 2.4,
  [BIND]: 3.2, [ICEVINE]: 3, [SMOKE]: 3 }; // a 合成 card shines: a person takes it
const REACT = 0.4;

// A person reads the lead (「火符烧不动它」) and the beast's chip: a card of an element the level's beasts ward off looks worth
// nothing to him. 守家's bot the same (shoulu/core.js wardsOff).
const FAMILY_KIND = { jian: 'sword', huo: 'fire', han: 'frost', lei: 'thunder', yy: 'fox', jin: 'jin', mu: 'mu', tu: 'tu' };
const familyOf = (g, id) => (g.kit.cards.find((c) => c.id === id) ?? g.kit.opening?.lines?.find((l) => l.id === id))?.family;
const wardedBy = (g) => new Set(waveKinds(g.level).map((k) => wardsOff(g.beastKit[k]?.open ?? [])).filter(Boolean));
const looks = (g, id) => (wardedBy(g).has(ELEMENT[FAMILY_KIND[familyOf(g, id)]]) ? 0 : LOOKS[id] ?? 2);

function humanBot(seed) {
  const r = rng(`human|${seed}`);
  let tap = null, think = 0;
  return {
    // (the lead names a 合成 and the two it grows from: a person builds toward it)
    pick: (g) => g.offer.map((id) => [id, looks(g, id) + (g.skills[id] ? 0.4 : 0) + (comboWants(g).has(familyOf(g, id)) ? 0.8 : 0) + r() * 2.2]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    act(g, dt) {
      if (tap && (tap.in -= dt) <= 0) { if (g.focus !== tap.id) setFocus(g, tap.id); tap = null; } // a bot means "this one": never the second tap that lets it go
      if ((think -= dt) > 0 || tap) return;
      think = 1;
      // the 大妖 at its moment: wailing (合窳's 哭), or any beast a skill lays open now (鯥's 张翅: takenBy > 1 with no blow's element)
      const boss = g.beasts.find((b) => b.hp > 0 && ((b.boss && b.wailT > 0) || takenBy(b) > 1));
      const near = alive(g).reduce((m, b) => (!m || b.y > m.y ? b : m), null);
      const want = boss && r() < 0.5 ? boss : near && r() < 0.03 ? near : null;
      if (want) tap = { id: want.id, in: REACT };
    },
  };
}

// ---- lane bots ------------------------------------------------------------------------------------------------------
//
// One planner, two hands. The SHARP bot reacts at once, picks every orb up, never misplaces. The HUMAN bot is a
// first-timer (守墙关's lesson, 10-20: perfect-bot tuning was too hard for Hanli): it looks every ~1–1.6 s, sets one
// talisman a look, answers a beast's lane with a shooter only after it has seen it, now and then puts it in the wrong
// bed, lets one orb in six lie (it collects itself), builds a few arrays (not the 6–8 a veteran would), and notices a
// bunch for the 雷符 only some of the time. Cards by how they look, not by a build list.
const LANE_LOOKS = { 'u-jian-more': 3, 'u-jian-sharp': 2.4, 'u-juling-rich': 2.2, 'u-tu-thick': 2, 'u-han-deep': 2.2, 'u-lei-quick': 1.8, 'u-ling': 2.6, 'u-guard': 1.8 };
const SHARP_CARDS = ['u-jian-more', 'u-juling-rich', 'u-jian-more', 'u-jian-sharp', 'u-han-deep', 'u-jian-sharp', 'u-tu-thick', 'u-lei-quick', 'u-guard', 'u-ling'];

function freeRow(g, col, rows) {
  for (const r of rows) if (r < g.grid.rows && !g.units.some((u) => u.col === col && u.row === r && u.hp > 0)) return r;
  return null;
}

const CENTER_OUT = [2, 1, 3, 0, 4];

function laneBot(seed, { look, miss, skipOrb, arrays, noticeBomb, sharp }) {
  const r = rng(`lanebot|${seed}`);
  let think = 0;
  const seen = new Set();
  const want = () => arrays;
  return {
    pick: sharp
      ? (g) => SHARP_CARDS.find((id) => g.offer.includes(id)) ?? g.offer[0] ?? null
      : (g) => g.offer.map((id) => [id, (LANE_LOOKS[id] ?? 2) + r() * 2.2]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    act(g, dt) {
      // Orbs: one look's worth late; some left to collect themselves.
      for (const o of g.orbs) {
        if (seen.has(o.id) || o.age < (sharp ? 0 : 0.8)) continue;
        seen.add(o.id);
        if (sharp || r() > skipOrb) collect(g, o.id);
      }
      if ((think -= dt) > 0) return;
      think = sharp ? 0.2 : look[0] + r() * (look[1] - look[0]);
      for (let n = sharp ? 4 : 1; n > 0 && laneMove(g, r, { miss, noticeBomb, sharp, arrays: want(g) }); n -= 1);
    },
  };
}

// One placement, the most pressing first (a PvZ player's habits): a shooter for a lane whose beast has no answer,
// set BEHIND that beast; arrays early, against the wall; a sword in every lane; a 雷符 on a bunch or the boss; a wall
// in front where a 狰 runs; frost on the busiest lane; then more swords where the lanes are thin.
function laneMove(g, r, { miss, noticeBomb, sharp, arrays }) {
  const has = (k) => g.level.units.includes(k);
  const ready = (k) => has(k) && g.seedCool[k] <= 0 && g.ling >= unitStat(g, k, 'cost');
  const seenB = g.beasts.filter((b) => b.hp > 0 && b.y > 150 && b.col != null);
  const cols = g.grid.cols;
  const shooters = (c) => g.units.filter((u) => u.col === c && (u.kind === 'jian' || u.kind === 'han')).length;
  const threat = Array.from({ length: cols }, (_, c) => seenB.filter((b) => b.col === c).reduce((s, b) => s + b.hp, 0));
  const front = Array.from({ length: cols }, (_, c) => seenB.filter((b) => b.col === c && !b.fly).reduce((m, b) => Math.max(m, b.y), -1e9));
  // Rows a shooter can still use in lane c: behind its front beast by a cell, front-most first (more time to shoot).
  const behind = (c, rows) => rows.filter((row) => cellY(g, row) > front[c] + g.grid.ch * 0.9);
  const put = (k, c, rows) => {
    const col = !sharp && r() < miss ? Math.floor(r() * cols) : c;
    const row = freeRow(g, col, k === 'juling' || k === 'tu' ? rows : behind(col, rows));
    return row != null && place(g, k, col, row);
  };
  const nArr = g.units.filter((u) => u.kind === 'juling').length;
  // 1. A beast with no answer in its lane.
  const bare = [...CENTER_OUT].filter((c) => threat[c] > 0 && !shooters(c)).sort((a, b) => front[b] - front[a])[0];
  if (bare != null && ready('jian') && put('jian', bare, [2, 1, 3, 0])) return true;
  // 1b. A beast metal fells (犰狳's 金克木, 银月 says so when it first shows): one more sword in its lane.
  const soft = [...CENTER_OUT].filter((c) => seenB.some((b) => b.col === c && weakTo(g.beastKit[b.kind].open ?? []) === 'jin' && b.y > reachY(g) - 60))
    .sort((a, b) => threat[b] - threat[a])[0];
  if (soft != null && ready('jian') && shooters(soft) < 3 && put('jian', soft, [3, 2, 1])) return true;
  // 2. Arrays early (never in a lane a beast walks down unanswered — it would only feed it).
  const arrayAt = () => {
    const safe = (x) => !(threat[x] > 0 && !shooters(x));
    const c = CENTER_OUT.find((x) => safe(x) && freeRow(g, x, [0]) != null) ?? CENTER_OUT.find((x) => safe(x) && freeRow(g, x, [1]) != null);
    return c != null && put('juling', c, [0, 1]);
  };
  const early = Math.min(arrays, 2 + g.wave);
  if (bare == null && nArr < early && ready('juling') && arrayAt()) return true;
  // 3. A sword in every lane once the first wave is on.
  const unarmed = CENTER_OUT.find((c) => !shooters(c));
  if (unarmed != null && g.wave >= 1 && ready('jian') && put('jian', unarmed, [2, 1, 3, 0])) return true;
  if (bare == null && nArr < arrays && ready('juling') && arrayAt()) return true;
  // 4. 雷符 on a bunch (or the boss) in reach.
  if (ready('lei') && (sharp || r() < noticeBomb)) {
    const inGrid = seenB.filter((b) => b.y >= Math.max(reachY(g), g.grid.top) && b.y < g.grid.bottom);
    const best = inGrid.map((b) => [b, inGrid.filter((o) => Math.abs(o.col - b.col) <= 1 && Math.abs(o.y - b.y) < g.grid.ch * 1.4)
      .reduce((s, o) => s + o.hp, 0)]).sort((a, b) => b[1] - a[1])[0];
    if (best && (best[1] >= 1200 || best[0].boss)) {
      const cell = cellAt(g, best[0].x, best[0].y);
      for (const dc of [0, -1, 1]) {
        const c = clampCol(g, cell.col + dc);
        const rr = freeRow(g, c, [cell.row, cell.row - 1, cell.row + 1].filter((x) => x >= 0));
        if (rr != null && place(g, 'lei', c, rr)) return true;
      }
    }
  }
  // 5. A wall in front of an armed lane, where a 狰 runs or the push is coming.
  if (ready('tu')) {
    const open4 = (c) => shooters(c) && !g.units.some((u) => u.col === c && u.kind === 'tu');
    const zc = CENTER_OUT.find((c) => open4(c) && seenB.some((b) => b.col === c && b.kind === 'zheng' && !b.leapt));
    const c = zc ?? (g.ling >= 125 ? CENTER_OUT.slice().sort((a, b) => threat[b] - threat[a]).find(open4) : null);
    if (c != null && put('tu', c, [4, 3])) return true;
  }
  // 6. Frost on the busiest lane once the base stands.
  if (ready('han')) {
    const c = nArr >= arrays && g.ling >= 250 ? CENTER_OUT.slice().sort((a, b) => threat[b] - threat[a])[0] : null;
    if (c != null && put('han', c, [2, 3, 1])) return true;
  }
  // 7. More swords: the lane with the most threat per shooter (a spare 灵气 kept for a 雷符 once it is in hand).
  const keep = has('lei') && g.seedCool.lei <= 8 ? 150 : 0;
  if (ready('jian') && g.ling >= 100 + keep && nArr >= Math.min(arrays, 3)) {
    const need = (c) => (threat[c] + 200) / (1 + shooters(c));
    const c = CENTER_OUT.slice().sort((a, b) => need(b) - need(a)).find((x) => freeRow(g, x, behind(x, [3, 2, 1])) != null);
    if (c != null && put('jian', c, [3, 2, 1])) return true;
  }
  return false;
}

const humanLane = (seed) => laneBot(seed, { look: [1, 1.6], miss: 0.12, skipOrb: 1 / 6, arrays: 5, noticeBomb: 0.5 });
const sharpLane = (seed) => laneBot(seed, { arrays: 8, sharp: true, miss: 0, skipOrb: 0, noticeBomb: 1 });

// The 山门 (level 1) bots choose cards; the 药园's (lane levels) also place and collect. `human` and `greedy` play
// either kind of level; `lazy` never picks a card and never sets a talisman.
const either = (wall, lane) => ({ make: (seed) => { let b = null; return {
  pick: (g) => (b ??= g.grid ? lane(seed) : wall.make ? wall.make(seed) : { pick: wall }).pick(g),
  act: (g, dt) => (b ??= g.grid ? lane(seed) : wall.make ? wall.make(seed) : { pick: wall }).act?.(g, dt),
}; } });

export const BOTS = {
  lazy: () => null,
  random: (g) => g.offer[Math.floor(g.rnd() * g.offer.length)],
  greedy: (g) => GREEDY.find((id) => g.offer.includes(id)) ?? g.offer[0],
  human: either({ make: humanBot }, humanLane),
  sharp: either((g) => GREEDY.find((id) => g.offer.includes(id)) ?? g.offer[0], sharpLane),
  humanLane: { make: humanLane },
};

/** The spell a player who reads the hint picks: one whose element overcomes the 大妖's, else the first. */
function counterTo(g, c = spellKit(g)) {
  const boss = g.beasts.find((b) => b.boss && b.hp > 0), root = boss && g.beastKit[boss.kind].root;
  return c?.moves?.find((m) => overcomes(m.id, root))?.id ?? c?.moves?.[0]?.id;
}

/** Play a whole level with a bot (a chooser `(g) → card id`, or `{ make(seed) → { pick, act } }`); `open` forces the
 *  opening line (jian | huo | lei), else the bot picks it; `seals` (s) adds a 结印 player casting the 火蛋. Returns { won, stars, wave, wallLeft, walls (the wall after
 *  each wave), kills, skills, main (the opening line), bossY (where the boss fell) }. */
export function sim(kit, level, chooser, { seed = 'sim', limit = 900, open: line, seals, spell } = {}) {
  const g = newGame(kit, level, { seed });
  // `seals`: a 结印 player who takes that many s to make a spell's seals once it is offered and ready, then casts
  // `spell` (a move id, else the counter to the 大妖's element, else the first).
  let sealT = seals ?? Infinity, bossT = 0;
  const made = chooser.make ? chooser.make(seed) : { pick: chooser };
  const bot = line ? { ...made, pick: (gg) => (opening(gg) ? `open-${line}` : made.pick(gg)) } : made;
  const walls = [], placed = {};
  let bossY = null;
  while (!['won', 'lost'].includes(g.phase) && g.t < limit) {
    if (g.phase === 'pick') pick(g, bot.pick(g));
    else {
      if (g.phase === 'wave' || (g.grid && g.phase !== 'pick')) bot.act?.(g, 0.1);
      if (jieyinState(g).ready && (sealT -= 0.1) <= 0 && castJieyin(g, spell ?? counterTo(g))) sealT = seals;
      if (g.phase === 'wave' && g.beasts.some((b) => b.boss && b.hp > 0)) bossT += 0.1;
      step(g, 0.1);
    }
    for (const e of g.events) {
      if (e.t === 'clear' || e.t === 'lost') walls.push(Math.round(g.wall));
      if (e.t === 'kill' && e.boss) bossY = Math.round(e.y);
      if (e.t === 'place') placed[e.kind] = (placed[e.kind] ?? 0) + 1;
    }
    g.events.length = 0;
  }
  return { won: g.phase === 'won', stars: stars(g), wave: g.wave, wallLeft: g.wall / g.wallMax, walls, kills: g.kills, skills: g.skills, main: g.main, bossY,
    units: g.grid ? placed : undefined, t: Math.round(g.t), eggs: g.eggs ?? 0, casts: g.casts, bossT: Math.round(bossT),
    split: Boolean(g.level.split && g.sections) };
}
