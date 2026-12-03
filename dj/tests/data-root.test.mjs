// An app's data path is decided in one place (scripts/data-root.js). With
// LINGGEN_APP_DATA, LINGGEN_QUESTS_DIR and LINGGEN_SYNC_DIR set, real commands of
// the app read and write THERE, and the legacy places stay untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RESOLVE_SHELL, configFile, dataDir, libraryFile, questsDir, skillDir, syncDir } from '../scripts/data-root.js';

const skill = join(dirname(fileURLToPath(import.meta.url)), '..');
const script = (name) => join(skill, 'scripts', name);

test('the node answers: the env value when set and non-empty, else today\'s place', () => {
  assert.equal(dataDir({ LINGGEN_APP_DATA: '/a/b', HOME: '/h' }), '/a/b');
  assert.equal(dataDir({ LINGGEN_APP_DATA: '', HOME: '/h' }), '/h/.linggen/skills/dj/data');
  assert.equal(dataDir({ HOME: '/h', DJ_DIR: '/d' }), '/d/data');
  assert.equal(libraryFile({ LINGGEN_APP_DATA: '/a', HOME: '/h' }), '/a/library.json');
  assert.equal(libraryFile({ HOME: '/h' }), '/h/.linggen/skills/dj/library.json');
  assert.equal(libraryFile({ LINGGEN_APP_DATA: '/h/.linggen/skills/dj/data', HOME: '/h' }), '/h/.linggen/skills/dj/library.json', 'the home account\'s data folder keeps the library where it was');
  assert.equal(libraryFile({ LINGGEN_APP_DATA: '/h/.linggen/skills/dj/data/', HOME: '/h' }), '/h/.linggen/skills/dj/library.json');
  assert.equal(libraryFile({ HOME: '/h', DJ_DIR: '/d' }), '/d/library.json');
  assert.equal(configFile({ LINGGEN_APP_DATA: '/a', HOME: '/h' }), '/a/config.json');
  assert.equal(configFile({ LINGGEN_APP_DATA: '/h/.linggen/skills/dj/data', HOME: '/h' }), '/h/.linggen/skills/dj/config.json');
  assert.equal(skillDir({ HOME: '/h' }), '/h/.linggen/skills/dj');
  assert.equal(questsDir({ LINGGEN_QUESTS_DIR: '/q', DJ_QUESTS: '/t', HOME: '/h' }), '/q');
  assert.equal(questsDir({ LINGGEN_QUESTS_DIR: '', HOME: '/h' }), '/h/.linggen/quests');
  assert.equal(syncDir(undefined, { LINGGEN_SYNC_DIR: '/m', HOME: '/h' }), '/m');
  // the Library-folder setting is the home account's: it names that account's folder, and never any other's
  const homeValues = { LINGGEN_APP_DATA: '/h/.linggen/skills/dj/data', LINGGEN_SYNC_DIR: '/h/Music/DJ', HOME: '/h' };
  assert.equal(syncDir('/Volumes/Music', homeValues), '/Volumes/Music');
  assert.equal(syncDir('/Volumes/Music', { ...homeValues, LINGGEN_APP_DATA: '/acct/apps/dj/data', LINGGEN_SYNC_DIR: '/acct/apps/dj/sync' }), '/acct/apps/dj/sync');
  assert.equal(syncDir('/Volumes/Music', { LINGGEN_APP_DATA: '/acct/apps/dj/data', HOME: '/h' }), '/acct/apps/dj/data/../sync');
  assert.equal(syncDir('~/Tunes', { LINGGEN_SYNC_DIR: '', HOME: '/h' }), '/h/Tunes');
  assert.equal(syncDir(undefined, { HOME: '/h' }), '/h/Music/DJ');
  assert.equal(syncDir('/abs', { HOME: '/h' }), '/abs');
});

