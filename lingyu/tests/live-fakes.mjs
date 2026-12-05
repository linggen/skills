// live-fakes.mjs — the fakes a browser run of a LIVE (spoken) talk needs, shared by live-flow.mjs (live.js on a bare
// test page) and live-page-flow.mjs (the app's own page on a scratch engine). Not a repo test; it imports nothing of
// Playwright and starts nothing by itself.
//
//   fakeMicrophone(dir)          a WAV of a student's sentence (`say` + `afconvert`), or null without them
//   browserArgs(wav)             Chromium's flags for the fake microphone and for sound without a gesture
//   createFakeEngine()           answers the engine's live addresses as the engine's other branch does:
//                                GET /api/live (the providers in `state.order`, the engine's order of preference),
//                                POST /api/live/token, GET and POST /api/stt (the hearing, scripted); the five routes of a
//                                talk by `talks` (live-talks-fake.mjs)
//   createFakeService()          the voice services, each speaking its measured wire (google: live/wire.md; alibaba:
//                                live/wire-qwen.md), on Playwright's WebSocket routing; a connection speaks the wire
//                                of the address it was opened at. `turns(page, isQuiet)` gives her turn, the
//                                student's, and a wait, in the wire of the current connection
//   instrumentPage               an init script: records her scheduled voice, the microphone's stops and constraints
//
// Nothing listens on a port and nothing leaves the machine. No key exists: a token is a made-up string.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { CUT_TAG } from '../scripts/live.mjs';
import { createFakeTalks } from './live-talks-fake.mjs';

export const PROVIDER = 'google';
export const MODEL = 'gemini-3.8-live';
export const QWEN = 'alibaba';
export const QWEN_MODEL = 'qwen-audio-3.1-realtime-flash';
// The address the engine's grant gives for each provider (the token rides in it, as each service takes it).
const ADDRESS = {
  [PROVIDER]: token => 'wss://voice.test/live?access_token=' + token,
  [QWEN]: token => 'wss://voice.test/qwen/realtime?model=' + QWEN_MODEL + '&api_key=' + token,
};
const MODELS = { [PROVIDER]: MODEL, [QWEN]: QWEN_MODEL };
export const VOICE_ADDRESS = /^wss:\/\/voice\.test\//;
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function until(what, fn, ms = 8000) {
  const end = Date.now() + ms;
  for (;;) {
    const got = await fn();
    if (got) return got;
    if (Date.now() > end) throw new Error('timed out waiting for ' + what);
    await sleep(40);
  }
}

