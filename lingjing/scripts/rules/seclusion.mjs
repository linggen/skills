// rules/seclusion.mjs — 闭关修炼: time away from the game, spent on ONE thing.
// Part of the rules engine; rules.mjs is its one door.
//
// His, 2026-09-24 (approved, 「one pick」 per seclusion): when 体力 is spent — or
// whenever the player likes — they go into 闭关 on one focus: a 功法 of theirs
// (it gains ★), 修为, or the 本命法宝 (its 重). The hours are real, counted by
// the rules from the save's own stamp and ctx.now, never the page's clock, at
// most `cap_hours`; under `min_hours` nothing grows. While in 闭关 the world
// holds still (`in-seclusion`, like a fight): the only way on is 出关, and the
// stage puts its card first. Playing stays better than sitting — the numbers
// are in rewards.json § seclusion.
import { dayKey, lockedOf, pick, poolSpent, seclusionMsPerPoint, settleStamina, staminaMax, staminaRest } from '../state.mjs';
import { boundOf, growTreasure, TREASURE_TOP, treasureBrief } from './arms.mjs';
import { clone, pay, paysOf, refuse } from './core.mjs';
import { itemOf } from './errands.mjs';
import { cureDandu, eatPill } from './dandu.mjs';
import { needOf, secludeHour } from './playpay.mjs';
import { joinConverted, overStones } from './cap.mjs';

const RULE = content => content.rewards.seclusion ?? null;
const HOUR = 3600_000;
const round1 = n => Math.round(n * 10) / 10;

/* The one-word foci, each with what it grows and whether it may be chosen. */
const FOCI = ['progress', 'treasure'];

const treasureOpen = (content, state) => Boolean(boundOf(content, state)) && state.treasure.level < TREASURE_TOP;

/* The pills that quicken it, held now. */
function pillsOf(content, state) {
  return Object.entries(RULE(content).pills ?? {}).filter(([id]) => state.bag?.[id] > 0)
    .map(([id, mult]) => ({ id, name: pick(itemOf(content, id)?.name, state.lang) ?? id, mult, n: state.bag[id] }));
}

/* ── 聚灵阵: 闭关 draws on 灵石, then breathes on (design.md § 耗材, 2026-11-12: 「凡人里修炼是要吸取灵石的灵力的, 我们闭关还是
   可以让用户选择用灵石加速」; balance.json `julin`, from master.julin). Off (`on` false), 闭关 is as it was. On, going in on
   修为 he lays 灵石 — none to what the 阵 holds and the day still allows — and they are drawn first, at one steady pace (a full
   阵 in `hours`), each worth `per_stone` 修为, never past the bar; then 吐纳, `trickle` of the layer an hour (whole, at least
   1; a pill's ×hours on it), until he comes out. Out early, what was not drawn comes back. The 阵 is bought up a level at a
   time (`array` its share of the layer by level, `costs` each level's), once each. ── */
const J = content => (content.balance?.julin?.on ? content.balance.julin : null);
const arrayLevel = (content, state) => Math.min(J(content).array.length, Math.max(1, Number(state.julin?.level) || 1));
/* 灵石 the 阵 holds at his level, on the layer he sits on (0 at 零层: it takes nothing). */
export function arrayHolds(content, state) {
  const j = J(content), need = needOf(content, state);
  return j && need > 0 ? Math.floor((j.array[arrayLevel(content, state) - 1] * need) / j.per_stone) : 0;
}
/* Drawn today (laid in a 闭关 begun today, less what came back). */
const drawnToday = (state, now) => (state.julin?.day === dayKey(now) ? state.julin.drawn ?? 0 : 0);
/* What the day still allows: `per_day` full 阵s at its size now, less what was drawn today — shared by every 闭关 of the day. */
const dayLeft = (content, state, now) => Math.max(0, Math.floor(arrayHolds(content, state) * J(content).per_day) - drawnToday(state, now));
/* 吐纳's 修为 an hour: `trickle` of the layer, whole, at least 1 (0 at 零层). */
const trickleHour = (content, state) => { const need = needOf(content, state); return need > 0 ? Math.max(1, Math.floor(J(content).trickle * need)) : 0; };
/* The most he may lay now: what the 阵 holds, the day allows and the purse has. */
const mostLaid = (content, state, now) => Math.max(0, Math.min(arrayHolds(content, state), dayLeft(content, state, now), Math.floor(state.wealth ?? 0)));
/* The 修为 the bar still takes where he sits (core.mjs paysOf: the cap and the doors he may step), at most `want`. */
const roomFor = (content, state, now, want) => (want > 0 ? paysOf(content, state, now, { table: 'seclusion', progress: want, exact: true })?.progress ?? 0 : 0);
/* At the bar's top (core.mjs paysOf takes none of it) an hour's 修为 lands as 灵石 (rules/cap.mjs landProgress, overStones):
   the cards say what an hour brings, never a 修为 that will not land (Hanli 12-06: 「修为满了后, 闭关还显示涨修为吗?」). */
