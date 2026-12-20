// rules/errands.mjs — 差事: the errands taken and handed in, the book, the director's brief, the gear panel.
// Part of the rules engine; rules.mjs is its one door.
import { offLadderTier } from '../content.mjs';
import { costOf } from '../battle.js';
import { dayKey, fill, itemName, lockedOf, periodKey, pick, peakName, stepName, staminaMax, staminaRest, threshold, tierOf, seedOf } from '../state.mjs';
import { canPick, cardCatalog, fightDeck, gearFight, ownedCards, pickedCards, rootsOf, usable } from './cards.mjs';
import { seedName, zhengCards, zhengRestSay } from './lingtian.mjs';
import { companionOf, hasCompanion, herCard, nearestPlace } from './companion.mjs';
import { readingOf } from './scrolls.mjs';
import { meets, pay, paysOf, paysOfAll } from './core.mjs';
import { workGrant } from './playpay.mjs';
import { writeChoice } from './ledger.mjs';

/* What an errand pays, as it will land: its grant, and an 外门 errand's minutes (rules/playpay.mjs, 2026-10-27). */
export function questPays(content, state, now, q) {
  // Both as one: the cap tried on the whole (core.mjs paysOfAll, Hanli 2026-11-12 — what does not fit shows as 灵石).
  // A fork's (below): its chosen path's — before the choice, nothing is promised.
  const e = errandNow(state, q);
  return paysOfAll(content, state, now, [e.grant, workGrant(content, state, e)].filter(Boolean));
}
import { nameOf, shopOf } from './look.mjs';
import { buyBack, visitorHere } from './visiting.mjs';
import { choreGo, choreHow, choreOpen, choreTalk, isPool, questDone, todayChores } from './chores.mjs';
import { hashOf } from './travel.mjs';
import { tideBegun } from './shouchao.mjs';
import { gamesAt, wallOf, wallPosts } from './rotation.mjs';
import { seriesShut } from './series.mjs';
import { coolingUntil, oddsOf } from './breakthrough.mjs';
import { freeSlot, pouchBrief, roomWith } from './pouch.mjs';
import { GEAR_SLOTS, armSlot, herKey, herSlot, wornCount } from './wear.mjs';
import { chapterLabel, comingOf } from './hui.mjs';
import { capLook, joinConverted, storyAllows } from './cap.mjs';
import { gatesOf, stageBrief, stageGate } from './gates.mjs';
import { errandLine } from './errand-line.mjs';
import { mijingHold } from './mijing.mjs';
import { hiddenRoom, sealedOf, allPlaces, poolBeast, poolResting, atScene, creatureOf, grantPass, hauntsOf, huntable, inCorridor, inMade, ofJuan, passed, pathOf, placeName, placeOf, placeOpen, sceneOf, tooHard, towardOf } from './world.mjs';

/* ── 差事 — the errands the player takes (design.md § 差事) ──
   接 · 记 · 追 · 交. The world offers, the player takes, the rules count, and
   交差 happens where he stands the moment the count is met (his ruling,
   2026-09-18: 不要让用户跑地图) — unless the giver is a PERSON (quests
   `from.person`): what is handed to someone is handed where they are (his,
   2026-09-29: 阿禾 at 坊市, not at 渡口). The book shows where to go. */

export const BOOK_MAX = 3; // a chat game cannot show a log of twenty-five

const questOf = (content, id) => (content.quests ?? []).find(q => q.id === id) ?? noticeOf(content, id) ?? wallOf(content, id);
const questDoneBefore = (state, id) => Boolean(state.quests?.[id]?.done_at);

/* ── A 差事 as a small story: one real choice (Hanli 2026-12-17, doc proposal-D § 4; design.md § 差事 · 一个选择) ──
   A quest's `fork` {at?, ask, paths: [{id, label, need?, done, mark, ledger?, grant?, work?, settles?, repays?, take?, refuse?, needs?}]}: after its own
   `need`, the errand waits for `quest choose` at the fork's place (`at`, else the giver's); the path taken is the one whose
   `mark` the save holds — written by ledger.mjs writeChoice, the way a scene's exit writes its own — so a drop and a retake
   never open the fork again, and the side not chosen is gone for that save. Its steps, pay, work and last word are the
   path's (a fork quest has no `grant`, `work` or `done` of its own: content.mjs lintFork). errandNow is the one reader of
   them: every count, pay and hand-in goes through it. */
const NOW = Symbol('errandNow');
export const forkAt = q => q?.fork ? q.fork.at ?? q.from?.place ?? null : null;
export const chosenPath = (state, q) => (q?.fork?.paths ?? []).find(p => (state.marks ?? []).includes(p.mark)) ?? null;
/* The paths he may take now: those with no `needs`, and one whose `needs` (a mark held, or not) he meets. */
export const openPaths = (state, q, now) => (q?.fork?.paths ?? []).filter(p => !p.needs || meets(state, p.needs, now));
/* A later beat of a story told by the path taken (D-1, 九节's 开炉): a quest's `variants` [{needs, done?, grant?}] — the first
   whose `needs` (a mark held, or not) the save meets stands in for the quest's own last word and pay; none met, the quest's own.
   Read here only, so the book, the pay and the hand-in agree. */
const variantOf = (state, q) => (q?.variants ?? []).find(v => meets(state, v.needs)) ?? null;
function errandNow(state, q) {
  if (!q || q[NOW]) return q;
  const v = variantOf(state, q);
  if (v) q = { ...q, ...(v.done ? { done: v.done } : {}), ...(v.grant ? { grant: v.grant } : {}) };
  if (!q.fork) return v ? { ...q, [NOW]: true } : q;
  const path = chosenPath(state, q);
  const choose = { kind: 'choose', n: 1, place: forkAt(q), ...(path ? { label: path.label } : {}) };
  return { ...q, [NOW]: true, need: [...(q.need ?? []), choose, ...(path?.need ?? [])], grant: path?.grant ?? null, work: path?.work ?? null, done: path?.done ?? null, path };
}
const questNow = (content, state, id) => errandNow(state, questOf(content, id));
/* The errand as the pacing model and the numbers report play it, with no save to read (tools/balance.mjs, tools/numbers.mjs): a
   fork's FIRST path — the one that keeps the old errand's play and pay (content.mjs lintFork keeps two open paths). */
export const modelErrand = q => (q?.fork ? errandNow({ marks: [q.fork.paths[0].mark] }, q) : q);

/* An errand whose beast is already won over (降 or 驯 — it walks in the cast) before it was ever
   taken: the story did it (药园's scene tames 狰, then 「药园巡夜」 offered and read 驯 1/1 at once —
   live, 2026-10-15). It cannot be done, so it is never offered nor taken; whatever waits on it
   (`opens.after`) opens as if it were done. */
const beastNeed = n => n.kind === 'subdue' || n.kind === 'tame';
const mootQuest = (state, q) => Boolean(q && !state.quests?.[q.id] && q.need.some(n => beastNeed(n) && (state.cast ?? []).includes(n.creature)));
const afterMet = (content, state, id) => questDoneBefore(state, id) || mootQuest(state, questOf(content, id));

/* The counts, as they stand. `carry` is not ticked by anything: what is in the
   bag now IS the count, so buying and using it again both show at once. */
function countsOf(content, state, raw) {
  const quest = errandNow(state, raw), held = state.quests?.[quest.id];
  return quest.need.map((need, i) => {
    // A fork's choice is met by the path's mark, never by a count (above).
    if (need.kind === 'choose') return { ...need, have: quest.path ? 1 : 0, done: Boolean(quest.path) };
    // 降 or 驯, the beast is won over either way (his, 2026-09-23: 喂人参和战斗
    // 都是收服的方式): one that walks with him meets a 降 as well as a 驯.
    const won = (need.kind === 'subdue' || need.kind === 'tame') && (state.cast ?? []).includes(need.creature);
    const have = need.kind === 'carry' ? (state.bag[need.item] ?? 0) : won ? need.n : (held?.have?.[i] ?? 0);
    return { ...need, have: Math.min(have, need.n), done: have >= need.n };
  });
}