// ---- the fake microphone ----------------------------------------------------------------------------------------------
export function fakeMicrophone(dir) {
  const haveSay = spawnSync('/bin/sh', ['-c', 'command -v say && command -v afconvert'], { encoding: 'utf8' }).status === 0;
  if (!haveSay) return null;
  const aiff = path.join(dir, 'student.aiff');
  const wav = path.join(dir, 'student.wav');
  spawnSync('say', ['-o', aiff, 'Yesterday I take the train, and I arrive to the office at nine. Then we have the stand-up.']);
  spawnSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@16000', '-c', '1', aiff, wav]);
  return fs.existsSync(wav) && fs.statSync(wav).size >= 10000 ? wav : null;
}
export const browserArgs = wav => ['--allow-loopback-in-peer-connection', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', ...(wav ? ['--use-file-for-fake-audio-capture=' + wav] : [])];

// ---- the engine's live addresses ---------------------------------------------------------------------------------------
// `answer(pathname, method, bodyText)` -> { status, body } for an address it knows, else null.
//   state.order               the providers GET /api/live lists, in the engine's order: alibaba first, as the
//                             engine's own list (an id with no dialect in live.mjs may be added, to show the page
//                             passes over it)
//   state.ready / state.why   what GET /api/live says of every listed provider (why: no_key, not_owner)
//   state.unready             { <id>: why }: a provider listed but not ready (no_key: no key for it on this Mac)
//   state.models              { <id>: model }: the model a grant names instead of the provider's usual one (a test of
//                             "the newest grant's model is the one shown")
//   state.terms               { max_minutes?, lessons_left? }: the lesson terms Linggen Cloud's grant names (an own key names none; an older site's lessons_left is passed on and the page ignores it)
//   state.refuseGrant         { status, error, limit? }: the grant is refused with that fixed code (not_subscribed, lessons_used, daily_cap, slow_down) and the limit beside it, when the engine names one (trial, trial_lessons)
//   state.hears               what GET /api/stt says
//   state.sttPlan[n]          the n-th clip's answer: { text, delay? } or { fail: true } (missing: fail)
//   state.verbatimPlan[n]     the n-th clip asked to be written down word for word (`verbatim: true`): { text } (answers with
//                             source cloud_verbatim), { why } (the engine's refusal word, 503) or { fail: true }; missing: why not_subscribed
//   state.verbatimPosts       those clips, { language, wav }, in the order asked (they are not in sttPosts)
export function createFakeEngine() {
  // hearsNext: what a "no" says would change it (download: not on this Mac; retry: here, asleep). knocks: clip-less
  // POSTs (they wake a sleeping model); wakesOnKnock: a knock makes it hear.
  const state = { order: [QWEN, PROVIDER], unready: {}, ready: true, why: null, hears: true, hearsNext: 'download', knocks: 0, wakesOnKnock: false, sttPosts: [], sttPlan: [], verbatimPosts: [], verbatimPlan: [], tokens: [], models: {}, grants: 0, grantBodies: [], liveAsks: 0, terms: {}, refuseGrant: null };
  let tokenSeq = 0;
  const talks = createFakeTalks();
  async function answer(pathname, method, bodyText) {
    const told = await talks.answer(pathname, method, bodyText);
    if (told) return told;
    if (pathname === '/api/live' && method === 'GET') {
      state.liveAsks++;
      return { status: 200, body: { providers: state.order.map(id => (state.ready && !state.unready[id] ? { id, ready: true } : { id, ready: false, why: state.unready[id] || state.why })) } };
    }
    if (pathname === '/api/live/token' && method === 'POST') {
      state.grants++;
      state.grantBodies.push(bodyText);
      if (state.refuseGrant) return { status: state.refuseGrant.status, body: state.refuseGrant.limit ? { error: state.refuseGrant.error, limit: state.refuseGrant.limit } : { error: state.refuseGrant.error } };
      const asked = JSON.parse(bodyText || '{}').provider;
      if (!ADDRESS[asked] || !state.order.includes(asked)) return { status: 400, body: { error: 'unknown_provider' } };
      const token = 'TOKEN-' + (++tokenSeq) + '-not-a-real-one';
      state.tokens.push(token);
      return { status: 200, body: { provider: asked, model: state.models[asked] || MODELS[asked], ws_url: ADDRESS[asked](token), token, expires: new Date(Date.now() + 60000).toISOString(), ...state.terms } };
    }
    if (pathname === '/api/stt' && method === 'GET') return { status: 200, body: state.hears ? { hears: true } : { hears: false, next: state.hearsNext, reason: 'Not now.' } };
    if (pathname === '/api/stt' && method === 'POST') {
      const body = JSON.parse(bodyText || '{}');
      if (!body.wav_b64) { // the knock
        state.knocks++;
        if (state.wakesOnKnock) state.hears = true;
        return { status: 503, body: { hears: false, next: 'working', reason: 'Getting ready to listen.' } };
      }
      if (body.verbatim === true) {
        const asked = state.verbatimPlan[state.verbatimPosts.length] || { why: 'not_subscribed' };
        state.verbatimPosts.push({ language: body.language, wav: Buffer.from(body.wav_b64, 'base64') });
        if (asked.fail) return { status: 500, body: { error: 'the fake cloud hearing failed this one on purpose' } };
        if (asked.why) return { status: 503, body: { error: 'unavailable', reason: 'Not now.', fetching: false, next: 'never', why: asked.why } };
        return { status: 200, body: { text: asked.text, source: 'cloud_verbatim', ms: 5 } };
      }
      const plan = state.sttPlan[state.sttPosts.length] || { fail: true };
      state.sttPosts.push({ language: body.language, wav: Buffer.from(body.wav_b64 || '', 'base64') });
      if (plan.delay) await sleep(plan.delay);
      if (plan.fail) return { status: 500, body: { error: 'the fake hearing failed this one on purpose' } };
      return { status: 200, body: { text: plan.text } };
    }
    return null;
  }
  return { state, answer, talks };
}

// ---- the voice services: each wire as measured ---------------------------------------------------------------------------
// What differs between the two services is in WIRES, one entry each; the connections, the record of what the page sent
// and the turns' shape are shared.
//   conn  { wire, ws, url, setup, frames, micFrames, streamEnds, texts, responses, closed }
//         texts: the typed user messages (alibaba); responses: the requests for a response (alibaba), each with when
//         it came and how many turns had been taken by then
//         (`kind` bare: a request with no new typed message, the page's nudge). A missed answer is a student turn the
//         test gives no `lingTurn`: the service took it and began nothing, as measured.
const WIRES = {
  google: {
    opened() {},
    // A frame the page sent -> what the service does. `reply(frame, binary)` answers on this connection.
    take(service, conn, frame, reply) {
      if (frame.setup) {
        conn.setup = frame;
        if (service.refuseNext || service.refuseAll) { service.refuseNext = false; reply({ error: { code: 400, message: 'the fake service refuses this setup', status: 'INVALID_ARGUMENT' } }); return; }
        const ready = () => reply({ setupComplete: {} }, true); // as a BINARY message, as the service may
        if (service.setupDelayMs) setTimeout(ready, service.setupDelayMs); else ready();
        return;
      }
      if (frame.realtimeInput && frame.realtimeInput.audio) conn.micFrames.push({ at: Date.now(), mime: frame.realtimeInput.audio.mimeType, bytes: Buffer.from(frame.realtimeInput.audio.data, 'base64') });
      if (frame.realtimeInput && frame.realtimeInput.audioStreamEnd) conn.streamEnds++;
    },
    // Her reply, as this service sends it: words, then sound, then (unless cut) the end of the turn and its usage.
    replyStarts: () => [],
    words: part => [{ serverContent: { outputTranscription: { text: part } } }],
    sound: pieces => [[{ serverContent: { modelTurn: { parts: pieces.map(data => ({ inlineData: { mimeType: 'audio/pcm;rate=24000', data } })) } } }, true]],
    replyDone: () => [{ serverContent: { turnComplete: true } }, { usageMetadata: { promptTokenCount: 900, responseTokenCount: 40, totalTokenCount: 940 } }],
    cut: () => [{ serverContent: { interrupted: true } }],
    studentSpeaks: () => [],
    studentDone: () => [],
    caption: text => splitText(text).map(part => ({ serverContent: { inputTranscription: { text: part } } })),
  },
  alibaba: {
    // The service speaks first: the page sends its setup after this.
    opened(conn, reply) { reply({ event_id: 'event_0', type: 'session.created', session: { id: 'sess_' + conn.n, model: QWEN_MODEL } }); },
    take(service, conn, frame, reply) {
      if (frame.type === 'session.update') {
        conn.setup = frame;
        if (service.refuseNext || service.refuseAll) { service.refuseNext = false; reply({ type: 'error', error: { type: 'invalid_request_error', code: 'invalid_value', message: 'the fake service refuses this setup' } }); return; }
        const ready = () => reply({ type: 'session.updated', session: { ...frame.session, turn_detection: { ...frame.session.turn_detection, threshold: 0.5 } } });
        if (service.setupDelayMs) setTimeout(ready, service.setupDelayMs); else ready();
        return;
      }
      if (frame.type === 'input_audio_buffer.append') conn.micFrames.push({ at: Date.now(), mime: 'audio/pcm;rate=16000', bytes: Buffer.from(frame.audio, 'base64') });
      // What she is told when she is cut off asks for nothing by itself: no typed message.
      if (frame.type === 'conversation.item.create' && frame.item.content && !frame.item.content[0].text.startsWith(CUT_TAG)) conn.texts.push(frame.item.content[0].text);
      if (frame.type === 'response.create') {
        // A bare request on a talk with no user message is refused (measured).
        if (!conn.texts.length && !conn.committed) { reply({ type: 'error', error: { type: 'invalid_request_error', code: 'invalid_value', message: 'Cannot create response: conversation has no messages or no user message.' } }); return; }
        conn.responses.push({ at: Date.now(), texts: conn.texts.length, committed: conn.committed, kind: conn.texts.length > conn.answeredTexts ? 'text' : 'bare' });
        conn.answeredTexts = conn.texts.length;
      }
    },
    replyStarts: n => [{ type: 'response.created', response: { id: 'resp_' + n, status: 'in_progress' } }],
    words: part => [{ type: 'response.audio_transcript.delta', delta: part }],
    // Her sound arrives far faster than it plays (46 s of sound in about 6 s): every piece at once.
    sound: pieces => pieces.map(delta => [{ type: 'response.audio.delta', delta }, false]),
    replyDone: (n, status = 'completed') => [{ type: 'response.done', response: { id: 'resp_' + n, status, usage: { total_tokens: 593, input_tokens: 506, output_tokens: 87 } } }],
    cut: () => [{ type: 'input_audio_buffer.speech_started', audio_start_ms: 0 }],
    studentSpeaks: () => [{ type: 'input_audio_buffer.speech_started', audio_start_ms: 0 }],
    studentDone: conn => { conn.committed++; return [{ type: 'input_audio_buffer.speech_stopped', audio_end_ms: 0 }, { type: 'input_audio_buffer.committed' }]; },
    caption: text => [{ type: 'conversation.item.input_audio_transcription.completed', transcript: text }],
  },
};

export function createFakeService() {
  // setupDelayMs: how long the service waits before it answers a setup (a reconnect that can be seen)
  const service = { connections: [], refuseNext: false, refuseAll: false, setupDelayMs: 0 };
  function onSocket(ws) {
    const url = ws.url();
    const wire = /\/qwen\//.test(url) ? 'alibaba' : 'google';
    const conn = { n: service.connections.length + 1, wire, ws, url, setup: null, frames: [], micFrames: [], streamEnds: 0, texts: [], answeredTexts: 0, responses: [], committed: 0, replies: 0, closed: false };
    service.connections.push(conn);
    const reply = (frame, binary = false) => ws.send(binary ? Buffer.from(JSON.stringify(frame)) : JSON.stringify(frame));
    ws.onMessage(message => {
      const frame = JSON.parse(typeof message === 'string' ? message : message.toString('utf8'));
      conn.frames.push(frame);
      WIRES[wire].take(service, conn, frame, reply);
    });
    ws.onClose(() => { conn.closed = true; });
    setTimeout(() => WIRES[wire].opened(conn, reply), 0);
  }
  const now = () => service.connections[service.connections.length - 1];
  const say = (frame, binary = false) => now().ws.send(binary ? Buffer.from(JSON.stringify(frame)) : JSON.stringify(frame));
  const sayAll = list => { for (const item of list) Array.isArray(item) ? say(item[0], item[1]) : say(item); };

  // Her turn and the student's, on `page`, in the current connection's wire. `isQuiet` runs in the page: true when her
  // voice is not playing.
  function turns(page, isQuiet) {
    const wire = () => WIRES[now().wire];
    let lateCaption = null; // a caption that comes after her reply began (alibaba, as measured)
    //   cutAfterMs  the student speaks over her this long after her sound began to play
    //   calls       her tool calls in this reply (alibaba): [{ name, args }]
    //   doneFirst   her reply is over (as the service says) before the cut: her sound outran its playing
    async function lingTurn(text, { pieces = 3, cutAfterMs = null, doneFirst = false, calls = [] } = {}) {
      const before = await page.evaluate(() => window.__played.length);
      const conn = now();
      const n = ++conn.replies;
      sayAll(wire().replyStarts(n));
      if (lateCaption !== null) { sayAll(wire().caption(lateCaption)); lateCaption = null; }
      for (const part of splitText(text)) sayAll(wire().words(part));
      sayAll(wire().sound(Array.from({ length: pieces }, (_, i) => voicePiece(i))));
      calls.forEach((c, k) => say({ type: 'response.function_call_arguments.done', call_id: 'call_' + n + '_' + k, name: c.name, arguments: JSON.stringify(c.args || {}) }));
      if (cutAfterMs !== null) {
        if (doneFirst) sayAll(wire().replyDone(n));
        await until('her voice to start', () => page.evaluate(k => window.__played.length >= k, before + pieces));
        await sleep(cutAfterMs);
        const cutAt = Date.now();
        sayAll(wire().cut());
        return { before, cut: true, cutAt };
      }
      sayAll(wire().replyDone(n));
      return { before, cut: false };
    }
    // The student's turn: the service hears it begin and end (alibaba says so), and its caption. `late`: the caption
    // comes after her reply to it began, as the real service sends it.
    async function studentTurn(text, captionOf = t => t, { late = false } = {}) {
      sayAll(wire().studentSpeaks());
      sayAll(wire().studentDone(now()));
      if (late && now().wire === 'alibaba') lateCaption = captionOf(text);
      else sayAll(wire().caption(captionOf(text)));
    }
    // The student speaks while she is not playing: wait for her voice to end, then let the microphone run a little.
    const quiet = async () => { await until('her voice to end', () => page.evaluate(isQuiet)); await sleep(350); };
    return { lingTurn, studentTurn, quiet };
  }
  return { service, onSocket, now, say, turns };
}

// Her voice: a piece of 100 ms of a quiet tone, 24 kHz PCM16, base64.
export function voicePiece(n) {
  const samples = 2400;
  const buf = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) buf.writeInt16LE(Math.round(3000 * Math.sin(((n * samples + i) * 2 * Math.PI * 220) / 24000)), i * 2);
  return buf.toString('base64');
}
// A line of hers whose voice was stopped holds only what was heard: some first words of it (how many depends on the clock), then "…".
export const asHeard = (got, full) => (got && /\S…$/.test(got.text) && got.text.length < full.length && full.startsWith(got.text.slice(0, -1)) ? got.text : '(some first words…) ' + full);
export const splitText = text => { const at = text.indexOf(' ', Math.floor(text.length / 2)); return at > 0 ? [text.slice(0, at), text.slice(at)] : [text]; };

