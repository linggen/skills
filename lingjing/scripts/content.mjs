// Loads a world's authored content and checks it. Pure reads — nothing here
// writes. `node content.mjs lint [world]` prints every problem and exits 1 on
// any; with no world named it lints every world in `worlds/`.
import { afterParts, readThrough, sceneBoards } from './rules/parts.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataDir } from './data-root.mjs';
import { ART_EFFECTS, ELEMENTS, INTENTS, LEAN_IDS } from './duel.js';
import { LOCKABLE, gatesOf, normalizeAnswer, staminaCost, stepOfLayer } from './state.mjs';
import { EFFECTS } from './battle.js';
import { FRAMES, PARTICLES } from './atmos.js';
import { lintCodex } from './codex.js';
import { bookEntries, idsOf } from './book-order.js';
import { holdReached, rankOf, storyAllows } from './rules/cap.mjs';
import { roomWorks } from './rules/gates.mjs';
import { withWorth } from './rules/fantong-roll.mjs';
import { rhythm } from './rhythm.mjs';
import { huiOf, huiOrder } from './rules/hui.mjs';
import { KINDS as WEATHER_KINDS, SEASONS, WINDS } from './rules/weather.mjs';
import { FESTIVAL_IDS } from './calendar.js';
import { storyCellOf, storyCells, historyRows } from './story-cell.mjs';

/* The worlds ship with the skill, one folder each under `worlds/`; the
   folder's name is the world's id and the save's `world`. */
export const WORLDS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../worlds');
export const DEFAULT_WORLD = 'jiuding';

export const worldDir = id => path.join(WORLDS_DIR, id);
export const listWorlds = () => fs.readdirSync(WORLDS_DIR).filter(id => fs.existsSync(path.join(worldDir(id), 'world.json'))).sort();
export const hasWorld = id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id) && fs.existsSync(path.join(worldDir(id), 'world.json'));

/* ── Made worlds: the player's own, laid over a shipped one ── */

/* They live in the skill's data folder (where is data-root.mjs's to say), one folder
   per world, holding only what Ling wrote: the card, the words that differ,
   new creatures, one province of places, the opening scene. Everything
   else — ladder, rewards, herbs, items, riddles, tasks — is the
   base world's. */
export const madeWorldsDir = () => path.join(dataDir(), 'worlds');
export const madeWorldDir = id => path.join(madeWorldsDir(), id);
export const hasMadeWorld = id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id) && fs.existsSync(path.join(madeWorldDir(id), 'world.json'));
export const listMadeWorlds = () => (fs.existsSync(madeWorldsDir()) ? fs.readdirSync(madeWorldsDir()).filter(hasMadeWorld).sort() : []);
export const knownWorld = id => hasWorld(id) || hasMadeWorld(id);
export const allWorlds = () => [...listWorlds(), ...listMadeWorlds()];

/* A world by id — shipped or made; an unknown id throws with the ids that
   exist. */
export function loadWorld(id = DEFAULT_WORLD) {
  if (hasWorld(id)) return loadContent(worldDir(id));
  if (hasMadeWorld(id)) return loadMadeWorld(id);
  throw new Error(`unknown world ${id}; worlds: ${allWorlds().join(', ')}`);
}

function loadMadeWorld(id) {
  const dir = madeWorldDir(id);
  const at = file => readJson(path.join(dir, file));
  const card = at('world.json');
  if (!hasWorld(card.base)) throw new Error(`world ${id} is laid over ${card.base}, which is not shipped`);
  const overlay = {
    dictionary: at('dictionary.json'),
    creatures: at('creatures.json'),
    places: loadPlaces(path.join(dir, 'places')),
    scenes: loadMadeScenes(path.join(dir, 'scenes')),
  };
  return overlayWorld(loadContent(worldDir(card.base)), card, overlay);
}

function loadMadeScenes(root) {
  const scenes = {};
  if (!fs.existsSync(root)) return scenes;
  for (const file of fs.readdirSync(root).filter(f => f.endsWith('.json')).sort()) {
    const scene = readJson(path.join(root, file));
    scenes[scene.id] = scene;
  }
  return scenes;
}

/* The made world as the rules see it: the base's systems, the made world's
   story. Its one chapter is a stub with no spine scenes — the story is the
   opening scene and whatever Ling makes next — so the province opens at
   once and nothing waits. */
/* 零层 (ladder.json `zero`) is left only by a story's rise — the book's 小周天.
   A made world has none of the book's scenes, so its first tier starts at 一层,
   as the base's did before 零层 (2026-10-15). */
const withoutZero = ladder => ({
  ...ladder,
  tiers: ladder.tiers.map(({ zero, _zero, ...t }) => (!zero ? t : { ...t, steps: { zh: t.steps.zh.slice(1), en: t.steps.en.slice(1) }, thresholds: t.thresholds.slice(1) })),
});

export function overlayWorld(base, card, overlay) {
  const pid = card.province.id;
  return {
    ...base,
    world: { ...card, made: true },
    ladder: withoutZero(base.ladder),
    dictionary: {
      ...base.dictionary,
      words: { ...base.dictionary.words, ...(overlay.dictionary.words ?? {}) },
      provinces: { ...base.dictionary.provinces, ...(overlay.dictionary.provinces ?? {}) },
    },
    creatures: { ...base.creatures, creatures: [...base.creatures.creatures, ...(overlay.creatures.creatures ?? []).map(c => ({ ...c, made: true }))] },
    places: overlay.places,
    chapters: { story: { version: 1, id: 'story', province: pid, corridor: false, first_scene: null, title: card.title, scenes: {} } },
    opening: overlay.scenes,
  };
}

/* What the folder holds, from one outline: the card, the words, the new
   creatures, the province, the opening scene. */
export function cardOf(outline, now = new Date()) {
  const { id, base, title, premise, style, sources, province, chapter } = outline;
  return { version: 1, id, base, title, premise, style, sources, province, chapter: chapter ?? null, opening: outline.scene.id, made: true, created: now.toISOString() };
}
export function overlayOf(outline) {
  const pid = outline.province.id;
  return {
    dictionary: { version: 1, words: outline.words ?? {}, provinces: { [pid]: outline.province.name } },
    creatures: { version: 1, creatures: outline.creatures ?? [] },
    places: { [pid]: { version: 1, province: pid, start: outline.start, places: outline.places } },
    scenes: { [outline.scene.id]: outline.scene },
  };
}

/* Who speaks besides the creatures. Ling is the world's voice — narration,
   never a named speaker. */
export const CAST = { yinyue: { zh: '银月', en: 'Yinyue' } };
const SPEAKERS = new Set(['ling', ...Object.keys(CAST)]);
const CARDS = new Set(['codex', 'creature', 'traits', 'map', 'board', 'hexagram', 'gate', 'tribulation', 'item', 'duel', 'treasure']);
const GAME_KINDS = new Set(['duel', 'board']);

/* An exit's game, one shape: `{id, kind, creature?}`; a bare string is a
   board known by its id. */
export const gameOf = exit => (exit?.game == null ? null : typeof exit.game === 'string' ? { id: exit.game, kind: 'board' } : exit.game);
export const ITEM_KINDS = new Set(['pill', 'weapon', 'robe', 'pendant', 'shoes', 'gear', 'artifact', 'treasure', 'key', 'material', 'charm', 'scroll', 'pouch']);
/* What a player wears, each its own slot (items.json `slots`): a 法器 in hand, a 法衣, a 佩, the shoes. */
import { ARM_SLOTS, declareSlots } from './rules/wear.mjs';
export { ARM_SLOTS };
export const WEAR_SLOTS = new Set(['yinyue', 'abode']);
const VALUE_FIELDS = new Set(['name']);
const SETTABLE = { traits: new Set(['v1']) };

/* Every file the rules read. A table's `tupu_only` list (items, creatures, people, a places file) is the 图谱's alone — the book's
   things the game does not hold (scripts/tupu-catalog.js entriesOf reads it) — so it is left out here, the one door: the rules never
   see such a row, never sell, drop, fight or show one (tests/tupu-entries.test.mjs). */
const readJson = file => {
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (doc && typeof doc === 'object' && !Array.isArray(doc)) { delete doc.tupu_only; delete doc._tupu_only; }
  return doc;
};
/* The files the 图鉴 resolves over (scripts/codex.js codexOf): the codex and what it links. */
export const codexFiles = content => ({ codex: content.codex, people: content.people, creatures: content.creatures, items: content.items, arts: content.arts });

export function loadContent(dir = worldDir(DEFAULT_WORLD)) {
  const at = file => readJson(path.join(dir, file));
  // The slots a player wears things in are the world's (items.json `slots`, rules/wear.mjs declareSlots).
  const items = at('items.json');
  declareSlots(items.slots);
  // The story's boards are placed from the levels table (placeStory): the tasks and the scenes as played, what is wrong for the lint.
  const tasks = loadTasks(path.join(dir, 'tasks')), chapters = loadChapters(path.join(dir, 'chapters'));
  const levels = fs.existsSync(path.join(dir, 'levels.json')) ? at('levels.json') : null;
  const story_wrong = placeStory(chapters, levels, tasks.tasks);
  return withBalance({
    dir,
    world: at('world.json'),
    names: at('names.json'),
    ladder: at('ladder.json'),
    traits: at('traits.json'),
    rewards: at('rewards.json'),
    creatures: at('creatures.json'),
    herbs: at('herbs.json'),
    items,
    cards: at('cards.json'),
    arts: at('arts.json'),
    hexagrams: at('hexagrams.json'),
    // 问签 (rules/fortune.mjs, 2026-11-02): the 签 set, its grades' day speed, the 宜 kinds, the 黄历's tables.
    qian: fs.existsSync(path.join(dir, 'qian.json')) ? readJson(path.join(dir, 'qian.json')) : null,
    xinshi: fs.existsSync(path.join(dir, 'xinshi.json')) ? at('xinshi.json') : null,
    riddles: { zh: at('riddles/zh.json'), en: at('riddles/en.json') },
    tasks,
    quests: loadQuests(path.join(dir, 'quests')),
    notices: loadNotices(path.join(dir, 'quests', 'templates.json')),
    // A wall's daily tags (rules/rotation.mjs: 执事堂's east wall), each file's `walls`.
    walls: loadWalls(path.join(dir, 'quests')),
    meets: fs.existsSync(path.join(dir, 'meets.json')) ? readJson(path.join(dir, 'meets.json')) : null,
    lundao: fs.existsSync(path.join(dir, 'lundao.json')) ? readJson(path.join(dir, 'lundao.json')) : null,
    // The small games' registry (games.json, 2026-10-16): each standalone module and its levels.
    games: fs.existsSync(path.join(dir, 'games.json')) ? readJson(path.join(dir, 'games.json')) : null,
    // The levels table (levels.json): a level a row, and where the story plays it — story-cell.mjs storyCellOf is its one reader of
    // a board's place.
    levels,
    // 变着花样 (rules/variety.mjs) and the forms a fight takes, rotated (rules/forms.mjs): one file each.
    variety: fs.existsSync(path.join(dir, 'variety.json')) ? readJson(path.join(dir, 'variety.json')) : null,
    forms: fs.existsSync(path.join(dir, 'forms.json')) ? readJson(path.join(dir, 'forms.json')) : null,
    // 师父传印 (rules/seals.mjs, 2026-11-11): the master's weekly seal, the 印谱's book, mastery's knobs; and the 结印 kit's seal
    // table (levels/jieyin.json), read for the gestures' figures only.
    chuanyin: fs.existsSync(path.join(dir, 'chuanyin.json')) ? readJson(path.join(dir, 'chuanyin.json')) : null,
    handkit: fs.existsSync(path.join(dir, 'levels', 'jieyin.json')) ? readJson(path.join(dir, 'levels', 'jieyin.json')) : null,
    // 秘境探险 (rules/mijing.mjs, 2026-10-28): the nine 重, their rooms, boons and 奇遇.
    mijing: fs.existsSync(path.join(dir, 'mijing.json')) ? readJson(path.join(dir, 'mijing.json')) : null,
    // The pools (pools.json): which levels a 秘境 守关 deal plays at each 重 (rules/mijing.mjs dealCell), which boards the 小游戏抽屉 may
    // deal as practice (rules/drawer-games.mjs practicePairs). One id list a pool; how each draws stays in those rules.
    pools: fs.existsSync(path.join(dir, 'pools.json')) ? readJson(path.join(dir, 'pools.json')) : null,
    // 人间功课 as cultivation (rules/gongke.mjs): a chore's `kind` → its meaning in the book.
    gongke: fs.existsSync(path.join(dir, 'gongke.json')) ? readJson(path.join(dir, 'gongke.json')) : null,
    // AI mini-games (rules/aigames.mjs): 录's animals (二十问's).
    aigames: fs.existsSync(path.join(dir, 'aigames.json')) ? readJson(path.join(dir, 'aigames.json')) : null,
    // The companion's past, given back chapter by chapter (companion.mjs § 她的来处).
    lore: fs.existsSync(path.join(dir, 'companion.json')) ? readJson(path.join(dir, 'companion.json')) : null,
    // 斗法小队 (party.json, cards.md § 5): who stands beside the lead in a fight, by the 回.
    party: fs.existsSync(path.join(dir, 'party.json')) ? readJson(path.join(dir, 'party.json')) : null,
    // The standing people (people.json): a scene line's `who` may be one of them, or a slot.
    people: fs.existsSync(path.join(dir, 'people.json')) ? readJson(path.join(dir, 'people.json')) : null,
    // 图鉴 (scripts/codex.js): one entry per subject, linked to the files above; the book reads the same.
    codex: fs.existsSync(path.join(dir, 'codex.json')) ? readJson(path.join(dir, 'codex.json')) : null,
    // Scrolls a thing can be read as (rules/scrolls.mjs): 《吐纳经》 and its nine layers.
    scrolls: fs.existsSync(path.join(dir, 'scrolls.json')) ? readJson(path.join(dir, 'scrolls.json')) : null,
    // 节日 (design.md § 真实世界): the real calendar's festivals, one entry each (rules/festival.mjs).
    festivals: fs.existsSync(path.join(dir, 'festivals.json')) ? readJson(path.join(dir, 'festivals.json')) : null,
    // 喂饭桶's free play (rules/fantong.mjs): inputs → pools → outputs, the limit, the 方子.
    fantong: fs.existsSync(path.join(dir, 'fantong.json')) ? readJson(path.join(dir, 'fantong.json')) : null,
    // 旁炉 · 炸炉 (rules/panglu.mjs): the 丹房's side furnace he tends himself — herbs in, a batch rolled by his count.
    panglu: fs.existsSync(path.join(dir, 'panglu.json')) ? readJson(path.join(dir, 'panglu.json')) : null,
    // 灵田 (rules/lingtian.mjs): his corner of the 药园 from wm-yaoyuan — when it opens, what he is given, the 年份 names.
    lingtian: fs.existsSync(path.join(dir, 'lingtian.json')) ? readJson(path.join(dir, 'lingtian.json')) : null,
    places: loadPlaces(path.join(dir, 'places')),
    templates: { made: at('templates/made-scene.json'), world: at('templates/made-world.json') },
    dictionary: at('dictionary.json'),
    chapters: playedChapters(chapters, loadBook(path.basename(dir))),
    story_wrong,
    // The book the world is read from (story/<id>/book.json): its 卷 and 回 name the game's parts (rules/hui.mjs).
    book: loadBook(path.basename(dir)),
    // One model for every number (design.md § Pacing and the economy): folded in by withBalance.
    balance: fs.existsSync(path.join(dir, 'balance.json')) ? readJson(path.join(dir, 'balance.json')) : null,
  });
}

/* One model for every number (Hanli, 2026-10-15): balance.json declares the 层 thresholds, the pay
   tables, the fight-to-灵石 rate and the routine's cooldowns, and they land where the rules read
   them — each tier's `thresholds`, rewards `tables` and `xiuwei_to_lingshi`, the ladder's
   `overflow_stretch`, the 饭桶's `limit.cooldown_min` and its `worth`. A world with no
   balance.json keeps its own files' numbers. tools/balance.mjs simulates the players on it. */
export function withBalance(content) {
  const b = content.balance;
  if (!b) return content;
  const ladder = { ...content.ladder, ...(b.overflow_stretch != null ? { overflow_stretch: b.overflow_stretch } : {}),
    tiers: content.ladder.tiers.map(t => (b.layers?.[t.id] ? { ...t, thresholds: [...b.layers[t.id]] } : t)),
    // Each other line's ladder (ladder.json `lines`, rules/lines.mjs): its thresholds from the same `layers`, by its own tier ids.
    ...(content.ladder.lines ? { lines: Object.fromEntries(Object.entries(content.ladder.lines).map(([id, L]) => [id, !L?.tiers ? L
      : { ...L, tiers: L.tiers.map(t => (b.layers?.[t.id] ? { ...t, thresholds: [...b.layers[t.id]] } : t)) }])) } : {}),
    // The breakthrough throw's numbers (balance.json `breakthrough`, from master.breakthrough — batch 2) laid onto ladder.json's
    // (which pills, which elements, the 段's factors).
    ...(b.breakthrough && content.ladder.breakthrough ? { breakthrough: deepLaid(content.ladder.breakthrough, b.breakthrough) } : {}) };
  const rewards = { ...content.rewards, ...(b.pay ? { tables: structuredClone(b.pay) } : {}), ...(b.convert ? { xiuwei_to_lingshi: structuredClone(b.convert) } : {}) };
  // Shop prices (`prices`): every `buy` and `sell` lives here, folded onto its item; a pill's 修为 (`pills`) too.
  const L = b.lingtian ?? null;
  const fold = i => hoursFolded(L, pillFolded(b, b.prices?.[i.id] ? { ...i, ...b.prices[i.id] } : i));
  const items = content.items && (b.prices || b.pills || b.gear || L) ? { ...content.items, items: content.items.items.map(fold) } : content.items;
  // …and its worth (`kailu`: what a thing is worth to the pot, what each grade gives back) with what it knows of each
  // thing — its kind, its `sell` (rules/fantong-roll.mjs withWorth).
  const fantong = withWorth(L && content.fantong?.field ? { ...content.fantong, field: deepLaid(content.fantong.field, L.pot) } : content.fantong, b, items?.items);
  // An errand's 灵石 the book tells (master.economy.told `quests.<id>.grant`, batch 2): paid as written.
  const stones = b.master?.economy?.told ?? {};
  const quests = content.quests ? content.quests.map(q => (q.grant?.wealth > 0 && stones[`quests.${q.id}.grant`] ? { ...q, grant: { ...q.grant, wealth_told: true } } : q)) : content.quests;
  return { ...content, ladder, rewards, fantong, items, quests, chapters: toldFolded(content.chapters, b), ...lingtianFolded(content, L) };
}

/* 灵田's numbers (balance.json `lingtian`, derived from master.lingtian by tools/master.mjs lingtianOf — build step 9): laid on at load, so the
   world files hold no number of the field's own: lingtian.json's table (and its patches' prices and the seeds in hand by index), the
   chore kinds' `spring` (gongke.json), a herb's grow time (items.json `field.hours`, by its 层) and the 饭桶's `field` (fantong.json, laid
   before the worth is read). The 狰's stage rows (cards.json) are written there by tools/numbers.mjs --apply --write and held equal by
   tests/lingtian-balance.test.mjs: the page reads cards.json as it is. */
const hoursFolded = (L, i) => (L && i.field ? { ...i, field: { ...i.field, hours: L.hours[i.field.ceng - 1] } } : i);
function lingtianFolded(content, L) {
  if (!L || !content.lingtian) return {};
  const { first: { seeds_n }, ...table } = L.table, t = deepLaid(content.lingtian, table);
  t.first = { ...t.first, seeds: t.first.seeds.map(s => ({ ...s, n: seeds_n })) };
  t.land = { ...t.land, more: t.land.more.map((row, k) => ({ ...row, ...L.land[k] })) };
  const kinds = Object.fromEntries(Object.entries(content.gongke?.kinds ?? {}).map(([k, v]) => [k, L.spring[k] != null ? { ...v, spring: L.spring[k] } : v]));
  return { lingtian: t, gongke: content.gongke ? { ...content.gongke, kinds } : content.gongke };
}

/* `over` laid onto `base`, object by object (arrays and numbers whole). */
const deepLaid = (base, over) => {
  if (!over || typeof over !== 'object' || Array.isArray(over) || !base || typeof base !== 'object' || Array.isArray(base)) return structuredClone(over);
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = k in base ? deepLaid(base[k], v) : structuredClone(v);
  return out;
};

/* 丹药 (balance.json `pills`, batch 2 — Hanli 2026-11-10: 「丹药, 物品都给一个级别吧, 算数值的时候, 按照这个级别算」): a pill of a
   family (`of`) carries what its family makes of it at its own `level` (tools/master.mjs pillsOf, derived by
   tools/numbers.mjs --apply): a 修为 family's units at R of that level (`units` · `level`, rules/core.mjs amountsOf — never
   where he eats it), a 回春 its heal in a fight, a 回气 its mana; an exception (九转回春丹) both. null for a pill of no family. */
export const pillEffect = (balance, item) => (item?.of != null ? balance?.pills?.effects?.[item.id] ?? null : null);
/* A 阶 outside the ladder that the pills know (balance.json pills `off_ladder`: 仙阶) — no 转, no 纹. */
export const offLadderTier = (content, tier) => Boolean(tier && (content?.balance?.pills?.off_ladder ?? []).includes(tier)
  && !(content.ladder?.tiers ?? []).some(t => t.id === tier));
/* A worn thing's fight points (batch 3, balance.json `gear` from master.fight.gear): its 品 × its slot's per-品 points, a
   pendant's on each root it `wards` — laid on its effect at load (the book declares the class, never a 攻 · 防 · 抗). */
export function gearFolded(b, i) {
  const per = b?.gear?.[i?.kind];
  // A 攻 · 防 · 抗 written by hand on a worn thing is the validator's (tools/numbers.mjs hardErrors): marked, kept as written.
  if (per && ['atk', 'def', 'ward'].some(k => i.effect?.[k] != null)) return { ...i, _hand_fight: true };
  if (!per || !(i.pin > 0)) return i;
  const e = { ...(i.effect ?? {}) };
  if (per.atk) e.atk = per.atk * i.pin;
  if (per.def) e.def = per.def * i.pin;
  if (per.ward && i.wards?.length) e.ward = Object.fromEntries(i.wards.map(el => [el, per.ward * i.pin]));
  return { ...i, effect: e };
}
const pillFolded = (b, i0) => {
  const i = gearFolded(b, i0);
  // A 储物袋's room by its 品 (items.json `pin`; balance.json economy.pouch: base × step^(品−1), batch 2).
  const P = b.economy?.pouch;
  if (i.kind === 'pouch' && i.pin && P) return { ...i, effect: { ...(i.effect ?? {}), pouch: P.base * P.step ** (i.pin - 1) } };
  const e = i.kind === 'pill' ? pillEffect(b, i) : null;
  // Any other thing's 修为 size is paid at its own level too (batch 2): a 息珠, a 龙须草, a 晨练符.
  if (e == null) return i.effect?.units > 0 && i.level ? { ...i, effect: { ...i.effect, level: i.level } } : i;
  const { progress, units, table, fight, ...rest } = i.effect ?? {};
  return { ...i, effect: { ...rest, ...structuredClone(e) } };
};

/* The one 修为 number written by hand (balance.json `play_pay.told`, from master.xiuwei.told — each with its why): an exit
   whose grant says `told: true` pays the master's number for `<scene>/<exit>`, laid on at load (never written in the book). */
export const toldKey = (sceneId, exitId) => `${sceneId}/${exitId}`;
function toldFolded(chapters, b) {
  const told = b.play_pay?.told ?? {}, stones = b.master?.economy?.told ?? {};
  for (const [cid, ch] of Object.entries(chapters ?? {})) for (const sc of Object.values(ch.scenes ?? {})) for (const e of sc.exits ?? []) {
    // A 灵石 number the book tells (master.economy.told, batch 2): paid as written, never capped by its table (core.mjs amountsOf).
    if (e.grant?.wealth > 0 && stones[`chapters.${cid}.scenes.${sc.id}.exits.${e.id}.grant`]) e.grant.wealth_told = true;
    if (!e.grant?.told) continue;
    const v = told[toldKey(sc.id, e.id)];
    if (v?.progress > 0) e.grant.progress = v.progress; else delete e.grant.progress;
  }
  return chapters;
}