const capStones = (content, state, now, perHour) => (perHour > 0 && roomFor(content, state, now, perHour) === 0 ? { stones_hour: overStones(content, state, perHour) } : {});
/* Look's facts for the choice (the page writes the words): the 阵's level and size, today's remaining, the purse, the next
   level's price, the pace, each stone's worth, 吐纳's an hour, and the three presets (none · half · full of what he may lay). */
function factsOf(content, state, now) {
  const j = J(content);
  if (!j) return null;
  const level = arrayLevel(content, state), holds = arrayHolds(content, state), most = mostLaid(content, state, now);
  const next = level < j.array.length ? { level: level + 1, price: j.costs[level], holds: Math.floor((j.array[level] * needOf(content, state)) / j.per_stone) } : null;
  // `room`: the 修为 the bar still takes — 灵石 past it are not drawn (and come back).
  return { level, top: j.array.length, holds, left_today: dayLeft(content, state, now), wallet: Math.floor(state.wealth ?? 0), most,
    per_stone: j.per_stone, hours: j.hours, pace: holds ? holds / j.hours : 0, trickle: trickleHour(content, state), next,
    room: roomFor(content, state, now, holds * j.per_stone), presets: { none: 0, half: Math.floor(most / 2), full: most } };
}
/* What laying `n` would do on the facts `b`, as the card says it (the rules' own reckoning — the card shows this, never its own sums). */
function previewOn(j, b, n) {
  if (!b || !(n > 0) || !b.pace) return { stones: 0, hours: 0, progress: 0, trickle: b?.trickle ?? 0 };
  const drawn = Math.min(n, Math.floor(b.room / j.per_stone));
  return { stones: n, hours: Math.round((drawn / b.pace) * 100) / 100, progress: drawn * j.per_stone, ...(drawn < n ? { back: n - drawn } : {}), trickle: b.trickle };
}
export const julinPreview = (content, state, now, n) => previewOn(J(content), factsOf(content, state, now), n);
/* The facts, and with them `previews`: what each preset would do (the same reckoning as julinPreview), so a card that only
   gets Look's facts — the phone's — shows the rules' sums rather than its own. */
export function julinBrief(content, state, now) {
  const b = factsOf(content, state, now);
  if (!b) return null;
  const j = J(content);
  return { ...b, previews: Object.fromEntries(Object.entries(b.presets).map(([k, n]) => [k, previewOn(j, b, n)])) };
}

/* 出关 on a sitting with the 阵 laid (`sec.julin`, stamped going in): the stones its real hours drew — never past the bar —
   then 吐纳 on the rest of the hours (counted: a pill's ×), each paid as it is (`exact`); what was not drawn back to the purse. */
