// rules/variety.mjs — 变着花样: the day's distinct KINDS of game played to an end beside the story pay one small game's
// worth at the third kind and another at the fifth (Hanli 2026-11-10's design). Part of the rules engine; rules.mjs is its
// one door. Kept when 观里的事 went (2026-12-16): it never needed the happenings, only the boards played again, 兽潮, 切磋 and
// 妖兽出没.
//
// DATA is worlds/<id>/variety.json (`content.variety`): the thresholds `at` and the pay `own`, in the unit form of
// gongke.json's (`games`: so many small games at the layer he stands on, rules/chores.mjs ownXiuwei). The save holds the
// day's kinds and what was paid (`state.variety`, a new day none). The ONE caller is rules/locks.mjs `played`.
import { dayKey } from '../state.mjs';
import { ownXiuwei } from './chores.mjs';

const taskOf = (content, id) => (content.tasks?.tasks ?? []).find(t => t.id === id) ?? null;
/* A game's kind: its kit (`game`), else its own kind (a word game). */
export const kindOf = t => t?.game ?? t?.kind ?? null;

/* The kind a verb played to an end beside the story (counted or lost — a put-down is no play): a board played again (a
   hosted board, 兽潮's night, 切磋's bout, 妖兽出没's wave), a beast fought at a haunt or a pool. The story's own boards and
   fights are the book's pace, never this (its numbers are the story's). */
const BESIDE = t => Boolean(t && (t.hosted || t.shouchao || t.qiecuo));
function kindPlayed(content, verb, args, result) {
  const id = String(args?.id ?? '');
  if (verb === 'task' && ['done', 'lost'].includes(args?.action)) { const t = taskOf(content, id); return BESIDE(t) || t?.id === content.forms?.yaoshou?.wave?.task ? kindOf(t) : null; }
  if (verb === 'duel' && result?.outcome && args?.picks != null && id.startsWith('haunt:')) return 'duel';
  return null;
}
/* The day's kinds so far (a new day, none). */
export const varietyToday = (state, now) => (state.variety?.day === dayKey(now) ? state.variety : { day: dayKey(now), kinds: [], paid: [] });
/* After a verb: its kind joins the day's; reaching a threshold not yet paid today pays its `own` (one small game's worth at
   his layer — chores.mjs ownXiuwei) on `next` (mutated). Answers what was paid, or null. `payFn`: core.mjs pay. */
export function varietyAfter(content, state, next, verb, args, result, ctx, payFn) {
  const v = content.variety, kind = v ? kindPlayed(content, verb, args, result) : null;
  if (!kind) return null;
  const now = ctx.now ?? new Date(), day = varietyToday(next, now);
  if (day.kinds.includes(kind)) return null;
  const kinds = [...day.kinds, kind], hit = (v.at ?? []).find(n => kinds.length >= n && !day.paid.includes(n));
  next.variety = { day: day.day, kinds, paid: hit ? [...day.paid, hit] : day.paid };
  if (!hit || !content.rewards?.tables?.[v.own?.table]) return null;
  const progress = Math.round(ownXiuwei(content, next, v.own));
  const paid = progress > 0 ? payFn(content, next, ctx, { table: v.own.table, progress, wealth: 0 }) : null;
  return { kinds: kinds.length, at: hit, ...(paid ? { paid } : {}) };
}
