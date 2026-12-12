// chaifang.ts — 砸寨: the 柴房's practice throws (Hanli 10-27: 「可以, 加吧」 — the 观's places want boards of their own;
// 割绳子's daily generator stays cut). The woodshed yard by day: 黄鼠狼 have got in after the hens and hide among the
// woodpiles, and 小满 throws from the coop's side till every one has run. A branch of the book (no weasel in it): it sits at
// the book's 柴房 and uses only what the book has put in 小满's hands by then (the card law: stones; 箭 from 第二回; 火弹 · 冰锥
// · 金刃 from 第六回; 飞剑 from 古七 — the series grades a rung no lower than the story's first throw of its newest ammo).
// Rhythm p1 (2026-12-12; review ~/.cache/linggen-tasks/smallgames-review/zhazhai.md § 5): ten rungs, each ONE new thing from
// what the bundle already holds — a material (瓦 the glass, 石, 火药, 铁), a second weasel, or a throw (箭, 三样, 飞剑) — and the
// top: five layouts of one rung (`chaifang-top`, the page picks one by the day's seed: games/zhazhai.js). Each rung is made by
// `rung(n)` from its own seed (a small seeded generator, run when the bundle is built), so a rung is the same every time it is
// dealt and the bot proves exactly what is played (tests/game-zhazhai.test.mjs). Plain data: no Phaser here.
import { BirdType } from "../types/BirdType";
import { PigSize } from "../constants/PigSize";
import { BlockMaterial } from "../constants/Materials";
import { GRID_UNIT, GROUND_Y, SLINGSHOT_X } from "../config/GameConfig";
import type { LevelBlockConfig, LevelData, LevelPigConfig } from "./levels";

const U = GRID_UNIT;

/** mulberry32 over a string's hash: the rung's own numbers, the same every build. */
function seeded(text: string): () => number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A block by its size in grid units, its middle `x` and its foot `bottom` (as throws.ts `block`). */
function block(material: BlockMaterial, shape: "rectangle" | "square", gw: number, gh: number, x: number, bottom: number, skin?: string): LevelBlockConfig {
  const upright = shape === "rectangle" && gw < gh;
  const [cw, ch] = upright ? [gh, gw] : [gw, gh];
  return {
    x, y: bottom - (gh * U) / 2, width: gw * U, height: gh * U, material, rotation: upright ? 90 : 0,
    elementIndex: `${material}_${shape}_pristine_${cw}x${ch}`, ...(skin ? { skin } : {}),
  };
}
const LOG = "zz:prop-log";
const wood = (gw: number, gh: number, x: number, bottom: number) => block(BlockMaterial.WOOD, "rectangle", gw, gh, x, bottom, gw > gh ? LOG : undefined);
const weasel = (x: number, foot: number, size = PigSize.SMALL): LevelPigConfig => ({ x, y: foot - U / 2, size });

type Pile = { blocks: LevelBlockConfig[]; pig: LevelPigConfig | null };
type Lid = "wood" | "glass" | "stone" | "metal";
/** A lid of `lid` (3 long): 瓦 is the bundle's glass, 铁 its metal. */
const lidOf = (lid: Lid, x: number, bottom: number) =>
  lid === "wood" ? wood(3, 1, x, bottom) : block(lid === "glass" ? BlockMaterial.GLASS : lid === "stone" ? BlockMaterial.STONE : BlockMaterial.METAL, "rectangle", 3, 1, x, bottom);
