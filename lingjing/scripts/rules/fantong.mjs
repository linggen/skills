// rules/fantong.mjs — 喂饭桶 · 开炉: up to three things and 炉炭 (as many as his 层 lets in, `fuel`) into the 饭桶, a press on the lid, and it
// spits something out. Part of the rules engine; rules.mjs is its one door.
//
// The 饭桶's own interface, no small game (Hanli 2026-12-12: 「开炉不算小游戏」; it was a 小游戏抽屉 round from 2026-12-09 to then):
// fed any time he holds it — no cooldown, no day's count, no 体力: the bag pays for a pot. The book's own pots
// (`recipes.story`) are the story's boards.
// Everything is the world's table (worlds/<id>/fantong.json): what is needed to play (`needs`), what never goes in (`never`) — what may go in is what his 储物袋
// holds, nothing else — each thing's 品阶 (`tiers`), what each thing is (`kinds`) and the family it leads the pot to
// (`families`: herbs → 丹, hides, ores and gear → 兵器 · 法衣 · 佩, 符纸 and 朱砂 → 符, a mixed handful → 符 and odds and
// ends), the odds (`odds`: four grades, lifted smoothly by power — the pot's tier, his realm, the 炉炭; each grade a
// share of what the pot is worth, balance.json `kailu`), the pools, the pity, the quirks, the
// 方子 (`recipes`, `pages`), the book's fixed outputs (`recipes.story`) and the 银月 gag (`events`). No item id
// is named here. The roll is the rules', seeded by the day, the save's feed count, what went in and the 炉炭 —
// never the press (the page's timing result), so timing can't re-roll; the press only lifts the grade a
// notch. A pot may be the 灵田's herbs instead (`feed --from=field`, rules/fantong-field.mjs): the same roll on a closed table of pills.
// notch. The page only shows (games/kailu.js): every output carries its name and one line of small print
// (`hint`), never its effect.
import { dayKey, itemName, layerNo, pick } from '../state.mjs';
import { clone, refuse } from './core.mjs';
import { itemOf } from './errands.mjs';
import { fieldIn } from './fantong-field.mjs';
import { huiNow, huiOrder } from './hui.mjs';
import { takeHerbs } from './lingtian.mjs';
import { freeSlot, hasFound, pouchBrief, stow, fullLine } from './pouch.mjs';
import { LINGSHI, familyOfKind, kindOf, odds, roll, shownOf, tierOfItem } from './fantong-roll.mjs';

export { GRADES, familyOf, gradeWeights, kindOf, powerOf, tierOfItem, worthOf } from './fantong-roll.mjs';

const tableOf = content => content.fantong ?? null;
const wordsOf = (t, lang) => t.words?.[lang] ?? t.words?.zh ?? {};
const fill = (text, vars) => String(text ?? '').replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

/* Free play opens when he holds the thing `needs` names (the 小铜炉 · 饭桶, 古四). */
export const fantongOpen = (content, state) => {
  const t = tableOf(content);
  return Boolean(t && (state.bag?.[t.needs?.item] ?? 0) > 0);
};

/* His realm as a number: a whole realm counts `realm_per_tier`, a step inside it its share (练气九层 2.7, 筑基 3+). */
export function realmOf(content, state, t = tableOf(content)) {
  const per = t?.odds?.realm_per_tier ?? 3, tiers = content.ladder?.tiers ?? [];
  const at = Math.max(0, tiers.findIndex(x => x.id === state.tier));
  const steps = Math.max(1, tiers[at]?.thresholds?.length ?? 1);
  return per * (at + Math.min(1, (state.step ?? 0) / steps));
}

/* The 炉炭 a pot may take (Hanli 11-04: 「按当前层数」, the 灵石 cap ÷ 10 since 2026-11-12): `fuel.per_layer` × his running
   层 — counted on across the realms (练气一层 1 … 九层 9, 筑基一层 10 … 九层 18) — and never under `fuel.min`
   (练气零层 still 1). A table with a plain `max` keeps it. */
