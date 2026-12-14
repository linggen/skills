// shoulu/core.js — 守家's engine: pure, no DOM, seeded. The page (../shoulu.js) steps it in time and
// paints it (draw.js); the tests (tests/game-shoulu.test.mjs) run it headless through `sim`.
//
// A level is a row of games.json (row `shoulu`, `levels`), declarative: its road, its build spots, its
// furnace, the fliers' line, 银月's post, the towers it allows, its waves. The tuning — what a tower,
// a beast and 银月 are — lives here (TOWERS · BEASTS · HERO), the same on every level.
//
// Waves come on a countdown, never by a tap: wave 1 after the lead-in (`first` s), each next one
// `gap` s after the last beast of the wave before is out on the road. Calling a wave early is the
// player's choice, paid in 灵石 for the seconds left.
import { rng } from '../seeded.js';
import { FAMILY } from '../../wuxing.js';
import { lookOf, spellOf, spellOn, struck } from '../jieyin/spellbook.js';
import { activeOf, behindWith, biteBy, caughtWith, fliesWith, homeOf, paceOf, pair, skillEvents, skillName, skillsAt, takenBy, twinOf, wardsOff, weakTo } from '../beast-skills.js';
import { BEASTS } from './beasts.js';

export { BEASTS };

export const W = 600, H = 760;
export const EARLY_RATE = 1.5;
export const HP = 10;

/** The four talismans. `air`: can strike a flier. Costs: build, then the 二重 and 三重 upgrades. */
export const TOWERS = {
  jian: { glyph: '剑', color: '#35566e', cost: [60, 60, 90], range: [156, 166, 180], rate: [0.5, 0.45, 0.4], dmg: [10, 14, 20], air: true },
  huo: { glyph: '火', color: '#b0412e', cost: [90, 80, 120], range: [143, 151, 161], rate: [1.6, 1.5, 1.4], dmg: [26, 36, 50], splash: [42, 48, 56], air: false, shot: 160 },
  han: { glyph: '寒', color: '#3f87a6', cost: [80, 70, 100], range: [124, 137, 150], rate: [0.5, 0.5, 0.5], dmg: [2, 3.5, 5.5], slow: [0.5, 0.55, 0.6], air: true },
  lei: { glyph: '雷', color: '#6a4c86', cost: [140, 120, 160], range: [169, 179, 190], rate: [1.5, 1.4, 1.3], dmg: [32, 44, 60], jumps: 3, air: true },
  // 褚先生's 五样 (第六回: 「木藤不伤人，缠住了，别的才轮得到；土墙不打人，挡人」; the 守家 rebuild phase 2, 2026-12-13), no 三重 ways:
  // 木藤 roots the ground beast nearest the furnace in its reach for `hold` s (a 大妖 for `boss` of it), and barely hurts it;
  // 土墙 is raised ON the road (a spot whose third item is 'road'), `hp` its life: the ground beasts that reach it stop and bite it
  // down (合窳's bite tears it fast — 「那张人脸冲着土墙撞过来」), the fliers pass over; bitten through, the spot is bare again.
  mu: { glyph: '藤', color: '#4f7a3a', cost: [70, 60, 90], range: [128, 138, 150], rate: [2.6, 2.3, 2.0], dmg: [3, 5, 8], hold: [1.3, 1.7, 2.2], boss: 0.4, air: false },
  tu: { glyph: '墙', color: '#8a6a3e', cost: [70, 50, 70], range: [0, 0, 0], hp: [320, 520, 780], road: true, air: false },
};
/** The talismans a row with no `towers` lays (the first four, as ever). */
export const TORDER = ['jian', 'huo', 'han', 'lei'];
/** Every talisman, in the build menu's order. */
export const KINDS = Object.keys(TOWERS);
/** 三重's two ways (Kingdom Rush's branch upgrade; the 守家 rebuild, 2026-12-11): where a level opens them (its row's `forks`, 古七 on),
    a talisman's third upgrade is one of its two. A row says only what it changes from the plain 三重 (× on `dmg` `rate` `range`
    `splash`; `swords` thrown at once; `burn` s of fire left where it lands, `dps` a second; `slow` instead of the level's;
    `freeze` s every `every` pulses; `jumps` instead of 3; `stun` s on the struck). Named and drawn as 守墙关's cards
    (levels/shouqiang.json; their icons in shouqiang/art). The one place a fork is decided: towersStep reads it through `forkOf`. */
export const FORKS = {
  jian: [{ id: 'more', icon: 'icon-jian-more', zh: '添剑', en: 'Twin swords', say: { zh: '一次飞出两柄剑，打成群的', en: 'Two swords a throw, for packs' }, swords: 2 },
    { id: 'pierce', icon: 'icon-jian-pierce', zh: '穿心', en: 'Pierce', say: { zh: '一剑重伤，打头目、大妖', en: 'One heavy blow, for the big ones' }, dmg: 2.4, rate: 1.4 }],
  huo: [{ id: 'blast', icon: 'icon-huo-blast', zh: '爆炎', en: 'Blast', say: { zh: '炸开一大片', en: 'A much wider blast' }, splash: 1.5 },
    { id: 'ground', icon: 'icon-huo-ground', zh: '焚地', en: 'Burning ground', say: { zh: '落地的火烧上好一会儿', en: 'Where it lands keeps burning' }, burn: 3, dps: 16 }],
  han: [{ id: 'slow', icon: 'icon-han-slow', zh: '霜降', en: 'Frostfall', say: { zh: '更远、更慢', en: 'Farther, and slower still' }, slow: 0.75, range: 1.2 },
    { id: 'freeze', icon: 'icon-han-freeze', zh: '冰封', en: 'Freeze', say: { zh: '每隔一会儿，冻住身边的妖', en: 'Every few pulses, freezes all near' }, freeze: 1.1, every: 3 }],
  lei: [{ id: 'chain', icon: 'icon-lei-chain', zh: '连雷', en: 'Chain', say: { zh: '一道雷连七只', en: 'One bolt jumps through seven' }, jumps: 6 },
    { id: 'strike', icon: 'icon-lei-strike', zh: '天雷', en: 'Strike', say: { zh: '一道天雷，劈住一只', en: 'One bolt from above, stuns its mark' }, dmg: 2.2, jumps: 0, stun: 0.6 }],
};
/** A level opens the forks: its row says so, and no `skin` paints its talismans as something else (泗水路's 弹弓). */
export const forksOpen = (L) => Boolean(L?.forks) && !L.skin;
/** A talisman's fork, or null (the plain 三重, or below it). */
export const forkOf = (tw) => (tw?.fork ? FORKS[tw.type].find((f) => f.id === tw.fork) ?? null : null);

/** Each talisman's element (wuxing.js FAMILY, the one place): what a beast's skill weighs a blow by (beast-skills.js `taken` —
    犰狳's 金克木, 蛫's 御火). 雷 and 银月's own are of none. */
export const ELEMENT = { jian: FAMILY.jian, huo: FAMILY.huo, han: FAMILY.han, mu: FAMILY.mu };
/** The talisman of an element (the player's answer to a beast its skills make weak to it). */
const TOWER_OF = Object.fromEntries(Object.entries(ELEMENT).map(([t, el]) => [el, t]));
/** An elite (a wave entry's 5th item `{ elite: n, hp? | share? }`: the first n of that group, `hp` × its life, else ELITE.hp — or, `share`, that share of the 大妖's life, eliteOfShare;
    `{ hp }` alone on a group with no elite: × its life, ringed in nothing — the 大妖 of a level whose cast is three seals):
    tougher, richer, ringed in gold — a story or 秘境 level keeps its elite mild (hp 2), so no-camera play feels the same —
    every level's last wave has one or a 大妖 (Hanli 10-21), and 结印's dock opens for it (`when` boss|elite). */
export const ELITE = { hp: 4, reward: 3 };

/** 银月, a hero as in 魔兽争霸 III: orders (move, attack, queued moves), a guard post, and four skills.
    Standing, she holds up to two ground beasts and bites. Idle at her post she wanders a little (`wander`),
    engages a ground beast that comes within `acquire`, and gives up the chase and goes home past `leash`.
    An attack order chases its beast until it falls or gets `lose` away (or further than it was when ordered). */
export const HERO = { hp: [300, 380, 470], dmg: [20, 28, 38], rate: 0.8, speed: 120, reach: 30, block: 2, regen: 12, respawn: 12, xp: [60, 150],
  wander: 25, acquire: 143, leash: 220, lose: 300, meet: true };
/** Her skills (Q W E R). `unlock`: the 重 (hero level, 0…2) it opens at. `aim`: what it needs — null (cast at once), 'point',
    or 'any' (a beast or a point). `range`: how far she casts (out of range, she walks in first). 狐毛 is paid in charges
    (the level row's `hero.hair`), not by level. */
export const SKILLS = {
  q: { id: 'xiaoyue', unlock: 0, aim: null, cd: 12, first: 4, r: 95, stun: 1.6, dmg: [10, 16, 24], auto: true },
  w: { id: 'yueying', unlock: 1, aim: 'any', cd: 12, range: 180, speed: 520, r: 34, dmg: [0, 45, 65] },
  e: { id: 'huhuo', unlock: 2, aim: 'point', cd: 16, range: 200, r: 46, dps: 22, dur: 5, burn: 1.5 },
  r: { id: 'humao', unlock: 0, aim: 'any', cd: 2, range: 240, r: 90, dur: 6, charges: true },
};
export const SKEYS = ['q', 'w', 'e', 'r'];

// ── The road ──────────────────────────────────────────────────────────────────────────────────
// A level has one road or more (its row's `road`, or `roads` — the 守家 rebuild phase 2, 2026-12-13: two mouths, a fork, a
// climb), every one ending at the furnace. A road of `roads` is its points, or { pts, look } (`look`: how draw.js paints it —
// 'cliff', a climb up the rock no road is cut for). A beast walks one road all its life (`b.ri`, its index), the one its wave
// group names (the group's 5th item `{ road }`: an index, or 'each' — the group's beasts dealt round the roads in turn);
// the one place a beast's road is read is `roadOfB`.
export function roadOf(points, look = null) {
  const segs = [];
  let len = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x1, y1] = points[i], [x2, y2] = points[i + 1], l = Math.hypot(x2 - x1, y2 - y1);
    segs.push({ x1, y1, x2, y2, l, s: len, nx: -(y2 - y1) / l, ny: (x2 - x1) / l });
    len += l;
  }
  return { points, segs, len, ...(look ? { look } : {}) };
}
/** A row's roads, built: `roads` (each its points or { pts, look }), else its one `road`. */
export const roadsOf = (row) => (row.roads ?? [row.road]).map((r) => (Array.isArray(r) ? roadOf(r) : roadOf(r.pts, r.look)));
/** The road beast `b` walks. */
const roadOfB = (g, b) => g.L.roads[b.ri ?? 0];
export function posOnPath(road, d, off = 0) {
  const { segs } = road;
  if (d <= 0) { const s = segs[0]; return { x: s.x1 + (s.x2 - s.x1) * d / s.l + s.nx * off, y: s.y1 + (s.y2 - s.y1) * d / s.l + s.ny * off, dx: s.x2 - s.x1 }; }
  for (const s of segs) if (d <= s.s + s.l) { const k = (d - s.s) / s.l; return { x: s.x1 + (s.x2 - s.x1) * k + s.nx * off, y: s.y1 + (s.y2 - s.y1) * k + s.ny * off, dx: s.x2 - s.x1 }; }
  const s = segs[segs.length - 1];
  return { x: s.x2, y: s.y2, dx: 0 };
}
/** The shortest way from a point to the road. */
export function offRoad(road, x, y) {
  let m = 1e9;
  for (const s of road.segs) {
    const vx = s.x2 - s.x1, vy = s.y2 - s.y1;
    const k = Math.max(0, Math.min(1, ((x - s.x1) * vx + (y - s.y1) * vy) / (s.l * s.l)));
    m = Math.min(m, Math.hypot(x - s.x1 - vx * k, y - s.y1 - vy * k));
  }
  return m;
}

// ── A level, laid ────────────────────────────────────────────────────────────────────────────
/** The level a row describes, with its road built (the row itself stays data). */
/** The difficulty knob, data only: a level's `difficulty` (default 1) × the whole game's (the games.json row's
    `difficulty`, stamped on each level as `globalDifficulty` by `levelsFrom`). It scales every beast's hp and how
    many come in each group (a boss stays one). */
export const difficultyOf = (row) => (row.difficulty ?? 1) * (row.globalDifficulty ?? 1);
/** The levels of a games.json `shoulu` row, each carrying the row's global `difficulty`. */
export const levelsFrom = (gameRow) => (gameRow?.levels ?? []).map((l) => ({ ...l, globalDifficulty: gameRow.difficulty ?? 1 }));
/** A wave group's count at a difficulty. */
export const countAt = (type, n, diff) => (BEASTS[type]?.boss ? n : Math.max(1, Math.round(n * diff)));

