// rules/drawer.mjs — 小游戏抽屉: ONE card, a small game drawn for him (Hanli 2026-12-09: 「统一成一个小游戏抽屉…冷却等其他
// 的都从一个抽屉里出, 玩家有体力, 所以不用有其他限制」 · 「不能让玩家任意选, 随机出…最好是玩家没玩过, 或者玩的较少的」 · 「如果玩家点了
// 关闭, 就减少再次被抽取的概率」). Part of the rules engine; rules.mjs is its one door (the verb `drawer`; the settle runs at
// rules/locks.mjs gated, the door every verb passes).
//
// THE ONE PLACE that decides which small game he may play beside the story, and settles its round. Every game the
// drawer can deal is one entry of the catalogue (rules/drawer-games.mjs: 兽潮 · 切磋 · 妖兽出没 · 饭桶 · 本王考考你 · 对对子 · 心魔 ·
// the practice boards · the story's levels passed); a game module says how its game is run, never when it may be played — no cooldown, no
// day's cap, no 时辰: 体力 is the only limit (tests/drawer-lock.test.mjs holds it).
//
//   draw    one offer at a time, weighted to what he has played least: (plays 0 ? 4 : 2/√plays) × max(0.1, 0.5^closes),
//           keyed by the save's seed and the draw's number (`seq`) — the same on the Mac and the phone, through a reload,
//           a new day or a 时辰. A family (the story's ~140 levels, drawer-games.mjs `family`) is ONE game in that draw,
//           weighed by its levels' plays and closes together; the level is then drawn inside it by the same weight. The offer is pinned on the save at the next write; only a round settled (won, lost) or
//           cancelled (✕) draws the next.
//   play    `drawer --action=play`: the offer becomes the open round — its 体力 snapshotted (`cost`), nothing spent;
//           a game met at a place of the map (妖兽出没's pool) walks him there first. A spent pool refuses play; the offer
//           never changes for it. The result's `open` says how the page opens the game (cards.js's openers).
//   move    `drawer --action=move --rid=…`: his first move (the page's first touch on the game; the rules' own first move
//           — a 下联 sent, a card fight's first marks — needs none). Opening is not a move.
//   cancel  `drawer --action=cancel [--rid=…]`: ✕. Before his first move nothing; after it, half the round's 体力
//           rounded up; never a reward. With no round open, ✕ on the card lets the offer go. Either way the game's
//           close is counted (its weight halves, never below a tenth) and the next is drawn.
//   settle  the game's own verb ending the round (a win handed in, a loss) — the round's full 体力, once, here; the
//           game's own pay is its module's. A duplicate or stale call finds no round and does nothing.
//
// 闭关 is no small game (Hanli 12-09: 「闭关不算小游戏」): it stays out of the drawer, reachable as ever. The story's
// boards, 差事 and the map are untouched: an errand's board is reached its own way and counts for it.
import { lockedOf, pick, poolSpent, seedOf, settleStamina } from '../state.mjs';
import { sideLine } from './hui.mjs';
import { beatOf, sceneOf } from './world.mjs';
import { clone, refuse, spendStamina } from './core.mjs';
import { CATALOGUE, gameOfKind } from './drawer-games.mjs';
import { roundOf } from './drawer-round.mjs';
import { move as travelMove } from './travel.mjs';
import { gated } from './locks.mjs';

/* Move as the page's call would walk it, through every gate (made at first use: the rules' modules import one another). */
let walker = null;
const walk = (state, content, ctx, args) => (walker ??= gated({ move: travelMove }).move)(state, content, ctx, args);

/* The weights (Hanli 12-09's words; the numbers the design's, accepted 2026-12-09). */
export const WEIGHT = { fresh: 4, played: 2, close: 0.5, floor: 0.1 };
export const weightOf = (plays = 0, closes = 0) => (plays > 0 ? WEIGHT.played / Math.sqrt(plays) : WEIGHT.fresh) * Math.max(WEIGHT.floor, WEIGHT.close ** closes);

