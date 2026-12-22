// rules/lingtian.mjs — 灵田: his own corner of the 药园, his from the night he tamed the 狰 with a 萝卜 (第四回,
// wm-yaoyuan; Hanli 2026-12-14 「剧情里, 灵田那一段之后, 打开灵田」). Part of the rules engine; rules.mjs is its one door,
// and this module is the only writer of `state.lingtian` (tests/lingtian.test.mjs holds that).
//
// Everything is the world's table (worlds/<id>/lingtian.json): from when (`after`, a scene done — `lingtianOpen`, the
// one place that decides "open"), what he is given (`first`), the patches' layout (`layout`), the 年份 names (`ages`),
// and the knobs of growth, water, bugs, harvest and sale (every number a placeholder until the balance step). What a
// herb is — its 五行, the 层 it may be planted from, its grow time — is items.json's `field` block.
//
// The record, `state.lingtian` (design.md § Player state), written only by a move in the field — and by `zhengTired`,
// when a card fight is lost (the 狰's `tired_until`; that loss writes the starting record beside it):
//   { last_act, patches: [{ herb, age, planted_at, speed, grown, since, wet_at, bug_at, cleared_at }],
//     seeds: { "<id>:<age>": n }, basket: { "<id>:<age>": n }, mastery: { <id>: n }, spring: { fill, at },
//     sown: [<herb id>], zheng: { exp, yaodan, tired_until, energy, energy_at, slept_at, body, mood, mood_at, bond, pet_n, pet_at,
//     skills: { <skill id>: 熟练 points }, carry: [<skill id>] | null, gear?: { <slot>: { id, at } } }, pets: { <beast id>: the same shape }, out, bag_told }
//   (灵宠 P2: the skills are creatures.json's, `train` · `carry`; P3 part 3, design-lingchong § 11: every other beast he tamed is raised at
//   `pets.<id>` — the 狰's record stays at `zheng`, recIn · putRec the one place that knows — `out` the one in the field (absent: the 狰),
//   `bag_told` the 灵兽袋's line said. All absent on a save with only the 狰: it reads, and plays, as before. P3 part 4, design-lingchong § 12:
//   a beast's `gear`, present only while it wears something — a reference to a piece still counted in `state.bag`; wornAll reads it.)
// `sown`: the kinds whose first seed the story has given (lingtian.json `story_seeds`; `withStorySeeds`, the one place) — a stamp, so it is given once.
// `spring` and `zheng` are absent until the first watering banks it (springNow reads the table's `start` till then); an absent `zheng` is a new-hatched one
// (blankZheng).
// An empty patch is { herb: null }. A patch has no 五行 of its own (Hanli 2026-12-21: 「田也不用分五行了, 都随便种吧 … 灵草分5行就可以了」):
// an old save's `soil` is read past and never shown, and so is its `bitten` (a herb 银月 once tasted — she eats none since 2026-12-21).
// `age` indexes `ages` (0 = 当年). Absent means no move yet: every read takes
// the starting record from `first` (fieldOf), so a save from before the field gets it on its first open with no
// migration, and a read never writes. Every move starts from `fieldOf(...)`.
//
// Growth is real time and never ticked: `walk` is the one function that decides it, from what the moves wrote and
// `ctx.now`, on every read. A patch's own record is:
//   speed     what the planting grows at — 1 and the table's `base` share, plus a share for each neighbour whose herb 生
//             it (相生) — fixed when it is planted, so a neighbour harvested later never
//             un-ripens it (the proto fixed it at planting too);
//   grown     the hours of growth banked at `since` (a move that changes the rate — water, clear — banks first, so a
//             move never rewrites growth already earned); after `since` the rate runs on from the record;
//   wet_at    the last watering: a boost for `water.hours` after it;
//   bug_at    when bugs come — rolled by the move that planted or cleared it, seeded by the save and the patch; from
//             then growth is slow (`bugs.slow`) until `clear`. Bugs slow, never stop or kill: nothing ever wilts.
// Ripe herbs wait in the patch as long as he likes.
// A visit (Hanli 2026-12-15): every move — plant, water, clear, harvest — costs 1 体力, paid in `moved`; selling and buying
// land cost none; no timer. Look's `work` is the icon's dot. 熟练 (masteryAfter) keeps a seed one 年份 older at a full bar,
// capped by realm; more patches open by 层 and 灵石 (`expand`); watering draws on the 灵泉 (springNow), which fills from
// 人间功课 done — never a step count.
// The 狰 (build step 4) is his pet on his own ladder: `zhengAt` is the one place that decides its 层 — exp from the herbs it is
// fed and from 修行, held at a limit and never lost: never above his 层 + `cap_over`, and stopped at a realm's ninth 层 until a 妖丹 is fed.
// 灵宠 (design-lingchong § 1–3, task oFVliXHTqI): it has one 灵根 (its creatures.json `root`). It eats any herb, but only its root's
// raise it (Hanli 2026-12-21); its favourite (the 萝卜 that tamed it) is a treat; `MEALS` is the one place that says what a herb gives. It has 精力 (what it can do before it sleeps), 体魄, 心情 and 亲近; the verbs
// `feed` · `pet` · `walk` · `cultivate` · `sleep` move them. Every derived read — asleep or awake, 精力 back after a sleep or a night,
// 心情 drifting back to calm — is `zhengAt`'s, from stored stamps: no timer, no countdown, nothing lost by being away.
// 性格 (design-lingchong § 10, task Udzbn5Lpae): one nature a beast, fixed by its story (creatures.json `lingchong.nature`, one of
// lingtian.json `natures`) — its liked verb gives a little more (TILTS, a lift only), found out over his first sittings (`withZheng`).
// A lost fight it was dealt into tires it a day (`zhengTired`, called where a card fight's loss is settled); it is never hurt, never starves.
// In 斗法 (build step 8) it is always one card of his ten (`zhengDeal`: the stage's own row, its lift, its face's `pet`), unless tired.
// 昨夜灵田 (build step 5): `nightRaw` is the one place that decides what the night away did — what ripened, what bugs came, whether
// 银月 tended the field (water, bugs — she never eats a herb, Hanli 2026-12-21: 「她不要偷吃了」), what the 狰 did — from the record, the clock and the save's seed, on every
// read, writing nothing. The record's `last_act` (written by `moved`, the move's one door) is when he last worked the field. His
// next move settles the night into the field (`settle`: a watered or cleared patch) — Look shows the field settled
// too, so what he sees and what he works on are one. The card is told once a day: `lingtian_told` (the `told` action; cloud.ignore).
// Bugs (`bugs`): a patch with bugs is cleared by one tap, a move like the others (Hanli 2026-12-15: no small game).
// Seeds (build step 9b, task ECevZSWt9D): the starting 萝卜 and the one a harvest gives back are not all — `buy` sells a kind's seeds at 当年 only,
// for 灵石, once his 层 reaches the herb's (`field.ceng`; price `seedPrice`, balance.json master.lingtian.seed), and `hasten` spends a 催生丹
// from the bag to lift one planted herb a 年份 within the realm's cap (`ageCap`). No age is ever sold; no step is bought outright.
// The story's seeds (build step 13a, task VRJZnDONvV): the first seed of a kind comes from where the story first shows it — a scene, a person's gift,
// a beast's first win, a 秘境 重 cleared (`story_seeds.sources`, one row a kind; `fieldOf` lays them in on every read, `moved` stamps them in `sown`).
// Not yet (later steps): 灵泉 levels, the 狰's stage paintings (10b), the 守墙关 unit.
import { dayKey, itemName, lockSay, lockedOf, periodStart, pick } from '../state.mjs';
import { FEEDS } from '../wuxing.js';
import { isOnce } from './chores.mjs';
import { herAway } from './companion.mjs';
import { clone, refuse, spendStamina } from './core.mjs';
import { hash, stream } from './fantong-roll.mjs';
import { levelOf, stonesAt } from './playpay.mjs';
import { STAGE_PINS } from './pin.mjs';

const HOUR = 3_600_000;
const ELEMENT = { 金: 'metal', 木: 'wood', 水: 'water', 火: 'fire', 土: 'earth' }; // the 五行 as wuxing.js spells it
const tableOf = content => content.lingtian ?? null;
const wordsOf = (t, lang) => t.words?.[lang] ?? t.words?.zh ?? {};
const fill = (text, vars) => String(text ?? '').replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
const itemOf = (content, id) => (id ? content.items.items.find(i => i.id === id) ?? null : null);
/* His 层 (1 = 练气一层, 10 = 筑基一层) — what a herb's `field.ceng` is measured against. */
const levelNow = (content, state) => levelOf(content, state.tier, state.step)?.level ?? 0;

/* Open: the scene that gives him the field is done. The one place that decides it — the verb, the record and any
   view ask here. */
export const lingtianOpen = (content, state) => {
  const t = tableOf(content);
  return Boolean(t && t.on !== false && (!t.after || (state.done_scenes ?? []).includes(t.after)));
};

/* A seed's or a harvested herb's key in the record: the kind and its 年份. */
export const seedKey = (id, age = 0) => `${id}:${age}`;
const fromKey = key => {
  const at = key.lastIndexOf(':');
  return { id: key.slice(0, at), age: Number(key.slice(at + 1)) || 0 };
};

/* The starting record (lingtian.json `first`): the patches he is given (how many), empty, and the seeds in hand. */
export function firstField(t) {
  return {
    patches: Array.from({ length: t.first?.patches ?? 0 }, () => ({ herb: null })),
    seeds: Object.fromEntries((t.first?.seeds ?? []).map(s => [seedKey(s.id, s.age ?? 0), s.n ?? 1])),
    basket: {},
    mastery: {},
  };
}

/* ── Seeds from the story: the one place that decides them ── */

/* What the save says of each kind of source (lingtian.json `story_seeds.sources[].kind`). A closed set: a row of a kind not here
   is a lint failure (tests/lingtian-sources.test.mjs), never silently never given. */
const SOURCE_MET = {
  scene: (state, ref) => (state.done_scenes ?? []).includes(ref),
  gift: (state, ref) => (state.done_scenes ?? []).includes(ref), // a person's, told in that scene: `who` names the person (the row's words)
  beast: (state, ref) => (state.beasts?.[ref]?.won ?? 0) > 0,
  mijing: (state, ref) => (state.mijing?.cleared ?? []).includes(ref),
};
export const STORY_SOURCE_KINDS = Object.keys(SOURCE_MET);
export const storySources = content => tableOf(content)?.story_seeds?.sources ?? [];
const sourceMet = (state, row) => Boolean(SOURCE_MET[row.kind]?.(state, row.ref));

/* The record with the seeds the story now owes laid in: one 当年 seed of each kind whose source is met in the save and that the
   record's `sown` does not hold yet, and `sown` stamped with it — given once, whatever becomes of the seed after. Pure: a read lays
   them in, the next move writes them (`moved`), so a save already past a source gets it on its first read with no hook or migration.
   The same record when nothing is owed. */
function withStorySeeds(content, state, field) {
  const given = new Set(field.sown ?? []);
  const owed = storySources(content).filter(row => !given.has(row.herb) && sourceMet(state, row));
  if (!owed.length) return field;
  const seeds = { ...field.seeds };
  for (const row of owed) seeds[seedKey(row.herb, 0)] = held(seeds, seedKey(row.herb, 0)) + 1;
  return { ...field, seeds, sown: [...given, ...owed.map(row => row.herb)] };
}

/* His field as it stands: the save's record (or — until his first move in the field writes one — the starting record) with the
   story's seeds laid in. null before it opens. A read: it never writes the save. */
export const fieldOf = (content, state) => {
  if (!lingtianOpen(content, state)) return null;
  return withStorySeeds(content, state, state.lingtian ?? firstField(tableOf(content)));
};

/* ── Growth: the one place it is decided ── */

/* A planted patch walked to `now` (default: to its end): the hours grown, when it is ripe (a Date, or null while it
   never would be — only when `bugs.slow` is 0), and whether bugs are on it. Pure: the record and the clock, nothing
   stored. Rate = speed × (1 + water.boost while wet) × (bugs.slow once bug_at has come). null for an empty patch. */
function walk(content, patch, now = Infinity) {
  const t = tableOf(content), need = itemOf(content, patch?.herb)?.field?.hours;
  const start = Date.parse(patch?.since ?? patch?.planted_at ?? '');
  if (!patch?.herb || !(need > 0) || !Number.isFinite(start)) return null;
  const speed = patch.speed ?? 1, boost = t.water?.boost ?? 0, slow = t.bugs?.slow ?? 1;
  const bug = Date.parse(patch.bug_at ?? ''), bugAt = Number.isFinite(bug) ? Math.max(bug, start) : Infinity;
  const wetA = Date.parse(patch.wet_at ?? ''), wetB = wetA + (t.water?.hours ?? 0) * HOUR;
  const cuts = [wetA, wetB, bugAt].filter(c => Number.isFinite(c) && c > start);
  const pts = [...new Set([start, ...cuts, Infinity])].sort((a, b) => a - b);
  let g = patch.grown ?? 0, ripe = g >= need ? start : null, atNow = g;
  for (let k = 0; k + 1 < pts.length; k += 1) {
    const a = pts[k], b = pts[k + 1];
    const rate = speed * (a >= wetA && b <= wetB ? 1 + boost : 1) * (a >= bugAt ? slow : 1);
    if (ripe == null && rate > 0) {
      const room = (need - g) / rate * HOUR; // ms of this stretch until it is ripe
      if (b - a >= room) ripe = a + room; else g += rate * (b - a) / HOUR;
    }
    if (now > a) atNow += rate * (Math.min(b, now) - a) / HOUR;
  }
  const done = ripe != null && now >= ripe;
  return { need, ripe: ripe == null ? null : new Date(ripe), grown: done ? need : Math.min(atNow, need),
    bugs: !done && now >= bugAt, wet: !done && now >= wetA && now < wetB,
    bug_at: Number.isFinite(bugAt) ? new Date(bugAt) : null, wet_until: Number.isFinite(wetB) ? new Date(wetB) : null };
}

/* When a planted herb is ripe, or null for an empty patch (or one that never would be). */
export const ripeAt = (content, patch) => walk(content, patch)?.ripe ?? null;

/* The patch with its growth banked to `now`: what a move that changes the rate does first. */
const banked = (content, patch, now) => ({ ...patch, grown: walk(content, patch, now.getTime())?.grown ?? 0, since: now.toISOString() });

