// mic.js — everything the page does with sound, in one file: the shared hold-to-talk control (a spoken line goes to the
// lesson's chat as the student's own, with the `heard` mark), the shared reader of her replies, and what the engine
// says of both. The page (lingyu.js) calls the few functions below and draws `view()`; it opens no microphone and
// asks the engine nothing about sound itself. The rules are voice.mjs (pure, tested): when a reply is read, what the
// button shows.
//
// NOTHING IS DOWNLOADED WITHOUT A YES. Hearing needs a model of about 1.6 GB (more on a Mac that never had her voice),
// which the engine fetches when it is first sent a clip. So the control is made with `knock: false` (a hold never
// starts that fetch), the button records only once the engine says she can hear (`status()` is read only), and the
// one call that may begin the download, `start()`, is made only from the person's click on "Download and turn on".
// The reply voice starts no model download: the engine reads out what is on the Mac and says which voice that is (a
// Mac without her own voice reads with the system's; at most a ~500 KB voice pack of an already-fetched model may follow).
//
// This file names no engine route: the hearing and voice routes are written in the two shared files alone
// (tests/skill.test.mjs holds the page to that), and the page's own `fetch` is handed to them as it is.
import { createHoldToTalk, newSpeechContext, isTalkKey, WORDS } from '/shared/hold-to-talk.js';
// Read off the module, not imported by name: an engine older than it leaves it undefined instead of failing the page.
import * as sharedTalk from '/shared/hold-to-talk.js';
import { createSpeakAloud, newPlayerContext } from '/shared/speak-aloud.js';
import { loadPrefs, savePrefs } from './prefs.js';
import { SPEAK_PREF, speakerOf, switchedOn, shouldSpeak, hasWords, micOf, mayRecord, shouldPoll } from './voice.mjs';

const POLL_MS = 3000; // while the engine fetches or loads, ask how it stands this often (a read, nothing started)

// The control's own quiet lines are fixed English text; the page shows its own label for each, never the text.
// A line that is none of these is the engine's reason, shown as it said it.
const FIXED_LINES = new Map([
  [WORDS.nothing, 'nothing'], [WORDS.failed, 'failed'], [WORDS.micBlocked, 'blocked'], ...(WORDS.micOffInSystem ? [[WORDS.micOffInSystem, 'system']] : []),
  [WORDS.micAllowed, 'allowed'], [WORDS.noMic, 'nomic'], [WORDS.cannotHear, 'cannotHear'],
]);
const noteOf = text => (!text ? null : FIXED_LINES.has(text) ? { code: FIXED_LINES.get(text) } : { text });

/**
 * @param {{ send: (text: string) => void, talkOpen: () => boolean, changed: () => void }} hooks
 *   send: the line to the lesson's chat as the student's own, marked heard (`chat.send(text, {heard: true})`);
 *   talkOpen: whether a talk is open now; changed: the page draws `view()` again.
 */