const questReady = (content, state, quest) => countsOf(content, state, quest).every(n => n.done);

/* Where a person waits to be handed the errand; null when it hands in anywhere. */
const giverAt = quest => (quest?.from?.person ? quest.from.place : null);
const withGiver = (state, quest) => !giverAt(quest) || state.place === giverAt(quest);

/* The giver's words when he tries it elsewhere: in-world, never a code. */
function awayLine(content, state, quest) {
  const who = pick(quest.from.who, 'zh'), whoEn = pick(quest.from.who, 'en'), at = placeOf(content, giverAt(quest));
  return pick({ zh: `这件事得当面交给${who}——${who}在${pick(at?.name, 'zh')}。`, en: `This is for ${whoEn}, in person — ${whoEn} is at ${pick(at?.name, 'en')}.` }, state.lang);
}

/* The errand in the book that asks for this beast (降 or 驯, not yet met):
   the fight's stake says it is fought for that errand. */
function errandFor(content, state, creature) {
  for (const id of Object.keys(state.quests ?? {})) {
    if (questDoneBefore(state, id)) continue;
    const q = questOf(content, id);
    if (q && countsOf(content, state, q).some(n => (n.kind === 'subdue' || n.kind === 'tame') && n.creature === creature && !n.done)) return q;
  }
  return null;
}

/* 功课 on the same card (design.md § 差事 ⑥): what the player's apps report,
   as lines of the book — only today's (chores.mjs: the fixed ones and the
   day's one pick; 开府 has its own section). They take no slot — nobody took
   them, life gave them — and one paid for its period leaves, like any errand
   handed in. */
function choresOf(content, state, ctx, lang) {
  const now = ctx?.now ?? new Date(), quests = ctx?.quests ?? [];
  return todayChores(state, quests, now, content)
    .filter(q => state.chores?.[q.id]?.period !== periodKey(q.period, now))
    .map(q => {
      const done = questDone(q, now);
      return { id: q.id, title: pick(q.title, lang), need: [{ kind: 'chore', have: done ? 1 : 0, n: 1 }], ready: done, where: null,
        // Where to do it: the app's own page, as the app declares it (`open`),
        // else its door. Only a path on this host — never a link out.
        chore: { app: q.app, period: q.period, done_at: done ? q.done_at : null, open: choreOpen(q), how: choreHow(q, lang), device: q.device ?? null, kind: isPool(q, content) ? 'pick' : 'fixed', ...choreTalk(q, lang), ...choreGo(q) } };
    });
}

/* Open, in the order taken; then life's own. */
function bookOf(content, state, lang, ctx) {
  // Before a story gate the book holds nothing it keeps shut (state.mjs lockedOf).
  const shut = lockedOf(content, state), errands = !shut.includes('errands');
  return [...(errands ? errandsOf(content, state, lang, ctx?.now ?? new Date()) : []), ...(shut.includes('chores') ? [] : choresOf(content, state, ctx, lang))];
}

/* 主线 · 人物线 · 杂务 (design.md § 剧情 × 开放世界): the errand's declared thread, else 杂务. */
const threadColour = q => q?.thread ?? 'chore';

function errandsOf(content, state, lang, now) {
  return Object.keys(state.quests ?? {})
    .filter(id => !questDoneBefore(state, id))
    .map(id => {
      const q = questNow(content, state, id);
      if (!q) return null;
      const need = countsOf(content, state, q);
      // A board won while the pool was empty is kept, not yet counted (tasks.mjs
      // taskDone): the row says so, or it reads 0/1 as if nothing happened (his
      // 五子 at 桑间, 2026-09-24 — it looked broken).
      const kept = n => n.kind === 'board' && !n.done && Boolean(state.wins?.[n.task]);
      const ready = need.every(x => x.done), away = ready && !withGiver(state, q);
      // Who gives it and what it pays — the 事 book's row says both under the title (2026-10-15).
      // Its thread (quests' `thread`): the colour the 事 book and the map draw it in; a wall tag's grey unless declared.
      // What it asks, step by step, each with its place, who takes it, and the one next act (rules/errand-line.mjs):
      // the 事 book, the 主页's 待办 and the phone show these as they are (Hanli 10-28: 「彭城的药钱, 没有提示」).
      const line = errandLine(content, state, q, need, lang, now);
      const open = need.findIndex(n => !n.done);
      const go = open >= 0 && need[open].kind === 'subdue' && line.steps[open]?.at?.here
        ? { does: 'fight', id: `quest:${id}`, place: line.steps[open].at } : line.go;
      return { id, title: pick(q.title, lang), thread: threadColour(q), who: q.from?.who ? pick(q.from.who, lang) : null, pays: questPays(content, state, now, q),
        need: need.map(n => ({ kind: n.kind, have: n.have, n: n.n, ...(kept(n) ? { kept: true } : {}) })), ready,
        steps: line.steps.map(s => ({ text: s.text, done: s.done, ...(s.at ? { at: s.at } : {}) })), ...(line.hand ? { hand: { text: line.hand.text, ...(line.hand.at ? { at: line.hand.at } : {}) } } : {}),
        ...(go ? { go } : {}), say: fill(pick(q.say, lang), state, content), ...forkRow(content, state, q, need, lang, now),
        // Done, but the person it is for is elsewhere: who, and the way there.
        ...(away ? { away: { who: pick(q.from.who, lang) } } : {}),
        where: away ? whereAt(content, state, placeOf(content, giverAt(q)), lang, now) : whereFor(content, state, q, need, lang, now, line) };
    })
    .filter(Boolean);
}

/* The fork on the row, when it is the next thing and he stands where it is taken: its words and the paths he may take now —
   the Mac's 事 book and 主页 and the phone draw these as buttons, each `quest choose --id --path`; none decides a path. */
function forkRow(content, state, q, need, lang, now) {
  const at = need.findIndex(n => !n.done);
  if (!q.fork || at < 0 || need[at].kind !== 'choose' || state.place !== forkAt(q)) return {};
  return { fork: { ask: fill(pick(q.fork.ask, lang), state, content), paths: openPaths(state, q, now).map(p => ({ id: p.id, label: fill(pick(p.label, lang), state, content) })) } };
}

/* A beast's open haunt, on his chapter's map first (a road opened past one — the way to the 秘境's door — is a way through). */
function beastAt(content, state, creature, now) {
  const onMap = new Set(content.chapters?.[state.chapter]?.map?.places ?? []), open = hauntsOf(content, creature).map(p => placeOf(content, p.id)).filter(p => p && placeOpen(content, state, p, now));
  return open.find(p => onMap.has(p.id)) ?? open[0] ?? null;
}
/* Where the next count is met — a creature's haunt, a place to reach, the
   market that sells it. One line, so the player is never left guessing.
   `now` is the caller's clock, never the wall's: a test's or a replay's day
   decides which provinces are open (review, 2026-09-24). */
function whereFor(content, state, quest, need, lang, now, line = null) {
  const open = need.find(n => !n.done);
  if (!open) return null;
  // A thing to obtain: where it is sold (errand-line.mjs) — never merely the nearest shop, which
  // read 「就在此处」 at 执事堂 for a 灵芝 its 库房 never stocks (Hanli 10-28).
  if (open.kind === 'carry') { const at = line?.steps?.find(s => !s.done)?.at; return at ? whereAt(content, state, placeOf(content, at.id), lang, now) : null; }
  const at = open.kind === 'visit' ? placeOf(content, open.place)
    : open.kind === 'subdue' || open.kind === 'tame' ? (beastAt(content, state, open.creature, now) ?? hauntsOf(content, open.creature)[0])
      : open.kind === 'carry' ? nearestPlace(content, state, now, p => p.has?.shop)
        // a game: the nearest place that hosts it (his, 2026-09-23: 没有去碣石的按钮)
        : open.kind === 'board' ? (open.at ? placeOf(content, open.at) : nearestPlace(content, state, now, p => gamesAt(p).includes(open.task)))
          : null;
  if (!at) return null;
  // nearestPlace hands back a name already said; the rest wants the place itself.
  if (at.steps !== undefined) return whereAt(content, state, placeOf(content, at.id), lang, now);
  return whereAt(content, state, at, lang, now);
}

