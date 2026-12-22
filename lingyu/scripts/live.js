// live.js — a LIVE (spoken) talk on the page: the ONE file that owns its socket, its microphone and its player.
// Whoever uses it says start / pause / resume / end and listens for the state; nothing else in the page touches those.
//
//   const talk = createLiveTalk({ language, scene, talkSession });
//   talk.subscribe(view => draw(view));   // view(): below
//   await talk.start();                   // inside the student's click: the page lets sound start only from a gesture
//   talk.pause(); talk.resume(); await talk.end();
//   talk.typed(who, text);                // only once the voice is gone: a typed line and her typed reply
//   await talk.again();                   // the voice is gone (`broken`) and the student wants it back: inside a click too
//   await liveOffer();                    // before any talk: can one be offered now ({ ok } or { ok: false, code })
//
// What it does: asks the engine whether a voice service can be used (`GET /api/live`) and for a short-lived grant
// (`POST /api/live/token`); begins the talk at the door in live mode (the door answers the lesson in words); opens it in the engine, which
// says who Ling is and gives her her tools (live-seat.mjs, with the lesson as the text of its place); opens the service's
// socket at the address the engine gave, sends live.mjs's setup frame,
// then sends the microphone as 16 kHz mono PCM in pieces of about 100 ms. Her voice is played as it arrives, each piece
// scheduled where the last one ends; when the student speaks over her, playing stops (SHE IS CUT OFF, below).
//
// WHO HOLDS WHAT. One Ling: who she is, her memory and her tools are the engine's. A tool of the lesson (the board, the lesson's own turns) is
// answered here; every other name she calls goes to the engine (called, below). What she says and hears is kept twice, in the same words:
// in the chat as rows (the seat), and in the lesson's record at the door (THE RECORD).
// HER TEXT SIDE. The engine's text model works beside the talk: what it keeps, finds or corrects reaches this page as `state` items, and a
// line typed in the chat as `typed`. Small things go into her context unasked, important ones are said at a quiet moment, and typing never
// ends the talk: she says the answer is in the chat ("her text side", below).
//
// THE RECORD. Every finished line goes to the door with `heard` (door.js), in the order it was spoken: never through the
// chat, never through a model. Every heard line of hers goes there, whatever she was told or called before it (the phone's live_talk.dart `_hand` is the other half of this rule). Her line is the service's text of what she said. The student's line is what THIS MAC
// heard of the sound of that turn (`POST /api/stt`, language auto; the sound is kept in memory only and dropped once
// heard), source `device`. Apple's on-device recognition repairs grammar, so neither this line nor the caption may show
// a mistake: core/records.mjs isVerbatim is the one place that says so (D5), and this file only names where words came
// from. When this Mac cannot hear (the engine says so, or the hearing fails) the line is the
// service's caption, source `vendor`, and the talk goes on: a clip is sent only after the engine said it can hear, so
// nothing is ever downloaded from here. A turn with no words makes no line.
// THE VERBATIM RECORD (D11). When the student agreed (`verbatim`: the page's consent line), the sound of each turn is first
// sent to the engine to be written down word for word by Linggen Cloud (`POST /api/stt` with `verbatim: true`); the line
// then carries source `cloud_verbatim`, the one recogniser whose words may show a mistake. A refusal or a failure leaves the
// line as above, and a refusal that will not change this talk (no account, no subscription, the allowance spent) stops the
// asking for the rest of it.
//
// Frames are made and read only through live.mjs: no provider's name or field is in this file (tests/live.test.mjs).
// The grant's address carries the token: it is used once, to open a socket, and is never kept, logged or shown.
// THE LESSON'S TERMS. When Linggen Cloud pays, the grant also names the lesson's cap (`max_minutes`); live.mjs `grantOf`
// reads it and the engine's and site's refusals (not_subscribed, with the trial's limit; lessons_used, daily_cap,
// slow_down). No count of lessons is read or shown. The site cannot cut a socket, so THIS file keeps the clock: a notice a minute
// before the cap (`time_warning`), and at the cap the notice `time_up`, which the page answers by ending the lesson (its
// own End, so the after-class review starts). The clock starts at the first grant that connected and is not restarted by
// a reconnect; it stops when the voice is gone or the talk ends. No cap named: no clock.
// Every state and every failure is a CODE (STATES, and `code` below); the words are the page's labels.
import { setupFrame, setupWaitsForGreeting, sessionAsk, openingFrames, micFrame, micEndFrames, nudgeFrames, cutFrames, forgetFrames, saysStart, heardOf, onlyListening, isHerEcho, voiceStart, voiceOf, voiceUnsettle, UNSETTLED_OPENING, UNSETTLED_AFTER_CHANGE, pageStopsHer, TURN_UNHEARD_MS, TURN_VERDICT_MS, cardAnsweredBy, SOUND_LATE_MS, wrapUpFrames, wrapUpAfterMs, meaningOf, hasDialect, noUsage, addUsage, grantOf, GRANT_REFUSALS, refusalCode, lessonClock, cloudOf, HEARING_CLOUD, toolFrames, typedFrames, stopFrames, changeFrames, canChange, toolsInTalk, callOutput, noteFrames, lateNote, dropsSoon, DROPS_SOON_MOST, asideFrames, stateText, QUESTION_SECTION, rowsText, languageOfCaption, AUTO_LANGUAGE, PAGE_TOOLS, NEXT_UNIT, WRITE_BOARD, START_LESSON, LESSON_OVER, PLAY_RECORDING, listenAfter, callPlays, declinesListening, sayFrames } from './live.mjs';
import { createSeat, OPEN_CODES } from './live-seat.mjs';
import * as boardRules from './board.mjs';
import * as door from './door.js';
import { newSpeechContext, toSpeechSamples, encodeWav, toBase64, SPEECH_RATE, MAX_SPEECH_SECONDS, HEAR_BUDGET_MS } from '/shared/hold-to-talk.js';
// Read off the module, not imported by name: an engine older than these names leaves them undefined instead of
// failing the whole page (mic.js reads openMicrophoneSettings the same way).
import * as sharedTalk from '/shared/hold-to-talk.js';

// The engine addresses this file asks (the five of a talk are live-seat.mjs's), and nothing else (tests/skill.test.mjs holds the page to them).
const ROUTES = Object.freeze({ live: '/api/live', grant: '/api/live/token', hearing: '/api/stt' });

// The closed set of states.
//   idle          not started, or a start that failed before a talk was begun (`code` says why)
//   starting      asking the engine, opening the microphone, beginning the talk, opening the socket
//   live          talking: the microphone is sent
//   paused        the talk is open, nothing is sent; `code` says why when it was not the student (PAUSED_BY)
//   reconnecting  the voice or the engine's talk was lost and is opened again (comeBack: the one way back)
//   broken        the talk is open but the voice is gone (`code` says why); the student may end it, go on typing, or ask for it again
//   ending        the socket and microphone are closed; lines still being heard are waited for, then End
//   ended         End answered (`ended`: its reply)
export const STATES = Object.freeze(['idle', 'starting', 'live', 'paused', 'reconnecting', 'broken', 'ending', 'ended']);
// What she is busy with while nothing of hers is heard (the view's `busy`, or null): a closed set, decided in busyNow.
export const BUSY = Object.freeze({ thinking: 'thinking', working: 'working' });

const PIECE_MS = 100; // one microphone piece
const CONNECT_MS = 8000; // the first socket must be set up within this
const RECONNECT_MS = 4000; // a dropped socket must be back within this, or the talk is `broken`
const LEAD_S = 0.05; // a piece of her voice that starts a run is scheduled this far ahead
const HELD_MS = 15000; // the student's sound kept while she plays, until the service says where in it they began (1 to 7 s late, measured)
const OVERLAP_MS = 3000; // the same for a service that does not say where
const MAX_TURN_MS = MAX_SPEECH_SECONDS * 1000; // the longest turn sent to be heard (the hearing's own limit)
// WHAT ENDED THE ENGINE'S TALK (its own words, live-engine-cases.json), and what the page does then. A reason it does not know is a failure.
//   wait    paused: the student's one tap goes on
//   again   it goes on by itself when the student was in the middle of a lesson; paused, it stays so and the tap opens it again
//   closed  the same chat is open on another page: the voice stays closed here
//   failed  one line and a button
const ENDINGS = Object.freeze({
  stopped: { then: 'wait', code: 'stopped_in_chat' },
  engine_restart: { then: 'again' },
  page_gone: { then: 'again' },
  opened_again: { then: 'closed', code: 'opened_elsewhere' },
  failed: { then: 'failed', code: 'talk_failed' },
  ended: { then: 'failed', code: 'talk_failed' },
});
export const ENDED_REASONS = Object.freeze(Object.keys(ENDINGS));
// A talk paused by something else than the student's own button says why.
// `listening`: the unit's recording plays (the listening step): the microphone is off so the voice does not hear it.
export const PAUSED_BY = Object.freeze(['stopped_in_chat', 'sound_here', 'was_away', 'talk_busy', 'listening']);
const AGAIN_WITHIN_MS = 600000; // a Mac that slept longer than this does not open its microphone by itself
const BACK_WITHIN_MS = 30000; // an engine that is away (it restarts) is asked again for this long
const BACK_EVERY_MS = 1500;
const QUIET_MS = 600; // nobody has spoken for this long: what came late is told
const QUIET_EVERY_MS = 200;
const RETRIES = ['offline', 'busy']; // a refusal of Heard worth one more try
// The header a call names its wait in. The engine's channel decides it (shared/channel.js BUDGET_HEADER, which
// hold-to-talk.js repeats and a test of the engine holds equal); the shared file does not export it, and declares its own copy: this one is named apart so a relay that inlines both pages does not see it twice.
const HEARING_BUDGET_HEADER = 'X-Linggen-Budget-Ms';
// What the engine says would make it hear when it does not: only these two mean "the model is here, wait for it".
const WAKEABLE = Object.freeze(['retry', 'working']);
const WAKE_EVERY_MS = 3000;
const WAKE_TRIES = 30; // a model loads in well under this
// A caption piece of hers that arrives this long after her turn was over is not a late piece of that turn: it is
// the start of her next reply (the service can send those words before the caption of the student's turn they answer).
const TRAILING_MS = 1000;
// The microphone, as the student is shown it: how loud the last piece was, and whether nothing has been heard at all.
const SPEECH_PEAK = 0.03; // a piece this loud is somebody speaking (a dead or virtual device stays at or near zero)
const SILENT_AFTER_MS = 7000; // this long live, her voice not playing, and never a sound: say so
const LEVEL_FALL = 0.75; // the level falls back by this each piece, so the bar does not flicker
// A MISSED ANSWER: the service took the student's turn and began no reply (measured: 1 in 80 turns; her first sound
// comes at most 3.5 s after it). After this long she is asked once to answer; after the second wait the student is told.
const NUDGE_AFTER_MS = 5000;
const NOTICE_AFTER_MS = 6000;
// Once the service took the turn that stopped her, its caption (0.1 to 0.3 s later, measured) says whether the student only listens.
// Her new reply waits for it, at most this long.
const CAPTION_WAIT_MS = 1000;
const PACE_FROM_MS = 3000; // a reply shorter than this says nothing of how fast she speaks
// Characters a ms she may speak at, when no whole reply of hers was measured yet: fast, so the error is to the side of more played (what
// her own voice come back can repeat: breakOff). A guess, not measured: about 15 a second, quick English. The phone's: live_talk.dart _fastPace.
const FAST_PACE = 0.015;
// What the turn that stopped her was (decide): her own voice come back, only listening ("yes", "嗯"), no turn at all (the service took it
// back or said nothing within its wait), or a turn of theirs to answer. The phone's: live_talk.dart _Verdict.
const VERDICT = Object.freeze({ herEcho: 'her_echo', listening: 'listening', noTurn: 'no_turn', theirTurn: 'their_turn' });
const HERS = Object.freeze(['ling_starts', 'ling_item', 'ling_text', 'ling_audio', 'tool_call', 'turn_over']); // the events a reply of hers is made of
// Linggen Cloud's verbatim record: the source a line carries (core/records.mjs LINE_SOURCES; the engine's `source` answer
// says the same word, stt.rs VERBATIM_SOURCE), the engine's fixed `why` words that will not change within a talk, and how
// many failures in a row (a hiccup is not a refusal) stop the asking.
const VERBATIM = 'cloud_verbatim';
const VERBATIM_REFUSED_FOR_GOOD = Object.freeze(['signed_out', 'not_subscribed', 'cap_reached']);
const VERBATIM_MISSES_ALLOWED = 2;

const tidy = text => String(text || '').replace(/\s+/g, ' ').trim();
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const isCode = x => typeof x === 'string' && /^[a-z_]{1,40}$/.test(x);

