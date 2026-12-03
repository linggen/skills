// world.mjs — the Mac the account walk runs on: a scratch home with the real apps installed from this
// checkout, a real engine started on it, a made-up linggen.dev and a made-up model on loopback, and the
// accounts that use it. Nothing here touches the real home, a real port, the network or a model.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const REAL_PORTS = [9527, 9528, 9898, 9888];
const DEAD = 'http://127.0.0.1:9';
/// The accounts of the walk. `u-home` is the first this Mac signs in to, so it is the home account.
export const HOME = 'u-home', SECOND = 'u-second', FRIEND = 'u-friend';
/// The words each account's own data holds: none of them may ever be read by another account.
export const MARK = { [HOME]: 'HOMEMARK', [SECOND]: 'SECONDMARK', [FRIEND]: 'FRIENDMARK' };
const PHONE_TOKEN = 'tok-walk-friend-phone';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 16);

async function freePort() {
  for (;;) {
    const port = await new Promise((resolve) => {
      const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
    });
    if (!REAL_PORTS.includes(port)) return port;
  }
}

/// This machine's own address on its network: a request to it comes from off this Mac, as a phone's does.
function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) return a.address;
  }
  throw new Error('this machine has no network address: the phone\'s way in cannot be walked');
}

// ---- files -----------------------------------------------------------------------------------

export function* walk(dir) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

/// Every file under the places given, by path, with a hash of its bytes (its size alone for a big shipped one).
function fingerprint(places) {
  const out = new Map();
  for (const { dir, keep = () => true } of places) {
    for (const file of walk(dir)) {
      if (!keep(file)) continue;
      const st = fs.statSync(file);
      out.set(file, `${st.size}:${st.size > 2_000_000 ? st.mtimeMs : sha(fs.readFileSync(file))}`);
    }
  }
  return out;
}

/// Wait until nothing in the home account's places moves any more: a listing starts the app's own work in the background.
export async function settled(world) {
  let was = homePlaces(world);
  for (let quiet = 0; quiet < 4;) {
    await sleep(500);
    const now = homePlaces(world);
    quiet = changes(was, now).length ? 0 : quiet + 1;
    was = now;
  }
}

export function changes(before, after) {
  const out = [];
  for (const [f, h] of after) if (!before.has(f)) out.push(`+ ${f}`); else if (before.get(f) !== h) out.push(`~ ${f}`);
  for (const f of before.keys()) if (!after.has(f)) out.push(`- ${f}`);
  return out.sort();
}

// ---- the made-up linggen.dev and model -------------------------------------------------------

const listen = (handler) => new Promise((resolve) => {
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => handler(req, res, Buffer.concat(chunks).toString('utf8')));
  }).listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
});

/// Keeps a save per sign-in, as the real one does (a write lands only on the version it read); nothing else is there.
async function makeSite() {
  const saves = new Map(), asked = [];
  const { server, url } = await listen((req, res, body) => {
    const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    const at = new URL(req.url, 'http://site').pathname;
    asked.push({ method: req.method, path: at, token, body });
    const answer = (status, doc) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(doc)); };
    if (!at.startsWith('/api/saves/')) return answer(404, { error: 'nothing here' });
    const key = `${token} ${at}`;
    const kept = saves.get(key) ?? { version: 0, body: null };
    if (req.method === 'GET') return answer(200, kept);
    const sent = JSON.parse(body || '{}');
    if (sent.version !== kept.version) return answer(409, { version: kept.version });
    saves.set(key, { version: kept.version + 1, body: sent.body });
    return answer(200, { version: kept.version + 1 });
  });
  return { url, saves, asked, close: () => server.close() };
}

/// A chat-completions model that says what `next` holds, in order: `{ tool, args }` or `{ text }`.
async function makeModel() {
  const next = [], heard = [];
  const { server, url } = await listen((req, res, body) => {
    heard.push(body);
    const say = next.shift() ?? { text: 'Done.' };
    const delta = say.tool
      ? { role: 'assistant', tool_calls: [{ index: 0, id: `call-${heard.length}`, type: 'function', function: { name: say.tool, arguments: JSON.stringify(say.args ?? {}) } }] }
      : { role: 'assistant', content: say.text };
    const chunk = (d, finish) => `data: ${JSON.stringify({ id: 'c', object: 'chat.completion.chunk', created: 1, model: 'fake-1', choices: [{ index: 0, delta: d, finish_reason: finish }] })}\n\n`;
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.end(chunk(delta, null) + chunk({}, say.tool ? 'tool_calls' : 'stop') + 'data: [DONE]\n\n');
  });
  return { url, next, heard, close: () => server.close() };
}

