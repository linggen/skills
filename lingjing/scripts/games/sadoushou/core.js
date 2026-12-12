// core.js — 撒豆布阵's engine: the DEFENCE crowd game, a second crowd game beside the attack run (games/sadou)
// (Hanli 10-21: 「好, 做一版. 这个是在防守, 现在的撒豆成兵是在进攻.」; after his first play: 「一共3列, 要么打野猪,
// 要么打两边的+攻击的卡」 — the cards ride down with the tide, 「还有个墙挡一下, 需要线打墙」).
// Pure and headless: no Phaser, no DOM. The scene (tools/sadoushou/src) draws what this holds; tests and bots run it as is.
//
//   newGame(kit, level, { seed }) → g      aim(g, x, hold)      step(g, dt)      sim(kit, level, bot) → result
//
// The road has THREE columns (COLS): the 兽潮 comes down the MIDDLE; the two SIDE columns are belts of cards coming
// down — + cards, red − cards, and stone walls with an HP number in front of what they hide. 小満's squad stands at the
// wall (z = 0) under his aim and FIRES ON ITS OWN (the genre's rule: the player only moves): a stream of 豆兵 straight up
// its column, denser the bigger the squad (`shot.rate` + `perSoldier` a 豆兵, to `max`), carrying the squad's whole
// attack (`dps` per 豆兵, a second, × the tier's `power`). A 豆兵 strikes the first thing it meets: a card's number goes
// UP a `step` a hit (a −5 shot past zero turns +), and the card pays its number to the squad when it pops at its `cap`
// or when it reaches the line with the squad standing in its column (a red one there costs); a wall loses hp and,
// broken, opens what is behind it (or lifts the squad a tier: 豆兵 → 纸甲兵 → 铜人); a wave loses beasts by power. So
// the choice is moment to moment: pump a card on a side, or kill in the middle while the tide comes closer. After the waves the
// 大妖 steps out, walks down the middle, and CHARGES down the column the squad stands in — a line shown `warn` s ahead —
// knocking aside `kill` of the squad unless it moved off. A wave or the 大妖 at the wall hurts the wall; 0 is the loss.
//
// A level may send MORE THAN ONE 大妖 (`boss` a list, Hanli 10-22: 「可以马小宝, 马三两个boss从中路冲下来, 带一堆家丁等」):
// each walks down at its own place across the middle (`at`), charges on its own clock (`charge.first`, then `every`),
// its own way (`charge.kind`: `roll` comes down the column, `slam` stamps where it stands — the shock runs down the
// column), and may bring a crowd (`crowd`: a wave that comes down with it). The level is won when every one is down and
// the road is clear. A card that `feeds` one (its beast id) stops it `stall` s when the squad takes it. `g.boss` is the
// first — a one-boss level reads exactly as before.
//
// 结印 (Hanli 10-21: 「把结印放到现有的塔防类游戏中」; the camera dock is games/jieyin/helper.js, the page's): a move made
// at the camera always strikes a BEAST (Hanli 10-21: 「接了印后, 火弹没有打怪, 打了一个近处的卡」): the 大妖 when it is
// out, else the nearest wave down the column the dock names (the hand's lane) or the squad's, else the nearest wave in
// any column (auto-aim) — never a card or a stone wall — for the squad's attack of (the move's power × the set's `unit`)
// seconds at once (× `bossMul` on the 大妖, at most `bossCap` of its full hp: a big chunk, never the whole fight), then
// rests `cool` s. What a move does — power, holds (root: the pack or the 大妖 stands; slow; push back up the road) and
// look — is jieyin/spellbook.js's, the one place (Hanli 2026-12-06: 「可以，按守墙关的比例统一」); the kit says only what one
// power is here (`jieyinUnit`, s of the squad's attack, by set) and how far 守墙关's px is on this road (`jieyinPx`). No beast on the road
// (a 大妖 still beyond the far end, z ≥ TOP, is not on it yet): nothing flies and the seals are not spent.
// Offered only `when` the level says (boss · waves · always). Never needed: every level is won without it (Hanli:
// 「用户结印失败, 或者不愿意使用摄像头, 塔防游戏也能正常完成」), it only makes the kill faster — ★★★ easier.
//
// CARDS WITH POWERS (Hanli 11-10, at 兽潮 第20潮 with a squad of 1002 against a wave of 81: 「两边的卡有点单调, 可以加一些
// 变化吗? 比如打一个卡后攻击变火弹之类的」): a side card may carry `fx` (the kit's `fx` table names what it does) — shot,
// its number grows a `step` a hit like any card (a form's seconds, 雷符's rows, 换命's cost in % coming down) to its
// `cap`; taken at the line it fires: an ATTACK FORM (火弹 huo · 连珠 lian · 分兵 fen · 穿云 chuan) for that many
// seconds — one at a time, a new one replaces the one on (`g.form`); 冰符 bing slows the road; 雷符 lei strikes the front
// rank of every group on the road; 换命 huan gives up a share of the squad for a tier (at the top tier, `boost` the attack).
// A power never pops: shot to its cap it is charged (shots fly past it) and fires only when taken at the line — so
// taking one is always the player's choice, and a 分兵 stream up the sides never swaps the form by itself.
// A level's `cap` is the most the squad can hold: a + card past it pays nothing.
//
// BEASTS WITH ROLES (a level's `roles`, the 兽潮 nights; the ladder and 守灶台 play without): a beast row's `drift` (鬿雀:
// its flock changes column, the squad must follow), `spit` (犰狳: they stand at `stand` and spit, knocking `share` of the
// squad off every `every` s, for `hold` s, then come on), `armor` (合窳: a plain shot does that share; 火弹 · 穿云 · 雷符
// and 结印 open it), `burst` (蠪侄: one that dies within `z` of the wall takes `kill` soldiers with it). A wave's drifting and
// spitting beasts walk as their own group (`g.live` holds groups; a wave is done when its last group is).
//
// BEASTS' SKILLS BY REALM (the realm pass, stage two, 2026-12-10; Hanli: 「按照境界, 妖, 和技能等都对上. 小游戏提高一点花样,
// 和可玩性」): on a level the levels table grades (`realmPhase` on the book's rung, written back by tools/levels-table.mjs), a
// beast opens the skills of its row that are not above the level's realm (beast-skills.js, the one table). An OLD skill turns its
// role on (its row's `walker` keys the table names: 犰狳 吐 spit, 鬿雀 漂 drift, 蠪侄 炸 burst); a NEW one runs the table's hooks,
// a group of the beast being the one that acts — what each event means on this road is BEAST_DOES below. A 兽潮 night lays its own
// `roles` and opens nothing new; a level off the rung (今's) plays as it always did.
//
// THE MIRROR'S LIGHT (a level's `beam`, the 撒豆 rebuild 2026-12-11 — 第二回, the 白衣人 at the woodpile: 「镜子一出袖，七八支火把
// 的火苗齐齐往下一矮」 · 「那团光，一寸一寸地挪……朝小满挪了过来」): from `first` s, every `every` s, a cold light marks the column
// the squad stands in and creeps down it for `warn` s; at the line, a squad still in that column stands still `hold` s (no
// stream — as a beast's 毒 stills it). Its first coming dips the torches: every beast on the road goes slow `dip` s (冰符's
// slow). Never a kill: the light only stops the stream.
//
// Events out on g.events: wave · card_hit · card · block_hit · block · strike · cleared · breach · boss · charge_warn ·
// charge · charge_end · knock · beam_warn · beam · bosshit · bossdown · eat · spell · low · end (a boss's carry `boss`: its index) · form ·
// form_end · bing · lei · huan · spit · burst · drift · skill · sleep · flank · heal · still · snatch · drop · revive · call.
//
// 银月 calls the stoop (stage two, 2026-12-11; sadoushou-proposals.md #3): a beast that goes up to hang over the squad's column
// (`aloft`, a skill's pace — this file names no skill) makes her call which way to step, half the time (a coin of its own,
// CALL: the game's other dice are untouched); `call` { col } names a column under no beast aloft, so obeying her is always
// right. The play says it in her bubble (the kit's `call` lines); the human-like hand obeys (g.call).
//
// PHASE 2 (the 撒豆 rebuild, 2026-12-12; review ~/.cache/linggen-tasks/smallgames-review/sadou.md § 4.3 「布阵要花样：卡会变，阵有名字，
// 每关一个有破绽的大妖」), each a field a level may use — a level without them plays exactly as before:
//   a card's `wx`        五行卡 (五回: 「你推着它们走一圈」, TwinBee's bell): a hit turns its element to the one it feeds (wuxing.js
//                        FEEDS), at most once a `turn` s, till it rides within `lock` of the line; taken, it fires its element's
//                        power — the kit's `wuxing` table (水 冰符 · 木 缠 · 火 火弹 · 土 补墙 · 金 穿云) — and the squad takes its element
//   level `qizheng`      奇正 (八回: 「奇正相生」): the squad's formation, a toggle that never moves the aim (setZhen) — 正 strikes as
//                        one (× `mul`, through a group and on), 奇 spreads (`main` up its own column, `side` up each other one)
//   boss `weak`          a 大妖's weak moment (games/kit/weak.js, the one clock both 撒豆 kits read): 蠪侄's three heads, one a
//                        column (only the true head takes a blow; the next shakes `tell` s first), 合窳's cry (× `mul` while it cries)
//   level `rescue`       鬿雀's carried 豆兵 (Galaga): struck free (beast-skills.js letGo, `rescued`), they come back and lift the
//                        squad a tier; let it keep them till its time is up, they are gone
//   boss `hold`          冰夷双龙 (九回: 「不是来杀他的……是在试」): it cannot be killed — the squad's blows only push it back up the
//                        road (`push` z a blow's harm); the level is won by standing `hold` of its charges out of their column
//   level `ke`           五行相克 (wuxing.js clash): the squad's element (its last 五行卡) on the 大妖's root (kit/roots.js stamps it
//                        from creatures.json) — a blow × 1.5 or × 0.75 (`ke: { pow }`: that to the `pow` — 漳水 土克水 squares it, a
//                        rung that teaches it); on a `hold` boss each charge stood counts so
// What a blow on a 大妖 is worth (weak × 相克) is decided in one place: blowMul, read by hurtBoss.

import { lookOf } from '../jieyin/flight.js';
import { spellOn as spellDoes } from '../jieyin/spellbook.js';
import { castRows } from '../jieyin/cast.js';
import { gradedRealm, SKILLS, skillsAt, activeOf, skillEvents, takenBy, paceOf, pair, twinOf } from '../beast-skills.js';
import { FEEDS, clash } from '../../wuxing.js';
import { weakMul, weakNew, weakStep } from '../kit/weak.js';
export const TOP = 100;                                     // the road's far end (z)
export const COLS = { L: [-1, -0.34], M: [-0.34, 0.34], R: [0.34, 1] };
export const colOf = (x) => (x < COLS.M[0] ? 'L' : x > COLS.M[1] ? 'R' : 'M');
export const colMid = (c) => (COLS[c][0] + COLS[c][1]) / 2;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The attack forms: one on at a time (`g.form`), a new one replacing it. The other powers act at once. */
export const FORMS = ['huo', 'lian', 'fen', 'chuan'];
/** A power's numbers (the kit's `fx` row). */
export const fxOf = (g, id) => g.level.fx?.[id] ?? g.kit.fx?.[id] ?? {}; // a night's own rows first (its deal carries them)
/** A level the levels table grades on the book's rung (its `realmPhase`): its beasts open their skills by it. A 兽潮 night (its own
    `roles`) is not: it plays as laid. */
