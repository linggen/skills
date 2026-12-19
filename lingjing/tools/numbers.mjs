// numbers.mjs — 数值系统, phase 1: one validator for every number in the world (Hanli 2026-10-27: 「所有物品, 任务的数值
// 请写一个工具进行校验. 要统一服务游戏时长, 经济等… 全局校验游戏数值, 平衡战斗力, 游戏难易, 时长的」; design.md § 数值系统).
//
// It loads the world as the rules do (content.mjs withBalance) and puts every number in the system's own units:
//   - 修为 as a share of the layer where he meets it, and as the minutes of board play it equals at that layer;
//   - 灵石 as minutes of the typical player's income there, and against what the shops ask;
//   - fight power as the careful bot's win rate against the band for that beat (tools/story-fights.mjs);
//   - time per 回 and per layer from the model players (tools/balance.mjs).
// Nothing is re-derived here: every pay is asked of the rules themselves (core.mjs paysOf, playpay.mjs playGrant ·
// workGrant · chorePlay) on a save standing at that layer, so a change to the pay rules shows up without a change
// here. It changes no number (phase 2 is `--apply`, design.md § 数值系统).
//
//   node tools/numbers.mjs              the summary: the layers, the 回, the red list
//   node tools/numbers.mjs --write      worlds/jiuding/levels/numbers.json for the 游戏厅's 数值 page (fights weighed)
//   node tools/numbers.mjs --fights N   weigh the fights over N deals (default 30 with --write; slow: ~2 min)
//   node tools/numbers.mjs --check      hard errors only (a NaN, a negative price…): exit 1 (tests/numbers.test.mjs)
//   node tools/numbers.mjs --json       the report as JSON on stdout
//   node tools/numbers.mjs --apply      phase 2: what the master table (balance.json `master`, tools/master.mjs) derives,
//                                       as a diff against balance.json — a dry run; with --write it is written, then the
//                                       model's 回 days and the red list are run again on it (and numbers.json written)
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { authoredStones, authoredXiuwei, levelLint, loadContent, withBalance } from '../scripts/content.mjs';
import { paysOf } from '../scripts/rules/core.mjs';
import { chorePlay, errandGrant, incomeAt, levelOf, playGrant, rateOfLevel, stoneLevel, secludeHour, sizedUnits, storyPlay, unitsPay, wallGrant, workGrant } from '../scripts/rules/playpay.mjs';
import { effectGrant, modelErrand } from '../scripts/rules/errands.mjs';
import { ownXiuwei } from '../scripts/rules/chores.mjs';
import { wallOf } from '../scripts/rules/rotation.mjs';
import { huiOrder, huiLabel, huiOf, chapterHuis } from '../scripts/rules/hui.mjs';
import { chances, fuelCap, realmOf } from '../scripts/rules/fantong.mjs';
import { odds } from '../scripts/rules/fantong-roll.mjs';
import { BALANCE_FILE, balanceText, bookWalk, grindLayers, play, playersOf, sealedBeat, table as paceTable } from './balance.mjs';
import { derive, diffOf, inputsOf, lineWalk } from './master.mjs';
import { boardLine, lineGrant, linePay, linesOf, lineWorld } from '../scripts/rules/lines.mjs';
import { dayKey, lineStart, lockedOf } from '../scripts/state.mjs';
import { historyRows, storyCellOf, storyCells } from '../scripts/story-cell.mjs';

export const OUT = new URL('../worlds/jiuding/levels/numbers.json', import.meta.url);
const FIXTURE = new URL('../tests/fixtures/saves/waimen.json', import.meta.url);
const NOW = new Date('2026-10-27T03:00:00Z');

/* The targets the numbers are judged against — phase 2's master table (design.md § 数值系统). balance.json
   `play_pay.hours` and `play_pay.games` win where the world declares them (2026-10-27); these are the fallbacks.
   `hours`: 练气一层's play hours and the step a layer (ling-mem 3m6p5mNIpx); `games`: the small games' share of a
   layer's 修为 and of its time; `band`: a story fight's first meeting, bare (tests/fight-band.test.mjs BARE), and a
   pool's (fight-band-pools.test.mjs BARE) — the fight bands live in those tests, not in balance.json. */
export const TARGET = {
  hours: { first: 2, step: 1 },
  games: { xiuwei: 0.6, time: 0.35 },
  band: { story: [0.3, 0.62], pool: [0.25, 0.68] },
};
/* Where a number turns red. */
export const LIMITS = {
  thing_pct: 0.1, // one pill, board or errand worth more than this share of the layer he meets it on
  hours_off: 0.5, // a layer's hours more than this far (×) from the target
  claim_off: 0.33, // a text's stated amount more than this far (×) from the number
  gear_off: 2, // an arm's 灵石 a point more than this many times (or under 1/this) its kind's median
  card_off: 3,
  shop_wait: 2, // a shop's thing the typical player has earned only this many 古 回 after it is sold // a minion's 攻+血 this far over its cost's median
  fight_slack: 0.08, // a fight's bot win rate outside its band by more than this (the deals' noise)
  gate_wait: 40, // a stage quest's wait, minutes of play — about one sitting (Hanli 2026-10-27, 古五's 渡口)
  // (`source_x`, any source over 3 small games, retired 2026-11-10: it was red on 95 designed rows — a night's 闭关, the pills
  // from 三转 up. A source is weighed against its own declared size now: sources() and master.xiuwei.classes.)
};

const round = (x, d = 0) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
const zh = v => (typeof v === 'string' ? v : v?.zh ?? '');
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

/* ── where he stands ── */

const tierOf = (content, id) => content.ladder.tiers.find(t => t.id === id);
/* A layer as the book names it (练气 counts from 零层) → the state's step. */
const stepOf = (content, tier, layer) => layer - (tierOf(content, tier)?.zero ? 0 : 1);
const layerName = (content, tier, step) => `${zh(tierOf(content, tier)?.name) || tier}${tierOf(content, tier)?.zero ? step : step + 1}层`;
const keyOf = at => `${at.tier}:${at.step}`;
/* 零层 takes no 修为: a thing met there is weighed on the first layer that pays it. */
const paying = (content, at) => (at && tierOf(content, at.tier)?.zero && at.step === 0 ? { ...at, step: 1 } : at);

/* A save standing at the start of a layer: the fixture past 入门, nothing locked. */
function saveAt(base, at) {
  const s = structuredClone(base);
  Object.assign(s, { tier: at.tier, step: at.step, progress: 0 });
  delete s.stretch; delete s.plays;
  return s;
}

/* Every 回 of 卷一 in the book's order. */
function huisOf(content) {
  const ids = new Set();
  for (const ch of Object.values(content.chapters).filter(c => c.juan === 1)) for (const h of chapterHuis(content, ch)) ids.add(h);
  return [...ids].sort((a, b) => huiOrder(content, a) - huiOrder(content, b));
}

/* The layer each 回 holds him on: its stage quest's (the lowest gate), else its cap; a 今 interlude takes the 古 回
   before it; before the first cap, 零层. */
export function huiLayers(content) {
  const caps = content.ladder.caps?.hui ?? {}, out = {};
  let last = { tier: content.ladder.tiers[0].id, step: 0 };
  for (const h of huisOf(content)) {
    const c = huiOf(content, h)?.line === 'gu' ? caps[h] : null;
    if (c) {
      const gates = (c.gates ?? []).map(g => ({ tier: g.tier ?? c.tier, step: stepOf(content, g.tier ?? c.tier, g.layer) }));
      last = gates.length ? gates.sort((a, b) => a.step - b.step)[0] : { tier: c.tier, step: stepOf(content, c.tier, c.layer) };
    }
    out[h] = last;
  }
  return out;
}

/* ── the units, layer by layer ── */

/* The boards that are played, one a place a game plays a task: the story's (its cells in the levels table, story-cell.mjs, by
   回 in the book's order; the kind its game's), then a live row of games.json naming a task as another game or off the story (a
   place's board, a camera `alt`). [{ task, mechanic }]. */
function playedBoards(content) {
  const live = (content.games?.games ?? []).filter(g => !g.replaced && !g.cut);
  const kind = id => live.find(g => g.id === id && g.mechanic)?.mechanic ?? null;
  const story = storyCells(content).map((r, i) => [r, i]).sort(([a, i], [b, j]) => huiOrder(content, a.story.hui) - huiOrder(content, b.story.hui) || i - j)
    .map(([r]) => ({ task: r.story.task, mechanic: kind(r.game) }));
  const off = live.filter(g => g.task && storyCellOf(content, g.task)?.game !== g.id).map(g => ({ task: g.task, mechanic: g.mechanic }));
  return [...story, ...off];
}
/* One task a play kind is played on (the rate a minute is asked of playGrant through it): the story's first board of the kind. */
function kindTasks(content) {
  const out = new Map();
  for (const b of playedBoards(content)) {
    const t = content.tasks.tasks.find(x => x.id === b.task);
    if (t && b.mechanic && !out.has(b.mechanic)) out.set(b.mechanic, t);
  }
  return out;
}

/* 修为 a minute of board play here: the median over the kinds, each as playGrant pays a three-star first play. */
function playRate(content, s, kinds) {
  const rates = [...kinds.values()].map(t => playGrant(content, s, t.id, t, NOW, 3)).filter(g => g?.minutes).map(g => g.progress / g.minutes);
  return median(rates) ?? 0;
}

/* A day of sitting: one night's 闭关 (rewards.json seclusion `rest_hours`, an hour's share of the layer — rules/seclusion.mjs). */
function nightOf(content, s) {
  const r = content.rewards.seclusion;
  return paysOf(content, s, NOW, { table: 'seclusion', progress: Math.floor(r.rest_hours * (secludeHour(content, s) ?? 0)) })?.progress ?? 0;
}

/* The model's days on each layer, per player, and the typical player's 灵石 a minute there (the day's end layer). */
function modelLayers(content) {
  const out = {};
  // The players the pacing tool plays (balance.mjs playersOf: the economy's when model.econ.on).
  for (const [who, p] of Object.entries(playersOf(content))) {
    let prev = 0;
    for (const [d, D] of play(content, p).ledger.entries()) {
      if (!D.at) continue;
      const k = keyOf(D.at), row = (out[k] ??= {});
      const minutes = d === 0 ? p.first_minutes : p.minutes;
      row[who] = row[who] ?? { days: 0, minutes: 0, ls: 0 };
      row[who].days += 1; row[who].minutes += minutes; row[who].ls += D.earned - prev;
      prev = D.earned;
    }
  }
  return out;
}