/* The patches beside patch `i` on the layout's grid (lingtian.json `layout.cols`). */
function neighboursOf(t, i, count) {
  const cols = t.layout?.cols ?? count, out = [];
  if (i % cols > 0) out.push(i - 1);
  if (i % cols < cols - 1 && i + 1 < count) out.push(i + 1);
  if (i - cols >= 0) out.push(i - cols);
  if (i + cols < count) out.push(i + cols);
  return out;
}

/* How many neighbours of patch `i` hold a herb that 生 herb `id` (相生, wuxing.js FEEDS — the ring is written there once): what
   speeds a planting (speedAt) and where a seed tapped alone goes (sowSpot) — one count for both. */
function feedersAt(content, t, field, i, id) {
  const wx = ELEMENT[itemOf(content, id)?.field?.wx];
  return neighboursOf(t, i, field.patches.length)
    .filter(n => FEEDS[ELEMENT[itemOf(content, field.patches[n].herb)?.field?.wx]] === wx).length;
}

/* How fast a herb planted on patch `i` grows (1 = its grow time): the table's `base` share for every planting, and a share for each
   neighbour whose herb 生 it. A patch has no 五行 (Hanli 2026-12-21); `base` holds the pace the soil share used to give
   (balance.json master.lingtian.speed). */
function speedAt(content, t, field, i, id) {
  return 1 + (t.speed?.base ?? 0) + feedersAt(content, t, field, i, id) * (t.speed?.neighbour ?? 0);
}

/* Where a seed tapped alone is sown (Hanli 2026-12-21: 「可否直接点种子播种」): the empty patch where most neighbours 生 it, the
   first in order on a tie; null when none is empty. */
function sowSpot(content, t, field, id) {
  let best = null;
  field.patches.forEach((p, i) => {
    if (p.herb) return;
    const n = feedersAt(content, t, field, i, id);
    if (!best || n > best.n) best = { i, n };
  });
  return best?.i ?? null;
}

/* When bugs come to a planting or a cleared patch started at `from` (ms): by the clock, rolled here once by the move
   (seeded by the save and the patch, so a re-roll never happens), or null if none come this time. */
function bugAt(content, state, t, i, patch, from) {
  const b = t.bugs, need = itemOf(content, patch.herb)?.field?.hours;
  if (!b || !(b.chance > 0) || !(need > 0)) return null;
  const u = stream(hash(`${state.world}|${state.name ?? ''}|lingtian-bugs|${i}|${patch.herb}|${from}`));
  if (u() >= b.chance) return null;
  return new Date(from + (b.from + u() * (b.to - b.from)) * need * HOUR).toISOString();
}

/* What a harvested herb sells for, each: minutes of income at the herb's own 层 (playpay.mjs stonesAt, the one way 灵石
   are sized), more for an older 年份; never under 1. */
function priceOf(content, state, t, id, age) {
  const f = itemOf(content, id)?.field;
  if (!f) return 0;
  const minutes = f.hours * (t.sell?.minutes_per_hour ?? 0) * (t.sell?.age_mult ?? 1) ** age;
  return Math.max(1, Math.round(stonesAt(content, state, minutes, { level: f.ceng })));
}

/* ── Seeds: the one way a kind comes into the field besides the 萝卜 he starts with ── */

/* A new kind's seed (当年 only — an age is never sold), each: minutes of income at the herb's own 层 that grow with its grow
   time (`seed.minutes_per_hour` × hours), through stonesAt like every price; never under 1. Bought once a patch: a harvest gives one back. */
function seedPrice(content, state, t, id) {
  const f = itemOf(content, id)?.field;
  if (!f) return 0;
  return Math.max(1, Math.round(stonesAt(content, state, f.hours * (t.seed?.minutes_per_hour ?? 0), { level: f.ceng })));
}
/* The seed shelf as Look shows it: every field herb his 层 reaches, lowest 层 first, with its price and how many 当年 seeds he holds. */
function shelfOf(content, state, t, field) {
  const level = levelNow(content, state);
  return content.items.items.filter(i => i.field && i.field.ceng <= level)
    .sort((a, b) => a.field.ceng - b.field.ceng || String(a.id).localeCompare(String(b.id)))
    .map(i => ({ ...herbBrief(content, state, t, i.id, 0), layer: layerName(content, i.field.ceng, state.lang), price: seedPrice(content, state, t, i.id), held: field.seeds[seedKey(i.id, 0)] ?? 0 }));
}

/* ── 催生丹: the use of the pill the 饭桶 gives (fantong.json `field.cuisheng.item`, the one place its id is written) ── */
const pillId = content => content.fantong?.field?.cuisheng?.item ?? null;
/* The pills in the bag, as Look shows them: null when he holds none. */
function pillOf(content, state) {
  const id = pillId(content), n = id ? state.bag?.[id] ?? 0 : 0, item = itemOf(content, id);
  return n > 0 && item ? { id, name: itemName(item, state, state.lang) ?? id, art: item.art ?? null, n } : null;
}

/* A 层 (1 = 练气一层, 10 = 筑基一层) as the ladder names it. */
function layerName(content, level, lang) {
  const tier = content.ladder?.tiers?.[Math.floor((level - 1) / 9)];
  return tier ? `${pick(tier.name, lang)}${tier.steps?.[lang]?.[(level - 1) % 9 + (tier.zero ? 1 : 0)] ?? ''}` : String(level);
}

/* ── 灵泉: the water the field draws on, filled by his real life ── */

/* The spring as it stands: the fill a move last banked (the starting fill before the first watering) plus what 人间功课
   done since then adds, never past the cap. A chore adds `spring` of its kind (gongke.json) or the table's `other`, once:
   only a chore done after the last banking counts (the app's row keeps its latest `done_at`), so a chore never fills it
   twice. Milestones (`once`) are not chores of a day. Never a step count: only that a chore was done reaches the game.
   A read: it banks nothing — watering banks (water). */
function springNow(content, t, field, ctx) {
  const sp = t.spring ?? {}, rec = field.spring, at = ctx.now.getTime();
  const since = rec?.at ? Date.parse(rec.at) : periodStart('day', ctx.now).getTime();
  const gain = (ctx.quests ?? []).reduce((sum, q) => {
    const done = Date.parse(q?.done_at ?? '');
    return isOnce(q) || !(done > since && done <= at) ? sum : sum + (content.gongke?.kinds?.[q.kind]?.spring ?? sp.other ?? 0);
  }, 0);
  return { fill: Math.min(sp.cap ?? 0, (rec?.fill ?? sp.start ?? 0) + gain), cap: sp.cap ?? 0, per_water: sp.per_water ?? 0 };
}

/* ── Land: more patches, opened by his 层 and bought with 灵石 ── */

/* The next patch to open (lingtian.json `land.more`, in order), or null when all are open. */
const nextLand = (t, field) => t.land?.more?.[field.patches.length - (t.first?.patches ?? 0)] ?? null;
/* Its price in 灵石: minutes of income at the 层 it opens at (playpay.mjs stonesAt, the one way 灵石 are sized). */
const landPrice = (content, state, row) => Math.max(1, Math.round(stonesAt(content, state, row.minutes, { level: row.level })));

/* ── 熟练: the seed kept one 年份 up ── */

/* The oldest 年份 his realm lets the field hold (an index into `ages`): lingtian.json `ages.cap_by_realm`, a row a realm
   (练气 → 百年 · 筑基 → 千年; a realm past the list holds the last row — 万年 waits for a later 卷). */
function ageCap(content, state, t) {
  const caps = t.ages?.cap_by_realm ?? [], realm = levelOf(content, state.tier, state.step)?.realm ?? 0;
  return Math.min(caps[Math.min(realm, caps.length - 1)] ?? 0, (t.ages?.zh?.length ?? 1) - 1);
}

/* What harvesting a herb of `age` does to its kind's 熟练 (counted at harvest, per kind): one more; when the bar for this
   年份 (`mastery.need[age]`) is full, the seed given back is one 年份 older and the count starts over — unless his realm
   holds no older one, then the bar stays full and the lift waits for the realm. */
const barOf = (t, age) => (t.mastery?.need ?? [])[Math.min(age, (t.mastery?.need?.length ?? 1) - 1)] ?? 0;
function masteryAfter(content, state, t, field, id, age) {
  const bar = barOf(t, age);
  const have = (field.mastery?.[id] ?? 0) + 1, top = ageCap(content, state, t);
  const full = bar > 0 && have >= bar, lifted = full && age + 1 <= top;
  return { n: lifted ? 0 : full ? bar : have, need: bar, lifted, capped: full && !lifted, seed_age: lifted ? age + 1 : age };
}

/* ── The 狰: his pet, on his own ladder ── */

const LAYERS = 9; // a realm of nine 层, one level a 层 (playpay.mjs levelOf)

/* ── 灵宠 P3 part 3: every beast he tamed is a 灵宠 (design-lingchong § 11, task Udzbn5Lpae) ──
   THE ONE PLACE a beast's table is made, keyed by its id: the field's numbers (lingtian.json `zheng`, derived — one set for every 灵宠, no
   second copy for "other beasts"), and what is the beast's own from its creatures.json row: its 灵根 (`root`, spelled as wuxing.js spells
   it), its treat (`likes`, when that is a field herb — the 狰's 萝卜, the thing that tamed it), its 性格 and skills (`lingchong`, read by
   natureOf / skillList through `beast`). The stages and their cards are the first beast's (`zheng.beast`, the 狰) alone. */
const ROOT_OF = Object.fromEntries(Object.entries(ELEMENT).map(([wx, el]) => [el, wx])); // 'fire' → 火
const creatureOf = (content, id) => (content.creatures?.creatures ?? []).find(c => c.id === id) ?? null;
const firstBeast = t => t.zheng?.beast ?? null;
function tableFor(content, t, id) {
  const z = t.zheng ?? {}, row = creatureOf(content, id), likes = row?.likes && itemOf(content, row.likes)?.field ? row.likes : null;
  return { ...z, beast: id, root: ROOT_OF[row?.root] ?? null, favourite: likes, stages: id === firstBeast(t) ? z.stages ?? [] : [] };
}
/* A beast's table, for the balance tools and the tests (tests/lingtian-bag.test.mjs: every 灵宠's numbers are the 狰's). */
export const petTable = (content, id) => tableFor(content, tableOf(content), id);
/* A beast he can raise: a creatures.json row with a 灵根, not a person. */
const isBeast = (content, id) => { const row = creatureOf(content, id); return Boolean(row?.root && !row.person); };
/* His 灵宠, in order: the 狰 first (the field opens with it), then every beast he tamed (`cast`, the order he tamed them). */
export function petsOf(content, state) {
  const first = firstBeast(tableOf(content));
  return [...(first ? [first] : []), ...(state.cast ?? []).filter((id, i, a) => id !== first && a.indexOf(id) === i && isBeast(content, id))];
}
/* The beasts painted to walk the field (lingtian.json `field_beasts`; art/lingtian/<id>/ holds their frames — tests/lingtian-bag.test.mjs). */
const walksField = (t, id) => (t.field_beasts ?? []).includes(id);
/* The one in the field: the record's `out` while it is still his and has field frames, else the first. */
const outOf = (content, t, state, field) => (field.out && field.out !== firstBeast(t) && walksField(t, field.out) && petsOf(content, state).includes(field.out) ? field.out : firstBeast(t));
/* A beast's record — THE ONE PLACE that knows where it is kept: the first's at `zheng` (where it always was: an old save and an old phone
   read it unchanged), every other's at `pets.<id>`. `putRec` writes it on a field copy. */
const recIn = (t, field, id) => (id === firstBeast(t) ? field.zheng : field.pets?.[id]);
function putRec(t, field, id, rec) {
  if (id === firstBeast(t)) field.zheng = rec;
  else field.pets = { ...field.pets, [id]: rec };
}
/* A beast's name in a line: zh its name; en "the <name>" and, to start a sentence, "The <name>" (the words' `{beast}` · `{Beast}`). */
function namedVars(content, id, lang) {
  const name = creatureOf(content, id)?.name;
  if (lang !== 'en') return { beast: pick(name, 'zh') ?? id, Beast: pick(name, 'zh') ?? id };
  const en = String(name?.en ?? id).toLowerCase(), noun = en.startsWith('the ') ? en : `the ${en}`;
  return { beast: noun, Beast: noun[0].toUpperCase() + noun.slice(1) };
}

/* A beast's record, the one shape (design.md § Player state). `energy` null = full; `mood` null = calm; `slept_at` the last time it lay
   down (asleep for `jingli.sleep_hours` after); `pet_n` strokes in the sitting that began at `pet_at`. `skills` { <skill id>: 熟练 points }
   (训练 writes them; a level is read off `train.need`); `carry` the skills he chose to carry into 斗法 — null until he picks (the first
   learned fill the slots). A P1 save has neither: it reads as no points and no pick, with no migration. `liked_n`: the sittings its
   性格's liked verb was done on, the last at `liked_at` (P3; it finds the nature out — the nature itself is never stored, so an old save
   has its beast's and starts the count at none). */
const blankZheng = () => ({ exp: 0, yaodan: 0, tired_until: null, energy: null, energy_at: null, slept_at: null, body: 0, mood: null, mood_at: null, bond: 0, pet_n: 0, pet_at: null, skills: {}, carry: null, liked_n: 0, liked_at: null });
/* A beast's record as the rules know it (`recIn` finds it): only the shape's keys (a key the rules no longer know — the old 五行 tallies,
   `wx` — is not carried); a beast never raised yet reads blank. */
const petRec = (t, field, id) => {
  const blank = blankZheng(), have = recIn(t, field, id) ?? {};
  // `gear` (§ 12) is carried only while the beast wears something: a record that never wore a piece is written as it always was.
  return { ...Object.fromEntries(Object.keys(blank).map(k => [k, have[k] ?? blank[k]])), ...(have.gear && Object.keys(have.gear).length ? { gear: have.gear } : {}) };
};
/* A record with its `gear` set — the key left out when it wears nothing. */
const withGearRec = (rec, gear) => {
  const { gear: _old, ...rest } = rec;
  return Object.keys(gear).length ? { ...rest, gear } : rest;
};
const topLevel = content => (content.ladder?.tiers?.length ?? 1) * LAYERS;

/* The exp from layer L to L+1, and the whole exp a layer asks (layer 1 asks none). */
const needAt = (z, L) => (z.need?.base ?? 0) + (z.need?.per_layer ?? 0) * (L - 1);
function expFor(z, L) {
  let sum = 0;
  for (let k = 1; k < L; k += 1) sum += needAt(z, k);
  return sum;
}

/* ── 灵根: what a herb is to it ── */