export const gradedOf = (level) => !level.roles && gradedRealm(level.realmPhase);
/** The beasts as this level sends them: the kit's rows, a 兽潮 night's `roles` over them (what each is on its road); on a graded
    level each row with `open` (its skills at the level's realm) and its `walker` over it (what it is on the road: 合窳 · 蠪侄 walk
    smaller, the hint), save the role keys of an old skill not open yet (犰狳 spits from 小, 鬿雀 drift from 大). */
export function beastsOf(kit, level) {
  if (level.roles && typeof level.roles === 'object') return Object.fromEntries(Object.entries(kit.beasts).map(([b, row]) => [b, level.roles[b] ? { ...row, ...level.roles[b] } : row]));
  if (!gradedOf(level)) return kit.beasts;
  return Object.fromEntries(Object.entries(kit.beasts).map(([b, row]) => [b, row && typeof row === 'object' ? openRow(row, level.realmPhase) : row]));
}
const ROLE_KEYS = new Set(Object.values(SKILLS).flatMap((s) => s.keys?.sadoushou ?? []));
function openRow(row, realm) {
  const open = skillsAt(row, realm), on = new Set(open.flatMap((id) => SKILLS[id].keys?.sadoushou ?? []));
  const walker = Object.fromEntries(Object.entries(row.walker ?? {}).filter(([k]) => !ROLE_KEYS.has(k) || on.has(k)));
  return { ...row, ...walker, open };
}
/** The most the squad can hold on this level (`cap`; none: no ceiling). */
export const capOf = (g) => g.level.cap ?? Infinity;
/** The road's pace now: 冰符 slows every beast on it. */
const slowK = (g) => (g.slowT > 0 ? fxOf(g, 'bing').slow ?? 0.45 : 1);

/** A tiny seeded RNG (mulberry32 over a string hash). */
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

/** Beasts still standing in a wave, by kind; the last kind listed is the front rank and falls first. */
export function waveLeft(w) {
  let hp = w.hp;
  return w.units.map((u) => {
    const n = Math.max(0, Math.min(u.n, Math.ceil(Math.max(0, hp) / u.p - 1e-9)));
    hp -= n * u.p;
    return { b: u.b, n };
  });
}
export const waveCount = (w) => waveLeft(w).reduce((s, u) => s + u.n, 0);
export const perRank = (span, level) => Math.max(4, Math.round((span[1] - span[0]) * (level.perRank ?? 9)));
export const waveDepth = (w, level) => Math.ceil(w.n0 / perRank(w.span, level)) * (level.rank ?? 2.2);

/** The belt's things, laid out from the level's lines: cards and walls on a side column, `from` + k·`every` up the
    road (to `until`), riding down at the belt's speed. A line's `cards` cycle, one a row. */
export function beltOf(level) {
  const out = [];
  for (const [li, ln] of (level.belt.lines ?? []).entries()) {
    const until = ln.until ?? level.belt.until ?? 600;
    for (let k = 0, z = ln.from; z <= until; k += 1, z += ln.every) {
      const card = ln.cards ? ln.cards[k % ln.cards.length] : null;
      const kind = ln.wall ? 'block' : 'card';
      const hp = ln.wall ? ln.wall.hp : card.hp;
      out.push({ id: out.length, line: li, kind, col: ln.col, z, hp, hpMax: hp, n: card?.n ?? 0, step: card?.step ?? 1, cap: card?.cap ?? 30,
        gold: Boolean(card?.gold), gives: ln.wall?.gives ?? null, gone: false, fx: card?.fx ?? null,
        icon: ln.wall?.icon ?? card?.icon ?? null, feeds: card?.feeds ?? null, stall: card?.stall ?? 0, wx: card?.wx ?? null, turnAt: 0 });
    }
  }
  // a wall stands alone: no card within `clear` of it in its column but the ones its own line lays just behind it
  const clear = level.belt.clear ?? 7;
  const walls = out.filter((it) => it.kind === 'block');
  const kept = out.filter((it) => it.kind === 'block' || !walls.some((w) => w.col === it.col && Math.abs(w.z - it.z) < clear && !(it.gold && it.z > w.z)));
  return kept.sort((a, b) => a.z - b.z).map((it, i) => ({ ...it, id: i }));
}

export function newGame(kit, level, { seed = 'sadoushou', show = false, calm = false } = {}) {
  const k = level.difficulty ?? 1;
  // 相克 needs each 大妖's root: a kit not stamped (kit/roots.js withRoots) would play another game than the page's
  for (const b of level.ke ? bossRows(level) : []) if (!kit.beasts[b.beast]?.root) throw new Error(`${level.id}: ke (overcoming) on ${b.beast} with no root — stamp the kit (games/kit/roots.js withRoots)`);
  const g = {
    kit, level, seed, rand: seeded(`core|${seed}`), beasts: beastsOf(kit, level), roles: Boolean(level.roles) || gradedOf(level),
    t: 0, phase: 'waves',                          // waves · boss · won · lost
    aimX: 0, hold: true, emitAcc: 0, tier: 0, spellCool: 0, casts: 0, show, calm,
    form: null, boost: 1, slowT: 0, slowOf: null, parts: 0, // the attack form on ({ id, t, of }), 换命's boost, the slow's seconds left and whose (bing · dip)
    stillT: 0, stillOf: null, carried: [],         // a beast's skill or the mirror's light on the squad: it stands still (no stream), whose (beast · beam); 豆兵 carried off
    call: null, callRand: seeded(`call|${seed}`),  // 银月's last call of a stoop ({ col, g, t }), and her own coin
    el: null, zhen: level.qizheng ? 'zheng' : null, // the squad's element (its last 五行卡) and formation (奇正), phase 2
    weakRand: seeded(`weak|${seed}`),              // the 大妖's weak moments' own dice (the game's others untouched)
    beam: level.beam ? { mode: 'wait', t: level.beam.first, n: 0, col: null } : null, // the mirror's light (beamStep)
    squad: level.squad, peak: level.squad,         // the 豆兵 at the wall: the blue number
    shots: [],                                     // 豆兵 thrown up the road: { x, z, dmg }
    belt: beltOf(level),
    waves: level.waves.map((w, i) => ({ ...w, i, on: false, done: false })),
    live: [],
    wall: { hp: level.wall, max: level.wall },
    boss: null, bosses: [], low: false, events: [], k, jieyin: jieyinOf(kit, level),
    stats: { thrown: 0, cards: 0, gained: 0, blocks: 0, killed: 0, struck: 0, knocked: 0, breach: 0, bossDmg: 0, onSides: 0, onMiddle: 0, fx: 0, forms: 0, spat: 0, burst: 0, traded: 0,
      skills: 0, slept: 0, flanked: 0, healed: 0, stilled: 0, snatched: 0, revived: 0, turned: 0, wx: 0, rescued: 0, gone: 0, held: 0, pushed: 0, wasted: 0 },
  };
  return g;
}

/** The player's input this step: where the squad stands (−1…1). It fires on its own; `hold` false only for tests. */
export function aim(g, x, hold = true) {
  g.aimX = clamp(x, -0.92, 0.92);
  g.hold = Boolean(hold);
}

/** The squad's tier (豆兵 → 纸甲兵 → 铜人): its `power` multiplies the attack. */
export const tierOf = (g) => g.level.tiers[Math.min(g.tier, g.level.tiers.length - 1)];
/** The squad's whole attack a second, and its stream's density (豆兵 thrown a second). */
export const dpsOf = (g) => g.squad * (g.level.dps ?? 1) * tierOf(g).power * (g.boost ?? 1);
export const rateOf = (g) => Math.min(g.level.shot.max, g.level.shot.rate + g.squad * g.level.shot.perSoldier);

/* ── the stream ── */

function emit(g, dt) {
  if (!g.hold || g.squad <= 0 || g.stillT > 0) { g.emitAcc = 0; return; } // stilled by a beast (BEAST_DOES.still): no stream
  const base = rateOf(g), form = g.form?.id ?? null;
  const rate = form === 'lian' ? base * (fxOf(g, 'lian').rate ?? 2) : base; // 连珠: twice the shots, each as hard
  g.emitAcc += rate * dt;
  g.stats[colOf(g.aimX) === 'M' ? 'onMiddle' : 'onSides'] += dt;
  while (g.emitAcc >= 1) {
    g.emitAcc -= 1;
    const dmg = dpsOf(g) / base;
    if (!form && g.zhen) { zhenShot(g, dmg); continue; } // a form on (a card's) shapes the stream; else the formation (奇正)
    g.shots.push(form ? { x: clamp(g.aimX + (g.rand() - 0.5) * 0.12, -0.99, 0.99), z: 0.5, dmg, form } : { x: clamp(g.aimX + (g.rand() - 0.5) * 0.12, -0.99, 0.99), z: 0.5, dmg });
    g.stats.thrown += 1;
    if (form !== 'fen') continue;
    // 分兵: a shot up each other column too, at `side` of the attack
    const here = colOf(g.aimX), side = dmg * (fxOf(g, 'fen').side ?? 0.5);
    for (const c of ['L', 'M', 'R']) if (c !== here) g.shots.push({ x: clamp(colMid(c) + (g.rand() - 0.5) * 0.12, -0.99, 0.99), z: 0.5, dmg: side, form });
  }
}

/** 奇正 (a level's `qizheng`): the formation's shot — 正 one column, × `mul`, through a group and on; 奇 `main` up its own
    column and `side` up each other one. */
export const ZHEN = ['zheng', 'qi'];
function zhenShot(g, dmg) {
  const row = g.level.qizheng[g.zhen] ?? {}, x = clamp(g.aimX + (g.rand() - 0.5) * 0.12, -0.99, 0.99);
  g.stats.thrown += 1;
  if (g.zhen === 'zheng') { g.shots.push({ x, z: 0.5, dmg: dmg * (row.mul ?? 1), zhen: 'zheng' }); return; }
  g.shots.push({ x, z: 0.5, dmg: dmg * (row.main ?? 0.6), zhen: 'qi' });
  const here = colOf(g.aimX);
  for (const c of ['L', 'M', 'R']) if (c !== here) g.shots.push({ x: clamp(colMid(c) + (g.rand() - 0.5) * 0.12, -0.99, 0.99), z: 0.5, dmg: dmg * (row.side ?? 0.35), zhen: 'qi' });
}
/** The formation toggle (the play's button; a bot's `zhen`): never moves the aim. A level without 奇正: nothing. */
export function setZhen(g, z) {
  if (!g.zhen || !ZHEN.includes(z) || g.zhen === z) return;
  g.zhen = z;
  g.events.push({ t: 'zhen', zhen: z });
}

/** The first thing a 豆兵 at x meets between z0 and z1 (its step), as the belt and the waves come down to meet it. */
function hitOf(g, x, z0, z1, dz, past = null, belt = g.belt) {
  const col = colOf(x);
  let best = null, bz = Infinity;
  for (const it of belt) {
    if (it.gone || it.col !== col || it.z > z1 + dz + 1 || it.z < z0 - 2 || (it.fx && it.n >= it.cap)) continue; // a power charged full: shots fly past it
    if (it.z < bz && it.z <= z1 + 0.5) { best = it; bz = it.z; }
  }
  for (const w of g.live) {
    if (x < w.span[0] - 0.02 || x > w.span[1] + 0.02 || past?.has(w)) continue;
    if (w.front <= z1 + 0.5 && z1 <= w.front + w.depth + 3 && w.front < bz) { best = w; bz = w.front; }
  }
  for (const bs of g.bosses) if (bs.on && bs.hp > 0 && Math.abs(x - bs.x) < bs.half && bs.z <= z1 + 1 && bs.z < bz && !past?.has(bs)) { best = bs; bz = bs.z; }
  return best;
}

