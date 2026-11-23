// voice.mjs — the page's rules for speaking and being heard, as pure functions. No DOM, no fetch, no
// storage: mic.js owns the shared controls and asks these what to do, and tests/voice.test.mjs runs every case.
//
// Two decisions live here and nowhere else:
//   WHEN A REPLY IS READ ALOUD   shouldSpeak: the switch is on AND a talk is open AND the speaker is Ling.
//                                The after-class review is Ling's too, but no talk is open then: it is not read.
//   WHAT THE MICROPHONE BUTTON   micOf: from what the engine says of her hearing (never guessed) and what the
//   SHOWS                        hold-to-talk control is doing. It returns a KIND the screen maps to a fixed
//                                label, plus the engine's own sentence when there is one (the size of a download,
//                                its progress, why this Mac cannot hear): that sentence is the engine's, shown as it said it.

/** The one key of the app's UI prefs (prefs.js) that holds the switch. */
export const SPEAK_PREF = 'speakAloud';

/** Ling's own agent id in the lesson chat (SKILL.md's agent, the chat's `agentId`). */
export const LING = 'ling';

/** Who a stream belongs to: `info` is the chat bridge's `{agent, own}`. A guest (Yinyue) is never Ling here. */
export function speakerOf(info) {
  if (!info || info.own === false) return 'other';
  return info.agent === '' || info.agent === undefined || info.agent === LING ? LING : 'other';
}

/** The switch as the student left it, unless the engine said it cannot speak: `status` is the engine's
 *  `{speaks}` (null while not asked, which does not turn it off). */
export function switchedOn(prefs, status) {
  return Boolean(prefs) && prefs[SPEAK_PREF] === true && !(status && status.speaks === false);
}

/** A reply is read aloud iff the switch is on, a talk is open and the speaker is Ling. */
export function shouldSpeak({ on, talkOpen, speaker }) {
  return on === true && talkOpen === true && speaker === LING;
}

/** What she said, as the voice reads it: only a reply with words. */
export const hasWords = text => typeof text === 'string' && /\S/.test(text);

/**
 * The microphone button. Inputs:
 *   hearing   the engine's answer (hold-to-talk's `status()`): `{hears, next, reason, failed?}`, or null while not asked
 *   phase     the control's phase (idle | pressed | opening | listening | refused | hearing | replying)
 *   note      the control's quiet line as `{code}` (one of its fixed lines, mapped by mic.js) or `{text}` (the engine's
 *             own reason), or null
 *   starting  the person said yes to a download or a load and it was begun
 * Returns `{kind, reason, note}`:
 *   kind    checking | ready | listening | hearing | ask | working | turnon | again | never
 *   reason  the engine's sentence for ask / working / turnon / never (the size, the progress, why not), else null
 *   note    `{code}` or `{text}` to show beside a ready button, else null
 */
export function micOf({ hearing, phase, note, starting }) {
  if (phase === 'opening' || phase === 'listening') return { kind: 'listening', reason: null, note: null };
  if (phase === 'hearing') return { kind: 'hearing', reason: null, note: null };
  if (!hearing) return { kind: 'checking', reason: null, note: null };
  if (hearing.hears) return { kind: 'ready', reason: null, note: note || null };
  const reason = hearing.reason || null;
  if (hearing.next === 'never') return { kind: 'never', reason, note: null };
  if (hearing.next === 'working' || (starting && hearing.next === 'download')) return { kind: 'working', reason, note: null };
  if (hearing.next === 'download') return { kind: 'ask', reason, note: null };
  return { kind: hearing.failed ? 'again' : 'turnon', reason, note: null };
}

/** Whether a press may become a talk: only a button that is ready records. */
export const mayRecord = mic => mic.kind === 'ready';

/** Whether the page should ask the engine again soon: while it is fetching or loading. */
export const shouldPoll = mic => mic.kind === 'working';
