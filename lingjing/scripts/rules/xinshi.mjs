// 银月's daily question: the page is the witness to its own text field.
import { dayKey, pick, seedOf } from '../state.mjs';
import { hashOf } from './travel.mjs';

export function xinshiDue(state, content, now) {
  if (!state.companion?.joined) return null;
  const day = dayKey(now), history = state.xinshi?.asked ?? [];
  if (state.xinshi?.day === day) {
    if (state.xinshi.done) return null;
    return (content.xinshi?.questions ?? []).find(q => q.id === state.xinshi.id) ?? null;
  }
  const unasked = (content.xinshi?.questions ?? []).filter(q => !history.includes(q.id));
  // A choice's question (`after_mark`, D-1): the first new day after a 差事's fork set that mark, it is the day's one — never drawn.
  const marks = state.marks ?? [], owed = unasked.find(q => q.after_mark && marks.includes(q.after_mark));
  if (owed) return owed;
  const left = unasked.filter(q => !q.after_mark && (!q.after || (state.done_scenes ?? []).includes(q.after)));
  return left.length ? left[hashOf(`${seedOf(state)}|${day}|xinshi`) % left.length] : null;
}

export function xinshiLook(state, content, now) {
  const q = xinshiDue(state, content, now);
  return q ? { id: q.id, question: pick(q.question, state.lang), shown: state.xinshi?.day === dayKey(now) } : null;
}

export function xinshi(state, content, ctx, args = {}) {
  if (ctx.reader) return { state: null, result: { ok: false, refused: 'page-only' } };
  const q = xinshiDue(state, content, ctx.now), action = String(args.action ?? '');
  if (!q || args.id !== q.id) return { state: null, result: { ok: false, refused: 'not-due' } };
  if (!['answer', 'skip'].includes(action)) return { state: null, result: { ok: false, refused: 'unknown-action' } };
  const said = typeof args.answer === 'string' ? args.answer : '';
  if (action === 'answer' && (!said.trim() || [...said].length > 30)) return { state: null, result: { ok: false, refused: 'bad-answer' } };
  const s = structuredClone(state), day = dayKey(ctx.now);
  s.xinshi = { day, id: q.id, done: true, asked: [...new Set([...(s.xinshi?.asked ?? []), q.id])] };
  if (action === 'answer') s.ledger = [...(s.ledger ?? []), { who: 'yinyue', kind: '心', what: q.question, said, chapter: s.chapter, day, at: `xinshi:${day}` }];
  return { state: s, result: { ok: true } };
}