/** A lid across two uprights, the weasel under it. */
function shelter(x: number, foot: number, lid: Lid, hides: boolean): Pile {
  return { blocks: [wood(1, 2, x - U, foot), wood(1, 2, x + U, foot), lidOf(lid, x, foot - 2 * U)], pig: hides ? weasel(x, foot) : null };
}
/** A stack of split wood `h` logs high (each 4 long, laid across), the weasel on top. */
function stack(x: number, h: number, hides: boolean): Pile {
  const blocks = Array.from({ length: h }, (_, k) => wood(4, 1, x + (k % 2 ? 0.25 : -0.25) * U, GROUND_Y - k * U));
  return { blocks, pig: hides ? weasel(x, GROUND_Y - h * U) : null };
}
/** A stack with a shelter on it: the weasel up under the lid. */
function tower(x: number, h: number, lid: Lid): Pile {
  const base = stack(x, h, false), top = shelter(x, GROUND_Y - h * U, lid, true);
  return { blocks: [...base.blocks, ...top.blocks], pig: top.pig };
}
/** A keg of powder (火药) on the ground beside the pile before it: a stone into it brings both down. */
function keg(x: number): Pile {
  return { blocks: [block(BlockMaterial.EXPLOSIVE, "square", 1, 1, x, GROUND_Y)], pig: null };
}

/** A pile as the plan names it: `shelter:<lid>`, `stack:<h>`, `tower:<h>:<lid>`, `keg`; `*` hides a weasel. */
function pileOf(kind: string, x: number): Pile {
  const hides = kind.endsWith("*"), [k, a, b] = kind.replace("*", "").split(":");
  if (k === "shelter") return shelter(x, GROUND_Y, (a ?? "wood") as Lid, hides);
  if (k === "stack") return stack(x, Number(a ?? 2), hides);
  if (k === "tower") return tower(x, Number(a ?? 1), (b ?? "wood") as Lid);
  return keg(x);
}

type Plan = { piles: string[]; throws: BirdType[] };
const S = BirdType.RED, ARROW = BirdType.ARROW, FIRE = BirdType.FIRE, ICE = BirdType.ICE, METAL = BirdType.METAL, SWORD = BirdType.YELLOW;
/** The ten rungs, each one new thing (the words below say which): what stands, left to right, and the basket. */
const PLAN: Plan[] = [
  { piles: ["shelter:wood*"], throws: [S, S, S] }, // 头一只: a log across two uprights
  { piles: ["stack:1", "stack:3*"], throws: [S, S, S] }, // 柴垛顶上: up on the pile
  { piles: ["stack:1", "shelter:glass*"], throws: [S, S, S] }, // 瓦棚: a tile roof breaks at a touch
  { piles: ["shelter:wood*", "stack:3*"], throws: [S, S, S, S] }, // 一上一下: two weasels
  { piles: ["stack:2*", "shelter:wood", "tower:1:stone*"], throws: [S, S, S, S] }, // 石板盖顶: a stone slab for a lid
  { piles: ["shelter:wood*", "stack:3", "tower:1:wood*"], throws: [ARROW, ARROW, S, S, S, S] }, // 带上弓: the bow's arrows
  { piles: ["tower:1:stone*", "keg", "shelter:stone*"], throws: [S, S, S, S, S] }, // 火药桶: powder by the pile
  { piles: ["shelter:stone*", "tower:1:metal*", "stack:2*"], throws: [S, S, S, S, S] }, // 铁箍: an iron lid no stone breaks
  { piles: ["shelter:stone*", "tower:1:metal*", "keg", "stack:1*"], throws: [FIRE, ICE, METAL, FIRE, S] }, // 三样: the 讲堂's three spells
  { piles: ["tower:2:metal*", "tower:1:stone*", "shelter:stone*"], throws: [SWORD, SWORD, S, S, S] }, // 飞剑
];
/** The top (`chaifang-top`): five layouts at least as tight as the last rung (each room under 3.03%: games.json's 筑基中成 band),
    every material, the whole basket; the series deals one a day (rules/series.mjs pageLv). Each on its own seed, the one whose
    yard measured that tight (2026-12-12). */
const TOP: (Plan & { seed: string })[] = [
  { piles: ["tower:2:metal*", "keg", "tower:1:stone*", "shelter:stone*"], throws: [SWORD, FIRE, S, S, S], seed: "chaifang-top-1d" },
  { piles: ["shelter:stone*", "tower:2:glass*", "keg", "stack:1*"], throws: [ARROW, FIRE, SWORD, S, S], seed: "chaifang-top-2b" },
  { piles: ["shelter:glass*", "keg", "tower:2:stone*", "tower:1:metal*"], throws: [FIRE, ICE, SWORD, S, S], seed: "chaifang-top-3e" },
  { piles: ["shelter:stone*", "tower:2:glass*", "keg", "stack:1*"], throws: [METAL, SWORD, FIRE, S, S], seed: "chaifang-top-4" },
  { piles: ["tower:2:metal*", "keg", "tower:1:stone*", "shelter:stone*"], throws: [SWORD, ARROW, FIRE, S, S], seed: "chaifang-top-5" },
];