function whereAt(content, state, at, lang, now) {
  if (!at) return null;
  if (at.id === state.place) return { id: at.id, name: pick(at.name, lang) ?? at.name, here: true };
  const named = at.name ? placeName(content, state, at) : at;
  // The first place on the road there, when it is more than one road away —
  // what Ling used to say after a 接下 (「先去大野泽，再往凫丽山」); the page says it
  // now that 接下 is the page's own tap (his, 2026-09-22).
  const from = placeOf(content, state.place), way = from && at.roads ? pathOf(content, state, from, at, now) : null;
  return way && way.length > 1 ? { ...named, via: placeName(content, state, way[0]).name, roads: way.length } : named;
}

/* 榜文 — templated 差事 (design.md § 差事 ⑤). A market posts one a day: a
   template and a target of its own province. The id says it all —
   `daily-<day>-<template>-<target>` — so the 差事 is rebuilt from its id and
   the save holds nothing more than it does for an authored one. Taken, it
   stays in the book until done or put down; only the posting turns with the day. */
const swap = (pair, words) => Object.fromEntries(['zh', 'en'].map(l => [l, pair[l].replace(/\{(target|place|game)\}/g, (_, k) => words[k]?.[l] ?? '')]));

function noticeOf(content, id) {
  const [, day, tid, target] = /^daily-(\d{8})-([a-z]+)-([a-z0-9]+)$/.exec(id ?? '') ?? [];
  const t = (content.notices ?? []).find(x => x.id === tid);
  if (!t) return null;
  const at = allPlaces(content).find(p => (t.kind === 'visit' || t.kind === 'board' ? p.id : p.has?.creature) === target);
  const market = at && allPlaces(content).find(p => p.province === at.province && p.has?.shop);
  if (!market) return null;
  // A game notice: one of the place's own games (never the market's 炼丹),
  // by the notice's id — so 稷下's 论道 is asked for as often as its 象棋.
  // …of the notice's own day (rules/rotation.mjs), so the id rebuilds the same game whenever it is read.
  const games = t.kind === 'board' ? gamesAt(at) : [];
  const game = games.length ? games[hashOf(id) % games.length] : null;
  if (t.kind === 'board' && !game) return null;
  const name = t.kind === 'visit' || t.kind === 'board' ? at.name : creatureOf(content, target)?.name;
  if (!name) return null;
  const words = { target: name, place: at.name, game: game ? taskOf(content, game)?.title : null };
  const worded = x => swap(x, { ...words, game: words.game ?? { zh: '', en: '' } });
  return { id, day, notice: t.id, province: at.province, title: worded(t.title), thread: t.thread ?? 'chore', say: worded(t.say), from: { place: market.id, who: t.who },
    need: [{ kind: t.kind, n: t.n, ...(t.kind === 'visit' ? { place: target } : t.kind === 'board' ? { task: game, at: target } : { creature: target }) }], grant: t.grant };
}

/* What a market's notice may name today: a haunt not yet fought today, or a
   place to reach — of this province, a few walkable roads from the market. */
const NOTICE_REACH = 3; // roads from the market: an errand, not a pilgrimage

/* The places within so many walkable roads of one. */
function withinRoads(content, state, from, now, max) {
  const walkable = p => p && !tooHard(content, state, p) && placeOpen(content, state, p, now);
  const seen = new Set([from.id]);
  let edge = [from];
  for (let i = 0; i < max; i += 1) {
    edge = edge.flatMap(p => p.roads).filter(id => !seen.has(id)).map(id => placeOf(content, id)).filter(walkable);
    edge = edge.filter(p => !seen.has(p.id) && seen.add(p.id));
  }
  seen.delete(from.id);
  return seen;
}

function noticeTargets(content, state, market, t, now) {
  const reach = withinRoads(content, state, market, now, NOTICE_REACH);
  const near = allPlaces(content).filter(p => p.province === market.province && reach.has(p.id));
  if (t.kind === 'visit') return near.map(p => p.id);
  // A notice asking for a board that sits out for him (no level of its series fits his realm, rules/series.mjs seriesShut)
  // could never be met: a place is asked of only when every game it may name today is dealt to him (noticeOf picks one by id).
  const dealt = g => !seriesShut(content, state, taskOf(content, g), { now });
  if (t.kind === 'board') return near.filter(p => { const gs = gamesAt(p); return gs.length > 0 && gs.every(dealt); }).map(p => p.id);
  // A bounty that cannot be won is a lie: not a beast that walks with him, nor one already met today.
  return near.filter(p => huntable(content, p, now) && !state.cast.includes(p.has.creature) && state.duels?.[p.has.creature]?.day !== dayKey(now)).map(p => p.has.creature);
}

const NOTICES_A_DAY = 3;
const mixed = h => { const x = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (x ^ (x >>> 16)) >>> 0; };

function noticeAt(content, state, now) {
  const market = placeOf(content, state.place);
  if (!market?.has?.shop || inMade(state)) return null;
  const day = dayKey(now), stamp = day.replaceAll('-', '');
  // Up to NOTICES_A_DAY at each market, one posted at a time: taking one puts
  // up the next (his, 2026-09-23 — one a day left his book empty 484 修为 short
  // of a cauldron; 体力 is the only limit on a day's play now).
  const today = Object.keys(state.quests ?? {}).filter(id => noticeOf(content, id)?.from.place === market.id && id.startsWith(`daily-${stamp}-`));
  if (today.length >= NOTICES_A_DAY) return null;
  const pool = (content.notices ?? []).flatMap(t => noticeTargets(content, state, market, t, now).map(target => `daily-${stamp}-${t.id}-${target}`))
    .filter(id => !state.quests?.[id]);
  // hashOf multiplies by 31: a pool of 31 (or a multiple) took the same pick
  // every day — the day's digits vanish mod 31. Mixed first (2026-09-29).
  return pool.length ? noticeOf(content, pool[mixed(hashOf(`${day}|${seedOf(state)}|${market.id}|notice|${today.length}`)) % pool.length]) : null;
}

/* What may be taken where he stands: the giver is here, it is not in the book
   already, it has not been done, and its gate is open. */
function offersOf(content, state, lang, now) {
  if (state.quests && Object.keys(state.quests).filter(id => !questDoneBefore(state, id)).length >= BOOK_MAX) return [];
  const notice = noticeAt(content, state, now);
  // A wall's tags of the day (rules/rotation.mjs: 执事堂's east wall), all up at once.
  return [...(content.quests ?? []), ...(notice ? [notice] : []), ...wallPosts(content, state, now)]
    .filter(q => q.from?.place === state.place && !state.quests?.[q.id] && ofJuan(content, q, now) && !mootQuest(state, q)
      && (!q.opens?.after || afterMet(content, state, q.opens.after))
      // `unless`: a step a save already past it (a later step of its chain taken or done) never sees — 九节菖蒲's seal before 看炉.
      // (state.mjs fitQuests reads it too: an old step's beat is not put in a book already past it — D-3's bowl.)
      && (!q.opens?.unless || !state.quests?.[q.opens.unless])
      // Story time: after a scene (`done`), or only while it is still ahead (`before`) — 邺城 before and after the 漳水.
      && (!q.opens?.done || passed(content, state, q.opens.done))
      && (!q.opens?.before || !passed(content, state, q.opens.before))
      // Only before the tide's first night (`first_tide`: the 执事堂's 兽潮 errand — a save that has held a night never sees it).
      && (!q.opens?.first_tide || !tideBegun(state))
      // A 令 task: one 令 at a time, and never to a place beyond his realm.
      && (!q.pass || (!state.pass && !tooHard(content, state, placeOf(content, q.pass.to) ?? { tier: Infinity })))
      && (!q.opens?.tier || TIERS_ORDER(content).indexOf(state.tier) >= TIERS_ORDER(content).indexOf(q.opens.tier))
      && layerMet(content, state, q))
    .map(q => ({ q, e: errandNow(state, q) }))
    .map(({ q, e }) => ({ id: q.id, title: pick(q.title, lang), thread: threadColour(q), work: e.work ?? null, who: q.from.who ? pick(q.from.who, lang) : null, say: fill(pick(q.say, lang), state, content), need: e.need.map(n => ({ kind: n.kind, n: n.n })), grant: e.grant ?? null, pays: questPays(content, state, now, q) }));
}

