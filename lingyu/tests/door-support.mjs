// Helpers for tests that run the real door (scripts/door.mjs) as a program.
// Every run gets a temp LINGYU_HOME and a temp HOME and LINGGEN_HOME, so no test can reach a real
// person's data; the scratch folder is removed with `home.remove()`.
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, appendFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { talkRows, jsonl } from './support.mjs';

const DOOR = fileURLToPath(new URL('../scripts/door.mjs', import.meta.url));

export function makeHome() {
  const dir = mkdtempSync(join(tmpdir(), 'lingyu-test-'));
  const env = {
    PATH: process.env.PATH,
    HOME: dir,
    LINGGEN_HOME: dir,
    LINGYU_HOME: dir,
    LINGYU_UTC_OFFSET: '0',
    TZ: 'UTC',
    LINGGEN_LANGUAGE: 'en',
  };
  const flagsOf = (flags, forWho) => Object.entries({ for: forWho, ...flags }).map(([k, v]) => '--' + k + '=' + v);
  const home = {
    dir,
    env,
    // Run a verb; returns { reply, stdout, stderr, status }. `now` is the call's LINGYU_NOW.
    // `session` is the chat that makes the call (the engine's LINGGEN_SESSION_ID).
    run(verb, flags = {}, { who = 'page', now = '2026-11-02T19:30:00.000Z', session = null } = {}) {
      const run = spawnSync(process.execPath, [DOOR, verb, ...flagsOf(flags, who)], { encoding: 'utf8', env: { ...env, LINGYU_NOW: now, ...(session ? { LINGGEN_SESSION_ID: session } : {}) }, cwd: dir });
      let reply = null;
      try { reply = JSON.parse(run.stdout); } catch { /* the test says so */ }
      return { reply, stdout: run.stdout, stderr: run.stderr, status: run.status };
    },
    runAsync(verb, flags = {}, { who = 'ling', now = '2026-11-02T19:30:00.000Z' } = {}) {
      return new Promise(resolve => {
        const child = spawn(process.execPath, [DOOR, verb, ...flagsOf(flags, who)], { env: { ...env, LINGYU_NOW: now }, cwd: dir });
        let stdout = '';
        child.stdout.on('data', d => { stdout += d; });
        child.on('close', status => resolve({ reply: JSON.parse(stdout), status }));
      });
    },
    chatDir: id => join(dir, 'sessions', id),
    // A chat session of this Mac: its session.yaml and, with `rows`, its messages.jsonl.
    // `save` binds it as the engine does: a `params:` block, a value that looks like a number in quotes.
    chat(id, { skill = 'lingyu', rows = null, text = null, save = null } = {}) {
      mkdirSync(home.chatDir(id), { recursive: true });
      const params = save === null ? '' : 'params:\n  save: ' + (/^[0-9]+$/.test(save) ? "'" + save + "'" : save) + '\n';
      writeFileSync(join(home.chatDir(id), 'session.yaml'), 'id: ' + id + '\ntitle: "x"\ncreated_at: 1\nskill: ' + skill + '\n' + params);
      if (rows || text !== null) writeFileSync(join(home.chatDir(id), 'messages.jsonl'), text !== null ? text : jsonl(rows));
    },
    // What the engine appends while a talk goes on.
    speak(id, fixture, startSecond, { torn = false } = {}) {
      appendFileSync(join(home.chatDir(id), 'messages.jsonl'), jsonl(talkRows(fixture, startSecond)) + (torn ? '{"agent_id":"ling","from_id":"user","content":"a line being wri' : ''));
    },
    // The id Begin gave the open talk (End names it).
    talkId: (save = '') => JSON.parse(readFileSync(join(dir, 'data', ...(save ? ['saves', save] : []), 'open-talk.json'), 'utf8')).id,
    data: (...p) => join(dir, 'data', ...p),
    read: file => readFileSync(file, 'utf8'),
    exists: existsSync,
    log: () => (existsSync(home.data('log.jsonl')) ? readFileSync(home.data('log.jsonl'), 'utf8').split('\n').filter(Boolean).flatMap(l => [].concat(JSON.parse(l))) : []),
    list: dir2 => readdirSync(dir2),
    remove: () => rmSync(dir, { recursive: true, force: true }),
  };
  return home;
}

export const OLD_ROWS = [
  { agent_id: 'ling', from_id: 'user', to_id: 'ling', content: 'a line from before the talk', timestamp: 1, is_observation: false },
  { agent_id: 'ling', from_id: 'ling', to_id: 'ling', content: 'an older teacher line', timestamp: 2, is_observation: false },
];