/* The target hours for a layer: 练气 only — the curve above it is phase 2's knob. */
function targetHours(content, at) {
  if (tierOf(content, at.tier)?.zero && at.step === 0) return null;
  const row = content.balance.play_pay?.hours?.[at.tier] ?? content.balance.play_pay?.hours?.default;
  if (row != null) return Array.isArray(row) ? row[at.step] ?? row.at(-1) : row;
  return at.tier === content.ladder.tiers[0].id ? TARGET.hours.first + (at.step - 1) * TARGET.hours.step : null;
}
/* The master table's curve for a layer, before the pace fit (tools/master.mjs fitHours). */
function curveHours(content, at) {
  const H = content.balance.master?.lines?.gu?.hours;
  if (!H || (tierOf(content, at.tier)?.zero && at.step === 0)) return null;
  return at.tier === content.ladder.tiers[0].id ? H.qi[at.step] ?? null : null;
}
const gamesOf = content => ({ xiuwei: content.balance.play_pay?.games?.share ?? TARGET.games.xiuwei, time: content.balance.play_pay?.games?.time ?? TARGET.games.time });

/* Every layer of 卷一 (练气一层…九层, 筑基's three) in its units. */
export function layersOf(content, base) {
  const kinds = kindTasks(content), model = modelLayers(content), out = [], G = gamesOf(content);
  const tiers = content.ladder.tiers.slice(0, 2);
  for (const t of tiers) for (let step = 0; step < t.thresholds.length; step++) {
    const at = { tier: t.id, step }, s = saveAt(base, at), need = t.thresholds[step], z = Boolean(t.zero && step === 0);
    const rate = playRate(content, s, kinds), m = model[keyOf(at)] ?? {};
    const ty = m.typical;
    // A minute of all play, by the play rule: the games' 60% of the 修为 over their 35% of the time.
    const perMin = rate * G.time / G.xiuwei, chore = chorePlay(content, s, 'day') ?? 0;
    const gamesHours = perMin && need ? need / perMin / 60 : null;
    // …and with one daily 功课 on top, at the typical player's minutes a day.
    const day = content.balance.model.players.typical.minutes, choreDays = perMin && need ? need / (day * perMin + chore) : null;
    out.push({
      key: keyOf(at), name: layerName(content, t.id, step), ...at, need, prev: out.at(-1) ? { name: out.at(-1).name, need: out.at(-1).need } : null,
      // 零层 takes no 修为 (state.mjs addProgress): nothing a layer pays lands there.
      zero: z, rate: z ? 0 : round(rate, 2), night: z ? 0 : nightOf(content, s),
      chore_day: chorePlay(content, s, 'day'), chore_week: chorePlay(content, s, 'week'), chore_month: chorePlay(content, s, 'month'),
      haunt: z ? 0 : paysOf(content, s, NOW, content.rewards.tables.haunt ? { table: 'haunt', progress: content.rewards.tables.haunt.progress } : null)?.progress ?? 0,
      errand: z ? 0 : errandGrant(content, s)?.progress ?? 0,
      // A wall's posted tag (quests/wall.json), and the day's posts together — about a day's 功课.
      wall_tag: z ? 0 : wallTag(content, s), wall_day: z ? 0 : wallDay(content, s),
      target_h: targetHours(content, at), curve_h: curveHours(content, at), rule_h: round(gamesHours, 1), chore_h: round(choreDays && (choreDays * day) / 60, 1), chore_days: round(choreDays, 1),
      model_days: Object.fromEntries(Object.entries(m).map(([w, r]) => [w, r.days])),
      model_h: ty ? round(ty.minutes / 60, 1) : null,
      ls_min: ty?.minutes ? round(ty.ls / ty.minutes, 2) : null,
    });
  }
  return out;
}

/* The walls' tags as quests (rules/rotation.mjs wallOf: rebuilt from an id of NOW's day), each with its wall. */
const wallTags = content => (content.walls ?? []).flatMap(w => (w.pool ?? []).map(e => ({ wall: w, q: wallOf(content, `wall-${dayKey(NOW).replaceAll('-', '')}-${e.id}`) }))).filter(x => x.q);
/* One wall tag's 修为 here (the first wall's), and a day's posts of every wall together. */
function wallTag(content, s) { const t = wallTags(content)[0]; return t ? wallGrant(content, s, t.q)?.progress ?? 0 : 0; }
function wallDay(content, s) {
  return (content.walls ?? []).reduce((n, w) => { const t = wallTags(content).find(x => x.wall.id === w.id); return n + (t ? (wallGrant(content, s, t.q)?.progress ?? 0) * Math.min(w.posts ?? 3, (w.pool ?? []).length) : 0); }, 0);
}

/* ── where a thing is met ── */

/* The scene a games.json row's board is played at: its task's cell in the levels table (story-cell.mjs); a row the story replaced
   (`replaced`, its history) keeps the scene it was played at then; any other row is no story board. */
const boardScene = (content, g) => (g.replaced ? g.scene : storyCellOf(content, g.task)?.story.scene);
const sceneHuiOf = content => { const m = new Map(); for (const ch of Object.values(content.chapters)) for (const sc of Object.values(ch.scenes)) m.set(sc.id, sc.hui ?? null); return m; };
const earliest = (content, huis) => huis.filter(Boolean).sort((a, b) => huiOrder(content, a) - huiOrder(content, b))[0] ?? null;

/* The 饭桶's rows gated `after` a scene (仙丹: 01-end, 卷一's last) — after 卷一, so never weighed in it. */
const laterOnly = content => new Set((content.fantong?.book?.rows ?? []).filter(r => r.after).map(r => r.item));

/* Each item's first 回 and how: a scene's grant, an errand's, a board's gift, a shop's shelf. */
export function itemsMet(content) {
  const hui = sceneHuiOf(content), met = new Map(), add = (id, h, how) => { if (id && h) (met.get(id) ?? met.set(id, []).get(id)).push({ hui: h, how }); };
  for (const ch of Object.values(content.chapters)) for (const sc of Object.values(ch.scenes)) for (const e of sc.exits ?? []) {
    add(e.grant?.item, sc.hui, 'story');
    for (const id of Object.keys(e.grant?.more ?? {})) add(id, sc.hui, 'story');
  }
  for (const q of content.quests.map(modelErrand)) add(q.grant?.item, content.balance.model.errands_at?.[q.id], 'errand');
  for (const g of [...playedBoards(content), ...historyRows(content.games)]) for (const id of Object.keys(content.tasks.tasks.find(t => t.id === g.task)?.gives?.bag ?? {})) add(id, hui.get(boardScene(content, g)), 'board');
  for (const [id, h] of shopsMet(content)) add(id, h, 'shop');
  // The 饭桶's (开炉's) pools, from the scene that hands it over. (rewards.json `drop_tables` stay for the 秘境 roguelite to come,
  // design.md § Backlog: since the rerun was retired, 2026-10-28, nothing drops from them.)
  // A row gated `after` a scene (仙丹: 01-end, 卷一's last) is met nowhere in 卷一 — it waits for that scene's next 回.
  const after = laterOnly(content);
  const fantong = new Set((content.fantong?.book?.rows ?? []).map(r => r.item)); // the item book is the pool (2026-11-12)
  for (const i of content.items.items) {
    if (fantong.has(i.id) && !after.has(i.id)) add(i.id, hui.get(content.balance.model.fantong_from), 'fantong');
  }
  // The 旁炉's batches (rules/panglu.mjs), from the scene that gives it (panglu.json `after`).
  for (const o of Object.values(content.panglu?.outs ?? {})) add(o.item, hui.get(content.panglu.after), 'panglu');
  // A beast's loot (creatures.json `loot`): from the 回 its pool first holds it (a pool row's `from`, else the first 回 whose
  // map holds a place of that pool) — 2026-11-10, batch 2: an item's level is where it is first met.
  const places = placesMet(content), creatures = new Map(content.creatures.creatures.map(c => [c.id, c]));
  for (const d of Object.values(content.places)) for (const [pid, pool] of Object.entries(d.pools ?? {})) {
    const at = earliest(content, d.places.filter(p => p.has?.pool === pid).map(p => places.get(p.id)));
    for (const b of pool.beasts ?? []) for (const l of creatures.get(b.creature)?.loot ?? []) add(l.item, b.from ?? at, 'loot');
  }
  // 人间功课's things (gongke.json kinds' `item`): from the first 回 he hands a chore in (入门's — the 回 that holds the 饭桶).
  for (const m of Object.values(content.gongke?.kinds ?? {})) add(m.item, hui.get(content.balance.model.fantong_from), 'gongke');
  return id => { const all = met.get(id) ?? []; const h = earliest(content, all.map(x => x.hui)); return h ? { hui: h, how: all.find(x => x.hui === h).how, all: [...new Set(all.map(x => `${x.hui} ${x.how}`))] } : null; };
}

/* Every string under a node: the ids a pool or a drop table can hand out. */
const idsIn = (node, out = new Set()) => { if (typeof node === 'string') out.add(node); else if (node && typeof node === 'object') for (const v of Object.values(node)) idsIn(v, out); return out; };

/* Each place → the first 回 whose chapter map holds it. */
function placesMet(content) {
  const firstHui = new Map();
  for (const ch of Object.values(content.chapters).filter(c => c.juan === 1)) {
    const h = earliest(content, chapterHuis(content, ch));
    for (const id of ch.map?.places ?? []) if (!firstHui.has(id) || huiOrder(content, h) < huiOrder(content, firstHui.get(id))) firstHui.set(id, h);
  }
  return firstHui;
}

/* Every shop's goods → the first 回 he can buy them (a place's own `has.shop`, its province's catalog, a visiting shop). */
export function shopsMet(content) {
  // A shelf is the 灵石's (rules/locks.mjs: before them a shop shows nothing and Trade is refused): a place's shop sells
  // from the first scene whose chapter map holds it with 灵石 open — not the first map that shows it. A visiting shop
  // (`has.visitor`, rules/visiting.mjs) stands only while that map is walled (`home`); its goods and its turning `odd`.
  const open = new Map(), walled = new Map();
  let hui = null;
  for (const w of bookWalk(content)) {
    if (w.hui) hui = w.hui;
    if (!hui || lockedOf(content, { chapter: w.chapter, scene: w.id }).includes('wealth')) continue;
    const map = content.chapters[w.chapter]?.map;
    for (const id of map?.places ?? []) for (const into of map.home ? [open, walled] : [open]) if (!into.has(id)) into.set(id, hui);
  }
  const out = new Map(), sell = (ids, h) => { for (const id of ids) if (!out.has(id) || huiOrder(content, h) < huiOrder(content, out.get(id))) out.set(id, h); };
  for (const d of Object.values(content.places)) for (const p of d.places) {
    const shop = p.has?.shop, visitor = typeof p.has?.visitor === 'object' ? p.has.visitor : null;
    if (shop && open.has(p.id)) sell(shop === true ? content.items.items.filter(i => (i.sold ?? []).includes(d.province)).map(i => i.id) : shop.goods ?? [], open.get(p.id));
    if (visitor && walled.has(p.id)) sell([...(visitor.goods ?? []), ...(visitor.odd ?? [])], walled.get(p.id));
  }
  return out;
}

