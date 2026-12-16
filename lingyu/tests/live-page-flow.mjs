// live-page-flow.mjs — a SPOKEN lesson on the app's OWN page (scripts/index.html), on a SCRATCH engine with a SCRIPTED
// model, a FAKE voice service and a FAKE microphone. Not a repo test (the name is not *.test.mjs; with no arguments it
// starts nothing and exits 0).
//
//   node live-page-flow.mjs --engine <port> --mock <port> --pw <path to playwright/index.mjs> --home <the scratch home>
//        [--out <screenshot folder>]   (env LINGYU_PANEL_SHOTS: the folder for the Chinese panel shots; default under the OS temp)
// It writes into a folder and overwrites same-named PNGs; it deletes nothing it did not create.
//
// A person (or a run script) starts a scratch engine (ports 9700-9799 only, never the owner's) with this Lingyu app
// installed and a config whose only model is provider "openai" at http://127.0.0.1:<mock port>/v1. This script starts
// that MOCK (the teacher for the after-class review: Look, Analyse, Finding — each quote taken from the lines the review
// printed — a tip and a word: a mistake is never quoted from a spoken line, D5 — then a short reply).
//
// The talk itself (POST /api/live/open, call, rows, next, end) is the scratch engine's own: who she is, her tools, the question on the
// screen, the rows of the chat. What costs money is not: GET /api/live, POST /api/live/token and /api/stt are answered by THIS script through live-fakes.mjs (shared with live-flow.mjs), and the
// voice service is Playwright's WebSocket routing speaking the measured wire. A page's /api calls ride the engine's
// data channel (/shared/channel.js), not HTTP, so they are answered INSIDE the page: the fetch the channel installs is
// wrapped (channelTap below) — those three addresses go to this script, every other call goes on to the real engine
// over the channel, and the door's Begin, Heard and End are reported here as they pass. No key exists; nothing leaves
// the machine.
//
// The browser is headless, a fresh profile, dark, 1280x800, driven like a person. It shows, with a screenshot each:
//   01 Talk offered beside Start · 02 the consent label · 03 live with captions · 04 paused · 05 spoken over ·
//   06 reconnecting, then live again · 07 cannot reconnect (label, typing offered) · 08 a typed line after the voice
//   went · 09 ended, the after-class card · 09c Ling in the day's chat, her text side beside the talk: her hand (the page's
//   tools, text_side, memory_search), an ask her text side works on, its question on the screen asked aloud and answered aloud,
//   its result told, a quiet word of it, a line typed in the chat, and an ask still being worked on when she hangs up
//   · 10 no key on this Mac (Talk not offered, the reason, typing works)
// and checks the save: the session's lines in spoken order with their source marks.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { t, TABLES } from '../scripts/strings.js';
import { createFakeEngine, createFakeService, fakeMicrophone, browserArgs, instrumentPage, until, asHeard, VOICE_ADDRESS, MODEL, QWEN, QWEN_MODEL } from './live-fakes.mjs';

// ---- arguments and guards ----------------------------------------------------------------------
const flags = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) continue;
  const eq = argv[i].indexOf('=');
  if (eq >= 0) flags[argv[i].slice(2, eq)] = argv[i].slice(eq + 1);
  else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) flags[argv[i].slice(2)] = argv[++i];
  else flags[argv[i].slice(2)] = 'true';
}
if (!flags.engine || !flags.mock) {
  console.log('live-page-flow: no --engine and --mock port given; it starts nothing and does nothing without them.');
  process.exit(0);
}
const scratchPort = (name, value) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 9700 || n > 9799) { console.error('live-page-flow: --' + name + ' must be a port from 9700 to 9799'); process.exit(2); }
  return n;
};
const ENGINE = scratchPort('engine', flags.engine);
const MOCK = scratchPort('mock', flags.mock);
if (!flags.pw) { console.error('live-page-flow: --pw <path to playwright/index.mjs> is required'); process.exit(2); }
const HOME = flags.home ? path.resolve(flags.home.replace(/^~(?=\/)/, os.homedir())) : null;
if (HOME && (HOME === os.homedir() || !/lingyu-(flow|e2e)/.test(path.basename(HOME)))) { console.error('live-page-flow: --home must be a scratch home (a folder named lingyu-flow or lingyu-e2e)'); process.exit(2); }
const OUT = path.resolve((flags.out || path.join(os.tmpdir(), 'lingyu-live-page-shots')).replace(/^~(?=\/)/, os.homedir()));
fs.mkdirSync(OUT, { recursive: true });

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { sessionFixtures } = await import(pathToFileURL(path.join(HERE, 'support.mjs')).href);
const { chromium } = await import(pathToFileURL(path.resolve(flags.pw)).href);
const BASE = 'http://127.0.0.1:' + ENGINE;
const t0 = Date.now();
const log = (...a) => console.log('[' + ((Date.now() - t0) / 1000).toFixed(1).padStart(6) + 's]', ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: Boolean(ok) }); log((ok ? 'PASS ' : 'FAIL ') + name + (ok || detail === undefined ? '' : ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400))); return ok; };

// ---- the lesson that is spoken: the first 21 lines of the en-intro fixture (the sample student is Alex) ---------------
// It ends on her line 21: the voice drops after it, and the student goes on by typing.
const fixture = sessionFixtures().find(f => f.id === 'en-intro');
const SPOKEN = fixture.lines.slice(0, 21).map((l, i) => ({ ...l, n: i + 1 }));
const VENDOR = [6]; // this Mac's hearing fails this turn: the line is the service's caption
const CUT_AT = 11; // she is spoken over during this line of hers
const PAUSE_AFTER = 5; // the student pauses after this line of hers, then resumes
const DROP_AFTER = 15; // after this line the socket closes and the page reconnects
const BREAK_AFTER = 21; // after this line of hers the socket closes and the reconnect is refused
const TYPED = { said: 'Sorry, my microphone stopped. I can type the rest.', reply: 'No problem, Alex. Typing works just as well.' };
const FINDING_REPLY = 'I have written what I found on your page.';
const captionOf = text => text.replace(/\.$/, '') + ' (as the service heard it).'; // the service repairs; the record keeps the Mac's