test('the page\'s shell text prints the same data folder and library as the node', () => {
  const sh = (env) => execFileSync('bash', ['-c', RESOLVE_SHELL], { env, encoding: 'utf8' }).split('\n');
  assert.deepEqual(sh({ HOME: '/h' }).slice(0, 2), ['/h/.linggen/skills/dj/data', '/h/.linggen/skills/dj/library.json']);
  assert.deepEqual(sh({ HOME: '/h', LINGGEN_APP_DATA: '/a b' }).slice(0, 2), ['/a b', '/a b/library.json']);
  assert.deepEqual(sh({ HOME: '/h', LINGGEN_APP_DATA: '/h/.linggen/skills/dj/data' }).slice(0, 2), ['/h/.linggen/skills/dj/data', '/h/.linggen/skills/dj/library.json']);
  assert.deepEqual(sh({ HOME: '/h', LINGGEN_APP_DATA: '' }).slice(0, 2), ['/h/.linggen/skills/dj/data', '/h/.linggen/skills/dj/library.json']);
});

test('real commands read and write the supplied roots, not the legacy places', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'dj-roots-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const data = join(home, 'account data'), quests = join(home, 'account quests'), music = join(home, 'account music');
  mkdirSync(data);
  mkdirSync(music);
  // No DJ_DIR: the commands run as the engine runs them. Port 1 is nothing, so no live engine hears them.
  const env = {
    PATH: process.env.PATH, HOME: home, LANG: 'en_US.UTF-8', LINGGEN_PORT: '1', DJ_FAKE_FETCH: '1', DJ_NO_WORKER: '1',
    LINGGEN_APP_DATA: data, LINGGEN_QUESTS_DIR: quests, LINGGEN_SYNC_DIR: music,
  };
  const run = (cmd, args) => execFileSync(cmd, args, { env, encoding: 'utf8' });
  const last = (out) => JSON.parse(out.trim().split('\n').pop());
  const lib = () => JSON.parse(readFileSync(join(data, 'library.json'), 'utf8'));

  // actions.mjs writes library.json, its backup lane and the world line THERE
  assert.equal(last(run(process.execPath, [script('actions.mjs'), 'playlist-create', 'Rain'])).ok, true);
  assert.deepEqual(lib().playlists.map((p) => p.name), ['Rain']);
  assert.ok(existsSync(join(data, 'world.json')));

  // library.sh (the ListLibrary tool) reads it there
  assert.match(run('bash', [script('library.sh')]), /Rain/);

  // fetch.py queues into data/queue.json, and its music folder follows LINGGEN_SYNC_DIR
  const queued = last(run('bash', [script('get.sh'), JSON.stringify([{ artist: 'Alex', title: 'Harbour Lights' }]), '']));
  assert.equal(queued.queued, 1);
  assert.equal(JSON.parse(readFileSync(join(data, 'queue.json'), 'utf8')).items.length, 1);
  const where = run('python3', ['-I', '-c',
    `import sys; sys.path.insert(0, ${JSON.stringify(join(skill, 'scripts'))}); import fetch; print(fetch.load_config()["lib_dir"])`]);
  assert.equal(where.trim(), music);
  // a library_dir in that account's own config leads nowhere else
  writeFileSync(join(data, 'config.json'), JSON.stringify({ library_dir: join(home, 'elsewhere') }));
  const still = run('python3', ['-I', '-c',
    `import sys; sys.path.insert(0, ${JSON.stringify(join(skill, 'scripts'))}); import fetch; print(fetch.load_config()["lib_dir"])`]);
  assert.equal(still.trim(), music);

  // the folder the library is reconciled against follows LINGGEN_SYNC_DIR too
  writeFileSync(join(music, 'Alex - Rain Song.mp3'), 'ID3');
  const reconcile = run(process.execPath, ['--input-type=module', '-e',
    `import { libraryDir } from ${JSON.stringify(script('reconcile.mjs'))}; console.log(libraryDir());`]);
  assert.equal(reconcile.trim(), music);

  // quest.mjs stamps the quests folder
  run(process.execPath, [script('quest.mjs'), 'stamp', 'dj-listen', '2026-09-24T10:00:00Z']);
  const menu = JSON.parse(readFileSync(join(quests, 'dj.json'), 'utf8'));
  assert.equal(menu.quests.find((q) => q.id === 'dj-listen').done_at, '2026-09-24T10:00:00.000Z');

  assert.equal(existsSync(join(home, '.linggen')), false, 'nothing in the legacy home place');
  assert.equal(existsSync(join(skill, 'data')), false, 'nothing in the skill folder data');
  assert.equal(existsSync(join(skill, 'library.json')), false, 'no library.json in the skill folder');
});

