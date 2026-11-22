// scratch-e2e.mjs — the first real lesson of Lingyu on a SCRATCH engine, typed by a scripted student.
//
// NOT a test of the repo's check (it is named so that no runner picks it up, and it does nothing
// without a port). It starts nothing: a person starts a scratch engine over its own home, installs
// this app into <home>/.linggen/skills/lingyu, and then runs
//
//   node lingyu/tests/scratch-e2e.mjs --port 9741 --home ~/.cache/lingyu-e2e --fixture en-intro --run run1
//
// It creates the app's session bound save=e2e, calls Begin through the page door, sends a fixture
// talk's STUDENT lines one by one as chat messages (the teacher's lines are Ling's own, the
// fixture's are never sent), waits for each reply, calls End, sends the hidden [after-class] tag,
// reads View, answers her judgement once so she proposes a plan, calls Agree and reads View.today.
// Everything she said and every tool call she made goes to <out>/<fixture>-<run>.md.
//
// Safety: only a port from 9700 to 9799 (never the owner's 9527/9528); the home must be given and
// must be a scratch home (its folder name holds "lingyu-e2e"), never the user's own.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SAVE = 'e2e';
const POLL_MS = 2000;
const TURN_LIMIT_MS = 25 * 60 * 1000;
const SHOW_RESULT_CHARS = 2500; // a tool result in the transcript; the raw rows are kept whole beside it

const flagsOf = argv => Object.fromEntries(argv.filter(a => a.startsWith('--')).map(a => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), 'true'] : [a.slice(2, i), a.slice(i + 1)]; }));

function guard(flags) {
  if (!flags.port) { console.log('scratch-e2e: no --port given; it starts nothing and does nothing without one.'); process.exit(0); }
  const port = Number(flags.port);
  if (!Number.isInteger(port) || port < 9700 || port > 9799) { console.error('scratch-e2e: the port must be from 9700 to 9799'); process.exit(2); }
  if (!flags.home) { console.error('scratch-e2e: --home <the scratch engine home> is required'); process.exit(2); }
  const home = path.resolve(flags.home.replace(/^~(?=\/)/, os.homedir()));
  if (home === os.homedir() || !path.basename(home).includes('lingyu-e2e')) { console.error('scratch-e2e: the home must be a scratch home (a folder named lingyu-e2e)'); process.exit(2); }
  return { port, home };
}