// ---- the scripted teacher (the after-class review, and the typed line after the voice went) ---------------------------
const textOf = m => (typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(p => p.text || '').join('\n') : '');
function jsonOf(text) {
  if (typeof text !== 'string') return null;
  const out = text.includes('STDOUT:') ? text.slice(text.indexOf('STDOUT:') + 7) : text;
  for (const line of out.split('\n')) {
    if (!line.trim().startsWith('{')) continue;
    try { return JSON.parse(line); } catch { /* the next line */ }
  }
  return null;
}
// The review's answer. D5: every spoken line is marked [transcribed] (the service's captions, and what this Mac's own
// recogniser heard), and a mistake is never quoted from one, so the review keeps to what a transcript may carry: a tip,
// a word and a strength. (A habit would do too; this one needs no third short line.)
function findingFrom(analysed) {
  const out = jsonOf(analysed) || {};
  const lines = [...String(out.instruction || analysed).matchAll(/^(\d+)\. STUDENT( \[transcribed\])?: (.*)$/gm)].map(m => ({ n: Number(m[1]), mark: Boolean(m[2]), text: m[3].trim() }));
  const b = lines.find(l => /^Backend/.test(l.text));
  const answer = {
    level: { low: 'B1', high: 'B2' },
    strengths: ['You kept the talk going and answered every question.'],
    weaknesses: [],
    words: [{ text: 'Payment', meaning: 'money given for something', line: b ? b.n : 1 }],
    tips: [{ text: "I'm good, thanks.", better: "I'm well, thanks." }],
  };
  return { session: out.session, reply: JSON.stringify(answer), say: 'You spoke for the whole lesson, Alex. One small thing to try: a more standard way to answer how are you.', lines };
}
const mock = { calls: [], findings: [], looks: [] };
// HER TEXT SIDE beside a talk (09c): a run whose note (or a notice sent to it mid-run) begins "[beside the talk]" or "[your voice
// asks]". Its open asks are in the view the note carries ("- asked a12: your ask: \"…\""). The note's ask reads the note, which
// needs a yes on the screen, then tells the voice what it says, for the ask; the podcast ask is slow, so the talk ends before it
// does, and its answer lands in the chat; a word about the small shop is told with no ask (quiet). Anything else: SILENT.
const NOTE_SAYS = 'The blue notebook is on the shelf.';
const PODCAST = 'Old Books Talk, a weekly podcast about old books.';
const SHOP = 'Alex helps a small shop that sells old books.';
const LOOK_MARK = /\[beside the talk\]|\[your voice asks\]/;
function lookStep(messages, notePath) {
  const start = messages.findIndex(m => m.role === 'user' && LOOK_MARK.test(textOf(m)));
  if (start < 0) return null;
  const tail = messages.slice(start);
  const told = tail.filter(m => m.role === 'user').map(textOf).join('\n');
  const calls = tail.filter(m => m.role === 'assistant').flatMap(m => m.tool_calls || []);
  const called = name => calls.filter(c => c.function.name === name);
  const resultOf = call => textOf(tail.find(m => m.role === 'tool' && m.tool_call_id === call.id) || {});
  const asks = [...told.matchAll(/- asked (a\d+): your ask: "([^"]*)"/g), ...told.matchAll(/Her ask (a\d+): ([^\n]*)/g)].map(m => ({ id: m[1], what: m[2] }));
  const ended = told.includes('The live talk has just ended');
  const note = mock.noteTold ? null : asks.find(a => /note/.test(a.what));
  if (note && !called('Read').length) return { tool: 'Read', args: { path: notePath }, job: 'look' };
  if (note) {
    mock.noteTold = true;
    const read = resultOf(called('Read').pop());
    return { tool: 'tell_voice', args: { kind: 'found', for: note.id, text: read.includes(NOTE_SAYS) ? 'their note says: ' + NOTE_SAYS : 'the note could not be read' }, job: 'look' };
  }
  const podcast = asks.find(a => /podcast/.test(a.what));
  if (podcast && !mock.podcast) { mock.podcast = true; return { text: 'Found one for your ask: ' + PODCAST, job: 'look-slow' }; }
  if (!ended && /small shop/.test(messages.map(textOf).join('\n')) && !mock.shop) { mock.shop = true; return { tool: 'tell_voice', args: { kind: 'found', text: SHOP }, job: 'look' }; }
  return { text: 'SILENT', job: 'look' };
}
function decide(body) {
  const tools = (body.tools || []).map(t => (t.function && t.function.name) || t.name);
  const messages = body.messages || [];
  const look = mock.notePath ? lookStep(messages, mock.notePath) : null;
  if (look) { mock.looks.push(look.tool || look.text); return look; }
  let lastUser = -1;
  messages.forEach((m, i) => { if (m.role === 'user') lastUser = i; });
  const said = lastUser >= 0 ? textOf(messages[lastUser]).trim() : '';
  const after = messages.slice(lastUser + 1);
  const results = after.filter(m => m.role === 'tool').map(m => ({ call: m.tool_call_id, text: textOf(m) }));
  const calls = after.filter(m => m.role === 'assistant').flatMap(m => (m.tool_calls || []).map(c => ({ id: c.id, name: c.function.name })));
  const resultOf = name => { const c = calls.filter(x => x.name === name).pop(); return c ? (results.find(r => r.call === c.id) || {}).text : undefined; };
  const callsOf = name => calls.filter(x => x.name === name).length;
  if (!tools.includes('Finding')) return { text: 'I see.', job: 'other' };
  if (said.endsWith('[after-class]') || said.endsWith('[retry]')) {
    if (!callsOf('Look')) return { tool: 'Look', args: { guide: 'true' }, job: 'review' };
    const owed = (jsonOf(resultOf('Look')) || {}).unanalysed || [];
    if (!owed.length) return { text: 'Nothing is waiting to be reviewed.', job: 'review' };
    const first = typeof owed[0] === 'string' ? owed[0] : owed[0].id;
    if (!callsOf('Analyse')) return { tool: 'Analyse', args: { session: first }, job: 'review' };
    if (!callsOf('Finding')) { const f = findingFrom(resultOf('Analyse')); mock.findings.push(f); return { tool: 'Finding', args: { session: f.session || first, reply: f.reply, say: f.say }, job: 'review' }; }
    const last = jsonOf(resultOf('Finding')) || {};
    mock.findingReply = last;
    return { text: last.ok ? FINDING_REPLY : 'I could not finish the review.', job: 'review' };
  }
  if (said === 'Please suggest a plan for me.') {
    if (!callsOf('Plan')) {
      const week = [0, 1, 2, 3, 4].map(n => ({ day: ((new Date().getDay() + 6 + n) % 7) + 1, items: [{ kind: 'speak', label: 'Talk about your day', minutes: 20 }] }));
      return { tool: 'Plan', args: { plan: JSON.stringify({ minutes_per_day: 20, days_per_week: 5, focus: ['missing_article'], week, why: 'Practise speaking each day.' }) }, job: 'panel-plan' };
    }
    mock.planReply = jsonOf(resultOf('Plan'));
    return { text: 'Your plan is ready.', job: 'panel-plan' };
  }
  if (said.endsWith(TYPED.said)) return { text: TYPED.reply, job: 'line' };
  return { text: 'Please go on.', job: 'other' };
}
let callId = 0;
function send(res, body, reply) {
  const id = 'chatcmpl-' + (++callId);
  const created = Math.floor(Date.now() / 1000);
  const model = body.model || 'mock-ling-1';
  const usage = { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 };
  const toolCall = reply.tool ? { id: 'call_' + callId, type: 'function', function: { name: reply.tool, arguments: JSON.stringify(reply.args) } } : null;
  if (!body.stream) {
    const message = toolCall ? { role: 'assistant', content: null, tool_calls: [toolCall] } : { role: 'assistant', content: reply.text };
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ id, object: 'chat.completion', created, model, choices: [{ index: 0, message, finish_reason: toolCall ? 'tool_calls' : 'stop' }], usage }));
  }
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
  const chunk = (delta, finish) => res.write('data: ' + JSON.stringify({ id, object: 'chat.completion.chunk', created, model, choices: [{ index: 0, delta, finish_reason: finish || null }] }) + '\n\n');
  if (toolCall) chunk({ role: 'assistant', content: null, tool_calls: [{ index: 0, ...toolCall }] });
  else chunk({ role: 'assistant', content: reply.text });
  chunk({}, toolCall ? 'tool_calls' : 'stop');
  res.write('data: ' + JSON.stringify({ id, object: 'chat.completion.chunk', created, model, choices: [], usage }) + '\n\n');
  res.write('data: [DONE]\n\n');
  res.end();
}
function startMock() {
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', d => { raw += d; });
    req.on('end', async () => {
      if (req.method !== 'POST' || !/\/chat\/completions$/.test(req.url)) { res.writeHead(404); return res.end('{}'); }
      let body = {};
      try { body = JSON.parse(raw); } catch { /* an empty body */ }
      const reply = decide(body);
      mock.calls.push({ at: Date.now() - t0, job: reply.job, did: reply.tool || 'say' });
      if (reply.job === 'review') await sleep(400);
      if (reply.job === 'look-slow') await sleep(4000);
      send(res, body, reply);
    });
  });
  return new Promise(resolve => server.listen(MOCK, '127.0.0.1', () => resolve(server)));
}

