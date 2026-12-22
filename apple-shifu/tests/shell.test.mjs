// The one shell client (shifu-io.js) and what the pages make of a command that
// did not finish. The engine kills a command at 30 s unless the call asks for
// longer, and answers `exit_code: -1` with nothing on stdout — which must never
// read as "nothing there". Run: node --test tests/*.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const asked = [];
let answer = () => ({});
globalThis.fetch = async (path, init) => {
  const body = JSON.parse(init.body);
  asked.push({ path, body, headers: init.headers });
  return { ok: true, status: 200, json: async () => ({ exit_code: 0, stdout: '', stderr: '', ...answer(body.command) }) };
};
beforeEach(() => { asked.length = 0; answer = () => ({}); });

const { bash, whyFailed, writeLines, writeJsonFile, LONG_MS } = await import('../scripts/shifu-io.js');
const { sameContent } = await import('../scripts/duplicates.js');
const { runDeepFileScan } = await import('../scripts/scan.js');
const TIMED_OUT = { exit_code: -1, stdout: '', stderr: 'Command timed out' };

test('a call tells its time to the engine and to the channel', async () => {
  await bash('du -sk x', { timeoutMs: 240_000 });
  await bash('uptime');
  assert.deepEqual(asked.map((a) => a.body.timeout_ms), [240_000, 30_000]);
  assert.deepEqual(asked.map((a) => a.headers['X-Linggen-Budget-Ms']), ['255000', '45000']);
  assert.ok(asked.every((a) => a.path === '/api/bash' && a.body.skill_name === 'apple-shifu'));
});

test('a killed command, a refusal and no answer each say why', async () => {
  answer = () => TIMED_OUT;
  assert.equal(whyFailed(await bash('sleep 99')), 'Command timed out');
  assert.equal(whyFailed({ exit_code: 1, stdout: 'x', stderr: '' }), 'exit 1');
  assert.equal(whyFailed({ exit_code: 0, stdout: '' }), '');
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ ok: false, status: 403, json: async () => ({ error: 'not_your_app' }) });
    assert.match(whyFailed(await bash('ls', { quiet: true })), /403/);
    globalThis.fetch = async () => { throw new Error('channel down'); };
    assert.equal(whyFailed(await bash('ls', { quiet: true })), 'channel down');
  } finally { globalThis.fetch = real; }
});

test('a list that did not land stops the work that would read it', async () => {
  answer = (cmd) => (cmd.includes('mkdir') ? TIMED_OUT : {});
  await assert.rejects(writeLines('/d', 'l.txt', ['a']), /timed out/);
  await assert.rejects(writeJsonFile('/d', 'l.json', { a: 1 }), /timed out/);
});

test('hashing asks for long enough, and one cut short is a failure, never "no copies"', async () => {
  answer = (cmd) => (cmd.includes('files.sh sha') ? { stdout: 'aa|/x/1\naa|/x/2|b\nbb|/x/3\n' } : {});
  assert.deepEqual(await sameContent(['/x/1', '/x/2|b', '/x/3', '/x/4']),
    { groups: [{ sha: 'aa', paths: ['/x/1', '/x/2|b'] }], unread: 1 });
  assert.equal(asked.at(-1).body.timeout_ms, LONG_MS);
  answer = (cmd) => (cmd.includes('files.sh sha') ? TIMED_OUT : {});
  await assert.rejects(sameContent(['/x/1', '/x/2']), /timed out/);
});

test('the deep scan says its duplicate check did not finish', async () => {
  answer = (cmd) => {
    if (cmd.includes('files.sh large')) return { stdout: '60000000000|1|1|/x/1\n60000000000|1|1|/x/2\n' };
    return cmd.includes('files.sh sha') ? TIMED_OUT : {};
  };
  const cut = await runDeepFileScan(null, () => {});
  assert.deepEqual(cut.duplicates, []);
  assert.match(cut.duplicatesUnread, /did not finish.*timed out/);
  answer = (cmd) => (cmd.includes('files.sh large') ? TIMED_OUT : {});
  await assert.rejects(runDeepFileScan(null, () => {}), /large files not read/);
});

test('Shifu has one shell client', () => {
  const dir = new URL('../scripts/', import.meta.url);
  const own = readdirSync(dir).filter((f) => /\.(js|html)$/.test(f))
    .filter((f) => /['"`]\/api\/bash/.test(readFileSync(new URL(f, dir), 'utf8').replace(/^\s*(\/\/|\*).*$/gm, '')));
  assert.deepEqual(own, ['shifu-io.js']);
});