export function layerIndex(content, state) {
  const tiers = content.ladder?.tiers ?? [], at = Math.max(0, tiers.findIndex(x => x.id === state.tier));
  const below = tiers.slice(0, at).reduce((n, x) => n + (x.thresholds?.length ?? 0) - (x.zero ? 1 : 0), 0);
  return below + (tiers[at] ? layerNo(content, tiers[at].id, state.step ?? 0) : 0);
}
export function fuelCap(content, state, t = tableOf(content)) {
  const L = t?.fuel ?? {};
  if (L.per_layer == null) return L.max ?? 0;
  return Math.max(L.min ?? 0, L.per_layer * layerIndex(content, state));
}

/* ── What exists for this save: the 回 reached, the beasts beaten, the 卷 open, a once-thing not had ── */
/* A 破境丹 row (`breach`) fits the realm one above his: the furnace makes the pill for the door ahead of him. With `near`
   (book.gates, 2026-11-12: the sect has one a year, 「全观一年一颗」) only once he stands within the last `near` 层 of the realm
   below it — 练气七层 and up for the 筑基丹; before that it is simply not in the pool. */
function breachFits(content, state, id, near = null) {
  const tiers = content.ladder?.tiers ?? [], at = tiers.findIndex(x => x.id === state.tier);
  if (tiers.findIndex(x => x.id === itemOf(content, id)?.tier) !== at + 1) return false;
  if (!(near > 0)) return true;
  const layers = (tiers[at].thresholds?.length ?? 0) - (tiers[at].zero ? 1 : 0);
  return layerNo(content, tiers[at].id, state.step ?? 0) > layers - near;
}
function rowOpen(content, state, t, row, beyond = false) {
  if (!state || !content) return true; // the bare roll (tests, the 游戏厅's sample) sees every row
  if (row.hui && huiOrder(content, row.hui) > huiOrder(content, huiNow(content, state))) return false;
  if (row.breach && !breachFits(content, state, row.item, row.near)) return false;
  // `after`: a scene he has finished (仙丹: 卷一's last, 01-end — never in 卷一; design.md § 丹药).
  if (row.after && !(state.done_scenes ?? []).includes(row.after)) return false;
  if (row.beast && !(state.beasts?.[row.beast]?.won > 0)) return false;
  if (!row.item) return true;
  const item = itemOf(content, row.item);
  // A later 卷's thing is drawn by nothing but the glimpse (`beyond`: the preview, fantong-roll.mjs rowsFor) — the one door a 卷 not open has.
  if (!item || ((item.juan ?? 1) > 1 && !beyond)) return false;
  if ((t.once?.kinds ?? []).includes(item.kind) && hasFound(state, row.item)) return false;
  return true;
}

/* ── The book's fixed outputs and the 方子 ── */
const sameSet = (a, b) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');
const liveStory = (content, t) => (t.recipes?.story?.list ?? []).filter(r => !content || r.in.every(id => itemOf(content, id)));
const storyFor = (content, t, ids) => liveStory(content, t).find(r => sameSet(r.in, ids)) ?? null;
const storyIn = (content, t, ids) => liveStory(content, t).filter(r => ids.some(id => r.in.includes(id)));
const recipeFor = (t, ids, fuel, found = null, content = null, state = null) => (ids.length === 1
  ? (t.recipes?.list ?? []).find(r => r.in === ids[0] && (r.fuel ?? 0) === fuel && (!r.pages || found?.includes(r.id))
    && rowOpen(content, state, t, { hui: r.hui })) ?? null : null);

/* The roll on a save (or bare, for the tests): the 方子 and the book's pot resolved here, the pools gated by `content`
   and `state` when given (rules/fantong-roll.mjs roll). `found`: the 方子 known. */