// ---- the world -------------------------------------------------------------------------------

const SKIPPED = /(^|\/)(node_modules|tests|tools|doc)(\/|$)/;

/// One app installed from this checkout's working tree, as the installers lay it out; `data: per-account` added
/// to the copy of an app in `declare` (to walk an app before its SKILL.md says so).
function install(repo, skills, app, declare) {
  const ls = spawnSync('git', ['-C', repo, 'ls-files', '-z', '-co', '--exclude-standard', '--', app], { encoding: 'utf8', maxBuffer: 64 << 20 });
  for (const rel of ls.stdout.split('\0')) {
    if (!rel || SKIPPED.test(rel.slice(app.length)) || !fs.existsSync(path.join(repo, rel))) continue;
    const to = path.join(skills, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(repo, rel), to, fs.constants.COPYFILE_FICLONE);
  }
  const md = path.join(skills, app, 'SKILL.md');
  const text = fs.readFileSync(md, 'utf8');
  if (declare.includes(app) && !/^data:/m.test(text)) fs.writeFileSync(md, text.replace(`\nname: ${app}\n`, `\nname: ${app}\ndata: per-account\n`));
  return /^data: per-account$/m.test(fs.readFileSync(md, 'utf8'));
}

const CONFIG = (port, model) => `[server]
url = "127.0.0.1:${port}"
[agent]
max_iters = 8
suggest_followups = false
daily_session = false
[routing]
default_models = ["fake"]
model_fallback = false
[pet]
enabled = false
muted = true
[[models]]
id = "fake"
provider = "openai"
url = "${model}/v1"
model = "fake-1"
api_key = "test-not-a-key"
context_window = 64000
supports_tools = true
`;