/* What each kind of herb gives it, a herb (Hanli 2026-12-21: 「狰虽然是5属性的, 也可以吃其他属性灵草吧? 故事里就喜欢吃萝卜」, 「火属性, 功法, 技能必须要是火的」):
   `root`, its 灵根's (its creatures.json `root`, as tableFor spells it) — 修为 and 体魄; `treat`, its favourite, whatever its root (its `likes`: the
   萝卜 that tamed the 狰) — most 心情, 亲近, a share of the 修为; `other`, any other root's — a little 心情 and nothing else: never 修为, never a
   skill. THE ONE PLACE that decides it: `share` is the part of the herb's 修为 it takes. */
const MEALS = {
  root: { share: () => 1, gives: z => ({ mood: 0, bond: 0, body: z.body?.feed ?? 0 }), say: 'fed' },
  treat: { share: z => z.treat?.exp_share ?? 1, gives: z => ({ mood: z.treat?.mood ?? 0, bond: z.treat?.bond ?? 0, body: 0 }), say: 'fed_treat' },
  other: { share: () => 0, gives: z => ({ mood: z.other?.mood ?? 0, bond: 0, body: 0 }), say: 'fed_other' },
};
const mealOf = (content, z, id) => (z.favourite && id === z.favourite ? 'treat' : z.root && itemOf(content, id)?.field?.wx === z.root ? 'root' : 'other');

/* The 修为 one herb of a 年份 gives it: its 层 × `per_ceng` × `age_mult` per 年份 step × its meal's `share` — at least 1, or none at all. */
function herbExp(content, z, id, age) {
  const f = itemOf(content, id)?.field, e = z.exp ?? {}, share = MEALS[mealOf(content, z, id)].share(z);
  if (!f || !share) return 0;
  return Math.max(1, Math.round(f.ceng * (e.per_ceng ?? 0) * (e.age_mult ?? 1) ** age * share));
}
/* A basket's herb as its feed list needs it: `own` — of its root, `treat` — its favourite, `exp` — the 修为 it gives (0: none). */
function feedBrief(content, z, h) {
  const meal = mealOf(content, z, h.id);
  return { ...h, ...(meal === 'root' ? { own: true } : {}), ...(meal === 'treat' ? { treat: true } : {}), exp: herbExp(content, z, h.id, h.age) };
}

/* ── The 狰 as a 灵宠: 精力, 心情, 体魄, 亲近 — read from stamps, never ticked ── */

const clampTo = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const hoursSince = (iso, now) => { const at = Date.parse(iso ?? ''); return Number.isFinite(at) ? Math.max(0, (now.getTime() - at) / HOUR) : Infinity; };
/* Asleep: it lay down (`slept_at`) less than `jingli.sleep_hours` ago. */
const asleepAt = (z, rec, now) => hoursSince(rec.slept_at, now) < (z.jingli?.sleep_hours ?? 0);
/* 精力 now: full when never spent; full again once a night's dawn (`night.dawn_hour`) has passed since it last spent some — it slept the
   night; else what the last move left (a sleep writes it full: it wakes refilled). `max`: its full, `fullOf`'s. */
function energyAt(t, max, rec, now) {
  const at = Date.parse(rec.energy_at ?? '');
  if (rec.energy == null || !Number.isFinite(at)) return max;
  return t.night && dawnOf(now, t.night.dawn_hour).getTime() > at ? max : clampTo(rec.energy, 0, max);
}
/* 心情 now: what a move left, drifting back toward calm by `mood.drift` an hour — from above and from below, so being away never sets
   it under calm. */
function moodAt(z, rec, now) {
  const m = z.mood ?? {}, calm = m.calm ?? 0;
  if (rec.mood == null) return calm;
  const step = (m.drift ?? 0) * hoursSince(rec.mood_at, now);
  return rec.mood > calm ? Math.max(calm, rec.mood - step) : Math.min(calm, rec.mood + step);
}
/* What 心情 does to 修行: × 1 at calm, × (1 + `mood.bonus`) at its top, less below calm (training, later) — a happy beast learns faster. */
const moodMult = (z, mood) => { const m = z.mood ?? {}; return 1 + (m.bonus ?? 0) * (mood - (m.calm ?? 0)) / Math.max(1, (m.max ?? 1) - (m.calm ?? 0)); };
/* Strokes left in this sitting: a sitting is `pet.sitting_hours` from its first stroke; `pet.per_sitting` a sitting. */
const petLeft = (z, rec, now) => Math.max(0, (z.pet?.per_sitting ?? 0) - (hoursSince(rec.pet_at, now) < (z.pet?.sitting_hours ?? 0) ? rec.pet_n : 0));

/* ── 灵宠 P3: its 性格 (design-lingchong § 10, task Udzbn5Lpae) ──
   One nature a beast, fixed by its story: its creatures.json row's `lingchong.nature`, one of lingtian.json `natures` — read here, never
   stored in the save (an old save has its beast's). It likes one verb (`verb`), and that verb gives a little more (TILTS). He finds it
   out: nothing is said until the liked verb has been done on `nature.found` sittings (`liked_n`, counted in `withZheng`); then the beast's
   own `found` line, once, and from then on its name on its sheet (zhengAt `nature`) and its `liked` line after the verb. */
const beastOf = (content, z) => creatureOf(content, z.beast)?.lingchong ?? null;
function natureOf(content, t, z) {
  const beast = beastOf(content, z), row = beast?.nature ? t.natures?.[beast.nature] : null;
  return row && TILTS[row.verb] ? { id: beast.nature, verb: row.verb, name: row.name, about: row.about, liked: row.liked, line: beast.found ?? null } : null;
}
/* What its liked verb gains over the plain verb — THE one place a nature tilts a verb: each verb hands its plain gains through `tilt`.
   A lift only, never a minus (tests/lingtian-nature.test.mjs runs every row); the numbers are lingtian.json `zheng.nature` (derived). */
const TILTS = {
  feed: (n, g) => ({ ...g, mood: Math.round(g.mood * (n.lift ?? 1)) }), //     贪吃: a meal's 心情 (MEALS — a root herb gives none)
  walk: (n, g) => ({ ...g, mood: Math.round(g.mood * (n.lift ?? 1)) }), //     好动: a walk's 心情
  train: (n, g) => ({ ...g, mood: Math.max(0, g.mood) }), //                   好斗: the drill's 心情 cost waived
  pet: (n, g) => ({ ...g, bond: g.bond > 0 ? g.bond + (n.bond ?? 0) : 0 }), // 黏人: a sitting's first stroke, more 亲近
  sleep: (n, g) => ({ ...g, energy: Math.round(g.energy * (n.lift ?? 1)) }), // 懒: it wakes with more 精力
};
const tilt = (z, nat, verb, plain) => (nat?.verb === verb ? TILTS[verb](z.nature ?? {}, plain) : plain);
/* Its full 精力 — what a sleep or a dawn gives back: the table's, or more for a beast that likes its sleep (懒). The one definition:
   zhengAt's `energy.max`, which every verb reads as `before.energy.max`. `lift`: what it wears (liftOf) — the 铜铃's 精力. */
const fullOf = (z, nat, lift) => tilt(z, nat, 'sleep', { energy: z.jingli?.max ?? 0 }).energy + (lift?.jingli ?? 0); // the bell's after 懒's (§ 12)
/* He knows its nature: the liked verb done on `nature.found` sittings. */
const natureKnown = (z, nat, rec) => Boolean(nat) && (rec.liked_n ?? 0) >= (z.nature?.found ?? 1);
/* Its nature as Look gives it, once known (null before — nothing names it until he finds it out): words in his language, never a number. */
const natureSaid = (z, nat, rec, lang) => (natureKnown(z, nat, rec) ? { id: nat.id, name: pick(nat.name, lang), about: pick(nat.about, lang), verb: nat.verb } : null);

/* ── 灵宠 P3 part 4: what it wears (design-lingchong § 12, task Udzbn5Lpae) ──
   lingtian.json `gear` is the one table: `slots` (饰 · 法宝, each open from a realm of the beast's own) and `pieces` keyed by item id (its slot
   and the one number it lifts). A worn piece stays counted in the bag (`state.bag`, as his own gear does); the beast's record holds only a
   reference, `gear: { <slot>: { id, at } }`, present while it wears something — so a rules build that drops the key loses no piece. */
const gearSlots = t => t.gear?.slots ?? [];
const pieceOf = (t, id) => (id ? t.gear?.pieces?.[id] ?? null : null);
/* What a worn piece lifts, by the number its row names — a closed set (tests/lingtian-gear.test.mjs fails a row naming another): `bond` the
   first stroke of a sitting's 亲近 (stroke reads `before.gear.lift`), `jingli` its 精力 max (fullOf). How much is every 灵宠's table, `zheng.gear`. */
export const GEAR_LIFTS = ['bond', 'jingli'];
/* THE ONE PLACE what every 灵宠 wears is decided: each beast's references (recIn), in petsOf order, kept while the piece is a row of the table,
   goes in that slot, and the bag still holds a copy for it — a piece sold elsewhere simply comes off (the first beasts keep theirs). A read:
   Map beast id → { <slot>: { id, at } }. */
function wornAll(content, t, state, field) {
  const left = {}, out = new Map();
  for (const id of petsOf(content, state)) {
    const kept = {};
    for (const [slot, ref] of Object.entries(recIn(t, field, id)?.gear ?? {})) {
      if (pieceOf(t, ref?.id)?.slot !== slot) continue;
      left[ref.id] ??= state.bag?.[ref.id] ?? 0;
      if (left[ref.id] < 1) continue;
      left[ref.id] -= 1;
      kept[slot] = { id: ref.id, at: ref.at ?? null };
    }
    out.set(id, kept);
  }
  return out;
}
/* A copy has left the bag (sold — rules/travel.mjs trade, beside fitWear, his own gear's same rule): every reference wornAll no longer keeps
   is dropped from its record, so a copy bought later is a free one, never worn again unasked. Writes wornAll's verdict, decides nothing of its
   own. Mutates `s` (a clone); a record whose references all hold is not touched. */
export function fitPetGear(content, s) {
  const t = tableOf(content), field = t ? fieldOf(content, s) : null;
  if (!field || !s.lingtian) return s;
  const kept = wornAll(content, t, s, field), out = { ...s.lingtian };
  for (const [id, worn] of kept) {
    const rec = recIn(t, out, id), fit = rec ? withGearRec(rec, worn) : null;
    if (fit && JSON.stringify(fit) !== JSON.stringify(rec)) putRec(t, out, id, fit);
  }
  s.lingtian = out;
  return s;
}
/* How many copies of a piece his beasts wear now (wornAll) — rules/pouch.mjs takes them off its stack's count, so a worn piece takes no slot of
   the 储物袋, as his own gear does (Hanli 2026-11-03 「已经佩戴或装备到身上的物品, 应该不占储物袋空间了」). 0 for any other thing, or before the
   field opens. */
export function petsWear(content, state, id) {
  const t = tableOf(content), field = t && pieceOf(t, id) ? fieldOf(content, state) : null;
  return field ? [...wornAll(content, t, state, field).values()].filter(worn => Object.values(worn).some(r => r.id === id)).length : 0;
}
/* The lift of what one beast wears (`worn`, wornAll's for it): each piece's number by the table's amounts. Called by petAt ALONE — the one
   place a beast's numbers are read (tests/lingtian-gear.test.mjs counts the callers). */
function liftOf(z, t, worn) {
  const lift = Object.fromEntries(GEAR_LIFTS.map(k => [k, 0]));
  for (const ref of Object.values(worn)) {
    const k = pieceOf(t, ref.id)?.lift;
    if (GEAR_LIFTS.includes(k)) lift[k] += z.gear?.[k] ?? 0;
  }
  return lift;
}
/* A piece as Look gives it: its name, picture, slot and what it lifts ({ <number>: n } — facts; the page words them). */
function pieceBrief(content, state, t, z, id) {
  const item = itemOf(content, id), row = pieceOf(t, id);
  return { id, name: itemName(item, state, state.lang) ?? id, art: item?.art ?? null, slot: row?.slot ?? null, lift: row ? { [row.lift]: z.gear?.[row.lift] ?? 0 } : {} };
}
/* A beast's `gear` as Look gives it: each slot in the table's order — its name, open at the beast's realm or not (`shut`, its line, before),
   the piece it wears — and the lift. */
const gearRead = (content, state, t, z, worn, realm, lift) => ({
  slots: gearSlots(t).map(s => {
    const open = realm >= (s.realm ?? 0);
    return { id: s.id, name: pick(s.name, state.lang), open, shut: open ? null : pick(s.shut, state.lang) ?? null, piece: worn[s.id] ? pieceBrief(content, state, t, z, worn[s.id].id) : null };
  }),
  lift,
});
/* The pieces he holds, for a sheet's 「戴上」: each with how many the bag holds, how many are free, and who wears the rest (beast id and name).
   Absent from Look while he holds none (a save with no piece reads as before). */
function piecesHeld(content, state, t, field) {
  const all = wornAll(content, t, state, field), z = tableFor(content, t, firstBeast(t));
  return Object.keys(t.gear?.pieces ?? {}).filter(id => (state.bag?.[id] ?? 0) > 0).map(id => {
    const on = [...all].filter(([, worn]) => Object.values(worn).some(r => r.id === id)).map(([b]) => ({ id: b, name: pick(creatureOf(content, b)?.name, state.lang) ?? b }));
    return { ...pieceBrief(content, state, t, z, id), held: state.bag[id], free: state.bag[id] - on.length, on };
  });
}

/* ── 灵宠 P2: its skills (design-lingchong § 4, task HuBidtw2pe) ──
   The list is the beast's (creatures.json `<beast>.lingchong.skills`, lingtian.json `zheng.beast`): each learned at its 层 (`at`), its
   number rising by 熟练 and by the realm of its 层 (`skillEffect`). He carries a chosen set into 斗法 — `slots` by its realm; until he
   picks, the first learned. `zhengAt` reads all of it (`skills`, `slots`, `carry`, and the carried set as the card's `lift.skills`);
   battle.js reads that lift in place of the card's printed row (ownEffect) — the ONE reader in the fight. */
const skillList = (content, z) => beastOf(content, z)?.skills ?? [];
const levelsOf = z => z.skill?.levels ?? 1;
/* A skill's 熟练 (1 – levels) from its points: the last step of `train.need` (cumulative, [0, …]) the points reach. */
function skillLevel(z, pts) {
  const need = z.train?.need ?? [0];
  let lv = 1;
  while (lv < Math.min(levelsOf(z), need.length) && pts >= need[lv]) lv += 1;
  return lv;
}
/* What a skill does at a 熟练 and a realm: its `effect`, the `grow` number lifted `per_level` a step above 1 and `per_realm` a realm
   (rounded down: a full 熟练 is one more) — by 熟练 alone for a skill marked `by_realm: false` (击石之音: its blow is its training's, the
   balance gate's call). A grown number of 0 is left out (击石之音's blow, before it is trained). */