function moveShots(g, dt) {
  const sp = g.level.shot.speed, dz = (g.level.belt.speed ?? 0) * dt;
  // the belt's things a shot can meet this step (a shot is gone past TOP + 6): the rest are far up the road
  const reach = TOP + 8 + sp * dt + dz;
  const belt = g.shots.length ? g.belt.filter((it) => !it.gone && it.z <= reach) : null;
  for (let i = g.shots.length - 1; i >= 0; i -= 1) {
    const s = g.shots[i], z0 = s.z;
    s.z += sp * dt;
    const hit = hitOf(g, s.x, z0, s.z, dz, s.past, belt);
    if (hit) {
      strike(g, s, hit);
      // 穿云: through a group of beasts (or the 大妖) and on up the road; a card or a wall still stops it
      if ((s.form === 'chuan' || s.zhen === 'zheng') && (hit.units || hit.isBoss)) { (s.past ??= new Set()).add(hit); continue; } // 正 too
      g.shots.splice(i, 1);
      continue;
    }
    if (s.z > TOP + 6) g.shots.splice(i, 1);
  }
}

function strike(g, s, hit) {
  if (hit.isBoss) {
    const d = hurtBoss(g, hit, s.form === 'huo' || s.form === 'chuan' ? s.dmg * (fxOf(g, s.form).boss ?? 1) : s.dmg, colOf(s.x));
    g.events.push({ t: 'bosshit', boss: hit.i, x: s.x, z: hit.z, d, hp: hit.hp });
    return;
  }
  if (hit.units) return strikeWave(g, s, hit);
  if (hit.wx) return turnWx(g, s, hit);
  if (hit.kind === 'card') {           // a hit pumps the card's number up a step; at its cap it pops and pays
    hit.n = Math.min(hit.cap, hit.n + hit.step);
    g.events.push({ t: 'card_hit', id: hit.id, x: s.x, z: hit.z, n: hit.n, ...(hit.fx && hit.n >= hit.cap ? { full: true } : {}) });
    if (hit.n >= hit.cap && !hit.fx) pay(g, hit, 'cap'); // a power never pops: charged, it waits to be taken at the line
    return;
  }
  hit.hp -= s.dmg;
  g.events.push({ t: 'block_hit', id: hit.id, x: s.x, z: hit.z, hp: Math.max(0, hit.hp) });
  if (hit.hp > 0) return;
  hit.gone = true;
  g.stats.blocks += 1;
  if (hit.gives === 'tier' && g.tier < g.level.tiers.length - 1) g.tier += 1;
  g.events.push({ t: 'block', id: hit.id, col: hit.col, z: hit.z, gives: hit.gives, tier: g.tier });
}

/** A card pays its number to the squad (a red one takes; the squad never falls under one, nor grows past the level's
    `cap`); a card with a power fires it instead. */
function pay(g, it, how) {
  it.gone = true;
  if (it.wx) return wxFires(g, it, how);
  if (it.fx) return power(g, it, how);
  const n = Math.floor(it.n);
  const from = g.squad;
  g.squad = clamp(g.squad + n, 1, Math.max(from, capOf(g)));
  g.peak = Math.max(g.peak, g.squad);
  g.stats.cards += 1;
  g.stats.gained += g.squad - from;
  g.events.push({ t: 'card', id: it.id, n, how, col: it.col, z: it.z, squad: g.squad });
  if (it.feeds) feed(g, it);
}

/** A card that `feeds` a 大妖 (马小宝's 桂花糕): taken while it walks, it stops `stall` s to eat. */
function feed(g, it) {
  const bs = g.bosses.find((b) => b.beast === it.feeds && b.hp > 0 && b.mode === 'walk');
  if (!bs) return;
  bs.mode = 'eat';
  bs.modeT = it.stall;
  g.events.push({ t: 'eat', boss: bs.i, sec: it.stall });
}

function strikeWave(g, s, w) {
  const f = s.form;
  let killed;
  if (!f) killed = hurtGroup(g, w, s.dmg, 'shot');
  else if (f === 'chuan') killed = hurtGroup(g, w, s.dmg * (fxOf(g, 'chuan').mul ?? 1.5), 'open'); // a line of beasts
  else if (f === 'huo') {  // it bursts: the group it hit takes more, and any group beside it some
    const fx = fxOf(g, 'huo');
    killed = hurtGroup(g, w, s.dmg * (1 + (fx.splash ?? 0.6)), 'open');
    for (const o of g.live) {
      if (o === w || o.hp <= 0 || Math.abs(o.front - w.front) > (fx.reach ?? 10) || o.span[0] > w.span[1] + 0.4 || o.span[1] < w.span[0] - 0.4) continue;
      killed += hurtGroup(g, o, s.dmg * (fx.near ?? 0.4), 'open');
    }
  } else killed = hurtGroup(g, w, s.dmg, 'shot');
  g.stats.struck += s.dmg;
  g.events.push({ t: 'strike', wave: w.i, g: w.id, x: s.x, z: w.front, killed, left: waveCount(w), ...(f ? { form: f } : {}) });
}

/** The kind in a group's front rank (the first to fall). */
export function frontOf(w) {
  let hp = w.hp, front = null;
  for (const u of w.units) { // as waveLeft: the hp fills the back ranks first
    const n = Math.max(0, Math.min(u.n, Math.ceil(Math.max(0, hp) / u.p - 1e-9)));
    hp -= n * u.p;
    if (n > 0) front = u.b;
  }
  return front;
}

/** Harm to a group of beasts: `how` 'shot' (a plain 豆兵: an armoured front rank takes its `armor` share) or 'open'
    (火弹 · 穿云 · 雷符 · 结印); the ones that die near the wall may burst (`burst`). → how many fell. */
function hurtGroup(g, w, d, how = 'shot') {
  if (w.hp <= 0) return 0;
  const before = w.burst ? waveLeft(w) : null, n0 = waveCount(w);
  if (w.armor && how === 'shot') { const a = g.beasts[frontOf(w)]?.armor; if (a) d *= a; }
  if (w.skills) d *= takenBy(w);
  w.hp -= d;
  const killed = n0 - waveCount(w);
  g.stats.killed += killed;
  if (before && killed) burstOf(g, w, before);
  if (w.skills && w.hp > 0) beastDoes(g, w, skillEvents('hit', viewOf(g, w), { ...skillCtx(g, w, 0), dmg: d }));
  return killed;
}

/** 蠪侄: the ones that fell within `z` of the wall burst, each taking `kill` 豆兵 with it. */
function burstOf(g, w, before) {
  const after = waveLeft(w);
  before.forEach((u, i) => {
    const b = g.beasts[u.b]?.burst, died = u.n - after[i].n;
    if (!b || died <= 0 || w.front > b.z) return;
    const lost = Math.max(0, Math.min(g.squad - 1, Math.ceil(died * b.kill)));
    g.squad -= lost;
    g.stats.burst += lost;
    g.events.push({ t: 'burst', g: w.id, b: u.b, n: died, lost, x: waveU(w), z: w.front });
  });
}

/* ── 五行卡 (a card's `wx`: see the head of this file) ── */

/** What a 五行卡 of element `el` does taken (the kit's `wuxing` row: a power and its number). */
export const wxFace = (g, el) => g.kit.wuxing?.[el] ?? {};
/** A hit on a 五行卡: its element turns to the one it feeds (wuxing.js FEEDS) — once a `turn` s, never within `lock` of the line. */
function turnWx(g, s, it) {
  const W = g.kit.wuxing ?? {};
  if (it.z < (W.lock ?? 10) || g.t < it.turnAt) return;
  it.wx = FEEDS[it.wx];
  it.turnAt = g.t + (W.turn ?? 0.8);
  g.stats.turned += 1;
  g.events.push({ t: 'wx_turn', id: it.id, el: it.wx, x: s.x, z: it.z });
}
/** A 五行卡 taken: its element's power fires (as a card's `fx` would) and the squad takes the element (相克 reads it). */
function wxFires(g, it, how) {
  const face = wxFace(g, it.wx);
  g.el = it.wx;
  g.stats.wx += 1;
  g.events.push({ t: 'wx', id: it.id, el: it.wx, fx: face.fx, col: it.col, z: it.z });
  if (face.fx) power(g, { ...it, fx: face.fx, n: face.n ?? 0 }, how);
}

/* ── the powers (a card's `fx`) ── */

/** The `n` front beasts of a group struck down (雷符): their hp, through any armour. */
function killFront(g, w, n) {
  let d = 0, left = n;
  for (const u of [...waveLeft(w)].reverse()) {
    if (left <= 0) break;
    const k = Math.min(u.n, left);
    d += k * w.units.find((x) => x.b === u.b).p;
    left -= k;
  }
  return d > 0 ? hurtGroup(g, w, d, 'open') : 0;
}

const POWER = {
  /** 冰符: every beast on the road at `slow` of its pace for `n` s. */
  bing(g, it) {
    if (it.n >= g.slowT) g.slowOf = 'bing';
    g.slowT = Math.max(g.slowT, it.n);
    g.events.push({ t: 'bing', sec: it.n, col: it.col, z: it.z });
  },
  /** 雷符: lightning on the front `n` ranks of every group on the road (and a bite of each 大妖 out). */
  lei(g, it, fx) {
    const rows = Math.max(1, Math.floor(it.n)), hits = [];
    for (const w of [...g.live]) {
      if (w.hp <= 0 || w.front >= TOP) continue;
      const killed = killFront(g, w, rows * perRank(w.span, g.level));
      hits.push({ x: waveU(w), z: w.front, killed });
    }
    for (const bs of bossesUp(g)) {
      if (bs.z >= TOP) continue;
      const d = hurtBoss(g, bs, Math.min(bs.hp, bs.hpMax * (fx.boss ?? 0.04) * rows)); // a weak moment reads it at the squad's column
      hits.push({ x: bs.x, z: bs.z, boss: bs.i, d });
    }
    g.events.push({ t: 'lei', rows, hits, col: it.col, z: it.z });
  },
  /** 木 (a 五行卡's): every pack on the road and every 大妖 on it stands rooted `n` s (a 结印's 木藤 hold). */
  mu(g, it) {
    for (const o of [...g.live.filter((w) => w.hp > 0 && w.front < TOP), ...bossesUp(g).filter((b) => b.z < TOP)]) o.holdT = Math.max(o.holdT ?? 0, it.n);
    g.events.push({ t: 'mu', sec: it.n, col: it.col, z: it.z });
  },
  /** 土 (a 五行卡's): the wall mended `n`, to its full. */
  tu(g, it) {
    const hp = Math.max(0, Math.min(it.n, g.wall.max - g.wall.hp));
    g.wall.hp += hp;
    g.events.push({ t: 'tu', hp, wall: g.wall.hp, col: it.col, z: it.z });
  },
  /** 换命: `n`% of the squad given up (n is negative: shooting it brings the cost down) for a tier; at the top, `boost`. */
  huan(g, it, fx) {
    const cost = clamp(-it.n / 100, 0, 0.9);
    const lost = Math.max(0, Math.min(g.squad - 1, Math.round(g.squad * cost)));
    g.squad -= lost;
    g.stats.traded += lost;
    const up = g.tier < g.level.tiers.length - 1;
    if (up) g.tier += 1; else g.boost = Math.min(fx.max ?? 1.69, g.boost * (fx.boost ?? 1.3));
    g.events.push({ t: 'huan', lost, cost: Math.round(cost * 100), up, tier: g.tier, boost: g.boost, col: it.col, z: it.z });
  },
};

