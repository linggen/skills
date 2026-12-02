// setup.mjs — the step before a lesson, as pure functions: what the student may change in her suggestion, what that
// looks like, and what Begin is then given. lingyu.js owns the state; screens.mjs draws it.
//
// THE PAGE DECIDES NOTHING HERE. The suggestion is the door's `offer` (View): the weak points to practise, the length. The
// student may pick another of the offered weak points, move the length, and say a subject of their own; the door's Begin
// decides the lesson's aim (apply.mjs settleAim, the one place) and refuses what it cannot take.
//
// "THE OFFER STANDS": a thing the student did not touch is NOT sent. Begin then takes the offer itself, at the moment it
// begins (the same function over the newest records), so a suggestion that went stale between the look and the press is
// never pinned by the page. What is sent is only what the student changed, and the live limit (which the page keeps).

// The live voice's lesson limit (the grant's `max_minutes`) is known only after a lesson has begun: the page keeps the last
// one it saw (prefs.js) and passes it to View and Begin; before any, this.
export const FIRST_LIMIT = 20;
// The stepper's moves and its floor. The ceiling is the limit; whether a length is allowed is the door's (Begin refuses).
export const MINUTES_STEP = 5;
export const MINUTES_LEAST = 5;
// How many offered weak points are shown as choices, and the longest subject (apply.mjs MAX_SHORT_TEXT; Begin refuses more).
export const FOCUS_SHOWN = 3;
export const SUBJECT_MAX = 160;

// The free key: weak points under it share the key and differ by LABEL, so a choice of one is the key and its label, and
// Begin is given the label as `other` (apply.mjs settleAim). The word is core's (records.mjs OTHER_KEY); the page cannot
// import core, so tests/page.test.mjs holds the two equal.
export const OTHER_KEY = 'other';

/** What the student has changed so far: nothing. `focus` a weak-point key (with `other`, its label, when the key is the
 *  free one), `minutes` a number, `subject` their own words. */
export const fresh = () => ({ focus: null, minutes: null, subject: '' });

/** Whether the offered weak point `f` is the one the student chose. */
export const chosen = (setup, f) => f.key === setup.focus && (f.key !== OTHER_KEY || setup.other === undefined || f.label === setup.other);

/** The setup after the student picked the offered weak point with this key and label (the chip's own data). */
export const picked = (setup, key, label) => {
  const { other, ...rest } = setup;
  return { ...rest, focus: key, ...(key === OTHER_KEY ? { other: label } : {}) };
};

/** The limit to pass to View and Begin, from what prefs.js kept (a whole number of minutes), else the first-time limit. */
export const limitOf = saved => (Number.isInteger(saved) && saved >= 1 ? saved : FIRST_LIMIT);

/** The door's offer for a lesson in `language`, or null: no offer (a first meeting, the judging stage), or an offer made for
 *  another language (its weak points are not this language's: Begin settles that lesson by itself). */
export function suggestion(view, language) {
  const offer = view && view.offer;
  return offer && offer.language === language && Array.isArray(offer.focus) && Number.isInteger(offer.minutes) ? offer : null;
}

/** What the step shows: the offered weak points (at most FOCUS_SHOWN), which one is on (the choice, or null), the length and the stepper's reach. */
export function shown(setup, offer, limit) {
  const choices = offer.focus.slice(0, FOCUS_SHOWN);
  const on = choices.find(f => chosen(setup, f)) || choices[0] || null; // the choice itself: two may share the free key
  const minutes = setup.minutes === null ? offer.minutes : setup.minutes;
  return { choices, on, minutes, canLess: minutes > floorOf(offer), canMore: minutes < limit };
}
const floorOf = offer => Math.min(MINUTES_LEAST, offer.minutes);

/** The setup after one move of the stepper (`direction` -1 or 1), kept within the floor and the limit. */
export function stepped(setup, offer, limit, direction) {
  const now = shown(setup, offer, limit).minutes;
  const next = Math.max(floorOf(offer), Math.min(now + direction * MINUTES_STEP, limit));
  return { ...setup, minutes: next };
}

/** What Begin is given besides the language and the scene (door.js `begin`): the limit always, and each thing the student
 *  changed. A focus the offer no longer holds (a look in between changed it) is dropped: the offer stands for it. */
export function beginTerms(setup, offer, limit) {
  if (!offer) return { maxMinutes: limit };
  const offered = offer.focus.slice(0, FOCUS_SHOWN).find(f => chosen(setup, f));
  const subject = setup.subject.trim();
  return {
    maxMinutes: limit,
    ...(offered ? { focus: offered.key } : {}),
    ...(offered && offered.key === OTHER_KEY ? { other: offered.label } : {}),
    ...(setup.minutes === null ? {} : { minutes: setup.minutes }),
    ...(subject ? { subject } : {}),
  };
}
