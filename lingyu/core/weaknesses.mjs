// weaknesses.mjs — the kinds of weak point the teacher may name, per language: an open set.
// Adding a language or a kind adds an entry here and changes no other file.
//
// A weak point is a language problem that a corrected sentence can SHOW. So pronunciation and tones
// are not here: a text transcript cannot show them. Feelings (nervous, afraid) are not here either.
// `label` is the text the student sees; the code writes it, the model only picks the key.
// Runs unchanged in node and JavaScriptCore: no `node:` import, no clock, no random source.

// The one key that is not a kind: a weak point that fits no entry. It carries its own free label,
// and `view` never groups it with another.
export const OTHER_KEY = 'other';

const entry = (key, label) => Object.freeze({ key, label });

export const weaknessKinds = Object.freeze({
  en: Object.freeze([
    entry('past_tense_dropped', 'Past events told in the present tense'),
    entry('present_perfect_misuse', 'Present perfect used with a finished time'),
    entry('third_person_s', 'Verb without -s after he, she, it or one person'),
    entry('plural_s', 'Plural noun without -s, or a wrong plural form'),
    entry('missing_article', 'Article (a, an, the) left out or wrong'),
    entry('wrong_preposition', 'Wrong preposition, or one that is not needed'),
    entry('word_choice', 'A word that does not fit; another word is more natural'),
    entry('word_order', 'Words in an order English does not use'),
    entry('missing_subject_or_verb', 'A sentence with no subject or no verb'),
    entry('repeated_vocabulary', 'The same simple word again and again'),
    entry('short_answers', 'Answers too short to carry the talk'),
  ]),
  zh: Object.freeze([
    entry('word_order', 'Time, place or duration in an order Chinese does not use'),
    entry('measure_word', 'Wrong measure word, one general word used for everything'),
    entry('le_misuse', 'The particle le where it does not belong'),
    entry('bu_mei_confusion', 'Bu and mei mixed up'),
    entry('word_choice', 'A word that does not fit; another word is more natural'),
    entry('extra_or_missing_word', 'A word that is not needed, or one that is left out'),
    entry('repeated_vocabulary', 'The same simple word again and again'),
    entry('short_answers', 'Answers too short to carry the talk'),
  ]),
});

// The declared kinds of a language (empty for a language with none).
export const kindsOf = language => (Object.prototype.hasOwnProperty.call(weaknessKinds, language) ? weaknessKinds[language] : []);

// The declared entry of `key` in `language`, or null.
export const declaredKind = (language, key) => kindsOf(language).find(k => k.key === key) || null;

// The one test for "this weak point is never grouped with another" (used by acceptAnalysis and view).
export const isOtherKey = key => key === OTHER_KEY;