export async function makeWorld({ ling, repo, apps, declare = [], patch = null }) {
  // Never /tmp: the engine treats it as scratch anyone may write. Under the folder every scratch engine uses.
  const base = path.join(os.homedir(), '.cache', 'linggen-test-home');
  fs.mkdirSync(base, { recursive: true });
  const root = fs.mkdtempSync(path.join(base, 'account-walk-'));
  const home = path.join(root, 'home'), linggen = path.join(home, '.linggen'), skills = path.join(linggen, 'skills');
  const tmp = path.join(root, 'tmp');
  for (const d of [skills, path.join(linggen, 'config'), path.join(home, 'work'), path.join(home, 'Music'), tmp]) fs.mkdirSync(d, { recursive: true });

  const declared = Object.fromEntries(apps.map((app) => [app, install(repo, skills, app, declare)]));
  patch?.(skills);
  const site = await makeSite(), model = await makeModel(), port = await freePort();
  const configFile = path.join(linggen, 'config', 'linggen.runtime.toml');
  fs.writeFileSync(configFile, CONFIG(port, model.url));
  // The friend's phone: paired, its account vouched for by the relay, raised to edit so that no refusal is its level's.
  fs.writeFileSync(path.join(linggen, 'paired-devices.json'), JSON.stringify([{
    id: 'phone-friend', name: 'phone-friend', secret: PHONE_TOKEN, created_at: 0, kind: 'phone', contract: 2,
    account: { id: FRIEND, name: FRIEND }, verified_account: FRIEND,
  }]));
  fs.writeFileSync(path.join(linggen, 'people.json'), JSON.stringify({ version: 1, owner: { mine_only: [] }, people: { [FRIEND]: { level: 'edit', models: ['fake'] } } }));

  const env = {
    HOME: home, LINGGEN_HOME: linggen, LINGGEN_DATA_DIR: linggen, LINGGEN_CONFIG: configFile, TMPDIR: tmp,
    XDG_CONFIG_HOME: path.join(root, 'xdg/config'), XDG_DATA_HOME: path.join(root, 'xdg/data'),
    XDG_CACHE_HOME: path.join(root, 'xdg/cache'), XDG_STATE_HOME: path.join(root, 'xdg/state'),
    // node first: the apps' run-js.sh and their `node …` commands take it from here.
    PATH: `${path.dirname(process.execPath)}:/usr/bin:/bin:/usr/sbin:/sbin`,
    LANG: 'en_US.UTF-8', TZ: 'UTC', SHELL: '/bin/sh',
    // The apps' own scripts speak to the engine at this port, or at the real one when it is not told.
    LINGGEN_PORT: String(port), LINGGEN_SITE_URL: site.url,
    LINGGEN_NO_TELEMETRY: '1', LING_MEM_NO_TELEMETRY: '1', LINGGEN_NO_BONJOUR: '1', HF_HUB_OFFLINE: '1', NO_COLOR: '1',
    LINGGEN_MACHINE_DISK_GB: '500/1000', LINGGEN_HEARING_HELPER: '/nonexistent/ling-hear',
    // No download and no lookup: every way out is a closed port, and DJ's worker never starts.
    DJ_NO_WORKER: '1', DJ_FAKE_FETCH: '1', DJ_CHASE_PAUSE_MS: '0', DJ_MAC_PLAY_WAIT_MS: '1500',
    ...Object.fromEntries(['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy'].map((k) => [k, DEAD])),
    NO_PROXY: '127.0.0.1,localhost,::1', no_proxy: '127.0.0.1,localhost,::1',
  };

  // The installers run each app's install script once, for the Mac.
  for (const app of apps) {
    if (!fs.existsSync(path.join(skills, app, 'install.sh'))) continue;
    const r = spawnSync('bash', [path.join(skills, app, 'install.sh')], { env: { ...env, SKILL_DIR: path.join(skills, app) }, cwd: path.join(skills, app), encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`${app}/install.sh: ${r.stderr}`);
  }

  const log = path.join(root, 'engine.log');
  const out = fs.openSync(log, 'a');
  const engine = spawn(ling, ['--web', '--port', String(port), '--host', '0.0.0.0', '--root', path.join(home, 'work')], { env, cwd: path.join(home, 'work'), stdio: ['ignore', out, out] });
  let gone = null;
  engine.on('exit', (code, signal) => { gone = `exit ${code ?? signal}`; });

  const world = {
    root, home, linggen, skills, port, site, model, env, engine, declared, log,
    base: `http://127.0.0.1:${port}`, lan: `http://${lanAddress()}:${port}`,
    accountRoot: (who) => path.join(linggen, 'accounts', who),
    homeData: (app) => path.join(skills, app, 'data'),
    async stop() {
      if (!gone) engine.kill('SIGTERM');
      for (let i = 0; !gone && i < 50; i++) await sleep(100);
      if (!gone) engine.kill('SIGKILL');
      site.close(); model.close();
    },
    remove: () => fs.rmSync(root, { recursive: true, force: true }),
  };
  const deadline = Date.now() + 60_000;
  for (;;) {
    if (gone) throw new Error(`the engine did not start (${gone}): ${fs.readFileSync(log, 'utf8').slice(-2000)}`);
    const ok = await fetch(`${world.base}/api/health`).then((r) => r.ok, () => false);
    if (ok) break;
    if (Date.now() > deadline) throw new Error('the engine did not answer in a minute');
    await sleep(200);
  }
  return world;
}

/// Sign this Mac in to `who`, as the engine keeps it.
export function signIn(world, who) {
  fs.writeFileSync(path.join(world.linggen, 'account.toml'), `api_token = "tok-${who}"\nuser_id = "${who}"\nuser_name = "${who}"\n`);
}

/// Every file the engine process has open, and the ports it listens on (lsof): where it really works.
export function openPlaces(world) {
  const r = spawnSync('/usr/sbin/lsof', ['-nP', '-p', String(world.engine.pid), '-Fnt'], { encoding: 'utf8' });
  const files = [], listens = [];
  let type = '';
  for (const line of r.stdout.split('\n')) {
    if (line[0] === 't') type = line.slice(1);
    if (line[0] !== 'n') continue;
    const name = line.slice(1);
    if (name.startsWith('/')) files.push(name);
    else if (/^IPv/.test(type) && !name.includes('->') && /:\d+$/.test(name)) listens.push(name);
  }
  return { files, listens };
}

// ---- the home account's places ---------------------------------------------------------------

/// What another account may never change: every installed app's folder (its shipped files too: nothing new may
/// appear there), the music library, the photos, and the home account's part of the engine's own stores. The engine's own
/// setup quests (`quests/linggen.json`) are kept on its own clock and left out.
export function homePlaces(world) {
  const at = (...p) => path.join(world.linggen, ...p);
  return fingerprint([
    { dir: world.skills, keep: (f) => !f.endsWith('.lock') },
    { dir: path.join(world.home, 'Music') },
    { dir: path.join(world.home, 'Pictures') },
    { dir: at('quests'), keep: (f) => path.basename(f) !== 'linggen.json' },
    { dir: at('sync') },
    { dir: at('facts') },
    { dir: at('activity'), keep: (f) => f.endsWith('.jsonl') },
    { dir: at('topics', 'dj') }, { dir: at('topics', 'tasks') },
  ]);
}

// ---- someone using it ------------------------------------------------------------------------

/// One account's way in: this Mac's own (`mac`), or a paired phone over the LAN. Every answer is read for another
/// account's words.
export function person(world, who, { phone = false } = {}) {
  const base = phone ? world.lan : world.base;
  const headers = phone ? { 'x-linggen-device': PHONE_TOKEN } : {};
  const others = Object.entries(MARK).filter(([id]) => id !== who).map(([, words]) => words);
  const clean = (text, what) => {
    for (const words of others) if (text.includes(words)) throw new Error(`${who} reads ${words} in ${what}: ${text.slice(Math.max(0, text.indexOf(words) - 120), text.indexOf(words) + 80)}`);
  };
  const me = {
    who, phone, mark: MARK[who], clean,
    async call(method, url, body) {
      const res = await fetch(base + url, { method, headers: { ...headers, ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await res.text();
      // An answer may say back the address it was asked; what is read is the rest.
      const asked = decodeURIComponent(url.replace(/^\/apps\/[^/]+\//, '').split('?')[0]);
      clean(text.replaceAll(asked, ''), `${method} ${url}`);
      let json = null;
      try { json = JSON.parse(text); } catch { /* not JSON */ }
      return { status: res.status, text, json };
    },
    get: (url) => me.call('GET', url),
    /// A declared tool through the page's door: its output as text, and its last line parsed.
    async tool(app, tool, args = {}, { session = null } = {}) {
      const r = await me.call('POST', `/api/skills/${app}/tools/${tool}${session ? `?session=${encodeURIComponent(session)}` : ''}`, args);
      const stdout = r.json?.stdout ?? '';
      let last = null;
      try { last = JSON.parse(stdout.trim().split('\n').pop()); } catch { /* not JSON */ }
      return { ...r, exit: r.json?.exit_code, stdout, stderr: r.json?.stderr ?? '', last };
    },
    /// The app's own page code, run as the page opened in the Linggen window: `code` is a module body that imports the
    /// installed app's scripts as `@/…`, with the engine behind its relative addresses. Its last line is the answer.
    page(app, code, extra = {}) {
      const prelude = `
        const base = ${JSON.stringify(world.base)}, real = globalThis.fetch;
        globalThis.fetch = (url, init) => real(String(url).startsWith('/') ? base + url : url, init);
        const kept = new Map(${JSON.stringify(Object.entries(extra.storage ?? {}))});
        Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { get length() { return kept.size; }, key: (i) => [...kept.keys()][i] ?? null,
          getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)), removeItem: (k) => void kept.delete(k) } });
        globalThis.reloads = 0;
        globalThis.location = { search: '', href: base + '/apps/${app}/scripts/index.html', reload: () => { globalThis.reloads += 1; } };
        globalThis.storageNow = () => Object.fromEntries(kept);
        const say = (v) => console.log(JSON.stringify(v));\n`;
      const scripts = `file://${path.join(world.skills, app, 'scripts')}/`;
      const file = path.join(world.root, 'tmp', `page-${app}-${process.hrtime.bigint()}.mjs`);
      fs.writeFileSync(file, prelude + code.replaceAll("'@/", `'${scripts}`));
      const r = spawnSyncLive(file, world.env);
      return r.then(({ status, stdout, stderr }) => {
        fs.rmSync(file, { force: true });
        clean(stdout, `${app}'s page`);
        if (status !== 0) throw new Error(`${app}'s page as ${who}: ${stderr.slice(0, 1500)}`);
        return JSON.parse(stdout.trim().split('\n').pop());
      });
    },
    async session(app, params) {
      const r = await me.call('POST', '/api/sessions', { title: `${app} walk`, skill: app, ...(params ? { params } : {}) });
      if (!r.json?.id) throw new Error(`${who}: no session of ${app}: ${r.status} ${r.text}`);
      return r.json.id;
    },
    /// One turn of a chat whose model says `script`; what the model was told after each step.
    async turn(app, session, message, script) {
      world.model.next.length = 0;
      world.model.next.push(...script);
      const from = world.model.heard.length;
      const r = await me.call('POST', '/api/chat', { session_id: session, project_root: path.join(world.home, 'work'), message, skill_name: app });
      if (r.status !== 200) return { ...r, heard: [] };
      // The fake model has said every step, and the run is over.
      const deadline = Date.now() + 30_000;
      while (Date.now() < deadline) {
        await sleep(200);
        const running = await fetch(`${world.base}/api/sessions/running`).then((x) => x.text()).catch(() => '');
        if (!world.model.next.length && !running.includes(session)) break;
      }
      await sleep(300);
      return { ...r, heard: world.model.heard.slice(from), unsaid: world.model.next.length };
    },
  };
  return me;
}

/// A script in its own process, without blocking this one: the made-up site and model answer from here.
function spawnSyncLive(file, env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [file], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}
