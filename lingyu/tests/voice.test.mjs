// voice.mjs — the two decisions about sound: when a reply is read aloud, and what the microphone button shows.
// Pure: every case is data. (mic.js, which owns the shared controls, is checked in the browser flow.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldSpeak, speakerOf, switchedOn, hasWords, micOf, mayRecord, shouldPoll, SPEAK_PREF, LING } from '../scripts/voice.mjs';
import { stripComments } from '../core/test/support.mjs';
import { readText } from './support.mjs';

test('a reply is read aloud iff the switch is on AND a talk is open AND the speaker is Ling: all eight combinations', () => {
  for (const on of [true, false]) for (const talkOpen of [true, false]) for (const speaker of [LING, 'other']) {
    assert.equal(shouldSpeak({ on, talkOpen, speaker }), on && talkOpen && speaker === LING, JSON.stringify({ on, talkOpen, speaker }));
  }
  assert.equal(shouldSpeak({}), false);
  assert.equal(shouldSpeak({ on: 'yes', talkOpen: 1, speaker: LING }), false, 'only true is true');
});

test('the after-class review is not read aloud: it is Ling\'s, and no talk is open', () => {
  assert.equal(shouldSpeak({ on: true, talkOpen: false, speaker: speakerOf({ agent: 'ling', own: true }) }), false);
  assert.equal(shouldSpeak({ on: true, talkOpen: true, speaker: speakerOf({ agent: 'ling', own: true }) }), true);
});

test('who spoke: the lesson\'s own agent (or an older embed that names none) is Ling; a guest is not', () => {
  assert.equal(speakerOf({ agent: 'ling', own: true }), LING);
  assert.equal(speakerOf({ agent: '', own: true }), LING);
  assert.equal(speakerOf({ own: true }), LING);
  assert.equal(speakerOf({ agent: 'yinyue', own: false }), 'other');
  assert.equal(speakerOf({ agent: 'yinyue', own: true }), 'other');
  assert.equal(speakerOf({ agent: 'ling', own: false }), 'other');
  assert.equal(speakerOf(null), 'other');
});

test('the switch: on in the prefs, off when the engine says this Mac cannot read aloud, still on while it is not asked', () => {
  assert.equal(switchedOn({ [SPEAK_PREF]: true }, null), true);
  assert.equal(switchedOn({ [SPEAK_PREF]: true }, { speaks: true, natural: false }), true);
  assert.equal(switchedOn({ [SPEAK_PREF]: true }, { speaks: false }), false);
  assert.equal(switchedOn({ [SPEAK_PREF]: true }, { speaks: false, failed: true }), false, 'a check that failed is not a yes to reading aloud');
  assert.equal(switchedOn({}, { speaks: true }), false);
  assert.equal(switchedOn({ [SPEAK_PREF]: 'true' }, null), false);
  assert.equal(switchedOn(null, null), false);
});

test('only a reply with words is read', () => {
  assert.equal(hasWords('Nice to meet you.'), true);
  for (const nothing of ['', '  \n', null, undefined, 3]) assert.equal(hasWords(nothing), false);
});

const HEARS = { hears: true, next: null, reason: null };
const NOT = (next, extra = {}) => ({ hears: false, next, reason: 'The engine said this.', ...extra });

test('the button: ready only when the engine says she hears; every other state is what the engine said', () => {
  const kind = input => micOf({ phase: 'idle', note: null, starting: false, ...input }).kind;
  assert.equal(kind({ hearing: null }), 'checking');
  assert.equal(kind({ hearing: HEARS }), 'ready');
  assert.equal(kind({ hearing: NOT('download') }), 'ask');
  assert.equal(kind({ hearing: NOT('download'), starting: true }), 'working', 'after the yes');
  assert.equal(kind({ hearing: NOT('working') }), 'working');
  assert.equal(kind({ hearing: NOT('retry') }), 'turnon');
  assert.equal(kind({ hearing: NOT('retry', { failed: true }) }), 'again');
  assert.equal(kind({ hearing: NOT('never') }), 'never');
  assert.equal(kind({ hearing: NOT('never'), starting: true }), 'never', 'a Mac that cannot hear never "starts"');
  for (const hearing of [null, NOT('download'), NOT('working'), NOT('retry'), NOT('never'), NOT('retry', { failed: true })]) {
    assert.equal(mayRecord(micOf({ hearing, phase: 'idle', note: null, starting: false })), false, 'no recording without a yes from the engine');
  }
  assert.equal(mayRecord(micOf({ hearing: HEARS, phase: 'idle', note: null, starting: false })), true);
});