/* ── the sources ── */

/* A row in the layer's units: `xw` 修为 and `ls` 灵石 as paid at `at`. */
function inUnits(row, L) {
  const pct = L?.need ? row.xw / L.need : null;
  return { ...row, layer: L?.name ?? null, pct: round(pct, 3), play_min: L?.rate ? round(row.xw / L.rate, 1) : null, ls_min: L?.ls_min && row.ls ? round(row.ls / L.ls_min, 1) : null };
}

function pills(ctx) {
  const { content, layerAt, met, saveFor } = ctx;
  const later = laterOnly(content);
  return content.items.items.filter(i => i.kind === 'pill' && (i.effect?.units || i.effect?.progress) && (i.juan ?? 1) <= 1 && !(later.has(i.id) && !met(i.id))).map(i => {
    const where = met(i.id), at = where ? paying(content, layerAt(where.hui)) : null;
    const xw = at ? paysOf(content, saveFor(at), NOW, effectGrant(i.effect))?.progress ?? 0 : null;
    const L = at ? ctx.layer(at) : null;
    const price = i.buy ?? 0;
    // A family pill (batch 2): its family's share of the need at ITS level (balance.json pills, tools/master.mjs pillsOf) — what
    // the rules should pay wherever it is eaten (`want_xw`), and that in nights of 闭关 at its level.
    const family = Boolean(i.of && content.balance?.pills?.effects?.[i.id]?.units && i.effect.level);
    const want_xw = family ? round(i.effect.units * rateOfLevel(content, i.effect.level)) : null;
    const night = content.balance?.play_pay?.seclusion?.night ?? 0;
    const nights = family && night ? round(i.effect.units / night, 2) : null;
    return { ...inUnits({ id: i.id, name: zh(i.name), hui: where?.hui ?? null, how: where?.how ?? null, sources: where?.all ?? [], xw, units: i.effect.units ?? null, table: i.effect.table, zhuan: i.zhuan ?? null, nights, buy: price || null }, L), want_xw, price_min: price && L?.ls_min ? round(price / L.ls_min, 1) : null };
  });
}

function boards(ctx) {
  const { content, layerAt, saveFor } = ctx, hui = sceneHuiOf(content), mm = content.balance.play_pay?.minutes ?? {};
  return playedBoards(content).map(g => {
    const t = content.tasks.tasks.find(x => x.id === g.task);
    if (!t) return null;
    const h = hui.get(boardScene(content, g)) ?? null;
    // A 今 board pays the 今 (rules/lines.mjs): weighed on the 今 layer its 回 starts on, never on the 古's.
    const line = boardLine(content, t.id), L = line ? ctx.lineLayer?.(line, h) : null;
    if (line) {
      const pp = L ? lineGrant(content, { lang: 'zh', plays: null, lines: { [line]: { tier: L.tier, step: L.step, progress: 0 } } }, line, t.id, t, NOW, 3) : null;
      return inUnits({ id: t.id, name: zh(t.title), kind: g.mechanic, hui: h, line, xw: pp?.progress ?? 0, own: 0, layer_need: L?.need ?? null, play: pp?.progress ?? 0, minutes: pp?.minutes ?? mm[g.mechanic] ?? mm.default ?? null, ls: 0 }, L);
    }
    const at = h ? layerAt(h) : null, s = at ? saveFor(at) : null;
    const paid = s ? paysOf(content, s, NOW, t.grant) : null, own = paid?.progress ?? 0, pp = s ? playGrant(content, s, t.id, t, NOW, 3) : null;
    const xw = own + (pp?.progress ?? 0);
    return inUnits({ id: t.id, name: zh(t.title), kind: g.mechanic, hui: h, xw, own, layer_need: at ? ctx.layer(at)?.need ?? null : null, play: pp?.progress ?? 0, minutes: pp?.minutes ?? mm[g.mechanic] ?? mm.default ?? null, ls: (paid?.wealth ?? 0) + (pp?.wealth ?? 0) }, at ? ctx.layer(at) : null);
  }).filter(Boolean);
}

/* What a pill pays eaten on this save's layer (0 for a thing that is not a 修为 pill). */
function pillAt(content, s, id) {
  const e = content.items.items.find(i => i.id === id)?.effect;
  return e?.units || e?.progress ? paysOf(content, s, NOW, effectGrant(e))?.progress ?? 0 : 0;
}

/* Every single 修为 source, each at the layer it is met on, weighed against its own declared size (Hanli 2026-11-10: a rule red
   on designed things is noise). Two kinds of row:
   - designed — a night's 闭关, a day's · week's · month's 功课, a day's wall tags, the sized tables (a
     奇遇, a 路遇), a family pill by its 转's nights: its size is the master table's, so it is weighed against that size as the
     rules pay it (`want`), red only when they pay more (`over`);
   - authored — a scene's way on, a board's own grant, an errand's, a thing's, a 人间功课 meaning, a trial win, an 对子 mark, the
     签's 应验, a pill outside the families: its `units` against its class's ceiling (balance.json master.xiuwei.classes;
     a pill's in nights of 闭关), red when it declares more; the master's `told` number weighed as a scene's way on (it is
     the one authored number, red by design, with its why).
   `x`: the 修为 in small games there (one story step's pay, rules/playpay.mjs storyPlay) — the reference, never the rule. */
function sources(ctx) {
  const { content, layerAt, saveFor } = ctx, out = [];
  const C = content.balance?.master?.xiuwei?.classes ?? {}, night = content.balance?.play_pay?.seclusion?.night ?? 0;
  const put = (kind, id, name, at, xw, size = {}) => {
    if (!at || !(xw > 0)) return;
    const L = ctx.layer(at), game = storyPlay(content, saveFor(at));
    const row = { kind, id, name, layer: L?.name ?? null, xw: Math.round(xw), game, x: game ? round(xw / game, 1) : null, ...size };
    if (size.want != null) row.over = row.xw > Math.round(size.want) + 1;
    else if (size.units != null && size.cap != null) row.over = size.units > size.cap + 1e-9;
    out.push(row);
  };
  const authored = (cls, units) => ({ class: cls, units, cap: C[cls] ?? null });
  for (const ch of Object.values(content.chapters)) for (const sc of Object.values(ch.scenes)) for (const e of sc.exits ?? []) {
    const g = e.grant;
    if (!g || g.table === 'story' || !(g.units > 0 || g.progress > 0)) continue;
    // A way on past 卷一 (卷二–卷八's cauldrons: no 卷一 layer) is weighed at 练气一层 — the ratio to a small game holds at every layer.
    const at = sc.hui && layerAt(sc.hui) ? paying(content, layerAt(sc.hui)) : paying(content, { tier: content.ladder.tiers[0].id, step: 1 });
    // A told number as written (what lands may stop at the layer's mark; the size is what is weighed), in units at R there.
    const xw = at ? (g.told ? g.progress : unitsPay(content, saveFor(at), g.units)) : 0, r = at ? unitsPay(content, saveFor(at), 1) : 0;
    put(g.told ? 'told' : 'story', `${sc.id}/${e.id}`, `${sc.id}/${e.id}`, at, xw, authored('scene', g.told ? (r ? round(g.progress / r, 1) : null) : g.units));
  }
  const first = paying(content, { tier: content.ladder.tiers[0].id, step: 1 });
  for (const t of content.tasks.tasks.filter(x => x.grant?.units > 0)) put('board', t.id, zh(t.title), first, paysOf(content, saveFor(first), NOW, t.grant)?.progress, authored('board', t.grant.units));
  // Every thing with a 修为 size that is not a weighed pill (a 龙须草, a 犀珠, a 筑基丹 met past 卷一), the 对子 marks, the 签's 应验:
  // at 练气一层. A pill outside the families is authored: its units in nights of 闭关 against the class's.
  const weighed = new Set((ctx.pills ?? []).filter(p => p.layer).map(p => p.id)), s1 = saveFor(first);
  for (const i of content.items.items.filter(x => x.effect?.units > 0 && !weighed.has(x.id))) {
    const family = i.kind === 'pill' && i.of && content.balance?.pills?.families?.includes(i.of);
    // A levelled family pill (batch 2) pays its units at R of its own level, wherever it is eaten.
    const size = family ? { class: 'pill', want: i.effect.level ? i.effect.units * rateOfLevel(content, i.effect.level) : unitsPay(content, s1, i.effect.units) } : i.kind === 'pill' ? { class: 'pill_nights', units: night ? round(i.effect.units / night, 2) : null, cap: C.pill_nights ?? null } : authored('item', i.effect.units);
    put('item', i.id, zh(i.name), first, paysOf(content, s1, NOW, effectGrant(i.effect))?.progress, size);
  }
  const yy = content.qian?.yingyan?.pay;
  if (yy?.units > 0) put('yingyan', 'yingyan', '应验', first, unitsPay(content, s1, yy.units), authored('mark', yy.units));
  for (const r of ctx.errands ?? []) if (r.xw > 0) {
    const q = modelErrand(content.quests.find(x => x.id === r.id));
    out.push({ kind: 'errand', id: r.id, name: r.name, layer: r.layer, xw: r.xw, game: null, x: null, ...(q?.grant?.units > 0 ? authored('errand', q.grant.units) : { class: 'errand', want: r.xw }), over: q?.grant?.units > 0 ? q.grant.units > (C.errand ?? Infinity) : false });
  }
  for (const l of ctx.layers.filter(x => !x.zero && x.need)) {
    const at = { tier: l.tier, step: l.step }, s = saveFor(at), want = u => ({ want: unitsPay(content, s, u) });
    put('闭关', `night:${l.key}`, `a night's 闭关 · ${l.name}`, at, l.night, { class: '闭关', ...want(night) });
    for (const k of ['day', 'week', 'month']) put('功课', `chore_${k}:${l.key}`, `a ${k}'s 功课 · ${l.name}`, at, chorePlay(content, s, k), { class: '功课', ...want(content.balance?.play_pay?.chore?.[k] ?? 0) });
    put('wall', `wall:${l.key}`, `a day's wall tags · ${l.name}`, at, l.wall_day, { class: 'wall', ...want(content.balance?.play_pay?.wall?.day ?? 0) });
    for (const [k, m] of Object.entries(content.gongke?.kinds ?? {})) if (m.units) put('gongke', `${k}:${l.key}`, `${k} · ${l.name}`, at, unitsPay(content, s, m.units), authored('gongke', m.units));
    // A chore's own pay (gongke.json `own`, 传音): in small games against its class (master.xiuwei.classes.share_games).
    for (const [k, m] of Object.entries(content.gongke?.kinds ?? {})) if (m.own) put('own', `${k}:${l.key}`, `${k} (own) · ${l.name}`, at, ownXiuwei(content, s, m.own), (m.own.xiuwei_games ?? m.own.games) != null ? authored('share_games', m.own.xiuwei_games ?? m.own.games) : authored('gongke', m.own.units));
    // 师父传印's lesson, drill and errand step (tasks/world.json `own`, chuanyin.json): the board pays so many small games, against the same class.
    for (const t of content.tasks.tasks) if (t.own?.games) put('own', `${t.id}:${l.key}`, `${t.id} (own) · ${l.name}`, at, ownXiuwei(content, s, t.own), authored('share_games', t.own.games));
    for (const t of ['chance', 'meet']) put(t, `${t}:${l.key}`, `${t} · ${l.name}`, at, unitsPay(content, s, sizedUnits(content, t)), { class: t, ...want(sizedUnits(content, t)) });
    for (const [d, w] of Object.entries(content.meets?.trial?.win ?? {})) put('trial', `trial-${d}:${l.key}`, `trial ${d} · ${l.name}`, at, unitsPay(content, s, w.units), authored('trial', w.units));
  }
  // A family pill (its 转's nights of 闭关, content.mjs pillPay) where it is met: against those nights there.
  // A pill outside the families met in 卷一 (筑基丹 …): authored, its units in nights of 闭关 against the class's.
  for (const p of ctx.pills ?? []) if (p.xw > 0 && p.layer) {
    const own = p.want_xw == null && p.units != null ? { class: 'pill_nights', units: night ? round(p.units / night, 2) : null, cap: C.pill_nights ?? null } : null;
    out.push({ kind: 'pill', id: p.id, name: p.name, layer: p.layer, xw: p.xw, game: null, x: null, ...(own ? { ...own, over: own.units != null && own.cap != null && own.units > own.cap + 1e-9 } : { class: 'pill', want: p.want_xw, over: p.want_xw != null && p.xw > p.want_xw + 1 }) });
  }
  // A row with no small game of its own (an errand, a pill: weighed at their 回's layer) takes that layer's.
  for (const r of out.filter(x => x.game == null)) { const L = ctx.layers.find(l => l.name === r.layer); const g = L ? storyPlay(content, saveFor({ tier: L.tier, step: L.step })) : 0; r.game = g; r.x = g ? round(r.xw / g, 1) : null; }
  return out;
}