export function layLevel(row) {
  const roads = roadsOf(row), road = roads[0];
  const [fx, fy] = row.furnace;
  const air = row.air ? { x: row.air[0], y: row.air[1] } : null;
  return { ...row, road, roads, furn: { x: fx, y: fy }, air, airLen: air ? Math.hypot(fx - air.x, fy - 18 - air.y) : 0,
    towers: row.towers ?? TORDER, unlock: row.unlock ?? {}, flood: row.flood ?? null, rubble: row.rubble ?? [], dig: row.dig ?? 40, gap: row.gap ?? 20, first: row.first ?? 25, hpScale: row.hpScale ?? 0.12, hpMul: row.hpMul ?? 1, diff: difficultyOf(row) };
}
export const beastsOf = (row) => [...new Set(row.waves.flat().map(([t]) => t))];
/** The skills a beast kind has open on a level: its row's (beasts.js), each at or under the level's realm (`realmPhase`, the
    levels table's, written back to the row by tools/levels-table.mjs; none — a 兽潮 night, a 秘境 room — every one it names). */
export const openOn = (L, type) => skillsAt(BEASTS[type], L?.realmPhase);
/** A beast kind flies on this level: its row's `fly`, or an open skill that keeps it in the air (苍鹰's). The one read of it. */
export const fliesOn = (L, type) => Boolean(BEASTS[type]?.fly) || fliesWith(openOn(L, type));
/** A last-wave boar elite stands as the level's own mythic beast (2026-11-12), its life budget kept — only one the level itself
    sends, so never a beast its realm or its 回 has not met (the realm pass, 2026-12-10: a 零 board ended on a 古五 犰狳 the
    levels table could not see); a boar-only level's elite stays a boar, a big one. */
export const eliteKind = (row) => ['qiuyu', 'qique'].find((t) => beastsOf(row).includes(t)) ?? 'yezhu'; // never the 狰: a thief is caught, no 头目
/** An elite as tough as `share` of the 大妖's life (the task row's `shouchao.leader.hp`, rules/shouchao.mjs): its multiplier over a
    beast of `type` on wave `wave`. The 大妖 takes no wave growth (spawn); both take the level's hpMul and difficulty. */
export const eliteOfShare = (L, type, share, wave) => (share * BEASTS.heyu.hp) / (BEASTS[type].hp * (1 + L.hpScale * (wave - 1)));
export function eliteSpawn(row, type, multiplier) {
  const kind = type === 'yezhu' ? eliteKind(row) : type;
  if (kind === type) return { type, elite: multiplier };
  return { type: kind, elite: multiplier * BEASTS.yezhu.hp / BEASTS[kind].hp };
}
/** A level's `skin` (a story level before 入门 lays no talismans — 泗水路, 2026-10-28): { <tower>: { name, say, glyph, art, shot } }
    — the talisman's name and line on the build menu, its glyph, its painted art (`tower-<art>-<1…3>.webp`), and `shot`, how
    its sword is drawn ('stone'). The numbers stay the talisman's (TOWERS): only how it looks and is called changes. */
export const skinOf = (L, type) => L.skin?.[type] ?? null;
/** A row's hero: `hero` is 银月's post [x, y], or { at: [x, y], hair, who, skills, stats, throw } — `hair`: 狐毛 charges the
    story has given her (古五 on). A story level may name another hero (`who`: 'xiaoman', 守火): `skills: false` shuts Q W E R,
    `stats` lays its own numbers over HERO's, `throw` gives it stones { range, dmg, rate, speed } for what is out of reach. */
export function heroOf(row) {
  const h = row.hero;
  if (Array.isArray(h)) return { at: h, hair: 0 };
  const extra = { ...(h.who ? { who: h.who } : {}), ...(h.skills === false ? { skills: false } : {}), ...(h.stats ? { stats: h.stats } : {}), ...(h.throw ? { throw: h.throw } : {}) };
  return { at: h.at, hair: h.hair ?? 0, ...extra };
}
/** The hero's numbers in this game (HERO, or a story level's own). */
const hs = (g) => g.HS ?? HERO;
/** How near the hero stands to a beast it means to hit: its bite's reach, or a stone's throw. */
const standOff = (g) => (g.THROW ? g.THROW.range * 0.85 : hs(g).reach);

export function newGame(row, { seed = 'shoulu', headless = false, show = false, calm = false } = {}) {
  const L = layLevel(row);
  const { at: [hx, hy], hair, who = 'yinyue', skills = true, stats: own, throw: THROW = null } = heroOf(row);
  const stats = own ? { ...HERO, ...own } : HERO, g = { HS: stats };
  return { L, seed, t: 0, hp: HP, money: row.money, HS: stats, THROW, who, noSkills: !skills,
    wave: 0, queue: [], nextTimer: L.first, beasts: [], fallen: [], towers: row.spots.map(() => null), proj: [], fx: [], fires: [],
    hero: { x: hx, y: hy, tx: hx, ty: hy, hp: hs(g).hp[0], lvl: 0, xp: 0, cd: 0, dead: 0, face: -1, anim: 0, say: null, held: [],
      post: { x: hx, y: hy }, orders: [], foe: null, homing: false, dash: null, cast: null, act: null, wanderT: 4, moving: false,
      cds: { q: SKILLS.q.first, w: 0, e: 0, r: 0 }, auto: { q: skills }, hair, rnd: rng(`${seed}|yinyue`) },
    home: { x: hx, y: hy }, shake: 0, furnFlash: 0, over: null, headless, show, calm, uid: 0, seen: {}, events: [], rnd: rng(seed),
    keep: row.keep ? { x: row.keep.at[0], y: row.keep.at[1], hp: row.keep.hp, max: row.keep.hp, flash: 0 } : null,
    buried: new Set(row.rubble ?? []), flooded: new Set(),
    stats: { kills: 0, leaks: {}, built: {} } };
}
const emit = (g, e) => { if (!g.headless) g.events.push(e); };
const addFx = (g, f) => { if (!g.headless) g.fx.push(f); };
export const waves = (g) => g.L.waves.length;
export const locked = (g, type) => !g.L.towers.includes(type) || g.wave < (g.L.unlock[type] ?? 0);

function place(g, b) {
  const L = g.L;
  if (b.fly) {
    const k = b.d / L.airLen;
    b.x = L.air.x + (L.furn.x - L.air.x) * k;
    b.y = L.air.y + (L.furn.y - 18 - L.air.y) * k + Math.sin(b.d * 0.08 + b.id) * 4;
    b.face = L.furn.x >= L.air.x ? 1 : -1;
  } else {
    const p = posOnPath(roadOfB(g, b), b.d, b.off), dir = b.homeward ? -1 : 1; // a thief going home walks the road back
    b.x = p.x; b.y = p.y;
    if (p.dx * dir > 0) b.face = 1; else if (p.dx * dir < 0) b.face = -1;
  }
}
/** A beast on its road. `called`: set on the field by another's skill (合围's two) — at road distance `d`, starting no skill
    of its own. Its open skills (openOn) are `skills`, run each step by beast-skills.js's hooks (skillEvents). */
function spawn(g, type, elite = 0, more = 1, called = null, ri = called?.ri ?? 0) {
  const B = BEASTS[type], L = g.L, fly = fliesOn(L, type);
  const hp = Math.round(B.hp * L.hpMul * L.diff * (B.boss ? 1 : 1 + L.hpScale * (g.wave - 1)) * (elite || 1) * more);
  // `kind`: the name beast-skills.js's hooks read a beast's kind by
  const b = { id: ++g.uid, type, kind: type, hp, max: hp, speed: B.speed * (0.95 + g.rnd() * 0.1), d: called?.d ?? 0, off: B.boss ? 0 : g.rnd() * 16 - 8, fly,
    reward: B.reward, dmg: B.dmg || 1, ri, len: fly ? L.airLen : L.roads[ri].len, slowT: 0, slowF: 0, stunT: 0, held: false,
    flash: 0, face: 1, x: 0, y: 0, z: 0, dead: false, cry: B.cry ? B.cry.every : 0, crying: 0, elite: Boolean(elite),
    skills: activeOf(openOn(L, type)), sk: {}, called: Boolean(called) };
  if (elite) b.reward *= ELITE.reward;
  if (!called && !fly && behindWith(b.skills)) b.d = flankAt(g, b); // 熊's 绕后: on the road past the first talisman
  place(g, b);
  g.beasts.push(b);
  if (!g.seen[type]) { g.seen[type] = 1; emit(g, { intro: type, skills: b.skills }); } // `skills`: what it has open here (the card may say more)
  if (!called) beastDoes(g, b, skillEvents('spawn', b, skillCtx(g, b, 0)));
  return b;
}
/** A beast put on its road at `d` (a test's, or a story beat's): returns it. */
export function spawnAt(g, type, d = 0, ri = 0) {
  spawn(g, type, 0, 1, null, ri);
  const b = g.beasts.at(-1);
  b.d = d; b.off = 0; place(g, b);
  return b;
}
/** The road a wave group's `i`-th beast walks: its `road` (an index; 'each' round the roads in turn), else the first. */
const roadIndex = (L, road, i) => (road === 'each' ? i % L.roads.length : Math.min(road ?? 0, L.roads.length - 1));
/** The next wave: by the countdown (`early` false) or called early (paid for the seconds left). */
export function callWave(g, early = false) {
  if (g.over || g.wave >= waves(g) || g.queue.length) return -1;
  const bonus = early ? Math.round(g.nextTimer * EARLY_RATE) : 0;
  g.money += bonus;
  g.wave += 1;
  emit(g, { banner: g.wave });
  floodIn(g);
  const q = [];
  for (const [type, n, gap, st, o] of g.L.waves[g.wave - 1]) for (let i = 0; i < countAt(type, n, g.L.diff); i += 1) {
    const elite = i < (o?.elite ?? 0) ? o.hp ?? ELITE.hp : 0;
    // `hp` on a group with no elite (the 大妖's, a 3-seal level's: Hanli 2026-12-10 「对应要打的妖也相应的强大」): × its life
    const beast = elite && g.wave === waves(g) ? eliteSpawn(g.L, type, elite) : { type, elite, ...(!o?.elite && o?.hp ? { more: o.hp } : {}) };
    if (elite && o.share != null && g.wave === waves(g)) beast.elite = eliteOfShare(g.L, beast.type, o.share, g.wave);
    q.push({ at: g.t + st + i * gap, ...beast, ri: roadIndex(g.L, o?.road, i) });
  }
  q.sort((a, b) => a.at - b.at);
  g.queue = q;
  g.nextTimer = g.L.gap;
  for (const [type, at] of Object.entries(g.L.unlock)) if (at === g.wave && g.L.towers.includes(type)) emit(g, { unlocked: type });
  emit(g, { sound: 'wave' });
  if (bonus > 0) emit(g, { early: bonus });
  return bonus;
}
// ── The ground (the 守家 rebuild phase 2, 2026-12-13; the review § 4.3): a spot on the road (its third item 'road') takes only a
// road talisman (土墙), any other spot never one. `flood: { wave, spots }` (水涨, 漳水): as that wave is called the low spots go under —
// a talisman there is washed off, paid back as sold, and nothing is laid there again. `rubble: [spot…]` (瓦砾, 邺城): spots buried
// under rubble until dug out (`dig`, 灵石 a spot, the row's `dig` or 40). One place decides what a spot takes now: `spotTakes`.
export const onRoadSpot = (L, i) => L.spots[i]?.[2] === 'road';
/** What spot `i` takes now: 'road' (a road talisman), 'any' (the rest), 'rubble' (dig it first), 'water' (gone under), or 'used'. */
export function spotTakes(g, i) {
  if (g.flooded.has(i)) return 'water';
  if (g.buried.has(i)) return 'rubble';
  if (g.towers[i]) return 'used';
  return onRoadSpot(g.L, i) ? 'road' : 'any';
}
/** The talismans spot `i` could take on this level (the build menu's, in KINDS order). */
export const kindsFor = (g, i) => KINDS.filter((k) => g.L.towers.includes(k) && Boolean(TOWERS[k].road) === onRoadSpot(g.L, i));
export const canBuild = (g, i, type) => ['road', 'any'].includes(spotTakes(g, i)) && kindsFor(g, i).includes(type) && !locked(g, type) && g.money >= TOWERS[type].cost[0];
/** Dig a buried spot out: true when it was dug (paid). */
export function dig(g, i) {
  if (!g.buried.has(i) || g.money < g.L.dig) return false;
  g.money -= g.L.dig; g.buried.delete(i);
  emit(g, { dug: i, sound: 'build' });
  return true;
}
/** The flood comes in as its wave is called: the low spots' talismans washed off (paid back as sold), the spots shut. */
function floodIn(g) {
  const F = g.L.flood;
  if (!F || g.wave !== F.wave) return;
  for (const i of F.spots) {
    const tw = g.towers[i];
    if (tw) { g.money += refund(tw); g.towers[i] = null; }
    g.flooded.add(i);
  }
  emit(g, { flood: F.spots, sound: 'wave' });
}
/** A 土墙's life, and where it stands on each road it is on (`on[ri]`: its road distance there; null off that road). */
function wallOf(g, lvl, x, y) {
  const hp = TOWERS.tu.hp[lvl];
  return { hp, max: hp, on: g.L.roads.map((rd) => (offRoad(rd, x, y) <= WALL_ON ? nearestD(rd, x, y) : null)) };
}
const WALL_ON = 26, WALL_BITERS = 3; // a wall is on a road within WALL_ON of it; three get their teeth in at once
/** The standing 土墙 a ground beast meets next on its road (and its spot), or null. */
function wallAhead(g, b) {
  let best = null, bd = Infinity;
  g.towers.forEach((tw, i) => {
    const at = tw && TOWERS[tw.type].road ? tw.on[b.ri ?? 0] : null;
    if (at == null || at < b.d - 1 || at >= bd) return;
    bd = at; best = { tw, i, at };
  });
  return best;
}
/** A ground beast at a 土墙 stands short of it and bites it (its bite, as it bites 银月); bitten through, the spot is bare. True
    while the wall holds it. */
