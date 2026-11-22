// scales.mjs — the level scale of each language: an open set, one entry per language.
// Adding a language adds an entry here and changes no other file. Order matters: lowest first.
// Language ids are the ones a `session` record carries.
export const scales = Object.freeze({
  en: Object.freeze(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
  zh: Object.freeze(['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6', 'HSK 7', 'HSK 8', 'HSK 9']),
});

// The widest range a single analysis may claim, in scale steps (A2..B2 is 2 steps).
export const MAX_LEVEL_SPAN = 2;

// The script a language is written in: an open set like the scales, one entry per language. A line is
// evidence about a language only when it holds a letter of its script. A mixed line (a Chinese word in an
// English sentence) holds both and counts for either; a line of the other script alone counts for neither.
// A language with no entry is not tested.
export const scripts = Object.freeze({
  en: /\p{Script=Latin}/u,
  zh: /\p{Script=Han}/u,
});

export const isWrittenIn = (language, text) => !Object.prototype.hasOwnProperty.call(scripts, language) || scripts[language].test(text);
