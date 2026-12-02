// rules/coda.mjs — the coda of a finished 卷: the book's last entries the game never plays (hui.mjs codaOf —
// 未 · 序 after 古九), offered once the 卷 is over, read from the book itself (the builder, 2026-12-01: 「古线完成了,
// 后面还有一节今线, 和一节未来线 … 没看到这两节」 / 「不用加题卡, 补上未吧」).
// Part of the rules engine; rules.mjs is its one door. This file is the ONE place that says what a coda is for a
// save: which 卷 is finished, which entries, whether this save has opened them. Look carries `coda`; the Mac page and
// the phone only draw it (cards.js codaOffer, the phone's 事 sheet and 「完」 card) and open the text.
import { pick } from '../state.mjs';
import { clone, refuse } from './core.mjs';
import { codaOf, huiLabel, huiOf, lastPlayed } from './hui.mjs';
import { inMade } from './world.mjs';

const WORD = { zh: '尾声：{label}', en: 'Coda: {label}' };

/* The 卷s the save has finished: the chapter(s) that play its last 回 are all ended. */
function finishedVolumes(content, state) {
  if (inMade(state) || content.world?.made) return [];
  const ended = new Set(state.ended ?? []);
  return (content.book?.volumes ?? []).filter((v) => {
    const last = lastPlayed(content, v.id);
    const at = last ? Object.values(content.chapters ?? {}).filter(ch => Object.values(ch.scenes ?? {}).some(sc => huiOf(content, sc.hui)?.id === last)) : [];
    return at.length > 0 && at.every(ch => ended.has(ch.id));
  });
}

/* Every coda entry of the finished 卷s, as the save stands: `{ id, volume, book, label, text, opened }` — the words
   (「尾声：未 · 序」 / "Coda: Later · Prelude") are made here, in the save's language. */
export function codaEntries(content, state) {
  const opened = new Set(state.coda ?? []), lang = state.lang;
  return finishedVolumes(content, state).flatMap(v => codaOf(content, v.id).map((id) => {
    const label = huiLabel(content, id, lang, 'short');
    return { id, volume: v.id, book: content.book.id, label, text: pick(WORD, lang).replace('{label}', label), opened: opened.has(id) };
  }));
}

/* Look's `coda` (spread into Look): absent while no 卷 is finished or it has no coda; `offer` while one entry is still unopened (the page
   draws the way in then, and the phone's 事 sheet); the entries stay named after, for the phone's reader to open. */
export function codaLook(content, state) {
  const entries = codaEntries(content, state);
  return entries.length ? { coda: { offer: entries.some(e => !e.opened), entries } } : {};
}

/* Coda — the page (or the phone) opened a coda entry's text: marked on the save once, never offered again. An entry
   that is not a finished 卷's coda is refused, so nothing is marked ahead of the end. */
export function coda(state, content, ctx, args) {
  const id = String(args.id ?? '');
  const entry = codaEntries(content, state).find(e => e.id === id);
  if (!entry) return refuse('no-coda', null);
  if (entry.opened) return { state: null, result: { ok: true, coda: id, seen: true } };
  const s = clone(state);
  s.coda = [...(state.coda ?? []), id];
  return { state: s, result: { ok: true, coda: id } };
}