/* The chapters as played: each 今 interlude spliced in where it stands
   (spliceInterludes) — one the book holds back (`draft`) is not played at all. */
export function playedChapters(chapters, book) {
  const held = new Set((book?.volumes ?? []).flatMap(v => v.hui ?? []).filter(h => h.draft).flatMap(idsOf));
  for (const ch of Object.values(chapters)) {
    for (const sc of Object.values(ch.scenes)) if (held.has(sc.hui) && /^j/.test(sc.hui)) delete ch.scenes[sc.id];
    spliceInterludes(ch);
  }
  return chapters;
}

/* The novel told in a world (story/index.json's books, the one whose `world`
   is this folder's name), or null — a world with no book names its parts by
   its chapters' own titles. */
export const STORY_DIR = path.resolve(WORLDS_DIR, '../story');
function loadBook(world) {
  const index = path.join(STORY_DIR, 'index.json');
  if (!fs.existsSync(index)) return null;
  for (const id of readJson(index).books ?? []) {
    const file = path.join(STORY_DIR, id, 'book.json');
    const book = fs.existsSync(file) ? readJson(file) : null;
    if (book?.world === world) return book;
  }
  return null;
}

export function loadChapters(root) {
  const chapters = {};
  for (const name of fs.readdirSync(root).sort()) {
    const base = path.join(root, name);
    if (!fs.statSync(base).isDirectory()) continue;
    const chapter = readJson(path.join(base, 'chapter.json'));
    chapter.scenes = {};
    for (const file of fs.readdirSync(path.join(base, 'scenes')).filter(f => f.endsWith('.json')).sort()) {
      const scene = readJson(path.join(base, 'scenes', file));
      chapter.scenes[scene.id] = scene;
    }
    chapters[chapter.id] = chapter;
  }
  // A chapter whose `map` names another (未 · 序's "01-ji") walks that chapter's map: resolved here, once, so every
  // reader of a chapter's map (world.mjs mapOf, the errands, the ink map) sees the one object; `map_of` keeps the name.
  for (const ch of Object.values(chapters)) if (typeof ch.map === 'string') { ch.map_of = ch.map; ch.map = chapters[ch.map_of]?.map ?? null; }
  return chapters;
}

/* 今线 in the game (Hanli, 2026-10-05: 今线进游戏，做成四段可玩的插曲): an
   interlude (a 回 of book.json's `line: "jin"`) is a few scenes of its own,
   played between two 古 films as the book reads. It stands in the chapter of
   the 古 scene it leads into, and its first scene declares it — `before:
   <scene>` — nothing in the 古 scenes names it. Loading splices it in: every
   road into that scene (an exit's `next`, or the chapter's `first_scene`)
   leads into the interlude instead, and the interlude's last exit names the
   scene. A save before the point plays it; a save already past it is never
   pulled back (it reads the interlude in the book). Returns the heads spliced. */
export function spliceInterludes(chapter) {
  const scenes = Object.values(chapter.scenes ?? {}), heads = scenes.filter(sc => typeof sc.before === 'string');
  for (const head of heads) {
    const own = new Set(scenes.filter(sc => sc.hui === head.hui).map(sc => sc.id));
    for (const sc of scenes) {
      if (own.has(sc.id)) continue;
      for (const e of sc.exits ?? []) if (e.next === head.before) e.next = head.id;
    }
    if (chapter.first_scene === head.before) chapter.first_scene = head.id;
  }
  return heads.map(h => h.id);
}

/* The story's small games, placed from the levels table (Hanli 2026-12-09: 「需求是每次调整时代价最小, 尽量动态, 比如我要你在古7
   某处加一个小游戏, 你能只改动图谱表就能加进去」; doc/design.md § The 图谱 — maintenance mode). THE ONE PLACE a board's place in the
   story becomes the scenes' wiring: a row of worlds/<world>/levels.json with `story: {task, scene, at, seq}` puts its task's board
   after paragraph `at` of the scene's whole text (no `at`: after the last; boards at one `at` by `seq`, then none may tie). A cell
   with `cut` is a tombstone: placed nowhere, its task cut (`cut` and its game, as a board taken off the story was always written).
   Derived here, as the files wrote them by hand before (precedent: spliceInterludes):
     - the scene's `show` gains its boards after its own cards, in order; `offers.tasks` is those boards;
     - every exit but a stay waits for the last board (`needs.task`), refused with that task's `refuse` line unless it writes its own;
     - the whole text (`story`, one paragraph list) breaks at the boards: `story` before the first, part k after board k —
       `story_after` one part, or a list of them when two or more (rules/parts.mjs reads that shape);
     - the task plays the row's `game`, and its `deal.lv` is the row's `lv` when the row has one.
   The task's own `refuse` is taken off it here (only its exits carry it, as before). Mutates chapters and tasks; returns what is
   wrong — a scene file that still writes a board (show, offers, story_after or an exit's needs.task), a placed task that writes its
   own game or deal.lv, a cell naming no scene, two cells of one task, a place outside the text — content.lint reports it. */
/* A story cell whose task has no row gets one made here, in default words (Hanli 2026-12-09: 「在古7某处加一个小游戏, 只改动图谱表就能加进去」;
   doc/design.md § The 图谱 step 5): a once-board titled with the level's name, paid 2.5 units, the game's own `how` (none written: the
   game says it), `stars` as the game's other boards have them, and levels.json `defaults.refuse` for the exits. `default_words`
   marks it for tools/tupu.mjs check (待写); writing the task's row in tasks/*.json replaces this one. An id a tombstone holds was
   used once and is never made again. The made task goes through placeStory like any: its game and deal.lv are set below. */
function makeTasks(levels, byTask, tasks, wrong) {
  const rows = levels?.levels ?? [];
  const tombed = new Set(rows.filter(r => r.story?.cut).map(r => r.story.task));
  // The stars the game's other boards in the story have: the one most of them write.
  const starsOf = game => {
    const seen = new Map();
    for (const r of rows) if (r.game === game && r.story?.task && !r.story.cut) { const n = byTask.get(r.story.task)?.stars; if (Number.isFinite(n)) seen.set(n, (seen.get(n) ?? 0) + 1); }
    return [...seen].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  for (const row of rows) {
    const id = row.story?.task;
    if (!id || row.story.cut || byTask.has(id)) continue;
    if (tombed.has(id)) { wrong.push(`levels ${row.id}: task ${id} was cut once and its id is never made again`); continue; }
    const name = row.name ?? { zh: row.level ?? id, en: row.level ?? id };
    const stars = starsOf(row.game);
    const task = { id, kind: 'board', period: 'once', title: name, ...(stars ? { stars } : {}), grant: { table: 'task', units: 2.5 }, ...(levels.defaults?.refuse ? { refuse: levels.defaults.refuse } : {}), default_words: true };
    tasks.push(task);
    byTask.set(id, task);
  }
}
const paragraphs = text => (text ? String(text).split('\n\n') : []);
export function placeStory(chapters, levels, tasks) {
  const wrong = [];
  const scenes = new Map(Object.values(chapters).flatMap(ch => Object.values(ch.scenes ?? {}).map(sc => [sc.id, sc])));
  for (const sc of scenes.values()) {
    if ((sc.show ?? []).some(c => c.card === 'board')) wrong.push(`scene ${sc.id}: writes a board in show (levels.json places boards)`);
    if (sc.offers?.tasks) wrong.push(`scene ${sc.id}: writes offers.tasks (derived from its boards)`);
    if (sc.story_after != null) wrong.push(`scene ${sc.id}: writes story_after (its text is one story; levels.json breaks it)`);
    for (const e of sc.exits ?? []) if (e.needs?.task) wrong.push(`scene ${sc.id}: exit ${e.id} writes needs.task (derived from its boards)`);
  }
  const byTask = new Map(tasks.map(t => [t.id, t]));
  makeTasks(levels, byTask, tasks, wrong);
  const cells = new Map(), tombs = [];
  for (const row of levels?.levels ?? []) {
    const cell = row.story;
    if (!cell?.task) continue;
    if (cell.cut) { tombs.push({ row, cell }); continue; }
    if (cells.has(cell.task)) { wrong.push(`levels ${row.id}: task ${cell.task} is placed by ${cells.get(cell.task).row.id} too`); continue; }
    if (!scenes.has(cell.scene)) { wrong.push(`levels ${row.id}: scene ${cell.scene} is no scene`); continue; }
    if (!byTask.has(cell.task)) { wrong.push(`levels ${row.id}: task ${cell.task} is no task`); continue; }
    cells.set(cell.task, { row, cell });
  }
  // A tombstone whose task no live cell places: the task as a cut board was always written — its game, and `cut` (fitWorld lets an
  // offered one go, Look never draws it; the 游戏厅 keeps the level).
  const tombed = tombs.filter(({ row, cell }) => {
    if (cells.has(cell.task)) return false;
    if (byTask.has(cell.task)) return true;
    wrong.push(`levels ${row.id}: task ${cell.task} is no task`);
    return false;
  });
  const refuses = new Map();
  for (const { row, cell } of [...cells.values(), ...tombed]) {
    const id = cell.task, task = byTask.get(id);
    if ('game' in task || task.deal?.lv != null) wrong.push(`task ${id}: writes its game or deal.lv (levels.json ${row.id} decides)`);
    task.game = row.game;
    if (row.lv != null) task.deal = { ...task.deal, lv: row.lv };
    if (cell.cut) task.cut ??= cell.cut;
    if (task.refuse) refuses.set(id, task.refuse);
    delete task.refuse;
  }
  const bySc = new Map();
  for (const [id, { cell }] of cells) bySc.set(cell.scene, [...(bySc.get(cell.scene) ?? []), { id, cell }]);
  for (const [sid, list] of bySc) {
    const sc = scenes.get(sid), zh = paragraphs(sc.story?.zh), en = paragraphs(sc.story?.en), total = zh.length;
    if (en.length !== total) wrong.push(`scene ${sid}: ${total} paragraphs in zh, ${en.length} in en — a board's place is one paragraph in both`);
    const at = c => c.at ?? total;
    for (const { id, cell } of list) {
      if (cell.at != null && !(Number.isInteger(cell.at) && cell.at >= 1 && cell.at <= total)) wrong.push(`levels: ${id} at ${cell.at} is outside ${sid}'s ${total} paragraphs`);
    }
    list.sort((a, b) => at(a.cell) - at(b.cell) || (a.cell.seq ?? 0) - (b.cell.seq ?? 0));
    for (let k = 1; k < list.length; k++) {
      if (at(list[k].cell) === at(list[k - 1].cell) && (list[k].cell.seq ?? 0) === (list[k - 1].cell.seq ?? 0)) wrong.push(`scene ${sid}: ${list[k - 1].id} and ${list[k].id} share a place — give one a seq`);
    }
    const ids = list.map(x => x.id), cuts = [...list.map(x => Math.min(at(x.cell), total)), total];
    const part = (from, to) => ({ zh: zh.slice(from, to).join('\n\n'), en: en.slice(from, to).join('\n\n') });
    const parts = ids.map((_, k) => part(cuts[k], cuts[k + 1]));
    while (parts.length && !parts.at(-1).zh) parts.pop();
    if (parts.some(p => !p.zh)) wrong.push(`scene ${sid}: two boards before the end with no text between them`);
    if (sc.story) sc.story = part(0, cuts[0]);
    if (parts.length === 1) sc.story_after = parts[0];
    else if (parts.length > 1) sc.story_after = parts;
    sc.show = [...(sc.show ?? []), ...ids.map(id => ({ card: 'board', id }))];
    sc.offers = { ...sc.offers, tasks: ids };
    // the exit's refusal: its last board's, else a cut board's of this scene (a slot that left the story, tools/story-ladder.mjs,
    // hands its line to the board now last)
    const last = ids.at(-1), refuse = refuses.get(last) ?? tombed.filter(({ cell }) => cell.scene === sid).map(({ cell }) => refuses.get(cell.task)).find(Boolean);
    for (const e of sc.exits ?? []) {
      if (e.stay) continue;
      e.needs = { task: last, ...e.needs };
      if (!e.refuse && refuse) e.refuse = refuse;
    }
  }
  return wrong;
}

/* 差事, one file per province (design.md § 差事). They are DATA: Ling writes
   the giver's words around them and never invents the terms or the reward. */
/* The tasks, one file per part of the book (2026-10-15, the per-回 plan: `tasks/world.json`
   holds the world's own, `tasks/h08.json` 古六's boards, and so on): read world.json first, the
   rest in name order, into the one list every reader knows (`content.tasks.tasks`). An id is
   unique across the files (lint). */
function loadTasks(root) {
  const names = fs.readdirSync(root).filter(f => f.endsWith('.json')).sort((a, b) => (a === 'world.json' ? -1 : b === 'world.json' ? 1 : a.localeCompare(b)));
  const docs = names.map(f => readJson(path.join(root, f)));
  return { version: docs[0]?.version ?? 1, _about: docs[0]?._about, tasks: docs.flatMap(d => d.tasks ?? []) };
}

function loadQuests(root) {
  const out = [];
  if (!fs.existsSync(root)) return out;
  for (const file of fs.readdirSync(root).filter(f => f.endsWith('.json')).sort()) {
    const doc = readJson(path.join(root, file));
    for (const q of doc.quests ?? []) out.push({ ...q, province: doc.province });
  }
  return out;
}

/* A wall's daily tags (rules/rotation.mjs): every quests file's `walls`, each with its file's province. */
function loadWalls(root) {
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root).filter(f => f.endsWith('.json')).sort()
    .flatMap(file => { const doc = readJson(path.join(root, file)); return (doc.walls ?? []).map(w => ({ ...w, province: doc.province })); });
}

/* 榜文: the templates a market's daily 差事 is made from. A world without
   the file posts none. */
function loadNotices(file) {
  return fs.existsSync(file) ? readJson(file).templates ?? [] : [];
}

/* The places of a province, one file each: { 徐: { province, start, places } }. */
function loadPlaces(root) {
  const places = {};
  if (!fs.existsSync(root)) return places;
  for (const file of fs.readdirSync(root).filter(f => f.endsWith('.json')).sort()) {
    const doc = readJson(path.join(root, file));
    places[doc.province] = doc;
  }
  return places;
}

/* ── Made worlds: the lint ── */

export const WORLD = { max_bytes: 16000, places: [4, 8], cast: [1, 8], new_creatures: 4 };
const ID = /^[a-z0-9-]+$/;
const pair = v => Boolean(v?.zh && v?.en);

/* A world Ling wrote, checked the way authored ones are and as a made
   thing: a shipped base, a province of its own, roads that come back,
   creatures from the bestiary or new with a root, an opening scene in the
   made shape, no novel's names. Returns the problems; none means playable. */
export function lintMadeWorld(outline, base) {
  const problems = [];
  const bad = (where, msg) => problems.push(`${where}: ${msg}`);
  if (!outline || typeof outline !== 'object') return ['not a world'];
  lintWorldCard(outline, base, bad);
  lintWorldProvince(outline, base, bad);
  lintWorldCast(outline, base, bad);
  lintWorldWords(outline, base, bad);
  if (!outline.scene || typeof outline.scene !== 'object') bad('scene', 'needs an opening scene');
  refusedNames(outline, base, 'world', bad);
  bilingual({ ...outline, scene: undefined }, 'world', bad);
  if (problems.length) return problems;
  const merged = overlayWorld(base, cardOf(outline), overlayOf(outline));
  const ids = { creatures: new Set(merged.creatures.creatures.map(c => c.id)), items: new Set(base.items.items.map(i => i.id)), tasks: new Set() };
  lintPlaces({ ...merged, chapters: { story: { scenes: { [outline.scene.id]: outline.scene } } } }, ids, bad);
  for (const p of lintMade(outline.scene, {}, merged)) problems.push(p);
  return problems;
}

function lintWorldCard(o, base, bad) {
  if (!ID.test(o.id ?? '')) bad('world', 'id must be lowercase letters, digits and dashes');
  else if (hasWorld(o.id)) bad('world', `${o.id} is a shipped world`);
  if (o.base !== base.world.id) bad('world', `base must be ${base.world.id}`);
  if (JSON.stringify(o).length > WORLD.max_bytes) bad('world', `over ${WORLD.max_bytes} bytes`);
  for (const k of ['title', 'premise', 'style']) if (!pair(o[k])) bad('world', `${k} needs zh and en`);
  if (!Array.isArray(o.sources) || !o.sources.length) bad('world', 'needs sources — the heritage it draws on');
}

function lintWorldProvince(o, base, bad) {
  const pid = o.province?.id;
  if (!ID.test(pid ?? '')) bad('province', 'id must be lowercase letters, digits and dashes');
  else if (base.dictionary.provinces[pid]) bad('province', `${pid} is a province of ${base.world.id}`);
  if (!pair(o.province?.name)) bad('province', 'name needs zh and en');
  const places = Array.isArray(o.places) ? o.places : [];
  if (places.length < WORLD.places[0] || places.length > WORLD.places[1]) bad('places', `needs ${WORLD.places[0]} to ${WORLD.places[1]} places`);
  if (!o.start) bad('places', 'needs a start');
  for (const p of places) if (!ID.test(p?.id ?? '')) bad(`place ${p?.id ?? '?'}`, 'id must be lowercase letters, digits and dashes');
}

function lintWorldCast(o, base, bad) {
  const baseIds = new Set(base.creatures.creatures.map(c => c.id));
  const news = Array.isArray(o.creatures) ? o.creatures : [];
  const cast = Array.isArray(o.cast) ? o.cast : [];
  if (news.length > WORLD.new_creatures) bad('creatures', `at most ${WORLD.new_creatures} new creatures`);
  if (cast.length + news.length < WORLD.cast[0]) bad('cast', 'needs at least one creature');
  if (cast.length + news.length > WORLD.cast[1]) bad('cast', `at most ${WORLD.cast[1]} creatures in all`);
  for (const id of cast) if (!baseIds.has(id)) bad('cast', `${id} is not in the bestiary`);
  const seen = new Set();
  for (const c of news) {
    lintNewCreature(c, base, seen, bad);
    seen.add(c?.id);
  }
}

/* One creature Ling made: an id of its own, a root, its words — the
   player's language at least, as for a made scene — and no art yet. */
export function lintNewCreature(c, content, taken, bad) {
  const at = `creature ${c?.id ?? '?'}`;
  if (!c || typeof c !== 'object') { bad(at, 'not a creature'); return; }
  if (!ID.test(c.id ?? '')) bad(at, 'id must be lowercase letters, digits and dashes');
  else if (content.creatures.creatures.some(x => x.id === c.id) || taken.has(c.id)) bad(at, 'id already taken');
  else if (c.id === 'map') bad(at, 'map names the world\'s map, not a creature');
  if (!content.traits.elements[c.root]) bad(at, `needs a root the traits know, not ${c.root}`);
  for (const k of ['name', 'quote', 'look']) if (!c[k]?.zh && !c[k]?.en) bad(at, `${k} needs zh or en`);
  if (c.art) bad(at, 'art is drawn later, never written');
  if (c.name?.zh) lintPinyin(c, bad, false);
}

/* Words a model hands over bare — "Nixuan" for a name — are one language's
   words: a Han string is zh, anything else en. Applied to the fields that
   are {zh, en} pairs before the lint, so the lint judges the meaning. */
export function pairsOf(thing, fields) {
  if (!thing || typeof thing !== 'object') return thing;
  const out = { ...thing };
  for (const k of fields) {
    if (typeof out[k] !== 'string') continue;
    out[k] = /\p{Script=Han}/u.test(out[k]) ? { zh: out[k] } : { en: out[k] };
  }
  return out;
}

/* ── Amending a made world in play ── */

/* A creature added to the world in play, and the place it haunts. Checked
   like one written at the outset: the count, the id, the root, the words,
   the names; the place must be the world's and stand empty. */
export function lintAmendCreature(creature, at, content) {
  const problems = [];
  const bad = (where, msg) => problems.push(`${where}: ${msg}`);
  const made = content.creatures.creatures.filter(c => c.made);
  if (made.length >= WORLD.new_creatures) bad('creatures', `at most ${WORLD.new_creatures} new creatures`);
  lintNewCreature(creature, content, new Set(), bad);
  refusedNames(creature, content, `creature ${creature?.id ?? '?'}`, bad);
  if (at != null) {
    const place = ownPlaces(content).find(p => p.id === at);
    if (!place) bad('at', `${at} is not a place of this world`);
    else if (place.has?.creature) bad('at', `${at} already has ${place.has.creature}`);
  }
  return problems;
}

/* A place added to the world in play: its own id, a tier on the ladder, a
   line in both languages, roads to places that exist (the rules lay the
   road back), and the map still whole. */
export function lintAmendPlace(place, content) {
  const problems = [];
  const bad = (where, msg) => problems.push(`${where}: ${msg}`);
  const at = `place ${place?.id ?? '?'}`;
  if (!place || typeof place !== 'object') return ['not a place'];
  const places = ownPlaces(content);
  if (places.length >= WORLD.places[1]) bad('places', `at most ${WORLD.places[1]} places`);
  if (!ID.test(place.id ?? '')) bad(at, 'id must be lowercase letters, digits and dashes');
  else if (places.some(p => p.id === place.id)) bad(at, 'id already taken');
  if (!pair(place.name)) bad(at, 'name needs zh and en');
  if (!Array.isArray(place.roads) || !place.roads.length) bad(at, 'needs at least one road');
  for (const r of place.roads ?? []) if (!places.some(p => p.id === r)) bad(at, `road to ${r}, which is not a place of this world`);
  refusedNames(place, content, at, bad);
  if (problems.length) return problems;
  const pid = content.world.province.id;
  const doc = content.places[pid];
  const withRoads = doc.places.map(p => (place.roads.includes(p.id) ? { ...p, roads: [...new Set([...p.roads, place.id])] } : p));
  const ids = { creatures: new Set(content.creatures.creatures.map(c => c.id)), items: new Set(content.items.items.map(i => i.id)), tasks: new Set() };
  lintPlaces({ ...content, places: { [pid]: { ...doc, places: [...withRoads, place] } }, chapters: { story: { scenes: {} } } }, ids, bad);
  return problems;
}

/* The made world's own places — the one province it has. */
export const ownPlaces = content => content.places[content.world.province?.id]?.places ?? [];

/* Words a world renames: only ids the base has, each in both languages. */
function lintWorldWords(o, base, bad) {
  for (const [id, w] of Object.entries(o.words ?? {})) {
    if (!base.dictionary.words[id]) bad(`word ${id}`, 'is not an id the harness has');
    if (!pair(w)) bad(`word ${id}`, 'needs zh and en');
  }
}

/* ── Made scenes ── */

export const MADE = { chapter: 'made', max_scenes: 10, max_bytes: 3000, max_exits: 4, max_buttons: 3, tables: ['branch'] };
const MADE_FORBIDDEN = ['set', 'value', 'key', 'game'];
/* A made grant is progress and wealth from an allowed table, nothing more:
   an item, a beast, a card or an art named by the model would be a gift the
   model gave itself (review, 2026-09-24 — a well that handed out 息壤 and 应龙). */
export const MADE_GRANT = new Set(['table', 'progress', 'units', 'wealth']); // (`wealth_told` is laid on at load, never a made scene's)

/* A scene Ling wrote, checked the way authored ones are — against the
   player's other made scenes as its chapter — plus what a made scene may
   not do. Returns the problems; none means playable. */
