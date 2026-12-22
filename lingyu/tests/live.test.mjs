// scripts/live.mjs: what a live lesson sends and what a received frame means, and the instruction for the voice
// model built from the door's Look. Pure: the same checks run in JavaScriptCore (jsc-live-harness.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stageGuide } from '../scripts/lesson.mjs';
import { grantOf, GRANT_REFUSALS, TRIAL_LIMITS, refusalCode, lessonClock, LESSON_WARN_MS, instructionFor, talkSoFarText, PLACE_CHARS, SOFAR_LINES, SOFAR_CHARS, SOFAR_HEADING, talkSectionsOf, TALK_SECTIONS, PROVIDERS, providerNames, hasDialect, ratesOf, setupFrame, sessionAsk, openingFrames, START_TAG, WRAP_UP_TAG, wrapUpFrames, wrapUpAfterMs, WRAP_UP_LEAD_MS, AIM_RESULT_WORDS, HOMEWORK_STATE_WORDS, OTHER_FOCUS_KEY, textFrames, micEndFrames, nudgeFrames, meaningOf, EVENTS, USAGE_FIELDS, USAGE_SPLIT, voiceTools, changeFrames, WRITE_BOARD, START_LESSON, LESSON_OVER, NEXT_UNIT, nextUnit, lifeLines, LIFE_CHARS, canChange, BOARD_KINDS, typedFrames, toolFrames } from '../scripts/live.mjs';
import { dropsSoon, DROPS_SOON_MOST, asideFrames, noteFrames, lateNote, stateText, STATE_CHARS, STATE_HEADING, TYPED_IN_CHAT } from '../scripts/live.mjs';
import { written, clean, BOARD_LINES, BOARD_CHARS } from '../scripts/board.mjs';
import { STAGES } from '../scripts/apply.mjs';
import { AIM_RESULTS, HOMEWORK_STATES, OTHER_KEY, make } from '../core/index.mjs';
import { briefs, freeBrief, liveBrief, practiceBrief, richLog, emptyLog, firstMeetingLog } from './briefs.mjs';
import { runLive } from './live-runner.mjs';
import { runCases, moduleApi } from './apply-runner.mjs';
import { lessonFiles } from '../tools/phone-bundle.mjs';
import { stripComments, stripStrings, NODE_ONLY_OR_NONPORTABLE } from '../core/test/support.mjs';
import { readText, readJson, FIRST_MEETING } from './support.mjs';


const JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc';
// One recorded file per provider (tests/live-frames/<name>.json); every declared provider has one.
const FRAME_FILES = Object.fromEntries(providerNames().map(name => [name, readJson('./live-frames/' + name + '.json')]));
const shipped = lessonFiles();
const persona = shipped.references.persona;
// The stage's guide as the lesson hands it to the voice: the talk rules put in (lesson.mjs stageGuide).
const guideOf = stage => stageGuide(stage, shipped);
const practiceFiles = { ...shipped, ladders: {} };

// A real Look, from the lesson cases: Alex after a first talk, a finding and an agreed plan (scenario en-intro).
function lookAfterTheFirstLesson() {
  const file = readJson('./apply-cases.json');
  const api = moduleApi(practiceFiles);
  runCases({ ...file, scenarios: [file.scenarios[0]] }, api);
  return api.call('look', { for: 'ling', guide: 'true' }, { now: '2026-11-06T10:00:00.000Z', device: 'mac-live', utcOffsetMinutes: 0, language: 'en', sessionId: '', salt: 'ab', chats: {} }).reply;
}
const LOOK = lookAfterTheFirstLesson();

// ---- frames -----------------------------------------------------------------------------------------------
test('every recorded frame of every provider means what the wire says, sent as an object, as JSON text and as UTF-8 bytes; the setup and the frames sent are the wire\'s', () => {
  for (const [name, file] of Object.entries(FRAME_FILES)) {
    assert.equal(file.provider, name);
    const results = runLive(file);
    assert.ok(results.length >= file.frames.length * 4 + 3, name);
    assert.deepEqual(results.filter(r => !r.ok), [], name);
  }
});

// The usage event says its numbers in the lesson's names only (USAGE_FIELDS), each a whole count; a split field is there
// only when the recorded frame gave it. The recordings hold a frame with the whole split, one with part, one with none.
test('usage events: only the declared fields, whole counts; the split is absent where the service gave none', () => {
  assert.deepEqual(USAGE_FIELDS, ['prompt', 'response', 'total', 'prompt_text', 'prompt_audio', 'response_text', 'response_audio']);
  assert.deepEqual(USAGE_SPLIT, USAGE_FIELDS.slice(3));
  const sizes = new Map();
  for (const [name, file] of Object.entries(FRAME_FILES)) {
    for (const f of file.frames) {
      for (const e of f.expect.filter(x => x.kind === 'usage')) {
        const fields = Object.keys(e).filter(k => k !== 'kind');
        assert.deepEqual(fields.filter(k => !USAGE_FIELDS.includes(k)), [], name + ': ' + f.name);
        for (const k of fields) assert.ok(e[k] === null || (Number.isInteger(e[k]) && e[k] >= 0), name + ': ' + k);
        sizes.set(name, (sizes.get(name) || new Set()).add(fields.filter(k => USAGE_SPLIT.includes(k)).length));
      }
    }
  }
  for (const name of providerNames()) assert.ok(sizes.get(name).has(0), name + ': a recorded usage with no split');
  assert.ok(sizes.get('alibaba').has(4) && sizes.get('google').has(3), 'the whole split is recorded for each service');
});

// What each service can say: google has no "took the turn" and no "began a reply"; alibaba has no handle and no
// going-away. Together the recordings cover every event; each covers its own list, written here.
const SAYS = {
  google: ['ready', 'student_text', 'ling_text', 'ling_audio', 'student_starts', 'cut_off', 'turn_over', 'handle', 'going_away', 'usage', 'refused'],
  alibaba: ['greeted', 'ready', 'cut_off', 'student_done', 'ling_starts', 'student_text', 'ling_text', 'ling_audio', 'turn_over', 'usage', 'refused', 'tool_call', 'student_starts', 'turn_withdrawn', 'ling_item'],
};
test('the frames cover every event a frame can mean, and each provider\'s every event it can say', () => {
  assert.deepEqual(Object.keys(SAYS).sort(), providerNames().slice().sort());
  const all = new Set();
  for (const [name, file] of Object.entries(FRAME_FILES)) {
    const seen = new Set(file.frames.flatMap(f => f.expect.map(e => e.kind)));
    assert.deepEqual([...seen].sort(), SAYS[name].slice().sort(), name);
    for (const k of seen) all.add(k);
  }
  assert.deepEqual([...all].sort(), [...EVENTS].sort());
});

test('alibaba: the first frame is the whole session — text and audio, 16 kHz in and 24 kHz out, the service\'s caption, its own end-of-turn (smart_turn), the door\'s instruction, and the tools it is handed; she opens with [start] and a request', () => {
  const frame = setupFrame('alibaba', { model: 'qwen-audio-3.1-realtime-flash', instruction: 'Teach.' });
  assert.equal(frame.type, 'session.update');
  assert.deepEqual(frame.session.modalities, ['text', 'audio']);
  assert.equal(frame.session.instructions, 'Teach.');
  assert.equal(frame.session.voice, 'longanqian_v3.1', 'one named voice, the same in every talk');
  assert.deepEqual(frame.session.turn_detection, { type: 'smart_turn' });
  assert.ok(!/tools|tool_choice/.test(JSON.stringify(frame)), 'none asked, none sent');
  const withBoard = setupFrame('alibaba', { model: 'm', instruction: 'Teach.', tools: voiceTools({}) });
  assert.deepEqual(withBoard.session.tools, voiceTools({}).map(t => ({ type: 'function', ...t })));
  assert.equal(withBoard.session.tool_choice, 'auto');
  assert.ok(!JSON.stringify(setupFrame('google', { model: 'm', instruction: 'Teach.', tools: voiceTools({}) })).includes(WRITE_BOARD), 'a service whose tool wire is not known gets none');
  assert.deepEqual(ratesOf('alibaba'), { mic: 16000, voice: 24000 });
  const opening = openingFrames('alibaba');
  assert.equal(opening.length, 2);
  assert.equal(opening[0].item.content[0].text, START_TAG);
  assert.deepEqual(opening[1], { type: 'response.create' });
  assert.deepEqual(micEndFrames('alibaba'), [], 'a pause says nothing to this service');
});

test('the setup asks for the measured compression; a missing model or instruction is the caller\'s fault', () => {
  const setup = setupFrame('google', { model: 'gemini-3.8-live', instruction: 'x' }).setup;
  assert.deepEqual(setup.contextWindowCompression, { triggerTokens: 6000, slidingWindow: { targetTokens: 3000 } });
  assert.throws(() => setupFrame('google', { instruction: 'x' }), /model/);
  assert.throws(() => setupFrame('google', { model: 'm' }), /instruction/);
  assert.throws(() => meaningOf('nobody', {}), /no provider nobody/);
  assert.deepEqual(ratesOf('google'), { mic: 16000, voice: 24000 });
});

