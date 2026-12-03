// An app's data path is decided in one place (scripts/data-root.mjs). With LINGGEN_APP_DATA and
// LINGGEN_QUESTS_DIR set, real commands of the game read and write THERE and the legacy places stay
// untouched; a scratch save is a folder of its own inside the data folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataDir, installedDataDir, ownedFile, questsReadDir, questsWriteDir, scratchDir, servedPath, skillDir } from '../scripts/data-root.mjs';

const skill = join(dirname(fileURLToPath(import.meta.url)), '..');
const legacy = join(skill, 'data');

test('the answers: the env value when set and non-empty, else today\'s place', () => {
  assert.equal(dataDir({ LINGGEN_APP_DATA: '/a/b' }), '/a/b');
  assert.equal(dataDir({ LINGGEN_APP_DATA: '' }), legacy);
  assert.equal(dataDir({}), legacy);
  assert.equal(questsReadDir({ LINGGEN_QUESTS_DIR: '/q', HOME: '/h' }), '/q');
  assert.equal(questsReadDir({ LINGGEN_QUESTS_DIR: '', HOME: '/h' }), '/h/.linggen/quests');
  assert.equal(questsWriteDir({ HOME: '/h' }), '/h/.linggen/quests');
  assert.equal(installedDataDir({ LINGGEN_APP_DATA: '/a/b', HOME: '/h' }), '/a/b');
  assert.equal(installedDataDir({ HOME: '/h' }), '/h/.linggen/skills/lingjing/data');
  assert.equal(skillDir(), skill);
});

test('a sandbox wins over the account\'s values, and a scratch save stays its account\'s', () => {
  const acct = { LINGGEN_APP_DATA: '/acct', LINGGEN_QUESTS_DIR: '/acct-q', HOME: '/h' };
  // the tests' / play bot's / phone's sandbox
  assert.equal(dataDir({ ...acct, LINGJING_DATA: '/sandbox' }), '/sandbox');
  assert.equal(questsReadDir({ ...acct, LINGJING_QUESTS: '/sandbox-q' }), '/sandbox-q');
  assert.equal(questsWriteDir({ ...acct, LINGJING_QUESTS: '/sandbox-q' }), '/sandbox-q');
  // a scratch save lives in the account's data folder, and without a menu folder of its own it may not write the account's
  assert.equal(scratchDir('t1', acct), '/acct/saves/t1');
  assert.equal(scratchDir('t1', { ...acct, LINGGEN_APP_DATA: legacy }), join(legacy, 'saves', 't1'));
  assert.equal(scratchDir('t1', { ...acct, LINGJING_DATA: '/sandbox' }), '/sandbox/saves/t1');
  assert.equal(questsWriteDir({ ...acct, LINGJING_SAVE: 'no-such-scratch-save' }), null);
  assert.equal(questsReadDir({ ...acct, LINGJING_SAVE: 'no-such-scratch-save' }), '/acct-q');
  // a made world's picture is served under data/, wherever the account's folder is
  assert.equal(servedPath('/acct/worlds/w1/art/map.png', { LINGGEN_APP_DATA: '/acct' }), 'data/worlds/w1/art/map.png');
  assert.equal(servedPath(join(legacy, 'worlds/w1/art/map.png'), {}), 'data/worlds/w1/art/map.png');
});

test('a verb is given a file of the account\'s data or one the skill ships, never the skill folder\'s data of another', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'lingjing-files-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const data = join(home, 'acct');
  mkdirSync(join(data, 'pictures'), { recursive: true });
  copyFileSync(join(skill, 'SKILL.md'), join(data, 'pictures/fox.png'));
  const env = { LINGGEN_APP_DATA: data };
  const fox = realpathSync(join(data, 'pictures/fox.png'));
  for (const said of ['/apps/lingjing/data/pictures/fox.png', 'data/pictures/fox.png', join(data, 'pictures/fox.png')]) assert.equal(ownedFile(said, env), fox, said);
  assert.equal(ownedFile('SKILL.md', env), realpathSync(join(skill, 'SKILL.md')));
  assert.equal(ownedFile('/etc/hosts', env), null);
  const theirs = join(legacy, 'pictures', `acct-${process.pid}.png`);
  const had = existsSync(legacy);
  mkdirSync(join(legacy, 'pictures'), { recursive: true });
  t.after(() => rmSync(had ? theirs : legacy, { recursive: true, force: true }));
  copyFileSync(join(skill, 'SKILL.md'), theirs);
  for (const said of [theirs, `data/pictures/acct-${process.pid}.png`, `scripts/../data/pictures/acct-${process.pid}.png`]) assert.equal(ownedFile(said, env), null, said);
  assert.equal(ownedFile(theirs, {}), realpathSync(theirs), 'the account whose folder it is');
});

const listing = (dir) => (existsSync(dir) ? readdirSync(dir).sort() : null);
/* Every file under `dir`, relative, sorted. */
const tree = (dir) => (existsSync(dir)
  ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? tree(join(dir, e.name)).map((f) => `${e.name}/${f}`) : [e.name])).sort()
  : []);