export function rollFeed(t, { ids, id, found = null, content = null, state = null, ...o }) {
  ids = ids ?? (id ? [id] : []);
  return roll(t, { ...o, ids, recipe: recipeFor(t, ids, o.fuel ?? 0, found, content, state), story: storyFor(content, t, ids),
    open: content && state ? (r, beyond) => rowOpen(content, state, t, r, beyond) : null });
}
/* Its exact odds (fantong-roll.mjs odds), gated the same way. */
export const chances = (t, { content = null, state = null, ...o }) => odds(t, { ...o, open: content && state ? (r, beyond) => rowOpen(content, state, t, r, beyond) : null });

/* ── What may go in: what his 储物袋 holds, and nothing else (Hanli 2026-10-27) ── */
/* What the bucket may have of a stack: all but the `keep` the story still reads from the bag (鼎苔: one for the 筑基). */
/* …and only while a breakthrough still ahead reaches for it (ladder.json breakthrough.pill.items): past the 筑基, the
   鼎苔 kept for its throw is a 凡物 like the rest. A kept thing no breakthrough names is kept always. */
function readAhead(content, state, id) {
  const tiers = content.ladder?.tiers ?? [], at = tiers.findIndex(x => x.id === state.tier);
  const lists = Object.entries(content.ladder?.breakthrough?.pill?.items ?? {}).filter(([, ids]) => [].concat(ids).includes(id));
  return !lists.length || lists.some(([tier]) => tier === '*' || tiers.findIndex(x => x.id === tier) > at);
}
const keptOf = (content, t, state, id) => (readAhead(content, state, id) ? t.keep?.items?.[id] ?? 0 : 0);
const spareOf = (content, t, state, id) => Math.max(0, (state.bag?.[id] ?? 0) - keptOf(content, t, state, id));
/* Why a thing of the bag may not go in, as a reason the board names on its tile (Hanli 11-02: what cannot be fed
   still shows, dimmed, with why): `needs` the bucket itself · `fuel` the 炉炭 · `worn` · `story` (a thing the story needs, never in,
   or the book's pot waiting on its scene) · `keep` (all he has is what the story still reads). null: it may. */
function whyNot(content, state, t, id) {
  if (!id || !itemOf(content, id)) return 'unknown';
  if (id === t.needs?.item) return 'needs';
  if (id === t.fuel?.item) return 'fuel'; // bought to burn in the pot, never put in it
  if (Object.values(state.wear ?? {}).includes(id)) return 'worn';
  if (freeSlot(content, state, id)) return 'story';
  if ((t.never?.kinds ?? []).includes(itemOf(content, id).kind) || (t.never?.items ?? []).includes(id)) return 'story';
  // The book's own pot: its inputs wait for the scene that feeds them (recipes.story `after`).
  if (storyIn(content, t, [id]).some(r => !(state.done_scenes ?? []).includes(r.after))) return 'story';
  if (!(spareOf(content, t, state, id) > 0)) return (state.bag?.[id] ?? 0) > 0 ? 'keep' : 'unknown';
  return null;
}
const feedable = (content, state, t, id) => (whyNot(content, state, t, id) ? null : {});
/* The tier a kept thing is kept for: the first breakthrough still ahead that reaches for it (ladder.json), named. */
function keptFor(content, state, id) {
  const tiers = content.ladder?.tiers ?? [], at = tiers.findIndex(x => x.id === state.tier);
  const ahead = Object.entries(content.ladder?.breakthrough?.pill?.items ?? {}).filter(([, ids]) => [].concat(ids).includes(id))
    .map(([tier]) => tiers.findIndex(x => x.id === tier)).filter(k => k > at).sort((a, b) => a - b)[0];
  return ahead != null ? pick(tiers[ahead]?.name, state.lang) ?? '' : '';
}
/* Every thing of the bag that may not go in now, with its reason in the world's words (fantong.json `why`). */
function heldBack(content, state, t) {
  const why = wordsOf(t, state.lang).why ?? {};
  return Object.fromEntries(Object.keys(state.bag ?? {}).filter(id => (state.bag[id] ?? 0) > 0 && itemOf(content, id)).map(id => [id, whyNot(content, state, t, id)])
    .filter(([, k]) => k && k !== 'unknown').map(([id, k]) => [id, { why: k, say: fill(why[k] ?? '', { n: keptOf(content, t, state, id), for: keptFor(content, state, id) }) }]));
}