function browserDeps() {
  return {
    fetch: (url, init) => window.fetch(url, init), // read at call time: the page's channel wraps it
    now: () => performance.now(),
    wall: () => Date.now(), // goes on while the Mac sleeps
    openSocket: address => new WebSocket(address),
    mediaDevices: () => navigator.mediaDevices,
    // Inside the desktop app, after a refusal: whether macOS has the microphone off (the engine's shared file asks the app).
    micOffInSystem: () => (sharedTalk.micOffInSystem ? sharedTalk.micOffInSystem(window) : Promise.resolve(false)),
    newSpeechContext,
    newPlayerContext: () => new (window.AudioContext || window.webkitAudioContext)(),
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: id => window.clearTimeout(id),
    // The talk's one log line kind: facts of its sound and timing (never words, never the address), for the page's console.
    log: line => console.info('[lingyu live] ' + line),
    openClip: file => openClip(file, (url, init) => window.fetch(url, init)),
  };
}

// THE UNIT'S RECORDING (the listening step), `file` a skill path (audio/<ladder>/<unit>.mp3) the engine serves beside this page, from the
// skill's folder or its fetched copy (asset packs). Its bytes come through the page's fetch (the channel the page is served over) and play
// from a blob, so no range request is needed. Null when the bytes cannot be had. `play()` answers false when the browser refused to start
// it without a click (the page then shows Play); `ended` is called once, when it played to its end.
async function openClip(file, fetchIn) {
  const url = new URL('../' + file, document.baseURI).href;
  const init = { cache: 'force-cache' };
  let blob;
  try {
    const reply = await fetchIn(url, init);
    if (!reply.ok) return null;
    blob = await reply.blob();
  } catch { return null; }
  const src = URL.createObjectURL(blob);
  const audio = new Audio(src);
  const clip = {
    ended: () => undefined,
    play: () => audio.play().then(() => true, () => false),
    stop() { audio.pause(); audio.removeAttribute('src'); URL.revokeObjectURL(src); },
  };
  audio.onended = () => clip.ended();
  return clip;
}

// Every failure CODE this file itself can report in `code` or `notice` (a refusal of the door's Begin or End passes the
// door's own code on; those are the page's `state.<code>` labels). `no_key` and `not_owner` are the engine's (GET
// /api/live); the grant's refusals (live.mjs GRANT_REFUSALS) and the lesson clock's two notices come from the lesson's
// terms (above). The page has a label for each (tests/live-page.test.mjs holds the list to this file's code).
export const CODES = Object.freeze(['no_key', 'not_owner', 'no_provider', 'no_mic', 'mic_blocked', 'mic_off_in_system', 'error', 'grant_failed', 'no_connection', 'setup_refused', 'reconnect_failed', 'service_refused', 'mic_lost', 'no_answer', 'not_subscribed', 'trial_used', 'trial_lesson_used', 'lessons_used', 'daily_cap', 'slow_down', 'time_warning', 'time_up', 'engine_old', 'talk_busy', 'engine_away', 'talk_failed', 'opened_elsewhere', 'stopped_in_chat', 'sound_here', 'was_away', 'listening']);

// The one way to the engine's live addresses: `{ status, body }`, or null when it could not be reached.
async function askEngine(deps, method, route, body, headers = {}) {
  try {
    const init = body === undefined ? { method, headers } : { method, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) };
    const reply = await deps.fetch(route, init);
    return { status: reply.status, body: await reply.json().catch(() => ({})) };
  } catch {
    return null;
  }
}
// Its answer when it said yes (2xx), else null.
const yes = reply => (reply && reply.status >= 200 && reply.status < 300 ? reply.body : null);

/** Whether a live talk can be offered now: `{ ok: true, voice, hearing }`, or `{ ok: false, code }` (no_key, not_owner, no_provider).
 *  `voice` and `hearing` are the names (`{ en, zh }`, live.mjs) of the service the engine chose for the voice and of the
 *  one that writes each turn down: what the consent label tells the student before any sound is sent.
 *  A read only: it starts nothing. `start()` asks again, so an answer that went stale is caught there. */
export async function liveOffer(overrides = {}) {
  const deps = { ...browserDeps(), ...overrides };
  const chosen = providerFrom(yes(await askEngine(deps, 'GET', ROUTES.live)));
  return chosen.provider ? { ok: true, voice: cloudOf(chosen.provider), hearing: HEARING_CLOUD } : { ok: false, code: chosen.code };
}

// The provider the ENGINE puts first among those it says can be used now and live.mjs has a dialect for, or the
// engine's code why none can. `GET /api/live` answers `{ providers: [{ id, ready, why? }] }` in the engine's order of
// preference (`why` is its code when not ready). The order is the engine's alone: this walks the reply, never a list
// of the skill's (tests/live.test.mjs holds that).
function providerFrom(reply) {
  const listed = reply && Array.isArray(reply.providers) ? reply.providers : [];
  for (const entry of listed) {
    if (entry && entry.ready === true && hasDialect(entry.id)) return { provider: entry.id };
  }
  const refused = listed.find(p => p && isCode(p.why));
  const why = refused ? refusalCode(refused.why, refused.limit) : null;
  return { code: why || 'no_provider' };
}

// ---- her voice ---------------------------------------------------------------------------------------------------
// Each piece starts where the last one ends, so a run of pieces plays with no gap; a cut stops them all at once.
// `play` answers how long the piece is, in ms; `leftMs` how much has not been played yet.
// `quiet()` is called when the last piece has played out, so the view's `speaking` turns false then, not at the next frame.
function createPlayer(newContext, quiet = () => undefined) {
  let ctx = null;
  let next = 0;
  const sources = new Set();
  const context = () => (ctx || (ctx = newContext()));
  return {
    prime() { void context().resume().catch(() => undefined); },
    play(samples, rate) {
      if (!samples.length) return 0;
      const c = context();
      const buffer = c.createBuffer(1, samples.length, rate);
      buffer.getChannelData(0).set(samples);
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.connect(c.destination);
      const when = Math.max(next, c.currentTime + LEAD_S);
      source.start(when);
      next = when + buffer.duration;
      sources.add(source);
      source.onended = () => { sources.delete(source); if (!sources.size) quiet(); };
      return buffer.duration * 1000;
    },
    cut() {
      for (const source of sources) { try { source.stop(); } catch { /* already over */ } }
      sources.clear();
      next = 0;
    },
    playing: () => Boolean(ctx) && sources.size > 0 && next > ctx.currentTime,
    leftMs() { return this.playing() ? (next - ctx.currentTime) * 1000 : 0; },
    close() {
      this.cut();
      if (ctx) void ctx.close().catch(() => undefined);
      ctx = null;
    },
  };
}

