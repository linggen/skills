// caoren.ts — 砸寨: the 讲堂's own ladder, 草人 (Hanli 2026-12-13, row 614XRqwZkK: 「讲堂另起一条小梯子：草人，五样法术轮着来」,
// in place of the 柴房's weasels the 讲堂早课 dealt before). Straw dummies at the back of the lecture hall, as in 古六's
// 讲堂试法 (data/throws.ts `jiangtang`), and 小满 trying 褚先生's five on them — 06-第六回: 「火是矛，冰是针，金是镰，木是绳，
// 土是墙」. Each rung brings ONE new thing and never steps back; each spell has its own rung and the thing it is for:
//   火弹 bursts where it lands · 冰锥 splits in three at a tap · 金刃 dashes at a tap and cuts wood (金克木) ·
//   木藤 roots into stone and splits it (木克土) · 土墙 drops straight down at a tap (a wall coming down).
// The card law: before 古六 he has no spell, so the first rung is stones (褚先生: 准头 first); the spells from 古六's 讲堂 on;
// the short flying sword from 古七. The series grades a rung no lower than the story's first showing of its newest throw
// (games.json series.zhazhai: the 讲堂试法 board shows 火弹 · 冰锥 · 金刃, `taught` names 古六's 讲堂 for 木藤 · 土墙 — the book
// teaches all five there). The dealer gives the rung of his realm (rules/series.mjs levelFor, the `jiangtang` lane).
// Plain data, made at build time and the same every time (tests/game-zhazhai.test.mjs plays each by the bot).
import { BirdType } from "../types/BirdType";
import { PigSize } from "../constants/PigSize";
import { BlockMaterial } from "../constants/Materials";
import { GRID_UNIT, GROUND_Y, SLINGSHOT_X } from "../config/GameConfig";
import type { LevelBlockConfig, LevelData, LevelPigConfig, TargetSpec } from "./levels";

const U = GRID_UNIT;

/** A block by its size in grid units, its middle `x` and its foot `bottom` (as throws.ts `block`). */
function block(material: BlockMaterial, shape: "rectangle" | "square", gw: number, gh: number, x: number, bottom: number, more: Partial<LevelBlockConfig> = {}): LevelBlockConfig {
  const upright = shape === "rectangle" && gw < gh;
  const [cw, ch] = upright ? [gh, gw] : [gw, gh];
  return {
    x, y: bottom - (gh * U) / 2, width: gw * U, height: gh * U, material, rotation: upright ? 90 : 0,
    elementIndex: `${material}_${shape}_pristine_${cw}x${ch}`, ...more,
  };
}
/** The dummy (the story's 讲堂试法 one, dummy.webp): standing on the floor at `x`, or up on a bench. */
const DUMMY: TargetSpec = { kind: "still", art: "dummy", w: 80, h: 185, draw: 130, health: 10 };
const standing = (x: number): LevelPigConfig => ({ x, y: GROUND_Y - U / 2, size: PigSize.SMALL });
const onBench = (x: number): LevelPigConfig => ({ x, y: GROUND_Y - U - 35, size: PigSize.SMALL });

type Spot = { blocks: LevelBlockConfig[]; dummies: LevelPigConfig[]; width: number };
/** What stands in the hall, by name, at `x` (its left edge); `g` is how far behind the cover the dummy stands (units):
    `open` a dummy alone · `bench:g` a bench, a dummy behind it · `up` a dummy on a bench ·
    `screen:h:g` a screen of two planks h units high (金刃 cuts it) · `wall:h:g` a column of stone blocks h high (木藤 splits it) ·
    `post:h:g` a fixed post h high (土墙 drops over it) · `row:n` n dummies shoulder to shoulder (冰锥 splits for them). */
function spot(kind: string, x: number): Spot {
  const [k, a, b] = kind.split(":"), n = Number(a);
  const g = (d: number) => Number((k === "bench" ? a : b) ?? d); // the dummy's gap behind its cover, units
  const bench = (bx: number) => block(BlockMaterial.WOOD, "rectangle", 4, 1, bx, GROUND_Y, { skin: "zz:prop-bench" });
  const behind = (edge: number, gap: number): Spot => ({ blocks: [], dummies: [standing(x + edge + gap * U)], width: edge + gap * U + U });
  if (k === "open") return { blocks: [], dummies: [standing(x + 40)], width: 2 * U };
  if (k === "bench") return { ...behind(4 * U, g(1)), blocks: [bench(x + 2 * U)] };
  if (k === "up") return { blocks: [bench(x + 2 * U)], dummies: [onBench(x + 2 * U)], width: 4 * U };
  if (k === "screen") return { ...behind(2 * U, g(1.8)), blocks: [block(BlockMaterial.WOOD, "rectangle", 1, n, x + U / 2, GROUND_Y), block(BlockMaterial.WOOD, "rectangle", 1, n, x + 1.5 * U, GROUND_Y)] };
  if (k === "wall") return { ...behind(U, g(1.8)), blocks: Array.from({ length: n }, (_, i) => block(BlockMaterial.STONE, "square", 1, 1, x + U / 2, GROUND_Y - i * U)) };
  if (k === "post") return { ...behind(U, g(1.3)), blocks: [block(BlockMaterial.WOOD, "rectangle", 1, n, x + U / 2, GROUND_Y, { fixed: true })] };
  if (k === "row") return { blocks: [], dummies: Array.from({ length: n }, (_, i) => standing(x + 40 + i * 95)), width: n * 95 + U };
  throw new Error(`caoren: no spot ${kind}`);
}