/* An output as the board shows it: name, the one line of small print, its picture, its grade. */
/* `n`: how many came out of the pot, never how many the pouch holds now (`stow`'s own n). */
function outBrief(content, state, t, got, grade, n) {
  const item = itemOf(content, got.id);
  return { id: got.id, name: itemName(item, state, state.lang) ?? got.id, hint: pick(item?.hint, state.lang), art: item?.art ?? null, grade,
    ...(item?.zhuan ? { zhuan: item.zhuan } : {}), n, ...(got.offered ? { offered: true } : {}), ...(got.new ? { new: true } : {}) };
}

/* The 方子 found so far, as 录 and the board read them. */
export function fantongRecipes(content, state) {
  const t = tableOf(content), lang = state.lang;
  if (!t) return [];
  const found = state.fantong?.recipes ?? [];
  return (t.recipes?.list ?? []).filter(r => found.includes(r.id)).map(r => ({
    id: r.id, in: itemName(itemOf(content, r.in), state, lang) ?? r.in, fuel: r.fuel ?? 0, out: itemName(itemOf(content, r.out), state, lang) ?? r.out,
  }));
}

/* Every thing the table can give: the item book's rows, the 方子, the gag, the book's two. With `content` and `state`, only
   what this save can get by the lottery — the 图鉴's whole (rows its 回 and 卷 open, never the book's two, which the
   story hands over; a thing it has already had stays counted). */
export function fantongAll(t, content = null, state = null) {
  const ids = new Set(), save = Boolean(content && state);
  for (const r of t.book?.rows ?? []) {
    if (save && !rowOpen(content, state, t, r) && !hasFound(state, r.item)) continue;
    ids.add(r.item);
    if (r.with) ids.add(r.with);
  }
  for (const r of t.recipes?.list ?? []) if (!save || rowOpen(content, state, t, { hui: r.hui })) { ids.add(r.out); ids.add(r.best); }
  for (const e of t.events ?? []) ids.add(e.out);
  if (!save) for (const r of t.recipes?.story?.list ?? []) ids.add(r.out);
  return [...ids];
}
/* The 图鉴's record: things only. (Saves from before 2026-11-12 may hold a 灵石 entry — it is no thing, and is left out.) */
const seenOf = state => (state.fantong?.seen ?? []).filter(s => s.id !== LINGSHI);
/* 饭桶图鉴: what has come out, in the order it first did, with its grade; and how many the table holds. */
export function fantongBook(content, state) {
  const t = tableOf(content), lang = state.lang;
  if (!t) return null;
  const seen = seenOf(state);
  if (!seen.length && !state.fantong?.n) return null;
  return {
    seen: seen.map(s => ({ id: s.id, name: itemName(itemOf(content, s.id), state, lang) ?? s.id, hint: pick(itemOf(content, s.id)?.hint, lang), grade: s.grade })),
    of: new Set([...fantongAll(t, content, state), ...seen.map(s => s.id)]).size, grades: wordsOf(t, lang).grades ?? {},
  };
}

/* The fuel the pot may take: the thing, how many his 层 lets in, how many he holds, and how many 灵石 a piece counts as. */
function fuelBrief(content, state, t, lang) {
  const id = t.fuel?.item, item = itemOf(content, id);
  return item ? { item: id, name: itemName(item, state, lang) ?? id, art: item.art ?? null, max: fuelCap(content, state, t), have: state.bag?.[id] ?? 0, stones: t.fuel.stones ?? 10 } : null;
}