// ---- the microphone ------------------------------------------------------------------------------------------------
// Opened once per talk; `onPiece` gets 16 kHz samples every PIECE_MS. Throws a code.
// `deviceId`: the microphone the student chose (null: the browser's own default). A chosen one that is gone (a phone
// that was disconnected) falls back to the default. `onLost`: the device went away while it was open.
async function openMicrophone(deps, onPiece, { deviceId = null, onLost = () => undefined } = {}) {
  const devices = deps.mediaDevices();
  if (!devices || !devices.getUserMedia) throw new Error('no_mic');
  const ctx = deps.newSpeechContext();
  const wanted = id => ({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(id ? { deviceId: { exact: id } } : {}) } });
  let stream;
  try {
    await ctx.ready();
    await ctx.resume();
    try {
      stream = await devices.getUserMedia(wanted(deviceId));
    } catch (e) {
      if (!deviceId || (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'))) throw e;
      stream = await devices.getUserMedia(wanted(null)); // the chosen one is not there: the default
    }
  } catch (e) {
    void ctx.suspend().catch(() => undefined);
    const name = e && e.name;
    if (name !== 'NotAllowedError' && name !== 'SecurityError') throw new Error('no_mic');
    // Refused: macOS's own switch, when the desktop app says so (it offers System Settings), else this page's.
    const offInSystem = deps.micOffInSystem ? await deps.micOffInSystem().catch(() => false) : false;
    throw new Error(offInSystem ? 'mic_off_in_system' : 'mic_blocked');
  }
  const source = ctx.createMediaStreamSource(stream);
  const tap = ctx.createTap();
  const size = Math.round((ctx.sampleRate * PIECE_MS) / 1000);
  let piece = new Float32Array(size);
  let at = 0;
  tap.port.onmessage = event => {
    const block = event.data;
    for (let i = 0; i < block.length; i++) {
      piece[at++] = block[i];
      if (at === size) {
        onPiece(toSpeechSamples(piece, ctx.sampleRate));
        piece = new Float32Array(size);
        at = 0;
      }
    }
  };
  source.connect(tap);
  tap.connect(ctx.destination);
  const track = stream.getAudioTracks()[0];
  let closed = false;
  if (track) track.onended = () => { if (!closed) onLost(); }; // unplugged, or a phone that stopped being a microphone
  return {
    id: track && track.getSettings ? track.getSettings().deviceId || '' : '',
    // The name the browser gives the device it opened ("MacBook Pro Microphone"): shown, so the student sees which
    // one is listening (a browser may be set to another than the one they speak into).
    label: (stream.getAudioTracks()[0] || {}).label || '',
    mute(on) { for (const track of stream.getTracks()) track.enabled = !on; },
    close() {
      closed = true;
      tap.port.onmessage = null;
      source.disconnect();
      tap.disconnect();
      for (const track of stream.getTracks()) track.stop();
      void ctx.suspend().catch(() => undefined);
    },
  };
}

// A piece of her voice: base64 of 16-bit little-endian PCM -> samples.
function voiceSamples(base64) {
  const binary = atob(base64);
  const samples = new Float32Array(binary.length >> 1);
  for (let i = 0; i < samples.length; i++) {
    const v = binary.charCodeAt(2 * i) | (binary.charCodeAt(2 * i + 1) << 8);
    samples[i] = (v >= 0x8000 ? v - 0x10000 : v) / 0x8000;
  }
  return samples;
}

// 16 kHz samples -> base64 of 16-bit little-endian PCM (the WAV encoder's data, without its 44-byte header).
const pcmBase64 = samples => toBase64(encodeWav(samples).subarray(44));

function joined(pieces) {
  const out = new Float32Array(pieces.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pieces) { out.set(p, at); at += p.length; }
  return out;
}

// Keep the newest `ms` of a list of pieces (whole pieces: never less).
function newest(pieces, ms, rate = SPEECH_RATE) {
  const want = (rate * ms) / 1000;
  let total = 0;
  let i = pieces.length;
  while (i > 0 && total < want) total += pieces[--i].length;
  return pieces.slice(i);
}

// The sound of the student's turn, from its first word until her reply to it begins. While she plays only the newest `heldMs` is kept;
// when the service says the student began, what came before is dropped, and from then on everything is kept. The phone's copy:
// live_hear.dart TurnSound.
function createTurnSound() {
  let pieces = [];
  let begun = false;
  let taken = false;
  return {
    add(samples, herVoice, heldMs) { pieces = newest(pieces.concat([samples]), herVoice && !begun ? heldMs : MAX_TURN_MS); },
    // The student began this long ago. A second beginning inside one turn (they went on before she answered) changes nothing.
    begins(agoMs) {
      if (begun) return;
      begun = true;
      pieces = newest(pieces, agoMs);
    },
    isTaken() { taken = true; },
    withdrawn() { if (!taken) begun = false; },
    take() {
      const out = pieces;
      pieces = [];
      begun = false;
      taken = false;
      return out;
    },
  };
}

// ---- the talk ------------------------------------------------------------------------------------------------------
/**
 * @param {{ language: string, scene: string, talkSession: string, microphoneId?: string|null, verbatim?: boolean, settled?: object }} lesson
 *   what Begin is given (`settled`: what the student settled and the limit, setup.mjs beginTerms, passed on as it is); `verbatim`: the student agreed that each turn's sound goes to Linggen Cloud to be written down
 * @param {object} [overrides]  for a test: any of browserDeps()'s parts
 */
export function createLiveTalk({ language, scene, talkSession, microphoneId = null, verbatim = false, settled = {} }, overrides = {}) {
  const deps = { ...browserDeps(), ...overrides };
  const player = createPlayer(deps.newPlayerContext, () => emit());
  const listeners = new Set();

  let state = 'idle';
  let code = null; // why the state is what it is, when it is a failure
  let notice = null; // a passing code that changes no state (the service refused a frame)
  let talk = null; // the talk's id, from Begin
  let provider = null;
  let voiceModel = null; // the `model` string of the newest grant, as the engine gave it: shown as data (the view), never read
  let tools = []; // the lesson's own tools, from Begin (or Resume)
  let board = boardRules.clean(); // what she wrote on the blackboard (board.mjs)
  let calls = []; // her tool calls of the reply being made (`called`), answered when it is over
  let next = null; // the unit the lesson can go on to (live.mjs nextUnit), from Begin, Resume or Part
  let onTo = null; // that unit, once she went on to it: the board's heading
  let closing = null; // she was asked to close the lesson: `asked`, then `now` while the reply that closes it is made
  let part = null; // what the talk turned into, for the page to look again; null: as it began
  let turning = null; // she asked for the talk to go on as this (`lesson` | `free_talk`), done when her reply is over
  let lesson = null; // the lesson in words, from Begin, Resume or Part: the engine is given it as the text of its place
  let listening = null; // the listening step, from Begin, Resume or Part (live.mjs listeningOf): today's clip, her words and lines; null: none
  let listenDue = null; // the clip her call asked for, played once her calls are answered
  let playing = null; // the clip playing now: { clip, sound, blocked }
  const freshListen = () => ({ played: false, declined: false, taught: false, teaches: false }); // `teaches`: the pattern was written in the reply being made
  let listenTold = freshListen(); // where the unit she is at stands with its recording (live.mjs listenAfter)
  let theirs = ''; // what the student said in the turn she is answering, until her reply to it is over
  let theirTurns = 0; // turns of theirs heard in this talk
  let handle = null; // the newest handle the service gave
  let hearing = null; // 'device' when this Mac hears the student's turns, else 'vendor'
  let verbatimOn = verbatim; // whether the turns' sound is still sent to be written down word for word
  let verbatimMisses = 0; // failures in a row
  let microphone = null;
  let socket = null; // the current socket, once set up
  let ended = null; // End's reply
  let reconnects = 0;
  let soonDrops = 0; // lines remade that died at once, in a row (live.mjs dropsSoon)
  let remadeAt = null; // when the line that is open was remade; null: it was not
  let usage = noUsage(); // what the service counted for this talk, over every connection it took: only added to
  let terms = { maxMinutes: null }; // the newest grant's lesson terms, as live.mjs grantOf read them
  let clock = null; // the lesson's warning and end timers, once the first connection is up and the grant named a cap
  let agreedMinutes = null; // the lesson's length as Begin settled it (its aim's minutes), or null
  let wrapTimer = null; // asks her to close the lesson near that length
  let wrapOwed = false; // its moment came while the talk was not live (a pause, a reconnect): sent once when it is live again

  // THE TURNS. A student line is the student's turn: the caption pieces that arrive until her reply to it is over (the
  // caption may come late, while she already speaks), with the sound they made before she began. Her line is her
  // reply: her text, including pieces that arrive after the service said her turn was over, until the student's next
  // turn begins. So the lines go out in the order they were spoken: the student's turn, then her reply to it.
  //   student  { text, sound }  sound: frozen when her reply begins (null until then: the live buffer is theirs)
  //   ling     { text, started, done, voice, rate, spokenMs, allCame, heard, awaits }  voice: the samples of her reply as they came; heard: null, or
  //            what the student heard of it, when her voice was stopped before its end (then that is her line, never the whole text)
  //            allCame: nothing of it is being made now (it is done, or goes on when her tool is answered)
  //            awaits: the caption of the turn it answers has not come yet (a short reply is over before it: measured)
  //            question: it asks a question of her text side's (HER TEXT SIDE, below): asked only when it was heard whole
  const noReply = started => ({ text: '', started, done: false, voice: [], rate: 0, spokenMs: 0, allCame: false, heard: null, awaits: false, question: null, items: [] }); // `items`: its parts in the talk the service keeps, since her last call
  let uncaptioned = false; // the service took the student's turn and its caption has not come yet
  let student = { text: '', sound: null };
  let answerAtCaption = false; // her call answers a card before their caption came: the caption closes their turn (keepTheirAnswer)
  let ling = noReply(false);
  const sound = createTurnSound();
  let sentMs = 0; // how much of the microphone this connection was sent: the service counts where a turn began in it
  const captions = { ling: '', student: '' };

  // Lines go to the door one after the other, in the order they were closed (spoken), however long each takes to hear.
  let writing = Promise.resolve();
  let waiting = 0;
  let written = 0;
  let lost = 0;
  let micLabel = '';
  let micId = '';
  let level = 0; // the microphone's level now, 0..1 (the bar reads it; it is not part of the view: it changes ten times a second)
  let micHeard = false;
  let micSilent = false;
  let quietMs = 0;

  function view() {
    return { state, code, notice, talk, listening: playing && { title: playing.clip.title, credit: playing.clip.credit, blocked: playing.blocked }, captions: { ...captions }, speaking: player.playing(), hearing, model: voiceModel, lines: written, waiting, lost, reconnects, usage: { ...usage }, ended, board: board.slice(), onTo: onTo && { band: onTo.band, number: onTo.number, total: onTo.total, point: onTo.point }, part, asks: asking.size > 0, busy: busyNow(), voice: holdsTurn(), session: seat.session(), turns: provider !== null && canChange(provider), mic: { id: micId, label: micLabel, silent: micSilent }, maxMinutes: terms.maxMinutes };
  }
  let shownBusy = null; // the `busy` the page was last shown
  const emit = () => {
    const now = view();
    shownBusy = now.busy;
    for (const fn of listeners) fn(now);
  };
  // For a frame that changes nothing else shown: the page hears of it only when her being busy changed.
  const busyMayHaveChanged = () => { if (busyNow() !== shownBusy) emit(); };
  const become = (next, why = null) => { state = next; code = why; if (next === 'live') payWrapUp(); emit(); };

  // The voice's words, from Begin, Resume or Part.
  function takeWords(reply) {
    lesson = reply.instruction;
    tools = reply.tools || [];
    next = reply.next_unit || null;
    listening = reply.listening || null;
  }

  const ask = (method, route, body, headers) => askEngine(deps, method, route, body, headers);
  const engine = async (method, route, body) => yes(await ask(method, route, body));
  const seat = createSeat({ ask: (method, route, body) => ask(method, route, body), session: talkSession, setTimer: deps.setTimer, wall: deps.wall, onEvent: onSeatEvent, onEnded: onSeatEnded });

  // ---- the lines -----------------------------------------------------------------------------------------------------
  async function hand(line) {
    for (let tries = 0; tries < 2; tries++) {
      const reply = await door.heard({ talk, who: line.who, text: line.text, src: line.src });
      if (reply.ok) { written++; return; }
      if (!RETRIES.includes(reply.refused && reply.refused[0] && reply.refused[0].why)) break;
    }
    lost++;
  }

  // A finished line, in both places in the same words. `inChat` false: the chat has it already (it was typed there).
  function queue(lineOrPromise, inChat = true) {
    waiting++;
    emit();
    writing = writing.then(async () => {
      const line = await lineOrPromise;
      if (line && inChat) seat.say({ who: line.who === 'ling' ? 'ling' : 'person', text: line.text, asks: line.asks });
      if (line) await hand(line); // every heard line: the phone's live_talk.dart `_hand` hands every line too (one rule, two pages)
      waiting--;
      emit();
    });
  }

  // The student's turn as Linggen Cloud wrote it down word for word, or null (not asked, refused, failed, or nothing said).
  async function writtenDown(pieces, language) {
    if (!verbatimOn) return null;
    const reply = await ask('POST', ROUTES.hearing, { wav_b64: toBase64(encodeWav(joined(pieces))), language, verbatim: true }, { [HEARING_BUDGET_HEADER]: String(HEAR_BUDGET_MS) });
    const text = reply && reply.status === 200 && reply.body.source === VERBATIM ? tidy(reply.body.text) : '';
    if (text) { verbatimMisses = 0; return { who: 'student', text, src: VERBATIM }; }
    if (reply && reply.status === 200) return null; // the sound held no words: nothing went wrong
    verbatimMisses++;
    const why = reply && reply.status === 503 ? reply.body.why : null;
    if (VERBATIM_REFUSED_FOR_GOOD.includes(why) || verbatimMisses >= VERBATIM_MISSES_ALLOWED) { verbatimOn = false; emit(); }
    return null;
  }

  // The student's turn: as Linggen Cloud wrote it down when it did, else as this Mac heard it, else the service's caption.
  async function heardLine(caption, pieces) {
    const vendor = { who: 'student', text: caption, src: 'vendor' };
    if (!pieces.length) return vendor; // no sound of the turn kept: nothing to hear
    const language = languageOfCaption(caption);
    const exact = await writtenDown(pieces, language);
    if (exact) return exact;
    if (hearing !== 'device') return vendor;
    const reply = await ask('POST', ROUTES.hearing, { wav_b64: toBase64(encodeWav(joined(pieces))), language }, { [HEARING_BUDGET_HEADER]: String(HEAR_BUDGET_MS) });
    // It cannot hear now: stop asking. Unless only this language is not ready yet: this line is the service's.
    if (reply && reply.status === 503 && language === AUTO_LANGUAGE) { hearing = 'vendor'; emit(); }
    const text = reply && reply.status === 200 ? tidy(reply.body.text) : '';
    return text ? { who: 'student', text, src: 'device' } : vendor;
  }

  // Whether this Mac hears now and, when it does not, what would change that — the engine's own word (`next`):
  //   retry / working  the hearing model is on this Mac, not loaded yet (an engine that just started) or loading
  //   download / never it is not on this Mac, or hearing is off: nothing here may change that
  // An answer that could not be had or read is `never`: nothing is woken on a guess.
  async function hearingNow() {
    const asked = await engine('GET', ROUTES.hearing);
    if (asked && asked.hears === true) return { hears: true, next: null };
    return { hears: false, next: asked && typeof asked.next === 'string' ? asked.next : 'never' };
  }

  // The model is on this Mac but asleep: wake it (the knock: a request with no clip begins the load and hears nothing),
  // then ask again until it hears; from then on the student's lines are this Mac's. A model that is NOT on this Mac
  // is never fetched from here — a download needs the person's own yes, on the hold-to-talk button.
  async function wakeHearing(next) {
    if (next === 'retry') await ask('POST', ROUTES.hearing, {});
    for (let tries = 0; tries < WAKE_TRIES; tries++) {
      await new Promise(done => deps.setTimer(done, WAKE_EVERY_MS));
      if (state !== 'starting' && state !== 'live' && state !== 'paused' && state !== 'reconnecting') return;
      const now = await hearingNow();
      if (now.hears) { hearing = 'device'; emit(); return; }
      if (!WAKEABLE.includes(now.next)) return;
    }
  }

  function closeLing() {
    const text = ling.heard === null ? tidy(ling.text) : ling.heard;
    const { question } = ling;
    // Heard whole: all of it came, it was not cut, and it said something (heardOf decided `heard` when her voice was stopped).
    const whole = ling.heard === null && ling.done && ling.allCame && Boolean(tidy(ling.text));
    const heardSome = ling.heard === null ? Boolean(tidy(ling.text)) : Boolean(ling.heard);
    ling = noReply(false);
    if (question) questionEnded(question, whole, heardSome);
    // Her line that asked a question, heard at all, says so: the engine takes her spoken answer to its card only with their words after
    // this line (live-engine-cases.json asks_a_card), and it rides the same queue as theirs, so it is kept before them.
    // Marked here; whether the line asked the card is decided once, by the engine (rows.rs Line::asked_card: it puts a question).
    const asks = question && heardSome ? question.id : undefined;
    if (text) queue({ who: 'ling', text, asks });
  }

  function closeStudent() {
    answerAtCaption = false; // their turn is closed: no caption is waited for to close it
    const caption = tidy(student.text);
    const pieces = student.sound || sound.take();
    student = { text: '', sound: null };
    if (caption) queue(heardLine(caption, pieces)); // no words, no line; the sound is dropped either way
  }

  // Her reply begins: the student's turn before it is over, so its sound is set aside for hearing.
  let replies = 0; // how many replies of hers began in this talk (whenQuiet)
  function lingBegins() {
    replies++;
    if (ling.started) closeLing(); // she speaks again with no student turn between
    ling = noReply(true);
    ling.awaits = uncaptioned;
    ling.question = questionOut;
    questionOut = null;
    replyAsked = false;
    if (closing === 'asked') closing = 'now';
    student.sound = sound.take();
    captions.ling = '';
  }

  // Her reply is over (`whole`: she made all of it). The student's turn it answered is now whole.
  function lingOver(whole) {
    if (!ling.started || ling.done) return; // a late second signal of the same reply
    ling.done = true;
    if (whole) ling.allCame = true;
    ling.overAt = deps.now();
    if (whole && ling.spokenMs >= PACE_FROM_MS) pace = tidy(ling.text).length / ling.spokenMs;
    if (!ling.awaits) closeStudent(); // else its caption closes it
    closeWhenHeard(ling);
  }

  // Her line is whole once it was played to its end and no late piece of it can come: it is kept then, not only when the student speaks
  // next, so the chat and the lesson have it when somebody looks there.
  function closeWhenHeard(line) {
    deps.setTimer(() => {
      if (ling !== line || state === 'ending' || state === 'ended') return;
      if (player.playing() || ling.awaits || broken || deps.now() - ling.overAt <= TRAILING_MS) closeWhenHeard(line);
      else closeLing();
    }, TRAILING_MS / 2);
  }

  // At the end, or when the voice is gone: the student's turn, then her reply to it.
  function closeAll() {
    closeStudent();
    closeLing();
  }

  // ---- she is cut off ------------------------------------------------------------------------------------------------
  // The student spoke over her, so her voice stops, seconds of it unplayed. What they said decides what becomes of those:
  //   only listening ("yes", "嗯", "okay": live.mjs isListening), or no turn at all (turn_withdrawn, or nothing within the wait: "they
  //       speak over her") — never while a question on their screen she was heard asking is open (live.mjs onlyListening, cardAsked):
  //       then "yes" may answer it, and is a turn — or her own voice come back (its words are her line's: live.mjs isHerEcho)
  //       she goes on with the sound she had, from where it stopped, and with all that came of her reply since. The service has begun
  //       a reply to that word meanwhile: it is let go and taken out of the talk, so nothing happened for either side; the word is no
  //       line. Had the service stopped her reply while it was being made (its own cut), what was never made cannot be played: she is
  //       told where her voice stopped and asked to go on (askOn).
  //   anything else
  //       her reply to it stands, what she had left is dropped (a reply held while being made is stopped at the service only now),
  //       and she is told where her voice stopped (live.mjs cutText), in front of the student's words.
  // THE ONE place that decides is decide(), for the service's own cut and the page's pause alike; when the turn's caption comes
  // (verdictOf), or the waits run out. Her reply to their turn waits for it in `hers`. The phone does the same (live_talk.dart, "she is
  // cut off"), and the two run the same cases, the recorded ones in the frame file's `held` (tests/live-frames).
  // `held`: the page's own ear paused her while her reply was still being made ("they speak over her"): what came of it since, not yet
  // applied, until the verdict (null: no reply was being made, or it is let go). `played`: what of her line may have played, at most:
  // what her own voice come back can repeat.
  let broken = null; // { heard, unheard, played, rest: samples or null, rate, taken, after, hers, held, timer, at, theyWentOnMs }
  let dropping = null; // a reply let go until it is over: { items: what to take out, stop: it is to be stopped when it begins, ask: the cut she is asked to go on from once it is over }
  let owed = false; // the student's turn was taken, or her reply to it was cut while being made: something of hers must follow
  let pace = null; // how fast she speaks, characters a ms, from her last whole reply

  // THE ONE WAY her voice stops before its end: her line and caption keep only what was heard. `pause`: the page's own ear stopped her
  // ("they speak over her"): a reply still being made is held, not stopped, until the verdict (decide).
  function breakOff(pause = false) {
    const leftMs = player.leftMs();
    player.cut();
    if (!ling.started || ling.heard !== null) return;
    const text = tidy(ling.text);
    const part = heardOf({ text, spokenMs: ling.spokenMs, leftMs, whole: ling.allCame, pace });
    const hold = pause && !ling.done;
    if (!part.unheard && !hold) return;
    ling.heard = part.heard && part.heard + '…';
    captions.ling = ling.heard;
    if (!cutFrames(provider, null, part).length) return; // a service that keeps track of this itself
    // What may have played, at most: no delay to the ear, and her pace or a fast one (heardOf errs the other way: nothing at all early in
    // her first reply, measured 2026-12-21 on the phone: paused 1 s into her opening, her echo would not have been known as hers).
    const played = heardOf({ text, spokenMs: ling.spokenMs, leftMs: leftMs - SOUND_LATE_MS, whole: ling.allCame, pace: pace ?? FAST_PACE }).heard;
    const rest = hold || ling.done ? newest(ling.voice, leftMs + SOUND_LATE_MS, ling.rate) : null;
    broken = { ...part, played, rest, rate: ling.rate, taken: false, after: null, hers: [], held: hold ? [] : null, timer: null, at: deps.now(), theyWentOnMs: 0 };
  }
  const heldOver = was => !!was.held && was.held.some(e => e.kind === 'turn_over'); // the service is done with the held reply
  const heldCancelled = was => !!was.held && was.held.some(e => e.kind === 'turn_over' && e.cut); // the service stopped it

  // The cut is decided or past: nothing waits any more. What it was.
  function noLongerBroken() {
    const was = broken;
    if (was && was.timer !== null) deps.clearTimer(was.timer);
    broken = null;
    return was;
  }
  function forgetCut() {
    noLongerBroken();
    turnHeard();
    dropping = null;
    owed = false;
  }

  // Her reply was stopped while it was being made: it is over as it is.
  function cutWhileMaking() {
    if (!ling.started || ling.done) return false;
    owed = true;
    lingOver(false);
    return true;
  }

  function tellHer(was) {
    if (socket && socket.readyState === 1) sendAll(socket, cutFrames(provider, was.after, was));
  }

  // The service took the turn that stopped her.
  // `voiceEnd`: when their voice was last heard (how long it went on after hers decides whether it may be her echo: live.mjs isHerEcho).
  function cutByTurn(after, voiceEnd) {
    broken.taken = true;
    broken.after = after;
    if (voiceEnd !== null && voiceEnd > broken.at) broken.theyWentOnMs = voiceEnd - broken.at;
    // Its caption decides, even for a reply the service stopped while it was being made (then her own echo or a "yes" asks her to go on).
    broken.timer = deps.setTimer(() => { decide(VERDICT.theirTurn); emit(); }, CAPTION_WAIT_MS);
  }

  // What the turn that stopped her was, by its caption (decide).
  function verdictOf(caption, was) {
    if (onlyListening(caption, cardAsked())) return VERDICT.listening;
    if (isHerEcho(caption, was.played, was.theyWentOnMs)) return VERDICT.herEcho;
    return VERDICT.theirTurn;
  }

  // THE ONE place that decides what becomes of her stopped reply, once what stopped it is known (VERDICT): the service's own cut and the
  // page's pause come here alike. Nothing irreversible happened before it: a reply held while being made was not stopped. The phone's
  // copy: live_talk.dart `_decide`.
  function decide(verdict) {
    if (!broken) return;
    if (verdict === VERDICT.theirTurn) return answerIt();
    if (verdict === VERDICT.herEcho) {
      // No turn of theirs. The echo canceller is given time to learn her again, and her rest does not stop her a second time.
      deps.log('their turn was her own voice come back: she goes on');
      voice = voiceUnsettle(voice, UNSETTLED_OPENING);
    }
    goOn();
  }

  // It was a turn to answer: a reply held while being made ends as it is, she is told where her voice stopped, and what came of her
  // reply to the turn meanwhile is taken up.
  function answerIt() {
    const was = noLongerBroken();
    letHeldGo(was);
    tellHer(was);
    for (const event of was.hers) onEvent(event);
  }

  // It was none: she goes on from where her sound stopped, with all that came of her reply since. When the service had stopped that
  // reply while it was being made, what was never made cannot be played: she is told where her voice stopped and asked to go on.
  function goOn() {
    const was = noLongerBroken();
    disarmWatch();
    if (was.taken) {
      turnClock = null; // the reply to it is never heard
      student = { text: '', sound: null };
      captions.student = '';
      sound.take();
    }
    const ask = !was.rest || heldCancelled(was);
    owed = ask;
    if (ask) letHeldGo(was);
    else {
      ling.heard = null;
      captions.ling = tidy(ling.text);
      for (const samples of was.rest) player.play(samples, was.rate);
      const held = was.held;
      was.held = null;
      for (const event of held || []) onEvent(event); // it plays after the sound she had
    }
    if (was.taken) {
      dropping = { items: [], stop: true, ask: ask ? was : null };
      for (const event of was.hers) onEvent(event);
    } else if (ask) askOn(was);
  }

  // Her line as far as it came: what was applied of it, and what was held since.
  const madeText = was => tidy(ling.text + (was.held || []).filter(e => e.kind === 'ling_text').map(e => e.text).join(''));

  // Her reply, held while it was being made, ends as it is: what was not heard is all of it after what was, what came of it meanwhile is
  // let go (its parts taken out of the talk once it is over), and while the service still makes it, it is stopped there. Nothing for a
  // cut that held nothing, or once done.
  function letHeldGo(was) {
    const held = was.held;
    if (!held) return;
    const text = madeText(was);
    if (text.startsWith(was.heard)) was.unheard = text.slice(was.heard.length).trim();
    const making = !heldOver(was);
    was.held = null;
    cutWhileMaking();
    dropping = { items: [], stop: false, ask: null };
    for (const event of held) if (!letGo(event)) break;
    if (making) stopAtService();
  }

  // What was not heard of her reply was never all made: she is told where her voice stopped, and asked once to go on.
  function askOn(was) {
    if (socket && socket.readyState === 1) sendAll(socket, cutFrames(provider, null, was));
    armWatch(0);
  }

  // THE ONE place a reply of hers is stopped at the service (frames: live.mjs stopFrames; a typed line's carry their own, typedFrames).
  // Never by the page's own ear: only after a verdict (letHeldGo), the student's own act (turnTo), or a reply that is let go (letGo).
  // tests/live-turn.test.mjs locks it.
  function stopAtService() {
    if (socket && socket.readyState === 1) sendAll(socket, stopFrames(provider));
  }

  // An event of a reply that is let go. True when nothing more is to be done with it.
  function letGo(event) {
    if (event.kind === 'ling_starts' && dropping.stop) stopAtService();
    if (event.kind === 'ling_item') dropping.items.push(event.id);
    if (event.kind !== 'turn_over') return true;
    sendAll(socket, forgetFrames(provider, dropping.items));
    const ask = dropping.ask;
    dropping = null;
    if (ask) askOn(ask);
    return false;
  }

  // ---- they speak over her -------------------------------------------------------------------------------------------
  // Hanli 2026-12-15: 「经常我无法打断ling, 或者我开始说话后, 灵还讲几秒才停」. A service that says so late (live.mjs pageStopsHer) is not
  // waited for: every microphone piece goes through live.mjs voiceOf (THE ONE rule; the phone's copy is live_wire.dart VoiceCheck), and once
  // the student really speaks while her sound plays her sound stops at once, the one way her voice stops (breakOff). That is a PAUSE:
  // nothing else is done yet. A reply still being made keeps coming and is held (broken.held), never stopped at the service on a level
  // alone: her echo and his voice overlap in level (measured 2026-12-21 on the phone, build 76: her echo at 0.074 over her opening, his
  // cuts 0.067 to 0.093), and a stop then lost her whole opening line. What they said (a turn, her echo, or only "okay") decides, as for
  // the service's own cut (above); when the service says nothing of a turn within its wait (live.mjs TURN_UNHEARD_MS, TURN_VERDICT_MS), it
  // heard none: she goes on, and her voice is not stopped so again until it takes a turn of theirs. The phone does the same
  // (live_talk.dart, "they speak over her").
  // Hanli 2026-12-21 (on the phone): her own voice, back through the speaker before the echo canceller had learnt it, stopped her opening
  // line. So while the canceller learns her (her first seconds of sound in a talk, a second after another microphone was taken, seconds
  // after a turn that was her own words) the bar to stop her is higher, never shut: live.mjs voiceOf decides it, the page only says when.
  let voice = voiceStart();
  let voiceEndAt = null; // when the newest piece of their voice came, since the last turn the service took or dropped (the turn's clock)
  let turnWait = null; // after she was stopped so, while the service's word on the turn is waited for: { timer, started }
  let stopsByVoice = true; // false after a voice the service never took for a turn, until it takes one

  function hear(level) {
    voice = voiceOf(voice, level, player.playing());
    if (voice.voiced) {
      voiceEndAt = deps.now();
      if (turnWait) waitForTurn(turnWait.started); // still speaking: the wait runs from their last voice
    }
    if (voice.over) spokeOver(level);
  }

  function spokeOver(level) {
    if (state !== 'live' || !socket || socket.readyState !== 1 || !pageStopsHer(provider) || !stopsByVoice) return;
    disarmWatch();
    const making = ling.started && !ling.done;
    breakOff(true); // her sound stops; nothing else yet: the verdict decides (decide)
    deps.log('they spoke over her: she paused at once (level ' + level.toFixed(3) + ', floor ' + voice.floor.toFixed(4) + (making ? ', her reply still being made: held' : '') + ')');
    waitForTurn(false);
    emit();
  }

  // `started`: the service said they began; then its verdict is waited for longer.
  function waitForTurn(started) {
    turnHeard();
    turnWait = { started, timer: deps.setTimer(noTurnHeard, started ? TURN_VERDICT_MS : TURN_UNHEARD_MS) };
  }
  function noTurnHeard() {
    turnWait = null;
    if (state !== 'live') return;
    stopsByVoice = false;
    deps.log('the service heard no turn: she goes on, and is not stopped by voice until it takes one');
    onEvent({ kind: 'turn_withdrawn' });
  }
  function turnHeard() {
    if (turnWait) deps.clearTimer(turnWait.timer);
    turnWait = null;
  }

  // THE TURN'S CLOCK: one log line per reply to a spoken turn of theirs (Hanli 2026-12-15): from their last voice this Mac heard, when the
  // service took the turn, to her first sound. Cleared once written, so a reply nobody's turn asked for (a note, a typed line) writes none.
  // The phone writes the same line (live_talk.dart `_turnClock`).
  let turnClock = null; // { voiceEnd, taken }
  function firstSound() {
    const { voiceEnd, taken } = turnClock;
    const now = deps.now();
    turnClock = null;
    deps.log(voiceEnd === null
      ? 'turn: taken, first sound +' + Math.round(now - taken) + ' ms (their voice was not heard here)'
      : 'turn: their voice ended, taken +' + Math.round(taken - voiceEnd) + ' ms, first sound +' + Math.round(now - voiceEnd) + ' ms');
  }

  // ---- a missed answer -----------------------------------------------------------------------------------------------
  // Armed when the service says it took the student's turn (`student_done`), and at once when a turn it withdrew had stopped a
  // reply she still owes (`turn_withdrawn`); her reply beginning, a cut, a pause, a drop or the end disarm it. A filler the service
  // dropped says neither, so it never asks for anything. So a nudge is only ever sent for a turn that got no reply, never after an answered one
  // (she would say her last reply again). A service that never says it took a turn is never nudged.
  let watch = null; // { timer, nudged }
  function armWatch(afterMs = NUDGE_AFTER_MS) {
    disarmWatch();
    watch = { nudged: false, timer: deps.setTimer(watchFired, afterMs) };
  }
  function disarmWatch() {
    if (watch) deps.clearTimer(watch.timer);
    watch = null;
  }
  function watchFired() {
    if (!watch || state !== 'live' || !socket || socket.readyState !== 1) { disarmWatch(); return; }
    if (!watch.nudged) {
      watch.nudged = true;
      askReply(nudgeFrames(provider)); // once for this turn
      watch.timer = deps.setTimer(watchFired, NOTICE_AFTER_MS);
      return;
    }
    watch = null;
    replyAsked = false; // none came
    askAgain(); // a question she was told and never began to ask
    notice = 'no_answer'; // the talk stays live: the student says it again
    emit();
  }

  // ---- her tools -----------------------------------------------------------------------------------------------------
  // The lesson's own are answered here, at once. Every other name is the engine's: an ERRAND, from her call until she has been told how it
  // ended. An errand that is over by the end of her reply is answered with what it gave, and she goes on speaking; one that is not is
  // answered with that, and its end is told to her later, when nobody speaks (tellLate).
  const errands = new Map(); // call id -> { id, name, args, answer, reply, late }
  const asking = new Set(); // the calls that wait for the student's yes on the screen
  let late = []; // what is to be told when nobody speaks: [{ name, state, result }]
  let lateTimer = null;
  let quietMsSoFar = 0;
  let speaks = false; // the service hears the student speak
  const DONE = '{"ok":true}';
  const NOT_DONE = '{"ok":false}';
  const isOver = answer => answer !== null && !['working', 'waiting_for_yes'].includes(answer.state);

  // SHE IS BUSY AND SILENT: the one place that says so (the view's `busy`). A pause in a live talk must never look frozen (Hanli,
  // 2026-12-07): the page shows a quiet sign while she owes something and nothing of hers is heard.
  //   working   a call of hers to the engine runs (one that waits for a yes is `asks` instead)
  //   thinking  her reply is awaited: the service took the student's turn, or she was asked to tell a late result (the watch is
  //             armed until her reply begins, and gives up with `no_answer`), or a reply was begun and no sound of it plays yet
  //             (the gap before her first words, and after a call while her turn goes on)
  // null whenever she or the student is heard, the talk is not live, or nothing of hers is owed. What it cannot see: the wait before the
  // service takes the student's turn, and a service that never says it took one (it never arms the watch).
  function busyNow() {
    if (state !== 'live' || player.playing() || speaks || asking.size > 0) return null;
    for (const errand of errands.values()) if (!isOver(errand.answer)) return BUSY.working;
    if (watch !== null || (ling.started && !ling.done)) return BUSY.thinking;
    return null;
  }

  // The recording of the unit the lesson is at: today's, or the one she went on to (next_unit). Null: it has none.
  const clipHere = () => (onTo ? onTo.listen : listening && listening.clip) || null;

  function onThePage(event) {
    if (event.name === WRITE_BOARD) {
      const before = board;
      board = boardRules.written(board, event.args);
      if (board === before) return NOT_DONE;
      if (board[board.length - 1].kind === 'pattern') listenTold.teaches = true;
      return DONE;
    }
    if (event.name === NEXT_UNIT) {
      if (!next) return NOT_DONE;
      if (theirTurns < next.after) return next.early;
      onTo = next;
      board = boardRules.clean();
      listenTold = freshListen();
      return next.card;
    }
    if (event.name === PLAY_RECORDING) {
      if (!listening) return NOT_DONE;
      const clip = clipHere();
      if (!clip || playing) return listening.words.none;
      listenDue = clip;
      return listening.words.plays;
    }
    turning = event.name === START_LESSON ? 'lesson' : 'free_talk';
    return DONE;
  }

  function called(event) {
    if (PAGE_TOOLS.includes(event.name)) return { id: event.id, output: onThePage(event) };
    if (cardAnsweredBy(event.name, event.args)) keepTheirAnswer();
    const errand = { id: event.id, name: event.name, args: event.args, answer: null, late: false };
    errands.set(event.id, errand);
    errand.reply = seat.call(event).then(answer => {
      answeredACard(event, answer);
      if (errands.get(event.id) !== errand) return; // stopped meanwhile (stopErrands)
      errand.answer = answer;
      heardOfErrand(errand.id, answer);
    });
    return errand;
  }

  // What the page does about an answer, whenever it comes: the question on the screen, and sound this Mac now makes.
  function heardOfErrand(id, answer) {
    if (answer.state === 'waiting_for_yes') asking.add(id);
    else asking.delete(id);
    if (answer.sound === true) pause('sound_here');
    emit();
  }

  // Her reply is over and she called something in it (`cut`: she was spoken over meanwhile).
  function answerCalls(cut) {
    const batch = calls;
    const mine = { socket, ling };
    calls = [];
    const give = () => {
      if (!socket || socket !== mine.socket) { for (const c of batch) if (errands.has(c.id)) c.late = true; return; }
      // A recording to play: she is answered without being asked to go on; it plays, and she is told when it is over (listenOver).
      const free = !listenDue && !cut && ling === mine.ling && !ling.done; // nobody spoke while it was waited for
      const frames = toolFrames(provider, batch.map(c => ({ id: c.id, output: c.output === undefined ? outputOf(c, free) : c.output })), free);
      if (free) askReply(frames); else sendAll(socket, frames);
      if (listenDue) startListening();
    };
    if (batch.every(c => c.output !== undefined)) give();
    else void Promise.all(batch.map(c => c.reply)).then(give);
  }
  function outputOf(errand, free) {
    if (!errands.has(errand.id)) return callOutput({ state: 'failed', result: 'It was stopped.' });
    if (free && isOver(errand.answer)) { errands.delete(errand.id); return callOutput(errand.answer); }
    errand.late = true;
    if (!isOver(errand.answer)) return callOutput(errand.answer);
    errands.delete(errand.id);
    tellLater({ name: errand.name, ...errand.answer });
    return callOutput({ state: 'working' });
  }

  function onSeatEvent(event) {
    if (event.kind === 'state') { fromTextSide(event.items); return; }
    if (event.kind === 'card_closed') { cardClosed(event.id); return; }
    if (event.kind === 'card_unasked') { cardUnasked(event.id); return; }
    if (event.kind === 'typed') { tellLater({ typed: typeof event.text === 'string' ? tidy(event.text) : '' }); return; }
    const errand = errands.get(event.call_id);
    if (!errand) return;
    if (event.kind === 'card_open') {
      const known = errand.answer && errand.answer.state === 'waiting_for_yes';
      errand.answer = { state: 'waiting_for_yes' };
      heardOfErrand(errand.id, errand.answer);
      if (errand.late && !known) tellLater({ name: errand.name, state: 'waiting_for_yes' });
      return;
    }
    if (event.kind !== 'call') return;
    answeredACard(errand, event);
    errand.answer = event;
    heardOfErrand(errand.id, event);
    if (!errand.late) return; // her reply is still being made: it is answered with this
    errands.delete(errand.id);
    if (event.sound !== true) tellLater({ name: errand.name, state: event.state, result: event.result }); // music is heard: nothing to tell
  }

  // The engine's talk is over or opened anew: what still ran in it was stopped.
  function stopErrands() {
    for (const errand of errands.values()) tellLater({ name: errand.name, ...(isOver(errand.answer) ? errand.answer : { state: 'failed', result: 'It was stopped before it finished.' }) });
    errands.clear();
    asking.clear();
  }

  // His voice on this Mac counts even before the service takes the turn. A note asks for a reply
  // (`response.create`); sent into audio the service has not committed, that reply stays open and the
  // service commits no turn (the 2026-12-16 class: ~50 s of silence, then one line). Held until the
  // service takes the turn, or his voice has been gone for TURN_UNHEARD_MS.
  const studentOnMic = () => voice.voiced || (voiceEndAt !== null && deps.now() - voiceEndAt < TURN_UNHEARD_MS);
  const nobodySpeaks = () => state === 'live' && Boolean(socket) && socket.readyState === 1 && !player.playing() && (!ling.started || ling.done)
    && !speaks && !studentOnMic() && !owed && !broken && !dropping && !turning && !calls.length && closing !== 'now';
  // Runs `then` once nobody speaks, unless another reply of hers begins first (they took a turn, or she was told something).
  function whenQuiet(then) {
    const reply = replies;
    const look = () => {
      if (replies !== reply || state !== 'live') return;
      if (nobodySpeaks()) then(); else deps.setTimer(look, QUIET_MS);
    };
    deps.setTimer(look, QUIET_MS);
  }
  function tellLater(thing) {
    if (thing.id !== undefined && late.some(t => t.id === thing.id)) return; // an item of her text side's waits once
    if (thing.id !== undefined && closedCards.has(thing.id)) return; // a question tapped or answered meanwhile is never asked
    late.push(thing);
    watchForQuiet();
  }
  function watchForQuiet() {
    if (lateTimer !== null || !late.length) return;
    lateTimer = deps.setTimer(() => {
      lateTimer = null;
      quietMsSoFar = nobodySpeaks() ? quietMsSoFar + QUIET_EVERY_MS : 0;
      if (quietMsSoFar >= QUIET_MS) tellLate();
      if (['live', 'paused', 'reconnecting'].includes(state)) watchForQuiet();
    }, QUIET_EVERY_MS);
  }
  // A line of the lesson's own (live.mjs LISTEN_LINES) goes first, then a question of her text side's: each alone. The rest go together, at
  // the next quiet moment.
  function tellLate() {
    const line = late.find(t => t.say);
    const question = line ? undefined : late.find(t => t.section === QUESTION_SECTION);
    const things = line ? [line] : question ? [question] : late;
    late = late.filter(t => !things.includes(t));
    quietMsSoFar = 0;
    const frames = line ? sayFrames(provider, line) : noteFrames(provider, lateNote(things));
    if (!frames.length) return;
    owed = true;
    questionOut = question || null;
    replyAsked = true;
    toldHer.push(...things.filter(t => t.section !== undefined && t !== question)); // a question is kept once it was heard whole
    sendAll(socket, frames);
    armWatch();
    busyMayHaveChanged();
  }

  // ---- her text side -------------------------------------------------------------------------------------------------
  // Where an engine holds the talk, her text side works beside it, and the engine tells this page what of its view is new (`state`: items
  // `{ id, section, weight, text }`, the text with the text side's marker in it already). The weight is the engine's (talk_view.rs
  // Section::weight); here it only becomes frames:
  //   quiet   into her context with no reply asked for (live.mjs asideFrames), between her replies: a word put in while one is being made is
  //           refused (measured 2026-12-03). A service that cannot be told so is told nothing.
  //   tell    said at a quiet moment, through tellLater, like a call's late result.
  // A QUESTION told (a card is told everywhere: a yes the person must give on the screen) is told alone, and counts as asked only when her
  // line that asks it was heard whole (closeLing); one the engine keeps quiet (an unasked ask_them where she leads the talk) is an aside. Cut off, or never begun (the student spoke first, no reply came, the line dropped), it is asked again.
  // Each item is taken once by its id for the whole talk: a talk the engine opens again is told every item anew. What reached her is kept
  // (`toldHer`) for a connection that remembers nothing (connect: stateText).
  const textSideIds = new Set(); // the ids of the items this page was told
  const questionsSeen = new Map(); // the questions among them, by id: a card the engine says was never asked is asked again from this (cardUnasked)
  let asides = []; // quiet items waiting for a moment between her replies
  let toldHer = []; // the items that reached her, in order
  let questionOut = null; // a question told to her, until her reply that asks it begins
  let replyAsked = false; // the page asked for a reply of hers that has not begun (askReply)
  const takesAsides = () => provider !== null && asideFrames(provider, '').length > 0;
  function fromTextSide(items) {
    for (const item of Array.isArray(items) ? items : []) {
      if (!item || typeof item.id !== 'string' || typeof item.text !== 'string' || !item.text.trim() || textSideIds.has(item.id)) continue;
      textSideIds.add(item.id);
      if (item.section === QUESTION_SECTION) questionsSeen.set(item.id, item);
      if (item.weight === 'tell') tellLater(item);
      else if (item.weight === 'quiet' && takesAsides()) asides.push(item);
    }
    sendAsides();
  }
  // Her reply is not being made, nor about to be (the student's turn taken, a note sent, a cut being decided, calls being answered).
  const betweenReplies = () => (state === 'live' || state === 'paused') && Boolean(socket) && socket.readyState === 1 && (!ling.started || ling.done)
    && !owed && !replyAsked && !broken && !dropping && !turning && !calls.length;
  function sendAsides() {
    if (!asides.length || !betweenReplies()) return;
    const items = asides;
    asides = [];
    for (const item of items) sendAll(socket, asideFrames(provider, item.text));
    toldHer.push(...items);
  }
  // The reply that asked a question is over: kept as told when heard whole, else asked again — unless what cut it answered the card
  // (her text_side answer was taken) or it was tapped meanwhile (card_closed): then nothing is asked. Heard at all, its ask is out:
  // until it closes, no "yes" or "好" is only listening (cardAsked).
  function questionEnded(question, whole, heardSome) {
    if (closedCards.has(question.id)) return;
    if (heardSome) askedCards.add(question.id);
    if (whole) toldHer.push(question);
    else tellLater(question);
  }
  // ---- a question answered aloud or tapped ----------------------------------------------------------------------------
  // The engine tells this page when a card it showed her closes (`card_closed`: tapped, answered aloud, dropped); her own text_side
  // answer that was taken says so a moment sooner. Either way the card is never asked again: out of what waits, and not asked anew.
  const closedCards = new Set(); // the ids (`card-…`) of the cards that closed
  const askedCards = new Set(); // the open cards she was heard asking
  function cardClosed(id) {
    if (typeof id !== 'string') return;
    closedCards.add(id);
    askedCards.delete(id);
    toldHer = toldHer.filter(t => t.id !== id || t.section !== QUESTION_SECTION);
    late = late.filter(t => t.id !== id);
    if (questionOut && questionOut.id === id) questionOut = null;
  }
  // The engine refused her spoken answer to an open card: her own words never asked it as marked (shared/live-talk.js askAgain decides the
  // same for the web page). Ask its question again, first, unless it closed, is unknown, is being asked now or already waits to be.
  function cardUnasked(id) {
    const question = questionsSeen.get(id);
    if (!question || closedCards.has(id) || ling.question?.id === id || questionOut?.id === id || late.some(t => t.id === id)) return;
    askedCards.delete(id);
    toldHer = toldHer.filter(t => t.id !== id);
    late.unshift(question);
    watchForQuiet();
  }
  function answeredACard(event, answer) {
    const card = cardAnsweredBy(event.name, event.args);
    if (card && answer && answer.state === 'done') cardClosed(card);
  }
  // Her call answers a card with what they said: their line is kept now, not when her reply is over (it goes on after the call is
  // answered), for the engine takes a spoken answer only once their words are in the chat (it waits a moment for them).
  function keepTheirAnswer() {
    if (ling.awaits) answerAtCaption = true; // their caption has not come yet: it closes their turn when it does
    else closeStudent();
  }
  // A card she is asking now, heard at least in part, or one she was heard asking, is open: their next short word may answer it.
  function cardAsked() {
    const asking = ling.question && !closedCards.has(ling.question.id) && (ling.heard === null || Boolean(ling.heard));
    return Boolean(asking) || [...askedCards].some(id => !closedCards.has(id));
  }
  // A question told to her whose reply never began is asked again.
  function askAgain() {
    if (!questionOut) return;
    const question = questionOut;
    questionOut = null;
    tellLater(question);
  }

  // ---- the talk goes on as something else ---------------------------------------------------------------------------
  // Her reply that asked for it, or that closed the lesson, is over: the door settles what the talk is now (Part), and the same
  // connection gets the new words and tools. Then her calls are answered. A lesson she opens, on [start]; a lesson that is over she has
  // closed in words already, so she waits for the student (only with nothing said is she asked to go on).
  async function turnTo(to) {
    const answers = calls;
    const goesOn = to === 'lesson' || !tidy(ling.text);
    calls = [];
    closing = null;
    turning = null;
    lingOver(true);
    const turned = await door.part({ talk, to, ...(terms.maxMinutes ? { maxMinutes: terms.maxMinutes } : {}) });
    await Promise.all(answers.map(c => c.reply));
    const told = answers.map(c => ({ id: c.id, output: c.output === undefined ? outputOf(c, true) : c.output }));
    if (!socket || (state !== 'live' && state !== 'paused')) return; // ended or dropped meanwhile (a reconnect asks for the words again)
    if (!turned.ok || typeof turned.instruction !== 'string') { if (goesOn) askReply(toolFrames(provider, told, true)); else sendAll(socket, toolFrames(provider, told, false)); return; } // it stays what it is
    takeWords(turned);
    // The engine has the new words too: it is opened again with them, and the same connection goes on with what it gives.
    const opened = await openSeat();
    if (!socket || (state !== 'live' && state !== 'paused')) return;
    part = to;
    if (to === 'lesson') {
      board = boardRules.clean();
      onTo = null;
      listenTold = freshListen();
      agreedMinutes = turned.talk.aim ? turned.talk.aim.minutes : null;
      startWrapUp();
    } else {
      stopWrapUp();
    }
    if (!opened.ok) { void comeBack(state); return; }
    sendAll(socket, changeFrames(provider, { instruction: opened.instruction, tools: opened.tools }));
    if (goesOn && to !== 'lesson') askReply(toolFrames(provider, told, true)); else sendAll(socket, toolFrames(provider, told, false));
    if (to === 'lesson') askReply(openingFrames(provider));
    emit();
  }

  // ---- what a frame means --------------------------------------------------------------------------------------------
  function onEvent(event) {
    if (HERS.includes(event.kind)) {
      if (broken && broken.held && !heldOver(broken)) { broken.held.push(event); return; } // her paused reply goes on coming: held for the verdict
      if (broken && broken.taken) { broken.hers.push(event); return; } // her reply to the turn that stopped her: not decided yet
      if (dropping && letGo(event)) return;
    }
    switch (event.kind) {
      case 'student_starts':
        speaks = true;
        if (turnWait) waitForTurn(true); // it heard them: its verdict is waited for
        askAgain(); // they spoke before her reply to a question began: it is asked later
        if (broken && broken.taken) decide(VERDICT.theirTurn); // they say more: it was a turn
        sound.begins(event.at_ms === null ? OVERLAP_MS : sentMs - event.at_ms);
        busyMayHaveChanged();
        return;
      case 'student_done':
        speaks = false;
        armWatch();
        turnHeard();
        stopsByVoice = true;
        turnClock = { voiceEnd: voiceEndAt, taken: deps.now() };
        voiceEndAt = null;
        sound.isTaken();
        owed = true;
        uncaptioned = true;
        if (ling.awaits) { ling.awaits = false; closeStudent(); } // that caption never came
        dropping = null; // whatever was let go is long over
        if (broken) cutByTurn(event.after, turnClock.voiceEnd);
        busyMayHaveChanged(); // only whether she is waited for
        return;
      case 'turn_withdrawn':
        speaks = false;
        turnHeard();
        voiceEndAt = null;
        sound.withdrawn();
        busyMayHaveChanged();
        if (broken) { decide(VERDICT.noTurn); break; }
        if (!owed) return; // she was not speaking and owes nothing: a noise
        armWatch(0);
        busyMayHaveChanged();
        return;
      case 'student_text': {
        const cut = broken && broken.taken;
        const late = ling.awaits; // the turn she is answering, or has answered
        uncaptioned = false;
        ling.awaits = false;
        if (cut) {
          const verdict = verdictOf(student.text + event.text, broken);
          if (verdict !== VERDICT.theirTurn) { decide(verdict); break; }
          letHeldGo(broken); // a turn of theirs (decide, below): her held reply ends as it is first, so their words follow her line
        }
        if (ling.done && !late) closeLing(); // the student's next turn begins: her reply is whole
        if (!student.text) captions.student = '';
        student.text += event.text;
        captions.student = tidy(student.text);
        theySaid(captions.student);
        if ((ling.done && late) || answerAtCaption) closeStudent();
        if (cut) decide(VERDICT.theirTurn);
        if (ling.done && late) listenNext(true);
        break;
      }
      case 'ling_text':
        // A piece just after her turn was over still belongs to it; one that comes later starts her next reply.
        if (!ling.started || (ling.done && deps.now() - ling.overAt > TRAILING_MS)) lingBegins();
        ling.allCame = false;
        ling.text += event.text;
        if (ling.heard === null) captions.ling = tidy(ling.text);
        break;
      case 'ling_audio': {
        if (!ling.started || ling.done) lingBegins();
        const samples = voiceSamples(event.data);
        if (ling.spokenMs === 0 && turnClock) firstSound();
        ling.allCame = false;
        ling.voice.push(samples);
        ling.rate = event.rate;
        ling.spokenMs += player.play(samples, event.rate);
        break;
      }
      case 'ling_starts':
        // The service began a reply: the student's turn before it is over from here (a service that never says this
        // begins her reply at its first words or sound, below).
        disarmWatch();
        owed = false;
        if (notice === 'no_answer') notice = null;
        if (!ling.started || ling.done) lingBegins();
        break;
      case 'cut_off': {
        // Her sound may arrive far faster than it plays, so her reply can be over (`done`) while seconds of it are still
        // queued. A cut while nothing plays and no reply is being made changes nothing (a service may say it at every turn).
        disarmWatch();
        if (broken && broken.held) return; // the page paused her already, her reply held: this cut is decided with it (decide)
        const playing = player.playing();
        breakOff();
        if (!cutWhileMaking() && !playing) return;
        break;
      }
      case 'tool_call':
        calls.push(called(event));
        break;
      case 'turn_over': {
        // She used a tool: it is answered, and her turn goes on in a next reply (spoken over meanwhile: answered, and she does not).
        if (event.cut && ling.started && !ling.done) { breakOff(); cutWhileMaking(); }
        const cut = !ling.started || ling.done;
        if (turning) { void turnTo(turning); break; }
        if (listenDue && !callPlays(listening, { played: listenTold.played, theirs: uncaptioned || ling.awaits ? null : theirs })) {
          for (const c of calls) if (c.output === listening.words.plays) c.output = listening.words.again; // it has played, and nobody asked
          listenDue = null;
        }
        const goesOn = calls.length > 0 && !cut && !listenDue; // a recording to play: her reply is over (the listening step)
        if (calls.length) answerCalls(cut);
        if (goesOn) { // what she says after her tool is a new sentence of the same line
          ling.items = [];
          ling.allCame = true;
          if (/[^\s\u3000-\u9fff\uff00-\uffef]$/.test(ling.text)) ling.text += ' ';
          return emit();
        }
        if (closing === 'now' && canChange(provider)) { void turnTo('free_talk'); break; } // the lesson is closed
        const whole = ling.started && !ling.done;
        lingOver(true);
        if (whole) listenNext();
        break;
      }
      case 'ling_item':
        ling.items.push(event.id);
        return;
      case 'handle':
        if (event.reopens) handle = event.handle;
        return; // nothing shown changes
      case 'refused':
        notice = 'service_refused'; // `detail` is the service's own words: not shown, not kept
        break;
      case 'usage':
        usage = addUsage(usage, event);
        return; // shown only after the talk (the view has the sum), so nothing redraws now
      default:
        return; // ready, greeted, going_away (the close that follows is what reconnects)
    }
    emit();
  }

  // The microphone's 16 kHz pieces: sent while live, kept for the student's turn while not paused (createTurnSound).
  // How loud a piece is (its peak, 0..1), kept for the level bar; and the one thing worth saying about a microphone:
  // that it has given no sound at all since the talk began (the wrong device, or one that is muted).
  // Answers its level (RMS), for hear.
  function listenTo(samples) {
    let peak = 0;
    let squares = 0;
    for (let i = 0; i < samples.length; i++) { const a = samples[i] < 0 ? -samples[i] : samples[i]; if (a > peak) peak = a; squares += a * a; }
    level = Math.max(peak, level * LEVEL_FALL);
    if (peak >= SPEECH_PEAK) {
      micHeard = true;
      if (micSilent) { micSilent = false; emit(); }
    } else if (!micHeard && !micSilent && state === 'live' && !player.playing()) {
      quietMs += PIECE_MS;
      if (quietMs >= SILENT_AFTER_MS) { micSilent = true; emit(); }
    }
    return samples.length ? Math.sqrt(squares / samples.length) : 0;
  }

  function onPiece(samples) {
    if (state === 'paused' || state === 'ending' || state === 'ended' || state === 'broken') { level = 0; return; }
    const rms = listenTo(samples);
    sound.add(samples, player.playing(), saysStart(provider) ? HELD_MS : OVERLAP_MS);
    hear(rms); // after its sound is kept as heard while she played
    if (state !== 'live' || !socket || socket.readyState !== 1) return;
    socket.send(JSON.stringify(micFrame(provider, pcmBase64(samples))));
    sentMs += (samples.length / SPEECH_RATE) * 1000;
  }

  // ---- the socket ----------------------------------------------------------------------------------------------------
  // An act's frames (live.mjs gives a list: one act may be several frames, or none), each in order.
  function sendAll(s, frames) {
    for (const frame of frames) s.send(JSON.stringify(frame));
  }
  // The page asks the service for a reply of hers (a tag, a typed line, a nudge, her calls answered so she goes on; tellLate's note sets it
  // beside its own send): until that reply begins (lingBegins), nothing of her text side's goes in quietly (sendAsides).
  function askReply(frames) {
    if (frames.length) replyAsked = true;
    sendAll(socket, frames);
  }

  function silence(s) {
    if (!s) return;
    s.onopen = null;
    s.onmessage = null;
    s.onclose = null;
    s.onerror = null;
    try { s.close(); } catch { /* closed */ }
  }

  // The engine's talk, opened with the lesson as it stands; what it gives, with the lesson's own tools beside hers.
  let seatEnd = null; // why the engine ended it while the voice was still being opened
  async function openSeat() {
    stopErrands();
    seatEnd = null;
    const opened = await seat.open(lesson);
    return opened.ok ? { ...opened, tools: toolsInTalk(tools, opened.tools) } : opened;
  }

  // THE ONE WAY A VOICE IS OPENED, at the start and every time after (`goesOn`): the engine's talk, then a grant, its socket, the setup, and
  // it is ready. Null when set up, else a code.
  async function connect(waitMs, goesOn = false) {
    const opened = await openSeat();
    if (!opened.ok) return opened.code;
    // A handle reopens what the service remembers; with none it is told the talk so far and what her text side told her (the asides still
    // waiting go with it).
    const remembersNothing = goesOn && !handle;
    if (remembersNothing) { toldHer.push(...asides); asides = []; }
    const instruction = opened.instruction + (goesOn && handle ? '' : rowsText(opened.rows, goesOn)) + (remembersNothing ? stateText(toldHer) : '');
    const voice = { instruction, tools: opened.tools, handle };
    // The grant carries the session's setup (the voice service uses the grant's, not the socket's): live.mjs makes it,
    // the engine cuts it to what a page may ask and fixes the model, and this file passes it on unread.
    const grant = grantOf(await ask('POST', ROUTES.grant, { provider, setup: sessionAsk(provider, voice) }));
    if (!grant.ok) return grant.code; // grant_failed, or the refusal the engine or the site named (GRANT_REFUSALS)
    const model = grant.model;
    voiceModel = model; // the newest grant's, so a reconnect shows its own
    terms = { maxMinutes: grant.maxMinutes };
    let s;
    try { s = deps.openSocket(grant.wsUrl); } catch { return 'no_connection'; } // the address is used here, once
    return new Promise(resolve => {
      let setting = true;
      const settle = why => {
        if (!setting) return;
        setting = false;
        deps.clearTimer(timer);
        if (why) silence(s);
        else { socket = s; sentMs = 0; speaks = false; }
        resolve(why);
      };
      const timer = deps.setTimer(() => settle('no_connection'), waitMs);
      s.binaryType = 'arraybuffer';
      // The setup goes when the socket opens, or, for a service that opens its session first, when it says so.
      const sendSetup = () => s.send(JSON.stringify(setupFrame(provider, { model, ...voice })));
      const greets = setupWaitsForGreeting(provider);
      s.onopen = () => { if (!greets) sendSetup(); };
      s.onmessage = message => {
        for (const event of meaningOf(provider, message.data)) {
          if (setting) {
            if (event.kind === 'greeted' && greets) sendSetup();
            else if (event.kind === 'ready') settle(null);
            else if (event.kind === 'refused') return settle('setup_refused');
            else if (event.kind === 'handle' && event.reopens) handle = event.handle;
            continue;
          }
          if (s === socket) { onEvent(event); sendAsides(); }
        }
      };
      s.onerror = () => {};
      s.onclose = () => {
        if (setting) return settle('no_connection');
        if (s === socket) void dropped();
      };
    });
  }

  // The service closed the socket (after a go-away, or the line dropped).
  async function dropped() {
    socket = null;
    if (state !== 'live' && state !== 'paused') return;
    soonDrops = dropsSoon(soonDrops, remadeAt === null ? null : deps.now() - remadeAt);
    if (soonDrops >= DROPS_SOON_MOST) goBroken('reconnect_failed');
    else await comeBack(state);
  }

  // THE ONE WAY BACK, whichever was lost, the voice or the engine's talk: both are opened again (connect). With a handle the service
  // reopens the same talk. With none it remembers nothing, so the turns are closed, every line said so far is let reach the door and the
  // chat, the door says the lesson again as it stands (Resume), and the engine gives the talk so far. It does not open with the start tag
  // again. An engine that is away (it restarts) is waited for; a voice service that does not answer is tried once.
  async function comeBack(to) {
    const pausedBy = to === 'paused' ? code : null;
    silence(socket);
    socket = null;
    calls = [];
    turning = null;
    speaks = false;
    if (closing) { closing = null; wrapOwed = true; } // she did not get to close it: asked again when the line is back
    disarmWatch();
    askAgain();
    replyAsked = false;
    if (!handle) breakOff(); // the new connection is told by the talk so far, which has only what was heard
    forgetCut();
    become('reconnecting');
    if (!handle) {
      closeAll();
      await writing;
    }
    const until = deps.wall() + BACK_WITHIN_MS;
    let why = null;
    while (state === 'reconnecting') {
      why = await oneTry();
      if (why !== 'engine_away' || deps.wall() > until) break;
      await new Promise(done => deps.setTimer(done, BACK_EVERY_MS));
    }
    if (state !== 'reconnecting') { silence(socket); socket = null; return; } // ended meanwhile
    if (why === 'talk_busy') { closeVoice(); become('paused', why); return; } // she is answering in the chat: the tap again in a moment
    if (why) { goBroken(OPEN_CODES.includes(why) || GRANT_REFUSALS.includes(why) ? why : 'reconnect_failed'); return; }
    reconnects++;
    remadeAt = deps.now();
    nowOpen(to, pausedBy);
  }
  async function oneTry() {
    if (!handle) {
      const resumed = await door.resume({ talk });
      if (!resumed.ok || typeof resumed.instruction !== 'string') return !resumed.ok && resumed.refused[0].why === 'offline' ? 'engine_away' : 'reconnect_failed';
      takeWords(resumed);
    }
    return state === 'reconnecting' ? connect(RECONNECT_MS, true) : null;
  }

  // The voice is open: the talk is live, or stays paused.
  function nowOpen(to, pausedBy = null) {
    if (to === 'paused') sendAll(socket, micEndFrames(provider));
    else if (microphone) microphone.mute(false);
    become(to, pausedBy);
    sendAsides();
    if (seatEnd) onSeatEnded(seatEnd.reason, seatEnd.away); // the engine ended its part while the service was being opened
  }

  // The engine ended the talk (ENDINGS). What was said is kept; the voice does not go on without her hands.
  function onSeatEnded(reason, away) {
    seatEnd = { reason, away };
    if (state !== 'live' && state !== 'paused') return; // being opened: nowOpen looks; gone or ending: nothing is left to do
    const { then, code: why } = has(ENDINGS, reason) ? ENDINGS[reason] : ENDINGS.failed;
    stopErrands();
    if (then === 'closed' || then === 'failed') { goBroken(why); return; }
    if (then === 'again' && state === 'live' && away < AGAIN_WITHIN_MS) { void comeBack('live'); return; }
    closeVoice();
    become('paused', why || (state === 'paused' ? code : 'was_away'));
  }
  // The voice is let go, the talk and its microphone stay: the student's tap opens it again.
  function closeVoice() {
    silence(socket);
    socket = null;
    calls = [];
    turning = null;
    speaks = false;
    disarmWatch();
    askAgain();
    replyAsked = false;
    breakOff();
    forgetCut();
    closeAll();
    if (microphone) microphone.mute(true);
  }

  // The voice is gone but the talk stays open: what was said is kept, the microphone is closed.
  function goBroken(why) {
    disarmWatch();
    stopClock(); // no voice, no cost: typing on has no cap
    if (microphone) microphone.close();
    microphone = null;
    silence(socket);
    socket = null;
    breakOff();
    forgetCut();
    closeAll();
    stopErrands();
    // What of her text side's never reached her is let go, and its ids with it: a voice asked for again is told it anew (`again`).
    for (const item of late.concat(asides, questionOut ? [questionOut] : [])) if (item.id !== undefined) textSideIds.delete(item.id);
    late = [];
    asides = [];
    questionOut = null;
    replyAsked = false;
    become('broken', why);
    void writing.then(() => (state === 'broken' ? seat.end() : null)); // the chat is free again: typing goes on there
  }

  // ---- the lesson's clock --------------------------------------------------------------------------------------------
  // Started once, when the first connection is up (a reconnect's grant does not restart it, as the site's window does not).
  // Both timers only say so in `notice`; ending the lesson is the page's (it runs the review after End).
  const TIMED = ['live', 'paused', 'reconnecting'];
  let firstLiveAt = null; // when the first connection was up: a voice asked for again has the rest of the lesson's time, not a new one
  function startClock() {
    if (firstLiveAt === null) firstLiveAt = deps.wall();
    const gone = deps.wall() - firstLiveAt;
    const plan = lessonClock(terms.maxMinutes);
    if (clock || !plan) return;
    clock = { warn: null, end: null };
    if (plan.warnAfterMs !== null && plan.warnAfterMs > gone) clock.warn = deps.setTimer(() => { if (TIMED.includes(state)) { notice = 'time_warning'; emit(); } }, plan.warnAfterMs - gone);
    clock.end = deps.setTimer(() => { if (TIMED.includes(state)) { notice = 'time_up'; emit(); } }, Math.max(0, plan.endAfterMs - gone));
  }
  // Near the agreed length she is asked to close (live.mjs wrapUpAfterMs says when; the voice has no clock): one tag, once.
  let lessonFrom = null; // when the lesson began to be spoken: a voice asked for again goes on counting from there
  function startWrapUp({ goesOn = false } = {}) {
    if (!goesOn) lessonFrom = deps.wall();
    const after = wrapUpAfterMs(agreedMinutes, terms.maxMinutes);
    if (wrapTimer !== null || after === null) return;
    // Not live at that moment (paused, reconnecting): owed, and paid by `become('live')` — the phone does the same (live_talk.dart).
    wrapTimer = deps.setTimer(() => { wrapOwed = true; if (state === 'live') payWrapUp(); }, Math.max(0, after - (deps.wall() - lessonFrom)));
  }
  function payWrapUp() {
    if (!wrapOwed || !socket) return;
    wrapOwed = false;
    closing = 'asked';
    askReply(wrapUpFrames(provider));
  }
  function stopWrapUp() {
    if (wrapTimer !== null) deps.clearTimer(wrapTimer);
    wrapTimer = null;
    wrapOwed = false;
    closing = null;
  }
  function stopClock() {
    stopWrapUp();
    if (!clock) return;
    if (clock.warn !== null) deps.clearTimer(clock.warn);
    deps.clearTimer(clock.end);
    clock = null;
  }

  // ---- what the page calls -------------------------------------------------------------------------------------------
  async function start() {
    if (state !== 'idle') return view();
    become('starting');
    player.prime(); // inside the click
    const chosen = providerFrom(await engine('GET', ROUTES.live));
    if (!chosen.provider) return failedStart(chosen.code);
    provider = chosen.provider;
    try {
      microphone = await openMicrophone(deps, onPiece, { deviceId: microphoneId, onLost: microphoneLost });
    } catch (e) {
      return failedStart(isCode(e.message) ? e.message : 'no_mic');
    }
    micLabel = microphone.label;
    micId = microphone.id;
    // Only a yes from the engine lets a clip be sent: asking is read only and starts nothing.
    const first = await hearingNow();
    hearing = first.hears ? 'device' : 'vendor';
    if (!first.hears && WAKEABLE.includes(first.next)) void wakeHearing(first.next);
    const begun = await door.begin({ ...settled, language, scene, talkSession, mode: 'live' });
    if (!begun.ok || typeof begun.instruction !== 'string') {
      microphone.close();
      microphone = null;
      return failedStart(begun.ok ? 'error' : begun.refused[0].why);
    }
    talk = begun.talk.id;
    agreedMinutes = begun.talk.aim ? begun.talk.aim.minutes : null;
    takeWords(begun);
    const why = await connect(CONNECT_MS);
    if (state !== 'starting') return view(); // ended meanwhile
    if (GRANT_REFUSALS.includes(why) || OPEN_CODES.includes(why)) return refusedStart(why);
    if (why) goBroken(why);
    else {
      askReply(openingFrames(provider)); // she speaks first (a reconnect does not say it again)
      startClock();
      startWrapUp();
      nowOpen('live');
    }
    return view();
  }

  // The grant was refused (no subscription, lessons used up, too many tries), or the engine would not open the talk: no voice will come, and nothing was said.
  // The talk begun at the door is closed again (no lines: End keeps no record and clears it), the microphone is closed,
  // and the page is back at the start with the reason, where typing still works.
  async function refusedStart(why) {
    if (microphone) microphone.close();
    microphone = null;
    await seat.end();
    await door.end({ talk });
    talk = null;
    return failedStart(why);
  }

  // A start that began no talk: back to idle, with why.
  function failedStart(why) {
    become('idle', why);
    return view();
  }

  // The student's own act stops her. True when a reply was being made: the caller has it stopped (what still comes of it is let go).
  // A reply held while being made is let go here, and stopped at the service when it still comes.
  function stopHer() {
    const was = broken;
    const held = !!(was && was.held);
    if (was && was.taken) decide(VERDICT.theirTurn);
    else if (was) letHeldGo(was);
    const making = ling.started && !ling.done;
    breakOff();
    lingOver(false);
    // The caller stops it: a second stop would hit the next one. With nothing made, a reply let go before that never came: the next is hers.
    if (!held) dropping = making && stopFrames(provider).length ? { items: [], stop: false, ask: null } : null;
    return making;
  }

  // A line the student TYPED while the voice runs: what she is saying stops, and she answers the line aloud. It is a line of the
  // talk like a spoken one, marked typed. True when it was sent.
  function typeIn(text) {
    const words = tidy(text);
    if ((state !== 'live' && state !== 'paused') || !socket || socket.readyState !== 1 || !words) return false;
    const making = stopHer();
    closeAll(); // what was spoken before it comes first
    captions.student = words;
    theySaid(words);
    queue({ who: 'student', text: words, src: 'typed' });
    if (broken) tellHer(noLongerBroken());
    askReply(typedFrames(provider, words, making));
    emit();
    return true;
  }

  // After the voice is gone (`broken`, or paused by what ended the engine's talk) the student may go on by typing in the lesson's chat.
  // Each finished line of that goes to the door here, in the order it was said, as the rest of the talk did: the student's as typed (`src`
  // typed), hers as the chat's text of her reply; the chat has them already. While the voice is there, `typeIn` is the way. True when queued.
  const holdsTurn = () => !voiceIsGone() && state !== 'idle' && state !== 'ended';
  const voiceIsGone = () => state === 'broken' || (state === 'paused' && !socket);
  function typed(who, text) {
    const words = tidy(text);
    if (!voiceIsGone() || !words || (who !== 'student' && who !== 'ling')) return false;
    queue(who === 'student' ? { who, text: words, src: 'typed' } : { who, text: words }, false);
    return true;
  }

  // The microphones this browser offers, by the browser's own names: `[{ id, label }]` (names are only given once
  // the page may use a microphone, so this is asked after a talk began).
  async function microphones() {
    const devices = deps.mediaDevices();
    if (!devices || !devices.enumerateDevices) return [];
    const all = await devices.enumerateDevices().catch(() => []);
    return all.filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications' && d.label)
      .map(d => ({ id: d.deviceId, label: d.label }));
  }

  // Listen with another microphone, the talk going on: the one the student picked, or (null) the browser's default.
  // The old one is closed first; if none can be opened the talk says so and stays open.
  let switching = false;
  async function useMicrophone(id) {
    if (switching || !['live', 'paused', 'reconnecting'].includes(state)) return view();
    switching = true;
    if (microphone) microphone.close();
    microphone = null;
    try {
      const opened = await openMicrophone(deps, onPiece, { deviceId: id, onLost: microphoneLost });
      if (!['live', 'paused', 'reconnecting'].includes(state)) opened.close(); // the talk ended meanwhile
      else {
        microphone = opened;
        if (state === 'paused') microphone.mute(true);
        micLabel = opened.label;
        micId = opened.id;
        voice = voiceUnsettle(voice, UNSETTLED_AFTER_CHANGE); // a new microphone: the echo canceller learns her again
        micHeard = false;
        micSilent = false;
        quietMs = 0;
        if (notice === 'mic_lost') notice = null;
      }
    } catch (e) {
      micLabel = '';
      micId = '';
      notice = 'mic_lost';
    }
    switching = false;
    emit();
    return view();
  }

  // The microphone went away mid-talk (a phone that stopped serving as one, a headset unplugged): go on with the
  // browser's default, so the lesson does not go deaf without a word.
  function microphoneLost() { void useMicrophone(null); }

  // `why`: one of PAUSED_BY when it was not the student's own button.
  function pause(why = null) {
    if (state !== 'live') return;
    disarmWatch();
    speaks = false;
    if (microphone) microphone.mute(true);
    if (socket && socket.readyState === 1) sendAll(socket, micEndFrames(provider));
    become('paused', why);
  }

  // ---- the listening step -------------------------------------------------------------------------------------------
  // Her call plays it, and so does the page itself: as each reply of hers ends, live.mjs listenAfter says whether the recording is to start
  // (she announced it and called nothing, they asked for it, or it is due and she forgot it). The phone does the same (lesson_talk.dart).
  // `asksOnly`: the caption of the turn she answered came after her reply, so only what they asked is looked at.
  function listenNext(asksOnly = false) {
    const { played, declined, taught, teaches } = listenTold;
    const clip = clipHere();
    const busy = state !== 'live' || playing || listenDue || late.some(t => t.say);
    const act = busy ? null : listenAfter(listening, { said: asksOnly ? '' : ling.text, theirs, clip: Boolean(clip), played, declined, taught: taught && !asksOnly });
    if (!asksOnly && teaches) listenTold.taught = true;
    if (!uncaptioned && !ling.awaits) theirs = '';
    if (act === null) return;
    if (act === 'none') { listenTold.played = true; tellLater(listening.lines.none); return; }
    const start = () => { listenDue = clip; startListening(); };
    if (speaks || studentOnMic()) {
      listenTold.taught = true; // never over them: once it is quiet, or, when they took a turn, as she next goes on to the practice
      whenQuiet(start);
      return;
    }
    if (act === 'now') {
      stopHer(); // her reply is whole: only its sound is left to stop
      if (noLongerBroken()) sendAll(socket, forgetFrames(provider, ling.items)); // else she takes it up again before all else (real voice)
    }
    start();
  }
  function theySaid(words) {
    theirs = words;
    theirTurns++;
    if (listening && declinesListening(listening, words)) listenTold.declined = true;
  }
  // Her call is answered; the talk pauses (the microphone off, so the voice does not hear the recording) and the recording plays with its
  // credit shown. Over, stopped, or its bytes not to be had: the talk goes on and she asks about it (live.mjs LISTEN_LINES).
  function startListening() {
    const clip = listenDue;
    listenDue = null;
    pause('listening');
    if (state !== 'paused' || code !== 'listening') return; // the talk was not live: nothing plays
    listenTold.played = true;
    theirs = '';
    const now = { clip, sound: null, blocked: false };
    playing = now;
    emit();
    const open = () => void deps.openClip(clip.file).then(sound => {
      if (playing !== now) { if (sound) sound.stop(); return; } // stopped meanwhile
      if (!sound) { listenOver('none'); return; }
      now.sound = sound;
      sound.ended = () => { if (playing === now) listenOver('heard'); };
      return sound.play().then(started => { if (!started && playing === now) { now.blocked = true; emit(); } });
    });
    // Her "let's listen" plays out first: the recording never starts over her voice.
    const leftMs = player.leftMs();
    if (leftMs > 0) deps.setTimer(open, leftMs); else open();
  }
  // The student's Play, inside the click (the browser refused to start it alone).
  function playRecording() {
    if (!playing || !playing.sound) return;
    void playing.sound.play().then(started => { if (playing) { playing.blocked = !started; emit(); } });
  }
  function listenOver(how) {
    if (!playing) return;
    if (playing.sound) playing.sound.stop();
    playing = null;
    if (state === 'paused' && code === 'listening') resume();
    else emit();
    tellLater(listening.lines[how]);
  }

  // The student's one tap. With the voice or the engine's talk gone meanwhile, they are opened again. While the recording plays, it stops it.
  function resume() {
    if (playing) { listenOver('stopped'); return; }
    if (state !== 'paused') return;
    if (!socket || !seat.isOpen()) { void comeBack('live'); return; }
    if (microphone) microphone.mute(false);
    become('live');
    watchForQuiet();
    sendAsides();
  }

  // The voice was given up (`broken`) and the student asks for it again.
  async function again() {
    if (state !== 'broken' || !talk) return view();
    become('reconnecting');
    player.prime(); // inside the click
    try {
      const opened = await openMicrophone(deps, onPiece, { deviceId: micId || microphoneId, onLost: microphoneLost });
      if (state !== 'reconnecting') { opened.close(); return view(); } // ended meanwhile
      microphone = opened;
      micLabel = opened.label;
      micId = opened.id;
    } catch (e) {
      if (state === 'reconnecting') goBroken(isCode(e.message) ? e.message : 'no_mic');
      return view();
    }
    await comeBack('live');
    soonDrops = 0;
    remadeAt = null; // asked for by the student: counted anew
    if (state === 'live') {
      startClock();
      if (part !== 'free_talk') startWrapUp({ goesOn: true });
    }
    return view();
  }

  // The sum goes to the door with End, with the model the engine named (when it named one). It is the page's word and
  // nothing depends on it: if the door will not take it (a shape it does not know), the talk is ended without it, never lost.
  async function endWithUsage() {
    if (usage.replies === 0) return door.end({ talk }); // the service counted nothing: there is no usage to keep
    const sum = { ...usage, ...(typeof voiceModel === 'string' && voiceModel.trim() ? { model: voiceModel } : {}) };
    const reply = await door.end({ talk, usage: sum });
    const refusedUsage = !reply.ok && Array.isArray(reply.refused) && reply.refused.some(r => r.why === 'bad_usage');
    return refusedUsage ? door.end({ talk }) : reply;
  }

  async function end() {
    if (!talk || state === 'ending' || state === 'ended') return view();
    become('ending');
    disarmWatch();
    stopClock();
    const s = socket;
    socket = null;
    silence(s);
    if (microphone) microphone.close();
    microphone = null;
    breakOff();
    forgetCut();
    player.close();
    closeAll();
    errands.clear();
    asking.clear();
    if (playing && playing.sound) playing.sound.stop();
    playing = null;
    listenDue = null;
    await writing; // a line still being heard
    await seat.end(); // the chat is free again: the review after class is a turn of it
    ended = await endWithUsage();
    become('ended', ended.ok ? null : ended.refused[0].why);
    return view();
  }

  return {
    start,
    pause,
    resume,
    again,
    end,
    playRecording,
    // The student's Stop of the recording: the talk goes on.
    stopRecording: () => listenOver('stopped'),
    // The student's own button: what she is saying stops.
    turnTo(to) {
      if (state !== 'live' || !socket || turning) return;
      const making = stopHer();
      noLongerBroken(); // the lesson or the free talk opens anew: she has nothing to go back to
      if (making) stopAtService();
      void turnTo(to);
    },
    typeIn,
    typed,
    view,
    level: () => level,
    microphones,
    useMicrophone,
    subscribe(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
  };
}