export function lintMade(scene, madeScenes, content) {
  const problems = [];
  const bad = (where, msg) => problems.push(`${where}: ${msg}`);
  const where = `scene ${scene?.id ?? '?'}`;
  if (!scene || typeof scene !== 'object') return ['not a scene'];
  if (typeof scene.id !== 'string' || !scene.id.startsWith('made-')) bad(where, 'id must start with made-');
  if (JSON.stringify(scene).length > MADE.max_bytes) bad(where, `over ${MADE.max_bytes} bytes`);
  if (!Array.isArray(scene.exits) || scene.exits.length < 1 || scene.exits.length > MADE.max_exits) bad(where, `needs 1 to ${MADE.max_exits} exits`);
  if ((scene.buttons ?? []).length > MADE.max_buttons) bad(where, `at most ${MADE.max_buttons} buttons`);
  if (scene.offers) bad(where, 'a made scene offers no tasks');
  for (const [k, v] of Object.entries({ place: scene.place, setup: scene.setup })) {
    if (!v?.zh && !v?.en) bad(where, `${k} needs zh or en`);
  }
  for (const exit of scene.exits ?? []) {
    for (const f of MADE_FORBIDDEN) if (exit[f] != null) bad(`${where} exit ${exit.id}`, `may not use ${f}`);
    if (exit.grant && !MADE.tables.includes(exit.grant.table)) bad(`${where} exit ${exit.id}`, `grant only from ${MADE.tables.join(', ')}`);
    for (const k of Object.keys(exit.grant ?? {})) if (!MADE_GRANT.has(k)) bad(`${where} exit ${exit.id}`, `a grant may not give ${k} — progress and wealth only`);
    // A size is units × R where it lands (rules/playpay.mjs): a made one no bigger than its table's cap at 练气一层 (R's base).
    const R1 = content.balance?.play_pay?.xiuwei?.rate?.base ?? 2, capU = (content.rewards.tables[exit.grant?.table]?.progress ?? 0) / R1;
    if (exit.grant?.units != null && !(exit.grant.units >= 0 && exit.grant.units <= capU)) bad(`${where} exit ${exit.id}`, `units ${exit.grant.units}: a size from 0 to ${capU} (the ${exit.grant.table} table's cap)`);
    if (exit.ends != null && exit.ends !== MADE.chapter) bad(`${where} exit ${exit.id}`, 'ends must be "made"');
  }
  refusedNames(scene, content, where, bad);
  if (problems.length) return problems;
  const ids = {
    creatures: new Set(content.creatures.creatures.map(c => c.id)),
    items: new Set(content.items.items.map(i => i.id)),
    tasks: new Set(),
  };
  const chapter = { id: MADE.chapter, scenes: { ...madeScenes, [scene.id]: scene } };
  lintScene({ ...scene, chapter: MADE.chapter }, chapter, content, ids, bad);
  return problems;
}

/* ── Lint ── */

/* Warnings: what the lint lets through for now and lists — the rhythm of a
   chapter's main line (rhythm.mjs: the book read between two play beats). */
export { RHYTHM_CAP } from './rhythm.mjs';
export const warnings = (content, opts = {}) => rhythm(content, opts);

/* A board's pay is its played row's mechanic (rules/playpay.mjs playedRow; live 2026-11-02: `cliff-shangya` paid as the
   打地鼠 its game had been replaced from). A story board's game is its cell's. Off the story, rows that share a task in different mechanics are refused, but for the ones it
   no longer plays (`replaced`, `cut`) and the games its `alt` plays on another device; and the task's own `game` must be
   a live row of its own, so the pay never falls back to the first row by task. */
/* A live row of games.json that says nothing its story cell and its task do not (the 图谱's step 4: such rows were deleted): it
   names a task its cell places on this game, holds no levels, and every field is the task's (`name` its title, `how` its how,
   `data` its cell's `lv` / `level` or its deal's `chat`), its game's `mechanic`, 3 stars, or a note. A game's door is none: a game
   whose every row names a task opens on its first. */
function pointerRow(content, g, tasks) {
  if (!g.task || g.levels || g.replaced || g.cut || g.test) return false;
  const cell = storyCellOf(content, g.task), t = tasks.get(g.task), rows = content.games?.games ?? [];
  if (!cell || cell.story.cut || cell.game !== g.id || !rows.some(x => x.id === g.id && !x.task)) return false;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), own = rows.find(x => x.id === g.id && !x.task);
  const data = (v) => Object.entries(v).every(([k, x]) => (k === 'lv' && x === cell.lv) || (k === 'level' && x === cell.level) || (k === 'chat' && x === t?.deal?.chat));
  const said = { stars: v => v === 3, mechanic: v => v === own.mechanic, name: v => same(v, t?.title), how: v => same(v, t?.how), data };
  return Object.entries(g).every(([k, v]) => k === 'id' || k === 'task' || k.startsWith('_') || Boolean(said[k]?.(v)));
}
function lintPlayedRows(content, bad) {
  const rows = content.games?.games ?? [], tasks = new Map(content.tasks.tasks.map(t => [t.id, t]));
  // A story board plays the game its cell names (story-cell.mjs): that game needs a live row; the rows naming the task say nothing.
  const live = new Set(rows.filter(g => !g.replaced && !g.cut).map(g => g.id));
  for (const cell of storyCells(content)) if (!live.has(cell.game)) bad(`levels ${cell.id}`, `places ${cell.story.task} as ${cell.game}, which has no live row in games.json`);
  // games.json's `games` holds what plays now, its `history` what the story replaced or cut (story-cell.mjs historyRows), never mixed
  for (const g of rows) if (g.replaced || g.cut) bad(`games ${g.id}/${g.task ?? '-'}`, 'is replaced or cut: it belongs in games.json `history`');
  for (const g of historyRows(content.games)) if (!g.replaced && !g.cut) bad(`history ${g.id}/${g.task ?? '-'}`, 'plays now (no `replaced`, no `cut`): it belongs in games.json `games`');
  // …and a live row never says where the story plays it (the 图谱's step 4): no `scene`, no `hui` — history keeps its own.
  for (const g of rows) for (const k of ['scene', 'hui']) if (k in g && !g.replaced && !g.cut) bad(`games ${g.id}/${g.task ?? '-'}`, `writes its ${k} (the levels table's cell places a board: scripts/story-cell.mjs)`);
  // …nor a `realm` (the levels table writes a story level's), nor is it a row that only points at its cell: a story board the
  // cell places is a chip of its game without one (arcade-catalog.js gameTiles) — a row naming it carries what the task does not.
  for (const g of rows) if ('realm' in g) bad(`games ${g.id}/${g.task ?? '-'}`, 'writes its realm (the levels table holds a story level\'s: levels.json `realm`)');
  for (const g of rows) if (pointerRow(content, g, tasks)) bad(`games ${g.id}/${g.task}`, 'only points at its cell (levels.json places it, named by its task): delete the row');
  const by = new Map();
  for (const g of rows) if (g.task && !g.replaced && !g.cut && !storyCellOf(content, g.task)) by.set(g.task, [...(by.get(g.task) ?? []), g]);
  for (const [id, live] of by) {
    const t = tasks.get(id), alts = new Set((t?.alt ?? []).map(a => a.game));
    const own = live.filter(g => !alts.has(g.id) || g.id === t?.game);
    if (new Set(own.map(g => g.mechanic)).size > 1) bad(`games ${id}`, `rows of different mechanics share the task: ${own.map(g => `${g.id} (${g.mechanic})`).join(', ')} — mark the old one \`replaced\`, or make it the task's \`alt\``);
    if (t?.game && live.length && !live.some(g => g.id === t.game)) bad(`games ${id}`, `the task plays ${t.game}, but no live row of it names the task`);
  }
}

/* ── Levels (batch 3, Hanli 2026-11-10: 卷一's maps are L1–12; a place sits inside its map's band; the beasts and things on a
   map fall inside it — out of band says why) ──
   A map (a chapter's `map.levels`) with no band (卷二 onwards: not built; 卷二's band starts at 13, decided 2026-11-13 — status.md § The numbers system) is skipped and listed. Returns
   { errors: [{where, say}], skipped: [chapter ids], checked: n }. A reason is `levels_why` on the thing out of band (a pool entry,
   a creature, an item, a place). */
const within = (inner, outer) => Array.isArray(inner) && Array.isArray(outer) && inner[0] >= outer[0] && inner[1] <= outer[1];
const meets = (a, b) => Array.isArray(a) && Array.isArray(b) && a[0] <= b[1] && b[0] <= a[1];
const band = b => Array.isArray(b) && b.length === 2 && Number.isInteger(b[0]) && Number.isInteger(b[1]) && b[0] >= 1 && b[0] <= b[1] && b[1] <= 81;
const why = x => typeof x?.levels_why === 'string' && x.levels_why.trim().length > 10;
export function levelLint(content) {
  const errors = [], skipped = [], err = (where, say) => errors.push({ where, say });
  const places = Object.values(content.places ?? {}).flatMap(f => (f.places ?? []).map(p => ({ ...p, _pools: f.pools ?? {} })));
  const placeById = Object.fromEntries(places.map(p => [p.id, p]));
  const creature = id => content.creatures.creatures.find(c => c.id === id);
  const itemOf = id => content.items.items.find(i => i.id === id);
  const mapsOf = {}; // place id → the bands of the banded maps it is on
  let checked = 0;
  for (const ch of Object.values(content.chapters ?? {})) {
    const m = ch.map, b = m?.levels;
    if (b == null) { skipped.push(ch.id); continue; }
    if (!band(b)) { err(`chapter ${ch.id} map.levels`, `not a band of 1–81 (${JSON.stringify(b)})`); continue; }
    for (const id of m.places ?? []) (mapsOf[id] ??= []).push([ch.id, b]);
    // Its story fights stand at a level of the map (零层's at 0, outside the 81).
    for (const sc of Object.values(ch.scenes ?? {})) for (const e of sc.exits ?? []) {
      if (e.game?.kind !== 'duel') continue;
      const L = e.game.foe?.level;
      if (L == null) err(`scene ${sc.id}/${e.id}`, 'a story fight on a banded map stands at a declared level (`foe.level`; 0 at 零层)');
      else if (L !== 0 && !(L >= b[0] && L <= b[1])) err(`scene ${sc.id}/${e.id}`, `level ${L} outside its map's band ${b.join('–')}`);
      checked += 1;
    }
  }
  // The level a 回 opens at: the cap of the 回 before it (ladder.json caps.hui, in book order) — where a pool entry's `from` lets a
  // beast in at the earliest.
  const caps = Object.entries(content.ladder?.caps?.hui ?? {}).filter(([k]) => /^h\d/.test(k));
  const capLevel = c => { const t = content.ladder.tiers.find(x => x.id === c.tier); return t ? content.ladder.tiers.indexOf(t) * 9 + c.layer : 0; };
  const huiFloor = h => { const i = caps.findIndex(([k]) => k === h); return i > 0 ? Math.max(1, capLevel(caps[i - 1][1])) : 1; };
  const juan1 = Object.values(content.chapters ?? {}).find(ch => ch.map?.levels)?.map.levels;
  // Every banded place: on a banded map, or inside one (沉鼎秘境's rooms, reached through 石门) — linted against 卷一's band.
  for (const p of places.filter(x => x.levels != null)) if (!mapsOf[p.id] && juan1) mapsOf[p.id] = [['卷一', juan1]];
  for (const [id, maps] of Object.entries(mapsOf)) {
    const p = placeById[id];
    if (!p) continue;
    checked += 1;
    if (!band(p.levels)) { err(`place ${id}`, `on a banded map (${maps.map(m => m[0]).join(', ')}) with no band of its own (\`levels\`)`); continue; }
    for (const [cid, b] of maps) if (!within(p.levels, b) && !why(p)) err(`place ${id}`, `band ${p.levels.join('–')} outside map ${cid}'s ${b.join('–')}`);
    const outer = maps[0][1];
    // A beast listed here: made for the levels it meets him at (its `levels` meet the place's band), and inside the map's.
    const listed = [...(p.has?.pool ? p._pools[p.has.pool]?.beasts ?? [] : []), ...(p.has?.creature ? [{ creature: p.has.creature }] : [])];
    for (const e of listed) {
      const c = creature(e.creature);
      checked += 1;
      if (!c) continue;
      if (!band(c.levels)) { if (!why(e) && !why(c)) err(`place ${id} · ${e.creature}`, 'a beast on a banded map with no levels (creatures.json `levels`)'); continue; }
      // Made for the lowest level it can be met at here: the place's floor, or its entry's 回 (`from`) if that opens later.
      const floor = Math.max(p.levels[0], e.from ? huiFloor(e.from) : 1);
      if (!(c.levels[0] <= floor && c.levels[1] >= p.levels[1]) && !why(e) && !why(c)) err(`place ${id} · ${e.creature}`, `made for ${c.levels.join('–')}, met here from ${floor} to ${p.levels[1]}`);
      if (!within(c.levels, outer) && !why(e) && !why(c)) err(`place ${id} · ${e.creature}`, `made for ${c.levels.join('–')}, outside the map's ${outer.join('–')}`);
    }
    // A thing sold here: of a level the map holds, and not above the place's.
    for (const g of p.has?.shop?.goods ?? []) {
      const i = itemOf(g);
      checked += 1;
      if (i && !(i.level >= outer[0] && i.level <= Math.min(outer[1], p.levels[1])) && !why(i)) err(`place ${id} · shop ${g}`, `a level-${i.level} thing in a place of ${p.levels.join('–')} (map ${outer.join('–')})`);
    }
  }
  // A 秘境 重 is a place: its band inside 卷一's maps (the run opens from 沉鼎秘境's door), its beasts made for it.
  for (const t of content.mijing?.tiers ?? []) {
    if (t.levels == null) { skipped.push(`mijing:${t.id}`); continue; }
    checked += 1;
    if (!band(t.levels) || (juan1 && !within(t.levels, juan1))) { err(`mijing ${t.id}`, `band ${JSON.stringify(t.levels)} not inside 卷一's ${juan1?.join('–')}`); continue; }
    for (const e of [...(t.beasts ?? []), ...(t.xiong ?? []), ...(t.boss ? [t.boss] : [])]) {
      const c = creature(e.creature);
      checked += 1;
      if (!c) continue;
      if (!band(c.levels) || !within(t.levels, [c.levels[0], Math.max(c.levels[1], t.levels[1])]) || c.levels[1] < t.levels[1]) { if (!why(e) && !why(c)) err(`mijing ${t.id} · ${e.creature}`, `made for ${c.levels?.join('–') ?? 'no levels'}, met in the 重 from ${t.levels.join('–')}`); }
    }
  }
  return { errors, skipped, checked };
}

export function lint(content) {
  const problems = [];
  const bad = (where, msg) => problems.push(`${where}: ${msg}`);
  const ids = {
    creatures: new Set(content.creatures.creatures.map(c => c.id)),
    items: new Set(content.items.items.map(i => i.id)),
    tasks: new Set(content.tasks.tasks.map(t => t.id)),
  };
  lintWorld(content.world, bad);
  const questions = content.xinshi?.questions ?? [], seenQuestions = new Set();
  for (const q of questions) {
    if (!q.id || seenQuestions.has(q.id)) bad('xinshi', 'missing or duplicate id');
    seenQuestions.add(q.id);
    if (!q.question?.zh?.trim() || !q.question?.en?.trim()) bad(`xinshi ${q.id}`, 'question needs zh and en');
    if (!['life', 'story', 'choice'].includes(q.kind)) bad(`xinshi ${q.id}`, 'kind must be life, story or choice');
    if (q.kind === 'story' && (!q.after || !Object.values(content.chapters).some(ch => ch.scenes?.[q.after]))) bad(`xinshi ${q.id}`, 'story gate must name a scene');
    if (q.kind === 'life' && q.after) bad(`xinshi ${q.id}`, 'life question has a story gate');
    // A choice's question (D-1): asked first after a 差事's fork path set its mark (rules/xinshi.mjs) — about that choice, nothing else.
    if (q.kind === 'choice' && !(content.quests ?? []).some(x => (x.fork?.paths ?? []).some(p => p.mark === q.after_mark))) bad(`xinshi ${q.id}`, 'a choice\'s question names the mark of a fork path (after_mark)');
    if (q.kind !== 'choice' && q.after_mark != null) bad(`xinshi ${q.id}`, 'only a choice\'s question waits on a mark');
  }
  for (const say of content.story_wrong ?? []) bad('placeStory', say);
  lintItems(content, bad);
  for (const e of authoredXiuwei(content)) bad(e.where, e.say);
  for (const e of authoredStones(content)) bad(e.where, e.say);
  lintGongke(content, bad);
  lintFrom(content, bad);
  lintArts(content, bad);
  lintPlayedRows(content, bad);
  bilingual(content, 'content', bad);
  for (const [part, node] of Object.entries(content)) {
    if (!['dir', 'world', 'names', 'story_wrong'].includes(part)) refusedNames(node, content, part, bad);
  }
  lintLadder(content.ladder, bad);
  lintBreakthrough(content, bad);
  lintCaps(content, bad);
  lintCreatures(content, bad);
  lintRiddles(content.riddles, bad);
  lintBook(content, bad);
  lintFate(content, bad);
  lintQian(content, bad);
  for (const task of content.tasks.tasks) lintTask(task, content, ids, bad);
  lintForms(content, bad);
  for (const id of doubled(content.tasks.tasks.map(t => t.id))) bad(`task ${id}`, 'is defined twice (tasks/*.json ids are one namespace)');
  for (const chapter of Object.values(content.chapters)) lintChapter(chapter, content, ids, bad);
  lintQuests(content, ids, bad);
  lintNotices(content, bad);
  lintWalls(content, ids, bad);
  lintMeets(content, ids, bad);
  lintPlaces(content, ids, bad);
  for (const e of levelLint(content).errors) bad(e.where, e.say);
  lintAtlas(content, bad);
  lintLore(content, bad);
  lintPeople(content, bad);
  lintFestivals(content, bad);
  lintWeather(content, bad);
  lintJuan(content, bad);
  if (content.codex) for (const p of lintCodex(codexFiles(content), f => fs.existsSync(path.join(content.dir, f)))) bad('codex', p);
  // A codex entry's first scene is a scene of this world.
  const sceneIds = new Set(Object.values(content.chapters).flatMap(ch => Object.keys(ch.scenes ?? {})));
  for (const [id, e] of Object.entries(content.codex?.entries ?? {})) if (e.first?.scene && !sceneIds.has(e.first.scene)) bad('codex', `${id}: first scene ${e.first.scene} is not a scene`);
  return problems;
}

/* 卷 (world.mjs juanOpen, ofJuan): a `juan` is a 卷 number from 1, on a
   creature, an item, a seed, an errand or a find alike — and a thing of 卷一
   names nothing of a later 卷: a haunt's beast, a pool's, a shop's goods, an
   errand's beast or grant. */
function lintJuan(content, bad) {
  const ok = n => n == null || (Number.isInteger(n) && n >= 1);
  const of = (list, id) => list.find(x => x.id === id)?.juan ?? 1;
  const things = [
    ...content.creatures.creatures.map(x => [`creature ${x.id}`, x]),
    ...content.items.items.map(x => [`item ${x.id}`, x]),
    ...(content.quests ?? []).map(x => [`quest ${x.id}`, x]),
    ...Object.entries(content.meets?.finds ?? {}).flatMap(([p, l]) => l.map((x, n) => [`find ${p} ${n}`, x])),
  ];
  for (const [where, x] of things) if (!ok(x.juan)) bad(where, `juan ${x.juan} is not a 卷 number`);
  const beasts = content.creatures.creatures, goods = content.items.items;
  for (const q of content.quests ?? []) {
    const j = q.juan ?? 1;
    // A fork's paths are the quest's too (rules/errands.mjs errandNow).
    const paths = q.fork?.paths ?? [];
    for (const n of [...(q.need ?? []), ...paths.flatMap(p => p.need ?? [])]) if (n.creature && of(beasts, n.creature) > j) bad(`quest ${q.id}`, `asks for ${n.creature}, of a later 卷`);
    for (const g of [q.grant, ...paths.map(p => p.grant)]) if (g?.item && of(goods, g.item) > j) bad(`quest ${q.id}`, `pays ${g.item}, of a later 卷`);
  }
}

/* festivals.json: every festival the calendar names has one entry and no
   other; each has its line, task, gift and her words in both languages
   (bilingual checks the pairs), dressing the page can draw, and a gift no
   bigger than a task's pay — a festival is a treat, not a farm. */
export { FESTIVAL_IDS };
function lintFestivals(content, bad) {
  const list = content.festivals?.festivals;
  if (!list) return;
  const seen = new Set();
  for (const f of list) {
    const where = `festival ${f.id}`;
    if (!FESTIVAL_IDS.includes(f.id)) bad(where, 'is not a festival the calendar knows');
    if (seen.has(f.id)) bad(where, 'twice');
    seen.add(f.id);
    for (const key of ['name', 'line', 'her']) if (!pair(f[key])) bad(where, `${key} needs zh and en`);
    if (!pair(f.task?.label) || !pair(f.task?.what)) bad(where, 'the task needs its label and what, zh and en');
    // Its 灵石 a size (`ls`, minutes of income × I where he stands — batch 2), no more than a task's.
    if (!pair(f.gift?.line) || !(f.gift?.ls > 0)) bad(where, 'the gift needs a line and some 灵石 (ls, minutes of income)');
    else if (f.gift.ls > content.rewards.tables.task.ls) bad(where, `gift ${f.gift.ls} is over a task's ${content.rewards.tables.task.ls}`);
    if (f.dressing?.frame != null && !FRAMES.includes(f.dressing.frame)) bad(where, `unknown frame ${f.dressing.frame}`);
    if (f.dressing?.particles != null && !PARTICLES.includes(f.dressing.particles)) bad(where, `unknown particles ${f.dressing.particles}`);
    if (f.backdrop != null && !fs.existsSync(path.join(content.dir, f.backdrop))) bad(where, `backdrop ${f.backdrop} is missing`);
  }
  for (const id of FESTIVAL_IDS) if (!seen.has(id)) bad('festivals', `${id} has no entry`);
}

/* The people who speak besides the creatures, and the slots that stand for one. */
const peopleIds = content => [...(content.people?.people ?? []).map(p => p.id), ...Object.keys(content.people?.slots ?? {})];

/* people.json: a lowercase id no creature has, a name, role and voice in both
   languages, a home the map knows, a portrait on disk; each slot names a
   person; each address word is a zh + en pair; the hero (fixed, 2026-09-30)
   has a name in both languages and a gender. */
/* A scene's `weather` is the story's sky (rules/weather.mjs): one of KINDS, or absent;
   its `season` one of SEASONS and its `wind` a WINDS level; a 回's `season` (book.json) too. */
function lintWeather(content, bad) {
  const levels = WINDS.map(w => w.level);
  for (const chapter of Object.values(content.chapters)) {
    for (const [id, scene] of Object.entries(chapter.scenes ?? {})) {
      if (scene.weather != null && !WEATHER_KINDS.includes(scene.weather)) bad(`scene ${id}`, `weather ${scene.weather} is not one of ${WEATHER_KINDS.join(' · ')}`);
      if (scene.season != null && !SEASONS.includes(scene.season)) bad(`scene ${id}`, `season ${scene.season} is not one of ${SEASONS.join(' · ')}`);
      if (scene.wind != null && !levels.includes(scene.wind)) bad(`scene ${id}`, `wind ${scene.wind} is not one of ${levels.join(' · ')}`);
    }
  }
  for (const h of bookEntries(content.book ?? {}, { draft: true })) {
    if (h.season != null && !SEASONS.includes(h.season)) bad(`回 ${h.id}`, `season ${h.season} is not one of ${SEASONS.join(' · ')}`);
  }
}

