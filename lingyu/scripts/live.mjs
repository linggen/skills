// live.mjs — what a LIVE (spoken) lesson needs that is not sound or a socket, as pure functions. The page (and later
// the phone) opens the voice service's socket itself with a short-lived token from the engine; this file says what to
// send and what a received frame means. It never sees a key, never records a line (the page hands finished lines to
// the door's Heard), and imports nothing.
//
//   instructionFor({ look, persona, guide, language })  the LESSON, in words, for the voice: how she teaches
//                                              (the persona, verbatim), how she speaks in it, how she talks at this stage,
//                                              what is known about the student, today's plan, the weak points to bring back,
//                                              the language to speak. Who Ling is, is not in it: whoever holds the talk (the
//                                              Mac's engine, the phone's own assembler) says it and puts this text at its place.
//   talkSoFarText(sofar)                       on a resume, the talk's lines, for a device that keeps no rows of the talk (the
//                                              phone puts it at the end of the voice's words)
//   sessionAsk(provider, { instruction, handle })          what the engine is asked to carry in a connection's grant
//   setupFrame(provider, { model, instruction, handle })   the first frame of a connection (handle: reopen the same talk)
//   micFrame(provider, base64Pcm16k)           one piece of the microphone: one frame
//   heardOf / isListening / cutFrames / forgetFrames      she is cut off: what was heard, whether the student only listens, what she is told
//   voiceOf(was, level, herSound) / pageStopsHer(provider) they speak over her: a microphone piece by piece, and whether the page stops her
//   voiceUnsettle(was, pieces) / isHerEcho(theirs, hers)  her own voice come back: the bar while the echo canceller learns her, and
//                                              whether the turn that stopped her was her own words
//   micEndFrames(provider) / textFrames(provider, text) / openingFrames(provider) / nudgeFrames(provider)
//                                              what the page sends for an act (the nudge: "answer the turn you took"): a
//                                              LIST of frames, since one act may be several frames for one service and
//                                              none for another; the page sends each, in order
//   grantOf(reply) / lessonClock(maxMinutes)   what the engine's grant answer says (the address, the lesson's cap, or which
//                                              refusal), and when the lesson's warning and end fall; refusalCode(word, limit) the
//                                              one reading of a refusal word and the trial's limit beside it
//   toolsInTalk / callOutput / noteFrames / lateNote       the tools she has in a talk the engine holds, what a call of hers is
//                                              answered with, and how a result that came late is put to her
//   asideFrames / stateText                    what her text side tells her quietly (no reply asked for), and what it told her, for a
//                                              connection that remembers nothing
//   cloudOf(provider) / HEARING_CLOUD         the service's name for the consent label, in each language (below)
//   meaningOf(provider, frame)                 a server frame (an object, JSON text, or the bytes of UTF-8 JSON) -> a list
//                                              of plain events (EVENTS). Neither the page nor the phone reads a frame itself.
//
// PROVIDERS is an open set of dialects; its order means nothing. WHICH service a lesson uses is the engine's to say:
// the page takes the first provider of the engine's `GET /api/live` reply that is ready and has a dialect here
// (hasDialect). A provider's entry is the ONE place that knows its wire (field names, the compression numbers); adding
// one adds an entry and changes no other code. A test fails if a provider's field names appear outside its entry.
// EVENTS is a closed set: what a frame can mean.
//
// PORTABLE: no import, no clock, no random source, nothing node-only; JavaScriptCore runs it (tests/live.test.mjs).

// ---- what a frame can mean: a closed set ----------------------------------------------------------------
//   ready        the connection is set up; sound may be sent
//   student_text a piece of the voice service's caption of the student: shown, NEVER the record (it repairs grammar)
//   ling_text    a piece of what she says, as text
//   ling_audio   a piece of her voice: { data: base64 PCM16 mono, rate }
//   student_starts { at_ms }: the service heard the student begin; `at_ms` is where, in ms of the sound it was sent over this
//                connection (null: it does not say). It is said LATE (1 to 4 s after the first word, 7 in a long sentence: measured), so the sound
//                of a turn is cut from `at_ms`, never from when this came (saysStart)
//   cut_off      the student spoke over her: stop playing (said at every turn, so also when nothing plays)
//   turn_over    her turn is over (caption pieces and usage may still follow); { cut: true }: stopped while it was being made
//   handle       { handle, reopens }: the newest handle; keep it to reopen the same talk when `reopens` (the event's
//                fields are the lesson's names, never a provider's: the page reads events, not frames)
//   going_away   { ms }: the connection closes soon (ms null when the service did not say); reopen with the handle
//   usage        { prompt, response, total, prompt_text?, prompt_audio?, response_text?, response_audio? }: the token counts
//                of one reply (prompt: what went in, response: what came out). The four split fields are what a price
//                needs; each is there only when the service gave it, never worked out or guessed (USAGE_FIELDS)
//   refused      { detail }: the service refused (the setup, or a frame); `detail` is the service's own words, for a log
//   greeted      the service opened its session: a provider whose setup waits for this (setupWaitsForGreeting) sends
//                it now
//   student_done { after }: the service took the student's turn (it will answer it); `after`: what stands before that turn in
//                the talk, for cutFrames (null: not said); a service that has no such frame never says it
//   turn_withdrawn  what it took for the student's turn was none (noise, a filler): no reply follows
//   ling_starts  the service began a reply
//   ling_item    { id }: a part of her reply in the talk the service keeps: what forgetFrames takes out again
//   tool_call    { id, name, args }: she uses one of her tools (VOICE_TOOLS); `args` is JSON text, as she wrote it. It is answered
//                with toolFrames once this reply is over, and her turn goes on
// A service need not emit every event: one with no handle never says `handle`, one that does not say when it took the
// student's turn never says `student_done`.
export const EVENTS = Object.freeze(['ready', 'student_text', 'ling_text', 'ling_audio', 'cut_off', 'turn_over', 'handle', 'going_away', 'usage', 'refused', 'greeted', 'student_done', 'ling_starts', 'tool_call', 'student_starts', 'turn_withdrawn', 'ling_item']);

const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const isText = x => typeof x === 'string' && x.length > 0;
// A token count as a service gives it: a whole number, never negative; anything else is not a count (the fallback).
const countOr = (x, fallback) => (Number.isInteger(x) && x >= 0 ? x : fallback);

// THE USAGE EVENT'S NUMBERS, by the lesson's own names: decided here (the provider entries fill them from their wire, the
// page adds them up, lingyu/core/records.mjs USAGE_TOKENS keeps the same names in a session record: a test holds the two lists equal).
export const USAGE_SPLIT = Object.freeze(['prompt_text', 'prompt_audio', 'response_text', 'response_audio']);
export const USAGE_FIELDS = Object.freeze(['prompt', 'response', 'total'].concat(USAGE_SPLIT));
// Only the parts a service gave (a null is a part it did not give).
const given = parts => Object.fromEntries(Object.entries(parts).filter(([, n]) => n !== null));

// ---- providers: an open set ----------------------------------------------------------------------------
// How the service is named to the student, in each language the page speaks (the consent label's {provider}). The name
// the owner decided (2026-11-30): "Qwen Cloud (Singapore)", never the company behind it. Declared here with the wire
// because it is the provider's own fact; strings.js holds the sentence, never a provider's name (tests/live-page.test.mjs).
const QWEN_CLOUD = Object.freeze({ en: 'Qwen Cloud (Singapore)', zh: 'Qwen Cloud（新加坡）' });
const GEMINI = Object.freeze({ en: 'Google Gemini', zh: 'Google Gemini' });
// ---- provider: google ----
// The wire as measured (2026-11-22): frames are JSON; sound in is 16 kHz PCM16, her voice 24 kHz PCM16.
// The cost against how far back she remembers (measured: without these the count re-counted the whole talk each turn;
// with them it stays bounded). Decided here and nowhere else.
const GOOGLE_COMPRESSION = Object.freeze({ triggerTokens: 6000, targetTokens: 3000 });
const GOOGLE_VOICE_RATE = 24000;
// What the service counted for one kind of sound in a list of `{ modality, tokenCount }` (null: not listed, or not a count).
const modalityTokens = (list, modality) => {
  const found = Array.isArray(list) ? list.find(d => isObject(d) && d.modality === modality) : null;
  return found ? countOr(found.tokenCount, null) : null;
};
const google = Object.freeze({
  name: 'google',
  cloud: GEMINI,
  // What a session of this lesson needs, without the model: the instruction, both transcripts, the handle that
  // reopens the same talk, the compression. The engine carries this in the token it asks for (the service uses the
  // token's setup, not the socket's: measured), cut to what a page may ask, and fixes the model and audio itself.
  ask({ instruction, handle }) {
    return {
      systemInstruction: { parts: [{ text: instruction }] },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      sessionResumption: isText(handle) ? { handle } : {},
      contextWindowCompression: { triggerTokens: GOOGLE_COMPRESSION.triggerTokens, slidingWindow: { targetTokens: GOOGLE_COMPRESSION.targetTokens } },
    };
  },
  // The first frame of a connection: the same session, with the model the engine named and audio out.
  setup({ model, instruction, handle }) {
    return {
      setup: {
        model: model.indexOf('models/') === 0 ? model : 'models/' + model,
        generationConfig: { responseModalities: ['AUDIO'] },
        ...this.ask({ instruction, handle }),
      },
    };
  },
  mic: data => ({ realtimeInput: { audio: { data, mimeType: 'audio/pcm;rate=16000' } } }),
  micEnd: () => [{ realtimeInput: { audioStreamEnd: true } }],
  text: text => [{ realtimeInput: { text } }],
  // Her tools are not in this service's session: she has no board here.
  tool: () => [],
  // A running session cannot be given other words.
  change: () => [],
  // A typed line while she speaks: the service itself stops her for it.
  stop: () => [],
  // It never says it took the student's turn, so the page never asks it to answer one (and a missed answer was never
  // seen in 58 turns): nothing to send.
  nudge: () => [],
  note: () => [], // no tool, so nothing comes late
  say: () => [],
  aside: () => [], // nor anything from her text side: Gemini is told nothing beside the talk
  // It keeps of a reply that was spoken over only what it sent, and has no items to put in or take out.
  cut: () => [],
  forget: () => [],
  // One frame -> its events, in the order a page acts on them: captions, her voice, a cut, the end of her turn.
  meaning(frame) {
    const out = [];
    if ('setupComplete' in frame) out.push({ kind: 'ready' });
    const content = isObject(frame.serverContent) ? frame.serverContent : null;
    if (content) {
      if (isObject(content.inputTranscription) && isText(content.inputTranscription.text)) out.push({ kind: 'student_text', text: content.inputTranscription.text });
      if (isObject(content.outputTranscription) && isText(content.outputTranscription.text)) out.push({ kind: 'ling_text', text: content.outputTranscription.text });
      const parts = isObject(content.modelTurn) && Array.isArray(content.modelTurn.parts) ? content.modelTurn.parts : [];
      for (const part of parts) {
        if (isObject(part) && isObject(part.inlineData) && isText(part.inlineData.data)) out.push({ kind: 'ling_audio', data: part.inlineData.data, rate: rateOf(part.inlineData.mimeType, GOOGLE_VOICE_RATE) });
      }
      if (content.interrupted === true) out.push({ kind: 'student_starts', at_ms: null }, { kind: 'cut_off' });
      if (content.turnComplete === true) out.push({ kind: 'turn_over' });
    }
    const update = frame.sessionResumptionUpdate;
    if (isObject(update) && isText(update.newHandle)) out.push({ kind: 'handle', handle: update.newHandle, reopens: update.resumable !== false });
    if (isObject(frame.goAway)) out.push({ kind: 'going_away', ms: durationMs(frame.goAway.timeLeft) });
    const usage = frame.usageMetadata;
    if (isObject(usage)) {
      out.push({
        kind: 'usage',
        prompt: countOr(usage.promptTokenCount, null),
        response: countOr(usage.responseTokenCount, null),
        total: countOr(usage.totalTokenCount, null),
        ...given({
          prompt_text: modalityTokens(usage.promptTokensDetails, 'TEXT'),
          prompt_audio: modalityTokens(usage.promptTokensDetails, 'AUDIO'),
          response_text: modalityTokens(usage.responseTokensDetails, 'TEXT'),
          response_audio: modalityTokens(usage.responseTokensDetails, 'AUDIO'),
        }),
      });
    }
    if (isObject(frame.error)) out.push({ kind: 'refused', detail: String(frame.error.message || frame.error.status || '') });
    return out;
  },
});
// ---- end provider: google ----

