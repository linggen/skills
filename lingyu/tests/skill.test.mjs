// SKILL.md is held to the door: the tools it declares are exactly the verbs of scripts/apply.mjs,
// every command runs door.mjs, and what the model may use is her own tools and nothing else.
// (The repo's own tests/frontmatter.test.mjs holds the file to the engine's shape.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VERBS } from '../scripts/apply.mjs';
import { readText, readJson, here } from './support.mjs';

const md = readText('../SKILL.md');
const front = md.split('\n').slice(1, md.split('\n').indexOf('---', 1));
const scalar = key => { const l = front.find(x => x.startsWith(key + ':')); return l ? l.slice(key.length + 1).trim() : null; };

// The `tools:` block: { name, page_only, tier, cmd, args: {name: required} }.
function toolsOf() {
  const tools = [];
  let tool = null;
  let inArgs = false;
  let arg = null;
  for (const line of front.slice(front.indexOf('tools:') + 1)) {
    const opens = /^ {2}- name: (\S+)$/.exec(line);
    if (opens) { tool = { name: opens[1], page_only: false, args: {} }; tools.push(tool); inArgs = false; continue; }
    if (!tool) continue;
    const key = /^ {4}([a-z_]+):\s*(.*)$/.exec(line);
    if (key) {
      inArgs = key[1] === 'args';
      if (key[1] === 'page_only') tool.page_only = key[2] === 'true';
      if (key[1] === 'tier') tool.tier = key[2];
      if (key[1] === 'cmd') tool.cmd = key[2].replace(/^"|"$/g, '');
      continue;
    }
    const name = /^ {6}([a-z_]+):\s*$/.exec(line);
    if (inArgs && name) { arg = name[1]; tool.args[arg] = null; continue; }
    const req = /^ {8}required: (true|false)$/.exec(line);
    if (inArgs && arg && req) tool.args[arg] = req[1] === 'true';
  }
  return tools;
}
const tools = toolsOf();
const verbOf = tool => tool.name.toLowerCase();

test('the tools of SKILL.md are exactly the verbs of the door, one tool per verb', () => {
  assert.deepEqual(tools.map(verbOf).sort(), Object.keys(VERBS).sort());
  assert.equal(tools.length, 16);
  for (const tool of tools) assert.equal(tool.name, verbOf(tool)[0].toUpperCase() + verbOf(tool).slice(1), 'a tool is its verb with a capital');
});

test('page_only matches the table, and so do the tier and the arguments', () => {
  for (const tool of tools) {
    const spec = VERBS[verbOf(tool)];
    assert.equal(tool.page_only, spec.page, tool.name + ' page_only');
    assert.equal(tool.tier, spec.tier, tool.name + ' tier');
    assert.deepEqual(tool.args, spec.args, tool.name + ' args (name -> required)');
  }
});

