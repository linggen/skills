// An app's data path is decided in one place (scripts/data-root.js). With
// LINGGEN_APP_DATA and LINGGEN_QUESTS_DIR set, real commands of the app read and
// write THERE, and the legacy places stay untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATA_SHELL, dataDir, questsDir } from '../scripts/data-root.js';

const skill = join(dirname(fileURLToPath(import.meta.url)), '..');
const script = (...name) => join(skill, 'scripts', ...name);

test('the node answers: the env value when set and non-empty, else today\'s place', () => {
  assert.equal(dataDir({ LINGGEN_APP_DATA: '/a/b', HOME: '/h' }), '/a/b');
  assert.equal(dataDir({ LINGGEN_APP_DATA: '', HOME: '/h' }), '/h/.linggen/skills/apple-shifu/data');
  assert.equal(questsDir({ LINGGEN_QUESTS_DIR: '/q', HOME: '/h' }), '/q');
  assert.equal(questsDir({ LINGGEN_QUESTS_DIR: '', HOME: '/h' }), '/h/.linggen/quests');
});

test('the page\'s shell text expands to the same answer', () => {
  const sh = (env) => execFileSync('bash', ['-c', `printf '%s' "${DATA_SHELL}"`], { env, encoding: 'utf8' });
  assert.equal(sh({ HOME: '/h' }), '/h/.linggen/skills/apple-shifu/data');
  assert.equal(sh({ HOME: '/h', LINGGEN_APP_DATA: '/a b' }), '/a b');
  assert.equal(sh({ HOME: '/h', LINGGEN_APP_DATA: '' }), '/h/.linggen/skills/apple-shifu/data');
});

test('real commands read and write the supplied roots, not the legacy places', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'shifu-roots-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const data = join(home, 'account data'), quests = join(home, 'account quests');
  mkdirSync(join(home, 'Downloads'), { recursive: true });
  // Port 1 is nothing: no live engine hears these runs. HOME is the scratch folder.
  const env = {
    PATH: process.env.PATH, HOME: home, LANG: 'en_US.UTF-8', LINGGEN_PORT: '1',
    LINGGEN_APP_DATA: data, LINGGEN_QUESTS_DIR: quests, SHIFU_NO_FINDER: '1',
  };
  const run = (cmd, args) => execFileSync(cmd, args, { env, encoding: 'utf8' });

  // layout.sh writes the overview's layout there
  run('bash', [script('layout.sh'), 'lead', 'disk', 'a test']);
  assert.match(readFileSync(join(data, 'layout.txt'), 'utf8'), /lead=disk/);

  // quest.sh stamps the quests folder, reading its due facts from the data folder
  mkdirSync(join(data, 'files', 'clearables'), { recursive: true });
  writeFileSync(join(data, 'files', 'clearables', 'rows.txt'), 'R|a row\n');
  run('bash', [script('quest.sh'), 'stamp', 'shifu-scan', '2026-09-24T10:00:00Z']);
  const menu = JSON.parse(readFileSync(join(quests, 'apple-shifu.json'), 'utf8'));
  assert.equal(menu.quests.find((q) => q.id === 'shifu-scan').done_at, '2026-09-24T10:00:00Z');
  assert.equal(menu.quests.find((q) => q.id === 'shifu-clear').due, true, 'due read from the supplied data folder');

  // clearables.sh keeps what Shifu proposes in <data>/files
  writeFileSync(join(home, 'Downloads', 'old.bin'), 'x');
  run('bash', [script('clearables.sh'), 'propose', join(home, 'Downloads', 'old.bin'), 'a test']);
  assert.match(readFileSync(join(data, 'files', 'found.txt'), 'utf8'), /old\.bin/);

  // check.py (the weekly check) saves its last check there
  run('python3', ['-I', script('check.py')]);
  assert.ok(existsSync(join(data, 'check.json')));

  // media.sh keeps its state under <data>/media, and reads it from there
  mkdirSync(join(data, 'media'), { recursive: true });
  writeFileSync(join(data, 'media', 'state.json'), '{"phone":"mine"}\n');
  assert.equal(JSON.parse(run('bash', [script('media', 'media.sh'), 'state'])).phone, 'mine');
  assert.deepEqual(JSON.parse(run('bash', [script('media', 'thumbs.sh')])).made, 0);
  assert.equal(run('python3', ['-I', '-c',
    `import importlib.util as u; s = u.spec_from_file_location('mp', ${JSON.stringify(script('media', 'media_pipeline.py'))}); m = u.module_from_spec(s); s.loader.exec_module(m); print(m.DATA_DIR)`]).trim(),
  join(data, 'media'));

  assert.equal(existsSync(join(home, '.linggen')), false, 'nothing in the legacy home place');
  assert.equal(existsSync(join(skill, 'data')), false, 'nothing in the skill folder');
});

