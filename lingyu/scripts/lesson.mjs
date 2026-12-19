// lesson.mjs — the lesson as ONE copy that every device runs unchanged: the Mac's door (node) and the
// phone (JavaScriptCore, through tools/phone-bundle.mjs). Everything a device must do around a verb that
// is not reading or writing files lives here: the state in memory, the context of a call, the stage guide
// Look carries, the `next` line of a refusal, and what a verb's changes do to the state.
//
//   call(verb, flags, state, env, shipped) -> { reply, changes, fault? }   one verb, nothing written
//   applyChanges(state, changes)           -> the state after the changes (a new object; the old is kept)
//   openState({ log, openTalk, tries, guided, sync })  the state from what a device keeps (log: the log's text)
//   chatRequests(verb, flags, state, sessionId)  which chats `call` needs rows of, before it is called
//
//   state    { lines, records, openTalk, tries, guided, sync }   `lines` are the log's lines (one verb's records
//            each); `records` all of them in a row. openState and applyChanges keep the two in step.
//   env      { now, device, utcOffsetMinutes, language, sessionId, tail, chats, hearing?, keepsNoTalk?, held? }
//            held: the recordings this device holds, by skill path (audio/<ladder>/<unit>.mp3): a lesson has its listening step only
//            when the unit's is among them (apply.mjs listenOf). Absent: none held
//            keepsNoTalk: true on a device that keeps no rows of a spoken talk (the phone): a Resume hands it the talk so far
//            hearing: what this device's own recogniser is, one of the core's LINE_SOURCES (the Mac's is `device`, the
//            default; a phone says `phone`): the source of every chat row the engine marked `heard`
//            now: ISO time; device: this device's id; language: the engine's tag (en, zh-Hans);
//            sessionId: the chat that makes the call, or ''; tail(): a fresh random-looking word for an
//            id (the device owns the random source, this file has none); chats: the rows `chatRequests`
//            named, { <chat id>: { skill, save, rows } } (apply.mjs says what a row is)
//   shipped  { firstMeeting, scenes, references, ladders }   what the skill ships beside its code: first-meeting.json,
//            scenes.json, references/*.md by name and references/ladder/*.json by stem. The phone embeds these. Who Ling is
//            is never here: whoever holds a talk (the Mac's engine, the phone's assembler) says it, and what is made here
//            is the lesson only.
//   changes  apply.mjs's: { records, openTalk?, tries?, guided?, sync? }; a key is there only when it changes.
//
// Pure: no `node:` import, no clock, no random source, no file (the phone runs this file too). door.mjs
// and store.mjs keep only files, the lock and the process's arguments. Only apply.mjs reaches the core.
import { apply, chatsToRead, heardSrcOf, isChatId, isSaveName, recordProblem } from './apply.mjs';
import { talkIsFound } from './transcript.mjs';
import { instructionFor, voiceTools, nextUnit, talkSoFarText, listeningOf } from './live.mjs';

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

// ---- the state ----------------------------------------------------------------------------------
// The log's lines. One line is one verb's records: a single record, or an array of the records that verb
// wrote together. A line that does not parse (a write cut short by a crash) is dropped WHOLE, so a verb's
// records are all there or none is.
export function parseLog(text) {
  const lines = [];
  for (const line of String(text || '').split('\n')) {
    if (!line.trim()) continue;
    let parsed;
    try { parsed = JSON.parse(line); } catch { continue; /* a torn line */ }
    lines.push(Array.isArray(parsed) ? parsed : [parsed]);
  }
  return lines;
}

export function openState({ log = '', openTalk = null, tries = {}, guided = {}, sync = null } = {}) {
  const lines = parseLog(log);
  return { lines, records: lines.flat(), openTalk, tries, guided, sync };
}

// The state after a verb's changes. The records are one new line (one append, as the log is written); the
// other parts are replaced whole, and only when `changes` has the key.
export function applyChanges(state, changes) {
  const next = { ...state };
  if (changes.records.length) {
    next.records = state.records.concat(changes.records);
    next.lines = state.lines.concat([changes.records]);
  }
  for (const key of ['openTalk', 'tries', 'guided', 'sync']) if (key in changes) next[key] = changes[key];
  return next;
}