function skillEffect(z, s, lv, realm) {
  const e = { ...s.effect }, k = s.grow;
  if (!k) return e;
  const byRealm = s.by_realm === false ? 0 : (z.skill?.per_realm ?? 0) * realm;
  const n = (e[k] ?? 0) + Math.floor((z.skill?.per_level ?? 0) * (lv - 1) + byRealm + 1e-9);
  if (n > 0) e[k] = n; else delete e[k];
  return e;
}
/* How many it carries at a realm (lingtian.json `zheng.slots`, a row a realm; past the list, the last). */
const slotsAt = (z, realm) => { const s = z.slots ?? [1]; return s[Math.min(realm, s.length - 1)] ?? 1; };
/* The carried set: his pick, kept to what it has learned and to the slots — or, with no pick, the first learned. */
function carriedOf(rec, learned, slots) {
  const known = new Set(learned.map(s => s.id));
  const pick = (rec.carry ?? []).filter((id, i, a) => known.has(id) && a.indexOf(id) === i).slice(0, slots);
  return pick.length ? pick : learned.slice(0, slots).map(s => s.id);
}
/* The carried set as the fight takes it (battle.js § Setup `skills`): the verbs added together (火息's blow and 击石之音's on one aim), the
   keywords in one list. null when it carries none. */
function carriedLift(list) {
  if (!list.length) return null;
  const effect = {}, keywords = [];
  for (const s of list) {
    for (const [k, v] of Object.entries(s.effect)) effect[k] = typeof v === 'number' ? (effect[k] ?? 0) + v : v;
    for (const k of s.keywords ?? []) if (!keywords.includes(k)) keywords.push(k);
  }
  // `names` (both languages): what the card's face says (battle-card.js faceWords) — a set's words would not fit a body's face.
  return { effect, keywords, names: list.map(s => ({ zh: s.names.zh, en: s.names.en ?? s.names.zh })) };
}
/* Its skills as Look shows them, at its 层 L: each with the 层 it is learned at, whether learned, its 熟练 and the points to the next, whether
   carried, and what it does now (or, not learned yet, what it will do when learned). Facts; the page words the effect (battle-card.js sayEffect). */
function skillsAt(content, z, rec, L, lang) {
  const realm = Math.floor((L - 1) / LAYERS), all = skillList(content, z), learned = all.filter(s => s.at <= L);
  const slots = slotsAt(z, realm), carry = carriedOf(rec, learned, slots), need = z.train?.need ?? [0];
  const list = all.map(s => {
    const pts = rec.skills?.[s.id] ?? 0, lv = skillLevel(z, pts), ok = s.at <= L, top = lv >= levelsOf(z);
    return {
      id: s.id, name: pick(s.name, lang), at: s.at, layer: layerName(content, s.at, lang), learned: ok, lv, max: levelsOf(z), pts,
      next: ok && !top ? Math.max(0, need[lv] - pts) : null, carried: carry.includes(s.id),
      effect: skillEffect(z, s, lv, ok ? realm : Math.floor((s.at - 1) / LAYERS)), keywords: s.keywords ?? [],
    };
  });
  const carried = all.flatMap((s, i) => (list[i].carried ? [{ ...list[i], names: s.name }] : []));
  return { list, slots, carry, lift: carriedLift(carried) };
}

/* The 狰's card at a stage (build step 8): which row of cards.json it is (`card`, the stage's), its frame (rules/pin.mjs STAGE_PINS),
   the 攻/血 it stands at (the row's own plus the lift), and the lift itself — what `fightSetup` hands the fight as `you.lifts`
   (battle.js bodyOf / effectOf read it): each 层 past the stage's first adds `card.per_ceng` (rounded). 体魄 → 血 comes later
   (design-lingchong § 8; P2 built the skills and left it). Nothing here is a number of its own: the table and the card row decide. */
function cardAt(content, z, stage, L) {
  const row = stage ? (content.cards?.cards ?? []).find(c => c.id === stage.card) : null;
  if (!row) return {};
  const per = z.card?.per_ceng ?? {}, steps = L - stage.from, lift = {};
  const add = (key, n) => { if (n) lift[key] = (lift[key] ?? 0) + n; };
  for (const key of ['atk', 'hp']) add(key, Math.round(steps * (per[key] ?? 0)));
  return { card: row.id, frame: STAGE_PINS[row.id] ?? null, atk: row.atk + (lift.atk ?? 0), hp: row.hp + (lift.hp ?? 0), lift };
}

/* Which field-frame set a stage shows (art/lingtian/zheng/<id>/, scripts/lingtian.js ZHENG_FRAMES): the stage's own when lingtian.json marks it
   `frames`, else the nearest earlier stage's that has them; null is the cub's set, the folder's root. THE one place that decides it — Look
   carries it as `zheng.stage.frames` and both pages (scripts/lingtian.js zhengArt, the phone's lingjing_lingtian_zheng.dart) read that. */
function framesAt(z, stage) {
  const stages = z.stages ?? [], at = stage ? stages.findIndex(s => s.id === stage.id) : -1;
  return stages.slice(0, at + 1).reverse().find(s => s.frames)?.id ?? null;
}

/* At 层 L with this record: its stage, its card (the row, its frame, 攻/血 and the lift) and its skills — the carried set riding on the
   card's lift (what `fightSetup` hands the fight; battle.js takes it in place of the printed row). zhengAt's, and the balance gate's. */
function standingAt(content, z, rec, L, lang) {
  const stage = [...(z.stages ?? [])].reverse().find(s => L >= s.from) ?? null;
  const card = cardAt(content, z, stage, L), sk = skillsAt(content, z, rec, L, lang);
  if (card.lift && sk.lift) card.lift.skills = sk.lift;
  return { stage, card, sk };
}
/* The 狰 at 层 L with a record of skills ({ skills: {id: points}, carry }) — for tools/battle-sim.mjs --pet, which weighs a full set at
   each stage: the card id and the lift the fight would be handed, the skills and slots. Pure; the same `standingAt` zhengAt reads. */
export function zhengAtLayer(content, L, rec = {}) {
  const t = tableOf(content), z = tableFor(content, t, firstBeast(t)), { card, sk } = standingAt(content, z, { ...blankZheng(), ...rec }, L, 'zh');
  return { card: card.card ?? null, lift: card.lift ?? null, skills: sk.list, slots: sk.slots, carry: sk.carry };
}

/* A 灵宠 as it stands (`id`, its table tableFor's, its record petRec's) — THE ONE PLACE its 层 is decided (every view, the card and the
   fight read it; nothing else sets one). The same read for the 狰 and every beast of the 灵兽袋; only the 狰 has stages, so only it a card.
   Its exp (held, never lost) gives a 层; that 层 is held down by two limits: never above his own 层 + `cap_over` (Hanli
   2026-12-14), and never past the realm line it has not been given a 妖丹 for (`yaodan` of them spent: the line out of realm
   r waits at 层 9(r+1)). `ready`: its exp would take it a 层 up; `blocked` says which limit stops it (`cap` or `gate`).
   `gate` is set only while it stands at a closed realm line — the 妖丹 it asks for. `tired`: until `tired_until` (a lost fight: it sits
   out fights). `realm`: its realm's index. The 灵宠's reads: `root`, `asleep`, `energy`, `mood`, `body`, `bond`, `pet_left` — facts, never a time to wait;
   `gear` what it wears (wornAll) and its lift, read here and nowhere else. A read:
   `field` is what fieldOf gave. */
function petAt(content, state, field, now, id) {
  const t = tableOf(content), z = tableFor(content, t, id), rec = petRec(t, field, id), lang = state.lang, nat = natureOf(content, t, z);
  const worn = wornAll(content, t, state, field).get(id) ?? {}, lift = liftOf(z, t, worn), full = fullOf(z, nat, lift);
  const top = topLevel(content), cap = Math.min(top, Math.max(1, levelNow(content, state) + (z.cap_over ?? 0)));
  const line = Math.min(top, (rec.yaodan + 1) * LAYERS);
  let byExp = 1;
  while (byExp < top && rec.exp >= expFor(z, byExp + 1)) byExp += 1;
  const L = Math.max(1, Math.min(byExp, cap, line));
  const ready = L < top && rec.exp >= expFor(z, L + 1);
  const blocked = ready ? (L >= cap ? 'cap' : 'gate') : null;
  const { stage, card, sk } = standingAt(content, z, rec, L, lang);
  const item = line < top && L === line ? (z.gate?.items ?? [])[Math.min(Math.floor(L / LAYERS) - 1, (z.gate?.items?.length ?? 1) - 1)] ?? null : null;
  const until = Date.parse(rec.tired_until ?? ''), mood = moodAt(z, rec, now);
  return {
    L, layer: layerName(content, L, lang), exp: rec.exp,
    realm: Math.floor((L - 1) / LAYERS), // which realm its 层 stands in (0 练气, 1 筑基 …): the page's breakthrough seal compares it
    stage: stage ? { id: stage.id, name: pick(stage.name, lang), frames: framesAt(z, stage) } : null,
    ...card,
    cap: { L: cap, layer: layerName(content, cap, lang) },
    // `exp` what is still wanted for the next 层; `into` / `size` its 修为 inside this 层 and what this 层 asks — the bar (into/size),
    // never `exp` (all it ever ate) over `next.exp` (Hanli 2026-12-21: 「经验19/7 … 是错的数字吧」).
    next: L < top ? { exp: Math.max(0, expFor(z, L + 1) - rec.exp), into: Math.min(needAt(z, L), Math.max(0, rec.exp - expFor(z, L))), size: needAt(z, L), ready, blocked } : null,
    gate: item ? { item, name: itemName(itemOf(content, item), state, lang) ?? item } : null,
    tired: now.getTime() < until, tired_until: Number.isFinite(until) ? rec.tired_until : null,
    root: z.root ? { wx: z.root, el: ELEMENT[z.root] ?? null } : null,
    asleep: asleepAt(z, rec, now),
    energy: { n: energyAt(t, full, rec, now), max: full },
    mood: { n: Math.round(mood), calm: z.mood?.calm ?? 0, max: z.mood?.max ?? 0 },
    body: { n: rec.body, max: z.body?.max ?? 0 },
    bond: rec.bond, pet_left: petLeft(z, rec, now),
    // 灵宠 P2: every skill of its list (learned or not), how many it carries at its realm, and which (ids, in his order).
    skills: sk.list, slots: sk.slots, carry: sk.carry,
    // 灵宠 P3: its 性格 once he has found it out (null before), in words.
    nature: natureSaid(z, nat, rec, lang),
    // 灵宠 P3 part 4 (§ 12): its slots and what it wears; `lift` what that gives (the 精力 above is already lifted).
    gear: gearRead(content, state, t, z, worn, Math.floor((L - 1) / LAYERS), lift),
  };
}

/* The 狰 (the first 灵宠, `zheng.beast`) as it stands: petAt's read of it. Look's `zheng`, the card and the fight read it here. */
export const zhengAt = (content, state, field, now) => petAt(content, state, field, now, firstBeast(tableOf(content)));

/* His 狰 on this save, now; null before the field opens. The card, the fight and the page read it here. */
export const zhengNow = (content, state, now) => {
  const field = fieldOf(content, state);
  return field ? zhengAt(content, state, field, now) : null;
};

/* ── The 狰 in 斗法 (build step 8) ── */

/* The rows of cards.json that are the 狰 at some stage (lingtian.json `zheng.stages[].card`). */
export const zhengCards = content => (tableOf(content)?.zheng?.stages ?? []).map(s => s.card);

/* What a fight deals of the 狰: its stage's card, the `pet` the card's face draws (its 层 — battle-card.js ctx.pet), and its
   lift (zhengAt) — or null: the field is not open, or it is tired and sits this one out (feeding still works; asleep is not tired —
   a sleeping 狰 still fights). `now` is the
   fight's door; without one nothing is tired (a view of the ten that has no clock). The ONE place the deal reads the 狰;
   rules/cards.mjs fightDeck and fightSetup call it. */
export function zhengDeal(content, state, now) {
  const field = fieldOf(content, state);
  if (!field) return null;
  const z = zhengAt(content, state, field, now ?? new Date(0));
  if (!z.card || (now && z.tired)) return null;
  const pet = { id: z.card, L: z.L, ceng: ((z.L - 1) % LAYERS) + 1, layer: z.layer, stage: z.stage && { id: z.stage.id, name: z.stage.name } }; // the fight has no use for the field frames (`stage.frames`)
  return { id: z.card, pet, lift: Object.keys(z.lift).length ? z.lift : null };
}

/* Why the 狰's card is not in today's ten, in one line — null when it is dealt (or the field is not open). The 装备 page's card list says it. */
export function zhengRestSay(content, state, now) {
  const z = zhengNow(content, state, now);
  return z?.tired ? wordsOf(tableOf(content), state.lang).zheng_tired ?? null : null;
}

/* A card fight of his was lost (called where the loss is settled — rules/tasks.mjs, rules/mijing.mjs, with the fight's frozen
   `setup`): the 狰 is tired for `tired_hours` — it sits out fights; feeding still works, it is never hurt. Only a fight it was
   dealt into tires it (`setup.you.pet`, set by fightSetup): a fight it sat out cannot. Writes the save given (as recordDuelOutcome
   does) — this module stays the only writer of the field. Nothing before the field opens. */
export function zhengTired(content, state, now, setup) {
  if (!lingtianOpen(content, state) || !setup?.you?.pet) return;
  const t = tableOf(content), first = firstBeast(t), field = clone(fieldOf(content, state)), rec = petRec(t, field, first);
  const until = new Date(now.getTime() + (t.zheng?.tired_hours ?? 0) * HOUR);
  putRec(t, field, first, { ...rec, tired_until: Date.parse(rec.tired_until ?? '') > until.getTime() ? rec.tired_until : until.toISOString() });
  state.lingtian = field;
}


/* A seed a story gives into the field (a quest grant's `seed` {herb, age?, n?} — rules/core.mjs pay; D-1, 九节's 拿萝卜换: a 十年
   黄精 crown, the one way a seed with a 年份 is GIVEN rather than kept by 熟练). Writes the save given, as zhengTired does — this
   module stays the only writer of the field. Returns what went in, or null before the field opens (nothing given). */