export function createMic({ send, talkOpen, changed }) {
  const forward = (url, init) => window.fetch(url, init); // read at call time: the page's channel wraps it
  const voice = createSpeakAloud({ fetch: forward, newAudioContext: newPlayerContext });
  let hearing = null; // the engine's answer, or null until asked
  let spoken = null; // the engine's answer about her voice, or null until asked
  let starting = false;
  let pollTimer = null;
  let engineNote = null;

  const current = () => micOf({ hearing, phase: talk.view().phase, note: noteOf(talk.view().note), starting });
  const talk = createHoldToTalk({
    mediaDevices: () => navigator.mediaDevices,
    newAudioContext: newSpeechContext,
    offered: () => talkOpen() && mayRecord(current()),
    fetch: forward,
    // The student's own line, in the chat as typed ones are; the heard words were shown by the control.
    // A line heard after the talk was ended is not sent: it would land beside the review, not in the lesson.
    sendLine: async text => {
      if (!talkOpen()) return { sent: false, reason: null };
      try { send(text); return { sent: true }; } catch { return { sent: false, reason: null }; }
    },
    cutOff: () => voice.stop(), // a new press of the microphone cuts her off
    now: () => Date.now(),
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: id => window.clearTimeout(id),
    win: window,
    doc: document,
    language: 'auto', // a learner speaks the language being learned: the hearing is told nothing
    knock: false, // a hold never begins a download
  });

  function poll() {
    clearTimeout(pollTimer);
    pollTimer = shouldPoll(current()) ? setTimeout(ask, POLL_MS) : null;
  }

  /** Ask the engine how she stands (hearing and her voice). Read only. */
  async function ask() {
    const [heard, voiced] = await Promise.all([talk.status(), voice.status()]);
    hearing = heard;
    spoken = voiced;
    starting = false;
    poll();
    changed();
  }

  /** The person's yes to "Download and turn on" (or "Turn on"): the one call that may begin a download. */
  async function start() {
    starting = true;
    changed();
    hearing = await talk.start();
    starting = false;
    poll();
    changed();
  }

  async function toggleSpeak() {
    if (loadPrefs()[SPEAK_PREF] === true) {
      savePrefs({ [SPEAK_PREF]: false });
      voice.stop();
      changed();
      return;
    }
    voice.prime(); // inside the click: the page lets sound run
    spoken = await voice.status();
    if (spoken.speaks) savePrefs({ [SPEAK_PREF]: true });
    changed();
  }

  /** Inside a click or a press of the page: if reading aloud is on, let her voice's sound run (a page lets sound start
   *  only from a gesture, and the switch may have been turned on in an earlier visit). */
  function primeIfOn() {
    if (switchedOn(loadPrefs(), spoken)) voice.prime();
  }

  /** Inside a click: say `lines` one after the other (a word, then its sentence). Nothing when the engine cannot read aloud. */
  async function sayNow(lines) {
    if (!spoken || !spoken.speaks) return;
    voice.prime();
    for (const line of lines) if (hasWords(line) && !(await voice.say(line)).spoken) return; // cut off by a newer line
  }

  /** A turn of the chat has ended: read it aloud iff voice.mjs says so. */
  function heardReply(text, info) {
    const on = switchedOn(loadPrefs(), spoken);
    if (!shouldSpeak({ on, talkOpen: talkOpen(), speaker: speakerOf(info) }) || !hasWords(text)) return;
    void voice.say(text);
  }

  // A clip the engine refused with its own reason: how she stands may have changed, so ask once more.
  talk.subscribe(() => {
    const note = noteOf(talk.view().note);
    const text = note && note.text ? note.text : null;
    if (text && text !== engineNote) ask();
    engineNote = text;
    changed();
  });
  voice.subscribe(changed);

  /** The press: the button by pointer, the space bar by key. Document-wide, so the page may redraw the button mid-hold. */
  function attach() {
    document.addEventListener('pointerdown', event => {
      const button = event.target.closest && event.target.closest('[data-hold="mic"]');
      if (!button || event.button !== 0) return;
      event.preventDefault();
      primeIfOn();
      talk.press('pointer');
    });
    for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => { talk.release('pointer'); });
    let keyHeld = false;
    document.addEventListener('keydown', event => {
      // The held bar repeats keydown: it must not scroll the page either.
      if (keyHeld && event.code === 'Space') { event.preventDefault(); return; }
      if (!isTalkKey(event) || !talk.offered()) return;
      event.preventDefault();
      keyHeld = true;
      primeIfOn();
      talk.press('key');
    });
    document.addEventListener('keyup', event => {
      if (event.code !== 'Space') return;
      keyHeld = false;
      talk.release('key');
    });
    // The hold's pointer may leave the window or the page: the control ends it itself (blur, hidden, unloaded).
  }

  return {
    attach,
    primeIfOn,
    /** A press of the button or the bar is held, or its clip is being heard: a talk is not to be ended yet. */
    busy: () => ['opening', 'listening', 'hearing'].includes(talk.view().phase),
    ask,
    start,
    toggleSpeak,
    heardReply,
    sayNow,
    hush: () => voice.stop(),
    /** Inside a click: System Settings → Microphone, through the desktop app (shown only when it said the switch is off). */
    openSettings: () => (sharedTalk.openMicrophoneSettings ? sharedTalk.openMicrophoneSettings(window) : Promise.resolve(false)),
    /** What the page draws: the microphone button and the read-aloud switch. */
    view() {
      const prefs = loadPrefs();
      return {
        mic: current(),
        speak: {
          on: switchedOn(prefs, spoken),
          speaking: voice.speaking(),
          // Why it is off when the engine says this Mac cannot read aloud; and whether the voice is the system's.
          can: Boolean(spoken && spoken.speaks),
          cannot: Boolean(spoken && spoken.speaks === false),
          failed: Boolean(spoken && spoken.failed),
          reason: spoken && spoken.reason ? spoken.reason : null,
          plain: Boolean(spoken && spoken.speaks && !spoken.natural),
        },
      };
    },
  };
}