function lintPeople(content, bad) {
  const doc = content.people;
  if (!doc) return;
  const places = new Set(Object.values(content.places).flatMap(d => d.places.map(p => p.id)));
  const creatures = new Set(content.creatures.creatures.map(c => c.id));
  const seen = new Set();
  for (const p of doc.people ?? []) {
    const at = `person ${p.id}`;
    if (!ID.test(p.id ?? '')) bad(at, 'id must be lowercase letters, digits and dashes');
    if (seen.has(p.id) || creatures.has(p.id) || SPEAKERS.has(p.id)) bad(at, 'id is taken');
    seen.add(p.id);
    for (const k of ['name', 'role', 'voice']) if (!pair(p[k])) bad(at, `${k} needs zh and en`);
    // 今线's people (`line: "jin"`, the interludes): no home on the map, and a name card until a portrait is painted.
    if (p.line != null && p.line !== 'jin') bad(at, 'line is jin or absent');
    const jin = p.line === 'jin';
    if (!jin && !places.has(p.home)) bad(at, `home ${p.home} is not a place`);
    if (jin && p.home != null) bad(at, 'a 今 person has no home on the map');
    if (!p.art && !jin) bad(at, 'needs a portrait');
    else if (p.art && !fs.existsSync(path.join(content.dir, p.art))) bad(at, `art ${p.art} is missing`);
  }
  for (const [slot, id] of Object.entries(doc.slots ?? {})) {
    if (seen.has(slot)) bad(`slot ${slot}`, 'shares an id with a person');
    if (!seen.has(id)) bad(`slot ${slot}`, `${id} is no person`);
  }
  for (const [word, v] of Object.entries(doc.address ?? {})) {
    if (typeof v?.zh !== 'string' || typeof v?.en !== 'string') bad(`address ${word}`, 'needs zh and en');
  }
  if (doc.hero && (!pair(doc.hero.name) || !['female', 'male'].includes(doc.hero.gender))) bad('hero', 'needs a name in zh and en and a gender');
}

/* The animations the stage plays for her unease (scripts/unease.js SHOWS). */
export const UNEASE_SHOWS = ['dissolve', 'mist', 'moondark', 'fade', 'telling'];

/* Her lore (companion.json): her fear and want, where she stands when she
   joins, and the secret — its chapters in order, and from the one she
   realizes it to the one she tells it, the price showing (`secret.unease`).
   Her memories are memories.json (rules/memories.mjs lintMemories); the old
   bell-child `thread` was retired 2026-09-29 and is refused if it comes back. */
function lintLore(content, bad) {
  const lore = content.lore;
  if (!lore) return;
  const pair = t => Boolean(t?.zh && t?.en);
  if (lore.id !== content.world.companion?.id) bad('lore', `id ${lore.id} is not the world's companion`);
  for (const k of ['fear', 'want']) if (!pair(lore[k])) bad('lore', `${k} needs zh and en`);
  if (!pair(lore.joined?.knows) || !pair(lore.joined?.feels)) bad('lore', 'joined needs knows and feels');
  if (lore.thread) bad('lore', 'thread is retired — her past is memories.json');
  // The lines she lives on (companion.mjs herAway): lines the book has, and her words for being away.
  if (lore.lines != null) {
    const known = new Set((content.book?.volumes ?? []).flatMap(v => v.hui ?? []).map(h => h.line ?? 'gu'));
    if (!Array.isArray(lore.lines) || !lore.lines.length || lore.lines.some(l => !known.has(l))) bad('lore', 'lines are lines the book has');
    if (!pair(lore.away)) bad('lore', 'away needs zh and en');
  }
  const sec = lore.secret;
  if (!sec) return;
  const chapterId = id => /^\d\d-[a-z]+$/.test(id ?? '');
  if (!pair(sec.text) || !pair(sec.resolved)) bad('lore secret', 'text and resolved need zh and en');
  for (const k of ['realized', 'told', 'whole']) if (!chapterId(sec[k])) bad('lore secret', `${k} is not a chapter id`);
  if (!(sec.realized < sec.told && sec.told < sec.whole)) bad('lore secret', 'realized, told, whole go in chapter order');
  // The price showing (redesign-v2 § 六 item 3): every chapter from the one
  // she realizes it to the one she tells it has its unease — facts for her,
  // an animation the stage knows, one sentence of what she does for Ling.
  const unease = sec.unease ?? {};
  for (const [ch, u] of Object.entries(unease)) {
    const at = `lore ${ch} unease`;
    if (!chapterId(ch)) bad(at, 'not a chapter id');
    else if (ch < sec.realized || ch > sec.told) bad(at, 'outside realized…told');
    if (!pair(u?.fact) || !pair(u?.ling)) bad(at, 'fact and ling need zh and en');
    if (!UNEASE_SHOWS.includes(u?.show)) bad(at, `show ${u?.show} is not one the stage plays (${UNEASE_SHOWS.join(', ')})`);
  }
  // Every chapter of the world between realized and told is covered.
  for (const ch of Object.keys(content.chapters ?? {}).filter(id => id >= sec.realized && id <= sec.told)) {
    if (!unease[ch]) bad(`lore ${ch} unease`, 'missing — every chapter from realized to told shows the price');
  }
}

/* A province's places: roads both ways to places anywhere in the world (a
   road into another province opens with that province's chapter), a tier
   the ladder has, a creature with its card, a scene that exists, and every
   place reachable from the start. */
const onMap = at => Array.isArray(at) && at.length === 2 && at.every(v => typeof v === 'number' && v >= 0 && v <= 1);

/* The world map: its file on disk, and each province's name somewhere on it. */
function lintAtlas(content, bad) {
  const atlas = content.world?.atlas;
  if (!atlas) return;
  if (!atlas.file || !fs.existsSync(path.join(content.dir, atlas.file))) bad('atlas', `map ${atlas.file} is missing`);
  if (!(atlas.aspect > 0)) bad('atlas', 'needs the map\'s aspect, width over height');
  for (const [province, at] of Object.entries(atlas.provinces ?? {})) {
    if (!content.dictionary.provinces[province]) bad('atlas', `unknown province ${province}`);
    if (!onMap(at)) bad('atlas', `province ${province} needs [x, y], fractions 0–1`);
  }
}

function lintVisitor(p, itemIds, bad) {
  const st = p.has.visitor, v = st.visits ?? {}, where = `place ${p.id} visitor`;
  if (p.has.shop || p.has.games?.length) bad(where, 'a visiting shop stands alone: no shop, no game beside it');
  if (!pair(st.name) || !pair(st.keeper) || !pair(st.line)) bad(where, 'needs a name, a keeper and a line in zh and en');
  for (const id of [...(st.goods ?? []), ...(st.odd ?? [])]) if (!itemIds.has(id)) bad(where, `unknown item ${id}`);
  if (!(st.goods ?? []).length) bad(where, 'sells nothing');
  if (!(Number.isInteger(v.every) && v.every > 0) || !(Number.isInteger(v.offset ?? 0) && (v.offset ?? 0) >= 0 && (v.offset ?? 0) < v.every)) bad(where, 'visits need every > 0 and 0 <= offset < every');
  if (!pair(v.today) || !pair(v.later)) bad(where, 'visits need today and later lines in zh and en');
  if (st.buys && !(st.buys.rate > 0 && st.buys.rate <= 1)) bad(where, 'buys at a rate in (0, 1]');
}

function lintPlaces(content, ids, bad) {
  // A painted map (`plates`, 观内 2026-10-15): its picture on disk, a name, an aspect; each place on it a spot in 0–1.
  const plates = Object.fromEntries(Object.values(content.places).flatMap(doc => Object.entries(doc.plates ?? {})));
  for (const [id, pl] of Object.entries(plates)) {
    // A plate may be unpainted (drawn in ink, plate.js); one that names a painting must have it.
    if (pl.file && !fs.existsSync(path.join(content.dir, pl.file))) bad(`plate ${id}`, `picture ${pl.file} is missing`);
    if (!pair(pl.name) || !(pl.aspect > 0)) bad(`plate ${id}`, 'needs a name in zh and en and an aspect');
  }
  for (const doc of Object.values(content.places)) for (const p of doc.places) if (p.plate) {
    if (!plates[p.plate.id]) bad(`place ${p.id}`, `on unknown plate ${p.plate.id}`);
    if (!onMap(p.plate.at)) bad(`place ${p.id}`, 'its spot on the plate needs [x, y], fractions 0–1');
  }
  // A visiting shop (rules/visiting.mjs): a shop's shape, its days, its words; never beside a shop or a game.
  const itemIds = new Set(content.items.items.map(i => i.id));
  for (const doc of Object.values(content.places)) for (const p of doc.places) if (p.has?.visitor) lintVisitor(p, itemIds, bad);
  const scenes = new Set(Object.values(content.chapters).flatMap(c => Object.keys(c.scenes)));
  const byId = Object.fromEntries(Object.values(content.places).flatMap(doc => doc.places.map(p => [p.id, p])));
  const seen = new Set();
  for (const [province, doc] of Object.entries(content.places)) {
    const where = `places ${province}`;
    if (!content.dictionary.provinces[province]) bad(where, 'unknown province');
    if (!doc.places.some(p => p.id === doc.start)) bad(where, `start ${doc.start} is not a place`);
    for (const place of doc.places) {
      const at = `place ${place.id}`;
      if (seen.has(place.id)) bad(at, 'duplicate id');
      seen.add(place.id);
      if (!Number.isInteger(place.tier) || place.tier < 0 || place.tier >= content.ladder.tiers.length) bad(at, `tier ${place.tier} is not on the ladder`);
      if (!place.line?.zh || !place.line?.en) bad(at, 'needs a line in both languages');
      for (const road of place.roads ?? []) {
        if (!byId[road]) bad(at, `road to ${road}, which is not a place`);
        else if (!byId[road].roads?.includes(place.id)) bad(at, `road to ${road} does not come back`);
      }
      if (place.has?.creature && !ids.creatures.has(place.has.creature)) bad(at, `has unknown creature ${place.has.creature}`);
      // A pool (world.mjs poolBeast): one of its province's, and not beside a haunt of its own.
      if (place.has?.pool != null && !doc.pools?.[place.has.pool]) bad(at, `joins unknown pool ${place.has.pool}`);
      if (place.has?.pool != null && place.has?.creature) bad(at, 'a haunt or a pool, not both');
      // A game a place hosts is a hosted board task with a module to play it (rules/rotation.mjs gamesAt).
      for (const g of place.has?.games ?? []) {
        const t = (content.tasks?.tasks ?? []).find(x => x.id === g);
        if (!t) bad(at, `hosts unknown game ${g}`);
        else if (!t.hosted || !['board', 'word'].includes(t.kind)) bad(at, `hosts ${g}, which is not a hosted game`);
      }
      if (place.has?.scene && !scenes.has(place.has.scene)) bad(at, `has unknown scene ${place.has.scene}`);
      if (content.world?.atlas && !onMap(place.map)) bad(at, 'needs map [x, y] on the world map, fractions 0–1 (tools/pin.py)');
    }
    for (const [id, pool] of Object.entries(doc.pools ?? {})) {
      if (!pair(pool.name)) bad(`pool ${id}`, 'needs a name in zh and en');
      if (!(pool.beasts ?? []).length) bad(`pool ${id}`, 'holds no beast');
      for (const b of pool.beasts ?? []) {
        if (!ids.creatures.has(b.creature)) bad(`pool ${id}`, `holds unknown creature ${b.creature}`);
        else if (content.creatures.creatures.find(c => c.id === b.creature)?.person) bad(`pool ${id}`, `${b.creature} is a person, fought in a scene`);
        if (b.weight != null && !(Number.isInteger(b.weight) && b.weight >= 1)) bad(`pool ${id}`, `${b.creature}: weight is a whole number from 1`);
        // The pool's own deck (world.mjs foeOf): a deck of real, dealt cards, standing over the creature's.
        const known = new Set((content.cards?.cards ?? []).filter(c => !c._token || c._wild).map(c => c.id)); // `_wild`: a beast's own card in the wild (cards.json zheng-wild) — a token, but a pool beast plays it
        if (b.deck != null && !(Array.isArray(b.deck) && b.deck.length === 12 && b.deck.every(c => known.has(c)))) bad(`pool ${id}`, `${b.creature}: deck is twelve known cards`);
        // creatures.json `_hunt`: an entry waits for a 回 of the book, and keeps to night or day.
        if (b.from != null && !huiOf(content, b.from)) bad(`pool ${id}`, `${b.creature}: from names no 回 of the book (${b.from})`);
        if (b.after != null && !scenes.has(b.after)) bad(`pool ${id}`, `${b.creature}: after names no scene (${b.after})`);
        if (b.when != null && !['night', 'day'].includes(b.when)) bad(`pool ${id}`, `${b.creature}: when is night or day, not ${b.when}`);
      }
      if (pool.memory != null && !(Number.isInteger(pool.memory) && pool.memory >= 0)) bad(`pool ${id}`, 'memory is a whole number from 0');
      if (pool.fresh != null && !(typeof pool.fresh === 'number' && pool.fresh >= 1)) bad(`pool ${id}`, 'fresh is a weight from 1');
    }
    const reached = new Set();
    const walk = id => { if (!byId[id] || reached.has(id)) return; reached.add(id); (byId[id].roads ?? []).forEach(walk); };
    walk(doc.start);
    for (const place of doc.places) if (!reached.has(place.id)) bad(`place ${place.id}`, 'no road reaches it from the start');
  }
}

/* The world card: an id that matches its folder, a title and a style in
   both languages. */
function lintWorld(world, bad) {
  if (!/^[a-z0-9-]+$/.test(world.id ?? '')) bad('world', 'id must be lowercase letters, digits and dashes');
  for (const k of ['title', 'style']) if (!world[k]?.zh || !world[k]?.en) bad('world', `${k} needs zh and en`);
  // Her joining is a story step: one small game's 修为 at most (lintGrantTold).
  lintGrantTold('world companion', world.companion?.grant, () => null, null, null, bad);
}

/* The names a world refuses — a novel's — found anywhere in its strings.
   Notes (keys starting with _) are skipped: they may name the book. */
function refusedNames(node, content, where, bad) {
  const names = (content.names?.books ?? []).flatMap(b => b.names.map(n => ({ name: n, book: b.title })));
  const walk = (n, at) => {
    if (typeof n === 'string') {
      for (const { name, book } of names) if (n.includes(name)) bad(at, `names ${name} (${book})`);
      return;
    }
    if (Array.isArray(n)) { n.forEach((x, i) => walk(x, `${at}[${i}]`)); return; }
    if (!n || typeof n !== 'object') return;
    for (const [k, v] of Object.entries(n)) if (!k.startsWith('_')) walk(v, `${at}.${k}`);
  };
  walk(node, where);
}

/* Every {zh, en} pair carries both, non-empty, and arrays of equal length. */
function bilingual(node, where, bad) {
  if (Array.isArray(node)) { node.forEach((x, i) => bilingual(x, `${where}[${i}]`, bad)); return; }
  if (!node || typeof node !== 'object') return;
  if ('zh' in node || 'en' in node) {
    const empty = v => v == null || v === '' || (Array.isArray(v) && v.length === 0);
    if (empty(node.zh) || empty(node.en)) bad(where, 'needs both zh and en');
    else if (Array.isArray(node.zh) && node.zh.length !== node.en.length) bad(where, 'zh and en differ in length');
  }
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('_') || key === 'riddles' || key === 'lundao' || key === 'address' || key === 'alias') continue; // per-language lists, not pairs; an address may be empty; an animal's aliases (aigames.json) are per language
    bilingual(value, `${where}.${key}`, bad);
  }
}

/* A seed names a kind the templates know, a province the terms know, and a
   creature only when the creature has its card. */
/* 差事: taken from a place that exists, needing something the rules can SEE
   tick (a counter nobody can verify is a lie), paying from a table that
   exists, and chaining only to a quest that is there. */
export const NEED_KINDS = new Set(['subdue', 'tame', 'carry', 'visit', 'board', 'answer', 'chore']);

/* A task's thread (design.md § 剧情 × 开放世界): gold 主线, silver 人物线, grey 杂务. */
export const THREADS = ['main', 'person', 'chore'];
const badThread = t => t != null && !THREADS.includes(t);

function lintQuests(content, ids, bad) {
  const quests = content.quests ?? [];
  const byId = new Set(quests.map(q => q.id));
  const places = new Set(Object.values(content.places).flatMap(d => d.places.map(p => p.id)));
  const seen = new Set();
  for (const q of quests) {
    const where = `quest ${q.id}`;
    if (!ID.test(q.id ?? '')) bad(where, 'id must be lowercase letters, digits and dashes');
    if (seen.has(q.id)) bad(where, 'duplicate id');
    seen.add(q.id);
    if (!pair(q.title)) bad(where, 'title needs zh and en');
    if (badThread(q.thread)) bad(where, `thread is one of ${THREADS.join(', ')}`);
    if (!pair(q.say)) bad(where, 'the giver\'s line needs zh and en');
    if (q.seen && !pair(q.seen)) bad(where, 'what is seen there needs zh and en');
    if (!places.has(q.from?.place)) bad(where, `taken at unknown place ${q.from?.place}`);
    if (q.from?.who && !pair(q.from.who)) bad(where, 'the giver needs a name in both languages');
    // A fork's quest pays by its paths (lintFork); any other by its own grant.
    if (!q.fork) questGrant(content, ids, where, q.grant, bad);
    if (q.then && !byId.has(q.then)) bad(where, `chains to unknown quest ${q.then}`);
    // A 执事堂 令 (world.mjs grantPass): the one place it opens the road to.
    if (q.pass && !places.has(q.pass.to)) bad(where, `a pass to unknown place ${q.pass?.to}`);
    for (const id of q.pass?.also ?? []) if (!places.has(id)) bad(where, `a pass also to unknown place ${id}`);
    if (q.opens?.after && !byId.has(q.opens.after)) bad(where, `opens after unknown quest ${q.opens.after}`);
    if (q.opens?.tier && !content.ladder.tiers.some(t => t.id === q.opens.tier)) bad(where, `unknown tier ${q.opens.tier}`);
    if (q.opens?.layer && !(content.ladder.tiers.find(t => t.id === q.opens.layer.tier)?.thresholds.length > q.opens.layer.step)) bad(where, `opens at an unknown layer ${JSON.stringify(q.opens.layer)}`);
    // A share of that layer (a 连环差事's step, errands.mjs layerMet): a share under one.
    if (q.opens?.layer?.share != null && !(q.opens.layer.share > 0 && q.opens.layer.share < 1)) bad(where, `opens at a share of its layer under one, not ${q.opens.layer.share}`);
    // A 连环差事 (`chain`: its id, Hanli 2026-11-10): each step after the one before it, by its layer — never the first alone.
    if (q.chain != null && !(typeof q.chain === 'string' && ID.test(q.chain) && q.opens?.layer)) bad(where, 'a chain step names its chain and opens by its layer');
    // Story time (errands.mjs offersOf): offered once a scene is behind him (`done`), or only before it (`before`).
    const sceneIds = new Set(Object.values(content.chapters).flatMap(ch => Object.keys(ch.scenes ?? {})));
    for (const k of ['done', 'before']) if (q.opens?.[k] != null && !sceneIds.has(q.opens[k])) bad(where, `opens ${k} unknown scene ${q.opens[k]}`);
    const needs = Array.isArray(q.need) ? q.need : [];
    // A fork's quest may ask nothing before its choice: the choice is the play (proposal-D § 3, 柳湾).
    if (!needs.length && !q.fork) bad(where, 'needs at least one thing to do');
    lintNeeds(content, ids, places, where, needs, bad);
    if (q.fork != null) lintFork(content, ids, places, q, bad);
    lintVariants(content, ids, q, bad);
    // The old steps a beat stands for in a save (state.mjs fitQuests, D-1): ids no quest has now, each named by one beat.
    for (const old of q.was ?? []) if (byId.has(old) || quests.filter(x => (x.was ?? []).includes(old)).length > 1) bad(where, `was ${old}: an id no quest has now, named by one beat`);
    // A count moved to another step (state.mjs fitQuests, D-4): each from an index no longer counted, each to a step of the quest's own need.
    for (const [from, to] of Object.entries(q.was_have ?? {})) if (!Number.isInteger(to) || to < 0 || to >= (q.need ?? []).length || Number(from) === to) bad(where, `was_have ${from}: carried to a step of its own need`);
  }
  lintForkOnly(content, bad);
}

function questGrant(content, ids, where, grant, bad) {
  if (!content.rewards.tables[grant?.table]) bad(where, `unknown reward table ${grant?.table}`);
  if (grant?.item && !ids.items.has(grant.item)) bad(where, `gives unknown item ${grant.item}`);
  for (const id of Object.keys(grant?.more ?? {})) if (!ids.items.has(id)) bad(where, `gives unknown item ${id}`);
  if (grant?.card && !(content.cards?.cards ?? []).some(c => c.id === grant.card && !c._token)) bad(where, `gives unknown card ${grant.card}`);
  // A seed into his field (rules/lingtian.mjs giveSeed): a herb the field grows, at a 年份 the field names.
  if (grant?.seed != null) {
    const s = grant.seed, ages = content.lingtian?.ages?.zh ?? [];
    if (!content.items.items.find(i => i.id === s.herb)?.field) bad(where, `sows ${s.herb}, no herb of the field (items.json \`field\`)`);
    if (!(Number.isInteger(s.age ?? 0) && (s.age ?? 0) >= 0 && (s.age ?? 0) < ages.length)) bad(where, `sows at an unknown 年份 ${s.age}`);
    if (s.name != null && !pair(s.name)) bad(where, 'a seed\'s name needs zh and en');
  }
}

/* A later beat told by the path taken (rules/errands.mjs errandNow, D-1): `variants` [{needs, done?, grant?}] — each reads only a
   mark some exit, board or path sets (mark · no_mark), and puts its own last word or pay in place of the quest's. */
function lintVariants(content, ids, q, bad) {
  if (q.variants == null) return;
  if (!Array.isArray(q.variants) || !q.variants.length) bad(`quest ${q.id}`, 'variants is a list of {needs, done?, grant?}');
  for (const [i, v] of (Array.isArray(q.variants) ? q.variants : []).entries()) {
    const at = `quest ${q.id} variant ${i}`;
    const keys = Object.keys(v?.needs ?? {});
    if (!keys.length || !keys.every(k => FORK_NEEDS.has(k)) || !Object.values(v.needs).every(m => markSet(content, null, m))) bad(at, 'needs only a mark some exit, board or path sets (mark · no_mark)');
    if (v?.done == null && v?.grant == null) bad(at, 'says its own last word (done) or pays its own (grant)');
    if (v?.done != null && !pair(v.done)) bad(at, 'done needs zh and en');
    if (v?.grant != null) questGrant(content, ids, at, v.grant, bad);
  }
}

function lintNeeds(content, ids, places, where, needs, bad) {
  for (const n of needs) {
    if (!NEED_KINDS.has(n?.kind)) bad(where, `unknown need ${n?.kind}`);
    if (!(n?.n > 0)) bad(where, `${n?.kind} needs a count`);
    if (n?.creature && !ids.creatures.has(n.creature)) bad(where, `names unknown creature ${n.creature}`);
    if (n?.item && !ids.items.has(n.item)) bad(where, `names unknown item ${n.item}`);
    if (n?.place && !places.has(n.place)) bad(where, `names unknown place ${n.place}`);
    if (n?.task && !content.tasks.tasks.some(t => t.id === n.task)) bad(where, `names unknown task ${n.task}`);
    if (n?.at != null && !places.has(n.at)) bad(where, `met at unknown place ${n.at}`);
    if (n?.do != null && !pair(n.do)) bad(where, 'a step\'s own words (do) need zh and en');
    // A fight weighed where the errand meets its foe (rules/tasks.mjs duel → world.mjs foeOf): a band of levels, and its 气血.
    if ((n?.levels != null || n?.foe != null) && n?.kind !== 'subdue') bad(where, 'only a fight (subdue) is weighed (levels, foe)');
    if (n?.levels != null && !(Array.isArray(n.levels) && n.levels.length === 2 && n.levels.every(Number.isInteger) && n.levels[0] >= 1 && n.levels[0] <= n.levels[1])) bad(where, 'levels is a band [lo, hi] of whole levels');
    if (n?.foe != null && !(Object.keys(n.foe).length && Object.keys(n.foe).every(k => k === 'hp') && n.foe.hp > 0)) bad(where, 'foe weighs its 气血 alone ({hp})');
  }
}