function wallStep(g, b, dt, move) {
  if (b.fly) return false;
  const w = wallAhead(g, b), stop = BEASTS[b.type].r + 10;
  if (!w || b.d + move < w.at - stop) return false;
  b.d = Math.max(b.d, w.at - stop); b.atWall = true;
  if (w.tw.bitAt !== g.t) { w.tw.bitAt = g.t; w.tw.biters = 0; }
  w.tw.biters += 1;
  if (w.tw.biters <= WALL_BITERS) w.tw.hp -= (BEASTS[b.type].bite || 0) * biteBy(b) * dt; // the ones behind wait their turn
  w.tw.anim = 0.15;
  if (w.tw.hp <= 0) { g.towers[w.i] = null; emit(g, { wallDown: w.i, sound: 'hit' }); addFx(g, { k: 'boom', x: w.tw.x, y: w.tw.y, r: 30, life: 0.45, max: 0.45 }); }
  return true;
}
export function build(g, i, type) {
  if (!canBuild(g, i, type)) return false;
  const D = TOWERS[type], [x, y] = g.L.spots[i];
  g.money -= D.cost[0];
  g.towers[i] = { type, lvl: 0, spent: D.cost[0], cd: 0.2, x, y, anim: 0, ang: 0, ...(D.road ? wallOf(g, 0, x, y) : {}) };
  g.stats.built[type] = (g.stats.built[type] || 0) + 1;
  emit(g, { sound: 'build' });
  return true;
}
export const upgradeCost = (tw) => (tw.lvl < 2 ? TOWERS[tw.type].cost[tw.lvl + 1] : Infinity);
/** Upgrade the talisman on spot `i`. Its 三重, where the level opens the forks, is `fork` (a FORKS id) — or, not named, the one the
    beasts on the board call for (forkPick: what a bot takes, and a plain call's default). */
export function upgrade(g, i, fork = null) {
  const tw = g.towers[i];
  if (!tw || tw.carried != null || tw.lvl >= 2 || g.money < upgradeCost(tw)) return false;
  const c = upgradeCost(tw);
  if (tw.lvl === 1 && forksOpen(g.L) && FORKS[tw.type]) {
    const pick = fork ?? forkPick(g, tw.type);
    if (!FORKS[tw.type].some((f) => f.id === pick)) return false;
    tw.fork = pick;
  }
  g.money -= c; tw.spent += c; tw.lvl += 1;
  if (TOWERS[tw.type].road) Object.assign(tw, { hp: TOWERS[tw.type].hp[tw.lvl], max: TOWERS[tw.type].hp[tw.lvl] }); // raised higher, and whole again
  emit(g, { sound: 'build' });
  return true;
}
export const refund = (tw) => Math.floor(tw.spent * 0.6);
export function sell(g, i) {
  const tw = g.towers[i];
  if (!tw || tw.carried != null) return false; // carried off: nothing on the spot to sell
  g.money += refund(tw);
  g.towers[i] = null;
  return true;
}
// ── 银月's orders ─────────────────────────────────────────────────────────────────────────────
const clampX = (x) => Math.max(14, Math.min(W - 14, x)), clampY = (y) => Math.max(70, Math.min(H - 20, y));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** The beast at a board point (a click, a tap): the nearest live one within its size + `slop`. `air`: fliers count too. */
export function beastAt(g, x, y, slop = 14, air = false) {
  let best = null, bd = 1e9;
  for (const b of g.beasts) {
    if (b.dead || (b.fly && !air)) continue;
    const r = BEASTS[b.type].r + slop, d = Math.hypot(b.x - x, b.y - BEASTS[b.type].r * 0.5 - y); // the body stands a little above its feet
    if (d <= r && d < bd) { bd = d; best = b; }
  }
  return best;
}
function issue(g, o, queue) {
  const h = g.hero;
  if (h.dead > 0) return false;
  if (!queue) { h.orders = []; h.foe = null; h.homing = false; }
  h.orders.push(o);
  h.act = null;
  return true;
}
/** Move: she goes there and it becomes her guard post. `queue` (shift): after the orders she has. */
export const orderMove = (g, x, y, queue = false) => issue(g, { k: 'move', x: clampX(x), y: clampY(y) }, queue);
/** Attack a ground beast: she chases it (within reason: `HERO.lose`) and bites until it falls. A flier is out of her reach. */
export function orderAttack(g, b, queue = false) {
  if (!b || b.dead || b.fly) return false;
  return issue(g, { k: 'attack', b, lose: Math.max(hs(g).lose, dist(g.hero, b) + 60) }, queue); // a far click still counts
}
/** Kept for the old callers: send 银月 to a place. */
export const sendHero = (g, x, y) => orderMove(g, x, y);

/** What a skill can do now: { locked, cd, max, ready, charges, auto }. */
export function skillState(g, key) {
  const h = g.hero, S = SKILLS[key];
  const locked = g.noSkills || (S.charges ? false : h.lvl < S.unlock);
  const charges = S.charges ? h.hair : null;
  return { locked, cd: Math.max(0, h.cds[key]), max: S.cd, charges, auto: Boolean(h.auto[key]),
    ready: !locked && !(g.noSkills && S.charges) && h.dead <= 0 && h.cds[key] <= 0 && !h.dash && (!S.charges || h.hair > 0) };
}
/** Right-click on a skill button: autocast on / off (only 啸月 has one). */
export function toggleAuto(g, key) {
  if (!SKILLS[key].auto) return false;
  g.hero.auto[key] = !g.hero.auto[key];
  return true;
}
/** Cast Q W E R. `at`: { b } (a beast) or { x, y } (a point); none for 啸月. Out of range, she walks in first
    (the cast becomes her order). Returns false when it can't be cast now (locked, cooling, no charge, a bad aim). */
export function cast(g, key, at = null, queue = false) {
  const S = SKILLS[key];
  if (!S || !skillState(g, key).ready) return false;
  if (S.aim && !at) return false;
  if (at?.b && (at.b.dead || at.b.fly)) return false;
  if (S.aim === 'point' && at.b) at = { x: at.b.x, y: at.b.y };
  if (!S.aim) { castNow(g, key, null); return true; }
  const o = { k: 'cast', key, at: at.b ? { b: at.b } : { x: clampX(at.x), y: clampY(at.y) } };
  if (!queue && dist(g.hero, aimPos(o.at)) <= S.range) { castNow(g, key, o.at); return true; }
  return issue(g, o, queue);
}
const aimPos = (at) => (at.b ? at.b : at);

/** Harm `d` from `src` on `b`. `fixed`: a share of its life the cast was told to take (an aimed elite's, jieyinCast) — no skill
    of the beast's (眠's lying low) changes it. */
function hurt(g, b, d, src, fixed = false, el = ELEMENT[src] ?? null) {
  if (b.dead) return;
  if (!fixed) d *= takenBy(b, el);
  const bare = b.bareT > 0; // 狐毛: its 护体灵光 is off
  if (src === 'huo' && BEASTS[b.type].dodge && !(b.slowT > 0) && !(b.stunT > 0)) d *= BEASTS[b.type].dodge;
  const C = BEASTS[b.type].cry;
  if (C) d *= b.crying > 0 ? C.mult : bare ? 1 : C.guard;
  b.hp -= d;
  const ticks = src === 'fox'; // a burn ticks every frame: no flash, no number
  if (!ticks) b.flash = 0.1;
  if (!g.headless && src !== 'han' && src !== 'jy' && !ticks) addFx(g, { k: 'txt', x: b.x + (Math.random() * 10 - 5), y: b.y - BEASTS[b.type].r - 4, s: String(Math.round(d)), col: b.crying > 0 ? '#b0412e' : '#2a241d', life: 0.6, max: 0.6, vy: -30, size: b.crying > 0 ? 14 : 11 });
  if (b.hp > 0) { if (b.skills.length) beastDoes(g, b, skillEvents('hit', b, { ...skillCtx(g, b, 0), dmg: d, el })); return d; }
  b.dead = true;
  g.money += b.reward;
  g.stats.kills += 1;
  if (src === 'yue' || src === 'fox') heroXp(g, b.reward);
  if (caughtWith(b.skills)) caught(g, b);
  else { emit(g, { kill: b.type, x: b.x, y: b.y, reward: b.reward }); if (b.carry) dropCarry(g, b); }
  if (b.skills.length) beastDoes(g, b, skillEvents('die', b, skillCtx(g, b, 0)));
  // a head struck down while the other stands is kept: the other may pull it back up (双龙; never one gone into the furnace)
  const twin = twinOf(b);
  if (twin != null && g.beasts.some((o) => o.id === twin && !o.dead)) g.fallen.push(b);
  return d;
}
function pickTarget(g, x, y, R, air) {
  let best = null, bv = 1e9;
  for (const b of g.beasts) {
    if (b.dead || (b.fly && !air)) continue;
    const dx = b.x - x, dy = b.y - y;
    if (dx * dx + dy * dy > R * R) continue;
    const rem = b.len - b.d;
    if (rem < bv) { bv = rem; best = b; }
  }
  return best;
}
/** 添剑's marks: the first, then the next nearest the furnace in reach (the first again when it stands alone). */
function swordMarks(g, tw, t, R, n) {
  const out = [t];
  for (let k = 1; k < n; k += 1) {
    let best = null, bv = 1e9;
    for (const b of g.beasts) {
      if (b.dead || out.includes(b) || dist(b, tw) > R) continue;
      const rem = b.len - b.d;
      if (rem < bv) { bv = rem; best = b; }
    }
    out.push(best ?? t);
  }
  return out;
}
function chain(g, tw, t, dmg, jumps = TOWERS.lei.jumps, stun = 0) {
  const hit = new Set(), pts = [[tw.x, tw.y - 26]];
  let cur = t;
  for (let j = 0; j <= jumps && cur; j += 1) {
    hit.add(cur); pts.push([cur.x, cur.y]); hurt(g, cur, dmg, 'lei'); dmg *= 0.8;
    if (stun && !BEASTS[cur.type].boss) cur.stunT = Math.max(cur.stunT ?? 0, stun);
    let nb = null, nd = 95 * 95;
    for (const b of g.beasts) { if (b.dead || hit.has(b)) continue; const dx = b.x - cur.x, dy = b.y - cur.y, dd = dx * dx + dy * dy; if (dd < nd) { nd = dd; nb = b; } }
    cur = nb;
  }
  if (!g.headless) { addFx(g, { k: 'bolt', pts, life: 0.25, max: 0.25 }); emit(g, { sound: 'zap' }); }
}

function beastsStep(g, dt) {
  for (const b of g.beasts) {
    if (b.dead) continue;
    if (b.slowT > 0) { b.slowT -= dt; if (b.slowT <= 0) b.slowF = 0; }
    if (b.stunT > 0) b.stunT -= dt;
    const C = BEASTS[b.type].cry;
    if (C) { // 合窳 cries like a baby: it stands, and its 护体灵光 thins
      if (b.crying > 0) b.crying -= dt;
      else { b.cry -= dt; if (b.cry <= 0) { b.cry = C.every; b.crying = C.for; emit(g, { cry: b.type }); } }
    }
    if (b.spooked > 0) b.spooked -= dt;
    if (b.sleepT > 0) b.sleepT -= dt;
    if (b.skills.length) beastDoes(g, b, skillEvents('tick', b, skillCtx(g, b, dt)));
    if (b.dead) continue;
    const pace = paceOf(b);
    b.z = pace.z;
    if (keepStep(g, b, dt)) continue;
    const free = !b.held && !pace.hold && !(b.stunT > 0) && !(b.crying > 0) && !(b.spooked > 0), move = free ? b.speed * (1 - b.slowF) * pace.speed * dt : 0;
    b.atWall = false;
    if (free && !(move > 0 && wallStep(g, b, dt, move))) b.d += move;
    b.flash -= dt;
    if (b.homeward && b.d <= 0) { fled(g, b); continue; }
    if (b.d < b.len) { place(g, b); continue; }
    if (stole(g, b)) continue;
    b.dead = true;
    letGoAll(g, b); // into the furnace: what it carried falls back (no blow made it let go)
    g.hp -= b.dmg;
    g.stats.leaks[b.type] = (g.stats.leaks[b.type] || 0) + 1;
    g.shake = Math.min(16, g.shake + 6 * b.dmg); g.furnFlash = 0.5;
    emit(g, { leak: b.dmg, sound: 'hit' });
    if (g.hp <= 0) { g.hp = 0; g.over = 'lose'; }
  }
}
/** A beast whose skill steals (狰's 偷, beast-skills.js `home`) at the furnace takes what it says, and turns back: true. The 炉火 it
    takes is gone until it is caught on the way back (caught); out at the road's head with it, gone for good (fled). */
