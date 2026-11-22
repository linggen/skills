// door.mjs — the ONE entrance to the student's records. Every tool of SKILL.md runs this file, the
// teacher's and the page's alike (the page reaches it through the engine's page door, a model through
// its own tool call):
//
//   door.mjs <verb> --for=<ling|page> [--<arg>=<value> ...] [--save=<scratch name>]
//
// It reads the state and the chat rows through store.mjs, hands them to apply.mjs, writes what apply
// returns through store.mjs, and prints ONE JSON line on stdout. The exit code is always 0: a
// refusal is `{ok:false, refused:[{path, why}]}` with `why` a CODE, never a sentence.
//
// The door's own codes (apply.mjs has the rest): bad_for, bad_save, busy, error. To the teacher a
// refusal also carries `next`: references/refusals.md's line for each code, so she knows what to do.
// Environment: LINGYU_HOME (a test's own folder, see store.mjs), LINGYU_NOW (an ISO time),
// LINGYU_UTC_OFFSET (minutes east of UTC); LINGGEN_LANGUAGE and LINGGEN_SESSION_ID (the chat that made
// the call) come from the engine.
import { apply, chatsToRead, isSaveName, isChatId } from './apply.mjs';
import { talkIsFound } from './transcript.mjs';
import { filesOf, withLock, readState, readChat, readGuide, readReference, nextStepsFor, readShipped, deviceOf, idMaker, commit } from './store.mjs';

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

// The language the teacher writes word meanings in when the student has not said theirs
// (apply.mjs needs a name for it, the engine gives a tag such as en or zh-Hans).
const languageName = tag => (/^zh/i.test(tag || '') ? 'Chinese' : 'English');

function offsetMinutes(env) {
  const given = Number(env.LINGYU_UTC_OFFSET);
  return env.LINGYU_UTC_OFFSET !== undefined && Number.isInteger(given) ? given : -new Date().getTimezoneOffset();
}

function call(verb, flags, env, files) {
  const state = readState(files);
  const now = env.LINGYU_NOW || new Date().toISOString();
  const device = deviceOf(files);
  const firstMeeting = readShipped('first-meeting.json');
  const scenes = readShipped('scenes.json').scenes.map(s => s.id);
  const chats = {};
  const sessionId = isChatId(env.LINGGEN_SESSION_ID) ? env.LINGGEN_SESSION_ID : null;
  for (const id of chatsToRead(verb, flags, state, sessionId)) {
    // End waits for the chat to be whole: the row the talk began after must be there, and the file at rest.
    const settled = verb === 'end' && state.openTalk && state.openTalk.chat_session === id ? rows => talkIsFound(rows, state.openTalk) : null;
    const chat = readChat(env, id, { settled });
    if (chat) chats[id] = chat;
  }
  const ctx = {
    for: flags.for,
    now,
    save: flags.save || '',
    device,
    utcOffsetMinutes: offsetMinutes(env),
    newId: idMaker(device, now),
    meaningLanguage: languageName(env.LINGGEN_LANGUAGE),
    firstMeeting,
    scenes,
    sessionId,
    chats,
  };
  const result = apply(verb, flags, state, ctx);
  if (result.fault) process.stderr.write('lingyu door: ' + result.fault + '\n');
  commit(files, result.changes);
  const reply = result.reply;
  if (verb === 'look' && reply.ok) {
    // She has no Read tool: the stage's text rides on Look, but only when apply says it is due (a long
    // lesson would otherwise carry it in its context at every call). `guide_kept` says why it is missing.
    if (reply.guide_due) reply.guide = readGuide(reply.stage);
    else reply.guide_kept = true;
    delete reply.guide_due;
    if (reply.week) reply.week_guide = readReference('week');
  }
  return reply;
}

function main(argv, env) {
  const verb = argv[0] || '';
  const flags = flagsOf(argv.slice(1));
  if (flags.for !== 'ling' && flags.for !== 'page') return stop('for', 'bad_for');
  const save = flags.save || '';
  if (save && !isSaveName(save)) return stop('save', 'bad_save');
  const files = filesOf(env, save);
  const reply = withLock(files, () => call(verb, flags, env, files), () => ({ ok: false, refused: [{ path: '', why: 'busy' }] }));
  // A refusal comes back to the teacher with what to do next, one line per code (references/refusals.md).
  if (flags.for === 'ling' && reply.ok === false) reply.next = nextStepsFor(reply.refused);
  return out(reply);
}

try {
  main(process.argv.slice(2), process.env);
} catch (e) {
  process.stderr.write('lingyu door: ' + String(e && e.stack) + '\n');
  stop('', 'error');
}