const TIERS_ORDER = content => content.ladder.tiers.map(t => t.id);
/* A layer the errand asks (`opens.layer: {tier, step}`): that realm at that 层 or past it —
   古七: 「打妖的红牌，五层以下，不许揭」 (林子里的蠪侄, 2026-10-15). With `share` (a 连环差事's step, Hanli 2026-11-10:
   「短剧情你要补的话, 放差事里吧」): that 层 at least that share full, as a share gate asks it (rules/gates.mjs) — or past it. */
function layerMet(content, state, q) {
  const want = q?.opens?.layer;
  if (!want) return true;
  const order = TIERS_ORDER(content), have = order.indexOf(state.tier), need = order.indexOf(want.tier);
  if (have !== need) return have > need;
  const step = state.step ?? 0;
  return step > want.step || (step === want.step && (want.share == null || (state.progress ?? 0) >= Math.floor(want.share * threshold(content, state))));
}

/* Where work is to be had — the nearest place, by road, that offers an errand
   he may take. The rules always knew; nothing said it, and with the spine
   gated and the book empty he stood at 吕梁洪 asking 「我该干点啥？」 (2026-
   09-21). Null when nothing is on offer anywhere he can walk, or while the
   book is full (under a 修为 gate, a beast then — below). */
/* No errand anywhere in reach: the nearest beast not yet met today is work
   too (his, 2026-09-23: 剧情卡这里了, 没人给提示, 也没有下一个差事 — 484 修为
   short of a cauldron with an empty book and a goal line that named nothing). */
function beastWork(content, state, ctx, here) {
  const day = dayKey(ctx.now);
  const at = allPlaces(content)
    .filter(p => huntable(content, p, ctx.now) && !state.cast.includes(p.has.creature) && state.duels?.[p.has.creature]?.day !== day && !tooHard(content, state, p))
    .map(p => ({ p, way: p.id === here.id ? [] : pathOf(content, state, here, p, ctx.now) }))
    .filter(x => x.way)
    .sort((a, b) => a.way.length - b.way.length)[0];
  if (!at) return poolWork(content, state, ctx, here);
  return { kind: 'beast', place: placeName(content, state, at.p), here: at.p.id === here.id, roads: at.way.length, titles: [pick(creatureOf(content, at.p.has.creature)?.name, state.lang)] };
}

/* Every lone beast fought or walking with him: the nearest 游荡 pool with a beast up — fought as
   often as he likes, so a stage quest late in a 回 (古八's 九层圆满) still points somewhere. */
function poolWork(content, state, ctx, here) {
  const at = allPlaces(content)
    .filter(p => p.has?.pool && !p.has.guard && !sealedOf(content, { ...state, place: p.id }) && !tooHard(content, state, p) && !poolResting(content, state, p, ctx.now) && poolBeast(content, state, p, ctx.now))
    .map(p => ({ p, way: p.id === here.id ? [] : pathOf(content, state, here, p, ctx.now) }))
    .filter(x => x.way)
    .sort((a, b) => a.way.length - b.way.length)[0];
  if (!at) return null;
  return { kind: 'beast', place: placeName(content, state, at.p), here: at.p.id === here.id, roads: at.way.length, titles: [pick(creatureOf(content, poolBeast(content, state, at.p, ctx.now))?.name, state.lang)] };
}

/* Under a cauldron or a stage quest that waits on 修为 (waitsOnPeak) the work pointed at is
   work that raises it: an errand of 修行 (`work: 'cultivation'`), else a beast
   to fight — never a 杂役 that pays 灵石 only (review, 2026-10-15). */
function workOf(content, state, ctx, { anywhere = false, cultivate = false } = {}) {
  if (inMade(state) || (!anywhere && atScene(content, state))) return null;
  // The world held still (a 秘境探险 run): no work elsewhere to walk to.
  if (mijingHold(state, 'move')) return null;
  const here = placeOf(content, state.place);
  if (!here) return null;
  const peak = cultivate || waitsOnPeak(content, state, ctx.now);
  if (errandsOf(content, state, state.lang, ctx.now).length >= BOOK_MAX) return peak ? beastWork(content, state, ctx, here) : null;
  const raises = o => !peak || o.work === 'cultivation';
  const at = allPlaces(content)
    .map(p => ({ p, offers: offersOf(content, { ...state, place: p.id }, state.lang, ctx.now).filter(raises) }))
    .filter(x => x.offers.length)
    .map(x => ({ ...x, way: x.p.id === here.id ? [] : pathOf(content, state, here, x.p, ctx.now) }))
    .filter(x => x.way)
    .sort((a, b) => a.way.length - b.way.length)[0];
  if (!at) return beastWork(content, state, ctx, here);
  return { kind: 'errand', place: placeName(content, state, at.p), here: at.p.id === here.id, roads: at.way.length, titles: at.offers.map(o => o.title) };
}

/* One counter, moved by something that actually happened. Every verb that can
   move one calls this and nothing else does — the rules are the only writer,
   and a count nobody can verify is a lie. */
export function advance(content, state, event, ctx = null) {
  // Inside a sealed instance the errands outside are frozen: nothing counts toward them.
  if (sealedOf(content, state)) return [];
  for (const id of Object.keys(state.quests ?? {})) {
    if (questDoneBefore(state, id)) continue;
    const q = questNow(content, state, id);
    if (!q) continue;
    q.need.forEach((need, i) => {
      if (need.kind !== event.kind || need.kind === 'choose') return;
      if (need.creature && need.creature !== event.creature) return;
      if (need.place && need.place !== event.place) return;
      if (need.task && need.task !== event.task) return;
      if (need.item && need.item !== event.item) return;
      const held = state.quests[id];
      // A walk of steps (先到饭堂提茶 · 再送到讲堂) is walked in order: a place counts once the places before it have.
      if (need.kind === 'visit' && q.need.slice(0, i).some((m, j) => m.kind === 'visit' && (held.have?.[j] ?? 0) < m.n)) return;
      held.have = { ...held.have, [i]: Math.min(need.n, (held.have?.[i] ?? 0) + 1) };
    });
  }
  return ctx ? settleErrands(content, state, ctx) : [];
}

/* 交差 by itself (his pick, 2026-09-23): a tap that asks no choice is only a
   tap. An errand met pays the moment it is met, and its `then` goes straight
   into the book — the giver hands the next step over, as WoW's NPC does. A
   `carry` waits for his 交差: it spends what is in his bag, and that is his
   to decide. With the book full the next step waits at its giver. */
const HANDED_KEEP = 3;