/* The same real commands of the game under any env: a look, a move that writes the save, the menu, the quest stamp, a
   scratch save. `data` is where the player's own save is expected. */
function playCommands(env, data, scratch) {
  const run = (file, ...args) => spawnSync(process.execPath, [join(skill, 'scripts', file), ...args], { cwd: skill, env, encoding: 'utf8' });
  const rules = (...args) => JSON.parse(run('rules.mjs', ...args).stdout);
  mkdirSync(data, { recursive: true });
  copyFileSync(join(skill, 'tests/fixtures/saves/ji-altar.json'), join(data, 'state.json'));
  assert.equal(rules('look').ok, true);
  assert.equal(rules('move', '--place=shanlu').ok, true);
  assert.equal(rules('quest', '--action=menu', '--id=x').kept, true);
  assert.equal(run('quest.mjs', 'stamp', 'lingjing-share', '2026-12-01T10:00:00Z').status, 0);
  assert.equal(rules('seed', `--save=${scratch}`, '--from=ji-altar').ok, true);
  assert.equal(rules('quest', '--action=menu', '--id=x', `--save=${scratch}`).kept, false);
  return { rules, run };
}

test('real commands read and write the supplied roots, not the legacy places', () => {
  const home = mkdtempSync(join(tmpdir(), 'lingjing-roots-'));
  const scratch = `acctroot-${process.pid}`;
  const wasLegacy = listing(legacy);
  try {
    realCommandsLandInTheRoots(home, scratch, wasLegacy);
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(join(legacy, 'saves', scratch), { recursive: true, force: true });
    if (wasLegacy === null) rmSync(legacy, { recursive: true, force: true });
    else if (!listing(join(legacy, 'saves'))?.length) rmSync(join(legacy, 'saves'), { recursive: true, force: true });
  }
});

function realCommandsLandInTheRoots(home, scratch, wasLegacy) {
  const data = join(home, 'account data'), quests = join(home, 'account quests');
  const env = { PATH: process.env.PATH, HOME: home, LANG: 'en_US.UTF-8', LINGGEN_APP_DATA: data, LINGGEN_QUESTS_DIR: quests };
  const { rules } = playCommands(env, data, scratch);

  // the move wrote the account's save, the play log is beside it, the stamp is in the account's quests
  assert.equal(JSON.parse(readFileSync(join(data, 'state.json'), 'utf8')).place, 'shanlu');
  assert.ok(existsSync(join(data, 'log.jsonl')), 'the play log follows the account');
  const menu = JSON.parse(readFileSync(join(quests, 'lingjing.json'), 'utf8'));
  assert.equal(menu.quests.find((q) => q.id === 'lingjing-share').done_at, '2026-12-01T10:00:00.000Z');

  // a scratch save keeps its own place (the account's saves/<name>) and may not write the account's menus
  assert.ok(existsSync(join(data, 'saves', scratch, 'state.json')), 'the scratch save is in its own place');
  assert.deepEqual(readdirSync(quests), ['lingjing.json']);
  assert.equal(rules('look', `--save=${scratch}`).ok, true);

  assert.equal(existsSync(join(home, '.linggen')), false, 'nothing in the legacy home place');
  assert.deepEqual(listing(legacy), wasLegacy, 'nothing was added to the skill folder');
}

test('the home account\'s values change nothing: today\'s places named, every file lands at the same path', (t) => {
  if (tree(legacy).length) return t.skip('the skill folder already holds a data/ folder; this case needs it empty');
  const homes = [mkdtempSync(join(tmpdir(), 'lingjing-home-a-')), mkdtempSync(join(tmpdir(), 'lingjing-home-b-'))];
  const scratch = `acctroot-h${process.pid}`;
  try {
    homeAccountChangesNothing(homes, scratch);
  } finally {
    for (const h of homes) rmSync(h, { recursive: true, force: true });
    rmSync(legacy, { recursive: true, force: true });
  }
});

function homeAccountChangesNothing(homes, scratch) {
  const base = (home) => ({ PATH: process.env.PATH, HOME: home, LANG: 'en_US.UTF-8' });
  const landed = (home) => ({ data: tree(legacy), quests: tree(join(home, '.linggen', 'quests')), home: tree(home) });

  // none set: today
  playCommands(base(homes[0]), legacy, scratch);
  const today = landed(homes[0]);
  rmSync(legacy, { recursive: true, force: true });

  // the engine's values for the home account: the same two places, named
  playCommands({ ...base(homes[1]), LINGGEN_APP_DATA: legacy, LINGGEN_QUESTS_DIR: join(homes[1], '.linggen', 'quests') }, legacy, scratch);
  const named = landed(homes[1]);

  assert.ok(today.data.includes('state.json') && today.data.includes('log.jsonl'), 'the run did write the save');
  assert.ok(today.quests.includes('lingjing.json'), 'and the menu');
  assert.deepEqual(named, today);
}