test('the button while held: listening, then hearing; the engine\'s reason and quiet lines ride along', () => {
  for (const phase of ['opening', 'listening']) assert.equal(micOf({ hearing: HEARS, phase }).kind, 'listening');
  assert.equal(micOf({ hearing: HEARS, phase: 'hearing' }).kind, 'hearing');
  for (const phase of ['idle', 'pressed', 'refused', 'replying']) assert.equal(micOf({ hearing: HEARS, phase }).kind, 'ready', phase);
  assert.deepEqual(micOf({ hearing: HEARS, phase: 'idle', note: { code: 'nothing' } }).note, { code: 'nothing' });
  assert.equal(micOf({ hearing: NOT('download'), phase: 'idle' }).reason, 'The engine said this.');
  assert.equal(micOf({ hearing: HEARS, phase: 'idle' }).reason, null);
});

test('only a fetch or a load being under way is polled for', () => {
  const m = hearing => micOf({ hearing, phase: 'idle' });
  assert.equal(shouldPoll(m(NOT('working'))), true);
  for (const hearing of [null, HEARS, NOT('download'), NOT('retry'), NOT('never')]) assert.equal(shouldPoll(m(hearing)), false);
});

test('lock: voice.mjs is pure: no DOM, no fetch, no storage, no clock, no import', () => {
  const code = stripComments(readText('../scripts/voice.mjs'));
  assert.ok(!/\b(document|window|localStorage|fetch|location|navigator|Date\.now|Math\.random|setTimeout)\b/.test(code));
  assert.ok(!/^\s*import\b/m.test(code));
});

test('lock: a reply is read aloud only through shouldSpeak, in one place, a word\'s card only in sayNow, and the speaking switch is read only by voice.mjs\'s rule', () => {
  const mic = stripComments(readText('../scripts/mic.js'));
  const cards = mic.slice(mic.indexOf('async function sayNow('), mic.indexOf('function heardReply('));
  assert.equal((cards.match(/voice\.say\(/g) || []).length, 1, 'one call says a card');
  assert.equal((mic.replace(cards, '').match(/voice\.say\(/g) || []).length, 1, 'one call reads a reply');
  assert.ok(/shouldSpeak\([^)]*\)[^;]*\|\|[^;]*hasWords[^;]*\)\s*return;\s*\n\s*void voice\.say\(/.test(mic), 'the call comes after the rule');
  for (const file of ['lingyu.js', 'screens.mjs']) assert.ok(!/\bvoice\.say\b|\.say\(/.test(stripComments(readText('../scripts/' + file))), file + ' reads a reply on its own');
});

test('lock: the control is made so that a hold never downloads: knock off, the language auto, and the yes is the only start()', () => {
  const mic = stripComments(readText('../scripts/mic.js'));
  assert.match(mic, /knock:\s*false/);
  assert.match(mic, /language:\s*'auto'/);
  assert.equal((mic.match(/talk\.start\(/g) || []).length, 1, 'one call may begin a download');
  assert.match(mic, /async function start\(\)/);
  const page = stripComments(readText('../scripts/lingyu.js'));
  assert.equal((page.match(/mic\.start\(/g) || []).length, 1);
  assert.match(page, /'mic-start':\s*\(\)\s*=>\s*\{\s*mic\.start\(\);/, 'only the click on the ask starts it');
});

test('lock: End waits for a line still being heard, and a line heard after the talk ended is not sent', () => {
  const page = stripComments(readText('../scripts/lingyu.js'));
  const end = page.slice(page.indexOf('async function endTalk'), page.indexOf('async function agreeTo'));
  assert.ok(end.indexOf('mic.busy()') > 0 && end.indexOf('mic.busy()') < end.indexOf('door.end('), 'endTalk waits for the control before it ends the talk');
  const mic = stripComments(readText('../scripts/mic.js'));
  assert.match(mic, /sendLine: async text => \{\s*if \(!talkOpen\(\)\) return \{ sent: false/);
});

test('lock: a press of the button or the bar lets her voice sound when reading aloud is on, and the held bar never scrolls the page', () => {
  const mic = stripComments(readText('../scripts/mic.js'));
  assert.equal((mic.match(/primeIfOn\(\);/g) || []).length, 2, 'both presses prime');
  assert.match(mic, /if \(keyHeld && event\.code === 'Space'\) \{ event\.preventDefault\(\); return; \}/);
  assert.match(stripComments(readText('../scripts/lingyu.js')), /start: \(\) => \{ mic\.primeIfOn\(\); return startTalk\(\); \}/);
});
