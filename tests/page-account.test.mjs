// What every app that keeps its data per account shares, held together here:
//   - scripts/page-account.js (whose data a page holds) is one file, the same bytes in each app;
//   - scripts/mac-door.mjs (whether a command's loopback request is its own account's) likewise;
//   - a page of those apps reaches /api/bash through page-account.js and no other way, so every
//     command names its app and runs as the account the page was opened for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageAccount, settleStorage } from '../dj/scripts/page-account.js';
import { doorIsOurs } from '../dj/scripts/mac-door.mjs';
import { DECLARED } from './account-apps.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = DECLARED;
const DOORS = ['dj', 'health', 'lingjing'];
const text = (app, file) => readFileSync(join(repo, app, 'scripts', file), 'utf8');

test('the copies are one file', () => {
  for (const app of PAGES) assert.equal(text(app, 'page-account.js'), text('dj', 'page-account.js'), `${app}/scripts/page-account.js`);
  for (const app of DOORS) assert.equal(text(app, 'mac-door.mjs'), text('dj', 'mac-door.mjs'), `${app}/scripts/mac-door.mjs`);
});

function* files(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (e.name !== 'vendor') yield* files(join(dir, e.name)); }
    else if (/\.(m?js|html)$/.test(e.name)) yield join(dir, e.name);
  }
}