/** A yard: its piles from x 1700 on, each a little apart by its seed. */
function yard(plan: Plan, seed: string, levelId: number, key: string, name: string): LevelData {
  const r = seeded(seed);
  const blocks: LevelBlockConfig[] = [], pigs: LevelPigConfig[] = [];
  let x = 1700 + Math.round(r() * 3) * 40;
  for (const kind of plan.piles) {
    const pile = pileOf(kind, x);
    blocks.push(...pile.blocks);
    if (pile.pig) pigs.push(pile.pig);
    x += (kind === "keg" ? 3 : 5) * U + Math.round(r() * 4) * 30;
  }
  return {
    levelId, key, name, description: "Weasels in the woodpiles.", theme: "forest", place: "chaifang", teachingFocus: "Bring the pile down on it.",
    birds: plan.throws.map((type) => ({ type })),
    structures: blocks, pigs, decor: [],
    slingshot: { x: SLINGSHOT_X, y: GROUND_Y - U },
    // Stars by stones left: every weasel run off is one ★, a stone to spare ★★, two ★★★ (a kill 5000, a spare 10000).
    starThresholds: { oneStar: 0, twoStars: pigs.length * 5000 + 10000, threeStars: pigs.length * 5000 + 20000 },
    bot: {},
  };
}
/** Rung `n` (1…10), or the top's layout `top` (1…5). */
export function rung(n: number, top = 0): LevelData {
  return top ? yard(TOP[top - 1], TOP[top - 1].seed, 30 + top, `chaifang-top-${top}`, `The Woodshed, top ${top}`)
    : yard(PLAN[n - 1], `chaifang-${n}`, 20 + n, `chaifang-${n}`, `The Woodshed ${n}`);
}

export const CHAIFANG_LEVELS: LevelData[] = [...PLAN.map((_, i) => rung(i + 1)), ...TOP.map((_, i) => rung(0, i + 1))];