export function giveSeed(content, state, seed) {
  if (!seed?.herb || !lingtianOpen(content, state)) return null;
  const field = clone(fieldOf(content, state)), age = seed.age ?? 0, n = seed.n ?? 1;
  give(field.seeds, seedKey(seed.herb, age), n);
  state.lingtian = field;
  return { herb: seed.herb, age, n };
}

/* A given seed's name, as the hand-in says it: the grant's own (`name`), else the 年份 and the herb (「十年黄精」). */
export function seedName(content, seed, lang) {
  if (seed?.name) return pick(seed.name, lang);
  const t = tableOf(content), age = (t?.ages?.[lang] ?? t?.ages?.zh ?? [])[seed?.age ?? 0] ?? '';
  const name = pick(itemOf(content, seed?.herb)?.name, lang) ?? seed?.herb;
  return lang === 'en' ? `${age} ${name} seed`.trim() : `${age}${name}`;
}

/* ── 昨夜灵田: what the night away did ── */

/* The latest dawn (lingtian.json `night.dawn_hour`, local) at or before `now`. */
function dawnOf(now, hour) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour);
  if (d > now) d.setDate(d.getDate() - 1);
  return d;
}
/* How many dawns fell after `last` and up to `dawn` — the nights he has been away (counted to 99). */
function nightsBetween(last, dawn) {
  const d = new Date(dawn);
  let n = 0;
  while (d.getTime() > last && n < 99) { n += 1; d.setDate(d.getDate() - 1); }
  return n;
}
/* Who is in the 药园 at night: 银月 in the 木牌 (`asleep`), awake, or nobody (not met, or on a line she does not live on). */
const herAt = (content, state) => (!state.companion?.joined || herAway(content, state) ? null : state.companion.asleep ? 'asleep' : 'awake');

/* THE ONE PLACE the night is decided. Pure: the record (`last_act` — written only by moves), `now`, the save's seed; a read
   writes nothing, and two reads of one save and day agree. Null while he has not worked the field or no dawn has passed since.
   The state of the field is read AT the dawn, so the card is "last night" however late he opens it.
     grew     patches ripe at dawn that were not when he left;   bugs  patches whose bugs came while he was away;
     tended   awake and he has been gone `tend_after` nights or more: she watered what is growing dry and chased the bugs off;
     zheng    what it did: bristles when she came, else a seeded pick of `zheng_acts`. */
function nightRaw(content, state, t, field, now) {
  const n = t.night, last = Date.parse(field?.last_act ?? '');
  if (!n || !Number.isFinite(last)) return null;
  const dawn = dawnOf(now, n.dawn_hour), nights = nightsBetween(last, dawn);
  if (!nights) return null;
  const at = dawn.getTime(), who = herAt(content, state);
  const walked = field.patches.map(p => (p.herb ? walk(content, p, at) : null));
  const ripe = walked.map((w, i) => (w?.ripe && w.ripe.getTime() <= at ? i : -1)).filter(i => i >= 0);
  const grew = ripe.filter(i => walked[i].ripe.getTime() > last);
  const bugged = walked.map((w, i) => (w?.bugs ? i : -1)).filter(i => i >= 0);
  const seed = `${state.world}|${state.name ?? ''}|lingtian-night|${dayKey(dawn)}`;
  const tends = who === 'awake' && nights >= n.tend_after;
  const growing = walked.map((w, i) => (w && !w.bugs && !w.wet && !(w.ripe && w.ripe.getTime() <= at) ? i : -1)).filter(i => i >= 0);
  const tended = tends && (bugged.length || growing.length) ? { cleared: bugged, watered: growing } : null;
  const acts = n.zheng_acts ?? [];
  const act = tended ? 'bristle' : acts[Math.floor(stream(hash(`${seed}|zheng`))() * acts.length)] ?? null;
  const bugs = bugged.filter(i => !tended && Date.parse(field.patches[i].bug_at ?? '') > last);
  return { dawn, nights, who, grew, bugs, tended, act, any: Boolean(grew.length || bugs.length || tended) };
}

/* The night written into the field (what his next move does first, and what Look shows him as the field): the patches
   she cleared and watered, each as a move at the dawn would have left it. */
function settle(content, state, t, field, raw) {
  if (!raw) return field;
  const f = clone(field), at = raw.dawn, iso = at.toISOString();
  for (const i of raw.tended?.cleared ?? []) {
    f.patches[i] = { ...banked(content, f.patches[i], at), cleared_at: iso, bug_at: bugAt(content, state, t, i, f.patches[i], at.getTime()) };
  }
  for (const i of raw.tended?.watered ?? []) f.patches[i] = { ...banked(content, f.patches[i], at), wet_at: iso };
  return f;
}

/* His field as he works it now: the record with the night settled into it, and the night itself. */
function fieldAt(content, state, t, now) {
  const rec = fieldOf(content, state);
  const raw = rec ? nightRaw(content, state, t, rec, now) : null;
  return { rec, raw, field: rec ? settle(content, state, t, rec, raw) : null };
}

/* The night as Look gives it, for the card and for 银月's moment (hersay.js lingtianNightWhat): facts and the card's short
   says (lingtian.json words) — her own line is hers. `told`: the card was shown today (`lingtian_told`). `facts`: what she is handed —
   the says, then the 性格 of the one in the field once he has found it out (so she may tease it; the card does not print it), last the
   灵兽袋's beasts by name (design-lingchong § 11: briefly — she words them; cut first under her cap). The beast's lines name the one in the
   field (`{beast}` · `{Beast}`, namedVars: the 狰's read as they always did). */
function nightBrief(content, state, t, rec, raw, w, now, quests) {
  const out = outOf(content, t, state, rec), named = namedVars(content, out, state.lang);
  const herb = i => herbBrief(content, state, t, rec.patches[i].herb, rec.patches[i].age ?? 0);
  const sp = springNow(content, t, rec, { now, quests }), gain = Math.max(0, sp.fill - (rec.spring?.fill ?? t.spring?.start ?? 0));
  // In the order she is given them (hersay.js lingtianNightWhat is cut from the end under the engine's cap): what she did,
  // what grew, the bugs, the spring, last the 狰.
  const says = [
    raw.tended ? w.night_tended : null,
    raw.grew.length ? fill(w.night_grew, { n: raw.grew.length }) : null,
    raw.bugs.length ? fill(w.night_bugs, { n: raw.bugs.length }) : null,
    gain > 0 ? fill(w.night_spring, { n: gain }) : null,
    raw.act ? fill(w[`night_zheng_${raw.act}`], named) : null,
  ].filter(Boolean);
  const z = tableFor(content, t, out), nature = natureSaid(z, natureOf(content, t, z), petRec(t, rec, out), state.lang);
  const inBag = petsOf(content, state).filter(id => id !== out), names = inBag.map(id => pick(creatureOf(content, id)?.name, state.lang) ?? id);
  const bag = names.length ? fill(w.night_bag, { names: names.join(state.lang === 'en' ? ', ' : '、') }) : null;
  return {
    facts: [...says, ...(nature ? [fill(w.night_zheng_nature, { ...named, name: nature.name, about: nature.about })] : []), ...gearNews(content, state, t, rec, w, raw.dawn), ...(bag ? [bag] : [])],
    any: raw.any, nights: raw.nights, at: raw.dawn.toISOString(), who: raw.who, told: state.lingtian_told === dayKey(now),
    grew: raw.grew.map(i => ({ patch: i, herb: herb(i) })), bugs: raw.bugs,
    tended: raw.tended ? { cleared: raw.tended.cleared, watered: raw.tended.watered } : null,
    zheng: raw.act ? { act: raw.act } : null, spring: { gain }, says,
  };
}

/* A piece put on is said once (§ 12): only on the card of the first dawn after it went on (`dawn`, the night's) — a later night's card, read
   with no move between, says nothing of it; a night he skipped, it is not said at all (it can only say too little, never twice). Facts for
   her; never a night of its own (`any` is nightRaw's). */
function gearNews(content, state, t, rec, w, dawn) {
  const to = dawn.getTime(), since = dawnOf(new Date(to - 1), t.night?.dawn_hour ?? 0).getTime(), new_ = r => { const at = Date.parse(r.at ?? ''); return at >= since && at < to; };
  return [...wornAll(content, t, state, rec)].flatMap(([id, worn]) => Object.values(worn).filter(new_)
    .map(r => fill(w.night_gear, { ...namedVars(content, id, state.lang), name: itemName(itemOf(content, r.id), state, state.lang) ?? r.id })));
}

/* ── What Look shows ── */

function herbBrief(content, state, t, id, age) {
  const item = itemOf(content, id), lang = state.lang;
  const names = t.ages?.[lang] ?? t.ages?.zh ?? [];
  return {
    id, name: itemName(item, state, lang) ?? id, age, age_name: names[age] ?? null,
    wx: item?.field?.wx ?? null, ceng: item?.field?.ceng ?? null, art: item?.art ?? null,
  };
}

function patchBrief(content, state, t, patch, i, now) {
  if (!patch.herb) return { i, herb: null };
  const w = walk(content, patch, now.getTime()), at = w?.ripe, left = at ? Math.max(0, at.getTime() - now.getTime()) : null;
  return {
    i, herb: herbBrief(content, state, t, patch.herb, patch.age ?? 0),
    planted_at: patch.planted_at ?? null, ripe_at: at?.toISOString() ?? null, ripe: left === 0,
    ...(left ? { left_min: Math.ceil(left / 60_000) } : {}),
    // `frac`: how far it has grown (0–1, of what it needs) — a fact for the herb's size on the page, never a time to wait.
    frac: Math.round(Math.min(1, (w?.grown ?? 0) / (w?.need || 1)) * 100) / 100,
    speed: patch.speed ?? 1, wet: Boolean(w?.wet), bugs: Boolean(w?.bugs),
    // `hasten`: its 年份 is below what his realm holds (ageCap) — the one test 催生丹's use refuses on.
    hasten: (patch.age ?? 0) < ageCap(content, state, t),
  };
}

/* The record's seeds or basket as a list: each kind at its 年份, how many. */
const heldList = (content, state, t, held = {}) => Object.entries(held)
  .filter(([key, n]) => n > 0 && itemOf(content, fromKey(key).id))
  .map(([key, n]) => ({ ...herbBrief(content, state, t, fromKey(key).id, fromKey(key).age), n }));

/* 熟练 as Look shows it: each kind practised, its count, and the bar for the youngest 年份 of it he holds seed of (当年
   when none) — the next one he plants. */
const masteryList = (content, state, t, field) => Object.entries(field.mastery ?? {}).filter(([, n]) => n > 0).map(([id, n]) => {
  const ages = Object.keys(field.seeds ?? {}).map(fromKey).filter(k => k.id === id).map(k => k.age);
  return { id, name: itemName(itemOf(content, id), state, state.lang) ?? id, n, need: barOf(t, ages.length ? Math.min(...ages) : 0) };
});

/* What there is to do now, for the icon's dot (Hanli 2026-12-15: a dot while there is work, none when not; no timer):
   a patch ripe (harvest), bugged (clear), growing and dry (water), an empty one with a seed his 层 allows (plant). Each
   count uses the very test its move refuses on (water also needs the 灵泉 to hold some), so the dot is never lit for a
   move that would be refused. It does not look at 体力: that is a pool, not work. With no work
   now, `next_at` is when the clock brings some — the earliest ripening, bugs coming, or water drying — else null. */
function workOf(content, state, t, field, now, spring) {
  const at = now.getTime(), level = levelNow(content, state), hasWater = spring.fill >= spring.per_water;
  const seedHeld = Object.entries(field.seeds).some(([key, n]) => n > 0 && itemOf(content, fromKey(key).id)?.field?.ceng <= level);
  const out = { ripe: 0, bugs: 0, dry: 0, plant: 0 };
  const coming = [];
  for (const patch of field.patches) {
    if (!patch.herb) { if (seedHeld) out.plant += 1; continue; }
    const w = walk(content, patch, at);
    if (w.ripe && w.ripe.getTime() <= at) { out.ripe += 1; continue; }
    if (w.bugs) out.bugs += 1;
    else if (!w.wet && hasWater) out.dry += 1;
    // what the clock brings to a growing patch before it ripens: its water drying, its bugs coming, then the ripening
    const before = d => d && d.getTime() > at && (!w.ripe || d < w.ripe);
    if (w.wet && before(w.wet_until)) coming.push(w.wet_until);
    if (!w.bugs && before(w.bug_at)) coming.push(w.bug_at);
    if (w.ripe) coming.push(w.ripe);
  }
  const any = out.ripe + out.bugs + out.dry + out.plant > 0;
  const next = coming.sort((a, b) => a - b)[0];
  return { any, ...out, next_at: any ? null : next?.toISOString() ?? null };
}

/* The kinds whose first seed the story has given, in the order given, each with where it came from (the row's `at`, in his language):
   what the page and 银月's moment (hersay.js lingtianSeedWhat) read across two Looks to know a seed just came. */
function sownList(content, state, t, field) {
  const rows = new Map(storySources(content).map(r => [r.herb, r]));
  return (field.sown ?? []).filter(id => rows.has(id)).map(id => {
    const row = rows.get(id), item = itemOf(content, id);
    return { id, name: itemName(item, state, state.lang) ?? id, art: item?.art ?? null, kind: row.kind, from: pick(row.at, state.lang) ?? null };
  });
}

/* The field's facts, by the clock passed in: each patch (what grows, ripe or not, wet, bugs), the seeds in
   hand, the basket, the `work` waiting, and `night` — last night's card (null when none passed). null before it opens. */
export function lingtianBrief(content, state, now, quests = []) {
  const t = tableOf(content), { rec, raw, field } = fieldAt(content, state, t, now);
  if (!field) return null;
  const w = wordsOf(t, state.lang), spring = springNow(content, t, field, { now, quests });
  const row = nextLand(t, field);
  return {
    name: w.name ?? null, line: w.line ?? null, at: t.at ?? null,
    // Where each patch stands on the painted ground (lingtian.json `layout`): the same table the 相生 neighbours are counted on
    // (`neighboursOf` reads `cols`), so what the page draws as beside is beside for the rules.
    layout: { cols: t.layout?.cols ?? null, spots: t.layout?.spots ?? [] },
    patches: (field.patches ?? []).map((p, i) => patchBrief(content, state, t, p, i, now)),
    seeds: heldList(content, state, t, field.seeds),
    sown: sownList(content, state, t, field),
    shelf: shelfOf(content, state, t, field), pill: pillOf(content, state),
    // Each as the 狰's feed list needs it (feedBrief); a bag beast's are its own `feeds`, bagOf.
    basket: heldList(content, state, t, field.basket).map(h => ({ ...feedBrief(content, tableFor(content, t, firstBeast(t)), h), price: priceOf(content, state, t, h.id, h.age) })),
    mastery: masteryList(content, state, t, field),
    age_cap: { age: ageCap(content, state, t), name: (t.ages?.[state.lang] ?? t.ages?.zh ?? [])[ageCap(content, state, t)] ?? null },
    spring: { fill: spring.fill, cap: spring.cap },
    zheng: zhengAt(content, state, field, now),
    next_patch: row ? { ceng: row.level, layer: layerName(content, row.level, state.lang), price: landPrice(content, state, row) } : null,
    work: workOf(content, state, t, field, now, spring),
    night: raw ? nightBrief(content, state, t, rec, raw, w, now, quests) : null,
    // 灵兽袋 (design-lingchong § 11): only once there are two 灵宠 — a save with only the 狰 reads as it always did.
    ...bagOf(content, state, t, field, now, w),
    // 装备 (§ 12): the pieces he holds, for 「戴上」 — only once he holds one.
    ...((p => (p.length ? { pieces: p } : {}))(piecesHeld(content, state, t, field))),
  };
}

