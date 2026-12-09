// rules/locks.mjs — Story gates: the verbs a shut system refuses, and what Look leaves out.
// Part of the rules engine; rules.mjs is its one door.
//
// A chapter declares what it keeps shut and the scene that opens it
// (chapter.json `locks`; state.mjs lockedOf). Here the rules keep to it: a
// shut system's verb is refused with `not-yet` and the chapter's own line, and
// Look carries nothing of it — no field, no card, no chip — so neither Ling
// nor the page can offer what the story has not reached.
import { lockedOf, lockSay, pick, poolSpent } from '../state.mjs';
import { isOnce } from './chores.mjs';
import { sealedVerb } from './sealed.mjs';
import { asideVerb } from './aside.mjs';
import { stampWin } from './pool.mjs';
import { drawerAfter, drawerTouches } from './drawer.mjs';
import { playsHappening, stampHappening, varietyAfter } from './happenings.mjs';
import { pay } from './core.mjs';
import { advanceDeal, playsDeal } from './rotation.mjs';

/* A chore by id: the apps' menu (`ctx.quests`), 开府's milestones are its `once` rows. */
const choreSystem = (ctx, id) => {
  const q = (ctx.quests ?? []).find(x => x.id === id);
  return q ? (isOnce(q) ? 'kaifu' : 'chores') : null;
};

/* A quest action that names its system outright: 开府's read, a share (a chore's, 传音), the game's own menu (shut to none — it
   is only put out, so the row is there the day 入门 comes). */
const QUEST_ACTION_SYSTEM = { kaifu: 'kaifu', share: 'chores', menu: null };

/* The system each verb belongs to — given its arguments — or null for a verb
   every save may use (Look, Resolve, the story's own boards and fights …). */
const VERB_SYSTEM = {
  divine: () => 'divine',
  seclude: () => 'seclusion',
  meet: () => 'road',
  tale: () => 'errands',
  trade: () => 'wealth',
  haggle: () => 'wealth', //   砍价 (rules/aigames.mjs): a shelf's, like Trade
  quest: (args, ctx) => (QUEST_ACTION_SYSTEM[args.action] !== undefined ? QUEST_ACTION_SYSTEM[args.action] : choreSystem(ctx, String(args.id ?? '')) ?? 'errands'),
  task: (args, ctx) => (args.action === 'check' ? choreSystem(ctx, String(args.id ?? '')) ?? 'chores' : null),
};

/* The refusal for a verb whose system is shut here, or null. */
export function lockedVerb(content, state, verb, args = {}, ctx = {}) {
  const shut = lockedOf(content, state);
  if (!shut.length) return null;
  const system = VERB_SYSTEM[verb]?.(args, ctx) ?? null;
  if (!system || !shut.includes(system)) return null;
  // 闭关 on a spent pool is never shut (Hanli 2026-11-02: 体力 comes back only in 闭关): no gate strands him at 0.
  if (system === 'seclusion' && (poolSpent(content, state) || state.seclusion?.spent)) return null;
  const say = pick(lockSay(content, state, system), state.lang) ?? null;
  return { state: null, result: { ok: false, refused: 'not-yet', system, say } };
}

/* Every verb of the table, kept to the gates — and, while the book is set aside, to what may be played meanwhile (rules/aside.mjs). */
/* …and every verb that passed meets the 小游戏抽屉 here (rules/drawer.mjs drawerAfter): its round settled, cancelled or
   started — the one place a small game's 体力 is charged. */
export const gated = verbs => Object.fromEntries(Object.entries(verbs).map(([verb, fn]) => [verb,
  (state, content, ctx, args) => lockedVerb(content, state, verb, args, ctx) ?? sealedVerb(content, state, verb, args) ?? asideVerb(content, state, verb, args, ctx) ?? played(fn(state, content, ctx, args), content, state, verb, args, ctx)]));
function played(out, content, state, verb, args = {}, ctx = {}) {
  const now = ctx.now ?? new Date();
  if (!out?.result?.ok) return out;
  // The plate's board played — won, lost or put down (✕): the next is dealt (rules/rotation.mjs, Hanli 2026-11-04:
  // 「只有之前的玩了才发新的」). A put-down writes nothing else, so it writes this alone.
  const key = playsDeal(content, state, verb, args, now);
  // Only a board put down (✕ · its own 跳过) writes when the verb wrote nothing: a resumed round stays a read.
  const putDown = (verb === 'task' && ['leave', 'skip'].includes(args.action)) || (verb === 'win' && (args.grade === 'skipped' || args.skipped === true || args.skipped === 'true'));
  const stamps = putDown && Boolean(playsHappening(content, state, verb, args, now));
  // …and the drawer's round touched: ended, put down, or his first move.
  const touches = drawerTouches(state, verb, args);
  let next = out.state && out.state !== state ? out.state : null;
  if (!next && (key || stamps || touches)) next = structuredClone(state);
  if (!next) return out;
  stampWin(content, state, next, verb, args, now);
  // 观里的事 (rules/happenings.mjs): a happening's game played — the happening gone to, the game and its kind stamped.
  stampHappening(content, state, next, verb, args, now);
  if (key) advanceDeal(content, next, key, now);
  // 小游戏抽屉 (rules/drawer.mjs): the round's end settled here, once — its 体力, its play counted, the next drawn.
  const drawn = drawerAfter(content, state, next, verb, args, out.result, now);
  // 变着花样: a new kind of game played to an end today; the third and the fifth each pay one small game's worth.
  const variety = varietyAfter(content, state, next, verb, args, out.result, { ...ctx, now }, pay);
  const res = variety || drawn ? { ...out.result, ...(drawn ?? {}), ...(variety ? { variety } : {}) } : out.result;
  return next === out.state && res === out.result ? out : { ...out, state: next, result: res };
}

/* The fields of Look (and Progress) each shut system takes out. The book, the
   chores and 开府 are filtered where they are made (errands.mjs bookOf,
   look.mjs tasksBrief), so every reader of them agrees. */
const HIDES = {
  cultivation: ['tier', 'progress', 'next', 'practice_hint'],
  wealth: ['wealth', 'haggle', 'shops'],
  divine: ['divination', 'qian'],
  errands: ['offers', 'work', 'handed', 'tale', 'known', 'story_due', 'story_why', 'lundao'],
  road: ['chance'],
  seclusion: ['seclusion', 'julin'],
};

/* A reading with every shut system taken out, and `locked` naming them. */
export function withoutLocked(content, state, brief) {
  const shut = lockedOf(content, state);
  if (!shut.length) return brief;
  const out = { ...brief, locked: [...shut] };
  // …but a 闭关 taken on a spent pool stands, with its 出关 (lockedVerb).
  for (const system of shut) for (const key of HIDES[system] ?? []) if (!(key === 'seclusion' && state.seclusion?.spent)) delete out[key];
  // What the road met is the road's.
  if (shut.includes('road') && out.place?.meet) { const { meet, ...place } = out.place; out.place = place; }
  // A shelf is the 灵石's: before them, a shop (石坳村's 货郎) shows nothing to buy.
  if (shut.includes('wealth') && out.place?.shelf?.length) out.place = { ...out.place, shelf: [], show: (out.place.show ?? []).filter(c => c.card !== 'item') };
  return out;
}

export const isLocked = (content, state, system) => lockedOf(content, state).includes(system);