/* The board's reading: may it eat now, when next, what he can feed, the lean colours. */
export function fantongBrief(content, state, now) {
  const t = tableOf(content), lang = state.lang;
  if (!t || !fantongOpen(content, state)) return null;
  const info = t.item_info ? (id) => t.item_info[id] : null;
  const inputs = Object.keys(state.bag ?? {}).filter(id => feedable(content, state, t, id)).map(id => {
    const item = itemOf(content, id), kind = kindOf(t, id, info);
    return { id, name: itemName(item, state, lang) ?? id, art: item?.art ?? null, kind, fam: familyOfKind(t, kind), tier: tierOfItem(t, id), n: spareOf(content, t, state, id) };
  });
  // The line the board says of the pot before 开炉 (games/kailu.js, the same rule as the roll's familyOf).
  const leans = Object.fromEntries(Object.entries(t.families ?? {}).filter(([k]) => k !== '_about').map(([k, v]) => [k, pick(v.lean, lang) ?? null]));
  const tints = Object.fromEntries(Object.entries(t.kinds ?? {}).filter(([k]) => k !== '_about').map(([k, v]) => [k, v.tint ?? null]));
  return {
    name: itemName(itemOf(content, t.needs.item), state, lang),
    inputs, held_back: heldBack(content, state, t), leans, max_in: t.max_in ?? 3, tints, grades: wordsOf(t, lang).grades ?? {}, quips: wordsOf(t, lang).quips ?? {},
    fuel: fuelBrief(content, state, t, lang),
    recipes: fantongRecipes(content, state), fed: state.fantong?.n ?? 0, seen: seenOf(state).length, of: new Set([...fantongAll(t, content, state), ...seenOf(state).map(s => s.id)]).size,
  };
}

const ACTIONS = {
  look: (state, content, ctx) => ({ state: null, result: { ok: true, fantong: fantongBrief(content, state, ctx.now) } }),
  feed: feed,
};

/* Fantong — `look`, or `feed --ids=a,b,c [--fuel=n] [--press=1]` (`--id=x` is a pot of one); or `feed --from=field --herbs=id:年份,… [--fuel=n]`, the herbs
   of the 灵田's basket instead of the bag's things (rules/fantong-field.mjs: pills only). */
export function fantong(state, content, ctx, args = {}) {
  const t = tableOf(content);
  if (!t) return refuse('no-fantong', null);
  const action = String(args.action ?? 'look');
  if (!ACTIONS[action]) return refuse('unknown-action', null, { actions: Object.keys(ACTIONS) });
  if (!fantongOpen(content, state)) return refuse('no-fantong', wordsOf(t, state.lang).no_bucket ?? null);
  return ACTIONS[action](state, content, ctx, args, t);
}

/* The thing that clears the furnace for this pot: held, and not itself going in. */
const liftOf = (content, state, ids) => Object.keys(state.bag ?? {}).find(id => state.bag[id] > 0 && !ids.includes(id)
  && itemOf(content, id)?.effect?.kailu === 'lift') ?? null;

const idsOf = args => (Array.isArray(args.ids) ? args.ids : String(args.ids ?? args.id ?? '').split(',')).map(x => String(x).trim()).filter(Boolean);

