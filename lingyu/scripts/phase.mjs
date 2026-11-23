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

// The open talk is the door's sole answer to whether a lesson is in progress.
export const showChatPanel = (view, width) => view?.open_talk ? 'hidden' : width === 'narrow' ? 'folded' : 'beside';

// The phase after a fresh View (or the end of her turn, or the time limit): 'reviewing' stays only while a
// review is owed and her turn has not ended; everything else is 'idle'. Any other phase is not touched.
export function reviewPhase({ phase, owed, turnEnded }) {
  if (phase !== 'reviewing') return phase;
  return owed > 0 && !turnEnded ? 'reviewing' : 'idle';
}