function stole(g, b) {
  const got = homeOf(b);
  if (!got) return false;
  b.d = b.len - 1; b.homeward = true; b.carry = Math.min(got.take, g.hp);
  g.hp -= b.carry; g.furnFlash = 0.5;
  g.stats.stolen = (g.stats.stolen ?? 0) + b.carry;
  BEAST_DOES.say(g, b, { skill: got.skill });
  emit(g, { steal: b.type, carry: b.carry, x: b.x, y: b.y, sound: 'hit' });
  if (g.hp <= 0) { g.hp = 0; g.over = 'lose'; }
  place(g, b);
  return true;
}
/** Struck down, a thief is caught (the book's 萝卜, never a kill): what it carried is back. */
function caught(g, b) {
  const carry = b.carry ?? 0;
  if (carry) { g.hp = Math.min(HP, g.hp + carry); g.stats.stolen -= carry; b.carry = 0; }
  emit(g, { caught: b.type, carry, x: b.x, y: b.y, reward: b.reward, sound: 'kill' });
  addFx(g, { k: 'txt', x: b.x, y: b.y - BEASTS[b.type].r - 18, s: '擒', col: '#7a3b1e', life: 1.2, max: 1.2, vy: -18, size: 18, bold: true });
}
/** Struck down with what it dragged off (鯥's ox): that is back, as a caught thief's. */
function dropCarry(g, b) {
  g.hp = Math.min(HP, g.hp + b.carry); g.stats.stolen -= b.carry;
  emit(g, { dropped: b.type, carry: b.carry, x: b.x, y: b.y });
  b.carry = 0;
}
/** A thief out at the road's head with what it took: gone, and that with it. */
function fled(g, b) {
  b.dead = true; b.fled = true;
  g.stats.fled = (g.stats.fled ?? 0) + 1;
  emit(g, { fled: b.type, sound: 'hit' });
}
/** One kept by the road (a level's `keep`, 泗水路's 舅舅 asleep by the fire, 2026-10-21): a ground beast passing within `lure`
    of him turns off the road for him one time in `chance` (rolled once, seeded), walks straight at him and, within `r`,
    stops and gnaws (its `bite` a second) until it falls; his hp gone, the level is lost. True while it is his. */
export const keepNear = (g, b) => Boolean(g.keep && g.keep.hp > 0 && !b.fly && dist(b, g.keep) <= g.L.keep.r);
function keepStep(g, b, dt) {
  const K = g.L.keep;
  if (!K || !g.keep || g.keep.hp <= 0 || b.fly) return false;
  if (b.toKeep == null && dist(b, g.keep) <= (K.lure ?? K.r)) { b.toKeep = g.rnd() < (K.chance ?? 1); if (b.toKeep) emit(g, { keep: 'lured' }); }
  if (!b.toKeep) return false;
  b.flash -= dt;
  if (b.stunT > 0 || b.held) return true;
  if (!keepNear(g, b)) { // off the road, straight at him
    const dx = g.keep.x - b.x, dy = g.keep.y - b.y, d = Math.hypot(dx, dy) || 1, v = b.speed * (1 - b.slowF) * dt;
    b.x += dx / d * v; b.y += dy / d * v; b.face = dx >= 0 ? 1 : -1;
    return true;
  }
  if (!b.gnaw) { b.gnaw = true; emit(g, { keep: 'bitten', sound: 'hit' }); }
  g.keep.hp = Math.max(0, g.keep.hp - (BEASTS[b.type].bite || 0) * dt);
  g.keep.flash = 0.3;
  if (g.keep.hp <= 0) { g.over = 'lose'; g.lostBy = 'keep'; emit(g, { keep: 'fell' }); }
  return true;
}
// ── BEAST SKILLS (beast-skills.js decides what a skill does; here, what it means on this road) ──────────────────────
// A tower here is a talisman on its spot (its id: the spot's index). A beast is "in reach" once a talisman's range takes it
// in. A stilled talisman stands quiet (`stillT`); 合围's two come up on the road just past the first talisman the caller
// meets, never deeper than FLANK_DEEP of the road; a beast asleep (`sleepT`) is drawn lying low. A talisman can be carried
// off (`take`, 大成's 鬿雀) only while it is not upgraded, none other is carried, none was taken yet this wave, and it was never
// taken before; carried (`carried`: the carrier's id) it does nothing, can be neither sold nor upgraded, and is drawn under the
// bird; let go (struck, fallen, its time up, or the bird in the furnace) it is back on its spot for good (`back`). 双龙's second
// head walks the road TWIN_BEHIND behind the first, side by side, as one pair (`second`: drawn as its row's `twinArt`); a head
// struck down while the other stands is kept (`g.fallen`) where it fell, and pulled back up there, paying nothing again.
// (守墙关's core.js `twin` / `revive` say the same on its wall.)
const FLANK_AHEAD = 50, FLANK_DEEP = 0.7, TWIN_BEHIND = 64, TWIN_OFF = 12;
const takeable = (g, tw) => tw.lvl === 0 && !tw.back && g.takenWave !== g.wave && !g.towers.some((o) => o?.carried != null);
const towersFor = (g) => g.towers.flatMap((tw, i) => (tw && tw.carried == null ? [{ id: i, x: tw.x, y: tw.y, take: takeable(g, tw) }] : []));
const inReach = (g, b) => g.towers.some((tw) => tw && tw.carried == null && dist(tw, b) <= TOWERS[tw.type].range[tw.lvl]);
/** Every talisman `b` carries, let go: back on its spot. */
function letGoAll(g, b) {
  g.towers.forEach((tw, i) => { if (tw?.carried === b.id) BEAST_DOES.drop(g, b, { tower: i }); });
}
function skillCtx(g, b, dt) {
  return { beasts: g.beasts.filter((o) => !o.dead), fallen: g.fallen, towers: towersFor(g), dt, rnd: g.rnd, reach: inReach(g, b) };
}
/** Where 合围's two come up: the road just past the first talisman the caller has not yet passed, held short of the furnace. */
function flankAt(g, b) {
  const road = roadOfB(g, b), ahead = g.towers.filter(Boolean).map((tw) => nearestD(road, tw.x, tw.y)).filter((d) => d >= b.d).sort((x, y) => x - y)[0];
  return Math.max(b.d, Math.min((ahead ?? b.d) + FLANK_AHEAD, road.len * FLANK_DEEP));
}
/** The road distance nearest a point. */
function nearestD(road, x, y) {
  let best = 0, m = 1e9;
  for (const sg of road.segs) {
    const vx = sg.x2 - sg.x1, vy = sg.y2 - sg.y1, k = Math.max(0, Math.min(1, ((x - sg.x1) * vx + (y - sg.y1) * vy) / (sg.l * sg.l)));
    const d = Math.hypot(x - sg.x1 - vx * k, y - sg.y1 - vy * k);
    if (d < m) { m = d; best = sg.s + sg.l * k; }
  }
  return best;
}
/** What each thing a skill may do means here — every one of beast-skills.js DOES (tests/game-shoulu-skills.test.mjs holds it). */
export const BEAST_DOES = {
  say: (g, b, e) => addFx(g, { k: 'txt', x: b.x, y: b.y - BEASTS[b.type].r - 22 - (b.z ?? 0), s: skillName(e.skill), col: '#7a3b1e', life: 1.4, max: 1.4, vy: -16, size: 15, bold: true }),
  sleep: (g, b, e) => { b.sleepT = e.for; },
  flank(g, b, e) {
    const d = flankAt(g, b);
    for (let i = 0; i < e.n; i += 1) {
      const c = spawn(g, e.kind, 0, e.share, { d: d + i * 14, ri: b.ri });
      c.off = (i % 2 ? 1 : -1) * 6;
      place(g, c);
    }
  },
  heal(g, b, e) {
    const o = g.beasts.find((x) => x.id === e.id && !x.dead);
    if (o) o.hp = Math.min(o.max, o.hp + e.hp);
  },
  still(g, b, e) {
    const tw = g.towers[e.tower];
    if (tw) tw.stillT = Math.max(tw.stillT ?? 0, e.for);
    addFx(g, { k: 'txt', x: e.x, y: e.y - 40, s: '…', col: '#4a4038', life: e.for, max: e.for, vy: 0, size: 16 });
  },
  /** It carries a talisman off: the talisman goes quiet and rides under it. */
  snatch(g, b, e) {
    const tw = g.towers[e.tower];
    if (!tw || tw.carried != null) return;
    tw.carried = b.id; g.takenWave = g.wave;
    emit(g, { snatch: tw.type, x: tw.x, y: tw.y, sound: 'hit' });
  },
  /** Let go: the talisman is back on its spot, held tight from now on. */
  drop(g, b, e) {
    const tw = g.towers[e.tower];
    if (!tw || tw.carried !== b.id) return;
    tw.carried = null; tw.back = true; tw.cd = Math.max(tw.cd, 0.4);
    addFx(g, { k: 'txt', x: tw.x, y: tw.y - 48, s: '↓', col: '#7a3b1e', life: 0.8, max: 0.8, vy: 20, size: 18, bold: true });
  },
  /** The second head: as tough as the first (its `{ hp }` too), a step behind it on the road, walking with it. */
  twin(g, b, e) {
    const o = spawn(g, e.kind, 0, 1, { d: b.d - TWIN_BEHIND, ri: b.ri });
    o.second = true;
    o.hp = o.max = b.max; o.elite = b.elite; o.speed = b.speed;
    b.off = -TWIN_OFF; o.off = TWIN_OFF;
    place(g, b); place(g, o);
    pair(b, o);
  },
  /** A head down, pulled back up where it lies at `e.hp` (the pull drawn from the other): it pays no 灵石 a second time. */
  revive(g, b, e) {
    const o = g.fallen.find((x) => x.id === e.id);
    if (!o) return;
    g.fallen = g.fallen.filter((x) => x !== o);
    Object.assign(o, { dead: false, hp: Math.max(1, Math.round(e.hp)), held: false, stunT: 0, slowT: 0, slowF: 0, reward: 0, flash: 0.3 });
    g.beasts.push(o);
    emit(g, { revive: o.type, sound: 'wave' });
    addFx(g, { k: 'ping', x: o.x, y: o.y + 20, life: 0.8, max: 0.8 });
    addFx(g, { k: 'pull', x1: b.x, y1: b.y, x2: o.x, y2: o.y, life: 1.2, max: 1.2 });
  },
};
function beastDoes(g, b, events) {
  for (const e of events) BEAST_DOES[e.do](g, b, e);
}
function towersStep(g, dt) {
  for (const tw of g.towers) {
    if (!tw) continue;
    if (tw.carried != null) continue; // carried off by a beast's skill (食人): quiet under it
    if (TOWERS[tw.type].road) { tw.anim -= dt; continue; } // a 土墙 only stands (wallStep)
    const D = TOWERS[tw.type], L = tw.lvl, F = forkOf(tw), R = D.range[L] * (F?.range ?? 1), rate = D.rate[L] * (F?.rate ?? 1), dmg = D.dmg[L] * (F?.dmg ?? 1);
    tw.cd -= dt; tw.anim -= dt;
    if (tw.stillT > 0) { tw.stillT -= dt; continue; } // a beast's skill has it standing quiet (俯击)
    if (tw.cd > 0) continue;
    if (tw.type === 'han') {
      let any = false;
      const freeze = F?.freeze && ((tw.pulse = (tw.pulse ?? 0) + 1) % F.every === 0);
      for (const b of g.beasts) {
        if (b.dead) continue;
        const dx = b.x - tw.x, dy = b.y - tw.y;
        if (dx * dx + dy * dy > R * R) continue;
        any = true; b.slowT = 0.6; b.slowF = Math.max(b.slowF, F?.slow ?? D.slow[L]); hurt(g, b, dmg, 'han');
        if (freeze && !BEASTS[b.type].boss) b.stunT = Math.max(b.stunT ?? 0, F.freeze);
      }
      if (any) { tw.cd = rate; tw.anim = 0.4; addFx(g, { k: 'frost', x: tw.x, y: tw.y, r: R, life: 0.45, max: 0.45 }); } else { tw.cd = 0.1; if (freeze) tw.pulse -= 1; }
      continue;
    }
    if (tw.type === 'mu') { vine(g, tw, R, dmg, D.hold[L], rate); continue; }
    const t = pickTarget(g, tw.x, tw.y, R, D.air);
    if (!t) { tw.cd = 0.05; continue; }
    tw.cd = rate; tw.anim = 0.25; tw.ang = Math.atan2(t.y - tw.y, t.x - tw.x);
    // a level's `skin` may paint a talisman as something else (泗水路's 弹弓: `shot` 'stone' — drawn a stone, flying as a sword)
    if (tw.type === 'jian') for (const m of swordMarks(g, tw, t, R, F?.swords ?? 1)) g.proj.push({ k: 'sword', x: tw.x, y: tw.y - 24, t: m, lx: m.x, ly: m.y, speed: 560, dmg, ang: 0, ...(g.L.skin?.jian?.shot ? { look: g.L.skin.jian.shot } : {}) });
    // 火符 is lobbed at where the mark stood: a fast beast (狰) is gone when it lands, unless 寒符 holds it
    else if (tw.type === 'huo') g.proj.push({ k: 'fire', x: tw.x, y: tw.y - 24, t, lx: t.x, ly: t.y, speed: D.shot, dmg, splash: D.splash[L] * (F?.splash ?? 1), ang: 0, ...(F?.burn ? { burn: F.burn, dps: F.dps } : {}) });
    else if (tw.type === 'lei') { chain(g, tw, t, dmg, F?.jumps ?? D.jumps, F?.stun ?? 0); tw.anim = 0.3; }
  }
}
/** 木藤: the ground beast in reach nearest the furnace that is not held already is rooted `hold` s (a 大妖, TOWERS.mu.boss of it). */
function vine(g, tw, R, dmg, hold, rate) {
  let t = null, bv = 1e9;
  for (const b of g.beasts) {
    if (b.dead || b.fly || b.stunT > 0.2 || dist(b, tw) > R) continue;
    const rem = b.len - b.d;
    if (rem < bv) { bv = rem; t = b; }
  }
  if (!t) { tw.cd = 0.05; return; }
  tw.cd = rate; tw.anim = 0.3; tw.ang = Math.atan2(t.y - tw.y, t.x - tw.x);
  t.stunT = Math.max(t.stunT ?? 0, hold * (BEASTS[t.type].boss ? TOWERS.mu.boss : 1));
  hurt(g, t, dmg, 'mu');
  addFx(g, { k: 'vine', t, x: t.x, y: t.y, x0: tw.x, y0: tw.y, life: hold, max: hold });
}
function projStep(g, dt) {
  for (const p of g.proj) {
    if (p.done) continue;
    if ((p.k === 'sword' || p.k === 'stone') && p.t && !p.t.dead) { p.lx = p.t.x; p.ly = p.t.y; }
    else if (p.k === 'stone') { p.done = true; continue; }
    else if (p.k === 'sword') { // a sword whose mark fell finds the nearest other
      let nb = null, nd = 80 * 80;
      for (const b of g.beasts) { if (b.dead) continue; const dx = b.x - p.x, dy = b.y - p.y, dd = dx * dx + dy * dy; if (dd < nd) { nd = dd; nb = b; } }
      if (nb) { p.t = nb; p.lx = nb.x; p.ly = nb.y; } else { p.done = true; continue; }
    }
    const dx = p.lx - p.x, dy = p.ly - p.y, dist = Math.hypot(dx, dy), mv = p.speed * dt;
    p.ang = Math.atan2(dy, dx);
    if (dist > mv + 4) { p.x += dx / dist * mv; p.y += dy / dist * mv; continue; }
    p.done = true;
    if (p.k === 'sword') { if (p.t && !p.t.dead) hurt(g, p.t, p.dmg, 'jian'); continue; }
    if (p.k === 'stone') { if (p.t && !p.t.dead) { hurt(g, p.t, p.dmg, 'stone'); p.t.spooked = 0.6; } continue; }
    for (const b of g.beasts) {
      if (b.dead || b.fly) continue;
      const ex = b.x - p.lx, ey = b.y - p.ly;
      if (ex * ex + ey * ey <= p.splash * p.splash) hurt(g, b, p.dmg * (b === p.t ? 1 : 0.75), 'huo');
    }
    if (p.burn) g.fires.push({ x: p.lx, y: p.ly, r: p.splash, t: p.burn, max: p.burn, dps: p.dps, by: 'huo', id: ++g.uid }); // 焚地
    addFx(g, { k: 'boom', x: p.lx, y: p.ly, r: p.splash, life: 0.45, max: 0.45 });
    emit(g, { sound: 'boom', boom: [p.lx, p.ly] });
  }
  g.proj = g.proj.filter((p) => !p.done);
}