function feed(state, content, ctx, args, t0) {
  const lang = state.lang, w = wordsOf(t0, lang), now = ctx.now;
  // `--from=field`: the herbs are the 灵田's basket's, the table to roll on is the pot's own (pills only), and there is no bag stack to hold.
  const field = args.from === 'field' ? fieldIn(content, t0, args) : null;
  if (args.from === 'field' && !field) return refuse('not-feedable', w.not_feedable ?? null);
  const t = field?.table ?? t0;
  const ids = field ? field.ids : idsOf(args), fuel = Number(args.fuel ?? 0) || 0, press = Number(args.press ?? 0) > 0;
  if (!ids.length) return refuse('not-feedable', w.not_feedable ?? null);
  if (ids.length > (t.max_in ?? 3)) return refuse('too-many', w.too_many ?? null);
  // A field pot takes exactly a full pot (三味入炉): pills are whole, so one herb fed alone gave a whole pill and beat a trio. The page waits for the same count.
  if (field && ids.length < (t.max_in ?? 3)) return refuse('too-few', w.too_few ?? null, { have: ids.length, need: t.max_in ?? 3 });
  // Each thing in the pot must be fed — and a stack must hold as many as the pot asks of it.
  const need = {};
  for (const id of field ? [] : ids) need[id] = (need[id] ?? 0) + 1;
  const how = {};
  for (const [id, n] of Object.entries(need)) {
    how[id] = feedable(content, state, t, id);
    if (!how[id] || spareOf(content, t, state, id) < n) return refuse('not-feedable', w.not_feedable ?? null, { id });
  }
  if (field && fuel < field.fuelMin) return refuse('no-fuel', w.no_fuel ?? null);
  // The herbs of the basket: asked for before the roll, so a pot that holds none is refused whole — the save with them out is used once it has fed.
  const took = field ? takeHerbs(state, content, ctx, field.herbs) : null;
  if (took && !took.state) return took;
  // (A call from before 2026-11-12 may still send `lingshi`: it is read as no fuel, without a word.)
  if (!Number.isInteger(fuel) || fuel < 0 || fuel > fuelCap(content, state, t)) return refuse('bad-fuel', null);
  if (fuel && (state.bag?.[t.fuel.item] ?? 0) < fuel) return refuse('no-fuel', w.no_fuel ?? null);
  // The book's pot, once its thing is his: refused, nothing spent.
  const story = field ? null : storyFor(content, t, ids);
  if (story && (hasFound(state, story.out) || Object.values(state.wear ?? {}).includes(story.out))) return refuse('had', w.had ?? null);

  const f = state.fantong ?? {};
  const n = f.n ?? 0, today = dayKey(now);
  const herHere = Boolean(state.companion?.joined && !state.companion?.away);
  // A thing in the bag that clears the furnace (effect `kailu: 'lift'`) lifts this pot a notch and is spent with it.
  const lift = liftOf(content, state, ids);
  const roll = rollFeed(t, {
    seed: `${state.world}|${state.name ?? ''}|${today}|${n}|${[...(field?.keys ?? ids)].sort().join('+')}|${fuel}${f.spat ? `|${f.spat}` : ''}`, ids, fuel, press, lift: Boolean(lift), herHere,
    ...(field ? { worths: field.worths } : {}),
    realm: realmOf(content, state, t), pity: f.dry ?? 0, found: f.recipes ?? [], content, state,
  });
  // It chews and spits the pot back whole: nothing spent, no wait — the gag, not a loss.
  // (Counted, so the next try is a fresh roll, not the same 「呸」.)
  if (roll.refused) {
    const s = clone(state);
    s.fantong = { ...f, spat: (f.spat ?? 0) + 1 };
    return { state: s, result: { ok: true, spat_back: true, say: w.spat_back, fed: { ids, fuel }, outs: [], fantong: fantongBrief(content, s, now) } };
  }

  const s = took ? took.state : clone(state);
  for (const [id, k] of Object.entries(need)) { s.bag[id] -= k; if (s.bag[id] <= 0) delete s.bag[id]; }
  if (fuel) { s.bag[t.fuel.item] -= fuel; if (s.bag[t.fuel.item] <= 0) delete s.bag[t.fuel.item]; }
  const lifted = lift && !roll.story && !roll.event ? lift : null;
  if (lifted) { s.bag[lifted] -= 1; if (s.bag[lifted] <= 0) delete s.bag[lifted]; }
  // Into the pouch: every output (the twin too), and a thing's companion (含笑半步颠 · 止笑丸).
  const landed = [];
  const land = (id, grade, k = 1) => landed.push({ got: stow(content, s, id, k, 'fantong'), grade, n: k });
  // The grade he is TOLD is the grade of what came out (`shown`); the one rolled stays the roll's (pity, 压盖, the odds).
  for (const o of roll.outs) { land(o.out, shownOf(o), o.n ?? 1); if (o.with) land(o.with, shownOf(o)); }
  const found = new Set(f.recipes ?? []);
  const discovered = roll.recipe && !found.has(roll.recipe) ? roll.recipe : null;
  if (discovered) found.add(discovered);
  // 方子残页: counted; at `need` its 方子 is worked out.
  const P = t.pages, pages = (f.pages ?? 0) + (P ? landed.filter(l => l.got.id === P.item).length : 0);
  const paged = P && pages >= P.need && !found.has(P.recipe) ? P.recipe : null;
  if (paged) found.add(paged);
  // 图鉴: the first time each THING comes out.
  const seen = [...(f.seen ?? [])];
  const fresh = [];
  for (const l of landed) if (!seen.some(x => x.id === l.got.id)) { seen.push({ id: l.got.id, grade: l.grade, at: today }); fresh.push(l.got.id); }
  const dry = roll.outs.every(o => o.grade === 'junk') && !roll.event ? (f.dry ?? 0) + 1 : 0;
  s.fantong = { ...f, n: n + 1, at: now.toISOString(), day: today, today: (f.day === today ? f.today ?? 0 : 0) + 1, recipes: [...found],
    seen, dry, spat: 0, ...(P ? { pages } : {}),
    last: { in: ids, out: roll.out, fuel, grade: roll.grade, shown: shownOf(roll), press } };
  delete s.fantong.stars;

  const briefs = landed.map(l => outBrief(content, s, t, l.got, l.grade, l.n));
  const out = briefs[0], extra = roll.outs[0]?.with ? briefs[1] : null, twin = roll.twin ? briefs.at(-1) : null;
  const ev = roll.event ? (t.events ?? []).find(e => e.id === roll.event) : null;
  const named = o => (o.n > 1 ? `${o.name} ×${o.n}` : o.name);
  const line = ev ? pick(ev.say, lang) : fill(w.spit, { name: named(out) });
  const pageLine = P && pages > (f.pages ?? 0) && !paged ? fill(w.page, { n: Math.min(pages, P.need), need: P.need }) : null;
  const say = [line, extra ? fill(w.with, { name: named(extra) }) : null, twin ? fill(w.twin, { name: named(twin) }) : null, pageLine,
    fullLine(s, landed.map(l => l.got))].filter(Boolean).join(' ');
  const shown = shownOf(roll);
  const newRecipe = discovered ?? paged;
  return { state: s, result: {
    ok: true, fed: { ids, id: ids[0], names: ids.map(id => itemName(itemOf(content, id), s, lang) ?? id), name: ids.map(id => itemName(itemOf(content, id), s, lang) ?? id).join(lang === 'en' ? ', ' : '、'), fuel, press },
    out, ...(extra ? { with: extra } : {}), ...(twin ? { twin } : {}), outs: briefs,
    // `grade` here is what the page and the play show: the grade of what came out. The grade rolled is `rolled`.
    grade: shown, grade_name: wordsOf(t, lang).grades?.[shown] ?? shown, rolled: roll.grade,
    ...(lifted ? { lifted: { id: lifted, name: itemName(itemOf(content, lifted), s, lang) } } : {}),
    ...(field ? { field: { herbs: field.herbs, zhuan: field.zhuan, lean: field.lean } } : {}),
    ...(ev ? { her: true } : {}), ...(roll.story ? { story: roll.story } : {}), ...(fresh.length ? { first: fresh } : {}), say,
    ...(newRecipe ? { discovered: fantongRecipes(content, s).find(r => r.id === newRecipe) } : {}),
    fantong: fantongBrief(content, s, now), pouch: pouchBrief(content, s),
  } };
}