/* The field in a few facts, for 银月 when he asks her there (did.mjs `progress`; she has no Look): what waits on which patch, what he holds,
   how the 狰 is and how far each skill she teaches it has come. No time to wait in it, nothing she should say, and it writes nothing. Null before the field is his. */
export function fieldFacts(content, state, now, quests = []) {
  if (!lingtianOpen(content, state)) return null;
  const f = lingtianBrief(content, state, now, quests), z = f?.zheng;
  if (!f) return null;
  const held = l => l.map(h => ({ name: h.name, age: h.age_name, n: h.n }));
  const t = tableOf(content), treat = itemName(itemOf(content, tableFor(content, t, firstBeast(t)).favourite), state, state.lang);
  return {
    patches: f.patches.map(p => (p.herb ? { n: p.i + 1, herb: p.herb.name, ...(p.ripe ? { ripe: true } : { dry: !p.wet, bugs: p.bugs }) } : { n: p.i + 1, empty: true })),
    spring: `${f.spring.fill}/${f.spring.cap}`, seeds: held(f.seeds), basket: held(f.basket),
    ...(z ? { zheng: { layer: z.layer, energy: `${z.energy.n}/${z.energy.max}`, mood: `${z.mood.n}/${z.mood.max}`, asleep: z.asleep, tired: z.tired, root: z.root?.wx ?? null, treat: treat ?? null, skills: z.skills.filter(k => k.learned).map(k => `${k.name} ${k.lv}/${k.max}`) } } : {}),
  };
}

/* The 灵兽袋 as Look gives it, from the second 灵宠 on ({} before: no key): `news` the line that says he has it, until a move in the field
   stamps `bag_told`; `out` the one in the field; each beast its petAt read and, beside it, its name, its card's picture (its creatures.json
   `art`), whether it is in the field or could go out (`walks`: it has field frames), the verbs it is offered (`acts` — 散步 only in the
   field; the page offers these and no other), and `feeds`: the basket's herbs, each as it is to this one (feedBrief). Facts. */
function bagOf(content, state, t, field, now, w) {
  const pets = petsOf(content, state);
  if (pets.length < 2) return {};
  const out = outOf(content, t, state, field), basket = heldList(content, state, t, field.basket);
  const beasts = pets.map(id => {
    const z = tableFor(content, t, id), row = creatureOf(content, id), here = id === out;
    const feeds = basket.map(h => feedBrief(content, z, h));
    return {
      id, name: pick(row?.name, state.lang) ?? id, art: row?.art ?? null, out: here, walks: walksField(t, id),
      acts: ZHENG_VERBS.filter(v => v !== 'walk' || here), feeds, ...petAt(content, state, field, now, id),
    };
  });
  return { bag: { told: Boolean(field.bag_told), news: field.bag_told ? null : w.bag_open ?? null, out, beasts } };
}

/* ── The verb ── */

const ACTIONS = { look, told, plant, water, bugs, harvest, sell, buy, hasten, expand, feed, pet: stroke, walk: stroll, cultivate, sleep: lieDown, train, carry, out: goOut, wear, unwear };
/* A 灵宠's five verbs of care, in the order a sheet offers them (lingtian.js ZHENG_ACTS is the page's copy; bagOf offers them per beast). */
const ZHENG_VERBS = ['feed', 'pet', 'walk', 'cultivate', 'sleep'];
const READS = ['look', 'told']; // the actions that work no field: they act on the save as it is, the night not settled

/* Lingtian — `look`, `plant [--patch=<i>] --id=<herb> [--age=<n>]` (no patch: sowSpot picks one), `water --patch=<i>`, `bugs --patch=<i>` (clears its
   bugs, one tap), `harvest --patch=<i>`, `sell --id=<herb> [--age=<n>] [--n=<n>|all]`, `buy --id=<herb> [--n=<n>]` (seeds of a kind at 当年, for 灵石), `hasten --patch=<i>` (a 催生丹 from the bag lifts the herb there one 年份), `expand` (open the next patch), `feed --id=<herb> [--age=<n>] [--n=<n>|all]` (herbs from the basket to the 狰, one 精力 each — MEALS says what each gives) or `feed --yaodan` (a 妖丹 from the bag at a realm line), `pet` (抚触), `walk` (散步), `cultivate` (修行: all its 精力, then it sleeps), `sleep`, `train --skill=<id>` (训练: one learned skill's 熟练, `train.jingli` 精力), `carry --skills=<id>,<id>` (the skills it carries into 斗法, up to its slots), `told` (the day's 昨夜 card was shown). Every 灵宠 verb (feed,
   pet, walk, cultivate, sleep, train, carry, feed --yaodan) takes `--beast=<id>`, a beast of the 灵兽袋 (default: the one in the field); `out
   --beast=<id>` puts one with field frames in the field. `wear --piece=<id> [--beast=<id>] [--from=<beast>]` puts a piece he holds on a beast (§ 12:
   a free copy, else moved off the beast wearing one — `--from` names which), `unwear [--slot=shi] [--beast=<id>]` takes it off. Refused `not-yet`,
   with the table's line, before the field is his. */
export function lingtian(state, content, ctx, args = {}) {
  const t = tableOf(content);
  if (!t) return refuse('no-lingtian', null);
  if (t.on === false) return refuse('off', null);
  const action = String(args.action ?? 'look');
  if (!ACTIONS[action]) return refuse('unknown-action', null, { actions: Object.keys(ACTIONS) });
  if (!lingtianOpen(content, state)) return refuse('not-yet', wordsOf(t, state.lang).not_yet ?? null);
  const at = { ...ctx, now: ctx.now ?? new Date() };
  // Every move starts from the field with the night settled in it (the one place a night reaches the record is `moved`).
  const from = READS.includes(action) ? state : { ...state, lingtian: fieldAt(content, state, t, at.now).field };
  return ACTIONS[action](from, content, at, args, t, wordsOf(t, state.lang));
}

function look(state, content, ctx) {
  return { state: null, result: { ok: true, lingtian: lingtianBrief(content, state, ctx.now, ctx.quests) } };
}

/* The 昨夜 card was shown today: `lingtian_told` holds the day (top-level, in SKILL.md cloud.ignore — it moves no progress).
   Not a move in the field: no 体力, `last_act` untouched. */
function told(state, content, ctx) {
  const s = clone(state);
  s.lingtian_told = dayKey(ctx.now);
  return { state: s, result: { ok: true, told: s.lingtian_told } };
}

/* A move's result: the save with the field written (the one write of `state.lingtian`), what happened, the field as
   it now stands. The one place a move pays its 体力 (rewards.json stamina.cost `lingtian`, 1 — Hanli 2026-12-15): every
   move comes through here after its own refusals, so an empty pool refuses a move that was otherwise fine and writes
   nothing. `free`: sell and buying land cost none. */
function moved(state, content, ctx, field, result, { free = false } = {}) {
  const s = clone(state);
  if (!free) {
    const empty = spendStamina(content, s, ctx, 'lingtian');
    if (empty) return empty;
  }
  s.lingtian = { ...field, last_act: ctx.now.toISOString(), ...bagTold(content, s, field) };
  return { state: s, result: { ok: true, ...result, lingtian: lingtianBrief(content, s, ctx.now, ctx.quests) } };
}

/* A move with the 灵兽袋 open stamps that its line was said (`bag_told`, Look's `bag.news` until then) — nothing before it opens. */
const bagTold = (content, state, field) => (!field.bag_told && petsOf(content, state).length >= 2 ? { bag_told: true } : {});

/* The patch an action names: [field copy, patch, index], or a refusal. */
function patchOf(state, content, args, w) {
  const field = clone(fieldOf(content, state)), i = Number(args.patch);
  const patch = args.patch != null && args.patch !== '' && Number.isInteger(i) ? field.patches[i] : null;
  return patch ? { field, patch, i } : { refusal: refuse('no-patch', w.no_patch ?? null, { patch: args.patch ?? null }) };
}
const held = (record, key) => record[key] ?? 0;
function take(record, key, n = 1) {
  record[key] = held(record, key) - n;
  if (record[key] <= 0) delete record[key];
}
const give = (record, key, n = 1) => { record[key] = held(record, key) + n; };

/* The patch a `plant` names — or, when it names none (a seed tapped alone), the one sowSpot picks: refused `no-room` when none is empty. */
function sowOf(state, content, args, t, w) {
  if (args.patch != null && args.patch !== '') return patchOf(state, content, args, w);
  const field = clone(fieldOf(content, state)), i = sowSpot(content, t, field, String(args.id ?? ''));
  return i == null ? { refusal: refuse('no-room', w.no_room ?? null) } : { field, patch: field.patches[i], i };
}

function plant(state, content, ctx, args, t, w) {
  const { field, patch, i, refusal } = sowOf(state, content, args, t, w);
  if (refusal) return refusal;
  if (patch.herb) return refuse('taken', w.taken ?? null, { patch: i });
  const id = String(args.id ?? ''), item = itemOf(content, id), age = Number(args.age ?? 0), key = seedKey(id, age);
  if (!item?.field || !Number.isInteger(age) || age < 0) return refuse('not-herb', w.not_herb ?? null, { id });
  const name = itemName(item, state, state.lang) ?? id;
  if (held(field.seeds, key) < 1) return refuse('no-seed', fill(w.no_seed, { name }), { id, age });
  const level = levelNow(content, state);
  if (item.field.ceng > level) {
    return refuse('too-high', fill(w.too_high, { name, layer: layerName(content, item.field.ceng, state.lang) }), { id, need: item.field.ceng, level });
  }
  const at = ctx.now, planted = { herb: id, age, planted_at: at.toISOString() };
  field.patches[i] = {
    ...planted, speed: speedAt(content, t, field, i, id), grown: 0, since: planted.planted_at, wet_at: null,
    bug_at: bugAt(content, state, t, i, planted, at.getTime()), cleared_at: null,
  };
  take(field.seeds, key);
  return moved(state, content, ctx, field, { planted: { patch: i, id, name, age }, say: fill(w.planted, { name }) });
}

/* Water: a patch that is growing, dry, and not bugged takes it, and draws `spring.per_water` from the 灵泉 — refused when
   it holds less. The fill is banked here, with the chores it had earned since the last banking (springNow). */
function water(state, content, ctx, args, t, w) {
  const { field, patch, i, refusal } = patchOf(state, content, args, w);
  if (refusal) return refusal;
  if (!patch.herb) return refuse('empty', w.empty ?? null, { patch: i });
  const walked = walk(content, patch, ctx.now.getTime());
  if (walked.ripe && walked.ripe <= ctx.now) return refuse('ripe', w.ripe_no_water ?? null, { patch: i });
  if (walked.bugs) return refuse('bugs', w.bugs_no_water ?? null, { patch: i });
  if (walked.wet) return refuse('wet', w.wet ?? null, { patch: i });
  const spring = springNow(content, t, field, ctx);
  if (spring.fill < spring.per_water) return refuse('spring-dry', w.spring_dry ?? null, { fill: spring.fill, need: spring.per_water });
  field.spring = { fill: spring.fill - spring.per_water, at: ctx.now.toISOString() };
  field.patches[i] = { ...banked(content, patch, ctx.now), wet_at: ctx.now.toISOString() };
  return moved(state, content, ctx, field, { watered: { patch: i }, say: w.watered });
}

/* ── Clearing the bugs ── */

/* Clear a patch's bugs: one tap, a move like any other in the field (Hanli 2026-12-15: 「灵田里捉虫, 不要小游戏. 点一下捉走就
   好了」) — through `moved`, so its 体力 is the field's own (rewards.json `lingtian`) and the night settled; growth is banked
   first, the patch cleared and the next bugs rolled from now. */
function bugs(state, content, ctx, args, t, w) {
  const { field, patch, i, refusal } = patchOf(state, content, args, w);
  if (refusal) return refusal;
  if (!patch.herb || !walk(content, patch, ctx.now.getTime())?.bugs) return refuse('no-bugs', w.no_bugs ?? null, { patch: i });
  const now = ctx.now;
  field.patches[i] = { ...banked(content, patch, now), cleared_at: now.toISOString(), bug_at: bugAt(content, state, t, i, patch, now.getTime()) };
  return moved(state, content, ctx, field, { cleared: { patch: i }, say: w.cleared });
}

/* Harvest a ripe patch: the herb into the basket at its 年份, and a seed back — of the same 年份, or one older when the
   kind's 熟练 is full (masteryAfter, capped by his realm). Seeds come back so the field never runs dry before a bought
   seed can be had another way. */
function harvest(state, content, ctx, args, t, w) {
  const { field, patch, i, refusal } = patchOf(state, content, args, w);
  if (refusal) return refusal;
  if (!patch.herb) return refuse('empty', w.empty ?? null, { patch: i });
  const walked = walk(content, patch, ctx.now.getTime());
  if (!walked.ripe || walked.ripe > ctx.now) {
    const left = walked.ripe ? Math.ceil((walked.ripe - ctx.now) / 60_000) : null;
    return refuse('not-ripe', w.not_ripe ?? null, { patch: i, ...(left != null ? { left_min: left } : {}) });
  }
  const age = patch.age ?? 0, key = seedKey(patch.herb, age), n = 1, back = t.harvest?.seed_back ?? 0;
  const skill = masteryAfter(content, state, t, field, patch.herb, age);
  give(field.basket, key, n);
  if (back > 0) give(field.seeds, seedKey(patch.herb, skill.seed_age), back);
  field.mastery = { ...field.mastery, [patch.herb]: skill.n };
  field.patches[i] = { herb: null };
  const got = { ...herbBrief(content, state, t, patch.herb, age), n };
  const kept = skill.lifted ? herbBrief(content, state, t, patch.herb, skill.seed_age) : null;
  const say = fill(w.harvested, { name: got.name, n }) + (kept ? fill(w.lifted, { name: kept.name, age: kept.age_name }) : '');
  return moved(state, content, ctx, field, {
    harvested: { patch: i, ...got, ...(back > 0 ? { seed_back: back, seed_age: skill.seed_age } : {}) },
    mastery: { id: patch.herb, n: skill.n, need: skill.need, lifted: skill.lifted, ...(skill.capped ? { capped: true } : {}) }, say });
}