// ---- what the page is watched by (an init script: it runs in the page) --------------------------------------------------
export function instrumentPage() {
  window.__played = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when, ...rest) {
    const rec = { when, duration: this.buffer.duration, rate: this.buffer.sampleRate, at: this.context.currentTime, stopped: null };
    this.__rec = rec;
    window.__played.push(rec);
    window.__voiceContext = this.context;
    return start.call(this, when, ...rest);
  };
  const stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.stop = function (...a) { if (this.__rec) this.__rec.stopped = this.context.currentTime; return stop.apply(this, a); };
  // True when none of her scheduled voice is still to play (the page's own `speaking` is read only when it redraws).
  window.__voiceQuiet = () => {
    const c = window.__voiceContext;
    return !c || c.state === 'closed' || window.__played.every(r => r.stopped !== null || r.when + r.duration <= c.currentTime);
  };
  window.__trackStops = 0;
  const trackStop = MediaStreamTrack.prototype.stop;
  MediaStreamTrack.prototype.stop = function () { window.__trackStops++; return trackStop.call(this); };
  window.__mic = null;
  const gum = MediaDevices.prototype.getUserMedia;
  // Every microphone opened: how it was asked for (`__mics`), and its track (`__micTracks`), so a test can make one go away.
  window.__mics = [];
  window.__micTracks = [];
  MediaDevices.prototype.getUserMedia = function (c) {
    window.__mic = JSON.parse(JSON.stringify(c));
    window.__mics.push(window.__mic);
    return gum.call(this, c).then(stream => { window.__micTracks.push(stream.getAudioTracks()[0]); return stream; });
  };
}