// Why each record is not acceptable (the core's own judge), as `[{ index, id, why }]`; empty when all are.
export function validate(records) {
  const problems = [];
  (Array.isArray(records) ? records : [records]).forEach((record, index) => {
    const why = recordProblem(record);
    if (why) problems.push({ index, id: record && typeof record.id === 'string' ? record.id : null, why });
  });
  return problems;
}

// ---- the call -----------------------------------------------------------------------------------
// The caller and the scratch save a call names, held to the closed sets before anything is opened (the
// Mac's door asks this before it touches a file). A refusal, or null.
export function checkEntry(flags) {
  if (flags.for !== 'ling' && flags.for !== 'page') return { ok: false, refused: [{ path: 'for', why: 'bad_for' }] };
  if (flags.save && !isSaveName(flags.save)) return { ok: false, refused: [{ path: 'save', why: 'bad_save' }] };
  return null;
}

// The chats whose rows this call needs, `[{ id, settled }]`. End waits for the chat to be whole: `settled`
// says the row the talk began after is there; a device that reads a chat in one go may ignore it.
export function chatRequests(verb, flags, state, sessionId) {
  const own = isChatId(sessionId) ? sessionId : null;
  return chatsToRead(verb, flags, state, own).map(id => ({
    id,
    settled: verb === 'end' && state.openTalk && state.openTalk.chat_session === id ? rows => talkIsFound(rows, state.openTalk) : null,
  }));
}

// A new record id: kind, device, the call's time and a tail the device made. The core makes no ids.
const idsOf = (device, now, tail) => {
  const stamp = Date.parse(now).toString(36);
  return prefix => prefix + '-' + device + '-' + stamp + '-' + tail();
};

// A device with no random source of its own is given one word per call; its tails are that word and a count.
export function tailsFrom(salt) {
  if (typeof salt !== 'string' || !salt) throw new TypeError('tailsFrom: a call needs its own salt, or two calls in one millisecond make the same ids');
  let n = 0;
  return () => salt + (n++).toString(16);
}

// The language the teacher writes word meanings in when the student has not said theirs (apply.mjs needs
// a name for it; the engine gives a tag such as en or zh-Hans).
const languageName = tag => (/^zh/i.test(tag || '') ? 'Chinese' : 'English');

// references/refusals.md: one line per refusal code, `- code: what to do next`. Code -> line.
export function parseRefusals(text) {
  const lines = {};
  for (const line of String(text || '').split('\n')) {
    const hit = /^- ([a-z_]+): (.+)$/.exec(line);
    if (hit) lines[hit[1]] = hit[2].trim();
  }
  return lines;
}

// What to do next for each distinct code of a refusal: `[{ why, do }]`, in the order they came.
function nextStepsFor(refused, shipped) {
  const lines = parseRefusals(reference(shipped, 'refusals'));
  const seen = new Set();
  const steps = [];
  for (const r of Array.isArray(refused) ? refused : []) {
    if (!r || seen.has(r.why) || !has(lines, r.why)) continue;
    seen.add(r.why);
    steps.push({ why: r.why, do: lines[r.why] });
  }
  return steps;
}

// A text shipped for the teacher (references/<name>.md), or null. She has no Read tool, so replies carry these.
const reference = (shipped, name) => (has(shipped.references, name) ? shipped.references[name] : null);

// A reply as the teacher is given it: a refusal also carries `next`, the line of references/refusals.md for
// each code. The door answers a `busy` it made itself through here, so that one has its line too.
export function answered(flags, reply, shipped) {
  if (flags.for === 'ling' && reply.ok === false) reply.next = nextStepsFor(reply.refused, shipped);
  return reply;
}

// THE STAGE'S GUIDE: references/stage-<stage>.md, with the talk rules (references/talk.md) put where the file says
// `{{talk}}`. Lesson, proposed and planning each get one text: talk.md for a settled unit, or talk-practice.md
// for the practice fallback; and talk.md gets one opening where it says `{{opening}}`: the first course lesson's (the card has
// a briefing) or every later one's. The code chooses, so neither model reads "if this is the first lesson" (a voice model
// given both skipped the briefing, 2026-12-03). `card` is the picture's `course_lesson`. tests/references.test.mjs locks the marks.
const TALK_MARK = '{{talk}}';
const OPENING_MARK = '{{opening}}';
export function stageGuide(stage, shipped, card = null, free = null) {
  const put = (text, mark, name) => (text.includes(mark) ? text.replace(mark, () => (reference(shipped, name) || '').trim()) : text);
  const text = reference(shipped, 'stage-' + stage);
  // In a free talk the talk rules are its own (references/free-talk.md), whatever the stage.
  // A track with a shape of its own (a mock test) names its talk rules in its ladder (`lesson.guide`, carried on the card): a reference that has
  // no `{{opening}}`, so the opening is put only where the text has the mark.
  return text && put(put(text, TALK_MARK, free ? 'free-talk' : card ? card.guide ?? 'talk' : 'talk-practice'), OPENING_MARK, card?.briefing ? 'opening-first' : 'opening');
}