// ---- providers: an open set -----------------------------------------------------------------------------------
// A provider's wire lives in its entry, between `// ---- provider: <name> ----` and `// ---- end provider: <name> ----`.
// Outside those blocks no provider's field name may appear: a second provider is one more block and no other change.
const WIRE_FIELDS = /\b(session\.(?:update|created|updated)|input_audio_buffer|conversation\.item|response\.(?:create|created|done|audio|audio_transcript)|input_audio_transcription|turn_detection|server_vad|smart_turn|audio_start_ms|turn_invalid|previous_item_id|item_id|function_call(?:_output)?|silence_duration_ms|sample_rate|modalities|input_text|input_tokens|output_tokens|total_tokens|input_tokens_details|output_tokens_details|text_tokens|audio_tokens|promptTokensDetails|responseTokensDetails|tokenCount|modality|qwen\w*|setupComplete|serverContent|inputTranscription|outputTranscription|modelTurn|inlineData|mimeType|interrupted|turnComplete|sessionResumptionUpdate|sessionResumption|newHandle|resumable|goAway|timeLeft|usageMetadata|promptTokenCount|responseTokenCount|totalTokenCount|realtimeInput|audioStreamEnd|generationConfig|responseModalities|systemInstruction|contextWindowCompression|slidingWindow|triggerTokens|targetTokens)\b/;
const live = readText('../scripts/live.mjs');
const blocks = [...live.matchAll(/\/\/ ---- provider: ([a-z0-9_]+) ----\n([\s\S]*?)\/\/ ---- end provider: \1 ----/g)];