/** A card's power fires (taken at the line): a form for `n` s, replacing the one on; else at once. */
function power(g, it, how) {
  g.stats.cards += 1;
  g.stats.fx += 1;
  if (FORMS.includes(it.fx)) {
    const was = g.form?.id ?? null;
    g.form = { id: it.fx, t: it.n, of: it.n };
    g.stats.forms += 1;
    g.events.push({ t: 'form', form: it.fx, sec: it.n, was, how, id: it.id, col: it.col, z: it.z });
    return;
  }
  POWER[it.fx]?.(g, it, fxOf(g, it.fx));
  g.events.push({ t: 'card', id: it.id, n: 0, fx: it.fx, how, col: it.col, z: it.z, squad: g.squad });
}

function formStep(g, dt) {
  g.slowT = Math.max(0, g.slowT - dt);
  if (!g.form) return;
  g.form.t -= dt;
  if (g.form.t > 0) return;
  g.events.push({ t: 'form_end', form: g.form.id });
  g.form = null;
}

/* ── the belt ── */

function moveBelt(g, dt) {
  const sp = g.level.belt.speed;
  for (const it of g.belt) {
    if (it.gone) continue;
    it.z -= sp * dt;
    // at the line: a card pays the squad if it stands in its column; otherwise (and a wall) it is gone
    if (it.z <= 0) { if (it.kind === 'card' && colOf(g.aimX) === it.col) pay(g, it, 'line'); else it.gone = true; }
  }
}

/* ── the 兽潮 ── */

/** A beast's role (on a level with `roles`, or graded): drift · spit, or none (armor and burst act on any group). */
const roleOfKind = (g, b) => (g.beasts[b]?.drift ? 'drift' : g.beasts[b]?.spit ? 'spit' : null);
/** The new skills a kind runs on this level (its open ones with hooks). */
const hooksOf = (g, b) => activeOf(g.beasts[b]?.open ?? []);
/** A wave's beasts by the groups they walk in: the drifting and the spitting ones apart, and each kind with a skill of its own
    (`roles` levels and graded ones), else one. */
function groupsOf(g, units) {
  if (!g.roles) return [{ role: null, units }];
  const by = new Map();
  for (const u of units) {
    const r = roleOfKind(g, u.b), key = r ?? (hooksOf(g, u.b).length ? `kind:${u.b}` : null);
    if (!by.has(key)) by.set(key, { role: r, units: [] });
    by.get(key).units.push(u);
  }
  return [...by.values()];
}

function startWaves(g) {
  for (const w of g.waves) {
    if (w.on || g.t < w.t) continue;
    w.on = true;
    const units = w.beasts.map(([b, n]) => ({ b, n: Math.max(1, Math.round(n * g.k)), p: g.beasts[b].power }));
    let n0 = 0;
    for (const grp of groupsOf(g, units)) {
      const span = [...(w.span ?? COLS.M)];
      const live = groupOf(g, { i: w.i, span, units: grp.units, front: TOP + 2, speed: w.speed, role: grp.role });
      if (grp.role) ROLE_IN[grp.role](g, live, g.beasts[grp.units[0].b][grp.role]);
      g.live.push(live);
      n0 += live.n0;
      if (live.skills) beastDoes(g, live, skillEvents('spawn', viewOf(g, live), skillCtx(g, live, 0)));
    }
    g.events.push({ t: 'wave', i: w.i, beasts: n0, ...(w.crowd != null ? { crowd: w.crowd } : {}) });
  }
}

/** A group of beasts on the road: its hp, its depth, its armour and burst (`roles` levels), and — one kind alone with skills of
    its own — those skills (`skills`, `sk`: beast-skills.js keeps their state there). `called`: set on by another's skill. */
function groupOf(g, { i, span, units, front, speed, role = null, called = false }) {
  const live = { id: g.parts++, i, span, units, hp: units.reduce((s, u) => s + u.n * u.p, 0), front, speed, role };
  live.max = live.hp;
  live.n0 = units.reduce((s, u) => s + u.n, 0);
  live.depth = waveDepth(live, g.level);
  if (g.roles) { live.armor = units.some((u) => g.beasts[u.b].armor); live.burst = units.some((u) => g.beasts[u.b].burst); }
  const kind = units.length === 1 ? units[0].b : null, sk = kind ? hooksOf(g, kind) : [];
  if (sk.length) Object.assign(live, { kind, skills: sk, sk: {}, called });
  return live;
}

const ROLE_IN = {
  drift(g, w, d) { w.cx = (w.span[0] + w.span[1]) / 2; w.half = (w.span[1] - w.span[0]) / 2; w.to = w.cx; w.driftT = d.first ?? d.every; },
  spit(g, w, d) { w.stand = d.stand; w.held = 0; w.spitT = d.every * 0.6; },
};

/** 鬿雀's flock: every `every` s (give or take) it makes for another column, `speed` across a second. */
function driftStep(g, w, dt) {
  const d = g.beasts[w.units[0].b].drift;
  w.driftT -= dt;
  if (w.driftT <= 0 && w.front > 6) {
    w.driftT = d.every * (0.7 + g.rand() * 0.6);
    const here = colOf(w.to), other = ['L', 'M', 'R'].filter((c) => c !== here);
    w.to = colMid(other[Math.floor(g.rand() * other.length)]);
    g.events.push({ t: 'drift', g: w.id, col: colOf(w.to) });
  }
  w.cx += clamp(w.to - w.cx, -d.speed * dt, d.speed * dt);
  w.span = [w.cx - w.half, w.cx + w.half];
}

/** 犰狳: they walk to `stand` and spit for `hold` s, each `every` s knocking `share` of the squad off; then come on.
    → true while it stands (or walks to its place). */
function spitStep(g, w, dt) {
  const sp = g.beasts[w.units[0].b].spit;
  if (w.held >= (sp.hold ?? 14)) return false;
  if (w.front > w.stand) { w.front = Math.max(w.stand, w.front - w.speed * slowK(g) * dt); return true; }
  w.held += dt;
  w.spitT -= dt;
  if (w.spitT <= 0) {
    w.spitT += sp.every;
    const lost = Math.max(0, Math.min(g.squad - 1, Math.max(1, Math.round(g.squad * sp.share))));
    g.squad -= lost;
    g.stats.spat += lost;
    g.events.push({ t: 'spit', g: w.id, n: lost, x: waveU(w), z: w.front });
  }
  return true;
}

function marchWaves(g, dt) {
  const road = slowK(g);
  for (const w of [...g.live]) {
    const pace = w.skills ? skillStep(g, w, dt) : null;
    const own = heldK(w, dt) * (pace?.speed ?? 1), k = road * own; // 冰符 on the road × a spell's holds on this pack × its skills' pace
    if (pace?.hold) continue;            // it stands (asleep, hovering): no step, no spit
    if (w.role === 'spit' && spitStep(g, w, dt * own)) continue;
    if (w.role === 'drift') driftStep(g, w, dt * k);
    w.front = Math.max(0, w.front - w.speed * k * dt);
    if (w.front <= 0 && w.hp > 0) breach(g, w, dt);
  }
  for (const w of [...g.live]) {
    if (w.hp > 0) continue;
    if (w.skills) beastDoes(g, w, skillEvents('die', viewOf(g, w), skillCtx(g, w, 0)));
    g.live.splice(g.live.indexOf(w), 1);
    if (g.waves[w.i] && !g.live.some((o) => o.i === w.i)) g.waves[w.i].done = true; // its last group down
    g.events.push({ t: 'cleared', i: w.i, g: w.id });
  }
}

/** A wave at the wall: its front rank breaks on it, `breach` beasts a second, each its power in wall. */
function breach(g, w, dt) {
  w.acc = (w.acc ?? 0) + (g.level.breach ?? 8) * dt;
  while (w.acc >= 1 && w.hp > 0) {
    w.acc -= 1;
    const front = [...waveLeft(w)].reverse().find((u) => u.n > 0);
    if (!front) { w.hp = 0; break; }      // a sliver of hp, no beast left standing
    const p = w.units.find((u) => u.b === front.b).p;
    w.hp -= p;
    hurtWall(g, p, 'breach', front.b);
  }
}

function hurtWall(g, d, why, who) {
  g.wall.hp = Math.max(0, g.wall.hp - d);
  g.stats.breach += d;
  g.events.push({ t: 'breach', d, hp: g.wall.hp, why, who });
  if (!g.low && g.wall.hp <= g.wall.max * 0.3) { g.low = true; g.events.push({ t: 'low', hp: g.wall.hp }); }
  if (g.wall.hp <= 0) end(g, false);
}

/* ── the 大妖 (one, or several: `boss` a list) ── */

/** The level's 大妖 rows: one (`boss` an object) or several (a list). */
export const bossRows = (level) => [level.boss].flat().filter(Boolean);
/** The ones standing: out, and not yet down. */
export const bossesUp = (g) => g.bosses.filter((b) => b.on && b.hp > 0);
/** The first one gathering itself for a charge, or rushing (what a player looks at to get off its column). */
export const charging = (g) => g.bosses.find((b) => b.hp > 0 && (b.mode === 'warn' || b.mode === 'rush')) ?? null;

function bossIn(g) {
  g.bosses = bossRows(g.level).map((b, i) => {
    const hp = b.hold ?? Math.round(b.hp * g.k), home = b.at ?? 0; // a `hold` 大妖's bar: the charges still to stand
    const sk = hooksOf(g, b.beast);
    return { ...b, i, isBoss: true, on: true, hp, hpMax: hp, max: hp, x: home, home, z: TOP + 6, mode: 'enter', modeT: 0, charges: 0,
      chargeT: b.charge.first ?? b.charge.every * 0.6, line: null, half: b.half ?? 0.3, kind: b.charge.kind ?? 'roll', ...(sk.length ? { skills: sk, sk: {} } : {}),
      ...(b.weak ? { weakSt: weakNew(b.weak, g.weakRand) } : {}), ...(b.hold ? { held: 0 } : {}) };
  });
  g.boss = g.bosses[0];
  g.phase = 'boss';
  for (const bs of g.bosses) {
    g.events.push({ t: 'boss', boss: bs.i, hp: bs.hp });
    if (bs.crowd) crowdIn(g, bs);
  }
  for (const bs of g.bosses) if (bs.skills) beastDoes(g, bs, skillEvents('spawn', viewOf(g, bs), skillCtx(g, bs, 0)));
}

/** A 大妖's crowd (马小宝's · 马三's 家丁): a wave down the middle that comes with it — or several (a list), each down its `span`
    (合窳's packs down the side columns while it fights: what a hand that reads its cry clears between cries). */
function crowdIn(g, bs) {
  for (const c of [bs.crowd].flat()) {
    const i = g.waves.length;
    g.waves.push({ t: g.t, beasts: c.beasts, speed: c.speed ?? 4, i, on: false, done: false, crowd: bs.i, ...(c.span ? { span: c.span } : {}) });
  }
  startWaves(g);
}