function julinGrow(content, s, sec, h, ctx) {
  const L = sec.julin, per = L.per_stone;
  const byTime = L.pace > 0 ? Math.min(L.laid, Math.floor(h.real * L.pace + 1e-9)) : 0;
  const drawn = Math.min(byTime, Math.floor(roomFor(content, s, ctx.now, byTime * per) / per));
  const a = drawn ? pay(content, s, ctx, { table: 'seclusion', progress: drawn * per, exact: true }) : null;
  const back = L.laid - drawn;
  if (back > 0) {
    s.wealth = (s.wealth ?? 0) + back;
    if (s.julin?.day === L.day) s.julin = { ...s.julin, drawn: Math.max(0, (s.julin.drawn ?? 0) - back) };
  }
  // 吐纳: on the hours past the drawing, at the rate stamped going in; under `min_hours` none (as 闭关 always was).
  const breathe = h.grows ? Math.max(0, h.real - (L.pace > 0 ? drawn / L.pace : 0)) * (sec.mult ?? 1) : 0;
  const want = Math.floor(breathe * (L.trickle ?? 0) + 1e-9);
  const b = want ? pay(content, s, ctx, { table: 'seclusion', progress: want, exact: true }) : null;
  const levels = [...(a?.levels ?? []), ...(b?.levels ?? [])], hold = b?.hold ?? a?.hold, converted = joinConverted(a?.converted ?? null, b?.converted ?? null);
  return { progress: { paid: (a?.progress ?? 0) + (b?.progress ?? 0), levels, ...(hold ? { hold } : {}), ...(converted ? { converted } : {}),
    julin: { laid: L.laid, drawn, back, stones: a?.progress ?? 0, trickle: b?.progress ?? 0, per_stone: per } } };
}

/* A level of the 阵 bought (`seclude --action=array`, the page's): once each, at its price; refused plainly when he cannot. */
function buyArray(state, content, ctx) {
  const j = J(content), lang = state.lang;
  if (!j) return refuse('no-julin', null);
  if (state.seclusion) return refuse('in-seclusion', pick(SAY_IN, lang));
  const level = arrayLevel(content, state);
  if (level >= j.array.length) return refuse('array-top', pick({ zh: '聚灵阵已是最大。', en: 'The array is at its largest.' }, lang));
  const price = j.costs[level], have = Math.floor(state.wealth ?? 0);
  if (have < price) return refuse('too-poor', pick({ zh: `灵石不够：要 ${price}，囊中 ${have}。`, en: `Not enough spirit stones: ${price} asked, ${have} held.` }, lang), { price, have });
  const s = clone(state);
  s.wealth = (state.wealth ?? 0) - price;
  s.julin = { ...s.julin, level: level + 1 };
  return { state: s, result: { ok: true, level: level + 1, price, julin: julinBrief(content, s, ctx.now) } };
}

/* What may be chosen going in: the page's 闭关 card reads this. */
function choices(content, state, now = new Date()) {
  return {
    progress: true,
    // 修为 an hour at the layer he sits on, as it lands (a night's share of the layer over its hours) — with the 阵 on, 吐纳's.
    per_hour: J(content) ? trickleHour(content, state) : Math.round(secludeHour(content, state) ?? 0),
    ...capStones(content, state, now, J(content) ? trickleHour(content, state) : Math.round(secludeHour(content, state) ?? 0)),
    ...(J(content) ? { julin: julinBrief(content, state, now) } : {}),
    treasure: treasureOpen(content, state) ? treasureBrief(content, state) : null,
    pills: pillsOf(content, state),
    // The whole pool's hours in 闭关 (rewards.json stamina.refill), for the chooser's rule line — as `rest_hours` too, the
    // field the phone's line reads (「满{rest}小时体力回满」 stays true: linear, whole at that hour).
    rule: { ...RULE(content), fill_hours: content.rewards.stamina.refill?.seclusion_hours ?? null, rest_hours: content.rewards.stamina.refill?.seclusion_hours ?? RULE(content).rest_hours },
  };
}

/* The hours in: real (capped), and as counted (a pill's multiplier). */
function hoursOf(content, sec, now) {
  const r = RULE(content), real = Math.min(r.cap_hours, Math.max(0, (now - new Date(sec.since)) / HOUR));
  return { real, counted: real * (sec.mult ?? 1), grows: real >= r.min_hours };
}

/* Each focus, grown by `hours`, on the state in hand — one entry per focus,
   so a new focus is a row here, never another branch. */
