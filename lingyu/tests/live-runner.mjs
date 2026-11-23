// live-runner.mjs — the checks of scripts/live.mjs that must hold in every runtime: every recorded frame (as an object,
// as JSON text and as UTF-8 bytes) means what tests/live-frames/<provider>.json says, and the setup frame has the
// measured shape. Portable: no `node:` import, so node (live.test.mjs) and JavaScriptCore (jsc-live-harness.mjs) run it.
import { meaningOf, setupFrame, micFrame, micEndFrames, textFrames, EVENTS } from '../scripts/live.mjs';

function canonical(x) {
  if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
  if (x !== null && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}';
  return JSON.stringify(x);
}

// UTF-8 bytes of a text, by hand (no TextEncoder in every runtime).
function utf8Bytes(text) {
  const out = [];
  for (const ch of text) {
    const c = ch.codePointAt(0);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return new Uint8Array(out);
}

// `[{ name, ok, why }]`, one per frame and way of sending it, then the frames the page sends.
export function runLive(file) {
  const results = [];
  const check = (name, ok, why) => results.push(ok ? { name, ok: true } : { name, ok: false, why });
  for (const f of file.frames) {
    const text = JSON.stringify(f.frame);
    const bytes = utf8Bytes(text);
    for (const [how, frame] of [['object', f.frame], ['text', text], ['bytes', bytes.buffer], ['view', bytes]]) {
      const got = meaningOf(file.provider, frame);
      check(f.name + ' (' + how + ')', canonical(got) === canonical(f.expect) && got.every(e => EVENTS.indexOf(e.kind) >= 0), 'expected ' + canonical(f.expect) + ', got ' + canonical(got));
    }
  }
  check('a frame that is not JSON means nothing', canonical(meaningOf(file.provider, '{torn')) === '[]', 'not empty');
  check('a caption with Chinese survives the bytes', canonical(meaningOf(file.provider, utf8Bytes(JSON.stringify({ serverContent: { inputTranscription: { text: '我昨天去 😀' } } })))) === canonical([{ kind: 'student_text', text: '我昨天去 😀' }]), 'garbled');
  const fresh = setupFrame(file.provider, { model: 'gemini-3.8-live', instruction: 'Be Ling.' });
  check('setup: the model, audio out, both captions, compression with numbers, no handle', canonical(fresh) === canonical(file.setup.fresh), canonical(fresh));
  const again = setupFrame(file.provider, { model: 'models/gemini-3.8-live', instruction: 'Be Ling.', handle: 'h-newest' });
  check('setup: reopening carries the newest handle', canonical(again) === canonical(file.setup.resumed), canonical(again));
  // An act is a list of frames (none, one or several): `sent` is the mic piece, then the frames of its end, then those of a typed line.
  check('the mic, its end and a typed line', canonical([micFrame(file.provider, 'QUJD')].concat(micEndFrames(file.provider), textFrames(file.provider, 'hi'))) === canonical(file.sent), 'not the wire');
  return results;
}