function errands(ctx) {
  const { content, layerAt, saveFor } = ctx, at0 = content.balance.model.errands_at ?? {}, places = placesMet(content);
  // Its 回: the model's (`errands_at`), else the first 回 whose map holds the place it is given at — a wall's tag, the
  // wall's (quests/wall.json: posted daily, `posts` of its pool; its row's id the tag's, its pay one day's tag).
  const tags = wallTags(content).map(({ q }) => ({ ...q, id: q.id.replace(/^wall-\d{8}-/, 'wall:') }));
  return [...content.quests.map(modelErrand), ...tags].map(q => {
    const h = at0[q.id] ?? places.get(q.from?.place) ?? null, at = h ? layerAt(h) : null, s = at ? saveFor(at) : null;
    const own = s ? paysOf(content, s, NOW, q.grant) : null, more = s ? workGrant(content, s, q) : null;
    const pill = s ? pillAt(content, s, q.grant?.item) : 0;
    return inUnits({ id: q.id, name: zh(q.title), work: q.work, wall: q.wall ?? null, hui: h, item: q.grant?.item ?? null, xw: (own?.progress ?? 0) + (more?.progress ?? 0) + pill, pill, ls: (own?.wealth ?? 0) + (more?.wealth ?? 0) }, at ? ctx.layer(at) : null);
  });
}

/* The typical player's 灵石 earned by the end of each 回 (the model plays no 杂役 and no 开府: pessimistic). */
function earnedBy(content) {
  const out = {};
  for (const D of play(content, playersOf(content).typical).ledger) if (D.hui) out[D.hui] = D.earned;
  let last = 0;
  for (const h of huisOf(content)) { out[h] = Math.max(out[h] ?? 0, last); last = out[h]; }
  return out;
}

/* How many 古 回 lie between two 回 (a 今 interlude is not one). */
const gap = (content, a, b) => huisOf(content).filter(x => huiOf(content, x)?.line === 'gu' && huiOrder(content, x) > huiOrder(content, a) && huiOrder(content, x) <= huiOrder(content, b)).length;

function shops(ctx) {
  const { content, layerAt } = ctx, sold = shopsMet(content), by = earnedBy(content);
  return [...sold].map(([id, h]) => {
    const i = content.items.items.find(x => x.id === id);
    if (!i?.buy) return null;
    const L = ctx.layer(layerAt(h));
    const afford = huisOf(content).find(x => huiOrder(content, x) >= huiOrder(content, h) && by[x] >= i.buy) ?? null;
    return { id, name: zh(i.name), kind: i.kind, hui: h, layer: L?.name ?? null, buy: i.buy, sell: i.sell ?? null, earned: round(by[h]), afford, wait: afford ? gap(content, h, afford) : null, ls_min: L?.ls_min && round(i.buy / L.ls_min, 1) };
  }).filter(Boolean).sort((a, b) => huiOrder(content, a.hui) - huiOrder(content, b.hui));
}

function gear(ctx) {
  const rows = ctx.content.items.items.filter(i => i.effect?.atk || i.effect?.def).map(i => ({ id: i.id, name: zh(i.name), kind: i.kind, atk: i.effect.atk ?? 0, def: i.effect.def ?? 0, buy: i.buy ?? null }));
  const per = r => (r.buy ? r.buy / (r.atk + r.def) : null);
  const mid = Object.fromEntries([...new Set(rows.map(r => r.kind))].map(k => [k, median(rows.filter(r => r.kind === k && per(r)).map(per))]));
  return rows.map(r => ({ ...r, per_point: round(per(r), 1), kind_median: round(mid[r.kind], 1) }));
}

function cards(ctx) {
  const minions = ctx.content.cards.cards.filter(c => c.kind === 'minion' && Number.isFinite(c.atk) && Number.isFinite(c.hp));
  const mid = cost => median(minions.filter(c => c.cost === cost).map(c => c.atk + c.hp));
  return minions.map(c => ({ id: c.id, name: zh(c.name), cost: c.cost, atk: c.atk, hp: c.hp, stats: c.atk + c.hp, cost_median: mid(c.cost), keywords: (c.keywords ?? []).length, effect: Boolean(c.effect) }));
}

/* Every fight weighed by the careful bot (tools/story-fights.mjs) — only when asked: it is slow. */
async function fights(ctx, deals) {
  const sf = await import('./story-fights.mjs'), { begin, shown } = await import('../scripts/battle.js');
  const catalog = Object.fromEntries(ctx.content.cards.cards.map(c => [c.id, c]));
  return sf.FIGHTS.map(f => {
    const r = sf.rateOf(f, deals, 0, 'lookahead'), st = sf.stateAt(f.at), setup = sf.setupOf(f);
    // The bands are the master table's (`difficulty`); a fight may name its own (story-fights FIGHTS `band`).
    const D = ctx.content.balance.master?.difficulty ?? TARGET.band;
    const band = f.band ?? (f.pool ? D.pool : D.story), hui = f.at.replace(/^(h\d+).*/, '$1');
    // His side and the beast's as the door deals them: 气血, the deck, gear's 攻/甲 — as the page shows them (battle.js shown).
    const opened = begin({ ...setup, seed: 'numbers' }, catalog), S = n => shown(opened, n);
    const you = { hp: S(opened.you?.hpMax) ?? null, deck: (setup.you?.deck ?? []).length, armor: S(setup.you?.armor ?? 0), level: setup.you?.level ?? 0 };
    return { key: sf.keyOf(f), id: f.id, name: f.name, at: f.at, hui, slack: D.slack ?? LIMITS.fight_slack, layer: ctx.layer({ tier: st.tier, step: st.step })?.name ?? null, pool: f.pool ?? null, band, win: round(r.win, 2), lost: round(r.lost, 2), turns: round(r.turns, 1), you, foe: { hp: S(opened.foe?.hpMax) ?? null, deck: (setup.foe?.deck ?? []).length, level: setup.foe?.level ?? 0 }, deals };
  });
}

function creatures(ctx, weighed) {
  const seen = new Set((weighed ?? []).map(f => f.id));
  return ctx.content.creatures.creatures.filter(c => !c._retired).map(c => ({ id: c.id, name: zh(c.name), hp: c.hp ?? null, deck: (c.deck ?? []).length, elite: Boolean(c.elite), weighed: seen.has(c.id) }));
}

/* ── 开炉: what a pot gives back against what went in (balance.json `kailu`; Hanli 2026-10-27: 扔草药出丹, 扔物品出装备,
   其他出符 — 「让玩家可以清空身上不用的物品」). Each family's sample pot, on a save standing at the 饭桶's first 回 and at
   卷一's last, at that 回's layer: its average return (the worth that comes out ÷ the worth that went in, items.json
   `sell` or the 品阶's worth) must never be over 1 — the bucket is no farm (Hanli 2026-11-12); the rest of the five rules (none
   under 0.55, the mean of twelve pots in 0.75–0.95, fuel worth buying, a step up) are tests/fantong.test.mjs's, on the whole book.
   Bought at the shop, a pot must never sell back for more than it cost. Each pot again with 炉炭 (Hanli 11-04: a piece a 层 since 11-12,
   「多放可以提升出品品质」): 1, 3 and the save's own cap, and once more at 筑基圆满 with its 18. The pieces count in what went in at their price. ── */