// ---- provider: alibaba ----
// The wire as measured (2026-11-23, live/wire-qwen.md): JSON frames with a `type`; the page connects directly with a
// short-lived key the engine minted, and the page's own first frame IS the session's setup, sent once the service
// said `session.created`. Sound in 16 kHz PCM16, her voice 24 kHz PCM16; the service hears the end of the student's
// turn itself (a silence) and captions the student with its own recogniser (a caption only: once a translation).
const ALIBABA_VOICE_RATE = 24000;
// Who hears the end of the student's turn: the service's own `smart_turn`, by sound and sense. Measured 2026-12-04 beside a plain
// silence of 1500 ms (`server_vad`). What it gives: most "yes", "okay", "uh-huh" said over her do not stop her (the service drops
// them: they reach neither the talk nor this file), a learner's pauses inside a sentence (0.8 and 1.1 s) kept one turn 6 times of 6,
// and a short answer said alone is taken 27 times of 27. What it does not reliably give is a shorter wait: the same sentences in the
// same talk, 14 turns each, her first sound after the student's last in 1.8 s at the median (1.4 to 3.0), with the silence 1.9 (1.7 to
// 2.0). `smart_turn_v2` lost track of the talk. It can be set only before the first sound. The phone's copy: live_wire.dart
// `_turnDetection`.
const ALIBABA_TURNS = Object.freeze({ type: 'smart_turn' });
const ALIBABA_CAPTIONS = 'qwen3-asr-flash-realtime';
// Her one voice, named, so every talk sounds the same (the service's default for qwen-audio-3.1, written down rather than
// left to it). The service takes a voice only in the first session.update and ignores it after: a reconnect sends it again.
const ALIBABA_VOICE = 'longanqian_v3.1';
const alibaba = Object.freeze({
  name: 'alibaba',
  cloud: QWEN_CLOUD,
  greets: true,
  saysStart: true,
  // Spoken over, it says so late: `speech_started` 1.1 to 2.4 s after the student began, and for a short word nothing at all (measured
  // 2026-12-04 with smart_turn, lingyu-voice-tests tsmart1*.log). So the page stops her itself (THEY SPEAK OVER HER, below).
  stopsLate: true,
  // The session this lesson needs, in this service's words. There is no handle: a new connection
  // remembers nothing (the talk so far rides in the instruction instead).
  ask({ instruction, tools = [] }) {
    return {
      modalities: ['text', 'audio'],
      voice: ALIBABA_VOICE,
      audio: { input: { format: { type: 'pcm', sample_rate: 16000 } }, output: { format: { type: 'pcm', sample_rate: ALIBABA_VOICE_RATE } } },
      input_audio_transcription: { model: ALIBABA_CAPTIONS },
      turn_detection: ALIBABA_TURNS,
      instructions: instruction,
      ...(tools.length ? { tools: tools.map(t => ({ type: 'function', ...t })), tool_choice: 'auto' } : {}),
    };
  },
  // The model is in the address the engine gave; the frame is the session alone.
  setup({ instruction, tools }) {
    return { type: 'session.update', session: this.ask({ instruction, tools }) };
  },
  // A running session's new words and tools. The rest is left out: the service refuses a changed end-of-speech rule once sound came.
  change: ({ instruction, tools }) => [{ type: 'session.update', session: { instructions: instruction, tools: tools.map(t => ({ type: 'function', ...t })), tool_choice: 'auto' } }],
  mic: data => ({ type: 'input_audio_buffer.append', audio: data }),
  micEnd: () => [], // nothing to say: the service hears the silence
  // A user message, then a request for her answer (a bare request on an empty talk is refused: measured).
  text: text => [{ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } }, { type: 'response.create' }],
  // What a tool gave back, then a request that she goes on (`goOn` false: the student spoke over her, so she does not).
  tool: (answers, goOn) => answers.map(a => ({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: a.id, output: a.output } })).concat(goOn ? [{ type: 'response.create' }] : []),
  // Stop the reply being made: a typed line is refused while one is (measured 2026-12-03). Only while one is: else it is an error.
  stop: () => [{ type: 'response.cancel' }],
  // She took the student's turn and began no reply (1 in 80 turns, measured): a bare request for one. After an answered
  // turn the same request makes her repeat herself, so the page sends it only for a turn with no reply begun.
  nudge: () => [{ type: 'response.create' }],
  // What came late, told when nobody speaks: a word of the system's, then a request that she says it (measured 2026-12-04: told right
  // 4 times of 4; held back until it came, the call left her silent).
  note: text => [{ type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text }] } }, { type: 'response.create' }],
  // One reply on instructions of its own, her tools shut: a line the device has her say (LISTEN_LINES; measured there).
  say: (tag, instructions) => [{ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: tag }] } }, { type: 'response.create', response: { instructions, tool_choice: 'none' } }],
  // What her text side found or did, put in her context with no reply asked for: the same word of the system's, and no request. Measured
  // 2026-12-07 (qwen-audio-3.1-realtime-flash, 26 sessions): silent 26 of 26, used when asked 26 of 26, raised unasked 0 of 26. Sent only
  // between her replies (a word put in while one is made is refused: measured 2026-12-03).
  aside: text => [{ type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text }] } }],
  // A hidden line put into the talk behind the item `after` (null: at its end).
  cut: (after, text) => [{ type: 'conversation.item.create', ...(isText(after) ? { previous_item_id: after } : {}), item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } }],
  forget: ids => ids.map(id => ({ type: 'conversation.item.delete', item_id: id })),
  meaning(frame) {
    switch (frame.type) {
      case 'session.created': return [{ kind: 'greeted' }];
      case 'session.updated': return [{ kind: 'ready' }];
      case 'input_audio_buffer.speech_started': return [{ kind: 'student_starts', at_ms: countOr(frame.audio_start_ms, null) }, { kind: 'cut_off' }];
      case 'input_audio_buffer.speech_stopped': return frame.reason === 'turn_invalid' ? [{ kind: 'turn_withdrawn' }] : [];
      case 'input_audio_buffer.committed': return [{ kind: 'student_done', after: isText(frame.previous_item_id) ? frame.previous_item_id : null }];
      case 'conversation.item.created': {
        const item = isObject(frame.item) ? frame.item : {};
        return isText(item.id) && (item.role === 'assistant' || item.type === 'function_call') ? [{ kind: 'ling_item', id: item.id }] : [];
      }
      // Only the finished caption: its pieces would say the same words twice.
      case 'conversation.item.input_audio_transcription.completed': return isText(frame.transcript) ? [{ kind: 'student_text', text: frame.transcript }] : [];
      case 'response.created': return [{ kind: 'ling_starts' }];
      case 'response.audio_transcript.delta': return isText(frame.delta) ? [{ kind: 'ling_text', text: frame.delta }] : [];
      case 'response.audio.delta': return isText(frame.delta) ? [{ kind: 'ling_audio', data: frame.delta, rate: ALIBABA_VOICE_RATE }] : [];
      case 'response.function_call_arguments.done': return isText(frame.call_id) && isText(frame.name) ? [{ kind: 'tool_call', id: frame.call_id, name: frame.name, args: isText(frame.arguments) ? frame.arguments : '{}' }] : [];
      case 'response.done': {
        const response = isObject(frame.response) ? frame.response : {};
        const out = [response.status === 'cancelled' ? { kind: 'turn_over', cut: true } : { kind: 'turn_over' }];
        const usage = response.usage;
        if (isObject(usage)) {
          const prompt = countOr(usage.input_tokens, null);
          const reply = countOr(usage.output_tokens, null);
          const inside = isObject(usage.input_tokens_details) ? usage.input_tokens_details : {};
          const outside = isObject(usage.output_tokens_details) ? usage.output_tokens_details : {};
          out.push({
            kind: 'usage',
            prompt,
            response: reply,
            total: countOr(usage.total_tokens, prompt !== null && reply !== null ? prompt + reply : null),
            ...given({
              prompt_text: countOr(inside.text_tokens, null),
              prompt_audio: countOr(inside.audio_tokens, null),
              response_text: countOr(outside.text_tokens, null),
              response_audio: countOr(outside.audio_tokens, null),
            }),
          });
        }
        return out;
      }
      case 'error': {
        const error = isObject(frame.error) ? frame.error : {};
        if (error.param === 'response.cancel') return []; // she had just finished: nothing was left to stop
        return [{ kind: 'refused', detail: String(error.message || error.code || '') }];
      }
      default: return [];
    }
  },
});
// ---- end provider: alibaba ----

export const PROVIDERS = Object.freeze([google, alibaba]);

// The entry of a provider by its name; a name nobody declared is a fault of the caller.
function providerNamed(name) {
  const found = PROVIDERS.find(p => p.name === name);
  if (!found) throw new TypeError('live: no provider ' + name);
  return found;
}
export const providerNames = () => PROVIDERS.map(p => p.name);
// The name the student is told for the voice service in use: `{ en, zh }`.
export const cloudOf = name => providerNamed(name).cloud;
// Who writes down each turn's sound word for word, whichever voice service the lesson uses: linggen.dev's `/api/hear`
// passes the clip to Qwen Cloud (Singapore) (the site's cloudHear.ts HEAR_MODEL, llm.ts UPSTREAM_BASE). The site decides
// it, not the lesson's provider, so it is not read from a provider entry; tests/live-page.test.mjs holds the two names equal.
export const HEARING_CLOUD = QWEN_CLOUD;
// Whether this file speaks the wire of the provider the engine named.
export const hasDialect = name => PROVIDERS.some(p => p.name === name);