// ---- the engine's live addresses and the voice service (live-fakes.mjs) -------------------------------------------------
const fakeEngine = createFakeEngine();
const engine = fakeEngine.state;
// The engine lists alibaba first, as its own list does, but this Mac has no key for it: the Gemini lesson as it was
// (live-flow.mjs runs the Qwen wire).
engine.unready = { alibaba: 'no_key' };
const voice = createFakeService();
const { service, now, say } = voice;
const unanswered = [];
const doorCalls = [];
// Plain HTTP: the page's files, from the scratch engine; anything off it is refused.
async function route(r, request) {
  const url = new URL(request.url());
  if (url.origin !== BASE) { unanswered.push(request.url()); return r.abort(); }
  return r.continue();
}
// The channel's side, called from inside the page (channelTap).
const fakeAddress = (pathname, method, body) => fakeEngine.answer(pathname, method, body);
function doorPassed(tool, args, stdout) {
  let reply = null;
  try { reply = JSON.parse(String(stdout).trim().split('\n').pop()); } catch { /* recorded as null */ }
  doorCalls.push({ tool, args: JSON.parse(args || '{}'), reply });
}
// Runs in the page before its scripts: whatever `fetch` the page is given (the channel's, once channel.js loads), the
// live addresses are answered by this script and the door's live verbs are reported.
function channelTap() {
  const FAKE = /^\/api\/(live|live\/token|stt)$/;
  const DOOR = /^\/api\/skills\/lingyu\/tools\/(Begin|Heard|End)$/;
  const wrap = inner => async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    const method = ((init && init.method) || 'GET').toUpperCase();
    const body = init && typeof init.body === 'string' ? init.body : null;
    if (url.origin === location.origin && FAKE.test(url.pathname)) {
      const got = await window.__fakeAddress(url.pathname, method, body);
      if (got) return new Response(JSON.stringify(got.body), { status: got.status, headers: { 'Content-Type': 'application/json' } });
    }
    const reply = await inner(input, init);
    const tool = url.origin === location.origin && DOOR.exec(url.pathname);
    if (tool) reply.clone().json().then(j => window.__doorPassed(tool[1], body, j.stdout)).catch(() => undefined);
    return reply;
  };
  let current = wrap(window.fetch.bind(window));
  Object.defineProperty(window, 'fetch', { configurable: true, get: () => current, set: f => { current = wrap(f); } });
}