/* Sell from the basket for 灵石. A sale is an exchange, as the shop's (rules/travel.mjs trade): the stones go to
   `wealth`, no 修为, not counted as the day's earning. Refused while the gate keeps 灵石 shut. */
function sell(state, content, ctx, args, t, w) {
  const field = clone(fieldOf(content, state)), id = String(args.id ?? ''), age = Number(args.age ?? 0), key = seedKey(id, age);
  const have = held(field.basket, key);
  if (!itemOf(content, id)?.field || !(have > 0)) return refuse('none', w.none ?? null, { id, age });
  if (lockedOf(content, state).includes('wealth')) return refuse('locked', lockSay(content, state, 'wealth'));
  const asked = args.n === 'all' ? have : Math.floor(Number(args.n ?? 1));
  const n = Math.min(have, Number.isFinite(asked) && asked >= 1 ? asked : 1);
  const each = priceOf(content, state, t, id, age), total = each * n;
  take(field.basket, key, n);
  const out = moved(state, content, ctx, field, {}, { free: true });
  out.state.wealth = (out.state.wealth ?? 0) + total;
  const name = itemName(itemOf(content, id), state, state.lang) ?? id;
  out.result = { ...out.result, sold: { id, name, age, n, each }, paid: { wealth: total }, wealth: out.state.wealth, say: fill(w.sold, { name, n, total }) };
  return out;
}

/* Buy seeds: a kind's seeds at 当年 only — never an age, and only a kind his 层 reaches (the herb's `field.ceng`, the same gate `plant`
   holds). 灵石 through `wealth` as the shop and `expand` are (refused while the gate keeps 灵石 shut); a purchase, not a move in the
   field, so no 体力 — and, as selling, it counts as his coming (`last_act`). */
function buy(state, content, ctx, args, t, w) {
  const field = clone(fieldOf(content, state)), id = String(args.id ?? ''), item = itemOf(content, id);
  if (!item?.field) return refuse('not-herb', w.not_herb ?? null, { id });
  const name = itemName(item, state, state.lang) ?? id, level = levelNow(content, state);
  if (item.field.ceng > level) {
    return refuse('too-high', fill(w.seed_low, { name, layer: layerName(content, item.field.ceng, state.lang) }), { id, need: item.field.ceng, level });
  }
  if (lockedOf(content, state).includes('wealth')) return refuse('locked', lockSay(content, state, 'wealth'));
  const asked = Math.floor(Number(args.n ?? 1)), n = Number.isFinite(asked) && asked >= 1 ? asked : 1;
  const each = seedPrice(content, state, t, id), total = each * n, have = state.wealth ?? 0;
  if (have < total) return refuse('no-stones', fill(w.seed_no_stones, { n, price: total }), { price: total, wealth: have });
  give(field.seeds, seedKey(id, 0), n);
  const out = moved(state, content, ctx, field, {}, { free: true });
  out.state.wealth = have - total;
  out.result = { ...out.result, bought: { id, name, age: 0, n, each }, paid: { wealth: -total }, wealth: out.state.wealth, say: fill(w.seed_bought, { name, n, total }) };
  return out;
}

/* 催生丹 on a planted herb: one from the bag lifts it one 年份, never past what his realm holds (`ageCap`, the cap the 熟练 lift keeps).
   A move in the field — 1 体力 as plant and water — and it counts as his coming. Nothing else changes: its growth, its bugs, its
   熟练 stay; the harvest is of the new 年份. */
function hasten(state, content, ctx, args, t, w) {
  const { field, patch, i, refusal } = patchOf(state, content, args, w);
  if (refusal) return refusal;
  if (!patch.herb) return refuse('empty', w.empty ?? null, { patch: i });
  const pill = pillOf(content, state), age = patch.age ?? 0, name = itemName(itemOf(content, patch.herb), state, state.lang) ?? patch.herb;
  if (!pill) return refuse('no-pill', w.no_pill ?? null);
  if (age >= ageCap(content, state, t)) return refuse('age-cap', fill(w.age_cap, { name }), { patch: i, age });
  field.patches[i] = { ...patch, age: age + 1 };
  const spent = { ...state, bag: { ...state.bag } }; // the pill leaves the bag before `moved` writes the Look, so the Look counts what is left
  take(spent.bag, pill.id);
  return moved(spent, content, ctx, field, { hastened: { patch: i, id: patch.herb, name, from: age, to: age + 1 }, say: fill(w.hastened, { name, age: herbBrief(content, state, t, patch.herb, age + 1).age_name }) });
}

/* Expand: open the next patch (lingtian.json `land.more`). Opened by his 层, bought with 灵石 through `wealth` as the shop
   is (refused while the gate keeps 灵石 shut). A purchase, not a move in the field: it costs no 体力, as selling doesn't. */
function expand(state, content, ctx, args, t, w) {
  const field = clone(fieldOf(content, state)), row = nextLand(t, field);
  if (!row) return refuse('land-full', w.land_full ?? null);
  const level = levelNow(content, state);
  if (level < row.level) return refuse('land-low', fill(w.land_low, { layer: layerName(content, row.level, state.lang) }), { need: row.level, level });
  if (lockedOf(content, state).includes('wealth')) return refuse('locked', lockSay(content, state, 'wealth'));
  const price = landPrice(content, state, row), have = state.wealth ?? 0;
  if (have < price) return refuse('no-stones', fill(w.no_stones, { price }), { price, wealth: have });
  field.patches.push({ herb: null });
  const out = moved(state, content, ctx, field, {}, { free: true });
  out.state.wealth = have - price;
  out.result = { ...out.result, opened: { patch: field.patches.length - 1, price }, paid: { wealth: -price }, wealth: out.state.wealth, say: fill(w.opened, { price }) };
  return out;
}

/* ── The 狰's verbs (灵宠): feed · pet · walk · cultivate · sleep ── */

/* A verb done with the 狰: refused while it sleeps (with a word, never a time); else `act(rec, z, before, field, nat)` returns the record
   after, the result and its say — or a refusal. `field` is the copy written (a feed takes its herbs out of it); `nat` its 性格, which the
   verb's gains pass through (`tilt`). What spends 精力 lays it down when it runs out (`spent`). Through `moved` free of 体力: his 体力 is
   his work in the field; the 狰's verbs spend its 精力 (one pool for each of them), and they count as his coming (`last_act`).
   THE door its 性格 is found out at (`likedAfter`): the liked verb counted, its found line said once, its liked line after. */
function withZheng(state, content, ctx, t, w, verb, act, args = {}) {
  const field = clone(fieldOf(content, state)), id = beastArg(content, t, state, field, args);
  if (!id) return refuse('not-tamed', w.not_tamed ?? null, { beast: String(args.beast) });
  if (verb === 'walk' && id !== outOf(content, t, state, field)) return refuse('not-out', w.not_out ?? null, { beast: id });
  const z = tableFor(content, t, id), rec = petRec(t, field, id), nat = natureOf(content, t, z);
  if (asleepAt(z, rec, ctx.now)) return refuse('asleep', w.zheng_asleep ?? null);
  const out = act(rec, z, petAt(content, state, field, ctx.now, id), field, nat, id);
  if (out.refused) return out.refused;
  const slept = out.rec.slept_at === ctx.now.toISOString() && rec.slept_at !== out.rec.slept_at;
  const liked = likedAfter(z, nat, rec, out.rec, verb === nat?.verb || (nat?.verb === 'sleep' && slept), ctx.now);
  putRec(t, field, id, liked.rec);
  const sep = state.lang === 'en' ? ' ' : '';
  const said = [out.say, liked.found ? pick(nat.line, state.lang) : liked.liked ? pick(nat.liked, state.lang) : null].filter(Boolean).join(sep);
  const result = { ...out.result, ...(slept ? { slept: true } : {}), ...(liked.liked ? { liked: true } : {}), ...(liked.found ? { found: { id: nat.id, name: pick(nat.name, state.lang) } } : {}) };
  return moved(state, content, ctx, field, { ...result, ...(args.beast ? { beast: id } : {}), say: slept && out.sleepy ? `${said}${w.fell_asleep ?? ''}` : said }, { free: true });
}
/* The beast a verb names (`--beast=<id>`): one of his 灵宠 (petsOf), else null; none named: the one in the field. */
function beastArg(content, t, state, field, args) {
  if (args.beast == null || args.beast === '') return outOf(content, t, state, field);
  const id = String(args.beast);
  return petsOf(content, state).includes(id) ? id : null;
}
/* Its liked verb was done (`did`): counted once a sitting (`pet.sitting_hours` from `liked_at`) — a count that only rises, never a
   streak. `found`: this move found its nature out (the count reached `nature.found` now); `liked`: done and known (found now or before). */
function likedAfter(z, nat, before, rec, did, now) {
  if (!nat || !did) return { rec, liked: false, found: false };
  const fresh = hoursSince(rec.liked_at, now) >= (z.pet?.sitting_hours ?? 0);
  const next = fresh ? { ...rec, liked_n: (rec.liked_n ?? 0) + 1, liked_at: now.toISOString() } : rec;
  const found = !natureKnown(z, nat, before) && natureKnown(z, nat, next);
  return { rec: next, liked: natureKnown(z, nat, next), found };
}
/* `n` 精力 spent now; at none left it lies down (`slept_at` now) and is written full (`full`, zhengAt's `energy.max`) — it wakes refilled. */
function spent(full, rec, before, n, now) {
  const left = before - n, iso = now.toISOString();
  return left > 0 ? { ...rec, energy: left, energy_at: iso } : { ...rec, energy: full, energy_at: iso, slept_at: iso };
}
/* 心情 moved by `d` from where it stands now, kept within 0 – max. */
const moodBy = (z, rec, now, d) => ({ ...rec, mood: clampTo(moodAt(z, rec, now) + d, 0, z.mood?.max ?? 0), mood_at: now.toISOString() });
const bodyBy = (z, rec, d) => ({ ...rec, body: clampTo(rec.body + d, 0, z.body?.max ?? 0) });
const bondBy = (z, rec, d) => ({ ...rec, bond: clampTo(rec.bond + d, 0, z.bond?.max ?? 0) });
/* The 层 said after exp came in (feed, cultivate): grown, held by a limit, or `plain`. `named`: the beast's name in the line (namedVars). */
const grewSay = (w, before, after, plain, named) => (after.L > before.L ? fill(w.fed_up, { ...named, layer: after.layer }) : after.next?.blocked ? fill(w[`fed_${after.next.blocked}`], named) : plain);

/* Feed the 狰 from the basket: any herb there, one 精力 each — `n` is cut to what it has. MEALS decides what it gives; its exp is held when
   a limit stops it, never lost. Works while it is tired (a lost fight), not while it sleeps. */
function feed(state, content, ctx, args, t, w) {
  if (args.yaodan && args.yaodan !== 'false') return crossLine(state, content, ctx, t, w, args);
  const id = String(args.id ?? ''), age = Number(args.age ?? 0), key = seedKey(id, age);
  const field0 = fieldOf(content, state), have = held(field0.basket, key), item = itemOf(content, id), who = beastArg(content, t, state, field0, args);
  if (!who) return refuse('not-tamed', w.not_tamed ?? null, { beast: String(args.beast) });
  const z = tableFor(content, t, who);
  if (!item?.field || !(have > 0)) return refuse('none', w.none ?? null, { id, age });
  return withZheng(state, content, ctx, t, w, 'feed', (rec, _z, before, field, nat, beast) => {
    const asked = args.n === 'all' ? have : Math.floor(Number(args.n ?? 1));
    const n = Math.min(have, before.energy.n, Number.isFinite(asked) && asked >= 1 ? asked : 1), meal = mealOf(content, z, id);
    const gain = herbExp(content, z, id, age) * n, gives = MEALS[meal].gives(z), mood = tilt(z, nat, 'feed', { mood: gives.mood * n }).mood;
    let next = spent(before.energy.max, { ...rec, exp: rec.exp + gain }, before.energy.n, n, ctx.now);
    if (mood) next = moodBy(z, next, ctx.now, mood);
    next = bodyBy(z, bondBy(z, next, gives.bond * n), gives.body * n);
    take(field.basket, key, n);
    const after = afterRec(content, state, t, field, beast, next, ctx.now), name = itemName(item, state, state.lang) ?? id, named = namedVars(content, beast, state.lang);
    return {
      rec: next, sleepy: true,
      result: { fed: { id, name, age, n, exp: gain, from: before.L, to: after.L, ...(meal === 'treat' ? { treat: true } : {}) } },
      say: gain ? grewSay(w, before, after, fill(w[MEALS[meal].say], { ...named, name, n }), named) : fill(w[MEALS[meal].say], { ...named, name, n }),
    };
  }, args);
}
/* A beast's read with `rec` as its record (a verb's "after"): the field copy is not written. */
function afterRec(content, state, t, field, id, rec, now) {
  const f = { ...field };
  putRec(t, f, id, rec);
  return petAt(content, state, f, now, id);
}

/* 抚触: a stroke — 心情 up, and 亲近 for the first stroke of a sitting; no 精力. `pet.per_sitting` strokes a sitting, then it runs off
   to play (refused with a word; a new sitting begins `pet.sitting_hours` after the first stroke). */
function stroke(state, content, ctx, args, t, w) {
  return withZheng(state, content, ctx, t, w, 'pet', (rec, z, before, _field, nat) => {
    if (before.pet_left < 1) return { refused: refuse('petted', w.pet_enough ?? null) };
    const fresh = before.pet_left >= (z.pet?.per_sitting ?? 0), iso = ctx.now.toISOString();
    // its 性格's tilt, then what it wears (the 灵兽环: more 亲近 on the sitting's first stroke — petAt's `gear.lift`, § 12)
    const g = tilt(z, nat, 'pet', { bond: fresh ? z.bond?.sitting ?? 0 : 0 }), bond = g.bond + (fresh ? before.gear.lift.bond ?? 0 : 0);
    const next = bondBy(z, moodBy(z, { ...rec, pet_n: fresh ? 1 : rec.pet_n + 1, pet_at: fresh ? iso : rec.pet_at }, ctx.now, z.mood?.pet ?? 0), bond);
    return { rec: next, result: { petted: { bond } }, say: w.petted };
  }, args);
}