/** How a charge comes down once its warning is over: `roll` down the column to `to`; `slam` lands at once where it
    stands (the shock runs down the column). True when it has arrived. */
const ARRIVE = {
  roll: (bs, c, dt) => { bs.z = Math.max(c.to ?? 4, bs.z - c.speed * dt); return bs.z <= (c.to ?? 4); },
  slam: () => true,
};

/** A 大妖 in these is charging (or just back from one): another waits its turn — two never come at once. */
const BUSY = new Set(['warn', 'rush', 'back']);

const BOSS_MODE = {
  enter(g, bs, c, dt) {
    bs.z -= bs.speed * 4 * slowK(g) * dt;
    if (bs.z <= bs.stand) { bs.z = bs.stand; bs.mode = 'walk'; }
  },
  walk(g, bs, c, dt) {
    bs.z = Math.max(0, bs.z - bs.speed * slowK(g) * dt);
    bs.x += clamp(bs.home - bs.x, -0.6 * dt, 0.6 * dt);
    if (bs.z <= 0) { bs.wallAcc = (bs.wallAcc ?? 0) + (bs.crush ?? 10) * dt; const d = Math.floor(bs.wallAcc); if (d) { bs.wallAcc -= d; hurtWall(g, d, 'boss', bs.beast); } return; }
    bs.chargeT -= dt;
    if (bs.chargeT <= c.warn && !g.bosses.some((o) => o !== bs && o.hp > 0 && BUSY.has(o.mode))) warn(g, bs, c); // one charge at a time
  },
  warn(g, bs, c, dt) {
    bs.modeT -= dt;
    bs.x += clamp(bs.line - bs.x, -1.4 * dt, 1.4 * dt);
    if (bs.modeT <= 0) { bs.mode = 'rush'; bs.from = bs.z; if (bs.kind === 'roll') bs.x = bs.line; g.events.push({ t: 'charge', boss: bs.i, col: bs.col, x: bs.line, kind: bs.kind }); }
  },
  rush(g, bs, c, dt) {
    if (!ARRIVE[bs.kind](bs, c, dt)) return;
    bs.mode = 'back';
    const hit = colOf(g.aimX) === bs.col;
    const lost = hit ? Math.min(g.squad - 1, Math.ceil(g.squad * c.kill)) : 0;
    if (lost > 0) { g.squad -= lost; g.stats.knocked += lost; g.events.push({ t: 'knock', boss: bs.i, n: lost, col: bs.col, x: bs.line }); }
    g.events.push({ t: 'charge_end', boss: bs.i, col: bs.col, x: bs.line, z: bs.kind === 'roll' ? bs.z : (c.to ?? 4), kind: bs.kind, lost });
    if (bs.hold) stood(g, bs, !hit);
  },
  back(g, bs, c, dt) {
    bs.z = Math.min(bs.from, bs.z + c.speed * 0.35 * dt);
    if (bs.z >= bs.from) { bs.mode = 'walk'; bs.chargeT = c.every; }
  },
  eat(g, bs, c, dt) {
    bs.modeT -= dt;
    if (bs.modeT <= 0) bs.mode = 'walk';
  },
};

/** A `hold` 大妖's charge over: stood out of its column, it is one fewer to stand (× 相克: 土 stands 水 1.5 a charge); taken in
    its column, it does not count. All stood: it turns back to the water (hp 0 — bossStep lays it down, the level is won). */
function stood(g, bs, out) {
  if (!out) return;
  const by = keOf(g, bs);
  bs.held += by;
  g.stats.held += by;
  bs.hp = Math.max(0, Math.round((bs.hold - bs.held) * 100) / 100);
  g.events.push({ t: 'held', boss: bs.i, held: bs.held, hold: bs.hold, by });
}

/** It marks the column the squad stands in, and (a roll) steps over to its head. */
function warn(g, bs, c) {
  bs.mode = 'warn';
  bs.charges += 1;
  bs.col = colOf(g.aimX);
  bs.line = colMid(bs.col);
  bs.modeT = c.warn;
  if (bs.kind !== 'roll') bs.line = bs.x; // a slam stamps where it stands; the column it marks is the squad's
  g.events.push({ t: 'charge_warn', boss: bs.i, col: bs.col, x: bs.kind === 'roll' ? bs.line : colMid(bs.col), sec: c.warn, from: bs.z, kind: bs.kind });
}

function bossStep(g, bs, dt) {
  if (bs.hp <= 0) {
    if (bs.on) {
      bs.on = false; bs.mode = 'down'; g.events.push({ t: 'bossdown', boss: bs.i, x: bs.x, z: bs.z });
      if (bs.skills) beastDoes(g, bs, skillEvents('die', viewOf(g, bs), skillCtx(g, bs, 0)));
    }
    return;
  }
  if (bs.skills) beastDoes(g, bs, skillEvents('tick', viewOf(g, bs), skillCtx(g, bs, dt)));
  if (bs.weakSt) for (const e of weakStep(bs.weakSt, bs.weak, dt, g.weakRand)) g.events.push({ t: 'weak', boss: bs.i, kind: bs.weak.kind, ...e });
  // A spell's holds (木藤 roots it, 冰锥 slows it) and its skills' pace (asleep it stands): a walking 大妖's time runs at its pace;
  // a charge is never held.
  const pace = bs.skills ? paceOf(bs) : null;
  const k = bs.mode === 'walk' || bs.mode === 'enter' ? heldK(bs, dt) * (pace?.hold ? 0 : pace?.speed ?? 1) : 1;
  BOSS_MODE[bs.mode](g, bs, bs.charge, dt * k);
}

/** Won: every 大妖 down and the road clear (a crowd still coming is still the fight). */
const bossesDone = (g) => g.bosses.every((b) => b.hp <= 0) && !g.live.length;

/* ── the beasts' skills (beast-skills.js: what a skill does is the table's; what its events mean on this road is here) ── */

// The table's hooks think in 守墙关's px. On this road one z is 1 / `jieyinPx` of them (its range line, 600 px, is this road's 100)
// and a column (0.66 of x) about one of its lanes, 110 px: ACROSS px a unit of x.
const ACROSS = 165;
/** A group is in reach once it walks the near part of the road (where the stream lands thick); a 大妖 once it is on it. */
const REACH = 60;
/** What one of 守墙关's towers is here, for a beast that carries one off: this share of the squad (a file of it). */
const TAKE = 0.15;

const pxOf = (g) => 1 / (g.kit.jieyinPx || 0.1667);
const hidOf = (o) => (o.isBoss ? `b${o.i}` : `w${o.id}`);
/** What a hook sees of a group or a 大妖: one beast, in 守墙关's px, with its skills' state (`sk`, shared). */
function viewOf(g, o) {
  const x = o.isBoss ? o.x : waveU(o), z = o.isBoss ? o.z : o.front;
  return { id: hidOf(o), kind: o.isBoss ? o.beast : o.kind, hp: o.hp, max: o.max, x: x * ACROSS, y: (TOP - z) * pxOf(g), called: Boolean(o.called), skills: o.skills, sk: o.sk };
}
const byHid = (g, id) => g.live.find((w) => hidOf(w) === id) ?? g.bosses.find((b) => hidOf(b) === id) ?? null;
/** The squad, the one tower here: where it stands, and whether a beast may carry a file of it off (one at a time). */
const squadTower = (g) => ({ id: 'squad', x: g.aimX * ACROSS, y: TOP * pxOf(g), take: !g.carried.length && g.squad > 1 });
function skillCtx(g, o, dt) {
  const up = [...g.live.filter((w) => w.hp > 0), ...bossesUp(g)];
  return { beasts: up.map((x) => viewOf(g, x)), fallen: g.bosses.filter((b) => b.hp <= 0).map((b) => viewOf(g, b)), towers: [squadTower(g)], dt, rnd: g.rand,
    reach: o.isBoss ? o.z < TOP : o.front <= REACH };
}
/** A group's skills this step: their tick, then its pace (held · speed · up in the air, `aloft`). */
function skillStep(g, w, dt) {
  beastDoes(g, w, skillEvents('tick', viewOf(g, w), skillCtx(g, w, dt)));
  const pace = paceOf(w), up = !(w.aloft > 0) && pace.z > 0;
  w.aloft = pace.z;          // up in the air (a hover): the play lifts it, a bot sees a stoop coming
  if (up) callStoop(g, w);
  w.paused = pace.hold;      // it stands (asleep, hovering)
  return pace;
}
/** 银月's call: a beast just up over the squad's column — half the time she says where to step: the middle from a side, from the
    middle the side worth more; never a column another beast hangs over, nor one a 大妖 is charging down. */
export const CALL = 0.5;
function callStoop(g, w) {
  const col = colOf(waveU(w));
  if (colOf(g.aimX) !== col || g.callRand() >= CALL) return;
  const over = new Set(g.live.filter((o) => o.aloft > 0 && o.hp > 0).map((o) => colOf(waveU(o))));
  for (const bs of g.bosses) if (bs.hp > 0 && BUSY.has(bs.mode) && bs.col) over.add(bs.col);
  const free = (c) => !over.has(c);
  const sides = ['L', 'R'].filter((c) => c !== col && free(c)).sort((a, b) => sideValue(g, b) - sideValue(g, a));
  const to = col !== 'M' && free('M') ? 'M' : sides[0];
  if (!to) return;
  g.call = { col: to, g: w.id, t: g.t };
  g.events.push({ t: 'call', col: to, from: col, g: w.id });
}

/** The heads of a `head` weak moment are the road's columns, left to right (games/kit/weak.js: 「撒豆布阵's three are its columns」). */
export const HEADS = ['L', 'M', 'R'];
/** 相克 on a `ke` level: the squad's element on the 大妖's root (wuxing.js clash; none taken yet: × 1). `ke: true` weighs by the
    table as it stands; `ke: { pow }` raises it to `pow` (a rung that teaches it: the right element plainly better, the wrong one
    plainly worse — the table still says which is which). */
export const keOf = (g, bs) => (g.level.ke ? clash(g.el, g.kit.beasts[bs.beast]?.root) ** (g.level.ke.pow ?? 1) : 1);
/** On a `ke` level, the element that overcomes its 大妖 (`right`) and the one its 大妖 overcomes (`wrong`): what a hand plays for. */
export function keEls(g) {
  const root = g.kit.beasts[bossRows(g.level)[0]?.beast]?.root;
  const els = Object.keys(FEEDS);
  return { right: els.find((el) => clash(el, root) > 1) ?? null, wrong: els.find((el) => clash(el, root) < 1) ?? null };
}
/** × on a blow at a 大妖 landing up column `col` — THE one place (shots, 雷符 and 结印 through hurtBoss; the bots read it): its weak
    moment (weak.js — a head boss by the column's head; a crying one any) × 相克. A blow with no column of its own (雷符) lands
    where the squad stands; a 结印 up its lane. */
export function blowMul(g, bs, col = colOf(g.aimX)) {
  const w = bs.weakSt ? weakMul(bs.weakSt, bs.weak, HEADS.indexOf(col)) : 1;
  return w * keOf(g, bs);
}

/** Harm to a 大妖 (a shot, 雷符, 结印) up column `col`, × blowMul, its skills' share on it: → what it took. A `hold` 大妖 takes no
    harm: the blow pushes it back up the road (`push` z a unit of harm, while it walks; never past where it stands). */
