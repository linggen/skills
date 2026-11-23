// convo.mjs — what the page knows of the talk with Ling, as pure functions. The chat itself is out of sight (it only does
// the work); the page shows Ling's sentence as it streams, the student's last line, and a few earlier ones, all from
// this one value. lingyu.js owns it and replaces it with what these return; screens.mjs draws it.
//
// The value:  { say, you, earlier, busy, error, pending }
//   say      the sentence Ling is saying now (the chat's own words, verbatim), '' before she speaks
//   you      the student's last line (what they typed or what was heard), '' when none yet
//   earlier  the lines before those two, oldest first: { who: 'ling' | 'you', text }  (a few; the bridge gives no history,
//            so after a reload this starts empty and fills as the talk goes on)
//   busy     null | 'thinking' (a turn was asked, nothing streamed yet) | 'speaking' (words are streaming)
//   error    null | a code of strings.js `state.<code>`: turn_silent, send_failed, chat_down, allowance
//   pending  what was last asked, for Retry: { line: text } (a typed or heard line) or { tag: name } (a hidden tag)
//
// A turn that ends with no words of its own, or one the chat could not send, is an ERROR here — the page says so with
// a fixed label and Retry; it never leaves the student looking at a still orb. The review turn is the exception: its
// failure is the page's Retry banner (phase.mjs), so a review that ends with no words is not an error of the talk.
//
// Pure: no DOM, no clock, no import.

export const EARLIER_KEPT = 8;
// The tags whose turn is the after-class review (door.js TAGS keys): their end is judged by phase.mjs.
const REVIEW_TAGS = Object.freeze(['afterClass', 'retry']);

export const fresh = () => ({ say: '', you: '', earlier: [], busy: null, error: null, pending: null });

const hasWords = text => typeof text === 'string' && /\S/.test(text);

/// Something was asked of Ling: a line of the student's `{line}` or a hidden tag `{tag}`. What is on show moves to
/// "earlier" (the student's line first, then her answer to it), and the student's new line, if any, takes its place.
export function begin(c, pending) {
  const earlier = c.earlier.slice();
  if (c.you) earlier.push({ who: 'you', text: c.you });
  if (c.say) earlier.push({ who: 'ling', text: c.say });
  return { say: '', you: pending.line || '', earlier: earlier.slice(-EARLIER_KEPT), busy: 'thinking', error: null, pending };
}

/// Words of hers arrived: `text` is the whole of the turn so far.
export const token = (c, text) => ({ ...c, say: text, busy: 'speaking', error: null });

/// Her turn ended. `text` is the chat's last words of hers: only believed when words streamed in this turn (without
/// them the chat may hand back an earlier reply).
export function ended(c, text) {
  if (c.busy === 'speaking') return { ...c, say: hasWords(text) ? text : c.say, busy: null, pending: null };
  if (c.busy !== 'thinking') return c;
  // Nothing is known of what was asked (a turn begun before a reload), or it was the review: no error of the talk.
  if (!c.pending || (c.pending.tag && REVIEW_TAGS.includes(c.pending.tag))) return { ...c, busy: null, pending: null };
  return { ...c, busy: null, error: 'turn_silent' };
}

/// The chat or the engine said it cannot: `code` is one of the error codes above.
export const failed = (c, code) => ({ ...c, busy: null, error: code });

/// The connection came back: a standing "connection dropped" goes; any other error stays until Retry or a new line.
export const reconnected = c => (c.error === 'chat_down' ? { ...c, error: null } : c);

/// The student pressed Retry: the error goes and what was asked is asked again (the caller sends `c.pending`).
export function retried(c) {
  if (!c.pending) return { ...c, error: null };
  if (c.pending.line) return begin({ ...c, you: '', say: '' }, c.pending); // the same line again, shown once
  return { ...c, say: '', busy: 'thinking', error: null }; // a tag has no line of the student's to move
}

/// A turn is being waited for that the page judges itself (a watchdog may call it silent): not the review's, whose
/// time limit is phase.mjs's and lingyu.js's.
export const watchable = c => c.busy !== null && !(c.pending && c.pending.tag && REVIEW_TAGS.includes(c.pending.tag));

/// The lines the "earlier" list shows: the last `n`, oldest first.
export const earlierLines = (c, n = 4) => c.earlier.slice(-n);