const heroSay = (g, k) => { if (!g.headless) g.hero.say = { k, life: 2.4 }; };
function heroXp(g, n) {
  const h = g.hero;
  h.xp += n;
  if (h.lvl < 2 && h.xp >= hs(g).xp[h.lvl]) { h.lvl += 1; h.hp = hs(g).hp[h.lvl]; heroSay(g, 'grow'); emit(g, { heroUp: h.lvl }); }
}
function release(h) { for (const b of h.held) b.held = false; h.held = []; }
const groundNear = (g, p, R) => g.beasts.filter((b) => !b.dead && !b.fly && dist(b, p) <= R);

// ── 银月's skills, cast ──
function howl(g) {
  const h = g.hero, S = SKILLS.q;
  for (const b of groundNear(g, h, S.r)) { b.stunT = BEASTS[b.type].boss ? S.stun * 0.4 : S.stun; hurt(g, b, S.dmg[h.lvl], 'yue'); }
  h.cds.q = S.cd; h.cast = { k: 'q', t: 0.6, max: 0.6 };
  addFx(g, { k: 'howl', x: h.x, y: h.y - 8, r: S.r, life: 0.6, max: 0.6 });
  emit(g, { sound: 'howl', skill: 'q' });
  if (!g.howled) { g.howled = 1; heroSay(g, 'howl'); }
}
function castNow(g, key, at) {
  const h = g.hero, S = SKILLS[key];
  if (key === 'q') { howl(g); return; }
  const p = at.b ? { x: at.b.x, y: at.b.y } : at;
  if (Math.abs(p.x - h.x) > 1) h.face = p.x > h.x ? 1 : -1;
  h.cds[key] = S.cd; h.act = null;
  if (key === 'w') { // 月影扑: a dash no bite can touch, the strike on landing
    release(h);
    h.dash = { b: at.b ?? null, x: p.x, y: p.y };
    h.cast = { k: 'w', t: 0.3, max: 0.3 };
    emit(g, { sound: 'pounce', skill: 'w' });
  } else if (key === 'e') { // 狐火: a patch of blue fire on the ground
    g.fires.push({ x: p.x, y: p.y, r: S.r, t: S.dur, max: S.dur, id: ++g.uid });
    h.cast = { k: 'e', t: 0.55, max: 0.55 };
    emit(g, { sound: 'foxfire', skill: 'e' });
  } else if (key === 'r') { // 狐毛: 护体灵光 off, for a while
    h.hair -= 1;
    for (const b of g.beasts) if (!b.dead && dist(b, p) <= S.r) b.bareT = S.dur;
    h.cast = { k: 'r', t: 0.55, max: 0.55 };
    addFx(g, { k: 'hair', x: p.x, y: p.y, r: S.r, life: 0.9, max: 0.9 });
    emit(g, { sound: 'hair', skill: 'r' });
  }
}
function dashStep(g, dt) {
  const h = g.hero, d = h.dash, S = SKILLS.w;
  if (d.b && !d.b.dead) { d.x = d.b.x; d.y = d.b.y; }
  const dx = d.x - h.x, dy = d.y - h.y, L = Math.hypot(dx, dy), stop = d.b ? hs(g).reach * 0.6 : 0, mv = S.speed * dt;
  h.tx = d.x; h.ty = d.y;
  if (Math.abs(dx) > 1) h.face = dx > 0 ? 1 : -1;
  if (L - stop > mv) { h.x += dx / L * mv; h.y += dy / L * mv; return; }
  if (L > stop) { h.x += dx / L * (L - stop); h.y += dy / L * (L - stop); }
  h.dash = null; h.anim = 0.25; h.cd = Math.min(h.cd, 0.3);
  const land = { x: d.b ? d.b.x : h.x, y: d.b ? d.b.y : h.y };
  for (const b of groundNear(g, land, S.r)) hurt(g, b, S.dmg[h.lvl] * (b === d.b || !d.b ? 1 : 0.5), 'yue');
  addFx(g, { k: 'pounce', x: land.x, y: land.y, r: S.r, life: 0.4, max: 0.4 });
  emit(g, { sound: 'bite' });
  if (d.b && !d.b.dead && !h.orders.length) h.foe = d.b;
}
function firesStep(g, dt) {
  for (const f of g.fires) {
    f.t -= dt;
    for (const b of g.beasts) {
      if (b.dead || b.fly || dist(b, f) > f.r) continue;
      if (f.by) hurt(g, b, f.dps * dt, f.by); // a talisman's ground (焚地): its own fire, its own element
      else b.burnT = SKILLS.e.burn; // 狐火
    }
  }
  g.fires = g.fires.filter((f) => f.t > 0);
  for (const b of g.beasts) {
    if (b.bareT > 0) b.bareT -= dt;
    if (b.burnT > 0) { b.burnT -= dt; hurt(g, b, SKILLS.e.dps * dt, 'fox'); }
  }
}