function hurtBoss(g, bs, d, col = colOf(g.aimX)) {
  d *= blowMul(g, bs, col);
  if (bs.hold) {
    if (bs.mode === 'walk') bs.z = Math.min(bs.stand, bs.z + d * (bs.push ?? 0));
    g.stats.pushed += d;
    return 0;
  }
  if (d <= 0) g.stats.wasted += 1; // a shadow head: spent on nothing
  if (bs.skills) d *= takenBy(bs);
  d = Math.min(bs.hp, d);
  bs.hp -= d;
  g.stats.bossDmg += d;
  if (bs.skills && bs.hp > 0) beastDoes(g, bs, skillEvents('hit', viewOf(g, bs), { ...skillCtx(g, bs, 0), dmg: d }));
  return d;
}
const roadX = (o) => (o.isBoss ? o.x : waveU(o));
const roadZ = (o) => (o.isBoss ? o.z : o.front);
/** Who it is in an event: a group (`g`, its kind) or a 大妖 (`boss`, its beast). */
const whoOf = (o) => (o.isBoss ? { boss: o.i, kind: o.beast } : { g: o.id, kind: o.kind });

/** What a skill's event means here (exhaustive over beast-skills.js DOES; tests/game-sadoushou-skills.test.mjs holds it). */
export const BEAST_DOES = {
  say(g, o, e) { g.stats.skills += 1; g.events.push({ t: 'skill', skill: e.skill, ...whoOf(o), x: roadX(o), z: roadZ(o) }); },
  sleep(g, o, e) { g.stats.slept += 1; g.events.push({ t: 'sleep', ...whoOf(o), sec: e.for, x: roadX(o), z: roadZ(o) }); },
  /** The pack slips round: `n` packs of its kind, each `share` of what is left of it, come down the side columns from where it is. */
  flank(g, o, e) {
    if (o.isBoss) return;
    const left = waveCount(o), p = g.beasts[e.kind]?.power ?? 1;
    for (let k = 0; k < e.n; k += 1) {
      const col = k % 2 ? 'R' : 'L', mid = colMid(col), n = Math.max(1, Math.round(left * e.share));
      const pack = groupOf(g, { i: o.i, span: [mid - 0.2, mid + 0.2], units: [{ b: e.kind, n, p }], front: o.front, speed: o.speed, called: true });
      g.live.push(pack);
      g.stats.flanked += n;
      g.events.push({ t: 'flank', g: pack.id, from: o.id, col, n, z: o.front });
    }
  },
  heal(g, o, e) {
    const t = byHid(g, e.id);
    if (!t || t.hp <= 0) return;
    const hp = Math.min(e.hp, t.max - t.hp);
    if (hp <= 0) return;
    t.hp += hp;
    g.stats.healed += hp;
    g.events.push({ t: 'heal', ...(t.isBoss ? { boss: t.i } : { g: t.id }), from: o.id, hp, x: roadX(t), z: roadZ(t) });
  },
  /** It stoops down its column: the squad standing there stands still (its stream stops) `for` s; stepped off, nothing. */
  still(g, o, e) {
    const col = colOf(roadX(o)), hit = colOf(g.aimX) === col;
    if (hit) { g.stillT = Math.max(g.stillT, e.for); g.stillOf = 'beast'; g.stats.stilled += 1; }
    g.events.push({ t: 'still', col, hit, sec: e.for, x: roadX(o), z: roadZ(o) });
  },
  /** It carries a file of the squad off (TAKE of it), until it lets go. */
  snatch(g, o, e) {
    if (!squadTower(g).take) return;
    const n = Math.max(1, Math.min(g.squad - 1, Math.round(g.squad * TAKE)));
    g.squad -= n;
    g.carried.push({ by: hidOf(o), n });
    g.stats.snatched += n;
    g.events.push({ t: 'snatch', ...whoOf(o), n, x: roadX(o), z: roadZ(o) });
  },
  /** It lets them go: back in the squad. On a `rescue` level (Galaga): struck free (beast-skills.js letGo, `rescued`), they come
      back and lift the squad a tier; kept till its time is up, they are gone (as 撒豆冲关's: sadou/core.js BEAST_DOES.drop). */
  drop(g, o, e) {
    const c = g.carried.find((x) => x.by === hidOf(o));
    if (!c) return;
    g.carried = g.carried.filter((x) => x !== c);
    if (g.level.rescue && !e?.rescued) { g.stats.gone += c.n; g.events.push({ t: 'gone', ...whoOf(o), n: c.n, x: roadX(o), z: roadZ(o) }); return; }
    g.squad += c.n;
    const up = Boolean(g.level.rescue) && g.tier < g.level.tiers.length - 1;
    if (g.level.rescue) { g.stats.rescued += c.n; if (up) g.tier += 1; }
    g.events.push({ t: g.level.rescue ? 'rescue' : 'drop', ...whoOf(o), n: c.n, x: roadX(o), z: roadZ(o), ...(g.level.rescue ? { tier: g.tier, up } : {}) });
  },
  /** A head of two: the board lays both (its `boss` rows); this pairs it with the other of its kind. */
  twin(g, o) {
    if (!o.isBoss || twinOf(o) != null) return;
    const other = g.bosses.find((b) => b !== o && b.beast === o.beast && b.sk && twinOf(b) == null);
    if (other) pair(viewOf(g, o), viewOf(g, other)); // views share each one's `sk`: the pairing is kept on the 大妖
  },
  /** A fallen 大妖 pulled back up by its twin: on the road again, beside it. */
  revive(g, o, e) {
    const t = byHid(g, e.id);
    if (!t?.isBoss || t.hp > 0) return;
    Object.assign(t, { hp: Math.max(1, Math.round(e.hp)), on: true, mode: 'walk', chargeT: t.charge.every, z: Math.max(t.z, o.z) });
    g.stats.revived += 1;
    g.events.push({ t: 'revive', boss: t.i, by: o.i, hp: t.hp, x: t.x, z: t.z });
  },
};

function beastDoes(g, o, events) {
  for (const e of events) BEAST_DOES[e.do](g, o, e);
}
/* ── 结印 ── */

/** A level's 结印 move, its one row from the kit's named sets (`jieyinSets`: its `jieyin.set`, a story level `simple`, else
    `full`): the level's `cast` (jieyin/cast.js — the one place; the kit's `jieyinCast` on a 兽潮 night). Data says it; no level
    is named here. */
export function movesOf(kit, level, open = () => true) {
  const c = level.jieyin;
  if (!c) return [];
  return castRows(c.moves ?? kit.jieyinSets?.[setOf(level)] ?? [], level, kit.jieyinCast, open); // `open`: the save's gate (sadoushou.js gateOpen)
}
const setOf = (level) => level.jieyin?.set ?? (level.story ? 'simple' : 'full');
/** A level's 结印 with its moves laid in (what the dock and the engine read), and where the dock stands on the board
    (the kit's `jieyinDock`, a level's own `dock` over it). */
export const jieyinOf = (kit, level, open = () => true) => (level.jieyin ? { ...level.jieyin, moves: movesOf(kit, level, open), unit: level.jieyin.unit ?? kit.jieyinUnit?.[setOf(level)] ?? 1, px: kit.jieyinPx ?? 0, dock: level.jieyin.dock ?? kit.jieyinDock ?? null, sayLeader: kit.leader?.say ?? null } : null);

/** The kit as this level draws it: a 头目 (a `boss` row with `leader`, 兽潮's finale) wears `kit.leader.name` — the play reads
    a 大妖's name off its kind's row, so the row is named for this level only. */
export function kitFor(kit, level) {
  const named = bossRows(level).filter((b) => b.leader && kit.leader?.name);
  if (!named.length) return kit;
  return { ...kit, beasts: { ...kit.beasts, ...Object.fromEntries(named.map((b) => [b.beast, { ...kit.beasts[b.beast], name: kit.leader.name }])) } };
}

const spellKit = (g) => g.jieyin;
const spellOn = (g, c = spellKit(g)) => Boolean(c) && (g.phase === 'waves' || g.phase === 'boss')
  && (c.when === 'always' || (c.when === 'waves' ? g.live.length > 0 || bossesUp(g).length > 0 : bossesUp(g).length > 0));

/** What the dock shows: offered now (`on`), one may fly (`ready`), the rest left (`cool` of `coolOf` s). */
export function jieyinState(g, c = spellKit(g)) {
  const on = spellOn(g, c);
  return { on, soon: !on && jieyinSoon(g, c), ready: on && g.spellCool <= 0, cool: g.spellCool, coolOf: c?.cool ?? 0, boss: null, leader: bossesUp(g).some((b) => b.leader) };
}

/** The ready card's moment (Hanli 10-28: 「结手印前给一个提示, 让用户准备好」): a `boss` offer, every wave out on the road and
    the 大妖 next. */
export const jieyinSoon = (g, c = spellKit(g)) => Boolean(c) && (c.when ?? 'boss') === 'boss' && g.phase === 'waves'
  && bossRows(g.level).length > 0 && g.waves.every((w) => w.on) && !g.waves.every((w) => w.done)
  && (bossRows(g.level).every((b) => b.leader) ? 'leader' : true); // 'leader': a 头目 comes, the ready card names it so (helper.js soonLine)

const LANE = { left: 'L', middle: 'M', right: 'R' };
const waveU = (w) => (w.span[0] + w.span[1]) / 2;

/** What a 结印 strikes: the 大妖 when it is out on the road; else the nearest wave on the road down `col`; else the nearest wave
    in any column; else null. Cards and stone walls are never a target. */
export function beastFor(g, col) {
  const boss = bossesUp(g).filter((b) => b.z < TOP).reduce((a, b) => (!a || b.z < a.z ? b : a), null);
  if (boss) return boss;  // two out (马小宝 · 马三): the nearer
  const on = g.live.filter((w) => w.hp > 0 && w.front < TOP);
  const nearest = (ws) => ws.reduce((a, w) => (!a || w.front < a.front ? w : a), null);
  return nearest(on.filter((w) => colOf(waveU(w)) === col)) ?? nearest(on);
}

/** A move made at the camera: it strikes a beast (beastFor) — the dock's lane (left · middle · right) first, else
    the squad's column; true when it flew — false when not offered now, resting, or no beast is on the road (the seals
    are not spent). The event carries where it struck (`x` across, `z` up the road) for the 火弹's flight. */
export function castJieyin(g, id, lane = null) {
  const c = spellKit(g), m = c?.moves?.find((x) => x.id === id) ?? c?.moves?.[0];
  if (!m || !jieyinState(g, c).ready) return false;
  const hit = beastFor(g, LANE[lane] ?? colOf(g.aimX));
  if (!hit) return false;
  const boss = Boolean(hit.isBoss);
  // 师父传印: the seal's mastery (`jieyin.mastery[move id]` = 1 + power, from the 印谱; none → 1) lends the spell its strength.
  const K = c.mastery?.[m.id] > 0 ? c.mastery[m.id] : 1;
  const does = spellDoes(m.id, { unit: c.unit ?? 1, K, mul: boss ? c.bossMul ?? 1 : 1, held: (hit.holdT ?? 0) > 0 }); // held: 缚斩's harder strike (spellbook.js)
  if (!does) return false;
  const raw = dpsOf(g) * does.dmg; // `dmg` here is seconds of the squad's attack
  const dmg = boss ? Math.min(raw, hit.hpMax * (c.bossCap ?? 1)) : raw; // a big chunk of a 大妖, never the whole fight
  g.spellCool = c.cool;
  g.casts += 1;
  // The page's (`show`): it flies first (jieyin/flight.js — 剑诀 one loop over the field, a dive), the harm falls at the
  // landing; the sims and the tests land it at once.
  const fly = g.show ? (g.calm ? 0.2 : lookOf(m.id)?.fly ?? 0.5) : 0;
  const land = () => landSpell(g, hit, dmg, boss, does, c, LANE[lane] ?? colOf(g.aimX));
  if (fly > 0) (g.landing ??= []).push({ at: g.t + fly, land }); else land();
  const x = boss ? hit.x : waveU(hit);
  g.events.push({ t: 'spell', move: m.id, col: colOf(x), x, z: boss ? hit.z : hit.front, dmg: Math.round(dmg), fly, on: boss ? 'boss' : 'wave', root: does.root, slow: does.slow ? does.slowFor : 0, push: boss ? 0 : does.push, ...(boss ? { boss: hit.i } : {}) });
  return true;
}

