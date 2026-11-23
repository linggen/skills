// live-fakes.mjs — the fakes a browser run of a LIVE (spoken) talk needs, shared by live-flow.mjs (live.js on a bare
// test page) and live-page-flow.mjs (the app's own page on a scratch engine). Not a repo test; it imports nothing of
// Playwright and starts nothing by itself.
//
//   fakeMicrophone(dir)          a WAV of a student's sentence (`say` + `afconvert`), or null without them
//   browserArgs(wav)             Chromium's flags for the fake microphone and for sound without a gesture
//   createFakeEngine()           answers the engine's live addresses as the engine's other branch does:
//                                GET /api/live (the providers in `state.order`, the engine's order of preference),
//                                POST /api/live/token, GET and POST /api/stt (the hearing, scripted)
//   createFakeService()          the voice service, speaking the measured wire (live/wire.md), on Playwright's
//                                WebSocket routing; `turns(page, isQuiet)` gives her turn, the student's, and a wait
//   instrumentPage               an init script: records her scheduled voice, the microphone's stops and constraints
//
// Nothing listens on a port and nothing leaves the machine. No key exists: a token is a made-up string.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const PROVIDER = 'google';
export const MODEL = 'gemini-3.8-live';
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
export const browserArgs = wav => ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', ...(wav ? ['--use-file-for-fake-audio-capture=' + wav] : [])];

// ---- the engine's live addresses ---------------------------------------------------------------------------------------
// `answer(pathname, method, bodyText)` -> { status, body } for an address it knows, else null.
//   state.order               the providers GET /api/live lists, in the engine's order (an id with no dialect in
//                             live.mjs is listed ready, to show the page passes over it)
//   state.ready / state.why   what GET /api/live says of every listed provider (why: no_key, not_owner)
//   state.hears               what GET /api/stt says
//   state.sttPlan[n]          the n-th clip's answer: { text, delay? } or { fail: true } (missing: fail)
export function createFakeEngine() {
  // hearsNext: what a "no" says would change it (download: not on this Mac; retry: here, asleep). knocks: clip-less
  // POSTs (they wake a sleeping model); wakesOnKnock: a knock makes it hear.
  const state = { order: [PROVIDER], ready: true, why: null, hears: true, hearsNext: 'download', knocks: 0, wakesOnKnock: false, sttPosts: [], sttPlan: [], tokens: [], grants: 0, grantBodies: [], liveAsks: 0 };
  let tokenSeq = 0;
  async function answer(pathname, method, bodyText) {
    if (pathname === '/api/live' && method === 'GET') {
      state.liveAsks++;
      return { status: 200, body: { providers: state.order.map(id => (state.ready ? { id, ready: true } : { id, ready: false, why: state.why })) } };
    }
    if (pathname === '/api/live/token' && method === 'POST') {
      state.grants++;
      state.grantBodies.push(bodyText);
      const token = 'TOKEN-' + (++tokenSeq) + '-not-a-real-one';
      state.tokens.push(token);
      return { status: 200, body: { provider: PROVIDER, model: MODEL, ws_url: 'wss://voice.test/live?access_token=' + token, token, expires: new Date(Date.now() + 60000).toISOString() } };
    }
    if (pathname === '/api/stt' && method === 'GET') return { status: 200, body: state.hears ? { hears: true } : { hears: false, next: state.hearsNext, reason: 'Not now.' } };
    if (pathname === '/api/stt' && method === 'POST') {
      const body = JSON.parse(bodyText || '{}');
      if (!body.wav_b64) { // the knock
        state.knocks++;
        if (state.wakesOnKnock) state.hears = true;
        return { status: 503, body: { hears: false, next: 'working', reason: 'Getting ready to listen.' } };
      }
      const plan = state.sttPlan[state.sttPosts.length] || { fail: true };
      state.sttPosts.push({ language: body.language, wav: Buffer.from(body.wav_b64 || '', 'base64') });
      if (plan.delay) await sleep(plan.delay);
      if (plan.fail) return { status: 500, body: { error: 'the fake hearing failed this one on purpose' } };
      return { status: 200, body: { text: plan.text } };
    }
    return null;
  }
  return { state, answer };
}

// ---- the voice service: the wire as measured ----------------------------------------------------------------------------
export function createFakeService() {
  // setupDelayMs: how long the service waits before it answers a setup (a reconnect that can be seen)
  const service = { connections: [], refuseNext: false, refuseAll: false, setupDelayMs: 0 };
  function onSocket(ws) {
    const conn = { ws, url: ws.url(), setup: null, frames: [], micFrames: [], streamEnds: 0, closed: false };
    service.connections.push(conn);
    ws.onMessage(message => {
      const frame = JSON.parse(typeof message === 'string' ? message : message.toString('utf8'));
      conn.frames.push(frame);
      if (frame.setup) {
        conn.setup = frame;
        if (service.refuseNext || service.refuseAll) { service.refuseNext = false; ws.send(JSON.stringify({ error: { code: 400, message: 'the fake service refuses this setup', status: 'INVALID_ARGUMENT' } })); return; }
        const ready = () => ws.send(Buffer.from(JSON.stringify({ setupComplete: {} }))); // as a BINARY message, as the service may
        if (service.setupDelayMs) setTimeout(ready, service.setupDelayMs); else ready();
        return;
      }
      if (frame.realtimeInput && frame.realtimeInput.audio) conn.micFrames.push({ at: Date.now(), mime: frame.realtimeInput.audio.mimeType, bytes: Buffer.from(frame.realtimeInput.audio.data, 'base64') });
      if (frame.realtimeInput && frame.realtimeInput.audioStreamEnd) conn.streamEnds++;
    });
    ws.onClose(() => { conn.closed = true; });
  }
  const now = () => service.connections[service.connections.length - 1];
  const say = (frame, binary = false) => now().ws.send(binary ? Buffer.from(JSON.stringify(frame)) : JSON.stringify(frame));

  // Her turn and the student's, on `page`. `isQuiet` runs in the page: true when her voice is not playing.
  function turns(page, isQuiet) {
    async function lingTurn(text, { pieces = 3, cutAfterMs = null } = {}) {
      const before = await page.evaluate(() => window.__played.length);
      for (const part of splitText(text)) say({ serverContent: { outputTranscription: { text: part } } });
      say({ serverContent: { modelTurn: { parts: Array.from({ length: pieces }, (_, i) => ({ inlineData: { mimeType: 'audio/pcm;rate=24000', data: voicePiece(i) } })) } } }, true);
      if (cutAfterMs !== null) {
        await until('her voice to start', () => page.evaluate(n => window.__played.length >= n, before + pieces));
        await sleep(cutAfterMs);
        say({ serverContent: { interrupted: true } });
        return { before, cut: true };
      }
      say({ serverContent: { turnComplete: true } });
      say({ usageMetadata: { promptTokenCount: 900, responseTokenCount: 40, totalTokenCount: 940 } });
      return { before, cut: false };
    }
    async function studentTurn(text, captionOf = t => t) {
      for (const part of splitText(captionOf(text))) say({ serverContent: { inputTranscription: { text: part } } });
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