test('a page reaches /api/bash through page-account.js alone', () => {
  const found = [];
  for (const app of PAGES) {
    for (const file of files(join(repo, app, 'scripts'))) {
      if (/\/(page-account\.js|mac-door\.mjs)$/.test(file)) continue;
      const code = readFileSync(file, 'utf8').replace(/^\s*(\/\/|\*|<!--).*$/gm, '');
      if (/['"`]\/api\/bash/.test(code)) found.push(relative(repo, file));
    }
  }
  assert.deepEqual(found, [], 'send it with runBash of pageAccount(app)');
});

test('every /api/bash command of apple-shifu\'s pages names the app', () => {
  for (const file of files(join(repo, 'apple-shifu', 'scripts'))) {
    const code = readFileSync(file, 'utf8').replace(/^\s*(\/\/|\*|<!--).*$/gm, '');
    if (!/['"`]\/api\/bash/.test(code)) continue;
    assert.equal((code.match(/project_root: ['"]/g) ?? []).length, (code.match(/skill_name: ['"]apple-shifu['"]/g) ?? []).length, relative(repo, file));
  }
});

test('a command of these apps posts to the engine only after asking whose door it is', () => {
  const found = [];
  for (const app of PAGES) {
    for (const file of files(join(repo, app, 'scripts'))) {
      const code = readFileSync(file, 'utf8');
      if (/\/mac-door\.mjs$/.test(file) || !/127\.0\.0\.1/.test(code) || !/api\/(activity|topic\/publish|apps\/launch)/.test(code)) continue;
      if (!code.includes('doorIsOurs(')) found.push(relative(repo, file));
    }
  }
  assert.deepEqual(found, [], 'ask doorIsOurs first (mac-door.mjs)');
  for (const app of DOORS) assert.ok(existsSync(join(repo, app, 'scripts/mac-door.mjs')));
});

// ---- the behaviour ---------------------------------------------------------------------------

const memoryStore = (init = {}) => {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k),
    all: () => Object.fromEntries(m),
  };
};

/* An engine of one variable: the data folder of the account this Mac is signed in to now. */
function fakePage({ root, store = memoryStore() }) {
  const ran = [];
  const on = {};
  const page = {
    root, ran, reloads: 0, store, localStorage: store,
    location: { reload: () => { page.reloads += 1; } },
    addEventListener: (type, fn) => { on[type] = fn; },
    focus: () => on.focus?.(),
    fetch: async (url, init) => {
      const { command, skill_name } = JSON.parse(init.body);
      assert.equal(url, '/api/bash');
      assert.equal(skill_name, 'dj');
      const answer = (o) => ({ ok: true, json: async () => ({ exit_code: 0, stdout: '', stderr: '', ...o }) });
      if (command === 'printf %s "$LINGGEN_APP_DATA"') return answer({ stdout: page.root });
      const [guard, ...rest] = command.split('\n');
      if (guard !== `[ "$LINGGEN_APP_DATA" = '${page.root}' ] || exit 97`) return answer({ exit_code: 97 });
      ran.push(rest.join('\n'));
      return answer({ stdout: 'out' });
    },
  };
  return page;
}

const OTHER = '/h/.linggen/accounts/u-b/apps/dj/data';
const HOME = '/h/.linggen/skills/dj/data';

test('a command runs for the account the page was opened for, and no other', async () => {
  const page = fakePage({ root: HOME });
  const { runBash } = pageAccount('dj', page);
  assert.equal(await runBash(' echo hi\n'), 'out');
  assert.deepEqual(page.ran, ['echo hi']);
  page.root = OTHER; // this Mac signs in to another account, the page still open
  await assert.rejects(runBash('echo mine > "$LINGGEN_APP_DATA/x"'), /another account/);
  assert.deepEqual(page.ran, ['echo hi'], 'nothing more ran');
  assert.equal(page.reloads, 1, 'the page starts again');
  await assert.rejects(runBash('echo again'));
  assert.equal(page.reloads, 1, 'once');
});

test('the window coming back to the front looks again', async () => {
  const page = fakePage({ root: HOME });
  const { runBash } = pageAccount('dj', page);
  await runBash('true');
  await page.focus();
  assert.equal(page.reloads, 0);
  page.root = OTHER;
  await page.focus();
  assert.equal(page.reloads, 1);
});

test('an engine that names no folder: the commands run as they did', async () => {
  const page = fakePage({ root: '', store: memoryStore({ 'dj:ui': '1' }) });
  assert.equal(await pageAccount('dj', page).runBash('echo hi'), 'out');
  assert.deepEqual([page.reloads, page.store.all()], [0, { 'dj:ui': '1' }]);
});

test('what the app keeps in the browser is kept apart by account', async () => {
  const mine = { 'dj:ui': 'A-UI', 'dj.lastSet': 'A-SET', 'cfo:ui': 'CFO' };
  const store = memoryStore(mine);
  assert.equal(settleStorage('dj', HOME, store), false, 'the first account to open it keeps what was there');
  assert.deepEqual(store.all(), mine);
  assert.equal(settleStorage('dj', OTHER, store), true);
  assert.deepEqual([store.getItem('dj:ui'), store.getItem('dj.lastSet'), store.getItem('cfo:ui')], [null, null, 'CFO']);
  store.setItem('dj:ui', 'B-UI');
  assert.equal(settleStorage('dj', OTHER, store), false);
  assert.equal(settleStorage('dj', HOME, store), true);
  assert.deepEqual([store.getItem('dj:ui'), store.getItem('dj.lastSet')], ['A-UI', 'A-SET']);
  assert.equal(settleStorage('dj', OTHER, store), true);
  assert.deepEqual([store.getItem('dj:ui'), store.getItem('dj.lastSet')], ['B-UI', null]);
  // the page that finds another account's storage starts again, on its own
  const page = fakePage({ root: HOME, store });
  await pageAccount('dj', page).opened();
  assert.deepEqual([page.reloads, store.getItem('dj.lastSet')], [1, 'A-SET']);
});

test('a page that may not run a command (a phone\'s) is not held up', async () => {
  const page = { fetch: async () => ({ ok: false, status: 403 }), localStorage: memoryStore() };
  await pageAccount('lingjing', page).settled();
});

test('the door on loopback is ours only when it serves our own data folder', async () => {
  const engine = (stdout, ok = true) => async () => ({ ok, json: async () => ({ stdout }) });
  const env = { LINGGEN_APP_DATA: '/a/data' };
  assert.equal(await doorIsOurs('dj', { env, fetchFn: engine('/a/data') }), true);
  assert.equal(await doorIsOurs('dj', { env, fetchFn: engine('/b/data') }), false);
  assert.equal(await doorIsOurs('dj', { env, fetchFn: engine('/a/data', false) }), false);
  assert.equal(await doorIsOurs('dj', { env, fetchFn: async () => { throw new Error('down'); } }), false);
  assert.equal(await doorIsOurs('dj', { env: {}, fetchFn: () => { throw new Error('not asked'); } }), true);
});