// ── 银月's will: her orders, else her post (engage, leash, wander) ──
const go = (p, speed) => ({ x: p.x, y: p.y, speed }); // no speed: the hero's own (heroStep)
function ordersGoal(g) {
  const h = g.hero;
  while (h.orders.length) {
    const o = h.orders[0];
    if (o.k === 'move') {
      if (dist(h, o) > 2) return go(o);
      h.post = { x: o.x, y: o.y }; h.orders.shift(); h.wanderT = 3; continue;
    }
    if (o.k === 'attack') {
      // done with it, she goes back to her post — a tower defense wants her on her choke point, not where it fell (Hanli 10-20)
      if (o.b.dead || dist(h, o.b) > o.lose) { h.orders.shift(); if (!h.orders.length) h.homing = true; h.foe = null; continue; }
      h.foe = o.b;
      return dist(h, o.b) > standOff(g) ? go(o.b) : null;
    }
    // a cast she walks into range for
    const S = SKILLS[o.key], p = aimPos(o.at);
    if ((o.at.b && o.at.b.dead) || !skillState(g, o.key).ready) { h.orders.shift(); continue; }
    if (dist(h, p) > S.range) return go(p);
    h.orders.shift(); castNow(g, o.key, o.at);
    return null;
  }
  return undefined;
}
function idleGoal(g, dt) {
  const h = g.hero, post = h.post;
  if (h.homing) { if (dist(h, post) > 2) return go(post); h.homing = false; }
  if (dist(h, post) > hs(g).leash) { h.foe = null; h.homing = true; return go(post); }
  if (h.held.length) { h.foe = h.held.includes(h.foe) ? h.foe : h.held[0]; return null; }
  if (h.foe && (h.foe.dead || h.foe.fly || dist(h.foe, h) > hs(g).acquire * 1.3)) h.foe = null;
  if (!h.foe) { // acquire: the nearest ground beast in sight, and inside the leash
    let bd = 1e9;
    for (const b of g.beasts) {
      if (b.dead || b.fly || dist(b, post) > hs(g).acquire || dist(b, h) > hs(g).acquire) continue;
      const v = hs(g).meet ? b.d : dist(b, h); // the guard's choice: meet the one still coming, not chase the one gone by
      if (v < bd) { bd = v; h.foe = b; }
    }
  }
  if (h.foe) { h.act = null; h.wanderTo = null; return dist(h, h.foe) > standOff(g) ? go(h.foe) : null; }
  if (dist(h, post) > hs(g).wander + 4 && !h.wanderTo) return go(post);
  // nothing near: she wanders a little, sniffs, sits, flicks her tail
  if (h.wanderTo) {
    if (dist(h, h.wanderTo) > 1.5) return go(h.wanderTo, hs(g).speed * 0.3);
    h.wanderTo = null;
    h.act = { k: ['sniff', 'sit', 'flick'][Math.floor(h.rnd() * 3)], t: 1.2 + h.rnd() * 1.6 };
  }
  if (h.act) { h.act.t -= dt; if (h.act.t <= 0) h.act = null; }
  h.wanderT -= dt;
  if (h.wanderT <= 0) {
    h.wanderT = 3 + h.rnd() * 4;
    const a = h.rnd() * Math.PI * 2, r = (0.4 + h.rnd() * 0.6) * hs(g).wander;
    h.wanderTo = { x: clampX(post.x + Math.cos(a) * r), y: clampY(post.y + Math.sin(a) * r * 0.6) };
  }
  return null;
}
/** Standing: she holds up to two ground beasts in reach, bites her foe (or one she holds, or the nearest), and is bitten. */
function fight(g, dt) {
  const h = g.hero;
  for (const b of g.beasts) {
    if (h.held.length >= hs(g).block) break;
    if (b.dead || b.fly || b.held || BEASTS[b.type].leap) continue;
    if (dist(b, h) < hs(g).reach) { b.held = true; h.held.push(b); }
  }
  if (!h.held.length) h.hp = Math.min(hs(g).hp[h.lvl], h.hp + hs(g).regen * dt);
  for (const b of h.held) h.hp -= (BEASTS[b.type].bite || 0) * biteBy(b) * dt; // 野猪's 顶 gores the one who holds it
  if (h.cd <= 0) {
    let t = h.foe && !h.foe.dead && dist(h.foe, h) < hs(g).reach + 12 ? h.foe : h.held[0] || null;
    if (!t) {
      let bd = hs(g).reach + 12;
      for (const b of g.beasts) { if (b.dead || b.fly) continue; const d = dist(b, h); if (d < bd) { bd = d; t = b; } }
    }
    if (t) { h.face = t.x >= h.x ? 1 : -1; h.anim = 0.25; h.cd = hs(g).rate; hurt(g, t, hs(g).dmg[h.lvl], 'yue'); emit(g, { sound: 'bite' }); } else if (!throwStone(g)) h.cd = 0.1;
  }
}
/** 小满's stones (a story level's `hero.throw`): at the beast he was sent after, else the one nearest the fire, within range. */
function throwStone(g) {
  const T = g.THROW, h = g.hero;
  if (!T) return false;
  let t = h.foe && !h.foe.dead && !h.foe.fly && dist(h.foe, h) <= T.range ? h.foe : null;
  if (!t) { let bv = 1e9; for (const b of g.beasts) { if (b.dead || b.fly || dist(b, h) > T.range) continue; const v = b.len - b.d; if (v < bv) { bv = v; t = b; } } }
  if (!t) return false;
  h.face = t.x >= h.x ? 1 : -1; h.anim = 0.3; h.cd = T.rate; h.threw = 0.3;
  g.proj.push({ k: 'stone', x: h.x, y: h.y - 22, t, lx: t.x, ly: t.y, speed: T.speed ?? 420, dmg: T.dmg, ang: 0 });
  emit(g, { sound: 'throw' });
  return true;
}
function heroStep(g, dt) {
  const h = g.hero;
  for (const k of SKEYS) h.cds[k] = Math.max(0, h.cds[k] - dt); // cooldowns run even while she is away
  if (h.cast) { h.cast.t -= dt; if (h.cast.t <= 0) h.cast = null; }
  if (h.dead > 0) {
    h.dead -= dt;
    if (h.dead <= 0) {
      h.dead = 0; h.hp = hs(g).hp[h.lvl]; h.x = h.tx = g.home.x; h.y = h.ty = g.home.y;
      h.post = { ...g.home }; h.orders = []; h.foe = null; h.homing = false; heroSay(g, 'back');
    }
    return;
  }
  if (h.hp <= 0 && !h.dash) { heroDown(g); return; }
  h.anim -= dt; h.cd -= dt;
  h.held = h.held.filter((b) => !b.dead);
  if (h.dash) { h.moving = true; dashStep(g, dt); return; }
  if (h.auto.q && h.cds.q <= 0) { // 啸月 on autocast: a crowd of three, or the boss
    const n = groundNear(g, h, SKILLS.q.r);
    if (n.length >= 3 || n.some((b) => BEASTS[b.type].boss)) howl(g);
  }
  let goal = ordersGoal(g);
  if (h.dash) { h.moving = true; return; }
  if (goal === undefined) goal = idleGoal(g, dt);
  if (goal && dist(h, goal) > 1) {
    release(h);
    const dx = goal.x - h.x, dy = goal.y - h.y, L = Math.hypot(dx, dy), mv = Math.min(L, (goal.speed ?? hs(g).speed) * dt);
    h.x += dx / L * mv; h.y += dy / L * mv; h.tx = goal.x; h.ty = goal.y;
    if (Math.abs(dx) > 1) h.face = dx > 0 ? 1 : -1;
    h.moving = true;
    return;
  }
  h.moving = false; h.tx = h.x; h.ty = h.y;
  fight(g, dt);
  if (h.hp <= 0) heroDown(g);
}
function heroDown(g) {
  const h = g.hero;
  h.hp = 0; h.dead = hs(g).respawn; h.say = null; h.cast = null; h.act = null; h.dash = null; h.moving = false;
  release(h); h.orders = []; h.foe = null; h.homing = false; h.wanderTo = null;
  emit(g, { heroDown: hs(g).respawn });
}

/** The sim's 银月: a plain autocast policy (啸月 is on autocast already). 狐毛 on the boss; 月影扑 on the
    ground beast nearest her; 狐火 where three or more stand close. She keeps her post; the bot never moves her. */
export function heroBot(g) {
  const h = g.hero;
  if (h.dead > 0 || h.dash || h.orders.length) return;
  const inR = (R) => groundNear(g, h, R);
  const crowd = (list, R, pick = () => true) => {
    let best = null, bn = 0;
    for (const b of list) { const n = list.filter((c) => pick(c) && dist(b, c) <= R).length; if (n > bn) { bn = n; best = b; } }
    return { best, n: bn };
  };
  if (skillState(g, 'r').ready) {
    const boss = inR(SKILLS.r.range).find((b) => BEASTS[b.type].boss);
    if (boss) cast(g, 'r', { b: boss });
  }
  if (skillState(g, 'e').ready) {
    const c = crowd(inR(SKILLS.e.range), SKILLS.e.r);
    if (c.best && (c.n >= 3 || BEASTS[c.best.type].boss)) cast(g, 'e', { x: c.best.x, y: c.best.y });
  }
  if (skillState(g, 'w').ready) {
    const list = inR(SKILLS.w.range);
    if (list.length) cast(g, 'w', { b: list.reduce((a, b) => (dist(b, h) < dist(a, h) ? b : a)) });
  }
}

/** One step of `dt` seconds: the countdown, the spawns, the beasts, 银月, the towers, the shots. */
export function step(g, dt) {
  if (g.over) return g;
  g.t += dt;
  while (g.queue.length && g.queue[0].at <= g.t) { const e = g.queue.shift(); spawn(g, e.type, e.elite, e.more, null, e.ri); }
  if (g.wave < waves(g) && !g.queue.length) { g.nextTimer -= dt; if (g.nextTimer <= 0) callWave(g, false); }
  jieyinFlyStep(g);
  if (g.over) return g;
  beastsStep(g, dt);
  heroStep(g, dt);
  firesStep(g, dt);
  towersStep(g, dt);
  projStep(g, dt);
  g.beasts = g.beasts.filter((b) => !b.dead);
  if (g.fallen.length) g.fallen = g.fallen.filter((f) => g.beasts.some((o) => o.id === twinOf(f))); // its other head gone too: down for good
  if (!g.over && g.wave === waves(g) && !g.queue.length && !g.beasts.length) { g.over = 'win'; g.wonAt = g.t; }
  return g;
}
/** Stars: ★★★ the 炉火 whole AND the level cleared by its `par` s (Hanli 10-21: fast clears are 结印's help); ★★ 炉火
    from 6; else ★. A level with no par: 炉火 alone. */
export const starsOf = (hp, t = 0, par = null) => (hp >= HP && (par == null || t <= par) ? 3 : hp >= 6 ? 2 : 1);
/** A won game's stars: the 炉 left against the level's `stars` [★★★, ★★] (on the row, 雪夜柴垛's 柴垛, 2026-10-22); else
    starsOf (炉火 and `par`). */
export const starsFor = (g) => { const s = g.L.stars; return s ? (g.hp >= s[0] ? 3 : g.hp >= s[1] ? 2 : 1) : starsOf(g.hp, g.wonAt ?? g.t, g.L.par); };
/** Waves held: all on a win; else the ones fully past. */
export const cleared = (g) => (g.over === 'win' ? waves(g) : (g.queue.length || g.beasts.length) ? Math.max(0, g.wave - 1) : g.wave);

// ── The board's input, as 魔兽争霸 III reads it (pure, so a later shell keeps it) ──────────────────
// `sel`: { hero, spot, aim } — 银月 selected; the build spot / talisman whose menu is open (-1 none); the skill being aimed.
// She stays selected through her orders; selecting a spot, clicking her again, Esc, or (mouse) a click on empty ground ends it.
export const noSel = () => ({ hero: false, spot: -1, aim: null });
const heroHit = (h, p, touch) => h.dead <= 0 && Math.hypot(p.x - h.x, p.y - (h.y - 20)) < (touch ? 40 : 34);
function spotHit(g, p) {
  let hit = -1, bd = 34 * 34;
  g.L.spots.forEach(([x, y], i) => { const dx = p.x - x, dy = p.y - (g.towers[i] ? y - 12 : y), d = dx * dx + dy * dy; if (d < bd) { bd = d; hit = i; } });
  return hit;
}
/** A selection that still holds: she can't stay selected while she is away (and isn't reselected when she's back). */
export const keepSel = (g, sel) => (sel.hero && g.hero.dead > 0 ? { ...sel, hero: false, aim: null } : sel);
/** Aim a skill (Q W E R): one that needs no aim is cast at once. Returns { sel, did }: 'cast' · 'aim' · 'no' (locked, cooling, no charge). */
export function pressSkill(g, sel, key) {
  if (!skillState(g, key).ready) return { sel, did: 'no' };
  if (!SKILLS[key].aim) { cast(g, key); return { sel: { ...sel, hero: true, spot: -1, aim: null }, did: 'cast' }; }
  return { sel: { ...sel, hero: true, spot: -1, aim: key }, did: 'aim' };
}
/** A key: q w e r (skills), 1 / F1 (select her; twice quickly: centre on her), Escape. `t`: now, in seconds. */
export function pressKey(g, sel, key, t = 0) {
  const k = key.length === 1 ? key.toLowerCase() : key;
  if (SKILLS[k]) return pressSkill(g, sel, k);
  if (k === '1' || k === 'F1') {
    if (g.hero.dead > 0) return { sel, did: null };
    const twice = sel.hero && t - (sel.at ?? -9) < 0.4;
    return { sel: { hero: true, spot: -1, aim: null, at: t }, did: twice ? 'centre' : 'select' };
  }
  if (k === 'Escape') return { sel: sel.aim ? { ...sel, aim: null } : noSel(), did: 'cancel' };
  return { sel, did: null };
}
/** A click or a tap on the board. `p`: { x, y, button (0 left / 2 right), shift, touch }. Returns { sel, did, spot? }:
    did 'select' · 'deselect' · 'move' · 'attack' · 'cast' · 'spot' (open its menu) · 'cancel' · null. */
export function pointer(g, sel, p) {
  const h = g.hero, alive = h.dead <= 0;
  if (sel.aim) { // aiming: a left click casts there, a right click cancels
    if (p.button === 2) return { sel: { ...sel, aim: null }, did: 'cancel' };
    const b = SKILLS[sel.aim].aim === 'any' ? beastAt(g, p.x, p.y, p.touch ? 22 : 14) : null;
    const ok = cast(g, sel.aim, b ? { b } : { x: p.x, y: p.y }, p.shift);
    return { sel: { ...sel, aim: null }, did: ok ? 'cast' : 'no' };
  }
  if (p.button === 2) { // right click: her order, wherever the selection was
    if (!alive) return { sel, did: null };
    const b = beastAt(g, p.x, p.y);
    const did = b ? (orderAttack(g, b, p.shift) ? 'attack' : orderMove(g, p.x, p.y, p.shift) && 'move') : (orderMove(g, p.x, p.y, p.shift) && 'move');
    return { sel: { ...sel, hero: true, spot: -1 }, did };
  }
  if (heroHit(h, p, p.touch)) return { sel: { ...sel, hero: !sel.hero, spot: -1 }, did: sel.hero ? 'deselect' : 'select' };
  const s = spotHit(g, p);
  if (s >= 0) return s === sel.spot ? { sel: { ...sel, spot: -1 }, did: 'deselect' } : { sel: { ...sel, hero: false, spot: s }, did: 'spot', spot: s };
  if (p.touch && sel.hero && alive) { // the phone: tap her, then each tap is an order
    const b = beastAt(g, p.x, p.y, 22);
    if (b && orderAttack(g, b, p.shift)) return { sel, did: 'attack' };
    orderMove(g, p.x, p.y, p.shift);
    return { sel, did: 'move' };
  }
  return { sel: noSel(), did: sel.hero || sel.spot >= 0 ? 'deselect' : null };
}