function complete(content, s, ctx, id, raw) {
  const q = errandNow(s, raw);
  for (const need of q.need) {
    if (need.kind !== 'carry') continue;
    s.bag[need.item] = Math.max(0, (s.bag[need.item] ?? 0) - need.n);
    if (!s.bag[need.item]) delete s.bag[need.item]; // the bag lists nothing it does not hold
  }
  s.quests[id] = { ...s.quests[id], done_at: ctx.now.toISOString() };
  // A fork's path whose word is kept at the hand-in (`repays`: the 诺 its choice wrote, settled now — 孙二狗's 萝卜干, D-2):
  // written where every choice's lines are (ledger.mjs writeChoice; its `settles`, as a scene exit's).
  if (q.path?.repays) writeChoice(content, s, { settles: q.path.repays }, ctx);
  // A fork's path that pays nothing but its own thing pays nothing more (proposal-D § 2: the choice gives no 修为).
  const paid = q.grant ? pay(content, s, ctx, q.grant) : { progress: 0, wealth: 0, levels: [] };
  // An 外门 errand (`work`) pays its share of the layer by its minutes too, a wall's tag its wall share (rules/playpay.mjs).
  const more = workGrant(content, s, q);
  if (more) {
    const got = pay(content, s, ctx, more);
    paid.progress = (paid.progress ?? 0) + (got.progress ?? 0);
    paid.wealth = (paid.wealth ?? 0) + (got.wealth ?? 0);
    if (got.levels?.length) paid.levels = [...(paid.levels ?? []), ...got.levels];
    if (got.hold) paid.hold = got.hold;
    if (got.converted) paid.converted = joinConverted(paid.converted, got.converted);
  }
  const next = q.then ? questOf(content, q.then) : null;
  const open = Object.keys(s.quests).filter(x => !questDoneBefore(s, x)).length;
  const took = Boolean(next) && !s.quests[next.id] && open < BOOK_MAX && layerMet(content, s, next);
  if (took) s.quests[next.id] = { took: dayKey(ctx.now), have: {} };
  // A next step below the mountain comes with its own 令 (world.mjs grantPass).
  if (took && next.pass) grantPass(content, s, next, ctx.now);
  return { id, place: s.place, at: ctx.now.toISOString(), paid, next: next?.id ?? null, took };
}

function settleErrands(content, s, ctx) {
  const out = [];
  for (const id of Object.keys(s.quests ?? {})) {
    if (questDoneBefore(s, id)) continue;
    const q = questNow(content, s, id);
    if (!q || q.need.some(n => n.kind === 'carry') || !questReady(content, s, q) || !withGiver(s, q)) continue;
    out.push(complete(content, s, ctx, id, q));
  }
  if (out.length) s.handed = [...(s.handed ?? []), ...out].slice(-HANDED_KEEP);
  return out.map(h => handedOne(content, s, h));
}

/* What a grant puts in his hands, named for the hand-in card and Quest info: its thing, else the seed it sows (lingtian.mjs),
   else the card it names (a fork path's, D-5: 秦雁's 回雁 · 先看风). */
export function givesOf(content, grant, lang) {
  if (grant?.item) return { gives: `${pick(itemOf(content, grant.item)?.name, lang)}${grant.n > 1 ? ` ×${grant.n}` : ''}` };
  if (grant?.card && !grant.seed) return { gives: pick(cardCatalog(content)[grant.card]?.name, lang) ?? grant.card };
  return grant?.seed ? { gives: seedName(content, grant.seed, lang) } : {};
}

/* One errand handed in, as the stage and Ling tell it. */
function handedOne(content, state, h) {
  const lang = state.lang, q = questNow(content, state, h.id), next = h.next ? questOf(content, h.next) : null;
  return { id: h.id, title: pick(q?.title, lang), who: q?.from?.who ? pick(q.from.who, lang) : null, paid: h.paid,
    ...givesOf(content, q?.grant, lang),
    // The giver's word at the hand-in, when the errand has one (quests `done`).
    ...(q?.done ? { done: fill(pick(q.done, lang), state, content) } : {}),
    ...(next ? { next: { id: next.id, title: pick(next.title, lang), took: h.took, at: placeName(content, state, placeOf(content, next.from.place)) } } : {}) };
}

/* What was handed in where he stands — the stage's 所得 until he walks on. */
function handedHere(content, state) {
  return (state.handed ?? []).filter(h => h.place === state.place).map(h => handedOne(content, state, h));
}

/* Where the story waits, and the first road toward it — the goal, as the stage
   shows it. It had no card until 2026-09-18: the rules always knew (`thread`),
   Ling said it only when she thought of it, and he walked four places asking
   「where to go, what should do」. `toward` is one road at a time; at the door
   it is the place itself. */
function waypointOf(content, state, ctx) {
  // The spine run out onto a chapter still being written: its words are the goal line.
  if (!inMade(state) && !sceneOf(content, state)) { const t = threadOf(content, state, ctx.now); return t?.coming ? t : null; }
  if (atScene(content, state) || inMade(state)) return null;
  const thread = threadOf(content, state, ctx.now);
  if (!thread?.place) return thread;
  // The world held still (a 秘境探险 run, rules/mijing.mjs mijingHold): the goal stands, but no road toward it is offered — any way on it
  // named would be refused (`held`: the page's 下一步 · 去… and the 主页's way stand down, as for a `gate`).
  if (mijingHold(state, 'move')) return { ...thread, held: true };
  // A cauldron that waits on the peak is not a road to walk: the card says
  // what it asks and where he stands, so a blocked spine reads as blocked.
  if (waitsOnPeak(content, state, ctx.now)) return { ...thread, gate: gateOf(content, state, ctx.now) };
  const here = placeOf(content, state.place), goal = placeOf(content, thread.place.id);
  if (!here || !goal || here.id === goal.id) return thread;
  const toward = towardOf(content, state, here, goal, ctx.now);
  return toward ? { ...thread, toward } : thread;
}

/* 主线赶路不扣体力 (Hanli, 2026-10-01: 「可以，主线赶路不扣体力」 — 卷一's
   play-through hit two 5–6 h lockouts on the story path). A trip toward the
   place the goal line names (waypointOf, the page's own notion) is free: the
   target is that place, or stands on a shortest road to it. A cauldron that
   waits on the peak names no road (`gate`), so a trip then is not the story's;
   roaming, errands and cultivation still pay. */
function onStoryRoad(content, state, here, target, ctx) {
  const way = waypointOf(content, state, ctx);
  const goal = !way?.gate && way?.place?.id ? placeOf(content, way.place.id) : null;
  if (!goal || !here || !target) return false;
  const far = (a, b) => (a.id === b.id ? 0 : pathOf(content, state, a, b, ctx.now)?.length);
  const all = far(here, goal), to = far(here, target), rest = far(target, goal);
  return all != null && to != null && rest != null && to + rest === all;
}

/* A cauldron's breath, as the rules would judge it now: `ready` at the peak
   of the tier this chapter's cauldron lifts from; `need` names that peak and
   the 修为 it asks, and the realm it opens. Resolve refuses on the same terms. */
function breakthroughOf(content, state, now = new Date()) {
  const tiers = content.ladder.tiers, tier = tierOf(content, state.tier), next = tiers[tiers.indexOf(tier) + 1];
  const gate = content.chapters[state.chapter]?.gate;
  const peak = state.step === tier.thresholds.length - 1 && state.progress >= threshold(content, state);
  const target = tiers.find(t => t.gate != null && t.gate === gate);
  const source = target ? tiers[tiers.indexOf(target) - 1] : null;
  const last = source ? source.thresholds.length - 1 : 0;
  // 渡劫 is a throw (breakthrough.mjs): its chance while this cauldron is his
  // to take, and the hours it stays shut after a failed one.
  // The cauldron is his only where the 回's story reaches the realm past it (rules/cap.mjs).
  const at = Boolean(next && next.gate === gate && storyAllows(content, state, next.id, 0));
  const cooling = at ? coolingUntil(state, now) : null;
  const odds = at && (peak || cooling) ? oddsOf(content, state, now, next.id) : null;
  return {
    ready: Boolean(peak && at && !cooling),
    need: source ? { step: peakName(content, source.id, state.lang), progress: source.thresholds[last], to: pick(target.name, state.lang) } : null,
    ...(odds ? { odds } : {}), ...(cooling ? { cooling } : {}),
  };
}

