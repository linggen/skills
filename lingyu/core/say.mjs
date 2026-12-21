// say.mjs — what the paragraph the student reads (`say`) may put in quotation marks.
//
// The teacher writes that paragraph herself, and the page shows it as hers. A sentence in quotation marks
// in it is a claim about what the student said or should say, so code holds it to the evidence: every
// quoted span of more than a few characters must be words the student said (in this talk or an earlier one
// of the language) or a `better` of this finding. Anything else is refused: with a try left the whole answer is refused, on
// the last one the finding is written without the paragraph (apply.mjs finding), so the page never shows such a quotation.
//
// Quotation marks of both languages count: "…" “…” 「…」 『…』 «…» ‘…’ and '…'. An apostrophe (don't,
// the students' notes, don’t) is not one: a single quote opens a span only at the start of a word and
// closes it only at the end of one.
//
// Runs unchanged in node and JavaScriptCore: no `node:` import, no clock.
import { bareWords } from './records.mjs';

// A span shorter than this (a word or two) is not a sentence being claimed.
export const MIN_QUOTED_CHARS = 5;

const PAIRS = { '"': '"', '“': '”', '「': '」', '『': '』', '«': '»', '‘': '’', "'": "'" };
const SINGLES = ["'", '‘', '’'];
const isWordChar = c => /[\p{L}\p{N}]/u.test(c);
const BEFORE_AN_OPENING = /[\s([{\-—:;,"“「『«]/;

// Where a single quote opens a span / closes one (the rule for apostrophes above).
const opensAt = (text, i) => i === 0 || (BEFORE_AN_OPENING.test(text[i - 1]) && i + 1 < text.length && !/\s/.test(text[i + 1]));
const closesAt = (text, i) => i > 0 && !/\s/.test(text[i - 1]) && !(i + 1 < text.length && isWordChar(text[i + 1]));

function closerFor(text, from, opener) {
  const closer = PAIRS[opener];
  for (let j = from; j < text.length; j++) {
    if (text[j] !== closer) continue;
    if (!SINGLES.includes(closer) || closesAt(text, j)) return j;
  }
  return -1;
}

// The spans a text puts in quotation marks, in order, as written (not trimmed).
export function quotedSpans(text) {
  const spans = [];
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!Object.prototype.hasOwnProperty.call(PAIRS, c)) continue;
    if (c === '’' || (c === "'" && !opensAt(s, i))) continue; // ’ never opens; an apostrophe does not
    const j = closerFor(s, i + 1, c);
    if (j < 0) continue;
    spans.push(s.slice(i + 1, j));
    i = j;
  }
  return spans;
}

const isHan = c => /\p{Script=Han}/u.test(c);

// Do `words` (bare words) hold `span` (bare words) as whole words? Chinese has no spaces, so a Chinese edge of a
// span may fall inside a run of characters; a Latin edge must fall between words.
function holds(words, span) {
  for (let from = words.indexOf(span); from >= 0; from = words.indexOf(span, from + 1)) {
    const before = from === 0 ? ' ' : words[from - 1];
    const after = from + span.length >= words.length ? ' ' : words[from + span.length];
    const cutLeft = before !== ' ' && !isHan(span[0]);
    const cutRight = after !== ' ' && !isHan(span[span.length - 1]);
    if (!cutLeft && !cutRight) return true;
  }
  return false;
}

// The quoted spans of `say` that no text of `allowed` (strings) holds. Short spans are not judged.
export function unsaidSpans(say, allowed) {
  const known = allowed.map(bareWords);
  return quotedSpans(say)
    .map(span => span.trim())
    .filter(span => span.length >= MIN_QUOTED_CHARS && bareWords(span))
    .filter(span => !known.some(words => holds(words, bareWords(span))));
}