// HOW SHE TEACHES, as ONE text (references/persona.md), given to both models by this file alone: in front of the text model's
// guide (Look) and in the voice model's lesson (live.mjs instructionFor). No other file holds a copy.
const personaOf = shipped => (reference(shipped, 'persona') || '').trim();

// Look carries the persona and the stage's guide (and the week's), but only when apply says it is due: a long lesson would
// otherwise hold it in its context at every call. `guide_kept` says why it is missing.
// A live Begin, and a Resume, carry `instruction`, the lesson in words for the voice: live.mjs makes it from the persona, the
// teacher's picture apply handed over (`voice_look`, the one Look gives) and the stage's guide, always whole; a Resume also hands
// the talk's lines so far (`voice_sofar`), answered as `talk_so_far` only to a device that keeps no rows of the talk (env
// `keepsNoTalk`: the phone, which puts it at the end of the voice's words); the Mac's engine has the talk's own rows. The picture
// and the lines are taken out.
function withGuides(verb, reply, shipped, keepsNoTalk) {
  if ((verb === 'begin' || verb === 'resume' || verb === 'part') && reply.ok && reply.voice_look) {
    const look = reply.voice_look;
    const sofar = reply.voice_sofar || null;
    delete reply.voice_look;
    delete reply.voice_sofar;
    reply.instruction = instructionFor({ look, persona: personaOf(shipped), guide: stageGuide(look.stage, shipped, look.course_lesson, look.free_talk), language: reply.talk.language });
    const said = keepsNoTalk ? talkSoFarText(sofar) : '';
    if (said) reply.talk_so_far = said;
    reply.tools = voiceTools(look); // the voice model's, as the service takes them: a page or a phone passes them on unread
    const next = nextUnit(look);
    if (next) reply.next_unit = next; // what her call of next_unit is answered with, and the board's new heading
    const listening = listeningOf(look);
    if (listening) reply.listening = listening; // the clip a page or a phone plays when she calls play_recording, and what she is told
    return;
  }
  if (verb !== 'look' || !reply.ok) return;
  // The listening step is a spoken lesson's (a page or a phone plays it): the typed teacher is not told of a recording she cannot play.
  if (reply.course_lesson) {
    delete reply.course_lesson.listen;
    if (reply.course_lesson.then) delete reply.course_lesson.then.listen;
  }
  if (reply.guide_due) reply.guide = personaOf(shipped) + '\n\n' + stageGuide(reply.stage, shipped, reply.course_lesson, reply.free_talk);
  else reply.guide_kept = true;
  delete reply.guide_due;
  if (reply.week) reply.week_guide = reference(shipped, 'week');
}

export function call(verb, flags, state, env, shipped) {
  const refusal = checkEntry(flags);
  if (refusal) return { reply: answered(flags, refusal, shipped), changes: { records: [] } };
  const ctx = {
    for: flags.for,
    now: env.now,
    save: flags.save || '',
    device: env.device,
    utcOffsetMinutes: env.utcOffsetMinutes,
    newId: idsOf(env.device, env.now, env.tail),
    meaningLanguage: languageName(env.language),
    firstMeeting: shipped.firstMeeting,
    ladders: shipped.ladders,
    scenes: shipped.scenes.scenes.map(s => s.id),
    sessionId: isChatId(env.sessionId) ? env.sessionId : null,
    chats: env.chats || {},
    heardSrc: heardSrcOf(env.hearing),
    held: Array.isArray(env.held) ? env.held.filter(f => typeof f === 'string') : [],
  };
  const result = apply(verb, flags, state, ctx);
  withGuides(verb, result.reply, shipped, env.keepsNoTalk === true);
  const out = { reply: answered(flags, result.reply, shipped), changes: result.changes };
  if (result.fault) out.fault = result.fault;
  return out;
}