type Plan = { from: number; spots: (string | number)[]; throws: BirdType[] };
const S = BirdType.RED, FIRE = BirdType.FIRE, ICE = BirdType.ICE, METAL = BirdType.METAL, WOOD = BirdType.WOOD, EARTH = BirdType.EARTH, SWORD = BirdType.YELLOW;
/** The rungs, each one new thing (the words below say which): where the first spot stands, the spots left to right (a number
    is a gap, units), and the basket. */
const PLAN: Plan[] = [
  { from: 1300, spots: ["open"], throws: [S, S, S] }, // 准头: stones, before any spell
  { from: 1450, spots: ["open", 2, "up"], throws: [FIRE, FIRE, S] }, // 火弹: it bursts where it lands
  { from: 1700, spots: ["up", 3, "row:3"], throws: [ICE, ICE, S, S] }, // 冰锥: three at a tap
  { from: 1600, spots: ["screen:2:5"], throws: [METAL, METAL, S] }, // 金刃: it cuts the plank screen
  { from: 1600, spots: ["wall:2:3.5"], throws: [WOOD, WOOD, S] }, // 木藤: it splits the stone
  { from: 1600, spots: ["post:2:2.5"], throws: [EARTH, EARTH, S] }, // 土墙: it drops behind the post
  { from: 1400, spots: ["row:2", 1, "screen:2:4", 0, "wall:2:3.5", 0, "post:2:3.4"], throws: [ICE, METAL, WOOD, EARTH, FIRE, S] }, // 五样: the five in turn
  { from: 1400, spots: ["up", 1, "screen:2:4", 0, "wall:2:3.5", 0, "post:2:3.6"], throws: [SWORD, FIRE, METAL, WOOD, EARTH, S] }, // 飞剑 joins (古七)
];
/** The top (`caoren-top`): three halls of every spell and the sword, each tighter than the last rung; the series
    deals one a day (rules/series.mjs pageLv). */
const TOP: Plan[] = [
  { from: 1400, spots: ["row:2", 1, "wall:2:3.5", 0, "screen:2:4", 0, "post:2:2.3"], throws: [ICE, WOOD, METAL, EARTH, SWORD, FIRE] },
  { from: 1400, spots: ["up", 1, "wall:2:3.5", 0, "post:2:2.1", 0, "screen:2:4"], throws: [FIRE, WOOD, EARTH, METAL, SWORD, ICE] },
  { from: 1400, spots: ["screen:2:4", 0, "row:2", 0, "wall:2:3.5", 0, "post:2:2.6"], throws: [METAL, ICE, WOOD, EARTH, SWORD, FIRE] },
];

/** A hall: the spots from `from` on, left to right. */
function hall(plan: Plan, levelId: number, key: string, name: string): LevelData {
  const blocks: LevelBlockConfig[] = [], pigs: LevelPigConfig[] = [];
  let x = plan.from;
  for (const s of plan.spots) {
    if (typeof s === "number") { x += s * U; continue; }
    const at = spot(s, x);
    blocks.push(...at.blocks);
    pigs.push(...at.dummies);
    x += at.width;
  }
  return {
    levelId, key, name, description: "Straw dummies behind the lecture hall.", theme: "forest", place: "jiangtang", teachingFocus: "Knock the dummies down.",
    birds: plan.throws.map((type) => ({ type })),
    structures: blocks, pigs, decor: [], target: DUMMY,
    slingshot: { x: SLINGSHOT_X, y: GROUND_Y - U },
    // Stars by throws left: every dummy down is one ★, a throw to spare ★★, two ★★★ (a dummy 5000, a spare 10000).
    starThresholds: { oneStar: 0, twoStars: pigs.length * 5000 + 10000, threeStars: pigs.length * 5000 + 20000 },
    bot: {},
  };
}
/** Rung `n` (1…8), or the top's hall `top` (1…3). */
export function rung(n: number, top = 0): LevelData {
  return top ? hall(TOP[top - 1], 50 + top, `caoren-top-${top}`, `Straw Dummies, top ${top}`) : hall(PLAN[n - 1], 40 + n, `caoren-${n}`, `Straw Dummies ${n}`);
}