const GROW = {
  progress: (content, s, sec, hours, ctx) => {
    // An hour's share of the layer he sits on (balance.json play_pay.seclusion, rules/playpay.mjs secludeHour).
    const want = Math.floor(hours * (secludeHour(content, s) ?? 0));
    if (!want) return { progress: { paid: 0 } };
    const p = pay(content, s, ctx, { table: 'seclusion', progress: want });
    // Past the cap the rest is 灵石 (rules/cap.mjs landProgress): 出关's card says both.
    return { progress: { paid: p.progress, levels: p.levels, ...(p.hold ? { hold: p.hold } : {}), ...(p.converted ? { converted: p.converted } : {}) } };
  },
  treasure: (content, s, sec, hours) => {
    const r = RULE(content), from = s.treasure?.level ?? 0;
    if (!boundOf(content, s)) return { treasure: null };
    let pool = (s.treasure.tempered ?? 0) + hours;
    while (pool >= r.treasure_hours && growTreasure(content, s, 'seclusion')) pool -= r.treasure_hours;
    const top = s.treasure.level >= TREASURE_TOP;
    s.treasure = { ...s.treasure, tempered: top ? 0 : round1(pool) };
    if (!s.treasure.tempered) { const { tempered, ...t } = s.treasure; s.treasure = t; }
    return { treasure: { name: s.treasure.name, from, to: s.treasure.level, step: treasureBrief(content, s).step, tempered: top ? 0 : round1(pool), need: r.treasure_hours } };
  },
};

/* 出关 on the state in hand (a copy): what grew, and the seclusion closed.
   The same reckoning serves the running card's preview — on a copy — and the
   settle, so what the card says is what lands. */
function emergeOn(content, s, ctx) {
  const sec = s.seclusion, r = RULE(content), h = hoursOf(content, sec, ctx.now);
  // 体力 came back all through the sitting, at the 闭关 rate on real minutes, whatever the focus and under
  // `min_hours` too (state.mjs settleStamina; Hanli 2026-11-02: 「体力不要自动回, 只有闭关才回」) — settled to now.
  const before = s.stamina;
  settleStamina(content, s, ctx.now);
  delete s.seclusion;
  // Kept for the breakthrough's chance: a 闭关 just done steadies it (breakthrough.mjs).
  s.last_seclusion = { at: ctx.now.toISOString(), hours: round1(h.real) };
  // A sitting begun on a 功法 before card training went (main, 2026-11-12) settles as 修为. The 阵 laid going in (`julin`): its
  // stones drawn on real hours whatever the length, then 吐纳 (julinGrow).
  const focus = sec.focus === 'card' ? 'progress' : sec.focus;
  const grown = sec.julin && focus === 'progress' ? julinGrow(content, s, sec, h, ctx) : h.grows ? GROW[focus](content, s, sec, h.counted, ctx) : {};
  // 补转: the body makes up the turns a pill's furnace left out, whatever the focus (rules/dandu.mjs).
  const topBefore = staminaMax(content, s), whole = s.stamina >= topBefore;
  const made = cureDandu(content, s, h.real);
  // …and a pool whole at the lowered top rises with it as the turns are made up: the sitting rested him whole.
  if (whole && staminaMax(content, s) > topBefore) s.stamina = staminaMax(content, s);
  const gained = Math.max(0, (s.stamina ?? 0) - (before ?? 0)), rested = gained > 0 && s.stamina >= staminaMax(content, s);
  if (s.resting && s.stamina >= staminaRest(content, s)) delete s.resting;
  return { focus: sec.focus === 'card' ? 'progress' : sec.focus, since: sec.since, hours: round1(h.real), counted: round1(h.counted), cap: r.cap_hours, min: r.min_hours,
    grows: h.grows, ...(sec.pill ? { pill: { id: sec.pill, name: pick(itemOf(content, sec.pill)?.name, s.lang), mult: sec.mult } } : {}),
    stamina: { gained, now: s.stamina, max: staminaMax(content, s) }, ...(rested ? { rested: true } : {}), ...(made ? { buzhuan: { made, left: s.dandu ?? 0 } } : {}), ...grown };
}

/* What is being worked on, from the first minute: its name and level, and
   the hours toward its next step — `pool` of `need`, `at` when it lands (his,
   2026-09-24: the running card said 「闭关中 ·」 and nothing of what or how far). */