test('every command runs door.mjs through run-js.sh with its own verb, its caller and every argument', () => {
  for (const tool of tools) {
    const verb = verbOf(tool);
    const want = 'bash $SKILL_DIR/scripts/run-js.sh $SKILL_DIR/scripts/door.mjs ' + verb + ' --for=' + (VERBS[verb].page ? 'page' : 'ling');
    assert.ok(tool.cmd.startsWith(want + ' '), tool.name + ' cmd: ' + tool.cmd);
    for (const arg of Object.keys(VERBS[verb].args)) assert.ok(tool.cmd.includes(' --' + arg + '={{' + arg + '}}'), tool.name + ' passes ' + arg);
    assert.ok(tool.cmd.endsWith(' --save={{session.save}}'), tool.name + ' carries the scratch save');
    // Nothing else rides along: the placeholders are the declared arguments, the flags are those and the two of the door.
    const placeholders = Array.from(tool.cmd.matchAll(/\{\{([a-z_.]+)\}\}/g)).map(m => m[1]).sort();
    assert.deepEqual(placeholders, Object.keys(VERBS[verb].args).concat('session.save').sort(), tool.name + ' placeholders');
    const flags = Array.from(tool.cmd.matchAll(/ --([a-z_]+)=/g)).map(m => m[1]).sort();
    assert.deepEqual(flags, Object.keys(VERBS[verb].args).concat('for', 'save').sort(), tool.name + ' flags');
    assert.ok(!/[;&|`]|\$\(/.test(tool.cmd.replace('$SKILL_DIR', '')), tool.name + ' cmd runs one program');
  }
});

// No MODEL retypes a student sentence: no tool a model may call has an argument for one. The one tool that carries a
// line is Heard, the page's (page_only), for a live talk: code handing over what a recogniser produced.
test('no tool of the model takes a student\'s sentence: no argument is named lines, text, said or quote; only the page\'s Heard carries a line', () => {
  for (const tool of tools.filter(t => !t.page_only)) for (const arg of Object.keys(tool.args)) assert.ok(!/^(lines?|text|said|quote|words|sentence)$/.test(arg), tool.name + ' has ' + arg);
  const carriers = tools.filter(t => Object.keys(t.args).some(a => /^(lines?|text|said|quote|words|sentence)$/.test(a))).map(t => t.name);
  assert.deepEqual(carriers, ['Heard'], 'a tool that carries a line is the page\'s Heard and no other');
  assert.equal(tools.find(t => t.name === 'Heard').page_only, true);
});

test('allowed-tools is never empty and is her own tools only', () => {
  const list = /^\[(.*)\]$/.exec(scalar('allowed-tools'));
  assert.ok(list, 'an inline list');
  const names = list[1].split(',').map(x => x.trim()).filter(Boolean);
  assert.ok(names.length > 0, 'an empty list would allow every tool');
  assert.deepEqual(names.slice().sort(), tools.filter(t => !t.page_only).map(t => t.name).sort(), 'exactly her own, non-page tools');
  for (const name of names) assert.ok(!/^(Bash|Write|Edit|Task|Read|NotebookEdit|WebFetch|WebSearch|AppTool|RunApp|PageUpdate)$/.test(name) && !name.startsWith('mcp__'), name);
});

test('the app is a place in the day like the others, its practice is kept out of the memory scan, and it is offered as an app (3.0)', () => {
  assert.equal(scalar('private-talk'), null, 'one Ling: what she has elsewhere she has here');
  assert.equal(scalar('memory-scan'), 'false', 'practice sentences are not facts about the person');
  assert.equal(scalar('data'), 'per-account');
  // NOT disable-model-invocation: the engine then registers none of the app's tools for its own model, so
  // Ling would have no Look (found on a scratch engine, 2026-11-22). cfo and lingjing leave it out too.
  assert.equal(scalar('disable-model-invocation'), null);
  assert.equal(scalar('queue'), 'after-turn');
  assert.ok(!/^\s+list:/m.test(front.join('\n')), 'no `list:` key: the app shows in the tab bar like the others (it was `list: false` while unfinished)');
  assert.ok(!/not finished|unfinished|not offered/i.test(scalar('description') + front.join('\n') + md.slice(md.indexOf('\n---', 4))), 'SKILL.md no longer says it is unfinished');
  // The page holds the microphone: without this the Mac shell grants it nothing (the chat frame cannot).
  assert.ok(front.includes('  allow: [microphone]'), 'the app declares allow: [microphone]');
  for (const key of ['cloud', 'sync', 'senses', 'members', 'world-line', 'memory-context', 'product', 'model']) assert.equal(scalar(key), null, key + ' is left out on purpose');
});

test('run-js.sh is there, runs, and answers in codes', () => {
  const run = spawnSync('bash', [fileURLToPath(here('../scripts/run-js.sh')), '-e', 'console.log(1)'], { encoding: 'utf8' });
  assert.equal(run.stdout.trim(), '1');
  assert.ok(/"why":"no_runtime"/.test(readText('../scripts/run-js.sh')));
});

test('the page code reaches the engine only through the chat bridge and this skill\'s tool door', () => {
  // page-account.js asks the engine one thing, whose data folder the page was opened for; the repo root's
  // tests/page-account.test.mjs holds what is in it.
  const files = readdirSync(here('../scripts/')).filter(f => /\.(js|html)$/.test(f) && f !== 'page-account.js');
  assert.ok(files.includes('index.html') && files.includes('lingyu.js'));
  for (const file of files) {
    const text = readText('../scripts/' + file);
    // mic.js forwards the page's `fetch` to the two shared files that talk to the engine's hearing and voice; it names no route.
    // live.js (a live talk) asks the engine's three live addresses, named once in its ROUTES, and opens the one socket.
    // door.js makes ONE read that is not a tool: the language Linggen is set to (the page speaks it; `?lang=` still wins).
    const LANGUAGE_READ = /^'\/api\/user\/language', \{ cache: 'no-store' \}$/;
    for (const m of text.matchAll(/fetch\(\s*([^)]*)\)/g)) {
      if (file === 'mic.js') assert.equal(m[1], 'url, init', 'mic.js fetches ' + m[1]);
      else if (file === 'live.js') assert.ok(['url, init', 'route, init'].includes(m[1]), 'live.js fetches ' + m[1]);
      else if (file === 'door.js' && LANGUAGE_READ.test(m[1])) continue;
      else assert.match(m[1], /^['"`]\/api\/skills\/lingyu\/tools\//, file + ' fetches ' + m[1]);
    }
    assert.equal((text.match(/\/api\/user\/language/g) || []).length, file === 'door.js' ? 1 : 0, file + ' and the language read');
    for (const m of text.matchAll(/['"`](\/(?:api|shared)\/[^'"`?#]*)/g)) {
      // api.js is the engine's own helper beside the chat bridge: it lists the app's chat sessions.
      assert.ok(m[1].startsWith('/api/skills/lingyu/tools/') || (file === 'door.js' && m[1] === '/api/user/language') || ['/shared/chat-bridge.js', '/shared/api.js', '/shared/app-mode.js'].includes(m[1]) || (file === 'mic.js' && ['/shared/hold-to-talk.js', '/shared/speak-aloud.js'].includes(m[1])) || (file === 'live.js' && ['/api/live', '/api/live/token', '/api/stt', '/shared/hold-to-talk.js'].includes(m[1])), file + ' reaches ' + m[1]);
    }
    // The voice service's socket is live.js's alone: one `new WebSocket`, at the address the engine gave.
    if (file === 'live.js') assert.deepEqual(text.match(/new WebSocket\([^)]*\)/g), ['new WebSocket(address)'], 'live.js opens one socket');
    assert.ok(!/XMLHttpRequest|sendBeacon|EventSource/.test(text) && (file === 'live.js' || !/WebSocket/.test(text)), file + ' has another way out');
    // The browser's storage is for the page's own UI preferences only: prefs.js, under one key.
    assert.equal(/localStorage/.test(text), file === 'prefs.js', file + (file === 'prefs.js' ? ' no longer keeps the preferences' : ' uses the browser storage'));
  }
});

test('the facts and scenes the door ships with are well formed', () => {
  const facts = readJson('../scripts/first-meeting.json').facts;
  assert.equal(new Set(facts.map(f => f.key)).size, facts.length);
  for (const f of facts) assert.match(f.key, /^[a-z][a-z0-9_]{0,63}$/);
  assert.ok(facts.some(f => f.key === 'native_language' && f.ask), 'the analysis needs the native language');
  const scenes = readJson('../scripts/scenes.json').scenes;
  assert.equal(new Set(scenes.map(s => s.id)).size, scenes.length);
  for (const s of scenes) {
    assert.match(s.id, /^[a-z][a-z0-9_]*$/);
    assert.deepEqual(s.languages.slice().sort(), ['en', 'zh']);
    assert.ok(s.label.en && s.label.zh, s.id + ' has both labels');
  }
  assert.ok(scenes.some(s => s.id === 'first_meeting' && s.chip === false));
  for (const area of ['daily_life', 'work', 'study']) assert.ok(scenes.some(s => s.id === area && s.chip), area);
});

// The student's own records survive an update: every file the door writes is under data/, which every installer of a skill
// keeps (tests/user-state.test.mjs holds the installers to tests/user-state-cases.json, `data/x.json` among the kept).
test('everything the student\'s records live in is under data/, for the student\'s own save and a scratch one', async () => {
  const { filesOf } = await import('../scripts/store.mjs');
  const dataDir = join(fileURLToPath(here('..')), 'data');
  for (const save of ['', 'scratch']) {
    for (const [name, file] of Object.entries(filesOf({}, save))) {
      const inside = file === dataDir || file.startsWith(dataDir + '/');
      assert.ok(inside, name + ' (' + save + ') is ' + file + ', outside data/: an update could lose it');
    }
  }
});