export const CAOREN_LEVELS: LevelData[] = [...PLAN.map((_, i) => rung(i + 1)), ...TOP.map((_, i) => rung(0, i + 1))];

/** Each rung's words, both languages: its name, its line, and its teaching line (what is new on it). */
const NAMES: [string, string, string, string, string, string][] = [
  ["讲堂 · 草人", "讲堂后头立着一个草人。法术还没教，褚先生叫先拿石子练准头。", "往后拉，松手，看它落在哪儿——下一回就照着改。",
    "The Lecture Hall · The straw dummy", "A straw dummy stands at the back of the hall. No spells yet: Master Chu says stones first, for the aim.", "Pull back, let go, and watch where it lands: then mend the next one by it."],
  ["讲堂 · 火弹", "一个站在空地上，一个站在长凳上。", "火是矛：火弹落地就炸，落在脚边也烧得着。",
    "The Lecture Hall · Fireball", "One out in the open, one up on a bench.", "Fire is a spear: the fireball bursts where it lands; at its feet is near enough."],
  ["讲堂 · 冰锥", "长凳上一个，后头三个并排站着。", "冰是针：飞到它们头顶点一下，一根分三根。",
    "The Lecture Hall · Ice spike", "One up on a bench, and three side by side behind it.", "Ice is a needle: tap it over their heads and one spike becomes three."],
  ["讲堂 · 金刃", "木板拼的屏风挡在前头，草人躲在后面。", "金是镰：飞行中点一下，金刃直冲，木板一削就透。",
    "The Lecture Hall · Metal blade", "A screen of planks in front, a dummy behind it.", "Metal is a sickle: tap in flight and the blade shoots straight, through the planks."],
  ["讲堂 · 木藤", "石墩垒在前头，草人躲在后面。", "木是绳：木藤往石头里一钻，石头自己就裂了。",
    "The Lecture Hall · Wood vine", "Stone blocks stacked in front, a dummy behind them.", "Wood is a rope: the vine roots into the stone and the stone splits."],
  ["讲堂 · 土墙", "一个贴着木桩站在后头，直着扔过去全打在桩上。", "土是墙：飞到它头顶点一下，土墙直直落下去。",
    "The Lecture Hall · Earth wall", "One stands tight behind a post: a straight throw only hits the post.", "Earth is a wall: tap it over the dummy and the earth drops straight down."],
  ["讲堂 · 五样", "五个草人，五个躲法。褚先生说：五样，五个脾气。", "篮里五样一样一样来：先看下一样是什么，再挑它对付得了的那一个。",
    "The Lecture Hall · All five", "Five dummies, hidden five ways. Master Chu says: five spells, five tempers.", "The five come one by one: see what is next in the basket, then pick the dummy it can deal with."],
  ["讲堂 · 飞剑", "短剑也带来了，草人躲得更深了。", "飞剑又快又重，点一下直冲；留给最难的那一个。",
    "The Lecture Hall · The flying sword", "The short sword comes along, and the dummies hide deeper.", "The sword is fast and heavy, straight at a tap: keep it for the hardest one."],
];
/** The rungs' words, both languages (levels.ts LEVEL_WORDS takes them with the throws'). */
export const CAOREN_WORDS: Record<number, Record<"zh" | "en", { name: string; description: string; teachingFocus: string }>> = Object.fromEntries(
  NAMES.map(([zn, zd, zt, en, ed, et], i) => [40 + i + 1, { zh: { name: zn, description: zd, teachingFocus: zt }, en: { name: en, description: ed, teachingFocus: et } }])
);
const TOP_NAMES: [string, string, string, string][] = [
  ["讲堂 · 满堂草人", "讲堂后头立满了草人，石墩、屏风、木桩，一样不少。", "The Lecture Hall · A hall full", "The back of the hall full of dummies: stone, screens, posts, all of it."],
  ["讲堂 · 长凳打头", "最前头那个站在长凳上，木桩后头还藏着一个。", "The Lecture Hall · The bench first", "The first stands up on a bench; another hides behind a post."],
  ["讲堂 · 又立起来了", "昨天打倒的，今天又扎起来了，换了地方。", "The Lecture Hall · Up again", "The ones knocked down yesterday are tied up again today, somewhere else."],
];
for (const [i, [zn, zd, en, ed]] of TOP_NAMES.entries()) CAOREN_WORDS[50 + i + 1] = {
  zh: { name: zn, description: zd, teachingFocus: "五样加飞剑：先看哪一个最难，留对得上的那一样给它。" },
  en: { name: en, description: ed, teachingFocus: "Five spells and the sword: find the hardest one first and keep the throw that answers it." },
};