// ── The sim: a player's build, headless ────────────────────────────────────────────────────────
/** How much road (and flier line, for a tower that strikes the air) a spot sees at a range. */
export function coverage(L, x, y, R, air = 0) {
  let n = 0;
  for (const road of L.roads ?? [L.road]) for (let d = 0; d < road.len; d += 8) { const p = posOnPath(road, d); if ((p.x - x) ** 2 + (p.y - y) ** 2 <= R * R) n += 1; }
  if (air && L.air) for (let d = 0; d < L.airLen; d += 8) {
    const k = d / L.airLen, ax = L.air.x + (L.furn.x - L.air.x) * k, ay = L.air.y + (L.furn.y - 18 - L.air.y) * k;
    if ((ax - x) ** 2 + (ay - y) ** 2 <= R * R) n += air;
  }
  return n;
}
// a flier is only an air talisman's to stop: its line counts thrice
function bestSpot(g, type) {
  let bi = -1, bv = -1;
  g.L.spots.forEach((_, i) => { if (!canTake(g, i, type, false)) return; const v = spotWorth(g, i, type); if (v > bv) { bv = v; bi = i; } });
  return bi;
}
/** A spot a player would lay `type` on: it takes it (its kind, not under water nor going under — the lead says which go under),
    or, `dig`, it is buried and would take it once dug. */
function canTake(g, i, type, digs) {
  const at = spotTakes(g, i);
  if (g.L.flood?.spots.includes(i)) return false;
  if (at === 'rubble' ? !digs : !['road', 'any'].includes(at)) return false;
  return kindsFor(g, i).includes(type);
}
/** What a spot is worth to `type`: the road it sees (and the fliers' line, thrice, for a talisman that strikes the air) — or, a
    土墙 on the road, how many talismans stand in reach of it (a wall is laid where it is shot over), the nearer the furnace the better. */
function spotWorth(g, i, type) {
  const D = TOWERS[type], [x, y] = g.L.spots[i];
  if (D.road) {
    const near = g.towers.filter((tw) => tw && !TOWERS[tw.type].road && dist(tw, { x, y }) <= TOWERS[tw.type].range[tw.lvl]).length;
    return near * 100 + (wallOf(g, 0, x, y).on.find((d) => d != null) ?? 0) / 10;
  }
  const fliers = beastsOf(g.L).some((t) => fliesOn(g.L, t));
  return coverage(g.L, x, y, D.range[0], D.air && fliers ? 3 : 0);
}
function upgradeCheapest(g, only) {
  let bi = -1, bc = 1e9;
  g.towers.forEach((tw, i) => { if (!tw || tw.lvl >= 2 || (only && !only.has(i))) return; const c = upgradeCost(tw); if (c < bc) { bc = c; bi = i; } });
  if (bi >= 0 && g.money >= bc) upgrade(g, bi);
}
/** A build order played greedily: each talisman to the free spot that sees the most road; a talisman
    not yet unlocked waits its wave (the next one goes first); when the order is done, or the spots are
    full, the cheapest upgrade. `cap`: build no more than that many, then only upgrade them. */
function recipe(order, { cap = Infinity, first = 4 } = {}) {
  return (g) => {
    g._done = g._done || new Set();
    const built = g.towers.filter(Boolean).length;
    // past the first few, every other spend is an upgrade
    if (built >= first && g._up) { const before = g.money; upgradeCheapest(g); if (g.money < before) g._up = false; else if (!g.towers.some((t) => t && t.lvl < 2)) g._up = false; return; }
    if (built < cap) {
      const i = order.findIndex((t, k) => !g._done.has(k) && g.L.towers.includes(t) && !locked(g, t));
      const k = order.findIndex((t, k2) => !g._done.has(k2) && g.L.towers.includes(t));
      if (i >= 0) {
        const s = bestSpot(g, order[i]);
        if (s < 0) g._done.add(i);
        else if (build(g, s, order[i])) { g._done.add(i); g._up = true; }
        return;
      }
      if (k >= 0) return; // saving for one still locked
    }
    upgradeCheapest(g);
  };
}
export const MIXED = ['huo', 'jian', 'han', 'huo', 'lei', 'jian', 'lei', 'huo', 'han', 'jian', 'lei', 'jian'];
// a level with fliers: the swords come first (the wave preview shows them coming)
export const MIXED_AIR = ['jian', 'huo', 'jian', 'han', 'lei', 'huo', 'lei', 'jian', 'han', 'huo', 'lei', 'jian'];
const mixed = [recipe(MIXED), recipe(MIXED_AIR)];

/* A human-like player — the bot the balance is tuned for (Hanli 10-20: a game tuned by perfect bots alone, never by
   an open-source game's players, must lean gentle). Not optimal, on purpose: one of a few sensible plans, the spot
   picked among the better ones, not always the best; each build and upgrade 1–2 s after it could have been made;
   银月 moved only now and then (every ~10 s, toward the busiest stretch of road); her skills cast late (0.5–1 s after
   ready), 月影扑 and 狐火 sometimes forgotten for a while; 狐毛 kept for the boss; never a wave called early. */
const HUMAN_PLANS = [
  ['huo', 'jian', 'han', 'huo', 'jian', 'lei', 'huo', 'jian', 'lei', 'han', 'huo', 'jian'],
  ['jian', 'huo', 'jian', 'huo', 'han', 'lei', 'jian', 'huo', 'lei', 'jian', 'han', 'huo'],
  ['huo', 'huo', 'jian', 'han', 'jian', 'lei', 'huo', 'lei', 'jian', 'han', 'huo', 'jian'],
];
// fliers on the level: the lead-in says fire can't reach them, so a sword or two goes up early
const HUMAN_PLANS_AIR = [
  ['jian', 'huo', 'jian', 'han', 'huo', 'lei', 'jian', 'lei', 'huo', 'han', 'jian', 'huo'],
  ['huo', 'jian', 'jian', 'huo', 'lei', 'han', 'jian', 'lei', 'huo', 'jian', 'han', 'huo'],
  ['jian', 'jian', 'huo', 'han', 'lei', 'huo', 'jian', 'lei', 'huo', 'han', 'jian', 'huo'],
];
function humanOf(g) {
  if (g._hb) return g._hb;
  const rnd = rng(`${g.seed}|human`), air = beastsOf(g.L).some((t) => fliesOn(g.L, t));
  const plans = air ? HUMAN_PLANS_AIR : HUMAN_PLANS;
  g._hb = { rnd, plan: planFor(g.L, plans[Math.floor(rnd() * plans.length)]), next: 0, act: null, moveT: 8 + rnd() * 4, sk: {} };
  return g._hb;
}
/** A plan on a level that lays 褚先生's 木藤 or 土墙 too: a vine after the first few and one later; a wall once a few talismans stand,
    and again now and then (a wall bitten through is raised again where it stood). */
function planFor(L, plan) {
  const out = [...plan];
  if (L.towers.includes('tu')) for (const at of [3, 7, 11, 15, 19]) out.splice(at, 0, 'tu');
  if (L.towers.includes('mu')) { out.splice(3, 0, 'mu'); out.splice(9, 0, 'mu'); }
  return out;
}
/** A free spot for a talisman: among the three that see the most road, the better ones likelier. */
function humanSpot(g, type, rnd, o) {
  // a buried spot is worth a little less: it costs the digging (瓦砾)
  const free = g.L.spots.map((_, i) => ({ i, v: canTake(g, i, type, true) ? spotWorth(g, i, type) * (g.buried.has(i) ? 0.8 : 1) : -1 }))
    .filter((s) => s.v >= 0).sort((a, b) => b.v - a.v).slice(0, 3);
  if (!free.length) return -1;
  const r = o.best ? 0 : rnd();
  return free[r < 0.55 || free.length === 1 ? 0 : r < 0.85 || free.length === 2 ? 1 : 2].i;
}
/** What the player means to do next: the plan's next talisman (the next one open, if that one is locked), or an upgrade. */
// what a player builds when a beast gets through: a sword for what flies, the talisman whose element it is weak to (犰狳: 剑), a
// sword for what shrugs fire off (蛫), frost for what leaps — read from its open skills (beast-skills.js), never named here
function answerTo(L, type, B = BEASTS[type]) {
  if (fliesOn(L, type)) return 'jian';
  const open = openOn(L, type), weak = TOWER_OF[weakTo(open)];
  if (weak) return weak;
  if (wardsOff(open) === 'huo') return 'jian';
  return B.leap ? 'han' : null;
}
/** The fork a player takes for a talisman's 三重, from the beasts on the board (every bot's, and a plain `upgrade`'s): 穿心 where a
    big one comes (a 大妖, or a beast of 100 life or more), else 添剑; 焚地 where the slow ones are two in five of the ground beasts or
    no pack reaches eight, else 爆炎; 冰封 where a quick one comes (its row's speed 60 or more: 狰 狼 豺 赤狐 从从) and no 大妖 (冰封 never
    holds one), else 霜降; 天雷 where a 大妖 comes, else 连雷 (2026-12-13: 焚地 was never taken, 霜降 once — each way is now taken
    on some level, tests/game-shoulu-forks.test.mjs). */
/** The share of a level's ground beasts (by head) that walk slow (speed 30 or less: 犰狳 熊 当康 蛫 軨軨, the 大妖): what lingers in a
    burning ground. */
function slowShare(L) {
  let slow = 0, all = 0;
  for (const w of L.waves) for (const [t, n] of w) { if (fliesOn(L, t)) continue; all += n; if (BEASTS[t].speed <= 30) slow += n; }
  return all ? slow / all : 0;
}
export function forkPick(g, type) {
  const kinds = beastsOf(g.L), B = kinds.map((k) => BEASTS[k]);
  if (type === 'jian') return B.some((b) => b.boss || b.hp >= 100) ? 'pierce' : 'more';
  if (type === 'huo') return slowShare(g.L) >= 0.4 || !g.L.waves.some((w) => w.some(([, n]) => n >= 8)) ? 'ground' : 'blast';
  if (type === 'han') return !B.some((b) => b.boss) && B.some((b) => !b.boss && b.speed >= 60) ? 'freeze' : 'slow';
  return B.some((b) => b.boss) ? 'strike' : 'chain';
}
function humanWant(g, hb) {
  // the furnace was hit: the answer to what hit it goes to the front of the plan (once for each two that got through)
  for (const [type, n] of Object.entries(g.stats.leaks)) {
    const a = answerTo(g.L, type), seen = hb.leaks?.[type] ?? 0;
    if (!a || n < seen + 2 || !g.L.towers.includes(a)) continue;
    (hb.leaks ??= {})[type] = n;
    hb.plan = [a, ...hb.plan];
  }
  const built = g.towers.filter(Boolean).length, full = built >= g.L.spots.length || hb.next >= hb.plan.length;
  // a 土墙 is raised higher only once it is half bitten through (raising it makes it whole)
  const ups = g.towers.map((tw, i) => (tw && tw.lvl < 2 && (!TOWERS[tw.type].road || tw.hp < tw.max / 2) ? i : -1)).filter((i) => i >= 0);
  if (!full && (built < 3 || !ups.length || hb.rnd() < 0.55)) {
    for (let k = hb.next; k < hb.plan.length; k += 1) {
      const t = hb.plan[k];
      if (!g.L.towers.includes(t)) continue;
      if (locked(g, t)) continue;
      return { k: 'build', type: t, idx: k };
    }
  }
  if (!ups.length) return null;
  // the cheapest upgrade, now and then just the one she likes
  const i = hb.rnd() < 0.7 ? ups.reduce((a, b) => (upgradeCost(g.towers[b]) < upgradeCost(g.towers[a]) ? b : a)) : ups[Math.floor(hb.rnd() * ups.length)];
  return { k: 'up', i };
}
function humanBuild(g, hb, o) {
  if (!hb.act) { hb.act = humanWant(g, hb); hb.at = null; if (!hb.act) return; }
  const a = hb.act;
  const cost = a.k === 'build' ? TOWERS[a.type].cost[0] : g.towers[a.i] ? upgradeCost(g.towers[a.i]) : Infinity;
  if (a.k === 'up' && (!g.towers[a.i] || g.towers[a.i].lvl >= 2)) { hb.act = null; return; }
  if (g.money < cost) { hb.at = null; return; }
  if (hb.at === null) { hb.at = g.t + (o.delay ? 1 + hb.rnd() : 0); if (o.delay) return; } // she notices she can afford it, a beat later
  if (g.t < hb.at) return;
  if (a.k === 'build') {
    const s = humanSpot(g, a.type, hb.rnd, o);
    if (s >= 0 && g.buried.has(s)) { if (g.money < cost + g.L.dig) { hb.at = null; return; } dig(g, s); } // dig it out first
    if (s >= 0 && build(g, s, a.type)) { hb.plan = [...hb.plan]; hb.plan.splice(a.idx, 1); }
    else if (s < 0) { hb.plan = [...hb.plan]; hb.plan.splice(a.idx, 1); } // nowhere it goes now (every road spot walled, the rest under water): the next
  } else upgrade(g, a.i);
  hb.act = null;
}
/** The busiest stretch of the road's lower half: the ground beast (past 40% of its road) with the most others within 80. */
function busiest(g) {
  const list = g.beasts.filter((b) => !b.dead && !b.fly && b.d > b.len * 0.4); // the ones that got past the first talismans
  let best = null, bn = 0;
  for (const b of list) { const n = list.filter((c) => dist(b, c) <= 80).length; if (n > bn) { bn = n; best = b; } }
  return best;
}
function humanHero(g, hb, o) {
  const h = g.hero;
  if (h.dead > 0) return;
  hb.moveT -= 0.25;
  if (o.move && hb.moveT <= 0) {
    hb.moveT = 8 + hb.rnd() * 4;
    // not while she has beasts in her jaws, nor when the crowd is coming to her anyway; else onto the road where it is
    const b = h.held.length ? null : busiest(g);
    // she stays about her stretch of road: a player doesn't send the guard across the board
    if (b && dist(b, h.post) > hs(g).acquire) {
      const p = posOnPath(roadOfB(g, b), b.d), k = Math.min(1, 120 / Math.max(1, dist(p, g.home)));
      orderMove(g, g.home.x + (p.x - g.home.x) * k, g.home.y + (p.y - g.home.y) * k);
    }
  }
  if (h.dash || h.orders.length) return;
  const groundIn = (R) => groundNear(g, h, R);
  for (const key of ['r', 'e', 'w']) {
    const st = skillState(g, key), sk = (hb.sk[key] ??= { at: null });
    if (!st.ready) { sk.at = null; continue; }
    if (sk.at === null) sk.at = o.late ? g.t + 0.5 + hb.rnd() * 0.5 + (key !== 'r' && hb.rnd() < 0.3 ? 4 + hb.rnd() * 6 : 0) : g.t; // late, and now and then forgotten
    if (g.t < sk.at) continue;
    if (key === 'r') { // 狐毛: the boss wave only
      const boss = groundIn(SKILLS.r.range).find((b) => BEASTS[b.type].boss);
      if (boss) cast(g, 'r', { b: boss });
    } else if (key === 'e') {
      const list = groundIn(SKILLS.e.range);
      let best = null, bn = 0;
      for (const b of list) { const n = list.filter((c) => dist(b, c) <= SKILLS.e.r).length; if (n > bn) { bn = n; best = b; } }
      if (best && (bn >= 3 || BEASTS[best.type].boss)) cast(g, 'e', { x: best.x, y: best.y });
    } else {
      const list = groundIn(SKILLS.w.range);
      if (list.length) cast(g, 'w', { b: list[Math.floor(hb.rnd() * list.length)] });
    }
    if (!skillState(g, key).ready) sk.at = null;
  }
}
/** The human-like player, called four times a second like every strategy. */
export const humanBot = (opts = {}) => {
  const o = { move: true, delay: true, best: false, late: true, ...opts };
  return (g) => { const hb = humanOf(g); humanBuild(g, hb, o); humanHero(g, hb, o); };
};
export const human = humanBot();

