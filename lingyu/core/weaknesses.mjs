// weaknesses.mjs — the kinds of weak point the teacher may name, per language: an open set.
// Adding a language or a kind adds an entry here and changes no other file.
//
// A weak point is a language problem that a corrected sentence can SHOW. So pronunciation and tones
// are not here: a text transcript cannot show them. Feelings (nervous, afraid) are not here either.
// `label` is the text the student sees; the code writes it, the model only picks the key.
//
// Every key declares its NATURE. This file is the one place that says how a weak point is proven,
// counted and shown (analysis.mjs and view.mjs ask it and never spell a nature themselves):
//   mistake  each quote is wrong as said (a native speaker would hear an error) and `better` is the
//            sentence corrected. Needs at least 2 quotes. Its trend is a rate: quotes per 10 lines.
//   habit    each quote is fine by itself and the PATTERN is the weak point (answers too short to carry
//            a talk, the same few words again and again); `better` is a fuller way to say it. Needs
//            at least 3 quotes. Its trend is its own count per talk: a habit is never "mistakes per 10 lines".
// A sentence that is fine as said but has a more standard form is not a weak point: it is a TIP, a
// separate list of the answer (analysis.mjs). So no label may name a mistake and a style in one breath.
//
// Runs unchanged in node and JavaScriptCore: no `node:` import, no clock, no random source.
import { MIN_QUOTES } from './records.mjs';

// The one key that is not a kind: a weak point that fits no entry. It carries its own free label,
// and `view` never groups it with another. Its nature is `mistake`.
export const OTHER_KEY = 'other';

const NATURE_MISTAKE = 'mistake';
const NATURE_HABIT = 'habit';
// How many quotes prove a weak point of each nature. A mistake needs MIN_QUOTES (the floor every
// finding record is held to); a habit needs one more, since a pattern needs one more fine line.
const QUOTES_NEEDED = Object.freeze({ [NATURE_MISTAKE]: MIN_QUOTES, [NATURE_HABIT]: MIN_QUOTES + 1 });

const mistake = (key, label) => Object.freeze({ key, label, nature: NATURE_MISTAKE });
const habit = (key, label) => Object.freeze({ key, label, nature: NATURE_HABIT });

export const weaknessKinds = Object.freeze({
  en: Object.freeze([
    mistake('past_tense_dropped', 'Past events told in the present tense'),
    mistake('present_perfect_misuse', 'Present perfect used with a finished time'),
    mistake('third_person_s', 'Verb without -s after he, she, it or one person'),
    mistake('plural_s', 'Plural noun without -s, or a wrong plural form'),
    mistake('missing_article', 'Article (a, an, the) left out or wrong'),
    mistake('wrong_preposition', 'Wrong preposition, or one that is not needed'),
    mistake('word_choice', 'A word that does not fit; a different word is needed'),
    mistake('word_order', 'Words in an order English does not use'),
    mistake('missing_subject_or_verb', 'A full sentence with its subject or verb left out'),
    habit('repeated_vocabulary', 'The same simple word again and again'),
    habit('short_answers', 'Answers too short to carry the talk'),
  ]),
  zh: Object.freeze([
    mistake('word_order', 'Time, place or duration in an order Chinese does not use'),
    mistake('measure_word', 'Wrong measure word'),
    mistake('le_misuse', 'The particle le where it does not belong'),
    mistake('bu_mei_confusion', 'Bu and mei mixed up'),
    mistake('word_choice', 'A word that does not fit; a different word is needed'),
    mistake('extra_or_missing_word', 'A word that is not needed, or one that is left out'),
    habit('repeated_vocabulary', 'The same simple word again and again'),
    habit('short_answers', 'Answers too short to carry the talk'),
  ]),
});

// The declared kinds of a language (empty for a language with none).
export const kindsOf = language => (Object.prototype.hasOwnProperty.call(weaknessKinds, language) ? weaknessKinds[language] : []);

// The declared entry of `key` in `language`, or null.
export const declaredKind = (language, key) => kindsOf(language).find(k => k.key === key) || null;

// The one test for "this weak point is never grouped with another" (used by acceptAnalysis and view).
export const isOtherKey = key => key === OTHER_KEY;

// The nature of a weak point: its declared one, `mistake` for the free key, null for a key nobody declared.
export function natureOf(language, key) {
  if (isOtherKey(key)) return NATURE_MISTAKE;
  const declared = declaredKind(language, key);
  return declared ? declared.nature : null;
}

// Is this weak point a habit? The one question view.mjs asks of a nature.
export const isHabit = (language, key) => natureOf(language, key) === NATURE_HABIT;

// How many quotes a weak point of this key needs to be kept (the mistake minimum for an unknown key).
export const quotesNeeded = (language, key) => QUOTES_NEEDED[natureOf(language, key) || NATURE_MISTAKE];

// Both minimums, for the request's text: { mistake, habit }.
export const quotesNeededByNature = () => ({ mistake: QUOTES_NEEDED[NATURE_MISTAKE], habit: QUOTES_NEEDED[NATURE_HABIT] });
