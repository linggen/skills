// rules/kao.mjs — 本王考考你: whenever 银月 is awake, she has him draw a thing they have met together
// and names it (Hanli 10-19: 「ai游戏放到游戏中吧……但要结合剧情」, 「AI猜都是Yinyue猜」). At any hour since
// 2026-10-26 (「好, 按这样改」: a clock window players miss): no night window.
// Part of the rules engine; rules.mjs is its one door.
//
// One of the 小游戏抽屉's games (rules/drawer.mjs, Hanli 2026-12-09): played when the drawer deals it, as often as 体力
// allows — no day's cap, no clock; the drawer charges its 体力 when the round ends. After 入门 only (the 灵石 are the
// story's then). The word is the rules': one of games.json drawguess `met`, open once the save has passed its `after`
// scene or walks with its `cast` beast, one not yet drawn today, a word never cleared first. The page is the only witness
// to the picture named (as for every board): its win counted (`task done`) pays a word's FIRST clear by the looks it took
// (balance.json `boards`: 1 look best, 2 good, more plain), and a word cleared before REPEAT_STONES (the builder,
// 2026-11-16: from 入门 on every won small game pays something). `kao miss` ends a round unwon.
import { boardCost, dayKey, pick, seedOf } from '../state.mjs';
import { clone, pay, refuse } from './core.mjs';
import { roundOn } from './drawer-round.mjs';
import { herNear } from './companion.mjs';
import { isLocked } from './locks.mjs';
import { hashOf } from './travel.mjs';
import { passed } from './world.mjs';
import { stonesAt } from './playpay.mjs';
import { describeWord } from '../games/drawguess-words.js';

const kaoTask = content => (content.tasks?.tasks ?? []).find(t => t.kao) ?? null;
const metWords = content => (content.games?.games ?? []).find(g => g.id === 'drawguess' && g.data?.met)?.data.met ?? [];

/* Today's words drawn (a calendar day, `dayKey`): a word is not drawn twice in a day while others are left. */
const today = (state, now) => (state.kao?.day === dayKey(now) ? state.kao : null);
/* A word cleared before pays this many 灵石 when it is named again (the builder, 2026-11-16: 「小游戏应该胜了都有奖励, 可以少」). */
const REPEAT_STONES = 1;

/* Whether she may set him one now: any hour, she beside him on her own line — from the 木牌 too: the
   round wakes her (rules/hergame.mjs) — after 入门, out of any instance, run or fight. */
function kaoUp(content, state, now) {
  return Boolean(kaoTask(content)) && herNear(content, state)
    && !isLocked(content, state, 'wealth') && !state.sealed && !state.fight;
}

/* The things they have met together, as the save stands. */
export function kaoWords(content, state) {
  return metWords(content).filter(w => (!w.after || passed(content, state, w.after)) && (!w.cast || (state.cast ?? []).includes(w.cast)));
}

/* The day's next word: not drawn today, a word never cleared first; seeded by day, save and round. */
function nextWord(content, state, day, n) {
  const all = kaoWords(content, state), drawn = new Set(state.kao?.day === day ? state.kao.drawn ?? [] : []);
  const cleared = new Set(state.kao_cleared ?? []);
  const left = all.filter(w => !drawn.has(w.zh));
  const fresh = left.filter(w => !cleared.has(w.zh));
  const pool = fresh.length ? fresh : left.length ? left : all;
  return pool.length ? pool[hashOf(`${day}|${seedOf(state)}|kao|${n}`) % pool.length] : null;
}

/* The drawer's entry (rules/drawer-games.mjs): she has joined him, the 灵石 are his, and there is a word to set. Whether she
   is beside him now is a hold, never the draw (kaoHeld). */
export function kaoEntry(content, state) {
  const t = kaoTask(content);
  if (!t || !state.companion?.joined || isLocked(content, state, 'wealth') || !kaoWords(content, state).length) return [];
  return [{ id: 'kao', task: t.id, title: String(pick(t.title, state.lang) ?? t.id) }];
}
/* 银月 away: the drawer's card waits for her (rules/drawer.mjs drawerHeld). */
export const kaoHeld = (content, state) => (herNear(content, state) ? null : 'her-away');
/* A round's 体力: a 你画我猜 board's minutes (state.mjs boardCost, the drawguess row's). */
export const kaoCost = content => boardCost(content, 'game', (content.games?.games ?? []).find(g => g.id === 'drawguess' && !g.cut && !g.replaced));