// The engine sets both values for EVERY account; for the home account they name
// today's places. "Set" must never be read as "another account".
test('the home account\'s values change nothing', (t) => {
  const tree = (dir, base = dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    (e.isDirectory() ? tree(join(dir, e.name), base) : [join(dir, e.name).slice(base.length)]));
  // A fresh home holding an installed copy of the skill, and a pre-rename mac-shifu data folder.
  const arrive = (values) => {
    const home = mkdtempSync(join(tmpdir(), 'shifu-home-'));
    t.after(() => rmSync(home, { recursive: true, force: true }));
    const installed = join(home, '.linggen', 'skills', 'apple-shifu');
    mkdirSync(installed, { recursive: true });
    cpSync(join(skill, 'scripts'), join(installed, 'scripts'), { recursive: true });
    mkdirSync(join(home, '.linggen', 'skills', 'mac-shifu', 'data', 'media'), { recursive: true });
    writeFileSync(join(home, '.linggen', 'skills', 'mac-shifu', 'data', 'media', 'old.jsonl'), '{}\n');
    mkdirSync(join(home, 'Downloads'), { recursive: true });
    writeFileSync(join(home, 'Downloads', 'old.bin'), 'x');
    const env = { PATH: process.env.PATH, HOME: home, LANG: 'en_US.UTF-8', LINGGEN_PORT: '1', SHIFU_NO_FINDER: '1' };
    if (values) Object.assign(env, { LINGGEN_APP_DATA: join(installed, 'data'), LINGGEN_QUESTS_DIR: join(home, '.linggen', 'quests') });
    const run = (cmd, args) => execFileSync(cmd, args, { env, encoding: 'utf8', cwd: installed });
    const at = (...name) => join(installed, 'scripts', ...name);
    run('bash', [at('media', 'media.sh'), 'state']); // first: it carries the pre-rename data over, once
    run('bash', [at('layout.sh'), 'lead', 'disk', 'a test']);
    run('bash', [at('quest.sh'), 'stamp', 'shifu-scan', '2026-09-24T10:00:00Z']);
    run('bash', [at('clearables.sh'), 'propose', join(home, 'Downloads', 'old.bin'), 'a test']);
    run('python3', ['-I', at('check.py')]);
    run('bash', [at('media', 'thumbs.sh')]);
    return { home, installed, files: tree(home).filter((f) => !f.startsWith('/.linggen/skills/apple-shifu/scripts/')).sort() };
  };
  const none = arrive(false), home = arrive(true);
  assert.deepEqual(home.files, none.files, 'every file lands at the same path with and without the values');
  for (const run of [none, home]) {
    assert.ok(existsSync(join(run.installed, 'data', 'layout.txt')));
    assert.ok(existsSync(join(run.installed, 'data', 'media', 'old.jsonl')), 'the pre-rename data is carried over as before');
    assert.equal(existsSync(join(run.home, '.linggen', 'skills', 'mac-shifu', 'data')), false);
  }
});

test('another account\'s data folder is never fed from the pre-rename folder', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'shifu-other-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const old = join(home, '.linggen', 'skills', 'mac-shifu', 'data', 'media');
  mkdirSync(old, { recursive: true });
  writeFileSync(join(old, 'old.jsonl'), '{}\n');
  const data = join(home, 'account data');
  execFileSync('bash', [script('media', 'media.sh'), 'state'], {
    env: { PATH: process.env.PATH, HOME: home, LINGGEN_APP_DATA: data }, encoding: 'utf8',
  });
  assert.ok(existsSync(join(old, 'old.jsonl')), 'the old folder stays');
  assert.equal(existsSync(join(home, '.linggen', 'skills', 'apple-shifu')), false);
  assert.equal(existsSync(join(data, 'media', 'old.jsonl')), false);
});