// The engine sets all three values for EVERY account; for the home account they name
// today's places. "Set" must never be read as "another account".
test('the home account\'s values change nothing', (t) => {
  const tree = (dir, base = dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    (e.isDirectory() ? tree(join(dir, e.name), base) : [join(dir, e.name).slice(base.length)]));
  const normal = (files) => files.map((f) => f.replace(/\d{4}-\d\d-\d\dT[\d-]+Z/, 'T')).sort();
  // A fresh home holding an installed copy of the skill, as on a real Mac.
  const arrive = (values) => {
    const home = mkdtempSync(join(tmpdir(), 'dj-home-'));
    t.after(() => rmSync(home, { recursive: true, force: true }));
    const installed = join(home, '.linggen', 'skills', 'dj');
    mkdirSync(installed, { recursive: true });
    cpSync(join(skill, 'scripts'), join(installed, 'scripts'), { recursive: true });
    cpSync(join(skill, 'config.example.json'), join(installed, 'config.example.json'));
    mkdirSync(join(home, 'Music', 'DJ'), { recursive: true });
    const env = { PATH: process.env.PATH, HOME: home, LANG: 'en_US.UTF-8', LINGGEN_PORT: '1', DJ_FAKE_FETCH: '1', DJ_NO_WORKER: '1' };
    if (values) Object.assign(env, {
      LINGGEN_APP_DATA: join(installed, 'data'), LINGGEN_QUESTS_DIR: join(home, '.linggen', 'quests'), LINGGEN_SYNC_DIR: join(home, 'Music', 'DJ'),
    });
    const run = (cmd, args) => execFileSync(cmd, args, { env, encoding: 'utf8', cwd: installed });
    const at = (name) => join(installed, 'scripts', name);
    const last = (out) => JSON.parse(out.trim().split('\n').pop());
    last(run(process.execPath, [at('actions.mjs'), 'playlist-create', 'Rain']));
    const listed = run('bash', [at('library.sh')]);
    last(run('bash', [at('get.sh'), JSON.stringify([{ artist: 'Alex', title: 'Harbour Lights' }]), '']));
    run(process.execPath, [at('quest.mjs'), 'stamp', 'dj-listen', '2026-09-24T10:00:00Z']);
    const music = run('python3', ['-I', '-c',
      `import sys; sys.path.insert(0, ${JSON.stringify(join(installed, 'scripts'))}); import fetch; print(fetch.load_config()["lib_dir"])`]).trim();
    const reconciled = run(process.execPath, ['--input-type=module', '-e',
      `import { libraryDir } from ${JSON.stringify(at('reconcile.mjs'))}; console.log(libraryDir());`]).trim();
    return { home, installed, music, reconciled, listed, files: normal(tree(home).filter((f) => !f.startsWith('/.linggen/skills/dj/scripts/'))) };
  };
  const none = arrive(false), home = arrive(true);
  assert.deepEqual(home.files, none.files, 'every file lands at the same path with and without the values');
  for (const run of [none, home]) {
    assert.ok(existsSync(join(run.installed, 'library.json')), 'library.json beside the skill folder');
    assert.equal(existsSync(join(run.installed, 'data', 'library.json')), false, 'not moved into data/');
    assert.match(run.listed, /Rain/, 'library.sh reads the library beside the skill folder');
    assert.equal(run.music, join(run.home, 'Music', 'DJ'));
    assert.equal(run.reconciled, join(run.home, 'Music', 'DJ'));
  }
});