const TARGET = {
  progress: (content, s, sec, counted, now) => {
    const perHour = sec.julin ? sec.julin.trickle ?? 0 : Math.round(secludeHour(content, s) ?? 0);
    return { now: s.progress, per_hour: perHour, ...capStones(content, s, now, perHour), pool: counted, need: 1 };
  },
  treasure: (content, s, sec, counted) => (boundOf(content, s) ? { name: s.treasure.name, level: s.treasure.level, step: treasureBrief(content, s).step,
    pool: (s.treasure.tempered ?? 0) + counted, need: RULE(content).treasure_hours, done: s.treasure.level >= TREASURE_TOP } : null),
};
function targetOf(content, state, now) {
  const sec = state.seclusion, h = hoursOf(content, sec, now), t = TARGET[sec.focus === 'card' ? 'progress' : sec.focus]?.(content, state, sec, h.counted, now);
  if (!t) return null;
  const into = t.pool % t.need, left = (t.need - into) / (sec.mult ?? 1);
  const cap = new Date(new Date(sec.since).getTime() + RULE(content).cap_hours * HOUR);
  const at = new Date(now.getTime() + left * HOUR);
  return { ...t, into: round1(into), at: t.done || at > cap ? null : at.toISOString() };
}

/* Look's `seclusion`: the one running, as it would settle right now. */
export function seclusionBrief(content, state, now) {
  if (!state.seclusion || !RULE(content)) return null;
  const told = emergeOn(content, clone(state), { now });
  // `art`: the closed 洞府 gate the stage paints behind the running card (his, 2026-09-24).
  // `full_at`: when the pool is whole at the 闭关 rate (null when it is); `fill_hours` the whole pool's hours, for the card.
  const ms = seclusionMsPerPoint(content), max = staminaMax(content, state);
  const left = Math.max(0, max - told.stamina.now), at = ms && left ? new Date(now.getTime() + left * ms).toISOString() : null;
  // `left_min`: the minutes until the pool is whole (0: whole now — 出关 is his whenever he likes), the time left Ling tells.
  const leftMin = at ? Math.max(0, Math.ceil((new Date(at) - now) / 60000)) : 0;
  return { ...told, running: true, fill_hours: content.rewards.stamina.refill?.seclusion_hours ?? null, full_at: at, left_min: leftMin, target: targetOf(content, state, now), ...(RULE(content).art ? { art: RULE(content).art } : {}) };
}

/* 闭关 — `info` (what may be chosen; what is running), `enter` with `focus`
   (card + `id`, progress, treasure) and an optional `pill`, `leave` (出关:
   the rules count the hours and settle). */
export function seclude(state, content, ctx, args) {
  if (!RULE(content)) return refuse('no-seclusion', null);
  const action = String(args.action ?? 'info');
  const act = ACTIONS[action];
  if (!act) return refuse('unknown-action', null, { actions: Object.keys(ACTIONS) });
  return act(state, content, ctx, args);
}

const ACTIONS = {
  info: (state, content, ctx) => ({ state: null, result: { ok: true, ...(state.seclusion ? { seclusion: seclusionBrief(content, state, ctx.now) } : { choices: choices(content, state, ctx.now) }) } }),
  enter: enterSeclusion,
  // 聚灵阵 a level up (the page's): once each, its price in 灵石.
  array: buyArray,
  leave: (state, content, ctx) => {
    if (!state.seclusion) return refuse('not-secluded', null);
    const s = clone(state);
    const emerged = emergeOn(content, s, ctx);
    return { state: s, result: { ok: true, emerged } };
  },
};

/* Refused going in, by focus — null when the focus may be taken. */
const FOCUS_CHECK = {
  progress: () => null,
  treasure: (content, state) => (treasureOpen(content, state) ? null
    : [boundOf(content, state) ? 'treasure-top' : 'no-treasure', boundOf(content, state) ? { zh: '本命法宝已是九重。', en: 'Your treasure is at its ninth layer.' } : { zh: '还没有本命法宝。', en: 'No treasure is bound yet.' }]),
};