/* 散步: one 精力 — 体魄 and 心情 up. */
function stroll(state, content, ctx, args, t, w) {
  return withZheng(state, content, ctx, t, w, 'walk', (rec, z, before, _field, nat) => {
    const g = tilt(z, nat, 'walk', { mood: z.mood?.walk ?? 0 });
    const next = moodBy(z, bodyBy(z, spent(before.energy.max, rec, before.energy.n, 1, ctx.now), z.body?.walk ?? 0), ctx.now, g.mood);
    return { rec: next, sleepy: true, result: { walked: { body: z.body?.walk ?? 0 } }, say: w.walked };
  }, args);
}

/* 修行: all its 精力, into 修为 — `cultivate.per_jingli` a point, × what 心情 does (moodMult); then it sleeps (and wakes refilled). The exp
   is held at a limit as a herb's is. */
function cultivate(state, content, ctx, args, t, w) {
  return withZheng(state, content, ctx, t, w, 'cultivate', (rec, z, before, field, _nat, beast) => {
    const e = before.energy.n;
    if (e < 1) return { refused: refuse('no-energy', w.zheng_asleep ?? null) };
    const gain = Math.max(1, Math.round(e * (z.cultivate?.per_jingli ?? 0) * moodMult(z, before.mood.n)));
    const next = spent(before.energy.max, { ...rec, exp: rec.exp + gain }, e, e, ctx.now);
    const after = afterRec(content, state, t, field, beast, next, ctx.now), named = namedVars(content, beast, state.lang);
    return { rec: next, result: { cultivated: { exp: gain, jingli: e, from: before.L, to: after.L } }, say: grewSay(w, before, after, fill(w.cultivated, { ...named, exp: gain }), named) };
  }, args);
}

/* 睡觉: it lies down now and wakes refilled. Refused when its 精力 is full (it is not sleepy). */
function lieDown(state, content, ctx, args, t, w) {
  return withZheng(state, content, ctx, t, w, 'sleep', (rec, z, before) => {
    if (before.energy.n >= before.energy.max) return { refused: refuse('not-sleepy', w.not_sleepy ?? null) };
    const iso = ctx.now.toISOString();
    return { rec: { ...rec, energy: before.energy.max, energy_at: iso, slept_at: iso }, result: { slept: true }, say: w.slept };
  }, args);
}

/* What a skill does, in one verb of battle.js: the drill is shown by it. A grown skill can carry two (击石之音 holds, later strikes too):
   the one it is known for comes first here. */
const LEADS = ['sweep', 'pierce', 'hold', 'damage', 'guardMaster'];
const leadOf = effect => LEADS.find(k => effect?.[k]) ?? null;
/* The milestone a drill reached: `top` (the last 熟练), `up` (a 熟练 more), `first` (this beast's first drill ever) — or null, a plain drill. */
const markOf = (rec, s, lv) => (lv > s.lv ? (lv >= s.max ? 'top' : 'up') : Object.values(rec.skills ?? {}).some(n => n > 0) ? null : 'first');

/* 训练: one skill it has learned drills — `train.points` × what 心情 does (moodMult, as 修行) into its 熟练, `train.jingli` 精力 spent and
   `train.mood` off its 心情 (design-lingchong § 3: 「精力 2, 心情 − a little」). Refused, with the table's word, for a skill not learned, one
   at its top, or too little 精力 (it is never laid down by a drill it could not do). The answer also carries what the page and the phone show
   the drill by, facts only: `does` (what the skill does, `leadOf`), `taught` (银月 is the 狰's teacher: she is awake and it is the one in the
   field — THE one place that says she takes part) and `mark`, the milestone this drill reached (`markOf`), or null. */
function train(state, content, ctx, args, t, w) {
  const id = String(args.skill ?? '');
  return withZheng(state, content, ctx, t, w, 'train', (rec, z, before, field, nat, who) => {
    const s = before.skills.find(x => x.id === id);
    if (!s) return { refused: refuse('no-skill', w.no_skill ?? null, { skill: id }) };
    if (!s.learned) return { refused: refuse('not-learned', fill(w.not_learned, { name: s.name, layer: s.layer }), { skill: id, at: s.at }) };
    if (s.lv >= s.max) return { refused: refuse('top', fill(w.train_top, { name: s.name }), { skill: id }) };
    const cost = z.train?.jingli ?? 1;
    if (before.energy.n < cost) return { refused: refuse('no-energy', w.train_tired ?? null, { need: cost, energy: before.energy.n }) };
    const gain = Math.max(1, Math.round((z.train?.points ?? 1) * moodMult(z, before.mood.n)));
    let next = { ...rec, skills: { ...rec.skills, [id]: (rec.skills?.[id] ?? 0) + gain } };
    next = moodBy(z, spent(before.energy.max, next, before.energy.n, cost, ctx.now), ctx.now, tilt(z, nat, 'train', { mood: z.train?.mood ?? 0 }).mood);
    const lv = skillLevel(z, next.skills[id]);
    return {
      rec: next, sleepy: true,
      result: { trained: {
        skill: id, name: s.name, pts: gain, from: s.lv, to: lv, of: s.max, does: leadOf(s.effect), mark: markOf(rec, s, lv),
        taught: who === firstBeast(t) && who === outOf(content, t, state, field) && herAt(content, state) === 'awake',
      } },
      say: lv > s.lv ? fill(w.trained_up, { name: s.name, lv }) : fill(w.trained, { name: s.name, n: gain }),
    };
  }, args);
}

/* The skills it carries into 斗法 (`--skills=a,b`, his order): learned ones only, no more than its slots, at least one. A choice, not a
   drill: no 精力, and it may be made while it sleeps. The next fight's door locks it (zhengDeal → the card's lift). */
function carry(state, content, ctx, args, t, w) {
  const field = clone(fieldOf(content, state)), who = beastArg(content, t, state, field, args);
  if (!who) return refuse('not-tamed', w.not_tamed ?? null, { beast: String(args.beast) });
  const z = petAt(content, state, field, ctx.now, who);
  const ids = String(args.skills ?? '').split(',').map(x => x.trim()).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
  if (!ids.length) return refuse('carry-none', w.carry_none ?? null);
  const bad = ids.find(id => !z.skills.some(s => s.id === id && s.learned));
  if (bad) return refuse('not-learned', w.no_skill ?? null, { skill: bad });
  if (ids.length > z.slots) return refuse('carry-many', fill(w.carry_many, { n: z.slots }), { slots: z.slots });
  putRec(t, field, who, { ...petRec(t, field, who), carry: ids });
  const names = ids.map(id => z.skills.find(s => s.id === id).name).join(state.lang === 'en' ? ', ' : '、');
  return moved(state, content, ctx, field, { carried: ids, say: fill(w.carried, { names }) }, { free: true });
}

/* `out --beast=<id>`: that 灵宠 goes into the field, the one there back into the 灵兽袋 (design-lingchong § 11: one in the field at a time).
   Only a beast with painted field frames (lingtian.json `field_beasts`) — today only the 狰, so the bag offers it to none other. A choice,
   not a move of work: no 体力, no 精力, and it may be made while either sleeps; it counts as his coming. */
function goOut(state, content, ctx, args, t, w) {
  const field = clone(fieldOf(content, state)), id = String(args.beast ?? '');
  if (!petsOf(content, state).includes(id)) return refuse('not-tamed', w.not_tamed ?? null, { beast: id });
  if (!walksField(t, id)) return refuse('no-field-art', fill(w.no_field_art, namedVars(content, id, state.lang)), { beast: id });
  if (id === outOf(content, t, state, field)) return refuse('already-out', fill(w.already_out, namedVars(content, id, state.lang)), { beast: id });
  if (id === firstBeast(t)) delete field.out; else field.out = id;
  return moved(state, content, ctx, field, { out: id, say: fill(w.went_out, namedVars(content, id, state.lang)) }, { free: true });
}

/* ── 装备 (design-lingchong § 12): `wear` · `unwear` — choices, as `carry` and `out` are: no 体力, no 精力, while it sleeps too; they count as his
   coming. Neither touches the bag: a worn piece stays counted there, the record holds the reference (wornAll reads it). ── */

/* `wear --piece=<id>`: on the beast named (default the one in the field), in the piece's slot once that slot is open at the beast's realm; the
   piece in that slot comes off. `--from` a beast wearing one moves it off that beast; else a free copy in the bag goes on; with none free,
   the copy comes off the first beast wearing one — 「putting it on another beast moves it」. */
function wear(state, content, ctx, args, t, w) {
  const field = clone(fieldOf(content, state)), who = beastArg(content, t, state, field, args);
  if (!who) return refuse('not-tamed', w.not_tamed ?? null, { beast: String(args.beast) });
  const pid = String(args.piece ?? ''), piece = pieceOf(t, pid), named = namedVars(content, who, state.lang);
  if (!piece) return refuse('not-gear', w.not_gear ?? null, { piece: pid });
  const name = itemName(itemOf(content, pid), state, state.lang) ?? pid, all = wornAll(content, t, state, field), mine = all.get(who) ?? {};
  if ((state.bag?.[pid] ?? 0) < 1) return refuse('no-piece', fill(w.no_piece, { name }), { piece: pid });
  if (mine[piece.slot]?.id === pid) return refuse('already-worn', fill(w.already_worn, { ...named, name }), { piece: pid });
  const slot = gearSlots(t).find(s => s.id === piece.slot);
  if (!slot || petAt(content, state, field, ctx.now, who).realm < (slot.realm ?? 0)) return refuse('slot-shut', fill(w.slot_shut, named), { slot: piece.slot });
  const on = [...all].filter(([b, worn]) => b !== who && Object.values(worn).some(r => r.id === pid)).map(([b]) => b);
  // `--from` a beast wearing one: moved off it (the picker's 「X戴着」 row), even with a free copy; else a free copy, else the first wearing one
  const from = on.includes(String(args.from ?? '')) ? String(args.from) : state.bag[pid] - on.length > 0 ? null : on[0];
  if (from) putRec(t, field, from, withGearRec(petRec(t, field, from), Object.fromEntries(Object.entries(all.get(from)).filter(([, r]) => r.id !== pid))));
  const off = mine[piece.slot]?.id ?? null;
  putRec(t, field, who, withGearRec(petRec(t, field, who), { ...mine, [piece.slot]: { id: pid, at: ctx.now.toISOString() } }));
  const say = from ? fill(w.wore_moved, { ...named, name, from: namedVars(content, from, state.lang).beast }) : fill(w.wore, { ...named, name });
  return moved(state, content, ctx, field, { wore: { beast: who, piece: pid, slot: piece.slot, from, off }, say }, { free: true });
}

/* `unwear [--slot=<id>]` (default the first slot, 饰): the piece there comes off; it stays in the bag. */
function unwear(state, content, ctx, args, t, w) {
  const field = clone(fieldOf(content, state)), who = beastArg(content, t, state, field, args);
  if (!who) return refuse('not-tamed', w.not_tamed ?? null, { beast: String(args.beast) });
  const slot = String(args.slot || gearSlots(t)[0]?.id || ''), named = namedVars(content, who, state.lang);
  if (!gearSlots(t).some(s => s.id === slot)) return refuse('no-slot', w.no_slot ?? null, { slot });
  const mine = wornAll(content, t, state, field).get(who) ?? {}, ref = mine[slot];
  if (!ref) return refuse('not-worn', fill(w.not_worn, named), { slot });
  putRec(t, field, who, withGearRec(petRec(t, field, who), Object.fromEntries(Object.entries(mine).filter(([k]) => k !== slot))));
  const name = itemName(itemOf(content, ref.id), state, state.lang) ?? ref.id;
  return moved(state, content, ctx, field, { unwore: { beast: who, piece: ref.id, slot }, say: fill(w.unwore, { name }) }, { free: true });
}

/* `feed --yaodan`: the 妖丹 the realm line asks for, from the bag, once the 狰 stands at that line (zhengAt `gate`). It
   opens the line out of the realm — the next 层 are then limited by exp and his own 层 only. Like every verb with it, it waits while it
   sleeps; it spends no 精力 (a 妖丹 is no meal). */
function crossLine(state, content, ctx, t, w, args = {}) {
  const field = clone(fieldOf(content, state)), who = beastArg(content, t, state, field, args);
  if (!who) return refuse('not-tamed', w.not_tamed ?? null, { beast: String(args.beast) });
  const z = petAt(content, state, field, ctx.now, who), gate = z.gate, named = namedVars(content, who, state.lang);
  if (z.asleep) return refuse('asleep', w.zheng_asleep ?? null);
  if (!gate) return refuse('no-line', fill(w.no_line, named));
  if (!((state.bag ?? {})[gate.item] > 0)) return refuse('no-yaodan', fill(w.no_yaodan, { name: gate.name }), { item: gate.item });
  const rec = petRec(t, field, who);
  putRec(t, field, who, { ...rec, yaodan: rec.yaodan + 1 });
  const out = moved(state, content, ctx, field, { passed: { item: gate.item, name: gate.name }, ...(args.beast ? { beast: who } : {}), say: fill(w.passed, { ...named, name: gate.name }) }, { free: true });
  take(out.state.bag, gate.item);
  return out;
}

/* The 饭桶's field door (rules/fantong.mjs feed --from=field, fantong-field.mjs): take herbs out of the basket for a pot. `herbs`: [{ id, age }], each
   one of the basket per entry. Like selling or feeding the 狰 it spends a harvest — free of 体力, but a move: the night is settled into the field first and
   `last_act` moves, as `moved` does. Returns the save with the basket less those herbs, or a refusal (nothing written) when the field is not his or the
   basket does not hold them. The only way another module touches the basket. */
export function takeHerbs(state, content, ctx, herbs) {
  const t = tableOf(content), w = t ? wordsOf(t, state.lang) : {};
  if (!t || !lingtianOpen(content, state)) return refuse('not-yet', w.not_yet ?? null);
  const now = ctx.now ?? new Date(), field = clone(fieldAt(content, state, t, now).field), need = {};
  for (const { id, age } of herbs) need[seedKey(id, age)] = (need[seedKey(id, age)] ?? 0) + 1;
  for (const [key, n] of Object.entries(need)) if (held(field.basket, key) < n) return refuse('none', w.none ?? null, fromKey(key));
  for (const [key, n] of Object.entries(need)) take(field.basket, key, n);
  return moved(state, content, { ...ctx, now }, field, {}, { free: true });
}
