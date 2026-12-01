// flow.mjs — the Lingyu page, end to end, on a SCRATCH engine with a SCRIPTED model.
//
// NOT a test of the repo's check (the name is not *.test.mjs, and with no arguments it starts nothing and exits 0).
//
//   node flow.mjs --engine <port> --mock <port> --pw <path to playwright/index.mjs>
//        [--out <screenshot folder>] [--home <the scratch engine's home>] [--delay <ms>] [--hold <ms>] [--keep-mock]
//
// A person (or flow-run.sh) starts a scratch engine over its own home, with the Lingyu app installed in
// <home>/.linggen/skills/lingyu and a config whose only model is
//     provider = "openai", url = "http://127.0.0.1:<mock port>/v1"
// This script starts that MOCK itself: a small OpenAI Chat Completions server that plays the teacher. It
// decides each reply from the request it gets, not from a counter:
//   [start]                    Look, then a greeting
//   [after-class]              Look, Analyse, Finding (REFUSED once: a quote nobody said), Finding (valid,
//                              built from the numbered lines Analyse printed), then a short reply
//   [objection]                Look, then a short reply
//   a line after a finding     Plan (valid), then a short reply  (once)
//   any other student line     one short line of its own
// After the accepted Finding the final reply is held for --hold ms, so the page's card can be seen while the
// chat is still busy: the card is the tool's write, not the end of the turn.
//
// The browser is headless, a fresh profile, driven like a person: new save, Start, six typed lines, End;
// then it only WAITS, with no reload and no click, and asserts what shows. Safety: ports 9700-9799 only
// (never the owner's 9527/9528); the home, when given, must be named lingyu-flow or lingyu-e2e.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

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
  console.log('flow: no --engine and --mock port given; it starts nothing and does nothing without them.');
  process.exit(0);
}
const scratchPort = (name, value) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 9700 || n > 9799) { console.error('flow: --' + name + ' must be a port from 9700 to 9799'); process.exit(2); }
  return n;
};
const ENGINE = scratchPort('engine', flags.engine);
const MOCK = scratchPort('mock', flags.mock);
if (!flags.pw) { console.error('flow: --pw <path to playwright/index.mjs> is required'); process.exit(2); }
const HOME = flags.home ? path.resolve(flags.home.replace(/^~(?=\/)/, os.homedir())) : null;
if (HOME && (HOME === os.homedir() || !/lingyu-(flow|e2e)/.test(path.basename(HOME)))) { console.error('flow: --home must be a scratch home (a folder named lingyu-flow or lingyu-e2e)'); process.exit(2); }
const OUT = path.resolve((flags.out || path.join(os.tmpdir(), 'lingyu-flow-shots')).replace(/^~(?=\/)/, os.homedir()));
const DELAY_MS = Number(flags.delay || 700); // the mock's pause before each reply of the after-class job
const HOLD_MS = Number(flags.hold || 4000); // the final reply of the review is held this long after the Finding is accepted
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/\.png$/.test(f)) fs.rmSync(path.join(OUT, f));

