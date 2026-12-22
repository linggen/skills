// Settings and the app both change config.json. A save puts back only what was
// edited, onto the file as it is by then. Real shell, a scratch home.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { changeConfig, withEdits } from '../scripts/config-file.js';

function home(t, config) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulse-config-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, '.linggen/skills/pulse/config.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (config !== undefined) fs.writeFileSync(file, typeof config === 'string' ? config : JSON.stringify(config));
  return {
    read: () => JSON.parse(fs.readFileSync(file, 'utf8')),
    write: (v) => fs.writeFileSync(file, JSON.stringify(v)),
    left: () => fs.readdirSync(path.dirname(file)),
    runBash: async (cmd) => {
      const r = spawnSync('sh', ['-c', cmd], { env: { ...process.env, HOME: dir }, encoding: 'utf8' });
      if (r.status !== 0) throw new Error(r.stderr || `exit ${r.status}`);
      return r.stdout;
    },
  };
}

const opened = {
  brief: 'old "brief"', product_repos: ['/x'],
  sites: { x: { enabled: true, keywords: ['a'], roster: [{ handle: 'one' }] }, reddit: { enabled: false } },
};

test('a save keeps the roster a gather grew and the account pruned meanwhile', async (t) => {
  const h = home(t, opened);
  const form = structuredClone(opened);
  delete form.product_repos;
  form.brief = "new `brief` $HOME 'é'";
  form.sites.x.keywords = ['a', 'b'];
  form.sites.reddit.enabled = true;
  await changeConfig(h.runBash, (disk) => {
    disk.sites.x.roster = [{ handle: 'two' }, { handle: 'three' }];
    disk.sites.x.ignored_accounts = ['one'];
    return disk;
  });
  await changeConfig(h.runBash, (disk) => withEdits(disk, opened, form));
  assert.deepEqual(h.read(), {
    brief: "new `brief` $HOME 'é'",
    sites: {
      x: { enabled: true, keywords: ['a', 'b'], roster: [{ handle: 'two' }, { handle: 'three' }], ignored_accounts: ['one'] },
      reddit: { enabled: true },
    },
  });
  assert.deepEqual(h.left(), ['config.json'], 'no temporary file is left');
});

test('another write between the read and the write is not lost: it is read again', async (t) => {
  const h = home(t, { n: 0 });
  let calls = 0;
  await changeConfig(h.runBash, (disk) => {
    if ((calls += 1) === 1) h.write({ n: 0, theirs: true });
    return { ...disk, mine: true };
  });
  assert.deepEqual([calls, h.read()], [2, { n: 0, theirs: true, mine: true }]);
});

test('no file yet: the first save makes it; a broken one is left alone', async (t) => {
  const none = home(t);
  await changeConfig(none.runBash, (disk) => { assert.equal(disk, null); return { a: 1 }; });
  assert.deepEqual(none.read(), { a: 1 });
  const broken = home(t, '{"a": ');
  await assert.rejects(changeConfig(broken.runBash, (d) => d ?? {}));
  assert.throws(broken.read);
});

test('config.json is written in one place', () => {
  const dir = new URL('../scripts/', import.meta.url);
  for (const f of ['settings.js', 'pulse-app.js', 'pulse-api.js']) {
    assert.doesNotMatch(fs.readFileSync(new URL(f, dir), 'utf8'), /write(Json|File)\(CONFIG_PATH/, f);
  }
});
