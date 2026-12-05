// phase.mjs — when the page stops showing "Reviewing". The one place that decides it; lingyu.js asks.
//
// The page shows a spinner while it waits for Ling to review a talk, and a Retry button when a review is
// still owed and nobody is working on it. The page cannot see whether she is working, only two facts: how
// many talks the door says are owed (`owed`, from View) and whether her turn has ended (`turnEnded`: the
// chat said the stream ended and no activity has come since, or the review's time limit ran out). A turn
// that ends with talks still owed means this review is over, whether it failed or only did the first of
// several talks: the spinner must go and Retry appear (screens.mjs shows it for `owed` with the phase idle).
//
// Pure: no DOM, no clock.

// The open talk is the door's sole answer to whether a lesson is in progress. `asks`: something Ling does in a spoken lesson waits for the
// student's yes, and that question is in the chat: it can be opened then.
export const showChatPanel = (view, width, asks = false) => (view?.open_talk ? (asks ? 'folded' : 'hidden') : width === 'narrow' ? 'folded' : 'beside');

// Whose turn the chat tells of. A spoken talk is one open turn of the same chat: its signs of life and its end (with the last line she said
// aloud) come to the page like a typed reply's, and are none: nothing to wait for, to show, or to read aloud.
//   spoken(holds)   at every look: whether a voice holds the turn now
//   begins(kind)    a sign of life: true when it is a typed turn's
//   ends()          a turn ended: true when it was a typed one
export function createTurnWatch() {
  let voices = false;
  let holds = false;
  return {
    spoken(now) { holds = now; if (now) voices = true; },
    begins(kind) { if (!holds && kind === 'turn_start') voices = false; return !voices; },
    ends() { const typed = !voices; voices = holds; return typed; },
  };
}

// The phase after a fresh View (or the end of her turn, or the time limit): 'reviewing' stays only while a
// review is owed and her turn has not ended; everything else is 'idle'. Any other phase is not touched.
export function reviewPhase({ phase, owed, turnEnded }) {
  if (phase !== 'reviewing') return phase;
  return owed > 0 && !turnEnded ? 'reviewing' : 'idle';
}