/** The cast lands: its harm (none for a move of no power: 木藤 only roots), then its holds — the pack (or the 大妖) stands
    `root` s, walks at `slow` for `slowFor` s; a pack is pushed back up the road (`push`, 守墙关's px × `px`; never the 大妖). */
function landSpell(g, hit, dmg, boss, does, c, col) {
  if (dmg > 0) {
    if (boss) hurtBoss(g, hit, dmg, col);
    else hurtGroup(g, hit, dmg, 'open');
  }
  if (does.root) hit.holdT = Math.max(hit.holdT ?? 0, does.root);
  if (does.slow) { hit.slowT = Math.max(hit.slowT ?? 0, does.slowFor); hit.slowF = does.slow; }
  if (does.push && !boss && hit.hp > 0) hit.front = Math.min(TOP - 1, hit.front + does.push * (c.px ?? 0));
}

/** A pack's or a 大妖's own pace under a spell's holds: 0 rooted, its slow, else 1 — and the holds run down. */
function heldK(o, dt) {
  const k = (o.holdT ?? 0) > 0 ? 0 : (o.slowT ?? 0) > 0 ? o.slowF ?? 1 : 1;
  if (o.holdT > 0) o.holdT = Math.max(0, o.holdT - dt);
  if (o.slowT > 0) o.slowT = Math.max(0, o.slowT - dt);
  return k;
}

/** The casts in the air: the ones whose time has come land. */
function landingStep(g) {
  if (!g.landing?.length) return;
  const due = g.landing.filter((l) => l.at <= g.t);
  g.landing = g.landing.filter((l) => l.at > g.t);
  for (const l of due) l.land();
}

/* ── the run ── */

/** Stars by the share of the wall left, [★★★, ★★]; ★★★ also wants the level done inside `par` s. Any win is ★. */
/* ── the mirror's light (a level's `beam`: see the head of this file) ── */

const BEAM = {
  wait(g, b, row) {
    if (b.t > 0) return;
    b.mode = 'warn'; b.t = row.warn; b.col = colOf(g.aimX);
    g.events.push({ t: 'beam_warn', col: b.col, sec: row.warn, n: b.n });
    if (b.n === 0 && row.dip) { if (row.dip > g.slowT) { g.slowT = row.dip; g.slowOf = 'dip'; } g.events.push({ t: 'beam_dip', sec: row.dip }); } // the torches dip (no 冰符 chip: play.js drawChip)
  },
  warn(g, b, row) {
    if (b.t > 0) return;
    const hit = colOf(g.aimX) === b.col;
    if (hit) { g.stillT = Math.max(g.stillT, row.hold); g.stillOf = 'beam'; g.stats.stilled += 1; }
    g.events.push({ t: 'beam', col: b.col, hit, sec: row.hold, n: b.n });
    b.mode = 'wait'; b.t = row.every; b.n += 1;
  },
};
function beamStep(g, dt) {
  if (!g.beam) return;
  g.beam.t -= dt;
  BEAM[g.beam.mode](g, g.beam, g.level.beam);
}

export function stars(level, wallLeft, sec = 0) {
  const f = wallLeft / level.wall, [three, two] = level.stars;
  return f >= three && sec <= (level.par ?? Infinity) ? 3 : f >= two ? 2 : 1;
}

function end(g, won) {
  if (g.phase === 'won' || g.phase === 'lost') return;
  g.phase = won ? 'won' : 'lost';
  g.events.push({ t: 'end', won, stars: won ? stars(g.level, g.wall.hp, g.t) : 0, wall: g.wall.hp, sec: g.t });
}

export function step(g, dt) {
  if (g.phase === 'won' || g.phase === 'lost') return g;
  g.t += dt;
  g.spellCool = Math.max(0, g.spellCool - dt);
  g.stillT = Math.max(0, g.stillT - dt);
  formStep(g, dt);
  emit(g, dt);
  startWaves(g);
  moveBelt(g, dt);
  moveShots(g, dt);
  landingStep(g);
  marchWaves(g, dt);
  beamStep(g, dt);
  if (g.phase === 'waves' && g.waves.every((w) => w.done)) bossIn(g);
  if (g.phase === 'boss') {
    for (const bs of g.bosses) bossStep(g, bs, dt);
    if (bossesDone(g)) end(g, true);
  }
  return g;
}

/** Beasts on the road now, and the whole 兽潮 still to beat (the big red number, from the start). */
export const hordeNow = (g) => g.live.reduce((s, w) => s + waveCount(w), 0);
export const hordeAll = (g) => hordeNow(g) + g.waves.filter((w) => !w.on).reduce((s, w) => s + w.beasts.reduce((a, [, n]) => a + Math.max(1, Math.round(n * g.k)), 0), 0);

// ---------------------------------------------------------------- bots (the levels' balance tests play these)

/** What a side column is worth a second right now: a card there to pump grows `step` a hit at the stream's density
    (a red one first pays back its debt); a wall in front costs its hp first and is worth what it hides. */
export function sideValue(g, col) {
  const dps = Math.max(1e-6, dpsOf(g)), rate = rateOf(g);
  const first = g.belt.find((it) => !it.gone && it.col === col && it.z > 3 && it.z < TOP);
  if (!first) return 0;
  const room = Math.max(0, capOf(g) - g.squad); // a + card past the cap pays nothing
  if (first.kind === 'block') {
    const behind = g.belt.find((it) => !it.gone && it.col === col && it.z > first.z && it.kind === 'card');
    const worth = first.gives === 'tier' ? g.squad * 0.5 : behind ? (behind.fx ? fxWorth(g, behind, behind.cap) : Math.min(room, behind.cap)) : 0;
    return worth / (first.hp / dps + 0.5);
  }
  const time = first.z / (g.level.belt.speed + g.level.shot.speed * 0.3);
  if (first.wx) return wxWorth(g, first.wx) / Math.max(0.5, time);
  const up = Math.min(first.cap - first.n, rate * first.step * time);
  if (first.fx) return fxWorth(g, first, first.n + up) / Math.max(0.5, time);
  return Math.max(0, Math.min(room, first.n + up)) / Math.max(0.5, time);
}

// What a power is worth, in 豆兵 (the bots' one currency): a form its extra attack over its seconds, spread over the next
// HORIZON s (an armoured front makes 火弹 · 穿云 worth more; one on is worth what is left of it); 冰符 half the squad for its
// seconds; 雷符 the beasts it would strike; 换命 the squad after the trade, tiered up, less the squad now.
const HORIZON = 12;
const FORM_MUL = { huo: 1.6, lian: 2, fen: 1.4, chuan: 1.5 };
const armoured = (g) => g.live.some((w) => w.armor && w.front < TOP && g.beasts[frontOf(w)]?.armor);
/** The attack's multiplier on the beasts while a form is on (1: none). */
export function formMul(g, form = g.form?.id) {
  if (!form) return 1;
  return FORM_MUL[form] + ((form === 'huo' || form === 'chuan') && armoured(g) ? 1 : 0);
}
export function fxWorth(g, it, n = it.n) {
  n = Math.min(it.cap, n);
  const sq = g.squad, onRoad = g.live.some((w) => w.front < TOP) || bossesUp(g).length > 0;
  if (FORMS.includes(it.fx)) {
    const now = g.form ? (formMul(g) - 1) * g.form.t : 0;
    return Math.max(0, sq * ((formMul(g, it.fx) - 1) * n - now) / HORIZON) * (onRoad ? 1 : 0.5);
  }
  if (it.fx === 'bing') return g.live.length ? (sq * 0.5 * n) / HORIZON : 0;
  if (it.fx === 'lei') {
    const rows = Math.floor(n), per = (g.level.dps ?? 1) * tierOf(g).power * (g.boost ?? 1);
    const hp = g.live.filter((w) => w.front < TOP).reduce((s, w) => s + Math.min(w.hp, rows * perRank(w.span, g.level) * w.units.at(-1).p), 0);
    return hp / Math.max(1e-6, per * HORIZON);
  }
  if (it.fx === 'mu') return g.live.length || bossesUp(g).length ? (sq * 0.75 * n) / HORIZON : 0; // a root: 冰符's slow, all the way
  if (it.fx === 'tu') return (sq * Math.min(n, g.wall.max - g.wall.hp)) / g.wall.max;
  if (it.fx === 'huan') {
    const cost = clamp(-n / 100, 0, 0.9), tiers = g.level.tiers;
    const up = g.tier < tiers.length - 1 ? tiers[g.tier + 1].power / tierOf(g).power : Math.min(fxOf(g, 'huan').boost ?? 1.3, (fxOf(g, 'huan').max ?? 1.69) / (g.boost ?? 1));
    return Math.max(0, sq * (1 - cost) * up - sq);
  }
  return 0;
}

/** What a 五行卡 showing `el` is worth taken: its power's worth; on a `ke` level × what the element does on the first 大妖 up (or
    to come) — a hand that knows 相克 waits for the face that overcomes it. The bot's own liking (clash squared, whatever the
    level's `ke.pow`), not what a blow takes: that is keOf's alone. */
export function wxWorth(g, el) {
  const face = wxFace(g, el);
  if (!face.fx) return 0;
  const w = fxWorth(g, { fx: face.fx, n: face.n ?? 0, cap: face.n ?? 0 });
  const bs = g.level.ke ? bossesUp(g)[0] ?? bossRows(g.level)[0] : null;
  return bs ? w * clash(el, g.kit.beasts[bs.beast]?.root) ** 2 : w;
}

/** A card about to reach the line in another column, worth standing under: a pumped + card (the squad under its cap),
    a power worth having. Its column, or null. */
function cardAt(g, near = 5) {
  const c = g.belt.find((it) => !it.gone && it.kind === 'card' && it.z <= near && (it.wx ? wxWorth(g, it.wx) > 0 : it.fx ? fxWorth(g, it) > 0 : Math.floor(it.n) >= 2 && g.squad < capOf(g)));
  return c ? c.col : null;
}

/** The seconds before a group must be dealt with: its walk to the wall — to `stand` for 犰狳 (0 once spitting), to the
    burst line for 蠪侄. */
export function etaOf(g, w) {
  if (w.role === 'spit' && w.held < (g.beasts[w.units[0].b].spit.hold ?? 14)) return w.front <= w.stand + 0.5 ? 0 : (w.front - w.stand) / w.speed;
  if (w.burst) {
    const b = waveLeft(w).find((u) => u.n > 0 && g.beasts[u.b]?.burst);
    if (b) return Math.max(0, w.front - g.beasts[b.b].burst.z) / w.speed;
  }
  return w.front / w.speed;
}