const { chromium } = await import(path.resolve(flags.pw));
const BASE = 'http://127.0.0.1:' + ENGINE;
const t0 = Date.now();
const log = (...a) => console.log('[' + ((Date.now() - t0) / 1000).toFixed(1).padStart(6) + 's]', ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- what the student types ----------------------------------------------------------------------
const LIGHTHOUSE = 'I once repaired a lighthouse clock in Tarragona.';
const LINES = [
  { said: 'Hello. My name is Alex. I am software developer and I live in Toronto.', reply: 'Nice to meet you, Alex. What do you do all day at work?' },
  { said: 'Yesterday I go to the office and I meet my manager.', reply: 'That sounds like a busy day. Tell me about something you are proud of.' },
  { said: LIGHTHOUSE, reply: 'What a story. Was the clock very old?' },
  { said: 'My manager is very good teacher for me.', reply: 'It is good to have someone to learn from. What do you want to say better?' },
  { said: 'Last week we finish the design review early.', reply: 'Early is nice. How did the review feel?' },
  { said: 'Okay, I think this is enough for today, thank you.', reply: 'Thank you, Alex. We can stop here whenever you like.' },
];
// What the mock quotes: whole sentences of the lines above (a sentence is cut at ". "), with their corrections.
const QUOTES = {
  article1: { text: 'I am software developer and I live in Toronto.', better: 'I am a software developer and I live in Toronto.' },
  article2: { text: LINES[3].said, better: 'My manager is a very good teacher for me.' },
  past1: { text: LINES[1].said, better: 'Yesterday I went to the office and I met my manager.' },
  past2: { text: LINES[4].said, better: 'Last week we finished the design review early.' },
  tip: { text: LIGHTHOUSE, better: 'Once, I repaired the clock of a lighthouse in Tarragona.' },
  unsaid: 'My teacher is very good manager for me.', // nobody said it: the refusal path
};
const PLAN_ASK = 'Please suggest a plan for me.';
const PLAN_DONE_REPLY = 'Here it is: twenty minutes a day, the two things we found first.';
const FINDING_REPLY = 'I have written what I found on your page. Have a look and tell me if anything feels wrong.';
const GREETING = 'Hello, I am Ling. How long have you studied English?';
const OBJECTION_REPLY = 'Thank you for telling me. Which sentence do you think I read wrongly?';
const OTHER_REPLY = 'I see. Please go on.';

// ---- the scripted teacher ------------------------------------------------------------------------
const textOf = m => (typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(p => p.text || '').join('\n') : '');
// A tool result reaches the model as "Observation: ... STDOUT:\n<the door's one JSON line>" (a test of the engine's
// wire, not a guess): take that line, else the first line that parses.
function jsonOf(text) {
  if (typeof text !== 'string') return null;
  const out = text.includes('STDOUT:') ? text.slice(text.indexOf('STDOUT:') + 7) : text;
  for (const line of out.split('\n')) {
    if (!line.trim().startsWith('{')) continue;
    try { return JSON.parse(line); } catch { /* the next line */ }
  }
  return null;
}

const mock = { calls: [], finding: { refused: null, accepted: null }, seq: 0 };
let callId = 0;

function dayNumber(offset) { return ((new Date().getDay() + 6 + offset) % 7) + 1; } // ISO: 1 Monday .. 7 Sunday
function planFor() {
  const days = [0, 1, 2, 3, 4].map(n => ({ day: dayNumber(n), items: [
    { kind: 'speak', label: 'Talk about your day', minutes: 12 },
    { kind: 'drill', label: 'Retell yesterday in the past tense', minutes: 8 },
  ] }));
  return { minutes_per_day: 20, days_per_week: 5, focus: ['missing_article', 'past_tense_dropped'], week: days, why: 'Twenty minutes of speaking each day, starting with the two things we found first.' };
}

function numberedStudentLines(instruction) {
  const found = {};
  for (const m of String(instruction).matchAll(/^(\d+)\. STUDENT: (.*)$/gm)) found[m[2].trim()] = Number(m[1]);
  return found;
}

function findingFor(analyseResult, { good }) {
  const out = jsonOf(analyseResult) || {};
  const at = numberedStudentLines(out.instruction || analyseResult);
  const wordLine = text => at[text];
  const lighthouseAt = at[LIGHTHOUSE];
  const reviewAt = at[LINES[4].said];
  const q = x => ({ text: x.text, better: x.better });
  const weaknesses = [
    { key: 'missing_article', quotes: [q(QUOTES.article1), good ? q(QUOTES.article2) : { text: QUOTES.unsaid, better: 'My teacher is a very good manager for me.' }] },
    { key: 'past_tense_dropped', quotes: [q(QUOTES.past1), q(QUOTES.past2)] },
  ];
  const answer = {
    level: { low: 'A2', high: 'B1' },
    strengths: ['You kept your story in order and you asked nothing twice.'],
    weaknesses,
    tips: [q(QUOTES.tip)],
    words: [
      { text: 'lighthouse', meaning: 'a tall tower with a light that guides ships', line: wordLine(LIGHTHOUSE) || lighthouseAt },
      { text: 'design review', meaning: 'a meeting where a team checks a design', line: reviewAt },
    ],
  };
  // The paragraph puts only a `better` of this answer in quotation marks.
  const say = 'Thank you for the talk, Alex. You spoke easily and told me a real story. Two things to work on first: the little word a before a job, as in "' + QUOTES.article1.better + '", and the past tense when you tell what already happened.';
  return { reply: JSON.stringify(answer), say, session: out.session };
}

// The scripted teacher: the reply for one request, from what the request holds.
function decide(body) {
  const tools = (body.tools || []).map(t => (t.function && t.function.name) || t.name);
  const messages = body.messages || [];
  if (!tools.includes('Finding')) return { text: OTHER_REPLY, job: 'other' };
  let lastUser = -1;
  messages.forEach((m, i) => { if (m.role === 'user') lastUser = i; });
  const said = lastUser >= 0 ? textOf(messages[lastUser]).trim() : '';
  const after = messages.slice(lastUser + 1);
  const results = after.filter(m => m.role === 'tool').map(m => ({ call: m.tool_call_id, text: textOf(m) }));
  const calls = after.filter(m => m.role === 'assistant').flatMap(m => (m.tool_calls || []).map(c => ({ id: c.id, name: c.function.name })));
  const resultOf = name => { const c = calls.filter(x => x.name === name).pop(); return c ? (results.find(r => r.call === c.id) || {}).text : undefined; };
  const callsOf = name => calls.filter(x => x.name === name).length;
  const call = (name, args, job) => ({ tool: name, args, job });
  const history = messages.slice(0, lastUser + 1);
  // The engine keeps only a turn's final words in later requests (not its tool calls), so what she did earlier is
  // read from what she said then.
  const said_ = text => history.some(m => m.role === 'assistant' && textOf(m).includes(text));
  const wroteFinding = said_(FINDING_REPLY);
  const hasPlanned = said_(PLAN_DONE_REPLY);

  const tag = ['[start]', '[after-class]', '[retry]', '[objection]'].find(t => said.endsWith(t) || said === t);
  if (tag === '[start]') {
    if (!callsOf('Look')) return call('Look', { guide: 'true' }, 'start');
    return { text: GREETING, job: 'start' };
  }
  if (tag === '[after-class]' || tag === '[retry]') {
    if (!callsOf('Look')) return call('Look', { guide: 'true' }, 'review');
    const look = jsonOf(resultOf('Look')) || {};
    const owed = Array.isArray(look.unanalysed) ? look.unanalysed : [];
    if (!owed.length) return { text: 'Nothing is waiting to be reviewed.', job: 'review' };
    const first = typeof owed[0] === 'string' ? owed[0] : owed[0].id || owed[0].session;
    if (!callsOf('Analyse')) return call('Analyse', { session: first }, 'review');
    const analysed = resultOf('Analyse');
    if (callsOf('Finding') === 0) { const f = findingFor(analysed, { good: false }); return call('Finding', { session: f.session || first, reply: f.reply, say: f.say }, 'review'); }
    const last = jsonOf(resultOf('Finding')) || {};
    if (last.ok === false && callsOf('Finding') === 1) { const f = findingFor(analysed, { good: true }); return call('Finding', { session: f.session || first, reply: f.reply, say: f.say }, 'review'); }
    return { text: last.ok === true ? FINDING_REPLY : 'I could not finish the review.', job: 'review', hold: last.ok === true };
  }
  if (tag === '[objection]') {
    if (!callsOf('Look')) return call('Look', { guide: 'true' }, 'objection');
    return { text: OBJECTION_REPLY, job: 'objection' };
  }
  // A student's own line.
  if (said === PLAN_ASK && wroteFinding && !hasPlanned) {
    if (!callsOf('Plan')) return call('Plan', { plan: JSON.stringify(planFor()) }, 'plan');
    return { text: PLAN_DONE_REPLY, job: 'plan' };
  }
  const line = LINES.find(l => said.endsWith(l.said));
  return { text: line ? line.reply : OTHER_REPLY, job: 'line' };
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
      const n = ++mock.seq;
      const entry = { n, at: Date.now() - t0, job: reply.job, tools: (body.tools || []).length, did: reply.tool ? 'call ' + reply.tool : 'say' };
      if (reply.tool === 'Finding') entry.args = reply.args;
      mock.calls.push(entry);
      if (flags['dump']) fs.appendFileSync(flags['dump'], JSON.stringify({ n, request: body, reply }) + '\n');
      // Tool results the engine sent back: what the door answered the last Finding.
      const lastTool = [...(body.messages || [])].reverse().find(m => m.role === 'tool');
      if (lastTool && reply.job === 'review') {
        const j = jsonOf(textOf(lastTool)) || {};
        if (j.refused && !mock.finding.refused) mock.finding.refused = j;
        if (j.ok === true && j.finding) mock.finding.accepted = j;
      }
      if (reply.job === 'review' || reply.job === 'start' || reply.job === 'plan') await sleep(DELAY_MS);
      if (reply.hold) await sleep(HOLD_MS);
      send(res, body, reply);
    });
  });
  return new Promise(resolve => server.listen(MOCK, '127.0.0.1', () => resolve(server)));
}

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
  const chunk = (delta, finish, extra) => res.write('data: ' + JSON.stringify({ id, object: 'chat.completion.chunk', created, model, choices: [{ index: 0, delta, finish_reason: finish || null }], ...(extra || {}) }) + '\n\n');
  if (toolCall) chunk({ role: 'assistant', content: null, tool_calls: [{ index: 0, ...toolCall }] });
  else chunk({ role: 'assistant', content: reply.text });
  chunk({}, toolCall ? 'tool_calls' : 'stop');
  res.write('data: ' + JSON.stringify({ id, object: 'chat.completion.chunk', created, model, choices: [], usage }) + '\n\n');
  res.write('data: [DONE]\n\n');
  res.end();
}

