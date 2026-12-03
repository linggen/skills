import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('the door reads and writes the supplied roots, a scratch save inside them', t => {
  const dir = mkdtempSync(join(tmpdir(), 'lingyu-roots-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const skill = join(dir, 'skill');
  for (const name of ['scripts', 'core', 'references']) cpSync(new URL(`../${name}`, import.meta.url), join(skill, name), { recursive: true });
  const data = join(dir, 'account data');
  const quests = join(dir, 'account quests');
  const env = { ...process.env, HOME: dir, LINGGEN_HOME: dir, LINGYU_HOME: '', LINGGEN_APP_DATA: data, LINGGEN_QUESTS_DIR: quests };
  const view = (...args) => JSON.parse(execFileSync(process.execPath, [join(skill, 'scripts/door.mjs'), 'view', '--for=page', ...args], { env, encoding: 'utf8' }));
  assert.equal(view().ok, true);
  const device = join(data, 'device.json');
  assert.ok(existsSync(device));
  const quest = join(quests, 'lingyu.json');
  const menu = JSON.parse(readFileSync(quest, 'utf8'));
  menu.quests.push({ id: 'fixture', done_at: null });
  writeFileSync(quest, JSON.stringify(menu));
  assert.equal(view().ok, true);
  assert.ok(JSON.parse(readFileSync(quest, 'utf8')).quests.some(q => q.id === 'fixture'));
  assert.equal(existsSync(join(skill, 'data')), false);
  assert.equal(existsSync(join(dir, 'quests')), false);
  assert.equal(view('--save=trial').ok, true);
  assert.ok(existsSync(join(data, 'saves/trial/quests/lingyu.json')));
  assert.equal(existsSync(join(skill, 'data')), false, 'nothing in the skill folder');
});

test('a chat is read only when the engine vouches for it', t => {
  const dir = mkdtempSync(join(tmpdir(), 'lingyu-vouched-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const chat = (id, said) => {
    mkdirSync(join(dir, 'sessions', id), { recursive: true });
    writeFileSync(join(dir, 'sessions', id, 'session.yaml'), `id: ${id}\ntitle: x\ncreated_at: 1\nskill: lingyu\n`);
    writeFileSync(join(dir, 'sessions', id, 'messages.jsonl'), JSON.stringify({ from_id: 'user', content: said, timestamp: 1 }) + '\n');
  };
  chat('chat-mine', 'mine');
  chat('chat-theirs', 'theirs');
  const door = new URL('../scripts/door.mjs', import.meta.url).pathname;
  const run = (verb, flags, session) => JSON.parse(execFileSync(process.execPath, [door, verb, '--for=page', ...flags], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, HOME: dir, LINGGEN_HOME: dir, LINGGEN_APP_DATA: join(dir, 'data'), LINGGEN_QUESTS_DIR: join(dir, 'quests'), ...(session ? { LINGGEN_SESSION_ID: session } : {}) },
  }));
  const begin = (talk, session) => run('begin', ['--language=en', '--scene=first_meeting', `--talk_session=${talk}`], session);
  for (const session of ['chat-mine', null]) {
    assert.deepEqual(begin('chat-theirs', session).refused, [{ path: 'talk_session', why: 'not_lingyu_session' }]);
  }
  assert.equal(begin('chat-mine', 'chat-mine').ok, true);
});