/* Look's task list: the board offered while the drawer's round is on it. */
export function kaoHosted(content, state, now) {
  const t = kaoTask(content);
  if (!t || !roundOn(state, 'kao') || !kaoUp(content, state, now) || !kaoWords(content, state).length) return {};
  return { [t.id]: { status: 'offered' } };
}
/* A round under way: its win may be counted. */
export const kaoHere = (content, state, id) => kaoTask(content)?.id === id && Boolean(state.kao?.open);
/* For the Look row: whether a round is open. */
export function kaoBrief(content, state) {
  return kaoTask(content) ? { open: Boolean(state.kao?.open) } : null;
}

/* `kao miss` — the page's miss: the round is over, unwon (the word stays drawn). */
function miss(state) {
  if (!state.kao?.open) return refuse('no-round', null);
  const s = clone(state), word = s.kao.open.word;
  s.kao = { ...s.kao, open: null };
  return { state: s, result: { ok: true, missed: word } };
}

/* `kao open` — the page's tap as the drawer's round begins: the word handed back (its 体力 is the drawer's, at the end). */
function open(state, content, ctx, args = {}) {
  const t = kaoTask(content);
  if (!t || !roundOn(state, 'kao') || !kaoUp(content, state, ctx.now)) return refuse('not-here', null);
  const day = dayKey(ctx.now), k = today(state, ctx.now);
  // A round under way (the page reloaded mid-round, Hanli 10-27: 「不能开始」): the same word again, a fresh clock on the page.
  // `next`: the page's 下一题 after a round it ended unwon — that round is over, a new one begins.
  const next = ['1', 'true', 1, true].includes(args.next);
  const held = !next && state.kao?.open?.word ? metWords(content).find(w => w.zh === state.kao.open.word) : null;
  // `left: 0`: a drawer's round is one word — a miss ends it (`kao miss`), so the page offers no 下一题 (games/drawguess.js).
  if (held) return { state: null, result: { ok: true, word: describeWord(held, content.creatures?.creatures), resumed: true, left: 0 } };
  const n = (k?.drawn?.length ?? 0) + 1, word = nextWord(content, state, day, n);
  if (!word) return refuse('no-words', null);
  const s = clone(state);
  s.kao = { day, drawn: [...(k?.drawn ?? []), word.zh], open: { word: word.zh, at: ctx.now.toISOString() } };
  return { state: s, result: { ok: true, word: describeWord(word, content.creatures?.creatures), left: 0 } };
}

/* Its win handed in (tasks.mjs taskDone): the round closed, a word's first clear paid by its looks, a repeat REPEAT_STONES. */
export function kaoDone(state, content, ctx, id) {
  if (!state.wins?.[id]) return refuse('not-won', null);
  const s = clone(state), word = s.kao.open.word;
  delete s.wins[id];
  s.kao = { ...s.kao, open: null };
  const first = !(s.kao_cleared ?? []).includes(word);
  const paid = { progress: 0, wealth: 0 };
  if (first) {
    s.kao_cleared = [...(s.kao_cleared ?? []), word];
    const stars = s.stars?.[id] ?? 0, rank = stars >= 3 ? 'best' : stars === 2 ? 'good' : 'plain';
    const amount = Math.round(stonesAt(content, s, content.balance?.boards?.[rank] ?? 0)); // minutes of income × I where he stands (batch 2)
    if (amount) { s.wealth += amount; s.day.wealth += amount; paid.wealth = amount; paid.board = { rank, wealth: amount }; }
  } else {
    // Through the one pay path (caps, locks), so the page reads it as it reads a first clear: `paid.wealth`.
    Object.assign(paid, pay(content, s, ctx, { table: 'labor', progress: 0, wealth: REPEAT_STONES }));
  }
  // Stars are this round's, not a best ever: the next word starts clean.
  if (s.stars) delete s.stars[id];
  return { state: s, result: { ok: true, done: id, word, first, paid, line: null, gives: null } };
}

/* The verb: `kao open` · `kao miss` (the page's), `kao info` (anyone's). */
export function kao(state, content, ctx, args = {}) {
  const action = String(args.action ?? 'info');
  if (action === 'open') return open(state, content, ctx, args);
  if (action === 'miss') return miss(state);
  if (action === 'info') return { state: null, result: { ok: true, kao: kaoUp(content, state, ctx.now) ? kaoBrief(content, state) : null } };
  return refuse('unknown-action', null, { actions: ['open', 'miss', 'info'] });
}