// ---- the browser ---------------------------------------------------------------------------------
const SAVE = 'flow' + Date.now().toString(36).slice(-6);
const URL_OF = save => `${BASE}/apps/lingyu/scripts/index.html?save=${save}&lang=en&app_mode=1&model=mock-ling`;
const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: Boolean(ok), detail: detail || '' }); log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); return ok; };
const timings = {};

const mockServer = await startMock();
const browser = await chromium.launch({ headless: true, args: ['--allow-loopback-in-peer-connection'] });
let page;
let failed = null;
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: 'light' });
  page = await context.newPage();
  await page.route('**/*', route => new URL(route.request().url()).origin === BASE ? route.continue() : route.abort());
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let navigations = 0;
  page.on('framenavigated', f => { if (f === page.mainFrame()) navigations++; });
  // Everything the lesson pane shows is recorded with its time, so a state that lasts a moment is not missed.
  await page.addInitScript(() => {
    window.__panes = [];
    const note = () => {
      const pane = document.getElementById('lesson-pane');
      if (!pane) return;
      const text = pane.innerText.replace(/\s+/g, ' ');
      const last = window.__panes[window.__panes.length - 1];
      if (!last || last.text !== text) window.__panes.push({ at: Date.now(), text, tab: (pane.querySelector('[role=tab][aria-selected=true]') || {}).dataset ? pane.querySelector('[role=tab][aria-selected=true]').dataset.tab : '' });
    };
    new MutationObserver(note).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
    setInterval(note, 100);
  });
  const paneText = () => page.evaluate(() => document.getElementById('lesson-pane').innerText.replace(/\s+/g, ' '));
  const chatFrameOf = p => p.frames().find(f => /\/embed(?:[/?]|$)/.test(f.url()));
  const room = '.room[data-mode="typed"]';
  const roomSays = text => page.locator(room + ' .say', { hasText: text }).waitFor({ timeout: 30000 });
  const roomIdle = () => page.locator(room + ' .send:enabled').waitFor({ timeout: 30000 });
  const typeInRoom = async text => { await roomIdle(); const input = page.locator(room + ' .say-input'); await input.fill(text); await input.press('Enter'); };
  const shots = [];
  const shot = async (p, name) => { const file = path.join(OUT, name + '.png'); await p.screenshot({ path: file }); shots.push(name); log('shot', name); };
  const waitFrame = async p => { for (let i = 0; i < 100; i++) { const f = chatFrameOf(p); if (f) return f; await sleep(200); } throw new Error('no chat frame'); };
  const boxOf = frame => frame.locator('[data-testid="chat-textarea"], textarea').first();
  const busyOf = frame => frame.getByTestId('chat-input').getAttribute('data-busy').catch(() => null);
  const idle = async (frame, label) => { await frame.locator('[data-testid="chat-input"][data-busy="false"]').first().waitFor({ timeout: 30000 }).catch(() => { throw new Error('the chat never went idle: ' + label); }); };
  const chatSays = async (frame, text, label) => { await frame.getByText(text, { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => { throw new Error('the chat never showed: ' + label); }); };
  const typeLine = async (frame, text) => { const box = boxOf(frame); await box.fill(text); await box.press('Enter'); };
  const sessionOf = p => new URL(chatFrameOf(p).url()).searchParams.get('session');
  const viewVia = async sid => { const res = await fetch(`${BASE}/api/skills/lingyu/tools/View?session=${encodeURIComponent(sid)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); const out = await res.json(); return JSON.parse(String(out.stdout).trim().split('\n').pop()); };

  // 1. the page, a NEW save
  await page.goto(URL_OF(SAVE));
  await page.waitForSelector('#lesson-pane .screen-today [data-act="start"]', { timeout: 30000 });
  check('page opens on a new save', /Start|Meet|first/i.test(await paneText()), (await paneText()).slice(0, 80));
  await shot(page, '01-new-save');

  // 2. Start
  timings.start = Date.now();
  await page.click('[data-act="start"]');
  await page.locator(room).waitFor({ timeout: 20000 });
  const frame = await waitFrame(page);
  await roomSays(GREETING);
  await roomIdle();
  check('Start opens a talk and Ling greets', true, 'greeting after ' + (Date.now() - timings.start) + ' ms');
  await shot(page, '02-started');
  const sid = sessionOf(page);
  const talk1 = (await viewVia(sid)).open_talk;

  // 3. six lines (a second tab is opened on the same save after line 1; its reads are held back, so it stays stale)
  let stale = null;
  for (let i = 0; i < LINES.length; i++) {
    await typeInRoom(LINES[i].said);
    await roomSays(LINES[i].reply);
    await roomIdle();
    if (i === 0) {
      const second = await context.newPage();
      // It reads once (the open talk), then its reads are held back: it cannot learn that the talk moved on.
      await second.goto(URL_OF(SAVE));
      await second.waitForSelector(room, { timeout: 30000 });
      // Its reads are held back from now on (a wrapper over the page's fetch: the page's data rides the engine's own
      // transport, which a network route would not see): it cannot learn that the talk moved on.
      await second.evaluate(() => { const real = window.fetch; window.fetch = (url, init) => (/tools\/View/.test(String(url)) ? Promise.resolve(new Response('', { status: 503 })) : real(url, init)); });
      stale = second;
      await shot(second, '03-second-tab-open-talk');
    }
  }
  check('six typed lines answered', true);
  const status = page.locator('.side .foot');
  const counted = await status.filter({ hasText: /\b6 lines\b/ }).waitFor({ timeout: 8000 }).then(() => true, () => false);
  check('the lesson status counts the six typed lines', counted, await status.innerText());
  await shot(page, '04-six-lines');
  const navBeforeEnd = navigations;

  // 4. End: "Reviewing", then the card by itself
  const endAt = Date.now();
  await page.click('[data-act="end"]');
  await page.locator('.banner.busy', { hasText: 'Reviewing' }).first().waitFor({ timeout: 20000 })
    .then(async () => { check('(1) the page shows "Reviewing" after End', true, 'after ' + (Date.now() - endAt) + ' ms'); await shot(page, '05-reviewing'); })
    .catch(async () => { check('(1) the page shows "Reviewing" after End', false, 'never visible; pane: ' + (await paneText()).slice(0, 160)); await shot(page, '05-no-reviewing'); });
  const seenReviewing = await page.evaluate(t => window.__panes.some(p => p.at >= t && /Reviewing/.test(p.text)), endAt);
  check('    the pane recorder also saw "Reviewing" after End', seenReviewing);

  await page.locator('#lesson-pane .three-list > li').first().waitFor({ timeout: 60000 }).catch(() => {});
  const cardAt = Date.now();
  const items = await page.locator('#lesson-pane .three-list > li').count();
  const busyWhenCard = await busyOf(frame);
  const tabNow = await page.evaluate(() => (document.querySelector('#lesson-pane [role=tab][aria-selected=true]') || {}).dataset?.tab);
  const cardText = await paneText();
  await shot(page, '06-after-class-card');
  check('(2) the after-class card appears by itself with two weak points', items === 2 && tabNow === 'after', `${items} items, tab ${tabNow}, ${cardAt - endAt} ms after End`);
  check('    the card is up while her reply is still being held (the tool write showed it, not the end of the turn)', busyWhenCard === 'true', 'chat busy = ' + busyWhenCard);
  check('    the card names the two weak points and a quote', /Article/.test(cardText) && /Past events/.test(cardText) && /software developer/.test(cardText), cardText.slice(0, 200));
  check('    no reload: the main frame did not navigate after End', navigations === navBeforeEnd, 'navigations ' + navBeforeEnd + ' -> ' + navigations);
  await chatSays(frame, FINDING_REPLY, 'her short reply');
  await idle(frame, 'review reply');
  timings.review = Date.now() - endAt;
  check('    the refused Finding then the valid one', mock.finding.refused && mock.finding.accepted && /quote_not_said/.test(JSON.stringify(mock.finding.refused)) && mock.finding.refused.tries_left === 1 && Array.isArray(mock.finding.accepted.dropped) && mock.finding.accepted.dropped.length === 0, 'refused ' + JSON.stringify(mock.finding.refused).slice(0, 220) + ' | accepted ' + JSON.stringify(mock.finding.accepted));

  // 5. Her view
  await page.click('[data-tab="view"]');
  await page.locator('#lesson-pane .weaklist li.weak').first().waitFor({ timeout: 10000 });
  const viewText = await paneText();
  await shot(page, '07-her-view');
  check('(3a) Her view shows the level and the quotes', /A2/.test(viewText) && /B1/.test(viewText) && /I am software developer/.test(viewText) && /Yesterday I go to the office/.test(viewText), viewText.slice(0, 220));

  // 6. the plan, by a later message of the student
  await typeLine(frame, PLAN_ASK);
  await page.locator('#lesson-pane [role="tab"][data-tab="plan"] .dot').waitFor({ timeout: 30000 })
    .then(() => check('(3b) the Plan tab shows a dot after she proposes, without a reload', true))
    .catch(() => check('(3b) the Plan tab shows a dot after she proposes, without a reload', false));
  await chatSays(frame, PLAN_DONE_REPLY, 'plan reply');
  await idle(frame, 'plan reply');
  await page.click('[data-tab="plan"]');
  await page.locator('[data-act="agree"]').waitFor({ timeout: 10000 });
  const planText = await paneText();
  await shot(page, '08-plan-proposed');
  check('    the Plan screen shows the proposal (20 min, 5 days, focus, Agree)', /20/.test(planText) && /Proposed plan/.test(planText) && /Agree/.test(planText), planText.slice(0, 200));
  await page.click('[data-act="agree"]');
  await page.locator('.screen-today .today-plan').waitFor({ timeout: 10000 });
  const todayText = await paneText();
  await shot(page, '09-today-after-agree');
  const todayTab = await page.evaluate(() => (document.querySelector('#lesson-pane [role=tab][aria-selected=true]') || {}).dataset?.tab);
  check('(3c) after Agree the page goes to Today and shows today\'s items or the rest-day label', todayTab === 'today' && (/Talk about your day/.test(todayText) || /Rest day/.test(todayText)), todayText.slice(0, 200));

  // 7. an objection
  await page.click('[data-tab="view"]');
  await page.locator('#lesson-pane .weak [data-act="menu"]').first().click();
  await page.locator('.popup .menu-item[data-act="object"]').waitFor({ timeout: 5000 });
  await shot(page, '10-weak-menu');
  await page.locator('.popup .menu-item[data-act="object"]').click();
  await page.locator('.banner', { hasText: 'Noted' }).first().waitFor({ timeout: 10000 })
    .then(() => check('objection: "I think that is wrong" shows the noted state', true))
    .catch(() => check('objection: "I think that is wrong" shows the noted state', false));
  await shot(page, '11-objection-noted');
  await page.locator('#lesson-pane .weak .pill', { hasText: 'Doubted' }).first().waitFor({ timeout: 10000 })
    .then(() => check('    the weak point is marked "Doubted" after the next read', true))
    .catch(() => check('    the weak point is marked "Doubted" after the next read', false));
  await chatSays(frame, OBJECTION_REPLY, 'objection reply');
  await idle(frame, 'objection reply');

  // 8. two tabs: the stale tab's End must not close a new talk
  await page.click('[data-tab="today"]');
  await page.click('[data-act="start"]');
  await page.locator(room).waitFor({ timeout: 20000 });
  await frame.getByText(GREETING, { exact: false }).nth(1).waitFor({ timeout: 30000 }); // the first talk's greeting is still in the chat: wait for the second
  await idle(frame, 'second greeting');
  const open2 = (await viewVia(sid)).open_talk;
  await shot(page, '12-second-talk');
  const staleShows = await stale.locator(room + ' [data-act="end"]').count();
  await shot(stale, '13-stale-tab-before-end');
  await stale.click('[data-act="end"]');
  await stale.locator('.banner', { hasText: 'not the open one' }).first().waitFor({ timeout: 70000 })
    .then(() => check('two tabs: the stale tab\'s End is refused ("That talk is not the open one.")', true))
    .catch(() => check('two tabs: the stale tab\'s End is refused ("That talk is not the open one.")', false));
  await shot(stale, '14-stale-tab-refused');
  const after2 = (await viewVia(sid)).open_talk;
  check('    the new talk (not the one the stale tab shows) is still open', staleShows === 1 && talk1 && open2 && after2 && open2.id !== talk1.id && open2.id === after2.id, 'stale tab shows ' + (talk1 && talk1.id) + '; open before ' + (open2 && open2.id) + ', after ' + (after2 && after2.id));
  await shot(page, '15-second-talk-still-open');
  check('no page error and no reload during the whole flow', errors.length === 0 && navigations === 1, 'errors ' + JSON.stringify(errors) + ', navigations ' + navigations);
  timings.total = Date.now() - t0;
  fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({ save: SAVE, session: sid, checks, timings, shots, mockCalls: mock.calls, finding: mock.finding }, null, 1));
} catch (e) {
  failed = e;
  log('STOPPED:', e && e.stack || e);
  if (page) {
    log('page:', await page.locator('body').innerText({ timeout: 3000 }).catch(() => 'unavailable'));
    await page.screenshot({ path: path.join(OUT, 'stopped.png'), timeout: 3000 }).catch(() => {});
  }
  try { fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({ save: SAVE, stopped: String(e && e.message), checks, mockCalls: mock.calls }, null, 1)); } catch { /* none */ }
} finally {
  await browser.close().catch(() => {});
  if (!flags['keep-mock']) mockServer.close();
}
const bad = checks.filter(c => !c.ok);
log(checks.length - bad.length + ' of ' + checks.length + ' checks passed' + (failed ? '; STOPPED early' : ''));
for (const c of bad) log('  FAILED:', c.name, '—', c.detail);
process.exit(failed || bad.length ? 1 : 0);