// every build but `none` plays 银月's skills too (`none`: she is left on 啸月's autocast alone)
const withHero = (pol) => (g) => { pol(g); heroBot(g); };
export const STRATS = {
  none: () => {},
  jian: withHero(recipe(Array(12).fill('jian'))),
  huo: withHero(recipe(Array(12).fill('huo'))),
  mixed: withHero((g) => mixed[beastsOf(g.L).some((t) => fliesOn(g.L, t)) ? 1 : 0](g)),
  // a thin first-timer: two talismans, then only upgrades them
  thin: withHero(recipe(['jian', 'huo'], { cap: 2 })),
  human,
};
/** Play a level headless: `strategy` a STRATS name or (g) => void, called four times a second. */
export function sim(row, strategy = 'mixed', { seed = 'sim', dt = 1 / 30 } = {}) {
  const pol = typeof strategy === 'function' ? strategy : STRATS[strategy];
  if (!pol) throw new Error(`unknown strategy ${strategy} (have: ${Object.keys(STRATS).join(',')})`);
  const g = newGame(row, { seed, headless: true });
  let lp = -1;
  while (!g.over && g.t < 4000) { if (g.t - lp >= 0.25) { pol(g); lp = g.t; } step(g, dt); }
  return { strategy: typeof strategy === 'string' ? strategy : 'custom', result: g.over || 'timeout', wave: g.wave, waves: waves(g), cleared: cleared(g),
    hp: Math.round(g.hp * 10) / 10, stars: g.over === 'win' ? starsFor(g) : 0, time: Math.round(g.t), money: g.money, kills: g.stats.kills, leaks: g.stats.leaks,
    towers: g.towers.map((t) => (t ? `${t.type}${t.lvl + 1}` : '·')).join(' ') };
}

// ── 结印: 小满's hand moves at the camera (doc/games.md § 手势斗法 › in 守家) ─────────────────────────────────────
// The dock is the shared one (games/jieyin/helper.js offerSeals); these are the host's two calls, pure. Hanli 10-21:
// 「把结印放到现有的塔防类游戏中」, 「用户结印失败, 或者不愿意使用摄像头, 塔防游戏也能正常完成, 不会影响剧情推进」 — nothing here
// runs unless a move is cast; every level is won without one (tests/game-shoulu-jieyin.test.mjs). `cfg`: jieyin.json
// `hosts.shoulu` with the level's `pace` laid on (shoulu.js jieyinCfg): `when` 'boss' (a 大妖 on the field) | 'always',
// `cool` s between casts, `bossMul` on the 大妖, `unit` (one power here, in hp) and the `moves` it offers. What a move
// does — its strength, shape (a spear from the furnace through the beast, a row, a ring), holds and look — is
// jieyin/spellbook.js's alone, the one place (Hanli 2026-12-06: 「可以，按守墙关的比例统一」).

/** The beast a cast goes to: the 大妖 first, then an elite (`aim` boss), else the one nearest the furnace. */
export function jieyinTarget(g, cfg = {}) {
  const live = g.beasts.filter((b) => !b.dead && b.d > 0);
  if (cfg.aim === 'boss') { const big = live.find((b) => BEASTS[b.type].boss) ?? live.find((b) => b.elite); if (big) return big; }
  return live.reduce((m, b) => (!m || b.d / b.len > m.d / m.len ? b : m), null);
}

/** For the dock: { on, ready, cool, coolOf, boss } — on: moves offered now; ready: one may fly now. */
export function jieyinState(g, cfg = {}) {
  const boss = g.beasts.find((b) => !b.dead && BEASTS[b.type].boss) ?? null, elite = g.beasts.find((b) => !b.dead && b.elite) ?? null;
  const when = String(cfg.when ?? 'boss').split('|'); // 'always' · 'boss' · 'elite', joined by |
  const on = Boolean(g && !g.over && (when.includes('always') || (when.includes('boss') && boss) || (when.includes('elite') && elite)));
  const cool = Math.max(0, (g.jy?.until ?? 0) - g.t);
  return { on, soon: !on && jieyinSoon(g, cfg), ready: on && cool <= 0 && Boolean(jieyinTarget(g, cfg)), cool, coolOf: cfg.cool ?? 0, boss: boss?.type ?? null, elite: elite?.type ?? null };
}

/** The ready card's moment (Hanli 10-28: 「结手印前给一个提示, 让用户准备好」): a `boss` offer, the wave out (none left to
    come) and the next one calling a 大妖. */
export function jieyinSoon(g, cfg = {}) {
  const when = String(cfg.when ?? 'boss').split('|');
  if (!g || g.over || when.includes('always') || !when.includes('boss') || g.queue.length || g.wave >= waves(g)) return false;
  return (g.L.waves[g.wave] ?? []).some(([type]) => BEASTS[type]?.boss);
}

/** A move cast: it flies (the page's `show`: a sword's loop, 冰 a fan of shards, 火 an arc — jieyin/flight.js; the sim and
    the tests land it at once), then its harm and hold fall on the target (and those round it) and each takes its number
    — the damage `hurt` really did (Hanli 10-28: 「显示伤害」). → true when it flew. */
export function jieyinCast(g, id, cfg = {}) {
  const m = (cfg.moves ?? []).find((x) => x.id === id), s = m && spellOf(m.jieyin ?? m.id);
  if (!s || !jieyinState(g, cfg).ready) return false;
  const move = m.jieyin ?? m.id, t = jieyinTarget(g, cfg), look = lookOf(move);
  const from = { x: g.L.furn.x, y: g.L.furn.y - 30 };
  const fly = g.show ? (g.calm ? 0.2 : look?.fly ?? 0.5) : 0, col = look?.rgb ?? '255,170,70';
  g.jy = { until: g.t + (cfg.cool ?? 0), last: id, casts: (g.jy?.casts ?? 0) + 1 };
  const p = { at: g.t + fly, m, move, t, cfg, from };
  // Seen (Hanli 10-28: 「剑诀可以出来一把飞剑, 飞一圈打中怪物」): the flight from the furnace, then its impact (draw.js → jieyin/fx-canvas.js).
  addFx(g, { k: 'jy', id: move, x0: from.x, y0: from.y, x: t.x, y: t.y, t, r: Math.max(46, s.radius ?? s.width ?? 0), col, fly, calm: g.calm, life: fly + 0.9, max: fly + 0.9 });
  emit(g, { sound: 'pounce' });
  if (fly > 0) (g.jyFly ??= []).push(p); else landJieyin(g, p);
  return true;
}

/** The cast lands: who its shape takes (spellbook.js struck — where the beast is now), harm and holds, a number on each
    beast struck, the name over the target, the slow beat. */
function landJieyin(g, { m, move, t, cfg, from }) {
  // 师父传印: the seal's mastery (cfg.mastery[move id] = 1 + power, from the 印谱; none → 1) lends the spell its strength.
  const K = cfg.mastery?.[m.id] > 0 ? cfg.mastery[m.id] : 1;
  const live = g.beasts.filter((b) => !b.dead).map((b) => ({ b, x: b.x, y: b.y, r: BEASTS[b.type].r, fly: Boolean(b.fly) }));
  const aim = live.find((o) => o.b === t) ?? (t && !t.dead ? { b: t, x: t.x, y: t.y, r: BEASTS[t.type].r } : null);
  for (const [o, share] of struck(move, { beasts: live, t: aim, at: { x: t.x, y: t.y }, from })) {
    const b = o.b;
    if (b.dead) continue;
    const boss = BEASTS[b.type].boss, mul = boss ? cfg.bossMul ?? 1 : b.elite ? cfg.eliteMul ?? 1 : 1, held = b.stunT > 0;
    const hit = spellOn(move, { unit: cfg.unit ?? 1, K, share, mul, held });
    // an elite aimed at takes a share of its life (`eliteShare`) × the spell's own strength (a 飞剑 1; Hanli 2026-12-10:
    // 「手印越复杂, 法术越强大」 — so a three-seal 火蛋 takes more of it than a 飞剑, a 掌风 only pushes it back)
    const strength = spellOn(move, { unit: 1, held }).dmg;
    if (hit.root) b.stunT = Math.max(b.stunT, boss ? hit.root * 0.4 : hit.root);
    if (hit.slow) { b.slowT = Math.max(b.slowT, hit.slowFor); b.slowF = Math.max(b.slowF, hit.slow); }
    if (hit.push && !boss) { b.d = Math.max(0, b.d - hit.push); place(g, b); }
    const damage = b === t && b.elite && cfg.eliteShare != null ? b.max * Math.min(cfg.eliteCap ?? 1, cfg.eliteShare * K * strength) : hit.dmg;
    const d = damage ? hurt(g, b, damage, 'jy', b === t && b.elite && cfg.eliteShare != null, spellOf(move)?.element ?? null) : 0;
    if (d) addFx(g, { k: 'txt', x: b.x, y: b.y - BEASTS[b.type].r - 16, s: `-${Math.round(d)}`, col: '#c23b22', life: 1.5, max: 1.5, vy: -20, size: b === t ? 34 : 24, bold: true });
  }
  addFx(g, { k: 'txt', x: t.x, y: t.y - 30, s: m.name?.zh ?? move, col: '#b0412e', life: 0.9, max: 0.9, vy: -24, size: 15 });
  if (!g.headless) { g.slowT = g.calm ? 0 : 0.4; if (!g.calm) g.shake = Math.max(g.shake, 9); }
}

/** The casts in the air (the page's): the ones whose time has come land. */
function jieyinFlyStep(g) {
  if (!g.jyFly?.length) return;
  const due = g.jyFly.filter((p) => p.at <= g.t);
  if (!due.length) return;
  g.jyFly = g.jyFly.filter((p) => p.at > g.t);
  for (const p of due) landJieyin(g, p);
}

/** The sim's 小满 at the camera: casts `move` each time one is ready and has stayed ready `delay` s (the hand made
    its seals) — on top of any strategy. For the balance with and without 结印. */
export function withSeals(pol, cfg, { move = cfg.moves?.[0]?.id, delay = 2 } = {}) {
  let since = null;
  return (g) => {
    pol(g);
    const st = jieyinState(g, cfg);
    if (!st.ready) { since = null; return; }
    since ??= g.t;
    if (g.t - since >= delay) { jieyinCast(g, move, cfg); since = null; }
  };
}
