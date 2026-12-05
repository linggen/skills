// live-flow.mjs — a live (spoken) talk through scripts/live.js in a REAL browser, with a FAKE voice service, a FAKE
// microphone and the engine's addresses answered by this script. Not a repo test (the name is not *.test.mjs).
//
//   node live-flow.mjs --pw <path to playwright/index.mjs> --shared <the engine's shared/ folder> [--skill <the lingyu folder>]
//   (--skill: needed only when this file is run from outside the skill's tests/ folder)
//
// Nothing listens on a port and nothing leaves the machine: every request of the page is answered here (Playwright's
// own routing; an address not answered is aborted and fails the run), and the voice service is Playwright's WebSocket
// routing speaking the measured wire (live/wire.md). The page is a BARE test page (live-flow.html beside this file in
// the skill) that loads live.js and shows its state as text. The door is the REAL scripts/door.mjs, run as a program
// over a scratch home made for the run and removed after it. The microphone is Chromium's fake capture fed from a WAV
// this Mac makes with `say` and `afconvert` (without them: Chromium's own fake sound, said in a line).
//
// What it checks, talk 1 (this Mac can hear; the en-intro lesson, 44 lines):
//   the provider is the engine's first ready one that live.mjs speaks; the setup frame the service got is live.mjs's and carries the engine's instruction with the door's lesson in it; 16 kHz sound arrives; her voice
//   is scheduled gaplessly and is cut when the student speaks over her; pause stops the sound (and says the stream
//   ended), resume sends again; after a go-away and a close the SAME talk goes on over a second connection that carries
//   the newest handle; in the save after End: the 44 lines in spoken order, student lines `device` where the fake
//   hearing answered and `vendor` where it failed (even when one hearing finished after the next turn began); the
//   review refuses a mistake quoting a `vendor` line (or a `device` one: D5) and, on its last try, drops those and keeps the rest.
// Talks 1 to 3 run on a fake engine that lists alibaba first with no key for it: the Gemini lesson as it was.
// Talk 4 (the engine lists alibaba first and ready; the Qwen wire, live/wire-qwen.md): the socket is opened at the
//   grant's address; the page's first frame, sent after the service opened its session, is live.mjs's whole setup;
//   the opening is two frames and she greets; captions; a pause sends nothing; her sound, arriving far faster than it
//   plays, is dropped at once when the student speaks over her while it plays, and the start of what they said over
//   her is in the clip this Mac hears; the save has the lines in spoken order with their source marks (a caption the
//   service wrote in Chinese stays a `vendor` caption); an answered turn gets no nudge; a turn the service took and
//   did not answer gets exactly one bare request, then her answer; a second such turn: one request, then the quiet
//   `no_answer` notice, the talk still live, and the notice gone when she next answers; a drop (this service gives no
//   handle): the door is asked Resume once every line is at the door, a fresh grant, and the second connection's setup
//   carries the earlier lines under "The talk so far" and no [start]; she goes on, and the save is whole.
// Talk 2 (this Mac cannot hear): no clip is ever sent to be heard; every student line is `vendor`; a drop whose
//   reconnect is refused ends in `broken` with the talk still open and the microphone closed; End still records it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const flags = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) continue;
  const eq = argv[i].indexOf('=');
  if (eq >= 0) flags[argv[i].slice(2, eq)] = argv[i].slice(eq + 1);
  else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) flags[argv[i].slice(2)] = argv[++i];
  else flags[argv[i].slice(2)] = 'true';
}
if (!flags.pw) {
  console.log('live-flow: no --pw <playwright/index.mjs> given; it starts nothing and does nothing without it.');
  process.exit(0);
}
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(flags.skill || path.join(HERE, '..'));
if (!flags.shared) { console.error('live-flow: --shared <the engine\'s shared/ folder> is required (hold-to-talk.js is served from it)'); process.exit(2); }
const SHARED = path.resolve(flags.shared);
for (const need of [path.join(SKILL, 'scripts', 'live.js'), path.join(SKILL, 'tests', 'live-flow.html'), path.join(SHARED, 'hold-to-talk.js')]) {
  if (!fs.existsSync(need)) { console.error('live-flow: missing ' + need); process.exit(2); }
}
const { chromium } = await import(pathToFileURL(path.resolve(flags.pw)).href);
const { makeHome } = await import(pathToFileURL(path.join(SKILL, 'tests', 'door-support.mjs')).href);
const { sessionFixtures, analysisFixtures } = await import(pathToFileURL(path.join(SKILL, 'tests', 'support.mjs')).href);
const live = await import(pathToFileURL(path.join(SKILL, 'scripts', 'live.mjs')).href);
const fakes = await import(pathToFileURL(path.join(SKILL, 'tests', 'live-fakes.mjs')).href);
const { PROVIDER, MODEL, QWEN, QWEN_MODEL, VOICE_ADDRESS, until, asHeard } = fakes;

const t0 = Date.now();
const log = (...a) => console.log('[' + ((Date.now() - t0) / 1000).toFixed(1).padStart(6) + 's]', ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok: Boolean(ok) });
  log((ok ? 'PASS ' : 'FAIL ') + name + (ok || detail === undefined ? '' : ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail))));
}
// ---- the scratch home and the real door -----------------------------------------------------------------------------
const home = makeHome();
const DOOR = path.join(SKILL, 'scripts', 'door.mjs');
const doorCalls = [];
function door(verb, args, who = 'page') {
  const words = [DOOR, verb, '--for=' + who, ...Object.entries(args).map(([k, v]) => '--' + k + '=' + v)];
  return new Promise(resolve => {
    const child = spawn(process.execPath, words, { env: home.env, cwd: home.dir });
    let out = '';
    let err = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    child.on('close', () => {
      if (err.trim()) log('door stderr: ' + err.trim());
      resolve(out);
    });
  });
}
const doorNow = (verb, args, who = 'ling') => JSON.parse(spawnSync(process.execPath, [DOOR, verb, '--for=' + who, ...Object.entries(args).map(([k, v]) => '--' + k + '=' + v)], { env: home.env, cwd: home.dir, encoding: 'utf8' }).stdout);
const logRecords = () => home.log();

// ---- the fake microphone ----------------------------------------------------------------------------------------------
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'lingyu-live-flow-'));
const wav = fakes.fakeMicrophone(work);
log(wav ? 'fake microphone: ' + path.basename(wav) + ' (' + fs.statSync(wav).size + ' bytes, made with say + afconvert)' : 'fake microphone: SKIPPED the WAV (say or afconvert missing or failed) — Chromium\'s own fake sound is used instead');

// ---- the fake engine addresses -----------------------------------------------------------------------------------------
const ORIGIN = 'http://localhost:9763'; // a secure context; nothing listens there: every request is routed below
const fakeEngine = fakes.createFakeEngine();
const { talks } = fakeEngine; // the engine's side of the talk: who she is, her tools, what was said (live-talks-fake.mjs)
// What the voice is opened with for a lesson the door gave: the engine's words with the lesson at its place, and the lesson's tools beside hers.
const voiceOf = lesson => ({ instruction: talks.state.instructionOf(lesson.instruction), tools: live.toolsInTalk(lesson.tools || [], talks.state.tools) });
const HERS_TOO = talks.state.tools.map(t => ',' + t.name).join('');
const engine = fakeEngine.state; // hears, sttPosts, sttPlan, tokens, grants, grantBodies, liveAsks (live-fakes.mjs)
engine.unanswered = [];
engine.begin = null;