const KAILU_FUEL = [0, 1, 3]; // pieces of 炉炭 (a piece counts as 10 灵石)
const KAILU_POTS = [
  { family: 'pill', name: '三味草药', ids: ['huangjing', 'fuling', 'chaihu'] },
  { family: 'gear', name: '三样兽材', ids: ['zhu-ya', 'chai-ya', 'lang-pi'] },
  { family: 'fu', name: '符与雄黄', ids: ['talisman', 'talisman', 'xionghuang'] },
  { family: 'mixed', name: '一药一牙一符', ids: ['huangjing', 'zhu-ya', 'talisman'] },
  { family: 'junk', name: '柴火石子枯叶', ids: ['chaihuo', 'shizi', 'kuye'] },
  { family: 'pill', name: '一颗九转丹', ids: ['qi-pill-9'] },
];
function kailu(ctx) {
  const { content } = ctx, t = content.fantong;
  if (!t?.worth) return [];
  const sceneOf = h => Object.values(content.chapters).flatMap(ch => Object.values(ch.scenes ?? {})).find(sc => sc.hui === h) ?? null;
  const first = content.chapters[Object.keys(content.chapters).find(k => content.chapters[k].scenes?.[content.balance.model.fantong_from])]?.scenes?.[content.balance.model.fantong_from]?.hui;
  const huis = [...new Set([first, huisOf(content).at(-1)].filter(Boolean))];
  const items = new Map(content.items.items.map(i => [i.id, i]));
  const rows = [];
  for (const h of huis) {
    const at = paying(content, ctx.layerAt(h)), sc = sceneOf(h);
    if (!at || !sc) continue;
    const s = { ...ctx.saveFor(at), chapter: sc.chapter, scene: sc.id, bag: { danlu: 1 } };
    rows.push(...kailuPots(ctx, s, h, ctx.layer(at)?.name ?? null));
  }
  // The top of 卷一's next realm: 筑基圆满 (九层), every row open, his whole cap.
  const tiers = content.ladder?.tiers ?? [], zj = tiers[1];
  if (zj) {
    const s = { ...ctx.saveFor(paying(content, ctx.layerAt(huis.at(-1)))), tier: zj.id, step: (zj.thresholds?.length ?? 1) - 1 };
    rows.push(...kailuPots(ctx, s, null, `${zh(zj.name) ?? zj.id}圆满`, [fuelCap(content, s, t)], false));
  }
  return rows;
}
function kailuPots(ctx, s, h, layer, stones = [...KAILU_FUEL, fuelCap(ctx.content, s, ctx.content.fantong)], gated = true) {
  const { content } = ctx, t = content.fantong, items = new Map(content.items.items.map(i => [i.id, i])), rows = [];
  for (const pot of KAILU_POTS) for (const ls of [...new Set(stones)]) {
    // Ungated (the top of 卷一's next realm, every 回's row open): still no thing of a 卷 above that realm's (its level past the
    // realm's band — 2026-11-10, batch 2: a 卷八 琅玕 is worth its 卷's income), and the pot's 灵石 rows at I where he stands.
    const band = (Math.floor((stoneLevel(content, s) - 1) / 9) + 1) * 9, lv = id => items.get(id)?.level ?? 1;
    const at = n => (gated ? chances(t, { ids: pot.ids, fuel: n, realm: realmOf(content, s, t), content, state: s })
      : odds(t, { ids: pot.ids, fuel: n, realm: realmOf(content, s, t), open: r => !r.item || lv(r.item) <= band }));
    const o = at(ls), gain = ls ? round((o.value - at(0).value) / (ls * (t.fuel?.stones ?? 10)), 2) : null; // (per 灵石 a piece counts as)
    const buys = pot.ids.map(id => items.get(id)?.buy ?? 0);
    rows.push({ id: `${pot.family}@${h ?? layer}${ls ? `+${ls}炉炭` : ''}`, name: ls ? `${pot.name} + ${ls} 炉炭` : pot.name, family: pot.family, leans: o.family, hui: h ?? layer, layer, ids: pot.ids, fuel: ls, gain,
      worth: round(o.worth, 1), value: round(o.value, 1), ratio: o.worth ? round(o.value / o.worth, 2) : null, buy: buys.every(b => b > 0) ? buys.reduce((a, b) => a + b, 0) + ls * (items.get(t.fuel?.item)?.buy ?? 0) : null });
  }
  return rows;
}

/* ── the gates (Hanli 2026-10-27, at 古五's 渡口: a 修为 gate must never keep him where there is little to do) ── */
/* Each stage quest's way: how full the layer he needs stands when he comes to it — the typical player (30 min a day, 功课
   and 闭关) and the one who plays the book straight through (`model.session`) — and the wait there: the 修为 still owed ÷
   what a minute of what is reachable pays (the pool's fights and the boards he can play again, at the layer's games rate
   × the model's ★ — a won replay pays as the first), with what is reachable listed. */
function gates(ctx) {
  const { content } = ctx, M = content.balance.model, kinds = kindTasks(content);
  const typ = play(content, M.players.typical).gates, ses = M.session ? play(content, M.session).gates : [];
  // Inside a sealed instance (古五's 石室) the map is its rooms, and nothing on a wall outside is reachable.
  const mapOf = sceneId => sealedBeat(content, sceneId)?.places ?? Object.values(content.chapters).find(c => c.scenes?.[sceneId])?.map?.places ?? [];
  const reach = sceneId => {
    const all = new Map(Object.values(content.places).flatMap(d => d.places).map(p => [p.id, p]));
    // A day's boards at a place: its fixed and the day's of its pool (rules/rotation.mjs) — a fixed one that stands only after a
    // scene (`after`, rules/tasks.mjs hostedOpen: 山门's 主力 from 古八) once the walk has passed it.
    const order = bookWalk(content).map(w => w.id), here = order.indexOf(sceneId);
    const standing = id => { const a = content.tasks.tasks.find(t => t.id === id)?.after; return !a || (order.indexOf(a) >= 0 && order.indexOf(a) < here); };
    const nGames = p => (p.has?.games ?? []).filter(standing).length;
    const posts = p => (content.walls ?? []).filter(w => w.at === p.id).reduce((n, w) => n + Math.min(w.posts ?? 3, (w.pool ?? []).length), 0);
    return mapOf(sceneId).map(id => all.get(id)).filter(p => p && (p.has?.pool || nGames(p) || posts(p)))
      .map(p => `${zh(p.name) || p.id}${p.has?.pool ? ' 斗法' : ''}${nGames(p) ? ` ${nGames(p)} 局` : ''}${posts(p) ? ` 墙上 ${posts(p)} 牌` : ''}`);
  };
  /* A day's wall tags his gate's map holds (quests/wall.json, rules/rotation.mjs): their minutes (an errand's each) — once a day. */
  const wallsOn = sceneId => {
    const on = new Set(sealedBeat(content, sceneId) ? [] : mapOf(sceneId));
    return (content.walls ?? []).filter(w => on.has(w.at));
  };
  return typ.map(g => {
    const s2 = ses.find(x => x.scene === g.scene), at = g.layer, L = ctx.layer(at);
    // A minute of reachable play on a layer: the games' rate there (the median board's ★3 play), × the model's ★.
    const rate = l => playRate(content, ctx.saveFor(l), kinds) * (M.practice?.factor ?? 0.8);
    // The minutes from where he stands to the gate's layer full: what his layer still asks, then each layer between, whole.
    // A day's wall tags on the gate's map pay their share once: the wait takes them where they are quicker than play.
    const walls = wallsOn(g.scene), tagMin = content.balance.play_pay?.errand?.minutes ?? 5;
    const wallMin = walls.reduce((n, w) => n + Math.min(w.posts ?? 3, (w.pool ?? []).length) * tagMin, 0);
    // …less what the player took in the routine that day before he came (balance.json `walls`: the arrival holds it).
    const wait = (x, P) => {
      if (!x?.from) return null;
      const f = x.from, rows = ctx.layers.filter(l => l.tier === at.tier && l.step >= f.step && l.step <= at.step && !l.zero);
      if (f.tier !== at.tier) return null;
      const owed = l => (l.step === f.step ? Math.max(0, f.need - f.progress) : l.need);
      const m = rows.reduce((n, l) => n + owed(l) / (rate(l) || Infinity), 0);
      if (!walls.length || !rows.length || !Number.isFinite(m)) return Number.isFinite(m) ? round(m) : null;
      // The wall's day, paid on the first layer he stands on: its 修为 off what that layer owes, its minutes on.
      const left = 1 - Math.min(1, P?.walls ?? 0), first = rows[0], w = (first.wall_day ?? 0) * left, o = owed(first), r = rate(first) || Infinity;
      const withWall = m - o / r + (o <= w ? (w ? wallMin * left * (o / w) : 0) : wallMin * left + (o - w) / r);
      return round(Math.min(m, withWall));
    };
    return { id: g.scene, scene: g.scene, hui: g.hui, label: huiLabel(content, g.hui, 'zh', 'short') ?? g.hui, layer: L?.name ?? null,
      typical: { pct: round(g.pct, 2), below: g.below, wait: wait(g, M.players.typical), model_min: round(g.wait), days: round(g.days, 1), did: g.did },
      session: s2 ? { pct: round(s2.pct, 2), below: s2.below, wait: wait(s2, M.session), model_min: round(s2.wait), did: s2.did } : null,
      reach: reach(g.scene), wall: walls.length ? { minutes: wallMin, xw: L?.wall_day ?? null } : null };
  });
}

/* ── the pace: days per 回 against the base bands (not the widened `except`) ── */
function paces(content) {
  const bands = content.balance.model.bands, held = new Set(grindLayers(content).map(g => g.hui));
  // A 回's own band where one is decided (`bands.except`); `held`: it holds a stage quest (古九 has none: its days are its story's).
  return paceTable(content).map(r => ({ ...r, label: huiLabel(content, r.hui, 'zh', 'short') ?? r.hui, band: bands.except?.[r.hui]?.typical ?? bands.typical, own: Boolean(bands.except?.[r.hui]?.typical), held: held.has(r.hui), later: huiOrder(content, r.hui) >= huiOrder(content, content.balance.model.later) }));
}

/* ── text that states an amount (design.md § 数值系统: generated or checked) ── */