/** Each rung's words, both languages: its name, its line, and its own teaching line (what is new on it). */
const NAMES: [string, string, string, string, string, string][] = [
  ["柴房 · 头一只", "一根木头横在两根柴上，底下缩着一只黄鼠狼。", "砸柴不砸鸡——把柴垛砸塌在它身上，它就跑了。",
    "The Woodshed · The first one", "A log laid across two uprights, and a weasel crouched under it.", "Hit the wood, not the hens: bring the pile down on it and it runs."],
  ["柴房 · 柴垛顶上", "柴垛顶上蹲着一只，眼睛盯着鸡笼。", "垛高了，打它脚底下那几根，整垛一歪它就站不住。",
    "The Woodshed · On top of the pile", "One squats on top of the woodpile, eyes on the hen coop.", "A tall pile: hit the logs under its feet and the whole pile leans."],
  ["柴房 · 瓦棚", "小棚子顶上盖的是瓦，底下缩着一只。", "瓦一碰就碎，石子砸穿瓦顶，直接落到它头上。",
    "The Woodshed · The tiled shed", "A little shed roofed with tiles, and one crouched under it.", "Tiles break at a touch: a stone goes through the roof onto its head."],
  ["柴房 · 一上一下", "两只，一只在柴底下，一只在柴垛上。", "两只两处：先砸哪一处，剩下的石子够不够另一处。",
    "The Woodshed · One up, one down", "Two: one under the wood, one on the pile.", "Two in two places: which first, and will the stones left do the other?"],
  ["柴房 · 石板盖顶", "柴垛上又搭了个小棚，石板盖顶。", "石板砸不碎，打它底下的柴，让石板自己压下来。",
    "The Woodshed · A stone slab for a lid", "A little shelter built on top of the pile, a stone slab for a roof.", "A slab will not break: knock the wood under it and let the slab come down."],
  ["柴房 · 带上弓", "前头一垛摞得老高，把后面那只挡得严严实实。阿禾把弓借你了。", "箭又快又平，擦着高垛顶飞过去，打后面那只；石子留给近处的棚。",
    "The Woodshed · Bring the bow", "A pile stacked high in front hides the one behind it. Ahe lends you the bow.", "An arrow flies fast and flat, over the tall pile at the one behind; keep the stones for the near shed."],
  ["柴房 · 火药桶", "棚子边上不知谁搁了一小桶火药。", "砸中火药桶，一炸一片，两处一起塌。",
    "The Woodshed · The powder keg", "Someone has left a little keg of powder beside the shed.", "Hit the keg: it blows, and both piles come down together."],
  ["柴房 · 铁箍", "那块松木板上箍着铁，搭在柴垛顶上当盖。", "铁的打不动，打它底下的柴腿，铁板自己砸下来。",
    "The Woodshed · The iron band", "That pine board bound with iron, laid on the pile for a lid.", "Iron will not move for a stone: knock out the legs and the iron falls on it."],
  ["柴房 · 三样", "褚先生教的那三样，在柴房里试试手。", "火弹落地就炸，冰锥半空点一下分三，金刃点一下直冲。",
    "The Woodshed · The three", "The three Master Chu taught, tried out in the woodshed.", "Fire bursts where it lands; ice splits in three at a tap; the metal blade flies straight at a tap."],
  ["柴房 · 飞剑", "短剑在手，三只躲得一处比一处深。", "飞剑又快又重，铁盖子也压得住，先打最深的那只。",
    "The Woodshed · The flying sword", "The short sword in hand, and three hiding each deeper than the last.", "The sword is fast and heavy, enough for an iron lid: the deepest one first."],
];
/** The rungs' words, both languages (levels.ts LEVEL_WORDS takes them with the throws'). */
export const CHAIFANG_WORDS: Record<number, Record<"zh" | "en", { name: string; description: string; teachingFocus: string }>> = Object.fromEntries(
  NAMES.map(([zn, zd, zt, en, ed, et], i) => [20 + i + 1, { zh: { name: zn, description: zd, teachingFocus: zt }, en: { name: en, description: ed, teachingFocus: et } }])
);
const TOP_NAMES: [string, string, string, string][] = [
  ["柴房 · 满院子", "柴房前后全是柴垛，哪一垛里都有眼睛。", "The Woodshed · The whole yard", "Woodpiles all round the shed, and eyes in every one."],
  ["柴房 · 瓦顶后头", "石板棚后面一座瓦顶高垛，再往后，火药桶旁边的柴上还蹲着一只。", "The Woodshed · Behind the tiles", "Past the slab shed a tall tiled pile; further back, one more on the wood by the keg."],
  ["柴房 · 瓦棚打头", "瓦棚在最前头，火药桶后面一座石板顶的高垛，最远那座盖着铁。", "The Woodshed · The tile shed first", "The tiled shed in front; past the keg a tall pile under a slab, and the far one under iron."],
  ["柴房 · 近处一只", "最近那只缩在石板棚里，后面瓦顶高垛，火药桶边上还蹲着一只。", "The Woodshed · The near one", "The nearest one crouches in the slab shed; behind it a tall tiled pile, and one more by the keg."],
  ["柴房 · 又来了", "昨天赶跑的，今天又回来了，换了地方。", "The Woodshed · Back again", "The ones chased off yesterday are back today, somewhere else."],
];
for (const [i, [zn, zd, en, ed]] of TOP_NAMES.entries()) CHAIFANG_WORDS[30 + i + 1] = {
  zh: { name: zn, description: zd, teachingFocus: "什么都用上：先看哪一垛最难，留最好的那一下给它。" },
  en: { name: en, description: ed, teachingFocus: "Use everything: find the hardest pile first and save your best throw for it." },
};