// ---- the engine ------------------------------------------------------------------------------
function engineOf(port, home) {
  const base = 'http://127.0.0.1:' + port;
  const sessionsDir = path.join(home, '.linggen', 'sessions');
  const skillDir = path.join(home, '.linggen', 'skills', 'lingyu');
  const root = path.join(home, 'work');
  const json = async (method, url, body) => {
    const res = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let parsed = text;
    try { parsed = JSON.parse(text); } catch { /* keep the text */ }
    if (!res.ok) throw new Error(method + ' ' + url + ' -> ' + res.status + ' ' + text.slice(0, 300));
    return parsed;
  };
  return {
    base, skillDir, root,
    health: () => json('GET', '/api/health'),
    skills: () => json('GET', '/api/skills'),
    createSession: title => json('POST', '/api/sessions', { title, skill: 'lingyu', params: { save: SAVE } }),
    running: sid => json('GET', '/api/sessions/running?session_id=' + encodeURIComponent(sid)),
    pending: () => json('GET', '/api/pending-ask-user'),
    chat: (sid, message) => json('POST', '/api/chat', { project_root: root, agent_id: 'ling', message, session_id: sid, skill_name: 'lingyu', followups: false }),
    // The page door: the same command a model's call runs. Returns the door's one JSON line, parsed.
    async door(sid, tool, args) {
      const out = await json('POST', '/api/skills/lingyu/tools/' + tool + '?session=' + encodeURIComponent(sid), args || {});
      let reply = null;
      try { reply = JSON.parse(String(out.stdout).trim().split('\n').pop()); } catch { /* not JSON */ }
      return { reply, raw: out };
    },
    rowsOf(sid) {
      let text = '';
      try { text = fs.readFileSync(path.join(sessionsDir, sid, 'messages.jsonl'), 'utf8'); } catch { return []; }
      return text.split('\n').filter(l => l.trim()).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
    },
    messagesFile: sid => path.join(sessionsDir, sid, 'messages.jsonl'),
  };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- rows -> what she said and did --------------------------------------------------------------
const isToolCall = r => r.is_observation === true && r.from_id === 'ling' && /^\{"type":"tool"/.test(String(r.content));
const isToolResult = r => r.is_observation === true && r.from_id === 'system' && /^Tool \w+:/.test(String(r.content));
const isSaid = r => r.is_observation !== true && r.from_id === 'ling' && String(r.content).trim().length > 0;

// The part of a tool call row that matters: name and args, whole.
function callOf(r) {
  try { const c = JSON.parse(r.content); return { tool: c.tool, args: c.args }; } catch { return { tool: '?', args: r.content }; }
}

// ---- one turn ----------------------------------------------------------------------------------
// Send `message`, wait until the session is quiet, return the rows the turn added and how long it took.
async function turn(engine, sid, message, label, log) {
  const before = engine.rowsOf(sid).length;
  const started = Date.now();
  const sent = await engine.chat(sid, message);
  if (sent.status && !['started', 'queued'].includes(sent.status)) log.note('the engine answered the send with status ' + sent.status);
  let quiet = 0;
  for (;;) {
    await sleep(POLL_MS);
    const [running, pending] = await Promise.all([engine.running(sid), engine.pending().catch(() => [])]);
    const asks = (Array.isArray(pending) ? pending : []).filter(q => q.session_id === sid);
    if (asks.length) { log.prompts.push({ label, asks }); throw new Error('a question is waiting in the session (permission or AskUser): ' + JSON.stringify(asks).slice(0, 400)); }
    const grown = engine.rowsOf(sid).length > before;
    quiet = running.turn ? 0 : quiet + 1;
    if (grown && quiet >= 2) break;
    if (Date.now() - started > TURN_LIMIT_MS) throw new Error('the turn "' + label + '" did not end within ' + TURN_LIMIT_MS / 60000 + ' minutes');
  }
  const rows = engine.rowsOf(sid).slice(before);
  return { rows, seconds: Math.round((Date.now() - started) / 1000) };
}

// ---- the transcript ----------------------------------------------------------------------------
function makeLog(title) {
  const lines = ['# ' + title, ''];
  const turns = [];
  const log = {
    prompts: [],
    turns,
    note: text => lines.push('> ' + text, ''),
    heading: text => lines.push('## ' + text, ''),
    block: (label, text) => lines.push('**' + label + '**', '', '```', String(text), '```', ''),
    say: text => lines.push(text, ''),
    turn(label, sent, result) {
      turns.push({ label, seconds: result.seconds });
      lines.push('### ' + label + ' (' + result.seconds + ' s)', '', '**Student / page:** ' + sent, '');
      for (const r of result.rows) {
        if (isToolCall(r)) {
          const c = callOf(r);
          lines.push('**Ling calls `' + c.tool + '`** with args:', '', '```json', JSON.stringify(c.args, null, 2), '```', '');
        } else if (isToolResult(r)) {
          const text = String(r.content);
          const shown = text.length > SHOW_RESULT_CHARS ? text.slice(0, SHOW_RESULT_CHARS) + '\n… [' + text.length + ' chars in all; the whole row is in the .messages.jsonl beside this file]' : text;
          lines.push('**Result:**', '', '```', shown, '```', '');
        } else if (isSaid(r)) {
          lines.push('**Ling says:**', '', String(r.content).split('\n').map(l => '> ' + l).join('\n'), '');
        }
      }
    },
    text: () => lines.join('\n'),
  };
  return log;
}

const json = x => JSON.stringify(x, null, 2);

// ---- the lesson --------------------------------------------------------------------------------
async function lesson(engine, flags, outFile) {
  const fixture = JSON.parse(fs.readFileSync(path.join(here, '..', 'core', 'fixtures', 'sessions', flags.fixture + '.json'), 'utf8'));
  const studentLines = fixture.lines.filter(l => l.who === 'student').map(l => l.text);
  const log = makeLog('Lingyu first lesson on a scratch engine: ' + flags.fixture + ' ' + flags.run);
  const report = { fixture: flags.fixture, run: flags.run, started: new Date().toISOString(), checks: {} };
  const views = [];
  const save = () => {
    fs.writeFileSync(outFile + '.md', log.text() + '\n');
    fs.writeFileSync(outFile + '.views.json', json(views) + '\n');
    fs.writeFileSync(outFile + '.report.json', json(report) + '\n');
  };

  report.engine = await engine.health();
  const apps = await engine.skills();
  report.appListed = JSON.stringify(apps).includes('"lingyu"');
  log.note('Engine ' + JSON.stringify(report.engine) + '; the app is ' + (report.appListed ? '' : 'NOT ') + 'in /api/skills.');
  fs.rmSync(path.join(engine.skillDir, 'data', 'saves', SAVE), { recursive: true, force: true }); // a rerun is a first meeting again

  const created = await engine.createSession('lingyu e2e ' + flags.fixture + ' ' + flags.run);
  const sid = created.id;
  report.session = sid;
  const meta = fs.readFileSync(path.join(path.dirname(engine.messagesFile(sid)), 'session.yaml'), 'utf8');
  report.sessionBound = /^skill: lingyu$/m.test(meta) && /save: e2e/.test(meta);
  log.note('Session ' + sid + ' bound: ' + report.sessionBound + ' (skill lingyu, save e2e).');

  const view = async label => { const { reply } = await engine.door(sid, 'View', {}); views.push({ label, view: reply }); return reply; };
  const door = async (tool, args) => { const { reply } = await engine.door(sid, tool, args); log.block('Page door ' + tool + ' ' + JSON.stringify(args), json(reply)); return reply; };

  await view('before Begin');
  const begin = await door('Begin', { language: fixture.language, scene: 'first_meeting', talk_session: sid });
  report.begin = begin;
  if (!begin || !begin.ok) { log.note('Begin was refused; stopping.'); save(); return report; }

  log.heading('The talk');
  const speak = async (label, text) => {
    const result = await turn(engine, sid, text, label, log);
    log.turn(label, text, result);
    save();
    return result;
  };
  await speak('Turn 0: [start]', '[HIDDEN] [start]');
  let n = 0;
  for (const line of studentLines) {
    n += 1;
    await speak('Turn ' + n + ': student line ' + n, line);
  }

  log.heading('End, then the after-class review');
  const end = await door('End', { talk: begin.talk.id });
  report.end = end;
  await view('after End');
  if (!end || !end.ok) { log.note('End was refused; stopping.'); save(); return report; }
  await speak('After-class review', '[HIDDEN] [after-class]');
  const judged = await view('after the review');
  report.afterReview = { stage: judged.stage, unanalysed: judged.unanalysed, finding: judged.last_finding ? judged.last_finding.id : null };

  log.heading('The plan');
  const answer = 'Yes, that sounds right to me. I can give about twenty minutes a day, and I like to talk.';
  await speak('Plan step 1: the student answers the judgement', answer);
  let seen = await view('after the student answered the judgement');
  if (!seen.proposal) {
    await speak('Plan step 2: the student asks for the plan', 'Please suggest a plan for me.');
    seen = await view('after the student asked for the plan');
  }
  report.proposal = seen.proposal;
  if (seen.proposal) {
    const agreed = await door('Agree', { plan: seen.proposal.id });
    report.agree = agreed;
    const after = await view('after Agree');
    report.today = after.today;
    report.plan = after.plan;
  } else {
    log.note('No plan was proposed, so nothing was agreed.');
  }
  report.turns = log.turns;
  report.prompts = log.prompts;
  report.finished = new Date().toISOString();
  fs.copyFileSync(engine.messagesFile(sid), outFile + '.messages.jsonl');
  save();
  return report;
}

async function main() {
  const flags = { fixture: 'en-intro', run: 'run1', out: path.join(os.homedir(), '.cache', 'linggen-tasks', 'teacher', 'e2e'), ...flagsOf(process.argv.slice(2)) };
  const { port, home } = guard(flags);
  const engine = engineOf(port, home);
  fs.mkdirSync(flags.out, { recursive: true });
  const outFile = path.join(flags.out, flags.fixture + '-' + flags.run);
  try {
    const report = await lesson(engine, flags, outFile);
    console.log(json({ done: true, ...report, views: undefined }));
  } catch (e) {
    console.error('scratch-e2e stopped: ' + (e && e.message));
    fs.appendFileSync(outFile + '.md', '\n> STOPPED: ' + (e && e.message) + '\n');
    try { const sid = fs.readdirSync(path.join(home, '.linggen', 'sessions')).sort().pop(); if (sid) fs.copyFileSync(engine.messagesFile(sid), outFile + '.messages.jsonl'); } catch { /* none */ }
    process.exit(1);
  }
}

main();
