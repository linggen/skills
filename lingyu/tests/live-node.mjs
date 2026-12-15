// live-node.mjs — scripts/live.js, the page's own talk, run in node: what it needs of a browser and of the door is played here. Not a
// test by itself: live-turn.test.mjs uses it with a scripted voice service and time it moves itself.
//
//   const { createLiveTalk } = await loadLive();          live.js with the engine's shared file and the door stood in for
//   const room = createRoom();                            the deps of createLiveTalk (room.deps) and what a test does with them:
//     room.at(ms)          move time (timers and her player's clock alike)
//     room.mic(value, ms)  the microphone hears: pieces of 100 ms, each sample `value`
//     room.heardClips      the turns' sound sent to be heard; room.played: what her player was given; room.logs: the talk's log lines
//     room.door.lines      the lines that reached the door
//     room.talks           the engine's side of the talk (live-talks-fake.mjs)
//   `openSocket`: the caller's, so the same talk can be held with a fake service or a real one.
import { registerHooks } from 'node:module';
import { createFakeTalks } from './live-talks-fake.mjs';

const SHARED = `
export const SPEECH_RATE = 16000; export const MAX_SPEECH_SECONDS = 60; export const HEAR_BUDGET_MS = 20000;
export const newSpeechContext = () => { throw new Error('the room gives its own'); };
export const toSpeechSamples = samples => samples;
export const toBase64 = bytes => Buffer.from(bytes).toString('base64');
export const encodeWav = samples => { const out = Buffer.alloc(44 + samples.length * 2); samples.forEach((v, i) => out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32768))), 44 + 2 * i)); return out; };`;
const DOOR = `const at = () => globalThis.__lingyuDoor;
export const begin = a => at().begin(a); export const heard = a => at().heard(a); export const resume = a => at().resume(a); export const part = a => at().part(a); export const end = a => at().end(a);`;

export async function loadLive() {
  const stand = text => ({ url: 'data:text/javascript,' + encodeURIComponent(text), shortCircuit: true });
  registerHooks({
    resolve(name, context, next) {
      if (name === '/shared/hold-to-talk.js') return stand(SHARED);
      if (name === './door.js' && String(context.parentURL).endsWith('/scripts/live.js')) return stand(DOOR);
      return next(name, context);
    },
  });
  return import('../scripts/live.js');
}

export const tick = () => new Promise(done => setImmediate(done));

export function createRoom({ openSocket, instruction = 'THE INSTRUCTION', tools = [], provider = 'alibaba', realTime = false }) {
  let now = 0;
  const clock = () => (realTime ? performance.now() : now);
  let timers = [];
  let nextId = 1;
  let slept = 0;
  const room = { heardClips: [], played: [], logs: [], door: { lines: [], parts: [], resumes: 0, ends: 0 } };
  globalThis.__lingyuDoor = {
    begin: async () => ({ ok: true, talk: { id: 't1' }, instruction, tools }),
    heard: async line => { room.door.lines.push(line); return { ok: true }; },
    resume: async () => { room.door.resumes++; return { ok: true, instruction: instruction + ' AGAIN', tools }; },
    part: async a => { room.door.parts.push(a.to); return room.door.part ? room.door.part(a) : { ok: true, talk: { id: 't1' }, instruction: 'THE NEXT PART', tools }; },
    end: async () => { room.door.ends++; return { ok: true }; },
  };
  let port = null;
  const node = { connect() {}, disconnect() {} };
  const speech = { sampleRate: 16000, ready: async () => {}, resume: async () => {}, suspend: async () => {}, destination: {}, createMediaStreamSource: () => node, createTap: () => { const tap = { ...node, port: { onmessage: null } }; port = tap.port; return tap; } };
  // Her player: a piece plays by the clock; a stopped one is over at once.
  const player = {
    get currentTime() { return clock() / 1000; },
    destination: {},
    resume: async () => {},
    close: async () => {},
    createBuffer: (_channels, length, rate) => { const data = new Float32Array(length); return { duration: length / rate, getChannelData: () => data, data }; },
    createBufferSource: () => {
      const source = { buffer: null, onended: null, connect() {}, start(when) { source.piece = { when, until: when + source.buffer.duration, data: source.buffer.data }; room.played.push(source.piece); source.over = room.deps.setTimer(() => source.onended && source.onended(), (source.piece.until - clock() / 1000) * 1000); }, stop() { source.piece.until = Math.min(source.piece.until, clock() / 1000); room.deps.clearTimer(source.over); } };
      return source;
    },
  };
  const answer = (status, body) => ({ status, json: async () => body });
  room.deps = {
    now: clock,
    wall: () => clock() + slept,
    fetch: async (url, init = {}) => {
      const told = await room.talks.answer(url, init.method || 'GET', init.body);
      if (told) return answer(told.status, told.body);
      if (room.talks.state.away) throw new Error('nothing answers');
      if (url === '/api/live') return answer(200, { providers: [{ id: provider, ready: true }] });
      if (url === '/api/live/token') return answer(200, { ws_url: 'wss://voice.test/', model: 'a-voice' });
      if ((init.method || 'GET') === 'GET') return answer(200, { hears: true });
      const wav = Buffer.from(JSON.parse(init.body).wav_b64, 'base64').subarray(44);
      room.heardClips.push(new Int16Array(wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.length)));
      return answer(200, { text: 'clip ' + room.heardClips.length });
    },
    openSocket,
    mediaDevices: () => ({ getUserMedia: async () => ({ getAudioTracks: () => [], getTracks: () => [] }) }),
    newSpeechContext: () => speech,
    newPlayerContext: () => player,
    setTimer: (fn, ms) => { if (realTime) return setTimeout(fn, ms); timers.push({ id: nextId, at: now + ms, fn }); return nextId++; },
    clearTimer: id => { if (realTime) clearTimeout(id); else timers = timers.filter(t => t.id !== id); },
    log: line => room.logs.push(line),
  };
  room.talks = createFakeTalks({ setTimer: room.deps.setTimer });
  room.at = async by => {
    const until = now + by;
    for (;;) {
      const due = timers.filter(t => t.at <= until).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!due) break;
      timers = timers.filter(t => t !== due);
      now = Math.max(now, due.at);
      due.fn();
      await tick();
    }
    now = until;
    await tick();
  };
  room.skip = ms => { slept += ms; }; // the Mac slept: the wall clock moved, no timer did
  room.piece = samples => port.onmessage({ data: samples });
  room.mic = async (value, ms) => { for (let t = 0; t < ms; t += 100) { await room.at(100); room.piece(new Float32Array(1600).fill(value)); } };
  return room;
}