/* A 差事 as a small story (rules/errands.mjs errandNow; Hanli 2026-12-17, proposal-D § 4): ONE real choice. Two paths always
   open, a third only with a mark held (`needs`); each path writes a mark of its own (no exit, board or other path writes it —
   the mark is how the save holds the choice), an 恩仇簿 line (or one settled), its giver's last word, and a thing only it
   gives: a thing, a card or a seed no other path of the fork gives, or a 诺 or 恩 settled. The quest's pay is the paths' — none of its own — and a person's
   story never pays the labor table. */
const FORK_NEEDS = new Set(['mark', 'no_mark']);
function lintFork(content, ids, places, q, bad) {
  const where = `quest ${q.id} fork`, f = q.fork, paths = Array.isArray(f.paths) ? f.paths : [];
  if (!pair(f.ask)) bad(where, 'the moment\'s words (ask) need zh and en');
  if (f.at != null && !places.has(f.at)) bad(where, `taken at unknown place ${f.at}`);
  for (const k of ['grant', 'work', 'done']) if (q[k] != null) bad(where, `the quest's ${k} is its paths' — not its own`);
  if (paths.length < 2 || paths.length > 3) bad(where, `has ${paths.length} paths — a choice is 2, or 3 with a mark held`);
  if (paths.filter(p => !p.needs).length < 2) bad(where, 'two paths are always open (no `needs`)');
  const persons = new Set([...peopleIds(content), ...Object.keys(CAST), ...content.creatures.creatures.filter(c => c.name).map(c => c.id)]);
  const gives = p => [p.grant?.item, ...Object.keys(p.grant?.more ?? {}), p.grant?.card, p.grant?.seed ? `seed:${p.grant.seed.herb}:${p.grant.seed.age ?? 0}` : null].filter(Boolean);
  const exitMarks = new Set(Object.values(content.chapters).flatMap(ch => Object.values(ch.scenes ?? {}).flatMap(sc => (sc.exits ?? []).map(e => e.mark)))
    .concat(content.tasks.tasks.flatMap(t => Object.values(t.marks ?? {}))).filter(Boolean));
  const otherForks = (content.quests ?? []).filter(x => x !== q).flatMap(x => (x.fork?.paths ?? []).map(p => p.mark));
  const seen = new Set();
  for (const p of paths) {
    const at = `${where} ${p?.id}`;
    if (!ID.test(p?.id ?? '') || seen.has(p.id)) bad(at, 'a path id: lowercase, once in its fork');
    seen.add(p?.id);
    for (const k of ['label', 'done']) if (!pair(p?.[k])) bad(at, `${k} needs zh and en`);
    if (!ID.test(p?.mark ?? '')) bad(at, 'writes a mark (lowercase id): it is how the save holds the choice');
    else if (exitMarks.has(p.mark) || otherForks.includes(p.mark) || paths.filter(x => x.mark === p.mark).length > 1) bad(at, `mark ${p.mark} is written elsewhere too — a path's mark is its own`);
    // An 恩仇簿 line written, or one settled (孙二狗's 〔两清〕 squares 二试's 恩 to the 马家, D-2).
    if (!(p?.ledger?.length >= 1) && !(p?.settles?.length)) bad(at, 'writes an 恩仇簿 line, or settles one');
    for (const e of p?.ledger ?? []) {
      if (!persons.has(e?.who)) bad(at, `a ledger entry names ${e?.who}, no person or named creature`);
      if (!['恩', '仇', '诺'].includes(e?.kind)) bad(at, 'a ledger entry is 恩, 仇 or 诺');
      if (!pair(e?.what)) bad(at, 'a ledger entry needs what, zh and en');
      if (e?.said != null && e.said !== true) bad(at, 'a ledger entry\'s said is true');
    }
    // `settles` at the choice, `repays` at the hand-in (rules/errands.mjs complete): a 诺 (kept or broken) or an 恩 repaid.
    for (const x of [...(p?.settles ?? []), ...(p?.repays ?? [])]) {
      if (!persons.has(x?.who)) bad(at, `settles names ${x?.who}, no person or named creature`);
      if (x?.kind != null && !['恩', '诺'].includes(x.kind)) bad(at, 'settles a 诺, or an 恩 (kind)');
    }
    // A few stones handed over with the choice (verbs.mjs chooseFork, as a scene exit's `take.wealth`), and the words when short.
    if (p?.take != null && !(Object.keys(p.take).every(k => k === 'wealth') && Number.isInteger(p.take.wealth) && p.take.wealth > 0 && pair(p.refuse))) bad(at, 'take is {wealth: n} with a refuse line (zh and en) for when he is short');
    if (p?.grant != null) questGrant(content, ids, at, p.grant, bad);
    if (q.thread === 'person' && (p?.grant?.table === 'labor' || p?.work === 'labor')) bad(at, 'a person\'s story pays no labor table');
    if (p?.work != null && !['cultivation', 'labor'].includes(p.work)) bad(at, `work is cultivation or labor, not ${p.work}`);
    lintNeeds(content, ids, places, at, Array.isArray(p?.need) ? p.need : [], bad);
    if (p?.needs != null && !(Object.keys(p.needs).length && Object.keys(p.needs).every(k => FORK_NEEDS.has(k)) && Object.values(p.needs).every(m => markSet(content, null, m)))) bad(at, 'needs only a mark some exit, board or path sets (mark · no_mark)');
    const own = gives(p).filter(id => !paths.some(x => x !== p && gives(x).includes(id)));
    if (!own.length && !(p?.settles?.length) && !(p?.repays?.length)) bad(at, 'gives a thing only it gives (a thing, a card, a seed, or a line settled)');
  }
}

/* A thing only a fork gives (items.json `only: 'fork'`): given by exactly one path of all the forks, and named nowhere else in
   the world — no shelf, no drop, no 饭桶, no other errand or scene. */
function lintForkOnly(content, bad) {
  const only = content.items.items.filter(i => i.only === 'fork');
  if (!only.length) return;
  const paths = (content.quests ?? []).flatMap(q => (q.fork?.paths ?? []).map(p => ({ q, p })));
  const count = (v, id) => (v === id ? 1 : Array.isArray(v) ? v.reduce((n, x) => n + count(x, id), 0) : v && typeof v === 'object' ? Object.entries(v).reduce((n, [k, x]) => n + (k === id ? 1 : 0) + count(x, id), 0) : 0);
  // Left out: the items' own rows, their prices, the 饭桶's facts of every thing (`item_info`: kind and worth — no giving), and
  // the 图鉴 (codex.json: an entry describes a thing — 闵丹师的黄纸's 信物 — it gives none).
  const { items, balance, quests, dir, codex, ...rest } = content, world = { ...rest, fantong: { ...rest.fantong, item_info: null } };
  for (const i of only) {
    const where = `item ${i.id}`;
    const givers = paths.filter(({ p }) => p.grant?.item === i.id || p.grant?.more?.[i.id] != null);
    if (givers.length !== 1) bad(where, `only: fork — given by ${givers.length} fork paths, not one`);
    if (i.sold?.length) bad(where, 'only: fork — on no shelf');
    const elsewhere = count(world, i.id) + count((quests ?? []).map(q => ({ ...q, fork: null })), i.id);
    if (elsewhere) bad(where, `only: fork — named ${elsewhere} times outside its fork path`);
  }
}

/* 榜文: a template's id rides inside a 差事 id, so it is letters only; its
   kind is one whose target the rules can choose from the map. */
export const NOTICE_KINDS = new Set(['subdue', 'visit', 'board']);

function lintNotices(content, bad) {
  const seen = new Set();
  for (const t of content.notices ?? []) {
    const where = `notice ${t.id}`;
    if (!/^[a-z]+$/.test(t.id ?? '')) bad(where, 'id must be lowercase letters only');
    if (seen.has(t.id)) bad(where, 'duplicate id');
    seen.add(t.id);
    if (!NOTICE_KINDS.has(t.kind)) bad(where, `unknown kind ${t.kind}`);
    if (!(t.n > 0)) bad(where, 'needs a count');
    if (badThread(t.thread)) bad(where, `thread is one of ${THREADS.join(', ')}`);
    for (const key of ['title', 'who', 'say']) if (!pair(t[key])) bad(where, `${key} needs zh and en`);
    if (!content.rewards.tables[t.grant?.table]) bad(where, `unknown reward table ${t.grant?.table}`);
  }
}

/* A wall's daily tags (rules/rotation.mjs): a place to hang on, a pool of at least three days' posts (so no tag
   stands two days running), each tag a quest's words and needs — a board one its place hosts (`has.games`; rules/rotation.mjs gamesAt). */
function lintWalls(content, ids, bad) {
  const byPlace = Object.fromEntries(Object.values(content.places).flatMap(d => d.places.map(p => [p.id, p])));
  const quests = new Set((content.quests ?? []).map(q => q.id)), seen = new Set();
  for (const w of content.walls ?? []) {
    const where = `wall ${w.id}`, pool = w.pool ?? [];
    if (!/^[a-z0-9-]+$/.test(w.id ?? '')) bad(where, 'id must be lowercase letters, digits and dashes');
    if (!byPlace[w.at]) bad(where, `hangs at unknown place ${w.at}`);
    if (!(Number.isInteger(w.posts) && w.posts >= 1)) bad(where, 'posts is a whole number from 1');
    if (pool.length < 3 * (w.posts ?? 1)) bad(where, `a pool of ${pool.length} cannot post ${w.posts} a day without a tag two days running (needs ${3 * (w.posts ?? 1)})`);
    if (w.who && !pair(w.who)) bad(where, 'who needs zh and en');
    for (const e of pool) {
      const at = `${where} tag ${e.id}`, grant = e.grant ?? w.grant;
      if (!/^[a-z0-9-]+$/.test(e.id ?? '')) bad(at, 'id must be lowercase letters, digits and dashes');
      if (seen.has(e.id) || quests.has(e.id)) bad(at, 'duplicate id');
      seen.add(e.id);
      for (const k of ['title', 'say', 'done']) if (!pair(e[k])) bad(at, `${k} needs zh and en`);
      if (badThread(e.thread ?? w.thread)) bad(at, `thread is one of ${THREADS.join(', ')}`);
      if (!content.rewards.tables[grant?.table]) bad(at, `unknown reward table ${grant?.table}`);
      if (!(e.need ?? []).length) bad(at, 'needs at least one thing to do');
      for (const n of e.need ?? []) {
        if (!['board', 'visit'].includes(n?.kind)) bad(at, `a wall tag asks a board or a walk, not ${n?.kind}`);
        if (!(n?.n > 0)) bad(at, `${n?.kind} needs a count`);
        if (n?.place && !byPlace[n.place]) bad(at, `names unknown place ${n.place}`);
        if (n?.kind === 'board' && !(byPlace[n.at]?.has?.games ?? []).includes(n.task)) bad(at, `asks ${n.task} at ${n.at}, which does not host it`);
      }
    }
  }
}

/* 遇: the road's riddles exist and are never a scene's own; a find names an
   item that exists or a few stones, and says its line in both languages. */
export const MEET_KINDS = ['find', 'riddle', 'beast', 'trial'];

function lintMeets(content, ids, bad) {
  const m = content.meets;
  if (!m) return;
  for (const k of Object.keys(m.weights ?? {})) if (!MEET_KINDS.includes(k)) bad('meets', `unknown kind ${k}`);
  // 抉择: the rules' half of it — marks on the die, and a win and a loss for each.
  if (m.weights?.trial) {
    const t = m.trial;
    if (!t?.die || !t.marks || !t.win || !t.lose || !t.options) bad('meets', 'trial needs die, marks, win, lose and options');
    else for (const d of Object.keys(t.marks)) {
      if (!(t.marks[d] >= 1 && t.marks[d] <= t.die)) bad('meets', `trial mark ${d} is off the die`);
      if (!t.win[d]) bad('meets', `trial ${d} wins nothing`);
      for (const [stake, by] of Object.entries(t.lose)) if (by[d] == null) bad('meets', `trial ${d} has no ${stake} loss`);
      if (!(t.win[d]?.units >= 0) || (t.win[d]?.ls ?? 0) > content.rewards.tables.trial?.ls) bad('meets', `trial ${d}: a size (units) and 灵石 (ls) under the trial table's`);
    }
  }
  const story = new Set(Object.values(content.chapters).flatMap(c => Object.values(c.scenes)).flatMap(sc => sc.exits ?? []).flatMap(e => (e.key == null ? [] : [].concat(e.key))));
  for (const key of m.riddles ?? []) {
    if (!content.riddles.zh.riddles[key]) bad('meets', `unknown riddle ${key}`);
    if (story.has(key)) bad('meets', `riddle ${key} belongs to a scene — the road would spoil it`);
  }
  for (const p of Object.values(content.places).flatMap(d => d.places)) {
    for (const k of p.meets ?? []) if (!MEET_KINDS.includes(k)) bad(`place ${p.id}`, `may deal unknown 遇 ${k}`);
  }
  for (const [province, finds] of Object.entries(m.finds ?? {})) {
    for (const f of finds) {
      const where = `meets find (${province})`;
      if (!pair(f.line)) bad(where, 'the line needs zh and en');
      if (f.item ? !ids.items.has(f.item) : !(f.ls > 0)) bad(where, 'names an item that exists, or a few stones (ls, minutes of income)');
      if (f.ls > content.rewards.tables.meet.ls) bad(where, `pays ${f.ls}, over the meet table's ${content.rewards.tables.meet.ls}`);
      for (const id of f.at ?? []) {
        const at = Object.values(content.places).flatMap(d => d.places.map(p => ({ ...p, province: d.province }))).find(p => p.id === id);
        if (!at) bad(where, `lies at unknown place ${id}`);
        else if (province !== '*' && at.province !== province) bad(where, `lies at ${id}, which is not in ${province}`);
      }
    }
  }
}

function lintLadder(ladder, bad) {
  for (const t of ladder.tiers) {
    const n = t.thresholds.length;
    if (t.steps.zh.length !== n) bad(`tier ${t.id}`, `${t.steps.zh.length} steps but ${n} thresholds`);
  }
  // Each other line's ladder (rules/lines.mjs): thresholds for every step, ids never another line's, no 零层 (no story lifts it).
  const seen = new Set(ladder.tiers.map(t => t.id));
  for (const [id, L] of Object.entries(ladder.lines ?? {}).filter(([k]) => !k.startsWith('_'))) {
    if (!L?.hero || !Array.isArray(L.tiers) || !L.tiers.length) { bad(`ladder lines ${id}`, 'needs a hero and its tiers'); continue; }
    for (const t of L.tiers) {
      if (seen.has(t.id)) bad(`ladder lines ${id}`, `tier ${t.id} is another line's`);
      seen.add(t.id);
      if (t.zero) bad(`ladder lines ${id}`, `tier ${t.id}: no 零层 on a line no story lifts`);
      if (!Array.isArray(t.thresholds) || t.thresholds.length !== t.steps?.zh?.length || !t.thresholds.every(x => x > 0)) bad(`ladder lines ${id}`, `tier ${t.id}: a threshold above 0 for each step`);
    }
  }
}

/* The cap per 回 (rules/cap.mjs): a 回 the book has, a tier on the ladder, a
   layer it has, a story reach no lower than the player's own, both words in
   both languages; and no scene of a 回 lifts him (`rise`) or breaks him
   through past where its story reaches. Optional. */
function lintCaps(content, bad) {
  const caps = content.ladder.caps, where = 'ladder caps';
  if (!caps) return;
  if (!caps.say?.zh || !caps.say?.en || !caps.refuse?.zh || !caps.refuse?.en) bad(where, 'say and refuse in zh and en');
  if (!caps.convert?.zh || !caps.convert?.en) bad(where, 'convert in zh and en (rules/cap.mjs: the line a pay past the cap says)');
  const layerOk = at => { const t = content.ladder.tiers.find(x => x.id === at?.tier); return t && Number.isInteger(at.layer) && stepOfLayer(content, t.id, at.layer) >= 0 && stepOfLayer(content, t.id, at.layer) < t.thresholds.length; };
  const first0 = content.ladder.tiers[0].id;
  for (const [id, e] of Object.entries(caps.hui ?? {})) {
    if (!huiOf(content, id)) bad(where, `${id} is not a 回 of the book`);
    if (!layerOk(e) || (e.story && !layerOk(e.story))) { bad(where, `${id}: a tier the ladder has and a layer of it`); continue; }
    if (e.story && rankOf(content, e.story.tier, stepOfLayer(content, e.story.tier, e.story.layer)) < rankOf(content, e.tier, stepOfLayer(content, e.tier, e.layer))) bad(where, `${id}: story under the player's own reach`);    for (const g of e.gates ?? []) lintGate(content, id, e, g, bad);
    // A hold (rules/cap.mjs heldBy): a layer the tier has, under the 回's own, let go at a scene of that 回. A share hold
    // (`share`, 2026-11-03: the bar stops at that share of the layer) may stand on the 回's own layer, and lift at a scene of
    // a later 回 too — it then holds the whole 回 (a 回's entry rules only while the story stands in it).
    for (const h of e.holds ?? []) {
      const sc = Object.values(content.chapters ?? {}).map(ch => ch.scenes?.[h.until]).find(Boolean);
      const share = h.share != null;
      if (share && !(h.share > 0 && h.share < 1)) bad(where, `${id}: hold share ${h.share}, a share of the layer (0 to 1)`);
      if (!sc || (share ? huiOrder(content, sc.hui) < huiOrder(content, id) : sc.hui !== id)) bad(where, `${id}: hold until ${h.until}, not a scene of the 回${share ? ' or one after it' : ''}`);
      const ht = h.tier ?? first0, r = rankOf(content, ht, stepOfLayer(content, ht, h.layer)), own = rankOf(content, e.tier, stepOfLayer(content, e.tier, e.layer));
      if (!layerOk({ tier: ht, layer: h.layer }) || (share ? r > own : r >= own)) bad(where, `${id}: hold at ${h.layer}, a layer under the 回's own${share ? ' (or its own, for a share)' : ''}`);
    }
  }
  const first = content.ladder.tiers[0].id;
  for (const ch of Object.values(content.chapters ?? {})) for (const sc of Object.values(ch.scenes ?? {})) {
    if (!sc.hui) continue;
    const at = { chapter: ch.id, scene: sc.id, tier: first, step: 0, done_scenes: [] };
    for (const e of sc.exits ?? []) {
      const layer = typeof e.rise === 'object' && e.rise ? e.rise.layer : e.rise;
      if (Number.isInteger(layer) && !storyAllows(content, at, first, stepOfLayer(content, first, layer))) bad(`scene ${sc.id} exit ${e.id}`, `rises past the cap of ${sc.hui}`);
      const into = e.breakthrough ? content.ladder.tiers.find(t => t.gate != null && t.gate === ch.gate) : null;
      if (into && !storyAllows(content, at, into.id, 0)) bad(`scene ${sc.id} exit ${e.id}`, `breaks through past the cap of ${sc.hui}`);
    }
  }
}

/* A 阶段任务 (rules/gates.mjs): a scene of that 回 and ways it has, a layer the tier has, no higher
   than the 回's story reaches, and below any rise it holds back; `stage.refuse` says it in both. */
function lintGate(content, hui, cap, g, bad) {
  const where = `ladder caps ${hui} gate ${g.scene}`, tier = g.tier ?? content.ladder.tiers[0].id;
  const sc = Object.values(content.chapters ?? {}).map(ch => ch.scenes?.[g.scene]).find(Boolean);
  if (!sc || sc.hui !== hui) return bad(where, `no scene ${g.scene} in ${hui}`);
  // Never where he cannot walk away to earn it: inside a key beat's lock (after its entry) or a corridor chapter — save a
  // sealed instance whose rooms hold the work (2026-10-31, 古五's 石室: 「故事里是4层圆满, 游戏里保持一致」): the gate's own
  // room hosts a practice board (hosted, not a stall), so the 修为 is earned where the book has him earn it.
  const ch = Object.values(content.chapters ?? {}).find(c => c.scenes?.[g.scene]);
  const beat = (ch.beats ?? []).find(b => b.scenes.indexOf(g.scene) > 0);
  const works = Boolean(beat?.sealed?.places?.includes(sc.at)) && roomWorks(content, sc.at);
  if (ch.corridor || (beat && !works)) bad(where, beat?.sealed ? 'inside a sealed instance whose room hosts no practice board: nothing to earn it with' : 'inside a locked beat: he could not leave to earn it');
  for (const x of g.exits ?? []) if (!sc.exits.some(e => e.id === x)) bad(where, `no exit ${x}`);
  if (!(g.exits ?? []).length) bad(where, 'no exits');
  // A share of the layer (a step inside it, 2026-11-10): whole tenths under 圆满, its name's words, and no share hold of the
  // 回 still binding there below it — the bar would stop short of the gate for good.
  if (g.share != null) {
    if (!(g.share > 0 && g.share < 1) || Math.abs(g.share * 10 - Math.round(g.share * 10)) > 1e-9) bad(where, `share ${g.share}: whole tenths, under 1`);
    if (!content.ladder.caps?.stage?.part?.zh || !content.ladder.caps?.stage?.part?.en) bad('ladder caps', 'stage.part in zh and en');
    const at = { chapter: ch.id, scene: g.scene, done_scenes: [] };
    for (const h of cap.holds ?? []) if (h.share != null && h.share < g.share && h.layer === g.layer && (h.tier ?? tier) === tier && !holdReached(at, h, content)) bad(where, `share ${g.share} behind a share hold of ${h.share} until ${h.until}`);
  }
  const t = content.ladder.tiers.find(x => x.id === tier), step = stepOfLayer(content, tier, g.layer);
  if (!t || !(step >= 0 && step < t.thresholds.length)) return bad(where, `layer ${g.layer} of ${tier}`);
  const story = cap.story ?? cap;
  if (rankOf(content, tier, step) > rankOf(content, story.tier, stepOfLayer(content, story.tier, story.layer))) bad(where, 'past the 回\'s story reach');
  for (const e of sc.exits.filter(x => (g.exits ?? []).includes(x.id) && x.rise != null)) {
    const layer = typeof e.rise === 'object' ? e.rise.layer : e.rise;
    if (tier === content.ladder.tiers[0].id && layer <= g.layer) bad(where, `exit ${e.id} rises to ${layer}, not past the gate's ${g.layer}`);
  }
  if (!content.ladder.caps?.stage?.refuse?.zh || !content.ladder.caps?.stage?.refuse?.en) bad('ladder caps', 'stage.refuse in zh and en');
}

/* 渡劫's odds (rules/breakthrough.mjs): a base for every realm a cauldron
   opens, a floor under a cap, pills the catalog has, elements the roots know,
   and a failure that costs a share and some hours. Optional: a world without
   it breaks through on the breath alone. */
function lintBreakthrough(content, bad) {
  const r = content.ladder.breakthrough, where = 'ladder breakthrough';
  if (!r) return;
  const pct = n => Number.isInteger(n) && n >= 0 && n <= 100, share = n => typeof n === 'number' && n >= 0 && n <= 1;
  for (const t of content.ladder.tiers.filter(t => t.gate != null)) {
    if (!pct(r.base?.[t.id])) bad(where, `base for ${t.id} is a whole percent`);
    if (r.element?.of?.[t.id] && !content.traits.elements?.[r.element.of[t.id]]) bad(where, `element ${r.element.of[t.id]} for ${t.id} is not one of the five`);
  }
  if (!pct(r.floor) || !pct(r.cap) || r.floor > r.cap) bad(where, 'floor and cap are percents, floor under cap');
  if (!pct(r.low)) bad(where, 'low is a percent');
  // A realm's pill, or a list reached for in order (breakthrough.mjs: the 九转 before the 一转).
  for (const [to, ids] of Object.entries(r.pill?.items ?? {})) for (const id of [].concat(ids)) if (!content.items.items.some(i => i.id === id)) bad(where, `pill for ${to}: unknown item ${id}`);
  for (const id of Object.keys(r.pill?.bonus_of ?? {})) if (!content.items.items.some(i => i.id === id)) bad(where, `pill bonus for unknown item ${id}`);
  if (!share(r.body?.share) || !share(r.fail?.wound) || !share(r.fail?.progress)) bad(where, 'body.share, fail.wound and fail.progress are shares of 0–1');
  if (!(r.fail?.cooldown_hours > 0)) bad(where, 'fail.cooldown_hours is some hours');
}

