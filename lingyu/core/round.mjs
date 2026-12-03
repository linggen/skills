// A ROUND OF WORD CARDS: which due words, in what order, and the four meanings to choose from. Pure and the same on every device
// for a day: the student's words come in (view.mjs words, with the sentence each was heard in), the day is the caller's, and the
// order of the choices is a hash of the word and the day, never chance.
export const ROUND_WORDS = 10;
const CHOICES = 4;
const same = text => text.trim().toLowerCase();
const before = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const hash = text => {
  let n = 2166136261;
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619);
  return n >>> 0;
};
const shuffled = (list, seed) => list.slice().sort((a, b) => hash(seed + same(a)) - hash(seed + same(b)) || before(a, b));

// The right meaning and three others, from the student's other words of the same language; null when there are not enough.
function choicesOf(word, words, seed) {
  const others = new Map(words.filter(w => w.language === word.language && same(w.meaning) !== same(word.meaning)).map(w => [same(w.meaning), w.meaning]));
  if (others.size < CHOICES - 1) return null;
  return shuffled([word.meaning, ...shuffled(Array.from(others.values()), seed + 'others/').slice(0, CHOICES - 1)], seed + 'place/');
}

export function wordRound(words, day) {
  const due = words.filter(w => w.due).sort((a, b) => before(a.last, b.last) || before(a.id, b.id)); // the longest waiting first
  return {
    due: due.length,
    cards: due.slice(0, ROUND_WORDS).map(w => ({ id: w.id, language: w.language, text: w.text, meaning: w.meaning, sentence: w.sentence ?? null, choices: choicesOf(w, words, w.id + '/' + day + '/') })),
  };
}