async function answerEngine(route, request) {
  const url = new URL(request.url());
  const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  if (url.pathname.startsWith('/api/skills/lingyu/tools/')) {
    const tool = url.pathname.split('/').pop();
    const args = JSON.parse(request.postData() || '{}');
    const stdout = await door(tool.toLowerCase(), args);
    doorCalls.push({ tool, args, reply: JSON.parse(stdout.trim().split('\n').pop()) });
    if (tool === 'Begin') engine.begin = doorCalls[doorCalls.length - 1].reply;
    return json(200, { stdout, stderr: '', exit_code: 0 });
  }
  const known = await fakeEngine.answer(url.pathname, request.method(), request.postData());
  if (known) return json(known.status, known.body);
  engine.unanswered.push(request.method() + ' ' + url.pathname);
  return route.abort();
}

function serveFile(route, file) {
  if (!fs.existsSync(file)) { engine.unanswered.push('file ' + file); return route.abort(); }
  const type = /\.html$/.test(file) ? 'text/html' : 'text/javascript';
  return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(file) });
}

// ---- the fake voice service: the wire as measured -----------------------------------------------------------------------
const voice = fakes.createFakeService();
const { service, onSocket, now, say } = voice;
let lingTurn, studentTurn;
let quiet;

// ---- the browser -----------------------------------------------------------------------------------------------------------
const browser = await chromium.launch({
  headless: true,
  args: fakes.browserArgs(wav),
});
const context = await browser.newContext();
await context.grantPermissions(['microphone'], { origin: ORIGIN });
const consoleLines = [];
let failed = false;
try {
  const page = await context.newPage();
  page.on('console', m => consoleLines.push(m.text()));
  page.on('pageerror', e => consoleLines.push('pageerror ' + e.message));
  await page.addInitScript(fakes.instrumentPage);
  const talking = voice.turns(page, () => !window.liveFlow.view().speaking);
  lingTurn = (_page, text, opts) => talking.lingTurn(text, opts);
  studentTurn = talking.studentTurn;
  quiet = () => talking.quiet();
  await page.routeWebSocket(VOICE_ADDRESS, onSocket);
  await page.route('**/*', (route, request) => {
    const url = new URL(request.url());
    if (url.origin !== ORIGIN) { engine.unanswered.push(request.url()); return route.abort(); }
    if (url.pathname.startsWith('/apps/lingyu/')) return serveFile(route, path.join(SKILL, url.pathname.slice('/apps/lingyu/'.length)));
    if (url.pathname.startsWith('/shared/')) return serveFile(route, path.join(SHARED, url.pathname.slice('/shared/'.length)));
    return answerEngine(route, request);
  });
  await page.goto(ORIGIN + '/apps/lingyu/tests/live-flow.html');
  await until('the test page', () => page.evaluate(() => document.getElementById('state').textContent === 'ready'));

  // ======== talk 1: this Mac hears ========
  const fixture = sessionFixtures().find(f => f.id === 'en-intro');
  const analysis = analysisFixtures().find(a => a.session === 'en-intro');
  const VENDOR_LINES = [6, 8, 24, 40]; // the hearing fails these turns: the line is the service's caption (past_tense_dropped's quotes)
  const DELAYED_LINE = 4; // this hearing answers late: the lines after it must still reach the door after it
  const studentLines = fixture.lines.map((l, i) => ({ ...l, n: i + 1 })).filter(l => l.who === 'student');
  engine.sttPlan = studentLines.map(l => (VENDOR_LINES.includes(l.n) ? { fail: true } : { text: l.text, delay: l.n === DELAYED_LINE ? 1500 : 0 }));
  home.chat('chat-live-1', { rows: [] });
  // Talks 1 to 3 are the Gemini lesson as it was: the engine lists alibaba first but has no key for it. Before them it
  // lists a service live.mjs has no dialect for: the page passes over both to the first it can use.
  engine.unready = { [QWEN]: 'no_key' };
  engine.order = ['acme-voice', QWEN, PROVIDER];
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'first_meeting', talkSession: 'chat-live-1' }));
  check('before a talk starts the view names no model', (await page.evaluate(() => window.liveFlow.view())).model === null);
  const started = await page.evaluate(() => window.liveFlow.start());
  check('a live talk\'s view carries the model the engine\'s grant named (talk 1, the Gemini lesson), as given', started.model === MODEL, started.model);
  check('talk 1 starts live', started.state === 'live' && started.hearing === 'device', started);
  check('the microphone is asked with echo cancellation and noise suppression, mono', await page.evaluate(() => window.__mic && window.__mic.audio.echoCancellation === true && window.__mic.audio.noiseSuppression === true && window.__mic.audio.channelCount === 1));
  const begin = engine.begin;
  check('Begin was live and answered an instruction', begin && begin.ok && begin.talk.mode === 'live' && !/You are Ling/.test(begin.instruction) && talks.state.opens[0].place_text === begin.instruction, begin);
  const first = service.connections[0];
  const expectedSetup = live.setupFrame(PROVIDER, { model: MODEL, ...voiceOf(begin) });
  check('the setup frame the service got is live.mjs\'s, with the door\'s instruction', JSON.stringify(first.setup) === JSON.stringify(expectedSetup), first.setup);
  // The voice service uses the setup its grant carries, not the socket's (measured), so the grant is asked WITH the
  // session's setup: live.mjs's, the door's instruction in it, no model (the engine fixes that), and nothing else.
  check('the grant asked names the provider and carries live.mjs\'s session setup with the door\'s instruction', engine.grantBodies[0] === JSON.stringify({ provider: PROVIDER, setup: live.sessionAsk(PROVIDER, voiceOf(begin)) }), engine.grantBodies[0]);
  const openings = conn => conn.frames.filter(f => JSON.stringify(f) === JSON.stringify(live.openingFrames(PROVIDER)[0])).length;
  check('she is asked to speak first: the opening frame is sent once when the talk first connects', openings(first) === 1, first.frames.slice(0, 3));
  check('the socket was opened at the address the engine gave', first.url === 'wss://voice.test/live?access_token=' + engine.tokens[0]);
  check('the provider is the engine\'s first that is ready and that live.mjs speaks (a listed one without a dialect is passed over)', JSON.parse(engine.grantBodies[0]).provider === PROVIDER && engine.grants === 1, engine.grantBodies[0]);
  engine.order = [QWEN, PROVIDER];

  await sleep(700);
  const mic = first.micFrames;
  const sizes = mic.map(f => f.bytes.length);
  const loud = mic.some(f => { let peak = 0; for (let i = 0; i + 1 < f.bytes.length; i += 2) peak = Math.max(peak, Math.abs(f.bytes.readInt16LE(i))); return peak > 300; });
  check('16 kHz sound arrives at the service in pieces of about 100 ms', mic.length >= 4 && mic.every(f => f.mime === 'audio/pcm;rate=16000') && sizes.every(s => s >= 3000 && s <= 3400), { frames: mic.length, sizes: sizes.slice(0, 6) });
  check('the sound is the microphone\'s, not silence', loud);

  const handles = ['h-first', 'h-second'];
  say({ sessionResumptionUpdate: { newHandle: handles[0], resumable: true } });
  const turns = [];
  let reconnected = false;
  for (let i = 0; i < fixture.lines.length; i++) {
    const line = fixture.lines[i];
    const n = i + 1;
    if (line.who === 'teacher') {
      turns.push(await lingTurn(page, line.text, n === 25 ? { pieces: 30, cutAfterMs: 1800 } : {}));
      if (n === 25) {
        const after = await page.evaluate(n0 => ({ played: window.__played.slice(n0), view: window.liveFlow.view() }), turns[turns.length - 1].before);
        const cutAt = Math.max(...after.played.map(p => p.stopped || 0));
        const allStopped = after.played.every(p => p.stopped !== null || p.when + p.duration <= cutAt + 0.001);
        check('spoken over: her voice stops at once and what was queued is dropped', after.played.length === 30 && allStopped && after.view.speaking === false, after.played.map(p => [p.when, p.stopped]));
        await sleep(200);
        check('nothing of the cut reply plays afterwards', await page.evaluate(n0 => window.__played.length === n0 + 30, turns[turns.length - 1].before));
      }
      if (n === 3) {
        const run = await page.evaluate(n0 => window.__played.slice(n0), turns[turns.length - 1].before);
        const gapless = run.length === 3 && run.every((p, k) => k === 0 || Math.abs(p.when - (run[k - 1].when + run[k - 1].duration)) < 1e-6) && run.every(p => p.rate === 24000);
        check('her voice: each 24 kHz piece is scheduled where the last ends (no gap, no overlap)', gapless, run);
      }
      if (n === 13) {
        await quiet(page);
        await page.evaluate(() => window.liveFlow.pause());
        await sleep(150);
        const ends = now().streamEnds;
        const count = now().micFrames.length;
        await sleep(800);
        const paused = await page.evaluate(() => window.liveFlow.view().state);
        check('pause: the service is told the stream ended, and no sound is sent', paused === 'paused' && ends === 1 && now().micFrames.length === count, { paused, ends, more: now().micFrames.length - count });
        await page.evaluate(() => window.liveFlow.resume());
        await sleep(600);
        check('resume: sound is sent again', now().micFrames.length > count + 2, now().micFrames.length - count);
      }
      if (n === 29) {
        say({ sessionResumptionUpdate: { newHandle: handles[1], resumable: true } });
        say({ sessionResumptionUpdate: { newHandle: 'h-not-resumable', resumable: false } });
        say({ goAway: { timeLeft: '1s' } });
        await sleep(150);
        await quiet(page);
        const before = service.connections.length;
        now().ws.close();
        await until('a second connection', () => service.connections.length === before + 1 && now().setup);
        await until('live again', () => page.evaluate(() => window.liveFlow.view().state === 'live'));
        const second = now();
        const v = await page.evaluate(() => window.liveFlow.view());
        var usageBeforeReconnect = v.usage.replies;
        check('a reconnect asks its grant with the handle, and does not say the opening again', JSON.parse(engine.grantBodies[1]).setup.sessionResumption.handle === handles[1] && openings(second) === 0, engine.grantBodies[1]);
        check('after a go-away and a close: a second connection with the newest resumable handle, the same talk', second.setup.setup.sessionResumption.handle === handles[1] && v.reconnects === 1 && v.talk === begin.talk.id && second.url.endsWith(engine.tokens[1]) && JSON.stringify(second.setup) === JSON.stringify(live.setupFrame(PROVIDER, { model: MODEL, ...voiceOf(begin), handle: handles[1] })), { handle: second.setup.setup.sessionResumption, v });
        reconnected = true;
      }
    } else {
      if (n !== 26) await quiet(page); // line 26 is what they said over her
      else await sleep(300);
      // The service's caption of a turn the Mac hears is not the record: it is sent changed, so the save shows which won.
      await studentTurn(line.text, t => (VENDOR_LINES.includes(n) ? t : t.replace(/\.$/, '') + ' (as the service heard it).'));
      if (n === 22) {
        const captions = await page.evaluate(() => window.liveFlow.view().captions);
        check('captions: her current sentence and the student\'s last, as the service gave them', captions.student === line.text.replace(/\.$/, '') + ' (as the service heard it).' && captions.ling === fixture.lines[20].text, captions);
      }
      await sleep(120);
    }
  }
  check('talk 1 reconnected once', reconnected);
  const ending = await page.evaluate(() => window.liveFlow.end());
  check('End: the talk is recorded', ending.state === 'ended' && ending.ended && ending.ended.ok === true && ending.lost === 0 && ending.waiting === 0, ending);
  check('every student turn was sent to be heard once, in the language left open, as a 16 kHz WAV', engine.sttPosts.length === studentLines.length && engine.sttPosts.every(p => p.language === 'auto' && p.wav.toString('ascii', 0, 4) === 'RIFF' && p.wav.readUInt32LE(24) === 16000 && p.wav.length > 44), engine.sttPosts.map(p => [p.language, p.wav.length]));
  const record = logRecords().find(r => r.kind === 'session' && r.id === begin.talk.id);
  check('usage accumulates across reconnect and is kept on the session', usageBeforeReconnect > 0 && ending.usage.replies > usageBeforeReconnect && record && record.usage && record.usage.replies === ending.usage.replies && record.usage.prompt === ending.usage.prompt, { before: usageBeforeReconnect, ending: ending.usage, record: record && record.usage });
  const expected = fixture.lines.map((l, i) => (l.who === 'teacher' ? { who: 'teacher', text: l.text } : { who: 'student', text: l.text, src: VENDOR_LINES.includes(i + 1) ? 'vendor' : 'device' }));
  expected[24].text = asHeard(record && record.lines[24], expected[24].text); // spoken over
  check('the save: 44 lines in spoken order, the one spoken over as far as it was heard; student lines device where heard, vendor where the hearing failed', record && JSON.stringify(record.lines) === JSON.stringify(expected), record && record.lines.map((l, i) => JSON.stringify(l) === JSON.stringify(expected[i]) ? '' : i + 1 + ':' + JSON.stringify(l)).filter(Boolean).slice(0, 5));
  check('the door was asked only Begin, Heard and End', [...new Set(doorCalls.map(c => c.tool))].sort().join() === 'Begin,End,Heard');

  const later = new Date(Date.now() + 60000).toISOString();
  const env = home.env;
  env.LINGYU_NOW = later;
  check('Analyse the live talk', doorNow('analyse', { session: begin.talk.id }).ok === true);
  const refused = doorNow('finding', { session: begin.talk.id, reply: JSON.stringify(analysis.good), say: 'You kept the talk going.' });
  check('the review refuses a mistake quoting a vendor line', refused.ok === false && refused.refused.some(r => r.why === 'spoken_not_verbatim'), refused.refused);
  const withoutPast = { ...analysis.good, weaknesses: analysis.good.weaknesses.filter(w => w.key !== 'past_tense_dropped') };
  const taken = doorNow('finding', { session: begin.talk.id, reply: JSON.stringify(withoutPast), say: 'You kept the talk going.' });
  // D5: this Mac's recogniser is Apple's, which repairs grammar: a mistake quoted from a line it heard is dropped too.
  const droppedPaths = (taken.dropped || []).filter(d => d.why === 'spoken_not_verbatim').length;
  check('the last try keeps what it can, and drops the mistakes quoted from lines this Mac heard as it drops the transcript ones', taken.ok === true && droppedPaths > 0, taken); // the answer had no past-tense quotes: what was dropped was heard by this Mac
  delete env.LINGYU_NOW;

  // ======== talk 2: this Mac cannot hear; the reconnect is refused ========
  engine.hears = false;
  const posted = engine.sttPosts.length;
  home.chat('chat-live-2', { rows: [] });
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'work', talkSession: 'chat-live-2' }));
  const stops = await page.evaluate(() => window.__trackStops);
  const started2 = await page.evaluate(() => window.liveFlow.start());
  check('talk 2 starts live, hearing from the service\'s captions', started2.state === 'live' && started2.hearing === 'vendor', started2);
  const talk2 = engine.begin.talk.id;
  const lines2 = fixture.lines.slice(0, 8);
  for (const line of lines2) {
    if (line.who === 'teacher') await lingTurn(page, line.text);
    else { await quiet(page); await studentTurn(line.text); await sleep(120); }
  }
  // The last student line is closed by her reply's end: she answers, then the line drops.
  await lingTurn(page, fixture.lines[8].text);
  await quiet(page);
  service.refuseNext = true;
  now().ws.close();
  const broken = await until('the failure state', async () => { const v = await page.evaluate(() => window.liveFlow.view()); return v.state === 'broken' ? v : null; }, 10000);
  check('a refused reconnect: the failure state, with a code', broken.code === 'reconnect_failed', broken);
  await until('the lines being written', () => page.evaluate(() => window.liveFlow.view().waiting === 0));
  check('the microphone is closed', (await page.evaluate(() => window.__trackStops)) > stops);
  const open = doorNow('view', {}, 'page');
  check('the talk is still open, with what was said', open.open_talk && open.open_talk.id === talk2 && open.open_talk.student_lines === 4, open.open_talk);
  check('no clip was sent to be heard when this Mac cannot hear', engine.sttPosts.length === posted, engine.sttPosts.length - posted);
  const ended2 = await page.evaluate(() => window.liveFlow.end());
  const record2 = logRecords().find(r => r.kind === 'session' && r.id === talk2);
  const expected2 = fixture.lines.slice(0, 9).map(l => (l.who === 'teacher' ? { who: 'teacher', text: l.text } : { who: 'student', text: l.text, src: 'vendor' }));
  check('End after the failure records the talk: every student line vendor, in order', ended2.ended.ok === true && record2 && JSON.stringify(record2.lines) === JSON.stringify(expected2), record2 && record2.lines);

  check('a model that is not on this Mac is never woken or fetched from a live talk', engine.knocks === 0, engine.knocks);

  // ======== talk 3: the hearing model is on this Mac but asleep (an engine that just started) ========
  engine.hears = false;
  engine.hearsNext = 'retry';
  engine.wakesOnKnock = true;
  home.chat('chat-live-3', { rows: [] });
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'work', talkSession: 'chat-live-3' }));
  const started3 = await page.evaluate(() => window.liveFlow.start());
  check('talk 3 starts live at once, on the service\'s captions, and knocks once to wake this Mac\'s hearing', started3.state === 'live' && started3.hearing === 'vendor' && engine.knocks === 1, { hearing: started3.hearing, knocks: engine.knocks });
  const woke = await until('this Mac hearing', async () => { const v = await page.evaluate(() => window.liveFlow.view()); return v.hearing === 'device' ? v : null; }, 12000);
  check('once it is awake the talk is heard by this Mac, with no second knock', woke.hearing === 'device' && engine.knocks === 1, { hearing: woke && woke.hearing, knocks: engine.knocks });
  check('the view names the microphone the browser opened, and does not call a microphone that gives sound silent', typeof woke.mic.label === 'string' && woke.mic.label.length > 0 && woke.mic.silent === false, woke.mic);
  // The microphone goes away mid-talk (a phone that stopped serving as one): the talk goes on with the browser's default.
  const opensBefore = await page.evaluate(() => window.__mics.length);
  await page.evaluate(() => { const t = window.__micTracks[window.__micTracks.length - 1]; t.onended && t.onended(new Event('ended')); });
  const back = await until('another microphone', async () => { const n = await page.evaluate(() => window.__mics.length); return n > opensBefore ? page.evaluate(() => window.liveFlow.view()) : null; }, 8000);
  await sleep(300);
  const after = await page.evaluate(() => ({ view: window.liveFlow.view(), asked: window.__mics[window.__mics.length - 1] }));
  check('when the microphone goes away the talk stays live and opens the browser\'s default one', back && after.view.state === 'live' && after.view.mic.label.length > 0 && !('deviceId' in after.asked.audio) && after.view.notice !== 'mic_lost', after);
  // The student picks a microphone: it is opened by its id, the talk going on.
  const list = await page.evaluate(() => window.liveFlow.microphones());
  const picked = list.length ? await page.evaluate(id => window.liveFlow.useMicrophone(id), list[0].id) : null;
  const askedFor = await page.evaluate(() => window.__mics[window.__mics.length - 1]);
  check('a microphone the student picks is opened by its id, and the talk stays live', list.length > 0 && picked.state === 'live' && askedFor.audio.deviceId && askedFor.audio.deviceId.exact === list[0].id && picked.mic.id === list[0].id, { list, mic: picked && picked.mic, askedFor });
  // The real service's order (seen 2026-11-23): the first words of her next reply can arrive BEFORE the caption of the
  // student's turn they answer. They belong to the next reply, not to the end of her last one.
  const talk3 = engine.begin.talk.id;
  const said3 = ['I go to the lake with my family.', 'We swim and we eat fish.', 'Yes, it was very fun.'];
  await lingTurn(page, 'How was your weekend?');
  for (const [i, line] of said3.entries()) {
    await quiet(page);
    await sleep(1300);
    say({ serverContent: { outputTranscription: { text: 'That sounds ' } } });
    await studentTurn(line);
    await lingTurn(page, 'good, number ' + (i + 1) + '. Tell me more.');
  }
  await quiet(page);
  await until('the lines being written', () => page.evaluate(() => window.liveFlow.view().waiting === 0));
  await page.evaluate(() => window.liveFlow.end());
  const record3 = logRecords().find(r => r.kind === 'session' && r.id === talk3);
  const hers3 = record3 ? record3.lines.filter(l => l.who === 'teacher').map(l => l.text) : null;
  check('her next reply\'s first words, arriving before the student\'s late caption, are kept with that reply', record3 && JSON.stringify(hers3) === JSON.stringify(['How was your weekend?', ...said3.map((_, i) => 'That sounds good, number ' + (i + 1) + '. Tell me more.')]) && JSON.stringify(record3.lines.map(l => l.who)) === JSON.stringify(['teacher', 'student', 'teacher', 'student', 'teacher', 'student', 'teacher']), record3 && record3.lines);

  // ======== talk 3b: the student agreed to Linggen Cloud's exact record (D11) ========
  // Each turn's sound is asked of the engine to be written down word for word (`verbatim: true`, language left open); a line it
  // writes is `cloud_verbatim`; a failure falls back to this Mac's hearing (`device`); a failure reported twice in a row stops the
  // asking for the rest of the talk, and one the engine says will not change (`not_subscribed`) stops it at once.
  check('talks 1 to 3, begun without the agreement, asked nothing of Linggen Cloud', engine.verbatimPosts.length === 0, engine.verbatimPosts.length);
  engine.hears = true;
  const base3b = engine.sttPosts.length;
  const asked3b = engine.verbatimPosts.length;
  const said3b = ['I go to the lake with my family.', 'We swim and we eat fish.', 'Yes, it was very fun.', 'I very like it.', 'We have a good time.', 'I come back on Sunday.'];
  engine.verbatimPlan[asked3b + 0] = { text: said3b[0] };
  engine.verbatimPlan[asked3b + 1] = { fail: true };
  engine.verbatimPlan[asked3b + 2] = { text: said3b[2] };
  engine.verbatimPlan[asked3b + 3] = { fail: true };
  engine.verbatimPlan[asked3b + 4] = { fail: true };
  [1, 3, 4, 5].forEach((turn, k) => { engine.sttPlan[base3b + k] = { text: said3b[turn].replace('very like', 'like very much') }; }); // the four turns this Mac hears: what its (repairing) hearing says
  home.chat('chat-live-3b', { rows: [] });
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'work', talkSession: 'chat-live-3b', verbatim: true }));
  const started3b = await page.evaluate(() => window.liveFlow.start());
  check('talk 3b starts live', started3b.state === 'live' && started3b.hearing === 'device', started3b);
  const talk3b = engine.begin.talk.id;
  await lingTurn(page, 'How was your weekend?');
  for (const [i, line] of said3b.entries()) {
    await quiet(page);
    await studentTurn(line);
    await lingTurn(page, 'Nice, number ' + (i + 1) + '. Tell me more.');
  }
  await quiet(page);
  await until('the lines being written', () => page.evaluate(() => window.liveFlow.view().waiting === 0));
  await page.evaluate(() => window.liveFlow.end());
  const posted3b = engine.verbatimPosts.slice(asked3b);
  check('every turn was asked of the engine to be written down exactly, language left open, as a 16 kHz WAV, until two failures in a row', posted3b.length === 5 && posted3b.every(p => p.language === 'auto' && p.wav.toString('ascii', 0, 4) === 'RIFF' && p.wav.readUInt32LE(24) === 16000 && p.wav.length > 44), posted3b.map(p => [p.language, p.wav.length]));
  check('this Mac\'s hearing was asked for the four turns Linggen Cloud did not write down, and not for the two it did', engine.sttPosts.length - base3b === 4, engine.sttPosts.length - base3b);
  const record3b = logRecords().find(r => r.kind === 'session' && r.id === talk3b);
  const srcs3b = record3b ? record3b.lines.filter(l => l.who === 'student').map(l => l.src) : null;
  check('the save: cloud_verbatim where Linggen Cloud wrote the words, device where it failed, and the words are the ones it gave', srcs3b && JSON.stringify(srcs3b) === JSON.stringify(['cloud_verbatim', 'device', 'cloud_verbatim', 'device', 'device', 'device']) && record3b.lines.filter(l => l.src === 'cloud_verbatim').map(l => l.text).join('|') === said3b[0] + '|' + said3b[2], record3b && record3b.lines.filter(l => l.who === 'student'));
  const heardCalls3b = doorCalls.filter(c => c.tool === 'Heard' && c.args.talk === talk3b && c.args.who === 'student');
  check('the door was handed each line with its source, in spoken order', heardCalls3b.map(c => c.args.src).join() === 'cloud_verbatim,device,cloud_verbatim,device,device,device', heardCalls3b.map(c => c.args.src));

  // A refusal that will not change within the talk stops the asking at once: the rest is this Mac's.
  const asked3c = engine.verbatimPosts.length;
  const base3c = engine.sttPosts.length;
  engine.verbatimPlan[asked3c + 0] = { why: 'not_subscribed' };
  ['I go home.', 'He have two brother.', 'She don\'t like it.'].forEach((text, k) => { engine.sttPlan[base3c + k] = { text }; });
  home.chat('chat-live-3c', { rows: [] });
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'work', talkSession: 'chat-live-3c', verbatim: true }));
  await page.evaluate(() => window.liveFlow.start());
  const talk3c = engine.begin.talk.id;
  await lingTurn(page, 'How was your weekend?');
  for (const [i, line] of ['I go home.', 'He have two brother.', 'She don\'t like it.'].entries()) {
    await quiet(page);
    await studentTurn(line);
    await lingTurn(page, 'Nice, number ' + (i + 1) + '.');
  }
  await quiet(page);
  await until('the lines being written', () => page.evaluate(() => window.liveFlow.view().waiting === 0));
  await page.evaluate(() => window.liveFlow.end());
  const record3c = logRecords().find(r => r.kind === 'session' && r.id === talk3c);
  check('not_subscribed: asked once, then never again in that talk; every line is this Mac\'s', engine.verbatimPosts.length - asked3c === 1 && record3c && record3c.lines.filter(l => l.who === 'student').every(l => l.src === 'device'), { asked: engine.verbatimPosts.length - asked3c, record: record3c && record3c.lines });

  // ======== talk 4: the engine names alibaba first, ready: the Qwen wire ========
  engine.unready = {};
  engine.order = [QWEN, PROVIDER];
  engine.hears = true;
  const grants4 = engine.grants;
  const conns4 = service.connections.length;
  const base4 = engine.sttPosts.length;
  // The student's turns: what the fake hearing answers, and the caption the service gives (one hearing fails: that
  // line is the caption, and the service wrote it in Chinese, as it once did).
  const QS = [
    { said: 'My name is Alex. I am software developer.', caption: 'My name is Alex. I am a software developer.' },
    { said: 'Two years. I come here two years ago for the job.', caption: '两年。我两年前为了工作来到这里。', fails: true },
    { said: 'Sorry, can I ask you something?', caption: 'Sorry, can I ask you something?' },
    { said: 'What is a stand-up?', caption: 'What is a stand up?' },
    { said: 'Yes, every morning at nine.', caption: 'Yes, every morning at nine.' },
    { said: 'It is short.', caption: 'It is short. ' },
    { said: 'I said it is short.', caption: 'I said it is short.' },
    { said: 'My manager leads it.', caption: 'My manager leads it.' },
  ];
  const HERS = ['Hi Alex! Tell me a little about yourself.', 'A software developer, nice. How long have you been here?', 'Two years is a good while. Let me tell you a long story about my first job, which began in a small office by the sea.', 'Of course, go ahead.', 'A stand-up is a short daily meeting. Do you have one?', 'Every morning, nice. What do you talk about?', 'Short is good. Who leads it?', 'Your manager, I see. Does everyone speak?'];
  // The turn she did not answer and the student's saying it again are one turn of theirs (her reply closes a turn).
  const RECORDED = QS.slice(0, 5).concat([{ said: QS[5].said + ' ' + QS[6].said }, QS[7]]);
  RECORDED.forEach((q, k) => { engine.sttPlan[base4 + k] = q.fails ? { fail: true } : { text: q.said }; });
  home.chat('chat-live-4', { rows: [] });
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'work', talkSession: 'chat-live-4' }));
  const started4 = await page.evaluate(() => window.liveFlow.start());
  const talk4 = engine.begin.talk.id;
  const q1 = service.connections[conns4];
  const sent4 = conn => conn.frames.filter(f => f.type !== 'input_audio_buffer.append');
  check('talk 4 (the Qwen lesson): the view carries the model that grant named, as given, and the token is nowhere in the view', started4.model === QWEN_MODEL && !JSON.stringify(started4).includes(engine.tokens[engine.tokens.length - 1]), started4.model);
  check('talk 4 starts live on the engine\'s first provider: one grant for alibaba, the socket at the address it gave', started4.state === 'live' && engine.grants === grants4 + 1 && JSON.parse(engine.grantBodies[grants4]).provider === QWEN && q1 && q1.wire === QWEN && q1.url === 'wss://voice.test/qwen/realtime?model=' + QWEN_MODEL + '&api_key=' + engine.tokens[engine.tokens.length - 1], { state: started4.state, grant: engine.grantBodies[grants4], url: q1 && q1.url });
  check('the page\'s first frame, sent after the service opened its session, is live.mjs\'s whole setup with the door\'s instruction', JSON.stringify(q1.frames[0]) === JSON.stringify(live.setupFrame(QWEN, { model: QWEN_MODEL, ...voiceOf(engine.begin) })), q1.frames[0]);
  const opening4 = sent4(q1).slice(1);
  check('the opening is two frames, sent once: a typed [start] message, then a request for her answer', opening4.length === 2 && JSON.stringify(opening4) === JSON.stringify(live.openingFrames(QWEN)) && q1.responses.length === 1, opening4);
  await sleep(400);
  check('16 kHz sound arrives in the service\'s own frame', q1.micFrames.length >= 2 && q1.micFrames.every(f => f.bytes.length >= 3000 && f.bytes.length <= 3400), q1.micFrames.length);

  await lingTurn(page, HERS[0]);
  check('she greets: her words are the caption', (await until('her greeting', async () => { const c = (await page.evaluate(() => window.liveFlow.view())).captions; return c.ling === HERS[0] ? c : null; })).ling === HERS[0]);
  // a turn: the service's caption comes after her reply began, as measured
  await quiet(page);
  await studentTurn(QS[0].said, () => QS[0].caption, { late: true });
  await lingTurn(page, HERS[1]);
  const captions4 = await page.evaluate(() => window.liveFlow.view().captions);
  check('captions: the student\'s, as the service gave it, and hers', captions4.student === QS[0].caption && captions4.ling === HERS[1], captions4);
  // a pause says nothing to this service, and sends no sound
  await quiet(page);
  await page.evaluate(() => window.liveFlow.pause());
  await sleep(150);
  const frames4 = q1.frames.length;
  await sleep(600);
  check('pause: nothing at all is sent to this service', q1.frames.length === frames4 && (await page.evaluate(() => window.liveFlow.view().state)) === 'paused', q1.frames.length - frames4);
  await page.evaluate(() => window.liveFlow.resume());
  await sleep(300);
  await studentTurn(QS[1].said, () => QS[1].caption);
  // Her long reply: all its sound arrives at once and the service says it is done before it plays; the student
  // speaks over her 600 ms into it.
  const cut4 = await lingTurn(page, HERS[2], { pieces: 30, cutAfterMs: 600, doneFirst: true });
  await sleep(100);
  const after4 = await page.evaluate(n0 => ({ played: window.__played.slice(n0), view: window.liveFlow.view() }), cut4.before);
  const cutAt4 = Math.max(...after4.played.map(p => p.stopped || 0));
  check('spoken over while her fast sound still plays: the whole queue stops at once', after4.played.length === 30 && after4.played.every(p => p.stopped !== null || p.when + p.duration <= cutAt4 + 0.001) && after4.view.speaking === false && after4.played.some(p => p.when > cutAt4 + 1), after4.played.length);
  await sleep(300);
  check('    nothing of the cut reply plays afterwards', await page.evaluate(n0 => window.__played.length === n0 + 30, cut4.before));
  await sleep(500);
  await studentTurn(QS[2].said, () => QS[2].caption);
  const closedAt4 = Date.now();
  await lingTurn(page, HERS[3]);
  await quiet(page);
  await studentTurn(QS[3].said, () => QS[3].caption, { late: true });
  await lingTurn(page, HERS[4]);
  await quiet(page);
  // An answered turn: no request for a response follows, however long the student then says nothing.
  const asked4 = q1.responses.length;
  await sleep(6000);
  check('an answered turn gets no nudge', q1.responses.length === asked4, q1.responses.slice(asked4));
  // A missed answer: the service takes the turn and begins nothing. One bare request after 5 s, then she answers.
  const bare = () => q1.responses.filter(r => r.kind === 'bare');
  await studentTurn(QS[4].said, () => QS[4].caption);
  const took = Date.now();
  const nudge1 = await until('a nudge', () => bare()[0], 9000).catch(() => null);
  check('a turn taken and not answered: one bare request for her answer, about 5 s later', nudge1 && nudge1.at - took >= 4500 && nudge1.at - took <= 7000 && bare().length === 1, nudge1 && { after: nudge1.at - took });
  await lingTurn(page, HERS[5]);
  await quiet(page);
  await sleep(6500);
  const v5 = await page.evaluate(() => window.liveFlow.view());
  check('    then her answer, and no second request; no notice', bare().length === 1 && v5.notice === null && v5.state === 'live', { bare: bare().length, notice: v5.notice });
  // Skipped twice: one request, still nothing, then the quiet notice; the talk stays live.
  await studentTurn(QS[5].said, () => QS[5].caption);
  const notice4 = await until('the notice', async () => { const v = await page.evaluate(() => window.liveFlow.view()); return v.notice ? v : null; }, 14000).catch(() => null);
  check('skipped twice: exactly one request, then the notice no_answer, and the talk stays live', notice4 && notice4.notice === 'no_answer' && notice4.state === 'live' && bare().length === 2, notice4 && { notice: notice4.notice, state: notice4.state, bare: bare().length });
  await sleep(1500);
  check('    no further request after the notice', bare().length === 2, bare().length);
  // The student says it again; she answers; the notice goes.
  await studentTurn(QS[6].said, () => QS[6].caption);
  await lingTurn(page, HERS[6]);
  await quiet(page);
  check('    when she next answers, the notice goes', (await page.evaluate(() => window.liveFlow.view().notice)) === null);
  // The line drops; this service gave no handle to reopen the talk with.
  const grantsBefore = engine.grants;
  engine.models[QWEN] = 'qwen-next-model-for-the-second-grant'; // the engine names another model for the reconnect's grant
  const resumesBefore = doorCalls.filter(c => c.tool === 'Resume').length;
  const heardBefore = doorCalls.filter(c => c.tool === 'Heard').length;
  q1.ws.close();
  await until('a second connection', () => service.connections.length === conns4 + 2 && now().setup, 10000);
  await until('live again', () => page.evaluate(() => window.liveFlow.view().state === 'live'));
  const q2 = now();
  check('after a reconnect the view carries the model of the newest grant', (await page.evaluate(() => window.liveFlow.view().model)) === 'qwen-next-model-for-the-second-grant');
  delete engine.models[QWEN];
  const resumes = doorCalls.filter(c => c.tool === 'Resume');
  const heardAtResume = resumes.length > resumesBefore ? doorCalls.indexOf(resumes[resumes.length - 1]) : -1;
  const heard4 = (doorCalls.filter(c => c.tool === 'Heard' && c.args.text && HERS[2].startsWith(c.args.text.slice(0, -1))).pop() || { args: { text: '' } }).args;
  const hers4 = HERS.map((text, k) => (k === 2 ? asHeard(heard4, text) : text)); // her third was spoken over
  const spokenSoFar = ['Ling: ' + HERS[0]].concat(RECORDED.slice(0, 6).flatMap((q, k) => [(q.fails ? 'Student: ' + q.caption : 'Student: ' + q.said), 'Ling: ' + hers4[k + 1]]));
  const sofar = q2.setup.session.instructions.split('The talk so far (the line dropped; go on from here without greeting again):\n')[1] || '';
  check('a drop with no handle: Resume asked once, after every line so far reached the door, and a fresh grant', resumes.length === resumesBefore + 1 && resumes[resumes.length - 1].args.talk === talk4 && doorCalls.slice(0, heardAtResume).filter(c => c.tool === 'Heard').length === heardBefore + 1 && engine.grants === grantsBefore + 1 && q2.url.endsWith(engine.tokens[engine.tokens.length - 1]), { resumes: resumes.length - resumesBefore, grants: engine.grants - grantsBefore });
  check('    the second connection\'s setup is the door\'s instruction with the earlier lines, in spoken order', resumes[resumes.length - 1].reply.instruction === engine.begin.instruction && q2.setup.session.instructions.startsWith(voiceOf(engine.begin).instruction) && sofar.trimEnd() === spokenSoFar.join('\n'), sofar.slice(0, 400));
  check('    and no [start]: nothing but the setup and the microphone is sent', sent4(q2).length === 1 && q2.responses.length === 0 && (await page.evaluate(() => window.liveFlow.view().reconnects)) === 1, sent4(q2).slice(1));
  await sleep(300);
  await studentTurn(QS[7].said, () => QS[7].caption);
  await lingTurn(page, HERS[7]);
  await quiet(page);
  await until('the lines being written', () => page.evaluate(() => window.liveFlow.view().waiting === 0));
  const clip4 = engine.sttPosts[base4 + 2];
  const clipS = clip4 ? (clip4.wav.length - 44) / 32000 : 0;
  const sinceCut = (closedAt4 - cut4.cutAt) / 1000;
  check('the start of what the student said over her is in the clip this Mac hears (the sound while she played)', clip4 && clipS >= sinceCut + 0.35, { clipS, sinceCut });
  const ended4 = await page.evaluate(() => window.liveFlow.end());
  const record4 = logRecords().find(r => r.kind === 'session' && r.id === talk4);
  const want4 = [{ who: 'teacher', text: HERS[0] }];
  RECORDED.forEach((q, k) => want4.push(q.fails ? { who: 'student', text: q.caption, src: 'vendor' } : { who: 'student', text: q.said, src: 'device' }, { who: 'teacher', text: hers4[k + 1] }));
  const tongue4 = RECORDED.map((q, k) => (engine.sttPosts[base4 + k] || {}).language);
  check('each turn is heard in the language of the service\'s caption: Chinese named, English left to the recogniser', JSON.stringify(tongue4) === JSON.stringify(RECORDED.map(q => (/[\u3400-\u9fff]/.test(q.caption || '') ? 'zh' : 'auto'))), tongue4);
  check('after End the save has the lines in spoken order with their source marks; the service\'s Chinese caption stays a vendor caption', ended4.ended && ended4.ended.ok === true && record4 && JSON.stringify(record4.lines) === JSON.stringify(want4), record4 ? record4.lines : ended4);

  // ======== talk 4b: a free talk turns into the lesson, and back, on one connection; one record ========
  home.chat('chat-live-4b', { rows: [] });
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'free_talk', talkSession: 'chat-live-4b' }));
  const startedB = await page.evaluate(() => window.liveFlow.start());
  const talkB = engine.begin.talk && engine.begin.talk.id;
  const connsB = service.connections.length;
  const qb = service.connections[connsB - 1];
  const toolsOf = f => f.session.tools.map(t => t.name).join();
  check('talk 4b, a free talk: no aim, the board and the way to the lesson', startedB.state === 'live' && engine.begin.talk.free === true && !engine.begin.talk.aim && toolsOf(qb.frames[0]) === 'write_board,start_lesson' + HERS_TOO, startedB.state === 'live' ? toolsOf(qb.frames[0]) : engine.begin);
  await lingTurn(page, 'Hi! What would you like to talk about?');
  await quiet(page);
  await studentTurn('Can we take the lesson now please?');
  let seen = sent4(qb).length;
  await lingTurn(page, 'Sure, let us start it.', { calls: [{ name: 'start_lesson' }] });
  await until('the lesson', () => page.evaluate(() => window.liveFlow.view().part === 'lesson'));
  const toLesson = sent4(qb).slice(seen);
  const partB = doorCalls.filter(c => c.tool === 'Part').map(c => c.reply);
  check('she starts the lesson: the door settles its aim on the same talk; the same connection gets the new words, her call is answered, [start] opens it', partB.length === 1 && partB[0].ok && partB[0].talk.id === talkB && partB[0].talk.aim && toLesson.map(f => f.type).join() === 'session.update,conversation.item.create,conversation.item.create,response.create' && toLesson[0].session.instructions === voiceOf(partB[0]).instruction && !('turn_detection' in toLesson[0].session) && toolsOf(toLesson[0]) === 'write_board,next_unit,lesson_over' + HERS_TOO && toLesson[2].item.content[0].text === live.START_TAG, toLesson.map(f => f.type));
  seen = sent4(qb).length;
  await lingTurn(page, 'You already have this one.', { calls: [{ name: 'next_unit' }] });
  await until('the next unit', () => page.evaluate(() => window.liveFlow.view().onTo));
  await until('her card', () => sent4(qb).length >= seen + 2);
  const onTo = { view: await page.evaluate(() => window.liveFlow.view().onTo), sent: sent4(qb).slice(seen) };
  check('a point they have: next_unit is answered with its card, she goes on, and the board has the new heading', onTo.sent[0].item.output === partB[0].next_unit.card && onTo.sent[1].type === 'response.create' && onTo.view.point === partB[0].next_unit.point && !('card' in onTo.view), onTo);
  await lingTurn(page, 'Good to see you again. I am Ling.', { calls: [{ name: 'write_board', args: { kind: 'pattern', text: 'enjoy + -ing' } }] });
  const boardB = await until('the board', () => page.evaluate(() => (window.liveFlow.view().board.length ? window.liveFlow.view().board : null)));
  check('what she writes stands on the board', boardB.length === 1 && boardB[0].text === 'enjoy + -ing', boardB);
  await quiet(page);
  await studentTurn('I enjoy working from home.');
  seen = sent4(qb).length;
  await lingTurn(page, 'That is the lesson. Stay and talk if you like.', { calls: [{ name: 'lesson_over' }] });
  await until('free talk again', () => page.evaluate(() => window.liveFlow.view().part === 'free_talk'));
  const toFree = sent4(qb).slice(seen);
  check('the lesson over: free talk again, with no lesson left to start', toFree[0].type === 'session.update' && toolsOf(toFree[0]) === 'write_board' + HERS_TOO && !toFree.some(f => (f.item && f.item.content) || f.type === 'response.create'), toFree.map(f => f.type));
  await quiet(page);
  await studentTurn('I watched a good film yesterday.');
  await lingTurn(page, 'Oh, which one?');
  await until('the lines being written', () => page.evaluate(() => window.liveFlow.view().waiting === 0));
  await page.evaluate(() => window.liveFlow.end());
  const recordsB = logRecords().filter(r => r.kind === 'session' && r.id === talkB);
  check('one connection and one record, which carries the lesson\'s aim and every line of all three parts', service.connections.length === connsB && recordsB.length === 1 && !!recordsB[0].aim && recordsB[0].lines.length === 8, recordsB.map(r => [r.aim, r.lines.length]));

  // ======== talk 4c: a lesson near its length is asked to close, and is over when she has: the code turns it, not her ========
  home.chat('chat-live-4c', { rows: [] });
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'work', talkSession: 'chat-live-4c', fastLessonClock: true }));
  await page.evaluate(() => window.liveFlow.start());
  const qc = service.connections[service.connections.length - 1];
  await lingTurn(page, 'Good to see you again.');
  await until('[wrap-up]', () => qc.texts.includes(live.WRAP_UP_TAG));
  check('asked to close: a lesson still', (await page.evaluate(() => window.liveFlow.view().part)) === null);
  seen = sent4(qc).length;
  await lingTurn(page, 'That is it for today. Press End, or stay and talk.');
  await until('free talk', () => page.evaluate(() => window.liveFlow.view().part === 'free_talk'));
  check('closed: free talk, with no word from her that nobody asked for', sent4(qc).slice(seen).map(f => f.type).join() === 'session.update', sent4(qc).slice(seen).map(f => f.type));
  await page.evaluate(() => window.liveFlow.end());

  // ======== talk 5: Linggen Cloud names the lesson's terms: a cap in minutes (an older site's count of lessons is ignored) ========
  // The cap runs 600 times faster here (live-flow.html fastLessonClock): two minutes are 200 ms, the warning is at 100 ms.
  engine.terms = { max_minutes: 2, lessons_left: 7 };
  home.chat('chat-live-5', { rows: [] });
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'work', talkSession: 'chat-live-5', fastLessonClock: true }));
  const started5 = await page.evaluate(() => window.liveFlow.start());
  check('talk 5 starts live and the view holds no count of lessons', started5.state === 'live' && !('lessonsLeft' in started5), started5);
  await until('the warning a minute before the cap', () => page.evaluate(() => window.liveFlow.view().notice === 'time_warning'));
  check('a minute before the cap: the notice time_warning, the talk still live', (await page.evaluate(() => window.liveFlow.view())).state === 'live');
  await until('the cap', () => page.evaluate(() => window.liveFlow.view().notice === 'time_up'));
  const capped = await page.evaluate(() => window.liveFlow.view());
  check('at the cap: the notice time_up; ending the lesson is the page\'s', capped.state === 'live' && capped.notice === 'time_up', capped);
  const ended5 = await page.evaluate(() => window.liveFlow.end());
  check('the page ends it with its own End, and the clock is gone', ended5.state === 'ended' && ended5.ended && ended5.notice === 'time_up', ended5);
  engine.terms = {};

  // ======== talk 6: the grant is refused: each refusal is its own code, and no talk is left open ========
  // The trial's two come as `not_subscribed` with the limit beside it (live.mjs refusalCode).
  for (const [status, error, limit, code] of [[402, 'not_subscribed', undefined, 'not_subscribed'], [402, 'not_subscribed', 'trial', 'trial_used'], [402, 'not_subscribed', 'trial_lessons', 'trial_lesson_used'], [429, 'lessons_used', undefined, 'lessons_used'], [429, 'daily_cap', undefined, 'daily_cap'], [429, 'slow_down', undefined, 'slow_down']]) {
    engine.refuseGrant = { status, error, limit };
    const chat = 'chat-live-6-' + code;
    home.chat(chat, { rows: [] });
    await page.evaluate(c => window.liveFlow.make({ language: 'en', scene: 'work', talkSession: c }), chat);
    const stops = await page.evaluate(() => window.__trackStops);
    const refused6 = await page.evaluate(() => window.liveFlow.start());
    check('a refused grant (' + code + '): back at the start with that code, the microphone closed, no talk left open', refused6.state === 'idle' && refused6.code === code && refused6.talk === null && !home.exists(home.data('open-talk.json')) && (await page.evaluate(() => window.__trackStops)) > stops, { refused6, stops });
  }
  engine.refuseGrant = { status: 502, error: 'provider_down' };
  home.chat('chat-live-6-other', { rows: [] });
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'work', talkSession: 'chat-live-6-other' }));
  const failed6 = await page.evaluate(() => window.liveFlow.start());
  check('a grant refused for any other reason stays grant_failed', failed6.state === 'broken' && failed6.code === 'grant_failed', failed6);
  await page.evaluate(() => window.liveFlow.end());
  engine.refuseGrant = null;

  // ======== nothing leaked ========
  const views = await page.evaluate(() => window.liveFlow.views());
  const shown = JSON.stringify(views) + (await page.evaluate(() => document.body.innerText)) + consoleLines.join('\n');
  check('no token in any state, on the page or in the console', engine.tokens.every(t => !shown.includes(t)));
  const codes = views.map(v => v.code).filter(Boolean);
  check('every failure is a code', codes.every(c => /^[a-z_]+$/.test(c)), codes);
  check('nothing was asked of an address this script does not answer', engine.unanswered.length === 0, engine.unanswered);
  check('no page error', !consoleLines.some(l => /pageerror|Uncaught/.test(l)), consoleLines.filter(l => /error/i.test(l)));
} catch (e) {
  failed = true;
  log('FAIL the run stopped: ' + (e && e.stack));
} finally {
  await browser.close();
  home.remove();
  fs.rmSync(work, { recursive: true, force: true });
}
const bad = checks.filter(c => !c.ok);
log('live-flow: ' + (checks.length - bad.length) + ' of ' + checks.length + ' checks pass' + (failed ? '; the run stopped early' : ''));
process.exit(bad.length || failed ? 1 : 0);