/* A creature's name is read aloud from its pinyin, one syllable a character:
   蠪侄 is lóng zhí. A shipped creature carries it; a made one may. */
function lintPinyin(c, bad, required) {
  if (c.pinyin == null) { if (required) bad(`creature ${c.id}`, 'needs pinyin, one syllable a character of its name'); return; }
  const chars = [...(c.name?.zh ?? '')].filter(ch => /\p{Script=Han}/u.test(ch)).length;
  if (typeof c.pinyin !== 'string' || c.pinyin.trim().split(/\s+/).length !== chars) bad(`creature ${c.id}`, `pinyin "${c.pinyin}" needs one syllable for each of ${chars} characters`);
}

/* 杀招 (battle.js § 杀招): named in both languages, and only verbs from the
   closed vocabulary — a signature that needs a new verb is a rules change. */
function lintSignature(content, c, bad) {
  const at = `creature ${c.id}`, sig = c.signature;
  if (!sig.id || !sig.name?.zh || !sig.name?.en) bad(at, 'signature needs an id and a name in both languages');
  const verbs = Object.keys(sig.effect ?? {});
  if (!verbs.length) bad(at, 'signature does nothing');
  for (const v of verbs) if (!EFFECTS[v]) bad(at, `signature uses an unknown verb: ${v}`);
  // 御 (battle.js `ward`): an element, halving its blows, for a whole number of the other side's turns.
  const w = sig.effect?.ward;
  if (w != null && (!ELEMENTS.includes(w.element) || (w.half != null && typeof w.half !== 'boolean') || (w.turns != null && (!Number.isInteger(w.turns) || w.turns < 1)))) bad(at, 'a ward names an element, half true or false, and whole turns above zero');
  const summon = sig.effect?.summon?.id;
  if (summon && !(content.cards?.cards ?? []).some(x => x.id === summon)) bad(at, `signature summons unknown card ${summon}`);
}

function lintCreatures(content, bad) {
  for (const c of content.creatures.creatures) {
    if (!content.traits.elements[c.root]) bad(`creature ${c.id}`, `needs a root the traits know, not ${c.root}`);
    // A made world writes neither lean nor pattern — its id draws them — but
    // what is written must be one of the ways a creature fights.
    if (c.lean != null && !LEAN_IDS.includes(c.lean)) bad(`creature ${c.id}`, `leans an unknown way: ${c.lean}`);
    for (const i of c.pattern ?? []) if (!INTENTS.includes(i)) bad(`creature ${c.id}`, `fights an unknown way: ${i}`);
    for (const d of [c.drops ?? []].flat()) if (!content.items.items.some(i => i.id === d)) bad(`creature ${c.id}`, `drops unknown item ${d}`);
    // `loot` (creatures.json `_loot`): rows of known things, whole weights, a `dup` that is a thing or 灵石.
    if (c.loot != null && !Array.isArray(c.loot)) bad(`creature ${c.id}`, 'loot is a list of {item, w}');
    for (const r of Array.isArray(c.loot) ? c.loot : []) {
      const item = content.items.items.find(i => i.id === r.item);
      if (!item) bad(`creature ${c.id}`, `loot names unknown item ${r.item}`);
      if (r.w != null && !(Number.isInteger(r.w) && r.w >= 1)) bad(`creature ${c.id}`, `loot ${r.item}: w is a whole number from 1`);
      if (r.n != null && !(Number.isInteger(r.n) && r.n >= 1)) bad(`creature ${c.id}`, `loot ${r.item}: n is a whole number from 1`);
      if (r.dup?.item && !content.items.items.some(i => i.id === r.dup.item)) bad(`creature ${c.id}`, `loot ${r.item}: dup names unknown item ${r.dup.item}`);
      if (item && (item.juan ?? 1) > (c.juan ?? 1)) bad(`creature ${c.id}`, `loot ${r.item} is of a later 卷 than the beast`);
    }
    if (!c.made) lintPinyin(c, bad, true);
    if (c.signature) lintSignature(content, c, bad);
    // Caught, not fought (狰): the board it is caught with, and its line when struck at.
    if (c.catch != null && !(content.tasks?.tasks ?? []).some(t => t.id === c.catch && t.kind === 'board')) bad(`creature ${c.id}`, `caught with unknown board ${c.catch}`);
    if (c.catch != null && !pair(c.runs)) bad(`creature ${c.id}`, 'a beast caught, not fought, needs its runs line in zh and en');
    // A person fought as a foe (the 外门大比): one of people.json, never tamed.
    if (c.person != null && (!peopleIds(content).includes(c.person) || c.likes)) bad(`creature ${c.id}`, `a foe is a person of people.json and likes nothing, not ${c.person}`);
    // `appear`: the first meeting played on the stage, a few lines in both languages.
    if (c.appear != null && !(Array.isArray(c.appear.zh) && Array.isArray(c.appear.en) && c.appear.zh.length && c.appear.zh.length <= 8)) bad(`creature ${c.id}`, 'appear is one to eight lines, zh and en');
    // Not yet painted (2026-10-05: 没有画就先不挂画): `unpainted`, and no picture claimed — the 图鉴 shows its words alone.
    if (c.unpainted === true && !c.art && !c.art_source) continue;
    if (!c.art || !c.art_source) { bad(`creature ${c.id}`, 'needs art and art_source (or `unpainted: true` and neither)'); continue; }
    if (!fs.existsSync(path.join(content.dir, c.art))) bad(`creature ${c.id}`, `art ${c.art} is missing`);
  }
}

/* The Book of Changes: all 64, each once, each graded, both languages; the
   asks' effects graded in full; every trigram with its root. */
function lintBook(content, bad) {
  const book = content.hexagrams;
  if (!book?.hexagrams) return;
  const ids = new Set(book.hexagrams.map(h => h.id)), lines = new Set(book.hexagrams.map(h => (h.lines ?? []).join('')));
  if (book.hexagrams.length !== 64 || ids.size !== 64 || lines.size !== 64) bad('hexagrams', 'needs all 64, each once, each with its own six lines');
  const grades = Object.keys(book.grades ?? {});
  for (const h of book.hexagrams) {
    const at = `hexagram ${h.id}`;
    if (!Array.isArray(h.lines) || h.lines.length !== 6 || h.lines.some(b => b !== 0 && b !== 1)) bad(at, 'needs six lines of 0 and 1');
    if (!grades.includes(h.grade)) bad(at, `grade ${h.grade} is not one of ${grades.join(', ')}`);
    for (const k of ['name', 'judgment', 'image']) if (!h[k]?.zh || !h[k]?.en) bad(at, `${k} needs zh and en`);
  }
  for (const [ask, byGrade] of Object.entries(book.effects ?? {})) {
    if (!book.asks?.[ask]?.zh || !book.asks?.[ask]?.en) bad(`ask ${ask}`, 'needs its words in zh and en');
    for (const g of grades) if (!byGrade[g]) bad(`ask ${ask}`, `no effect for ${g}`);
  }
  for (const t of ['qian', 'dui', 'li', 'zhen', 'xun', 'kan', 'gen', 'kun']) if (!ELEMENTS.includes(book.trigram_roots?.[t])) bad('trigram_roots', `${t} needs a root`);
}

/* 问签 (rules/fortune.mjs): each 签 numbered once, graded by a grade with a day speed of at least 1, its 签诗 quoted
   with its source; four-line poems; the 宜 kinds each matching something; twelve officers, twelve 星座. */
function lintQian(content, bad) {
  const q = content.qian;
  if (!q) return;
  const grades = q.grades ?? {}, ns = new Set();
  for (const [id, g] of Object.entries(grades)) if (!(g.speed >= 1) || !g.name?.zh || !g.name?.en) bad(`qian grade ${id}`, 'needs a speed ≥ 1 and its name in zh and en');
  for (const e of q.qian ?? []) {
    const at = `qian ${e.n}`;
    if (!Number.isInteger(e.n) || e.n < 1 || e.n > (q.of ?? 100) || ns.has(e.n)) bad(at, 'needs its own number in 1…of');
    ns.add(e.n);
    if (!grades[e.grade]) bad(at, `grade ${e.grade} is not one of ${Object.keys(grades).join(', ')}`);
    if (!Array.isArray(e.poem) || e.poem.length !== 4 || e.poem.some(l => typeof l !== 'string' || !l)) bad(at, 'needs its 签诗 as four lines');
    if (!e.url && !q.source?.url) bad(at, 'needs its source');
    if (!e.gloss) bad(at, 'needs its English gloss');
    // 问签 v2: its 白话签解, its 宜 kind (tagged once, by the rule in qian.json `_about`), a tone for each of the five 项.
    if (q.version >= 2) {
      if (typeof e.jie !== 'string' || !e.jie) bad(at, 'needs its 白话签解 (jie)');
      if (!(q.yi?.kinds ?? []).some(k => k.id === e.kind)) bad(at, `kind ${e.kind} is not one of the 宜 kinds`);
      const tones = ['up', 'even', 'slow'], n = (q.aspects?.list ?? []).length;
      if (!Array.isArray(e.luck) || e.luck.length !== n || e.luck.some(t => !tones.includes(t))) bad(at, `needs a tone (up · even · slow) for each of the ${n} 项`);
    }
  }
  for (const a of q.aspects?.list ?? []) {
    for (const t of ['up', 'even', 'slow']) if (!(a.lines?.[t] ?? []).length || a.lines[t].some(l => !l.zh || !l.en)) bad(`qian aspect ${a.id}`, `needs ${t} lines in zh and en`);
    for (const id of [...(a.yi ?? []), ...(a.ji ?? [])]) if (!q.almanac?.acts?.[id]) bad(`qian aspect ${a.id}`, `reads unknown 黄历 act ${id}`);
  }
  if (!(q.qian ?? []).length) bad('qian', 'needs at least one 签');
  if (!(q.yi?.pay >= 1) || !(q.yi?.kinds ?? []).length) bad('qian yi', 'needs a pay ≥ 1 and its kinds');
  for (const k of q.yi?.kinds ?? []) if (!k.id || !k.name?.zh || !k.name?.en || ![...(k.plays ?? []), ...(k.mechanics ?? []), ...(k.tables ?? [])].length) bad(`qian yi ${k.id}`, 'needs a name and something it matches');
  if ((q.almanac?.officers ?? []).length !== 12) bad('qian almanac', 'needs the twelve 建除 officers');
  if ((q.signs ?? []).length !== 12) bad('qian signs', 'needs the twelve 星座');
}

/* 命格: twelve signs, ten stems each with an element, a 立春 day for each year. */
function lintFate(content, bad) {
  const f = content.traits?.fate;
  if (!f) return;
  if (f.zodiac?.length !== 12 || f.zodiac.some(z => !z.id || !z.zh || !z.en)) bad('fate', 'needs twelve signs, each with id, zh and en');
  if (f.stems?.length !== 10 || f.stems.some(s => !s.zh || !s.en || !ELEMENTS.includes(s.element))) bad('fate', 'needs ten stems, each with zh, en and an element');
  if (!Number.isInteger(f.lichun?.from) || !/^[345]+$/.test(f.lichun?.days ?? '')) bad('fate', 'lichun needs a first year and a February day (3–5) for each year');
}

function lintRiddles(riddles, bad) {
  const zh = Object.keys(riddles.zh.riddles), en = Object.keys(riddles.en.riddles);
  for (const key of zh) if (!en.includes(key)) bad(`riddle ${key}`, 'has no English');
  for (const key of en) if (!zh.includes(key)) bad(`riddle ${key}`, 'has no Chinese');
  for (const [lang, file] of Object.entries(riddles)) {
    for (const [key, r] of Object.entries(file.riddles)) {
      if (!r.q || !Array.isArray(r.a) || r.a.length === 0) bad(`riddle ${key} (${lang})`, 'needs q and at least one answer');
      // Answers to tap: three or four, the right one among them, the rest wrong.
      const choices = Array.isArray(r.choices) ? r.choices : [];
      const right = choices.filter(c => (r.a ?? []).some(a => normalizeAnswer(a) === normalizeAnswer(c)));
      if (choices.length < 3 || choices.length > 4 || new Set(choices.map(normalizeAnswer)).size !== choices.length) bad(`riddle ${key} (${lang})`, 'needs three or four different choices');
      else if (right.length !== 1) bad(`riddle ${key} (${lang})`, 'choices need exactly one right answer');
    }
  }
}

const markSet = (content, chapter, m) => [chapter, ...Object.values(content.chapters)].filter(Boolean).some(ch => Object.values(ch.scenes).some(sc => sc.exits.some(e => e.mark === m)))
  || content.tasks.tasks.some(t => Object.values(t.marks ?? {}).includes(m))
  // …or a 差事's fork path (rules/errands.mjs errandNow): 柳湾's 人鱼, driven or freed, read by what comes after.
  || (content.quests ?? []).some(q => (q.fork?.paths ?? []).some(p => p.mark === m));
const doubled = list => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];

/* The forms file (forms.json, rules/forms.mjs): the wave board of 妖兽出没 is a real task — a typo'd id would never deal and
   never say so. */
function lintForms(content, bad) {
  const wave = content.forms?.yaoshou?.wave?.task;
  if (wave && !content.tasks.tasks.some(t => t.id === wave)) bad('forms.json yaoshou', `unknown wave task ${wave}`);
}

function lintTask(task, content, ids, bad) {
  const where = `task ${task.id}`;
  lintGrant(where, task.grant, content, ids, bad);
  // A board names the game it is played as: the phone opens a board by its `game` only (2026-11-07, 云龙山的八味's 开局
  // opened nothing there — alchemy-first had none, and only the Mac's page read that as the herb board).
  if (task.kind === 'board' && !task.game) bad(where, 'a board names its game');
  // A hosted board that stands only after a scene (rules/tasks.mjs hostedOpen): a scene of the book.
  if (task.after != null && !(task.hosted && Object.values(content.chapters).some(ch => ch.scenes?.[task.after]))) bad(where, `stands after unknown scene ${task.after}, or is not hosted`);
  // A board's grades, each with the mark it writes (tasks.mjs win).
  if (task.marks != null && !(task.kind === 'board' && task.game && Object.entries(task.marks).length && Object.entries(task.marks).every(([g, m]) => /^[a-z][a-z0-9-]*$/.test(g) && /^[a-z][a-z0-9-]*$/.test(String(m))))) bad(where, 'marks are a game board\'s grades, each to a lowercase mark id');
  if (task.gives?.bag && !ids.items.has(task.gives.bag)) bad(where, `gives unknown item ${task.gives.bag}`);
  // A board's own words (`how`, in place of its game's) and deal (`deal`, handed to the game's newGame).
  if (task.how != null && !(task.kind === 'board' && task.game && pair(task.how))) bad(where, 'how is a game board\'s line, in zh and en');
  if (task.deal != null && !(task.kind === 'board' && task.game && typeof task.deal === 'object' && !Array.isArray(task.deal))) bad(where, 'deal is a game board\'s options object');
  // Another way to play the same board where the device can (`alt`, caps.js): what it needs, a game the 游戏厅 knows.
  for (const alt of task.alt ?? []) lintAlt(where, task, alt, content, bad);
  for (const e of task.ledger ?? []) if (!['恩', '仇', '诺'].includes(e.kind) || !pair(e.what) || !(content.people?.people ?? []).some(p => p.id === e.who)) bad(where, 'a ledger line needs a known person, 恩/仇/诺, and its what in zh and en');
}

/* The capabilities a board's `alt` may need — what caps.js can find out on the page. */
const BOARD_CAPS = ['camera'];
function lintAlt(where, task, alt, content, bad) {
  if (!(task.kind === 'board' && task.game)) return bad(where, 'alt is a game board\'s other way to be played');
  const needs = Object.entries(alt?.needs ?? {});
  if (!needs.length || !needs.every(([k, v]) => BOARD_CAPS.includes(k) && typeof v === 'boolean')) bad(where, `alt needs one of ${BOARD_CAPS.join(', ')} (true / false)`);
  if (!(content.games?.games ?? []).some(g => g.id === alt?.game)) bad(where, `alt plays unknown game ${alt?.game}`);
  if (alt?.deal != null && (typeof alt.deal !== 'object' || Array.isArray(alt.deal))) bad(where, 'alt deal is an options object');
  // `demo`: the alt is dealt where its needs are missing too — its game shows itself, then leaves for the row's own board (board-choice.js).
  if (alt?.demo != null && typeof alt.demo !== 'boolean') bad(where, 'alt demo is true or false');
  for (const k of ['title', 'how']) if (alt?.[k] != null && !pair(alt[k])) bad(where, `alt ${k} is in zh and en`);
  // The same beat either way: a grade the alt gives is one the task's marks keep.
  for (const g of Object.values(alt?.deal?.grades ?? {})) if (!Object.hasOwn(task.marks ?? {}, g)) bad(where, `alt grade ${g} is not one of the task's marks`);
}

function lintGrant(where, grant, content, ids, bad) {
  if (!grant) return;
  const table = content.rewards.tables[grant.table];
  if (!table) { bad(where, `unknown reward table ${grant.table}`); return; }
  for (const [key, cap] of Object.entries(table)) {
    if ((grant[key] ?? 0) > cap) bad(where, `${key} ${grant[key]} is over the ${grant.table} cap of ${cap}`);
  }
  if (grant.cast && !ids.creatures.has(grant.cast)) bad(where, `grants unknown creature ${grant.cast}`);
  if (grant.item && !ids.items.has(grant.item)) bad(where, `grants unknown item ${grant.item}`);
  if (grant.n != null && !(grant.item && Number.isInteger(grant.n) && grant.n >= 1)) bad(where, `n ${grant.n} needs an item and a count of at least 1`);
  if (grant.card && !(content.cards?.cards ?? []).some(c => c.id === grant.card && !c._token)) bad(where, `grants unknown card ${grant.card}`);
  for (const [id, n] of Object.entries(grant.more ?? {})) {
    if (!ids.items.has(id)) bad(where, `grants unknown item ${id}`);
    if (!(Number.isInteger(n) && n >= 1)) bad(where, `more ${id} needs a count of at least 1`);
  }
}

function lintChapter(chapter, content, ids, bad) {
  const where = `chapter ${chapter.id}`;
  if (!chapter.scenes[chapter.first_scene]) bad(where, `first_scene ${chapter.first_scene} does not exist`);
  for (const scene of Object.values(chapter.scenes)) lintScene(scene, chapter, content, ids, bad);
  for (const id of unreachable(chapter)) bad(`scene ${id}`, 'cannot be reached from the first scene');
  if (!endsSomewhere(chapter)) bad(where, 'no exit ends the chapter');
  lintChapterShape(chapter, content, bad);
  // A story gate (state.mjs lockedOf): a scene of its own that opens it, systems the engine knows, a refusal in both languages.
  const gates = gatesOf(chapter), seen = new Set();
  if (chapter.locks && !gates.length) bad(where, 'locks holds no gate');
  for (const lock of gates) {
    if (!chapter.scenes[lock.until]) bad(where, `locks until ${lock.until}, which is not a scene of it`);
    if (lock.until === chapter.first_scene) bad(where, 'locks open on the first scene: nothing is shut');
    for (const sys of lock.systems ?? []) if (!(sys in LOCKABLE)) bad(where, `locks an unknown system ${sys}`);
    for (const sys of lock.systems ?? []) if (seen.has(sys)) bad(where, `locks ${sys} at two gates`); else seen.add(sys);
    if (!lock.systems?.length) bad(where, 'locks no system');
    if (!lock.say?.zh || !lock.say?.en) bad(where, 'locks with no refusal line in zh and en');
  }
}

/* The map a chapter opens, its key beats, its goal, its `coming` words
   (world.mjs mapOf / beatOf, errands.mjs goalOf, core.mjs advanceChapter). */
function lintChapterShape(chapter, content, bad) {
  const where = `chapter ${chapter.id}`, known = new Set(Object.values(content.places).flatMap(d => d.places.map(p => p.id)));
  const map = chapter.map;
  if (chapter.map_of && !map) bad(where, `map names ${chapter.map_of}, a chapter with no map of its own`);
  if (map) {
    if (!Array.isArray(map.places) || !map.places.length) bad(where, 'a map opens at least one place');
    for (const id of map.places ?? []) if (!known.has(id)) bad(where, `map opens unknown place ${id}`);
    if (map.say != null && !pair(map.say)) bad(where, 'the map\'s refusal needs zh and en');
    if (map.beyond != null && !pair(map.beyond)) bad(where, 'the map\'s line for a province beyond the open 卷 needs zh and en');
    if (map.back != null && !pair(map.back)) bad(where, 'the map\'s line for a save put back home needs zh and en');
    if (map.back_story != null && !pair(map.back_story)) bad(where, 'the map\'s line for the story\'s walk home needs zh and en');
    if (map.home != null && !(map.places ?? []).includes(map.home)) bad(where, `the map's home ${map.home} is not on it`);
    // A walled map (`home`, 观内 2026-10-15) lets the story walk past it to its own scene (world.mjs leaveOf); else a scene stands on the map.
    for (const sc of Object.values(chapter.scenes)) if (sc.at && map.places && !map.home && !map.places.includes(sc.at)) bad(`scene ${sc.id}`, `at ${sc.at}, beyond the map its chapter opens`);
  }
  const inBeats = new Set();
  for (const b of chapter.beats ?? []) {
    const at = `${where} beat ${b.id}`;
    if (!b.id || !pair(b.title)) bad(at, 'a beat needs an id and a title in zh and en');
    if (!Array.isArray(b.scenes) || b.scenes.length < 2) bad(at, 'a beat is its entry and at least one scene it locks');
    for (const id of b.scenes ?? []) {
      if (!chapter.scenes[id]) bad(at, `names unknown scene ${id}`);
      if (inBeats.has(id)) bad(at, `scene ${id} is in two beats`);
      inBeats.add(id);
    }
    if (b.say != null && !pair(b.say)) bad(at, 'a beat\'s refusal needs zh and en');
  }
  const g = chapter.goal;
  if (g) {
    if (!pair(g.title) || !pair(g.date)) bad(where, 'a goal needs its title and date in zh and en');
    if (!chapter.scenes[g.at]) bad(where, `goal at unknown scene ${g.at}`);
    if (!Object.values(chapter.scenes).some(sc => sc.exits.some(e => e.mark === g.eve))) bad(where, `goal eve ${g.eve} is marked by no exit`);
  }
  // `juan`: the 卷 the chapter is of (world.mjs juanOpen), a whole number from 1.
  if (chapter.juan != null && !(Number.isInteger(chapter.juan) && chapter.juan >= 1)) bad(where, 'juan is a 卷 number, 1 or more');
  // `coming` is a flag: its words are the first 回's (rules/hui.mjs comingOf), never written here.
  if (chapter.coming != null && chapter.coming !== true) bad(where, 'coming is true or absent — its words come from the book');
  if (chapter.close?.title) bad(where, 'a close is named by its 回 (「第三回 · 完」), never by its own title');
  lintHui(chapter, content, bad);
  lintInterludes(chapter, content, bad);
}

/* An interlude (spliceInterludes): its head names a 古 scene of the same
   chapter; it is a 今 回 that the book reads between the 回 that led into that
   scene and the scene's own (book order, book-order.js) — so 今 · 一 stands
   after 古二 and before 古三, as the book prints it; its scenes have no place
   on the map (`at`: they are 沈芒's, played wherever the hero stands); and
   some exit of it leads on into that scene. */
function lintInterludes(chapter, content, bad) {
  const entries = bookEntries(content.book, { draft: true }).filter(h => h.volume);
  const order = new Map(entries.flatMap((h, at) => idsOf(h).map(id => [id, at])));
  const line = id => entries[order.get(id)]?.line ?? null;
  const scenes = Object.values(chapter.scenes);
  for (const sc of scenes) {
    if (line(sc.hui) !== 'jin') continue;
    const where = `scene ${sc.id}`;
    if (sc.at) bad(where, 'an interlude scene stands on no place of the map');
    if (sc.before == null) continue;
    const into = chapter.scenes[sc.before];
    if (!into) { bad(where, `before ${sc.before}, which is not a scene of ${chapter.id}`); continue; }
    if (line(into.hui) !== 'gu' || order.get(into.hui) !== order.get(sc.hui) + 1) bad(where, `before ${sc.before} (${into.hui}), but the book reads ${sc.hui} right before another 回`);
    const own = scenes.filter(x => x.hui === sc.hui);
    if (!own.some(x => x.exits.some(e => e.next === sc.before))) bad(where, `no exit of ${sc.hui} leads on into ${sc.before}`);
  }
  for (const sc of scenes) if (sc.before != null && line(sc.hui) !== 'jin') bad(`scene ${sc.id}`, 'only an interlude (a 今 回) is spliced before a scene');
}