/** The column to shoot: the one the most pressing group is in (the middle where nothing presses). */
export function fireCol(g) {
  let best = null, eta = Infinity;
  for (const w of g.live) { if (w.hp <= 0 || w.front >= TOP + 2) continue; const e = etaOf(g, w); if (e < eta) { eta = e; best = w; } }
  return best ? colOf(waveU(best)) : 'M';
}

/** Whether to turn on the tide now: when another second of buffing no longer brings the kill sooner (the squad's
    attack grows by what the best side pays), or the nearest wave is `close` s from the wall. `bias` > 1 turns late. */
export function shouldShoot(g, { bias = 1, close = 2.5 } = {}) {
  if (!g.live.length) return false;
  const hp = g.live.reduce((s, w) => s + w.hp, 0);
  const near = Math.min(...g.live.map((w) => etaOf(g, w)));
  if (near < close) return true;
  const dps = Math.max(1e-6, dpsOf(g) * formMul(g));
  const gain = Math.max(sideValue(g, 'L'), sideValue(g, 'R')) * (g.level.dps ?? 1) * tierOf(g).power * (g.boost ?? 1) * bias;
  const now = hp / dps, later = 1 + hp / (dps + gain);
  return later >= now - (g.level.press ?? 0);  // `press`: the seconds a buff must win back to be worth it
}

/** How hard the middle presses: the seconds the squad needs for the waves on the road over the seconds before the
    nearest reaches the wall (> 1: it gets there first). */
export function pressure(g) {
  if (!g.live.length) return 0;
  const hp = g.live.reduce((s, w) => s + w.hp, 0);
  const near = Math.min(...g.live.map((w) => w.front / w.speed));
  return (hp / Math.max(1e-6, dpsOf(g)) + 1.5) / Math.max(0.1, near);
}

const sideBest = (g) => (sideValue(g, 'L') >= sideValue(g, 'R') ? 'L' : 'R');
/** Off the charge's column, to the side worth the most (or the other side). */
function dodgeTo(g, col) {
  const sides = ['L', 'R'].filter((c) => c !== col);
  return colMid(sides.sort((a, b) => sideValue(g, b) - sideValue(g, a))[0]);
}

const sharp = new WeakMap(); // game → its sharp player (a player holds a little memory: when it last looked)

export const BOTS = {
  /** A sharp player: looks often, turns on the tide neither too early nor too late, never takes the poorer side,
      always gets off the charge's column. */
  good(g) {
    if (!sharp.has(g)) sharp.set(g, humanBot(`sharp|${g.seed}`, { react: 0.1, look: 0.3, judge: 0, wrong: 0, dodge: 1, lean: 0.5 }));
    return sharp.get(g)(g);
  },
  /** Never buffs: the middle only, and stands in the charge. */
  bad() { return colMid('M'); },
  /** Buffs forever and never shoots the tide. */
  greedy(g) { return colMid(sideBest(g)); },
  /** Never moves from where he stood. */
  idle() { return 0; },
};

/**
 * A first-time human (the lesson from 守墙关 10-20: a level tuned by perfect bots was too hard for Hanli): sees late,
 * reconsiders only every `look` s, misjudges when to turn on the tide (`judge`: a random spread on the pressure he
 * turns at), goes to the poorer side `wrong` of the time, gets out of the charge's column only `dodge` of the time.
 */
export function humanBot(seed, { react = 0.45, look = 1.6, judge = 0.6, wrong = 0.25, dodge = 0.6, lean = 1, read = 0.75, ke = null } = {}) {
  const r = seeded(`human|${seed}`);
  let want = 0, nextLook = 0, seen = 0, at = -1, cue = '', cues = 0;
  const decided = new Map();
  /** A 大妖's weak moment read (phase 2): each cue — a head shakes, a head turns true, a face screws up, a cry ends — read `read`
      of the time (a die only where a weak moment is: a level without one plays as before). */
  const reads = (g, bs) => {
    const st = bs.weakSt, sig = `${bs.i}|${st.kind === 'head' ? `${st.head}|${st.next}` : `${st.on}|${st.tell}`}`;
    if (sig !== cue) { cue = sig; cues += 1; decided.set(`weak|${cues}`, r() < read); }
    return decided.get(`weak|${cues}`);
  };
  /** 相克 (a `ke` level): the element he plays the 五行卡 for — `ke` 'right' (the one that overcomes the 大妖) or 'wrong' (the one
      it overcomes), or 'none' (he takes them as they come); not given, he has read the lead `read` of the time (one die a game)
      and plays for the right one, else none. */
  const playsFor = (g) => {
    if (!decided.has('ke')) decided.set('ke', ke ?? (r() < read ? 'right' : 'none'));
    return keEls(g)[decided.get('ke')] ?? null;
  };
  const pick = (g) => {
    const bs = g.bosses.find((b) => b.hp > 0 && b.mode === 'warn');
    const lit = !bs && g.beam?.mode === 'warn' ? g.beam : null; // the mirror's light creeping down a column
    const air = !bs && !lit && g.live.find((w) => w.aloft > 0 && w.hp > 0 && colOf(waveU(w)) === colOf(want)); // a beast standing in the air over his column (a stoop to come)
    const wb = g.bosses.find((b) => b.hp > 0 && b.on && b.weakSt && b.z < TOP); // a 大妖 with a weak moment, on the road
    if (bs) {
      const key = `${bs.i}|${bs.charges}`;
      if (!decided.has(key)) decided.set(key, r() < dodge);
      if (decided.get(key) && colOf(want) === bs.col) want = dodgeTo(g, bs.col);
    } else if (lit) {
      const key = `beam|${lit.n}`;
      if (!decided.has(key)) decided.set(key, r() < dodge);
      if (decided.get(key) && colOf(want) === lit.col) want = dodgeTo(g, lit.col);
    } else if (air && g.call?.g === air.id) {
      want = colMid(g.call.col); // 银月 called it: he does as she says
    } else if (air) {
      const key = `air|${air.id}`;
      if (!decided.has(key)) decided.set(key, r() < dodge);
      if (decided.get(key)) want = dodgeTo(g, colOf(waveU(air)));
    } else if (wb && reads(g, wb) && weakCol(g, wb)) {
      want = colMid(weakCol(g, wb));
    } else if (g.level.rescue && carrier(g)) {
      want = colMid(colOf(waveU(carrier(g)))); // 鬿雀 has his 豆兵: he fires at it till it lets them go
    } else if (g.level.ke && playsFor(g) && keCol(g, playsFor(g))) {
      want = colMid(keCol(g, playsFor(g))); // 相克: he turns the 五行卡 to the element he wants, and takes only that
    } else if (g.t >= nextLook) {
      nextLook = g.t + look * (0.6 + r() * 0.8);
      if (bossesUp(g).length) want = colMid('M');
      else {
        const bias = lean * (1 + (r() - 0.5) * 2 * judge);   // how early or late this player turns on the tide
        const side = r() < wrong ? (sideBest(g) === 'L' ? 'R' : 'L') : sideBest(g);
        const take = cardAt(g, 8);
        want = take && r() > wrong ? colMid(take) : shouldShoot(g, { bias, close: 2.5 * bias }) ? colMid(fireCol(g)) : colMid(side);
      }
    }
    if (at < 0 || g.t - at >= react) { seen = want; at = g.t; }
    return seen;
  };
  // 奇正 (a level's `qizheng`): 奇 where he stands at a side (the middle still struck while he pumps a card), 正 in the middle
  return (g) => {
    const x = pick(g);
    return g.zhen ? { x, zhen: colOf(x) === 'M' ? 'zheng' : 'qi' } : x;
  };
}

/** Where a hand that reads a 大妖's weak moment stands: under the true head (the next one as soon as it shakes); before a crying
    one (its face screwing up is the cue) — between cries (a blow then is worth little), at the pack that presses most, else the
    side worth more. Never into a column a charge is coming down. */
export function weakCol(g, bs) {
  const st = bs.weakSt;
  const col = st.kind === 'head' ? HEADS[st.next ?? st.head] : st.on || st.tell ? colOf(bs.x) : g.live.some((w) => w.hp > 0 && w.front < TOP) ? fireCol(g) : sideBest(g);
  return g.bosses.some((b) => b.hp > 0 && (b.mode === 'warn' || b.mode === 'rush') && b.col === col) ? null : col;
}

/** The next 五行卡 coming within reach of a hand's plan (`KE_REACH` z before it locks), or null. */
const KE_REACH = 30;
const nextWx = (g) => g.belt.filter((it) => !it.gone && it.wx && it.z > 0 && it.z < (g.kit.wuxing?.lock ?? 10) + KE_REACH).sort((a, b) => a.z - b.z)[0] ?? null;
/** Where a hand that plays the 五行卡 for element `want` stands (相克). Not yet on `want`: under the next card to turn it while it
    can still turn and shows another face; out of its column while it shows `want` and can still turn (a hit would turn it on);
    under it at the line once it is locked on `want`. Any other face is kept off the squad at the line (on `want` already, every
    other face). Null: no card in reach, or nothing to do about it now — he plays as he would. */
export function keCol(g, want) {
  const it = nextWx(g);
  if (!it) return null;
  const lock = g.kit.wuxing?.lock ?? 10, locked = it.z < lock, mine = it.wx === want, atLine = it.z < KE_LINE;
  const charged = (c) => g.bosses.some((b) => b.hp > 0 && (b.mode === 'warn' || b.mode === 'rush') && b.col === c);
  const here = colOf(g.aimX), away = here !== it.col && !charged(here) ? here : ['M', 'L', 'R'].find((c) => c !== it.col && !charged(c)) ?? null; // never into a charge
  if (g.el === want || (locked && !mine)) return atLine ? away : null;
  if (!mine) return charged(it.col) ? null : it.col; // turn it
  if (!locked) return away;                         // let it lock on his face
  return atLine && !charged(it.col) ? it.col : null; // take it
}
const KE_LINE = 8; // z: a card this near the line is taken by whoever stands in its column

/** The group carrying 豆兵 off (鬿雀's 食人), on the road: the first, or null. */
const carrier = (g) => g.carried.map((c) => byHid(g, c.by)).find((o) => o && !o.isBoss && o.hp > 0) ?? null;

/** Plays a whole level with a bot, headless (the bot always holds the stream). A bot says where to stand — a number — or that
    and the formation ({ x, zhen }: 奇正). */
export function sim(kit, level, bot, { seed = 'sim', dt = 1 / 30, maxSec = 400, casts = false } = {}) {
  const g = newGame(kit, level, { seed });
  let ended = null, maxShots = 0, maxHorde = 0;
  while (g.t < maxSec && !ended) {
    const a = bot(g);
    aim(g, typeof a === 'object' ? a.x : a, true);
    if (typeof a === 'object' && a.zhen) setZhen(g, a.zhen);
    if (casts && jieyinState(g).ready) castJieyin(g, null, bossesUp(g).length ? 'middle' : null); // a player casting each time it is ready
    step(g, dt);
    maxShots = Math.max(maxShots, g.shots.length);
    maxHorde = Math.max(maxHorde, hordeNow(g));
    for (const e of g.events) if (e.t === 'end') ended = e;
    g.events.length = 0;
  }
  return { won: Boolean(ended?.won), stars: ended?.stars ?? 0, wall: g.wall.hp, sec: g.t, peak: g.peak, squad: g.squad, tier: g.tier, casts: g.casts, maxShots, maxHorde, bossHp: g.boss?.hp ?? null, stats: g.stats, phase: g.phase, boost: g.boost };
}