/* What a waiting cauldron asks, beside where the player stands now — or, where the scene's way on
   waits on its 阶段任务 (rules/gates.mjs), the layer it asks full (`kind: 'stage'`). */
function gateOf(content, state, now) {
  const staged = stagedWay(content, state, now);
  if (staged) { const b = stageBrief(content, state, staged); return { kind: 'stage', step: b.step, now: b.now }; }
  const bt = breakthroughOf(content, state, now), need = bt.need;
  return need && { ...need, now: { step: stepName(content, state.tier, state.step, state.lang), progress: state.progress, of: threshold(content, state) }, ...(bt.cooling ? { again_at: bt.cooling } : {}) };
}

/* A scene that waits only on a breath the player cannot take yet: the way
   on is the world, not back to the cauldron. */
function waitsOnPeak(content, state, now) {
  const scene = inMade(state) ? null : sceneOf(content, state);
  const exits = (scene?.buttons ?? []).map(id => scene.exits.find(e => e.id === id));
  if (exits.length > 0 && exits.every(e => e?.breakthrough) && !breakthroughOf(content, state, now).ready) return true;
  return Boolean(stagedWay(content, state, now));
}

/* The 阶段任务 the scene's ways on wait on: one of its buttons that lead on (or rise, or stay behind a gate — 腊八) is ready but
   for it, and none is open — a way still waiting on a board or a mark is the scene's, not the
   routine's, and counts neither way. */
function stagedWay(content, state, now) {
  const scene = inMade(state) ? null : sceneOf(content, state);
  const ways = (scene?.buttons ?? []).map(id => scene.exits.find(e => e.id === id)).filter(e => e && (e.next || e.ends || e.rise != null || gatesOf(content).some(g => g.scene === scene.id && g.exits.includes(e.id))));
  const ready = ways.filter(e => !e.needs || meets(state, e.needs, now, scene.id));
  const gates = ready.map(e => stageGate(content, state, scene.id, e.id));
  return gates.length && gates.every(Boolean) ? gates[0] : null;
}

/* The nearest open road out of a scene's place the player can walk. */
function wayBack(content, state, now) {
  const scene = sceneOf(content, state);
  const here = placeOf(content, scene?.at ?? state.place);
  return (here?.roads ?? []).map(id => placeOf(content, id)).find(p => placeOpen(content, state, p, now) && !tooHard(content, state, p)) ?? null;
}

/* The chapter's goal and its countdown (chapter.json `goal`, his 2026-09-28:
   一个目标 + 倒计时): the day it falls in the story (腊月初八) until its eve
   is marked, then 明日 on the eve's day and 今日 after — real local days, as
   the beat's `needs.day_after` counts them. Gone once its scene is passed. */
function goalOf(content, state, now) {
  const g = content.chapters[state.chapter]?.goal, lang = state.lang;
  if (!g || (state.done_scenes ?? []).includes(g.at) || (state.ended ?? []).includes(state.chapter)) return null;
  const eve = state.mark_days?.[g.eve], today = dayKey(now);
  const when = !eve ? pick(g.date, lang) : eve >= today ? pick({ zh: '明日', en: 'tomorrow' }, lang) : pick({ zh: '今日', en: 'today' }, lang);
  return { title: pick(g.title, lang), when, ...(eve ? { eve: true } : {}) };
}
const goalLine = (goal, lang) => (goal ? `${goal.title} · ${goal.when}${lang === 'zh' ? '。' : '. '}` : '');

function threadOf(content, state, now) {
  const lang = state.lang;
  const scene = inMade(state) ? null : sceneOf(content, state);
  if (scene && atScene(content, state)) return { scene: scene.id, text: fill(pick(scene.setup, lang), state, content) };
  if (scene) {
    const at = placeOf(content, scene.at), goal = goalOf(content, state, now);
    return { scene: scene.id, place: placeName(content, state, at), province: pick(content.dictionary.provinces[at.province], lang),
      ...(goal ? { goal } : {}),
      text: goalLine(goal, lang) + (lang === 'zh' ? `路通向${pick(at.name, 'zh')}。` : `The road leads to ${pick(at.name, 'en')}.`) };
  }
  const next = Object.values(content.chapters)
    .filter(c => !state.ended.includes(c.id) && c.id > state.chapter)
    .sort((a, b) => a.id.localeCompare(b.id))[0];
  if (!next) return null;
  // A chapter still being written: 「第四回 · 即将开放」 stands as the goal (its first 回, hui.mjs).
  if (next.coming) return { chapter: next.id, coming: true, text: comingOf(content, next, lang) };
  const opens = next.opens && new Date(next.opens) > now ? next.opens : null;
  const at = next.scenes[next.first_scene]?.at;
  return { chapter: next.id, title: chapterLabel(content, state, next, lang), opens, province: pick(content.dictionary.provinces[next.province], lang), place: at ? placeName(content, state, placeOf(content, at)) : null };
}

/* The pool as the director reads it: against its top and its wake as 丹毒 leaves them (state.mjs staminaMax,
   staminaRest) — as daily.mjs draws it, so Ling never calls a pool empty the page shows full. */
const poolOf = (content, state) => {
  const r = state.stamina / staminaMax(content, state);
  if (state.resting && state.stamina < staminaRest(content, state)) return 'empty';
  return r >= 0.6 ? 'full' : r >= 0.25 ? 'half' : state.stamina > 0 ? 'low' : 'empty';
};

/* The director's brief: what Ling improvises inside this turn — what is
   near, what is beyond the player, the thread, the pool. The
   rules still decide every outcome. */
function directorBrief(content, state, ctx) {
  const place = placeOf(content, state.place);
  if (!place) return null;
  const roads = place.roads.map(id => placeOf(content, id)).filter(p => placeOpen(content, state, p, ctx.now));
  const closed = place.roads.map(id => placeOf(content, id)).filter(p => !placeOpen(content, state, p, ctx.now) && !hiddenRoom(content, state, p));
  // Sealed (world.mjs sealedOf): nothing outside is offered — no hand-in, no work a walk away.
  const sealed = Boolean(sealedOf(content, state));
  const here = placeName(content, state, place);
  const near = roads.filter(p => !tooHard(content, state, p)).map(p => placeName(content, state, p));
  const thread = threadOf(content, state, ctx.now);
  // The first road on the way to the thread's place, when it is not a road
  // away itself — so the choice leads with the way on, not the way back.
  // A cauldron that waits on the peak is not led to: the player just left it.
  const led = waitsOnPeak(content, state, ctx.now) ? null : thread;
  const goal = led?.place && placeOf(content, led.place.id);
  const toward = goal && !near.some(p => p.id === goal.id) ? towardOf(content, state, place, goal, ctx.now) : null;
  return {
    here,
    near,
    too_hard: roads.filter(p => tooHard(content, state, p)).map(p => placeName(content, state, p)),
    closed: closed.map(p => ({ ...placeName(content, state, p), province: pick(content.dictionary.provinces[p.province], state.lang) })),
    corridor: inCorridor(content, state),
    thread,
    pool: poolOf(content, state),
    choice: atScene(content, state) ? null : choiceOf(state, here, near, toward ? { ...led, place: toward } : led, ctx.said, filler(content, state, ctx.said), sealed ? [] : bookOf(content, state, state.lang, ctx).filter(q => q.ready), sealed ? null : workOf(content, state, ctx)),
  };
}

/* The way forward while the world is open, ready for AskUser as it is: the
   thread's place first, then the other roads, and a word to Yinyue so there are
   always two. Ling offers it verbatim; a tapped label is its `move` (Move there
   at once) or `ask` (Yinyue answers). A scene's own buttons
   take its place while one runs. */