function enterSeclusion(state, content, ctx, args) {
  const lang = state.lang;
  if (state.seclusion) return refuse('in-seclusion', pick(SAY_IN, lang));
  const focus = String(args.focus ?? '');
  if (!FOCI.includes(focus)) return refuse('no-such-focus', null, { foci: FOCI, choices: choices(content, state) });
  // 灵石 laid in the 阵 (`stones`, focus 修为 only): none to the most he may lay now (what it holds, the day allows, he has).
  const j = J(content), stones = args.stones == null || args.stones === '' ? 0 : Number(args.stones);
  if (!Number.isInteger(stones) || stones < 0) return refuse('bad-stones', null);
  if (stones > 0 && (!j || focus !== 'progress')) return refuse('stones-need-progress', pick({ zh: '灵石只在修为上用得着。', en: 'Spirit stones only help cultivation.' }, lang));
  const no = FOCUS_CHECK[focus](content, state, args);
  if (no) return refuse(no[0], pick(no[1], lang), { choices: choices(content, state) });
  const pillId = String(args.pill ?? '').trim();
  const mult = pillId ? RULE(content).pills?.[pillId] : null;
  if (pillId && !mult) return refuse('not-a-seclusion-pill', null, { pills: pillsOf(content, state) });
  if (pillId && !(state.bag?.[pillId] > 0)) return refuse('not-in-bag', null);
  if (j && stones > mostLaid(content, state, ctx.now)) {
    const b = julinBrief(content, state, ctx.now);
    return refuse('too-many-stones', pick({ zh: `至多布 ${b.most} 块。`, en: `At most ${b.most} stones.` }, lang), { most: b.most, holds: b.holds, left_today: b.left_today, wallet: b.wallet });
  }
  const s = clone(state);
  if (pillId) { s.bag[pillId] -= 1; if (!s.bag[pillId]) delete s.bag[pillId]; eatPill(content, s, pillId); }
  // `spent`: taken on a spent pool behind a story gate that keeps 闭关 shut — it stands there all the same (rules/locks.mjs).
  const spent = lockedOf(content, state).includes('seclusion') && poolSpent(content, state);
  // The 阵 stamped on the sitting (its pace, each stone's worth, 吐纳's rate, the day it counts against): what 出关 settles by,
  // whatever the knobs say then. The stones leave the purse now; what is not drawn comes back.
  const laid = j && focus === 'progress' ? julinLaid(content, s, ctx.now, stones) : null;
  s.seclusion = { focus, since: ctx.now.toISOString(), ...(pillId ? { pill: pillId, mult } : {}), ...(spent ? { spent: true } : {}), ...(laid ? { julin: laid } : {}) };
  return { state: s, result: { ok: true, entered: seclusionBrief(content, s, ctx.now) } };
}

const SAY_IN = { zh: '正在闭关。先出关，再做别的。', en: 'You are in seclusion. Come out first.' };

/* The stones laid going in, on `s`: out of the purse, counted against the day; the sitting's stamp. */
function julinLaid(content, s, now, n) {
  const j = J(content), holds = arrayHolds(content, s), day = dayKey(now);
  const stamp = { laid: n, pace: holds ? holds / j.hours : 0, per_stone: j.per_stone, trickle: trickleHour(content, s), day };
  s.wealth = (s.wealth ?? 0) - n;
  s.julin = { ...s.julin, level: arrayLevel(content, s), day, drawn: drawnToday(s, now) + n };
  return stamp;
}

/* ── While in 闭关, the world holds still ──
   The verbs that change the world are refused `in-seclusion` (the simpler
   honest rule: nothing ends a seclusion but 出关, and 出关 is one tap on the
   stage's first card). Reading, Show, the language and the seclusion's own
   verb stand. `true` holds the verb; a function holds only the calls it says. 问签 (`divine`) stands too: the day's
   签 is drawn in the morning, often before 出关 (Hanli 11-03: 「闭关也能摇签」). */
const SECLUSION_HOLDS = {
  resolve: true, move: true, go: true, enter: true, leave: true, trade: true, tale: a => !['info', 'seed'].includes(a.action),
  meet: true, tame: true, refine: true, task: a => a.action !== 'list', win: true, duel: true, travel: true, build: true,
  load: true, make: true, amend: true, lundao: true, ring: true, deck: true, fantong: a => a.action === 'feed', haggle: true, duizi: a => ['open', 'reverse'].includes(a.action),
  quest: a => !['info', 'kaifu'].includes(a.action), drawer: a => a.action === 'play',
};
export function seclusionHold(state, verb, args = {}) {
  const hold = state?.seclusion ? SECLUSION_HOLDS[verb] : null;
  if (!hold || (typeof hold === 'function' && !hold(args))) return null;
  return refuse('in-seclusion', pick(SAY_IN, state.lang));
}