// ---- the browser -----------------------------------------------------------------------------------------------------------
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'lingyu-live-page-'));
const wav = fakeMicrophone(work);
log(wav ? 'fake microphone: a WAV made with say + afconvert' : 'fake microphone: Chromium\'s own fake sound (say or afconvert missing)');
const SAVE = 'live' + Date.now().toString(36).slice(-6);
const URL_OF = save => `${BASE}/apps/lingyu/scripts/index.html?save=${save}&lang=en&app_mode=1&model=mock-ling`;
const mockServer = await startMock();
const browser = await chromium.launch({ headless: true, args: browserArgs(wav) });
const shots = [];
let page;
const errors = [];
let failed = null;
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await context.grantPermissions(['microphone'], { origin: BASE });
  await context.addInitScript(instrumentPage);
  await context.exposeFunction('__fakeAddress', fakeAddress);
  await context.exposeFunction('__doorPassed', doorPassed);
  await context.addInitScript(channelTap);
  page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.routeWebSocket(VOICE_ADDRESS, voice.onSocket);
  await page.route('**/*', route);
  const shot = async (p, name) => { await p.screenshot({ path: path.join(OUT, name + '.png') }); shots.push(name); log('shot', name); };
  const paneText = p => p.evaluate(() => document.getElementById('lesson-pane').innerText.replace(/\s+/g, ' '));
  const turns = voice.turns(page, () => window.__voiceQuiet());
  const { lingTurn, studentTurn, quiet } = turns;
  // The live bar names the model of the engine's grant, once, small, and stays ONE line at 1280 and at a narrow width.
  async function barIsQuiet(p, which, model) {
    const read = () => p.evaluate(() => {
      const bar = document.querySelector('.live-bar');
      const item = bar.querySelector('.live-model');
      const kids = [...bar.children].filter(k => k.offsetParent !== null);
      const tops = kids.map(k => Math.round(k.getBoundingClientRect().top + k.getBoundingClientRect().height / 2));
      return { count: bar.querySelectorAll('.live-model').length, text: item ? item.textContent : null, size: item ? parseFloat(getComputedStyle(item).fontSize) : 0, wraps: item ? getComputedStyle(item).whiteSpace : '', height: Math.round(bar.getBoundingClientRect().height), oneLine: Math.max(...tops) - Math.min(...tops) <= 4, fits: bar.scrollWidth <= bar.clientWidth + 1, widths: [bar.scrollWidth, bar.clientWidth, ...kids.map(k => k.className.slice(0, 14) + ':' + Math.round(k.getBoundingClientRect().width))] };
    });
    const wide = await read();
    check(which + ': the live bar names the model the engine\'s grant gave, once, small, as given', wide.count === 1 && wide.text === model && wide.size <= 12 && wide.wraps === 'nowrap', wide);
    check('    at 1280 the bar is still one line', wide.oneLine && wide.fits, wide);
    // Narrow: 900 px, the narrowest at which the page's own layout (sidebar + the 260 px side column) leaves the bar room for
    // its mark and both buttons; below that the bar overflows with or without the model, which is not this check's.
    await p.setViewportSize({ width: 900, height: 800 });
    await sleep(150);
    const narrow = await read();
    check('    at a narrow width (900) the bar is still one line, the model still one item, the bar as tall as before', narrow.oneLine && narrow.fits && narrow.count === 1 && narrow.height <= wide.height + 4, { wide, narrow });
    await p.setViewportSize({ width: 1280, height: 800 });
    await sleep(150);
  }
  const roomSays = (text, ms = 6000) => page.locator('.room .say', { hasText: text }).waitFor({ timeout: ms }).then(() => true, () => false);

  const panelShots = path.resolve((process.env.LINGYU_PANEL_SHOTS || path.join(os.tmpdir(), 'lingyu-live-page-panel-shots')).replace(/^~(?=\/)/, os.homedir()));
  fs.mkdirSync(panelShots, { recursive: true });
  const logFile = path.join(HOME, '.linggen', 'skills', 'lingyu', 'data', 'saves', SAVE, 'log.jsonl');
  const saveLog = () => fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
  const panelShot = async () => {};

  // 1. Talk offered beside Start
  await page.goto(URL_OF(SAVE));
  await page.waitForSelector('#lesson-pane .screen-today', { timeout: 30000 });
  await page.locator('[data-act="live-start"]').waitFor({ timeout: 15000 }).catch(() => {});
  check('before a talk: no model is shown anywhere on the page', (await page.locator('.live-model').count()) === 0 && !(await paneText(page)).includes(MODEL));
  check('one way in, spoken, when the engine says a voice can be used; no free talk before she knows them', (await page.locator('[data-act="live-start"]').count()) === 1 && (await page.locator('[data-act="start"]').count()) === 0 && (await page.locator('[data-act="live-chat"]').count()) === 0);
  check('    asking whether a voice can be used starts nothing (no grant, no socket)', engine.grants === 0 && service.connections.length === 0 && engine.liveAsks >= 1);
  await shot(page, '01-talk-offered');
  check('outside a lesson the chat panel is visible and focusable', await page.locator('#chat-pane').isVisible() && !(await page.locator('#chat-pane').evaluate(el => el.inert)));
  const chatInput = page.frameLocator('#chat-panel iframe').locator('textarea').first();
  await chatInput.fill('What should I practise?');
  await chatInput.press('Enter');
  await page.frameLocator('#chat-panel iframe').getByText('Please go on.').first().waitFor({ timeout: 30000 });
  check('a question in the panel gets an answer without beginning a lesson', !doorCalls.some(c => c.tool === 'Begin' || c.tool === 'Heard'));
  await panelShot('today');
  await page.locator('[data-act="tab"][data-tab="view"]').click();
  await panelShot('judgement');
  await page.setViewportSize({ width: 560, height: 800 });
  check('outside a lesson no sideways scroll at 560', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('[data-act="tab"][data-tab="today"]').click();

  // 2. the consent label, the first time
  await page.locator('[data-act="live-start"]').click();
  await page.locator('.consent').waitFor({ timeout: 5000 });
  const consent = await page.locator('.consent').innerText();
  check('before granting access, the label names Google Gemini for voice and Qwen Cloud (Singapore) for the written record', consent.includes('Your voice goes to Google Gemini, an outside AI service, to be answered aloud.') && consent.includes('memories, health, spending') && consent.includes('to Qwen Cloud (Singapore) to be written down exactly') && engine.grants === 0, consent);
  log('consent:', consent.replace(/\s+/g, ' '));
  await shot(page, '02-consent');

  // 3. live with captions
  const doorBefore = doorCalls.length;
  await page.locator('[data-act="live-agree"]').click();
  await page.locator('.room[data-mode="live"] .live-mark.s-live').waitFor({ timeout: 20000 });
  const begin = doorCalls.slice(doorBefore).find(c => c.tool === 'Begin');
  check('getUserMedia resolved with a live fake audio track', await page.evaluate(() => window.__micTracks.some(track => track?.readyState === 'live')));
  check('one press: the talk begins at the door in live mode and the voice connects', begin && begin.args.mode === 'live' && begin.reply && begin.reply.ok && begin.reply.talk.mode === 'live' && service.connections.length === 1 && now().setup, begin && begin.reply);
  check('in a lesson the chat panel is inert', await page.locator('#chat-pane').evaluate(el => el.inert));
  await panelShot('lesson');
  const talkId = begin && begin.reply && begin.reply.talk.id;
  check('    the consent is kept with the page\'s preferences', await page.evaluate(() => Object.values(localStorage).some(v => /"consent":2/.test(v))));
  check('    the live mark and the microphone\'s state are on screen; no typing while the voice runs', /Live/.test(await page.locator('.live-mark').innerText()) && (await page.locator('.live-mic .live-name').count()) === 1 && (await page.locator('.live-meter').count()) === 1 && (await page.locator('.room .say-input').count()) === 0);
  await barIsQuiet(page, 'Gemini lesson', MODEL);
  check('    the engine chat is not shown', !(await page.locator('#chat-pane').isVisible().catch(() => false)) || (await page.evaluate(() => document.getElementById('chat-pane').getBoundingClientRect().right <= 0)));
  say({ sessionResumptionUpdate: { newHandle: 'h-1', resumable: true } });
  engine.sttPlan = SPOKEN.filter(l => l.who === 'student').map(l => (VENDOR.includes(l.n) ? { fail: true } : { text: l.text }));
  let reconnected = false;
  for (const line of SPOKEN) {
    if (line.who === 'teacher') {
      if (line.n === CUT_AT) {
        // 5. spoken over
        const speaking = page.locator('.room .orb.speaking').waitFor({ timeout: 3000 }).then(() => true, () => false);
        await lingTurn(line.text, { pieces: 30, cutAfterMs: 1800 });
        check('the orb shows she is speaking', await speaking);
        await sleep(150);
        const cut = await page.evaluate(() => window.__voiceQuiet());
        await page.locator('.room .orb.listening').waitFor({ timeout: 3000 }).catch(() => {});
        check('spoken over: her voice stops at once and the orb goes back to listening', cut && (await page.locator('.room .orb.listening').count()) === 1);
        await shot(page, '05-spoken-over');
        continue;
      }
      await lingTurn(line.text);
      if (line.n === 1) {
        check('captions and typing are folded until the student opens them', (await page.locator('.room .captions').count()) === 0 && (await page.locator('.room .say-input').count()) === 0);
        await shot(page, '03-folded');
        await page.locator('[data-act="captions"]').click();
        const shown = await roomSays(line.text.slice(0, 30));
        check('captions, opened: her current sentence shows as it arrives', shown);
      }
      if (line.n === PAUSE_AFTER) {
        // 4. paused
        await quiet();
        await page.locator('[data-act="live-pause"]').click();
        await page.locator('.live-mark.s-paused').waitFor({ timeout: 3000 });
        const frames = now().micFrames.length;
        await sleep(800);
        check('Pause: no sound is sent, the service is told the stream ended, and the screen says so', now().micFrames.length === frames && now().streamEnds >= 1 && /Paused/.test(await page.locator('.live-mic').innerText()), { more: now().micFrames.length - frames, ends: now().streamEnds });
        await shot(page, '04-paused');
        await page.locator('[data-act="live-resume"]').click();
        await page.locator('.live-mark.s-live').waitFor({ timeout: 3000 });
        await sleep(600);
        check('Resume: sound is sent again', now().micFrames.length > frames + 2, now().micFrames.length - frames);
      }
      if (line.n === DROP_AFTER) {
        // 6. the reconnect
        await quiet();
        say({ sessionResumptionUpdate: { newHandle: 'h-2', resumable: true } });
        say({ goAway: { timeLeft: '1s' } });
        await sleep(150);
        service.setupDelayMs = 1500; // so the reconnecting state can be seen
        const before = service.connections.length;
        now().ws.close();
        await page.locator('.live-mark.s-reconnecting').waitFor({ timeout: 3000 }).then(() => check('a go-away and a close: the screen says it is reconnecting', true), () => check('a go-away and a close: the screen says it is reconnecting', false));
        await shot(page, '06-reconnecting');
        await until('a second connection', () => service.connections.length === before + 1 && now().setup);
        await page.locator('.live-mark.s-live').waitFor({ timeout: 6000 });
        service.setupDelayMs = 0;
        check('    the same talk goes on over a second connection with the newest handle', now().setup.setup.sessionResumption.handle === 'h-2' && (await page.locator('.room[data-mode="live"] .live-mark.s-live').count()) === 1);
        await shot(page, '06b-live-again');
        reconnected = true;
      }
      if (line.n === BREAK_AFTER) {
        // 7. cannot reconnect
        await quiet();
        service.refuseAll = true;
        const stops = await page.evaluate(() => window.__trackStops);
        now().ws.close();
        await page.locator('.live-fail').waitFor({ timeout: 10000 });
        const fail = await page.locator('.live-fail').innerText();
        check('a refused reconnect: a fixed label, the microphone closed, typing offered beside End', /dropped/i.test(fail) && (await page.locator('.room .say-input').count()) === 1 && (await page.locator('.room [data-act="end"]').count()) === 1 && (await page.evaluate(() => window.__trackStops)) > stops, fail);
        await shot(page, '07-cannot-reconnect');
      }
    } else {
      if (SPOKEN[line.n - 2] && SPOKEN[line.n - 2].n === CUT_AT) await sleep(200); else await quiet();
      await studentTurn(line.text, t => (VENDOR.includes(line.n) ? t : captionOf(t)));
      if (line.n === 2) {
        const you = await page.locator('.room .you', { hasText: captionOf(line.text) }).waitFor({ timeout: 4000 }).then(() => true, () => false);
        check('captions: the student\'s last sentence shows under hers (the service\'s caption)', you);
        await shot(page, '03-live-captions');
      }
      await sleep(120);
    }
  }
  check('the talk reconnected once and went on', reconnected);
  await until('the lines to be written', async () => (await doorCalls.filter(c => c.tool === 'Heard').length) >= SPOKEN.length, 15000).catch(() => {});

  // 8. a typed line after the voice went
  await page.locator('.room .say-input').fill(TYPED.said);
  await page.locator('.room .say-input').press('Enter');
  check('typed on after the voice went: her typed reply shows in the centre', await roomSays(TYPED.reply, 30000));
  await sleep(500);
  await shot(page, '08-typed-after-drop');

  // 9. ended, the after-class card
  await page.locator('.room [data-act="end"]').click();
  const ended = await until('End', () => doorCalls.find(c => c.tool === 'End'), 20000);
  check('End: the talk is recorded', ended.reply && ended.reply.ok === true, ended.reply);
  // A spoken lesson quotes no mistake (D5), so the finding holds a tip and a word, and the "Remember these" card is left out.
  await page.locator('#lesson-pane .cols.after').waitFor({ timeout: 60000 }).catch(() => {});
  const items = await page.locator('#lesson-pane .cols.after .card.tips li, #lesson-pane .cols.after .card.new-words li').count();
  const emptyCards = await page.locator('#lesson-pane .three-list:empty').count();
  check('the after-class card appears by itself: the tip and the word, and no empty "Remember these" card', items >= 1 && emptyCards === 0 && mock.findingReply && mock.findingReply.ok === true, { items, emptyCards, finding: mock.findingReply });
  await shot(page, '09-after-class');
  check('after the lesson the chat panel returns', await page.locator('#chat-pane').isVisible() && !(await page.locator('#chat-pane').evaluate(el => el.inert)));

  // The save: the session's lines in spoken order with their source marks.
  const f = mock.findings[0];
  const record = await sessionRecord(SAVE, talkId);
  const want = SPOKEN.map(l => (l.who === 'teacher' ? { who: 'teacher', text: l.text } : { who: 'student', text: l.text, src: VENDOR.includes(l.n) ? 'vendor' : 'device' }))
    .concat([{ who: 'student', text: TYPED.said }, { who: 'teacher', text: TYPED.reply }]);
  want[CUT_AT - 1].text = asHeard(record && record.lines[CUT_AT - 1], want[CUT_AT - 1].text); // spoken over
  check('the save: every line in spoken order; student lines device where heard, vendor where not, typed after the drop', record && JSON.stringify(record.lines) === JSON.stringify(want), record ? record.lines.map((l, i) => (JSON.stringify(l) === JSON.stringify(want[i]) ? '' : (i + 1) + ':' + JSON.stringify(l))).filter(Boolean).slice(0, 4) : 'no record');
  const shownUsage = await page.locator('#lesson-pane').innerText();
  check('usage survives reconnect in the record and appears on the after-class page', record && record.usage && record.usage.replies > 1 && record.usage.prompt === record.usage.replies * 900 && shownUsage.includes(String(record.usage.replies)) && shownUsage.includes(record.usage.prompt.toLocaleString('en-US')) && shownUsage.includes(record.usage.response.toLocaleString('en-US')), { usage: record && record.usage, shownUsage });
  check('    the review read every spoken line (the service\'s caption and this Mac\'s hearing alike) as not the student\'s own words', f && f.lines.filter(l => l.mark).length === SPOKEN.filter(l => l.who === 'student').length, f && f.lines.filter(l => l.mark).length);

  // Panel questions after a real lesson: compare the persisted log and exercise a writer without reloading.
  const beforeQuestion = saveLog();
  await chatInput.fill('What should I practise next?');
  await chatInput.press('Enter');
  await page.frameLocator('#chat-panel iframe').getByText('Please go on.').last().waitFor({ timeout: 30000 });
  await sleep(800);
  check('2a: a panel question leaves the exact save log unchanged and opens no talk', saveLog() === beforeQuestion && doorCalls.filter(c => c.tool === 'Begin').length === 1 && !(await page.locator('.room').isVisible()));
  await page.locator('[data-act="tab"][data-tab="plan"]').click();
  const beforePlan = await paneText(page);
  await chatInput.fill('Please suggest a plan for me.');
  await chatInput.press('Enter');
  await page.frameLocator('#chat-panel iframe').getByText('Your plan is ready.').waitFor({ timeout: 30000 });
  await page.getByText('Talk about your day').first().waitFor({ timeout: 15000 }).catch(() => {});
  check('2b: the panel Plan writer refreshes the plan card without a reload', mock.planReply?.ok === true && !beforePlan.includes('Talk about your day') && (await paneText(page)).includes('Talk about your day'), mock.planReply);

  await page.emulateMedia({ colorScheme: 'light' });
  for (const tab of ['today', 'after', 'view', 'plan', 'words']) {
    await page.locator(`[data-act="tab"][data-tab="${tab}"]`).click();
    for (const width of [1440, 1200, 1024, 900, 560]) {
      await page.setViewportSize({ width, height: 800 });
      await sleep(200);
      const layout = await page.evaluate(() => {
        const body = document.querySelector('#lesson-pane .body');
        const grids = [...body.querySelectorAll('.cols, .plan-body, .wordlist')].map(grid => {
          const style = getComputedStyle(grid);
          const columns = style.gridTemplateColumns.split(' ').map(parseFloat).filter(w => w > 0.1);
          const gap = parseFloat(style.columnGap) || 0;
          return { columns, width: grid.clientWidth, gap, children: grid.children.length };
        });
        const cards = [...body.querySelectorAll('.card, .word')].map(card => card.getBoundingClientRect().width);
        return { fits: document.documentElement.scrollWidth <= innerWidth && body.scrollWidth <= body.clientWidth + 1, grids, cards };
      });
      const valid = layout.fits && layout.cards.every(w => w >= 320) && layout.grids.every(g => g.columns.length <= 2 && g.columns.length <= g.children && Math.abs(g.columns.reduce((a, b) => a + b, 0) + g.gap * (g.columns.length - 1) - g.width) <= 2 && (g.columns.length !== 2 || (Math.abs(g.columns[0] - g.columns[1]) <= 1 && g.columns.every(w => w >= 360))));
      check(`card grid ${tab} ${width}: fills page, equal columns, cards fit`, valid, layout);
    }
  }
  for (const tab of ['after', 'view']) {
    await page.locator(`[data-act="tab"][data-tab="${tab}"]`).click();
    for (const width of [1440, 900, 560]) {
      await page.setViewportSize({ width, height: 800 });
      await sleep(300);
      if (width < 1069) { await page.locator('#chat-toggle').click(); await sleep(1500); }
      const proof = await page.evaluate(() => ({ fits: document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#lesson-pane .body')].every(e => e.scrollWidth <= e.clientWidth + 1), mode: document.getElementById('app').className }));
      // textContent: the chat's rows far out of sight are not laid out (`content-visibility`), and innerText leaves those out.
      const history = await page.frameLocator('#chat-panel iframe').locator('body').evaluate(body => [...body.querySelectorAll('.chat-row')].map(row => row.textContent).join('\n'));
      const places = ['What should I practise?', "I'm good, thanks. Nice to meet you.", 'Everybody speak very fast.', 'No problem, Alex.', 'What should I practise next?'].map(line => history.indexOf(line));
      check(`2c: ${tab} ${width} fits and retains multiple panel lines`, proof.fits && places.every((at, i) => at >= 0 && (i === 0 || at > places[i - 1])), { ...proof, history: history.slice(0, 6000) });
      if (width < 1069) { await page.keyboard.press('Escape'); check(`drawer closes with Escape at ${width}`, await page.locator('#chat-toggle').isVisible()); }
    }
  }
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto(URL_OF(SAVE).replace('lang=en', 'lang=zh-Hans'));
  await page.waitForSelector('#lesson-pane [data-act="tab"][data-tab="today"]', { timeout: 30000 });
  check('screenshots use the page Chinese setting and light scheme', await page.evaluate(() => document.documentElement.lang === 'zh-Hans' && matchMedia('(prefers-color-scheme: light)').matches));
  for (const [tab, name] of [['today', 'today-1440'], ['after', 'after-class-1440'], ['view', 'judgement-1440']]) {
    await page.locator(`[data-act="tab"][data-tab="${tab}"]`).click();
    await page.screenshot({ path: path.join(panelShots, name + '.png') });
  }
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.screenshot({ path: path.join(panelShots, 'judgement-1200.png') });
  await page.setViewportSize({ width: 900, height: 800 });
  await page.screenshot({ path: path.join(panelShots, 'judgement-900-folded.png') });
  await page.locator('#chat-toggle').click();
  await sleep(1500);
  await page.screenshot({ path: path.join(panelShots, 'judgement-900-drawer.png') });
  await page.locator('#chat-toggle').click();
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.locator('[data-act="tab"][data-tab="today"]').click();

  // 9a. a free talk, the button to the lesson, what she writes, a typed line, and the lesson over (on alibaba, which can do it)
  engine.unready = {};
  service.refuseAll = false; // step 7 made the fake service refuse every connection
  await page.reload();
  await page.locator('[data-act="live-chat"]').click();
  await page.locator('.room[data-mode="live"] .live-mark.s-live').waitFor({ timeout: 20000 });
  const heading = () => page.locator('.chalk-head:visible').innerText();
  const free = { head: await heading(), end: await page.locator('.room [data-act="end"]').innerText(), lesson: await page.locator('[data-act="to-lesson"]').count() };
  check('a free talk: its heading and its end', free.head === TABLES['zh-Hans']['scene.free_talk'] && free.end === TABLES['zh-Hans']['free.end'], free);
  await lingTurn('Hi Alex. What would you like to talk about?');
  await quiet();
  await page.screenshot({ path: path.join(panelShots, 'free-talk-1440.png') });
  await studentTurn('Can I take the lesson please?');
  await lingTurn('Of course, let us start.', { calls: [{ name: 'start_lesson' }] });
  await page.locator('.chalk-head:visible', { hasNotText: free.head }).waitFor({ timeout: 10000 });
  check('she starts the lesson: the board is headed by it, and the end is the lesson\'s', (await page.locator('.room [data-act="end"]').innerText()) === TABLES['zh-Hans']['talk.end'] && !(await paneText(page)).includes(free.head), await heading());
  await lingTurn('Look at the board.', { calls: [{ name: 'write_board', args: { kind: 'pattern', text: 'enjoy / stop + -ing' } }, { name: 'write_board', args: { kind: 'example', text: 'I enjoy working from home.' } }, { name: 'write_board', args: { kind: 'correction', text: 'I enjoy cooking.', wrong: 'I enjoy to cook.' } }] });
  await page.locator('.chalk-lines:visible', { hasText: 'I enjoy cooking.' }).waitFor({ timeout: 10000 });
  await lingTurn('Now you: what do you enjoy?'); // her calls were answered: she goes on
  await quiet();
  await page.screenshot({ path: path.join(panelShots, 'lesson-1440.png') });
  await page.locator('[data-act="typing"]').click();
  const before = now().texts.length;
  await page.locator('.room .say-input').fill('I enjoy reading at night.');
  await page.screenshot({ path: path.join(panelShots, 'lesson-typing-1440.png') });
  await page.keyboard.press('Enter');
  await until('the typed line', () => now().texts.length > before);
  check('a typed line goes to her on the same connection', now().texts[now().texts.length - 1] === 'I enjoy reading at night.', now().texts);
  await lingTurn('That is the lesson for today.', { calls: [{ name: 'lesson_over' }] });
  await page.locator('.chalk-head:visible', { hasText: free.head }).waitFor({ timeout: 10000 });
  check('the lesson over: free talk again, with no lesson to go to', (await page.locator('[data-act="to-lesson"]').count()) === 0);
  await page.screenshot({ path: path.join(panelShots, 'after-lesson-1440.png') });
  const ends = doorCalls.filter(c => c.tool === 'End').length;
  await page.locator('.room [data-act="end"]').click();
  await until('End of the free talk', () => doorCalls.filter(c => c.tool === 'End').length > ends, 20000);
  await page.setViewportSize({ width: 1280, height: 800 });

  // 9b. the other voice service: the bar names ITS model
  const third = await context.newPage();
  third.on('pageerror', e => errors.push(e.message));
  await third.routeWebSocket(VOICE_ADDRESS, voice.onSocket);
  await third.route('**/*', route);
  await third.goto(URL_OF(SAVE + 'q'));
  await third.waitForSelector('#lesson-pane .screen-today', { timeout: 30000 });
  await third.locator('[data-act="live-start"]').waitFor({ timeout: 15000 });
  const qwenConns = service.connections.length;
  await third.locator('[data-act="live-start"]').click();
  if (await third.locator('[data-act="live-agree"]').count()) await third.locator('[data-act="live-agree"]').click(); // the consent is kept with the page's preferences
  await third.locator('.room[data-mode="live"] .live-mark.s-live').waitFor({ timeout: 20000 });
  check('the engine\'s first ready provider is used: a second talk on the other service', JSON.parse(engine.grantBodies[engine.grantBodies.length - 1]).provider === QWEN && service.connections.length === qwenConns + 1);
  await barIsQuiet(third, 'Qwen lesson', QWEN_MODEL);
  check('    each service shows only its own model: not the other\'s', !(await third.locator('.live-bar').innerText()).includes(MODEL));
  await shot(third, '09b-qwen-model');
  await third.locator('.room [data-act="end"]').click();
  await until('End of the second talk', () => doorCalls.filter(c => c.tool === 'End').length >= 3, 20000).catch(() => {});

  // 9c. the day's chat (no save): the same Ling, her voice with her text side beside it, held by the real engine
  if (HOME) {
    const note = path.join(HOME, 'work', 'note.txt');
    fs.writeFileSync(note, NOTE_SAYS + '\n');
    mock.notePath = note;
    const day = await context.newPage();
    day.on('pageerror', e => errors.push(e.message));
    await day.routeWebSocket(VOICE_ADDRESS, voice.onSocket);
    await day.route('**/*', route);
    const hers = voice.turns(day, () => window.__voiceQuiet());
    await day.goto(`${BASE}/apps/lingyu/scripts/index.html?lang=en&app_mode=1&model=mock-ling`);
    await day.locator('[data-act="live-start"]').waitFor({ timeout: 30000 });
    await day.locator('[data-act="live-start"]').click();
    const live = () => day.locator('.room[data-mode="live"] .live-mark.s-live').waitFor({ timeout: 20000 });
    await live();
    const begun = doorCalls.filter(c => c.tool === 'Begin').pop();
    const dayChat = begun.args.talk_session;
    const setup = now().setup.session;
    const names = setup.tools.map(x => x.name);
    const instant = 'Here your instant tools are: write_board, start_lesson, lesson_over, next_unit.';
    check('in the day her voice has the engine\'s instruction with the lesson in it, and in her hand only the lesson\'s tools, her text side and her memory', setup.instructions.includes(begun.reply.instruction.trim()) && setup.instructions.length > begun.reply.instruction.length + 500 && ['write_board', 'text_side', 'memory_search'].every(n => names.includes(n)) && new Set(names).size === names.length && names.every(n => ['write_board', 'start_lesson', 'text_side', 'memory_search'].includes(n)), { names, size: setup.instructions.length, lesson: begun.reply.instruction.length });
    check('    the engine names the lesson\'s tools instant, as SKILL.md declares them, and offers none of them itself', setup.instructions.includes(instant) && names.filter(n => n === 'write_board').length === 1, setup.instructions.slice(setup.instructions.indexOf('Here your instant')).slice(0, 200));
    log('the instruction her voice was given: ' + setup.instructions.length + ' characters, ' + begun.reply.instruction.length + ' of them the lesson');
    const conn = now();
    const outputs = () => conn.frames.filter(f => f.item && f.item.type === 'function_call_output').map(f => JSON.parse(f.item.output));
    const system = () => conn.frames.filter(f => f.item && f.item.role === 'system').map(f => f.item.content[0].text);
    // A word of the system's put in with no reply asked for (an aside), or with one (told).
    const asideHolds = words => conn.frames.some((f, i) => f.item && f.item.role === 'system' && f.item.content[0].text.includes(words) && !(conn.frames[i + 1] && conn.frames[i + 1].type === 'response.create'));
    const answerOf = async (what, turn) => { const k = outputs().length; await turn(); return until(what, () => outputs()[k], 20000); };
    // Her hand: her text side's view, read at once.
    const read = await answerOf('her text side read', () => hers.lingTurn('Hi Alex, let me see what my text side is doing.', { calls: [{ name: 'text_side', args: { op: 'read' } }] }));
    check('a tool of hers is answered by the engine at once: her text side\'s view', read.state === 'done' && /^\[your text side\]/.test(read.result), read);
    await hers.lingTurn('A quiet day so far.');
    await hers.quiet();
    // An ask her text side works on; its question on the screen is asked aloud and answered aloud.
    await hers.studentTurn('Can you look at my note?');
    const taken = await answerOf('the ask taken', () => hers.lingTurn('Yes, I will ask my text side.', { calls: [{ name: 'text_side', args: { op: 'ask', what: 'read my note, note.txt in my work folder, and tell me what it says' } }] }));
    check('an ask of hers is taken by her text side under an id', taken.state === 'done' && /^taken a\d+$/.test(taken.result), taken);
    await hers.lingTurn('It is looking now.'); // her turn goes on after her call
    await hers.quiet();
    const asking = await until('the question told to her', () => system().find(x => x.includes('needs their yes')), 30000);
    const card = (/\((card-[0-9a-f-]+)\)/.exec(asking) || [])[1];
    const choice = (/Choices: "([^"]+)"/.exec(asking) || [])[1];
    const drawer = await day.locator('#app.drawer-open #chat-pane').waitFor({ timeout: 10000 }).then(() => true, () => false);
    const button = day.frameLocator('#chat-panel iframe').getByRole('button', { name: /^Read · / }).first();
    await button.waitFor({ timeout: 15000 }).catch(() => {});
    await shot(day, '09c-waits-for-a-yes');
    check('her text side\'s question: told to her alone with its card and choices, to be tapped or answered aloud; the chat opens with it', Boolean(card && choice) && /tap it on their screen, or answer you aloud/.test(asking) && drawer && await button.isVisible(), { asking: asking.slice(0, 400), drawer });
    await hers.lingTurn('May I read your note? You can tap it on the screen, or just tell me.');
    await hers.quiet();
    await hers.studentTurn('Yes, you may read it.');
    const answered = await answerOf('her spoken answer', () => hers.lingTurn('Thank you.', { calls: [{ name: 'text_side', args: { op: 'answer', card, choice } }] }));
    const gone = await day.frameLocator('#chat-panel iframe').getByRole('button', { name: /^Read · / }).first().waitFor({ state: 'detached', timeout: 10000 }).then(() => true, () => false);
    check('answered aloud: the engine takes her answer once their words are in the chat, and the card leaves the chat', answered.state === 'done' && answered.result.startsWith('answered ' + card) && gone, { answered, gone });
    await hers.lingTurn('I said yes for you.');
    await hers.quiet();
    const result = await until('what her text side found, told', () => system().find(x => x.includes(NOTE_SAYS)), 30000);
    check('    the look goes on: what it found is told to her for her ask, when nobody speaks', /for your ask a\d+/.test(result), result);
    await hers.lingTurn('Your blue notebook is on the shelf.');
    await hers.quiet();
    await sleep(3000);
    check('    the question is not asked again', system().filter(x => x.includes('needs their yes')).length === 1, system().filter(x => x.includes('needs their yes')).length);
    await hers.studentTurn('Great. Shall we go on?');
    await hers.lingTurn('Yes. What did you do yesterday?');
    await hers.quiet();
    // What the person says reaches her text side; a word of it with no ask goes in quietly.
    for (const [said, answer] of [['I went to the office and I write some code.', 'You wrote some code. What was it for?'], ['It was for a small shop.', 'A shop, nice. What do they sell?']]) {
      await hers.studentTurn(said);
      await hers.lingTurn(answer);
      await hers.quiet();
    }
    await until('a quiet word of her text side', () => asideHolds('small shop that sells old books'), 30000).catch(() => {});
    check('a state item with no ask goes in quietly: no reply is asked for', asideHolds('small shop that sells old books'), system().filter(x => x.includes('small shop')));
    // Somebody writes to Ling in the same chat, on another page of Linggen.
    await sleep(1500);
    const sent = await day.request.post(BASE + '/api/chat', { data: { session_id: dayChat, project_root: path.join(HOME, 'work'), message: 'A typed question.' } });
    // Typing never ends the talk: the text side answers it in the chat, and she says so at the next quiet moment.
    const ack = await until('her word that the answer is in the chat', () => system().find(x => x.includes('A typed question.')), 20000);
    await shot(day, '09c-typed-beside');
    check('a line typed in the chat: the talk goes on, and she is told to say that the answer is in the chat', sent.ok() && !conn.closed && /answer is in the chat/.test(ack) && await day.locator('.live-mark.s-live').isVisible(), { sent: sent.status(), ack });
    await hers.lingTurn('Got it, the answer is in the chat.');
    await hers.quiet();
    // She hangs up while her text side still works on an ask: the look finishes, and its answer lands in the chat.
    await hers.studentTurn('Can you find me a podcast about old books?');
    const podcast = await answerOf('the podcast ask', () => hers.lingTurn('I will ask my text side. Bye for now!', { calls: [{ name: 'text_side', args: { op: 'ask', what: 'find a podcast about old books' } }] }));
    await hers.lingTurn('Bye!');
    await hers.quiet();
    await day.locator('.room [data-act="end"]').click();
    const closed = await until('End in the day', () => doorCalls.filter(c => c.tool === 'End').find(c => c.args.talk === begun.reply.talk.id), 30000);
    check('End in the day: recorded', closed.reply && closed.reply.ok === true && podcast.state === 'done', { end: closed.reply, podcast });
    const rowsOf = () => fs.readFileSync(path.join(HOME, '.linggen', 'sessions', dayChat, 'messages.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
    const landed = await until('the answer of the look that outlived the talk', () => rowsOf().find(r => r.from_id === 'ling' && !r.is_observation && r.content.includes(PODCAST)), 40000).catch(() => null);
    check('a hang-up while her text side works: the look finishes, and what it found lands in the chat', Boolean(landed), mock.looks);
    const rows = rowsOf();
    const words = rows.map(r => r.content).join('\n');
    const lesson = await sessionRecord(null, begun.reply.talk.id);
    check('the chat has every line with its place; the lesson\'s record has none that tells what a tool gave', /sess-day-/.test(dayChat) && words.includes('my text side is doing. A quiet day so far.') && words.includes('Your blue notebook is on the shelf.') && rows.filter(r => /Shall we go on/.test(r.content)).every(r => r.place === 'lingyu') && lesson && lesson.lines.some(l => l.text === 'Yes. What did you do yesterday?') && !/notebook|quiet day/.test(JSON.stringify(lesson.lines)), lesson && lesson.lines);
    log('her text side\'s steps: ' + JSON.stringify(mock.looks));
    await day.close();
  }
  engine.unready = { alibaba: 'no_key' };

  // A ready offer can still be refused when the page asks for a grant.
  for (const [limit, label] of [
    ['trial', 'Your free trial is used up. Typing still works.'],
    ['trial_lessons', "Your free trial's spoken lesson is used. Typing still works."],
  ]) {
    engine.refuseGrant = { status: 402, error: 'not_subscribed', limit };
    const trial = await context.newPage();
    await trial.route('**/*', route);
    await trial.goto(URL_OF(SAVE + limit.replace('_', '')));
    await trial.locator('[data-act="live-start"]').click();
    const why = trial.locator('.live-why', { hasText: label });
    const shown = await why.waitFor({ timeout: 10000 }).then(() => true, () => false);
    check('trial grant refusal returns to Start with: ' + label, shown && await trial.locator('[data-act="start"]').isVisible(), await paneText(trial));
    await shot(trial, 'trial-' + limit);
    await trial.close();
  }
  engine.refuseGrant = null;

  // 10. no key on this Mac
  engine.ready = false;
  engine.why = 'no_key';
  const second = await context.newPage();
  second.on('pageerror', e => errors.push(e.message));
  await second.route('**/*', route);
  await second.goto(URL_OF(SAVE + 'k'));
  await second.waitForSelector('#lesson-pane .screen-today', { timeout: 30000 });
  await second.locator('.live-why').waitFor({ timeout: 10000 }).catch(() => {});
  const why = await second.locator('.live-why').innerText().catch(() => '');
  check('no key on this Mac: Talk is not offered and the reason is shown', (await second.locator('[data-act="live-start"]').count()) === 0 && why.includes(t('live.code.no_key')), why);
  await second.locator('[data-act="start"]').click();
  await second.locator('.room[data-mode="typed"] .say-input').waitFor({ timeout: 20000 }).then(() => check('    typing works as before', true), () => check('    typing works as before', false));
  await shot(second, '10-no-key');
  const text = await paneText(second);
  check('    no provider\'s name on the page', !/google|gemini/i.test(text + (await paneText(page))));

  check('nothing was asked of another site', unanswered.length === 0, unanswered);
  check('no token on the page', engine.tokens.every(tok => !(text.includes(tok))));
  check('no page error', errors.length === 0, errors);
} catch (e) {
  failed = e;
  log('STOPPED:', (e && e.stack) || e);
  if (page) {
    log('page:', await page.locator('body').innerText({ timeout: 3000 }).catch(() => 'unavailable'), 'errors:', errors);
    await page.screenshot({ path: path.join(OUT, 'stopped.png'), timeout: 3000 }).catch(() => {});
  }
} finally {
  await browser.close().catch(() => {});
  mockServer.close();
  fs.rmSync(work, { recursive: true, force: true });
}
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({ save: SAVE, checks, shots, mockCalls: mock.calls, stopped: failed ? String(failed.message) : null }, null, 1));
const bad = checks.filter(c => !c.ok);
log(checks.length - bad.length + ' of ' + checks.length + ' checks passed' + (failed ? '; STOPPED early' : ''));
for (const c of bad) log('  FAILED:', c.name);
process.exit(failed || bad.length ? 1 : 0);

// The session record of the talk. View does not carry a talk's lines, so the save's log is read where the scratch
// engine keeps it (--home: the scratch home; without it the save is not checked and that check fails).
async function sessionRecord(save, id) {
  if (!HOME) return null;
  const file = path.join(HOME, '.linggen', 'skills', 'lingyu', 'data', ...(save ? ['saves', save] : []), 'log.jsonl');
  if (!fs.existsSync(file)) return null;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const parsed = JSON.parse(line);
    for (const r of Array.isArray(parsed) ? parsed : [parsed]) if (r.kind === 'session' && r.id === id) return r;
  }
  return null;
}