/* 卷 and 回 (rules/hui.mjs): a scene's `hui` is a 回 of the world's book, and
   along a chapter's spine — any exit to a next scene — it never goes back. */
function lintHui(chapter, content, bad) {
  // Book order (book-order.js, the reader's): 今 interludes sit between the 古 films, so a 回's place, not its `n`
  // (its number within its line). A 回 folded into another (`absorbs`: h03 → h02) stands at the place of the one that absorbed it.
  const book = new Map(bookEntries(content.book, { draft: true }).filter(h => h.volume).flatMap((h, at) => idsOf(h).map(id => [id, at])));
  for (const sc of Object.values(chapter.scenes)) {
    if (sc.hui == null) continue;
    if (!book.has(sc.hui)) { bad(`scene ${sc.id}`, `hui ${sc.hui} is no 回 of the book`); continue; }
    for (const e of sc.exits ?? []) {
      const next = chapter.scenes[e.next];
      if (next?.hui && book.get(next.hui) < book.get(sc.hui)) bad(`scene ${sc.id}`, `exit ${e.id} goes back from ${sc.hui} to ${next.hui}`);
    }
  }
}

/* 看 — the lint of a scene's hotspots (rules/examine.mjs; LOOK_GIVES is its
   GIVES table's kinds, kept equal by tests/examine.test.mjs): ids, words in both languages, one line
   each; every clue an exit waits on is a clue of this scene, and a scene that
   waits on one has its hint. `pair` checks a {zh, en}. Returns problems. */
export const LOOK_TEXT_MAX = { zh: 60, en: 200 };
export function lintLooks(scene, pair, isId) {
  const bad = [], spots = Array.isArray(scene.look) ? scene.look : [], ids = spots.map(h => h.id);
  if (scene.look != null && !Array.isArray(scene.look)) return ['look is a list'];
  if (new Set(ids).size !== ids.length) bad.push('repeats a look id');
  if (spots.length > 4) bad.push('at most four things to look at');
  for (const h of spots) {
    const at = `look ${h.id}`;
    if (!isId(String(h.id))) bad.push(`${at}: an id is lowercase`);
    if (!pair(h.label)) bad.push(`${at}: a label in zh and en`);
    if (!pair(h.text)) bad.push(`${at}: a finding in zh and en`);
    else for (const lang of ['zh', 'en']) if ([...h.text[lang]].length > LOOK_TEXT_MAX[lang] || /\n/.test(h.text[lang])) bad.push(`${at}: a finding is one line in ${lang} (≤${LOOK_TEXT_MAX[lang]})`);
    if (h.clue != null && h.clue !== true) bad.push(`${at}: clue is true`);
    for (const kind of Object.keys(h.gives ?? {})) if (!LOOK_GIVES.has(kind)) bad.push(`${at}: gives ${kind}, which it cannot`);
    if (h.gives?.mark != null && !isId(String(h.gives.mark))) bad.push(`${at}: a mark is a lowercase id`);
  }
  const waits = scene.exits.flatMap(e => e.needs?.seen ?? []);
  for (const id of waits) if (!spots.some(h => h.id === id && h.clue)) bad.push(`an exit waits on ${id}, not a clue of this scene`);
  if (waits.length && !pair(scene.look_hint)) bad.push('a scene that waits on a clue has a look_hint in zh and en');
  if (scene.look_hint != null && !waits.length) bad.push('a look_hint, but no exit waits on a clue');
  return bad;
}

export const LOOK_GIVES = new Set(['mark']);

function lintScene(scene, chapter, content, ids, bad) {
  const where = `scene ${scene.id}`;
  // A stretch of cultivation (rules/cultivation.mjs, Hanli 2026-11-10) is marked in data, with the line that makes it so.
  if (scene.cultivation != null && typeof scene.cultivation !== 'boolean') bad(where, 'cultivation must be a boolean');
  if (scene.cultivation === true && !/「.+」/.test(scene._cultivation ?? '')) bad(where, 'cultivation needs its line quoted in _cultivation');
  if (scene.chapter !== chapter.id) bad(where, `says chapter ${scene.chapter}, lives in ${chapter.id}`);
  const places = content.places[chapter.province]?.places ?? [];
  if (scene.at && !places.some(p => p.id === scene.at)) bad(where, `at ${scene.at}, which is not a place of ${chapter.province}`);
  const speakers = new Set([...SPEAKERS, ...ids.creatures, ...peopleIds(content)]);
  for (const line of scene.lines ?? []) if (!speakers.has(line.who)) bad(where, `unknown speaker ${line.who}`);
  for (const card of scene.show ?? []) lintCard(where, card, ids, bad);
  for (const t of scene.offers?.tasks ?? []) if (!ids.tasks.has(t)) bad(where, `offers unknown task ${t}`);

  const exitIds = scene.exits.map(e => e.id);
  if (new Set(exitIds).size !== exitIds.length) bad(where, 'repeats an exit id');
  for (const b of scene.buttons ?? []) {
    const exit = scene.exits.find(e => e.id === b);
    if (!exit) bad(where, `button ${b} is not an exit`);
    else if (!exit.label) bad(`${where} exit ${b}`, 'a button needs a label');
  }
  for (const exit of scene.exits) lintExit(`${where} exit ${exit.id}`, exit, chapter, content, ids, speakers, bad);
  if (scene.hui) for (const exit of scene.exits) lintEarned(`${where} exit ${exit.id}`, exit, content, bad);
  for (const exit of scene.exits) lintStoryPay(`${where} exit ${exit.id}`, scene, exit, chapter, content, bad);
  // A 连环画 beat (rules/tell.mjs): the passage told in the chat, the panel on the stage.
  lintStory(where, scene.story, bad);
  for (const k of RETIRED) if (scene[k] != null) bad(where, `${k} is retired: the box plays the book's full text in \`story\``);
  // The rest of a passage a game stands inside: played after it, the scene's own (tasks.mjs, tell.mjs).
  // A list: read through its boards, part k after board k (rules/parts.mjs) — never more parts than boards to stand before them.
  if (scene.story_after != null) {
    afterParts(scene).forEach((part, k) => lintStory(`${where}.story_after${readThrough(scene) ? `[${k}]` : ''}`, part, bad));
    if (!scene.story || !(scene.show ?? []).some(c => c.card === 'board')) bad(where, 'story_after needs a story and a board the passage leads into');
    if (readThrough(scene) && afterParts(scene).length > sceneBoards(scene).length) bad(where, `story_after has ${afterParts(scene).length} parts for ${sceneBoards(scene).length} boards: each part follows a board`);
    if (readThrough(scene) && !afterParts(scene).length) bad(where, 'story_after is an empty list');
  }
  if (scene.panel) {
    // A story moment is never illustrated (his, 2026-09-29): the scene card is its words; pictures are the 图鉴's.
    if (scene.panel.art) bad(where, 'a scene has no picture — pictures are the 图鉴\'s (codex.json)');
    for (const lang of ['zh', 'en']) {
      const lines = scene.panel.caption?.[lang];
      if (!Array.isArray(lines) || lines.length < 2 || lines.length > 4 || lines.some(l => typeof l !== 'string' || !l.trim())) bad(where, `a panel caption is two to four lines in ${lang}`);
    }
  }
  const persons = new Set(peopleIds(content));
  for (const who of scene.people ?? []) if (!persons.has(who)) bad(where, `names unknown person ${who}`);
  if (scene.her != null && !content.world.companion?.forms?.[scene.her]) bad(where, `her form ${scene.her} is not the companion's`);
  for (const p of lintLooks(scene, pair, id => ID.test(id))) bad(where, p);
}

/* A passage (zh + en), with the companion's words marked ⟪…⟫ alike in both. */
/* The story never raises a 层 (Hanli, 2026-10-16: 「要让玩家去刷经验/修为等. 不要直接跳层」): in a 回 a choice fills no
   step (`fill`) and lifts no layer — the book's rises are stage quests (ladder.json caps.hui.<回>.gates). One rise stands:
   入门, 零层 to 一层 (the 小周天) — 零层 holds no 修为 (state.mjs addProgress), so it skips nothing. Its 修为: lintStoryPay. */
function lintEarned(where, exit, content, bad) {
  const first = content.ladder.tiers[0], r = exit.rise;
  const entry = first.zero && r === 1;
  if (r != null && !entry) bad(where, 'the story raises a layer: make it a stage quest (caps.hui.<回>.gates)');
  if (exit.fill != null) bad(where, 'the story fills a step to 圆满');
  const item = exit.grant?.item ? content.items?.items?.find?.(i => i.id === exit.grant.item) : null;
  if (item?.fill != null) bad(where, `grants ${item.id}, which fills a step to 圆满`);
}

/* No free 修为 from the story (Hanli 2026-11-09: 「不要白给修为, 除了像秘境埋土里那次, 剧情里明确写了突破的」 · 「剧情可以给修为,
   但要给的和玩一场小游戏差不多」). A story step pays one small game's 修为 — `{table: 'story'}`, sized by the rules
   (playpay.mjs storyPlay), never an authored number; an authored `progress` stands only where the story tells the gain:
   `narrated: {line, scene?}` quotes a line found word for word in that scene (its own unless `scene` names the one the way
   leads into). Every scene, every 卷. */
const toldIn = (scene) => {
  const out = [];
  const walk = (v, k = '') => {
    if (k.startsWith('_') || k === 'narrated') return;
    if (typeof v === 'string') { if (k === 'zh') out.push(v); return; }
    if (Array.isArray(v)) v.forEach(x => walk(x)); else if (v && typeof v === 'object') for (const [kk, x] of Object.entries(v)) walk(x, kk);
  };
  walk(scene);
  return out.join('\n');
};
export function lintGrantTold(where, grant, sceneOf, own, next, bad) {
  if (!grant) return;
  // A player's own made scene pays on its own table (MADE.tables: `branch`, capped at 20 — the model's, not the book's).
  if (MADE.tables.includes(grant.table)) return;
  const sized = grant.units > 0 || grant.progress > 0;
  if (grant.table === 'story' && (grant.progress != null || grant.units != null)) bad(where, 'a story step\'s 修为 is one small game\'s (the `story` table): it authors no progress, no size');
  // A lump (`gate`) is never written in the book (Hanli 2026-11-10: a story scene pays about what one small game pays, never a
  // lump): the one kept is a master `told` (balance.json master.xiuwei.told, with its why), laid on at load.
  if (grant.table === 'gate' && !grant.told) bad(where, 'a `gate` lump is a master told (balance.json master.xiuwei.told, with its why), else make it {table: \'story\'}');
  if (grant.told && !(grant.progress > 0)) bad(where, 'told: true, but balance.json master.xiuwei.told has no row for this exit');
  const n = grant.narrated;
  if (!n) {
    if (sized) bad(where, 'the story grants 修为 its words do not tell: make it {table: \'story\'}, or quote the line that tells the gain (narrated: {line})');
    return;
  }
  if (!sized) bad(where, 'narrated marks a sized 修为 gain the story tells: it needs units');
  if (typeof n.line !== 'string' || n.line.trim().length < 4) { bad(where, 'narrated.line quotes the line that tells the gain'); return; }
  if (n.scene != null && n.scene !== next) bad(where, `narrated.scene ${n.scene} is not where this way leads (${next ?? 'nowhere'})`);
  const told = n.scene != null ? sceneOf(n.scene) : own;
  if (!told) bad(where, `narrated.scene ${n.scene} does not exist`);
  else if (!toldIn(told).includes(n.line)) bad(where, `narrated.line 「${n.line}」 is not in ${told.id}'s words`);
}

/* No 修为 number in the book (Hanli 2026-11-10: 「所有和数值相关的都应该有公式推到, 不能手动定」): every grant, effect, meaning,
   win and pay the world authors declares a size (`units`, 体力-units at R where it is paid), never a `progress` above 0 — save
   the one an exit's `told` lays on from the master (content.mjs toldFolded). A share (the breakthrough's lost fraction) is not a
   修为 number; the balance's own tables are the master's (tools/numbers.mjs). Returns [{where, say}]. */
export function authoredXiuwei(content) {
  const out = [], skip = new Set(['balance', 'ladder', 'dir', 'world', 'book', 'dictionary']);
  const walk = (o, where) => {
    if (!o || typeof o !== 'object') return;
    if (typeof o.progress === 'number' && o.progress > 0 && !o.told) out.push({ where, say: `an authored 修为 number (progress ${o.progress}): declare a size (units), or a master told with its why` });
    for (const [k, v] of Object.entries(o)) if (!k.startsWith('_') && v && typeof v === 'object') walk(v, `${where}.${k}`);
  };
  for (const [k, v] of Object.entries(content)) {
    if (skip.has(k)) continue;
    // The pay tables are the master's (balance.json `pay`, folded into rewards.tables): only the rest of rewards.json is the book's.
    if (k === 'rewards') { const { tables, xiuwei_to_lingshi, ...rest } = v ?? {}; walk(rest, k); continue; }
    walk(v, k);
  }
  return out;
}
/* No 灵石 number in the book (batch 2, Hanli 2026-11-10: 「所有和数值相关的都应该有公式推到, 不能手动定」): a grant's 灵石 is a size
   (`ls`, minutes of income × I where it is paid), a price is the master table's (balance.json `prices`, from each item's class
   and level) — so a numeric `wealth`, or a `buy` · `sell` on a thing, is an error, save a master `economy.told` row (keyed by the
   path printed here, with its why) and a made scene's (Ling's, capped by its table at the rules). A path names a row by its id. */
export function authoredStones(content) {
  const out = [], told = content.balance?.master?.economy?.told ?? {}, skip = new Set(['balance', 'ladder', 'dir', 'world', 'book', 'dictionary']);
  const walk = (o, where) => {
    if (!o || typeof o !== 'object') return;
    if (typeof o.wealth === 'number' && o.wealth > 0 && !told[where]) out.push({ where, say: `an authored 灵石 number (wealth ${o.wealth}): declare a size (ls, minutes of income), or a master economy.told with its why` });
    if (typeof o.price === 'number' && !told[where]) out.push({ where, say: `an authored price (${o.price}): prices are the master table's (balance.json prices)` });
    for (const [k, v] of Object.entries(o)) if (!k.startsWith('_') && v && typeof v === 'object') walk(v, `${where}.${v.id && typeof v.id === 'string' ? v.id : k}`);
  };
  for (const [k, v] of Object.entries(content)) {
    if (skip.has(k)) continue;
    if (k === 'rewards') { const { tables, xiuwei_to_lingshi, ...rest } = v ?? {}; walk(rest, k); continue; }
    // A made scene's grant is Ling's (MADE: capped by its table where it is paid) — its chapter and its templates.
    if (k === 'templates') continue;
    // A made scene's grant is Ling's (MADE: capped by its table where it is paid).
    if (k === 'chapters') { for (const [id, ch] of Object.entries(v ?? {})) if (id !== MADE.chapter) walk(ch, `chapters.${id}`); continue; }
    // A price on a thing the master table does not price (balance.json `prices` folds onto every thing it holds).
    if (k === 'items') { for (const i of v?.items ?? []) for (const f of ['buy', 'sell']) if (i[f] > 0 && content.balance?.prices && content.balance.prices[i.id]?.[f] == null) out.push({ where: `items.${i.id}`, say: `a ${f} the master table never set: prices are balance.json's (tools/master.mjs pricesOf)` }); continue; }
    walk(v, k);
  }
  return out;
}
function lintStoryPay(where, scene, exit, chapter, content, bad) {
  if (MADE.tables.includes(exit.grant?.table) && chapter.id !== MADE.chapter && hasWorld(content.world.id)) bad(where, `the ${exit.grant.table} table is a made scene's: the book's steps pay {table: 'story'}`);
  lintGrantTold(where, exit.grant, id => chapter.scenes[id] ?? null, scene, exit.next ?? null, bad);
}

function lintStory(where, story, bad) {
  if (story == null) return;
  if (!pair(story)) { bad(where, 'a story needs zh and en'); return; }
  const marks = t => [(t.match(/⟪/g) ?? []).length, (t.match(/⟫/g) ?? []).length];
  const [zo, zc] = marks(story.zh), [eo, ec] = marks(story.en);
  if (zo !== zc || eo !== ec) bad(where, 'a story\'s ⟪ ⟫ do not pair');
  else if (zo !== eo) bad(where, `a story marks her words ${zo} times in zh, ${eo} in en`);
  // The same boxes in each language: a switch of language mid-passage goes on at the same beat (playOf).
  const boxes = (t) => t.split(/\n\s*\n/).filter((p) => p.trim()).length;
  if (boxes(story.zh) !== boxes(story.en)) bad(where, `a story plays ${boxes(story.zh)} boxes in zh, ${boxes(story.en)} in en`);
}

/* The game played a 节本 — a cut of the book's passage, the book's beside it as `…_full` — from
   2026-10-14 until 2026-10-26 (Hanli: the cut kept the setups and dropped the payoffs); the box
   plays the book's full text in `story` now, and the fields are gone. */
const RETIRED = ['story_full', 'story_after_full'];

function lintExit(where, exit, chapter, content, ids, speakers, bad) {
  if (!exit.means || typeof exit.means !== 'string') bad(where, 'needs plain-words means');
  const ways = ['next', 'stay', 'ends'].filter(k => exit[k] != null);
  if (ways.length !== 1) bad(where, 'needs exactly one of next, stay, ends');
  if (exit.next && !chapter.scenes[exit.next]) bad(where, `next ${exit.next} does not exist`);
  if (exit.ends && exit.ends !== chapter.id) bad(where, `ends ${exit.ends}, not its own chapter`);
  for (const rule of [exit.needs, exit.take]) {
    if (rule?.bag && !ids.items.has(rule.bag)) bad(where, `unknown item ${rule.bag}`);
    if (rule?.task && !ids.tasks.has(rule.task)) bad(where, `unknown task ${rule.task}`);
  }
  // `take.held`: taken if he still holds it, nothing if not (09-snow's 饭桶 and a pawned gourd).
  if (exit.take?.held != null && !(exit.take.held === true && exit.take.bag)) bad(where, 'take.held is true, with a bag item');
  if (exit.take && !exit.needs && !exit.take.held) bad(where, 'takes what it never checks for');
  // A board's grade (tasks.mjs win): a grade of the task it waits on, from the task's `marks`.
  if (exit.needs?.grade != null) {
    const marks = content.tasks.tasks.find(t => t.id === exit.needs.task)?.marks ?? {};
    for (const g of [exit.needs.grade].flat()) if (!Object.hasOwn(marks, g)) bad(where, `needs grade ${g}, which task ${exit.needs.task ?? '(none)'} does not mark`);
  }
  // A choice a thread sets up; a day that must pass since a mark of the chapter.
  if (exit.needs?.quest && !(content.quests ?? []).some(q => q.id === exit.needs.quest)) bad(where, `needs unknown quest ${exit.needs.quest}`);
  if (exit.needs?.day_after && !Object.values(chapter.scenes).some(sc => sc.exits.some(e => e.mark === exit.needs.day_after))) bad(where, `waits a day after ${exit.needs.day_after}, which no exit marks`);
  // The story lifts the realm to a layer of the first tier (core.mjs riseTo).
  const riseLayer = typeof exit.rise === 'object' && exit.rise ? exit.rise.layer : exit.rise;
  // 零层 is never risen to: a rise lifts out of it (state.mjs stepOfLayer).
  const riseStep = Number.isInteger(riseLayer) ? stepOfLayer(content, content.ladder.tiers[0].id, riseLayer) : -1;
  if (exit.rise != null && !(riseLayer >= 1 && riseStep >= 0 && riseStep < content.ladder.tiers[0].thresholds.length)) bad(where, 'rise is a layer of the first tier');
  if (typeof exit.rise === 'object' && exit.rise && exit.rise.full != null && exit.rise.full !== true) bad(where, 'rise.full is true');
  // A step after a step (`needs.mark`): some exit of the chapter sets that mark.
  // A mark another chapter's step set down counts (marks are the run's, not the chapter's): 古六's
  // 刮鞋底 reads 古三's `steps-steady`; so does one a board's grade writes (a task's `marks`).
  for (const m of [exit.needs?.mark, exit.needs?.no_mark].filter(Boolean)) if (!markSet(content, chapter, m)) bad(where, `needs mark ${m}, which no exit sets`);
  if (exit.once != null && !(exit.once === true && exit.mark)) bad(where, 'once is true, with a mark');
  if (exit.take?.wealth != null && !(Number.isInteger(exit.take.wealth) && exit.take.wealth > 0 && exit.needs?.wealth >= exit.take.wealth)) bad(where, 'takes stones it never checks for');
  if (exit.needs?.wealth != null && !(Number.isInteger(exit.needs.wealth) && exit.needs.wealth > 0)) bad(where, 'needs a whole number of stones');
  lintStory(where, exit.story, bad);
  for (const k of RETIRED) if (exit[k] != null) bad(where, `${k} is retired: the box plays the book's full text in \`story\``);
  // A choice turned down (core.mjs `snub`): its line, a mark to grey it by, and it stays.
  if (exit.snub != null && !(pair(exit.snub) && exit.mark && exit.stay)) bad(where, 'a snub needs its line in zh and en, a mark, and stay');
  // A name the story gives (core.mjs `names`): the save field, the name, and a refusal for any other.
  if (exit.names != null && !(typeof exit.names.field === 'string' && typeof exit.names.value === 'string' && exit.names.value && pair(exit.refuse))) bad(where, 'names needs field, value and a refuse line');
  // 恩仇簿: who (a person or a slot), 恩 · 仇 · 诺, and what, in both languages;
  // `said: true` keeps the player's last typed line with it (rules/ledger.mjs).
  // `settles` marks a 诺 to that person kept (or `kept: false`, broken).
  const persons = new Set(peopleIds(content));
  for (const e of exit.ledger ?? []) {
    if (!persons.has(e?.who)) bad(where, `a ledger entry names unknown person ${e?.who}`);
    if (!['恩', '仇', '诺'].includes(e?.kind)) bad(where, 'a ledger entry is 恩, 仇 or 诺');
    if (!pair(e?.what)) bad(where, 'a ledger entry needs what, zh and en');
    if (e?.said != null && e.said !== true) bad(where, 'a ledger entry\'s said is true');
  }
  for (const x of exit.settles ?? []) {
    if (!persons.has(x?.who)) bad(where, `settles names unknown person ${x?.who}`);
    if (x?.kept != null && typeof x.kept !== 'boolean') bad(where, 'settles kept is true or false');
  }
  if (exit.joins != null && (exit.joins !== true || !content.world.companion)) bad(where, 'joins is true, in a world with a companion');
  for (const k of ['sleeps', 'wakes']) if (exit[k] != null && (exit[k] !== true || !content.world.companion)) bad(where, `${k} is true, in a world with a companion`);
  if (exit.sleeps && exit.wakes) bad(where, 'sleeps or wakes, not both');
  if (exit.needs && !exit.refuse) bad(where, 'a need needs a refusal line');
  if (exit.breakthrough) {
    if (!exit.refuse) bad(where, 'a breakthrough needs a refusal line for the one not yet at the peak');
    if (chapter.gate == null) bad(where, `a breakthrough in ${chapter.id}, which has no gate`);
    else if (!content.ladder.tiers.some(t => t.gate === chapter.gate)) bad(where, `no tier on the ladder has gate ${chapter.gate}`);
  }
  if (exit.key != null) {
    const pool = Array.isArray(exit.key) ? exit.key : [exit.key];
    if (!pool.length) bad(where, 'a riddle pool needs a riddle');
    for (const key of pool) if (!content.riddles.zh.riddles[key]) bad(where, `unknown riddle ${key}`);
  }
  const game = gameOf(exit);
  if (game) {
    if (typeof game.id !== 'string' || !game.id) bad(where, 'a game needs an id');
    if (!GAME_KINDS.has(game.kind)) bad(where, `unknown game kind ${game.kind}`);
    if (game.kind === 'duel' && !ids.creatures.has(game.creature)) bad(where, `duels unknown creature ${game.creature}`);
    if (game.kind === 'duel' && !exit.withdrawn) bad(where, 'a duel needs a withdrawn line');
    if (game.retry != null && (game.retry !== true || game.kind !== 'duel')) bad(where, 'retry is true, on a duel');
  }
  if (exit.value && !VALUE_FIELDS.has(exit.value.field)) bad(where, `cannot set ${exit.value.field}`);
  if (exit.value?.gender != null) bad(where, 'the hero\'s gender is fixed (people.json hero): a value asks no gender');
  // 生辰 → 灵根 (rules/roots.mjs): read on the page's card, never with `set` or a value beside it.
  if (exit.born != null && (exit.born !== true || exit.value || exit.set)) bad(where, 'born is true, alone — no value, no set');
  // An exit that costs 体力 by itself (the prologue's steps are otherwise free): a whole number.
  if (exit.stamina != null && !(Number.isInteger(exit.stamina) && exit.stamina > 0 && exit.stamina <= content.rewards.stamina.max)) bad(where, 'stamina is a whole number within the pool');
  if (exit.mark != null && !ID.test(String(exit.mark))) bad(where, 'a mark is a lowercase id');
  if (exit.value) {
    // The page card draws `draw` of the pool per save, nothing preselected:
    // every offer a name that fits, in both languages, and never the same twice.
    const pool = exit.value.offers ?? [], n = exit.value.draw ?? pool.length;
    if (!Number.isInteger(exit.value.max_chars) || exit.value.max_chars < 1) bad(where, 'a value needs max_chars');
    if (!Number.isInteger(n) || n < 2 || n > pool.length) bad(where, `a value draws ${n} of ${pool.length} offers`);
    for (const o of pool) if (!o?.zh || !o?.en || [...o.zh].length > exit.value.max_chars) bad(where, `offer ${o?.zh ?? '?'} needs zh + en within max_chars`);
    if (new Set(pool.map(o => o?.zh)).size !== pool.length || new Set(pool.map(o => String(o?.en).toLowerCase())).size !== pool.length) bad(where, 'value offers repeat');
  }
  for (const [field, value] of Object.entries(exit.set ?? {})) {
    if (!SETTABLE[field]?.has(value)) bad(where, `cannot set ${field} to ${value}`);
  }
  for (const card of exit.show ?? []) lintCard(where, card, ids, bad);
  for (const line of exit.beat ?? []) if (!speakers.has(line.who)) bad(where, `unknown speaker ${line.who}`);
  lintGrant(where, exit.grant, content, ids, bad);
}

