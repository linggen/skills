// An app's data path is decided in one place (scripts/data-root.js). With
// LINGGEN_APP_DATA and LINGGEN_QUESTS_DIR set, real commands of the app read and
// write THERE, and the legacy places stay untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG_SHELL, DATA_SHELL, QUESTS_SHELL, configDir, dataDir, questsDir } from '../scripts/data-root.js';

const skill = join(dirname(fileURLToPath(import.meta.url)), '..');
const script = (name) => join(skill, 'scripts', name);

test('the node answers: the env value when set and non-empty, else today\'s place', () => {
  assert.equal(dataDir({ LINGGEN_APP_DATA: '/a/b', SKILL_DIR: '/s' }), '/a/b');
  assert.equal(dataDir({ LINGGEN_APP_DATA: '', SKILL_DIR: '/s' }), '/s/data');
  assert.equal(dataDir({}), join(skill, 'data'));
  // config.json: beside the skill folder for the home account (its values name today's places), else in the data folder
  assert.equal(configDir({}), skill);
  assert.equal(configDir({ SKILL_DIR: '/s' }), '/s');
  assert.equal(configDir({ SKILL_DIR: '/s', LINGGEN_APP_DATA: '/s/data' }), '/s');
  assert.equal(configDir({ SKILL_DIR: '/s', LINGGEN_APP_DATA: '/a/b' }), '/a/b');
  assert.equal(questsDir({ LINGGEN_QUESTS_DIR: '/q', HOME: '/h' }), '/q');
  assert.equal(questsDir({ LINGGEN_QUESTS_DIR: '', HOME: '/h' }), '/h/.linggen/quests');
});

test('the page\'s shell text expands to the same answers', () => {
  const sh = (text, env) => execFileSync('bash', ['-c', `printf '%s' "${text}"`], { env, encoding: 'utf8' });
  assert.equal(sh(DATA_SHELL, { HOME: '/h' }), '/h/.linggen/skills/cfo/data');
  assert.equal(sh(DATA_SHELL, { HOME: '/h', LINGGEN_APP_DATA: '/a b' }), '/a b');
  assert.equal(sh(CONFIG_SHELL, { HOME: '/h' }), '/h/.linggen/skills/cfo/config.json');
  assert.equal(sh(CONFIG_SHELL, { HOME: '/h', LINGGEN_APP_DATA: '/h/.linggen/skills/cfo/data' }), '/h/.linggen/skills/cfo/config.json');
  assert.equal(sh(CONFIG_SHELL, { HOME: '/h', LINGGEN_APP_DATA: '/a b' }), '/a b/config.json');
  assert.equal(sh(QUESTS_SHELL, { HOME: '/h' }), '/h/.linggen/quests');
  assert.equal(sh(QUESTS_SHELL, { HOME: '/h', LINGGEN_QUESTS_DIR: '/q' }), '/q');
});

test('real commands read and write the supplied roots, not the legacy places', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'cfo-roots-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const data = join(home, 'account data'), quests = join(home, 'account quests');
  mkdirSync(data);
  const env = { PATH: process.env.PATH, HOME: home, LANG: 'en_US.UTF-8', LINGGEN_APP_DATA: data, LINGGEN_QUESTS_DIR: quests };
  const run = (cmd, args) => execFileSync(cmd, args, { env, encoding: 'utf8' });
  const put = (name, body) => writeFileSync(join(data, name), typeof body === 'string' ? body : JSON.stringify(body));

  // latest.sh reads report.json there
  put('report.json', { totals: { spend: 42 } });
  assert.deepEqual(JSON.parse(run('bash', [script('latest.sh')])), { totals: { spend: 42 } });

  // phone-sync.sh snapshot reads it too
  assert.match(run('sh', [script('phone-sync.sh'), 'snapshot']), /"spend":42/);

  // the phone's doors give that account's config.json, never the one beside the skill folder
  assert.equal(run('sh', [script('phone-sync.sh'), 'config']), '');
  put('config.json', { currency: 'GBP' });
  assert.match(run('sh', [script('phone-sync.sh'), 'config']), /GBP/);
  assert.match(run('sh', [script('phone-sync.sh'), 'snapshot']), /GBP/);

  // spend-watch.js writes its candidates there
  run('node', [script('spend-watch.js'), 'scan']);
  assert.ok(existsSync(join(data, 'spend-candidates.json')));

  // market.pl writes its report register there; weekly.pl reads where market.pl wrote
  run('perl', [script('market.pl'), 'save-report', 'symbol=AAPL', 'period=2026-06-27', 'form=8-K', 'filed=2026-07-30', 'url=https://example.com/r', 'summary=Revenue $109.4B, up 16%; EPS $2.02, up 29% — a record June quarter.']);
  assert.ok(JSON.parse(readFileSync(join(data, 'reports.json'), 'utf8')).symbols.AAPL.reports.length === 1);
  assert.deepEqual(JSON.parse(run('perl', [script('weekly.pl'), 'last'])), {});

  // quest.js stamps the quests folder
  run('node', [script('quest.js'), 'stamp', 'cfo-import', '2026-09-24T10:00:00Z']);
  const menu = JSON.parse(readFileSync(join(quests, 'cfo.json'), 'utf8'));
  assert.equal(menu.quests.find((q) => q.id === 'cfo-import').done_at, '2026-09-24T10:00:00.000Z');

  assert.equal(existsSync(join(home, '.linggen')), false, 'nothing in the legacy home place');
  assert.equal(existsSync(join(skill, 'data')), false, 'nothing in the skill folder');
});
