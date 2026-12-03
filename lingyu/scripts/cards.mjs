// cards.mjs — a round of word cards as pure functions: which card is up, what the student answered, what is sent. lingyu.js owns
// the state, screens.mjs draws it. Which words, in what order and with which choices is the door's `round` (core/round.mjs).
//
// ONE ANSWER COUNTS: the first one to a word. A word missed comes once more at the end of the round, for the student alone: that
// answer is not sent (the door would refuse it: the word is no longer due).

/** A round over `cards`, begun from the screen `from` (a tab), or null when there is nothing to review. */
export const begun = (cards, from) => (cards.length ? { from, queue: cards.map(card => ({ card, again: false })), at: 0, open: false, picked: null, right: null, ok: 0, missed: 0 } : null);

/** The card that is up: `{ card, again }`, or null when the round is over. */
export const current = round => round.queue[round.at] || null;

/** Is the answer to this card in (its meaning shows)? */
export const answered = round => round.right !== null;

/** A card with no choices: turn it over. */
export const opened = round => ({ ...round, open: true });

const counted = (round, right) => (current(round).again ? {} : right ? { ok: round.ok + 1 } : { missed: round.missed + 1 });

/** The student's answer: a meaning picked, or (a card with no choices) whether they knew it. `{ round, send }`: what the door is told, or null. */
export function answer(round, given) {
  const up = current(round);
  if (!up || answered(round)) return { round, send: null };
  const right = typeof given === 'boolean' ? given : given === up.card.meaning;
  const queue = right || up.again ? round.queue : round.queue.concat({ card: up.card, again: true });
  return { round: { ...round, queue, picked: given, right, ...counted(round, right) }, send: up.again ? null : { word: up.card.id, answer: right ? 'knew' : 'forgot' } };
}

/** The next card. */
export const next = round => ({ ...round, at: round.at + 1, open: false, picked: null, right: null });

/** The student knows this word for good: it goes, now and from the rest of the round, and is never due again. */
export function struck(round) {
  const up = current(round);
  if (!up) return { round, send: null };
  const queue = round.queue.filter((q, i) => i <= round.at || q.card.id !== up.card.id);
  // Struck after a miss it still counts once: as known.
  const tally = answered(round) || up.again ? {} : { ok: round.ok + 1 };
  return { round: next({ ...round, queue, ...tally }), send: { word: up.card.id, answer: 'done' } };
}