function choiceOf(state, here, near, thread, said, alone = null, ready = [], work = null) {
  const zh = state.lang === 'zh';
  const first = thread?.place && near.find(p => p.id === thread.place.id);
  const places = first ? [first, ...near.filter(p => p.id !== first.id)] : near;
  const options = [];
  // 降妖 and the feeding are on the creature's card, the cast on its coins, the
  // bell on the quest's card: one clickable place each, never asked here too
  // (his law, 2026-09-17 — "user will click twice").
  // Something done is handed in before anything else is asked: 交差 where he
  // stands, the moment it is met — and the chat says so, not only a chip.
  options.push(...ready.map(q => ({ label: zh ? `交差：${q.title}` : `Hand in: ${q.title}`, turn: q.id })));
  // Work to be had, a walk away: the way on when the story is waiting.
  if (work && !work.here) options.push({ label: zh ? `${work.place.name} · 有差事` : `${work.place.name} · work to be had`, move: work.place.id });
  options.push(...places.filter(p => !(work && !work.here && p.id === work.place.id)).map(p => ({ label: p.name, move: p.id })));
  if (options.length < 2) options.push(alone ?? { label: zh ? '看看四周' : 'Look around', look: true });
  return { header: here.name, question: zh ? '何去何从？' : 'What now?', options };
}

/* The second option when the world offers only one: two ways of looking —
   never the one the player just took, so the same choice is not offered
   twice running (his "that is duplicated", 2026-09-16). Never a word to
   Yinyue: Ling cannot answer for her, and the stage has her own ask box
   (`@银月 …`) under her name (2026-09-24 — Ling wrote "**银月：**…"). */
const FILLERS = {
  zh: [{ label: '看看四周', look: true }, { label: '说说此地', look: true }],
  en: [{ label: 'Look around', look: true }, { label: 'Tell me about this place', look: true }],
};
function filler(content, state, said) {
  const pair = FILLERS[state.lang === 'zh' ? 'zh' : 'en'];
  const last = String(said ?? '').trim();
  return pair.find(f => f.label !== last) ?? pair[0];
}
const taskOf = (content, id) => content.tasks.tasks.find(t => t.id === id);
/* The grant a thing's 修为 effect pays: its size (`units`), its table — and a levelled pill's `level` (batch 2: its units at R
   of its own level, core.mjs amountsOf), else at R where he stands. */
export const effectGrant = e => ({ table: e.table, ...(e.units != null ? { units: e.units } : { progress: e.progress }), tier: e.tier, ...(e.level ? { at_level: e.level } : {}) });
const itemOf = (content, id) => content.items.items.find(i => i.id === id);

/* One effect, as the card tells it. Arms carry the fight's own numbers: 攻
   with the root a weapon lends, 防, 抗 by element. */
const ELEMENT_NAME = (content, lang, el) => pick(content.traits.elements[el], lang);
const EFFECT_BRIEF = {
  key: () => ({ key: true }),
  // What lands at the layer he stands on (数值系统 phase 2: a pill is a share of the layer), never the authored number.
  // Where nothing lands (零层, before 入门) it says 0: the card never promises what eating it would not pay.
  // 圆满: nothing lands (`full`), and the card says why (Hanli 11-03).
  // A size (`units`, Hanli 2026-11-10): the 修为 it lands is units × R where he stands — told as `progress`, the card's number.
  units: (e, content, lang, state) => EFFECT_BRIEF.progress(e, content, lang, state),
  progress: (e, content, lang, state) => {
    const p = state ? paysOf(content, state, new Date(), effectGrant(e)) : null;
    // …and at the 回's cap, `capped`: the card points to the story (Hanli 11-03), not to a breakthrough of his own.
    // Past the cap (Hanli 2026-11-12) the rest is 灵石: the card says both, as the pay lands (`wealth`).
    const full = p?.full && !p.progress;
    return { progress: p?.progress ?? Math.round(e.progress ?? 0), ...(p?.full && p.progress && p.wealth ? { wealth: p.wealth } : {}), ...(full ? { full: true } : {}), ...(full && capLook(content, state, lang) ? { capped: true } : {}) };
  },
  learn: e => ({ learn: e.learn, level: e.level, tier: e.tier }),
  wear: e => ({ wear: e.wear, ...(e.lift ? { lift: e.lift } : {}) }),
  charm: () => ({ charm: true }),
  // 回春丹 · 回气丹: what it does in a fight (rules/cards.mjs fightPill) — the card's 「斗法里服下」 line, never 「可买卖的货物」.
  fight: e => ({ fight: { ...(e.fight.heal ? { heal: e.fight.heal } : {}), ...(e.fight.mana ? { mana: e.fight.mana } : {}) } }),
  kailu: e => (e.kailu === 'fuel' ? { kailu: 'fuel' } : null),
  // The room it would leave him with, swapped in, and the room he has now (pouch.mjs roomWith) — the card words the total.
  pouch: (e, content, lang, state, id) => ({ pouch: e.pouch, ...(state && id ? roomWith(content, state, id) ?? {} : {}) }),
  waive: e => ({ waive: e.waive }),
  atk: (e, content, lang) => ({ atk: e.atk, ...(e.root ? { root: e.root, root_name: ELEMENT_NAME(content, lang, e.root) } : {}) }),
  def: e => ({ def: e.def }),
  ward: (e, content, lang) => ({ ward: e.ward, wards: Object.entries(e.ward).map(([el, n]) => ({ id: el, name: ELEMENT_NAME(content, lang, el), n })) }),
  core: (e, content, lang) => ({ core: e.core, core_name: ELEMENT_NAME(content, lang, e.core) }),
};
function effectBrief(content, lang, effect, state = null, id = null) {
  const e = effect ?? {};
  const key = Object.keys(EFFECT_BRIEF).find(k => e[k] != null);
  // A pill that heals and pays 修为 too (master.pills.exceptions: the 九转回春丹, batch 2): the card tells both.
  if (key === 'units' && e.fight) return { ...EFFECT_BRIEF.units(e, content, lang, state, id), ...EFFECT_BRIEF.fight(e) };
  return key ? EFFECT_BRIEF[key](e, content, lang, state, id) : null;
}

/* An item as Look and the card tell it: its words, its prices, its one
   effect, and how many the player holds. */
import { useVerb } from './use-verb.mjs';

function itemBrief(content, state, item) {
  const lang = state.lang;
  return {
    id: item.id, kind: item.kind, name: itemName(item, state, lang), about: pick(item.about, lang), art: item.art,
    buy: item.buy, sell: item.sell > 0 ? item.sell : null, held: state.bag[item.id] ?? 0,
    // A thing bought for its card (`effect.card`) is no thing in the bag: say whether the card is already his (travel.mjs buyCard asks the same).
    ...(item.effect?.card ? { card_held: ownedCards(content, state).includes(item.effect.card) } : {}),
    use: useVerb(item, lang),
    effect: effectBrief(content, lang, item.effect, state, item.id),
    worn: Object.values(state.wear ?? {}).includes(item.id),
    // `free`: a thing the story needs (pouch.mjs freeSlot) — no slot, never tossed or sold; the card says so.
    ...(freeSlot(content, state, item.id) ? { free: true } : {}),
    // A furnace pill's 转 (丹纹): the card draws that many lines, nine in gold (story/jiuding-lu/DESIGN.md § 丹药等级).
    ...(item.zhuan ? { zhuan: item.zhuan } : {}),
    // A 仙丹 (仙阶, a 阶 off the ladder): no 纹 — it glows (story DESIGN § 六·五).
    ...(item.kind === 'pill' && offLadderTier(content, item.tier) ? { glow: true } : {}),
    ...(item.made?.from ? { made_from: pick(itemOf(content, item.made.from)?.name, lang) } : {}),
    ...(tamesOf(content, state, item).length ? { tames: tamesOf(content, state, item) } : {}),
    // A scroll (《吐纳经》): the passage for the layer the player stands on (rules/scrolls.mjs).
    ...(item.reads ? { reads: readingOf(content, state, item.reads) } : {}),
  };
}