// 小半: three tenths — the market 聚气丹's 「抵小半日」 (一转 3% of a layer against a night's 10%, Hanli 10-28).
const CN = { 小半: 0.3, 半: 0.5, 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const EN = { half: 0.5, a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, nine: 9, ten: 10 };
/* Claims the validator can evaluate: a duration of sitting a thing is worth. `days` turns the match into days. */
const CLAIMS = [
  { lang: 'zh', re: /抵(小半|半|[一两二三四五六七八九十\d]+)(日|天|夜)/g, days: m => CN[m[1]] ?? Number(m[1]), unit: /打坐|闭关|坐/ },
  { lang: 'en', re: /(?:worth|this,|it,) (half|a|one|two|three|four|five|six|seven|nine|ten|\d+) (?:a )?(day|days|night|nights)(?:'s)?/gi, days: m => EN[m[1].toLowerCase()] ?? Number(m[1]), unit: /sitting|seclusion/i },
];
/* Amounts no rule here can evaluate: listed, never dropped. */
const LOOSE = [/修为\s*[+＋]?\s*\d+/, /\d+\s*(修为|灵石)/, /[一二三四五六七八九十百]+(时辰|刻)/];

/* Every text a player reads that may state an amount: items, errands, boards' lines, 人间功课, the story. */
function texts(content) {
  const out = [], put = (where, id, field, v, item = null) => { for (const lang of ['zh', 'en']) { const t = typeof v === 'string' ? (lang === 'zh' ? v : '') : v?.[lang]; if (t) out.push({ where, id, field, lang, text: t, item }); } };
  for (const i of content.items.items) { put('item', i.id, 'about', i.about, i.id); put('item', i.id, 'hint', i.hint, i.id); }
  for (const q of content.quests.map(modelErrand)) { put('errand', q.id, 'say', q.say, q.grant?.item); put('errand', q.id, 'done', q.done, q.grant?.item); }
  for (const t of content.tasks.tasks) put('board', t.id, 'done_line', t.done_line);
  for (const [k, g] of Object.entries(content.gongke?.kinds ?? content.gongke ?? {})) if (g && typeof g === 'object') put('gongke', k, 'name', g.name);
  for (const ch of Object.values(content.chapters)) for (const sc of Object.values(ch.scenes)) {
    put('scene', sc.id, 'story', sc.story); [].concat(sc.story_after ?? []).forEach((part, k) => put('scene', sc.id, k ? `story_after[${k}]` : 'story_after', part));
    for (const e of sc.exits ?? []) put('scene', `${sc.id}/${e.id}`, 'exit', e.story, e.grant?.item);
  }
  return out;
}

/* The item a clause speaks of: the longest item name in it, else the text's own item. */
function subjectOf(content, clause, own) {
  const names = content.items.items.map(i => [i.id, zh(i.name)]).filter(([, n]) => n && clause.includes(n)).sort((a, b) => b[1].length - a[1].length);
  return names[0]?.[0] ?? own;
}

function claims(ctx) {
  const { content } = ctx, checked = [], loose = [];
  for (const t of texts(content)) {
    const rules = CLAIMS.filter(c => c.lang === t.lang && c.unit.test(t.text));
    let hit = false;
    for (const rule of rules) for (const clause of t.text.split(/[；;。.!?！？]/)) for (const m of clause.matchAll(rule.re)) {
      hit = true;
      checked.push(claimRow(ctx, t, rule.lang === 'zh' ? subjectOf(content, clause.slice(0, m.index), t.item) : t.item, rule.days(m), m[0]));
    }
    if (!hit && t.lang === 'zh' && t.where !== 'scene' && LOOSE.some(re => re.test(t.text))) loose.push({ where: t.where, id: t.id, field: t.field, text: t.text.slice(0, 80) });
  }
  // An English claim speaks of what the Chinese one in the same place does, in order (「坊市的聚气丹抵半日…；它抵三日」).
  const zhOf = new Map();
  for (const c of checked.filter(x => x.lang === 'zh')) (zhOf.get(`${c.where}|${c.id}|${c.field}`) ?? zhOf.set(`${c.where}|${c.id}|${c.field}`, []).get(`${c.where}|${c.id}|${c.field}`)).push(c);
  const seen = new Map();
  for (const c of checked.filter(x => x.lang === 'en')) {
    const k = `${c.where}|${c.id}|${c.field}`, n = seen.get(k) ?? 0, twin = zhOf.get(k)?.[n];
    seen.set(k, n + 1);
    if (twin) Object.assign(c, { subject: twin.subject, actual: twin.actual, ratio: c.claimed && twin.actual != null ? round(twin.actual / c.claimed, 2) : null });
  }
  return { checked, loose };
}

/* One claim weighed: `days` of sitting at the layer the text is met (the text's own item's), against the subject's 修为. */
function claimRow(ctx, t, subject, days, said) {
  const pill = ctx.content.items.items.find(i => i.id === subject);
  // A levelled pill's claim is weighed at its own level (batch 2: its 修为 is that level's; the text names it), else where it is met.
  const own = pill?.effect?.level ? ctx.layers.find(l => !l.zero && levelOf(ctx.content, l.tier, l.step)?.level === pill.effect.level) : null;
  const where = t.item ? ctx.met(t.item) : null, at = own ? { tier: own.tier, step: own.step } : where ? paying(ctx.content, ctx.layerAt(where.hui)) : null, L = at ? ctx.layer(at) : null;
  const sized = pill?.effect?.units || pill?.effect?.progress;
  const xw = sized && at ? paysOf(ctx.content, ctx.saveFor(at), NOW, effectGrant(pill.effect))?.progress ?? null : null;
  const claimed = L ? days * L.night : null;
  // The same claim read on every 练气 layer: 闭关 grows with the layer (layer_pay), a pill does not.
  const drift = sized ? ctx.layers.filter(l => l.tier === ctx.content.ladder.tiers[0].id && l.need).map(l => {
    const x = paysOf(ctx.content, ctx.saveFor(l), NOW, effectGrant(pill.effect))?.progress ?? 0;
    return { layer: l.name, ratio: l.night ? round(x / (days * l.night), 2) : null };
  }) : [];
  return { drift, levelled: Boolean(pill?.effect?.level), where: t.where, id: t.id, field: t.field, lang: t.lang, said, subject, days, layer: L?.name ?? null, night: L?.night ?? null, claimed, actual: xw, ratio: claimed && xw != null ? round(xw / claimed, 2) : null, text: t.text };
}

/* ── hard errors: what no balance makes right ── */

function walkNumbers(node, path, out) {
  if (typeof node === 'number') { if (!Number.isFinite(node)) out.push({ where: path, say: `${path} is ${node}` }); else if (node < 0) out.push({ where: path, say: `${path} is negative (${node})` }); return; }
  if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) if (!k.startsWith('_')) walkNumbers(v, `${path}.${k}`, out);
}

/* Every declared class share of 气血 (`hp`): a creature's, a pool entry's, a story fight's foe, a 秘境 room's — [where, hp]. */
const SHARE_MAX = 8;
function fightShares(content) {
  const out = [];
  for (const c of content.creatures.creatures) if (c.hp != null) out.push([`creature ${c.id}`, c.hp]);
  for (const f of Object.values(content.places ?? {})) for (const [pid, p] of Object.entries(f.pools ?? {})) if (!pid.startsWith('_')) for (const b of p.beasts ?? []) if (b.hp != null) out.push([`pool ${pid} · ${b.creature}`, b.hp]);
  for (const ch of Object.values(content.chapters ?? {})) for (const sc of Object.values(ch.scenes ?? {})) for (const e of sc.exits ?? []) if (e.game?.foe?.hp != null) out.push([`scene ${sc.id}/${e.id}`, e.game.foe.hp]);
  for (const t of content.mijing?.tiers ?? []) for (const b of [...(t.beasts ?? []), ...(t.xiong ?? []), ...(t.boss ? [t.boss] : [])]) if (b.hp != null) out.push([`mijing ${t.id} · ${b.creature}`, b.hp]);
  return out;
}
const levelErrors = content => levelLint(content).errors;
export function hardErrors(content) {
  const out = [], items = new Set(content.items.items.map(i => i.id)), b = content.balance ?? {};
  for (const k of ['layers', 'pay', 'prices', 'pills', 'play_pay', 'cooldowns', 'convert', 'boards', 'layer_pay', 'dandu', 'kailu', 'economy', 'mijing']) walkNumbers(b[k], `balance.${k}`, out);
  for (const i of content.items.items) walkNumbers({ effect: i.effect, buy: i.buy, sell: i.sell }, `item ${i.id}`, out);
  for (const c of content.creatures.creatures) if (c.hp != null && !(c.hp > 0)) out.push({ where: `creature ${c.id}`, say: `hp ${c.hp}` });
  // No 修为 number in the book (Hanli 2026-11-10): a size (`units`) only, save a master told (content.mjs authoredXiuwei).
  for (const e of authoredXiuwei(content)) out.push(e);
  // No 灵石 number or price in the book either (batch 2): a size (`ls`) or the master's, save a master economy.told with its why.
  for (const e of authoredStones(content)) out.push(e);
  for (const [k, v] of Object.entries(b.master?.economy?.told ?? {})) if (!(typeof v?.why === 'string' && v.why.trim().length > 10)) out.push({ where: `balance.master.economy.told.${k}`, say: 'a told 灵石 number says why' });
  // No fight number by hand (batch 3): a worn thing declares its 品 (`pin`) and the master makes its 攻 · 防 · 抗; a beast, a pool
  // entry, a story fight's foe and a 秘境 room declare a class share of 气血 (`hp`, a multiple of the mode's), never a 气血.
  for (const i of content.items.items) if (i._hand_fight) out.push({ where: `item ${i.id}`, say: 'a 攻 · 防 · 抗 by hand — declare its 品 (`pin`, `wards`); master.fight.gear makes the points' });
  for (const [where, hp] of fightShares(content)) if (!(typeof hp === 'number' && hp > 0 && hp <= SHARE_MAX)) out.push({ where, say: `a 气血 of ${hp} — a class share (0–${SHARE_MAX} of the mode's), not a number of 气血` });
  for (const e of levelErrors(content)) out.push(e);
  // Every thing has a level (1–81) — its numbers are its level's (Hanli 2026-11-10: 「丹药, 物品都给一个级别吧」).
  for (const i of content.items.items) if (!(Number.isInteger(i.level) && i.level >= 1 && i.level <= 81)) out.push({ where: `item ${i.id}`, say: `no level 1–81 (${i.level})` });
  // The master's told numbers (master.xiuwei.told): each with its why, each an exit that says `told: true`.
  const toldAt = new Set(Object.values(content.chapters).flatMap(ch => Object.values(ch.scenes).flatMap(sc => (sc.exits ?? []).filter(e => e.grant?.told).map(e => `${sc.id}/${e.id}`))));
  for (const [k, v] of Object.entries(b.master?.xiuwei?.told ?? {})) {
    if (!(typeof v?.why === 'string' && v.why.trim().length > 10)) out.push({ where: `balance.master.xiuwei.told.${k}`, say: 'a told number says why' });
    if (!(v?.progress > 0)) out.push({ where: `balance.master.xiuwei.told.${k}`, say: 'a told number is a 修为 above 0' });
    if (!toldAt.has(k)) out.push({ where: `balance.master.xiuwei.told.${k}`, say: `no exit ${k} says told: true` });
  }
  for (const id of Object.keys(b.prices ?? {})) if (!items.has(id)) out.push({ where: `balance.prices.${id}`, say: `a price for ${id}, which items.json does not hold` });
  for (const [id, p] of Object.entries(b.prices ?? {})) if (p.buy && p.sell > p.buy) out.push({ where: `balance.prices.${id}`, say: `sells back for ${p.sell}, over its price ${p.buy}` });
  // A realm in 段 (筑基 and above since 2026-11-02): each 层 more than the one below inside its 段, each 段 more than the one
  // before — a 段's first 层 may ask less than the last 层 of the 段 below (balance.json `master.lines.gu._need_stages`).
  for (const t of content.ladder.tiers) {
    const per = t.display === 'stages' ? Math.ceil(t.thresholds.length / content.ladder.phases.zh.length) : 0;
    t.thresholds.forEach((n, k) => { if (k > (t.zero ? 1 : 0) && (!per || k % per) && n < t.thresholds[k - 1]) out.push({ where: `layers.${t.id}[${k}]`, say: `${n} under the layer below (${t.thresholds[k - 1]})` }); });
    if (per) for (let k = per; k < t.thresholds.length; k += per) {
      const sum = a => t.thresholds.slice(a, a + per).reduce((x, y) => x + y, 0);
      if (sum(k) < sum(k - per)) out.push({ where: `layers.${t.id}[${k}..]`, say: `a 段 of ${sum(k)} under the 段 below (${sum(k - per)})` });
    }
  }
  return out;
}

/* ── the red list: one table of rules a source's rows are read by ── */

const pct = x => `${Math.round(x * 100)}%`;
const offLayers = r => (r.drift ?? []).filter(d => d.ratio != null && Math.abs(Math.log(d.ratio)) > Math.log(1 + LIMITS.claim_off)).filter((d, k, a) => k === 0 || k === a.length - 1);
const RED = {
  pills: [
    // A 修为 pill is its 转's share of the layer (balance.json pills, from the master table): red where it is not.
    [r => r.want_xw && r.xw != null && Math.abs(r.xw / r.want_xw - 1) > 0.1, r => `${r.name}: 修为 ${r.xw} at ${r.layer}, its ${r.zhuan ?? ''}转's ${r.nights} nights of 闭关 there are ${r.want_xw}`],
    [r => r.price_min != null && r.play_min != null && r.price_min < r.play_min, r => `${r.name}: buys ${r.play_min} min of play's 修为 for ${r.price_min} min of 灵石 — faster than playing`],
    [r => !r.hui, r => `${r.name}: met nowhere in 卷一 that the validator finds`],
  ],
  // A board's play pay is its minutes at the layer's rate (play_pay): one over the limit is the layer's hours, told once a
  // layer (below, redList); only its own authored grant is the board's.
  boards: [[r => r.own && r.layer_need && r.own / r.layer_need > LIMITS.thing_pct, r => `${r.name} (${r.kind}, ${r.hui}): its own grant ${r.own} = ${pct(r.own / r.layer_need)} of ${r.layer}`]],
  errands: [
    // Its own pay (the pill it hands over is weighed as a pill).
    [r => r.pct != null && r.xw && ((r.xw - (r.pill ?? 0)) / r.xw) * r.pct > LIMITS.thing_pct, r => `${r.name} (${r.hui}): 修为 ${r.xw - (r.pill ?? 0)} = ${pct(((r.xw - (r.pill ?? 0)) / r.xw) * r.pct)} of ${r.layer}${r.pill ? ` (and its pill ${r.pill})` : ''}`],
    [r => !r.hui, r => `${r.name}: on no 卷一 map (errands_at) — not weighed`],
  ],
  shops: [
    [r => !r.afford, r => `${r.name} (${r.buy} 灵石, sold from ${r.hui}): the typical player never earns it in 卷一`],
    [r => r.wait >= LIMITS.shop_wait, r => `${r.name} (${r.buy} 灵石, sold from ${r.hui}): the typical player has earned it only by ${r.afford}, ${r.wait} 回 later`],
  ],
  gear: [[r => r.per_point && r.kind_median && (r.per_point > r.kind_median * LIMITS.gear_off || r.per_point < r.kind_median / LIMITS.gear_off), r => `${r.name} (${r.kind}): ${r.per_point} 灵石 a point, its kind's median ${r.kind_median}`]],
  cards: [[r => r.cost_median != null && r.stats - r.cost_median >= LIMITS.card_off && !r.keywords && !r.effect, r => `${r.name} (cost ${r.cost}): 攻${r.atk}+血${r.hp}, its cost's median ${r.cost_median}`]],
  fights: [[r => r.win < r.band[0] - (r.slack ?? LIMITS.fight_slack) || r.win > r.band[1] + (r.slack ?? LIMITS.fight_slack), r => `${r.name} (${r.at}, ${r.layer}): bot wins ${pct(r.win)}, band ${pct(r.band[0])}–${pct(r.band[1])}`]],
  layers: [
    [r => r.prev && r.need && r.need < r.prev.need, r => `${r.name} asks ${r.need} 修为, under ${r.prev.name}'s ${r.prev.need} — the next realm is cheaper than the last layer of this one`],
    [r => r.target_h && r.chore_h && Math.abs(r.chore_h / r.target_h - 1) > LIMITS.hours_off, r => `${r.name}: with one 功课 a day its ${r.need} 修为 fill in ${r.chore_h} h of play (${r.chore_days} days at 30 min) — target ${r.target_h} h; the 功课 carries ${pct(1 - r.chore_h / r.rule_h)} of it`],
    // A rarer 功课 pays more: a day's < a week's < a month's (balance.json play_pay.chore).
    [r => !r.zero && [r.chore_day, r.chore_week, r.chore_month].filter(x => x != null).some((x, i, a) => i && x <= a[i - 1]), r => `${r.name}: a day's · a week's · a month's 功课 pay ${r.chore_day} · ${r.chore_week} · ${r.chore_month} — a rarer one should pay more`],
    [r => r.target_h && r.rule_h && r.rule_h / r.target_h > 1 + LIMITS.hours_off, r => `${r.name}: with no 功课 (a plain install) ${r.rule_h} h of play — ${round(r.rule_h / r.target_h, 1)}× the target ${r.target_h} h`],
  ],
  kailu: [
    // Never above what went in (2026-11-12, Hanli: 「不能每次都赚」): the hard rule of the five in tests/fantong.test.mjs; the rest of them (none under 0.55, the mean, fuel worth buying, a step up) are held there, on the whole book.
    [r => r.ratio != null && r.ratio > 1, r => `开炉 ${r.name} (${r.hui}, ${r.layer}): gives back ${pct(r.ratio)} of what went in${r.fuel ? `, each 灵石 a piece counts as ${r.gain}` : ''} — over 100%, a farm`],
    [r => r.buy && r.value >= r.buy, r => `开炉 ${r.name} (${r.hui}): bought for ${r.buy}, it gives back ${r.value} — a farm`],
    [r => r.family !== 'junk' && r.leans !== r.family, r => `开炉 ${r.name}: leans to ${r.leans}, meant for ${r.family}`],
  ],
  // A gate he comes to well short, or below its layer, waits longer than a sitting where only the pool and a few boards stand.
  gates: [[r => [r.typical, r.session].some(x => x && (x.wait ?? 0) > LIMITS.gate_wait), r => `${r.label} ${r.scene} (${r.layer}): ${[['typical', r.typical], ['straight through', r.session]].filter(([, x]) => x).map(([w, x]) => `${w} comes ${x.below ? 'a layer short' : `${pct(x.pct)} full`}, ~${x.wait} min of play`).join(' · ')} — reachable: ${r.reach.join(' · ') || 'nothing'}`]],
  paces: [[r => r.later && r.held && r.typical != null && (r.typical < r.band[0] || r.typical > r.band[1]), r => `${r.label}: typical ${r.typical} days, band ${r.band[0]}–${r.band[1]}${r.own ? ' (its own, balance.json model.bands.except)' : ''}`]],
  // A source above its own size (2026-11-10): an authored one-off over its class's ceiling, a designed one the rules pay more than declared.
  sources: [[r => r.over === true, r => (r.want != null ? `${r.name} (${r.kind}, ${r.layer}): pays ${r.xw}, its declared size ${Math.round(r.want)}` : `${r.name} (${r.kind}, ${r.layer}): ${r.units} ${r.class === 'pill_nights' ? 'nights' : 'units'} — over its class ${r.class}'s ${r.cap} (修为 ${r.xw}, ${r.x}× a small game there)`)]],
  claims: [
    // A levelled pill (batch 2) is its level's number: its text says so (「练气初层…」), so it is read at its level, never drifts.
    [r => r.ratio != null && !r.levelled && Math.abs(Math.log(r.ratio)) <= Math.log(1 + LIMITS.claim_off) && offLayers(r).length, r => `${r.id} says 「${r.said}」 of ${r.subject}: true at ${r.layer}, but 闭关 grows with the layer — ${offLayers(r).map(d => `${d.layer} ×${d.ratio}`).join(' · ')}`],
    [r => r.ratio != null && Math.abs(Math.log(r.ratio)) > Math.log(1 + LIMITS.claim_off), r => `${r.id} says 「${r.said}」 of ${r.subject}: ${r.days} × a night's 闭关 at ${r.layer} (${r.night}) = ${r.claimed}, it pays ${r.actual}`]],
};

function redList(report) {
  const out = [];
  // Boards past the limit by the layer's hours: one row a layer.
  const by = new Map();
  for (const b of report.boards ?? []) if (b.pct > LIMITS.thing_pct) (by.get(b.layer) ?? by.set(b.layer, []).get(b.layer)).push(b);
  for (const [layer, bs] of by) {
    // A 今 layer is the 今 column's (its hours its own, rules/lines.mjs).
    const line = bs[0].line, L = line ? report.lines?.[line]?.layers.find(l => l.name === layer) : report.layers.find(l => l.name === layer), top = bs.sort((a, b) => b.pct - a.pct)[0];
    out.push({ src: 'layers', id: L?.key ?? layer, say: `${layer}: ${line ? L?.hours : L?.target_h} h of play a layer — ${bs.length} boards pay over ${pct(LIMITS.thing_pct)} of it each (${top.name}, ${top.minutes} min: ${pct(top.pct)})${L?.curve_h != null && L.curve_h !== L.target_h ? ` — the curve's ${L.curve_h} h, fitted down so the 回 holding it lands in its band` : ''}` });
  }
  for (const [src, rules] of Object.entries(RED)) for (const row of src === 'claims' ? report.claims.checked.filter(c => c.lang === 'zh') : report[src] ?? []) for (const [when, say] of rules) if (when(row)) out.push({ src, id: row.id ?? row.key ?? row.hui, say: say(row) });
  return out;
}

/* ── each other line (今): its own ladder, paid by its own boards (rules/lines.mjs) ── */

const LINE_RULES = { lineGrant, linePay, lineStart, now: NOW };
/* A line's column: its layers in their units (the 修为 a minute of its boards, the hours a layer is), and where each of its
   回 in 卷一 leaves a reader who plays every board — at the model's ★ (`model.story_stars`) and at three. */
export function lineColumns(content) {
  const out = {}, walk = bookWalk(content), kinds = kindTasks(content);
  for (const line of linesOf(content)) {
    const W = lineWorld(content, line), name = s => `${zh(tierOf(W, s.tier)?.name)}${tierOf(W, s.tier)?.steps?.zh?.[s.step] ?? ''}`;
    const layers = [];
    for (const t of W.ladder.tiers.slice(0, 1)) for (let step = 0; step < t.thresholds.length; step++) {
      const s = { lang: 'zh', plays: null, lines: { [line]: { tier: t.id, step, progress: 0 } } };
      const rates = [...kinds.values()].map(k => lineGrant(content, s, line, k.id, k, NOW, 3)).filter(g => g?.minutes).map(g => g.progress / g.minutes);
      const rate = median(rates) ?? 0, need = t.thresholds[step];
      layers.push({ key: `${t.id}:${step}`, name: name({ tier: t.id, step }), need, rate: round(rate, 2), board_min: rate ? round(need / rate, 1) : null, hours: (content.balance.play_pay.hours?.[t.id] ?? [])[step] ?? null });
    }
    const at = stars => lineWalk(content, line, walk, stars, LINE_RULES);
    const model = at(content.balance.model.story_stars ?? 2), best = at(3);
    const huis = model.huis.map(h => {
      const b = best.huis.find(x => x.hui === h.hui), where = r => `${name(r.at)} ${Math.round(r.at.progress)}/${tierOf(W, r.at.tier).thresholds[r.at.step]}`;
      return { hui: h.hui, label: huiLabel(content, h.hui, 'zh', 'short') ?? h.hui, boards: h.boards, minutes: h.minutes, progress: h.progress, at: where(h), climbed: h.climbed, best: b ? where(b) : null, best_climbed: b?.climbed ?? null };
    });
    out[line] = { hero: content.ladder.lines[line].hero, stars: content.balance.model.story_stars ?? 2, layers, huis, end: model.climbed, end_best: best.climbed, walk: model.huis.map(h => h.at) };
  }
  return out;
}

/* ── the master table: its knobs (no `_` notes) and the overrides, as the page lists them ── */
const knobs = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !k.startsWith('_')).map(([k, x]) => [k, knobs(x)])) : v);
function masterOf(content) {
  const b = content.balance ?? {};
  return b.master ? { knobs: knobs(b.master), overrides: (b.overrides ?? []).map(o => ({ ...o })) } : null;
}

/* ── the report ── */

const commit = () => { try { return execSync('git rev-parse --short HEAD', { cwd: fileURLToPath(new URL('.', import.meta.url)) }).toString().trim(); } catch { return null; } };

export async function measure(content = loadContent(), { deals = 0, keep = null } = {}) {
  const base = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')), layers = layersOf(content, base);
  const hl = huiLayers(content), byKey = new Map(layers.map(l => [l.key, l]));
  const cols = lineColumns(content);
  // The 今 layer a 今 回 starts on (the walk at the model's ★): the 回 before it's end, else the line's start.
  const lineLayer = (line, h) => {
    const C = cols[line], i = C?.huis.findIndex(x => x.hui === h) ?? -1;
    if (!C || i < 0) return null;
    const at = i ? C.walk[i - 1] : { tier: C.layers[0].key.split(':')[0], step: 0 };
    const row = C.layers.find(l => l.key === `${at.tier}:${at.step}`);
    return row ? { ...row, tier: at.tier, step: at.step } : null;
  };
  const ctx = { content, layers, met: itemsMet(content), layerAt: h => hl[h] ?? null, saveFor: at => saveAt(base, at), layer: at => (at ? byKey.get(keyOf(at)) ?? null : null), lineLayer };
  const P = pills(ctx), E = errands(ctx);
  const F = deals ? await fights(ctx, deals) : keep?.fights ?? [];
  const report = {
    stamp: { date: new Date().toISOString().slice(0, 10), commit: commit(), deals: deals || keep?.stamp?.deals || 0, target: { ...TARGET, games: gamesOf(content) }, limits: LIMITS },
    defs: { night_h: content.rewards.seclusion.rest_hours, caveats: ['The model plays practice boards only while a stage quest holds him (balance.json model.practice): its days per 回 run long.', 'The model plays no 杂役 errands and no 开府: 灵石 earned is low, affordability pessimistic. It takes a share of the day\'s wall tags (balance.json `walls`), the rest while a gate holds him (a gate\'s wait counts them).', 'A 回 holds him on its stage quest\'s layer (else its cap); a 今 interlude takes the 古 before it.', 'A day of sitting = one night of 闭关 (rewards.json seclusion rest_hours) at the layer, as the rules pay it.'] },
    layers, huis: Object.entries(hl).map(([h, at]) => ({ hui: h, label: huiLabel(content, h, 'zh', 'short') ?? h, layer: ctx.layer(at)?.name ?? layerName(content, at.tier, at.step), earned: null })),
    paces: paces(content), gates: gates(ctx), kailu: kailu(ctx), pills: P, boards: boards(ctx), errands: E, sources: sources({ ...ctx, pills: P, errands: E }), shops: shops(ctx), gear: gear(ctx), cards: cards(ctx),
    fights: F, creatures: creatures(ctx, F), claims: claims(ctx), errors: hardErrors(content),
    // The master table's knobs and the overrides laid on what it derives (tools/master.mjs; the 数值 page's 总表).
    master: masterOf(content),
    // Each other line's column (今): its layers, and where its 回 leave a reader of 卷一.
    lines: Object.fromEntries(Object.entries(cols).map(([k, { walk, ...v }]) => [k, v])),
  };
  const by = earnedBy(content);
  for (const h of report.huis) h.earned = round(by[h.hui]);
  report.red = redList(report);
  return report;
}

/* ── the command line ── */

function summary(r) {
  const lines = [`数值 ${r.stamp.date} @${r.stamp.commit ?? '?'} — ${r.errors.length} hard errors · ${r.red.length} red`];
  lines.push('层          need  修为/min  night  功课/day  功课/mo  rule h  target h  model h (typical days)');
  for (const l of r.layers) lines.push(`${l.name.padEnd(8)} ${String(l.need).padStart(6)} ${String(l.rate).padStart(8)} ${String(l.night).padStart(6)} ${String(l.chore_day ?? '—').padStart(8)} ${String(l.chore_month ?? '—').padStart(8)} ${String(l.rule_h ?? '—').padStart(7)} ${String(l.target_h ?? '—').padStart(9)} ${String(l.model_h ?? '—').padStart(8)} (${l.model_days.typical ?? '—'})`);
  lines.push('回 days (light · typical · heavy): ' + r.paces.map(p => `${p.hui} ${p.light}·${p.typical}·${p.heavy}`).join('  '));
  for (const [line, L] of Object.entries(r.lines ?? {})) {
    lines.push(`── ${line}: ${L.layers.slice(0, 3).map(l => `${l.name} ${l.need} (${l.hours} h, ${l.board_min} board-min)`).join(' · ')}`);
    lines.push(`   ${L.huis.map(h => `${h.label} ${h.boards} boards ${h.minutes} min → ${h.at} (★3 ${h.best})`).join('  ')}; 卷一 ends ${L.end} layers up (★3 ${L.end_best})`);
  }
  for (const e of r.errors) lines.push(`ERROR ${e.where}: ${e.say}`);
  const bySrc = {};
  for (const x of r.red) (bySrc[x.src] ??= []).push(x);
  for (const [src, xs] of Object.entries(bySrc)) { lines.push(`── ${src} (${xs.length})`); for (const x of xs.slice(0, 8)) lines.push(`  ${x.say}`); if (xs.length > 8) lines.push(`  … ${xs.length - 8} more`); }
  if (!r.fights.length) lines.push('(fights not weighed: --fights N, or --write)');
  return lines.join('\n');
}

/* The master table's world against balance.json as it stands: the rows that would change (tests/numbers.test.mjs holds it empty). */
const WORLD = new URL('../worlds/jiuding/', import.meta.url);
export function applied() {
  const read = f => JSON.parse(fs.readFileSync(new URL(f, WORLD), 'utf8'));
  const raw = JSON.parse(fs.readFileSync(BALANCE_FILE, 'utf8'));
  // Every number from the master's knobs (tools/master.mjs derive) — no fit any more (2026-11-10): the hours are the curve's
  // T(L), and its one free constant is solved apart (tools/balance.mjs --solve), never moved by a dry run.
  const next = derive(raw, inputsOf(read));
  return { raw, next, diff: diffOf(raw, next) };
}

/* The 狰's stage cards are read raw by the page (scripts/lingjing.js), so the derived rows (balance.json lingtian.cards) are written into
   cards.json too: cost, 攻 and 血 of each row (tests/lingtian-balance.test.mjs holds the two equal). */
function syncZhengCards(next) {
  const file = new URL('cards.json', WORLD);
  let text = fs.readFileSync(file, 'utf8');
  for (const [id, row] of Object.entries(next.lingtian?.cards ?? {})) {
    const at = text.indexOf(`"id": "${id}"`), end = text.indexOf('"id": "', at + 1);
    if (at < 0) throw new Error(`cards.json has no row ${id}`);
    let block = text.slice(at, end < 0 ? undefined : end);
    for (const k of ['cost', 'atk', 'hp']) block = block.replace(new RegExp(`("${k}": )\\d+`), `$1${row[k]}`);
    text = text.slice(0, at) + block + (end < 0 ? '' : text.slice(end));
  }
  fs.writeFileSync(file, text);
}

const arg = (name, d) => { const i = process.argv.indexOf(name); return i < 0 ? null : Number(process.argv[i + 1]) || d; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const content = process.argv.includes('--apply') ? null : loadContent();
  if (process.argv.includes('--check')) {
    const errs = hardErrors(content);
    for (const e of errs) console.error(`ERROR ${e.where}: ${e.say}`);
    console.log(errs.length ? `${errs.length} hard errors` : 'numbers: no hard errors');
    process.exit(errs.length ? 1 : 0);
  }
  const write = process.argv.includes('--write');
  if (process.argv.includes('--apply')) {
    const { next, diff } = applied();
    for (const d of diff) console.log(`${d.path}: ${JSON.stringify(d.was)} → ${JSON.stringify(d.now)}`);
    console.log(diff.length ? `${diff.length} rows ${write ? 'written' : 'would change (dry run: --write to write)'}` : 'the master table and balance.json agree');
    for (const o of next.overrides ?? []) console.log(`override ${o.path} = ${JSON.stringify(o.value)} — ${o.why}`);
    if (!write) process.exit(0);
    if (diff.length) fs.writeFileSync(BALANCE_FILE, balanceText(next));
    syncZhengCards(next);
  }
  const world = content ?? loadContent();
  const keep = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
  const report = await measure(world, { deals: arg('--fights', 30) ?? (write ? 30 : 0), keep });
  if (write) { fs.writeFileSync(OUT, JSON.stringify(report) + '\n'); console.log(`→ ${fileURLToPath(OUT)}`); }
  console.log(process.argv.includes('--json') ? JSON.stringify(report, null, 1) : summary(report));
}
