// door.mjs — the ONE entrance to the student's records. Every tool of SKILL.md runs this file, the
// teacher's and the page's alike (the page reaches it through the engine's page door, a model through
// its own tool call):
//
//   door.mjs <verb> --for=<ling|page> [--<arg>=<value> ...] [--save=<scratch name>]
//
// It reads the state and the chat rows through store.mjs, hands them to lesson.mjs (the one copy of the
// lesson, which the phone runs too), writes what it returns through store.mjs, and prints ONE JSON line on
// stdout. The exit code is always 0: a refusal is `{ok:false, refused:[{path, why}]}` with `why` a CODE, never a sentence.
//
// The door's own codes (lesson.mjs and apply.mjs have the rest): busy, error. lesson.mjs adds to a refusal for
// the teacher `next`: references/refusals.md's line for each code, so she knows what to do.
// Environment: LINGYU_HOME (a test's own folder, see store.mjs), LINGYU_NOW (an ISO time),
// LINGYU_UTC_OFFSET (minutes east of UTC); LINGGEN_LANGUAGE and LINGGEN_SESSION_ID (the chat that made
// the call) come from the engine.
import { call, checkEntry, chatRequests, answered } from './lesson.mjs';
import { filesOf, withLock, readState, readChat, readShipped, deviceOf, randomTail, commit, heldFiles } from './store.mjs';

const out = reply => process.stdout.write(JSON.stringify(reply) + '\n');
const stop = (path, why) => out({ ok: false, refused: [{ path, why }] });

// `--name=value`: split at the first `=` only, since a value (a JSON reply) holds others.
function flagsOf(argv) {
  const flags = {};
  for (const word of argv) {
    const hit = /^--([a-z_]+)=([\s\S]*)$/.exec(word);
    if (hit) flags[hit[1]] = hit[2];
  }
  return flags;
}

function offsetMinutes(env) {
  const given = Number(env.LINGYU_UTC_OFFSET);
  return env.LINGYU_UTC_OFFSET !== undefined && Number.isInteger(given) ? given : -new Date().getTimezoneOffset();
}

// Whose chat: the lines of a chat are read only when the chat is this account's. The engine vouches for the one that
// makes the call (it let the caller into it), and the open talk's chat was that one when the talk began. A door run by
// hand, with no account told, reads the chats of its own sessions folder.
const vouched = (env, state, id) =>
  !env.LINGGEN_APP_DATA || id === env.LINGGEN_SESSION_ID || (state.openTalk !== null && id === state.openTalk.chat_session);

// One verb: read the files, let lesson.mjs decide, write what it returns. Called with the lock held.
function run(verb, flags, env, files, shipped) {
  const state = readState(files);
  const chats = {};
  for (const { id, settled } of chatRequests(verb, flags, state, env.LINGGEN_SESSION_ID)) {
    const chat = vouched(env, state, id) ? readChat(env, id, { settled }) : null;
    if (chat) chats[id] = chat;
  }
  const result = call(verb, flags, state, {
    now: env.LINGYU_NOW || new Date().toISOString(),
    device: deviceOf(files),
    utcOffsetMinutes: offsetMinutes(env),
    language: env.LINGGEN_LANGUAGE,
    sessionId: env.LINGGEN_SESSION_ID,
    tail: randomTail,
    chats,
    held: heldFiles(env),
  }, shipped);
  if (result.fault) process.stderr.write('lingyu door: ' + result.fault + '\n');
  commit(files, result.changes);
  return result.reply;
}

function main(argv, env) {
  const verb = argv[0] || '';
  const flags = flagsOf(argv.slice(1));
  const refusal = checkEntry(flags); // before any file is opened: a save name becomes a path
  if (refusal) return out(refusal);
  const files = filesOf(env, flags.save || '');
  const shipped = readShipped();
  const busy = () => answered(flags, { ok: false, refused: [{ path: '', why: 'busy' }] }, shipped);
  return out(withLock(files, () => run(verb, flags, env, files, shipped), busy));
}

try {
  main(process.argv.slice(2), process.env);
} catch (e) {
  process.stderr.write('lingyu door: ' + String(e && e.stack) + '\n');
  stop('', 'error');
}