// A sound's type as a provider writes it ("audio/pcm;rate=24000") -> 24000; otherwise the provider's own rate.
function rateOf(type, fallback) {
  const hit = /rate=(\d+)/.exec(String(type || ''));
  return hit ? Number(hit[1]) : fallback;
}

// A duration as a service writes it ("50s", "1.5s", or a number of seconds) -> milliseconds, or null.
function durationMs(value) {
  if (typeof value === 'number' && isFinite(value)) return Math.round(value * 1000);
  const hit = /^(\d+(?:\.\d+)?)s$/.exec(String(value || ''));
  return hit ? Math.round(Number(hit[1]) * 1000) : null;
}

// ---- frames ---------------------------------------------------------------------------------------------
export function setupFrame(provider, { model, instruction, tools = [], handle = null } = {}) {
  if (!isText(model)) throw new TypeError('live: setupFrame needs the model the engine named');
  if (!isText(instruction)) throw new TypeError('live: setupFrame needs an instruction');
  return providerNamed(provider).setup({ model, instruction, tools, handle });
}
// What the page hands the engine when it asks a grant for a connection: the session's setup in the provider's own
// shape, without the model. The page passes it on unread.
export function sessionAsk(provider, { instruction, tools = [], handle = null } = {}) {
  if (!isText(instruction)) throw new TypeError('live: sessionAsk needs an instruction');
  return providerNamed(provider).ask({ instruction, tools, handle });
}
export const micFrame = (provider, base64Pcm) => providerNamed(provider).mic(base64Pcm);
export const micEndFrames = provider => providerNamed(provider).micEnd();
export const textFrames = (provider, text) => providerNamed(provider).text(text);
// Stop the reply being made (only while one is).
export const stopFrames = provider => providerNamed(provider).stop();
// A line the student typed in a spoken lesson: what she is saying is stopped first (`making`: a reply is being made now).
export const typedFrames = (provider, text, making) => (making ? providerNamed(provider).stop() : []).concat(providerNamed(provider).text(text));
// The answers to her tool calls, `[{ id, output }]`, and whether she goes on speaking.
export const toolFrames = (provider, answers, goOn) => providerNamed(provider).tool(answers, goOn);
// The talk goes on as something else (apply.mjs `part`): the running session's new instruction and tools, then she opens it.
export const changeFrames = (provider, { instruction, tools }) => providerNamed(provider).change({ instruction, tools });
// Whether the provider can do that: a page turns a talk into something else only then.
export const canChange = provider => providerNamed(provider).change({ instruction: '', tools: [] }).length > 0;
export const nudgeFrames = provider => providerNamed(provider).nudge();
// Tell her something from outside the talk, for her to say now (only while nobody speaks).
export const noteFrames = (provider, text) => providerNamed(provider).note(text);
// Have her say one line of the lesson's now, `{ tag, say }` (LISTEN_LINES; only while nobody speaks).
export const sayFrames = (provider, { tag, say }) => providerNamed(provider).say(tag, say);
// Put something in her context with no reply asked for (only between her replies). None for a service that cannot be told.
export const asideFrames = (provider, text) => providerNamed(provider).aside(text);
// Tell her where her voice stopped (heardOf below): put before the turn that stopped it (`after`: that turn's student_done), or at
// the end of the talk (null). None for a service that cannot be told.
export const cutFrames = (provider, after, { heard, unheard }) => providerNamed(provider).cut(after, cutText(heard, unheard));
// Take parts of a reply nobody heard out of the talk the service keeps (their `ling_item` ids).
export const forgetFrames = (provider, ids) => providerNamed(provider).forget(ids);
// Whether the service says at every turn where in the sound the student began.
export const saysStart = provider => providerNamed(provider).saysStart === true;
// Whether the page stops her itself when the student speaks over her (voiceOf), because the service says it too late. One that
// says it in time (Gemini's `interrupted`) stops her by its own cut_off, and keeps track of what was heard itself.
export const pageStopsHer = provider => providerNamed(provider).stopsLate === true;
// The frames that open a talk: the tag her guide calls "the student pressed Begin", so she speaks first. A voice
// service waits for the student otherwise, and a lesson in which the teacher waits is not this teacher's.
export const START_TAG = '[start]';
export const openingFrames = provider => providerNamed(provider).text(START_TAG);
// The frames that ask her to close the lesson: the page sends them near the agreed length (the voice has no clock; the page's
// clock is `wrapUpAfterMs` below). A tag like the start tag, and her guide ("The shape of a lesson") says what it means.
export const WRAP_UP_TAG = '[wrap-up]';
export const wrapUpFrames = provider => providerNamed(provider).text(WRAP_UP_TAG);
// Whether the provider's setup waits for the service to open its session (`greeted`) rather than for the socket.
export const setupWaitsForGreeting = provider => providerNamed(provider).greets === true;

// ---- she is cut off --------------------------------------------------------------------------------------------
// Her voice comes much faster than it plays (a minute of it in five seconds), so the service believes everything was said; only the
// player knows what was heard. Three rules, pure, the page and the phone alike (live_wire.dart has the copy; the cases both run are
// tests/live-frames/alibaba.json `heard` and `listening`).
//
// WHAT WAS HEARD of a reply: `text` (tidy), `spokenMs` of her voice that came, `leftMs` of it not yet played when it stopped. A reply
// that came `whole` is measured by its own length. One still being made is not: its words run far ahead of its sound, so its sound is
// read at the `pace` (characters a ms) of her last whole reply (null: none yet, the slow FIRST_PACE). The error is always to the
// side of less: a word said twice is nothing, a word never heard is lost. `unheard` is empty when (almost) all was heard.
export const ALMOST_ALL_MS = 1000;
export const FIRST_PACE = 0.005; // Chinese is spoken at about this; English at three times it
export const SOUND_LATE_MS = 300; // from the player to the ear (a wireless headset)
const inWord = ch => ch !== undefined && ch > ' ' && ch < '\u2e80'; // scripts with no spaces may be cut anywhere
export function heardOf({ text, spokenMs, leftMs, whole, pace }) {
  if (whole && leftMs < ALMOST_ALL_MS) return { heard: text, unheard: '' };
  const heardMs = Math.max(0, spokenMs - leftMs - SOUND_LATE_MS);
  let at = Math.min(text.length, Math.floor(heardMs * (whole ? text.length / spokenMs : pace || FIRST_PACE)));
  while (at > 0 && inWord(text[at - 1]) && inWord(text[at])) at--;
  return { heard: text.slice(0, at).trim(), unheard: text.slice(at).trim() };
}
// What she is told of it. A hidden line of the student's, like [start]: told as the system she passed over it 9 times of 9; told so, she
// went on at a "yes" or a "no" and answered a question, 8 times of 8 (2026-12-04). It is in the talk for what comes AFTER: the
// reply to the turn that stopped her is made from the talk as it stood when the service heard that turn begin (measured).
export const CUT_TAG = '[cut off]';
export const cutText = (heard, unheard) => CUT_TAG + ' Your voice stopped here. '
  + (heard ? 'The last words the student heard: "…' + heard.slice(-80) + '"' : 'The student heard nothing of it.')
  + ' They did not hear: "' + unheard + '" If they only show that they follow (yes, okay, right, no, hm) or say nothing, say what they did not hear, from there, without starting again. If they answer, ask or tell you something, respond to that.';