/* The save's drawer record: the draw's number, the offer pinned, the round open, and each game's plays and closes. */
const recOf = state => state?.drawer ?? {};
const plays = (rec, id) => rec.plays?.[id] ?? 0;
const closes = (rec, id) => rec.closes?.[id] ?? 0;

/* A number in (0, 1) from a key (FNV-1a, then a final mix). */
function coin(key) {
  let h = 0x811c9dc5;
  for (const ch of String(key)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (((h ^ (h >>> 16)) >>> 0) + 1) / 4294967297;
}

/* Every game the drawer may deal: the catalogue's entries, each its kind's facts — opened by the story, its content there —
   never a clock, never what holds him now (drawerHeld): so the draw, and the offer pinned, stand through a fight or 闭关.
   None before 入门: a small game pays 修为, and the story has not opened cultivation yet (the prologue's lock). */
export function drawerEntries(content, state, now) {
  if (!state || lockedOf(content, state).includes('cultivation')) return [];
  return CATALOGUE.flatMap(g => g.entries(content, state, now).map(e => ({ ...e, kind: g.kind, ...(g.family ? { family: g.kind } : {}) })));
}
/* What holds the card now — it stays, unplayable, and its draw never moves for it: a fight open, 闭关, a sealed instance or
   a 秘境 run (the world outside is held there), a key beat's lock, a 今 interlude — or its game's own (银月 away for
   本王考考你, nothing in the bag for the 饭桶). Null: it may be played. */
export function drawerHeld(content, state, e) {
  if (state.fight) return 'fight';
  if (state.seclusion) return 'seclusion';
  if (state.sealed || state.mijing?.run || state.rerun) return 'sealed';
  if (beatOf(content, state)) return 'beat';
  if (sideLine(content, sceneOf(content, state))) return 'side';
  return e ? gameOfKind(e.kind)?.held?.(content, state, e) ?? null : null;
}

/* The highest seeded key u^(1/w) (Efraimidis–Spirakis) among `items` ({ id, w }), each keyed by `salt` and its id. */
function keyed(items, salt) {
  let best = null;
  for (const x of items) {
    const key = coin(`${salt}|${x.id}`) ** (1 / x.w);
    if (!best || key > best.key || (key === best.key && x.id < best.x.id)) best = { x, key };
  }
  return best?.x ?? null;
}
/* The draw, on the save's seed and the draw's number: first among the games — an entry alone, or a family as one, weighed by
   its members' plays and closes summed (Hanli's 「最好是玩家没玩过, 或者玩的较少的」 read for the family as a whole, so ~140
   story levels never swamp the card) — then, in a family, among its members by their own. */
export function drawOne(entries, rec, seed) {
  const salt = `${seed}|${rec.seq ?? 0}`, games = new Map();
  for (const e of entries) {
    const id = e.family ? `family:${e.family}` : e.id;
    if (!games.has(id)) games.set(id, { id, members: [] });
    games.get(id).members.push(e);
  }
  const sum = (ms, f) => ms.reduce((n, m) => n + f(rec, m.id), 0);
  const game = keyed([...games.values()].map(g => ({ ...g, w: weightOf(sum(g.members, plays), sum(g.members, closes)) })), salt);
  if (!game) return null;
  if (!game.id.startsWith('family:')) return game.members[0];
  return keyed(game.members.map(m => ({ id: m.id, m, w: weightOf(plays(rec, m.id), closes(rec, m.id)) })), `${salt}|${game.id}`).m;
}

/* The offer standing now: the open round's game; else the one pinned, while the catalogue still holds it; else the draw. */
export function offerOf(content, state, now, entries = drawerEntries(content, state, now)) {
  const rec = recOf(state), round = roundOf(state);
  if (round) return entries.find(e => e.id === round.id) ?? { id: round.id, kind: round.kind, title: round.title ?? null, ...(round.task ? { task: round.task } : {}), ...(round.at ? { at: round.at } : {}) };
  const pinned = rec.offer?.id && rec.offer.seq === (rec.seq ?? 0) ? entries.find(e => e.id === rec.offer.id) : null;
  return pinned ?? drawOne(entries, rec, seedOf(state));
}

/* Why this one: a fact, never a claim about the odds. */
function reasonOf(rec, entries, e) {
  const n = plays(rec, e.id);
  if (!n) return 'unplayed';
  return entries.every(x => plays(rec, x.id) >= n) ? 'less_played' : 'drawn';
}

/* The round's 体力 and how its game opens, as the catalogue says (`s`: the save the round is open on). */
const costOf = (content, state, e, now) => Math.max(0, Math.round(gameOfKind(e.kind)?.cost(content, state, e, now) ?? 0));
const opensOf = (e, content, s, now) => gameOfKind(e.kind)?.opens(e, content, s, now) ?? null;

/* Look's `drawer` (the phone builds from it, design.md § 小游戏抽屉):
     { offer: { id, kind, title, task?, at?, cost, reason, plays, closes } | null,
       round: { rid, id, started, cost, half, open: { opens, arg?, stage? } } | null,   // open: the offer is its game
       affordable,                                        // false: 体力 spent and the round costs some — play waits for 闭关
       held? }                                            // what holds the card now (drawerHeld): it waits, unplayable */
export function drawerLook(content, state, now) {
  const entries = drawerEntries(content, state, now), round = roundOf(state);
  if (!entries.length && !round) return null;
  const e = offerOf(content, state, now, entries);
  if (!e) return null;
  const rec = recOf(state), cost = round?.cost ?? costOf(content, state, e, now);
  return {
    offer: { id: e.id, kind: e.kind, title: e.title ?? null, ...(e.task ? { task: e.task } : {}), ...(e.at ? { at: e.at } : {}), cost, reason: reasonOf(rec, entries, e), plays: plays(rec, e.id), closes: closes(rec, e.id) },
    round: round ? { rid: round.rid, id: round.id, started: Boolean(round.started), cost: round.cost, half: Math.ceil(round.cost / 2), open: opensOf(round, content, state, now) } : null,
    affordable: cost === 0 || !poolSpent(content, state),
    ...(!round && drawerHeld(content, state, e) ? { held: drawerHeld(content, state, e) } : {}),
  };
}

/* The next draw pinned on `s` (mutated): the draw's number moved on, the offer drawn now. */
function drawNext(content, s, now) {
  const rec = s.drawer;
  rec.seq = (rec.seq ?? 0) + 1;
  const e = drawOne(drawerEntries(content, s, now), rec, seedOf(s));
  rec.offer = e ? { id: e.id, seq: rec.seq } : null;
}
/* The record on `s`, made if new (mutated). */
const recFor = s => (s.drawer = { seq: 0, plays: {}, closes: {}, offer: null, round: null, ...(s.drawer ?? {}) });

/* A round's 体力 taken (mutated): the pool spent to 0 at most — a settle is never refused. */
function charge(content, s, now, n) {
  if (n > 0) spendStamina(content, s, { now }, 'game', 1, n);
}

/* ── The verb ── */
export function drawer(state, content, ctx, args = {}) {
  const action = String(args.action ?? 'look'), now = ctx.now;
  if (action === 'look') return { state: null, result: { ok: true, drawer: drawerLook(content, state, now) } };
  if (action === 'play') return play(state, content, now, args);
  if (action === 'move') return move(state, args);
  if (action === 'cancel') return cancel(state, content, now, args);
  return refuse('unknown-action', null, { actions: ['look', 'play', 'move', 'cancel'] });
}

const PLAY_SAY = {
  empty: { zh: '抽屉里暂时没有小游戏。', en: 'Nothing in the drawer just now.' },
  aside: { zh: '书还摊着。先接着读完，再去那里。', en: 'The book is still open. Read on first, then go there.' },
  spent: { zh: '体力耗尽了。闭关回满再来。', en: 'Out of stamina. Rest in seclusion, then come back.' },
};
/* `play [--id=…]`: the offer opens as the round. Again while it is open: the same round (a reload, the other device). */
function play(state, content, now, args) {
  const open = roundOf(state);
  if (open) return resumeRound(state, content, now, open);
  const e = offerOf(content, state, now);
  if (!e) return refuse('empty', pick(PLAY_SAY.empty, state.lang));
  // A tap on a card the other device has already moved past: refused, the page reads the drawer again.
  if (args.id && String(args.id) !== e.id) return refuse('stale', null, { offer: e.id });
  const held = drawerHeld(content, state, e);
  if (held) return refuse('held', null, { held });
  const there = gameOfKind(e.kind)?.walks && e.at && e.at !== state.place;
  if (there && state.aside) return refuse('aside', pick(PLAY_SAY.aside, state.lang));
  const s0 = clone(state);
  settleStamina(content, s0, now);
  // 体力 is the drawer's one limit (Hanli 2026-12-09); a round that costs none (the 饭桶: the bag pays) is never held by it.
  const cost = costOf(content, state, e, now);
  if (cost > 0 && poolSpent(content, s0)) return refuse('no-stamina', pick(PLAY_SAY.spent, state.lang));
  // Met at a place of the map: walked there first, as Move walks — a road refused refuses the play.
  const went = there ? walk(s0, content, { now, quests: [] }, { place: e.at }) : null;
  if (went && !went.result.ok) return went;
  const s = went?.state ?? s0;
  const rec = recFor(s);
  // The entry's facts ride on the round (its task, its place, its wave board): the game's verbs are read against them.
  const round = { rid: `r${rec.seq ?? 0}`, ...e, title: e.title ?? null, cost, started: false, opened: now.toISOString() };
  rec.round = round;
  rec.offer = { id: e.id, seq: rec.seq ?? 0 };
  // No `open` here: the door is read from Look's drawer.round.open alone. Every load fits the beast he meets at a place
  // (rules.mjs standFit) — after a walk the next load may stand another one there, and a door made now would name a beast
  // the duel refuses (phone, 2026-12-09: 5 rounds of 8).
  return { state: s, result: { ok: true, round, ...(went ? { walked: e.at } : {}) } };
}
/* `play` again while the round is open (a reload, the other device): the same round — walked back to its place if he left it. */
function resumeRound(state, content, now, r) {
  if (!(gameOfKind(r.kind)?.walks && r.at && r.at !== state.place)) return { state: null, result: { ok: true, round: r, resumed: true } };
  if (state.aside) return refuse('aside', pick(PLAY_SAY.aside, state.lang));
  const went = walk(state, content, { now, quests: [] }, { place: r.at });
  if (!went.result.ok) return went;
  const s = went.state ?? state;
  return { state: s, result: { ok: true, round: r, resumed: true, walked: r.at } };
}
/* `move --rid=…`: his first move. Idempotent: a second, or one for a round no longer open, writes nothing. */
function move(state, args) {
  const r = roundOf(state);
  if (!r || (args.rid && String(args.rid) !== r.rid)) return refuse('no-round', null);
  if (r.started) return { state: null, result: { ok: true, started: true } };
  const s = clone(state);
  s.drawer.round.started = true;
  return { state: s, result: { ok: true, started: true } };
}
/* `cancel [--rid=…]`: ✕ — the round, or with none open the offer, let go; counted as closed; the next drawn. */
function cancel(state, content, now, args) {
  const r = roundOf(state);
  if (r && args.rid && String(args.rid) !== r.rid) return refuse('no-round', null);
  if (!r && args.rid) return refuse('no-round', null);
  const e = r ?? offerOf(content, state, now);
  if (!e) return refuse('empty', null);
  const s = clone(state);
  const spent = r ? cancelRound(content, s, r, now) : 0;
  const rec = recFor(s);
  rec.closes = { ...rec.closes, [e.id]: closes(rec, e.id) + 1 };
  drawNext(content, s, now);
  return { state: s, result: { ok: true, cancelled: e.id, stamina: spent, next: s.drawer.offer?.id ?? null } };
}
/* The round let go (mutated): half its 体力 if he had moved, the game's own open state dropped. → the 体力 taken. */
function cancelRound(content, s, r, now) {
  const half = r.started ? Math.ceil(r.cost / 2) : 0, before = s.stamina;
  charge(content, s, now, half);
  gameOfKind(r.kind)?.drop(s, content, r, now);
  s.drawer.round = null;
  return Number.isFinite(before) && Number.isFinite(s.stamina) ? before - s.stamina : 0;
}

/* ── At the door (rules/locks.mjs gated): every verb that passed ── */
/* Does this verb touch the open round — a verb of its game (its end, his first move, its own way out)? */
export function drawerTouches(state, verb, args) {
  const r = roundOf(state), g = r ? gameOfKind(r.kind) : null;
  return Boolean(g?.takes(verb, args, r, state));
}
/* After a verb that passed: the round settled (its end: the full 体力, a play counted, the next drawn), cancelled (the
   game's own ✕ — 收手 · its skip), or started (his first move the rules saw) — and the offer pinned once a write happens.
   `before`: the save the verb read; `next`: the save it writes (mutated). → what the result should say, or null. */
export function drawerAfter(content, before, next, verb, args, result, now) {
  const r = roundOf(before), g = r ? gameOfKind(r.kind) : null;
  const live = roundOf(next);
  if (g && live?.rid === r.rid) {
    const end = g.ends(verb, args, r, result, before);
    if (end === 'cancel') {
      const stamina = cancelRound(content, next, live, now);
      const rec = recFor(next);
      rec.closes = { ...rec.closes, [r.id]: closes(rec, r.id) + 1 };
      drawNext(content, next, now);
      return { drawer: { cancelled: r.id, stamina } };
    }
    if (end === 'won' || end === 'lost') {
      const was = next.stamina;
      charge(content, next, now, live.cost);
      const rec = recFor(next);
      rec.plays = { ...rec.plays, [r.id]: plays(rec, r.id) + 1 };
      rec.round = null;
      drawNext(content, next, now);
      return { drawer: { settled: r.id, outcome: end, stamina: Number.isFinite(was) && Number.isFinite(next.stamina) ? was - next.stamina : 0 } };
    }
    if (!live.started && g.takes(verb, args, r, before) && (g.moves(verb, args, r, before) || verb === 'win')) next.drawer.round = { ...live, started: true };
    return null;
  }
  pinOffer(content, next, now);
  return null;
}
/* The offer pinned (mutated) when none is, or the one pinned has left the catalogue: the draw as Look shows it now.
   rules.mjs calls it on every write, so the offer a page shows is never redrawn under it. */
export function pinOffer(content, s, now) {
  if (roundOf(s)) return;
  const rec = recOf(s), entries = drawerEntries(content, s, now);
  if (rec.offer && rec.offer.seq === (rec.seq ?? 0) && entries.some(e => e.id === rec.offer.id)) return;
  const e = drawOne(entries, rec, seedOf(s));
  if (!e && !rec.offer) return;
  recFor(s).offer = e ? { id: e.id, seq: s.drawer.seq ?? 0 } : null;
}

/* 先放一放 (rules/aside.mjs): the drawer's verb, and while a round is open every verb of its game, may be played while the
   book is set aside. */
export function drawerTakes(state, verb, args) {
  if (verb === 'drawer') return true;
  const r = roundOf(state), g = r ? gameOfKind(r.kind) : null;
  return Boolean(g?.takes(verb, args, r, state));
}