// The voice service uses the setup its grant carries and ignores the socket's (measured 2026-11-23: a grant fixed to
// the model alone left the teacher's instruction out, and she spoke as anyone's assistant). So the session's setup is
// made once (sessionAsk), handed to the engine with every grant request, and the first frame is the same setup plus
// the model the engine named.
// The object inside a first frame that holds the session (google's `setup`, alibaba's `session`): the one whose keys
// include every key of what the engine is asked to carry.
const sessionIn = (frame, ask) => Object.values(frame).find(v => v && typeof v === 'object' && Object.keys(ask).every(k => k in v));
test('LOCK: the grant is asked WITH the session\'s setup, which names no model; the first frame is that setup plus what the socket needs; she is asked to speak first once', () => {
  for (const provider of providerNames()) {
    const ask = sessionAsk(provider, { instruction: 'Teach.', handle: 'h1' });
    assert.ok(!('model' in ask) && !('generationConfig' in ask), 'the engine fixes the model and the output, not the page');
    assert.ok(JSON.stringify(ask).includes('Teach.'), 'the instruction rides in what the engine is asked to carry');
    // A service with a handle carries it; one without sends the same setup with or without it.
    const withHandle = JSON.stringify(setupFrame(provider, { model: 'm', instruction: 'Teach.', handle: 'h1' }));
    const without = JSON.stringify(setupFrame(provider, { model: 'm', instruction: 'Teach.' }));
    if (withHandle !== without) assert.ok(JSON.stringify(ask).includes('h1'), provider + ': the handle rides in the grant too');
    const frame = sessionIn(setupFrame(provider, { model: 'm', instruction: 'Teach.', handle: 'h1' }), ask);
    assert.ok(frame, provider + ': the first frame holds the session');
    for (const key of Object.keys(ask)) assert.deepEqual(frame[key], ask[key], key + ' is the same in the grant and on the socket');
    assert.deepEqual(openingFrames(provider), textFrames(provider, START_TAG));
  }
  assert.throws(() => sessionAsk('google', {}), /instruction/);
  const page = stripComments(readText('../scripts/live.js'));
  assert.match(page, /grantOf\(await ask\('POST', ROUTES\.grant, \{ provider, setup: sessionAsk\(provider, voice\) \}\)\)/, 'every grant request carries the session\'s setup, and its answer is read by live.mjs grantOf');
  assert.equal((page.match(/ROUTES\.grant/g) || []).length, 1, 'one place asks a grant: a reconnect goes through it too');
  assert.equal((page.match(/openingFrames\(/g) || []).length, 2, 'the opening is sent when a talk first connects, and when a free talk turns into the lesson; never on a reconnect');
  assert.ok(instructionFor({ persona, look: LOOK, language: 'en' }).includes(START_TAG), 'her instruction says what the start tag means');
});

// WHICH service a lesson uses is the engine's to say (GET /api/live lists providers in its order of preference); the
// skill's list is a set of dialects whose order means nothing. Flipping services is one edit in the engine.
test('LOCK: providers are a set of dialects; each wire lives in its own entry and nowhere else in the file', () => {
  assert.deepEqual(providerNames(), PROVIDERS.map(p => p.name));
  assert.equal(new Set(providerNames()).size, providerNames().length, 'one entry per provider');
  for (const name of providerNames()) assert.ok(hasDialect(name));
  assert.ok(!hasDialect('nobody') && !hasDialect(undefined));
  assert.deepEqual(blocks.map(b => b[1]).sort(), providerNames().slice().sort(), 'one marked block per declared provider');
  for (const p of PROVIDERS) for (const fn of ['setup', 'mic', 'micEnd', 'text', 'meaning']) assert.equal(typeof p[fn], 'function', p.name + ' has ' + fn);
  let outside = live;
  for (const b of blocks) outside = outside.replace(b[0], '');
  const code = stripComments(outside);
  assert.ok(!WIRE_FIELDS.test(code), 'a provider\'s field name outside its entry: ' + WIRE_FIELDS.exec(code));
  for (const b of blocks) assert.ok(WIRE_FIELDS.test(b[2]), 'the ' + b[1] + ' block no longer holds its wire: the lock looks at the wrong thing');
});

test('one act may be several frames or none: every frame builder of an act returns a list', () => {
  for (const provider of providerNames()) {
    for (const frames of [openingFrames(provider), textFrames(provider, 'hi'), micEndFrames(provider), nudgeFrames(provider)]) assert.ok(Array.isArray(frames), provider);
  }
  assert.deepEqual(nudgeFrames('alibaba'), [{ type: 'response.create' }], 'a bare request for her answer');
  assert.deepEqual(nudgeFrames('google'), [], 'nothing: it never says it took a turn');
});

// A missed answer (the service took the student's turn and began no reply) is asked for once, from one place: the
// watchdog, armed by `student_done`, and at once by a turn taken back that had stopped a reply she owes (`turn_withdrawn`), and disarmed
// by her reply beginning, a cut, a pause, a drop or the end. So a nudge never follows an answered turn (she would repeat herself).
test('LOCK: the nudge is sent from one place, the watchdog, which only a turn she owes an answer arms and every way out of a turn disarms', () => {
  const page = stripComments(readText('../scripts/live.js'));
  assert.equal((page.match(/nudgeFrames\(/g) || []).length, 1, 'one place sends a nudge');
  const fired = /function watchFired\(\) \{([\s\S]*?)\n  \}/.exec(page);
  assert.ok(fired && /nudgeFrames\(provider\)/.test(fired[1]), 'the nudge is the watchdog\'s');
  assert.match(fired[1], /if \(!watch\.nudged\)/, 'once a turn');
  assert.equal((page.match(/\barmWatch\(/g) || []).length, 5, 'armed in four places (and defined once)');
  assert.match(page, /sendAll\(socket, frames\);\s*armWatch\(\);/, 'armed by a late result told');
  assert.match(page, /case 'student_done':\s*speaks = false;\s*armWatch\(\);/, 'armed by the service taking the student\'s turn');
  assert.match(page, /case 'turn_withdrawn':[\s\S]{0,200}?if \(!owed\) return;[\s\S]{0,120}?armWatch\(0\);/, 'and by a turn taken back, only while she owes a reply');
  assert.match(page, /function askOn\(was\) \{[\s\S]{0,160}?armWatch\(0\);/, 'and when she owes the rest of a reply stopped while being made (askOn)');
  for (const where of [/case 'ling_starts':[\s\S]{0,400}?disarmWatch\(\)/, /case 'cut_off': \{[\s\S]{0,800}?disarmWatch\(\)/, /function pause\(why = null\) \{[\s\S]{0,120}?disarmWatch\(\)/, /async function comeBack\(to\) \{[\s\S]{0,400}?disarmWatch\(\)/, /function closeVoice\(\) \{[\s\S]{0,200}?disarmWatch\(\)/, /async function end\(\) \{[\s\S]{0,200}?disarmWatch\(\)/, /function goBroken\(why\) \{[\s\S]{0,60}?disarmWatch\(\)/, /function spokeOver\(level\) \{[\s\S]{0,200}?disarmWatch\(\)/]) {
    assert.match(page, where, 'disarmed: ' + where);
  }
});

test('LOCK: the page walks the ENGINE\'s order — the first provider of GET /api/live that is ready and has a dialect — never the skill\'s own list', () => {
  const page = stripComments(readText('../scripts/live.js'));
  const chooser = /function providerFrom\(reply\) \{([\s\S]*?)\n\}/.exec(page);
  assert.ok(chooser, 'providerFrom is where the provider is chosen');
  assert.match(chooser[1], /for \(const entry of listed\)/, 'it walks the reply\'s list, in the reply\'s order');
  assert.match(chooser[1], /entry\.ready === true && hasDialect\(entry\.id\)/, 'ready, and a dialect live.mjs has');
  assert.ok(!/providerNames|PROVIDERS/.test(page), 'live.js reads no list of the skill\'s');
  assert.equal((page.match(/providerFrom\(/g) || []).length, 3, 'one chooser, asked by liveOffer and start');
});

test('LOCK: no other file of the skill reads a provider\'s frame', () => {
  for (const dir of ['../scripts/', '../core/']) {
    for (const file of ['apply.mjs', 'lesson.mjs', 'transcript.mjs', 'store.mjs', 'door.mjs', 'door.js', 'lingyu.js', 'mic.js', 'voice.mjs', 'screens.mjs', 'live.js'].filter(f => dir === '../scripts/' && existsSync(fileURLToPath(new URL(dir + f, import.meta.url))))) {
      assert.ok(!WIRE_FIELDS.test(stripComments(readText(dir + file))), file + ' reads a provider\'s frame');
    }
  }
});

// live.js runs a live talk in the page. It reads events, never frames, and names no provider: the one it uses is the
// first of the engine's list that is ready and that live.mjs speaks. Its token is used to open a socket and nowhere else.
test('LOCK: live.js names no provider and no provider field, makes and reads frames only through live.mjs, and never keeps or logs the address it was given', () => {
  const code = stripComments(readText('../scripts/live.js'));
  assert.ok(existsSync(fileURLToPath(new URL('../scripts/live.js', import.meta.url))), 'the lock looks at a file that is not there');
  assert.ok(!WIRE_FIELDS.test(code), 'live.js names a provider\'s field: ' + WIRE_FIELDS.exec(code));
  for (const name of providerNames()) assert.ok(!new RegExp('\\b' + name + '\\b', 'i').test(code), 'live.js names the provider ' + name);
  assert.match(code, /from '\.\/live\.mjs'/);
  for (const fn of ['setupFrame', 'micFrame', 'micEndFrames', 'meaningOf']) assert.ok(new RegExp('\\b' + fn + '\\(').test(code), 'live.js does not use ' + fn);
  assert.ok(!/JSON\.parse/.test(code), 'live.js parses a frame itself');
  // It logs through one door (deps.log): facts of its sound and timing, never words or the address.
  assert.deepEqual(code.match(/\bconsole\.[a-z]+/g), ['console.info'], 'live.js logs through one door');
  assert.match(code, /log: line => console\.info\('\[lingyu live\] ' \+ line\)/);
  assert.ok(!/deps\.log\([^)]*(?:text|caption|grant|address|socket)\b/.test(code), 'a log line carries words or the address');
  assert.ok(!/localStorage|sessionStorage|indexedDB/.test(code), 'live.js stores');
  // The engine's grant is read by live.mjs grantOf alone (the address and model checked, the cap and count read, the refusal
  // named); here its address is opened once, into the socket, and the token field is never read at all.
  assert.ok(!/ws_url|max_minutes|lessons_left/.test(code), 'live.js reads a field of the grant itself, not through grantOf');
  assert.deepEqual(code.match(/grant\.wsUrl/g).length, 1, 'the address is opened once: nothing else reads it');
  assert.ok(!/\.token\b/.test(code), 'live.js reads the token');
  assert.ok(!/\.token\b/.test(stripComments(readText('../scripts/live.mjs'))), 'live.mjs grantOf reads the token');
  // The grant's `model` string is the one other field read: kept as data for the view (the live bar shows it), never
  // interpreted, never compared to a name; the page's own files carry no model name (live-page.test.mjs).
  assert.deepEqual(code.match(/grant\.model/g).length, 1, 'the model is read once, then kept: nothing else reads it');
  assert.equal((code.match(/voiceModel = /g) || []).length, 2, 'one place keeps it (and it starts empty)');
  assert.ok(/model: voiceModel/.test(code), 'it leaves live.js only through view()');
});

// ---- the instruction --------------------------------------------------------------------------------------
test('the instruction is built from Look: who she is, the language, what is known, today\'s plan, the weak points with the student\'s own line, and how she talks at this stage', () => {
  assert.equal(LOOK.ok, true);
  assert.equal(LOOK.stage, 'lesson');
  const text = instructionFor({ persona, look: LOOK, language: 'en' });
  assert.ok(text.startsWith(persona.trim() + '\n'), 'the persona is the first words, verbatim');
  assert.match(text, /This is a spoken lesson/);
  assert.match(text, /Speak English, the language being taught/);
  assert.match(text, /- job: developer/);
  assert.match(text, /Not known yet .*native_language/);
  assert.match(text, /about B1 to B2, still being calibrated/);
  assert.match(text, /focuses on: past_tense_dropped/);
  assert.match(text, /stand-up/, 'a word due');
  assert.match(text, /Past events told in the present tense \(mistake\): they said "It take me two hours\."; better: "It took me two hours\."/);
  assert.match(text, /Answers too short to carry the talk \(habit\)/);
  assert.match(text, /## Keeping a talk going/);
  assert.match(text, /one question at a time/i);
  assert.match(text, /You have the blackboard in this talk/);
  assert.match(text, /THE BLACKBOARD\. .*write_board/);
  assert.match(text, /The board is instant: write on it without a word about it/, 'a board write needs no words');
  assert.ok(!/never speak of a tool|never speak of your tools|never mention a tool/i.test(text), 'the lesson never forbids the few words she says before a call that takes a moment (the engine\'s voice.toml [manner])');
  assert.ok(!/Never a streak, never "you missed"|No guilt/.test(text), 'the old rules are gone');
  assert.ok(!/## When a talk is waiting to be reviewed/.test(text), 'the after-class review is the text model\'s, not the voice\'s');
  assert.ok(!/## If they say the judgement is wrong/.test(text));
  assert.ok(text.length <= PLACE_CHARS, 'the instruction stays small: ' + text.length);
});

// A live Begin answers the voice's instruction, made door-side from the SAME picture Look gives the teacher at that
// moment and the stage's whole guide; a typed Begin answers as before; the page never gets the picture itself.
test('Begin live answers the instruction instructionFor makes from Look\'s picture; a typed Begin has none; the picture stays door-side', () => {
  const file = readJson('./apply-cases.json');
  const api = moduleApi(practiceFiles);
  runCases({ ...file, scenarios: [file.scenarios[0]] }, api);
  const now = '2026-11-06T10:00:00.000Z';
  const ctx = { now, device: 'mac-live', utcOffsetMinutes: 0, language: 'en', sessionId: '', salt: 'ab', chats: { 'chat-live': { skill: 'lingyu', save: '', rows: [] } } };
  const look = api.call('look', { for: 'ling', guide: 'true' }, { ...ctx, chats: {} }).reply;
  const begin = api.call('begin', { for: 'page', language: 'en', scene: 'work', talk_session: 'chat-live', mode: 'live' }, ctx).reply;
  assert.equal(begin.ok, true, JSON.stringify(begin));
  // Look's picture once this Begin is done: the open talk is the new one (Look itself names no open talk in `look`).
  const after = api.call('look', { for: 'ling', guide: 'true' }, { ...ctx, chats: {} }).reply;
  const picture = { ...after };
  for (const key of ['this_chat', 'guide', 'guide_kept']) delete picture[key];
  assert.equal(begin.instruction, instructionFor({ persona, look: picture, guide: guideOf(look.stage), language: 'en' }));
  assert.match(begin.instruction, /It take me two hours\./, 'the student\'s weak point from the record reaches the voice');
  assert.deepEqual(Object.keys(begin).sort(), ['closed', 'instruction', 'ok', 'talk', 'tools'], 'the page gets the words, not the picture');
  api.call('end', { for: 'page', talk: begin.talk.id }, ctx);
  const typed = api.call('begin', { for: 'page', language: 'en', scene: 'work', talk_session: 'chat-live' }, ctx).reply;
  assert.equal(typed.ok, true);
  assert.deepEqual(Object.keys(typed).sort(), ['closed', 'ok', 'talk'], 'a typed Begin answers exactly as before');
});

test('the instruction of a first meeting: nothing known, how to ask, and no weak points; Chinese is named for a zh talk', () => {
  const first = { ok: true, stage: 'first_meeting', facts: {}, missing_facts: ['studied_for', 'job'], level: {}, plan: null, today: { items: [], words_due: [] }, weaknesses: [] };
  const text = instructionFor({ persona, look: first, guide: guideOf('first_meeting'), language: 'zh' });
  assert.match(text, /Nothing is noted about the student in their lessons yet/);
  assert.match(text, /## How to ask/);
  assert.match(text, /Speak Mandarin Chinese/);
  assert.ok(!/Weak points to bring back/.test(text));
  assert.throws(() => instructionFor({ persona, look: first, language: 'fr' }), /no language fr/);
  assert.throws(() => instructionFor({ persona, look: { ok: false }, language: 'en' }), /Look reply/);
});

// ---- Linggen Cloud's grant: what the site and the engine say, read in ONE place ----------------------------------------------
// linggensite functions/api/_lib/liveTokens.ts: the grant carries `max_minutes` (the lesson's cap); its refusals are fixed
// codes (402 not_subscribed, with `limit` trial | trial_lessons from a site that names one; 429 daily_cap | lessons_used),
// and the engine's own (409 no_key, 429 slow_down). The page ends the lesson at the cap (the site cannot cut a socket).
// No count of lessons is read, whatever the engine passes on.
const GOOD = { provider: 'alibaba', model: 'qwen-x', ws_url: 'wss://voice.test/x?api_key=SECRET', token: 'SECRET', expires: '2026-11-28T10:00:00Z' };

test('grantOf: a good answer carries the address, the model and the lesson\'s cap; an own key names none', () => {
  const cloud = grantOf({ status: 200, body: { ...GOOD, max_minutes: 20 } });
  assert.deepEqual(cloud, { ok: true, wsUrl: GOOD.ws_url, model: 'qwen-x', maxMinutes: 20 });
  assert.deepEqual(grantOf({ status: 200, body: GOOD }), { ok: true, wsUrl: GOOD.ws_url, model: 'qwen-x', maxMinutes: null }, 'absent: no cap');
  for (const bad of [0, -3, 1.5, '20', NaN]) assert.equal(grantOf({ status: 200, body: { ...GOOD, max_minutes: bad } }).maxMinutes, null, 'not a cap: ' + bad);
});

test('grantOf: no count of lessons is read, whatever the engine passes on (null, a number, or nonsense)', () => {
  for (const left of [null, 9, 0, -1, 2.5, '9']) {
    const got = grantOf({ status: 200, body: { ...GOOD, max_minutes: 20, lessons_left: left } });
    assert.deepEqual(got, { ok: true, wsUrl: GOOD.ws_url, model: 'qwen-x', maxMinutes: 20 }, 'lessons_left ' + JSON.stringify(left));
    assert.ok(!('lessonsLeft' in got), 'the answer has no count');
  }
});

test('grantOf: each refusal the site or the engine names is its own code; anything else stays grant_failed', () => {
  assert.deepEqual([...GRANT_REFUSALS].sort(), ['daily_cap', 'lessons_used', 'no_key', 'not_subscribed', 'slow_down', 'trial_lesson_used', 'trial_used']);
  const refusal = (status, error, limit) => grantOf({ status, body: limit === undefined ? { error } : { error, limit } });
  assert.deepEqual(refusal(402, 'not_subscribed'), { ok: false, code: 'not_subscribed' }, 'today\'s site names no limit');
  assert.deepEqual(refusal(429, 'lessons_used'), { ok: false, code: 'lessons_used' });
  assert.deepEqual(refusal(429, 'daily_cap'), { ok: false, code: 'daily_cap' });
  assert.deepEqual(refusal(429, 'slow_down'), { ok: false, code: 'slow_down' });
  assert.deepEqual(refusal(409, 'no_key'), { ok: false, code: 'no_key' });
  for (const [status, error] of [[502, 'provider_down'], [502, 'key_refused'], [400, 'unknown_provider'], [400, 'bad_setup'], [401, 'Unauthorized'], [500, undefined], [429, 'a_code_nobody_knows']]) {
    assert.deepEqual(refusal(status, error), { ok: false, code: 'grant_failed' }, status + ' ' + error);
  }
  assert.deepEqual(grantOf(null), { ok: false, code: 'grant_failed' }, 'the engine could not be reached');
  assert.deepEqual(grantOf({ status: 200, body: { ...GOOD, ws_url: undefined } }), { ok: false, code: 'grant_failed' }, 'a yes with no address');
  assert.deepEqual(grantOf({ status: 200, body: { ...GOOD, model: 7 } }), { ok: false, code: 'grant_failed' });
  assert.deepEqual(grantOf({ status: 200, body: { error: 'not_subscribed' } }), { ok: false, code: 'grant_failed' }, 'a refusal code is believed only with a refusing status');
});

// The four cases a person is told apart by (a site that names the limit): the free trial used up; the trial's one lesson used;
// today's limit; the allowance used. The first two are `not_subscribed` with the limit beside it, read in refusalCode alone.
test('grantOf: the trial used up, the trial\'s lesson used, today\'s limit and the allowance used are four codes', () => {
  const refusal = (status, error, limit) => grantOf({ status, body: { error, limit } });
  assert.deepEqual(refusal(402, 'not_subscribed', 'trial'), { ok: false, code: 'trial_used' });
  assert.deepEqual(refusal(402, 'not_subscribed', 'trial_lessons'), { ok: false, code: 'trial_lesson_used' });
  assert.deepEqual(refusal(429, 'daily_cap', 'day'), { ok: false, code: 'daily_cap' });
  assert.deepEqual(refusal(429, 'lessons_used', 'month'), { ok: false, code: 'lessons_used' });
  // A limit the page does not know, or one that is not text, changes nothing; another word is never turned into a trial's.
  for (const limit of ['later', '', null, 7, undefined, '__proto__', 'constructor']) assert.deepEqual(refusal(402, 'not_subscribed', limit), { ok: false, code: 'not_subscribed' }, String(limit));
  assert.deepEqual(refusal(429, 'daily_cap', 'trial'), { ok: false, code: 'daily_cap' }, 'a limit means something beside not_subscribed only');
  assert.deepEqual(refusal(502, 'provider_down', 'trial'), { ok: false, code: 'grant_failed' });
  assert.deepEqual(Object.values(TRIAL_LIMITS).sort(), ['trial_lesson_used', 'trial_used']);
  assert.equal(refusalCode('not_subscribed', 'trial'), 'trial_used');
  assert.equal(refusalCode('no_key', undefined), 'no_key');
});

test('lessonClock: the end at the cap and a warning a minute before; no cap, no clock; a cap too short to warn only ends', () => {
  assert.equal(LESSON_WARN_MS, 60_000);
  assert.deepEqual(lessonClock(20), { warnAfterMs: 19 * 60_000, endAfterMs: 20 * 60_000 });
  assert.deepEqual(lessonClock(2), { warnAfterMs: 60_000, endAfterMs: 120_000 });
  assert.deepEqual(lessonClock(1), { warnAfterMs: null, endAfterMs: 60_000 });
  assert.equal(lessonClock(null), null);
  assert.equal(lessonClock(0), null);
});

// D2, D3, D4 (Hanli 2026-11-23, taken 2026-11-28): the first meeting opens with an initiation, in the language being taught.
// She says what Lingyu is, how it goes, and that a mistake is never pointed out during a talk; only then the
// first question. It is the guide's section `Open the talk yourself`, so the typed teacher and the voice both have it.
test('the first meeting opens with what Lingyu is and how it goes, for an English and a Chinese student; no later stage has it', () => {
  const first = { ok: true, stage: 'first_meeting', facts: {}, missing_facts: ['studied_for', 'job'], level: {}, plan: null, today: { items: [], words_due: [] }, weaknesses: [] };
  for (const language of ['en', 'zh']) {
    const text = instructionFor({ persona, look: first, guide: guideOf('first_meeting'), language });
    assert.match(text, /## Open the talk yourself/, language);
    const opening = text.slice(text.indexOf('## Open the talk yourself'), text.indexOf('## What you want to learn'));
    for (const part of [/Lingyu/, /after-class card/, /mistakes/, /words to keep/, /get to know them/, /plan they agree to/, /by the plan and by what they need/, /just talk/, /in a free talk you never stop them to correct them/, /only a part meant for practice/, /first question/, /This is Lingyu, where I teach you English/, /这里是灵语/]) {
      assert.match(opening, part, language + ': ' + part);
    }
    assert.match(text, /In a first meeting your guide gives you an opening/, language + ': the voice is told this opening is longer than her usual turn');
  }
  const later = instructionFor({ persona, look: LOOK, guide: guideOf('lesson'), language: 'en' });
  assert.ok(!/after-class card/.test(later), 'a later lesson does not introduce Lingyu again');
});

test('the talk so far, for a device that keeps no rows of the talk, on a resume: the newest 40 lines and at most 6,000 characters, under the heading, in spoken order', () => {
  assert.equal(SOFAR_LINES, 40);
  assert.equal(SOFAR_CHARS, 6000);
  assert.equal(talkSoFarText([]), '', 'nothing said yet: nothing');
  const lines = Array.from({ length: 60 }, (_, i) => ({ who: i % 2 ? 'student' : 'teacher', text: 'Line number ' + i + '.' }));
  const text = talkSoFarText(lines);
  assert.ok(text.startsWith(SOFAR_HEADING + '\n'));
  const tail = text.slice(SOFAR_HEADING.length + 1).split('\n');
  assert.equal(tail.length, 40);
  assert.equal(tail[0], 'Ling: Line number 20.');
  assert.equal(tail[39], 'Student: Line number 59.');
  const long = Array.from({ length: 30 }, (_, i) => ({ who: 'student', text: String(i).padStart(3, '0') + ' ' + 'x'.repeat(400) }));
  const kept = talkSoFarText(long).slice(SOFAR_HEADING.length + 1).split('\n');
  assert.ok(kept.join('\n').length <= SOFAR_CHARS && kept.length >= 14 && kept[kept.length - 1].startsWith('Student: 029'), 'the newest lines, within the characters: ' + kept.length);
});

// ONE LING, ONE APP (engine doc/product-spec.md principle 10): the lesson is the place's part of her words, the same on every device. She
// always has her text side beside the voice, so no text sent with tools says she has no other tool, and none begins by saying who she is.
test('LOCK: every instruction the lesson gives a voice, at every stage, names her text side and never "no other tool"', () => {
  const looks = [LOOK, { ...LOOK, stage: 'first_meeting' }, { ...LOOK, free_talk: { lesson: 'open' } }];
  for (const look of looks) {
    const text = instructionFor({ persona, look, language: 'en' });
    assert.ok(!/no other tool/i.test(text), 'no other tool: ' + look.stage);
    assert.match(text, /text_side/);
    assert.ok(text.startsWith(persona.trim()), 'the lesson begins with how she teaches, never with who she is');
  }
  assert.ok(!/no other tool/i.test(stripComments(readText('../scripts/live.mjs'))), 'the words are gone from the code');
});

test('the talking sections are the guides\' own headings: every one names a section a guide has, and every stage a talk can be held in gives some', () => {
  const headings = STAGES.flatMap(s => [...guideOf(s).matchAll(/^## (.+)$/gm)].map(m => m[1])).concat([...shipped.references['free-talk'].matchAll(/^## (.+)$/gm)].map(m => m[1]));
  for (const h of TALK_SECTIONS) assert.ok(headings.some(x => x.startsWith(h)), 'no guide has a section "' + h + '"');
  for (const stage of ['first_meeting', 'planning', 'proposed', 'lesson']) assert.ok(talkSectionsOf(guideOf(stage)).length > 0, stage + ' gives the voice nothing');
  const judging = talkSectionsOf(guideOf('judging'));
  assert.equal(judging.length, 1, 'the judging guide is review, and one short talk section');
  assert.match(judging[0], /^## Keeping them talking/);
  assert.match(judging[0], /so the review has material/);
  assert.ok(!/## When a talk is waiting to be reviewed/.test(judging[0]));
});

// ---- portable -------------------------------------------------------------------------------------------------
test('live.mjs is pure: no import at all, no clock, no random source, nothing node-only; the runner likewise', () => {
  const source = stripComments(live);
  assert.ok(!/(?:^|\n)\s*import\s/.test(source) && !/\bimport\s*\(/.test(source), 'live.mjs imports');
  const code = stripStrings(source);
  for (const [pattern, name] of NODE_ONLY_OR_NONPORTABLE) assert.ok(!pattern.test(code), 'live.mjs uses ' + name);
  assert.ok(!/\b(WebSocket|fetch|document|window|TextDecoder|TextEncoder|atob|btoa)\b/.test(code), 'live.mjs reaches past pure code');
  const runner = stripComments(readText('./live-runner.mjs'));
  for (const m of runner.matchAll(/from\s*['"]([^'"]+)['"]/g)) assert.equal(m[1], '../scripts/live.mjs');
  for (const [pattern, name] of NODE_ONLY_OR_NONPORTABLE) assert.ok(!pattern.test(stripStrings(runner)), 'live-runner.mjs uses ' + name);
});

test('JavaScriptCore runs live.mjs: every frame, the setup, and the same instruction as node', { skip: existsSync(JSC) ? false : 'no jsc on this machine' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'lingyu-live-'));
  try {
    const look = join(dir, 'look.json');
    const guide = join(dir, 'guide.md');
    writeFileSync(look, JSON.stringify({ ...LOOK, guide: undefined }));
    writeFileSync(guide, guideOf('lesson'));
    const personaFile = join(dir, 'persona.md');
    writeFileSync(personaFile, persona);
    const harness = fileURLToPath(new URL('./jsc-live-harness.mjs', import.meta.url));
    for (const name of providerNames()) {
      const frames = fileURLToPath(new URL('./live-frames/' + name + '.json', import.meta.url));
      const run = spawnSync(JSC, ['-m', harness, '--', frames, look, guide, personaFile], { encoding: 'utf8' });
      assert.equal(run.status, 0, run.stdout + run.stderr);
      const total = runLive(FRAME_FILES[name]).length;
      assert.ok(run.stdout.includes('jsc live: ' + total + ' of ' + total + ' checks pass'), name + ': ' + run.stdout);
      const fromJsc = JSON.parse(/^INSTRUCTION (.*)$/m.exec(run.stdout)[1]);
      assert.equal(fromJsc, instructionFor({ persona, look: LOOK, guide: guideOf('lesson'), language: 'en' }), 'the same words in both runtimes');
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---- the persona is one text, given to both models ---------------------------------------------------------------------
test('LOCK: the voice instruction carries references/persona.md verbatim, first, and instructionFor refuses to run without it', () => {
  for (const stage of ['first_meeting', 'planning', 'proposed', 'lesson']) {
    const look = { ...LOOK, stage };
    const text = instructionFor({ persona, look, guide: guideOf(stage), language: 'en' });
    assert.ok(text.startsWith(persona.trim() + '\n'), stage);
    assert.equal(text.split(persona.trim()).length, 2, stage + ': the persona appears once');
  }
  for (const bad of [undefined, '', 7]) assert.throws(() => instructionFor({ persona: bad, look: LOOK, guide: guideOf('lesson'), language: 'en' }), /persona/);
});

test('the spoken form is all live.mjs says of her: no word of the persona\'s doctrine is written there', () => {
  const code = stripComments(live);
  for (const doctrine of [/\bnot customer service\b/i, /\breproach/i, /\bsnaps back\b/i, /\bstreak/i, /you missed/i, /\bguilt\b/i, /recast|say the right form/i]) assert.ok(!doctrine.test(code), 'live.mjs holds ' + doctrine);
});

// ---- the lesson's aim, what is on record, and the wrap-up -----------------------------------------------------------------
const brief = briefs();
const afterEach = (text, first, then) => assert.ok(text.indexOf(first) >= 0 && text.indexOf(first) < text.indexOf(then), first + ' comes before ' + then);

test('the rich practice brief (no ladder): the persona, the spoken form, the language, today\'s aim and length, the record, the plan and weak points, then the talk sections', () => {
  const text = brief.rich;
  assert.ok(text.startsWith(persona.trim() + '\n'));
  for (const [first, then] of [[persona.trim().slice(0, 40), 'This is a spoken lesson'], ['This is a spoken lesson', 'Speak English'], ['Speak English', "Today's lesson is about 15 minutes."], ["Today's lesson is about 15 minutes.", 'On record'], ['On record', 'About the student'], ['About the student', 'Weak points to bring back'], ['Weak points to bring back', 'How you talk at this stage']]) afterEach(text, first, then);
  assert.match(text, /Today's aim: practise Past events told in the present tense\.\n/);
  assert.match(text, /- Last lesson: 2026-11-21, 6 days ago, 12 minutes\. Its aim: Past events told in the present tense; the aim was not reached\./);
  assert.match(text, /- This week \(from 2026-11-23\): practised on 0 days, 0 minutes \(the week's plan: 60 minutes\)\.\n/);
  assert.match(text, /- Planned days this week: 4; passed without practice: 4; still to come: 0\. Only these passed days count as missed\.\n/);
  assert.match(text, /- What went well in the last review \(the only past praise you may give\): You told the weekend story in order\./);
  assert.match(text, /- Homework from 2026-11-19: "Write five sentences about your week\.", done\./);
  assert.match(text, /"Read page two aloud\.", not done\./);
  assert.match(text, /"Learn the words from the list\.", not checked yet, so ask them first\./);
  assert.match(text, /- Their goal: speak up in meetings/);
  assert.match(text, /- Noted after the lesson of 2026-11-21: tired, short answers/);
  assert.match(text, /## The shape of a lesson/);
});

test('the empty practice brief (no ladder, aim, homework or plan on record): an aim from the weak points, ten minutes, and nothing in the record that is not there', () => {
  const text = brief.empty;
  assert.match(text, /Today's lesson is about 10 minutes\./);
  assert.match(text, /Today's aim: practise Past events/);
  const record = text.slice(text.indexOf('On record'), text.indexOf('About the student')).trim().split('\n');
  assert.equal(record.length, 3, 'the header, the last lesson and what went well, nothing else: ' + record.join(' | '));
  assert.match(record[1], /^- Last lesson: 2026-11-16, 11 days ago, 20 minutes\.$/, 'no aim then, so no aim and no result in the line');
  assert.match(record[2], /^- What went well in the last review/);
  assert.ok(!/This week|Homework from|Their goal|Noted after/.test(text));
});

test('without a ladder, a builder-shaped save (one `other` weak point, no plan) practises the weak point by its label', () => {
  const text = brief.other;
  assert.match(text, /Today's lesson is about 10 minutes\.\nToday's aim: practise Verb forms after to\.\n/);
  assert.match(text, /Weak points to bring back[^]*- Verb forms after to \(mistake\): they said "I look forward to meet new people\."; better: "I look forward to meeting new people\."/);
  assert.match(text, /- What went well in the last review \(the only past praise you may give\): You gave reasons without being asked\./);
  assert.ok(!/practise other\b/.test(text));
  assert.ok(text.length <= PLACE_CHARS, String(text.length));
});

test('the week in the brief: Monday morning has no missed day and says so; Thursday names the days that passed without practice', () => {
  const monday = practiceBrief(richLog(), { now: '2026-11-23T08:00:00.000Z' });
  assert.match(monday, /- This week \(from 2026-11-23\): practised on 0 days, 0 minutes \(the week's plan: 60 minutes\)\./);
  assert.match(monday, /- Planned days this week: 4; passed without practice: 0; still to come: 4\. No planned day is missed yet: say nothing about missed days\./);
  assert.ok(!/0 days of 4|of 4 planned/.test(monday));
  const thursday = practiceBrief(richLog(), { now: '2026-11-26T09:00:00.000Z' });
  assert.match(thursday, /- Planned days this week: 4; passed without practice: 3; still to come: 1\. Only these passed days count as missed\./);
  for (const text of [monday, thursday]) assert.ok(text.length <= PLACE_CHARS, String(text.length));
});

test('the unit brief teaches one card in five parts and reviews only the last point, homework and one weak point', () => {
  const text = brief.unit;
  const [prior, card, later] = shipped.ladders['en-general'].bands.find(b => b.band === 'B2').units;
  assert.match(text, /Course position: B2, unit 2 of \d+/);
  for (const part of [card.can_do, card.point.name, card.point.rule, ...card.point.examples, ...card.point.slips.flatMap(s => [s.said, s.better]), ...card.phrases, card.check]) assert.ok(text.includes(part), part);
  assert.ok(text.includes(prior.point.name));
  assert.ok(!text.includes(prior.point.rule) && !text.includes(later.point.rule), 'the next unit\'s card comes when she calls for it');
  assert.equal(text.match(/^Rule:/gm).length, 1);
  assert.match(text, /There is a next unit: next_unit gives you its card/);
  assert.match(text, /Earlier weak point.*not asked yet/);
  assert.ok(text.split('\n').some(line => line.startsWith('- Homework from ') && line.includes(prior.check)));
  assert.equal(text.match(/^Earlier weak point/gm).length, 1);
  assert.ok(!text.includes('Weak points to bring back'));
  assert.deepEqual([...text.matchAll(/^\d\. ([^.]+)\./gm)].map(m => m[1]), ['Opening', 'Review', 'Try, then teach', 'Guided practice', 'A game', 'Close']);
  assert.ok(text.includes(shipped.references.talk.split('{{opening}}')[1].trim()));
});

test('a unit with a life tells its scene, dialogue and practice items, in the brief and in the next unit\'s card; a unit without one tells none of them', () => {
  const bands = shipped.ladders['en-general'].bands;
  const lived = bands.find(b => b.band === 'B1').units[0];
  const { scene, dialogue, practice, game, source, ...plain } = lived;
  assert.ok(lived.scene && lived.dialogue && lived.practice && lived.game && lived.source, 'the first B1 unit has a life');
  assert.ok(!plain.scene && !plain.dialogue, 'a plain unit is taught from its point alone');
  const review = { last_point: 'x', last_result: 'met' };
  const lesson = unit => instructionFor({ look: { ...LOOK, stage: 'lesson', course_lesson: { band: 'B1', number: 1, total: 12, done: 0, unit, review } }, persona, guide: stageGuide('lesson', shipped, { unit }), language: 'en' });
  const text = lesson(lived);
  const told = lifeLines(lived);
  assert.ok(told.length > 10 && told.join('\n').length <= LIFE_CHARS);
  for (const line of [...told, ...lived.dialogue.map(l => l.who + ': ' + l.text)]) assert.ok(text.includes(line), line);
  assert.ok(lived.practice.translate.every(t => text.includes(t.zh) && text.includes(t.en)), 'the Chinese prompt and its English');
  assert.match(text, /Scene: .*; Maya and Dan; /);
  assert.deepEqual(lifeLines(plain), []);
  assert.doesNotMatch(lesson(plain), /Scene:|Dialogue \(|Practice \(|Games \(/);
  const card = nextUnit({ open_talk: { aim: {} }, course_lesson: { then: { band: 'B1', number: 2, total: 12, unit: lived } } }).card;
  for (const line of told) assert.ok(card.includes(line), 'the next unit\'s card: ' + line);
  assert.doesNotMatch(nextUnit({ open_talk: { aim: {} }, course_lesson: { then: { band: 'B2', number: 2, total: 12, unit: plain } } }).card, /Scene:|Dialogue \(/);
});

test('course brief marks an answered weak point and omits a missing second card', () => {
  const card = shipped.ladders['en-general'].bands.find(b => b.band === 'B2').units[0];
  const look = { ...LOOK, course_lesson: { band: 'B2', number: 1, total: 1, unit: card, review: { last_point: null, weak_point: { label: 'Articles', said: 'A sentence.', better: 'The sentence.', asked: true } } } };
  const text = instructionFor({ look, persona, guide: guideOf('lesson'), language: 'en' });
  assert.match(text, /Earlier weak point.*already asked/);
  assert.doesNotMatch(text, /There is a next unit/);
  assert.equal((text.match(/^Rule:/gm) || []).length, 1);
});

test('LOCK: the longest things a lesson can hold, all at once, still leave a text of the lesson the engine takes', t => {
  const max = 'x'.repeat(160);
  const talkWith = (id, day, extra) => make('session', { language: 'en', scene: 'work', started: '2026-11-' + day + 'T10:00:00.000Z', minutes: 12, lines: [{ who: 'teacher', text: 'Hello.' }, { who: 'student', text: 'Hi.' }], ...extra }, { device: 'mac', now: '2026-11-' + day + 'T11:00:00.000Z', id });
  const tasks = n => Array.from({ length: n }, (_, i) => ({ task: String(i) + max.slice(1) }));
  const log = richLog().concat([
    talkWith('w1', '22', { homework: tasks(3) }), talkWith('w2', '23', { homework: tasks(3), aim: { focus: ['other'], other: max, minutes: 20, note: max } }),
    make('finding', { session: 'w2', level: { low: 'B1', high: 'B2' }, strengths: [max, max, max, max], weaknesses: [], words: [], mood_note: max, aim_result: { result: 'not_reached' } }, { device: 'mac', now: '2026-11-23T12:00:00.000Z', id: 'wf2' }),
  ]);
  const args = { subject: max, focus: 'third_person_s,short_answers,past_tense_dropped', minutes: '30' };
  const ladder = shipped.ladders['en-general'];
  const fill = n => 'x'.repeat(n);
  const card = { id: 'b2-01', can_do: 'I can ' + fill(114), check: max,
    point: { name: fill(60), rule: fill(240), examples: Array(3).fill(fill(90)), slips: Array(2).fill({ said: fill(90), better: fill(90) }) }, phrases: Array(8).fill(fill(50)) };
  const longLadder = { ...ladder, bands: [{ band: 'B2', can_do: 'I can practise.', units: [card, { ...card, id: 'b2-02' }] }] };
  const long = { args, shipped: { ...shipped, ladders: { 'en-general': longLadder } } };
  // A first course lesson carries the briefing; every later one the review cues and the homework instead, and is the longer.
  const later = log.map(r => (r.id === 'w2' ? { ...r, aim: { unit: 'b2-01', focus: [], minutes: 20, note: max } } : r));
  const texts = [practiceBrief(log, { args }), liveBrief(later, long), liveBrief(log, long)];
  assert.match(texts[2], /Course briefing:/);
  assert.doesNotMatch(texts[2], /Homework from|passed without practice/, 'the first course lesson holds nobody to what came before the course');
  assert.ok(!texts[1].includes('Course briefing:') && /Earlier weak point/.test(texts[1]) && /- Homework from /.test(texts[1]), 'the later lesson is the one measured');
  assert.match(texts[0], /Today's aim: practise/);
  assert.ok(texts[1].includes('Rule: ' + card.point.rule));
  assert.match(texts[0], /What went well in the last review[^\n]*x{160}; [^\n]*x{160}; [^\n]*x{160}\n/);
  assert.match(texts[1], /What went well in the last review[^\n;]*x{100,}…?\n/, 'a course brief keeps one good thing from last time');
  for (const text of texts) {
    assert.ok(text.length <= PLACE_CHARS, 'the worst brief is ' + text.length);
  }
  t.diagnostic(`Worst Begin brief: ${Math.max(...texts.map(text => text.length))} characters (practice ${texts[0].length}, course ${texts[1].length}, first course ${texts[2].length})`);
});

// Every text of the student's at the longest the records keep it (or longer than they do), in every stage, both languages and every unit of
// the real courses: the engine takes each, and what she is to do and teach is in it whole.
test('LOCK: however long the student\'s own texts are, every lesson\'s text is one the engine takes, its instruction whole; the limit is the engine\'s', t => {
  assert.equal(PLACE_CHARS, readJson('./live-engine-cases.json').limits.place_chars);
  const long = (n, c = 'y') => c.repeat(n);
  const factsAt = n => ({ ...Object.fromEntries(FIRST_MEETING.facts.map(f => [f.key, long(n)])), native_language: 'Chinese' });
  // In a first meeting there is nothing yet but what they have just told.
  const stuffed = (look, language) => (look.stage === 'first_meeting' ? { ok: true, stage: look.stage, facts: factsAt(200) } : {
    ...look,
    facts: factsAt(200),
    level: { [language]: { low: 'B1', high: 'B2', calibrating: true } },
    weaknesses: Array.from({ length: 5 }, (_, i) => ({ language, key: 'k' + i, label: long(160), nature: 'grammar', quotes: [{ text: long(4000), better: long(4000) }] })),
    plan: { focus: ['k0', 'k1', 'k2'] },
    today: { items: Array.from({ length: 4 }, () => ({ kind: 'talk', label: long(500), minutes: 15 })), words_due: Array.from({ length: 20 }, () => ({ text: long(60) })) },
    open_talk: { ...(look.open_talk || {}), aim: { focus: ['k0', 'k1', 'k2'], minutes: 30, note: long(160) } },
    on_record: {
      last_lesson: { date: '2026-11-26', days_since: 1, minutes: 30, aim: { focus: ['k0', 'k1', 'k2'] }, aim_result: { result: 'partly' } },
      week: { week_start: '2026-11-23', days_practised: 1, minutes_done: 30, minutes_planned: 60, days_planned: 4, days_missed: 1, days_ahead: 2 },
      homework: Array.from({ length: 3 }, () => ({ given_on: '2026-11-26', task: long(160), state: 'open' })), went_well: Array.from({ length: 4 }, () => long(160)), mood_note: { date: '2026-11-26', note: long(160) },
    },
  });
  const longest = {};
  // The guide as the lesson hands it over: a course lesson's is talk.md (lesson.mjs withGuides passes the card), not the practice fallback.
  const take = (name, look, stage, language, whole) => {
    const guide = stageGuide(stage, shipped, look.course_lesson);
    const text = instructionFor({ look: stuffed(look, language), persona, guide, language });
    assert.ok(text.length <= PLACE_CHARS, name + ': ' + text.length);
    for (const part of [persona.trim(), ...talkSectionsOf(guide), ...whole]) assert.ok(text.includes(part), name + ' lost ' + part.slice(0, 60));
    longest[name] = Math.max(longest[name] || 0, text.length);
  };
  for (const language of ['en', 'zh']) {
    for (const stage of STAGES) take(language + ' ' + stage, { ...LOOK, stage, course_lesson: undefined }, stage, language, []);
    for (const ladder of Object.values(shipped.ladders).filter(l => l.language === language)) for (const { band, units } of ladder.bands) units.forEach((unit, i) => {
      const review = { last_point: long(60), last_result: 'partly', weak_point: { label: long(160), said: long(4000), better: long(4000), asked: false } };
      // A unit with its recording held carries the listening step's line (apply.mjs listenOf puts it on the card): the longest case.
      const next = units[i + 1];
      const clip = id => (ladder.listen || {})[id];
      const card = { band, number: i + 1, total: units.length, done: i, unit, ...(clip(unit.id) ? { listen: clip(unit.id) } : {}), then: next ? { unit: next, band, number: i + 2, total: units.length, ...(clip(next.id) ? { listen: clip(next.id) } : {}) } : undefined, review };
      take(language + ' course ' + unit.id, { ...LOOK, stage: 'lesson', course_lesson: card }, 'lesson', language, [unit.point.rule, unit.check, ...unit.phrases, ...(clip(unit.id) ? ['After teaching, call play_recording.'] : [])]);
    });
  }
  t.diagnostic('Longest lesson texts, the student\'s texts at their longest: ' + Object.entries(longest).map(([k, n]) => k + ' ' + n).join(', '));
});

test('LOCK: the free key spelled in live.mjs is the core\'s', () => {
  assert.equal(OTHER_FOCUS_KEY, OTHER_KEY);
});

test('the first meeting\'s brief: no aim, no record, the welcome\'s opening, and the persona once', () => {
  const text = brief['first-meeting'];
  assert.ok(!/Today's lesson|Today's aim|On record|shape of a lesson/.test(text));
  assert.match(text, /## Open the talk yourself/);
  assert.match(text, /Nothing is noted about the student in their lessons yet/);
  assert.equal(text.split(persona.trim()).length, 2);
});

test('LOCK: every line of the record block is a fact with its words, none is empty; no brief says a thing is saved before it is or tells her to set or record anything', () => {
  for (const [name, text] of Object.entries(brief)) {
    assert.ok(text.length <= PLACE_CHARS, name + ' stays under the lock: ' + text.length);
    assert.match(text, /Say that you have saved something only after it succeeded/, name);
    assert.ok(!/\b(set|record|save|write down|note down|mark) (the|their|this|that|an?) (aim|homework|task|goal|result)/i.test(text), name + ' tells her to write something down');
    assert.ok(!/(?:^|\n)- *\n|\bnull\b|\bundefined\b|\[object/.test(text), name + ' has an empty or broken line');
  }
  const record = brief.rich.slice(brief.rich.indexOf('On record'), brief.rich.indexOf('About the student')).trim().split('\n').slice(1);
  assert.ok(record.length >= 6 && record.every(l => /^- [A-Z]/.test(l)), record.join(' | '));
});

test('the brief of a lesson with the student\'s own subject carries it, and stays under the lock with the longest things a lesson can hold', () => {
  const text = practiceBrief(richLog(), { args: { subject: 'x'.repeat(160), focus: 'third_person_s,short_answers,past_tense_dropped', minutes: '30' } });
  assert.match(text, /Today's lesson is about 30 minutes\./);
  assert.match(text, /The student brought their own subject: "x{160}"\./);
  assert.ok(text.length <= PLACE_CHARS, String(text.length));
});

test('the words of the core\'s closed sets are spelled here for every member and no other', () => {
  assert.deepEqual(Object.keys(AIM_RESULT_WORDS).sort(), Object.keys(AIM_RESULTS).sort());
  assert.deepEqual(Object.keys(HOMEWORK_STATE_WORDS).sort(), Object.keys(HOMEWORK_STATES).sort());
});

test('the wrap-up: a tag she is sent near the agreed length, as one text frame like the start tag; the clock is beside the lesson clock', () => {
  assert.equal(WRAP_UP_TAG, '[wrap-up]');
  for (const provider of providerNames()) assert.deepEqual(wrapUpFrames(provider), textFrames(provider, WRAP_UP_TAG), provider);
  assert.equal(wrapUpFrames('alibaba')[0].item.content[0].text, WRAP_UP_TAG);
  assert.equal(WRAP_UP_LEAD_MS, 90_000);
  assert.equal(wrapUpAfterMs(15), 15 * 60_000 - 90_000);
  assert.equal(wrapUpAfterMs(15, 10), 10 * 60_000 - 90_000, 'never past the grant\'s cap');
  assert.equal(wrapUpAfterMs(15, 30), 15 * 60_000 - 90_000);
  assert.equal(wrapUpAfterMs(3), 90_000);
  for (const none of [null, undefined, 0, 2, 1.5, '15', NaN]) assert.equal(wrapUpAfterMs(none), null, String(none));
  assert.equal(wrapUpAfterMs(5, 2), null, 'a cap too short to leave time');
});

test('LOCK: the page sends the wrap-up tag from one place: a timer started once the voice is up, only while it is live', () => {
  const page = stripComments(readText('../scripts/live.js'));
  assert.equal((page.match(/wrapUpFrames\(/g) || []).length, 1, 'one place sends the tag');
  assert.equal((page.match(/startWrapUp\(/g) || []).length, 4, 'declared once; started beside the lesson clock, when a free talk turns into the lesson, and when a voice that was given up is asked for again');
  // One sender, `payWrapUp`, which pays only what is owed; the timer calls it while live, `become('live')` when it was not.
  assert.ok(/function payWrapUp\(\) \{\s*if \(!wrapOwed \|\| !socket\) return;\s*wrapOwed = false;\s*closing = 'asked';\s*askReply\(wrapUpFrames\(provider\)\);/.test(page));
  assert.ok(/wrapOwed = true; if \(state === 'live'\) payWrapUp\(\);/.test(page), 'the timer pays only while live');
  assert.equal((page.match(/payWrapUp\(\)/g) || []).length, 3, 'declared once, called by the timer and by become(live)');
  assert.ok(/agreedMinutes = begun\.talk\.aim \? begun\.talk\.aim\.minutes : null/.test(page), 'the length is the one Begin settled');
  assert.ok(/WRAP_UP_TAG/.test(stripComments(live)) && !/\[wrap-up\]/.test(page), 'the tag is spelled in live.mjs only');
});

// ---- the blackboard and a typed line ------------------------------------------------------------------------------------
test('her tool is answered and she goes on; spoken over, it is answered and she does not; a typed line stops a reply only while one is being made', () => {
  const out = toolFrames('alibaba', [{ id: 'c1', output: '{"ok":true}' }, { id: 'c2', output: '{"ok":true}' }], true);
  assert.deepEqual(out.map(f => f.type), ['conversation.item.create', 'conversation.item.create', 'response.create']);
  assert.deepEqual(out[0].item, { type: 'function_call_output', call_id: 'c1', output: '{"ok":true}' });
  assert.equal(toolFrames('alibaba', [{ id: 'c1', output: '{}' }], false).length, 1);
  assert.deepEqual(typedFrames('alibaba', 'hi', true).map(f => f.type), ['response.cancel', 'conversation.item.create', 'response.create']);
  assert.deepEqual(typedFrames('alibaba', 'hi', false), textFrames('alibaba', 'hi'));
  assert.deepEqual(typedFrames('google', 'hi', true), textFrames('google', 'hi'));
  assert.deepEqual(toolFrames('google', [{ id: 'c1', output: '{}' }], true), []);
});

test('the board: what she writes, newest last, a correction with what was said; nothing that is not writing; the oldest wiped', () => {
  const write = (board, item) => written(board, JSON.stringify(item));
  let board = write(clean(), { kind: 'pattern', text: ' need + to +  verb ' });
  board = write(board, { kind: 'correction', text: 'I enjoy cooking', wrong: 'I enjoy to cook' });
  assert.deepEqual(board, [{ kind: 'pattern', text: 'need + to + verb' }, { kind: 'correction', text: 'I enjoy cooking', wrong: 'I enjoy to cook' }]);
  for (const bad of ['{torn', '{}', '{"kind":"song","text":"x"}', '{"kind":"example","text":"  "}', 'null']) assert.equal(written(board, bad), board, bad);
  assert.deepEqual(write(board, { kind: 'correction', text: 'Same', wrong: 'same' }).at(-1), { kind: 'correction', text: 'Same' });
  assert.deepEqual(write(board, { kind: 'example', text: 'Need + to + verb' }).map(b => b.kind), ['correction', 'example'], 'written again, it moves to the end');
  for (let i = 0; i < 9; i++) board = write(board, { kind: 'example', text: 'line ' + i });
  assert.deepEqual(board.map(b => b.text), ['line 4', 'line 5', 'line 6', 'line 7', 'line 8']);
  assert.equal(board.length, BOARD_LINES);
  assert.equal(write(clean(), { kind: 'example', text: 'x'.repeat(500) })[0].text.length, BOARD_CHARS);
  assert.deepEqual(voiceTools({})[0].parameters.properties.kind.enum, [...BOARD_KINDS]);
});

test('every later course lesson opens as a teacher who knows the student: the units done, the last lesson, then today\'s', () => {
  assert.match(brief.unit, /Course position: B2, unit 2 of \d+; 1 of them done\./);
  assert.match(brief.unit, /good to see you again; how many of the band's units are done/);
});

// ---- free talk -----------------------------------------------------------------------------------------------------------
test('the voice has the tool that fits: to start the lesson while one is open, to say it is over in a lesson; a running session is given new words without its end-of-speech rule', () => {
  const names = look => voiceTools(look).map(t => t.name);
  assert.deepEqual(names({ free_talk: { lesson: 'open' } }), [WRITE_BOARD, START_LESSON]);
  assert.deepEqual(names({ free_talk: { lesson: 'more' } }), [WRITE_BOARD, START_LESSON], 'one more, when they ask');
  assert.deepEqual(names({ free_talk: { lesson: 'taken' } }), [WRITE_BOARD]);
  assert.deepEqual(names({ free_talk: { lesson: null } }), [WRITE_BOARD]);
  assert.deepEqual(names({ open_talk: { aim: { unit: 'b2-01' } } }), [WRITE_BOARD, LESSON_OVER]);
  assert.deepEqual(names({ open_talk: {} }), [WRITE_BOARD], 'a first meeting');
  const then = { band: 'B2', number: 3, total: 12, unit: shipped.ladders['en-general'].bands.find(b => b.band === 'B2').units[2] };
  const lesson = { open_talk: { aim: { unit: 'b2-02' } }, course_lesson: { then } };
  assert.deepEqual(names(lesson), [WRITE_BOARD, NEXT_UNIT, LESSON_OVER], 'there is a unit to go on to');
  const next = nextUnit(lesson);
  assert.deepEqual([next.band, next.number, next.total, next.point], ['B2', 3, 12, then.unit.point.name]);
  for (const part of [then.unit.can_do, then.unit.point.name, then.unit.point.rule, ...then.unit.point.examples, then.unit.check]) assert.ok(next.card.includes(part), part);
  assert.equal(nextUnit({ open_talk: { aim: {} }, course_lesson: {} }), null);
  assert.equal(nextUnit({ ...lesson, free_talk: { lesson: 'taken' } }), null, 'in a free talk nothing is taught');
  assert.deepEqual([canChange('alibaba'), canChange('google')], [true, false]);
  const [frame, more] = changeFrames('alibaba', { instruction: 'New.', tools: voiceTools({}) });
  assert.equal(more, undefined);
  assert.deepEqual(Object.keys(frame.session).sort(), ['instructions', 'tool_choice', 'tools'], 'the service refuses a changed turn_detection once sound came');
  assert.deepEqual(changeFrames('google', { instruction: 'New.', tools: [] }), []);
});

test('the brief of a free talk: who she is, where the course stands and the lesson still open, how free talk goes; no unit, no homework, no record to hold them to', () => {
  const text = freeBrief();
  assert.match(text, /## Free talk \(the hidden tag \[start\] opens it\)/);
  assert.match(text, /Their course: B2; 1 of its \d+ units done\./);
  assert.match(text, /The last lesson taught: .+\.\nToday's lesson has not been taken yet; it is about: .+\./);
  assert.doesNotMatch(text, /The shape of a lesson|Course position|Homework from|On record|lesson_over/);
  assert.ok(!text.includes('undefined') && !text.includes('null'));
});

// ---- her text side, beside the talk ----------------------------------------------------------------------------

test('an aside puts a word of her text side in her context and asks for no reply; Gemini is told nothing', () => {
  const said = '[your text side] recalled: their exam is on 14 May';
  assert.deepEqual(asideFrames('alibaba', said), [{ type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text: said }] } }]);
  assert.ok(!asideFrames('alibaba', said).some(f => f.type === 'response.create'), 'no reply is asked for');
  assert.deepEqual(asideFrames('alibaba', said)[0], noteFrames('alibaba', said)[0], 'the same word as a note, without the request');
  assert.deepEqual([asideFrames('google', said), noteFrames('google', said)], [[], []]);
});

test('lateNote: her calls, her text side\'s items as they are, a typed line, and a question alone as a line of its own', () => {
  const found = { id: 'r1', section: 'found', weight: 'tell', text: '[your text side] for your ask a3: "Coffee Break Spanish"; the link is in the chat' };
  const both = lateNote([{ name: 'WebSearch', state: 'done', result: 'nine' }, found, { typed: 'What is a fig?' }]);
  assert.ok(both.startsWith('What your call of WebSearch gave (done): nine\n\n' + found.text + '\n\n' + TYPED_IN_CHAT + ': "What is a fig?"'), both);
  assert.ok(lateNote([{ typed: '' }]).startsWith(TYPED_IN_CHAT + '. Your text side answers it there'), 'a line with no words still says where the answer is');
  assert.match(both, /the answer is in the chat/);
  assert.match(both, /Tell them now, in a sentence or two, then go on with the talk\.$/);
  const question = { id: 'card-1', section: 'question', weight: 'tell', text: '[your text side] needs their yes on the screen: "change lesson.mjs"' };
  const asks = lateNote([question]);
  assert.ok(asks.startsWith(question.text + '\n\n'), asks);
  assert.match(asks, /as a sentence of its own/);
  assert.match(asks, /on their screen/);
});

test('stateText: what her text side told her, the newest last, within its characters; nothing when it told nothing', () => {
  assert.equal(stateText([]), '');
  assert.equal(stateText(null), '');
  const items = Array.from({ length: 30 }, (_, i) => ({ id: 'r' + i, section: 'did', weight: 'quiet', text: '[your text side] kept in memory: fact ' + String(i).padStart(2, '0') + ' ' + 'x'.repeat(150) }));
  const text = stateText(items);
  assert.ok(text.startsWith('\n\n' + STATE_HEADING + '\n- [your text side]'), text.slice(0, 80));
  const kept = text.trim().split('\n').slice(1);
  assert.ok(kept.join('\n').length <= STATE_CHARS && kept.length < 30 && kept[kept.length - 1].includes('fact 29'), kept.length + ' kept');
});

test('a line that keeps dying at once: the shared `drops` cases (the phone runs the same on live_wire.dart dropsSoon)', () => {
  for (const { name, lived_ms, stops_at } of FRAME_FILES.alibaba.drops) {
    let soon = 0, stops = null;
    lived_ms.forEach((ms, i) => {
      soon = dropsSoon(soon, i === 0 ? null : ms);
      if (stops === null && soon >= DROPS_SOON_MOST) stops = i;
    });
    assert.equal(stops, stops_at, name);
  }
});
