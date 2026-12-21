// rules/kaipian.mjs — 开篇: the ink title that opens a new save, once (Hanli 2026-12-21: 「第一次打开lingjing, 是否也应该有个动画?」
// → 「开场动画也做吧」; design.md § 开篇).
// Part of the rules engine; rules.mjs is its one door.
//
// One rule, decided here and nowhere else:
//   - a save is born owing it (state.mjs newState stamps `kaipian: true`) — only in a world that declares it
//     (world.json `kaipian`); a save from before it has no stamp and never plays it;
//   - Look carries it to the page alone (never to Ling or 银月) while the stamp is on AND the save has not been played
//     (a save moved on by other means — `seed --at`, Ling in the chat — never shows it);
//   - the page's verb `kaipian` takes the stamp off: never again on this save, here or on the other device (the stamp
//     rides the save, synced like the rest). Written, never logged: Undo takes back moves, not a title seen.
// The page draws (scripts/kaipian.js on the Mac, lingjing_kaipian.dart on the phone): Look gives the words and the art.
import { firstChapter, pick } from '../state.mjs';
import { huiOf } from './hui.mjs';

/* Is this world's opening declared at all (world.json `kaipian`)? A made world declares none. */
export const kaipianDeclared = content => Boolean(content?.world?.kaipian && !content.world.made);

/* The stamp a new save is born with (state.mjs newState): `{ kaipian: true }`, or nothing in a world without one. */
export const kaipianStamp = content => (kaipianDeclared(content) ? { kaipian: true } : {});

/* Not played yet: on the first chapter's first scene, nothing done, nothing ended. */
function unplayed(content, state) {
  const first = firstChapter(content);
  return state.chapter === first?.id && state.scene === first?.first_scene && !(state.done_scenes ?? []).length && !(state.ended ?? []).length;
}

/* Owed now: the stamp on, the world declaring it, the save unplayed. */
export const kaipianDue = (content, state) => state?.kaipian === true && kaipianDeclared(content) && unplayed(content, state);

/* Look's `kaipian` (the page's reader only — rules/look.mjs): the book's title, the 卷 the first scene is in, and the
   painting under them — the words in the save's language, each pair the book's own (story/<id>/book.json), never mixed. */
export function kaipianLook(content, state, lang) {
  if (!kaipianDue(content, state)) return null;
  const scene = content.chapters?.[state.chapter]?.scenes?.[state.scene];
  const juan = huiOf(content, scene?.hui)?.juan ?? null;
  const art = content.world.kaipian.art ?? null;
  return {
    title: pick(content.book?.title, lang) ?? pick(content.world.title, lang),
    ...(juan?.name ? { volume: pick(juan.name, lang) } : {}),
    ...(art ? { art } : {}),
  };
}

/* The page played it (or he tapped it away): the stamp comes off — never again on this save. Owed or not, the answer is
   ok: a second device marking a save the first already marked changes nothing. */
export function kaipian(state) {
  if (state.kaipian === undefined) return { state: null, result: { ok: true, kaipian: 'seen', seen: true } };
  const s = { ...state };
  delete s.kaipian;
  return { state: s, result: { ok: true, kaipian: 'seen' } };
}