/* The beasts not yet won over that this thing wins over — what each `likes`
   (creatures.json; Tame takes it). On the shelf and in the bag, so a player
   buying 灵芝 knows it is for 夫诸 (his, 2026-09-24: 坊市里如果某个物品是收服妖用到的, 显示一下). */
const tamesOf = (content, state, item) => content.creatures.creatures
  .filter(c => c.likes === item.id && !(state.cast ?? []).includes(c.id) && ofJuan(content, c))
  .map(c => ({ id: c.id, name: pick(c.name, state.lang) }));

/* 装备 · 背包 — what he wears and what he carries, as the top bar's 装 chip
   opens it (his ask, 2026-09-22: 需要有个装备的card … 需要同时打开装备和背包).
   The three arms' slots, the 本命法宝, what Yinyue wears, what the fight takes
   from them; then the bag, each thing with where it would go or how it is
   used, so the page draws buttons it can press without guessing. A read the
   page asks for when the chip opens — never in Look: 1.5k characters a turn
   is what Ling would pay for a panel only the player looks at.
   Hers are his three (Hanli 11-03; rules/wear.mjs): each bag thing says where a 戴上 lands now (`wear_on`: his slot,
   hers, or both), and each slot it is worn in (`worn_on`), so 卸下 is per slot. */
/* Whether a 戴上 into this key lands: already there, or a copy held that no other slot wears. */
const fitsIn = (state, id, key) => state.wear?.[key] === id || wornCount(state, id) < (state.bag?.[id] ?? 0);
function wearOn(state, item, her) {
  const e = item.effect ?? {}, out = [];
  // A `wear: abode` goes on the abode (人间功课's 护山阵旗, rules/gongke.mjs); one of hers only on her.
  const mine = e.wear === 'abode' ? 'abode' : e.wear ? null : armSlot(item);
  if (mine && state.wear?.[mine] !== item.id && fitsIn(state, item.id, mine)) out.push({ on: 'you', slot: mine });
  const hers = her ? herSlot(item, her.id) : null;
  if (hers && state.wear?.[herKey(her.id, hers)] !== item.id && fitsIn(state, item.id, herKey(her.id, hers))) out.push({ on: 'her', slot: hers });
  return out;
}
const wornOn = (state, id, her) => Object.keys(state.wear ?? {}).filter(k => state.wear[k] === id)
  .map(k => (her && k.startsWith(`${her.id}.`) ? { on: 'her', slot: k.slice(her.id.length + 1) } : { on: 'you', slot: k }));
function gearBrief(content, state, now = new Date()) {
  const her = hasCompanion(state) ? companionOf(content) : null;
  // The shop where he stands — a market's, or a visiting shop's on its day — and what it pays (rules/visiting.mjs).
  const here = placeOf(content, state.place), shop = here?.has?.shop ? shopOf(here) ?? {} : visitorHere(content, state, here, now);
  const worn = id => (id && state.bag[id] ? itemBrief(content, state, itemOf(content, id)) : null);
  const bag = Object.entries(state.bag).map(([id, n]) => {
    const item = itemOf(content, id);
    if (!item) return { id, name: id, n };
    const e = item.effect ?? {};
    // `slot`: where it goes on him (or the abode); `wear_on` / `worn_on` as above.
    const slot = e.wear === 'abode' ? 'abode' : e.wear ? null : armSlot(item), on = wearOn(state, item, her), off = wornOn(state, id, her);
    return { ...itemBrief(content, state, item), n, ...(shop?.buys ? { sell: buyBack(shop, item) } : {}), ...(slot ? { slot } : {}),
      ...(on.length ? { wear_on: on } : {}), ...(off.length ? { worn_on: off } : {}), ...(e.units || e.progress || e.learn || e.pouch ? { usable: true } : {}) };
  });
  // Each slot named as the world names it (items.json `slots`), so a page or the phone needs no table of its own.
  const slotName = slot => pick((content.items.slots ?? []).find(x => x.id === slot)?.name, state.lang) ?? null;
  return {
    slots: GEAR_SLOTS.map(slot => ({ slot, name: slotName(slot), item: worn(state.wear?.[slot]) })),
    // Her card as it stands (companion.mjs herCard): 攻/血, the realm it grew with, her abilities.
    // Her three slots; `item` is her 佩 (the phone's one cell until it draws the three).
    ...(her ? { her: { name: nameOf(content, her.id, state.lang), slots: GEAR_SLOTS.map(slot => ({ slot, name: slotName(slot), item: worn(state.wear?.[herKey(her.id, slot)]) })),
      item: worn(state.wear?.[herKey(her.id, 'pendant')]), card: herCard(content, state) } } : {}),
    // What the fight takes from them (cards.mjs § 装备入局): 主灵根一击 +power,
    // 护体 armor, 抗 by element, the 符 in hand, and the roots they lend.
    fight: (() => {
      const g = gearFight(content, state), lent = [...rootsOf(content, state)].filter(r => !(state.traits ?? []).includes(r));
      return { power: g.power, armor: g.armor, ...(g.ward ? { ward: g.ward } : {}), ...(g.charm ? { charm: g.charm } : {}), ...(lent.length ? { lends: lent } : {}) };
    })(),
    // 组牌 is his from 结丹 on (`can_pick`); before, the roots deal the ten.
    ...(canPick(content, state) ? { can_pick: true } : {}),
    ...(Array.isArray(state.deck) && canPick(content, state) ? { picking: true } : {}),
    bag,
    // 储物袋: used / cap and what waits at the door (pouch.mjs); a 卖 is drawn only at a 坊市.
    pouch: pouchBrief(content, state),
    ...(shop ? { market: true } : {}),
    // 牌 — every card he holds, cheapest first, and which ten a fight deals
    // today (fightDeck: a worn sword's strike in them); a party member's held card marked theirs. Roots he lacks are marked, not hid.
    cards: (() => {
      const catalog = cardCatalog(content), ten = new Set(fightDeck(content, state, { now })), roots = rootsOf(content, state), picked = new Set(pickedCards(content, state));
      // His 狰 is held as its first row; whichever stage's row the fight deals, that row is the one lit — and a tired one says so (灵田 · 狰).
      const [zheng] = zhengCards(content), rest = zhengRestSay(content, state, now);
      if (zhengCards(content).some(id => ten.has(id))) ten.add(zheng);
      return ownedCards(content, state).map(id => catalog[id]).filter(Boolean)
        .sort((a, b) => a.cost - b.cost || String(a.element ?? '').localeCompare(String(b.element ?? '')))
        .map(c => ({ id: c.id, name: pick(c.name, state.lang), cost: c.cost, kind: c.kind, element: c.element ?? null,
          // Picking, lit is his and a filled card is only marked; else the ten dealt.
          // A party member's card (cards.json owner: 阿禾's, 孙二狗's, 银月) is theirs to play, never in his ten.
          ...(c.owner ? { member: pick(content.party?.members?.[c.owner]?.name, state.lang) ?? c.owner } : Array.isArray(state.deck) && canPick(content, state) ? (picked.has(c.id) ? { deck: true, picked: true } : ten.has(c.id) ? { fill: true } : {}) : ten.has(c.id) ? { deck: true } : {}),
          ...(!usable(c, roots) ? { off_root: true } : {}),
          ...(rest && c.id === zheng ? { tired: true, say: rest } : {}),
          }));
    })(),
  };
}

export { questNow, afterMet, layerMet, awayLine, bookOf, mootQuest, breakthroughOf, complete, countsOf, directorBrief, errandFor, filler, FILLERS, GEAR_SLOTS, gearBrief, HANDED_KEEP, handedHere, handedOne, itemBrief, itemOf, noticeAt, noticeOf, offersOf, questDoneBefore, questOf, questReady, settleErrands, withGiver, taskOf, threadOf, onStoryRoad, TIERS_ORDER, wayBack, waypointOf, workOf };