// ONLY LISTENING: a turn that is nothing but a word people say while they listen. It never needs an answer: she goes on with the
// sound she had. A "no" counts only alone ("no, no" and "不对" are objections). Anything else is a turn, so a word missing here
// costs an unneeded answer, never an ignored student.
const FOLLOWS = /^(?:(?:(?:yes|yeah|yep|yup|uh huh|uh|um|huh|aha|ah+|oh+|m+h+m+|m+|h+m+|okay|ok|right|all right|alright|sure|good|very good|great|nice|cool|fine|wow|true|exactly|absolutely|definitely|of course|really|interesting|i see|i know|i understand|i agree|i think so too|i think so|understood|got it|makes sense|go on|please|that s (?:right|true|good|nice|great|interesting))\b|嗯|哦|噢|喔|啊|呃|唔|哈|对的|对|是的|是啊|是吗|是|好的|好吧|好|行|可以|没错|明白了|明白|懂了|知道了|我知道|我明白|了解|原来如此|继续|接着说|真的吗|真的|当然|有道理|同意|うん|ん)\s*)+$/;
const ONE_NO = /^(?:no|nope|nah|不是|不|没有)$/;
const MARKS = /[\s!-/:-@[-`{-~\u00a1-\u00bf\u2010-\u2027\u3000-\u303f\uff00-\uff20]+/g; // what is no word (isHerEcho too)
export function isListening(text) {
  const words = String(text || '').toLowerCase().replace(MARKS, ' ').trim();
  return FOLLOWS.test(words) || ONE_NO.test(words);
}
// WHILE A QUESTION ON THEIR SCREEN WAS ASKED ALOUD and is still open, no word is only listening: "yes", "可以", "好", "对", "okay" may be
// their answer to it, which she answers for them (the engine's text_side answer; design-one-agent-many-models § 11.1). So the turn is
// answered. isListening itself stays as it is. The phone's copy of this rule: live_talk.dart `_verdictOf`; both run alibaba.json `held`.
export const onlyListening = (text, cardAsked) => !cardAsked && isListening(text);

// ---- a line that keeps dying -----------------------------------------------------------------------------------------
// A dropped line is made again, and each new one costs a grant. A bad network drops now and then, and its talk must go on; a service that
// closes every line at once would be asked for ever. So a remade line that lived less than DROPS_SOON_MS is a SOON drop, and after
// DROPS_SOON_MOST of them in a row no other is made: the voice is gone, and the student is told. THE ONE RULE, pure; the phone's copy is
// live_wire.dart dropsSoon, and both run tests/live-frames/alibaba.json `drops`.
//   soon     the soon drops in a row before this one
//   livedMs  how long the line that dropped lived; null for one that was not remade (the first, or one the student asked for)
export const DROPS_SOON_MS = 15000;
export const DROPS_SOON_MOST = 2;
export const dropsSoon = (soon, livedMs) => (livedMs !== null && livedMs < DROPS_SOON_MS ? soon + 1 : 0);

// ---- they speak over her ----------------------------------------------------------------------------------------
// Hanli 2026-12-15: 「我主动打断了很多次, 是因为她说太快, 我没听懂」 — when the student speaks over her, her voice stops at once. A service
// that says so late (pageStopsHer) is not waited for: the page hears it on its own microphone (echo cancellation on), one piece of 100 ms
// at a time. THE ONE RULE, pure; the phone's copy is live_wire.dart VoiceCheck, and both run tests/live-frames/alibaba.json `speaks_over`.
//   a piece is VOICE when its level (RMS, 0..1) stands VOICE_OVER_FLOOR times over the room's floor. The floor follows a quieter piece at
//       once and a louder one by FLOOR_RISE a piece (a steady room is the floor within seconds), never under FLOOR_LEAST: nothing under
//       0.01 (−40 dBFS) is voice.
//   they SPEAK OVER HER once SPEAKS_OVER_PIECES pieces of voice came while her sound plays, pauses of up to VOICE_GAP_PIECES between
//       them kept. Measured on synthesised clips (`say`, 16 kHz, three voices each): 嗯, 对, 是的, "yes", "right", 好的, "uh huh" are 3 or 4
//       pieces ("uh huh" up to 6); 我没听懂, 再说一遍, 等一下, 慢一点, "again please", "sorry, I didn't understand" 6 to 19. So 500 ms: a
//       short word does not stop her; a longer "okay" or "mm hmm" (5 to 11) may, and then the turn is decided as for any cut ("she is
//       cut off": she goes on). A lone "what?" (3 or 4 pieces) does not: the service's own cut is left for it.
//   while the ECHO CANCELLER LEARNS HER, a piece counts toward stopping her only from UNSETTLED_LEAST: for her first UNSETTLED_OPENING
//       pieces of sound (counted only while her sound plays: that is when it learns), again for UNSETTLED_AFTER_CHANGE after the sound's
//       way out changed (the phone's volume or route; the page's microphone), and for UNSETTLED_OPENING after a turn that was her own
//       words (isHerEcho, below). Hanli 2026-12-21: 「ling先开口了. 但好像被我调音量给打断了」. Measured on his phone (phone log,
//       2026-12-20/21, speaker, voice processing on): her own voice stopped her at 0.037, 0.034, 0.020 and 0.010 over floors of
//       0.003, each within her first 2 s of sound in a talk, and the service then took a turn of "theirs" in her own words; he stopped
//       her in the same seconds at 0.093, 0.071 and 0.067 (at once still). His quieter voice later in a talk (0.021, 0.022) waits, in
//       those seconds, for the service's own cut (1 to 2.4 s later). A raised bar, never a mute.
// What it decides is only that she stops now. Whether what they said was a turn stays the service's and the caption's.
export const FLOOR_LEAST = 0.0025;
export const VOICE_OVER_FLOOR = 4;
export const FLOOR_RISE = 1.05;
export const SPEAKS_OVER_PIECES = 5;
export const VOICE_GAP_PIECES = 2;
export const UNSETTLED_LEAST = 0.05;
export const UNSETTLED_OPENING = 30;
export const UNSETTLED_AFTER_CHANGE = 10;
// After she was stopped so, the page waits for the service's word on the turn. Until it says the student began, the wait is
// TURN_UNHEARD_MS from their last voice: its start comes 1 to 4 s after the first word (above, student_starts), so at most 3.5 s after the
// last of a voice that stopped her (500 ms or more), and a short word it drops says nothing at all (tsmart1*.log). Once it said they
// began, the wait is TURN_VERDICT_MS from their last voice (a start it never closes, measured 2026-12-04 in tsmart2b.log; a learner's
// pause inside a turn is not taken for an end). No word within the wait: it heard no turn, as if it took one back (she goes on). Then
// the page stops her by voice no more until the service takes a turn of theirs: a voice it never confirms (her own echo on a speaker, a
// long "okay") cuts her once, never in a loop.
export const TURN_UNHEARD_MS = 4000;
export const TURN_VERDICT_MS = 10000;
export const voiceStart = () => ({ floor: FLOOR_LEAST, count: 0, gap: 0, voiced: false, over: false, unsettled: UNSETTLED_OPENING });
// The next piece: its `level`, and whether her sound plays now. `over`: they speak over her, said once a run. `unsettled`: pieces of
// her sound left while the echo canceller learns her.
export function voiceOf(was, level, herSound) {
  const voiced = level >= was.floor * VOICE_OVER_FLOOR;
  const counts = voiced && (was.unsettled === 0 || level >= UNSETTLED_LEAST);
  const floor = Math.max(FLOOR_LEAST, Math.min(level, was.floor * FLOOR_RISE));
  let count = was.count;
  let gap = was.gap;
  if (!herSound) { count = 0; gap = 0; } else if (counts) { count++; gap = 0; } else if (++gap > VOICE_GAP_PIECES) { count = 0; gap = 0; }
  const unsettled = herSound && was.unsettled > 0 ? was.unsettled - 1 : was.unsettled;
  return { floor, count, gap, voiced, over: herSound && counts && count === SPEAKS_OVER_PIECES, unsettled };
}
// The echo canceller must learn her again for at least `pieces` of her sound (UNSETTLED_AFTER_CHANGE, UNSETTLED_OPENING).
export const voiceUnsettle = (was, pieces) => ({ ...was, over: false, unsettled: Math.max(was.unsettled, pieces) });

// ---- her own echo -----------------------------------------------------------------------------------------------
// THE ONE RULE of whether the turn that stopped her was her own voice come back (the phone's copy is live_wire.dart isHerEcho; both run
// tests/live-frames/alibaba.json `echo`). On a speaker, before the echo canceller learnt her, her voice reaches the microphone: it may
// stop her (above), and the service then takes it for a turn of theirs and captions her own words (his phone, 2026-12-20/21: her line
// "Hi! Let's practice small…", "their" turn "Let's practice some."; "Yes, I can hear…" / "Yes, I can hear you."; "Yes, I can…" / "Yes, I
// can."). Such a turn is no turn: she goes on, as after only listening ("she is cut off").
//   `theirs` (the caption of the turn that stopped her) has at least ECHO_LEAST words, and ECHO_SHARE of them are in `hers` (what of her
//   line had played). A script with no spaces (Chinese, Japanese) counts each pair of characters as a word. And their voice stopped with
//   hers: `afterMs`, how long the microphone heard it go on once her sound stopped, is ECHO_AFTER_MS at most (an echo ends with her: 0,
//   0, 200 ms measured; his turns that stopped her went on 2.7 and 9.7 s). So a student saying her line along with her, who goes on
//   once she stopped, is answered. Only the turn that stopped her is asked, and only against what she had said: a student repeating
//   her line after she finished is a turn as ever, and one with words of their own around hers ("Yes, I can hear you" to her "Can you
//   hear me") is too. Shorter turns are never echo: "听得见" over her "听得见" is answered (a word missing here costs an answer to her
//   own words, never an ignored student).
export const ECHO_LEAST = 3;
export const ECHO_SHARE = 2 / 3;
export const ECHO_AFTER_MS = 500;
function echoWords(text) {
  const out = [];
  for (const match of String(text || '').toLowerCase().replace(MARKS, ' ').matchAll(/[\u2e80-\uffff]+|[^\u2e80-\uffff]+/g)) {
    const run = match[0].trim();
    if (!run) continue;
    if (run.charCodeAt(0) < 0x2e80) { out.push(...run.split(' ')); continue; }
    if (run.length === 1) out.push(run);
    for (let i = 0; i + 1 < run.length; i++) out.push(run.slice(i, i + 2));
  }
  return out;
}
export function isHerEcho(theirs, hers, afterMs) {
  if (afterMs > ECHO_AFTER_MS) return false;
  const words = echoWords(theirs);
  if (words.length < ECHO_LEAST) return false;
  const own = new Set(echoWords(hers));
  return words.filter(w => own.has(w)).length >= words.length * ECHO_SHARE;
}

// The bytes of UTF-8 text -> the text (a frame may arrive as a binary message). No TextDecoder: not every runtime has one.
function utf8Text(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    let code;
    let size;
    if (b < 0x80) { code = b; size = 1; } else if (b >= 0xf0) { code = b & 0x07; size = 4; } else if (b >= 0xe0) { code = b & 0x0f; size = 3; } else { code = b & 0x1f; size = 2; }
    for (let j = 1; j < size; j++) code = (code << 6) | (bytes[i + j] & 0x3f);
    out += String.fromCodePoint(code);
    i += size;
  }
  return out;
}

// A frame as the socket gave it -> the parsed object, or null when it is not one.
function frameObject(frame) {
  if (isObject(frame) && !(frame instanceof ArrayBuffer) && !ArrayBuffer.isView(frame)) return frame;
  let text = frame;
  if (frame instanceof ArrayBuffer) text = utf8Text(new Uint8Array(frame));
  else if (ArrayBuffer.isView(frame)) text = utf8Text(new Uint8Array(frame.buffer, frame.byteOffset, frame.byteLength));
  if (typeof text !== 'string') return null;
  try {
    const parsed = JSON.parse(text);
    return isObject(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
}

// What a server frame means: a list of EVENTS (empty for a frame that means nothing to a lesson, or is not one).
export function meaningOf(provider, frame) {
  const entry = providerNamed(provider);
  const object = frameObject(frame);
  return object ? entry.meaning(object) : [];
}

// What one talk used: the sum of its usage events, however many connections it took. `replies` counts the events; a
// token field is there once any event gave it, and is the sum of the events that gave it (never a guess for the ones
// that did not). Numbers only; the same names as the session record's `usage` (core/records.mjs USAGE_TOKENS).
export const noUsage = () => ({ replies: 0 });
export function addUsage(sum, event) {
  const next = { ...sum, replies: sum.replies + 1 };
  for (const field of USAGE_FIELDS) {
    if (Number.isInteger(event[field]) && event[field] >= 0) next[field] = (next[field] || 0) + event[field];
  }
  return next;
}

// ---- the grant: what the engine and Linggen Cloud's site say of a lesson, read in ONE place -----------------------------
// POST /api/live/token answers a grant `{ ws_url, model, max_minutes? }` or a refusal `{ error: <word>, limit? }`.
// `max_minutes` is the lesson's length cap, only when Linggen Cloud pays (an own key names none: no cap). No count of
// lessons is read: the engine may still pass one on from an older site, and it is ignored. The site cannot cut a socket,
// so the PAGE ends the lesson at the cap (linggensite functions/api/_lib/liveTokens.ts). The refusals below are the
// site's (402 not_subscribed, 429 lessons_used | daily_cap) and the engine's (409 no_key, 429 slow_down), each a word.
// The word `not_subscribed` is told apart by the `limit` beside it (`trial`: the free trial is used up; `trial_lessons`:
// its one spoken lesson is used) in refusalCode below, the one reading of it. The page has a label for each code the
// reading gives; every other refusal, or none, is `grant_failed`.
const GRANT_WORDS = Object.freeze(['not_subscribed', 'lessons_used', 'daily_cap', 'slow_down', 'no_key']);
// The trial's two cases, by the `limit` the engine names beside `not_subscribed` (also on `GET /api/live`'s `why`).
export const TRIAL_LIMITS = Object.freeze({ trial: 'trial_used', trial_lessons: 'trial_lesson_used' });
// Codes that return the page to Today, not the raw words accepted from the wire.
export const GRANT_REFUSALS = Object.freeze([...GRANT_WORDS, ...Object.values(TRIAL_LIMITS)]);
/** The code a page labels, for a refusal `word` and the `limit` beside it (none, or one this page does not know: the word itself). */
export function refusalCode(word, limit) {
  const trial = word === 'not_subscribed' && Object.keys(TRIAL_LIMITS).includes(limit);
  return trial ? TRIAL_LIMITS[limit] : word;
}
const isWhole = (x, least) => Number.isInteger(x) && x >= least;
/** `{ status, body }` of the engine's grant answer (null: it could not be reached) -> `{ ok: true, wsUrl, model, maxMinutes }` or `{ ok: false, code }`. */
export function grantOf(reply) {
  const body = reply && isObject(reply.body) ? reply.body : {};
  const yes = reply && reply.status >= 200 && reply.status < 300;
  if (yes && isText(body.ws_url) && isText(body.model)) {
    return { ok: true, wsUrl: body.ws_url, model: body.model, maxMinutes: isWhole(body.max_minutes, 1) ? body.max_minutes : null };
  }
  const refused = reply && reply.status >= 400 && GRANT_WORDS.includes(body.error);
  return { ok: false, code: refused ? refusalCode(body.error, body.limit) : 'grant_failed' };
}

// THE LESSON'S CLOCK, from the grant's cap: when to warn (a minute before the end; none for a cap too short to leave
// a minute) and when to end, in ms after the first grant. The cap counts from the lesson's first grant, as the site's
// window does: a reconnect's grant does not restart it. `null`: no cap named.
export const LESSON_WARN_MS = 60000;
export function lessonClock(maxMinutes) {
  if (!isWhole(maxMinutes, 1)) return null;
  const end = maxMinutes * 60000;
  return { warnAfterMs: end >= 2 * LESSON_WARN_MS ? end - LESSON_WARN_MS : null, endAfterMs: end };
}

// WHEN TO ASK HER TO CLOSE, in ms after the first connection: this long before the lesson's agreed length (`agreedMinutes`,
// what Begin settled) she is asked to wrap up, so the aim's result, the homework and "press End" still fit. The length is
// never more than the grant's cap (`maxMinutes`) when there is one. null: no agreed length, or one too short to leave time.
export const WRAP_UP_LEAD_MS = 90000;
export function wrapUpAfterMs(agreedMinutes, maxMinutes = null) {
  if (!isWhole(agreedMinutes, 1)) return null;
  const length = isWhole(maxMinutes, 1) ? Math.min(agreedMinutes, maxMinutes) : agreedMinutes;
  const after = length * 60000 - WRAP_UP_LEAD_MS;
  return after >= WRAP_UP_LEAD_MS ? after : null;
}

// ---- the instruction -------------------------------------------------------------------------------------
// How Ling SPEAKS in a lesson: the spoken form only. How she TEACHES (she leads, reproaches, corrects) is ONE text,
// references/persona.md, which lesson.mjs hands to instructionFor. WHO she is is written nowhere in this skill.
const HOW_SHE_SPEAKS = [
  'This is a spoken lesson: you are heard, not read. Ask one question at a time, then wait. A pause is thinking: wait for it.',
  'No markup, no lists, no stage directions, nothing a voice cannot say; say numbers and dates in words.',
  'On [start], the student has just pressed Talk. Speak first, following your guide.',
];
const NOT_HERE = 'Wherever the guide below names Look, Fact, Analyse, Finding, Plan or a hidden tag other than [start] and [wrap-up], that is for after class: do not use them here.';
const ENDS_IT = 'You cannot leave the talk yourself: the student presses End on the page.';
// Wherever the talk is held, the Mac or the phone, her text side works beside her voice. What it is and what it does (all her tools,
// acting on what the student asks) is said once, by the holder's own prompt (engine prompts/voice.toml [manner], baked to the phone):
// this line names it and says nothing narrower (2026-12-11: "it keeps facts, looks things up" read as all it could do, and she said
// she could not play music while it played). Short: the longest lesson's text must still fit PLACE_CHARS (tests/live.test.mjs). Never
// "no other tool": she always has her text side (tests/live.test.mjs holds it).
const HER_HANDS = `You have the blackboard in this talk, and your text side beside you. ${NOT_HERE} The homework you give is only spoken. Use text_side to ask it anything, in the lesson or outside it, to read it, or to have it remember. Say that you have saved something only after it succeeded. ${ENDS_IT}`;

// THE BLACKBOARD. The student looks at a classroom with a blackboard, and hers is the only writing on it. One tool; what she may
// write is a closed set of kinds (BOARD_KINDS), read by board.mjs on the page and its copy on the phone. The schema goes to the voice
// service as it is: Begin and Resume hand it over (lesson.mjs), so a phone needs no copy of it.
export const BOARD_KINDS = Object.freeze(['pattern', 'example', 'correction']);
export const WRITE_BOARD = 'write_board';
const BOARD_TOOL = Object.freeze({
  name: WRITE_BOARD,
  description: 'Write one short thing on the blackboard the student sees.',
  parameters: {
    type: 'object',
    properties: {
      kind: { type: 'string', enum: BOARD_KINDS.slice(), description: 'pattern: how the form is built; example: one sentence; correction: a better form of what the student just said' },
      text: { type: 'string', description: 'what is written: a few words or one short sentence' },
      wrong: { type: 'string', description: 'only for a correction: the part the student said, as they said it' },
    },
    required: ['kind', 'text'],
  },
});
// A talk turns from one thing into another when she says so: the student wants the lesson now; the lesson is over. The page then asks the
// door (apply.mjs `part`) and gives the voice what it answers.
export const START_LESSON = 'start_lesson';
export const LESSON_OVER = 'lesson_over';
export const NEXT_UNIT = 'next_unit';
const nothing = Object.freeze({ type: 'object', properties: {}, required: [] });
const START_TOOL = Object.freeze({ name: START_LESSON, description: 'Start the lesson now. Only when the student says they want to take the lesson now.', parameters: nothing });
const OVER_TOOL = Object.freeze({ name: LESSON_OVER, description: 'The lesson is over before its time: call it once, when the student wants to stop and you have closed the lesson.', parameters: nothing });
const NEXT_TOOL = Object.freeze({ name: NEXT_UNIT, description: "The student already has today's point: both sentences of their first try used it right, before you taught anything. Call it then, instead of teaching or practising that point. It gives you the next unit's card to teach.", parameters: nothing });
// THE LISTENING STEP. A unit whose VOA lesson has a recording (tools/voa-audio.mjs) has one, on a device that holds the file (apply.mjs
// listenOf decides, from what the device says it holds: the card's `listen`). The page or the phone plays it when she calls this, and
// has her ask about it when it is over (LISTEN_LINES): she hears none of it. No recording held, no tool and no line: the step is not there.
// She cannot be trusted to remember it: on build 77 (2026-12-21) she said "Now, let's listen" and never called it, and on 2026-12-22, 18
// lessons on the real voice, she started it herself 0 times of 10 (7 cues with no call, 3 forgotten) and refused it 3 times of 8 when asked.
// So the DEVICE knows whether it has played, and listenAfter below decides, as each reply of hers ends, whether it starts it.
export const PLAY_RECORDING = 'play_recording';
const LISTEN_TOOL = Object.freeze({ name: PLAY_RECORDING, description: "Play the unit's VOA recording to the student, once, right after you teach the point; and at once whenever they ask to hear it. Only calling it plays it: saying so plays nothing. Say \"Now, let's listen\" first, then call it in the same reply. You hear none of it; you are told when it has ended or was stopped.", parameters: nothing });
const listensIn = card => Boolean(card && (card.listen || (card.then && card.then.listen)));
/** The voice's tools for the talk as it stands (`look`: the teacher's picture), as the service takes them: a page or a phone passes them on unread. */
export function voiceTools(look) {
  if (look.free_talk) return ['open', 'more'].includes(look.free_talk.lesson) ? [BOARD_TOOL, START_TOOL] : [BOARD_TOOL];
  if (!(look.open_talk && look.open_talk.aim)) return [BOARD_TOOL]; // a first meeting is ended by the student
  const card = look.course_lesson;
  return [BOARD_TOOL, ...(card && card.then ? [NEXT_TOOL] : []), ...(listensIn(card) ? [LISTEN_TOOL] : []), OVER_TOOL];
}
// Her line of the step, on the card (courseLines) and on the next unit's card (nextUnit); how to do it is the tool's description. This
// short: the longest lesson's text was within PLACE_CHARS by 42 characters before it (tests/live.test.mjs measures it with this line in).
// `offered`: the voice holds the tool in this talk (the other unit has a recording) while this unit has none: said, or she announced one.
const NO_RECORDING = 'This unit has no recording.';
const listenLine = (listen, offered) => (listen ? 'After teaching, call play_recording.' : offered ? NO_RECORDING : '');
/**
 * What a page or a phone needs to play the step, or null when the lesson has none: the clip of today's unit (null when only the next unit
 * has one), `words` (her call is answered with one), `lines` (what the device has her say, below) and `hears` (LISTEN_HEARS).
 */
export function listeningOf(look) {
  const card = !look.free_talk && look.course_lesson;
  if (!listensIn(card)) return null;
  return { clip: card.listen || null, hears: LISTEN_HEARS, lines: LISTEN_LINES, words: {
    plays: 'It is playing now. Say nothing until you are told it is over.',
    none: 'Nothing plays: this unit has no recording. Say so in a few words if they asked for it, and go on with the lesson, with no word about listening.',
    again: 'It has played already and they did not ask to hear it again: nothing plays. Go on with the lesson, with no word about listening.',
  } };
}
// HER LINES OF THE STEP. A note of what to say was read aloud whole once in 7 (2026-12-22). So the talk gets only a `tag`, a hidden line of
// the student's like [start], which is also how she knows later what happened; what she is to say to it stands in that one reply's own
// instructions (sayFrames), which are in no message, with her tools shut. Measured on two lessons' real words: the line came word for word
// 16 times of 16; with a bare fact in place of the tag 4 of 8 (she went on with the lesson), with her tools open she called play_recording.
//   none: nothing to play; heard, stopped: it played to its end, or the student stopped it
const lineTo = (tag, why, line) => ({ tag, say: `You are the teacher in a spoken lesson. ${why}, and the lesson waits for one line from you. Answer ${tag} with this line, word for word, and nothing else: "${line}"` });
const LISTEN_LINES = Object.freeze({
  none: lineTo('[no recording here]', 'There is no recording to play', 'There is no recording for this one. Shall we go on?'),
  heard: lineTo('[recording over: they heard all of it]', 'The recording is over', 'How much of it did you follow?'),
  stopped: lineTo('[recording over: they stopped it]', 'The recording is over', 'Do you want to go on with the lesson?'),
});
// WHAT IS HEARD OF THE STEP, as patterns both the page and the phone compile (case ignored, a curly apostrophe read as a straight one; only
// what JavaScript's and Dart's RegExp read alike).
const RECORDING = '\\b(?:recording|audio|voa)\\b';
const LISTEN_HEARS = Object.freeze({
  // Hers: she announces it ("Good. Now, let's listen to the recording."), and never "Let's listen to your sentence again."
  cue: `\\blet(?:'s| us) (?:now )?listen(?:(?: now| together| first| to it)*\\s*(?:[.!:,\\u2026]|$)| to [^.?!]*${RECORDING})`,
  // Hers: the practice begins, so the teaching is over.
  practice: "\\bpracti[sc]e\\b|\\brepeat after me\\b|\\brole[- ]?play\\b|\\bspot my mistake\\b|\\blittle game\\b",
  // Theirs: they ask to hear it. A request only; a sentence that tells of a recording ("I listened to a recording") is not one.
  asks: `\\b(?:can|could|will|would|may) (?:you|we|i)\\b[^.?!]*\\b(?:play|hear|listen to|start|put on)\\b[^.?!]*${RECORDING}`
    + `|(?:^|[.?!,]\\s*|\\b(?:please|now|just|ok|okay|and|so|then)\\s+)(?:play|start|let me (?:hear|listen to)|let's (?:play|hear|listen to))\\b[^.?!]*${RECORDING}`
    + `|\\bi(?:'d like| would like| want| wanna|'d love) (?:to )?(?:hear|listen to|play)\\b[^.?!]*${RECORDING}`
    + '|\\brecording (?:that )?(?:i|we) can (?:hear|listen|play)\\b'
    + '|[放播听][^。？！，]{0,8}(?:录音|音频)|(?:录音|音频)[^。？！]{0,6}[放播听]',
  // Theirs: words that turn such a request into something else (not now, not at all, or of the past).
  not_now: "\\b(?:don't|do not|didn't|did not|doesn't|not|never|skip|stop|later|after|before|without|why|yesterday)\\b|不|别|没|等|以后|之后|跳过|停|昨天|刚才|[放播听完]了|过",
  // Theirs: once it has played, a call of hers stands only on one of these, or on a request.
  again: '\\b(?:again|once more|one more time|replay|play it)\\b|再|重放|重播',
  // Theirs: no recording, or the practice now. The device then starts nothing by itself in this unit.
  declines: "\\b(?:skip|don't (?:want|need|play))\\b[^.?!]*\\b(?:recording|audio|listen|listening)\\b"
    + '|\\bno (?:recording|audio|listening)\\b'
    + "|\\b(?:let's|can we|could we|i want to|i'd like to) (?:just )?(?:practi[sc]e|play (?:a|the) game|do the role)"
    + '|(?:跳过|不要|不想|不用|别|先不)[^。？！]{0,6}(?:录音|音频|听|放)|直接[^。？！]{0,4}(?:练|玩)',
});
const hears = (listening, what, text) => new RegExp(listening.hears[what], 'i').test(String(text || '').replace(/\u2019/g, "'"));
export const asksToListen = (listening, theirs) => hears(listening, 'asks', theirs) && !hears(listening, 'not_now', theirs);
export const declinesListening = (listening, theirs) => hears(listening, 'declines', theirs);
/**
 * THE ONE RULE of when the device starts the unit's recording without her call, asked as a reply of hers ends (and when the caption of the
 * turn it answers comes after it). The phone's copy is board.dart Listening.after; both run tests/listen-cases.json.
 *   said    her reply; theirs: the turn it answers ('' none); clip: whether the unit she is at has a recording
 *   played  it has played in this unit (or was tried); declined: they want none; taught: she wrote the point's pattern in an earlier reply
 * -> 'start'  she announced it: it plays once her voice is out
 *    'now'    they asked and she put it off, or it is due and she went on to the practice: her voice stops, and it plays
 *    'none'   she announced one this unit does not have: she says so
 *    null     nothing
 */
export function listenAfter(listening, { said, theirs = '', clip, played, declined, taught }) {
  if (!listening) return null;
  const cue = hears(listening, 'cue', said) && !/\?\s*$/.test(said); // "Now, let's listen. Ready?" waits for their answer
  const asked = asksToListen(listening, theirs);
  if (!clip) return cue && !played ? 'none' : null;
  if (cue && (!played || asked)) return 'start';
  if (asked) return 'now';
  return taught && !played && !declined && hears(listening, 'practice', said) ? 'now' : null;
}
/** Whether her call of play_recording plays: once a unit, and again only for the student (`theirs`: null while their caption is on its way). */
export const callPlays = (listening, { played, theirs }) => !played || theirs === null || asksToListen(listening, theirs) || hears(listening, 'again', theirs);
// She called next_unit at "Yes, I'm ready.", before any try, and today's unit was skipped (real voice, 2026-12-22). Their first try comes
// after that yes, so with fewer than NEXT_AFTER turns of theirs heard her call is answered with NEXT_EARLY and the lesson stays where it is.
const NEXT_AFTER = 2;
const NEXT_EARLY = "Not yet: they have not tried today's point. Ask its speaking check and hear their two sentences first.";
/**
 * The unit the lesson goes on to when the student already has today's point, or null: its place and point for the board's heading, and
 * `card`, what her call of next_unit is answered with. She has the card only then: with both cards in front of her the voice taught the
 * first one anyway (2026-12-03).
 */
export function nextUnit(look) {
  const then = !look.free_talk && look.course_lesson && look.course_lesson.then;
  if (!then) return null;
  const { unit, band, number, total, listen } = then;
  return { band, number, total, point: unit.point.name, ...(listen ? { listen } : {}), after: NEXT_AFTER, early: NEXT_EARLY, card: [
    "They have today's point. Say so in a few words and go on: this unit is the lesson's now, to its end. Never ask for the old point again. Name the new point, write its pattern and an example on the blackboard, and teach it in this same turn: the rule, two examples, one question.",
    `Unit ${number} of ${total}: ${unit.can_do}`,
    `Point: ${unit.point.name}\nRule: ${unit.point.rule}`,
    ...unit.point.examples.map(example => '- Example: ' + example),
    'Phrases: ' + unit.phrases.slice(0, 4).join('; '),
    'Speaking check: ' + unit.check,
    ...lifeLines(unit),
    listenLine(listen, listensIn(look.course_lesson)),
  ].filter(Boolean).join('\n') };
}
// HER TOOLS IN A TALK THE ENGINE HOLDS: the lesson's own above, answered by the page, and every one the engine gives her, answered by the
// engine. The app's six are the engine's to give at this place too, but they are for after class (NOT_HERE; Progress is Ling's read of the
// lessons from outside, so in the lesson itself Look is hers): in the talk the record is written from what is said. A name of the page's own is never the engine's (tests/live-seat.test.mjs holds the two apart).
export const AFTER_CLASS_TOOLS = Object.freeze(['Look', 'Fact', 'Analyse', 'Finding', 'Plan', 'Progress']);
export const PAGE_TOOLS = Object.freeze([WRITE_BOARD, START_LESSON, LESSON_OVER, NEXT_UNIT, PLAY_RECORDING]);
export function toolsInTalk(own, engines) {
  const hers = (Array.isArray(engines) ? engines : []).filter(t => isObject(t) && !AFTER_CLASS_TOOLS.includes(t.name) && !PAGE_TOOLS.includes(t.name));
  return own.concat(hers.map(({ name, description, parameters }) => ({ name, description, parameters })));
}
// What her call of one of the engine's tools is answered with, `{ state, result? }` as the engine says it: what it gave, or that it is not
// over. A failure is told to her as one.
const NOT_OVER = Object.freeze({
  working: 'It is still running. Say so in a few words and go on with the talk: the result is given to you when it comes.',
  waiting_for_yes: 'It needs their yes. The question is on their screen now: say in one sentence what you ask for, and that they answer it there. Nothing has happened yet.',
});
export const callOutput = ({ state, result }) => JSON.stringify(has(NOT_OVER, state) ? { state, note: NOT_OVER[state] } : { state, result: isText(result) ? result : '' });
// WHAT IS TOLD TO HER AT A QUIET MOMENT, as one word: what her calls gave and the questions they opened on the screen (`{ name, state,
// result }`), what her text side wants said (a view item, `{ section, text }`: its text begins with the text side's marker and is told as it
// is), and a line the student typed in the chat beside the talk (`{ typed }`). A question of her text side's is told alone (`asking`): it
// is a line of its own, never said in passing beside something else.
export const TYPED_IN_CHAT = 'They typed in the chat';
export const QUESTION_SECTION = 'question';
const lateLine = thing => {
  if (typeof thing.typed === 'string') return TYPED_IN_CHAT + (thing.typed ? ': "' + thing.typed + '"' : '') + '. Your text side answers it there, in writing. Say in a few words that the answer is in the chat.';
  if (isText(thing.section)) return isText(thing.text) ? thing.text : '';
  if (thing.state === 'waiting_for_yes') return 'Your call of ' + thing.name + ' needs their yes. ' + NOT_OVER.waiting_for_yes;
  return 'What your call of ' + thing.name + ' gave (' + thing.state + '): ' + (isText(thing.result) ? thing.result : 'nothing');
};
const ASK_IT = 'Ask them this now, as a sentence of its own: say what it asks for and the choices it offers. They may tap it on their screen, or answer you aloud. Then go on with the talk.';
// The card a call of hers answers with what they said aloud (the engine's `text_side` op answer), named as the view's question item
// names it (`card-…`); null for any other call.
export function cardAnsweredBy(name, args) {
  if (name !== 'text_side') return null;
  let asked = null;
  try { asked = typeof args === 'string' ? JSON.parse(args) : args; } catch { return null; }
  return asked && asked.op === 'answer' && isText(asked.card) ? 'card-' + asked.card.trim().replace(/^card-/, '') : null;
}
export const lateNote = things => (things.length === 1 && things[0].section === QUESTION_SECTION
  ? lateLine(things[0]) + '\n\n' + ASK_IT
  : things.map(lateLine).filter(Boolean).join('\n\n') + '\n\nTell them now, in a sentence or two, then go on with the talk.');

// Close only on [wrap-up] or their ask: on a scratch class 2026-12-18 she closed at 4 and 6 of 10 minutes, on qwen and on terra alike.
const LESSON_ENDS = 'Close (part 6) only on [wrap-up] or their ask to stop; parts done early: another round or game. Then say they may press End or stay and talk. If they stop before [wrap-up], close and call lesson_over that turn.';
const LESSON_STANDS = Object.freeze({
  more: 'They have had a lesson today: do not offer one; if they ask for one more, start it.',
  taken: 'This talk has had its lesson: do not offer one. For another they begin a new talk.',
});
// What she knows of the course in a free talk (apply.mjs freeTalkOf): facts, and whether there is a lesson to offer.
function freeTalkLines(free) {
  return [
    free.band ? `Their course: ${free.band}; ${free.done} of its ${free.total} units done.` : '',
    free.last_point ? 'The last lesson taught: ' + free.last_point + '.' : '',
    free.lesson === 'open' ? "Today's lesson has not been taken yet" + (free.next_point ? '; it is about: ' + free.next_point : '') + '.' : LESSON_STANDS[free.lesson] || '',
  ].filter(Boolean);
}
// The board's own line on speaking is about the board alone. Her tools in a talk are instant (the engine's voice.toml [manner] and
// [instant], which names these four from SKILL.md live.instant), and what she says around a call is the engine's to say: a lesson's
// text must not forbid speaking of a tool (tests/live.test.mjs).
const THE_BOARD = `THE BLACKBOARD. The student sees a blackboard, not your words, and it is empty until you write on it with write_board. Write at these moments, each time they come:
- You teach a point: call write_board twice before you speak, once with the pattern (how the form is built, like "used to + verb") and once with one example. Then say the rule.
- You correct a sentence: call write_board with the correction, then say the better form.
- They need a word or an expression: write it as an example.
In your other turns write nothing. One short thing at a time; never the name of the point (it is already there), never a question. The board is instant: write on it without a word about it, and go on with the lesson in the same turn.`;

const FIRST_MEETING_OPENING = 'In a first meeting your guide gives you an opening (what Lingyu is and how it goes) that is longer than your usual turn: say it, then ask.';

// The sections of a stage guide that are about TALKING (the rest is the after-class review, the objection, the plan:
// the text model's work). A guide heading starts with one of these; a test holds this list to the guides.
export const TALK_SECTIONS = Object.freeze([
  'Open the talk yourself',
  'What you want to learn',
  'How to ask',
  'Your language, theirs',
  'What not to do now',
  'Closing',
  'The shape of a lesson',
  'Keeping a talk going',
  'Free talk',
  'Keeping them talking',
  'If the student starts another talk',
]);

// The talking sections of a guide, as written (`## heading` and its text), in the guide's order.
export function talkSectionsOf(guide) {
  if (!isText(guide)) return [];
  const sections = String(guide).split(/\n(?=## )/).filter(s => s.indexOf('## ') === 0);
  return sections.filter(s => TALK_SECTIONS.some(h => s.indexOf('## ' + h) === 0)).map(s => s.trim());
}

const LANGUAGE_NAMES = Object.freeze({ en: 'English', zh: 'Mandarin Chinese (普通话)' });
const MAX_WEAK_POINTS = 3; // the weak points to bring back: the stage guide's "at most three"
const MAX_WORDS = 8; // words due, to use in sentences
// WHAT IS TOLD OF THE STUDENT GIVES WAY, never the instruction: the records keep a line of theirs at any length, and the engine takes a
// lesson's text of PLACE_CHARS at most (live-engine-cases.json; tests/live.test.mjs measures the longest lesson there can be). Every such
// text is told up to the first of these lengths; when the whole is too long, all of them up to the next.
export const PLACE_CHARS = 12000;
const TOLD_CHARS = Object.freeze([200, 120, 80, 50]);
const NOT_THEIRS = Object.freeze(['unit', 'then', 'briefing', 'guide']); // the course's and the guide's own texts, inside a Look
const clipped = (text, most) => (text.length > most ? text.slice(0, most - 1).trimEnd() + '…' : text);
function toldUpTo(value, most) {
  if (typeof value === 'string') return clipped(value, most);
  if (Array.isArray(value)) return value.map(v => toldUpTo(v, most));
  if (!isObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, NOT_THEIRS.includes(key) ? v : toldUpTo(v, most)]));
}

function factLines(look) {
  const facts = isObject(look.facts) ? look.facts : {};
  const known = Object.keys(facts).map(key => '- ' + key + ': ' + String(facts[key]));
  const missing = Array.isArray(look.missing_facts) && look.missing_facts.length ? ['Not known yet (learn these by asking, one at a time, as the talk allows): ' + look.missing_facts.join(', ') + '.'] : [];
  return (known.length ? ['What you know about the student:'].concat(known) : ['Nothing is noted about the student in their lessons yet.']).concat(missing);
}

function levelLine(look, language) {
  const level = isObject(look.level) ? look.level[language] : null;
  if (!isObject(level)) return 'Their level in this language: not judged yet.';
  return 'Their level in this language: about ' + level.low + ' to ' + level.high + (level.calibrating ? ', still being calibrated' : '') + '. Speak so they can follow.';
}

function planLines(look) {
  const out = [];
  const plan = isObject(look.plan) ? look.plan : null;
  if (plan && Array.isArray(plan.focus) && plan.focus.length) out.push('The plan you agreed with them focuses on: ' + plan.focus.join(', ') + '.');
  const today = isObject(look.today) ? look.today : {};
  const items = Array.isArray(today.items) ? today.items : [];
  if (items.length) out.push('Today: ' + items.map(i => (i.label || (i.kind === 'lesson' ? 'a lesson' : i.kind)) + ' (' + i.minutes + ' min)').join('; ') + '.');
  const words = (Array.isArray(today.words_due) ? today.words_due : []).slice(0, MAX_WORDS).map(w => w.text);
  if (words.length) out.push('Words they are learning: use a few of these in your own sentences, naturally, never as a quiz: ' + words.join(', ') + '.');
  return out;
}

// The weak points of this language to bring back inside the talk, most quoted first: each with its nature as the core
// named it and one of the student's own lines with the better form, so she can steer the talk to need it.
function weakLines(look, language) {
  const list = (Array.isArray(look.weaknesses) ? look.weaknesses : []).filter(w => w.language === language).slice(0, MAX_WEAK_POINTS);
  if (!list.length) return [];
  const lines = ['Weak points to bring back (name them as practice in the practice part; in free talk steer the talk so the structure is needed, without a drill):'];
  for (const w of list) {
    const quote = Array.isArray(w.quotes) && w.quotes.length ? w.quotes[w.quotes.length - 1] : null;
    lines.push('- ' + w.label + ' (' + w.nature + ')' + (quote ? ': they said "' + quote.text + '"; better: "' + quote.better + '"' : ''));
  }
  return lines;
}

function languageLines(look, language) {
  const name = LANGUAGE_NAMES[language] || language;
  const native = isObject(look.facts) && isText(look.facts.native_language) ? look.facts.native_language : null;
  return [
    'Speak ' + name + ', the language being taught, the whole lesson.' + (native ? ' When they are lost, say it simpler once, then explain in ' + native + ' in a sentence or two, then go back to ' + name + '.' : ' When they are lost, say it simpler once; if that does not help, ask which language is easiest for them, explain in a sentence, then go back.'),
  ];
}

// The words for the core's closed sets (records.mjs AIM_RESULTS, view.mjs HOMEWORK_STATES): this file imports nothing, so a
// test holds these keys equal to the core's. An open homework item is not "not done": she asks first.
export const AIM_RESULT_WORDS = Object.freeze({ met: 'met', partly: 'partly met', not_reached: 'not reached', not_checkable: 'not checkable from the talk' });
export const HOMEWORK_STATE_WORDS = Object.freeze({ open: 'not checked yet, so ask them first', done: 'done', not_done: 'not done' });

// The free key of a weak point that fits no declared kind: its words are the aim's own `other` label (core records.mjs OTHER_KEY;
// this file imports nothing, so a test holds the two equal).
export const OTHER_FOCUS_KEY = 'other';
const labelOf = (look, language, key, aim) => {
  if (key === OTHER_FOCUS_KEY) return isObject(aim) && isText(aim.other) ? aim.other : key;
  const found = (Array.isArray(look.weaknesses) ? look.weaknesses : []).find(w => w.language === language && w.key === key);
  return found ? found.label : key;
};
const daysAgo = n => (n === 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago');
const focusWords = (look, language, aim) => (isObject(aim) && Array.isArray(aim.focus) ? aim.focus : []).map(key => labelOf(look, language, key, aim)).join('; ');

// THE UNIT'S LIFE: its scene, dialogue and practice items, or the questions of its mock test (a track whose lesson is one; its ladder
// names the guide that runs it), all optional (a card without them is taught from its point alone). The
// ladders hold them; tests/ladder.test.mjs holds their shape and keeps what is told of one under LIFE_CHARS, so the longest lesson's text
// still fits PLACE_CHARS (tests/live.test.mjs). The settled card (courseLines) and the next unit's card (nextUnit) tell them the same way.
export const LIFE_CHARS = 1100;
export function lifeLines(unit) {
  const { scene, dialogue, practice, game, mock } = unit;
  const list = (label, items) => (Array.isArray(items) && items.length ? ['- ' + label + ': ' + items.join(' | ')] : []);
  const out = [];
  if (isObject(mock)) {
    const card = mock.part2;
    out.push(`Mock test, theme "${mock.theme}" (these questions are the whole test; ask each in your own words, never more):`,
      ...list('Part 1, one at a time', mock.part1),
      `- Part 2 cue card: ${card.topic} You should say: ${card.points.join('; ')}; and explain ${card.explain}.`,
      ...list('Part 3, one at a time, each with one follow-up', mock.part3));
  }
  if (isObject(scene)) out.push(`Scene: ${scene.place}; ${(scene.people || []).join(' and ')}; ${scene.task}.`);
  if (Array.isArray(dialogue) && dialogue.length) out.push('Dialogue (role-play, you one person, they the other):', ...dialogue.map(line => line.who + ': ' + line.text));
  if (isObject(practice)) {
    out.push('Practice (one kind a round):',
      ...list('Repeat', practice.repeat), ...list('Swap', practice.swap),
      ...list('Spot my mistake (you say it wrong)', (practice.spot || []).map(s => s.said + ' → ' + s.better)),
      ...list('Translate (you say the Chinese)', (practice.translate || []).map(t => t.zh + ' = ' + t.en)),
      ...list('Questions', practice.questions));
  }
  return out.concat(list('Games (part 5)', game));
}

// The settled card and review cues. The next unit's card comes when she calls for it (nextUnit).
function courseLines(card) {
  const { unit, review } = card;
  const { point } = unit;
  return [
    `Course position: ${card.band}, unit ${card.number} of ${card.total}; ${card.done ?? 0} of them done.`,
    `Today's unit (${unit.id}): ${unit.can_do}`,
    `Point: ${point.name}\nRule: ${point.rule}`,
    ...point.examples.map(example => '- Example: ' + example),
    ...point.slips.map(slip => '- Common mistake: ' + slip.said + ' → ' + slip.better),
    'Phrases: ' + unit.phrases.join('; '),
    'Speaking check: ' + unit.check,
    ...lifeLines(unit),
    listenLine(card.listen, listensIn(card)),
    card.then ? 'There is a next unit: next_unit gives you its card (part 3 says when).' : '',
    ...(card.briefing ? [
      `Course briefing: judged ${card.briefing.level.low}–${card.briefing.level.high}; working towards ${card.briefing.band}, ${card.briefing.total} units, one a lesson when it goes well.`,
      'By its end they can say: ' + card.briefing.can_do.map(x => x.replace(/\.$/, '')).join('; ') + '.',
      ...(card.briefing.rhythm ? [`Rhythm: ${card.briefing.rhythm.minutes_per_day} minutes a day, ${card.briefing.rhythm.days_per_week} days a week; they can change it any time, by telling you in the chat after the lesson.`] : []),
    ] : [
      review.last_point ? 'Last unit’s point (review question only): ' + review.last_point + (review.last_result && review.last_result !== 'met' ? '; they did not have all of it yet' : '') : '',
      review.weak_point ? `Earlier weak point (review only): ${review.weak_point.label}; said “${review.weak_point.said}”; better “${review.weak_point.better}”; ${review.weak_point.asked ? 'already asked' : 'not asked yet'}.` : '',
    ]),
  ].filter(Boolean);
}

// TODAY'S AIM AND LENGTH, from the open talk (apply.mjs settleAim made them at Begin). Nothing when the talk has none (a
// first meeting, the first review): she then opens as her guide says.
function aimLines(look, language) {
  const aim = isObject(look.open_talk) && isObject(look.open_talk.aim) ? look.open_talk.aim : null;
  if (!aim) return [];
  const focus = focusWords(look, language, aim);
  return ["Today's lesson is about " + aim.minutes + ' minutes.']
    .concat(focus ? ["Today's aim: practise " + focus + '.'] : [])
    .concat(isText(aim.note) ? ['The student brought their own subject: "' + aim.note + '".'] : []);
}

// THIS WEEK AGAINST THE PLAN. A planned day is missed only when it has PASSED without practice (core `week`: days_missed); a day still
// to come is not. So a Monday morning has no missed day, and she is told so, whatever the count of days practised so far
// (measured 2026-12-02: "practised on 0 days of 4 planned" invited a complaint about days that had not come).
function weekLines(week) {
  const days = n => n + ' day' + (n === 1 ? '' : 's');
  const minutes = week.minutes_planned === null ? '' : " (the week's plan: " + week.minutes_planned + ' minutes)';
  const out = ['- This week (from ' + week.week_start + '): practised on ' + days(week.days_practised) + ', ' + week.minutes_done + ' minutes' + minutes + '.'];
  if (week.days_planned === null || !Number.isInteger(week.days_missed)) return out;
  const ahead = Number.isInteger(week.days_ahead) ? week.days_ahead : 0;
  out.push('- Planned days this week: ' + week.days_planned + '; passed without practice: ' + week.days_missed + '; still to come: ' + ahead + '.'
    + (week.days_missed === 0 ? ' No planned day is missed yet: say nothing about missed days.' : ' Only these passed days count as missed.'));
  return out;
}

// WHAT IS ON RECORD, as facts the view gave (core `onRecord`): the one block she may hold the student to. No line is there
// that has no fact behind it; no fact, no block.
function recordLines(look, language) {
  const record = isObject(look.on_record) ? look.on_record : null;
  if (!record) return [];
  const out = ['On record (the facts you may hold the student to; of their past lessons you know nothing else):'];
  // The first course lesson opens with the briefing: nobody is held to an aim, homework or a plan's days from before the course was told to them.
  const briefing = Boolean(look.course_lesson?.briefing);
  const lesson = !briefing && isObject(record.last_lesson) ? record.last_lesson : null;
  if (lesson) {
    const aim = isObject(lesson.aim) ? lesson.aim : null;
    const result = isObject(lesson.aim_result) && has(AIM_RESULT_WORDS, lesson.aim_result.result) ? AIM_RESULT_WORDS[lesson.aim_result.result] : null;
    out.push('- Last lesson: ' + lesson.date + ', ' + daysAgo(lesson.days_since) + ', ' + lesson.minutes + ' minutes.'
      + (aim && aim.focus.length ? ' Its aim: ' + focusWords(look, language, aim) + (result ? '; the aim was ' + result + '.' : '; no result is recorded.') : ''));
  }
  const week = !briefing && isObject(record.week) ? record.week : null;
  if (week) out.push(...weekLines(week));
  for (const item of !briefing && Array.isArray(record.homework) ? record.homework : []) {
    out.push('- Homework from ' + item.given_on + ': "' + item.task + '", ' + (has(HOMEWORK_STATE_WORDS, item.state) ? HOMEWORK_STATE_WORDS[item.state] : item.state) + '.');
  }
  const goal = isObject(look.facts) && isText(look.facts.goal) ? look.facts.goal : null;
  if (goal) out.push('- Their goal: ' + goal);
  const wentWell = (Array.isArray(record.went_well) ? record.went_well : []).filter(isText);
  // A course lesson carries two unit cards: one good thing from last time is what there is room for.
  if (wentWell.length) out.push('- What went well in the last review (the only past praise you may give): ' + wentWell.slice(0, look.course_lesson ? 1 : wentWell.length).join('; '));
  const mood = isObject(record.mood_note) ? record.mood_note : null;
  if (mood) out.push('- Noted after the lesson of ' + mood.date + ': ' + mood.note);
  return out;
}

// THE TALK SO FAR, for a connection that remembers nothing (the line dropped and the service gave no handle): the
// newest lines, at most SOFAR_LINES and SOFAR_CHARS of them, under a heading that tells her to go on without greeting
// again (measured: with this she went on and knew what was said before the drop).
export const SOFAR_LINES = 40;
export const SOFAR_CHARS = 6000;
export const SOFAR_HEADING = 'The talk so far (the line dropped; go on from here without greeting again):';
const SPEAKER = Object.freeze({ teacher: 'Ling', student: 'Student' });
export function talkSoFarText(sofar) {
  const lines = (Array.isArray(sofar) ? sofar : []).filter(l => isObject(l) && isText(l.text) && SPEAKER[l.who]).map(l => SPEAKER[l.who] + ': ' + l.text);
  let kept = lines.slice(-SOFAR_LINES);
  let size = kept.reduce((n, l) => n + l.length + 1, 0);
  while (kept.length && size > SOFAR_CHARS) { size -= kept[0].length + 1; kept = kept.slice(1); }
  return kept.length ? SOFAR_HEADING + '\n' + kept.join('\n') : '';
}

// WHAT WAS SAID HERE BEFORE, for a voice the engine opened: the newest rows of the thread as the engine gave them, `[{ who: person|ling,
// text }]`, put behind its instruction. A new talk is given a few of them (FRESH_ROWS); one that goes on over a new connection, all.
export const FRESH_ROWS = 12;
export const BEFORE_HEADING = 'What was said here just before this talk (the newest last):';
const ROW_SPEAKER = Object.freeze({ ling: 'Ling', person: 'Student' });
export function rowsText(rows, goesOn) {
  const said = (Array.isArray(rows) ? rows : []).filter(r => isObject(r) && isText(r.text) && has(ROW_SPEAKER, r.who));
  const kept = goesOn ? said : said.slice(-FRESH_ROWS);
  return kept.length ? '\n\n' + (goesOn ? SOFAR_HEADING : BEFORE_HEADING) + '\n' + kept.map(r => ROW_SPEAKER[r.who] + ': ' + r.text).join('\n') + '\n' : '';
}

// WHAT HER TEXT SIDE TOLD HER, for a connection that remembers nothing (no handle): the view items she was given in this talk (live.js keeps
// them as they reached her), the newest last, at most STATE_CHARS of them, put after the talk so far. Its items' texts begin with the text
// side's marker already.
export const STATE_CHARS = 3000;
export const STATE_HEADING = 'What your text side told you in this talk (the newest last):';
export function stateText(items) {
  const lines = (Array.isArray(items) ? items : []).filter(i => isObject(i) && isText(i.text)).map(i => '- ' + i.text);
  let kept = lines;
  let size = kept.reduce((n, l) => n + l.length + 1, 0);
  while (kept.length && size > STATE_CHARS) { size -= kept[0].length + 1; kept = kept.slice(1); }
  return kept.length ? '\n\n' + STATE_HEADING + '\n' + kept.join('\n') + '\n' : '';
}

// What the voice is told of the lesson. `look`: the door's Look reply (the teacher's own picture of the lesson); `persona`: how
// she teaches (references/persona.md), whole; `guide`: the stage's guide (Look's `guide` when it carried one); `language`: the
// talk's language (en, zh). The same text on every device: it is the place's part of her words, never who she is.
export function instructionFor({ look, persona, guide, language } = {}) {
  if (!isObject(look) || look.ok !== true) throw new TypeError('live: instructionFor needs a Look reply that is ok');
  if (!isText(persona)) throw new TypeError('live: instructionFor needs the persona');
  if (!Object.prototype.hasOwnProperty.call(LANGUAGE_NAMES, language)) throw new TypeError('live: no language ' + language);
  const talk = talkSectionsOf(isText(guide) ? guide : look.guide);
  const lesson = most => lessonText({ look: toldUpTo(look, most), persona, talk, language });
  return TOLD_CHARS.map(lesson).find(text => text.length <= PLACE_CHARS) || lesson(TOLD_CHARS[TOLD_CHARS.length - 1]);
}
function lessonText({ look, persona, talk, language }) {
  const parts = [
    persona.trim(),
    HOW_SHE_SPEAKS.concat([HER_HANDS], look.stage === 'first_meeting' ? [FIRST_MEETING_OPENING] : []).join('\n'),
    languageLines(look, language).join('\n'),
    look.free_talk ? freeTalkLines(look.free_talk).join('\n') : aimLines(look, language).concat(look.course_lesson ? courseLines(look.course_lesson) : []).join('\n'),
    look.free_talk ? '' : recordLines(look, language).join('\n'),
    ['About the student (stage: ' + look.stage + ').'].concat(factLines(look), [levelLine(look, language)]).join('\n'),
    look.course_lesson || look.free_talk ? '' : planLines(look).join('\n'),
    look.course_lesson || look.free_talk ? '' : weakLines(look, language).join('\n'),
    talk.length ? 'How you talk at this stage (from your guide):\n\n' + talk.join('\n\n') : '',
    THE_BOARD,
    look.course_lesson || (look.open_talk && look.open_talk.aim && !look.free_talk) ? LESSON_ENDS : '',
  ];
  return parts.filter(Boolean).join('\n\n') + '\n';
}

// The language a turn is heard in, named from the script of the service's caption: a learner speaks English and their
// own language by turns, and a recogniser left to guess writes Chinese down as English sounds. Latin script: it guesses.
export const AUTO_LANGUAGE = 'auto';
const SCRIPTS = Object.freeze([[/[\u3040-\u30ff]/, 'ja'], [/[\uac00-\ud7af]/, 'ko'], [/[\u3400-\u9fff]/, 'zh']]);
export function languageOfCaption(caption) {
  const found = SCRIPTS.find(([script]) => script.test(caption || ''));
  return found ? found[1] : AUTO_LANGUAGE;
}
