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
//   the setup frame the service got is live.mjs's and carries the door's instruction; 16 kHz sound arrives; her voice
//   is scheduled gaplessly and is cut when the student speaks over her; pause stops the sound (and says the stream
//   ended), resume sends again; after a go-away and a close the SAME talk goes on over a second connection that carries
//   the newest handle; in the save after End: the 44 lines in spoken order, student lines `device` where the fake
//   hearing answered and `vendor` where it failed (even when one hearing finished after the next turn began); the
//   review refuses a mistake quoting a `vendor` line and takes the answer without it.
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
const { PROVIDER, MODEL, VOICE_ADDRESS, until } = fakes;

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
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'first_meeting', talkSession: 'chat-live-1' }));
  const started = await page.evaluate(() => window.liveFlow.start());
  check('talk 1 starts live', started.state === 'live' && started.hearing === 'device', started);
  check('the microphone is asked with echo cancellation and noise suppression, mono', await page.evaluate(() => window.__mic && window.__mic.audio.echoCancellation === true && window.__mic.audio.noiseSuppression === true && window.__mic.audio.channelCount === 1));
  const begin = engine.begin;
  check('Begin was live and answered an instruction', begin && begin.ok && begin.talk.mode === 'live' && /^You are Ling/.test(begin.instruction), begin);
  const first = service.connections[0];
  const expectedSetup = live.setupFrame(PROVIDER, { model: MODEL, instruction: begin.instruction });
  check('the setup frame the service got is live.mjs\'s, with the door\'s instruction', JSON.stringify(first.setup) === JSON.stringify(expectedSetup), first.setup);
  // The voice service uses the setup its grant carries, not the socket's (measured), so the grant is asked WITH the
  // session's setup: live.mjs's, the door's instruction in it, no model (the engine fixes that), and nothing else.
  check('the grant asked names the provider and carries live.mjs\'s session setup with the door\'s instruction', engine.grantBodies[0] === JSON.stringify({ provider: PROVIDER, setup: live.sessionAsk(PROVIDER, { instruction: begin.instruction }) }), engine.grantBodies[0]);
  const openings = conn => conn.frames.filter(f => JSON.stringify(f) === JSON.stringify(live.openingFrame(PROVIDER))).length;
  check('she is asked to speak first: the opening frame is sent once when the talk first connects', openings(first) === 1, first.frames.slice(0, 3));
  check('the socket was opened at the address the engine gave', first.url === 'wss://voice.test/live?access_token=' + engine.tokens[0]);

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
      turns.push(await lingTurn(page, line.text, n === 25 ? { pieces: 10, cutAfterMs: 150 } : {}));
      if (n === 25) {
        const after = await page.evaluate(n0 => ({ played: window.__played.slice(n0), view: window.liveFlow.view() }), turns[turns.length - 1].before);
        const cutAt = Math.max(...after.played.map(p => p.stopped || 0));
        const allStopped = after.played.every(p => p.stopped !== null || p.when + p.duration <= cutAt + 0.001);
        check('spoken over: her voice stops at once and what was queued is dropped', after.played.length === 10 && allStopped && after.view.speaking === false, after.played.map(p => [p.when, p.stopped]));
        await sleep(200);
        check('nothing of the cut reply plays afterwards', await page.evaluate(n0 => window.__played.length === n0 + 10, turns[turns.length - 1].before));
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
        check('a reconnect asks its grant with the handle, and does not say the opening again', JSON.parse(engine.grantBodies[1]).setup.sessionResumption.handle === handles[1] && openings(second) === 0, engine.grantBodies[1]);
        check('after a go-away and a close: a second connection with the newest resumable handle, the same talk', second.setup.setup.sessionResumption.handle === handles[1] && v.reconnects === 1 && v.talk === begin.talk.id && second.url.endsWith(engine.tokens[1]) && JSON.stringify(second.setup) === JSON.stringify(live.setupFrame(PROVIDER, { model: MODEL, instruction: begin.instruction, handle: handles[1] })), { handle: second.setup.setup.sessionResumption, v });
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
  const expected = fixture.lines.map((l, i) => (l.who === 'teacher' ? { who: 'teacher', text: l.text } : { who: 'student', text: l.text, src: VENDOR_LINES.includes(i + 1) ? 'vendor' : 'device' }));
  check('the save: 44 lines in spoken order; student lines device where heard, vendor where the hearing failed', record && JSON.stringify(record.lines) === JSON.stringify(expected), record && record.lines.map((l, i) => JSON.stringify(l) === JSON.stringify(expected[i]) ? '' : i + 1 + ':' + JSON.stringify(l)).filter(Boolean).slice(0, 5));
  check('the door was asked only Begin, Heard and End', [...new Set(doorCalls.map(c => c.tool))].sort().join() === 'Begin,End,Heard');

  const later = new Date(Date.now() + 60000).toISOString();
  const env = home.env;
  env.LINGYU_NOW = later;
  check('Analyse the live talk', doorNow('analyse', { session: begin.talk.id }).ok === true);
  const refused = doorNow('finding', { session: begin.talk.id, reply: JSON.stringify(analysis.good), say: 'You kept the talk going.' });
  check('the review refuses a mistake quoting a vendor line', refused.ok === false && refused.refused.some(r => r.why === 'spoken_not_verbatim'), refused.refused);
  const withoutPast = { ...analysis.good, weaknesses: analysis.good.weaknesses.filter(w => w.key !== 'past_tense_dropped') };
  const taken = doorNow('finding', { session: begin.talk.id, reply: JSON.stringify(withoutPast), say: 'You kept the talk going.' });
  check('the review takes the mistakes quoted from lines this Mac heard', taken.ok === true, taken);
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

  // ======== talk 4: she must not hear herself (a synthetic microphone whose loudness the test sets) ========
  // Her voice from the speakers goes back into the microphone. While she plays (and for a short tail), a piece quieter
  // than live.js's echo threshold is held back; a louder one is the student speaking over her and is sent. Real
  // speakers are not used here: the "echo" is a quiet tone, the "student" a loud one. The thresholds are a first setting.
  engine.hears = true;
  home.chat('chat-live-4', { rows: [] });
  await page.evaluate(() => window.liveFlow.make({ language: 'en', scene: 'work', talkSession: 'chat-live-4' }, { synthetic: true }));
  const started4 = await page.evaluate(() => window.liveFlow.start());
  check('talk 4 starts live on the synthetic microphone', started4.state === 'live', started4);
  const sent4 = () => now().micFrames.length;
  const sentOver = async (ms, loudness) => {
    await page.evaluate(v => window.liveFlow.setSynth(v), loudness);
    await sleep(250); // let the new loudness reach the pieces being cut
    const n0 = sent4();
    await sleep(ms);
    return sent4() - n0;
  };
  const herVoice = () => page.evaluate(() => window.liveFlow.view().speaking);
  await sleep(300);
  check('she is not playing: a quiet microphone is sent as before', (await sentOver(800, 0.05)) >= 5);
  await lingTurn(page, 'Tell me about your weekend.', { pieces: 60 }); // six seconds of her voice
  await until('her voice to play', herVoice);
  const echoSent = await sentOver(1200, 0.05);
  const echoLevel = await page.evaluate(() => window.liveFlow.level());
  check('she is playing: a piece under the threshold (her echo) is not sent', echoSent === 0, echoSent);
  check('the level bar still shows what the microphone hears while she plays', echoLevel > 0.03, echoLevel);
  const overSent = await sentOver(800, 0.5);
  check('she is playing: a clearly louder piece (the student over her) is sent at once', overSent >= 5 && await herVoice(), overSent);
  await page.evaluate(() => window.liveFlow.setSynth(0.05));
  say({ serverContent: { interrupted: true } }); // the service stops her; the page cuts what is queued
  await until('her voice to stop', () => page.evaluate(() => window.liveFlow.view().speaking === false));
  await sleep(900); // past the tail
  check('after the tail, a quiet microphone is sent again', (await sentOver(800, 0.05)) >= 5);
  await page.evaluate(() => window.liveFlow.end());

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