function lintCard(where, card, ids, bad) {
  if (!CARDS.has(card.card)) bad(where, `unknown card ${card.card}`);
  if (card.card === 'creature' && !ids.creatures.has(card.id)) bad(where, `shows unknown creature ${card.id}`);
  if (card.card === 'item') for (const id of card.ids ?? [card.id]) if (!ids.items.has(id)) bad(where, `shows unknown item ${id}`);
}

/* The catalog: a known kind, a picture on disk, a price never below its
   sell price, provinces the world knows, and one effect of the three —
   a key, a pill within its table, a wear on a slot the game has. */
/* The arts: one effect duel.js knows, a tier on the ladder, and every
   a scene's `grant.art` names one of them. */
function lintArts(content, bad) {
  const seen = new Set();
  for (const art of content.arts?.arts ?? []) {
    const where = `art ${art.id}`;
    if (seen.has(art.id)) bad(where, 'duplicate id');
    seen.add(art.id);
    if (!ART_EFFECTS.includes(art.effect)) bad(where, `unknown effect ${art.effect}`);
    if (!content.ladder.tiers.some(t => t.id === art.tier)) bad(where, `unknown tier ${art.tier}`);
  }
}

/* 出处 (cards.json `from`, cards.md): every card a player or a member can hold says where it comes
   from, and each source names a thing that exists — a scene, a board's task, a creature, an item,
   a party member. A card's `owner` is a member of party.json, or a creature (a foe's own art). */
const FROM_KINDS = { story: 'scene', beat: 'task', beast: 'creature', shop: 'item', tame: 'creature', summon: 'item', member: 'member', foe: 'creature', errand: 'quest' };
function lintFrom(content, bad) {
  const scenes = new Set(Object.values(content.chapters ?? {}).flatMap(ch => Object.keys(ch.scenes ?? {})));
  const has = {
    scene: id => scenes.has(id), task: id => content.tasks.tasks.some(t => t.id === id),
    creature: id => content.creatures.creatures.some(c => c.id === id), item: id => content.items.items.some(i => i.id === id),
    member: id => Boolean(content.party?.members?.[id]),
    quest: id => (content.quests ?? []).some(q => q.id === id),
  };
  // 灵田 · 狰 (lingtian.json zheng.stages[].card): a later stage's row (cards.json `_stage`) is his pet's own face, never collected — no 出处 asked
  // of it — and the table must name it (and name only cards that exist).
  const stageCards = new Set((content.lingtian?.zheng?.stages ?? []).map(s => s.card));
  for (const id of stageCards) if (!(content.cards?.cards ?? []).some(c => c.id === id)) bad(`lingtian zheng stage card ${id}`, 'is not a card of cards.json');
  for (const c of content.cards?.cards ?? []) {
    const where = `card ${c.id}`;
    if (c._stage && !stageCards.has(c.id)) bad(where, 'is marked `_stage` but lingtian.json zheng.stages does not name it');
    if (c.owner && !has.member(c.owner) && !has.creature(c.owner)) bad(where, `owned by unknown ${c.owner}`);
    if (!c._token && !c.gear && !c.lent && !c._stage && !(c.from ?? []).length) bad(where, 'says no 出处 (from)');
    if (c.gear && content.items.items.find(i => i.id === c.gear)?.effect?.strike !== c.id) bad(where, `the strike of ${c.gear}, which does not name it`);
    if (c.gear && (c.from ?? []).length) bad(where, 'a sword\'s strike comes from nowhere but the sword');
    // What a 随从 is (cards.json `_is`, 2026-10-27): its face says it, never guessed from kind (a man in armour is no 灵兽).
    if (c.kind === 'minion' && !content.cards?.is_words?.[c.is]) bad(where, `a 随从 says no known \`is\` (${c.is ?? 'none'})`);
    for (const f of c.from ?? []) {
      const key = FROM_KINDS[f.kind];
      if (!(f.kind in FROM_KINDS)) { bad(where, `from an unknown kind ${f.kind}`); continue; }
      if (key && !has[key](f[key])) bad(where, `from ${f.kind} names unknown ${key} ${f[key]}`);
      if (!['书', '游戏'].includes(f.src)) bad(where, `from ${f.kind} is neither 书 nor 游戏`);
      // A beast's gift is a card it fought him with (`_from`: 它拿这张牌打过你) — in its own deck.
      if (f.kind === 'beast' && !(content.creatures.creatures.find(k => k.id === f.creature)?.deck ?? []).includes(c.id)) bad(where, `from beast ${f.creature}, not in its deck`);
      // A 差事 fork's path's card (D-5, 秦雁's 回雁 · 先看风): its giver named (`who`), and that path the ONE thing that grants it —
      // no other path, quest, scene exit or shop (rules/core.mjs pay: a grant's `card`), so the side not chosen never holds it.
      if (f.kind === 'errand') lintErrandCard(content, c, f, where, bad);
    }
  }
  for (const [id, m] of Object.entries(content.party?.members ?? {})) {
    for (const k of m.deck ?? []) if (!(content.cards?.cards ?? []).some(c => c.id === k && c.owner === id)) bad(`party ${id}`, `deals ${k}, not a card of theirs`);
  }
}

function lintErrandCard(content, c, f, where, bad) {
  if (!pair(f.who)) bad(where, 'from errand names its giver (who), zh and en');
  const path = (content.quests ?? []).find(q => q.id === f.quest)?.fork?.paths?.find(p => p.id === f.path);
  if (path?.grant?.card !== c.id) bad(where, `from errand ${f.quest}: path ${f.path} does not grant it`);
  // Every grant in the quests, the scenes and the boards that names it (`card`).
  const count = v => (Array.isArray(v) ? v.reduce((n, x) => n + count(x), 0) : v && typeof v === 'object' ? (v.card === c.id ? 1 : 0) + Object.values(v).reduce((n, x) => n + count(x), 0) : 0);
  const givers = count(content.quests) + count(content.chapters) + count(content.tasks);
  if (givers !== 1) bad(where, `from errand — granted ${givers} times, not once`);
  if ((c.from ?? []).some(x => x.kind !== 'errand')) bad(where, 'from errand — and from nowhere else');
}

/* 丹药 (design.md § 丹药): every pill says its 阶 (`tier`, a realm of the ladder) and its 转 (一至九); a family
   (`of`) is one balance.json `pills` prices, and only for a pill that pays 修为. */
function lintPill(content, item, where, bad) {
  // 仙阶 (balance.json pills `by_tier`, story DESIGN § 六·五: 仙丹没有纹): a 阶 outside the ladder, and no 转 at all.
  if (offLadderTier(content, item.tier)) {
    if (item.zhuan != null) bad(where, `a pill of ${item.tier} has no 转 (zhuan)`);
  } else {
    if (!content.ladder.tiers.some(t => t.id === item.tier)) bad(where, `a pill's 阶 (tier) is a realm of the ladder, not ${item.tier}`);
    if (!(Number.isInteger(item.zhuan) && item.zhuan >= 1 && item.zhuan <= 9)) bad(where, 'a pill\'s 转 (zhuan) is a whole number, 一 to 九');
  }
  if (item.of != null && !(content.balance?.pills?.families ?? []).includes(item.of)) bad(where, `of an unknown pill family ${item.of}`);
  // A family pill carries what its family makes of it at its level (balance.json pills.effects, batch 2): 修为 (units at R of its
  // level), a heal or a mana in a fight — never a number of its own.
  if (item.of != null && content.balance?.pills?.effects && !content.balance.pills.effects[item.id]) bad(where, `a pill of family ${item.of} the master table never priced (node tools/numbers.mjs --apply)`);
}

/* 人间功课's meanings (gongke.json, rules/gongke.mjs): each kind named in both languages, its facts for her,
   its numbers within the chore tables, its thing a real item; the day's cap whole numbers. */
function lintGongke(content, bad) {
  const g = content.gongke;
  if (!g) return;
  const tables = content.rewards.tables, items = new Set(content.items.items.map(i => i.id));
  for (const [k, n] of Object.entries(g.per_day ?? {})) if (!Number.isInteger(n) || n < 0) bad('gongke per_day', `${k} must be a whole number`);
  for (const [kind, m] of Object.entries(g.kinds ?? {})) {
    const where = `gongke ${kind}`;
    if (!/^[a-z][a-z-]*$/.test(kind)) bad(where, 'a kind is a plain lowercase word');
    if (!m.name?.zh || !m.name?.en) bad(where, 'needs a name in zh and en');
    if (!m.about?.zh || !m.about?.en) bad(where, 'needs her facts (`about`) in zh and en');
    if ((m.ls ?? 0) > (tables.chore_kind?.ls ?? 0)) bad(where, 'pays over the chore_kind table');
    if (m.units != null && !(m.units >= 0)) bad(where, 'its 修为 is a size: units ≥ 0');
    if (m.item && !items.has(m.item)) bad(where, `leaves unknown item ${m.item}`);
    if (m.spring != null && !(Number.isInteger(m.spring) && m.spring >= 0)) bad(where, '`spring` (the 灵田 spring a done chore fills) is a whole number ≥ 0');
    // `own` (rules/chores.mjs ownOf): the chore's own pay — units of play and 灵石 on a table; a kind that has it adds no meaning pay.
    if (m.own) {
      const t = tables[m.own.table];
      if (!t) bad(where, `own pays on an unknown table ${m.own.table}`);
      else if ((m.own.ls ?? 0) > t.ls) bad(where, 'own pays over its table');
      // A size, never a 修为 number: `games` (small games where he stands) or `units` (体力 of play).
      if (!(m.own.games > 0 || m.own.units > 0)) bad(where, 'own needs `games` or `units`, a positive number');
      if (m.ls || m.progress || m.item || m.week) bad(where, 'a kind with `own` adds no meaning pay (it would meet the day\'s cap)');
    }
    if (m.week && (!Number.isInteger(m.week.days) || m.week.days < 1 || m.week.days > 7 || !m.week.name?.zh || !m.week.name?.en)) bad(where, 'a week is 1–7 days, named in zh and en');
    if (m.week && !tables.chore_week) bad(where, 'a week pays off the chore_week table, which is missing');
  }
}

function lintItems(content, bad) {
  const seen = new Set();
  // balance.json `prices` is every shop price: each names a thing that exists.
  for (const id of Object.keys(content.balance?.prices ?? {})) if (!content.items.items.some(i => i.id === id)) bad(`price ${id}`, 'prices an unknown item');
  // The slots (rules/wear.mjs): each a kind of its own, named in zh and en, carrying one of 攻 · 防 · 抗.
  for (const sl of content.items.slots ?? []) {
    if (!sl?.id || !sl.name?.zh || !sl.name?.en) bad(`slot ${sl?.id}`, 'a slot has an id and a name in zh and en');
    if (!['atk', 'def', 'ward'].includes(sl?.arms)) bad(`slot ${sl?.id}`, 'a slot carries atk, def or ward');
    if (sl?.id && !ITEM_KINDS.has(sl.id)) bad(`slot ${sl.id}`, 'a slot is an item kind (content.mjs ITEM_KINDS)');
  }
  const tiers = content.ladder.tiers.map(t => t.id), breakers = new Set(Object.values(content.ladder.breakthrough?.pill?.items ?? {}).flat());
  for (const item of content.items.items) {
    const where = `item ${item.id}`;
    if (seen.has(item.id)) bad(where, 'duplicate id');
    // Its level (batch 2, Hanli 2026-11-10: 「丹药, 物品都给一个级别吧」): 1–81 (L = realm × 9 + 层), and its 阶 the realm of it — a pill
    // a breakthrough reaches for (ladder.json breakthrough.pill.items) the realm it opens, at the top 层 of the one below (筑基丹 9).
    if (!(Number.isInteger(item.level) && item.level >= 1 && item.level <= 81)) bad(where, 'a level 1–81 (L = realm × 9 + 层)');
    else if (item.tier && tiers.includes(item.tier)) {
      const r = tiers.indexOf(item.tier), at = Math.floor((item.level - 1) / 9);
      if (at !== r && !(breakers.has(item.id) && at === r - 1 && item.level === r * 9)) bad(where, `its 阶 ${item.tier} is not the realm of level ${item.level}`);
    }
    seen.add(item.id);
    if (!ITEM_KINDS.has(item.kind)) bad(where, `unknown kind ${item.kind}`);
    // A test-only thing (`test: true`) says in its `_about` that it goes before launch (doc/status.md § Before launch).
    if (item.test != null && (item.test !== true || !/launch/i.test(item._about ?? ''))) bad(where, 'test is true, and its _about says it goes before launch');
    if (!item.art) bad(where, 'needs art');
    else if (!fs.existsSync(path.join(content.dir, item.art))) bad(where, `art ${item.art} is missing`);
    // A made thing (a 符 from paper) is sold in no province's shop and never bought back;
    // a visiting stall may carry it at its `buy` (Hanli 2026-10-15: the 货郎 sells 符 —
    // 钱掌柜's 符箓 are canon).
    if (item.reads != null && !content.scrolls?.scrolls?.[item.reads]) bad(where, `reads unknown scroll ${item.reads}`);
    if (item.made) {
      if (!content.items.items.some(i => i.id === item.made.from)) bad(where, `made from unknown item ${item.made.from}`);
      if (item.made.anywhere_from && !content.ladder.tiers.some(t => t.id === item.made.anywhere_from)) bad(where, `made anywhere from unknown tier ${item.made.anywhere_from}`);
      if ((item.sold ?? []).length || item.sell != null) bad(where, 'a made thing is not sold');
      if (item.buy != null && (!Number.isInteger(item.buy) || item.buy < 0)) bad(where, 'buy must be a whole number');
    } else if (!Number.isInteger(item.buy) || !Number.isInteger(item.sell) || item.buy < 0 || item.sell < 0) bad(where, 'buy and sell must be whole numbers');
    else if (item.buy < item.sell) bad(where, `buys for ${item.buy}, below its sell price ${item.sell}`);
    for (const province of item.sold ?? []) if (!content.dictionary.provinces[province]) bad(where, `sold in unknown province ${province}`);
    if (item.kind === 'pill') lintPill(content, item, where, bad);
    const e = item.effect;
    if (!e) continue;
    // Arms are the fight's own numbers: 攻 on a weapon (with the root it
    // lends), 防 on a 法衣, 抗 on a 佩. Everything else is one plain effect.
    const arms = ['atk', 'def', 'ward'].filter(k => e[k] != null);
    // 伤势 and 强化 were cut (redesign-v2 § 四): no `mend`, no `temper`.
    const kinds = ['key', 'units', 'wear', 'charm', 'core', 'learn', 'pouch', 'card', 'fight', 'waive', 'kailu'].filter(k => e[k] != null);
    // A pill the master declares an exception (master.pills.exceptions, with its why): its heal and its 修为 together.
    const both = item.kind === 'pill' && content.balance?.master?.pills?.exceptions?.[item.id] && kinds.length === 2 && kinds.includes('fight') && kinds.includes('units');
    if (!both && kinds.length + (arms.length ? 1 : 0) !== 1) bad(where, 'an effect is one of key, units (修为, a size), wear, charm, core, learn, pouch, card, fight, waive, kailu, or arms (atk, def, ward)');
    // `kailu`: `lift`, the next 开炉 a grade up, the thing spent with it (净炉符, rules/fantong.mjs liftOf); `fuel`, 炉炭, bought and fed with the pot (fantong.json `fuel`).
    if (e.kailu != null && !['lift', 'fuel'].includes(e.kailu)) bad(where, 'kailu is lift or fuel');
    // `waive`: one cost of that kind not paid, the thing spent instead (饱嗝令, rules/core.mjs spendStamina) — a kind with a cost.
    if (e.waive != null && !(content.rewards?.stamina?.cost?.[e.waive] != null && staminaCost(content, e.waive) > 0)) bad(where, `waives ${e.waive}, which costs nothing`);
    // A pill for the 丹囊 (battle.js § pills): one whole number, 气血 (`heal`) or 灵力 (`mana`), on a pill.
    if (e.fight != null && (item.kind !== 'pill' || Object.keys(e.fight).length !== 1 || !['heal', 'mana'].some(k => Number.isInteger(e.fight[k]) && e.fight[k] > 0))) bad(where, 'a fight effect is a pill\'s heal or mana, a whole number above zero');
    // A thing bought for the card it carries (2026-10-16, cards.md: 每张牌都在剧情里收集或者购买): the card names this item as its shop.
    if (e.card != null) {
      const c = (content.cards?.cards ?? []).find(x => x.id === e.card);
      if (!c || c._token) bad(where, `carries unknown or token card ${e.card}`);
      else if (!(c.from ?? []).some(f => f.kind === 'shop' && f.item === item.id)) bad(where, `card ${e.card} does not name ${item.id} as its shop`);
    }
    // A bigger 储物袋: whole slots, on a thing of the kind (rules/pouch.mjs).
    if (e.pouch != null && (!Number.isInteger(e.pouch) || e.pouch < 1 || item.kind !== 'pouch')) bad(where, 'pouch is a whole number of slots above zero, on a pouch');
    if (e.learn != null && (e.learn !== 'wangqi' || ![1, 2].includes(e.level) || !content.ladder.tiers.some(t => t.id === e.tier))) bad(where, 'learn is wangqi, level 1 or 2, at a tier the ladder knows');
    if (arms.length > 1) bad(where, 'arms are one of 攻, 防 or 抗');
    for (const k of arms) {
      if (k !== 'ward' && (!Number.isInteger(e[k]) || e[k] < 1)) bad(where, `${k} must be a whole number above zero`);
      if (ARM_SLOTS.get(item.kind) !== k) bad(where, `${k} belongs to a thing worn in a slot that carries it (${[...ARM_SLOTS].filter(([, a]) => a === k).map(([s]) => s).join(' · ')}), not a ${item.kind}`);
    }
    if (e.ward != null) {
      for (const [el, n] of Object.entries(e.ward)) {
        if (!ELEMENTS.includes(el)) bad(where, `wards unknown element ${el}`);
        if (!Number.isInteger(n) || n < 1) bad(where, `wards ${el} by ${n}, not a whole number above zero`);
      }
    }
    if (e.root != null && !ELEMENTS.includes(e.root)) bad(where, `lends unknown root ${e.root}`);
    if (e.root != null && e.atk == null) bad(where, 'a root is lent by a weapon, which needs its 攻');
    // A 天材地宝: the element it lends the day a treasure is bound with it.
    if (e.core != null && !ELEMENTS.includes(e.core)) bad(where, `binds unknown element ${e.core}`);
    if (e.charm != null && !item.made) bad(where, 'a charm is made, never sold');
    // A 符 goes into a fight as the card of its own id (rules/cards.mjs § 装备入局).
    const charmCard = e.charm != null ? (content.cards?.cards ?? []).find(c => c.id === item.id) : null;
    if (e.charm != null && !(charmCard?.charm && charmCard._token)) bad(where, 'a charm needs a card of its id, marked charm and _token, to be cast in a fight');
    if (e.progress != null) bad(where, `progress ${e.progress}: an authored 修为 number — declare a size (units)`);
    if (e.units != null) {
      if (!content.rewards.tables[e.table]) bad(where, `unknown reward table ${e.table}`);
      if (!(e.units > 0)) bad(where, 'a 修为 size is units above 0');
    }
    if (e.wear != null && !WEAR_SLOTS.has(e.wear)) bad(where, `cannot wear on ${e.wear}`);
    // A thing only she wears names which of her three slots it takes (rules/wear.mjs herSlot).
    if (e.wear != null && e.wear !== 'abode' && !ARM_SLOTS.has(item.slot)) bad(where, `a thing she wears names its slot: ${[...ARM_SLOTS.keys()].join(', ')}`);
    // What a thing worn by a companion lifts: one point on her card, 攻 or
    // 气血 (+2/+2 won 97%, so kept small).
    if (e.lift != null) {
      if (e.wear == null) bad(where, 'a lift is worn by a companion — it needs wear');
      const keys = Object.keys(e.lift), k = keys[0];
      if (keys.length !== 1 || !((k === 'atk' || k === 'hp') && e.lift[k] === 1)) bad(where, 'a lift is atk or hp by 1');
    }
  }
}

function unreachable(chapter) {
  const seen = new Set();
  const walk = id => {
    if (!id || seen.has(id) || !chapter.scenes[id]) return;
    seen.add(id);
    for (const exit of chapter.scenes[id].exits) walk(exit.next);
  };
  walk(chapter.first_scene);
  return Object.keys(chapter.scenes).filter(id => !seen.has(id));
}

function endsSomewhere(chapter) {
  return Object.values(chapter.scenes).some(s => s.exits.some(e => e.ends === chapter.id));
}

/* ── CLI ── */

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [verb, world] = process.argv.slice(2);
  if (verb !== 'lint') { console.error('usage: node content.mjs lint [world]'); process.exit(2); }
  let total = 0;
  for (const id of world ? [world] : listWorlds()) {
    const problems = lint(loadWorld(id));
    for (const p of problems) console.log(`${id}: ${p}`);
    console.log(problems.length ? `${id}: ${problems.length} problem(s)` : `${id}: world ok`);
    total += problems.length;
  }
  process.exit(total ? 1 : 0);
}
