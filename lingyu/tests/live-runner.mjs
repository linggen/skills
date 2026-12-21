// live-runner.mjs — the checks of scripts/live.mjs that must hold in every runtime: every recorded frame (as an object,
// as JSON text and as UTF-8 bytes) means what tests/live-frames/<provider>.json says, and the setup frame and the frames
// the page sends have the measured shape (`model`: the model the engine names for that provider). Portable: no `node:` import, so node (live.test.mjs) and JavaScriptCore (jsc-live-harness.mjs) run it.
import { meaningOf, setupFrame, micFrame, micEndFrames, textFrames, asideFrames, cutFrames, forgetFrames, heardOf, isListening, isHerEcho, voiceStart, voiceOf, voiceUnsettle, UNSETTLED_AFTER_CHANGE, EVENTS } from '../scripts/live.mjs';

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
  const fresh = setupFrame(file.provider, { model: file.model, instruction: 'Be Ling.' });
  check('setup: the first frame, with no handle', canonical(fresh) === canonical(file.setup.fresh), canonical(fresh));
  const again = setupFrame(file.provider, { model: file.model, instruction: 'Be Ling.', handle: 'h-newest' });
  check('setup: reopening with the newest handle (a service with none sends the same setup)', canonical(again) === canonical(file.setup.resumed), canonical(again));
  // An act is a list of frames (none, one or several): `sent` is the mic piece, then the frames of its end, then those of a typed line.
  check('the mic, its end and a typed line', canonical([micFrame(file.provider, 'QUJD')].concat(micEndFrames(file.provider), textFrames(file.provider, 'hi'))) === canonical(file.sent), 'not the wire');
  // What her text side tells her quietly: in her context, no reply asked for (a service that cannot be told: none).
  check('an aside from her text side', canonical(asideFrames(file.provider, '[your text side] recalled: their exam is on 14 May')) === canonical(file.aside), canonical(asideFrames(file.provider, 'x')));
  // She is cut off: what she is told, what is taken out of the talk, and the two rules the phone has a copy of (a service with none: no cases).
  if (file.cut) {
    check('what she is told of it', canonical(cutFrames(file.provider, file.cut.after, file.cut)) === canonical(file.cut.told), canonical(cutFrames(file.provider, file.cut.after, file.cut)));
    check('a reply is taken out', canonical(forgetFrames(file.provider, ['item_2', 'item_3'])) === canonical(file.cut.forget), 'not the wire');
    for (const c of file.heard) check('heard: ' + c.name, canonical(heardOf(c.of)) === canonical({ heard: c.heard, unheard: c.unheard }), canonical(heardOf(c.of)));
    for (const text of file.listening.yes) check('only listening: ' + text, isListening(text), 'taken for a turn');
    for (const text of file.listening.no) check('a turn: ' + text, !isListening(text), 'taken for listening');
  }
  // They speak over her: the microphone's pieces, and where the rule stops her (the phone runs the same cases on its copy).
  for (const c of file.speaks_over || []) {
    let voice = voiceStart();
    const over = [];
    c.levels.forEach((level, i) => {
      if ((c.changed_at || []).includes(i)) voice = voiceUnsettle(voice, UNSETTLED_AFTER_CHANGE);
      voice = voiceOf(voice, level, c.her_from !== null && i >= (c.her_from || 0));
      if (voice.over) over.push(i);
    });
    check('speaks over her: ' + c.name, canonical(over) === canonical(c.over), canonical(over));
  }
  // Her own voice come back: [their turn's caption, what of her line had played] (the phone runs the same on its copy).
  if (file.echo) {
    for (const [theirs, hers, afterMs] of file.echo.yes) check('her own voice: ' + theirs + ' / ' + hers + ' / ' + afterMs + ' ms', isHerEcho(theirs, hers, afterMs), 'taken for their turn');
    for (const [theirs, hers, afterMs] of file.echo.no) check('their turn: ' + theirs + ' / ' + hers + ' / ' + afterMs + ' ms', !isHerEcho(theirs, hers, afterMs), 'taken for her echo');
  }
  return results;
}
